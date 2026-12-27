'use strict';

import { localApiDispatch, resetLocalDemoData } from './engine.js';
import { scanImageForAI } from './aiImageScanner.js';

// ============================================================
// kuchbhi — Complete Interactive App Controller
// Real Video Call + Unlimited Chat + Real AI Image Forensics
// Free Photo Limit (3) + Premium Unlock + Back Navigation
// ============================================================

const CHAT_KEY = 'kuchbhi_buyer_chat_v1';
const PLAN_KEY = 'kuchbhi_plan_v1';
const INQUIRY_KEY = 'kuchbhi_inquiries_v1';
const FREE_PHOTO_LIMIT = 3;
const IS_STATIC_HOST = /github\.io$/i.test(window.location.hostname) || window.location.protocol === 'file:';

const ROUTE_ORDER = ['home', 'about', 'buyer', 'audits', 'certificate', 'contact'];

const state = {
  config: null,
  inspections: [],
  activeRoute: 'home',
  routeHistory: ['home'],
  activeCertId: null,
  usingStaticFallback: IS_STATIC_HOST,
  // Video call state
  callActive: false,
  callStream: null,
  callTimerId: null,
  callSeconds: 0,
  micEnabled: true,
  camEnabled: true,
  aiStepIdx: 0,
  // Chat & Premium state
  messages: [],
  plan: { tier: 'free', photosShared: 0 }
};

function $(id) { return document.getElementById(id); }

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
  setTimeout(() => el.remove(), 3400);
}

function formatUsd(n) {
  return `$${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function formatTimeNow() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(secs) {
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  return `${m}:${s}`;
}

async function api(url, opts = {}) {
  if (state.usingStaticFallback) return localApiDispatch(url, opts);
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    if ([403, 404, 405].includes(res.status)) {
      state.usingStaticFallback = true;
      return localApiDispatch(url, opts);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  } catch (err) {
    if (err instanceof TypeError || /Failed to fetch/i.test(err.message)) {
      state.usingStaticFallback = true;
      return localApiDispatch(url, opts);
    }
    throw err;
  }
}

// ---------------- Cool Loading Screen ----------------

function runSplashScreen() {
  const splash = $('splash-screen');
  const fill = $('splash-bar-fill');
  const status = $('splash-status');
  let done = false;

  const hide = () => {
    if (done) return;
    done = true;
    fill.style.width = '100%';
    status.textContent = 'Ready!';
    splash.classList.add('is-hidden');
    setTimeout(() => { splash.hidden = true; }, 480);
  };

  $('btn-skip-splash').addEventListener('click', hide);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    setTimeout(hide, 220);
    return;
  }

  const steps = [
    { at: 60, pct: 32, msg: 'Loading ISO 2859-1 AQL engine…' },
    { at: 320, pct: 68, msg: 'Arming AI photo forensics scanner…' },
    { at: 660, pct: 94, msg: 'Syncing buyer video workspace…' },
    { at: 960, pct: 100, msg: 'Welcome to kuchbhi' }
  ];
  for (const s of steps) {
    setTimeout(() => {
      if (done) return;
      fill.style.width = `${s.pct}%`;
      status.textContent = s.msg;
    }, s.at);
  }
  setTimeout(hide, 1180);
}

// ---------------- Directional Navigation & Real Back Button ----------------

function applyRouteDOM(target) {
  for (const name of ROUTE_ORDER) {
    const sec = $(`view-${name}`);
    if (sec) sec.hidden = name !== target;
  }
  document.querySelectorAll('[data-route]').forEach((el) => {
    if (el.dataset.route === target) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });

  if (target === 'audits') renderAuditsView();
  if (target === 'certificate') renderCertificateView();
  if (target === 'about') updateEconomics();
  if (target === 'buyer') {
    updateCopilotStep();
    renderChatMessages();
    updatePlanUI();
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function navigate(route, { pushHistory = true, forceDirection = null } = {}) {
  const target = ROUTE_ORDER.includes(route) ? route : 'home';
  const prev = state.activeRoute;
  if (prev === target && !forceDirection) {
    applyRouteDOM(target);
    return;
  }

  let direction = forceDirection;
  if (!direction) {
    direction = ROUTE_ORDER.indexOf(target) < ROUTE_ORDER.indexOf(prev) ? 'backward' : 'forward';
  }

  state.activeRoute = target;
  if (pushHistory) {
    state.routeHistory.push(target);
    if (window.location.hash !== `#${target}`) {
      history.pushState({ route: target }, '', `#${target}`);
    }
  }

  const updateDOM = () => applyRouteDOM(target);
  if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    try {
      document.startViewTransition({ update: updateDOM, types: [direction] });
      return;
    } catch { /* fallback */ }
  }
  updateDOM();
}

function goBack() {
  if (state.activeRoute === 'certificate') {
    navigate('audits', { forceDirection: 'backward' });
    return;
  }
  if (state.routeHistory.length > 1) {
    state.routeHistory.pop();
    const prevRoute = state.routeHistory[state.routeHistory.length - 1] || 'home';
    navigate(prevRoute, { pushHistory: false, forceDirection: 'backward' });
    history.replaceState({ route: prevRoute }, '', `#${prevRoute}`);
    return;
  }
  navigate('home', { forceDirection: 'backward' });
}

// ---------------- Data & Plan State ----------------

function loadPlan() {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAN_KEY) || 'null');
    if (saved && saved.tier) {
      state.plan = { tier: saved.tier, photosShared: Number(saved.photosShared || 0) };
      return;
    }
  } catch { /* default */ }
  state.plan = { tier: 'free', photosShared: 0 };
}

function savePlan() {
  try { localStorage.setItem(PLAN_KEY, JSON.stringify(state.plan)); } catch { /* ignore */ }
  updatePlanUI();
}

function isPremium() {
  return state.plan.tier === 'pro' || state.plan.tier === 'business';
}

function updatePlanUI() {
  const chip = $('header-plan-chip');
  const bar = $('photo-limit-bar');
  const barText = $('photo-limit-text');
  const upgradeBtn = $('btn-header-upgrade');
  const buyerUpBtn = $('btn-buyer-upgrade');

  if (isPremium()) {
    const label = state.plan.tier === 'business' ? 'BUSINESS' : 'PRO';
    chip.textContent = `${label} • ∞ Photos`;
    chip.classList.add('is-pro');
    bar.classList.add('is-pro');
    barText.innerHTML = `<strong>${label} Active:</strong> Unlimited messages &amp; <strong>unlimited AI-scanned photos</strong>.`;
    upgradeBtn.textContent = `${label} Active`;
    if (buyerUpBtn) buyerUpBtn.textContent = `${label} Unlocked ✓`;
  } else {
    const used = Math.min(FREE_PHOTO_LIMIT, state.plan.photosShared);
    const pct = Math.min(100, Math.round((used / FREE_PHOTO_LIMIT) * 100));
    chip.textContent = `Free • ${used}/${FREE_PHOTO_LIMIT} Photos`;
    chip.classList.remove('is-pro');
    bar.classList.remove('is-pro');
    barText.innerHTML = `Free Plan: <strong>${used} / ${FREE_PHOTO_LIMIT}</strong> shared photos used <span class="limit-meter"><span class="limit-meter-fill" style="width:${pct}%;"></span></span>`;
    upgradeBtn.textContent = 'Upgrade';
    if (buyerUpBtn) buyerUpBtn.textContent = 'Unlock Unlimited Photos';
  }
}

function openPremiumModal(reasonMsg = null) {
  const box = $('premium-reason-box');
  if (reasonMsg) box.innerHTML = reasonMsg;
  else {
    box.innerHTML = `Free plan includes <strong>unlimited text messaging</strong> and <strong>${FREE_PHOTO_LIMIT} shared photos</strong> with AI detection. Upgrade to unlock unlimited photo shares!`;
  }
  $('premium-dialog').showModal();
}

async function loadAllData() {
  const [cfg, list] = await Promise.all([api('/api/config'), api('/api/inspections')]);
  state.config = cfg;
  state.inspections = list.inspections || [];
  if (!state.activeCertId && state.inspections.length) {
    state.activeCertId = state.inspections[0].id;
  }
  renderAuditsView();
  renderCertSelector();
  renderCertificateView();
  updateCopilotStep();
}

// ---------------- AQL & Economics ----------------

async function updateLandingAql() {
  const payload = {
    lotSize: Number($('calc-lot').value || 2000),
    unitsPerCarton: Number($('calc-upc').value || 25),
    majorAql: $('calc-major').value,
    minorAql: $('calc-minor').value
  };
  try {
    const plan = await api('/api/aql/calculate', { method: 'POST', body: JSON.stringify(payload) });
    $('res-code').textContent = plan.codeLetter;
    $('res-sample').textContent = String(plan.sampleSize);
    $('res-major').textContent = `${plan.limits.major.ac} / ${plan.limits.major.re}`;
    $('res-cartons').textContent = `${plan.cartonsToPull} / ${plan.totalCartons}`;
  } catch { /* ignore typing */ }
}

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
    const res = await api('/api/economics/calculate', { method: 'POST', body: JSON.stringify(payload) });
    $('econ-api-margin').textContent = `${res.summary.apiOnlyMarginPct}%`;
    $('econ-api-cogs').textContent = `$${res.summary.totalApiOnly.toFixed(2)}`;
    $('econ-honest-margin').textContent = `${res.summary.honestGrossMarginPct}%`;
    $('econ-allin-cogs').textContent = `$${res.summary.totalAllInCogs.toFixed(2)}`;
    $('econ-buyer-savings').textContent = `${res.summary.savingsVsMidPct}%`;
    $('econ-savings-usd').textContent = `Saves $${res.summary.savingsVsMidUsd.toFixed(0)}`;
    $('econ-region-note').textContent = res.region.sourceNote;

    const warn = $('econ-warning');
    if (res.summary.warning) { warn.hidden = false; warn.textContent = res.summary.warning; }
    else warn.hidden = true;

    const maxAmt = Math.max(...res.cogsBreakdown.map((b) => b.amount), 1);
    const groupCls = { 'AI API': 'ai', 'Infra': 'infra', 'Trust Layer': 'trust', 'Ops Buffer': 'ops', 'Payments': 'pay' };
    $('econ-waterfall').innerHTML = res.cogsBreakdown.map((b) => `
      <div class="wf-row">
        <span>${escapeHtml(b.label)}</span>
        <div class="wf-track"><div class="wf-fill ${groupCls[b.group] || 'ai'}" style="width:${Math.min(100, (b.amount / maxAmt) * 100)}%;"></div></div>
        <span class="mono" style="text-align:right; font-weight:700;">$${b.amount.toFixed(2)}</span>
      </div>
    `).join('');
  } catch { /* ignore */ }
}

// ---------------- CONTACT THE BUYER: Video Call & AI Co-Pilot ----------------

function updateCopilotStep() {
  const lang = $('buyer-lang-select').value || 'hinglish';
  const scriptObj = state.config?.languages?.[lang];
  if (!scriptObj) return;
  const idx = state.aiStepIdx % scriptObj.steps.length;
  $('ai-copilot-text').textContent = `Step ${idx + 1}/${scriptObj.steps.length}: ${scriptObj.steps[idx]}`;
}

function speakCopilot() {
  if (!window.speechSynthesis) {
    showToast('Voice synthesis unavailable in this browser.');
    return;
  }
  const langMap = { en: 'en-US', hinglish: 'en-IN', hi: 'hi-IN', zh: 'zh-CN', vi: 'vi-VN' };
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance($('ai-copilot-text').textContent);
  u.lang = langMap[$('buyer-lang-select').value] || 'en-US';
  window.speechSynthesis.speak(u);
  showToast('AI Co-Pilot speaking…');
}

async function startVideoCall() {
  if (state.callActive) return;
  state.callActive = true;
  state.callSeconds = 0;

  $('call-status-text').textContent = 'Connected • Live HD';
  $('call-status-dot').classList.add('is-pulsing');
  $('btn-start-call').hidden = true;
  $('btn-end-call').hidden = false;
  $('btn-toggle-mic').disabled = false;
  $('btn-toggle-cam').disabled = false;

  try {
    if (navigator.mediaDevices?.getUserMedia) {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true });
      state.callStream = stream;
      const vid = $('my-call-video');
      vid.srcObject = stream;
      vid.hidden = false;
      $('my-call-placeholder').hidden = true;
      $('call-cam-note').textContent = 'Your real camera & mic connected';
      showToast('Live video call started with your camera!', 'success');
    } else {
      throw new Error('no camera');
    }
  } catch {
    $('call-cam-note').textContent = 'Demo preview active (no webcam detected/permitted)';
    showToast('Call connected in preview mode (allow camera anytime).', 'default');
  }

  state.callTimerId = setInterval(() => {
    state.callSeconds++;
    $('call-timer').textContent = formatDuration(state.callSeconds);
  }, 1000);
}

function endVideoCall() {
  state.callActive = false;
  clearInterval(state.callTimerId);
  if (state.callStream) {
    state.callStream.getTracks().forEach((t) => t.stop());
    state.callStream = null;
  }
  $('my-call-video').hidden = true;
  $('my-call-placeholder').hidden = false;
  $('call-status-text').textContent = 'Call Ended • Ready';
  $('call-status-dot').classList.remove('is-pulsing');
  $('btn-start-call').hidden = false;
  $('btn-end-call').hidden = true;
  $('btn-toggle-mic').disabled = true;
  $('btn-toggle-cam').disabled = true;
  showToast(`Call ended (${formatDuration(state.callSeconds)}).`);
}

function toggleMic() {
  state.micEnabled = !state.micEnabled;
  if (state.callStream) state.callStream.getAudioTracks().forEach((t) => { t.enabled = state.micEnabled; });
  $('btn-toggle-mic').textContent = state.micEnabled ? 'Mic On' : 'Muted';
}

function toggleCam() {
  state.camEnabled = !state.camEnabled;
  if (state.callStream) state.callStream.getVideoTracks().forEach((t) => { t.enabled = state.camEnabled; });
  $('btn-toggle-cam').textContent = state.camEnabled ? 'Cam On' : 'Cam Off';
}

// ---------------- CONTACT THE BUYER: Unlimited Chat + Real AI Photo Scanner ----------------

function defaultMessages() {
  return [
    {
      id: 'm1',
      sender: 'buyer',
      name: 'Meera Kapoor (Buyer)',
      text: 'Hi! Before we release the 70% balance for PO-88402, please share a close-up photo of the woven care label and stitched hem. Our AI shield automatically checks every image.',
      time: '10:02 AM'
    },
    {
      id: 'm2',
      sender: 'supplier',
      name: 'You (Factory)',
      text: 'Sure Meera! Text chat is unlimited here. Starting the video call and sending sample photos right now.',
      time: '10:03 AM'
    }
  ];
}

function loadChat() {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_KEY) || 'null');
    if (Array.isArray(saved) && saved.length) { state.messages = saved; return; }
  } catch { /* fallback */ }
  state.messages = defaultMessages();
}

function saveChat() {
  // Keep text & scan summaries persisted safely even if huge base64 images exceed quota
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify(state.messages.slice(-40)));
  } catch {
    const slim = state.messages.slice(-25).map((m) => ({
      ...m,
      imageUrl: m.imageUrl && m.imageUrl.length > 100000 ? './assets/defect-sample.jpg' : m.imageUrl
    }));
    try { localStorage.setItem(CHAT_KEY, JSON.stringify(slim)); } catch { /* ignore */ }
  }
}

function renderChatMessages() {
  const container = $('chat-messages');
  if (!container) return;
  let aiAlerts = 0;

  container.innerHTML = state.messages.map((m) => {
    const isMe = m.sender === 'supplier';
    if (m.scan && m.scan.isAiAlert) aiAlerts++;

    let imageBlock = '';
    if (m.imageUrl) {
      let alertHtml = '';
      if (m.scanning) {
        alertHtml = `<div class="scan-overlay"><div class="scan-laser"></div><span>SCANNING FOR AI…</span></div>`;
      }
      let resultBox = '';
      if (m.scan && !m.scanning) {
        const icon = m.scan.riskTier === 'HIGH_AI_RISK' ? '🚨' : m.scan.riskTier === 'SUSPICIOUS' ? '⚠️' : '✅';
        const title = m.scan.riskTier === 'HIGH_AI_RISK'
          ? `AI Photo Alert (${m.scan.aiProbability}% AI likelihood)`
          : m.scan.riskTier === 'SUSPICIOUS'
            ? `AI Caution (${m.scan.aiProbability}% score)`
            : `Looks Real (${m.scan.aiProbability}% AI score)`;
        const findingsHtml = (m.scan.findings || []).slice(0, 3)
          .map((f) => `<li>${escapeHtml(f.text)}</li>`).join('');
        resultBox = `
          <div class="ai-scan-alert ${m.scan.riskTier}">
            <strong>${icon} ${escapeHtml(title)}</strong>
            <div>${escapeHtml(m.scan.summary)}</div>
            ${findingsHtml ? `<ul class="ai-findings-list">${findingsHtml}</ul>` : ''}
          </div>
        `;
      }
      imageBlock = `
        <div class="chat-img-wrap">
          <img src="${escapeHtml(m.imageUrl)}" alt="Shared inspection photo">
          ${alertHtml}
        </div>
        ${resultBox}
      `;
    }

    return `
      <div class="msg-row ${isMe ? 'is-me' : 'is-them'}">
        <div class="msg-bubble">
          ${imageBlock}
          ${m.text ? `<div>${escapeHtml(m.text)}</div>` : ''}
        </div>
        <div class="msg-meta">${escapeHtml(m.name)} • ${escapeHtml(m.time)}</div>
      </div>
    `;
  }).join('');

  $('ai-alert-count').textContent = String(aiAlerts);
  container.scrollTop = container.scrollHeight;
}

function sendTextMessage(text) {
  const clean = text.trim();
  if (!clean) return;
  const role = $('chat-role-select').value;
  state.messages.push({
    id: `m-${Date.now()}`,
    sender: role,
    name: role === 'buyer' ? 'Meera Kapoor (Buyer)' : 'You (Factory)',
    text: clean,
    time: formatTimeNow()
  });
  saveChat();
  renderChatMessages();

  // Helpful simulated buyer acknowledgment if user messages as supplier
  if (role === 'supplier' && /hello|hi|ready|label|price|shipping|ok|check/i.test(clean)) {
    setTimeout(() => {
      if (state.messages.length > 50) return;
      state.messages.push({
        id: `m-reply-${Date.now()}`,
        sender: 'buyer',
        name: 'Meera Kapoor (Buyer)',
        text: 'Got it! Please hold the unit next to a steel ruler on video or drop a photo here so our AI check can verify it.',
        time: formatTimeNow()
      });
      saveChat();
      renderChatMessages();
    }, 900);
  }
}

async function handleSharedPhoto({ file = null, dataUrl = null, hintLabel = '' }) {
  // Enforce Free Plan Photo Sharing Limit (unlimited text messaging stays open!)
  if (!isPremium() && state.plan.photosShared >= FREE_PHOTO_LIMIT) {
    openPremiumModal(
      `<strong>Photo Limit Reached (${FREE_PHOTO_LIMIT}/${FREE_PHOTO_LIMIT} used).</strong> Your text messaging remains <strong>∞ unlimited</strong>, but sharing more photos with AI forensic scanning requires <strong>kuchbhi Premium</strong>.`
    );
    return;
  }

  // Reserve a photo slot and insert immediately with animated laser scanning overlay
  state.plan.photosShared += 1;
  savePlan();

  const previewSrc = file ? URL.createObjectURL(file) : dataUrl;
  const role = $('chat-role-select').value;
  const msgId = `img-${Date.now()}`;
  const msg = {
    id: msgId,
    sender: role,
    name: role === 'buyer' ? 'Meera Kapoor (Buyer)' : 'You (Factory)',
    text: hintLabel || file?.name || 'Shared photo for inspection',
    imageUrl: previewSrc,
    scanning: true,
    scan: null,
    time: formatTimeNow()
  };
  state.messages.push(msg);
  renderChatMessages();

  try {
    const scanResult = await scanImageForAI({ file, dataUrl, hintLabel });
    msg.scanning = false;
    msg.imageUrl = scanResult.previewUrl || previewSrc;
    msg.scan = scanResult;

    // Buyer gets an immediate system AI Alert message if suspicious/AI-generated!
    if (scanResult.isAiAlert) {
      state.messages.push({
        id: `ai-sys-${Date.now()}`,
        sender: 'buyer',
        name: 'kuchbhi AI Shield (Auto-Alert)',
        text: `⚠️ Alert sent to Buyer: The photo "${scanResult.fileName}" triggered an AI probability score of ${scanResult.aiProbability}%. Please verify live on the video call before releasing payment.`,
        time: formatTimeNow()
      });
      showToast(`⚠ AI Photo Alert triggered (${scanResult.aiProbability}%)!`, 'error');
    } else {
      showToast(`Photo scanned: Looks real (${scanResult.aiProbability}% AI score).`, 'success');
    }

    saveChat();
    renderChatMessages();
  } catch (err) {
    msg.scanning = false;
    msg.text += ' (scan failed)';
    renderChatMessages();
    showToast(err.message || 'Could not scan photo', 'error');
  }
}

// ---------------- Audits & Certificate ----------------

const STATUS_META = {
  in_progress: { label: 'IN PROGRESS', cls: 'badge-info' },
  escalated: { label: 'ESCALATED', cls: 'badge-warn' },
  verified_pass: { label: 'VERIFIED PASS', cls: 'badge-pass' },
  verified_fail: { label: 'VERIFIED FAIL', cls: 'badge-fail' },
  draft: { label: 'DRAFT', cls: 'badge-neutral' }
};

function statusBadge(s) {
  const m = STATUS_META[s] || STATUS_META.draft;
  return `<span class="badge ${m.cls}">${m.label}</span>`;
}

function renderAuditsView() {
  const all = state.inspections;
  $('kpi-total').textContent = String(all.length);
  $('kpi-escalated').textContent = String(all.filter((i) => i.status === 'escalated').length);
  $('kpi-passed').textContent = String(all.filter((i) => i.status === 'verified_pass').length);
  $('kpi-failed').textContent = String(all.filter((i) => i.status === 'verified_fail').length);

  const q = ($('audits-search').value || '').trim().toLowerCase();
  const f = $('audits-filter').value || 'all';
  const rows = all.filter((i) => (f === 'all' || i.status === f) && (!q || `${i.id} ${i.poNumber} ${i.factoryName} ${i.city}`.toLowerCase().includes(q)));
  $('audits-count-label').textContent = `Showing ${rows.length} of ${all.length}`;

  $('audits-tbody').innerHTML = rows.map((i) => `
    <tr>
      <th scope="row">
        <div class="mono" style="font-weight:700;">${escapeHtml(i.id)}</div>
        <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(i.poNumber)} • ${escapeHtml(i.buyerName)}</div>
      </th>
      <td data-label="Factory"><strong>${escapeHtml(i.factoryName)}</strong><div style="font-size:0.76rem; color:var(--text-muted);">${escapeHtml(i.city)}</div></td>
      <td data-label="Order Value" class="mono"><strong>${formatUsd(i.orderValueUsd)}</strong></td>
      <td data-label="AQL Plan" class="mono" style="white-space:nowrap;">${i.aqlPlan.lotSize} (n=${i.aqlPlan.sampleSize})<br><span style="font-size:0.74rem; color:var(--text-muted);">Maj ${i.aqlEvaluation.counts.major}/${i.aqlPlan.limits.major.ac}</span></td>
      <td data-label="Status">${statusBadge(i.status)}</td>
      <td data-label="Actions">
        <div style="display:flex; gap:6px; flex-wrap:nowrap;">
          <button type="button" class="btn btn-secondary btn-sm" data-audit-action="cert" data-id="${escapeHtml(i.id)}">Certificate</button>
          <button type="button" class="btn btn-ocean btn-sm" data-audit-action="buyer" data-id="${escapeHtml(i.id)}">Call</button>
          <button type="button" class="btn btn-ghost btn-sm" data-audit-action="delete" data-id="${escapeHtml(i.id)}" title="Delete">✕</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderCertSelector() {
  $('cert-inspection-select').innerHTML = state.inspections.map((i) =>
    `<option value="${escapeHtml(i.id)}" ${i.id === state.activeCertId ? 'selected' : ''}>${escapeHtml(i.id)} — ${escapeHtml(i.poNumber)}</option>`
  ).join('');
}

function renderCertificateView() {
  const insp = state.inspections.find((i) => i.id === state.activeCertId) || state.inspections[0];
  if (!insp) return;
  state.activeCertId = insp.id;
  $('cert-inspection-select').value = insp.id;
  const lastHash = insp.evidence.length ? insp.evidence[insp.evidence.length - 1].chainHash : insp.genesisHash;
  const stampColor = insp.status === 'verified_pass' ? 'var(--accent)' : insp.status === 'verified_fail' ? 'var(--danger)' : 'var(--warn)';

  $('cert-sheet-content').innerHTML = `
    <div class="cert-head">
      <div>
        <span class="section-kicker" style="margin-bottom:4px;">kuchbhi — Verified Pre-Shipment Screening Certificate</span>
        <h2 style="font-size:1.55rem;">${escapeHtml(insp.id)} • ${escapeHtml(insp.poNumber)}</h2>
        <div style="font-size:0.84rem; color:var(--text-secondary);">Challenge Token <code class="mono">${escapeHtml(insp.challengeCode)}</code></div>
      </div>
      <div class="cert-stamp" style="color:${stampColor};">${escapeHtml((STATUS_META[insp.status]?.label) || insp.status)}</div>
    </div>
    <dl class="cert-meta-grid">
      <div><dt>Buyer</dt><dd>${escapeHtml(insp.buyerName)}</dd></div>
      <div><dt>Factory</dt><dd>${escapeHtml(insp.factoryName)}</dd></div>
      <div><dt>Location</dt><dd>${escapeHtml(insp.city)}</dd></div>
      <div><dt>Order Value</dt><dd class="mono">${formatUsd(insp.orderValueUsd)}</dd></div>
      <div><dt>Sampling</dt><dd>ISO 2859-1 Level II</dd></div>
      <div><dt>Lot / Sample</dt><dd class="mono">${insp.aqlPlan.lotSize} / n=${insp.aqlPlan.sampleSize}</dd></div>
      <div><dt>Feed Cuts</dt><dd class="mono">${insp.integrity.feedCuts}</dd></div>
      <div><dt>Reviewer</dt><dd>${escapeHtml(insp.humanReview?.reviewerName || 'Pending Sign-Off')}</dd></div>
    </dl>
    <div class="surface-subtle" style="padding:14px; margin-bottom:14px;">
      <strong>SHA-256 Tip Hash:</strong> <code class="mono" style="font-size:0.74rem; word-break:break-all;">${escapeHtml(lastHash)}</code>
    </div>
    <div class="notice-box notice-info">
      <strong>Scope Disclosure:</strong> Covers visual workmanship, label accuracy, and operator-assisted checks. Does not replace ISO/IEC 17020 PVoC or destructive lab certification.
    </div>
  `;
}

// ---------------- Event Listeners ----------------

function installDialogFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const out = (e, d) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  document.querySelectorAll('dialog[closedby="any"]').forEach((d) => {
    let down = false;
    d.addEventListener('pointerdown', (e) => { down = out(e, d); });
    d.addEventListener('pointerup', (e) => { if (down && out(e, d)) d.close(); });
  });
}

function wireEvents() {
  installDialogFallback();

  // Browser history & Back buttons
  window.addEventListener('popstate', () => {
    const r = (location.hash || '#home').replace('#', '');
    navigate(r, { pushHistory: false, forceDirection: 'backward' });
  });
  document.querySelectorAll('[data-back]').forEach((btn) => btn.addEventListener('click', goBack));
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = a.getAttribute('href').replace('#', '');
      if (ROUTE_ORDER.includes(target)) {
        e.preventDefault();
        navigate(target);
      }
    });
  });

  // Share Link
  $('btn-copy-share-link')?.addEventListener('click', async () => {
    const url = window.location.href.split('#')[0];
    try { await navigator.clipboard.writeText(url); showToast('Website link copied — share with anyone!', 'success'); }
    catch { prompt('Copy share link:', url); }
  });

  // Copy contact buttons
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(btn.dataset.copy); showToast(`Copied ${btn.dataset.copy}`, 'success'); }
      catch { prompt('Copy:', btn.dataset.copy); }
    });
  });

  // Premium Modal
  document.querySelectorAll('[data-open-premium]').forEach((b) => b.addEventListener('click', () => openPremiumModal()));
  $('header-plan-chip').addEventListener('click', () => openPremiumModal());
  $('btn-close-premium').addEventListener('click', () => $('premium-dialog').close());
  $('btn-unlock-pro-demo').addEventListener('click', () => {
    state.plan.tier = 'pro';
    savePlan();
    $('premium-dialog').close();
    showToast('kuchbhi Pro unlocked (Demo) — Unlimited photo sharing active!', 'success');
  });
  $('btn-unlock-biz-demo').addEventListener('click', () => {
    state.plan.tier = 'business';
    savePlan();
    $('premium-dialog').close();
    showToast('kuchbhi Business unlocked (Demo) — All features active!', 'success');
  });

  // AQL & Economics
  ['calc-lot', 'calc-upc', 'calc-major', 'calc-minor'].forEach((id) => {
    $(id).addEventListener('input', updateLandingAql);
    $(id).addEventListener('change', updateLandingAql);
  });
  ['econ-country', 'econ-tier', 'econ-duration', 'econ-translation', 'econ-retry', 'econ-escalation', 'econ-lowbw'].forEach((id) => {
    $(id).addEventListener('input', updateEconomics);
    $(id).addEventListener('change', updateEconomics);
  });

  // Video Call & AI Co-Pilot
  $('btn-start-call').addEventListener('click', startVideoCall);
  $('btn-end-call').addEventListener('click', endVideoCall);
  $('btn-toggle-mic').addEventListener('click', toggleMic);
  $('btn-toggle-cam').addEventListener('click', toggleCam);
  $('buyer-lang-select').addEventListener('change', updateCopilotStep);
  $('btn-ai-next-step').addEventListener('click', () => { state.aiStepIdx++; updateCopilotStep(); });
  $('btn-ai-speak').addEventListener('click', speakCopilot);

  // Unlimited Messaging & AI Photo Scanner
  $('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('chat-text-input');
    sendTextMessage(inp.value);
    inp.value = '';
  });
  $('btn-attach-photo').addEventListener('click', () => $('chat-photo-input').click());
  $('chat-photo-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleSharedPhoto({ file });
    e.target.value = '';
  });
  $('btn-test-real-photo').addEventListener('click', () => {
    handleSharedPhoto({ dataUrl: './assets/defect-sample.jpg', hintLabel: 'sample-factory-care-label.jpg' });
  });
  $('btn-test-ai-photo').addEventListener('click', () => {
    handleSharedPhoto({ dataUrl: './assets/ai-sample-test.jpg', hintLabel: 'midjourney-product-render-1024x1024.jpg' });
  });

  // Audits & Certificate
  $('audits-search').addEventListener('input', renderAuditsView);
  $('audits-filter').addEventListener('change', renderAuditsView);
  $('audits-tbody').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-audit-action]');
    if (!btn) return;
    const { auditAction, id } = btn.dataset;
    if (auditAction === 'cert') { state.activeCertId = id; navigate('certificate'); }
    else if (auditAction === 'buyer') { navigate('buyer'); }
    else if (auditAction === 'delete') {
      if (!confirm(`Delete ${id}?`)) return;
      await api(`/api/inspections/${id}`, { method: 'DELETE' });
      await loadAllData();
      showToast(`Deleted ${id}`);
    }
  });
  $('btn-reset-demo').addEventListener('click', async () => {
    if (!confirm('Reset demo shipments back to original 4 samples?')) return;
    await resetLocalDemoData();
    await loadAllData();
    showToast('Sample shipments reset.', 'success');
  });
  $('btn-open-new-audit').addEventListener('click', () => $('new-audit-dialog').showModal());
  $('btn-close-new-dialog').addEventListener('click', () => $('new-audit-dialog').close());
  $('btn-cancel-new-dialog').addEventListener('click', () => $('new-audit-dialog').close());
  $('na-category').addEventListener('change', () => {
    const blocked = $('na-category').value === 'regulated_chemical_lab';
    $('na-scope-warning').hidden = !blocked;
    $('na-scope-warning').textContent = 'Out of visual AI scope — record will escalate for ISO/IEC 17020 Type A referral.';
  });
  $('na-order-value').addEventListener('input', () => {
    const over = Number($('na-order-value').value) > 30000;
    $('na-value-warning').hidden = !over;
    $('na-value-warning').textContent = 'Orders above $30,000 auto-trigger mandatory Human QC sign-off.';
  });
  $('new-audit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { inspection } = await api('/api/inspections', {
      method: 'POST',
      body: JSON.stringify({
        buyerName: $('na-buyer').value.trim(),
        poNumber: $('na-po').value.trim(),
        factoryName: $('na-factory').value.trim(),
        city: $('na-city').value.trim(),
        country: $('na-country').value,
        category: $('na-category').value,
        orderValueUsd: Number($('na-order-value').value),
        lotSize: Number($('na-lot-size').value),
        unitsPerCarton: Number($('na-upc').value),
        majorAql: $('na-major-aql').value
      })
    });
    $('new-audit-dialog').close();
    state.activeCertId = inspection.id;
    await loadAllData();
    navigate('certificate');
    showToast(`Created ${inspection.id}!`, 'success');
  });

  $('cert-inspection-select').addEventListener('change', (e) => {
    state.activeCertId = e.target.value;
    $('cert-verify-banner').hidden = true;
    renderCertificateView();
  });
  $('btn-verify-chain').addEventListener('click', async () => {
    const res = await api(`/api/inspections/${state.activeCertId}/verify-chain`, { method: 'POST' });
    const b = $('cert-verify-banner');
    b.hidden = false;
    b.className = `notice-box ${res.verified ? 'notice-pass' : 'notice-danger'} no-print`;
    b.innerHTML = res.verified
      ? `<strong>SHA-256 Chain Verified:</strong> ${res.totalRecords} record(s) intact, 0 tampering detected.`
      : `<strong>Tamper Detected:</strong> ${res.issues.length} issue(s) found.`;
  });
  $('btn-print-cert').addEventListener('click', () => window.print());
  $('btn-export-json').addEventListener('click', () => {
    const insp = state.inspections.find((i) => i.id === state.activeCertId);
    if (!insp) return;
    const blob = new Blob([JSON.stringify(insp, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${insp.id}-kuchbhi-cert.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // Contact Inquiry Form
  $('contact-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const refId = `KB-${Math.floor(100000 + Math.random() * 899999)}`;
    const inquiry = {
      refId,
      name: $('cf-name').value.trim(),
      email: $('cf-email').value.trim(),
      topic: $('cf-topic').value,
      message: $('cf-msg').value.trim(),
      createdAt: new Date().toISOString()
    };
    try {
      const existing = JSON.parse(localStorage.getItem(INQUIRY_KEY) || '[]');
      existing.unshift(inquiry);
      localStorage.setItem(INQUIRY_KEY, JSON.stringify(existing.slice(0, 20)));
    } catch { /* ignore */ }
    $('contact-form').reset();
    const rec = $('contact-receipt');
    rec.hidden = false;
    rec.innerHTML = `<strong>Inquiry saved!</strong> Reference ID: <code class="mono">${refId}</code>. (Demo note: connect an email/backend endpoint for real inbox delivery.)`;
    showToast(`Message sent — Ref ${refId}`, 'success');
  });
}

// ---------------- Boot ----------------

(async function init() {
  runSplashScreen();
  loadPlan();
  loadChat();
  wireEvents();
  await loadAllData();
  await updateLandingAql();
  await updateEconomics();
  updatePlanUI();
  renderChatMessages();

  const initialRoute = (location.hash || '#home').replace('#', '');
  const validInitial = ROUTE_ORDER.includes(initialRoute) ? initialRoute : 'home';
  state.activeRoute = validInitial;
  state.routeHistory = [validInitial];
  applyRouteDOM(validInitial);
})();
