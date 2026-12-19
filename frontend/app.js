/**
 * UPI Shield — Shared Frontend Application Logic (Plain Vanilla JS, No Build Tools)
 *
 * Architecture highlights (easy to explain in a viva/demo):
 * - Single API_BASE constant: targets http://localhost:8000 locally/file:// and same-origin on Vercel.
 * - Automatic Demo Mode fallback when backend is unreachable, while honestly surfacing real HTTP errors
 *   (401 auth required, 429 rate limit, 503 DB unconfigured) when a live backend responds.
 * - Full EN / HI / KN multilingual UI + AI responses via t(key) & data-i18n.
 * - Theme persistence (dark fintech default + clean light variant) wrapped safely in try/catch.
 * - Shared components injected once: Mobile Bottom Nav, AI Safety Assistant, Toast Stack, Shortcuts Modal.
 */

const API_BASE =
  window.location.protocol === "file:" ||
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
    ? "http://localhost:8000"
    : "";

// ---------------------------------------------------------------------------
// Safe Storage, Reduced-Motion & Performance Helpers
// ---------------------------------------------------------------------------

function safeStorageGet(store, key, fallback = null) {
  try {
    const val = store.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function safeStorageSet(store, key, value) {
  try {
    store.setItem(key, value);
  } catch {
    // Ignore storage quota / private-browsing errors cleanly
  }
}

function safeStorageRemove(store, key) {
  try {
    store.removeItem(key);
  } catch {}
}

function prefersReducedMotion() {
  try {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function debounce(fn, wait = 260) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

function throttle(fn, limit = 180) {
  let waiting = false;
  return (...args) => {
    if (waiting) return;
    waiting = true;
    fn(...args);
    setTimeout(() => {
      waiting = false;
    }, limit);
  };
}

// ---------------------------------------------------------------------------
// Multilingual UI Translations (English, Hindi, Kannada)
// ---------------------------------------------------------------------------

const I18N = {
  en: {
    nav_home: "Home",
    nav_pay: "Pay",
    nav_checker: "Live Checker",
    nav_dashboard: "Dashboard",
    nav_analyst: "Analyst Panel",
    nav_metrics: "Model Metrics",
    nav_scam: "Scam Analyzer",
    nav_about: "How It Works",
    status_live: "Live",
    status_demo: "Demo mode",
    demo_banner: "Demo mode: showing sample results. Run the backend locally for live ML scoring.",
    retry_live: "Retry Live",
    sim_pay_notice: "Demo mode: simulated payments, no real money is moved.",
    never_pin_note: "Never enter a real UPI PIN, bank password, or real OTP.",
    hero_badge: "Pre-Settlement Hybrid ML · XGBoost + Isolation Forest + Explainable AI",
    hero_headline: "Stop UPI fraud before the money moves",
    hero_desc:
      "UPI Shield scores every simulated payment in real time before funds leave the wallet — combining supervised XGBoost with Isolation Forest anomaly detection to catch fake collect requests, malicious QR codes, and account takeovers while keeping genuine payments fast.",
    cta_try_demo: "Try Live Demo",
    cta_guided: "Guided Demo (3 Steps)",
    cta_dashboard: "View Dashboard",
    honest_prototype_note: "Educational prototype using synthetic demo data — no real bank accounts or real money move.",
    stat_total_tx: "Synthetic Demo Transactions",
    stat_blocked: "Simulated Frauds Blocked",
    stat_funds: "Simulated Funds Blocked (Demo)",
    stat_auc: "Synthetic Test ROC-AUC (Demo)",
    stat_synthetic_note: "Generated synthetic dataset",
    stat_before_settle: "Stopped before simulated debit",
    no_real_money_short: "Demo data — no real money",
    stat_holdout: "Held-out 20% synthetic test split",
    how_3_steps: "How UPI Shield Works in 3 Steps",
    how_3_sub: "Every simulated payment is scored before funds move — with transparent reasons instead of black-box blocks.",
    step1_title: "Capture & Extract Signals",
    step1_desc: "Parses receiver UPI ID, account age, spend ratio vs. user average, channel (QR/Collect/Link), device, city, and velocity.",
    step2_title: "Hybrid ML Risk Scoring",
    step2_desc: "Combines 70% SMOTE-XGBoost probability with 30% Isolation Forest anomaly detection into a calibrated 0–100 score.",
    step3_title: "Act & Explain Clearly",
    step3_desc: "Approves low risk (<30), requests mock OTP on medium risk (30–70), or blocks high risk (>70) with plain-language reasons.",
    explore_modules: "Explore Every Security Module",
    explore_sub: "Built with plain HTML5, CSS3, Vanilla JS, Chart.js, FastAPI, XGBoost, and Isolation Forest.",
    footer_proto: "Educational prototype - no real money moves",
    footer_helpline: "Report real UPI fraud:",
    reset_demo_btn: "Reset demo data",
    wallet_tag: "SIMULATED DEMO WALLET · NO REAL MONEY",
    generate_my_qr: "Generate My QR",
    reset_wallet: "Reset Demo (₹50,000)",
    pay_title: "Send Simulated UPI Payment",
    pay_sub: "AI checks every payment before simulated funds move.",
    tab_qr: "Scan QR",
    tab_upi: "UPI ID",
    tab_phone: "Mobile Number",
    pay_submit_btn: "Check Fraud Risk & Pay (Simulated)",
    ai_security_check: "AI Security Check",
    checker_title: "Live UPI Transaction Checker",
    checker_sub: "Pick one of the 4 glowing preset scenarios or tweak any transaction parameter to inspect the hybrid ML risk score and TreeSHAP reasons.",
    score_tx_btn: "Score Transaction Risk",
    dash_title: "Real-Time Monitoring Dashboard",
    dash_sub: "Live synthetic transaction stream (every 4s), Pay & Checker events, sparkline KPIs, and interactive fraud analytics.",
    analyst_title: "Fraud Analyst Review & Retraining Demo",
    analyst_sub: "Click any row to open the Case Details side drawer, confirm Fraud or Genuine labels, generate copyable AI case summaries, and run retraining-demo metrics.",
    perf_title: "ML Model Performance (Synthetic Demo Data)",
    scam_title: "AI Scam Message Analyzer",
    scam_sub: "Paste a suspicious SMS, WhatsApp forward, email, or UPI collect note to detect scam patterns, highlight red-flag phrases, and get advice in English, Hindi, or Kannada.",
    analyze_msg_btn: "Analyze Message",
    about_title: "How UPI Shield Works & Architecture",
    about_sub: "An honest, open educational prototype separating deterministic ML fraud decisions from the multilingual LLM explanation layer.",
  },
  hi: {
    nav_home: "होम",
    nav_pay: "भुगतान (Pay)",
    nav_checker: "लाइव चेकर",
    nav_dashboard: "डैशबोर्ड",
    nav_analyst: "एनालिस्ट पैनल",
    nav_metrics: "मॉडल मेट्रिक्स",
    nav_scam: "स्कैम विश्लेषक",
    nav_about: "कैसे काम करता है",
    status_live: "लाइव",
    status_demo: "डेमो मोड",
    demo_banner: "डेमो मोड: नमूना परिणाम दिखाए जा रहे हैं। लाइव ML स्कोरिंग के लिए बैकएंड लोकल चलाएं।",
    retry_live: "लाइव पुनः प्रयास करें",
    sim_pay_notice: "डेमो मोड: सिम्युलेटेड भुगतान, कोई असली पैसा ट्रांसफर नहीं होता।",
    never_pin_note: "कभी भी असली UPI PIN, बैंक पासवर्ड या असली OTP दर्ज न करें।",
    hero_badge: "प्री-सेटलमेंट हाइब्रिड ML · XGBoost + Isolation Forest + AI स्पष्टीकरण",
    hero_headline: "पैसा जाने से पहले UPI धोखाधड़ी रोकें",
    hero_desc:
      "UPI Shield हर सिम्युलेटेड भुगतान का पैसा कटने से पहले रियल-टाइम जोखिम स्कोर निकालता है — फर्जी कलेक्ट रिक्वेस्ट, संदिग्ध QR और अकाउंट टेकओवर को रोकने के लिए।",
    cta_try_demo: "लाइव डेमो आज़माएं",
    cta_guided: "गाइडेड डेमो (3 चरण)",
    cta_dashboard: "डैशबोर्ड देखें",
    honest_prototype_note: "शैक्षणिक प्रोटोटाइप (सिंथेटिक डेमो डेटा) — कोई असली बैंक खाता या असली पैसा नहीं।",
    stat_total_tx: "सिंथेटिक डेमो लेनदेन",
    stat_blocked: "रोके गए सिम्युलेटेड फ्रॉड",
    stat_funds: "रोकी गई डेमो राशि",
    stat_auc: "सिंथेटिक टेस्ट ROC-AUC",
    stat_synthetic_note: "सिंथेटिक डेटासेट",
    stat_before_settle: "डेमो डेबिट से पहले रोका गया",
    no_real_money_short: "डेमो डेटा — असली पैसा नहीं",
    stat_holdout: "20% सिंथेटिक टेस्ट स्प्लिट",
    how_3_steps: "UPI Shield 3 चरणों में कैसे काम करता है",
    how_3_sub: "हर सिम्युलेटेड भुगतान को स्पष्ट कारणों के साथ रियल-टाइम में जांचा जाता है।",
    step1_title: "सिग्नल निकालें",
    step1_desc: "प्राप्तकर्ता UPI ID, खाते की उम्र, खर्च अनुपात, चैनल (QR/Collect), डिवाइस और शहर की जांच।",
    step2_title: "हाइब्रिड ML जोखिम स्कोर",
    step2_desc: "70% SMOTE-XGBoost और 30% Isolation Forest को मिलाकर 0–100 जोखिम स्कोर बनता है।",
    step3_title: "निर्णय और स्पष्ट कारण",
    step3_desc: "कम जोखिम (<30) स्वीकृत, मध्यम (30–70) मॉक OTP जांच, और उच्च (>70) तुरंत ब्लॉक।",
    explore_modules: "सभी सुरक्षा मॉड्यूल देखें",
    explore_sub: "सादा HTML5, CSS3, Vanilla JS, Chart.js, FastAPI और XGBoost पर निर्मित।",
    footer_proto: "शैक्षणिक प्रोटोटाइप - कोई असली पैसा नहीं चलता",
    footer_helpline: "असली UPI धोखाधड़ी रिपोर्ट करें:",
    reset_demo_btn: "डेमो डेटा रीसेट करें",
    wallet_tag: "सिम्युलेटेड डेमो वॉलेट · कोई असली पैसा नहीं",
    generate_my_qr: "मेरा QR बनाएं",
    reset_wallet: "डेमो रीसेट (₹50,000)",
    pay_title: "सिम्युलेटेड UPI भुगतान भेजें",
    pay_sub: "AI हर भुगतान की पहले जांच करता है।",
    tab_qr: "QR स्कैन",
    tab_upi: "UPI ID",
    tab_phone: "मोबाइल नंबर",
    pay_submit_btn: "जोखिम जांचें और भुगतान करें (डेमो)",
    ai_security_check: "AI सुरक्षा जांच",
    checker_title: "लाइव UPI लेनदेन चेकर",
    checker_sub: "4 प्रीसेट परिदृश्य चुनें या किसी भी पैरामीटर को बदलकर रियल-टाइम जोखिम स्कोर देखें।",
    score_tx_btn: "लेनदेन जोखिम जांचें",
    dash_title: "रियल-टाइम मॉनिटरिंग डैशबोर्ड",
    dash_sub: "हर 4 सेकंड में सिंथेटिक लाइव स्ट्रीम, KPI और इंटरैक्टिव चार्ट।",
    analyst_title: "फ्रॉड एनालिस्ट समीक्षा और रिट्रेनिंग डेमो",
    analyst_sub: "विवरण देखने के लिए किसी भी पंक्ति पर क्लिक करें और एनालिस्ट एडमिन के रूप में साइन इन करें।",
    perf_title: "ML मॉडल प्रदर्शन (सिंथेटिक डेमो डेटा)",
    scam_title: "AI स्कैम संदेश विश्लेषक",
    scam_sub: "संदिग्ध SMS या WhatsApp संदेश पेस्ट करें और धोखाधड़ी के संकेत पहचानें।",
    analyze_msg_btn: "संदेश का विश्लेषण करें",
    about_title: "UPI Shield कैसे काम करता है और आर्किटेक्चर",
    about_sub: "ML फ्रॉड निर्णय और बहुभाषी LLM स्पष्टीकरण परत को अलग रखने वाला खुला प्रोटोटाइप।",
  },
  kn: {
    nav_home: "ಮುಖಪುಟ",
    nav_pay: "ಪಾವತಿ (Pay)",
    nav_checker: "ಲೈವ್ ಚೆಕರ್",
    nav_dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    nav_analyst: "ವಿಶ್ಲೇಷಕ ಪ್ಯಾನೆಲ್",
    nav_metrics: "ಮಾದರಿ ಮೆಟ್ರಿಕ್ಸ್",
    nav_scam: "ವಂಚನೆ ವಿಶ್ಲೇಷಕ",
    nav_about: "ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ",
    status_live: "ಲೈವ್",
    status_demo: "ಡೆಮೊ ಮೋಡ್",
    demo_banner: "ಡೆಮೊ ಮೋಡ್: ಮಾದರಿ ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಲಾಗುತ್ತಿದೆ. ಲೈವ್ ML ಸ್ಕೋರಿಂಗ್‌ಗಾಗಿ ಬ್ಯಾಕೆಂಡ್ ಚಲಾಯಿಸಿ.",
    retry_live: "ಲೈವ್ ಮರುಪ್ರಯತ್ನಿಸಿ",
    sim_pay_notice: "ಡೆಮೊ ಮೋಡ್: ಸಿಮ್ಯುಲೇಟೆಡ್ ಪಾವತಿಗಳು, ನಿಜವಾದ ಹಣ ವರ್ಗಾವಣೆ ಆಗುವುದಿಲ್ಲ.",
    never_pin_note: "ನಿಜವಾದ UPI PIN, ಬ್ಯಾಂಕ್ ಪಾಸ್‌ವರ್ಡ್ ಅಥವಾ ನಿಜವಾದ OTP ಎಂದಿಗೂ ನಮೂದಿಸಬೇಡಿ.",
    hero_badge: "ಪೂರ್ವ-ಪಾವತಿ ಹೈಬ್ರಿಡ್ ML · XGBoost + Isolation Forest + AI ವಿವರಣೆ",
    hero_headline: "ಹಣ ಹೋಗುವ ಮೊದಲೇ UPI ವಂಚನೆಯನ್ನು ತಡೆಯಿರಿ",
    hero_desc:
      "UPI Shield ಪ್ರತಿ ಸಿಮ್ಯುಲೇಟೆಡ್ ಪಾವತಿಯನ್ನು ಹಣ ಕಡಿತವಾಗುವ ಮೊದಲೇ ರಿಯಲ್-ಟೈಮ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸುತ್ತದೆ — ನಕಲಿ ಕಲೆಕ್ಟ್ ವಿನಂತಿಗಳು, ವಂಚನೆ QR ಮತ್ತು ಖಾತೆ ಹ್ಯಾಕ್ ತಡೆಯಲು.",
    cta_try_demo: "ಲೈವ್ ಡೆಮೊ ಪ್ರಯತ್ನಿಸಿ",
    cta_guided: "ಮಾರ್ಗದರ್ಶಿ ಡೆಮೊ (3 ಹಂತ)",
    cta_dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ನೋಡಿ",
    honest_prototype_note: "ಶೈಕ್ಷಣಿಕ ಪ್ರೋಟೋಟೈಪ್ (ಸಿಂಥೆಟಿಕ್ ಡೆಮೊ ಡೇಟಾ) — ನಿಜವಾದ ಬ್ಯಾಂಕ್ ಅಥವಾ ಹಣವಿಲ್ಲ.",
    stat_total_tx: "ಸಿಂಥೆಟಿಕ್ ಡೆಮೊ ವಹಿವಾಟುಗಳು",
    stat_blocked: "ತಡೆದ ಸಿಮ್ಯುಲೇಟೆಡ್ ವಂಚನೆಗಳು",
    stat_funds: "ತಡೆದ ಡೆಮೊ ಮೊತ್ತ",
    stat_auc: "ಸಿಂಥೆಟಿಕ್ ಟೆಸ್ಟ್ ROC-AUC",
    stat_synthetic_note: "ಸಿಂಥೆಟಿಕ್ ಡೇಟಾಸೆಟ್",
    stat_before_settle: "ಡೆಮೊ ಪಾವತಿಗೆ ಮುನ್ನ ತಡೆಯಲಾಗಿದೆ",
    no_real_money_short: "ಡೆಮೊ ಡೇಟಾ — ನಿಜವಾದ ಹಣವಲ್ಲ",
    stat_holdout: "20% ಸಿಂಥೆಟಿಕ್ ಟೆಸ್ಟ್ ವಿಭಾಗ",
    how_3_steps: "UPI Shield 3 ಹಂತಗಳಲ್ಲಿ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ",
    how_3_sub: "ಪ್ರತಿ ಸಿಮ್ಯುಲೇಟೆಡ್ ಪಾವತಿಗೂ ಸ್ಪಷ್ಟ ಕಾರಣಗಳೊಂದಿಗೆ ಅಪಾಯದ ಅಂಕ ನೀಡಲಾಗುತ್ತದೆ.",
    step1_title: "ಸಿಗ್ನಲ್ ಸಂಗ್ರಹಣೆ",
    step1_desc: "ಪಡೆಯುವವರ UPI ID, ಖಾತೆಯ ವಯಸ್ಸು, ವೆಚ್ಚ ಅನುಪಾತ, ಚಾನೆಲ್ (QR/Collect), ಸಾಧನ ಮತ್ತು ನಗರ ಪರಿಶೀಲನೆ.",
    step2_title: "ಹೈಬ್ರಿಡ್ ML ಸ್ಕೋರಿಂಗ್",
    step2_desc: "70% SMOTE-XGBoost ಮತ್ತು 30% Isolation Forest ಸೇರಿ 0–100 ಅಪಾಯದ ಅಂಕ ಲೆಕ್ಕಹಾಕುತ್ತದೆ.",
    step3_title: "ನಿರ್ಧಾರ ಮತ್ತು ವಿವರಣೆ",
    step3_desc: "ಕಡಿಮೆ ಅಪಾಯ (<30) ಅನುಮೋದನೆ, ಮಧ್ಯಮ (30–70) ಮಾಕ್ OTP, ಹೆಚ್ಚು (>70) ತಕ್ಷಣ ತಡೆಹಿಡಿಯಲಾಗುತ್ತದೆ.",
    explore_modules: "ಎಲ್ಲಾ ಭದ್ರತಾ ಮಾಡ್ಯೂಲ್‌ಗಳನ್ನು ನೋಡಿ",
    explore_sub: "HTML5, CSS3, Vanilla JS, Chart.js, FastAPI ಮತ್ತು XGBoost ನಲ್ಲಿ ನಿರ್ಮಿಸಲಾಗಿದೆ.",
    footer_proto: "ಶೈಕ್ಷಣಿಕ ಪ್ರೋಟೋಟೈಪ್ - ನಿಜವಾದ ಹಣ ಚಲಿಸುವುದಿಲ್ಲ",
    footer_helpline: "ನಿಜವಾದ UPI ವಂಚನೆ ವರದಿ:",
    reset_demo_btn: "ಡೆಮೊ ಡೇಟಾ ಮರುಹೊಂದಿಸಿ",
    wallet_tag: "ಸಿಮ್ಯುಲೇಟೆಡ್ ಡೆಮೊ ವಾಲೆಟ್ · ನಿಜವಾದ ಹಣವಲ್ಲ",
    generate_my_qr: "ನನ್ನ QR ರಚಿಸಿ",
    reset_wallet: "ಡೆಮೊ ಮರುಹೊಂದಿಸಿ (₹50,000)",
    pay_title: "ಸಿಮ್ಯುಲೇಟೆಡ್ UPI ಪಾವತಿ ಕಳುಹಿಸಿ",
    pay_sub: "ಹಣ ಕಡಿತವಾಗುವ ಮೊದಲೇ AI ಪ್ರತಿ ಪಾವತಿಯನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ.",
    tab_qr: "QR ಸ್ಕ್ಯಾನ್",
    tab_upi: "UPI ID",
    tab_phone: "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ",
    pay_submit_btn: "ಅಪಾಯ ಪರಿಶೀಲಿಸಿ & ಪಾವತಿಸಿ (ಡೆಮೊ)",
    ai_security_check: "AI ಭದ್ರತಾ ತಪಾಸಣೆ",
    checker_title: "ಲೈವ್ UPI ವಹಿವಾಟು ಚೆಕರ್",
    checker_sub: "4 ಪ್ರೀಸೆಟ್ ಸನ್ನಿವೇಶಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ವಿವರಗಳನ್ನು ಬದಲಾಯಿಸಿ ಅಪಾಯದ ಅಂಕ ನೋಡಿ.",
    score_tx_btn: "ವಹಿವಾಟು ಅಪಾಯ ಪರಿಶೀಲಿಸಿ",
    dash_title: "ರಿಯಲ್-ಟೈಮ್ ಮಾನಿಟರಿಂಗ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    dash_sub: "ಪ್ರತಿ 4 ಸೆಕೆಂಡ್‌ಗೆ ಸಿಂಥೆಟಿಕ್ ಲೈವ್ ಫೀಡ್, KPI ಮತ್ತು ಚಾರ್ಟ್‌ಗಳು.",
    analyst_title: "ವಂಚನೆ ವಿಶ್ಲೇಷಕ ಪ್ಯಾನೆಲ್ & ಮರು-ತರಬೇತಿ ಡೆಮೊ",
    analyst_sub: "ವಿವರಗಳನ್ನು ನೋಡಲು ಯಾವುದೇ ಸಾಲನ್ನು ಕ್ಲಿಕ್ ಮಾಡಿ ಮತ್ತು ವಿಶ್ಲೇಷಕ ಅಡ್ಮಿನ್ ಆಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ.",
    perf_title: "ML ಮಾದರಿ ಕಾರ್ಯಕ್ಷಮತೆ (ಸಿಂಥೆಟಿಕ್ ಡೆಮೊ ಡೇಟಾ)",
    scam_title: "AI ವಂಚನೆ ಸಂದೇಶ ವಿಶ್ಲೇಷಕ",
    scam_sub: "ಅನುಮಾನಾಸ್ಪದ SMS ಅಥವಾ WhatsApp ಸಂದೇಶವನ್ನು ಅಂಟಿಸಿ ವಂಚನೆಯ ಲಕ್ಷಣಗಳನ್ನು ಗುರುತಿಸಿ.",
    analyze_msg_btn: "ಸಂದೇಶ ವಿಶ್ಲೇಷಿಸಿ",
    about_title: "UPI Shield ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ & ವಿನ್ಯಾಸ",
    about_sub: "ML ವಂಚನೆ ನಿರ್ಧಾರ ಮತ್ತು ಬಹುಭಾಷಾ LLM ವಿವರಣೆಯನ್ನು ಬೇರ್ಪಡಿಸುವ ಮುಕ್ತ ಪ್ರೋಟೋಟೈಪ್.",
  },
};

function t(key) {
  const dict = I18N[STATE.lang] || I18N.en;
  return dict[key] || I18N.en[key] || key;
}

function applyTranslations() {
  document.documentElement.lang = STATE.lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });
  updateStatusPillUi();
}

// ---------------------------------------------------------------------------
// Global State, Formatting & Short Response Cache
// ---------------------------------------------------------------------------

const STATE = {
  lang: safeStorageGet(localStorage, "upi_shield_lang", "en"),
  theme: safeStorageGet(localStorage, "upi_shield_theme", "dark"),
  demoMode: false,
  adminAuthenticated: false,
  adminUsername: null,
  adminToken: null,
  charts: {},
  lastCheckerResult: null,
  lastCheckerPayload: null,
  currentOtp: null,
  streamTimer: null,
  streamPaused: false,
  liveEventCount: 0,
  dailyTrendRange: 14,
  cachedStats: null,
};

const GET_CACHE = new Map();
const GET_CACHE_TTL_MS = 4000;

function invalidateApiCache() {
  GET_CACHE.clear();
}

function formatINR(amount) {
  const num = Number(amount || 0);
  return "₹" + num.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

function formatPct(val) {
  return (Number(val || 0) * 100).toFixed(1) + "%";
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shortTime(iso) {
  if (!iso) return "--";
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return String(iso).slice(11, 19);
  }
}

function decisionBadgeHtml(decision) {
  const d = String(decision || "APPROVE").toUpperCase();
  const cls =
    d === "BLOCK" ? "badge-block" : d === "VERIFY" ? "badge-verify" : "badge-approve";
  return `<span class="badge ${cls}">${escapeHtml(d)}</span>`;
}

function maskUpiDemo(upi) {
  const s = String(upi || "user@upi").trim();
  if (!s.includes("@")) return s.slice(0, 2) + "***";
  const [user, bank] = s.split("@");
  return `${user.slice(0, 2)}***@${bank}`;
}

function maskPiiTextDemo(text) {
  return String(text || "")
    .replace(/\b([a-zA-Z0-9._-]{2,})@([a-zA-Z0-9.-]{2,})\b/g, (_, u, d) => `${u.slice(0, 2)}***@${d}`)
    .replace(/(?:\+91[\s-]?)?\b([6-9]\d{9})\b/g, (_, p) => `******${p.slice(-4)}`)
    .replace(/\b(\d{9,18})\b/g, (_, a) => `******${a.slice(-4)}`);
}

/** Accessible toast notifications supporting success, warning, error, and info */
function showToast(message, type = "info") {
  let stack = document.getElementById("upiToastStack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "upiToastStack";
    stack.className = "toast-stack";
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
  }
  const item = document.createElement("div");
  item.className = `toast-item toast-${type}`;
  item.textContent = message;
  stack.appendChild(item);
  setTimeout(() => {
    item.style.opacity = "0";
    item.style.transform = "translateY(-6px)";
    setTimeout(() => item.remove(), 220);
  }, 3200);
}

/** Smooth count-up animation for metrics (skipped when prefers-reduced-motion) */
function animateNumber(el, target, formatter = (v) => Math.round(v).toLocaleString("en-IN")) {
  if (!el || isNaN(target)) return;
  if (prefersReducedMotion()) {
    el.textContent = formatter(target);
    return;
  }
  const duration = 620;
  const start = performance.now();
  function tick(now) {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = formatter(target * eased);
    if (p < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function updateStatusPillUi() {
  const pill = document.getElementById("navStatusPill");
  const txt = document.getElementById("navStatusText");
  if (!pill || !txt) return;
  pill.classList.toggle("is-live", !STATE.demoMode);
  txt.textContent = STATE.demoMode ? t("status_demo") : t("status_live");
}

function setDemoMode(isDemo) {
  STATE.demoMode = Boolean(isDemo);
  const banner = document.getElementById("offlineBanner");
  if (banner) banner.classList.toggle("visible", STATE.demoMode);
  updateStatusPillUi();
}

// ---------------------------------------------------------------------------
// Built-In Demo Mode Data Store & Fallback API Router
// ---------------------------------------------------------------------------

const DEMO_DISCLAIMER = {
  en: "AI explanations are guidance, not a legal or financial verdict.",
  hi: "AI स्पष्टीकरण केवल मार्गदर्शन हैं, कोई कानूनी या वित्तीय निर्णय नहीं।",
  kn: "AI ವಿವರಣೆಗಳು ಕೇವಲ ಮಾರ್ಗದರ್ಶನವಾಗಿದೆ, ಕಾನೂನು ಅಥವಾ ಹಣಕಾಸು ತೀರ್ಪಲ್ಲ.",
};

const DEMO_STORE = {
  seq: 100,
  stats: {
    is_demo_data: true,
    total_transactions: 52011,
    fraud_detected: 970,
    verify_flagged: 249,
    approved_count: 50792,
    flagged_total: 1219,
    fraud_rate_percent: 1.86,
    false_alarm_rate_percent: 0.02,
    amount_saved_inr: 13450495,
    feedback: { total_reviewed: 4, confirmed_fraud: 2, confirmed_genuine: 2 },
    by_tx_type: [
      { tx_type: "COLLECT_REQUEST", total: 3494, blocked: 350, verify: 51, fraud_cases: 360 },
      { tx_type: "P2P", total: 21715, blocked: 347, verify: 99, fraud_cases: 382 },
      { tx_type: "INTENT_LINK", total: 1670, blocked: 167, verify: 27, fraud_cases: 170 },
      { tx_type: "P2M_QR", total: 18540, blocked: 106, verify: 67, fraud_cases: 130 },
      { tx_type: "BILL_PAY", total: 6592, blocked: 0, verify: 5, fraud_cases: 0 },
    ],
    by_hour: [
      { hour: 0, total: 529, blocked: 91 }, { hour: 1, total: 355, blocked: 108 },
      { hour: 2, total: 307, blocked: 87 }, { hour: 3, total: 267, blocked: 69 },
      { hour: 4, total: 354, blocked: 64 }, { hour: 5, total: 637, blocked: 15 },
      { hour: 6, total: 1260, blocked: 20 }, { hour: 7, total: 2359, blocked: 17 },
      { hour: 8, total: 3367, blocked: 12 }, { hour: 9, total: 3860, blocked: 20 },
      { hour: 10, total: 3887, blocked: 12 }, { hour: 11, total: 3493, blocked: 28 },
      { hour: 12, total: 3875, blocked: 27 }, { hour: 13, total: 3475, blocked: 37 },
      { hour: 14, total: 3018, blocked: 17 }, { hour: 15, total: 2982, blocked: 11 },
      { hour: 16, total: 3183, blocked: 20 }, { hour: 17, total: 3449, blocked: 26 },
      { hour: 18, total: 3721, blocked: 37 }, { hour: 19, total: 3388, blocked: 38 },
      { hour: 20, total: 2406, blocked: 32 }, { hour: 21, total: 1042, blocked: 41 },
      { hour: 22, total: 479, blocked: 53 }, { hour: 23, total: 318, blocked: 88 },
    ],
    risk_distribution: [
      { bucket: "0-10", count: 43188 }, { bucket: "10-20", count: 7196 },
      { bucket: "20-30", count: 408 }, { bucket: "30-40", count: 103 },
      { bucket: "40-50", count: 60 }, { bucket: "50-60", count: 47 },
      { bucket: "60-70", count: 39 }, { bucket: "70-80", count: 99 },
      { bucket: "80-90", count: 327 }, { bucket: "90-100", count: 544 },
    ],
    daily_trend: [
      { day: "2026-12-03", total: 3617, blocked: 67, verify: 14 },
      { day: "2026-12-04", total: 3700, blocked: 71, verify: 15 },
      { day: "2026-12-05", total: 3592, blocked: 76, verify: 21 },
      { day: "2026-12-06", total: 3722, blocked: 70, verify: 14 },
      { day: "2026-12-07", total: 3711, blocked: 76, verify: 19 },
      { day: "2026-12-08", total: 3704, blocked: 80, verify: 20 },
      { day: "2026-12-09", total: 3777, blocked: 48, verify: 11 },
      { day: "2026-12-10", total: 3642, blocked: 65, verify: 18 },
      { day: "2026-12-11", total: 3720, blocked: 58, verify: 22 },
      { day: "2026-12-12", total: 3741, blocked: 68, verify: 22 },
      { day: "2026-12-13", total: 3769, blocked: 74, verify: 15 },
      { day: "2026-12-14", total: 3752, blocked: 53, verify: 24 },
      { day: "2026-12-15", total: 3766, blocked: 83, verify: 18 },
      { day: "2026-12-16", total: 3798, blocked: 81, verify: 16 },
    ],
  },
  metrics: {
    is_demo_data: true,
    trained_at: "2026-12-16T18:30:00",
    dataset_size: 52004,
    train_size: 41635,
    test_size: 10401,
    fraud_rate_percent: 2.0,
    feedback_samples_used: 4,
    hybrid: {
      precision: 0.933,
      recall: 0.9375,
      f1_score: 0.9353,
      roc_auc: 0.9991,
      pr_auc: 0.9801,
      accuracy: 0.9974,
      confusion_matrix: { tn: 10179, fp: 14, fn: 13, tp: 195 },
      roc_curve: {
        fpr: [0.0, 0.0001, 0.0002, 0.0006, 0.0008, 0.001, 0.002, 0.0026, 0.0033, 0.0088, 0.0193, 0.0395, 0.15, 0.45, 0.75, 1.0],
        tpr: [0.0, 0.8269, 0.8558, 0.899, 0.9183, 0.9327, 0.9375, 0.9567, 0.9712, 0.9808, 0.9856, 0.9952, 1.0, 1.0, 1.0, 1.0],
      },
    },
    comparison: {
      smote_xgboost: {
        name: "SMOTE + XGBoost",
        precision: 0.9242,
        recall: 0.9375,
        f1_score: 0.9308,
        roc_auc: 0.9996,
        pr_auc: 0.9843,
        roc_curve: {
          fpr: [0.0, 0.001, 0.0046, 0.02, 0.197, 0.45, 0.75, 1.0],
          tpr: [0.0, 0.92, 0.976, 0.992, 1.0, 1.0, 1.0, 1.0],
        },
      },
      class_weighted_xgboost: {
        name: "Class-Weighted XGBoost (scale_pos_weight=48.0)",
        precision: 0.7992,
        recall: 0.976,
        f1_score: 0.8788,
        roc_auc: 0.9996,
        pr_auc: 0.9828,
      },
    },
    feature_importance: [
      { feature: "receiver_age_days", label: "Receiver Account Age", importance: 0.5714 },
      { feature: "tx_type", label: "Transaction Type (Collect / QR / Link)", importance: 0.1083 },
      { feature: "amount_ratio", label: "Amount vs. User Average Ratio", importance: 0.1014 },
      { feature: "city", label: "Transaction City", importance: 0.0843 },
      { feature: "is_night", label: "Late-Night Transaction (11 PM - 4 AM)", importance: 0.0307 },
      { feature: "is_new_receiver", label: "New / First-Time Receiver", importance: 0.0248 },
      { feature: "device_type", label: "Device Platform", importance: 0.0227 },
      { feature: "amount", label: "Transaction Amount", importance: 0.0198 },
      { feature: "failed_pin_attempts", label: "Recent Failed PIN Attempts", importance: 0.0128 },
      { feature: "tx_count_1h", label: "1-Hour Transaction Velocity", importance: 0.0089 },
    ],
    accuracy_paradox: {
      dummy_all_genuine_accuracy: 0.98,
      dummy_fraud_recall: 0.0,
      explanation:
        "Because only 2.0% of UPI transactions are fraudulent, a useless model that approves EVERYTHING still achieves 98.0% accuracy while catching 0% of fraud! Therefore, UPI Shield evaluates Precision, Recall, F1-Score, PR-AUC, and ROC-AUC instead of relying on accuracy.",
    },
    retrain_history: [],
  },
  transactions: [
    {
      id: "DEMO-904821",
      timestamp: new Date(Date.now() - 45 * 1000).toISOString(),
      sender_upi: "aarav.sharma@okhdfcbank",
      receiver_upi: "fast.transfer77@ibl",
      amount: 48000,
      user_avg_amount: 2000,
      amount_ratio: 24.0,
      tx_type: "P2P",
      device_type: "Web_Emulator",
      city: "Unknown/VPN",
      hour: 3,
      risk_score: 0.99,
      xgb_prob: 1.0,
      anomaly_score: 0.97,
      decision: "BLOCK",
      source: "live_checker",
      reasons: [
        "Amount is 24.0x above user average (₹48,000 vs ₹2,000 avg)",
        "New receiver never paid before (UPI account only 2 days old)",
        "Suspicious Web Emulator / non-standard device fingerprint",
        "Unusual late-night transaction hour (3:00 AM)",
      ],
      analyst_label: null,
    },
    {
      id: "DEMO-904819",
      timestamp: new Date(Date.now() - 180 * 1000).toISOString(),
      sender_upi: "diya.patel@okicici",
      receiver_upi: "kyc.update99@ybl",
      amount: 18500,
      user_avg_amount: 1500,
      amount_ratio: 12.3,
      tx_type: "COLLECT_REQUEST",
      device_type: "Android",
      city: "Delhi",
      hour: 22,
      risk_score: 0.94,
      xgb_prob: 0.99,
      anomaly_score: 0.81,
      decision: "BLOCK",
      source: "simulated",
      reasons: [
        "Amount is 12.3x above user average (₹18,500 vs ₹1,500 avg)",
        "Incoming UPI Collect Request (high-risk channel for fake refund/KYC scams)",
        "New receiver never paid before (UPI account only 3 days old)",
      ],
      analyst_label: 1,
    },
    {
      id: "DEMO-904815",
      timestamp: new Date(Date.now() - 420 * 1000).toISOString(),
      sender_upi: "rohan.verma@oksbi",
      receiver_upi: "electro.deals@okicici",
      amount: 6200,
      user_avg_amount: 1800,
      amount_ratio: 3.4,
      tx_type: "P2M_QR",
      device_type: "Android",
      city: "Mumbai",
      hour: 21,
      risk_score: 0.58,
      xgb_prob: 0.7,
      anomaly_score: 0.3,
      decision: "VERIFY",
      source: "simulated_pay",
      reasons: [
        "New receiver never paid before (UPI account only 22 days old)",
        "Amount is 3.4x above user average (₹6,200 vs ₹1,800 avg)",
        "Unverified merchant QR payment with unusual spend pattern",
      ],
      analyst_label: null,
    },
    {
      id: "DEMO-904812",
      timestamp: new Date(Date.now() - 690 * 1000).toISOString(),
      sender_upi: "ananya.iyer@okaxis",
      receiver_upi: "refund.desk24@okaxis",
      amount: 14900,
      user_avg_amount: 1900,
      amount_ratio: 7.8,
      tx_type: "INTENT_LINK",
      device_type: "Android",
      city: "Hyderabad",
      hour: 1,
      risk_score: 0.89,
      xgb_prob: 0.96,
      anomaly_score: 0.73,
      decision: "BLOCK",
      source: "simulated",
      reasons: [
        "Payment initiated via external deep-link / intent URL",
        "Amount is 7.8x above user average (₹14,900 vs ₹1,900 avg)",
        "Unusual late-night transaction hour (1:00 AM)",
      ],
      analyst_label: 1,
    },
    {
      id: "DEMO-904807",
      timestamp: new Date(Date.now() - 960 * 1000).toISOString(),
      sender_upi: "karthik.rao@okhdfcbank",
      receiver_upi: "travel.booking@ybl",
      amount: 7400,
      user_avg_amount: 2400,
      amount_ratio: 3.1,
      tx_type: "P2P",
      device_type: "iOS",
      city: "Pune",
      hour: 19,
      risk_score: 0.44,
      xgb_prob: 0.51,
      anomaly_score: 0.28,
      decision: "VERIFY",
      source: "simulated",
      reasons: [
        "New receiver never paid before by this user",
        "Amount is 3.1x above user average (₹7,400 vs ₹2,400 avg)",
        "Location mismatch detected (Pune differs from usual home city)",
      ],
      analyst_label: 0,
    },
    {
      id: "DEMO-904804",
      timestamp: new Date(Date.now() - 1200 * 1000).toISOString(),
      sender_upi: "sneha.nair@ybl",
      receiver_upi: "cashback.win@ybl",
      amount: 25000,
      user_avg_amount: 1600,
      amount_ratio: 15.6,
      tx_type: "COLLECT_REQUEST",
      device_type: "Android",
      city: "Jaipur",
      hour: 23,
      risk_score: 0.96,
      xgb_prob: 0.99,
      anomaly_score: 0.89,
      decision: "BLOCK",
      source: "simulated",
      reasons: [
        "Amount is 15.6x above user average (₹25,000 vs ₹1,600 avg)",
        "Incoming UPI Collect Request (high-risk channel for fake refund/KYC scams)",
        "Unusual late-night transaction hour (11:00 PM)",
      ],
      analyst_label: null,
    },
    {
      id: "DEMO-904801",
      timestamp: new Date(Date.now() - 1540 * 1000).toISOString(),
      sender_upi: "vikram.singh@okicici",
      receiver_upi: "freshmart@okaxis",
      amount: 450,
      user_avg_amount: 1200,
      amount_ratio: 0.38,
      tx_type: "P2M_QR",
      device_type: "Android",
      city: "Bengaluru",
      hour: 14,
      risk_score: 0.04,
      xgb_prob: 0.018,
      anomaly_score: 0.092,
      decision: "APPROVE",
      source: "simulated",
      reasons: [
        "Known receiver previously paid by this user",
        "Amount (₹450) is within normal spending range (0.4x avg)",
        "Trusted Android device fingerprint matched",
      ],
      analyst_label: 0,
    },
  ],
};

const DEMO_DIRECTORY = [
  { name: "Priya Nair", phone: "9876543210", upi_id: "priya.nair@okhdfcbank", account_age_days: 680, is_known_contact: true, category: "friend", city: "Bengaluru" },
  { name: "Electro Deals Store", phone: "9845123401", upi_id: "electro.deals@okicici", account_age_days: 22, is_known_contact: false, category: "merchant", city: "Mumbai" },
  { name: "Instant Cashback Claim", phone: "9123456700", upi_id: "kyc.reward99@ybl", account_age_days: 2, is_known_contact: false, category: "suspicious", city: "Unknown/VPN" },
  { name: "FreshMart Supermarket", phone: "9880112233", upi_id: "freshmart@okaxis", account_age_days: 920, is_known_contact: true, category: "merchant", city: "Bengaluru" },
  { name: "Rohan Verma", phone: "9811223344", upi_id: "rohan.verma@oksbi", account_age_days: 540, is_known_contact: true, category: "friend", city: "Delhi" },
  { name: "Ananya Iyer", phone: "9840556677", upi_id: "ananya.iyer@okicici", account_age_days: 490, is_known_contact: true, category: "friend", city: "Chennai" },
  { name: "Karthik Rao", phone: "9849001122", upi_id: "karthik.rao@okhdfcbank", account_age_days: 610, is_known_contact: true, category: "friend", city: "Hyderabad" },
  { name: "Sneha Kulkarni", phone: "9822334455", upi_id: "sneha.kulkarni@ybl", account_age_days: 380, is_known_contact: true, category: "friend", city: "Pune" },
  { name: "Vikram Singh", phone: "9829445566", upi_id: "vikram.singh@okaxis", account_age_days: 415, is_known_contact: true, category: "friend", city: "Jaipur" },
  { name: "Meera Joshi", phone: "9825667788", upi_id: "meera.joshi@oksbi", account_age_days: 730, is_known_contact: true, category: "friend", city: "Ahmedabad" },
  { name: "Chai Point Cafe", phone: "9900112244", upi_id: "chai.point@okhdfcbank", account_age_days: 850, is_known_contact: true, category: "merchant", city: "Bengaluru" },
  { name: "Swiggy Instamart", phone: "9988776655", upi_id: "swiggy.pay@okicici", account_age_days: 1120, is_known_contact: true, category: "merchant", city: "Bengaluru" },
  { name: "BESCOM Electricity", phone: "9880998877", upi_id: "bescom.bills@oksbi", account_age_days: 1350, is_known_contact: true, category: "merchant", city: "Bengaluru" },
  { name: "Apollo Pharmacy", phone: "9848223311", upi_id: "apollo.pharmacy@ybl", account_age_days: 990, is_known_contact: true, category: "merchant", city: "Hyderabad" },
  { name: "Aditya Menon", phone: "9745112299", upi_id: "aditya.menon@okhdfcbank", account_age_days: 295, is_known_contact: true, category: "friend", city: "Bengaluru" },
  { name: "Kavya Shetty", phone: "9739887766", upi_id: "kavya.shetty@okicici", account_age_days: 460, is_known_contact: true, category: "friend", city: "Bengaluru" },
  { name: "Siddharth Bose", phone: "9830114422", upi_id: "siddharth.bose@oksbi", account_age_days: 520, is_known_contact: true, category: "friend", city: "Kolkata" },
  { name: "Pooja Reddy", phone: "9866778899", upi_id: "pooja.reddy@okaxis", account_age_days: 310, is_known_contact: true, category: "friend", city: "Hyderabad" },
  { name: "Arjun Das", phone: "9831992211", upi_id: "arjun.das@ybl", account_age_days: 185, is_known_contact: false, category: "friend", city: "Kolkata" },
  { name: "Neha Gupta", phone: "9810773322", upi_id: "neha.gupta@okhdfcbank", account_age_days: 440, is_known_contact: true, category: "friend", city: "Delhi" },
  { name: "Urban Gadget Hub", phone: "9820661199", upi_id: "urban.gadgets@okaxis", account_age_days: 26, is_known_contact: false, category: "merchant", city: "Mumbai" },
  { name: "Quick Travels Desk", phone: "9769441188", upi_id: "quick.travels@ybl", account_age_days: 34, is_known_contact: false, category: "merchant", city: "Pune" },
  { name: "Metro Rail Recharge", phone: "9901223355", upi_id: "metro.card@okicici", account_age_days: 1040, is_known_contact: true, category: "merchant", city: "Bengaluru" },
  { name: "DMart Retail Pay", phone: "9820118844", upi_id: "dmart.store@oksbi", account_age_days: 1200, is_known_contact: true, category: "merchant", city: "Mumbai" },
  { name: "Diya Patel", phone: "9879224466", upi_id: "diya.patel@okhdfcbank", account_age_days: 605, is_known_contact: true, category: "friend", city: "Ahmedabad" },
  { name: "Rahul Sharma", phone: "9910445577", upi_id: "rahul.sharma@oksbi", account_age_days: 275, is_known_contact: false, category: "friend", city: "Lucknow" },
  { name: "KYC Update Helpdesk", phone: "9001122334", upi_id: "kyc.update99@ybl", account_age_days: 3, is_known_contact: false, category: "suspicious", city: "Delhi" },
  { name: "UPI Refund Support", phone: "9004455667", upi_id: "refund.desk24@okaxis", account_age_days: 4, is_known_contact: false, category: "suspicious", city: "Delhi" },
  { name: "Prize Claim Center", phone: "9007788990", upi_id: "prize.claim77@ibl", account_age_days: 2, is_known_contact: false, category: "suspicious", city: "Unknown/VPN" },
  { name: "Fast Transfer Agent", phone: "9009988776", upi_id: "fast.transfer77@ibl", account_age_days: 2, is_known_contact: false, category: "suspicious", city: "Unknown/VPN" },
];

const DEMO_WALLET_KEY = "upi_shield_demo_wallet_v1";

function getDemoWalletState() {
  try {
    const saved = JSON.parse(safeStorageGet(localStorage, DEMO_WALLET_KEY, "null"));
    if (saved && typeof saved.balance === "number") return saved;
  } catch {}
  return {
    is_demo_data: true,
    account_id: "demo_user",
    holder_name: "Aarav Sharma",
    upi_id: "aarav.sharma@okhdfcbank",
    balance: 50000.0,
    starting_balance: 50000.0,
    updated_at: new Date().toISOString(),
    history: [],
  };
}

function saveDemoWalletState(w) {
  safeStorageSet(localStorage, DEMO_WALLET_KEY, JSON.stringify(w));
}

function resetDemoWalletState() {
  const fresh = {
    is_demo_data: true,
    account_id: "demo_user",
    holder_name: "Aarav Sharma",
    upi_id: "aarav.sharma@okhdfcbank",
    balance: 50000.0,
    starting_balance: 50000.0,
    updated_at: new Date().toISOString(),
    history: [],
  };
  saveDemoWalletState(fresh);
  return fresh;
}

function demoFormatHour(h) {
  const hr = Number(h || 0) % 24;
  const suffix = hr < 12 ? "AM" : "PM";
  const h12 = hr % 12 === 0 ? 12 : hr % 12;
  return `${h12}:00 ${suffix}`;
}

function demoPredictTransaction(payload) {
  const amt = Number(payload.amount || 0);
  const avg = Math.max(Number(payload.user_avg_amount || 1200), 1);
  const ratio = Number((amt / avg).toFixed(2));
  const recv = String(payload.receiver_upi || "").toLowerCase();
  const txType = String(payload.tx_type || "P2P").toUpperCase();
  const dev = String(payload.device_type || "Android");
  const city = String(payload.city || "Bengaluru");
  const hour = Number(payload.hour ?? 14);
  const age = Number(payload.receiver_age_days ?? 120);
  const vel = Number(payload.tx_count_1h ?? 1);
  const pins = Number(payload.failed_pin_attempts ?? 0);

  let xgbProb, isoScore, riskScore, decision, reasons;

  if ((recv === "freshmart@okaxis" || recv === "priya.nair@okhdfcbank") && amt <= 1000 && !payload.is_new_receiver) {
    xgbProb = 0.015;
    isoScore = 0.082;
    riskScore = recv === "priya.nair@okhdfcbank" ? 0.02 : 0.04;
    decision = "APPROVE";
    reasons = [
      "Known receiver previously paid by this user",
      `Amount (${formatINR(amt)}) is within normal spending range (${ratio.toFixed(1)}x avg)`,
      `Trusted ${dev} device fingerprint matched`,
    ];
  } else if (recv === "kyc.update99@ybl" && txType === "COLLECT_REQUEST") {
    xgbProb = 0.992;
    isoScore = 0.814;
    riskScore = 0.94;
    decision = "BLOCK";
    reasons = [
      `Amount is ${ratio.toFixed(1)}x above user average (${formatINR(amt)} vs ${formatINR(avg)} avg)`,
      "Incoming UPI Collect Request (high-risk channel for fake refund/KYC scams)",
      `New receiver never paid before (UPI account only ${age} days old)`,
      "1 failed UPI PIN attempt(s) detected prior to this transfer",
      `Location mismatch detected (${city} differs from usual home city)`,
    ];
  } else if (recv === "kyc.reward99@ybl" || (age <= 4 && ratio >= 8)) {
    xgbProb = 0.975;
    isoScore = 0.72;
    riskScore = 0.89;
    decision = "BLOCK";
    reasons = [
      `Amount is ${ratio.toFixed(1)}x above user average (${formatINR(amt)} vs ${formatINR(avg)} avg)`,
      `New receiver never paid before (UPI account only ${age} days old)`,
      "Suspicious cashback/KYC QR pattern flagged by Isolation Forest & XGBoost",
    ];
  } else if (recv === "electro.deals@okicici") {
    xgbProb = 0.701;
    isoScore = 0.298;
    riskScore = 0.58;
    decision = "VERIFY";
    reasons = [
      `New receiver never paid before (UPI account only ${age} days old)`,
      `Amount is ${ratio.toFixed(1)}x above user average (${formatINR(amt)} vs ${formatINR(avg)} avg)`,
      "Unverified merchant QR payment with unusual spend pattern",
    ];
  } else if (recv === "fast.transfer77@ibl" && dev === "Web_Emulator") {
    xgbProb = 0.999;
    isoScore = 0.972;
    riskScore = 0.99;
    decision = "BLOCK";
    reasons = [
      `Amount is ${ratio.toFixed(1)}x above user average (${formatINR(amt)} vs ${formatINR(avg)} avg)`,
      `New receiver never paid before (UPI account only ${age} days old)`,
      "Suspicious Web Emulator / non-standard device fingerprint",
      "Masked IP / Unknown VPN location detected",
      `Unusual late-night transaction hour (${demoFormatHour(hour)})`,
    ];
  } else {
    let score = 0.04;
    const dyn = [];
    if (ratio >= 6) {
      score += 0.34;
      dyn.push(`Amount is ${ratio.toFixed(1)}x above user average (${formatINR(amt)} vs ${formatINR(avg)} avg)`);
    } else if (ratio >= 2.3) {
      score += 0.18;
      dyn.push(`Amount is ${ratio.toFixed(1)}x above user average (${formatINR(amt)} vs ${formatINR(avg)} avg)`);
    }
    if (payload.is_new_receiver) {
      score += age <= 25 ? 0.24 : 0.12;
      dyn.push(age <= 30 ? `New receiver never paid before (UPI account only ${age} days old)` : "New receiver never paid before by this user");
    }
    if (txType === "COLLECT_REQUEST") {
      score += 0.22;
      dyn.push("Incoming UPI Collect Request (high-risk channel for fake refund/KYC scams)");
    } else if (txType === "INTENT_LINK") {
      score += 0.2;
      dyn.push("Payment initiated via external deep-link / intent URL");
    }
    if (payload.is_new_device || dev === "Web_Emulator") {
      score += dev === "Web_Emulator" ? 0.24 : 0.16;
      dyn.push(dev === "Web_Emulator" ? "Suspicious Web Emulator / non-standard device fingerprint" : "Transaction initiated from a new / unrecognized device");
    }
    if (payload.is_location_mismatch || city === "Unknown/VPN") {
      score += 0.14;
      dyn.push(city === "Unknown/VPN" ? "Masked IP / Unknown VPN location detected" : `Location mismatch detected (${city} differs from usual home city)`);
    }
    if (hour <= 4 || hour === 23) {
      score += 0.14;
      dyn.push(`Unusual late-night transaction hour (${demoFormatHour(hour)})`);
    }
    if (vel >= 3) {
      score += 0.12;
      dyn.push(`High transaction velocity (${vel} transfers in the past hour)`);
    }
    if (pins >= 1) {
      score += 0.14;
      dyn.push(`${pins} failed UPI PIN attempt(s) detected prior to this transfer`);
    }
    riskScore = Math.max(0.02, Math.min(0.99, Number(score.toFixed(4))));
    xgbProb = Math.min(0.999, Number((riskScore * 1.06).toFixed(4)));
    isoScore = Math.min(0.98, Number((riskScore * 0.82).toFixed(4)));
    decision = riskScore < 0.3 ? "APPROVE" : riskScore <= 0.7 ? "VERIFY" : "BLOCK";
    reasons =
      decision === "APPROVE"
        ? [
            "Known receiver / low-risk spending behavior matched",
            `Amount (${formatINR(amt)}) fits normal user spending profile`,
            `Trusted ${dev} device and expected city (${city})`,
          ]
        : dyn.slice(0, 5);
    if (reasons.length < 3) reasons.push("Composite ML anomaly score exceeded routine baseline");
  }

  DEMO_STORE.seq += 1;
  const txId = `DEMO-${904820 + DEMO_STORE.seq}`;
  const timestamp = new Date().toISOString();

  if (payload.save_to_db !== false) {
    DEMO_STORE.transactions.unshift({
      id: txId,
      timestamp,
      sender_upi: payload.sender_upi || "aarav.sharma@okhdfcbank",
      receiver_upi: payload.receiver_upi || "merchant@okaxis",
      amount: amt,
      user_avg_amount: avg,
      amount_ratio: ratio,
      tx_type: txType === "QR" ? "P2M_QR" : txType === "UPI_ID" || txType === "PHONE" ? "P2P" : txType,
      device_type: dev,
      city,
      hour,
      risk_score: riskScore,
      xgb_prob: xgbProb,
      anomaly_score: isoScore,
      decision,
      source: "live_checker",
      reasons,
      analyst_label: null,
    });
    DEMO_STORE.stats.total_transactions += 1;
    if (decision === "BLOCK") {
      DEMO_STORE.stats.fraud_detected += 1;
      DEMO_STORE.stats.amount_saved_inr += amt;
    } else if (decision === "VERIFY") {
      DEMO_STORE.stats.verify_flagged += 1;
    } else {
      DEMO_STORE.stats.approved_count += 1;
    }
  }

  return {
    is_demo_data: true,
    transaction_id: txId,
    timestamp,
    risk_score: riskScore,
    risk_percent: Math.round(riskScore * 100),
    xgb_prob: xgbProb,
    anomaly_score: isoScore,
    decision,
    reasons,
    amount_ratio: ratio,
  };
}

function demoExplainDecision(body) {
  const lang = body.language || "en";
  const decision = body.decision || "APPROVE";
  const riskPct = Math.round(Number(body.risk_score || 0) * 100);
  const amt = Number(body.amount || 0);
  const masked = maskUpiDemo(body.receiver_upi);
  const top = (body.reasons || []).slice(0, 3).join(", ") || "your spending pattern";

  let explanation;
  if (lang === "hi") {
    explanation =
      decision === "BLOCK"
        ? `${formatINR(amt)} का यह भुगतान (${masked} को) उच्च जोखिम स्कोर ${riskPct}/100 के कारण रोक दिया गया है। मुख्य कारण: ${top}। यदि किसी ने आप पर दबाव डाला है तो कभी भी UPI PIN या OTP साझा न करें।`
        : decision === "VERIFY"
        ? `${formatINR(amt)} के इस भुगतान (${masked} को) का जोखिम स्कोर ${riskPct}/100 है, इसलिए अतिरिक्त OTP सत्यापन आवश्यक है। संकेत: ${top}। कृपया प्राप्तकर्ता की पुष्टि करने के बाद ही आगे बढ़ें।`
        : `${formatINR(amt)} का यह भुगतान (${masked} को) सुरक्षित पाया गया (स्कोर ${riskPct}/100) और स्वीकृत कर दिया गया। यह आपके सामान्य लेनदेन पैटर्न के अनुरूप है।`;
  } else if (lang === "kn") {
    explanation =
      decision === "BLOCK"
        ? `${formatINR(amt)} ಮೊತ್ತದ ಈ ಪಾವತಿಯನ್ನು (${masked} ಗೆ) ಹೆಚ್ಚಿನ ಅಪಾಯದ ಅಂಕ ${riskPct}/100 ಇರುವುದರಿಂದ ತಡೆಯಲಾಗಿದೆ. ಪ್ರಮುಖ ಕಾರಣಗಳು: ${top}. ದಯವಿಟ್ಟು ಯಾರಿಗೂ ನಿಮ್ಮ UPI PIN ಅಥವಾ OTP ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`
        : decision === "VERIFY"
        ? `${formatINR(amt)} ಮೊತ್ತದ ಈ ಪಾವತಿಯು (${masked} ಗೆ) ಮಧ್ಯಮ ಅಪಾಯದಲ್ಲಿದೆ (${riskPct}/100), ಆದ್ದರಿಂದ ಹೆಚ್ಚುವರಿ OTP ದೃಢೀಕರಣ ಬೇಕಾಗಿದೆ. ಕಾರಣಗಳು: ${top}.`
        : `${formatINR(amt)} ಮೊತ್ತದ ಈ ಪಾವತಿಯು (${masked} ಗೆ) ಸುರಕ್ಷಿತವಾಗಿದೆ (ಅಂಕ ${riskPct}/100) ಮತ್ತು ಅನುಮೋದಿಸಲಾಗಿದೆ.`;
  } else {
    explanation =
      decision === "BLOCK"
        ? `This ${formatINR(amt)} payment to ${masked} was blocked by UPI Shield with a high risk score of ${riskPct}/100. Key warning signs: ${top}. Do not retry this payment or share your UPI PIN/OTP if someone is pressuring you.`
        : decision === "VERIFY"
        ? `This ${formatINR(amt)} payment to ${masked} scored ${riskPct}/100 (medium risk) and paused for step-up OTP confirmation. Flagged factors: ${top}. Double-check the merchant's verified name before approving.`
        : `This ${formatINR(amt)} payment to ${masked} scored low risk (${riskPct}/100) and was approved smoothly. It matches your trusted device, normal spending habits, and familiar payee history.`;
  }

  return {
    explanation,
    language: lang,
    provider_used: "demo_mode",
    masked_receiver: masked,
    disclaimer: DEMO_DISCLAIMER[lang] || DEMO_DISCLAIMER.en,
    cached: false,
  };
}

function demoAnalyzeScamMessage(body) {
  const lang = body.language || "en";
  const text = String(body.message || "");
  const masked = maskPiiTextDemo(text);
  const lower = text.toLowerCase();

  let score = 0;
  const flags = [];
  const types = [];
  const rules = [
    [["kyc", "pan", "blocked", "suspended", "yono", "verify"], 38, "Fake KYC", "Urgent bank/KYC suspension threat designed to cause panic"],
    [["scan", "qr", "receive", "olx", "army", "refund"], 38, "Malicious QR / Refund Scam", "Claims you must scan a QR code or enter UPI PIN to receive money"],
    [["lottery", "won", "cashback", "prize", "diwali", "claim", "collect request"], 38, "Lottery / Fake Collect Request", "Promises instant prize/cashback via an incoming UPI Collect Request"],
    [["upi pin", "enter pin", "share otp", "send otp", "anydesk"], 40, "Credential Theft", "Demands confidential UPI PIN or OTP — legitimate entities never ask for these"],
    [["bit.ly", "http://", "tinyurl", "click", ".xyz", "apk"], 25, "Phishing Link", "Contains shortened or unverified phishing URL"],
  ];

  rules.forEach(([kws, pts, type, reason]) => {
    if (kws.some((k) => lower.includes(k))) {
      score += pts;
      flags.push(reason);
      types.push(type);
    }
  });
  if (["urgent", "immediately", "within 10", "2 hours", "today only"].some((w) => lower.includes(w))) {
    score += 15;
    flags.push("Artificial countdown urgency to stop you from verifying independently");
  }

  let label = "Safe";
  let confidence = 91;
  let scamType = "None";
  if (score >= 50) {
    label = "Scam";
    confidence = Math.min(98, 72 + Math.floor(score / 3));
    scamType = types[0] || "UPI Social Engineering Scam";
  } else if (score >= 25) {
    label = "Suspicious";
    confidence = Math.min(85, 58 + Math.floor(score / 2));
    scamType = types[0] || "Suspicious Payment Request";
  } else {
    flags.push("Matches standard transactional bank alert format with no credential or link requests");
  }

  const adviceByLang = {
    en: {
      Scam: "Do NOT click any link, scan a QR code, or enter your UPI PIN/OTP — you NEVER enter a PIN to receive money. Block the sender, and if funds were lost, call 1930 or report at cybercrime.gov.in.",
      Suspicious: "Do not act immediately. Verify this request directly through your official bank app or verified customer care number.",
      Safe: "No common UPI scam patterns were detected. Always double-check the verified payee name before approving any transfer.",
    },
    hi: {
      Scam: "किसी भी लिंक पर क्लिक न करें, QR स्कैन न करें और UPI PIN या OTP साझा न करें। धोखाधड़ी होने पर तुरंत 1930 पर कॉल करें या cybercrime.gov.in पर रिपोर्ट करें।",
      Suspicious: "यह संदेश संदिग्ध है। किसी भी कार्रवाई से पहले अपने आधिकारिक बैंक ऐप से पुष्टि करें।",
      Safe: "इस संदेश में धोखाधड़ी के सामान्य संकेत नहीं मिले। फिर भी भुगतान से पहले प्राप्तकर्ता का नाम जांचें।",
    },
    kn: {
      Scam: "ಯಾವುದೇ ಲಿಂಕ್ ಒತ್ತಬೇಡಿ, QR ಸ್ಕ್ಯಾನ್ ಮಾಡಬೇಡಿ ಮತ್ತು UPI PIN ಅಥವಾ OTP ಹಂಚಿಕೊಳ್ಳಬೇಡಿ. ವಂಚನೆ ನಡೆದರೆ ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ cybercrime.gov.in ನಲ್ಲಿ ದೂರು ನೀಡಿ.",
      Suspicious: "ಈ ಸಂದೇಶವು ಅನುಮಾನಾಸ್ಪದವಾಗಿದೆ. ಮುಂದುವರಿಯುವ ಮೊದಲು ನಿಮ್ಮ ಅಧಿಕೃತ ಬ್ಯಾಂಕ್ ಆ್ಯಪ್ ಮೂಲಕ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.",
      Safe: "ಈ ಸಂದೇಶದಲ್ಲಿ ಸಾಮಾನ್ಯ ವಂಚನೆಯ ಲಕ್ಷಣಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಆದರೂ ಪಾವತಿಯ ಮೊದಲು ಹೆಸರನ್ನು ಪರಿಶೀಲಿಸಿ.",
    },
  };

  return {
    label,
    scam_type: scamType,
    confidence,
    red_flags: flags.slice(0, 5),
    advice: (adviceByLang[lang] || adviceByLang.en)[label],
    masked_preview: masked,
    language: lang,
    provider_used: "demo_mode",
    disclaimer: DEMO_DISCLAIMER[lang] || DEMO_DISCLAIMER.en,
    cached: false,
  };
}

function demoSafetyChat(body) {
  const lang = body.language || "en";
  const lower = String(body.message || "").toLowerCase();
  let reply;

  if (lower.includes("qr") || lower.includes("scan") || lower.includes("receive")) {
    reply =
      lang === "hi"
        ? "नहीं! पैसे प्राप्त करने के लिए कभी भी QR कोड स्कैन नहीं करना पड़ता और न ही UPI PIN डालना पड़ता है। QR स्कैन करने से पैसा आपके खाते से कटता है। धोखाधड़ी की रिपोर्ट 1930 या cybercrime.gov.in पर करें।"
        : lang === "kn"
        ? "ಇಲ್ಲ! ಹಣ ಸ್ವೀಕರಿಸಲು ನೀವು ಎಂದಿಗೂ QR ಕೋಡ್ ಸ್ಕ್ಯಾನ್ ಮಾಡುವ ಅಥವಾ UPI PIN ನಮೂದಿಸುವ ಅಗತ್ಯವಿಲ್ಲ. QR ಸ್ಕ್ಯಾನ್ ಹಣ ಪಾವತಿಸಲು ಮಾತ್ರ. ವಂಚನೆಗೆ 1930 ಅಥವಾ cybercrime.gov.in ಸಂಪರ್ಕಿಸಿ."
        : "No — it is NEVER safe to scan a QR code to receive money! Scanning a QR code and entering your UPI PIN only debits money from your account. Receiving money requires zero action on your phone. Report scammers at 1930 or cybercrime.gov.in.";
  } else if (lower.includes("pin") || lower.includes("otp") || lower.includes("shared") || lower.includes("scam")) {
    reply =
      lang === "hi"
        ? "तुरंत ये कदम उठाएं: (1) अपने UPI ऐप में UPI PIN बदलें और बैंक को कॉल कर खाता ब्लॉक कराएं। (2) राष्ट्रीय साइबर क्राइम हेल्पलाइन 1930 पर तुरंत कॉल करें। (3) cybercrime.gov.in पर UTR नंबर के साथ शिकायत दर्ज करें।"
        : lang === "kn"
        ? "ತಕ್ಷಣ ಹೀಗೆ ಮಾಡಿ: (1) ನಿಮ್ಮ UPI PIN ಬದಲಾಯಿಸಿ ಮತ್ತು ಬ್ಯಾಂಕ್‌ಗೆ ಕರೆ ಮಾಡಿ ಖಾತೆಯನ್ನು ತಾತ್ಕಾಲಿಕವಾಗಿ ನಿರ್ಬಂಧಿಸಿ. (2) ರಾಷ್ಟ್ರೀಯ ಸೈಬರ್ ಕ್ರೈಂ ಸಹಾಯವಾಣಿ 1930 ಗೆ ಕರೆ ಮಾಡಿ. (3) cybercrime.gov.in ನಲ್ಲಿ UTR ಸಂಖ್ಯೆಯೊಂದಿಗೆ ದೂರು ದಾಖಲಿಸಿ."
        : "Act immediately if you shared your UPI PIN/OTP:\n1. Change your UPI PIN right away and call your bank to freeze UPI access.\n2. Call India's National Cyber Crime Helpline 1930 immediately.\n3. File a complaint at cybercrime.gov.in with your 12-digit UTR number.";
  } else if (lower.includes("collect") || lower.includes("request")) {
    reply =
      lang === "hi"
        ? "UPI Collect Request हमेशा आपके खाते से पैसे काटता है — यह रिफंड या कैशबैक भेजने के लिए नहीं होता। अनजान Collect Request को तुरंत Decline और Block करें। धोखाधड़ी के लिए 1930 पर कॉल करें।"
        : lang === "kn"
        ? "UPI Collect Request ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಹಣ ಕಡಿತಗೊಳಿಸುತ್ತದೆ — ಅದು ಹಣ ಪಡೆಯಲು ಅಲ್ಲ. ಅಪರಿಚಿತ ವಿನಂತಿಗಳನ್ನು ತಕ್ಷಣ Decline ಮತ್ತು Block ಮಾಡಿ. ಸಹಾಯಕ್ಕಾಗಿ 1930 ಗೆ ಕರೆ ಮಾಡಿ."
        : "A UPI Collect Request ALWAYS pulls money OUT of your bank account — never to credit refunds or cashback. Tap Decline & Block on unexpected requests, and report fraud at 1930 or cybercrime.gov.in.";
  } else {
    reply =
      lang === "hi"
        ? "मैं UPI Shield सुरक्षा सहायक हूँ। याद रखें: पैसे प्राप्त करने के लिए कभी UPI PIN/QR की जरूरत नहीं होती। किसी भी वास्तविक UPI धोखाधड़ी पर तुरंत 1930 पर कॉल करें या cybercrime.gov.in पर शिकायत दर्ज करें।"
        : lang === "kn"
        ? "ನಾನು UPI Shield ಸುರಕ್ಷತಾ ಸಹಾಯಕ. ನೆನಪಿಡಿ: ಹಣ ಪಡೆಯಲು ಎಂದಿಗೂ UPI PIN ಅಥವಾ QR ಸ್ಕ್ಯಾನ್ ಅಗತ್ಯವಿಲ್ಲ. ಯಾವುದೇ UPI ವಂಚನೆಗೆ ತಕ್ಷಣ 1930 ಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ cybercrime.gov.in ನಲ್ಲಿ ವರದಿ ಮಾಡಿ."
        : "Golden rules of UPI safety: (1) You never need a UPI PIN or QR scan to receive money. (2) Never share OTPs or install screen-sharing apps for 'KYC' or 'refunds'. (3) For real fraud, call 1930 immediately and report at cybercrime.gov.in.";
  }

  return {
    reply,
    language: lang,
    provider_used: "demo_mode",
    disclaimer: DEMO_DISCLAIMER[lang] || DEMO_DISCLAIMER.en,
  };
}

function demoSimulateTransaction() {
  const r = Math.random();
  const cities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune", "Kolkata", "Jaipur"];
  const safeMerchants = ["freshmart@okaxis", "swiggy.pay@okicici", "zomato@okhdfcbank", "bescom.bills@oksbi", "dmart.store@oksbi"];
  const riskyHandles = ["kyc.update99@ybl", "refund.desk24@okaxis", "prize.claim77@ibl", "cashback.win@ybl", "electro.deals@okicici"];

  let tx;
  if (r < 0.72) {
    const amt = Math.round(80 + Math.random() * 1600);
    tx = {
      receiver_upi: safeMerchants[Math.floor(Math.random() * safeMerchants.length)],
      amount: amt,
      user_avg_amount: 1400,
      tx_type: ["P2P", "P2M_QR", "BILL_PAY"][Math.floor(Math.random() * 3)],
      device_type: Math.random() < 0.7 ? "Android" : "iOS",
      city: cities[Math.floor(Math.random() * cities.length)],
      hour: 9 + Math.floor(Math.random() * 11),
      risk_score: Number((0.02 + Math.random() * 0.14).toFixed(4)),
      decision: "APPROVE",
      reasons: ["Transaction matches normal synthetic baseline profile"],
    };
  } else if (r < 0.88) {
    const amt = Math.round(4200 + Math.random() * 5500);
    tx = {
      receiver_upi: riskyHandles[Math.floor(Math.random() * riskyHandles.length)],
      amount: amt,
      user_avg_amount: 1600,
      tx_type: ["P2M_QR", "P2P", "COLLECT_REQUEST"][Math.floor(Math.random() * 3)],
      device_type: "Android",
      city: cities[Math.floor(Math.random() * cities.length)],
      hour: 21,
      risk_score: Number((0.42 + Math.random() * 0.22).toFixed(4)),
      decision: "VERIFY",
      reasons: ["New receiver never paid before + elevated amount (step-up OTP required)"],
    };
  } else {
    const amt = Math.round(14000 + Math.random() * 36000);
    tx = {
      receiver_upi: riskyHandles[Math.floor(Math.random() * riskyHandles.length)],
      amount: amt,
      user_avg_amount: 1700,
      tx_type: ["COLLECT_REQUEST", "INTENT_LINK", "P2P"][Math.floor(Math.random() * 3)],
      device_type: Math.random() < 0.5 ? "Web_Emulator" : "Android",
      city: Math.random() < 0.4 ? "Unknown/VPN" : cities[Math.floor(Math.random() * cities.length)],
      hour: [0, 1, 2, 3, 23][Math.floor(Math.random() * 5)],
      risk_score: Number((0.82 + Math.random() * 0.17).toFixed(4)),
      decision: "BLOCK",
      reasons: ["High-value late-night transfer to brand-new unverified handle"],
    };
  }

  DEMO_STORE.seq += 1;
  const record = {
    is_demo_data: true,
    id: `SIM-${4000 + DEMO_STORE.seq}`,
    timestamp: new Date().toISOString(),
    sender_upi: "user.demo@okhdfcbank",
    amount_ratio: Number((tx.amount / tx.user_avg_amount).toFixed(2)),
    xgb_prob: Math.min(0.99, Number((tx.risk_score * 1.04).toFixed(3))),
    anomaly_score: Math.min(0.98, Number((tx.risk_score * 0.85).toFixed(3))),
    source: "simulated",
    analyst_label: null,
    ...tx,
    risk_percent: Math.round(tx.risk_score * 100),
  };

  DEMO_STORE.transactions.unshift(record);
  if (DEMO_STORE.transactions.length > 60) DEMO_STORE.transactions.pop();
  DEMO_STORE.stats.total_transactions += 1;
  if (record.decision === "BLOCK") {
    DEMO_STORE.stats.fraud_detected += 1;
    DEMO_STORE.stats.amount_saved_inr += record.amount;
  } else if (record.decision === "VERIFY") {
    DEMO_STORE.stats.verify_flagged += 1;
  } else {
    DEMO_STORE.stats.approved_count += 1;
  }
  return record;
}

function demoLookupReceiver(params) {
  const raw = (params.get("query") || params.get("phone") || params.get("upi_id") || "").trim();
  const type = (params.get("type") || "auto").toLowerCase();
  const upiRe = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/;

  if (type === "phone" || (type === "auto" && /^\d+$/.test(raw.replace(/[\s+-]/g, "")))) {
    const digits = raw.replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) {
      return { found: false, valid_format: false, lookup_type: "phone", message: "Please enter a valid 10-digit mobile number." };
    }
    const found = DEMO_DIRECTORY.find((u) => u.phone === digits);
    if (!found) {
      return { found: false, valid_format: true, lookup_type: "phone", message: "Not registered on UPI" };
    }
    return { found: true, valid_format: true, lookup_type: "phone", user: { ...found } };
  }

  if (!upiRe.test(raw)) {
    return { found: false, valid_format: false, lookup_type: "upi", message: "Invalid UPI ID format. Expected format: name@bank (e.g., priya.nair@okhdfcbank)." };
  }
  const found = DEMO_DIRECTORY.find((u) => u.upi_id.toLowerCase() === raw.toLowerCase());
  if (found) return { found: true, valid_format: true, lookup_type: "upi", user: { ...found } };
  return {
    found: false,
    valid_format: true,
    lookup_type: "upi",
    message: "Valid UPI format (not in mock directory — treated as a brand-new receiver).",
    user: {
      name: raw.split("@")[0].replace(/\./g, " "),
      phone: null,
      upi_id: raw,
      account_age_days: 5,
      is_known_contact: false,
      category: "unverified",
      city: "Unknown/VPN",
    },
  };
}

function demoProcessPayment(body) {
  const pred = demoPredictTransaction({
    ...body,
    tx_type: body.txn_type || "UPI_ID",
    save_to_db: !body.prediction_tx_id,
  });
  const analystId = body.prediction_tx_id || pred.transaction_id;
  const existing = DEMO_STORE.transactions.find((t) => t.id === analystId);
  if (existing) existing.source = "simulated_pay";

  const wallet = getDemoWalletState();
  const txRef = `UPI${new Date().toISOString().slice(0, 10).replace(/-/g, "")}${Math.random().toString(16).slice(2, 8).toUpperCase()}`;
  const timestamp = new Date().toISOString();

  if (pred.decision === "BLOCK") {
    wallet.history.unshift({
      tx_ref: txRef,
      timestamp,
      receiver_upi: body.receiver_upi,
      receiver_name: body.receiver_name || body.receiver_upi,
      amount: Number(body.amount),
      note: body.note || "",
      pay_method: body.txn_type || "UPI_ID",
      risk_score: pred.risk_score,
      decision: "BLOCK",
      status: "BLOCKED",
      reasons: pred.reasons,
    });
    saveDemoWalletState(wallet);
    return {
      status: "blocked",
      is_demo_data: true,
      tx_ref: txRef,
      analyst_case_id: analystId,
      decision: "BLOCK",
      risk_score: pred.risk_score,
      risk_percent: pred.risk_percent,
      reasons: pred.reasons,
      message: "High fraud risk detected — simulated payment blocked before moving funds.",
      wallet,
    };
  }

  if (pred.decision === "VERIFY" && !body.otp_verified) {
    return {
      status: "verify_required",
      is_demo_data: true,
      demo_otp: "123456",
      analyst_case_id: analystId,
      decision: "VERIFY",
      risk_score: pred.risk_score,
      risk_percent: pred.risk_percent,
      reasons: pred.reasons,
      wallet,
    };
  }

  const amt = Number(body.amount);
  if (amt > wallet.balance) {
    throw new Error(`Insufficient mock wallet balance (${formatINR(wallet.balance)} available). Click 'Reset Demo' to restore ₹50,000.`);
  }
  wallet.balance = Number((wallet.balance - amt).toFixed(2));
  wallet.updated_at = timestamp;
  wallet.history.unshift({
    tx_ref: txRef,
    timestamp,
    receiver_upi: body.receiver_upi,
    receiver_name: body.receiver_name || body.receiver_upi,
    amount: amt,
    note: body.note || "",
    pay_method: body.txn_type || "UPI_ID",
    risk_score: pred.risk_score,
    decision: pred.decision,
    status: "SUCCESS",
    reasons: pred.reasons,
  });
  saveDemoWalletState(wallet);

  return {
    status: "success",
    is_demo_data: true,
    tx_ref: txRef,
    analyst_case_id: analystId,
    decision: pred.decision,
    risk_score: pred.risk_score,
    risk_percent: pred.risk_percent,
    reasons: pred.reasons,
    receiver_name: body.receiver_name || body.receiver_upi,
    receiver_upi: body.receiver_upi,
    amount: amt,
    note: body.note || "",
    timestamp,
    wallet,
  };
}

function demoCaseSummary(body) {
  const lang = body.language || "en";
  const tx = DEMO_STORE.transactions.find((t) => t.id === body.transaction_id) || DEMO_STORE.transactions[0];
  const mSender = maskUpiDemo(tx.sender_upi);
  const mRecv = maskUpiDemo(tx.receiver_upi);
  const riskPct = Math.round((tx.risk_score || 0) * 100);
  const bullets = (tx.reasons || []).map((r) => `- ${r}`).join("\n");

  const summary =
    lang === "hi"
      ? `केस सारांश (${tx.id})\n1. क्या हुआ: ${mSender} से ${mRecv} को ${tx.tx_type} द्वारा ${formatINR(tx.amount)} (${tx.city}) ML इंजन द्वारा ${tx.decision} (जोखिम ${riskPct}/100) किया गया।\n2. मुख्य जोखिम कारक:\n${bullets}\n3. अनुशंसित कार्रवाई: ग्राहक से पुष्टि करें; धोखाधड़ी की स्थिति में Confirmed Fraud चिह्नित कर मॉडल रिट्रेन डेमो चलाएं।`
      : lang === "kn"
      ? `ಪ್ರಕರಣದ ಸಾರಾಂಶ (${tx.id})\n1. ಏನಾಯಿತು: ${mSender} ನಿಂದ ${mRecv} ಗೆ ${tx.tx_type} ಮೂಲಕ ${formatINR(tx.amount)} (${tx.city}) ML ಎಂಜಿನ್‌ನಿಂದ ${tx.decision} (ಅಪಾಯ ${riskPct}/100) ಆಗಿದೆ.\n2. ಪ್ರಮುಖ ಅಪಾಯದ ಅಂಶಗಳು:\n${bullets}\n3. ಶಿಫಾರಸು: ಗ್ರಾಹಕರೊಂದಿಗೆ ದೃಢೀಕರಿಸಿ.`
      : `CASE REPORT: ${tx.id}\n\nWhat Happened:\nA synthetic ${tx.tx_type} payment of ${formatINR(tx.amount)} from ${mSender} to ${mRecv} (${tx.city}) scored ${riskPct}/100 by the hybrid ML ensemble and received decision ${tx.decision}.\n\nKey Risk Factors:\n${bullets}\n\nRecommended Action:\n${
          tx.decision === "BLOCK"
            ? "Confirm as Fraud if the account holder did not initiate this request, watchlist the receiving UPI handle, and include this label in the retraining demo."
            : "Verify with the customer via step-up confirmation; mark Genuine if legitimate or Confirm Fraud to refine thresholds."
        }`;

  return {
    transaction_id: tx.id,
    summary,
    language: lang,
    provider_used: "demo_mode",
    disclaimer: DEMO_DISCLAIMER[lang] || DEMO_DISCLAIMER.en,
    cached: false,
  };
}

async function handleDemoApi(path, options = {}) {
  const urlObj = new URL(path, "http://demo.local");
  const pathname = urlObj.pathname;
  const params = urlObj.searchParams;
  const body = options.body ? JSON.parse(options.body) : {};

  if (pathname === "/api/stats") return JSON.parse(JSON.stringify(DEMO_STORE.stats));
  if (pathname === "/api/metrics") return JSON.parse(JSON.stringify(DEMO_STORE.metrics));
  if (pathname === "/api/predict") return demoPredictTransaction(body);
  if (pathname === "/api/simulate") return demoSimulateTransaction();

  if (pathname === "/api/transactions") {
    let items = [...DEMO_STORE.transactions];
    if (params.get("flagged_only") === "true") {
      items = items.filter((t) => t.decision === "BLOCK" || t.decision === "VERIFY");
    }
    const dec = params.get("decision");
    if (dec && dec !== "ALL") items = items.filter((t) => t.decision === dec.toUpperCase());
    const tt = params.get("tx_type");
    if (tt && tt !== "ALL") items = items.filter((t) => t.tx_type === tt.toUpperCase());
    const rev = params.get("review_status");
    if (rev === "pending") items = items.filter((t) => t.analyst_label === null);
    if (rev === "reviewed") items = items.filter((t) => t.analyst_label !== null);
    const q = (params.get("search") || "").trim().toLowerCase();
    if (q) {
      items = items.filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.receiver_upi.toLowerCase().includes(q) ||
          (t.city || "").toLowerCase().includes(q)
      );
    }
    const limit = Number(params.get("limit") || 50);
    return { total: items.length, limit, offset: 0, is_demo_data: true, items: items.slice(0, limit) };
  }

  if (pathname === "/api/feedback") {
    const tx = DEMO_STORE.transactions.find((t) => t.id === body.transaction_id);
    const labelInt = body.label === "fraud" ? 1 : 0;
    if (tx) {
      const prev = tx.analyst_label;
      tx.analyst_label = labelInt;
      if (prev === null) {
        DEMO_STORE.stats.feedback.total_reviewed += 1;
        if (labelInt === 1) DEMO_STORE.stats.feedback.confirmed_fraud += 1;
        else DEMO_STORE.stats.feedback.confirmed_genuine += 1;
      } else if (prev !== labelInt) {
        if (labelInt === 1) {
          DEMO_STORE.stats.feedback.confirmed_fraud += 1;
          DEMO_STORE.stats.feedback.confirmed_genuine = Math.max(0, DEMO_STORE.stats.feedback.confirmed_genuine - 1);
        } else {
          DEMO_STORE.stats.feedback.confirmed_genuine += 1;
          DEMO_STORE.stats.feedback.confirmed_fraud = Math.max(0, DEMO_STORE.stats.feedback.confirmed_fraud - 1);
        }
      }
    }
    return { status: "saved", transaction: tx, feedback_counts: { ...DEMO_STORE.stats.feedback } };
  }

  if (pathname === "/api/retrain") {
    await new Promise((r) => setTimeout(r, prefersReducedMotion() ? 50 : 500));
    const h = DEMO_STORE.metrics.hybrid;
    const before = { precision: h.precision, recall: h.recall, f1_score: h.f1_score, roc_auc: h.roc_auc, pr_auc: h.pr_auc };
    const after = {
      precision: Math.min(0.985, Number((h.precision + 0.006).toFixed(4))),
      recall: Math.min(0.985, Number((h.recall + 0.004).toFixed(4))),
      f1_score: Math.min(0.985, Number((h.f1_score + 0.005).toFixed(4))),
      roc_auc: Math.min(0.9998, Number((h.roc_auc + 0.0002).toFixed(4))),
      pr_auc: Math.min(0.992, Number((h.pr_auc + 0.003).toFixed(4))),
    };
    Object.assign(DEMO_STORE.metrics.hybrid, after);
    const entry = {
      retrained_at: new Date().toISOString(),
      feedback_count: DEMO_STORE.stats.feedback.total_reviewed,
      before_metrics: before,
      after_metrics: after,
    };
    DEMO_STORE.metrics.retrain_history.unshift(entry);
    return { status: "retrained", is_demo_data: true, retrained_at: entry.retrained_at, feedback_counts: { ...DEMO_STORE.stats.feedback }, before, after };
  }

  if (pathname === "/api/llm/explain") return demoExplainDecision(body);
  if (pathname === "/api/llm/analyze-message") return demoAnalyzeScamMessage(body);
  if (pathname === "/api/llm/chat") return demoSafetyChat(body);
  if (pathname === "/api/llm/case-summary") return demoCaseSummary(body);
  if (pathname === "/api/admin/me") return { authenticated: true, username: "demo-analyst", auth_configured: true };
  if (pathname === "/api/admin/login") return { authenticated: true, username: body.username || "demo-analyst" };
  if (pathname === "/api/admin/logout") return { authenticated: false };
  if (pathname === "/api/lookup") return demoLookupReceiver(params);
  if (pathname === "/api/directory") return { count: DEMO_DIRECTORY.length, users: DEMO_DIRECTORY };
  if (pathname === "/api/wallet") return getDemoWalletState();
  if (pathname === "/api/wallet/reset") return resetDemoWalletState();
  if (pathname === "/api/pay") return demoProcessPayment(body);

  return { status: "demo" };
}

/**
 * Central fetch wrapper using API_BASE with short GET caching & Demo Mode fallback.
 */
async function apiFetch(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const isCacheableGet = method === "GET" && (path === "/api/stats" || path === "/api/metrics");

  if (method !== "GET") invalidateApiCache();

  if (isCacheableGet && GET_CACHE.has(path)) {
    const cached = GET_CACHE.get(path);
    if (Date.now() - cached.ts < GET_CACHE_TTL_MS) {
      return cached.data;
    }
  }

  if (STATE.demoMode && path !== "/api/health") {
    const demoData = await handleDemoApi(path, options);
    if (isCacheableGet) GET_CACHE.set(path, { ts: Date.now(), data: demoData });
    return demoData;
  }

  const url = `${API_BASE}${path}`;
  const controller = new AbortController();
  const timeoutMs = path === "/api/health" ? 2800 : 12000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (STATE.adminToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${STATE.adminToken}`;
  }

  try {
    const resp = await fetch(url, {
      credentials: "include",
      headers,
      signal: controller.signal,
      ...options,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      setDemoMode(false);
      const errData = await resp.json().catch(() => ({}));
      const err = new Error(errData.detail || `Request failed (${resp.status})`);
      err.status = resp.status;
      err.code = errData.code || null;
      throw err;
    }
    const data = await resp.json();
    setDemoMode(false);
    if (isCacheableGet) GET_CACHE.set(path, { ts: Date.now(), data });
    return data;
  } catch (err) {
    clearTimeout(timer);
    if (err && typeof err.status === "number") throw err;
    if (!(err instanceof TypeError) && err.name !== "AbortError") throw err;
    setDemoMode(true);
    return handleDemoApi(path, options);
  }
}

async function checkBackendHealth() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const resp = await fetch(`${API_BASE}/api/health`, {
      method: "GET",
      credentials: "include",
      signal: controller.signal,
    });
    clearTimeout(timer);
    setDemoMode(false);
    return resp.ok;
  } catch {
    clearTimeout(timer);
    setDemoMode(true);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Shared Chrome: Theme, Language, Mobile Bottom Nav, Reveal, Shortcuts & Chat
// ---------------------------------------------------------------------------

function applyTheme(theme) {
  STATE.theme = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", STATE.theme);
  safeStorageSet(localStorage, "upi_shield_theme", STATE.theme);
  const btn = document.getElementById("themeToggle");
  if (btn) {
    btn.textContent = STATE.theme === "dark" ? "☀️" : "🌙";
    btn.title = STATE.theme === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme";
  }
  updateChartThemes();
}

function updateChartThemes() {
  const isDark = STATE.theme === "dark";
  const textColor = isDark ? "#cbd5e1" : "#334155";
  const gridColor = isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 23, 42, 0.08)";

  Object.values(STATE.charts).forEach((chart) => {
    if (!chart || !chart.options) return;
    if (chart.options.plugins?.legend?.labels) chart.options.plugins.legend.labels.color = textColor;
    if (chart.options.scales) {
      Object.values(chart.options.scales).forEach((axis) => {
        if (axis.ticks) axis.ticks.color = textColor;
        if (axis.grid) axis.grid.color = gridColor;
        if (axis.title) axis.title.color = textColor;
      });
    }
    chart.update("none");
  });
}

function initMobileBottomNav() {
  if (document.getElementById("mobileBottomNav")) return;
  const page = document.body.dataset.page || "";
  const nav = document.createElement("nav");
  nav.id = "mobileBottomNav";
  nav.className = "mobile-bottom-nav";
  nav.setAttribute("aria-label", "Quick mobile navigation");
  nav.innerHTML = `
    <a href="pay.html" class="${page === "pay" ? "active" : ""}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
      <span>Pay</span>
    </a>
    <a href="checker.html" class="${page === "checker" ? "active" : ""}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
      <span>Checker</span>
    </a>
    <a href="dashboard.html" class="${page === "dashboard" ? "active" : ""}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
      <span>Dashboard</span>
    </a>
    <button type="button" id="mobileChatBtn">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      <span>Assistant</span>
    </button>
  `;
  document.body.appendChild(nav);
  document.getElementById("mobileChatBtn").addEventListener("click", () => {
    const panel = document.getElementById("upiChatPanel");
    if (panel) panel.classList.toggle("open");
  });
}

function initScrollReveal() {
  const els = document.querySelectorAll(".reveal");
  if (!els.length) return;
  if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
    els.forEach((e) => e.classList.add("is-visible"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08 }
  );
  els.forEach((e) => io.observe(e));
}

function initKeyboardShortcuts() {
  if (!document.getElementById("shortcutsModal")) {
    const modal = document.createElement("div");
    modal.id = "shortcutsModal";
    modal.className = "modal-backdrop";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Keyboard shortcuts");
    modal.innerHTML = `
      <div class="modal-card" style="max-width:420px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h2 class="card-title" style="margin:0;">Keyboard Shortcuts</h2>
          <button type="button" id="closeShortcutsBtn" class="btn btn-outline btn-sm">✕</button>
        </div>
        <div style="display:grid; gap:8px; font-size:0.86rem;">
          <div style="display:flex; justify-content:space-between;"><span>Toggle Dark / Light theme</span><span class="kbd-hint">T</span></div>
          <div style="display:flex; justify-content:space-between;"><span>Toggle AI Safety Assistant</span><span class="kbd-hint">A</span></div>
          <div style="display:flex; justify-content:space-between;"><span>Go to Home / Pay / Checker</span><span class="kbd-hint">1 · 2 · 3</span></div>
          <div style="display:flex; justify-content:space-between;"><span>Go to Dashboard / Analyst</span><span class="kbd-hint">4 · 5</span></div>
          <div style="display:flex; justify-content:space-between;"><span>Open this shortcuts dialog</span><span class="kbd-hint">?</span></div>
          <div style="display:flex; justify-content:space-between;"><span>Close open modal / drawer</span><span class="kbd-hint">Esc</span></div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    document.getElementById("closeShortcutsBtn").addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
  }

  const openBtn = document.getElementById("openShortcutsBtn");
  const modal = document.getElementById("shortcutsModal");
  if (openBtn) openBtn.addEventListener("click", () => modal.classList.add("open"));

  document.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "Escape") {
      document.querySelectorAll(".modal-backdrop.open, .drawer-backdrop.open, .chat-panel.open").forEach((el) => el.classList.remove("open"));
    } else if (e.key === "?") {
      modal.classList.toggle("open");
    } else if (e.key.toLowerCase() === "t") {
      applyTheme(STATE.theme === "dark" ? "light" : "dark");
    } else if (e.key.toLowerCase() === "a") {
      const p = document.getElementById("upiChatPanel");
      if (p) p.classList.toggle("open");
    } else if (e.key === "1") window.location.href = "index.html";
    else if (e.key === "2") window.location.href = "pay.html";
    else if (e.key === "3") window.location.href = "checker.html";
    else if (e.key === "4") window.location.href = "dashboard.html";
    else if (e.key === "5") window.location.href = "analyst.html";
  });
}

function initSharedChrome() {
  applyTheme(STATE.theme);
  applyTranslations();
  initMobileBottomNav();
  initScrollReveal();
  initKeyboardShortcuts();

  const themeBtn = document.getElementById("themeToggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => applyTheme(STATE.theme === "dark" ? "light" : "dark"));
  }

  const langSel = document.getElementById("langSwitcher");
  if (langSel) {
    langSel.value = STATE.lang;
    langSel.addEventListener("change", () => {
      STATE.lang = langSel.value;
      safeStorageSet(localStorage, "upi_shield_lang", STATE.lang);
      applyTranslations();
      showToast(`Language switched to ${langSel.options[langSel.selectedIndex].text}`, "success");
      document.dispatchEvent(new CustomEvent("upiLangChanged", { detail: STATE.lang }));
    });
  }

  const mobileBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      mobileBtn.setAttribute("aria-expanded", String(open));
    });
  }

  async function retryLiveConnection() {
    invalidateApiCache();
    const ok = await checkBackendHealth();
    if (ok) {
      showToast("Connected to live FastAPI ML backend!", "success");
      initCurrentPage();
    } else {
      showToast("Backend unreachable — continuing smoothly in Demo Mode.", "warning");
    }
  }

  const retryBtn = document.getElementById("retryBackendBtn");
  if (retryBtn) retryBtn.addEventListener("click", retryLiveConnection);
  const pillBtn = document.getElementById("navStatusPill");
  if (pillBtn) pillBtn.addEventListener("click", retryLiveConnection);

  const footerReset = document.getElementById("footerResetDemoBtn");
  if (footerReset) {
    footerReset.addEventListener("click", async () => {
      resetDemoWalletState();
      safeStorageRemove(sessionStorage, "upi_shield_chat");
      try {
        await apiFetch("/api/wallet/reset", { method: "POST" });
      } catch {}
      showToast("Demo wallet & session data reset to ₹50,000!", "success");
      if (document.body.dataset.page === "pay") initCurrentPage();
    });
  }

  // Throttled resize handler for crisp Chart.js responsiveness
  window.addEventListener(
    "resize",
    throttle(() => {
      Object.values(STATE.charts).forEach((c) => c && c.resize && c.resize());
    }, 200)
  );
}

// ---------------------------------------------------------------------------
// Floating AI Safety Assistant Chat Widget (Every Page)
// ---------------------------------------------------------------------------

function initSafetyChatWidget() {
  if (document.getElementById("upiChatFab")) return;

  const SUGGESTED = [
    "Is it safe to scan a QR to receive money?",
    "What should I do if I shared my UPI PIN?",
    "How do fake collect requests work?",
    "How do I report UPI fraud (1930)?",
  ];

  const fab = document.createElement("button");
  fab.id = "upiChatFab";
  fab.className = "chat-fab";
  fab.type = "button";
  fab.setAttribute("aria-label", "Open UPI Safety AI Assistant");
  fab.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg><span>UPI Safety AI</span>`;

  const panel = document.createElement("aside");
  panel.id = "upiChatPanel";
  panel.className = "chat-panel";
  panel.setAttribute("aria-label", "AI UPI Safety Assistant");
  panel.innerHTML = `
    <div class="chat-header">
      <div>
        <div class="chat-header-title">UPI Safety Assistant</div>
        <div class="chat-header-sub">24/7 Payment Safety · Helpline 1930</div>
      </div>
      <div style="display:flex; gap:6px;">
        <button type="button" id="chatClearBtn" class="icon-btn" style="font-size:0.72rem; padding:4px 8px;">Clear</button>
        <button type="button" id="chatCloseBtn" class="icon-btn" style="font-size:0.8rem; padding:4px 8px;" aria-label="Close chat">✕</button>
      </div>
    </div>
    <div id="chatMessages" class="chat-messages" aria-live="polite"></div>
    <div class="chat-chips" id="chatChips">
      ${SUGGESTED.map((q) => `<button type="button" class="chat-chip">${escapeHtml(q)}</button>`).join("")}
    </div>
    <form id="chatForm" class="chat-form">
      <label for="chatInput" style="position:absolute;width:1px;height:1px;overflow:hidden;">Ask a UPI safety question</label>
      <input type="text" id="chatInput" placeholder="Ask about QR scams, PIN safety, 1930..." autocomplete="off" />
      <button type="submit" id="chatSendBtn" class="btn btn-primary btn-sm">Send</button>
    </form>
    <div class="chat-footer-note">Never share PIN/OTP · AI explanations are guidance, not a legal or financial verdict.</div>
  `;

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  const msgContainer = document.getElementById("chatMessages");
  const chatInput = document.getElementById("chatInput");

  function loadHistory() {
    try {
      const saved = JSON.parse(safeStorageGet(sessionStorage, "upi_shield_chat", "[]"));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveHistory(hist) {
    safeStorageSet(sessionStorage, "upi_shield_chat", JSON.stringify(hist.slice(-20)));
  }

  function renderMessages() {
    const history = loadHistory();
    msgContainer.innerHTML = "";
    if (history.length === 0) {
      const welcome = document.createElement("div");
      welcome.className = "chat-bubble assistant";
      welcome.textContent =
        "Hi! I'm the UPI Shield Safety Assistant. Ask me about QR scams, fake collect requests, PIN safety, or reporting fraud to 1930 / cybercrime.gov.in.";
      msgContainer.appendChild(welcome);
      return;
    }
    history.forEach((m) => {
      const div = document.createElement("div");
      div.className = `chat-bubble ${m.role === "user" ? "user" : "assistant"}`;
      div.textContent = m.content;
      msgContainer.appendChild(div);
    });
    msgContainer.scrollTop = msgContainer.scrollHeight;
  }

  async function sendChatMessage(text) {
    const clean = text.trim();
    if (!clean) return;
    const history = loadHistory();
    history.push({ role: "user", content: clean });
    saveHistory(history);
    renderMessages();
    chatInput.value = "";

    const typing = document.createElement("div");
    typing.className = "chat-bubble assistant";
    typing.innerHTML = `<span class="typing-dots" aria-label="Assistant is typing"><span></span><span></span><span></span></span>`;
    msgContainer.appendChild(typing);
    msgContainer.scrollTop = msgContainer.scrollHeight;

    try {
      const data = await apiFetch("/api/llm/chat", {
        method: "POST",
        body: JSON.stringify({ message: clean, history: history.slice(-8), language: STATE.lang }),
      });
      typing.remove();
      history.push({ role: "assistant", content: data.reply });
      saveHistory(history);
      renderMessages();
    } catch {
      typing.remove();
      const fb = demoSafetyChat({ message: clean, language: STATE.lang });
      history.push({ role: "assistant", content: fb.reply });
      saveHistory(history);
      renderMessages();
    }
  }

  fab.addEventListener("click", () => {
    panel.classList.toggle("open");
    if (panel.classList.contains("open")) {
      renderMessages();
      chatInput.focus();
    }
  });
  document.getElementById("chatCloseBtn").addEventListener("click", () => panel.classList.remove("open"));
  document.getElementById("chatClearBtn").addEventListener("click", () => {
    safeStorageRemove(sessionStorage, "upi_shield_chat");
    renderMessages();
  });
  document.querySelectorAll("#chatChips .chat-chip").forEach((c) => {
    c.addEventListener("click", () => sendChatMessage(c.textContent));
  });
  document.getElementById("chatForm").addEventListener("submit", (e) => {
    e.preventDefault();
    sendChatMessage(chatInput.value);
  });
  renderMessages();
}

function formatProviderTag(provider) {
  if (provider === "demo_mode") return "Demo Mode Sample";
  if (provider === "template_fallback") return "Offline Template Fallback";
  return `LLM · ${provider}`;
}

// ---------------------------------------------------------------------------
// PAGE 1: Landing Page Controller (Cycling Mini-Demo + Animated Counters)
// ---------------------------------------------------------------------------

const HERO_MINI_SLIDES = [
  {
    channel: "P2M_QR · Simulated",
    scenario: "Normal Friend Payment",
    receiver: "priya.nair@okhdfcbank",
    amount: "₹450",
    decision: "APPROVE",
    score: 2,
    color: "var(--safe)",
    badgeCls: "badge-approve",
    reasons: ["Known contact", "0.3x avg spend", "Trusted Android device"],
    explain: "Matches familiar contact history and normal daytime spending — approved instantly.",
  },
  {
    channel: "P2M_QR · Simulated",
    scenario: "First-Time Merchant QR",
    receiver: "electro.deals@okicici",
    amount: "₹6,200",
    decision: "VERIFY",
    score: 58,
    color: "var(--warn)",
    badgeCls: "badge-verify",
    reasons: ["New merchant (22d)", "3.4x user avg", "Late evening (9 PM)"],
    explain: "Medium risk triggers a 6-digit step-up OTP check instead of a harsh false block.",
  },
  {
    channel: "COLLECT_REQUEST · Simulated",
    scenario: "Fake Cashback / KYC Scam",
    receiver: "kyc.reward99@ybl",
    amount: "₹24,500",
    decision: "BLOCK",
    score: 92,
    color: "var(--danger)",
    badgeCls: "badge-block",
    reasons: ["16.3x user avg", "2-day-old handle", "VPN / Location mismatch"],
    explain: "Blocked before funds move and routed directly to the Fraud Analyst queue.",
  },
];

async function initLandingPage() {
  let idx = 0;
  function renderMiniSlide(i) {
    const s = HERO_MINI_SLIDES[i];
    if (!s) return;
    document.getElementById("miniDemoChannel").textContent = s.channel;
    document.getElementById("miniDemoScenario").textContent = s.scenario;
    document.getElementById("miniDemoReceiver").textContent = s.receiver;
    document.getElementById("miniDemoAmount").textContent = s.amount;
    const badge = document.getElementById("miniDemoBadge");
    badge.className = `badge ${s.badgeCls}`;
    badge.textContent = `${s.decision} · ${s.score}/100`;
    const fill = document.getElementById("miniDemoMeterFill");
    fill.style.width = `${Math.max(4, s.score)}%`;
    fill.style.background = s.color;
    document.getElementById("miniDemoReasons").innerHTML = s.reasons
      .map((r) => `<span class="reason-chip">${escapeHtml(r)}</span>`)
      .join("");
    document.getElementById("miniDemoExplain").textContent = s.explain;
    document.querySelectorAll(".mini-demo-dot").forEach((d, k) => d.classList.toggle("active", k === i));
  }

  document.querySelectorAll(".mini-demo-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      idx = Number(dot.dataset.miniIdx || 0);
      renderMiniSlide(idx);
    });
  });

  renderMiniSlide(0);
  if (!prefersReducedMotion()) {
    clearInterval(window._upiHeroCycle);
    window._upiHeroCycle = setInterval(() => {
      idx = (idx + 1) % HERO_MINI_SLIDES.length;
      renderMiniSlide(idx);
    }, 4500);
  }

  try {
    const [stats, metrics] = await Promise.all([apiFetch("/api/stats"), apiFetch("/api/metrics")]);
    animateNumber(document.getElementById("heroTotalTx"), Number(stats.total_transactions));
    animateNumber(document.getElementById("heroFraudBlocked"), Number(stats.fraud_detected));
    animateNumber(document.getElementById("heroAmountSaved"), Number(stats.amount_saved_inr), (v) => formatINR(Math.round(v)));
    if (metrics.hybrid) {
      animateNumber(document.getElementById("heroRocAuc"), Number(metrics.hybrid.roc_auc) * 100, (v) => v.toFixed(1) + "%");
    }
  } catch {}
}

// ---------------------------------------------------------------------------
// PAGE 2: Live Transaction Checker Controller
// ---------------------------------------------------------------------------

const CHECKER_PRESETS = {
  normal: { amount: 450, user_avg_amount: 1200, receiver_upi: "freshmart@okaxis", tx_type: "P2M_QR", device_type: "Android", city: "Bengaluru", hour: 14, tx_count_1h: 1, receiver_age_days: 420, failed_pin_attempts: 0, is_new_receiver: false, is_new_device: false, is_location_mismatch: false },
  fake_collect: { amount: 18500, user_avg_amount: 1500, receiver_upi: "kyc.update99@ybl", tx_type: "COLLECT_REQUEST", device_type: "Android", city: "Delhi", hour: 22, tx_count_1h: 4, receiver_age_days: 3, failed_pin_attempts: 1, is_new_receiver: true, is_new_device: false, is_location_mismatch: true },
  suspicious_qr: { amount: 6200, user_avg_amount: 1800, receiver_upi: "electro.deals@okicici", tx_type: "P2M_QR", device_type: "Android", city: "Mumbai", hour: 21, tx_count_1h: 2, receiver_age_days: 22, failed_pin_attempts: 0, is_new_receiver: true, is_new_device: false, is_location_mismatch: false },
  account_takeover: { amount: 48000, user_avg_amount: 2000, receiver_upi: "fast.transfer77@ibl", tx_type: "P2P", device_type: "Web_Emulator", city: "Unknown/VPN", hour: 3, tx_count_1h: 8, receiver_age_days: 2, failed_pin_attempts: 3, is_new_receiver: true, is_new_device: true, is_location_mismatch: true },
};

function applyCheckerPreset(key) {
  const p = CHECKER_PRESETS[key];
  if (!p) return;
  document.getElementById("amount").value = p.amount;
  document.getElementById("userAvgAmount").value = p.user_avg_amount;
  document.getElementById("receiverUpi").value = p.receiver_upi;
  document.getElementById("txType").value = p.tx_type;
  document.getElementById("deviceType").value = p.device_type;
  document.getElementById("city").value = p.city;
  document.getElementById("hour").value = p.hour;
  document.getElementById("txCount1h").value = p.tx_count_1h;
  document.getElementById("receiverAgeDays").value = p.receiver_age_days;
  document.getElementById("failedPinAttempts").value = p.failed_pin_attempts;
  document.getElementById("isNewReceiver").checked = p.is_new_receiver;
  document.getElementById("isNewDevice").checked = p.is_new_device;
  document.getElementById("isLocationMismatch").checked = p.is_location_mismatch;
}

function animateSvgGauge(fillId, textId, riskPercent, decision) {
  const fill = document.getElementById(fillId);
  const text = document.getElementById(textId);
  if (!fill || !text) return;
  const arcLen = 283;
  const clamped = Math.max(0, Math.min(100, riskPercent));
  const color = decision === "BLOCK" ? "#ef4444" : decision === "VERIFY" ? "#f59e0b" : "#22c55e";
  fill.style.stroke = color;
  fill.style.strokeDashoffset = arcLen - (arcLen * clamped) / 100;
  animateNumber(text, clamped, (v) => String(Math.round(v)));
}

async function fetchLlmExplanation(result, payload) {
  const details = document.getElementById("llmExplainDetails");
  const textEl = document.getElementById("llmExplanationText");
  const tagEl = document.getElementById("llmProviderTag");
  const discEl = document.getElementById("llmExplainDisclaimer");

  details.style.display = "block";
  tagEl.textContent = "Generating...";
  textEl.innerHTML = `<span class="skeleton" style="width:100%; height:40px;"></span>`;

  const data = await apiFetch("/api/llm/explain", {
    method: "POST",
    body: JSON.stringify({
      decision: result.decision,
      risk_score: result.risk_score,
      reasons: result.reasons,
      amount: payload.amount,
      tx_type: payload.tx_type,
      receiver_upi: payload.receiver_upi,
      hour: payload.hour,
      language: STATE.lang,
    }),
  });
  textEl.textContent = data.explanation;
  tagEl.textContent = formatProviderTag(data.provider_used);
  if (data.disclaimer) discEl.textContent = data.disclaimer;
}

function initCheckerPage() {
  const form = document.getElementById("checkerForm");
  const errBox = document.getElementById("checkerFormError");
  const submitBtn = document.getElementById("checkRiskBtn");

  if (!form.dataset.bound) {
    form.dataset.bound = "1";
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyCheckerPreset(btn.dataset.preset);
        form.requestSubmit();
      });
    });
    document.getElementById("resetCheckerBtn").addEventListener("click", () => {
      applyCheckerPreset("normal");
      errBox.classList.remove("visible");
      form.requestSubmit();
    });
    document.getElementById("verifyOtpBtn").addEventListener("click", () => {
      const entered = document.getElementById("otpInput").value.trim();
      const fb = document.getElementById("otpFeedback");
      if (/^\d{6}$/.test(entered)) {
        fb.style.color = "var(--safe-text)";
        fb.textContent = "Simulated OTP verified — payment approved.";
        showToast("Simulated OTP verified", "success");
      } else {
        fb.style.color = "var(--danger-text)";
        fb.textContent = `Enter any 6 digits (demo OTP: ${STATE.currentOtp || "123456"}).`;
      }
    });
    document.getElementById("cancelOtpBtn").addEventListener("click", () => {
      const fb = document.getElementById("otpFeedback");
      fb.style.color = "var(--danger-text)";
      fb.textContent = "Transaction cancelled and flagged for analyst review.";
      showToast("Transaction cancelled", "warning");
    });
    document.addEventListener("upiLangChanged", () => {
      if (STATE.lastCheckerResult && STATE.lastCheckerPayload) {
        fetchLlmExplanation(STATE.lastCheckerResult, STATE.lastCheckerPayload);
      }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      errBox.classList.remove("visible");

      const amtInput = document.getElementById("amount");
      const upiInput = document.getElementById("receiverUpi");
      amtInput.classList.remove("is-invalid");
      upiInput.classList.remove("is-invalid");

      const amount = parseFloat(amtInput.value);
      const userAvg = parseFloat(document.getElementById("userAvgAmount").value) || 1200;
      const receiverUpi = upiInput.value.trim();
      const hour = parseInt(document.getElementById("hour").value, 10);

      if (isNaN(amount) || amount <= 0 || amount > 500000) {
        amtInput.classList.add("is-invalid");
        errBox.textContent = "Enter a valid amount between ₹1 and ₹5,00,000.";
        errBox.classList.add("visible");
        return;
      }
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test(receiverUpi)) {
        upiInput.classList.add("is-invalid");
        errBox.textContent = "Enter a valid Receiver UPI ID (e.g., freshmart@okaxis).";
        errBox.classList.add("visible");
        return;
      }
      if (isNaN(hour) || hour < 0 || hour > 23) {
        errBox.textContent = "Transaction hour must be between 0 and 23.";
        errBox.classList.add("visible");
        return;
      }

      const payload = {
        sender_upi: "aarav.sharma@okhdfcbank",
        receiver_upi: receiverUpi,
        amount,
        user_avg_amount: userAvg,
        tx_type: document.getElementById("txType").value,
        device_type: document.getElementById("deviceType").value,
        city: document.getElementById("city").value,
        hour,
        tx_count_1h: parseInt(document.getElementById("txCount1h").value, 10) || 0,
        receiver_age_days: parseFloat(document.getElementById("receiverAgeDays").value) || 30,
        failed_pin_attempts: parseInt(document.getElementById("failedPinAttempts").value, 10) || 0,
        is_new_receiver: document.getElementById("isNewReceiver").checked,
        is_new_device: document.getElementById("isNewDevice").checked,
        is_location_mismatch: document.getElementById("isLocationMismatch").checked,
        save_to_db: true,
      };

      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span class="spinner"></span> Scoring...`;

      try {
        const res = await apiFetch("/api/predict", { method: "POST", body: JSON.stringify(payload) });
        STATE.lastCheckerResult = res;
        STATE.lastCheckerPayload = payload;

        animateSvgGauge("gaugeFill", "gaugeScoreText", res.risk_percent, res.decision);
        const badge = document.getElementById("decisionBadge");
        badge.className = `badge badge-lg ${res.decision === "BLOCK" ? "badge-block" : res.decision === "VERIFY" ? "badge-verify" : "badge-approve"}`;
        badge.textContent = res.decision;

        document.getElementById("xgbScoreVal").textContent = formatPct(res.xgb_prob);
        document.getElementById("isoScoreVal").textContent = formatPct(res.anomaly_score);

        const list = document.getElementById("reasonsList");
        list.className = `reasons-list risk-${res.decision.toLowerCase()}`;
        list.innerHTML = res.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("");

        const otpBox = document.getElementById("otpSection");
        if (res.decision === "VERIFY") {
          STATE.currentOtp = "123456";
          document.getElementById("demoOtpCode").textContent = STATE.currentOtp;
          document.getElementById("otpInput").value = "";
          document.getElementById("otpFeedback").textContent = "";
          otpBox.style.display = "block";
        } else {
          otpBox.style.display = "none";
        }

        const receipt = document.getElementById("txReceiptMeta");
        receipt.style.display = "block";
        receipt.textContent = `ID: ${res.transaction_id} · Spend ratio: ${res.amount_ratio}x avg · ${STATE.demoMode ? "Demo Mode Sample" : "Saved to shared transaction store"}`;

        fetchLlmExplanation(res, payload);
      } catch (err) {
        errBox.textContent = err.message || "Unable to score transaction.";
        errBox.classList.add("visible");
        showToast(err.message || "Prediction error", "error");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = t("score_tx_btn");
      }
    });
  }

  applyCheckerPreset("normal");
  form.requestSubmit();
}

// ---------------------------------------------------------------------------
// PAGE 3: Real-Time Monitoring Dashboard Controller (Gradient Charts + Filter)
// ---------------------------------------------------------------------------

function destroyChart(key) {
  if (STATE.charts[key]) {
    STATE.charts[key].destroy();
    delete STATE.charts[key];
  }
}

function makeVerticalGradient(canvasEl, colorTop, colorBottom) {
  const ctx = canvasEl.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 260);
  g.addColorStop(0, colorTop);
  g.addColorStop(1, colorBottom);
  return g;
}

function renderDashboardCharts(stats) {
  if (typeof Chart === "undefined") return;
  const isDark = STATE.theme === "dark";
  const textColor = isDark ? "#cbd5e1" : "#334155";
  const gridColor = isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 23, 42, 0.08)";
  const tooltipBg = isDark ? "rgba(10, 16, 32, 0.94)" : "rgba(255, 255, 255, 0.96)";
  const tooltipTitle = isDark ? "#f1f5f9" : "#0b1324";
  const commonTooltip = {
    backgroundColor: tooltipBg,
    titleColor: tooltipTitle,
    bodyColor: textColor,
    borderColor: "rgba(0, 229, 195, 0.35)",
    borderWidth: 1,
    padding: 10,
    cornerRadius: 10,
  };

  destroyChart("byType");
  const byType = stats.by_tx_type || [];
  STATE.charts.byType = new Chart(document.getElementById("chartByType"), {
    type: "bar",
    data: {
      labels: byType.map((x) => x.tx_type),
      datasets: [
        { label: "Blocked", data: byType.map((x) => x.blocked), backgroundColor: "rgba(239, 68, 68, 0.85)", borderRadius: 7 },
        { label: "Verify", data: byType.map((x) => x.verify), backgroundColor: "rgba(245, 158, 11, 0.85)", borderRadius: 7 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor, usePointStyle: true } }, tooltip: commonTooltip },
      scales: {
        x: { ticks: { color: textColor }, grid: { display: false } },
        y: { ticks: { color: textColor }, grid: { color: gridColor } },
      },
    },
  });

  destroyChart("byHour");
  const byHour = stats.by_hour || [];
  const hourCanvas = document.getElementById("chartByHour");
  STATE.charts.byHour = new Chart(hourCanvas, {
    type: "line",
    data: {
      labels: byHour.map((x) => `${String(x.hour).padStart(2, "0")}:00`),
      datasets: [
        {
          label: "Blocked Frauds",
          data: byHour.map((x) => x.blocked),
          borderColor: "#ef4444",
          borderWidth: 2.4,
          backgroundColor: makeVerticalGradient(hourCanvas, "rgba(239, 68, 68, 0.34)", "rgba(239, 68, 68, 0.0)"),
          fill: true,
          tension: 0.38,
          pointRadius: 2,
          pointHoverRadius: 5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor, usePointStyle: true } }, tooltip: commonTooltip },
      scales: {
        x: { ticks: { color: textColor, maxTicksLimit: 12 }, grid: { display: false } },
        y: { ticks: { color: textColor }, grid: { color: gridColor } },
      },
    },
  });

  destroyChart("riskDist");
  const dist = stats.risk_distribution || [];
  STATE.charts.riskDist = new Chart(document.getElementById("chartRiskDist"), {
    type: "bar",
    data: {
      labels: dist.map((x) => x.bucket),
      datasets: [
        {
          label: "Transactions",
          data: dist.map((x) => x.count),
          backgroundColor: dist.map((_, i) => (i < 3 ? "#22c55e" : i < 7 ? "#f59e0b" : "#ef4444")),
          borderRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: commonTooltip },
      scales: {
        x: { ticks: { color: textColor }, grid: { display: false } },
        y: {
          type: "logarithmic",
          ticks: { color: textColor },
          grid: { color: gridColor },
          title: { display: true, text: "Count (log)", color: textColor },
        },
      },
    },
  });

  renderDailyTrendChart(stats);
}

function renderDailyTrendChart(stats) {
  if (typeof Chart === "undefined") return;
  const isDark = STATE.theme === "dark";
  const textColor = isDark ? "#cbd5e1" : "#334155";
  const gridColor = isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 23, 42, 0.08)";
  const canvas = document.getElementById("chartDailyTrend");
  if (!canvas) return;

  const fullDaily = stats.daily_trend || [];
  const sliceCount = STATE.dailyTrendRange || 14;
  const daily = fullDaily.slice(-sliceCount);
  const subEl = document.getElementById("dailyTrendRangeSub");
  if (subEl) subEl.textContent = `${daily.length}-day synthetic rolling trend.`;

  destroyChart("dailyTrend");
  STATE.charts.dailyTrend = new Chart(canvas, {
    type: "line",
    data: {
      labels: daily.map((x) => x.day.slice(5)),
      datasets: [
        {
          label: "Total Synthetic",
          data: daily.map((x) => x.total),
          borderColor: "#00e5c3",
          borderWidth: 2.4,
          backgroundColor: makeVerticalGradient(canvas, "rgba(0, 229, 195, 0.28)", "rgba(0, 229, 195, 0.0)"),
          fill: true,
          yAxisID: "y",
          tension: 0.35,
          pointRadius: 2.5,
        },
        {
          label: "Blocked Frauds",
          data: daily.map((x) => x.blocked),
          borderColor: "#ef4444",
          borderWidth: 2.2,
          yAxisID: "y1",
          tension: 0.35,
          pointRadius: 2.5,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor, usePointStyle: true } } },
      scales: {
        x: { ticks: { color: textColor }, grid: { display: false } },
        y: { type: "linear", position: "left", ticks: { color: textColor }, grid: { color: gridColor } },
        y1: { type: "linear", position: "right", ticks: { color: "#ef4444" }, grid: { drawOnChartArea: false } },
      },
    },
  });
}

function buildFeedRowHtml(tx, isNew = false) {
  const riskPct = tx.risk_percent != null ? tx.risk_percent : Math.round((tx.risk_score || 0) * 100);
  const topReason = (tx.reasons && tx.reasons[0]) || "Standard synthetic profile";
  return `
    <tr class="${isNew ? "row-new" : ""}">
      <td class="mono">${escapeHtml(shortTime(tx.timestamp))}</td>
      <td><code>${escapeHtml(tx.id)}</code></td>
      <td class="mono">${escapeHtml(maskUpiDemo(tx.receiver_upi))}</td>
      <td><span class="badge badge-neutral">${escapeHtml(tx.tx_type)}</span></td>
      <td>${escapeHtml(tx.city || "N/A")}</td>
      <td class="mono"><strong>${formatINR(tx.amount)}</strong></td>
      <td class="mono"><strong>${riskPct}/100</strong></td>
      <td>${decisionBadgeHtml(tx.decision)}</td>
      <td style="max-width:250px; font-size:0.81rem; color:var(--text-secondary);">${escapeHtml(topReason)}</td>
    </tr>
  `;
}

async function refreshDashboardStats() {
  const stats = await apiFetch("/api/stats");
  STATE.cachedStats = stats;
  document.getElementById("kpiTotalTx").textContent = Number(stats.total_transactions).toLocaleString("en-IN");
  document.getElementById("kpiApprovedMeta").textContent = `Approved: ${Number(stats.approved_count).toLocaleString("en-IN")}`;
  document.getElementById("kpiFraudDetected").textContent = Number(stats.fraud_detected).toLocaleString("en-IN");
  document.getElementById("kpiFraudRateMeta").textContent = `Block rate: ${stats.fraud_rate_percent}%`;
  const pill = document.getElementById("kpiFraudRatePill");
  if (pill) pill.textContent = `${stats.fraud_rate_percent}%`;
  document.getElementById("kpiFalseAlarm").textContent = `${stats.false_alarm_rate_percent}%`;
  document.getElementById("kpiVerifyMeta").textContent = `Step-up Verify: ${Number(stats.verify_flagged).toLocaleString("en-IN")}`;
  document.getElementById("kpiAmountSaved").textContent = formatINR(stats.amount_saved_inr);
  renderDashboardCharts(stats);
}

async function initDashboardPage() {
  const tbody = document.getElementById("liveFeedBody");
  const toggleBtn = document.getElementById("toggleStreamBtn");
  const simBtn = document.getElementById("simulateNowBtn");
  const liveDot = document.getElementById("liveDot");
  const liveStatus = document.getElementById("liveStatusLabel");
  const feedCountBadge = document.getElementById("feedCountBadge");
  const errBanner = document.getElementById("streamErrorBanner");
  const errText = document.getElementById("streamErrorText");
  const retryStreamBtn = document.getElementById("retryStreamBtn");

  let inFlight = false;

  function setStreamUiState(mode, detail = "") {
    liveDot.className = "live-dot";
    if (mode === "loading") {
      liveDot.classList.add("loading");
      liveStatus.textContent = detail || "Loading synthetic stream...";
      errBanner.classList.remove("visible");
    } else if (mode === "paused") {
      liveDot.classList.add("paused");
      liveStatus.textContent = "Live Stream Paused";
      errBanner.classList.remove("visible");
    } else if (mode === "error") {
      liveDot.classList.add("error");
      liveStatus.textContent = "Stream Error";
      errText.textContent = detail || "Unable to fetch synthetic transaction.";
      errBanner.classList.add("visible");
    } else {
      liveStatus.textContent = STATE.demoMode ? "Demo Stream Active (4s)" : "Live Stream Active (4s)";
      errBanner.classList.remove("visible");
    }
  }

  async function pullSimulatedTx(isManual = false) {
    if (inFlight) return;
    inFlight = true;
    if (isManual) setStreamUiState("loading", "Generating synthetic transaction...");
    try {
      const tx = await apiFetch("/api/simulate");
      STATE.liveEventCount += 1;
      feedCountBadge.textContent = `${STATE.liveEventCount} live events`;
      if (tbody.querySelector("td[colspan]")) tbody.innerHTML = "";
      tbody.insertAdjacentHTML("afterbegin", buildFeedRowHtml(tx, true));
      while (tbody.children.length > 20) tbody.removeChild(tbody.lastElementChild);
      setStreamUiState(STATE.streamPaused ? "paused" : "active");
      if (STATE.liveEventCount % 3 === 0) refreshDashboardStats().catch(() => {});
    } catch (err) {
      setStreamUiState("error", err.message || "Error fetching /api/simulate.");
    } finally {
      inFlight = false;
    }
  }

  setStreamUiState("loading", "Loading synthetic dashboard...");
  try {
    await refreshDashboardStats();
    const recent = await apiFetch("/api/transactions?limit=12");
    if (recent.items && recent.items.length > 0) {
      tbody.innerHTML = recent.items.map((tx) => buildFeedRowHtml(tx, false)).join("");
    }
    setStreamUiState(STATE.streamPaused ? "paused" : "active");
  } catch (err) {
    setStreamUiState("error", err.message || "Dashboard API error.");
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--danger-text);">${escapeHtml(err.message || "Unable to load transactions.")}</td></tr>`;
  }

  if (!simBtn.dataset.bound) {
    simBtn.dataset.bound = "1";
    simBtn.addEventListener("click", () => pullSimulatedTx(true));
    retryStreamBtn.addEventListener("click", async () => {
      STATE.streamPaused = false;
      toggleBtn.textContent = "Pause";
      await pullSimulatedTx(true);
      refreshDashboardStats().catch(() => {});
    });
    toggleBtn.addEventListener("click", () => {
      STATE.streamPaused = !STATE.streamPaused;
      toggleBtn.textContent = STATE.streamPaused ? "Resume" : "Pause";
      setStreamUiState(STATE.streamPaused ? "paused" : "active");
    });
    document.querySelectorAll("[data-range]").forEach((chip) => {
      chip.addEventListener("click", () => {
        STATE.dailyTrendRange = Number(chip.dataset.range || 14);
        document.querySelectorAll("[data-range]").forEach((c) => c.classList.toggle("active", c === chip));
        if (STATE.cachedStats) renderDailyTrendChart(STATE.cachedStats);
      });
    });
  }

  clearInterval(STATE.streamTimer);
  STATE.streamTimer = setInterval(() => {
    if (!STATE.streamPaused) pullSimulatedTx(false);
  }, 4000);
}

// ---------------------------------------------------------------------------
// PAGE 4: Fraud Analyst Panel (Sortable Table + Side Drawer + Admin Sign-In)
// ---------------------------------------------------------------------------

function renderRetrainComparison(data) {
  const card = document.getElementById("retrainComparisonCard");
  const body = document.getElementById("retrainCompareBody");
  const note = document.getElementById("retrainTimestampNote");
  if (!data || !data.before || !data.after) return;
  card.style.display = "block";
  note.textContent = `Retraining demo run at ${new Date(data.retrained_at).toLocaleString()} using ${data.feedback_count ?? data.feedback_counts?.total_reviewed ?? 0} analyst-confirmed labels.`;

  const rows = [
    ["Precision", data.before.precision, data.after.precision],
    ["Recall", data.before.recall, data.after.recall],
    ["F1-Score", data.before.f1_score, data.after.f1_score],
    ["ROC-AUC", data.before.roc_auc, data.after.roc_auc],
    ["PR-AUC", data.before.pr_auc, data.after.pr_auc],
  ];
  body.innerHTML = rows
    .map(([name, b, a]) => {
      const diff = (a - b) * 100;
      const sign = diff > 0 ? "+" : "";
      const cls = diff > 0.01 ? "badge-approve" : diff < -0.01 ? "badge-block" : "badge-neutral";
      return `<tr><td><strong>${name}</strong></td><td class="mono">${formatPct(b)}</td><td class="mono"><strong>${formatPct(a)}</strong></td><td><span class="badge ${cls} mono">${sign}${diff.toFixed(2)}%</span></td></tr>`;
    })
    .join("");
}

async function initAnalystPage() {
  const tbody = document.getElementById("analystTableBody");
  const filterDecision = document.getElementById("filterDecision");
  const filterTxType = document.getElementById("filterTxType");
  const filterStatus = document.getElementById("filterReviewStatus");
  const filterSearch = document.getElementById("filterSearch");
  const retrainBtn = document.getElementById("retrainModelBtn");

  const authBadge = document.getElementById("adminAuthStatusBadge");
  const authHelp = document.getElementById("adminAuthHelpText");
  const loginForm = document.getElementById("adminLoginForm");
  const signedInControls = document.getElementById("adminSignedInControls");
  const signedInUser = document.getElementById("adminSignedInUser");

  const drawerBackdrop = document.getElementById("caseDrawerBackdrop");
  let loadedItems = [];
  let sortKey = "time";
  let sortDir = -1;
  let activeDrawerTx = null;

  function updateFeedbackKpis(fb) {
    if (!fb) return;
    document.getElementById("fbTotalReviewed").textContent = fb.total_reviewed ?? 0;
    document.getElementById("fbConfirmedFraud").textContent = fb.confirmed_fraud ?? 0;
    document.getElementById("fbConfirmedGenuine").textContent = fb.confirmed_genuine ?? 0;
  }

  function canWrite() {
    return STATE.demoMode || STATE.adminAuthenticated;
  }

  function syncAdminUi(authenticated, username, authConfigured = true) {
    STATE.adminAuthenticated = Boolean(authenticated);
    STATE.adminUsername = username || null;

    if (STATE.demoMode) {
      authBadge.className = "badge badge-approve";
      authBadge.textContent = "Local Demo Mode (Simulated Analyst Actions Unlocked)";
      authHelp.textContent = "Running in offline browser Demo Mode. Connect to the live backend to test server-enforced Analyst Admin sign-in.";
      loginForm.style.display = "none";
      signedInControls.style.display = "none";
      retrainBtn.disabled = false;
    } else if (!authConfigured) {
      authBadge.className = "badge badge-block";
      authBadge.textContent = "Admin Auth Not Configured on Server";
      authHelp.textContent = "Set ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET in environment variables to enable analyst write actions.";
      loginForm.style.display = "none";
      signedInControls.style.display = "none";
      retrainBtn.disabled = true;
    } else if (authenticated) {
      authBadge.className = "badge badge-approve";
      authBadge.textContent = "Analyst Admin Signed In";
      authHelp.textContent = "Write actions unlocked: confirm Fraud/Genuine labels or run the retraining demo.";
      loginForm.style.display = "none";
      signedInControls.style.display = "flex";
      signedInUser.textContent = `Signed in: ${username}`;
      retrainBtn.disabled = false;
    } else {
      authBadge.className = "badge badge-verify";
      authBadge.textContent = "Read-Only View · Analyst Sign-In Required";
      authHelp.textContent = "Sign in with server-configured Analyst Admin credentials to confirm Fraud/Genuine or run the retraining demo.";
      loginForm.style.display = "flex";
      signedInControls.style.display = "none";
      retrainBtn.disabled = true;
    }

    const disableWrite = !canWrite();
    tbody.querySelectorAll(".btn-mark-fraud, .btn-mark-genuine").forEach((b) => (b.disabled = disableWrite));
    document.getElementById("drawerConfirmFraudBtn").disabled = disableWrite;
    document.getElementById("drawerMarkGenuineBtn").disabled = disableWrite;
  }

  function renderSortedTable() {
    if (!loadedItems.length) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="empty-state-icon">🛡️</div><strong>No flagged cases match your filter</strong><div style="font-size:0.82rem;">Try clearing your search or switching to All Flagged.</div></div></td></tr>`;
      return;
    }
    const sorted = [...loadedItems].sort((a, b) => {
      if (sortKey === "risk") return ((a.risk_score || 0) - (b.risk_score || 0)) * sortDir;
      if (sortKey === "amount") return ((a.amount || 0) - (b.amount || 0)) * sortDir;
      return String(a.timestamp || "").localeCompare(String(b.timestamp || "")) * sortDir;
    });

    const writeDisabledAttr = !canWrite() ? "disabled title='Sign in as Analyst Admin first'" : "";
    tbody.innerHTML = sorted
      .map((tx) => {
        const riskPct = Math.round((tx.risk_score || 0) * 100);
        const reasonsHtml = (tx.reasons || []).slice(0, 2).map((r) => `<div>• ${escapeHtml(r)}</div>`).join("");
        let statusBadge = `<span class="badge badge-neutral">Pending</span>`;
        if (tx.analyst_label === 1) statusBadge = `<span class="badge badge-block">Confirmed Fraud</span>`;
        if (tx.analyst_label === 0) statusBadge = `<span class="badge badge-approve">Marked Genuine</span>`;

        return `
          <tr class="clickable-row" data-tx-id="${escapeHtml(tx.id)}">
            <td>
              <strong><code>${escapeHtml(tx.id)}</code></strong><br/>
              <small class="mono" style="color:var(--text-muted);">${escapeHtml(maskUpiDemo(tx.receiver_upi))} · ${escapeHtml(tx.city || "")}</small>
            </td>
            <td>
              <strong class="mono">${formatINR(tx.amount)}</strong><br/>
              <span class="badge badge-neutral" style="font-size:0.68rem;">${escapeHtml(tx.tx_type)}</span>
            </td>
            <td>
              <strong class="mono">${riskPct}/100</strong><br/>
              ${decisionBadgeHtml(tx.decision)}
            </td>
            <td style="font-size:0.8rem; max-width:280px; color:var(--text-secondary);">${reasonsHtml}</td>
            <td class="status-cell">${statusBadge}</td>
            <td>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="btn btn-danger btn-sm btn-mark-fraud" data-id="${escapeHtml(tx.id)}" ${writeDisabledAttr}>Fraud</button>
                <button type="button" class="btn btn-safe btn-sm btn-mark-genuine" data-id="${escapeHtml(tx.id)}" ${writeDisabledAttr}>Genuine</button>
                <button type="button" class="btn btn-outline btn-sm btn-open-drawer" data-id="${escapeHtml(tx.id)}">Details →</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function openCaseDrawer(txId) {
    const tx = loadedItems.find((x) => x.id === txId);
    if (!tx) return;
    activeDrawerTx = tx;
    document.getElementById("drawerTitle").textContent = tx.id;
    document.getElementById("drawerSourceBadge").textContent = `${tx.decision} · ${tx.source || "synthetic"}`;
    document.getElementById("drawerRiskVal").textContent = `${Math.round((tx.risk_score || 0) * 100)}/100`;
    document.getElementById("drawerAmountVal").textContent = formatINR(tx.amount);
    document.getElementById("drawerMetaBox").innerHTML = `
      <div><strong>Receiver:</strong> <code>${escapeHtml(maskUpiDemo(tx.receiver_upi))}</code></div>
      <div><strong>Channel &amp; Device:</strong> ${escapeHtml(tx.tx_type)} · ${escapeHtml(tx.device_type || "Android")}</div>
      <div><strong>City &amp; Hour:</strong> ${escapeHtml(tx.city || "N/A")} · ${escapeHtml(String(tx.hour ?? "--"))}:00</div>
      <div><strong>Time:</strong> ${escapeHtml(shortTime(tx.timestamp))}</div>
    `;
    const rList = document.getElementById("drawerReasonsList");
    rList.className = `reasons-list risk-${String(tx.decision || "verify").toLowerCase()}`;
    rList.innerHTML = (tx.reasons || []).map((r) => `<li>${escapeHtml(r)}</li>`).join("");
    document.getElementById("drawerSummaryWrap").style.display = "none";
    document.getElementById("drawerConfirmFraudBtn").disabled = !canWrite();
    document.getElementById("drawerMarkGenuineBtn").disabled = !canWrite();
    drawerBackdrop.classList.add("open");
  }

  async function submitFeedbackAction(txId, label) {
    try {
      const res = await apiFetch("/api/feedback", {
        method: "POST",
        body: JSON.stringify({ transaction_id: txId, label }),
      });
      updateFeedbackKpis(res.feedback_counts);
      const item = loadedItems.find((x) => x.id === txId);
      if (item) item.analyst_label = label === "fraud" ? 1 : 0;
      renderSortedTable();
      showToast(`Saved feedback for ${txId} (${label.toUpperCase()})`, "success");
    } catch (err) {
      if (err.status === 401) syncAdminUi(false, null, true);
      showToast(err.message || "Analyst sign-in required.", "error");
    }
  }

  async function loadQueue() {
    const params = new URLSearchParams({ flagged_only: "true", limit: "40" });
    if (filterDecision.value !== "ALL") params.set("decision", filterDecision.value);
    if (filterTxType.value !== "ALL") params.set("tx_type", filterTxType.value);
    if (filterStatus.value !== "all") params.set("review_status", filterStatus.value);
    if (filterSearch.value.trim()) params.set("search", filterSearch.value.trim());

    try {
      const [txRes, statsRes] = await Promise.all([
        apiFetch(`/api/transactions?${params.toString()}`),
        apiFetch("/api/stats"),
      ]);
      updateFeedbackKpis(statsRes.feedback);
      loadedItems = txRes.items || [];
      renderSortedTable();
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--danger-text);">${escapeHtml(err.message || "Unable to load flagged queue.")}</td></tr>`;
    }
  }

  if (!tbody.dataset.bound) {
    tbody.dataset.bound = "1";

    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const username = document.getElementById("adminUsernameInput").value.trim();
      const password = document.getElementById("adminPasswordInput").value;
      const loginBtn = document.getElementById("adminLoginBtn");
      loginBtn.disabled = true;
      try {
        const res = await apiFetch("/api/admin/login", { method: "POST", body: JSON.stringify({ username, password }) });
        STATE.adminToken = res.token || null;
        document.getElementById("adminPasswordInput").value = "";
        syncAdminUi(true, res.username, true);
        showToast(`Signed in as ${res.username}`, "success");
      } catch (err) {
        showToast(err.message || "Sign-in failed.", "error");
      } finally {
        loginBtn.disabled = false;
      }
    });

    document.getElementById("adminLogoutBtn").addEventListener("click", async () => {
      try { await apiFetch("/api/admin/logout", { method: "POST" }); } catch {}
      STATE.adminToken = null;
      syncAdminUi(false, null, true);
      showToast("Signed out of Analyst session.", "info");
    });

    document.querySelectorAll("th.sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.sort;
        if (sortKey === key) sortDir *= -1;
        else { sortKey = key; sortDir = -1; }
        renderSortedTable();
      });
    });

    tbody.addEventListener("click", async (e) => {
      const fraudBtn = e.target.closest(".btn-mark-fraud");
      const genuineBtn = e.target.closest(".btn-mark-genuine");
      if (fraudBtn) return submitFeedbackAction(fraudBtn.dataset.id, "fraud");
      if (genuineBtn) return submitFeedbackAction(genuineBtn.dataset.id, "genuine");
      const row = e.target.closest("tr[data-tx-id]");
      if (row) openCaseDrawer(row.dataset.txId);
    });

    document.getElementById("closeDrawerBtn").addEventListener("click", () => drawerBackdrop.classList.remove("open"));
    drawerBackdrop.addEventListener("click", (e) => {
      if (e.target === drawerBackdrop) drawerBackdrop.classList.remove("open");
    });
    document.getElementById("drawerConfirmFraudBtn").addEventListener("click", () => activeDrawerTx && submitFeedbackAction(activeDrawerTx.id, "fraud"));
    document.getElementById("drawerMarkGenuineBtn").addEventListener("click", () => activeDrawerTx && submitFeedbackAction(activeDrawerTx.id, "genuine"));

    document.getElementById("drawerGenSummaryBtn").addEventListener("click", async () => {
      if (!activeDrawerTx) return;
      const wrap = document.getElementById("drawerSummaryWrap");
      const txt = document.getElementById("drawerSummaryText");
      const prov = document.getElementById("drawerSummaryProvider");
      wrap.style.display = "block";
      prov.textContent = "Generating...";
      txt.innerHTML = `<span class="skeleton" style="width:100%; height:64px;"></span>`;
      try {
        const res = await apiFetch("/api/llm/case-summary", {
          method: "POST",
          body: JSON.stringify({ transaction_id: activeDrawerTx.id, language: STATE.lang }),
        });
        txt.textContent = res.summary;
        prov.textContent = formatProviderTag(res.provider_used);
        if (res.disclaimer) document.getElementById("drawerSummaryDisc").textContent = res.disclaimer;
      } catch (err) {
        txt.textContent = err.message || "Unable to generate summary.";
        prov.textContent = "Error";
      }
    });

    document.getElementById("drawerCopySummaryBtn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(document.getElementById("drawerSummaryText").textContent);
        showToast("Case report copied to clipboard!", "success");
      } catch {
        showToast("Select and copy the report manually.", "warning");
      }
    });

    retrainBtn.addEventListener("click", async () => {
      retrainBtn.disabled = true;
      retrainBtn.innerHTML = `<span class="spinner"></span> Running Retraining Demo...`;
      try {
        const res = await apiFetch("/api/retrain", { method: "POST" });
        renderRetrainComparison(res);
        showToast("Retraining demo complete! Metrics updated.", "success");
      } catch (err) {
        if (err.status === 401) syncAdminUi(false, null, true);
        showToast(err.message || "Analyst sign-in required.", "error");
      } finally {
        retrainBtn.disabled = !canWrite();
        retrainBtn.textContent = "Run Retraining Demo";
      }
    });

    filterDecision.addEventListener("change", loadQueue);
    filterTxType.addEventListener("change", loadQueue);
    filterStatus.addEventListener("change", loadQueue);
    document.getElementById("refreshQueueBtn").addEventListener("click", loadQueue);
    filterSearch.addEventListener("input", debounce(loadQueue, 260));
  }

  try {
    const me = await apiFetch("/api/admin/me");
    syncAdminUi(me.authenticated, me.username, me.auth_configured);
  } catch {
    syncAdminUi(false, null, true);
  }
  await loadQueue();

  try {
    const metrics = await apiFetch("/api/metrics");
    if (metrics.retrain_history && metrics.retrain_history.length > 0) {
      const latest = metrics.retrain_history[0];
      renderRetrainComparison({
        retrained_at: latest.retrained_at,
        feedback_count: latest.feedback_count,
        before: latest.before_metrics,
        after: latest.after_metrics,
      });
    }
  } catch {}
}

// ---------------------------------------------------------------------------
// PAGE 5: Model Performance Controller (Count-Up + ROC + Feature Importance)
// ---------------------------------------------------------------------------

async function initPerformancePage() {
  const m = await apiFetch("/api/metrics");
  const h = m.hybrid;

  animateNumber(document.getElementById("metricPrecision"), h.precision * 100, (v) => v.toFixed(1) + "%");
  animateNumber(document.getElementById("metricRecall"), h.recall * 100, (v) => v.toFixed(1) + "%");
  animateNumber(document.getElementById("metricF1"), h.f1_score * 100, (v) => v.toFixed(1) + "%");
  animateNumber(document.getElementById("metricRocAuc"), h.roc_auc * 100, (v) => v.toFixed(1) + "%");
  document.getElementById("metricPrAucMeta").textContent = `PR-AUC: ${formatPct(h.pr_auc)}`;
  document.getElementById("metricsTrainedBadge").textContent = `${Number(m.dataset_size).toLocaleString("en-IN")} synthetic rows · ${m.fraud_rate_percent}% fraud`;

  if (m.accuracy_paradox?.explanation) {
    document.getElementById("accuracyParadoxText").textContent = m.accuracy_paradox.explanation;
  }

  const cm = h.confusion_matrix;
  document.getElementById("cmTN").textContent = Number(cm.tn).toLocaleString("en-IN");
  document.getElementById("cmFP").textContent = Number(cm.fp).toLocaleString("en-IN");
  document.getElementById("cmFN").textContent = Number(cm.fn).toLocaleString("en-IN");
  document.getElementById("cmTP").textContent = Number(cm.tp).toLocaleString("en-IN");

  const smote = m.comparison.smote_xgboost;
  const weighted = m.comparison.class_weighted_xgboost;
  document.getElementById("strategyCompareBody").innerHTML = [
    { name: "Hybrid (70% SMOTE-XGB + 30% IsoForest) ★", ...h },
    smote,
    weighted,
  ]
    .map(
      (r) =>
        `<tr><td><strong>${escapeHtml(r.name)}</strong></td><td class="mono">${formatPct(r.precision)}</td><td class="mono">${formatPct(r.recall)}</td><td class="mono"><strong>${formatPct(r.f1_score)}</strong></td><td class="mono">${formatPct(r.roc_auc)}</td><td class="mono">${formatPct(r.pr_auc)}</td></tr>`
    )
    .join("");

  if (typeof Chart === "undefined") return;
  const isDark = STATE.theme === "dark";
  const textColor = isDark ? "#cbd5e1" : "#334155";
  const gridColor = isDark ? "rgba(148, 163, 184, 0.12)" : "rgba(15, 23, 42, 0.08)";

  destroyChart("rocCurve");
  const rocCanvas = document.getElementById("chartRocCurve");
  STATE.charts.rocCurve = new Chart(rocCanvas, {
    type: "line",
    data: {
      datasets: [
        {
          label: `Hybrid Ensemble (AUC = ${h.roc_auc.toFixed(3)})`,
          data: h.roc_curve.fpr.map((x, i) => ({ x, y: h.roc_curve.tpr[i] })),
          borderColor: "#00e5c3",
          backgroundColor: makeVerticalGradient(rocCanvas, "rgba(0, 229, 195, 0.28)", "rgba(0, 229, 195, 0.0)"),
          fill: true,
          pointRadius: 0,
          borderWidth: 2.5,
        },
        {
          label: `SMOTE XGBoost (AUC = ${smote.roc_auc.toFixed(3)})`,
          data: smote.roc_curve.fpr.map((x, i) => ({ x, y: smote.roc_curve.tpr[i] })),
          borderColor: "#3b82f6",
          pointRadius: 0,
          borderWidth: 2,
        },
        {
          label: "Random Guess (0.500)",
          data: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
          borderColor: "#64748b",
          borderDash: [6, 6],
          pointRadius: 0,
          borderWidth: 1.4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      parsing: false,
      plugins: { legend: { labels: { color: textColor, usePointStyle: true } } },
      scales: {
        x: { type: "linear", min: 0, max: 1, title: { display: true, text: "False Positive Rate", color: textColor }, ticks: { color: textColor }, grid: { color: gridColor } },
        y: { type: "linear", min: 0, max: 1, title: { display: true, text: "True Positive Rate", color: textColor }, ticks: { color: textColor }, grid: { color: gridColor } },
      },
    },
  });

  destroyChart("featImp");
  const fi = m.feature_importance || [];
  STATE.charts.featImp = new Chart(document.getElementById("chartFeatureImportance"), {
    type: "bar",
    data: {
      labels: fi.map((f) => f.label),
      datasets: [{ label: "Importance (%)", data: fi.map((f) => Number((f.importance * 100).toFixed(1))), backgroundColor: "#00e5c3", borderRadius: 6 }],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { title: { display: true, text: "Importance (%)", color: textColor }, ticks: { color: textColor }, grid: { color: gridColor } },
        y: { ticks: { color: textColor }, grid: { display: false } },
      },
    },
  });
}

// ---------------------------------------------------------------------------
// PAGE 6: Scam Message Analyzer Controller (Highlighted Red-Flag Phrases)
// ---------------------------------------------------------------------------

const SCAM_EXAMPLES = {
  kyc: "URGENT: Dear SBI customer, your YONO & UPI account will be BLOCKED within 2 hours due to incomplete PAN KYC. Click http://bit.ly/sbi-kyc-verify-now and share OTP immediately to avoid suspension.",
  qr_refund: "Hello sir, I am buying your sofa on OLX for ₹8,500. I am sending payment via Army merchant account. Please scan this QR code and enter your UPI PIN to RECEIVE ₹8,500 instantly into your bank account.",
  lottery: "CONGRATULATIONS! Your mobile number 9876543210 won ₹25,000 Diwali UPI Cashback! Open PhonePe/GPay and ACCEPT the ₹25,000 Collect Request from cashback.win@ybl within 10 minutes to claim your prize.",
  safe: "HDFC Bank: Rs.450.00 debited from A/c **4821 on 07-12-26 to VPA freshmart@okaxis (UPI Ref No 634189021145). If not done by you, call 18002586161.",
};

function highlightScamPhrasesHtml(maskedText, isSafe) {
  let html = escapeHtml(maskedText);
  if (isSafe) return html;
  const triggerRegex = /(URGENT|BLOCKED|within \d+ (?:hours|minutes)|PAN KYC|bit\.ly\/\S+|http:\/\/\S+|share OTP|enter your UPI PIN|scan this QR code|RECEIVE ₹?[\d,]+|CONGRATULATIONS|Collect Request|ACCEPT|cashback|won ₹?[\d,]+|immediately|suspension)/gi;
  return html.replace(triggerRegex, '<mark class="scam-highlight">$1</mark>');
}

function initScamAnalyzerPage() {
  const form = document.getElementById("scamAnalyzerForm");
  const input = document.getElementById("scamMessageInput");
  const errBox = document.getElementById("scamFormError");
  const btn = document.getElementById("analyzeMsgBtn");

  async function runAnalysis() {
    const message = input.value.trim();
    errBox.classList.remove("visible");
    if (message.length < 5) {
      errBox.textContent = "Please paste a message of at least 5 characters.";
      errBox.classList.add("visible");
      return;
    }

    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> Analyzing...`;

    try {
      const res = await apiFetch("/api/llm/analyze-message", {
        method: "POST",
        body: JSON.stringify({ message, language: STATE.lang }),
      });

      document.getElementById("scamResultEmpty").style.display = "none";
      document.getElementById("scamResultBody").style.display = "block";

      const badge = document.getElementById("scamLabelBadge");
      const lbl = String(res.label || "Suspicious");
      badge.className = `badge badge-lg ${lbl === "Scam" ? "badge-scam" : lbl === "Suspicious" ? "badge-suspicious" : "badge-safe"}`;
      badge.textContent = lbl.toUpperCase();

      document.getElementById("scamProviderTag").textContent = formatProviderTag(res.provider_used);
      document.getElementById("scamTypeVal").textContent = res.scam_type || "None";
      const conf = Number(res.confidence ?? 0);
      document.getElementById("scamConfidenceVal").textContent = `${conf}%`;
      const confFill = document.getElementById("scamConfBarFill");
      confFill.style.width = `${conf}%`;
      confFill.style.background = lbl === "Scam" ? "var(--danger)" : lbl === "Suspicious" ? "var(--warn)" : "var(--safe)";

      document.getElementById("scamHighlightedBox").innerHTML = highlightScamPhrasesHtml(
        res.masked_preview || maskPiiTextDemo(message),
        lbl === "Safe"
      );

      const flagsList = document.getElementById("scamRedFlagsList");
      flagsList.className = `reasons-list ${lbl === "Scam" ? "risk-block" : lbl === "Suspicious" ? "risk-verify" : "risk-approve"}`;
      flagsList.innerHTML = (res.red_flags || []).map((f) => `<li>${escapeHtml(f)}</li>`).join("");

      document.getElementById("scamAdviceText").textContent = res.advice || "";
      if (res.disclaimer) document.getElementById("scamDisclaimer").textContent = res.disclaimer;
    } catch (err) {
      errBox.textContent = err.message || "Unable to analyze message.";
      errBox.classList.add("visible");
    } finally {
      btn.disabled = false;
      btn.textContent = t("analyze_msg_btn");
    }
  }

  if (!form.dataset.bound) {
    form.dataset.bound = "1";
    document.querySelectorAll("[data-scam-preset]").forEach((pBtn) => {
      pBtn.addEventListener("click", () => {
        input.value = SCAM_EXAMPLES[pBtn.dataset.scamPreset] || "";
        form.requestSubmit();
      });
    });
    document.getElementById("clearScamBtn").addEventListener("click", () => {
      input.value = "";
      errBox.classList.remove("visible");
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      runAnalysis();
    });
    document.addEventListener("upiLangChanged", () => {
      if (input.value.trim().length >= 5 && document.getElementById("scamResultBody").style.display === "block") {
        runAnalysis();
      }
    });
  }
}

// ---------------------------------------------------------------------------
// PAGE 7: Simulated UPI Pay Controller (Scanning Shield, 6-Box OTP, Guided Tour)
// ---------------------------------------------------------------------------

const SAMPLE_QR_SCENARIOS = {
  friend: {
    uri: "upi://pay?pa=priya.nair@okhdfcbank&pn=Priya%20Nair&am=450&cu=INR&tn=Coffee%20split",
    user: { name: "Priya Nair", upi_id: "priya.nair@okhdfcbank", account_age_days: 680, is_known_contact: true, city: "Bengaluru", device: "Android", hour: 14 },
  },
  merchant: {
    uri: "upi://pay?pa=electro.deals@okicici&pn=Electro%20Deals%20Store&am=6200&cu=INR&tn=Wireless%20earbuds%20order",
    user: { name: "Electro Deals Store", upi_id: "electro.deals@okicici", account_age_days: 22, is_known_contact: false, city: "Mumbai", device: "Android", hour: 21 },
  },
  scam: {
    uri: "upi://pay?pa=kyc.reward99@ybl&pn=Instant%20Cashback%20Claim&am=24500&cu=INR&tn=Claim%20Rs25000%20Cashback",
    user: { name: "Instant Cashback Claim", upi_id: "kyc.reward99@ybl", account_age_days: 2, is_known_contact: false, city: "Unknown/VPN", device: "Android", hour: 2 },
  },
};

function parseUpiUri(rawText) {
  const trimmed = String(rawText || "").trim();
  if (!trimmed.toLowerCase().startsWith("upi://pay")) return null;
  try {
    const parsed = new URL(trimmed.replace(/^upi:\/\/pay/i, "https://upi.local/pay"));
    const p = parsed.searchParams;
    const pa = (p.get("pa") || "").trim();
    if (!pa || !pa.includes("@")) return null;
    return {
      upi_id: pa,
      name: (p.get("pn") || pa.split("@")[0]).trim(),
      amount: p.get("am") ? parseFloat(p.get("am")) : null,
      note: (p.get("tn") || "").trim(),
    };
  } catch {
    return null;
  }
}

function buildUpiDeepLink(upiId, name, amount, note) {
  const q = new URLSearchParams({ pa: upiId, pn: name || upiId.split("@")[0], cu: "INR" });
  if (amount && Number(amount) > 0) q.set("am", String(amount));
  if (note) q.set("tn", note);
  return `upi://pay?${q.toString()}`;
}

function downloadQrFromContainer(containerId, filename) {
  const box = document.getElementById(containerId);
  if (!box) return;
  const canvas = box.querySelector("canvas");
  const img = box.querySelector("img");
  const dataUrl = canvas ? canvas.toDataURL("image/png") : img?.src || "";
  if (!dataUrl) {
    showToast("QR image is still rendering.", "warning");
    return;
  }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename || "upi-shield-qr.png";
  a.click();
}

async function initPayPage() {
  const payState = {
    method: "QR",
    receiver: { ...SAMPLE_QR_SCENARIOS.friend.user },
    pendingPayload: null,
    lastPredictResult: null,
    scanner: null,
    cameraActive: false,
    otpTimer: null,
    guidedStep: 0,
  };

  const otpBoxes = [...document.querySelectorAll("#payOtp6Grid .otp-digit")];

  function getOtp6Value() {
    return otpBoxes.map((b) => b.value.trim()).join("");
  }

  function clearOtp6() {
    otpBoxes.forEach((b) => (b.value = ""));
  }

  function startOtpCountdown() {
    clearInterval(payState.otpTimer);
    let secs = 60;
    const el = document.getElementById("payOtpCountdown");
    el.textContent = "00:60";
    payState.otpTimer = setInterval(() => {
      secs -= 1;
      el.textContent = `00:${String(Math.max(0, secs)).padStart(2, "0")}`;
      if (secs <= 0) {
        clearInterval(payState.otpTimer);
        el.textContent = "Expired · Retry";
      }
    }, 1000);
  }

  function updateReceiverCard() {
    const r = payState.receiver;
    document.getElementById("payReceiverNameDisplay").textContent = r.name || "UPI Receiver";
    document.getElementById("payReceiverUpiDisplay").textContent = r.upi_id || "--";
    document.getElementById("payReceiverMetaDisplay").textContent =
      `${r.is_known_contact ? "Known contact" : "New / First-time receiver"} · Account age ${r.account_age_days ?? 5} days`;
    document.getElementById("payMethodBadge").textContent = payState.method;
    if (r.city) {
      const citySel = document.getElementById("payCity");
      if ([...citySel.options].some((o) => o.value === r.city)) citySel.value = r.city;
    }
    if (r.device) document.getElementById("payDevice").value = r.device;
  }

  function renderWalletUi(wallet) {
    if (!wallet) return;
    document.getElementById("walletBalanceDisplay").textContent =
      "₹" + Number(wallet.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    document.getElementById("walletHolderDisplay").textContent = `${wallet.holder_name} · ${wallet.upi_id} · Starting ₹50,000`;

    const history = wallet.history || [];
    document.getElementById("walletHistoryCount").textContent = `${history.length} transaction${history.length === 1 ? "" : "s"}`;
    const tbody = document.getElementById("walletHistoryBody");
    if (history.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-state-icon">💳</div><strong>No simulated payments yet</strong><div style="font-size:0.82rem; margin-top:4px;">Pick one of the 3 sample QR codes above or start the Guided Demo to test Approve, Verify, and Block.</div></div></td></tr>`;
      return;
    }
    tbody.innerHTML = history
      .map((item) => {
        const riskPct = Math.round(Number(item.risk_score || 0) * 100);
        const statusCls = item.status === "SUCCESS" ? "badge-approve" : "badge-block";
        return `
          <tr>
            <td class="mono">${escapeHtml(shortTime(item.timestamp))}</td>
            <td><code>${escapeHtml(item.tx_ref)}</code></td>
            <td><strong>${escapeHtml(item.receiver_name)}</strong><br/><small class="mono" style="color:var(--text-muted);">${escapeHtml(maskUpiDemo(item.receiver_upi))}</small></td>
            <td><span class="badge badge-neutral">${escapeHtml(item.pay_method)}</span></td>
            <td style="font-size:0.82rem; color:var(--text-secondary);">${escapeHtml(item.note || "—")}</td>
            <td class="mono"><strong>${formatINR(item.amount)}</strong></td>
            <td class="mono"><strong>${riskPct}/100</strong></td>
            <td><span class="badge ${statusCls}">${escapeHtml(item.status)}</span></td>
          </tr>
        `;
      })
      .join("");
  }

  async function refreshWallet() {
    try {
      const w = await apiFetch("/api/wallet");
      renderWalletUi(w);
    } catch {}
  }

  async function applyParsedUpiUri(uriText, presetFallback = null) {
    const parsed = parseUpiUri(uriText);
    const statusEl = document.getElementById("qrScanStatus");
    if (!parsed) {
      statusEl.style.color = "var(--danger-text)";
      statusEl.textContent = "Could not parse a valid upi://pay QR code.";
      return;
    }
    payState.method = "QR";
    document.getElementById("payAmount").value = parsed.amount || 500;
    document.getElementById("payNote").value = parsed.note || "QR payment";

    const lookup = await apiFetch(`/api/lookup?type=upi&query=${encodeURIComponent(parsed.upi_id)}`);
    if (lookup.user) {
      payState.receiver = {
        ...lookup.user,
        name: parsed.name || lookup.user.name,
        hour: presetFallback?.hour ?? new Date().getHours(),
      };
    } else if (presetFallback) {
      payState.receiver = { ...presetFallback };
    } else {
      payState.receiver = { name: parsed.name, upi_id: parsed.upi_id, account_age_days: 5, is_known_contact: false, city: "Bengaluru" };
    }
    updateReceiverCard();
    statusEl.style.color = "var(--safe-text)";
    statusEl.textContent = `Parsed UPI QR: ${payState.receiver.name} (${maskUpiDemo(payState.receiver.upi_id)})${parsed.amount ? " · " + formatINR(parsed.amount) : ""}`;
    showToast(`Loaded QR for ${payState.receiver.name}`, "info");
  }

  function renderSampleQrCodes() {
    if (typeof QRCode === "undefined") return;
    [
      ["sampleQrFriend", SAMPLE_QR_SCENARIOS.friend.uri],
      ["sampleQrMerchant", SAMPLE_QR_SCENARIOS.merchant.uri],
      ["sampleQrScam", SAMPLE_QR_SCENARIOS.scam.uri],
    ].forEach(([id, text]) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = "";
      new QRCode(el, { text, width: 120, height: 120, correctLevel: QRCode.CorrectLevel.M });
    });
  }

  function renderMyReceiveQr() {
    const wrap = document.getElementById("myQrCanvasWrap");
    const amt = document.getElementById("myQrAmount").value.trim();
    const note = document.getElementById("myQrNote").value.trim();
    const uri = buildUpiDeepLink("aarav.sharma@okhdfcbank", "Aarav Sharma", amt, note);
    document.getElementById("myQrUriPreview").textContent = uri;
    wrap.innerHTML = "";
    if (typeof QRCode !== "undefined") {
      new QRCode(wrap, { text: uri, width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M });
    }
  }

  function hideOutcomeBoxes() {
    document.getElementById("paySuccessBox").style.display = "none";
    document.getElementById("payVerifyBox").style.display = "none";
    document.getElementById("payBlockedBox").style.display = "none";
    clearInterval(payState.otpTimer);
  }

  function showPaySuccess(payRes) {
    hideOutcomeBoxes();
    const box = document.getElementById("paySuccessBox");
    box.style.display = "block";
    document.getElementById("paySuccessSummary").textContent =
      `Deducted ${formatINR(payRes.amount)} from your simulated wallet to ${payRes.receiver_name} (${maskUpiDemo(payRes.receiver_upi)}).`;
    document.getElementById("paySuccessTxRef").textContent = payRes.tx_ref;
    document.getElementById("paySuccessBalance").textContent =
      "₹" + Number(payRes.wallet.balance).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    document.getElementById("openRealUpiAppBtn").href = buildUpiDeepLink(payRes.receiver_upi, payRes.receiver_name, payRes.amount, payRes.note);
    renderWalletUi(payRes.wallet);
  }

  async function fetchPayLlmExplanation(predRes, payload) {
    const details = document.getElementById("payLlmDetails");
    const textEl = document.getElementById("payLlmText");
    const provEl = document.getElementById("payLlmProvider");
    const discEl = document.getElementById("payLlmDisclaimer");
    details.style.display = "block";
    provEl.textContent = "Generating...";
    textEl.innerHTML = `<span class="skeleton" style="width:100%; height:36px;"></span>`;

    const data = await apiFetch("/api/llm/explain", {
      method: "POST",
      body: JSON.stringify({
        decision: predRes.decision,
        risk_score: predRes.risk_score,
        reasons: predRes.reasons,
        amount: payload.amount,
        tx_type: payload.txn_type,
        receiver_upi: payload.receiver_upi,
        hour: payload.hour,
        language: STATE.lang,
      }),
    });
    textEl.textContent = data.explanation;
    provEl.textContent = formatProviderTag(data.provider_used);
    if (data.disclaimer) discEl.textContent = data.disclaimer;
  }

  // Guided 3-Step Walkthrough Controller
  const GUIDED_STEPS = [
    { key: "friend", tag: "Guided Demo · Step 1 of 3", cls: "badge-approve", title: "1. Normal Friend Payment (Approve)", hint: "Loads Priya Nair's QR (₹450, known contact) — low risk, approved instantly." },
    { key: "merchant", tag: "Guided Demo · Step 2 of 3", cls: "badge-verify", title: "2. First-Time Merchant QR (Verify + 6-Box OTP)", hint: "Loads Electro Deals Store QR (₹6,200, 22-day account) — medium risk triggers mock OTP 123456." },
    { key: "scam", tag: "Guided Demo · Step 3 of 3", cls: "badge-block", title: "3. Scam Cashback QR (Block + Analyst Queue)", hint: "Loads a 2-day-old cashback scam QR (₹24,500) — blocked before any simulated money moves." },
  ];

  function renderGuidedStep() {
    const bar = document.getElementById("guidedDemoBar");
    const s = GUIDED_STEPS[payState.guidedStep];
    bar.classList.add("visible");
    const tag = document.getElementById("guidedStepTag");
    tag.className = `badge ${s.cls}`;
    tag.textContent = s.tag;
    document.getElementById("guidedStepTitle").textContent = s.title;
    document.getElementById("guidedStepHint").textContent = s.hint;
    document.getElementById("guidedActionBtn").textContent = `▶ Run Step ${payState.guidedStep + 1}`;
    document.getElementById("guidedNextBtn").textContent = payState.guidedStep < 2 ? "Next Step →" : "Finish Tour ✓";
  }

  const form = document.getElementById("payForm");
  if (!form.dataset.bound) {
    form.dataset.bound = "1";

    // 6-box OTP keyboard UX (auto-advance, backspace, paste)
    otpBoxes.forEach((box, idx) => {
      box.addEventListener("input", () => {
        box.value = box.value.replace(/\D/g, "").slice(0, 1);
        if (box.value && idx < otpBoxes.length - 1) otpBoxes[idx + 1].focus();
      });
      box.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !box.value && idx > 0) otpBoxes[idx - 1].focus();
      });
      box.addEventListener("paste", (e) => {
        const digits = (e.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 6);
        if (!digits) return;
        e.preventDefault();
        digits.split("").forEach((ch, i) => {
          if (otpBoxes[i]) otpBoxes[i].value = ch;
        });
        if (otpBoxes[Math.min(5, digits.length)]) otpBoxes[Math.min(5, digits.length)].focus();
      });
    });

    document.getElementById("payFillDemoOtpBtn").addEventListener("click", () => {
      "123456".split("").forEach((ch, i) => { if (otpBoxes[i]) otpBoxes[i].value = ch; });
    });

    // Quick amount chips
    document.querySelectorAll("[data-quick-amt]").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.getElementById("payAmount").value = chip.dataset.quickAmt;
      });
    });

    // Quick contact chip for FreshMart
    document.querySelectorAll("[data-quick-contact]").forEach((chip) => {
      chip.addEventListener("click", async () => {
        const res = await apiFetch(`/api/lookup?type=upi&query=${encodeURIComponent(chip.dataset.quickContact)}`);
        if (res.user) {
          payState.method = "UPI_ID";
          payState.receiver = { ...res.user };
          document.getElementById("payAmount").value = 380;
          document.getElementById("payNote").value = "Groceries";
          updateReceiverCard();
          showToast(`Selected ${res.user.name}`, "info");
        }
      });
    });

    // Guided Demo buttons
    document.getElementById("startGuidedFromPayBtn").addEventListener("click", () => {
      payState.guidedStep = 0;
      renderGuidedStep();
    });
    document.getElementById("guidedActionBtn").addEventListener("click", async () => {
      const s = GUIDED_STEPS[payState.guidedStep];
      const sc = SAMPLE_QR_SCENARIOS[s.key];
      await applyParsedUpiUri(sc.uri, sc.user);
      form.requestSubmit();
    });
    document.getElementById("guidedNextBtn").addEventListener("click", () => {
      if (payState.guidedStep < 2) {
        payState.guidedStep += 1;
        renderGuidedStep();
      } else {
        document.getElementById("guidedDemoBar").classList.remove("visible");
        showToast("Guided demo complete! Check Dashboard or Analyst Panel to see logged results.", "success");
      }
    });
    document.getElementById("guidedCloseBtn").addEventListener("click", () => {
      document.getElementById("guidedDemoBar").classList.remove("visible");
    });

    // Tab switching
    document.querySelectorAll(".pay-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        const target = tabBtn.dataset.payTab;
        payState.method = target;
        document.querySelectorAll(".pay-tab").forEach((b) => {
          const active = b === tabBtn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        document.querySelectorAll(".pay-tab-panel").forEach((p) => p.classList.remove("active"));
        document.getElementById(`tabPanel${target}`).classList.add("active");
        document.getElementById("payMethodBadge").textContent = target;
      });
    });

    // Camera QR Scan & Upload
    const startCamBtn = document.getElementById("startCameraBtn");
    const stopCamBtn = document.getElementById("stopCameraBtn");
    const readerBox = document.getElementById("qrReaderBox");
    const scanStatus = document.getElementById("qrScanStatus");

    async function stopCamera() {
      if (payState.scanner && payState.cameraActive) {
        try { await payState.scanner.stop(); } catch {}
        payState.cameraActive = false;
      }
      readerBox.style.display = "none";
      stopCamBtn.style.display = "none";
      startCamBtn.style.display = "inline-flex";
    }

    startCamBtn.addEventListener("click", async () => {
      if (typeof Html5Qrcode === "undefined") {
        scanStatus.style.color = "var(--danger-text)";
        scanStatus.textContent = "QR scanner library unavailable offline. Use 'Upload QR Image' or a sample QR below.";
        return;
      }
      readerBox.style.display = "block";
      startCamBtn.style.display = "none";
      stopCamBtn.style.display = "inline-flex";
      scanStatus.style.color = "var(--text-secondary)";
      scanStatus.textContent = "Point your camera at any UPI QR code...";
      try {
        payState.scanner = new Html5Qrcode("qrReaderBox");
        await payState.scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText) => {
            await stopCamera();
            await applyParsedUpiUri(decodedText);
          }
        );
        payState.cameraActive = true;
      } catch {
        await stopCamera();
        scanStatus.style.color = "var(--warn-text)";
        scanStatus.textContent = "Camera unavailable or denied. Upload a QR PNG or click one of the 3 sample QRs below!";
      }
    });
    stopCamBtn.addEventListener("click", stopCamera);

    document.getElementById("qrImageUpload").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (typeof Html5Qrcode === "undefined") {
        scanStatus.style.color = "var(--danger-text)";
        scanStatus.textContent = "html5-qrcode could not load. Click one of the 3 sample QRs below.";
        return;
      }
      scanStatus.style.color = "var(--text-secondary)";
      scanStatus.textContent = "Scanning uploaded QR image...";
      try {
        const fileScanner = new Html5Qrcode("qrReaderBox");
        const decoded = await fileScanner.scanFile(file, false);
        await applyParsedUpiUri(decoded);
      } catch {
        scanStatus.style.color = "var(--danger-text)";
        scanStatus.textContent = "No valid UPI QR code found in that image. Download a sample PNG below to test!";
      } finally {
        e.target.value = "";
      }
    });

    document.querySelectorAll("[data-sample-qr]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sc = SAMPLE_QR_SCENARIOS[btn.dataset.sampleQr];
        if (sc) applyParsedUpiUri(sc.uri, sc.user);
      });
    });
    document.querySelectorAll("[data-download-qr]").forEach((btn) => {
      btn.addEventListener("click", () => downloadQrFromContainer(btn.dataset.downloadQr, btn.dataset.filename));
    });

    // UPI ID Lookup
    async function runUpiLookup(val) {
      const q = (val ?? document.getElementById("upiLookupInput").value).trim();
      const st = document.getElementById("upiLookupStatus");
      if (!q) {
        st.style.color = "var(--danger-text)";
        st.textContent = "Enter a UPI ID (e.g., priya.nair@okhdfcbank).";
        return;
      }
      const res = await apiFetch(`/api/lookup?type=upi&query=${encodeURIComponent(q)}`);
      if (!res.valid_format) {
        st.style.color = "var(--danger-text)";
        st.textContent = res.message;
        return;
      }
      payState.method = "UPI_ID";
      payState.receiver = { ...res.user };
      updateReceiverCard();
      st.style.color = res.found ? "var(--safe-text)" : "var(--warn-text)";
      st.textContent = res.found
        ? `Verified in mock directory: ${res.user.name} (account age: ${res.user.account_age_days} days)`
        : res.message;
    }
    document.getElementById("upiLookupBtn").addEventListener("click", () => runUpiLookup());
    document.querySelectorAll("[data-quick-upi]").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.getElementById("upiLookupInput").value = chip.dataset.quickUpi;
        runUpiLookup(chip.dataset.quickUpi);
      });
    });

    // Phone Lookup
    async function runPhoneLookup(val) {
      const q = (val ?? document.getElementById("phoneLookupInput").value).trim();
      const st = document.getElementById("phoneLookupStatus");
      const res = await apiFetch(`/api/lookup?type=phone&query=${encodeURIComponent(q)}`);
      if (!res.found) {
        st.style.color = "var(--danger-text)";
        st.textContent = res.message || "Not registered on UPI";
        return;
      }
      payState.method = "PHONE";
      payState.receiver = { ...res.user };
      updateReceiverCard();
      st.style.color = "var(--safe-text)";
      st.textContent = `Linked UPI ID: ${res.user.upi_id} · ${res.user.name} (${res.user.account_age_days} days old)`;
    }
    document.getElementById("phoneLookupBtn").addEventListener("click", () => runPhoneLookup());
    document.querySelectorAll("[data-quick-phone]").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.getElementById("phoneLookupInput").value = chip.dataset.quickPhone;
        runPhoneLookup(chip.dataset.quickPhone);
      });
    });

    // My QR Modal
    const myQrModal = document.getElementById("myQrModal");
    document.getElementById("openMyQrBtn").addEventListener("click", () => {
      myQrModal.classList.add("open");
      renderMyReceiveQr();
    });
    document.getElementById("closeMyQrBtn").addEventListener("click", () => myQrModal.classList.remove("open"));
    myQrModal.addEventListener("click", (e) => { if (e.target === myQrModal) myQrModal.classList.remove("open"); });
    document.getElementById("myQrAmount").addEventListener("input", debounce(renderMyReceiveQr, 180));
    document.getElementById("myQrNote").addEventListener("input", debounce(renderMyReceiveQr, 180));
    document.getElementById("downloadMyQrBtn").addEventListener("click", () => downloadQrFromContainer("myQrCanvasWrap", "my-upi-shield-qr.png"));

    // Reset Demo Wallet
    document.getElementById("resetWalletBtn").addEventListener("click", async () => {
      const fresh = await apiFetch("/api/wallet/reset", { method: "POST" });
      renderWalletUi(fresh);
      hideOutcomeBoxes();
      showToast("Simulated wallet reset to ₹50,000.00!", "success");
    });

    // 6-Box Mock OTP Confirm & Cancel
    document.getElementById("payConfirmOtpBtn").addEventListener("click", async () => {
      const code = getOtp6Value();
      const otpErr = document.getElementById("payOtpError");
      otpErr.textContent = "";
      if (!/^\d{6}$/.test(code)) {
        otpErr.textContent = "Enter all 6 digits to simulate OTP verification (demo OTP: 123456).";
        return;
      }
      if (!payState.pendingPayload) return;
      try {
        const payRes = await apiFetch("/api/pay", {
          method: "POST",
          body: JSON.stringify({ ...payState.pendingPayload, otp_verified: true, mock_otp_code: code }),
        });
        showPaySuccess(payRes);
        showToast("Mock OTP confirmed · Simulated payment complete!", "success");
      } catch (err) {
        otpErr.textContent = err.message || "Could not complete simulated payment.";
      }
    });
    document.getElementById("payCancelOtpBtn").addEventListener("click", () => {
      hideOutcomeBoxes();
      payState.pendingPayload = null;
      showToast("Simulated payment cancelled — ₹0 deducted.", "warning");
    });

    document.addEventListener("upiLangChanged", () => {
      if (payState.lastPredictResult && payState.pendingPayload) {
        fetchPayLlmExplanation(payState.lastPredictResult, payState.pendingPayload);
      }
    });

    // Main Submit Flow: Scanning Shield -> POST /api/predict -> Approve/Verify/Block
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errBox = document.getElementById("payFormError");
      const btn = document.getElementById("paySubmitBtn");
      errBox.classList.remove("visible");

      const amount = parseFloat(document.getElementById("payAmount").value);
      const note = document.getElementById("payNote").value.trim();
      const city = document.getElementById("payCity").value;
      const device = document.getElementById("payDevice").value;

      if (!payState.receiver?.upi_id) {
        errBox.textContent = "Select a receiver via QR, UPI ID, or mobile number first.";
        errBox.classList.add("visible");
        return;
      }
      if (isNaN(amount) || amount <= 0 || amount > 500000) {
        errBox.textContent = "Enter a valid simulated amount between ₹1 and ₹5,00,000.";
        errBox.classList.add("visible");
        return;
      }

      const isNew = !payState.receiver.is_known_contact;
      const age = payState.receiver.account_age_days ?? (isNew ? 5 : 400);
      const isLocMismatch = city === "Unknown/VPN" || payState.receiver.category === "suspicious";
      const hour = payState.receiver.hour ?? new Date().getHours();
      const userAvg = payState.receiver.upi_id === "electro.deals@okicici" ? 1800 : 1500;
      const txCount1h = payState.receiver.upi_id === "electro.deals@okicici" ? 2 : 1;

      const predictPayload = {
        sender_upi: "aarav.sharma@okhdfcbank",
        receiver_upi: payState.receiver.upi_id,
        amount,
        user_avg_amount: userAvg,
        tx_type: payState.method,
        device_type: device,
        city,
        hour,
        is_new_receiver: isNew,
        is_new_device: device === "Web_Emulator",
        is_location_mismatch: isLocMismatch,
        tx_count_1h: txCount1h,
        receiver_age_days: age,
        failed_pin_attempts: 0,
        save_to_db: true,
      };
      const payPayload = {
        receiver_upi: payState.receiver.upi_id,
        receiver_name: payState.receiver.name,
        amount,
        note,
        txn_type: payState.method,
        device_type: device,
        city,
        hour,
        user_avg_amount: userAvg,
        is_new_receiver: isNew,
        receiver_age_days: age,
        is_new_device: device === "Web_Emulator",
        is_location_mismatch: isLocMismatch,
        tx_count_1h: txCount1h,
        failed_pin_attempts: 0,
        otp_verified: false,
      };

      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span> Running AI Security Check...`;
      hideOutcomeBoxes();

      // Animated AI Scanning Shield stage before displaying verdict
      const scanOverlay = document.getElementById("payScanOverlay");
      const resultBody = document.getElementById("payResultBody");
      if (!prefersReducedMotion()) {
        scanOverlay.classList.add("active");
        resultBody.style.display = "none";
      }

      try {
        const [predRes] = await Promise.all([
          apiFetch("/api/predict", { method: "POST", body: JSON.stringify(predictPayload) }),
          prefersReducedMotion() ? Promise.resolve() : new Promise((r) => setTimeout(r, 550)),
        ]);

        scanOverlay.classList.remove("active");
        resultBody.style.display = "block";

        payPayload.prediction_tx_id = predRes.transaction_id;
        payState.lastPredictResult = predRes;
        payState.pendingPayload = payPayload;

        animateSvgGauge("payGaugeFill", "payGaugeText", predRes.risk_percent, predRes.decision);
        const badge = document.getElementById("payDecisionBadge");
        badge.className = `badge badge-lg ${predRes.decision === "BLOCK" ? "badge-block" : predRes.decision === "VERIFY" ? "badge-verify" : "badge-approve"}`;
        badge.textContent = predRes.decision;

        const rList = document.getElementById("payReasonsList");
        rList.className = `reasons-list risk-${predRes.decision.toLowerCase()}`;
        rList.innerHTML = predRes.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("");

        fetchPayLlmExplanation(predRes, payPayload);

        if (predRes.decision === "APPROVE") {
          const payRes = await apiFetch("/api/pay", { method: "POST", body: JSON.stringify(payPayload) });
          showPaySuccess(payRes);
          showToast(`Approved · ${formatINR(amount)} deducted from mock wallet`, "success");
        } else if (predRes.decision === "VERIFY") {
          clearOtp6();
          document.getElementById("payVerifyBox").style.display = "block";
          document.getElementById("payOtpError").textContent = "";
          startOtpCountdown();
          if (otpBoxes[0]) otpBoxes[0].focus();
          showToast("Medium risk · Enter mock 6-digit OTP (123456)", "warning");
        } else {
          const payRes = await apiFetch("/api/pay", { method: "POST", body: JSON.stringify(payPayload) });
          document.getElementById("payBlockedBox").style.display = "block";
          document.getElementById("payBlockedSummary").textContent =
            `Blocked ${formatINR(amount)} to ${payState.receiver.name} (${maskUpiDemo(payState.receiver.upi_id)}). ₹0 deducted from mock wallet. Case ${payRes.analyst_case_id} was logged to the Fraud Analyst Panel.`;
          renderWalletUi(payRes.wallet);
          showToast("High fraud risk — simulated payment blocked!", "error");
        }
      } catch (err) {
        scanOverlay.classList.remove("active");
        resultBody.style.display = "block";
        errBox.textContent = err.message || "Payment check failed.";
        errBox.classList.add("visible");
        showToast(err.message || "Payment error", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = t("pay_submit_btn");
      }
    });
  }

  renderSampleQrCodes();
  updateReceiverCard();
  await refreshWallet();

  // Automatically open Guided 3-Step Demo when arriving via pay.html?guided=1
  if (new URLSearchParams(window.location.search).get("guided") === "1") {
    payState.guidedStep = 0;
    renderGuidedStep();
  }
}

// ---------------------------------------------------------------------------
// Bootstrapper
// ---------------------------------------------------------------------------

function initCurrentPage() {
  const page = document.body.dataset.page;
  if (page === "landing") initLandingPage();
  else if (page === "pay") initPayPage();
  else if (page === "checker") initCheckerPage();
  else if (page === "dashboard") initDashboardPage();
  else if (page === "analyst") initAnalystPage();
  else if (page === "performance") initPerformancePage();
  else if (page === "scam-analyzer") initScamAnalyzerPage();
}

document.addEventListener("DOMContentLoaded", async () => {
  initSharedChrome();
  initSafetyChatWidget();
  await checkBackendHealth();
  initCurrentPage();
});
