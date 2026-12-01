/* ═══════════════════════════════════════════════════════════
   Capital Planning Wealth Management — AI model setting, API headers, shared CSS collector for exports
   Load order matters: files share one global scope and are loaded
   in numeric order by index.html.
   ═══════════════════════════════════════════════════════════ */

  // AI model used for every call through /api/proxy. Change it here once.
  // If the proxy / API rejects the newer model, every call automatically retries with
  // AI_MODEL_FALLBACK (and keeps using it for the rest of the session).
  const AI_MODEL          = 'claude-sonnet-5-5';
  const AI_MODEL_FALLBACK = 'claude-sonnet-4-6';
  let   _aiFallbackActive = false;

  (function installAIModelFallback() {
    const _origFetch = window.fetch.bind(window);
    const looksLikeModelError = txt => /model/i.test(txt) && /not.?found|invalid|not.?allowed|unsupported|does not exist|unknown|permission|not available/i.test(txt);
    window.fetch = async function (input, init) {
      const url = typeof input === 'string' ? input : ((input && input.url) || '');
      if (!/\/api\/proxy(\?|$)/.test(url) || !init || typeof init.body !== 'string') return _origFetch(input, init);
      let body;
      try { body = JSON.parse(init.body); } catch (e) { return _origFetch(input, init); }
      if (!body || !body.model || body.model === AI_MODEL_FALLBACK) return _origFetch(input, init);
      const withModel = m => Object.assign({}, init, { body: JSON.stringify(Object.assign({}, body, { model: m })) });
      if (_aiFallbackActive) return _origFetch(input, withModel(AI_MODEL_FALLBACK));
      const resp = await _origFetch(input, init);
      let txt = '';
      try { txt = await resp.clone().text(); } catch (e) { return resp; }
      const isModelErr = (!resp.ok && [400, 403, 404, 422].includes(resp.status) && looksLikeModelError(txt)) ||
                         (resp.ok && (() => { try { const d = JSON.parse(txt); return !!(d && d.error && looksLikeModelError(JSON.stringify(d.error))); } catch (e) { return false; } })());
      if (!isModelErr) return resp;
      _aiFallbackActive = true;
      console.warn('[AI] ' + AI_MODEL + ' was rejected — using ' + AI_MODEL_FALLBACK + ' for this session.');
      return _origFetch(input, withModel(AI_MODEL_FALLBACK));
    };
  })();

  function collectAllCSS() {
    let css = Array.from(document.querySelectorAll('style')).map(s => s.textContent).join('\n');
    try {
      for (const sheet of document.styleSheets) {
        if (sheet.ownerNode && sheet.ownerNode.tagName === 'STYLE') continue; // already captured
        if (sheet.href && sheet.href.indexOf('fonts.googleapis') !== -1) continue; // fonts load via link tag
        try { css += '\n' + Array.from(sheet.cssRules).map(r => r.cssText).join('\n'); } catch (e) { /* cross-origin */ }
      }
    } catch (e) {}
    return css;
  }

  function getApiHeaders() {
    return {
      'Content-Type': 'application/json',
    };
  }

  function submitApiKey() {}
  function reopenApiKeyModal() {}
