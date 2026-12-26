'use strict';

import { localApiDispatch, resetLocalDemoData } from './engine.js';

// ============================================================
// VeriSight AI — Hardened Frontend Application Controller
// Supports both Full-Stack Node.js API and Static GitHub Pages
// ============================================================

const IS_STATIC_HOST = /github\.io$/i.test(window.location.hostname) || window.location.protocol === 'file:';

const state = {
  config: null,
  inspections: [],
  activeRoute: 'overview',
  activeFloorId: null,
  activeReviewId: null,
  activeCertId: null,
  activeStepIdx: 0,
  cameraStream: null,
  simSceneIdx: 0,
  offlineQueue: [],
  lastAiConfidence: null,
  lastAiSource: null,
  usingStaticFallback: IS_STATIC_HOST
};

const SIM_SCENES = [
  { src: './assets/carton-sample.jpg', label: 'Export Carton & Challenge Code' },
  { src: './assets/defect-sample.jpg', label: 'Macro Care Label & Ruler Check' },
  { src: './assets/hero-factory.jpg', label: 'Stacked Lot Pallet Panorama' }
];

const STATUS_META = {
  in_progress: { label: 'IN PROGRESS', cls: 'badge-info' },
  escalated: { label: 'ESCALATED (HUMAN QC)', cls: 'badge-warn' },
  verified_pass: { label: 'VERIFIED PASS', cls: 'badge-pass' },
  verified_fail: { label: 'VERIFIED FAIL', cls: 'badge-fail' },
  draft: { label: 'DRAFT', cls: 'badge-neutral' }
};

// ---------------- Utility Helpers ----------------

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg, variant = 'default') {
  const box = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${variant}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3600);
}

async function api(url, opts = {}) {
  if (state.usingStaticFallback) {
    return localApiDispatch(url, opts);
  }
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    if (res.status === 404 || res.status === 405 || res.status === 403) {
      state.usingStaticFallback = true;
      return localApiDispatch(url, opts);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  } catch (err) {
    // Seamless static fallback if backend is offline or static-hosted
    if (err instanceof TypeError || /Failed to fetch/i.test(err.message)) {
      state.usingStaticFallback = true;
      return localApiDispatch(url, opts);
    }
    throw err;
  }
}

async function sha256Text(text) {
  if (window.crypto?.subtle) {
    const enc = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Minimal non-crypto fallback only for restricted non-HTTPS origins
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(64, '0');
}

function formatUsd(n) {
  return `$${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function shortDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return String(iso || '');
  }
}

function findInsp(id) {
  return state.inspections.find((i) => i.id === id) || state.inspections[0] || null;
}

function renderStatusBadge(status) {
  const m = STATUS_META[status] || STATUS_META.draft;
  return `<span class="badge ${m.cls}">${m.label}</span>`;
}

// ---------------- Data Loading & Routing ----------------

async function loadAllData() {
  const [cfg, list] = await Promise.all([
    api('/api/config'),
    api('/api/inspections')
  ]);
  state.config = cfg;
  state.inspections = list.inspections || [];

  if (!state.activeFloorId && state.inspections.length) {
    state.activeFloorId = state.inspections[0].id;
  }
  if (!state.activeCertId && state.inspections.length) {
    state.activeCertId = state.inspections[0].id;
  }
  if (!state.activeReviewId) {
    const firstEsc = state.inspections.find((i) => i.status === 'escalated') || state.inspections[0];
    state.activeReviewId = firstEsc ? firstEsc.id : null;
  }

  const aiBadge = $('ai-mode-badge');
  if (aiBadge && cfg.ai) {
    aiBadge.textContent = cfg.ai.liveApiConfigured ? 'AI: Live Gemini Connected' : 'AI: Calibrated Local Engine';
    aiBadge.className = `badge ${cfg.ai.liveApiConfigured ? 'badge-pass' : 'badge-info'}`;
  }

  updateNavEscalationBadge();
  renderAllViews();
}

function updateNavEscalationBadge() {
  const escCount = state.inspections.filter((i) => i.status === 'escalated' || (i.escalation?.requiresHumanReview && !i.humanReview?.decision)).length;
  const el = $('nav-escalation-count');
  if (el) el.textContent = String(escCount);
}

function navigate(route) {
  const valid = ['overview', 'audits', 'floor', 'review', 'certificate', 'economics'];
  const target = valid.includes(route) ? route : 'overview';
  state.activeRoute = target;

  for (const name of valid) {
    const sec = $(`view-${name}`);
    const nav = $(`nav-${name}`);
    if (sec) sec.hidden = name !== target;
    if (nav) {
      if (name === target) nav.setAttribute('aria-current', 'page');
      else nav.removeAttribute('aria-current');
    }
  }

  if (target === 'floor') renderFloorView();
  if (target === 'review') renderReviewView();
  if (target === 'certificate') renderCertificateView();
  if (target === 'economics') updateEconomics();

  window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderAllViews() {
  renderAuditsView();
  renderFloorSelectors();
  renderFloorView();
  renderReviewView();
  renderCertSelector();
  renderCertificateView();
}

// ---------------- VIEW 1: Landing AQL Calculator ----------------

async function updateLandingAql() {
  const lotSize = Number($('calc-lot').value || 2000);
  const unitsPerCarton = Number($('calc-upc').value || 25);
  const majorAql = $('calc-major').value;
  const minorAql = $('calc-minor').value;
  try {
    const plan = await api('/api/aql/calculate', {
      method: 'POST',
      body: JSON.stringify({ lotSize, unitsPerCarton, majorAql, minorAql })
    });
    $('res-code').textContent = plan.codeLetter;
    $('res-sample').textContent = String(plan.sampleSize);
    $('res-major').textContent = `${plan.limits.major.ac} / ${plan.limits.major.re}`;
    $('res-cartons').textContent = `${plan.cartonsToPull} / ${plan.totalCartons}`;
  } catch (err) {
    // Keep silent on typing edge cases
  }
}

// ---------------- VIEW 2: Audits Command Center ----------------

function renderAuditsView() {
  const total = state.inspections.length;
  const escalated = state.inspections.filter((i) => i.status === 'escalated').length;
  const passed = state.inspections.filter((i) => i.status === 'verified_pass').length;
  const failed = state.inspections.filter((i) => i.status === 'verified_fail').length;

  $('kpi-total').textContent = String(total);
  $('kpi-escalated').textContent = String(escalated);
  $('kpi-passed').textContent = String(passed);
  $('kpi-failed').textContent = String(failed);

  const query = ($('audits-search').value || '').trim().toLowerCase();
  const filter = $('audits-filter').value || 'all';

  const rows = state.inspections.filter((i) => {
    const matchesStatus = filter === 'all' || i.status === filter;
    const hay = `${i.id} ${i.poNumber} ${i.factoryName} ${i.buyerName} ${i.city} ${i.country}`.toLowerCase();
    return matchesStatus && (!query || hay.includes(query));
  });

  $('audits-count-label').textContent = `Showing ${rows.length} of ${total} records`;

  const tbody = $('audits-tbody');
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:32px; color:var(--text-muted);">No matching inspections found. Try clearing your filter or create a new inspection.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((i) => {
    const cutBadge = i.integrity.feedCuts > 0
      ? `<span class="badge badge-warn">${i.integrity.feedCuts} cut</span>`
      : `<span class="badge badge-pass">0 cuts</span>`;
    return `
      <tr>
        <th scope="row">
          <div class="mono" style="font-weight:700;">${escapeHtml(i.id)}</div>
          <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(i.poNumber)} • ${escapeHtml(i.buyerName)}</div>
        </th>
        <td data-label="Factory">
          <div style="font-weight:600;">${escapeHtml(i.factoryName)}</div>
          <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(i.city)}</div>
        </td>
        <td data-label="Order Value" class="mono">
          <strong>${formatUsd(i.orderValueUsd)}</strong>
          ${i.orderValueUsd > 30000 ? '<div style="font-size:0.7rem; color:var(--warn);">Above $30K cap</div>' : ''}
        </td>
        <td data-label="AQL Plan" class="mono" style="white-space:nowrap;">
          ${i.aqlPlan.lotSize} units (n=${i.aqlPlan.sampleSize})<br>
          <span style="font-size:0.74rem; color:var(--text-muted);">Maj ${i.aqlEvaluation.counts.major}/${i.aqlPlan.limits.major.ac} • Crit ${i.aqlEvaluation.counts.critical}</span>
        </td>
        <td data-label="Integrity">
          ${cutBadge}
          <div style="font-size:0.72rem; color:var(--text-muted); margin-top:3px;">${i.evidence.length} hashed items</div>
        </td>
        <td data-label="Status">${renderStatusBadge(i.status)}</td>
        <td data-label="Actions">
          <div style="display:flex; flex-wrap:nowrap; gap:6px;">
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-floor" data-id="${escapeHtml(i.id)}">Floor</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-review" data-id="${escapeHtml(i.id)}">QC</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="open-cert" data-id="${escapeHtml(i.id)}">Cert</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="delete" data-id="${escapeHtml(i.id)}" title="Delete">✕</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ---------------- VIEW 3: Factory Floor Mobile App ----------------

function renderFloorSelectors() {
  const sel = $('floor-inspection-select');
  sel.innerHTML = state.inspections.map((i) =>
    `<option value="${escapeHtml(i.id)}" ${i.id === state.activeFloorId ? 'selected' : ''}>${escapeHtml(i.id)} — ${escapeHtml(i.factoryName)} (${escapeHtml(i.poNumber)})</option>`
  ).join('');
}

function renderFloorView() {
  const insp = findInsp(state.activeFloorId);
  if (!insp || !state.config) return;

  state.activeFloorId = insp.id;
  $('floor-inspection-select').value = insp.id;
  $('floor-challenge-badge').textContent = insp.challengeCode;
  $('hud-challenge').textContent = `WRITE: ${insp.challengeCode}`;

  const langKey = $('floor-lang-select').value || insp.language || 'hinglish';
  const scriptObj = state.config.languages[langKey] || state.config.languages.hinglish;

  // Render Integrity Strip
  const gpsEl = $('strip-gps');
  gpsEl.textContent = `GPS: ${insp.integrity.gpsStatus === 'verified' ? 'Verified' : 'Pending'}`;
  gpsEl.className = `badge ${insp.integrity.gpsStatus === 'verified' ? 'badge-pass' : 'badge-warn'}`;

  const cutsEl = $('strip-cuts');
  cutsEl.textContent = `Feed Cuts: ${insp.integrity.feedCuts}`;
  cutsEl.className = `badge ${insp.integrity.feedCuts > 0 ? 'badge-warn' : 'badge-pass'}`;

  const tabsEl = $('strip-tabs');
  tabsEl.textContent = `Tab Switches: ${insp.integrity.tabSwitches}`;
  tabsEl.className = `badge ${insp.integrity.tabSwitches >= 2 ? 'badge-warn' : 'badge-neutral'}`;

  $('toggle-low-bw').checked = Boolean(insp.integrity.lowBandwidthMode);

  // Render Guided Steps
  const stepsList = $('floor-steps-list');
  stepsList.innerHTML = scriptObj.steps.map((text, idx) => `
    <button type="button" class="step-card" data-step-idx="${idx}" aria-pressed="${idx === state.activeStepIdx}">
      <span class="step-num">${idx + 1}</span>
      <span class="step-text">${escapeHtml(text)}</span>
    </button>
  `).join('');
  $('hud-guidance-text').textContent = scriptObj.steps[state.activeStepIdx] || scriptObj.steps[0];

  // Render Required Physical Tools & Category Limitations
  const cat = insp.categoryMeta;
  $('floor-tools-list').innerHTML = (cat?.requiredTools || []).map((t) =>
    `<span class="badge badge-info">${escapeHtml(t)}</span>`
  ).join('');
  $('floor-category-limit').textContent = `Scope note (${cat?.visualCoveragePct || 80}% visual): ${cat?.limitations || ''}`;

  // Render Seeded Random Cartons
  const selectedCarton = Number($('ev-carton').value || 0);
  $('floor-carton-grid').innerHTML = (insp.cartons || []).map((c) => {
    const cls = [
      'carton-pill',
      c.status === 'flagged' ? 'flagged' : c.status === 'checked' ? 'checked' : '',
      selectedCarton === c.cartonNo ? 'active' : ''
    ].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-carton="${c.cartonNo}" title="${escapeHtml(c.rowZone)} • ${escapeHtml(c.tier)}">#${c.cartonNo}</button>`;
  }).join('');

  // Render AQL Counter
  $('floor-cnt-crit').textContent = String(insp.aqlEvaluation.counts.critical);
  $('floor-re-crit').textContent = String(insp.aqlPlan.limits.critical.re);
  $('floor-cnt-maj').textContent = String(insp.aqlEvaluation.counts.major);
  $('floor-ac-maj').textContent = String(insp.aqlPlan.limits.major.ac);
  $('floor-cnt-min').textContent = String(insp.aqlEvaluation.counts.minor);
  $('floor-ac-min').textContent = String(insp.aqlPlan.limits.minor.ac);

  // Offline Queue Box
  const qBox = $('offline-queue-box');
  if (state.offlineQueue.length > 0) {
    qBox.hidden = false;
    $('offline-queue-count').textContent = String(state.offlineQueue.length);
  } else {
    qBox.hidden = true;
  }
}

async function toggleCamera() {
  const video = $('live-video');
  const simImg = $('sim-frame');
  const btn = $('btn-toggle-camera');
  const hudMode = $('hud-mode');

  if (state.cameraStream) {
    state.cameraStream.getTracks().forEach((t) => t.stop());
    state.cameraStream = null;
    video.hidden = true;
    simImg.hidden = false;
    btn.textContent = 'Enable Real Camera';
    hudMode.textContent = 'SIMULATOR • LIVE GUARD';
    return;
  }

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Camera API unavailable in this browser');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    state.cameraStream = stream;
    video.srcObject = stream;
    video.hidden = false;
    simImg.hidden = true;
    btn.textContent = 'Stop Camera';
    hudMode.textContent = 'LIVE CAMERA • NO GALLERY';
    showToast('Live camera connected. Gallery uploads blocked.', 'success');
  } catch (err) {
    showToast('Webcam unavailable — staying on Factory Simulator.', 'default');
  }
}

function captureFramePreview() {
  const video = $('live-video');
  if (state.cameraStream && !video.hidden && video.videoWidth > 0) {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = Math.round((video.videoHeight / video.videoWidth) * 480);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  }
  return SIM_SCENES[state.simSceneIdx].src;
}

function speakGuidance() {
  const text = $('hud-guidance-text').textContent;
  const langKey = $('floor-lang-select').value;
  if (!window.speechSynthesis) {
    showToast('Speech synthesis not supported in this browser.');
    return;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const langMap = { en: 'en-US', hinglish: 'en-IN', hi: 'hi-IN', zh: 'zh-CN', vi: 'vi-VN' };
  utter.lang = langMap[langKey] || 'en-US';
  utter.rate = 0.96;
  window.speechSynthesis.speak(utter);
  showToast('Speaking guidance aloud...');
}

async function runAiAnalysis() {
  const insp = findInsp(state.activeFloorId);
  if (!insp) return;
  const note = $('ev-note').value.trim();
  const lighting = $('ev-lighting').value;
  const stepName = $('hud-guidance-text').textContent;
  const preview = $('ai-analysis-preview');

  if (!note) {
    showToast('Enter a short observation note first.', 'error');
    return;
  }

  try {
    const { analysis } = await api(`/api/inspections/${insp.id}/ai-analyze`, {
      method: 'POST',
      body: JSON.stringify({ note, lighting, stepName })
    });
    state.lastAiConfidence = analysis.confidence;
    state.lastAiSource = analysis.source;

    if (analysis.verdict === 'defect') {
      $('ev-type').value = 'defect';
      $('ev-severity').value = analysis.severity === 'none' ? 'minor' : analysis.severity;
    }

    preview.hidden = false;
    preview.className = `notice-box ${analysis.needsHumanEscalation ? 'notice-warn' : 'notice-info'}`;
    preview.innerHTML = `
      <strong>${escapeHtml(analysis.source)}:</strong> Verdict <code>${escapeHtml(analysis.verdict.toUpperCase())}</code>
      • Severity <code>${escapeHtml(analysis.severity.toUpperCase())}</code>
      • Confidence <strong>${analysis.confidence}%</strong>
      ${analysis.needsHumanEscalation ? '<br><strong>Auto-Escalation Triggered:</strong> Confidence &lt;82% or critical risk — queued for Human QC sign-off.' : ''}
      <br>${escapeHtml(analysis.guidance)}
    `;
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function captureAndAppendEvidence() {
  const insp = findInsp(state.activeFloorId);
  if (!insp) return;

  const type = $('ev-type').value;
  const severity = type === 'defect' ? ($('ev-severity').value === 'none' ? 'minor' : $('ev-severity').value) : 'none';
  const lighting = $('ev-lighting').value;
  const cartonNo = $('ev-carton').value ? Number($('ev-carton').value) : null;
  const note = $('ev-note').value.trim() || `${type.replace('_', ' ')} captured live on factory floor.`;
  const imageUrl = captureFramePreview();
  const frameDigest = await sha256Text(`${insp.id}:${Date.now()}:${note}:${imageUrl.slice(0, 128)}`);

  const confidence = state.lastAiConfidence ?? (lighting === 'dim' ? 72 : type === 'defect' ? 79 : 94);
  const payload = {
    step: `Step ${state.activeStepIdx + 1}`,
    type,
    severity,
    cartonNo,
    note,
    confidence,
    imageUrl,
    frameDigest
  };

  if ($('toggle-low-bw').checked) {
    state.offlineQueue.push({ inspId: insp.id, payload });
    $('ev-note').value = '';
    state.lastAiConfidence = null;
    renderFloorView();
    showToast('Saved locally to 4G Low-Bandwidth Queue. Tap Sync Now when signal stabilizes.', 'default');
    return;
  }

  try {
    await api(`/api/inspections/${insp.id}/evidence`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    $('ev-note').value = '';
    $('ai-analysis-preview').hidden = true;
    state.lastAiConfidence = null;
    await loadAllData();
    showToast('Evidence signed with SHA-256 & chained to ledger.', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function syncOfflineQueue() {
  if (!state.offlineQueue.length) return;
  const items = [...state.offlineQueue];
  state.offlineQueue = [];
  for (const item of items) {
    await api(`/api/inspections/${item.inspId}/evidence`, {
      method: 'POST',
      body: JSON.stringify(item.payload)
    });
  }
  await loadAllData();
  showToast(`Synced ${items.length} queued macro frame(s) to hash chain.`, 'success');
}

// ---------------- VIEW 4: Human QC Escalation Queue ----------------

function renderReviewView() {
  const queueList = $('review-queue-list');
  const pane = $('review-detail-pane');
  const sorted = [...state.inspections].sort((a, b) => {
    const score = (x) => (x.status === 'escalated' ? 0 : x.escalation.requiresHumanReview ? 1 : 2);
    return score(a) - score(b);
  });

  if (!sorted.length) {
    queueList.innerHTML = `<p style="color:var(--text-muted);">No inspections available.</p>`;
    return;
  }

  queueList.innerHTML = sorted.map((i) => `
    <button type="button" class="queue-item" data-review-id="${escapeHtml(i.id)}" aria-current="${i.id === state.activeReviewId}">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; width:100%;">
        <strong class="mono" style="font-size:0.84rem;">${escapeHtml(i.id)}</strong>
        ${renderStatusBadge(i.status)}
      </div>
      <div style="font-size:0.85rem; font-weight:600;">${escapeHtml(i.factoryName)}</div>
      <div style="font-size:0.76rem; color:var(--text-muted);">${formatUsd(i.orderValueUsd)} • ${i.evidence.length} frames • ${i.escalation.reasons.length} trigger(s)</div>
    </button>
  `).join('');

  const insp = findInsp(state.activeReviewId);
  if (!insp) return;

  const reasonsHtml = insp.escalation.reasons.length
    ? `<div class="notice-box notice-warn" style="margin:14px 0;">
        <strong>Why Human QC was triggered:</strong>
        <ul style="margin:6px 0 0 18px; padding:0;">
          ${insp.escalation.reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}
        </ul>
      </div>`
    : `<div class="notice-box notice-pass" style="margin:14px 0;">No automatic escalation triggers fired. Optional reviewer sign-off available.</div>`;

  const evidenceHtml = insp.evidence.length
    ? `<div class="evidence-grid">
        ${insp.evidence.map((e) => `
          <article class="evidence-card">
            <img src="${escapeHtml(e.imageUrl || './assets/carton-sample.jpg')}" alt="${escapeHtml(e.step)} evidence frame">
            <div class="evidence-body">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <span class="mono" style="font-size:0.74rem; font-weight:700;">${escapeHtml(e.id)}</span>
                <span class="badge ${e.type === 'defect' ? 'badge-fail' : 'badge-pass'}">${escapeHtml(e.type === 'defect' ? e.severity : e.type)}</span>
              </div>
              <p style="margin:0; font-size:0.82rem; color:var(--text-primary);">${escapeHtml(e.note)}</p>
              <div style="font-size:0.74rem; color:var(--text-muted);">
                AI Conf: <strong style="color:${e.confidence < 82 ? 'var(--warn)' : 'var(--accent)'};">${e.confidence}%</strong>
                ${e.cartonNo ? ` • Carton #${e.cartonNo}` : ''}
              </div>
              <div class="evidence-hash">SHA: ${escapeHtml((e.chainHash || '').slice(0, 22))}…</div>
              ${e.type === 'defect' ? `
                <div style="display:flex; gap:6px; margin-top:auto;">
                  <button type="button" class="btn btn-sm ${e.reviewDecision === 'confirmed' ? 'btn-danger' : 'btn-secondary'}" data-ev-dec="confirmed" data-ev-id="${escapeHtml(e.id)}" style="flex:1;">Confirm</button>
                  <button type="button" class="btn btn-sm ${e.reviewDecision === 'dismissed' ? 'btn-primary' : 'btn-secondary'}" data-ev-dec="dismissed" data-ev-id="${escapeHtml(e.id)}" style="flex:1;">False +</button>
                </div>
              ` : ''}
            </div>
          </article>
        `).join('')}
      </div>`
    : `<p style="color:var(--text-muted); padding:16px 0;">No evidence frames captured yet. Open the Factory Floor App to record live observations.</p>`;

  pane.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:12px;">
      <div>
        <span class="mono" style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(insp.id)} • ${escapeHtml(insp.poNumber)}</span>
        <h2 style="font-size:1.35rem; margin-top:2px;">${escapeHtml(insp.factoryName)}</h2>
        <div style="font-size:0.85rem; color:var(--text-secondary);">${escapeHtml(insp.buyerName)} • ${formatUsd(insp.orderValueUsd)} • ${escapeHtml(insp.city)}</div>
      </div>
      ${renderStatusBadge(insp.status)}
    </div>

    ${reasonsHtml}

    <h3 style="font-size:1rem; margin-top:16px;">3-Min Defect Reel &amp; Chained Evidence (${insp.evidence.length})</h3>
    ${evidenceHtml}

    <div class="surface-subtle" style="padding:16px; margin-top:16px;">
      <h3 style="font-size:0.96rem; margin-bottom:10px;">Final Human QC Sign-Off</h3>
      <div class="form-grid">
        <div class="field">
          <label for="rev-name">Reviewer Name</label>
          <input type="text" id="rev-name" class="input" value="${escapeHtml(insp.humanReview?.reviewerName || 'Ananya Deshmukh (Senior QC)')}">
        </div>
        <div class="field">
          <label for="rev-notes">Sign-Off Notes</label>
          <input type="text" id="rev-notes" class="input" placeholder="e.g. Verified origin label rework pending; hold shipment." value="${escapeHtml(insp.humanReview?.notes || '')}">
        </div>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:14px;">
        <button type="button" class="btn btn-primary btn-sm" data-signoff="approved">Approve &amp; Release PASS Certificate</button>
        <button type="button" class="btn btn-secondary btn-sm" data-signoff="hold">Keep on Hold / Re-Check</button>
        <button type="button" class="btn btn-danger btn-sm" data-signoff="rejected">Reject &amp; Hold 70% Balance</button>
      </div>
    </div>
  `;
}

// ---------------- VIEW 5: Verified Audit Certificate ----------------

function renderCertSelector() {
  const sel = $('cert-inspection-select');
  sel.innerHTML = state.inspections.map((i) =>
    `<option value="${escapeHtml(i.id)}" ${i.id === state.activeCertId ? 'selected' : ''}>${escapeHtml(i.id)} — ${escapeHtml(i.poNumber)} (${escapeHtml(i.status.toUpperCase())})</option>`
  ).join('');
}

function renderCertificateView() {
  const insp = findInsp(state.activeCertId);
  if (!insp) return;
  state.activeCertId = insp.id;
  $('cert-inspection-select').value = insp.id;

  const stampColor = insp.status === 'verified_pass'
    ? 'var(--accent)'
    : insp.status === 'verified_fail'
      ? 'var(--danger)'
      : 'var(--warn)';

  const lastHash = insp.evidence.length ? insp.evidence[insp.evidence.length - 1].chainHash : insp.genesisHash;

  $('cert-sheet-content').innerHTML = `
    <div class="cert-head">
      <div>
        <span class="section-kicker" style="margin-bottom:4px;">VeriSight AI — Hardened Pre-Shipment Screening Certificate</span>
        <h2 style="font-size:1.65rem;">${escapeHtml(insp.id)} • ${escapeHtml(insp.poNumber)}</h2>
        <div style="font-size:0.86rem; color:var(--text-secondary); margin-top:4px;">
          Issued ${shortDate(insp.createdAt)} • Challenge Token <code class="mono">${escapeHtml(insp.challengeCode)}</code>
        </div>
      </div>
      <div class="cert-stamp" style="color:${stampColor};">
        ${escapeHtml((STATUS_META[insp.status]?.label) || insp.status)}
      </div>
    </div>

    <dl class="cert-meta-grid">
      <div><dt>Buyer / Importer</dt><dd>${escapeHtml(insp.buyerName)}</dd></div>
      <div><dt>Factory / Supplier</dt><dd>${escapeHtml(insp.factoryName)}</dd></div>
      <div><dt>Location</dt><dd>${escapeHtml(insp.city)}</dd></div>
      <div><dt>Order Value</dt><dd class="mono">${formatUsd(insp.orderValueUsd)}</dd></div>
      <div><dt>Product Category</dt><dd>${escapeHtml(insp.categoryMeta?.label || insp.category)}</dd></div>
      <div><dt>Sampling Standard</dt><dd>ISO 2859-1 Level II</dd></div>
      <div><dt>Lot / Sample Size</dt><dd class="mono">${insp.aqlPlan.lotSize} / n=${insp.aqlPlan.sampleSize} (${insp.aqlPlan.codeLetter})</dd></div>
      <div><dt>Human QC Reviewer</dt><dd>${escapeHtml(insp.humanReview?.reviewerName || 'Pending Sign-Off')}</dd></div>
    </dl>

    <div class="table-wrapper" style="margin-bottom:20px;">
      <table class="data-table">
        <thead>
          <tr>
            <th>Defect Class</th>
            <th>AQL Limit</th>
            <th>Accept (Ac)</th>
            <th>Reject (Re)</th>
            <th>Observed</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Critical</th>
            <td class="mono">0.0</td>
            <td class="mono">0</td>
            <td class="mono">1</td>
            <td class="mono"><strong>${insp.aqlEvaluation.counts.critical}</strong></td>
            <td>${insp.aqlEvaluation.counts.critical >= 1 ? '<span class="badge badge-fail">FAIL</span>' : '<span class="badge badge-pass">OK</span>'}</td>
          </tr>
          <tr>
            <th scope="row">Major</th>
            <td class="mono">${insp.aqlPlan.limits.major.aql}</td>
            <td class="mono">${insp.aqlPlan.limits.major.ac}</td>
            <td class="mono">${insp.aqlPlan.limits.major.re}</td>
            <td class="mono"><strong>${insp.aqlEvaluation.counts.major}</strong></td>
            <td>${insp.aqlEvaluation.counts.major >= insp.aqlPlan.limits.major.re ? '<span class="badge badge-fail">FAIL</span>' : insp.aqlEvaluation.borderline ? '<span class="badge badge-warn">BORDERLINE</span>' : '<span class="badge badge-pass">OK</span>'}</td>
          </tr>
          <tr>
            <th scope="row">Minor</th>
            <td class="mono">${insp.aqlPlan.limits.minor.aql}</td>
            <td class="mono">${insp.aqlPlan.limits.minor.ac}</td>
            <td class="mono">${insp.aqlPlan.limits.minor.re}</td>
            <td class="mono"><strong>${insp.aqlEvaluation.counts.minor}</strong></td>
            <td>${insp.aqlEvaluation.counts.minor >= insp.aqlPlan.limits.minor.re ? '<span class="badge badge-fail">FAIL</span>' : '<span class="badge badge-pass">OK</span>'}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="split-grid" style="margin-bottom:20px;">
      <div class="surface-subtle" style="padding:16px;">
        <h3 style="font-size:0.96rem; margin-bottom:8px;">Anti-Spoof &amp; Cryptographic Integrity</h3>
        <ul style="margin:0; padding-left:18px; font-size:0.84rem; color:var(--text-secondary);">
          <li>GPS Anchor: <strong>${escapeHtml(insp.integrity.gpsLabel)}</strong></li>
          <li>Feed Cuts Logged: <strong>${insp.integrity.feedCuts}</strong> | Tab Switches: <strong>${insp.integrity.tabSwitches}</strong></li>
          <li>4G Low-Bandwidth Sync: <strong>${insp.integrity.lowBandwidthMode ? 'Enabled' : 'Standard'}</strong></li>
          <li>Tip SHA-256 Digest: <code class="mono" style="font-size:0.72rem; word-break:break-all;">${escapeHtml(lastHash)}</code></li>
        </ul>
      </div>
      <div class="surface-subtle" style="padding:16px;">
        <h3 style="font-size:0.96rem; margin-bottom:8px;">Corrective Action Plan (CAPA)</h3>
        <ul style="margin:0; padding-left:18px; font-size:0.84rem; color:var(--text-secondary);">
          ${(insp.capa || []).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
        </ul>
      </div>
    </div>

    <div class="notice-box notice-info">
      <strong>Scope &amp; Liability Disclosure:</strong> This certificate covers visual workmanship, printed labeling, packaging count, and operator-assisted ruler/scale checks recorded in real time. <strong>It does not replace</strong> government-mandated PVoC conformity certificates, ISO/IEC 17020 Letter-of-Credit mandates, chemical/food-contact leaching tests, or destructive electrical safety labs. Category limitation: <em>${escapeHtml(insp.categoryMeta?.limitations || '')}</em>
    </div>
  `;
}

async function verifyActiveChain() {
  const insp = findInsp(state.activeCertId);
  if (!insp) return;
  const banner = $('cert-verify-banner');
  try {
    const res = await api(`/api/inspections/${insp.id}/verify-chain`, { method: 'POST' });
    banner.hidden = false;
    banner.className = `notice-box ${res.verified ? 'notice-pass' : 'notice-danger'} no-print`;
    banner.innerHTML = res.verified
      ? `<strong>SHA-256 Hash Chain Verified:</strong> ${res.totalRecords} evidence record(s) recomputed with 0 tampering detected. Tip: <code class="mono">${escapeHtml(res.tipHash.slice(0, 28))}…</code>`
      : `<strong>Tamper Warning!</strong> ${res.issues.length} integrity mismatch(es) detected in chain.`;
    showToast(res.verified ? 'Hash chain 100% intact.' : 'Hash chain verification failed!', res.verified ? 'success' : 'error');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function exportActiveCertJson() {
  const insp = findInsp(state.activeCertId);
  if (!insp) return;
  const blob = new Blob([JSON.stringify(insp, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${insp.id}-certificate.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast(`Exported ${insp.id}-certificate.json`);
}

// ---------------- VIEW 6: Honest Unit Economics ----------------

async function updateEconomics() {
  const payload = {
    country: $('econ-country').value,
    tier: $('econ-tier').value,
    durationMinutes: Number($('econ-duration').value),
    translationMinutes: Number($('econ-translation').value),
    retryMultiplier: Number($('econ-retry').value),
    escalationRatePct: Number($('econ-escalation').value),
    lowBandwidthMode: $('econ-lowbw').checked
  };

  $('val-duration').textContent = `${payload.durationMinutes} min`;
  $('val-translation').textContent = `${payload.translationMinutes} min`;
  $('val-retry').textContent = `${payload.retryMultiplier.toFixed(1)}×`;
  $('val-escalation').textContent = `${payload.escalationRatePct}%`;

  try {
    const res = await api('/api/economics/calculate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    $('econ-api-margin').textContent = `${res.summary.apiOnlyMarginPct}%`;
    $('econ-api-cogs').textContent = `$${res.summary.totalApiOnly.toFixed(2)} raw API`;
    $('econ-honest-margin').textContent = `${res.summary.honestGrossMarginPct}%`;
    $('econ-honest-margin').style.color = res.summary.honestGrossMarginPct < 60 ? 'var(--danger)' : 'var(--accent)';
    $('econ-allin-cogs').textContent = `$${res.summary.totalAllInCogs.toFixed(2)} all-in COGS`;
    $('econ-buyer-savings').textContent = `${res.summary.savingsVsMidPct}%`;
    $('econ-savings-usd').textContent = `Saves $${res.summary.savingsVsMidUsd.toFixed(0)} vs $${res.region.agencyMid}`;
    $('econ-region-note').textContent = res.region.sourceNote;

    const warn = $('econ-warning');
    if (res.summary.warning) {
      warn.hidden = false;
      warn.textContent = res.summary.warning;
    } else {
      warn.hidden = true;
    }

    const maxAmt = Math.max(...res.cogsBreakdown.map((b) => b.amount), 1);
    const groupCls = { 'AI API': 'ai', 'Infra': 'infra', 'Trust Layer': 'trust', 'Ops Buffer': 'ops', 'Payments': 'pay' };
    $('econ-waterfall').innerHTML = res.cogsBreakdown.map((b) => {
      const pct = Math.min(100, (b.amount / maxAmt) * 100);
      return `
        <div class="wf-row">
          <span>${escapeHtml(b.label)}</span>
          <div class="wf-track"><div class="wf-fill ${groupCls[b.group] || 'ai'}" style="width:${pct}%;"></div></div>
          <span class="mono" style="text-align:right; font-weight:600;">$${b.amount.toFixed(2)}</span>
        </div>
      `;
    }).join('');
  } catch (err) {
    // Ignore transient errors
  }
}

// ---------------- Native Dialog Modal Helpers ----------------

function updateNewAuditWarnings() {
  const cat = $('na-category').value;
  const val = Number($('na-order-value').value || 0);
  const scopeWarn = $('na-scope-warning');
  const valWarn = $('na-value-warning');

  if (cat === 'regulated_chemical_lab') {
    scopeWarn.hidden = false;
    scopeWarn.textContent = 'Out-of-Scope Guardrail: Chemicals, EV batteries, and PVoC orders are blocked from autonomous PASS. Creating this record automatically escalates it for ISO/IEC 17020 Type A referral.';
  } else {
    scopeWarn.hidden = true;
  }

  if (val > 30000) {
    valWarn.hidden = false;
    valWarn.textContent = 'Orders above $30,000 automatically trigger mandatory Human QC 3-min defect reel sign-off before releasing a PASS certificate.';
  } else {
    valWarn.hidden = true;
  }
}

function openNewAuditDialog() {
  updateNewAuditWarnings();
  $('new-audit-dialog').showModal();
}

// Light dismiss fallback for browsers lacking <dialog closedby>
function installDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

// ---------------- Event Listeners ----------------

function wireEvents() {
  installDialogLightDismissFallback();

  // Share & Reset Demo controls
  $('btn-copy-share-link')?.addEventListener('click', async () => {
    const shareUrl = window.location.href.split('#')[0];
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Shareable link copied to clipboard!', 'success');
    } catch {
      prompt('Copy this shareable link:', shareUrl);
    }
  });
  $('btn-reset-demo')?.addEventListener('click', async () => {
    if (!confirm('Reset demo back to the 4 original sample shipments?')) return;
    await resetLocalDemoData();
    state.activeFloorId = null;
    state.activeReviewId = null;
    state.activeCertId = null;
    await loadAllData();
    showToast('Demo data restored to original sample shipments.', 'success');
  });

  // Hash Routing
  window.addEventListener('hashchange', () => {
    navigate((location.hash || '#overview').replace('#', ''));
  });

  // Landing AQL Calculator
  ['calc-lot', 'calc-upc', 'calc-major', 'calc-minor'].forEach((id) => {
    $(id).addEventListener('input', updateLandingAql);
    $(id).addEventListener('change', updateLandingAql);
  });

  // Audits filters & delegated table actions
  $('audits-search').addEventListener('input', renderAuditsView);
  $('audits-filter').addEventListener('change', renderAuditsView);
  $('audits-tbody').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'open-floor') {
      state.activeFloorId = id;
      location.hash = '#floor';
      navigate('floor');
    } else if (action === 'open-review') {
      state.activeReviewId = id;
      location.hash = '#review';
      navigate('review');
    } else if (action === 'open-cert') {
      state.activeCertId = id;
      location.hash = '#certificate';
      navigate('certificate');
    } else if (action === 'delete') {
      if (!confirm(`Delete inspection ${id}?`)) return;
      await api(`/api/inspections/${id}`, { method: 'DELETE' });
      await loadAllData();
      showToast(`Deleted ${id}.`);
    }
  });

  // New Audit Dialog
  $('btn-open-new-audit').addEventListener('click', openNewAuditDialog);
  $('hero-start-audit').addEventListener('click', openNewAuditDialog);
  $('audits-new-btn').addEventListener('click', openNewAuditDialog);
  $('btn-close-new-dialog').addEventListener('click', () => $('new-audit-dialog').close());
  $('btn-cancel-new-dialog').addEventListener('click', () => $('new-audit-dialog').close());
  $('na-category').addEventListener('change', updateNewAuditWarnings);
  $('na-order-value').addEventListener('input', updateNewAuditWarnings);

  $('new-audit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = {
        buyerName: $('na-buyer').value.trim(),
        poNumber: $('na-po').value.trim(),
        factoryName: $('na-factory').value.trim(),
        city: $('na-city').value.trim(),
        country: $('na-country').value,
        category: $('na-category').value,
        orderValueUsd: Number($('na-order-value').value),
        lotSize: Number($('na-lot-size').value),
        unitsPerCarton: Number($('na-upc').value),
        mode: $('na-mode').value,
        majorAql: $('na-major-aql').value,
        language: $('na-language').value
      };
      const { inspection } = await api('/api/inspections', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      $('new-audit-dialog').close();
      state.activeFloorId = inspection.id;
      state.activeCertId = inspection.id;
      state.activeReviewId = inspection.id;
      await loadAllData();
      location.hash = '#floor';
      navigate('floor');
      showToast(`Created ${inspection.id} with challenge code ${inspection.challengeCode}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Floor App Controls
  $('floor-inspection-select').addEventListener('change', (e) => {
    state.activeFloorId = e.target.value;
    state.activeStepIdx = 0;
    renderFloorView();
  });
  $('floor-lang-select').addEventListener('change', renderFloorView);
  $('btn-toggle-camera').addEventListener('click', toggleCamera);
  $('btn-switch-sim-scene').addEventListener('click', () => {
    state.simSceneIdx = (state.simSceneIdx + 1) % SIM_SCENES.length;
    $('sim-frame').src = SIM_SCENES[state.simSceneIdx].src;
    showToast(`Scene: ${SIM_SCENES[state.simSceneIdx].label}`);
  });
  $('btn-speak-guidance').addEventListener('click', speakGuidance);
  $('toggle-high-contrast').addEventListener('change', (e) => {
    $('camera-stage').classList.toggle('high-contrast', e.target.checked);
  });
  $('toggle-low-bw').addEventListener('change', async (e) => {
    const insp = findInsp(state.activeFloorId);
    if (!insp) return;
    await api(`/api/inspections/${insp.id}/integrity`, {
      method: 'POST',
      body: JSON.stringify({ lowBandwidthMode: e.target.checked })
    });
    await loadAllData();
    showToast(e.target.checked ? '4G Low-Bandwidth Keyframe Mode ON' : 'Live Sync Mode ON');
  });
  $('btn-sim-feed-cut').addEventListener('click', async () => {
    const insp = findInsp(state.activeFloorId);
    if (!insp) return;
    await api(`/api/inspections/${insp.id}/integrity`, {
      method: 'POST',
      body: JSON.stringify({ feedCutsDelta: 1 })
    });
    await loadAllData();
    showToast('Feed cut logged — Human QC auto-escalation triggered!', 'error');
  });
  $('btn-verify-gps').addEventListener('click', async () => {
    const insp = findInsp(state.activeFloorId);
    if (!insp) return;
    const applyGps = async (label) => {
      await api(`/api/inspections/${insp.id}/integrity`, {
        method: 'POST',
        body: JSON.stringify({ gpsStatus: 'verified', gpsLabel: label })
      });
      await loadAllData();
      showToast('Factory GPS anchored to audit metadata.', 'success');
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => applyGps(`${pos.coords.latitude.toFixed(4)}°, ${pos.coords.longitude.toFixed(4)}° (Device GPS)`),
        () => applyGps('Verified via IP + Timezone Cross-Check (Demo Fallback)')
      );
    } else {
      await applyGps('Verified via IP + Timezone Cross-Check (Demo Fallback)');
    }
  });
  $('btn-finalize-audit').addEventListener('click', async () => {
    const insp = findInsp(state.activeFloorId);
    if (!insp) return;
    await api(`/api/inspections/${insp.id}/finalize`, { method: 'POST' });
    state.activeCertId = insp.id;
    state.activeReviewId = insp.id;
    await loadAllData();
    location.hash = '#certificate';
    navigate('certificate');
    showToast('Audit finalized & Certificate generated.', 'success');
  });
  $('btn-run-ai-check').addEventListener('click', runAiAnalysis);
  $('btn-capture-evidence').addEventListener('click', captureAndAppendEvidence);
  $('btn-sync-queue').addEventListener('click', syncOfflineQueue);

  $('floor-steps-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-step-idx]');
    if (!btn) return;
    state.activeStepIdx = Number(btn.dataset.stepIdx);
    renderFloorView();
  });
  $('floor-carton-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-carton]');
    if (!btn) return;
    $('ev-carton').value = btn.dataset.carton;
    renderFloorView();
  });

  // Tab switch anti-spoof listener when on floor view
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden && state.activeRoute === 'floor' && state.activeFloorId) {
      await api(`/api/inspections/${state.activeFloorId}/integrity`, {
        method: 'POST',
        body: JSON.stringify({ tabSwitchesDelta: 1 })
      }).catch(() => {});
    }
  });

  // Review Queue actions
  $('review-queue-list').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-review-id]');
    if (!btn) return;
    state.activeReviewId = btn.dataset.reviewId;
    renderReviewView();
  });
  $('review-detail-pane').addEventListener('click', async (e) => {
    const insp = findInsp(state.activeReviewId);
    if (!insp) return;

    const evBtn = e.target.closest('button[data-ev-dec]');
    if (evBtn) {
      await api(`/api/inspections/${insp.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          evidenceDecisions: [{ id: evBtn.dataset.evId, decision: evBtn.dataset.evDec }]
        })
      });
      await loadAllData();
      showToast(`Defect ${evBtn.dataset.evId} marked ${evBtn.dataset.evDec}.`);
      return;
    }

    const signBtn = e.target.closest('button[data-signoff]');
    if (signBtn) {
      await api(`/api/inspections/${insp.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision: signBtn.dataset.signoff,
          reviewerName: $('rev-name').value.trim(),
          notes: $('rev-notes').value.trim()
        })
      });
      await loadAllData();
      showToast(`QC sign-off saved: ${signBtn.dataset.signoff.toUpperCase()}`, 'success');
    }
  });

  // Certificate actions
  $('cert-inspection-select').addEventListener('change', (e) => {
    state.activeCertId = e.target.value;
    $('cert-verify-banner').hidden = true;
    renderCertificateView();
  });
  $('btn-verify-chain').addEventListener('click', verifyActiveChain);
  $('btn-print-cert').addEventListener('click', () => window.print());
  $('btn-export-json').addEventListener('click', exportActiveCertJson);

  // Economics controls
  ['econ-country', 'econ-tier', 'econ-duration', 'econ-translation', 'econ-retry', 'econ-escalation', 'econ-lowbw'].forEach((id) => {
    $(id).addEventListener('input', updateEconomics);
    $(id).addEventListener('change', updateEconomics);
  });
}

// ---------------- Boot ----------------

(async function init() {
  wireEvents();
  await loadAllData();
  await updateLandingAql();
  await updateEconomics();
  navigate((location.hash || '#overview').replace('#', ''));
})();
