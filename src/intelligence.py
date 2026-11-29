from pathlib import Path
from time import perf_counter
import hashlib
import json

import joblib
import numpy as np
import pandas as pd
import torch

from src.explainability import NoxisExplainer
from src.neural_model import NoxisNetwork
from src.anomaly_model import NoxisAutoencoder


class NoxisIntelligence:

    def __init__(self, root="."):

        self.root = Path(root).resolve()

        self.device = torch.device(
            "cuda" if torch.cuda.is_available()
            else "cpu"
        )

        self.primary = NoxisExplainer(self.root)

        self.features = self.primary.features
        self.classes = self.primary.classes

        self.meta = self.read_json(
            "reports/v2/preprocessing.json"
        )

        self.neural_meta = self.read_json(
            "reports/neural_validation.json"
        )

        self.anomaly_meta = self.read_json(
            "reports/anomaly/metrics.json"
        )

        for report in [
            self.neural_meta,
            self.anomaly_meta
        ]:
            for path, digest in report["artifacts"].items():
                self.verify(path, digest)

        self.neural_processor = joblib.load(
            self.root
            / "models/neural/preprocessor.joblib"
        )

        assert (
            self.neural_processor["features"]
            == self.features
        )

        assert (
            self.neural_processor["classes"]
            == self.classes
        )

        checkpoint = torch.load(
            self.root / "models/neural/noxis_mlp.pt",
            map_location="cpu",
            weights_only=True
        )

        self.neural = NoxisNetwork(
            checkpoint["input_size"],
            checkpoint["num_classes"]
        ).to(self.device)

        self.neural.load_state_dict(
            checkpoint["state_dict"]
        )

        self.neural.eval()

        self.anomaly_scaler = joblib.load(
            self.root / "models/anomaly/scaler.joblib"
        )

        assert (
            self.anomaly_scaler["features"]
            == self.features
        )

        checkpoint = torch.load(
            self.root / "models/anomaly/autoencoder.pt",
            map_location="cpu",
            weights_only=True
        )

        self.anomaly = NoxisAutoencoder(
            checkpoint["input_size"]
        ).to(self.device)

        self.anomaly.load_state_dict(
            checkpoint["state_dict"]
        )

        self.anomaly.eval()

        self.anomaly_threshold = float(
            self.anomaly_meta["threshold"]
        )

        assert self.anomaly_threshold > 0

    def read_json(self, path):

        return json.loads(
            (self.root / path).read_text()
        )

    def verify(self, path, expected):

        actual = hashlib.sha256(
            (self.root / path).read_bytes()
        ).hexdigest()

        if actual != expected:
            raise ValueError(
                f"Artifact integrity failure: {path}"
            )

    def validate(self, record):

        if not isinstance(record, dict):
            raise ValueError("Record must be an object")

        missing = set(self.features) - set(record)
        unexpected = set(record) - set(self.features)

        if missing:
            raise ValueError(
                f"Missing features: {sorted(missing)}"
            )

        if unexpected:
            raise ValueError(
                f"Unexpected features: {sorted(unexpected)}"
            )

        cleaned = {}

        for name in self.meta["categorical_features"]:

            value = record[name]

            if not isinstance(value, str):
                raise ValueError(
                    f"Invalid categorical feature: {name}"
                )

            value = value.strip().lower()

            if not value or len(value) > 128:
                raise ValueError(
                    f"Invalid categorical feature: {name}"
                )

            cleaned[name] = value

        for name in self.meta["numerical_features"]:

            value = record[name]

            if isinstance(value, (bool, np.bool_)):
                raise ValueError(
                    f"Invalid numerical feature: {name}"
                )

            value = float(value)

            if not np.isfinite(value):
                raise ValueError(
                    f"Non-finite numerical feature: {name}"
                )

            if abs(value) > 1e30:
                raise ValueError(
                    f"Numerical magnitude too large: {name}"
                )

            cleaned[name] = value

        return pd.DataFrame(
            [cleaned],
            columns=self.features
        )

    def unknown_categories(self, frame):

        encoder = (
            self.primary.transformer
            .named_transformers_["categorical"]
        )

        unknown = []

        for name, known in zip(
            self.meta["categorical_features"],
            encoder.categories_
        ):

            value = frame.iloc[0][name]

            if value not in known:

                unknown.append({
                    "feature": name,
                    "value": value
                })

        return unknown

    def neural_predict(self, frame):

        X = (
            self.neural_processor["preprocessor"]
            .transform(frame)
            .astype(np.float32)
        )

        X = np.clip(
            X,
            *self.neural_processor["clip_range"]
        )

        with torch.inference_mode():

            tensor = torch.from_numpy(X).to(
                self.device
            )

            scores = (
                self.neural(tensor)
                .softmax(dim=1)[0]
                .cpu().numpy()
            )

        assert np.isfinite(scores).all()

        index = int(scores.argmax())

        return {
            "prediction": self.classes[index],
            "model_score": float(scores[index]),
            "class_scores": {
                name: float(score)
                for name, score in zip(
                    self.classes, scores
                )
            }
        }

    def anomaly_predict(self, frame):

        X = self.primary.encode(frame)

        X = (
            self.anomaly_scaler["scaler"]
            .transform(X)
            .astype(np.float32)
        )

        X = np.clip(
            X,
            *self.anomaly_scaler["clip_range"]
        )

        with torch.inference_mode():

            tensor = torch.from_numpy(X).to(
                self.device
            )

            reconstruction = self.anomaly(tensor)

            errors = (
                (reconstruction - tensor) ** 2
            )[0].cpu().numpy()

        assert np.isfinite(errors).all()

        score = float(errors.mean())

        groups = {}

        for name, error in zip(
            self.primary.feature_groups,
            errors
        ):

            groups[name] = (
                groups.get(name, 0.0)
                + float(error)
            )

        ranked = sorted(
            groups.items(),
            key=lambda item: item[1],
            reverse=True
        )

        return {
            "reconstruction_error": score,
            "threshold": self.anomaly_threshold,
            "threshold_ratio": (
                score / self.anomaly_threshold
            ),
            "flagged": score > self.anomaly_threshold,
            "top_reconstruction_errors": [
                {
                    "feature": name,
                    "encoded_squared_error": value
                }
                for name, value in ranked[:8]
            ]
        }

    def analyze(self, record):

        started = perf_counter()

        frame = self.validate(record)

        primary = self.primary.explain(frame)
        neural = self.neural_predict(frame)
        anomaly = self.anomaly_predict(frame)

        unknown = self.unknown_categories(frame)

        prediction = primary["prediction"]

        primary_attack = prediction != "Normal"
        neural_attack = neural["prediction"] != "Normal"

        category_agreement = (
            prediction == neural["prediction"]
        )

        binary_agreement = (
            primary_attack == neural_attack
        )

        reasons = []

        if primary_attack:
            reasons.append(
                "Primary classifier indicates suspected intrusion."
            )

        if not binary_agreement:
            reasons.append(
                "Primary and neural intrusion decisions disagree."
            )

        elif not category_agreement:
            reasons.append(
                "Classifiers disagree on attack category."
            )

        if anomaly["flagged"]:
            reasons.append(
                "Reconstruction error exceeds anomaly threshold."
            )

        if unknown:
            reasons.append(
                "Input contains unseen categorical values."
            )

        near_boundary = abs(
            primary["binary_attack_score"]
            - primary["decision_threshold"]
        ) <= 0.10

        if near_boundary:
            reasons.append(
                "Primary score is near its decision threshold."
            )

        if primary_attack:

            priority = "High"

        elif (
            neural_attack
            or anomaly["flagged"]
            or unknown
            or near_boundary
        ):

            priority = "Review"

        else:

            priority = "Low"

        if not reasons:
            reasons.append(
                "No configured model or anomaly flag was triggered."
            )

        return {
            "prediction": prediction,
            "review_priority": priority,
            "primary": primary,
            "neural": neural,
            "anomaly": anomaly,
            "correlation": {
                "category_agreement": category_agreement,
                "binary_agreement": binary_agreement,
                "near_decision_boundary": near_boundary,
                "unknown_categories": unknown,
                "reasons": reasons
            },
            "runtime": {
                "neural_device": str(self.device),
                "analysis_ms": (
                    perf_counter() - started
                ) * 1000
            },
            "limitations": [
                "Priority is a triage rule, not calibrated risk.",
                "The primary classifier determines the prediction.",
                "Model agreement is not independent confirmation.",
                "Model scores are not calibrated probabilities.",
                "Low priority does not establish safe traffic.",
                "No automatic blocking or remediation is performed."
            ]
        }
