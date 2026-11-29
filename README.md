<div align="center">

<br>

<img src="https://capsule-render.vercel.app/api?type=rect&color=0:080808,50:202020,100:080808&height=220&section=header&text=N%20O%20X%20I%20S&fontSize=85&fontColor=FFFFFF&animation=fadeIn&fontAlignY=43&desc=PRECISION%20THREAT%20ANALYSIS&descSize=15&descAlignY=72" width="100%" alt="NOXIS — Precision Threat Analysis"/>

<br>

**NETWORK INTELLIGENCE / MACHINE LEARNING / EXPLAINABLE AI**

An experimental intelligence platform engineered to classify, observe and interpret network behavior.

<br>

![Python](https://img.shields.io/badge/PYTHON-151515?style=for-the-badge&logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PYTORCH-151515?style=for-the-badge&logo=pytorch&logoColor=white)
![CUDA](https://img.shields.io/badge/CUDA-151515?style=for-the-badge&logo=nvidia&logoColor=white)
![React](https://img.shields.io/badge/REACT-151515?style=for-the-badge&logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FASTAPI-151515?style=for-the-badge&logo=fastapi&logoColor=white)

<br>

[Overview](#01--the-intelligence) · [Architecture](#02--architecture) · [Research](#04--research-and-evaluation) · [Live Intelligence](#05--live-network-intelligence) · [Interface](#06--velocity) · [Execution](#08--execution)

<br>

**DECODELABS — AI INTERNSHIP**

WEEK 02 / DATA CLASSIFICATION USING AI

<sub>Developed by Haziq Shahzad · 2026</sub>

<br>

</div>

---

## 01 / THE INTELLIGENCE

> Beyond classification. Towards understanding.

NOXIS is an AI-powered network intelligence research platform that brings together supervised machine learning, deep neural networks, behavioral anomaly detection and explainable artificial intelligence.

Originally developed for the DecodeLabs AI internship, NOXIS transforms a conventional data classification assignment into an interactive cybersecurity research environment.

The platform operates through two distinct intelligence systems:

- **Supervised Intelligence** — classifies historical network records across ten categories using trained machine learning and neural models.
- **Behavioral Intelligence** — observes actual local network traffic and identifies deviations from an experimentally trained behavioral baseline.

Both systems are presented through VELOCITY, a custom interactive intelligence interface.

<div align="center">

<br>

| **257,673** | **345,418** | **10** |
|:---:|:---:|:---:|
| Original Dataset Records | Neural Parameters | Classification Categories |

| **42** | **23** | **15/15** |
|:---:|:---:|:---:|
| Supervised Features | Live Behavioral Features | Backend Tests Passed |

<br>

</div>

---

## 02 / ARCHITECTURE

NOXIS separates historical classification from live behavioral inference, ensuring that independently trained models operate with their appropriate feature schemas.

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#171717','primaryTextColor':'#FFFFFF','primaryBorderColor':'#555555','lineColor':'#888888','secondaryColor':'#222222','tertiaryColor':'#303030','clusterBkg':'#191919','clusterBorder':'#555555','titleColor':'#999999'}}}%%
flowchart TD

    subgraph DATA["01 — DATA ACQUISITION"]
        A["UNSW-NB15 Dataset"]
        B["Authorized Local Network"]
    end

    subgraph PROCESS["02 — FEATURE ENGINEERING"]
        C["42 Supervised Features"]
        D["23 Behavioral Features"]
    end

    subgraph CORE["03 — INTELLIGENCE ENGINES"]
        E["Hierarchical XGBoost"]
        F["Residual Neural Network"]
        G["Neural Autoencoder"]
        H["Isolation Forest"]
    end

    subgraph EVIDENCE["04 — EVIDENCE"]
        I["SHAP Attribution"]
        J["Intelligence Correlation"]
        K["Behavioral Anomaly Findings"]
    end

    subgraph SERVICE["05 — APPLICATION SERVICES"]
        L["FastAPI"]
        M["SQLite Investigation Archive"]
    end

    N["VELOCITY — Intelligence Interface"]

    A --> C
    B --> D
    C --> E
    C --> F
    C --> G
    D --> H
    E --> I
    I --> J
    F --> J
    G --> J
    H --> K
    J --> L
    K --> L
    J -->|"Selected investigations"| M
    M --> L
    L --> N
```

### Design principles

| Principle | Implementation |
|---|---|
| Modular intelligence | Separate classification, reconstruction and behavioral engines |
| Explainability | Signed SHAP feature contributions |
| Evidence integrity | Model artifact checksum verification |
| Human oversight | Review priorities rather than automated enforcement |
| Local execution | Local inference, storage and network instrumentation |
| Scientific transparency | Explicit evaluation metrics and research limitations |

---

## 03 / THE AI ENGINES

NOXIS incorporates multiple machine learning approaches to investigate the strengths and limitations of different classification strategies.

| Engine | Architecture / Technology | Responsibility |
|---|---|---|
| CLASSICAL | Logistic Regression · Random Forest | Statistical and ensemble baselines |
| BOOSTING | XGBoost · LightGBM | Nonlinear traffic classification |
| PRIMARY | Hierarchical XGBoost | Binary detection and attack categorization |
| NEURAL | PyTorch Residual MLP | Complementary multiclass intelligence |
| RECONSTRUCTION | Neural Autoencoder | Reconstruction-based anomaly analysis |
| EXPLAINABILITY | SHAP | Feature-level decision evidence |
| BEHAVIORAL | Isolation Forest | Experimental live anomaly detection |

### Hierarchical Intelligence

The primary model separates network classification into two stages.

```mermaid
flowchart LR
    A["Network Record"] --> B["Binary Classifier"]
    B --> C["Normal"]
    B --> D["Attack"]
    D --> E["Attack Category Classifier"]
    E --> F["Predicted Category"]
    C --> G["Evidence"]
    F --> G
```

This architecture distinguishes normal behavior from predicted attack activity before selecting a more specific attack category.

### Neural Intelligence

The residual neural classifier was trained with GPU acceleration using PyTorch.

```text
INPUT — 146 ENCODED FEATURES
              │
              ▼
       256-DIM PROJECTION
              │
       RESIDUAL BLOCK × 2
              │
              ▼
          128 UNITS
              │
           64 UNITS
              │
              ▼
       10-CLASS OUTPUT
```

| Neural configuration | Specification |
|---|---|
| Trainable parameters | 345,418 |
| Framework | PyTorch |
| Acceleration | NVIDIA CUDA |
| Optimization | AdamW |
| Training objective | Weighted cross-entropy |
| Training duration | 60 epochs |
| Selected epoch | 54 |

### Reconstruction Intelligence

The neural autoencoder learns compressed representations of normal-labelled network records.

```text
194 → 128 → 64 → [16] → 64 → 128 → 194
                   ↑
             Latent space
```

Reconstruction deviation provides a complementary anomaly signal rather than a definitive cybersecurity verdict.

### Explainable Intelligence

SHAP feature attribution exposes the underlying contributions that influence supervised model predictions.

NOXIS combines these explanations with neural predictions, anomaly scores and model disagreement indicators to support human investigation.

Explanations describe model behavior, not proven attack causation.

---

## 04 / RESEARCH AND EVALUATION

### Dataset

Historical classification uses the UNSW-NB15 cybersecurity research dataset.

| Property | Value |
|---|---:|
| Original records | 257,673 |
| Original dataset columns | 45 |
| Predictive features | 42 |
| Numerical features | 39 |
| Categorical features | 3 |
| Classification categories | 10 |

**Classification taxonomy**

```text
Normal           Analysis
Backdoor         DoS
Exploits         Fuzzers
Generic          Reconnaissance
Shellcode        Worms
```

Dataset preparation incorporates feature selection, categorical encoding, duplicate analysis, group-aware partitioning and exact-overlap assessment.

[UNSW-NB15 — Official Research Dataset](https://research.unsw.edu.au/projects/unsw-nb15-dataset)

### Selected Model Performance

<div align="center">

| **76.93%** | **96.31%** | **61.60%** |
|:---:|:---:|:---:|
| Accuracy | Attack Detection Rate | Macro F1 |

Strict historical benchmark · 52,283 records

</div>

### Model Evolution

| Evaluation metric | Generation I | Generation II |
|---|---:|---:|
| Accuracy | 69.53% | **76.93%** |
| Macro F1 | 59.33% | **61.60%** |
| False positive rate | 37.50% | **25.53%** |
| Attack detection rate | **99.08%** | 96.31% |

Generation II improved classification accuracy and macro F1 while substantially reducing false positives, with a corresponding reduction in attack recall.

### Binary Classification Outcomes

| Actual / Predicted | Normal | Attack |
|---|---:|---:|
| Normal | 25,068 | 8,594 |
| Attack | 687 | 17,934 |

### Performance Visualization

```text
STRICT BENCHMARK — GENERATION II

Accuracy          ███████████████░░░░░  76.93%
Attack detection  ███████████████████░  96.31%
Macro F1          ████████████░░░░░░░░  61.60%
False positives   █████░░░░░░░░░░░░░░░  25.53%
```

### Research Interpretation

The historical benchmark was reused during iterative development and is therefore not a completely independent final evaluation.

The validation false-positive target was not maintained on the test benchmark. Some minority attack categories remain difficult to classify reliably.

These results must not be interpreted as validated live cyberattack detection performance.

---

## 05 / LIVE NETWORK INTELLIGENCE

NOXIS extends historical machine learning classification with actual authorized local network observation.

A separate behavioral model analyzes traffic characteristics extracted from completed rotating capture windows.

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#171717','primaryTextColor':'#ffffff','primaryBorderColor':'#555555','lineColor':'#888888'}}}%%
flowchart TD
    A["Physical Network Adapter"]
    B["Npcap / Dumpcap"]
    C["Rotating PCAPNG Captures"]
    D["Scapy Packet Processing"]
    E["Flow Segment Aggregation"]
    F["23 Behavioral Features"]
    G["Isolation Forest"]
    H["Behavioral Anomaly Scores"]
    I["NOXIS Live API"]
    J["SIGNALS Workspace"]

    A --> B --> C --> D --> E
    E --> F --> G --> H --> I --> J
```

### Behavioral Feature Space

| Domain | Extracted observations |
|---|---|
| Volume | Observed packets and bytes |
| Timing | Duration and interarrival statistics |
| Direction | Bidirectional packet and byte counts |
| Distribution | Packet size statistics |
| Rate | Packet and byte transmission rates |
| Transport | TCP flags and protocol indicators |

### Local Behavioral Experiment

| Experiment | Result |
|---|---:|
| Capture windows | 14 |
| Eligible flow segments | 193 |
| Training segments | 120 |
| Chronological validation segments | 73 |
| Behavioral features | 23 |
| Flagged validation segments | 5 |
| Validation flagging rate | 6.85% |

The local behavioral model uses a small, unlabelled training baseline.

An unusual flow is not necessarily malicious. The observed flagging rate is neither a false-positive rate nor a measured cyberattack detection rate.

The system performs near-live analysis of completed capture windows, not inline packet-by-packet prevention.

---

## 06 / VELOCITY

<div align="center">

<br>

# V E L O C I T Y

**THE INTELLIGENCE EXPERIENCE**

*Minimal by design. Dynamic by nature.*

<br>

</div>

VELOCITY is the custom interface developed for NOXIS, combining a monochromatic visual identity, dynamic WebGL graphics and interactive analytical workspaces.

The experience is designed around evidence exploration rather than conventional administrative dashboards.

| Workspace | Intelligence capability |
|---|---|
| **01 — COMMAND** | Research metrics, model performance and operational overview |
| **02 — DETECT** | Interactive AI classification and network record investigation |
| **03 — SIGNALS** | Live network observations, anomaly inference and historical replay |
| **04 — TRACE** | Explainable predictions and interactive evidence relationships |
| **05 — NEURAL** | Machine learning evaluation and neural model research |
| **06 — ARCHIVE** | Investigation records, review priorities and case management |
| **07 — DOSSIER** | Structured findings and analytical evidence export |
| **08 — SYSTEM** | CPU, memory and GPU instrumentation |

### Experience Architecture

```text
VELOCITY
    │
    ├── Kinetic WebGL Environment
    ├── Interactive Intelligence Workspaces
    ├── Dynamic Evidence Visualization
    ├── Shared Investigation Context
    ├── Live Network Data Streams
    └── Hardware Instrumentation
```

Built with React, TypeScript, Three.js, Motion, GSAP, D3 and ECharts.

---

## 07 / ENGINEERING

### Technology Ecosystem

| Layer | Technologies |
|---|---|
| Machine Learning | Scikit-learn, XGBoost, LightGBM |
| Deep Learning | PyTorch, CUDA |
| Explainability | SHAP |
| Data Engineering | NumPy, Pandas |
| Network Instrumentation | Npcap, Dumpcap, Scapy |
| Backend Services | Python, FastAPI, Uvicorn |
| Persistence | SQLite |
| Frontend | React, TypeScript, Vite |
| Interactive Graphics | Three.js, GSAP, Motion |
| Visualization | D3, ECharts |
| Verification | Pytest |
| Development Environment | Windows, Ubuntu WSL2 |

### Repository Organization

```text
NOXIS/
│
├── backend/
│   ├── api.py
│   ├── store.py
│   ├── telemetry.py
│   ├── live_network.py
│   └── live_ai.py
│
├── src/
│   ├── intelligence.py
│   ├── neural_model.py
│   ├── anomaly_model.py
│   ├── explainability.py
│   └── live_flows.py
│
├── monolith/
│   └── VELOCITY interface
│
├── frontend/
│   └── Original web interface
│
├── scripts/
│   └── Training and execution workflows
│
├── tests/
│   └── Backend regression tests
│
├── requirements-lock.txt
│
└── README.md
```

### Engineering Verification

| Component | Status |
|---|---|
| Backend regression tests | 15/15 passed |
| Production frontend build | Passed |
| CUDA model inference | Verified locally |
| SHAP contribution integration | Verified |
| Neural intelligence integration | Verified |
| TCP and UDP feature extraction | Verified |
| Continuous rotating capture | Verified |
| Experimental live inference API | Verified |

Full browser interaction regression testing remains outstanding.

---

## 08 / EXECUTION

### Release Scope

This repository contains the source code of NOXIS.

To preserve privacy and reduce repository size, private network captures, local databases, datasets, trained model weights and development environments are excluded.

A fresh clone requires additional environment configuration and model artifact preparation.

### Clone

```bash
git clone https://github.com/HaziqBinAfzal/NOXIS.git

cd NOXIS
```

### Build VELOCITY

```bash
cd monolith

npm ci

npm run build

cd ..
```

### Start NOXIS

After preparing the required Python environment, datasets, trained model artifacts and evaluation reports:

```bash
bash scripts/start-noxis.sh
```

**Local interface**

```text
http://127.0.0.1:8878
```

### Live Intelligence Requirements

- Windows network host
- Compatible Npcap installation
- Dumpcap capture utility
- Python and Scapy
- Local sensor configuration
- Trained local behavioral model

The local behavioral baseline, trained model and private packet captures are not distributed.

The complete live training and installation workflow is not yet packaged as an automated installer. Npcap is installed separately and is not redistributed through this repository.

---

## 09 / RESPONSIBLE INTELLIGENCE

NOXIS is developed as an educational and experimental research platform.

Its architecture prioritizes interpretable findings, local processing, transparent research evaluation and human oversight.

**Capabilities and boundaries**

- Predictions support investigation rather than replace human judgment.
- Behavioral anomalies do not establish confirmed attack activity.
- Network observations do not guarantee complete traffic visibility.
- Live anomalies are not automatically archived as incidents.
- Network traffic is not automatically blocked.
- Independent live attack validation remains outstanding.
- Independent neural anomaly test evaluation remains outstanding.
- Production security certification is not claimed.

Network monitoring must only be performed on systems and networks for which appropriate authorization has been granted.

Third-party software, datasets and dependencies remain subject to their respective licensing requirements.

---

## 10 / THE PROJECT

<div align="center">

**HAZIQ SHAHZAD**

Artificial Intelligence · Cybersecurity · Intelligent Systems

<br>

![DecodeLabs](https://img.shields.io/badge/DECODELABS-AI_INTERNSHIP-151515?style=for-the-badge)
![Assignment](https://img.shields.io/badge/WEEK_02-DATA_CLASSIFICATION-151515?style=for-the-badge)

</div>

NOXIS was developed as part of the DecodeLabs Artificial Intelligence Internship, Week 02 — Data Classification Using AI.

The project explores how fundamental classification concepts can evolve into an integrated cybersecurity research application through data engineering, classical machine learning, GPU-accelerated neural networks, explainable AI, network instrumentation and interactive software engineering.

Development and technical implementation were assisted by OpenAI ChatGPT.

<div align="center">

[![GitHub](https://img.shields.io/badge/GITHUB-HAZIQBINAFZAL-151515?style=for-the-badge&logo=github&logoColor=white)](https://github.com/HaziqBinAfzal)

</div>

---

<div align="center">

<br>

# N O X I S

**INTELLIGENCE BEYOND CLASSIFICATION**

<br>

Observe the behavior.

Understand the evidence.

Investigate the unknown.

<br>

<img src="https://capsule-render.vercel.app/api?type=rect&color=0:080808,50:202020,100:080808&height=60&section=footer&text=NOXIS%20%2F%20RESEARCH%20%2F%202026&fontSize=12&fontColor=AAAAAA" width="100%" alt="NOXIS Research 2026"/>

</div>
