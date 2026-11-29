 <div align="center">

# N O X I S

### PRECISION THREAT ANALYSIS

**AI-Powered Network Intelligence & Behavioral Analysis**

*Observe. Classify. Understand.*

![Python](https://img.shields.io/badge/Python-151515?style=for-the-badge&logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-151515?style=for-the-badge&logo=pytorch&logoColor=white)
![NVIDIA](https://img.shields.io/badge/CUDA-151515?style=for-the-badge&logo=nvidia&logoColor=white)
![React](https://img.shields.io/badge/React-151515?style=for-the-badge&logo=react&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-151515?style=for-the-badge&logo=fastapi&logoColor=white)

![Status](https://img.shields.io/badge/Status-Research_Prototype-black?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-15_Passed-success?style=flat-square)
![AI](https://img.shields.io/badge/Intelligence-Multi_Model-black?style=flat-square)

**Haziq Shahzad**

DecodeLabs · Artificial Intelligence Internship

Week 02 — Data Classification Using AI

</div>

---

## 01 / Introduction

NOXIS is an experimental AI-powered network intelligence platform designed to explore the intersection of machine learning, cybersecurity, behavioral analytics and explainable artificial intelligence.

Built as part of my DecodeLabs AI internship, NOXIS extends traditional data classification beyond a conventional machine learning notebook into an interactive research environment.

The platform combines supervised classification, neural intelligence, anomaly detection, live network instrumentation and explainable decision-making within a unified interface.

The objective is not simply to classify network activity, but to understand the evidence behind each prediction.

> Intelligence without explainability is incomplete.

---

## 02 / Research at a Glance

<div align="center">

| 257,673 | 10 | 42 |
|:---:|:---:|:---:|
| Dataset Records | Classification Categories | Predictive Features |

| 345,418 | 23 | 15/15 |
|:---:|:---:|:---:|
| Neural Parameters | Live Behavioral Features | Backend Tests Passed |

| 76.93% | 96.31% | 61.60% |
|:---:|:---:|:---:|
| Strict Benchmark Accuracy | Attack Detection Rate | Macro F1 Score |

</div>

The historical attack detection rate is accompanied by a 25.53% false positive rate. These figures are research benchmark results, not validated live detection performance.

---

## 03 / Intelligence Architecture

NOXIS operates through two distinct intelligence pipelines:

**Supervised Network Classification**

Historical network records are processed through trained machine learning and neural models to classify network behavior and generate explainable findings.

**Live Behavioral Intelligence**

Actual local network observations are converted into behavioral features and analyzed using a separately trained anomaly detection model.

### Architectural Overview

```mermaid
flowchart TD
    A[Network Intelligence] --> B[Historical Dataset]
    A --> C[Live Network Traffic]

    B --> D[Data Preprocessing]
    D --> E[Hierarchical XGBoost]
    D --> F[Neural Classifier]
    D --> G[Autoencoder]

    E --> H[SHAP Explainability]
    F --> I[Intelligence Correlation]
    G --> I
    H --> I

    C --> J[Packet Acquisition]
    J --> K[Flow Feature Extraction]
    K --> L[Isolation Forest]

    I --> M[FastAPI Intelligence Layer]
    L --> M

    M --> N[VELOCITY Interface]
    M --> O[Investigation Archive]
```

---

## 04 / Artificial Intelligence Engines

| Intelligence Engine | Technology | Function |
|---|---|---|
| Statistical Classification | Logistic Regression | Baseline classification |
| Ensemble Learning | Random Forest | Nonlinear pattern recognition |
| Gradient Boosting | XGBoost | Network classification |
| Gradient Boosting | LightGBM | Comparative model evaluation |
| Hierarchical Intelligence | XGBoost | Binary and attack-category classification |
| Deep Learning | PyTorch Residual MLP | Neural multiclass predictions |
| Reconstruction Intelligence | Autoencoder | Behavioral deviation analysis |
| Explainable AI | SHAP | Feature contribution analysis |
| Behavioral Intelligence | Isolation Forest | Live anomaly detection |

Multiple model configurations were evaluated during development to investigate classification performance, detection capability and false-positive trade-offs.

---

## 05 / Dataset & Classification

### UNSW-NB15

The historical classification pipeline uses the UNSW-NB15 cybersecurity research dataset.

| Dataset Property | Value |
|---|---:|
| Original records | 257,673 |
| Predictive features | 42 |
| Numerical features | 39 |
| Categorical features | 3 |
| Classification categories | 10 |

### Classification Categories

| Category | Description |
|---|---|
| Normal | Legitimate network behavior |
| Analysis | Analytical attack activity |
| Backdoor | Unauthorized access mechanisms |
| DoS | Denial-of-service activity |
| Exploits | Exploitation-related behavior |
| Fuzzers | Unexpected or malformed input activity |
| Generic | Generic attack activity |
| Reconnaissance | Network discovery and information gathering |
| Shellcode | Shellcode-related malicious activity |
| Worms | Self-propagating malware activity |

### Data Engineering Workflow

- Dataset inspection and validation
- Feature selection
- Categorical encoding
- Duplicate and overlap analysis
- Group-aware data partitioning
- Model training and validation
- Comparative performance evaluation
- Explainability verification

**Dataset source:** [UNSW-NB15 — Official Research Dataset](https://research.unsw.edu.au/projects/unsw-nb15-dataset)

---

## 06 / Scientific Evaluation

### Primary Classification Engine

Hierarchical XGBoost was selected as the primary supervised classification engine based on validation performance and detection trade-offs.

| Evaluation Metric | Strict Benchmark |
|---|---:|
| Evaluation records | 52,283 |
| Accuracy | 76.93% |
| Macro F1 score | 61.60% |
| Attack detection rate | 96.31% |
| False positive rate | 25.53% |

### Model Evolution

| Metric | Generation I | Generation II |
|---|---:|---:|
| Accuracy | 69.53% | **76.93%** |
| Macro F1 | 59.33% | **61.60%** |
| False positive rate | 37.50% | **25.53%** |
| Attack detection rate | **99.08%** | 96.31% |

Generation II improved overall accuracy and macro F1 while reducing false positives, with a corresponding reduction in attack recall.

### Binary Confusion Matrix

| Actual / Predicted | Normal | Attack |
|---|---:|---:|
| Normal | 25,068 | 8,594 |
| Attack | 687 | 17,934 |

The benchmark was reused during iterative development and should not be interpreted as a completely independent final evaluation.

---

## 07 / Neural Intelligence

### Residual Neural Classifier

NOXIS incorporates a PyTorch-based neural network with CUDA acceleration.

```text
Encoded Feature Input
         │
         ▼
   Input Projection
      256 Units
         │
         ▼
   Residual Blocks
         │
         ▼
      128 Units
         │
         ▼
       64 Units
         │
         ▼
  Classification Output
       10 Classes
```

**Technical characteristics**

- 345,418 trainable parameters
- GPU-accelerated training
- Residual neural architecture
- Weighted classification objective
- Multiclass prediction
- Model disagreement analysis

### Reconstruction Intelligence

A separate neural autoencoder evaluates deviations from normal network behavior.

```text
194 → 128 → 64 → 16 → 64 → 128 → 194
```

The model learns compressed representations of normal-labelled training records and measures reconstruction error to identify unusual patterns.

Its anomaly threshold was determined using normal validation records. Independent anomaly test evaluation remains outstanding.

---

## 08 / Explainable Artificial Intelligence

NOXIS integrates SHAP-based feature attribution to provide evidence behind supervised model predictions.

Instead of displaying only a predicted category, the system exposes feature contributions that influence the classification.

### Explainability capabilities

- Individual feature attribution
- Signed contribution analysis
- Original feature grouping
- Binary classification evidence
- Attack-category explanations
- Model agreement and disagreement
- Interactive evidence inspection
- Investigation prioritization

The intelligence correlation layer combines findings from classical machine learning, neural classification and reconstruction-based anomaly detection.

Model explanations describe prediction behavior rather than proving the cause of a cybersecurity incident.

---

## 09 / Live Network Intelligence

NOXIS extends historical classification with experimental analysis of actual local network traffic.

A dedicated behavioral intelligence pipeline captures network observations, extracts flow statistics and analyzes deviations from a locally trained baseline.

```mermaid
flowchart LR
    A[Local Network] --> B[Npcap]
    B --> C[Dumpcap]
    C --> D[Rotating Captures]
    D --> E[Scapy]
    E --> F[23 Behavioral Features]
    F --> G[Isolation Forest]
    G --> H[Live Intelligence API]
    H --> I[Interactive Dashboard]
```

### Behavioral Feature Engineering

| Feature Group | Observations |
|---|---|
| Traffic volume | Packet and byte counts |
| Flow timing | Duration and interarrival statistics |
| Directional behavior | Bidirectional packets and bytes |
| Packet distribution | Mean, minimum, maximum and deviation |
| Transmission rates | Packets and bytes per second |
| Transport characteristics | TCP flags and protocol indicators |

### Local Behavioral Experiment

| Measurement | Result |
|---|---:|
| Capture windows | 14 |
| Eligible flow segments | 193 |
| Training segments | 120 |
| Validation segments | 73 |
| Behavioral features | 23 |
| Flagged validation segments | 5 |
| Validation flagging rate | 6.85% |

The local dataset is unlabelled and experimental. Flagged observations indicate unusual behavior, not confirmed cyberattacks.

The live engine processes completed rotating capture windows rather than performing inline packet-by-packet prevention.

---

## 10 / VELOCITY — The Intelligence Experience

VELOCITY is the interactive interface developed for NOXIS.

Designed around a minimal monochromatic visual identity, it combines dynamic visualization, evidence inspection and dedicated analytical workspaces.

### COMMAND

Operational overview, dataset intelligence, model performance and research metrics.

### DETECT

Interactive network classification with supervised predictions, neural intelligence and feature-level explanations.

### SIGNALS

Live network instrumentation, behavioral anomaly inference, connection observations and historical replay.

### TRACE

Interactive evidence relationships, model contributions and explainability visualizations.

### NEURAL

Machine learning evaluations, neural architecture and anomaly detection research.

### ARCHIVE

Investigation records, evidence management, review priorities and case status.

### DOSSIER

Structured analytical findings and exportable investigation evidence.

### SYSTEM

Hardware instrumentation, CPU utilization, memory observations and GPU telemetry.

---

## 11 / Technology Ecosystem

<div align="center">

### Artificial Intelligence

![PyTorch](https://img.shields.io/badge/PyTorch-black?style=for-the-badge&logo=pytorch)
![Scikit-learn](https://img.shields.io/badge/Scikit--learn-black?style=for-the-badge&logo=scikitlearn)
![XGBoost](https://img.shields.io/badge/XGBoost-black?style=for-the-badge)
![LightGBM](https://img.shields.io/badge/LightGBM-black?style=for-the-badge)
![SHAP](https://img.shields.io/badge/SHAP-black?style=for-the-badge)

### Data & Backend

![Python](https://img.shields.io/badge/Python-black?style=for-the-badge&logo=python)
![NumPy](https://img.shields.io/badge/NumPy-black?style=for-the-badge&logo=numpy)
![Pandas](https://img.shields.io/badge/Pandas-black?style=for-the-badge&logo=pandas)
![FastAPI](https://img.shields.io/badge/FastAPI-black?style=for-the-badge&logo=fastapi)
![SQLite](https://img.shields.io/badge/SQLite-black?style=for-the-badge&logo=sqlite)

### Interface & Visualization

![React](https://img.shields.io/badge/React-black?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-black?style=for-the-badge&logo=typescript)
![Three.js](https://img.shields.io/badge/Three.js-black?style=for-the-badge&logo=threedotjs)
![D3](https://img.shields.io/badge/D3.js-black?style=for-the-badge&logo=d3dotjs)
![Vite](https://img.shields.io/badge/Vite-black?style=for-the-badge&logo=vite)

### Network & Hardware

![NVIDIA](https://img.shields.io/badge/NVIDIA_CUDA-black?style=for-the-badge&logo=nvidia)
![Wireshark](https://img.shields.io/badge/Dumpcap-black?style=for-the-badge&logo=wireshark)
![Scapy](https://img.shields.io/badge/Scapy-black?style=for-the-badge)
![Linux](https://img.shields.io/badge/Linux-black?style=for-the-badge&logo=linux)
![Windows](https://img.shields.io/badge/Windows-black?style=for-the-badge)

</div>

---

## 12 / Repository Structure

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
│   ├── neural_model.py
│   ├── anomaly_model.py
│   ├── intelligence.py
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
└── README.md
```

---

## 13 / Execution & Reproducibility

This repository is a source-only research release.

Private network captures, local databases, development environments, trained model weights and datasets are not distributed.

### Clone the Repository

```bash
git clone https://github.com/HaziqBinAfzal/NOXIS.git
cd NOXIS
```

### Build the Interface

```bash
cd monolith
npm ci
npm run build
cd ..
```

### Start the Backend

After configuring the Python environment, datasets, trained model artifacts and required evaluation reports:

```bash
bash scripts/start-noxis.sh
```

Local application address:

```text
http://127.0.0.1:8878
```

### Live Network Requirements

- Windows network host
- Compatible Npcap installation
- Dumpcap packet acquisition
- Python and Scapy
- Local network sensor configuration
- Trained behavioral baseline model

Additional environment configuration is required for a fresh installation. The complete live-model training and setup workflow is not currently packaged as an automated installer.

Npcap is installed separately and is not redistributed through this repository.

---

## 14 / Verification

| Component | Verification Status |
|---|---|
| Backend regression tests | 15/15 passed |
| Frontend production build | Passed |
| CUDA model inference | Verified locally |
| SHAP attribution integration | Verified |
| Neural intelligence integration | Verified |
| Network feature extraction | Verified |
| Rotating packet acquisition | Verified |
| Experimental live inference API | Verified |

Full browser interaction regression testing remains outstanding.

---

## 15 / Research Principles & Limitations

NOXIS was developed around the following principles:

- Evidence-driven intelligence
- Explainable decision-making
- Transparent model evaluation
- Separation of historical and live intelligence
- Human oversight
- Responsible network monitoring
- Local processing and privacy awareness

NOXIS is an educational research prototype, not a certified production intrusion detection or prevention system.

It does not automatically block network traffic, establish confirmed attack attribution or guarantee complete network visibility.

The live behavioral model has not been evaluated against independently labelled attack traffic. Its findings require human investigation.

Network monitoring must only be performed on authorized systems and networks.

---

## 16 / Internship & Learning Outcomes

**Organization:** DecodeLabs

**Internship:** Artificial Intelligence

**Assignment:** Week 02 — Data Classification Using AI

Through this project, I explored how machine learning classification can be extended into a practical cybersecurity research application.

The project brings together:

- Data preparation and preprocessing
- Supervised machine learning
- Deep neural networks
- GPU acceleration
- Comparative model evaluation
- Explainable artificial intelligence
- Behavioral anomaly detection
- Network traffic analysis
- API development
- Interactive frontend engineering
- Software verification

---

## 17 / Developer

<div align="center">

### Haziq Shahzad

Artificial Intelligence · Cybersecurity · Intelligent Systems

[![GitHub](https://img.shields.io/badge/GitHub-HaziqBinAfzal-black?style=for-the-badge&logo=github)](https://github.com/HaziqBinAfzal)

</div>

Development and technical implementation were assisted by OpenAI ChatGPT.

Third-party software, research datasets and libraries remain subject to their respective licensing requirements.

---

<div align="center">

# N O X I S

**Intelligence Beyond Classification.**

*Observe the behavior.*

*Understand the evidence.*

*Investigate the unknown.*

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

NETWORK INTELLIGENCE RESEARCH

DECODELABS · 2026

</div>
