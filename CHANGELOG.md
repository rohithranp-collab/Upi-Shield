# Changelog — UPI Shield Frontend Redesign

All notable improvements made during the production-grade fintech UI upgrade while keeping plain HTML5, CSS3, vanilla JavaScript, Chart.js (CDN), the existing FastAPI backend, `API_BASE`, Demo Mode fallback, and honest educational prototype disclosures intact.

## 1. Design System & Theming (`frontend/style.css`)
- **CSS Variable Token System:** Consolidated colors, spacing (8px scale), radii (`16px` cards, `12px` inputs), shadows, glows, typography (`Inter` + `JetBrains Mono`), and transition timings in `:root`.
- **Dark Fintech Aesthetic:** Deep navy/near-black canvas (`#070B14` to `#0D1526`) with subtle radial gradient mesh, faint animated technical grid, translucent glassmorphism cards (`backdrop-filter: blur`), neon teal (`#00E5C3`) and electric blue (`#3B82F6`) accents, and glow-matched risk tokens (Green `#22C55E` Approve, Amber `#F59E0B` Verify, Red `#EF4444` Block).
- **Light Theme Variant:** Clean, toned-down light mode persisted in `localStorage` inside `try/catch` blocks while preserving WCAG AA contrast across cards, charts, inputs, and inline SVG diagrams.
- **Motion & Accessibility:** Added `@media (prefers-reduced-motion: reduce)` support to disable animations and moving background grids, plus keyboard focus outlines and `aria-live` announcements.

## 2. Global Navigation, Chrome & Micro-Interactions (`frontend/app.js`, all HTML pages)
- **Sticky Glass Navbar:** Glowing inline SVG shield logo, active-route underline glow, language selector (`EN / HI / KN`), theme toggle, and a live connection pill (**Live** green when backend responds, **Demo mode** blue when offline).
- **Mobile-First Navigation:** Collapsible hamburger menu plus a fixed mobile bottom navigation bar (`Pay`, `Checker`, `Dashboard`, `Assistant`) at `<= 820px`.
- **Shared Footer:** Displays the project name, `"Educational prototype - no real money moves"`, `1930` cyber crime helpline, `cybercrime.gov.in` link, one-click **Reset demo data**, and a **`?` keyboard shortcuts** modal trigger.
- **Floating AI Safety Assistant:** Glowing launcher opening a smooth slide-in chat panel with suggested question chips, animated typing indicator, multilingual replies, and strict refusal to ask for real PINs/OTPs.
- **Feedback Polish:** Added toast notification stack (`success`, `warning`, `error`), skeleton loaders, friendly empty states, inline form validation, and an inline SVG shield favicon across all pages (eliminating `/favicon.ico` 404s).

## 3. Page-by-Page Upgrades
- **Landing (`frontend/index.html`):** Bold animated-gradient hero (`"Stop UPI fraud before the money moves"`), glowing `"Try Live Demo"` and `"Guided Demo (3 Steps)"` CTAs, auto-cycling Approve / Verify / Block mini-demo card, 3-step pipeline strip, animated stat counters backed by real backend/demo metrics, and module cards.
- **Simulated UPI Pay (`frontend/pay.html`):** Phone-style UPI payment card with ₹50,000 mock wallet, quick-contact avatar chips, smooth Scan QR / UPI ID / Mobile tabs, large keypad-style amount input + quick chips, animated **AI Security Check** scanning shield before risk gauge reveal, animated Approve checkmark + receipt + `upi://pay` deep link, Verify **6-box OTP** input with 60s countdown (`demo OTP: 123456`), Block warning screen with safety advice, **Generate My QR** modal, and interactive **Guided Demo** walkthrough (`pay.html?guided=1`).
- **Live Transaction Checker (`frontend/checker.html`):** Four risk-coded glowing preset cards (Normal payment, Fake collect request, Suspicious QR payment, Account takeover), animated risk gauge, TreeSHAP top reasons, expandable `"Why was this flagged?"` plain-language AI explanation, and simulated OTP flow.
- **Real-Time Monitoring Dashboard (`frontend/dashboard.html`):** Sparkline KPI cards with trend badges, `3D / 7D / 14D` time-range filter chips, themed Chart.js charts (gradient fills, crisp dark/light tooltips), and a 4-second live synthetic stream with explicit Loading, Active, Paused, and Error states.
- **Fraud Analyst Panel (`frontend/analyst.html`):** Preserved server-enforced Admin Sign-In bar, added sortable table headers (Time, Amount, Risk), channel & decision filters, a slide-in **Case Details Side Drawer** with one-click Confirm Fraud / Mark Genuine and copyable AI Case Summary, plus Before vs. After Retraining Demo metrics.
- **Model Performance (`frontend/performance.html`):** Animated count-up cards for Precision, Recall, F1-Score, and ROC-AUC, Confusion Matrix heatmap, themed ROC curve and Feature Importance bar chart, SMOTE vs. Class-Weighting table, and Accuracy Paradox callout.
- **Scam Message Analyzer (`frontend/scam-analyzer.html`):** Four quick-fill scam/genuine presets, structured verdict badge (`Safe / Suspicious / Scam`), animated confidence bar, highlighted red-flag phrases inside privacy-masked text, red-flag breakdown, and actionable advice.
- **How It Works & About (`frontend/about.html`):** Clean, animated inline SVG architecture diagram (Payment Request -> Feature Extraction -> XGBoost + Isolation Forest -> Risk Score -> Decision Engine -> Approve/Verify/Block -> LLM Explanation & Closed-Loop Feedback + Scam Analyzer branch), real-world Indian fraud defense comparison (NPCI FRM, RBI MuleHunter.AI, payment-app checks), and project objectives.

## 4. Performance, i18n & Verification
- **Performance:** Shared `style.css` and `app.js` with zero duplicated code; inline SVG icons; `defer` loading of Chart.js, `html5-qrcode`, and `qrcodejs` only on pages that use them; 4-second GET response cache; `debounce` and `throttle` helpers; transform/opacity-only animations.
- **Multilingual (`EN / HI / KN`):** Centralized `I18N` dictionary and `t(key)` helper translating navigation, hero, headers, banners, status pills, and controls across English, Hindi, and Kannada.
- **Verified:** Tested via headless Chrome in both **Live Mode** (FastAPI running on `:8000`) and **Demo Mode** (backend stopped, static server on `:5500`), across **360px**, **768px**, and **1280px** widths and both **Dark** and **Light** themes with zero console errors, zero uncaught exceptions, zero failed requests, and zero horizontal overflow.
