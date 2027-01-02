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
    // Bộ quét từng ký tự chuẩn JSON: bảo toàn cặp '\\' hợp lệ (tránh biến '\\int' thành '\\\int'),
    // thoát mọi dấu '\' đơn của lệnh LaTeX (\int, \frac, \sqrt, \underline, \left, \right, \text, \begin...)
    // và xử lý ký tự xuống dòng/tab thô bên trong chuỗi JSON + dấu phẩy thừa trước '}' hoặc ']'.
    const s = String(jsonStr || '');
    const len = s.length;
    let out = '';
    let inStr = false;
    let i = 0;

    while (i < len) {
      const ch = s[i];
      if (!inStr) {
        if (ch === '"') {
          inStr = true;
          out += ch;
          i++;
        } else if (ch === ',') {
          // Loại bỏ dấu phẩy thừa trước '}' hoặc ']'
          let j = i + 1;
          while (j < len && (s[j] === ' ' || s[j] === '\t' || s[j] === '\n' || s[j] === '\r')) j++;
          if (j < len && (s[j] === '}' || s[j] === ']')) {
            i++;
          } else {
            out += ch;
            i++;
          }
        } else {
          out += ch;
          i++;
        }
        continue;
      }

      // Đang ở trong chuỗi JSON
      if (ch === '"') {
        inStr = false;
        out += ch;
        i++;
      } else if (ch === '\n') {
        out += '\\n';
        i++;
      } else if (ch === '\r') {
        out += '\\r';
        i++;
      } else if (ch === '\t') {
        out += '\\t';
        i++;
      } else if (ch === '\\') {
        if (i + 1 >= len) {
          out += '\\\\';
          i++;
          continue;
        }
        const nxt = s[i + 1];
        if (nxt === '\\' || nxt === '"' || nxt === '/') {
          out += '\\' + nxt;
          i += 2;
        } else if (nxt === 'u') {
          const hex = s.slice(i + 2, i + 6);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            out += '\\u' + hex;
            i += 6;
          } else {
            // Ví dụ: \underline, \underbrace, \uparrow
            out += '\\\\u';
            i += 2;
          }
        } else if (nxt === 'f' || nxt === 'b' || nxt === 't' || nxt === 'r' || nxt === 'n') {
          const rest = s.slice(i + 1);
          const isLatexCmd = (nxt === 'f' && /^f[a-zA-Z]/.test(rest))
            || (nxt === 'b' && /^b[a-zA-Z]/.test(rest))
            || (nxt === 't' && /^t(?:extbf|extit|extrm|ext|imes|heta|riangle|abular|oprule|ilde|an|au|op|iny|frac|o\b)/.test(rest))
            || (nxt === 'r' && /^r(?:ightarrow|ight|angle|ceil|floor|ho|ule|ef)/.test(rest))
            || (nxt === 'n' && /^n(?:eq\b|e\b|abla\b|otin\b|u\b|atural\b|ot\b|ewline\b|oindent\b|Leftarrow|Rightarrow|Leftrightarrow)/.test(rest));
          out += isLatexCmd ? ('\\\\' + nxt) : ('\\' + nxt);
          i += 2;
        } else {
          // Mọi escape không hợp lệ trong JSON (VD: \int, \sqrt, \pi, \sin, \cos, \left, \cdot, \{, \}, \,...)
          out += '\\\\' + nxt;
          i += 2;
        }
      } else {
        out += ch;
        i++;
      }
    }
    return out;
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

  function renderInlineKeyBarHtml() {
    // Ẩn thanh nhập API Key ở tất cả modal/tab ngoài — chỉ cấu hình duy nhất tại Tab Tài khoản & Cài đặt
    return '';
  }

  function bindInlineKeyBar() {
    // Không cần gắn sự kiện khi thanh nhập API Key inline đã được ẩn
    return;
  }

  function _unusedLegacyBindInlineKeyBar(rootEl, barId) {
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

    const reqTemp = (typeof o.temperature === 'number' && !Number.isNaN(o.temperature))
      ? Math.max(0, Math.min(1, o.temperature))
      : 0.3;

    const rawPartsCheck = Array.isArray(promptOrParts) ? promptOrParts : [];
    const hasInlineMedia = rawPartsCheck.some(p => p && p.inlineData);
    const reqTimeoutMs = Number(o.timeoutMs) || (hasInlineMedia ? 75000 : 45000);

    const fetchWithTimeout = async (url, init) => {
      if (typeof AbortController !== 'function') return fetch(url, init);
      const ctrl = new AbortController();
      const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, reqTimeoutMs);
      try {
        return await fetch(url, Object.assign({}, init, { signal: ctrl.signal }));
      } catch (err) {
        if (err && (err.name === 'AbortError' || /abort/i.test(String(err.message || '')))) {
          throw new Error(`Hết thời gian chờ phản hồi AI (${Math.round(reqTimeoutMs / 1000)}s) — mạng yếu hoặc máy chủ đang bận.`);
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    };

    const sendClaude = async (mdl, claudeKey) => {
      const rawParts = Array.isArray(promptOrParts) ? promptOrParts : [{ text: String(promptOrParts || '') }];
      const hasInlinePdf = rawParts.some(p => p.inlineData);
      const textPrompt = rawParts.filter(p => p.text).map(p => p.text).join('\n\n');
      if (hasInlinePdf && textPrompt.length < 300) {
        throw new Error('Mô hình Claude trong trình duyệt cần tệp Word/PDF có lớp văn bản trích xuất được. Với PDF scan dạng ảnh, hệ thống khuyến nghị dùng API Key Google Gemini.');
      }
      return fetchWithTimeout('https://api.anthropic.com/v1/messages', {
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
          temperature: reqTemp,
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
      if (!/^o[134]-/i.test(mdl) && !/^gpt-5/i.test(mdl)) body.temperature = reqTemp;
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      };
      if (pv === 'openrouter') {
        headers['X-Title'] = 'PTDTNT Tay Ninh - Toan Tin';
      }
      return fetchWithTimeout(endpoint, {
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
        const genCfg = { temperature: reqTemp };
        if (o.maxOutputTokens) genCfg.maxOutputTokens = Number(o.maxOutputTokens);
        const body = { contents: [{ role: 'user', parts }], generationConfig: genCfg };
        if (useSearch) body.tools = [{ google_search: {} }];
        else if (expectJson) body.generationConfig.responseMimeType = 'application/json';
        return fetchWithTimeout(url, {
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

  // =========================================================================
  // HỆ THỐNG NEO TRI THỨC BỘ SGK THỐNG NHẤT (KẾT NỐI TRI THỨC VỚI CUỘC SỐNG)
  // VÀ KIỂM ĐỊNH KÉP 2 VÒNG CHO TẤT CẢ 14 MÔN HỌC GDPT 2018 (LỚP 6–12)
  // =========================================================================
  const SGK_SUBJECT_STANDARDS = {
    math: [
      'Bám sát tuyệt đối bộ SGK Toán – Kết nối tri thức với cuộc sống (KNTT, NXB Giáo dục Việt Nam, CT GDPT 2018).',
      'TUYỆT ĐỐI KHÔNG dùng nội dung đã lược bỏ khỏi CT GDPT 2018 (như số phức ở lớp 12, tích phân từng phần/đổi biến phức tạp không có trong SGK KNTT, phương trình/hệ phương trình đánh đố ngoài YCCĐ).',
      'Dùng chuẩn kí hiệu SGK Toán Việt Nam: tọa độ điểm/vectơ/khoảng/đoạn dùng dấu chấm phẩy ";" (VD: $A(1; -2; 3)$, $(-\\infty; 2)$), số thập phân dùng dấu phẩy trong văn bản tiếng Việt, vectơ $\\overrightarrow{AB}$, tổ hợp $C_n^k$, mẫu số liệu ghép nhóm theo định nghĩa SGK KNTT.'
    ],
    it: [
      'Bám sát tuyệt đối bộ SGK Tin học – Kết nối tri thức với cuộc sống (KNTT, CT GDPT 2018).',
      'Dùng đúng ngôn ngữ & phạm vi kiến thức từng lớp: THCS (Scratch/Bảng tính/Mạng/Đạo đức số), Lớp 10 (Python 3 cơ bản, dữ liệu, mạng & an toàn số), Lớp 11 (CSDL quan hệ & SQL chuẩn / Khoa học máy tính KNTT), Lớp 12 (Mạng máy tính, HTML5/CSS, Trí tuệ nhân tạo & hướng nghiệp).',
      'Mọi đoạn mã nguồn (Python/SQL/HTML/CSS) phải chạy đúng cú pháp thực tế, không sai thụt lề hoặc lỗi logic.'
    ],
    lit: [
      'Bám sát tuyệt đối bộ SGK Ngữ văn – Kết nối tri thức với cuộc sống (KNTT) và Công văn 3175/BGDĐT-GDTrH.',
      'Đúng hệ thống Tri thức Ngữ văn (thể loại, biện pháp tu từ, ngôi kể, điểm nhìn, phương thức biểu đạt, thao tác lập luận) của đúng khối lớp trong SGK KNTT.',
      'Khi tạo ngữ liệu Đọc hiểu mới cho đề kiểm tra định kì: ưu tiên ngữ liệu chất lượng ngoài SGK cùng thể loại với bài học (theo CV 3175), trích dẫn chính xác tác giả/tác phẩm, tuyệt đối không bịa đặt lời thơ/đoạn văn gắn cho tác giả có thật.'
    ],
    eng: [
      'Bám sát tuyệt đối bộ SGK Tiếng Anh – Global Success (Kết nối tri thức với cuộc sống, NXB Giáo dục Việt Nam).',
      'Từ vựng, chủ điểm Unit, ngữ âm và cấu trúc ngữ pháp phải nằm đúng trong chương trình Global Success của khối lớp tương ứng.',
      'Ngữ pháp, chính tả, collocations và đáp án tiếng Anh phải chuẩn xác 100%, mỗi câu trắc nghiệm chỉ có DUY NHẤT 1 đáp án đúng (không gây mơ hồ ngữ nghĩa giữa 2 lựa chọn).'
    ],
    khtn: [
      'Bám sát tuyệt đối bộ SGK Khoa học tự nhiên – Kết nối tri thức với cuộc sống (KNTT, Lớp 6–9, CT GDPT 2018).',
      'Phân môn Hóa học trong KHTN BẮT BUỘC dùng danh pháp tiếng Anh chuẩn IUPAC theo CT GDPT 2018 (VD: oxygen, hydrogen, iron, copper, sodium, hydrochloric acid, sulfuric acid, sodium hydroxide, alkane, alkene, ethanoic acid...); KHÔNG dùng tên cũ CT 2006 (oxi, sắt, natri hiđroxit, axit clohiđric, ancol...).',
      'Phân môn Vật lí dùng chuẩn đơn vị hệ SI; phân môn Sinh học dùng thuật ngữ mới CT 2018 (DNA, RNA, gene, allele).'
    ],
    phy: [
      'Bám sát tuyệt đối bộ SGK Vật lí – Kết nối tri thức với cuộc sống (KNTT, Lớp 10–12, CT GDPT 2018).',
      'Đúng phân phối chương trình lớp mới: Lớp 10 (Động học, Động lực học, Công–Năng lượng–Công suất, Động lượng, Chuyển động tròn, Biến dạng vật rắn), Lớp 11 (Dao động, Sóng, Điện trường, Dòng điện–Mạch điện), Lớp 12 (Vật lí nhiệt, Khí lí tưởng, Từ trường, Vật lí hạt nhân). KHÔNG nhầm chương trình Vật lí 2006 (như dòng điện xoay chiều 12 kiểu cũ nếu không thuộc mạch Từ trường KNTT).',
      'Dùng đơn vị hệ SI, hằng số vật lí chuẩn SGK KNTT và kiểm tra chặt thứ nguyên trong mọi phép tính.'
    ],
    chem: [
      'Bám sát tuyệt đối bộ SGK Hóa học – Kết nối tri thức với cuộc sống (KNTT, Lớp 10–12, CT GDPT 2018).',
      'BẮT BUỘC dùng danh pháp hóa học tiếng Anh chuẩn IUPAC theo CT GDPT 2018 (sodium, potassium, iron, copper, aluminum, chlorine, oxygen, hydrochloric acid, sulfuric acid, sodium hydroxide, alkane, alkene, alkyne, arene, ethanol, ethanoic acid, ester, lipid, carbohydrate, amine, amino acid, peptide, protein, polymer...); TUYỆT ĐỐI KHÔNG dùng tên cũ CT 2006 (natri, sắt, ankan, anken, ancol etylic, axit axetic...).',
      'Mọi phương trình hóa học phải cân bằng chính xác nguyên tử/điện tích và đúng điều kiện phản ứng; tính toán mol, khối lượng, nồng độ chuẩn xác.'
    ],
    bio: [
      'Bám sát tuyệt đối bộ SGK Sinh học – Kết nối tri thức với cuộc sống (KNTT, Lớp 10–12, CT GDPT 2018).',
      'BẮT BUỘC dùng thuật ngữ Sinh học chuẩn GDPT 2018 (DNA, RNA, mRNA, tRNA, rRNA, gene, allele, nucleotide, enzyme, ATP...); KHÔNG viết ADN, ARN, gen, alen kiểu cũ CT 2006.',
      'Đúng cơ chế sinh học, quy luật di truyền, tiến hóa và sinh thái học theo SGK KNTT đúng khối lớp.'
    ],
    lsdl: [
      'Bám sát tuyệt đối bộ SGK Lịch sử và Địa lí – Kết nối tri thức với cuộc sống (KNTT, Lớp 6–9, CT GDPT 2018).',
      'Mọi mốc thời gian, nhân vật lịch sử, địa danh, ranh giới địa lí và số liệu tự nhiên – kinh tế phải chính xác tuyệt đối theo SGK KNTT, không bịa đặt số liệu hoặc nhầm lẫn niên đại.'
    ],
    hist: [
      'Bám sát tuyệt đối bộ SGK Lịch sử – Kết nối tri thức với cuộc sống (KNTT, Lớp 10–12, CT GDPT 2018).',
      'Mọi mốc thời gian, tên sự kiện, tổ chức, hiệp định, nhân vật lịch sử phải chính xác tuyệt đối theo SGK Lịch sử KNTT đúng khối lớp (tránh nhầm cấu trúc bài của sách Cánh diều / Chân trời sáng tạo hay CT 2006).'
    ],
    geo: [
      'Bám sát tuyệt đối bộ SGK Địa lí – Kết nối tri thức với cuộc sống (KNTT, Lớp 10–12, CT GDPT 2018).',
      'Đúng tên vùng kinh tế, địa danh, đặc điểm tự nhiên – dân cư – kinh tế và công thức tính mật độ dân số, tốc độ tăng trưởng, tỉ trọng, cán cân xuất nhập khẩu, biên độ nhiệt chuẩn SGK Địa lí KNTT.'
    ],
    gdcd: [
      'Bám sát tuyệt đối bộ SGK Giáo dục công dân – Kết nối tri thức với cuộc sống (KNTT, Lớp 6–9, CT GDPT 2018).',
      'Đúng khái niệm đạo đức, kĩ năng sống, quyền và nghĩa vụ công dân theo pháp luật Việt Nam hiện hành và đúng bài học SGK GDCD KNTT.'
    ],
    ktpl: [
      'Bám sát tuyệt đối bộ SGK Giáo dục Kinh tế và Pháp luật – Kết nối tri thức với cuộc sống (KNTT, Lớp 10–12, CT GDPT 2018).',
      'Đúng khái niệm kinh tế (cung – cầu, cạnh tranh, lạm phát, thất nghiệp, ngân sách, thuế, tín dụng, tăng trưởng, hội nhập...) và quy định Hiến pháp 2013 / pháp luật Việt Nam hiện hành như trình bày trong SGK KT&PL KNTT.'
    ],
    tech: [
      'Bám sát tuyệt đối bộ SGK Công nghệ – Kết nối tri thức với cuộc sống (KNTT, Lớp 6–12, CT GDPT 2018).',
      'Đúng thuật ngữ kĩ thuật, quy trình công nghệ, tiêu chuẩn bản vẽ kĩ thuật, mạch điện/điện tử hoặc nông–lâm–ngư nghiệp theo SGK Công nghệ KNTT đúng lớp.'
    ]
  };

  // Nguồn chính thống trên Internet bắt buộc ưu tiên khi kiểm chứng kiến thức NÂNG CAO / MỞ RỘNG ngoài SGK cơ bản
  const OFFICIAL_INTERNET_SOURCES = {
    math: 'Bộ GD&ĐT (moet.gov.vn), NXB Giáo dục Việt Nam (nxbgd.vn – Sách Chuyên đề học tập Toán KNTT), đề thi chính thức THPT Quốc gia & HSG Quốc gia/Sở GD&ĐT, giáo trình toán học chuẩn đại học/chuyên khảo.',
    it: 'Bộ GD&ĐT, NXB GDVN (Sách Chuyên đề Tin học KNTT), tài liệu chính thức Python (docs.python.org), MDN Web Docs / W3C (developer.mozilla.org), chuẩn SQL ISO, đề thi HSG Tin học / Tin học trẻ Quốc gia.',
    lit: 'Bộ GD&ĐT (CV 3175/BGDĐT-GDTrH), NXB Văn học, NXB Giáo dục Việt Nam (Chuyên đề Ngữ văn KNTT), Thư viện Quốc gia Việt Nam, báo/tạp chí văn học chính thống (xác minh chính xác văn bản gốc, tên tác giả, năm sáng tác).',
    eng: 'NXB Giáo dục Việt Nam (Global Success KNTT), Oxford Learner’s Dictionaries, Cambridge Dictionary, British Council, đề thi chính thức THPT Quốc gia / IELTS / Cambridge English.',
    khtn: 'Bộ GD&ĐT, NXB GDVN (KHTN KNTT), chuẩn danh pháp IUPAC (iupac.org), hằng số vật lí chuẩn CODATA/NIST, tài liệu học thuật chuẩn KHTN.',
    phy: 'Bộ GD&ĐT, NXB GDVN (Sách Chuyên đề Vật lí KNTT), chuẩn hằng số vật lí CODATA/NIST, đề thi chính thức THPT Quốc gia & HSG Vật lí Quốc gia/Sở GD&ĐT.',
    chem: 'Bộ GD&ĐT, NXB GDVN (Sách Chuyên đề Hóa học KNTT), chuẩn danh pháp quốc tế IUPAC (iupac.org), cơ sở dữ liệu hóa học PubChem/NIST, đề thi THPT Quốc gia & HSG Hóa học.',
    bio: 'Bộ GD&ĐT, NXB GDVN (Sách Chuyên đề Sinh học KNTT), giáo trình sinh học chuẩn quốc tế (Campbell Biology), đề thi THPT Quốc gia & HSG Sinh học Quốc gia/Sở GD&ĐT.',
    lsdl: 'Bộ GD&ĐT, NXB GDVN (LS&ĐL KNTT), Viện Sử học Việt Nam, Cổng thông tin Chính phủ (chinhphu.vn), Tổng cục Thống kê Việt Nam (gso.gov.vn), Atlat Địa lí Việt Nam.',
    hist: 'Bộ GD&ĐT, NXB GDVN (Chuyên đề Lịch sử KNTT), Viện Sử học Việt Nam, Bảo tàng Lịch sử Quốc gia, Cổng thông tin Chính phủ (chinhphu.vn), văn kiện lịch sử chính thống.',
    geo: 'Bộ GD&ĐT, NXB GDVN (Chuyên đề Địa lí KNTT & Atlat Địa lí Việt Nam), Tổng cục Thống kê Việt Nam (gso.gov.vn – Niên giám thống kê), Ngân hàng Thế giới (data.worldbank.org), Liên Hợp Quốc (UN Data).',
    gdcd: 'Bộ GD&ĐT, NXB GDVN (GDCD KNTT), Hiến pháp 2013, Cơ sở dữ liệu Quốc gia về Văn bản pháp luật (vbpl.vn), Cổng thông tin Quốc hội (quochoi.vn).',
    ktpl: 'Bộ GD&ĐT, NXB GDVN (Chuyên đề GDKT&PL KNTT), Hiến pháp 2013, Cơ sở dữ liệu Quốc gia về Văn bản pháp luật (vbpl.vn), Cổng thông tin Chính phủ (chinhphu.vn), Tổng cục Thống kê (gso.gov.vn).',
    tech: 'Bộ GD&ĐT, NXB GDVN (Chuyên đề Công nghệ KNTT), Tiêu chuẩn Việt Nam (TCVN), tài liệu kỹ thuật chính thống của Bộ KH&CN, Bộ NN&PTNT.'
  };

  async function callGeminiJsonWithSearchFallback(prompt, opts) {
    const o = Object.assign({ temperature: 0.1, maxOutputTokens: 32768 }, opts || {});
    try {
      const res = await callGemini(prompt, true, Object.assign({}, o, { useGoogleSearch: true, includeGrounding: true }));
      if (res && typeof res === 'object' && res.data !== undefined && res.grounding) {
        return { data: res.data, grounding: res.grounding };
      }
      return { data: res, grounding: { usedSearch: false, queries: [], sources: [] } };
    } catch (searchErr) {
      // Nếu bật tìm kiếm web khiến đầu ra JSON bị lẫn văn bản hoặc API không hỗ trợ search, fallback an toàn sang JSON chuẩn
      const data = await callGemini(prompt, true, Object.assign({}, o, { useGoogleSearch: false, includeGrounding: false }));
      return { data, grounding: { usedSearch: false, queries: [], sources: [] } };
    }
  }

  function buildSgkKnowledgeAnchor(subject, grade, targetUnitIds, opts) {
    const o = opts || {};
    const subjId = (subject && ExamApp.Presets && ExamApp.Presets.isValidSubject(subject)) ? subject : 'math';
    const gr = Number(grade) || (ExamApp.Presets ? ExamApp.Presets.getSubjectInfo(subjId).defaultGrade : 12);
    const subjName = ExamApp.Presets ? ExamApp.Presets.getSubjectFullName(subjId) : subjId;
    const bookName = ExamApp.Presets ? ExamApp.Presets.getSubjectBookName(subjId) : 'Kết nối tri thức với cuộc sống (KNTT)';
    const rules = SGK_SUBJECT_STANDARDS[subjId] || SGK_SUBJECT_STANDARDS.math;
    const officialSrc = OFFICIAL_INTERNET_SOURCES[subjId] || OFFICIAL_INTERNET_SOURCES.math;

    const chapters = (ExamApp.Store && typeof ExamApp.Store.getCurriculumBySubjectGrade === 'function')
      ? (ExamApp.Store.getCurriculumBySubjectGrade(subjId, gr) || [])
      : [];
    const targetSet = new Set((Array.isArray(targetUnitIds) ? targetUnitIds : []).filter(Boolean));
    const unitDetails = [];
    const tocLines = [];

    chapters.forEach(ch => {
      const uNames = (ch.units || []).map(u => {
        if (targetSet.size === 0 || targetSet.has(u.id)) {
          const y = u.yccd || {};
          const bStr = Array.isArray(y.biet) ? y.biet.join('; ') : String(y.biet || '');
          const hStr = Array.isArray(y.hieu) ? y.hieu.join('; ') : String(y.hieu || '');
          const vStr = Array.isArray(y.vd) ? y.vd.join('; ') : String(y.vd || '');
          if (targetSet.has(u.id) || o.includeAllYccd) {
            unitDetails.push(
              `  • [${u.id}] ${ch.name} → ${u.name}\n` +
              `    - YCCĐ Biết: ${bStr.slice(0, 220) || '(theo SGK KNTT)'}\n` +
              `    - YCCĐ Hiểu: ${hStr.slice(0, 220) || '(theo SGK KNTT)'}\n` +
              `    - YCCĐ Vận dụng: ${vStr.slice(0, 220) || '(theo SGK KNTT)'}`
            );
          }
        }
        return `${u.name} [${u.id}]`;
      });
      tocLines.push(`  - ${ch.name} (${ch.semester === 'hk2' ? 'HK2' : 'HK1'}): ${uNames.join(' | ')}`);
    });

    const lines = [
      `=== HỒ SƠ CHUẨN BỘ SÁCH GIÁO KHOA THỐNG NHẤT & NGUỒN CHÍNH THỐNG (BẮT BUỘC ĐỐI CHIẾU) ===`,
      `- TẦNG 1 — Bộ SGK thống nhất toàn trường: ${bookName} — Lớp ${gr} (${subjName}, Chương trình GDPT 2018).`,
      `- Quy chuẩn bắt buộc của bộ môn:`,
      ...rules.map(r => `  * ${r}`),
      `- TẦNG 2 — Xử lí KIẾN THỨC NÂNG CAO / CHUYÊN ĐỀ / MỞ RỘNG NGOÀI SGK CƠ BẢN (câu Vận dụng cao, HSG, ngữ liệu ngoài SGK theo CV 3175, số liệu kinh tế–xã hội/pháp luật cập nhật):`,
      `  * KHÔNG bác bỏ máy móc câu hỏi nâng cao chỉ vì nằm ngoài SGK cơ bản; nhưng BẮT BUỘC phải tra cứu & kiểm tra thật kĩ độ chính xác học thuật, công thức, định lí, số liệu, trích dẫn tác phẩm và quy định pháp luật hiện hành từ CÁC NGUỒN CHÍNH THỐNG TRÊN INTERNET:`,
      `    → Nguồn chính thống ưu tiên: ${officialSrc}`,
      `  * TUYỆT ĐỐI KHÔNG dùng thông tin chưa kiểm chứng từ diễn đàn/blog tự phát hoặc tự suy diễn số liệu/trích dẫn. Nếu phát hiện sai lệch hoặc không khớp nguồn chính thống thì PHẢI cảnh báo và sửa lại cho chính xác tuyệt đối.`,
      tocLines.length > 0 ? `- Mục lục chương trình cơ bản SGK KNTT Lớp ${gr} (dùng để phân định rõ câu thuộc SGK cơ bản hay Nâng cao ngoài SGK):\n${tocLines.join('\n')}` : ''
    ];
    if (unitDetails.length > 0) {
      lines.push(`- Yêu cầu cần đạt (YCCĐ) chi tiết của bài học đang đối chiếu:\n${unitDetails.slice(0, 12).join('\n')}`);
    }
    lines.push('=== HẾT HỒ SƠ CHUẨN SGK & NGUỒN CHÍNH THỐNG ===');
    return lines.filter(Boolean).join('\n');
  }

  // Hậu kiểm thuật toán cục bộ (chạy 100% offline, không phụ thuộc AI) để phát hiện lỗi SGK CT 2018 & mâu thuẫn đáp án–lời giải
  function auditSgkComplianceOffline(q) {
    const issues = [];
    if (!q || typeof q !== 'object') return issues;
    const subj = (q.subject && ExamApp.Presets && ExamApp.Presets.isValidSubject(q.subject)) ? q.subject : 'math';
    const gr = Number(q.grade) || 12;
    const fullText = [
      q.content || '',
      q.solution || '',
      ...(Array.isArray(q.options) ? q.options : []),
      ...(Array.isArray(q.tfItems) ? q.tfItems.map(it => (it && it.text) || '') : []),
      ...(Array.isArray(q.rubric) ? q.rubric.map(r => (r && r.step) || '') : [])
    ].join('\n');

    // 1. Kiểm tra kiến thức đã loại bỏ / danh pháp cũ CT 2006 lệch bộ SGK KNTT 2018
    if (subj === 'math') {
      if (/\b(?:số\s*phức|môđun\s*của\s*số\s*phức|số\s*phức\s*liên\s*hợp|phần\s*ảo\s*của\s*số\s*phức)\b/i.test(fullText)) {
        issues.push({
          severity: 'major',
          code: 'OUT_OF_CT2018',
          message: 'Nội dung "Số phức" nằm ngoài SGK Toán GDPT 2018 (đã lược bỏ ở CT cơ bản) — nếu dùng cho bồi dưỡng nâng cao/HSG hãy bấm AI kiểm định đối chiếu nguồn học thuật chính thống, còn đề kiểm tra định kì cần thay bằng kiến thức SGK KNTT.'
        });
      }
      if (/\b(?:tích\s*phân\s*từng\s*phần|nguyên\s*hàm\s*từng\s*phần)\b/i.test(fullText)) {
        issues.push({
          severity: 'minor',
          code: 'OUT_OF_KNTT_MATH',
          message: 'Kiến thức nâng cao ngoài SGK cơ bản (tích phân từng phần): nên bấm AI kiểm định để đối chiếu chặt độ chính xác theo nguồn học thuật/đề thi chính thống trên Internet.'
        });
      }
    } else if (subj === 'chem' || subj === 'khtn') {
      const legacyChemRe = /\b(ancol\s+etylic|ancol\s+metylic|axit\s+sunfuric|axit\s+clohiđric|axit\s+nitric|axit\s+axetic|natri\s+hiđroxit|kali\s+hiđroxit|canxi\s+cacbonat|ankan|anken|ankin|andehit|este\s+etyl\s+axetat)\b/i;
      const mLegacy = fullText.match(legacyChemRe);
      if (mLegacy) {
        issues.push({
          severity: 'major',
          code: 'LEGACY_CHEM_NOMENCLATURE',
          message: `Phát hiện danh pháp hóa học cũ CT 2006 ("${mLegacy[1]}") — SGK KNTT GDPT 2018 bắt buộc dùng danh pháp tiếng Anh chuẩn IUPAC (VD: ethanol, sulfuric acid, hydrochloric acid, sodium hydroxide, alkane...).`
        });
      }
    } else if (subj === 'bio') {
      if (/\b(?:ADN|ARN|mARN|tARN|rARN)\b/.test(fullText)) {
        issues.push({
          severity: 'minor',
          code: 'LEGACY_BIO_TERM',
          message: 'Phát hiện kí hiệu Sinh học cũ (ADN/ARN) — SGK Sinh học KNTT GDPT 2018 thống nhất dùng DNA/RNA (mRNA, tRNA, rRNA).'
        });
      }
    }

    // 2. Kiểm tra unitId có nằm đúng trong khung chương trình KNTT của đúng môn/lớp không
    if (q.unitId && ExamApp.Store && typeof ExamApp.Store.getCurriculumBySubjectGrade === 'function') {
      const chs = ExamApp.Store.getCurriculumBySubjectGrade(subj, gr) || [];
      if (chs.length > 0) {
        const validUnitIds = new Set();
        chs.forEach(c => (c.units || []).forEach(u => validUnitIds.add(u.id)));
        if (!validUnitIds.has(q.unitId)) {
          issues.push({
            severity: 'minor',
            code: 'UNIT_GRADE_MISMATCH',
            message: `Mã bài học "${q.unitId}" không nằm trong mục lục SGK KNTT ${ExamApp.Presets.getSubjectName(subj)} Lớp ${gr} — cần đối chiếu lại phân loại chương/bài hoặc xác minh nguồn nâng cao chính thống.`
          });
        }
      }
    }

    // 3. Kiểm tra mâu thuẫn Đáp án vs Lời giải cho NLC
    if (q.type === 'mcq' && q.solution && /^[A-D]$/i.test(String(q.answer || '').trim())) {
      const ansLetter = String(q.answer).trim().toUpperCase();
      const solMatches = Array.from(String(q.solution).matchAll(/(?:Chọn|Đáp\s*án(?:\s*đúng)?(?:\s*là)?)\s*[:\-]?\s*\*?\*?\s*([A-D])\b/gi));
      if (solMatches.length > 0) {
        const lastSolLetter = solMatches[solMatches.length - 1][1].toUpperCase();
        if (lastSolLetter !== ansLetter) {
          issues.push({
            severity: 'major',
            code: 'MCQ_ANSWER_SOLUTION_CONFLICT',
            message: `Mâu thuẫn nghiêm trọng: Đáp án đang gán là "${ansLetter}" nhưng lời giải kết luận chọn "${lastSolLetter}" — cần giải lại và thống nhất ngay!`
          });
        }
      }
    }

    // 4. Kiểm tra Tự luận rubric bội số 0,25
    if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      const badStep = q.rubric.find(r => {
        const pt = Number(r && r.point);
        return Number.isNaN(pt) || pt <= 0 || Math.abs(Math.round(pt * 4) - pt * 4) > 0.001;
      });
      if (badStep) {
        issues.push({
          severity: 'minor',
          code: 'ESSAY_RUBRIC_STEP',
          message: 'Một số bước chấm tự luận chưa chia theo bội số 0,25 điểm chuẩn CV 7991.'
        });
      }
    }

    return issues;
  }

  function mergeOfficialSources(aiSources, groundingSources) {
    const out = [];
    const seen = new Set();
    const pushOne = (title, url) => {
      const t = String(title || '').trim();
      const u = String(url || '').trim();
      const key = (u || t).toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({ title: t || u, url: /^https?:\/\//i.test(u) ? u : '' });
    };
    (Array.isArray(groundingSources) ? groundingSources : []).forEach(s => {
      if (s && typeof s === 'object') pushOne(s.title, s.url);
    });
    (Array.isArray(aiSources) ? aiSources : []).forEach(s => {
      if (typeof s === 'string') pushOne(s, '');
      else if (s && typeof s === 'object') pushOne(s.title || s.name, s.url);
    });
    return out.slice(0, 6);
  }

  // Vòng 2: Kiểm định ĐỘC LẬP bắt buộc cho câu hỏi AI mới sinh ra (giải lại từ đầu + đối chiếu SGK KNTT & nguồn chính thống Internet ở temperature 0.1)
  async function verifyGeneratedQuestionsBatch(questions, ctx) {
    const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
    if (list.length === 0) return [];
    const c = ctx || {};
    const subjId = (c.subject && ExamApp.Presets && ExamApp.Presets.isValidSubject(c.subject))
      ? c.subject
      : ((list[0] && list[0].subject) || 'math');
    const grade = Number(c.grade || (list[0] && list[0].grade) || 12);
    const subjName = ExamApp.Presets ? ExamApp.Presets.getSubjectName(subjId) : subjId;
    const bookName = ExamApp.Presets ? ExamApp.Presets.getSubjectBookName(subjId) : 'Kết nối tri thức với cuộc sống (KNTT)';
    const unitIds = list.map(q => q.unitId).filter(Boolean);
    const sgkAnchor = buildSgkKnowledgeAnchor(subjId, grade, unitIds);

    const payload = list.map((q, idx) => ({
      idx,
      type: q.type || 'mcq',
      unitId: q.unitId || '',
      level: q.level || 'hieu',
      content: q.content || '',
      options: q.type === 'mcq' ? (q.options || []) : undefined,
      answer: (q.type === 'mcq' || q.type === 'short') ? q.answer : undefined,
      tfItems: q.type === 'tf' ? (q.tfItems || []) : undefined,
      rubric: q.type === 'essay' ? (q.rubric || []) : undefined,
      solution: q.solution || '',
      offlineWarnings: auditSgkComplianceOffline(q).map(it => it.message)
    }));

    const prompt = `Bạn là CHỦ TỊCH HỘI ĐỒNG THẨM ĐỊNH ĐỀ KIỂM TRA (Tổ trưởng chuyên môn môn ${subjName} – Trường PTDTNT tỉnh Tây Ninh).
Các câu hỏi dưới đây vừa được một trợ lí AI khác sinh ra. Đừng tin mặc định vào đáp án hay lời giải của nó!
Hãy thực hiện **KIỂM ĐỊNH ĐỘC LẬP VÒNG 2** thật khắt khe theo 2 TẦNG CHUẨN:
- **Tầng 1:** Bộ Sách giáo khoa thống nhất (${bookName} Lớp ${grade}).
- **Tầng 2:** Với mọi nội dung **kiến thức nâng cao / chuyên đề / mở rộng ngoài SGK cơ bản** (hoặc ngữ liệu, số liệu thực tế, văn bản pháp luật), BẮT BUỘC dùng tìm kiếm web đối chiếu thật kĩ từ **các nguồn học thuật / cơ quan chính thống trên Internet**!

${sgkAnchor}

NHIỆM VỤ BẮT BUỘC CHO TỪNG CÂU HỎI:
1. **Phân loại phạm vi & đối chiếu nguồn chuẩn**:
   - Ghi \`"knowledgeScope"\`:
     + \`"sgk"\` nếu câu hỏi thuộc kiến thức chuẩn **${bookName} Lớp ${grade}**.
     + \`"advanced_verified"\` nếu câu hỏi có kiến thức nâng cao / mở rộng ngoài SGK cơ bản NHƯNG đã tra cứu & xác minh chính xác 100% từ nguồn chính thống trên Internet.
     + \`"unverified"\` nếu câu chứa kiến thức sai lệch, lỗi thời hoặc không khớp nguồn chính thống (khi đó PHẢI sửa lại cho chuẩn xác trong \`"fixed"\`).
   - Ghi rõ Chương/Bài SGK KNTT hoặc Chuyên đề nâng cao + tên nguồn chính thống vào \`"textbookRef"\`, và liệt kê nguồn chính thống đã đối chiếu vào \`"officialSources"\`.
2. **Tự giải lại ĐỘC LẬP từ đầu**:
   - Tính toán/lập luận lại toàn bộ bài toán hoặc kiến thức chuyên môn.
   - Với NLC (\`mcq\`): xác nhận tồn tại DUY NHẤT 1 phương án đúng, trùng khớp 100% với trường \`"answer"\` và kết luận trong \`"solution"\`; 3 phương án nhiễu phải đều sai và không trùng nhau.
   - Với Đúng–Sai (\`tf\`): kiểm chứng ĐỘC LẬP từng ý a), b), c), d) xem \`"correct"\` (true/false) đã đúng 100% chưa.
   - Với Trả lời ngắn (\`short\`): kiểm chứng đáp số cuối cùng, quy tắc làm tròn và đơn vị.
   - Với Tự luận (\`essay\`): kiểm chứng lời giải chặt chẽ và biểu điểm \`"rubric"\` bội số 0,25đ.
3. **Sửa ngay nếu phát hiện BẤT KỲ sai sót nào** (kể cả lỗi nhỏ về thuật ngữ SGK, công thức LaTeX, số liệu nâng cao hay tính nhầm đáp án): điền bản đã sửa chuẩn xác tuyệt đối vào \`"fixed"\` và liệt kê lỗi đã sửa vào \`"fixedIssues"\`. Nếu câu đã hoàn toàn chính xác 100% thì để \`"fixed": null, "fixedIssues": []\`.

Danh sách ${payload.length} câu hỏi cần thẩm định độc lập:
${JSON.stringify(payload)}

Trả về DUY NHẤT mảng JSON gồm đúng ${payload.length} phần tử theo đúng \`"idx"\`:
[
  {
    "idx": 0,
    "sgkAligned": true,
    "knowledgeScope": "sgk | advanced_verified | unverified",
    "textbookRef": "Tên Chương / Bài trong SGK KNTT Lớp ${grade} (hoặc Chuyên đề nâng cao + nguồn chính thống)",
    "officialSources": ["Tên nguồn chính thống đã đối chiếu (nếu là kiến thức nâng cao/số liệu thực tế)"],
    "fixedIssues": ["Mô tả lỗi đã tự phát hiện & sửa (rỗng nếu đã đúng hoàn toàn)"],
    "fixed": null
  }
]`;

    try {
      const { data: reviewArr, grounding } = await callGeminiJsonWithSearchFallback(prompt, { temperature: 0.1, maxOutputTokens: 32768 });
      const byIdx = new Map();
      if (Array.isArray(reviewArr)) {
        reviewArr.forEach((item, pos) => {
          if (!item || typeof item !== 'object') return;
          const k = typeof item.idx === 'number' ? item.idx : pos;
          byIdx.set(k, item);
        });
      }

      return list.map((origQ, idx) => {
        const q = Object.assign({}, origQ);
        const rev = byIdx.get(idx);
        const fixedIssues = (rev && Array.isArray(rev.fixedIssues))
          ? rev.fixedIssues.map(x => String(x || '').trim()).filter(Boolean)
          : [];

        if (rev && rev.fixed && typeof rev.fixed === 'object') {
          const fx = rev.fixed;
          if (fx.content !== undefined && String(fx.content).trim()) {
            q.content = normalizeFieldWithSgk(fx.content, subjId);
          }
          if (fx.solution !== undefined && String(fx.solution).trim()) {
            q.solution = normalizeFieldWithSgk(fx.solution, subjId);
          }
          if (q.type === 'mcq') {
            if (Array.isArray(fx.options) && fx.options.length === 4) {
              q.options = fx.options.map(o => normalizeFieldWithSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, ''), subjId));
            }
            if (fx.answer) {
              const a = String(fx.answer).trim().toUpperCase().replace(/^([A-D]).*$/, '$1');
              if (/^[A-D]$/.test(a)) q.answer = a;
            }
          } else if (q.type === 'tf') {
            if (Array.isArray(fx.tfItems) && fx.tfItems.length === 4) {
              q.tfItems = fx.tfItems.map((it, ii) => ({
                text: normalizeFieldWithSgk(String((it && it.text) || '').replace(/^\s*[a-d][\.\)\:]\s+/i, ''), subjId),
                correct: Boolean(it && it.correct),
                level: (q.tfItems && q.tfItems[ii] && q.tfItems[ii].level) || (it && it.level) || 'hieu'
              }));
            }
          } else if (q.type === 'short') {
            if (fx.answer !== undefined && String(fx.answer).trim() !== '') {
              q.answer = normalizeFieldWithSgk(String(fx.answer), subjId);
            }
          } else if (q.type === 'essay') {
            if (Array.isArray(fx.rubric) && fx.rubric.length > 0) {
              q.rubric = fx.rubric.map(r => ({
                step: normalizeFieldWithSgk((r && r.step) || '', subjId),
                point: Number(r && r.point) > 0 ? Number(r.point) : 0.25
              })).filter(r => r.step);
            }
          }
        }

        const postOffline = auditSgkComplianceOffline(q);
        const rawScope = rev && rev.knowledgeScope;
        const knowledgeScope = ['sgk', 'advanced_verified', 'unverified'].includes(rawScope)
          ? rawScope
          : (rev && rev.sgkAligned === false ? 'unverified' : 'sgk');
        const mergedSources = mergeOfficialSources(rev && rev.officialSources, grounding && grounding.sources);

        q.sgkAudit = {
          verified: Boolean(rev) && knowledgeScope !== 'unverified' && postOffline.filter(x => x.severity === 'major').length === 0,
          passes: rev ? 2 : 1,
          bookName,
          knowledgeScope,
          textbookRef: (rev && rev.textbookRef) ? String(rev.textbookRef).trim() : '',
          sgkAligned: rev ? rev.sgkAligned !== false : true,
          usedWebGrounding: Boolean(grounding && grounding.usedSearch),
          officialSources: mergedSources,
          autoFixedCount: fixedIssues.length,
          autoFixedIssues: fixedIssues.slice(0, 6),
          offlineWarnings: postOffline.map(x => x.message),
          checkedAt: new Date().toISOString()
        };
        return q;
      });
    } catch (err) {
      // Fallback an toàn: không làm mất kết quả Vòng 1 nếu Vòng 2 gặp sự cố mạng/hạn mức, nhưng vẫn chạy hậu kiểm offline & ghi rõ passes = 1
      return list.map(origQ => {
        const q = Object.assign({}, origQ);
        const postOffline = auditSgkComplianceOffline(q);
        q.sgkAudit = {
          verified: false,
          passes: 1,
          bookName,
          knowledgeScope: 'unverified',
          textbookRef: '',
          sgkAligned: postOffline.filter(x => x.severity === 'major').length === 0,
          usedWebGrounding: false,
          officialSources: [],
          autoFixedCount: 0,
          autoFixedIssues: [],
          offlineWarnings: postOffline.map(x => x.message),
          fallbackReason: err && err.message ? String(err.message).slice(0, 140) : 'Vòng 2 tạm gián đoạn',
          checkedAt: new Date().toISOString()
        };
        return q;
      });
    }
  }

  async function suggestYccdAndCompetency(profile, row) {
    const m = profile.meta;
    const subjLabel = `${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)})`;
    const compList = ExamApp.Presets.getCompetenciesBySubject(m.subject).map(c => `${c.code}: ${c.name}`).join('\n');
    const sgkAnchor = buildSgkKnowledgeAnchor(m.subject, m.grade, row && row.unitId ? [row.unitId] : []);

    const prompt = `Bạn là chuyên gia khảo thí Chương trình GDPT 2018 (bộ sách giáo khoa thống nhất Kết nối tri thức với cuộc sống).
${sgkAnchor}

Hãy viết Yêu cầu cần đạt (YCCĐ) và đề xuất mã năng lực cho một dòng trong Bảng đặc tả theo Công văn 7991/BGDĐT-GDTrH và Công văn 1760/SGDĐT-GDTrH (chỉ dùng 3 mức: Biết, Hiểu, Vận dụng; tuyệt đối KHÔNG vượt quá YCCĐ chương trình và PHẢI khớp đúng kiến thức SGK KNTT lớp ${m.grade}).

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

    return callGemini(prompt, true, { temperature: 0.15, useGoogleSearch: true });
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

    const targetSlots = (missingSlots || []).slice(0, 8);
    const sgkAnchor = buildSgkKnowledgeAnchor(m.subject, m.grade, targetSlots.map(s => s.unitId));

    const slotsText = targetSlots.map((s, idx) => {
      const tfInfo = Array.isArray(s.tfLevels) && s.tfLevels.length > 0 ? ` | Mức độ 4 ý (a,b,c,d): [${s.tfLevels.join(', ')}]` : '';
      const avoidInfo = s.avoidContent ? ` | TRÁNH TRÙNG NỘI DUNG CŨ: "${String(s.avoidContent).slice(0, 140)}"` : '';
      return `${idx + 1}. Dạng: ${typeDesc[s.type]} | Đơn vị kiến thức: ${s.unitName} | Mức độ: ${levelDesc[s.level] || 'Hiểu'} | Năng lực: ${s.competency || ExamApp.Presets.getDefaultCompCode(m.subject)} | unitId: "${s.unitId}" | chapterId: "${s.chapterId}" | type: "${s.type}" | level: "${s.level}"${tfInfo}${avoidInfo}`;
    }).join('\n');

    const prompt = `Bạn là giáo viên giỏi môn ${subjLabel} lớp ${m.grade}, đang soạn đề kiểm tra cho Trường PTDTNT tỉnh Tây Ninh theo đúng chuẩn Công văn 7991/BGDĐT-GDTrH.

${sgkAnchor}

QUY TẮC SOẠN CÂU HỎI NGHIÊM NGẶT:
- TUYỆT ĐỐI bám sát kiến thức, kí hiệu, thuật ngữ và YCCĐ trong **HỒ SƠ CHUẨN BỘ SÁCH GIÁO KHOA THỐNG NHẤT** ở trên; KHÔNG đưa kiến thức lớp khác, sách bộ khác hoặc chương trình cũ 2006.
- Tự giải từng bước cẩn thận trước khi chốt đáp án: NLC phải có DUY NHẤT 1 đáp án đúng khớp 100% lời giải; Đ/S phải chính xác cả 4 mệnh đề; TLN phải chuẩn đáp số & làm tròn; Tự luận phải có biểu điểm hợp lí.
- Với môn Toán/Vật lí/Hóa học/KHTN: mọi công thức, biến số PHẢI viết chuẩn LaTeX bọc trong cặp $...$ (ví dụ $\\\\frac{a}{b}$, $\\\\sqrt{x}$, $\\\\overrightarrow{AB}$, $\\\\begin{cases}...\\\\end{cases}$). Trong chuỗi JSON nhớ dùng hai dấu gạch chéo ngược \`\\\\\` trước mỗi lệnh LaTeX. Không dùng \\(...\\) hay \\[...\\].
- Nếu câu hỏi có bảng số liệu / bảng ghép nhóm / bảng phân bố, trình bày bằng bảng Markdown chuẩn (| Cột 1 | Cột 2 |\\n| --- | --- |\\n| ... | ... |), công thức trong ô bọc $...$; TUYỆT ĐỐI KHÔNG dùng \\begin{array} hay \\begin{tabular}.
- Nếu câu hỏi có Bảng biến thiên (môn Toán), PHẢI trả thêm trường "variationSpec": {"xLabel": "x", "yPrimeLabel": "y'", "yLabel": "y", "x": ["-\\\\infty", "0", "2", "+\\\\infty"], "yPrimeSigns": ["+", "-", "+"], "yPrimeNodes": ["0", "0"], "y": ["-\\\\infty", "3", "-1", "+\\\\infty"]} (nếu có tiệm cận đứng tại mốc nào thì ghi "||" trong "yPrimeNodes" và {"left": "+\\\\infty", "right": "-\\\\infty"} ở vị trí tương ứng của "y"), đồng thời trong "content" chỉ ghi câu dẫn + câu hỏi (không chèn bảng text/Markdown cho bảng biến thiên).
- Nếu câu hỏi cần đồ thị hàm số minh họa, có thể bổ sung "graphSpec": {"expr": "x^3 - 3*x + 1", "xmin": -3, "xmax": 3, "ymin": -4, "ymax": 5, "label": "Đồ thị hàm số"}.
- Nếu câu hỏi là Hình học không gian cần hình minh họa (chóp, lăng trụ, hộp, nón, trụ, cầu), có thể bổ sung "solidSpec": {"shape": "pyramid_tri|pyramid_tri_sa|pyramid_quad|pyramid_quad_sa|frustum_quad|prism_tri|prism_tri_oblique|box|cone|frustum_cone|cylinder|sphere", "vertices": "S,A,B,C,D,O", "showHeight": true, "showRightAngle": true, "showDiagonals": true, "dimH": "h", "dimBase": "a"}.
- Với môn Tin học: nếu có mã nguồn (Python, HTML, CSS, SQL), bọc trong khối \`\`\`lang\n...\n\`\`\`.
- KHÔNG viết lặp tiền tố "A.", "B.", "C.", "D." trong các phần tử của mảng "options"; KHÔNG viết lặp "a)", "b)", "c)", "d)" trong "tfItems[i].text".
- Mọi câu hỏi (NLC, Đúng - Sai, Trả lời ngắn, Tự luận) BẮT BUỘC có trường "solution" trình bày lời giải chi tiết, chính xác về mặt chuyên môn theo SGK KNTT.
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

    const arr = await callGemini(prompt, true, { temperature: 0.25, maxOutputTokens: 32768 });
    if (!Array.isArray(arr)) return [];
    const draftQuestions = arr.map(gq => {
      const q = Object.assign({}, gq);
      q.subject = m.subject;
      q.grade = Number(m.grade);
      q.content = normalizeFieldWithSgk(q.content || '', m.subject);
      if (Array.isArray(q.options)) q.options = q.options.map(o => normalizeFieldWithSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, ''), m.subject));
      if (Array.isArray(q.tfItems)) {
        q.tfItems = q.tfItems.map(it => Object.assign({}, it, {
          text: normalizeFieldWithSgk(String((it && it.text) || '').replace(/^\s*[a-d][\.\)\:]\s+/i, ''), m.subject)
        }));
      }
      if (q.answer !== undefined) {
        q.answer = q.type === 'mcq'
          ? String(q.answer).trim().toUpperCase().replace(/^([A-D]).*$/, '$1')
          : normalizeFieldWithSgk(String(q.answer), m.subject);
      }
      if (Array.isArray(q.rubric)) {
        q.rubric = q.rubric.map(r => Object.assign({}, r, { step: normalizeFieldWithSgk(r.step || '', m.subject) }));
      }
      q.solution = normalizeFieldWithSgk(q.solution || '', m.subject);
      const hasInlineBbt = Boolean(ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.hasInlineVariationTable === 'function' && ExamApp.GraphBuilder.hasInlineVariationTable(q.content || ''));
      if (!hasInlineBbt && q.variationSpec && Array.isArray(q.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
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

    // Vòng 2 bắt buộc: Tự thẩm định độc lập đáp án, lời giải và đối chiếu SGK thống nhất KNTT
    return verifyGeneratedQuestionsBatch(draftQuestions, { subject: m.subject, grade: Number(m.grade) });
  }

  async function generateRubric(question, subject, grade) {
    const subjLabel = ExamApp.Presets.getSubjectName(subject);
    const sgkAnchor = buildSgkKnowledgeAnchor(subject, grade, question && question.unitId ? [question.unitId] : []);
    const prompt = `Hãy lập hướng dẫn chấm chi tiết (thang điểm bội số 0,25 điểm) cho câu tự luận môn ${subjLabel} lớp ${grade} bám sát chính xác bộ SGK thống nhất:
${sgkAnchor}

Nội dung câu hỏi:
${question.content}

Trả về JSON là mảng gồm các bước chính xác về kiến thức SGK KNTT:
[
  {"step": "Nội dung ý chấm 1", "point": 0.25},
  {"step": "Nội dung ý chấm 2", "point": 0.50}
]`;
    return callGemini(prompt, true, { temperature: 0.15 });
  }

  async function reviewExamWithAI(profile) {
    const bank = ExamApp.Store.getState().questionBank;
    const orig = ExamApp.Mixer.resolveOriginalExamData(profile, bank);
    const m = profile.meta;
    const audit = ExamApp.Store.auditProfile(profile, bank);
    const allOrigQs = [...orig.mcq, ...orig.tf, ...orig.short, ...orig.essay].filter(Boolean);
    const sgkAnchor = buildSgkKnowledgeAnchor(m.subject, m.grade, allOrigQs.map(q => q.unitId));

    const sampleText = [
      ...orig.mcq.map((q, i) => `[NLC ${i + 1} - ${q.level}/${q.competency}]: ${q.content} | PA: ${(q.options || []).join(' ; ')} -> ĐA: ${q.answer}`),
      ...orig.tf.map((q, i) => `[Đ/S ${i + 1}]: ${q.content} | Ý: ${(q.tfItems || []).map((it, k) => `${String.fromCharCode(97 + k)}) ${it.text} [${it.correct ? 'Đ' : 'S'}]`).join(' ; ')}`),
      ...orig.short.map((q, i) => `[TLN ${i + 1}]: ${q.content} -> ĐS: ${q.answer}`),
      ...orig.essay.map((q, i) => `[TL ${i + 1}]: ${q.content}`)
    ].join('\n');

    const legalRefText = ((ExamApp.Presets && ExamApp.Presets.CT2018_LEGAL_DOCS) || [])
      .map(d => `- ${d.code} (${d.date}): ${d.title}.`)
      .join('\n');

    const prompt = `Bạn là Tổ trưởng chuyên môn phản biện đề kiểm tra theo Chương trình GDPT 2018, bộ SGK thống nhất Kết nối tri thức với cuộc sống (KNTT) và các văn bản chỉ đạo hiện hành:
${legalRefText}

${sgkAnchor}

Hãy TỰ GIẢI & ĐỐI CHIẾU CHẶT CHẼ với bộ SGK thống nhất KNTT lớp ${m.grade} (khi trích dẫn văn bản phải ghi đúng số hiệu và ngày ban hành như trên, không tự suy đoán ngày khác) về hồ sơ đề kiểm tra sau:
- Môn: ${ExamApp.Presets.getSubjectName(m.subject)} (${ExamApp.Presets.getSubjectBookName(m.subject)}), Lớp ${m.grade}, Thời gian ${m.duration} phút.
- Kiểm tra tự động hiện có: ${audit.findings.map(f => f.message).join(' | ')}
- Nội dung các câu hỏi hiện tại:
${sampleText || '(Chưa gán câu hỏi vào đề)'}

Hãy kiểm tra 5 điểm bắt buộc:
1. **Đúng bộ SGK thống nhất KNTT lớp ${m.grade} & Kiểm chứng kiến thức nâng cao ngoài SGK**:
   - Với các câu thuộc chương trình cơ bản: kiểm tra có đúng YCCĐ, danh pháp IUPAC/thuật ngữ và kiến thức SGK KNTT lớp ${m.grade} không.
   - Với các câu **kiến thức nâng cao / chuyên đề / ngữ liệu & số liệu mở rộng ngoài SGK cơ bản**: BẮT BUỘC dùng tìm kiếm web kiểm tra thật kĩ từ **các nguồn chính thống trên Internet** (Bộ GD&ĐT, NXB GDVN, sách Chuyên đề KNTT, Tổng cục Thống kê, CSDL Pháp luật, đề thi chính thức THPT/HSG, từ điển/tài liệu học thuật chuẩn) và ghi rõ nguồn đối chiếu; chỉ rõ ngay nếu có chi tiết sai lệch so với nguồn chính thống.
2. **Tính chính xác chuyên môn & đáp án**: Tự giải kiểm tra nhanh các câu hỏi — có câu nào sai đáp án, mơ hồ dữ kiện hoặc 2 phương án cùng đúng không?
3. **Khớp Ma trận – Đặc tả**: Phân tầng Biết – Hiểu – Vận dụng và mã năng lực đặc thù đã hợp lí chưa?
4. **Chuẩn trình bày & công thức**: Kí hiệu, công thức, chính tả đã chuẩn SGK Việt Nam chưa?
5. **Đề xuất chỉnh sửa cụ thể theo từng câu** (ghi rõ Câu số mấy, sai ở đâu, sửa lại như thế nào cho đúng SGK KNTT hoặc nguồn chính thống).`;

    const res = await callGemini(prompt, false, { temperature: 0.15, useGoogleSearch: true, includeGrounding: true });
    if (res && typeof res === 'object' && typeof res.data === 'string') {
      const sources = (res.grounding && Array.isArray(res.grounding.sources)) ? res.grounding.sources : [];
      if (sources.length > 0) {
        const srcText = sources.slice(0, 5).map((s, idx) => `${idx + 1}. ${s.title} (${s.url})`).join('\n');
        return `${res.data}\n\n📚 Nguồn đối chiếu SGK KNTT / Web:\n${srcText}`;
      }
      return res.data;
    }
    return res;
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

      const hasInlineBbt = Boolean(ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.hasInlineVariationTable === 'function' && ExamApp.GraphBuilder.hasInlineVariationTable(q.content || ''));
      if (!hasInlineBbt && q.variationSpec && Array.isArray(q.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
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

  // Bộ kiểm dò dấu hiệu đặc thù cho TỪNG MÔN HỌC (đủ 14 môn GDPT 2018) để phát hiện & chặn tuyệt đối lỗi gán nhầm môn
  const SUBJECT_SIGNAL_RULES = [
    {
      subject: 'math',
      strong: [
        /mặt phẳng tọa độ\s*oxy|hệ trục tọa độ\s*oxyz?|trong không gian\s*oxyz|tọa độ\s*oxyz?/i,
        /v[eé]c-?t[ơo]\s*(pháp tuyến của mặt phẳng|chỉ phương của đường thẳng|đơn vị|không)|tích vô hướng|tích có hướng/i,
        /định l[íý]\s*(côsin|cosin|sin|pythagore|pitago|vi-?et|tal[eé]t)|công thức\s*heron/i,
        /nguyên hàm|tích phân|đạo hàm|tiệm cận (ngang|đứng|xiên)|cực đại|cực tiểu|đồng biến|nghịch biến/i,
        /phương trình đường thẳng|phương trình đường tròn|phương trình mặt phẳng|phương trình mặt cầu|khoảng cách từ điểm .* đến đường thẳng|khoảng cách từ điểm .* đến mặt phẳng/i,
        /cấp số cộng|cấp số nhân|logarit|\\log_|\\int|\\lim_|bất phương trình|hệ phương trình bậc/i,
        /tam giác\s+[a-z]{3}\s+có|diện tích\s+s\s+của tam giác|hình chóp\s+[a-z]\.[a-z]{3,4}|lăng trụ đứng|khối nón|khối trụ|khối cầu/i,
        /xác suất có điều kiện|biến cố độc lập|công thức bayes|tổ hợp|chỉnh hợp|hoán vị|nhị thức newton/i
      ],
      weak: [
        /hàm số|đồ thị hàm số|parabol|elip|hypebol|mệnh đề|tập hợp|căn thức|đa thức|phân thức|\\frac|\\sqrt|\\sin|\\cos|\\tan|\\cot|\\overrightarrow|đường thẳng\s*(d|delta|\\Delta)/i
      ]
    },
    {
      subject: 'phy',
      strong: [
        /sgk\s*vật\s*l[íý]|vật\s*l[íý]\s*(10|11|12)/i,
        /dao động điều hòa|con lắc lò xo|con lắc đơn|sóng cơ|giao thoa sóng|hai nguồn kết hợp|hiệu số pha|sóng dừng|sóng điện từ/i,
        /cảm ứng điện từ|khung dây dẫn|cảm ứng từ|từ trường đều|suất điện động|từ thông|định luật (ohm|ôm|newton|niu-tơn|faraday|lenz|coulomb|cu-lông|boyle|charles|bảo toàn cơ năng)/i,
        /điện trở tương đương|cường độ dòng điện|hiệu điện thế|mạch điện xoay chiều|điện dung của tụ|độ tự cảm/i,
        /vật lí hạt nhân|độ hụt khối|năng lượng liên kết|phóng xạ|chu kì bán rã|phản ứng phân hạch|nhiệt hạch|quang phổ|hiện tượng quang điện|thấu kính hội tụ|thấu kính phân kì|hạt nhân.*số nuclon/i,
        /khí lí tưởng|nhiệt nóng chảy riêng|nhiệt dung riêng|nội năng|động năng|thế năng trọng trường|công cơ học/i
      ],
      weak: [
        /vận tốc|gia tốc|lực ma sát|lực hấp dẫn|tần số|bước sóng|từ trường|điện trường|nhiệt lượng|hạt nhân/i
      ]
    },
    {
      subject: 'chem',
      strong: [
        /sgk\s*hóa\s*học|hóa\s*học\s*(10|11|12)/i,
        /phản ứng hóa học|phương trình hóa học|cân bằng hóa học|tốc độ phản ứng|enthalpy|biến thiên enthalpy/i,
        /số mol|nồng độ mol|khối lượng mol|dung dịch\s*ph|chuẩn độ acid|chất oxi hóa|chất khử|số oxi hóa|số hiệu nguyên tử/i,
        /ester|este\b|lipid|carbohydrate|glucose|fructose|saccharose|tinh bột|cellulose|amine|amino acid|peptide|protein|polymer/i,
        /alkane|alkene|alkyne|arene|alcohol|phenol|aldehyde|ketone|carboxylic acid|hydrocarbon|dẫn xuất halogen/i,
        /kim loại kiềm|kim loại kiềm thổ|pin điện hóa|điện phân dung dịch|cấu hình electron|bảng tuần hoàn các nguyên tố|liên kết ion|liên kết cộng hóa trị/i
      ],
      weak: [
        /nguyên tử khối|phân tử khối|axit|acid|bazơ|base|muối|kết tủa|khí h2|khí co2|naoh|hcl|h2so4|agno3|proton.*neutron|neutron.*proton|số khối/i
      ]
    },
    {
      subject: 'bio',
      strong: [
        /sgk\s*sinh\s*học|sinh\s*học\s*(10|11|12)/i,
        /tế bào nhân thực|tế bào nhân sơ|nhiễm sắc thể|nguyên phân|giảm phân|quang hợp|hô hấp tế bào|thylakoid|chu trình calvin/i,
        /phiên mã|dịch mã|nhân đôi dna|mã di truyền|đột biến gen|đột biến nhiễm sắc thể|quy luật mendel|di truyền liên kết|hoán vị gen/i,
        /hệ tuần hoàn|hệ tiêu hóa|hệ hô hấp|hệ thần kinh|hệ bài tiết|miễn dịch ở người|cân bằng nội môi/i,
        /ti thể|lục lạp|ribosome|mạng lưới nội chất|bộ máy golgi|quần thể sinh vật|quần xã sinh vật|hệ sinh thái|chuỗi thức ăn|chọn lọc tự nhiên/i
      ],
      weak: [
        /tế bào|sinh trưởng ở thực vật|phát triển ở động vật|cảm ứng ở thực vật|hormone thực vật|dna|arn|mrna|trna/i
      ]
    },
    {
      subject: 'it',
      strong: [
        /sgk\s*tin\s*học|tin\s*học\s*(6|7|8|9|10|11|12)/i,
        /ngôn ngữ lập trình\s*(python|c\+\+|pascal|java)|câu lệnh\s*(select|insert|update|delete)\b|cơ sở dữ liệu|csdl|khóa chính|khóa ngoại/i,
        /thẻ html|đoạn mã html|biểu mẫu html|<form\b|<input\b|<table\b|thuộc tính css|giao thức\s*(tcp|ip|http|https|dns)|địa chỉ ip|mạng máy tính|router|switch|access point|mạng lan/i,
        /vòng lặp\s*(for|while)|cấu trúc rẽ nhánh|mảng một chiều|xâu kí tự|hàm đệ quy|thuật toán sắp xếp|thuật toán tìm kiếm|độ phức tạp thuật toán/i,
        /trí tuệ nhân tạo|học máy|hệ điều hành|bộ nhớ ram|bộ nhớ rom|mã nhị phân|hệ nhị phân/i
      ],
      weak: [
        /python|html|css|sql|phần mềm|tệp tin|thư mục|internet|máy tính|bảng tính/i
      ]
    },
    {
      subject: 'lit',
      strong: [
        /sgk\s*ngữ\s*văn|ngữ\s*văn\s*(6|7|8|9|10|11|12)/i,
        /tác phẩm văn học|nhân vật trữ tình|chủ thể trữ tình|biện pháp tu từ|ẩn dụ|hoán dụ|nhân hóa|điệp ngữ|nghị luận xã hội|nghị luận văn học/i,
        /truyện kiều|nguyễn du|tuyên ngôn độc lập|tây tiến|việt bắc|vợ nhặt|chí phèo|số đỏ|người lái đò sông đà|chiếc thuyền ngoài xa/i,
        /thể thơ\s*(lục bát|thất ngôn|tự do|song thất lục bát)|phương thức biểu đạt|phong cách ngôn ngữ|đoạn trích sau đây/i
      ],
      weak: [
        /bài thơ|đoạn thơ|truyện ngắn|tiểu thuyết|tác giả|ngữ liệu|văn bản nghị luận/i
      ]
    },
    {
      subject: 'hist',
      strong: [
        /sgk\s*lịch\s*sử|lịch\s*sử\s*(10|11|12)/i,
        /văn minh văn lang|nhà nước âu lạc|nước âu lạc|văn lang\s*[-–]\s*âu lạc|văn hóa đông sơn|văn minh đại việt|văn minh ai cập|văn minh trung hoa|văn minh hy lạp/i,
        /cách mạng tháng tám|chiến dịch điện biên phủ|chiến dịch hồ chí minh|chiến tranh thế giới thứ|hiệp định giơ-ne-vơ|hiệp định pa-ri/i,
        /kháng chiến chống thực dân pháp|kháng chiến chống mỹ|đảng cộng sản việt nam|công cuộc đổi mới năm 1986/i,
        /nhà lý|nhà trần|nhà lê sơ|nhà nguyễn|khởi nghĩa lam sơn|phong trào tây sơn|chiến thắng bạch đằng/i,
        /trật tự hai cực ianta|chiến tranh lạnh|cách mạng công nghiệp lần thứ|tổ chức asean/i
      ],
      weak: [
        /lịch sử|triều đại|khởi nghĩa|cách mạng|đế quốc|thực dân|phong kiến|liên hợp quốc|bảo vệ chủ quyền.*biển đông/i
      ]
    },
    {
      subject: 'geo',
      strong: [
        /sgk\s*địa\s*l[íý]|địa\s*l[íý]\s*(10|11|12)/i,
        /chuyển dịch cơ cấu (ngành )?kinh tế|vùng kinh tế trọng điểm|khu vực i.*khu vực ii/i,
        /đồng bằng sông hồng|đồng bằng sông cửu long|trung du và miền núi bắc bộ|duyên hải nam trung bộ|tây nguyên|đông nam bộ/i,
        /gió mùa đông bắc|gió mùa tây nam|khí hậu nhiệt đới ẩm gió mùa|địa hình đồi núi|cơ cấu dân số|đô thị hóa ở nước ta/i,
        /atlat địa lí|ngành công nghiệp khai thác|tỉ suất sinh|mật độ dân số/i
      ],
      weak: [
        /vĩ độ|kinh độ|bắc trung bộ|khí hậu|địa hình|khoáng sản|lãnh thổ việt nam|biển đông|quần đảo hoàng sa|quần đảo trường sa/i
      ]
    },
    {
      subject: 'eng',
      strong: [
        /choose the best answer|mark the letter\s*a,\s*b,\s*c,?\s*or\s*d|underlined part|primary stress|closest in meaning|opposite in meaning/i,
        /read the following passage|fill in the blank|pronunciation|rewrite the sentence|reported speech|passive voice|conditional sentence/i
      ],
      weak: [
        /\b(the|which|whose|although|because|however|therefore)\b.*\b(is|are|was|were|have|has|will|would)\b/i
      ]
    },
    {
      subject: 'ktpl',
      strong: [
        /sgk\s*(gd\s*)?ktpl|giáo dục kinh tế và pháp luật/i,
        /kinh tế thị trường|cung\s*[-–]\s*cầu|cạnh tranh trong kinh tế|lạm phát|thất nghiệp|ngân sách nhà nước|thuế giá trị gia tăng|thuế thu nhập/i,
        /mô hình sản xuất kinh doanh|đạo đức kinh doanh|văn hóa tiêu dùng|hiến pháp nước cộng hòa|quyền và nghĩa vụ công dân|bình đẳng trước pháp luật/i,
        /quyền bầu cử|quyền khiếu nại|tố cáo|hợp đồng lao động|bảo hiểm xã hội|hội nhập kinh tế quốc tế|tổ chức thương mại thế giới/i,
        /pháp luật quốc tế|công pháp quốc tế|hiệp định thương mại tự do/i
      ],
      weak: [
        /pháp luật|hiến pháp|tín dụng|ngân hàng|doanh nghiệp|kinh tế|người tiêu dùng|luật biển|unclos|vùng đặc quyền kinh tế|vùng lãnh hải/i
      ]
    },
    {
      subject: 'tech',
      strong: [
        /sgk\s*công\s*nghệ|công\s*nghệ\s*(6|7|8|9|10|11|12)/i,
        /động cơ đốt trong|trục khuỷu|pittông|xi-?lanh|hệ thống truyền lực/i,
        /mạch điện xoay chiều ba pha|máy biến áp ba pha|động cơ không đồng bộ|linh kiện điện tử|mạch điện tử số|cổng logic|điốt|diode|transistor|vi điều khiển/i,
        /bản vẽ kỹ thuật|hình chiếu vuông góc|hình chiếu trục đo|hình cắt|mặt cắt|gia công cơ khí|phương pháp đúc|hàn điện/i,
        /lắp đặt mạng điện trong nhà|aptomat|cầu dao|thiết bị đóng cắt|trồng trọt công nghệ cao|kỹ thuật trồng trọt|kỹ thuật chăn nuôi/i
      ],
      weak: [
        /công nghệ|kỹ thuật điện|kỹ thuật cơ khí|định hướng nghề nghiệp|mạng điện trong nhà/i
      ]
    },
    {
      subject: 'gdcd',
      strong: [
        /sgk\s*gdcd|giáo dục công dân\s*(6|7|8|9)/i,
        /tự hào về truyền thống|phòng, chống bạo lực học đường|phòng, chống tệ nạn xã hội|bảo vệ lẽ phải|tự lập|siêng năng, kiên trì|tôn trọng sự thật|lí tưởng sống/i
      ],
      weak: []
    },
    {
      subject: 'khtn',
      strong: [
        /sgk\s*khtn|khoa học tự nhiên\s*(6|7|8|9)/i
      ],
      weak: []
    },
    {
      subject: 'lsdl',
      strong: [
        /sgk\s*ls\s*&?\s*đl|lịch sử và địa lí\s*(6|7|8|9)/i
      ],
      weak: []
    }
  ];

  function normalizeSubjectForGradeCT2018(subject, grade) {
    const gr = Number(grade);
    if (gr >= 6 && gr <= 9) {
      if (subject === 'phy' || subject === 'chem' || subject === 'bio') return 'khtn';
      if (subject === 'hist' || subject === 'geo') return 'lsdl';
      if (subject === 'ktpl') return 'gdcd';
    }
    return subject;
  }

  function detectStrongSubjectSignal(q) {
    if (!q) return null;
    const parts = [
      q.content || '',
      q.solution || '',
      Array.isArray(q.options) ? q.options.join(' ') : '',
      Array.isArray(q.tfItems) ? q.tfItems.map(x => (x && x.text) || '').join(' ') : ''
    ];
    // Loại bỏ dấu $ để các cụm như "mặt phẳng tọa độ $Oxy$", "tam giác $ABC$", "diện tích $S$" khớp 100%
    const txt = parts.join(' ').replace(/\$/g, ' ').replace(/\s+/g, ' ');
    const mergedMap = new Map();
    for (const rule of SUBJECT_SIGNAL_RULES) {
      let sc = 0;
      let strongHits = 0;
      for (const rx of rule.strong) {
        if (rx.test(txt)) { sc += 4; strongHits++; }
      }
      for (const rx of rule.weak) {
        if (rx.test(txt)) sc += 1;
      }
      if (sc > 0) {
        const resolved = normalizeSubjectForGradeCT2018(rule.subject, q.grade);
        const prev = mergedMap.get(resolved) || { subject: resolved, score: 0, strongHits: 0 };
        prev.score += sc;
        prev.strongHits += strongHits;
        mergedMap.set(resolved, prev);
      }
    }
    const scores = Array.from(mergedMap.values());
    if (scores.length === 0) return null;
    scores.sort((a, b) => b.score - a.score);
    const top = scores[0];
    const second = scores[1] || { score: 0 };
    const confident = top.strongHits >= 1 && top.score >= second.score + 3;
    const curNorm = normalizeSubjectForGradeCT2018(q.subject || '', q.grade);
    const currentSubjectScore = (mergedMap.get(curNorm) && mergedMap.get(curNorm).score) || 0;
    return { subject: top.subject, score: top.score, confident, secondScore: second.score, currentSubjectScore };
  }

  async function classifyQuestionLevels(questions, subjectHint, gradeHint) {
    const allSubjIds = ExamApp.Presets.SUBJECTS.map(s => s.id);
    const hasSubjHint = ExamApp.Presets.isValidSubject(subjectHint);

    const unitLookup = new Map();
    const catalogBySubject = new Map();
    const allCatalogLines = [];
    allSubjIds.forEach(s => {
      const sLines = [];
      [6, 7, 8, 9, 10, 11, 12].forEach(g => {
        (ExamApp.Store.getCurriculumBySubjectGrade(s, g) || []).forEach(ch => {
          (ch.units || []).forEach(u => {
            const info = { subject: s, grade: g, chapterId: ch.id, unitId: u.id, unitName: u.name, chapterName: ch.name };
            unitLookup.set(u.id, info);
            const ln = `${s}|${g}|${ch.id}|${u.id}|${ch.name} -> ${u.name}`;
            sLines.push(ln);
            allCatalogLines.push(ln);
          });
        });
      });
      catalogBySubject.set(s, sLines);
    });

    const subjCodesList = allSubjIds.map(id => `"${id}" (${ExamApp.Presets.getSubjectName(id)})`).join(', ');
    const results = [];
    const CHUNK = 6;

    const runGroundedJson = async (prompt) => {
      if (typeof callGeminiJsonWithSearchFallback === 'function') {
        const res = await callGeminiJsonWithSearchFallback(prompt, { temperature: 0.05, maxOutputTokens: 16384 });
        return res && res.data;
      }
      return callGemini(prompt, true);
    };

    for (let start = 0; start < questions.length; start += CHUNK) {
      const slice = questions.slice(start, start + CHUNK);
      const sliceById = new Map(slice.map((q, idx) => [q.id || `tmp_${start + idx}`, q]));

      // Fast-path: nếu toàn bộ câu trong đợt đã có dấu hiệu chuyên ngành chắc chắn thuộc CÙNG 1 MÔN -> đi thẳng vào prompt chuyên môn của đúng môn đó (nhẹ hơn 8 lần, chính xác 100%, không bao giờ nhầm môn!)
      const sigsInSlice = slice.map(q => detectStrongSubjectSignal(q));
      const confidentSubjs = new Set(sigsInSlice.filter(s => s && s.confident).map(s => s.subject));
      const allConfidentSameSubj = sigsInSlice.every(s => s && s.confident) && confidentSubjs.size === 1;

      const phase1Map = new Map();
      const recheckBySubject = new Map();

      if (allConfidentSameSubj) {
        const lockedSubj = Array.from(confidentSubjs)[0];
        recheckBySubject.set(lockedSubj, slice.map((q, idx) => ({ id: q.id || `tmp_${start + idx}`, origQ: q, phase1: null })));
      } else {
        // KHÔNG truyền currentSubject / currentGrade cũ để tránh AI bị thiên lệch bởi nhãn gán nhầm trước đó!
        const batch = slice.map((q, idx) => ({
          id: q.id || `tmp_${start + idx}`,
          typeHint: q.type || 'mcq',
          content: String(q.content || '').slice(0, 550),
          options: Array.isArray(q.options) ? q.options.slice(0, 4).map(o => String(o || '').slice(0, 140)) : undefined,
          tfItems: Array.isArray(q.tfItems) ? q.tfItems.slice(0, 4).map(it => String((it && it.text) || '').slice(0, 140)) : undefined,
          answer: q.answer ? String(q.answer).slice(0, 100) : undefined,
          solution: q.solution ? String(q.solution).slice(0, 350) : undefined,
          hasRubric: Array.isArray(q.rubric) && q.rubric.length > 0
        }));

        const prompt = `Bạn là Hội đồng chuyên môn thẩm định đề thi Chương trình GDPT 2018 (Bộ sách giáo khoa thống nhất Kết nối tri thức với cuộc sống – KNTT) theo Công văn 7991/BGDĐT-GDTrH.

NHIỆM VỤ BẮT BUỘC — RÀ SOÁT TỪNG CÂU HỎI & ĐỐI CHIẾU THẬT KĨ VỚI SGK KNTT VÀ CÁC NGUỒN CHÍNH THỐNG TRÊN INTERNET:
Với MỖI câu hỏi trong danh sách dưới đây, bạn PHẢI đọc kĩ nội dung câu hỏi, các phương án và lời giải (nếu có), sau đó:
1. Xác định CHÍNH XÁC TUYỆT ĐỐI câu hỏi thuộc MÔN HỌC nào trong danh sách: ${subjCodesList}.
   - Ví dụ: câu có tọa độ Oxy/Oxyz, đường thẳng, khoảng cách, véctơ, tam giác ABC, định lí côsin/sin, công thức Heron, hàm số, đạo hàm, nguyên hàm, tích phân -> CHẮC CHẮN là "math" (Toán học), TUYỆT ĐỐI KHÔNG BAO GIỜ gán nhầm sang Địa lí ("geo"), KTPL ("ktpl") hay Công nghệ ("tech")!
   - Lưu ý cấp học GDPT 2018: Lớp 6–9 dùng "khtn" (Khoa học tự nhiên), "lsdl" (LS&ĐL), "gdcd" (GDCD); Lớp 10–12 dùng "phy" (Vật lí), "chem" (Hóa học), "bio" (Sinh học), "hist" (Lịch sử), "geo" (Địa lí), "ktpl" (GDKT&PL).
   - Đối chiếu kĩ kiến thức với Mục lục SGK thống nhất KNTT (và tìm kiếm xác minh trên các nguồn giáo dục chính thống nếu cần) để xác định đúng KHỐI LỚP (6–12), đúng CHƯƠNG và đúng BÀI HỌC.
2. Chọn "unitId" và "chapterId" KHỚP CHÍNH XÁC 100% một dòng trong Danh mục chương trình bên dưới và PHẢI thuộc đúng CÙNG MÔN "subject" & CÙNG LỚP "grade".
3. Xác định đúng "type" ("mcq" Nhiều lựa chọn | "tf" Đúng–Sai | "short" Trả lời ngắn | "essay" Tự luận).
4. Xác định đúng "level" chuẩn CV 7991:
   - "biet" (Nhận biết): nhận diện trực tiếp khái niệm, định nghĩa, công thức, tính chất cơ bản, đọc trực tiếp từ đề bài/hình vẽ.
   - "hieu" (Thông hiểu): giải thích bản chất, so sánh, suy luận 1–2 bước hoặc áp dụng trực tiếp công thức có biến đổi nhẹ.
   - "vd" (Vận dụng): tính toán nhiều bước, tổng hợp nhiều kiến thức, bài toán có tham số hoặc vận dụng giải quyết vấn đề thực tiễn.
5. Chọn "competency": mã năng lực đặc thù hợp lệ của ĐÚNG môn "subject" đó theo Thông tư 32/2018/TT-BGDĐT.
6. Ghi ngắn gọn "sgkRef": tên Môn, Lớp, Chương/Bài trong SGK KNTT đã đối chiếu để chứng minh độ chính xác.

Danh mục đầy đủ đơn vị kiến thức hợp lệ của TẤT CẢ các môn (subject|grade|chapterId|unitId|Tên chương -> Tên bài):
${allCatalogLines.join('\n')}

Danh sách câu hỏi cần kiểm dò & phân loại:
${JSON.stringify(batch)}

Trả về DUY NHẤT mảng JSON (cùng số phần tử, đúng id, không thêm chữ thừa):
[{"id": "...", "sgkRef": "Toán 10 - Chương VII - Bài 19: Phương trình đường thẳng", "subject": "...", "grade": 10, "type": "mcq|tf|short|essay", "chapterId": "...", "unitId": "...", "level": "biet|hieu|vd", "competency": "..."}]`;

        const arr = await runGroundedJson(prompt);
        if (Array.isArray(arr)) {
          arr.forEach(item => {
            if (!item || !item.id || !sliceById.has(item.id)) return;
            const origQ = sliceById.get(item.id);
            const aiSubjValid = ExamApp.Presets.isValidSubject(item.subject) ? item.subject : null;
            const rawUnitInfo = item.unitId ? unitLookup.get(item.unitId) : null;
            const unitMatchesSubj = Boolean(rawUnitInfo && (!aiSubjValid || rawUnitInfo.subject === aiSubjValid));
            const strongSig = detectStrongSubjectSignal(origQ);

            // Kiểm dò chéo theo từng môn: nếu AI trả về môn MÂU THUẪN với dấu hiệu chuyên ngành rõ ràng, hoặc unitId không thuộc môn đó -> đưa vào vòng kiểm dò riêng của đúng môn!
            const subjContradicted = Boolean(strongSig && strongSig.confident && aiSubjValid && strongSig.subject !== aiSubjValid);
            if (subjContradicted || !aiSubjValid || !unitMatchesSubj) {
              const targetSubj = subjContradicted
                ? strongSig.subject
                : (aiSubjValid || (strongSig && strongSig.subject) || (hasSubjHint ? subjectHint : 'math'));
              if (!recheckBySubject.has(targetSubj)) recheckBySubject.set(targetSubj, []);
              recheckBySubject.get(targetSubj).push({ id: item.id, origQ, phase1: item });
            } else {
              phase1Map.set(item.id, item);
            }
          });
        }
      }

      // VÒNG 2 — KIỂM DÒ ĐỘC LẬP THEO TỪNG MÔN HỌC (chỉ nạp duy nhất mục lục SGK KNTT của đúng môn đó để xếp bài & mức độ chính xác 100%)
      for (const [targetSubj, entries] of recheckBySubject.entries()) {
        const subjCatalog = catalogBySubject.get(targetSubj) || [];
        const subjName = ExamApp.Presets.getSubjectName(targetSubj);
        const recheckBatch = entries.map(e => ({
          id: e.id,
          typeHint: e.origQ.type || 'mcq',
          content: String(e.origQ.content || '').slice(0, 550),
          options: Array.isArray(e.origQ.options) ? e.origQ.options.slice(0, 4).map(o => String(o || '').slice(0, 140)) : undefined,
          tfItems: Array.isArray(e.origQ.tfItems) ? e.origQ.tfItems.slice(0, 4).map(it => String((it && it.text) || '').slice(0, 140)) : undefined,
          answer: e.origQ.answer ? String(e.origQ.answer).slice(0, 100) : undefined,
          solution: e.origQ.solution ? String(e.origQ.solution).slice(0, 350) : undefined
        }));

        const recheckPrompt = `Bạn là Tổ trưởng chuyên môn môn ${subjName} (Bộ SGK thống nhất Kết nối tri thức với cuộc sống – GDPT 2018).
Hãy kiểm dò lại THẬT KĨ từng câu hỏi môn ${subjName} dưới đây bằng cách đối chiếu trực tiếp với SGK KNTT và nguồn chính thống trên Internet, sau đó xếp chính xác tuyệt đối vào đúng Lớp (6–12), đúng Chương/Bài trong danh mục môn ${subjName}, đúng Mức độ (biet|hieu|vd) và đúng Mã năng lực môn ${subjName}.
BẮT BUỘC: "subject" PHẢI là "${targetSubj}", "unitId" và "chapterId" PHẢI lấy chính xác từ danh mục môn ${subjName} dưới đây!

Danh mục SGK KNTT môn ${subjName} (${targetSubj}|grade|chapterId|unitId|Tên chương -> Tên bài):
${subjCatalog.join('\n')}

Danh sách câu hỏi cần kiểm dò môn ${subjName}:
${JSON.stringify(recheckBatch)}

Trả về DUY NHẤT mảng JSON:
[{"id": "...", "subject": "${targetSubj}", "grade": 10, "type": "mcq|tf|short|essay", "chapterId": "...", "unitId": "...", "level": "biet|hieu|vd", "competency": "..."}]`;

        try {
          const reArr = await runGroundedJson(recheckPrompt);
          if (Array.isArray(reArr)) {
            reArr.forEach(rItem => {
              if (rItem && rItem.id && sliceById.has(rItem.id)) {
                rItem.subject = targetSubj;
                phase1Map.set(rItem.id, rItem);
              }
            });
          }
        } catch (reErr) {
          console.warn(`Per-subject recheck failed for ${targetSubj}:`, reErr && reErr.message ? reErr.message : reErr);
        }

        // Đảm bảo các câu chưa vào phase1Map vẫn được chốt đúng môn targetSubj (không bao giờ giữ nhãn sai)
        entries.forEach(e => {
          if (!phase1Map.has(e.id)) {
            phase1Map.set(e.id, Object.assign({}, e.phase1 || {}, { id: e.id, subject: targetSubj, unitId: '', chapterId: '' }));
          }
        });
      }

      slice.forEach((origQ, idx) => {
        const qId = origQ.id || `tmp_${start + idx}`;
        const item = phase1Map.get(qId);
        if (!item) return;

        const strongSig = detectStrongSubjectSignal(origQ);
        let aiSubjValid = ExamApp.Presets.isValidSubject(item.subject) ? item.subject : null;
        // Chốt chặn cuối cùng: tuyệt đối không cho phép gán sai môn khi có dấu hiệu chuyên ngành chắc chắn
        if (strongSig && strongSig.confident && aiSubjValid && strongSig.subject !== aiSubjValid) {
          aiSubjValid = strongSig.subject;
        }
        const rawUnitInfo = item.unitId ? unitLookup.get(item.unitId) : null;
        const unitInfo = (rawUnitInfo && (!aiSubjValid || rawUnitInfo.subject === aiSubjValid)) ? rawUnitInfo : null;
        const subj = aiSubjValid || (unitInfo ? unitInfo.subject : null);
        const grNum = Number(item.grade);
        const grade = unitInfo ? unitInfo.grade : (grNum >= 6 && grNum <= 12 ? grNum : null);
        let chapterId = unitInfo ? unitInfo.chapterId : null;
        let unitId = unitInfo ? unitInfo.unitId : null;

        // Nếu chưa có unitId khớp cùng môn -> tự tìm bài học gần nhất trong ĐÚNG (subj, grade)
        if (!unitId && subj && ExamApp.CloudBank && typeof ExamApp.CloudBank.autoClassifyQuestionForSharedBank === 'function') {
          const probeQ = Object.assign({}, origQ || {}, { subject: subj, grade: grade || (origQ && origQ.grade) || 10, chapterId: '', unitId: '' });
          const auto = ExamApp.CloudBank.autoClassifyQuestionForSharedBank(probeQ);
          if (auto && auto.prepared && auto.prepared.unitId) {
            const autoUnitInfo = unitLookup.get(auto.prepared.unitId);
            if (!autoUnitInfo || autoUnitInfo.subject === subj) {
              chapterId = auto.prepared.chapterId;
              unitId = auto.prepared.unitId;
            }
          }
        }

        const type = ['mcq', 'tf', 'short', 'essay'].includes(item.type) ? item.type : null;
        const level = ['biet', 'hieu', 'vd'].includes(item.level) ? item.level : null;
        const compList = ExamApp.Presets.getCompetenciesBySubject(subj || 'math');
        const compSet = new Set(compList.map(c => c.code));
        const competency = compSet.has(item.competency)
          ? item.competency
          : (subj && compList.length > 0 ? compList[0].code : null);
        if (level || unitId || subj || grade || type) {
          results.push({ id: qId, subject: subj, grade, type, chapterId, unitId, level, competency });
        }
      });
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

      const batchUnitIds = b.items.map(it => it && it.q && it.q.unitId).filter(Boolean);
      const sgkAnchor = buildSgkKnowledgeAnchor(m.subject, m.grade, batchUnitIds);

      const prompt = `Bạn là giáo viên giỏi môn ${subjLabel} lớp ${m.grade} (Trường PTDTNT tỉnh Tây Ninh), đang biên soạn ĐỀ TƯƠNG TỰ / ĐỀ DỰ PHÒNG chuẩn Chương trình GDPT 2018 & Công văn 7991/BGDĐT-GDTrH.

${sgkAnchor}

Hãy dựa vào từng câu hỏi mẫu dưới đây để sinh câu hỏi MỚI tương đương về kiến thức, dạng bài và độ khó, BÁM SÁT 100% HỒ SƠ CHUẨN BỘ SGK THỐNG NHẤT KNTT ở trên:
QUY TẮC BẮT BUỘC:
1. Thay đổi số liệu, hàm số, biểu thức hoặc bối cảnh thực tế so với câu mẫu (KHÔNG sao chép y nguyên đề cũ), nhưng TUYỆT ĐỐI giữ đúng phạm vi kiến thức, danh pháp IUPAC/thuật ngữ và kí hiệu chuẩn SGK KNTT lớp ${m.grade}.
2. Giữ ĐÚNG tuyệt đối: "slotIdx", "type", "chapterId", "unitId", đúng mức độ nhận thức ("level": "biet" | "hieu" | "vd"), và "competency" của từng câu mẫu. Với câu Đúng–Sai giữ đúng mức độ từng ý a, b, c, d.
3. Công thức toán/lí/hóa PHẢI viết chuẩn LaTeX bọc trong $...$ (ví dụ $\\\\frac{a}{b}$, $\\\\sqrt{x}$, $\\\\overrightarrow{AB}$, $\\\\widehat{ABC}$, $\\\\begin{cases}...\\\\end{cases}$). Trong chuỗi JSON nhớ dùng \`\\\\\` trước mọi lệnh LaTeX. Không dùng \\(...\\) hoặc \\[...\\], không để ký hiệu LaTeX trần ngoài $...$. Môn Tin học bọc code trong \`\`\`lang\\n...\\n\`\`\`.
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

      const arr = await callGemini(prompt, true, { temperature: 0.25, maxOutputTokens: 32768 });
      if (Array.isArray(arr)) {
        const batchDrafts = [];
        const batchSlotIdxList = [];
        arr.forEach((gen, gi) => {
          const origRef = b.items[gi];
          const sIdx = (gen && typeof gen.slotIdx === 'number') ? gen.slotIdx : (origRef ? origRef.slotIdx : gi);
          const refQ = (origData[b.type] || [])[sIdx] || (origRef && origRef.q) || {};
          if (!gen || !gen.content) return;

          const genHasInlineBbt = Boolean(ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.hasInlineVariationTable === 'function' && ExamApp.GraphBuilder.hasInlineVariationTable(gen.content || ''));
          let finalSvg = (genHasInlineBbt && refQ.svg && String(refQ.svg).includes('data-kind="bbt"')) ? '' : (refQ.svg || '');
          if (!genHasInlineBbt && gen.variationSpec && Array.isArray(gen.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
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

          batchSlotIdxList.push(sIdx);
          batchDrafts.push({
            subject: m.subject,
            grade: Number(m.grade),
            chapterId: refQ.chapterId || gen.chapterId || '',
            unitId: refQ.unitId || gen.unitId || '',
            type: b.type,
            level: refQ.level || gen.level || 'hieu',
            competency: refQ.competency || gen.competency || defaultComp,
            content: normalizeFieldWithSgk(String(gen.content).trim(), m.subject),
            options: b.type === 'mcq'
              ? (Array.isArray(gen.options) ? gen.options.map(o => normalizeFieldWithSgk(String(o || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, ''), m.subject)) : ['', '', '', ''])
              : undefined,
            answer: (b.type === 'mcq' || b.type === 'short')
              ? (b.type === 'mcq'
                ? String(gen.answer || 'A').trim().toUpperCase().replace(/^([A-D]).*$/, '$1')
                : normalizeFieldWithSgk(String(gen.answer || '').trim(), m.subject))
              : undefined,
            tfItems: b.type === 'tf'
              ? (Array.isArray(gen.tfItems)
                ? gen.tfItems.map(it => Object.assign({}, it, { text: normalizeFieldWithSgk(String((it && it.text) || '').replace(/^\s*[a-d][\.\)\:]\s+/i, ''), m.subject) }))
                : refQ.tfItems)
              : undefined,
            rubric: b.type === 'essay'
              ? (Array.isArray(gen.rubric) && gen.rubric.length > 0
                ? gen.rubric.map(r => Object.assign({}, r, { step: normalizeFieldWithSgk(r.step || '', m.subject) }))
                : undefined)
              : undefined,
            solution: normalizeFieldWithSgk(String(gen.solution || '').trim(), m.subject),
            svg: finalSvg,
            imageDataUrl: refQ.imageDataUrl || ''
          });
        });

        if (batchDrafts.length > 0) {
          if (typeof onProgress === 'function') {
            onProgress(bIdx + 1, batches.length, `${b.label} — 🛡️ Kiểm định vòng 2 (SGK KNTT & đáp án)...`);
          }
          const verifiedBatch = await verifyGeneratedQuestionsBatch(batchDrafts, { subject: m.subject, grade: Number(m.grade) });
          verifiedBatch.forEach((vq, idx) => {
            out[b.type][batchSlotIdxList[idx]] = vq;
          });
        }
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

NGUYÊN TẮC CỐ ĐỊNH BẮT BUỘC:
- TUYỆT ĐỐI KHÔNG đề xuất thay đổi Thiết lập (Tab 1) hay Ma trận (Tab 2) mà giáo viên đã cài đặt (giữ nguyên 100% số câu, tỉ lệ nhận thức, tỉ lệ TN–TL, danh sách bài học và phân bổ điểm).
- Chỉ bổ sung Yêu cầu cần đạt (YCCĐ) & mã năng lực còn thiếu ở Bảng đặc tả và góp ý điều chỉnh NỘI DUNG CÂU HỎI / ĐÁP ÁN sao cho khớp chặt với thiết lập và Ma trận ban đầu.

Hãy tìm kiếm và đối chiếu đúng Yêu cầu cần đạt (YCCĐ) chính thống trong Chương trình GDPT 2018 môn ${subjLabel} lớp ${m.grade} để gợi ý và hoàn thiện các cảnh báo/lỗi liên quan đến Đặc tả & câu hỏi sau đây.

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
    "Gợi ý điều chỉnh câu hỏi / đáp án / YCCĐ cụ thể sao cho phù hợp 100% với thiết lập và Ma trận ban đầu của giáo viên (không thay đổi Ma trận)"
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
      const sgkAnchor = buildSgkKnowledgeAnchor(subjId, grade, slice.map(q => q && q.unitId).filter(Boolean));
      const batch = slice.map((q, bIdx) => {
        const qId = q.id || `tmp_fix_${start + bIdx}`;
        const errs = detectErrs(q);
        const sgkOff = auditSgkComplianceOffline(q);
        return {
          id: qId,
          type: q.type,
          content: q.content || '',
          options: q.type === 'mcq' ? (q.options || []) : undefined,
          answer: q.answer,
          tfItems: q.type === 'tf' ? (q.tfItems || []) : undefined,
          rubric: q.type === 'essay' ? (q.rubric || []) : undefined,
          solution: q.solution || '',
          detectedFormulaErrors: errs.length > 0 ? errs.slice(0, 8).map(e => `${e.field}: ${e.message} (${e.expr})`) : undefined,
          detectedSgkWarnings: sgkOff.length > 0 ? sgkOff.map(w => w.message) : undefined
        };
      });

      const prompt = `Bạn là chuyên gia môn ${subjLabel} lớp ${grade}, hãy RÀ SOÁT VÀ CHUẨN HÓA toàn bộ công thức/kí hiệu (LaTeX chuẩn KaTeX & SGK GDPT 2018), danh pháp/thuật ngữ chuẩn bộ SGK thống nhất và đối chiếu tính khớp giữa đáp án với lời giải cho TẤT CẢ các câu hỏi dưới đây:

${sgkAnchor}

QUY TẮC BẮT BUỘC:
1. Sửa triệt để MỌI lệnh LaTeX bị lỗi hoặc không được KaTeX hỗ trợ (thường hiển thị chữ màu đỏ):
   - Sửa \`\\bvec{x}\`, \`\\bvec x\`, \`\\bvecb\`, \`\\vecb\` -> \`\\vec{b}\` (1 chữ cái) hoặc \`\\overrightarrow{AB}\` (2 chữ cái/tên đoạn thẳng).
   - Sửa \`\\tg\` -> \`\\tan\`, \`\\cotg\` -> \`\\cot\`, \`\\dint\` -> \`\\displaystyle\\int\`, \`\\heva{...}\` -> \`\\begin{cases}...\\end{cases}\`, \`\\hoac{...}\` -> \`\\left[\\begin{aligned}...\\end{aligned}\\right.\`, \`\\mathbbR\` -> \`\\mathbb{R}\`.
   - Sửa các lệnh bị thiếu dấu \`\\\` như \`rac{...}\` -> \`\\frac{...}\`, \`sqrt{...}\` -> \`\\sqrt{...}\`, \`ext{...}\` -> \`\\text{...}\`, \`overrightarrow{...}\` -> \`\\overrightarrow{...}\`, thiếu ngoặc \`{}\` hoặc thiếu dấu \`$\`.
   - Đặc biệt ưu tiên sửa toàn bộ các lỗi trong \`detectedFormulaErrors\` và \`detectedSgkWarnings\` (nếu có, ví dụ danh pháp hóa học cũ CT 2006 -> IUPAC tiếng Anh chuẩn KNTT 2018, ADN/ARN -> DNA/RNA).
2. Xóa bỏ các cụm ghi chú lặp/tự sửa thừa bị sinh lỗi trong đề (ví dụ: \`và \\bvecb = (-2; 4; 1) (hoặc $\\vec{b} = (-2; 4; 1)$)\` -> sửa gọn thành \`và $\\vec{b} = (-2; 4; 1)$\`).
3. Mọi công thức toán học, tọa độ, vectơ, phương trình PHẢI bọc chuẩn trong cặp \`$...$\` (hoặc \`$$...$$\` trên dòng riêng cho công thức dài). TUYỆT ĐỐI KHÔNG lồng dấu \`$\` vào bên trong \`$$...$$\`, KHÔNG mở bằng \`$$\` rồi đóng bằng 1 dấu \`$\`, KHÔNG để chữ tiếng Việt dính bên trong \`$...$\` hoặc \`$$...$$\`, và đảm bảo tổng số dấu \`$\` luôn chẵn hợp lệ (tọa độ dùng dấu chấm phẩy \`(1; -2; 3)\`; trong JSON escape hai dấu gạch chéo ngược \`\\\\\`).
4. Tự giải kiểm tra lại tính khớp 100% giữa đáp án và lời giải theo SGK KNTT; KHÔNG làm thay đổi ý nghĩa đề gốc trừ khi sửa lỗi sai đáp án/công thức/danh pháp SGK.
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

      const rawResp = await callGemini(prompt, true, { temperature: 0.1, maxOutputTokens: 32768 });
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

      // Kiểm tra cứng chuẩn bộ SGK thống nhất KNTT & mâu thuẫn đáp án–lời giải (100% offline)
      auditSgkComplianceOffline(q).forEach(it => {
        if (it.severity === 'major') markMajor(it.message);
        else markMinor(it.message);
      });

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

      if (ExamApp.GraphBuilder && q.svg && String(q.svg).includes('data-kind="bbt"')) {
        if (typeof ExamApp.GraphBuilder.isDuplicateBbtVisual === 'function' && ExamApp.GraphBuilder.isDuplicateBbtVisual(q)) {
          markMajor('Câu hỏi bị lặp 2 Bảng biến thiên (vừa có bảng trong nội dung vừa có ảnh SVG đính kèm).');
          fixed.svg = '';
        } else if (typeof ExamApp.GraphBuilder.inspectBbtSvg === 'function') {
          const bbtChk = ExamApp.GraphBuilder.inspectBbtSvg(q.svg);
          if (!bbtChk.valid) {
            markMajor(`Bảng biến thiên SVG bị sai toán học: ${bbtChk.issues[0] || 'dấu đạo hàm/mũi tên mâu thuẫn'}`);
            if (bbtChk.repairedSvg) fixed.svg = bbtChk.repairedSvg;
          }
        }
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
- Kiểm tra chặt chẽ điều kiện xác định, giả thiết bài toán (không thiếu điều kiện, không mâu thuẫn dữ kiện, không vượt quá YCCĐ lớp ${o.grade || 12} trong bộ SGK thống nhất KNTT).
- **ĐỐI CHIẾU CHẶT MA TRẬN – ĐẶC TẢ**: Nếu phần tử có trường \`matrixSpec\` (gồm \`unitName\`, \`level\`, \`competency\`, \`yccd\`, \`tfLevels\`, \`mismatchReason\`), PHẢI kiểm tra câu hỏi có khớp đúng Bài học, Mức độ nhận thức (Biết/Hiểu/Vận dụng) và YCCĐ yêu cầu hay không. Nếu câu hiện tại bị lệch Bài học / sai Mức độ / lệch YCCĐ (\`mismatchReason\` không rỗng hoặc nội dung không thuộc \`matrixSpec.unitName\`), PHẢI viết lại / đề xuất câu hỏi thay thế trong \`fixed\` sao cho **100% chuẩn xác về chuyên môn, bám sát SGK thống nhất KNTT VÀ khớp chặt \`matrixSpec\`** (đúng bài học, đúng mức độ, đúng YCCĐ và đúng phân tầng 4 ý Đ/S nếu có).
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
      const primarySubj = batchSubjs[0] || o.subject || 'math';
      const primaryGrade = Number(o.grade || (slice[0] && slice[0].grade) || 12);
      const primarySubjInfo = ExamApp.Presets.getSubjectInfo(primarySubj);
      const batchUnitIds = slice.map(q => (q && ((q._slotReq && q._slotReq.unitId) || q.unitId)) || '').filter(Boolean);
      const sgkAnchor = buildSgkKnowledgeAnchor(primarySubj, primaryGrade, batchUnitIds);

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
   - Đảm bảo ngữ liệu, sự kiện lịch sử, số liệu địa lí, kiến thức pháp luật, ngữ pháp/từ vựng Tiếng Anh hoặc trích dẫn Ngữ văn hoàn toàn chính xác, khách quan theo đúng SGK KNTT.
   - KHÔNG lặp tiền tố "A.", "B.", "C.", "D." trong \`options\` và KHÔNG lặp "a)", "b)", "c)", "d)" trong \`tfItems[i].text\`.
   - Nếu có bảng số liệu, trình bày bằng bảng Markdown sạch đẹp.
3. **Hình vẽ minh họa**: Luôn để \`"variationSpec": null, "graphSpec": null, "solidSpec": null\` trừ khi câu thực sự yêu cầu đồ thị.`;

      const prompt = `Bạn là Tổ trưởng chuyên môn (${primarySubjInfo ? primarySubjInfo.defaultGroup : 'Tổ chuyên môn'} – môn ${batchSubjNames}) phản biện & chuẩn hóa câu hỏi theo Chương trình GDPT 2018 (bộ SGK thống nhất Kết nối tri thức với cuộc sống) kết hợp kiểm chứng nguồn chính thống trên Internet cho kiến thức nâng cao ngoài SGK.${origExamCtx}

${sgkAnchor}

Hãy kiểm tra TOÀN DIỆN từng câu hỏi dưới đây (đối chiếu thật kĩ kiến thức trong **HỒ SƠ CHUẨN BỘ SGK THỐNG NHẤT & NGUỒN CHÍNH THỐNG** ở trên, độ khớp Ma trận – Đặc tả, đáp án, lời giải và chuẩn trình bày):

YÊU CẦU RÀ SOÁT & ĐIỀU CHỈNH:
1. **Kiểm tra tính đúng/sai chuyên môn, đối chiếu SGK thống nhất KNTT & kiểm chứng kiến thức nâng cao từ nguồn chính thống Internet (${batchSubjNames})**:
   - Tự giải/kiểm chứng ĐỘC LẬP từng câu. Kiểm tra đề bài có đủ dữ kiện và chặt chẽ chưa, có dùng đúng danh pháp/thuật ngữ chuẩn CT GDPT 2018 không.
   - Phân định rõ phạm vi kiến thức vào \`"knowledgeScope"\`:
     + \`"sgk"\`: câu hỏi thuộc chuẩn **SGK KNTT Lớp ${primaryGrade}** (đúng YCCĐ & mục lục KNTT).
     + \`"advanced_verified"\`: câu hỏi chứa **kiến thức nâng cao / chuyên đề / Vận dụng cao / ngữ liệu hoặc số liệu thực tế ngoài SGK cơ bản** NHƯNG đã dùng tìm kiếm web kiểm tra thật kĩ và **xác minh chính xác 100% theo nguồn chính thống trên Internet** (ghi rõ nguồn chính thống vào \`"officialSources"\`, KHÔNG coi là sai chỉ vì vượt SGK cơ bản).
     + \`"unverified"\`: câu hỏi có kiến thức sai lệch, số liệu/sự kiện không khớp nguồn chính thống, lỗi danh pháp cũ CT 2006 hoặc dữ kiện mâu thuẫn (PHẢI sửa lại cho chuẩn xác trong \`"fixed"\`).
   - Kiểm tra đáp án "answer" (NLC / TLN) có đúng không, từng mệnh đề "tfItems[i].correct" có khớp kiến thức/giải thích không, hướng dẫn chấm "rubric" (bội số 0,25đ) có hợp lí không.
   - Nếu có \`matrixSpec\` mà câu bị lệch bài học / sai mức độ / lệch YCCĐ thì PHẢI điều chỉnh hoặc viết câu mới trong \`fixed\` khớp hoàn toàn với \`matrixSpec\` & SGK KNTT, nêu rõ lý do trong \`issues\`.
   - Ghi rõ Chương/Bài trong SGK KNTT (hoặc Chuyên đề nâng cao + tên nguồn chính thống) vào \`"textbookRef"\`.
${mathFormulaGuide}
4. Nếu câu hỏi đã hoàn toàn chính xác (thuộc SGK KNTT hoặc kiến thức nâng cao đã kiểm chứng nguồn chính thống Internet), khớp Ma trận – Đặc tả và trình bày chuẩn thì ghi \`"status": "ok", "severity": "none", "sgkAligned": true, "issues": [], "fixed": null\`. Chỉ điền \`fixed\` khi cần sửa.

Danh sách câu hỏi cần rà soát:
${JSON.stringify(payload)}

Trả về DUY NHẤT mảng JSON (cùng số phần tử, đúng thứ tự):
[
  {
    "id": "...",
    "status": "ok|needs_fix",
    "severity": "none|minor|major",
    "sgkAligned": true,
    "knowledgeScope": "sgk|advanced_verified|unverified",
    "textbookRef": "Chương / Bài trong SGK KNTT Lớp ${primaryGrade} (hoặc Chuyên đề nâng cao + nguồn chính thống)",
    "officialSources": ["Tên nguồn chính thống đã đối chiếu trên Internet (nếu là kiến thức nâng cao/số liệu thực tế)"],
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

      const { data: arr, grounding } = await callGeminiJsonWithSearchFallback(prompt, { temperature: 0.1, maxOutputTokens: 32768 });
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

            const fixedHasInlineBbt = Boolean(ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.hasInlineVariationTable === 'function' && ExamApp.GraphBuilder.hasInlineVariationTable(fixed.content !== undefined ? fixed.content : (origQ.content || '')));
            if (fixedHasInlineBbt && origQ.svg && String(origQ.svg).includes('data-kind="bbt"')) {
              fixed.svg = '';
            } else if (!fixedHasInlineBbt && fixed.variationSpec && Array.isArray(fixed.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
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
          const rawScope = item.knowledgeScope;
          const knowledgeScope = ['sgk', 'advanced_verified', 'unverified'].includes(rawScope)
            ? rawScope
            : (item.sgkAligned === false ? 'unverified' : 'sgk');
          const sgkAligned = knowledgeScope === 'unverified' ? false : (item.sgkAligned !== false || knowledgeScope === 'advanced_verified');
          const textbookRef = item.textbookRef ? String(item.textbookRef).trim() : '';
          const officialSources = mergeOfficialSources(item.officialSources, grounding && grounding.sources);
          const needsFix = hasChange || knowledgeScope === 'unverified' || !sgkAligned || item.status === 'needs_fix';
          const resItem = {
            id: item.id,
            status: needsFix ? 'needs_fix' : 'ok',
            severity: needsFix ? (item.severity === 'major' || knowledgeScope === 'unverified' || !sgkAligned ? 'major' : 'minor') : 'none',
            sgkAligned,
            knowledgeScope,
            textbookRef,
            officialSources,
            usedWebGrounding: Boolean(grounding && grounding.usedSearch),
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

    const subjInfoForGrp = ExamApp.Presets.getSubjectInfo ? ExamApp.Presets.getSubjectInfo(m.subject) : null;
    const groupLabel = m.group || (subjInfoForGrp && subjInfoForGrp.defaultGroup) || 'Tổ chuyên môn';
    const prompt = `Bạn là Tổ trưởng chuyên môn (${groupLabel} – Trường PTDTNT tỉnh Tây Ninh).
TRƯỚC KHI gợi ý ma trận, hãy dùng tìm kiếm web tham khảo các ĐỀ KIỂM TRA và MA TRẬN ĐỀ KIỂM TRA THẬT trên Internet của các trường THPT/THCS và Sở GD&ĐT Việt Nam theo Chương trình GDPT 2018 (SGK Kết nối tri thức với cuộc sống & Công văn 7991/BGDĐT-GDTrH) cho kì kiểm tra sau:
- Môn: ${subjLabel} – Lớp ${m.grade}
- Kì kiểm tra: ${m.examType || semText} (${semText}), Thời gian làm bài: ${m.duration || 90} phút
- Cấu trúc đề đã thiết lập ở Tab 1:
  + Nhiều lựa chọn (NLC): ${mt.mcqCount} câu (${w.mcq}đ/câu)
  + Đúng – Sai: ${mt.tfCount} câu (= ${mt.tfCount * 4} ý, ${w.tf}đ/ý)
  + Trả lời ngắn (TLN): ${mt.shortCount} câu (${w.short}đ/câu)
  + Tự luận: ${mt.essayCount} câu (${w.essayDefault}đ/câu mặc định)
- Tỉ lệ nhận thức mục tiêu BẮT BUỘC CHÍNH XÁC: ${target.biet}% Biết (${((Number(target.biet) || 40) / 10).toFixed(2)}đ) – ${target.hieu}% Hiểu (${((Number(target.hieu) || 30) / 10).toFixed(2)}đ) – ${target.vd}% Vận dụng (${((Number(target.vd) || 30) / 10).toFixed(2)}đ, chia hợp lí giữa VDT và VDC, không để VDC = 0 nếu VD ≥ 1,0đ) trên tổng 10,0 điểm.

Danh sách ${rows.length} nội dung/bài học đã chọn BẮT BUỘC phải có mặt trong Ma trận:
${unitLines}

QUY TẮC BẮT BUỘC KHI GỢI Ý:
1. RẢI ĐỀU toàn bộ ${mt.mcqCount + mt.tfCount + mt.shortCount + mt.essayCount} câu hỏi ra TẤT CẢ ${rows.length} bài học đã chọn trên — tuyệt đối KHÔNG bỏ trống bài nào bằng 0 câu nếu tổng số câu hỏi ≥ số bài học; đồng thời có thể tăng nhẹ trọng số (từ 0.7 đến 1.5 lần) ở các bài trọng tâm thường ra thi trong đề của các trường.
2. Tổng số câu từng dạng thức trong mảng "rows" phải KHỚP ĐÚNG cấu trúc Tab 1 (${mt.mcqCount} NLC, ${mt.tfCount * 4} ý Đ/S chia thành các cụm 4 ý phân tầng từ 2 mức độ trở lên trên bài học, ${mt.shortCount} TLN, ${mt.essayCount} Tự luận) và ĐẠT CHÍNH XÁC ĐÚNG tỉ lệ ${target.biet}%–${target.hieu}%–${target.vd}% trên thang 10,0đ (không sai lệch).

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

    const sgkAnchor = buildSgkKnowledgeAnchor(subject, grade, slots.map(s => s && s.unitId).filter(Boolean));
    const matrixRule = strictSpec
      ? `2. **BẮT BUỘC KHỚP CHẶT 100% MA TRẬN – BẢNG ĐẶC TẢ**: PHẢI giữ nguyên chính xác "type", "chapterId", "unitId", "level", "competency" (và đúng mức độ 4 ý Đ/S nếu có) của vị trí gốc; nội dung câu hỏi phải kiểm tra đúng Bài học (\`unitName\`) và Yêu cầu cần đạt (\`YCCĐ Đặc tả\`) đã nêu. KHÔNG tự ý đổi sang bài học hoặc mức độ khác.`
      : `2. Giữ đúng dạng câu hỏi ("type": mcq|tf|short|essay). Ưu tiên giữ đúng "unitId", "chapterId", "level", "competency" và YCCĐ của vị trí gốc; chỉ đổi sang "unitId"/"chapterId" khác trong khung CT 2018 bên dưới nếu cần đa dạng hóa bài học (khi đó ghi rõ lý do trong "matrixNote").`;

    const prompt = `Bạn là tổ trưởng chuyên môn giỏi môn ${subjLabel} lớp ${grade}, đang soạn & thẩm định đề kiểm tra theo Công văn 7991/BGDĐT-GDTrH cho Trường PTDTNT tỉnh Tây Ninh.

${sgkAnchor}

Trong đề/ngân hàng vừa phát hiện các câu hỏi cần thay thế (do TRÙNG nội dung hoặc LỆCH MA TRẬN – ĐẶC TẢ). Hãy sáng tạo câu hỏi MỚI HOÀN TOÀN, chuẩn xác chuyên môn và BÁM SÁT 100% BỘ SÁCH GIÁO KHOA THỐNG NHẤT KNTT ở trên để thay thế cho từng vị trí bên dưới:

YÊU CẦU BẮT BUỘC:
1. Mỗi câu thay thế PHẢI khác hẳn ý tưởng, biểu thức, số liệu, ngữ cảnh so với "Nội dung câu cũ cần thay" và KHÔNG trùng với bất kỳ câu nào trong danh sách "CÁC CÂU ĐÃ CÓ" bên dưới.
${matrixRule}
3. TUYỆT ĐỐI tuân thủ quy chuẩn bộ SGK thống nhất KNTT lớp ${grade} (đúng danh pháp IUPAC/thuật ngữ CT 2018, không dùng kiến thức đã lược bỏ CT 2006 hay vượt YCCĐ). Với môn Toán/Lí/Hóa/KHTN: mọi công thức, kí hiệu PHẢI bọc chuẩn trong cặp $...$ (trong chuỗi JSON dùng hai dấu gạch chéo ngược \`\\\\\`, không dùng \\(...\\) hay \\[...\\]). Nếu có bảng số liệu thì dùng bảng Markdown chuẩn.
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
    "matrixNote": "Ghi chú ngắn gọn xác nhận khớp Ma trận – Đặc tả & SGK KNTT",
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

    const arr = await callGemini(prompt, true, { temperature: 0.25, maxOutputTokens: 32768 });
    if (!Array.isArray(arr)) return [];

    const draftReplacements = arr.map((gq, idx) => {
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
      q.content = normalizeFieldWithSgk(q.content || '', subject);
      if (q.type === 'mcq') {
        q.options = Array.isArray(q.options) && q.options.length === 4
          ? q.options.map(o => normalizeFieldWithSgk(String(o || '').replace(/^[A-D][\.\)\:]\s*/i, '').trim(), subject))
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
            text: normalizeFieldWithSgk(String(it.text || `Ý ${String.fromCharCode(97 + i)}`).replace(/^[a-d][\.\)\:]\s*/i, '').trim(), subject),
            correct: Boolean(it.correct),
            level: ['biet', 'hieu', 'vd'].includes(it.level) ? it.level : defLvs[i]
          };
        });
        delete q.options;
        delete q.answer;
        delete q.rubric;
      } else if (q.type === 'short') {
        q.answer = normalizeFieldWithSgk(String(q.answer !== undefined ? q.answer : ''), subject).trim();
        delete q.options;
        delete q.tfItems;
        delete q.rubric;
      } else {
        q.rubric = Array.isArray(q.rubric) && q.rubric.length > 0
          ? q.rubric.slice(0, 10).map(r => ({
              step: normalizeFieldWithSgk(String((r && r.step) || ''), subject).trim(),
              point: Number(r && r.point) >= 0 ? Number(r.point) : 0.25
            })).filter(r => r.step)
          : [{ step: 'Trình bày lời giải đúng và kết luận chính xác', point: essayPt }];
        delete q.options;
        delete q.tfItems;
        delete q.answer;
      }
      q.solution = normalizeFieldWithSgk(q.solution || '', subject);

      const hasInlineBbt = Boolean(ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.hasInlineVariationTable === 'function' && ExamApp.GraphBuilder.hasInlineVariationTable(q.content || ''));
      if (!hasInlineBbt && q.variationSpec && Array.isArray(q.variationSpec.x) && ExamApp.GraphBuilder && ExamApp.GraphBuilder.buildVariationTableSvg) {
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

    // Vòng 2 bắt buộc: Tự thẩm định độc lập đáp án, lời giải và đối chiếu SGK KNTT
    return verifyGeneratedQuestionsBatch(draftReplacements, { subject, grade });
  }

  async function verifySingleQuestionWithAI(question) {
    if (!question || typeof question !== 'object') {
      throw new Error('Không có dữ liệu câu hỏi để kiểm tra.');
    }
    const subjId = (question.subject && ExamApp.Presets.isValidSubject(question.subject)) ? question.subject : 'math';
    const subjLabel = ExamApp.Presets.getSubjectName(subjId);
    const bookName = ExamApp.Presets.getSubjectBookName(subjId);
    const grade = Number(question.grade) || 12;
    const detectErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
      ? ExamApp.MathRenderer.detectQuestionLatexErrors
      : () => [];
    const localLatexErrs = detectErrs(question);
    const offlineSgkIssues = auditSgkComplianceOffline(question);
    const sgkAnchor = buildSgkKnowledgeAnchor(subjId, grade, question.unitId ? [question.unitId] : []);

    const payload = {
      subject: subjLabel,
      bookName,
      grade,
      unitId: question.unitId || '',
      type: question.type || 'mcq',
      level: question.level || 'hieu',
      competency: question.competency || '',
      content: question.content || '',
      options: question.type === 'mcq' ? (question.options || []) : undefined,
      answer: (question.type === 'mcq' || question.type === 'short') ? (question.answer || '') : undefined,
      tfItems: question.type === 'tf' ? (question.tfItems || []) : undefined,
      rubric: question.type === 'essay' ? (question.rubric || []) : undefined,
      solution: question.solution || '',
      detectedLatexErrors: localLatexErrs.length > 0 ? localLatexErrs.map(e => `${e.field}: ${e.message} (${e.expr})`) : [],
      detectedSgkWarnings: offlineSgkIssues.map(it => it.message)
    };

    const prompt = `Bạn là CHỦ TỊCH HỘI ĐỒNG THẨM ĐỊNH môn ${subjLabel} lớp ${grade} (Chương trình GDPT 2018 – Bộ SGK thống nhất ${bookName}, CV 7991).
Hãy dùng tìm kiếm web đối chiếu nguồn chính thống và TỰ GIẢI LẠI TỪ ĐẦU (tuyệt đối không tin mặc định vào đáp án hay lời giải sẵn có) để kiểm định TOÀN DIỆN câu hỏi dưới đây:

${sgkAnchor}

6 HẠNG MỤC BẮT BUỘC PHẢI KIỂM TRA THẬT KĨ:
1. "textbook" (Đối chiếu Bộ SGK thống nhất ${bookName} Lớp ${grade} & phân loại phạm vi):
   - Xác định câu hỏi nằm trong **SGK cơ bản KNTT Lớp ${grade}** (\`"knowledgeScope": "sgk"\`) hay có **kiến thức nâng cao / chuyên đề / Vận dụng cao / ngữ liệu hoặc số liệu mở rộng ngoài SGK cơ bản**.
   - Nếu thuộc SGK cơ bản: đối chiếu chặt khái niệm, định nghĩa, định lí, danh pháp (Hóa học IUPAC tiếng Anh, Sinh học DNA/RNA/gene/allele), số liệu/sự kiện theo đúng **${bookName} Lớp ${grade}**.
   - Chỉ rõ Chương/Bài trong SGK KNTT (hoặc Chuyên đề nâng cao) vào \`"textbookRef"\`.
2. "advancedSources" (Kiểm chứng nguồn chính thống trên Internet cho kiến thức nâng cao ngoài SGK):
   - NẾU câu hỏi có nội dung nâng cao, chuyên đề học tập, đề thi HSG, ngữ liệu ngoài SGK (CV 3175), trích dẫn tác phẩm, số liệu thống kê thực tế hoặc điều luật hiện hành: **BẮT BUỘC tra cứu & kiểm tra thật kĩ từ các nguồn chính thống trên Internet** (Bộ GD&ĐT, NXB GDVN, sách Chuyên đề KNTT, Tổng cục Thống kê, CSDL Văn bản pháp luật vbpl.vn, IUPAC/CODATA/NIST, Oxford/Cambridge, tài liệu học thuật chuẩn).
   - Nếu xác minh chính xác 100% theo nguồn chính thống → đặt \`"knowledgeScope": "advanced_verified"\`, \`"advancedSources": {"ok": true, "note": "Đã kiểm chứng chính xác từ nguồn chính thống: ..."}\` và liệt kê rõ nguồn vào \`"officialSources"\`.
   - Nếu có chi tiết sai lệch, số liệu cũ/sai, trích dẫn bịa đặt hoặc không thể xác minh trên nguồn chính thống → đặt \`"knowledgeScope": "unverified"\`, \`"advancedSources": {"ok": false, "note": "Phát hiện sai lệch so với nguồn chính thống: ..."}\` và sửa chuẩn trong \`"fixed"\`.
   - Nếu câu hoàn toàn nằm trong SGK cơ bản KNTT → ghi \`"advancedSources": {"ok": true, "note": "Kiến thức nằm trong SGK chuẩn KNTT Lớp ${grade}, không có nội dung nâng cao ngoài SGK."}\`.
3. "stem" (Đề bài): Giả thiết có đầy đủ, chặt chẽ, rõ ràng, không mâu thuẫn, không thiếu điều kiện xác định không?
4. "answer" (Đáp án):
   - Nếu "mcq": tự tính/giải lại từ đầu và đối chiếu đáp án A/B/C/D; kiểm tra xem có đúng 1 phương án đúng duy nhất và 3 phương án nhiễu đều sai không.
   - Nếu "tf": tự giải và kiểm định ĐỘC LẬP từng mệnh đề a), b), c), d) xem Đúng/Sai đã chính xác chưa.
   - Nếu "short": tự tính kết quả cuối cùng, kiểm tra quy tắc làm tròn và định dạng đáp số.
   - Nếu "essay": kiểm tra tính hợp lí và phân bổ điểm (bội số 0,25đ) của biểu điểm hướng dẫn chấm.
5. "solution" (Lời giải chi tiết): Kiểm tra từng phép tính, dấu, lập luận, kết luận trong lời giải; nếu lời giải thiếu hoặc có bước sai, viết lại lời giải chuẩn mực (mỗi ý a, b, c, d trên một dòng riêng cho câu Đúng–Sai).
6. "formula" (Công thức & Kí hiệu chuẩn SGK): Kiểm tra và sửa mọi lỗi hiển thị LaTeX/KaTeX (như \`\\bvec\`, \`\\tg\`, \`\\hoac\`, thiếu \`$\`, thiếu \`\\\`, tọa độ dùng dấu \`;\` như \`(1; -2; 3)\`) hoặc danh pháp cũ.

Dữ liệu câu hỏi cần kiểm định:
${JSON.stringify(payload)}

Trả về DUY NHẤT 1 đối tượng JSON (không kèm văn bản thừa ngoài JSON):
{
  "status": "ok | warning | error",
  "knowledgeScope": "sgk | advanced_verified | unverified",
  "summary": "1–2 câu tóm tắt kết luận kiểm định rõ ràng",
  "textbookRef": "Tên Chương / Bài cụ thể trong ${bookName} Lớp ${grade} (hoặc Chuyên đề nâng cao + nguồn chính thống)",
  "officialSources": ["Tên cơ quan / tài liệu chính thống đã đối chiếu (đặc biệt khi có kiến thức nâng cao ngoài SGK)"],
  "checks": {
    "textbook": { "ok": true, "note": "Kết quả đối chiếu kiến thức & YCCĐ với ${bookName} Lớp ${grade}" },
    "advancedSources": { "ok": true, "note": "Kết quả kiểm chứng từ nguồn chính thống trên Internet đối với nội dung nâng cao ngoài SGK" },
    "stem": { "ok": true, "note": "Nhận xét ngắn gọn về đề bài" },
    "answer": { "ok": true, "note": "Kết quả tự giải lại & đối chiếu đáp án" },
    "solution": { "ok": true, "note": "Nhận xét độ chính xác từng bước lời giải" },
    "formula": { "ok": true, "note": "Nhận xét hiển thị công thức LaTeX/kí hiệu SGK" }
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

    const { data: res, grounding } = await callGeminiJsonWithSearchFallback(prompt, {
      temperature: 0.1,
      maxOutputTokens: 16384
    });
    if (!res || typeof res !== 'object') {
      throw new Error('AI không trả về kết quả kiểm định hợp lệ.');
    }

    const checks = res.checks && typeof res.checks === 'object' ? res.checks : {};
    const normCheck = (c, fallback) => ({
      ok: c && typeof c.ok === 'boolean' ? c.ok : true,
      note: String((c && c.note) || fallback || '').trim()
    });
    const rawScope = res.knowledgeScope;
    const knowledgeScope = ['sgk', 'advanced_verified', 'unverified'].includes(rawScope)
      ? rawScope
      : (checks.textbook && checks.textbook.ok === false ? 'unverified' : 'sgk');

    const cleanChecks = {
      textbook: normCheck(checks.textbook, `Phù hợp chuẩn ${bookName} Lớp ${grade}.`),
      advancedSources: normCheck(
        checks.advancedSources,
        knowledgeScope === 'advanced_verified'
          ? 'Đã kiểm chứng nội dung nâng cao ngoài SGK theo nguồn học thuật chính thống.'
          : `Nội dung thuộc phạm vi SGK chuẩn ${bookName} Lớp ${grade}.`
      ),
      stem: normCheck(checks.stem, 'Đề bài rõ ràng, đủ giả thiết.'),
      answer: normCheck(checks.answer, 'Đáp án khớp với kết quả tính toán.'),
      solution: normCheck(checks.solution, 'Lời giải chi tiết và chính xác.'),
      formula: normCheck(checks.formula, localLatexErrs.length > 0 ? `Phát hiện ${localLatexErrs.length} lỗi cú pháp KaTeX.` : 'Công thức & kí hiệu hiển thị chuẩn SGK.')
    };
    if (localLatexErrs.length > 0) cleanChecks.formula.ok = false;

    const issues = Array.isArray(res.issues) ? res.issues.map(x => String(x || '').trim()).filter(Boolean) : [];
    localLatexErrs.forEach(e => {
      const msg = `Lỗi công thức KaTeX (${e.field}): ${e.message}`;
      if (!issues.some(it => it.includes(e.expr))) issues.push(msg);
    });
    offlineSgkIssues.forEach(it => {
      // Nếu AI đã xác minh đây là câu nâng cao ngoài SGK chuẩn xác theo nguồn chính thống, không coi cảnh báo mở rộng ngoài SGK là lỗi
      if (knowledgeScope === 'advanced_verified' && (it.code === 'OUT_OF_KNTT_MATH' || it.code === 'OUT_OF_CT2018' || it.code === 'UNIT_GRADE_MISMATCH')) {
        return;
      }
      if (it.severity === 'major') {
        if (it.code === 'MCQ_ANSWER_SOLUTION_CONFLICT') cleanChecks.answer.ok = false;
        else cleanChecks.textbook.ok = false;
      }
      if (!issues.some(x => x.includes(it.message.slice(0, 32)))) {
        issues.push(it.message);
      }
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

    // Kiểm tra hình vẽ Bảng biến thiên đính kèm (phát hiện BBT bị trùng lặp 2 bảng hoặc sai dấu/chiều mũi tên toán học)
    if (ExamApp.GraphBuilder && question.svg && String(question.svg).includes('data-kind="bbt"')) {
      if (typeof ExamApp.GraphBuilder.isDuplicateBbtVisual === 'function' && ExamApp.GraphBuilder.isDuplicateBbtVisual(question)) {
        cleanChecks.stem.ok = false;
        cleanChecks.stem.note = 'Đề bài đang bị lặp 2 Bảng biến thiên (vừa có bảng trong nội dung vừa có ảnh SVG đính kèm). Bấm "Áp dụng bản sửa" để gỡ bảng lặp.';
        issues.push('Đề bài bị lặp 2 Bảng biến thiên (vừa có bảng trong nội dung vừa có ảnh SVG đính kèm).');
        cleanFixed.svg = '';
      } else if (typeof ExamApp.GraphBuilder.inspectBbtSvg === 'function') {
        const bbtChk = ExamApp.GraphBuilder.inspectBbtSvg(question.svg);
        if (!bbtChk.valid) {
          cleanChecks.stem.ok = false;
          const bbtMsg = bbtChk.issues.join(' ');
          cleanChecks.stem.note = `Bảng biến thiên SVG có lỗi toán học: ${bbtMsg}`;
          issues.push(`Bảng biến thiên SVG bị sai toán học: ${bbtMsg}`);
          if (bbtChk.repairedSvg) cleanFixed.svg = bbtChk.repairedSvg;
        }
      }
    }

    const officialSources = mergeOfficialSources(res.officialSources, grounding && grounding.sources);
    const allOk = cleanChecks.textbook.ok && cleanChecks.advancedSources.ok && cleanChecks.stem.ok && cleanChecks.answer.ok && cleanChecks.solution.ok && cleanChecks.formula.ok && knowledgeScope !== 'unverified' && issues.length === 0;
    const status = ['ok', 'warning', 'error'].includes(res.status)
      ? (allOk ? 'ok' : (!cleanChecks.stem.ok || !cleanChecks.answer.ok || !cleanChecks.textbook.ok ? 'error' : (res.status === 'ok' ? 'warning' : res.status)))
      : (allOk ? 'ok' : (!cleanChecks.textbook.ok || !cleanChecks.advancedSources.ok || !cleanChecks.answer.ok || !cleanChecks.stem.ok || knowledgeScope === 'unverified' ? 'error' : 'warning'));

    return {
      status,
      knowledgeScope,
      bookName,
      textbookRef: String(res.textbookRef || '').trim(),
      officialSources,
      groundingSources: officialSources,
      usedWebGrounding: Boolean(grounding && grounding.usedSearch),
      summary: String(allOk && res.summary ? res.summary : (!allOk && res.status === 'ok'
        ? 'Phát hiện lỗi hình vẽ/Bảng biến thiên hoặc công thức cần chỉnh sửa để đề bài chính xác tuyệt đối.'
        : (res.summary || (status === 'ok'
          ? (knowledgeScope === 'advanced_verified'
            ? 'Nội dung nâng cao ngoài SGK đã được kiểm chứng chính xác theo nguồn chính thống trên Internet.'
            : `Câu hỏi, đáp án, lời giải và công thức đều chính xác theo ${bookName} Lớp ${grade}.`)
          : 'Phát hiện một số điểm cần điều chỉnh để đúng chuẩn SGK thống nhất KNTT / nguồn chính thống.')))).trim(),
      checks: cleanChecks,
      issues,
      fixed: cleanFixed
    };
  }

  // AI tự giải chi tiết 1 câu hỏi từ đầu theo chuẩn bộ SGK thống nhất KNTT (điền đáp án, lời giải, biểu điểm, bảng biến thiên / đồ thị SVG chuẩn SGK)
  async function solveQuestionWithAI(question, subject, grade) {
    if (!question || !String(question.content || '').trim()) {
      throw new Error('Vui lòng nhập nội dung câu hỏi trước khi nhờ AI tự giải.');
    }
    const subjId = (subject && ExamApp.Presets.isValidSubject(subject)) ? subject : (question.subject || 'math');
    const subjLabel = ExamApp.Presets.getSubjectName(subjId);
    const gr = Number(grade || question.grade || 12);
    const sgkAnchor = buildSgkKnowledgeAnchor(subjId, gr, question.unitId ? [question.unitId] : []);
    const TYPE_LABELS = { mcq: 'Trắc nghiệm nhiều lựa chọn', tf: 'Trắc nghiệm Đúng – Sai', short: 'Trả lời ngắn', essay: 'Tự luận' };
    const typeLbl = TYPE_LABELS[question.type] || question.type || 'Trắc nghiệm nhiều lựa chọn';

    const inputObj = {
      type: question.type || 'mcq',
      content: String(question.content || '').trim(),
      options: question.type === 'mcq' ? (question.options || []) : undefined,
      tfItems: question.type === 'tf' ? (question.tfItems || []).map(it => ({ text: String((it && it.text) || '') })) : undefined
    };

    const prompt = `Bạn là giáo viên giỏi môn ${subjLabel} lớp ${gr} (CT GDPT 2018 — bộ SGK Kết nối tri thức với cuộc sống). Hãy TỰ GIẢI CHI TIẾT từ đầu câu hỏi dạng "${typeLbl}" dưới đây theo đúng quy trình & kí hiệu chuẩn SGK:

${sgkAnchor}

ĐỀ BÀI CẦN GIẢI:
${JSON.stringify(inputObj, null, 2)}

YÊU CẦU BẮT BUỘC:
1. Giải chính xác 100% từng bước theo đúng phương pháp SGK KNTT lớp ${gr}. Đối với bài khảo sát sự biến thiên và vẽ đồ thị hàm số, trình bày đầy đủ 3 bước chuẩn SGK: (1) Tập xác định, (2) Sự biến thiên (đạo hàm, nghiệm, giới hạn vô cực/tiệm cận, chiều biến thiên, cực trị, bảng biến thiên), (3) Đồ thị (giao điểm trục tọa độ, tâm/trục đối xứng).
2. Mọi công thức toán/lý/hóa PHẢI viết chuẩn KaTeX LaTeX, bọc gọn trong cặp $...$ (hoặc $$...$$ trên dòng riêng). TUYỆT ĐỐI KHÔNG lồng $ vào trong $$...$$, KHÔNG mở $$ rồi đóng $, KHÔNG gộp chữ tiếng Việt dính liền vào công thức (tọa độ dùng dấu chấm phẩy: $(1; -2; 3)$, số thập phân dùng dấu phẩy). Trong JSON escape hai dấu gạch chéo ngược \\\\.
3. Nếu lời giải có Bảng biến thiên:
   - BẮT BUỘC trả thêm trường "variationSpec": {"xLabel":"x","yPrimeLabel":"y'","yLabel":"y","x":["-\\\\infty","-1","1","+\\\\infty"],"yPrimeSigns":["+","-","+"],"yPrimeNodes":["0","0"],"y":["-\\\\infty","4","0","+\\\\infty"]}.
   - CHÚ Ý: "yPrimeSigns" CHỈ dùng đúng kí hiệu "+" hoặc "-" (TUYỆT ĐỐI KHÔNG viết chữ "plus"/"minus"); "yPrimeNodes" CHỈ dùng "0" hoặc "||" (TUYỆT ĐỐI KHÔNG viết chữ "zero").
   - Nếu là bài vẽ đồ thị hàm số, có thể trả thêm "graphSpec": {"expr":"x^3 - 3*x + 2","xmin":-3,"xmax":3,"ymin":-2,"ymax":6,"label":"Đồ thị hàm số"}.
4. Trả về DUY NHẤT 1 đối tượng JSON hợp lệ (không thêm chữ ngoài JSON):
{
  "answer": "A hoặc B/C/D (nếu mcq) | giá trị đáp số ngắn gọn chuẩn SGK (nếu short) | bỏ trống nếu tf/essay",
  "tfItems": [{"text":"...","correct":true},{"text":"...","correct":false},{"text":"...","correct":true},{"text":"...","correct":false}],
  "rubric": [{"step":"Ý chấm chi tiết chuẩn SGK...","point":0.25}],
  "solution": "Lời giải chi tiết trình bày sạch đẹp chuẩn SGK...",
  "variationSpec": null,
  "graphSpec": null
}`;

    const rawText = await callGeminiText(prompt, { temperature: 0.12, maxOutputTokens: 4096 });
    const parsed = extractJsonFromText(rawText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('AI trả về lời giải chưa đúng định dạng JSON. Thầy/cô vui lòng thử lại.');
    }

    const norm = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
      ? ExamApp.MathRenderer.normalizeSgkMathText
      : (v => String(v === undefined || v === null ? '' : v));

    const out = {
      solution: norm(parsed.solution || '').trim()
    };

    if (question.type === 'mcq' && parsed.answer) {
      const cleanAns = String(parsed.answer).trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
      if (cleanAns) out.answer = cleanAns;
    } else if (question.type === 'short' && parsed.answer !== undefined && parsed.answer !== null) {
      out.answer = norm(String(parsed.answer)).trim();
    } else if (question.type === 'tf' && Array.isArray(parsed.tfItems) && parsed.tfItems.length === 4) {
      out.tfItems = parsed.tfItems.map((it, idx) => ({
        text: norm(String((it && it.text) || (question.tfItems && question.tfItems[idx] && question.tfItems[idx].text) || '')).trim(),
        correct: Boolean(it && it.correct)
      }));
    } else if (question.type === 'essay' && Array.isArray(parsed.rubric) && parsed.rubric.length > 0) {
      out.rubric = parsed.rubric
        .filter(r => r && String(r.step || '').trim())
        .map(r => {
          const pt = Number(r.point);
          const snapped = Number.isFinite(pt) && pt > 0 ? Math.max(0.25, Math.round(pt * 4) / 4) : 0.25;
          return { step: norm(String(r.step)).trim(), point: snapped };
        });
    }

    // Chỉ gắn SVG mới cho câu hỏi nếu câu hỏi CHƯA có BBT inline trong đề bài và KHÔNG làm lộ đáp án (bài yêu cầu HS tự lập BBT)
    const contentHasBbt = Boolean(ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.hasInlineVariationTable === 'function' && ExamApp.GraphBuilder.hasInlineVariationTable(question.content || ''));
    const asksStudentToDrawBbt = /(?:khảo sát|lập bảng biến thiên|vẽ bảng biến thiên|vẽ đồ thị)/i.test(String(question.content || ''));
    if (!contentHasBbt && !asksStudentToDrawBbt && !question.svg && !question.imageDataUrl) {
      if (parsed.variationSpec && Array.isArray(parsed.variationSpec.x) && ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.buildVariationTableSvg === 'function') {
        try {
          const bbtSvg = ExamApp.GraphBuilder.buildVariationTableSvg(parsed.variationSpec);
          if (bbtSvg) out.svg = bbtSvg;
        } catch (e) {}
      } else if (parsed.graphSpec && parsed.graphSpec.expr && ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.buildFunctionGraphSvg === 'function') {
        try {
          const gSvg = ExamApp.GraphBuilder.buildFunctionGraphSvg(parsed.graphSpec);
          if (gSvg) out.svg = gSvg;
        } catch (e) {}
      }
    }

    return out;
  }

  ExamApp.GeminiAI = {
    DEFAULT_MODEL_BY_PROVIDER,
    PROVIDER_LABEL_MAP,
    SGK_SUBJECT_STANDARDS,
    OFFICIAL_INTERNET_SOURCES,
    sanitizeApiKey,
    inspectApiKey,
    isOpenAiModel,
    isClaudeModel,
    getProviderForModel,
    detectProviderFromKey,
    autoDetectAndSelectModel,
    probeBestModelForKey,
    getActiveModel,
    detectStrongSubjectSignal,
    getSharedApiKey,
    setSharedApiKey,
    clearSharedApiKey,
    getSharedApiStatus,
    hasValidSharedKey,
    renderInlineKeyBarHtml,
    bindInlineKeyBar,
    resolveUnifiedApiConfig,
    testConnection,
    buildSgkKnowledgeAnchor,
    auditSgkComplianceOffline,
    verifyGeneratedQuestionsBatch,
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
    solveQuestionWithAI,
    quickAuditBankQuestionsOffline,
    auditAndFixBankQuestions,
    suggestMatrixFromWebWithAI
  };
})();
