/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Fund Ideas (advisor only): cost review + alternatives
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

// ══════════════════════════════════════════════════════════════════════
// FUND IDEAS — one-click, advisor-only review of the analyzed portfolio:
//   • expense ratio of each fund (confirmed file first, estimated otherwise)
//   • lower-cost or stronger alternatives, preferring funds the firm already
//     uses in its models (CAPITAL_PLANNING_MODELS)
// Lives in a collapsed panel at the bottom of the Analyzer, never exported.
// ══════════════════════════════════════════════════════════════════════
let _fiState = { sig: '', loading: false, error: '', rows: null, open: null, ranAt: null };

function _fiFirmFunds() {
  const map = {};
  (typeof CAPITAL_PLANNING_MODELS !== 'undefined' ? CAPITAL_PLANNING_MODELS : []).forEach(m =>
    (m.sleeves || []).forEach(sl => (sl.holdings || []).forEach(h => {
      const t = (h.ticker || '').toUpperCase().trim();
      if (!t || t === 'CASH') return;
      if (!map[t]) map[t] = { ticker: t, name: h.name || '', type: h.type || '', risk_score: h.risk_score, models: new Set() };
      map[t].models.add(m.name);
    })));
  return map;
}

// Unique funds in the analyzed portfolio, largest first (cash, annuities, notes, debits skipped)
function _fiPortfolioFunds() {
  const byT = {}; let total = 0;
  (_portfolioAccounts || []).forEach(a => (a.holdings || []).forEach(h => {
    const v = parseFloat(h.market_value) || 0;
    if (/debit/i.test(h.type || '')) return;
    total += v;
    const b = assetBucket(h);
    if (b === 'Cash' || b === 'Annuities' || b === 'Structured Notes') return;
    const t = (h.ticker || '').toUpperCase().trim();
    if (!t || /^\d|^[0-9A-Z]{9}$/.test(t) && /\d/.test(t)) return;   // CUSIPs / individual bonds
    if (!byT[t]) byT[t] = { ticker: t, name: h.name || '', type: h.type || '', value: 0, risk_score: parseFloat(h.risk_score) || null };
    byT[t].value += v;
  }));
  const list = Object.values(byT).sort((a, b) => b.value - a.value);
  return { list, total };
}

function _fiSig() {
  return (_portfolioAccounts || []).map(a => (a.holdings || []).map(h => (h.ticker || '') + ':' + Math.round(parseFloat(h.market_value) || 0)).join(',')).join('|');
}

function _fiPrompt(funds, firm) {
  const firmLines = Object.values(firm).map(f => `${f.ticker} | ${f.name} | ${f.type}`).join('\n');
  const held = funds.map(f => `${f.ticker} | ${f.name} | ${f.type} | $${Math.round(f.value)}`).join('\n');
  const lim = FUND_IDEAS_SETTINGS.highCostLimits;
  return `You are helping a financial advisor review a client's investment holdings for cost and quality. For each holding below:
1. Give its current net expense ratio in percent (your best knowledge) and its Morningstar-style category.
2. Classify cost_class as one of: ${Object.keys(lim).map(k => '"' + k + '"').join(', ')}, or "Individual stock" (individual stocks get no expense ratio and no alternative).
3. If a clearly lower-cost or generally stronger fund in the SAME category / similar risk exists, suggest ONE alternative. STRONGLY PREFER a fund from the FIRM LIST below when one is a reasonable match; only suggest an off-list fund when nothing on the firm list fits. Do not suggest an alternative just to suggest one — use null if the holding is already a reasonable, low-cost choice.
4. Keep "reason" under 20 words, factual (cost, category fit, tracking, share class), no promises about performance.
Also note when a cheaper share class of the SAME fund exists (e.g. institutional / advisory class) — that is often the simplest fix.

HOLDINGS (ticker | name | type | value):
${held}

FIRM LIST (funds already used in the firm's models):
${firmLines}

Return ONLY a JSON array, one object per holding, no commentary:
[{"ticker":"XXX","expense_ratio":0.59,"category":"Large Growth","cost_class":"Active US equity","alt":{"ticker":"YYY","name":"Fund name","expense_ratio":0.05,"reason":"..."} or null}]`;
}

async function fiRun() {
  const { list } = _fiPortfolioFunds();
  if (!list.length) { _fiState.error = 'No mutual funds or ETFs found in this portfolio.'; fiRender(); return; }
  const funds = list.slice(0, FUND_IDEAS_SETTINGS.MAX_FUNDS);
  const firm = _fiFirmFunds();
  _fiState = Object.assign(_fiState, { sig: _fiSig(), loading: true, error: '', rows: null, open: true });
  fiRender();
  try {
    const resp = await fetch('/api/proxy', {
      method: 'POST', headers: getApiHeaders(),
      body: JSON.stringify({ model: AI_MODEL, max_tokens: 8000, messages: [{ role: 'user', content: _fiPrompt(funds, firm) }] })
    });
    if (!resp.ok) throw new Error('Request failed (' + resp.status + ')');
    const data = await resp.json();
    if (data.error) throw new Error(data.error.message || 'Request failed');
    const txt = (data.content || []).filter(b => b.type === 'text').map(b => b.text || '').join('').replace(/```json|```/g, '');
    const m = txt.match(/\[[\s\S]*\]/);
    if (!m) throw new Error('No results came back — try again.');
    const out = JSON.parse(m[0]);
    const byT = {}; out.forEach(r => { if (r && r.ticker) byT[String(r.ticker).toUpperCase()] = r; });
    _fiState.rows = funds.map(f => _fiBuildRow(f, byT[f.ticker] || {}, firm));
    _fiState.ranAt = new Date();
  } catch (e) {
    _fiState.error = e.message || String(e);
  }
  _fiState.loading = false;
  fiRender();
}

function _fiER(ticker, estimated) {
  if (FUND_EXPENSE_RATIOS[ticker] !== undefined) return { v: FUND_EXPENSE_RATIOS[ticker], confirmed: true };
  const n = parseFloat(estimated);
  return isNaN(n) ? { v: null, confirmed: false } : { v: n, confirmed: false };
}

function _fiBuildRow(f, r, firm) {
  const er = _fiER(f.ticker, r.expense_ratio);
  const costClass = r.cost_class || '';
  const isStock = /individual stock/i.test(costClass);
  let alt = null;
  if (r.alt && r.alt.ticker && !isStock) {
    const t = String(r.alt.ticker).toUpperCase().trim();
    if (t !== f.ticker) {
      const aer = _fiER(t, r.alt.expense_ratio);
      const fm = firm[t];
      let risk = null;
      try { const rs = resolveHoldingScore({ ticker: t, name: r.alt.name || (fm && fm.name) || '', type: (fm && fm.type) || '' }); if (rs.src === 'table' || rs.src === 'rule') risk = rs.score; } catch (e) {}
      if (risk === null && fm && fm.risk_score) risk = fm.risk_score;
      alt = { ticker: t, name: r.alt.name || (fm && fm.name) || '', er: aer, reason: r.alt.reason || '', onList: !!fm, models: fm ? [...fm.models] : [], risk };
    }
  }
  const limit = FUND_IDEAS_SETTINGS.highCostLimits[costClass];
  const high = !isStock && er.v !== null && limit !== undefined && er.v > limit;
  const save = (alt && er.v !== null && alt.er.v !== null) ? er.v - alt.er.v : null;
  const worth = alt && (save === null || save >= FUND_IDEAS_SETTINGS.MIN_SAVINGS_PCT || high || alt.onList);
  return { f, er, category: r.category || '', costClass, isStock, high, alt: worth ? alt : null, save: worth ? save : null };
}

const _fi$ = n => '$' + Math.round(n).toLocaleString('en-US');
const _fiPct = v => v === null || v === undefined ? '—' : v.toFixed(2) + '%';

function _fiSummary() {
  const rows = _fiState.rows || [];
  let fv = 0, wc = 0, wn = 0;
  rows.forEach(r => {
    if (r.isStock || r.er.v === null) return;
    fv += r.f.value; wc += r.f.value * r.er.v;
    const newEr = (r.alt && r.alt.er.v !== null) ? r.alt.er.v : r.er.v;
    wn += r.f.value * newEr;
  });
  return { fv, cur: fv ? wc / fv : null, sug: fv ? wn / fv : null, savings: (wc - wn) / 100 };
}

function buildFundIdeasHTML() {
  if (!_portfolioAccounts || !_portfolioAccounts.length) return '';
  if (_fiState.sig && _fiState.sig !== _fiSig() && !_fiState.loading) _fiState = { sig: '', loading: false, error: '', rows: null, open: _fiState.open, ranAt: null };
  const openAttr = _fiState.open ? ' open' : '';
  let body;
  if (_fiState.loading) {
    body = `<div class="fi-msg">⏳ Reviewing fund costs and alternatives… this can take 20–40 seconds.</div>`;
  } else if (_fiState.error) {
    body = `<div class="fi-msg fi-err">Couldn't finish: ${_fiState.error}</div><button class="row-act-btn fi-btn" onclick="fiRun()">Try again</button>`;
  } else if (!_fiState.rows) {
    body = `<div class="fi-msg">Reviews each fund's expense ratio and suggests lower-cost or stronger alternatives in the same category — funds from the firm's models first. For advisor discussion only; verify every figure before acting.</div>
      <button class="row-act-btn fi-btn" onclick="fiRun()">💡 Find fund ideas</button>`;
  } else {
    const s = _fiSummary();
    const ideas = _fiState.rows.filter(r => r.alt);
    const tr = r => {
      const erTag = r.er.v === null ? '' : `<span class="fi-tag ${r.er.confirmed ? 'ok' : 'est'}">${r.er.confirmed ? 'Confirmed' : 'Verify'}</span>`;
      const a = r.alt;
      return `<tr class="${r.high ? 'fi-high' : ''}">
        <td><span class="ticker-badge">${r.f.ticker}</span><div class="fi-nm">${r.f.name || ''}</div><div class="fi-sub">${r.isStock ? 'Individual stock' : (r.category || '')}</div></td>
        <td class="fi-num">${_fi$(r.f.value)}</td>
        <td class="fi-num">${r.isStock ? '—' : _fiPct(r.er.v)}${r.isStock ? '' : erTag}${r.high ? '<div class="fi-sub" style="color:#b45309">High for its type</div>' : ''}</td>
        <td>${a ? `<span class="ticker-badge">${a.ticker}</span> <span class="fi-tag ${a.onList ? 'firm' : 'off'}">${a.onList ? 'Firm model fund' : 'Off-list'}</span>
              <div class="fi-nm">${a.name}</div><div class="fi-sub">${a.reason}${a.models.length ? ' · Used in: ' + a.models.slice(0, 2).join(', ') + (a.models.length > 2 ? ' +' + (a.models.length - 2) : '') : ''}</div>` : '<span class="fi-sub">No change suggested</span>'}</td>
        <td class="fi-num">${a ? _fiPct(a.er.v) + (a.er.v !== null ? `<span class="fi-tag ${a.er.confirmed ? 'ok' : 'est'}">${a.er.confirmed ? 'Confirmed' : 'Verify'}</span>` : '') : ''}</td>
        <td class="fi-num">${a && a.risk !== null ? `${r.f.risk_score ? Math.round(r.f.risk_score) + ' → ' : ''}<strong style="color:${riskColor(a.risk)}">${Math.round(a.risk)}</strong>` : ''}</td>
        <td class="fi-num">${r.save !== null && r.save > 0 ? `<strong style="color:#1d7a50">${_fi$(r.f.value * r.save / 100)}</strong>/yr` : ''}</td>
      </tr>`;
    };
    body = `
      <div class="fi-sum">
        <div><span>Weighted fund cost now</span><strong>${_fiPct(s.cur)}</strong></div>
        <div><span>With all ideas below</span><strong>${_fiPct(s.sug)}</strong></div>
        <div><span>Estimated yearly savings</span><strong style="color:#1d7a50">${s.savings > 0 ? _fi$(s.savings) : '—'}</strong></div>
        <div><span>Ideas</span><strong>${ideas.length} of ${_fiState.rows.length} funds</strong></div>
      </div>
      <div style="overflow-x:auto"><table class="fi-table">
        <thead><tr><th>Holding</th><th>Value</th><th>Exp. ratio</th><th>Alternative</th><th>Alt. ratio</th><th>Risk</th><th>Savings</th></tr></thead>
        <tbody>${[..._fiState.rows].sort((a, b) => (b.alt ? 1 : 0) - (a.alt ? 1 : 0) || b.f.value - a.f.value).map(tr).join('')}</tbody>
      </table></div>
      <div class="fi-actions">
        <button class="row-act-btn fi-btn" onclick="fiCopy()">📋 Copy ideas for notes</button>
        <button class="row-act-btn fi-btn" onclick="fiRun()">↻ Run again</button>
      </div>
      <div class="fi-note">"Verify" figures are estimates — confirm in ClientWorks, the fund company or Morningstar before recommending, and add confirmed ratios to 88-fund-ideas-data.js.
        Before switching, consider taxes on gains, trading costs, platform availability, share-class eligibility and fit with the client's plan. Expense ratios are only one factor. Risk shows the current score → the alternative's score when it's in the verified table. Advisor use only; never included in client exports.</div>`;
  }
  return `
    <details class="section-card fi-card" ontoggle="_fiState.open=this.open"${openAttr}>
      <summary><span class="fi-title">💡 Fund Ideas</span><span class="fi-chip">Advisor only</span>
        ${_fiState.rows ? `<span class="fi-chip green">${_fiState.rows.filter(r => r.alt).length} ideas</span>` : ''}
        <span style="flex:1"></span><span class="fi-hint">click to show / hide</span></summary>
      <div style="margin-top:12px">${body}</div>
    </details>`;
}

function fiRender() {
  const el = document.getElementById('az-fund-ideas');
  if (el) el.innerHTML = buildFundIdeasHTML();
}

function fiCopy() {
  const rows = (_fiState.rows || []).filter(r => r.alt);
  const s = _fiSummary();
  const lines = [`Fund cost review (${new Date().toLocaleDateString('en-US')}) — weighted expense ratio ${_fiPct(s.cur)} → ${_fiPct(s.sug)}, est. savings ${s.savings > 0 ? _fi$(s.savings) : '$0'}/yr. Figures marked (est.) to be verified.`];
  rows.forEach(r => lines.push(`• ${r.f.ticker} (${_fiPct(r.er.v)}${r.er.confirmed ? '' : ' est.'}) → ${r.alt.ticker} (${_fiPct(r.alt.er.v)}${r.alt.er.confirmed ? '' : ' est.'})${r.alt.onList ? ' [firm model fund]' : ''}: ${r.alt.reason}`));
  const text = lines.join('\n');
  const done = () => { const b = document.querySelector('.fi-actions .fi-btn'); if (b) { b.textContent = '✓ Copied'; setTimeout(() => { b.textContent = '📋 Copy ideas for notes'; }, 1800); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => {});
  else { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
}
