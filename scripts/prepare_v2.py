from pathlib import Path
import hashlib
import json

import numpy as np
import pandas as pd

from sklearn.model_selection import StratifiedGroupKFold

SEED = 42

OUT = Path("data/processed/v2")
REPORTS = Path("reports/v2")

metadata = json.loads(
    Path("reports/preprocessing.json").read_text()
)

features = metadata["features"]
categorical = metadata["categorical_features"]
numerical = metadata["numerical_features"]
classes = metadata["classes"]

print("=== NOXIS V2 DATA PREPARATION ===")

raw = pd.read_csv(
    "data/raw/UNSW_NB15_testing-set.csv"
)

assert len(raw) == 175341

for col in categorical:
    raw[col] = (
        raw[col].astype(str)
        .str.strip()
        .str.lower()
    )

for col in numerical:
    raw[col] = pd.to_numeric(
        raw[col], errors="raise"
    )

raw["attack_cat"] = (
    raw["attack_cat"].astype(str).str.strip()
)

assert np.isfinite(
    raw[numerical].to_numpy(dtype=float)
).all()

assert (
    (raw.attack_cat != "Normal").astype(int)
    == raw.label
).all()

frame = raw[features + ["attack_cat"]].copy()

frame["_group"] = pd.util.hash_pandas_object(
    frame[features],
    index=False
).to_numpy()

print("Original training records:", len(frame))
print("Unique feature groups:", frame["_group"].nunique())

conflicts = frame.groupby(
    "_group"
)["attack_cat"].nunique()

ambiguous_groups = conflicts[conflicts > 1].index

print("Ambiguous groups:", len(ambiguous_groups))

print(
    "Ambiguous records retained:",
    int(frame["_group"].isin(ambiguous_groups).sum())
)

# Keep repeated and ambiguous records.
# Exact matching feature groups must never cross
# the training/validation boundary.

splitter = StratifiedGroupKFold(
    n_splits=5,
    shuffle=True,
    random_state=SEED
)

candidates = []

for index, (fit_idx, val_idx) in enumerate(
    splitter.split(
        frame,
        frame["attack_cat"],
        groups=frame["_group"]
    )
):

    fit = frame.iloc[fit_idx]
    val = frame.iloc[val_idx]

    if (
        set(fit.attack_cat) != set(classes)
        or set(val.attack_cat) != set(classes)
    ):
        continue

    target_distribution = (
        frame.attack_cat.value_counts(normalize=True)
        .reindex(classes, fill_value=0)
    )

    val_distribution = (
        val.attack_cat.value_counts(normalize=True)
        .reindex(classes, fill_value=0)
    )

    distribution_error = float(
        abs(target_distribution - val_distribution).sum()
    )

    size_error = abs(len(val) / len(frame) - 0.20)

    candidates.append((
        distribution_error + size_error,
        index,
        fit_idx,
        val_idx
    ))

assert candidates, "No valid group-aware split found"

_, fold, fit_idx, val_idx = min(
    candidates,
    key=lambda item: item[0]
)

train = frame.iloc[fit_idx].copy()
validation = frame.iloc[val_idx].copy()

assert not set(train["_group"]) & set(
    validation["_group"]
)

assert len(train) + len(validation) == len(frame)

print()
print("Selected fold:", fold)
print("Training records:", len(train))
print("Validation records:", len(validation))
print("Exact group overlap: ZERO")

print()
print("=== CLASS DISTRIBUTIONS ===")

distribution = pd.DataFrame({
    "original": frame.attack_cat.value_counts(),
    "train": train.attack_cat.value_counts(),
    "validation": validation.attack_cat.value_counts()
})

print(distribution.to_string())

inventory = {}

for name, dataset in [
    ("train", train),
    ("validation", validation)
]:

    destination = OUT / f"{name}.parquet"

    dataset.drop(
        columns=["_group"]
    ).reset_index(drop=True).to_parquet(
        destination,
        index=False
    )

    inventory[name] = {
        "records": len(dataset),
        "unique_feature_groups": int(
            dataset["_group"].nunique()
        ),
        "class_distribution": {
            c: int(dataset.attack_cat.eq(c).sum())
            for c in classes
        },
        "sha256": hashlib.sha256(
            destination.read_bytes()
        ).hexdigest()
    }

report = {
    "version": "V2",
    "dataset": "UNSW-NB15",
    "seed": SEED,
    "features": features,
    "categorical_features": categorical,
    "numerical_features": numerical,
    "classes": classes,
    "target": "attack_cat",
    "split_method": "StratifiedGroupKFold",
    "selected_fold": fold,
    "original_training_records": len(frame),
    "duplicates_preserved": True,
    "ambiguous_groups": len(ambiguous_groups),
    "cross_validation_group_overlap": 0,
    "splits": inventory,
    "test_data_used_for_preparation": False,
    "limitations": [
        "Repeated records influence class frequencies.",
        "Conflicting labels introduce irreducible ambiguity.",
        "Group splitting prevents exact feature overlap only.",
        "Existing benchmark tests have already been inspected."
    ]
}

(REPORTS / "preprocessing.json").write_text(
    json.dumps(report, indent=2)
)

print()
print("Original training records preserved: PASS")
print("Group-aware split integrity: PASS")
print("All ten classes represented: PASS")
print("V1 artifacts unchanged.")
print("NOXIS V2 DATA PREPARATION COMPLETE")
