/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Client profiles — save / load a household in this browser
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// CLIENT PROFILES — save / load a household's work in this browser
// (ported from the multi-file branch, wired into the live Risk Alignment card)
//
// Saves: analyzed portfolio (incl. score edits, cash/debit balances, account
// overrides), the client's risk tolerance (questionnaire or manual), the
// questionnaire flags, and the stress-test distribution amount.
// Storage: this browser's localStorage only. Use Export backup to move or keep a copy.
// Next step: move to shared, secure storage behind a firm login.
// ══════════════════════════════════════════════════════════════════════
const CP_STORE_KEY = 'cpwm_clients_v1';
let _cpActiveId = null;
let _clientTolerance = null;

function _cpEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
function _cpToday() {
  return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// Called by the questionnaire when results are shown
function cpCaptureTolerance(s1, s2) {
  const hasS2 = (s2 !== null && s2 !== undefined);
  _clientTolerance = {
    s1: s1,
    s2: hasS2 ? s2 : null,
    household: hasS2 ? Math.round((s1 + s2) / 2) : s1,
    coupleMode: hasS2,
    p1Name: (typeof p1Name !== 'undefined' && p1Name) ? p1Name : 'Client',
    p2Name: (typeof p2Name !== 'undefined' && p2Name) ? p2Name : 'Co-Client',
    date: _cpToday(),
    source: 'questionnaire',
    flags: (typeof _quizFlags !== 'undefined' && _quizFlags) ? _quizFlags.slice() : []
  };
  _cpSyncToleranceToAnalyzer();
  cpAutoSaveTolerance();
}

// Called by the Risk Alignment card when the advisor types a tolerance
function cpNoteManualTolerance(v) {
  const n = parseInt(v, 10);
  if (isNaN(n) || n < 1) return;
  if (_clientTolerance && _clientTolerance.household === n) return;   // unchanged (e.g. pre-filled from the questionnaire)
  _clientTolerance = { s1: n, s2: null, household: n, coupleMode: false, date: _cpToday(), source: 'manual' };
  cpAutoSaveTolerance();
}

// Push the stored tolerance into the analyzer's Risk Alignment card
function _cpSyncToleranceToAnalyzer() {
  const t = _clientTolerance;
  if (!t) {
    window._lastQuizResult = null;
    if (typeof _stToleranceScore !== 'undefined') _stToleranceScore = '';
  } else {
    if (typeof _stToleranceScore !== 'undefined') _stToleranceScore = String(t.household);
    window._lastQuizResult = t.source === 'questionnaire'
      ? { score: t.household, who: t.coupleMode ? `${t.p1Name} ${t.s1} · ${t.p2Name} ${t.s2} · average` : '', date: t.date }
      : null;
  }
  const azRA = document.getElementById('az-risk-align');
  if (azRA && document.getElementById('az-score') && typeof buildRiskAlignmentSection === 'function') {
    azRA.innerHTML = buildRiskAlignmentSection();
    if (typeof updateRiskAlignment === 'function') updateRiskAlignment();
  }
}

function cpReadStore() {
  try { return JSON.parse(localStorage.getItem(CP_STORE_KEY)) || { clients: {} }; }
  catch (e) { return { clients: {} }; }
}
function cpWriteStore(store) {
  try { localStorage.setItem(CP_STORE_KEY, JSON.stringify(store)); return true; }
  catch (e) { alert('Could not save — browser storage is unavailable or full.'); return false; }
}

function cpGatherState() {
  let portfolio = null;
  if (typeof _portfolioAccounts !== 'undefined' && _portfolioAccounts && _portfolioAccounts.length) {
    const titleEl = document.getElementById('az-portfolio-title');
    const name = titleEl ? titleEl.textContent.replace('✎', '').trim() : 'Client Portfolio';
    portfolio = { portfolio_name: name, accounts: JSON.parse(JSON.stringify(_portfolioAccounts)) };
  }
  return {
    portfolio: portfolio,
    tolerance: _clientTolerance,
    summary: portfolio ? summarizePortfolio(portfolio.accounts) : null,
    dist: {
      amt:  (typeof _stDistAmount !== 'undefined') ? _stDistAmount : '',
      freq: (typeof _stDistFreq   !== 'undefined') ? _stDistFreq   : 'monthly'
    }
  };
}

function cpSaveFromModal() {
  const input = document.getElementById('cp-name-input');
  const name = input ? input.value.trim() : '';
  if (!name) { alert('Give this client profile a name first.'); return; }
  const store = cpReadStore();
  let id = _cpActiveId;
  if (!id || !store.clients[id]) { id = 'c' + Date.now(); _cpActiveId = id; }
  // Keep the previous snapshot in history when saving on a different day
  const prev = store.clients[id];
  let history = (prev && prev.history) || [];
  let kept = false;
  if (prev && prev.data && prev.data.portfolio && new Date(prev.updated).toDateString() !== new Date().toDateString()) {
    history = [{ date: prev.updated, data: prev.data }].concat(history).slice(0, CP_HISTORY_MAX);
    kept = true;
  }
  store.clients[id] = { id: id, name: name, updated: Date.now(), data: cpGatherState(), history: history };
  if (cpWriteStore(store)) {
    _cpSetBaselines(store.clients[id]);
    cpUpdateBar();
    cpRenderModal('✓ Saved ' + name + (kept ? ' — the previous review was kept in its history' : ''));
    const rv = document.getElementById('az-review'); if (rv) rv.innerHTML = buildReviewHTML();
  }
}

function cpAutoSaveTolerance() {
  if (!_cpActiveId) return;
  const store = cpReadStore();
  const c = store.clients[_cpActiveId];
  if (!c) return;
  c.data = c.data || {};
  c.data.tolerance = _clientTolerance;
  c.updated = Date.now();
  cpWriteStore(store);
  cpUpdateBar();
}

function cpLoadClient(id) {
  const store = cpReadStore();
  const c = store.clients[id];
  if (!c) return;
  _cpActiveId = id;
  _cpSetBaselines(c);
  const d = c.data || {};
  _clientTolerance = d.tolerance || null;
  if (typeof _stDistAmount !== 'undefined') _stDistAmount = (d.dist && d.dist.amt) || '';
  if (typeof _stDistFreq   !== 'undefined') _stDistFreq   = (d.dist && d.dist.freq) || 'monthly';

  if (d.portfolio && d.portfolio.accounts && d.portfolio.accounts.length) {
    if (typeof showView === 'function') showView('analyzer');
    if (typeof switchMode === 'function') { try { switchMode('portfolio'); } catch (e) {} }
    const saved = JSON.parse(JSON.stringify(d.portfolio));
    if (typeof renderPortfolio === 'function') {
      renderPortfolio(saved);
      (saved.accounts || []).forEach((a, i) => {
        if (_portfolioAccounts[i] && a.cash_added) {
          _portfolioAccounts[i].cash_added = a.cash_added;
          const inp = document.getElementById('acct-' + i + '-cash-input');
          if (inp) inp.value = a.cash_added;
        }
      });
      if (typeof recalcPortfolio === 'function') recalcPortfolio();
    }
  } else if (typeof resetAnalyzer === 'function' && typeof _portfolioAccounts !== 'undefined' && _portfolioAccounts.length) {
    resetAnalyzer();   // don't leave the previous client's portfolio on screen
  }
  _cpSyncToleranceToAnalyzer();
  cpUpdateBar();
  cpCloseModal();
}

function cpDeleteClient(id) {
  const store = cpReadStore();
  const c = store.clients[id];
  if (!c) return;
  if (!confirm('Delete "' + c.name + '"? This cannot be undone.')) return;
  delete store.clients[id];
  if (_cpActiveId === id) { _cpActiveId = null; _cpSetBaselines(null); }
  cpWriteStore(store);
  cpUpdateBar();
  cpRenderModal();
}

function cpNewClient() {
  _cpActiveId = null;
  _cpSetBaselines(null);
  cpUpdateBar();
  cpRenderModal();
  const input = document.getElementById('cp-name-input');
  if (input) { input.value = ''; input.focus(); }
}

function cpExportAll() {
  const store = cpReadStore();
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'capital-planning-clients-backup.json';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function cpImportFile(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const incoming = JSON.parse(reader.result);
      if (!incoming || typeof incoming.clients !== 'object') throw new Error('bad shape');
      const store = cpReadStore();
      let n = 0;
      for (const id in incoming.clients) { store.clients[id] = incoming.clients[id]; n++; }
      cpWriteStore(store);
      cpRenderModal('✓ Imported ' + n + ' client' + (n === 1 ? '' : 's'));
    } catch (e) { alert('That file doesn\'t look like a Capital Planning client backup.'); }
  };
  reader.readAsText(file);
  ev.target.value = '';
}

function cpUpdateBar() {
  const bar = document.getElementById('cp-client-bar');
  const nameEl = document.getElementById('cp-client-bar-name');
  if (!bar || !nameEl) return;
  const store = cpReadStore();
  const c = _cpActiveId ? store.clients[_cpActiveId] : null;
  if (c) { bar.classList.add('active'); nameEl.textContent = c.name; }
  else   { bar.classList.remove('active'); nameEl.textContent = 'Client profiles'; }
}

function cpOpenModal()  { cpRenderModal(); const m = document.getElementById('cp-client-modal'); if (m) m.classList.add('open'); }
function cpCloseModal() { const m = document.getElementById('cp-client-modal'); if (m) m.classList.remove('open'); }

function cpRenderModal(notice) {
  const body = document.getElementById('cp-cm-body');
  if (!body) return;
  const store = cpReadStore();
  const active = _cpActiveId ? store.clients[_cpActiveId] : null;
  const list = Object.values(store.clients).sort((a, b) => (b.updated || 0) - (a.updated || 0));

  const rows = list.map(c => {
    const d = c.data || {};
    const bits = [];
    if (d.portfolio) bits.push('portfolio ✓');
    if (d.tolerance) bits.push('tolerance ' + d.tolerance.household + (d.tolerance.source === 'manual' ? ' (manual)' : ''));
    if (d.dist && d.dist.amt) bits.push('distributions ✓');
    if (c.history && c.history.length) bits.push(c.history.length + ' past review' + (c.history.length === 1 ? '' : 's'));
    const when = c.updated ? new Date(c.updated).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
    return `<div class="cp-client-item">
      <div class="cp-ci-meta">
        <div class="cp-ci-name">${_cpEsc(c.name)}${c.id === _cpActiveId ? ' <span style="font-size:.6rem;color:#22a06b">● active</span>' : ''}</div>
        <div class="cp-ci-sub">Updated ${when}${bits.length ? ' · ' + bits.join(' · ') : ' · empty'}</div>
      </div>
      <button class="cp-btn primary" onclick="cpLoadClient('${_cpEsc(c.id)}')">Load</button>
      <button class="cp-btn danger" onclick="cpDeleteClient('${_cpEsc(c.id)}')" title="Delete">✕</button>
    </div>`;
  }).join('');

  body.innerHTML = `
    ${notice ? `<div style="background:#e6f4ed;color:#1d7a50;font-size:.72rem;font-weight:700;border-radius:8px;padding:9px 14px;margin-bottom:12px">${_cpEsc(notice)}</div>` : ''}
    <div class="cp-cm-row">
      <input type="text" id="cp-name-input" placeholder="Client / household name (e.g. Henderson Family)" value="${active ? _cpEsc(active.name) : ''}">
      <button class="cp-btn primary" onclick="cpSaveFromModal()">💾 ${active ? 'Update' : 'Save current work'}</button>
    </div>
    <div id="cp-client-list">${rows || '<div style="font-size:.74rem;color:#6b7e96;padding:14px 4px">No saved clients yet. Analyze a portfolio or run the questionnaire, then save it here under the client&#39;s name.</div>'}</div>
    <div class="cp-cm-row" style="margin-top:14px">
      <button class="cp-btn ghost" onclick="cpNewClient()">＋ Save as new client</button>
      <button class="cp-btn ghost" onclick="cpExportAll()">⬇ Export backup</button>
      <label class="cp-btn ghost" style="display:inline-flex;align-items:center;cursor:pointer">⬆ Import<input type="file" accept=".json" style="display:none" onchange="cpImportFile(event)"></label>
      <button class="cp-btn ghost" style="margin-left:auto" onclick="cpCloseModal()">Close</button>
    </div>`;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cpUpdateBar);
else cpUpdateBar();


// ══════════════════════════════════════════════════════════════════════
// YEAR-OVER-YEAR REVIEW
// Load a client profile, then upload their current statement: the Analyzer shows
// what changed since the saved review (score, value, allocation, holdings).
// Each save on a new day keeps the previous snapshot in the profile's history.
// ══════════════════════════════════════════════════════════════════════
const CP_HISTORY_MAX = 6;
let _reviewBaselines = [];      // [{ label, date, data }]
let _reviewSel = -1;            // selected baseline index (-1 = auto)
let _reviewClientName = '';

// Same math as the Analyzer banner (leverage-aware, honours account overrides)
function summarizePortfolio(accounts) {
  const B = { 'Equities':0, 'Fixed Income':0, 'Cash':0, 'Alternatives':0, 'Annuities':0, 'Structured Notes':0 };
  const holdings = {};
  let wsum = 0, wt = 0, total = 0;
  (accounts || []).forEach(a => {
    const hs = a.holdings || [];
    const cash = parseFloat(a.cash_added) || 0;
    const hasMV = hs.some(h => (parseFloat(h.market_value) || 0) > 0);
    let inv = 0, ws = 0;
    hs.forEach(h => {
      const mv = hasMV ? (parseFloat(h.market_value) || 0) : (parseFloat(h.allocation_pct) || 0);
      const sc = parseFloat(h.risk_score) || 50;
      inv += mv; ws += mv * sc;
      const b = assetBucket(h);
      if (b !== 'Debit') B[b] = (B[b] || 0) + mv;
      const k = (h.ticker || '').toUpperCase().trim() || (h.name || '').toLowerCase().trim();
      if (k) { const e = holdings[k] || (holdings[k] = { ticker: h.ticker || '', name: h.name || '', mv: 0 }); e.mv += mv; }
    });
    if (cash > 0) { B['Cash'] += cash; holdings['CASH'] = holdings['CASH'] || { ticker: 'CASH', name: 'Cash', mv: 0 }; holdings['CASH'].mv += cash; }
    const net = inv + cash;
    let raw;
    if (cash >= 0)     raw = net > 0 ? (ws + cash * 5) / net : 50;
    else if (net <= 0) raw = 99;
    else               raw = (inv > 0 ? ws / inv : 50) * (inv / net);
    raw = Math.min(99, raw);
    const sc = a._manualScoreOverride !== undefined ? a._manualScoreOverride : raw;
    const w = Math.max(net, 0);
    wsum += sc * w; wt += w; total += net;
  });
  const gross = Object.values(B).reduce((x, y) => x + y, 0);
  const pct = {};
  Object.keys(B).forEach(k => { pct[k] = gross > 0 ? B[k] / gross * 100 : 0; });
  return { score: wt > 0 ? Math.min(99, Math.round(wsum / wt)) : 50, total, pct, holdings };
}

function _portfolioSignature(accounts) {
  return (accounts || []).flatMap(a => (a.holdings || []).map(h => (h.ticker || h.name || '') + ':' + Math.round(parseFloat(h.market_value) || 0)))
    .concat((accounts || []).map(a => 'cash:' + Math.round(parseFloat(a.cash_added) || 0))).sort().join('|');
}

function _cpSetBaselines(client) {
  _reviewBaselines = []; _reviewSel = -1; _reviewClientName = client ? client.name : '';
  if (!client) return;
  const fmt = ms => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  if (client.data && client.data.portfolio) _reviewBaselines.push({ label: 'Last saved review · ' + fmt(client.updated), date: client.updated, data: client.data });
  (client.history || []).forEach(hh => { if (hh.data && hh.data.portfolio) _reviewBaselines.push({ label: 'Review · ' + fmt(hh.date), date: hh.date, data: hh.data }); });
}

function cpSelectReviewBaseline(i) { _reviewSel = parseInt(i, 10); const el = document.getElementById('az-review'); if (el) el.innerHTML = buildReviewHTML(); }

function _reviewPick() {
  if (_reviewSel >= 0 && _reviewBaselines[_reviewSel]) return _reviewSel;
  const sig = _portfolioSignature(_portfolioAccounts);
  const i = _reviewBaselines.findIndex(b => _portfolioSignature(b.data.portfolio.accounts) !== sig);
  return i >= 0 ? i : 0;
}

function _reviewData() {
  if (!_cpActiveId || !_reviewBaselines.length || typeof _portfolioAccounts === 'undefined' || !_portfolioAccounts.length) return null;
  const idx = _reviewPick();
  const base = _reviewBaselines[idx];
  const baseAccts = base.data.portfolio.accounts || [];
  const same = _portfolioSignature(baseAccts) === _portfolioSignature(_portfolioAccounts);
  const then = summarizePortfolio(baseAccts), now = summarizePortfolio(_portfolioAccounts);
  const keys = new Set([...Object.keys(then.holdings), ...Object.keys(now.holdings)]);
  const added = [], removed = [], moves = [];
  keys.forEach(k => {
    const a = then.holdings[k], b = now.holdings[k];
    if (!a && b) added.push(b);
    else if (a && !b) removed.push(a);
    else if (a && b && Math.abs(b.mv - a.mv) >= 1) moves.push({ ticker: b.ticker, name: b.name, from: a.mv, to: b.mv, d: b.mv - a.mv });
  });
  added.sort((x, y) => y.mv - x.mv); removed.sort((x, y) => y.mv - x.mv);
  moves.sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
  const tolThen = base.data.tolerance ? base.data.tolerance.household : null;
  const tolNow  = (typeof _clientTolerance !== 'undefined' && _clientTolerance) ? _clientTolerance.household : null;
  return { idx, base, same, then, now, added, removed, moves: moves.slice(0, 6), tolThen, tolNow };
}

function buildReviewHTML() {
  const R = _reviewData();
  if (!R) return '';
  const $ = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const sgn = (n, unit) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toFixed(unit === 'pts' ? 1 : 0).replace(/\.0$/, '') + (unit ? ' ' + unit : '');
  const select = _reviewBaselines.length > 1
    ? `<select class="rv-select" onchange="cpSelectReviewBaseline(this.value)">${_reviewBaselines.map((b, i) => `<option value="${i}"${i === R.idx ? ' selected' : ''}>${_cpEsc(b.label)}</option>`).join('')}</select>`
    : `<span class="rv-base">${_cpEsc(R.base.label)}</span>`;
  const head = `<div class="rv-head"><div class="rv-title">📅 Year-over-Year Review <span class="rv-client">${_cpEsc(_reviewClientName)}</span></div><div class="rv-cmp">Compare with: ${select}</div></div>`;

  if (R.same) {
    return `<div class="section-card rv-card">${head}
      <div class="rv-hint">This is the portfolio saved in the profile. To see what changed, click <strong>New Analysis</strong> and upload the client's current statement — the comparison will appear here.${_reviewBaselines.length > 1 ? ' Or pick an older review above.' : ''}</div></div>`;
  }
  const dScore = R.now.score - R.then.score;
  const dVal = R.now.total - R.then.total;
  const dPct = R.then.total > 0 ? dVal / R.then.total * 100 : 0;
  const scoreCol = dScore > 0 ? '#c2410c' : dScore < 0 ? '#2563a8' : '#6b7e96';
  const allocRows = Object.keys(R.now.pct).filter(k => R.now.pct[k] > 0.05 || R.then.pct[k] > 0.05).map(k => {
    const d = R.now.pct[k] - R.then.pct[k];
    const col = Math.abs(d) < 1 ? '#6b7e96' : d > 0 ? '#1d7a50' : '#c0392b';
    return `<tr><td>${k}</td><td>${R.then.pct[k].toFixed(1)}%</td><td>${R.now.pct[k].toFixed(1)}%</td><td style="color:${col};font-weight:700">${sgn(d, 'pts')}</td></tr>`;
  }).join('');
  const chips = (arr, cls) => arr.length ? arr.slice(0, 10).map(h => `<span class="rv-chip ${cls}"><strong>${_cpEsc(h.ticker || h.name)}</strong> ${$(h.mv)}</span>`).join('') + (arr.length > 10 ? `<span class="rv-none">+${arr.length - 10} more</span>` : '') : '<span class="rv-none">None</span>';
  const moveRows = R.moves.length ? R.moves.map(m => `<tr><td><span class="ticker-badge">${_cpEsc(m.ticker || '—')}</span></td><td>${_cpEsc(m.name)}</td><td>${$(m.from)}</td><td>${$(m.to)}</td><td style="color:${m.d >= 0 ? '#1d7a50' : '#c0392b'};font-weight:700">${m.d >= 0 ? '+' : ''}${$(m.d)}</td></tr>`).join('') : '<tr><td colspan="5" class="rv-none">No changes in common holdings</td></tr>';

  return `<div class="section-card rv-card">${head}
    <div class="rv-grid">
      <div class="rv-cell"><label>Risk Score</label><div class="rv-big">${R.then.score} → <span style="color:${riskColor(R.now.score)}">${R.now.score}</span></div><div class="rv-delta" style="color:${scoreCol}">${dScore === 0 ? 'unchanged' : sgn(dScore) + (dScore > 0 ? ' · more risk' : ' · less risk')}</div></div>
      <div class="rv-cell"><label>Portfolio Value</label><div class="rv-big">${$(R.then.total)} → ${$(R.now.total)}</div><div class="rv-delta" style="color:${dVal >= 0 ? '#1d7a50' : '#c0392b'}">${dVal >= 0 ? '+' : ''}${$(dVal)} (${sgn(dPct)}%)</div><div class="rv-foot">includes deposits &amp; withdrawals</div></div>
      <div class="rv-cell"><label>Client Tolerance</label><div class="rv-big">${R.tolThen != null ? R.tolThen : '—'} → ${R.tolNow != null ? R.tolNow : '—'}</div><div class="rv-delta">${R.tolNow != null ? (Math.abs(R.now.score - R.tolNow) <= 5 ? '✓ portfolio in line' : (R.now.score > R.tolNow ? (R.now.score - R.tolNow) + ' pts above tolerance' : (R.tolNow - R.now.score) + ' pts below tolerance')) : 'run the questionnaire to compare'}</div></div>
    </div>
    <div class="rv-two">
      <div><div class="rv-sh">Allocation drift</div><table class="rv-table"><tr><th>Asset class</th><th>Then</th><th>Now</th><th>Change</th></tr>${allocRows}</table></div>
      <div><div class="rv-sh">New positions</div><div class="rv-chips">${chips(R.added, 'add')}</div>
           <div class="rv-sh" style="margin-top:12px">Sold / removed</div><div class="rv-chips">${chips(R.removed, 'rem')}</div></div>
    </div>
    <div class="rv-sh" style="margin-top:14px">Biggest changes in existing holdings</div>
    <table class="rv-table"><tr><th>Ticker</th><th>Holding</th><th>Then</th><th>Now</th><th>Change</th></tr>${moveRows}</table>
    <div class="rv-actions">
      <button class="cp-btn primary" id="rv-copy-btn" onclick="cpCopyReview()">📋 Copy review summary</button>
      <span>Paste into Redtail notes. Save the profile after the meeting to keep this year's snapshot — the earlier one stays in the history.</span>
    </div>
  </div>`;
}

function cpCopyReview() {
  const R = _reviewData();
  if (!R || R.same) return;
  const $ = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const lines = [];
  lines.push(`YEAR-OVER-YEAR REVIEW — ${_reviewClientName} (${today} vs ${R.base.label.replace(/^.*· /, '')})`);
  lines.push(`Risk score: ${R.then.score} → ${R.now.score} (${R.now.score - R.then.score >= 0 ? '+' : ''}${R.now.score - R.then.score})` + (R.tolNow != null ? ` · client tolerance ${R.tolNow}` : ''));
  const dVal = R.now.total - R.then.total;
  lines.push(`Value: ${$(R.then.total)} → ${$(R.now.total)} (${dVal >= 0 ? '+' : ''}${$(dVal)}${R.then.total > 0 ? ', ' + (dVal / R.then.total * 100).toFixed(1) + '%' : ''}; includes deposits/withdrawals)`);
  const drift = Object.keys(R.now.pct).filter(k => Math.abs(R.now.pct[k] - R.then.pct[k]) >= 1)
    .map(k => `${k} ${R.then.pct[k].toFixed(0)}% → ${R.now.pct[k].toFixed(0)}%`);
  lines.push('Allocation: ' + (drift.length ? drift.join('; ') : 'no meaningful drift (under 1 pt)'));
  const list = arr => arr.slice(0, 8).map(h => `${h.ticker || h.name} (${$(h.mv)})`).join(', ') + (arr.length > 8 ? `, +${arr.length - 8} more` : '');
  if (R.added.length)   lines.push('New: ' + list(R.added));
  if (R.removed.length) lines.push('Sold/removed: ' + list(R.removed));
  if (R.moves.length)   lines.push('Biggest changes: ' + R.moves.slice(0, 4).map(m => `${m.ticker || m.name} ${m.d >= 0 ? '+' : ''}${$(m.d)}`).join(', '));
  doCopy(lines.join('\n'), 'rv-copy-btn');
}
