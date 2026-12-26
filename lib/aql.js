'use strict';

/**
 * Deterministic ISO 2859-1 (ANSI/ASQ Z1.4) General Inspection Level II Engine.
 * Eliminates LLM math hallucinations by keeping all AQL sampling and pass/fail
 * thresholds strictly deterministic.
 */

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

// Single sampling plans for Normal Inspection (ANSI/ASQ Z1.4 Table II-A)
// Keys are code letters -> AQL values -> [Ac, Re, adjustedSampleSize]
const ACCEPT_REJECT_TABLE = {
  A: { '1.0': [0, 1, 13], '1.5': [0, 1, 8], '2.5': [0, 1, 5], '4.0': [0, 1, 3], '6.5': [0, 1, 2] },
  B: { '1.0': [0, 1, 13], '1.5': [0, 1, 8], '2.5': [0, 1, 5], '4.0': [0, 1, 3], '6.5': [0, 1, 2] },
  C: { '1.0': [0, 1, 13], '1.5': [0, 1, 8], '2.5': [0, 1, 5], '4.0': [1, 2, 5], '6.5': [1, 2, 5] },
  D: { '1.0': [0, 1, 13], '1.5': [0, 1, 8], '2.5': [1, 2, 8], '4.0': [1, 2, 8], '6.5': [1, 2, 8] },
  E: { '1.0': [0, 1, 13], '1.5': [1, 2, 13], '2.5': [1, 2, 13], '4.0': [2, 3, 13], '6.5': [2, 3, 13] },
  F: { '1.0': [0, 1, 20], '1.5': [1, 2, 20], '2.5': [1, 2, 20], '4.0': [2, 3, 20], '6.5': [3, 4, 20] },
  G: { '1.0': [1, 2, 32], '1.5': [1, 2, 32], '2.5': [2, 3, 32], '4.0': [3, 4, 32], '6.5': [5, 6, 32] },
  H: { '1.0': [1, 2, 50], '1.5': [2, 3, 50], '2.5': [3, 4, 50], '4.0': [5, 6, 50], '6.5': [7, 8, 50] },
  J: { '1.0': [2, 3, 80], '1.5': [3, 4, 80], '2.5': [5, 6, 80], '4.0': [7, 8, 80], '6.5': [10, 11, 80] },
  K: { '1.0': [3, 4, 125], '1.5': [5, 6, 125], '2.5': [7, 8, 125], '4.0': [10, 11, 125], '6.5': [14, 15, 125] },
  L: { '1.0': [5, 6, 200], '1.5': [7, 8, 200], '2.5': [10, 11, 200], '4.0': [14, 15, 200], '6.5': [21, 22, 200] },
  M: { '1.0': [7, 8, 315], '1.5': [10, 11, 315], '2.5': [14, 15, 315], '4.0': [21, 22, 315], '6.5': [21, 22, 315] },
  N: { '1.0': [10, 11, 500], '1.5': [14, 15, 500], '2.5': [21, 22, 500], '4.0': [21, 22, 500], '6.5': [21, 22, 500] },
  P: { '1.0': [14, 15, 800], '1.5': [21, 22, 800], '2.5': [21, 22, 800], '4.0': [21, 22, 800], '6.5': [21, 22, 800] },
  Q: { '1.0': [21, 22, 1250], '1.5': [21, 22, 1250], '2.5': [21, 22, 1250], '4.0': [21, 22, 1250], '6.5': [21, 22, 1250] }
};

const PRODUCT_CATEGORIES = {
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

function calculateAQL({ lotSize = 2000, majorAql = '2.5', minorAql = '4.0', unitsPerCarton = 20 } = {}) {
  const safeLot = Math.max(2, Math.floor(Number(lotSize) || 2000));
  const safeUnitsPerCarton = Math.max(1, Math.floor(Number(unitsPerCarton) || 20));
  const majorKey = ACCEPT_REJECT_TABLE.K[String(majorAql)] ? String(majorAql) : '2.5';
  const minorKey = ACCEPT_REJECT_TABLE.K[String(minorAql)] ? String(minorAql) : '4.0';

  const row = LOT_CODE_TABLE.find((r) => safeLot >= r.min && safeLot <= r.max) || LOT_CODE_TABLE[LOT_CODE_TABLE.length - 1];
  const [majorAc, majorRe] = ACCEPT_REJECT_TABLE[row.code][majorKey];
  const [minorAc, minorRe] = ACCEPT_REJECT_TABLE[row.code][minorKey];

  // ISO 2859-1 carton pull estimate: sqrt(totalCartons) rounded up, minimum 3, capped at totalCartons
  const totalCartons = Math.max(1, Math.ceil(safeLot / safeUnitsPerCarton));
  const cartonsToPull = Math.min(totalCartons, Math.max(3, Math.ceil(Math.sqrt(totalCartons))));

  return {
    standard: 'ISO 2859-1 (ANSI/ASQ Z1.4) Level II — Normal Single Sampling',
    lotSize: safeLot,
    codeLetter: row.code,
    sampleSize: Math.min(safeLot, row.sample),
    totalCartons,
    unitsPerCarton: safeUnitsPerCarton,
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

  // Deterministic seed hash so carton picks are reproducible & auditable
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
  if (criticalFailed || majorFailed || minorFailed) {
    verdict = 'FAIL';
  } else if (borderlineMajor || borderlineMinor) {
    verdict = 'BORDERLINE';
  }

  return {
    verdict,
    counts: { critical: c, major: maj, minor: min },
    borderline: borderlineMajor || borderlineMinor,
    failedReasons: [
      criticalFailed ? `Critical defects (${c}) hit reject limit (${aqlPlan.limits.critical.re})` : null,
      majorFailed ? `Major defects (${maj}) hit reject limit (${aqlPlan.limits.major.re})` : null,
      minorFailed ? `Minor defects (${min}) hit reject limit (${aqlPlan.limits.minor.re})` : null
    ].filter(Boolean)
  };
}

module.exports = {
  PRODUCT_CATEGORIES,
  calculateAQL,
  selectRandomCartons,
  evaluateAqlResult
};
