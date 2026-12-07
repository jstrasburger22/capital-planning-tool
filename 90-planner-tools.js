/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Planner Tools (advisor only)
   Gains & Taxes · Concentration & Overlap · Meeting Notes (Analyzer)
   Best-fit firm models (Risk Alignment) · Rebalance trade list (Proposal Builder)
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// SETTINGS — edit here
// ══════════════════════════════════════════════════════════════════════
const PLANNER_SETTINGS = {
  concentrationRed: 10,      // % of portfolio in one position → red flag
  concentrationAmber: 5,     // % → amber flag
  harvestMinLoss: 500,       // $ loss to call something a harvest candidate (taxable accounts only)
  harvestMinPct: 5,          // ...or % loss
  bestFitCount: 3,           // firm models shown in Risk Alignment
};
// Account names matching this are treated as tax-advantaged (no tax on gains inside the account)
const TAX_ADVANTAGED_RE = /\b(ira|roth|401\s?\(?k\)?|403\s?\(?b\)?|457|sep|simple|hsa|529|pension|rollover|inherited|beneficiary|bene|tsa|retirement|profit sharing|keogh|annuity)\b/i;

let _plState = { open: false, tab: 'gains', taxOverride: {}, showAllOverlap: false };

const _pl$ = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const _plPct = n => (n >= 0 ? '+' : '') + n.toFixed(1) + '%';
const _plEsc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function _plIsTaxable(acctName) {
  if (_plState.taxOverride[acctName] !== undefined) return _plState.taxOverride[acctName];
  return !TAX_ADVANTAGED_RE.test(acctName || '');
}
function plToggleTaxable(i) {
  const a = _portfolioAccounts[i]; if (!a) return;
  _plState.taxOverride[a.account_name] = !_plIsTaxable(a.account_name);
  plRender();
}
function _plActiveHoldings(a) {
  return (a.holdings || []).filter(h => !h._excluded && !/debit/i.test(h.type || '') && (parseFloat(h.market_value) || 0) > 0);
}

// ── Gains & Taxes ──
function _plGains() {
  const accts = (_portfolioAccounts || []).map((a, i) => {
    let mv = 0, cost = 0, mvWithCost = 0, n = 0, nCost = 0;
    const rows = [];
    _plActiveHoldings(a).forEach(h => {
      const v = parseFloat(h.market_value) || 0; mv += v; n++;
      const c = parseFloat(h.cost_basis);
      if (c > 0) { cost += c; mvWithCost += v; nCost++; rows.push({ h, v, c, g: v - c, gp: (v - c) / c * 100 }); }
    });
    return { i, name: a.account_name, taxable: _plIsTaxable(a.account_name), mv, cost, mvWithCost, gain: mvWithCost - cost, n, nCost, rows };
  });
  const tickersInSheltered = new Set();
  accts.filter(a => !a.taxable).forEach(a => a.rows.forEach(r => r.h.ticker && tickersInSheltered.add(r.h.ticker)));
  (_portfolioAccounts || []).forEach(a => { if (!_plIsTaxable(a.account_name)) _plActiveHoldings(a).forEach(h => h.ticker && tickersInSheltered.add(h.ticker)); });
  const harvest = [];
  accts.filter(a => a.taxable).forEach(a => a.rows.forEach(r => {
    if (r.g < 0 && (-r.g >= PLANNER_SETTINGS.harvestMinLoss || -r.gp >= PLANNER_SETTINGS.harvestMinPct)) {
      harvest.push(Object.assign({ acct: a.name, washRisk: tickersInSheltered.has(r.h.ticker) || accts.some(b => b !== a && b.rows.some(x => x.h.ticker === r.h.ticker)) }, r));
    }
  }));
  harvest.sort((x, y) => x.g - y.g);
  const tot = accts.reduce((s, a) => ({ cost: s.cost + a.cost, mvc: s.mvc + a.mvWithCost, tg: s.tg + (a.taxable ? a.gain : 0), tl: s.tl + (a.taxable ? a.rows.filter(r => r.g < 0).reduce((q, r) => q + r.g, 0) : 0), tgOnly: s.tgOnly + (a.taxable ? a.rows.filter(r => r.g > 0).reduce((q, r) => q + r.g, 0) : 0), nCost: s.nCost + a.nCost, n: s.n + a.n }), { cost: 0, mvc: 0, tg: 0, tl: 0, tgOnly: 0, nCost: 0, n: 0 });
  return { accts, harvest, tot };
}

function _plGainsHTML() {
  const G = _plGains();
  if (!G.tot.nCost) {
    return `<div class="pl-msg">No cost basis in this file. Export from eMoney or ClientWorks with the <strong>Cost Basis</strong> column included to see gains, losses and tax-loss harvesting ideas.</div>`;
  }
  const acctRows = G.accts.map(a => {
    const gp = a.cost ? a.gain / a.cost * 100 : 0;
    return `<tr>
      <td><strong>${_plEsc(a.name)}</strong><div class="pl-sub">${a.nCost} of ${a.n} holdings have cost basis</div></td>
      <td><button class="pl-tax ${a.taxable ? 'tx' : 'sh'}" onclick="plToggleTaxable(${a.i})" title="Click to switch">${a.taxable ? 'Taxable' : 'Tax-advantaged'}</button></td>
      <td class="pl-n">${_pl$(a.mvWithCost)}</td><td class="pl-n">${_pl$(a.cost)}</td>
      <td class="pl-n" style="color:${a.gain >= 0 ? '#1d7a50' : '#c0392b'}"><strong>${_pl$(a.gain)}</strong> <span class="pl-sub">${_plPct(gp)}</span></td>
      <td class="pl-sub">${a.taxable ? 'Gains taxed when sold' : 'No tax on trades inside the account'}</td></tr>`;
  }).join('');
  const hv = G.harvest.slice(0, 25).map(r => `<tr>
      <td><span class="ticker-badge">${_plEsc(r.h.ticker || '—')}</span> <span class="pl-sub">${_plEsc(r.h.name || '')}</span></td>
      <td class="pl-sub">${_plEsc(r.acct)}</td>
      <td class="pl-n">${_pl$(r.v)}</td><td class="pl-n">${_pl$(r.c)}</td>
      <td class="pl-n" style="color:#c0392b"><strong>${_pl$(r.g)}</strong> <span class="pl-sub">${_plPct(r.gp)}</span></td>
      <td>${r.washRisk ? '<span class="pl-chip amber" title="Also held in another account — buying it there within 30 days before or after the sale triggers the wash-sale rule">Wash-sale check</span>' : ''}</td></tr>`).join('');
  const taxableAny = G.accts.some(a => a.taxable && a.nCost);
  return `
    <div class="pl-kpis">
      <div><span>Total unrealized gain/loss</span><strong style="color:${G.tot.mvc - G.tot.cost >= 0 ? '#1d7a50' : '#c0392b'}">${_pl$(G.tot.mvc - G.tot.cost)}</strong></div>
      <div><span>Taxable gains (if sold)</span><strong>${taxableAny ? _pl$(G.tot.tgOnly) : '—'}</strong></div>
      <div><span>Taxable losses available</span><strong style="color:#c0392b">${taxableAny ? _pl$(G.tot.tl) : '—'}</strong></div>
      <div><span>Harvest candidates</span><strong>${taxableAny ? G.harvest.length : '—'}</strong></div>
    </div>
    <table class="pl-table"><thead><tr><th>Account</th><th>Tax status</th><th>Value</th><th>Cost basis</th><th>Unrealized</th><th></th></tr></thead><tbody>${acctRows}</tbody></table>
    ${taxableAny ? `<div class="pl-h">Tax-loss harvesting candidates <span class="pl-sub">taxable accounts · loss ≥ ${_pl$(PLANNER_SETTINGS.harvestMinLoss)} or ≥ ${PLANNER_SETTINGS.harvestMinPct}%</span></div>
      ${G.harvest.length ? `<table class="pl-table"><thead><tr><th>Holding</th><th>Account</th><th>Value</th><th>Cost</th><th>Loss</th><th></th></tr></thead><tbody>${hv}</tbody></table>${G.harvest.length > 25 ? `<div class="pl-sub">+ ${G.harvest.length - 25} more</div>` : ''}` : '<div class="pl-msg">No meaningful losses in taxable accounts right now.</div>'}`
      : '<div class="pl-msg">All accounts are tax-advantaged, so selling inside them has no tax impact — rebalance freely. (Click a tax-status button if an account is actually taxable.)</div>'}
    <div class="pl-note">Tax status is guessed from the account name (IRA, Roth, 401k… = tax-advantaged); click to change. Holding periods (short- vs long-term) aren't in most exports — confirm lots in ClientWorks before trading. Not tax advice; coordinate with the client's CPA.</div>`;
}

// ── Concentration & Overlap ──
function _plConcentration() {
  const byT = {}; let total = 0; const sectors = {}; let crypto = 0, lev = 0, singleStocks = 0, illiq = 0;
  (_portfolioAccounts || []).forEach(a => _plActiveHoldings(a).forEach(h => {
    const v = parseFloat(h.market_value) || 0; total += v;
    const key = (h.ticker || h.name || '?').toUpperCase();
    if (!byT[key]) byT[key] = { key, ticker: h.ticker, name: h.name, type: h.type, v: 0, accts: new Set(), score: h.risk_score };
    byT[key].v += v; byT[key].accts.add(a.account_name);
    let cat = h.sector;
    let sub = '';
    try { sub = inferSubCategory(h); } catch (e) {}
    if (!cat) cat = sub || 'Other';
    sectors[cat] = (sectors[cat] || 0) + v;
    if (sub === 'Crypto / Digital Assets') crypto += v;
    if (typeof isIlliquidAlt === 'function' && isIlliquidAlt(h)) illiq += v;
    if (/leverag|inverse|2x|3x|ultra/i.test((h.type || '') + ' ' + (h.name || ''))) lev += v;
    const fundish = /\b(etf|fund|trust|shares|ishares|spdr|portfolio|index)\b/i.test((h.name || '') + ' ' + (h.type || ''));
    if (!fundish && (/stock|adr|equity$/i.test(h.type || '') || h.sector)) singleStocks += v;
  }));
  const list = Object.values(byT).sort((a, b) => b.v - a.v);
  list.forEach(x => { x.w = total ? x.v / total * 100 : 0; });
  const top10 = list.slice(0, 10).reduce((s, x) => s + x.w, 0);
  const overlap = list.filter(x => x.accts.size > 1);
  const nAccts = (_portfolioAccounts || []).length;
  const sec = Object.entries(sectors).map(([k, v]) => ({ k, w: total ? v / total * 100 : 0 })).sort((a, b) => b.w - a.w);
  return { list, total, top10, overlap, nAccts, sec, crypto: total ? crypto / total * 100 : 0, illiq: total ? illiq / total * 100 : 0, lev: total ? lev / total * 100 : 0, singles: total ? singleStocks / total * 100 : 0 };
}

function _plConcHTML() {
  const C = _plConcentration();
  if (!C.total) return '<div class="pl-msg">No holdings to review.</div>';
  const red = C.list.filter(x => x.w >= PLANNER_SETTINGS.concentrationRed);
  const amber = C.list.filter(x => x.w >= PLANNER_SETTINGS.concentrationAmber && x.w < PLANNER_SETTINGS.concentrationRed);
  const flags = [];
  red.forEach(x => flags.push(`<div class="pl-flag red"><strong>${_plEsc(x.ticker || x.name)}</strong> is <strong>${x.w.toFixed(1)}%</strong> of the portfolio (${_pl$(x.v)}) — a single position above ${PLANNER_SETTINGS.concentrationRed}%.</div>`));
  if (amber.length) flags.push(`<div class="pl-flag amber">${amber.length} position${amber.length === 1 ? '' : 's'} between ${PLANNER_SETTINGS.concentrationAmber}% and ${PLANNER_SETTINGS.concentrationRed}%: ${amber.map(x => `<strong>${_plEsc(x.ticker || x.name)}</strong> ${x.w.toFixed(1)}%`).join(', ')}.</div>`);
  if (C.crypto >= 1) flags.push(`<div class="pl-flag ${C.crypto >= 10 ? 'red' : 'amber'}">Crypto exposure is <strong>${C.crypto.toFixed(1)}%</strong> of the portfolio.</div>`);
  if (C.illiq >= 1) flags.push(`<div class="pl-flag ${C.illiq >= 20 ? 'red' : 'amber'}">Illiquid alternatives (private / non-traded / interval funds) are <strong>${C.illiq.toFixed(1)}%</strong> of the portfolio — withdrawals can be limited or delayed, so keep enough liquid assets for planned spending.</div>`);
  if (C.lev >= 1) flags.push(`<div class="pl-flag red">Leveraged / inverse funds are <strong>${C.lev.toFixed(1)}%</strong> — these reset daily and aren't meant to be held long term.</div>`);
  const topSec = C.sec[0];
  if (topSec && topSec.w >= 30 && C.sec.length > 2) flags.push(`<div class="pl-flag amber"><strong>${_plEsc(topSec.k)}</strong> makes up ${topSec.w.toFixed(0)}% of the portfolio.</div>`);
  if (!flags.length) flags.push('<div class="pl-flag ok">No position above ' + PLANNER_SETTINGS.concentrationAmber + '%, and no crypto or leveraged funds. Well diversified by position size.</div>');

  const ov = C.overlap;
  const ovShown = _plState.showAllOverlap ? ov : ov.slice(0, 12);
  const top = C.list.slice(0, 10).map((x, i) => `<tr><td class="pl-sub">${i + 1}</td><td><span class="ticker-badge">${_plEsc(x.ticker || '—')}</span> <span class="pl-sub">${_plEsc(x.name || '')}</span></td>
      <td class="pl-n">${_pl$(x.v)}</td><td class="pl-n"><div class="pl-bar"><i style="width:${Math.min(100, x.w * 4)}%;background:${x.w >= PLANNER_SETTINGS.concentrationRed ? '#c0392b' : x.w >= PLANNER_SETTINGS.concentrationAmber ? '#d4820a' : '#5a6f88'}"></i></div>${x.w.toFixed(1)}%</td></tr>`).join('');
  return `
    <div class="pl-kpis">
      <div><span>Positions</span><strong>${C.list.length}</strong></div>
      <div><span>Top 10 holdings</span><strong>${C.top10.toFixed(0)}%</strong></div>
      <div><span>Largest position</span><strong>${C.list[0] ? C.list[0].w.toFixed(1) + '%' : '—'}</strong></div>
      <div><span>Individual stocks</span><strong>${C.singles.toFixed(0)}%</strong></div>
    </div>
    ${flags.join('')}
    <div class="pl-cols">
      <div><div class="pl-h">Largest positions</div><table class="pl-table"><tbody>${top}</tbody></table></div>
      <div><div class="pl-h">By sector / category</div>
        ${C.sec.slice(0, 10).map(s => `<div class="pl-secrow"><span>${_plEsc(s.k)}</span><div class="pl-bar"><i style="width:${Math.min(100, s.w * 2)}%"></i></div><strong>${s.w.toFixed(1)}%</strong></div>`).join('')}
      </div>
    </div>
    ${C.nAccts > 1 ? `<div class="pl-h">Held in more than one account <span class="pl-sub">${ov.length} holding${ov.length === 1 ? '' : 's'}</span></div>
      ${ov.length ? `<div class="pl-ov">${ovShown.map(x => `<span title="${_plEsc([...x.accts].join(' · '))}"><b>${_plEsc(x.ticker || x.name)}</b> ×${x.accts.size}</span>`).join('')}${ov.length > 12 ? `<a onclick="_plState.showAllOverlap=!_plState.showAllOverlap;plRender()">${_plState.showAllOverlap ? 'show less' : 'show all ' + ov.length}</a>` : ''}</div>
        <div class="pl-note">Duplicate holdings across accounts add concentration without adding diversification. For couples, check whether both accounts need the same positions — or whether one account could hold bonds and the other stocks (asset location).</div>` : '<div class="pl-msg">No overlap between accounts.</div>'}` : ''}`;
}

// ── Meeting Notes ──
function _plNotesText() {
  const L = [];
  const tEl = document.getElementById('az-portfolio-title');
  const name = ((tEl && tEl.childNodes[0] && tEl.childNodes[0].textContent) || (tEl && tEl.textContent) || 'Portfolio').replace(/✎/g, '');
  const score = getPortfolioRiskScore();
  const C = _plConcentration(), G = _plGains();
  L.push(`${name.trim()} — portfolio review ${new Date().toLocaleDateString('en-US')}`);
  L.push(`Total value ${_pl$(C.total)} across ${C.nAccts} account${C.nAccts === 1 ? '' : 's'}, ${C.list.length} positions.`);
  const tol = parseInt(typeof _stToleranceScore !== 'undefined' ? _stToleranceScore : '');
  if (score != null) L.push(`Portfolio risk score ${score}${!isNaN(tol) ? ` vs. client tolerance ${tol} (${score - tol > 5 ? (score - tol) + ' pts above' : tol - score > 5 ? (tol - score) + ' pts below' : 'in line'})` : ''}.`);
  const alloc = [...document.querySelectorAll('#az-alloc-grid .alloc-card')].map(c => `${c.querySelector('.ac-label').textContent} ${c.querySelector('.ac-value').textContent}`);
  if (alloc.length) L.push('Allocation: ' + alloc.join(', ') + '.');
  L.push('Largest positions: ' + C.list.slice(0, 5).map(x => `${x.ticker || x.name} ${x.w.toFixed(1)}%`).join(', ') + '.');
  const red = C.list.filter(x => x.w >= PLANNER_SETTINGS.concentrationRed);
  if (red.length) L.push('Concentration: ' + red.map(x => `${x.ticker || x.name} at ${x.w.toFixed(1)}%`).join(', ') + '.');
  if (C.crypto >= 1) L.push(`Crypto exposure ${C.crypto.toFixed(1)}%.`);
  if (C.illiq >= 1) L.push(`Illiquid alternatives ${C.illiq.toFixed(1)}% (limited liquidity).`);
  if (C.lev >= 1) L.push(`Leveraged/inverse funds ${C.lev.toFixed(1)}%.`);
  if (C.overlap.length && C.nAccts > 1) L.push(`${C.overlap.length} holdings appear in more than one account.`);
  if (G.tot.nCost) {
    L.push(`Unrealized gain/loss ${_pl$(G.tot.mvc - G.tot.cost)} (where cost basis is available).`);
    if (G.harvest.length) L.push(`Tax-loss harvesting: ${G.harvest.length} candidate${G.harvest.length === 1 ? '' : 's'} in taxable accounts, ${_pl$(G.harvest.reduce((s, r) => s + r.g, 0))} in losses.`);
  }
  if (typeof _fiState !== 'undefined' && _fiState.rows) {
    const s = _fiSummary();
    if (s.savings > 0) L.push(`Fund cost review: weighted expense ratio ${s.cur.toFixed(2)}% → ${s.sug.toFixed(2)}%, est. ${_pl$(s.savings)}/yr savings (ratios to verify).`);
  }
  if (typeof _mcLast !== 'undefined' && _mcLast) L.push(_mcLast);
  const bf = _plBestFit(!isNaN(tol) ? tol : null);
  if (bf.length) L.push('Closest firm models to tolerance: ' + bf.map(m => `${m.label} (${m.score})`).join(', ') + '.');
  L.push('Next steps: ');
  return L.join('\n');
}
function _plNotesHTML() {
  return `<textarea id="pl-notes" class="pl-notes" spellcheck="true">${_plEsc(_plNotesText())}</textarea>
    <div class="pl-actions"><button class="row-act-btn pl-btn" onclick="plCopyNotes()">📋 Copy for Redtail</button>
    <button class="row-act-btn pl-btn" onclick="document.getElementById('pl-notes').value=_plNotesText()">↻ Refresh</button></div>
    <div class="pl-note">Edit freely before copying — add next steps and anything discussed. Pulls from the analysis, Risk Alignment, Gains &amp; Taxes, Concentration, Fund Ideas and Portfolio Analytics (if the Proposal Builder has been run).</div>`;
}
function plCopyNotes() {
  const ta = document.getElementById('pl-notes'); if (!ta) return;
  const done = () => { const b = document.querySelector('.pl-actions .pl-btn'); if (b) { b.textContent = '✓ Copied'; setTimeout(() => { b.textContent = '📋 Copy for Redtail'; }, 1800); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} });
  else { ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
}

// ── Panel ──
function buildPlannerHTML() {
  if (!_portfolioAccounts || !_portfolioAccounts.length) return '';
  const tabs = [['gains', '💰 Gains & Taxes'], ['conc', '🎯 Concentration'], ['notes', '📝 Meeting Notes']];
  let body = '';
  try { body = _plState.tab === 'gains' ? _plGainsHTML() : _plState.tab === 'conc' ? _plConcHTML() : _plNotesHTML(); }
  catch (e) { console.warn('Planner tools:', e); body = '<div class="pl-msg">Could not build this view.</div>'; }
  const C = (() => { try { return _plConcentration(); } catch (e) { return null; } })();
  const nFlags = C ? C.list.filter(x => x.w >= PLANNER_SETTINGS.concentrationRed).length : 0;
  return `
    <details class="section-card pl-card" ontoggle="_plState.open=this.open"${_plState.open ? ' open' : ''}>
      <summary><span class="pl-title">🧭 Planner Tools</span><span class="fi-chip">Advisor only</span>
        ${nFlags ? `<span class="fi-chip" style="background:#fde8e8;color:#c0392b">${nFlags} concentration flag${nFlags === 1 ? '' : 's'}</span>` : ''}
        <span style="flex:1"></span><span class="fi-hint">click to show / hide</span></summary>
      <div class="pl-tabs">${tabs.map(([k, l]) => `<button class="pl-tabbtn${_plState.tab === k ? ' on' : ''}" onclick="_plState.tab='${k}';plRender()">${l}</button>`).join('')}</div>
      <div class="pl-body">${body}</div>
    </details>`;
}
function plRender() {
  const el = document.getElementById('az-planner');
  if (el) el.innerHTML = buildPlannerHTML();
}

// ══════════════════════════════════════════════════════════════════════
// BEST-FIT FIRM MODELS — shown under Risk Alignment once a tolerance is entered
// ══════════════════════════════════════════════════════════════════════
function _plFirmModelOptions() {
  const out = [];
  (typeof CAPITAL_PLANNING_MODELS !== 'undefined' ? CAPITAL_PLANNING_MODELS : []).forEach(m => {
    const sl = m.sleeves || [];
    sl.forEach(s => {
      const sc = parseFloat(s.published_score);
      if (!(sc > 0)) return;
      if (s.name === 'Current' && sl.length > 1) return;
      out.push({ label: m.name + (s.name && s.name !== 'Current' ? ' — ' + s.name : ''), score: Math.round(sc), er: s.published_exp_ratio, yld: s.published_yield, cat: m.category || m.type || '' });
    });
  });
  return out;
}
function _plBestFit(tol) {
  if (tol == null || isNaN(tol)) return [];
  return _plFirmModelOptions().sort((a, b) => Math.abs(a.score - tol) - Math.abs(b.score - tol) || a.score - b.score).slice(0, PLANNER_SETTINGS.bestFitCount);
}
function _plRenderBestFit() {
  const ra = document.querySelector('.st-ra'); if (!ra) return;
  let el = document.getElementById('st-ra-models');
  if (!el) { el = document.createElement('div'); el.id = 'st-ra-models'; el.className = 'pb-no-export'; ra.appendChild(el); }
  const tol = parseInt(_stToleranceScore);
  const bf = _plBestFit(isNaN(tol) ? null : tol);
  if (!bf.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="pl-bf"><div class="pl-bf-h">Closest firm models to a tolerance of ${tol} <span class="fi-chip">Advisor only</span></div>
    <div class="pl-bf-row">${bf.map(m => `<div class="pl-bf-card"><div class="pl-bf-score" style="color:${_raRiskColor(m.score)}">${m.score}</div>
      <div><strong>${_plEsc(m.label)}</strong><div class="pl-sub">${m.score === tol ? 'exact match' : (m.score > tol ? '+' : '') + (m.score - tol) + ' pts'}${m.er != null ? ' · ' + m.er + '% exp.' : ''}${m.yld != null ? ' · ' + m.yld + '% yield' : ''}</div></div></div>`).join('')}</div>
    <div class="pl-note">Starting points from the firm's model library by published score — open the Proposal Builder to compare. Fit also depends on goals, time horizon and taxes.</div></div>`;
}
(function () {
  if (typeof updateRiskAlignment !== 'function') return;
  const _prev = updateRiskAlignment;
  updateRiskAlignment = function () { _prev.apply(this, arguments); try { _plRenderBestFit(); } catch (e) { console.warn('Best fit:', e); } };
})();

// Planner panel refreshes whenever the analyzer recalculates
(function () {
  const _prev = recalcPortfolio;
  recalcPortfolio = function () {
    const r = _prev.apply(this, arguments);
    try { plRender(); } catch (e) { console.warn('Planner tools:', e); }
    return r;
  };
})();

// ══════════════════════════════════════════════════════════════════════
// REBALANCE TRADE LIST — Proposal Builder (current → proposed, same total)
// ══════════════════════════════════════════════════════════════════════
let _trOpen = false;
function _trCompute() {
  const c = _pbState.current;
  if (!c || _pbState.noCurrent) return null;
  const totalW = _pbState.sleeves.reduce((s, x) => s + (parseFloat(x.weight) || 0), 0);
  if (totalW <= 0) return null;
  const cash = /^(cash|money market|mmf|core|sweep)$/i;
  const keyOf = (t, n, ty) => {
    const tk = (t || '').toUpperCase().trim();
    if (!tk || tk === 'CASH' || cash.test(tk) || (/cash|sweep|money market/i.test(ty || '') && !tk)) return 'CASH';
    return tk;
  };
  const rows = {};
  let total = 0;
  (c.accounts || []).forEach(a => (a.holdings || []).forEach(h => {
    if (h._excluded || /debit/i.test(h.type || '')) return;
    const v = parseFloat(h.market_value) || 0; if (!v) return;
    total += v;
    const k = keyOf(h.ticker, h.name, h.type);
    if (!rows[k]) rows[k] = { k, name: k === 'CASH' ? 'Cash & sweep' : h.name, cur: 0, pro: 0 };
    rows[k].cur += v;
  }));
  if (!total) return null;
  _pbState.sleeves.forEach(sl => {
    const share = (parseFloat(sl.weight) || 0) / totalW;
    const inner = sl.holdings.reduce((s, h) => s + (parseFloat(h.weight) || 0), 0) || 1;
    sl.holdings.forEach(h => {
      const v = total * share * (parseFloat(h.weight) || 0) / inner;
      const k = keyOf(h.ticker, h.name, h.type);
      if (!rows[k]) rows[k] = { k, name: k === 'CASH' ? 'Cash & sweep' : h.name, cur: 0, pro: 0 };
      rows[k].pro += v;
      if (!rows[k].name && h.name) rows[k].name = h.name;
    });
  });
  const list = Object.values(rows).map(r => Object.assign(r, { trade: r.pro - r.cur }));
  list.sort((a, b) => a.trade - b.trade);
  const sells = list.filter(r => r.trade < -0.5), buys = list.filter(r => r.trade > 0.5), holds = list.filter(r => Math.abs(r.trade) <= 0.5);
  const turnover = sells.reduce((s, r) => s - r.trade, 0);
  return { list, sells, buys, holds, total, turnover };
}
function _trHTML() {
  const T = _trCompute();
  if (!T) return '';
  const row = r => `<tr class="${r.trade < 0 ? 'sell' : r.trade > 0 ? 'buy' : ''}">
      <td><span class="ticker-badge">${_plEsc(r.k)}</span> <span class="pl-sub">${_plEsc(r.name || '')}</span></td>
      <td class="pl-n">${_pl$(r.cur)}</td><td class="pl-n">${_pl$(r.pro)}</td>
      <td class="pl-n"><strong style="color:${r.trade < 0 ? '#c0392b' : r.trade > 0 ? '#1d7a50' : '#8494a8'}">${Math.abs(r.trade) <= 0.5 ? 'Hold' : (r.trade < 0 ? 'Sell ' : 'Buy ') + _pl$(Math.abs(r.trade))}</strong></td>
      <td class="pl-n pl-sub">${r.cur ? _plPct(r.trade / r.cur * 100) : 'new'}</td></tr>`;
  return `
    <details class="tr-card pb-no-export" ontoggle="_trOpen=this.open"${_trOpen ? ' open' : ''}>
      <summary><span class="pl-title">🔁 Rebalance Trade List</span><span class="fi-chip">Advisor only</span>
        <span class="fi-chip">${T.sells.length} sells · ${T.buys.length} buys</span><span style="flex:1"></span><span class="fi-hint">click to show / hide</span></summary>
      <div class="pl-kpis" style="margin-top:12px">
        <div><span>Portfolio value</span><strong>${_pl$(T.total)}</strong></div>
        <div><span>Total to sell</span><strong style="color:#c0392b">${_pl$(T.turnover)}</strong></div>
        <div><span>Total to buy</span><strong style="color:#1d7a50">${_pl$(T.buys.reduce((s, r) => s + r.trade, 0))}</strong></div>
        <div><span>Turnover</span><strong>${(T.turnover / T.total * 100).toFixed(0)}%</strong></div>
      </div>
      <div style="overflow-x:auto"><table class="pl-table"><thead><tr><th>Holding</th><th>Current</th><th>Proposed</th><th>Trade</th><th>Change</th></tr></thead>
        <tbody>${[...T.sells, ...T.buys, ...T.holds].map(row).join('')}</tbody></table></div>
      <div class="pl-actions"><button class="row-act-btn pl-btn" onclick="trCopy()">📋 Copy trades</button><button class="row-act-btn pl-btn" onclick="trDownload()">⬇ Download CSV</button></div>
      <div class="pl-note">Dollar amounts at today's values, keeping the same total. Round to whole shares and check trade minimums, cash needs, and taxes on gains in taxable accounts (see Gains &amp; Taxes in the Analyzer) before placing trades. Positions held across several accounts are combined.</div>
    </details>`;
}
function trRender() {
  const el = document.getElementById('pb-trades'); if (!el) return;
  el.innerHTML = _trHTML();
}
function _trRowsText(sep) {
  const T = _trCompute(); if (!T) return '';
  const lines = [['Action', 'Ticker', 'Name', 'Current $', 'Proposed $', 'Trade $'].join(sep)];
  [...T.sells, ...T.buys].forEach(r => lines.push([r.trade < 0 ? 'SELL' : 'BUY', r.k, sep === ',' ? '"' + String(r.name || '').replace(/"/g, '""') + '"' : (r.name || ''), Math.round(r.cur), Math.round(r.pro), Math.round(Math.abs(r.trade))].join(sep)));
  return lines.join('\n');
}
function trCopy() {
  const t = _trRowsText('\t');
  const done = () => { const b = document.querySelector('#pb-trades .pl-btn'); if (b) { b.textContent = '✓ Copied'; setTimeout(() => { b.textContent = '📋 Copy trades'; }, 1800); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => {});
}
function trDownload() {
  const t = _trRowsText(',');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' }));
  a.download = ((_pbState.current && _pbState.current.portfolio_name) || 'proposal').replace(/[^a-z0-9]+/gi, '-') + '-trades.csv';
  document.body.appendChild(a); a.click(); a.remove();
}
(function () {
  const _prev = pbRenderComparison;
  pbRenderComparison = function () { _prev.apply(this, arguments); try { trRender(); } catch (e) { console.warn('Trade list:', e); } };
})();
