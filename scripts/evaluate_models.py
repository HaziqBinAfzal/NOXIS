from pathlib import Path
from time import perf_counter
import hashlib
import json
import sys

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1])
)

import numpy as np
import pandas as pd
import joblib
import torch

from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report,
    log_loss
)

from src.neural_model import NoxisNetwork

REPORTS = Path("reports")
DATA = Path("data/processed")

metadata = json.loads(
    (REPORTS / "preprocessing.json").read_text()
)

classical = json.loads(
    (REPORTS / "classical_validation.json").read_text()
)

neural = json.loads(
    (REPORTS / "neural_validation.json").read_text()
)

features = metadata["features"]
classes = metadata["classes"]
labels = list(range(len(classes)))
normal_index = classes.index("Normal")

assert classes == classical["classes"]
assert classes == neural["classes"]

device = torch.device("cuda")

assert torch.cuda.is_available()


def verify(path, expected):

    actual = hashlib.sha256(
        path.read_bytes()
    ).hexdigest()

    assert actual == expected, (
        f"Checksum mismatch: {path}"
    )


def evaluate(y, probabilities, seconds):

    assert probabilities.shape == (
        len(y), len(classes)
    )

    assert np.isfinite(probabilities).all()
    assert (probabilities >= 0).all()

    assert np.allclose(
        probabilities.sum(axis=1),
        1.0,
        atol=1e-4
    )

    pred = probabilities.argmax(axis=1)

    actual_attack = y != normal_index
    predicted_attack = pred != normal_index

    tn, fp, fn, tp = confusion_matrix(
        actual_attack,
        predicted_attack,
        labels=[False, True]
    ).ravel()

    return {
        "samples": len(y),
        "accuracy": float(
            accuracy_score(y, pred)
        ),
        "balanced_accuracy": float(
            balanced_accuracy_score(y, pred)
        ),
        "macro_precision": float(
            precision_score(
                y, pred,
                labels=labels,
                average="macro",
                zero_division=0
            )
        ),
        "macro_recall": float(
            recall_score(
                y, pred,
                labels=labels,
                average="macro",
                zero_division=0
            )
        ),
        "macro_f1": float(
            f1_score(
                y, pred,
                labels=labels,
                average="macro",
                zero_division=0
            )
        ),
        "weighted_f1": float(
            f1_score(
                y, pred,
                average="weighted",
                zero_division=0
            )
        ),
        "log_loss": float(
            log_loss(
                y,
                probabilities,
                labels=labels
            )
        ),
        "confusion_matrix": confusion_matrix(
            y,
            pred,
            labels=labels
        ).tolist(),
        "per_class": classification_report(
            y,
            pred,
            labels=labels,
            target_names=classes,
            output_dict=True,
            zero_division=0
        ),
        "binary_intrusion": {
            "true_negative": int(tn),
            "false_positive": int(fp),
            "false_negative": int(fn),
            "true_positive": int(tp),
            "false_positive_rate": float(
                fp / max(tn + fp, 1)
            ),
            "attack_detection_rate": float(
                tp / max(tp + fn, 1)
            ),
            "f1": float(
                f1_score(
                    actual_attack,
                    predicted_attack,
                    zero_division=0
                )
            )
        },
        "inference_seconds": seconds,
        "records_per_second": (
            len(y) / max(seconds, 1e-9)
        )
    }


print("=== VERIFYING CLASSICAL ARTIFACTS ===")

engines = {}

for name in classical["ranking"]:

    info = classical["models"][name]
    path = Path(info["artifact"])

    verify(path, info["artifact_sha256"])

    # Load only our locally generated artifacts.
    bundle = joblib.load(path)

    assert bundle["classes"] == classes
    assert bundle["features"] == features

    pipeline = bundle["pipeline"]

    assert list(pipeline.classes_) == labels

    engines[name] = pipeline

    print(name, "CHECKSUM PASS")


print()
print("=== VERIFYING NEURAL ARTIFACTS ===")

for filename, digest in neural["artifacts"].items():

    verify(Path(filename), digest)
    print(filename, "CHECKSUM PASS")

processor = joblib.load(
    "models/neural/preprocessor.joblib"
)

assert processor["classes"] == classes
assert processor["features"] == features

checkpoint = torch.load(
    "models/neural/noxis_mlp.pt",
    map_location="cpu",
    weights_only=True
)

network = NoxisNetwork(
    checkpoint["input_size"],
    checkpoint["num_classes"]
).to(device)

network.load_state_dict(
    checkpoint["state_dict"]
)

network.eval()


def neural_predict(frame):

    encoded = processor[
        "preprocessor"
    ].transform(frame).astype(np.float32)

    encoded = np.clip(
        encoded,
        *processor["clip_range"]
    )

    chunks = []

    with torch.inference_mode():

        for start in range(0, len(encoded), 2048):

            batch = torch.from_numpy(
                encoded[start:start + 2048]
            ).to(device)

            probabilities = network(
                batch
            ).softmax(dim=1)

            chunks.append(
                probabilities.cpu().numpy()
            )

    return np.concatenate(chunks)


# Freeze model selection before accessing test data.
validation_scores = {
    name: classical["models"][name]["macro_f1"]
    for name in classical["ranking"]
}

validation_scores["residual_mlp"] = neural["macro_f1"]

selected = max(
    validation_scores,
    key=validation_scores.get
)

report = {
    "dataset": "UNSW-NB15",
    "classes": classes,
    "selected_model": selected,
    "selection_basis": "validation_macro_f1",
    "validation_scores": validation_scores,
    "test_sets": {}
}

print()
print("PRIMARY MODEL LOCKED:", selected)

for split in ["test_benchmark", "test_strict"]:

    print()
    print("=" * 65)
    print(split.upper())
    print("=" * 65)

    path = DATA / f"{split}.parquet"

    verify(
        path,
        metadata["splits"][split]["sha256"]
    )

    frame = pd.read_parquet(path)

    X = frame[features]

    y = frame["attack_cat"].map({
        name: i
        for i, name in enumerate(classes)
    }).to_numpy(dtype=np.int64)

    results = {}

    for name, pipeline in engines.items():

        started = perf_counter()

        probabilities = pipeline.predict_proba(X)

        seconds = perf_counter() - started

        results[name] = evaluate(
            y, probabilities, seconds
        )

    torch.cuda.synchronize()

    started = perf_counter()

    probabilities = neural_predict(X)

    torch.cuda.synchronize()

    seconds = perf_counter() - started

    results["residual_mlp"] = evaluate(
        y, probabilities, seconds
    )

    report["test_sets"][split] = results

    for name, m in results.items():

        print(
            f"{name:22} "
            f"ACC={m['accuracy']:.4f} "
            f"F1={m['macro_f1']:.4f} "
            f"FPR={m['binary_intrusion']['false_positive_rate']:.4f} "
            f"RPS={m['records_per_second']:.0f}"
        )

    print()
    print("PRIMARY MODEL PER-CLASS PERFORMANCE")

    for name in classes:

        m = results[selected]["per_class"][name]

        print(
            f"{name:18} "
            f"P={m['precision']:.4f} "
            f"R={m['recall']:.4f} "
            f"F1={m['f1-score']:.4f} "
            f"N={int(m['support'])}"
        )

    print()
    print("PRIMARY MODEL BINARY INTRUSION METRICS")

    print(json.dumps(
        results[selected]["binary_intrusion"],
        indent=2
    ))

report["limitations"] = [
    "Benchmark test contains exact training overlap.",
    "Strict test excludes known exact training fingerprints.",
    "Strict test is a subset, not an independent dataset.",
    "Near-duplicate and temporal leakage may remain.",
    "Model scores are not calibrated confidence estimates.",
    "Dataset performance does not establish live network performance."
]

destination = REPORTS / "final_evaluation.json"

destination.write_text(
    json.dumps(report, indent=2)
)

print()
print("=" * 65)
print("FINAL EVALUATION COMPLETE")
print("Primary classifier:", selected)
print("Models evaluated:", len(validation_scores))
print("Report:", destination)
print("Artifact integrity: PASS")
print("=" * 65)
