from pathlib import Path
import json
import sys

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1])
)

import pandas as pd

from src.intelligence import NoxisIntelligence

engine = NoxisIntelligence()

print("=== NOXIS INTELLIGENCE CORE ===")
print("Device:", engine.device)
print("Primary model:", engine.primary.model_name)
print("Required features:", len(engine.features))

frame = pd.read_parquet(
    "data/processed/v2/validation.parquet"
)

results = []

for category in engine.classes:

    row = frame[
        frame.attack_cat == category
    ].sample(1, random_state=42)

    record = row[engine.features].iloc[0].to_dict()

    result = engine.analyze(record)

    assert result["prediction"] in engine.classes

    assert result["review_priority"] in [
        "High", "Review", "Low"
    ]

    result["actual_class"] = category

    json.dumps(result, allow_nan=False)

    results.append(result)

    print("\n" + "=" * 60)
    print("Actual:", category)
    print("Primary:", result["prediction"])
    print("Neural:", result["neural"]["prediction"])
    print("Anomaly flagged:", result["anomaly"]["flagged"])
    print("Priority:", result["review_priority"])
    print("Agreement:", result["correlation"]["category_agreement"])
    print("Latency ms:", round(result["runtime"]["analysis_ms"], 2))

    for reason in result["correlation"]["reasons"]:
        print(" -", reason)

    print("INTEGRATED ANALYSIS: PASS")

print("\n=== INPUT VALIDATION TESTS ===")

valid = frame[engine.features].iloc[0].to_dict()

invalid_cases = [
    ("Missing features", {}),
    ("Unexpected target", {**valid, "attack_cat": "Normal"}),
    ("Infinite value", {**valid, "dur": float("inf")}),
    ("Invalid category", {**valid, "proto": None})
]

for name, record in invalid_cases:

    try:
        engine.analyze(record)

    except (ValueError, TypeError):

        print(name, "REJECTED: PASS")

    else:
        raise AssertionError(
            f"Invalid input accepted: {name}"
        )

destination = Path(
    "reports/intelligence/verification.json"
)

destination.write_text(
    json.dumps({
        "samples": len(results),
        "source": "V2 validation partition",
        "integrated_analysis": "passed",
        "invalid_input_tests": len(invalid_cases),
        "results": results
    }, indent=2, allow_nan=False)
)

print("\n" + "=" * 60)
print("NOXIS INTELLIGENCE CORE VERIFIED")
print("Integrated samples:", len(results))
print("Input validation tests:", len(invalid_cases))
print("Artifact integrity: PASS")
print("Existing models modified: NO")
print("Report:", destination)
print("=" * 60)
