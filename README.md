# kuchbhi — Live Pre-Shipment Inspection & Verified Buyer Call Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-059669?style=flat-square)](https://shahiquekhan476-crypto.github.io/verisight-ai/)
[![License: MIT](https://img.shields.io/badge/License-MIT-0c1624?style=flat-square)](./LICENSE)
[![Standard: ISO 2859-1](https://img.shields.io/badge/Sampling-ISO%202859--1%20Level%20II-0284c7?style=flat-square)](#pages--features)

**kuchbhi** connects factories/exporters and global buyers directly over live video calls with built-in multilingual AI guidance, **real-time AI-generated photo detection alerts** inside unlimited messaging, free vs. premium photo-share limits, deterministic ISO 2859-1 AQL verification, and tamper-proof SHA-256 certificates.

**Live Website:** [https://shahiquekhan476-crypto.github.io/verisight-ai/](https://shahiquekhan476-crypto.github.io/verisight-ai/)  
*(Responsive on phone, tablet, and desktop — works 100% live in the browser with zero setup.)*

![kuchbhi Live Inspection Platform](./public/assets/hero-factory.jpg)

---

## Pages & Features

- **Loading Screen & Smooth Navigation:** Animated splash screen (`Skip Intro` + reduced-motion safe), directional view transitions, sticky mobile bottom navigation bar, and **`← Back`** buttons on every sub-page returning cleanly to the previous screen / Home.
- **Home (`#home`):** Overview of `kuchbhi`, 4-step workflow, key market metrics from the research PDF, quick navigation cards, and live **ISO 2859-1 AQL Sample Calculator**.
- **About (`#about`):** Full system & business details ($26.26T global trade, $441.8B India exports, $10.6B–$16.2B PSI market, $268–$600 agency baselines), 6 real-world safeguards, transparent pricing plans, interactive **Honest All-In Unit Economics Calculator**, and regulatory scope boundaries.
- **Contact the Buyer (`#buyer`):**
  - **Live Video Call** (real webcam/mic via `getUserMedia` + factory preview fallback, mute/cam toggle, elapsed call timer, anti-spoof challenge code).
  - **Built-in AI Call Co-Pilot** (step-by-step voice & text guidance in **Hinglish, English, Hindi, Mandarin, and Vietnamese**).
  - **Unlimited Messaging** (`∞ Unlimited` text chat, Buyer ↔ Supplier switcher) + **Real Browser AI Image Forensics Scanner** (`public/js/aiImageScanner.js`) checking binary EXIF/C2PA/AI-generator metadata (`Midjourney`, `DALL-E`, `Stable Diffusion`, `ComfyUI`, `Firefly`, `SynthID`, etc.) AND Canvas pixel-level noise smoothness, symmetry, saturation, and resolution — triggering an automatic **AI Photo Alert** right in the buyer's chat!
  - **Free Photo Limit (`3 / 3`) + Premium Unlock Modal** (Pro `$29/mo` / Business `$99/mo` — demo unlock lifts the limit live with no real card charged).
- **Audits (`#audits`) & Verified Certificate (`#certificate`):** 4 seeded shipments across Tirupur, HCMC, Shenzhen, and Ningbo, New Inspection modal, live **SHA-256 hash-chain verifier**, print/PDF layout, and JSON export.
- **Contact (`#contact`):** Clearly marked example contact details with copy buttons and a working contact inquiry form with reference ID receipts.

---

## Local Run

```bash
npm start
# Opens at http://localhost:8080
```

Syntax check:

```bash
npm run check
```
