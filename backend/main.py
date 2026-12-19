"""
UPI Shield – FastAPI Backend Application (Synthetic Demo Only).

Serves:
1. Real-Time Hybrid ML Fraud Scoring & Persistent Analytics API
   (/api/predict, /api/transactions, /api/stats, /api/metrics, /api/simulate)
2. Simulated UPI Pay & Mock Directory / Wallet API
   (/api/lookup, /api/directory, /api/wallet, /api/pay, /api/wallet/reset)
3. Protected Analyst Admin Endpoints (HttpOnly Signed Session Auth)
   (/api/admin/login, /api/admin/logout, /api/admin/me, /api/feedback, /api/retrain)
4. Configurable LLM Explanation, Scam Analyzer, Safety Chat & Case Summary API
   (/api/llm/explain, /api/llm/analyze-message, /api/llm/chat, /api/llm/case-summary)
5. Static frontend files from ../frontend (auto-promoted to CDN on Vercel).

IMPORTANT: All data, wallets, and metrics in this app are synthetic demo data.
"""

from contextlib import asynccontextmanager
from datetime import datetime
import json
import logging
import os
from pathlib import Path
import re
from typing import Any, Dict, List, Optional
import uuid

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from backend.bootstrap import ensure_ready
from backend.database import (
    StorageNotConfiguredError,
    compute_dashboard_stats,
    fetch_transactions,
    get_feedback_counts,
    get_retrain_logs,
    get_storage_info,
    get_transaction_by_id,
    get_wallet_state,
    insert_transaction,
    is_storage_configured,
    list_directory_samples,
    lookup_directory_entry,
    record_wallet_payment,
    reset_mock_wallet,
    save_analyst_feedback,
    update_transaction_source,
)
from backend.llm_service import llm_service, mask_upi_id
from backend.ml_pipeline import ml_service
from backend.security import (
    SESSION_TTL_SECONDS,
    check_rate_limit,
    clear_admin_cookie,
    create_admin_token,
    extract_admin_session,
    get_admin_config,
    require_analyst_admin,
    set_admin_cookie,
    verify_admin_credentials,
)

logger = logging.getLogger("upi_shield")

UPI_ID_REGEX = re.compile(r"^[a-zA-Z0-9._-]{2,80}@[a-zA-Z]{2,32}$")
VALID_TX_TYPES = {"P2P", "P2M_QR", "COLLECT_REQUEST", "BILL_PAY", "INTENT_LINK", "QR", "UPI_ID", "PHONE"}
VALID_DEVICES = {"Android", "iOS", "Web_Emulator"}
VALID_LANGS = {"en", "hi", "kn"}
DEMO_DATA_NOTICE = "Synthetic demo data only — simulated risk scores and amounts, not real-world UPI traffic or real money."


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure ML model & persistent database schema/demo seed are ready on startup."""
    ensure_ready(force=False)
    yield


app = FastAPI(
    title="UPI Shield – AI-Based Real-Time UPI Fraud Detection API (Demo)",
    description="Real-time synthetic UPI fraud scoring (XGBoost + Isolation Forest) with persistent Postgres storage and LLM explanation layer.",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS: allow configured origins + local dev origins with credentials for admin cookies
_env_origins = [
    o.strip() for o in (os.getenv("ALLOWED_ORIGINS") or "").split(",") if o.strip()
]
_default_origins = [
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
]
_vercel_url = (os.getenv("VERCEL_URL") or "").strip()
if _vercel_url:
    _default_origins.append(f"https://{_vercel_url}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(_default_origins + _env_origins)),
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


# ---------------------------------------------------------------------------
# Safe Global Error Handlers & Cold-Start Initialization Guard
# ---------------------------------------------------------------------------

@app.exception_handler(StorageNotConfiguredError)
async def storage_not_configured_handler(_request: Request, exc: StorageNotConfiguredError):
    return JSONResponse(
        status_code=503,
        content={
            "detail": str(exc),
            "code": "STORAGE_NOT_CONFIGURED",
        },
    )


@app.exception_handler(Exception)
async def safe_unhandled_exception_handler(_request: Request, exc: Exception):
    error_id = uuid.uuid4().hex[:8]
    logger.exception("Unhandled server error [%s]: %s", error_id, type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An unexpected server error occurred. Please try again.",
            "error_id": error_id,
        },
    )


@app.middleware("http")
async def ensure_ml_initialized(request: Request, call_next):
    """Guarantee ML artifacts & DB schema are initialized on serverless cold starts."""
    path = request.url.path
    if path.startswith("/api/") and path != "/api/health":
        if not ml_service.is_ready():
            ensure_ready(force=False)
    return await call_next(request)


# ---------------------------------------------------------------------------
# Validated Pydantic Request Schemas
# ---------------------------------------------------------------------------

class AdminLoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class TransactionRequest(BaseModel):
    sender_upi: str = Field(default="aarav.sharma@okhdfcbank", min_length=4, max_length=120)
    receiver_upi: str = Field(..., min_length=4, max_length=120)
    amount: float = Field(..., gt=0, le=500000)
    user_avg_amount: float = Field(default=1500.0, gt=0, le=500000)
    tx_type: str = Field(default="P2P")
    device_type: str = Field(default="Android")
    city: str = Field(default="Bengaluru", min_length=2, max_length=64)
    hour: int = Field(default=14, ge=0, le=23)
    is_new_receiver: bool = False
    is_new_device: bool = False
    is_location_mismatch: bool = False
    tx_count_1h: int = Field(default=1, ge=0, le=50)
    receiver_age_days: Optional[float] = Field(default=None, ge=0, le=5000)
    failed_pin_attempts: int = Field(default=0, ge=0, le=10)
    save_to_db: bool = True

    @field_validator("sender_upi", "receiver_upi")
    @classmethod
    def validate_upi_format(cls, v: str) -> str:
        clean = v.strip()
        if not UPI_ID_REGEX.match(clean):
            raise ValueError("Invalid UPI ID format (expected name@bank).")
        return clean

    @field_validator("tx_type")
    @classmethod
    def validate_tx_type(cls, v: str) -> str:
        up = v.strip().upper()
        if up not in VALID_TX_TYPES:
            raise ValueError(f"Unsupported transaction type. Must be one of: {', '.join(sorted(VALID_TX_TYPES))}.")
        return up

    @field_validator("device_type")
    @classmethod
    def validate_device_type(cls, v: str) -> str:
        clean = v.strip()
        if clean not in VALID_DEVICES:
            raise ValueError(f"Unsupported device type. Must be one of: {', '.join(sorted(VALID_DEVICES))}.")
        return clean


class FeedbackRequest(BaseModel):
    transaction_id: str = Field(..., min_length=3, max_length=64)
    label: str = Field(..., description="'fraud' or 'genuine'")
    analyst_note: Optional[str] = Field(default=None, max_length=500)


class ExplainRequest(BaseModel):
    decision: str = Field(..., pattern="^(APPROVE|VERIFY|BLOCK)$")
    risk_score: float = Field(..., ge=0.0, le=1.0)
    reasons: List[str] = Field(default_factory=list, max_length=8)
    amount: float = Field(..., gt=0, le=500000)
    tx_type: str = Field(default="P2P", max_length=32)
    receiver_upi: str = Field(default="user@upi", max_length=120)
    hour: int = Field(default=12, ge=0, le=23)
    language: str = Field(default="en")

    @field_validator("language")
    @classmethod
    def validate_lang(cls, v: str) -> str:
        code = v.strip().lower()[:2]
        return code if code in VALID_LANGS else "en"


class AnalyzeMessageRequest(BaseModel):
    message: str = Field(..., min_length=5, max_length=3000)
    language: str = Field(default="en")

    @field_validator("language")
    @classmethod
    def validate_lang(cls, v: str) -> str:
        code = v.strip().lower()[:2]
        return code if code in VALID_LANGS else "en"


class ChatMessage(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: str = Field(..., min_length=1, max_length=1200)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1200)
    history: List[ChatMessage] = Field(default_factory=list, max_length=20)
    language: str = Field(default="en")

    @field_validator("language")
    @classmethod
    def validate_lang(cls, v: str) -> str:
        code = v.strip().lower()[:2]
        return code if code in VALID_LANGS else "en"


class CaseSummaryRequest(BaseModel):
    transaction_id: str = Field(..., min_length=3, max_length=64)
    language: str = Field(default="en")

    @field_validator("language")
    @classmethod
    def validate_lang(cls, v: str) -> str:
        code = v.strip().lower()[:2]
        return code if code in VALID_LANGS else "en"


class SimulatedPayRequest(BaseModel):
    receiver_upi: str = Field(..., min_length=4, max_length=120)
    receiver_name: str = Field(default="UPI Receiver", max_length=120)
    amount: float = Field(..., gt=0, le=500000)
    note: str = Field(default="", max_length=200)
    txn_type: str = Field(default="UPI_ID", description="QR, UPI_ID, or PHONE")
    device_type: str = Field(default="Android")
    city: str = Field(default="Bengaluru", min_length=2, max_length=64)
    hour: Optional[int] = Field(default=None, ge=0, le=23)
    user_avg_amount: float = Field(default=1500.0, gt=0, le=500000)
    is_new_receiver: Optional[bool] = None
    receiver_age_days: Optional[float] = Field(default=None, ge=0, le=5000)
    is_new_device: bool = False
    is_location_mismatch: bool = False
    tx_count_1h: int = Field(default=1, ge=0, le=50)
    failed_pin_attempts: int = Field(default=0, ge=0, le=10)
    otp_verified: bool = False
    mock_otp_code: Optional[str] = Field(default=None, max_length=6)
    prediction_tx_id: Optional[str] = Field(default=None, max_length=64)

    @field_validator("receiver_upi")
    @classmethod
    def validate_receiver_upi(cls, v: str) -> str:
        clean = v.strip()
        if not UPI_ID_REGEX.match(clean):
            raise ValueError("Invalid Receiver UPI ID format (expected name@bank).")
        return clean

    @field_validator("device_type")
    @classmethod
    def validate_device_type(cls, v: str) -> str:
        clean = v.strip()
        if clean not in VALID_DEVICES:
            raise ValueError("Unsupported device type.")
        return clean


# ---------------------------------------------------------------------------
# Health & Admin Authentication Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    """Health & configuration readiness probe."""
    storage = get_storage_info()
    admin_cfg = get_admin_config()
    return {
        "status": "ok" if (ml_service.is_ready() and storage["configured"]) else "degraded",
        "is_demo_data": True,
        "data_notice": DEMO_DATA_NOTICE,
        "model_ready": ml_service.is_ready(),
        "storage": storage,
        "admin_auth_configured": admin_cfg["configured"],
        "llm": llm_service.get_status(),
        "timestamp": datetime.now().isoformat(),
    }


@app.get("/api/admin/me")
def get_admin_status(request: Request) -> Dict[str, Any]:
    """Check whether the caller has an active signed analyst admin session."""
    cfg = get_admin_config()
    session = extract_admin_session(request)
    return {
        "authenticated": bool(session),
        "username": session.get("sub") if session else None,
        "auth_configured": cfg["configured"],
    }


@app.post("/api/admin/login")
def admin_login(payload: AdminLoginRequest, request: Request, response: Response) -> Dict[str, Any]:
    """Verify env-configured analyst admin credentials and issue HttpOnly signed cookie."""
    check_rate_limit(request, bucket="admin_login", max_requests=10, window_seconds=300)
    if not verify_admin_credentials(payload.username, payload.password):
        raise HTTPException(status_code=401, detail="Invalid analyst username or password.")

    token = create_admin_token(payload.username.strip())
    set_admin_cookie(response, token)
    return {
        "authenticated": True,
        "username": payload.username.strip(),
        "token": token,
        "expires_in": SESSION_TTL_SECONDS,
    }


@app.post("/api/admin/logout")
def admin_logout(response: Response) -> Dict[str, Any]:
    """Clear the analyst admin session cookie."""
    clear_admin_cookie(response)
    return {"authenticated": False}


# ---------------------------------------------------------------------------
# Core Synthetic ML Fraud Scoring & Analytics Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/predict")
def predict_transaction(payload: TransactionRequest, request: Request) -> Dict[str, Any]:
    """
    Score a synthetic UPI transaction using the hybrid ML ensemble (XGBoost + Isolation Forest).
    Shared by both the Live Checker and the Pay page before payment processing.
    """
    check_rate_limit(request, bucket="predict", max_requests=30, window_seconds=60)
    if not ml_service.is_ready():
        raise HTTPException(status_code=503, detail="ML model is still initializing.")

    result = ml_service.predict_transaction(payload.model_dump())
    tx_id = f"CHK-{uuid.uuid4().hex[:8].upper()}"
    timestamp = datetime.now().isoformat()

    logger.info(
        "Predict %s -> %s | amt=%.2f | decision=%s | risk=%.3f",
        tx_id,
        mask_upi_id(payload.receiver_upi),
        payload.amount,
        result["decision"],
        result["risk_score"],
    )

    if payload.save_to_db:
        ef = result["enriched_features"]
        insert_transaction(
            {
                "id": tx_id,
                "timestamp": timestamp,
                "sender_upi": payload.sender_upi,
                "receiver_upi": payload.receiver_upi,
                "amount": ef["amount"],
                "user_avg_amount": ef["user_avg_amount"],
                "amount_ratio": ef["amount_ratio"],
                "tx_type": ef["tx_type"],
                "device_type": ef["device_type"],
                "city": ef["city"],
                "hour": ef["hour"],
                "is_night": ef["is_night"],
                "is_new_receiver": ef["is_new_receiver"],
                "is_new_device": ef["is_new_device"],
                "is_location_mismatch": ef["is_location_mismatch"],
                "tx_count_1h": ef["tx_count_1h"],
                "receiver_age_days": ef["receiver_age_days"],
                "failed_pin_attempts": ef["failed_pin_attempts"],
                "is_fraud": None,
                "risk_score": result["risk_score"],
                "xgb_prob": result["xgb_prob"],
                "anomaly_score": result["anomaly_score"],
                "decision": result["decision"],
                "reasons_json": json.dumps(result["reasons"]),
                "source": "live_checker",
                "analyst_label": None,
                "analyst_note": None,
                "reviewed_at": None,
            }
        )

    return {
        "is_demo_data": True,
        "data_notice": DEMO_DATA_NOTICE,
        "transaction_id": tx_id,
        "timestamp": timestamp,
        "risk_score": result["risk_score"],
        "risk_percent": result["risk_percent"],
        "xgb_prob": result["xgb_prob"],
        "anomaly_score": result["anomaly_score"],
        "decision": result["decision"],
        "reasons": result["reasons"],
        "feature_contributions": result["feature_contributions"],
        "amount_ratio": result["enriched_features"]["amount_ratio"],
    }


@app.get("/api/transactions")
def list_transactions(
    decision: Optional[str] = Query(default=None, max_length=16),
    tx_type: Optional[str] = Query(default=None, max_length=24),
    flagged_only: bool = Query(default=False),
    source: Optional[str] = Query(default=None, max_length=24),
    search: Optional[str] = Query(default=None, max_length=80),
    review_status: Optional[str] = Query(default=None, max_length=16),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> Dict[str, Any]:
    """Retrieve synthetic transaction history with filters for Dashboard & Analyst Panel."""
    return fetch_transactions(
        decision=decision,
        tx_type=tx_type,
        flagged_only=flagged_only,
        source=source,
        search=search,
        review_status=review_status,
        limit=limit,
        offset=offset,
    )


@app.get("/api/stats")
def get_stats() -> Dict[str, Any]:
    """Return aggregated synthetic demo KPIs, block rates, and chart series."""
    return compute_dashboard_stats()


@app.get("/api/metrics")
def get_metrics() -> Dict[str, Any]:
    """Return synthetic benchmark model evaluation metrics and retraining-demo logs."""
    if not ml_service.metrics:
        raise HTTPException(status_code=503, detail="Model metrics are not available yet.")
    fb = get_feedback_counts() if is_storage_configured() else {"total_reviewed": 0, "confirmed_fraud": 0, "confirmed_genuine": 0}
    logs = get_retrain_logs(limit=10) if is_storage_configured() else []
    return {
        **ml_service.metrics,
        "is_demo_data": True,
        "data_notice": "Evaluation metrics computed on synthetic demo test data, not real banking fraud performance.",
        "feedback_counts": fb,
        "retrain_history": logs,
    }


@app.post("/api/feedback")
def submit_feedback(
    payload: FeedbackRequest,
    request: Request,
    _admin: Dict[str, Any] = Depends(require_analyst_admin),
) -> Dict[str, Any]:
    """Protected analyst write action: mark a transaction as Fraud or Genuine."""
    check_rate_limit(request, bucket="analyst_write", max_requests=25, window_seconds=60)
    label_norm = payload.label.strip().lower()
    if label_norm in ("fraud", "confirmed_fraud", "1"):
        label_int = 1
    elif label_norm in ("genuine", "confirmed_genuine", "safe", "0"):
        label_int = 0
    else:
        raise HTTPException(status_code=400, detail="label must be 'fraud' or 'genuine'.")

    updated = save_analyst_feedback(
        tx_id=payload.transaction_id,
        label=label_int,
        analyst_note=payload.analyst_note,
        reviewed_at=datetime.now().isoformat(),
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    return {
        "status": "saved",
        "is_demo_data": True,
        "transaction": updated,
        "feedback_counts": get_feedback_counts(),
    }


@app.post("/api/retrain")
def retrain_model(
    request: Request,
    _admin: Dict[str, Any] = Depends(require_analyst_admin),
) -> Dict[str, Any]:
    """Protected analyst write action: run retraining demo with analyst feedback labels."""
    check_rate_limit(request, bucket="analyst_retrain", max_requests=6, window_seconds=60)
    return ml_service.retrain_with_feedback()


@app.get("/api/simulate")
def simulate_live_transaction(
    request: Request,
    save: bool = Query(default=True),
) -> Dict[str, Any]:
    """
    Generate and score one synthetic UPI transaction for the dashboard's ~4s live feed.
    Rate-limited per IP and persisted to the shared transaction store when save=true.
    """
    check_rate_limit(request, bucket="simulate", max_requests=30, window_seconds=60)
    if not ml_service.is_ready():
        raise HTTPException(status_code=503, detail="ML model is still initializing.")

    sim_tx = ml_service.generate_simulated_transaction()
    pred = ml_service.predict_transaction(sim_tx)
    ef = pred["enriched_features"]

    record = {
        "id": sim_tx["id"],
        "timestamp": sim_tx["timestamp"],
        "sender_upi": sim_tx["sender_upi"],
        "receiver_upi": sim_tx["receiver_upi"],
        "amount": ef["amount"],
        "user_avg_amount": ef["user_avg_amount"],
        "amount_ratio": ef["amount_ratio"],
        "tx_type": ef["tx_type"],
        "device_type": ef["device_type"],
        "city": ef["city"],
        "hour": ef["hour"],
        "is_night": ef["is_night"],
        "is_new_receiver": ef["is_new_receiver"],
        "is_new_device": ef["is_new_device"],
        "is_location_mismatch": ef["is_location_mismatch"],
        "tx_count_1h": ef["tx_count_1h"],
        "receiver_age_days": ef["receiver_age_days"],
        "failed_pin_attempts": ef["failed_pin_attempts"],
        "is_fraud": None,
        "risk_score": pred["risk_score"],
        "xgb_prob": pred["xgb_prob"],
        "anomaly_score": pred["anomaly_score"],
        "decision": pred["decision"],
        "reasons_json": json.dumps(pred["reasons"]),
        "source": "simulated",
        "analyst_label": None,
        "analyst_note": None,
        "reviewed_at": None,
    }
    if save:
        insert_transaction(record)

    return {
        **{k: v for k, v in record.items() if k != "reasons_json"},
        "is_demo_data": True,
        "risk_percent": pred["risk_percent"],
        "reasons": pred["reasons"],
    }


# ---------------------------------------------------------------------------
# LLM Integration Endpoints (Explanation, Scam Analyzer, Safety Chat, Case Summary)
# ---------------------------------------------------------------------------

@app.post("/api/llm/explain")
async def llm_explain_decision(payload: ExplainRequest, request: Request) -> Dict[str, Any]:
    check_rate_limit(request, bucket="llm", max_requests=25, window_seconds=60)
    return await llm_service.explain_decision(
        decision=payload.decision,
        risk_score=payload.risk_score,
        reasons=payload.reasons,
        amount=payload.amount,
        tx_type=payload.tx_type,
        receiver_upi=payload.receiver_upi,
        hour=payload.hour,
        language=payload.language,
    )


@app.post("/api/llm/analyze-message")
async def llm_analyze_message(payload: AnalyzeMessageRequest, request: Request) -> Dict[str, Any]:
    check_rate_limit(request, bucket="llm", max_requests=20, window_seconds=60)
    return await llm_service.analyze_scam_message(
        message=payload.message,
        language=payload.language,
    )


@app.post("/api/llm/chat")
async def llm_chat(payload: ChatRequest, request: Request) -> Dict[str, Any]:
    check_rate_limit(request, bucket="llm", max_requests=25, window_seconds=60)
    history_dicts = [m.model_dump() for m in payload.history]
    return await llm_service.chat_safety_assistant(
        message=payload.message,
        history=history_dicts,
        language=payload.language,
    )


@app.post("/api/llm/case-summary")
async def llm_case_summary(payload: CaseSummaryRequest, request: Request) -> Dict[str, Any]:
    check_rate_limit(request, bucket="llm", max_requests=20, window_seconds=60)
    tx = get_transaction_by_id(payload.transaction_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    return await llm_service.generate_case_summary(tx=tx, language=payload.language)


# ---------------------------------------------------------------------------
# Simulated UPI Pay: Mock Directory Lookup & Mock Wallet Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/lookup")
def lookup_upi_receiver(
    query: Optional[str] = Query(default=None, max_length=120),
    phone: Optional[str] = Query(default=None, max_length=20),
    upi_id: Optional[str] = Query(default=None, max_length=120),
    type: str = Query(default="auto", max_length=12),
) -> Dict[str, Any]:
    """Look up a synthetic receiver in the 30-user mock directory."""
    raw_query = (query or phone or upi_id or "").strip()
    lookup_type = type.strip().lower()
    if phone and not query:
        lookup_type = "phone"
    elif upi_id and not query:
        lookup_type = "upi"

    if not raw_query:
        raise HTTPException(status_code=400, detail="Provide a UPI ID or 10-digit mobile number.")

    if lookup_type == "phone" or (lookup_type == "auto" and raw_query.replace(" ", "").replace("-", "").replace("+91", "").isdigit()):
        digits = "".join(ch for ch in raw_query if ch.isdigit())
        if len(digits) == 12 and digits.startswith("91"):
            digits = digits[2:]
        if len(digits) != 10:
            return {
                "found": False,
                "valid_format": False,
                "lookup_type": "phone",
                "message": "Please enter a valid 10-digit mobile number.",
            }
        entry = lookup_directory_entry(digits, lookup_type="phone")
        if not entry:
            logger.info("Lookup phone ******%s -> Not registered on UPI", digits[-4:])
            return {
                "found": False,
                "valid_format": True,
                "lookup_type": "phone",
                "message": "Not registered on UPI",
            }
        logger.info("Lookup phone ******%s -> %s", digits[-4:], mask_upi_id(entry["upi_id"]))
        return {
            "found": True,
            "valid_format": True,
            "lookup_type": "phone",
            "user": {
                "name": entry["name"],
                "phone": entry["phone"],
                "upi_id": entry["upi_id"],
                "account_age_days": entry["account_age_days"],
                "is_known_contact": bool(entry["is_known_contact"]),
                "category": entry["category"],
                "city": entry["city"],
            },
        }

    if not UPI_ID_REGEX.match(raw_query):
        return {
            "found": False,
            "valid_format": False,
            "lookup_type": "upi",
            "message": "Invalid UPI ID format. Expected format: name@bank (e.g., priya.nair@okhdfcbank).",
        }

    entry = lookup_directory_entry(raw_query, lookup_type="upi")
    logger.info("Lookup UPI %s -> found=%s", mask_upi_id(raw_query), bool(entry))
    if entry:
        return {
            "found": True,
            "valid_format": True,
            "lookup_type": "upi",
            "user": {
                "name": entry["name"],
                "phone": entry["phone"],
                "upi_id": entry["upi_id"],
                "account_age_days": entry["account_age_days"],
                "is_known_contact": bool(entry["is_known_contact"]),
                "category": entry["category"],
                "city": entry["city"],
            },
        }

    return {
        "found": False,
        "valid_format": True,
        "lookup_type": "upi",
        "message": "Valid UPI format (not in mock directory — treated as a brand-new receiver).",
        "user": {
            "name": raw_query.split("@")[0].replace(".", " ").title(),
            "phone": None,
            "upi_id": raw_query,
            "account_age_days": 5,
            "is_known_contact": False,
            "category": "unverified",
            "city": "Unknown/VPN",
        },
    }


@app.get("/api/directory")
def get_mock_directory() -> Dict[str, Any]:
    users = list_directory_samples(limit=30)
    return {"is_demo_data": True, "count": len(users), "users": users}


@app.get("/api/wallet")
def get_mock_wallet() -> Dict[str, Any]:
    return get_wallet_state()


@app.post("/api/wallet/reset")
def reset_wallet_demo(request: Request) -> Dict[str, Any]:
    check_rate_limit(request, bucket="wallet_reset", max_requests=10, window_seconds=60)
    return reset_mock_wallet()


@app.post("/api/pay")
def process_simulated_payment(payload: SimulatedPayRequest, request: Request) -> Dict[str, Any]:
    """
    Execute a SIMULATED UPI payment after ML fraud scoring.
    Shares the exact same ML scoring model and transaction store as Live Checker,
    Dashboard, and Fraud Analyst Panel.
    """
    check_rate_limit(request, bucket="pay", max_requests=30, window_seconds=60)
    if not ml_service.is_ready():
        raise HTTPException(status_code=503, detail="ML model is still initializing.")

    dir_entry = lookup_directory_entry(payload.receiver_upi, lookup_type="upi")
    is_new_receiver = (
        payload.is_new_receiver
        if payload.is_new_receiver is not None
        else (not bool(dir_entry["is_known_contact"]) if dir_entry else True)
    )
    receiver_age_days = (
        payload.receiver_age_days
        if payload.receiver_age_days is not None
        else (float(dir_entry["account_age_days"]) if dir_entry else 5.0)
    )
    receiver_name = (
        payload.receiver_name
        if payload.receiver_name and payload.receiver_name != "UPI Receiver"
        else (dir_entry["name"] if dir_entry else payload.receiver_upi.split("@")[0].title())
    )

    hour = payload.hour if payload.hour is not None else datetime.now().hour
    pay_method = payload.txn_type.upper()
    if pay_method not in ("QR", "UPI_ID", "PHONE"):
        pay_method = "UPI_ID"

    pred_input = {
        "amount": payload.amount,
        "user_avg_amount": payload.user_avg_amount,
        "tx_type": pay_method,
        "device_type": payload.device_type,
        "city": payload.city,
        "hour": hour,
        "is_new_receiver": is_new_receiver,
        "is_new_device": payload.is_new_device,
        "is_location_mismatch": payload.is_location_mismatch,
        "tx_count_1h": payload.tx_count_1h,
        "receiver_age_days": receiver_age_days,
        "failed_pin_attempts": payload.failed_pin_attempts,
    }
    pred = ml_service.predict_transaction(pred_input)
    decision = pred["decision"]
    timestamp = datetime.now().isoformat()
    tx_ref = f"UPI{datetime.now().strftime('%Y%m%d')}{uuid.uuid4().hex[:6].upper()}"

    logger.info(
        "Simulated pay %s -> %s | amt=%.2f | method=%s | decision=%s | risk=%.3f",
        tx_ref,
        mask_upi_id(payload.receiver_upi),
        payload.amount,
        pay_method,
        decision,
        pred["risk_score"],
    )

    # Reuse the shared transaction record if POST /api/predict already created it
    analyst_tx_id = payload.prediction_tx_id or f"PAY-{uuid.uuid4().hex[:8].upper()}"
    if get_transaction_by_id(analyst_tx_id):
        update_transaction_source(analyst_tx_id, source="simulated_pay", analyst_note=payload.note or None)
    else:
        ef = pred["enriched_features"]
        insert_transaction(
            {
                "id": analyst_tx_id,
                "timestamp": timestamp,
                "sender_upi": "aarav.sharma@okhdfcbank",
                "receiver_upi": payload.receiver_upi,
                "amount": ef["amount"],
                "user_avg_amount": ef["user_avg_amount"],
                "amount_ratio": ef["amount_ratio"],
                "tx_type": ef["tx_type"],
                "device_type": ef["device_type"],
                "city": ef["city"],
                "hour": ef["hour"],
                "is_night": ef["is_night"],
                "is_new_receiver": ef["is_new_receiver"],
                "is_new_device": ef["is_new_device"],
                "is_location_mismatch": ef["is_location_mismatch"],
                "tx_count_1h": ef["tx_count_1h"],
                "receiver_age_days": ef["receiver_age_days"],
                "failed_pin_attempts": ef["failed_pin_attempts"],
                "is_fraud": None,
                "risk_score": pred["risk_score"],
                "xgb_prob": pred["xgb_prob"],
                "anomaly_score": pred["anomaly_score"],
                "decision": decision,
                "reasons_json": json.dumps(pred["reasons"]),
                "source": "simulated_pay",
                "analyst_label": None,
                "analyst_note": payload.note or None,
                "reviewed_at": None,
            }
        )

    if decision == "BLOCK":
        record_wallet_payment(
            tx_ref=tx_ref,
            timestamp=timestamp,
            receiver_upi=payload.receiver_upi,
            receiver_name=receiver_name,
            amount=payload.amount,
            note=payload.note,
            pay_method=pay_method,
            risk_score=pred["risk_score"],
            decision="BLOCK",
            status="BLOCKED",
            reasons=pred["reasons"],
            deduct_balance=False,
        )
        return {
            "status": "blocked",
            "is_demo_data": True,
            "tx_ref": tx_ref,
            "analyst_case_id": analyst_tx_id,
            "decision": "BLOCK",
            "risk_score": pred["risk_score"],
            "risk_percent": pred["risk_percent"],
            "reasons": pred["reasons"],
            "message": "High fraud risk detected — simulated payment blocked before moving funds and logged to the Fraud Analyst Panel.",
            "wallet": get_wallet_state(),
        }

    if decision == "VERIFY" and not payload.otp_verified:
        return {
            "status": "verify_required",
            "is_demo_data": True,
            "demo_otp": "123456",
            "analyst_case_id": analyst_tx_id,
            "decision": "VERIFY",
            "risk_score": pred["risk_score"],
            "risk_percent": pred["risk_percent"],
            "reasons": pred["reasons"],
            "message": "Medium risk detected — complete mock 6-digit OTP verification (demo OTP: 123456) to proceed.",
            "wallet": get_wallet_state(),
        }

    if decision == "VERIFY" and payload.otp_verified:
        code = (payload.mock_otp_code or "").strip()
        if code and (len(code) != 6 or not code.isdigit()):
            raise HTTPException(
                status_code=400,
                detail="Enter any 6 digits for the simulated demo OTP (e.g., 123456).",
            )

    try:
        record_wallet_payment(
            tx_ref=tx_ref,
            timestamp=timestamp,
            receiver_upi=payload.receiver_upi,
            receiver_name=receiver_name,
            amount=payload.amount,
            note=payload.note,
            pay_method=pay_method,
            risk_score=pred["risk_score"],
            decision=decision,
            status="SUCCESS",
            reasons=pred["reasons"],
            deduct_balance=True,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return {
        "status": "success",
        "is_demo_data": True,
        "tx_ref": tx_ref,
        "analyst_case_id": analyst_tx_id,
        "decision": decision,
        "risk_score": pred["risk_score"],
        "risk_percent": pred["risk_percent"],
        "reasons": pred["reasons"],
        "receiver_name": receiver_name,
        "receiver_upi": payload.receiver_upi,
        "amount": payload.amount,
        "note": payload.note,
        "timestamp": timestamp,
        "message": f"Simulated payment of ₹{payload.amount:,.2f} to {receiver_name} succeeded!",
        "wallet": get_wallet_state(),
    }


# ---------------------------------------------------------------------------
# Static Frontend Serving (mounted LAST so /api/* routes always take priority)
# On Vercel, FastAPI StaticFiles mounts are automatically promoted to the CDN.
# ---------------------------------------------------------------------------

FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
