# 🛡️ UPI Shield – AI-Based Real-Time UPI Fraud Detection System

**AI that stops UPI fraud before the money moves.**

UPI Shield is a complete, locally runnable, explainable AI web application that scores Indian UPI transactions in real time using a hybrid Machine Learning ensemble (**XGBoost + Isolation Forest**) and explains every decision in plain language using a configurable **LLM layer (Ollama or Google Gemini API)** with automatic offline fallback.

> **Important Architecture Guarantee:** Only the ML ensemble (XGBoost + Isolation Forest) decides `APPROVE` / `VERIFY` / `BLOCK`. The LLM is strictly used for plain-language explanations, scam message analysis, user safety Q&A, and analyst case summaries — never for the final fraud verdict.

---

## ✨ Key Features

- **Real-Time Hybrid ML Engine:** Combines supervised **XGBoost** (trained with **SMOTE**, compared against **Class Weighting**) with unsupervised **Isolation Forest** anomaly detection:
  $$\text{Risk Score} = 0.70 \times P_{\text{XGBoost}}(\text{Fraud}) + 0.30 \times \text{Normalized Anomaly Score}$$
- **Three-Tier Decision Engine:**
  - `< 0.30` → **APPROVE** (green, instant settlement)
  - `0.30 – 0.70` → **VERIFY** (amber, triggers simulated step-up OTP confirmation to reduce false positives)
  - `> 0.70` → **BLOCK** (red, halted before settlement)
- **Exact TreeSHAP Explainability:** Returns the top 3–5 concrete reasons behind every score (e.g., *"Amount is 12.3x above user average"*, *"New receiver never paid before"*, *"Unusual late-night hour 3:00 AM"*).
- **52,000+ Synthetic UPI Transactions in SQLite:** Generated automatically on first run (~2% fraud across fake collect requests, malicious QR/links, account takeover, and social engineering).
- **Human-in-the-Loop Analyst Panel:** Review flagged transactions, mark **Confirm Fraud** or **Mark Genuine**, generate copyable AI investigation summaries, and click **Retrain Model** for a live before/after metrics comparison.
- **Multilingual LLM Safety Layer (English, Hindi, Kannada):**
  1. **Plain-Language Explanations** (*"Why was this flagged?"*)
  2. **Scam Message Analyzer** (paste SMS / WhatsApp / collect notes → structured `Safe` / `Suspicious` / `Scam` verdict + red flags + advice)
  3. **Floating AI Safety Assistant** on every page (strictly focused on UPI safety, never asks for PIN/OTP, guides fraud victims to **1930** and **cybercrime.gov.in**)
  4. **Analyst Case Summary Generator**
- **Safety & Privacy Controls:** Automatic PII masking (`ro***@okhdfcbank`, `******3210`) before any LLM call, prompt-injection defense on untrusted user text, response caching, and graceful offline template fallback.
- **Modern Zero-Build Frontend:** Plain HTML5, CSS3, Vanilla JS, and Chart.js (CDN) with dark/light mode toggle, mobile responsiveness, and friendly offline backend banner.

---

## 📁 Project Structure

```text
├── backend/
│   ├── main.py             # FastAPI server, CORS, all /api/* endpoints + static frontend serving
│   ├── bootstrap.py        # First-run script: generates 52,000 rows & trains ML models
│   ├── generate_data.py    # Synthetic Indian UPI dataset generator (~2% fraud)
│   ├── ml_pipeline.py      # Preprocessing, SMOTE vs Class-Weighting, XGBoost + Isolation Forest, TreeSHAP, retrain
│   ├── llm_service.py      # Configurable LLM abstraction (Ollama / Gemini / Multilingual Template Fallback)
│   ├── database.py         # SQLite schema, queries, stats & feedback loop persistence
│   └── artifacts/          # Auto-generated SQLite DB, trained .joblib models & metrics.json
├── frontend/
│   ├── index.html          # Landing page
│   ├── checker.html        # Live Transaction Checker (4 presets, risk gauge, simulated OTP, LLM explanation)
│   ├── dashboard.html      # Real-Time Monitoring Dashboard (live 4s stream + 4 Chart.js charts)
│   ├── analyst.html        # Fraud Analyst Panel (feedback loop, case summaries, live retrain comparison)
│   ├── performance.html    # Model Metrics (Precision, Recall, F1, ROC-AUC, Confusion Matrix, Accuracy Paradox)
│   ├── scam-analyzer.html  # AI Scam Message Analyzer (4 quick examples + structured JSON card)
│   ├── about.html          # System Architecture, NPCI / MuleHunter.AI comparison & Objectives
│   ├── style.css           # Shared fintech theme (dark navy, white, teal, light/dark mode)
│   └── app.js              # Shared JS (API_BASE, charts, offline banner, floating safety chatbot)
├── .env.example            # Template for LLM provider configuration
├── requirements.txt        # Python dependencies
├── package.json            # Convenience run scripts
└── README.md
```

---

## 🚀 Quick Start (Setup & Run)

### 1. Install Python Dependencies
Requires Python 3.10+.

```bash
pip install -r requirements.txt
```

*(Optional)* First-run data generation and model training happen **automatically** when starting the backend, or you can run the bootstrap script explicitly:

```bash
python -m backend.bootstrap
```

### 2. Run the Backend (Also Serves the Frontend!)
**One command for the backend** (serves API at `http://localhost:8000/api/*` and the complete web app at `http://localhost:8000/`):

```bash
uvicorn backend.main:app --reload --port 8000
```

Open **(https://upi-shield-pearl.vercel.app/)** in your browser!

### 3. Run the Frontend Separately (Optional)
If you want to run the frontend on a separate static server (or simply double-click `frontend/index.html` directly — CORS is enabled):

**One command for the frontend:**
```bash
npm start
```
*(or directly: `python -m http.server 5500 --directory frontend` and open `http://localhost:5500`)*

---

## 🤖 LLM Setup (Optional — Works Offline Out of the Box!)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

### Option A: Ollama (Default, 100% Free & Local)
1. Download and install Ollama from [https://ollama.com](https://ollama.com).
2. Pull a lightweight local model:
   ```bash
   ollama pull llama3.2
   ```
   *(You can also use `gemma2` or `mistral` and update `OLLAMA_MODEL` in `.env`.)*
3. Ensure `.env` has:
   ```env
   LLM_PROVIDER=ollama
   OLLAMA_BASE_URL=http://localhost:11434
   OLLAMA_MODEL=llama3.2
   ```

### Option B: Google Gemini API
1. Get an API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Update `.env` (never commit `.env` to Git):
   ```env
   LLM_PROVIDER=gemini
   GEMINI_API_KEY=your_api_key_here
   GEMINI_MODEL=gemini-2.0-flash
   ```

### Automatic Offline Fallback
If Ollama is not running or `GEMINI_API_KEY` is blank/unreachable, UPI Shield **automatically falls back to multilingual template & rule-based explanations** (English, Hindi, Kannada) within seconds so the application never breaks.

---

## 🔌 API Endpoints Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check & configured LLM status |
| `POST` | `/api/predict` | Score a transaction → `risk_score`, `decision`, `reasons`, TreeSHAP contributions |
| `GET` | `/api/transactions` | Filtered transaction history (`decision`, `tx_type`, `flagged_only`, `review_status`, `search`) |
| `GET` | `/api/stats` | KPIs, fraud rate, false alarm rate, blocked amount saved & chart series |
| `GET` | `/api/metrics` | Precision, Recall, F1, ROC-AUC, PR-AUC, Confusion Matrix, SMOTE vs Class-Weight comparison |
| `POST` | `/api/feedback` | Store analyst label (`fraud` or `genuine`) for a transaction |
| `POST` | `/api/retrain` | Retrain XGBoost + Isolation Forest with analyst feedback & return before/after metrics |
| `GET` | `/api/simulate` | Generate & score a random live UPI transaction for the real-time feed |
| `POST` | `/api/llm/explain` | 2–3 sentence plain-language explanation of an ML decision (cached, PII-masked, EN/HI/KN) |
| `POST` | `/api/llm/analyze-message` | Structured scam analysis of pasted SMS/WhatsApp/note (`label`, `scam_type`, `confidence`, `red_flags`, `advice`) |
| `POST` | `/api/llm/chat` | UPI Safety Assistant chatbot (restricted to payment safety, directs victims to 1930 / cybercrime.gov.in) |
| `POST` | `/api/llm/case-summary` | Generate a copyable fraud investigation report for an analyst case |

---

## ☁️ Deploying Reliably to Vercel (Persistent PostgreSQL + Admin Auth)

On Vercel serverless functions, local SQLite and `/tmp` files are **ephemeral** and intentionally disabled. Instead, UPI Shield persists all synthetic transactions, mock wallet balances, 30-user mock directory, analyst reviews, retraining-demo logs, and rate-limit buckets in **hosted PostgreSQL** (recommended: **Neon Postgres** via Vercel Marketplace or **Supabase Postgres**).

### 1. Provision a Hosted PostgreSQL Database
- **Option A (Recommended — Vercel Marketplace Neon Postgres):**
  ```bash
  vercel install neon
  ```
  *(or in Vercel Dashboard → Storage → Create Database → Neon Postgres, then connect it to the `upi-shield` project — this sets `DATABASE_URL` automatically.)*
- **Option B (Supabase Postgres or Prisma Postgres):**
  Copy your PostgreSQL connection string (`postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require`) and add it as `DATABASE_URL` (and optionally `DATABASE_URL_POOLED`) in Vercel.

### 2. Configure Required Environment Variables in Vercel
In **Vercel Dashboard → Project Settings → Environment Variables** (or via `vercel env add <NAME> production`):

| Variable | Required on Vercel? | Example Placeholder | Purpose |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | **Yes** | `postgresql://USER:PASSWORD@HOST/DB?sslmode=require` | Persistent hosted PostgreSQL storage |
| `DATABASE_URL_POOLED` | Optional | `postgresql://USER:PASSWORD@POOLED-HOST/DB?sslmode=require` | Preferred pooled connection string when provided |
| `ADMIN_USERNAME` | **Yes** | `analyst` | Analyst Panel admin sign-in username |
| `ADMIN_PASSWORD` | **Yes** | `<STRONG_PASSWORD>` | Protects `POST /api/feedback` & `POST /api/retrain` |
| `ADMIN_SESSION_SECRET` | **Yes** | `<64_HEX_RANDOM_SECRET>` | Signs `HttpOnly` admin session cookies across serverless instances |
| `DEMO_SEED_ROWS` | Optional | `2500` | Auto-seeded synthetic demo rows on first Postgres boot |
| `LLM_PROVIDER` | Optional | `gemini` | `gemini` (for Vercel) or `ollama` (local only); falls back to templates automatically |
| `GEMINI_API_KEY` | Optional | `<YOUR_GEMINI_API_KEY>` | Live Gemini explanations on Vercel (omit for offline templates) |
| `GEMINI_MODEL` | Optional | `gemini-2.0-flash` | Gemini model name |
| `ALLOWED_ORIGINS` | Optional | `https://your-domain.vercel.app` | Extra allowed CORS origins |

Generate a secure `ADMIN_SESSION_SECRET` locally with:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### 3. Deploy to Vercel
```bash
vercel deploy --prod
```
On first request against an empty PostgreSQL database, UPI Shield automatically creates all tables, seeds the 30-user mock directory, initializes the ₹50,000 simulated wallet, and populates & scores `DEMO_SEED_ROWS` synthetic demo transactions.

###. What is Upi-shield? how it will work. 


[![Architecture diagram of rohithranp-collab/upi-shield](https://gitdiagram.com/rohithranp-collab/upi-shield/diagram.png)](https://gitdiagram.com/rohithranp-collab/upi-shield?utm_source=readme&utm_medium=picture)


[![Architecture diagram](https://gitdiagram.com/diagram-badge.svg)](https://gitdiagram.com/rohithranp-collab/upi-shield?utm_source=readme&utm_medium=badge)

<img width="4880" height="6112" alt="rohithranp-collab-upi-shield-diagram" src="https://github.com/user-attachments/assets/2674d5c4-3c21-40c6-bfc8-052b5eadab71" />

---

## 📞 Real-World Indian UPI Fraud Helplines
> **Demo Notice:** All transactions, risk scores, model metrics, and mock wallet balances in UPI Shield are **synthetic demo data only** and do not represent real banking traffic, real-world fraud accuracy, or real money protected.

If you encounter real UPI fraud, **never share your UPI PIN or OTP**:
- Call the **National Cyber Crime Helpline: 1930** immediately.
- Report online at **[https://cybercrime.gov.in](https://cybercrime.gov.in)**.
