"""
Security helpers for UPI Shield:
1. Stateless HMAC-SHA256 signed Admin Session Authentication (HttpOnly cookie +
   optional Bearer token) for protecting analyst-only write actions across
   Vercel serverless instances — zero secrets ever exposed to frontend code.
2. Sliding-window Rate Limiter backed by PostgreSQL (when configured) or local
   memory for write, simulation, auth, and LLM endpoints.
"""

import base64
from collections import defaultdict, deque
import hashlib
import hmac
import json
import os
import time
from typing import Any, Deque, Dict, Optional

from dotenv import load_dotenv
from fastapi import HTTPException, Request, Response

from backend.database import IS_VERCEL, increment_rate_limit, is_storage_configured

load_dotenv()

ADMIN_COOKIE_NAME = "upi_shield_admin_session"
SESSION_TTL_SECONDS = int(os.getenv("ADMIN_SESSION_TTL_SECONDS", "28800"))  # 8 hours

# In-memory fallback rate limiter (used only when persistent DB is unavailable)
_MEM_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)


def get_client_ip(request: Request) -> str:
    """Extract client IP safely behind Vercel proxy headers."""
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        return xff.split(",")[0].strip()[:64]
    if request.client and request.client.host:
        return request.client.host[:64]
    return "unknown"


def check_rate_limit(
    request: Request,
    bucket: str,
    max_requests: int,
    window_seconds: int = 60,
) -> None:
    """
    Enforce basic per-IP rate limiting on write/simulation/auth endpoints.
    Uses PostgreSQL rate_limits table when configured so limits persist across
    Vercel serverless instances.
    """
    ip = get_client_ip(request)
    ip_hash = hashlib.sha256(ip.encode("utf-8")).hexdigest()[:16]
    key = f"{bucket}:{ip_hash}"

    if is_storage_configured():
        try:
            hits, retry_after = increment_rate_limit(key, window_seconds)
            if hits > max_requests:
                raise HTTPException(
                    status_code=429,
                    detail=f"Too many requests. Please wait {retry_after}s and try again.",
                    headers={"Retry-After": str(retry_after)},
                )
            return
        except HTTPException:
            raise
        except Exception:
            # Fall through to in-memory window if DB hit fails transiently
            pass

    now = time.time()
    q = _MEM_BUCKETS[key]
    cutoff = now - window_seconds
    while q and q[0] < cutoff:
        q.popleft()
    if len(q) >= max_requests:
        retry_after = max(1, int(window_seconds - (now - q[0])))
        raise HTTPException(
            status_code=429,
            detail=f"Too many requests. Please wait {retry_after}s and try again.",
            headers={"Retry-After": str(retry_after)},
        )
    q.append(now)


# ---------------------------------------------------------------------------
# Analyst Admin Session Auth (Env-Driven, Stateless HMAC-SHA256)
# ---------------------------------------------------------------------------

def get_admin_config() -> Dict[str, Any]:
    username = (os.getenv("ADMIN_USERNAME") or "analyst").strip()
    password = (os.getenv("ADMIN_PASSWORD") or "").strip()
    secret = (os.getenv("ADMIN_SESSION_SECRET") or "").strip()
    # Require explicit ADMIN_PASSWORD (and ADMIN_SESSION_SECRET in production)
    configured = bool(password) and (bool(secret) or not IS_VERCEL)
    signing_key = secret or hashlib.sha256(f"local-dev:{password}".encode("utf-8")).hexdigest()
    return {
        "username": username,
        "password": password,
        "signing_key": signing_key,
        "configured": configured,
    }


def _sign_payload(payload_b64: str, signing_key: str) -> str:
    mac = hmac.new(signing_key.encode("utf-8"), payload_b64.encode("utf-8"), hashlib.sha256)
    return base64.urlsafe_b64encode(mac.digest()).decode("ascii").rstrip("=")


def create_admin_token(username: str) -> str:
    cfg = get_admin_config()
    if not cfg["configured"]:
        raise HTTPException(
            status_code=503,
            detail="Analyst admin authentication is not configured. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET in environment variables.",
        )
    payload = {
        "sub": username,
        "role": "analyst_admin",
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    payload_b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = _sign_payload(payload_b64, cfg["signing_key"])
    return f"{payload_b64}.{sig}"


def verify_admin_token(token: Optional[str]) -> Optional[Dict[str, Any]]:
    if not token or "." not in token:
        return None
    cfg = get_admin_config()
    if not cfg["configured"]:
        return None
    try:
        payload_b64, sig = token.split(".", 1)
        expected = _sign_payload(payload_b64, cfg["signing_key"])
        if not hmac.compare_digest(sig, expected):
            return None
        padded = payload_b64 + "=" * (-len(payload_b64) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        if data.get("role") != "analyst_admin":
            return None
        return data
    except Exception:
        return None


def extract_admin_session(request: Request) -> Optional[Dict[str, Any]]:
    """Read signed admin session from HttpOnly cookie or Authorization: Bearer header."""
    cookie_token = request.cookies.get(ADMIN_COOKIE_NAME)
    if cookie_token:
        session = verify_admin_token(cookie_token)
        if session:
            return session

    auth_header = request.headers.get("authorization", "")
    if auth_header.lower().startswith("bearer "):
        bearer_token = auth_header[7:].strip()
        return verify_admin_token(bearer_token)
    return None


def set_admin_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        secure=IS_VERCEL,
        samesite="lax",
        path="/",
    )


def clear_admin_cookie(response: Response) -> None:
    response.delete_cookie(key=ADMIN_COOKIE_NAME, path="/")


def verify_admin_credentials(username: str, password: str) -> bool:
    cfg = get_admin_config()
    if not cfg["configured"]:
        raise HTTPException(
            status_code=503,
            detail="Analyst admin authentication is not configured. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET in environment variables.",
        )
    u_ok = hmac.compare_digest(username.strip(), cfg["username"])
    p_ok = hmac.compare_digest(password, cfg["password"])
    return u_ok and p_ok


def require_analyst_admin(request: Request) -> Dict[str, Any]:
    """FastAPI dependency enforcing admin sign-in for analyst write endpoints."""
    cfg = get_admin_config()
    if not cfg["configured"]:
        raise HTTPException(
            status_code=503,
            detail="Analyst admin authentication is not configured. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET in environment variables.",
        )
    session = extract_admin_session(request)
    if not session:
        raise HTTPException(
            status_code=401,
            detail="Analyst sign-in required for this action.",
        )
    return session
