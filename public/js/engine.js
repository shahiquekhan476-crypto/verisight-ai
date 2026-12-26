'use strict';

/**
 * VeriSight AI — Standalone Client-Side Engine for Static Hosting (GitHub Pages).
 * Mirrors server-side ISO 2859-1 AQL math, SHA-256 hash-chain verification,
 * Honest Unit Economics, Multilingual Scripts, AI Heuristic Adapter, and
 * persistent localStorage state so every feature works live with zero backend.
 */

const STORAGE_KEY = 'verisight_ai_demo_store_v1';

const LOT_CODE_TABLE = [
  { min: 2, max: 8, code: 'A', sample: 2 },
  { min: 9, max: 15, code: 'B', sample: 3 },
  { min: 16, max: 25, code: 'C', sample: 5 },
  { min: 26, max: 50, code: 'D', sample: 8 },
  { min: 51, max: 90, code: 'E', sample: 13 },
  { min: 91, max: 150, code: 'F', sample: 20 },
  { min: 151, max: 280, code: 'G', sample: 32 },
  { min: 281, max: 500, code: 'H', sample: 50 },
  { min: 501, max: 1200, code: 'J', sample: 80 },
  { min: 1201, max: 3200, code: 'K', sample: 125 },
  { min: 3201, max: 10000, code: 'L', sample: 200 },
  { min: 10001, max: 35000, code: 'M', sample: 315 },
  { min: 35001, max: 150000, code: 'N', sample: 500 },
  { min: 150001, max: 500000, code: 'P', sample: 800 },
  { min: 500001, max: Infinity, code: 'Q', sample: 1250 }
];

const ACCEPT_REJECT_TABLE = {
  A: { '1.0': [0, 1], '1.5': [0, 1], '2.5': [0, 1], '4.0': [0, 1], '6.5': [0, 1] },
  B: { '1.0': [0, 1], '1.5': [0, 1], '2.5': [0, 1], '4.0': [0, 1], '6.5': [0, 1] },
  C: { '1.0': [0, 1], '1.5': [0, 1], '2.5': [0, 1], '4.0': [1, 2], '6.5': [1, 2] },
  D: { '1.0': [0, 1], '1.5': [0, 1], '2.5': [1, 2], '4.0': [1, 2], '6.5': [1, 2] },
  E: { '1.0': [0, 1], '1.5': [1, 2], '2.5': [1, 2], '4.0': [2, 3], '6.5': [2, 3] },
  F: { '1.0': [0, 1], '1.5': [1, 2], '2.5': [1, 2], '4.0': [2, 3], '6.5': [3, 4] },
  G: { '1.0': [1, 2], '1.5': [1, 2], '2.5': [2, 3], '4.0': [3, 4], '6.5': [5, 6] },
  H: { '1.0': [1, 2], '1.5': [2, 3], '2.5': [3, 4], '4.0': [5, 6], '6.5': [7, 8] },
  J: { '1.0': [2, 3], '1.5': [3, 4], '2.5': [5, 6], '4.0': [7, 8], '6.5': [10, 11] },
  K: { '1.0': [3, 4], '1.5': [5, 6], '2.5': [7, 8], '4.0': [10, 11], '6.5': [14, 15] },
  L: { '1.0': [5, 6], '1.5': [7, 8], '2.5': [10, 11], '4.0': [14, 15], '6.5': [21, 22] },
  M: { '1.0': [7, 8], '1.5': [10, 11], '2.5': [14, 15], '4.0': [21, 22], '6.5': [21, 22] },
  N: { '1.0': [10, 11], '1.5': [14, 15], '2.5': [21, 22], '4.0': [21, 22], '6.5': [21, 22] },
  P: { '1.0': [14, 15], '1.5': [21, 22], '2.5': [21, 22], '4.0': [21, 22], '6.5': [21, 22] },
  Q: { '1.0': [21, 22], '1.5': [21, 22], '2.5': [21, 22], '4.0': [21, 22], '6.5': [21, 22] }
};

export const PRODUCT_CATEGORIES = {
  apparel_labels: {
    id: 'apparel_labels',
    label: 'Apparel, Care Labels & Polybags',
    supported: true,
    visualCoveragePct: 86,
    requiredTools: ['Steel mm ruler', 'Barcode scanner / label zoom', 'Bright overhead light'],
    limitations: 'Fabric GSM, colorfastness, and seam tensile strength require lab testing.'
  },
  homeware_packaging: {
    id: 'homeware_packaging',
    label: 'Homeware, Ceramics & Export Packaging',
    supported: true,
    visualCoveragePct: 82,
    requiredTools: ['Tape measure (cm)', 'Digital hanging scale', 'Drop-test bench'],
    limitations: 'Food-contact lead/cadmium glaze leaching requires accredited ISO 17025 lab test.'
  },
  retail_packaging: {
    id: 'retail_packaging',
    label: 'Printed Retail Boxes & Kitting',
    supported: true,
    visualCoveragePct: 91,
    requiredTools: ['Steel ruler', 'Digital parcel scale', 'PO artwork sheet'],
    limitations: 'Corrugated burst/ECT crush strength cannot be verified via phone camera.'
  },
  light_electronics: {
    id: 'light_electronics',
    label: 'Light Consumer Goods & Power-On Check',
    supported: true,
    visualCoveragePct: 68,
    requiredTools: ['Power outlet / USB tester', 'Digital scale', 'CE/FCC label zoom'],
    limitations: 'Battery safety (UN38.3), hi-pot electrical isolation, and drop stress require lab certification.'
  },
  regulated_chemical_lab: {
    id: 'regulated_chemical_lab',
    label: 'Chemicals, Cosmetics, EV Batteries & PVoC',
    supported: false,
    visualCoveragePct: 22,
    requiredTools: ['ISO/IEC 17020 Type A accredited inspector required'],
    limitations: 'Blocked from autonomous pass: government PVoC, LC banking mandates, and destructive safety labs cannot use mobile AI inspection.'
  }
};

export const MULTILINGUAL_SCRIPTS = {
  en: {
    name: 'English',
    steps: [
      'Pan slowly across the entire stacked lot so at least 80% completion is verified.',
      'Hold the paper with the handwritten challenge code next to the assigned carton shipping mark.',
      'Break the factory tape seal on camera without cutting the feed.',
      'Place a steel mm ruler beside the care label and measure seam stitching margin.',
      'Weigh the master carton on a digital scale and read the total kg clearly.'
    ]
  },
  hinglish: {
    name: 'Hinglish',
    steps: [
      'Poore stacked lot par camera dheere ghumaiye taaki kam se kam 80% ready cartons dikhein.',
      'Haath se likha challenge code shipping mark aur barcode ke bilkul paas rakhein.',
      'Camera band kiye bina carton ka tape seal live todiye.',
      'Care label ke paas steel mm ruler rakh kar stitching aur margin clear dikhaiye.',
      'Digital scale par master carton ka weight check karein aur reading camera mein dikhayein.'
    ]
  },
  hi: {
    name: 'हिन्दी (Hindi)',
    steps: [
      'पूरे तैयार माल के ढेर पर धीरे-धीरे कैमरा घुमाएं ताकि कम से कम 80% पैकिंग सत्यापित हो सके।',
      'हाथ से लिखा चुनौती कोड शिपिंग मार्क और बारकोड के ठीक बगल में रखें।',
      'वीडियो बंद किए बिना कार्टन की टेप सील कैमरे के सामने खोलें।',
      'केयर लेबल के पास स्टील रूलर रखकर सिलाई और प्रिंट को साफ दिखाएं।',
      'डिजिटल कांटे पर मास्टर कार्टन का वजन करें और रीडिंग दिखाएं।'
    ]
  },
  zh: {
    name: '中文 (Mandarin)',
    steps: [
      '请缓慢平移摄像头扫描整批堆放的货箱，确保至少80%已完成包装。',
      '将手写验证码纸条贴在指定外箱唛头和条码旁边。',
      '请勿中断视频，在镜头前拆开外箱封口胶带。',
      '将钢尺放在洗水唛旁，清晰展示缝线边缘与印刷内容。',
      '请将外箱放在电子秤上称重并展示清晰读数。'
    ]
  },
  vi: {
    name: 'Tiếng Việt (Vietnamese)',
    steps: [
      'Di chuyển camera chậm qua toàn bộ lô hàng để xác nhận ít nhất 80% đã đóng gói.',
      'Đặt tờ giấy ghi mã xác thực viết tay cạnh nhãn vận chuyển và mã vạch thùng.',
      'Mở băng keo niêm phong thùng trực tiếp trước camera, không cắt video.',
      'Đặt thước thép mm cạnh nhãn chăm sóc để kiểm tra đường may và chữ in.',
      'Cân thùng carton trên cân điện tử và quay rõ số ký hiển thị.'
    ]
  }
};

export const REGIONAL_AGENCY_BENCHMARKS = {
  china: { label: 'China (Shenzhen / Ningbo / Yiwu)', agencyLow: 268, agencyMid: 309, agencyHigh: 450, sourceNote: 'V-Trust $268–298 / QIMA est. $309 / SGS est. $300–600' },
  vietnam: { label: 'Vietnam (HCMC / Hanoi)', agencyLow: 249, agencyMid: 299, agencyHigh: 420, sourceNote: 'Sofeast / regional man-day rates' },
  india: { label: 'India (Tirupur / Surat / Noida / Moradabad)', agencyLow: 100, agencyMid: 145, agencyHigh: 220, sourceNote: 'Local ISO agencies ₹8,000–₹15,000/day' }
};

export const PRICING_TIERS = {
  screening: { id: 'screening', label: 'Pre-Check Screening', unitPrice: 49, monthlyFee: 0, includedAudits: 1 },
  payg: { id: 'payg', label: 'Pay-As-You-Go', unitPrice: 79, monthlyFee: 0, includedAudits: 1 },
  growth: { id: 'growth', label: 'Growth SaaS (10/mo)', unitPrice: 49.9, monthlyFee: 499, includedAudits: 10 },
  enterprise: { id: 'enterprise', label: 'Brand Scale (60/mo)', unitPrice: 41.65, monthlyFee: 2499, includedAudits: 60 }
};

export async function sha256Hex(input) {
  const str = String(input);
  if (globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(str);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(64, '0');
}

export function calculateAQL({ lotSize = 2000, majorAql = '2.5', minorAql = '4.0', unitsPerCarton = 20 } = {}) {
  const safeLot = Math.max(2, Math.floor(Number(lotSize) || 2000));
  const safeUpc = Math.max(1, Math.floor(Number(unitsPerCarton) || 20));
  const majorKey = ACCEPT_REJECT_TABLE.K[String(majorAql)] ? String(majorAql) : '2.5';
  const minorKey = ACCEPT_REJECT_TABLE.K[String(minorAql)] ? String(minorAql) : '4.0';
  const row = LOT_CODE_TABLE.find((r) => safeLot >= r.min && safeLot <= r.max) || LOT_CODE_TABLE[LOT_CODE_TABLE.length - 1];
  const [majorAc, majorRe] = ACCEPT_REJECT_TABLE[row.code][majorKey];
  const [minorAc, minorRe] = ACCEPT_REJECT_TABLE[row.code][minorKey];
  const totalCartons = Math.max(1, Math.ceil(safeLot / safeUpc));
  const cartonsToPull = Math.min(totalCartons, Math.max(3, Math.ceil(Math.sqrt(totalCartons))));

  return {
    standard: 'ISO 2859-1 (ANSI/ASQ Z1.4) Level II — Normal Single Sampling',
    lotSize: safeLot,
    codeLetter: row.code,
    sampleSize: Math.min(safeLot, row.sample),
    totalCartons,
    unitsPerCarton: safeUpc,
    cartonsToPull,
    limits: {
      critical: { aql: '0', ac: 0, re: 1 },
      major: { aql: majorKey, ac: majorAc, re: majorRe },
      minor: { aql: minorKey, ac: minorAc, re: minorRe }
    }
  };
}

function selectRandomCartons(totalCartons, count, seedStr = '') {
  const total = Math.max(1, Math.floor(Number(totalCartons) || 10));
  const pick = Math.min(total, Math.max(1, Math.floor(Number(count) || 3)));
  let h = 2166136261;
  const s = String(seedStr || Date.now());
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pool = Array.from({ length: total }, (_, idx) => idx + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, pick).sort((a, b) => a - b).map((num) => ({
    cartonNo: num,
    rowZone: `Row ${((num - 1) % 6) + 1}`,
    tier: num % 3 === 0 ? 'Top Stack' : num % 2 === 0 ? 'Middle Stack' : 'Floor Pallet',
    status: 'pending'
  }));
}

function evaluateAqlResult(aqlPlan, counts = { critical: 0, major: 0, minor: 0 }) {
  const c = Number(counts.critical || 0);
  const maj = Number(counts.major || 0);
  const min = Number(counts.minor || 0);
  const criticalFailed = c >= aqlPlan.limits.critical.re;
  const majorFailed = maj >= aqlPlan.limits.major.re;
  const minorFailed = min >= aqlPlan.limits.minor.re;
  const borderlineMajor = maj === aqlPlan.limits.major.ac && aqlPlan.limits.major.ac > 0;
  const borderlineMinor = min === aqlPlan.limits.minor.ac && aqlPlan.limits.minor.ac > 0;
  let verdict = 'PASS';
  if (criticalFailed || majorFailed || minorFailed) verdict = 'FAIL';
  else if (borderlineMajor || borderlineMinor) verdict = 'BORDERLINE';
  return {
    verdict,
    counts: { critical: c, major: maj, minor: min },
    borderline: borderlineMajor || borderlineMinor
  };
}

function evaluateEscalationPolicy(inspection, aqlEvaluation) {
  const reasons = [];
  const orderVal = Number(inspection.orderValueUsd || 0);
  const feedCuts = Number(inspection.integrity?.feedCuts || 0);
  const tabSwitches = Number(inspection.integrity?.tabSwitches || 0);
  const gpsStatus = inspection.integrity?.gpsStatus || 'verified';
  const evidence = Array.isArray(inspection.evidence) ? inspection.evidence : [];

  if (orderVal > 30000) reasons.push(`Order value ($${orderVal.toLocaleString()}) exceeds $30,000 autonomous screening cap`);
  if (inspection.mode === 'hybrid_human') reasons.push('Buyer selected mandatory Human QC 3-min defect reel sign-off (+$29)');
  if (feedCuts > 0) reasons.push(`Camera feed interrupted ${feedCuts} time(s) during inspection`);
  if (tabSwitches >= 2) reasons.push(`Device switched away from capture tab ${tabSwitches} times`);
  if (gpsStatus !== 'verified') reasons.push(`Location integrity flagged: ${gpsStatus}`);
  if (aqlEvaluation?.borderline) reasons.push('Defect count landed exactly on borderline AQL Accept limit');
  const lowConf = evidence.filter((e) => e.type === 'defect' && e.reviewDecision !== 'dismissed' && Number(e.confidence || 100) < 82);
  if (lowConf.length > 0) reasons.push(`${lowConf.length} defect observation(s) below 82% AI confidence threshold`);
  if (inspection.category === 'regulated_chemical_lab') reasons.push('Category requires ISO/IEC 17020 accredited lab inspection (outside visual AI scope)');

  return { requiresHumanReview: reasons.length > 0, reasons };
}

function hydrate(insp) {
  const counts = { critical: 0, major: 0, minor: 0 };
  for (const e of insp.evidence || []) {
    if (e.type === 'defect' && e.reviewDecision !== 'dismissed') {
      if (e.severity === 'critical') counts.critical++;
      else if (e.severity === 'major') counts.major++;
      else if (e.severity === 'minor') counts.minor++;
    }
  }
  const aqlEvaluation = evaluateAqlResult(insp.aqlPlan, counts);
  const escalation = evaluateEscalationPolicy(insp, aqlEvaluation);
  const categoryMeta = PRODUCT_CATEGORIES[insp.category] || PRODUCT_CATEGORIES.apparel_labels;

  let status = insp.status;
  if (status !== 'draft' && status !== 'in_progress') {
    if (insp.humanReview?.decision === 'approved') status = 'verified_pass';
    else if (insp.humanReview?.decision === 'rejected') status = 'verified_fail';
    else if (escalation.requiresHumanReview && !insp.humanReview?.decision) status = 'escalated';
    else if (aqlEvaluation.verdict === 'FAIL') status = 'verified_fail';
    else status = 'verified_pass';
  }
  return { ...insp, categoryMeta, aqlEvaluation, escalation, status };
}

async function createGenesisHash(meta) {
  return sha256Hex(JSON.stringify({
    type: 'GENESIS',
    id: meta.id,
    poNumber: meta.poNumber,
    challengeCode: meta.challengeCode,
    factoryName: meta.factoryName,
    createdAt: meta.createdAt
  }));
}

async function computeEvidenceHash(prevHash, entry) {
  return sha256Hex(JSON.stringify({
    prevHash,
    id: entry.id,
    timestamp: entry.timestamp,
    step: entry.step,
    type: entry.type,
    severity: entry.severity,
    note: entry.note,
    cartonNo: entry.cartonNo,
    frameDigest: entry.frameDigest,
    confidence: entry.confidence
  }));
}

function generateChallengeCode(id) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  const dateLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase();
  const shortId = String(id).replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase() || '001';
  return `VS-${shortId}-${suffix} • ${dateLabel}`;
}

export function calculateEconomics({
  durationMinutes = 45,
  translationMinutes = 15,
  country = 'china',
  tier = 'payg',
  retryMultiplier = 1.6,
  escalationRatePct = 28,
  lowBandwidthMode = false
} = {}) {
  const mins = Math.max(15, Math.min(120, Number(durationMinutes) || 45));
  const transMins = Math.max(0, Math.min(mins, Number(translationMinutes) || 15));
  const retry = Math.max(1.0, Math.min(3.5, Number(retryMultiplier) || 1.6));
  const escRate = Math.max(0, Math.min(100, Number(escalationRatePct) || 28)) / 100;
  const selectedTier = PRICING_TIERS[tier] || PRICING_TIERS.payg;
  const region = REGIONAL_AGENCY_BENCHMARKS[country] || REGIONAL_AGENCY_BENCHMARKS.china;

  const scale = mins / 45;
  const liveApi = +(0.52 * scale * (lowBandwidthMode ? 0.62 : 1.0)).toFixed(2);
  const translateApi = +((0.55 / 15) * transMins).toFixed(2);
  const hydrogenApi = +(0.29 * scale * 1.18).toFixed(2);
  const carbonApi = +(0.62 * (scale > 1.3 ? 1.5 : 1.0)).toFixed(2);
  const groundingApi = 0.04;
  const baseAiCost = +(liveApi + translateApi + hydrogenApi + carbonApi + groundingApi).toFixed(2);

  const retryBuffer = +(baseAiCost * (retry - 1)).toFixed(2);
  const turnRelay = +(lowBandwidthMode ? 0.14 * scale : 0.48 * scale).toFixed(2);
  const storageAndEgress = +(lowBandwidthMode ? 0.18 * scale : 0.42 * scale).toFixed(2);
  const paymentProcessing = +(selectedTier.unitPrice * 0.029 + 0.30).toFixed(2);
  const blendedHumanQcCost = +(6.50 * escRate).toFixed(2);
  const customerSupportAlloc = 1.65;

  const totalApiOnly = +baseAiCost.toFixed(2);
  const totalAllInCogs = +(baseAiCost + retryBuffer + turnRelay + storageAndEgress + paymentProcessing + blendedHumanQcCost + customerSupportAlloc).toFixed(2);
  const revenue = selectedTier.unitPrice;
  const apiOnlyMarginPct = +(((revenue - totalApiOnly) / revenue) * 100).toFixed(1);
  const honestGrossMarginPct = +(((revenue - totalAllInCogs) / revenue) * 100).toFixed(1);
  const savingsVsMidUsd = +(region.agencyMid - revenue).toFixed(2);
  const savingsVsMidPct = +(((region.agencyMid - revenue) / region.agencyMid) * 100).toFixed(1);

  return {
    region,
    tier: selectedTier,
    revenuePerAudit: revenue,
    cogsBreakdown: [
      { label: 'Gemini 4 Live (video + audio)', amount: liveApi, group: 'AI API' },
      { label: 'Live Translate (multilingual)', amount: translateApi, group: 'AI API' },
      { label: 'Hydrogen (cached tech-pack + writes)', amount: hydrogenApi, group: 'AI API' },
      { label: 'Carbon (audit & CAPA Flex tier)', amount: carbonApi, group: 'AI API' },
      { label: 'Maps & Search Grounding', amount: groundingApi, group: 'AI API' },
      { label: `Retry / Re-check Buffer (${retry.toFixed(1)}x)`, amount: retryBuffer, group: 'Ops Buffer' },
      { label: 'WebRTC TURN Relay & Routing', amount: turnRelay, group: 'Infra' },
      { label: 'Evidence Vault Storage & Egress', amount: storageAndEgress, group: 'Infra' },
      { label: 'Payment Processing (2.9% + $0.30)', amount: paymentProcessing, group: 'Payments' },
      { label: `Human QC Escalation (${(escRate * 100).toFixed(0)}% triggered)`, amount: blendedHumanQcCost, group: 'Trust Layer' },
      { label: 'Support & Ops Allocation', amount: customerSupportAlloc, group: 'Trust Layer' }
    ],
    summary: {
      totalApiOnly,
      totalAllInCogs,
      apiOnlyMarginPct,
      honestGrossMarginPct,
      savingsVsMidUsd,
      savingsVsMidPct,
      warning: country === 'india' && revenue >= 79
        ? 'India local agencies already charge $100–$180/day; focus positioning on speed, anti-fraud proof, and sub-$30K pre-screening.'
        : honestGrossMarginPct < 60
          ? 'Gross margin dropped below 60% — reduce retry rate, enable 4G Low-Bandwidth mode, or add $29 paid Human QC fee.'
          : null
    }
  };
}

function analyzeObservationLocal({ note = '', lighting = 'good' }) {
  const lower = String(note || '').toLowerCase();
  let verdict = 'ok';
  let severity = 'none';
  let confidence = lighting === 'dim' ? 74 : 91;
  let guidance = 'Frame clear. Record sample and proceed to next carton zone.';

  if (/missing|wrong|barcode|broken|crack|tear|hole|burn|short|shock/.test(lower)) {
    verdict = 'defect';
    severity = /shock|fire|burn|wrong po|missing barcode|sharp/.test(lower) ? 'critical' : 'major';
    confidence = lighting === 'dim' ? 72 : 89;
    guidance = 'Hold steady and capture a macro shot with the steel mm ruler beside the defect.';
  } else if (/crooked|skew|tilt|thread|stain|scuff|crease|smudge|loose|label|blur/.test(lower)) {
    verdict = 'defect';
    severity = /label|skew|tilt/.test(lower) ? 'major' : 'minor';
    confidence = lighting === 'dim' ? 68 : 79;
    guidance = 'Label or stitch anomaly detected. Because confidence is borderline or visual-only, flag for 3-min Human QC sign-off.';
  } else if (lighting === 'dim') {
    verdict = 'recheck';
    severity = 'none';
    confidence = 65;
    guidance = 'Ambient light is too low for reliable visual detection. Move unit under daylight or turn on torch before continuing.';
  }

  return {
    verdict,
    severity,
    confidence,
    guidance,
    needsHumanEscalation: confidence < 82 || severity === 'critical',
    source: 'Calibrated Local Engine (Browser Demo)'
  };
}

async function buildSeedInspections() {
  const seeds = [
    {
      id: 'VS-2026-1041', poNumber: 'PO-88402', buyerName: 'Northline Apparel Co. (UK)',
      factoryName: 'Sri Lakshmi Knitwear Unit 2', country: 'india', city: 'Tirupur, Tamil Nadu',
      category: 'apparel_labels', orderValueUsd: 24500, lotSize: 1800, unitsPerCarton: 30,
      majorAql: '2.5', minorAql: '4.0', mode: 'screening', language: 'hinglish',
      createdAt: '2026-12-24T08:15:00.000Z', challengeCode: 'VS-1041-8K2M • 24 DEC', status: 'escalated',
      integrity: { gpsLabel: '11.1085° N, 77.3411° E (Match ±180m)', gpsStatus: 'verified', feedCuts: 0, tabSwitches: 0, lowBandwidthMode: true, lighting: 'good', noiseLevel: 'loud' },
      humanReview: null,
      rawEvidence: [
        { timestamp: '2026-12-24T08:21:10.000Z', step: 'Anti-Spoof Challenge', type: 'challenge', severity: 'none', cartonNo: 14, note: 'Handwritten challenge VS-1041-8K2M filmed next to barcode label on pallet row 2.', confidence: 96, imageUrl: './assets/carton-sample.jpg' },
        { timestamp: '2026-12-24T08:32:44.000Z', step: 'Label & Stitch Check', type: 'defect', severity: 'major', cartonNo: 27, note: 'Woven organic cotton care label reads "MADE IN PORTUGAL" instead of India & stitched slightly skewed against mm ruler.', confidence: 78, imageUrl: './assets/defect-sample.jpg' },
        { timestamp: '2026-12-24T08:41:02.000Z', step: 'Master Carton Weight', type: 'tool_check', severity: 'none', cartonNo: 42, note: 'Digital hanging scale verified 18.4 kg gross (PO tolerance 18.0–18.8 kg).', confidence: 94, imageUrl: './assets/hero-factory.jpg' }
      ],
      capa: ['Quarantine carton #27 and inspect remaining polybags for misprinted origin care label.', 'Submit corrected woven label batch photo under challenge code before releasing 70% balance.']
    },
    {
      id: 'VS-2026-1038', poNumber: 'PO-77219', buyerName: 'Harbor Home Goods (USA)',
      factoryName: 'Binh Duong Craft Ceramics', country: 'vietnam', city: 'Ho Chi Minh City',
      category: 'homeware_packaging', orderValueUsd: 18200, lotSize: 900, unitsPerCarton: 12,
      majorAql: '2.5', minorAql: '4.0', mode: 'blind_live', language: 'vi',
      createdAt: '2026-12-22T06:00:00.000Z', challengeCode: 'VS-1038-4Q9T • 22 DEC', status: 'verified_pass',
      integrity: { gpsLabel: '10.9804° N, 106.6519° E (Match ±110m)', gpsStatus: 'verified', feedCuts: 0, tabSwitches: 0, lowBandwidthMode: false, lighting: 'good', noiseLevel: 'moderate' },
      humanReview: { decision: 'approved', reviewerName: 'Ananya Deshmukh (Senior QC)', reviewedAt: '2026-12-22T07:12:00.000Z', notes: 'Drop packaging padding matches spec; minor outer box scuff accepted within AQL 4.0.' },
      rawEvidence: [
        { timestamp: '2026-12-22T06:08:12.000Z', step: 'Anti-Spoof Challenge', type: 'challenge', severity: 'none', cartonNo: 9, note: 'Challenge strip taped live to shipping mark prior to opening factory seal.', confidence: 97, imageUrl: './assets/carton-sample.jpg' },
        { timestamp: '2026-12-22T06:24:31.000Z', step: 'Outer Box Print', type: 'defect', severity: 'minor', cartonNo: 18, note: 'Minor 6mm ink smudge on secondary carton corner; barcode scans cleanly.', confidence: 88, reviewDecision: 'confirmed', imageUrl: './assets/hero-factory.jpg' },
        { timestamp: '2026-12-22T06:39:05.000Z', step: 'Inner Cushioning Check', type: 'pass_sample', severity: 'none', cartonNo: 31, note: 'Molded pulp inserts verified on 80 randomly pulled mugs with steel ruler clearance.', confidence: 95, imageUrl: './assets/hero-factory.jpg' }
      ],
      capa: ['No rework required. Cleared for vessel booking within visual-inspection scope.']
    },
    {
      id: 'VS-2026-1035', poNumber: 'PO-90112', buyerName: 'Kite & Box Retail (EU)',
      factoryName: 'Shenzhen PackPro Industries', country: 'china', city: 'Shenzhen, Guangdong',
      category: 'retail_packaging', orderValueUsd: 42000, lotSize: 4500, unitsPerCarton: 50,
      majorAql: '1.5', minorAql: '4.0', mode: 'hybrid_human', language: 'zh',
      createdAt: '2026-12-20T04:30:00.000Z', challengeCode: 'VS-1035-9P1X • 20 DEC', status: 'escalated',
      integrity: { gpsLabel: '22.5431° N, 114.0579° E (Match ±240m)', gpsStatus: 'verified', feedCuts: 1, tabSwitches: 1, lowBandwidthMode: false, lighting: 'good', noiseLevel: 'moderate' },
      humanReview: null,
      rawEvidence: [
        { timestamp: '2026-12-20T04:37:00.000Z', step: 'Anti-Spoof Challenge', type: 'challenge', severity: 'none', cartonNo: 12, note: 'Live challenge confirmed after one 14-second cellular drop while entering elevator bay.', confidence: 92, imageUrl: './assets/carton-sample.jpg' },
        { timestamp: '2026-12-20T04:55:20.000Z', step: 'Barcode Cross-Match', type: 'defect', severity: 'major', cartonNo: 64, note: 'EAN-13 outer sticker truncated on right guard bar; handheld laser check failed.', confidence: 91, imageUrl: './assets/carton-sample.jpg' },
        { timestamp: '2026-12-20T05:09:42.000Z', step: 'Color Swatch Check', type: 'defect', severity: 'minor', cartonNo: 71, note: 'Slight matte coating scuff along folding flap under overhead daylight.', confidence: 76, imageUrl: './assets/defect-sample.jpg' }
      ],
      capa: ['Mandatory Human QC review triggered because order exceeds $30,000 and feed recorded 1 drop.', 'Re-label carton #64 with full-bleed EAN-13 barcode sticker.']
    },
    {
      id: 'VS-2026-1031', poNumber: 'PO-66301', buyerName: 'EverPeak Gear (USA)',
      factoryName: 'Ningbo BrightLine Assemblies', country: 'china', city: 'Ningbo, Zhejiang',
      category: 'light_electronics', orderValueUsd: 28900, lotSize: 1200, unitsPerCarton: 24,
      majorAql: '2.5', minorAql: '4.0', mode: 'blind_live', language: 'zh',
      createdAt: '2026-12-18T09:10:00.000Z', challengeCode: 'VS-1031-2M7V • 18 DEC', status: 'verified_fail',
      integrity: { gpsLabel: '29.8683° N, 121.5440° E (Match ±95m)', gpsStatus: 'verified', feedCuts: 0, tabSwitches: 0, lowBandwidthMode: false, lighting: 'good', noiseLevel: 'loud' },
      humanReview: { decision: 'rejected', reviewerName: 'Rajesh Kulkarni (Lead Inspector)', reviewedAt: '2026-12-18T10:40:00.000Z', notes: 'Critical missing CE/UKCA mark on housing; shipment placed on payment HOLD pending rework.' },
      rawEvidence: [
        { timestamp: '2026-12-18T09:16:00.000Z', step: 'Anti-Spoof Challenge', type: 'challenge', severity: 'none', cartonNo: 5, note: 'Challenge verified on stacked export lot pallet.', confidence: 95, imageUrl: './assets/carton-sample.jpg' },
        { timestamp: '2026-12-18T09:29:15.000Z', step: 'Power & Compliance Label', type: 'defect', severity: 'critical', cartonNo: 19, note: 'Missing mandatory regulatory mark and cracked outer adapter prong housing.', confidence: 96, reviewDecision: 'confirmed', imageUrl: './assets/defect-sample.jpg' }
      ],
      capa: ['HOLD 70% wire balance immediately.', 'Supplier must sort 100% of lot, replace cracked housings, and pass a follow-up live re-inspection.']
    }
  ];

  const inspections = [];
  for (const s of seeds) {
    const aqlPlan = calculateAQL({ lotSize: s.lotSize, majorAql: s.majorAql, minorAql: s.minorAql, unitsPerCarton: s.unitsPerCarton });
    const cartons = selectRandomCartons(aqlPlan.totalCartons, aqlPlan.cartonsToPull, s.challengeCode);
    const meta = { id: s.id, poNumber: s.poNumber, challengeCode: s.challengeCode, factoryName: s.factoryName, createdAt: s.createdAt };
    const genesisHash = await createGenesisHash(meta);
    let prev = genesisHash;
    const evidence = [];
    for (let idx = 0; idx < s.rawEvidence.length; idx++) {
      const raw = s.rawEvidence[idx];
      const entry = {
        id: `EV-${String(idx + 1).padStart(3, '0')}`,
        timestamp: raw.timestamp,
        step: raw.step,
        type: raw.type,
        severity: raw.severity || 'none',
        cartonNo: raw.cartonNo || null,
        note: raw.note,
        confidence: raw.confidence ?? 93,
        imageUrl: raw.imageUrl || null,
        frameDigest: await sha256Hex(`${s.id}:${idx}:${raw.note}:${raw.timestamp}`),
        reviewDecision: raw.reviewDecision || 'pending',
        reviewerNote: '',
        prevHash: prev
      };
      entry.chainHash = await computeEvidenceHash(prev, entry);
      prev = entry.chainHash;
      evidence.push(entry);
    }
    inspections.push({
      id: s.id, poNumber: s.poNumber, buyerName: s.buyerName, factoryName: s.factoryName,
      country: s.country, city: s.city, category: s.category, orderValueUsd: s.orderValueUsd,
      mode: s.mode, language: s.language, createdAt: s.createdAt, challengeCode: s.challengeCode,
      status: s.status, aqlPlan, cartons, integrity: s.integrity, genesisHash, evidence,
      humanReview: s.humanReview, capa: s.capa
    });
  }
  return { inspections };
}

async function loadLocalStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.inspections)) return parsed;
    }
  } catch { /* fall through to seed */ }
  const seeded = await buildSeedInspections();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded)); } catch { /* ignore quota */ }
  return seeded;
}

function saveLocalStore(store) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch { /* ignore quota */ }
}

export async function resetLocalDemoData() {
  const seeded = await buildSeedInspections();
  saveLocalStore(seeded);
  return seeded.inspections.map(hydrate);
}

export async function localApiDispatch(url, opts = {}) {
  const method = (opts.method || 'GET').toUpperCase();
  const body = opts.body ? JSON.parse(opts.body) : {};

  if (url === '/api/config' && method === 'GET') {
    return {
      ai: { provider: 'calibrated-local-demo', label: 'Browser Demo Mode (Static)', liveApiConfigured: false },
      categories: PRODUCT_CATEGORIES,
      languages: MULTILINGUAL_SCRIPTS,
      regions: REGIONAL_AGENCY_BENCHMARKS,
      tiers: PRICING_TIERS
    };
  }

  if (url === '/api/aql/calculate' && method === 'POST') return calculateAQL(body);
  if (url === '/api/economics/calculate' && method === 'POST') return calculateEconomics(body);

  const store = await loadLocalStore();

  if (url === '/api/inspections' && method === 'GET') {
    return { inspections: store.inspections.map(hydrate) };
  }

  if (url === '/api/inspections' && method === 'POST') {
    const nextNum = 1042 + store.inspections.length;
    const id = `VS-2026-${nextNum}`;
    const createdAt = new Date().toISOString();
    const challengeCode = generateChallengeCode(id);
    const aqlPlan = calculateAQL({ lotSize: body.lotSize, majorAql: body.majorAql || '2.5', minorAql: body.minorAql || '4.0', unitsPerCarton: body.unitsPerCarton || 25 });
    const cartons = selectRandomCartons(aqlPlan.totalCartons, aqlPlan.cartonsToPull, challengeCode);
    const meta = { id, poNumber: body.poNumber || `PO-${Math.floor(10000 + Math.random() * 89999)}`, challengeCode, factoryName: body.factoryName || 'Partner Export Factory', createdAt };
    const genesisHash = await createGenesisHash(meta);
    const blocked = body.category === 'regulated_chemical_lab';
    const record = {
      id, poNumber: meta.poNumber, buyerName: body.buyerName || 'Global DTC Buyer', factoryName: meta.factoryName,
      country: body.country || 'india', city: body.city || 'Tirupur / Noida',
      category: PRODUCT_CATEGORIES[body.category] ? body.category : 'apparel_labels',
      orderValueUsd: Math.max(500, Number(body.orderValueUsd) || 18000),
      mode: body.mode || 'screening', language: body.language || 'hinglish',
      createdAt, challengeCode, status: blocked ? 'escalated' : 'in_progress',
      aqlPlan, cartons,
      integrity: { gpsLabel: 'Pending live factory anchor', gpsStatus: 'pending', feedCuts: 0, tabSwitches: 0, lowBandwidthMode: false, lighting: 'good', noiseLevel: 'moderate' },
      genesisHash, evidence: [], humanReview: null,
      capa: blocked
        ? ['Blocked from autonomous pass: assign an ISO/IEC 17020 Type A accredited agency.']
        : ['Complete live anti-spoof challenge and random carton inspection before wire release.']
    };
    store.inspections.unshift(record);
    saveLocalStore(store);
    return { inspection: hydrate(record) };
  }

  const m = url.match(/^\/api\/inspections\/([A-Za-z0-9-]+)(?:\/([a-z-]+))?$/);
  if (m) {
    const [, id, action] = m;
    const idx = store.inspections.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Inspection not found');
    const insp = store.inspections[idx];

    if (!action && method === 'DELETE') {
      store.inspections.splice(idx, 1);
      saveLocalStore(store);
      return { deleted: true, id };
    }

    if (action === 'ai-analyze' && method === 'POST') {
      return { analysis: analyzeObservationLocal(body) };
    }

    if (action === 'evidence' && method === 'POST') {
      const prevHash = insp.evidence.length > 0 ? insp.evidence[insp.evidence.length - 1].chainHash : insp.genesisHash;
      const timestamp = new Date().toISOString();
      const entry = {
        id: `EV-${String(insp.evidence.length + 1).padStart(3, '0')}`,
        timestamp,
        step: body.step || 'Live Observation',
        type: body.type || 'pass_sample',
        severity: body.severity || 'none',
        cartonNo: body.cartonNo ? Number(body.cartonNo) : null,
        note: String(body.note || 'Captured live frame').slice(0, 600),
        confidence: Math.max(10, Math.min(100, Number(body.confidence ?? 90))),
        imageUrl: body.imageUrl || './assets/carton-sample.jpg',
        frameDigest: body.frameDigest || await sha256Hex(`${id}:${timestamp}:${body.note || ''}`),
        reviewDecision: 'pending',
        reviewerNote: '',
        prevHash
      };
      entry.chainHash = await computeEvidenceHash(prevHash, entry);
      insp.evidence.push(entry);
      if (entry.cartonNo) {
        const c = insp.cartons.find((ct) => ct.cartonNo === entry.cartonNo);
        if (c) c.status = entry.type === 'defect' ? 'flagged' : 'checked';
      }
      if (entry.type === 'challenge' && insp.integrity.gpsStatus === 'pending') {
        insp.integrity.gpsStatus = 'verified';
        insp.integrity.gpsLabel = 'Verified via Live Check (±150m)';
      }
      if (entry.type === 'defect') {
        insp.capa.push(`[${entry.id}] ${entry.severity.toUpperCase()}: ${entry.note}`);
      }
      saveLocalStore(store);
      return { inspection: hydrate(insp), entry };
    }

    if (action === 'integrity' && method === 'POST') {
      insp.integrity = {
        ...insp.integrity,
        ...(typeof body.feedCutsDelta === 'number' ? { feedCuts: Math.max(0, insp.integrity.feedCuts + body.feedCutsDelta) } : {}),
        ...(typeof body.tabSwitchesDelta === 'number' ? { tabSwitches: Math.max(0, insp.integrity.tabSwitches + body.tabSwitchesDelta) } : {}),
        ...(typeof body.lowBandwidthMode === 'boolean' ? { lowBandwidthMode: body.lowBandwidthMode } : {}),
        ...(body.gpsStatus ? { gpsStatus: body.gpsStatus } : {}),
        ...(body.gpsLabel ? { gpsLabel: body.gpsLabel } : {})
      };
      saveLocalStore(store);
      return { inspection: hydrate(insp) };
    }

    if (action === 'finalize' && method === 'POST') {
      insp.status = 'completed';
      insp.completedAt = new Date().toISOString();
      insp.status = hydrate(insp).status;
      saveLocalStore(store);
      return { inspection: hydrate(insp) };
    }

    if (action === 'review' && method === 'POST') {
      if (Array.isArray(body.evidenceDecisions)) {
        for (const dec of body.evidenceDecisions) {
          const target = insp.evidence.find((e) => e.id === dec.id);
          if (target && ['pending', 'confirmed', 'dismissed'].includes(dec.decision)) {
            target.reviewDecision = dec.decision;
          }
        }
      }
      if (body.decision && ['approved', 'rejected', 'hold'].includes(body.decision)) {
        insp.humanReview = {
          decision: body.decision,
          reviewerName: body.reviewerName || 'Remote QC Reviewer',
          reviewedAt: new Date().toISOString(),
          notes: String(body.notes || '').slice(0, 500)
        };
        insp.status = body.decision === 'approved' ? 'verified_pass' : body.decision === 'rejected' ? 'verified_fail' : 'escalated';
      }
      saveLocalStore(store);
      return { inspection: hydrate(insp) };
    }

    if (action === 'verify-chain' && method === 'POST') {
      const expectedGenesis = await createGenesisHash(insp);
      const issues = [];
      if (insp.genesisHash !== expectedGenesis) {
        issues.push({ index: -1, reason: 'Genesis hash mismatch' });
      }
      let prev = insp.genesisHash;
      for (let i = 0; i < insp.evidence.length; i++) {
        const item = insp.evidence[i];
        if (item.prevHash !== prev) issues.push({ index: i, id: item.id, reason: 'Broken prevHash link' });
        const recomputed = await computeEvidenceHash(item.prevHash, item);
        if (item.chainHash !== recomputed) issues.push({ index: i, id: item.id, reason: 'Evidence digest mismatch' });
        prev = item.chainHash;
      }
      return { verified: issues.length === 0, totalRecords: insp.evidence.length, genesisHash: expectedGenesis, tipHash: prev, checkedAt: new Date().toISOString(), issues };
    }
  }

  throw new Error(`Unsupported route in demo mode: ${method} ${url}`);
}
