"""
Synthetic UPI Transaction Dataset Generator for UPI Shield.

Generates 52,000 realistic Indian UPI transactions (~2% fraud) across four
real-world UPI fraud patterns:
1. Fake Collect Requests (trick users into entering UPI PIN to "receive" money)
2. Malicious QR / Phishing Intent Links (unverified merchants, high amounts)
3. Account Takeover (new device, location mismatch, odd hours, failed PINs)
4. Social Engineering / Impersonation (high amount spikes to brand-new receivers)

Also introduces a small realistic percentage (~1%) of missing values so that
the ML preprocessing pipeline genuinely demonstrates missing-value imputation.
"""

from datetime import datetime, timedelta
from typing import Dict, Any, List
import numpy as np
import pandas as pd

from backend.database import (
    TX_COLUMNS,
    bulk_insert_transactions,
    count_transactions,
    init_db,
)

CITIES = [
    "Bengaluru",
    "Mumbai",
    "Delhi",
    "Hyderabad",
    "Chennai",
    "Pune",
    "Kolkata",
    "Jaipur",
    "Ahmedabad",
    "Lucknow",
]

TX_TYPES = ["P2P", "P2M_QR", "COLLECT_REQUEST", "BILL_PAY", "INTENT_LINK"]
DEVICE_TYPES = ["Android", "iOS", "Web_Emulator"]

SENDER_PREFIXES = [
    "aarav.sharma", "diya.patel", "rohan.verma", "ananya.iyer", "karthik.rao",
    "sneha.nair", "vikram.singh", "pooja.menon", "aditya.kulkarni", "meera.joshi",
    "rahul.gupta", "priya.reddy", "siddharth.bose", "kavya.shetty", "arjun.das",
]
SENDER_HANDLES = ["@okhdfcbank", "@okicici", "@oksbi", "@okaxis", "@ybl", "@ibl"]

GENUINE_MERCHANTS = [
    "freshmart@okaxis", "swiggy.pay@okicici", "zomato@okhdfcbank", "bigbasket@ybl",
    "bescom.bills@oksbi", "jio.recharge@okaxis", "metro.card@okicici", "apollo.pharmacy@ybl",
    "chai.point@okhdfcbank", "dmart.store@oksbi", "uber.india@okaxis", "bookmyshow@icici",
    "neha.sharma@okhdfcbank", "amit.kumar@ybl", "ravi.k@oksbi", "sunita.devi@okicici",
]

FRAUD_RECEIVERS = [
    "kyc.update99@ybl", "refund.desk24@okaxis", "prize.claim77@ibl", "cashback.win@ybl",
    "verify.bank01@okicici", "upi.support88@oksbi", "fast.loan24x7@ybl", "qr.bonus99@ibl",
    "customs.clear@okaxis", "electricity.cut@ybl", "bonus.offer11@ibl", "helpdesk.upi@ybl",
]


def generate_synthetic_dataframe(n_rows: int = 52000, fraud_rate: float = 0.02, seed: int = 42) -> pd.DataFrame:
    """
    Create a balanced-in-realism synthetic UPI dataset using vectorized NumPy.

    Parameters:
        n_rows: Total transactions to generate (default 52,000, satisfying 50,000+ requirement).
        fraud_rate: Approximate fraud ratio (default 2%).
        seed: Random seed for reproducibility.
    """
    rng = np.random.default_rng(seed)

    n_fraud = int(n_rows * fraud_rate)
    n_genuine = n_rows - n_fraud

    # --- 1. GENUINE TRANSACTIONS (~98%) ---
    g_tx_type = rng.choice(
        TX_TYPES, size=n_genuine, p=[0.42, 0.36, 0.06, 0.13, 0.03]
    )
    g_device = rng.choice(
        DEVICE_TYPES, size=n_genuine, p=[0.74, 0.25, 0.01]
    )
    g_city = rng.choice(CITIES, size=n_genuine)

    # Realistic daytime-skewed hours (mostly 7 AM to 10 PM)
    hour_weights_g = np.array([
        0.008, 0.005, 0.004, 0.004, 0.006, 0.012,
        0.025, 0.045, 0.065, 0.075, 0.075, 0.070,
        0.075, 0.068, 0.060, 0.058, 0.062, 0.068,
        0.072, 0.065, 0.045, 0.020, 0.008, 0.005,
    ])
    hour_weights_g /= hour_weights_g.sum()
    g_hour = rng.choice(np.arange(24), size=n_genuine, p=hour_weights_g)

    # User historical average spend (log-normal around ₹1,200)
    g_user_avg = np.clip(rng.lognormal(mean=7.0, sigma=0.65, size=n_genuine), 150, 12000)
    # Genuine spend is usually 0.15x to 2.2x of user's average (with ~3% legitimate high-value purchases)
    g_mult = np.clip(rng.lognormal(mean=-0.05, sigma=0.68, size=n_genuine), 0.08, 12.0)
    g_amount = np.round(np.clip(g_user_avg * g_mult, 10, 95000), 2)

    g_is_new_receiver = rng.binomial(1, 0.22, size=n_genuine)
    g_is_new_device = rng.binomial(1, 0.06, size=n_genuine)
    g_is_location_mismatch = rng.binomial(1, 0.08, size=n_genuine)
    g_tx_count_1h = np.clip(rng.poisson(lam=1.1, size=n_genuine), 0, 10)
    g_receiver_age = np.where(
        g_is_new_receiver == 1,
        rng.integers(5, 900, size=n_genuine),
        rng.integers(60, 1400, size=n_genuine),
    ).astype(float)
    g_failed_pin = rng.choice([0, 1, 2], size=n_genuine, p=[0.92, 0.065, 0.015])
    g_receivers = rng.choice(GENUINE_MERCHANTS, size=n_genuine)

    # Inject ~1.5% legitimate "borderline" high-value / travel genuine payments
    # so the ML pipeline sees realistic ambiguity (reducing trivial 1.000 AUC)
    n_hard_gen = int(n_genuine * 0.015)
    hard_idx = rng.choice(n_genuine, size=n_hard_gen, replace=False)
    g_is_new_receiver[hard_idx] = 1
    g_receiver_age[hard_idx] = rng.integers(3, 45, size=n_hard_gen).astype(float)
    g_amount[hard_idx] = np.round(np.clip(g_user_avg[hard_idx] * rng.uniform(2.5, 7.5, size=n_hard_gen), 2000, 65000), 2)
    g_tx_count_1h[hard_idx] = rng.integers(2, 6, size=n_hard_gen)
    g_is_location_mismatch[hard_idx] = rng.binomial(1, 0.45, size=n_hard_gen)

    # --- 2. FRAUD TRANSACTIONS (~2%) split across 4 realistic patterns ---
    n_collect = int(n_fraud * 0.30)
    n_qr_link = int(n_fraud * 0.25)
    n_ato = int(n_fraud * 0.25)
    n_social = n_fraud - n_collect - n_qr_link - n_ato

    def _make_fraud_chunk(count: int, archetype: str) -> Dict[str, np.ndarray]:
        user_avg = np.clip(rng.lognormal(mean=7.1, sigma=0.55, size=count), 250, 9000)
        city = rng.choice(CITIES + ["Unknown/VPN"], size=count, p=[0.09]*10 + [0.10])

        if archetype == "collect":
            tx_type = np.full(count, "COLLECT_REQUEST")
            device = rng.choice(DEVICE_TYPES, size=count, p=[0.78, 0.14, 0.08])
            hour = rng.choice(np.arange(24), size=count)
            mult = rng.uniform(3.0, 14.0, size=count)
            new_recv = rng.binomial(1, 0.94, size=count)
            new_dev = rng.binomial(1, 0.18, size=count)
            loc_mis = rng.binomial(1, 0.22, size=count)
            vel = np.clip(rng.poisson(2.4, size=count), 0, 12)
            recv_age = rng.integers(1, 22, size=count).astype(float)
            failed_pin = rng.choice([0, 1, 2], size=count, p=[0.72, 0.20, 0.08])

        elif archetype == "qr_link":
            tx_type = rng.choice(["P2M_QR", "INTENT_LINK"], size=count, p=[0.50, 0.50])
            device = rng.choice(DEVICE_TYPES, size=count, p=[0.75, 0.12, 0.13])
            hour = rng.choice([0, 1, 2, 11, 13, 18, 19, 20, 21, 22, 23], size=count)
            mult = rng.uniform(2.0, 11.5, size=count)
            new_recv = rng.binomial(1, 0.88, size=count)
            new_dev = rng.binomial(1, 0.25, size=count)
            loc_mis = rng.binomial(1, 0.28, size=count)
            vel = np.clip(rng.poisson(2.4, size=count), 0, 12)
            recv_age = rng.integers(1, 55, size=count).astype(float)
            failed_pin = rng.choice([0, 1, 2], size=count, p=[0.78, 0.16, 0.06])

        elif archetype == "ato":
            tx_type = rng.choice(["P2P", "INTENT_LINK", "COLLECT_REQUEST"], size=count, p=[0.65, 0.20, 0.15])
            device = rng.choice(DEVICE_TYPES, size=count, p=[0.55, 0.10, 0.35])
            hour = rng.choice([0, 1, 2, 3, 4, 23], size=count)
            mult = rng.uniform(5.0, 22.0, size=count)
            new_recv = rng.binomial(1, 0.96, size=count)
            new_dev = rng.binomial(1, 0.92, size=count)
            loc_mis = rng.binomial(1, 0.88, size=count)
            vel = rng.integers(4, 14, size=count)
            recv_age = rng.integers(1, 25, size=count).astype(float)
            failed_pin = rng.choice([1, 2, 3, 4], size=count, p=[0.30, 0.35, 0.25, 0.10])

        else:  # social engineering
            tx_type = np.full(count, "P2P")
            device = rng.choice(DEVICE_TYPES, size=count, p=[0.76, 0.20, 0.04])
            hour = rng.choice(np.arange(24), size=count)
            mult = rng.uniform(2.4, 15.0, size=count)
            new_recv = rng.binomial(1, 0.86, size=count)
            new_dev = rng.binomial(1, 0.12, size=count)
            loc_mis = rng.binomial(1, 0.18, size=count)
            vel = rng.integers(1, 8, size=count)
            recv_age = rng.integers(1, 75, size=count).astype(float)
            failed_pin = rng.choice([0, 1, 2], size=count, p=[0.82, 0.13, 0.05])

        amount = np.round(np.clip(user_avg * mult, 1500, 100000), 2)
        return {
            "tx_type": tx_type,
            "device_type": device,
            "city": city,
            "hour": hour,
            "user_avg_amount": np.round(user_avg, 2),
            "amount": amount,
            "is_new_receiver": new_recv,
            "is_new_device": new_dev,
            "is_location_mismatch": loc_mis,
            "tx_count_1h": vel,
            "receiver_age_days": recv_age,
            "failed_pin_attempts": failed_pin,
            "receiver_upi": rng.choice(FRAUD_RECEIVERS, size=count),
            "is_fraud": np.ones(count, dtype=int),
        }

    chunks = [
        {
            "tx_type": g_tx_type,
            "device_type": g_device,
            "city": g_city,
            "hour": g_hour,
            "user_avg_amount": np.round(g_user_avg, 2),
            "amount": g_amount,
            "is_new_receiver": g_is_new_receiver,
            "is_new_device": g_is_new_device,
            "is_location_mismatch": g_is_location_mismatch,
            "tx_count_1h": g_tx_count_1h,
            "receiver_age_days": g_receiver_age,
            "failed_pin_attempts": g_failed_pin,
            "receiver_upi": g_receivers,
            "is_fraud": np.zeros(n_genuine, dtype=int),
        },
        _make_fraud_chunk(n_collect, "collect"),
        _make_fraud_chunk(n_qr_link, "qr_link"),
        _make_fraud_chunk(n_ato, "ato"),
        _make_fraud_chunk(n_social, "social"),
    ]

    df = pd.concat([pd.DataFrame(c) for c in chunks], ignore_index=True)

    # Shuffle rows deterministically
    df = df.sample(frac=1.0, random_state=seed).reset_index(drop=True)

    # Derived features
    df["amount_ratio"] = np.round(df["amount"] / np.maximum(df["user_avg_amount"], 1.0), 2)
    df["is_night"] = df["hour"].isin([0, 1, 2, 3, 4, 23]).astype(int)

    # Generate realistic timestamps spread across the last 14 days
    now = datetime.now().replace(second=0, microsecond=0)
    days_ago = rng.integers(0, 14, size=len(df))
    minutes = rng.integers(0, 60, size=len(df))
    timestamps: List[str] = []
    for d_ago, hr, mn in zip(days_ago, df["hour"].values, minutes):
        dt = (now - timedelta(days=int(d_ago))).replace(hour=int(hr), minute=int(mn))
        timestamps.append(dt.isoformat())
    df["timestamp"] = timestamps

    # Sender UPI IDs and unique transaction IDs
    prefixes = rng.choice(SENDER_PREFIXES, size=len(df))
    handles = rng.choice(SENDER_HANDLES, size=len(df))
    df["sender_upi"] = [f"{p}{h}" for p, h in zip(prefixes, handles)]
    df["id"] = [f"TXN-{i + 100001}" for i in range(len(df))]
    df["source"] = "synthetic"

    # Intentionally inject ~1% missing values in non-critical columns so the
    # ML preprocessing imputer genuinely handles real-world missingness.
    miss_idx_age = rng.choice(len(df), size=int(len(df) * 0.01), replace=False)
    miss_idx_city = rng.choice(len(df), size=int(len(df) * 0.008), replace=False)
    miss_idx_dev = rng.choice(len(df), size=int(len(df) * 0.005), replace=False)
    df.loc[miss_idx_age, "receiver_age_days"] = np.nan
    df.loc[miss_idx_city, "city"] = None
    df.loc[miss_idx_dev, "device_type"] = None

    return df


def seed_database_with_synthetic_data(n_rows: int = 52000, force: bool = False) -> int:
    """
    Generate synthetic transactions and store them in PostgreSQL or local SQLite.
    Returns total rows inserted.
    """
    init_db()
    existing = count_transactions()
    if existing > 0 and not force:
        return int(existing)

    df = generate_synthetic_dataframe(n_rows=n_rows)

    # Add placeholder prediction/review columns (populated right after scoring)
    df["risk_score"] = None
    df["xgb_prob"] = None
    df["anomaly_score"] = None
    df["decision"] = None
    df["reasons_json"] = "[]"
    df["analyst_label"] = None
    df["analyst_note"] = None
    df["reviewed_at"] = None

    # Replace pandas NaN with Python None for clean psycopg / sqlite3 inserts
    df_clean = df[TX_COLUMNS].where(pd.notnull(df[TX_COLUMNS]), None)
    rows = [tuple(r) for r in df_clean.itertuples(index=False, name=None)]
    return bulk_insert_transactions(rows, clear_existing=force)


if __name__ == "__main__":
    count = seed_database_with_synthetic_data(n_rows=52000, force=True)
    print(f"[UPI Shield] Generated and stored {count:,} synthetic UPI transactions in SQLite.")
