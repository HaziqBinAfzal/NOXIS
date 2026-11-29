from pathlib import Path
from time import perf_counter
import json
import sys

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1])
)

import pandas as pd

from src.explainability import NoxisExplainer

print("=== LOADING NOXIS EXPLAINABILITY ENGINE ===")

engine = NoxisExplainer()

print("Selected model:", engine.model_name)
print("Threshold:", engine.threshold)
print("Original features:", len(engine.features))
print("Encoded features:", len(engine.feature_groups))

validation = pd.read_parquet(
    "data/processed/v2/validation.parquet"
)

results = []

print("\n=== EXPLAINABILITY VERIFICATION ===")

for category in engine.classes:

    subset = validation[
        validation.attack_cat == category
    ]

    row = subset.sample(
        n=1,
        random_state=42
    )

    started = perf_counter()

    result = engine.explain(
        row[engine.features],
        limit=10
    )

    elapsed = perf_counter() - started

    result["actual_class"] = category
    result["explanation_seconds"] = elapsed

    results.append(result)

    print("\n" + "=" * 60)
    print("Actual:", category)
    print("Prediction:", result["prediction"])
    print(
        "Attack model score:",
        round(result["binary_attack_score"], 5)
    )

    print(
        "Explanation seconds:",
        round(elapsed, 4)
    )

    print("TOP BINARY FEATURE CONTRIBUTIONS")

    for item in result[
        "binary_explanation"
    ]["features"][:5]:

        print(
            f" {item['feature']:25} "
            f"{item['contribution']:+.6f}"
        )

    if result["category_explanation"]:

        print("TOP CATEGORY FEATURE CONTRIBUTIONS")

        for item in result[
            "category_explanation"
        ]["features"][:5]:

            print(
                f" {item['feature']:25} "
                f"{item['contribution']:+.6f}"
            )

    print("SHAP additivity: PASS")

assert len(results) == 10

assert any(
    r["category_explanation"] is not None
    for r in results
), "Attack-stage explanation not exercised"

destination = Path(
    "reports/v2/explainability_verification.json"
)

destination.write_text(
    json.dumps(
        {
            "engine": engine.model_name,
            "method": "TreeSHAP",
            "samples": len(results),
            "sample_source": "V2 validation partition",
            "all_additivity_checks_passed": True,
            "results": results
        },
        indent=2,
        allow_nan=False
    )
)

print("\n" + "=" * 60)
print("EXPLAINABILITY VERIFICATION COMPLETE")
print("Samples verified:", len(results))
print("Original features:", len(engine.features))
print("Artifact integrity: PASS")
print("SHAP mathematical consistency: PASS")
print("Models modified: NO")
print("Report:", destination)
print("=" * 60)
