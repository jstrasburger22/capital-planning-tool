/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Monte Carlo (retirement income), Proposal Builder
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// MONTE CARLO — "Will the money last?" for the current vs. proposed portfolio
//
// • Each portfolio's holdings are mapped to the stress-test asset categories,
//   then combined with MARKET_ASSUMPTIONS (74-market-assumptions.js) into an
//   expected return and volatility (correlation-aware).
// • 10,000 hypothetical 1-year-step market paths; withdrawals taken at the start
//   of each year and grown with inflation; fees deducted every year.
// • Both portfolios run against the SAME random market paths (fair comparison),
//   and a fixed seed means the same inputs always give the same answer.
// ══════════════════════════════════════════════════════════════════════
const MC_PATHS = 10000;
const MC_SEED  = 20261201;
let _mcState = { start: null, startEdited: false, withdraw: null, withdrawEdited: false, years: 30, delay: 0, inflation: MARKET_ASSUMPTIONS.inflation, fee: 1.0 };
let _mcZ = null, _mcZYears = 0;      // cached standard-normal draws [path][year]
let _mcTimer = null;
let _mcLast = null;           // plain-text summary for Meeting Notes

// ── Random numbers (seeded, repeatable) ──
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
      let u = 0, v = 0;
      while (u === 0) u = rnd();
      v = rnd();
      const r = Math.sqrt(-2 * Math.log(u)), th = 2 * Math.PI * v;
      row[y] = r * Math.cos(th);
      if (y + 1 < years) row[y + 1] = r * Math.sin(th);
    }
    Z[p] = row;
  }
  _mcZ = Z; _mcZYears = years;
  return Z;
}

// ── Portfolio → category weights → expected return & volatility ──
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
function mcPortfolioStats(cats) {
  const keys = Object.keys(cats);
  let mu = 0, v = 0;
  keys.forEach(i => { mu += cats[i] * MARKET_ASSUMPTIONS.classes[i].ret / 100; });
  keys.forEach(i => keys.forEach(j => {
    v += cats[i] * cats[j] * _mcCorr(i, j) * (MARKET_ASSUMPTIONS.classes[i].vol / 100) * (MARKET_ASSUMPTIONS.classes[j].vol / 100);
  }));
  return { mu, sigma: Math.sqrt(Math.max(v, 0)) };
}
function _mcCurrentItems() {
  const c = _pbState.current;
  if (!c) return null;
  return (c.accounts || []).flatMap(a => (a.holdings || []).map(h => ({ h, w: parseFloat(h.market_value) || 0 })));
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

// ── The simulation ──
function mcSimulate(stats, inp) {
  const Y = inp.years, Z = _mcNormals(Y);
  const s2 = Math.log(1 + (stats.sigma * stats.sigma) / ((1 + stats.mu) * (1 + stats.mu)));
  const m = Math.log(1 + stats.mu) - s2 / 2, s = Math.sqrt(s2);
  const fee = inp.fee / 100, infl = inp.inflation / 100;
  const cols = Array.from({ length: Y }, () => new Float64Array(MC_PATHS));
  const lasted = new Float64Array(MC_PATHS);
  let success = 0;
  for (let p = 0; p < MC_PATHS; p++) {
    let v = inp.start, alive = true, yrs = Y;
    for (let y = 0; y < Y; y++) {
      if (alive) {
        if (y >= inp.delay) v -= inp.withdraw * Math.pow(1 + infl, y);
        if (v <= 0) { v = 0; alive = false; yrs = y; }
        else v *= Math.exp(m + s * Z[p][y]) * (1 - fee);
      }
      cols[y][p] = v / Math.pow(1 + infl, y + 1);          // today's dollars
    }
    lasted[p] = yrs;
    if (alive) success++;
  }
  const pct = (arr, q) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(q * (arr.length - 1))))];
  const bands = cols.map(col => { const a = Array.from(col).sort((x, y) => x - y); return { p10: pct(a, .10), p25: pct(a, .25), p50: pct(a, .5), p75: pct(a, .75), p90: pct(a, .90) }; });
  const ls = Array.from(lasted).sort((x, y) => x - y);
  return { success: success / MC_PATHS, bands, endMedian: bands[Y - 1].p50, endP10: bands[Y - 1].p10, lasts90: pct(ls, .10) };
}

// ── UI ──
function _mcNum(v) { return parseFloat(String(v).replace(/[^0-9.\-]/g, '')); }
function _mc$(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
function _mcDefaults() {
  const c = _pbState.current;
  if (!_mcState.startEdited) _mcState.start = c ? Math.round(c.total_value) : (_mcState.start || 1000000);
  if (!_mcState.withdrawEdited) {
    let w = null;
    if (typeof _stDistAmount !== 'undefined' && _stDistAmount) {
      const amt = _mcNum(_stDistAmount);
      if (amt > 0) w = (typeof _stDistFreq !== 'undefined' && _stDistFreq === 'monthly') ? amt * 12 : amt;
    }
    _mcState.withdraw = Math.round(w || (_mcState.start || 0) * 0.04);
  }
}

function mcOnInput(field, el) {
  const v = _mcNum(el.value);
  if (isNaN(v)) return;
  _mcState[field] = v;
  if (field === 'start') _mcState.startEdited = true;
  if (field === 'withdraw') _mcState.withdrawEdited = true;
  clearTimeout(_mcTimer);
  _mcTimer = setTimeout(mcRenderResults, 250);
}

function mcRender() {
  const wrap = document.getElementById('pb-montecarlo');
  if (!wrap) return;
  const c = _pbState.current, noCurrent = _pbState.noCurrent === true;
  if (!c && !noCurrent) { wrap.innerHTML = ''; return; }
  _mcDefaults();
  if (!document.getElementById('mc-results')) {
    const f = (id, label, field, val, step, suffix) => `
      <label class="mc-field"><span>${label}</span>
        <div class="mc-in"><input id="${id}" type="number" step="${step}" value="${val}" oninput="mcOnInput('${field}',this)">${suffix ? `<em>${suffix}</em>` : ''}</div></label>`;
    wrap.innerHTML = `
      <div class="mc-card">
        <div class="mc-title">🎲 Will the Money Last? <span>Monte Carlo · 10,000 simulated markets</span></div>
        <div class="mc-inputs">
          ${f('mc-start', 'Starting value ($)', 'start', _mcState.start, 1000, '')}
          ${f('mc-withdraw', 'Yearly withdrawal ($)', 'withdraw', _mcState.withdraw, 1000, '')}
          ${f('mc-years', 'Years of income', 'years', _mcState.years, 1, 'yrs')}
          ${f('mc-delay', 'Withdrawals start in', 'delay', _mcState.delay, 1, 'yrs')}
          ${f('mc-infl', 'Inflation', 'inflation', _mcState.inflation, 0.1, '%')}
          ${f('mc-fee', 'Annual fees', 'fee', _mcState.fee, 0.05, '%')}
        </div>
        <div id="mc-results"></div>
      </div>`;
  } else {
    // keep auto-filled inputs in sync when the portfolio changes
    if (!_mcState.startEdited) document.getElementById('mc-start').value = _mcState.start;
    if (!_mcState.withdrawEdited) document.getElementById('mc-withdraw').value = _mcState.withdraw;
  }
  mcRenderResults();
}

function _mcChart(res, years, ymax, color, label) {
  const W = 360, H = 170, L = 48, B = 22, T = 8, R = 18;
  const x = y => L + (W - L - R) * (y / Math.max(years, 1));
  const yv = v => T + (H - T - B) * (1 - Math.min(v, ymax) / ymax);
  const pts = (key) => res.bands.map((b, i) => `${x(i + 1).toFixed(1)},${yv(b[key]).toFixed(1)}`);
  const start = `${x(0)},${yv(res.bands.length ? res.startToday : 0)}`;
  const band = (lo, hi) => `M${start} L${pts(hi).join(' L')} L${pts(lo).reverse().join(' L')} Z`;
  const ticks = [0, .25, .5, .75, 1].map(f => {
    const v = ymax * f;
    return `<line x1="${L}" x2="${W - R}" y1="${yv(v)}" y2="${yv(v)}" stroke="#eef1f5"/><text x="${L - 6}" y="${yv(v) + 3}" text-anchor="end" font-size="9" fill="#8494a8">${v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : v < 1 ? '$0' : '$' + Math.round(v / 1e3) + 'k'}</text>`;
  }).join('');
  const xt = [0, Math.round(years / 2), years].map(y => `<text x="${x(y)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="#8494a8">${y === 0 ? 'Today' : 'Yr ' + y}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="mc-chart" role="img" aria-label="${label} range of outcomes">
    ${ticks}${xt}
    <path d="${band('p10', 'p90')}" fill="${color}" opacity=".13"/>
    <path d="${band('p25', 'p75')}" fill="${color}" opacity=".22"/>
    <polyline points="${start} ${pts('p50').join(' ')}" fill="none" stroke="${color}" stroke-width="2.2"/>
    <polyline points="${start} ${pts('p10').join(' ')}" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="4 3"/>
  </svg>`;
}

function _mcVerdict(p) {
  return p >= 0.85 ? { col: '#1d7a50', bg: '#e6f4ed', txt: 'Strong' }
       : p >= 0.70 ? { col: '#b45309', bg: '#fff3e0', txt: 'Fair — worth adjusting' }
       :             { col: '#c0392b', bg: '#fde8e8', txt: 'At risk' };
}

function mcRenderResults() {
  const out = document.getElementById('mc-results');
  if (!out) return;
  const inp = {
    start: Math.max(0, _mcState.start || 0), withdraw: Math.max(0, _mcState.withdraw || 0),
    years: Math.min(60, Math.max(1, Math.round(_mcState.years || 30))), delay: Math.max(0, Math.round(_mcState.delay || 0)),
    inflation: _mcState.inflation || 0, fee: Math.max(0, _mcState.fee || 0)
  };
  if (!inp.start) { out.innerHTML = '<div class="mc-empty">Enter a starting value to run the simulation.</div>'; return; }
  const sides = [];
  const cItems = _mcCurrentItems(), pItems = _mcProposedItems();
  const cCats = cItems ? _mcCategoryWeights(cItems) : null;
  const pCats = pItems ? _mcCategoryWeights(pItems) : null;
  if (cCats) sides.push({ key: 'current', label: 'Current Portfolio', color: '#5a6f88', cats: cCats });
  if (pCats) sides.push({ key: 'proposed', label: 'Proposed Portfolio', color: '#b8893a', cats: pCats });
  if (!sides.length) { out.innerHTML = '<div class="mc-empty">Add sleeves to the proposed portfolio to see the projection.</div>'; return; }
  sides.forEach(sd => { sd.stats = mcPortfolioStats(sd.cats); sd.res = mcSimulate(sd.stats, inp); sd.res.startToday = inp.start; });
  const ymax = Math.max(...sides.map(sd => Math.max(...sd.res.bands.map(b => b.p90), inp.start))) * 1.05;
  const rate = inp.start ? (inp.withdraw / inp.start * 100) : 0;

  const col = sd => {
    const v = _mcVerdict(sd.res.success);
    return `<div class="mc-col ${sd.key}">
      <div class="mc-col-head" style="color:${sd.color}">${sd.label}</div>
      <div class="mc-prob" style="color:${v.col}">${Math.round(sd.res.success * 100)}%</div>
      <div class="mc-prob-sub">chance the money lasts ${inp.years} years</div>
      <div class="mc-verdict" style="background:${v.bg};color:${v.col}">${v.txt}</div>
      ${_mcChart(sd.res, inp.years, ymax, sd.color, sd.label)}
      <div class="mc-stat"><span>Typical ending value*</span><strong>${_mc$(sd.res.endMedian)}</strong></div>
      <div class="mc-stat"><span>Ending value in a poor market (bottom 10%)*</span><strong>${_mc$(sd.res.endP10)}</strong></div>
      <div class="mc-stat"><span>Money lasts at least</span><strong>${sd.res.lasts90 >= inp.years ? inp.years + '+ yrs' : sd.res.lasts90 + ' yrs'}</strong><em>in 9 of 10 markets</em></div>
      <div class="mc-stat"><span>Assumed return / volatility</span><strong>${(sd.stats.mu * 100).toFixed(1)}% / ${(sd.stats.sigma * 100).toFixed(1)}%</strong></div>
    </div>`;
  };

  let headline = '';
  const cs = sides.find(s => s.key === 'current'), ps = sides.find(s => s.key === 'proposed');
  if (cs && ps) {
    const d = Math.round(ps.res.success * 100) - Math.round(cs.res.success * 100);
    headline = `Withdrawing <strong>${_mc$(inp.withdraw)}</strong> a year${inp.delay ? ` starting in ${inp.delay} year${inp.delay === 1 ? '' : 's'}` : ''} (rising with inflation), the money lasted ${inp.years} years in
      <strong>${Math.round(ps.res.success * 100)}%</strong> of simulated markets with the proposed portfolio, versus <strong>${Math.round(cs.res.success * 100)}%</strong> with the current portfolio${d === 0 ? ' — about the same.' : d > 0 ? ` — <strong style="color:#1d7a50">${d} points better</strong>.` : ` — <strong style="color:#c0392b">${-d} points lower</strong>.`}`;
  } else {
    const s0 = sides[0];
    headline = `Withdrawing <strong>${_mc$(inp.withdraw)}</strong> a year (rising with inflation), the money lasted ${inp.years} years in <strong>${Math.round(s0.res.success * 100)}%</strong> of simulated markets with the ${s0.label.toLowerCase()}.`;
  }

  _mcLast = 'Monte Carlo: ' + headline.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  out.innerHTML = `
    <div class="mc-headline">${headline} <span class="mc-rate">Starting withdrawal rate: ${rate.toFixed(1)}%</span></div>
    <div class="mc-grid${sides.length === 1 ? ' one' : ''}">${sides.map(col).join('')}</div>
    <div class="mc-legend"><span><i class="solid"></i> Typical path (median)</span><span><i class="dash"></i> Poor market (10th percentile)</span><span><i class="band"></i> Middle 50% / 80% of outcomes</span><span>All values in today's dollars</span></div>
    <div class="mc-disclosure">
      <strong>Important:</strong> The projections or other information generated by this Monte Carlo analysis regarding the likelihood of various investment outcomes are hypothetical in nature, do not reflect actual investment results, and are not guarantees of future results. Results may vary with each use and over time as assumptions change.
      The analysis simulates ${MC_PATHS.toLocaleString('en-US')} possible market paths using long-term return and volatility assumptions for each asset class (reviewed ${MARKET_ASSUMPTIONS.reviewed}), the portfolio's current asset mix held constant, ${inp.fee.toFixed(2)}% annual fees, and withdrawals taken at the start of each year and increased ${inp.inflation}% per year for inflation.
      It does not account for taxes, required minimum distributions, Social Security or other income, changes in spending, or extreme events beyond the assumptions. *Ending values are shown in today's dollars. For advisor discussion; not a substitute for a full financial plan.
    </div>`;
}

// Re-run whenever the Proposal Builder comparison refreshes
(function () {
  const _prevRender = pbRenderComparison;
  pbRenderComparison = function () { _prevRender.apply(this, arguments); try { mcRender(); } catch (e) { console.warn('Monte Carlo:', e); } };
})();

// Clear the Monte Carlo inputs when the advisor starts a new proposal
(function () {
  const _prevReset = pbReset;
  pbReset = function () {
    _prevReset.apply(this, arguments);
    if (_pbState.current || _pbState.sleeves.length) return;   // reset was cancelled
    _mcState = { start: null, startEdited: false, withdraw: null, withdrawEdited: false, years: 30, delay: 0, inflation: MARKET_ASSUMPTIONS.inflation, fee: 1.0 };
    const w = document.getElementById('pb-montecarlo'); if (w) w.innerHTML = '';
  };
})();
