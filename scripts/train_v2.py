from pathlib import Path
from time import perf_counter
import hashlib
import json
import warnings

import numpy as np
import pandas as pd
import joblib

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report
)

from xgboost import XGBClassifier
from lightgbm import LGBMClassifier

warnings.filterwarnings(
    "ignore",
    message="X does not have valid feature names"
)

SEED = 42
THREADS = 12

DATA = Path("data/processed/v2")
MODELS = Path("models/v2")
REPORTS = Path("reports/v2")

meta = json.loads(
    (REPORTS / "preprocessing.json").read_text()
)

features = meta["features"]
classes = meta["classes"]
categorical = meta["categorical_features"]
numerical = meta["numerical_features"]

normal = classes.index("Normal")

attack_ids = [
    i for i in range(len(classes))
    if i != normal
]

print("=== VERIFYING V2 DATA ===")

for split in ["train", "validation"]:

    path = DATA / f"{split}.parquet"

    assert hashlib.sha256(
        path.read_bytes()
    ).hexdigest() == meta["splits"][split]["sha256"]

train = pd.read_parquet(DATA / "train.parquet")
val = pd.read_parquet(DATA / "validation.parquet")

mapping = {
    name: i
    for i, name in enumerate(classes)
}

y_train = train.attack_cat.map(
    mapping
).to_numpy(dtype=np.int64)

y_val = val.attack_cat.map(
    mapping
).to_numpy(dtype=np.int64)

print("Training records:", len(train))
print("Validation records:", len(val))
print("Classes:", classes)

print("\n=== TRAINING-ONLY FEATURE ENCODING ===")

processor = ColumnTransformer([
    (
        "numeric",
        "passthrough",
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

X_train = processor.fit_transform(
    train[features]
).astype(np.float32)

X_val = processor.transform(
    val[features]
).astype(np.float32)

assert np.isfinite(X_train).all()
assert np.isfinite(X_val).all()

print("Encoded features:", X_train.shape[1])

# Dense encoding preserves genuine numerical zeros
# instead of treating sparse omitted values as missing.

processor_path = MODELS / "preprocessor.joblib"

joblib.dump({
    "preprocessor": processor,
    "features": features,
    "classes": classes
}, processor_path)

counts = np.bincount(
    y_train,
    minlength=len(classes)
)

weights = np.sqrt(
    len(y_train) / (len(classes) * counts)
)

sample_weights = weights[y_train]
sample_weights /= sample_weights.mean()


def make_model(family, n_classes):

    if family == "xgboost":

        parameters = {
            "n_estimators": 500,
            "max_depth": 8,
            "learning_rate": 0.05,
            "subsample": 0.9,
            "colsample_bytree": 0.9,
            "tree_method": "hist",
            "device": "cpu",
            "n_jobs": THREADS,
            "random_state": SEED
        }

        if n_classes == 2:
            parameters.update(
                objective="binary:logistic",
                eval_metric="logloss"
            )
        else:
            parameters.update(
                objective="multi:softprob",
                num_class=n_classes,
                eval_metric="mlogloss"
            )

        return XGBClassifier(**parameters)

    return LGBMClassifier(
        objective=(
            "binary"
            if n_classes == 2
            else "multiclass"
        ),
        n_estimators=500,
        num_leaves=63,
        learning_rate=0.05,
        min_child_samples=20,
        subsample=0.9,
        subsample_freq=1,
        colsample_bytree=0.9,
        n_jobs=THREADS,
        random_state=SEED,
        verbosity=-1
    )


def evaluate(y, pred):

    labels = list(range(len(classes)))

    actual_attack = y != normal
    predicted_attack = pred != normal

    tn, fp, fn, tp = confusion_matrix(
        actual_attack,
        predicted_attack,
        labels=[False, True]
    ).ravel()

    return {
        "accuracy": float(
            accuracy_score(y, pred)
        ),
        "balanced_accuracy": float(
            balanced_accuracy_score(y, pred)
        ),
        "macro_f1": float(
            f1_score(
                y, pred,
                labels=labels,
                average="macro",
                zero_division=0
            )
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
        "weighted_f1": float(
            f1_score(
                y, pred,
                average="weighted",
                zero_division=0
            )
        ),
        "false_positive_rate": float(
            fp / max(tn + fp, 1)
        ),
        "attack_detection_rate": float(
            tp / max(tp + fn, 1)
        ),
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
        )
    }


results = {}


def save_result(name, bundle, metrics, elapsed):

    artifact = MODELS / f"{name}.joblib"

    joblib.dump(bundle, artifact, compress=3)

    metrics.update({
        "status": "trained",
        "training_seconds": elapsed,
        "artifact": str(artifact),
        "artifact_sha256": hashlib.sha256(
            artifact.read_bytes()
        ).hexdigest()
    })

    results[name] = metrics

    print("Accuracy:", round(metrics["accuracy"], 5))
    print("Macro F1:", round(metrics["macro_f1"], 5))
    print("False positive rate:",
          round(metrics["false_positive_rate"], 5))
    print("Attack detection:",
          round(metrics["attack_detection_rate"], 5))
    print("Training seconds:", round(elapsed, 2))
    print("Artifact:", artifact)

    (REPORTS / "training_progress.json").write_text(
        json.dumps(results, indent=2)
    )


for family in ["xgboost", "lightgbm"]:

    for weighted in [False, True]:

        name = (
            f"{family}_weighted"
            if weighted
            else f"{family}_natural"
        )

        print("\n" + "=" * 60)
        print("TRAINING:", name)
        print("=" * 60)

        estimator = make_model(
            family, len(classes)
        )

        started = perf_counter()

        estimator.fit(
            X_train,
            y_train,
            sample_weight=(
                sample_weights
                if weighted
                else None
            )
        )

        elapsed = perf_counter() - started

        pred = estimator.predict(X_val)

        metrics = evaluate(y_val, pred)

        save_result(
            name,
            {
                "architecture": "direct",
                "model": estimator,
                "classes": classes,
                "features": features
            },
            metrics,
            elapsed
        )


print("\n=== HIERARCHICAL CLASSIFICATION ===")

is_attack = y_train != normal

y_binary = is_attack.astype(np.int64)

attack_mapping = {
    original: i
    for i, original in enumerate(attack_ids)
}

y_attack = np.asarray([
    attack_mapping[i]
    for i in y_train[is_attack]
])

attack_counts = np.bincount(
    y_attack,
    minlength=len(attack_ids)
)

attack_weights = np.sqrt(
    len(y_attack)
    / (len(attack_ids) * attack_counts)
)

attack_sample_weights = attack_weights[y_attack]
attack_sample_weights /= attack_sample_weights.mean()

for family in ["xgboost", "lightgbm"]:

    name = f"{family}_hierarchical"

    print("\n" + "=" * 60)
    print("TRAINING:", name)
    print("=" * 60)

    binary = make_model(family, 2)

    attack = make_model(
        family,
        len(attack_ids)
    )

    started = perf_counter()

    binary.fit(X_train, y_binary)

    attack.fit(
        X_train[is_attack],
        y_attack,
        sample_weight=attack_sample_weights
    )

    elapsed = perf_counter() - started

    binary_scores = binary.predict_proba(X_val)[:, 1]

    category_scores = attack.predict_proba(X_val)

    attack_predictions = np.asarray(
        attack_ids
    )[category_scores.argmax(axis=1)]

    threshold_results = []

    # Predetermined threshold grid.
    # Use validation data only.

    for threshold in np.linspace(0.10, 0.95, 18):

        pred = np.where(
            binary_scores >= threshold,
            attack_predictions,
            normal
        )

        metrics = evaluate(y_val, pred)
        metrics["threshold"] = float(threshold)

        threshold_results.append(metrics)

    # Prefer low false positives and strong detection.
    # Fall back to macro F1 if constraints are unmet.

    feasible = [
        m for m in threshold_results
        if m["false_positive_rate"] <= 0.10
        and m["attack_detection_rate"] >= 0.90
    ]

    best = max(
        feasible or threshold_results,
        key=lambda m: m["macro_f1"]
    )

    best = dict(best)

    best["validation_constraints_met"] = bool(feasible)

    best["threshold_search"] = [
        {
            "threshold": m["threshold"],
            "macro_f1": m["macro_f1"],
            "false_positive_rate": m["false_positive_rate"],
            "attack_detection_rate": m["attack_detection_rate"]
        }
        for m in threshold_results
    ]

    save_result(
        name,
        {
            "architecture": "hierarchical",
            "binary_model": binary,
            "attack_model": attack,
            "threshold": best["threshold"],
            "normal_index": normal,
            "attack_ids": attack_ids,
            "classes": classes,
            "features": features
        },
        best,
        elapsed
    )

ranking = sorted(
    results,
    key=lambda name: results[name]["macro_f1"],
    reverse=True
)

eligible = [
    name for name in ranking
    if results[name]["false_positive_rate"] <= 0.10
    and results[name]["attack_detection_rate"] >= 0.90
]

selected = (
    eligible[0]
    if eligible
    else ranking[0]
)

report = {
    "version": "V2",
    "dataset": "UNSW-NB15",
    "training_samples": len(train),
    "validation_samples": len(val),
    "features": features,
    "classes": classes,
    "selected_model": selected,
    "ranking": ranking,
    "selection_policy": (
        "Highest validation macro F1 among models with "
        "FPR <= 10% and attack detection >= 90%; "
        "otherwise highest validation macro F1"
    ),
    "constraints_met": bool(eligible),
    "preprocessor_sha256": hashlib.sha256(
        processor_path.read_bytes()
    ).hexdigest(),
    "models": results,
    "test_data_used_for_training": False,
    "previous_benchmark_inspected": True
}

(REPORTS / "classical_validation.json").write_text(
    json.dumps(report, indent=2)
)

print("\n" + "=" * 75)
print("NOXIS V2 VALIDATION LEADERBOARD")
print("=" * 75)

for i, name in enumerate(ranking, 1):

    m = results[name]

    print(
        f"{i}. {name:25} "
        f"ACC={m['accuracy']:.4f} "
        f"F1={m['macro_f1']:.4f} "
        f"FPR={m['false_positive_rate']:.4f} "
        f"DR={m['attack_detection_rate']:.4f}"
    )

print("\nSELECTED MODEL:", selected)
print("VALIDATION CONSTRAINTS MET:", bool(eligible))
print("MODELS TRAINED:", len(results))
print("V1 ARTIFACTS PRESERVED")
print("NOXIS V2 TRAINING COMPLETE")
