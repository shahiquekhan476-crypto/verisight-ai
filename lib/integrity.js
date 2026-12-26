'use strict';

/**
 * Cryptographic SHA-256 Hash-Chain Verification & Anti-Spoof Policy Engine.
 * Solves Problem #1 (Fraud / Clever Suppliers) and Problem #4 (Liability & Trust).
 */

const crypto = require('crypto');

function sha256Hex(input) {
  return crypto.createHash('sha256').update(String(input)).digest('hex');
}

function generateChallengeCode(inspectionId = 'VS') {
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const dateLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase();
  const shortId = String(inspectionId).replace(/[^A-Z0-9]/gi, '').slice(-4).toUpperCase() || '001';
  return `VS-${shortId}-${suffix} • ${dateLabel}`;
}

function createGenesisHash(inspectionMeta) {
  return sha256Hex(JSON.stringify({
    type: 'GENESIS',
    id: inspectionMeta.id,
    poNumber: inspectionMeta.poNumber,
    challengeCode: inspectionMeta.challengeCode,
    factoryName: inspectionMeta.factoryName,
    createdAt: inspectionMeta.createdAt
  }));
}

function computeEvidenceHash(prevHash, entry) {
  const payload = JSON.stringify({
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
  });
  return sha256Hex(payload);
}

function verifyHashChain(inspection) {
  const expectedGenesis = createGenesisHash(inspection);
  const genesisValid = inspection.genesisHash === expectedGenesis;
  let prev = inspection.genesisHash;
  const issues = [];

  if (!genesisValid) {
    issues.push({ index: -1, reason: 'Genesis hash mismatch against inspection metadata' });
  }

  const evidence = Array.isArray(inspection.evidence) ? inspection.evidence : [];
  for (let i = 0; i < evidence.length; i++) {
    const item = evidence[i];
    if (item.prevHash !== prev) {
      issues.push({ index: i, id: item.id, reason: 'Broken prevHash link (possible deletion or insertion)' });
    }
    const recomputed = computeEvidenceHash(item.prevHash, item);
    if (item.chainHash !== recomputed) {
      issues.push({ index: i, id: item.id, reason: 'Evidence digest mismatch (record altered after capture)' });
    }
    prev = item.chainHash;
  }

  return {
    verified: issues.length === 0,
    totalRecords: evidence.length,
    genesisHash: expectedGenesis,
    tipHash: prev,
    checkedAt: new Date().toISOString(),
    issues
  };
}

/**
 * Mandatory Escalation Policy (Solves Liability & Trust Gap):
 * Never issue a blind autonomous PASS on risky or low-confidence audits.
 */
function evaluateEscalationPolicy(inspection, aqlEvaluation) {
  const reasons = [];
  const orderVal = Number(inspection.orderValueUsd || 0);
  const feedCuts = Number(inspection.integrity?.feedCuts || 0);
  const tabSwitches = Number(inspection.integrity?.tabSwitches || 0);
  const gpsStatus = inspection.integrity?.gpsStatus || 'verified';
  const evidence = Array.isArray(inspection.evidence) ? inspection.evidence : [];

  if (orderVal > 30000) {
    reasons.push(`Order value ($${orderVal.toLocaleString()}) exceeds $30,000 autonomous screening cap`);
  }
  if (inspection.mode === 'hybrid_human') {
    reasons.push('Buyer selected mandatory Human QC 3-min defect reel sign-off (+$29)');
  }
  if (feedCuts > 0) {
    reasons.push(`Camera feed interrupted ${feedCuts} time(s) during inspection`);
  }
  if (tabSwitches >= 2) {
    reasons.push(`Device switched away from capture tab ${tabSwitches} times`);
  }
  if (gpsStatus !== 'verified') {
    reasons.push(`Location integrity flagged: ${gpsStatus}`);
  }
  if (aqlEvaluation?.borderline) {
    reasons.push('Defect count landed exactly on borderline AQL Accept limit');
  }
  const lowConfItems = evidence.filter(
    (e) => e.type === 'defect' && e.reviewDecision !== 'dismissed' && Number(e.confidence || 100) < 82
  );
  if (lowConfItems.length > 0) {
    reasons.push(`${lowConfItems.length} defect observation(s) below 82% AI confidence threshold`);
  }
  if (inspection.category === 'regulated_chemical_lab') {
    reasons.push('Category requires ISO/IEC 17020 accredited lab inspection (outside visual AI scope)');
  }

  return {
    requiresHumanReview: reasons.length > 0,
    reasons,
    recommendedAddOnUsd: orderVal > 30000 || inspection.mode === 'hybrid_human' ? 29 : 0
  };
}

module.exports = {
  sha256Hex,
  generateChallengeCode,
  createGenesisHash,
  computeEvidenceHash,
  verifyHashChain,
  evaluateEscalationPolicy
};
