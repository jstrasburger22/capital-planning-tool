/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — Firm model data + portfolio proposal builder
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */
// CAPITAL_PLANNING_MODELS now lives in 65-firm-models-data.js


// ══════════════════════════════════════════════════════════════
// SLEEVE SELECTOR STATE — tracks active sleeve per model
// ══════════════════════════════════════════════════════════════
const _activeSleeveIndex = {}; // modelId -> sleeveIndex

function getActiveSleeve(m) {
  const idx = _activeSleeveIndex[m.id] || 0;
  return m.sleeves[Math.min(idx, m.sleeves.length - 1)];
}

function selectSleeve(modelId, idx) {
  _activeSleeveIndex[modelId] = idx;
  renderMdlGrid();
  // Auto-generate performance if not already cached for this sleeve
  const m = _models.find(x => x.id === modelId);
  if (!m) return;
  const sleeve = m.sleeves ? m.sleeves[Math.min(idx, m.sleeves.length - 1)] : null;
  const hasCached = sleeve ? sleeve.perf && sleeve.perf.ytd != null : m.perf && m.perf.ytd != null;
  if (!hasCached) {
    // Small delay so card renders first
    setTimeout(() => mdlGeneratePerf(modelId, idx), 300);
  }
}


// ══════════════════════════════════════════════════════════════
// PRELOAD + RENDERGRID PATCH
// ══════════════════════════════════════════════════════════════

function preloadCapitalPlanningModels() {
  if (_models.length > 0) return;
  CAPITAL_PLANNING_MODELS.forEach(m => {
    const s = getActiveSleeve(m);
    _models.push({
      ...m,
      holdings: s.holdings || [],
      events:   m.events || [],
    });
  });
  renderMdlGrid();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', preloadCapitalPlanningModels);
} else {
  preloadCapitalPlanningModels();
}

// ════════════════════════════════════════════════════════════════════
// ══ PORTFOLIO PROPOSAL BUILDER ══
// ════════════════════════════════════════════════════════════════════

// State
let _pbState = {
  current: null,            // { portfolio_name, total_value, risk_score, accounts, asset_alloc }
  sleeves: [],              // see schema in pbBuildSleeve
  notes: '',
  uploadedFile: null,
  uploadedFileData: null,
  noCurrent: false          // true = user chose "start from scratch"
};
let _pbSleeveCounter = 0;
let _pbCustomRowCounter = 0;

// ── Reset everything ──
function pbReset() {
  if (!confirm('Start over? This will clear the current portfolio and all sleeves.')) return;
  _pbState = { current: null, sleeves: [], notes: '', uploadedFile: null, uploadedFileData: null, noCurrent: false };
  document.getElementById('pb-current-summary').style.display = 'none';
  document.getElementById('pb-step2').style.display = 'none';
  document.getElementById('pb-step3').style.display = 'none';
  document.getElementById('pb-upload-status').textContent = '';
  document.getElementById('pb-upload-text').textContent = "Click or drop the client's current portfolio file";
  document.getElementById('pb-upload-box').classList.remove('has-file');
  document.getElementById('pb-skip-btn').classList.remove('active');
  document.getElementById('pb-step1-num').classList.remove('done');
  document.getElementById('pb-notes').value = '';
  const list = document.getElementById('pb-sleeves-list');
  if (list) list.innerHTML = '';
}

// ── Skip current portfolio (build from scratch) ──
function pbSkipCurrent() {
  // If already in skip mode, undo
  if (_pbState.noCurrent) {
    _pbState.noCurrent = false;
    document.getElementById('pb-skip-btn').classList.remove('active');
    document.getElementById('pb-step1-num').classList.remove('done');
    if (!_pbState.current) {
      document.getElementById('pb-step2').style.display = 'none';
      document.getElementById('pb-step3').style.display = 'none';
    }
    pbRenderComparison();
    return;
  }
  _pbState.noCurrent = true;
  _pbState.current = null;
  _pbState.uploadedFile = null;
  _pbState.uploadedFileData = null;
  document.getElementById('pb-upload-status').textContent = '';
  document.getElementById('pb-upload-text').textContent = "Click or drop the client's current portfolio file";
  document.getElementById('pb-upload-box').classList.remove('has-file');
  document.getElementById('pb-skip-btn').classList.add('active');
  document.getElementById('pb-step1-num').classList.add('done');
  document.getElementById('pb-current-summary').style.display = 'none';
  document.getElementById('pb-step2').style.display = 'block';
  document.getElementById('pb-step3').style.display = 'block';
  pbRenderSleeves();
  pbRenderComparison();
}

// ── Handle current portfolio file upload ──
async function pbHandleUpload(file) {
  if (typeof _tickerDataReady !== 'undefined') await _tickerDataReady;
  if (!file) return;
  // If user uploads a real file, exit skip mode
  _pbState.noCurrent = false;
  document.getElementById('pb-skip-btn').classList.remove('active');

  _pbState.uploadedFile = file;
  const box = document.getElementById('pb-upload-box');
  const text = document.getElementById('pb-upload-text');
  text.textContent = '⏳ ' + file.name;
  box.classList.add('has-file');
  const status = document.getElementById('pb-upload-status');
  status.classList.remove('err');
  status.textContent = 'Reading file…';

  try {
    const ext = file.name.split('.').pop().toLowerCase();
    const reader = new FileReader();
    const fileData = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file.'));
      if (ext === 'csv') reader.readAsText(file);
      else if (['xlsx','xls','docx','doc'].includes(ext)) reader.readAsArrayBuffer(file);
      else reader.readAsDataURL(file);
    });
    _pbState.uploadedFileData = fileData;

    status.textContent = 'Reading statement…';
    await pbParseCurrent(file, fileData, ext);

    status.textContent = '✓ Parsed successfully';
    text.textContent = '✓ ' + file.name + ' · click to replace';
    document.getElementById('pb-step1-num').classList.add('done');

    pbRenderCurrentSummary();
    document.getElementById('pb-step2').style.display = 'block';
    document.getElementById('pb-step3').style.display = 'block';
    pbRenderSleeves();
    pbRenderComparison();
  } catch (err) {
    console.error(err);
    status.classList.add('err');
    status.textContent = '✗ ' + (err.message || 'Upload failed. Try a different file.');
    text.textContent = "Click or drop the client's current portfolio file";
    box.classList.remove('has-file');
  }
}

// ── AI parse of current portfolio (uses the same engine as the analyzer) ──
async function pbParseCurrent(file, fileData, ext) {
  // CSV / Excel: use the exact same local parser + scoring as the Portfolio Analyzer,
  // so the same file always produces the same score in both tools.
  if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
    let csvText = fileData;
    if (ext !== 'csv') {
      const wb = XLSX.read(fileData, { type:'array' });
      csvText = XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]]);
    }
    if (!csvText || !csvText.trim()) throw new Error('File appears empty.');
    const parsedLocal = parseCSVLocally(csvText);
    if (!parsedLocal || !parsedLocal.accounts.flatMap(a => a.holdings).length) throw new Error('No holdings found in file.');
    const need = parsedLocal.accounts.flatMap(a => a.holdings).filter(h => h._needsScore);
    if (need.length) {
      document.getElementById('pb-upload-status').textContent = `Scoring ${need.length} unknown holding${need.length === 1 ? '' : 's'}…`;
      await scoreUnknownTickersBatch(need);
    }
    _pbFinalizeCurrent(parsedLocal.portfolio_name, parsedLocal.accounts);
    return;
  }

  let fileContent = [];
  if (file.type.startsWith('image/') || (!['pdf','csv','xlsx','xls','docx','doc'].includes(ext))) {
    const b64 = fileData.split(',')[1];
    fileContent = [{ type:'image', source:{ type:'base64', media_type:file.type||'image/png', data:b64 } }];
  } else if (ext === 'pdf') {
    const b64 = fileData.split(',')[1];
    fileContent = [{ type:'document', source:{ type:'base64', media_type:'application/pdf', data:b64 } }];
  } else if (ext === 'csv') {
    fileContent = [{ type:'text', text:'FILE CONTENT (CSV):\n' + fileData }];
  } else if (ext === 'xlsx' || ext === 'xls') {
    const wb = XLSX.read(fileData, { type:'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const csv = XLSX.utils.sheet_to_csv(ws);
    if (!csv.trim()) throw new Error('Excel file appears empty.');
    fileContent = [{ type:'text', text:'FILE CONTENT (Excel as CSV):\n' + csv }];
  } else if (ext === 'docx' || ext === 'doc') {
    const result = await mammoth.extractRawText({ arrayBuffer: fileData });
    if (!result.value.trim()) throw new Error('Word document appears empty.');
    fileContent = [{ type:'text', text:'FILE CONTENT (Word doc):\n' + result.value }];
  }

  // Pull known scores subset to keep prompt manageable
  const fileText = fileContent.map(b => b.text || '').join(' ').toUpperCase();
  const knownScoresObj = {};
  for (const [ticker, score] of Object.entries({...TICKER_SCORES, ..._sessionScoreCache})) {
    const re = new RegExp('\\b' + ticker.replace('.','[.]') + '\\b');
    if (re.test(fileText)) knownScoresObj[ticker] = score;
  }
  Object.assign(knownScoresObj, {SPY:74,QQQ:85,AGG:28,IWM:87,BND:25,TLT:35,VTI:75,GLD:65,IBIT:95});
  const knownScoresJSON = JSON.stringify(knownScoresObj);

  // Pre-extract client first name(s) from account labels (e.g. "Byron - SWM IRA").
  const clientNameHint = buildClientNameHint(fileContent);

  const prompt = `You are a financial risk analyst. Parse this portfolio file and score every holding on a Nitrogen/Riskalyze 0-100 risk scale.

${clientNameHint}For the portfolio_name: use the real client name only — never use "SWM", "LPL", account numbers, or generic terms like "Client Portfolio".

KNOWN RISK SCORES (use these directly):
${knownScoresJSON}

For any ticker NOT in the list above, use your knowledge to assign a score. Calibration:
SPY=74, QQQ=85, AGG=28, TLT=35, HYG=48, GLD=65, EEM=82, IBIT=95
Money market/cash=5, Variable annuity=50, Other annuities=5, Structured note=30, CD=5
Bond FUNDS by duration: T-bill 5, short 13-15, intermediate 26-28, long Treasury 35-42 (never 5 unless a T-bill/money market fund). Individual bonds 10-24 by maturity. Individual stocks never below 78.

CRITICAL — Return ONLY valid JSON, no markdown, no explanation:
{"portfolio_name":"string","accounts":[{"account_name":"string","holdings":[{"ticker":"string","name":"string","type":"string","market_value":number,"allocation_pct":number,"risk_score":number}]}]}

Rules:
- Group by account
- market_value: actual dollar value from file
- allocation_pct: % of THIS account total (0-100)
- No ticker = empty string`;

  const resp = await fetch('/api/proxy', {
    method: 'POST',
    headers: getApiHeaders(),
    body: JSON.stringify({
      model: AI_MODEL,
      max_tokens: 8000,
      messages: [{ role:'user', content: [...fileContent, { type:'text', text:prompt }] }]
    })
  });
  if (!resp.ok) throw new Error(`API error ${resp.status}`);
  const data = await resp.json();
  if (data.error) throw new Error(data.error.message || 'API error');

  const txt = (data.content || []).map(b => b.text || '').join('').replace(/```json|```/g,'').trim();
  const m = txt.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('Could not parse AI response.');
  const parsed = JSON.parse(m[0]);

  _pbFinalizeCurrent(parsed.portfolio_name, parsed.accounts || []);
}

// Score every holding with the shared engine and store the current portfolio
function _pbFinalizeCurrent(portfolioName, rawAccounts) {
  const accounts = (rawAccounts || []).map(acct => ({
    ...acct,
    holdings: (acct.holdings || []).map(h => {
      const x = { ...h, market_value: parseFloat(h.market_value) || 0 };
      applyResolvedScore(x);
      applyHoldingOverride(x);
      return x;
    })
  }));

  // Compute total value and weighted risk score
  let totalValue = 0, weightedScore = 0;
  accounts.forEach(a => {
    (a.holdings || []).forEach(h => {
      const mv = parseFloat(h.market_value) || 0;
      totalValue += mv;
      weightedScore += mv * (parseFloat(h.risk_score) || 50);
    });
  });
  const overallRisk = totalValue > 0 ? Math.round(weightedScore / totalValue) : 50;

  _pbState.current = {
    portfolio_name: portfolioName || 'Client Portfolio',
    total_value: totalValue,
    risk_score: overallRisk,
    accounts: accounts,
    asset_alloc: pbComputeAssetAlloc(accounts)
  };
}

// ── Compute asset class allocation from a flat list of holdings ──
function pbComputeAssetAlloc(accounts) {
  let eq=0, fi=0, cash=0, alt=0, ann=0, sn=0;
  accounts.forEach(a => {
    (a.holdings || []).forEach(h => {
      const mv = parseFloat(h.market_value) || 0;
      if (mv <= 0) return;
      const b = assetBucket(h);
      if (b === 'Annuities') ann += mv;
      else if (b === 'Structured Notes') sn += mv;
      else if (b === 'Cash') cash += mv;
      else if (b === 'Fixed Income') fi += mv;
      else if (b === 'Alternatives') alt += mv;
      else eq += mv;
    });
  });
  const total = eq+fi+cash+alt+ann+sn || 1;
  return {
    Equities: eq/total*100,
    'Fixed Income': fi/total*100,
    Cash: cash/total*100,
    Annuities: ann/total*100,
    'Structured Notes': sn/total*100,
    Alternatives: alt/total*100
  };
}

// ── Render current portfolio summary card ──
function pbRenderCurrentSummary() {
  const c = _pbState.current;
  if (!c) return;
  const box = document.getElementById('pb-current-summary');
  const col = riskColor(c.risk_score);
  const acctCount = (c.accounts || []).length;
  const positionsCount = c.accounts.reduce((s,a) => s + (a.holdings||[]).length, 0);
  box.innerHTML = `
    <div class="pb-summary-card">
      <div>
        <div class="pb-sum-label">Client</div>
        <div class="pb-sum-val">${formatPortfolioTitle(c.portfolio_name)}</div>
        <div style="font-size:.6rem;color:rgba(255,255,255,.5);margin-top:4px">${acctCount} account${acctCount===1?'':'s'} · ${positionsCount} position${positionsCount===1?'':'s'}</div>
      </div>
      <div style="text-align:center">
        <div class="pb-sum-label">Total Value</div>
        <div class="pb-sum-val">$${Math.round(c.total_value).toLocaleString('en-US')}</div>
      </div>
      <div style="text-align:center">
        <div class="pb-sum-label">Risk Score</div>
        <div class="pb-sum-val pb-sum-score" style="color:${col}">${c.risk_score}</div>
        <div style="font-size:.6rem;color:rgba(255,255,255,.6)">${riskLevelLabel(c.risk_score)}</div>
      </div>
    </div>`;
  box.style.display = 'block';
}

// ── Sleeve schema:
// { id, sourceType: 'cp-model'|'custom', modelId?, modelName, sleeveName?, weight, holdings: [{ticker,name,type,weight,risk_score}], risk_score }

function pbBuildSleeve(opts) {
  _pbSleeveCounter++;
  return {
    id: 'sl-' + _pbSleeveCounter,
    ...opts
  };
}

// ── Render the sleeves list ──
function pbRenderSleeves() {
  const list = document.getElementById('pb-sleeves-list');
  if (!list) return;
  if (!_pbState.sleeves.length) {
    list.innerHTML = '<div class="pb-empty">No sleeves added yet. Add a Capital Planning model or a custom sleeve below.</div>';
  } else {
    list.innerHTML = _pbState.sleeves.map(s => pbRenderSleeveCard(s)).join('');
  }
  pbUpdateWeightTotal();
  pbRenderComparison();
}

function pbRenderSleeveCard(s) {
  const col = riskColor(s.risk_score);
  const holdingsPreview = (s.holdings || []).slice(0, 6).map(h => {
    const w = parseFloat(h.weight) || 0;
    const label = (h.ticker ? h.ticker + ' · ' : '') + (h.name || h.ticker || '—');
    return `<div class="pb-sleeve-holding-row"><span style="color:var(--navy);font-weight:600">${label}</span><span>${w.toFixed(1)}%</span></div>`;
  }).join('');
  const moreCount = (s.holdings || []).length - 6;
  const moreLine = moreCount > 0 ? `<div class="pb-sleeve-holding-row" style="color:var(--slate-lt);font-style:italic">+ ${moreCount} more holding${moreCount===1?'':'s'}</div>` : '';

  return `
    <div class="pb-sleeve-card" id="${s.id}">
      <div class="pb-sleeve-head">
        <div>
          <div class="pb-sleeve-name">${s.modelName || 'Custom Sleeve'}</div>
          <div class="pb-sleeve-sub">${s.sourceType === 'cp-model' ? '🏛️ CP Model' : '✏️ Custom'} ${s.sleeveName ? '· ' + s.sleeveName : ''} · ${(s.holdings||[]).length} holding${(s.holdings||[]).length===1?'':'s'}</div>
        </div>
        <div class="pb-sleeve-weight-wrap pb-export-static">
          <input class="pb-sleeve-weight" type="number" min="0" max="100" step="0.1" value="${s.weight}" oninput="pbUpdateSleeveWeight('${s.id}', this.value)">
          <span class="pb-sleeve-pct">%</span>
        </div>
        <div style="text-align:center">
          <div class="pb-sleeve-risk-lbl">Risk</div>
          <div class="pb-sleeve-risk" style="color:${col}">${Math.round(s.risk_score)}</div>
          ${s.published_score != null ? `<div style="font-size:.5rem;letter-spacing:.06em;color:var(--slate-lt);margin-top:2px">LPL: ${s.published_score}</div>` : ''}
        </div>
        <button class="pb-sleeve-del pb-no-export" title="Remove sleeve" onclick="pbDeleteSleeve('${s.id}')">✕</button>
      </div>
      ${holdingsPreview ? `<div class="pb-sleeve-holdings">${holdingsPreview}${moreLine}</div>` : ''}
    </div>`;
}

function pbUpdateSleeveWeight(sleeveId, val) {
  const s = _pbState.sleeves.find(x => x.id === sleeveId);
  if (!s) return;
  s.weight = parseFloat(val) || 0;
  pbUpdateWeightTotal();
  pbRenderComparison();
}

function pbUpdateWeightTotal() {
  const total = _pbState.sleeves.reduce((s, x) => s + (parseFloat(x.weight) || 0), 0);
  const el = document.getElementById('pb-weight-total');
  if (!el) return;
  el.innerHTML = `Total weight: <span class="pb-tot-num">${total.toFixed(1)}%</span>`;
  el.classList.remove('warn','ok');
  if (Math.abs(total - 100) < 0.01) el.classList.add('ok');
  else el.classList.add('warn');
}

function pbDeleteSleeve(sleeveId) {
  const s = _pbState.sleeves.find(x => x.id === sleeveId);
  if (!s) return;
  if (!confirm(`Remove the "${s.modelName}" sleeve?`)) return;
  _pbState.sleeves = _pbState.sleeves.filter(x => x.id !== sleeveId);
  pbRenderSleeves();
}

// ── Compute weighted risk score for a sleeve from its holdings ──
function pbComputeSleeveRisk(holdings) {
  const totalW = holdings.reduce((s, h) => s + (parseFloat(h.weight) || 0), 0);
  if (totalW <= 0) return 50;
  const weighted = holdings.reduce((s, h) => s + (parseFloat(h.weight) || 0) * (parseFloat(h.risk_score) || 50), 0);
  return weighted / totalW;
}

// ── CP MODEL SLEEVE MODAL ──
function pbOpenAddModelSleeve() {
  const sel = document.getElementById('pb-model-select');
  sel.innerHTML = '<option value="">— Select a Capital Planning model —</option>' +
    CAPITAL_PLANNING_MODELS.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
  document.getElementById('pb-model-weight').value = '';
  document.getElementById('pb-model-preview').style.display = 'none';
  document.getElementById('pb-model-sleeve-wrap').style.display = 'none';
  document.getElementById('pb-model-overlay').style.display = 'flex';
}

function pbCloseModelModal() {
  document.getElementById('pb-model-overlay').style.display = 'none';
}

function pbUpdateModelPreview(resetSleeve) {
  const modelId = document.getElementById('pb-model-select').value;
  if (!modelId) {
    document.getElementById('pb-model-preview').style.display = 'none';
    document.getElementById('pb-model-sleeve-wrap').style.display = 'none';
    return;
  }
  const model = CAPITAL_PLANNING_MODELS.find(m => m.id === modelId);
  if (!model) return;

  // Only repopulate the sleeve dropdown when the model itself changes (resetSleeve=true).
  // When called from the sleeve onchange, preserve the user's selected index.
  const sleeveWrap = document.getElementById('pb-model-sleeve-wrap');
  const sleeveSel  = document.getElementById('pb-model-sleeve-select');
  if (model.sleeves && model.sleeves.length > 1) {
    if (resetSleeve || sleeveSel.dataset.modelId !== modelId) {
      sleeveSel.innerHTML = model.sleeves.map((sl, i) => `<option value="${i}">${sl.name}</option>`).join('');
      sleeveSel.value = '0';
      sleeveSel.dataset.modelId = modelId;
    }
    sleeveWrap.style.display = 'block';
  } else {
    sleeveWrap.style.display = 'none';
    sleeveSel.dataset.modelId = modelId;
  }
  const sleeveIdx = (model.sleeves && model.sleeves.length > 1) ? (parseInt(sleeveSel.value)||0) : 0;
  const sleeve = (model.sleeves || [])[sleeveIdx];
  if (!sleeve) return;

  const risk = pbComputeSleeveRisk(sleeve.holdings.map(h => applyResolvedScore({ ...h })));
  const col = riskColor(risk);
  const holdingsHtml = sleeve.holdings.map(h =>
    `<div style="display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid var(--border)">
       <span style="font-weight:600;color:var(--navy)">${h.ticker || '—'}</span>
       <span style="color:var(--slate);flex:1;margin:0 8px;font-size:.72rem">${h.name || ''}</span>
       <span style="font-weight:700;color:var(--navy)">${(parseFloat(h.weight)||0).toFixed(1)}%</span>
     </div>`).join('');

  // Build LPL published reference badges if present
  const refBits = [];
  if (sleeve.published_score != null)     refBits.push(`LPL Risk <strong>${sleeve.published_score}</strong>`);
  if (sleeve.published_exp_ratio != null) refBits.push(`Exp Ratio <strong>${sleeve.published_exp_ratio.toFixed(2)}%</strong>`);
  if (sleeve.published_yield != null)     refBits.push(`Yield <strong>${sleeve.published_yield.toFixed(2)}%</strong>`);
  const refRow = refBits.length
    ? `<div style="margin:6px 0 10px;padding:8px 10px;background:#f3eede;border-left:3px solid var(--gold);font-size:.7rem;color:var(--navy);border-radius:4px">
         <span style="font-size:.55rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--slate);margin-right:8px">Per LPL Factsheet</span>
         ${refBits.join(' &nbsp;·&nbsp; ')}
       </div>`
    : '';

  document.getElementById('pb-model-preview').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div><strong>${model.name}</strong>${sleeve.name && sleeve.name !== 'Current' ? ' · ' + sleeve.name : ''}</div>
      <div><span style="color:${col};font-family:'Playfair Display',serif;font-size:1.2rem;font-weight:700">${Math.round(risk)}</span> <span style="font-size:.65rem;color:var(--slate-lt)">risk score</span></div>
    </div>
    ${refRow}
    ${holdingsHtml}`;
  document.getElementById('pb-model-preview').style.display = 'block';
}

function pbConfirmModelSleeve() {
  const modelId = document.getElementById('pb-model-select').value;
  const weight = parseFloat(document.getElementById('pb-model-weight').value);
  if (!modelId) { alert('Please select a model.'); return; }
  if (isNaN(weight) || weight <= 0 || weight > 100) { alert('Enter a weight between 0 and 100.'); return; }
  const model = CAPITAL_PLANNING_MODELS.find(m => m.id === modelId);
  if (!model) return;
  const sleeveIdx = (model.sleeves && model.sleeves.length > 1)
    ? (parseInt(document.getElementById('pb-model-sleeve-select').value)||0)
    : 0;
  const sleeve = (model.sleeves || [])[sleeveIdx];
  if (!sleeve) { alert('Selected model has no holdings.'); return; }

  // Score the model's holdings with the shared engine (verified table first)
  const holdings = sleeve.holdings.map(h => applyResolvedScore({ ...h }));
  const risk = pbComputeSleeveRisk(holdings);

  _pbState.sleeves.push(pbBuildSleeve({
    sourceType: 'cp-model',
    modelId,
    modelName: model.name,
    sleeveName: sleeve.name && sleeve.name !== 'Current' ? sleeve.name : '',
    weight,
    holdings,
    risk_score: risk,
    published_score: sleeve.published_score,
    published_exp_ratio: sleeve.published_exp_ratio,
    published_yield: sleeve.published_yield
  }));

  pbCloseModelModal();
  pbRenderSleeves();
}

// ── CUSTOM SLEEVE MODAL ──
function pbOpenAddCustomSleeve() {
  document.getElementById('pb-custom-name').value = '';
  document.getElementById('pb-custom-weight').value = '';
  document.getElementById('pb-custom-holdings-list').innerHTML = '';
  pbAddCustomRow(); // start with one empty row
  document.getElementById('pb-custom-overlay').style.display = 'flex';
}

function pbCloseCustomModal() {
  document.getElementById('pb-custom-overlay').style.display = 'none';
}

function pbAddCustomRow() {
  _pbCustomRowCounter++;
  const id = 'pbcr-' + _pbCustomRowCounter;
  const row = document.createElement('div');
  row.className = 'aa-holding-row';
  row.id = id;
  row.style.cssText = 'display:grid;grid-template-columns:90px 1fr 80px 75px 32px;gap:8px;margin-bottom:6px';
  row.innerHTML = `
    <input class="aa-input" placeholder="TICKER" style="text-transform:uppercase">
    <input class="aa-input" placeholder="Name / description">
    <input class="aa-input" type="number" min="0" max="100" step="0.1" placeholder="Weight">
    <input class="aa-input" type="number" min="0" max="100" placeholder="Risk">
    <button class="aa-remove-btn" onclick="this.closest('.aa-holding-row').remove()" title="Remove">✕</button>`;
  document.getElementById('pb-custom-holdings-list').appendChild(row);
}

function pbConfirmCustomSleeve() {
  const name = document.getElementById('pb-custom-name').value.trim();
  const weight = parseFloat(document.getElementById('pb-custom-weight').value);
  if (!name) { alert('Please enter a sleeve name.'); return; }
  if (isNaN(weight) || weight <= 0 || weight > 100) { alert('Enter a sleeve weight between 0 and 100.'); return; }

  const rows = document.querySelectorAll('#pb-custom-holdings-list .aa-holding-row');
  const holdings = [];
  rows.forEach(row => {
    const inputs = row.querySelectorAll('input');
    const ticker = (inputs[0].value || '').trim().toUpperCase();
    const hname = (inputs[1].value || '').trim();
    const w = parseFloat(inputs[2].value);
    let r = parseInt(inputs[3].value, 10);
    if (!ticker && !hname) return; // skip blank rows
    if (isNaN(w) || w <= 0) return; // require a weight

    // Auto-score with the shared engine if no risk was typed in
    const rs = resolveHoldingScore({ ticker, name: hname, type: '' });
    const typed = !isNaN(r);
    if (!typed) r = rs.score;
    holdings.push({
      ticker,
      name: hname || ticker,
      type: rs.src === 'rule' ? rs.type : 'Custom',
      weight: w,
      risk_score: r,
      _src: typed ? 'manual' : rs.src
    });
  });

  if (!holdings.length) { alert('Add at least one holding with a weight greater than zero.'); return; }

  // Normalize: weights inside the sleeve should sum to 100 for the rollup math.
  // If user gave dollar-ish weights or a partial set, we still rescale to make calc clean.
  const sumW = holdings.reduce((s, h) => s + h.weight, 0);
  if (sumW > 0 && Math.abs(sumW - 100) > 0.5) {
    holdings.forEach(h => { h.weight = h.weight / sumW * 100; });
  }
  const risk = pbComputeSleeveRisk(holdings);

  _pbState.sleeves.push(pbBuildSleeve({
    sourceType: 'custom',
    modelId: null,
    modelName: name,
    sleeveName: '',
    weight,
    holdings,
    risk_score: risk
  }));

  pbCloseCustomModal();
  pbRenderSleeves();
}

// ── Compute proposed portfolio risk + asset allocation from sleeves ──
function pbComputeProposed() {
  const totalW = _pbState.sleeves.reduce((s, x) => s + (parseFloat(x.weight) || 0), 0);
  if (totalW <= 0) return { risk: null, alloc: null, totalWeight: 0 };

  // Weighted risk score across sleeves
  const weightedRisk = _pbState.sleeves.reduce((s, x) =>
    s + (parseFloat(x.weight) || 0) * (parseFloat(x.risk_score) || 50), 0) / totalW;

  // Asset allocation: aggregate holdings across sleeves
  // Each holding's contribution to the overall portfolio % is:
  //   (sleeveWeight / totalW) × (holdingWeight / 100)
  const buckets = { Equities:0, 'Fixed Income':0, Cash:0, Annuities:0, 'Structured Notes':0, Alternatives:0 };
  _pbState.sleeves.forEach(sl => {
    const sleeveShare = (parseFloat(sl.weight) || 0) / totalW;
    const innerSum = sl.holdings.reduce((s, h) => s + (parseFloat(h.weight)||0), 0) || 1;
    sl.holdings.forEach(h => {
      const w = (parseFloat(h.weight) || 0) / innerSum;
      const overallShare = sleeveShare * w * 100;
      const b = assetBucket(h);
      const key = (b === 'Debit') ? 'Equities' : b;
      buckets[key] = (buckets[key] || 0) + overallShare;
    });
  });

  return { risk: Math.round(weightedRisk), alloc: buckets, totalWeight: totalW };
}

// ── Render the comparison panel ──
function pbRenderComparison() {
  const c = _pbState.current;
  const noCurrent = _pbState.noCurrent === true;
  const p = pbComputeProposed();
  const wrap = document.getElementById('pb-comparison');
  if (!wrap) return;
  if (!c && !noCurrent) { wrap.innerHTML = ''; return; }

  const noProposed = !p.risk;
  const cCol = c ? riskColor(c.risk_score) : '#a8b8cc';
  const pCol = noProposed ? '#a8b8cc' : riskColor(p.risk);
  const delta = (noProposed || noCurrent) ? null : (p.risk - c.risk_score);
  const deltaClass = delta === null ? 'pb-delta-flat' : (delta > 0 ? 'pb-delta-up' : delta < 0 ? 'pb-delta-down' : 'pb-delta-flat');
  const deltaArrow = delta === null ? '—' : (delta > 0 ? '▲' : delta < 0 ? '▼' : '◆');

  // Asset allocation rows — show both current and proposed bars (current omitted in scratch mode)
  const allocKeys = ['Equities','Fixed Income','Cash','Annuities','Structured Notes','Alternatives'];
  const bucketColors = {
    'Equities':'#2d5a8a', 'Fixed Income':'#22a06b', 'Cash':'#6b7e96',
    'Annuities':'#9b59b6', 'Structured Notes':'#d4820a', 'Alternatives':'#c9a84c'
  };
  const allocRows = allocKeys.filter(k => (c && (c.asset_alloc[k] || 0) > 0.05) || (p.alloc && p.alloc[k] > 0.05)).map(k => {
    const cv = c ? (c.asset_alloc[k] || 0) : 0;
    const pv = p.alloc ? (p.alloc[k] || 0) : 0;
    const bc = bucketColors[k];
    return `
      <div class="pb-alloc-row">
        <div class="pb-alloc-label">${k}</div>
        <div class="pb-alloc-bar-wrap">
          ${noCurrent
            ? '<div style="font-size:.65rem;color:var(--slate-lt);font-style:italic;text-align:center">—</div>'
            : `<div class="pb-alloc-bar-bg"><div class="pb-alloc-bar-fill" style="width:${cv.toFixed(1)}%;background:${bc}"></div></div>
               <div class="pb-alloc-pct">${cv.toFixed(1)}%</div>`}
        </div>
        <div class="pb-alloc-bar-wrap">
          <div class="pb-alloc-bar-bg"><div class="pb-alloc-bar-fill" style="width:${pv.toFixed(1)}%;background:${bc}"></div></div>
          <div class="pb-alloc-pct">${pv.toFixed(1)}%</div>
        </div>
      </div>`;
  }).join('');

  // Sleeve composition table
  const sleeveRows = _pbState.sleeves.map(s => {
    const col = riskColor(s.risk_score);
    return `<tr>
      <td style="font-weight:700;color:var(--navy);font-size:.78rem;padding:6px 8px">${s.modelName}${s.sleeveName ? ' · ' + s.sleeveName : ''}</td>
      <td style="font-size:.7rem;color:var(--slate);padding:6px 8px">${s.sourceType === 'cp-model' ? 'CP Model' : 'Custom'}</td>
      <td style="text-align:center;font-weight:700;font-family:'Playfair Display',serif;padding:6px 8px">${s.weight.toFixed(1)}%</td>
      <td style="text-align:center;color:${col};font-weight:700;font-family:'Playfair Display',serif;padding:6px 8px">${Math.round(s.risk_score)}</td>
    </tr>`;
  }).join('');

  // Current-side card content (real data, or "scratch" placeholder)
  const currentCardBody = noCurrent ? `
        <div class="pb-compare-head">Current Portfolio</div>
        <div class="pb-compare-score" style="color:#a8b8cc;font-size:2.6rem">—</div>
        <div class="pb-compare-level" style="color:var(--slate-lt);font-style:italic">Starting from scratch</div>
        <div class="pb-compare-bar-bg"><div class="pb-compare-bar-fill" style="width:0%"></div></div>
        <div class="pb-compare-stat" style="font-style:italic;color:var(--slate-lt)"><span>No current portfolio</span><strong>—</strong></div>
        <div class="pb-compare-stat" style="font-style:italic;color:var(--slate-lt)"><span>Building a new allocation</span><strong>—</strong></div>` : `
        <div class="pb-compare-head">Current Portfolio</div>
        <div class="pb-compare-score" style="color:${cCol}">${c.risk_score}</div>
        <div class="pb-compare-level">${riskLevelLabel(c.risk_score)}</div>
        <div class="pb-compare-bar-bg"><div class="pb-compare-bar-fill" style="width:${c.risk_score}%;background:${cCol}"></div></div>
        <div class="pb-compare-stat"><span>Total Value</span><strong>$${Math.round(c.total_value).toLocaleString('en-US')}</strong></div>
        <div class="pb-compare-stat"><span>Accounts</span><strong>${(c.accounts||[]).length}</strong></div>
        <div class="pb-compare-stat"><span>Positions</span><strong>${c.accounts.reduce((s,a)=>s+(a.holdings||[]).length,0)}</strong></div>`;

  // Proposed-side bottom stat depends on whether we have a current total to anchor to
  const proposedTotalStat = c
    ? `<div class="pb-compare-stat"><span>Estimated Total</span><strong>$${Math.round(c.total_value).toLocaleString('en-US')}</strong></div>`
    : '';

  wrap.innerHTML = `
    <div class="pb-compare-grid">
      <div class="pb-compare-col">${currentCardBody}</div>
      <div class="pb-compare-col proposed">
        <div class="pb-compare-head proposed">Proposed Portfolio</div>
        <div class="pb-compare-score" style="color:${pCol}">${noProposed ? '—' : p.risk}</div>
        <div class="pb-compare-level">${noProposed ? 'Add sleeves to build' : riskLevelLabel(p.risk)}</div>
        <div class="pb-compare-bar-bg"><div class="pb-compare-bar-fill" style="width:${noProposed?0:p.risk}%;background:${pCol}"></div></div>
        <div class="pb-compare-stat"><span>Sleeves</span><strong>${_pbState.sleeves.length}</strong></div>
        <div class="pb-compare-stat"><span>Weight Allocated</span><strong style="color:${Math.abs(p.totalWeight-100)<0.01?'var(--green)':'#c0392b'}">${p.totalWeight.toFixed(1)}%</strong></div>
        ${proposedTotalStat}
      </div>
    </div>

    ${(!noProposed && !noCurrent) ? `
    <div class="pb-delta-banner">
      <div>
        <div class="pb-delta-label">Risk Score Change</div>
        <div style="font-size:.85rem;color:#fff;margin-top:2px">${c.risk_score} → ${p.risk}</div>
      </div>
      <div style="text-align:right">
        <div class="pb-delta-label">Delta</div>
        <div class="pb-delta-val ${deltaClass}">${deltaArrow} ${delta>0?'+':''}${delta} pts</div>
      </div>
    </div>` : ''}

    <div style="margin-top:22px">
      <div style="font-size:.65rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--slate);margin-bottom:10px">${noCurrent ? 'Proposed Allocation' : 'Asset Allocation Comparison'}</div>
      <div class="pb-alloc-row" style="border-bottom:2px solid var(--navy);padding-bottom:6px">
        <div style="font-size:.6rem;color:var(--slate-lt);font-weight:700;letter-spacing:.08em;text-transform:uppercase">Asset Class</div>
        <div style="font-size:.6rem;color:var(--slate-lt);font-weight:700;letter-spacing:.08em;text-transform:uppercase">${noCurrent ? '—' : 'Current'}</div>
        <div style="font-size:.6rem;color:var(--gold);font-weight:700;letter-spacing:.08em;text-transform:uppercase">Proposed</div>
      </div>
      ${allocRows || '<div style="padding:14px;text-align:center;color:var(--slate-lt);font-size:.74rem;font-style:italic">No allocation data yet — add sleeves to see the breakdown.</div>'}
    </div>

    ${sleeveRows ? `
    <div style="margin-top:22px">
      <div style="font-size:.65rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--slate);margin-bottom:10px">Proposed Sleeve Composition</div>
      <table style="width:100%;border-collapse:collapse;font-family:'Nunito Sans',sans-serif">
        <thead>
          <tr style="border-bottom:2px solid var(--navy)">
            <th style="text-align:left;font-size:.6rem;color:var(--slate-lt);font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:6px 8px">Sleeve</th>
            <th style="text-align:left;font-size:.6rem;color:var(--slate-lt);font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:6px 8px">Source</th>
            <th style="text-align:center;font-size:.6rem;color:var(--slate-lt);font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:6px 8px">Weight</th>
            <th style="text-align:center;font-size:.6rem;color:var(--slate-lt);font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:6px 8px">Risk</th>
          </tr>
        </thead>
        <tbody>${sleeveRows}</tbody>
      </table>
    </div>` : ''}
  `;
}

// ── Save proposal as PDF (uses existing saveAsImage on the proposal view) ──
function pbSaveAsImage() {
  if (!_pbState.current && !_pbState.noCurrent) { alert('Upload a current portfolio first, or click "Start from scratch" to skip.'); return; }
  if (!_pbState.sleeves.length) { alert('Add at least one sleeve before saving.'); return; }
  pbPrepForExport();
  saveAsImage('view-proposal', null, 'portfolio-proposal');
  pbRestoreAfterExport();
}

// ── Download as standalone HTML ──
function pbDownloadHtml() {
  if (!_pbState.current && !_pbState.noCurrent) { alert('Upload a current portfolio first, or click "Start from scratch" to skip.'); return; }
  if (!_pbState.sleeves.length) { alert('Add at least one sleeve before saving.'); return; }
  pbPrepForExport();
  saveAsImage('view-proposal', null, 'portfolio-proposal', true);
  pbRestoreAfterExport();
}

// ── Pre-export DOM prep: persist typed input/textarea values into HTML attributes ──
// so innerHTML capture preserves them.
function pbPrepForExport() {
  const view = document.getElementById('view-proposal');
  if (!view) return;
  // Textarea: copy value into textContent (textContent becomes the inner HTML of <textarea>)
  const ta = document.getElementById('pb-notes');
  if (ta) {
    _pbState.notes = ta.value || '';
    ta.textContent = _pbState.notes;
  }
  // Number/text inputs: sync .value into the value attribute
  view.querySelectorAll('input').forEach(inp => {
    if (inp.value !== undefined && inp.value !== null) inp.setAttribute('value', inp.value);
  });
}

function pbRestoreAfterExport() {
  // No restore needed — saveAsImage captures innerHTML synchronously, and the
  // attribute-sync above does not break the live UI (DOM .value still drives display).
}

// ── Bring the Analyzer's portfolio straight into the proposal ──
function pbRefreshAnalyzerButton() {
  const btn = document.getElementById('pb-from-analyzer-btn');
  if (!btn) return;
  const has = Array.isArray(_portfolioAccounts) && _portfolioAccounts.length > 0;
  btn.style.display = has ? '' : 'none';
  if (has) {
    const t = document.getElementById('az-portfolio-title');
    const nm = t ? t.textContent.replace('✎', '').trim() : '';
    const sc = document.getElementById('az-score');
    const el = document.getElementById('pb-from-analyzer-title');
    if (el) el.textContent = 'Use ' + (nm || 'the Analyzer portfolio') + (sc && sc.textContent ? ' (risk ' + sc.textContent.trim() + ')' : '');
  }
}
function pbUseAnalyzerPortfolio() {
  if (!_portfolioAccounts || !_portfolioAccounts.length) { alert('Run the Portfolio Analyzer first.'); return; }
  const accounts = _portfolioAccounts.map(a => {
    const hs = (a.holdings || []).map(h => ({ ...h }));
    if ((a.cash_added || 0) > 0) hs.push({ ticker:'CASH', name:'Cash', type:'Cash / Money Market', market_value:a.cash_added, risk_score:5, _src:'rule' });
    return { account_name: a.account_name, holdings: hs, cash_added: a.cash_added || 0 };
  });
  const totalValue = _portfolioAccounts.reduce((s, a) =>
    s + (a.holdings || []).reduce((x, h) => x + (parseFloat(h.market_value) || 0), 0) + (a.cash_added || 0), 0);
  const scoreEl = document.getElementById('az-score');
  const titleEl = document.getElementById('az-portfolio-title');
  _pbState.noCurrent = false;
  _pbState.current = {
    portfolio_name: titleEl ? titleEl.textContent.replace('✎', '').trim() : 'Client Portfolio',
    total_value: totalValue,
    risk_score: parseInt(scoreEl && scoreEl.textContent, 10) || 50,   // identical to the Analyzer banner
    accounts,
    asset_alloc: pbComputeAssetAlloc(accounts)
  };
  document.getElementById('pb-skip-btn').classList.remove('active');
  document.getElementById('pb-upload-status').classList.remove('err');
  document.getElementById('pb-upload-status').textContent = '✓ Loaded from the Portfolio Analyzer';
  document.getElementById('pb-step1-num').classList.add('done');
  pbRenderCurrentSummary();
  document.getElementById('pb-step2').style.display = 'block';
  document.getElementById('pb-step3').style.display = 'block';
  pbRenderSleeves();
  pbRenderComparison();
}
(function () {
  const _prevShowView = window.showView;
  window.showView = function (name) {
    _prevShowView(name);
    if (name === 'proposal') pbRefreshAnalyzerButton();
  };
})();

// Keep notes in sync as the user types (for export)
document.addEventListener('input', e => {
  if (e.target && e.target.id === 'pb-notes') _pbState.notes = e.target.value;
});
