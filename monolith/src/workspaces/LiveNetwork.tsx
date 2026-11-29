import LiveAI from "./LiveAI";
import {
    useMemo,
    useState
} from "react";

import {
    motion,
    useReducedMotion
} from "motion/react";

import ReactECharts from "echarts-for-react";
import type {EChartsOption} from "echarts";

import {
    Activity,
    ArrowDownLeft,
    ArrowUpRight,
    Network,
    Search,
    Download
} from "lucide-react";

import {
    useLiveNetwork,
    type Connection
} from "../hooks/useLiveNetwork";

import "../styles/live-network.css";

function Instrument({
    label,
    value,
    unit
}: {
    label: string;
    value: string;
    unit?: string;
}) {
    return <div className="live-instrument">

        <span>{label}</span>

        <motion.strong
            key={value}
            initial={{opacity: .65}}
            animate={{opacity: 1}}
        >
            {value}
        </motion.strong>

        <small>{unit}</small>

    </div>;
}

export function LiveLandingStrip() {

    const data = useLiveNetwork();
    const s = data.snapshot;

    return <div className="live-landing-strip">

        <span className="live-landing-status">

            <i className={
                data.status === "live" ? "online" : ""
            }/>

            {data.status === "live"
                ? "NETWORK LIVE"
                : "SENSOR " + data.status.toUpperCase()}

        </span>

        <span>
            <ArrowDownLeft size={14}/>
            RX {s ? s.traffic.rx_mbps.toFixed(2) : "—"} Mbps
        </span>

        <span>
            <ArrowUpRight size={14}/>
            TX {s ? s.traffic.tx_mbps.toFixed(2) : "—"} Mbps
        </span>

        <span>
            <Network size={14}/>
            {s ? s.network.established_tcp : "—"} TCP
        </span>

    </div>;
}

function LiveNetworkOriginal() {

    const live = useLiveNetwork();
    const reduced = useReducedMotion() ?? false;

    const s = live.snapshot;

    const [search, setSearch] = useState("");
    const [selected, setSelected] =
        useState<Connection | null>(null);

    const [view, setView] =
        useState<"connections" | "events">("connections");

    const history = live.history;

    const processes = useMemo(() => {

        const counts: Record<string, number> = {};

        for (const c of s?.connections ?? []) {

            const name = c.process ?? "Unknown";

            counts[name] = (counts[name] ?? 0) + 1;
        }

        return Object.entries(counts)
            .sort((a, b) => b[1] - a[1]);

    }, [s]);

    const filtered = (s?.connections ?? [])
        .filter(c =>
            [
                c.process,
                c.remote_address,
                c.remote_port,
                c.local_address,
                c.local_port
            ].join(" ").toLowerCase()
                .includes(search.toLowerCase())
        );

    const chartOption: EChartsOption = {

        animation: !reduced,
        animationDurationUpdate: 350,

        color: ["#e1e1e1", "#777777"],

        tooltip: {
            trigger: "axis",
            backgroundColor: "#111",
            borderColor: "#444",
            textStyle: {color: "#ddd"}
        },

        legend: {
            bottom: 0,
            textStyle: {color: "#aaa"}
        },

        grid: {
            top: 25,
            bottom: 60,
            left: 52,
            right: 22
        },

        xAxis: {
            type: "category",
            boundaryGap: false,

            data: history.map(h =>
                new Date(h.timestamp).toLocaleTimeString(
                    "en-GB",
                    {hour12: false}
                )
            ),

            axisLabel: {
                color: "#888",
                fontSize: 10
            },

            axisLine: {
                lineStyle: {color: "#333"}
            }
        },

        yAxis: {
            type: "value",
            name: "Mbps",
            nameTextStyle: {color: "#888"},
            min: 0,

            axisLabel: {
                color: "#888"
            },

            splitLine: {
                lineStyle: {color: "#222"}
            }
        },

        series: [

            {
                name: "Incoming",
                type: "line",
                showSymbol: false,
                smooth: .15,

                lineStyle: {width: 1.8},
                areaStyle: {opacity: .08},

                data: history.map(
                    h => h.traffic.rx_mbps
                )
            },

            {
                name: "Outgoing",
                type: "line",
                showSymbol: false,
                smooth: .15,

                lineStyle: {width: 1.5},

                data: history.map(
                    h => h.traffic.tx_mbps
                )
            }
        ]
    };

    const graph = useMemo<EChartsOption>(() => {

        const connections = s?.connections ?? [];

        const endpoints = new Map<
            string,
            {name: string; value: number}
        >();

        const links: {
            source: string;
            target: string;
        }[] = [];

        for (const c of connections) {

            const process = "process:" + (
                c.process ?? "Unknown"
            );

            const endpoint =
                "endpoint:" + c.remote_address
                + ":" + c.remote_port;

            const previous = endpoints.get(endpoint);

            endpoints.set(endpoint, {
                name: c.remote_address + ":" + c.remote_port,
                value: (previous?.value ?? 0) + 1
            });

            if (!links.some(l =>
                l.source === process
                && l.target === endpoint
            )) {
                links.push({
                    source: process,
                    target: endpoint
                });
            }
        }

        return {

            color: ["#eeeeee", "#999999", "#555555"],

            animation: !reduced,

            tooltip: {
                backgroundColor: "#111",
                textStyle: {color: "#ddd"}
            },

            series: [{

                type: "graph",
                layout: "force",
                roam: true,
                draggable: true,

                force: {
                    repulsion: 240,
                    edgeLength: [65, 120],
                    gravity: .08
                },

                categories: [
                    {name: "Host"},
                    {name: "Process"},
                    {name: "Remote endpoint"}
                ],

                label: {
                    show: true,
                    color: "#bbb",
                    fontSize: 10,
                    position: "bottom"
                },

                lineStyle: {
                    color: "#888",
                    opacity: .5
                },

                emphasis: {
                    focus: "adjacency"
                },

                data: [

                    {
                        id: "host",
                        name: "LOCAL HOST",
                        symbolSize: 50,
                        category: 0
                    },

                    ...processes.map(([name, count]) => ({
                        id: "process:" + name,
                        name,
                        value: count,
                        symbolSize: 24 + Math.min(20, count * 2),
                        category: 1
                    })),

                    ...Array.from(endpoints.entries())
                        .map(([id, value]) => ({
                            id,
                            ...value,
                            symbolSize: 14,
                            category: 2
                        }))
                ],

                links: [

                    ...processes.map(([name]) => ({
                        source: "host",
                        target: "process:" + name
                    })),

                    ...links
                ]
            }]
        };

    }, [s, processes, reduced]);

    function exportSnapshot() {

        if (!s) return;

        const url = URL.createObjectURL(
            new Blob(
                [JSON.stringify(s, null, 2)],
                {type: "application/json"}
            )
        );

        const a = document.createElement("a");

        a.href = url;
        a.download = `noxis-live-${s.sample}.json`;
        a.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return <section className="live-network">

        <div className="live-heading">

            <div>

                <span className="live-eyebrow">
                    03 / REAL NETWORK INTELLIGENCE
                </span>

                <h2>Network in motion.</h2>

                <p>
                    Continuous measurements from your Windows host.
                </p>

            </div>

            <div className="live-heading-status">

                <i className={
                    live.status === "live" ? "online" : ""
                }/>

                {live.status.toUpperCase()}

                <small>
                    {s ? s.interface : "Sensor unavailable"}
                </small>

            </div>

        </div>

        <div className="live-instruments">

            <Instrument
                label="INCOMING"
                value={s ? s.traffic.rx_mbps.toFixed(3) : "—"}
                unit="Mbps"
            />

            <Instrument
                label="OUTGOING"
                value={s ? s.traffic.tx_mbps.toFixed(3) : "—"}
                unit="Mbps"
            />

            <Instrument
                label="ESTABLISHED TCP"
                value={s ? String(s.network.established_tcp) : "—"}
                unit="connections"
            />

            <Instrument
                label="UDP ENDPOINTS"
                value={s ? String(s.network.udp_endpoints) : "—"}
                unit="local endpoints"
            />

        </div>

        <article className="live-panel">

            <div className="live-panel-heading">

                <span>
                    <Activity size={17}/>
                    Network throughput
                </span>

                <small>
                    {live.status === "live"
                        ? `${history.length} measured samples`
                        : "HISTORICAL VIEW / SENSOR NOT LIVE"}
                </small>

            </div>

            <ReactECharts
                option={chartOption}
                style={{height: 320}}
            />

            <div className="live-packet-strip">

                <span>
                    RX UNICAST PKT/S
                    <strong>
                        {s
                            ? s.traffic.rx_unicast_packets_per_second.toFixed(1)
                            : "—"}
                    </strong>
                </span>

                <span>
                    TX UNICAST PKT/S
                    <strong>
                        {s
                            ? s.traffic.tx_unicast_packets_per_second.toFixed(1)
                            : "—"}
                    </strong>
                </span>

                <span>
                    SAMPLE AGE
                    <strong>
                        {live.age === null
                            ? "—"
                            : live.age.toFixed(2) + "s"}
                    </strong>
                </span>

            </div>

        </article>

        <div className="live-columns">

            <article className="live-panel">

                <div className="live-panel-heading">

                    <span>
                        <Network size={17}/>
                        Connection topology
                    </span>

                    <small>DRAG / ZOOM</small>

                </div>

                {s ? <ReactECharts

                    option={graph}

                    style={{height: 440}}

                /> : <p className="live-empty">
                    Awaiting fresh network data.
                </p>}

                <p className="live-note">
                    Logical host-to-process-to-endpoint relationships,
                    not a physical network topology.
                </p>

            </article>

            <article className="live-panel">

                <div className="live-panel-heading">
                    Process intelligence
                </div>

                {processes.map(([name, count]) =>

                    <button
                        key={name}
                        className="live-process"
                        onClick={() => {
                            setSearch(name);
                            setView("connections");
                        }}
                    >

                        <span>{name}</span>
                        <strong>{count}</strong>

                        <div>

                            <motion.i

                                initial={false}

                                animate={{
                                    width: `${
                                        count / Math.max(
                                            1,
                                            s?.connections.length ?? 1
                                        ) * 100
                                    }%`
                                }}
                            />

                        </div>

                    </button>
                )}

                {!processes.length &&
                    <p className="live-empty">
                        No fresh process observations.
                    </p>
                }

            </article>

        </div>

        <article className="live-panel">

            <div className="live-panel-heading">

                <span>Network observations</span>

                <button
                    disabled={!s}
                    onClick={exportSnapshot}
                >
                    <Download size={14}/>
                    Export snapshot
                </button>

            </div>

            <div className="live-controls">

                <button
                    className={view === "connections" ? "active" : ""}
                    onClick={() => setView("connections")}
                >
                    Active connections
                </button>

                <button
                    className={view === "events" ? "active" : ""}
                    onClick={() => setView("events")}
                >
                    Connection changes ({live.events.length})
                </button>

                <label>

                    <Search size={15}/>

                    <input
                        placeholder="Filter connections"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />

                </label>

            </div>

            {view === "connections" ?

                <div className="live-table-wrap">

                    <table className="live-table">

                        <thead>

                            <tr>
                                <th>Process</th>
                                <th>Local endpoint</th>
                                <th>Remote endpoint</th>
                                <th>PID</th>
                                <th>State</th>
                            </tr>

                        </thead>

                        <tbody>

                            {filtered.map(c =>

                                <tr key={[
                                    c.local_address,
                                    c.local_port,
                                    c.remote_address,
                                    c.remote_port,
                                    c.pid
                                ].join("|")}>

                                    <td>
                                        <button
                                            onClick={() => setSelected(c)}
                                        >
                                            {c.process ?? "Unknown"}
                                        </button>
                                    </td>

                                    <td>
                                        {c.local_address}:{c.local_port}
                                    </td>

                                    <td>
                                        {c.remote_address}:{c.remote_port}
                                    </td>

                                    <td>{c.pid}</td>

                                    <td>{c.state}</td>

                                </tr>
                            )}

                        </tbody>

                    </table>

                    {!filtered.length &&
                        <p className="live-empty">
                            No matching current connections.
                        </p>
                    }

                </div>

                :

                <div className="live-event-feed">

                    {live.events.map(e =>

                        <motion.div

                            key={e.id}

                            initial={{opacity: .4, y: 5}}

                            animate={{opacity: 1, y: 0}}

                        >

                            <span>
                                {new Date(e.timestamp).toLocaleTimeString()}
                            </span>

                            <strong>{e.type}</strong>

                            <span>
                                {e.connection.process ?? "Unknown"}
                            </span>

                            <span>
                                {e.connection.remote_address}:
                                {e.connection.remote_port}
                            </span>

                        </motion.div>
                    )}

                    {!live.events.length &&

                        <p className="live-empty">
                            Waiting for connection changes.
                        </p>
                    }

                </div>
            }

            {selected &&

                <div className="live-inspector">

                    <div className="live-panel-heading">

                        <span>Selected connection snapshot</span>

                        <button onClick={() => setSelected(null)}>
                            Close
                        </button>

                    </div>

                    <pre>
                        {JSON.stringify(selected, null, 2)}
                    </pre>

                </div>
            }

        </article>

        <div className="live-disclosure">

            <strong>MONITORING MODE / OBSERVATION ONLY</strong>

            <p>
                Live host telemetry is active when the sensor is
                connected. AI attack classification is not yet enabled
                for these measurements. Connection observations
                do not establish malicious activity.
            </p>

        </div>

    </section>;
}


export default function LiveNetwork() {
    return <>
        <LiveNetworkOriginal/>
        <LiveAI/>
    </>;
}
