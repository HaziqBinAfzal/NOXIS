from pathlib import Path
from time import perf_counter
import copy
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

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import (
    StandardScaler,
    OneHotEncoder,
    LabelEncoder
)

from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    confusion_matrix,
    classification_report
)

from src.neural_model import NoxisNetwork

SEED = 42
EPOCHS = 60
PATIENCE = 10
BATCH_SIZE = 1024

random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)
torch.cuda.manual_seed_all(SEED)

assert torch.cuda.is_available()
assert torch.cuda.is_bf16_supported()

device = torch.device("cuda")

torch.set_float32_matmul_precision("high")

DATA = Path("data/processed")
MODELS = Path("models/neural")
REPORTS = Path("reports")

metadata = json.loads(
    (REPORTS / "preprocessing.json").read_text()
)

features = metadata["features"]
numerical = metadata["numerical_features"]
categorical = metadata["categorical_features"]

for name in ["train", "validation"]:
    path = DATA / f"{name}.parquet"

    digest = hashlib.sha256(
        path.read_bytes()
    ).hexdigest()

    assert digest == metadata["splits"][name]["sha256"]

train = pd.read_parquet(
    DATA / "train.parquet"
)

validation = pd.read_parquet(
    DATA / "validation.parquet"
)

print("=== TRAINING-ONLY PREPROCESSING ===")

preprocessor = ColumnTransformer([
    (
        "numeric",
        StandardScaler(),
        numerical
    ),
    (
        "categorical",
        OneHotEncoder(
            handle_unknown="ignore",
            sparse_output=False,
            dtype=np.float32
        ),
        categorical
    )
])

x_train = preprocessor.fit_transform(
    train[features]
).astype(np.float32)

x_val = preprocessor.transform(
    validation[features]
).astype(np.float32)

# Limit extreme standardized values consistently.
x_train = np.clip(x_train, -20, 20)
x_val = np.clip(x_val, -20, 20)

assert np.isfinite(x_train).all()
assert np.isfinite(x_val).all()

encoder = LabelEncoder()

y_train = encoder.fit_transform(
    train["attack_cat"]
)

y_val = encoder.transform(
    validation["attack_cat"]
)

classes = encoder.classes_.tolist()

train_loader = DataLoader(
    TensorDataset(
        torch.from_numpy(x_train),
        torch.from_numpy(y_train).long()
    ),
    batch_size=BATCH_SIZE,
    shuffle=True,
    pin_memory=True,
    generator=torch.Generator().manual_seed(SEED)
)

val_loader = DataLoader(
    TensorDataset(
        torch.from_numpy(x_val),
        torch.from_numpy(y_val).long()
    ),
    batch_size=BATCH_SIZE,
    shuffle=False,
    pin_memory=True
)

model = NoxisNetwork(
    x_train.shape[1],
    len(classes)
).to(device)

parameters = sum(
    p.numel() for p in model.parameters()
)

counts = np.bincount(
    y_train,
    minlength=len(classes)
)

# Moderated inverse-frequency weighting.
weights = np.sqrt(
    len(y_train) / (len(classes) * counts)
)

weights /= weights.mean()

criterion = nn.CrossEntropyLoss(
    weight=torch.tensor(
        weights,
        dtype=torch.float32,
        device=device
    )
)

optimizer = torch.optim.AdamW(
    model.parameters(),
    lr=0.001,
    weight_decay=0.0001
)

scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
    optimizer,
    T_max=EPOCHS,
    eta_min=0.00005
)

print("=== NOXIS NEURAL ENGINE ===")
print("GPU:", torch.cuda.get_device_name(0))
print("Precision: BF16 mixed precision")
print("Raw features:", len(features))
print("Encoded features:", x_train.shape[1])
print("Parameters:", f"{parameters:,}")
print("Training samples:", len(y_train))
print("Validation samples:", len(y_val))
print("Maximum epochs:", EPOCHS)
print("Early stopping patience:", PATIENCE)

history = []
best_f1 = -1.0
best_epoch = 0
best_state = None
stale = 0

torch.cuda.reset_peak_memory_stats()

started = perf_counter()


def predict_validation():

    model.eval()
    predictions = []

    with torch.inference_mode():

        for xb, _ in val_loader:

            xb = xb.to(
                device,
                non_blocking=True
            )

            logits = model(xb)

            predictions.extend(
                logits.argmax(dim=1)
                .cpu().numpy().tolist()
            )

    return np.asarray(predictions)


for epoch in range(1, EPOCHS + 1):

    model.train()

    total_loss = 0.0
    seen = 0

    for xb, yb in train_loader:

        xb = xb.to(device, non_blocking=True)
        yb = yb.to(device, non_blocking=True)

        optimizer.zero_grad(set_to_none=True)

        with torch.autocast(
            device_type="cuda",
            dtype=torch.bfloat16
        ):
            logits = model(xb)
            loss = criterion(logits, yb)

        assert torch.isfinite(loss).item()

        loss.backward()

        torch.nn.utils.clip_grad_norm_(
            model.parameters(),
            1.0
        )

        optimizer.step()

        total_loss += loss.item() * len(yb)
        seen += len(yb)

    scheduler.step()

    pred = predict_validation()

    macro_f1 = float(
        f1_score(
            y_val,
            pred,
            average="macro",
            zero_division=0
        )
    )

    accuracy = float(
        accuracy_score(y_val, pred)
    )

    record = {
        "epoch": epoch,
        "training_loss": total_loss / seen,
        "validation_accuracy": accuracy,
        "validation_macro_f1": macro_f1
    }

    history.append(record)

    print(
        f"Epoch {epoch:02d}/{EPOCHS} | "
        f"Loss {record['training_loss']:.5f} | "
        f"ACC {accuracy:.5f} | "
        f"Macro-F1 {macro_f1:.5f}",
        flush=True
    )

    if macro_f1 > best_f1 + 0.0001:

        best_f1 = macro_f1
        best_epoch = epoch

        best_state = {
            k: v.detach().cpu().clone()
            for k, v in model.state_dict().items()
        }

        stale = 0

    else:
        stale += 1

    if stale >= PATIENCE:
        print("Early stopping triggered.")
        break

assert best_state is not None

model.load_state_dict(best_state)

pred = predict_validation()

torch.cuda.synchronize()

duration = perf_counter() - started

peak_memory = (
    torch.cuda.max_memory_allocated()
    / 1024**3
)

artifact = MODELS / "noxis_mlp.pt"

torch.save(
    {
        "state_dict": best_state,
        "input_size": x_train.shape[1],
        "num_classes": len(classes)
    },
    artifact
)

processor_artifact = MODELS / "preprocessor.joblib"

joblib.dump(
    {
        "preprocessor": preprocessor,
        "label_encoder": encoder,
        "features": features,
        "classes": classes,
        "clip_range": [-20, 20]
    },
    processor_artifact
)

labels = list(range(len(classes)))

report = {
    "model": "NOXIS Residual MLP",
    "dataset": "UNSW-NB15",
    "device": torch.cuda.get_device_name(0),
    "cuda_runtime": torch.version.cuda,
    "precision": "BF16 mixed precision",
    "parameters": parameters,
    "training_samples": len(y_train),
    "validation_samples": len(y_val),
    "encoded_features": x_train.shape[1],
    "classes": classes,
    "best_epoch": best_epoch,
    "epochs_completed": len(history),
    "training_seconds": duration,
    "peak_allocated_gpu_gib": peak_memory,
    "accuracy": float(
        accuracy_score(y_val, pred)
    ),
    "balanced_accuracy": float(
        balanced_accuracy_score(y_val, pred)
    ),
    "macro_f1": float(
        f1_score(
            y_val, pred,
            average="macro",
            zero_division=0
        )
    ),
    "macro_precision": float(
        precision_score(
            y_val, pred,
            average="macro",
            zero_division=0
        )
    ),
    "macro_recall": float(
        recall_score(
            y_val, pred,
            average="macro",
            zero_division=0
        )
    ),
    "weighted_f1": float(
        f1_score(
            y_val, pred,
            average="weighted",
            zero_division=0
        )
    ),
    "confusion_matrix": confusion_matrix(
        y_val, pred, labels=labels
    ).tolist(),
    "per_class": classification_report(
        y_val,
        pred,
        labels=labels,
        target_names=classes,
        output_dict=True,
        zero_division=0
    ),
    "artifacts": {
        str(path): hashlib.sha256(
            path.read_bytes()
        ).hexdigest()
        for path in [artifact, processor_artifact]
    },
    "selection_metric": "validation_macro_f1",
    "test_data_used": False
}

(REPORTS / "neural_validation.json").write_text(
    json.dumps(report, indent=2)
)

(REPORTS / "neural_training_history.json").write_text(
    json.dumps(history, indent=2)
)

print()
print("=" * 60)
print("NOXIS NEURAL TRAINING RESULTS")
print("=" * 60)

for key in [
    "accuracy",
    "balanced_accuracy",
    "macro_precision",
    "macro_recall",
    "macro_f1",
    "weighted_f1",
    "best_epoch",
    "training_seconds",
    "peak_allocated_gpu_gib"
]:
    print(f"{key}: {report[key]}")

print()
print("PER-CLASS VALIDATION RESULTS")

for name in classes:

    m = report["per_class"][name]

    print(
        f"{name:18} "
        f"precision={m['precision']:.4f} "
        f"recall={m['recall']:.4f} "
        f"f1={m['f1-score']:.4f}"
    )

print()
print("Model saved:", artifact)
print("Preprocessor saved:", processor_artifact)
print("TEST DATA USED: NO")
print("GPU NEURAL TRAINING COMPLETE")
