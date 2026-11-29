import LiveNetwork from "./LiveNetwork";
import {
    useState,
    useEffect,
    useRef,
    useMemo
} from "react";

import {
    useQuery,
    useQueryClient
} from "@tanstack/react-query";

import {
    motion,
    useReducedMotion
} from "motion/react";

import ReactECharts from "echarts-for-react";

import type { EChartsOption } from "echarts";

import {
    Play,
    Pause,
    ArrowUpRight,
    Download,
    Search,
    RefreshCw,
    Trash2,
    Network,
    Activity
} from "lucide-react";

import {api, percent} from "../lib/api";

import type {
    Overview
} from "../lib/api";

import type {
    Analysis,
    AnalysisResponse,
    NetworkRecord,
    ReplaySample
} from "../lib/intelligence";

import type {Page} from "../store/workspace";

import {useInvestigation} from "../store/investigation";

import AttributionChart from "../components/charts/AttributionChart";

import "../styles/dynamic.css";


const palette = [
    "#e5e5e5",
    "#929292",
    "#b67d7d",
    "#565656"
];

const axis = {
    axisLine: {
        lineStyle: {color:"#333"}
    },
    axisLabel: {
        color:"#999",
        fontSize:10
    },
    splitLine: {
        lineStyle:{color:"#1d1d1d"}
    }
};

const tooltip = {
    backgroundColor:"#101010",
    borderColor:"#393939",
    textStyle:{color:"#ddd",fontSize:12}
};

function Chart({
    option,
    height=300,
    onEvents
}:{
    option:EChartsOption;
    height?:number;
    onEvents?:Record<string,(event:any)=>void>;
}){

    const reduced=useReducedMotion();

    return <ReactECharts
        option={{
            backgroundColor:"transparent",
            color:palette,
            animation:!reduced,
            animationDuration:450,
            animationDurationUpdate:250,
            textStyle:{
                fontFamily:"Segoe UI, Arial",
                color:"#aaa"
            },
            ...option
        }}
        style={{height,width:"100%"}}
        opts={{renderer:"canvas"}}
        onEvents={onEvents}
        notMerge
    />;
}

function Heading({
    code,title,description
}:{
    code:string;
    title:string;
    description:string;
}){
    return <div className="dynamic-heading">
        <div className="micro">{code}</div>
        <h2>{title}<span>.</span></h2>
        <p>{description}</p>
    </div>;
}

function Metric({
    label,value,note
}:{
    label:string;
    value:string;
    note?:string;
}){
    return <div className="dynamic-metric">
        <span className="micro">{label}</span>
        <motion.strong
            key={value}
            initial={{opacity:.55}}
            animate={{opacity:1}}
        >
            {value}
        </motion.strong>
        <small>{note}</small>
    </div>;
}

function Empty({text}:{text:string}){
    return <div className="dynamic-empty">
        <Network size={38} strokeWidth={.7}/>
        <p>{text}</p>
    </div>;
}

function download(name:string,data:unknown){

    const url=URL.createObjectURL(
        new Blob(
            [JSON.stringify(data,null,2)],
            {type:"application/json"}
        )
    );

    const link=document.createElement("a");

    link.href=url;
    link.download=name;
    link.click();

    setTimeout(()=>URL.revokeObjectURL(url),1500);
}

function ErrorText({message}:{message:string}){
    return message
        ? <p role="alert" className="dynamic-error">
            {message}
          </p>
        : null;
}

interface ModelMetrics{
    accuracy:number;
    macro_f1:number;
    balanced_accuracy:number;
    confusion_matrix:number[][];
    binary_intrusion:{
        false_positive_rate:number;
        attack_detection_rate:number;
    };
}

interface Evaluation{
    classes:string[];
    selected_model:string;
    test_sets:Record<string,Record<string,ModelMetrics>>;
}

interface ModelInventory{
    v1_evaluation:Evaluation;
    v2_evaluation:Evaluation;

    neural:Record<string,unknown>;

    anomaly:{
        threshold:number;
        validation_roc_auc:number;
        validation_attack_flag_rate:number;
        validation_false_positive_rate:number;
        training_records:number;
        per_class:Record<string,{
            flagged_rate:number;
            samples:number;
        }>;
    };
}

function useModels(){
    return useQuery({
        queryKey:["models"],
        queryFn:()=>api<ModelInventory>("models"),
        staleTime:60000
    });
}


function CommandCenter(){

    const overview=useQuery({
        queryKey:["overview"],
        queryFn:()=>api<Overview>("overview"),
        refetchInterval:5000
    });

    const o=overview.data;
    const c=o?.benchmark_comparison.test_strict;

    const graph:EChartsOption={

        tooltip,

        series:[{
            type:"graph",
            layout:"force",
            roam:true,
            draggable:true,

            force:{
                repulsion:350,
                edgeLength:[110,180],
                gravity:.08
            },

            label:{
                show:true,
                color:"#ddd",
                position:"bottom",
                fontSize:11
            },

            lineStyle:{
                color:"#777",
                opacity:.7,
                width:1.2
            },

            data:[
                {
                    name:"Network input",
                    symbolSize:48,
                    itemStyle:{color:"#aaa"}
                },
                {
                    name:"XGBoost",
                    symbolSize:64
                },
                {
                    name:"Neural",
                    symbolSize:50
                },
                {
                    name:"Autoencoder",
                    symbolSize:50
                },
                {
                    name:"TreeSHAP",
                    symbolSize:43
                },
                {
                    name:"Correlation",
                    symbolSize:64
                },
                {
                    name:"Analyst review",
                    symbolSize:48
                }
            ],

            links:[
                {source:"Network input",target:"XGBoost"},
                {source:"Network input",target:"Neural"},
                {source:"Network input",target:"Autoencoder"},
                {source:"XGBoost",target:"TreeSHAP"},
                {source:"TreeSHAP",target:"Correlation"},
                {source:"Neural",target:"Correlation"},
                {source:"Autoencoder",target:"Correlation"},
                {source:"Correlation",target:"Analyst review"}
            ],

            edgeSymbol:["none","arrow"],
            edgeSymbolSize:6,

            emphasis:{focus:"adjacency"}
        }]
    };

    return <section>

        <Heading
            code="01 / COMMAND"
            title="Intelligence"
            description="Operational overview and connected intelligence architecture."
        />

        <ErrorText message={
            overview.error?.message??""
        }/>

        <div className="dynamic-metrics">

            <Metric
                label="ATTACK DETECTION"
                value={c?percent(c.v2_attack_detection_rate):"—"}
                note="Strict historical test"
            />

            <Metric
                label="MULTICLASS ACCURACY"
                value={c?percent(c.v2_accuracy):"—"}
                note="V2 selected model"
            />

            <Metric
                label="FALSE POSITIVES"
                value={c?percent(c.v2_false_positive_rate):"—"}
                note="Known benchmark limitation"
            />

            <Metric
                label="INVESTIGATIONS"
                value={String(o?.cases.total??"—")}
                note="Local archive"
            />

        </div>

        <div className="dynamic-columns">

            <article className="dynamic-panel">

                <div className="panel-heading">
                    <span>Intelligence architecture</span>
                    <small>INTERACTIVE / DRAG + ZOOM</small>
                </div>

                <Chart option={graph} height={410}/>

                <p className="disclaimer">
                    Actual processing architecture, not physical
                    network topology.
                </p>

            </article>

            <article className="dynamic-panel">

                <div className="panel-heading">
                    Model evolution
                </div>

                {c&&<Chart option={{
                    tooltip,
                    legend:{
                        textStyle:{color:"#aaa"},
                        bottom:0
                    },
                    grid:{
                        left:40,right:20,
                        top:20,bottom:65
                    },
                    xAxis:{
                        ...axis,
                        type:"category",
                        data:[
                            "Accuracy",
                            "Macro F1",
                            "Detection",
                            "False positives"
                        ],
                        axisLabel:{
                            color:"#aaa",
                            fontSize:9,
                            interval:0
                        }
                    },
                    yAxis:{
                        ...axis,type:"value",
                        min:0,max:100
                    },
                    series:[
                        {
                            name:"V1",
                            type:"bar",
                            data:[
                                c.v1_accuracy,
                                c.v1_macro_f1,
                                c.v1_attack_detection_rate,
                                c.v1_false_positive_rate
                            ].map(n=>n*100)
                        },
                        {
                            name:"V2",
                            type:"bar",
                            data:[
                                c.v2_accuracy,
                                c.v2_macro_f1,
                                c.v2_attack_detection_rate,
                                c.v2_false_positive_rate
                            ].map(n=>n*100)
                        }
                    ]
                }} height={410}/>}

                <p className="disclaimer">
                    Both generations evaluated against the
                    previously inspected strict partition.
                </p>

            </article>

        </div>

    </section>;
}


interface Signal{
    index:number;
    actual:string;
    prediction:string;
    score:number;
    anomaly:number;
    flagged:boolean;
    latency:number;
}

function Signals(){

    const [running,setRunning]=useState(false);
    const [speed,setSpeed]=useState(650);
    const [start,setStart]=useState("0");
    const [samples,setSamples]=useState<Signal[]>([]);
    const [error,setError]=useState("");

    const cursor=useRef(0);

    const saveResult=useInvestigation(s=>s.saveResult);

    const models=useModels();

    const replay=useQuery({
        queryKey:["replay"],
        queryFn:()=>api<{records:number;live:boolean}>("replay")
    });

    const total=replay.data?.records??0;

    useEffect(()=>{

        if(!running||!total)return;

        let cancelled=false;
        let timer:ReturnType<typeof setTimeout>;

        async function tick(){

            try{

                const index=cursor.current;

                const sample=await api<ReplaySample>(
                    `replay/${index}`
                );

                if(cancelled)return;

                const response=await api<AnalysisResponse>(
                    "replay/analyze",
                    "POST",
                    {index,save:false}
                );

                if(cancelled)return;

                const a=response.analysis;

                setSamples(previous=>[
                    ...previous,
                    {
                        index,
                        actual:sample.actual_class,
                        prediction:a.prediction,
                        score:a.primary.binary_attack_score,
                        anomaly:a.anomaly.threshold_ratio,
                        flagged:a.anomaly.flagged,
                        latency:a.runtime.analysis_ms
                    }
                ].slice(-100));

                saveResult(
                    a,
                    sample.record,
                    sample.actual_class,
                    null
                );

                cursor.current=(index+1)%total;

                timer=setTimeout(tick,speed);

            }catch(e){

                if(cancelled)return;

                setError(
                    e instanceof Error?e.message:String(e)
                );

                setRunning(false);
            }
        }

        void tick();

        return ()=>{
            cancelled=true;
            clearTimeout(timer);
        };

    },[running,speed,total,saveResult]);

    const latest=samples.at(-1);

    return <section>

        <Heading
            code="03 / SIGNALS"
            title="Behavioral intelligence"
            description="Continuous analysis of genuine historical network records."
        />

        <div className="dynamic-control-bar">

            <span className={
                `live-indicator ${running?"playing":""}`
            }/>

            <span className="micro">
                {running?"REPLAY ACTIVE":"REPLAY PAUSED"}
            </span>

            <input
                type="number"
                min="0"
                max={Math.max(0,total-1)}
                value={start}
                disabled={running}
                aria-label="Starting record"
                onChange={e=>setStart(e.target.value)}
            />

            <select
                value={speed}
                aria-label="Replay interval"
                onChange={e=>setSpeed(Number(e.target.value))}
            >
                <option value={1500}>Slow</option>
                <option value={650}>Normal</option>
                <option value={200}>Fast</option>
            </select>

            <button
                className="dynamic-primary"
                disabled={!total}
                onClick={()=>{

                    if(running){
                        setRunning(false);
                        return;
                    }

                    if(!samples.length){

                        const index=Number(start);

                        if(
                            !start.trim()
                            ||!Number.isInteger(index)
                            ||index<0||index>=total
                        ){
                            setError("Invalid replay index.");
                            return;
                        }

                        cursor.current=index;
                    }

                    setError("");
                    setRunning(true);
                }}
            >
                {running?<Pause size={15}/>:<Play size={15}/>}
                {running?"Pause":"Start replay"}
            </button>

            <button
                disabled={running}
                onClick={()=>{
                    setSamples([]);
                    cursor.current=0;
                    setError("");
                }}
            >
                <RefreshCw size={14}/> Reset
            </button>

        </div>

        <ErrorText message={error||replay.error?.message||""}/>

        <p className="disclaimer">
            Historical UNSW-NB15 replay — not live packet capture.
            Replay does not save cases automatically.
        </p>

        <div className="dynamic-metrics">

            <Metric
                label="LATEST CLASSIFICATION"
                value={latest?.prediction??"—"}
                note={latest?`Dataset: ${latest.actual}`:"Awaiting replay"}
            />

            <Metric
                label="ATTACK SCORE"
                value={latest?percent(latest.score):"—"}
                note="Uncalibrated model score"
            />

            <Metric
                label="ANOMALY RATIO"
                value={latest?latest.anomaly.toFixed(2)+"×":"—"}
                note="Relative to threshold"
            />

            <Metric
                label="INFERENCE LATENCY"
                value={latest?latest.latency.toFixed(1)+" ms":"—"}
            />

        </div>

        <article className="dynamic-panel">

            <div className="panel-heading">
                <span>Network intelligence stream</span>
                <small>LAST 100 ANALYZED RECORDS</small>
            </div>

            <Chart height={320} option={{
                tooltip:{...tooltip,trigger:"axis"},
                legend:{
                    bottom:0,
                    textStyle:{color:"#aaa"}
                },
                grid:{
                    left:50,right:55,
                    top:25,bottom:60
                },
                xAxis:{
                    ...axis,
                    type:"category",
                    data:samples.map(s=>String(s.index))
                },
                yAxis:[
                    {...axis,type:"value",min:0,max:1},
                    {...axis,type:"value",min:0}
                ],
                series:[
                    {
                        name:"Attack score",
                        type:"line",
                        smooth:false,
                        showSymbol:false,
                        areaStyle:{opacity:.07},
                        data:samples.map(s=>s.score)
                    },
                    {
                        name:"Anomaly ratio",
                        type:"line",
                        yAxisIndex:1,
                        showSymbol:false,
                        data:samples.map(s=>s.anomaly)
                    }
                ]
            }}/>

        </article>

        <div className="dynamic-columns">

            <article className="dynamic-panel">

                <div className="panel-heading">
                    Recent classifications
                </div>

                <div className="signal-feed">

                    {samples.slice(-12).reverse().map(s=>
                        <motion.div
                            className="signal-row"
                            key={`${s.index}-${s.latency}`}
                            initial={{opacity:.3,x:-8}}
                            animate={{opacity:1,x:0}}
                        >
                            <span className="micro">
                                #{s.index}
                            </span>

                            <strong>{s.prediction}</strong>

                            <span>
                                {percent(s.score)}
                            </span>

                            <span className={
                                s.flagged?"warning":"muted"
                            }>
                                {s.flagged?"ANOMALY":"NO FLAG"}
                            </span>

                        </motion.div>
                    )}

                    {!samples.length&&<Empty text="Start replay to populate the signal stream."/>}

                </div>

            </article>

            <article className="dynamic-panel">

                <div className="panel-heading">
                    Validation anomaly profile
                </div>

                {models.data&&<Chart option={{
                    tooltip,
                    grid:{
                        left:115,right:35,
                        top:15,bottom:35
                    },
                    xAxis:{
                        ...axis,type:"value",
                        min:0,max:100
                    },
                    yAxis:{
                        ...axis,
                        type:"category",
                        data:Object.keys(
                            models.data.anomaly.per_class
                        )
                    },
                    series:[{
                        type:"bar",
                        barMaxWidth:12,
                        data:Object.values(
                            models.data.anomaly.per_class
                        ).map(v=>v.flagged_rate*100)
                    }]
                }} height={360}/>}

                <p className="disclaimer">
                    Validation flag rates. Anomaly detection
                    is supplementary evidence.
                </p>

            </article>

        </div>

    </section>;
}


function Trace(){

    const analysis=useInvestigation(s=>s.result);

    const [selected,setSelected]=useState("Prediction");

    const graph=useMemo<EChartsOption>(()=>{

        if(!analysis)return {};

        const features=
            analysis.primary.binary_explanation.features;

        const data=[
            {
                id:"prediction",
                name:analysis.prediction,
                symbolSize:66,
                category:0
            },
            {
                id:"primary",
                name:"Primary classifier",
                symbolSize:44,
                category:1
            },
            {
                id:"neural",
                name:analysis.neural.prediction,
                symbolSize:37,
                category:2
            },
            {
                id:"anomaly",
                name:analysis.anomaly.flagged
                    ?"Anomaly flagged"
                    :"No anomaly flag",
                symbolSize:40,
                category:3
            },
            ...features.map(f=>({
                id:f.feature,
                name:f.feature,
                symbolSize:
                    20+Math.min(35,
                        Math.abs(f.contribution)*10),
                category:4,
                value:f.contribution
            }))
        ];

        return {

            tooltip,

            series:[{

                type:"graph",
                layout:"force",
                roam:true,
                draggable:true,

                categories:[
                    {name:"Prediction"},
                    {name:"Classifier"},
                    {name:"Neural"},
                    {name:"Anomaly"},
                    {name:"Feature"}
                ],

                force:{
                    repulsion:280,
                    edgeLength:[80,145],
                    gravity:.09
                },

                label:{
                    show:true,
                    position:"bottom",
                    color:"#ccc",
                    fontSize:11
                },

                lineStyle:{
                    color:"#888",
                    opacity:.6
                },

                data,

                links:[
                    {source:"primary",target:"prediction"},
                    {source:"neural",target:"prediction"},
                    {source:"anomaly",target:"prediction"},
                    ...features.map(f=>({
                        source:f.feature,
                        target:"primary",
                        value:f.contribution
                    }))
                ],

                emphasis:{
                    focus:"adjacency"
                }
            }]
        };

    },[analysis]);

    const feature=analysis?.primary.binary_explanation
        .features.find(f=>f.feature===selected);

    return <section>

        <Heading
            code="04 / TRACE"
            title="Evidence architecture"
            description="Explore the relationships behind an actual model decision."
        />

        {!analysis?<Empty text="Run an investigation or start historical replay first."/>:

        <>

            <div className="dynamic-columns trace-columns">

                <article className="dynamic-panel">

                    <div className="panel-heading">
                        <span>Evidence relationship graph</span>
                        <small>DRAG / ZOOM / SELECT</small>
                    </div>

                    <Chart
                        option={graph}
                        height={490}
                        onEvents={{
                            click:event=>{
                                if(event.dataType==="node"){
                                    setSelected(
                                        event.data?.id??"Prediction"
                                    );
                                }
                            }
                        }}
                    />

                </article>

                <article className="dynamic-panel">

                    <div className="panel-heading">
                        Evidence inspector
                    </div>

                    <h3 className="inspector-title">
                        {feature?.feature??selected}
                    </h3>

                    {feature?<>

                        <p>
                            Observed value:
                            {" "}{String(feature.observed_value)}
                        </p>

                        <p>
                            Contribution:
                            {" "}{feature.contribution.toFixed(6)}
                        </p>

                        <p>
                            Direction: {feature.direction}
                        </p>

                    </>:<>

                        <p>
                            Primary prediction:
                            {" "}{analysis.prediction}
                        </p>

                        <p>
                            Neural prediction:
                            {" "}{analysis.neural.prediction}
                        </p>

                        <p>
                            Anomaly threshold ratio:
                            {" "}{analysis.anomaly.threshold_ratio.toFixed(3)}
                        </p>

                        <p>
                            Category agreement:
                            {" "}{analysis.correlation.category_agreement
                                ?"Yes":"No"}
                        </p>

                    </>}

                    {analysis.correlation.reasons.map(reason=>
                        <p className="evidence-line" key={reason}>
                            {reason}
                        </p>
                    )}

                    <p className="disclaimer">
                        Graph edges represent model evidence
                        associations, not causal or physical connections.
                    </p>

                </article>

            </div>

            <article className="dynamic-panel">

                <div className="panel-heading">
                    Signed feature contributions
                </div>

                <AttributionChart
                    key={analysis.runtime.analysis_ms}
                    features={
                        analysis.primary.binary_explanation.features
                    }
                />

            </article>

        </>}

    </section>;
}


function Neural(){

    const query=useModels();

    const [generation,setGeneration]=useState("v2");
    const [partition,setPartition]=useState("test_strict");
    const [model,setModel]=useState("");
    const [cell,setCell]=useState("");

    const evaluation=generation==="v2"
        ?query.data?.v2_evaluation
        :query.data?.v1_evaluation;

    const candidates=
        evaluation?.test_sets[partition]??{};

    const keys=Object.keys(candidates);

    const selected=keys.includes(model)
        ?model
        :evaluation?.selected_model??keys[0];

    const metrics=selected
        ?candidates[selected]
        :undefined;

    const classes=evaluation?.classes??[];

    const matrix=(metrics?.confusion_matrix??[])
        .flatMap((row,y)=>
            row.map((n,x)=>[x,y,n])
        );

    return <section>

        <Heading
            code="05 / NEURAL"
            title="Model intelligence"
            description="Scientific evaluation of both classification generations."
        />

        <ErrorText message={query.error?.message??""}/>

        <div className="dynamic-control-bar">

            <select
                value={generation}
                aria-label="Model generation"
                onChange={e=>{
                    setGeneration(e.target.value);
                    setModel("");
                    setCell("");
                }}
            >
                <option value="v1">Generation 01</option>
                <option value="v2">Generation 02</option>
            </select>

            <select
                value={partition}
                aria-label="Evaluation partition"
                onChange={e=>{
                    setPartition(e.target.value);
                    setCell("");
                }}
            >
                <option value="test_strict">Strict test</option>
                <option value="test_benchmark">Benchmark test</option>
            </select>

            <select
                value={selected??""}
                aria-label="Classifier"
                onChange={e=>{
                    setModel(e.target.value);
                    setCell("");
                }}
            >
                {keys.map(key=>
                    <option key={key} value={key}>
                        {key.replaceAll("_"," ")}
                    </option>
                )}
            </select>

        </div>

        {metrics&&<>

            <div className="dynamic-metrics">

                <Metric
                    label="ACCURACY"
                    value={percent(metrics.accuracy)}
                />

                <Metric
                    label="MACRO F1"
                    value={percent(metrics.macro_f1)}
                />

                <Metric
                    label="BALANCED ACCURACY"
                    value={percent(metrics.balanced_accuracy)}
                />

                <Metric
                    label="FALSE POSITIVES"
                    value={percent(
                        metrics.binary_intrusion.false_positive_rate
                    )}
                />

            </div>

            <article className="dynamic-panel">

                <div className="panel-heading">
                    <span>Confusion matrix</span>
                    <small>SELECT ANY CELL</small>
                </div>

                <Chart
                    height={490}
                    option={{
                        tooltip,
                        grid:{
                            left:120,right:35,
                            top:20,bottom:120
                        },
                        xAxis:{
                            type:"category",
                            data:classes,
                            name:"Predicted",
                            nameLocation:"middle",
                            nameGap:100,
                            axisLabel:{
                                rotate:40,
                                color:"#aaa",
                                interval:0
                            }
                        },
                        yAxis:{
                            type:"category",
                            inverse:true,
                            data:classes,
                            name:"Actual",
                            axisLabel:{color:"#aaa"}
                        },
                        visualMap:{
                            min:0,
                            max:Math.max(
                                ...matrix.map(v=>v[2]),1
                            ),
                            calculable:true,
                            orient:"horizontal",
                            bottom:0,
                            left:"center",
                            textStyle:{color:"#aaa"},
                            inRange:{
                                color:[
                                    "#111111",
                                    "#414141",
                                    "#bcbcbc",
                                    "#efefef"
                                ]
                            }
                        },
                        series:[{
                            type:"heatmap",
                            data:matrix,
                            label:{
                                show:true,
                                fontSize:9,
                                color:"#a88282"
                            },
                            emphasis:{
                                itemStyle:{
                                    borderColor:"#fff",
                                    borderWidth:1
                                }
                            }
                        }]
                    }}
                    onEvents={{
                        click:event=>{
                            const [x,y,count]=event.data;

                            setCell(
                                `Actual: ${classes[y]} · `
                                +`Predicted: ${classes[x]} · `
                                +`${count.toLocaleString()} records`
                            );
                        }
                    }}
                />

                <p className="cell-inspection">
                    {cell||"Click a matrix cell to inspect its exact count."}
                </p>

            </article>

        </>}

        <article className="dynamic-panel">

            <div className="panel-heading">
                Comparative classifier performance
            </div>

            <Chart height={330} option={{
                tooltip:{...tooltip,trigger:"axis"},
                legend:{
                    bottom:0,
                    textStyle:{color:"#aaa"}
                },
                grid:{
                    left:155,right:35,
                    top:15,bottom:45
                },
                xAxis:{
                    ...axis,type:"value",
                    min:0,max:100
                },
                yAxis:{
                    ...axis,
                    type:"category",
                    data:keys
                },
                series:[
                    {
                        name:"Accuracy",
                        type:"bar",
                        data:keys.map(k=>
                            candidates[k].accuracy*100)
                    },
                    {
                        name:"Macro F1",
                        type:"bar",
                        data:keys.map(k=>
                            candidates[k].macro_f1*100)
                    }
                ]
            }}/>

        </article>

        <p className="disclaimer">
            V2 was developed after inspection of V1 test
            results. These are comparative historical benchmarks,
            not independent external validation.
        </p>

    </section>;
}


interface Telemetry{
    cpu_percent:number;
    cpu_threads:number;
    ram_percent:number;
    ram_total_gib:number;
    ram_used_gib:number;
    cuda_available:boolean;
    gpu:{
        name:string;
        utilization_percent:number|null;
        temperature_c:number|null;
        memory_used_mib:number|null;
        memory_total_mib:number|null;
    }|null;
}

interface TelemetrySample{
    time:string;
    cpu:number;
    ram:number;
    gpu:number|null;
    temperature:number|null;
}

function System(){

    const [history,setHistory]=
        useState<TelemetrySample[]>([]);

    const [current,setCurrent]=
        useState<Telemetry|null>(null);

    const [error,setError]=useState("");

    const [paused,setPaused]=useState(false);

    useEffect(()=>{

        if(paused)return;

        let cancelled=false;
        let timer:ReturnType<typeof setTimeout>;

        async function tick(){

            try{

                const data=await api<Telemetry>(
                    "telemetry"
                );

                if(cancelled)return;

                setCurrent(data);

                setHistory(previous=>[
                    ...previous,
                    {
                        time:new Date().toLocaleTimeString(
                            "en-GB",
                            {hour12:false}
                        ),
                        cpu:data.cpu_percent,
                        ram:data.ram_percent,
                        gpu:data.gpu?.utilization_percent??null,
                        temperature:data.gpu?.temperature_c??null
                    }
                ].slice(-90));

                setError("");

            }catch(e){

                if(cancelled)return;

                setError(
                    e instanceof Error?e.message:String(e)
                );
            }

            if(!cancelled){
                timer=setTimeout(tick,1000);
            }
        }

        void tick();

        return ()=>{
            cancelled=true;
            clearTimeout(timer);
        };

    },[paused]);

    const t=current;

    return <section>

        <Heading
            code="08 / SYSTEM"
            title="System instrumentation"
            description="Measured local hardware telemetry."
        />

        <div className="dynamic-control-bar">

            <span className={
                `live-indicator ${!paused&&!error?"playing":""}`
            }/>

            <span className="micro">
                {paused?"MONITOR PAUSED":
                    error?"TELEMETRY UNAVAILABLE":
                    t?"LIVE TELEMETRY":"CONNECTING"}
            </span>

            <button onClick={()=>setPaused(v=>!v)}>
                {paused?<Play size={14}/>:<Pause size={14}/>}
                {paused?"Resume":"Pause"}
            </button>

        </div>

        <ErrorText message={error}/>

        <div className="dynamic-metrics">

            <Metric
                label="CPU"
                value={t?t.cpu_percent.toFixed(1)+"%":"—"}
                note={t?`${t.cpu_threads} logical threads`:""}
            />

            <Metric
                label="MEMORY"
                value={t?t.ram_percent.toFixed(1)+"%":"—"}
                note={t?`${t.ram_used_gib.toFixed(1)} GiB used`:""}
            />

            <Metric
                label="GPU"
                value={t?.gpu?.utilization_percent==null
                    ?"—":t.gpu.utilization_percent+"%"}
                note={t?.gpu?.name??"GPU unavailable"}
            />

            <Metric
                label="TEMPERATURE"
                value={t?.gpu?.temperature_c==null
                    ?"—":t.gpu.temperature_c+"°C"}
            />

        </div>

        <article className="dynamic-panel">

            <div className="panel-heading">
                <span>Hardware utilization</span>
                <small>LIVE SAMPLE HISTORY</small>
            </div>

            <Chart height={340} option={{
                tooltip:{...tooltip,trigger:"axis"},
                grid:{
                    left:45,right:25,
                    top:20,bottom:60
                },
                legend:{
                    bottom:0,
                    textStyle:{color:"#aaa"}
                },
                xAxis:{
                    ...axis,type:"category",
                    data:history.map(s=>s.time)
                },
                yAxis:{
                    ...axis,type:"value",
                    min:0,max:100
                },
                series:[
                    {
                        name:"CPU",
                        type:"line",
                        showSymbol:false,
                        data:history.map(s=>s.cpu),
                        areaStyle:{opacity:.05}
                    },
                    {
                        name:"RAM",
                        type:"line",
                        showSymbol:false,
                        data:history.map(s=>s.ram)
                    },
                    {
                        name:"GPU",
                        type:"line",
                        showSymbol:false,
                        connectNulls:false,
                        data:history.map(s=>s.gpu)
                    }
                ]
            }}/>

        </article>

        <div className="dynamic-columns">

            <article className="dynamic-panel">

                <div className="panel-heading">
                    GPU thermal history
                </div>

                <Chart height={240} option={{
                    tooltip:{...tooltip,trigger:"axis"},
                    grid:{
                        left:45,right:25,
                        top:20,bottom:35
                    },
                    xAxis:{
                        ...axis,type:"category",
                        data:history.map(s=>s.time)
                    },
                    yAxis:{
                        ...axis,type:"value",
                        min:0,max:100
                    },
                    series:[{
                        type:"line",
                        showSymbol:false,
                        data:history.map(s=>s.temperature)
                    }]
                }}/>

            </article>

            <article className="dynamic-panel">

                <div className="panel-heading">
                    GPU memory
                </div>

                <Chart height={240} option={{
                    tooltip,
                    series:[{
                        type:"gauge",
                        min:0,
                        max:100,
                        radius:"85%",
                        startAngle:210,
                        endAngle:-30,
                        progress:{
                            show:true,
                            width:5
                        },
                        axisLine:{
                            lineStyle:{
                                width:5,
                                color:[[1,"#262626"]]
                            }
                        },
                        axisTick:{show:false},
                        splitLine:{show:false},
                        axisLabel:{show:false},
                        pointer:{show:false},
                        detail:{
                            color:"#ddd",
                            fontSize:28,
                            formatter:"{value}%"
                        },
                        data:(
                            t?.gpu?.memory_used_mib!=null
                            &&t.gpu.memory_total_mib!=null
                            &&t.gpu.memory_total_mib>0
                        )?[{
                            value:Number(
                                (
                                    t.gpu.memory_used_mib
                                    /t.gpu.memory_total_mib*100
                                ).toFixed(1)
                            )
                        }]:[]
                    }]
                }}/>

                <p className="disclaimer">
                    {t?.gpu?.memory_used_mib==null
                        ?"GPU memory measurement unavailable."
                        :`${t.gpu.memory_used_mib} MiB used`}
                </p>

            </article>

        </div>

    </section>;
}


interface CaseSummary{
    id:string;
    prediction:string;
    priority:string;
    status:string;
    created_at:string;
    source:string;
    notes:string;
}

interface CaseDetail extends CaseSummary{
    evidence:{
        input:NetworkRecord;
        analysis:Analysis;
    };
}

function Archive(){

    const client=useQueryClient();

    const [priority,setPriority]=useState("");
    const [status,setStatus]=useState("");
    const [search,setSearch]=useState("");
    const [offset,setOffset]=useState(0);

    const [selected,setSelected]=useState<CaseDetail|null>(null);

    const [notes,setNotes]=useState("");
    const [review,setReview]=useState("Open");

    const [error,setError]=useState("");
    const [busy,setBusy]=useState(false);

    const list=useQuery({

        queryKey:["cases",priority,status,offset],

        queryFn:()=>{

            const params=new URLSearchParams({
                limit:"50",
                offset:String(offset)
            });

            if(priority)params.set("priority",priority);
            if(status)params.set("status",status);

            return api<{
                total:number;
                items:CaseSummary[];
            }>(`cases?${params}`);
        },

        refetchInterval:6000
    });

    async function task(fn:()=>Promise<void>){

        setBusy(true);
        setError("");

        try{
            await fn();
        }catch(e){
            setError(
                e instanceof Error?e.message:String(e)
            );
        }finally{
            setBusy(false);
        }
    }

    const cases=(list.data?.items??[])
        .filter(c=>
            [
                c.id,c.prediction,c.priority,
                c.status,c.source,c.notes
            ].join(" ").toLowerCase()
                .includes(search.toLowerCase())
        );

    return <section>

        <Heading
            code="06 / ARCHIVE"
            title="Investigation archive"
            description="Persistent cases and human analyst review."
        />

        <div className="dynamic-control-bar">

            <Search size={17}/>

            <input
                value={search}
                placeholder="Search current page"
                aria-label="Search current case page"
                onChange={e=>setSearch(e.target.value)}
            />

            <select
                value={priority}
                aria-label="Priority filter"
                onChange={e=>{
                    setPriority(e.target.value);
                    setOffset(0);
                }}
            >
                <option value="">All priorities</option>
                <option>High</option>
                <option>Review</option>
                <option>Low</option>
            </select>

            <select
                value={status}
                aria-label="Status filter"
                onChange={e=>{
                    setStatus(e.target.value);
                    setOffset(0);
                }}
            >
                <option value="">All statuses</option>
                <option>Open</option>
                <option>Investigating</option>
                <option>Resolved</option>
            </select>

        </div>

        <ErrorText message={error||list.error?.message||""}/>

        <div className="dynamic-columns archive-columns">

            <article className="dynamic-panel">

                <div className="panel-heading">
                    <span>Case registry</span>
                    <small>
                        {list.data?.total??0} MATCHING CASES
                    </small>
                </div>

                {!cases.length&&
                    <Empty text="No matching investigations."/>}

                {cases.map(c=>
                    <motion.button
                        layout
                        className={
                            "case-row "+
                            (selected?.id===c.id?"active":"")
                        }
                        key={c.id}
                        disabled={busy}
                        onClick={()=>task(async()=>{

                            const item=await api<CaseDetail>(
                                `cases/${c.id}`
                            );

                            setSelected(item);
                            setNotes(item.notes);
                            setReview(item.status);

                        })}
                    >
                        <div>
                            <strong>{c.prediction}</strong>
                            <small>
                                {c.id.slice(0,8)} / {c.source}
                            </small>
                        </div>

                        <span className={
                            c.priority==="High"?"warning":""
                        }>
                            {c.priority}
                        </span>

                        <span>{c.status}</span>

                        <ArrowUpRight size={15}/>

                    </motion.button>
                )}

                <div className="dynamic-control-bar">

                    <button
                        disabled={offset===0}
                        onClick={()=>setOffset(v=>Math.max(0,v-50))}
                    >
                        Previous
                    </button>

                    <span className="micro">
                        PAGE {Math.floor(offset/50)+1}
                    </span>

                    <button
                        disabled={
                            offset+50>=(list.data?.total??0)
                        }
                        onClick={()=>setOffset(v=>v+50)}
                    >
                        Next
                    </button>

                </div>

            </article>

            <article className="dynamic-panel">

                <div className="panel-heading">
                    Case inspector
                </div>

                {!selected?<Empty text="Select an investigation."/>:<>

                    <h3 className="inspector-title">
                        {selected.prediction}
                    </h3>

                    <p>{selected.created_at}</p>

                    <label className="input-label">
                        Review status

                        <select
                            value={review}
                            onChange={e=>setReview(e.target.value)}
                        >
                            <option>Open</option>
                            <option>Investigating</option>
                            <option>Resolved</option>
                        </select>

                    </label>

                    <label className="input-label">
                        Analyst notes

                        <textarea
                            maxLength={4000}
                            value={notes}
                            onChange={e=>setNotes(e.target.value)}
                        />

                    </label>

                    <div className="dynamic-control-bar">

                        <button
                            className="dynamic-primary"
                            disabled={busy}
                            onClick={()=>task(async()=>{

                                const updated=await api<CaseDetail>(
                                    `cases/${selected.id}`,
                                    "PATCH",
                                    {status:review,notes}
                                );

                                setSelected(updated);

                                await client.invalidateQueries({
                                    queryKey:["cases"]
                                });

                            })}
                        >
                            Save review
                        </button>

                        <button
                            onClick={()=>{

                                useInvestigation.getState().saveResult(
                                    selected.evidence.analysis,
                                    selected.evidence.input,
                                    null,
                                    selected.id
                                );
                            }}
                        >
                            Load into evidence trace
                        </button>

                        <button
                            onClick={()=>download(
                                `noxis-${selected.id}.json`,
                                selected
                            )}
                        >
                            <Download size={14}/> Export
                        </button>

                        <button
                            disabled={busy}
                            aria-label="Delete selected case"
                            onClick={()=>{

                                if(!window.confirm(
                                    "Permanently delete this case?"
                                ))return;

                                void task(async()=>{

                                    await api(
                                        `cases/${selected.id}`,
                                        "DELETE"
                                    );

                                    if(
                                        useInvestigation.getState()
                                            .caseId===selected.id
                                    ){
                                        useInvestigation.getState()
                                            .clear();
                                    }

                                    setSelected(null);

                                    await client.invalidateQueries({
                                        queryKey:["cases"]
                                    });

                                    await client.invalidateQueries({
                                        queryKey:["overview"]
                                    });

                                });
                            }}
                        >
                            <Trash2 size={14}/>
                        </button>

                    </div>

                    <AttributionChart
                        key={selected.id}
                        features={
                            selected.evidence.analysis.primary
                                .binary_explanation.features
                        }
                    />

                </>}

            </article>

        </div>

    </section>;
}


function Dossier(){

    const result=useInvestigation(s=>s.result);
    const record=useInvestigation(s=>s.record);
    const actual=useInvestigation(s=>s.actual);
    const models=useModels();

    const [tab,setTab]=useState("investigation");

    const report=tab==="investigation"
        ?result?{
            format:"NOXIS-EVIDENCE",
            input:record,
            dataset_label:actual,
            analysis:result
        }:null
        :tab==="v2"
            ?models.data?.v2_evaluation
            :tab==="v1"
                ?models.data?.v1_evaluation
                :models.data?.anomaly;

    return <section>

        <Heading
            code="07 / DOSSIER"
            title="Evidence dossier"
            description="Inspect and export actual intelligence evidence."
        />

        <div className="dynamic-control-bar">

            {[
                ["investigation","Investigation"],
                ["v1","Generation 01"],
                ["v2","Generation 02"],
                ["anomaly","Anomaly evaluation"]
            ].map(([id,title])=>
                <button
                    className={tab===id?"dynamic-primary":""}
                    key={id}
                    onClick={()=>setTab(id)}
                >
                    {title}
                </button>
            )}

            <button
                disabled={!report}
                onClick={()=>download(
                    `noxis-${tab}.json`,
                    report
                )}
            >
                <Download size={15}/> Export JSON
            </button>

        </div>

        <motion.article
            key={tab}
            className="dynamic-panel dossier-preview"
            initial={{opacity:0,y:8}}
            animate={{opacity:1,y:0}}
        >

            <div className="panel-heading">
                NOXIS / EVIDENCE DOCUMENT
            </div>

            {!report?<Empty text="No evidence available for this selection."/>:<>

                {tab==="investigation"&&result&&<>

                    <h3 className="inspector-title">
                        {result.prediction}
                    </h3>

                    <p>
                        Review priority: {result.review_priority}
                    </p>

                    {result.correlation.reasons.map(reason=>
                        <p key={reason} className="evidence-line">
                            {reason}
                        </p>
                    )}

                </>}

                <details open>

                    <summary>Structured evidence</summary>

                    <pre>
                        {JSON.stringify(report,null,2)}
                    </pre>

                </details>

            </>}

            <p className="disclaimer">
                Local research decision support.
                Human verification required.
            </p>

        </motion.article>

    </section>;
}


export default function NativeWorkspace({
    page
}:{
    page:Page;
}){

    switch(page){

        case "COMMAND":return <CommandCenter/>;
        case "SIGNALS":return <NetworkMode/>;
        case "TRACE":return <Trace/>;
        case "NEURAL":return <Neural/>;
        case "ARCHIVE":return <Archive/>;
        case "DOSSIER":return <Dossier/>;
        case "SYSTEM":return <System/>;

        default:return <Empty text="Open DETECT for network investigation."/>;
    }
}


function NetworkMode(){

    const [mode,setMode] = useState<"live"|"replay">("live");

    return <>

        <div className="live-mode-switch">

            <button
                className={mode==="live"?"active":""}
                onClick={()=>setMode("live")}
            >
                Live network
            </button>

            <button
                className={mode==="replay"?"active":""}
                onClick={()=>setMode("replay")}
            >
                Historical AI evaluation
            </button>

        </div>

        {mode==="live"?<LiveNetwork/>:<Signals/>}

    </>;
}
