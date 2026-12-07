/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Portfolio Analytics (Proposal Builder)
   Current vs. proposed: expected return (for eMoney), risk metrics, historical
   stress tests, allocation X-ray and a growth projection.
   (File keeps its old name, 75-monte-carlo.js, so the GitHub upload just replaces it.)
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// HOW IT WORKS
// • Every holding is mapped to the stress-test asset categories (inferSubCategory).
// • MARKET_ASSUMPTIONS (74-market-assumptions.js) give each category a long-term
//   return, volatility, yield and correlation family → portfolio-level figures.
// • 10,000 simulated years / paths (fixed seed, same draws for both portfolios) give
//   the distribution figures: losing-year odds, 1-year range, VaR, Sortino, projection.
// • Historical stress figures use the same scenario impacts as the Stress Test tab.
// ══════════════════════════════════════════════════════════════════════
const MC_PATHS = 10000;
const MC_SEED  = 20261201;
let _paState = { amount: null, amountEdited: false, years: 10, fee: 1.0, inflation: MARKET_ASSUMPTIONS.inflation };
let _ddPaState = { amount: null, amountEdited: false, years: 10, fee: 1.0, inflation: MARKET_ASSUMPTIONS.inflation };
let _ddPaOpen = false;
// Two places show analytics: the Proposal Builder ('pb') and the Analyzer's Deep Dive ('dd')
const _paCtx = ctx => ctx === 'dd' ? { S: _ddPaState, out: 'dd-pa-results', pre: 'ddpa' } : { S: _paState, out: 'mc-results', pre: 'pa' };
let _mcZ = null, _mcZYears = 0;
let _mcTimer = null;
let _mcLast = null;           // plain-text summary for Meeting Notes

// ── Seeded random numbers ──
function _mcRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function _mcNormals(years) {
  if (_mcZ && _mcZYears >= years) return _mcZ;
  const rnd = _mcRng(MC_SEED);
  const Z = new Array(MC_PATHS);
  for (let p = 0; p < MC_PATHS; p++) {
    const row = new Float64Array(years);
    for (let y = 0; y < years; y += 2) {
      let u = 0; while (u === 0) u = rnd();
      const v = rnd(), r = Math.sqrt(-2 * Math.log(u)), th = 2 * Math.PI * v;
      row[y] = r * Math.cos(th);
      if (y + 1 < years) row[y + 1] = r * Math.sin(th);
    }
    Z[p] = row;
  }
  _mcZ = Z; _mcZYears = years;
  return Z;
}

// ── Holdings → category weights ──
function _mcCategoryWeights(items) {            // items: [{ h, w }]
  const cats = {}; let tot = 0;
  items.forEach(({ h, w }) => {
    if (!(w > 0)) return;
    let c = inferSubCategory(h);
    if (c === 'Debit / Margin Balance') return;
    if (!MARKET_ASSUMPTIONS.classes[c]) c = 'Other';
    cats[c] = (cats[c] || 0) + w; tot += w;
  });
  if (tot <= 0) return null;
  Object.keys(cats).forEach(k => { cats[k] /= tot; });
  return cats;
}
function _mcCorr(a, b) {
  if (a === b) return 1;
  const ga = MARKET_ASSUMPTIONS.classes[a].group, gb = MARKET_ASSUMPTIONS.classes[b].group;
  return (CORRELATIONS[ga] && CORRELATIONS[ga][gb] !== undefined) ? CORRELATIONS[ga][gb]
       : (CORRELATIONS[gb] && CORRELATIONS[gb][ga] !== undefined) ? CORRELATIONS[gb][ga] : 0;
}
function _mcCov(i, j) {
  const A = MARKET_ASSUMPTIONS.classes;
  return _mcCorr(i, j) * (A[i].vol / 100) * (A[j].vol / 100);
}
function mcPortfolioStats(cats) {
  const A = MARKET_ASSUMPTIONS.classes, keys = Object.keys(cats);
  let mu = 0, v = 0, wvol = 0, yld = 0, covLC = 0, covIG = 0;
  keys.forEach(i => {
    mu += cats[i] * A[i].ret / 100; wvol += cats[i] * A[i].vol / 100; yld += cats[i] * (A[i].yld || 0) / 100;
    covLC += cats[i] * _mcCov(i, 'US Large Cap Equity'); covIG += cats[i] * _mcCov(i, 'Investment Grade Bonds');
  });
  keys.forEach(i => keys.forEach(j => { v += cats[i] * cats[j] * _mcCov(i, j); }));
  const sigma = Math.sqrt(Math.max(v, 0));
  const sLC = A['US Large Cap Equity'].vol / 100, sIG = A['Investment Grade Bonds'].vol / 100;
  return {
    mu, sigma, yld,
    geo: mu - sigma * sigma / 2,                     // compound (geometric) return — what a planning growth rate means
    beta: covLC / (sLC * sLC),
    corrStocks: sigma ? covLC / (sigma * sLC) : 0,
    corrBonds: sigma ? covIG / (sigma * sIG) : 0,
    divRatio: sigma ? wvol / sigma : 1,
  };
}

// ── Items for each side ──
function _mcCurrentItems() {
  const c = _pbState.current;
  if (!c) return null;
  return (c.accounts || []).flatMap(a => (a.holdings || []).filter(h => !h._excluded).map(h => ({ h, w: parseFloat(h.market_value) || 0 })));
}
function _mcProposedItems() {
  const totalW = _pbState.sleeves.reduce((s, x) => s + (parseFloat(x.weight) || 0), 0);
  if (totalW <= 0) return null;
  const out = [];
  _pbState.sleeves.forEach(sl => {
    const share = (parseFloat(sl.weight) || 0) / totalW;
    const inner = sl.holdings.reduce((s, h) => s + (parseFloat(h.weight) || 0), 0) || 1;
    sl.holdings.forEach(h => out.push({ h, w: share * (parseFloat(h.weight) || 0) / inner }));
  });
  return out;
}

// ── Distribution figures from the simulation ──
function _paDistribution(stats, inp) {
  const Y = inp.years, Z = _mcNormals(Math.max(Y, 1));
  const s2 = Math.log(1 + (stats.sigma * stats.sigma) / ((1 + stats.mu) * (1 + stats.mu)));
  const m = Math.log(1 + stats.mu) - s2 / 2, s = Math.sqrt(s2);
  const fee = inp.fee / 100, rf = MARKET_ASSUMPTIONS.riskFree / 100;
  // one-year returns (first year of each path)
  const r1 = new Float64Array(MC_PATHS);
  let neg = 0, down2 = 0;
  for (let p = 0; p < MC_PATHS; p++) {
    const r = Math.exp(m + s * Z[p][0]) * (1 - fee) - 1;
    r1[p] = r; if (r < 0) neg++;
    const d = Math.min(0, r - rf); down2 += d * d;
  }
  const sorted = Array.from(r1).sort((a, b) => a - b);
  const q = x => sorted[Math.min(MC_PATHS - 1, Math.max(0, Math.floor(x * (MC_PATHS - 1))))];
  const var95 = q(0.05);
  const tail = sorted.slice(0, Math.max(1, Math.floor(MC_PATHS * 0.05)));
  const cvar95 = tail.reduce((a, b) => a + b, 0) / tail.length;
  const downDev = Math.sqrt(down2 / MC_PATHS);
  // multi-year growth paths (no withdrawals)
  const cols = Array.from({ length: Y }, () => new Float64Array(MC_PATHS));
  let below = 0;
  for (let p = 0; p < MC_PATHS; p++) {
    let v = inp.amount;
    for (let y = 0; y < Y; y++) { v *= Math.exp(m + s * Z[p][y]) * (1 - fee); cols[y][p] = v; }
    if (v < inp.amount) below++;
  }
  const bands = cols.map(col => {
    const a = Array.from(col).sort((x, y) => x - y);
    const pq = x => a[Math.min(a.length - 1, Math.max(0, Math.floor(x * (a.length - 1))))];
    return { p10: pq(.10), p25: pq(.25), p50: pq(.5), p75: pq(.75), p90: pq(.90) };
  });
  return {
    pLoss: neg / MC_PATHS, p5: q(0.05), p95: q(0.95), var95, cvar95,
    sortino: downDev ? (stats.mu - fee - rf) / downDev : 0,
    bands, pBelowStart: below / MC_PATHS,
  };
}

// ── Historical stress (same impacts as the Stress Test tab) ──
function _paStress(cats) {
  const out = [];
  Object.entries(STRESS_SCENARIOS).forEach(([k, sc]) => {
    let r = 0;
    Object.entries(cats).forEach(([c, w]) => {
      const imp = sc.impacts[c] ?? sc.impacts['Other'] ?? -25;
      r += w * imp;
    });
    out.push({ k, label: sc.label, period: sc.period, r, bull: k.startsWith('bull') });
  });
  return out;
}

// ── Expense ratio & yield where we have real numbers ──
function _paProposedFundFacts() {
  const totalW = _pbState.sleeves.reduce((s, x) => s + (parseFloat(x.weight) || 0), 0);
  let er = 0, erW = 0, y = 0, yW = 0;
  _pbState.sleeves.forEach(sl => {
    const w = (parseFloat(sl.weight) || 0) / (totalW || 1);
    const e = parseFloat(sl.published_exp_ratio), yy = parseFloat(sl.published_yield);
    if (!isNaN(e)) { er += w * e; erW += w; }
    if (!isNaN(yy)) { y += w * yy; yW += w; }
  });
  return { er: erW >= 0.6 ? er / erW : null, yld: yW >= 0.6 ? y / yW : null };
}
function _paCurrentExpRatio(items) {
  items = items || _mcCurrentItems(); if (!items) return null;
  const fi = {};
  if (typeof _fiState !== 'undefined' && _fiState.rows) _fiState.rows.forEach(r => { if (r.er && r.er.v !== null) fi[r.f.ticker] = r.er.v; if (r.isStock) fi[r.f.ticker] = 0; });
  let tot = 0, cov = 0, wer = 0;
  items.forEach(({ h, w }) => {
    tot += w;
    const t = (h.ticker || '').toUpperCase();
    let e = (typeof FUND_EXPENSE_RATIOS !== 'undefined' && FUND_EXPENSE_RATIOS[t] !== undefined) ? FUND_EXPENSE_RATIOS[t] : fi[t];
    if (e === undefined && (assetBucket(h) === 'Cash' || /stock|adr/i.test(h.type || '') || h.sector)) e = 0;
    if (e !== undefined) { cov += w; wer += w * e; }
  });
  if (!tot || cov / tot < 0.6) return null;
  const r = new Number(wer / cov); r.unchecked = 1 - cov / tot;   // share of value with no ratio yet
  return r;
}

// ── X-ray groups ──
const PA_GROUPS = [
  ['US Stocks',      ['US Large Cap Equity', 'US Mid Cap', 'US Small Cap', 'Equity Income / Options'], '#1b2b3a'],
  ['Intl Stocks',    ['International Developed', 'Emerging Markets'], '#5a6f88'],
  ['Bonds',          ['Investment Grade Bonds', 'US Treasuries', 'Long-Term Treasuries', 'Municipal Bonds', 'International Bonds', 'High Yield Bonds'], '#b8893a'],
  ['Cash & CDs',     ['Cash & Money Market', 'CDs'], '#a9b8c9'],
  ['Balanced',       ['Balanced / Target Date'], '#8a9a5b'],
  ['Real Assets',    ['Real Estate', 'Commodities & Real Assets'], '#a0522d'],
  ['Liquid Alts',    ['Long-Short Equity', 'Multi-Strategy / Absolute Return'], '#0e7490'],
  ['Illiquid Alts',  ['Private / Illiquid Alternatives'], '#7c2d12'],
  ['Crypto',         ['Crypto / Digital Assets'], '#7b6aa8'],
  ['Notes, Annuities & Other', ['Structured Notes', 'Annuities', 'Other'], '#c4b5fd'],
];
function _paGroupWeights(cats) {
  return PA_GROUPS.map(([g, list, col]) => ({ g, col, w: list.reduce((s, c) => s + (cats[c] || 0), 0) }));
}

// ── Formatting ──
function _mcNum(v) { return parseFloat(String(v).replace(/[^0-9.\-]/g, '')); }
function _mc$(n) { return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
const _paP = (x, d = 1) => (x * 100).toFixed(d) + '%';
const _paSP = (x, d = 1) => (x >= 0 ? '+' : '') + (x * 100).toFixed(d) + '%';

function mcOnInput(field, el, ctx) {
  const v = _mcNum(el.value);
  if (isNaN(v)) return;
  const S = _paCtx(ctx).S;
  S[field] = v;
  if (field === 'amount') S.amountEdited = true;
  clearTimeout(_mcTimer);
  _mcTimer = setTimeout(() => mcRenderResults(ctx), 250);
}
function _paInputsHTML(ctx) {
  const { S, pre } = _paCtx(ctx);
  const f = (id, label, field, val, step, suffix) => `
      <label class="mc-field"><span>${label}</span>
        <div class="mc-in"><input id="${pre}-${id}" type="number" step="${step}" value="${val}" oninput="mcOnInput('${field}',this,'${ctx}')">${suffix ? `<em>${suffix}</em>` : ''}</div></label>`;
  return `<div class="mc-inputs">
          ${f('amount', 'Investment amount ($)', 'amount', S.amount, 1000, '')}
          ${f('years', 'Projection period', 'years', S.years, 1, 'yrs')}
          ${f('fee', 'Annual advisory + fund fees', 'fee', S.fee, 0.05, '%')}
          ${f('infl', 'Inflation', 'inflation', S.inflation, 0.1, '%')}
        </div>`;
}

function mcRender() {
  const wrap = document.getElementById('pb-montecarlo');
  if (!wrap) return;
  const c = _pbState.current, noCurrent = _pbState.noCurrent === true;
  if (!c && !noCurrent) { wrap.innerHTML = ''; return; }
  if (!_paState.amountEdited) _paState.amount = c ? Math.round(c.total_value) : (_paState.amount || 1000000);
  if (!document.getElementById('mc-results')) {
    wrap.innerHTML = `
      <div class="mc-card pa-card">
        <div class="mc-title">📊 Portfolio Analytics <span>Current vs. proposed · return, risk, stress tests &amp; allocation</span></div>
        ${_paInputsHTML('pb')}
        <div id="mc-results"></div>
      </div>`;
  } else if (!_paState.amountEdited) {
    document.getElementById('pa-amount').value = _paState.amount;
  }
  mcRenderResults();
}

function _paChart(sides, years, amount) {
  const W = 520, H = 210, L = 54, B = 24, T = 10, R = 20;
  const ymax = Math.max(amount, ...sides.map(sd => Math.max(...sd.dist.bands.map(b => b.p90)))) * 1.05;
  const ymin = Math.max(0, Math.min(amount, ...sides.map(sd => Math.min(...sd.dist.bands.map(b => b.p10)))) * 0.9);
  const x = y => L + (W - L - R) * (y / Math.max(years, 1));
  const yv = v => T + (H - T - B) * (1 - (Math.min(Math.max(v, ymin), ymax) - ymin) / (ymax - ymin));
  const start = `${x(0).toFixed(1)},${yv(amount).toFixed(1)}`;
  const pts = (sd, k) => sd.dist.bands.map((b, i) => `${x(i + 1).toFixed(1)},${yv(b[k]).toFixed(1)}`);
  const band = (sd, lo, hi) => `M${start} L${pts(sd, hi).join(' L')} L${pts(sd, lo).reverse().join(' L')} Z`;
  const ticks = [0, .25, .5, .75, 1].map(f => {
    const v = ymin + (ymax - ymin) * f;
    return `<line x1="${L}" x2="${W - R}" y1="${yv(v)}" y2="${yv(v)}" stroke="#eef1f5"/><text x="${L - 6}" y="${yv(v) + 3}" text-anchor="end" font-size="9" fill="#8494a8">${v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v < 1 ? '$0' : '$' + Math.round(v / 1e3) + 'k'}</text>`;
  }).join('');
  const xt = [0, Math.round(years / 2), years].map(y => `<text x="${x(y)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="#8494a8">${y === 0 ? 'Today' : 'Yr ' + y}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="mc-chart" role="img" aria-label="Growth projection">${ticks}${xt}
    ${sides.map(sd => `<path d="${band(sd, 'p10', 'p90')}" fill="${sd.color}" opacity=".10"/>`).join('')}
    ${sides.map(sd => `<path d="${band(sd, 'p25', 'p75')}" fill="${sd.color}" opacity=".16"/>`).join('')}
    ${sides.map(sd => `<polyline points="${start} ${pts(sd, 'p50').join(' ')}" fill="none" stroke="${sd.color}" stroke-width="2.4"/>`).join('')}
  </svg>`;
}

function mcRenderResults(ctx) {
  ctx = ctx === 'dd' ? 'dd' : 'pb';
  const _C = _paCtx(ctx), _paState = _C.S;
  const out = document.getElementById(_C.out);
  if (!out) return;
  const inp = {
    amount: Math.max(0, _paState.amount || 0),
    years: Math.min(40, Math.max(1, Math.round(_paState.years || 10))),
    fee: Math.max(0, _paState.fee || 0), inflation: _paState.inflation || 0
  };
  if (!inp.amount) { out.innerHTML = '<div class="mc-empty">Enter an investment amount to see the analytics.</div>'; return; }
  const sides = [];
  const cItems = ctx === 'dd' ? _ddPaItems() : _mcCurrentItems(), pItems = ctx === 'dd' ? null : _mcProposedItems();
  const cCats = cItems ? _mcCategoryWeights(cItems) : null;
  const pCats = pItems ? _mcCategoryWeights(pItems) : null;
  if (cCats) sides.push({ key: 'current', label: 'Current', color: '#5a6f88', cats: cCats, items: cItems });
  if (pCats) sides.push({ key: 'proposed', label: 'Proposed', color: '#b8893a', cats: pCats, items: pItems });
  if (!sides.length) { out.innerHTML = `<div class="mc-empty">${ctx === 'dd' ? 'Select at least one account above to see the analytics.' : 'Add sleeves to the proposed portfolio to see the analytics.'}</div>`; return; }

  const fee = inp.fee / 100, infl = inp.inflation / 100, rf = MARKET_ASSUMPTIONS.riskFree / 100;
  sides.forEach(sd => {
    sd.st = mcPortfolioStats(sd.cats);
    sd.dist = _paDistribution(sd.st, inp);
    sd.stress = _paStress(sd.cats);
    sd.groups = _paGroupWeights(sd.cats);
    sd.net = sd.st.geo - fee;
    sd.real = (1 + sd.net) / (1 + infl) - 1;
    sd.sharpe = sd.st.sigma ? (sd.st.mu - fee - rf) / sd.st.sigma : 0;
    const wts = {}; let tw = 0;
    sd.items.forEach(({ h, w }) => { const k = (h.ticker || h.name || '?').toUpperCase(); wts[k] = (wts[k] || 0) + w; tw += w; });
    sd.effN = tw ? 1 / Object.values(wts).reduce((s, w) => s + (w / tw) * (w / tw), 0) : 0;
    sd.nPos = Object.keys(wts).length;
    const worst = sd.stress.filter(x => !x.bull).sort((a, b) => a.r - b.r)[0];
    sd.worst = worst;
    sd.recoverYrs = worst && worst.r < 0 && sd.net > 0 ? Math.log(1 / (1 + worst.r / 100)) / Math.log(1 + sd.net) : null;
    sd.score = ctx === 'dd' ? _ddPaScore(sd.items) : sd.key === 'current' ? (_pbState.current && _pbState.current.risk_score) : (pbComputeProposed().risk);
    if (sd.key === 'proposed') { const f = _paProposedFundFacts(); sd.er = f.er; sd.pubYld = f.yld; }
    else sd.er = _paCurrentExpRatio(sd.items);
    sd.yield = sd.pubYld != null ? sd.pubYld / 100 : sd.st.yld;
    sd.end = sd.dist.bands[inp.years - 1];
  });
  const cs = sides.find(s => s.key === 'current'), ps = sides.find(s => s.key === 'proposed');
  const two = !!(cs && ps);

  // ── headline: the eMoney growth rate ──
  const head = sd => `<div class="pa-hero ${sd.key}">
      <div class="pa-hero-l" style="color:${sd.color}">${sd.label} portfolio</div>
      <div class="pa-hero-n">${_paP(sd.net, 2)}</div>
      <div class="pa-hero-s">expected annual return after ${inp.fee.toFixed(2)}% fees</div>
      <div class="pa-hero-m"><span>Before fees ${_paP(sd.st.geo, 2)}</span><span>After inflation ${_paP(sd.real, 2)}</span><span>Std. dev. ${_paP(sd.st.sigma)}</span></div>
    </div>`;
  let delta = '';
  if (two) {
    const d = ps.net - cs.net, dv = ps.st.sigma - cs.st.sigma;
    delta = `<div class="pa-delta">
      <div><strong style="color:${d >= 0 ? '#1d7a50' : '#c0392b'}">${_paSP(d, 2)}</strong><span>return</span></div>
      <div><strong style="color:${dv <= 0 ? '#1d7a50' : '#c0392b'}">${_paSP(dv)}</strong><span>volatility</span></div>
      <div><strong>${_mc$(inp.amount * d)}</strong><span>per year at ${_mc$(inp.amount)}</span></div>
    </div>`;
  }

  // ── metric grid ──
  const better = (a, b, higher) => (a == null || b == null || Math.abs(a - b) < 1e-9) ? '' : ((higher ? b > a : b < a) ? 'pa-good' : 'pa-bad');
  const M = [
    ['Return', null],
    ['Expected return (after fees)', sd => _paP(sd.net, 2), sd => sd.net, true, 'Compound annual growth to use as the eMoney growth rate'],
    ['Expected return (before fees)', sd => _paP(sd.st.geo, 2), sd => sd.st.geo, true, 'Compound (geometric) average from the long-term asset-class assumptions'],
    ['After inflation (real)', sd => _paP(sd.real, 2), sd => sd.real, true, `After ${inp.inflation}% inflation`],
    ['Estimated yield', sd => _paP(sd.yield, 2) + (sd.pubYld != null ? '' : ' <i>est.</i>'), sd => sd.yield, true, 'Income from dividends and interest (published model yield where available)'],
    ['Est. annual income', sd => _mc$(inp.amount * sd.yield), sd => sd.yield, true, `On ${_mc$(inp.amount)}`],
    ['Years to double', sd => sd.net > 0 ? (Math.log(2) / Math.log(1 + sd.net)).toFixed(1) + ' yrs' : '—', sd => -(sd.net), false, 'At the after-fee expected return'],
    ['Risk', null],
    ['Risk score', sd => sd.score != null ? Math.round(sd.score) : '—', sd => sd.score, false, 'The firm\'s 1–100 risk score'],
    ['Volatility (std. dev.)', sd => _paP(sd.st.sigma), sd => sd.st.sigma, false, 'How much returns typically swing in a year'],
    ['Chance of a losing year', sd => _paP(sd.dist.pLoss, 0), sd => sd.dist.pLoss, false, 'Share of simulated years with a negative return'],
    ['Typical 1-year range', sd => `${_paSP(sd.dist.p5, 0)} to ${_paSP(sd.dist.p95, 0)}`, null, null, '90% of simulated 1-year returns fall in this range'],
    ['Bad year (1 in 20)', sd => `${_paSP(sd.dist.var95, 1)} · ${_mc$(inp.amount * sd.dist.var95)}`, sd => -sd.dist.var95, false, 'Value at Risk (95%): a 1-in-20 year could lose about this much'],
    ['Average of worst years', sd => `${_paSP(sd.dist.cvar95, 1)} · ${_mc$(inp.amount * sd.dist.cvar95)}`, sd => -sd.dist.cvar95, false, 'Expected shortfall (CVaR): the average of the worst 5% of years'],
    ['Worst historical stress', sd => sd.worst ? `${sd.worst.r.toFixed(0)}% <i>${sd.worst.label.replace(/^\d{4}\s/, '')}</i>` : '—', sd => sd.worst ? -sd.worst.r : null, false, 'Largest loss across the Stress Test scenarios'],
    ['Est. time to recover', sd => sd.recoverYrs ? sd.recoverYrs.toFixed(1) + ' yrs' : '—', sd => sd.recoverYrs, false, 'From the worst stress, growing at the average expected return — actual recoveries have often been faster, since markets tend to rebound sharply after big drops'],
    ['Efficiency', null],
    ['Sharpe ratio', sd => sd.sharpe.toFixed(2), sd => sd.sharpe, true, `Return above cash (${MARKET_ASSUMPTIONS.riskFree}%) per unit of volatility — higher is better`],
    ['Sortino ratio', sd => sd.dist.sortino.toFixed(2), sd => sd.dist.sortino, true, 'Like Sharpe, but only counts downside swings'],
    ['Beta to S&P 500', sd => sd.st.beta.toFixed(2), null, null, '1.00 moves with US large-cap stocks; 0.50 about half as much'],
    ['Correlation to stocks / bonds', sd => `${sd.st.corrStocks.toFixed(2)} / ${sd.st.corrBonds.toFixed(2)}`, null, null, 'How closely the portfolio tracks US stocks and core bonds'],
    ['Diversification benefit', sd => `${((sd.st.divRatio - 1) * 100).toFixed(0)}%`, sd => sd.st.divRatio, true, 'How much mixing assets lowers risk vs. holding each on its own'],
    ['Positions / effective positions', sd => `${sd.nPos} / ${sd.effN.toFixed(0)}`, sd => sd.effN, true, 'Effective positions counts how evenly money is spread'],
    ['Weighted expense ratio', sd => sd.er != null ? (+sd.er).toFixed(2) + '%' + (sd.er.unchecked > 0.005 ? ` <i>excl. ${(sd.er.unchecked * 100).toFixed(0)}% not yet checked</i>` : '') : '<i>run Fund Ideas</i>', sd => sd.er == null ? null : +sd.er, false, 'Fund costs only (proposed: published model figures)'],
  ];
  const rows = M.map(m => {
    if (!m[1]) return `<tr class="pa-sec"><td colspan="${sides.length + 1}">${m[0]}</td></tr>`;
    const [label, fmt, val, higher, tip] = m;
    const cells = sides.map(sd => {
      const cls = (two && sd.key === 'proposed' && val) ? better(val(cs), val(ps), higher) : '';
      return `<td class="pa-v ${cls}">${fmt(sd)}</td>`;
    }).join('');
    return `<tr><td class="pa-l">${label}<div class="pa-tip">${tip}</div></td>${cells}</tr>`;
  }).join('');

  // ── stress table ──
  const sKeys = sides[0].stress.map(x => x.k);
  const maxAbs = Math.max(10, ...sides.flatMap(sd => sd.stress.map(x => Math.abs(x.r))));
  const stressRows = sKeys.map((k, i) => {
    const lab = sides[0].stress[i];
    return `<tr><td class="pa-l">${lab.label}<div class="pa-tip">${lab.period}</div></td>${sides.map(sd => {
      const r = sd.stress[i].r;
      return `<td class="pa-sbar"><div class="pa-sb"><i style="${r < 0 ? 'right:50%' : 'left:50%'};width:${Math.abs(r) / maxAbs * 50}%;background:${r < 0 ? '#c0392b' : '#1d7a50'}"></i></div><b style="color:${r < 0 ? '#c0392b' : '#1d7a50'}">${r >= 0 ? '+' : ''}${r.toFixed(0)}%</b><em>${_mc$(inp.amount * r / 100)}</em></td>`;
    }).join('')}</tr>`;
  }).join('');

  // ── X-ray ──
  const xray = sides.map(sd => `<div class="pa-xr"><div class="pa-xr-l" style="color:${sd.color}">${sd.label}</div>
      <div class="pa-xr-bar">${sd.groups.filter(g => g.w > 0.0005).map(g => `<i style="width:${g.w * 100}%;background:${g.col}" title="${g.g} ${_paP(g.w)}"></i>`).join('')}</div></div>`).join('');
  const xrayLegend = PA_GROUPS.map(([g, , col], gi) => {
    const vals = sides.map(sd => sd.groups[gi].w);
    if (vals.every(v => v < 0.0005)) return '';
    return `<tr><td><i class="pa-dot" style="background:${col}"></i>${g}</td>${vals.map(v => `<td class="pa-v">${_paP(v)}</td>`).join('')}${two ? `<td class="pa-v pa-sub">${_paSP(vals[1] - vals[0])}</td>` : ''}</tr>`;
  }).join('');
  const catKeys = [...new Set(sides.flatMap(sd => Object.keys(sd.cats)))].sort((a, b) => Math.max(...sides.map(sd => sd.cats[b] || 0)) - Math.max(...sides.map(sd => sd.cats[a] || 0)));
  const catRows = catKeys.map(c => `<tr><td>${c}</td>${sides.map(sd => `<td class="pa-v">${_paP(sd.cats[c] || 0)}</td>`).join('')}${two ? `<td class="pa-v pa-sub">${_paSP((ps.cats[c] || 0) - (cs.cats[c] || 0))}</td>` : ''}</tr>`).join('');

  // ── growth projection ──
  const proj = sides.map(sd => `<div class="pa-proj-c"><div style="color:${sd.color}" class="pa-xr-l">${sd.label}</div>
      <div class="pa-proj-n">${_mc$(sd.end.p50)}</div><div class="pa-tip">typical value in ${inp.years} yrs</div>
      <div class="pa-proj-r"><span>Poor market (1 in 10)</span><b>${_mc$(sd.end.p10)}</b></div>
      <div class="pa-proj-r"><span>Strong market (1 in 10)</span><b>${_mc$(sd.end.p90)}</b></div>
      <div class="pa-proj-r"><span>Chance of ending below today</span><b>${_paP(sd.dist.pBelowStart, 0)}</b></div></div>`).join('');

  // ── summary sentence + meeting notes ──
  let summary;
  if (two) {
    const d = ps.net - cs.net, dv = ps.st.sigma - cs.st.sigma;
    summary = `The proposed portfolio has an expected return of <strong>${_paP(ps.net, 2)}</strong> after fees versus <strong>${_paP(cs.net, 2)}</strong> today
      (${d >= 0 ? '+' : ''}${(d * 100).toFixed(2)} pts), with volatility of ${_paP(ps.st.sigma)} versus ${_paP(cs.st.sigma)}
      ${dv < -0.005 ? '— <strong style="color:#1d7a50">less risk</strong>' : dv > 0.005 ? '— <strong style="color:#c0392b">more risk</strong>' : '— about the same risk'}.
      In the worst historical stress test it would have ${ps.worst.r < 0 ? 'lost' : 'gained'} about ${Math.abs(ps.worst.r).toFixed(0)}% versus ${Math.abs(cs.worst.r).toFixed(0)}% for the current portfolio.`;
  } else {
    const s0 = sides[0];
    summary = `${ctx === 'dd' ? 'This portfolio' : 'The ' + s0.label.toLowerCase() + ' portfolio'} has an expected return of <strong>${_paP(s0.net, 2)}</strong> after fees, with volatility of ${_paP(s0.st.sigma)}.`;
  }
  _mcLast = 'Portfolio analytics: ' + sides.map(sd => `${sd.label.toLowerCase()} expected return ${_paP(sd.net, 2)} after ${inp.fee}% fees (std. dev. ${_paP(sd.st.sigma)}, worst stress ${sd.worst.r.toFixed(0)}%)`).join('; ') + '.';

  out.innerHTML = `
    <div class="pa-heroes${two ? '' : ' one'}">${sides.map(head).join(two ? delta : '')}</div>
    <div class="pa-emoney pb-no-export"><span>eMoney growth rate${two ? 's' : ''}:</span> ${sides.map(sd => `<b>${sd.label} ${_paP(sd.net, 2)}</b>`).join(' · ')}
      <button class="row-act-btn pa-copy" onclick="paCopyForEmoney('${ctx}')">📋 Copy for eMoney</button></div>
    <div class="mc-headline">${summary}</div>
    <div class="pa-grid">
      <div class="pa-panel"><div class="pa-ph">Key metrics</div>
        <table class="pa-table"><thead><tr><th></th>${sides.map(sd => `<th style="color:${sd.color}">${sd.label}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      <div class="pa-col">
        <div class="pa-panel"><div class="pa-ph">Growth of ${_mc$(inp.amount)} over ${inp.years} years <span>after fees, no withdrawals</span></div>
          ${_paChart(sides, inp.years, inp.amount)}
          <div class="pa-proj">${proj}</div>
          <div class="mc-legend"><span><i class="solid"></i> Typical path (median)</span><span><i class="band"></i> Middle 50% / 80% of outcomes</span></div></div>
        <div class="pa-panel"><div class="pa-ph">Historical stress tests <span>same scenarios as the Stress Test tab</span></div>
          <table class="pa-table pa-stress"><thead><tr><th></th>${sides.map(sd => `<th style="color:${sd.color}">${sd.label}</th>`).join('')}</tr></thead><tbody>${stressRows}</tbody></table></div>
      </div>
    </div>
    <div class="pa-panel"><div class="pa-ph">Allocation X-ray</div>
      ${xray}
      <div class="pa-xr-tables">
        <table class="pa-table"><thead><tr><th>Asset group</th>${sides.map(sd => `<th style="color:${sd.color}">${sd.label}</th>`).join('')}${two ? '<th>Change</th>' : ''}</tr></thead><tbody>${xrayLegend}</tbody></table>
        <table class="pa-table"><thead><tr><th>Asset category</th>${sides.map(sd => `<th style="color:${sd.color}">${sd.label}</th>`).join('')}${two ? '<th>Change</th>' : ''}</tr></thead><tbody>${catRows}</tbody></table>
      </div>
    </div>
    <div class="mc-disclosure">
      <strong>Important:</strong> Expected returns, risk figures and projections are hypothetical, based on long-term capital market assumptions for each asset class (reviewed ${MARKET_ASSUMPTIONS.reviewed}) applied to the portfolio's current mix. They do not reflect actual investment results and are not guarantees of future results. Simulated figures use ${MC_PATHS.toLocaleString('en-US')} hypothetical market years. Historical stress figures apply each asset category's approximate return during past market events to today's mix; actual results would have differed. Fees of ${inp.fee.toFixed(2)}% a year are deducted where noted. Taxes are not included. For advisor discussion; not a substitute for a full financial plan.
    </div>`;
}

function paCopyForEmoney(ctx) {
  const items = [];
  const { S: _paState, out } = _paCtx(ctx);
  (ctx === 'dd' ? [['Current', _ddPaItems()]] : [['Current', _mcCurrentItems()], ['Proposed', _mcProposedItems()]]).forEach(([lab, it]) => {
    const cats = it ? _mcCategoryWeights(it) : null; if (!cats) return;
    const st = mcPortfolioStats(cats), fee = (_paState.fee || 0) / 100;
    items.push(`${lab} portfolio — growth rate ${((st.geo - fee) * 100).toFixed(2)}% after ${(_paState.fee || 0).toFixed(2)}% fees (before fees ${(st.geo * 100).toFixed(2)}%), standard deviation ${(st.sigma * 100).toFixed(1)}%`);
  });
  const text = items.join('\n') + `\nSource: CPWM long-term capital market assumptions (reviewed ${MARKET_ASSUMPTIONS.reviewed}); hypothetical.`;
  const done = () => { const b = document.querySelector('#' + out + ' .pa-copy'); if (b) { b.textContent = '✓ Copied'; setTimeout(() => { b.textContent = '📋 Copy for eMoney'; }, 1800); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {});
}

// Re-run whenever the Proposal Builder comparison refreshes
(function () {
  const _prevRender = pbRenderComparison;
  pbRenderComparison = function () { _prevRender.apply(this, arguments); try { mcRender(); } catch (e) { console.warn('Portfolio analytics:', e); } };
})();

// Clear inputs when the advisor starts a new proposal
(function () {
  const _prevReset = pbReset;
  pbReset = function () {
    _prevReset.apply(this, arguments);
    if (_pbState.current || _pbState.sleeves.length) return;   // reset was cancelled
    _paState = { amount: null, amountEdited: false, years: 10, fee: 1.0, inflation: MARKET_ASSUMPTIONS.inflation };
    _mcLast = null;
    const w = document.getElementById('pb-montecarlo'); if (w) w.innerHTML = '';
  };
})();


// ══════════════════════════════════════════════════════════════════════
// DEEP DIVE — the same analytics for the analyzed portfolio (accounts selected in the Deep Dive)
// ══════════════════════════════════════════════════════════════════════
function _ddPaItems() {
  if (typeof _portfolioAccounts === 'undefined' || !_portfolioAccounts.length) return null;
  const hs = (typeof getActiveDDHoldings === 'function') ? getActiveDDHoldings()
           : _portfolioAccounts.flatMap(a => a.holdings || []);
  const items = hs.filter(h => !h._excluded).map(h => ({ h, w: parseFloat(h.market_value) || 0 })).filter(x => x.w > 0);
  return items.length ? items : null;
}
function _ddPaScore(items) {
  let w = 0, s = 0;
  (items || []).forEach(({ h, w: v }) => { if (/debit/i.test(h.type || '')) return; w += v; s += v * (parseFloat(h.risk_score) || 50); });
  return w ? Math.round(s / w) : null;
}
function ddPaRender() {
  const wrap = document.getElementById('dd-analytics');
  if (!wrap) return;
  const items = _ddPaItems();
  if (!_ddPaState.amountEdited) _ddPaState.amount = Math.round((items || []).reduce((s, x) => s + x.w, 0)) || 1000000;
  wrap.innerHTML = `
    <details class="dd-pa" ontoggle="_ddPaOpen=this.open;if(this.open)mcRenderResults('dd')"${_ddPaOpen ? ' open' : ''}>
      <summary><span>📈</span><span class="dd-pa-t">Portfolio Analytics</span><span class="dd-pa-s">expected return · Sharpe &amp; risk metrics · stress tests · allocation X-ray · growth projection</span><span style="flex:1"></span><span class="dd-chevron">▼</span></summary>
      <div class="mc-card pa-card" style="margin-top:12px">
        ${_paInputsHTML('dd')}
        <div id="dd-pa-results"></div>
      </div>
    </details>`;
  if (_ddPaOpen) mcRenderResults('dd');
}
(function () {
  if (typeof renderDeepDive !== 'function') return;
  const _prev = renderDeepDive;
  renderDeepDive = function () { _prev.apply(this, arguments); try { ddPaRender(); } catch (e) { console.warn('Deep Dive analytics:', e); } };
})();
