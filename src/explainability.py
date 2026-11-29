from pathlib import Path
import hashlib
import json

import joblib
import numpy as np
import pandas as pd
import shap


class NoxisExplainer:

    def __init__(self, root="."):

        self.root = Path(root).resolve()

        metadata = json.loads(
            (
                self.root
                / "reports/v2/classical_validation.json"
            ).read_text()
        )

        self.model_name = metadata["selected_model"]

        assert self.model_name == "xgboost_hierarchical"

        info = metadata["models"][self.model_name]

        model_path = self.root / info["artifact"]

        processor_path = (
            self.root
            / "models/v2/preprocessor.joblib"
        )

        self.verify(
            model_path,
            info["artifact_sha256"]
        )

        self.verify(
            processor_path,
            metadata["preprocessor_sha256"]
        )

        self.bundle = joblib.load(model_path)
        self.processor = joblib.load(processor_path)

        self.features = self.bundle["features"]
        self.classes = self.bundle["classes"]
        self.threshold = self.bundle["threshold"]

        assert self.bundle["architecture"] == "hierarchical"

        assert self.processor["features"] == self.features
        assert self.processor["classes"] == self.classes

        self.transformer = self.processor["preprocessor"]

        self.binary = self.bundle["binary_model"]
        self.attack = self.bundle["attack_model"]

        self.attack_ids = self.bundle["attack_ids"]
        self.normal = self.bundle["normal_index"]

        self.binary_explainer = shap.TreeExplainer(
            self.binary,
            feature_perturbation="tree_path_dependent",
            model_output="raw"
        )

        self.attack_explainer = shap.TreeExplainer(
            self.attack,
            feature_perturbation="tree_path_dependent",
            model_output="raw"
        )

        self.feature_groups = (
            self.build_feature_groups()
        )

    @staticmethod
    def verify(path, expected):

        actual = hashlib.sha256(
            path.read_bytes()
        ).hexdigest()

        if actual != expected:
            raise ValueError(
                f"Artifact checksum mismatch: {path}"
            )

    def build_feature_groups(self):

        groups = []

        for name, transformer, columns in (
            self.transformer.transformers_
        ):

            if name == "numeric":
                groups.extend(list(columns))

            elif name == "categorical":

                for column, categories in zip(
                    columns,
                    transformer.categories_
                ):

                    groups.extend(
                        [column] * len(categories)
                    )

        return groups

    def encode(self, frame):

        X = self.transformer.transform(
            frame[self.features]
        ).astype(np.float32)

        if not np.isfinite(X).all():
            raise ValueError("Non-finite input features")

        assert X.shape[1] == len(self.feature_groups)

        return X

    def aggregate(self, values, frame, limit=10):

        totals = {
            feature: 0.0
            for feature in self.features
        }

        for name, contribution in zip(
            self.feature_groups,
            values
        ):

            totals[name] += float(contribution)

        ranked = sorted(
            totals.items(),
            key=lambda item: abs(item[1]),
            reverse=True
        )

        return [
            {
                "feature": name,
                "observed_value": (
                    frame.iloc[0][name].item()
                    if hasattr(
                        frame.iloc[0][name],
                        "item"
                    )
                    else frame.iloc[0][name]
                ),
                "contribution": contribution,
                "direction": (
                    "supports"
                    if contribution > 0
                    else "opposes"
                    if contribution < 0
                    else "neutral"
                )
            }
            for name, contribution in ranked[:limit]
        ]

    def explain(self, frame, limit=10):

        if len(frame) != 1:
            raise ValueError(
                "Exactly one network record required"
            )

        X = self.encode(frame)

        binary_score = float(
            self.binary.predict_proba(X)[0, 1]
        )

        binary_margin = float(
            self.binary.predict(
                X,
                output_margin=True
            )[0]
        )

        binary_shap = self.binary_explainer(X)

        binary_values = np.asarray(
            binary_shap.values
        )[0]

        binary_base = float(
            np.asarray(
                binary_shap.base_values
            ).reshape(-1)[0]
        )

        binary_error = abs(
            binary_base
            + binary_values.sum()
            - binary_margin
        )

        assert binary_error < 0.02, (
            f"Binary SHAP additivity error: {binary_error}"
        )

        category_scores = (
            self.attack.predict_proba(X)[0]
        )

        category_index = int(
            category_scores.argmax()
        )

        category = self.classes[
            self.attack_ids[category_index]
        ]

        prediction = (
            category
            if binary_score >= self.threshold
            else "Normal"
        )

        result = {
            "model": self.model_name,
            "prediction": prediction,
            "binary_attack_score": binary_score,
            "decision_threshold": self.threshold,
            "conditional_attack_scores": {
                self.classes[class_id]: float(score)
                for class_id, score in zip(
                    self.attack_ids,
                    category_scores
                )
            },
            "binary_explanation": {
                "output_space": "raw attack log-odds",
                "base_value": binary_base,
                "raw_margin": binary_margin,
                "additivity_error": float(binary_error),
                "features": self.aggregate(
                    binary_values,
                    frame,
                    limit
                )
            },
            "category_explanation": None
        }

        if prediction != "Normal":

            explanation = self.attack_explainer(X)

            values = np.asarray(
                explanation.values
            )

            assert values.ndim == 3

            chosen = values[
                0, :, category_index
            ]

            base_values = np.asarray(
                explanation.base_values
            )

            base = float(
                base_values[0, category_index]
            )

            margin = float(
                self.attack.predict(
                    X,
                    output_margin=True
                )[0, category_index]
            )

            error = abs(
                base + chosen.sum() - margin
            )

            assert error < 0.02, (
                f"Category SHAP additivity error: {error}"
            )

            result["category_explanation"] = {
                "category": category,
                "output_space": "raw class margin",
                "base_value": base,
                "raw_margin": margin,
                "additivity_error": float(error),
                "features": self.aggregate(
                    chosen,
                    frame,
                    limit
                )
            }

        result["limitations"] = [
            "Feature contributions explain model behavior.",
            "They do not establish attack causation.",
            "Model scores are not calibrated probabilities.",
            "Predictions require human review."
        ]

        return result
