import {LiveLandingStrip} from "../workspaces/LiveNetwork";
import Velocity from "./spatial/Velocity";
import {
    Component,
    lazy,
    Suspense,
    useRef,
    useState,
    type ReactNode
} from "react";

import {
    motion,
    useReducedMotion
} from "motion/react";

import {useQuery} from "@tanstack/react-query";

import {
    ArrowUpRight,
    Layers3,
    Crosshair,
    Activity,
    Network,
    BrainCircuit,
    Archive,
    FileText,
    Cpu,
    Command as CommandIcon
} from "lucide-react";

import {api,type Health} from "../lib/api";
import type {Page} from "../store/workspace";

import "../styles/hub.css";

const Sculpture=lazy(
    ()=>import("./spatial/Singularity")
);

export const modules=[
    {name:"COMMAND",title:"Overview",
     description:"Operational intelligence",icon:Layers3},
    {name:"DETECT",title:"Analyze",
     description:"Network investigation",icon:Crosshair},
    {name:"SIGNALS",title:"Anomalies",
     description:"Behavioral intelligence",icon:Activity},
    {name:"TRACE",title:"Evidence",
     description:"Model explainability",icon:Network},
    {name:"NEURAL",title:"Models",
     description:"Scientific evaluation",icon:BrainCircuit},
    {name:"ARCHIVE",title:"Incidents",
     description:"Investigation archive",icon:Archive},
    {name:"DOSSIER",title:"Reports",
     description:"Analytical evidence",icon:FileText},
    {name:"SYSTEM",title:"Telemetry",
     description:"Hardware instrumentation",icon:Cpu}
] as const;

class SpatialBoundary extends Component<
    {children:ReactNode},
    {failed:boolean}
>{
    state={failed:false};

    static getDerivedStateFromError(){
        return {failed:true};
    }

    render(){
        return this.state.failed
            ?<div className="singularity-fallback"/>
            :this.props.children;
    }
}



export default function IntelligenceHub({
    onSelect,
    onPalette
}:{
    onSelect:(page:Page)=>void;
    onPalette:()=>void;
}){

    const reduced=useReducedMotion()??false;

    const health=useQuery({
        queryKey:["health"],
        queryFn:()=>api<Health>("health"),
        refetchInterval:4000
    });

    const online=
        health.data?.status==="ready"
        &&!health.isError;

    return <section className="velocity-home">

        <Velocity reduced={reduced}/>

        <header className="velocity-header">

            <span className="velocity-logo">
                NOXIS.
            </span>

            <span className="velocity-edition">
                VELOCITY / 005
            </span>

            <div className="velocity-status">

                <i className={
                    online?"online":""
                }/>

                {online
                    ?"SYSTEM ONLINE"
                    :health.isPending
                        ?"CONNECTING"
                        :"SYSTEM OFFLINE"}

            </div>

            <button
                onClick={onPalette}
                aria-label="Open command palette"
            >
                <CommandIcon size={16}/>
                <kbd>Ctrl K</kbd>
            </button>

        </header>

        <main className="velocity-hero">

            <motion.div

                className="velocity-copy"

                initial={{
                    opacity:0,
                    y:reduced?0:20
                }}

                animate={{
                    opacity:1,
                    y:0
                }}

                transition={{
                    duration:reduced?0:.8
                }}
            >

                <div className="velocity-kicker">
                    <i/>
                    VELOCITY
                </div>

                <h1>NOXIS<span>.</span></h1>

                <h2>Precision threat analysis.</h2>

                <p>
                    Network intelligence, deep learning
                    and explainable AI.
                </p>

            </motion.div>

            <div className="velocity-art-label">
                GENERATIVE FLOW FIELD
                <br/>
                INTERACTIVE / 005
            </div>

        </main>

        <section className="velocity-navigation">

            <div className="velocity-section-label">

                <span>SELECT A MODULE</span>

                <i/>

                <span>01 — 08</span>

            </div>

            <div className="velocity-grid">

                {modules.map((item,i)=>{

                    const Icon=item.icon;

                    return <motion.button

                        key={item.name}

                        className="velocity-module"

                        aria-label={item.title}

                        onClick={()=>onSelect(item.name)}

                        initial={{
                            opacity:0,
                            y:reduced?0:12
                        }}

                        animate={{
                            opacity:1,
                            y:0
                        }}

                        transition={{
                            duration:reduced?0:.4,
                            delay:reduced?0:i*.045
                        }}

                        onPointerMove={event=>{

                            if(reduced)return;

                            const r=event.currentTarget
                                .getBoundingClientRect();

                            event.currentTarget.style
                                .setProperty(
                                    "--px",
                                    (event.clientX-r.left)+"px"
                                );

                            event.currentTarget.style
                                .setProperty(
                                    "--py",
                                    (event.clientY-r.top)+"px"
                                );
                        }}
                    >

                        <Icon
                            size={23}
                            strokeWidth={1.15}
                        />

                        <div>

                            <strong>
                                {item.name}
                            </strong>

                            <small>
                                {item.description}
                            </small>

                        </div>

                        <ArrowUpRight
                            size={15}
                            strokeWidth={1.2}
                        />

                    </motion.button>;
                })}

            </div>

        </section>

        <LiveLandingStrip/>

        <footer className="velocity-footer">

            <span>
                NOXIS / INTELLIGENCE WORKSTATION
            </span>

            <span>
                INTELLIGENCE · EVIDENCE · CONTROL
            </span>

            <span>
                {online
                    ?"LOCAL INFERENCE / "+
                        health.data!.device.toUpperCase()
                    :"INFERENCE UNAVAILABLE"}
            </span>

        </footer>

    </section>;
}
