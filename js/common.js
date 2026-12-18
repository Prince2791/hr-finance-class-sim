/* Shared helpers: API calls, assignment to conditions, formatting. */
(function () {
  'use strict';
  const cfg = window.APP_CONFIG || {};
  // Allow ?api=<url> to override config.js (handy for testing).
  const qs = new URLSearchParams(location.search);
  const API = qs.get('api') || localStorage.getItem('apiOverride') || cfg.API_URL || '';
  if (qs.get('api')) localStorage.setItem('apiOverride', qs.get('api'));
  const SESSION = cfg.SESSION || 'session';

  // Balanced condition sequences (blocks of 4), generated once with a fixed seed.
  // Participant n (1-based) gets position n-1.
  const EXP1 = 'EIIEEIIEIEIEEIEIEIIEIIEEIEIEIEEIIEIEEIIEIEIEEIEIEIIEEIEIIEEIEEIIIEEIIEIEIEIEEIEI';
  const EXP2 = 'ANANANNANNAAANANNNAAANNANAANNANANNAANAANNAANAANNNNAAANANNAANAANNANANNNAAANNAANNA';
  const TRUE_COST = [65,70,75,40,45,50,65,55,60,45,60,50,40,55,70,75,50,55,40,60,70,40,45,65,65,50,55,75,60,75,70,45,50,55,40,70,60,60,45,45,40,75,55,75,65,50,65,70,60,40,45,40,50,75,65,55,45,60,70,70,75,55,50,65,40,60,65,70,40,65,75,50,55,55,50,60,45,75,45,70];

  function conditionsFor(n) {
    const i = (Math.max(1, n) - 1) % EXP1.length;
    return { exp1: EXP1[i], exp2: EXP2[i], trueCost: TRUE_COST[i] };
  }

  // Outbox: every submission is kept locally until the server accepts it.
  const OUTBOX = 'outbox_' + SESSION;
  function outbox() { try { return JSON.parse(localStorage.getItem(OUTBOX) || '[]'); } catch (e) { return []; } }
  function saveOutbox(list) { localStorage.setItem(OUTBOX, JSON.stringify(list)); }

  async function post(payload) {
    // Apps Script web apps accept a text/plain POST without a CORS preflight.
    await fetch(API, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload) });
  }

  async function send(sheet, record) {
    const payload = Object.assign({ sheet, session: SESSION, clientTime: new Date().toISOString(),
      submissionId: Math.random().toString(36).slice(2) + Date.now().toString(36) }, record);
    if (!API) { console.info('[demo mode] not saved', payload); return { ok: true, demo: true }; }
    const list = outbox(); list.push(payload); saveOutbox(list);
    return flush();
  }

  // Flushes run one after another so the same answer set is never sent twice by overlapping calls.
  let chain = Promise.resolve();
  function flush() {
    chain = chain.then(flushOnce, flushOnce);
    return chain;
  }
  async function flushOnce() {
    if (!API) return { ok: true, demo: true };
    const list = outbox();
    const sent = new Set();
    for (const p of list) {
      try { await post(p); sent.add(p.submissionId); } catch (e) { /* keep for retry */ }
    }
    // Re-read: new items may have been queued while sending.
    const remaining = outbox().filter(p => !sent.has(p.submissionId));
    saveOutbox(remaining);
    return { ok: remaining.length === 0, pending: remaining.length };
  }

  async function get(params) {
    if (!API) throw new Error('No API URL configured (demo mode).');
    const url = API + (API.includes('?') ? '&' : '?') + new URLSearchParams(params).toString();
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error('Server answered ' + res.status);
    return res.json();
  }

  async function assignNumber() {
    try {
      const r = await get({ action: 'assign', session: SESSION });
      if (r && r.n) return { n: r.n, source: 'server' };
    } catch (e) { console.warn('assign failed, using random', e); }
    return { n: 1 + Math.floor(Math.random() * 80), source: 'random' };
  }

  const fmt = {
    cr: x => (x < 0 ? '−' : '') + '₹' + Math.abs(x).toLocaleString('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' cr',
    num: (x, d = 1) => Number(x).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d }),
    pct: (x, d = 1) => (x * 100).toFixed(d) + '%',
    int: x => Math.round(x).toLocaleString('en-IN')
  };

  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v !== null && v !== undefined) e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
    return e;
  }

  window.App = { API, SESSION, conditionsFor, send, flush, get, assignNumber, fmt, el, outbox };
  window.addEventListener('online', flush);
})();
