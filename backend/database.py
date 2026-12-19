"""
Persistent Database Layer for UPI Shield (Demo Synthetic Data Only).

Supports two storage modes:
1. Hosted PostgreSQL (Recommended & REQUIRED on Vercel):
   Activated automatically when DATABASE_URL_POOLED, DATABASE_URL, or POSTGRES_URL
   is set (works with Neon Postgres, Supabase Postgres, or Prisma Postgres).
   Persists all synthetic transactions, simulated wallet state, 30-user mock
   directory, analyst feedback labels, retraining-demo logs, and rate-limit
   windows across serverless invocations.
2. Local SQLite (Local development only):
   Used automatically when running locally without DATABASE_URL.
   On Vercel (VERCEL=1), local SQLite and /tmp database files are intentionally
   disabled so the deployed app never silently loses state across invocations.
"""

from contextlib import contextmanager
from datetime import datetime
import json
import os
from pathlib import Path
import sqlite3
from typing import Any, Dict, Iterator, List, Optional, Sequence, Tuple

from dotenv import load_dotenv

load_dotenv()

try:
    import psycopg
    from psycopg.rows import dict_row
except ImportError:  # pragma: no cover
    psycopg = None  # type: ignore
    dict_row = None  # type: ignore

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
DB_PATH = ARTIFACTS_DIR / "upi_shield.db"
IS_VERCEL = bool(os.getenv("VERCEL"))
WALLET_STARTING_BALANCE = 50000.0


class StorageNotConfiguredError(RuntimeError):
    """Raised on Vercel when persistent PostgreSQL DATABASE_URL is missing."""


def get_postgres_url() -> str:
    """Return configured PostgreSQL connection string (preferring pooled URL)."""
    for var in ("DATABASE_URL_POOLED", "DATABASE_URL", "POSTGRES_URL"):
        val = (os.getenv(var) or "").strip()
        if val:
            return val
    return ""


def using_postgres() -> bool:
    return bool(get_postgres_url())


def is_storage_configured() -> bool:
    """On Vercel, hosted PostgreSQL is mandatory; locally SQLite is allowed."""
    if using_postgres():
        return True
    return not IS_VERCEL


def get_storage_info() -> Dict[str, Any]:
    if using_postgres():
        return {
            "backend": "postgresql",
            "persistent": True,
            "configured": True,
        }
    if IS_VERCEL:
        return {
            "backend": "unconfigured",
            "persistent": False,
            "configured": False,
            "message": "Set DATABASE_URL (Neon / Supabase / Prisma Postgres) in Vercel Environment Variables.",
        }
    return {
        "backend": "sqlite_local",
        "persistent": True,
        "configured": True,
    }


def _adapt_sql(sql: str) -> str:
    """Translate SQLite '?' placeholders to PostgreSQL '%s' placeholders."""
    if using_postgres():
        return sql.replace("?", "%s")
    return sql


@contextmanager
def db_session() -> Iterator[Tuple[Any, bool]]:
    """
    Yield (connection, is_postgres) and commit on clean exit / rollback on error.
    """
    pg_url = get_postgres_url()
    if pg_url:
        if psycopg is None:
            raise RuntimeError("psycopg package is required for PostgreSQL connections.")
        conn = psycopg.connect(pg_url, row_factory=dict_row, connect_timeout=8)
        try:
            yield conn, True
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
        return

    if IS_VERCEL:
        raise StorageNotConfiguredError(
            "Persistent database is not configured for Vercel deployment. "
            "Set DATABASE_URL (e.g., Neon Postgres or Supabase Postgres) in Vercel Environment Variables."
        )

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    try:
        yield conn, False
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _exec(conn: Any, is_pg: bool, sql: str, params: Sequence[Any] = ()) -> Any:
    q = sql.replace("?", "%s") if is_pg else sql
    return conn.execute(q, params)


def _fetchone_dict(cur: Any, is_pg: bool) -> Optional[Dict[str, Any]]:
    row = cur.fetchone()
    if row is None:
        return None
    return dict(row) if not is_pg else row


def _fetchall_dicts(cur: Any, is_pg: bool) -> List[Dict[str, Any]]:
    rows = cur.fetchall()
    return [dict(r) for r in rows] if not is_pg else list(rows)


# ---------------------------------------------------------------------------
# Mock UPI Directory (30 Synthetic Demo Users/Merchants)
# ---------------------------------------------------------------------------

MOCK_DIRECTORY_USERS = [
    ("Priya Nair", "9876543210", "priya.nair@okhdfcbank", 680, 1, "friend", "Bengaluru"),
    ("Electro Deals Store", "9845123401", "electro.deals@okicici", 22, 0, "merchant", "Mumbai"),
    ("Instant Cashback Claim", "9123456700", "kyc.reward99@ybl", 2, 0, "suspicious", "Unknown/VPN"),
    ("FreshMart Supermarket", "9880112233", "freshmart@okaxis", 920, 1, "merchant", "Bengaluru"),
    ("Rohan Verma", "9811223344", "rohan.verma@oksbi", 540, 1, "friend", "Delhi"),
    ("Ananya Iyer", "9840556677", "ananya.iyer@okicici", 490, 1, "friend", "Chennai"),
    ("Karthik Rao", "9849001122", "karthik.rao@okhdfcbank", 610, 1, "friend", "Hyderabad"),
    ("Sneha Kulkarni", "9822334455", "sneha.kulkarni@ybl", 380, 1, "friend", "Pune"),
    ("Vikram Singh", "9829445566", "vikram.singh@okaxis", 415, 1, "friend", "Jaipur"),
    ("Meera Joshi", "9825667788", "meera.joshi@oksbi", 730, 1, "friend", "Ahmedabad"),
    ("Chai Point Cafe", "9900112244", "chai.point@okhdfcbank", 850, 1, "merchant", "Bengaluru"),
    ("Swiggy Instamart", "9988776655", "swiggy.pay@okicici", 1120, 1, "merchant", "Bengaluru"),
    ("BESCOM Electricity", "9880998877", "bescom.bills@oksbi", 1350, 1, "merchant", "Bengaluru"),
    ("Apollo Pharmacy", "9848223311", "apollo.pharmacy@ybl", 990, 1, "merchant", "Hyderabad"),
    ("Aditya Menon", "9745112299", "aditya.menon@okhdfcbank", 295, 1, "friend", "Bengaluru"),
    ("Kavya Shetty", "9739887766", "kavya.shetty@okicici", 460, 1, "friend", "Bengaluru"),
    ("Siddharth Bose", "9830114422", "siddharth.bose@oksbi", 520, 1, "friend", "Kolkata"),
    ("Pooja Reddy", "9866778899", "pooja.reddy@okaxis", 310, 1, "friend", "Hyderabad"),
    ("Arjun Das", "9831992211", "arjun.das@ybl", 185, 0, "friend", "Kolkata"),
    ("Neha Gupta", "9810773322", "neha.gupta@okhdfcbank", 440, 1, "friend", "Delhi"),
    ("Urban Gadget Hub", "9820661199", "urban.gadgets@okaxis", 26, 0, "merchant", "Mumbai"),
    ("Quick Travels Desk", "9769441188", "quick.travels@ybl", 34, 0, "merchant", "Pune"),
    ("Metro Rail Recharge", "9901223355", "metro.card@okicici", 1040, 1, "merchant", "Bengaluru"),
    ("DMart Retail Pay", "9820118844", "dmart.store@oksbi", 1200, 1, "merchant", "Mumbai"),
    ("Diya Patel", "9879224466", "diya.patel@okhdfcbank", 605, 1, "friend", "Ahmedabad"),
    ("Rahul Sharma", "9910445577", "rahul.sharma@oksbi", 275, 0, "friend", "Lucknow"),
    ("KYC Update Helpdesk", "9001122334", "kyc.update99@ybl", 3, 0, "suspicious", "Delhi"),
    ("UPI Refund Support", "9004455667", "refund.desk24@okaxis", 4, 0, "suspicious", "Delhi"),
    ("Prize Claim Center", "9007788990", "prize.claim77@ibl", 2, 0, "suspicious", "Unknown/VPN"),
    ("Fast Transfer Agent", "9009988776", "fast.transfer77@ibl", 2, 0, "suspicious", "Unknown/VPN"),
]


# ---------------------------------------------------------------------------
# Schema Initialization
# ---------------------------------------------------------------------------

def init_db() -> None:
    """Create all tables and indexes in PostgreSQL or local SQLite."""
    with db_session() as (conn, is_pg):
        pk_serial = "SERIAL PRIMARY KEY" if is_pg else "INTEGER PRIMARY KEY AUTOINCREMENT"
        real_type = "DOUBLE PRECISION" if is_pg else "REAL"

        statements = [
            f"""
            CREATE TABLE IF NOT EXISTS transactions (
                id TEXT PRIMARY KEY,
                timestamp TEXT NOT NULL,
                sender_upi TEXT NOT NULL,
                receiver_upi TEXT NOT NULL,
                amount {real_type} NOT NULL,
                user_avg_amount {real_type},
                amount_ratio {real_type},
                tx_type TEXT NOT NULL,
                device_type TEXT,
                city TEXT,
                hour INTEGER NOT NULL,
                is_night INTEGER NOT NULL,
                is_new_receiver INTEGER NOT NULL,
                is_new_device INTEGER NOT NULL,
                is_location_mismatch INTEGER NOT NULL,
                tx_count_1h INTEGER NOT NULL,
                receiver_age_days {real_type},
                failed_pin_attempts INTEGER NOT NULL,
                is_fraud INTEGER,
                risk_score {real_type},
                xgb_prob {real_type},
                anomaly_score {real_type},
                decision TEXT,
                reasons_json TEXT,
                source TEXT NOT NULL DEFAULT 'synthetic',
                analyst_label INTEGER,
                analyst_note TEXT,
                reviewed_at TEXT
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_tx_timestamp ON transactions(timestamp DESC)",
            "CREATE INDEX IF NOT EXISTS idx_tx_decision ON transactions(decision)",
            "CREATE INDEX IF NOT EXISTS idx_tx_source ON transactions(source)",
            "CREATE INDEX IF NOT EXISTS idx_tx_analyst_label ON transactions(analyst_label)",
            "CREATE INDEX IF NOT EXISTS idx_tx_type ON transactions(tx_type)",
            "CREATE INDEX IF NOT EXISTS idx_tx_hour ON transactions(hour)",
            f"""
            CREATE TABLE IF NOT EXISTS retrain_logs (
                id {pk_serial},
                retrained_at TEXT NOT NULL,
                feedback_count INTEGER NOT NULL,
                before_metrics_json TEXT NOT NULL,
                after_metrics_json TEXT NOT NULL
            )
            """,
            f"""
            CREATE TABLE IF NOT EXISTS upi_directory (
                id {pk_serial},
                name TEXT NOT NULL,
                phone TEXT UNIQUE NOT NULL,
                upi_id TEXT UNIQUE NOT NULL,
                account_age_days INTEGER NOT NULL,
                is_known_contact INTEGER NOT NULL DEFAULT 0,
                category TEXT NOT NULL DEFAULT 'friend',
                city TEXT NOT NULL DEFAULT 'Bengaluru'
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_dir_phone ON upi_directory(phone)",
            "CREATE INDEX IF NOT EXISTS idx_dir_upi ON upi_directory(upi_id)",
            f"""
            CREATE TABLE IF NOT EXISTS mock_wallet (
                account_id TEXT PRIMARY KEY,
                holder_name TEXT NOT NULL,
                upi_id TEXT NOT NULL,
                balance {real_type} NOT NULL,
                starting_balance {real_type} NOT NULL DEFAULT 50000.0,
                updated_at TEXT NOT NULL
            )
            """,
            f"""
            CREATE TABLE IF NOT EXISTS wallet_transactions (
                id {pk_serial},
                tx_ref TEXT UNIQUE NOT NULL,
                timestamp TEXT NOT NULL,
                direction TEXT NOT NULL DEFAULT 'DEBIT',
                receiver_upi TEXT NOT NULL,
                receiver_name TEXT NOT NULL,
                amount {real_type} NOT NULL,
                note TEXT,
                pay_method TEXT NOT NULL,
                risk_score {real_type},
                decision TEXT NOT NULL,
                status TEXT NOT NULL,
                reasons_json TEXT
            )
            """,
            "CREATE INDEX IF NOT EXISTS idx_wallet_tx_ts ON wallet_transactions(timestamp DESC)",
            """
            CREATE TABLE IF NOT EXISTS rate_limits (
                bucket_key TEXT NOT NULL,
                window_start BIGINT NOT NULL,
                hits INTEGER NOT NULL DEFAULT 1,
                PRIMARY KEY (bucket_key, window_start)
            )
            """,
        ]

        for stmt in statements:
            conn.execute(stmt)

    seed_mock_directory_and_wallet()


def seed_mock_directory_and_wallet() -> None:
    """Populate the 30-user mock UPI directory and ₹50,000 simulated wallet if missing."""
    with db_session() as (conn, is_pg):
        cur = _exec(conn, is_pg, "SELECT COUNT(*) AS cnt FROM upi_directory")
        cnt = int(_fetchone_dict(cur, is_pg)["cnt"])
        if cnt < 30:
            insert_sql = (
                """
                INSERT INTO upi_directory
                    (name, phone, upi_id, account_age_days, is_known_contact, category, city)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (phone) DO NOTHING
                """
            )
            q = _adapt_sql(insert_sql)
            if is_pg:
                with conn.cursor() as c:
                    c.executemany(q, MOCK_DIRECTORY_USERS)
            else:
                conn.executemany(q, MOCK_DIRECTORY_USERS)

        cur_w = _exec(
            conn, is_pg, "SELECT account_id FROM mock_wallet WHERE account_id = 'demo_user'"
        )
        if not _fetchone_dict(cur_w, is_pg):
            _exec(
                conn,
                is_pg,
                """
                INSERT INTO mock_wallet
                    (account_id, holder_name, upi_id, balance, starting_balance, updated_at)
                VALUES ('demo_user', 'Aarav Sharma', 'aarav.sharma@okhdfcbank', ?, ?, ?)
                ON CONFLICT (account_id) DO NOTHING
                """,
                (WALLET_STARTING_BALANCE, WALLET_STARTING_BALANCE, datetime.now().isoformat()),
            )


# ---------------------------------------------------------------------------
# Transactions Queries & Bulk Seeding
# ---------------------------------------------------------------------------

TX_COLUMNS = [
    "id", "timestamp", "sender_upi", "receiver_upi", "amount", "user_avg_amount",
    "amount_ratio", "tx_type", "device_type", "city", "hour", "is_night",
    "is_new_receiver", "is_new_device", "is_location_mismatch", "tx_count_1h",
    "receiver_age_days", "failed_pin_attempts", "is_fraud", "risk_score",
    "xgb_prob", "anomaly_score", "decision", "reasons_json", "source",
    "analyst_label", "analyst_note", "reviewed_at",
]


def count_transactions(source: Optional[str] = None) -> int:
    with db_session() as (conn, is_pg):
        if source:
            cur = _exec(
                conn, is_pg, "SELECT COUNT(*) AS cnt FROM transactions WHERE source = ?", (source,)
            )
        else:
            cur = _exec(conn, is_pg, "SELECT COUNT(*) AS cnt FROM transactions")
        row = _fetchone_dict(cur, is_pg)
        return int(row["cnt"]) if row else 0


def bulk_insert_transactions(rows: List[Tuple[Any, ...]], clear_existing: bool = False) -> int:
    """Efficiently insert synthetic transactions into PostgreSQL or SQLite."""
    if not rows:
        return 0
    placeholders = ", ".join(["?"] * len(TX_COLUMNS))
    col_list = ", ".join(TX_COLUMNS)
    sql = f"INSERT INTO transactions ({col_list}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING"
    q = _adapt_sql(sql)

    with db_session() as (conn, is_pg):
        if clear_existing:
            conn.execute("DELETE FROM transactions")
        if is_pg:
            with conn.cursor() as cur:
                # Batch in chunks of 500 for smooth wire transfers
                for i in range(0, len(rows), 500):
                    cur.executemany(q, rows[i : i + 500])
        else:
            conn.executemany(q, rows)
    return len(rows)


def insert_transaction(record: Dict[str, Any]) -> None:
    """Insert or update a single scored transaction in the shared store."""
    values = tuple(record.get(col) for col in TX_COLUMNS)
    placeholders = ", ".join(["?"] * len(TX_COLUMNS))
    col_list = ", ".join(TX_COLUMNS)
    sql = f"""
        INSERT INTO transactions ({col_list}) VALUES ({placeholders})
        ON CONFLICT (id) DO UPDATE SET
            risk_score = EXCLUDED.risk_score,
            xgb_prob = EXCLUDED.xgb_prob,
            anomaly_score = EXCLUDED.anomaly_score,
            decision = EXCLUDED.decision,
            reasons_json = EXCLUDED.reasons_json,
            source = EXCLUDED.source,
            analyst_note = COALESCE(EXCLUDED.analyst_note, transactions.analyst_note)
    """
    with db_session() as (conn, is_pg):
        _exec(conn, is_pg, sql, values)


def update_transaction_source(tx_id: str, source: str, analyst_note: Optional[str] = None) -> None:
    """Update an existing prediction row when Pay finalizes the same transaction."""
    with db_session() as (conn, is_pg):
        _exec(
            conn,
            is_pg,
            "UPDATE transactions SET source = ?, analyst_note = COALESCE(?, analyst_note) WHERE id = ?",
            (source, analyst_note, tx_id),
        )


def bulk_update_predictions(updates: List[Tuple[Any, ...]]) -> None:
    """Update synthetic rows with (risk_score, xgb_prob, anomaly_score, decision, reasons_json, id)."""
    if not updates:
        return
    sql = """
        UPDATE transactions
        SET risk_score = ?, xgb_prob = ?, anomaly_score = ?, decision = ?, reasons_json = ?
        WHERE id = ?
    """
    q = _adapt_sql(sql)
    with db_session() as (conn, is_pg):
        if is_pg:
            with conn.cursor() as cur:
                for i in range(0, len(updates), 500):
                    cur.executemany(q, updates[i : i + 500])
        else:
            conn.executemany(q, updates)


def fetch_training_rows() -> List[Dict[str, Any]]:
    """Fetch labeled synthetic + analyst-reviewed rows for ML training/retraining."""
    with db_session() as (conn, is_pg):
        cur = _exec(
            conn,
            is_pg,
            """
            SELECT
                id, amount, user_avg_amount, amount_ratio, tx_type, device_type,
                city, hour, is_night, is_new_receiver, is_new_device,
                is_location_mismatch, tx_count_1h, receiver_age_days,
                failed_pin_attempts, is_fraud, analyst_label, source
            FROM transactions
            WHERE is_fraud IS NOT NULL OR analyst_label IS NOT NULL
            """,
        )
        return _fetchall_dicts(cur, is_pg)


def fetch_synthetic_feature_rows(feature_cols: List[str]) -> List[Dict[str, Any]]:
    cols = ", ".join(["id"] + feature_cols)
    with db_session() as (conn, is_pg):
        cur = _exec(
            conn,
            is_pg,
            f"SELECT {cols} FROM transactions WHERE source = 'synthetic'",
        )
        return _fetchall_dicts(cur, is_pg)


def _format_tx_row(row: Dict[str, Any]) -> Dict[str, Any]:
    d = dict(row)
    reasons_raw = d.pop("reasons_json", None)
    try:
        d["reasons"] = json.loads(reasons_raw) if reasons_raw else []
    except Exception:
        d["reasons"] = []
    d["is_demo_data"] = True
    return d


def fetch_transactions(
    decision: Optional[str] = None,
    tx_type: Optional[str] = None,
    flagged_only: bool = False,
    source: Optional[str] = None,
    search: Optional[str] = None,
    review_status: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    where_clauses: List[str] = []
    params: List[Any] = []

    if decision and decision.upper() != "ALL":
        where_clauses.append("decision = ?")
        params.append(decision.upper())
    if tx_type and tx_type.upper() != "ALL":
        where_clauses.append("tx_type = ?")
        params.append(tx_type.upper())
    if flagged_only:
        where_clauses.append("decision IN ('VERIFY', 'BLOCK')")
    if source and source.upper() != "ALL":
        where_clauses.append("source = ?")
        params.append(source)
    if review_status == "pending":
        where_clauses.append("analyst_label IS NULL")
    elif review_status == "reviewed":
        where_clauses.append("analyst_label IS NOT NULL")
    if search:
        where_clauses.append(
            "(LOWER(id) LIKE LOWER(?) OR LOWER(receiver_upi) LIKE LOWER(?) OR LOWER(sender_upi) LIKE LOWER(?) OR LOWER(COALESCE(city, '')) LIKE LOWER(?))"
        )
        like = f"%{search.strip()}%"
        params.extend([like, like, like, like])

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    with db_session() as (conn, is_pg):
        cur_cnt = _exec(conn, is_pg, f"SELECT COUNT(*) AS cnt FROM transactions {where_sql}", params)
        total = int(_fetchone_dict(cur_cnt, is_pg)["cnt"])

        cur_rows = _exec(
            conn,
            is_pg,
            f"""
            SELECT * FROM transactions
            {where_sql}
            ORDER BY
                CASE WHEN source != 'synthetic' THEN 0 ELSE 1 END,
                timestamp DESC
            LIMIT ? OFFSET ?
            """,
            params + [limit, offset],
        )
        items = [_format_tx_row(r) for r in _fetchall_dicts(cur_rows, is_pg)]
        return {
            "total": total,
            "limit": limit,
            "offset": offset,
            "is_demo_data": True,
            "items": items,
        }


def get_transaction_by_id(tx_id: str) -> Optional[Dict[str, Any]]:
    with db_session() as (conn, is_pg):
        cur = _exec(conn, is_pg, "SELECT * FROM transactions WHERE id = ?", (tx_id,))
        row = _fetchone_dict(cur, is_pg)
        return _format_tx_row(row) if row else None


def save_analyst_feedback(
    tx_id: str, label: int, analyst_note: Optional[str], reviewed_at: str
) -> Optional[Dict[str, Any]]:
    with db_session() as (conn, is_pg):
        cur = _exec(
            conn,
            is_pg,
            """
            UPDATE transactions
            SET analyst_label = ?, analyst_note = ?, reviewed_at = ?
            WHERE id = ?
            """,
            (label, analyst_note, reviewed_at, tx_id),
        )
        if cur.rowcount == 0:
            return None
        cur_row = _exec(conn, is_pg, "SELECT * FROM transactions WHERE id = ?", (tx_id,))
        row = _fetchone_dict(cur_row, is_pg)
        return _format_tx_row(row) if row else None


def get_feedback_counts() -> Dict[str, int]:
    with db_session() as (conn, is_pg):
        cur = _exec(
            conn,
            is_pg,
            """
            SELECT
                COUNT(*) AS total_reviewed,
                COALESCE(SUM(CASE WHEN analyst_label = 1 THEN 1 ELSE 0 END), 0) AS confirmed_fraud,
                COALESCE(SUM(CASE WHEN analyst_label = 0 THEN 1 ELSE 0 END), 0) AS confirmed_genuine
            FROM transactions
            WHERE analyst_label IS NOT NULL
            """,
        )
        row = _fetchone_dict(cur, is_pg) or {}
        return {
            "total_reviewed": int(row.get("total_reviewed") or 0),
            "confirmed_fraud": int(row.get("confirmed_fraud") or 0),
            "confirmed_genuine": int(row.get("confirmed_genuine") or 0),
        }


def log_retrain_run(
    retrained_at: str,
    feedback_count: int,
    before_metrics: Dict[str, Any],
    after_metrics: Dict[str, Any],
) -> None:
    with db_session() as (conn, is_pg):
        _exec(
            conn,
            is_pg,
            """
            INSERT INTO retrain_logs (
                retrained_at, feedback_count, before_metrics_json, after_metrics_json
            ) VALUES (?, ?, ?, ?)
            """,
            (
                retrained_at,
                feedback_count,
                json.dumps(before_metrics),
                json.dumps(after_metrics),
            ),
        )


def get_retrain_logs(limit: int = 10) -> List[Dict[str, Any]]:
    with db_session() as (conn, is_pg):
        cur = _exec(conn, is_pg, "SELECT * FROM retrain_logs ORDER BY id DESC LIMIT ?", (limit,))
        rows = _fetchall_dicts(cur, is_pg)
        return [
            {
                "id": r["id"],
                "retrained_at": r["retrained_at"],
                "feedback_count": r["feedback_count"],
                "before_metrics": json.loads(r["before_metrics_json"]),
                "after_metrics": json.loads(r["after_metrics_json"]),
            }
            for r in rows
        ]


def compute_dashboard_stats() -> Dict[str, Any]:
    """Compute aggregated KPIs and chart breakdowns from persistent storage."""
    with db_session() as (conn, is_pg):
        cur = _exec(
            conn,
            is_pg,
            """
            SELECT
                COUNT(*) AS total_transactions,
                COALESCE(SUM(CASE WHEN decision = 'BLOCK' THEN 1 ELSE 0 END), 0) AS blocked_count,
                COALESCE(SUM(CASE WHEN decision = 'VERIFY' THEN 1 ELSE 0 END), 0) AS verify_count,
                COALESCE(SUM(CASE WHEN decision = 'APPROVE' THEN 1 ELSE 0 END), 0) AS approve_count,
                COALESCE(SUM(CASE WHEN decision IN ('BLOCK', 'VERIFY') THEN 1 ELSE 0 END), 0) AS flagged_count,
                COALESCE(SUM(CASE WHEN decision = 'BLOCK' AND (is_fraud = 1 OR analyst_label = 1 OR is_fraud IS NULL) THEN amount ELSE 0 END), 0) AS amount_saved,
                COALESCE(SUM(CASE WHEN decision = 'BLOCK' AND is_fraud = 0 THEN 1 ELSE 0 END), 0) AS false_blocks,
                COALESCE(SUM(CASE WHEN is_fraud = 0 THEN 1 ELSE 0 END), 0) AS total_genuine_known
            FROM transactions
            """,
        )
        summary = _fetchone_dict(cur, is_pg) or {}

        total_tx = int(summary.get("total_transactions") or 0)
        blocked_count = int(summary.get("blocked_count") or 0)
        verify_count = int(summary.get("verify_count") or 0)
        approve_count = int(summary.get("approve_count") or 0)
        flagged_count = int(summary.get("flagged_count") or 0)
        amount_saved = round(float(summary.get("amount_saved") or 0.0), 2)
        false_blocks = int(summary.get("false_blocks") or 0)
        total_genuine = max(int(summary.get("total_genuine_known") or 1), 1)

        fraud_detected_rate = round((blocked_count / max(total_tx, 1)) * 100.0, 2)
        false_alarm_rate = round((false_blocks / total_genuine) * 100.0, 2)

        by_type = _fetchall_dicts(
            _exec(
                conn,
                is_pg,
                """
                SELECT
                    tx_type,
                    COUNT(*) AS total,
                    COALESCE(SUM(CASE WHEN decision = 'BLOCK' THEN 1 ELSE 0 END), 0) AS blocked,
                    COALESCE(SUM(CASE WHEN decision = 'VERIFY' THEN 1 ELSE 0 END), 0) AS verify,
                    COALESCE(SUM(CASE WHEN is_fraud = 1 OR analyst_label = 1 THEN 1 ELSE 0 END), 0) AS fraud_cases
                FROM transactions
                GROUP BY tx_type
                ORDER BY blocked DESC
                """,
            ),
            is_pg,
        )

        by_hour = _fetchall_dicts(
            _exec(
                conn,
                is_pg,
                """
                SELECT
                    hour,
                    COUNT(*) AS total,
                    COALESCE(SUM(CASE WHEN decision = 'BLOCK' THEN 1 ELSE 0 END), 0) AS blocked,
                    COALESCE(SUM(CASE WHEN is_fraud = 1 OR analyst_label = 1 THEN 1 ELSE 0 END), 0) AS fraud_cases
                FROM transactions
                GROUP BY hour
                ORDER BY hour ASC
                """,
            ),
            is_pg,
        )

        risk_bins = _fetchall_dicts(
            _exec(
                conn,
                is_pg,
                """
                SELECT
                    CASE
                        WHEN risk_score < 0.1 THEN '0-10'
                        WHEN risk_score < 0.2 THEN '10-20'
                        WHEN risk_score < 0.3 THEN '20-30'
                        WHEN risk_score < 0.4 THEN '30-40'
                        WHEN risk_score < 0.5 THEN '40-50'
                        WHEN risk_score < 0.6 THEN '50-60'
                        WHEN risk_score < 0.7 THEN '60-70'
                        WHEN risk_score < 0.8 THEN '70-80'
                        WHEN risk_score < 0.9 THEN '80-90'
                        ELSE '90-100'
                    END AS bucket,
                    COUNT(*) AS count
                FROM transactions
                WHERE risk_score IS NOT NULL
                GROUP BY bucket
                """,
            ),
            is_pg,
        )
        bin_order = [
            "0-10", "10-20", "20-30", "30-40", "40-50",
            "50-60", "60-70", "70-80", "80-90", "90-100",
        ]
        bin_map = {r["bucket"]: int(r["count"]) for r in risk_bins}
        risk_distribution = [{"bucket": b, "count": bin_map.get(b, 0)} for b in bin_order]

        day_expr = "SUBSTRING(timestamp FROM 1 FOR 10)" if is_pg else "substr(timestamp, 1, 10)"
        daily_rows = _fetchall_dicts(
            _exec(
                conn,
                is_pg,
                f"""
                SELECT
                    {day_expr} AS day,
                    COUNT(*) AS total,
                    COALESCE(SUM(CASE WHEN decision = 'BLOCK' THEN 1 ELSE 0 END), 0) AS blocked,
                    COALESCE(SUM(CASE WHEN decision = 'VERIFY' THEN 1 ELSE 0 END), 0) AS verify,
                    ROUND(CAST(COALESCE(SUM(CASE WHEN decision = 'BLOCK' THEN amount ELSE 0 END), 0) AS NUMERIC), 2) AS blocked_amount
                FROM transactions
                GROUP BY day
                ORDER BY day DESC
                LIMIT 14
                """,
            ),
            is_pg,
        )
        daily_trend = [
            {
                "day": r["day"],
                "total": int(r["total"]),
                "blocked": int(r["blocked"]),
                "verify": int(r["verify"]),
                "blocked_amount": float(r["blocked_amount"]),
            }
            for r in reversed(daily_rows)
        ]

    feedback_counts = get_feedback_counts()

    return {
        "is_demo_data": True,
        "data_notice": "Synthetic demo dataset only — simulated figures, not real banking traffic or real money protected.",
        "storage": get_storage_info(),
        "total_transactions": total_tx,
        "fraud_detected": blocked_count,
        "verify_flagged": verify_count,
        "approved_count": approve_count,
        "flagged_total": flagged_count,
        "fraud_rate_percent": fraud_detected_rate,
        "false_alarm_rate_percent": false_alarm_rate,
        "amount_saved_inr": amount_saved,
        "feedback": feedback_counts,
        "by_tx_type": [
            {
                "tx_type": r["tx_type"],
                "total": int(r["total"]),
                "blocked": int(r["blocked"]),
                "verify": int(r["verify"]),
                "fraud_cases": int(r["fraud_cases"]),
            }
            for r in by_type
        ],
        "by_hour": [
            {
                "hour": int(r["hour"]),
                "total": int(r["total"]),
                "blocked": int(r["blocked"]),
                "fraud_cases": int(r["fraud_cases"]),
            }
            for r in by_hour
        ],
        "risk_distribution": risk_distribution,
        "daily_trend": daily_trend,
    }


# ---------------------------------------------------------------------------
# Mock Directory & Simulated Wallet Queries
# ---------------------------------------------------------------------------

def lookup_directory_entry(query: str, lookup_type: str = "auto") -> Optional[Dict[str, Any]]:
    q = (query or "").strip()
    if not q:
        return None
    with db_session() as (conn, is_pg):
        if lookup_type == "phone" or (lookup_type == "auto" and q.isdigit()):
            digits = "".join(ch for ch in q if ch.isdigit())[-10:]
            cur = _exec(conn, is_pg, "SELECT * FROM upi_directory WHERE phone = ?", (digits,))
        else:
            cur = _exec(
                conn, is_pg, "SELECT * FROM upi_directory WHERE LOWER(upi_id) = LOWER(?)", (q,)
            )
        return _fetchone_dict(cur, is_pg)


def list_directory_samples(limit: int = 30) -> List[Dict[str, Any]]:
    with db_session() as (conn, is_pg):
        cur = _exec(
            conn,
            is_pg,
            "SELECT name, phone, upi_id, account_age_days, is_known_contact, category, city FROM upi_directory ORDER BY id ASC LIMIT ?",
            (limit,),
        )
        return _fetchall_dicts(cur, is_pg)


def get_wallet_state() -> Dict[str, Any]:
    seed_mock_directory_and_wallet()
    with db_session() as (conn, is_pg):
        wallet = _fetchone_dict(
            _exec(conn, is_pg, "SELECT * FROM mock_wallet WHERE account_id = 'demo_user'"),
            is_pg,
        )
        rows = _fetchall_dicts(
            _exec(conn, is_pg, "SELECT * FROM wallet_transactions ORDER BY id DESC LIMIT 40"),
            is_pg,
        )
        history = []
        for r in rows:
            item = dict(r)
            raw_reasons = item.pop("reasons_json", None)
            try:
                item["reasons"] = json.loads(raw_reasons) if raw_reasons else []
            except Exception:
                item["reasons"] = []
            history.append(item)

        return {
            "is_demo_data": True,
            "account_id": wallet["account_id"],
            "holder_name": wallet["holder_name"],
            "upi_id": wallet["upi_id"],
            "balance": round(float(wallet["balance"]), 2),
            "starting_balance": round(float(wallet["starting_balance"]), 2),
            "updated_at": wallet["updated_at"],
            "history": history,
        }


def record_wallet_payment(
    tx_ref: str,
    timestamp: str,
    receiver_upi: str,
    receiver_name: str,
    amount: float,
    note: str,
    pay_method: str,
    risk_score: float,
    decision: str,
    status: str,
    reasons: List[str],
    deduct_balance: bool,
) -> Dict[str, Any]:
    seed_mock_directory_and_wallet()
    with db_session() as (conn, is_pg):
        wallet = _fetchone_dict(
            _exec(conn, is_pg, "SELECT balance FROM mock_wallet WHERE account_id = 'demo_user'"),
            is_pg,
        )
        current_balance = float(wallet["balance"])

        if deduct_balance:
            if amount > current_balance:
                raise ValueError(
                    f"Insufficient mock wallet balance (₹{current_balance:,.2f} available). Click 'Reset Demo' to restore ₹50,000."
                )
            new_balance = round(current_balance - amount, 2)
            _exec(
                conn,
                is_pg,
                "UPDATE mock_wallet SET balance = ?, updated_at = ? WHERE account_id = 'demo_user'",
                (new_balance, timestamp),
            )
        else:
            new_balance = current_balance

        _exec(
            conn,
            is_pg,
            """
            INSERT INTO wallet_transactions (
                tx_ref, timestamp, direction, receiver_upi, receiver_name, amount,
                note, pay_method, risk_score, decision, status, reasons_json
            ) VALUES (?, ?, 'DEBIT', ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                tx_ref,
                timestamp,
                receiver_upi,
                receiver_name,
                round(float(amount), 2),
                note or "",
                pay_method,
                round(float(risk_score), 4),
                decision,
                status,
                json.dumps(reasons or []),
            ),
        )
        return {"balance": new_balance, "tx_ref": tx_ref}


def reset_mock_wallet() -> Dict[str, Any]:
    seed_mock_directory_and_wallet()
    with db_session() as (conn, is_pg):
        now = datetime.now().isoformat()
        _exec(
            conn,
            is_pg,
            "UPDATE mock_wallet SET balance = ?, updated_at = ? WHERE account_id = 'demo_user'",
            (WALLET_STARTING_BALANCE, now),
        )
        conn.execute("DELETE FROM wallet_transactions")
    return get_wallet_state()


# ---------------------------------------------------------------------------
# Persistent Rate Limit Hit Counter (Serverless-Safe in PostgreSQL)
# ---------------------------------------------------------------------------

def increment_rate_limit(bucket_key: str, window_seconds: int) -> Tuple[int, int]:
    """
    Atomically increment hit count for (bucket_key, current_window) and return
    (current_hits, seconds_until_reset).
    """
    import time

    now = int(time.time())
    window_start = now - (now % window_seconds)
    retry_after = max(1, window_seconds - (now - window_start))

    with db_session() as (conn, is_pg):
        _exec(
            conn,
            is_pg,
            """
            INSERT INTO rate_limits (bucket_key, window_start, hits)
            VALUES (?, ?, 1)
            ON CONFLICT (bucket_key, window_start)
            DO UPDATE SET hits = rate_limits.hits + 1
            """,
            (bucket_key, window_start),
        )
        row = _fetchone_dict(
            _exec(
                conn,
                is_pg,
                "SELECT hits FROM rate_limits WHERE bucket_key = ? AND window_start = ?",
                (bucket_key, window_start),
            ),
            is_pg,
        )
        # Lightweight cleanup of stale windows (> 1 hour old)
        if now % 29 == 0:
            _exec(conn, is_pg, "DELETE FROM rate_limits WHERE window_start < ?", (now - 3600,))
        return int(row["hits"]) if row else 1, retry_after
