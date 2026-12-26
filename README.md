# VeriSight AI — Hardened Pre-Shipment Live Inspection OS

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-0e6b4e?style=flat-square)](https://shahiquekhan476-crypto.github.io/verisight-ai/)
[![License: MIT](https://img.shields.io/badge/License-MIT-15181c?style=flat-square)](./LICENSE)
[![Standard: ISO 2859-1](https://img.shields.io/badge/Sampling-ISO%202859--1%20Level%20II-1d4268?style=flat-square)](#core-features)

A fraud-resistant, low-bandwidth pre-shipment & supply-chain inspection operating system built for **sub-$30K export orders** across India, Vietnam, and China.

**Live Interactive Demo:** [https://shahiquekhan476-crypto.github.io/verisight-ai/](https://shahiquekhan476-crypto.github.io/verisight-ai/)  
*(Runs 100% interactively in the browser with zero setup — all 4 seeded shipments, real Web Crypto SHA-256 hash-chain verification, ISO 2859-1 AQL math, multilingual floor guidance, Human QC review queue, printable certificates, and unit economics simulator work live.)*

![VeriSight AI Factory Floor Inspection](./public/assets/hero-factory.jpg)

---

## Why This Hardened Architecture Exists

Traditional pre-shipment inspections charge **$268–$600/day** (China) or **$100–$180/day** (India) and deliver PDFs 24–72 hours later—so SMB importers routinely skip inspections on smaller orders. Naive AI wrappers fail on factory floors. **VeriSight AI solves the 6 core failure modes directly in code:**

| Weak Point | Failure Mode | How VeriSight AI Solves It |
|---|---|---|
| **1. Fraud & Spoofing** | Golden-sample swaps, fake GPS, video cuts | Dynamic handwritten challenge codes (`VS-1041-8K2M`), seeded random carton selection, feed-cut & tab-switch counters, and **SHA-256 hash-chained evidence digests** |
| **2. Camera Physical Limits** | Phone cameras cannot verify GSM, tensile strength, or lab safety | Narrowed visual-first categories with required tool prompts (steel mm ruler, digital scale, barcode); **auto-blocks hazardous/PVoC lab claims** |
| **3. Factory Ground Reality** | Weak 4G, loud machines, dim lighting, supplier friction | **4G Low-Bandwidth Keyframe Mode** with offline queue + retry sync, high-contrast UI, **voice guidance in EN / Hinglish / HI / ZH / VI**, and fast-release payment banner |
| **4. Liability & Trust Gap** | Blind AI `PASS` on a $100K shipment destroys buyer trust | Sub-$30K screening wedge; any `<82%` confidence finding, borderline AQL, feed cut, or order `>$30K` **auto-routes to Human QC 3-min defect reel sign-off** |
| **5. Unit Economics Reality** | API-only math hides TURN, storage, retries, and QC cost | Interactive **All-In COGS Waterfall** covering API tokens, WebRTC TURN relays, storage/egress, 1.6× retry buffer, Stripe fees, human QC escalation, and support |
| **6. Vendor Lock-In / Hallucination** | Model pricing shifts & LLM arithmetic errors | **Deterministic ISO 2859-1 (ANSI/ASQ Z1.4) AQL engine** + pluggable AI adapter (`GEMINI_API_KEY` live or calibrated local fallback) |

---

## Sample Showcase Preview

| Macro Defect & Ruler Check | Anti-Spoof Carton Challenge |
|---|---|
| ![Care label and steel ruler](./public/assets/defect-sample.jpg) | ![Export carton with challenge code](./public/assets/carton-sample.jpg) |

---

## Core Interactive Views

1. **Overview (`#overview`)** — Product positioning, 6-safeguard breakdown, live **ISO 2859-1 AQL Sample Calculator**, and comparison matrix.
2. **Audits Command Center (`#audits`)** — 4 pre-seeded realistic shipments (Tirupur Apparel, Ho Chi Minh Ceramics, Shenzhen Retail Packaging, Ningbo Light Electronics), search/status filters, and **Create New Inspection** modal.
3. **Factory Floor Mobile App (`#floor`)** — Live webcam/phone camera (`getUserMedia`) or interactive Factory Simulator, multilingual step guidance (Web Speech API), random carton selector, 4G offline queue, simulated drop test, and SHA-256 evidence capture.
4. **Human QC Escalation Queue (`#review`)** — Automatically catches risky/low-confidence audits for defect confirmation/override and final sign-off.
5. **Verified Audit Certificate (`#certificate`)** — Live **SHA-256 Chain Integrity Verifier**, deterministic AQL pass/fail table, CAPA list, explicit scope/liability disclosure, JSON export, and print-ready PDF layout (`@media print`).
6. **Honest Unit Economics (`#economics`)** — Real-time sliders for sourcing region, pricing tier, duration, translation, retry buffer, escalation rate, and 4G low-bandwidth mode.

---

## Quick Demo Walkthrough (Try in 60 Seconds)

1. Open the [Live Demo](https://shahiquekhan476-crypto.github.io/verisight-ai/).
2. Click **Audits** → inspect the 4 seeded purchase orders (`VS-2026-1041` is auto-escalated for a crooked origin care label).
3. Click **Floor App** → type `"Care label stitched crooked"` in the observation box → click **Analyze with AI Adapter** to see the `<82%` auto-escalation trigger → click **Sign & Append Evidence**.
4. Click **Certificate** → click **Verify SHA-256 Chain** to recompute the entire cryptographic ledger live in your browser.
5. Click **Economics** → toggle **India vs. China** and **Human QC Escalation %** to compare raw API margin against honest all-in gross margin.

---

## Running Locally (Full-Stack Node.js Mode)

Zero external runtime dependencies required (Node.js 20+):

```bash
npm start
# Opens at http://localhost:8080
```

Optional: enable live Gemini API reasoning in the backend adapter:

```bash
export GEMINI_API_KEY="your-key-here"
npm start
```

Check syntax across all modules:

```bash
npm run check
```

---

## Architecture

```text
verisight-ai/
├── server.js                  # Zero-dependency Node.js REST API + static server
├── lib/
│   ├── aql.js                 # Deterministic ISO 2859-1 (ANSI/ASQ Z1.4) engine
│   ├── integrity.js           # SHA-256 hash chain + mandatory escalation rules
│   ├── economics.js           # Honest all-in COGS & regional savings model
│   ├── aiAdapter.js           # Pluggable Gemini API + calibrated fallback
│   └── store.js               # Persistent JSON datastore with verified seeds
├── public/
│   ├── index.html             # Semantic multi-view UI + Open Graph metadata
│   ├── styles.css             # Industrial-editorial Vanilla CSS + print layout
│   ├── js/
│   │   ├── engine.js          # Standalone browser runtime for GitHub Pages
│   │   └── app.js             # Dual-mode UI controller (API or static local)
│   └── assets/                # Documentary inspection photography
└── .github/workflows/pages.yml # Automated GitHub Pages deployment
```

---

## Scope & Liability Disclosure

VeriSight AI focuses strictly on visual workmanship, printed labeling, packaging count, and operator-assisted ruler/scale checks. It does **not** replace government-mandated PVoC conformity programs, ISO/IEC 17020 Letter-of-Credit requirements, chemical/food-contact leaching tests, or destructive electrical safety labs.
