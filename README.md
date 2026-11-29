<div align="center">

# N O X I S

### P R E C I S I O N &nbsp; T H R E A T &nbsp; A N A L Y S I S

**AI-powered network classification and behavioral intelligence.**

![Python](https://img.shields.io/badge/Python-3.14-111111?style=for-the-badge&logo=python)
![PyTorch](https://img.shields.io/badge/PyTorch-CUDA-111111?style=for-the-badge&logo=pytorch)
![React](https://img.shields.io/badge/React-19-111111?style=for-the-badge&logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-Backend-111111?style=for-the-badge&logo=fastapi)
![Tests](https://img.shields.io/badge/Backend_Tests-15_Passed-111111?style=for-the-badge)

**Haziq Shahzad · DecodeLabs AI Internship · Week 02**

</div>

---

## 01 / Overview

NOXIS is an experimental AI-powered network security
research platform combining supervised network traffic
classification, neural intelligence, explainable AI,
real-time network instrumentation and behavioral anomaly
detection.

Developed for the Data Classification Using AI assignment,
NOXIS extends the standard machine learning workflow into
an interactive network intelligence application.

## 02 / Intelligence Architecture

```mermaid
flowchart TD
    A[UNSW-NB15 Dataset] --> B[Data Engineering]
    B --> C[Supervised ML]
    B --> D[Residual Neural Network]
    B --> E[Autoencoder]
    C --> F[SHAP Explainability]
    D --> G[Intelligence Correlation]
    E --> G
    F --> G
    H[Windows Network Traffic] --> I[Npcap / Dumpcap]
    I --> J[Scapy Flow Extraction]
    J --> K[Isolation Forest]
    K --> L[FastAPI]
    G --> L
    L --> M[VELOCITY Interface]
    G --> N[Investigation Database]
```

## 03 / Capabilities

| Engine | Technology |
|---|---|
| Classical classification | XGBoost, LightGBM, Random Forest, Logistic Regression |
| Deep learning | PyTorch residual neural network |
| Behavioral detection | Isolation Forest |
| Reconstruction anomalies | Neural autoencoder |
| Explainable intelligence | SHAP |
| Packet acquisition | Npcap and Dumpcap |
| Feature engineering | Scapy, Pandas, NumPy |
| Backend | FastAPI |
| Investigation storage | SQLite |
| Frontend | React, TypeScript, Three.js, D3, ECharts |
| Hardware acceleration | NVIDIA CUDA |

## 04 / Research Dataset

NOXIS uses the UNSW-NB15 network intrusion detection dataset.

- 257,673 original records
- 42 original predictive features
- 10 classification categories
- Group-aware partitioning
- Duplicate and overlap analysis
- Independent training and validation partitions
- Strict benchmark subset evaluation

Dataset source:

https://research.unsw.edu.au/projects/unsw-nb15-dataset

### Classification Categories

Normal, Analysis, Backdoor, DoS, Exploits,
Fuzzers, Generic, Reconnaissance, Shellcode and Worms.

## 05 / Model Evaluation

Selected hierarchical XGBoost model:

| Metric | Strict benchmark |
|---|---:|
| Evaluation records | 52,283 |
| Accuracy | 76.93% |
| Macro F1 | 61.60% |
| Attack detection rate | 96.31% |
| False positive rate | 25.53% |

The strict benchmark removes exact training-feature overlap
and selected ambiguous or duplicate records.

These results remain research measurements rather than
production security guarantees. Benchmark results informed
iterative model development, so the benchmark is not a
fully independent final assessment.

## 06 / Neural Intelligence

The neural classification engine uses a residual multilayer
perceptron accelerated through NVIDIA CUDA.

- 345,418 trainable parameters
- Multiclass prediction
- Weighted classification objective
- Model agreement and disagreement analysis
- Complementary autoencoder reconstruction scoring

The autoencoder is trained on normal-labelled training data.
Its independent anomaly test evaluation remains outstanding.

## 07 / Live Network Intelligence

The experimental live pipeline processes actual host traffic:

```text
Ethernet
  -> Npcap
  -> Dumpcap
  -> Rotating PCAPNG captures
  -> Scapy
  -> 23 behavioral features
  -> Isolation Forest
  -> Live inference API
  -> VELOCITY
```

### Local behavioral baseline

| Measurement | Result |
|---|---:|
| Capture windows | 14 |
| Behavioral records | 193 |
| Training records | 120 |
| Chronological validation records | 73 |
| Features | 23 |
| Validation anomalies flagged | 5 |
| Validation flagging rate | 6.85% |

The local baseline is short and unlabelled.

Anomaly scores indicate unusual behavior relative to the
learned baseline, not confirmed cyberattacks or calibrated
attack probabilities.

## 08 / VELOCITY

The native NOXIS interface contains eight operational
workspaces.

| Workspace | Function |
|---|---|
| COMMAND | Operational intelligence |
| DETECT | AI network classification |
| SIGNALS | Live monitoring and behavioral AI |
| TRACE | Explainability and model evidence |
| NEURAL | Scientific model evaluation |
| ARCHIVE | Investigation records |
| DOSSIER | Analytical reports |
| SYSTEM | Hardware telemetry |

## 09 / Repository Structure

```text
NOXIS/
├── backend/       FastAPI and investigation storage
├── frontend/      Original web interface
├── monolith/      VELOCITY React application
├── reports/       Selected research evaluations
├── scripts/       Training and execution workflows
├── src/           Machine learning and intelligence engines
├── tests/         Backend regression tests
└── docs/          Documentation
```

## 10 / Execution

This repository is a source-code release, not a standalone
executable distribution.

Datasets, trained model artifacts, local environments and
private network records are intentionally excluded.

To reproduce the application:

1. Prepare a compatible Python environment.
2. Install the required dependencies.
3. Obtain the UNSW-NB15 dataset from an authorized source.
4. Run the dataset preparation and model training scripts.
5. Generate the evaluation reports and model artifacts.
6. Install and compile the frontend.
7. Configure local runtime paths.

Frontend compilation:

```bash
cd monolith
npm ci
npm run build
```

Backend startup after artifact preparation:

```bash
bash scripts/start-noxis.sh
```

Local interface:

http://127.0.0.1:8878

Live network monitoring additionally requires Windows,
Npcap, Dumpcap and local sensor configuration.

Npcap is not bundled or redistributed with this repository.

## 11 / Verification

- Backend regression suite: 15 of 15 tests passed.
- TypeScript production compilation: passed.
- CUDA inference: verified locally.
- Real TCP and UDP flow extraction: verified.
- Continuous packet acquisition: verified.
- Experimental live inference API: verified.

Full browser interaction testing and production security
assessment are not claimed.

## 12 / Security and Privacy

NOXIS is designed for authorized local network monitoring.

- No automated blocking or attack execution.
- Private packet captures excluded from distribution.
- Local investigation records excluded.
- No external paid AI APIs required.
- Human review required for anomaly findings.

This is an educational research project, not a certified
production intrusion prevention system.

## 13 / Development Attribution

Participant: Haziq Shahzad

Program: DecodeLabs AI Internship

Assignment: Week 02 — Data Classification Using AI

Development and technical implementation were assisted
by OpenAI ChatGPT.

Third-party datasets, libraries and tools remain subject
to their respective licenses.

---

<div align="center">

**N O X I S**

*Precision through intelligence.*

</div>
