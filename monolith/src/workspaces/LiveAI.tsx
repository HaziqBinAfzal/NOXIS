import {useEffect, useState} from "react";

type Finding = {
    id: string;
    protocol: string;
    classification: string;
    flagged: boolean;
    anomaly_score: number;
    features: Record<string, number>;
};

type Result = {
    flows_analyzed: number;
    anomalies: number;
    findings: Finding[];
};

export default function LiveAI() {
    const [result, setResult] =
        useState<Result | null>(null);

    const [status, setStatus] =
        useState("awaiting capture");

    const [selected, setSelected] =
        useState<Finding | null>(null);

    useEffect(() => {
        let active = true;
        let busy = false;
        let controller: AbortController | null = null;

        async function update() {
            if (busy) return;
            busy = true;
            controller = new AbortController();

            const timeout = setTimeout(
                () => controller?.abort(), 4000
            );

            try {
                const response = await fetch(
                    "/api/live/ai",
                    {
                        cache: "no-store",
                        signal: controller.signal
                    }
                );

                if (!response.ok)
                    throw new Error("API unavailable");

                const data = await response.json();

                if (!active) return;

                setStatus(data.status);
                setResult(data.result ?? null);

            } catch {
                if (active) {
                    setStatus("offline");
                    setResult(null);
                }
            } finally {
                clearTimeout(timeout);
                busy = false;
            }
        }

        update();

        const timer = setInterval(update, 3000);

        return () => {
            active = false;
            controller?.abort();
            clearInterval(timer);
        };

    }, []);

    const current = result?.findings.find(
        f => f.id === selected?.id
    );

    return (
        <section style={{
            margin: "24px 0",
            padding: 24,
            border: "1px solid #303030",
            borderRadius: 12,
            background: "#101010",
            color: "#eee"
        }}>
            <small style={{letterSpacing: 3}}>
                NOXIS / LIVE INTELLIGENCE
            </small>

            <h2>Behavioral AI</h2>

            <p style={{opacity: .65}}>
                Isolation Forest · Experimental ·
                {` ${status.toUpperCase()}`}
            </p>

            <div style={{
                display: "flex",
                gap: 48,
                flexWrap: "wrap",
                margin: "24px 0"
            }}>
                <div>
                    <small>FLOWS ANALYZED</small>
                    <h1>{result?.flows_analyzed ?? "—"}</h1>
                </div>
                <div>
                    <small>UNUSUAL FLOWS</small>
                    <h1 style={{color:
                        result?.anomalies
                        ? "#e6ae63" : "#eee"
                    }}>
                        {result?.anomalies ?? "—"}
                    </h1>
                </div>
            </div>

            {result?.findings.slice(0, 12).map(f => (
                <button
                    key={f.id}
                    onClick={() => setSelected(f)}
                    style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 16,
                        width: "100%",
                        padding: 12,
                        color: f.flagged
                            ? "#e6ae63" : "#ddd",
                        background: "transparent",
                        border: 0,
                        borderTop: "1px solid #303030",
                        cursor: "pointer",
                        textAlign: "left"
                    }}
                >
                    <span>{f.protocol}</span>
                    <span>{f.classification}</span>
                    <span>
                        {f.anomaly_score.toFixed(4)}
                    </span>
                </button>
            ))}

            {current && <div style={{marginTop: 20}}>
                <h3>Observed flow evidence</h3>
                <div style={{
                    display: "grid",
                    gridTemplateColumns:
                        "repeat(auto-fit,minmax(180px,1fr))",
                    gap: 12
                }}>
                    {Object.entries(current.features)
                        .map(([name, value]) => (
                            <div key={name}>
                                <small>
                                    {name.replaceAll("_"," ")}
                                </small>
                                <div>
                                    {Number(value).toPrecision(4)}
                                </div>
                            </div>
                        ))}
                </div>
            </div>}

            <p style={{opacity: .55, fontSize: 12}}>
                Scores indicate deviation from the local
                baseline, not confirmed attacks.
                No automated blocking.
            </p>
        </section>
    );
}
