import os
import sys
import time
import json
import joblib
import numpy as np

from pathlib import Path
from datetime import datetime, timezone

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from src.live_flows import extract_flows, FEATURES

root = Path(
    "/mnt/c/Users/HAZIQ/AppData/Local/NOXIS/capture"
)

artifact = joblib.load("models/live/isolation_forest.joblib")
model = artifact["model"]

assert artifact["features"] == FEATURES

output = Path(".local/live-ai.json")
previous = None

print("NOXIS LIVE AI ENGINE ONLINE", flush=True)

while True:
    try:
        files = sorted(
            root.glob("monitor_*.pcapng"),
            key=lambda p: p.stat().st_mtime_ns
        )

        if len(files) < 2:
            time.sleep(2)
            continue

        # Process the preceding rotated file,
        # not the file currently being written.
        path = files[-2]
        stat = path.stat()

        key = (path.name, stat.st_mtime_ns)

        if key == previous:
            time.sleep(2)
            continue

        if time.time() - stat.st_mtime > 60:
            time.sleep(2)
            continue

        data = extract_flows(path)

        after = path.stat()
        if after.st_size != stat.st_size or \
           after.st_mtime_ns != stat.st_mtime_ns:
            time.sleep(2)
            continue

        rows = [
            f for f in data["flows"]
            if f["features"]["packets_total"] >= 2
            and f["quality"]["observed_duration_positive"]
        ]

        findings = []

        if rows:
            X = np.array([
                [r["features"][f] for f in FEATURES]
                for r in rows
            ], dtype=np.float64)

            assert np.isfinite(X).all()

            scores = model.decision_function(X)
            predictions = model.predict(X)

            for i, (row, score, pred) in enumerate(
                zip(rows, scores, predictions)
            ):
                findings.append({
                    "id": f"{path.stem}-{i}",
                    "protocol": row["protocol"],
                    "classification": (
                        "Unusual behavior"
                        if pred == -1 else
                        "Within learned baseline"
                    ),
                    "flagged": bool(pred == -1),
                    "anomaly_score": float(-score),
                    "features": row["features"],
                    "quality": row["quality"]
                })

        findings.sort(
            key=lambda f: f["anomaly_score"],
            reverse=True
        )

        result = {
            "status": "experimental",
            "timestamp": datetime.now(
                timezone.utc
            ).isoformat(),
            "capture_age_reference": stat.st_mtime,
            "source": "windows_npcap_dumpcap",
            "engine": "Isolation Forest",
            "packets": data["packet_counts"],
            "flows_analyzed": len(rows),
            "flows_excluded": len(data["flows"]) - len(rows),
            "anomalies": sum(
                f["flagged"] for f in findings
            ),
            "findings": findings[:100],
            "confirmed_attacks": False
        }

        temp = output.with_suffix(".tmp")

        temp.write_text(
            json.dumps(result, allow_nan=False)
        )

        os.replace(temp, output)

        previous = key

        print(
            "LIVE AI |",
            "Packets:", data["packet_counts"],
            "| Flows:", len(rows),
            "| Anomalies:", result["anomalies"],
            flush=True
        )

    except Exception as e:
        print("Capture processing error:", e, flush=True)

    time.sleep(2)
