# Capital Planning Advisor Tools — build of Nov 25, 2026 (update 2)

## Deploy
Upload/commit **all 15 files** to the site root (same folder), replacing what's there:

    index.html   main.css   ticker-scores.json
    00-api.js  10-core-questionnaire.js  20-portfolio-analyzer.js  30-accounts-deepdive.js
    40-stress-test.js  45-ticker-scores.js  50-single-stock-data.js  60-model-library.js
    65-firm-models-data.js  70-proposal-builder.js  80-client-profiles.js  85-ticker-review.js

Four of these are new: 45-ticker-scores.js, 65-firm-models-data.js, 85-ticker-review.js, ticker-scores.json.
Your Cloudflare Worker / `/api/proxy` setup does not change.

## What's new in this update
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
