from pathlib import Path
import hashlib
import json
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

SEED = 42
RAW = Path("data/raw")
OUT = Path("data/processed")
REPORTS = Path("reports")

OUT.mkdir(exist_ok=True, parents=True)
REPORTS.mkdir(exist_ok=True, parents=True)

print("=== LOADING BENCHMARK PARTITIONS ===")

# The download mirror reverses the official filenames.
train_raw = pd.read_csv(
    RAW / "UNSW_NB15_testing-set.csv"
)

test_raw = pd.read_csv(
    RAW / "UNSW_NB15_training-set.csv"
)

assert len(train_raw) == 175341
assert len(test_raw) == 82332

TARGET = "attack_cat"

EXCLUDED = ["id", "label", TARGET]

FEATURES = [
    c for c in train_raw.columns
    if c not in EXCLUDED
]

assert len(FEATURES) == 42

CATEGORICAL = ["proto", "service", "state"]

NUMERICAL = [
    c for c in FEATURES
    if c not in CATEGORICAL
]

CLASSES = sorted(
    train_raw[TARGET].unique().tolist()
)

assert len(CLASSES) == 10

print("Input features:", len(FEATURES))
print("Numerical:", len(NUMERICAL))
print("Categorical:", len(CATEGORICAL))
print("Classes:", CLASSES)


def normalize(df):

    df = df.copy()

    df[TARGET] = df[TARGET].astype(str).str.strip()

    expected_binary = (
        df[TARGET] != "Normal"
    ).astype(int)

    assert expected_binary.eq(df["label"]).all(), (
        "Binary and multiclass labels disagree"
    )

    for col in CATEGORICAL:
        df[col] = (
            df[col].astype(str)
            .str.strip()
            .str.lower()
        )

    for col in NUMERICAL:
        df[col] = pd.to_numeric(
            df[col], errors="raise"
        )

    assert np.isfinite(
        df[NUMERICAL].to_numpy(dtype=float)
    ).all()

    df = df[FEATURES + [TARGET]].copy()

    df["_fingerprint"] = pd.util.hash_pandas_object(
        df[FEATURES],
        index=False
    ).to_numpy()

    return df


train = normalize(train_raw)
test = normalize(test_raw)

print()
print("=== DUPLICATE AND CONFLICT ANALYSIS ===")

# Detect identical training features carrying
# inconsistent target labels.
conflicts = train.groupby(
    "_fingerprint"
)[TARGET].nunique()

conflicting_keys = conflicts[
    conflicts > 1
].index

before = len(train)

train = train[
    ~train["_fingerprint"].isin(conflicting_keys)
].copy()

removed_conflicts = before - len(train)

before = len(train)

train = train.drop_duplicates(
    subset=["_fingerprint"]
).copy()

removed_duplicates = before - len(train)

print("Training conflicts removed:", removed_conflicts)
print("Training duplicates removed:", removed_duplicates)

# Preserve the complete original benchmark test
# for secondary, explicitly overlap-aware evaluation.
# Create a separate strict test subset by excluding
# feature fingerprints present in raw training data.
train_keys = set(
    normalize(train_raw)["_fingerprint"]
)

overlap_mask = test["_fingerprint"].isin(train_keys)

overlap_count = int(overlap_mask.sum())

strict = test.loc[~overlap_mask].copy()

strict_conflicts = strict.groupby(
    "_fingerprint"
)[TARGET].nunique()

strict_bad = strict_conflicts[
    strict_conflicts > 1
].index

before_strict = len(strict)

strict = strict[
    ~strict["_fingerprint"].isin(strict_bad)
].copy()

strict_conflict_count = before_strict - len(strict)

before_strict = len(strict)

strict = strict.drop_duplicates(
    subset=["_fingerprint"]
).copy()

strict_duplicate_count = before_strict - len(strict)

print("Raw test rows overlapping raw train:", overlap_count)
print("Strict test conflicts removed:", strict_conflict_count)
print("Strict test duplicates removed:", strict_duplicate_count)

print()
print("=== STRATIFIED TRAIN/VALIDATION SPLIT ===")

fit, validation = train_test_split(
    train,
    test_size=0.20,
    random_state=SEED,
    stratify=train[TARGET]
)

assert not set(fit["_fingerprint"]) & set(
    validation["_fingerprint"]
)

assert not set(train["_fingerprint"]) & set(
    strict["_fingerprint"]
)

assert set(fit[TARGET]) == set(CLASSES)
assert set(validation[TARGET]) == set(CLASSES)
assert len(strict) > 0

splits = {
    "train": fit,
    "validation": validation,
    "test_benchmark": test,
    "test_strict": strict
}

inventory = {}

for name, frame in splits.items():

    frame = frame.drop(
        columns=["_fingerprint"]
    ).reset_index(drop=True)

    destination = OUT / f"{name}.parquet"

    frame.to_parquet(
        destination,
        index=False
    )

    inventory[name] = {
        "records": len(frame),
        "features": len(FEATURES),
        "class_distribution": {
            c: int(frame[TARGET].eq(c).sum())
            for c in CLASSES
        },
        "sha256": hashlib.sha256(
            destination.read_bytes()
        ).hexdigest()
    }

    print()
    print(name.upper())
    print("Records:", len(frame))
    print(frame[TARGET].value_counts().to_string())

report = {
    "dataset": "UNSW-NB15",
    "seed": SEED,
    "target": TARGET,
    "classes": CLASSES,
    "features": FEATURES,
    "categorical_features": CATEGORICAL,
    "numerical_features": NUMERICAL,
    "excluded_input_columns": EXCLUDED,
    "corrected_partition_mapping": {
        "training": "UNSW_NB15_testing-set.csv",
        "testing": "UNSW_NB15_training-set.csv"
    },
    "training_conflict_rows_removed":
        removed_conflicts,
    "training_duplicate_rows_removed":
        removed_duplicates,
    "raw_cross_partition_overlap_rows":
        overlap_count,
    "strict_test_conflict_rows_removed":
        strict_conflict_count,
    "strict_test_duplicate_rows_removed":
        strict_duplicate_count,
    "splits": inventory,
    "limitations": [
        "Fingerprinting detects exact feature overlap.",
        "Near-duplicate and temporal leakage may remain.",
        "Strict test distribution differs from benchmark.",
        "Test partitions are reserved for final evaluation.",
        "Encoders and scalers must be fitted on training only."
    ]
}

(REPORTS / "preprocessing.json").write_text(
    json.dumps(report, indent=2)
)

print()
print("=== PREPROCESSING SUMMARY ===")

for name, details in inventory.items():
    print(
        f"{name:18} "
        f"{details['records']:>8,} records"
    )

print("Exact fingerprint separation: PASS")
print("Direct target-column exclusion: PASS")
print("Training class coverage: PASS")
print("PREPROCESSING COMPLETE")
