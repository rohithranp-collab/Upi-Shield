"""
First-run bootstrap script for UPI Shield.

Initializes the persistent database (hosted PostgreSQL via DATABASE_URL, or
local SQLite during local development), seeds synthetic demo UPI transactions,
and ensures the hybrid ML model (XGBoost + Isolation Forest) is ready.

Usage:
    python -m backend.bootstrap
    python -m backend.bootstrap --force --rows 52000
"""

import argparse
import os
import time

from backend.database import (
    IS_VERCEL,
    count_transactions,
    init_db,
    is_storage_configured,
    using_postgres,
)
from backend.generate_data import seed_database_with_synthetic_data
from backend.ml_pipeline import ml_service


def ensure_ready(force: bool = False, rows: int | None = None) -> None:
    """Ensure persistent database schema, synthetic baseline data, and ML models are ready."""
    start = time.time()

    # Load pre-trained read-only ML artifacts bundled with the app first
    if not ml_service.is_ready():
        ml_service._load_if_exists()

    # On Vercel without DATABASE_URL, do not fall back to ephemeral /tmp SQLite
    if not is_storage_configured():
        print("[UPI Shield] Warning: DATABASE_URL not configured on Vercel; persistent endpoints disabled.")
        return

    init_db()

    # Choose appropriate default synthetic dataset size:
    # - Fast serverless auto-seed on hosted Postgres (default 2,500 rows, < 1.5s)
    # - Full 52,000-row dataset locally (or via CLI `--rows 52000`)
    if rows is not None:
        target_rows = rows
    else:
        default_env = os.getenv("DEMO_SEED_ROWS")
        if default_env and default_env.isdigit():
            target_rows = int(default_env)
        else:
            target_rows = 2500 if (IS_VERCEL or using_postgres()) else 52000

    tx_count = count_transactions()
    seeded_now = False
    if tx_count == 0 or force:
        print(f"[UPI Shield] Seeding {target_rows:,} synthetic demo UPI transactions...")
        inserted = seed_database_with_synthetic_data(n_rows=target_rows, force=force)
        print(f"[UPI Shield] Stored {inserted:,} synthetic demo transactions.")
        seeded_now = True
    else:
        print(f"[UPI Shield] Database already contains {tx_count:,} synthetic demo transactions.")

    if not ml_service.is_ready() or force:
        print("[UPI Shield] Training SMOTE + XGBoost, Class-Weighted XGBoost, and Isolation Forest...")
        metrics = ml_service.train_and_evaluate(backfill_db=True)
        h = metrics["hybrid"]
        print(
            f"[UPI Shield] Training complete in {time.time() - start:.1f}s | "
            f"Demo Test Precision={h['precision']:.3f}, Recall={h['recall']:.3f}, "
            f"F1={h['f1_score']:.3f}, ROC-AUC={h['roc_auc']:.3f}"
        )
    elif seeded_now:
        # Pre-trained model already loaded -> fast batch score of newly seeded Postgres rows
        print("[UPI Shield] Scoring newly seeded synthetic rows with pre-trained model...")
        ml_service._backfill_synthetic_predictions()
        print(f"[UPI Shield] Seed & scoring complete in {time.time() - start:.1f}s.")
    else:
        print("[UPI Shield] Trained ML model artifacts loaded successfully.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Bootstrap UPI Shield synthetic dataset and ML models.")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Regenerate synthetic dataset and retrain models from scratch.",
    )
    parser.add_argument(
        "--rows",
        type=int,
        default=None,
        help="Number of synthetic demo transactions to seed (default: 52000 local, 2500 Postgres).",
    )
    args = parser.parse_args()
    ensure_ready(force=args.force, rows=args.rows)
