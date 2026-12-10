/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Portfolio stress test — scenarios, income bridge, risk alignment, PDF export
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══ STRESS TEST ══

// Historical asset class drawdowns per scenario (approximate, based on index data)
const STRESS_SCENARIOS = {
  '2008': {
    label: '2008 Financial Crisis',
    period: 'Sep 2008 – Mar 2009',
    duration: '6 months peak-to-trough',
    recovery: '~4 years to new highs',
    description: 'The worst financial crisis since the Great Depression. Triggered by the collapse of mortgage-backed securities and major financial institutions.',
    impacts: {
      'US Large Cap Equity':       -52,
      'US Mid Cap':                -55,
      'US Small Cap':              -58,
      'International Developed':   -54,
      'Emerging Markets':          -61,
      'Equity Income / Options':   -40,
      'Balanced / Target Date':    -32,
      'Investment Grade Bonds':    +5,
      'US Treasuries':             +14,
      'Municipal Bonds':           -5,
      'High Yield Bonds':          -33,
      'International Bonds':       -8,
      'Cash & Money Market':       +2,
      'CDs':                       +2,
      'Real Estate':               -68,
      'Commodities & Real Assets': -44,
      'Crypto / Digital Assets':   0,
      'Long-Short Equity':         -20,
      'Multi-Strategy / Absolute Return': -12,
      'Private / Illiquid Alternatives': -25,
      'Structured Notes':          -20,
      'Annuities':                 0,
      'Other':                     -40,
    },
    takeaway: 'Diversification across bonds and annuities provided meaningful protection. Equity-heavy portions of the portfolio would have faced significant temporary losses, but recovered fully within a few years for long-term holders.'
  },
  'covid': {
    label: '2020 COVID Crash',
    period: 'Feb 19 – Mar 23, 2020',
    duration: '33 days peak-to-trough',
    recovery: '~5 months to new highs',
    description: 'The fastest bear market in history, driven by global pandemic fears. Uniquely sharp but followed by the fastest recovery on record.',
    impacts: {
      'US Large Cap Equity':       -34,
      'US Mid Cap':                -41,
      'US Small Cap':              -41,
      'International Developed':   -34,
      'Emerging Markets':          -31,
      'Equity Income / Options':   -30,
      'Balanced / Target Date':    -22,
      'Investment Grade Bonds':    +3,
      'US Treasuries':             +8,
      'Municipal Bonds':           -10,
      'High Yield Bonds':          -21,
      'International Bonds':       -5,
      'Cash & Money Market':       +1,
      'CDs':                       +1,
      'Real Estate':               -38,
      'Commodities & Real Assets': -36,
      'Crypto / Digital Assets':   -50,
      'Long-Short Equity':         -15,
      'Multi-Strategy / Absolute Return': -7,
      'Private / Illiquid Alternatives': -5,
      'Structured Notes':          -15,
      'Annuities':                 0,
      'Other':                     -28,
    },
    takeaway: 'The COVID crash was brutal but brief. Portfolios with annuities and treasuries held firm. The rapid recovery rewarded those who stayed invested — panic selling near the bottom was the primary risk.'
  },
  '2022': {
    label: '2022 Rate Hike Bear Market',
    period: 'Jan 2022 – Oct 2022',
    duration: '10 months',
    recovery: '~18 months to new highs',
    description: 'The Federal Reserve\'s fastest rate-hiking cycle in 40 years crushed both stocks and bonds simultaneously — one of the few periods where traditional diversification offered little shelter.',
    impacts: {
      'US Large Cap Equity':       -25,
      'US Mid Cap':                -27,
      'US Small Cap':              -27,
      'International Developed':   -26,
      'Emerging Markets':          -30,
      'Equity Income / Options':   -14,
      'Balanced / Target Date':    -20,
      'Investment Grade Bonds':    -17,
      'US Treasuries':             -14,
      'Municipal Bonds':           -13,
      'High Yield Bonds':          -15,
      'International Bonds':       -19,
      'Cash & Money Market':       +2,
      'CDs':                       +3,
      'Real Estate':               -27,
      'Commodities & Real Assets': +16,
      'Crypto / Digital Assets':   -77,
      'Long-Short Equity':         +19,
      'Multi-Strategy / Absolute Return': +3,
      'Private / Illiquid Alternatives': +5,
      'Structured Notes':          -8,
      'Annuities':                 0,
      'Other':                     -20,
    },
    takeaway: 'This scenario exposed the limits of stock-bond diversification. Cash, CDs, annuities, and commodities were the rare bright spots. Structured notes with buffers also provided meaningful downside protection.'
  },
  'dotcom': {
    label: 'Dot-com Bust',
    period: 'Mar 2000 – Oct 2002',
    duration: '30 months peak-to-trough',
    recovery: '~7 years to new highs',
    description: 'The bursting of the technology bubble wiped out trillions in paper wealth. Tech-heavy portfolios were devastated while value stocks and bonds held up remarkably well.',
    impacts: {
      'US Large Cap Equity':       -49,
      'US Mid Cap':                -45,
      'US Small Cap':              -44,
      'International Developed':   -48,
      'Emerging Markets':          -40,
      'Equity Income / Options':   -30,
      'Balanced / Target Date':    -25,
      'Investment Grade Bonds':    +29,
      'US Treasuries':             +34,
      'Municipal Bonds':           +18,
      'High Yield Bonds':          -5,
      'International Bonds':       +12,
      'Cash & Money Market':       +5,
      'CDs':                       +5,
      'Real Estate':               +10,
      'Commodities & Real Assets': +10,
      'Crypto / Digital Assets':   0,
      'Long-Short Equity':         +5,
      'Multi-Strategy / Absolute Return': +3,
      'Private / Illiquid Alternatives': -10,
      'Structured Notes':          -10,
      'Annuities':                 0,
      'Other':                     -35,
    },
    takeaway: 'A powerful reminder that diversification beyond equities matters enormously. Bonds and cash thrived as stocks collapsed. Portfolios balanced with fixed income would have navigated this period far more comfortably.'
  },
  'stagflation': {
    label: 'Stagflation Scenario',
    period: '1970s analog / forward-looking',
    duration: 'Multi-year environment',
    recovery: 'Variable — depends on policy response',
    description: 'A period of slow economic growth combined with persistent inflation. Erodes purchasing power, pressures both stocks and traditional bonds, while rewarding real assets and commodities.',
    bull: false,
    impacts: {
      'US Large Cap Equity':       -30,
      'US Mid Cap':                -32,
      'US Small Cap':              -28,
      'International Developed':   -25,
      'Emerging Markets':          -20,
      'Equity Income / Options':   -18,
      'Balanced / Target Date':    -26,
      'Investment Grade Bonds':    -22,
      'US Treasuries':             -18,
      'Municipal Bonds':           -20,
      'High Yield Bonds':          -25,
      'International Bonds':       -15,
      'Cash & Money Market':       -3,
      'CDs':                       +2,
      'Real Estate':               +5,
      'Commodities & Real Assets': +35,
      'Crypto / Digital Assets':   -40,
      'Long-Short Equity':         -5,
      'Multi-Strategy / Absolute Return': -2,
      'Private / Illiquid Alternatives': -8,
      'Structured Notes':          -10,
      'Annuities':                 0,
      'Other':                     -22,
    },
    takeaway: 'Stagflation is the scenario most portfolios are least prepared for. Real assets, commodities, and short-duration instruments tend to hold up best. Fixed income and growth equities face the most pressure.'
  },

  // ── BULL MARKET SCENARIOS ──
  'bull2009': {
    label: '2009 Recovery Rally',
    period: 'Jan 2009 – Dec 2009',
    duration: '12 months',
    recovery: 'N/A — the rebound year after 2008',
    description: 'The other side of the 2008 story. After the March 2009 bottom, markets staged one of the most powerful rallies in history — the S&P 500 finished the year up over 26%, and more than 65% above its March low. Investors who stayed the course captured the recovery in full.',
    bull: true,
    impacts: {
      'US Large Cap Equity':       +26,
      'US Mid Cap':                +37,
      'US Small Cap':              +27,
      'International Developed':   +32,
      'Emerging Markets':          +79,
      'Equity Income / Options':   +20,
      'Balanced / Target Date':    +20,
      'Investment Grade Bonds':    +6,
      'US Treasuries':             -4,
      'Municipal Bonds':           +13,
      'High Yield Bonds':          +58,
      'International Bonds':       +7,
      'Cash & Money Market':       0,
      'CDs':                       +2,
      'Real Estate':               +28,
      'Commodities & Real Assets': +19,
      'Crypto / Digital Assets':   0,
      'Long-Short Equity':         +12,
      'Multi-Strategy / Absolute Return': +12,
      'Private / Illiquid Alternatives': +5,
      'Structured Notes':          +10,
      'Annuities':                 0,
      'Other':                     +22,
    },
    takeaway: 'The best days in the market tend to arrive when things feel worst. Investors who sold near the 2008 bottom locked in their losses and missed this rally entirely — those who stayed invested began recovering almost immediately. Pair this scenario with the 2008 stress test to show clients both halves of the story.'
  },
  'bull2013': {
    label: 'Post-Crisis Bull (2013)',
    period: 'Jan 2013 – Dec 2013',
    duration: '12 months',
    recovery: 'N/A — sustained bull run',
    description: 'One of the strongest single-year equity rallies of the post-2008 recovery. The Federal Reserve\'s quantitative easing fueled broad risk-on appetite, with the S&P 500 returning over 32%.',
    bull: true,
    impacts: {
      'US Large Cap Equity':       +32,
      'US Mid Cap':                +34,
      'US Small Cap':              +38,
      'International Developed':   +23,
      'Emerging Markets':          -5,
      'Equity Income / Options':   +28,
      'Balanced / Target Date':    +16,
      'Investment Grade Bonds':    -2,
      'US Treasuries':             -8,
      'Municipal Bonds':           -3,
      'High Yield Bonds':          +7,
      'International Bonds':       -5,
      'Cash & Money Market':       0,
      'CDs':                       +1,
      'Real Estate':               +2,
      'Commodities & Real Assets': -8,
      'Crypto / Digital Assets':   +5500,
      'Long-Short Equity':         +15,
      'Multi-Strategy / Absolute Return': +5,
      'Private / Illiquid Alternatives': +10,
      'Structured Notes':          +12,
      'Annuities':                 0,
      'Other':                     +22,
    },
    takeaway: 'A powerful reminder of the cost of sitting on the sidelines. Equity-heavy portfolios thrived while bonds lagged. Diversified investors captured meaningful gains while still managing downside risk.'
  },
  'bull2017': {
    label: 'Low-Vol Bull (2017)',
    period: 'Jan 2017 – Dec 2017',
    duration: '12 months',
    recovery: 'N/A — sustained bull run',
    description: 'An unusually calm and consistent rally — the S&P 500 gained over 21% with record-low volatility and not a single 3% pullback all year. International and emerging markets led the way.',
    bull: true,
    impacts: {
      'US Large Cap Equity':       +22,
      'US Mid Cap':                +18,
      'US Small Cap':              +15,
      'International Developed':   +25,
      'Emerging Markets':          +37,
      'Equity Income / Options':   +16,
      'Balanced / Target Date':    +14,
      'Investment Grade Bonds':    +4,
      'US Treasuries':             +2,
      'Municipal Bonds':           +5,
      'High Yield Bonds':          +7,
      'International Bonds':       +10,
      'Cash & Money Market':       +1,
      'CDs':                       +1,
      'Real Estate':               +5,
      'Commodities & Real Assets': +6,
      'Crypto / Digital Assets':   +1400,
      'Long-Short Equity':         +16,
      'Multi-Strategy / Absolute Return': +5,
      'Private / Illiquid Alternatives': +9,
      'Structured Notes':          +10,
      'Annuities':                 0,
      'Other':                     +16,
    },
    takeaway: 'Nearly every asset class delivered positive returns — a rare rising-tide environment. International diversification was particularly rewarded. Annuities and cash provided stability but lagged the broad market significantly.'
  },
  'bull2021': {
    label: 'Post-COVID Boom (2021)',
    period: 'Jan 2021 – Dec 2021',
    duration: '12 months',
    recovery: 'N/A — pandemic rebound bull run',
    description: 'Fiscal stimulus, vaccine rollouts, and reopening euphoria drove one of the most powerful economic rebounds in history. Growth, tech, and crypto soared while supply chain pressures began building.',
    bull: true,
    impacts: {
      'US Large Cap Equity':       +29,
      'US Mid Cap':                +24,
      'US Small Cap':              +15,
      'International Developed':   +11,
      'Emerging Markets':          -3,
      'Equity Income / Options':   +26,
      'Balanced / Target Date':    +13,
      'Investment Grade Bonds':    -2,
      'US Treasuries':             -3,
      'Municipal Bonds':           +1,
      'High Yield Bonds':          +5,
      'International Bonds':       -2,
      'Cash & Money Market':       0,
      'CDs':                       0,
      'Real Estate':               +43,
      'Commodities & Real Assets': +27,
      'Crypto / Digital Assets':   +60,
      'Long-Short Equity':         +31,
      'Multi-Strategy / Absolute Return': +14,
      'Private / Illiquid Alternatives': +18,
      'Structured Notes':          +12,
      'Annuities':                 0,
      'Other':                     +20,
    },
    takeaway: 'A broad risk-on environment rewarded equities, real assets, and alternatives. Bonds were essentially flat to slightly negative as inflation expectations rose. Real estate and commodities were standout performers alongside equities.'
  }
};

// Long-duration Treasuries behave very differently from intermediate bonds
// (e.g. −33% in 2022, but a cushion in 2008/2020). Approximate total returns
// for a 20+ year Treasury index over each scenario window.
// Alternatives calibration (Dec 2026): Long-Short Equity uses AQR Long-Short Equity (QLEIX) calendar-year
// returns where they exist (2017, 2020, 2021, 2022); Multi-Strategy uses FS Multi-Strategy Alternatives
// (FSMSX) — 2021, 2022 actuals, 2020 = its max drawdown. Earlier periods (before the funds existed) are
// estimates. Private / Illiquid figures reflect reported (smoothed) NAVs and are estimates.
const LONG_TREASURY_IMPACTS = {
  '2008': +17, 'covid': +14, '2022': -33, 'dotcom': +32, 'stagflation': -28,
  'bull2009': -22, 'bull2013': -13, 'bull2017': +9, 'bull2021': -5
};
Object.entries(LONG_TREASURY_IMPACTS).forEach(([k, v]) => {
  if (STRESS_SCENARIOS[k]) STRESS_SCENARIOS[k].impacts['Long-Term Treasuries'] = v;
});

// Crypto in bull scenarios: Bitcoin's real gains in some years (+5,500% in 2013,
// +1,400% in 2017) would let even a small position dominate the result.
// Cap at a realistic level and say so on screen and in the printout.
const CRYPTO_BULL_CAP = 100;
Object.values(STRESS_SCENARIOS).forEach(sc => {
  const actual = sc.impacts['Crypto / Digital Assets'];
  if (sc.bull && actual > CRYPTO_BULL_CAP) {
    sc.impacts['Crypto / Digital Assets'] = CRYPTO_BULL_CAP;
    sc.takeaway += ` (Note: crypto is capped at +${CRYPTO_BULL_CAP}% in this scenario — Bitcoin's actual gain was roughly +${actual.toLocaleString('en-US')}%, which isn't a realistic planning assumption.)`;
  }
});

let _stActiveScenario = '2008';
let _stCustomResult = null;

// ── Income Bridge (stability cushion) ──
const STABLE_CATEGORIES = [
  'Cash & Money Market', 'CDs', 'US Treasuries', 'Long-Term Treasuries', 'Investment Grade Bonds',
  'Municipal Bonds', 'International Bonds', 'Annuities'
];
let _stDistAmount = '';      // persists across scenario tabs
let _stDistFreq   = 'monthly';
let _stBridgeData = null;    // computed per rendered scenario

function parseRecoveryYears(scenario) {
  if (!scenario || !scenario.recovery) return { years: null, label: null };
  const m = scenario.recovery.match(/(\d+(?:\.\d+)?)\s*(year|month)/i);
  if (!m) return { years: null, label: null };
  const n = parseFloat(m[1]);
  const isMonths = /month/i.test(m[2]);
  return { years: isMonths ? n / 12 : n, label: isMonths ? n + ' months' : n + (n === 1 ? ' year' : ' years') };
}

// ── Formatting helpers shared by the bridge visual ──
function _bridgeFmt$(n) { return '$' + Math.abs(Math.round(n)).toLocaleString('en-US'); }
function _bridgeTrim(y) { const s = Math.round(y * 10) / 10; return Number.isInteger(s) ? String(s) : s.toFixed(1); }
function _bridgeYearsLabel(y) {
  if (y == null) return '—';
  if (y >= 40) return '40+ years';
  if (y >= 10) return Math.round(y) + ' years';
  if (y >= 1)  { const s = _bridgeTrim(y); return s + (s === '1' ? ' year' : ' years'); }
  const m = Math.round(y * 12);
  return m + (m === 1 ? ' month' : ' months');
}
function _bridgeYearsShort(y) {
  if (y == null) return '—';
  if (y >= 40) return '40+ yr';
  if (y >= 10) return Math.round(y) + ' yr';
  if (y >= 1)  return _bridgeTrim(y) + ' yr';
  return Math.round(y * 12) + ' mo';
}

// Green / dark-orange / red resolver based on how far the client's bridge reaches.
// ratio = years the stable side can cover  ÷  years the market historically took to recover.
function bridgeStatus(ratio) {
  if (ratio == null || ratio >= 1.10) {
    return { key:'ok',    deck:'#1d7a50', deck2:'#16a34a', accent:'#1d7a50', pale:'#e9f6ef',
             sky1:'#eaf5ee', sky2:'#f7fbf8', label:'More than enough', tag:'Well prepared', icon:'✓' };
  }
  if (ratio >= 0.90) {
    return { key:'close', deck:'#c2410c', deck2:'#ea6a1f', accent:'#c2410c', pale:'#fdecdf',
             sky1:'#fdf0e6', sky2:'#fdf9f5', label:'Right on the edge', tag:'Barely reaches', icon:'!' };
  }
  return { key:'short',   deck:'#c0392b', deck2:'#e05242', accent:'#c0392b', pale:'#fdeaea',
           sky1:'#fdeeee', sky2:'#fdf8f8', label:'Short of what\'s needed', tag:'Falls short', icon:'✕' };
}

// One-time injection of the styles the bridge scene relies on (so it renders
// even if the host page's stylesheet is missing these rules).
function injectBridgeStyles() {
  if (document.getElementById('st-bridge-scene-styles')) return;
  const s = document.createElement('style');
  s.id = 'st-bridge-scene-styles';
  s.textContent = `
    .st-bridge-scene{width:100%;border-radius:14px;overflow:hidden;border:1px solid #e4e9f0;background:#fff;box-shadow:0 2px 12px rgba(20,40,70,.06)}
    .st-bridge-scene svg{display:block;width:100%;height:auto}
    .st-bridge-scene .deck-draw{stroke-dasharray:var(--len);stroke-dashoffset:var(--len);animation:stDeckDraw 1.1s cubic-bezier(.4,0,.2,1) forwards}
    @keyframes stDeckDraw{to{stroke-dashoffset:0}}
    .st-bridge-verdict{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:14px}
    .st-bridge-chip{display:inline-flex;align-items:center;gap:7px;font-size:.72rem;font-weight:800;letter-spacing:.02em;padding:7px 14px;border-radius:30px;color:#fff}
    .st-bridge-legend{display:flex;flex-wrap:wrap;gap:14px;margin-top:10px;font-size:.64rem;color:#5a6a80;font-weight:600}
    .st-bridge-legend span{display:inline-flex;align-items:center;gap:6px}
    .st-bridge-legend i{width:12px;height:12px;border-radius:3px;display:inline-block}
    @media print{.st-bridge-scene .deck-draw{animation:none;stroke-dashoffset:0}}
  `;
  document.head.appendChild(s);
}

/* Builds the SVG bridge scene as a stacked TWO-BAR comparison.
   Both bars share the same left origin (today) and the same time scale.
   Upper bar  = the client's calm-side bridge (status-colored), which extends
   PAST the lower bar when they have a surplus (overshoot on a compressed scale).
   Lower bar  = "what this downturn needed" (the underwater / recovery span).
   opts = { ratio, coverageYears, recoveryYears, recoveryLabel, coverageLabel,
            neededDollars, haveDollars, shortfallDollars, shortfallYears, st } */
let _stSceneSeq = 0;
function buildBridgeScene(opts) {
  const { ratio, coverageYears, recoveryYears, recoveryLabel, coverageLabel, st } = opts;
  const uid = 'brg' + (++_stSceneSeq);

  const W = 760, H = 208;
  const todayX = 96, rightX = 728;
  const span = rightX - todayX;

  // "Needed" bar length is a fixed, readable slice; surplus lives to the right.
  const neededFrac = 0.42;
  const neededEndX = todayX + span * neededFrac;
  const surplusW = rightX - neededEndX;

  const r = (ratio == null) ? 6 : ratio;
  const complete = r >= 1;

  // Client bar end: linear inside the needed span if short; compressed overshoot if long.
  let barEndX;
  if (r <= 1) barEndX = todayX + (neededEndX - todayX) * Math.max(r, 0.05);
  else        barEndX = neededEndX + surplusW * (1 - 1 / r);
  barEndX = Math.min(barEndX, rightX - 2);

  // Lane geometry
  const barH = 34;
  const cTop = 38, cBot = cTop + barH, cCY = cTop + barH / 2;   // client bar
  const nTop = 120, nBot = nTop + barH, nCY = nTop + barH / 2;  // needed bar
  const tickY = nBot + 8;

  const surplusYears = (recoveryYears != null && coverageYears > recoveryYears) ? coverageYears - recoveryYears : 0;
  const cushionLbl = surplusYears > 0 ? _bridgeYearsShort(surplusYears) : '';
  const multiple = (recoveryYears && recoveryYears > 0) ? coverageYears / recoveryYears : null;
  const multLbl = (multiple && multiple >= 1.5) ? (multiple >= 10 ? Math.round(multiple) : multiple.toFixed(1)) + '×' : null;

  // deck planks on the client bar (subtle)
  let planks = '';
  for (let x = todayX + 16; x < barEndX - 6; x += 22)
    planks += `<line x1="${x.toFixed(1)}" y1="${cTop+3}" x2="${x.toFixed(1)}" y2="${cBot-3}" stroke="#ffffff" stroke-width="1" opacity=".18"/>`;

  // water ripples on the needed bar
  let ripples = '';
  for (let x = todayX + 14; x < neededEndX - 8; x += 30)
    ripples += `<path d="M${x.toFixed(1)},${nCY} q6,-4 12,0 t12,0" fill="none" stroke="#ffffff" stroke-width="1.2" opacity=".33"/>`;

  // linear year ticks under the needed bar (honest: needed span is linear)
  let ticks = '';
  if (recoveryYears && recoveryYears >= 1.5) {
    const R = Math.round(recoveryYears), step = R > 6 ? 2 : 1;
    for (let t = 0; t <= R; t += step) {
      const x = todayX + (neededEndX - todayX) * (t / recoveryYears);
      ticks += `<line x1="${x.toFixed(1)}" y1="${tickY}" x2="${x.toFixed(1)}" y2="${tickY+6}" stroke="#b9c4d4" stroke-width="1"/>` +
               `<text x="${x.toFixed(1)}" y="${tickY+18}" text-anchor="middle" font-size="9.5" fill="#8494a8" font-weight="700">${t}y</text>`;
    }
  } else {
    ticks = `<text x="${todayX}" y="${tickY+18}" text-anchor="middle" font-size="9.5" fill="#8494a8" font-weight="700">now</text>` +
            `<text x="${neededEndX.toFixed(1)}" y="${tickY+18}" text-anchor="middle" font-size="9.5" fill="#8494a8" font-weight="700">${recoveryLabel||''}</text>`;
  }

  // cushion (surplus) or shortfall marker in the client lane
  let cushion = '', marker = '';
  if (complete && barEndX > neededEndX + 3) {
    let chev = '';
    for (let x = neededEndX + 14; x < barEndX - 8; x += 24)
      chev += `<path d="M${x.toFixed(1)},${cCY-6} l7,6 l-7,6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>`;
    cushion = `<rect x="${neededEndX.toFixed(1)}" y="${cTop}" width="${(barEndX-neededEndX).toFixed(1)}" height="${barH}" rx="7" fill="#12833f" opacity=".16"/>` + chev;
    const midC = (neededEndX + barEndX) / 2;
    marker =
      `<line x1="${neededEndX.toFixed(1)}" y1="${cBot+6}" x2="${barEndX.toFixed(1)}" y2="${cBot+6}" stroke="#12833f" stroke-width="1.5"/>` +
      `<line x1="${neededEndX.toFixed(1)}" y1="${cBot+2}" x2="${neededEndX.toFixed(1)}" y2="${cBot+10}" stroke="#12833f" stroke-width="1.5"/>` +
      `<line x1="${barEndX.toFixed(1)}" y1="${cBot+2}" x2="${barEndX.toFixed(1)}" y2="${cBot+10}" stroke="#12833f" stroke-width="1.5"/>` +
      `<g transform="translate(${midC.toFixed(1)},${cBot+24})"><rect x="-88" y="-12" width="176" height="22" rx="11" fill="#12833f"/>` +
      `<text x="0" y="4" text-anchor="middle" font-size="11" fill="#fff" font-weight="800">+${cushionLbl} beyond what's needed${multLbl?' · '+multLbl:''}</text></g>`;
  } else if (!complete) {
    const midG = (barEndX + neededEndX) / 2;
    marker =
      `<line x1="${barEndX.toFixed(1)}" y1="${cCY}" x2="${neededEndX.toFixed(1)}" y2="${cCY}" stroke="${st.accent}" stroke-width="2.5" stroke-dasharray="3 6" opacity=".9"/>` +
      `<g transform="translate(${midG.toFixed(1)},${cBot+24})"><rect x="-66" y="-12" width="132" height="22" rx="11" fill="${st.accent}"/>` +
      `<text x="0" y="4" text-anchor="middle" font-size="11" fill="#fff" font-weight="800">${opts.shortfallYears||''} short of it</text></g>`;
  }

  // end pill for the client bar
  const pillTxt = coverageLabel;
  const pillW = Math.max(74, pillTxt.length * 8 + 26);
  let pillX = Math.min(Math.max(barEndX, todayX + pillW/2), rightX - pillW/2);
  const endPill =
    `<g transform="translate(${pillX.toFixed(1)},${cCY})">` +
    `<rect x="${(-pillW/2).toFixed(1)}" y="-13" width="${pillW.toFixed(1)}" height="26" rx="13" fill="#fff" opacity=".92"/>` +
    `<text x="0" y="5" text-anchor="middle" font-size="12.5" fill="${st.deck}" font-weight="800">${pillTxt}</text></g>`;

  return `
  <div class="st-bridge-scene" role="img" aria-label="Comparison: the calm side of the portfolio covers ${coverageLabel}, versus the ${recoveryLabel||'recovery'} this downturn historically needed.">
  <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="'Work Sans',system-ui,sans-serif">
    <defs>
      <linearGradient id="${uid}-deck" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${st.deck}"/><stop offset="1" stop-color="${st.deck2}"/></linearGradient>
      <linearGradient id="${uid}-water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b8bb0"/><stop offset="1" stop-color="#3f6b8e"/></linearGradient>
    </defs>

    <!-- safe-ground tint behind the surplus stretch of the client bar -->
    ${complete && barEndX > neededEndX + 3 ? `<rect x="${neededEndX.toFixed(1)}" y="${cTop-8}" width="${(barEndX-neededEndX+2).toFixed(1)}" height="${barH+16}" rx="8" fill="#eaf6ee"/>` : ''}

    <!-- lane labels -->
    <text x="${todayX}" y="${cTop-12}" font-size="10.5" fill="#1b2b3a" font-weight="800">YOUR CALM-SIDE BRIDGE</text>
    <text x="${todayX}" y="${nTop-10}" font-size="10.5" fill="#3f6b8e" font-weight="800">WHAT THIS DOWNTURN NEEDED</text>

    <!-- client bridge bar -->
    <rect x="${todayX}" y="${cTop}" width="${(barEndX-todayX).toFixed(1)}" height="${barH}" rx="7" fill="url(#${uid}-deck)"/>
    <rect x="${todayX}" y="${cTop}" width="${(barEndX-todayX).toFixed(1)}" height="6" rx="3" fill="#fff" opacity=".25"/>
    ${planks}
    ${cushion}
    ${marker}
    ${endPill}

    <!-- needed (underwater) bar -->
    <rect x="${todayX}" y="${nTop}" width="${(neededEndX-todayX).toFixed(1)}" height="${barH}" rx="7" fill="url(#${uid}-water)"/>
    ${ripples}
    <g transform="translate(${neededEndX.toFixed(1)},${nCY})"><rect x="${(-((recoveryLabel||'').length*6.3+30)/2).toFixed(1)}" y="-12" width="${((recoveryLabel||'').length*6.3+30).toFixed(1)}" height="24" rx="12" fill="#fff" opacity=".9"/>
      <text x="0" y="4" text-anchor="middle" font-size="11.5" fill="#2f5a7a" font-weight="800">~${recoveryLabel||'—'}</text></g>

    <!-- TODAY origin -->
    <line x1="${todayX}" y1="${cTop-6}" x2="${todayX}" y2="${nBot+4}" stroke="#1b2b3a" stroke-width="2"/>
    <circle cx="${todayX}" cy="${cTop-6}" r="3.5" fill="#1b2b3a"/>

    <!-- "new highs" finish line linking both bars -->
    <line x1="${neededEndX.toFixed(1)}" y1="${cTop-6}" x2="${neededEndX.toFixed(1)}" y2="${nBot+4}" stroke="#2f8256" stroke-width="1.5" stroke-dasharray="2 4" opacity=".85"/>
    <path d="M${neededEndX.toFixed(1)},${cTop-6} l14,4 l-14,5 Z" fill="#2f8256"/>
    <text x="${(neededEndX+8).toFixed(1)}" y="${cTop-8}" font-size="9.5" fill="#2f8256" font-weight="700">new highs reached</text>

    ${ticks}
  </svg>
  </div>`;
}

function buildBridgeSection(assetImpacts, totalMV, scenario) {
  const fmt$ = _bridgeFmt$;
  let stableNow = 0;
  const stableRows = [];
  assetImpacts.forEach(a => {
    if (STABLE_CATEGORIES.includes(a.cat)) {
      stableNow += a.mv;
      stableRows.push({ cat: a.cat, mv: a.mv });
    }
  });
  const stablePct = totalMV > 0 ? (stableNow / totalMV * 100) : 0;
  const rec = parseRecoveryYears(scenario);
  _stBridgeData = { stableNow, stablePct, recoveryYears: rec.years, recoveryLabel: rec.label };

  // No stable assets at all — turn it into the planning conversation
  if (stableNow <= 0) {
    _stBridgeData = null;
    return `
    <div class="st-bridge">
      <div class="st-bridge-title">🛡️ The Calm Side of the Portfolio</div>
      <div class="st-bridge-sub">Every downturn eventually passes. The plan is to lean on the calm, stable side of the portfolio — cash, bonds, CDs, annuities — to keep the client's income steady while stocks recover, so nothing has to be sold at the bottom.</div>
      <div class="st-bridge-msg partial">This portfolio currently holds <strong>no allocation to stable assets</strong> (cash, money market, bonds, CDs, or annuities). In a scenario like this, income would have to be met by selling investments at depressed prices. That is the strongest reason to build a calm, stable side now, while markets are steady, so the client is prepared and reassured well before the next downturn arrives.</div>
    </div>`;
  }

  const rowsHTML = stableRows.sort((a,b) => b.mv - a.mv)
    .map(r => `${r.cat}: ${fmt$(r.mv)}`)
    .join(' &nbsp;·&nbsp; ');
  const recLbl = rec.label ? '~' + rec.label : 'the recovery';

  return `
    <div class="st-bridge">
      <div class="st-bridge-title">🛡️ The Calm Side of the Portfolio</div>
      <div class="st-bridge-sub">Downturns are unsettling, but they pass — and the client doesn't have to ride them out selling stocks at a low. This is the calm, stable side of the portfolio — valued as-is, with no growth assumed — and here's how far it could carry the client's income through the <strong>${recLbl}</strong> this market historically took to recover, while everything else has time to climb back.</div>

      <div class="st-scenario-header" style="margin-bottom:14px">
        <div class="st-stat-card" style="border-top:3px solid #16a34a;background:#fff">
          <div class="st-stat-label">Balance in Stable Assets</div>
          <div class="st-stat-value neutral">${fmt$(stableNow)}</div>
          <div class="st-stat-sub">cash · money market · bonds · CDs · annuities</div>
        </div>
        <div class="st-stat-card" style="border-top:3px solid #16a34a;background:#fff">
          <div class="st-stat-label">% of Portfolio</div>
          <div class="st-stat-value neutral">${stablePct.toFixed(0)}%</div>
          <div class="st-stat-sub">held in stable assets</div>
        </div>
        <div class="st-stat-card" style="border-top:3px solid var(--teal);background:#fff">
          <div class="st-stat-label">Bridge Needed</div>
          <div class="st-stat-value recovery">${rec.label ? '~' + (rec.years >= 1 ? Math.round(rec.years) + 'y' : Math.round(rec.years*12)+'mo') : '—'}</div>
          <div class="st-stat-sub">${rec.label ? 'to reach new highs' : 'recovery time'}</div>
        </div>
      </div>

      <div class="st-bridge-rows">${rowsHTML}</div>
      <div class="st-bridge-input-row">
        <label>💵 Client distributions:</label>
        <span style="font-size:.78rem;color:#3d6b52;font-weight:600">$</span>
        <input id="st-bridge-amt" type="number" step="100" min="0" placeholder="e.g. 4,000" value="${_stDistAmount}" oninput="updateStressBridge()">
        <select id="st-bridge-freq" onchange="updateStressBridge()">
          <option value="monthly" ${_stDistFreq === 'monthly' ? 'selected' : ''}>per month</option>
          <option value="annual" ${_stDistFreq === 'annual' ? 'selected' : ''}>per year</option>
        </select>
      </div>
      <div id="st-bridge-result"></div>
    </div>`;
}

function updateStressBridge() {
  const box = document.getElementById('st-bridge-result');
  if (!box || !_stBridgeData) return;
  injectBridgeStyles();
  const amtEl  = document.getElementById('st-bridge-amt');
  const freqEl = document.getElementById('st-bridge-freq');
  if (amtEl)  _stDistAmount = amtEl.value;
  if (freqEl) _stDistFreq   = freqEl.value;

  const fmt$ = _bridgeFmt$;
  const amt = parseFloat(_stDistAmount);
  const { stableNow, recoveryYears, recoveryLabel } = _stBridgeData;

  if (!amt || amt <= 0) {
    box.innerHTML = `<div class="st-bridge-msg info">Enter the client's regular distributions above to see whether their stable holdings alone could bridge them all the way through a downturn like this.</div>`;
    return;
  }

  const annual        = _stDistFreq === 'monthly' ? amt * 12 : amt;
  const coverageYears = stableNow / annual;
  const ratio         = recoveryYears ? coverageYears / recoveryYears : null;
  const st            = bridgeStatus(ratio);
  const coverageLabel = _bridgeYearsLabel(coverageYears);

  // Needed / have / gap in dollars and years
  const neededDollars   = recoveryYears ? annual * recoveryYears : null;
  const haveDollars     = stableNow;
  const gapDollars      = neededDollars != null ? haveDollars - neededDollars : null; // + surplus / − short
  const gapYears        = recoveryYears != null ? coverageYears - recoveryYears : null;
  const shortfallYears  = (gapYears != null && gapYears < 0) ? _bridgeYearsShort(-gapYears) : null;
  const shortfallDollars= (gapDollars != null && gapDollars < 0) ? fmt$(gapDollars) : null;

  const scene = recoveryYears ? buildBridgeScene({
    ratio, coverageYears, recoveryYears, recoveryLabel, coverageLabel,
    neededDollars, haveDollars,
    shortfallDollars, shortfallYears, st
  }) : '';

  // Plain-language verdict + supporting numbers
  let headline, msg;
  if (recoveryYears == null) {
    headline = 'A real cushion';
    msg = `At ${fmt$(annual)} per year, the stable side of the portfolio alone — with no growth assumed — could fund about <strong>${coverageLabel}</strong> of the client's income. That lets the rest of the portfolio ride out an extended downturn without being sold at the wrong time.`;
  } else if (st.key === 'ok') {
    const mult = recoveryYears > 0 ? coverageYears / recoveryYears : null;
    const multTxt = (mult && mult >= 1.5) ? ` — about <strong>${mult >= 10 ? Math.round(mult) : mult.toFixed(1)}× the bridge this event required</strong>` : '';
    const cushionTxt = gapYears > 0 ? ` That's roughly <strong>${_bridgeYearsShort(gapYears)} of cushion beyond</strong> the point the market reached new highs.` : '';
    headline = '✓ Well prepared to ride this out';
    msg = `At ${fmt$(annual)} a year, the stable assets alone could fund roughly <strong>${coverageLabel}</strong> of income with no growth at all${multTxt}, comfortably past the <strong>~${recoveryLabel}</strong> this market took to reach new highs.${cushionTxt} In a repeat of this, income could come entirely from the calm side of the portfolio while stocks are given time to recover — nothing would have to be sold at a low.`;
  } else if (st.key === 'close') {
    headline = 'Right on the edge';
    msg = `At ${fmt$(annual)} a year, the stable assets cover about <strong>${coverageLabel}</strong> — just about the <strong>~${recoveryLabel}</strong> this market took to recover. It works, but there's little room to spare. While markets are calm is the right time to talk about widening the bridge a little, so the client is never forced to sell stocks at the wrong moment.`;
  } else {
    headline = 'There\'s a gap';
    msg = `At ${fmt$(annual)} a year, the stable assets cover about <strong>${coverageLabel}</strong>, but this market historically took <strong>~${recoveryLabel}</strong> to reach new highs — leaving roughly <strong>${_bridgeYearsShort(-(gapYears))}</strong>${shortfallDollars ? ' (about ' + shortfallDollars + ')' : ''} where income would have to come from selling investments at depressed prices. That's exactly the risk we can address now, while markets are calm, by moving a bit more onto the stable side of the portfolio.`;
  }

  // Needed-vs-have readout cards
  const readout = recoveryYears ? `
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:14px">
      <div style="background:#f7f9fc;border:1px solid #e4e9f0;border-radius:10px;padding:11px 13px">
        <div style="font-size:.56rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#8494a8">Bridge needed</div>
        <div style="font-size:1.02rem;font-weight:800;color:#1b2b3a;margin-top:2px">${fmt$(neededDollars)}</div>
        <div style="font-size:.6rem;color:#6b7e96;margin-top:1px">${recoveryLabel} of income</div>
      </div>
      <div style="background:#f7f9fc;border:1px solid #e4e9f0;border-radius:10px;padding:11px 13px">
        <div style="font-size:.56rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#8494a8">Bridge you have</div>
        <div style="font-size:1.02rem;font-weight:800;color:${st.deck};margin-top:2px">${fmt$(haveDollars)}</div>
        <div style="font-size:.6rem;color:#6b7e96;margin-top:1px">covers ${coverageLabel}</div>
      </div>
      <div style="background:${st.pale};border:1px solid ${st.accent}33;border-radius:10px;padding:11px 13px">
        <div style="font-size:.56rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:${st.accent}">${gapDollars >= 0 ? 'Surplus' : 'Shortfall'}</div>
        <div style="font-size:1.02rem;font-weight:800;color:${st.accent};margin-top:2px">${gapDollars >= 0 ? '+' : '−'}${fmt$(gapDollars)}</div>
        <div style="font-size:.6rem;color:${st.accent};margin-top:1px">${gapYears >= 0 ? '+' : '−'}${_bridgeYearsShort(Math.abs(gapYears))} vs. needed</div>
      </div>
    </div>` : '';

  const chip = recoveryYears ? `
    <div class="st-bridge-verdict">
      <span class="st-bridge-chip" style="background:${st.deck}">${st.icon} ${st.label}</span>
      <span style="font-size:.7rem;color:#6b7e96;font-weight:600">Bridge covers ${coverageLabel} of a ~${recoveryLabel} recovery</span>
    </div>` : '';

  const legend = recoveryYears ? `
    <div class="st-bridge-legend">
      <span><i style="background:#1d7a50"></i> More than enough</span>
      <span><i style="background:#c2410c"></i> Right on the edge</span>
      <span><i style="background:#c0392b"></i> Short of what's needed</span>
    </div>` : '';

  box.innerHTML = scene + chip + readout +
    `<div class="st-bridge-msg ${st.key === 'ok' ? 'ok' : 'partial'}" style="margin-top:14px"><strong>${headline}.</strong> ${msg}</div>` +
    legend;
}


let _stRAData = null;
// ── Risk Alignment (portfolio risk score vs. manually-entered client tolerance) ──
let _stToleranceScore = '';

// Risk color scale (mirrors the analyzer's riskColor thresholds) so numbers match.
function _raRiskColor(s) {
  s = parseInt(s);
  if (isNaN(s)) return '#6b7e96';
  if (s <= 25) return '#2563a8';
  if (s <= 40) return '#22a06b';
  if (s <= 60) return '#6b7e96';
  if (s <= 75) return '#d4820a';
  return '#c0392b';
}

// Prefer the analyzer's displayed overall score (accounts for manual overrides & cash);
// fall back to a market-value-weighted average of the active holdings' risk scores.
function getPortfolioRiskScore() {
  const el = (typeof document !== 'undefined') ? document.getElementById('az-score') : null;
  if (el) {
    const v = parseInt((el.textContent || '').replace(/[^0-9]/g, ''));
    if (!isNaN(v) && v > 0) return v;
  }
  const hs = (typeof getActiveDDHoldings === 'function') ? getActiveDDHoldings() : [];
  let num = 0, den = 0;
  hs.forEach(h => {
    const mv = Math.abs(parseFloat(h.market_value) || 0);
    const rs = parseFloat(h.risk_score);
    if (mv > 0 && !isNaN(rs)) { num += rs * mv; den += mv; }
  });
  return den > 0 ? Math.round(num / den) : null;
}

function injectRAStyles() {
  if (typeof document === 'undefined' || document.getElementById('st-ra-styles')) return;
  const s = document.createElement('style');
  s.id = 'st-ra-styles';
  s.textContent = `
    .st-ra{margin-top:24px;background:#fff;border:1px solid #e4e9f0;border-radius:16px;padding:22px 24px;box-shadow:0 2px 14px rgba(20,40,70,.05)}
    .st-ra-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
    .st-ra-title{font-family:'Lora',serif;font-size:1.15rem;font-weight:700;color:var(--navy,#1b2b3a);display:flex;align-items:center;gap:9px}
    .st-ra-badge{font-size:.72rem;font-weight:800;letter-spacing:.04em;text-transform:uppercase;padding:7px 15px;border-radius:30px}
    .st-ra-cards{display:grid;grid-template-columns:1fr 1fr 1.7fr;gap:14px}
    .st-ra-mini{display:flex;justify-content:flex-end;margin:-6px 0 10px}
    .st-ra-link{border:0;background:none;padding:4px 2px;font-family:'Work Sans',sans-serif;font-size:.7rem;font-weight:600;color:#9aa8b8;cursor:pointer}
    .st-ra-link:hover{color:#b8893a;text-decoration:underline}
    .st-ra-cards.one{grid-template-columns:minmax(200px,260px) 1fr}
    @media(max-width:720px){.st-ra-cards.one{grid-template-columns:1fr}}
    .st-ra-add{display:flex;align-items:center;gap:14px;text-align:left;border:1.5px dashed #c9d3df;background:#fbfcfd;border-radius:12px;padding:16px 20px;cursor:pointer;font-family:'Work Sans',sans-serif;color:var(--navy,#1b2b3a);transition:border-color .15s,background .15s}
    .st-ra-add:hover{border-color:#cda561;background:#fffaf0}
    .st-ra-add strong{display:block;font-size:.88rem}
    .st-ra-add em{display:block;font-style:normal;font-size:.72rem;color:#8494a8;margin-top:2px}
    .st-ra-add-plus{flex:0 0 auto;width:34px;height:34px;border-radius:50%;background:#1b2b3a;color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.1rem}
    .st-ra-remove{margin-top:8px;border:0;background:none;color:#8494a8;font-size:.64rem;font-weight:700;cursor:pointer;font-family:'Work Sans',sans-serif}
    .st-ra-remove:hover{color:#c0392b}
    @media(max-width:720px){.st-ra-cards{grid-template-columns:1fr 1fr}.st-ra-narr{grid-column:1/-1}}
    .st-ra-card{background:#f8fafc;border:1px solid #eef2f7;border-radius:12px;padding:16px 18px;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}
    .st-ra-lbl{font-size:.62rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#8494a8;margin-bottom:6px}
    .st-ra-num{font-family:'Lora',serif;font-size:2.6rem;font-weight:700;line-height:1}
    .st-ra-sub{font-size:.66rem;color:#8494a8;margin-top:7px}
    .st-ra-input{font-family:'Lora',serif;font-size:2.6rem;font-weight:700;line-height:1;width:100%;max-width:120px;text-align:center;border:none;border-bottom:2px dashed #cfd8e3;background:transparent;padding:0 0 2px;color:#1b2b3a}
    .st-ra-input:focus{outline:none;border-bottom-color:var(--gold,#cda561)}
    .st-ra-input::-webkit-outer-spin-button,.st-ra-input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
    .st-ra-narr{text-align:left;align-items:flex-start;justify-content:center;font-size:.82rem;line-height:1.6;color:#3d4b5e;background:#fbfcfe}
    .st-ra-scale{margin-top:26px;padding:0 4px}
    .st-ra-barwrap{position:relative;height:12px;margin:34px 0 30px}
    .st-ra-bar{position:absolute;inset:0;border-radius:7px;background:linear-gradient(90deg,#2b6cb0 0%,#2f9e6b 33%,#e0b020 60%,#d4820a 78%,#c0392b 100%)}
    .st-ra-pin{position:absolute;top:-5px;width:3px;height:22px;background:#1b2b3a;border-radius:2px;transform:translateX(-50%)}
    .st-ra-mark{position:absolute;font-size:.68rem;font-weight:800;white-space:nowrap;transform:translateX(-50%)}
    .st-ra-mark.port{top:-30px;color:#1b2b3a}
    .st-ra-mark.port:after{content:'';position:absolute;left:50%;top:16px;width:2px;height:12px;background:currentColor;transform:translateX(-50%)}
    .st-ra-mark.tol{top:26px;color:#5a6a80}
    .st-ra-empty{font-size:.8rem;color:#8494a8;text-align:center;padding:8px 0 2px}
  `;
  document.head.appendChild(s);
}

// Tolerance comparison is optional: hidden until the advisor adds it (or a questionnaire/profile supplies it)
let _raTolShown = false;
let _raDismissedQuiz = null;
function _raRerender() {
  const azRA = document.getElementById('az-risk-align');
  if (azRA) { azRA.innerHTML = buildRiskAlignmentSection(); updateRiskAlignment(); }
}
function raShowTolerance() {
  _raTolShown = true; _raRerender();
  const el = document.getElementById('st-ra-tol'); if (el) el.focus();
}
function raHideTolerance() {
  _raTolShown = false; _stToleranceScore = '';
  _raDismissedQuiz = window._lastQuizResult || null;     // don't refill from the same questionnaire
  if (typeof _clientTolerance !== 'undefined' && _clientTolerance) { _clientTolerance = null; if (typeof cpAutoSaveTolerance === 'function') cpAutoSaveTolerance(); }
  _raRerender();
}

function buildRiskAlignmentSection() {
  injectRAStyles();
  const port = getPortfolioRiskScore();
  _stRAData = { port };
  if (port == null) { _stRAData = null; return ''; }
  let fromQuiz = false;
  if (_stToleranceScore === '' && window._lastQuizResult && window._lastQuizResult !== _raDismissedQuiz) { _stToleranceScore = String(window._lastQuizResult.score); fromQuiz = true; }
  const showTol = _raTolShown || _stToleranceScore !== '';
  if (!showTol) {
    // Hidden by default: just a small link (the portfolio score already shows in the banner above)
    return `<div class="st-ra-mini pb-no-export"><button class="st-ra-link" onclick="raShowTolerance()">＋ Add client's risk tolerance</button></div>`;
  }
  const q = window._lastQuizResult;
  const tolSub = (q && String(q.score) === String(_stToleranceScore))
    ? `from questionnaire${q.who ? ' · ' + q.who : ''} · ${q.date}`
    : 'manually entered target';
  const tolVal = _stToleranceScore !== '' ? ` value="${_stToleranceScore}"` : '';
  return `
    <div class="st-ra">
      <div class="st-ra-head">
        <div class="st-ra-title">🎯 Risk Alignment</div>
        <div class="st-ra-badge" id="st-ra-badge" style="display:none"></div>
      </div>
      <div class="st-ra-cards">
        <div class="st-ra-card">
          <div class="st-ra-lbl">Portfolio Risk Score</div>
          <div class="st-ra-num" style="color:${_raRiskColor(port)}">${port}</div>
          <div class="st-ra-sub">what they own today</div>
        </div>
        <div class="st-ra-card">
          <div class="st-ra-lbl">Client Risk Tolerance</div>
          <input id="st-ra-tol" class="st-ra-input" type="number" min="1" max="99" step="1" placeholder="—"${tolVal} oninput="updateRiskAlignment()">
          <div class="st-ra-sub">${tolSub}</div>
          <button class="st-ra-remove pb-no-export" onclick="raHideTolerance()" title="Hide the tolerance comparison">✕ Remove tolerance</button>
        </div>
        <div class="st-ra-card st-ra-narr" id="st-ra-narr">Enter the client's risk tolerance score (from the questionnaire) to compare it against what their portfolio is actually taking on.</div>
      </div>
      <div class="st-ra-scale" id="st-ra-scale"></div>
    </div>`;
}

function updateRiskAlignment() {
  if (typeof document === 'undefined' || !_stRAData) return;
  injectRAStyles();
  const tolEl = document.getElementById('st-ra-tol');
  if (tolEl) {
    _stToleranceScore = tolEl.value;
    if (typeof cpNoteManualTolerance === 'function') cpNoteManualTolerance(tolEl.value);
  }
  const port = _stRAData.port;
  const tol = parseInt(_stToleranceScore);
  const badge = document.getElementById('st-ra-badge');
  const narr = document.getElementById('st-ra-narr');
  const scale = document.getElementById('st-ra-scale');

  if (isNaN(tol) || tol < 1) {
    if (badge) badge.style.display = 'none';
    if (narr) narr.innerHTML = "Enter the client's risk tolerance score (from the questionnaire) to compare it against what their portfolio is actually taking on.";
    if (scale) scale.innerHTML = '';
    return;
  }

  const delta = port - tol;              // + = portfolio riskier than tolerance
  const mag = Math.abs(delta);
  let col, pale, badgeTxt, msg;

  if (mag <= 5) {
    col = '#1d7a50'; pale = '#e9f6ef';
    badgeTxt = 'In Line With Tolerance';
    msg = `The portfolio's risk is <strong>well aligned</strong> with the client's stated tolerance of ${tol}. What they own matches how much risk they've told you they're comfortable taking — a good place to confirm the plan and move on.`;
  } else if (delta > 5) {
    if (delta > 15) { col = '#c0392b'; pale = '#fdeaea'; }
    else            { col = '#c2410c'; pale = '#fdecdf'; }
    badgeTxt = `${delta} pts Above Tolerance`;
    msg = `The portfolio is taking <strong>${delta} points more risk</strong> than the client's stated tolerance of ${tol}. In a sharp downturn it may fall further than they're emotionally prepared for — a strong, objective starting point for a rebalancing conversation.`;
  } else {
    col = '#2563a8'; pale = '#e8f0fa';
    badgeTxt = `${mag} pts Below Tolerance`;
    msg = `The portfolio is carrying <strong>${mag} points less risk</strong> than the client's stated tolerance of ${tol}. That's a comfortable, conservative place to be — though it's worth confirming they aren't leaving long-term growth on the table relative to what they're willing to accept.`;
  }

  if (badge) {
    badge.style.display = '';
    badge.textContent = badgeTxt;
    badge.style.color = col;
    badge.style.background = pale;
  }
  if (narr) narr.innerHTML = msg;

  if (scale) {
    const pPort = Math.max(0, Math.min(100, port));
    const pTol = Math.max(0, Math.min(100, tol));
    scale.innerHTML =
      `<div class="st-ra-barwrap">
        <div class="st-ra-bar"></div>
        <div class="st-ra-mark port" style="left:${pPort}%;color:${_raRiskColor(port)}">Portfolio ${port}</div>
        <div class="st-ra-pin" style="left:${pTol}%"></div>
        <div class="st-ra-mark tol" style="left:${pTol}%">Tolerance ${tol}</div>
      </div>`;
  }
}

function exportStressTest(btn) {
  const contentEl = document.getElementById('st-scenario-content');
  if (!contentEl || !contentEl.innerHTML.trim()) return;
  if (btn) btn.innerHTML = '⏳ Opening...';

  const scenario = _stActiveScenario === 'custom' ? null : STRESS_SCENARIOS[_stActiveScenario];
  const scenarioLabel = scenario ? scenario.label : 'Custom Scenario';

  // Clone the rendered scenario and strip interactive elements for print
  const clone = contentEl.cloneNode(true);
  clone.querySelectorAll('.st-bridge-input-row, .st-bridge-msg.info, .st-custom-grid, .st-run-btn, .st-modal-close, .st-print-btn').forEach(el => el.remove());
  if (_stActiveScenario === 'custom') {
    const first = clone.firstElementChild;
    if (first && !first.id && !first.className) first.remove(); // instruction text
  }
  // Static distribution line in place of the input row
  const amt = parseFloat(_stDistAmount);
  const bridge = clone.querySelector('.st-bridge');
  const resultDiv = clone.querySelector('#st-bridge-result');
  if (amt > 0 && bridge && resultDiv) {
    const line = document.createElement('div');
    line.style.cssText = 'margin-top:14px;padding-top:12px;border-top:1px dashed #cfe6d8;font-size:.75rem;font-weight:700;color:#14432e';
    line.textContent = '💵 Client distributions: $' + Math.round(amt).toLocaleString('en-US') + (_stDistFreq === 'monthly' ? ' per month' : ' per year');
    bridge.insertBefore(line, resultDiv);
  }
  clone.querySelectorAll('.st-asset-bar-fill').forEach(el => { el.style.transition = 'none'; });

  // Resolve CSS variables to literal values (same palette as the main export)
  const allCSS = collectAllCSS();
  const resolvedCSS = allCSS
    .replace(/var\(--navy-panel\)/g,  '#141e28')
    .replace(/var\(--navy-mid\)/g,    '#202e3b')
    .replace(/var\(--navy-light\)/g,  '#2d3f4f')
    .replace(/var\(--navy\)/g,        '#1b2b3a')
    .replace(/var\(--gold-light\)/g,  '#dbb97a')
    .replace(/var\(--gold-pale\)/g,   '#f5eed8')
    .replace(/var\(--gold\)/g,        '#cda561')
    .replace(/var\(--cream\)/g,       '#f9f7f3')
    .replace(/var\(--white\)/g,       '#ffffff')
    .replace(/var\(--slate-lt\)/g,    '#a8b8cc')
    .replace(/var\(--slate\)/g,       '#6b7e96')
    .replace(/var\(--green-pale\)/g,  '#e6f4ed')
    .replace(/var\(--green\)/g,       '#1d7a50')
    .replace(/var\(--blue-pale\)/g,   '#e8f0fa')
    .replace(/var\(--blue\)/g,        '#2563a8')
    .replace(/var\(--amber\)/g,       '#d4820a')
    .replace(/var\(--red\)/g,         '#c0392b')
    .replace(/var\(--border-dark\)/g, 'rgba(255,255,255,.1)')
    .replace(/var\(--border\)/g,      '#dde4ef')
    .replace(/var\(--text\)/g,        '#1a2a3a');

  const fontLink = document.querySelector('link[href*="fonts.googleapis"]');
  const fontTag  = fontLink ? fontLink.outerHTML : '';
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const subLine = scenario ? scenario.period + ' · ' + scenario.duration : 'Advisor-defined assumptions';

  const doc = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Portfolio Stress Test — ${scenarioLabel}</title>
${fontTag}
<style>${resolvedCSS}</style>
<style>
  html, body { background:#ffffff !important; margin:0; }
  body { padding:36px 44px; font-family:'Work Sans', sans-serif; max-width:840px; margin:0 auto; }
  .stx-letterhead { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:3px solid #1b2b3a; padding-bottom:14px; margin-bottom:8px; }
  .stx-firm { font-family:'Lora', serif; font-size:1.25rem; font-weight:700; color:#1b2b3a; }
  .stx-firm-sub { font-size:.6rem; letter-spacing:.14em; text-transform:uppercase; color:#cda561; font-weight:700; margin-top:2px; }
  .stx-date { font-size:.68rem; color:#6b7e96; text-align:right; }
  .stx-title-block { margin:18px 0 20px; }
  .stx-doc-title { font-family:'Lora', serif; font-size:1.5rem; font-weight:700; color:#1b2b3a; }
  .stx-doc-sub { font-size:.72rem; color:#6b7e96; margin-top:4px; }
  .stx-footer { margin-top:28px; border-top:1px solid #dde4ef; padding-top:14px; font-size:.6rem; color:#6b7e96; line-height:1.7; }
  .st-asset-bar-fill { transition:none !important; }
  @media print {
    body { padding:0; }
    * { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .st-bridge, .st-takeaway, .st-scenario-header { break-inside:avoid; }
  }
</style>
</head>
<body>
  <div class="stx-letterhead">
    <div>
      <div class="stx-firm">Capital Planning Wealth Management</div>
      <div class="stx-firm-sub">Portfolio Stress Test</div>
    </div>
    <div class="stx-date">Prepared ${date}</div>
  </div>
  <div class="stx-title-block">
    <div class="stx-doc-title">${scenarioLabel}</div>
    <div class="stx-doc-sub">${subLine}</div>
  </div>
  ${clone.innerHTML}
  <div class="stx-footer">
    <strong>Disclosure:</strong> This stress test is for illustrative and advisory discussion purposes only. Estimates are based on historical asset class index returns; actual portfolio performance will vary. It does not constitute a formal suitability determination, investment advice, or a guarantee of future results. Securities and advisory services offered through LPL Financial, Member FINRA/SIPC. Capital Planning Wealth Management and LPL Financial are separate entities.
  </div>
  <script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 450); });<\/script>
</body>
</html>`;

  try {
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const tab  = window.open(url, '_blank');
    if (tab) {
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      if (btn) btn.innerHTML = '✓ Print dialog opened';
    } else {
      // Popup blocked — download as HTML instead
      const a = document.createElement('a');
      a.href = url; a.download = 'Stress-Test-' + scenarioLabel.replace(/[^a-zA-Z0-9]+/g, '-') + '.html';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (btn) btn.innerHTML = '✓ Downloaded — open & print';
    }
  } catch (e) {
    alert('Please allow popups for this page and try again.');
  }
  setTimeout(() => { if (btn) btn.innerHTML = '📄 Save as PDF / Print'; }, 4000);
}
function openStressTest() {
  const overlay = document.getElementById('st-modal-overlay');
  if (!overlay) return;
  overlay.classList.add('open');
  switchScenario('2008');
}

function closeStressTest() {
  document.getElementById('st-modal-overlay')?.classList.remove('open');
}

function closeStressModal(e) {
  if (e.target === document.getElementById('st-modal-overlay')) closeStressTest();
}

function switchScenario(key) {
  _stActiveScenario = key;
  // Update tabs
  document.querySelectorAll('.st-tab').forEach(t => t.classList.remove('active'));
  const tabs = document.querySelectorAll('.st-tab');
  const keys = ['2008','covid','2022','dotcom','stagflation','bull2009','bull2013','bull2017','bull2021','custom'];
  const idx = keys.indexOf(key);
  if (tabs[idx]) tabs[idx].classList.add('active');

  if (key === 'custom') {
    renderCustomScenario();
  } else {
    renderScenario(key);
  }
}

function computeScenarioImpact(scenarioKey) {
  const scenario = STRESS_SCENARIOS[scenarioKey];
  const holdings = getActiveDDHoldings();
  const totalMV = holdings.reduce((s,h) => s + (parseFloat(h.market_value)||0), 0);
  if (totalMV === 0) return null;

  // Tally by sub-category
  const cats = {};
  holdings.forEach(h => {
    const mv  = parseFloat(h.market_value) || 0;
    const cat = inferSubCategory(h);
    cats[cat] = (cats[cat] || 0) + mv;
  });

  // Weighted drawdown
  let weightedDrawdown = 0;
  const assetImpacts = [];

  Object.entries(cats).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]).forEach(([cat, mv]) => {
    const impact = scenario.impacts[cat] ?? scenario.impacts['Other'] ?? -25;
    const weight = mv / totalMV;
    weightedDrawdown += weight * impact;
    assetImpacts.push({ cat, mv, pct: mv/totalMV*100, impact });
  });

  const dollarImpact = totalMV * (weightedDrawdown / 100);
  return {
    totalMV,
    drawdownPct: weightedDrawdown,
    dollarImpact,
    assetImpacts,
    scenario
  };
}

function renderScenario(key) {
  const content = document.getElementById('st-scenario-content');
  if (!content) return;
  const result = computeScenarioImpact(key);

  if (!result) {
    content.innerHTML = '<p style="color:var(--slate);font-size:.8rem">Load a portfolio first to run stress tests.</p>';
    return;
  }

  const { totalMV, drawdownPct, dollarImpact, assetImpacts, scenario } = result;
  const isBull = scenario.bull === true || drawdownPct > 0;
  const fmt$ = n => '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
  const endValue = totalMV + dollarImpact;
  const gainLossSign = dollarImpact >= 0 ? '+' : '−';

  // Accent color flips for bull vs bear
  const accentColor   = isBull ? '#16a34a' : '#c0392b';
  const accentBg      = isBull ? '#e6f4ed' : '#fde8e8';
  const scenarioBadge = isBull
    ? `<span style="font-size:.58rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#16a34a;padding:3px 10px;background:#e6f4ed;border-radius:20px">📈 Bull Market</span>`
    : `<span style="font-size:.58rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#c0392b;padding:3px 10px;background:#fde8e8;border-radius:20px">📉 Bear Market</span>`;

  // Asset impact bars — max bar = largest absolute impact; skip absurd crypto outliers for scale
  const cappedImpacts = assetImpacts.map(a => ({...a, impactForScale: Math.min(Math.abs(a.impact), 100)}));
  const maxAbs = Math.max(...cappedImpacts.map(a => a.impactForScale), 1);
  const barsHTML = assetImpacts.map((a, i) => {
    const barWidth = (Math.min(Math.abs(a.impact), 100) / maxAbs * 100).toFixed(1);
    const barColor = a.impact >= 0 ? '#16a34a' : (a.impact > -20 ? '#e67e22' : '#c0392b');
    const sign = a.impact >= 0 ? '+' : '';
    const displayPct = Math.abs(a.impact) > 999 ? sign + a.impact.toLocaleString() + '%' : sign + a.impact + '%';
    const dollarContribution = a.mv * (a.impact / 100);
    const dollarStr = (dollarContribution >= 0 ? '+' : '−') + fmt$(dollarContribution);
    return `<div class="st-asset-row">
      <div>
        <div class="st-asset-label">${a.cat}</div>
        <div class="st-asset-weight">${a.pct.toFixed(0)}% of portfolio</div>
      </div>
      <div class="st-asset-bar-bg">
        <div class="st-asset-bar-fill" style="width:0%;background:${barColor}" data-w="${barWidth}"></div>
      </div>
      <div class="st-asset-figs">
        <div class="st-asset-pct ${a.impact >= 0 ? 'pos' : 'neg'}">${displayPct}</div>
        <div class="st-asset-dollar">${dollarStr}</div>
      </div>
    </div>`;
  }).join('');

  const stat1Label = isBull ? 'Estimated Gain'        : 'Estimated Drawdown';
  const stat1Value = isBull ? '+' + drawdownPct.toFixed(1) + '%' : drawdownPct.toFixed(1) + '%';
  const stat1Class = isBull ? 'gain' : 'loss';
  const stat2Label = isBull ? 'Estimated Dollar Gain'  : 'Estimated Dollar Loss';
  const stat2Value = isBull ? '+' + fmt$(dollarImpact) : '−' + fmt$(dollarImpact);
  const stat3Label = isBull ? 'Market Character'       : 'Historical Recovery';
  const stat3Value = isBull ? scenario.duration        : scenario.recovery;
  const stat3Sub   = isBull ? scenario.period          : 'for diversified portfolios';
  const bridgeHTML = isBull ? '' : buildBridgeSection(assetImpacts, totalMV, scenario);
  if (isBull) _stBridgeData = null;

  content.innerHTML = `
    <div style="margin-bottom:18px;display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px">
      <div>
        <div style="font-size:.95rem;font-weight:700;color:var(--navy);font-family:'Lora',serif;margin-bottom:4px">${scenario.label}</div>
        <div style="font-size:.7rem;color:var(--slate)">${scenario.period} · ${scenario.duration}</div>
      </div>
      ${scenarioBadge}
    </div>
    <div style="font-size:.75rem;color:var(--slate);margin-bottom:18px;line-height:1.6">${scenario.description}</div>

    <div class="st-scenario-header">
      <div class="st-stat-card" style="border-top:3px solid ${accentColor}">
        <div class="st-stat-label">${stat1Label}</div>
        <div class="st-stat-value ${stat1Class}">${stat1Value}</div>
        <div class="st-stat-sub">vs. current value</div>
      </div>
      <div class="st-stat-card" style="border-top:3px solid ${accentColor}">
        <div class="st-stat-label">${stat2Label}</div>
        <div class="st-stat-value ${stat1Class}">${stat2Value}</div>
        <div class="st-stat-sub">portfolio value → ${fmt$(endValue)}</div>
      </div>
      <div class="st-stat-card" style="border-top:3px solid var(--teal)">
        <div class="st-stat-label">${stat3Label}</div>
        <div class="st-stat-value recovery">${stat3Value}</div>
        <div class="st-stat-sub">${stat3Sub}</div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;flex-wrap:wrap;gap:4px">
      <div style="font-size:.62rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--slate)">What Drove the Result</div>
      <div style="font-size:.6rem;color:var(--slate-lt)">weighting · scenario move · dollar impact</div>
    </div>
    <div class="st-asset-grid">${barsHTML}</div>

    <div class="st-takeaway" style="border-left:3px solid ${accentColor}"><strong>Key Takeaway:</strong> ${scenario.takeaway}</div>
    ${bridgeHTML}
    <div style="font-size:.6rem;color:var(--slate);margin-top:12px;line-height:1.5">* Estimates based on historical asset class index returns. Actual portfolio performance will vary. This analysis is for illustrative and advisory discussion purposes only and does not constitute investment advice.</div>
  `;

  // Animate bars
  setTimeout(() => {
    content.querySelectorAll('.st-asset-bar-fill').forEach(el => {
      el.style.width = el.dataset.w + '%';
    });
  }, 60);
  updateStressBridge();
}

function renderCustomScenario() {
  const content = document.getElementById('st-scenario-content');
  if (!content) return;

  content.innerHTML = `
    <div style="font-size:.8rem;color:var(--slate);margin-bottom:20px;line-height:1.6">
      Define your own scenario by setting estimated returns for each asset class. Use negative numbers for losses (e.g. -20) and positive for gains (e.g. +5).
    </div>
    <div class="st-custom-grid" id="st-custom-inputs">
      ${Object.keys(STRESS_SCENARIOS['2008'].impacts).map(cat => `
        <div class="st-custom-field">
          <label>${cat}</label>
          <input type="number" id="custom-${cat.replace(/[^a-zA-Z0-9]/g,'_')}" value="-20" min="-100" max="100" placeholder="e.g. -25">
        </div>`).join('')}
    </div>
    <button class="st-run-btn" onclick="runCustomScenario()">▶ Run Custom Scenario</button>
    <div id="st-custom-result" style="margin-top:24px"></div>
  `;
}

function runCustomScenario() {
  const holdings = getActiveDDHoldings();
  const totalMV = holdings.reduce((s,h) => s + (parseFloat(h.market_value)||0), 0);
  if (totalMV === 0) return;

  const cats = {};
  holdings.forEach(h => {
    const mv  = parseFloat(h.market_value) || 0;
    const cat = inferSubCategory(h);
    cats[cat] = (cats[cat] || 0) + mv;
  });

  let weightedDrawdown = 0;
  const assetImpacts = [];

  Object.entries(cats).filter(([,v]) => v > 0).sort((a,b) => b[1]-a[1]).forEach(([cat, mv]) => {
    const inputId = 'custom-' + cat.replace(/[^a-zA-Z0-9]/g,'_');
    const el = document.getElementById(inputId);
    const impact = el ? (parseFloat(el.value) || 0) : -20;
    const weight = mv / totalMV;
    weightedDrawdown += weight * impact;
    assetImpacts.push({ cat, mv, pct: mv/totalMV*100, impact });
  });

  const dollarImpact = totalMV * (weightedDrawdown / 100);
  const endValue = totalMV + dollarImpact;
  const fmt$ = n => '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
  const maxAbs = Math.max(...assetImpacts.map(a => Math.abs(a.impact)), 1);

  const barsHTML = assetImpacts.map(a => {
    const barWidth = (Math.abs(a.impact) / maxAbs * 100).toFixed(1);
    const barColor = a.impact >= 0 ? '#16a34a' : (a.impact > -20 ? '#e67e22' : '#c0392b');
    const sign = a.impact >= 0 ? '+' : '';
    const dollarContribution = a.mv * (a.impact / 100);
    const dollarStr = (dollarContribution >= 0 ? '+' : '−') + fmt$(dollarContribution);
    return `<div class="st-asset-row">
      <div>
        <div class="st-asset-label">${a.cat}</div>
        <div class="st-asset-weight">${a.pct.toFixed(0)}% of portfolio</div>
      </div>
      <div class="st-asset-bar-bg">
        <div class="st-asset-bar-fill" style="width:0%;background:${barColor}" data-w="${barWidth}"></div>
      </div>
      <div class="st-asset-figs">
        <div class="st-asset-pct ${a.impact >= 0 ? 'pos' : 'neg'}">${sign}${a.impact.toFixed(0)}%</div>
        <div class="st-asset-dollar">${dollarStr}</div>
      </div>
    </div>`;
  }).join('');

  const customBridgeHTML = weightedDrawdown < 0 ? buildBridgeSection(assetImpacts, totalMV, null) : '';
  if (weightedDrawdown >= 0) _stBridgeData = null;
  const result = document.getElementById('st-custom-result');
  result.innerHTML = `
    <div class="st-scenario-header" style="margin-bottom:20px">
      <div class="st-stat-card">
        <div class="st-stat-label">Estimated Drawdown</div>
        <div class="st-stat-value ${weightedDrawdown < 0 ? 'loss' : 'recovery'}">${weightedDrawdown > 0 ? '+' : ''}${weightedDrawdown.toFixed(1)}%</div>
      </div>
      <div class="st-stat-card">
        <div class="st-stat-label">Estimated ${dollarImpact < 0 ? 'Loss' : 'Gain'}</div>
        <div class="st-stat-value ${dollarImpact < 0 ? 'loss' : 'recovery'}">${dollarImpact < 0 ? '−' : '+'}${fmt$(dollarImpact)}</div>
        <div class="st-stat-sub">portfolio → ${fmt$(endValue)}</div>
      </div>
      <div class="st-stat-card">
        <div class="st-stat-label">Holdings Analyzed</div>
        <div class="st-stat-value neutral">${assetImpacts.length}</div>
        <div class="st-stat-sub">asset categories</div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;flex-wrap:wrap;gap:4px">
      <div style="font-size:.62rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--slate)">What Drove the Result</div>
      <div style="font-size:.6rem;color:var(--slate-lt)">weighting · scenario move · dollar impact</div>
    </div>
    <div class="st-asset-grid">${barsHTML}</div>
    ${customBridgeHTML}
    <div style="font-size:.6rem;color:var(--slate);margin-top:12px;line-height:1.5">* Custom scenario using your defined inputs. For illustrative and advisory discussion purposes only.</div>
  `;

  setTimeout(() => {
    result.querySelectorAll('.st-asset-bar-fill').forEach(el => {
      el.style.width = el.dataset.w + '%';
    });
  }, 60);
  updateStressBridge();
}



function copyEmailText(btn) {
  const subject = btn.dataset.subject || '';
  const body = decodeURIComponent(btn.dataset.body || '');
  const full = subject ? 'Subject: ' + subject + '\n\n' + body : body;
  navigator.clipboard.writeText(full).then(() => {
    btn.textContent = '✓ Copied!';
    btn.classList.add('copied');
    setTimeout(() => { btn.innerHTML = '📋 Copy Email'; btn.classList.remove('copied'); }, 2200);
  }).catch(() => {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = full; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    btn.textContent = '✓ Copied!';
    btn.classList.add('copied');
    setTimeout(() => { btn.innerHTML = '📋 Copy Email'; btn.classList.remove('copied'); }, 2200);
  });
}

function resetAnalyzer() {
  uploadedFile = null; uploadedFileData = null;
  _ddOpen = false; _ddExcluded = new Set(); _ddNarrativeGenerated = false; _raTolShown = false; _raDismissedQuiz = null;
  document.getElementById('ua-file-name').textContent = '';
  document.getElementById('file-input').value = '';
  document.getElementById('btn-analyze').disabled = true;
  document.getElementById('upload-area').style.display = '';
  document.getElementById('analyzing-state').style.display = 'none';
  document.getElementById('az-results').style.display = 'none';
  document.getElementById('az-results').innerHTML = '';
}
