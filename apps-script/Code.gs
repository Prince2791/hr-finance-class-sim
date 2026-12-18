/**
 * HR Finance Lab: response collector.
 * Paste this whole file into Extensions > Apps Script of a new Google Sheet, set INSTRUCTOR_KEY,
 * then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * Each submission becomes one row; tabs are created automatically: part1, part2, part3, sim, followup.
 */
const INSTRUCTOR_KEY = 'change-me-before-class';   // the dashboard asks for this
const ALLOWED_SHEETS = ['part1', 'part2', 'part3', 'sim', 'followup'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p = JSON.parse(e.postData.contents);
    if (ALLOWED_SHEETS.indexOf(p.sheet) < 0) return json({ error: 'unknown sheet' });
    // Ignore exact re-sends of the same submission (the page retries when offline).
    const cache = CacheService.getScriptCache();
    if (p.submissionId && cache.get('sub_' + p.submissionId)) return json({ ok: true, duplicate: true });
    const sh = sheet_(p.sheet);
    const record = Object.assign({ serverTime: new Date() }, p);
    delete record.sheet;
    if (p.sheet === 'followup') {           // keep emails apart from answers: no code, no session link
      appendRow_(sh, { serverTime: record.serverTime, email: record.email });
    } else {
      appendRow_(sh, record);
    }
    if (p.submissionId) cache.put('sub_' + p.submissionId, '1', 21600);
    return json({ ok: true });
  } catch (err) {
    return json({ error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const q = e.parameter || {};
  if (q.action === 'assign') {
    // Sequential participant numbers; the page maps each number to balanced conditions.
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const props = PropertiesService.getScriptProperties();
      const k = 'counter_' + (q.session || 'default');
      const n = Number(props.getProperty(k) || 0) + 1;
      props.setProperty(k, String(n));
      return json({ n: n });
    } finally { lock.releaseLock(); }
  }
  if (q.action === 'data') {
    if (q.key !== INSTRUCTOR_KEY) return json({ error: 'Wrong instructor key' });
    const out = {};
    ['part1', 'part2', 'part3', 'sim'].forEach(function (name) {
      out[name] = rows_(name).filter(function (r) { return !q.session || r.session === q.session; });
    });
    return json(out);
  }
  return json({ ok: true, service: 'HR Finance Lab collector' });
}

/** Run once from the editor if you want to reset the participant counter for a session. */
function resetCounter() {
  PropertiesService.getScriptProperties().deleteProperty('counter_IIMV-CHRO-2026-12-20');
}

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function appendRow_(sh, record) {
  const lastCol = sh.getLastColumn();
  let headers = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0] : [];
  const missing = Object.keys(record).filter(function (k) { return headers.indexOf(k) < 0; });
  if (missing.length) {
    sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
    headers = headers.concat(missing);
    sh.setFrozenRows(1);
  }
  const row = headers.map(function (h) {
    const v = record[h];
    if (v === undefined || v === null) return '';
    if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;   // stop formula injection from free text
    return v;
  });
  sh.appendRow(row);
}

function rows_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getDataRange().getValues();
  const headers = values.shift();
  return values.map(function (r) {
    const o = {};
    headers.forEach(function (h, i) { o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i]; });
    return o;
  });
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
