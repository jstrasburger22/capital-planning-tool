/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Fund Ideas settings + confirmed expense ratios
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// CONFIRMED EXPENSE RATIOS (net, %). These always win over estimated figures
// and show as "Confirmed" in the Fund Ideas panel. Add one line per fund, e.g.
//     'VTI':  0.03,
//     'AGTHX': 0.59,
// Check against the fund company / Morningstar / ClientWorks before adding.
// ══════════════════════════════════════════════════════════════════════
const FUND_EXPENSE_RATIOS = {
};

// When is a fund's cost worth flagging? (net expense ratio, %)
// A holding is flagged when it costs more than the limit for its kind of fund,
// OR when an alternative saves at least MIN_SAVINGS_PCT.
const FUND_IDEAS_SETTINGS = {
  reviewed: '2026-12-01',
  highCostLimits: {
    'Index / passive equity': 0.20,
    'Active US equity':       0.75,
    'Active international':   0.90,
    'Bond fund':              0.55,
    'Alternative / other':    1.25,
  },
  MIN_SAVINGS_PCT: 0.15,
  MAX_FUNDS: 60,          // largest funds sent per request
};
