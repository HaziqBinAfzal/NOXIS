import argparse
import json
import math
import statistics

from collections import Counter
from pathlib import Path

from scapy.all import IP, IPv6, TCP, UDP
from scapy.utils import PcapNgReader


FEATURES = [
    "duration_seconds",
    "packets_total",
    "bytes_total",
    "packets_a_to_b",
    "packets_b_to_a",
    "bytes_a_to_b",
    "bytes_b_to_a",
    "packet_size_mean",
    "packet_size_std",
    "packet_size_min",
    "packet_size_max",
    "iat_mean_seconds",
    "iat_std_seconds",
    "iat_max_seconds",
    "packets_per_second",
    "bytes_per_second",
    "directional_byte_ratio",
    "tcp_syn_count",
    "tcp_ack_count",
    "tcp_fin_count",
    "tcp_rst_count",
    "is_tcp",
    "is_udp"
]


def extract_flows(path, idle_timeout=30):

    groups = {}
    counts = Counter()

    with PcapNgReader(str(path)) as reader:

        for packet in reader:

            counts["observed_packets"] += 1

            if IP in packet:
                ip = packet[IP]

            elif IPv6 in packet:
                ip = packet[IPv6]

            else:
                counts["unsupported"] += 1
                continue

            if TCP in packet:

                transport = packet[TCP]
                protocol = "TCP"
                flags = int(transport.flags)

            elif UDP in packet:

                transport = packet[UDP]
                protocol = "UDP"
                flags = 0

            else:
                counts["unsupported"] += 1
                continue

            src = (ip.src, int(transport.sport))
            dst = (ip.dst, int(transport.dport))

            a, b = sorted([src, dst])

            key = (protocol, a, b)

            size = int(
                getattr(packet, "wirelen", None)
                or len(packet)
            )

            groups.setdefault(key, []).append({
                "time": float(packet.time),
                "size": size,
                "direction": 0 if src == a else 1,
                "flags": flags
            })

            counts["supported_packets"] += 1

    results = []

    for (protocol, a, b), packets in groups.items():

        packets.sort(key=lambda p: p["time"])

        sessions = [[]]

        for packet in packets:

            previous = sessions[-1]

            if previous and (
                packet["time"] - previous[-1]["time"]
                > idle_timeout
            ):
                sessions.append([])

            sessions[-1].append(packet)

        for session in sessions:

            sizes = [p["size"] for p in session]

            times = [p["time"] for p in session]

            intervals = [
                end - start
                for start, end in zip(times, times[1:])
            ]

            duration = times[-1] - times[0]

            forward = [
                p for p in session
                if p["direction"] == 0
            ]

            reverse = [
                p for p in session
                if p["direction"] == 1
            ]

            forward_bytes = sum(
                p["size"] for p in forward
            )

            reverse_bytes = sum(
                p["size"] for p in reverse
            )

            total_bytes = sum(sizes)

            features = {
                "duration_seconds": duration,
                "packets_total": len(session),
                "bytes_total": total_bytes,

                "packets_a_to_b": len(forward),
                "packets_b_to_a": len(reverse),

                "bytes_a_to_b": forward_bytes,
                "bytes_b_to_a": reverse_bytes,

                "packet_size_mean": statistics.mean(sizes),
                "packet_size_std": statistics.pstdev(sizes),
                "packet_size_min": min(sizes),
                "packet_size_max": max(sizes),

                "iat_mean_seconds": (
                    statistics.mean(intervals)
                    if intervals else 0
                ),

                "iat_std_seconds": (
                    statistics.pstdev(intervals)
                    if intervals else 0
                ),

                "iat_max_seconds": max(
                    intervals, default=0
                ),

                "packets_per_second": (
                    len(session) / duration
                    if duration > 0 else 0
                ),

                "bytes_per_second": (
                    total_bytes / duration
                    if duration > 0 else 0
                ),

                "directional_byte_ratio": (
                    forward_bytes / total_bytes
                    if total_bytes else 0
                ),

                "tcp_syn_count": sum(
                    bool(p["flags"] & 0x02)
                    for p in session
                ),

                "tcp_ack_count": sum(
                    bool(p["flags"] & 0x10)
                    for p in session
                ),

                "tcp_fin_count": sum(
                    bool(p["flags"] & 0x01)
                    for p in session
                ),

                "tcp_rst_count": sum(
                    bool(p["flags"] & 0x04)
                    for p in session
                ),

                "is_tcp": int(protocol == "TCP"),
                "is_udp": int(protocol == "UDP")
            }

            assert set(features) == set(FEATURES)

            assert all(
                math.isfinite(float(v))
                for v in features.values()
            )

            assert (
                forward_bytes + reverse_bytes
                == total_bytes
            )

            assert (
                len(forward) + len(reverse)
                == len(session)
            )

            results.append({
                "protocol": protocol,
                "first_seen": times[0],
                "last_seen": times[-1],
                "features": features,

                "quality": {
                    "observed_duration_positive": duration > 0,
                    "bidirectional_observed": bool(
                        forward and reverse
                    ),
                    "complete_flow_guaranteed": False
                }
            })

    assert sum(
        f["features"]["packets_total"]
        for f in results
    ) == counts["supported_packets"]

    return {
        "schema_version": 1,
        "source": "windows_pktmon",
        "capture": Path(path).name,
        "feature_count": len(FEATURES),
        "feature_names": FEATURES,
        "packet_counts": dict(counts),
        "flow_segments": len(results),
        "ai_classification": False,
        "flows": results
    }


if __name__ == "__main__":

    parser = argparse.ArgumentParser()

    parser.add_argument("capture")
    parser.add_argument("--output", required=True)

    args = parser.parse_args()

    result = extract_flows(args.capture)

    output = Path(args.output)

    output.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    output.write_text(
        json.dumps(result, indent=2, allow_nan=False)
    )

    print("=== NOXIS LIVE FLOW ENGINE ===")
    print("Packets:", result["packet_counts"])
    print("Flow segments:", result["flow_segments"])
    print("Features per flow:", result["feature_count"])

    for i, flow in enumerate(result["flows"], 1):

        print(f"\nFLOW {i}")
        print("Protocol:", flow["protocol"])

        for name, value in flow["features"].items():
            print(f"  {name}: {value:.6g}")

        print("Quality:", flow["quality"])

    print("\nReport:", output)
    print("FLOW EXTRACTION PASSED")
