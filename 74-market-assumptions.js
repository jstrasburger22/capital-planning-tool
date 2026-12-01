/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Monte Carlo market assumptions
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// LONG-TERM MARKET ASSUMPTIONS used by the Monte Carlo in the Proposal Builder.
// Edit the numbers below to change the simulation — no other file needs to change.
//
//   ret   = expected average annual return, % (before fees, nominal)
//   vol   = annual volatility (standard deviation), %
//   group = which correlation family the asset belongs to (see CORRELATIONS)
//
// Defaults are deliberately moderate/conservative long-term figures. Have them
// reviewed (e.g. against LPL's capital market assumptions) and update `reviewed`.
// ══════════════════════════════════════════════════════════════════════
const MARKET_ASSUMPTIONS = {
  reviewed: '2026-12-01',
  inflation: 2.5,              // default for growing withdrawals (advisor can change per proposal)
  classes: {
    'US Large Cap Equity':       { ret: 7.0, vol: 16, group: 'equity'   },
    'US Mid Cap':                { ret: 7.5, vol: 18, group: 'equity'   },
    'US Small Cap':              { ret: 8.0, vol: 21, group: 'equity'   },
    'International Developed':   { ret: 7.0, vol: 17, group: 'equity'   },
    'Emerging Markets':          { ret: 8.0, vol: 23, group: 'equity'   },
    'Equity Income / Options':   { ret: 6.0, vol: 12, group: 'equity'   },
    'Real Estate':               { ret: 6.5, vol: 19, group: 'equity'   },
    'Balanced / Target Date':    { ret: 5.8, vol: 10, group: 'balanced' },
    'Structured Notes':          { ret: 5.0, vol:  9, group: 'balanced' },
    'Investment Grade Bonds':    { ret: 4.5, vol:  6, group: 'bond'     },
    'US Treasuries':             { ret: 4.0, vol:  5, group: 'bond'     },
    'Long-Term Treasuries':      { ret: 4.5, vol: 13, group: 'bond'     },
    'Municipal Bonds':           { ret: 3.8, vol:  5, group: 'bond'     },
    'International Bonds':       { ret: 4.0, vol:  7, group: 'bond'     },
    'High Yield Bonds':          { ret: 6.0, vol: 10, group: 'credit'   },
    'Cash & Money Market':       { ret: 3.0, vol:  1, group: 'cash'     },
    'CDs':                       { ret: 3.5, vol:  1, group: 'cash'     },
    'Annuities':                 { ret: 4.0, vol:  1, group: 'cash'     },
    'Commodities & Real Assets': { ret: 4.5, vol: 17, group: 'real'     },
    'Crypto / Digital Assets':   { ret: 8.0, vol: 60, group: 'crypto'   },
    'Other':                     { ret: 6.0, vol: 14, group: 'equity'   },
  }
};

// Correlation between families (and within a family, for different assets).
const CORRELATIONS = {
  equity:   { equity: 0.85, balanced: 0.90, bond: 0.10, credit: 0.65, cash: 0.00, real: 0.35, crypto: 0.40 },
  balanced: {               balanced: 0.90, bond: 0.45, credit: 0.60, cash: 0.00, real: 0.30, crypto: 0.30 },
  bond:     {                               bond: 0.75, credit: 0.35, cash: 0.10, real: 0.00, crypto: 0.00 },
  credit:   {                                           credit: 0.80, cash: 0.00, real: 0.30, crypto: 0.25 },
  cash:     {                                                         cash: 0.90, real: 0.00, crypto: 0.00 },
  real:     {                                                                     real: 0.70, crypto: 0.20 },
  crypto:   {                                                                                 crypto: 0.90 },
};
