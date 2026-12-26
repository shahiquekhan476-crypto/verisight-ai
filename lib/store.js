'use strict';

/**
 * Persistent JSON Store with Realistic Seed Inspections.
 * Every seed inspection carries a mathematically valid SHA-256 hash chain so
 * the Certificate Verifier passes authentically right out of the box.
 */

const fs = require('fs');
const path = require('path');
const { calculateAQL, selectRandomCartons, evaluateAqlResult, PRODUCT_CATEGORIES } = require('./aql');
const { sha256Hex, createGenesisHash, computeEvidenceHash, generateChallengeCode, evaluateEscalationPolicy } = require('./integrity');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function buildSignedEvidenceChain(inspectionMeta, rawEntries) {
  const genesisHash = createGenesisHash(inspectionMeta);
  let prev = genesisHash;
  const evidence = rawEntries.map((raw, idx) => {
    const entry = {
      id: `EV-${String(idx + 1).padStart(3, '0')}`,
      timestamp: raw.timestamp,
      step: raw.step,
      type: raw.type, // 'challenge' | 'carton_seal' | 'tool_check' | 'defect' | 'pass_sample'
      severity: raw.severity || 'none', // 'none' | 'minor' | 'major' | 'critical'
      cartonNo: raw.cartonNo || null,
      note: raw.note,
      confidence: raw.confidence ?? 93,
      imageUrl: raw.imageUrl || null,
      frameDigest: raw.frameDigest || sha256Hex(`${inspectionMeta.id}:${idx}:${raw.note}:${raw.timestamp}`),
      reviewDecision: raw.reviewDecision || 'pending', // 'pending' | 'confirmed' | 'dismissed'
      reviewerNote: raw.reviewerNote || '',
      prevHash: prev
    };
    entry.chainHash = computeEvidenceHash(prev, entry);
    prev = entry.chainHash;
    return entry;
  });
  return { genesisHash, evidence };
}

function hydrateInspection(insp) {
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
  const cat = PRODUCT_CATEGORIES[insp.category] || PRODUCT_CATEGORIES.apparel_labels;

  let status = insp.status;
  if (status !== 'draft' && status !== 'in_progress') {
    if (insp.humanReview?.decision === 'approved') {
      status = 'verified_pass';
    } else if (insp.humanReview?.decision === 'rejected') {
      status = 'verified_fail';
    } else if (escalation.requiresHumanReview && !insp.humanReview?.decision) {
      status = 'escalated';
    } else if (aqlEvaluation.verdict === 'FAIL') {
      status = 'verified_fail';
    } else {
      status = 'verified_pass';
    }
  }

  return {
    ...insp,
    categoryMeta: cat,
    aqlEvaluation,
    escalation,
    status
  };
}

function createSeedData() {
  const seeds = [
    {
      id: 'VS-2026-1041',
      poNumber: 'PO-88402',
      buyerName: 'Northline Apparel Co. (UK)',
      factoryName: 'Sri Lakshmi Knitwear Unit 2',
      country: 'india',
      city: 'Tirupur, Tamil Nadu',
      category: 'apparel_labels',
      orderValueUsd: 24500,
      lotSize: 1800,
      unitsPerCarton: 30,
      majorAql: '2.5',
      minorAql: '4.0',
      mode: 'screening',
      language: 'hinglish',
      createdAt: '2026-12-24T08:15:00.000Z',
      challengeCode: 'VS-1041-8K2M • 24 DEC',
      status: 'escalated',
      integrity: {
        gpsLabel: '11.1085° N, 77.3411° E (Match ±180m)',
        gpsStatus: 'verified',
        feedCuts: 0,
        tabSwitches: 0,
        lowBandwidthMode: true,
        lighting: 'good',
        noiseLevel: 'loud'
      },
      humanReview: null,
      rawEvidence: [
        {
          timestamp: '2026-12-24T08:21:10.000Z',
          step: 'Anti-Spoof Challenge',
          type: 'challenge',
          severity: 'none',
          cartonNo: 14,
          note: 'Handwritten challenge VS-1041-8K2M filmed next to barcode label on pallet row 2.',
          confidence: 96,
          imageUrl: './assets/carton-sample.jpg'
        },
        {
          timestamp: '2026-12-24T08:32:44.000Z',
          step: 'Label & Stitch Check',
          type: 'defect',
          severity: 'major',
          cartonNo: 27,
          note: 'Woven organic cotton care label reads "MADE IN PORTUGAL" instead of India & stitched slightly skewed against mm ruler.',
          confidence: 78,
          imageUrl: './assets/defect-sample.jpg'
        },
        {
          timestamp: '2026-12-24T08:41:02.000Z',
          step: 'Master Carton Weight',
          type: 'tool_check',
          severity: 'none',
          cartonNo: 42,
          note: 'Digital hanging scale verified 18.4 kg gross (PO tolerance 18.0–18.8 kg).',
          confidence: 94,
          imageUrl: './assets/hero-factory.jpg'
        }
      ],
      capa: [
        'Quarantine carton #27 and inspect remaining polybags for misprinted origin care label.',
        'Submit corrected woven label batch photo under challenge code before releasing 70% balance.'
      ]
    },
    {
      id: 'VS-2026-1038',
      poNumber: 'PO-77219',
      buyerName: 'Harbor Home Goods (USA)',
      factoryName: 'Binh Duong Craft Ceramics',
      country: 'vietnam',
      city: 'Ho Chi Minh City',
      category: 'homeware_packaging',
      orderValueUsd: 18200,
      lotSize: 900,
      unitsPerCarton: 12,
      majorAql: '2.5',
      minorAql: '4.0',
      mode: 'blind_live',
      language: 'vi',
      createdAt: '2026-12-22T06:00:00.000Z',
      challengeCode: 'VS-1038-4Q9T • 22 DEC',
      status: 'verified_pass',
      integrity: {
        gpsLabel: '10.9804° N, 106.6519° E (Match ±110m)',
        gpsStatus: 'verified',
        feedCuts: 0,
        tabSwitches: 0,
        lowBandwidthMode: false,
        lighting: 'good',
        noiseLevel: 'moderate'
      },
      humanReview: {
        decision: 'approved',
        reviewerName: 'Ananya Deshmukh (Senior QC)',
        reviewedAt: '2026-12-22T07:12:00.000Z',
        notes: 'Drop packaging padding matches spec; minor outer box scuff accepted within AQL 4.0.'
      },
      rawEvidence: [
        {
          timestamp: '2026-12-22T06:08:12.000Z',
          step: 'Anti-Spoof Challenge',
          type: 'challenge',
          severity: 'none',
          cartonNo: 9,
          note: 'Challenge strip taped live to shipping mark prior to opening factory seal.',
          confidence: 97,
          imageUrl: './assets/carton-sample.jpg'
        },
        {
          timestamp: '2026-12-22T06:24:31.000Z',
          step: 'Outer Box Print',
          type: 'defect',
          severity: 'minor',
          cartonNo: 18,
          note: 'Minor 6mm ink smudge on secondary carton corner; barcode scans cleanly.',
          confidence: 88,
          reviewDecision: 'confirmed',
          imageUrl: './assets/hero-factory.jpg'
        },
        {
          timestamp: '2026-12-22T06:39:05.000Z',
          step: 'Inner Cushioning Check',
          type: 'pass_sample',
          severity: 'none',
          cartonNo: 31,
          note: 'Molded pulp inserts verified on 80 randomly pulled mugs with steel ruler clearance.',
          confidence: 95,
          imageUrl: './assets/hero-factory.jpg'
        }
      ],
      capa: ['No rework required. Cleared for vessel booking within visual-inspection scope.']
    },
    {
      id: 'VS-2026-1035',
      poNumber: 'PO-90112',
      buyerName: 'Kite & Box Retail (EU)',
      factoryName: 'Shenzhen PackPro Industries',
      country: 'china',
      city: 'Shenzhen, Guangdong',
      category: 'retail_packaging',
      orderValueUsd: 42000,
      lotSize: 4500,
      unitsPerCarton: 50,
      majorAql: '1.5',
      minorAql: '4.0',
      mode: 'hybrid_human',
      language: 'zh',
      createdAt: '2026-12-20T04:30:00.000Z',
      challengeCode: 'VS-1035-9P1X • 20 DEC',
      status: 'escalated',
      integrity: {
        gpsLabel: '22.5431° N, 114.0579° E (Match ±240m)',
        gpsStatus: 'verified',
        feedCuts: 1,
        tabSwitches: 1,
        lowBandwidthMode: false,
        lighting: 'good',
        noiseLevel: 'moderate'
      },
      humanReview: null,
      rawEvidence: [
        {
          timestamp: '2026-12-20T04:37:00.000Z',
          step: 'Anti-Spoof Challenge',
          type: 'challenge',
          severity: 'none',
          cartonNo: 12,
          note: 'Live challenge confirmed after one 14-second cellular drop while entering elevator bay.',
          confidence: 92,
          imageUrl: './assets/carton-sample.jpg'
        },
        {
          timestamp: '2026-12-20T04:55:20.000Z',
          step: 'Barcode Cross-Match',
          type: 'defect',
          severity: 'major',
          cartonNo: 64,
          note: 'EAN-13 outer sticker truncated on right guard bar; handheld laser check failed.',
          confidence: 91,
          imageUrl: './assets/carton-sample.jpg'
        },
        {
          timestamp: '2026-12-20T05:09:42.000Z',
          step: 'Color Swatch Check',
          type: 'defect',
          severity: 'minor',
          cartonNo: 71,
          note: 'Slight matte coating scuff along folding flap under overhead daylight.',
          confidence: 76,
          imageUrl: './assets/defect-sample.jpg'
        }
      ],
      capa: [
        'Mandatory Human QC review triggered because order exceeds $30,000 and feed recorded 1 drop.',
        'Re-label carton #64 with full-bleed EAN-13 barcode sticker.'
      ]
    },
    {
      id: 'VS-2026-1031',
      poNumber: 'PO-66301',
      buyerName: 'EverPeak Gear (USA)',
      factoryName: 'Ningbo BrightLine Assemblies',
      country: 'china',
      city: 'Ningbo, Zhejiang',
      category: 'light_electronics',
      orderValueUsd: 28900,
      lotSize: 1200,
      unitsPerCarton: 24,
      majorAql: '2.5',
      minorAql: '4.0',
      mode: 'blind_live',
      language: 'zh',
      createdAt: '2026-12-18T09:10:00.000Z',
      challengeCode: 'VS-1031-2M7V • 18 DEC',
      status: 'verified_fail',
      integrity: {
        gpsLabel: '29.8683° N, 121.5440° E (Match ±95m)',
        gpsStatus: 'verified',
        feedCuts: 0,
        tabSwitches: 0,
        lowBandwidthMode: false,
        lighting: 'good',
        noiseLevel: 'loud'
      },
      humanReview: {
        decision: 'rejected',
        reviewerName: 'Rajesh Kulkarni (Lead Inspector)',
        reviewedAt: '2026-12-18T10:40:00.000Z',
        notes: 'Critical missing CE/UKCA mark on housing; shipment placed on payment HOLD pending rework.'
      },
      rawEvidence: [
        {
          timestamp: '2026-12-18T09:16:00.000Z',
          step: 'Anti-Spoof Challenge',
          type: 'challenge',
          severity: 'none',
          cartonNo: 5,
          note: 'Challenge verified on stacked export lot pallet.',
          confidence: 95,
          imageUrl: './assets/carton-sample.jpg'
        },
        {
          timestamp: '2026-12-18T09:29:15.000Z',
          step: 'Power & Compliance Label',
          type: 'defect',
          severity: 'critical',
          cartonNo: 19,
          note: 'Missing mandatory regulatory mark and cracked outer adapter prong housing.',
          confidence: 96,
          reviewDecision: 'confirmed',
          imageUrl: './assets/defect-sample.jpg'
        }
      ],
      capa: [
        'HOLD 70% wire balance immediately.',
        'Supplier must sort 100% of lot, replace cracked housings, and pass a follow-up live re-inspection.'
      ]
    }
  ];

  const inspections = seeds.map((s) => {
    const aqlPlan = calculateAQL({
      lotSize: s.lotSize,
      majorAql: s.majorAql,
      minorAql: s.minorAql,
      unitsPerCarton: s.unitsPerCarton
    });
    const cartons = selectRandomCartons(aqlPlan.totalCartons, aqlPlan.cartonsToPull, s.challengeCode);
    const meta = {
      id: s.id,
      poNumber: s.poNumber,
      challengeCode: s.challengeCode,
      factoryName: s.factoryName,
      createdAt: s.createdAt
    };
    const { genesisHash, evidence } = buildSignedEvidenceChain(meta, s.rawEvidence);
    return {
      id: s.id,
      poNumber: s.poNumber,
      buyerName: s.buyerName,
      factoryName: s.factoryName,
      country: s.country,
      city: s.city,
      category: s.category,
      orderValueUsd: s.orderValueUsd,
      mode: s.mode,
      language: s.language,
      createdAt: s.createdAt,
      challengeCode: s.challengeCode,
      status: s.status,
      aqlPlan,
      cartons,
      integrity: s.integrity,
      genesisHash,
      evidence,
      humanReview: s.humanReview,
      capa: s.capa
    };
  });

  return { inspections };
}

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf8');
  }
}

function readRawStore() {
  ensureStore();
  try {
    return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
  } catch (err) {
    const seed = createSeedData();
    fs.writeFileSync(STORE_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

function writeRawStore(data) {
  ensureStore();
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function listInspections() {
  const data = readRawStore();
  return data.inspections.map(hydrateInspection);
}

function getInspection(id) {
  const data = readRawStore();
  const found = data.inspections.find((i) => i.id === id);
  return found ? hydrateInspection(found) : null;
}

function createInspection(payload) {
  const data = readRawStore();
  const nextNum = 1042 + data.inspections.length;
  const id = `VS-2026-${nextNum}`;
  const createdAt = new Date().toISOString();
  const challengeCode = generateChallengeCode(id);
  const aqlPlan = calculateAQL({
    lotSize: payload.lotSize,
    majorAql: payload.majorAql || '2.5',
    minorAql: payload.minorAql || '4.0',
    unitsPerCarton: payload.unitsPerCarton || 25
  });
  const cartons = selectRandomCartons(aqlPlan.totalCartons, aqlPlan.cartonsToPull, challengeCode);
  const meta = {
    id,
    poNumber: payload.poNumber || `PO-${Math.floor(10000 + Math.random() * 89999)}`,
    challengeCode,
    factoryName: payload.factoryName || 'Partner Export Factory',
    createdAt
  };
  const genesisHash = createGenesisHash(meta);
  const isBlockedCategory = payload.category === 'regulated_chemical_lab';

  const record = {
    id,
    poNumber: meta.poNumber,
    buyerName: payload.buyerName || 'Global DTC Buyer',
    factoryName: meta.factoryName,
    country: payload.country || 'india',
    city: payload.city || 'Tirupur / Noida',
    category: PRODUCT_CATEGORIES[payload.category] ? payload.category : 'apparel_labels',
    orderValueUsd: Math.max(500, Number(payload.orderValueUsd) || 18000),
    mode: payload.mode || 'screening',
    language: payload.language || 'hinglish',
    createdAt,
    challengeCode,
    status: isBlockedCategory ? 'escalated' : 'in_progress',
    aqlPlan,
    cartons,
    integrity: {
      gpsLabel: payload.gpsLabel || 'Pending live factory anchor',
      gpsStatus: 'pending',
      feedCuts: 0,
      tabSwitches: 0,
      lowBandwidthMode: Boolean(payload.lowBandwidthMode),
      lighting: 'good',
      noiseLevel: 'moderate'
    },
    genesisHash,
    evidence: [],
    humanReview: null,
    capa: isBlockedCategory
      ? ['Blocked from autonomous pass: assign an ISO/IEC 17020 Type A accredited agency.']
      : ['Complete live anti-spoof challenge and random carton inspection before wire release.']
  };

  data.inspections.unshift(record);
  writeRawStore(data);
  return hydrateInspection(record);
}

function appendEvidence(id, entryInput) {
  const data = readRawStore();
  const idx = data.inspections.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  const insp = data.inspections[idx];
  const prevHash = insp.evidence.length > 0 ? insp.evidence[insp.evidence.length - 1].chainHash : insp.genesisHash;
  const timestamp = new Date().toISOString();
  const entry = {
    id: `EV-${String(insp.evidence.length + 1).padStart(3, '0')}`,
    timestamp,
    step: entryInput.step || 'Live Observation',
    type: entryInput.type || 'pass_sample',
    severity: entryInput.severity || 'none',
    cartonNo: entryInput.cartonNo ? Number(entryInput.cartonNo) : null,
    note: String(entryInput.note || 'Captured live frame').slice(0, 600),
    confidence: Math.max(10, Math.min(100, Number(entryInput.confidence ?? 90))),
    imageUrl: entryInput.imageUrl || null,
    frameDigest: entryInput.frameDigest || sha256Hex(`${id}:${timestamp}:${entryInput.note || ''}`),
    reviewDecision: 'pending',
    reviewerNote: '',
    prevHash
  };
  entry.chainHash = computeEvidenceHash(prevHash, entry);
  insp.evidence.push(entry);

  if (entry.cartonNo) {
    const c = insp.cartons.find((ct) => ct.cartonNo === entry.cartonNo);
    if (c) c.status = entry.type === 'defect' ? 'flagged' : 'checked';
  }
  if (entry.type === 'challenge' && insp.integrity.gpsStatus === 'pending') {
    insp.integrity.gpsStatus = 'verified';
    insp.integrity.gpsLabel = entryInput.gpsLabel || 'Verified via WebRTC Live Check (±150m)';
  }
  if (entry.type === 'defect' && !insp.capa.some((line) => line.includes(entry.id))) {
    insp.capa.push(`[${entry.id}] ${entry.severity.toUpperCase()}: ${entry.note}`);
  }

  writeRawStore(data);
  return { inspection: hydrateInspection(insp), entry };
}

function updateIntegrity(id, patch) {
  const data = readRawStore();
  const idx = data.inspections.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  const insp = data.inspections[idx];
  insp.integrity = {
    ...insp.integrity,
    ...(typeof patch.feedCutsDelta === 'number' ? { feedCuts: Math.max(0, insp.integrity.feedCuts + patch.feedCutsDelta) } : {}),
    ...(typeof patch.tabSwitchesDelta === 'number' ? { tabSwitches: Math.max(0, insp.integrity.tabSwitches + patch.tabSwitchesDelta) } : {}),
    ...(typeof patch.lowBandwidthMode === 'boolean' ? { lowBandwidthMode: patch.lowBandwidthMode } : {}),
    ...(patch.lighting ? { lighting: patch.lighting } : {}),
    ...(patch.noiseLevel ? { noiseLevel: patch.noiseLevel } : {}),
    ...(patch.gpsStatus ? { gpsStatus: patch.gpsStatus } : {}),
    ...(patch.gpsLabel ? { gpsLabel: patch.gpsLabel } : {})
  };
  writeRawStore(data);
  return hydrateInspection(insp);
}

function finalizeInspection(id) {
  const data = readRawStore();
  const idx = data.inspections.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  const insp = data.inspections[idx];
  insp.status = 'completed';
  insp.completedAt = new Date().toISOString();
  const hydrated = hydrateInspection(insp);
  insp.status = hydrated.status;
  writeRawStore(data);
  return hydrateInspection(insp);
}

function submitHumanReview(id, payload) {
  const data = readRawStore();
  const idx = data.inspections.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  const insp = data.inspections[idx];

  if (Array.isArray(payload.evidenceDecisions)) {
    for (const dec of payload.evidenceDecisions) {
      const target = insp.evidence.find((e) => e.id === dec.id);
      if (target && ['pending', 'confirmed', 'dismissed'].includes(dec.decision)) {
        target.reviewDecision = dec.decision;
        if (typeof dec.reviewerNote === 'string') target.reviewerNote = dec.reviewerNote.slice(0, 300);
      }
    }
  }

  if (payload.decision && ['approved', 'rejected', 'hold'].includes(payload.decision)) {
    insp.humanReview = {
      decision: payload.decision,
      reviewerName: payload.reviewerName || 'Remote QC Reviewer',
      reviewedAt: new Date().toISOString(),
      notes: String(payload.notes || '').slice(0, 500)
    };
    insp.status = payload.decision === 'approved' ? 'verified_pass' : payload.decision === 'rejected' ? 'verified_fail' : 'escalated';
  }

  writeRawStore(data);
  return hydrateInspection(insp);
}

function deleteInspection(id) {
  const data = readRawStore();
  const prevLen = data.inspections.length;
  data.inspections = data.inspections.filter((i) => i.id !== id);
  if (data.inspections.length === prevLen) return false;
  writeRawStore(data);
  return true;
}

module.exports = {
  listInspections,
  getInspection,
  createInspection,
  appendEvidence,
  updateIntegrity,
  finalizeInspection,
  submitHumanReview,
  deleteInspection
};
