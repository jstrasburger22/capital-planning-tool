/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Ticker Review — approve AI-estimated scores into the firm file
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// TICKER REVIEW — approve AI-estimated scores into the firm's verified list
//
// How it works
//  • Every time a holding is scored by the AI (not in the verified table), it is
//    logged here in this browser.
//  • Advisor Tools → Ticker Review lists those tickers. Approve (optionally adjusting
//    the score) or dismiss each one. Approved scores apply immediately in this browser.
//  • "Download ticker-scores.json" produces the firm file. Upload it to GitHub
//    (replacing the old one) and every advisor gets the scores on the next deploy.
// ══════════════════════════════════════════════════════════════════════
const AI_LOG_KEY = 'cpwm_ai_tickers_v1';
let _aiTickerLog = (() => { try { return JSON.parse(localStorage.getItem(AI_LOG_KEY)) || {}; } catch (e) { return {}; } })();
let _aiLogSaveTimer = null;

function _trEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
function _trSaveLog() {
  clearTimeout(_aiLogSaveTimer);
  _aiLogSaveTimer = setTimeout(() => { try { localStorage.setItem(AI_LOG_KEY, JSON.stringify(_aiTickerLog)); } catch (e) {} }, 250);
}

// Called by the scoring engine whenever a ticker's score is an AI estimate
function logAITicker(h) {
  const t = (h.ticker || '').toUpperCase().trim();
  if (!/^[A-Z]{1,5}(\.[A-Z])?$/.test(t) || t === 'CASH' || TICKER_SCORES[t] !== undefined) return;
  const s = Math.round(parseFloat(h.risk_score));
  if (isNaN(s)) return;
  const now = Date.now();
  const e = _aiTickerLog[t] || { first: now, count: 0 };
  if (!e.last || now - e.last > 60000) e.count = (e.count || 0) + 1;   // one "sighting" per minute
  e.score = s;
  e.name = h.name || e.name || '';
  e.type = h.type || e.type || '';
  e.last = now;
  _aiTickerLog[t] = e;
  _trSaveLog();
  _trUpdateMenuBadge();
}

function _trPending() {
  return Object.entries(_aiTickerLog)
    .filter(([t, e]) => !e.dismissed && TICKER_SCORES[t] === undefined)
    .sort((a, b) => (b[1].last || 0) - (a[1].last || 0));
}
function _trUpdateMenuBadge() {
  const el = document.getElementById('tr-menu-badge');
  if (!el) return;
  const n = _trPending().length + Object.keys(_localApprovals || {}).length;
  el.textContent = n ? String(n) : '';
  el.style.display = n ? '' : 'none';
}

// Re-score any on-screen holdings for this ticker (respecting manual edits)
function _trRefreshTicker(t) {
  if (typeof _sessionScoreCache !== 'undefined') delete _sessionScoreCache[t];
  let changed = false;
  (typeof _portfolioAccounts !== 'undefined' ? _portfolioAccounts : []).forEach(a => (a.holdings || []).forEach(h => {
    if ((h.ticker || '').toUpperCase() === t && !h._manualOverride) { applyResolvedScore(h); changed = true; }
  }));
  if (changed && typeof rerenderAccounts === 'function') { rerenderAccounts(); recalcPortfolio(); }
}

function approveTicker(t, scoreInputId) {
  const inp = document.getElementById(scoreInputId);
  const s = parseInt(inp && inp.value, 10);
  if (isNaN(s) || s < 1 || s > 99) { alert('Enter a risk score between 1 and 99.'); return; }
  const e = _aiTickerLog[t] || {};
  _localApprovals[t] = { score: s, name: e.name || '', type: e.type || '', approved: new Date().toISOString().slice(0, 10), ai_score: e.score };
  _saveLocalApprovals();
  TICKER_SCORES[t] = s;
  delete _aiTickerLog[t];
  _trSaveLog();
  _trRefreshTicker(t);
  renderTickerReview('✓ ' + t + ' approved at ' + s + ' — download the firm file to share it.');
}

function addTickerManually() {
  const t = (document.getElementById('tr-add-ticker').value || '').toUpperCase().replace(/[^A-Z0-9.]/g, '');
  const s = parseInt(document.getElementById('tr-add-score').value, 10);
  const nm = (document.getElementById('tr-add-name').value || '').trim();
  if (!t) { alert('Enter a ticker.'); return; }
  if (isNaN(s) || s < 1 || s > 99) { alert('Enter a risk score between 1 and 99.'); return; }
  const had = TICKER_SCORES[t];
  if (had !== undefined && !confirm(t + ' is already scored ' + had + '. Replace it with ' + s + '?')) return;
  _localApprovals[t] = { score: s, name: nm, type: '', approved: new Date().toISOString().slice(0, 10), replaced: had };
  _saveLocalApprovals();
  TICKER_SCORES[t] = s;
  delete _aiTickerLog[t];
  _trSaveLog();
  _trRefreshTicker(t);
  renderTickerReview('✓ ' + t + ' set to ' + s + '.');
}

function dismissTicker(t) {
  if (_aiTickerLog[t]) { _aiTickerLog[t].dismissed = true; _trSaveLog(); }
  renderTickerReview();
}

function undoApproval(t) {
  const a = _localApprovals[t];
  delete _localApprovals[t];
  _saveLocalApprovals();
  if (_approvedTickers[t] !== undefined) TICKER_SCORES[t] = _tickerEntryScore(_approvedTickers[t]);
  else if (a && a.replaced !== undefined) TICKER_SCORES[t] = a.replaced;
  else delete TICKER_SCORES[t];
  if (a && a.ai_score !== undefined) _aiTickerLog[t] = { score: a.ai_score, name: a.name, type: a.type, first: Date.now(), last: Date.now(), count: 1 };
  _trSaveLog();
  _trRefreshTicker(t);
  renderTickerReview();
}

function downloadTickerFile() {
  const merged = Object.assign({}, _approvedTickers, _localApprovals);
  const out = {
    file: 'ticker-scores.json',
    updated: new Date().toISOString().slice(0, 10),
    note: 'Firm-approved risk scores. Maintained from Advisor Tools → Ticker Review. These override the built-in table.',
    tickers: Object.fromEntries(Object.keys(merged).sort().map(k => [k, merged[k]]))
  };
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ticker-scores.json';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  renderTickerReview('⬇ Downloaded ticker-scores.json with ' + Object.keys(merged).length + ' approved tickers. Upload it to GitHub, replacing the existing file.');
}

function openTickerReview() {
  renderTickerReview();
  document.getElementById('tr-modal').classList.add('open');
}
function closeTickerReview() { document.getElementById('tr-modal').classList.remove('open'); }

function renderTickerReview(notice) {
  const body = document.getElementById('tr-body');
  if (!body) return;
  const pending = _trPending();
  const local = Object.entries(_localApprovals).sort((a, b) => a[0].localeCompare(b[0]));
  const firm = Object.entries(_approvedTickers).sort((a, b) => a[0].localeCompare(b[0]));
  const when = ms => ms ? new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';

  const pendRows = pending.map(([t, e], i) => `
    <div class="tr-row">
      <span class="ticker-badge">${_trEsc(t)}</span>
      <div class="tr-meta"><div class="tr-name">${_trEsc(e.name || '—')}</div>
        <div class="tr-sub2">${_trEsc(e.type || '')}${e.type ? ' · ' : ''}seen ${e.count || 1}× · last ${when(e.last)}</div></div>
      <div class="tr-ai">Est. <strong style="color:${riskColor(e.score)}">${e.score}</strong></div>
      <input class="tr-score" id="tr-s-${i}" type="number" min="1" max="99" value="${e.score}" title="Score to approve">
      <button class="cp-btn primary" onclick="approveTicker('${_trEsc(t)}','tr-s-${i}')">Approve</button>
      <button class="cp-btn ghost" onclick="dismissTicker('${_trEsc(t)}')" title="Hide without approving">Dismiss</button>
    </div>`).join('');

  const localRows = local.map(([t, v]) => `
    <div class="tr-row">
      <span class="ticker-badge">${_trEsc(t)}</span>
      <div class="tr-meta"><div class="tr-name">${_trEsc(v.name || '—')}</div><div class="tr-sub2">approved ${_trEsc(v.approved || '')}${v.ai_score !== undefined && v.ai_score !== v.score ? ' · estimate was ' + v.ai_score : ''}</div></div>
      <div class="tr-ai"><strong style="color:${riskColor(v.score)}">${v.score}</strong></div>
      <button class="cp-btn ghost" onclick="undoApproval('${_trEsc(t)}')">Undo</button>
    </div>`).join('');

  const firmRows = firm.map(([t, v]) => `<div class="tr-firm-row"><span class="ticker-badge">${_trEsc(t)}</span><span style="flex:1">${_trEsc((v && v.name) || '')}</span><strong>${_tickerEntryScore(v)}</strong></div>`).join('');

  body.innerHTML = `
    ${notice ? `<div class="tr-notice">${_trEsc(notice)}</div>` : ''}
    <div class="tr-section">
      <div class="tr-h">Estimated scores waiting for review <span class="tr-count">${pending.length}</span></div>
      ${pendRows || '<div class="tr-empty">Nothing waiting. Tickers that needed an estimated score will appear here as you analyze portfolios.</div>'}
    </div>
    <div class="tr-section">
      <div class="tr-h">Approved in this browser — not yet in the firm file <span class="tr-count">${local.length}</span></div>
      ${localRows || '<div class="tr-empty">None yet.</div>'}
      ${local.length ? `<div class="tr-download">
          <button class="cp-btn primary" onclick="downloadTickerFile()">⬇ Download ticker-scores.json</button>
          <span>Then upload it to GitHub, replacing the existing <code>ticker-scores.json</code>. Every advisor gets these scores on the next deploy.</span>
        </div>` : ''}
    </div>
    <div class="tr-section">
      <div class="tr-h">Add or change a ticker</div>
      <div class="tr-row" style="border:none">
        <input id="tr-add-ticker" class="tr-score" style="width:84px" placeholder="Ticker">
        <input id="tr-add-name" class="tr-score" style="flex:1;width:auto;text-align:left" placeholder="Name (optional)">
        <input id="tr-add-score" class="tr-score" type="number" min="1" max="99" placeholder="Score">
        <button class="cp-btn primary" onclick="addTickerManually()">Save</button>
      </div>
    </div>
    <details class="tr-section"><summary class="tr-h" style="cursor:pointer">In the firm file (ticker-scores.json) <span class="tr-count">${firm.length}</span></summary>
      ${firmRows || '<div class="tr-empty">The firm file is empty or not deployed yet.</div>'}
    </details>
    <div style="display:flex;justify-content:flex-end;margin-top:6px"><button class="cp-btn ghost" onclick="closeTickerReview()">Close</button></div>`;
  _trUpdateMenuBadge();
}

if (typeof _tickerDataReady !== 'undefined') _tickerDataReady.then(_trUpdateMenuBadge);
