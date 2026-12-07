/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Single stock/ETF analyzer, scoring engine v2, ticker scoring tables
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══ SINGLE STOCK ANALYZER ══


function renderStockResult(d) {
  const s = parseFloat(d.risk_score)||50;
  const col = riskColor(s);
  const el  = document.getElementById('stock-results');
  el.style.display = 'block';
  document.getElementById('stock-analyzing').style.display = 'none';
  el.innerHTML = `
    <div class="sr-hero">
      <div>
        <div class="sr-ticker">${d.ticker||''}</div>
        <div class="sr-name">${d.name||d.ticker||''}</div>
        <div class="sr-type">${d.type||''}</div>
      </div>
      <div class="az-score-circle"><div class="az-score-num" style="color:${col}">${Math.round(s)}</div><div class="az-score-lbl">Risk Score</div></div>
    </div>
    <div class="sr-metrics">
      <div class="sr-metric"><div class="sr-mlbl">Risk Level</div><div class="sr-mval" style="color:${col}">${d.risk_level||riskLevelLabel(s)}</div></div>
      <div class="sr-metric"><div class="sr-mlbl">Expense Ratio</div><div class="sr-mval">${d.expense_ratio||'—'}</div></div>
      <div class="sr-metric"><div class="sr-mlbl">Dividend Yield</div><div class="sr-mval">${d.dividend_yield||'—'}</div></div>
      <div class="sr-metric"><div class="sr-mlbl">AUM</div><div class="sr-mval">${d.aum||'—'}</div></div>
      <div class="sr-metric"><div class="sr-mlbl">Risk Score</div><div class="sr-mval" style="color:${col}">${Math.round(s)} / 100</div></div>
    </div>
    ${d.description ? '<div class="sr-analysis" style="margin-bottom:12px">' + d.description + '</div>' : ''}
    ${d.analysis    ? '<div class="sr-analysis">' + d.analysis + '</div>' : ''}
    ${d._src ? '<div style="margin-top:10px;font-size:.68rem;color:var(--slate)">Score source: <strong>' + (SCORE_SRC_LABELS[d._src] || d._src) + '</strong>' + (d._src === 'ai' ? ' — not yet in the verified table; confirm before using with clients.' : '') + '</div>' : ''}`;
}

// ══ TICKER SCORING ══
// ── TICKER SCORE DATABASE ──
// Scores are Nitrogen (Riskalyze) calibrated 0-100. Last reviewed: 2026-03.
// Session cache: unknown tickers scored via web search are cached for the session.
// Refresh cycle: stale entries (6+ months) are re-verified on next lookup.

const TICKER_SCORE_META = {
  version: '2026.11',
  reviewed: '2026-11-24',   // Scoring engine v2: verified table first, Treasury funds by duration
  // Set to true to force re-verify ALL tickers via web (use every ~6 months)
  forceRefresh: false
};

// In-session cache for web-looked-up scores (persists across analyses in same session)
const _sessionScoreCache = {};
const _sessionScoreDates = {};

function cacheScore(ticker, score) {
  _sessionScoreCache[ticker.toUpperCase()] = score;
  _sessionScoreDates[ticker.toUpperCase()] = Date.now();
}
function getCachedScore(ticker) {
  const t = ticker.toUpperCase();
  return _sessionScoreCache[t] !== undefined ? _sessionScoreCache[t] : null;
}

// ══════════════════════════════════════════════════════════════════════
// HOLDING_OVERRIDES — single source of truth for tickers whose names
// were reassigned after the AI's training cutoff. Applied everywhere:
// CSV parse, batch AI scoring, PDF/image AI path, and single-stock search.
// Add new entries here and they automatically propagate to all paths.
// ══════════════════════════════════════════════════════════════════════
const HOLDING_OVERRIDES = {
  SPCX: { name: 'SpaceX',                              type: 'Large Cap Stock'  },
  ANT:  { name: 'Anthropic, PBC',                      type: 'Large Cap Stock'  },
  'BRK.B': { name: 'Berkshire Hathaway Inc. Class B', type: 'Large Cap Stock' },
  MU:   { name: 'Micron Technology, Inc.', type: 'Large Cap Stock' },
  RMBS: { name: 'Rambus Inc.', type: 'Mid Cap Stock' },
  CLS:  { name: 'Celestica Inc.', type: 'Large Cap Stock' },
  NBIS: { name: 'Nebius Group N.V.', type: 'Large Cap Stock' },
  IREN: { name: 'IREN Limited', type: 'Mid Cap Stock' },
  WULF: { name: 'TeraWulf Inc.', type: 'Mid Cap Stock' },
  MARA: { name: 'MARA Holdings, Inc.', type: 'Mid Cap Stock' },
  BE:   { name: 'Bloom Energy Corporation', type: 'Large Cap Stock' },
  PLUG: { name: 'Plug Power Inc.', type: 'Small Cap Stock' },
  SOUN: { name: 'SoundHound AI, Inc.', type: 'Mid Cap Stock' },
  ONDS: { name: 'Ondas Holdings Inc.', type: 'Small Cap Stock' },
  PATH: { name: 'UiPath, Inc.', type: 'Mid Cap Stock' },
  DVLT: { name: 'Datavault AI Inc.', type: 'Micro Cap Stock' },
  SPRC: { name: 'SciSparc Ltd.', type: 'Micro Cap Stock' },
  MELI: { name: 'MercadoLibre, Inc.', type: 'Large Cap Stock' },
  DASH: { name: 'DoorDash, Inc.', type: 'Large Cap Stock' },
  EA:   { name: 'Electronic Arts Inc.', type: 'Large Cap Stock' },
  NOK:  { name: 'Nokia Oyj (ADR)', type: 'International Stock (ADR)' },
  HSBC: { name: 'HSBC Holdings plc (ADR)', type: 'International Stock (ADR)' },
  XP:   { name: 'XP Inc.', type: 'Emerging Markets Stock' },
  DOCS: { name: 'Doximity, Inc.', type: 'Mid Cap Stock' },
  DV:   { name: 'DoubleVerify Holdings, Inc.', type: 'Small Cap Stock' },
  SGRY: { name: 'Surgery Partners, Inc.', type: 'Small Cap Stock' },
  WHR:  { name: 'Whirlpool Corporation', type: 'Mid Cap Stock' },
  JBLU: { name: 'JetBlue Airways Corporation', type: 'Small Cap Stock' },
  AAL:  { name: 'American Airlines Group Inc.', type: 'Mid Cap Stock' },
  EQT:  { name: 'EQT Corporation', type: 'Large Cap Stock' },
  RRC:  { name: 'Range Resources Corporation', type: 'Mid Cap Stock' },
  BTG:  { name: 'B2Gold Corp.', type: 'Mid Cap Stock' },
  CDE:  { name: 'Coeur Mining, Inc.', type: 'Mid Cap Stock' },
  HL:   { name: 'Hecla Mining Company', type: 'Mid Cap Stock' },
  NVD:  { name: 'GraniteShares 2x Short NVDA Daily ETF', type: 'Inverse ETF' },
  TSLL: { name: 'Direxion Daily TSLA Bull 2X Shares', type: 'Leveraged ETF' },
  TSLG: { name: 'Leverage Shares 2X Long TSLA Daily ETF', type: 'Leveraged ETF' },
  MSTZ: { name: 'T-Rex 2X Inverse MSTR Daily Target ETF', type: 'Inverse ETF' },
  SNXX: { name: 'Tradr 2X Long SNDK Daily ETF', type: 'Leveraged ETF' },
  SOXS: { name: 'Direxion Daily Semiconductor Bear 3X Shares', type: 'Inverse ETF' },
  KORU: { name: 'Direxion Daily South Korea Bull 3X Shares', type: 'Leveraged ETF' },
  QID:  { name: 'ProShares UltraShort QQQ', type: 'Inverse ETF' },
  RWM:  { name: 'ProShares Short Russell2000', type: 'Inverse ETF' },
  SPDN: { name: 'Direxion Daily S&P 500 Bear 1X Shares', type: 'Inverse ETF' },
  SKHY: { name: 'SK hynix Inc.', type: 'Large Cap Stock' },
  CIFR: { name: 'Cipher Digital Inc.', type: 'Small Cap Stock' },
  BITB: { name: 'Bitwise Bitcoin ETF', type: 'Crypto ETF (Bitcoin)' },
  BITW: { name: 'Bitwise 10 Crypto Index ETF', type: 'Crypto ETF (Index)' },
  ETHW: { name: 'Bitwise Ethereum ETF', type: 'Crypto ETF (Ether)' },
  BSOL: { name: 'Bitwise Solana Staking ETF', type: 'Crypto ETF (Solana)' },
  XRP:  { name: 'Bitwise XRP ETF', type: 'Crypto ETF (XRP)' },
  BWOW: { name: 'Bitwise Dogecoin ETF', type: 'Crypto ETF (Dogecoin)' },
  CLNK: { name: 'Bitwise Chainlink ETF', type: 'Crypto ETF (Chainlink)' },
  BAVA: { name: 'Bitwise Avalanche ETF', type: 'Crypto ETF (Avalanche)' },
  NRR:  { name: 'Bitwise NEAR ETF', type: 'Crypto ETF (NEAR)' },
  BHYP: { name: 'Bitwise Hyperliquid ETF', type: 'Crypto ETF (Hyperliquid)' },
  BITQ: { name: 'Bitwise Crypto Industry Innovators ETF', type: 'Crypto Equity ETF' },
  OWNB: { name: 'Bitwise Bitcoin Standard Corporations ETF', type: 'Crypto Equity ETF' },
  BITC: { name: 'Bitwise Trendwise Bitcoin & Treasuries Rotation ETF', type: 'Crypto / Treasury Rotation ETF' },
  BPRO: { name: 'Bitwise Proficio Currency Debasement ETF', type: 'Gold, Miners & Digital Asset Blend ETF' },
  PURR: { name: 'Hyperliquid Strategies Inc.',          type: 'Small Cap Stock'  },
  PUR:  { name: 'Defiance 2X Long PURR ETF',            type: 'Leveraged ETF'    },
  SPCU: { name: 'Defiance 2X Long SpaceX ETF',          type: 'Leveraged ETF'    },
  LOFF: { name: 'Direxion Daily SpaceX Bull 2X ETF',    type: 'Leveraged ETF'    },
  SPCF: { name: 'ProShares Ultra SpaceX ETF',           type: 'Leveraged ETF'    },
  SSPC: { name: 'Leverage Shares 2x Short SPCX ETF',    type: 'Leveraged ETF'    },
  SPCH: { name: 'Leverage Shares 2x Long SPCX ETF',     type: 'Leveraged ETF'    },
  CRWV: { name: 'CoreWeave Inc.',                        type: 'Large Cap Stock'  },
  CRCL: { name: 'Circle Internet Group Inc.',            type: 'Mid Cap Stock'    },
  QNT:  { name: 'Quantinuum Inc.',                       type: 'Small Cap Stock'  },
  CBALX:{ name: 'Columbia Balanced Fund',               type: 'Balanced Fund'    },
};

// Apply HOLDING_OVERRIDES to a single holding object in-place.
// Only overwrites name/type when the current name looks like a raw ticker
// (blank, matches ticker symbol, or is a known stale label).
const STALE_NAMES = new Set([
  'THE ACQUIRERS FUND','ACQUIRERS FUND','ROUNDHILL CAT ETF','CAT ETF',
  'SPAC AND NEW ISSUE ETF','THE SPAC AND NEW ISSUE ETF',
  'CALVERT BALANCED FUND CLASS A','CALVERT BALANCED FUND',
  'COLUMBIA BALANCED FUND CLASS A',
]);
function applyHoldingOverride(h) {
  const t = (h.ticker || '').toUpperCase().trim();
  if (!t || !HOLDING_OVERRIDES[t]) return;
  const ov = HOLDING_OVERRIDES[t];
  const curName = (h.name || '').trim().toUpperCase();
  const isBlankOrRaw = !h.name || curName === t || curName === '' || STALE_NAMES.has(curName);
  if (isBlankOrRaw) h.name = ov.name;
  if (!h.type || STALE_NAMES.has(curName)) h.type = ov.type;
}
// TICKER_SCORES now lives in 45-ticker-scores.js (+ ticker-scores.json for firm approvals)


// ── Client-name extraction from account labels ──
// Used by both the analyzer and the proposal builder to pre-hint the AI about the
// portfolio owner(s), so titles don't come back as "Client Portfolio" or worse.
// Handles: individual accounts ("Byron - SWM IRA"), joint accounts with both names
// visible ("Byron & Liz - SWM JTWROS", "Byron and Liz - SWM Brokerage"), and rejects
// generic labels like "Joint - SWM Brokerage" that don't identify a real person.
const NAME_TOKEN_BLACKLIST = new Set([
  // Registration types
  'Joint','Jtwros','Jtten','Ttee','Ttees','Trust','Estate','Household',
  'Individual','Brokerage','Account','Roth','Ira','Sep','Simple',
  'Custodian','Uma','Ugma','Utma','Living','Family','Revocable','Irrevocable',
  // Column headers from common CSV formats
  'Value','Amount','Total','Cash','Market','Description','Asset',
  'Sector','Class','Date','Cost','Price','Units','Fund','Money',
  // Firm/product identifiers that occasionally sit in the label slot
  'Swm','Lpl','Advisor'
]);

function extractClientFirstNames(text) {
  if (!text) return [];
  const names = [];
  const seen = new Set();
  // Dual-name pattern first (more specific): "X & Y - SWM" / "X and Y - SWM"
  const dualRe = /(?:^|[\r\n,])\s*([A-Z][a-z]+)[ ]+(?:&|And|and)[ ]+([A-Z][a-z]+)(?:[ ]+[A-Z][a-z]+)?[ ]*[-–—][ ]*SWM\b/g;
  for (const m of text.matchAll(dualRe)) {
    for (const cand of [m[1], m[2]]) {
      if (!NAME_TOKEN_BLACKLIST.has(cand) && !seen.has(cand)) {
        seen.add(cand); names.push(cand);
      }
    }
  }
  // Single-name pattern: "X - SWM" (optionally "X Y - SWM" for first+last)
  const singleRe = /(?:^|[\r\n,])\s*([A-Z][a-z]+)(?:[ ]+[A-Z][a-z]+)?[ ]*[-–—][ ]*SWM\b/g;
  for (const m of text.matchAll(singleRe)) {
    const cand = m[1];
    if (!NAME_TOKEN_BLACKLIST.has(cand) && !seen.has(cand)) {
      seen.add(cand); names.push(cand);
    }
  }
  return names;
}

function buildClientNameHint(fileContent) {
  try {
    const flatText = (fileContent || []).map(b => b.text || '').join(' ');
    const uniqueNames = extractClientFirstNames(flatText);
    if (uniqueNames.length === 1) {
      return `The client's name is "${uniqueNames[0]}". Use "${uniqueNames[0]}'s Portfolio" as the portfolio_name. `;
    } else if (uniqueNames.length >= 2) {
      const joined = uniqueNames.slice(0, 2).join(' & ');
      return `The clients are ${uniqueNames.join(' and ')}. Use "${joined}'s Portfolio" as the portfolio_name. `;
    }
  } catch(e) {}
  return '';
}


const STRUCTURED_ISSUERS = [
  'jpmorgan','jp morgan','morgan stanley','goldman sachs','goldman','citigroup','citi',
  'barclays','bnp','ubs','deutsche bank','hsbc','wells fargo','bank of america',
  'credit suisse','nomura','cibc','rbc','macquarie','stifel','raymond james',
  'mizuho','mufg','sumitomo','natixis'
];
const STRUCTURED_KEYWORDS = [
  'structured note','market linked','market-linked','principal protected',
  'autocall','buffer note','barrier note','reverse convertible','equity linked',
  'index linked','medium term note','mtn','contingent','phoenix note',
  'trigger','lnkd','linked','note lkd','fin llc','note due','cap note',
  'floored','participation note','absolute return'
];
const BOND_KEYWORDS   = ['corporate bond','municipal bond','muni bond',' bond due ',' % due ','agency bond','callable bond'];
const CD_KEYWORDS     = ['certificate of deposit','brokered cd','callable cd'];

function isCusip(str) {
  const s = (str||'').trim().replace(/\s/g,'');
  if (s.length < 6 || s.length > 9) return false;
  const hasLetter = /[A-Z]/i.test(s);
  const hasDigit  = /[0-9]/.test(s);
  if (hasLetter && !hasDigit && s.length <= 5) return false;
  if (hasLetter && hasDigit && s.length >= 6) return true;
  if (!hasLetter && hasDigit && s.length >= 6) return true;
  return false;
}

// ══════════════════════════════════════════════════════════════════════
// SCORING ENGINE v2 — Nov 2026
// One resolver is used by EVERY module (analyzer, add-account, single
// ticker, proposal builder) so the same holding always gets the same score.
//
// Order of precedence:
//   1. Advisor manual override            (h._manualOverride)
//   2. Verified TICKER_SCORES table       (known tickers always win)
//   3. Rule-based classification          (cash, annuities, CDs, individual
//                                           bonds, Treasury funds by duration,
//                                           structured notes)
//   4. Session cache / AI estimate
//   5. Fallback 50                        (flagged in Score Check)
//
// Every resolved holding is tagged h._src = 'manual'|'table'|'rule'|'ai'|'fallback'
// so the Score Check panel can show exactly where each number came from.
//
// FIRM RULES KEPT: cash / money market / CDs / fixed & indexed annuities = 5,
// individual US Treasury securities = 5, variable annuities = 50,
// structured notes = 30.
// CHANGED: Treasury & government bond FUNDS are no longer forced to 5 —
// they are scored by duration (T-bill 5 · short 14 · intermediate 27 · long 37).
// ══════════════════════════════════════════════════════════════════════

const _FUND_WORDS_RE = /\b(etf|etfs|fund|funds|index|portfolio|ishares|vanguard|spdr|schwab|fidelity|invesco|pimco|blackrock|admiral|investor|instl|institutional|shares|shs|class [a-z0-9]|cl [a-z])\b/i;
const _COUPON_RE     = /\d+(?:\.\d+)?\s?%/;
const _TSY_WORD_RE   = /\b(treasury|treasuries|treas|t-bills?|tbills?|t bill|t-notes?|t-bonds?|strips|us govt|u\.s\. govt|united states govt|government|govt)\b/i;
const _FOREIGN_GOV_RE= /\b(canada|canadian|mexico|mexican|japan|brazil|germany|german|france|french|italy|spain|australia|province|provincial|republic of|kingdom of|sovereign|intl|international|global|world|emerging|ex-us|ex us|foreign)\b/i;
const _AGENCY_RE     = /\b(fnma|fhlmc|fhlb|ffcb|freddie mac|fannie mae|federal home loan|federal farm credit|ginnie mae|gnma|tennessee valley)\b/i;
const _HY_RE         = /\b(high yield|hi yld|hi-yld|junk|subordinated|jr sub|pik|convertible|conv)\b/i;

// Phrases that only show up on structured products. Generic words that used to
// misfire ("linked" → inflation-linked bond funds, "absolute return",
// "contingent", "floored", "mtn") were removed.
const _STRUCT_STRONG = [
  'structured note','structured product','market linked','market-linked','principal protected',
  'capital protected','autocall','auto-call','auto call','buffer note','buffered note',
  'barrier note','reverse convertible','reverse exchangeable','equity linked','equity-linked',
  'index linked note','index-linked note','contingent coupon','contingent income',
  'contingent interest','trigger','lnkd','lkd to','note lkd','linked to','participation note','phoenix note','phoenix autocall',
  'enhanced participation','cap note','capped note','dual directional','digital note',
  'callable yield note','leveraged note','absolute return note'
];

function _isTradableTicker(t) { return /^[A-Z]{1,5}(\.[A-Z])?$/.test(t || '') && t !== 'CASH'; }

// Does this holding look like a pooled fund (ETF / mutual fund) rather than an
// individual security?
function _looksLikeFund(h) {
  const t    = (h.ticker || '').trim().toUpperCase();
  const name = h.name || '';
  const txt  = name + ' ' + (h.type || '');
  // Coupon / maturity descriptors mean an individual bond or note, not a fund
  if (_COUPON_RE.test(name) || /\b(due|dtd|b\/e|matures?|maturity)\b/i.test(name)) return false;
  if (_FUND_WORDS_RE.test(txt)) return true;
  if (/^[A-Z]{4}X$/.test(t) && !/XX$/.test(t)) return true;   // mutual fund ticker convention
  return false;
}

// Years until the latest future date found in a bond description
function _yearsToMaturity(txt) {
  const cy = new Date().getFullYear();
  const years = [];
  (txt.match(/\b(?:19|20)\d{2}\b/g) || []).forEach(y => years.push(+y));
  let m;
  const reDate = /\b\d{1,2}\/\d{1,2}\/(\d{2,4})\b/g;
  while ((m = reDate.exec(txt))) { let y = +m[1]; if (y < 100) y += 2000; years.push(y); }
  const rePacked = /%\s*(\d{2})(\d{2})(\d{2})\b/g;              // LPL style "3.250% 022326" = MMDDYY
  while ((m = rePacked.exec(txt))) years.push(2000 + +m[3]);
  const future = years.filter(y => y >= cy && y <= cy + 60);
  return future.length ? Math.max(...future) - cy : null;
}

// Individual (non-Treasury) bonds: short paper stays at the firm's 10;
// longer maturities and high-yield credit score higher.
function _individualBondScore(combined, rawName) {
  const yrs = _yearsToMaturity(rawName + ' ' + combined);
  let s = (yrs == null) ? 10 : yrs <= 3 ? 10 : yrs <= 7 ? 13 : yrs <= 12 ? 17 : 22;
  if (_HY_RE.test(combined)) s += 14;
  return s;
}

// Treasury / government bond FUNDS scored by duration (matches the verified table:
// SGOV 5 · SHY 15 · VGSH 14 · IEF 28 · VGIT 26 · TLT 35 · VGLT 35 · EDV 40)
function _treasuryFundDuration(s) {
  s = (s || '').toLowerCase();
  if (/\b(bills?|ultra[- ]?short|floating|float)\b|0-3 ?mo|0-3 month|1-3 month|0-1 year|money market/.test(s))
    return { score: 5,  label: 'Treasury Bill / Floating Rate Fund' };
  if (/\btips\b|inflation/.test(s))
    return /\bshort\b|0-5|1-5/.test(s) ? { score: 20, label: 'Short-Term TIPS Fund' } : { score: 28, label: 'TIPS Fund' };
  if (/\b(long|extended|zero coupon|strips)\b|20\+|25\+|10\+|10-20|20-30|25-30/.test(s))
    return { score: 37, label: 'Long-Term Treasury Fund' };
  if (/\b(intermediate|interm|int-term)\b|3-7|3-10|5-10|7-10/.test(s))
    return { score: 27, label: 'Intermediate Treasury Fund' };
  if (/\bshort\b|short-term|1-3|0-5|1-5/.test(s))
    return { score: 14, label: 'Short-Term Treasury Fund' };
  return { score: 26, label: 'Government Bond Fund' };
}

function _isIndividualTreasury(h, combined) {
  if (!_TSY_WORD_RE.test(combined) || _FOREIGN_GOV_RE.test(combined)) return false;
  if (_looksLikeFund(h)) return false;
  if (/money market|\bmmf\b|sweep/.test(combined)) return false;
  // "...digital asset treasury company" etc. — a stock, not a Treasury
  if (/\b(stock|equity|common|adr|inc|corp|company|holdings)\b/.test(combined) && !_COUPON_RE.test(h.name || '')) return false;
  const t = (h.ticker || '').replace(/\s/g, '');
  return _COUPON_RE.test(h.name || '') ||
         /\b(bills?|notes?|nts|bonds?|bds|strips|tips)\b/.test(combined) ||
         /^912/.test(t) ||                                   // Treasury CUSIPs start with 912
         /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(h.name || '');
}

function _structuredHit(combined, type, fundLike) {
  const isBank = STRUCTURED_ISSUERS.some(b => new RegExp('\\b' + b.replace(/ /g, '\\s+') + '\\b').test(combined));
  // Defined-outcome / buffer ETFs are funds — not notes (they go to the table or AI, ~45)
  if (fundLike && !/\bnotes?\b|structured/.test(type)) return { strong: false, isBank };
  const strong = _STRUCT_STRONG.some(k => combined.includes(k)) ||
                 /\bfin(?:l|ance)?\s+(?:co\s+)?llc\b/.test(combined) ||      // "JPMorgan Chase Finl Co LLC", "GS Finance LLC"
                 /\bstructured\b|\bnotes?\b/.test(type) ||
                 (isBank && /\bnotes?\b|\bnote due\b|\bmtn\b|\bbuffered?\b|\bbarrier\b|\bcapped\b/.test(combined));
  return { strong, isBank };
}

function _noteTypeLabel(combined) {
  return /buffer/.test(combined) ? 'Buffer Note'
    : /autocall|auto-call|auto call|phoenix/.test(combined) ? 'Autocall Note'
    : /barrier/.test(combined) ? 'Barrier Note'
    : /reverse convertible|reverse exchangeable/.test(combined) ? 'Reverse Convertible Note'
    : /principal protected|capital protected/.test(combined) ? 'Principal Protected Note'
    : /leveraged|enhanced participation|participation/.test(combined) ? 'Participation Note'
    : 'Structured Note';
}

function classifyHolding(h) {
  const rawName  = (h.name || '').trim();
  const name     = rawName.toLowerCase();
  const ticker   = (h.ticker || h.cusip || '').trim().toUpperCase();
  const type     = (h.type || '').toLowerCase();
  const combined = name + ' ' + type;
  const fundLike = _looksLikeFund(h);

  // ── CASH / MONEY MARKET / SWEEP / INSURED DEPOSITS → 5 ──
  const isMMTicker = /^[A-Z]{3}XX$/.test(ticker);      // money market funds end in "XX" (SPAXX, VMFXX, AGPXX…)
  const mmWords    = /money market|\bmmkt\b|\bmmf\b|\bsweep\b|insured cash|insured deposit|\bfdic\b|bank deposit|deposit (program|account|sweep)|cash reserves?/.test(combined);
  const cashLabel  = ticker === 'CASH' || name === 'cash' || /^cash\b/.test(name) ||
                     (/\bcash\b/.test(type) && !/cash flow|cashflow|cash cow/.test(combined)) ||
                     /\bsavings\b/.test(type);
  // Custodians often label ultra-short / muni BOND funds "Cash Alternatives" — those are not cash
  const bondFundInCashClothing = cashLabel && fundLike && !mmWords && !isMMTicker &&
        /\b(bond|income|duration|ultra|short|muni|municipal|treasury|floating|credit|enhanced|maturity)\b/.test(name);
  if (isMMTicker || mmWords || (cashLabel && !bondFundInCashClothing))
    return { score: 5, type: 'Cash / Money Market' };

  // ── VARIABLE ANNUITIES → 50 (checked before the generic annuity rule) ──
  const isVA = /variable annuit|var annuity|variable insurance|subaccount|sub-account|sub account/.test(combined) ||
               type.trim() === 'variable' ||                         // eMoney exports "Variable" for VAs
               (/\bvariable\b/.test(combined) && /annuit/.test(combined));
  if (isVA) return { score: 50, type: 'Variable Annuity' };

  // ── FIXED / INDEXED / RILA / MYGA ANNUITIES → 5 ──
  // (The old rule matched ANY type containing "insurance", which turned insurance-sector
  //  ETFs and insurance stocks into annuities at 5.)
  const isAnnuity = /annuit/.test(combined) ||
        /fixed[- ]indexed|\bmyga\b|multi[- ]year guaranteed|point[- ]to[- ]point|\bfia\b|\brila\b|registered index[- ]linked|insurance (product|contract)/.test(combined) ||
        (/^\s*(insurance|insurance\/annuity)\s*$/.test(type) && !_isTradableTicker(ticker));
  if (isAnnuity) return { score: 5, type: 'Annuity' };

  // ── CDs (brokered, callable, market-linked) → 5 ──
  const isCD = CD_KEYWORDS.some(k => combined.includes(k)) ||
               /market[- ]linked cd|\bmlcd\b/.test(combined) ||
               /\bcds?\b/.test(type) ||
               (!fundLike && /\bcds?\b/.test(name) && (_COUPON_RE.test(rawName) || /\b(bank|bk|na|fsb|ssb)\b/.test(name) || isCusip(ticker)));
  if (isCD) return { score: 5, type: 'CD' };

  // ── INDIVIDUAL US TREASURY SECURITIES → 5 (firm rule) ──
  if (_isIndividualTreasury(h, combined)) {
    return { score: 5, type: /\bbills?\b|t-bill|tbill/.test(combined) ? 'US Treasury Bill' : 'US Treasury' };
  }

  // ── TREASURY / GOVERNMENT BOND FUNDS → scored by duration ──
  if (fundLike && _TSY_WORD_RE.test(combined) && !_FOREIGN_GOV_RE.test(combined) && !/\b(equity|stock)\b/.test(combined)) {
    const d = _treasuryFundDuration(combined);
    return { score: d.score, type: d.label, note: 'duration' };
  }

  const sh = _structuredHit(combined, type, fundLike);

  // ── INDIVIDUAL BONDS (muni, corporate, agency) → 10–36 by maturity & credit ──
  const looksIndividualBond = !fundLike && !sh.strong && (
        BOND_KEYWORDS.some(k => combined.includes(k)) || _AGENCY_RE.test(combined) ||
        (_COUPON_RE.test(rawName) && (
            /\b(due|dtd|b\/e|mat|matures?|sr|nt|nts|notes?|bds?|bonds?|rev|go|gen oblig|ref|deb|debs)\b/.test(name) ||
            /\d{1,2}\/\d{1,2}\/\d{2,4}|\b\d{6}\b/.test(rawName) || isCusip(ticker))) ||
        /^(corporate|municipal|agency|individual) bonds?$/.test(type.trim()));
  if (looksIndividualBond) {
    const kind = /municipal|\bmuni\b|\brevs?\b|\bgo\b|gen oblig|authority|\bauth\b|school dist|county|\bcnty\b|\bcity of\b|\bcivic\b|\bimpt\b|\bdorm\b|\btpk\b|turnpike|\bwtr\b|\bswr\b|\bhosp\b|\bisd\b|\bpub\b/.test(combined) ? 'Municipal Bond'
      : (_AGENCY_RE.test(combined) || /\bagency\b/.test(combined)) ? 'Agency Bond'
      : /corporate|\bcorp\b|\binc\b|\bco\b|\bllc\b|\bplc\b/.test(combined) ? 'Corporate Bond'
      : 'Individual Bond';
    return { score: _individualBondScore(combined, rawName), type: kind };
  }

  // ── STRUCTURED NOTES → 30 (flat, all types) ──
  if (sh.strong) return { score: 30, type: _noteTypeLabel(combined) };

  // Unknown CUSIP with no other clues — usually a structured note in advisory books.
  // Scored 30 but flagged in Score Check so the advisor can confirm.
  if (isCusip(ticker) && !fundLike) return { score: 30, type: _noteTypeLabel(combined), note: 'cusip-only' };

  return null;
}

// Size/style box (eMoney, Morningstar) + sector → rough individual-stock score.
// Used only when the ticker isn't in the table and the scoring service didn't answer.
const STYLE_BOX_SCORES = {
  'large value': 78, 'large blend': 80, 'large growth': 86,
  'mid value': 80, 'mid blend': 82, 'mid growth': 86,
  'small value': 84, 'small blend': 86, 'small growth': 90,
  'international': 80, 'emerg mkts': 84, 'emerging markets': 84,
};
const SECTOR_ADJ = {
  'consumer defensive': -6, 'utilities': -6, 'healthcare': -2, 'real estate': 0, 'industrials': 0,
  'financial services': 0, 'communication services': 2, 'consumer cyclical': 2,
  'technology': 4, 'energy': 4, 'basic materials': 4,
};
function styleBoxStockScore(h) {
  const box = String(h.type || '').toLowerCase().trim();
  const name = String(h.name || '');
  const fundWords = /\b(fund|etf|portfolio|index|trust|shares|ishares|spdr|vanguard|invesco qqq)\b/i.test(name);
  const corpName  = /\b(inc|corp|corporation|company|co|plc|n\.?v|s\.?a|ag|se|ltd|limited|holdings?|group|sab de cv)\.?\s*(\(.*\))?$/i.test(name.replace(/_/g, ','));
  let base = STYLE_BOX_SCORES[box];
  // eMoney "Unclassified" lines with a company name: treat as an individual stock of unknown size
  if (base === undefined && /^(unclassified|stock|stocks|equity|common stock)?$/.test(box) && corpName && !fundWords) {
    return { score: 80, type: 'Stock' };
  }
  if (base === undefined || !h.sector || fundWords) return null;   // sector present = an individual stock line
  const adj = SECTOR_ADJ[String(h.sector).toLowerCase()] || 0;
  const score = Math.max(68, Math.min(95, base + adj));
  const label = box === 'international' ? 'International Stock (ADR)' : /emerg/.test(box) ? 'Emerging Markets Stock (ADR)'
              : box.replace(/\b\w/g, c => c.toUpperCase()) + ' Stock';
  return { score, type: label };
}

// ── The single resolver every module uses ──
function resolveHoldingScore(h) {
  const t = (h.ticker || '').toUpperCase().trim();
  const n = parseFloat(h.risk_score);
  if (h._manualOverride && !isNaN(n)) return { score: Math.round(n), type: h.type, src: 'manual' };
  if (t && TICKER_SCORES[t] !== undefined) return { score: TICKER_SCORES[t], type: h.type, src: 'table' };
  const c = classifyHolding(h);
  if (c) return { score: c.score, type: c.type, src: 'rule', note: c.note };
  if (h._src === 'fallback') return { score: 50, type: h.type, src: 'fallback' };
  if (t && _sessionScoreCache[t] !== undefined) return { score: _sessionScoreCache[t], type: h.type, src: 'ai' };
  if (h._styleEst && !isNaN(n) && n > 0) return { score: Math.round(n), type: h.type, src: 'rule', note: 'style' };
  if (!isNaN(n) && n > 0) return { score: Math.round(n), type: h.type, src: 'ai' };
  return { score: 50, type: h.type, src: 'fallback' };
}

function applyResolvedScore(h) {
  const r = resolveHoldingScore(h);
  h.risk_score = r.score;
  h.risk_level = riskLevelLabel(r.score);
  if (r.src === 'rule' && r.type) h.type = r.type;     // rules supply a precise label
  else if (r.src === 'table' && (!h.type || /^(multiple|other|n\/?a|unknown|-+)$/i.test(h.type.trim()))) {
    const c = classifyHolding(h);                        // e.g. "Multiple" → "Cash / Money Market"
    if (c && c.type) h.type = c.type;
  }
  if (isGenericType(h.type)) {                           // e.g. "Multiple" → "Mid Cap ETF"
    const cat = inferFundCategory(h);
    if (cat) h.type = cat;
  }
  h._src = r.src;
  if (r.note) h._srcNote = r.note; else delete h._srcNote;
  if (r.src === 'ai' && typeof logAITicker === 'function') logAITicker(h);
  return h;
}


// ══ FUND CATEGORY LABELS ══
// Custodian exports (LPL especially) often label every fund "Multiple". When the type is
// generic, infer a readable category from the fund name + score. Display only — scores
// never change, but the clearer label also improves the stress-test asset mapping.
const _GENERIC_TYPE_RE = /^\s*(multiple|other|others|n\/?a|unknown|-+|equity|equities|fixed income|etfs?|exchange[- ]traded funds?|mutual funds?|funds?|stocks?|securities|security|open end fund|closed end fund)?\s*$/i;
function isGenericType(t) { return _GENERIC_TYPE_RE.test(t || ''); }

function inferFundCategory(h) {
  const nm = (h.name || '').toLowerCase();
  const tk = (h.ticker || '').toUpperCase();
  const s  = parseFloat(h.risk_score);
  const sc = isNaN(s) ? 50 : s;
  if (!nm) return null;
  const isETF = /\betfs?\b|ishares|spdr|\bshares trust\b/.test(nm);
  const isMF  = !isETF && (/\bfund\b|;\s*[a-z0-9]+\s*$|\b(admiral|investor|instl|institutional|class [a-z0-9])\b/.test(nm) || /^[A-Z]{4}X$/.test(tk));
  const veh   = isETF ? ' ETF' : isMF ? ' Fund' : '';
  const has   = re => re.test(nm);

  if (/^[A-Z]{3}XX$/.test(tk) || has(/money market|liquid assets|cash reserves|(government|treasury) obligations|cash management/)) return 'Cash / Money Market';

  // Bond categories — only when the score or name says it's really a bond fund
  if (sc <= 45 || has(/\bbonds?\b/)) {
    const b =
      has(/multi[- ]?sector/)                                        ? 'Multi-Sector Bond' :
      has(/municipal|\bmuni\b|tax[- ](exempt|free)/)                  ? 'Municipal Bond' :
      has(/high[- ]yield|high income|\bjunk\b|fallen angel/)          ? 'High Yield Bond' :
      has(/securitized|mortgage|\bmbs\b|\bclo\b|asset[- ]backed/)     ? 'Securitized Bond' :
      has(/\btips\b|inflation/)                                       ? 'TIPS / Inflation Bond' :
      has(/floating rate|bank loan|senior loan|leveraged loan/)       ? 'Floating Rate / Bank Loan' :
      has(/emerging markets? (debt|bond)|\bem debt\b/)                ? 'Emerging Markets Bond' :
      has(/treasury|government|govt/)                                 ? 'Government Bond' :
      has(/ultra[- ]?short|short[- ]term|short duration|enhanced cash|short maturity|limited[- ]term/) ? 'Short-Term Bond' :
      has(/international bond|global bond|world bond|intl bond|global aggregate/) ? 'International Bond' :
      has(/corporate|investment grade|\bcredit\b/)                    ? 'Corporate Bond' :
      has(/\bbonds?\b|aggregate|core plus|core fixed|fixed income|total return|\bincome\b/) ? 'Core Bond' : null;
    if (b) return b + veh;
  }

  if (!veh && !has(/\b(trust|portfolio|index|strategy)\b/)) {
    // No fund markers: an individual stock
    return sc >= 55 && /^[A-Z]{1,5}(\.[A-Z])?$/.test(tk) ? 'Stock' : null;
  }

  const e =
    has(/bitcoin|ether(eum)?\b|crypto|digital asset|blockchain/)                 ? 'Crypto' :
    has(/\bgold\b|silver|precious metal|commodit|\boil\b|natural gas|uranium/)   ? 'Commodities' :
    has(/real estate|\breit|realty|property/)                                    ? 'Real Estate' :
    has(/buffer|defined outcome|structured outcome|hedged equity|downside protect/) ? 'Buffered / Defined Outcome' :
    has(/premium income|covered call|buy[- ]?write|option income|yieldmax|enhanced income/) ? 'Equity Income / Options' :
    has(/managed futures|market neutral|long[- ]short|multi[- ]strat|merger|event driven|alternative|absolute return/) ? 'Alternatives' :
    has(/balanced|allocation|target (date|retirement)|retirement 20\d\d|\b20[2-7]\d fund|lifestrategy|moderate growth|conservative growth/) ? 'Balanced / Allocation' :
    has(/emerging/)                                                              ? 'Emerging Markets Equity' :
    has(/international|\bintl\b|eafe|ex[- ]?us|developed markets?|foreign|global|world|europe|japan|pacific|overseas|acwi/)
      ? (has(/value/) ? 'International Value' : has(/small/) ? 'International Small Cap' : 'International Equity') :
    has(/small[- ]?cap|smallcap|russell 2000|small company|microcap/)            ? 'Small Cap' :
    has(/mid[- ]?cap|midcap|mid company/)                                        ? 'Mid Cap' :
    has(/semiconductor|technology|\btech\b|health ?care|biotech|pharma|financials?\b|banks?\b|energy|utilities|industrials?|consumer|communication|materials|innovation|cloud|cyber|robotic|artificial intelligence|\bai\b|clean|infrastructure|aerospace|defense/) ? 'Sector / Thematic' :
    has(/dividend|equity income|high yield equity|shareholder yield/)            ? 'Dividend Equity' :
    has(/nasdaq|growth/)                                                         ? 'Large Cap Growth' :
    has(/value/)                                                                 ? 'Large Cap Value' :
    has(/s ?& ?p 500|s and p 500|\b500\b|total (stock )?market|large[- ]?cap|blue chip|quality|equal weight|core equity|us equity|stock index|stock market/) ? 'Large Cap Blend' :
    null;
  return e ? e + veh : null;
}

const SCORE_SRC_LABELS = {
  table: 'Verified ticker table', rule: 'Rule-based (asset type)', ai: 'Estimated score',
  manual: 'Manual override', fallback: 'Default 50 — no score found'
};

// ── One asset-class bucket function used by every allocation view ──
// (Previously each view guessed from the risk score — e.g. anything ≤ 6 was "Cash",
//  so a mis-scored bond fund also showed up as cash, and "Healthcare" matched "alt".)
// ══ FIRM ALTERNATIVES — always counted as "Alternatives" in allocations ══
// The firm's alt model sleeve: AQR Long-Short Equity, FS Multi-Strategy, gold, bitcoin.
// Add tickers here (all share classes) to classify more funds as alternatives.
const FIRM_ALT_TICKERS = new Set([
  'QLEIX', 'QLENX', 'QLERX',      // AQR Long-Short Equity
  'FSMSX', 'FSMRX',               // FS Multi-Strategy Alternatives
  'GLD',                          // SPDR Gold Shares
  'IBIT',                         // iShares Bitcoin Trust
]);
// ══ ILLIQUID ALTERNATIVES — private / non-traded / limited-redemption vehicles ══
// Add tickers (or CUSIPs) of the firm's illiquid holdings here, e.g. interval funds or non-traded REITs.
const FIRM_ILLIQUID_TICKERS = new Set([
]);
const ILLIQUID_RE = /non[- ]?traded|interval fund|tender[- ]offer|private (equity|credit|markets?|real estate|infrastructure|lending|debt)|\bbdc\b|business development co|real estate income trust|feeder fund|evergreen fund|direct lending|\bsecondaries\b|hedge fund (lp|llc)|\bdst\b|delaware statutory trust|oil (&|and) gas program|equipment leasing program/;
function isIlliquidAlt(h) {
  const tk = (h.ticker || '').toUpperCase().trim();
  if (FIRM_ILLIQUID_TICKERS.has(tk)) return true;
  return ILLIQUID_RE.test(((h.type || '') + ' ' + (h.name || '')).toLowerCase());
}

// Names that mark a fund as an alternative even when its type is just "ETF" / "Mutual Fund"
const ALT_NAME_RE = /long[- ]short|multi[- ]?strateg|managed futures|market neutral|event[- ]driven|merger arbitrage|global macro|\balternatives?\b|\bbitcoin\b|\bethereum\b|\bether\b|\bcrypto|digital asset|\bgold (trust|shares|etf)\b|physical (gold|silver|precious)|\bsilver trust\b|\bbullion\b/;

function assetBucket(h) {
  const t  = (h.type || '').toLowerCase();
  const nm = (h.name || '').toLowerCase();
  const tk = (h.ticker || '').toUpperCase().trim();
  const s  = parseFloat(h.risk_score);
  const sc = isNaN(s) ? 50 : s;
  if (/debit/.test(t)) return 'Debit';
  if (/annuit/.test(t)) return 'Annuities';
  if (/structured|buffer note|autocall|barrier note|reverse convertible|participation note|principal protected/.test(t)) return 'Structured Notes';
  if (FIRM_ALT_TICKERS.has(tk)) return 'Alternatives';
  if (isIlliquidAlt(h)) return 'Alternatives';
  if (ALT_NAME_RE.test(nm + ' ' + t) && !/\bminers?\b|\bmining\b|money market/.test(nm + ' ' + t)) return 'Alternatives';
  const notCashFlow = !/cash flow|cashflow|cash cow/.test(t + ' ' + nm);
  if (/\bcash\b|money market|sweep|\bcds?\b|certificate of deposit|treasury bill|floating rate fund/.test(t) && notCashFlow && sc <= 8) return 'Cash';
  if (sc <= 6 && !/bond|fixed|treasury|municipal|muni|income|note/.test(t)) return 'Cash';
  if (/\balt\b|alternative|commodit|real asset|gold|silver|precious|managed futures|market neutral|long[- ]short|multi[- ]?strat|crypto|bitcoin|digital asset/.test(t)) return 'Alternatives';
  if (/bond|fixed income|treasury|municipal|\bmuni|securitized|mortgage|\btips\b|government|duration|aggregate|high yield|floating rate|\bclo\b|credit|preferred/.test(t)) return 'Fixed Income';
  if (sc <= 40) return 'Fixed Income';
  return 'Equities';
}

// ══ SCORE CHECK — flags holdings whose score deserves a second look ══
let _scoreCheckOpen = null;   // remembers whether the advisor opened/closed the panel
function scoreCheckIssues(h) {
  if (h._manualOverride) return [];                    // advisor already reviewed it
  const issues = [];
  const t = (h.type || '').toLowerCase(), nm = (h.name || '').toLowerCase(), txt = t + ' ' + nm;
  const s = parseFloat(h.risk_score);
  if (h._src === 'fallback') issues.push('No score could be found — defaulted to 50. Please verify.');
  if (h._srcNote === 'cusip-only') issues.push('Identified only by its CUSIP — scored as a structured note (30). Confirm what it is.');
  const cashish = (/money market|sweep|\bcash\b|\bcds?\b|certificate|annuit|\bbills?\b|floating rate fund|government (&|and) agency|govt (&|and) agency/.test(txt) && !/cash flow|cash cow/.test(txt)) ||
                  /^[A-Z]{3}XX$/.test((h.ticker || '').toUpperCase());
  if (s <= 6 && !cashish && t !== 'us treasury' &&
      /bond|income|duration|fixed|treasury|govt|government|municipal|\bmuni|credit|mortgage|securitized|aggregate|\btips\b/.test(txt))
    issues.push('Bond holding scored like cash (≤ 6). Bond funds usually score 12–40 depending on duration.');
  if (s < 40 && /\b(stock|equity|growth|small cap|mid cap|large cap|emerging|technology|sector)\b/.test(txt) &&
      !/annuit|structured|note|buffer|income|bond|hedged|defined outcome/.test(txt))
    issues.push('Equity holding with an unusually low score.');
  if (s >= 60 && /\b(bond|treasury|municipal|muni|fixed income|money market)\b/.test(t) &&
      !/high yield|emerging|convertible|leveraged|inverse|2x|3x/.test(txt))
    issues.push('Bond / cash holding with an unusually high score.');
  return issues;
}

function buildScoreCheckHTML() {
  if (!_portfolioAccounts || !_portfolioAccounts.length) return '';
  const counts = { table: 0, rule: 0, ai: 0, manual: 0, fallback: 0 };
  const flagged = [], aiRows = [];
  _portfolioAccounts.forEach((acct, ai) => (acct.holdings || []).forEach((h, hi) => {
    const src = h._manualOverride ? 'manual' : (h._src || 'ai');
    counts[src] = (counts[src] || 0) + 1;
    const issues = scoreCheckIssues(h);
    if (issues.length) flagged.push({ h, ai, hi, msg: issues.join(' ') });
    else if (src === 'ai') aiRows.push({ h, ai, hi, msg: 'Estimated score — this ticker is not in the verified table yet.' });
    else if (h._styleEst) aiRows.push({ h, ai, hi, msg: 'Rough score from the size/style box and sector — not in the verified table yet. Confirm in Ticker Review.' });
  }));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) return '';
  const chip = (n, label, bg, col) => n ? `<span style="font-size:.66rem;font-weight:700;padding:3px 10px;border-radius:20px;background:${bg};color:${col};white-space:nowrap">${label} ${n}</span>` : '';
  const row = (r, warn) => `
    <div style="display:grid;grid-template-columns:64px 1fr 44px 58px;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid #eef1f5">
      <span class="ticker-badge" style="justify-self:start">${r.h.ticker || '—'}</span>
      <div><div style="font-size:.76rem;font-weight:700;color:var(--navy)">${r.h.name || '—'}</div>
           <div style="font-size:.68rem;color:${warn ? '#b45309' : '#6b7e96'};margin-top:2px">${warn ? '⚠️ ' : ''}${r.msg}</div></div>
      <div style="font-family:'Lora',serif;font-weight:700;font-size:1rem;color:${riskColor(parseFloat(r.h.risk_score) || 50)};text-align:center">${Math.round(parseFloat(r.h.risk_score) || 50)}</div>
      <button class="row-act-btn" style="width:auto;padding:4px 10px" onclick="openRiskEdit(${r.ai},${r.hi},event)">Edit</button>
    </div>`;
  const openAttr = _scoreCheckOpen ? ' open' : '';   // always starts collapsed
  return `
    <details class="section-card" style="margin-bottom:16px;padding:14px 18px" ontoggle="_scoreCheckOpen=this.open"${openAttr}>
      <summary style="cursor:pointer;display:flex;align-items:center;gap:10px;flex-wrap:wrap;list-style:none">
        <span style="font-size:.7rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--navy)">🔎 Score Check</span>
        ${flagged.length ? chip(flagged.length, '⚠ To review', '#fff3e0', '#b45309') : chip(1, '✓ Nothing flagged', '#e6f4ed', '#1d7a50').replace(' 1<', '<')}
        ${chip(counts.table, 'Verified', '#e8f0fa', '#2563a8')}
        ${chip(counts.rule, 'Rule-based', '#f0f2f5', '#4a5b70')}
        ${chip(counts.ai, 'Estimated', '#f5eed8', '#8a6d1f')}
        ${chip(counts.manual, 'Manual', '#f3eeff', '#7c3aed')}
        ${chip(counts.fallback, 'Defaulted', '#fde8e8', '#c0392b')}
        <span style="flex:1"></span><span style="font-size:.62rem;color:var(--slate-lt)">click to show / hide details</span>
      </summary>
      <div style="margin-top:12px;font-size:.7rem;color:var(--slate);line-height:1.6">
        Every score comes from one of five sources: the <strong>verified ticker table</strong>, a <strong>rule</strong> for the asset type
        (cash, annuities, CDs, individual bonds, structured notes, Treasury funds by duration), an <strong>estimated score</strong> (researched for tickers not yet on the list),
        a <strong>manual</strong> edit, or a <strong>default</strong> when nothing was found. Holdings that look out of line are listed first.
      </div>
      ${flagged.length ? `<div style="margin-top:10px">${flagged.map(r => row(r, true)).join('')}</div>` : ''}
      ${aiRows.length ? `<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px"><span style="font-size:.6rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#8a6d1f">Estimated scores (${aiRows.length})</span><button class="row-act-btn" style="width:auto;padding:4px 12px" onclick="openTickerReview()">✅ Approve in Ticker Review</button></div>${aiRows.map(r => row(r, false)).join('')}` : ''}
      ${!flagged.length && !aiRows.length ? '<div style="margin-top:10px;font-size:.74rem;color:#1d7a50;font-weight:600">✓ Every holding was scored from the verified table, a firm rule, or a manual edit.</div>' : ''}
    </details>`;
}


// Mammoth DOCX support (lazy load)
const mammoth = {
  extractRawText: async ({ arrayBuffer }) => {
    if (!window._mammoth) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
        s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    return window.mammoth.extractRawText({ arrayBuffer });
  }
};
