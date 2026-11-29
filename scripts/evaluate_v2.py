from pathlib import Path
from time import perf_counter
import hashlib
import json
import warnings

import numpy as np
import pandas as pd
import joblib

from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

warnings.filterwarnings(
    "ignore",
    message="X does not have valid feature names"
)

REPORTS = Path("reports/v2")
MODELS = Path("models/v2")
DATA = Path("data/processed")

meta = json.loads(
    Path("reports/preprocessing.json").read_text()
)

v1 = json.loads(
    Path("reports/final_evaluation.json").read_text()
)

v2 = json.loads(
    (REPORTS / "classical_validation.json").read_text()
)

classes = v2["classes"]
features = v2["features"]
normal = classes.index("Normal")
labels = list(range(len(classes)))

assert classes == meta["classes"]
assert features == meta["features"]

selected = v2["selected_model"]

print("=== NOXIS V2 BENCHMARK EVALUATION ===")
print("Locked primary model:", selected)


def verify(path, expected):

    actual = hashlib.sha256(
        path.read_bytes()
    ).hexdigest()

    assert actual == expected, (
        f"Checksum mismatch: {path}"
    )


processor_path = MODELS / "preprocessor.joblib"

verify(
    processor_path,
    v2["preprocessor_sha256"]
)

processor = joblib.load(processor_path)

assert processor["features"] == features
assert processor["classes"] == classes

engines = {}

for name in v2["ranking"]:

    info = v2["models"][name]

    path = Path(info["artifact"])

    verify(path, info["artifact_sha256"])

    bundle = joblib.load(path)

    assert bundle["classes"] == classes
    assert bundle["features"] == features

    if bundle["architecture"] == "direct":
        assert list(bundle["model"].classes_) == labels

    else:
        assert list(bundle["binary_model"].classes_) == [0, 1]

        assert bundle["normal_index"] == normal

        assert list(bundle["attack_model"].classes_) == list(
            range(len(bundle["attack_ids"]))
        )

        assert set(bundle["attack_ids"]) == (
            set(labels) - {normal}
        )

        assert bundle["threshold"] == info["threshold"]

    engines[name] = bundle

    print(name, "ARTIFACT CHECKSUM PASS")


def predict(bundle, X):

    if bundle["architecture"] == "direct":

        scores = bundle["model"].predict_proba(X)

        assert np.isfinite(scores).all()

        return scores.argmax(axis=1)

    binary = bundle["binary_model"].predict_proba(X)[:, 1]

    category = bundle["attack_model"].predict_proba(X)

    assert np.isfinite(binary).all()
    assert np.isfinite(category).all()

    attack_ids = np.asarray(bundle["attack_ids"])

    attacks = attack_ids[
        category.argmax(axis=1)
    ]

    return np.where(
        binary >= bundle["threshold"],
        attacks,
        normal
    )


def evaluate(y, pred, elapsed):

    actual_attack = y != normal
    predicted_attack = pred != normal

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
        "macro_f1": float(
            f1_score(
                y, pred,
                average="macro",
                labels=labels,
                zero_division=0
            )
        ),
        "macro_precision": float(
            precision_score(
                y, pred,
                average="macro",
                labels=labels,
                zero_division=0
            )
        ),
        "macro_recall": float(
            recall_score(
                y, pred,
                average="macro",
                labels=labels,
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
        "confusion_matrix": confusion_matrix(
            y, pred,
            labels=labels
        ).tolist(),
        "per_class": classification_report(
            y, pred,
            labels=labels,
            target_names=classes,
            output_dict=True,
            zero_division=0
        ),
        "inference_seconds": elapsed,
        "records_per_second": (
            len(y) / max(elapsed, 1e-9)
        )
    }


report = {
    "version": "V2",
    "dataset": "UNSW-NB15",
    "selected_model": selected,
    "selection_basis": v2["selection_policy"],
    "classes": classes,
    "previous_benchmark_inspected": True,
    "test_used_for_threshold_selection": False,
    "test_sets": {},
    "generation_comparison": {}
}

for split in ["test_benchmark", "test_strict"]:

    print("\n" + "=" * 78)
    print(split.upper())
    print("=" * 78)

    path = DATA / f"{split}.parquet"

    verify(
        path,
        meta["splits"][split]["sha256"]
    )

    frame = pd.read_parquet(path)

    y = frame.attack_cat.map({
        name: i
        for i, name in enumerate(classes)
    }).to_numpy(dtype=np.int64)

    started = perf_counter()

    X = processor["preprocessor"].transform(
        frame[features]
    ).astype(np.float32)

    encoding_seconds = perf_counter() - started

    assert np.isfinite(X).all()

    results = {}

    for name, bundle in engines.items():

        started = perf_counter()

        pred = predict(bundle, X)

        elapsed = (
            perf_counter() - started
            + encoding_seconds
        )

        m = evaluate(y, pred, elapsed)

        results[name] = m

        b = m["binary_intrusion"]

        print(
            f"{name:26} "
            f"ACC={m['accuracy']:.4f} "
            f"F1={m['macro_f1']:.4f} "
            f"FPR={b['false_positive_rate']:.4f} "
            f"DR={b['attack_detection_rate']:.4f}"
        )

    report["test_sets"][split] = results

    old = v1["test_sets"][split][
        v1["selected_model"]
    ]

    new = results[selected]

    old_binary = old["binary_intrusion"]
    new_binary = new["binary_intrusion"]

    comparison = {
        "v1_model": v1["selected_model"],
        "v2_model": selected,
        "v1_accuracy": old["accuracy"],
        "v2_accuracy": new["accuracy"],
        "v1_macro_f1": old["macro_f1"],
        "v2_macro_f1": new["macro_f1"],
        "v1_false_positive_rate":
            old_binary["false_positive_rate"],
        "v2_false_positive_rate":
            new_binary["false_positive_rate"],
        "v1_attack_detection_rate":
            old_binary["attack_detection_rate"],
        "v2_attack_detection_rate":
            new_binary["attack_detection_rate"],
        "v1_false_positives":
            old_binary["false_positive"],
        "v2_false_positives":
            new_binary["false_positive"],
        "v1_false_negatives":
            old_binary["false_negative"],
        "v2_false_negatives":
            new_binary["false_negative"]
    }

    report["generation_comparison"][split] = comparison

    print("\n=== PRIMARY ENGINE: V1 VS V2 ===")

    for field in [
        "accuracy",
        "macro_f1",
        "false_positive_rate",
        "attack_detection_rate"
    ]:

        before = comparison["v1_" + field]
        after = comparison["v2_" + field]

        print(
            f"{field:25} "
            f"{before*100:7.2f}% -> "
            f"{after*100:7.2f}% "
            f"({(after-before)*100:+.2f} pp)"
        )

    print(
        "False positives:",
        comparison["v1_false_positives"],
        "->",
        comparison["v2_false_positives"]
    )

    print(
        "False negatives:",
        comparison["v1_false_negatives"],
        "->",
        comparison["v2_false_negatives"]
    )

    print("\n=== V2 PRIMARY ENGINE PER-CLASS RESULTS ===")

    for category in classes:

        m = new["per_class"][category]

        print(
            f"{category:18} "
            f"P={m['precision']:.4f} "
            f"R={m['recall']:.4f} "
            f"F1={m['f1-score']:.4f} "
            f"N={int(m['support'])}"
        )

    print("\n=== V2 BINARY INTRUSION METRICS ===")
    print(json.dumps(new_binary, indent=2))

report["limitations"] = [
    "Iterative benchmark evaluation, not a new unseen test.",
    "Benchmark contains exact overlap with original training.",
    "Strict test excludes original training fingerprints.",
    "Strict test is a subset of the benchmark.",
    "Near-duplicate and temporal leakage may remain.",
    "Model scores are not calibrated probabilities.",
    "Live operational performance has not been established."
]

(REPORTS / "final_evaluation.json").write_text(
    json.dumps(report, indent=2)
)

(REPORTS / "generation_comparison.json").write_text(
    json.dumps(
        report["generation_comparison"],
        indent=2
    )
)

print("\n" + "=" * 78)
print("NOXIS V2 EVALUATION COMPLETE")
print("Selected engine:", selected)

if engines[selected]["architecture"] == "hierarchical":
    print("Locked threshold:", engines[selected]["threshold"])

print("Configurations evaluated:", len(engines))
print("Artifact integrity: PASS")
print("Model parameters modified: NO")
print("Thresholds modified: NO")
print("V1 artifacts preserved")
print("=" * 78)
