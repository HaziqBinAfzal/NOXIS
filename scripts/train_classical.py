from pathlib import Path
from time import perf_counter
import hashlib
import json
import warnings

import numpy as np
import pandas as pd
import joblib

from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import (
    OneHotEncoder,
    StandardScaler,
    LabelEncoder
)
from sklearn.pipeline import Pipeline
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.utils.class_weight import compute_sample_weight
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

SEED = 42
THREADS = 12

DATA = Path("data/processed")
MODELS = Path("models/classical")
REPORTS = Path("reports")

MODELS.mkdir(parents=True, exist_ok=True)
REPORTS.mkdir(parents=True, exist_ok=True)

metadata = json.loads(
    (REPORTS / "preprocessing.json").read_text()
)

features = metadata["features"]
categorical = metadata["categorical_features"]
numerical = metadata["numerical_features"]
target = metadata["target"]

print("=== VERIFYING DATASET INTEGRITY ===")

for name in ["train", "validation"]:
    path = DATA / f"{name}.parquet"

    actual = hashlib.sha256(
        path.read_bytes()
    ).hexdigest()

    expected = metadata["splits"][name]["sha256"]

    assert actual == expected, (
        f"Checksum mismatch: {name}"
    )

train = pd.read_parquet(DATA / "train.parquet")
validation = pd.read_parquet(
    DATA / "validation.parquet"
)

X_train = train[features]
X_val = validation[features]

encoder = LabelEncoder()

y_train = encoder.fit_transform(train[target])
y_val = encoder.transform(validation[target])

classes = encoder.classes_.tolist()

assert len(classes) == 10
assert len(features) == 42

print("Training samples:", len(X_train))
print("Validation samples:", len(X_val))
print("Target classes:", classes)

print()
print("=== TRAINING-ONLY CLASS WEIGHTS ===")

weights = compute_sample_weight(
    class_weight="balanced",
    y=y_train
)

for i, name in enumerate(classes):
    mask = y_train == i

    print(
        f"{name:18} "
        f"samples={int(mask.sum()):6} "
        f"weight={weights[mask][0]:.4f}"
    )


def preprocessing(scale=False):

    numeric_transformer = (
        StandardScaler()
        if scale
        else "passthrough"
    )

    return ColumnTransformer(
        transformers=[
            (
                "numeric",
                numeric_transformer,
                numerical
            ),
            (
                "categorical",
                OneHotEncoder(
                    handle_unknown="ignore",
                    sparse_output=True,
                    dtype=np.float32
                ),
                categorical
            )
        ],
        remainder="drop",
        sparse_threshold=1.0
    )


candidates = {
    "logistic_regression": (
        LogisticRegression(
            max_iter=1500,
            C=1.0,
            random_state=SEED
        ),
        True
    ),
    "random_forest": (
        RandomForestClassifier(
            n_estimators=300,
            max_depth=24,
            min_samples_leaf=2,
            max_features="sqrt",
            n_jobs=THREADS,
            random_state=SEED
        ),
        False
    ),
    "xgboost": (
        XGBClassifier(
            objective="multi:softprob",
            num_class=len(classes),
            n_estimators=350,
            max_depth=7,
            learning_rate=0.07,
            subsample=0.85,
            colsample_bytree=0.85,
            tree_method="hist",
            device="cpu",
            eval_metric="mlogloss",
            n_jobs=THREADS,
            random_state=SEED
        ),
        False
    ),
    "lightgbm": (
        LGBMClassifier(
            objective="multiclass",
            num_class=len(classes),
            n_estimators=350,
            num_leaves=63,
            learning_rate=0.07,
            min_child_samples=20,
            subsample=0.85,
            subsample_freq=1,
            colsample_bytree=0.85,
            n_jobs=THREADS,
            verbosity=-1,
            random_state=SEED
        ),
        False
    )
}


def evaluate(truth, prediction):

    labels = list(range(len(classes)))

    return {
        "accuracy": float(
            accuracy_score(truth, prediction)
        ),
        "balanced_accuracy": float(
            balanced_accuracy_score(truth, prediction)
        ),
        "macro_precision": float(
            precision_score(
                truth, prediction,
                average="macro",
                labels=labels,
                zero_division=0
            )
        ),
        "macro_recall": float(
            recall_score(
                truth, prediction,
                average="macro",
                labels=labels,
                zero_division=0
            )
        ),
        "macro_f1": float(
            f1_score(
                truth, prediction,
                average="macro",
                labels=labels,
                zero_division=0
            )
        ),
        "weighted_f1": float(
            f1_score(
                truth, prediction,
                average="weighted",
                zero_division=0
            )
        ),
        "confusion_matrix": confusion_matrix(
            truth, prediction, labels=labels
        ).tolist(),
        "per_class": classification_report(
            truth,
            prediction,
            labels=labels,
            target_names=classes,
            output_dict=True,
            zero_division=0
        )
    }


results = {}
successful = []

for index, (name, config) in enumerate(
    candidates.items(), 1
):

    estimator, scale = config

    print()
    print("=" * 60)
    print(f"ENGINE {index}/4: {name.upper()}")
    print("=" * 60)

    pipeline = Pipeline([
        ("preprocessing", preprocessing(scale)),
        ("classifier", estimator)
    ])

    started = perf_counter()

    try:

        with warnings.catch_warnings(
            record=True
        ) as captured:

            warnings.simplefilter("always")

            pipeline.fit(
                X_train,
                y_train,
                classifier__sample_weight=weights
            )

            duration = perf_counter() - started

            inference_start = perf_counter()

            predictions = pipeline.predict(X_val)

            inference_seconds = (
                perf_counter() - inference_start
            )

        metrics = evaluate(y_val, predictions)

        metrics["training_seconds"] = duration

        metrics["validation_inference_seconds"] = (
            inference_seconds
        )

        metrics["warnings"] = [
            str(w.message) for w in captured[:10]
        ]

        artifact = MODELS / f"{name}.joblib"

        joblib.dump(
            {
                "pipeline": pipeline,
                "label_encoder": encoder,
                "features": features,
                "classes": classes,
                "model_name": name
            },
            artifact,
            compress=3
        )

        metrics["artifact"] = str(artifact)

        metrics["artifact_sha256"] = hashlib.sha256(
            artifact.read_bytes()
        ).hexdigest()

        metrics["artifact_bytes"] = (
            artifact.stat().st_size
        )

        metrics["status"] = "trained"

        results[name] = metrics
        successful.append(name)

        print("Training seconds:", round(duration, 2))

        for metric in [
            "accuracy",
            "balanced_accuracy",
            "macro_precision",
            "macro_recall",
            "macro_f1",
            "weighted_f1"
        ]:
            print(
                f"{metric:20} "
                f"{metrics[metric]:.6f}"
            )

        print()
        print("PER-CLASS VALIDATION RESULTS")

        for label in classes:
            entry = metrics["per_class"][label]

            print(
                f"{label:18} "
                f"precision={entry['precision']:.4f} "
                f"recall={entry['recall']:.4f} "
                f"f1={entry['f1-score']:.4f}"
            )

        print("Model saved:", artifact)

        if metrics["warnings"]:
            print("Warnings:")
            for warning in metrics["warnings"]:
                print(" -", warning)

    except Exception as exc:

        results[name] = {
            "status": "failed",
            "error": str(exc)
        }

        print("ENGINE FAILED:", exc)

    (REPORTS / "classical_progress.json").write_text(
        json.dumps(results, indent=2)
    )


assert successful, "No classifier trained successfully"

ranking = sorted(
    successful,
    key=lambda name: results[name]["macro_f1"],
    reverse=True
)

winner = ranking[0]

report = {
    "dataset": "UNSW-NB15",
    "selection_metric": "validation_macro_f1",
    "seed": SEED,
    "training_samples": len(X_train),
    "validation_samples": len(X_val),
    "feature_count": len(features),
    "classes": classes,
    "class_weighting": "balanced sample weights",
    "ranking": ranking,
    "selected_model": winner,
    "models": results,
    "test_data_used": False
}

(REPORTS / "classical_validation.json").write_text(
    json.dumps(report, indent=2)
)

print()
print("=" * 65)
print("NOXIS CLASSICAL MODEL LEADERBOARD")
print("=" * 65)

for rank, name in enumerate(ranking, 1):

    m = results[name]

    print(
        f"{rank}. {name:22} "
        f"ACC={m['accuracy']:.4f} "
        f"MACRO-F1={m['macro_f1']:.4f} "
        f"BAL-ACC={m['balanced_accuracy']:.4f}"
    )

print()
print("SELECTED MODEL:", winner)
print("SELECTION BASIS: VALIDATION MACRO F1")
print("SUCCESSFUL ENGINES:", len(successful), "/ 4")
print("TEST DATA USED: NO")
print("CLASSICAL TRAINING COMPLETE")
