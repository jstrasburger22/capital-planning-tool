# Capital Planning Advisor Tools — build of Dec 7, 2026

## Deploy
Upload/commit **all 21 files** to the site root (same folder), replacing what's there:

    index.html   main.css   ticker-scores.json
    00-api.js  10-core-questionnaire.js  20-portfolio-analyzer.js  30-accounts-deepdive.js
    40-stress-test.js  45-ticker-scores.js  50-single-stock-data.js  60-model-library.js
    65-firm-models-data.js  70-proposal-builder.js  74-market-assumptions.js  75-monte-carlo.js
    80-client-profiles.js  85-ticker-review.js  88-fund-ideas-data.js  89-fund-ideas.js  90-planner-tools.js

New in this update: 74-market-assumptions.js, 75-monte-carlo.js, 88-fund-ideas-data.js, 89-fund-ideas.js.
Your Cloudflare Worker / `/api/proxy` setup does not change.

## What's new in this update (Dec 7, 2026)
**Monte Carlo replaced by Portfolio Analytics (Proposal Builder, step 3).** Retirement-income
projections now happen in eMoney; this view gives the investment side, current vs. proposed:
- **Expected return after fees** (big numbers up top) — the compound growth rate to enter in eMoney,
  plus before-fees and after-inflation figures, and a **Copy for eMoney** button.
- **Key metrics:** yield and income, years to double, risk score, volatility, chance of a losing year,
  1-year range, bad-year loss (VaR 95%), average of worst years (CVaR), worst historical stress and
  estimated recovery time, Sharpe, Sortino, beta to the S&P 500, correlation to stocks/bonds,
  diversification benefit, effective positions, weighted expense ratio. Better side shown in green.
- **Growth of $X over N years** (after fees, no withdrawals) with poor / typical / strong outcomes.
- **Historical stress tests** — all nine Stress Test scenarios side by side, in % and dollars.
- **Allocation X-ray** — asset groups and categories, current vs. proposed, with changes.
Inputs: amount, projection years, fees, inflation. Assumptions (now with a yield per asset class and
the cash rate for Sharpe) are in 74-market-assumptions.js. Included in proposal exports with a
hypothetical-results disclosure; the eMoney copy bar is advisor-only.
File name stays 75-monte-carlo.js so the upload simply replaces it.
Files changed: 74-market-assumptions.js, 75-monte-carlo.js, 90-planner-tools.js, main.css.

## Update of Dec 6, 2026 — planner tools
All of these are advisor-only and never included in client PDF/HTML exports.

**🧭 Planner Tools (Portfolio Analyzer, bottom — collapsed panel with three tabs)**
- **Gains & Taxes** — unrealized gain/loss by account and holding from the Cost Basis column (eMoney,
  ClientWorks). Tax status guessed from the account name (IRA/Roth/401k = tax-advantaged; click to
  change). Lists tax-loss harvesting candidates in taxable accounts (loss ≥ $500 or ≥ 5%) and flags a
  wash-sale check when the same holding is in another account.
- **Concentration** — positions over 10% (red) / 5% (amber), top-10 weight, largest position,
  individual-stock share, sector/category weights, crypto and leveraged-fund exposure, and holdings
  duplicated across accounts.
- **Meeting Notes** — an editable summary (value, risk score vs. tolerance, allocation, top positions,
  flags, gains, harvest ideas, fund-cost savings, Monte Carlo, closest firm models) with a
  "Copy for Redtail" button.

**Closest firm models (Risk Alignment)** — once a tolerance is entered, the three firm model sleeves
closest by published score, with expense ratio and yield.

**🔁 Rebalance Trade List (Proposal Builder)** — every sell and buy (in dollars, same total) to go from
current to proposed, turnover %, Copy trades and Download CSV.

**Fix: high-scoring stocks no longer treated as crypto.** NVDA, SPCX, PLTR etc. were put in the crypto
category in the stress test and Monte Carlo just for scoring 93+. Now only holdings labeled crypto, and
unlabeled/leveraged funds scoring 93+, land there.

Settings (thresholds) are at the top of **90-planner-tools.js**.
Files changed: index.html, main.css, 20-portfolio-analyzer.js, 30-accounts-deepdive.js,
75-monte-carlo.js. New file: **90-planner-tools.js** (upload it — 21 files total).

## Earlier Dec 6 changes
**Light refresh to match capital-planning.com.** Same layout and navy/gold colors; headings now use the
website's serif (Lora) and body text Work Sans; a short gold bar under the home headline; page titles
in the website style ("Portfolio *Risk Analyzer*" with a short bar underneath); rounded pill buttons;
slightly rounder cards. No changes to scoring, calculations or saved data.

Files changed: index.html, main.css, and font names in the .js files (all files — re-upload all).

**Added ANT (Anthropic, PBC — recent Nasdaq IPO) at 95**, next to SPCX (SpaceX, 96) in the verified table.

**Added the Bitwise ETF lineup** (verified table, with names/types): ETHW 97, BSOL 98, XRP 98, BWOW 99,
CLNK 98, BAVA 98, NRR 98, BHYP 99, BITQ 97, OWNB 96, BITC 85, BPRO 82. BITB stays 95; BITW raised
92 → 96 (a mostly-bitcoin 10-coin index shouldn't score below spot bitcoin). Bitwise's filed altcoin
"strategy" ETFs (AAVE, SUI, TAO, ZEC…) aren't included — tickers not confirmed as trading yet.

**Added 43 trending / most-active names** (from Yahoo Finance and StockAnalysis trending and
most-active lists; the other 41 on those lists were already scored). Includes AI/semis and data-center
names (MU, SK hynix, CLS, NBIS, IREN, CIFR, WULF, MARA, BE), large caps (MELI, DASH, HSBC, NOK, EA),
miners (BTG, CDE, HL), airlines, nat-gas producers, micro caps, and leveraged/inverse ETFs (TSLL,
TSLG, NVD, MSTZ, SNXX, SOXS, KORU at 99; QID 93; RWM 85; SPDN 76).

**Fixed: Single Stock / ETF search for new tickers.** Tickers the lookup service doesn't know yet (ANT,
the new Bitwise funds, etc.) showed "Could not find data." Any ticker in the verified score list now
always comes up with its firm score; ANT has its own description like SPCX. Share-class spellings (BRK B, BRKB, BRK/B) find BRK.B; BRK B score aligned to 78.

## Update of Dec 3, 2026
**Fixed: most individual stocks scoring 50 on eMoney uploads.** Unknown tickers were sent for scoring
40 at a time with too little room for the reply; long company names cut the reply off and the whole
batch defaulted to 50. Now: batches of 20, twice the room, results matched by ticker, and any complete
entries from a cut-off reply are kept.

**New backstop for individual stocks.** If a stock still can't be scored, it gets a rough score from
the eMoney size/style box (Large Value, Small Growth, International, Emerg Mkts…) and sector instead of
50 — e.g. Large Value + Consumer Defensive ≈ 72, Small Growth + Technology ≈ 94. These show in Score
Check and Ticker Review to confirm. eMoney's separate Sector column is now read.

**ticker-scores.json: 84 firm-approved stock scores added** (the David / Deb MWP IRA holdings —
international ADRs, emerging-market ADRs and US large/mid/small caps), on the same scale as the
built-in table. Adjust any of them in Advisor Tools → Ticker Review, then download and re-upload.

Files changed: ticker-scores.json, 20-portfolio-analyzer.js, 50-single-stock-data.js, README.md.

## Update of Dec 1, 2026
**Monte Carlo — "Will the Money Last?" (Proposal Builder, step 3).** Below the comparison, enter the
starting value, yearly withdrawal, years of income, when withdrawals start, inflation and fees. It runs
10,000 simulated markets for the current and proposed portfolios (same markets for both, so the
comparison is fair; same inputs always give the same answer) and shows the chance the money lasts,
a range-of-outcomes chart, typical / poor-market ending values and a plain-English summary. It is
included in the PDF / HTML export along with a hypothetical-results disclosure.
Starting value fills in from the uploaded portfolio; withdrawal fills from the stress-test distribution
(or 4% if none).

**Market assumptions are in their own file: 74-market-assumptions.js.** Return, volatility and
correlation for each asset class. Edit the numbers there (and the `reviewed` date) — nothing else
needs to change. Defaults are conservative (e.g. US large cap 7%, core bonds 4.5%, cash 3%).

**Fund Ideas (Portfolio Analyzer, advisor only).** A collapsed "💡 Fund Ideas" panel at the very
bottom (under Score Check), never included in PDF/HTML exports. One click reviews each fund's expense
ratio and suggests a lower-cost or stronger alternative in the same category — funds already used in
the firm's models first, off-list only when nothing fits. Shows weighted cost now vs. with the ideas,
estimated yearly savings, the risk score change, and a Copy button for Redtail notes.
Expense ratios are estimates marked "Verify" unless you've added them to **88-fund-ideas-data.js**
(confirmed ratios + the "high cost" limits by fund type).

**Earlier Dec 1 changes:** Score Check moved to the bottom and kept collapsed; client-visible "AI"
wording replaced ("estimated score", "automated analytical tools").

## Update of Nov 25
**Year-over-year review.** Load a client profile, click New Analysis, upload their current statement →
a "Year-over-Year Review" panel shows risk score, value, allocation drift, new/sold positions and the
biggest changes, with a Copy review summary button for Redtail. Saving on a new day keeps the previous
snapshot (last 6) in the profile's history; pick any of them from the "Compare with" menu.

**Ticker Review (Advisor Tools menu).** Tickers the AI had to estimate collect here. Approve (adjusting the
score if needed) and it applies right away in your browser. Click **Download ticker-scores.json** and
upload that file to GitHub, replacing the old one — every advisor gets the scores on the next deploy.

**Newer AI model with automatic fallback.** Uses claude-sonnet-5-5; if your proxy rejects it, the tool
switches to claude-sonnet-4-6 for the session on its own. Setting is at the top of 00-api.js.
(If the Cloudflare Worker forces a specific model, change it there too.)

**Stress test crypto cap.** Bull scenarios cap crypto at +100% (2013 was really ~+5,500%), with a note
on screen and in the PDF.

**Data in their own files.** Ticker scores: 45-ticker-scores.js (+ ticker-scores.json for approvals).
Firm models: 65-firm-models-data.js — to refresh model holdings/scores, replace only that file.

## Earlier in this build
Scoring engine v2 (Treasury funds by duration, verified table first, debit leverage, Score Check),
client profiles, reworded questionnaire on the full-range scale, 2009 Rebound + Stagflation, stress
test PDF, real fund categories instead of "Multiple", Proposal Builder "use Analyzer portfolio".

To return to the original questionnaire scale, set `QUIZ_FULL_RANGE = false` in 10-core-questionnaire.js.
