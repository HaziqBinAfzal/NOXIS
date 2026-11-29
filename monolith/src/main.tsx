import React, {
    useEffect,
    useState,
    lazy,
    Suspense
} from "react";

import { createRoot } from "react-dom/client";

import {
    QueryClient,
    QueryClientProvider,
    useQuery
} from "@tanstack/react-query";

import {
    AnimatePresence,
    motion,
    useReducedMotion
} from "motion/react";

import { Command } from "cmdk";

import * as Dialog from "@radix-ui/react-dialog";

import {
    ArrowUpRight,
    ArrowRight,
    Crosshair,
    Activity,
    Network,
    BrainCircuit,
    Archive,
    FileText,
    Cpu,
    Command as CommandIcon,
    CircleDot,
    PanelLeftClose,
    X
} from "lucide-react";

import {
    api,
    percent,
    type Health,
    type Overview
} from "./lib/api";

import {
    useWorkspace,
    type Page
} from "./store/workspace";

import Detect from "./workspaces/Detect";
import IntelligenceHub from "./components/IntelligenceHub";
import { ArrowLeft } from "lucide-react";
import NativeWorkspace from "./workspaces/NativeWorkspace";
import SpatialDesktop from "./components/SpatialDesktop";
import KineticExperience from "./components/KineticExperience";
import "./styles/monolith.css";

const Monolith = lazy(
    () => import("./components/spatial/Monolith")
);

const navigation = [
    { name: "COMMAND", icon: CircleDot, title: "Command center" },
    { name: "DETECT", icon: Crosshair, title: "Network investigation" },
    { name: "SIGNALS", icon: Activity, title: "Behavioral intelligence" },
    { name: "TRACE", icon: Network, title: "Evidence trace" },
    { name: "NEURAL", icon: BrainCircuit, title: "Model intelligence" },
    { name: "ARCHIVE", icon: Archive, title: "Investigation archive" },
    { name: "DOSSIER", icon: FileText, title: "Evidence reports" },
    { name: "SYSTEM", icon: Cpu, title: "Hardware telemetry" }
] as const;

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            retry: 1,
            staleTime: 3000,
            refetchOnWindowFocus: false
        }
    }
});

function Spatial({
    active = false,
    reduced = false
}: {
    active?: boolean;
    reduced?: boolean;
}) {
    return (
        <Suspense fallback={
            <div className="spatial-loading">
                INITIALIZING SPATIAL ENGINE
            </div>
        }>
            <Monolith
                active={active}
                reduced={reduced}
            />
        </Suspense>
    );
}

function Genesis() {

    const enter = useWorkspace(s => s.enter);

    const reduced = useReducedMotion() ?? false;

    const [hover, setHover] = useState(false);

    return (
        <motion.section
            className="genesis"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.6 }}
        >
            <div className="genesis-top">
                <span>NOXIS</span>
                <span>RESEARCH WORKSTATION / 002</span>
            </div>

            <div className="genesis-stage">
                <Spatial
                    active={hover}
                    reduced={reduced}
                />
            </div>

            <motion.div
                className="genesis-copy"
                initial={{
                    opacity: 0,
                    y: reduced ? 0 : 18
                }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                    duration: reduced ? 0 : 0.8
                }}
            >
                <div className="micro">
                    MONOLITH EDITION
                </div>

                <h1>NOXIS<span>.</span></h1>

                <p>Precision threat intelligence.</p>

                <button
                    className="primary-button"
                    onMouseEnter={() => setHover(true)}
                    onMouseLeave={() => setHover(false)}
                    onFocus={() => setHover(true)}
                    onBlur={() => setHover(false)}
                    onClick={enter}
                >
                    Enter workstation
                    <ArrowUpRight size={17}/>
                </button>
            </motion.div>

            <footer className="genesis-footer">
                <span>INTELLIGENCE / EVIDENCE / CONTROL</span>
                <button
                    className="text-button"
                    onClick={enter}
                >
                    Skip entrance <ArrowRight size={13}/>
                </button>
            </footer>
        </motion.section>
    );
}

function Metric({
    label,
    value,
    detail,
    warning = false
}: {
    label: string;
    value: string;
    detail: string;
    warning?: boolean;
}) {
    return (
        <div className="metric-block">
            <span className="micro">{label}</span>
            <strong className={warning ? "warning" : ""}>
                {value}
            </strong>
            <small>{detail}</small>
        </div>
    );
}

function CommandCenter() {

    const setPage = useWorkspace(s => s.setPage);

    const reduced = useReducedMotion() ?? false;

    const overview = useQuery({
        queryKey: ["overview"],
        queryFn: ({signal}) =>
            api<Overview>("overview", "GET", undefined, signal),
        refetchInterval: 10000
    });

    const health = useQuery({
        queryKey: ["health"],
        queryFn: ({signal}) =>
            api<Health>("health", "GET", undefined, signal),
        refetchInterval: 4000
    });

    const c = overview.data?.benchmark_comparison.test_strict;

    return (
        <section className="command-center">

            <div className="workspace-heading">
                <div>
                    <span className="micro">
                        01 / COMMAND
                    </span>
                    <h2>Intelligence<span>.</span></h2>
                    <p>Precision analysis. Evidence-led decisions.</p>
                </div>
                <span className="outline-label">
                    LOCAL RESEARCH
                </span>
            </div>

            {overview.isError && (
                <div className="notice" role="alert">
                    Backend unavailable.
                    Start the NOXIS server on port 8878.
                    <button onClick={() => overview.refetch()}>
                        Retry
                    </button>
                </div>
            )}

            <div className="command-layout">

                <div className="metric-column">

                    <Metric
                        label="ATTACK DETECTION"
                        value={c ? percent(c.v2_attack_detection_rate) : "—"}
                        detail="Strict-test benchmark"
                    />

                    <Metric
                        label="CLASSIFICATION"
                        value={c ? percent(c.v2_accuracy) : "—"}
                        detail="Multiclass accuracy"
                    />

                    <Metric
                        label="FALSE POSITIVES"
                        value={c ? percent(c.v2_false_positive_rate) : "—"}
                        detail="Known benchmark limitation"
                        warning
                    />

                </div>

                <div className="command-spatial">
                    <div className="spatial-label">
                        <span>INTELLIGENCE CORE</span>
                        <span>FIG. 01</span>
                    </div>

                    <Spatial
                        active={health.data?.status === "ready"}
                        reduced={reduced}
                    />

                    <div className="spatial-caption">
                        ILLUSTRATIVE MODEL STRUCTURE
                    </div>
                </div>

                <div className="engine-column">

                    <div className="micro">
                        INTELLIGENCE ENGINES
                    </div>

                    {[
                        ["01", "XGBoost", "Hierarchical classifier"],
                        ["02", "Residual", "Neural classification"],
                        ["03", "Autoencoder", "Behavioral analysis"],
                        ["04", "TreeSHAP", "Feature attribution"]
                    ].map(([n, name, detail]) => (
                        <div className="engine-row" key={n}>
                            <span className="engine-index">{n}</span>
                            <div>
                                <strong>{name}</strong>
                                <small>{detail}</small>
                            </div>
                            <span
                                className={
                                    "status-dot "
                                    + (
                                        health.data?.status === "ready"
                                        && !health.isError
                                        ? "online"
                                        : ""
                                    )
                                }
                            />
                        </div>
                    ))}

                    <button
                        className="text-button"
                        onClick={() => setPage("NEURAL")}
                    >
                        Model inventory <ArrowUpRight size={13}/>
                    </button>

                </div>
            </div>

            <div className="command-footer">

                <div className="footer-stat">
                    <small>ARCHIVED CASES</small>
                    <strong>{overview.data?.cases.total ?? "—"}</strong>
                </div>

                <div className="footer-stat">
                    <small>HISTORICAL REPLAY RECORDS</small>
                    <strong>
                        {overview.data?.replay_records.toLocaleString() ?? "—"}
                    </strong>
                </div>

                <button
                    className="primary-button"
                    onClick={() => setPage("DETECT")}
                >
                    Initiate analysis <ArrowUpRight size={17}/>
                </button>

            </div>

            <p className="disclaimer">
                Historical benchmark measurements, not live network traffic.
                Predictions require human review.
            </p>

        </section>
    );
}

function ConnectedWorkspace({
    page
}: {
    page: Page;
}) {

    const item = navigation.find(n => n.name === page);

    return (
        <section className="connected-workspace">
            <div className="workspace-heading">
                <div>
                    <div className="micro">NOXIS / {page}</div>
                    <h2>{item?.title}<span>.</span></h2>
                    <p>
                        Connected to the verified original workstation.
                    </p>
                </div>
            </div>

            <iframe
                className="legacy-workspace"
                title={`NOXIS ${page} workspace`}
                src={`/classic?workspace=${
                    page === "DOSSIER" ? "REPORTS" : page
                }`}
            />

        </section>
    );
}

function Workstation() {

    const page = useWorkspace(s => s.page);
    const setPage = useWorkspace(s => s.setPage);
    const exit = useWorkspace(s => s.exit);

    const reduced = useReducedMotion() ?? false;

    const [palette, setPalette] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    const health = useQuery({
        queryKey: ["health"],
        queryFn: ({signal}) =>
            api<Health>("health", "GET", undefined, signal),
        refetchInterval: 4000
    });

    const online =
        health.data?.status === "ready"
        && !health.isError;

    useEffect(() => {

        const listener = (event: KeyboardEvent) => {

            if (
                (event.ctrlKey || event.metaKey)
                && event.key.toLowerCase() === "k"
            ) {

                event.preventDefault();
                setPalette(value => !value);
            }
        };

        window.addEventListener("keydown", listener);

        return () =>
            window.removeEventListener("keydown", listener);

    }, []);

    return (
        <motion.div
            className={`workstation ${collapsed ? "collapsed" : ""}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.4 }}
        >
            <header className="topbar">

                <button
                    className="wordmark"
                    onClick={exit}
                    aria-label="Return to entrance"
                >
                    NOXIS<span>.</span>
                </button>

                <span className="edition micro">
                    MONOLITH / V2
                </span>

                <div className="topbar-right">

                    <button
                        className="palette-trigger"
                        onClick={() => setPalette(true)}
                    >
                        <CommandIcon size={14}/>
                        <span>Command</span>
                        <kbd>Ctrl K</kbd>
                    </button>

                    <span className="system-status">
                        <span className={
                            "status-dot " + (online ? "online" : "")
                        }/>
                        {online ? "CONNECTED" : "OFFLINE"}
                    </span>

                </div>
            </header>

            <aside className="rail">

                <div className="rail-label micro">WORKSPACE</div>

                <nav aria-label="Main navigation">

                    {navigation.map((item, i) => {

                        const Icon = item.icon;

                        return (
                            <button
                                key={item.name}
                                title={item.title}
                                aria-label={item.title}
                                aria-current={
                                    page === item.name
                                        ? "page"
                                        : undefined
                                }
                                className={
                                    page === item.name ? "selected" : ""
                                }
                                onClick={() => setPage(item.name)}
                            >
                                <Icon size={18} strokeWidth={1.4}/>
                                <span>{item.name}</span>
                                <small>
                                    {String(i + 1).padStart(2, "0")}
                                </small>
                            </button>
                        );
                    })}
                </nav>

                <button
                    className="collapse-button"
                    aria-label="Toggle navigation"
                    onClick={() => setCollapsed(v => !v)}
                >
                    <PanelLeftClose size={17}/>
                    <span>Collapse</span>
                </button>

            </aside>

            <main className="content">

                <AnimatePresence mode="wait">

                    <motion.div
                        key={page}
                        initial={{
                            opacity: 0,
                            y: reduced ? 0 : 6
                        }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{
                            duration: reduced ? 0 : 0.18
                        }}
                    >
                        {page === "COMMAND"
                            ? <NativeWorkspace page="COMMAND"/>
                            : page === "DETECT"
                                ? <Detect/>
                                : <NativeWorkspace page={page}/>}
                    </motion.div>

                </AnimatePresence>

            </main>

            <Dialog.Root
                open={palette}
                onOpenChange={setPalette}
            >
                <Dialog.Portal>

                    <Dialog.Overlay className="dialog-overlay"/>

                    <Dialog.Content className="command-dialog">

                        <Dialog.Title className="micro">
                            COMMAND INTERFACE
                        </Dialog.Title>

                        <Dialog.Description className="sr-only">
                            Search and open a NOXIS workspace.
                        </Dialog.Description>

                        <Dialog.Close
                            className="dialog-close"
                            aria-label="Close command palette"
                        >
                            <X size={16}/>
                        </Dialog.Close>

                        <Command>

                            <Command.Input
                                placeholder="Navigate anywhere..."
                                autoFocus
                            />

                            <Command.List>

                                <Command.Empty>
                                    No workspace found.
                                </Command.Empty>

                                {navigation.map(item => (
                                    <Command.Item
                                        key={item.name}
                                        value={`${item.name} ${item.title}`}
                                        onSelect={() => {
                                            setPage(item.name);
                                            setPalette(false);
                                        }}
                                    >
                                        <item.icon size={17}/>
                                        <span>{item.title}</span>
                                        <ArrowRight size={14}/>
                                    </Command.Item>
                                ))}

                            </Command.List>

                        </Command>

                    </Dialog.Content>

                </Dialog.Portal>
            </Dialog.Root>

        </motion.div>
    );
}


function App() {
    return <KineticExperience/>;
}

createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <QueryClientProvider client={queryClient}>
            <App/>
        </QueryClientProvider>
    </React.StrictMode>
);
