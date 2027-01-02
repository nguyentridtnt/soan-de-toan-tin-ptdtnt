window.ExamApp = window.ExamApp || {};

(function () {
  let activeRoomId = '';
  let roomData = null;
  let myAttempts = [];
  let currentAttempt = null;
  let flatList = [];
  let currentIdx = 0;
  let viewAllMode = false;
  let userAnswers = { mcq: {}, tf: {}, short: {}, essay: {} };
  let currentStudent = { name: '', className: '' };
  let currentExamCode = '1001';
  let submitted = false;
  let lastSubmitSaved = false;
  let lastSubmitRec = null;
  let detailFilter = 'all';
  let detailExpanded = true;
  let secLeft = 45 * 60;
  let timerId = null;
  let roomLoadedForUid = '';
  let rootEl = null;
  let audioPlaysByKey = {};

  function fmtPt(v) {
    const n = Math.round((Number(v) || 0) * 100) / 100;
    return n.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1').replace('.', ',');
  }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function normCls(c) {
    return String(c || '').trim().toUpperCase().replace(/\s+/g, '') || 'CHƯA RÕ';
  }

  function normStudentName(n) {
    return String(n || '').replace(/\s+/g, ' ').trim();
  }

  function normalizeAudioUrl(raw) {
    const s = String(raw || '').trim();
    if (!s || !/^https?:\/\//i.test(s) || s.length > 500) return '';
    const gdFile = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (gdFile) return `https://drive.google.com/uc?export=download&id=${gdFile[1]}`;
    const gdOpen = s.match(/drive\.google\.com\/open\?[^#]*id=([a-zA-Z0-9_-]{10,})/);
    if (gdOpen) return `https://drive.google.com/uc?export=download&id=${gdOpen[1]}`;
    return s;
  }

  function formatDeadlineText(isoStr) {
    const ts = Date.parse(isoStr);
    if (!Number.isFinite(ts)) return isoStr;
    const d = new Date(ts);
    const pad = (x) => String(x).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())} ngày ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  function getRoomRestrictionState() {
    const rs = (roomData && roomData.payload && roomData.payload.roomSettings) || {};
    const deadlineAt = String(rs.deadlineAt || '').trim();
    const maxAttempts = Math.max(0, Math.floor(Number(rs.maxAttempts) || 0));
    const classList = Array.isArray(rs.classList) ? rs.classList.filter(Boolean) : [];
    const deadlineTs = deadlineAt ? Date.parse(deadlineAt) : NaN;
    const isExpired = Number.isFinite(deadlineTs) && Date.now() > deadlineTs;
    const isLimitReached = maxAttempts > 0 && myAttempts.length >= maxAttempts;
    let reason = '';
    if (isExpired) reason = `Phòng tự luyện đã hết hạn nộp bài lúc ${formatDeadlineText(deadlineAt)}.`;
    else if (isLimitReached) reason = `Bạn đã hoàn thành đủ ${myAttempts.length}/${maxAttempts} lượt làm bài cho phép.`;
    return {
      deadlineAt,
      deadlineText: deadlineAt ? formatDeadlineText(deadlineAt) : '',
      maxAttempts,
      classList,
      isExpired,
      isLimitReached,
      blocked: isExpired || isLimitReached,
      reason
    };
  }

  function stripLatexMathAnswer(s) {
    let t = String(s || '').trim();
    // Gỡ cặp $...$, $$...$$, \(...\), \[...\] và lệnh trang trí LaTeX
    t = t.replace(/^\$\$|\$\$$/g, '').replace(/^\$|\$$/g, '')
      .replace(/^\\\(|\\\)$/g, '').replace(/^\\\[|\\\]$/g, '')
      .replace(/\\left|\\right/g, '')
      .replace(/\\text\{([^}]*)\}/g, '$1')
      .replace(/\\mathrm\{([^}]*)\}/g, '$1')
      .replace(/\\pu\{([^}]*)\}/g, '$1')
      .replace(/\\,/g, ' ')
      .replace(/\{\s*,\s*\}/g, '.')
      .replace(/[−–—]/g, '-')
      .replace(/[×·]/g, '*')
      .replace(/\\cdot|\\times/g, '*')
      .replace(/\\pi\b|π/gi, 'π')
      .replace(/\bpi\b|(?<=\d)pi\b/gi, 'π');
    // Chuẩn hóa căn thức dạng unicode √ hoặc sqrt(...) -> \sqrt{...}
    t = t.replace(/sqrt\s*\(([^()]+)\)/gi, '\\sqrt{$1}')
      .replace(/√\s*\(([^()]+)\)/g, '\\sqrt{$1}')
      .replace(/√\s*(\d+(?:[.,]\d+)?)/g, '\\sqrt{$1}');
    // Chuyển \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b} -> (a)/(b)
    for (let i = 0; i < 4; i++) {
      const next = t.replace(/\\[dt]?frac\s*\{((?:[^{}]|\{[^{}]*\})+)\}\s*\{((?:[^{}]|\{[^{}]*\})+)\}/g, '($1)/($2)');
      if (next === t) break;
      t = next;
    }
    return t.trim();
  }

  function splitAnswerKeys(raw) {
    const s = String(raw || '');
    const out = [];
    let buf = '';
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
      if ((ch === ';' || ch === '|') && depth === 0) {
        if (buf.trim()) out.push(buf.trim());
        buf = '';
      } else {
        buf += ch;
      }
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  function stripTrailingUnit(s) {
    const t = String(s || '').trim();
    if (!t) return '';
    // Chỉ bóc đơn vị phía sau một biểu thức số/căn (không đụng đáp án thuần chữ như Tiếng Anh/Tin học)
    const m = t.match(/^([+-]?(?:\d+(?:[.,]\d+)?|\.\d+|\\sqrt\{[0-9.,]+\}|[()/*^eE0-9.,+\-\\sqrt{}π]+))\s*(%|°|độ|rad|cm\^?[23]|m\^?[23]|mm\^?[23]|dm\^?[23]|km\^?[23]|m\/s\^?2|m\/s|km\/h|cm\/s|mm|cm|dm|km|m|kg|mg|g|tấn|tạ|yến|ml|lít|l|mol\/l|mol|M|giây|phút|giờ|s|p|h|Hz|kHz|MHz|V|mV|kV|A|mA|W|kW|J|kJ|N|Pa|kPa|Ω|ohm|triệu\s*đồng|nghìn\s*đồng|tỉ\s*đồng|tỷ\s*đồng|đồng|đvdt|đvtt|người|học\s*sinh|xe|chiếc|cây)\s*\.?$/i);
    return m ? m[1].trim() : t;
  }

  function normNum(s) {
    return stripLatexMathAnswer(s).replace(/,/g, '.').replace(/\s+/g, '').replace(/[()]/g, '').toLowerCase();
  }

  function parseMathNum(s) {
    let clean = stripLatexMathAnswer(s).replace(/,/g, '.').replace(/\s+/g, '');
    if (!clean) return null;
    // Bỏ dấu ngoặc bao ngoài thừa: (-3)/(4) -> -3/4
    clean = clean.replace(/^\(([^()]+)\)$/, '$1');
    // Hỗ trợ số thực, dạng khoa học (1.5e-3, 1.5*10^-3, 10^{-4}) và \sqrt{n} đơn giản
    const evalSimpleAtom = (expr) => {
      let e = String(expr || '').trim();
      let sign = 1;
      for (let k = 0; k < 4; k++) {
        if (e.startsWith('+')) { e = e.slice(1); continue; }
        if (e.startsWith('-')) { sign = -sign; e = e.slice(1); continue; }
        const mp = e.match(/^\(([^()]+)\)$/);
        if (mp) { e = mp[1]; continue; }
        break;
      }
      if (/^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(e)) {
        const v = Number(e);
        return Number.isFinite(v) ? sign * v : null;
      }
      const sci = e.match(/^(?:(\d+(?:\.\d+)?|\.\d+)\*)?10\^\{?([+-]?\d+)\}?$/);
      if (sci) {
        const mant = sci[1] ? Number(sci[1]) : 1;
        const exp = parseInt(sci[2], 10);
        if (Number.isFinite(mant) && Number.isFinite(exp) && Math.abs(exp) <= 30) {
          return sign * mant * Math.pow(10, exp);
        }
      }
      const sq = e.match(/^((?:\d+(?:\.\d+)?)?)\*?\\sqrt\{(\d+(?:\.\d+)?)\}$/);
      if (sq) {
        const coef = sq[1] ? Number(sq[1]) : 1;
        const rad = Number(sq[2]);
        if (Number.isFinite(coef) && Number.isFinite(rad) && rad >= 0) return sign * coef * Math.sqrt(rad);
      }
      return null;
    };
    const direct = evalSimpleAtom(clean);
    if (direct !== null) return direct;
    const fm = clean.match(/^([^/]+)\/([^/]+)$/);
    if (fm) {
      const num = evalSimpleAtom(fm[1]);
      const den = evalSimpleAtom(fm[2]);
      if (num !== null && den !== null && den !== 0) return num / den;
    }
    return null;
  }

  function normTextAns(s) {
    return stripLatexMathAnswer(s).replace(/\s+/g, ' ').replace(/[.!?]+$/g, '').trim().toLowerCase();
  }

  function isShortAnswerMatch(userRaw, keyRaw) {
    const uNorm = normNum(userRaw);
    const uTxt = normTextAns(userRaw);
    if (!uNorm && !uTxt) return false;
    const keys = splitAnswerKeys(keyRaw);
    if (keys.length === 0) return false;
    const uNumDirect = parseMathNum(userRaw);
    const uNoUnit = stripTrailingUnit(stripLatexMathAnswer(userRaw));
    const uNumNoUnit = uNumDirect !== null ? uNumDirect : parseMathNum(uNoUnit);
    const uNormNoUnit = normNum(uNoUnit);
    return keys.some(k => {
      if (uNorm && uNorm === normNum(k)) return true;
      if (uTxt && uTxt === normTextAns(k)) return true;
      const kNum = parseMathNum(k);
      if (kNum !== null) {
        const uNum = uNumNoUnit;
        if (uNum !== null) {
          const tol = Math.max(1e-4, Math.abs(kNum) * 1e-6);
          if (Math.abs(uNum - kNum) <= tol) return true;
        }
        if (uNormNoUnit && uNormNoUnit === normNum(k)) return true;
      }
      return false;
    });
  }

  function getDraftStorageKey() {
    const uid = (ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().user && ExamApp.CloudBank.getStatus().user.uid) || 'anon';
    return `examapp_sp_draft_${activeRoomId || 'room'}_${uid}`;
  }

  function saveDraft() {
    if (submitted || !currentAttempt || !activeRoomId) return;
    try {
      localStorage.setItem(getDraftStorageKey(), JSON.stringify({
        savedAt: Date.now(),
        student: currentStudent,
        examCode: currentExamCode,
        currentIdx,
        secLeft,
        attempt: currentAttempt,
        userAnswers
      }));
    } catch (e) {}
  }

  function loadDraft() {
    if (!activeRoomId) return null;
    try {
      const raw = localStorage.getItem(getDraftStorageKey());
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || !d.attempt || !d.savedAt || (Date.now() - d.savedAt) > 6 * 3600 * 1000) return null;
      const total = (d.attempt.mcq || []).length + (d.attempt.tf || []).length + (d.attempt.short || []).length + (d.attempt.essay || []).length;
      return total > 0 ? d : null;
    } catch (e) {
      return null;
    }
  }

  function clearDraft() {
    try { localStorage.removeItem(getDraftStorageKey()); } catch (e) {}
  }

  function getPartRomans(attemptObj) {
    const att = attemptObj || currentAttempt || { mcq: [], tf: [], short: [], essay: [] };
    if (ExamApp.Presets && typeof ExamApp.Presets.getActivePartRomans === 'function') {
      return ExamApp.Presets.getActivePartRomans(att);
    }
    const romans = ['I', 'II', 'III', 'IV'];
    const map = {};
    let idx = 0;
    ['mcq', 'tf', 'short', 'essay'].forEach(k => {
      if (Array.isArray(att[k]) && att[k].length > 0) map[k] = romans[idx++] || 'IV';
    });
    return map;
  }

  function renderMath(str) {
    if (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.renderRichContent === 'function') {
      return ExamApp.MathRenderer.renderRichContent(String(str || ''));
    }
    return esc(str).replace(/\n/g, '<br>');
  }

  function shuffleArr(arr) {
    const a = (arr || []).slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function syncSolutionLetterLocal(solution, oldL, newL) {
    if (ExamApp.Mixer && typeof ExamApp.Mixer.syncMcqSolutionLetter === 'function') {
      return ExamApp.Mixer.syncMcqSolutionLetter(solution, oldL, newL);
    }
    const s = String(solution || '');
    if (!s || !oldL || !newL || oldL === newL) return s;
    return s.replace(
      /(^|[\s.,;:(\-–—→⇒])((?:chọn|đáp\s*án(?:\s*đúng)?(?:\s*là)?|phương\s*án(?:\s*đúng)?(?:\s*là)?|choose|correct\s+answer(?:\s+is)?|answer(?:\s+is)?|key)\s*(?:đáp\s*án\s*|phương\s*án\s*)?:?\s*)([A-D])(?=$|[\s.,;:)\!\?])/gi,
      (full, pfx, label, ltr) => (ltr.toUpperCase() === oldL ? `${pfx}${label}${newL}` : full)
    );
  }

  function shuffleMcqOptions(q) {
    const optsArr = q.options || [];
    const hasPos = (ExamApp.Mixer && typeof ExamApp.Mixer.hasPositionalMcqOption === 'function')
      ? ExamApp.Mixer.hasPositionalMcqOption(optsArr)
      : optsArr.some(txt => /\b(?:cả\s+[A-D]\s*(?:,|và|với)\s*[A-D]|tất cả\s+(?:các|những)?\s*(?:phương án|đáp án|ý)\s*trên|câu\s+[A-D]\s*(?:và|&)\s*[A-D]|both\s+\(?[A-D]\)?\s*(?:and|&)\s*\(?[A-D]\)?|all\s+of\s+the\s+above|none\s+of\s+the\s+above|\(?[A-D]\)?\s+and\s+\(?[A-D]\)?\s+are\s+correct)\b/i.test(String(txt || '')));
    if (hasPos) return Object.assign({}, q);

    const letters = ['A', 'B', 'C', 'D'];
    const oldAns = String(q.answer || 'A').trim().toUpperCase();
    const ansIdx = Math.max(0, letters.indexOf(oldAns));
    const pairs = letters.map((L, i) => ({ text: optsArr[i] || '', isCorrect: i === ansIdx }));
    const mixed = shuffleArr(pairs);
    const newAns = letters[mixed.findIndex(p => p.isCorrect)] || 'A';
    const nextSol = q.solution ? syncSolutionLetterLocal(q.solution, oldAns, newAns) : q.solution;
    return Object.assign({}, q, { options: mixed.map(p => p.text), answer: newAns, solution: nextSol });
  }

  function groupPassageBlocks(arr) {
    const blocks = [];
    const map = new Map();
    (arr || []).forEach(q => {
      const pg = q && String(q.passageGroup || '').trim();
      if (pg) {
        if (!map.has(pg)) {
          const b = [];
          map.set(pg, b);
          blocks.push(b);
        }
        map.get(pg).push(q);
      } else {
        blocks.push([q]);
      }
    });
    return shuffleArr(blocks).reduce((acc, b) => acc.concat(b), []);
  }

  function drawMatrixAttempt(payload) {
    const pool = (payload && payload.pool) || { mcq: [], tf: [], short: [], essay: [] };
    const counts = (payload && payload.examCounts) || { mcq: 0, tf: 0, short: 0, essay: 0 };
    const matrixSlots = (payload && payload.matrixSlots) || {};

    const pickByMatrix = (typeKey, poolArr, targetN) => {
      const shuffled = groupPassageBlocks(poolArr || []);
      const n = Math.min(Number(targetN) || 0, shuffled.length);
      if (n <= 0) return [];
      const slots = Array.isArray(matrixSlots[typeKey]) ? matrixSlots[typeKey] : [];
      if (slots.length === 0 || shuffled.length <= n) return groupPassageBlocks(shuffled.slice(0, n));
      const picked = [];
      const usedIdx = new Set();
      const takeMatch = (pred) => {
        for (let i = 0; i < shuffled.length; i++) {
          if (!usedIdx.has(i) && pred(shuffled[i])) {
            usedIdx.add(i);
            picked.push(shuffled[i]);
            return true;
          }
        }
        return false;
      };
      for (let s = 0; s < n; s++) {
        const slot = slots[s % slots.length];
        const uSet = new Set(slot.unitIds || []);
        const cSet = new Set(slot.chapterIds || []);
        const lv = slot.level || '';
        const ok =
          takeMatch(q => uSet.has(q.unitId) && (typeKey === 'tf' || !lv || q.level === lv)) ||
          takeMatch(q => uSet.has(q.unitId)) ||
          takeMatch(q => cSet.has(q.chapterId) && (typeKey === 'tf' || !lv || q.level === lv)) ||
          takeMatch(q => cSet.has(q.chapterId)) ||
          takeMatch(() => true);
        if (!ok) break;
      }
      return groupPassageBlocks(picked);
    };

    const shuffleTfStatements = (q) => {
      if (!q || !Array.isArray(q.tfItems) || q.tfItems.length !== 4) return q;
      const mixedItems = shuffleArr(q.tfItems.map(it => Object.assign({}, it)));
      return Object.assign({}, q, { tfItems: mixedItems });
    };

    return {
      mcq: pickByMatrix('mcq', pool.mcq, counts.mcq).map(shuffleMcqOptions),
      tf: pickByMatrix('tf', pool.tf, counts.tf).map(shuffleTfStatements),
      short: pickByMatrix('short', pool.short, counts.short),
      essay: pickByMatrix('essay', pool.essay, counts.essay)
    };
  }

  function injectStyles() {
    if (document.getElementById('spStyleTag')) return;
    const st = document.createElement('style');
    st.id = 'spStyleTag';
    st.textContent = `
      body.student-practice-mode { margin: 0; background: #f1f5f9 !important; color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; }
      body.student-practice-mode .app-shell { display: none !important; }
      .sp-gate { max-width: 500px; margin: 24px auto 40px; padding: 0 14px; }
      .sp-wrap { max-width: 1080px; margin: 0 auto; padding: 12px 12px 92px; }
      .sp-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-items: start; }
      @media (min-width: 820px) { .sp-layout { grid-template-columns: minmax(0, 1fr) 268px; } }
      .sp-main { min-width: 0; }
      .sp-side-nav { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 13px 14px; box-shadow: 0 2px 10px rgba(15,23,42,0.05); }
      @media (min-width: 820px) { .sp-side-nav { position: sticky; top: 60px; max-height: calc(100vh - 144px); overflow-y: auto; } }
      .sp-side-part { font-size: 11.5px; font-weight: 800; color: #1e40af; text-transform: uppercase; letter-spacing: 0.02em; margin: 10px 0 6px; padding-bottom: 3px; border-bottom: 1px dashed #dbeafe; }
      .sp-side-part:first-child { margin-top: 0; }
      .sp-side-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
      .sp-side-dot { height: 36px; border-radius: 9px; border: 1.5px solid #cbd5e1; background: #f8fafc; font-weight: 800; font-size: 13px; color: #334155; cursor: pointer; transition: all 0.12s ease; }
      .sp-side-dot:hover { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; }
      .sp-side-dot.done { background: #dbeafe; border-color: #3b82f6; color: #1d4ed8; }
      .sp-side-dot.cur { box-shadow: 0 0 0 2.5px #1d4ed8; border-color: #1d4ed8; background: #1d4ed8; color: #fff; }
      .sp-side-dot.ok { background: #dcfce7; border-color: #16a34a; color: #15803d; }
      .sp-side-dot.part { background: #fef3c7; border-color: #d97706; color: #b45309; }
      .sp-side-dot.bad { background: #fee2e2; border-color: #dc2626; color: #b91c1c; }
      .sp-side-dot.cur.ok { background: #16a34a; color: #fff; box-shadow: 0 0 0 2.5px #15803d; }
      .sp-side-dot.cur.part { background: #d97706; color: #fff; box-shadow: 0 0 0 2.5px #b45309; }
      .sp-side-dot.cur.bad { background: #dc2626; color: #fff; box-shadow: 0 0 0 2.5px #b91c1c; }
      .sp-legend { display: flex; flex-wrap: wrap; gap: 8px; font-size: 11px; color: #475569; margin-top: 10px; padding-top: 8px; border-top: 1px solid #f1f5f9; }
      .sp-leg-i { display: inline-flex; align-items: center; gap: 4px; }
      .sp-leg-sw { width: 10px; height: 10px; border-radius: 3px; border: 1px solid #cbd5e1; display: inline-block; }

      .sp-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; margin-bottom: 12px; box-shadow: 0 2px 10px rgba(15,23,42,0.06); }
      .sp-pill { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
      .sp-pill-dark { background: #0f172a; color: #fff; border-color: #0f172a; }
      .sp-pill-ok { background: #dcfce7; color: #15803d; border-color: #86efac; }
      .sp-inp { width: 100%; padding: 11px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 16px; outline: none; background: #fff; }
      .sp-inp:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,0.12); }
      .sp-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 11px 16px; border-radius: 11px; border: none; font-weight: 700; font-size: 14.5px; cursor: pointer; }
      .sp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
      .sp-btn-primary { background: #1d4ed8; color: #fff; }
      .sp-btn-success { background: #15803d; color: #fff; }
      .sp-btn-outline { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }

      .sp-bar { position: sticky; top: 0; z-index: 30; background: rgba(255,255,255,0.97); backdrop-filter: blur(8px); border-bottom: 1px solid #e2e8f0; }
      .sp-bar-inner { max-width: 1080px; margin: 0 auto; padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap; }
      .sp-prog-track { height: 3px; background: #e2e8f0; width: 100%; }
      .sp-prog-fill { height: 100%; background: linear-gradient(90deg, #2563eb, #0ea5e9); width: 0%; transition: width 0.2s ease; }
      .sp-timer { display: inline-flex; align-items: center; gap: 4px; padding: 5px 11px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; font-weight: 800; font-size: 13.5px; font-variant-numeric: tabular-nums; border: 1px solid #bfdbfe; }
      .sp-timer.warn { background: #fef2f2; color: #dc2626; border-color: #fca5a5; }
      .sp-bar-btn { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 36px; padding: 6px 11px; border-radius: 9px; border: 1px solid #cbd5e1; background: #fff; color: #0f172a; font-weight: 700; font-size: 13px; cursor: pointer; }
      .sp-font-grp { display: inline-flex; align-items: center; border: 1px solid #cbd5e1; border-radius: 9px; overflow: hidden; background: #fff; }
      .sp-font-btn { min-width: 34px; min-height: 34px; border: none; background: transparent; color: #0f172a; font-weight: 800; font-size: 12.5px; cursor: pointer; padding: 0 8px; }
      .sp-font-btn:hover { background: #eff6ff; color: #1d4ed8; }
      .sp-font-btn + .sp-font-btn { border-left: 1px solid #e2e8f0; }
      .sp-bar-submit { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
      .sp-bar-new { background: #15803d; color: #fff; border-color: #15803d; }

      .sp-q-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; box-shadow: 0 2px 10px rgba(15,23,42,0.06); margin-bottom: 12px; }
      .sp-q-card.is-ok { border-color: #4ade80; }
      .sp-q-card.is-part { border-color: #fbbf24; }
      .sp-q-card.is-wrong { border-color: #f87171; }
      .sp-q-meta { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #f1f5f9; font-size: 12px; color: #475569; }
      .sp-part-badge { font-weight: 700; color: #1e40af; background: #eff6ff; padding: 3px 9px; border-radius: 999px; }
      .sp-q-score { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 12px; font-weight: 800; }
      .sp-q-score.ok { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
      .sp-q-score.part { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
      .sp-q-score.bad { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }
      .sp-q-score.essay { background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; }
      .sp-q-stem { font-size: calc(16px * var(--sp-font-scale, 1)); line-height: 1.68; color: #0f172a; margin-bottom: 14px; overflow-x: auto; }
      .sp-q-stem .katex-display { margin: 8px 0; overflow-x: auto; }
      .sp-opts { display: grid; grid-template-columns: 1fr; gap: 10px; }
      @media (min-width: 680px) { .sp-opts { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      .sp-opt { display: flex; align-items: center; gap: 11px; padding: 12px 13px; border: 1.5px solid #cbd5e1; border-radius: 12px; cursor: pointer; background: #f8fafc; min-height: 52px; transition: all 0.14s ease; }
      .sp-opt input { position: absolute; opacity: 0; pointer-events: none; }
      .sp-opt-key { flex: 0 0 30px; width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid #94a3b8; background: #fff; color: #334155; font-weight: 800; font-size: 13.5px; display: inline-flex; align-items: center; justify-content: center; }
      .sp-opt-body { flex: 1; min-width: 0; font-size: calc(15.5px * var(--sp-font-scale, 1)); line-height: 1.55; overflow-x: auto; }
      .sp-opt.selected { border-color: #2563eb; background: #eff6ff; }
      .sp-opt.selected .sp-opt-key { background: #2563eb; border-color: #2563eb; color: #fff; }
      .sp-opt.correct-ans { border-color: #16a34a !important; background: #dcfce7 !important; }
      .sp-opt.correct-ans .sp-opt-key { background: #16a34a !important; border-color: #16a34a !important; color: #fff !important; }
      .sp-opt.wrong-ans { border-color: #dc2626 !important; background: #fef2f2 !important; }
      .sp-opt.wrong-ans .sp-opt-key { background: #dc2626 !important; border-color: #dc2626 !important; color: #fff !important; }

      .sp-tf-row { display: flex; flex-direction: column; gap: 8px; padding: 11px 12px; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 9px; background: #f8fafc; }
      @media (min-width: 640px) { .sp-tf-row { flex-direction: row; align-items: center; justify-content: space-between; } }
      .sp-tf-text { flex: 1; font-size: calc(15px * var(--sp-font-scale, 1)); line-height: 1.58; overflow-x: auto; }
      .sp-tf-btns { display: inline-flex; gap: 8px; flex-shrink: 0; align-items: center; flex-wrap: wrap; }
      .sp-tf-pill { display: inline-flex; align-items: center; justify-content: center; min-width: 72px; min-height: 40px; padding: 7px 14px; border: 1.5px solid #cbd5e1; border-radius: 9px; background: #fff; font-weight: 700; font-size: 13.5px; cursor: pointer; color: #334155; }
      .sp-tf-pill input { position: absolute; opacity: 0; pointer-events: none; }
      .sp-tf-pill.sel-true { background: #dbeafe; border-color: #2563eb; color: #1d4ed8; }
      .sp-tf-pill.sel-false { background: #fee2e2; border-color: #dc2626; color: #b91c1c; }
      .sp-tf-row.tf-ok { border-color: #86efac; background: #f0fdf4; }
      .sp-tf-row.tf-bad { border-color: #fca5a5; background: #fef2f2; }
      .sp-tf-key-tag { font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: 999px; }
      .sp-tf-key-tag.ok { background: #dcfce7; color: #15803d; }
      .sp-tf-key-tag.bad { background: #fee2e2; color: #b91c1c; }

      .sp-sol { margin-top: 14px; padding: 12px 14px; background: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #16a34a; border-radius: 10px; font-size: 14.5px; line-height: 1.6; overflow-x: auto; }
      .sp-sol.is-wrong { background: #fff7ed; border-color: #fed7aa; border-left-color: #ea580c; }
      .sp-sol-cmp { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 13.5px; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px dashed rgba(15,23,42,0.12); }
      .sp-sol-detail-title { font-size: 13px; font-weight: 800; color: #0f294a; margin-bottom: 4px; }
      .sp-banner { padding: 16px; border-radius: 14px; background: linear-gradient(135deg, #0b2239, #15803d); color: #fff; margin-bottom: 12px; }
      .sp-part-scores { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 8px; margin: 10px 0 12px; }
      .sp-ps-chip { background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.22); border-radius: 10px; padding: 7px 10px; font-size: 12.5px; line-height: 1.4; }
      .sp-ps-chip strong { display: block; font-size: 14px; color: #fef08a; }

      .sp-detail-panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 15px 16px; margin-top: 12px; box-shadow: 0 2px 10px rgba(15,23,42,0.05); }
      .sp-detail-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 12px; }
      .sp-df-btn { padding: 6px 11px; border-radius: 999px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; font-size: 12.5px; font-weight: 700; cursor: pointer; }
      .sp-df-btn.active { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
      .sp-detail-part-hd { font-size: 12px; font-weight: 800; color: #1e40af; text-transform: uppercase; letter-spacing: 0.02em; margin: 12px 0 6px; padding-bottom: 4px; border-bottom: 1px dashed #cbd5e1; }
      .sp-detail-row { border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; background: #f8fafc; }
      .sp-detail-row.ok { border-left: 4px solid #16a34a; background: #f0fdf4; }
      .sp-detail-row.part { border-left: 4px solid #d97706; background: #fffbeb; }
      .sp-detail-row.bad { border-left: 4px solid #dc2626; background: #fef2f2; }
      .sp-detail-row.essay { border-left: 4px solid #0284c7; background: #f0f9ff; }
      .sp-dr-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
      .sp-dr-ans { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; color: #1e293b; margin-top: 6px; }
      .sp-dr-det { margin-top: 7px; font-size: 13.5px; }
      .sp-dr-det summary { cursor: pointer; font-weight: 700; color: #1d4ed8; user-select: none; }
      .sp-dr-det-body { margin-top: 8px; padding: 10px 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 9px; line-height: 1.6; overflow-x: auto; }

      .sp-bottom-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; background: rgba(255,255,255,0.97); backdrop-filter: blur(8px); border-top: 1px solid #e2e8f0; padding: 9px 12px calc(9px + env(safe-area-inset-bottom, 0px)); }
      .sp-bottom-inner { max-width: 1080px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .sp-nav-btn { flex: 1; max-width: 170px; padding: 11px 12px; border-radius: 11px; font-weight: 700; font-size: 14px; cursor: pointer; border: 1px solid #cbd5e1; background: #fff; color: #0f172a; }
      .sp-nav-next { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
      .sp-nav-done { background: #15803d; color: #fff; border-color: #15803d; }
      .sp-nav-btn:disabled { opacity: 0.4; cursor: not-allowed; }
      .sp-nav-mid { padding: 9px 12px; border-radius: 10px; background: #f1f5f9; border: 1px solid #cbd5e1; font-weight: 800; font-size: 13.5px; color: #0f294a; cursor: pointer; white-space: nowrap; }

      .sp-modal-bg { position: fixed; inset: 0; z-index: 50; background: rgba(15,23,42,0.52); display: none; align-items: stretch; justify-content: flex-end; }
      .sp-modal-sheet { width: min(320px, 88vw); height: 100%; overflow-y: auto; background: #fff; padding: 16px; box-shadow: -6px 0 24px rgba(0,0,0,0.2); }
      .sp-q-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 7px; margin: 6px 0 12px; }
      .sp-dot { height: 38px; border-radius: 9px; border: 1.5px solid #cbd5e1; background: #f8fafc; font-weight: 800; font-size: 13.5px; color: #334155; cursor: pointer; }
      .sp-dot.done { background: #dbeafe; border-color: #3b82f6; color: #1d4ed8; }
      .sp-dot.cur { box-shadow: 0 0 0 2.5px #1d4ed8; border-color: #1d4ed8; background: #1d4ed8; color: #fff; }
      .sp-dot.ok { background: #dcfce7; border-color: #16a34a; color: #15803d; }
      .sp-dot.part { background: #fef3c7; border-color: #d97706; color: #b45309; }
      .sp-dot.bad { background: #fee2e2; border-color: #dc2626; color: #b91c1c; }
    `;
    document.head.appendChild(st);
  }

  function showToast(msg, type) {
    if (ExamApp.App && typeof ExamApp.App.showToast === 'function') {
      ExamApp.App.showToast(msg, type || 'info');
    }
  }

  function buildFlatList(attempt, payload) {
    const pts = (payload && payload.pointsPerQ) || { mcq: 0.25, tf: 1.0, short: 0.5, essay: 1.0 };
    const rom = getPartRomans(attempt);
    const list = [];
    (attempt.mcq || []).forEach((q, i) => list.push({ idx: list.length, type: 'mcq', subIdx: i, partLabel: `PHẦN ${rom.mcq || 'I'} · Trắc nghiệm 4 chọn 1`, qNumLabel: `Câu ${i + 1}`, pts: pts.mcq, q }));
    (attempt.tf || []).forEach((q, i) => list.push({ idx: list.length, type: 'tf', subIdx: i, partLabel: `PHẦN ${rom.tf || 'II'} · Trắc nghiệm Đúng – Sai`, qNumLabel: `Câu ${i + 1}`, pts: pts.tf, q }));
    (attempt.short || []).forEach((q, i) => list.push({ idx: list.length, type: 'short', subIdx: i, partLabel: `PHẦN ${rom.short || 'III'} · Trả lời ngắn`, qNumLabel: `Câu ${i + 1}`, pts: pts.short, q }));
    (attempt.essay || []).forEach((q, i) => list.push({ idx: list.length, type: 'essay', subIdx: i, partLabel: `PHẦN ${rom.essay || 'IV'} · Tự luận`, qNumLabel: `Câu ${i + 1}`, pts: pts.essay, q }));
    return list;
  }

  function isItemAnswered(item) {
    if (item.type === 'mcq') return Boolean(userAnswers.mcq[item.subIdx]);
    if (item.type === 'tf') {
      const a = userAnswers.tf[item.subIdx] || {};
      return (item.q.tfItems || []).some((_, si) => a[si] === 'true' || a[si] === 'false');
    }
    if (item.type === 'short') return String(userAnswers.short[item.subIdx] || '').trim() !== '';
    if (item.type === 'essay') return String(userAnswers.essay[item.subIdx] || '').trim() !== '';
    return false;
  }

  function isItemCorrect(item) {
    if (!submitted) return null;
    if (item.type === 'mcq') {
      return String(userAnswers.mcq[item.subIdx] || '').toUpperCase() === String(item.q.answer || '').trim().toUpperCase();
    }
    if (item.type === 'tf') {
      const a = userAnswers.tf[item.subIdx] || {};
      const items = item.q.tfItems || [];
      return items.length > 0 && items.every((it, si) => a[si] === String(Boolean(it.correct)));
    }
    if (item.type === 'short') {
      return isShortAnswerMatch(userAnswers.short[item.subIdx] || '', item.q.answer);
    }
    return null;
  }

  function evaluateItem(item) {
    const q = item.q;
    const max = Number(item.pts) || 0;
    if (item.type === 'mcq') {
      const chosen = String(userAnswers.mcq[item.subIdx] || '').trim().toUpperCase();
      const ans = String(q.answer || '').trim().toUpperCase();
      const ok = Boolean(chosen) && chosen === ans;
      return {
        earned: ok ? max : 0,
        max,
        status: ok ? 'ok' : 'bad',
        skipped: !chosen,
        userText: chosen ? `Chọn ${chosen}` : 'Chưa chọn',
        ansText: ans,
        badgeText: ok ? `✅ +${fmtPt(max)} / ${fmtPt(max)}đ` : `❌ 0 / ${fmtPt(max)}đ`
      };
    }
    if (item.type === 'tf') {
      const subLetters = ['a', 'b', 'c', 'd'];
      const cur = userAnswers.tf[item.subIdx] || {};
      const items = q.tfItems || [];
      const tfScale = (roomData && roomData.tfScoringMode === 'per_item')
        ? [0, 0.25, 0.5, 0.75, 1.0]
        : [0, 0.1, 0.25, 0.5, 1.0];
      let rightSub = 0;
      let answeredAny = false;
      items.forEach((it, si) => {
        if (cur[si] === 'true' || cur[si] === 'false') answeredAny = true;
        if (cur[si] === String(Boolean(it.correct))) rightSub++;
      });
      const earned = Math.round(max * (tfScale[rightSub] || 0) * 1000) / 1000;
      const status = rightSub === items.length && items.length > 0 ? 'ok' : (rightSub > 0 ? 'part' : 'bad');
      const userText = items.map((_, si) => `${subLetters[si]}) ${cur[si] === 'true' ? 'Đ' : (cur[si] === 'false' ? 'S' : '—')}`).join(' · ');
      const ansText = items.map((it, si) => `${subLetters[si]}) ${it.correct ? 'Đúng' : 'Sai'}`).join(' · ');
      const icon = status === 'ok' ? '✅' : (status === 'part' ? '🟡' : '❌');
      return {
        earned,
        max,
        status,
        skipped: !answeredAny,
        rightSub,
        totalSub: items.length,
        userText: answeredAny ? userText : 'Chưa chọn',
        ansText,
        badgeText: `${icon} +${fmtPt(earned)} / ${fmtPt(max)}đ (${rightSub}/${items.length} ý)`
      };
    }
    if (item.type === 'short') {
      const raw = String(userAnswers.short[item.subIdx] || '').trim();
      const ok = isShortAnswerMatch(raw, q.answer);
      return {
        earned: ok ? max : 0,
        max,
        status: ok ? 'ok' : 'bad',
        skipped: !raw,
        userText: raw || 'Chưa nhập',
        ansText: String(q.answerDisplay || q.answer || ''),
        badgeText: ok ? `✅ +${fmtPt(max)} / ${fmtPt(max)}đ` : `❌ 0 / ${fmtPt(max)}đ`
      };
    }
    return {
      earned: null,
      max,
      status: 'essay',
      skipped: !String(userAnswers.essay[item.subIdx] || '').trim(),
      userText: String(userAnswers.essay[item.subIdx] || '').trim() ? 'Đã ghi nháp' : 'Chưa ghi',
      ansText: 'Xem hướng dẫn chấm',
      badgeText: `📝 Tự luận (${fmtPt(max)}đ)`
    };
  }

  function countAnswered() {
    return flatList.filter(isItemAnswered).length;
  }

  function renderSignInScreen(st) {
    const isLoading = st && (st.status === 'loading' || st.status === 'idle');
    rootEl.innerHTML = `
      <div class="sp-gate">
        <div class="sp-card" style="text-align:center;padding:24px 18px;">
          <div style="font-size:36px;margin-bottom:8px;">🎯</div>
          <h2 style="margin:0 0 8px;font-size:18px;color:#0f294a;">Phòng tự luyện chuẩn Ma trận</h2>
          <p style="margin:0 0 18px;font-size:13.5px;color:#475569;line-height:1.55;">
            Đăng nhập bằng tài khoản Gmail để nhận đề luyện tập tương tự đề thi và <strong>tự động gửi điểm về bảng thống kê của thầy/cô</strong>.
          </p>
          ${isLoading
            ? '<div style="font-size:13.5px;color:#1d4ed8;font-weight:600;">⏳ Đang kết nối hệ thống...</div>'
            : `<button type="button" class="sp-btn sp-btn-primary" id="spBtnSignIn" style="width:100%;font-size:15px;padding:13px;">🔐 Đăng nhập bằng Gmail để làm bài</button>`}
        </div>
      </div>
    `;
    const btn = rootEl.querySelector('#spBtnSignIn');
    if (btn) {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        btn.textContent = 'Đang mở đăng nhập Gmail...';
        try {
          await ExamApp.CloudBank.signIn();
        } catch (err) {
          showToast('Lỗi đăng nhập Gmail: ' + (err && err.message ? err.message : String(err)), 'error');
          btn.disabled = false;
          btn.textContent = '🔐 Đăng nhập bằng Gmail để làm bài';
        }
      });
    }
  }

  function renderErrorScreen(msg) {
    rootEl.innerHTML = `
      <div class="sp-gate">
        <div class="sp-card" style="text-align:center;padding:24px 18px;">
          <div style="font-size:32px;margin-bottom:8px;">⚠️</div>
          <h3 style="margin:0 0 8px;color:#b91c1c;">Không mở được phòng tự luyện</h3>
          <p style="margin:0 0 16px;font-size:13.5px;color:#475569;">${esc(msg)}</p>
          <button type="button" class="sp-btn sp-btn-outline" id="spBtnRetryLoad">🔄 Thử tải lại</button>
        </div>
      </div>
    `;
    const btn = rootEl.querySelector('#spBtnRetryLoad');
    if (btn) btn.addEventListener('click', () => { roomLoadedForUid = ''; loadRoomAndRender(); });
  }

  function renderStartGate() {
    const payload = roomData.payload;
    const ec = payload.examCounts || { mcq: 0, tf: 0, short: 0, essay: 0 };
    const totalQ = (ec.mcq || 0) + (ec.tf || 0) + (ec.short || 0) + (ec.essay || 0);
    const cbSt = ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus() : {};
    const defaultName = currentStudent.name || (cbSt.user && cbSt.user.displayName) || '';
    let savedCls = currentStudent.className || '';
    try {
      const sv = JSON.parse(localStorage.getItem('examapp_sp_profile') || 'null');
      if (sv) {
        if (!defaultName && sv.name) currentStudent.name = sv.name;
        if (!savedCls && sv.className) savedCls = sv.className;
      }
    } catch (e) {}
    if (!savedCls && myAttempts.length > 0) savedCls = myAttempts[myAttempts.length - 1].className || '';

    const bestScore = myAttempts.length > 0 ? Math.max(...myAttempts.map(a => Number(a.score) || 0)) : null;
    const topics = Array.isArray(payload.topics) ? payload.topics : [];
    const savedDraft = loadDraft();
    let draftDoneCnt = 0, draftTotalCnt = 0;
    if (savedDraft && savedDraft.attempt) {
      const da = savedDraft.attempt;
      const du = savedDraft.userAnswers || { mcq: {}, tf: {}, short: {}, essay: {} };
      draftTotalCnt = (da.mcq || []).length + (da.tf || []).length + (da.short || []).length + (da.essay || []).length;
      draftDoneCnt = Object.keys(du.mcq || {}).filter(k => du.mcq[k]).length
        + Object.keys(du.tf || {}).filter(k => du.tf[k] && Object.values(du.tf[k]).some(v => v === 'true' || v === 'false')).length
        + Object.keys(du.short || {}).filter(k => String(du.short[k] || '').trim() !== '').length
        + Object.keys(du.essay || {}).filter(k => String(du.essay[k] || '').trim() !== '').length;
    }

    const rs = getRoomRestrictionState();
    const classInputHtml = rs.classList.length > 0
      ? `<select id="spStuClass" class="sp-inp">
          <option value="">-- Chọn lớp --</option>
          ${rs.classList.map(c => `<option value="${esc(c)}" ${normCls(savedCls) === normCls(c) ? 'selected' : ''}>Lớp ${esc(c)}</option>`).join('')}
        </select>`
      : `<input type="text" id="spStuClass" class="sp-inp" value="${esc(savedCls)}" placeholder="Ví dụ: 12A1">`;

    rootEl.innerHTML = `
      <div class="sp-gate" id="spStartGate">
        <div class="sp-card">
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
            <span class="sp-pill sp-pill-dark">⏱️ ${roomData.durationMin} phút</span>
            <span class="sp-pill">📋 ${totalQ} câu chuẩn Ma trận</span>
            ${ec.mcq > 0 ? `<span class="sp-pill">NLC: ${ec.mcq}</span>` : ''}
            ${ec.tf > 0 ? `<span class="sp-pill">Đ/S: ${ec.tf}</span>` : ''}
            ${ec.short > 0 ? `<span class="sp-pill">TLN: ${ec.short}</span>` : ''}
            ${ec.essay > 0 ? `<span class="sp-pill">TL: ${ec.essay}</span>` : ''}
            ${rs.deadlineText ? `<span class="sp-pill" style="${rs.isExpired ? 'background:#fee2e2;color:#b91c1c;border-color:#fca5a5;' : 'background:#fef3c7;color:#92400e;border-color:#fcd34d;'}">⏳ Hạn nộp: ${esc(rs.deadlineText)}</span>` : ''}
            ${rs.maxAttempts > 0 ? `<span class="sp-pill" style="${rs.isLimitReached ? 'background:#fee2e2;color:#b91c1c;border-color:#fca5a5;' : 'background:#eef2ff;color:#3730a3;border-color:#c7d2fe;'}">🔁 Lượt: ${myAttempts.length}/${rs.maxAttempts}</span>` : ''}
          </div>
          ${myAttempts.length > 0 ? `
          <div style="padding:8px 11px;background:#f0fdf4;border:1px solid #86efac;border-radius:10px;font-size:12.5px;color:#166534;margin-bottom:12px;">
            ✅ Bạn đã luyện <strong>${myAttempts.length} lần</strong> · Điểm cao nhất: <strong>${bestScore.toFixed(2).replace('.', ',')}</strong>
          </div>` : ''}
          ${rs.blocked ? `
          <div style="padding:11px 12px;background:#fef2f2;border:1px solid #fca5a5;border-radius:11px;font-size:13px;color:#b91c1c;font-weight:700;margin-bottom:12px;">
            🔒 ${esc(rs.reason)}
          </div>` : ''}
          ${!rs.blocked && savedDraft ? `
          <div style="padding:10px 12px;background:#eff6ff;border:1px solid #93c5fd;border-radius:11px;font-size:12.5px;color:#1e3a8a;margin-bottom:12px;">
            <div style="font-weight:700;margin-bottom:6px;">♻️ Có bài làm đang dở (đã trả lời ${draftDoneCnt}/${draftTotalCnt} câu)</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="sp-btn sp-btn-primary" id="spBtnResumeDraft" style="flex:1;padding:8px 12px;font-size:13px;">▶️ Tiếp tục bài đang làm</button>
              <button type="button" class="sp-btn sp-btn-outline" id="spBtnDiscardDraft" style="padding:8px 11px;font-size:12.5px;">Bỏ nháp</button>
            </div>
          </div>` : ''}
          <div style="margin-bottom:10px;">
            <label for="spStuName" style="display:block;font-size:12.5px;font-weight:700;color:#334155;margin-bottom:4px;">Họ và tên học sinh *</label>
            <input type="text" id="spStuName" class="sp-inp" value="${esc(defaultName)}" placeholder="Ví dụ: Nguyễn Văn An" ${rs.blocked ? 'disabled' : ''}>
          </div>
          <div style="margin-bottom:12px;">
            <label for="spStuClass" style="display:block;font-size:12.5px;font-weight:700;color:#334155;margin-bottom:4px;">Lớp *</label>
            ${classInputHtml}
          </div>
          <div id="spGateErr" style="color:#dc2626;font-size:13px;font-weight:600;margin-bottom:8px;display:none;"></div>
          <button type="button" class="sp-btn sp-btn-primary" id="spBtnStart" style="width:100%;padding:13px;font-size:15.5px;" ${rs.blocked ? 'disabled' : ''}>${rs.blocked ? '🔒 Không thể bắt đầu lượt mới' : '🚀 Bắt đầu làm bài'}</button>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;font-size:12px;color:#64748b;">
            <span>☁️ Tự động lưu điểm về web GV</span>
            <button type="button" id="spBtnSignOut" style="border:none;background:none;color:#2563eb;font-weight:600;cursor:pointer;font-size:12px;">Đổi Gmail</button>
          </div>
        </div>
        ${topics.length > 0 ? `
        <div class="sp-card">
          <details>
            <summary style="cursor:pointer;font-size:14px;font-weight:700;color:#0f294a;">📚 Xem Trọng tâm kiến thức (YCCĐ) trước khi làm (${topics.length} chủ đề)</summary>
            <div style="margin-top:10px;">
              ${topics.map((ch, idx) => `
                <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px 11px;margin-bottom:8px;font-size:13px;">
                  <strong>${idx + 1}. ${esc(ch.chapterName)}</strong>
                  ${(ch.units || []).map(u => `<div style="margin:4px 0 0 10px;">
                    <strong>• ${esc(u.unitName)}</strong>
                    ${u.biet ? `<div style="margin-left:10px;"><em>Nhận biết:</em> ${renderMath(u.biet)}</div>` : ''}
                    ${u.hieu ? `<div style="margin-left:10px;"><em>Thông hiểu:</em> ${renderMath(u.hieu)}</div>` : ''}
                    ${u.vd ? `<div style="margin-left:10px;"><em>Vận dụng:</em> ${renderMath(u.vd)}</div>` : ''}
                  </div>`).join('')}
                </div>
              `).join('')}
            </div>
          </details>
        </div>` : ''}
      </div>
    `;

    const btnResume = rootEl.querySelector('#spBtnResumeDraft');
    if (btnResume && savedDraft) {
      btnResume.addEventListener('click', () => {
        const name = normStudentName(rootEl.querySelector('#spStuName').value || (savedDraft.student && savedDraft.student.name) || '');
        const cls = normCls(rootEl.querySelector('#spStuClass').value || (savedDraft.student && savedDraft.student.className) || '');
        if (!name || cls === 'CHƯA RÕ') {
          const errEl = rootEl.querySelector('#spGateErr');
          errEl.textContent = 'Vui lòng nhập đầy đủ Họ và tên và Lớp trước khi tiếp tục!';
          errEl.style.display = 'block';
          return;
        }
        currentStudent = { name, className: cls };
        startNewAttempt(savedDraft);
      });
    }
    const btnDiscard = rootEl.querySelector('#spBtnDiscardDraft');
    if (btnDiscard) {
      btnDiscard.addEventListener('click', () => {
        clearDraft();
        renderStartGate();
      });
    }

    rootEl.querySelector('#spBtnStart').addEventListener('click', () => {
      const checkRs = getRoomRestrictionState();
      const errEl = rootEl.querySelector('#spGateErr');
      if (checkRs.blocked) {
        errEl.textContent = checkRs.reason;
        errEl.style.display = 'block';
        return;
      }
      const name = normStudentName(rootEl.querySelector('#spStuName').value || '');
      const cls = normCls(rootEl.querySelector('#spStuClass').value);
      if (!name || cls === 'CHƯA RÕ') {
        errEl.textContent = 'Vui lòng nhập đầy đủ Họ và tên và chọn/nhập Lớp (ví dụ: 12A1) trước khi bắt đầu!';
        errEl.style.display = 'block';
        return;
      }
      errEl.style.display = 'none';
      currentStudent = { name, className: cls };
      try { localStorage.setItem('examapp_sp_profile', JSON.stringify(currentStudent)); } catch (e) {}
      clearDraft();
      startNewAttempt();
    });

    const btnOut = rootEl.querySelector('#spBtnSignOut');
    if (btnOut) {
      btnOut.addEventListener('click', () => {
        roomLoadedForUid = '';
        ExamApp.CloudBank.signOut();
      });
    }
  }

  function buildQuestionCardHtml(item) {
    const q = item.q;
    const ev = submitted ? evaluateItem(item) : null;
    const statusCls = ev ? (ev.status === 'ok' ? ' is-ok' : (ev.status === 'part' ? ' is-part' : (ev.status === 'bad' ? ' is-wrong' : ''))) : '';
    const ptsText = fmtPt(item.pts) + 'đ';
    let bodyHtml = '';

    if (item.type === 'mcq') {
      const letters = ['A', 'B', 'C', 'D'];
      const chosen = userAnswers.mcq[item.subIdx] || '';
      const ans = String(q.answer || '').trim().toUpperCase();
      bodyHtml = '<div class="sp-opts">' + letters.map((L, oi) => {
        let cls = 'sp-opt';
        if (submitted) {
          if (L === ans) cls += ' correct-ans';
          else if (L === chosen && chosen !== ans) cls += ' wrong-ans';
        } else if (L === chosen) {
          cls += ' selected';
        }
        return `<label class="${cls}" data-mcq-idx="${item.subIdx}" data-opt="${L}">
          <input type="radio" name="sp_mcq_${item.subIdx}" value="${L}" ${chosen === L ? 'checked' : ''} ${submitted ? 'disabled' : ''}>
          <span class="sp-opt-key">${L}</span>
          <span class="sp-opt-body">${renderMath((q.options || [])[oi] || '')}</span>
        </label>`;
      }).join('') + '</div>';
      if (submitted && ev) {
        const ansIdx = letters.indexOf(ans);
        const ansBody = ansIdx >= 0 && q.options && q.options[ansIdx] ? ` — ${renderMath(q.options[ansIdx])}` : '';
        bodyHtml += `<div class="sp-sol${ev.status === 'bad' ? ' is-wrong' : ''}">
          <div class="sp-sol-cmp">
            <span><strong>Bài làm của em:</strong> ${esc(ev.userText)}</span>
            <span><strong>Đáp án đúng:</strong> <strong style="color:#15803d;">${esc(ans)}</strong>${ansBody}</span>
            <span><strong>Điểm câu:</strong> ${esc(ev.badgeText)}</span>
          </div>
          <div class="sp-sol-detail-title">💡 Lời giải chi tiết:</div>
          <div>${q.solution ? renderMath(q.solution) : '<em style="color:#64748b;">Câu hỏi này chưa nhập lời giải chi tiết — học sinh đối chiếu phương án đúng ở trên.</em>'}</div>
        </div>`;
      }
    } else if (item.type === 'tf') {
      const subLetters = ['a', 'b', 'c', 'd'];
      const curAns = userAnswers.tf[item.subIdx] || {};
      bodyHtml = (q.tfItems || []).map((it, si) => {
        const picked = curAns[si] || '';
        const rightVal = String(Boolean(it.correct));
        const isSubOk = picked === rightVal;
        const rowCls = submitted ? (isSubOk ? 'sp-tf-row tf-ok' : 'sp-tf-row tf-bad') : 'sp-tf-row';
        const keyBadge = submitted
          ? `<span class="sp-tf-key-tag ${isSubOk ? 'ok' : 'bad'}">${isSubOk ? '✓ Đúng' : `✗ Đáp án: ${it.correct ? 'Đúng' : 'Sai'}`}</span>`
          : '';
        return `<div class="${rowCls}">
          <div class="sp-tf-text"><strong>${subLetters[si]})</strong> ${renderMath(it.text)}</div>
          <div class="sp-tf-btns">
            <label class="sp-tf-pill ${picked === 'true' ? 'sel-true' : ''}" data-tf-idx="${item.subIdx}" data-tf-sub="${si}" data-tf-val="true"><input type="radio" name="sp_tf_${item.subIdx}_${si}" value="true" ${picked === 'true' ? 'checked' : ''} ${submitted ? 'disabled' : ''}>Đúng</label>
            <label class="sp-tf-pill ${picked === 'false' ? 'sel-false' : ''}" data-tf-idx="${item.subIdx}" data-tf-sub="${si}" data-tf-val="false"><input type="radio" name="sp_tf_${item.subIdx}_${si}" value="false" ${picked === 'false' ? 'checked' : ''} ${submitted ? 'disabled' : ''}>Sai</label>
            ${keyBadge}
          </div>
        </div>`;
      }).join('');
      if (submitted && ev) {
        bodyHtml += `<div class="sp-sol${ev.status !== 'ok' ? ' is-wrong' : ''}">
          <div class="sp-sol-cmp">
            <span><strong>Bài làm của em:</strong> ${esc(ev.userText)}</span>
            <span><strong>Đáp án chuẩn:</strong> <strong style="color:#15803d;">${esc(ev.ansText)}</strong></span>
            <span><strong>Điểm câu:</strong> ${esc(ev.badgeText)}</span>
          </div>
          <div class="sp-sol-detail-title">💡 Lời giải chi tiết:</div>
          <div>${q.solution ? renderMath(q.solution) : '<em style="color:#64748b;">Xem đối chiếu Đúng/Sai từng ý a, b, c, d ở trên.</em>'}</div>
        </div>`;
      }
    } else if (item.type === 'short') {
      const curVal = userAnswers.short[item.subIdx] || '';
      const subjId = String((roomData && roomData.payload && roomData.payload.subjectId) || '').toLowerCase();
      const isTextSubj = subjId === 'eng' || subjId === 'lit' || subjId === 'hist' || subjId === 'gdcd';
      const placeholderTxt = isTextSubj ? 'Nhập câu trả lời ngắn...' : 'Nhập đáp số (VD: 12,5 · -3/2 · 2√3)';
      const symBarHtml = (!submitted && !isTextSubj)
        ? `<div class="sp-sym-bar" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px;">
            ${['-', ',', '/', '√', 'π', '^'].map(sym => `<button type="button" class="sp-sym-btn" data-sym-target="${item.subIdx}" data-sym="${sym}" style="min-width:38px;height:34px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#0f294a;font-size:15px;font-weight:700;cursor:pointer;">${sym === '-' ? '−' : sym}</button>`).join('')}
          </div>`
        : '';
      bodyHtml = `<input type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="sp-inp" style="max-width:360px;font-weight:700;" data-short-idx="${item.subIdx}" value="${esc(curVal)}" ${submitted ? 'disabled' : ''} placeholder="${placeholderTxt}">${symBarHtml}`;
      if (submitted && ev) {
        bodyHtml += `<div class="sp-sol${ev.status === 'bad' ? ' is-wrong' : ''}">
          <div class="sp-sol-cmp">
            <span><strong>Em đã nhập:</strong> ${esc(ev.userText)}</span>
            <span><strong>Đáp số chuẩn:</strong> <strong style="color:#15803d;">${renderMath(q.answerDisplay || q.answer)}</strong></span>
            <span><strong>Điểm câu:</strong> ${esc(ev.badgeText)}</span>
          </div>
          <div class="sp-sol-detail-title">💡 Lời giải chi tiết:</div>
          <div>${q.solution ? renderMath(q.solution) : '<em style="color:#64748b;">Học sinh đối chiếu đáp số chuẩn ở trên.</em>'}</div>
        </div>`;
      }
    } else if (item.type === 'essay') {
      const curVal = userAnswers.essay[item.subIdx] || '';
      bodyHtml = `<textarea class="sp-inp" style="min-height:100px;font-family:inherit;font-size:15px;" data-essay-idx="${item.subIdx}" ${submitted ? 'disabled' : ''} placeholder="Ghi nháp ý chính bài làm tự luận...">${esc(curVal)}</textarea>`;
      if (submitted) {
        const rub = Array.isArray(q.rubric) ? q.rubric.filter(r => r && String(r.step || '').trim()) : [];
        const rubTableHtml = rub.length > 0
          ? `<table style="width:100%;border-collapse:collapse;margin:6px 0 8px;font-size:13.5px;background:#fff;">
              <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Các bước / Yêu cầu chấm</th><th style="border:1px solid #cbd5e1;padding:6px 8px;width:78px;text-align:center;">Điểm</th></tr></thead>
              <tbody>${rub.map(r => `<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;">${renderMath(r.step)}</td><td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-weight:700;color:#15803d;">${fmtPt(r.point ?? r.points ?? 0)}đ</td></tr>`).join('')}</tbody>
            </table>`
          : '';
        const solHtml = q.solution ? `<div style="margin-top:${rub.length ? '6px' : '0'};">${rub.length ? '<strong>Lời giải tham khảo:</strong> ' : ''}${renderMath(q.solution)}</div>` : '';
        bodyHtml += `<div class="sp-sol">
          <div class="sp-sol-detail-title">📝 Hướng dẫn chấm &amp; Biểu điểm chi tiết (${ptsText}):</div>
          ${rubTableHtml}${solHtml || (!rub.length ? '<div><em style="color:#64748b;">Xem hướng dẫn chấm của giáo viên.</em></div>' : '')}
        </div>`;
      }
    }

    const scorePillHtml = submitted && ev
      ? `<span class="sp-q-score ${ev.status}">${esc(ev.badgeText)}</span>`
      : `<span><strong>${esc(item.qNumLabel)}</strong> (${item.idx + 1}/${flatList.length}) · ${ptsText}</span>`;

    const passageBoxHtml = q.passageText
      ? `<div class="sp-passage-box" style="margin:0 0 12px;padding:11px 13px;background:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #0284c7;border-radius:10px;max-height:240px;overflow-y:auto;">
          <div style="font-size:12px;font-weight:700;color:#0369a1;margin-bottom:5px;">📖 ${esc(q.passageTitle || 'Ngữ liệu đọc hiểu chung')}</div>
          <div style="font-size:14.5px;line-height:1.65;color:#1e293b;">${renderMath(q.passageText)}</div>
        </div>`
      : '';

    const audioSrc = normalizeAudioUrl(q.audioUrl || '');
    const audioKey = `${item.type}_${item.subIdx}_${q.id || ''}`;
    const audioMax = Math.max(0, Math.floor(Number(q.audioMaxPlays) || 0));
    const audioUsed = Number(audioPlaysByKey[audioKey]) || 0;
    const audioLocked = !submitted && audioMax > 0 && audioUsed >= audioMax;
    const audioBoxHtml = audioSrc
      ? `<div class="sp-audio-box" style="margin:0 0 12px;padding:10px 12px;background:#eef2ff;border:1px solid #c7d2fe;border-left:4px solid #4f46e5;border-radius:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <span style="font-size:12.5px;font-weight:700;color:#3730a3;">🎧 Bài nghe Listening</span>
            ${audioMax > 0 ? `<span class="sp-audio-counter" data-audio-counter="${esc(audioKey)}" style="font-size:11.5px;font-weight:700;color:${audioLocked ? '#dc2626' : '#4338ca'};">${audioLocked ? `Đã hết ${audioMax}/${audioMax} lượt nghe` : `Đã nghe ${audioUsed}/${audioMax} lượt`}</span>` : ''}
          </div>
          ${audioLocked
            ? `<div style="font-size:12.5px;color:#b91c1c;background:#fef2f2;padding:7px 10px;border-radius:8px;border:1px solid #fca5a5;">🔇 Em đã sử dụng hết số lượt nghe cho phép (${audioMax} lần).</div>`
            : `<audio controls preload="none" controlsList="nodownload" data-audio-key="${esc(audioKey)}" data-audio-max="${audioMax}" style="width:100%;height:38px;" src="${esc(audioSrc)}"></audio>`}
          <div style="margin-top:4px;font-size:11px;color:#64748b;">Nếu trình duyệt chặn phát từ Google Drive, <a href="${esc(audioSrc)}" target="_blank" rel="noopener" style="color:#4f46e5;font-weight:600;">mở file nghe tại tab mới</a>.</div>
        </div>`
      : '';

    return `<div class="sp-q-card${statusCls}" id="sp_${item.type}_${item.subIdx}">
      <div class="sp-q-meta"><span class="sp-part-badge">${esc(item.partLabel)}</span>${scorePillHtml}</div>
      ${passageBoxHtml}
      ${audioBoxHtml}
      <div class="sp-q-stem"><strong>${esc(item.qNumLabel)}.</strong> ${renderMath(q.content)}</div>
      ${q.visualHtml ? `<div style="text-align:center;margin:10px 0 14px;">${q.visualHtml}</div>` : ''}
      ${bodyHtml}
    </div>`;
  }

  function renderSideNav() {
    const side = rootEl.querySelector('#spSideNav');
    if (!side) return;
    const done = countAnswered();
    const rom = getPartRomans();
    const groups = [
      { key: 'mcq', title: `Phần ${rom.mcq || 'I'} – Trắc nghiệm NLC` },
      { key: 'tf', title: `Phần ${rom.tf || 'II'} – Đúng / Sai` },
      { key: 'short', title: `Phần ${rom.short || 'III'} – Trả lời ngắn` },
      { key: 'essay', title: `Phần ${rom.essay || 'IV'} – Tự luận` }
    ];
    let hasPart = false;
    let partsHtml = '';
    groups.forEach(g => {
      const items = flatList.filter(it => it.type === g.key);
      if (items.length === 0) return;
      partsHtml += `<div class="sp-side-part">${g.title} (${items.length})</div><div class="sp-side-grid">`
        + items.map(it => {
          let cls = 'sp-side-dot';
          if (submitted) {
            const ev = evaluateItem(it);
            if (ev.status === 'ok') cls += ' ok';
            else if (ev.status === 'part') { cls += ' part'; hasPart = true; }
            else if (ev.status === 'bad') cls += ' bad';
            else if (isItemAnswered(it)) cls += ' done';
          } else if (isItemAnswered(it)) {
            cls += ' done';
          }
          if (it.idx === currentIdx) cls += ' cur';
          return `<button type="button" class="${cls}" data-side-jump="${it.idx}" title="${esc(g.title)} – Câu ${it.subIdx + 1}">${it.subIdx + 1}</button>`;
        }).join('') + '</div>';
    });

    const legendHtml = submitted
      ? `<div class="sp-legend">
          <span class="sp-leg-i"><span class="sp-leg-sw" style="background:#dcfce7;border-color:#16a34a;"></span>Đúng</span>
          ${hasPart ? '<span class="sp-leg-i"><span class="sp-leg-sw" style="background:#fef3c7;border-color:#d97706;"></span>Đúng 1 phần</span>' : ''}
          <span class="sp-leg-i"><span class="sp-leg-sw" style="background:#fee2e2;border-color:#dc2626;"></span>Sai</span>
          <span class="sp-leg-i"><span class="sp-leg-sw" style="background:#1d4ed8;border-color:#1d4ed8;"></span>Đang xem</span>
        </div>`
      : `<div class="sp-legend">
          <span class="sp-leg-i"><span class="sp-leg-sw" style="background:#1d4ed8;border-color:#1d4ed8;"></span>Đang xem</span>
          <span class="sp-leg-i"><span class="sp-leg-sw" style="background:#dbeafe;border-color:#3b82f6;"></span>Đã làm</span>
          <span class="sp-leg-i"><span class="sp-leg-sw" style="background:#f8fafc;"></span>Chưa làm</span>
        </div>`;

    const sideScoreHtml = submitted && lastSubmitRec
      ? `<div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:7px 10px;margin-bottom:9px;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;">
          <span style="font-weight:700;color:#166534;">🎯 Điểm đạt được</span>
          <strong style="font-size:14.5px;color:#15803d;">${lastSubmitRec.score.toFixed(2).replace('.', ',')} / ${lastSubmitRec.maxScore.toFixed(2).replace('.', ',')}</strong>
        </div>`
      : '';

    side.innerHTML = `
      ${sideScoreHtml}
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:13.5px;color:#0f294a;">📋 Thứ tự câu hỏi</strong>
        <span style="font-size:12px;font-weight:700;color:#1d4ed8;">${done}/${flatList.length}</span>
      </div>
      ${partsHtml}
      ${legendHtml}
      <div style="margin-top:10px;">
        ${submitted
          ? (getRoomRestrictionState().blocked
            ? '<div style="font-size:12px;color:#64748b;text-align:center;padding:6px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;">🔒 Đã kết thúc lượt làm bài</div>'
            : '<button type="button" class="sp-btn sp-btn-success" id="spSideBtnNew" style="width:100%;padding:9px;font-size:13.5px;">🔄 Làm đề tương tự mới</button>')
          : '<button type="button" class="sp-btn sp-btn-primary" id="spSideBtnSub" style="width:100%;padding:9px;font-size:13.5px;">✅ Nộp bài</button>'}
      </div>
    `;

    side.querySelectorAll('[data-side-jump]').forEach(btn => {
      btn.addEventListener('click', () => goToQuestion(Number(btn.getAttribute('data-side-jump'))));
    });
    const bSub = side.querySelector('#spSideBtnSub');
    if (bSub) bSub.addEventListener('click', () => requestGradeExam());
    const bNew = side.querySelector('#spSideBtnNew');
    if (bNew) bNew.addEventListener('click', () => startNewAttempt());
  }

  function updateExamChrome() {
    const total = flatList.length;
    const done = countAnswered();
    const curNum = total > 0 ? (currentIdx + 1) : 0;
    const cEl = rootEl.querySelector('#spBarCounter');
    const dEl = rootEl.querySelector('#spBarDone');
    const pEl = rootEl.querySelector('#spProgFill');
    const mEl = rootEl.querySelector('#spMidGrid');
    const prevEl = rootEl.querySelector('#spBtnPrev');
    const nextEl = rootEl.querySelector('#spBtnNext');
    const navEl = rootEl.querySelector('#spBottomNav');

    if (cEl) cEl.textContent = `${curNum}/${total}`;
    if (dEl) dEl.textContent = `(Đã làm ${done})`;
    if (pEl) pEl.style.width = `${total > 0 ? Math.round((done / total) * 100) : 0}%`;
    if (mEl) mEl.textContent = `☰ Câu ${curNum} / ${total}`;
    if (navEl) navEl.style.display = 'block';
    if (prevEl) prevEl.disabled = currentIdx <= 0;
    if (nextEl) {
      if (!submitted && currentIdx >= total - 1) {
        nextEl.textContent = '✅ Nộp bài';
        nextEl.className = 'sp-nav-btn sp-nav-done';
        nextEl.disabled = false;
      } else {
        nextEl.textContent = 'Câu tiếp ▶';
        nextEl.className = 'sp-nav-btn sp-nav-next';
        nextEl.disabled = currentIdx >= total - 1;
      }
    }
    renderSideNav();
    saveDraft();
  }

  function renderStage() {
    const stage = rootEl.querySelector('#spStage');
    if (!stage || flatList.length === 0) return;
    stage.innerHTML = viewAllMode
      ? flatList.map(buildQuestionCardHtml).join('')
      : buildQuestionCardHtml(flatList[currentIdx] || flatList[0]);

    if (!submitted) {
      stage.querySelectorAll('.sp-opt[data-mcq-idx]').forEach(lbl => {
        lbl.addEventListener('click', () => {
          const sIdx = Number(lbl.getAttribute('data-mcq-idx'));
          const opt = lbl.getAttribute('data-opt');
          userAnswers.mcq[sIdx] = opt;
          const card = lbl.closest('.sp-q-card');
          if (card) {
            card.querySelectorAll('.sp-opt').forEach(el => {
              const isSel = el.getAttribute('data-opt') === opt;
              el.classList.toggle('selected', isSel);
              const r = el.querySelector('input');
              if (r) r.checked = isSel;
            });
          }
          updateExamChrome();
        });
      });
      stage.querySelectorAll('.sp-tf-pill[data-tf-idx]').forEach(lbl => {
        lbl.addEventListener('click', () => {
          const sIdx = Number(lbl.getAttribute('data-tf-idx'));
          const sub = Number(lbl.getAttribute('data-tf-sub'));
          const val = lbl.getAttribute('data-tf-val');
          if (!userAnswers.tf[sIdx]) userAnswers.tf[sIdx] = {};
          userAnswers.tf[sIdx][sub] = val;
          const row = lbl.closest('.sp-tf-row');
          if (row) {
            row.querySelectorAll('.sp-tf-pill').forEach(el => {
              const v = el.getAttribute('data-tf-val');
              el.classList.toggle('sel-true', v === 'true' && val === 'true');
              el.classList.toggle('sel-false', v === 'false' && val === 'false');
              const r = el.querySelector('input');
              if (r) r.checked = (v === val);
            });
          }
          updateExamChrome();
        });
      });
      stage.querySelectorAll('[data-short-idx]').forEach(inp => {
        inp.addEventListener('input', () => {
          userAnswers.short[Number(inp.getAttribute('data-short-idx'))] = inp.value;
          updateExamChrome();
        });
      });
      stage.querySelectorAll('.sp-sym-btn[data-sym-target]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = btn.getAttribute('data-sym-target');
          const sym = btn.getAttribute('data-sym') || '';
          const inp = stage.querySelector(`[data-short-idx="${idx}"]`);
          if (!inp || inp.disabled) return;
          const start = typeof inp.selectionStart === 'number' ? inp.selectionStart : inp.value.length;
          const end = typeof inp.selectionEnd === 'number' ? inp.selectionEnd : inp.value.length;
          inp.value = inp.value.slice(0, start) + sym + inp.value.slice(end);
          userAnswers.short[Number(idx)] = inp.value;
          inp.focus();
          try { inp.setSelectionRange(start + sym.length, start + sym.length); } catch (_) {}
          updateExamChrome();
        });
      });
      stage.querySelectorAll('[data-essay-idx]').forEach(ta => {
        ta.addEventListener('input', () => {
          userAnswers.essay[Number(ta.getAttribute('data-essay-idx'))] = ta.value;
          updateExamChrome();
        });
      });
      stage.querySelectorAll('audio[data-audio-key]').forEach(aud => {
        aud.addEventListener('play', () => {
          const aKey = aud.getAttribute('data-audio-key');
          const aMax = Math.max(0, Number(aud.getAttribute('data-audio-max')) || 0);
          if (!aKey || aMax <= 0) return;
          if (aud._countedCurrentRun) return;
          const used = Number(audioPlaysByKey[aKey]) || 0;
          if (used >= aMax) {
            aud.pause();
            showToast(`Em đã nghe hết ${aMax} lượt cho phép!`, 'warn');
            renderStage();
            return;
          }
          aud._countedCurrentRun = true;
          audioPlaysByKey[aKey] = used + 1;
          const ctr = stage.querySelector(`[data-audio-counter="${aKey}"]`);
          if (ctr) ctr.textContent = `Đã nghe ${audioPlaysByKey[aKey]}/${aMax} lượt`;
        });
        aud.addEventListener('ended', () => {
          aud._countedCurrentRun = false;
          const aKey = aud.getAttribute('data-audio-key');
          const aMax = Math.max(0, Number(aud.getAttribute('data-audio-max')) || 0);
          if (aKey && aMax > 0 && (Number(audioPlaysByKey[aKey]) || 0) >= aMax) {
            renderStage();
          }
        });
      });
    }
    updateExamChrome();
  }

  function goToQuestion(idx) {
    if (flatList.length === 0) return;
    currentIdx = Math.max(0, Math.min(flatList.length - 1, idx));
    viewAllMode = false;
    renderStage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openGridModal() {
    const modal = rootEl.querySelector('#spGridModal');
    const body = rootEl.querySelector('#spGridBody');
    const meta = rootEl.querySelector('#spGridMeta');
    const btnMode = rootEl.querySelector('#spBtnToggleMode');
    const btnSub = rootEl.querySelector('#spBtnSubGrid');
    if (meta) meta.innerHTML = `👤 <strong>${esc(currentStudent.name)}</strong> · Lớp <strong>${esc(currentStudent.className)}</strong> · Mã <strong>${currentExamCode}</strong> · Đã làm <strong>${countAnswered()}/${flatList.length}</strong>`;
    if (btnMode) btnMode.textContent = viewAllMode ? '🎯 Xem từng câu (1 câu/màn hình)' : '👁️ Xem tất cả câu';
    if (btnSub) btnSub.style.display = submitted ? 'none' : 'inline-flex';

    const rom = getPartRomans();
    const groups = [
      { key: 'mcq', title: `Phần ${rom.mcq || 'I'} – Trắc nghiệm NLC` },
      { key: 'tf', title: `Phần ${rom.tf || 'II'} – Đúng / Sai` },
      { key: 'short', title: `Phần ${rom.short || 'III'} – Trả lời ngắn` },
      { key: 'essay', title: `Phần ${rom.essay || 'IV'} – Tự luận` }
    ];
    let html = '';
    groups.forEach(g => {
      const items = flatList.filter(it => it.type === g.key);
      if (items.length === 0) return;
      html += `<div style="font-size:12px;font-weight:700;color:#475569;margin-top:6px;">${g.title}</div><div class="sp-q-grid">`
        + items.map(it => {
          let cls = 'sp-dot';
          if (submitted) {
            const ev = evaluateItem(it);
            if (ev.status === 'ok') cls += ' ok';
            else if (ev.status === 'part') cls += ' part';
            else if (ev.status === 'bad') cls += ' bad';
            else if (isItemAnswered(it)) cls += ' done';
          } else if (isItemAnswered(it)) {
            cls += ' done';
          }
          if (!viewAllMode && it.idx === currentIdx) cls += ' cur';
          return `<button type="button" class="${cls}" data-jump="${it.idx}">${it.subIdx + 1}</button>`;
        }).join('') + '</div>';
    });
    body.innerHTML = html;
    body.querySelectorAll('[data-jump]').forEach(b => {
      b.addEventListener('click', () => {
        modal.style.display = 'none';
        goToQuestion(Number(b.getAttribute('data-jump')));
      });
    });
    modal.style.display = 'flex';
  }

  function jumpToNextWrong() {
    if (!submitted || flatList.length === 0) return;
    const wrongIdxs = flatList.filter(it => {
      const st = evaluateItem(it).status;
      return st === 'bad' || st === 'part';
    }).map(it => it.idx);
    if (wrongIdxs.length === 0) return;
    const next = wrongIdxs.find(i => i > currentIdx);
    goToQuestion(next !== undefined ? next : wrongIdxs[0]);
  }

  function renderDetailReviewPanel() {
    const panel = rootEl.querySelector('#spDetailPanel');
    if (!panel) return;
    if (!submitted || flatList.length === 0) {
      panel.style.display = 'none';
      panel.innerHTML = '';
      return;
    }

    const evals = flatList.map(it => ({ item: it, ev: evaluateItem(it) }));
    const cntAll = evals.length;
    const cntWrong = evals.filter(x => x.ev.status === 'bad' || x.ev.status === 'part').length;
    const cntOk = evals.filter(x => x.ev.status === 'ok').length;

    const filtered = evals.filter(x => {
      if (detailFilter === 'wrong') return x.ev.status === 'bad' || x.ev.status === 'part';
      if (detailFilter === 'ok') return x.ev.status === 'ok';
      return true;
    });

    const rom = getPartRomans();
    const groups = [
      { key: 'mcq', title: `Phần ${rom.mcq || 'I'} – Trắc nghiệm nhiều lựa chọn` },
      { key: 'tf', title: `Phần ${rom.tf || 'II'} – Trắc nghiệm Đúng / Sai` },
      { key: 'short', title: `Phần ${rom.short || 'III'} – Trả lời ngắn` },
      { key: 'essay', title: `Phần ${rom.essay || 'IV'} – Tự luận` }
    ];

    let rowsHtml = '';
    if (detailExpanded) {
      if (filtered.length === 0) {
        rowsHtml = `<div style="padding:14px;text-align:center;color:#64748b;font-size:13.5px;background:#f8fafc;border-radius:10px;">Không có câu hỏi nào trong mục lọc này.</div>`;
      } else {
        groups.forEach(g => {
          const gItems = filtered.filter(x => x.item.type === g.key);
          if (gItems.length === 0) return;
          rowsHtml += `<div class="sp-detail-part-hd">${g.title} (${gItems.length} câu)</div>`;
          rowsHtml += gItems.map(({ item, ev }) => {
            const q = item.q;
            const letters = ['A', 'B', 'C', 'D'];
            let ansRich = esc(ev.ansText);
            if (item.type === 'mcq') {
              const ai = letters.indexOf(String(q.answer || '').trim().toUpperCase());
              const optTxt = ai >= 0 && q.options && q.options[ai] ? ` (${renderMath(q.options[ai])})` : '';
              ansRich = `<strong style="color:#15803d;">${esc(ev.ansText)}</strong>${optTxt}`;
            } else if (item.type === 'short') {
              ansRich = `<strong style="color:#15803d;">${renderMath(q.answerDisplay || q.answer)}</strong>`;
            } else if (item.type === 'tf') {
              ansRich = `<strong style="color:#15803d;">${esc(ev.ansText)}</strong>`;
            }

            let detailInner = `<div style="margin-bottom:8px;"><strong>Đề bài:</strong> ${renderMath(q.content)}</div>`;
            if (q.visualHtml) detailInner += `<div style="text-align:center;margin:8px 0;">${q.visualHtml}</div>`;
            if (item.type === 'tf' && Array.isArray(q.tfItems)) {
              const subL = ['a', 'b', 'c', 'd'];
              const cur = userAnswers.tf[item.subIdx] || {};
              detailInner += '<div style="margin:6px 0 8px;">' + q.tfItems.map((tfIt, si) => {
                const picked = cur[si] === 'true' ? 'Đúng' : (cur[si] === 'false' ? 'Sai' : 'Chưa chọn');
                const right = tfIt.correct ? 'Đúng' : 'Sai';
                const ok = cur[si] === String(Boolean(tfIt.correct));
                return `<div style="margin:3px 0;font-size:13px;"><strong>${subL[si]})</strong> ${renderMath(tfIt.text)} — <span style="color:${ok ? '#15803d' : '#dc2626'};font-weight:700;">Em: ${picked} ${ok ? '✓' : `✗ (Đáp án: ${right})`}</span></div>`;
              }).join('') + '</div>';
            }
            if (item.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
              const validRub = q.rubric.filter(r => r && String(r.step || '').trim());
              if (validRub.length > 0) {
                detailInner += `<div style="margin:6px 0 8px;"><strong>📋 Biểu điểm từng ý:</strong>
                  <table style="width:100%;border-collapse:collapse;margin-top:4px;font-size:12.5px;background:#fff;">
                    <thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:5px 7px;text-align:left;">Bước giải / Yêu cầu</th><th style="border:1px solid #cbd5e1;padding:5px 7px;width:68px;text-align:center;">Điểm</th></tr></thead>
                    <tbody>${validRub.map(r => `<tr><td style="border:1px solid #cbd5e1;padding:5px 7px;">${renderMath(r.step)}</td><td style="border:1px solid #cbd5e1;padding:5px 7px;text-align:center;font-weight:700;color:#15803d;">${fmtPt(r.point ?? r.points ?? 0)}đ</td></tr>`).join('')}</tbody>
                  </table></div>`;
              }
            }
            detailInner += `<div style="padding-top:6px;border-top:1px dashed #e2e8f0;"><strong>💡 Lời giải chi tiết:</strong><div style="margin-top:4px;">${q.solution ? renderMath(q.solution) : (item.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0 ? '<em style="color:#64748b;">Xem biểu điểm từng ý ở bảng trên.</em>' : '<em style="color:#64748b;">Chưa có lời giải chi tiết — đối chiếu đáp án chuẩn ở trên.</em>')}</div></div>`;

            return `<div class="sp-detail-row ${ev.status}">
              <div class="sp-dr-head">
                <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                  <strong style="font-size:14px;color:#0f294a;">${esc(item.qNumLabel)}</strong>
                  <span class="sp-q-score ${ev.status}">${esc(ev.badgeText)}</span>
                </div>
                <button type="button" class="sp-bar-btn" data-detail-jump="${item.idx}" style="font-size:12px;padding:4px 9px;">Xem thẻ câu</button>
              </div>
              <div class="sp-dr-ans">
                <span><strong>Bài làm của em:</strong> ${esc(ev.userText)}</span>
                <span><strong>Đáp án đúng:</strong> ${ansRich}</span>
              </div>
              <details class="sp-dr-det">
                <summary>📖 Xem đề &amp; lời giải chi tiết ${esc(item.qNumLabel)}</summary>
                <div class="sp-dr-det-body">${detailInner}</div>
              </details>
            </div>`;
          }).join('');
        });
      }
    }

    panel.style.display = 'block';
    panel.innerHTML = `
      <div class="sp-detail-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <strong style="font-size:15px;color:#0f294a;">📖 Chi tiết điểm &amp; Đáp án từng câu</strong>
            <div style="font-size:12px;color:#64748b;margin-top:2px;">Bấm từng câu để xem đối chiếu bài làm, đáp án chuẩn và lời giải chi tiết.</div>
          </div>
          <button type="button" class="sp-bar-btn" id="spBtnToggleDetailExpand" style="font-size:12.5px;">${detailExpanded ? '▲ Thu gọn' : '▼ Mở xem tất cả'}</button>
        </div>
        ${detailExpanded ? `
          <div class="sp-detail-filters">
            <button type="button" class="sp-df-btn ${detailFilter === 'all' ? 'active' : ''}" data-df="all">Tất cả (${cntAll})</button>
            <button type="button" class="sp-df-btn ${detailFilter === 'wrong' ? 'active' : ''}" data-df="wrong">❌ Sai / Chưa trọn (${cntWrong})</button>
            <button type="button" class="sp-df-btn ${detailFilter === 'ok' ? 'active' : ''}" data-df="ok">✅ Đúng (${cntOk})</button>
          </div>
          ${rowsHtml}
        ` : ''}
      </div>
    `;

    const btnExp = panel.querySelector('#spBtnToggleDetailExpand');
    if (btnExp) btnExp.addEventListener('click', () => { detailExpanded = !detailExpanded; renderDetailReviewPanel(); });
    panel.querySelectorAll('[data-df]').forEach(b => {
      b.addEventListener('click', () => { detailFilter = b.getAttribute('data-df') || 'all'; renderDetailReviewPanel(); });
    });
    panel.querySelectorAll('[data-detail-jump]').forEach(b => {
      b.addEventListener('click', () => {
        goToQuestion(Number(b.getAttribute('data-detail-jump')));
      });
    });
  }

  function getPendingSubmitKey() {
    return `examapp_sp_pending_submit_${activeRoomId || 'default'}`;
  }

  function savePendingSubmit(rec) {
    if (!rec) return;
    try {
      localStorage.setItem(getPendingSubmitKey(), JSON.stringify({
        roomId: activeRoomId,
        savedAt: Date.now(),
        rec
      }));
    } catch (_) {}
  }

  function loadPendingSubmit() {
    try {
      const raw = localStorage.getItem(getPendingSubmitKey());
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || d.roomId !== activeRoomId || !d.rec) return null;
      if (Date.now() - (d.savedAt || 0) > 48 * 3600 * 1000) return null;
      return d.rec;
    } catch (_) {
      return null;
    }
  }

  function clearPendingSubmit() {
    try { localStorage.removeItem(getPendingSubmitKey()); } catch (_) {}
  }

  function renderResultBanner(rec, syncState) {
    const banner = rootEl.querySelector('#spResultBanner');
    if (!banner || !rec) return;
    const allScores = myAttempts.map(a => Number(a.score) || 0);
    const best = allScores.length > 0 ? Math.max(...allScores) : rec.score;
    const pct = rec.maxScore > 0 ? Math.round((rec.score / rec.maxScore) * 100) : 0;
    const syncBadge = syncState === 'saving'
      ? '<span style="display:inline-block;padding:3px 9px;border-radius:999px;background:rgba(255,255,255,0.2);font-size:12px;font-weight:700;">⏳ Đang gửi điểm về web thầy/cô...</span>'
      : (syncState === 'saved'
        ? '<span style="display:inline-block;padding:3px 9px;border-radius:999px;background:#bbf7d0;color:#14532d;font-size:12px;font-weight:700;">☁️ Đã tự động thống kê gửi về giáo viên giao bài ✓</span>'
        : '<button type="button" id="spBtnRetrySync" style="padding:5px 12px;border-radius:999px;border:none;background:#fde047;color:#0f172a;font-size:12.5px;font-weight:800;cursor:pointer;">🔄 Gửi lại kết quả ngay</button>');
    const offlineAlertHtml = syncState === 'error'
      ? `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(254,242,242,0.96);color:#991b1b;font-size:12.5px;line-height:1.5;">
          <strong>⚠️ Mất kết nối tạm thời:</strong> Kết quả &amp; điểm của em đã được <strong>lưu giữ an toàn trên máy</strong>. Hệ thống sẽ tự gửi lại ngay khi có 4G/Wi-Fi, hoặc em bấm nút <strong>🔄 Gửi lại kết quả ngay</strong>.
        </div>`
      : '';

    const rom = getPartRomans();
    const partDefs = [
      { key: 'mcq', label: `Phần ${rom.mcq || 'I'} (NLC)` },
      { key: 'tf', label: `Phần ${rom.tf || 'II'} (Đ/S)` },
      { key: 'short', label: `Phần ${rom.short || 'III'} (TLN)` },
      { key: 'essay', label: `Phần ${rom.essay || 'IV'} (Tự luận)` }
    ];
    let wrongCount = 0;
    let essayTotalPts = 0;
    const partChipsHtml = partDefs.map(pd => {
      const items = flatList.filter(it => it.type === pd.key);
      if (items.length === 0) return '';
      const evs = items.map(evaluateItem);
      const okN = evs.filter(e => e.status === 'ok').length;
      const partN = evs.filter(e => e.status === 'part').length;
      wrongCount += evs.filter(e => e.status === 'bad' || e.status === 'part').length;
      if (pd.key === 'essay') {
        essayTotalPts = items.reduce((s, it) => s + (Number(it.pts) || 0), 0);
        return `<div class="sp-ps-chip">${pd.label}<strong>${items.length} câu (${fmtPt(essayTotalPts)}đ)</strong><span>Tự đối chiếu lời giải</span></div>`;
      }
      const sumEarned = evs.reduce((s, e) => s + (Number(e.earned) || 0), 0);
      const sumMax = evs.reduce((s, e) => s + (Number(e.max) || 0), 0);
      const subTxt = pd.key === 'tf'
        ? `Trọn: ${okN}/${items.length}` + (partN > 0 ? ` · 1 phần: ${partN}` : '')
        : `Đúng: ${okN}/${items.length} câu`;
      return `<div class="sp-ps-chip">${pd.label}<strong>${fmtPt(sumEarned)} / ${fmtPt(sumMax)}đ</strong><span>${subTxt}</span></div>`;
    }).join('');

    banner.style.display = 'block';
    banner.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
        <div style="font-size:21px;font-weight:800;">🎉 Lần ${rec.attemptNo}: ${rec.score.toFixed(2).replace('.', ',')} / ${rec.maxScore.toFixed(2).replace('.', ',')} điểm <span style="font-size:14px;font-weight:700;opacity:0.9;">(${pct}%)</span></div>
        ${syncBadge}
      </div>
      <div style="font-size:13px;opacity:0.95;">
        <strong>${esc(rec.name)}</strong> · Lớp <strong>${esc(rec.className)}</strong> · Đã làm <strong>${myAttempts.length} lần</strong> · Cao nhất: <strong>${best.toFixed(2).replace('.', ',')}</strong>${rec.durationText ? ` · ⏱️ Thời gian: <strong>${esc(rec.durationText)}</strong>` : ''}
        ${essayTotalPts > 0 ? `<div style="margin-top:4px;font-size:12px;color:#fef08a;">ℹ️ Thang chấm tự động: ${rec.maxScore.toFixed(2).replace('.', ',')}đ phần Trắc nghiệm (chưa gồm ${fmtPt(essayTotalPts)}đ Tự luận tự đối chiếu).</div>` : ''}
      </div>
      ${offlineAlertHtml}
      ${partChipsHtml ? `<div class="sp-part-scores">${partChipsHtml}</div>` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="sp-btn" id="spBtnJumpDetail" style="background:#fff;color:#0b2239;padding:8px 13px;font-size:13px;">📖 Xem đáp án chi tiết từng câu</button>
        ${wrongCount > 0 ? `<button type="button" class="sp-btn" id="spBtnNextWrong" style="background:#fee2e2;color:#991b1b;padding:8px 13px;font-size:13px;">❌ Xem câu sai (${wrongCount})</button>` : ''}
        ${!getRoomRestrictionState().blocked ? `<button type="button" class="sp-btn" id="spBtnNewFromBanner" style="background:#facc15;color:#0f172a;padding:8px 13px;font-size:13px;">🔄 Làm đề tương tự mới</button>` : ''}
      </div>
    `;
    const btnDet = banner.querySelector('#spBtnJumpDetail');
    if (btnDet) {
      btnDet.addEventListener('click', () => {
        detailExpanded = true;
        renderDetailReviewPanel();
        const p = rootEl.querySelector('#spDetailPanel');
        if (p && typeof p.scrollIntoView === 'function') p.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    const btnWrong = banner.querySelector('#spBtnNextWrong');
    if (btnWrong) btnWrong.addEventListener('click', jumpToNextWrong);
    const btnNew = banner.querySelector('#spBtnNewFromBanner');
    if (btnNew) btnNew.addEventListener('click', () => startNewAttempt());
    const btnRetry = banner.querySelector('#spBtnRetrySync');
    if (btnRetry) btnRetry.addEventListener('click', () => syncAttemptToCloud(lastSubmitRec));
  }

  let syncInFlight = false;
  async function syncAttemptToCloud(rec) {
    if (!rec || lastSubmitSaved || syncInFlight) return;
    syncInFlight = true;
    savePendingSubmit(rec);
    renderResultBanner(rec, 'saving');
    try {
      const saved = await ExamApp.CloudBank.submitPracticeAttempt(activeRoomId, rec);
      lastSubmitSaved = true;
      clearPendingSubmit();
      if (!myAttempts.some(a => a.id === saved.id)) {
        myAttempts.push(Object.assign({ id: saved.id }, rec));
      }
      renderResultBanner(rec, 'saved');
      showToast('✅ Đã tự động gửi điểm về bảng thống kê của thầy/cô!', 'success');
    } catch (err) {
      lastSubmitSaved = false;
      renderResultBanner(rec, 'error');
      showToast('Chưa gửi được kết quả (đã giữ an toàn trên máy, sẽ tự gửi lại khi có mạng).', 'error');
    } finally {
      syncInFlight = false;
    }
  }

  function requestGradeExam() {
    if (submitted || !currentAttempt) return;
    const unanswered = flatList.length - countAnswered();
    const cModal = rootEl.querySelector('#spConfirmModal');
    const cMsg = rootEl.querySelector('#spConfirmMsg');
    if (unanswered > 0 && cModal && cMsg) {
      const gm = rootEl.querySelector('#spGridModal');
      if (gm) gm.style.display = 'none';
      cMsg.innerHTML = `Em mới trả lời <strong>${countAnswered()}/${flatList.length}</strong> câu (còn <strong>${unanswered} câu</strong> chưa làm).<br>Em có chắc chắn muốn nộp bài ngay không?`;
      cModal.style.display = 'flex';
      return;
    }
    gradeExam();
  }

  function gradeExam() {
    if (submitted || !currentAttempt) return;
    submitted = true;
    lastSubmitSaved = false;
    currentIdx = 0;
    detailFilter = 'all';
    detailExpanded = true;
    clearDraft();
    if (timerId) clearInterval(timerId);
    const cModal = rootEl.querySelector('#spConfirmModal');
    if (cModal) cModal.style.display = 'none';

    const payload = roomData.payload;
    const pts = payload.pointsPerQ || { mcq: 0.25, tf: 1.0, short: 0.5, essay: 1.0 };
    let score = 0;
    let maxAuto = 0;
    let rightMcq = 0, rightShort = 0, tfFull = 0;
    const seenQIds = [];
    const wrongQIds = [];

    currentAttempt.mcq.forEach((q, idx) => {
      maxAuto += pts.mcq;
      if (q && q.id) seenQIds.push(String(q.id));
      const sel = String(userAnswers.mcq[idx] || '').trim().toUpperCase();
      const ans = String(q.answer || '').trim().toUpperCase();
      if (sel && sel === ans) { score += pts.mcq; rightMcq++; }
      else if (q && q.id) wrongQIds.push(String(q.id));
    });

    const tfScale = roomData.tfScoringMode === 'per_item' ? [0, 0.25, 0.5, 0.75, 1.0] : [0, 0.1, 0.25, 0.5, 1.0];
    currentAttempt.tf.forEach((q, idx) => {
      maxAuto += pts.tf;
      if (q && q.id) seenQIds.push(String(q.id));
      const cur = userAnswers.tf[idx] || {};
      let cnt = 0;
      (q.tfItems || []).forEach((it, si) => {
        if (cur[si] === String(Boolean(it.correct))) cnt++;
      });
      score += pts.tf * (tfScale[cnt] || 0);
      if (cnt === 4) tfFull++;
      else if (q && q.id) wrongQIds.push(String(q.id));
    });

    currentAttempt.short.forEach((q, idx) => {
      maxAuto += pts.short;
      if (q && q.id) seenQIds.push(String(q.id));
      if (isShortAnswerMatch(userAnswers.short[idx] || '', q.answer)) { score += pts.short; rightShort++; }
      else if (q && q.id) wrongQIds.push(String(q.id));
    });

    const totalAllowedSec = Math.max(5, Number(roomData && roomData.durationMin) || 45) * 60;
    const elapsedSec = Math.max(1, Math.min(totalAllowedSec, totalAllowedSec - Math.max(0, Number(secLeft) || 0)));
    const elMin = Math.floor(elapsedSec / 60);
    const elSec = elapsedSec % 60;
    const durationText = elMin > 0 ? `${elMin}p ${String(elSec).padStart(2, '0')}s` : `${elSec}s`;
    const durTag = elMin > 0 ? `${Math.min(99, elMin)}m${String(elSec).padStart(2, '0')}s` : `${elSec}s`;
    const baseCode = String(currentExamCode || '101').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4) || '101';
    const encodedExamCode = `${baseCode}_${durTag}`.slice(0, 12);

    const rec = {
      name: currentStudent.name,
      className: currentStudent.className,
      attemptNo: myAttempts.length + 1,
      score: Math.round(score * 100) / 100,
      maxScore: Math.round(maxAuto * 100) / 100,
      rightMcq,
      totalMcq: currentAttempt.mcq.length,
      tfFull,
      totalTf: currentAttempt.tf.length,
      rightShort,
      totalShort: currentAttempt.short.length,
      examCode: encodedExamCode,
      durationText,
      wrongQIds,
      seenQIds
    };
    lastSubmitRec = rec;

    const btnSubTop = rootEl.querySelector('#spBtnSubmitTop');
    const btnNewTop = rootEl.querySelector('#spBtnNewTop');
    const modal = rootEl.querySelector('#spGridModal');
    const nextRs = getRoomRestrictionState();
    const canRetry = !nextRs.isExpired && !(nextRs.maxAttempts > 0 && (myAttempts.length + 1) >= nextRs.maxAttempts);
    if (btnSubTop) btnSubTop.style.display = 'none';
    if (btnNewTop) btnNewTop.style.display = canRetry ? 'inline-flex' : 'none';
    if (modal) modal.style.display = 'none';

    renderStage();
    renderDetailReviewPanel();
    syncAttemptToCloud(rec);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (submitted) return;
      secLeft--;
      const tb = rootEl.querySelector('#spTimer');
      if (secLeft <= 0) {
        if (tb) tb.textContent = '⏱️ Hết giờ';
        gradeExam();
        return;
      }
      if (secLeft <= 300 && tb) tb.className = 'sp-timer warn';
      const mm = Math.floor(secLeft / 60);
      const ss = String(secLeft % 60).padStart(2, '0');
      if (tb) tb.textContent = `⏱️ ${mm}:${ss}`;
      if (secLeft % 15 === 0) saveDraft();
    }, 1000);
  }

  function startNewAttempt(resumeDraft) {
    if (!resumeDraft) {
      const checkRs = getRoomRestrictionState();
      if (checkRs.blocked) {
        showToast(checkRs.reason, 'warn');
        renderStartGate();
        return;
      }
    }
    audioPlaysByKey = {};
    if (resumeDraft && resumeDraft.attempt) {
      currentAttempt = resumeDraft.attempt;
      flatList = buildFlatList(currentAttempt, roomData.payload);
      currentIdx = Math.max(0, Math.min(flatList.length - 1, Number(resumeDraft.currentIdx) || 0));
      userAnswers = Object.assign({ mcq: {}, tf: {}, short: {}, essay: {} }, resumeDraft.userAnswers || {});
      currentExamCode = String(resumeDraft.examCode || (1000 + Math.floor(Math.random() * 9000)));
      secLeft = Math.max(30, Number(resumeDraft.secLeft) || (Math.max(5, Number(roomData.durationMin) || 45) * 60));
    } else {
      clearDraft();
      currentAttempt = drawMatrixAttempt(roomData.payload);
      flatList = buildFlatList(currentAttempt, roomData.payload);
      currentIdx = 0;
      userAnswers = { mcq: {}, tf: {}, short: {}, essay: {} };
      currentExamCode = String(1000 + Math.floor(Math.random() * 9000));
      secLeft = Math.max(5, Number(roomData.durationMin) || 45) * 60;
    }
    viewAllMode = false;
    submitted = false;
    lastSubmitSaved = false;
    lastSubmitRec = null;
    detailFilter = 'all';
    detailExpanded = true;

    const initMm = Math.floor(secLeft / 60);
    const initSs = String(secLeft % 60).padStart(2, '0');

    const FONT_SCALES = [0.9, 1.0, 1.12, 1.25];
    const getFontScale = () => {
      try {
        const v = Number(localStorage.getItem('examapp_sp_font_scale'));
        return FONT_SCALES.includes(v) ? v : 1.0;
      } catch (_) { return 1.0; }
    };
    const applyFontScale = (scale) => {
      const s = FONT_SCALES.includes(scale) ? scale : 1.0;
      try { localStorage.setItem('examapp_sp_font_scale', String(s)); } catch (_) {}
      if (rootEl) rootEl.style.setProperty('--sp-font-scale', String(s));
    };
    applyFontScale(getFontScale());

    rootEl.innerHTML = `
      <div class="sp-bar">
        <div class="sp-bar-inner">
          <button type="button" class="sp-bar-btn" id="spBtnOpenGrid">☰ <span id="spBarCounter">${currentIdx + 1}/${flatList.length}</span> <span id="spBarDone" style="font-size:11.5px;color:#2563eb;">(Đã làm 0)</span></button>
          <span class="sp-timer" id="spTimer">⏱️ ${initMm}:${initSs}</span>
          <div style="display:flex;gap:6px;align-items:center;">
            <div class="sp-font-grp" role="group" aria-label="Cỡ chữ bài làm">
              <button type="button" class="sp-font-btn" id="spBtnFontDec" title="Thu nhỏ cỡ chữ">A-</button>
              <button type="button" class="sp-font-btn" id="spBtnFontInc" title="Phóng to cỡ chữ (dễ đọc công thức toán)">A+</button>
            </div>
            <button type="button" class="sp-bar-btn sp-bar-submit" id="spBtnSubmitTop">Nộp bài</button>
            <button type="button" class="sp-bar-btn sp-bar-new" id="spBtnNewTop" style="display:none;">🔄 Đề mới</button>
          </div>
        </div>
        <div class="sp-prog-track"><div class="sp-prog-fill" id="spProgFill"></div></div>
      </div>

      <div class="sp-wrap">
        <div class="sp-layout">
          <div class="sp-main">
            <div class="sp-banner" id="spResultBanner" style="display:none;"></div>
            <div id="spStage"></div>
            <div id="spDetailPanel" style="display:none;"></div>
          </div>
          <aside class="sp-side-nav" id="spSideNav" aria-label="Thứ tự câu hỏi theo từng phần"></aside>
        </div>
      </div>

      <div class="sp-bottom-nav" id="spBottomNav">
        <div class="sp-bottom-inner">
          <button type="button" class="sp-nav-btn" id="spBtnPrev">◀ Câu trước</button>
          <button type="button" class="sp-nav-mid" id="spMidGrid">☰ Câu ${currentIdx + 1} / ${flatList.length}</button>
          <button type="button" class="sp-nav-btn sp-nav-next" id="spBtnNext">Câu tiếp ▶</button>
        </div>
      </div>

      <div class="sp-modal-bg" id="spGridModal">
        <div class="sp-modal-sheet">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="font-size:15px;color:#0f294a;">📋 Danh sách câu hỏi</strong>
            <button type="button" class="sp-bar-btn" id="spBtnCloseGrid">✕ Đóng</button>
          </div>
          <div id="spGridMeta" style="font-size:12.5px;color:#475569;margin-bottom:8px;"></div>
          <div id="spGridBody"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
            <button type="button" class="sp-btn sp-btn-primary" id="spBtnSubGrid" style="flex:1;font-size:13px;padding:9px;">✅ Nộp bài ngay</button>
          </div>
        </div>
      </div>

      <div class="sp-modal-bg" id="spConfirmModal" style="align-items:center;justify-content:center;padding:16px;">
        <div style="background:#fff;border-radius:16px;padding:18px;max-width:380px;width:100%;box-shadow:0 16px 40px rgba(0,0,0,0.24);">
          <strong style="display:block;font-size:16px;color:#0f294a;margin-bottom:8px;">⚠️ Xác nhận nộp bài</strong>
          <div id="spConfirmMsg" style="font-size:14px;color:#334155;line-height:1.55;margin-bottom:14px;"></div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="sp-btn sp-btn-outline" id="spBtnCancelSubmit" style="padding:9px 14px;font-size:13.5px;">◀ Làm tiếp</button>
            <button type="button" class="sp-btn sp-btn-primary" id="spBtnConfirmSubmit" style="padding:9px 14px;font-size:13.5px;">✅ Vẫn nộp bài</button>
          </div>
        </div>
      </div>
    `;

    const btnFontDec = rootEl.querySelector('#spBtnFontDec');
    const btnFontInc = rootEl.querySelector('#spBtnFontInc');
    if (btnFontDec) {
      btnFontDec.addEventListener('click', () => {
        const idx = FONT_SCALES.indexOf(getFontScale());
        applyFontScale(FONT_SCALES[Math.max(0, (idx < 0 ? 1 : idx) - 1)]);
      });
    }
    if (btnFontInc) {
      btnFontInc.addEventListener('click', () => {
        const idx = FONT_SCALES.indexOf(getFontScale());
        applyFontScale(FONT_SCALES[Math.min(FONT_SCALES.length - 1, (idx < 0 ? 1 : idx) + 1)]);
      });
    }

    rootEl.querySelector('#spBtnOpenGrid').addEventListener('click', openGridModal);
    rootEl.querySelector('#spMidGrid').addEventListener('click', openGridModal);
    rootEl.querySelector('#spBtnCloseGrid').addEventListener('click', () => { rootEl.querySelector('#spGridModal').style.display = 'none'; });
    rootEl.querySelector('#spGridModal').addEventListener('click', (e) => { if (e.target.id === 'spGridModal') e.target.style.display = 'none'; });
    rootEl.querySelector('#spBtnCancelSubmit').addEventListener('click', () => { rootEl.querySelector('#spConfirmModal').style.display = 'none'; });
    rootEl.querySelector('#spBtnConfirmSubmit').addEventListener('click', () => gradeExam());
    rootEl.querySelector('#spBtnSubmitTop').addEventListener('click', () => requestGradeExam());
    rootEl.querySelector('#spBtnSubGrid').addEventListener('click', () => requestGradeExam());
    rootEl.querySelector('#spBtnNewTop').addEventListener('click', () => startNewAttempt());

    rootEl.querySelector('#spBtnPrev').addEventListener('click', () => {
      if (currentIdx > 0) goToQuestion(currentIdx - 1);
    });
    rootEl.querySelector('#spBtnNext').addEventListener('click', () => {
      if (!submitted && currentIdx >= flatList.length - 1) requestGradeExam();
      else if (currentIdx < flatList.length - 1) goToQuestion(currentIdx + 1);
    });

    // Vuốt trái/phải trên điện thoại
    let tx = 0, ty = 0;
    const stage = rootEl.querySelector('#spStage');
    stage.addEventListener('touchstart', (e) => {
      if (!e.touches || !e.touches[0]) return;
      tx = e.touches[0].clientX;
      ty = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (viewAllMode || !e.changedTouches || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - tx;
      const dy = e.changedTouches[0].clientY - ty;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0 && currentIdx < flatList.length - 1) goToQuestion(currentIdx + 1);
        else if (dx > 0 && currentIdx > 0) goToQuestion(currentIdx - 1);
      }
    }, { passive: true });

    renderStage();
    startTimer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function flushPendingSubmitIfAny() {
    if (lastSubmitRec && !lastSubmitSaved) {
      await syncAttemptToCloud(lastSubmitRec);
      return;
    }
    const pending = loadPendingSubmit();
    if (!pending || syncInFlight) return;
    syncInFlight = true;
    try {
      const saved = await ExamApp.CloudBank.submitPracticeAttempt(activeRoomId, pending);
      clearPendingSubmit();
      if (!myAttempts.some(a => a.id === saved.id)) {
        myAttempts.push(Object.assign({ id: saved.id }, pending));
      }
      showToast('✅ Đã tự động đồng bộ bài nộp bị gián đoạn trước đó về cho thầy/cô!', 'success');
    } catch (_) {
      // Giữ nguyên trong localStorage để thử lại khi có mạng
    } finally {
      syncInFlight = false;
    }
  }

  async function loadRoomAndRender() {
    const st = ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus() : {};
    if (!st.signedIn || !st.user) {
      renderSignInScreen(st);
      return;
    }
    if (roomLoadedForUid === st.user.uid && roomData) {
      if (!currentAttempt) renderStartGate();
      return;
    }
    rootEl.innerHTML = `<div class="sp-gate"><div class="sp-card" style="text-align:center;padding:24px;">⏳ Đang tải đề tự luyện chuẩn Ma trận...</div></div>`;
    try {
      const [room, attempts] = await Promise.all([
        ExamApp.CloudBank.loadPracticeRoom(activeRoomId),
        ExamApp.CloudBank.loadMyPracticeAttempts(activeRoomId)
      ]);
      roomData = room;
      myAttempts = Array.isArray(attempts) ? attempts : [];
      roomLoadedForUid = st.user.uid;
      await flushPendingSubmitIfAny();
      renderStartGate();
    } catch (err) {
      renderErrorScreen(err && err.message ? err.message : String(err));
    }
  }

  function init(roomId) {
    activeRoomId = String(roomId || '').trim();
    injectStyles();
    document.body.classList.add('student-practice-mode');
    document.title = 'Tự luyện trực tuyến chuẩn Ma trận';

    rootEl = document.getElementById('studentPracticeRoot');
    if (!rootEl) {
      rootEl = document.createElement('div');
      rootEl.id = 'studentPracticeRoot';
      document.body.appendChild(rootEl);
    }

    window.addEventListener('online', () => {
      flushPendingSubmitIfAny();
    });

    document.addEventListener('keydown', (e) => {
      if (viewAllMode || !currentAttempt) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' && currentIdx < flatList.length - 1) goToQuestion(currentIdx + 1);
      else if (e.key === 'ArrowLeft' && currentIdx > 0) goToQuestion(currentIdx - 1);
    });

    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.onStateChange === 'function') {
      ExamApp.CloudBank.onStateChange((st) => {
        if (!st.signedIn) {
          roomLoadedForUid = '';
          roomData = null;
          currentAttempt = null;
          if (timerId) clearInterval(timerId);
          renderSignInScreen(st);
        } else {
          loadRoomAndRender();
        }
      });
    }

    renderSignInScreen({ status: 'loading' });
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.init === 'function') {
      ExamApp.CloudBank.init().then(() => loadRoomAndRender()).catch(() => {});
    }
  }

  ExamApp.StudentPractice = {
    init,
    drawMatrixAttempt
  };
})();
