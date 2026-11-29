"use strict";

const $ = id => document.getElementById(id);
const root = $("workspace");

const pages = [
    "COMMAND","DETECT","SIGNALS","TRACE",
    "NEURAL","ARCHIVE","REPORTS","SYSTEM"
];

const state = {
    page: "COMMAND",
    analysis: null,
    record: null,
    replayIndex: 0,
    replayCount: 0,
    replayRunning: false,
    version: 0,
    timer: null,
    models: null
};

const esc = value => String(value ?? "")
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#39;");

const pct = n => `${(Number(n)*100).toFixed(2)}%`;
const num = n => Number(n).toLocaleString();
const fmt = n => Number(n).toFixed(3);

async function api(path, method="GET", data) {
    const options = {method,cache:"no-store"};
    if (method !== "GET") {
        options.headers = {
            "Content-Type":"application/json",
            "x-noxis":"local"
        };
        if (data !== undefined) {
            options.body = JSON.stringify(data);
        }
    }
    const response = await fetch(`/api/${path}`,options);
    const result = await response.json();
    if (!response.ok) {
        throw new Error(
            typeof result.detail === "string"
            ? result.detail
            : JSON.stringify(result.detail)
        );
    }
    return result;
}

function notify(message) {
    $("notification").textContent = message;
    $("notification").style.display = "block";
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
        $("notification").style.display = "none";
    }, 4000);
}

function pageHead(title, description) {
    return `<div class="page-head">
        <div class="eyebrow">NOXIS / ${esc(state.page)}</div>
        <h1>${esc(title)}</h1>
        <p>${esc(description)}</p>
    </div>`;
}

function card(label,value,detail="") {
    return `<div class="panel">
        <div class="metric-label">${esc(label)}</div>
        <div class="metric">${esc(value)}</div>
        <small>${esc(detail)}</small>
    </div>`;
}

function bar(label,value,display) {
    return `<div class="spread">
        <span>${esc(label)}</span>
        <span class="muted">${esc(display)}</span>
    </div>
    <div class="bar"><div style="width:${
        Math.min(100,Math.max(0,Number(value)||0))
    }%"></div></div>`;
}

function table(headers,rows) {
    return `<div class="table-wrap"><table>
        <thead><tr>${headers.map(h=>
            `<th>${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(row=>`<tr>${row.map(cell=>
            `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}
        </tbody></table></div>`;
}

async function task(button,fn) {
    if (button) button.disabled = true;
    try { await fn(); }
    catch(error) { notify(error.message); }
    finally { if(button) button.disabled = false; }
}

function bind(id,handler) {
    const button = $(id);
    if (button) button.onclick = () => task(button,handler);
}

function orbit() {
    let nodes = "";
    for(let i=0;i<12;i++){
        const a=i*Math.PI/6;
        const x=200+Math.cos(a)*92;
        const y=130+Math.sin(a)*92;
        nodes += `<line x1="200" y1="130" x2="${x}"
            y2="${y}" stroke="#333"/>
            <circle cx="${x}" cy="${y}" r="3" fill="#aaa"/>`;
    }
    return `<svg class="orbit" viewBox="0 0 400 260"
        aria-label="Illustrative model architecture">
        <g class="orbit-ring">${nodes}
            <circle cx="200" cy="130" r="92"
                fill="none" stroke="#444"/>
            <circle cx="200" cy="130" r="65"
                fill="none" stroke="#555" stroke-dasharray="2 8"/>
        </g>
        <circle cx="200" cy="130" r="32"
            fill="#111" stroke="#aaa"/>
        <text x="200" y="138" text-anchor="middle"
            fill="#eee" font-size="24">N</text>
    </svg>`;
}

async function command() {
    const o = await api("overview");
    const c = o.benchmark_comparison.test_strict;
    root.innerHTML = pageHead(
        "Operational overview",
        "Network classification and analyst decision support."
    ) + `<div class="grid">
        ${card("Dataset records",num(o.dataset.total_records),"UNSW-NB15")}
        ${card("Saved investigations",num(o.cases.total),"Local case archive")}
        ${card("Attack detection",pct(c.v2_attack_detection_rate),"Strict test")}
        ${card("False-positive rate",pct(c.v2_false_positive_rate),"Strict test")}
        </div>
        <div class="two-col">
        <section class="panel">
            <div class="eyebrow">INTELLIGENCE ARCHITECTURE</div>
            ${orbit()}
            <small>Illustrative engine architecture — not live network topology</small>
        </section>
        <section class="panel">
            <h2>Generation comparison</h2>
            ${bar("V1 accuracy",c.v1_accuracy*100,pct(c.v1_accuracy))}
            ${bar("V2 accuracy",c.v2_accuracy*100,pct(c.v2_accuracy))}
            ${bar("V1 false positives",c.v1_false_positive_rate*100,pct(c.v1_false_positive_rate))}
            ${bar("V2 false positives",c.v2_false_positive_rate*100,pct(c.v2_false_positive_rate))}
        </section>
        </div>
        <section class="panel">
            <h2>Intelligence engines</h2>
            ${table(["ENGINE","ROLE"],[
                ["Hierarchical XGBoost","Primary classification"],
                ["Residual MLP","Secondary classification"],
                ["Autoencoder","Anomaly detection"],
                ["TreeSHAP","Feature attribution"]
            ])}
            <div class="actions">
                <button class="primary" id="open-detect">New investigation</button>
            </div>
            <small>Research workstation. Human review required.</small>
        </section>`;
    bind("open-detect",()=>navigate("DETECT"));
}

function renderAnalysis(result,actual) {
    state.analysis=result;
    const a = result;
    const p = a.primary;
    $("result").innerHTML = `
        <div class="grid">
        ${card("Predicted category",a.prediction,actual?"Dataset label: "+actual:"Manual record")}
        ${card("Review priority",a.review_priority,"Rule-based triage")}
        ${card("Attack model score",pct(p.binary_attack_score),"Uncalibrated score")}
        ${card("Analysis latency",a.runtime.analysis_ms.toFixed(1)+" ms",a.runtime.neural_device)}
        </div>
        <div class="two-col">
        <section class="panel">
        <h2>Binary feature attribution</h2>
        ${attributions(p.binary_explanation.features)}
        </section>
        <section class="panel">
        <h2>Correlated evidence</h2>
        <p>Neural prediction: ${esc(a.neural.prediction)}</p>
        <p>Anomaly flagged: ${a.anomaly.flagged?"Yes":"No"}</p>
        <p>Reconstruction error: ${fmt(a.anomaly.reconstruction_error)}</p>
        ${a.correlation.reasons.map(r=>`<p>${esc(r)}</p>`).join("")}
        </section></div>
        ${p.category_explanation?`<section class="panel">
            <h2>Attack category attribution</h2>
            ${attributions(p.category_explanation.features)}
        </section>`:""}
        <p>${esc(a.limitations.join(" "))}</p>`;
}

function attributions(features) {
    const max = Math.max(
        ...features.map(f=>Math.abs(f.contribution)),0.00001
    );
    return features.map(f=>bar(
        f.feature,
        Math.abs(f.contribution)/max*100,
        (f.contribution>=0?"+":"")+fmt(f.contribution)
    )).join("");
}

async function detect() {
    const schema=await api("schema");
    const replay=await api("replay");
    state.replayCount=replay.records;

    root.innerHTML=pageHead(
        "Network investigation",
        "Analyze network features or replay historical benchmark records."
    )+`<section class="panel">
        <div class="eyebrow">HISTORICAL DATASET / NOT LIVE TRAFFIC</div>
        <div class="actions">
            <input type="number" id="index" min="0"
                max="${replay.records-1}" value="${state.replayIndex}"
                aria-label="Dataset record index">
            <button id="load">Load record</button>
            <button id="random">Random record</button>
            <button class="primary" id="replay">Analyze replay</button>
        </div>
        <label><input type="checkbox" id="save" checked>
            Save investigation to archive</label>
        <p id="sample-label"></p>
        </section>
        <section class="panel">
            <h2>Manual network record</h2>
            <p>Provide all ${schema.features.length} required features.
                Dataset labels are not used as model inputs.</p>
            <textarea id="record" aria-label="Network record JSON"
                placeholder="Load a dataset record or paste complete feature JSON"></textarea>
            <div class="actions">
                <button class="primary" id="analyze">Run intelligence analysis</button>
                <button id="batch">Analyze JSON array (max 50)</button>
            </div>
        </section>
        <div id="result"></div>`;

    async function loadRecord(index) {
        const sample=await api(`replay/${index}`);
        state.record=sample.record;
        state.replayIndex=index;
        $("index").value=index;
        $("record").value=JSON.stringify(sample.record,null,2);
        $("sample-label").textContent=
            `Record ${index} · Dataset label: ${sample.actual_class}`;
    }

    bind("load",()=>loadRecord(Number($("index").value)));
    bind("random",()=>loadRecord(
        Math.floor(Math.random()*state.replayCount)
    ));
    bind("replay",async()=>{
        const index=Number($("index").value);
        const data=await api("replay/analyze","POST",{
            index,save:$("save").checked
        });
        state.replayIndex=index;
        renderAnalysis(data.analysis,data.actual_class);
        if(data.case) notify("Investigation saved");
    });
    bind("analyze",async()=>{
        const record=JSON.parse($("record").value);
        const data=await api("analyze","POST",{
            record,save:$("save").checked
        });
        renderAnalysis(data.analysis);
        if(data.case) notify("Investigation saved");
    });
    bind("batch",async()=>{
        const records=JSON.parse($("record").value);
        if(!Array.isArray(records))
            throw new Error("Provide a JSON array of records");
        const data=await api("batch","POST",{records});
        $("result").innerHTML=`<section class="panel">
            <h2>Batch results — ${data.count} records</h2>
            ${table(["INDEX","STATUS","PREDICTION","PRIORITY"],
                data.results.map(r=>[
                    r.index,r.status,
                    r.analysis?.prediction??r.error,
                    r.analysis?.review_priority??"—"
                ]))}
        </section>`;
    });
    if(state.record) {
        $("record").value=JSON.stringify(state.record,null,2);
    }
    if(state.analysis) renderAnalysis(state.analysis);
}

async function getModels() {
    if(!state.models) state.models=await api("models");
    return state.models;
}

async function signals() {
    const data=await getModels();
    const m=data.anomaly;
    root.innerHTML=pageHead(
        "Behavioral intelligence",
        "Reconstruction-based anomaly detection."
    )+`<div class="grid">
        ${card("Validation ROC-AUC",pct(m.validation_roc_auc))}
        ${card("Attack flag rate",pct(m.validation_attack_flag_rate))}
        ${card("Validation false positives",pct(m.validation_false_positive_rate),"Threshold fitted on validation")}
        ${card("Normal training records",num(m.training_records))}
        </div>
        <section class="panel">
            <h2>Category anomaly flag rates</h2>
            ${Object.entries(m.per_class).map(([k,v])=>
                bar(k,v.flagged_rate*100,pct(v.flagged_rate))
            ).join("")}
        </section>
        <section class="panel">
            <h2>Latest investigation</h2>
            ${state.analysis?`
                <p>Reconstruction error:
                    ${fmt(state.analysis.anomaly.reconstruction_error)}</p>
                <p>Threshold ratio:
                    ${fmt(state.analysis.anomaly.threshold_ratio)}×</p>
                ${table(["FEATURE","SQUARED ERROR"],
                    state.analysis.anomaly.top_reconstruction_errors.map(
                        f=>[f.feature,fmt(f.encoded_squared_error)]
                    ))}`:"<p>Run a network investigation first.</p>"}
        </section>
        <p>Anomaly scores are not attack probabilities.
        Independent anomaly test evaluation remains outstanding.</p>`;
}

async function trace() {
    const a=state.analysis;
    root.innerHTML=pageHead(
        "Evidence trace",
        "Inspect feature contributions and model disagreement."
    )+(!a?`<section class="panel">
        <p>No active investigation.</p>
        <button id="trace-detect">Open investigation</button>
        </section>`:`<div class="grid">
        ${card("Primary prediction",a.prediction)}
        ${card("Neural prediction",a.neural.prediction)}
        ${card("Category agreement",a.correlation.category_agreement?"YES":"NO")}
        </div>
        <section class="panel">
        <h2>Binary TreeSHAP contributions</h2>
        ${attributions(a.primary.binary_explanation.features)}
        <small>Raw attack log-odds contributions.</small>
        </section>
        <section class="panel">
        <h2>Conditional attack scores</h2>
        ${Object.entries(a.primary.conditional_attack_scores).map(
            ([k,v])=>bar(k,v*100,pct(v))
        ).join("")}
        </section>
        <section class="panel">
        <h2>Complete evidence</h2>
        <pre>${esc(JSON.stringify(a,null,2))}</pre>
        </section>`);
    bind("trace-detect",()=>navigate("DETECT"));
}

async function neural() {
    const m=await getModels();
    const rows=[];
    for(const [k,v] of Object.entries(m.v1_evaluation.test_sets.test_strict)){
        rows.push(["V1",k,pct(v.accuracy),pct(v.macro_f1),
            pct(v.binary_intrusion.false_positive_rate)]);
    }
    for(const [k,v] of Object.entries(m.v2_evaluation.test_sets.test_strict)){
        rows.push(["V2",k,pct(v.accuracy),pct(v.macro_f1),
            pct(v.binary_intrusion.false_positive_rate)]);
    }
    root.innerHTML=pageHead(
        "Model intelligence",
        "Measured performance across both model generations."
    )+`<div class="grid">
        ${card("Configurations",rows.length)}
        ${card("Neural parameters",num(m.neural.parameters))}
        ${card("Neural validation F1",pct(m.neural.macro_f1))}
        </div>
        <section class="panel">
        <h2>Strict-test evaluation</h2>
        ${table(["VERSION","MODEL","ACCURACY","MACRO F1","FPR"],rows)}
        <p>V2 uses previously inspected benchmarks, not a new unseen test.</p>
        </section>`;
}

async function archive() {
    root.innerHTML=pageHead(
        "Investigation archive",
        "Persistent local evidence and analyst review."
    )+`<section class="panel">
        <div class="actions">
        <select id="priority" aria-label="Priority filter">
            <option value="">All priorities</option>
            <option>High</option><option>Review</option><option>Low</option>
        </select>
        <select id="status" aria-label="Status filter">
            <option value="">All statuses</option>
            <option>Open</option><option>Investigating</option><option>Resolved</option>
        </select>
        <button id="refresh">Refresh</button>
        </div>
        <div id="case-list"></div>
        <div class="actions">
            <button id="previous">Previous</button>
            <button id="next">Next</button>
        </div></section>
        <div id="case-detail"></div>`;

    let offset=0,total=0;

    async function load(){
        const params=new URLSearchParams({limit:25,offset});
        if($("priority").value)params.set("priority",$("priority").value);
        if($("status").value)params.set("status",$("status").value);
        const data=await api(`cases?${params}`);
        total=data.total;
        $("case-list").innerHTML=`
            <p>${total} matching investigations</p>
            <div class="table-wrap"><table>
            <thead><tr><th>PREDICTION</th><th>PRIORITY</th>
            <th>STATUS</th><th>CREATED</th><th></th></tr></thead>
            <tbody>${data.items.map(c=>`<tr>
            <td>${esc(c.prediction)}</td>
            <td>${esc(c.priority)}</td>
            <td>${esc(c.status)}</td>
            <td>${esc(c.created_at)}</td>
            <td><button data-case="${esc(c.id)}">Open</button></td>
            </tr>`).join("")}</tbody></table></div>`;
        $("case-list").querySelectorAll("[data-case]").forEach(
            button=>button.onclick=()=>task(button,
                ()=>detail(button.dataset.case))
        );
    }

    async function detail(id){
        const c=await api(`cases/${id}`);
        state.analysis=c.evidence.analysis;
        $("case-detail").innerHTML=`<section class="panel">
        <h2>${esc(c.prediction)} / ${esc(c.id.slice(0,8))}</h2>
        <select id="review-status">
        ${["Open","Investigating","Resolved"].map(s=>
            `<option ${s===c.status?"selected":""}>${s}</option>`
        ).join("")}</select>
        <textarea id="notes" maxlength="4000"
            aria-label="Analyst notes">${esc(c.notes)}</textarea>
        <div class="actions">
            <button class="primary" id="update">Save review</button>
            <button id="export">Export evidence</button>
            <button id="remove">Delete case</button>
        </div>
        <pre>${esc(JSON.stringify(c.evidence,null,2))}</pre>
        </section>`;
        bind("update",async()=>{
            await api(`cases/${id}`,"PATCH",{
                status:$("review-status").value,
                notes:$("notes").value
            });
            notify("Review saved");
            await load();
        });
        bind("export",()=>location.assign(
            `/api/cases/${encodeURIComponent(id)}/export`
        ));
        bind("remove",async()=>{
            if(!confirm("Delete this investigation permanently?"))return;
            await api(`cases/${id}`,"DELETE");
            $("case-detail").innerHTML="";
            offset=0;
            await load();
            notify("Investigation deleted");
        });
    }

    bind("refresh",async()=>{offset=0;await load();});
    bind("previous",async()=>{offset=Math.max(0,offset-25);await load();});
    bind("next",async()=>{if(offset+25<total){offset+=25;await load();}});
    $("priority").onchange=()=>task(null,async()=>{offset=0;await load();});
    $("status").onchange=$("priority").onchange;
    await load();
}

async function reports() {
    const m=await getModels();
    root.innerHTML=pageHead(
        "Evidence reports",
        "Export actual evaluation results and investigation evidence."
    )+`<section class="panel">
        <h2>Model evaluation reports</h2>
        <div class="actions">
            <button id="export-v1">Export V1 JSON</button>
            <button id="export-v2">Export V2 JSON</button>
            <button id="export-anomaly">Export anomaly JSON</button>
        </div>
        <h2>Investigation evidence</h2>
        <p>Open an archived investigation to export its complete evidence.</p>
        <button id="archive-link">Open archive</button>
        </section>`;
    function download(name,data){
        const url=URL.createObjectURL(new Blob(
            [JSON.stringify(data,null,2)],
            {type:"application/json"}
        ));
        const a=document.createElement("a");
        a.href=url;a.download=name;a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    bind("export-v1",()=>download("noxis-v1.json",m.v1_evaluation));
    bind("export-v2",()=>download("noxis-v2.json",m.v2_evaluation));
    bind("export-anomaly",()=>download("noxis-anomaly.json",m.anomaly));
    bind("archive-link",()=>navigate("ARCHIVE"));
}

async function system() {
    root.innerHTML=pageHead(
        "System telemetry",
        "Live local hardware measurements."
    )+`<div id="telemetry"></div>`;
    await updateTelemetry();
}

async function updateTelemetry() {
    const node=$("telemetry");
    if(!node)return;
    const t=await api("telemetry");
    if(!node.isConnected)return;
    const g=t.gpu;
    node.innerHTML=`<div class="grid">
        ${card("CPU utilization",t.cpu_percent.toFixed(1)+"%",t.cpu_threads+" threads")}
        ${card("Memory utilization",t.ram_percent.toFixed(1)+"%",t.ram_used_gib.toFixed(1)+" GiB used")}
        ${card("GPU utilization",g?.utilization_percent==null?"Unavailable":g.utilization_percent+"%",g?.name??"CPU mode")}
        ${card("GPU temperature",g?.temperature_c==null?"Unavailable":g.temperature_c+" °C")}
        </div>
        <section class="panel">
        <h2>Runtime hardware</h2>
        ${bar("CPU",t.cpu_percent,t.cpu_percent+"%")}
        ${bar("RAM",t.ram_percent,t.ram_percent+"%")}
        <p>CUDA available: ${t.cuda_available?"Yes":"No"}</p>
        <pre>${esc(JSON.stringify(g,null,2))}</pre>
        </section>`;
}

const routes={
    COMMAND:command,DETECT:detect,SIGNALS:signals,
    TRACE:trace,NEURAL:neural,ARCHIVE:archive,
    REPORTS:reports,SYSTEM:system
};

let navigating=false;

async function navigate(page) {
    if(navigating)return;
    navigating=true;
    state.page=page;
    document.querySelectorAll("nav button").forEach(b=>
        b.classList.toggle("active",b.dataset.page===page)
    );
    root.innerHTML="<p>Loading intelligence workspace…</p>";
    try { await routes[page](); }
    catch(error) {
        root.innerHTML=`<section class="panel">
            <h2>Workspace unavailable</h2>
            <p>${esc(error.message)}</p>
            </section>`;
    } finally { navigating=false; }
}

$("navigation").innerHTML=pages.map((p,i)=>
    `<button data-page="${p}">
        <span class="nav-number">${String(i+1).padStart(2,"0")}</span>
        ${p}</button>`
).join("");

document.querySelectorAll("nav button").forEach(
    b=>b.onclick=()=>navigate(b.dataset.page)
);

let polling=false;
async function poll(){
    if(polling)return;
    polling=true;
    try {
        await api("health");
        $("connection").textContent="SYSTEM ONLINE";
        $("indicator").classList.add("online");
        if(state.page==="SYSTEM")await updateTelemetry();
    }catch{
        $("connection").textContent="CONNECTION LOST";
        $("indicator").classList.remove("online");
    }finally{polling=false;}
}

poll();

const requestedWorkspace = new URLSearchParams(
    location.search
).get("workspace");

navigate(
    pages.includes(requestedWorkspace)
        ? requestedWorkspace
        : "COMMAND"
);

setInterval(poll,3000);
