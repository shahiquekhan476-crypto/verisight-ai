'use strict';

/**
 * Honest All-In Unit Economics & Gross Margin Calculator.
 * Solves Problem #5 by modeling real operational COGS beyond raw API tokens:
 * TURN relay, video storage/egress, retry buffer, Stripe fees, human QC escalation,
 * and support overhead across China, Vietnam, and India baselines.
 */

const REGIONAL_AGENCY_BENCHMARKS = {
  china: { label: 'China (Shenzhen / Ningbo / Yiwu)', agencyLow: 268, agencyMid: 309, agencyHigh: 450, sourceNote: 'V-Trust $268–298 / QIMA est. $309 / SGS est. $300–600' },
  vietnam: { label: 'Vietnam (HCMC / Hanoi)', agencyLow: 249, agencyMid: 299, agencyHigh: 420, sourceNote: 'Sofeast / regional man-day rates' },
  india: { label: 'India (Tirupur / Surat / Noida / Moradabad)', agencyLow: 100, agencyMid: 145, agencyHigh: 220, sourceNote: 'Local ISO agencies ₹8,000–₹15,000/day' }
};

const PRICING_TIERS = {
  screening: { id: 'screening', label: 'Pre-Check Screening', unitPrice: 49, monthlyFee: 0, includedAudits: 1 },
  payg: { id: 'payg', label: 'Pay-As-You-Go', unitPrice: 79, monthlyFee: 0, includedAudits: 1 },
  growth: { id: 'growth', label: 'Growth SaaS (10/mo)', unitPrice: 49.9, monthlyFee: 499, includedAudits: 10 },
  enterprise: { id: 'enterprise', label: 'Brand Scale (60/mo)', unitPrice: 41.65, monthlyFee: 2499, includedAudits: 60 }
};

function calculateEconomics({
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

  // 1. Raw AI Model API COGS (Dec 2026 rates with cache-write surcharge factored in)
  const scale = mins / 45;
  const liveApi = +(0.52 * scale * (lowBandwidthMode ? 0.62 : 1.0)).toFixed(2);
  const translateApi = +((0.55 / 15) * transMins).toFixed(2);
  const hydrogenApi = +(0.29 * scale * 1.18).toFixed(2); // includes 1.25x Jan 2027 cache-write impact
  const carbonApi = +(0.62 * (scale > 1.3 ? 1.5 : 1.0)).toFixed(2); // Flex/Batch tier
  const groundingApi = 0.04;
  const baseAiCost = +(liveApi + translateApi + hydrogenApi + carbonApi + groundingApi).toFixed(2);

  // 2. Real Retry / Hallucination Buffer (beyond raw single-run estimates)
  const retryBuffer = +(baseAiCost * (retry - 1)).toFixed(2);

  // 3. Infra that the original pitch omitted
  const turnRelay = +(lowBandwidthMode ? 0.14 * scale : 0.48 * scale).toFixed(2);
  const storageAndEgress = +(lowBandwidthMode ? 0.18 * scale : 0.42 * scale).toFixed(2);
  const paymentProcessing = +(selectedTier.unitPrice * 0.029 + 0.30).toFixed(2);

  // 4. Operational Trust Layer
  // Remote QC engineer reviewing a 3-min defect reel takes ~6 mins (~$6.50 loaded cost when triggered)
  const blendedHumanQcCost = +(6.50 * escRate).toFixed(2);
  const customerSupportAlloc = 1.65;

  const totalApiOnly = +baseAiCost.toFixed(2);
  const totalAllInCogs = +(
    baseAiCost +
    retryBuffer +
    turnRelay +
    storageAndEgress +
    paymentProcessing +
    blendedHumanQcCost +
    customerSupportAlloc
  ).toFixed(2);

  const revenue = selectedTier.unitPrice;
  const apiOnlyMarginPct = +(((revenue - totalApiOnly) / revenue) * 100).toFixed(1);
  const honestGrossMarginPct = +(((revenue - totalAllInCogs) / revenue) * 100).toFixed(1);
  const grossProfitPerAudit = +(revenue - totalAllInCogs).toFixed(2);

  const savingsVsMidUsd = +(region.agencyMid - revenue).toFixed(2);
  const savingsVsMidPct = +(((region.agencyMid - revenue) / region.agencyMid) * 100).toFixed(1);

  return {
    inputs: { durationMinutes: mins, translationMinutes: transMins, country, tier: selectedTier.id, retryMultiplier: retry, escalationRatePct: +(escRate * 100).toFixed(0), lowBandwidthMode },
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
      grossProfitPerAudit,
      apiOnlyMarginPct,
      honestGrossMarginPct,
      marginDeltaPts: +(apiOnlyMarginPct - honestGrossMarginPct).toFixed(1),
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

module.exports = {
  REGIONAL_AGENCY_BENCHMARKS,
  PRICING_TIERS,
  calculateEconomics
};
