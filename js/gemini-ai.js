window.ExamApp = window.ExamApp || {};

(function () {
  const DEFAULT_MODEL_BY_PROVIDER = {
    gemini: 'gemini-3.5-flash-lite',
    openai: 'gpt-5-mini',
    claude: 'claude-sonnet-4-5',
    deepseek: 'deepseek-chat',
    openrouter: 'google/gemini-2.5-flash',
    groq: 'llama-3.3-70b-versatile',
    xai: 'grok-3-mini'
  };

  const FALLBACK_MODELS_BY_PROVIDER = {
    gemini: ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'],
    openai: ['gpt-5-mini', 'gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4o'],
    claude: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-3-5-sonnet-latest'],
    deepseek: ['deepseek-chat', 'deepseek-reasoner'],
    openrouter: ['google/gemini-2.5-flash', 'openai/gpt-4o-mini'],
    groq: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
    xai: ['grok-3-mini', 'grok-3']
  };

  const PROVIDER_LABEL_MAP = {
    gemini: 'Google Gemini (Google AI Studio)',
    openai: 'OpenAI ChatGPT',
    claude: 'Anthropic Claude',
    deepseek: 'DeepSeek AI',
    openrouter: 'OpenRouter',
    groq: 'Groq Cloud',
    xai: 'xAI Grok'
  };

  const SHORT_PROVIDER_MAP = {
    gemini: 'Gemini',
    openai: 'ChatGPT',
    claude: 'Claude',
    deepseek: 'DeepSeek',
    openrouter: 'OpenRouter',
    groq: 'Groq',
    xai: 'xAI'
  };

  const SHARED_API_KEY_STORAGE = 'ptdtnt_shared_ai_api_key_v1';

  const OPENAI_COMPAT_ENDPOINTS = {
    openai: 'https://api.openai.com/v1/chat/completions',
    deepseek: 'https://api.deepseek.com/v1/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    xai: 'https://api.x.ai/v1/chat/completions'
  };

  function sanitizeApiKey(raw) {
    let s = String(raw || '')
      .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
      .trim();
    if (!s) return '';
    // Bỏ tiền tố biến môi trường nếu người dùng copy cả dòng (.env) hoặc chữ Bearer
    s = s.replace(/^(?:export\s+)?(?:GEMINI|GOOGLE|OPENAI|ANTHROPIC|CLAUDE|DEEPSEEK|OPENROUTER|GROQ|XAI)?_?API_?KEY\s*=\s*/i, '');
    s = s.replace(/^Bearer\s+/i, '');
    s = s.replace(/^["'`]+|["'`;,]+$/g, '').trim();
    s = s.replace(/\s+/g, '');
    return s;
  }

  function isOpenAiModel(model) {
    return /^gpt-|^o[134]-/i.test(String(model || '').trim());
  }

  function isClaudeModel(model) {
    return /^claude-/i.test(String(model || '').trim());
  }

  function getProviderForModel(model) {
    const m = String(model || '').trim();
    if (!m) return 'gemini';
    if (m.includes('/')) return 'openrouter';
    if (isClaudeModel(m)) return 'claude';
    if (/^deepseek-/i.test(m)) return 'deepseek';
    if (/^grok-/i.test(m)) return 'xai';
    if (/^(?:llama|mixtral|gemma2)-/i.test(m)) return 'groq';
    if (isOpenAiModel(m)) return 'openai';
    return 'gemini';
  }

  function inspectApiKey(raw) {
    const cleanKey = sanitizeApiKey(raw);
    if (!cleanKey) {
      return { cleanKey: '', provider: null, providerLabel: '', model: '', status: 'empty', message: '' };
    }

    const mkOk = (pv) => ({
      cleanKey,
      provider: pv,
      providerLabel: PROVIDER_LABEL_MAP[pv],
      model: DEFAULT_MODEL_BY_PROVIDER[pv],
      status: 'ok',
      message: `✓ Đã nhận diện: ${PROVIDER_LABEL_MAP[pv]} — Tự động dùng mô hình: ${DEFAULT_MODEL_BY_PROVIDER[pv]}`
    });
    const mkIncomplete = (pv, hint) => ({
      cleanKey,
      provider: pv,
      providerLabel: PROVIDER_LABEL_MAP[pv],
      model: DEFAULT_MODEL_BY_PROVIDER[pv],
      status: 'incomplete',
      message: `⚠ Nhận diện sơ bộ ${PROVIDER_LABEL_MAP[pv]} nhưng khóa có vẻ bị thiếu kí tự (${hint}). Vui lòng kiểm tra lại khi copy.`
    });

    if (cleanKey.startsWith('AIza')) {
      if (/^AIza[0-9A-Za-z_-]{30,}$/.test(cleanKey)) return mkOk('gemini');
      return mkIncomplete('gemini', 'khóa Gemini chuẩn thường dài ~39 kí tự');
    }
    if (cleanKey.startsWith('AQ.')) {
      if (/^AQ\.[0-9A-Za-z._-]{25,}$/.test(cleanKey)) return mkOk('gemini');
      return mkIncomplete('gemini', 'khóa Google Gemini AQ.... chuẩn thường dài khoảng 50+ kí tự');
    }
    if (/^sk-ant-/i.test(cleanKey)) {
      if (/^sk-ant-[0-9A-Za-z_-]{20,}$/i.test(cleanKey)) return mkOk('claude');
      return mkIncomplete('claude', 'khóa Claude sk-ant-... quá ngắn');
    }
    if (/^sk-or-/i.test(cleanKey)) {
      if (/^sk-or-(?:v1-)?[0-9A-Za-z_-]{20,}$/i.test(cleanKey)) return mkOk('openrouter');
      return mkIncomplete('openrouter', 'khóa OpenRouter sk-or-... quá ngắn');
    }
    if (/^sk-[0-9a-f]{32}$/.test(cleanKey)) {
      return mkOk('deepseek');
    }
    if (/^sk-/i.test(cleanKey)) {
      if (cleanKey.length >= 24) return mkOk('openai');
      return mkIncomplete('openai', 'khóa OpenAI sk-... quá ngắn');
    }
    if (/^gsk_/i.test(cleanKey)) {
      if (cleanKey.length >= 24) return mkOk('groq');
      return mkIncomplete('groq', 'khóa Groq gsk_... quá ngắn');
    }
    if (/^xai-/i.test(cleanKey)) {
      if (cleanKey.length >= 24) return mkOk('xai');
      return mkIncomplete('xai', 'khóa xAI xai-... quá ngắn');
    }

    return {
      cleanKey,
      provider: null,
      providerLabel: '',
      model: '',
      status: 'unknown',
      message: '⚠ Không nhận diện được định dạng API Key hợp lệ (Gemini: AIza... / AQ...., ChatGPT: sk-..., Claude: sk-ant-..., DeepSeek: sk-[32 hex], OpenRouter: sk-or-..., Groq: gsk_..., xAI: xai-...).'
    };
  }

  function detectProviderFromKey(key) {
    const info = inspectApiKey(key);
    return info.status === 'ok' ? info.provider : null;
  }

  function autoDetectAndSelectModel(rawKey) {
    const info = inspectApiKey(rawKey);
    if (info.status !== 'ok') return null;
    return {
      cleanKey: info.cleanKey,
      provider: info.provider,
      providerLabel: info.providerLabel,
      model: info.model
    };
  }

  async function probeBestModelForKey(provider, apiKey) {
    const key = String(apiKey || '').trim();
    if (!key) return null;
    try {
      if (provider === 'gemini') {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
        if (!res.ok) return null;
        const data = await res.json();
        const available = new Set(
          ((data && data.models) || [])
            .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
            .map(m => String(m.name || '').replace(/^models\//, ''))
        );
        const prefs = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-4-hydrogen'];
        for (const candidate of prefs) {
          if (available.has(candidate)) return candidate;
        }
        return null;
      }
      if (provider === 'openai') {
        const res = await fetch('https://api.openai.com/v1/models', {
          headers: { 'Authorization': `Bearer ${key}` }
        });
        if (!res.ok) return null;
        const data = await res.json();
        const available = new Set(((data && data.data) || []).map(m => String(m.id || '')));
        const prefs = ['gpt-5-mini', 'gpt-5', 'gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini', 'gpt-4o'];
        for (const candidate of prefs) {
          if (available.has(candidate)) return candidate;
        }
        return null;
      }
    } catch (e) {
      return null;
    }
    return null;
  }

  function normalizeGeminiModel(model) {
    const m = String(model || '').trim();
    if (!m || /^gemini-2\./i.test(m)) return DEFAULT_MODEL_BY_PROVIDER.gemini;
    return m;
  }

  function getActiveModel(settings) {
    const s = settings || {};
    if (s.geminiModel === '__custom__') {
      const cm = String(s.customAiModel || '').trim();
      if (!cm) return DEFAULT_MODEL_BY_PROVIDER.gemini;
      return cm.includes('/') ? cm : normalizeGeminiModel(cm);
    }
    const rawM = String(s.geminiModel || DEFAULT_MODEL_BY_PROVIDER.gemini).trim();
    return rawM.includes('/') ? rawM : normalizeGeminiModel(rawM);
  }

  function repairJsonLatexDeep(val) {
    const fix = (ExamApp.MathRenderer && ExamApp.MathRenderer.repairCorruptedLatex)
      ? ExamApp.MathRenderer.repairCorruptedLatex
      : (x) => String(x || '');
    if (typeof val === 'string') return fix(val);
    if (Array.isArray(val)) return val.map(repairJsonLatexDeep);
    if (val && typeof val === 'object') {
      Object.keys(val).forEach(k => { val[k] = repairJsonLatexDeep(val[k]); });
    }
    return val;
  }

  function escapeBareLatexBackslashesInJson(jsonStr) {
    // Khôi phục escape '\f', '\b', '\t', '\r' khi AI quên gõ '\\' trước lệnh LaTeX (\frac, \begin, \text, \times, \right...)
    let s = String(jsonStr || '');
    s = s.replace(/(^|[^\\])\\f([a-zA-Z])/g, '$1\\\\f$2');
    s = s.replace(/(^|[^\\])\\b([a-zA-Z])/g, '$1\\\\b$2');
    s = s.replace(/(^|[^\\])\\t(extbf|extit|extrm|ext|imes|heta|riangle|abular|oprule|ilde|an|au|op|iny|o\b)/g, '$1\\\\t$2');
    s = s.replace(/(^|[^\\])\\r(ightarrow|ight|angle|ceil|floor|ho|ule|ef)/g, '$1\\\\r$2');
    // Thoát mọi dấu '\' đơn không phải JSON escape hợp lệ
    s = s.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
    return s;
  }

  function parseJsonSafe(text) {
    const stripped = String(text || '')
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    const parseCandidate = (raw) => {
      try {
        return repairJsonLatexDeep(JSON.parse(raw));
      } catch (e1) {
        return repairJsonLatexDeep(JSON.parse(escapeBareLatexBackslashesInJson(raw)));
      }
    };
    try {
      return parseCandidate(stripped);
    } catch (e) {
      const firstArr = stripped.indexOf('[');
      const firstObj = stripped.indexOf('{');
      let start = -1;
      let endChar = '}';
      if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
        start = firstArr;
        endChar = ']';
      } else if (firstObj !== -1) {
        start = firstObj;
        endChar = '}';
      }
      if (start !== -1) {
        const end = stripped.lastIndexOf(endChar);
        if (end > start) {
          return parseCandidate(stripped.slice(start, end + 1));
        }
      }
      throw e;
    }
  }

  function normalizeAiLatex(str) {
    if (!str) return '';
    let s = String(str).replace(/\\n(?!(?:eq\b|e\b|abla\b|otin\b|u\b|atural\b|ot\b|ewline\b|oindent\b|Leftarrow\b|Rightarrow\b|Leftrightarrow\b|Vdash\b|VDash\b))/g, '\n');
    s = (ExamApp.MathRenderer && ExamApp.MathRenderer.repairCorruptedLatex)
      ? ExamApp.MathRenderer.repairCorruptedLatex(s)
      : s;
    return s
      .replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => `$${inner.trim()}$`)
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `$$${inner.trim()}$$`)
      .replace(/\$\s+([^$\n]+?)\s+\$/g, '$$$1$$')
      .trim();
  }

  function getSharedApiKey() {
    const store = ExamApp.Store;
    const s = (store && store.getState && store.getState().settings) || {};
    let lsKey = '';
    try {
      lsKey = localStorage.getItem(SHARED_API_KEY_STORAGE) || '';
    } catch (e) { lsKey = ''; }
    const clean = sanitizeApiKey(s.unifiedApiKey || lsKey || s.geminiApiKey || s.openaiApiKey || s.claudeApiKey || '');
    if (clean) {
      if (s.unifiedApiKey !== clean) {
        s.unifiedApiKey = clean;
      }
      try {
        if (localStorage.getItem(SHARED_API_KEY_STORAGE) !== clean) {
          localStorage.setItem(SHARED_API_KEY_STORAGE, clean);
        }
      } catch (e) {}
    }
    return clean;
  }

  function setSharedApiKey(rawKey, opts) {
    const o = opts || {};
    const store = ExamApp.Store;
    const s = (store && store.getState && store.getState().settings) || {};
    const info = inspectApiKey(rawKey);
    const cleanKey = info.cleanKey;

    s.unifiedApiKey = cleanKey;
    s.geminiApiKey = '';
    s.openaiApiKey = '';
    s.claudeApiKey = '';

    try {
      if (cleanKey) localStorage.setItem(SHARED_API_KEY_STORAGE, cleanKey);
      else localStorage.removeItem(SHARED_API_KEY_STORAGE);
    } catch (e) {}

    if (info.status === 'ok' && info.provider) {
      if (info.provider === 'gemini') s.geminiApiKey = cleanKey;
      else if (info.provider === 'openai') s.openaiApiKey = cleanKey;
      else if (info.provider === 'claude') s.claudeApiKey = cleanKey;

      if (!o.keepManualModel || !s.manualModelOverride || getProviderForModel(getActiveModel(s)) !== info.provider) {
        s.manualModelOverride = false;
        s.aiProvider = info.provider;
        s.geminiModel = info.model;
      } else {
        s.aiProvider = info.provider;
      }
    } else if (!cleanKey) {
      s.manualModelOverride = false;
    }

    if (store && store.save) store.save();
    if (ExamApp.App && typeof ExamApp.App.refreshHeader === 'function') {
      ExamApp.App.refreshHeader();
    }
    return info;
  }

  function clearSharedApiKey() {
    return setSharedApiKey('');
  }

  function getSharedApiStatus() {
    const s = (ExamApp.Store && ExamApp.Store.getState && ExamApp.Store.getState().settings) || {};
    const cleanKey = getSharedApiKey();
    const info = inspectApiKey(cleanKey);
    const activeMdl = getActiveModel(s);
    const model = (info.status === 'ok' && s.manualModelOverride && getProviderForModel(activeMdl) === info.provider)
      ? activeMdl
      : (info.model || activeMdl);
    return {
      apiKey: info.cleanKey,
      provider: info.provider,
      providerLabel: info.providerLabel || '',
      shortProvider: (info.provider && SHORT_PROVIDER_MAP[info.provider]) || '',
      model,
      status: info.status,
      message: info.message,
      ready: info.status === 'ok' && Boolean(info.cleanKey)
    };
  }

  function hasValidSharedKey() {
    return getSharedApiStatus().ready;
  }

  function escHtmlSafe(str) {
    return (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml)
      ? ExamApp.MathRenderer.escapeHtml(String(str || ''))
      : String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderInlineKeyBarHtml(barId) {
    const id = escHtmlSafe(barId || 'inlineAiKeyBar');
    const st = getSharedApiStatus();
    if (st.ready) {
      return `
        <div id="${id}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 10px;background:#f0fdf4;border:1px solid #86efac;border-radius:6px;margin-bottom:10px;font-size:12px;color:#166534;">
          <span>🔑 <strong>Đang dùng chung API Key:</strong> ${escHtmlSafe(st.providerLabel)} (${escHtmlSafe(st.model)})</span>
          <button type="button" class="btn btn-xs btn-outline inline-ai-change-btn" data-bar="${id}">Đổi khóa</button>
        </div>
      `;
    }
    const hintColor = st.status === 'incomplete' ? '#b45309' : (st.status === 'unknown' ? '#b91c1c' : '#475569');
    return `
      <div id="${id}" style="padding:8px 10px;background:#fffbeb;border:1px solid #fcd34d;border-radius:6px;margin-bottom:10px;font-size:12px;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong style="color:#92400e;">🔑 API Key dùng chung:</strong>
          <input type="password" class="form-control inline-ai-key-inp" data-bar="${id}" value="${escHtmlSafe(st.apiKey)}" placeholder="Dán API Key bất kỳ (AIza... / AQ.... / sk-... / sk-ant-...) — tự lưu dùng chung toàn app" style="flex:1;min-width:220px;font-size:12px;padding:4px 8px;">
        </div>
        <div class="inline-ai-key-msg" style="margin-top:4px;color:${hintColor};">${escHtmlSafe(st.message || 'Chưa có API Key. Dán trực tiếp vào ô trên để lưu dùng chung cho mọi tab & modal AI.')}</div>
      </div>
    `;
  }

  function bindInlineKeyBar(rootEl, barId) {
    const wrap = (rootEl || document).querySelector(`#${barId || 'inlineAiKeyBar'}`);
    if (!wrap) return;
    const renderInside = (showInput) => {
      if (!showInput) {
        const tmp = document.createElement('div');
        tmp.innerHTML = renderInlineKeyBarHtml(barId).trim();
        const nextWrap = tmp.firstElementChild;
        if (nextWrap && wrap.parentNode) {
          wrap.parentNode.replaceChild(nextWrap, wrap);
          bindInlineKeyBar(rootEl, barId);
        }
        return;
      }
      const st = getSharedApiStatus();
      wrap.style.background = '#fffbeb';
      wrap.style.borderColor = '#fcd34d';
      wrap.style.color = '#1e293b';
      wrap.style.display = 'block';
      wrap.innerHTML = `
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong style="color:#92400e;">🔑 API Key dùng chung:</strong>
          <input type="password" class="form-control inline-ai-key-inp" data-bar="${escHtmlSafe(barId)}" value="${escHtmlSafe(st.apiKey)}" placeholder="Dán API Key mới (AIza... / AQ.... / sk-... / sk-ant-...)" style="flex:1;min-width:220px;font-size:12px;padding:4px 8px;">
        </div>
        <div class="inline-ai-key-msg" style="margin-top:4px;color:${st.ready ? '#15803d' : '#475569'};">${st.ready ? `✓ Đang dùng: ${escHtmlSafe(st.providerLabel)} (${escHtmlSafe(st.model)})` : escHtmlSafe(st.message || '')}</div>
      `;
      bindEventsOnCurrent(wrap);
    };
    const bindEventsOnCurrent = (el) => {
      const chBtn = el.querySelector('.inline-ai-change-btn');
      if (chBtn) {
        chBtn.addEventListener('click', () => renderInside(true));
      }
      const inp = el.querySelector('.inline-ai-key-inp');
      const msgEl = el.querySelector('.inline-ai-key-msg');
      if (inp) {
        const onKeyChange = () => {
          const info = setSharedApiKey(inp.value);
          if (info.cleanKey !== inp.value) inp.value = info.cleanKey;
          if (msgEl) {
            if (info.status === 'ok') {
              msgEl.style.color = '#15803d';
              msgEl.style.fontWeight = '600';
              msgEl.textContent = info.message;
            } else if (info.status === 'incomplete') {
              msgEl.style.color = '#b45309';
              msgEl.style.fontWeight = '600';
              msgEl.textContent = info.message;
            } else if (info.status === 'unknown') {
              msgEl.style.color = '#b91c1c';
              msgEl.style.fontWeight = '600';
              msgEl.textContent = info.message;
            } else {
              msgEl.style.color = '#475569';
              msgEl.style.fontWeight = '400';
              msgEl.textContent = 'Chưa có API Key. Dán trực tiếp vào ô trên để lưu dùng chung cho mọi tab & modal AI.';
            }
          }
          if (typeof ExamApp.UI.Export === 'object') {
            const tab6Inp = document.querySelector('#aiApiKey');
            if (tab6Inp) {
              tab6Inp.value = info.cleanKey;
              tab6Inp.dispatchEvent(new Event('change'));
            }
          }
        };
        inp.addEventListener('input', onKeyChange);
        inp.addEventListener('change', onKeyChange);
      }
    };
    bindEventsOnCurrent(wrap);
  }

  function resolveUnifiedApiConfig(settings) {
    const s = settings || {};
    const rawKey = getSharedApiKey();
    const info = inspectApiKey(rawKey);
    const detected = info.provider;
    let model = getActiveModel(s);
    let provider = getProviderForModel(model);

    if (detected) {
      let changed = false;
      if (/^gemini-2\./i.test(String(s.geminiModel || '').trim())) {
        s.geminiModel = DEFAULT_MODEL_BY_PROVIDER.gemini;
        s.manualModelOverride = false;
        changed = true;
      }
      if (!s.manualModelOverride || getProviderForModel(model) !== detected) {
        provider = detected;
        model = DEFAULT_MODEL_BY_PROVIDER[detected] || model;
        if (s.aiProvider !== detected || s.geminiModel !== model) changed = true;
        s.aiProvider = detected;
        s.geminiModel = model;
      } else {
        if (s.aiProvider !== detected) changed = true;
        provider = detected;
        s.aiProvider = detected;
      }
      s.geminiApiKey = detected === 'gemini' ? rawKey : '';
      s.openaiApiKey = detected === 'openai' ? rawKey : '';
      s.claudeApiKey = detected === 'claude' ? rawKey : '';
      s.unifiedApiKey = rawKey;
      if (changed && ExamApp.Store && ExamApp.Store.save) ExamApp.Store.save();
    }

    return { apiKey: rawKey, provider, model, status: info.status };
  }

  async function callGemini(promptOrParts, expectJson, opts) {
    const o = opts || {};
    const settings = ExamApp.Store.getState().settings;
    const resolved = resolveUnifiedApiConfig(settings);
    let model = resolved.model;
    let activeProvider = resolved.provider;

    const keyFor = (pv) => {
      if (resolved.apiKey && (!pv || pv === activeProvider)) return resolved.apiKey;
      return resolved.apiKey || '';
    };

    const sendClaude = async (mdl, claudeKey) => {
      const rawParts = Array.isArray(promptOrParts) ? promptOrParts : [{ text: String(promptOrParts || '') }];
      const hasInlinePdf = rawParts.some(p => p.inlineData);
      const textPrompt = rawParts.filter(p => p.text).map(p => p.text).join('\n\n');
      if (hasInlinePdf && textPrompt.length < 300) {
        throw new Error('Mô hình Claude trong trình duyệt cần tệp Word/PDF có lớp văn bản trích xuất được. Với PDF scan dạng ảnh, hệ thống khuyến nghị dùng API Key Google Gemini.');
      }
      return fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': claudeKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: mdl,
          max_tokens: 4096,
          temperature: 0.3,
          messages: [{ role: 'user', content: textPrompt }]
        })
      });
    };

    const sendOpenAiCompat = async (pv, mdl, apiKey) => {
      const endpoint = OPENAI_COMPAT_ENDPOINTS[pv] || OPENAI_COMPAT_ENDPOINTS.openai;
      const rawParts = Array.isArray(promptOrParts) ? promptOrParts : [{ text: String(promptOrParts || '') }];
      const hasInlinePdf = rawParts.some(p => p.inlineData);
      const textPrompt = rawParts.filter(p => p.text).map(p => p.text).join('\n\n');
      if (hasInlinePdf && textPrompt.length < 300) {
        throw new Error(`Mô hình ${PROVIDER_LABEL_MAP[pv] || pv} cần tệp Word/PDF có lớp văn bản trích xuất được. Với PDF scan dạng ảnh, hệ thống khuyến nghị dùng API Key Google Gemini.`);
      }
      const body = { model: mdl, messages: [{ role: 'user', content: textPrompt }] };
      if (!/^o[134]-/i.test(mdl) && !/^gpt-5/i.test(mdl)) body.temperature = 0.3;
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      };
      if (pv === 'openrouter') {
        headers['X-Title'] = 'PTDTNT Tay Ninh - Toan Tin';
      }
      return fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      });
    };

    const sendGemini = async (mdl, apiKey) => {
      const studioUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const vertexUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(mdl)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const parts = Array.isArray(promptOrParts) ? promptOrParts : [{ text: promptOrParts }];
      const doReq = async (url, useSearch) => {
        const genCfg = { temperature: 0.3 };
        if (o.maxOutputTokens) genCfg.maxOutputTokens = Number(o.maxOutputTokens);
        const body = { contents: [{ role: 'user', parts }], generationConfig: genCfg };
        if (useSearch) body.tools = [{ google_search: {} }];
        else if (expectJson) body.generationConfig.responseMimeType = 'application/json';
        return fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      };
      let r = await doReq(studioUrl, Boolean(o.useGoogleSearch));
      if (!r.ok && o.useGoogleSearch) r = await doReq(studioUrl, false);
      if (!r.ok && apiKey.startsWith('AQ.') && (r.status === 400 || r.status === 403)) {
        let rv = await doReq(vertexUrl, Boolean(o.useGoogleSearch));
        if (!rv.ok && o.useGoogleSearch) rv = await doReq(vertexUrl, false);
        r = rv;
      }
      return r;
    };

    if (activeProvider === 'claude') {
      const claudeKey = keyFor('claude');
      if (!claudeKey) {
        throw new Error('Chưa nhập API Key. Thầy vui lòng dán API Key tại Tab ⚙️ Tài khoản & Cài đặt.');
      }
      const candidates = [model, ...(FALLBACK_MODELS_BY_PROVIDER.claude || []).filter(m => m !== model)];
      let res = null;
      let usedModel = model;
      for (const cand of candidates) {
        usedModel = cand;
        res = await sendClaude(cand, claudeKey);
        if (res.status !== 404) break;
      }
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Lỗi Anthropic Claude API (${res.status}): ${errText.slice(0, 240)}`);
      }
      if (usedModel !== model) {
        settings.geminiModel = usedModel;
        ExamApp.Store.save();
      }
      const data = await res.json();
      const text = Array.isArray(data && data.content) ? data.content.map(c => c.text || '').join('\n') : '';
      if (!text) throw new Error('Claude không trả về nội dung.');
      const parsed = expectJson ? parseJsonSafe(text) : text;
      return o.includeGrounding
        ? { data: parsed, grounding: { usedSearch: false, queries: [], sources: [] } }
        : parsed;
    }

    if (OPENAI_COMPAT_ENDPOINTS[activeProvider]) {
      const compatKey = keyFor(activeProvider);
      if (!compatKey) {
        throw new Error(`Chưa nhập API Key cho ${PROVIDER_LABEL_MAP[activeProvider]}. Thầy vui lòng dán API Key tại Tab ⚙️ Tài khoản & Cài đặt.`);
      }
      const candidates = [model, ...(FALLBACK_MODELS_BY_PROVIDER[activeProvider] || []).filter(m => m !== model)];
      let res = null;
      let usedModel = model;
      for (const cand of candidates) {
        usedModel = cand;
        res = await sendOpenAiCompat(activeProvider, cand, compatKey);
        if (res.status !== 404) break;
      }
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Lỗi ${PROVIDER_LABEL_MAP[activeProvider]} (${res.status}): ${errText.slice(0, 240)}`);
      }
      if (usedModel !== model) {
        settings.geminiModel = usedModel;
        ExamApp.Store.save();
      }
      const data = await res.json();
      const text = data && data.choices && data.choices[0] && data.choices[0].message
        ? (data.choices[0].message.content || '')
        : '';
      if (!text) throw new Error(`${PROVIDER_LABEL_MAP[activeProvider]} không trả về nội dung.`);
      const parsed = expectJson ? parseJsonSafe(text) : text;
      return o.includeGrounding
        ? { data: parsed, grounding: { usedSearch: false, queries: [], sources: [] } }
        : parsed;
    }

    const apiKey = keyFor('gemini');
    if (!apiKey) {
      throw new Error('Chưa nhập API Key. Thầy vui lòng dán API Key tại Tab ⚙️ Tài khoản & Cài đặt (nút ⚙️ trên thanh tiêu đề).');
    }
    model = normalizeGeminiModel(model);
    const candidates = [model, ...FALLBACK_MODELS_BY_PROVIDER.gemini.filter(m => m !== model && !/^gemini-2\./i.test(m))];
    let res = null;
    let usedModel = model;
    let firstErrInfo = null;
    for (const cand of candidates) {
      usedModel = cand;
      res = await sendGemini(cand, apiKey);
      if (res.ok) break;
      if (!firstErrInfo) {
        const previewErr = await res.clone().text().catch(() => '');
        firstErrInfo = { model: cand, status: res.status, text: previewErr };
      }
      if (res.status !== 404 && res.status !== 503 && res.status !== 429) break;
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const showInfo = firstErrInfo || { model: usedModel, status: res.status, text: errText };
      throw new Error(`Lỗi Gemini API [${showInfo.model}] (HTTP ${showInfo.status}): ${(showInfo.text || errText).slice(0, 240)}`);
    }
    if (usedModel !== model) {
      settings.geminiModel = usedModel;
      ExamApp.Store.save();
    }
    const data = await res.json();
    const cand0 = data && data.candidates && data.candidates[0];
    const text = cand0 && cand0.content && cand0.content.parts
      ? cand0.content.parts.map(p => p.text || '').join('\n')
      : '';
    if (!text) throw new Error('Gemini không trả về nội dung.');
    const parsed = expectJson ? parseJsonSafe(text) : text;
    if (o.includeGrounding) {
      const gm = (cand0 && cand0.groundingMetadata) || {};
      const queries = Array.isArray(gm.webSearchQueries) ? gm.webSearchQueries.filter(Boolean) : [];
      const seenUrl = new Set();
      const sources = [];
      (Array.isArray(gm.groundingChunks) ? gm.groundingChunks : []).forEach(ch => {
        const web = ch && ch.web;
        if (!web || !web.uri || seenUrl.has(web.uri)) return;
        seenUrl.add(web.uri);
        sources.push({ title: web.title || web.uri, url: web.uri });
      });
      return {
        data: parsed,
        grounding: {
          usedSearch: Boolean(sources.length > 0 || queries.length > 0),
          queries,
          sources
        }
      };
    }
    return parsed;
  }

  async function testConnection() {
    const settings = ExamApp.Store.getState().settings;
    const resolved = resolveUnifiedApiConfig(settings);
    let model = resolved.model;
    let provider = resolved.provider;
    const activeKey = resolved.apiKey;
    if (!activeKey) {
      throw new Error('Chưa nhập API Key. Thầy vui lòng dán API Key vào ô phía trên.');
    }
    if (resolved.status === 'unknown') {
      throw new Error('Định dạng API Key không khớp với nhà cung cấp nào được hỗ trợ. Vui lòng kiểm tra lại khóa.');
    }
    if (!settings.manualModelOverride && activeKey) {
      const best = await probeBestModelForKey(provider, activeKey);
      if (best) {
        model = best;
        settings.geminiModel = best;
        ExamApp.Store.save();
      }
    }
    const finalModel = getActiveModel(settings);
    const finalProvider = getProviderForModel(finalModel);
    const providerLabel = `${PROVIDER_LABEL_MAP[finalProvider] || finalProvider} (${finalModel})`;
    try {
      return await callGemini(`Hãy trả lời đúng một câu ngắn bằng tiếng Việt: Kết nối trợ lí AI ${providerLabel} cho Hệ thống Soạn đề Đa môn Trường PTDTNT tỉnh Tây Ninh đã sẵn sàng.`, false);
    } catch (err) {
      // Nếu khóa sk-... bị 401 ở OpenAI (nhưng thực chất là DeepSeek hoặc ngược lại), thử kiểm tra chéo 1 lần
      if (/401/.test(err.message) && /^sk-[0-9a-zA-Z_-]+$/.test(activeKey) && !/^sk-(?:proj|ant|or)-/i.test(activeKey)) {
        const altPv = finalProvider === 'openai' ? 'deepseek' : (finalProvider === 'deepseek' ? 'openai' : null);
        if (altPv) {
          settings.aiProvider = altPv;
          settings.geminiModel = DEFAULT_MODEL_BY_PROVIDER[altPv];
          ExamApp.Store.save();
          try {
            const altLabel = `${PROVIDER_LABEL_MAP[altPv]} (${settings.geminiModel})`;
            return await callGemini(`Hãy trả lời đúng một câu ngắn bằng tiếng Việt: Kết nối trợ lí AI ${altLabel} cho Hệ thống Soạn đề Đa môn Trường PTDTNT tỉnh Tây Ninh đã sẵn sàng.`, false);
          } catch (e2) {
            settings.aiProvider = finalProvider;
            settings.geminiModel = finalModel;
            ExamApp.Store.save();
          }
        }
      }
      throw err;
    }
  }

  async function suggestYccdAndCompetency(profile, row) {
    const m = profile.meta;
    const subjLabel = `${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)})`;
    const compList = ExamApp.Presets.getCompetenciesBySubject(m.subject).map(c => `${c.code}: ${c.name}`).join('\n');

    const prompt = `Bạn là chuyên gia khảo thí Chương trình GDPT 2018 (bộ sách Kết nối tri thức với cuộc sống).
Hãy viết Yêu cầu cần đạt (YCCĐ) và đề xuất mã năng lực cho một dòng trong Bảng đặc tả theo Công văn 7991/BGDĐT-GDTrH và Công văn 1760/SGDĐT-GDTrH (chỉ dùng 3 mức: Biết, Hiểu, Vận dụng; tuyệt đối KHÔNG vượt quá YCCĐ chương trình).

Thông tin:
- Môn: ${subjLabel} lớp ${m.grade}
- Chương/Chủ đề: ${row.chapterName}
- Đơn vị kiến thức: ${row.unitName}
- Bảng mã năng lực hợp lệ:
${compList}

Hãy trả về JSON đúng cấu trúc sau:
{
  "biet": "Mô tả YCCĐ mức Biết (gạch đầu dòng)",
  "hieu": "Mô tả YCCĐ mức Hiểu (gạch đầu dòng)",
  "vd": "Mô tả YCCĐ mức Vận dụng (gạch đầu dòng)",
  "defaultComp": "Mã năng lực phù hợp nhất (ví dụ TD hoặc GQ hoặc MH hoặc NLa/NLc)"
}`;

    return callGemini(prompt, true);
  }

  async function generateQuestionsForGaps(profile, missingSlots) {
    const m = profile.meta;
    const subjLabel = `${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)})`;
    const levelDesc = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' };
    const typeDesc = {
      mcq: 'Trắc nghiệm nhiều lựa chọn (4 phương án A, B, C, D)',
      tf: 'Trắc nghiệm Đúng - Sai (1 ngữ cảnh chung và đúng 4 ý a, b, c, d)',
      short: 'Trắc nghiệm trả lời ngắn (đáp số ngắn gọn)',
      essay: 'Tự luận (kèm hướng dẫn chấm từng ý 0,25đ)'
    };

    const slotsText = missingSlots.slice(0, 8).map((s, idx) => {
      const tfInfo = Array.isArray(s.tfLevels) && s.tfLevels.length > 0 ? ` | Mức độ 4 ý (a,b,c,d): [${s.tfLevels.join(', ')}]` : '';
      const avoidInfo = s.avoidContent ? ` | TRÁNH TRÙNG NỘI DUNG CŨ: "${String(s.avoidContent).slice(0, 140)}"` : '';
      return `${idx + 1}. Dạng: ${typeDesc[s.type]} | Đơn vị kiến thức: ${s.unitName} | Mức độ: ${levelDesc[s.level] || 'Hiểu'} | Năng lực: ${s.competency || ExamApp.Presets.getDefaultCompCode(m.subject)} | unitId: "${s.unitId}" | chapterId: "${s.chapterId}" | type: "${s.type}" | level: "${s.level}"${tfInfo}${avoidInfo}`;
    }).join('\n');

    const prompt = `Bạn là giáo viên giỏi môn ${subjLabel} lớp ${m.grade}, đang soạn đề kiểm tra cho Trường PTDTNT tỉnh Tây Ninh theo đúng chuẩn Công văn 7991/BGDĐT-GDTrH (không vượt quá YCCĐ).
- Với môn Toán: mọi công thức, biến số toán học PHẢI viết chuẩn LaTeX bọc trong cặp $...$ (ví dụ $\\\\frac{a}{b}$, $\\\\sqrt{x}$, $\\\\overrightarrow{AB}$, $\\\\begin{cases}...\\\\end{cases}$). Trong chuỗi JSON nhớ dùng hai dấu gạch chéo ngược \`\\\\\` trước mỗi lệnh LaTeX. Không dùng \\(...\\) hay \\[...\\].
- Nếu câu hỏi có bảng số liệu / bảng ghép nhóm / bảng phân bố, trình bày bằng bảng Markdown chuẩn (| Cột 1 | Cột 2 |\\n| --- | --- |\\n| ... | ... |), công thức trong ô bọc $...$; TUYỆT ĐỐI KHÔNG dùng \\begin{array} hay \\begin{tabular}.
- Nếu câu hỏi có Bảng biến thiên (môn Toán), PHẢI trả thêm trường "variationSpec": {"xLabel": "x", "yPrimeLabel": "y'", "yLabel": "y", "x": ["-\\\\infty", "0", "2", "+\\\\infty"], "yPrimeSigns": ["+", "-", "+"], "yPrimeNodes": ["0", "0"], "y": ["-\\\\infty", "3", "-1", "+\\\\infty"]} (nếu có tiệm cận đứng tại mốc nào thì ghi "||" trong "yPrimeNodes" và {"left": "+\\\\infty", "right": "-\\\\infty"} ở vị trí tương ứng của "y"), đồng thời trong "content" chỉ ghi câu dẫn + câu hỏi (không chèn bảng text/Markdown cho bảng biến thiên).
- Nếu câu hỏi cần đồ thị hàm số minh họa, có thể bổ sung "graphSpec": {"expr": "x^3 - 3*x + 1", "xmin": -3, "xmax": 3, "ymin": -4, "ymax": 5, "label": "Đồ thị hàm số"}.
- Nếu câu hỏi là Hình học không gian cần hình minh họa (chóp, lăng trụ, hộp, nón, trụ, cầu), có thể bổ sung "solidSpec": {"shape": "pyramid_tri|pyramid_tri_sa|pyramid_quad|pyramid_quad_sa|frustum_quad|prism_tri|prism_tri_oblique|box|cone|frustum_cone|cylinder|sphere", "vertices": "S,A,B,C,D,O", "showHeight": true, "showRightAngle": true, "showDiagonals": true, "dimH": "h", "dimBase": "a"}.
- Với môn Tin học: nếu có mã nguồn (Python, HTML, CSS, SQL), bọc trong khối \`\`\`lang\n...\n\`\`\`.
- KHÔNG viết lặp tiền tố "A.", "B.", "C.", "D." trong các phần tử của mảng "options"; KHÔNG viết lặp "a)", "b)", "c)", "d)" trong "tfItems[i].text".
- Mọi câu hỏi (NLC, Đúng - Sai, Trả lời ngắn, Tự luận) BẮT BUỘC có trường "solution" trình bày lời giải chi tiết, chính xác về mặt toán học/tin học.
- Riêng câu Tự luận ("type": "essay") BẮT BUỘC có mảng "rubric" chia từng bước chấm cụ thể theo thang điểm bội số 0,25 (ví dụ 0.25, 0.5, 1) sao cho tổng điểm các bước đúng bằng ${m.weights.essayDefault || 1} điểm.

Hãy sinh câu hỏi mới cho các vị trí còn thiếu sau (tối đa 8 câu):
${slotsText}

Trả về JSON là một mảng các đối tượng câu hỏi theo đúng mẫu:
[
  {
    "type": "mcq|tf|short|essay",
    "unitId": "...",
    "chapterId": "...",
    "level": "biet|hieu|vd",
    "competency": "TD|GQ|MH|NLa|NLb|NLc",
    "content": "Nội dung câu hỏi",
    "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
    "answer": "A (hoặc đáp số ngắn cho short)",
    "tfItems": [
      {"text": "Ý a", "correct": true, "level": "biet"},
      {"text": "Ý b", "correct": false, "level": "hieu"},
      {"text": "Ý c", "correct": true, "level": "hieu"},
      {"text": "Ý d", "correct": false, "level": "vd"}
    ],
    "rubric": [{"step": "Bước giải", "point": 0.25}],
    "solution": "Lời giải chi tiết",
    "graphSpec": null,
    "variationSpec": null,
    "solidSpec": null
  }
]`;

    const arr = await callGemini(prompt, true);
    if (!Array.isArray(arr)) return [];
    return arr.map(gq => {
      const q = Object.assign({}, gq);
      q.content = normalizeAiLatex(q.content || '');
      if (Array.isArray(q.options)) q.options = q.options.map(o => normalizeAiLatex(o));
      if (Array.isArray(q.tfItems)) {
        q.tfItems = q.tfItems.map(it => Object.assign({}, it, { text: normalizeAiLatex(it.text || '') }));
      }
      if (q.answer !== undefined) q.answer = normalizeAiLatex(String(q.answer));
      if (Array.isArray(q.rubric)) {
        q.rubric = q.rubric.map(r => Object.assign({}, r, { step: normalizeAiLatex(r.step || '') }));
      }
      q.solution = normalizeAiLatex(q.solution || '');
      if (q.variationSpec && Array.isArray(q.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
        try {
          const bbtSvg = ExamApp.GraphBuilder.buildVariationTableSvg(q.variationSpec);
          if (bbtSvg) q.svg = bbtSvg;
        } catch (e) {}
      }
      if (!q.svg && q.graphSpec && q.graphSpec.expr && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildFunctionGraphSvg) {
        try {
          q.svg = ExamApp.GraphBuilder.buildFunctionGraphSvg(q.graphSpec);
        } catch (e) {}
      }
      if (!q.svg && q.solidSpec && q.solidSpec.shape && ExamApp.SolidBuilder && ExamApp.SolidBuilder.buildSolidGeometrySvg) {
        try {
          q.svg = ExamApp.SolidBuilder.buildSolidGeometrySvg(q.solidSpec);
        } catch (e) {}
      }
      delete q.variationSpec;
      delete q.graphSpec;
      delete q.solidSpec;
      return q;
    });
  }

  async function generateRubric(question, subject, grade) {
    const subjLabel = ExamApp.Presets.getSubjectName(subject);
    const prompt = `Hãy lập hướng dẫn chấm chi tiết (thang điểm bội số 0,25 điểm) cho câu tự luận môn ${subjLabel} lớp ${grade} sau đây:
Nội dung câu hỏi:
${question.content}

Trả về JSON là mảng gồm các bước:
[
  {"step": "Nội dung ý chấm 1", "point": 0.25},
  {"step": "Nội dung ý chấm 2", "point": 0.50}
]`;
    return callGemini(prompt, true);
  }

  async function reviewExamWithAI(profile) {
    const bank = ExamApp.Store.getState().questionBank;
    const orig = ExamApp.Mixer.resolveOriginalExamData(profile, bank);
    const m = profile.meta;
    const audit = ExamApp.Store.auditProfile(profile, bank);

    const sampleText = [
      ...orig.mcq.map((q, i) => `[NLC ${i + 1} - ${q.level}/${q.competency}]: ${q.content} -> ĐA: ${q.answer}`),
      ...orig.tf.map((q, i) => `[Đ/S ${i + 1}]: ${q.content}`),
      ...orig.short.map((q, i) => `[TLN ${i + 1}]: ${q.content} -> ĐS: ${q.answer}`),
      ...orig.essay.map((q, i) => `[TL ${i + 1}]: ${q.content}`)
    ].join('\n');

    const legalRefText = ((ExamApp.Presets && ExamApp.Presets.CT2018_LEGAL_DOCS) || [])
      .map(d => `- ${d.code} (${d.date}): ${d.title}.`)
      .join('\n');

    const prompt = `Bạn là Tổ trưởng chuyên môn phản biện đề kiểm tra theo Chương trình GDPT 2018 và các văn bản chỉ đạo hiện hành:
${legalRefText}

Hãy nhận xét ngắn gọn, súc tích bằng tiếng Việt (khi trích dẫn văn bản phải ghi đúng số hiệu và ngày ban hành như trên, không tự suy đoán ngày khác) về hồ sơ đề kiểm tra sau:
- Môn: ${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)}), Lớp ${m.grade}, Thời gian ${m.duration} phút.
- Kiểm tra tự động hiện có: ${audit.findings.map(f => f.message).join(' | ')}
- Nội dung các câu hỏi hiện tại:
${sampleText || '(Chưa gán câu hỏi vào đề)'}

Hãy kiểm tra 4 điểm:
1. Có câu nào vượt quá Yêu cầu cần đạt của lớp ${m.grade} (KNTT) không?
2. Tính chính xác về mặt toán học/tin học và độ rõ ràng của câu hỏi, đáp án.
3. Tính hợp lí của phân tầng mức độ Biết - Hiểu - Vận dụng và mã năng lực đặc thù.
4. Đề xuất chỉnh sửa cụ thể (nếu có).`;

    return callGemini(prompt, false);
  }

  async function analyzeImportedExam(profile, payload) {
    const m = profile.meta;
    const subjLabel = `${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)})`;
    const chapters = ExamApp.Store.getCurriculumForProfile(profile);
    const unitCatalog = [];
    chapters.forEach(ch => {
      ch.units.forEach(u => {
        unitCatalog.push(`${ch.id} | ${u.id} | ${ch.name} -> ${u.name}`);
      });
    });
    const compList = ExamApp.Presets.getCompetenciesBySubject(m.subject).map(c => `${c.code}: ${c.name}`).join('; ');

    const prompt = `Bạn là chuyên gia khảo thí môn ${subjLabel} lớp ${m.grade} (sách Kết nối tri thức với cuộc sống) theo Công văn 7991/BGDĐT-GDTrH.
Hãy đọc toàn bộ đề kiểm tra / tài liệu câu hỏi được cung cấp (từ tệp PDF/Word/LaTeX hoặc văn bản, kể cả đề xuất từ SmartTest/McMix có công thức MathType và bảng phương án), tách từng câu hỏi theo 4 dạng thức chuẩn CV 7991 và ánh xạ chính xác vào Chương/Đơn vị kiến thức KNTT, Mức độ (chỉ dùng 3 mức: biet, hieu, vd) và Mã năng lực.

QUY TẮC QUAN TRỌNG KHI ĐỌC ĐỀ WORD / PDF (bao gồm PDF iExam "Tổng hợp / Đáp án và Lời giải"):
1. Bỏ qua hoàn toàn tiêu đề trang (SỞ GD&ĐT..., ĐỀ ÔN TẬP, Họ tên HS, Số báo danh, Mã đề...), chân trang ("1/3 - Mã đề 001", "2/3 - Mã đề 001", "Trang 1/3", "iExam · iexam.vn", số trang đứng riêng cuối trang...) và dòng "------HẾT------".
   - Nếu đầu trang 1 có bảng tóm tắt "ĐÁP ÁN VÀ LỜI GIẢI" / "BẢNG ĐÁP ÁN" (PHẦN I, PHẦN II, PHẦN III dạng bảng "Câu 1 2 ... / Đáp án ..."), CHỈ dùng bảng đó để đối chiếu đáp án chính xác, TUYỆT ĐỐI KHÔNG xuất bảng đáp án thành câu hỏi.
2. Nếu một câu hỏi hoặc phần "Lời giải:" bị ngắt qua trang (nửa đầu ở cuối trang trước, phần tiếp theo hoặc "Chọn D..." ở đầu trang sau), PHẢI ghép nối liền thành 1 câu hỏi hoàn chỉnh.
3. Nhận diện đúng đáp án:
   - Nhiều lựa chọn ("mcq"): ưu tiên phương án có dấu "*", chữ cái A./B./C./D. được TÔ ĐỎ / GẠCH CHÂN trên PDF, đối chiếu bảng đáp án đầu/cuối đề và dòng "Chọn A/B/C/D" / "Đáp án: ..." trong phần "Lời giải:".
   - Đúng - Sai ("tf"): đủ 4 ý a), b), c), d) kèm "correct": true/false theo nhãn "(Đúng)"/"(Sai)" cuối ý, màu đỏ, bảng đáp án (dạng SSSĐ, ĐSĐS...) hoặc theo lời giải. PHẢI xóa bỏ nhãn "(Đúng)", "(Sai)", "[Đ]", "[S]" khỏi nội dung "tfItems[i].text" (giữ nguyên các ngoặc đơn toán học hoặc yêu cầu làm tròn như "(làm tròn kết quả đến hàng phần trăm)").
   - Trả lời ngắn ("short"): điền "answer" là đáp số ngắn từ bảng đáp án đầu/cuối đề hoặc dòng "Đáp án:" trong phần "Lời giải:" (giữ dấu phẩy thập phân tiếng Việt nếu đề in, ví dụ "1,79", "16,6").
   - Tự luận ("essay"): giữ các câu thuộc "PHẦN IV. Tự luận" ở dạng "type": "essay" ngay cả khi câu có ý nhỏ a), b); kèm mảng "rubric" gồm 2–4 ý chấm hợp lí với điểm số (number).
4. CHUẨN HÓA CÔNG THỨC SÁCH GIÁO KHOA (môn Toán):
   - Chuyển TOÀN BỘ công thức MathType / công thức dạng ảnh / kí hiệu bị rời dòng trên PDF (vectơ $\\\\overrightarrow{BB_1}$, góc $\\\\widehat{ABC}$, phân số $\\\\frac{\\\\sqrt{3}}{2}$, tọa độ $Oxyz$ dùng dấu ";" như $E(5; -2; 9)$) sang LaTeX chuẩn SGK bọc trong $...$ (trong JSON nhớ viết \`\\\\\` trước lệnh LaTeX). Không dùng \\(...\\) hay \\[...\\].
   - Với môn Tin học: khối code bọc trong \`\`\`lang\\n...\\n\`\`\`.
5. KHÔNG viết lặp lại tiền tố "A.", "B.", "C.", "D." trong các phần tử của mảng "options"; KHÔNG viết lặp "a)", "b)", "c)", "d)" hoặc "(Đúng)"/"(Sai)" trong "tfItems[i].text".
6. Nếu câu hỏi trên PDF có hình minh họa không gian 3D (hình hộp, hình chóp, lăng trụ, nón, trụ, cầu), đồ thị hàm số hoặc bảng biến thiên, trả thêm một trong các trường "solidSpec" / "graphSpec" / "variationSpec" để hệ thống dựng lại hình vẽ SVG chuẩn SGK (hoặc giữ nguyên mã [[IMG:img_k]] nếu có trong văn bản).

Danh sách đơn vị kiến thức hợp lệ (chapterId | unitId | Tên):
${unitCatalog.join('\n')}

Mã năng lực hợp lệ: ${compList}

Quy tắc xuất JSON (trả về DUY NHẤT mảng JSON các câu hỏi):
[
  {
    "type": "mcq|tf|short|essay",
    "chapterId": "...",
    "unitId": "...",
    "level": "biet|hieu|vd",
    "competency": "Mã năng lực",
    "content": "Nội dung câu hỏi (không ghi lại chữ Câu 1.)",
    "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
    "answer": "A|B|C|D (cho mcq) hoặc đáp số ngắn (cho short)",
    "tfItems": [{"text": "...", "correct": true, "level": "biet|hieu|vd", "competency": "..."}],
    "rubric": [{"step": "Ý chấm...", "point": 0.5}],
    "solution": "Lời giải chi tiết (chuẩn LaTeX $...$)",
    "yccdHint": "Mô tả 1 câu Yêu cầu cần đạt tương ứng",
    "solidSpec": null,
    "graphSpec": null,
    "variationSpec": null
  }
]`;

    const parts = [{ text: prompt }];
    if (payload && payload.pdfBase64) {
      parts.push({ inlineData: { mimeType: 'application/pdf', data: payload.pdfBase64 } });
    }
    if (payload && payload.textContent) {
      parts.push({ text: 'NỘI DUNG ĐỀ THI:\n' + payload.textContent });
    }
    const arr = await callGemini(parts, true, { maxOutputTokens: 65536 });
    if (!Array.isArray(arr)) return [];

    const imgLookup = (payload && payload.docxImages) || {};
    const normSgk = (v) => {
      const n1 = normalizeAiLatex(String(v === undefined || v === null ? '' : v));
      return (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
        ? ExamApp.MathRenderer.normalizeSgkMathText(n1)
        : n1;
    };

    return arr.map(rawItem => {
      if (!rawItem || typeof rawItem !== 'object') return null;
      const q = Object.assign({}, rawItem);
      let imageDataUrl = q.imageDataUrl || '';
      let content = String(q.content || '').replace(/\s*\[\[IMG:([a-zA-Z0-9_]+)\]\]\s*/g, (_, key) => {
        if (!imageDataUrl && imgLookup[key]) imageDataUrl = imgLookup[key];
        return '\n';
      }).replace(/\n{3,}/g, '\n').trim();
      q.content = normSgk(content);
      q.imageDataUrl = imageDataUrl;

      if (Array.isArray(q.options)) {
        q.options = q.options.map(o => normSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim()));
      }
      if (Array.isArray(q.tfItems)) {
        q.tfItems = q.tfItems.map(it => {
          let txt = String((it && it.text) || '').replace(/^\s*[a-d][\.\)\:]\s+/i, '').trim();
          let isCorrect = it && it.correct;
          const leadTag = txt.match(/^\s*[\(\[]\s*(Đúng|Sai|Đ|S)\s*[\)\]]\s*/i);
          if (leadTag) {
            if (isCorrect === undefined || isCorrect === null) isCorrect = /^(?:đúng|đ)$/i.test(leadTag[1]);
            txt = txt.slice(leadTag[0].length).trim();
          }
          const trailTag = txt.match(/\s*[\(\[]\s*(Đúng|Sai|Đ|S)\s*[\)\]]\s*\.?\s*$/i);
          if (trailTag) {
            if (isCorrect === undefined || isCorrect === null) isCorrect = /^(?:đúng|đ)$/i.test(trailTag[1]);
            txt = txt.slice(0, trailTag.index).trim();
          }
          return Object.assign({}, it, {
            text: normSgk(txt),
            correct: Boolean(isCorrect)
          });
        });
      }
      if (q.answer !== undefined && q.answer !== null) {
        q.answer = q.type === 'mcq'
          ? String(q.answer).trim().toUpperCase().replace(/^([A-D]).*$/, '$1')
          : normSgk(q.answer);
      }
      if (Array.isArray(q.rubric)) {
        q.rubric = q.rubric.map(r => Object.assign({}, r, { step: normSgk((r && r.step) || '') }));
      }
      q.solution = normSgk(q.solution || '');

      if (q.variationSpec && Array.isArray(q.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
        try {
          const bbtSvg = ExamApp.GraphBuilder.buildVariationTableSvg(q.variationSpec);
          if (bbtSvg) q.svg = bbtSvg;
        } catch (e) {}
      }
      if (!q.svg && q.graphSpec && q.graphSpec.expr && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildFunctionGraphSvg) {
        try {
          q.svg = ExamApp.GraphBuilder.buildFunctionGraphSvg(q.graphSpec);
        } catch (e) {}
      }
      if (!q.svg && q.solidSpec && q.solidSpec.shape && ExamApp.SolidBuilder && ExamApp.SolidBuilder.buildSolidGeometrySvg) {
        try {
          q.svg = ExamApp.SolidBuilder.buildSolidGeometrySvg(q.solidSpec);
        } catch (e) {}
      }
      delete q.variationSpec;
      delete q.graphSpec;
      delete q.solidSpec;
      return q;
    }).filter(Boolean);
  }

  async function classifyQuestionLevels(questions, subjectHint, gradeHint) {
    const allSubjIds = ExamApp.Presets.SUBJECTS.map(s => s.id);
    const hasSubjHint = ExamApp.Presets.isValidSubject(subjectHint);
    const hasGradeHint = gradeHint && gradeHint !== 'all' && Number(gradeHint) >= 6 && Number(gradeHint) <= 12;

    const unitLookup = new Map();
    const catalogLines = [];
    const subjectsToInclude = hasSubjHint ? [subjectHint] : allSubjIds;
    const gradesToInclude = hasGradeHint ? [Number(gradeHint)] : [6, 7, 8, 9, 10, 11, 12];

    allSubjIds.forEach(s => {
      [6, 7, 8, 9, 10, 11, 12].forEach(g => {
        (ExamApp.Store.getCurriculumBySubjectGrade(s, g) || []).forEach(ch => {
          (ch.units || []).forEach(u => {
            unitLookup.set(u.id, { subject: s, grade: g, chapterId: ch.id, unitId: u.id, unitName: u.name });
            if (subjectsToInclude.includes(s) && gradesToInclude.includes(g)) {
              catalogLines.push(`${s}|${g}|${ch.id}|${u.id}|${ch.name} -> ${u.name}`);
            }
          });
        });
      });
    });

    const subjCodesList = allSubjIds.map(id => `"${id}" (${ExamApp.Presets.getSubjectName(id)})`).join(', ');
    const results = [];

    for (let start = 0; start < questions.length; start += 15) {
      const batch = questions.slice(start, start + 15).map((q, idx) => ({
        id: q.id || `tmp_${start + idx}`,
        currentSubject: q.subject || (hasSubjHint ? subjectHint : 'math'),
        currentGrade: Number(q.grade) || (hasGradeHint ? Number(gradeHint) : 12),
        currentType: q.type || 'mcq',
        content: String(q.content || '').slice(0, 380),
        options: Array.isArray(q.options) ? q.options.slice(0, 4).map(o => String(o || '').slice(0, 110)) : undefined,
        tfItems: Array.isArray(q.tfItems) ? q.tfItems.slice(0, 4).map(it => String(it.text || '').slice(0, 110)) : undefined,
        answer: q.answer ? String(q.answer).slice(0, 80) : undefined,
        hasRubric: Array.isArray(q.rubric) && q.rubric.length > 0
      }));

      const prompt = `Bạn là chuyên gia khảo thí Chương trình GDPT 2018 (Bộ sách giáo khoa thống nhất Kết nối tri thức với cuộc sống) theo Công văn 7991/BGDĐT-GDTrH.
Hãy phân loại TOÀN DIỆN cho từng câu hỏi dưới đây:
1. "subject": chọn mã môn đúng trong danh sách: ${subjCodesList}.
2. "grade": khối lớp từ 6 đến 12 (số nguyên) đúng theo nội dung kiến thức của câu hỏi.
3. "type": dạng thức ("mcq" Nhiều lựa chọn có 4 phương án A–D | "tf" Đúng–Sai có 4 ý a–d | "short" Trả lời ngắn | "essay" Tự luận).
4. "unitId" và "chapterId": khớp ĐÚNG một bài học trong Danh mục chương trình bên dưới.
5. "level": mức độ nhận thức theo bài học đó ("biet" Nhận biết | "hieu" Thông hiểu | "vd" Vận dụng).
6. "competency": mã năng lực đặc thù hợp lệ của đúng môn học đó theo Thông tư 32/2018/TT-BGDĐT.

Danh mục đơn vị kiến thức hợp lệ (subject|grade|chapterId|unitId|Tên bài):
${catalogLines.slice(0, 220).join('\n')}

Danh sách câu hỏi cần phân loại:
${JSON.stringify(batch)}

Trả về DUY NHẤT mảng JSON (không thêm chữ thừa):
[{"id": "...", "subject": "...", "grade": 12, "type": "mcq|tf|short|essay", "chapterId": "...", "unitId": "...", "level": "biet|hieu|vd", "competency": "..."}]`;

      const arr = await callGemini(prompt, true);
      if (Array.isArray(arr)) {
        arr.forEach(item => {
          if (!item || !item.id) return;
          const unitInfo = item.unitId ? unitLookup.get(item.unitId) : null;
          const subj = unitInfo ? unitInfo.subject : (ExamApp.Presets.isValidSubject(item.subject) ? item.subject : null);
          const grNum = Number(item.grade);
          const grade = unitInfo ? unitInfo.grade : (grNum >= 6 && grNum <= 12 ? grNum : null);
          const chapterId = unitInfo ? unitInfo.chapterId : (item.chapterId || null);
          const unitId = unitInfo ? unitInfo.unitId : null;
          const type = ['mcq', 'tf', 'short', 'essay'].includes(item.type) ? item.type : null;
          const level = ['biet', 'hieu', 'vd'].includes(item.level) ? item.level : null;
          const compSet = new Set(ExamApp.Presets.getCompetenciesBySubject(subj || 'math').map(c => c.code));
          const competency = compSet.has(item.competency) ? item.competency : null;
          if (level || unitId || subj || grade || type) {
            results.push({ id: item.id, subject: subj, grade, type, chapterId, unitId, level, competency });
          }
        });
      }
    }
    return results;
  }

  async function generateSimilarExam(profile, origData, onProgress) {
    const m = profile.meta;
    const subjLabel = `${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)})`;
    const defaultComp = ExamApp.Presets.getDefaultCompCode(m.subject);
    const levelLabel = { biet: 'Biết (Nhận biết)', hieu: 'Hiểu (Thông hiểu)', vd: 'Vận dụng' };
    const batches = [];

    const mcqList = origData.mcq || [];
    for (let i = 0; i < mcqList.length; i += 6) {
      batches.push({
        type: 'mcq',
        label: `Phần I (NLC câu ${i + 1}–${Math.min(mcqList.length, i + 6)})`,
        items: mcqList.slice(i, i + 6).map((q, idx) => ({ slotIdx: i + idx, q }))
      });
    }
    if ((origData.tf || []).length > 0) {
      batches.push({
        type: 'tf',
        label: `Phần II (Đúng – Sai, ${origData.tf.length} câu)`,
        items: origData.tf.map((q, idx) => ({ slotIdx: idx, q }))
      });
    }
    if ((origData.short || []).length > 0) {
      batches.push({
        type: 'short',
        label: `Phần III (Trả lời ngắn, ${origData.short.length} câu)`,
        items: origData.short.map((q, idx) => ({ slotIdx: idx, q }))
      });
    }
    if ((origData.essay || []).length > 0) {
      batches.push({
        type: 'essay',
        label: `Phần IV (Tự luận, ${origData.essay.length} câu)`,
        items: origData.essay.map((q, idx) => ({ slotIdx: idx, q }))
      });
    }

    const out = {
      mcq: Array(mcqList.length).fill(null),
      tf: Array((origData.tf || []).length).fill(null),
      short: Array((origData.short || []).length).fill(null),
      essay: Array((origData.essay || []).length).fill(null)
    };

    for (let bIdx = 0; bIdx < batches.length; bIdx++) {
      const b = batches[bIdx];
      if (typeof onProgress === 'function') {
        onProgress(bIdx + 1, batches.length, b.label);
      }

      const specs = b.items.map(({ slotIdx, q }) => {
        const rubricSum = Array.isArray(q.rubric) && q.rubric.length > 0
          ? q.rubric.reduce((s, r) => s + (Number(r.point) || 0), 0)
          : (m.weights.essayDefault || 1);
        return {
          slotIdx,
          type: b.type,
          chapterId: q.chapterId || '',
          unitId: q.unitId || '',
          level: q.level || 'hieu',
          levelDesc: levelLabel[q.level || 'hieu'] || 'Thông hiểu',
          competency: q.competency || defaultComp,
          essayTotalPoints: b.type === 'essay' ? rubricSum : undefined,
          hasImage: Boolean(q.imageDataUrl),
          hasSvg: Boolean(q.svg),
          hasTable: /\|[^|\n]+\|/.test(q.content || ''),
          sampleContent: q.content || '',
          sampleOptions: b.type === 'mcq' ? (q.options || []) : undefined,
          sampleTfItems: b.type === 'tf' ? (q.tfItems || []) : undefined,
          sampleAnswer: q.answer || ''
        };
      });

      const prompt = `Bạn là giáo viên giỏi môn ${subjLabel} lớp ${m.grade} (Trường PTDTNT tỉnh Tây Ninh), đang biên soạn ĐỀ TƯƠNG TỰ / ĐỀ DỰ PHÒNG chuẩn Chương trình GDPT 2018 & Công văn 7991/BGDĐT-GDTrH.
Hãy dựa vào từng câu hỏi mẫu dưới đây để sinh câu hỏi MỚI tương đương về kiến thức, dạng toán và độ khó:
QUY TẮC BẮT BUỘC:
1. Thay đổi số liệu, hàm số, biểu thức hoặc bối cảnh thực tế so với câu mẫu (KHÔNG sao chép y nguyên đề cũ).
2. Giữ ĐÚNG tuyệt đối: "slotIdx", "type", "chapterId", "unitId", đúng mức độ nhận thức ("level": "biet" | "hieu" | "vd"), và "competency" của từng câu mẫu. Với câu Đúng–Sai giữ đúng mức độ từng ý a, b, c, d.
3. Công thức toán học PHẢI viết chuẩn LaTeX bọc trong $...$ (ví dụ $\\\\frac{a}{b}$, $\\\\sqrt{x}$, $\\\\overrightarrow{AB}$, $\\\\widehat{ABC}$, $\\\\begin{cases}...\\\\end{cases}$). Trong chuỗi JSON nhớ dùng \`\\\\\` trước mọi lệnh LaTeX. Không dùng \\(...\\) hoặc \\[...\\], không để ký hiệu LaTeX trần ngoài $...$. Môn Tin học bọc code trong \`\`\`lang\\n...\\n\`\`\`.
4. BẢO TOÀN HÌNH VẼ & BẢNG SỐ LIỆU:
   - Nếu câu mẫu có "hasImage": true -> Hệ thống sẽ giữ nguyên hình vẽ gốc từ đề gốc, câu hỏi mới PHẢI bám sát đúng dữ kiện trên hình vẽ gốc (hoặc giữ nguyên hình minh họa phù hợp 100%, KHÔNG mâu thuẫn với hình gốc).
   - Nếu câu mẫu có "hasSvg": true -> Giữ nguyên đồ thị gốc, hoặc nếu cần vẽ đồ thị mới trả thêm "graphSpec": {"expr": "x^3 - 3*x + 1", "xmin": -3, "xmax": 3, "ymin": -4, "ymax": 5, "label": "Đồ thị hàm số"}, hoặc nếu là Bảng biến thiên trả thêm "variationSpec": {"xLabel": "x", "yPrimeLabel": "y'", "yLabel": "y", "x": ["-\\\\infty", "0", "2", "+\\\\infty"], "yPrimeSigns": ["+", "-", "+"], "yPrimeNodes": ["0", "0"], "y": ["-\\\\infty", "3", "-1", "+\\\\infty"]} (tiệm cận đứng dùng "||" và {"left": "+\\\\infty", "right": "-\\\\infty"}).
   - Nếu câu mẫu có "hasTable": true -> Với bảng số liệu ghép nhóm PHẢI dùng bảng Markdown chuẩn (| Cột 1 | Cột 2 |\\n| --- | --- |\\n| ... | ... |); với Bảng biến thiên ưu tiên dùng trường "variationSpec" ở trên.
5. KHÔNG viết lặp tiền tố "A.", "B.", "C.", "D." trong mảng "options"; KHÔNG viết lặp "a)", "b)", "c)", "d)" trong "tfItems[i].text".
6. ĐẦY ĐỦ ĐÁP ÁN CHÍNH XÁC VÀ LỜI GIẢI CHI TIẾT: mọi câu phải tự tính lại cẩn thận để đáp án đúng khớp 100% lời giải trong trường "solution".
7. Với câu Tự luận ("type": "essay"): BẮT BUỘC có mảng "rubric" chia bước chấm bội số 0,25 điểm có tổng đúng bằng "essayTotalPoints" của câu mẫu.

Danh sách câu hỏi mẫu cần sinh tương tự (${b.label}):
${JSON.stringify(specs)}

Trả về duy nhất mảng JSON các câu hỏi mới (giữ nguyên slotIdx tương ứng):
[
  {
    "slotIdx": 0,
    "type": "mcq|tf|short|essay",
    "chapterId": "...",
    "unitId": "...",
    "level": "biet|hieu|vd",
    "competency": "...",
    "content": "Nội dung câu hỏi mới",
    "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
    "answer": "A (hoặc đáp số ngắn)",
    "tfItems": [{"text": "...", "correct": true, "level": "biet"}],
    "rubric": [{"step": "Bước giải chi tiết có công thức $...$", "point": 0.25}],
    "solution": "Lời giải chi tiết chính xác",
    "graphSpec": null,
    "variationSpec": null
  }
]`;

      const arr = await callGemini(prompt, true);
      if (Array.isArray(arr)) {
        arr.forEach((gen, gi) => {
          const origRef = b.items[gi];
          const sIdx = (gen && typeof gen.slotIdx === 'number') ? gen.slotIdx : (origRef ? origRef.slotIdx : gi);
          const refQ = (origData[b.type] || [])[sIdx] || (origRef && origRef.q) || {};
          if (!gen || !gen.content) return;

          let finalSvg = refQ.svg || '';
          if (gen.variationSpec && Array.isArray(gen.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
            try {
              const bbtSvg = ExamApp.GraphBuilder.buildVariationTableSvg(gen.variationSpec);
              if (bbtSvg) finalSvg = bbtSvg;
            } catch (e) {}
          } else if (gen.graphSpec && gen.graphSpec.expr && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildFunctionGraphSvg) {
            try {
              finalSvg = ExamApp.GraphBuilder.buildFunctionGraphSvg(gen.graphSpec);
            } catch (e) {
              finalSvg = refQ.svg || '';
            }
          }

          out[b.type][sIdx] = {
            subject: m.subject,
            grade: Number(m.grade),
            chapterId: refQ.chapterId || gen.chapterId || '',
            unitId: refQ.unitId || gen.unitId || '',
            type: b.type,
            level: refQ.level || gen.level || 'hieu',
            competency: refQ.competency || gen.competency || defaultComp,
            content: normalizeAiLatex(String(gen.content).trim()),
            options: b.type === 'mcq'
              ? (Array.isArray(gen.options) ? gen.options.map(o => normalizeAiLatex(o)) : ['', '', '', ''])
              : undefined,
            answer: (b.type === 'mcq' || b.type === 'short')
              ? normalizeAiLatex(String(gen.answer || '').trim())
              : undefined,
            tfItems: b.type === 'tf'
              ? (Array.isArray(gen.tfItems)
                ? gen.tfItems.map(it => Object.assign({}, it, { text: normalizeAiLatex(it.text || '') }))
                : refQ.tfItems)
              : undefined,
            rubric: b.type === 'essay'
              ? (Array.isArray(gen.rubric) && gen.rubric.length > 0
                ? gen.rubric.map(r => Object.assign({}, r, { step: normalizeAiLatex(r.step || '') }))
                : undefined)
              : undefined,
            solution: normalizeAiLatex(String(gen.solution || '').trim()),
            svg: finalSvg,
            imageDataUrl: refQ.imageDataUrl || ''
          };
        });
      }
    }
    return out;
  }

  async function resolveAuditWarningsWithAI(profile, audit) {
    const m = profile.meta;
    const subjLabel = `${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)})`;
    const comps = ExamApp.Presets.getCompetenciesBySubject(m.subject).map(c => `${c.code}: ${c.name}`).join('; ');
    const defaultComp = ExamApp.Presets.getDefaultCompCode(m.subject);
    const warnings = (audit && audit.findings ? audit.findings : [])
      .filter(f => f.level === 'warn' || f.level === 'error');

    const activeRows = (profile.matrixRows || []).map(row => {
      const cells = [];
      ['mcq', 'tf', 'short', 'essay'].forEach(t => {
        const nc = ExamApp.Store.normalizeCellCounts(row.counts && row.counts[t]);
        ['biet', 'hieu', 'vd'].forEach(l => {
          if (nc[l] > 0) {
            cells.push({
              cellKey: `${t}-${l}`,
              count: nc[l],
              currentComp: (row.compCodes && row.compCodes[`${t}-${l}`]) || ''
            });
          }
        });
      });
      return {
        rowId: row.id,
        chapterName: row.chapterName,
        unitName: row.unitName,
        yccd: row.yccd || { biet: '', hieu: '', vd: '' },
        activeCells: cells
      };
    }).filter(r => r.activeCells.length > 0);

    const legalRefList = ((ExamApp.Presets && ExamApp.Presets.CT2018_LEGAL_DOCS) || [])
      .map(d => `- ${d.code} (${d.date}): ${d.title}`)
      .join('\n');

    const prompt = `Bạn là chuyên gia khảo thí môn ${subjLabel} lớp ${m.grade} theo Chương trình GDPT 2018.
CĂN CỨ PHÁP LÍ CHUẨN ĐỂ ĐỐI CHIẾU (khi trích dẫn trong "sources" và "advice" BẮT BUỘC ghi đúng số hiệu và ngày ban hành dưới đây, tuyệt đối KHÔNG bịa ngày khác):
${legalRefList}

Hãy tìm kiếm và đối chiếu đúng Yêu cầu cần đạt (YCCĐ) chính thống trong Chương trình GDPT 2018 môn ${subjLabel} lớp ${m.grade} để gợi ý và tự động hoàn thiện các cảnh báo/lỗi kiểm định sau đây.

Các cảnh báo/lỗi hiện có:
${warnings.map(w => `- [${w.category}] ${w.message}`).join('\n') || '- Kiểm tra hoàn thiện YCCĐ & mã năng lực.'}

Bảng mã năng lực hợp lệ: ${comps} (mặc định nếu cần: ${defaultComp}).

Các dòng Ma trận / Đặc tả có câu hỏi đang cần hoàn thiện:
${JSON.stringify(activeRows)}

Hãy trả về duy nhất đối tượng JSON (KHÔNG thêm chữ thừa ngoài JSON) theo cấu trúc:
{
  "specPatches": [
    {
      "rowId": "id của dòng tương ứng trong danh sách trên",
      "yccd": {
        "biet": "Mô tả YCCĐ mức Biết chuẩn CT GDPT 2018 (gạch đầu dòng - ...)",
        "hieu": "Mô tả YCCĐ mức Hiểu chuẩn CT GDPT 2018 (gạch đầu dòng - ...)",
        "vd": "Mô tả YCCĐ mức Vận dụng chuẩn CT GDPT 2018 (gạch đầu dòng - ...)"
      },
      "compCodes": {
        "mcq-biet": "Mã năng lực phù hợp cho từng cellKey trong activeCells"
      }
    }
  ],
  "advice": [
    "Gợi ý điều chỉnh cụ thể từng vấn đề cảnh báo (căn cứ đúng YCCĐ CT 2018)"
  ],
  "sources": [
    "Liệt kê chính xác tên và ngày ban hành từ danh mục căn cứ pháp lí ở trên (VD: Thông tư 32/2018/TT-BGDĐT (26/12/2018), Thông tư 22/2021/TT-BGDĐT (20/07/2021), Công văn 7991/BGDĐT-GDTrH (17/12/2024)...)"
  ]
}`;

    return callGemini(prompt, true, { useGoogleSearch: true });
  }

  async function fixFormulasAndAnswersWithAI(questions, subject, grade) {
    const subjId = (subject && ExamApp.Presets.isValidSubject(subject)) ? subject : 'math';
    const subjLabel = ExamApp.Presets.getSubjectName(subjId);
    const targetList = (questions || []).filter(Boolean);
    if (targetList.length === 0) return [];
    const detectErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
      ? ExamApp.MathRenderer.detectQuestionLatexErrors
      : () => [];

    const out = [];
    for (let start = 0; start < targetList.length; start += 6) {
      const slice = targetList.slice(start, start + 6);
      const batch = slice.map((q, bIdx) => {
        const qId = q.id || `tmp_fix_${start + bIdx}`;
        const errs = detectErrs(q);
        return {
          id: qId,
          type: q.type,
          content: q.content || '',
          options: q.type === 'mcq' ? (q.options || []) : undefined,
          answer: q.answer,
          tfItems: q.type === 'tf' ? (q.tfItems || []) : undefined,
          rubric: q.type === 'essay' ? (q.rubric || []) : undefined,
          solution: q.solution || '',
          detectedFormulaErrors: errs.length > 0 ? errs.slice(0, 8).map(e => `${e.field}: ${e.message} (${e.expr})`) : undefined
        };
      });

      const prompt = `Bạn là chuyên gia Toán/Tin học lớp ${grade} (${subjLabel}), hãy RÀ SOÁT VÀ CHUẨN HÓA toàn bộ công thức toán học (LaTeX chuẩn KaTeX & SGK GDPT 2018), lỗi hiển thị ký tự và đối chiếu tính khớp giữa đáp án với lời giải cho TẤT CẢ các câu hỏi dưới đây:
QUY TẮC BẮT BUỘC:
1. Sửa triệt để MỌI lệnh LaTeX bị lỗi hoặc không được KaTeX hỗ trợ (thường hiển thị chữ màu đỏ):
   - Sửa \`\\bvec{x}\`, \`\\bvec x\`, \`\\bvecb\`, \`\\vecb\` -> \`\\vec{b}\` (1 chữ cái) hoặc \`\\overrightarrow{AB}\` (2 chữ cái/tên đoạn thẳng).
   - Sửa \`\\tg\` -> \`\\tan\`, \`\\cotg\` -> \`\\cot\`, \`\\dint\` -> \`\\displaystyle\\int\`, \`\\heva{...}\` -> \`\\begin{cases}...\\end{cases}\`, \`\\hoac{...}\` -> \`\\left[\\begin{aligned}...\\end{aligned}\\right.\`, \`\\mathbbR\` -> \`\\mathbb{R}\`.
   - Sửa các lệnh bị thiếu dấu \`\\\` như \`rac{...}\` -> \`\\frac{...}\`, \`sqrt{...}\` -> \`\\sqrt{...}\`, \`ext{...}\` -> \`\\text{...}\`, \`overrightarrow{...}\` -> \`\\overrightarrow{...}\`, thiếu ngoặc \`{}\` hoặc thiếu dấu \`$\`.
   - Đặc biệt ưu tiên sửa toàn bộ các lỗi được liệt kê trong trường \`detectedFormulaErrors\` (nếu có).
2. Xóa bỏ các cụm ghi chú lặp/tự sửa thừa bị sinh lỗi trong đề (ví dụ: \`và \\bvecb = (-2; 4; 1) (hoặc $\\vec{b} = (-2; 4; 1)$)\` -> sửa gọn thành \`và $\\vec{b} = (-2; 4; 1)$\`).
3. Mọi công thức toán học, tọa độ, vectơ, phương trình PHẢI bọc chuẩn trong cặp \`$...$\` (tọa độ dùng dấu chấm phẩy \`(1; -2; 3)\`; trong JSON nhớ escape hai dấu gạch chéo ngược \`\\\\\`). Không để chữ tiếng Việt dính bên trong \`$...$\`.
4. KHÔNG làm thay đổi dạng toán, số liệu hay ý nghĩa của đề gốc trừ phần sửa lỗi công thức/hiển thị hoặc lỗi đáp án sai rõ ràng so với lời giải.
5. Trả về DUY NHẤT mảng JSON giữ nguyên ĐÚNG trường \`"id"\` cho đủ ${batch.length} câu hỏi:
[
  {
    "id": "...",
    "content": "...",
    "options": ["..."],
    "answer": "...",
    "tfItems": [{"text": "...", "correct": true, "level": "..."}],
    "rubric": [{"step": "...", "point": 0.25}],
    "solution": "..."
  }
]

Danh sách câu hỏi cần chuẩn hóa:
${JSON.stringify(batch)}`;

      const rawResp = await callGemini(prompt, true, { maxOutputTokens: 32768 });
      let arr = [];
      if (Array.isArray(rawResp)) {
        arr = rawResp;
      } else if (rawResp && typeof rawResp === 'object') {
        const wrapped = rawResp.questions || rawResp.items || rawResp.data || rawResp.results;
        if (Array.isArray(wrapped)) arr = wrapped;
      }

      const returnedById = new Map();
      arr.forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        const matchedId = (item.id && batch.some(b => b.id === item.id))
          ? item.id
          : (arr.length === batch.length && batch[idx] ? batch[idx].id : item.id);
        if (!matchedId) return;
        returnedById.set(matchedId, item);
      });

      slice.forEach((origQ, bIdx) => {
        const qId = origQ.id || `tmp_fix_${start + bIdx}`;
        const aiItem = returnedById.get(qId);
        const src = aiItem ? Object.assign({}, origQ, aiItem, { id: origQ.id || qId }) : Object.assign({}, origQ, { id: origQ.id || qId });
        const cleaned = {
          id: src.id,
          content: normalizeFieldWithSgk(src.content !== undefined ? src.content : (origQ.content || ''), subjId),
          solution: normalizeFieldWithSgk(src.solution !== undefined ? src.solution : (origQ.solution || ''), subjId)
        };
        if (origQ.type === 'mcq') {
          const opts = Array.isArray(src.options) && src.options.length === 4 ? src.options : (origQ.options || []);
          cleaned.options = opts.map(o => normalizeFieldWithSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, ''), subjId));
          cleaned.answer = String(src.answer || origQ.answer || 'A').trim().toUpperCase().replace(/^([A-D]).*$/, '$1');
        } else if (origQ.type === 'tf') {
          const rawTf = Array.isArray(src.tfItems) && src.tfItems.length === 4 ? src.tfItems : (origQ.tfItems || []);
          cleaned.tfItems = rawTf.map((it, ii) => ({
            text: normalizeFieldWithSgk(String((it && it.text) || '').replace(/^\s*[a-d][\.\)\:]\s+/i, ''), subjId),
            correct: Boolean(it && it.correct),
            level: (origQ.tfItems && origQ.tfItems[ii] && origQ.tfItems[ii].level) || (it && it.level) || 'hieu',
            competency: (origQ.tfItems && origQ.tfItems[ii] && origQ.tfItems[ii].competency) || (it && it.competency) || origQ.competency
          }));
        } else if (origQ.type === 'short') {
          cleaned.answer = normalizeFieldWithSgk(String(src.answer !== undefined ? src.answer : (origQ.answer || '')), subjId);
        } else if (origQ.type === 'essay') {
          const rb = Array.isArray(src.rubric) && src.rubric.length > 0 ? src.rubric : (origQ.rubric || []);
          cleaned.rubric = rb.map(r => ({
            step: normalizeFieldWithSgk((r && r.step) || '', subjId),
            point: Number(r && r.point) || 0.25
          }));
        }
        out.push(cleaned);
      });
    }
    return out;
  }

  function hasBrokenLatexPattern(str) {
    const s = String(str || '');
    if (!s) return false;
    return /[\u0008\u0009\u000C\u000D]/.test(s)
      || /(^|[^\\a-zA-Z])(?:rac|ext)\{/.test(s)
      || /(^|[^\\a-zA-Z])(?:egin|nd)\{(?:array|tabular|cases|pmatrix|aligned)\}/.test(s)
      || /\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/.test(s)
      || /\\n(?!(?:eq\b|e\b|abla\b|otin\b|u\b|atural\b|ot\b|ewline\b|oindent\b|Leftarrow\b|Rightarrow\b|Leftrightarrow\b|Vdash\b|VDash\b))/.test(s);
  }

  function normalizeFieldWithSgk(val, subject) {
    const base = normalizeAiLatex(val || '');
    const mathFormulaSubjects = ['math', 'phy', 'chem', 'khtn', 'bio', 'tech'];
    if (mathFormulaSubjects.includes(subject || 'math') && ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function') {
      return ExamApp.MathRenderer.normalizeSgkMathText(base);
    }
    return base;
  }

  function cloneAndNormalizeQuestionTexts(q) {
    const subj = (q.subject && ExamApp.Presets.isValidSubject(q.subject)) ? q.subject : 'math';
    const fixed = {
      content: normalizeFieldWithSgk(q.content || '', subj),
      solution: normalizeFieldWithSgk(q.solution || '', subj)
    };
    if (q.type === 'mcq') {
      fixed.options = (q.options || []).map(o => normalizeFieldWithSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, ''), subj));
      fixed.answer = String(q.answer || 'A').trim().toUpperCase();
    } else if (q.type === 'tf') {
      fixed.tfItems = (q.tfItems || []).map(it => Object.assign({}, it, {
        text: normalizeFieldWithSgk(String(it.text || '').replace(/^\s*[a-d][\.\)\:]\s+/i, ''), subj)
      }));
    } else if (q.type === 'short') {
      fixed.answer = normalizeFieldWithSgk(String(q.answer || ''), subj);
    } else if (q.type === 'essay') {
      fixed.rubric = Array.isArray(q.rubric)
        ? q.rubric.map(r => ({ step: normalizeFieldWithSgk(r.step || '', subj), point: Number(r.point) || 0.25 }))
        : [];
    }
    return fixed;
  }

  function quickAuditBankQuestionsOffline(questions) {
    const cmpNorm = (s) => String(s || '').replace(/\s+/g, '').trim();
    return (questions || []).map(q => {
      const issues = [];
      let severity = 'none';
      const markMajor = (msg) => { severity = 'major'; issues.push(msg); };
      const markMinor = (msg) => { if (severity === 'none') severity = 'minor'; issues.push(msg); };

      const allTexts = [
        q.content || '',
        q.solution || '',
        ...(Array.isArray(q.options) ? q.options : []),
        ...(Array.isArray(q.tfItems) ? q.tfItems.map(it => it.text || '') : []),
        ...(Array.isArray(q.rubric) ? q.rubric.map(r => r.step || '') : []),
        String(q.answer || '')
      ];
      if (allTexts.some(hasBrokenLatexPattern)) {
        markMinor('Phát hiện công thức LaTeX bị mất dấu "\\" (như rac{, ext{) hoặc chuỗi \\n xuống dòng lỗi.');
      }

      if (q.subject !== 'it') {
        const commaCoordRe = /\b[A-Z]\s*\(\s*-?\d+(?:\s*,\s*-?\d+){1,2}\s*\)/;
        if (allTexts.some(t => commaCoordRe.test(String(t || '')))) {
          markMinor('Tọa độ điểm/vectơ dùng dấu phẩy "," — khuyến nghị dùng dấu chấm phẩy ";" theo chuẩn SGK Việt Nam (VD: A(1; 2; 3)).');
        }
      }

      if (/\[Đồ thị[^\]]*\]/i.test(q.content || '') && !q.svg && !q.imageDataUrl) {
        markMajor('Câu hỏi có chú thích [Đồ thị ...] nhưng chưa có hình vẽ SVG/ảnh đính kèm.');
      }

      const fixed = cloneAndNormalizeQuestionTexts(q);

      if (q.type === 'mcq') {
        const opts = (fixed.options || []).map(s => String(s || '').trim());
        if (opts.length < 4 || opts.some(o => !o)) {
          markMajor('Câu Nhiều lựa chọn bị thiếu phương án A–D.');
        } else if (new Set(opts.map(o => o.toLowerCase())).size < 4) {
          markMajor('Các phương án A, B, C, D có nội dung trùng lặp.');
        }
        if (!['A', 'B', 'C', 'D'].includes(String(q.answer || '').toUpperCase())) {
          markMajor('Chưa thiết lập đáp án đúng hợp lệ (A/B/C/D).');
        }
      } else if (q.type === 'tf') {
        const items = fixed.tfItems || [];
        if (items.length !== 4 || items.some(it => !String(it.text || '').trim())) {
          markMajor('Câu Đúng – Sai chưa đủ 4 ý a), b), c), d) hợp lệ.');
        }
        const solText = String(q.solution || '');
        if (solText) {
          items.forEach((it, idx) => {
            const ch = String.fromCharCode(97 + idx);
            const reTrue = new RegExp(`(?:ý|câu)\\s*${ch}\\)?\\s*(?:phát biểu\\s*)?là\\s*đúng`, 'i');
            const reFalse = new RegExp(`(?:ý|câu)\\s*${ch}\\)?\\s*(?:phát biểu\\s*)?là\\s*sai`, 'i');
            if (!it.correct && reTrue.test(solText)) {
              markMajor(`Ý ${ch}) đang gán Sai nhưng lời giải ghi "${ch} là đúng" — cần đối chiếu sửa lại.`);
              fixed.tfItems[idx].correct = true;
            } else if (it.correct && reFalse.test(solText)) {
              markMajor(`Ý ${ch}) đang gán Đúng nhưng lời giải ghi "${ch} là sai" — cần đối chiếu sửa lại.`);
              fixed.tfItems[idx].correct = false;
            }
          });
        }
      } else if (q.type === 'short') {
        if (!String(q.answer || '').trim()) {
          markMajor('Câu Trả lời ngắn bị thiếu đáp số.');
        }
      } else if (q.type === 'essay') {
        if ((!Array.isArray(q.rubric) || q.rubric.length === 0) && !String(q.solution || '').trim()) {
          markMajor('Câu Tự luận chưa có hướng dẫn chấm và lời giải.');
        }
      }

      const bbtSvgs = (ExamApp.GraphBuilder && ExamApp.GraphBuilder.extractVariationTableSvgsFromText)
        ? ExamApp.GraphBuilder.extractVariationTableSvgsFromText(fixed.content)
        : [];
      if (bbtSvgs.length > 0 && !q.svg && !q.imageDataUrl) {
        markMinor('Có thể chuyển Bảng biến thiên text thành hình vẽ SVG chuẩn SGK.');
        fixed.svg = bbtSvgs[0];
      }

      // Kiểm tra xem chuẩn hóa SGK (LaTeX/KaTeX/tọa độ/vectơ) có cải thiện hiển thị công thức so với bản gốc không
      if (issues.length === 0 && q.subject !== 'it') {
        const origSnap = cmpNorm([
          q.content || '',
          q.solution || '',
          ...(Array.isArray(q.options) ? q.options.map(s => String(s || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, '')) : []),
          ...(Array.isArray(q.tfItems) ? q.tfItems.map(it => String(it.text || '').replace(/^\s*[a-d][\.\)\:]\s+/i, '')) : []),
          q.type === 'short' ? String(q.answer || '') : ''
        ].join('|'));
        const fixSnap = cmpNorm([
          fixed.content || '',
          fixed.solution || '',
          ...(Array.isArray(fixed.options) ? fixed.options : []),
          ...(Array.isArray(fixed.tfItems) ? fixed.tfItems.map(it => it.text || '') : []),
          q.type === 'short' ? String(fixed.answer || '') : ''
        ].join('|'));
        if (origSnap !== fixSnap) {
          markMinor('Chuẩn hóa hiển thị công thức Toán học đúng chuẩn Sách giáo khoa (LaTeX/KaTeX).');
        }
      }

      return {
        id: q.id,
        status: issues.length > 0 ? 'needs_fix' : 'ok',
        severity,
        issues,
        fixed: issues.length > 0 ? fixed : null
      };
    });
  }

  async function auditAndFixBankQuestions(questions, onProgress, opts) {
    const o = opts || {};
    const isOrigExam = o.mode === 'exam_original';
    const list = (questions || []).filter(Boolean);
    if (list.length === 0) return [];
    const offlineHints = new Map(quickAuditBankQuestionsOffline(list).map(r => [r.id, r]));
    const batchSize = Math.max(1, Math.min(10, Number(o.batchSize) || 5));
    const totalBatches = Math.ceil(list.length / batchSize);
    const out = [];

    const origExamCtx = isOrigExam
      ? `\nNGỮ CẢNH ĐẶC BIỆT – ĐÂY LÀ ĐỀ KIỂM TRA GỐC (${ExamApp.Presets.getSubjectName(o.subject)} Lớp ${o.grade || 12}${o.examTitle ? ` – ${o.examTitle}` : ''}) CHUẨN BỊ ĐEM TRỘN & IN ẤN CHÍNH THỨC:
- PHẢI tự giải lại từng câu hỏi từ đầu như một giáo viên chấm thẩm định độc lập.
- Kiểm tra chặt chẽ điều kiện xác định, giả thiết bài toán (không thiếu điều kiện, không mâu thuẫn dữ kiện, không vượt quá YCCĐ lớp ${o.grade || 12}).
- **ĐỐI CHIẾU CHẶT MA TRẬN – ĐẶC TẢ**: Nếu phần tử có trường \`matrixSpec\` (gồm \`unitName\`, \`level\`, \`competency\`, \`yccd\`, \`tfLevels\`, \`mismatchReason\`), PHẢI kiểm tra câu hỏi có khớp đúng Bài học, Mức độ nhận thức (Biết/Hiểu/Vận dụng) và YCCĐ yêu cầu hay không. Nếu câu hiện tại bị lệch Bài học / sai Mức độ / lệch YCCĐ (\`mismatchReason\` không rỗng hoặc nội dung không thuộc \`matrixSpec.unitName\`), PHẢI viết lại / đề xuất câu hỏi thay thế trong \`fixed\` sao cho **100% chuẩn xác về chuyên môn VÀ khớp chặt \`matrixSpec\`** (đúng bài học, đúng mức độ, đúng YCCĐ và đúng phân tầng 4 ý Đ/S nếu có).
- Với câu Nhiều lựa chọn: xác minh tồn tại DUY NHẤT 1 phương án đúng khớp hoàn toàn với trường "answer", 3 phương án còn lại đều khác đáp án đúng và hợp lí (nếu đề bị 0 phương án đúng hoặc 2 phương án cùng đúng thì sửa ngay phương án nhiễu / đáp án và báo mức "major").
- Với câu Đúng – Sai: tự giải lại từng mệnh đề a), b), c), d) để kiểm chứng đúng/sai 100%, giữ đúng mức độ 4 ý theo \`matrixSpec.tfLevels\` (nếu có).
- Với câu Trả lời ngắn: tự tính kết quả cuối cùng, kiểm tra quy tắc làm tròn và đơn vị.
- Với câu Tự luận: kiểm tra biểu điểm từng bước (bội số 0,25đ) khớp tổng điểm và lời giải chặt chẽ.\n`
      : '';

    for (let start = 0; start < list.length; start += batchSize) {
      if (typeof o.shouldStop === 'function' && o.shouldStop()) break;
      const batchIdx = Math.floor(start / batchSize) + 1;
      const slice = list.slice(start, start + batchSize);
      const payload = slice.map(q => {
        const hint = offlineHints.get(q.id);
        const sReq = q._slotReq || q.matrixSpec || null;
        const matrixSpec = sReq ? {
          unitId: sReq.unitId || (sReq.unitIds ? Array.from(sReq.unitIds)[0] : ''),
          unitName: sReq.unitName || (sReq.unitNames ? Array.from(sReq.unitNames).join(' · ') : ''),
          level: sReq.level || undefined,
          competency: sReq.competency || (Array.isArray(sReq.tfCompetencies) ? sReq.tfCompetencies.join('/') : ''),
          yccd: String(sReq.yccd || '').slice(0, 260) || undefined,
          tfLevels: Array.isArray(sReq.tfLevels) && sReq.tfLevels.length === 4 ? sReq.tfLevels : undefined,
          mismatchReason: q._matrixMismatchReason || undefined
        } : undefined;
        return {
          id: q.id,
          slotLabel: q.slotLabel || undefined,
          subject: (q.subject && ExamApp.Presets.isValidSubject(q.subject)) ? q.subject : 'math',
          grade: Number(q.grade) || 12,
          type: q.type,
          level: q.level || 'hieu',
          unitId: q.unitId || '',
          matrixSpec,
          content: String(q.content || ''),
          options: q.type === 'mcq' ? (q.options || []) : undefined,
          answer: (q.type === 'mcq' || q.type === 'short') ? q.answer : undefined,
          tfItems: q.type === 'tf' ? (q.tfItems || []) : undefined,
          rubric: q.type === 'essay' ? (q.rubric || []) : undefined,
          solution: q.solution || '',
          hasSvg: Boolean(q.svg),
          svgKind: q.svg ? (q.svg.includes('data-kind="bbt"') ? 'bbt' : (q.svg.includes('data-kind="solid"') ? 'solid' : 'graph')) : null,
          hasImage: Boolean(q.imageDataUrl),
          offlineHints: (hint && hint.issues) || []
        };
      });

      const batchSubjs = Array.from(new Set(slice.map(q => (q && q.subject) || 'math')));
      const batchSubjNames = batchSubjs.map(s => ExamApp.Presets.getSubjectName(s)).join(', ');
      const primarySubjInfo = ExamApp.Presets.getSubjectInfo(batchSubjs[0] || 'math');
      const hasMathOrStem = batchSubjs.some(s => ['math', 'phy', 'chem', 'bio', 'khtn', 'it', 'tech'].includes(s));
      const mathFormulaGuide = hasMathOrStem
        ? `2. **Chuẩn hóa công thức & trình bày chuẩn SGK Việt Nam**:
   - Mọi biểu thức toán/lí/hóa bọc chuẩn trong cặp \`$...$\` (trong JSON escape \`\\\\\` trước lệnh LaTeX; KHÔNG dùng \`\\(...\\)\` hay \`\\[...\\]\`, KHÔNG để chuỗi \`\\n\` literal hay tiếng Việt trần dính trong \`$...$\`).
   - Dùng dấu chấm phẩy \`;\` phân cách tọa độ điểm/vectơ/khoảng/đoạn chuẩn SGK Việt Nam (VD: \`$A(1; 2; 3)$\`, \`$(-\\infty; 1)$\`). Mã nguồn Tin học bọc trong khối \`\`\`lang ... \`\`\`.
   - KHÔNG lặp tiền tố "A.", "B.", "C.", "D." trong \`options\` và KHÔNG lặp "a)", "b)", "c)", "d)" trong \`tfItems[i].text\`.
   - Nếu có bảng số liệu, chuẩn hóa thành bảng Markdown chuẩn; KHÔNG dùng \`\\begin{array}\`.
3. **Chuẩn hóa hình vẽ SVG chuẩn SGK (chỉ áp dụng khi câu hỏi Toán/KHTN thực sự cần hình)**:
   - Nếu câu có/cần **Bảng biến thiên**: trả về \`"variationSpec"\` chuẩn (\`{"xLabel":"x","yPrimeLabel":"y'","yLabel":"y","x":[...],"yPrimeSigns":[...],"yPrimeNodes":[...],"y":[...]}\`).
   - Nếu câu có/cần **Đồ thị hàm số**: trả về \`"graphSpec": {"expr":"JS math expr","expr2":"","xmin":-4,"xmax":4,"ymin":-4,"ymax":5,"label":"..."}\`.
   - Nếu câu Hình học không gian cần vẽ hình minh họa: trả về \`"solidSpec": {"shape":"...","vertices":"...","showHeight":true,"showRightAngle":true,"showDiagonals":true,"dimH":"h","dimBase":"a"}\`.
   - Nếu không cần hình vẽ toán học hoặc đã có ảnh/SVG đúng chuẩn thì để \`"variationSpec": null, "graphSpec": null, "solidSpec": null\`.`
        : `2. **Chuẩn hóa diễn đạt, chính tả & cấu trúc chuẩn SGK GDPT 2018**:
   - Đảm bảo ngữ liệu, sự kiện lịch sử, số liệu địa lí, kiến thức pháp luật, ngữ pháp/từ vựng Tiếng Anh hoặc trích dẫn Ngữ văn hoàn toàn chính xác, khách quan.
   - KHÔNG lặp tiền tố "A.", "B.", "C.", "D." trong \`options\` và KHÔNG lặp "a)", "b)", "c)", "d)" trong \`tfItems[i].text\`.
   - Nếu có bảng số liệu, trình bày bằng bảng Markdown sạch đẹp.
3. **Hình vẽ minh họa**: Luôn để \`"variationSpec": null, "graphSpec": null, "solidSpec": null\` trừ khi câu thực sự yêu cầu đồ thị.`;

      const prompt = `Bạn là Tổ trưởng chuyên môn (${primarySubjInfo ? primarySubjInfo.defaultGroup : 'Tổ chuyên môn'} – môn ${batchSubjNames}) phản biện & chuẩn hóa câu hỏi theo Chương trình GDPT 2018 (SGK Kết nối tri thức với cuộc sống).${origExamCtx}
Hãy kiểm tra TOÀN DIỆN từng câu hỏi dưới đây (về tính đúng/sai chuyên môn, độ khớp Ma trận – Đặc tả, đáp án, lời giải và chuẩn trình bày):

YÊU CẦU RÀ SOÁT & ĐIỀU CHỈNH:
1. **Kiểm tra tính đúng/sai chuyên môn (${batchSubjNames}) & độ khớp Ma trận – Đặc tả**: Tự giải/kiểm chứng cẩn thận từng câu. Kiểm tra đề bài có đủ dữ kiện và chặt chẽ chưa, đáp án "answer" (NLC / TLN) có đúng không, từng mệnh đề "tfItems[i].correct" có khớp kiến thức/giải thích không, hướng dẫn chấm "rubric" (bội số 0,25đ) có hợp lí không. Nếu có \`matrixSpec\` mà câu bị lệch bài học / sai mức độ / lệch YCCĐ thì PHẢI điều chỉnh hoặc viết câu mới trong \`fixed\` khớp hoàn toàn với \`matrixSpec\` và nêu rõ lý do trong \`issues\`. Nếu sai đáp án hoặc lời giải mâu thuẫn thì PHẢI sửa chuẩn xác cả đáp án lẫn lời giải sạch sẽ, ngắn gọn.
${mathFormulaGuide}
4. Nếu câu hỏi đã hoàn toàn chính xác, khớp Ma trận – Đặc tả và trình bày chuẩn SGK thì ghi \`"status": "ok", "severity": "none", "issues": [], "fixed": null\`. Chỉ điền \`fixed\` khi cần sửa.

Danh sách câu hỏi cần rà soát:
${JSON.stringify(payload)}

Trả về DUY NHẤT mảng JSON (cùng số phần tử, đúng thứ tự):
[
  {
    "id": "...",
    "status": "ok|needs_fix",
    "severity": "none|minor|major",
    "issues": ["Mô tả ngắn gọn từng vấn đề đã phát hiện & cách sửa"],
    "fixed": {
      "content": "...",
      "options": ["...", "...", "...", "..."],
      "answer": "...",
      "tfItems": [{"text": "...", "correct": true, "level": "biet|hieu|vd"}],
      "rubric": [{"step": "...", "point": 0.25}],
      "solution": "...",
      "variationSpec": null,
      "graphSpec": null,
      "solidSpec": null
    }
  }
]`;

      const arr = await callGemini(prompt, true);
      const byId = new Map(slice.map(q => [q.id, q]));
      const batchOut = [];
      if (Array.isArray(arr)) {
        arr.forEach(item => {
          if (!item || !item.id || !byId.has(item.id)) return;
          const origQ = byId.get(item.id);
          const origSubj = (origQ.subject && ExamApp.Presets.isValidSubject(origQ.subject)) ? origQ.subject : 'math';
          const issues = Array.isArray(item.issues) ? item.issues.filter(Boolean).map(String) : [];
          let fixed = item.fixed && typeof item.fixed === 'object' ? Object.assign({}, item.fixed) : null;
          if (fixed) {
            if (fixed.content !== undefined) fixed.content = normalizeFieldWithSgk(fixed.content, origSubj);
            if (fixed.solution !== undefined) fixed.solution = normalizeFieldWithSgk(fixed.solution, origSubj);
            if (origQ.type === 'mcq') {
              if (Array.isArray(fixed.options)) {
                fixed.options = fixed.options.map(o => normalizeFieldWithSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, ''), origSubj));
              }
              if (fixed.answer) fixed.answer = String(fixed.answer).trim().toUpperCase().slice(0, 1);
            } else if (origQ.type === 'tf') {
              if (Array.isArray(fixed.tfItems)) {
                fixed.tfItems = fixed.tfItems.map((it, idx) => ({
                  text: normalizeFieldWithSgk(String(it.text || '').replace(/^\s*[a-d][\.\)\:]\s+/i, ''), origSubj),
                  correct: Boolean(it.correct),
                  level: ['biet', 'hieu', 'vd'].includes(it.level) ? it.level : ((origQ.tfItems && origQ.tfItems[idx] && origQ.tfItems[idx].level) || 'hieu')
                }));
              }
            } else if (origQ.type === 'short') {
              if (fixed.answer !== undefined) fixed.answer = normalizeFieldWithSgk(String(fixed.answer), origSubj);
            } else if (origQ.type === 'essay') {
              if (Array.isArray(fixed.rubric)) {
                fixed.rubric = fixed.rubric.map(r => ({
                  step: normalizeFieldWithSgk(r.step || '', origSubj),
                  point: Number(r.point) || 0.25
                }));
              }
            }

            if (fixed.variationSpec && Array.isArray(fixed.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
              try {
                const svg = ExamApp.GraphBuilder.buildVariationTableSvg(fixed.variationSpec);
                if (svg) fixed.svg = svg;
              } catch (e) {}
            } else if (fixed.graphSpec && fixed.graphSpec.expr && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildFunctionGraphSvg) {
              try {
                const svg = ExamApp.GraphBuilder.buildFunctionGraphSvg(fixed.graphSpec);
                if (svg) fixed.svg = svg;
              } catch (e) {}
            } else if (fixed.solidSpec && fixed.solidSpec.shape && ExamApp.SolidBuilder && ExamApp.SolidBuilder.buildSolidGeometrySvg) {
              try {
                const svg = ExamApp.SolidBuilder.buildSolidGeometrySvg(fixed.solidSpec);
                if (svg) fixed.svg = svg;
              } catch (e) {}
            }
            delete fixed.variationSpec;
            delete fixed.graphSpec;
            delete fixed.solidSpec;
          }

          const hasChange = Boolean(fixed);
          const resItem = {
            id: item.id,
            status: hasChange ? 'needs_fix' : (item.status === 'needs_fix' ? 'needs_fix' : 'ok'),
            severity: hasChange ? (item.severity === 'major' ? 'major' : 'minor') : 'none',
            issues,
            fixed
          };
          out.push(resItem);
          batchOut.push(resItem);
        });
      }

      const pgInfo = { done: Math.min(list.length, start + slice.length), total: list.length, batchIdx, totalBatches };
      if (typeof o.onBatchResult === 'function') {
        o.onBatchResult(batchOut, pgInfo);
      }
      if (typeof onProgress === 'function') {
        onProgress(pgInfo);
      }
    }
    return out;
  }

  async function suggestMatrixFromWebWithAI(profile) {
    const m = (profile && profile.meta) || {};
    const rows = (profile && profile.matrixRows) || [];
    if (rows.length === 0) {
      throw new Error('Ma trận chưa có bài học nào được chọn. Thầy vui lòng chọn bài học trước.');
    }
    const mt = ExamApp.Store.getMetaTargets(profile);
    const w = m.weights || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const target = m.targetLevels || { biet: 40, hieu: 30, vd: 30 };
    const subjLabel = `${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)})`;
    const semLabelMap = { gk1: 'Giữa học kì I', hk1: 'Cuối học kì I', gk2: 'Giữa học kì II', hk2: 'Cuối học kì II', all: 'Cả năm / Tổng hợp' };
    const semText = semLabelMap[m.semester] || m.examType || 'Học kì';

    const unitLines = rows.map((r, i) => `${i + 1}. unitId="${r.unitId}" | Chương: "${r.chapterName}" | Bài: "${r.unitName}"`).join('\n');

    const groupLabel = m.group || ExamApp.Presets.getSubjectGroup(m.subject) || 'Tổ chuyên môn';
    const prompt = `Bạn là Tổ trưởng chuyên môn (${groupLabel} – Trường PTDTNT tỉnh Tây Ninh).
TRƯỚC KHI gợi ý ma trận, hãy dùng tìm kiếm web tham khảo các ĐỀ KIỂM TRA và MA TRẬN ĐỀ KIỂM TRA THẬT trên Internet của các trường THPT/THCS và Sở GD&ĐT Việt Nam theo Chương trình GDPT 2018 (SGK Kết nối tri thức với cuộc sống & Công văn 7991/BGDĐT-GDTrH) cho kì kiểm tra sau:
- Môn: ${subjLabel} – Lớp ${m.grade}
- Kì kiểm tra: ${m.examType || semText} (${semText}), Thời gian làm bài: ${m.duration || 90} phút
- Cấu trúc đề đã thiết lập ở Tab 1:
  + Nhiều lựa chọn (NLC): ${mt.mcqCount} câu (${w.mcq}đ/câu)
  + Đúng – Sai: ${mt.tfCount} câu (= ${mt.tfCount * 4} ý, ${w.tf}đ/ý)
  + Trả lời ngắn (TLN): ${mt.shortCount} câu (${w.short}đ/câu)
  + Tự luận: ${mt.essayCount} câu (${w.essayDefault}đ/câu mặc định)
- Tỉ lệ nhận thức mục tiêu: ${target.biet}% Biết – ${target.hieu}% Hiểu – ${target.vd}% Vận dụng (tổng 10,0 điểm)

Danh sách ${rows.length} nội dung/bài học đã chọn BẮT BUỘC phải có mặt trong Ma trận:
${unitLines}

QUY TẮC BẮT BUỘC KHI GỢI Ý:
1. RẢI ĐỀU toàn bộ ${mt.mcqCount + mt.tfCount + mt.shortCount + mt.essayCount} câu hỏi ra TẤT CẢ ${rows.length} bài học đã chọn trên — tuyệt đối KHÔNG bỏ trống bài nào bằng 0 câu nếu tổng số câu hỏi ≥ số bài học; đồng thời có thể tăng nhẹ trọng số (từ 0.7 đến 1.5 lần) ở các bài trọng tâm thường ra thi trong đề của các trường.
2. Tổng số câu từng dạng thức trong mảng "rows" phải KHỚP ĐÚNG cấu trúc Tab 1 (${mt.mcqCount} NLC, ${mt.tfCount * 4} ý Đ/S chia thành các cụm 4 ý trên bài học, ${mt.shortCount} TLN, ${mt.essayCount} Tự luận) và đạt tỉ lệ ${target.biet}%–${target.hieu}%–${target.vd}% trên thang 10,0đ.

Hãy trả về DUY NHẤT một đối tượng JSON hợp lệ (không thêm văn bản ngoài JSON):
{
  "webSummary": "Tóm tắt 3–4 câu về xu hướng ra đề thực tế trên Internet của các trường cho môn/lớp/kì thi này và lí do phân bổ.",
  "referenceNotes": [
    "Điểm tham khảo 1 (ví dụ: Đề các trường THPT thường tập trung câu Tự luận/VDT vào ...)",
    "Điểm tham khảo 2 (ví dụ: Bài ... thường kiểm tra ở mức Biết/Hiểu ...)"
  ],
  "unitWeights": [
    {"unitId": "...", "weight": 1.1, "reason": "Bài trọng tâm trong các đề trường tham khảo"}
  ],
  "rows": [
    {
      "unitId": "...",
      "mcq": {"biet": 0, "hieu": 0, "vdt": 0, "vdc": 0},
      "tf": {"biet": 0, "hieu": 0, "vdt": 0, "vdc": 0},
      "short": {"biet": 0, "hieu": 0, "vdt": 0, "vdc": 0},
      "essay": {"biet": 0, "hieu": 0, "vdt": 0, "vdc": 0}
    }
  ]
}`;

    const res = await callGemini(prompt, true, { useGoogleSearch: true, includeGrounding: true });
    if (res && res.data !== undefined) {
      return { suggestion: res.data || {}, grounding: res.grounding || { usedSearch: false, queries: [], sources: [] } };
    }
    return { suggestion: res || {}, grounding: { usedSearch: false, queries: [], sources: [] } };
  }

  // AI đề xuất câu hỏi mới hoàn toàn không trùng nội dung để thay thế các câu bị trùng (dùng cho cả Đề gốc & Ngân hàng)
  async function suggestReplacementQuestionsForDuplicates(ctx, dupSlots, avoidQuestions) {
    const slots = Array.isArray(dupSlots) ? dupSlots.filter(Boolean).slice(0, 10) : [];
    if (slots.length === 0) return [];
    const c = ctx || {};
    const subject = c.subject || (slots[0] && slots[0].subject) || 'math';
    const grade = Number(c.grade || (slots[0] && slots[0].grade) || 12);
    const subjLabel = `${ExamApp.Presets.getSubjectName(subject)} (${ExamApp.Presets.getSubjectBookName(subject)})`;
    const defComp = ExamApp.Presets.getDefaultCompCode(subject);
    const essayPt = Number(c.essayDefaultPoint) || 1;
    const levelDesc = { biet: 'Nhận biết (Biết)', hieu: 'Thông hiểu (Hiểu)', vd: 'Vận dụng' };
    const typeDesc = {
      mcq: 'Trắc nghiệm nhiều lựa chọn (4 phương án A, B, C, D)',
      tf: 'Trắc nghiệm Đúng – Sai (1 ngữ cảnh chung và đúng 4 ý a, b, c, d)',
      short: 'Trắc nghiệm trả lời ngắn (đáp số ngắn gọn)',
      essay: `Tự luận (kèm hướng dẫn chấm chi tiết từng bước bội số 0,25đ tổng ${essayPt}đ)`
    };

    // Danh sách đơn vị kiến thức hợp lệ trong chương trình để AI chọn đúng unitId/chapterId nếu cần điều chỉnh
    const chapters = (ExamApp.Store && typeof ExamApp.Store.getCurriculumBySubjectGrade === 'function')
      ? ExamApp.Store.getCurriculumBySubjectGrade(subject, grade)
      : [];
    const curriculumLines = [];
    chapters.forEach(ch => {
      (ch.units || []).forEach(u => {
        curriculumLines.push(`- chapterId="${ch.id}" | unitId="${u.id}" | ${ch.name} → ${u.name}`);
      });
    });

    const avoidList = Array.isArray(avoidQuestions) ? avoidQuestions : [];
    const avoidSummary = avoidList.slice(0, 35).map((aq, idx) => {
      const txt = String((aq && aq.content) || '').replace(/\s+/g, ' ').trim().slice(0, 150);
      return `${idx + 1}. [${(aq && aq.type) || 'mcq'}] ${txt}`;
    }).join('\n');

    const strictSpec = Boolean(c.strictMatrixSpec);
    const slotLines = slots.map((s, idx) => {
      const tfInfo = Array.isArray(s.tfLevels) && s.tfLevels.length === 4
        ? ` | Mức độ 4 ý (a,b,c,d): [${s.tfLevels.join(', ')}]`
        : '';
      const dupOf = s.duplicateOfLabel ? ` | Lý do cần thay: ${s.reason || ('Đang trùng với ' + s.duplicateOfLabel)}` : (s.reason ? ` | Lý do cần thay: ${s.reason}` : '');
      const yccdTxt = s.yccd ? ` | YCCĐ Đặc tả: "${String(s.yccd).replace(/\s+/g, ' ').trim().slice(0, 220)}"` : '';
      const oldTxt = String(s.originalContent || '').replace(/\s+/g, ' ').trim().slice(0, 180);
      return `${idx + 1}. slotKey="${s.slotKey || ('slot_' + idx)}" | Vị trí: ${s.slotLabel || ('Câu ' + (idx + 1))} | Dạng: ${typeDesc[s.type] || s.type} | type="${s.type}" | chapterId="${s.chapterId || ''}" | unitId="${s.unitId || ''}" (${s.unitName || 'Cùng chủ đề'}) | level="${s.level || 'hieu'}" (${levelDesc[s.level] || 'Thông hiểu'}) | competency="${s.competency || defComp}"${tfInfo}${yccdTxt}${dupOf}\n   Nội dung câu cũ cần thay: "${oldTxt}"`;
    }).join('\n');

    const matrixRule = strictSpec
      ? `2. **BẮT BUỘC KHỚP CHẶT 100% MA TRẬN – BẢNG ĐẶC TẢ**: PHẢI giữ nguyên chính xác "type", "chapterId", "unitId", "level", "competency" (và đúng mức độ 4 ý Đ/S nếu có) của vị trí gốc; nội dung câu hỏi phải kiểm tra đúng Bài học (\`unitName\`) và Yêu cầu cần đạt (\`YCCĐ Đặc tả\`) đã nêu. KHÔNG tự ý đổi sang bài học hoặc mức độ khác.`
      : `2. Giữ đúng dạng câu hỏi ("type": mcq|tf|short|essay). Ưu tiên giữ đúng "unitId", "chapterId", "level", "competency" và YCCĐ của vị trí gốc; chỉ đổi sang "unitId"/"chapterId" khác trong khung CT 2018 bên dưới nếu cần đa dạng hóa bài học (khi đó ghi rõ lý do trong "matrixNote").`;

    const prompt = `Bạn là tổ trưởng chuyên môn giỏi môn ${subjLabel} lớp ${grade}, đang soạn & thẩm định đề kiểm tra theo Công văn 7991/BGDĐT-GDTrH cho Trường PTDTNT tỉnh Tây Ninh.
Trong đề/ngân hàng vừa phát hiện các câu hỏi cần thay thế (do TRÙNG nội dung hoặc LỆCH MA TRẬN – ĐẶC TẢ). Hãy sáng tạo câu hỏi MỚI HOÀN TOÀN, chuẩn xác chuyên môn để thay thế cho từng vị trí bên dưới:

YÊU CẦU BẮT BUỘC:
1. Mỗi câu thay thế PHẢI khác hẳn ý tưởng, biểu thức, số liệu, ngữ cảnh so với "Nội dung câu cũ cần thay" và KHÔNG trùng với bất kỳ câu nào trong danh sách "CÁC CÂU ĐÃ CÓ" bên dưới.
${matrixRule}
3. Với môn Toán: mọi công thức, kí hiệu toán học PHẢI bọc chuẩn trong cặp $...$ (trong chuỗi JSON dùng hai dấu gạch chéo ngược \`\\\\\`, không dùng \\(...\\) hay \\[...\\]). Nếu có bảng số liệu thì dùng bảng Markdown chuẩn.
4. KHÔNG lặp tiền tố "A.", "B.", "C.", "D." trong "options"; KHÔNG lặp "a)", "b)", "c)", "d)" trong "tfItems[i].text".
5. Mọi câu BẮT BUỘC có "solution" (lời giải chi tiết, chính xác) và đáp án kiểm chứng kỹ. Câu Đúng-Sai bắt buộc đủ 4 ý có "text", "correct" (true/false), "level" (biet|hieu|vd). Câu Tự luận bắt buộc có "rubric" tổng điểm đúng bằng ${essayPt}.

KHUNG ĐƠN VỊ KIẾN THỨC HỢP LỆ (CT GDPT 2018):
${curriculumLines.slice(0, 40).join('\n') || '(Giữ nguyên unitId/chapterId của vị trí gốc)'}

CÁC CÂU ĐÃ CÓ (TUYỆT ĐỐI KHÔNG ĐƯỢC TRÙNG):
${avoidSummary || '(Không có)'}

DANH SÁCH VỊ TRÍ CẦN ĐỀ XUẤT CÂU THAY THẾ (${slots.length} câu):
${slotLines}

Trả về JSON là một mảng gồm đúng ${slots.length} phần tử theo đúng thứ tự:
[
  {
    "slotKey": "đúng slotKey đầu vào",
    "type": "mcq|tf|short|essay",
    "subject": "${subject}",
    "grade": ${grade},
    "chapterId": "...",
    "unitId": "...",
    "level": "biet|hieu|vd",
    "competency": "${defComp}",
    "matrixNote": "Ghi chú ngắn gọn xác nhận khớp Ma trận – Đặc tả",
    "content": "Nội dung câu hỏi mới hoàn toàn",
    "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
    "answer": "A (hoặc đáp số ngắn cho short)",
    "tfItems": [
      {"text": "Ý a", "correct": true, "level": "biet"},
      {"text": "Ý b", "correct": false, "level": "hieu"},
      {"text": "Ý c", "correct": true, "level": "hieu"},
      {"text": "Ý d", "correct": false, "level": "vd"}
    ],
    "rubric": [{"step": "Bước giải", "point": 0.25}],
    "solution": "Lời giải chi tiết",
    "graphSpec": null,
    "variationSpec": null,
    "solidSpec": null
  }
]`;

    const arr = await callGemini(prompt, true, { maxOutputTokens: 32768 });
    if (!Array.isArray(arr)) return [];

    return arr.map((gq, idx) => {
      const slot = slots.find(s => gq && gq.slotKey && s.slotKey === gq.slotKey) || slots[idx] || {};
      const q = Object.assign({}, gq);
      q.slotKey = slot.slotKey || q.slotKey || `slot_${idx}`;
      q.subject = subject;
      q.grade = grade;
      q.type = strictSpec ? (slot.type || q.type || 'mcq') : (['mcq', 'tf', 'short', 'essay'].includes(q.type) ? q.type : (slot.type || 'mcq'));
      q.chapterId = strictSpec ? (slot.chapterId || q.chapterId || '') : (q.chapterId || slot.chapterId || '');
      q.unitId = strictSpec ? (slot.unitId || q.unitId || '') : (q.unitId || slot.unitId || '');
      q.level = strictSpec
        ? (['biet', 'hieu', 'vd'].includes(slot.level) ? slot.level : (q.level || 'hieu'))
        : (['biet', 'hieu', 'vd'].includes(q.level) ? q.level : (slot.level || 'hieu'));
      q.competency = strictSpec ? (slot.competency || q.competency || defComp) : (q.competency || slot.competency || defComp);
      q.content = normalizeAiLatex(q.content || '');
      if (q.type === 'mcq') {
        q.options = Array.isArray(q.options) && q.options.length === 4
          ? q.options.map(o => normalizeAiLatex(String(o || '').replace(/^[A-D][\.\)\:]\s*/i, '').trim()))
          : ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'];
        const ans = String(q.answer || 'A').trim().toUpperCase();
        q.answer = /^[A-D]$/.test(ans) ? ans : 'A';
        delete q.tfItems;
        delete q.rubric;
      } else if (q.type === 'tf') {
        const defLvs = (Array.isArray(slot.tfLevels) && slot.tfLevels.length === 4) ? slot.tfLevels : ['biet', 'hieu', 'hieu', 'vd'];
        const rawTf = Array.isArray(q.tfItems) ? q.tfItems : [];
        q.tfItems = [0, 1, 2, 3].map(i => {
          const it = rawTf[i] || {};
          return {
            text: normalizeAiLatex(String(it.text || `Ý ${String.fromCharCode(97 + i)}`).replace(/^[a-d][\.\)\:]\s*/i, '').trim()),
            correct: Boolean(it.correct),
            level: ['biet', 'hieu', 'vd'].includes(it.level) ? it.level : defLvs[i]
          };
        });
        delete q.options;
        delete q.answer;
        delete q.rubric;
      } else if (q.type === 'short') {
        q.answer = normalizeAiLatex(String(q.answer !== undefined ? q.answer : '')).trim();
        delete q.options;
        delete q.tfItems;
        delete q.rubric;
      } else {
        q.rubric = Array.isArray(q.rubric) && q.rubric.length > 0
          ? q.rubric.slice(0, 10).map(r => ({
              step: normalizeAiLatex(String((r && r.step) || '')).trim(),
              point: Number(r && r.point) >= 0 ? Number(r.point) : 0.25
            })).filter(r => r.step)
          : [{ step: 'Trình bày lời giải đúng và kết luận chính xác', point: essayPt }];
        delete q.options;
        delete q.tfItems;
        delete q.answer;
      }
      q.solution = normalizeAiLatex(q.solution || '');

      if (q.variationSpec && Array.isArray(q.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
        try {
          const bbtSvg = ExamApp.GraphBuilder.buildVariationTableSvg(q.variationSpec);
          if (bbtSvg) q.svg = bbtSvg;
        } catch (e) {}
      }
      if (!q.svg && q.graphSpec && q.graphSpec.expr && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildFunctionGraphSvg) {
        try {
          q.svg = ExamApp.GraphBuilder.buildFunctionGraphSvg(q.graphSpec);
        } catch (e) {}
      }
      if (!q.svg && q.solidSpec && q.solidSpec.shape && ExamApp.SolidBuilder && ExamApp.SolidBuilder.buildSolidGeometrySvg) {
        try {
          q.svg = ExamApp.SolidBuilder.buildSolidGeometrySvg(q.solidSpec);
        } catch (e) {}
      }
      delete q.variationSpec;
      delete q.graphSpec;
      delete q.solidSpec;
      return q;
    });
  }

  async function verifySingleQuestionWithAI(question) {
    if (!question || typeof question !== 'object') {
      throw new Error('Không có dữ liệu câu hỏi để kiểm tra.');
    }
    const subjId = (question.subject && ExamApp.Presets.isValidSubject(question.subject)) ? question.subject : 'math';
    const subjLabel = ExamApp.Presets.getSubjectName(subjId);
    const grade = Number(question.grade) || 12;
    const detectErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
      ? ExamApp.MathRenderer.detectQuestionLatexErrors
      : () => [];
    const localLatexErrs = detectErrs(question);

    const payload = {
      subject: subjLabel,
      grade,
      type: question.type || 'mcq',
      level: question.level || 'hieu',
      competency: question.competency || '',
      content: question.content || '',
      options: question.type === 'mcq' ? (question.options || []) : undefined,
      answer: (question.type === 'mcq' || question.type === 'short') ? (question.answer || '') : undefined,
      tfItems: question.type === 'tf' ? (question.tfItems || []) : undefined,
      rubric: question.type === 'essay' ? (question.rubric || []) : undefined,
      solution: question.solution || '',
      detectedLatexErrors: localLatexErrs.length > 0 ? localLatexErrs.map(e => `${e.field}: ${e.message} (${e.expr})`) : []
    };

    const prompt = `Bạn là Tổ trưởng chuyên môn môn ${subjLabel} lớp ${grade} (Chương trình GDPT 2018 – SGK Kết nối tri thức với cuộc sống, CV 7991).
Hãy KIỂM ĐỊNH ĐỘC LẬP TOÀN DIỆN câu hỏi dưới đây bằng cách TỰ GIẢI LẠI TỪ ĐẦU (tuyệt đối không tin mặc định vào đáp án hay lời giải sẵn có):

4 HẠNG MỤC BẮT BUỘC PHẢI KIỂM TRA:
1. "stem" (Đề bài): Giả thiết có đầy đủ, chặt chẽ, rõ ràng, không mâu thuẫn, đúng chương trình lớp ${grade} không?
2. "answer" (Đáp án):
   - Nếu "mcq": tự tính lại và đối chiếu đáp án A/B/C/D; kiểm tra xem có đúng 1 phương án đúng duy nhất và 3 phương án nhiễu đều sai không.
   - Nếu "tf": tự giải và kiểm định ĐỘC LẬP từng mệnh đề a), b), c), d) xem Đúng/Sai đã chính xác chưa.
   - Nếu "short": tự tính kết quả cuối cùng, kiểm tra quy tắc làm tròn và định dạng đáp số.
   - Nếu "essay": kiểm tra tính hợp lí và phân bổ điểm (bội số 0,25đ) của biểu điểm hướng dẫn chấm.
3. "solution" (Lời giải chi tiết): Kiểm tra từng phép tính, dấu, cận tích phân, đạo hàm, tọa độ, kết luận trong lời giải; nếu lời giải thiếu hoặc có bước tính sai, viết lại lời giải chuẩn mực, rõ ràng (mỗi ý a, b, c, d trên một dòng riêng cho câu Đúng–Sai).
4. "formula" (Công thức LaTeX / KaTeX chuẩn SGK): Kiểm tra và sửa mọi lỗi hiển thị LaTeX (như \`\\bvec\`, \`\\tg\`, \`\\hoac\`, thiếu \`$\`, thiếu \`\\\`, tọa độ dùng dấu \`;\` như \`(1; -2; 3)\`).

Dữ liệu câu hỏi cần kiểm định:
${JSON.stringify(payload)}

Trả về DUY NHẤT 1 đối tượng JSON (không kèm văn bản thừa ngoài JSON):
{
  "status": "ok | warning | error",
  "summary": "1–2 câu tóm tắt kết luận kiểm định rõ ràng",
  "checks": {
    "stem": { "ok": true, "note": "Nhận xét ngắn gọn về đề bài" },
    "answer": { "ok": true, "note": "Kết quả tự giải lại & đối chiếu đáp án" },
    "solution": { "ok": true, "note": "Nhận xét độ chính xác từng bước lời giải" },
    "formula": { "ok": true, "note": "Nhận xét hiển thị công thức LaTeX/SGK" }
  },
  "issues": ["Liệt kê cụ thể từng sai sót nếu có (mảng rỗng nếu hoàn toàn chính xác)"],
  "fixed": {
    "content": "Nội dung đề bài đã chuẩn hóa/sửa (giữ nguyên nếu đã chuẩn)",
    "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
    "answer": "Đáp án đúng (A/B/C/D cho mcq hoặc đáp số cho short)",
    "tfItems": [{"text": "...", "correct": true, "level": "biet|hieu|vd"}],
    "rubric": [{"step": "...", "point": 0.5}],
    "solution": "Lời giải chi tiết chuẩn xác, công thức LaTeX $...$ đầy đủ"
  }
}`;

    const res = await callGemini(prompt, true, { maxOutputTokens: 16384 });
    if (!res || typeof res !== 'object') {
      throw new Error('AI không trả về kết quả kiểm định hợp lệ.');
    }

    const checks = res.checks && typeof res.checks === 'object' ? res.checks : {};
    const normCheck = (c, fallback) => ({
      ok: c && typeof c.ok === 'boolean' ? c.ok : true,
      note: String((c && c.note) || fallback || '').trim()
    });
    const cleanChecks = {
      stem: normCheck(checks.stem, 'Đề bài rõ ràng, đủ giả thiết.'),
      answer: normCheck(checks.answer, 'Đáp án khớp với kết quả tính toán.'),
      solution: normCheck(checks.solution, 'Lời giải chi tiết và chính xác.'),
      formula: normCheck(checks.formula, localLatexErrs.length > 0 ? `Phát hiện ${localLatexErrs.length} lỗi cú pháp KaTeX.` : 'Công thức hiển thị chuẩn SGK.')
    };
    if (localLatexErrs.length > 0) cleanChecks.formula.ok = false;

    const issues = Array.isArray(res.issues) ? res.issues.map(x => String(x || '').trim()).filter(Boolean) : [];
    localLatexErrs.forEach(e => {
      const msg = `Lỗi công thức KaTeX (${e.field}): ${e.message}`;
      if (!issues.some(it => it.includes(e.expr))) issues.push(msg);
    });

    const rawFixed = (res.fixed && typeof res.fixed === 'object') ? res.fixed : {};
    const cleanFixed = {
      content: normalizeFieldWithSgk(rawFixed.content !== undefined ? rawFixed.content : (question.content || ''), subjId),
      solution: normalizeFieldWithSgk(rawFixed.solution !== undefined ? rawFixed.solution : (question.solution || ''), subjId)
    };
    if (question.type === 'mcq') {
      const opts = Array.isArray(rawFixed.options) && rawFixed.options.length === 4 ? rawFixed.options : (question.options || []);
      cleanFixed.options = opts.map(o => normalizeFieldWithSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, ''), subjId));
      cleanFixed.answer = String(rawFixed.answer || question.answer || 'A').trim().toUpperCase().replace(/^([A-D]).*$/, '$1');
    } else if (question.type === 'tf') {
      const rawTf = Array.isArray(rawFixed.tfItems) && rawFixed.tfItems.length === 4 ? rawFixed.tfItems : (question.tfItems || []);
      cleanFixed.tfItems = rawTf.map((it, ii) => ({
        text: normalizeFieldWithSgk(String((it && it.text) || '').replace(/^\s*[a-d][\.\)\:]\s+/i, ''), subjId),
        correct: Boolean(it && it.correct),
        level: (question.tfItems && question.tfItems[ii] && question.tfItems[ii].level) || (it && it.level) || 'hieu'
      }));
    } else if (question.type === 'short') {
      cleanFixed.answer = normalizeFieldWithSgk(String(rawFixed.answer !== undefined ? rawFixed.answer : (question.answer || '')), subjId);
    } else if (question.type === 'essay') {
      const rb = Array.isArray(rawFixed.rubric) && rawFixed.rubric.length > 0 ? rawFixed.rubric : (question.rubric || []);
      cleanFixed.rubric = rb.map(r => ({
        step: normalizeFieldWithSgk((r && r.step) || '', subjId),
        point: Number(r && r.point) || 0.25
      }));
    }

    const allOk = cleanChecks.stem.ok && cleanChecks.answer.ok && cleanChecks.solution.ok && cleanChecks.formula.ok && issues.length === 0;
    const status = ['ok', 'warning', 'error'].includes(res.status)
      ? (allOk ? 'ok' : (res.status === 'ok' ? 'warning' : res.status))
      : (allOk ? 'ok' : (!cleanChecks.answer.ok || !cleanChecks.stem.ok ? 'error' : 'warning'));

    return {
      status,
      summary: String(res.summary || (status === 'ok' ? 'Câu hỏi, đáp án, lời giải và công thức đều chính xác, chuẩn SGK.' : 'Phát hiện một số điểm cần điều chỉnh trong câu hỏi/lời giải.')).trim(),
      checks: cleanChecks,
      issues,
      fixed: cleanFixed
    };
  }

  ExamApp.GeminiAI = {
    DEFAULT_MODEL_BY_PROVIDER,
    PROVIDER_LABEL_MAP,
    sanitizeApiKey,
    inspectApiKey,
    isOpenAiModel,
    isClaudeModel,
    getProviderForModel,
    detectProviderFromKey,
    autoDetectAndSelectModel,
    probeBestModelForKey,
    getActiveModel,
    getSharedApiKey,
    setSharedApiKey,
    clearSharedApiKey,
    getSharedApiStatus,
    hasValidSharedKey,
    renderInlineKeyBarHtml,
    bindInlineKeyBar,
    resolveUnifiedApiConfig,
    testConnection,
    suggestYccdAndCompetency,
    generateQuestionsForGaps,
    suggestReplacementQuestionsForDuplicates,
    generateRubric,
    reviewExamWithAI,
    analyzeImportedExam,
    classifyQuestionLevels,
    classifyQuestionsFull: classifyQuestionLevels,
    generateSimilarExam,
    resolveAuditWarningsWithAI,
    fixFormulasAndAnswersWithAI,
    verifySingleQuestionWithAI,
    quickAuditBankQuestionsOffline,
    auditAndFixBankQuestions,
    suggestMatrixFromWebWithAI
  };
})();
