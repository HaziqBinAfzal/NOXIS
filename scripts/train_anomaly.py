from pathlib import Path
from time import perf_counter
import hashlib
import json
import random
import sys

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1])
)

import numpy as np
import pandas as pd
import joblib
import torch

from torch import nn
from torch.utils.data import DataLoader, TensorDataset

from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score, average_precision_score

from src.anomaly_model import NoxisAutoencoder

SEED = 42
EPOCHS = 30
BATCH_SIZE = 512

random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)
torch.cuda.manual_seed_all(SEED)

assert torch.cuda.is_available()

device = torch.device("cuda")

DATA = Path("data/processed/v2")
MODELS = Path("models/anomaly")
REPORTS = Path("reports/anomaly")

meta = json.loads(
    Path("reports/v2/preprocessing.json").read_text()
)

classification = json.loads(
    Path("reports/v2/classical_validation.json").read_text()
)

features = meta["features"]

print("=== VERIFYING DATA INTEGRITY ===")

for name in ["train", "validation"]:

    path = DATA / f"{name}.parquet"

    assert hashlib.sha256(
        path.read_bytes()
    ).hexdigest() == meta["splits"][name]["sha256"]

processor_path = Path(
    "models/v2/preprocessor.joblib"
)

assert hashlib.sha256(
    processor_path.read_bytes()
).hexdigest() == classification["preprocessor_sha256"]

bundle = joblib.load(processor_path)

assert bundle["features"] == features

processor = bundle["preprocessor"]

train = pd.read_parquet(DATA / "train.parquet")
validation = pd.read_parquet(DATA / "validation.parquet")

normal_train = train[
    train.attack_cat == "Normal"
]

print("=== NORMAL TRAFFIC LEARNING ===")

print("Normal training records:", len(normal_train))
print("Attack records used for training: 0")

encoded_train = processor.transform(
    normal_train[features]
).astype(np.float32)

encoded_val = processor.transform(
    validation[features]
).astype(np.float32)

# Fit anomaly-specific scaling on normal training only.

scaler = StandardScaler()

X_train = scaler.fit_transform(
    encoded_train
).astype(np.float32)

X_val = scaler.transform(
    encoded_val
).astype(np.float32)

X_train = np.clip(X_train, -20, 20)
X_val = np.clip(X_val, -20, 20)

assert np.isfinite(X_train).all()
assert np.isfinite(X_val).all()

loader = DataLoader(
    TensorDataset(torch.from_numpy(X_train)),
    batch_size=BATCH_SIZE,
    shuffle=True,
    pin_memory=True,
    generator=torch.Generator().manual_seed(SEED)
)

model = NoxisAutoencoder(
    X_train.shape[1]
).to(device)

optimizer = torch.optim.AdamW(
    model.parameters(),
    lr=0.001,
    weight_decay=0.0001
)

criterion = nn.MSELoss()

parameters = sum(
    p.numel() for p in model.parameters()
)

print("GPU:", torch.cuda.get_device_name(0))
print("Encoded features:", X_train.shape[1])
print("Trainable parameters:", parameters)

history = []

torch.cuda.reset_peak_memory_stats()

started = perf_counter()

for epoch in range(1, EPOCHS + 1):

    model.train()

    running_loss = 0.0
    seen = 0

    for (batch,) in loader:

        batch = batch.to(
            device,
            non_blocking=True
        )

        optimizer.zero_grad(set_to_none=True)

        reconstructed = model(batch)

        loss = criterion(
            reconstructed,
            batch
        )

        assert torch.isfinite(loss).item()

        loss.backward()

        torch.nn.utils.clip_grad_norm_(
            model.parameters(),
            1.0
        )

        optimizer.step()

        running_loss += loss.item() * len(batch)
        seen += len(batch)

    mean_loss = running_loss / seen

    history.append({
        "epoch": epoch,
        "training_loss": mean_loss
    })

    print(
        f"Epoch {epoch:02d}/{EPOCHS} | "
        f"Reconstruction loss: {mean_loss:.8f}",
        flush=True
    )

torch.cuda.synchronize()

training_seconds = perf_counter() - started

peak_memory = (
    torch.cuda.max_memory_allocated() / 1024**3
)


def anomaly_scores(X):

    model.eval()

    results = []

    with torch.inference_mode():

        for start in range(0, len(X), 2048):

            batch = torch.from_numpy(
                X[start:start + 2048]
            ).to(device)

            reconstructed = model(batch)

            error = (
                (reconstructed - batch) ** 2
            ).mean(dim=1)

            results.append(
                error.cpu().numpy()
            )

    return np.concatenate(results)


print("\n=== ANOMALY THRESHOLD ESTIMATION ===")

scores = anomaly_scores(X_val)

assert np.isfinite(scores).all()

is_attack = (
    validation.attack_cat != "Normal"
).to_numpy()

normal_scores = scores[~is_attack]

# Predefined 95th percentile of normal validation
# reconstruction errors. Not a guaranteed live FPR.

threshold = float(
    np.quantile(normal_scores, 0.95)
)

flagged = scores > threshold

fpr = float(
    flagged[~is_attack].mean()
)

detection = float(
    flagged[is_attack].mean()
)

per_class = {}

print("\n=== VALIDATION ANOMALY RESULTS ===")

for category in meta["classes"]:

    mask = validation.attack_cat.eq(
        category
    ).to_numpy()

    per_class[category] = {
        "samples": int(mask.sum()),
        "flagged": int(flagged[mask].sum()),
        "flagged_rate": float(flagged[mask].mean()),
        "mean_reconstruction_error":
            float(scores[mask].mean())
    }

    print(
        f"{category:18} "
        f"flagged={per_class[category]['flagged_rate']:.2%}"
    )

checkpoint = MODELS / "autoencoder.pt"

torch.save({
    "state_dict": {
        k: v.detach().cpu()
        for k, v in model.state_dict().items()
    },
    "input_size": X_train.shape[1]
}, checkpoint)

scaler_path = MODELS / "scaler.joblib"

joblib.dump({
    "scaler": scaler,
    "clip_range": [-20, 20],
    "features": features
}, scaler_path)

report = {
    "model": "NOXIS Normal Traffic Autoencoder",
    "training_method": "normal-only reconstruction",
    "training_records": len(normal_train),
    "attack_records_used_for_training": 0,
    "validation_records": len(validation),
    "parameters": parameters,
    "encoded_features": X_train.shape[1],
    "latent_dimensions": 16,
    "epochs": EPOCHS,
    "threshold": threshold,
    "threshold_method": "normal validation 95th percentile",
    "validation_false_positive_rate": fpr,
    "validation_attack_flag_rate": detection,
    "validation_roc_auc": float(
        roc_auc_score(is_attack, scores)
    ),
    "validation_average_precision": float(
        average_precision_score(is_attack, scores)
    ),
    "training_seconds": training_seconds,
    "peak_gpu_memory_gib": peak_memory,
    "device": torch.cuda.get_device_name(0),
    "per_class": per_class,
    "artifacts": {
        str(path): hashlib.sha256(
            path.read_bytes()
        ).hexdigest()
        for path in [checkpoint, scaler_path, processor_path]
    },
    "limitations": [
        "Anomaly score is reconstruction error, not attack probability.",
        "Validation normal records were used for threshold estimation.",
        "Anomaly detection does not establish zero-day detection.",
        "Normal-only autoencoder training uses an existing feature encoder.",
        "Live network performance is unverified."
    ]
}

(REPORTS / "metrics.json").write_text(
    json.dumps(report, indent=2, allow_nan=False)
)

(REPORTS / "training_history.json").write_text(
    json.dumps(history, indent=2, allow_nan=False)
)

print("\n" + "=" * 65)
print("NOXIS ANOMALY ENGINE RESULTS")
print("=" * 65)

for key in [
    "threshold",
    "validation_false_positive_rate",
    "validation_attack_flag_rate",
    "validation_roc_auc",
    "validation_average_precision",
    "training_seconds",
    "peak_gpu_memory_gib"
]:
    print(f"{key}: {report[key]}")

print("GPU training: PASS")
print("Classification models modified: NO")
print("Test partitions accessed: NO")
print("ANOMALY ENGINE TRAINING COMPLETE")
