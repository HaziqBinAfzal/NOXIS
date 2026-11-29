import {
    useEffect,
    useRef,
    useState
} from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { motion, useReducedMotion } from "motion/react";

import {
    ArrowUpRight,
    Shuffle,
    ChevronDown,
    ChevronRight,
    LoaderCircle,
    ScanLine,
    FileJson
} from "lucide-react";

import { api, percent } from "../lib/api";

import type {
    AnalysisResponse,
    NetworkRecord,
    ReplaySample,
    Schema
} from "../lib/intelligence";

import { useInvestigation } from "../store/investigation";

import AttributionChart from "../components/charts/AttributionChart";

import "../styles/detect.css";


function ScoreRing({score}: {score: number}) {

    const reduced = useReducedMotion() ?? false;

    const circumference = 2 * Math.PI * 46;

    return (
        <div className="score-ring">

            <svg viewBox="0 0 110 110" aria-hidden="true">

                <circle
                    cx="55" cy="55" r="46"
                    fill="none"
                    stroke="#242424"
                    strokeWidth="2.5"
                />

                <motion.circle
                    cx="55" cy="55" r="46"
                    fill="none"
                    stroke="#dedede"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{
                        strokeDashoffset: circumference
                    }}
                    animate={{
                        strokeDashoffset:
                            circumference * (1 - score)
                    }}
                    transition={{
                        duration: reduced ? 0 : 0.8
                    }}
                    transform="rotate(-90 55 55)"
                />

            </svg>

            <div className="score-ring-label">
                <strong>{percent(score)}</strong>
                <small>MODEL SCORE</small>
            </div>

        </div>
    );
}


export default function Detect() {

    const queryClient = useQueryClient();

    const investigation = useInvestigation();

    const result = investigation.result;

    const [source, setSource] =
        useState<"replay" | "manual">("replay");

    const [index, setIndex] = useState("0");

    const [json, setJson] = useState(
        investigation.record
            ? JSON.stringify(investigation.record, null, 2)
            : ""
    );

    const [sample, setSample] =
        useState<ReplaySample | null>(null);

    const [save, setSave] = useState(true);

    const [busy, setBusy] = useState(false);

    const [error, setError] = useState("");

    const [notice, setNotice] = useState("");

    const [expanded, setExpanded] = useState(false);

    const [stage, setStage] =
        useState<"binary" | "category">("binary");

    const mounted = useRef(true);

    useEffect(() => {

        mounted.current = true;

        return () => {
            mounted.current = false;
        };

    }, []);

    const schema = useQuery({
        queryKey: ["schema"],
        queryFn: () => api<Schema>("schema")
    });

    const replay = useQuery({
        queryKey: ["replay"],
        queryFn: () => api<{
            records: number;
            live: boolean;
        }>("replay")
    });

    function validIndex(value: string) {

        const n = Number(value);

        if (
            !value.trim()
            || !Number.isInteger(n)
            || n < 0
            || n >= (replay.data?.records ?? 0)
        ) {
            throw new Error("Invalid dataset record index.");
        }

        return n;
    }

    async function perform(action: () => Promise<void>) {

        if (busy) return;

        setBusy(true);
        setError("");
        setNotice("");

        try {
            await action();
        } catch (e) {

            if (mounted.current) {
                setError(
                    e instanceof Error
                        ? e.message
                        : String(e)
                );
            }

        } finally {

            if (mounted.current) {
                setBusy(false);
            }
        }
    }

    async function loadSample(value: string) {

        const n = validIndex(value);

        const data = await api<ReplaySample>(
            `replay/${n}`
        );

        if (!mounted.current) return;

        setIndex(String(n));
        setSample(data);
        setJson(JSON.stringify(data.record, null, 2));
    }

    async function analyze() {

        let record: NetworkRecord;
        let response: AnalysisResponse;

        if (source === "replay") {

            const n = validIndex(index);

            const current =
                sample?.index === n
                    ? sample
                    : await api<ReplaySample>(`replay/${n}`);

            record = current.record;

            response = await api<AnalysisResponse>(
                "replay/analyze",
                "POST",
                {index: n, save}
            );

        } else {

            const parsed: unknown = JSON.parse(json);

            if (
                typeof parsed !== "object"
                || parsed === null
                || Array.isArray(parsed)
            ) {
                throw new Error(
                    "Provide one complete network record."
                );
            }

            record = parsed as NetworkRecord;

            response = await api<AnalysisResponse>(
                "analyze",
                "POST",
                {record, save}
            );
        }

        useInvestigation.getState().saveResult(
            response.analysis,
            record,
            response.actual_class ?? null,
            response.case?.id ?? null
        );

        void queryClient.invalidateQueries({
            queryKey: ["overview"]
        });

        void queryClient.invalidateQueries({
            queryKey: ["cases"]
        });

        if (!mounted.current) return;

        setStage("binary");

        setNotice(
            response.case
                ? "Investigation saved to archive."
                : "Analysis complete."
        );
    }

    function exportResult() {

        if (!result) return;

        const blob = new Blob([
            JSON.stringify({
                format: "NOXIS-INVESTIGATION",
                input: investigation.record,
                dataset_label: investigation.actual,
                analysis: result
            }, null, 2)
        ], {type: "application/json"});

        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");

        a.href = url;
        a.download = "noxis-investigation.json";
        a.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    const explanation =
        stage === "category"
            ? result?.primary.category_explanation
            : result?.primary.binary_explanation;

    return (
        <section className="detect-workspace">

            <div className="workspace-heading">
                <div>
                    <span className="micro">02 / DETECT</span>
                    <h2>Investigation<span>.</span></h2>
                    <p>Network classification and evidence-led analysis.</p>
                </div>
                <span className="outline-label">
                    {schema.data?.features.length ?? "—"} FEATURES
                </span>
            </div>

            <div className="detect-layout">

                <section className="detect-input">

                    <div className="micro">INPUT SOURCE</div>

                    <div className="source-tabs">

                        <button
                            disabled={busy}
                            className={source === "replay" ? "active" : ""}
                            onClick={() => setSource("replay")}
                        >
                            Dataset
                        </button>

                        <button
                            disabled={busy}
                            className={source === "manual" ? "active" : ""}
                            onClick={() => setSource("manual")}
                        >
                            Manual
                        </button>

                    </div>

                    {source === "replay" ? (

                        <>

                            <label className="input-label">
                                Record index

                                <input
                                    type="number"
                                    min="0"
                                    max={(replay.data?.records ?? 1)-1}
                                    value={index}
                                    disabled={busy}
                                    onChange={e => {
                                        setIndex(e.target.value);
                                        setSample(null);
                                    }}
                                />
                            </label>

                            <div className="inline-actions">

                                <button
                                    disabled={busy || !replay.data}
                                    onClick={() =>
                                        perform(() => loadSample(index))
                                    }
                                >
                                    Load record
                                </button>

                                <button
                                    disabled={busy || !replay.data}
                                    aria-label="Random dataset record"
                                    onClick={() => perform(async () => {

                                        const n = Math.floor(
                                            Math.random()
                                            * replay.data!.records
                                        );

                                        await loadSample(String(n));
                                    })}
                                >
                                    <Shuffle size={15}/>
                                </button>

                            </div>

                            <div className="source-description">
                                <span className="micro">
                                    UNSW-NB15
                                </span>
                                <p>
                                    {replay.data?.records.toLocaleString()
                                        ?? "—"} historical records.
                                    Not live network traffic.
                                </p>
                                {sample && (
                                    <p>
                                        Dataset label:
                                        {" "}{sample.actual_class}
                                    </p>
                                )}
                            </div>

                        </>

                    ) : (

                        <label className="input-label">
                            Network feature JSON

                            <textarea
                                value={json}
                                disabled={busy}
                                onChange={e => setJson(e.target.value)}
                                placeholder="Paste a complete 42-feature network record."
                                spellCheck={false}
                            />

                        </label>

                    )}

                    <label className="save-option">

                        <input
                            type="checkbox"
                            checked={save}
                            disabled={busy}
                            onChange={e => setSave(e.target.checked)}
                        />

                        Save investigation

                    </label>

                    <button
                        className="primary-button execute-button"
                        disabled={busy || (
                            source === "replay"
                            && !replay.data
                        )}
                        onClick={() => perform(analyze)}
                    >

                        {busy ? "Processing…" : "Execute analysis"}

                        {busy
                            ? <LoaderCircle size={17} className="spinner"/>
                            : <ArrowUpRight size={17}/>}

                    </button>

                    {(error || schema.isError || replay.isError) && (
                        <div className="analysis-error" role="alert">
                            {error || "Backend connection unavailable."}
                        </div>
                    )}

                    {notice && (
                        <p className="notice-text" role="status">
                            {notice}
                        </p>
                    )}

                    <button
                        className="expand-trigger"
                        onClick={() => setExpanded(v => !v)}
                    >
                        Input features
                        {expanded
                            ? <ChevronDown size={15}/>
                            : <ChevronRight size={15}/>}
                    </button>

                    {expanded && (
                        <div className="input-preview">
                            <pre>
                                {json || "Load a network record first."}
                            </pre>
                        </div>
                    )}

                </section>

                <section className="detect-output">

                    {!result ? (

                        <div className="empty-analysis">

                            <div className="empty-target">
                                <ScanLine size={42} strokeWidth={0.7}/>
                            </div>

                            <span className="micro">
                                AWAITING INPUT
                            </span>

                            <h3>Ready for analysis.</h3>

                            <p>
                                Load a historical record or supply
                                network features to begin.
                            </p>

                        </div>

                    ) : (

                        <>

                            <motion.div
                                className="classification-header"
                                key={`${result.prediction}-${result.runtime.analysis_ms}`}
                                initial={{opacity: 0}}
                                animate={{opacity: 1}}
                            >

                                <div>
                                    <span className="micro">
                                        PRIMARY CLASSIFICATION
                                    </span>

                                    <h3>{result.prediction}<span>.</span></h3>

                                    <span className={
                                        result.review_priority === "High"
                                            ? "warning micro"
                                            : "micro"
                                    }>
                                        {result.review_priority.toUpperCase()}
                                        {" "}REVIEW PRIORITY
                                    </span>

                                    {investigation.actual && (
                                        <p className="dataset-label">
                                            Dataset label:
                                            {" "}{investigation.actual}
                                        </p>
                                    )}
                                </div>

                                <ScoreRing
                                    score={result.primary.binary_attack_score}
                                />

                            </motion.div>

                            <div className="result-strip">

                                <div>
                                    <span className="micro">NEURAL</span>
                                    <strong>{result.neural.prediction}</strong>
                                </div>

                                <div>
                                    <span className="micro">ANOMALY</span>
                                    <strong>
                                        {result.anomaly.flagged
                                            ? "Flagged"
                                            : "Not flagged"}
                                    </strong>
                                </div>

                                <div>
                                    <span className="micro">LATENCY</span>
                                    <strong>
                                        {result.runtime.analysis_ms.toFixed(1)}
                                        {" "}ms
                                    </strong>
                                </div>

                            </div>

                            <div className="evidence-heading">

                                <h4>Feature attribution</h4>

                                <div className="source-tabs small">

                                    <button
                                        className={stage === "binary" ? "active" : ""}
                                        onClick={() => setStage("binary")}
                                    >
                                        Binary
                                    </button>

                                    <button
                                        className={stage === "category" ? "active" : ""}
                                        disabled={!result.primary.category_explanation}
                                        onClick={() => setStage("category")}
                                    >
                                        Category
                                    </button>

                                </div>

                            </div>

                            {explanation && (
                                <AttributionChart
                                    features={explanation.features}
                                />
                            )}

                            <p className="disclaimer">
                                TreeSHAP contributions in raw model-output space.
                                Model scores are not calibrated probabilities.
                            </p>

                            <div className="evidence-heading">
                                <h4>Correlated findings</h4>
                            </div>

                            <div className="finding-list">
                                {result.correlation.reasons.map((reason, i) => (
                                    <div key={reason}>
                                        <span className="micro">
                                            {String(i+1).padStart(2,"0")}
                                        </span>
                                        <p>{reason}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="detect-export">

                                <button
                                    className="text-button"
                                    onClick={exportResult}
                                >
                                    <FileJson size={16}/>
                                    Export evidence
                                </button>

                                <span className="micro">
                                    {investigation.caseId
                                        ? `CASE / ${investigation.caseId.slice(0,8)}`
                                        : "UNSAVED RESULT"}
                                </span>

                            </div>

                            <p className="disclaimer">
                                {result.limitations.join(" ")}
                            </p>

                        </>

                    )}

                </section>

            </div>

        </section>
    );
}
