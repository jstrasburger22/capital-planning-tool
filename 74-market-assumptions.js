/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — market assumptions (Portfolio Analytics)
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// LONG-TERM MARKET ASSUMPTIONS used by Portfolio Analytics in the Proposal Builder.
// Edit the numbers below to change the simulation — no other file needs to change.
//
//   ret   = expected average annual return, % (before fees, nominal)
//   vol   = annual volatility (standard deviation), %
//   group = which correlation family the asset belongs to (see CORRELATIONS)
//   yld   = typical income yield, % (asset-class average, for the estimated portfolio yield)
//
// Defaults are deliberately moderate/conservative long-term figures. Have them
// reviewed (e.g. against LPL's capital market assumptions) and update `reviewed`.
// ══════════════════════════════════════════════════════════════════════
const MARKET_ASSUMPTIONS = {
  reviewed: '2026-12-01',
  inflation: 2.5,              // used for 'after inflation' figures (advisor can change per proposal)
  riskFree: 3.0,               // cash rate used for Sharpe / Sortino ratios
  classes: {
    'US Large Cap Equity':       { ret: 7.0, vol: 16, group: 'equity', yld: 1.3 },
    'US Mid Cap':                { ret: 7.5, vol: 18, group: 'equity', yld: 1.5 },
    'US Small Cap':              { ret: 8.0, vol: 21, group: 'equity', yld: 1.4 },
    'International Developed':   { ret: 7.0, vol: 17, group: 'equity', yld: 3.0 },
    'Emerging Markets':          { ret: 8.0, vol: 23, group: 'equity', yld: 2.8 },
    'Equity Income / Options':   { ret: 6.0, vol: 12, group: 'equity', yld: 7.0 },
    'Real Estate':               { ret: 6.5, vol: 19, group: 'equity', yld: 3.8 },
    'Balanced / Target Date':    { ret: 5.8, vol: 10, group: 'balanced', yld: 2.5 },
    'Structured Notes':          { ret: 5.0, vol:  9, group: 'balanced', yld: 0 },
    'Investment Grade Bonds':    { ret: 4.5, vol:  6, group: 'bond', yld: 4.6 },
    'US Treasuries':             { ret: 4.0, vol:  5, group: 'bond', yld: 4.0 },
    'Long-Term Treasuries':      { ret: 4.5, vol: 13, group: 'bond', yld: 4.6 },
    'Municipal Bonds':           { ret: 3.8, vol:  5, group: 'bond', yld: 3.4 },
    'International Bonds':       { ret: 4.0, vol:  7, group: 'bond', yld: 3.5 },
    'High Yield Bonds':          { ret: 6.0, vol: 10, group: 'credit', yld: 7.0 },
    'Cash & Money Market':       { ret: 3.0, vol:  1, group: 'cash', yld: 3.0 },
    'CDs':                       { ret: 3.5, vol:  1, group: 'cash', yld: 3.5 },
    'Annuities':                 { ret: 4.0, vol:  1, group: 'cash', yld: 0 },
    'Commodities & Real Assets': { ret: 4.5, vol: 17, group: 'real', yld: 0 },
    'Crypto / Digital Assets':   { ret: 8.0, vol: 60, group: 'crypto', yld: 0 },
    // Alternatives — calibrated to the firm's alt funds' fact sheets (9/30/2026); forward-looking, so below recent history
    'Long-Short Equity':         { ret: 6.5, vol: 13, group: 'ls',   yld: 0.5 },   // e.g. QLEIX: ~50% net equity exposure, ~17% historical vol
    'Multi-Strategy / Absolute Return': { ret: 5.0, vol: 4, group: 'ms', yld: 2.5 }, // e.g. FSMSX: 2.7% std dev, beta 0.10, 5-yr 5.0%
    'Private / Illiquid Alternatives':  { ret: 7.0, vol: 12, group: 'priv', yld: 4.0 }, // private credit/RE/PE; vol is de-smoothed (reported NAVs look calmer)
    'Other':                     { ret: 6.0, vol: 14, group: 'equity', yld: 1.5 },
  }
};

// Correlation between families (and within a family, for different assets).
const CORRELATIONS = {
  equity:   { equity: 0.85, balanced: 0.90, bond: 0.10, credit: 0.65, cash: 0.00, real: 0.35, crypto: 0.40, ls: 0.40, ms: 0.50, priv: 0.60 },
  balanced: {               balanced: 0.90, bond: 0.45, credit: 0.60, cash: 0.00, real: 0.30, crypto: 0.30, ls: 0.45, ms: 0.50, priv: 0.60 },
  bond:     {                               bond: 0.75, credit: 0.35, cash: 0.10, real: 0.00, crypto: 0.00, ls: 0.00, ms: 0.15, priv: 0.10 },
  credit:   {                                           credit: 0.80, cash: 0.00, real: 0.30, crypto: 0.25, ls: 0.35, ms: 0.50, priv: 0.60 },
  cash:     {                                                         cash: 0.90, real: 0.00, crypto: 0.00, ls: 0.00, ms: 0.00, priv: 0.00 },
  real:     {                                                                     real: 0.70, crypto: 0.20, ls: 0.25, ms: 0.20, priv: 0.50 },
  crypto:   {                                                                                 crypto: 0.90, ls: 0.20, ms: 0.15, priv: 0.20 },
  ls:       {                                                                                               ls: 0.70, ms: 0.40, priv: 0.35 },   // long-short equity
  ms:       {                                                                                                         ms: 0.60, priv: 0.40 },   // multi-strategy / absolute return
  priv:     {                                                                                                                   priv: 0.80 },   // private / illiquid
};
