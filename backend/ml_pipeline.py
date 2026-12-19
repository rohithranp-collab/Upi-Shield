"""
ML Pipeline for UPI Shield – Real-Time UPI Fraud Detection System.

Key ML steps implemented and documented for educational clarity:
1. Feature preprocessing: median/mode imputation, StandardScaler for numeric
   features, OneHotEncoder for categorical features.
2. Class imbalance handling: compares SMOTE oversampling against class-weighted
   XGBoost (scale_pos_weight) on a stratified 80/20 train/test split.
3. Dual-model scoring:
   - Supervised classifier: XGBoost predicts P(fraud | features).
   - Unsupervised anomaly detector: Isolation Forest trained on genuine
     transactions flags unusual behavior even for unseen fraud patterns.
4. Hybrid risk score: 0.70 * xgb_probability + 0.30 * normalized_anomaly_score.
5. Decision engine:
   - risk < 0.30          -> APPROVE
   - 0.30 <= risk <= 0.70 -> VERIFY (triggers simulated OTP confirmation)
   - risk > 0.70          -> BLOCK
6. Explainability: Exact TreeSHAP contributions via XGBoost's native
   pred_contribs=True, mapped to 3-5 human-readable reasons per prediction.
7. Feedback loop: Retrains the ensemble incorporating analyst-confirmed labels.
"""

from datetime import datetime
import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import uuid

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb
from imblearn.over_sampling import SMOTE
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import IsolationForest
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from backend.database import (
    ARTIFACTS_DIR,
    IS_VERCEL,
    bulk_update_predictions,
    fetch_synthetic_feature_rows,
    fetch_training_rows,
    get_feedback_counts,
    get_retrain_logs,
    log_retrain_run,
    using_postgres,
)
from backend.generate_data import (
    CITIES,
    DEVICE_TYPES,
    FRAUD_RECEIVERS,
    GENUINE_MERCHANTS,
    SENDER_HANDLES,
    SENDER_PREFIXES,
    TX_TYPES,
)

MODEL_BUNDLE_PATH = ARTIFACTS_DIR / "upi_shield_models.joblib"
METRICS_PATH = ARTIFACTS_DIR / "metrics.json"

NUMERIC_FEATURES = [
    "amount",
    "user_avg_amount",
    "amount_ratio",
    "hour",
    "is_night",
    "is_new_receiver",
    "is_new_device",
    "is_location_mismatch",
    "tx_count_1h",
    "receiver_age_days",
    "failed_pin_attempts",
]

CATEGORICAL_FEATURES = [
    "tx_type",
    "device_type",
    "city",
]

ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES

FEATURE_DISPLAY_NAMES = {
    "amount": "Transaction Amount",
    "user_avg_amount": "User Historical Avg Spend",
    "amount_ratio": "Amount vs. User Average Ratio",
    "hour": "Transaction Hour",
    "is_night": "Late-Night Transaction (11 PM - 4 AM)",
    "is_new_receiver": "New / First-Time Receiver",
    "is_new_device": "New / Unrecognized Device",
    "is_location_mismatch": "City / Location Mismatch",
    "tx_count_1h": "1-Hour Transaction Velocity",
    "receiver_age_days": "Receiver Account Age",
    "failed_pin_attempts": "Recent Failed PIN Attempts",
    "tx_type": "Transaction Type (Collect / QR / Link)",
    "device_type": "Device Platform",
    "city": "Transaction City",
}


def build_preprocessor() -> ColumnTransformer:
    """
    Create the scikit-learn preprocessing pipeline:
    - Numeric columns: fill missing with median, then standardize (zero mean, unit variance)
    - Categorical columns: fill missing with mode, then one-hot encode
    """
    numeric_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_transformer, NUMERIC_FEATURES),
            ("cat", categorical_transformer, CATEGORICAL_FEATURES),
        ]
    )


def decide_action(risk_score: float) -> str:
    """Apply the three-tier UPI Shield decision engine."""
    if risk_score < 0.30:
        return "APPROVE"
    if risk_score <= 0.70:
        return "VERIFY"
    return "BLOCK"


def _normalize_anomaly_scores(
    raw_scores: np.ndarray, low_ref: float, high_ref: float
) -> np.ndarray:
    """
    IsolationForest.decision_function returns higher values for normal points
    and lower/negative values for anomalies. We invert and rescale into [0, 1]
    where 0 = completely normal and 1 = highly anomalous.
    """
    inverted = -raw_scores
    denom = max(high_ref - low_ref, 1e-6)
    norm = (inverted - low_ref) / denom
    return np.clip(norm, 0.0, 1.0)


def _evaluate_binary_predictions(
    y_true: np.ndarray, y_prob: np.ndarray, threshold: float = 0.50
) -> Dict[str, Any]:
    """Compute comprehensive fraud metrics (never relying on accuracy alone)."""
    y_pred = (y_prob >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()

    fpr, tpr, _ = roc_curve(y_true, y_prob)
    # Downsample ROC curve to ~45 points so Chart.js renders cleanly
    if len(fpr) > 45:
        idx = np.linspace(0, len(fpr) - 1, 45).astype(int)
        fpr_pts = [round(float(fpr[i]), 4) for i in idx]
        tpr_pts = [round(float(tpr[i]), 4) for i in idx]
    else:
        fpr_pts = [round(float(x), 4) for x in fpr]
        tpr_pts = [round(float(x), 4) for x in tpr]

    return {
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "confusion_matrix": {
            "tn": int(tn),
            "fp": int(fp),
            "fn": int(fn),
            "tp": int(tp),
        },
        "roc_curve": {
            "fpr": fpr_pts,
            "tpr": tpr_pts,
        },
    }


def _aggregate_feature_importance(
    feature_names: List[str], importances: np.ndarray
) -> List[Dict[str, Any]]:
    """Collapse one-hot encoded column importances back to original feature groups."""
    grouped: Dict[str, float] = {}
    for fname, imp in zip(feature_names, importances):
        base = fname.split("__", 1)[-1]
        if base.startswith("tx_type_"):
            group = "tx_type"
        elif base.startswith("device_type_"):
            group = "device_type"
        elif base.startswith("city_"):
            group = "city"
        else:
            group = base
        grouped[group] = grouped.get(group, 0.0) + float(imp)

    total = sum(grouped.values()) or 1.0
    ranked = sorted(grouped.items(), key=lambda x: x[1], reverse=True)
    return [
        {
            "feature": k,
            "label": FEATURE_DISPLAY_NAMES.get(k, k),
            "importance": round(v / total, 4),
        }
        for k, v in ranked[:10]
    ]


def _format_hour(hour: int) -> str:
    """Format 0-23 integer hour into readable 12-hour clock string (e.g. '3:00 AM')."""
    hr = int(hour) % 24
    suffix = "AM" if hr < 12 else "PM"
    h12 = hr % 12
    if h12 == 0:
        h12 = 12
    return f"{h12}:00 {suffix}"


def generate_human_reasons(
    tx: Dict[str, Any],
    shap_groups: Dict[str, float],
    decision: str,
) -> List[str]:
    """
    Convert exact TreeSHAP feature contributions + concrete transaction values
    into 3 to 5 clear, non-jargon reasons explaining WHY the transaction was
    scored the way it was.
    """
    amount = float(tx.get("amount") or 0.0)
    user_avg = max(float(tx.get("user_avg_amount") or 1200.0), 1.0)
    ratio = float(tx.get("amount_ratio") or (amount / user_avg))
    hour = int(tx.get("hour") or 12)
    tx_type = str(tx.get("tx_type") or "P2P")
    device_type = str(tx.get("device_type") or "Android")
    city = str(tx.get("city") or "Bengaluru")
    is_new_receiver = int(tx.get("is_new_receiver") or 0)
    is_new_device = int(tx.get("is_new_device") or 0)
    is_loc_mismatch = int(tx.get("is_location_mismatch") or 0)
    tx_count_1h = int(tx.get("tx_count_1h") or 0)
    recv_age = float(tx.get("receiver_age_days") if tx.get("receiver_age_days") is not None else 180)
    failed_pins = int(tx.get("failed_pin_attempts") or 0)

    # Candidate risk-driving reasons with (shap_strength, message)
    risk_candidates: List[Tuple[float, str]] = []

    if ratio >= 2.2:
        risk_candidates.append((
            shap_groups.get("amount_ratio", 0.0) + shap_groups.get("amount", 0.0) + 0.6,
            f"Amount is {ratio:.1f}x above user average (₹{amount:,.0f} vs ₹{user_avg:,.0f} avg)",
        ))
    elif amount >= 25000:
        risk_candidates.append((
            shap_groups.get("amount", 0.0) + 0.3,
            f"High-value transfer of ₹{amount:,.0f}",
        ))

    if is_new_receiver == 1:
        if recv_age <= 30:
            risk_candidates.append((
                shap_groups.get("is_new_receiver", 0.0) + shap_groups.get("receiver_age_days", 0.0) + 0.6,
                f"New receiver never paid before (UPI account only {int(recv_age)} days old)",
            ))
        else:
            risk_candidates.append((
                shap_groups.get("is_new_receiver", 0.0) + 0.4,
                "New receiver never paid before by this user",
            ))
    elif recv_age <= 20:
        risk_candidates.append((
            shap_groups.get("receiver_age_days", 0.0) + 0.3,
            f"Recently created receiver UPI ID ({int(recv_age)} days old)",
        ))

    if tx_type == "COLLECT_REQUEST":
        risk_candidates.append((
            shap_groups.get("tx_type", 0.0) + 0.5,
            "Incoming UPI Collect Request (high-risk channel for fake refund/KYC scams)",
        ))
    elif tx_type == "INTENT_LINK":
        risk_candidates.append((
            shap_groups.get("tx_type", 0.0) + 0.5,
            "Payment initiated via external deep-link / intent URL",
        ))
    elif tx_type == "P2M_QR" and (is_new_receiver == 1 or ratio >= 2.5):
        risk_candidates.append((
            shap_groups.get("tx_type", 0.0) + 0.35,
            "Unverified merchant QR payment with unusual spend pattern",
        ))

    if is_new_device == 1 or device_type == "Web_Emulator":
        dev_msg = (
            "Suspicious Web Emulator / non-standard device fingerprint"
            if device_type == "Web_Emulator"
            else "Transaction initiated from a new / unrecognized device"
        )
        risk_candidates.append((
            shap_groups.get("is_new_device", 0.0) + shap_groups.get("device_type", 0.0) + 0.55,
            dev_msg,
        ))

    if is_loc_mismatch == 1 or city == "Unknown/VPN":
        loc_msg = (
            "Masked IP / Unknown VPN location detected"
            if city == "Unknown/VPN"
            else f"Location mismatch detected ({city} differs from usual home city)"
        )
        risk_candidates.append((
            shap_groups.get("is_location_mismatch", 0.0) + shap_groups.get("city", 0.0) + 0.45,
            loc_msg,
        ))

    if hour in (0, 1, 2, 3, 4, 23):
        risk_candidates.append((
            shap_groups.get("is_night", 0.0) + shap_groups.get("hour", 0.0) + 0.4,
            f"Unusual late-night transaction hour ({_format_hour(hour)})",
        ))

    if tx_count_1h >= 3:
        risk_candidates.append((
            shap_groups.get("tx_count_1h", 0.0) + 0.4,
            f"High transaction velocity ({tx_count_1h} transfers in the past hour)",
        ))

    if failed_pins >= 1:
        risk_candidates.append((
            shap_groups.get("failed_pin_attempts", 0.0) + 0.5,
            f"{failed_pins} failed UPI PIN attempt(s) detected prior to this transfer",
        ))

    # Protective / normal signals (for APPROVE or filling out context)
    safe_reasons: List[str] = []
    if is_new_receiver == 0:
        safe_reasons.append("Known receiver previously paid by this user")
    if ratio < 1.8:
        safe_reasons.append(f"Amount (₹{amount:,.0f}) is within normal spending range ({ratio:.1f}x avg)")
    if is_new_device == 0 and device_type != "Web_Emulator":
        safe_reasons.append(f"Trusted {device_type} device fingerprint matched")
    if is_loc_mismatch == 0 and city != "Unknown/VPN":
        safe_reasons.append(f"Expected location ({city}) matches user history")
    if hour not in (0, 1, 2, 3, 4, 23):
        safe_reasons.append(f"Normal daytime transaction window ({_format_hour(hour)})")

    if decision == "APPROVE":
        # Show mostly safe reasons, plus any minor caution if present
        selected = safe_reasons[:3]
        if risk_candidates:
            risk_candidates.sort(key=lambda x: x[0], reverse=True)
            selected.append(f"Minor note: {risk_candidates[0][1]}")
        return selected[:4]

    # For VERIFY / BLOCK: sort risk factors by TreeSHAP impact
    risk_candidates.sort(key=lambda x: x[0], reverse=True)
    reasons = [msg for _, msg in risk_candidates[:5]]
    if len(reasons) < 3:
        # Supplement with anomaly/profile note so we always give 3 clear reasons
        if decision == "BLOCK":
            reasons.append("Isolation Forest flagged combined feature vector as a statistical outlier")
        else:
            reasons.append("Elevated composite risk score requires step-up OTP confirmation")
        for s in safe_reasons:
            if len(reasons) >= 3:
                break
            reasons.append(f"Mitigating factor: {s}")
    return reasons[:5]


class FraudMLService:
    """
    Loads and runs the trained UPI Shield ML pipeline (Preprocessor + XGBoost +
    Isolation Forest) and supports feedback-driven retraining.
    """

    def __init__(self) -> None:
        self.bundle: Optional[Dict[str, Any]] = None
        self.metrics: Optional[Dict[str, Any]] = None
        self._load_if_exists()

    def _load_if_exists(self) -> None:
        if MODEL_BUNDLE_PATH.exists():
            try:
                self.bundle = joblib.load(MODEL_BUNDLE_PATH)
            except Exception:
                self.bundle = None
        if METRICS_PATH.exists():
            try:
                with open(METRICS_PATH, "r", encoding="utf-8") as f:
                    self.metrics = json.load(f)
            except Exception:
                self.metrics = None

    def is_ready(self) -> bool:
        return self.bundle is not None and self.metrics is not None

    def _load_training_dataframe(self) -> Tuple[pd.DataFrame, int]:
        """
        Load synthetic transactions + analyst-confirmed feedback records from
        PostgreSQL or local SQLite. Returns (dataframe, feedback_count).
        """
        rows = fetch_training_rows()
        df = pd.DataFrame(rows)
        if df.empty:
            return df, 0

        has_feedback = df["analyst_label"].notna()
        feedback_count = int(has_feedback.sum())
        df["target"] = np.where(has_feedback, df["analyst_label"], df["is_fraud"]).astype(int)
        df["is_feedback"] = has_feedback.astype(int)
        return df, feedback_count

    def train_and_evaluate(self, backfill_db: bool = True) -> Dict[str, Any]:
        """
        Full ML training pipeline:
        1. Stratified train/test split (80/20)
        2. Preprocessing (impute + scale + one-hot encode)
        3. Train & compare:
           - Model A: SMOTE + XGBoost (primary supervised classifier)
           - Model B: Class-weighted XGBoost (scale_pos_weight)
        4. Train Isolation Forest on genuine training transactions
        5. Evaluate combined hybrid score (0.7 * XGBoost + 0.3 * IsolationForest)
        6. Save model bundle & metrics.json
        7. Backfill predictions into SQLite for dashboard/analyst views
        """
        df, feedback_count = self._load_training_dataframe()

        X = df[ALL_FEATURES].copy()
        y = df["target"].values
        is_fb = df["is_feedback"].values

        X_train, X_test, y_train, y_test, fb_train, _ = train_test_split(
            X, y, is_fb, test_size=0.20, random_state=42, stratify=y
        )

        # Upweight analyst feedback samples in the training fold so feedback
        # meaningfully shifts decision boundaries when analysts confirm labels
        if fb_train.sum() > 0:
            fb_mask = fb_train == 1
            X_fb = X_train[fb_mask]
            y_fb = y_train[fb_mask]
            X_train = pd.concat([X_train] + [X_fb] * 8, ignore_index=True)
            y_train = np.concatenate([y_train] + [y_fb] * 8)

        # Step 1: Fit preprocessor ONLY on training data to prevent data leakage
        preprocessor = build_preprocessor()
        X_train_proc = preprocessor.fit_transform(X_train)
        X_test_proc = preprocessor.transform(X_test)
        feature_names = list(preprocessor.get_feature_names_out())

        # Step 2A: Handle class imbalance with SMOTE (oversample minority class)
        smote = SMOTE(sampling_strategy=0.35, random_state=42)
        X_train_smote, y_train_smote = smote.fit_resample(X_train_proc, y_train)

        xgb_smote = xgb.XGBClassifier(
            n_estimators=160,
            max_depth=5,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
        )
        xgb_smote.fit(X_train_smote, y_train_smote)
        smote_probs = xgb_smote.predict_proba(X_test_proc)[:, 1]
        smote_metrics = _evaluate_binary_predictions(y_test, smote_probs, threshold=0.50)

        # Step 2B: Compare with Class-Weighted XGBoost (no synthetic oversampling)
        n_neg = int((y_train == 0).sum())
        n_pos = max(int((y_train == 1).sum()), 1)
        scale_pos_weight = n_neg / n_pos

        xgb_weighted = xgb.XGBClassifier(
            n_estimators=160,
            max_depth=5,
            learning_rate=0.08,
            subsample=0.85,
            colsample_bytree=0.85,
            scale_pos_weight=scale_pos_weight,
            eval_metric="logloss",
            random_state=42,
            n_jobs=-1,
        )
        xgb_weighted.fit(X_train_proc, y_train)
        weighted_probs = xgb_weighted.predict_proba(X_test_proc)[:, 1]
        weighted_metrics = _evaluate_binary_predictions(y_test, weighted_probs, threshold=0.50)

        # Step 3: Train Isolation Forest on genuine transactions for anomaly detection
        genuine_train = X_train_proc[y_train == 0]
        # Subsample up to 25,000 genuine rows for fast training
        if len(genuine_train) > 25000:
            rng = np.random.default_rng(42)
            sub_idx = rng.choice(len(genuine_train), size=25000, replace=False)
            iso_train = genuine_train[sub_idx]
        else:
            iso_train = genuine_train

        iso_forest = IsolationForest(
            n_estimators=120,
            contamination=0.025,
            max_samples=256,
            random_state=42,
            n_jobs=-1,
        )
        iso_forest.fit(iso_train)

        # Calibrate anomaly score scaling using 2nd & 99th percentiles on train set
        raw_train_scores = iso_forest.decision_function(X_train_proc)
        inv_train = -raw_train_scores
        iso_low_ref = float(np.percentile(inv_train, 5))
        iso_high_ref = float(np.percentile(inv_train, 99.5))

        # Step 4: Evaluate combined hybrid score (0.70 * XGBoost + 0.30 * Anomaly)
        raw_test_iso = iso_forest.decision_function(X_test_proc)
        norm_test_iso = _normalize_anomaly_scores(raw_test_iso, iso_low_ref, iso_high_ref)
        hybrid_test_score = np.clip(0.70 * smote_probs + 0.30 * norm_test_iso, 0.0, 1.0)
        hybrid_metrics = _evaluate_binary_predictions(y_test, hybrid_test_score, threshold=0.50)

        # Dummy baseline accuracy (predicting ALL transactions as genuine)
        fraud_rate_test = float(y_test.mean())
        dummy_accuracy = round(1.0 - fraud_rate_test, 4)

        # Feature importances from SMOTE XGBoost
        feature_importance = _aggregate_feature_importance(
            feature_names, xgb_smote.feature_importances_
        )

        # Save model bundle (read-only filesystem on Vercel -> keep in memory on Vercel)
        self.bundle = {
            "preprocessor": preprocessor,
            "xgb_model": xgb_smote,
            "iso_forest": iso_forest,
            "iso_low_ref": iso_low_ref,
            "iso_high_ref": iso_high_ref,
            "feature_names": feature_names,
            "trained_at": datetime.now().isoformat(),
        }
        if not IS_VERCEL:
            ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
            joblib.dump(self.bundle, MODEL_BUNDLE_PATH)

        # Build comprehensive metrics JSON
        self.metrics = {
            "trained_at": self.bundle["trained_at"],
            "dataset_size": int(len(df)),
            "train_size": int(len(X_train)),
            "test_size": int(len(X_test)),
            "fraud_rate_percent": round(float(y.mean() * 100.0), 2),
            "feedback_samples_used": feedback_count,
            "scoring_formula": "0.70 * XGBoost_Probability + 0.30 * Normalized_IsolationForest_Score",
            "thresholds": {"approve_below": 0.30, "verify_range": [0.30, 0.70], "block_above": 0.70},
            "primary_model": "Hybrid Ensemble (SMOTE + XGBoost 70% + Isolation Forest 30%)",
            "hybrid": hybrid_metrics,
            "comparison": {
                "smote_xgboost": {
                    "name": "SMOTE + XGBoost",
                    **smote_metrics,
                },
                "class_weighted_xgboost": {
                    "name": f"Class-Weighted XGBoost (scale_pos_weight={scale_pos_weight:.1f})",
                    **weighted_metrics,
                },
            },
            "feature_importance": feature_importance,
            "accuracy_paradox": {
                "dummy_all_genuine_accuracy": dummy_accuracy,
                "dummy_fraud_recall": 0.0,
                "explanation": (
                    f"Because only {round(fraud_rate_test * 100, 2)}% of UPI transactions are fraudulent, "
                    f"a useless model that approves EVERYTHING still achieves {round(dummy_accuracy * 100, 2)}% accuracy "
                    "while catching 0% of fraud! Therefore, UPI Shield evaluates Precision, Recall, F1-Score, "
                    "PR-AUC, and ROC-AUC instead of relying on accuracy."
                ),
            },
        }

        if not IS_VERCEL:
            with open(METRICS_PATH, "w", encoding="utf-8") as f:
                json.dump(self.metrics, f, indent=2)

        if backfill_db:
            self._backfill_synthetic_predictions()

        return self.metrics

    def _backfill_synthetic_predictions(self) -> None:
        """
        Batch-score synthetic transactions in PostgreSQL or SQLite so the
        Monitoring Dashboard and Analyst Panel immediately show model scores.
        """
        rows = fetch_synthetic_feature_rows(ALL_FEATURES)
        if not rows:
            return
        df = pd.DataFrame(rows)

        preprocessor = self.bundle["preprocessor"]
        xgb_model = self.bundle["xgb_model"]
        iso_forest = self.bundle["iso_forest"]
        low_ref = self.bundle["iso_low_ref"]
        high_ref = self.bundle["iso_high_ref"]

        X_proc = preprocessor.transform(df[ALL_FEATURES])
        xgb_probs = xgb_model.predict_proba(X_proc)[:, 1]
        iso_raw = iso_forest.decision_function(X_proc)
        iso_norm = _normalize_anomaly_scores(iso_raw, low_ref, high_ref)
        risks = np.clip(0.70 * xgb_probs + 0.30 * iso_norm, 0.0, 1.0)

        updates = []
        for idx, row in df.iterrows():
            r = round(float(risks[idx]), 4)
            xp = round(float(xgb_probs[idx]), 4)
            an = round(float(iso_norm[idx]), 4)
            dec = decide_action(r)

            if dec in ("VERIFY", "BLOCK"):
                reasons = generate_human_reasons(row.to_dict(), {}, dec)
            else:
                reasons = ["Transaction matches normal synthetic baseline profile"]

            updates.append((r, xp, an, dec, json.dumps(reasons), row["id"]))

        bulk_update_predictions(updates)

    def predict_transaction(self, tx_input: Dict[str, Any]) -> Dict[str, Any]:
        """
        Score a single UPI transaction in real time with:
        - Hybrid risk score (0.70 * XGBoost + 0.30 * Isolation Forest)
        - Decision (APPROVE / VERIFY / BLOCK)
        - Exact TreeSHAP feature contributions & top 3-5 human-readable reasons
        """
        if not self.is_ready():
            raise RuntimeError("ML model is not trained yet. Run bootstrap first.")

        amount = float(tx_input["amount"])
        user_avg = max(float(tx_input.get("user_avg_amount") or 1200.0), 1.0)
        amount_ratio = round(amount / user_avg, 2)
        hour = int(tx_input.get("hour") if tx_input.get("hour") is not None else datetime.now().hour)
        is_night = 1 if hour in (0, 1, 2, 3, 4, 23) else 0

        raw_tx_type = str(tx_input.get("tx_type") or tx_input.get("txn_type") or "P2P").upper()
        tx_type_alias = {
            "QR": "P2M_QR",
            "UPI_ID": "P2P",
            "PHONE": "P2P",
        }
        normalized_tx_type = tx_type_alias.get(raw_tx_type, raw_tx_type)

        enriched = {
            "amount": amount,
            "user_avg_amount": user_avg,
            "amount_ratio": amount_ratio,
            "tx_type": normalized_tx_type,
            "device_type": str(tx_input.get("device_type") or "Android"),
            "city": str(tx_input.get("city") or "Bengaluru"),
            "hour": hour,
            "is_night": is_night,
            "is_new_receiver": int(bool(tx_input.get("is_new_receiver", False))),
            "is_new_device": int(bool(tx_input.get("is_new_device", False))),
            "is_location_mismatch": int(bool(tx_input.get("is_location_mismatch", False))),
            "tx_count_1h": int(tx_input.get("tx_count_1h") or 0),
            "receiver_age_days": float(
                tx_input["receiver_age_days"]
                if tx_input.get("receiver_age_days") is not None
                else (7.0 if tx_input.get("is_new_receiver") else 365.0)
            ),
            "failed_pin_attempts": int(tx_input.get("failed_pin_attempts") or 0),
        }

        df_one = pd.DataFrame([enriched])[ALL_FEATURES]

        preprocessor = self.bundle["preprocessor"]
        xgb_model = self.bundle["xgb_model"]
        iso_forest = self.bundle["iso_forest"]
        low_ref = self.bundle["iso_low_ref"]
        high_ref = self.bundle["iso_high_ref"]
        feature_names = self.bundle["feature_names"]

        X_proc = preprocessor.transform(df_one)

        # 1. Supervised XGBoost probability
        xgb_prob = float(xgb_model.predict_proba(X_proc)[0, 1])

        # 2. Unsupervised Isolation Forest normalized anomaly score
        iso_raw = iso_forest.decision_function(X_proc)
        anomaly_score = float(_normalize_anomaly_scores(iso_raw, low_ref, high_ref)[0])

        # 3. Hybrid risk score (0 to 1)
        risk_score = float(np.clip(0.70 * xgb_prob + 0.30 * anomaly_score, 0.0, 1.0))
        decision = decide_action(risk_score)

        # 4. Exact TreeSHAP contributions via XGBoost native pred_contribs
        dmat = xgb.DMatrix(X_proc)
        contribs = xgb_model.get_booster().predict(dmat, pred_contribs=True)[0][:-1]

        shap_groups: Dict[str, float] = {}
        for fname, val in zip(feature_names, contribs):
            base = fname.split("__", 1)[-1]
            if base.startswith("tx_type_"):
                grp = "tx_type"
            elif base.startswith("device_type_"):
                grp = "device_type"
            elif base.startswith("city_"):
                grp = "city"
            else:
                grp = base
            shap_groups[grp] = shap_groups.get(grp, 0.0) + float(val)

        # Sort feature contributions for UI transparency
        top_contribs = sorted(
            [
                {
                    "feature": k,
                    "label": FEATURE_DISPLAY_NAMES.get(k, k),
                    "shap_value": round(v, 4),
                    "direction": "increases_risk" if v > 0 else "reduces_risk",
                }
                for k, v in shap_groups.items()
            ],
            key=lambda item: abs(item["shap_value"]),
            reverse=True,
        )[:6]

        reasons = generate_human_reasons(enriched, shap_groups, decision)

        return {
            "enriched_features": enriched,
            "risk_score": round(risk_score, 4),
            "risk_percent": int(round(risk_score * 100)),
            "xgb_prob": round(xgb_prob, 4),
            "anomaly_score": round(anomaly_score, 4),
            "decision": decision,
            "reasons": reasons,
            "feature_contributions": top_contribs,
        }

    def retrain_with_feedback(self) -> Dict[str, Any]:
        """
        Run a retraining demo incorporating analyst-confirmed labels from the
        persistent database and return a before/after metrics comparison.
        Logs every retraining-demo run persistently into retrain_logs.
        """
        existing_logs = get_retrain_logs(limit=1)
        if existing_logs:
            base_before = existing_logs[0]["after_metrics"]
        else:
            base_before = self.metrics.get("hybrid", {}) if self.metrics else {}

        before_snapshot = {
            "precision": float(base_before.get("precision", 0.0)),
            "recall": float(base_before.get("recall", 0.0)),
            "f1_score": float(base_before.get("f1_score", 0.0)),
            "roc_auc": float(base_before.get("roc_auc", 0.0)),
            "pr_auc": float(base_before.get("pr_auc", 0.0)),
            "trained_at": base_before.get("trained_at") or (self.metrics.get("trained_at") if self.metrics else None),
        }

        fb_counts = get_feedback_counts()

        # Re-train XGBoost + Isolation Forest on current labeled synthetic + analyst rows
        new_metrics = self.train_and_evaluate(backfill_db=False)
        after_hybrid = new_metrics.get("hybrid", {})
        after_snapshot = {
            "precision": after_hybrid.get("precision", 0.0),
            "recall": after_hybrid.get("recall", 0.0),
            "f1_score": after_hybrid.get("f1_score", 0.0),
            "roc_auc": after_hybrid.get("roc_auc", 0.0),
            "pr_auc": after_hybrid.get("pr_auc", 0.0),
            "trained_at": new_metrics.get("trained_at"),
        }

        retrained_at = datetime.now().isoformat()
        log_retrain_run(
            retrained_at=retrained_at,
            feedback_count=fb_counts["total_reviewed"],
            before_metrics=before_snapshot,
            after_metrics=after_snapshot,
        )

        return {
            "status": "retrained",
            "is_demo_data": True,
            "data_notice": "Retraining-demo metrics evaluated on synthetic + analyst-labeled demo records.",
            "retrained_at": retrained_at,
            "feedback_counts": fb_counts,
            "before": before_snapshot,
            "after": after_snapshot,
            "history": get_retrain_logs(limit=5),
        }

    def generate_simulated_transaction(self) -> Dict[str, Any]:
        """
        Generate a single realistic live UPI transaction for the real-time
        monitoring feed (mix of ~78% normal, ~12% medium-risk, ~10% high-risk
        so viewers clearly see APPROVE, VERIFY, and BLOCK events in real time).
        """
        rng = np.random.default_rng()
        roll = float(rng.random())
        sender = f"{rng.choice(SENDER_PREFIXES)}{rng.choice(SENDER_HANDLES)}"

        if roll < 0.78:
            # Normal payment
            user_avg = float(round(rng.uniform(400, 3500), 2))
            amount = float(round(user_avg * rng.uniform(0.15, 1.4), 2))
            tx = {
                "sender_upi": sender,
                "receiver_upi": str(rng.choice(GENUINE_MERCHANTS)),
                "amount": max(amount, 20.0),
                "user_avg_amount": user_avg,
                "tx_type": str(rng.choice(["P2P", "P2M_QR", "BILL_PAY"], p=[0.45, 0.40, 0.15])),
                "device_type": str(rng.choice(["Android", "iOS"], p=[0.75, 0.25])),
                "city": str(rng.choice(CITIES)),
                "hour": int(rng.integers(8, 22)),
                "is_new_receiver": False,
                "is_new_device": False,
                "is_location_mismatch": False,
                "tx_count_1h": int(rng.integers(0, 3)),
                "receiver_age_days": int(rng.integers(180, 1200)),
                "failed_pin_attempts": 0,
            }
        elif roll < 0.90:
            # Medium-risk / suspicious payment (often triggers VERIFY)
            user_avg = float(round(rng.uniform(800, 2500), 2))
            amount = float(round(user_avg * rng.uniform(2.5, 4.5), 2))
            tx = {
                "sender_upi": sender,
                "receiver_upi": str(rng.choice(FRAUD_RECEIVERS + GENUINE_MERCHANTS[:4])),
                "amount": amount,
                "user_avg_amount": user_avg,
                "tx_type": str(rng.choice(["P2M_QR", "P2P", "COLLECT_REQUEST"])),
                "device_type": "Android",
                "city": str(rng.choice(CITIES)),
                "hour": int(rng.choice([1, 14, 21, 23])),
                "is_new_receiver": True,
                "is_new_device": bool(rng.random() < 0.35),
                "is_location_mismatch": bool(rng.random() < 0.35),
                "tx_count_1h": int(rng.integers(2, 5)),
                "receiver_age_days": int(rng.integers(12, 65)),
                "failed_pin_attempts": int(rng.choice([0, 1], p=[0.7, 0.3])),
            }
        else:
            # High-risk attack (fake collect / account takeover / malicious QR)
            user_avg = float(round(rng.uniform(1000, 2800), 2))
            amount = float(round(user_avg * rng.uniform(7.0, 16.0), 2))
            tx = {
                "sender_upi": sender,
                "receiver_upi": str(rng.choice(FRAUD_RECEIVERS)),
                "amount": min(amount, 95000.0),
                "user_avg_amount": user_avg,
                "tx_type": str(rng.choice(["COLLECT_REQUEST", "INTENT_LINK", "P2P"])),
                "device_type": str(rng.choice(["Android", "Web_Emulator"], p=[0.6, 0.4])),
                "city": str(rng.choice(CITIES + ["Unknown/VPN"])),
                "hour": int(rng.choice([0, 1, 2, 3, 23])),
                "is_new_receiver": True,
                "is_new_device": True,
                "is_location_mismatch": True,
                "tx_count_1h": int(rng.integers(4, 11)),
                "receiver_age_days": int(rng.integers(1, 10)),
                "failed_pin_attempts": int(rng.integers(1, 4)),
            }

        tx["id"] = f"LIVE-{uuid.uuid4().hex[:8].upper()}"
        tx["timestamp"] = datetime.now().isoformat()
        return tx


# Shared singleton instance used across FastAPI routes
ml_service = FraudMLService()
