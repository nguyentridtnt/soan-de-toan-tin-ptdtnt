window.ExamApp = window.ExamApp || {};

(function () {
  const STORAGE_KEY = 'ptdtnt_toan_tin_exam_app_v1';

  const TYPES = ['mcq', 'tf', 'short', 'essay'];
  const LEVELS = ['biet', 'hieu', 'vd'];
  const LEVELS_4 = ['biet', 'hieu', 'vdt', 'vdc'];

  function normalizeCellCounts(cell) {
    const c = cell || {};
    const biet = Math.max(0, parseInt(c.biet, 10) || 0);
    const hieu = Math.max(0, parseInt(c.hieu, 10) || 0);
    const hasSplit = (c.vdt !== undefined && c.vdt !== null) || (c.vdc !== undefined && c.vdc !== null);
    const vdt = hasSplit ? Math.max(0, parseInt(c.vdt, 10) || 0) : Math.max(0, parseInt(c.vd, 10) || 0);
    const vdc = hasSplit ? Math.max(0, parseInt(c.vdc, 10) || 0) : 0;
    return { biet, hieu, vdt, vdc, vd: vdt + vdc };
  }

  let state = {
    activeProfileId: null,
    activeTab: 'setup',
    profiles: [],
    questionBank: [],
    settings: {
      aiProvider: 'gemini',
      unifiedApiKey: '',
      geminiApiKey: '',
      openaiApiKey: '',
      claudeApiKey: '',
      geminiModel: 'gemini-3.5-flash-lite',
      customAiModel: '',
      wordFormulaMode: 'omml',
      matrixDisplayMode: 'count' // 'count' | 'numbering'
    }
  };

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function formatVnNum(n, decimals) {
    const val = round2(n);
    if (decimals !== undefined) {
      return val.toFixed(decimals).replace('.', ',');
    }
    return String(val).replace('.', ',');
  }

  function init() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          state = Object.assign(state, parsed);
          state.settings = state.settings || {};
          let didMigrate = false;
          if (!state.settings.migratedSchoolYear2026_2027) {
            state.profiles.forEach(p => {
              if (p && p.meta && /^2025\s*[-–]\s*2026$/.test(String(p.meta.schoolYear || '').trim())) {
                p.meta.schoolYear = '2026-2027';
              }
            });
            state.settings.migratedSchoolYear2026_2027 = true;
            didMigrate = true;
          }
          if (!state.settings.migratedCleanItLabel) {
            state.profiles.forEach(p => {
              if (p && p.meta && typeof p.meta.examType === 'string') {
                p.meta.examType = p.meta.examType.replace(/\s*\(ĐỊNH HƯỚNG ICT\)/gi, '').trim();
              }
            });
            state.settings.migratedCleanItLabel = true;
            didMigrate = true;
          }
          if (!state.settings.unifiedApiKey) {
            state.settings.unifiedApiKey = state.settings.geminiApiKey || state.settings.openaiApiKey || state.settings.claudeApiKey || '';
          }
          if (/^gemini-2\./i.test(String(state.settings.geminiModel || '').trim())) {
            state.settings.geminiModel = 'gemini-3.5-flash-lite';
            state.settings.manualModelOverride = false;
            didMigrate = true;
          }
          // Gộp 3 đợt chuẩn hóa LaTeX/BBT thành 1 lần quét duy nhất để tránh duyệt lặp toàn kho khi khởi động
          if (!state.settings.migratedRepairLatexV1 || !state.settings.migratedRepairLatexV2 || !state.settings.migratedSanitizeBbtV3) {
            if (Array.isArray(state.questionBank)) {
              state.questionBank.forEach(q => sanitizeQuestionLatex(q));
            }
            state.profiles.forEach(p => {
              ['mixedVariants', 'backupMixedVariants'].forEach(vKey => {
                if (p && Array.isArray(p[vKey])) {
                  p[vKey].forEach(v => {
                    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
                      (v && Array.isArray(v[t]) ? v[t] : []).forEach(q => sanitizeQuestionLatex(q));
                    });
                  });
                }
              });
            });
            state.settings.migratedRepairLatexV1 = true;
            state.settings.migratedRepairLatexV2 = true;
            state.settings.migratedSanitizeBbtV3 = true;
            didMigrate = true;
          }
          try {
            const sharedKey = localStorage.getItem('ptdtnt_shared_ai_api_key_v1') || '';
            if (sharedKey && !state.settings.unifiedApiKey) {
              state.settings.unifiedApiKey = sharedKey;
              didMigrate = true;
            } else if (state.settings.unifiedApiKey && sharedKey !== state.settings.unifiedApiKey) {
              localStorage.setItem('ptdtnt_shared_ai_api_key_v1', state.settings.unifiedApiKey);
            }
          } catch (e) {}
          if (!state.activeProfileId || !state.profiles.find(p => p.id === state.activeProfileId)) {
            state.activeProfileId = state.profiles[0].id;
          }
          if (didMigrate) save();
          return;
        }
      }
    } catch (e) {
      console.warn('Không đọc được localStorage:', e);
    }
    resetToSampleData(false);
  }

  let bankChangeListeners = [];

  function onBankChange(fn) {
    if (typeof fn !== 'function') return () => {};
    bankChangeListeners.push(fn);
    return () => {
      bankChangeListeners = bankChangeListeners.filter(x => x !== fn);
    };
  }

  function emitBankChange(reason) {
    const list = bankChangeListeners.slice();
    list.forEach(fn => {
      try { fn(reason || 'update'); } catch (e) { console.warn('Bank listener error:', e); }
    });
  }

  function ensureDeletedTrackers() {
    state.settings = state.settings || {};
    if (!Array.isArray(state.settings.deletedQuestionIds)) state.settings.deletedQuestionIds = [];
    if (!Array.isArray(state.settings.deletedQuestionSigs)) state.settings.deletedQuestionSigs = [];
    if (!Array.isArray(state.settings.pendingCloudDeletes)) state.settings.pendingCloudDeletes = [];
    return state.settings;
  }

  function recordDeletedQuestion(q, opts) {
    if (!q || typeof q !== 'object') return;
    const o = opts || {};
    const s = ensureDeletedTrackers();
    if (q.id && !s.deletedQuestionIds.includes(q.id)) {
      s.deletedQuestionIds.push(q.id);
      if (s.deletedQuestionIds.length > 2500) s.deletedQuestionIds = s.deletedQuestionIds.slice(-2000);
    }
    if (!o.skipSig) {
      const sig = computeQuestionSig(q);
      if (sig && !s.deletedQuestionSigs.includes(sig)) {
        s.deletedQuestionSigs.push(sig);
        if (s.deletedQuestionSigs.length > 2500) s.deletedQuestionSigs = s.deletedQuestionSigs.slice(-2000);
      }
    }
    if (q._source === 'cloud' && q.id && !s.pendingCloudDeletes.includes(q.id)) {
      s.pendingCloudDeletes.push(q.id);
      if (s.pendingCloudDeletes.length > 1000) s.pendingCloudDeletes = s.pendingCloudDeletes.slice(-800);
    }
  }

  function clearDeletedQuestion(q) {
    if (!q || typeof q !== 'object') return;
    const s = ensureDeletedTrackers();
    if (q.id) {
      s.deletedQuestionIds = s.deletedQuestionIds.filter(x => x !== q.id);
      s.pendingCloudDeletes = s.pendingCloudDeletes.filter(x => x !== q.id);
    }
    const sig = computeQuestionSig(q);
    if (sig) {
      s.deletedQuestionSigs = s.deletedQuestionSigs.filter(x => x !== sig);
    }
  }

  function clearPendingCloudDelete(id) {
    if (!id) return;
    const s = ensureDeletedTrackers();
    const before = s.pendingCloudDeletes.length;
    s.pendingCloudDeletes = s.pendingCloudDeletes.filter(x => x !== id);
    if (s.pendingCloudDeletes.length !== before) save();
  }

  function replaceQuestionIdInProfiles(oldId, newId) {
    if (!oldId || !newId || oldId === newId) return 0;
    let replaced = 0;
    (state.profiles || []).forEach(p => {
      if (!p) return;
      ['assignedQuestions', 'backupAssignedQuestions'].forEach(prop => {
        const obj = p[prop];
        if (!obj) return;
        TYPES.forEach(t => {
          if (!Array.isArray(obj[t])) return;
          for (let i = 0; i < obj[t].length; i++) {
            if (obj[t][i] === oldId) {
              obj[t][i] = newId;
              replaced++;
            }
          }
        });
      });
    });
    return replaced;
  }

  function computeQuestionSig(q) {
    if (!q || typeof q !== 'object') return '';
    const norm = String(q.content || '').replace(/\s+/g, ' ').trim();
    return `${q.subject || 'math'}|${Number(q.grade) || 12}|${q.type || 'mcq'}|${norm}`;
  }

  function normalizeTextForDup(str) {
    return String(str || '')
      .replace(/^(?:Câu|Bài)\s*\d+\s*[\.:\)]\s*/i, '')
      .replace(/\\(?:left|right|displaystyle|textstyle|limits|nolimits|quad|qquad|,|;|!)\b/g, ' ')
      .replace(/\\(?:text|mathrm|mathbf|mathit)\s*\{([^}]*)\}/g, '$1')
      .replace(/[$`~]/g, '')
      .replace(/[.,;:!?()\[\]{}"'“”‘’–—\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function buildDupTokenSet(norm) {
    if (!norm) return new Set();
    return new Set(norm.split(' ').filter(w => w.length >= 2));
  }

  function buildDupTrigramSet(norm) {
    const compact = norm.replace(/\s+/g, '');
    const out = new Set();
    if (compact.length < 3) {
      if (compact) out.add(compact);
      return out;
    }
    for (let i = 0; i <= compact.length - 3; i++) {
      out.add(compact.slice(i, i + 3));
    }
    return out;
  }

  function diceCoeffSets(a, b) {
    if (!a || !b || a.size === 0 || b.size === 0) return 0;
    let inter = 0;
    const small = a.size <= b.size ? a : b;
    const big = a.size <= b.size ? b : a;
    small.forEach(v => { if (big.has(v)) inter++; });
    return (2 * inter) / (a.size + b.size);
  }

  function extractQuestionAuxNorm(q) {
    if (!q) return '';
    if (q.type === 'mcq' && Array.isArray(q.options)) {
      return q.options
        .map(o => normalizeTextForDup(String(o || '').replace(/^[A-D][\.\)\:]\s*/i, '')))
        .filter(Boolean)
        .sort()
        .join(' | ');
    }
    if (q.type === 'tf' && Array.isArray(q.tfItems)) {
      return q.tfItems
        .map(it => normalizeTextForDup(String((it && it.text) || '').replace(/^[a-d][\.\)\:]\s*/i, '')))
        .filter(Boolean)
        .sort()
        .join(' | ');
    }
    if (q.type === 'short') {
      return normalizeTextForDup(q.answer || '');
    }
    return '';
  }

  function prepareDupProfile(q) {
    const stemNorm = normalizeTextForDup(q && q.content);
    const auxNorm = extractQuestionAuxNorm(q);
    const fullNorm = auxNorm ? `${stemNorm} || ${auxNorm}` : stemNorm;
    return {
      stemNorm,
      auxNorm,
      fullNorm,
      stemTokens: buildDupTokenSet(stemNorm),
      stemTri: buildDupTrigramSet(stemNorm),
      auxTri: auxNorm ? buildDupTrigramSet(auxNorm) : null
    };
  }

  function computeQuestionSimilarity(q1, q2, p1Opt, p2Opt) {
    if (!q1 || !q2) return 0;
    if (q1.id && q2.id && q1.id === q2.id) return 1;
    const p1 = p1Opt || prepareDupProfile(q1);
    const p2 = p2Opt || prepareDupProfile(q2);
    if (!p1.stemNorm || !p2.stemNorm) return 0;
    if (p1.stemNorm === p2.stemNorm) {
      if (!p1.auxNorm && !p2.auxNorm) return 1;
      if (p1.auxNorm === p2.auxNorm) return 1;
      const auxSim = diceCoeffSets(p1.auxTri, p2.auxTri);
      return round2(0.82 + 0.18 * auxSim);
    }
    const lenMin = Math.min(p1.stemNorm.length, p2.stemNorm.length);
    const lenMax = Math.max(p1.stemNorm.length, p2.stemNorm.length);
    if (lenMin < 12 || (lenMin / lenMax) < 0.45) return 0;

    const tokSim = diceCoeffSets(p1.stemTokens, p2.stemTokens);
    const triSim = diceCoeffSets(p1.stemTri, p2.stemTri);
    let stemSim = 0.55 * triSim + 0.45 * tokSim;
    if (p1.auxTri && p2.auxTri && p1.auxTri.size > 0 && p2.auxTri.size > 0) {
      const auxSim = diceCoeffSets(p1.auxTri, p2.auxTri);
      stemSim = 0.78 * stemSim + 0.22 * auxSim;
    }
    return Math.min(0.99, Math.round(stemSim * 1000) / 1000);
  }

  function buildQuestionUsageMap() {
    const map = new Map();
    (state.profiles || []).forEach(p => {
      if (!p) return;
      const subj = (ExamApp.Presets && ExamApp.Presets.getSubjectName)
        ? ExamApp.Presets.getSubjectName(p.meta && p.meta.subject)
        : ((p.meta && p.meta.subject) || '');
      const label = `${subj} ${(p.meta && p.meta.grade) || ''} – ${(p.meta && p.meta.examType) || 'Hồ sơ'}`.trim();
      const register = (obj, setTag) => {
        if (!obj) return;
        TYPES.forEach(t => {
          (obj[t] || []).forEach(qid => {
            if (!qid) return;
            if (!map.has(qid)) map.set(qid, []);
            const fullLbl = setTag ? `${label} (${setTag})` : label;
            if (!map.get(qid).includes(fullLbl)) map.get(qid).push(fullLbl);
          });
        });
      };
      register(p.assignedQuestions, '');
      register(p.backupAssignedQuestions, 'Dự phòng');
    });
    return map;
  }

  function findDuplicateClustersInBank(questions, opts) {
    const list = Array.isArray(questions) ? questions.filter(q => q && q.content) : (state.questionBank || []).filter(q => q && q.content);
    const o = opts || {};
    const minSimilarity = typeof o.minSimilarity === 'number' ? o.minSimilarity : 0.78;
    const sameSubjectTypeOnly = o.sameSubjectTypeOnly !== false;
    const usageMap = buildQuestionUsageMap();

    const n = list.length;
    const profiles = list.map(q => prepareDupProfile(q));

    // Union-Find để gom các câu hỏi trùng vào từng cụm
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x) => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = (a, b) => {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    const pairSimMap = new Map();
    const recordPair = (i, j, sim) => {
      union(i, j);
      const k = i < j ? `${i}:${j}` : `${j}:${i}`;
      const prev = pairSimMap.get(k) || 0;
      if (sim > prev) pairSimMap.set(k, sim);
    };

    // 1. Khớp chính xác ngay lập tức bằng bảng băm
    const byExact = new Map();
    for (let i = 0; i < n; i++) {
      const q = list[i];
      const stem = profiles[i].stemNorm;
      if (!stem || stem.length < 8) continue;
      const key = sameSubjectTypeOnly ? `${q.subject || ''}|${q.type || ''}|${stem}` : stem;
      if (byExact.has(key)) {
        const firstIdx = byExact.get(key);
        const sim = computeQuestionSimilarity(list[firstIdx], q, profiles[firstIdx], profiles[i]);
        if (sim >= minSimilarity) recordPair(firstIdx, i, sim);
      } else {
        byExact.set(key, i);
      }
    }

    // 2. Nếu minSimilarity < 1, so sánh gần giống theo nhóm (subject|type) với lọc chỉ mục ngược
    if (minSimilarity < 1) {
      const buckets = new Map();
      for (let i = 0; i < n; i++) {
        const q = list[i];
        const bKey = sameSubjectTypeOnly ? `${q.subject || ''}|${q.type || ''}` : '__all__';
        if (!buckets.has(bKey)) buckets.set(bKey, []);
        buckets.get(bKey).push(i);
      }

      buckets.forEach(idxs => {
        if (idxs.length < 2) return;
        const tokenIndex = new Map();
        idxs.forEach(i => {
          profiles[i].stemTokens.forEach(tok => {
            if (!tokenIndex.has(tok)) tokenIndex.set(tok, []);
            tokenIndex.get(tok).push(i);
          });
        });

        for (let aPos = 0; aPos < idxs.length; aPos++) {
          const i = idxs[aPos];
          const pI = profiles[i];
          if (pI.stemNorm.length < 15) continue;

          // Thu các ứng viên chia sẻ ít nhất 2 từ khóa (hoặc >= 30% số từ khóa)
          const candCounts = new Map();
          pI.stemTokens.forEach(tok => {
            const posting = tokenIndex.get(tok);
            if (!posting || posting.length > 180) return;
            for (let k = 0; k < posting.length; k++) {
              const j = posting[k];
              if (j <= i) continue;
              candCounts.set(j, (candCounts.get(j) || 0) + 1);
            }
          });

          const minShared = Math.max(2, Math.floor(pI.stemTokens.size * 0.28));
          candCounts.forEach((cnt, j) => {
            if (cnt < minShared) return;
            const sim = computeQuestionSimilarity(list[i], list[j], pI, profiles[j]);
            if (sim >= minSimilarity) {
              recordPair(i, j, sim);
            }
          });
        }
      });
    }

    // Gom cụm có >= 2 câu hỏi
    const groups = new Map();
    for (let i = 0; i < n; i++) {
      const r = find(i);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(i);
    }

    const scoreForKeep = (q) => {
      let sc = 0;
      const used = usageMap.get(q.id) || [];
      if (used.length > 0) sc += 50 + used.length * 5;
      if (q._source === 'cloud') sc += 25;
      else if (q._source === 'seed') sc += 8;
      if (q.solution && String(q.solution).trim().length > 15) sc += 15;
      if (q.svg || q.imageDataUrl) sc += 10;
      if (q.unitId && q.chapterId) sc += 6;
      if (q.competency) sc += 3;
      sc += Math.min(10, String(q.content || '').length / 80);
      return sc;
    };

    const clusters = [];
    let totalInClusters = 0;
    let duplicateExcessCount = 0;

    groups.forEach(idxs => {
      if (idxs.length < 2) return;
      let maxSim = 0;
      let minSim = 1;
      for (let a = 0; a < idxs.length; a++) {
        for (let b = a + 1; b < idxs.length; b++) {
          const i = idxs[a], j = idxs[b];
          const k = i < j ? `${i}:${j}` : `${j}:${i}`;
          const sim = pairSimMap.has(k)
            ? pairSimMap.get(k)
            : computeQuestionSimilarity(list[i], list[j], profiles[i], profiles[j]);
          if (sim > maxSim) maxSim = sim;
          if (sim < minSim) minSim = sim;
        }
      }

      const items = idxs.map(i => {
        const q = list[i];
        return {
          question: q,
          usedIn: usageMap.get(q.id) || [],
          keepScore: scoreForKeep(q)
        };
      });
      items.sort((a, b) => b.keepScore - a.keepScore);
      const recommendedKeepId = items[0].question.id;
      const isExact = maxSim >= 0.995;

      totalInClusters += items.length;
      duplicateExcessCount += (items.length - 1);
      clusters.push({
        id: `dup_${recommendedKeepId}`,
        items,
        recommendedKeepId,
        maxSimilarity: maxSim,
        minSimilarity: minSim,
        isExact,
        subject: items[0].question.subject,
        grade: items[0].question.grade,
        type: items[0].question.type
      });
    });

    clusters.sort((a, b) => {
      if (a.isExact !== b.isExact) return a.isExact ? -1 : 1;
      if (Math.abs(b.maxSimilarity - a.maxSimilarity) > 0.005) return b.maxSimilarity - a.maxSimilarity;
      return b.items.length - a.items.length;
    });

    return {
      clusters,
      totalQuestionsScanned: n,
      totalInClusters,
      duplicateExcessCount
    };
  }

  function resetToSampleData(saveNow = true) {
    const sampleProfiles = ExamApp.SampleBank.createSampleProfiles();
    state.profiles = sampleProfiles;
    state.activeProfileId = sampleProfiles[0].id;
    state.questionBank = clone(ExamApp.SampleBank.SAMPLE_QUESTIONS).map(q => Object.assign({}, q, { _source: 'seed' }));
    state.settings = Object.assign({}, state.settings, {
      migratedSchoolYear2026_2027: true,
      migratedCleanItLabel: true,
      migratedRepairLatexV1: true,
      migratedRepairLatexV2: true,
      migratedSanitizeBbtV3: true
    });
    if (saveNow) save();
  }

  function buildCompactStateForStorage() {
    const compact = Object.assign({}, state);
    const bank = Array.isArray(state.questionBank) ? state.questionBank : [];
    // Giữ lại toàn bộ câu hỏi cục bộ VÀ các câu đã được người dùng chỉnh sửa để không bị mất sau khi tải lại
    compact.questionBank = bank
      .filter(q => q && ((q._source !== 'cloud' && q._source !== 'seed') || q._localModified === true))
      .map(q => {
        if (q.imageDataUrl && q.imageDataUrl.length > 50000) {
          return Object.assign({}, q, { imageDataUrl: '' });
        }
        return q;
      });
    return compact;
  }

  const IDB_NAME = 'ptdtnt_exam_builder_idb_v1';
  const IDB_STORE = 'kv';
  const IDB_STATE_KEY = 'full_state';
  let idbDbPromise = null;
  let idbReadyFlag = false;
  let idbWriteTimer = null;
  let lastLocalMirrorOk = true;

  function openStateIdb() {
    if (idbDbPromise) return idbDbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    idbDbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => {
          idbReadyFlag = true;
          resolve(req.result);
        };
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return idbDbPromise;
  }

  function writeStateToIdbNow() {
    return openStateIdb().then(db => {
      if (!db) return false;
      return new Promise(resolve => {
        try {
          const tx = db.transaction(IDB_STORE, 'readwrite');
          tx.objectStore(IDB_STORE).put(clone(state), IDB_STATE_KEY);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (e) {
          resolve(false);
        }
      });
    }).catch(() => false);
  }

  function scheduleIdbWrite() {
    if (typeof indexedDB === 'undefined') return;
    if (idbWriteTimer) clearTimeout(idbWriteTimer);
    idbWriteTimer = setTimeout(() => {
      idbWriteTimer = null;
      writeStateToIdbNow();
    }, 120);
  }

  async function hydrateFromIndexedDB() {
    const db = await openStateIdb();
    if (!db) return { hydrated: false, reason: 'unavailable' };
    const idbData = await new Promise(resolve => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_STATE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    if (!idbData || !Array.isArray(idbData.profiles) || idbData.profiles.length === 0) {
      // Seed IndexedDB lần đầu từ state hiện tại
      writeStateToIdbNow();
      return { hydrated: false, reason: 'seeded' };
    }
    const localTs = Date.parse((state.settings && state.settings.lastSavedAt) || '') || 0;
    const idbTs = Date.parse((idbData.settings && idbData.settings.lastSavedAt) || '') || 0;
    const localBankLen = Array.isArray(state.questionBank) ? state.questionBank.length : 0;
    const idbBankLen = Array.isArray(idbData.questionBank) ? idbData.questionBank.length : 0;
    const shouldHydrate = (idbTs > localTs + 500) || (idbBankLen > localBankLen && idbTs >= localTs - 2000);
    if (!shouldHydrate) {
      if (localTs > idbTs) writeStateToIdbNow();
      return { hydrated: false, reason: 'local_up_to_date' };
    }

    state = Object.assign({
      activeTab: state.activeTab || 'setup',
      activeProfileId: null,
      profiles: [],
      questionBank: [],
      settings: {}
    }, idbData);
    if (!state.activeProfileId || !state.profiles.find(p => p.id === state.activeProfileId)) {
      state.activeProfileId = state.profiles[0].id;
    }
    emitBankChange('idb_hydrate');
    return { hydrated: true, bankCount: (state.questionBank || []).length, profileCount: state.profiles.length };
  }

  function getStorageDiagnostics() {
    let approxKb = 0;
    try { approxKb = Math.round((JSON.stringify(state).length * 2) / 1024); } catch (e) {}
    return {
      idbSupported: typeof indexedDB !== 'undefined',
      idbReady: idbReadyFlag,
      localMirrorOk: lastLocalMirrorOk,
      bankCount: Array.isArray(state.questionBank) ? state.questionBank.length : 0,
      profileCount: Array.isArray(state.profiles) ? state.profiles.length : 0,
      approxKb
    };
  }

  let localSaveTimer = null;

  function writeLocalStorageMirrorNow() {
    state.settings = state.settings || {};
    state.settings.lastSavedAt = new Date().toISOString();
    scheduleIdbWrite();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      lastLocalMirrorOk = true;
    } catch (e) {
      const isQuota = e && (e.name === 'QuotaExceededError' || e.code === 22 || /quota/i.test(String(e.message || '')));
      if (isQuota) {
        lastLocalMirrorOk = false;
        writeStateToIdbNow();
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(buildCompactStateForStorage()));
          console.warn('localStorage vượt ngưỡng 5MB — toàn bộ dữ liệu đầy đủ đã được bảo lưu an toàn trong IndexedDB (localStorage giữ bản gọn khởi động nhanh).');
        } catch (e2) {
          console.warn('Lỗi lưu bản gọn localStorage (dữ liệu vẫn an toàn trong IndexedDB):', e2);
        }
      } else {
        console.warn('Lỗi lưu localStorage:', e);
      }
    }
    try {
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('examapp:saved', {
          detail: { ts: state.settings.lastSavedAt, localOk: lastLocalMirrorOk, idbReady: idbReadyFlag }
        }));
      }
    } catch (_) {}
  }

  function save() {
    if (localSaveTimer) {
      clearTimeout(localSaveTimer);
      localSaveTimer = null;
    }
    writeLocalStorageMirrorNow();
  }

  function saveDeferred(delayMs) {
    const ms = (typeof delayMs === 'number' && delayMs >= 0) ? delayMs : 260;
    if (localSaveTimer) clearTimeout(localSaveTimer);
    localSaveTimer = setTimeout(() => {
      localSaveTimer = null;
      writeLocalStorageMirrorNow();
    }, ms);
  }

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', () => {
      if (localSaveTimer) {
        clearTimeout(localSaveTimer);
        localSaveTimer = null;
        writeLocalStorageMirrorNow();
      }
    });
  }

  async function loadStaticSeedBank() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') {
      return { added: 0, version: '' };
    }
    try {
      const scopeSubj = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getAllowedSubjects === 'function')
        ? ExamApp.CloudBank.getAllowedSubjects()
        : null;
      const scopeLvls = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getAllowedLevels === 'function')
        ? ExamApp.CloudBank.getAllowedLevels()
        : null;
      const scopeTag = `${scopeSubj === null ? '*' : (Array.isArray(scopeSubj) ? scopeSubj.slice().sort().join(',') : '')}|${Array.isArray(scopeLvls) ? scopeLvls.slice().sort().join(',') : '*'}`;

      const resp = await fetch('./data/shared-bank.json?v=20270102_pkg3flex1', { cache: 'default' });
      if (!resp.ok) return { added: 0, version: '' };
      const data = await resp.json();
      const items = data && Array.isArray(data.questions) ? data.questions : [];
      const nextVer = String((data && data.version) || '');
      if (items.length === 0) return { added: 0, version: nextVer };

      const seedKey = `${nextVer || items.length}|${scopeTag}`;
      const existingBank = Array.isArray(state.questionBank) ? state.questionBank : [];
      if (state.settings && state.settings.seedBankSyncedKey === seedKey && existingBank.some(q => q && q._source === 'seed')) {
        return { added: 0, version: nextVer, cached: true };
      }

      const trackers = ensureDeletedTrackers();
      const deletedIds = new Set(trackers.deletedQuestionIds);
      const deletedSigs = new Set(trackers.deletedQuestionSigs);

      const bank = existingBank;
      const byId = new Map();
      const sigSet = new Set();
      bank.forEach(q => {
        if (q.id) byId.set(q.id, q);
        sigSet.add(computeQuestionSig(q));
      });

      let added = 0;
      const isSubjOk = (s) => (!ExamApp.CloudBank || typeof ExamApp.CloudBank.isSubjectAllowed !== 'function')
        ? true
        : ExamApp.CloudBank.isSubjectAllowed(s);
      const isGradeOk = (g) => (!ExamApp.CloudBank || typeof ExamApp.CloudBank.isGradeAllowed !== 'function')
        ? true
        : ExamApp.CloudBank.isGradeAllowed(g);
      items.forEach(raw => {
        if (!raw || !raw.content) return;
        const norm = sanitizeQuestionLatex(normalizeImportedJsonQuestion(raw));
        if (!norm) return;
        if (!isSubjOk(norm.subject) || !isGradeOk(norm.grade)) return;
        delete norm._needsClassify;
        const sig = computeQuestionSig(norm);
        // Tôn trọng các câu hỏi người dùng đã chủ động xóa ở lần sử dụng trước
        if ((norm.id && deletedIds.has(norm.id)) || deletedSigs.has(sig)) return;
        const existingById = norm.id ? byId.get(norm.id) : null;
        if (existingById) {
          if (!existingById._source) existingById._source = 'seed';
          if (raw.contentHash && !existingById.contentHash) existingById.contentHash = raw.contentHash;
          return;
        }
        if (sigSet.has(sig)) return;
        sigSet.add(sig);
        const newId = norm.id || uid('seed');
        const rec = Object.assign({}, norm, {
          id: newId,
          contentHash: raw.contentHash || norm.contentHash || '',
          sourceFile: raw.sourceFile || '',
          _source: 'seed'
        });
        bank.push(rec);
        byId.set(newId, rec);
        added++;
      });

      state.questionBank = bank;
      state.settings = state.settings || {};
      const verChanged = nextVer && state.settings.seedBankVersion !== nextVer;
      const keyChanged = state.settings.seedBankSyncedKey !== seedKey;
      if (nextVer) state.settings.seedBankVersion = nextVer;
      state.settings.seedBankSyncedKey = seedKey;
      if (added > 0 || verChanged || keyChanged) {
        saveDeferred(300);
        if (added > 0) emitBankChange('seed');
      }
      return { added, version: nextVer };
    } catch (err) {
      console.warn('Không tải được data/shared-bank.json:', err);
      return { added: 0, version: '' };
    }
  }

  const LEGACY_COMPETENCY_MAP = {
    GQVĐ: 'GQ', GQVD: 'GQ', MHH: 'MH', GTTH: 'GT', SDCC: 'CC',
    VL_NT: 'NTVL', VL_TH: 'THVL', VL_VD: 'VDKT',
    HH_NT: 'NTHH', HH_TH: 'THHH', HH_VD: 'VDKT',
    SH_NT: 'NTSH', SH_TH: 'THSH', SH_VD: 'VDKT',
    TN_NT: 'NTKHTN', TN_TH: 'THKHTN', TN_VD: 'VDKT',
    LS_TH: 'THLS', LS_NT: 'NTLS', LS_VD: 'VDKT',
    DL_NT: 'NTĐL', DL_TT: 'THĐL', DL_TH: 'THĐL', DL_VD: 'VDKT',
    LD_NT: 'NTLS', LD_TT: 'THĐL', LD_VD: 'VDKT',
    CD_HV: 'ĐCHV', CD_PL: 'THHĐ', CD_VD: 'THHĐ', CD_BT: 'PTBT',
    KP_NT: 'ĐCHV', KP_PL: 'THHĐ', KP_VD: 'THHĐ', KP_BT: 'PTBT',
    CN_NT: 'NTCN', CN_GT: 'GTCN', CN_SD: 'SDCN', CN_DG: 'ĐGCN', CN_TK: 'TKCN', CN_VD: 'SDCN',
    TA_NN: 'KTNN', TA_DH: 'ĐH', TA_V: 'V', TA_GT: 'GT',
    NV_DH: 'ĐH', NV_VIET: 'V', NV_NN: 'NN', NV_VH: 'VH'
  };

  function normalizeLegacyCompetencyCode(subject, code) {
    const raw = String(code || '').trim();
    if (!raw) return '';
    const mapped = LEGACY_COMPETENCY_MAP[raw] || raw;
    if (ExamApp.Presets && typeof ExamApp.Presets.getCompetenciesBySubject === 'function') {
      const valid = ExamApp.Presets.getCompetenciesBySubject(subject || 'math') || [];
      if (valid.some(c => c.code === mapped)) return mapped;
    }
    return mapped;
  }

  function syncCloudQuestions(cloudList) {
    const list = Array.isArray(cloudList) ? cloudList : [];
    const trackers = ensureDeletedTrackers();
    const pendingDelSet = new Set(trackers.pendingCloudDeletes);
    const bank = Array.isArray(state.questionBank) ? state.questionBank : [];

    // Giữ bản chỉnh sửa cục bộ mới hơn của các câu cloud đang chờ đẩy lên
    const localModifiedCloudById = new Map();
    bank.forEach(q => {
      if (q && q._source === 'cloud' && q._localModified === true && q.id) {
        localModifiedCloudById.set(q.id, q);
      }
    });

    const nonCloud = bank.filter(q => q && q._source !== 'cloud');
    const nonCloudBySig = new Map();
    nonCloud.forEach((q, idx) => {
      nonCloudBySig.set(computeQuestionSig(q), idx);
    });

    const merged = nonCloud.slice();
    const removedLocalIdxs = new Set();

    list.forEach(cq => {
      if (!cq || !cq.content) return;
      if (cq.id && pendingDelSet.has(cq.id)) return;
      const clean = sanitizeQuestionLatex(Object.assign({}, cq, { _source: 'cloud' }));
      if (clean.competency) clean.competency = normalizeLegacyCompetencyCode(clean.subject, clean.competency);
      const sig = computeQuestionSig(clean);
      if (nonCloudBySig.has(sig)) {
        const oldIdx = nonCloudBySig.get(sig);
        const oldQ = nonCloud[oldIdx];
        // Chỉ nâng cấp sang bản Đám mây nếu bản cục bộ không có thay đổi mới chưa đồng bộ
        if (!oldQ || oldQ._localModified !== true) {
          removedLocalIdxs.add(oldIdx);
          if (oldQ && oldQ.id && clean.id && oldQ.id !== clean.id) {
            replaceQuestionIdInProfiles(oldQ.id, clean.id);
          }
        }
      }
      const modLocal = clean.id ? localModifiedCloudById.get(clean.id) : null;
      if (modLocal) {
        merged.push(modLocal);
      } else {
        merged.push(clean);
      }
    });

    const finalBank = [];
    for (let i = 0; i < merged.length; i++) {
      if (i < nonCloud.length && removedLocalIdxs.has(i)) continue;
      finalBank.push(merged[i]);
    }
    state.questionBank = finalBank;
    saveDeferred(280);
    emitBankChange('cloud');
  }

  function getState() {
    return state;
  }

  function getVisibleProfiles() {
    const cb = ExamApp.CloudBank;
    const allowedSubjs = (cb && typeof cb.getAllowedSubjects === 'function') ? cb.getAllowedSubjects() : null;
    const allowedLvls = (cb && typeof cb.getAllowedLevels === 'function') ? cb.getAllowedLevels() : null;
    if (allowedSubjs === null && allowedLvls === null) return state.profiles.slice();
    if (Array.isArray(allowedSubjs) && allowedSubjs.length === 0) return [];
    if (Array.isArray(allowedLvls) && allowedLvls.length === 0) return [];
    return state.profiles.filter(p => {
      if (!p || !p.meta) return false;
      const subjOk = allowedSubjs === null || allowedSubjs.includes(p.meta.subject);
      const gr = parseInt(p.meta.grade, 10);
      const gradeOk = allowedLvls === null
        || (gr >= 6 && gr <= 9 && allowedLvls.includes('THCS'))
        || (gr >= 10 && gr <= 12 && allowedLvls.includes('THPT'));
      return subjOk && gradeOk;
    });
  }

  function getActiveProfile() {
    const visible = getVisibleProfiles();
    if (visible.length > 0) {
      return visible.find(p => p.id === state.activeProfileId) || visible[0];
    }
    return state.profiles.find(p => p.id === state.activeProfileId) || state.profiles[0] || null;
  }

  function setActiveProfile(id) {
    const hit = state.profiles.find(p => p.id === id);
    if (!hit) return;
    if (hit.meta && ExamApp.CloudBank) {
      if (typeof ExamApp.CloudBank.isSubjectAllowed === 'function' && !ExamApp.CloudBank.isSubjectAllowed(hit.meta.subject)) {
        return;
      }
      if (typeof ExamApp.CloudBank.isGradeAllowed === 'function' && !ExamApp.CloudBank.isGradeAllowed(hit.meta.grade)) {
        return;
      }
    }
    state.activeProfileId = id;
    save();
  }

  function populateDefaultMatrixRows(profile, opts) {
    if (!profile || !profile.meta) return { added: 0, distributed: false };
    const o = opts || {};
    const m = profile.meta;
    const semKey = String(m.semester || 'hk1').toLowerCase();
    const chaps = getCurriculumForProfile(profile) || getCurriculumBySubjectGrade(m.subject, m.grade) || [];
    if (!Array.isArray(profile.matrixRows)) profile.matrixRows = [];

    let added = 0;
    if (profile.matrixRows.length === 0 || o.forceReplace) {
      const units = [];
      chaps.forEach(ch => (ch.units || []).forEach(u => {
        const uSem = u.semester || ch.semester || '';
        const matchSem = semKey === 'all'
          || !uSem
          || ((semKey === 'gk1' || semKey === 'hk1')
            ? (uSem === 'gk1' || uSem === 'hk1')
            : (uSem === 'gk2' || uSem === 'hk2'));
        if (matchSem) units.push({ ch, u });
      }));
      const picked = (units.length > 0 ? units : chaps.flatMap(ch => (ch.units || []).map(u => ({ ch, u })))).slice(0, Number(o.maxUnits) || 4);
      const normY = (v) => Array.isArray(v)
        ? v.map(x => {
            const s = String(x || '').trim();
            return s ? (s.startsWith('-') ? s : '- ' + s) : '';
          }).filter(Boolean).join('\n')
        : String(v || '');
      const nextRows = picked.map(({ ch, u }) => ({
        id: uid('row'),
        chapterId: ch.id,
        chapterName: ch.name,
        unitId: u.id,
        unitName: u.name,
        periods: 3,
        yccd: u.yccd ? { biet: normY(u.yccd.biet), hieu: normY(u.yccd.hieu), vd: normY(u.yccd.vd) } : { biet: '', hieu: '', vd: '' },
        counts: {
          mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
          tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
          short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
          essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }
        },
        essayPoints: 0,
        compCodes: {}
      }));
      profile.matrixRows = nextRows;
      added = nextRows.length;
    }

    let distributed = false;
    if (o.distribute !== false && profile.matrixRows.length > 0) {
      const curStats = computeMatrixStats(profile);
      if (o.forceDistribute || (curStats.totalPoints || 0) <= 0.01) {
        try {
          const distRes = autoDistributeMatrix(profile, { dryRun: false });
          if (distRes && distRes.ok) {
            distributed = true;
            if (typeof syncSpecWithMatrixAndExam === 'function') {
              syncSpecWithMatrixAndExam(profile);
            }
          }
        } catch (e) {}
      }
    }
    return { added, distributed, rowCount: profile.matrixRows.length };
  }

  function createNewProfile(opts) {
    const o = opts || {};
    let subject = o.subject || 'math';
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.isSubjectAllowed === 'function' && !ExamApp.CloudBank.isSubjectAllowed(subject)) {
      subject = ExamApp.CloudBank.getFirstAllowedSubject ? ExamApp.CloudBank.getFirstAllowedSubject() : 'math';
    }
    const subjInfo = (ExamApp.Presets && ExamApp.Presets.getSubjectInfo) ? ExamApp.Presets.getSubjectInfo(subject) : null;
    const validGrades = (ExamApp.Presets && typeof ExamApp.Presets.getGradesForSubject === 'function')
      ? ExamApp.Presets.getGradesForSubject(subject)
      : ((subjInfo && Array.isArray(subjInfo.grades) && subjInfo.grades.length > 0) ? subjInfo.grades : [10, 11, 12]);
    let grade = Number(o.grade || (subjInfo && subjInfo.defaultGrade) || validGrades[0] || 10);
    if (!validGrades.includes(grade)) {
      const defGr = subjInfo && subjInfo.defaultGrade;
      grade = (defGr && validGrades.includes(defGr))
        ? defGr
        : (validGrades.includes(8) && validGrades[validGrades.length - 1] <= 9
            ? 8
            : (validGrades.includes(11) ? 11 : validGrades[validGrades.length - 1]));
    }
    const levelSchool = grade <= 9 ? 'THCS' : 'THPT';
    const preset = (ExamApp.Presets && ExamApp.Presets.getDefaultPresetForSubject)
      ? ExamApp.Presets.getDefaultPresetForSubject(subject, grade)
      : ExamApp.Presets.PRESETS.THPT_7_3;

    const semExamDefaults = {
      gk1: 'KIỂM TRA GIỮA KÌ I',
      hk1: 'KIỂM TRA CUỐI KÌ I',
      gk2: 'KIỂM TRA GIỮA KÌ II',
      hk2: 'KIỂM TRA CUỐI KÌ II',
      all: 'KIỂM TRA CUỐI NĂM'
    };
    const semKey = o.semester || 'hk1';

    const prof = {
      id: uid('prof'),
      updatedAt: new Date().toISOString(),
      meta: {
        department: ExamApp.Presets.DEFAULT_ORG.department,
        school: ExamApp.Presets.DEFAULT_ORG.school,
        group: (subjInfo && subjInfo.defaultGroup) || ExamApp.Presets.DEFAULT_ORG.group,
        subject,
        levelSchool,
        grade,
        itTrack: 'ICT',
        semester: semKey,
        examType: o.examType || semExamDefaults[semKey] || 'KIỂM TRA CUỐI KÌ I',
        schoolYear: ExamApp.Presets.DEFAULT_ORG.schoolYear,
        duration: (subjInfo && subjInfo.defaultDuration) ? Number(subjInfo.defaultDuration) : (subject === 'it' ? 45 : 90),
        regulationMode: o.regulationMode || 'school_custom',
        referenceDoc: o.referenceDoc || ((o.regulationMode === 'cv7991')
          ? ExamApp.Presets.DEFAULT_ORG.referenceDoc
          : (ExamApp.Presets && ExamApp.Presets.REGULATION_MODES && ExamApp.Presets.REGULATION_MODES.school_custom
            ? ExamApp.Presets.REGULATION_MODES.school_custom.defaultRefDoc
            : ExamApp.Presets.DEFAULT_ORG.referenceDoc)),
        presetId: preset.id,
        tfScoringMode: preset.tfScoringMode || 'tnthpt_2026',
        weights: clone(preset.weights),
        targets: clone(preset.targets),
        targetLevels: clone(preset.targetLevels)
      },
      matrixRows: [],
      assignedQuestions: { mcq: [], tf: [], short: [], essay: [] },
      mixedVariants: []
    };

    // Tự nạp sẵn 3–4 đơn vị kiến thức học kì tương ứng nếu có để giáo viên thao tác ngay
    if (o.autoPopulateRows) {
      populateDefaultMatrixRows(prof, { distribute: true });
    }

    state.profiles.unshift(prof);
    state.activeProfileId = prof.id;
    save();
    return prof;
  }

  function enforceAllowedScope(allowedSubjects, allowedLevels) {
    const lvls = (allowedLevels === undefined && ExamApp.CloudBank && typeof ExamApp.CloudBank.getAllowedLevels === 'function')
      ? ExamApp.CloudBank.getAllowedLevels()
      : allowedLevels;
    if (allowedSubjects === null && (lvls === null || lvls === undefined)) return false;
    if (Array.isArray(allowedSubjects) && allowedSubjects.length === 0) return false;
    if (Array.isArray(lvls) && lvls.length === 0) return false;

    const isSubjOk = (s) => allowedSubjects === null || (Array.isArray(allowedSubjects) && allowedSubjects.includes(s));
    const isGradeOk = (g) => {
      if (lvls === null || lvls === undefined) return true;
      const n = parseInt(g, 10);
      return (n >= 6 && n <= 9 && lvls.includes('THCS')) || (n >= 10 && n <= 12 && lvls.includes('THPT'));
    };

    let changed = false;
    const allowedProfiles = state.profiles.filter(p => p && p.meta && isSubjOk(p.meta.subject) && isGradeOk(p.meta.grade));
    if (allowedProfiles.length === 0) {
      const candidateSubjs = allowedSubjects === null
        ? ((ExamApp.Presets && ExamApp.Presets.SUBJECTS) ? ExamApp.Presets.SUBJECTS.map(s => s.id) : ['math'])
        : allowedSubjects;
      let primarySubj = candidateSubjs[0] || 'math';
      let primaryGrade = 11;
      for (const sId of candidateSubjs) {
        const info = (ExamApp.Presets && ExamApp.Presets.getSubjectInfo) ? ExamApp.Presets.getSubjectInfo(sId) : null;
        const allGrs = (info && Array.isArray(info.grades)) ? info.grades : [10, 11, 12];
        const okGrs = allGrs.filter(isGradeOk);
        if (okGrs.length > 0) {
          primarySubj = sId;
          if (info && info.defaultGrade && okGrs.includes(info.defaultGrade)) {
            primaryGrade = info.defaultGrade;
          } else if (okGrs.includes(8) && okGrs[okGrs.length - 1] <= 9) {
            primaryGrade = 8;
          } else if (okGrs.includes(11)) {
            primaryGrade = 11;
          } else {
            primaryGrade = okGrs[okGrs.length - 1];
          }
          break;
        }
      }
      createNewProfile({
        subject: primarySubj,
        grade: primaryGrade,
        semester: 'hk1',
        autoPopulateRows: true
      });
      changed = true;
    } else {
      const cur = state.profiles.find(p => p.id === state.activeProfileId);
      if (!cur || !cur.meta || !isSubjOk(cur.meta.subject) || !isGradeOk(cur.meta.grade)) {
        state.activeProfileId = allowedProfiles[0].id;
        save();
        changed = true;
      }
    }
    return changed;
  }

  function enforceAllowedSubjects(allowedSubjects) {
    return enforceAllowedScope(allowedSubjects, undefined);
  }

  function duplicateActiveProfile() {
    const cur = getActiveProfile();
    if (!cur) return null;
    const copy = clone(cur);
    copy.id = uid('prof');
    copy.meta.examType = cur.meta.examType + ' (Bản sao)';
    copy.updatedAt = new Date().toISOString();
    state.profiles.unshift(copy);
    state.activeProfileId = copy.id;
    save();
    return copy;
  }

  function deleteProfile(id) {
    const visible = getVisibleProfiles();
    if (visible.length <= 1) return false;
    if (!visible.some(p => p.id === id)) return false;
    state.profiles = state.profiles.filter(p => p.id !== id);
    if (state.activeProfileId === id) {
      const remaining = getVisibleProfiles();
      state.activeProfileId = (remaining[0] || state.profiles[0]).id;
    }
    save();
    return true;
  }

  function getMetaTargets(profile) {
    const m = (profile && profile.meta) || {};
    const preset = ExamApp.Presets.PRESETS[m.presetId] || ExamApp.Presets.PRESETS.THPT_7_3;
    const t = m.targets || {};
    const fallbackTf = (typeof t.tfItems === 'number') ? Math.round(t.tfItems / 4) : preset.targets.tfCount;
    return {
      mcqCount: (typeof t.mcqCount === 'number') ? t.mcqCount : preset.targets.mcqCount,
      tfCount: (typeof t.tfCount === 'number') ? t.tfCount : fallbackTf,
      shortCount: (typeof t.shortCount === 'number') ? t.shortCount : preset.targets.shortCount,
      essayCount: (typeof t.essayCount === 'number') ? t.essayCount : preset.targets.essayCount
    };
  }

  function getCurriculumBySubjectGrade(subject, grade) {
    const tree = (ExamApp.Curriculum && (ExamApp.Curriculum[subject] || ExamApp.Curriculum.math)) || {};
    return tree[Number(grade)] || [];
  }

  function getCurriculumForProfile(profile) {
    const m = (profile && profile.meta) || {};
    return getCurriculumBySubjectGrade(m.subject || 'math', m.grade || 12);
  }

  function pruneInvalidMatrixRows(profile) {
    if (!profile || !Array.isArray(profile.matrixRows)) return false;
    const chapters = getCurriculumForProfile(profile) || [];
    if (chapters.length === 0) return false;
    const orderMap = new Map();
    let idx = 0;
    chapters.forEach(ch => (ch.units || []).forEach(u => orderMap.set(u.id, idx++)));
    const beforeLen = profile.matrixRows.length;
    profile.matrixRows = profile.matrixRows.filter(r => r.isCustom || orderMap.has(r.unitId));
    profile.matrixRows.sort((a, b) => {
      const ia = orderMap.has(a.unitId) ? orderMap.get(a.unitId) : 99999;
      const ib = orderMap.has(b.unitId) ? orderMap.get(b.unitId) : 99999;
      return ia - ib;
    });
    return profile.matrixRows.length !== beforeLen;
  }

  function getActiveTypes(profile, existingStats) {
    const stats = existingStats || computeMatrixStats(profile);
    const mt = getMetaTargets(profile);
    const active = TYPES.filter(t => {
      const tgt = t === 'tf' ? mt.tfCount : mt[`${t}Count`];
      return (tgt > 0) || ((stats.counters && stats.counters[t]) > 0);
    });
    return active.length > 0 ? active : TYPES.slice();
  }

  // Tính toán toàn bộ Ma trận: số câu (4 mức NB-TH-VDT-VDC & quy đổi 3 mức CV 7991), số thứ tự câu, điểm, tỉ lệ %, tổng cột
  function computeMatrixStats(profile) {
    const rows = profile.matrixRows || [];
    const w = (profile.meta && profile.meta.weights) || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };

    const counters = { mcq: 0, tf: 0, short: 0, essay: 0 };
    const colCounts = {};
    const colPoints = {};
    const colCounts4 = {};
    const colPoints4 = {};
    TYPES.forEach(t => {
      LEVELS.forEach(l => {
        colCounts[`${t}-${l}`] = 0;
        colPoints[`${t}-${l}`] = 0;
      });
      LEVELS_4.forEach(l4 => {
        colCounts4[`${t}-${l4}`] = 0;
        colPoints4[`${t}-${l4}`] = 0;
      });
    });

    const rowStats = rows.map(row => {
      const counts = row.counts || {};
      const cellNumbers = {};
      const cellNumbers4 = {};
      let rBiet = 0, rHieu = 0, rVdt = 0, rVdc = 0;
      let rPoints = 0;
      let rEssayCount = 0;
      const essayNorm = normalizeCellCounts(counts.essay);

      TYPES.forEach(t => {
        const nc = t === 'essay' ? essayNorm : normalizeCellCounts(counts[t]);
        const rowTfTotal = t === 'tf' ? (nc.biet + nc.hieu + nc.vdt + nc.vdc) : 0;
        const canInterleaveTf = t === 'tf' && rowTfTotal >= 8 && (rowTfTotal % 4 === 0) && (counters.tf % 4 === 0);
        const tfPreLabels = canInterleaveTf ? { biet: [], hieu: [], vdt: [], vdc: [] } : null;
        if (canInterleaveTf) {
          const kQ = rowTfTotal / 4;
          const baseQ = Math.floor(counters.tf / 4) + 1;
          const subIdx = Array(kQ).fill(0);
          let rr = 0;
          LEVELS_4.forEach(l4 => {
            for (let i = 0; i < nc[l4]; i++) {
              const qi = rr % kQ;
              rr++;
              const ch = String.fromCharCode(97 + subIdx[qi]);
              subIdx[qi]++;
              tfPreLabels[l4].push(`${baseQ + qi}${ch}`);
            }
          });
          counters.tf += rowTfTotal;
        }

        LEVELS_4.forEach(l4 => {
          const c = nc[l4];
          colCounts4[`${t}-${l4}`] += c;

          if (l4 === 'biet') rBiet += c;
          else if (l4 === 'hieu') rHieu += c;
          else if (l4 === 'vdt') rVdt += c;
          else rVdc += c;

          let labels = [];
          if (canInterleaveTf) {
            labels = tfPreLabels[l4];
          } else {
            for (let i = 0; i < c; i++) {
              counters[t] += 1;
              if (t === 'tf') {
                const qIdx = Math.floor((counters.tf - 1) / 4) + 1;
                const subChar = String.fromCharCode(97 + ((counters.tf - 1) % 4)); // a, b, c, d
                labels.push(`${qIdx}${subChar}`);
              } else {
                labels.push(String(counters[t]));
              }
            }
          }
          cellNumbers4[`${t}-${l4}`] = labels;

          if (t !== 'essay') {
            const pts = c * (Number(w[t]) || 0);
            rPoints += pts;
            colPoints4[`${t}-${l4}`] += pts;
          } else {
            rEssayCount += c;
          }
        });

        colCounts[`${t}-biet`] += nc.biet;
        colCounts[`${t}-hieu`] += nc.hieu;
        colCounts[`${t}-vd`] += nc.vd;
        cellNumbers[`${t}-biet`] = cellNumbers4[`${t}-biet`];
        cellNumbers[`${t}-hieu`] = cellNumbers4[`${t}-hieu`];
        cellNumbers[`${t}-vd`] = [...cellNumbers4[`${t}-vdt`], ...cellNumbers4[`${t}-vdc`]];

        if (t !== 'essay') {
          const wt = Number(w[t]) || 0;
          colPoints[`${t}-biet`] += nc.biet * wt;
          colPoints[`${t}-hieu`] += nc.hieu * wt;
          colPoints[`${t}-vd`] += nc.vd * wt;
        }
      });

      // Tự luận: cho phép giáo viên gán tổng điểm Tự luận riêng cho dòng hoặc mặc định c * essayDefault
      let rowEssayPts = 0;
      if (rEssayCount > 0) {
        const customPts = Number(row.essayPoints);
        rowEssayPts = (Number.isFinite(customPts) && customPts > 0) ? customPts : (rEssayCount * (Number(w.essayDefault) || 0));
        const perEssay = rowEssayPts / rEssayCount;
        LEVELS_4.forEach(l4 => {
          colPoints4[`essay-${l4}`] += essayNorm[l4] * perEssay;
        });
        colPoints['essay-biet'] += essayNorm.biet * perEssay;
        colPoints['essay-hieu'] += essayNorm.hieu * perEssay;
        colPoints['essay-vd'] += essayNorm.vd * perEssay;
        rPoints += rowEssayPts;
      }

      const rVd = rVdt + rVdc;
      return {
        rowId: row.id,
        cellNumbers,
        cellNumbers4,
        totalsByLevel: { biet: rBiet, hieu: rHieu, vd: rVd },
        totalsByLevel4: { biet: rBiet, hieu: rHieu, vdt: rVdt, vdc: rVdc },
        rowPoints: round2(rPoints),
        rowEssayPts: round2(rowEssayPts)
      };
    });

    const typePoints = {
      mcq: round2(colPoints['mcq-biet'] + colPoints['mcq-hieu'] + colPoints['mcq-vd']),
      tf: round2(colPoints['tf-biet'] + colPoints['tf-hieu'] + colPoints['tf-vd']),
      short: round2(colPoints['short-biet'] + colPoints['short-hieu'] + colPoints['short-vd']),
      essay: round2(colPoints['essay-biet'] + colPoints['essay-hieu'] + colPoints['essay-vd'])
    };

    const levelCounts = {
      biet: TYPES.reduce((s, t) => s + colCounts[`${t}-biet`], 0),
      hieu: TYPES.reduce((s, t) => s + colCounts[`${t}-hieu`], 0),
      vd: TYPES.reduce((s, t) => s + colCounts[`${t}-vd`], 0)
    };

    const levelCounts4 = {
      biet: TYPES.reduce((s, t) => s + colCounts4[`${t}-biet`], 0),
      hieu: TYPES.reduce((s, t) => s + colCounts4[`${t}-hieu`], 0),
      vdt: TYPES.reduce((s, t) => s + colCounts4[`${t}-vdt`], 0),
      vdc: TYPES.reduce((s, t) => s + colCounts4[`${t}-vdc`], 0)
    };

    const levelPoints = {
      biet: round2(TYPES.reduce((s, t) => s + colPoints[`${t}-biet`], 0)),
      hieu: round2(TYPES.reduce((s, t) => s + colPoints[`${t}-hieu`], 0)),
      vd: round2(TYPES.reduce((s, t) => s + colPoints[`${t}-vd`], 0))
    };

    const levelPoints4 = {
      biet: round2(TYPES.reduce((s, t) => s + colPoints4[`${t}-biet`], 0)),
      hieu: round2(TYPES.reduce((s, t) => s + colPoints4[`${t}-hieu`], 0)),
      vdt: round2(TYPES.reduce((s, t) => s + colPoints4[`${t}-vdt`], 0)),
      vdc: round2(TYPES.reduce((s, t) => s + colPoints4[`${t}-vdc`], 0))
    };

    const totalPoints = round2(typePoints.mcq + typePoints.tf + typePoints.short + typePoints.essay);
    const totalItems = levelCounts.biet + levelCounts.hieu + levelCounts.vd;

    const denom = totalPoints > 0 ? totalPoints : 1;
    rowStats.forEach(rs => {
      rs.percent = totalPoints > 0 ? round2((rs.rowPoints / totalPoints) * 100) : 0;
    });

    const typePercents = {
      mcq: totalPoints > 0 ? round2((typePoints.mcq / denom) * 100) : 0,
      tf: totalPoints > 0 ? round2((typePoints.tf / denom) * 100) : 0,
      short: totalPoints > 0 ? round2((typePoints.short / denom) * 100) : 0,
      essay: totalPoints > 0 ? round2((typePoints.essay / denom) * 100) : 0
    };

    const levelPercents = {
      biet: totalPoints > 0 ? round2((levelPoints.biet / denom) * 100) : 0,
      hieu: totalPoints > 0 ? round2((levelPoints.hieu / denom) * 100) : 0,
      vd: totalPoints > 0 ? round2((levelPoints.vd / denom) * 100) : 0
    };

    const levelPercents4 = {
      biet: totalPoints > 0 ? round2((levelPoints4.biet / denom) * 100) : 0,
      hieu: totalPoints > 0 ? round2((levelPoints4.hieu / denom) * 100) : 0,
      vdt: totalPoints > 0 ? round2((levelPoints4.vdt / denom) * 100) : 0,
      vdc: totalPoints > 0 ? round2((levelPoints4.vdc / denom) * 100) : 0
    };

    const tfQuestionCount = Math.ceil(counters.tf / 4);

    return {
      rowStats,
      colCounts,
      colPoints,
      colCounts4,
      colPoints4,
      counters,
      tfQuestionCount,
      typePoints,
      typePercents,
      levelCounts,
      levelCounts4,
      levelPoints,
      levelPoints4,
      levelPercents,
      levelPercents4,
      totalPoints,
      totalItems
    };
  }

  function describePointSteps(absPts, weights) {
    const w = weights || {};
    const candidates = [
      { label: 'câu NLC', w: Number(w.mcq) || 0 },
      { label: 'ý Đúng–Sai', w: Number(w.tf) || 0 },
      { label: 'câu TLN', w: Number(w.short) || 0 },
      { label: 'câu Tự luận', w: Number(w.essayDefault) || 0 }
    ].filter(c => c.w > 0);

    const exact = [];
    const approx = [];
    candidates.forEach(c => {
      const cnt = absPts / c.w;
      const rounded = Math.round(cnt);
      if (rounded >= 1 && Math.abs(rounded * c.w - absPts) < 0.015) {
        exact.push(`${rounded} ${c.label} (${formatVnNum(c.w)}đ)`);
      } else if (cnt >= 0.5) {
        approx.push(`~${Math.max(1, rounded)} ${c.label} (${formatVnNum(c.w)}đ)`);
      }
    });
    const list = (exact.length > 0 ? exact : approx).slice(0, 3);
    return list.length > 0 ? list.join(' hoặc ') : `${formatVnNum(absPts, 2)}đ`;
  }

  function computeRatioGuidance(profile, existingStats) {
    const stats = existingStats || computeMatrixStats(profile);
    const m = (profile && profile.meta) || {};
    const w = m.weights || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const target = m.targetLevels || { biet: 40, hieu: 30, vd: 30 };

    const numOr = (v, def) => (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))) ? Number(v) : def;
    const tBiet = Math.max(0, numOr(target.biet, 40));
    const tHieu = Math.max(0, numOr(target.hieu, 30));
    const tVd = Math.max(0, numOr(target.vd, 30));
    const targetPts = {
      biet: round2((10 * tBiet) / 100),
      hieu: round2((10 * tHieu) / 100),
      vd: round2((10 * tVd) / 100)
    };
    const deltaPts = {
      biet: round2(targetPts.biet - stats.levelPoints.biet),
      hieu: round2(targetPts.hieu - stats.levelPoints.hieu),
      vd: round2(targetPts.vd - stats.levelPoints.vd)
    };

    const isTenPts = Math.abs(stats.totalPoints - 10) <= 0.01;
    const isBalanced = isTenPts &&
      Math.abs(deltaPts.biet) <= 0.05 &&
      Math.abs(deltaPts.hieu) <= 0.05 &&
      Math.abs(deltaPts.vd) <= 0.05;

    const labelOf = {
      biet: 'Nhận biết (NB)',
      hieu: 'Thông hiểu (TH)',
      vd: 'Vận dụng (VDT/VDC)'
    };

    const suggestions = [];
    if (stats.totalPoints <= 0) {
      suggestions.push({
        type: 'tip',
        text: `Ma trận chưa có câu hỏi. Mục tiêu trên thang 10 điểm: ${formatVnNum(targetPts.biet)}đ NB (${target.biet}%), ${formatVnNum(targetPts.hieu)}đ TH (${target.hieu}%), ${formatVnNum(targetPts.vd)}đ VD (${target.vd}%, nên chia khoảng 2/3 VDT + 1/3 VDC).`
      });
    } else if (isBalanced) {
      suggestions.push({
        type: 'ok',
        text: `Ma trận đã đạt chuẩn 10,00 điểm và đúng tỉ lệ mục tiêu ${target.biet}% Biết – ${target.hieu}% Hiểu – ${target.vd}% Vận dụng (gồm ${formatVnNum(stats.levelPercents4.vdt)}% VDT + ${formatVnNum(stats.levelPercents4.vdc)}% VDC).`
      });
    } else if (isTenPts) {
      const surpluses = ['biet', 'hieu', 'vd']
        .filter(k => deltaPts[k] < -0.01)
        .map(k => ({ k, amt: round2(-deltaPts[k]) }));
      const deficits = ['biet', 'hieu', 'vd']
        .filter(k => deltaPts[k] > 0.01)
        .map(k => ({ k, amt: round2(deltaPts[k]) }));

      let si = 0, di = 0;
      while (si < surpluses.length && di < deficits.length) {
        const ex = surpluses[si];
        const def = deficits[di];
        const movePts = round2(Math.min(ex.amt, def.amt));
        if (movePts > 0.01) {
          const steps = describePointSteps(movePts, w);
          const vdNote = def.k === 'vd' ? ' (ưu tiên phân bổ vào VDT hoặc VDC)' : '';
          suggestions.push({
            type: 'warn',
            text: `Chuyển ${formatVnNum(movePts)} điểm từ mức ${labelOf[ex.k]} sang ${labelOf[def.k]}${vdNote} — gợi ý: ${steps}.`
          });
        }
        ex.amt = round2(ex.amt - movePts);
        def.amt = round2(def.amt - movePts);
        if (ex.amt <= 0.01) si++;
        if (def.amt <= 0.01) di++;
      }
    } else if (stats.totalPoints < 10) {
      const needTotal = round2(10 - stats.totalPoints);
      suggestions.push({
        type: 'warn',
        text: `Tổng điểm hiện là ${formatVnNum(stats.totalPoints)}/10đ (còn thiếu ${formatVnNum(needTotal)}đ).`
      });
      ['biet', 'hieu', 'vd'].forEach(k => {
        if (deltaPts[k] > 0.01) {
          const steps = describePointSteps(deltaPts[k], w);
          const vdHint = k === 'vd'
            ? ` (gợi ý chia khoảng ${formatVnNum(round2((deltaPts[k] * 2) / 3))}đ VDT + ${formatVnNum(round2(deltaPts[k] / 3))}đ VDC)`
            : '';
          suggestions.push({
            type: 'tip',
            text: `Cần bổ sung +${formatVnNum(deltaPts[k])}đ vào mức ${labelOf[k]}${vdHint}: khoảng ${steps}.`
          });
        } else if (deltaPts[k] < -0.01) {
          const excess = round2(-deltaPts[k]);
          suggestions.push({
            type: 'warn',
            text: `Mức ${labelOf[k]} đang vượt mục tiêu ${formatVnNum(excess)}đ — nên giảm bớt khoảng ${describePointSteps(excess, w)}.`
          });
        }
      });
    } else {
      const overTotal = round2(stats.totalPoints - 10);
      suggestions.push({
        type: 'warn',
        text: `Tổng điểm hiện là ${formatVnNum(stats.totalPoints)}/10đ (đang dư ${formatVnNum(overTotal)}đ).`
      });
      ['biet', 'hieu', 'vd'].forEach(k => {
        if (deltaPts[k] < -0.01) {
          const excess = round2(-deltaPts[k]);
          suggestions.push({
            type: 'tip',
            text: `Giảm bớt ${formatVnNum(excess)}đ ở mức ${labelOf[k]}: khoảng ${describePointSteps(excess, w)}.`
          });
        } else if (deltaPts[k] > 0.01) {
          suggestions.push({
            type: 'tip',
            text: `Mức ${labelOf[k]} còn thiếu +${formatVnNum(deltaPts[k])}đ so với mục tiêu ${target[k]}%.`
          });
        }
      });
    }

    if (stats.levelPoints.vd >= 2.0 && stats.levelPoints4.vdc === 0) {
      suggestions.push({
        type: 'tip',
        text: `Mức Vận dụng hiện dồn 100% vào VDT (${formatVnNum(stats.levelPoints4.vdt)}đ); thầy có thể tách khoảng 0,5–1,0 điểm sang Vận dụng cao (VDC) để tăng độ phân hóa.`
      });
    }

    return {
      target,
      targetPts,
      deltaPts,
      isBalanced,
      suggestions
    };
  }

  function autoDistributeMatrix(profile, opts) {
    const o = opts || {};
    const dryRun = Boolean(o.dryRun);
    const rows = profile && profile.matrixRows;
    if (!rows || rows.length === 0) {
      return {
        ok: false,
        message: 'Chưa có bài học nào trong Ma trận. Hãy chọn bài học ở Tab 1 hoặc bấm "+ Chọn chủ đề/đơn vị".'
      };
    }

    const mt = getMetaTargets(profile);
    const w = (profile.meta && profile.meta.weights) || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const target = (profile.meta && profile.meta.targetLevels) || { biet: 40, hieu: 30, vd: 30 };

    const totalNeeded = {
      mcq: Math.max(0, mt.mcqCount),
      tf: Math.max(0, mt.tfCount * 4),
      short: Math.max(0, mt.shortCount),
      essay: Math.max(0, mt.essayCount)
    };
    const sumItems = totalNeeded.mcq + totalNeeded.tf + totalNeeded.short + totalNeeded.essay;
    if (sumItems === 0) {
      return { ok: false, message: 'Số câu mục tiêu ở Tab 1 đang bằng 0.' };
    }

    const typeWeight = {
      mcq: Number(w.mcq) || 0,
      tf: Number(w.tf) || 0,
      short: Number(w.short) || 0,
      essay: Number(w.essayDefault) || 0
    };
    const plannedPts = round2(
      totalNeeded.mcq * typeWeight.mcq +
      totalNeeded.tf * typeWeight.tf +
      totalNeeded.short * typeWeight.short +
      totalNeeded.essay * typeWeight.essay
    );
    if (plannedPts <= 0) {
      return { ok: false, message: 'Tổng điểm dự kiến ở Tab 1 đang bằng 0.' };
    }

    const numOr = (v, def) => (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))) ? Number(v) : def;
    const goalBiet = round2((plannedPts * Math.max(0, numOr(target.biet, 40))) / 100);
    const goalHieu = round2((plannedPts * Math.max(0, numOr(target.hieu, 30))) / 100);
    const goalVd = Math.max(0, round2(plannedPts - goalBiet - goalHieu));
    const goalVdc = round2(goalVd / 3);
    const goalVdt = round2(goalVd - goalVdc);

    // Tạo danh sách phần tử rời rạc theo thứ tự sư phạm (từ tự luận/TLN đến Đ/S, NLC)
    const items = [];
    ['essay', 'short', 'tf', 'mcq'].forEach(t => {
      for (let i = 0; i < totalNeeded[t]; i++) {
        items.push({ type: t, pts: typeWeight[t], level: 'hieu' });
      }
    });

    // Bước 1: Gán vào VDC (ưu tiên essay -> short -> tf -> mcq)
    let pVdc = 0;
    for (let i = 0; i < items.length; i++) {
      if (pVdc + items[i].pts <= goalVdc + 0.01) {
        items[i].level = 'vdc';
        pVdc = round2(pVdc + items[i].pts);
      }
    }
    if (pVdc === 0 && goalVdc >= 0.25) {
      for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].pts > 0 && items[i].pts <= goalVd / 2 + 0.01) {
          items[i].level = 'vdc';
          pVdc = round2(pVdc + items[i].pts);
          break;
        }
      }
    }

    // Bước 2: Gán vào VDT (ưu tiên essay -> short -> tf -> mcq)
    let pVdt = 0;
    for (let i = 0; i < items.length; i++) {
      if (items[i].level === 'hieu' && pVdt + pVdc + items[i].pts <= goalVd + 0.01) {
        items[i].level = 'vdt';
        pVdt = round2(pVdt + items[i].pts);
      }
    }

    // Bước 3: Gán vào NB (ưu tiên ngược mcq -> tf -> short -> essay)
    let pBiet = 0;
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].level === 'hieu' && pBiet + items[i].pts <= goalBiet + 0.01) {
        items[i].level = 'biet';
        pBiet = round2(pBiet + items[i].pts);
      }
    }

    // Bước 5: Tối ưu bằng chuyển mức & hoán đổi để giảm sai số tỉ lệ
    const calcErr = () => {
      const lp = { biet: 0, hieu: 0, vdt: 0, vdc: 0 };
      let pen = 0;
      items.forEach(it => {
        lp[it.level] += it.pts;
        if (it.type === 'essay' && it.level === 'biet') pen += 0.004;
        if (it.type === 'mcq' && it.level === 'vdc') pen += 0.002;
      });
      return (
        Math.pow(lp.biet - goalBiet, 2) +
        Math.pow(lp.hieu - goalHieu, 2) +
        Math.pow((lp.vdt + lp.vdc) - goalVd, 2) +
        0.05 * Math.pow(lp.vdc - goalVdc, 2) +
        pen
      );
    };

    for (let iter = 0; iter < 60; iter++) {
      let bestErr = calcErr();
      let improved = false;

      // Thử chuyển 1 phần tử
      for (let i = 0; i < items.length; i++) {
        const oldLv = items[i].level;
        for (const lv of LEVELS_4) {
          if (lv === oldLv) continue;
          items[i].level = lv;
          const e = calcErr();
          if (e + 1e-6 < bestErr) {
            bestErr = e;
            improved = true;
            break;
          }
          items[i].level = oldLv;
        }
        if (improved) break;
      }
      if (improved) continue;

      // Thử hoán đổi 2 phần tử khác trọng số
      for (let i = 0; i < items.length && !improved; i++) {
        for (let j = i + 1; j < items.length; j++) {
          if (items[i].level === items[j].level || Math.abs(items[i].pts - items[j].pts) < 1e-6) continue;
          const li = items[i].level;
          const lj = items[j].level;
          items[i].level = lj;
          items[j].level = li;
          const e = calcErr();
          if (e + 1e-6 < bestErr) {
            improved = true;
            break;
          }
          items[i].level = li;
          items[j].level = lj;
        }
      }
      if (!improved) break;
    }

    // Tổng hợp plan[type][level4]
    const plan = {
      mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0 },
      tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0 },
      short: { biet: 0, hieu: 0, vdt: 0, vdc: 0 },
      essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0 }
    };
    items.forEach(it => {
      plan[it.type][it.level] += 1;
    });

    // Đảm bảo câu Đúng-Sai luôn phân tầng đa mức độ (không dồn cả 4 ý vào cùng 1 mức Biết/Hiểu/VD)
    if (mt.tfCount > 0 && typeWeight.tf > 0 && Math.abs(typeWeight.tf - typeWeight.mcq) < 1e-6) {
      const tfLvPts = {
        biet: plan.tf.biet,
        hieu: plan.tf.hieu,
        vd: plan.tf.vdt + plan.tf.vdc
      };
      const activeTfLvs = Object.keys(tfLvPts).filter(k => tfLvPts[k] > 0);
      if (activeTfLvs.length === 1) {
        const onlyLv = activeTfLvs[0];
        const donorKey = onlyLv === 'hieu' ? (plan.mcq.biet >= mt.tfCount ? 'biet' : (plan.mcq.vdt >= mt.tfCount ? 'vdt' : '')) : (plan.mcq.hieu >= mt.tfCount ? 'hieu' : '');
        const tfSrcKey = onlyLv === 'vd' ? (plan.tf.vdt >= mt.tfCount ? 'vdt' : 'vdc') : onlyLv;
        const swapN = Math.min(mt.tfCount * 2, plan.tf[tfSrcKey] || 0, donorKey ? (plan.mcq[donorKey] || 0) : 0);
        if (donorKey && swapN >= mt.tfCount) {
          plan.tf[tfSrcKey] -= swapN;
          plan.tf[donorKey] += swapN;
          plan.mcq[donorKey] -= swapN;
          plan.mcq[tfSrcKey] += swapN;
        }
      }
    }

    // Chuẩn bị mảng làm việc (bản sao nếu dryRun) và reset sạch trước khi rải đều toàn bộ bài học đã chọn
    const workRows = dryRun ? clone(rows) : rows;
    workRows.forEach(r => {
      r.counts = {
        mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
        tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
        short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
        essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }
      };
      r.essayPoints = 0;
    });

    const n = workRows.length;
    const rawWeights = workRows.map((r, i) => {
      let wt = 1;
      if (Array.isArray(o.rowWeights) && o.rowWeights[i] !== undefined) {
        wt = Number(o.rowWeights[i]);
      } else if (o.rowWeights && typeof o.rowWeights === 'object') {
        const lookup = o.rowWeights[r.unitId] !== undefined ? o.rowWeights[r.unitId] : o.rowWeights[r.id];
        if (lookup !== undefined) wt = Number(lookup);
      }
      if (!Number.isFinite(wt) || wt <= 0) wt = 1;
      return Math.max(0.7, Math.min(1.5, wt));
    });
    const sumWeights = rawWeights.reduce((s, x) => s + x, 0) || n;
    const targetRowPts = rawWeights.map(wt => (plannedPts * wt) / sumWeights);

    const chapKeyOf = (r) => r.chapterId || r.chapterName || r.unitId || 'chap';
    const chapTargetPts = {};
    const chapAssignedPts = {};
    workRows.forEach((r, i) => {
      const ck = chapKeyOf(r);
      chapTargetPts[ck] = (chapTargetPts[ck] || 0) + targetRowPts[i];
      chapAssignedPts[ck] = 0;
    });

    const assignedPts = Array(n).fill(0);
    const assignedUnits = Array(n).fill(0);
    const assignedByType = workRows.map(() => ({ mcq: 0, tf: 0, short: 0, essay: 0 }));

    const assignToRow = (rowIdx, itemType, levelsArr, itemPts) => {
      const r = workRows[rowIdx];
      levelsArr.forEach(lv => {
        r.counts[itemType][lv] = (r.counts[itemType][lv] || 0) + 1;
      });
      assignedPts[rowIdx] += itemPts;
      assignedUnits[rowIdx] += 1;
      assignedByType[rowIdx][itemType] += 1;
      const ck = chapKeyOf(r);
      chapAssignedPts[ck] = (chapAssignedPts[ck] || 0) + itemPts;
    };

    const pickBestRow = (itemType, rotationOffset, preferEmptyFirst) => {
      let bestIdx = 0;
      let bestScore = -Infinity;
      for (let step = 0; step < n; step++) {
        const i = (rotationOffset + step) % n;
        const ck = chapKeyOf(workRows[i]);
        const sameCnt = assignedByType[i][itemType] || 0;
        const rowDeficit = targetRowPts[i] - assignedPts[i];
        const chapDeficit = (chapTargetPts[ck] || 0) - (chapAssignedPts[ck] || 0);

        let score = 0;
        if (preferEmptyFirst && assignedUnits[i] === 0) score += 2000;
        else if (assignedUnits[i] === 0) score += 450;

        if (sameCnt === 0) score += 350;
        else score -= sameCnt * 120;

        score += rowDeficit * 220;
        score += chapDeficit * 60;
        score -= assignedUnits[i] * 30;
        score -= step * 0.001;

        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    // Pha 1: Rải các dạng câu trọng số lớn (Tự luận -> Đúng-Sai cụm 4 ý -> Trả lời ngắn)
    const heavyItems = [];
    ['essay'].forEach(() => {
      ['vdc', 'vdt', 'hieu', 'biet'].forEach(lv => {
        for (let k = 0; k < plan.essay[lv]; k++) {
          heavyItems.push({ type: 'essay', levels: [lv], pts: typeWeight.essay });
        }
      });
    });

    if (mt.tfCount > 0) {
      const tfFlat = [];
      LEVELS_4.forEach(lv => {
        for (let k = 0; k < plan.tf[lv]; k++) tfFlat.push(lv);
      });
      const clusters = Array.from({ length: mt.tfCount }, () => []);
      tfFlat.forEach((lv, idx) => {
        clusters[idx % mt.tfCount].push(lv);
      });
      clusters.forEach(cl => {
        heavyItems.push({ type: 'tf', levels: cl, pts: cl.length * typeWeight.tf });
      });
    }

    ['vdc', 'vdt', 'hieu', 'biet'].forEach(lv => {
      for (let k = 0; k < plan.short[lv]; k++) {
        heavyItems.push({ type: 'short', levels: [lv], pts: typeWeight.short });
      }
    });

    heavyItems.forEach((item, idx) => {
      const rowIdx = pickBestRow(item.type, idx * Math.max(1, Math.floor(n / Math.max(1, heavyItems.length))), false);
      assignToRow(rowIdx, item.type, item.levels, item.pts);
    });

    // Pha 2: Rải Trắc nghiệm nhiều lựa chọn — bảo phủ 100% bài học chưa có câu hỏi trước, sau đó cân bằng điểm
    const mcqPool = [];
    LEVELS_4.forEach(lv => {
      for (let k = 0; k < plan.mcq[lv]; k++) mcqPool.push(lv);
    });

    // Vòng 2a: Ưu tiên phủ kín tất cả bài còn trống câu hỏi
    let rot = 0;
    while (mcqPool.length > 0 && assignedUnits.some(cnt => cnt === 0)) {
      const rowIdx = pickBestRow('mcq', rot++, true);
      if (assignedUnits[rowIdx] > 0) break;
      const lv = mcqPool.shift();
      assignToRow(rowIdx, 'mcq', [lv], typeWeight.mcq);
    }

    // Vòng 2b: Phần NLC còn lại tiếp tục rải cân bằng theo trọng số điểm của từng bài/chương
    while (mcqPool.length > 0) {
      const lv = mcqPool.shift();
      const rowIdx = pickBestRow('mcq', rot++, false);
      assignToRow(rowIdx, 'mcq', [lv], typeWeight.mcq);
    }

    // Đồng bộ thuộc tính .vd và cân bằng đa mức độ cho mọi chương (tránh chương chỉ toàn Biết)
    workRows.forEach(r => {
      TYPES.forEach(t => {
        r.counts[t].vd = r.counts[t].vdt + r.counts[t].vdc;
      });
    });
    ensureChapterLevelDiversity(workRows, typeWeight);
    const subjCode = (profile && profile.meta && profile.meta.subject) || 'math';
    const subjComps = (ExamApp.Presets && typeof ExamApp.Presets.getCompetenciesBySubject === 'function')
      ? ExamApp.Presets.getCompetenciesBySubject(subjCode)
      : [];
    const compForLevel = (lv) => {
      if (!subjComps || subjComps.length === 0) {
        return (ExamApp.Presets && ExamApp.Presets.getDefaultCompCode) ? ExamApp.Presets.getDefaultCompCode(subjCode) : 'TD';
      }
      if (lv === 'biet') return subjComps[0].code;
      if (lv === 'hieu') return (subjComps[1] || subjComps[0]).code;
      return (subjComps[2] || subjComps[1] || subjComps[0]).code;
    };

    workRows.forEach(r => {
      TYPES.forEach(t => {
        r.counts[t].vd = r.counts[t].vdt + r.counts[t].vdc;
      });
      if (!r.compCodes || typeof r.compCodes !== 'object') r.compCodes = {};
      TYPES.forEach(t => {
        ['biet', 'hieu', 'vd'].forEach(lv => {
          const cellKey = `${t}-${lv}`;
          if ((r.counts[t][lv] || 0) > 0 && !String(r.compCodes[cellKey] || '').trim()) {
            r.compCodes[cellKey] = compForLevel(lv);
          }
        });
      });
      const rEssayCnt = r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vd;
      r.essayPoints = rEssayCnt > 0 ? round2(rEssayCnt * typeWeight.essay) : 0;
    });

    // Đề 100% Tự luận (VD: Ngữ văn 5 câu): phân nhóm dòng theo 3 mức Biết/Hiểu/VD và cân chỉnh điểm Tự luận từng dòng (bội 0,25đ) để đạt chuẩn 40%-30%-30% trên 10,0đ
    const isPureEssay = totalNeeded.mcq === 0 && totalNeeded.tf === 0 && totalNeeded.short === 0 && totalNeeded.essay > 0;
    if (isPureEssay && workRows.length >= 3 && (plan.essay.biet > 0 && plan.essay.hieu > 0 && (plan.essay.vdt + plan.essay.vdc) > 0)) {
      const nR = workRows.length;
      const bCnt = plan.essay.biet;
      const hCnt = plan.essay.hieu;
      const vdtCnt = plan.essay.vdt;
      const vdcCnt = plan.essay.vdc;
      const vCnt = vdtCnt + vdcCnt;
      const totE = bCnt + hCnt + vCnt;

      // Chia nR dòng thành 3 nhóm rời nhau (mỗi nhóm >= 1 dòng)
      let bRowsN = Math.max(1, Math.round((nR * bCnt) / totE));
      let hRowsN = Math.max(1, Math.round((nR * hCnt) / totE));
      let vRowsN = nR - bRowsN - hRowsN;
      while (vRowsN < 1) {
        if (bRowsN >= hRowsN && bRowsN > 1) bRowsN--;
        else if (hRowsN > 1) hRowsN--;
        vRowsN = nR - bRowsN - hRowsN;
      }

      workRows.forEach(r => {
        r.counts.essay = { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 };
        r.essayPoints = 0;
        if (!r.compCodes || typeof r.compCodes !== 'object') r.compCodes = {};
      });

      const fillBucket = (startIdx, rowSpan, lvList, targetGroupPts) => {
        const bucket = workRows.slice(startIdx, startIdx + rowSpan);
        lvList.forEach((lv, i) => {
          const r = bucket[i % bucket.length];
          r.counts.essay[lv] = (r.counts.essay[lv] || 0) + 1;
        });
        const activeRows = bucket.filter(r => (r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vdt + r.counts.essay.vdc) > 0);
        const totalQ = activeRows.reduce((s, r) => s + r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vdt + r.counts.essay.vdc, 0) || 1;
        let rem = round2(targetGroupPts);
        activeRows.forEach((r, idx) => {
          r.counts.essay.vd = r.counts.essay.vdt + r.counts.essay.vdc;
          const cnt = r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vd;
          if (idx === activeRows.length - 1) {
            r.essayPoints = Math.max(0.25, round2(rem));
          } else {
            const p = Math.max(0.25, Math.round(((targetGroupPts * cnt) / totalQ) * 4) / 4);
            r.essayPoints = p;
            rem = round2(rem - p);
          }
          ['biet', 'hieu', 'vd'].forEach(lv3 => {
            if ((r.counts.essay[lv3] || 0) > 0 && !String(r.compCodes[`essay-${lv3}`] || '').trim()) {
              r.compCodes[`essay-${lv3}`] = compForLevel(lv3);
            }
          });
        });
      };

      fillBucket(0, bRowsN, Array(bCnt).fill('biet'), goalBiet);
      fillBucket(bRowsN, hRowsN, Array(hCnt).fill('hieu'), goalHieu);
      fillBucket(bRowsN + hRowsN, vRowsN, [...Array(vdtCnt).fill('vdt'), ...Array(vdcCnt).fill('vdc')], goalVd);
    }

    const evalProfile = dryRun ? Object.assign({}, profile, { matrixRows: workRows }) : profile;
    const stats = computeMatrixStats(evalProfile);
    const coveredRows = workRows.filter((_, i) => assignedUnits[i] > 0).length;

    if (!dryRun) {
      profile.updatedAt = new Date().toISOString();
      save();
    }
    return {
      ok: true,
      stats,
      rows: workRows,
      coveredRows,
      totalRows: n,
      emptyRows: n - coveredRows
    };
  }

  // Hoán đổi cục bộ trong Ma trận để không chương nào chỉ có toàn câu mức Biết (giữ nguyên 10đ, 40-30-30, cấu trúc Tab 1)
  function ensureChapterLevelDiversity(workRows, typeWeight) {
    if (!Array.isArray(workRows) || workRows.length < 2) return 0;
    const tw = typeWeight || { mcq: 0.25, tf: 0.25, short: 0.5, essay: 1.0 };
    const syncRowVd = (r) => {
      TYPES.forEach(t => {
        if (!r.counts) r.counts = {};
        const c = normalizeCellCounts(r.counts[t]);
        r.counts[t] = c;
      });
    };
    workRows.forEach(syncRowVd);

    const buildChapStats = () => {
      const map = new Map();
      workRows.forEach((r, idx) => {
        const key = r.chapterName || 'Chưa phân chương';
        if (!map.has(key)) map.set(key, { key, rows: [], biet: 0, hieu: 0, vd: 0 });
        const entry = map.get(key);
        entry.rows.push(idx);
        TYPES.forEach(t => {
          const c = r.counts[t];
          entry.biet += c.biet;
          entry.hieu += c.hieu;
          entry.vd += c.vdt + c.vdc;
        });
      });
      return Array.from(map.values());
    };

    let swaps = 0;
    for (let guard = 0; guard < 24; guard++) {
      const chaps = buildChapStats();
      const targetChap = chaps.find(c => c.biet > 0 && c.hieu === 0 && c.vd === 0);
      if (!targetChap) break;

      let didSwap = false;
      const donorChaps = chaps
        .filter(c => c.key !== targetChap.key && (c.hieu + c.vd) >= 2)
        .sort((a, b) => (b.hieu + b.vd) - (a.hieu + a.vd));

      // Cách 1: Hoán đổi cùng dạng câu hỏi (mcq, short, essay) để giữ nguyên hoàn toàn điểm số từng dòng & từng chương
      for (const donor of donorChaps) {
        if (didSwap) break;
        for (const t of ['mcq', 'short', 'essay']) {
          if (didSwap) break;
          for (const rIdxA of targetChap.rows) {
            if (didSwap) break;
            const rA = workRows[rIdxA];
            if ((rA.counts[t].biet || 0) <= 0) continue;
            for (const rIdxB of donor.rows) {
              const rB = workRows[rIdxB];
              const donorLv = ['hieu', 'vdt', 'vdc'].find(lv => (rB.counts[t][lv] || 0) > 0);
              if (!donorLv) continue;
              rA.counts[t].biet -= 1;
              rA.counts[t][donorLv] += 1;
              rA.counts[t].vd = rA.counts[t].vdt + rA.counts[t].vdc;

              rB.counts[t][donorLv] -= 1;
              rB.counts[t].biet += 1;
              rB.counts[t].vd = rB.counts[t].vdt + rB.counts[t].vdc;

              didSwap = true;
              swaps++;
              break;
            }
          }
        }
      }

      // Cách 2: Hoán đổi chéo giữa câu Biết ở targetChap và câu Hiểu/VD (short/essay/mcq) ở donor (giữ nguyên 100% tổng điểm & tỉ lệ toàn đề)
      if (!didSwap) {
        for (const donor of donorChaps) {
          if (didSwap) break;
          for (const rIdxA of targetChap.rows) {
            if (didSwap) break;
            const rA = workRows[rIdxA];
            const tA = ['mcq', 'short', 'essay'].find(t => (rA.counts[t].biet || 0) > 0);
            if (!tA) continue;
            for (const rIdxB of donor.rows) {
              const rB = workRows[rIdxB];
              let foundB = null;
              for (const tB of ['short', 'essay', 'mcq']) {
                const lvB = ['hieu', 'vdt', 'vdc'].find(lv => (rB.counts[tB][lv] || 0) > 0);
                if (lvB) {
                  foundB = { tB, lvB };
                  break;
                }
              }
              if (!foundB) continue;
              const deltaPts = Math.abs((Number(tw[tA]) || 0) - (Number(tw[foundB.tB]) || 0));
              if (deltaPts > 1.01) continue;

              rA.counts[tA].biet -= 1;
              rB.counts[tA].biet += 1;
              rB.counts[foundB.tB][foundB.lvB] -= 1;
              rA.counts[foundB.tB][foundB.lvB] += 1;
              syncRowVd(rA);
              syncRowVd(rB);
              if (tA === 'essay' || foundB.tB === 'essay') {
                const cntA = rA.counts.essay.biet + rA.counts.essay.hieu + rA.counts.essay.vd;
                const cntB = rB.counts.essay.biet + rB.counts.essay.hieu + rB.counts.essay.vd;
                rA.essayPoints = cntA > 0 ? round2(cntA * (Number(tw.essay) || 0)) : 0;
                rB.essayPoints = cntB > 0 ? round2(cntB * (Number(tw.essay) || 0)) : 0;
              }
              didSwap = true;
              swaps++;
              break;
            }
          }
        }
      }

      if (!didSwap) break;
    }
    return swaps;
  }

  // Tự động rà soát & chuẩn hóa Bảng đặc tả offline (Tab 3); mặc định KHÓA NGUYÊN Thiết lập (Tab 1) & Ma trận (Tab 2) giáo viên đã cài đặt
  function autoRepairSetupAndMatrix(profile, opts) {
    const o = opts || {};
    const preserveSetupAndMatrix = o.preserveSetupAndMatrix !== false;
    const out = {
      changed: false,
      matrixChanged: false,
      preservedSetupAndMatrix: preserveSetupAndMatrix,
      setupActions: [],
      matrixActions: [],
      specActions: []
    };
    if (!profile || !profile.meta) return out;

    const m = profile.meta;
    const subjCode = m.subject || 'math';
    const gradeNum = Number(m.grade || 10);
    const subjInfo = (ExamApp.Presets && ExamApp.Presets.getSubjectInfo) ? ExamApp.Presets.getSubjectInfo(subjCode) : null;
    const subjLabel = (ExamApp.Presets && ExamApp.Presets.getSubjectName)
      ? ExamApp.Presets.getSubjectName(subjCode)
      : (subjCode === 'it' ? 'Tin học' : 'Toán');

    if (!Array.isArray(profile.matrixRows)) profile.matrixRows = [];
    const chapters = getCurriculumForProfile(profile) || [];
    const unitLookup = new Map();
    chapters.forEach(ch => {
      (ch.units || []).forEach(u => {
        unitLookup.set(u.id, {
          chapterId: ch.id,
          chapterName: ch.name,
          unitId: u.id,
          unitName: u.name,
          semester: u.semester || ch.semester || '',
          yccd: u.yccd || null
        });
      });
    });

    if (!preserveSetupAndMatrix) {
      // Chỉ cho phép sửa Thiết lập / Ma trận khi người dùng chủ động yêu cầu mở khóa (preserveSetupAndMatrix: false)
      const curDur = Number(m.duration || 0);
      const over70Subjects = ['math', 'lit', 'eng', 'khtn', 'lsdl'];
      const defaultDur = (subjInfo && subjInfo.defaultDuration) ? Number(subjInfo.defaultDuration) : (over70Subjects.includes(subjCode) ? 90 : 45);
      if (subjCode === 'lit') {
        if (curDur < 60 || curDur > 120) {
          m.duration = defaultDur || 90;
          out.changed = true;
          out.setupActions.push(`Điều chỉnh thời gian làm bài môn ${subjLabel} từ ${curDur} phút → ${m.duration} phút (Điều 7 TT 22/2021).`);
        }
      } else if (over70Subjects.includes(subjCode)) {
        if (curDur < 60 || curDur > 90) {
          m.duration = defaultDur || 90;
          out.changed = true;
          out.setupActions.push(`Điều chỉnh thời gian làm bài môn ${subjLabel} từ ${curDur} phút → ${m.duration} phút (Điều 7 TT 22/2021).`);
        }
      } else {
        if (curDur < 45 || curDur > 60) {
          m.duration = defaultDur || 45;
          out.changed = true;
          out.setupActions.push(`Điều chỉnh thời gian làm bài môn ${subjLabel} từ ${curDur} phút → ${m.duration} phút (Điều 7 TT 22/2021).`);
        }
      }

      const tl = m.targetLevels || {};
      const sumTl = Number(tl.biet || 0) + Number(tl.hieu || 0) + Number(tl.vd || 0);
      if (Math.abs(sumTl - 100) > 0.1 || Number(tl.biet || 0) <= 0) {
        m.targetLevels = { biet: 40, hieu: 30, vd: 30 };
        out.changed = true;
        out.setupActions.push('Chuẩn hóa tỉ lệ mục tiêu nhận thức Tab 1 về 40% Biết – 30% Hiểu – 30% Vận dụng (CV 7991).');
      }

      const mt0 = getMetaTargets(profile);
      const w0 = m.weights || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
      const plannedMcqPts = mt0.mcqCount * (Number(w0.mcq) || 0);
      const plannedTfPts = mt0.tfCount * 4 * (Number(w0.tf) || 0);
      const plannedShortPts = mt0.shortCount * (Number(w0.short) || 0);
      const plannedEssayPts = mt0.essayCount * (Number(w0.essayDefault) || 0);
      const plannedTotal = round2(plannedMcqPts + plannedTfPts + plannedShortPts + plannedEssayPts);
      const plannedTnPct = plannedTotal > 0 ? ((plannedMcqPts + plannedTfPts + plannedShortPts) / plannedTotal) * 100 : 0;
      const plannedTlPct = plannedTotal > 0 ? (plannedEssayPts / plannedTotal) * 100 : 0;
      const allowFullMcq = (gradeNum === 12 && subjCode !== 'lit') || (subjCode === 'it' && gradeNum >= 10) || (subjCode === 'eng' && gradeNum >= 10);
      const is100Tl = Math.abs(plannedTlPct - 100) <= 2;
      const tab1StructureOk = Math.abs(plannedTotal - 10) <= 0.01 &&
        ((subjCode === 'lit' && is100Tl) ||
          (subjCode !== 'lit' && ((Math.abs(plannedTnPct - 70) <= 5 && Math.abs(plannedTlPct - 30) <= 5) ||
            (allowFullMcq && Math.abs(plannedTnPct - 100) <= 2))));

      if (!tab1StructureOk) {
        const preset = (ExamApp.Presets && ExamApp.Presets.getDefaultPresetForSubject)
          ? ExamApp.Presets.getDefaultPresetForSubject(subjCode, gradeNum)
          : (ExamApp.Presets.PRESETS.THPT_7_3);
        m.presetId = preset.id;
        m.tfScoringMode = preset.tfScoringMode || m.tfScoringMode || 'tnthpt_2026';
        m.weights = clone(preset.weights);
        m.targets = clone(preset.targets);
        m.targetLevels = clone(preset.targetLevels);
        out.changed = true;
        out.setupActions.push(`Chuẩn hóa cấu trúc Tab 1 (${subjLabel} lớp ${gradeNum}) theo gói "${preset.name}" đạt chuẩn 10,0 điểm.`);
      }

      const beforePruneLen = profile.matrixRows.length;
      pruneInvalidMatrixRows(profile);
      if (profile.matrixRows.length !== beforePruneLen) {
        out.changed = true;
        out.matrixChanged = true;
        out.matrixActions.push(`Đã gỡ ${beforePruneLen - profile.matrixRows.length} bài không thuộc khung CT GDPT 2018 môn ${subjLabel} lớp ${gradeNum}.`);
      }

      const profSem = m.semester || 'hk1';
      const profSemTerm = (profSem === 'gk1' || profSem === 'hk1') ? 'hk1' : ((profSem === 'gk2' || profSem === 'hk2') ? 'hk2' : 'all');
      if (profSemTerm !== 'all') {
        const keptRows = [];
        let removedSem = 0;
        profile.matrixRows.forEach(r => {
          if (!r.isCustom) {
            const uInfo = unitLookup.get(r.unitId);
            const uSemRaw = uInfo && uInfo.semester ? uInfo.semester : '';
            const uSem = (uSemRaw === 'gk1' || uSemRaw === 'hk1') ? 'hk1' : ((uSemRaw === 'gk2' || uSemRaw === 'hk2') ? 'hk2' : '');
            if (uSem && uSem !== profSemTerm) {
              removedSem++;
              return;
            }
          }
          keptRows.push(r);
        });
        if (removedSem > 0) {
          profile.matrixRows = keptRows;
          out.changed = true;
          out.matrixChanged = true;
          out.matrixActions.push(`Đã gỡ ${removedSem} đơn vị kiến thức thuộc học kì khác so với kì kiểm tra (${profSem.toUpperCase()}).`);
        }
      }

      if (profile.matrixRows.length === 0 && chapters.length > 0) {
        const popRes = populateDefaultMatrixRows(profile, { distribute: false });
        if (popRes && popRes.added > 0) {
          out.changed = true;
          out.matrixChanged = true;
          out.matrixActions.push(`Đã tự động chọn ${profile.matrixRows.length} bài học chuẩn CT 2018 (${profSem.toUpperCase()}) vào Ma trận.`);
        }
      }

      const preAudit = auditProfile(profile, state.questionBank);
      const needsRedistributeCats = new Set([
        'Ma trận',
        'Thang điểm',
        'Mức độ nhận thức',
        'Cấu trúc TN – TL',
        'Đúng – Sai',
        'Đúng – Sai (Phản biện)',
        'Khớp cấu trúc Tab 1'
      ]);
      const hasCoreMatrixIssue = preAudit.findings.some(f => f.level !== 'ok' && needsRedistributeCats.has(f.category));
      const hasOnlyBietIssue = preAudit.findings.some(f => f.level !== 'ok' && f.category === 'Phân bổ chủ đề');

      if (hasCoreMatrixIssue && profile.matrixRows.length > 0) {
        const distRes = autoDistributeMatrix(profile);
        if (distRes && distRes.ok) {
          out.changed = true;
          out.matrixChanged = true;
          const lp = distRes.stats.levelPercents;
          out.matrixActions.push(
            `Đã phân bổ lại Ma trận khớp Tab 1: đạt ${formatVnNum(distRes.stats.totalPoints)} điểm (${formatVnNum(lp.biet)}% Biết – ${formatVnNum(lp.hieu)}% Hiểu – ${formatVnNum(lp.vd)}% VD), phủ ${distRes.coveredRows}/${distRes.totalRows} bài học.`
          );
        }
      } else if (hasOnlyBietIssue && profile.matrixRows.length > 0) {
        const wNow = m.weights || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
        const sw = ensureChapterLevelDiversity(profile.matrixRows, {
          mcq: Number(wNow.mcq) || 0,
          tf: Number(wNow.tf) || 0,
          short: Number(wNow.short) || 0,
          essay: Number(wNow.essayDefault) || 0
        });
        if (sw > 0) {
          out.changed = true;
          out.matrixChanged = true;
          out.matrixActions.push(`Đã cân bằng lại ${sw} vị trí giữa các chương để mọi chủ đề đều có câu Hiểu/Vận dụng.`);
        }
      }
    }

    // Chuẩn hóa Bảng đặc tả offline (CHỈ điền YCCĐ & mã năng lực còn thiếu trên các ô đã có của Ma trận, không động tới số câu/điểm)
    const validComps = (ExamApp.Presets.getCompetenciesBySubject(subjCode) || []).map(c => c.code);
    const validCompSet = new Set(validComps);
    const defaultCompFallback = validComps[0] || ExamApp.Presets.getDefaultCompCode(subjCode);
    const pickCompByCell = (t, l) => {
      let c = defaultCompFallback;
      if (subjCode === 'it') {
        c = l === 'biet' ? 'NLa' : (l === 'hieu' ? 'NLc' : 'NLd');
      } else {
        if (l === 'biet') c = 'TD';
        else if (l === 'hieu') c = (t === 'short' || t === 'essay') ? 'GQ' : 'TD';
        else c = (t === 'essay') ? 'MH' : 'GQ';
      }
      return validCompSet.has(c) ? c : defaultCompFallback;
    };
    const fmtYccd = (v) => Array.isArray(v)
      ? v.map(x => {
          const s = String(x || '').trim();
          return s ? (s.startsWith('-') ? s : '- ' + s) : '';
        }).filter(Boolean).join('\n')
      : String(v || '').trim();

    const postStats = computeMatrixStats(profile);
    let filledYccd = 0;
    let fixedComp = 0;
    profile.matrixRows.forEach((row, idx) => {
      const rs = postStats.rowStats[idx];
      if (!rs) return;
      row.yccd = row.yccd || { biet: '', hieu: '', vd: '' };
      row.compCodes = row.compCodes || {};
      const uInfo = !row.isCustom ? unitLookup.get(row.unitId) : null;

      LEVELS.forEach(lv => {
        if (rs.totalsByLevel[lv] > 0 && !String(row.yccd[lv] || '').trim()) {
          const txt = uInfo && uInfo.yccd ? fmtYccd(uInfo.yccd[lv]) : '';
          if (txt) {
            row.yccd[lv] = txt;
            filledYccd++;
          }
        }
      });

      TYPES.forEach(t => {
        LEVELS.forEach(lv => {
          const c = Number((row.counts && row.counts[t] && row.counts[t][lv]) || 0);
          const k = `${t}-${lv}`;
          if (c > 0) {
            const cur = row.compCodes[k];
            if (!cur || !validCompSet.has(cur)) {
              row.compCodes[k] = pickCompByCell(t, lv);
              fixedComp++;
            }
          }
        });
      });
    });
    if (filledYccd > 0 || fixedComp > 0) {
      out.changed = true;
      out.specActions.push(`Đã điền ${filledYccd} YCCĐ từ khung CT 2018 và chuẩn hóa ${fixedComp} mã năng lực đặc thù trên Bảng đặc tả.`);
    }

    if (out.changed) {
      profile.updatedAt = new Date().toISOString();
      save();
    }
    return out;
  }

  // Sửa offline các lỗi kỹ thuật trên Đề gốc (Chính thức & Dự phòng) & lập danh sách câu còn lỗi cần AI giải/sửa
  function repairOriginalExamOffline(profile) {
    const out = { fixedCount: 0, actions: [], unresolvedIds: [] };
    if (!profile) return out;
    const assigned = profile.assignedQuestions || { mcq: [], tf: [], short: [], essay: [] };
    const bakAssigned = profile.backupAssignedQuestions || { mcq: [], tf: [], short: [], essay: [] };
    const stats = computeMatrixStats(profile);
    const bankMap = new Map((state.questionBank || []).map(q => [q.id, q]));

    const collectUnique = (idsA, idsB) => {
      const seen = new Set();
      const res = [];
      [...(idsA || []), ...(idsB || [])].forEach(id => {
        if (!id || seen.has(id)) return;
        const q = bankMap.get(id);
        if (q) {
          seen.add(id);
          res.push(q);
        }
      });
      return res;
    };

    const origMcq = collectUnique(assigned.mcq, bakAssigned.mcq);
    const origTf = collectUnique(assigned.tf, bakAssigned.tf);
    const origShort = collectUnique(assigned.short, bakAssigned.short);
    const origEssay = (assigned.essay || []).map(id => bankMap.get(id)).filter(Boolean);
    const bakEssay = (bakAssigned.essay || []).map(id => bankMap.get(id)).filter(Boolean);
    const allEssay = collectUnique(assigned.essay, bakAssigned.essay);
    const allOrig = [...origMcq, ...origTf, ...origShort, ...allEssay];
    if (allOrig.length === 0) return out;

    const normTxt = s => String(s || '').replace(/\s+/g, ' ').trim();
    const normOpt = s => normTxt(s).replace(/^(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
    const normTf = s => normTxt(s).replace(/^[a-d][\.\)\:]\s+/i, '').trim();
    const cleanCmp = s => normOpt(s).replace(/[\$\s]/g, '').toLowerCase();

    // 1. Chuẩn hóa LaTeX/công thức bị hỏng & dọn Bảng biến thiên SVG trùng lặp/sai chiều toán học trên Đề gốc
    let latexFixed = 0;
    let bbtFixed = 0;
    allOrig.forEach(q => {
      const snap = JSON.stringify({
        c: q.content, o: q.options, tf: q.tfItems, a: q.answer, s: q.solution, r: q.rubric
      });
      const prevSvg = q.svg || '';
      sanitizeQuestionLatex(q);
      const after = JSON.stringify({
        c: q.content, o: q.options, tf: q.tfItems, a: q.answer, s: q.solution, r: q.rubric
      });
      const svgChanged = prevSvg !== (q.svg || '');
      if (snap !== after) latexFixed++;
      if (svgChanged) bbtFixed++;
      if (snap !== after || svgChanged) {
        syncProfilesAfterQuestionChange(q, 'update');
      }
    });
    if (latexFixed > 0) {
      out.fixedCount += latexFixed;
      out.actions.push(`Đã chuẩn hóa công thức Toán trên ${latexFixed} câu hỏi trong Đề gốc.`);
    }
    if (bbtFixed > 0) {
      out.fixedCount += bbtFixed;
      out.actions.push(`Đã gỡ Bảng biến thiên trùng lặp / sửa lỗi dấu & chiều mũi tên toán học trên ${bbtFixed} câu hỏi trong Đề gốc.`);
    }

    // 2. Sửa đáp án NLC dạng text/kí hiệu (VD: "$[160; 165)$" -> "C") nếu khớp phương án
    let mcqAnsFixed = 0;
    const letters = ['A', 'B', 'C', 'D'];
    origMcq.forEach(q => {
      const rawAns = String(q.answer || '').trim();
      const upAns = rawAns.toUpperCase();
      if (letters.includes(upAns)) {
        if (q.answer !== upAns) { q.answer = upAns; mcqAnsFixed++; }
        return;
      }
      let matchedLetter = '';
      const mStart = rawAns.match(/^([A-D])(?:[\.\)\:\s]|$)/i);
      const mLabel = rawAns.match(/đáp\s*án\s*[:\s]*([A-D])\b/i);
      const mNum = rawAns.match(/^[1-4]$/);
      if (mStart) matchedLetter = mStart[1].toUpperCase();
      else if (mLabel) matchedLetter = mLabel[1].toUpperCase();
      else if (mNum) matchedLetter = letters[Number(mNum[0]) - 1];
      else if (Array.isArray(q.options) && q.options.length === 4 && rawAns) {
        const cmpAns = cleanCmp(rawAns);
        const foundIdx = q.options.findIndex(o => cleanCmp(o) === cmpAns);
        if (foundIdx >= 0) matchedLetter = letters[foundIdx];
      }
      if (matchedLetter && letters.includes(matchedLetter)) {
        q.answer = matchedLetter;
        mcqAnsFixed++;
      }
    });
    if (mcqAnsFixed > 0) {
      out.fixedCount += mcqAnsFixed;
      out.actions.push(`Đã chuẩn hóa đáp án dạng chữ cái A–D cho ${mcqAnsFixed} câu Nhiều lựa chọn trên Đề gốc.`);
    }

    // 3. Cân chỉnh hướng dẫn chấm & tổng thang điểm Tự luận khớp đúng Ma trận (cho cả Đề Chính thức & Dự phòng)
    const rebalanceEssaySet = (essayList, setLabel) => {
      if (!essayList || essayList.length === 0 || stats.typePoints.essay <= 0) return;
      const targetEssayTotal = round2(stats.typePoints.essay);
      const curTotalEssayPts = round2(essayList.reduce((s, q) => {
        if (!Array.isArray(q.rubric) || q.rubric.length === 0) return s;
        return s + q.rubric.reduce((acc, r) => acc + (Number(r.point) || 0), 0);
      }, 0));
      const anyMissingRubric = essayList.some(q => !Array.isArray(q.rubric) || q.rubric.length === 0);
      const anyZeroRubric = essayList.some(q => Array.isArray(q.rubric) && q.rubric.length > 0 && q.rubric.reduce((a, r) => a + (Number(r.point) || 0), 0) <= 0);

      if (anyMissingRubric || anyZeroRubric || Math.abs(curTotalEssayPts - targetEssayTotal) > 0.05) {
        const slotReqs = (ExamApp.Mixer && ExamApp.Mixer.getMatrixRequirements)
          ? ExamApp.Mixer.getMatrixRequirements(profile).essay
          : [];
        const rows = profile.matrixRows || [];
        const fallbackUnitPt = round2(targetEssayTotal / essayList.length);

        const targetPerQ = essayList.map((q, idx) => {
          const sr = slotReqs[idx];
          if (sr) {
            const rowObj = rows.find(r => r.id === sr.rowId);
            if (rowObj && Number(rowObj.essayPoints) > 0) {
              const rStats = stats.rowStats[rows.indexOf(rowObj)];
              const rCnt = rStats ? (rStats.essayCount || 1) : 1;
              return round2(Number(rowObj.essayPoints) / rCnt);
            }
          }
          return fallbackUnitPt;
        });
        const sumPerQ = round2(targetPerQ.reduce((s, x) => s + x, 0));
        if (Math.abs(sumPerQ - targetEssayTotal) > 0.01 && targetPerQ.length > 0) {
          targetPerQ[targetPerQ.length - 1] = round2(Math.max(0.25, targetPerQ[targetPerQ.length - 1] + (targetEssayTotal - sumPerQ)));
        }

        const splitToSteps = (totalPt, stepsArr) => {
          const totalQuarters = Math.max(1, Math.round(totalPt * 4));
          let cleanSteps = stepsArr.filter(it => normTxt(it.step));
          if (cleanSteps.length === 0) cleanSteps = [{ step: 'Trình bày lập luận và tính toán chính xác theo yêu cầu bài toán.', point: totalPt }];
          if (cleanSteps.length > totalQuarters) {
            const head = cleanSteps.slice(0, totalQuarters - 1);
            const tailText = cleanSteps.slice(totalQuarters - 1).map(x => normTxt(x.step)).join(' ');
            cleanSteps = [...head, { step: tailText, point: 0.25 }];
          }
          const k = cleanSteps.length;
          const baseQ = Math.floor(totalQuarters / k);
          let rem = totalQuarters - baseQ * k;
          return cleanSteps.map((st) => {
            const addQ = rem > 0 ? 1 : 0;
            if (rem > 0) rem--;
            return { step: normTxt(st.step), point: round2((baseQ + addQ) * 0.25) };
          });
        };

        let essayAdjusted = 0;
        essayList.forEach((q, idx) => {
          const tPt = targetPerQ[idx];
          const srcSteps = Array.isArray(q.rubric) && q.rubric.length > 0
            ? q.rubric
            : String(q.solution || '')
              .split(/\n+|(?<=\.)\s+(?=[A-ZĐÀ-Ỹ])/)
              .map(s => s.trim())
              .filter(Boolean)
              .slice(0, 4)
              .map(s => ({ step: s, point: 0.25 }));
          if (srcSteps.length > 0) {
            q.rubric = splitToSteps(tPt, srcSteps);
            essayAdjusted++;
          }
        });
        if (essayAdjusted > 0) {
          out.fixedCount += essayAdjusted;
          out.actions.push(`Đã đồng bộ thang điểm hướng dẫn chấm ${essayAdjusted} câu Tự luận ${setLabel} khớp Ma trận (${formatVnNum(targetEssayTotal, 2)} điểm).`);
        }
      }
    };
    rebalanceEssaySet(origEssay, 'Đề Chính thức');
    rebalanceEssaySet(bakEssay, 'Đề Dự phòng');

    // 4. Thu thập các câu hỏi vẫn còn lỗi cấu trúc hoặc lỗi kỹ thuật để AI kiểm tra & sửa
    const unresolvedSet = new Set();
    origMcq.forEach(q => {
      const opts = (q.options || []).map(normOpt);
      const ans = String(q.answer || '').trim().toUpperCase();
      if (!normTxt(q.content) || opts.length < 4 || opts.some(o => !o) || new Set(opts).size < 4 || !letters.includes(ans)) {
        unresolvedSet.add(q.id);
      }
    });
    origTf.forEach(q => {
      const items = q.tfItems || [];
      if (!normTxt(q.content) || items.length !== 4 || items.some(it => !normTf(it.text) || typeof it.correct !== 'boolean')) {
        unresolvedSet.add(q.id);
      }
    });
    origShort.forEach(q => {
      if (!normTxt(q.content) || !normTxt(q.answer)) unresolvedSet.add(q.id);
    });
    allEssay.forEach(q => {
      const hasRub = Array.isArray(q.rubric) && q.rubric.length > 0 && q.rubric.reduce((s, r) => s + (Number(r.point) || 0), 0) > 0;
      if (!normTxt(q.content) || (!hasRub && !normTxt(q.solution))) unresolvedSet.add(q.id);
    });

    if (ExamApp.GeminiAI && typeof ExamApp.GeminiAI.quickAuditBankQuestionsOffline === 'function') {
      const offRes = ExamApp.GeminiAI.quickAuditBankQuestionsOffline(allOrig) || [];
      offRes.forEach(r => {
        if (r && r.status === 'fix' && r.severity === 'error' && r.id) {
          unresolvedSet.add(r.id);
        }
      });
    }

    out.unresolvedIds = Array.from(unresolvedSet);
    if (out.fixedCount > 0) {
      profile.updatedAt = new Date().toISOString();
      save();
    }
    return out;
  }

  function applyAiMatrixSuggestion(profile, aiData, opts) {
    const o = opts || {};
    const dryRun = Boolean(o.dryRun);
    const rows = (profile && profile.matrixRows) || [];
    if (rows.length === 0) {
      return { ok: false, message: 'Ma trận chưa có bài học nào được chọn.' };
    }

    const mt = getMetaTargets(profile);
    const w = (profile.meta && profile.meta.weights) || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const target = (profile.meta && profile.meta.targetLevels) || { biet: 40, hieu: 30, vd: 30 };
    const typeWeight = {
      mcq: Number(w.mcq) || 0,
      tf: Number(w.tf) || 0,
      short: Number(w.short) || 0,
      essay: Number(w.essayDefault) || 0
    };
    const plannedPts = round2(
      mt.mcqCount * typeWeight.mcq +
      mt.tfCount * 4 * typeWeight.tf +
      mt.shortCount * typeWeight.short +
      mt.essayCount * typeWeight.essay
    );
    const totalQuestionUnits = mt.mcqCount + mt.tfCount + mt.shortCount + mt.essayCount;

    // Trích trọng số gợi ý theo từng bài học (ưu tiên unitWeights; nếu không có thì suy ra từ điểm phân bổ trong aiData.rows)
    const weightMap = {};
    const aiRows = Array.isArray(aiData && aiData.rows) ? aiData.rows : [];
    const aiWeights = Array.isArray(aiData && aiData.unitWeights) ? aiData.unitWeights : [];

    aiWeights.forEach(item => {
      if (!item || !item.unitId) return;
      const wt = Number(item.weight);
      if (Number.isFinite(wt) && wt > 0) weightMap[item.unitId] = wt;
    });

    const aiByUnit = new Map(aiRows.filter(r => r && r.unitId).map(r => [r.unitId, r]));

    // Kiểm tra xem aiData.rows có đủ chuẩn để áp dụng trực tiếp hay cần chuẩn hóa bằng autoDistributeMatrix
    let canUseDirect = aiRows.length >= rows.length && rows.every(r => aiByUnit.has(r.unitId));
    const candidateRows = clone(rows);
    if (canUseDirect) {
      const sumCheck = { mcq: 0, tf: 0, short: 0, essay: 0 };
      let covered = 0;
      candidateRows.forEach(r => {
        const hit = aiByUnit.get(r.unitId);
        let rowUnits = 0;
        TYPES.forEach(t => {
          const src = (hit && hit[t]) || {};
          const biet = Math.max(0, parseInt(src.biet, 10) || 0);
          const hieu = Math.max(0, parseInt(src.hieu, 10) || 0);
          const vdt = Math.max(0, parseInt(src.vdt, 10) || 0);
          const vdc = Math.max(0, parseInt(src.vdc, 10) || 0);
          r.counts[t] = { biet, hieu, vdt, vdc, vd: vdt + vdc };
          sumCheck[t] += biet + hieu + vdt + vdc;
          rowUnits += (t === 'tf' ? Math.ceil((biet + hieu + vdt + vdc) / 4) : (biet + hieu + vdt + vdc));
        });
        const rEssayCnt = r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vd;
        r.essayPoints = rEssayCnt > 0 ? round2(rEssayCnt * typeWeight.essay) : 0;
        if (rowUnits > 0) covered++;
      });

      const countsMatch =
        sumCheck.mcq === mt.mcqCount &&
        sumCheck.tf === mt.tfCount * 4 &&
        sumCheck.short === mt.shortCount &&
        sumCheck.essay === mt.essayCount;
      const coverageOk = totalQuestionUnits < rows.length || covered === rows.length;
      const evalStats = computeMatrixStats(Object.assign({}, profile, { matrixRows: candidateRows }));
      const ptsOk = Math.abs(evalStats.totalPoints - plannedPts) <= 0.05;
      const numOr = (v, def) => (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))) ? Number(v) : def;
      const goalBietPct = Math.max(0, numOr(target.biet, 40));
      const goalHieuPct = Math.max(0, numOr(target.hieu, 30));
      const goalVdPct = Math.max(0, numOr(target.vd, 30));
      const isSchoolCustom = (ExamApp.Presets && typeof ExamApp.Presets.getRegulationMode === 'function')
        ? ExamApp.Presets.getRegulationMode(profile.meta) === 'school_custom'
        : ((profile.meta && profile.meta.regulationMode) !== 'cv7991');
      // Bắt buộc khớp CHÍNH XÁC tỉ lệ mục tiêu (sai số <= 0.5%, tức <= 0.05đ); nếu AI ước lượng lệch (VD: 45-32.5-22.5 thay vì 50-30-20) thì chuyển sang bộ giải chuẩn theo trọng số AI
      const ratioOk =
        Math.abs(evalStats.levelPercents.biet - goalBietPct) <= 0.5 &&
        Math.abs(evalStats.levelPercents.hieu - goalHieuPct) <= 0.5 &&
        Math.abs(evalStats.levelPercents.vd - goalVdPct) <= 0.5;
      const goalVdPts = round2((plannedPts * goalVdPct) / 100);
      const vdcOk = isSchoolCustom || goalVdPts < 1.0 || (evalStats.levelPoints4 && evalStats.levelPoints4.vdc >= 0.25);
      const tfSplitOk = mt.tfCount === 0 || candidateRows.every(r => {
        const tfSum = (r.counts.tf.biet || 0) + (r.counts.tf.hieu || 0) + (r.counts.tf.vdt || 0) + (r.counts.tf.vdc || 0);
        if (tfSum === 0) return true;
        if (tfSum % 4 !== 0) return false;
        if (isSchoolCustom) return true;
        const activeLvs = [r.counts.tf.biet > 0, r.counts.tf.hieu > 0, (r.counts.tf.vdt + r.counts.tf.vdc) > 0].filter(Boolean).length;
        return activeLvs >= 2;
      });

      if (countsMatch && coverageOk && ptsOk && ratioOk && vdcOk && tfSplitOk) {
        if (!dryRun) {
          profile.matrixRows = candidateRows;
          if (typeof syncSpecWithMatrixAndExam === 'function') syncSpecWithMatrixAndExam(profile);
          profile.updatedAt = new Date().toISOString();
          save();
        }
        return {
          ok: true,
          mode: 'ai-direct',
          stats: evalStats,
          rows: candidateRows,
          coveredRows: covered,
          totalRows: candidateRows.length,
          emptyRows: candidateRows.length - covered
        };
      }
    }

    // Nếu AI chưa đạt đủ ràng buộc cứng (tổng câu/đúng tỉ lệ mục tiêu/VDT-VDC/độ phủ), trích trọng số chuyên môn từ AI rồi dùng autoDistributeMatrix rải đều chuẩn xác 100%
    if (Object.keys(weightMap).length === 0 && aiRows.length > 0) {
      const avgPts = Math.max(0.25, plannedPts / rows.length);
      rows.forEach(r => {
        const hit = aiByUnit.get(r.unitId);
        if (!hit) return;
        let pts = 0;
        TYPES.forEach(t => {
          const src = hit[t] || {};
          const c = (Number(src.biet) || 0) + (Number(src.hieu) || 0) + (Number(src.vdt) || 0) + (Number(src.vdc) || 0);
          pts += c * typeWeight[t];
        });
        if (pts > 0) weightMap[r.unitId] = pts / avgPts;
      });
    }

    const res = autoDistributeMatrix(profile, { rowWeights: weightMap, dryRun });
    if (res.ok) {
      res.mode = 'ai-weighted-even';
      if (!dryRun && typeof syncSpecWithMatrixAndExam === 'function') {
        syncSpecWithMatrixAndExam(profile);
        save();
      }
    }
    return res;
  }

  // Bộ Kiểm định & Phản biện tự động theo CV 7991, CV 1760 và Biên bản phản biện
  function auditProfile(profile, bank) {
    const stats = computeMatrixStats(profile);
    const findings = [];
    const rows = profile.matrixRows || [];
    const target = (profile.meta && profile.meta.targetLevels) || { biet: 40, hieu: 30, vd: 30 };

    if (rows.length === 0) {
      findings.push({
        level: 'error',
        category: 'Ma trận',
        legalRef: 'CV 1760 & CV 471',
        message: 'Ma trận chưa có dòng chủ đề/đơn vị kiến thức nào. Vui lòng thêm đơn vị kiến thức từ cây chương trình KNTT.'
      });
      return { stats, findings, summary: 'error' };
    }

    const subjCode = (profile.meta && profile.meta.subject) || 'math';
    const gradeNum = Number((profile.meta && profile.meta.grade) || 10);
    const subjLabel = (ExamApp.Presets && ExamApp.Presets.getSubjectName) ? ExamApp.Presets.getSubjectName(subjCode) : (subjCode === 'it' ? 'Tin học' : 'Toán');
    const regMode = (ExamApp.Presets && typeof ExamApp.Presets.getRegulationMode === 'function')
      ? ExamApp.Presets.getRegulationMode(profile.meta)
      : ((profile.meta && profile.meta.regulationMode) === 'cv7991' ? 'cv7991' : 'school_custom');
    const isSchoolCustom = regMode === 'school_custom';
    const numOr = (v, def) => (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))) ? Number(v) : def;
    const goalTarget = {
      biet: Math.max(0, numOr(target.biet, 40)),
      hieu: Math.max(0, numOr(target.hieu, 30)),
      vd: Math.max(0, numOr(target.vd, 30))
    };

    // 1. Tổng điểm = 10 (TT 22/2021)
    if (Math.abs(stats.totalPoints - 10) > 0.01) {
      findings.push({
        level: 'error',
        category: 'Thang điểm',
        legalRef: 'TT 22/2021',
        message: `Tổng điểm toàn đề hiện tại là ${formatVnNum(stats.totalPoints)} điểm (yêu cầu chuẩn là 10,0 điểm).`
      });
    } else {
      findings.push({
        level: 'ok',
        category: 'Thang điểm',
        legalRef: 'TT 22/2021',
        message: 'Tổng điểm toàn đề đạt chuẩn 10,0 điểm theo quy định đánh giá.'
      });
    }

    // 1b. Thời lượng kiểm tra định kì (Điều 7 Thông tư 22/2021/TT-BGDĐT hoặc linh hoạt theo quy định trường)
    const durationMin = Number((profile.meta && profile.meta.duration) || 0);
    const over70Subjects = ['math', 'lit', 'eng', 'khtn', 'lsdl'];
    const isEng12TnThpt = subjCode === 'eng' && gradeNum === 12 && durationMin === 50;
    if (isSchoolCustom) {
      findings.push({
        level: durationMin >= 15 && durationMin <= 180 ? 'ok' : 'warn',
        category: 'Thời lượng làm bài',
        legalRef: 'Quy định trường (linh hoạt)',
        message: durationMin >= 15 && durationMin <= 180
          ? `Thời gian làm bài ${durationMin} phút áp dụng linh hoạt theo quy định của trường.`
          : `Thời gian làm bài đang là ${durationMin} phút (nên nằm trong khoảng 15–180 phút).`
      });
    } else if (subjCode === 'lit') {
      if (durationMin >= 60 && durationMin <= 120) {
        findings.push({
          level: 'ok',
          category: 'Thời lượng làm bài',
          legalRef: 'TT 22/2021 – Điều 7',
          message: `Thời gian làm bài ${durationMin} phút đạt chuẩn Điều 7 TT 22/2021 (môn Ngữ văn: 60–120 phút).`
        });
      } else {
        findings.push({
          level: 'warn',
          category: 'Thời lượng làm bài',
          legalRef: 'TT 22/2021 – Điều 7',
          message: `Thời gian làm bài đang là ${durationMin} phút; môn Ngữ văn nên bố trí từ 60 đến 90 phút (tối đa 120 phút).`
        });
      }
    } else if (isEng12TnThpt) {
      findings.push({
        level: 'ok',
        category: 'Thời lượng làm bài',
        legalRef: 'Cấu trúc TN THPT 2025',
        message: 'Thời gian làm bài 50 phút đúng chuẩn cấu trúc đề thi Tốt nghiệp THPT 2025 môn Tiếng Anh lớp 12.'
      });
    } else if (over70Subjects.includes(subjCode)) {
      if (durationMin >= 60 && durationMin <= 90) {
        findings.push({
          level: 'ok',
          category: 'Thời lượng làm bài',
          legalRef: 'TT 22/2021 – Điều 7',
          message: `Thời gian làm bài ${durationMin} phút đạt chuẩn Điều 7 TT 22/2021 (môn ${subjLabel} > 70 tiết/năm: 60–90 phút).`
        });
      } else {
        findings.push({
          level: 'warn',
          category: 'Thời lượng làm bài',
          legalRef: 'TT 22/2021 – Điều 7',
          message: `Thời gian làm bài đang là ${durationMin} phút; theo Điều 7 TT 22/2021/TT-BGDĐT, môn ${subjLabel} (> 70 tiết/năm) quy định từ 60 đến 90 phút${subjCode === 'eng' && gradeNum === 12 ? ' (hoặc 50 phút theo mẫu TN THPT 2025)' : ''}.`
        });
      }
    } else {
      if (durationMin >= 45 && durationMin <= 60) {
        findings.push({
          level: 'ok',
          category: 'Thời lượng làm bài',
          legalRef: 'TT 22/2021 – Điều 7',
          message: `Thời gian làm bài ${durationMin} phút đạt chuẩn Điều 7 TT 22/2021 (môn ${subjLabel} ≤ 70 tiết/năm: 45–50 phút).`
        });
      } else {
        findings.push({
          level: 'warn',
          category: 'Thời lượng làm bài',
          legalRef: 'TT 22/2021 – Điều 7',
          message: `Thời gian làm bài đang là ${durationMin} phút; theo Điều 7 TT 22/2021/TT-BGDĐT, môn ${subjLabel} (≤ 70 tiết/năm) quy định 45 phút (hoặc 50 phút theo mẫu TN THPT).`
        });
      }
    }

    // 2. Tỉ lệ Biết - Hiểu - Vận dụng (đối chiếu đúng mục tiêu giáo viên đã thiết lập ở Tab 1)
    const dB = Math.abs(stats.levelPercents.biet - goalTarget.biet);
    const dH = Math.abs(stats.levelPercents.hieu - goalTarget.hieu);
    const dV = Math.abs(stats.levelPercents.vd - goalTarget.vd);
    const levelLegalRef = isSchoolCustom ? 'Quy định trường (Tab 1)' : 'CV 7991 (17/12/2024)';
    if (dB > 5 || dH > 5 || dV > 5) {
      findings.push({
        level: 'warn',
        category: 'Mức độ nhận thức',
        legalRef: levelLegalRef,
        message: `Tỉ lệ hiện tại là ${formatVnNum(stats.levelPercents.biet)}% Biết – ${formatVnNum(stats.levelPercents.hieu)}% Hiểu – ${formatVnNum(stats.levelPercents.vd)}% Vận dụng (mục tiêu đã đặt ở Tab 1: ${goalTarget.biet}% – ${goalTarget.hieu}% – ${goalTarget.vd}%).`
      });
    } else {
      findings.push({
        level: 'ok',
        category: 'Mức độ nhận thức',
        legalRef: levelLegalRef,
        message: `Tỉ lệ mức độ nhận thức khớp mục tiêu đã thiết lập (${formatVnNum(stats.levelPercents.biet)}% Biết – ${formatVnNum(stats.levelPercents.hieu)}% Hiểu – ${formatVnNum(stats.levelPercents.vd)}% Vận dụng).`
      });
    }

    // 2b. Tỉ lệ Trắc nghiệm – Tự luận (linh hoạt theo quy định trường hoặc tham chiếu CV 7991)
    const tnPct = Math.round(((stats.typePercents.mcq || 0) + (stats.typePercents.tf || 0) + (stats.typePercents.short || 0)) * 10) / 10;
    const tlPct = Math.round((stats.typePercents.essay || 0) * 10) / 10;
    const allowFullMcq = (gradeNum === 12 && subjCode !== 'lit') || (subjCode === 'it' && gradeNum >= 10) || (subjCode === 'eng' && gradeNum >= 10);
    const is7030 = Math.abs(tnPct - 70) <= 5 && Math.abs(tlPct - 30) <= 5;
    const is100Tn = Math.abs(tnPct - 100) <= 2;
    const is100Tl = Math.abs(tlPct - 100) <= 2;
    if (isSchoolCustom) {
      findings.push({
        level: 'ok',
        category: 'Cấu trúc TN – TL',
        legalRef: 'Quy định trường (linh hoạt)',
        message: `Tỉ lệ ${formatVnNum(tnPct)}% Trắc nghiệm – ${formatVnNum(tlPct)}% Tự luận đang áp dụng linh hoạt theo Ma trận riêng của trường (không ràng buộc CV 7991).`
      });
    } else if (subjCode === 'lit' && is100Tl) {
      findings.push({
        level: 'ok',
        category: 'Cấu trúc TN – TL',
        legalRef: 'CV 3175 & CV 7991',
        message: 'Cấu trúc 100% Tự luận (Đọc hiểu + Viết) đúng quy định kiểm tra, đánh giá môn Ngữ văn theo CV 3175/BGDĐT-GDTrH.'
      });
    } else if (is7030 || (allowFullMcq && is100Tn)) {
      findings.push({
        level: 'ok',
        category: 'Cấu trúc TN – TL',
        legalRef: 'CV 7991 & CV 471',
        message: `Tỉ lệ ${formatVnNum(tnPct)}% Trắc nghiệm – ${formatVnNum(tlPct)}% Tự luận phù hợp định hướng Công văn 7991/BGDĐT-GDTrH${allowFullMcq && is100Tn ? ' & CV 471 Tây Ninh' : ''}.`
      });
    } else {
      findings.push({
        level: 'warn',
        category: 'Cấu trúc TN – TL',
        legalRef: 'CV 7991 (17/12/2024)',
        message: `Tỉ lệ hiện tại ${formatVnNum(tnPct)}% Trắc nghiệm – ${formatVnNum(tlPct)}% Tự luận (định hướng chung CV 7991 là ${subjCode === 'lit' ? '100% Tự luận cho Ngữ văn' : ('70% TN – 30% TL' + (allowFullMcq ? ' hoặc 100% TN cho Lớp 12 / Tin – Anh THPT' : ''))}). Nếu trường dùng cấu trúc riêng, chọn "Linh hoạt theo quy định trường" ở Tab 1.`
      });
    }

    // 3. Kiểm tra câu Đúng - Sai (lệnh hỏi bội số của 4 & phân tầng mức độ)
    const totalTf = stats.counters.tf;
    if (totalTf > 0) {
      if (totalTf % 4 !== 0) {
        findings.push({
          level: 'error',
          category: 'Đúng – Sai',
          legalRef: isSchoolCustom ? 'Cấu trúc câu Đ/S (4 ý)' : 'CV 7991 & CV 1760',
          message: `Tổng số lệnh hỏi Đúng – Sai hiện tại là ${totalTf} ý (không chia hết cho 4; mỗi câu Đúng – Sai gồm 4 ý a, b, c, d).`
        });
      } else {
        // Kiểm tra xem có câu Đ/S nào mà cả 4 ý dồn vào đúng 1 mức độ không
        const tfByGroup = {};
        stats.rowStats.forEach(rs => {
          LEVELS.forEach(l => {
            (rs.cellNumbers[`tf-${l}`] || []).forEach(lbl => {
              const qNum = lbl.replace(/[a-d]/g, '');
              tfByGroup[qNum] = tfByGroup[qNum] || new Set();
              tfByGroup[qNum].add(l);
            });
          });
        });
        const singleLevelGroups = Object.entries(tfByGroup).filter(([, set]) => set.size === 1).map(([k]) => k);
        if (singleLevelGroups.length > 0 && !isSchoolCustom) {
          findings.push({
            level: 'warn',
            category: 'Đúng – Sai (Phản biện)',
            legalRef: 'CV 7991 & CV 1760',
            message: `Câu Đúng – Sai số ${singleLevelGroups.join(', ')} đang dồn cả 4 ý vào cùng 1 mức độ nhận thức. Nên phân bổ tách ý theo nhiều mức độ (Biết, Hiểu, Vận dụng).`
          });
        } else {
          findings.push({
            level: 'ok',
            category: 'Đúng – Sai',
            legalRef: isSchoolCustom ? 'Quy định trường (linh hoạt)' : 'CV 7991 & CV 1760',
            message: `${stats.tfQuestionCount} câu Đúng – Sai (${totalTf} ý) hợp lệ${singleLevelGroups.length > 0 ? ' (áp dụng linh hoạt theo Ma trận của trường)' : ' và đã tách ý phân tầng mức độ hợp lí'}.`
          });
        }
      }
    }

    // 3b. Đối chiếu số câu trên Ma trận với số câu mục tiêu đã thiết lập ở Tab 1
    const mt = getMetaTargets(profile);
    const diffs = [];
    if (stats.counters.mcq !== mt.mcqCount) diffs.push(`NLC ${stats.counters.mcq}/${mt.mcqCount} câu`);
    if (stats.counters.tf !== mt.tfCount * 4) diffs.push(`Đúng–Sai ${stats.counters.tf}/${mt.tfCount * 4} ý`);
    if (stats.counters.short !== mt.shortCount) diffs.push(`Trả lời ngắn ${stats.counters.short}/${mt.shortCount} câu`);
    if (stats.counters.essay !== mt.essayCount) diffs.push(`Tự luận ${stats.counters.essay}/${mt.essayCount} câu`);
    const structLegalRef = isSchoolCustom ? 'Ma trận ↔ Tab 1' : 'CV 7991 (17/12/2024)';
    if (diffs.length > 0) {
      findings.push({
        level: 'warn',
        category: 'Khớp cấu trúc Tab 1',
        legalRef: structLegalRef,
        message: `Số câu trên Ma trận chưa khớp cấu trúc đã thiết lập ở Tab 1: ${diffs.join('; ')}.`
      });
    } else {
      findings.push({
        level: 'ok',
        category: 'Khớp cấu trúc Tab 1',
        legalRef: structLegalRef,
        message: `Ma trận khớp đủ số câu đã thiết lập (${mt.mcqCount} NLC, ${mt.tfCount} Đ/S, ${mt.shortCount} TLN, ${mt.essayCount} Tự luận).`
      });
    }

    // 3c. Đối chiếu phạm vi kiến thức & mã năng lực đặc thù (TT 32/2018 & TT 13/2022)
    const chapters = getCurriculumForProfile(profile) || [];
    const unitMetaMap = new Map();
    chapters.forEach(ch => {
      (ch.units || []).forEach(u => {
        unitMetaMap.set(u.id, { unitName: u.name, chapterName: ch.name, semester: u.semester || ch.semester || '' });
      });
    });
    const validCompSet = new Set((ExamApp.Presets.getCompetenciesBySubject(subjCode) || []).map(c => c.code));
    const profSem = (profile.meta && profile.meta.semester) || 'hk1';
    const profSemTerm = (profSem === 'gk1' || profSem === 'hk1') ? 'hk1' : ((profSem === 'gk2' || profSem === 'hk2') ? 'hk2' : 'all');
    const outOfCurriculum = [];
    const otherSemesterUnits = [];
    const invalidComps = [];

    rows.forEach((row, idx) => {
      const rs = stats.rowStats[idx];
      const hasAnyQ = rs && (rs.totalsByLevel.biet + rs.totalsByLevel.hieu + rs.totalsByLevel.vd) > 0;
      if (!hasAnyQ) return;
      if (!row.isCustom) {
        const uInfo = unitMetaMap.get(row.unitId);
        if (!uInfo) {
          outOfCurriculum.push(row.unitName || row.unitId || '(không rõ)');
        } else if (profSemTerm !== 'all' && uInfo.semester) {
          const uSem = (uInfo.semester === 'gk1' || uInfo.semester === 'hk1') ? 'hk1' : (uInfo.semester === 'gk2' || uInfo.semester === 'hk2' ? 'hk2' : '');
          if (uSem && uSem !== profSemTerm) {
            otherSemesterUnits.push(uInfo.unitName);
          }
        }
      }
      TYPES.forEach(t => {
        LEVELS.forEach(l => {
          const c = Number((row.counts && row.counts[t] && row.counts[t][l]) || 0);
          const cc = row.compCodes && row.compCodes[`${t}-${l}`];
          if (c > 0 && cc) {
            const parts = String(cc).split(/[,;\/]+/).map(s => s.trim()).filter(Boolean);
            const badPart = parts.find(p => !validCompSet.has(p));
            if (parts.length === 0 || badPart) {
              invalidComps.push(`${row.unitName || 'Dòng'}: "${cc}"`);
            }
          }
        });
      });
    });

    if (outOfCurriculum.length > 0 || invalidComps.length > 0) {
      const msgs = [];
      if (outOfCurriculum.length > 0) msgs.push(`${outOfCurriculum.length} bài chưa khớp khung CT ${subjLabel} lớp ${gradeNum} (${outOfCurriculum.slice(0, 2).join(', ')})`);
      if (invalidComps.length > 0) msgs.push(`mã năng lực chưa đúng chuẩn môn ${subjLabel}: ${invalidComps.slice(0, 2).join(', ')}`);
      findings.push({
        level: 'warn',
        category: 'Phạm vi CT & Năng lực',
        legalRef: 'TT 32/2018 & TT 13/2022',
        message: `Cần rà soát lại: ${msgs.join('; ')}.`
      });
    } else if (otherSemesterUnits.length > 0 && !isSchoolCustom) {
      findings.push({
        level: 'warn',
        category: 'Phạm vi CT & Năng lực',
        legalRef: 'TT 32/2018 & TT 13/2022',
        message: `Phát hiện ${otherSemesterUnits.length} bài thuộc học kì khác (${otherSemesterUnits.slice(0, 2).join(', ')}) so với kì kiểm tra đã chọn.`
      });
    } else {
      findings.push({
        level: 'ok',
        category: 'Phạm vi CT & Năng lực',
        legalRef: 'TT 32/2018 & TT 13/2022',
        message: otherSemesterUnits.length > 0
          ? `Đơn vị kiến thức và mã năng lực khớp CT GDPT 2018 môn ${subjLabel} lớp ${gradeNum} (cho phép tích hợp ${otherSemesterUnits.length} bài khác học kì theo kế hoạch trường).`
          : `100% đơn vị kiến thức, học kì và mã năng lực đặc thù khớp đúng Chương trình GDPT 2018 môn ${subjLabel} lớp ${gradeNum}.`
      });
    }

    // 4. Kiểm tra cân đối theo Chương (tránh 1 chương chỉ toàn Biết — chỉ cảnh báo ở chế độ CV 7991)
    const chapMap = {};
    rows.forEach(row => {
      const key = row.chapterName || 'Chưa phân chương';
      chapMap[key] = chapMap[key] || { biet: 0, hieu: 0, vd: 0 };
      TYPES.forEach(t => {
        chapMap[key].biet += Number((row.counts && row.counts[t] && row.counts[t].biet) || 0);
        chapMap[key].hieu += Number((row.counts && row.counts[t] && row.counts[t].hieu) || 0);
        chapMap[key].vd += Number((row.counts && row.counts[t] && row.counts[t].vd) || 0);
      });
    });
    const onlyBietChaps = Object.entries(chapMap)
      .filter(([, v]) => v.biet > 0 && v.hieu === 0 && v.vd === 0)
      .map(([k]) => k);
    if (onlyBietChaps.length > 0 && !isSchoolCustom) {
      findings.push({
        level: 'warn',
        category: 'Phân bổ chủ đề',
        legalRef: 'CV 1760',
        message: `Chủ đề "${onlyBietChaps.join('", "')}" hiện chỉ kiểm tra ở mức Biết (chưa có câu Hiểu/Vận dụng).`
      });
    }

    // 5. Kiểm tra Bản đặc tả (YCCĐ & Mã năng lực)
    let missingYccd = 0;
    let missingComp = 0;
    const yccdText = (v) => Array.isArray(v) ? v.map(x => String(x || '').trim()).filter(Boolean).join('\n') : String(v || '').trim();
    rows.forEach((row, idx) => {
      const rs = stats.rowStats[idx];
      if (rs.totalsByLevel.biet > 0 && !(row.yccd && yccdText(row.yccd.biet))) missingYccd++;
      if (rs.totalsByLevel.hieu > 0 && !(row.yccd && yccdText(row.yccd.hieu))) missingYccd++;
      if (rs.totalsByLevel.vd > 0 && !(row.yccd && yccdText(row.yccd.vd))) missingYccd++;

      TYPES.forEach(t => {
        LEVELS.forEach(l => {
          const c = Number((row.counts && row.counts[t] && row.counts[t][l]) || 0);
          if (c > 0 && !(row.compCodes && row.compCodes[`${t}-${l}`])) missingComp++;
        });
      });
    });
    if (missingYccd > 0 || missingComp > 0) {
      findings.push({
        level: 'warn',
        category: 'Bản đặc tả (CV 1760)',
        legalRef: 'CV 1760 & TT 32/2018',
        message: `Bản đặc tả còn thiếu ${missingYccd} mô tả Yêu cầu cần đạt và ${missingComp} mã năng lực ở các ô có câu hỏi.`
      });
    } else {
      findings.push({
        level: 'ok',
        category: 'Bản đặc tả (CV 1760)',
        legalRef: 'CV 1760 & TT 32/2018',
        message: 'Tất cả các ô có câu hỏi đều đã gắn Yêu cầu cần đạt và mã năng lực đặc thù.'
      });
    }

    // 6. Kiểm tra đồng bộ Đề kiểm tra vs Ma trận (Bộ ba thống nhất)
    const assigned = profile.assignedQuestions || { mcq: [], tf: [], short: [], essay: [] };
    const needMcq = stats.counters.mcq;
    const needTf = stats.tfQuestionCount;
    const needShort = stats.counters.short;
    const needEssay = stats.counters.essay;

    const gotMcq = (assigned.mcq || []).filter(id => !bank || bank.some(q => q.id === id)).length;
    const gotTf = (assigned.tf || []).filter(id => !bank || bank.some(q => q.id === id)).length;
    const gotShort = (assigned.short || []).filter(id => !bank || bank.some(q => q.id === id)).length;
    const gotEssay = (assigned.essay || []).filter(id => !bank || bank.some(q => q.id === id)).length;

    if (gotMcq === needMcq && gotTf === needTf && gotShort === needShort && gotEssay === needEssay && stats.totalItems > 0) {
      const slotMismatches = [];
      if (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function') {
        const bankById = new Map((Array.isArray(bank) ? bank : state.questionBank || []).map(q => [q.id, q]));
        const reqs = ExamApp.Mixer.getMatrixRequirements(profile);
        const typeLblMap = { mcq: 'NLC', short: 'TLN', essay: 'Tự luận' };
        ['mcq', 'short', 'essay'].forEach(t => {
          (reqs[t] || []).forEach((slot, idx) => {
            const q = bankById.get((assigned[t] || [])[idx]);
            if (q && (q.unitId !== slot.unitId || q.level !== slot.level)) {
              slotMismatches.push(`${typeLblMap[t]} Câu ${idx + 1} lệch Bài học/Mức độ`);
            }
          });
        });
        (reqs.tf || []).forEach((group, idx) => {
          const q = bankById.get((assigned.tf || [])[idx]);
          if (q && group.unitIds && !group.unitIds.has(q.unitId)) {
            slotMismatches.push(`Đ/S Câu ${idx + 1} lệch Bài học`);
          }
        });
      }
      if (slotMismatches.length > 0) {
        findings.push({
          level: 'warn',
          category: 'Bộ ba thống nhất',
          legalRef: 'CV 7991 & CV 471',
          message: `Phát hiện ${slotMismatches.length} vị trí chưa khớp Bài học/Mức độ Ma trận – Đặc tả (${slotMismatches.slice(0, 3).join('; ')}${slotMismatches.length > 3 ? '; ...' : ''}). Thầy hãy bấm "Bốc đề tự động từ Ngân hàng" hoặc "Chọn lại".`
        });
      } else {
        findings.push({
          level: 'ok',
          category: 'Bộ ba thống nhất',
          legalRef: 'CV 7991 & CV 471',
          message: `Đề kiểm tra đã gán đủ ${needMcq} NLC, ${needTf} Đúng–Sai, ${needShort} Trả lời ngắn, ${needEssay} Tự luận khớp chặt Ma trận – Đặc tả.`
        });
      }
    } else {
      findings.push({
        level: 'warn',
        category: 'Bộ ba thống nhất',
        legalRef: 'CV 7991 & CV 471',
        message: `Đề kiểm tra hiện có: NLC (${gotMcq}/${needMcq}), Đúng–Sai (${gotTf}/${needTf} câu), Trả lời ngắn (${gotShort}/${needShort}), Tự luận (${gotEssay}/${needEssay}).`
      });
    }

    // 7. Kiểm tra độ chính xác của Đề gốc (phương án, đáp án, thang điểm)
    const activeBank = Array.isArray(bank) ? bank : state.questionBank;
    const bankMap = new Map((activeBank || []).map(q => [q.id, q]));
    const normTxt = s => String(s || '').replace(/\s+/g, ' ').trim();
    const normOpt = s => normTxt(s).replace(/^(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
    const normTf = s => normTxt(s).replace(/^[a-d][\.\)\:]\s+/i, '').trim();

    const origMcq = (assigned.mcq || []).map(id => bankMap.get(id)).filter(Boolean);
    const origTf = (assigned.tf || []).map(id => bankMap.get(id)).filter(Boolean);
    const origShort = (assigned.short || []).map(id => bankMap.get(id)).filter(Boolean);
    const origEssay = (assigned.essay || []).map(id => bankMap.get(id)).filter(Boolean);
    const origTotalCount = origMcq.length + origTf.length + origShort.length + origEssay.length;

    const origErrors = [];
    const seenOrigIds = new Set();
    [...origMcq, ...origTf, ...origShort, ...origEssay].forEach(q => {
      if (seenOrigIds.has(q.id)) origErrors.push(`Trùng câu hỏi (${q.id}) trong cùng đề gốc`);
      seenOrigIds.add(q.id);
    });

    origMcq.forEach((q, i) => {
      if (!normTxt(q.content)) origErrors.push(`NLC Câu ${i + 1} trống nội dung`);
      const opts = (q.options || []).map(normOpt);
      if (opts.length < 4 || opts.some(o => !o)) {
        origErrors.push(`NLC Câu ${i + 1} chưa đủ 4 phương án A–D`);
      } else if (new Set(opts).size < 4) {
        origErrors.push(`NLC Câu ${i + 1} có phương án bị trùng nội dung`);
      }
      const ansLtr = String(q.answer || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(ansLtr)) {
        origErrors.push(`NLC Câu ${i + 1} có đáp án không hợp lệ ("${q.answer || ''}")`);
      } else if (q.solution) {
        const mSol = String(q.solution).match(/(?:chọn|đáp\s*án(?:\s*đúng)?\s*(?:là|:)?)\s*(?:phương\s*án\s*)?(?:\*\*)?([A-D])(?:\*\*)?(?=[\.\s,;\)\n]|$)/i);
        if (mSol && mSol[1].toUpperCase() !== ansLtr) {
          origErrors.push(`NLC Câu ${i + 1} có lời giải kết luận "Chọn ${mSol[1].toUpperCase()}" mâu thuẫn đáp án "${ansLtr}"`);
        }
      }
    });

    // Kiểm tra trùng 2 Bảng biến thiên hoặc BBT SVG sai dấu/chiều mũi tên toán học trên toàn bộ Đề gốc
    if (ExamApp.GraphBuilder) {
      const checkBbtOf = (list, label) => {
        list.forEach((q, i) => {
          if (!q || !q.svg || !String(q.svg).includes('data-kind="bbt"')) return;
          if (typeof ExamApp.GraphBuilder.isDuplicateBbtVisual === 'function' && ExamApp.GraphBuilder.isDuplicateBbtVisual(q)) {
            origErrors.push(`${label} Câu ${i + 1} bị lặp 2 Bảng biến thiên (trong nội dung & ảnh đính kèm)`);
          } else if (typeof ExamApp.GraphBuilder.inspectBbtSvg === 'function') {
            const chk = ExamApp.GraphBuilder.inspectBbtSvg(q.svg);
            if (!chk.valid) {
              origErrors.push(`${label} Câu ${i + 1} có Bảng biến thiên SVG sai dấu/chiều mũi tên toán học`);
            }
          }
        });
      };
      checkBbtOf(origMcq, 'NLC');
      checkBbtOf(origTf, 'Đ/S');
      checkBbtOf(origShort, 'TLN');
      checkBbtOf(origEssay, 'Tự luận');
    }

    origTf.forEach((q, i) => {
      if (!normTxt(q.content)) origErrors.push(`Đ/S Câu ${i + 1} trống ngữ cảnh`);
      const items = q.tfItems || [];
      if (items.length !== 4 || items.some(it => !normTf(it.text) || typeof it.correct !== 'boolean')) {
        origErrors.push(`Đ/S Câu ${i + 1} chưa đủ 4 ý a–d hoặc thiếu nhãn Đúng/Sai`);
      }
    });

    origShort.forEach((q, i) => {
      if (!normTxt(q.content)) origErrors.push(`TLN Câu ${i + 1} trống nội dung`);
      if (!normTxt(q.answer)) origErrors.push(`TLN Câu ${i + 1} chưa có đáp số`);
    });

    let totalEssayRubricPts = 0;
    let allEssayHaveRubric = origEssay.length > 0;
    origEssay.forEach((q, i) => {
      if (!normTxt(q.content)) origErrors.push(`Tự luận Câu ${i + 1} trống đề bài`);
      if (Array.isArray(q.rubric) && q.rubric.length > 0) {
        const qPts = q.rubric.reduce((s, r) => s + (Number(r.point) || 0), 0);
        totalEssayRubricPts += qPts;
        if (qPts <= 0) origErrors.push(`Tự luận Câu ${i + 1} có tổng điểm hướng dẫn chấm = 0`);
      } else {
        allEssayHaveRubric = false;
        if (!normTxt(q.solution)) origErrors.push(`Tự luận Câu ${i + 1} thiếu hướng dẫn chấm/lời giải`);
      }
    });
    if (allEssayHaveRubric && origEssay.length > 0 && Math.abs(totalEssayRubricPts - stats.typePoints.essay) > 0.05) {
      origErrors.push(`Tổng thang điểm Tự luận (${formatVnNum(totalEssayRubricPts, 2)}đ) lệch với Ma trận (${formatVnNum(stats.typePoints.essay, 2)}đ)`);
    }

    if (origTotalCount === 0) {
      findings.push({
        level: 'warn',
        category: 'Độ chính xác Đề gốc',
        legalRef: 'CV 7991 (17/12/2024)',
        message: 'Chưa có câu hỏi nào được gán vào Đề gốc để kiểm tra tính chính xác.'
      });
    } else if (origErrors.length === 0) {
      findings.push({
        level: 'ok',
        category: 'Độ chính xác Đề gốc',
        legalRef: 'CV 7991 (17/12/2024)',
        message: `Toàn bộ ${origTotalCount} câu hỏi Đề gốc đều hợp lệ: đủ phương án A–D không trùng, đủ 4 ý Đ/S có đáp án, TLN có đáp số, Tự luận đủ hướng dẫn chấm.`
      });
    } else {
      findings.push({
        level: 'error',
        category: 'Độ chính xác Đề gốc',
        legalRef: 'CV 7991 (17/12/2024)',
        message: `Phát hiện ${origErrors.length} vấn đề ở Đề gốc: ${origErrors.slice(0, 4).join('; ')}${origErrors.length > 4 ? '; ...' : '.'}`
      });
    }

    // 8. Kiểm tra tính chính xác của Đề trộn & Đáp án sau khi trộn
    const variants = profile.mixedVariants || [];
    const variantReport = [];
    const isPureEssayMatrix = (stats.counters.mcq || 0) === 0 && (stats.counters.tf || 0) === 0 && (stats.counters.short || 0) === 0 && (stats.counters.essay || 0) > 0;
    if (variants.length === 0) {
      if (isPureEssayMatrix) {
        findings.push({
          level: 'ok',
          category: 'Đề trộn & Đáp án sau trộn',
          legalRef: 'CV 3175 & CV 7991',
          message: 'Đề kiểm tra 100% Tự luận (không yêu cầu trộn mã đề trắc nghiệm).'
        });
      } else {
        findings.push({
          level: 'warn',
          category: 'Đề trộn & Đáp án sau trộn',
          legalRef: 'CV 7991 & CV 471',
          message: 'Chưa tạo mã đề trộn. Hãy vào Tab 4 bấm "Trộn mã đề ngay" để đối chiếu chéo độ chính xác của từng mã đề.'
        });
      }
    } else {
      const origMcqMap = new Map(origMcq.map(q => [q.id, q]));
      const origTfMap = new Map(origTf.map(q => [q.id, q]));
      const origShortMap = new Map(origShort.map(q => [q.id, q]));
      const origEssayMap = new Map(origEssay.map(q => [q.id, q]));
      const seenCodes = new Set();
      const dupCodes = [];

      variants.forEach(v => {
        const codeStr = String(v.code || '').trim();
        if (!codeStr || seenCodes.has(codeStr)) dupCodes.push(codeStr || '(trống)');
        seenCodes.add(codeStr);

        const issues = [];
        let mcqOk = true;
        let tfOk = true;
        let shortOk = true;
        let essayOk = true;

        const vMcq = v.mcq || [];
        if (vMcq.length !== origMcq.length) {
          mcqOk = false;
          issues.push(`Phần I lệch số câu (${vMcq.length}/${origMcq.length})`);
        } else {
          const usedIds = new Set();
          vMcq.forEach((vq, idx) => {
            const oq = origMcqMap.get(vq.id);
            if (!oq || usedIds.has(vq.id)) {
              mcqOk = false;
              issues.push(`NLC Câu ${idx + 1} không khớp hoặc trùng trong Đề gốc`);
              return;
            }
            usedIds.add(vq.id);
            const letters = ['A', 'B', 'C', 'D'];
            const vIdx = letters.indexOf(String(vq.answer || '').trim().toUpperCase());
            const oIdx = letters.indexOf(String(oq.answer || '').trim().toUpperCase());
            const vAnsTxt = vIdx >= 0 ? normOpt((vq.options || [])[vIdx]) : '';
            const oAnsTxt = oIdx >= 0 ? normOpt((oq.options || [])[oIdx]) : '';
            const vSet = (vq.options || []).map(normOpt).sort().join('||');
            const oSet = (oq.options || []).map(normOpt).sort().join('||');
            if (!vAnsTxt || vAnsTxt !== oAnsTxt || vSet !== oSet) {
              mcqOk = false;
              issues.push(`NLC Câu ${idx + 1} lệch đáp án/phương án sau khi trộn`);
            }
            if (normTxt(vq.content) !== normTxt(oq.content) || (vq.svg || '') !== (oq.svg || '') || (vq.imageDataUrl || '') !== (oq.imageDataUrl || '')) {
              mcqOk = false;
              issues.push(`NLC Câu ${idx + 1} bị thay đổi công thức/hình/bảng so với Đề gốc`);
            }
          });
        }

        const vTf = v.tf || [];
        if (vTf.length !== origTf.length) {
          tfOk = false;
          issues.push(`Phần II lệch số câu (${vTf.length}/${origTf.length})`);
        } else {
          const usedIds = new Set();
          vTf.forEach((vq, idx) => {
            const oq = origTfMap.get(vq.id);
            if (!oq || usedIds.has(vq.id)) {
              tfOk = false;
              issues.push(`Đ/S Câu ${idx + 1} không khớp Đề gốc`);
              return;
            }
            usedIds.add(vq.id);
            const sig = items => (items || []).map(it => `${normTf(it.text)}::${Boolean(it.correct)}`).sort().join('||');
            if (sig(vq.tfItems) !== sig(oq.tfItems)) {
              tfOk = false;
              issues.push(`Đ/S Câu ${idx + 1} lệch cặp ý–đáp án sau khi trộn`);
            }
            if (normTxt(vq.content) !== normTxt(oq.content) || (vq.svg || '') !== (oq.svg || '') || (vq.imageDataUrl || '') !== (oq.imageDataUrl || '')) {
              tfOk = false;
              issues.push(`Đ/S Câu ${idx + 1} bị thay đổi nội dung/hình/bảng so với Đề gốc`);
            }
          });
        }

        const vShort = v.short || [];
        if (vShort.length !== origShort.length) {
          shortOk = false;
          issues.push(`Phần III lệch số câu (${vShort.length}/${origShort.length})`);
        } else {
          const usedIds = new Set();
          vShort.forEach((vq, idx) => {
            const oq = origShortMap.get(vq.id);
            if (!oq || usedIds.has(vq.id) || normTxt(vq.answer) !== normTxt(oq.answer) || normTxt(vq.content) !== normTxt(oq.content) || (vq.svg || '') !== (oq.svg || '') || (vq.imageDataUrl || '') !== (oq.imageDataUrl || '')) {
              shortOk = false;
              issues.push(`TLN Câu ${idx + 1} lệch nội dung/hình/bảng hoặc đáp số sau khi trộn`);
            }
            usedIds.add(vq.id);
          });
        }

        const vEssay = v.essay || [];
        if (vEssay.length !== origEssay.length) {
          essayOk = false;
          issues.push(`Phần IV lệch số câu (${vEssay.length}/${origEssay.length})`);
        } else {
          const usedIds = new Set();
          vEssay.forEach((vq, idx) => {
            const oq = origEssayMap.get(vq.id);
            if (!oq || usedIds.has(vq.id) || normTxt(vq.content) !== normTxt(oq.content) || (vq.svg || '') !== (oq.svg || '') || (vq.imageDataUrl || '') !== (oq.imageDataUrl || '')) {
              essayOk = false;
              issues.push(`Tự luận Câu ${idx + 1} lệch nội dung/hình/bảng so với Đề gốc`);
            }
            usedIds.add(vq.id);
          });
        }

        variantReport.push({
          code: codeStr,
          ok: issues.length === 0,
          mcqOk,
          tfOk,
          shortOk,
          essayOk,
          issues
        });
      });

      const failedVars = variantReport.filter(r => !r.ok);
      if (dupCodes.length > 0 || failedVars.length > 0) {
        const msgParts = [];
        if (dupCodes.length > 0) msgParts.push(`Trùng mã đề: ${dupCodes.join(', ')}`);
        failedVars.forEach(r => msgParts.push(`Mã ${r.code}: ${r.issues.slice(0, 2).join(', ')}`));
        findings.push({
          level: 'error',
          category: 'Đề trộn & Đáp án sau trộn (Chính thức)',
          legalRef: 'CV 7991 & CV 471',
          message: `Phát hiện sai lệch khi đối chiếu chéo với Đề gốc Chính thức: ${msgParts.join(' | ')}. Thầy hãy bấm "Trộn mã đề ngay" lại ở Tab 4.`
        });
      } else {
        findings.push({
          level: 'ok',
          category: 'Đề trộn & Đáp án sau trộn (Chính thức)',
          legalRef: 'CV 7991 & CV 471',
          message: `Đã đối chiếu toàn bộ ${variants.length} mã đề Chính thức (${variants.map(v => v.code).join(', ')}) với Đề gốc: 100% công thức Toán, hình vẽ, bảng số liệu, phương án đảo A–D, Đ/S, TLN và Tự luận đều nguyên vẹn và chính xác tuyệt đối.`
        });
      }
    }

    // 9. Kiểm định Đề gốc Dự phòng (nếu đã sinh cùng Ma trận – Đặc tả)
    const backupAssigned = profile.backupAssignedQuestions || { mcq: [], tf: [], short: [], essay: [] };
    const bakGotMcq = (backupAssigned.mcq || []).filter(id => id && bankMap.has(id)).length;
    const bakGotTf = (backupAssigned.tf || []).filter(id => id && bankMap.has(id)).length;
    const bakGotShort = (backupAssigned.short || []).filter(id => id && bankMap.has(id)).length;
    const bakGotEssay = (backupAssigned.essay || []).filter(id => id && bankMap.has(id)).length;
    const bakTotal = bakGotMcq + bakGotTf + bakGotShort + bakGotEssay;
    const bakVariants = Array.isArray(profile.backupMixedVariants) ? profile.backupMixedVariants : [];

    if (bakTotal > 0) {
      const overlapIds = (ExamApp.Mixer && ExamApp.Mixer.getSetOverlapIds)
        ? ExamApp.Mixer.getSetOverlapIds(profile)
        : [];
      const bakMismatches = [];
      if (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function') {
        const reqs = ExamApp.Mixer.getMatrixRequirements(profile);
        const typeLblMap = { mcq: 'NLC', short: 'TLN', essay: 'Tự luận' };
        ['mcq', 'short', 'essay'].forEach(t => {
          (reqs[t] || []).forEach((slot, idx) => {
            const q = bankMap.get((backupAssigned[t] || [])[idx]);
            if (q && (q.unitId !== slot.unitId || q.level !== slot.level)) {
              bakMismatches.push(`${typeLblMap[t]} Câu ${idx + 1}`);
            }
          });
        });
        (reqs.tf || []).forEach((group, idx) => {
          const q = bankMap.get((backupAssigned.tf || [])[idx]);
          if (q && group.unitIds && !group.unitIds.has(q.unitId)) {
            bakMismatches.push(`Đ/S Câu ${idx + 1}`);
          }
        });
      }

      const bakTechErrors = [];
      (backupAssigned.mcq || []).map(id => bankMap.get(id)).filter(Boolean).forEach((q, i) => {
        const opts = (q.options || []).map(normOpt);
        if (!normTxt(q.content) || opts.length < 4 || opts.some(o => !o) || new Set(opts).size < 4 || !['A', 'B', 'C', 'D'].includes(String(q.answer || '').trim().toUpperCase())) {
          bakTechErrors.push(`NLC Câu ${i + 1}`);
        }
      });
      (backupAssigned.tf || []).map(id => bankMap.get(id)).filter(Boolean).forEach((q, i) => {
        const items = q.tfItems || [];
        if (!normTxt(q.content) || items.length !== 4 || items.some(it => !normTf(it.text) || typeof it.correct !== 'boolean')) {
          bakTechErrors.push(`Đ/S Câu ${i + 1}`);
        }
      });
      (backupAssigned.short || []).map(id => bankMap.get(id)).filter(Boolean).forEach((q, i) => {
        if (!normTxt(q.content) || !normTxt(q.answer)) bakTechErrors.push(`TLN Câu ${i + 1}`);
      });
      (backupAssigned.essay || []).map(id => bankMap.get(id)).filter(Boolean).forEach((q, i) => {
        const hasRub = Array.isArray(q.rubric) && q.rubric.length > 0 && q.rubric.reduce((s, r) => s + (Number(r.point) || 0), 0) > 0;
        if (!normTxt(q.content) || (!hasRub && !normTxt(q.solution))) bakTechErrors.push(`Tự luận Câu ${i + 1}`);
      });

      if (bakGotMcq === needMcq && bakGotTf === needTf && bakGotShort === needShort && bakGotEssay === needEssay && bakMismatches.length === 0 && overlapIds.length === 0 && bakTechErrors.length === 0) {
        findings.push({
          level: 'ok',
          category: 'Đề gốc Dự phòng (cùng Ma trận – Đặc tả)',
          legalRef: 'CV 7991 & CV 471',
          message: `Đề gốc Dự phòng đã đủ ${bakTotal} câu khớp chặt cùng Ma trận – Đặc tả, không lỗi kỹ thuật và không trùng câu nào với Đề gốc Chính thức${bakVariants.length > 0 ? ` (đã trộn ${bakVariants.length} mã đề Dự phòng: ${bakVariants.map(v => v.code).join(', ')})` : ''}.`
        });
      } else {
        const notes = [];
        if (bakGotMcq !== needMcq || bakGotTf !== needTf || bakGotShort !== needShort || bakGotEssay !== needEssay) {
          notes.push(`hiện có NLC (${bakGotMcq}/${needMcq}), Đ/S (${bakGotTf}/${needTf}), TLN (${bakGotShort}/${needShort}), Tự luận (${bakGotEssay}/${needEssay})`);
        }
        if (bakMismatches.length > 0) notes.push(`${bakMismatches.length} câu lệch Ma trận (${bakMismatches.slice(0, 3).join(', ')})`);
        if (overlapIds.length > 0) notes.push(`trùng ${overlapIds.length} câu với Đề gốc Chính thức`);
        if (bakTechErrors.length > 0) notes.push(`${bakTechErrors.length} câu lỗi phương án/đáp án (${bakTechErrors.slice(0, 3).join(', ')})`);
        findings.push({
          level: bakTechErrors.length > 0 ? 'error' : 'warn',
          category: 'Đề gốc Dự phòng (cùng Ma trận – Đặc tả)',
          legalRef: 'CV 7991 & CV 471',
          message: `Đề gốc Dự phòng cần hoàn thiện: ${notes.join('; ')}.`
        });
      }
    }

    const hasError = findings.some(f => f.level === 'error');
    const hasWarn = findings.some(f => f.level === 'warn');
    return {
      stats,
      findings,
      variantReport,
      summary: hasError ? 'error' : (hasWarn ? 'warn' : 'ok')
    };
  }

  // Bank CRUD
  function getQuestionById(id) {
    return state.questionBank.find(q => q.id === id) || null;
  }

  function sanitizeQuestionLatex(q) {
    if (!q || typeof q !== 'object') return q;
    const fix = (ExamApp.MathRenderer && ExamApp.MathRenderer.repairCorruptedLatex)
      ? ExamApp.MathRenderer.repairCorruptedLatex
      : (v) => String(v === null || v === undefined ? '' : v);
    if (q.content) q.content = fix(q.content);
    if (Array.isArray(q.options)) q.options = q.options.map(o => fix(o));
    if (Array.isArray(q.tfItems)) {
      q.tfItems.forEach(it => {
        if (it && it.text !== undefined) it.text = fix(it.text);
      });
    }
    if (q.answer !== undefined && q.answer !== null && typeof q.answer === 'string') {
      q.answer = fix(q.answer);
    }
    if (q.solution) q.solution = fix(q.solution);
    if (Array.isArray(q.rubric)) {
      q.rubric.forEach(r => {
        if (r && r.step !== undefined) r.step = fix(r.step);
      });
    }
    if (q.svg && ExamApp.GraphBuilder) {
      if (typeof ExamApp.GraphBuilder.upgradeSvgStringMathTitle === 'function') {
        q.svg = ExamApp.GraphBuilder.upgradeSvgStringMathTitle(q.svg);
      }
      if (typeof ExamApp.GraphBuilder.isDuplicateBbtVisual === 'function' && ExamApp.GraphBuilder.isDuplicateBbtVisual(q)) {
        // Nội dung câu hỏi đã có Bảng biến thiên inline (hiển thị đúng vị trí giữa câu dẫn và câu hỏi) -> gỡ ảnh SVG BBT đính kèm bị lặp/lệch
        q.svg = '';
      } else if (typeof ExamApp.GraphBuilder.inspectBbtSvg === 'function' && String(q.svg).includes('data-kind="bbt"')) {
        const chk = ExamApp.GraphBuilder.inspectBbtSvg(q.svg);
        if (!chk.valid && chk.repairedSvg) {
          q.svg = chk.repairedSvg;
        }
      }
    }
    return q;
  }

  function markQuestionModified(q) {
    if (!q || typeof q !== 'object') return q;
    sanitizeQuestionLatex(q);
    delete q._usageOnlyModified;
    q._localModified = true;
    q._localUpdatedAt = Date.now();
    clearDeletedQuestion(q);
    return q;
  }

  // Tự động đồng bộ Bảng đặc tả (YCCĐ còn thiếu + Mã năng lực theo câu hỏi thực tế trên Đề gốc)
  // TUYỆT ĐỐI giữ nguyên cấu trúc số câu của Ma trận ban đầu (không làm lệch điểm/tỉ lệ Ma trận)
  function syncSpecWithMatrixAndExam(profile, opts) {
    const res = { updatedComp: 0, filledYccd: 0, cleanedComp: 0 };
    if (!profile || !Array.isArray(profile.matrixRows) || profile.matrixRows.length === 0) return res;
    const o = opts || {};
    const m = profile.meta || {};
    const subject = m.subject || 'math';
    const grade = Number(m.grade) || 12;

    const validComps = (ExamApp.Presets && typeof ExamApp.Presets.getCompetenciesBySubject === 'function')
      ? ExamApp.Presets.getCompetenciesBySubject(subject)
      : [];
    const validCompSet = new Set(validComps.map(c => c.code));
    const defaultComp = (ExamApp.Presets && typeof ExamApp.Presets.getDefaultCompCode === 'function')
      ? ExamApp.Presets.getDefaultCompCode(subject)
      : 'TD';

    // Tra cứu YCCĐ chuẩn SGK CT2018 theo unitId
    const unitLookup = new Map();
    const chapters = getCurriculumBySubjectGrade(subject, grade) || [];
    chapters.forEach(ch => {
      (ch.units || []).forEach(u => {
        if (u && u.id) unitLookup.set(u.id, u);
      });
    });

    // Gom các câu hỏi đang gắn trên Đề gốc chính thức theo (unitId | type | level)
    const assigned = (profile.assignedQuestions && typeof profile.assignedQuestions === 'object')
      ? profile.assignedQuestions
      : {};
    const bankLookup = new Map((state.questionBank || []).map(item => [item.id, item]));
    const cellCompMap = new Map(); // key: `${unitId}|${type}|${lv}` -> Set/Array of valid comp codes
    const pushComp = (unitId, type, lv, rawComp, prioritize) => {
      if (!unitId || !type || !lv) return;
      const norm = normalizeLegacyCompetencyCode(subject, rawComp);
      if (!norm || (validCompSet.size > 0 && !validCompSet.has(norm))) return;
      const k = `${unitId}|${type}|${lv}`;
      const list = cellCompMap.get(k) || [];
      if (prioritize) list.unshift(norm);
      else list.push(norm);
      cellCompMap.set(k, list);
    };

    const prioQ = o.prioritizeQuestion || null;
    TYPES.forEach(t => {
      const ids = Array.isArray(assigned[t]) ? assigned[t] : [];
      ids.forEach(qid => {
        const q = qid ? bankLookup.get(qid) : null;
        if (!q || !q.unitId) return;
        const isPrio = Boolean(prioQ && prioQ.id && q.id === prioQ.id);
        if (t === 'tf' && Array.isArray(q.tfItems) && q.tfItems.length > 0) {
          const lvs = new Set(q.tfItems.map(it => (it && ['biet', 'hieu', 'vd'].includes(it.level)) ? it.level : 'hieu'));
          lvs.forEach(lv => pushComp(q.unitId, 'tf', lv, q.competency, isPrio));
        } else {
          const lv = ['biet', 'hieu', 'vd'].includes(q.level) ? q.level : 'hieu';
          pushComp(q.unitId, t, lv, q.competency, isPrio);
        }
      });
    });

    profile.matrixRows.forEach(row => {
      if (!row) return;
      row.counts = row.counts || {};
      row.yccd = row.yccd || { biet: '', hieu: '', vd: '' };
      row.compCodes = row.compCodes || {};

      const unitMeta = row.unitId ? unitLookup.get(row.unitId) : null;
      const levelTotals = { biet: 0, hieu: 0, vd: 0 };

      TYPES.forEach(t => {
        const nc = normalizeCellCounts(row.counts[t]);
        LEVELS.forEach(lv => {
          const cnt = nc[lv] || 0;
          levelTotals[lv] += cnt;
          const compKey = `${t}-${lv}`;
          if (cnt > 0) {
            const curRaw = row.compCodes[compKey];
            const curNorm = normalizeLegacyCompetencyCode(subject, curRaw);
            const curValid = Boolean(curNorm && (validCompSet.size === 0 || validCompSet.has(curNorm)));
            const examComps = row.unitId ? (cellCompMap.get(`${row.unitId}|${t}|${lv}`) || []) : [];

            let nextCode = curValid ? curNorm : '';
            if (examComps.length > 0) {
              // Ưu tiên mã năng lực của câu hỏi vừa chỉnh sửa/gắn vào đúng ô Ma trận – Đặc tả
              if (prioQ && prioQ.unitId === row.unitId) {
                nextCode = examComps[0];
              } else if (!nextCode || o.syncCompFromExam !== false) {
                // Chọn mã xuất hiện nhiều nhất (hoặc đầu tiên) từ câu hỏi thực tế trong đề
                const freq = new Map();
                examComps.forEach(c => freq.set(c, (freq.get(c) || 0) + 1));
                let best = examComps[0], bestN = 0;
                freq.forEach((n, c) => { if (n > bestN) { bestN = n; best = c; } });
                nextCode = best;
              }
            } else if (!nextCode) {
              nextCode = defaultComp;
            }

            if (nextCode && row.compCodes[compKey] !== nextCode) {
              row.compCodes[compKey] = nextCode;
              res.updatedComp++;
            }
          } else if (Object.prototype.hasOwnProperty.call(row.compCodes, compKey)) {
            delete row.compCodes[compKey];
            res.cleanedComp++;
          }
        });
      });

      // Tự động nạp YCCĐ chuẩn SGK cho các mức có số câu > 0 nhưng đang trống (không ghi đè YCCĐ thầy/cô đã tự sửa)
      if (unitMeta && unitMeta.yccd) {
        LEVELS.forEach(lv => {
          if (levelTotals[lv] > 0 && !String(row.yccd[lv] || '').trim()) {
            const arr = Array.isArray(unitMeta.yccd[lv]) ? unitMeta.yccd[lv] : [];
            if (arr.length > 0) {
              row.yccd[lv] = arr.map(s => '- ' + s).join('\n');
              res.filledYccd++;
            }
          }
        });
      }
    });

    return res;
  }

  function syncProfilesAfterQuestionChange(q, changeType) {
    if (!q || !q.id) return;
    const qid = q.id;
    const letters = ['A', 'B', 'C', 'D'];
    const syncVariantList = (variants, qObj) => {
      let touched = false;
      if (!Array.isArray(variants)) return false;
      variants.forEach(v => {
        if (!v) return;
        TYPES.forEach(t => {
          const arr = Array.isArray(v[t]) ? v[t] : [];
          arr.forEach((vq) => {
            if (!vq || vq.id !== qid) return;
            touched = true;
            if (changeType === 'delete') return;
            vq.content = qObj.content;
            vq.visualHtml = qObj.visualHtml || '';
            vq.svg = qObj.svg || '';
            vq.imageDataUrl = qObj.imageDataUrl || '';
            vq.answerDisplay = qObj.answerDisplay || '';
            vq.passageGroup = qObj.passageGroup || '';
            vq.passageTitle = qObj.passageTitle || '';
            vq.passageText = qObj.passageText || '';
            vq.audioUrl = qObj.audioUrl || '';
            vq.competency = qObj.competency || vq.competency;
            if (t === 'short') {
              vq.answer = qObj.answer;
              vq.solution = qObj.solution || '';
            } else if (t === 'essay') {
              vq.answer = qObj.answer;
              vq.rubric = clone(qObj.rubric || []);
              vq.solution = qObj.solution || '';
            } else if (t === 'mcq') {
              const newOrigAns = String(qObj.answer || 'A').trim().toUpperCase();
              const newOrigOpts = Array.isArray(qObj.options) ? qObj.options : [];
              const newAnsIdx = Math.max(0, letters.indexOf(newOrigAns));
              if (Array.isArray(vq._optOrder) && vq._optOrder.length === newOrigOpts.length) {
                // Giữ đúng thứ tự hoán vị phương án đã trộn & cập nhật cả 4 phương án + đáp án mới
                vq.options = vq._optOrder.map(origIdx => newOrigOpts[origIdx] || '');
                const mappedIdx = vq._optOrder.indexOf(newAnsIdx);
                const mappedAns = letters[mappedIdx >= 0 ? mappedIdx : 0];
                vq.answer = mappedAns;
                const solBase = qObj.solution || '';
                vq.solution = (ExamApp.Mixer && typeof ExamApp.Mixer.syncMcqSolutionLetter === 'function')
                  ? ExamApp.Mixer.syncMcqSolutionLetter(solBase, newOrigAns, mappedAns)
                  : solBase;
              } else {
                // Biến thể cũ chưa có _optOrder -> đồng bộ nguyên bộ phương án & đáp án để tránh lệch đáp án nhiễu
                vq.options = clone(newOrigOpts);
                vq.answer = newOrigAns;
                vq.solution = qObj.solution || '';
              }
            } else if (t === 'tf') {
              const newTf = Array.isArray(qObj.tfItems) ? qObj.tfItems : [];
              if (Array.isArray(vq._tfOrder) && vq._tfOrder.length === newTf.length) {
                const subLetters = ['a', 'b', 'c', 'd'];
                vq.tfItems = vq._tfOrder.map(origIdx => clone(newTf[origIdx] || { text: '', correct: false, level: 'hieu' }));
                const map = {};
                vq._tfOrder.forEach((origIdx, newIdx) => {
                  if (subLetters[origIdx] && subLetters[newIdx]) map[subLetters[origIdx]] = subLetters[newIdx];
                });
                const solBase = qObj.solution || '';
                vq.solution = (ExamApp.Mixer && typeof ExamApp.Mixer.remapTfSolutionLetters === 'function')
                  ? ExamApp.Mixer.remapTfSolutionLetters(solBase, map)
                  : solBase;
              } else {
                vq.tfItems = clone(newTf);
                vq.solution = qObj.solution || '';
              }
            }
          });
        });
      });
      return touched;
    };

    (state.profiles || []).forEach(p => {
      if (!p) return;
      const inOff = TYPES.some(t => p.assignedQuestions && Array.isArray(p.assignedQuestions[t]) && p.assignedQuestions[t].includes(qid));
      const inBak = TYPES.some(t => p.backupAssignedQuestions && Array.isArray(p.backupAssignedQuestions[t]) && p.backupAssignedQuestions[t].includes(qid));
      const touchedOff = syncVariantList(p.mixedVariants, q);
      const touchedBak = syncVariantList(p.backupMixedVariants, q);
      if (inOff && changeType === 'update') {
        syncSpecWithMatrixAndExam(p, { prioritizeQuestion: q });
      }
      if ((inOff || touchedOff) && Array.isArray(p.mixedVariants) && p.mixedVariants.length > 0) {
        p._variantsStale = true;
        p._variantsStaleReason = changeType === 'delete'
          ? 'Một câu hỏi trong đề chính thức vừa bị xóa — hãy kiểm tra Đề gốc và trộn lại mã đề.'
          : 'Câu hỏi trong Đề chính thức vừa được chỉnh sửa — hệ thống sẽ tự cập nhật lại mã đề trộn khi xuất.';
      }
      if ((inBak || touchedBak) && Array.isArray(p.backupMixedVariants) && p.backupMixedVariants.length > 0) {
        p._backupVariantsStale = true;
        p._backupVariantsStaleReason = changeType === 'delete'
          ? 'Một câu hỏi trong Đề dự phòng vừa bị xóa — hãy kiểm tra và trộn lại mã đề.'
          : 'Câu hỏi trong Đề dự phòng vừa được chỉnh sửa — hệ thống sẽ tự cập nhật lại mã đề trộn khi xuất.';
      }
      if (p._practiceRoomId && (inOff || inBak || (p.meta && p.meta.subject === q.subject && Number(p.meta.grade) === Number(q.grade)))) {
        p._practiceRoomStale = true;
      }
    });
  }

  function upsertQuestion(q, opts) {
    const o = opts || {};
    if (!q.id) q.id = uid('q');
    sanitizeQuestionLatex(q);
    if (!o.skipLocalModified) {
      q._localModified = true;
      q._localUpdatedAt = Date.now();
    }
    clearDeletedQuestion(q);
    const idx = state.questionBank.findIndex(item => item.id === q.id);
    if (idx >= 0) {
      state.questionBank[idx] = q;
      if (!o.skipLocalModified) syncProfilesAfterQuestionChange(q, 'update');
    } else {
      state.questionBank.unshift(q);
    }
    if (!o.skipSave) save();
    if (!o.skipEmit) emitBankChange('upsert');
    return q;
  }

  function deleteQuestion(id, opts) {
    const o = opts || {};
    const target = state.questionBank.find(q => q.id === id);
    if (target && !o.skipTombstone) {
      recordDeletedQuestion(target, { skipSig: Boolean(o.replaceWithId) });
    }
    if (target && !o.skipTrash && !o.replaceWithId) {
      state.settings = state.settings || {};
      const trash = Array.isArray(state.settings.deletedBankTrash) ? state.settings.deletedBankTrash : [];
      const archived = clone(target);
      archived._deletedAt = Date.now();
      const filtered = trash.filter(item => item && item.id !== archived.id);
      filtered.unshift(archived);
      state.settings.deletedBankTrash = filtered.slice(0, 150);
    }
    if (o.replaceWithId && o.replaceWithId !== id) {
      replaceQuestionIdInProfiles(id, o.replaceWithId);
      const keptQ = state.questionBank.find(q => q.id === o.replaceWithId);
      if (keptQ) {
        const s = ensureDeletedTrackers();
        const keptSig = computeQuestionSig(keptQ);
        if (keptSig) s.deletedQuestionSigs = s.deletedQuestionSigs.filter(x => x !== keptSig);
      }
    }
    if (target) syncProfilesAfterQuestionChange(target, 'delete');
    state.questionBank = state.questionBank.filter(q => q.id !== id);
    state.profiles.forEach(p => {
      if (!p) return;
      ['assignedQuestions', 'backupAssignedQuestions'].forEach(prop => {
        if (p[prop]) {
          TYPES.forEach(t => {
            p[prop][t] = (p[prop][t] || []).filter(qid => qid !== id);
          });
        }
      });
    });
    if (!o.skipSave) save();
    if (!o.skipEmit) emitBankChange('delete');
    return target || null;
  }

  function getDeletedBankTrash() {
    return (state.settings && Array.isArray(state.settings.deletedBankTrash))
      ? state.settings.deletedBankTrash.slice()
      : [];
  }

  function restoreFromBankTrash(ids) {
    state.settings = state.settings || {};
    const trash = Array.isArray(state.settings.deletedBankTrash) ? state.settings.deletedBankTrash : [];
    if (trash.length === 0) return [];
    const idSet = Array.isArray(ids) && ids.length > 0 ? new Set(ids) : null;
    const existingSigs = new Set((state.questionBank || []).map(computeQuestionSig));
    const restored = [];
    const remaining = [];
    trash.forEach(item => {
      if (!item) return;
      const shouldRestore = !idSet || idSet.has(item.id);
      if (!shouldRestore) {
        remaining.push(item);
        return;
      }
      const clean = clone(item);
      delete clean._deletedAt;
      delete clean._source;
      clean._localModified = true;
      clean._localUpdatedAt = Date.now();
      if (!clean.id || state.questionBank.some(q => q.id === clean.id)) {
        clean.id = uid('q');
      }
      const sig = computeQuestionSig(clean);
      if (!existingSigs.has(sig)) {
        existingSigs.add(sig);
        state.questionBank.unshift(clean);
        restored.push(clean);
      }
    });
    state.settings.deletedBankTrash = remaining;
    save();
    emitBankChange('restore');
    return restored;
  }

  function clearBankTrash() {
    state.settings = state.settings || {};
    state.settings.deletedBankTrash = [];
    save();
    emitBankChange('trash_clear');
  }

  // Tự động đồng bộ & điều chỉnh Ma trận (Tab 2) và Bảng đặc tả (Tab 3) khớp 100% với Đề gốc sau khi thay câu hỏi
  function syncMatrixAndSpecToExam(profile, examSet) {
    const out = { changed: false, summaryLines: [], addedRows: 0, removedRows: 0, filledYccd: 0, updatedCells: 0 };
    if (!profile || !ExamApp.Mixer || typeof ExamApp.Mixer.resolveOriginalExamData !== 'function') return out;
    const setKey = examSet === 'backup' ? 'backup' : 'official';
    const origData = ExamApp.Mixer.resolveOriginalExamData(profile, state.questionBank || [], setKey);
    const allQs = [...(origData.mcq || []), ...(origData.tf || []), ...(origData.short || []), ...(origData.essay || [])];
    if (allQs.length === 0) return out;

    const beforeSnap = JSON.stringify(profile.matrixRows || []);
    const m = profile.meta || {};
    const subject = m.subject || 'math';
    const grade = Number(m.grade) || 12;
    const chapters = getCurriculumBySubjectGrade(subject, grade) || [];
    const unitLookup = new Map();
    const chapterLookup = new Map();
    const orderMap = new Map();
    let orderIdx = 0;
    chapters.forEach(ch => {
      chapterLookup.set(ch.id, ch);
      (ch.units || []).forEach(u => {
        unitLookup.set(u.id, { chapterId: ch.id, chapterName: ch.name, unitId: u.id, unitName: u.name, yccd: u.yccd || {} });
        orderMap.set(u.id, orderIdx++);
      });
    });

    const validComps = (ExamApp.Presets && ExamApp.Presets.getCompetenciesBySubject)
      ? ExamApp.Presets.getCompetenciesBySubject(subject)
      : [];
    const validCompSet = new Set(validComps.map(c => c.code));
    const defaultComp = (ExamApp.Presets && ExamApp.Presets.getDefaultCompCode)
      ? ExamApp.Presets.getDefaultCompCode(subject)
      : 'TD';
    const pickComp = (qComp, t, lv) => {
      const normComp = normalizeLegacyCompetencyCode(subject, qComp);
      if (normComp && validCompSet.has(normComp)) return normComp;
      if (validComps.length >= 3) {
        if (lv === 'vd') return validComps[2].code;
        if (lv === 'hieu' && t !== 'mcq') return validComps[1].code;
      }
      return defaultComp;
    };

    // Lấy yêu cầu ma trận cũ làm phương án dự phòng nếu câu chưa có unitId
    const oldReqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
      ? ExamApp.Mixer.getMatrixRequirements(profile)
      : { mcq: [], tf: [], short: [], essay: [] };

    const existingRows = Array.isArray(profile.matrixRows) ? profile.matrixRows : [];
    const rowByUnit = new Map();
    const newRows = existingRows.map(r => {
      const copy = clone(r);
      copy.counts = {
        mcq: { biet: 0, hieu: 0, vd: 0 },
        tf: { biet: 0, hieu: 0, vd: 0 },
        short: { biet: 0, hieu: 0, vd: 0 },
        essay: { biet: 0, hieu: 0, vd: 0 }
      };
      copy.yccd = copy.yccd || { biet: '', hieu: '', vd: '' };
      copy.compCodes = copy.compCodes || {};
      if (copy.unitId && !rowByUnit.has(copy.unitId)) rowByUnit.set(copy.unitId, copy);
      return copy;
    });

    const ensureRowForUnit = (unitId, chapterId, fallbackSlot) => {
      let uidKey = unitId || (fallbackSlot && fallbackSlot.unitId) || '';
      let cidKey = chapterId || (fallbackSlot && fallbackSlot.chapterId) || '';
      if (!uidKey && cidKey && chapterLookup.has(cidKey)) {
        const ch = chapterLookup.get(cidKey);
        if (ch.units && ch.units[0]) uidKey = ch.units[0].id;
      }
      if (uidKey && rowByUnit.has(uidKey)) return rowByUnit.get(uidKey);
      if (uidKey && unitLookup.has(uidKey)) {
        const uInfo = unitLookup.get(uidKey);
        const nr = {
          id: uid('row'),
          chapterId: uInfo.chapterId,
          chapterName: uInfo.chapterName,
          unitId: uInfo.unitId,
          unitName: uInfo.unitName,
          counts: {
            mcq: { biet: 0, hieu: 0, vd: 0 },
            tf: { biet: 0, hieu: 0, vd: 0 },
            short: { biet: 0, hieu: 0, vd: 0 },
            essay: { biet: 0, hieu: 0, vd: 0 }
          },
          yccd: {
            biet: String((uInfo.yccd && uInfo.yccd.biet) || '').trim(),
            hieu: String((uInfo.yccd && uInfo.yccd.hieu) || '').trim(),
            vd: String((uInfo.yccd && uInfo.yccd.vd) || '').trim()
          },
          compCodes: {},
          essayPoints: 0
        };
        newRows.push(nr);
        rowByUnit.set(uInfo.unitId, nr);
        out.addedRows++;
        return nr;
      }
      if (newRows.length > 0) return newRows[0];
      const firstU = Array.from(unitLookup.values())[0];
      const fallbackRow = {
        id: uid('row'),
        chapterId: firstU ? firstU.chapterId : (cidKey || 'custom_ch'),
        chapterName: firstU ? firstU.chapterName : 'Chủ đề chung',
        unitId: firstU ? firstU.unitId : (uidKey || 'custom_u'),
        unitName: firstU ? firstU.unitName : 'Nội dung kiểm tra',
        isCustom: !firstU,
        counts: {
          mcq: { biet: 0, hieu: 0, vd: 0 },
          tf: { biet: 0, hieu: 0, vd: 0 },
          short: { biet: 0, hieu: 0, vd: 0 },
          essay: { biet: 0, hieu: 0, vd: 0 }
        },
        yccd: firstU ? { biet: firstU.yccd.biet || '', hieu: firstU.yccd.hieu || '', vd: firstU.yccd.vd || '' } : { biet: '', hieu: '', vd: '' },
        compCodes: {},
        essayPoints: 0
      };
      newRows.push(fallbackRow);
      rowByUnit.set(fallbackRow.unitId, fallbackRow);
      out.addedRows++;
      return fallbackRow;
    };

    const normLv = (lv) => (lv === 'biet' || lv === 'hieu' || lv === 'vd') ? lv : 'hieu';

    ['mcq', 'short', 'essay'].forEach(t => {
      (origData[t] || []).forEach((q, idx) => {
        const slot = (oldReqs[t] || [])[idx] || null;
        const row = ensureRowForUnit(q.unitId, q.chapterId, slot);
        const lv = normLv(q.level || (slot && slot.level));
        row.counts[t][lv] = (row.counts[t][lv] || 0) + 1;
        const cellKey = `${t}-${lv}`;
        if (!row.compCodes[cellKey] || !validCompSet.has(row.compCodes[cellKey])) {
          row.compCodes[cellKey] = pickComp(q.competency, t, lv);
        }
      });
    });

    (origData.tf || []).forEach((q, idx) => {
      const slotGrp = (oldReqs.tf || [])[idx] || null;
      const fallbackSlot = slotGrp && slotGrp.items && slotGrp.items[0] ? slotGrp.items[0] : null;
      const row = ensureRowForUnit(q.unitId, q.chapterId, fallbackSlot);
      const items = Array.isArray(q.tfItems) && q.tfItems.length === 4
        ? q.tfItems
        : [{ level: 'biet' }, { level: 'hieu' }, { level: 'hieu' }, { level: 'vd' }];
      const defLvs = ['biet', 'hieu', 'hieu', 'vd'];
      items.forEach((it, ii) => {
        const lv = normLv((it && it.level) || defLvs[ii]);
        row.counts.tf[lv] = (row.counts.tf[lv] || 0) + 1;
        const cellKey = `tf-${lv}`;
        if (!row.compCodes[cellKey] || !validCompSet.has(row.compCodes[cellKey])) {
          row.compCodes[cellKey] = pickComp((it && it.competency) || q.competency, 'tf', lv);
        }
      });
    });

    // Bỏ những dòng cũ không còn câu hỏi nào sau khi đổi câu
    const nonEmptyRows = newRows.filter(row => {
      let tot = 0;
      TYPES.forEach(t => {
        LEVELS.forEach(lv => { tot += Number((row.counts[t] && row.counts[t][lv]) || 0); });
      });
      return tot > 0;
    });
    out.removedRows = Math.max(0, existingRows.length + out.addedRows - nonEmptyRows.length);

    // Sắp xếp lại theo thứ tự bài học trong khung CT 2018
    nonEmptyRows.sort((a, b) => {
      const oa = orderMap.has(a.unitId) ? orderMap.get(a.unitId) : 9999;
      const ob = orderMap.has(b.unitId) ? orderMap.get(b.unitId) : 9999;
      return oa - ob;
    });

    // Bổ sung YCCĐ chuẩn CT 2018 & chuẩn hóa điểm tự luận cho các dòng mới/thay đổi
    const defEssayPt = Number((m.weights && m.weights.essayDefault) || 1);
    nonEmptyRows.forEach(row => {
      const uInfo = unitLookup.get(row.unitId);
      const rowEssayCnt = (row.counts.essay.biet || 0) + (row.counts.essay.hieu || 0) + (row.counts.essay.vd || 0);
      if (rowEssayCnt === 0) {
        row.essayPoints = 0;
      } else if (!(Number(row.essayPoints) > 0)) {
        row.essayPoints = round2(rowEssayCnt * defEssayPt);
      }
      LEVELS.forEach(lv => {
        const lvTot = TYPES.reduce((s, t) => s + Number((row.counts[t] && row.counts[t][lv]) || 0), 0);
        if (lvTot > 0 && !String(row.yccd[lv] || '').trim() && uInfo && uInfo.yccd && uInfo.yccd[lv]) {
          row.yccd[lv] = String(uInfo.yccd[lv]).trim();
          out.filledYccd++;
        }
      });
    });

    profile.matrixRows = nonEmptyRows;
    const afterSnap = JSON.stringify(profile.matrixRows);
    out.changed = beforeSnap !== afterSnap;
    if (out.changed) {
      if (out.addedRows > 0) out.summaryLines.push(`Bổ sung ${out.addedRows} dòng bài học mới vào Ma trận – Đặc tả.`);
      if (out.removedRows > 0) out.summaryLines.push(`Thu gọn ${out.removedRows} dòng bài học không còn câu hỏi.`);
      if (out.filledYccd > 0) out.summaryLines.push(`Tự động điền ${out.filledYccd} YCCĐ chuẩn CT 2018 cho Bảng đặc tả.`);
      if (out.summaryLines.length === 0) out.summaryLines.push('Đã cân đối lại phân bố ô mức độ & mã năng lực trên Ma trận – Bảng đặc tả.');
      profile.updatedAt = new Date().toISOString();
      save();
    }
    out.stats = computeMatrixStats(profile);
    return out;
  }

  function extractImgFromText(rawText, mediaArr) {
    let text = String(rawText || '');
    let imageDataUrl = '';
    text = text.replace(/<img\b[^>]*>/gi, (tag) => {
      if (!imageDataUrl) {
        const mDict = tag.match(/['"]src['"]\s*:\s*['"](data:image\/[^'"]+)['"]/i);
        const mAttr = tag.match(/\bsrc\s*=\s*["'](data:image\/[^"']+)["']/i);
        if (mDict) imageDataUrl = mDict[1];
        else if (mAttr) imageDataUrl = mAttr[1];
      }
      return '';
    }).replace(/\n{3,}/g, '\n').trim();

    if (!imageDataUrl && Array.isArray(mediaArr) && mediaArr.length > 0) {
      const first = mediaArr[0];
      if (typeof first === 'string' && first.startsWith('data:image/')) {
        imageDataUrl = first;
      } else if (first && typeof first === 'object' && typeof first.src === 'string' && first.src.startsWith('data:image/')) {
        imageDataUrl = first.src;
      }
    }
    return { text, imageDataUrl };
  }

  function extractSolutionBody(explanation) {
    const exp = String(explanation || '').trim();
    if (!exp) return '';
    const idx = exp.search(/(?:^|\n)\s*(?:Lời giải|Hướng dẫn giải)\s*[:\.]?\s*/i);
    if (idx >= 0) {
      return exp.slice(idx).replace(/^\s*(?:Lời giải|Hướng dẫn giải)\s*[:\.]?\s*/i, '').trim();
    }
    return exp;
  }

  function normalizeImportedJsonQuestion(item, defaultCtx) {
    if (!item || typeof item !== 'object') return null;
    const ctx = defaultCtx || {};
    const meta = (item.meta && typeof item.meta === 'object') ? item.meta : {};

    const rawType = String(item.type || '').trim();
    let type = rawType;
    if (rawType === 'single_choice') type = 'mcq';
    else if (rawType === 'true_false') type = 'tf';
    else if (rawType === 'short_answer') type = 'short';
    else if (!['mcq', 'tf', 'short', 'essay'].includes(rawType)) {
      if (Number(item.part) === 1 || Array.isArray(item.options)) type = 'mcq';
      else if (Number(item.part) === 2 || Array.isArray(item.statements)) type = 'tf';
      else if (Number(item.part) === 3 || Array.isArray(item.accepted_answers)) type = 'short';
      else if (Number(item.part) === 4) type = 'essay';
      else return null;
    }

    const rawContent = item.content !== undefined ? item.content : item.question;
    if (!rawContent || !String(rawContent).trim()) return null;
    const { text: cleanContent, imageDataUrl: extractedImg } = extractImgFromText(rawContent, item.media);

    const subject = item.subject || meta.subject || ctx.subject || 'math';
    const grade = Number(item.grade || meta.grade || ctx.grade || 12);
    const level = item.level || meta.level || '';
    const competency = normalizeLegacyCompetencyCode(subject, item.competency || meta.competency || '');
    const chapterId = item.chapterId || meta.chapterId || '';
    const unitId = item.unitId || meta.unitId || '';
    const solution = item.solution !== undefined
      ? String(item.solution || '')
      : extractSolutionBody(item.explanation);

    let options = item.options;
    let answer = item.answer;
    let tfItems = item.tfItems;

    if (type === 'mcq') {
      const optList = Array.isArray(item.options) ? item.options : [];
      if (optList.length > 0 && typeof optList[0] === 'object' && optList[0] !== null) {
        const byId = {};
        optList.forEach((o, i) => {
          const key = String(o.id || String.fromCharCode(65 + i)).trim().toUpperCase();
          byId[key] = o.content !== undefined ? String(o.content) : String(o.text || '');
        });
        options = ['A', 'B', 'C', 'D'].map((ltr, i) => (
          byId[ltr] !== undefined ? byId[ltr] : (optList[i] ? String(optList[i].content || optList[i].text || '') : '')
        ));
      } else {
        options = [0, 1, 2, 3].map(i => (optList[i] !== undefined ? String(optList[i]) : ''));
      }
      answer = String(item.answer || 'A').trim().toUpperCase();
      if (!/^[A-D]$/.test(answer)) answer = 'A';
    } else if (type === 'tf') {
      if (Array.isArray(item.statements)) {
        const ansObj = (item.answer && typeof item.answer === 'object') ? item.answer : {};
        tfItems = ['a', 'b', 'c', 'd'].map((ltr, idx) => {
          const st = item.statements.find(s => String(s && s.id || '').toLowerCase() === ltr) || item.statements[idx] || {};
          const rawVal = ansObj[ltr] !== undefined ? ansObj[ltr] : (ansObj[ltr.toUpperCase()] !== undefined ? ansObj[ltr.toUpperCase()] : (idx < 2));
          return {
            text: st.content !== undefined ? String(st.content) : String(st.text || `Ý ${ltr})`),
            correct: rawVal === true || /^(?:true|đúng|đ|d|1)$/i.test(String(rawVal)),
            level: st.level || ['biet', 'hieu', 'hieu', 'vd'][idx]
          };
        });
      } else if (Array.isArray(item.tfItems)) {
        tfItems = item.tfItems;
      } else {
        tfItems = [];
      }
      answer = undefined;
    } else if (type === 'short') {
      const accepted = Array.isArray(item.accepted_answers) && item.accepted_answers.length > 0 ? item.accepted_answers[0] : '';
      answer = String(item.answer !== undefined && item.answer !== null ? item.answer : accepted).trim();
    }

    return {
      id: item.id || null,
      subject,
      grade,
      chapterId,
      unitId,
      type,
      level,
      competency,
      content: cleanContent,
      options: type === 'mcq' ? options : undefined,
      answer,
      tfItems: type === 'tf' ? tfItems : undefined,
      rubric: item.rubric,
      solution,
      svg: item.svg || '',
      imageDataUrl: item.imageDataUrl || extractedImg || '',
      _needsClassify: !unitId || !level
    };
  }

  function importBankItemsDetailed(rawData, defaultCtx) {
    const items = Array.isArray(rawData)
      ? rawData
      : (rawData && Array.isArray(rawData.questions) ? rawData.questions : null);
    if (!Array.isArray(items)) return { added: 0, skipped: 0, addedItems: [] };

    const normalized = items.map(it => sanitizeQuestionLatex(normalizeImportedJsonQuestion(it, defaultCtx))).filter(Boolean);
    if (normalized.length === 0) return { added: 0, skipped: 0, addedItems: [] };

    // Tự động phân loại bài học & mức độ đối với các câu nhập từ mẫu Questions.json (chưa có unitId/level)
    const needClassify = normalized.filter(q => q._needsClassify);
    if (needClassify.length > 0 && ExamApp.ExamImporter && ExamApp.ExamImporter.classifyQuestionsOffline) {
      const ctx = defaultCtx || {};
      const byGroup = new Map();
      needClassify.forEach(q => {
        const key = `${q.subject}|${q.grade}`;
        if (!byGroup.has(key)) byGroup.set(key, []);
        byGroup.get(key).push(q);
      });
      byGroup.forEach((groupItems, key) => {
        const [subj, grStr] = key.split('|');
        const fakeProf = {
          meta: {
            subject: subj,
            grade: Number(grStr) || 12,
            semester: ctx.semester || 'all'
          }
        };
        const res = ExamApp.ExamImporter.classifyQuestionsOffline(groupItems, fakeProf);
        groupItems.forEach((orig, idx) => {
          const cls = res[idx];
          if (!cls) return;
          if (!orig.chapterId) orig.chapterId = cls.chapterId || '';
          if (!orig.unitId) orig.unitId = cls.unitId || '';
          if (!orig.level) orig.level = cls.level || 'hieu';
          if (!orig.competency) orig.competency = cls.competency || ExamApp.Presets.getDefaultCompCode(subj);
          if (orig.type === 'tf' && Array.isArray(cls.tfItems)) orig.tfItems = cls.tfItems;
        });
      });
    }

    const usedIds = new Set(state.questionBank.map(q => q.id));
    const existingSig = new Set(state.questionBank.map(q => computeQuestionSig(q)));

    let added = 0;
    let skipped = 0;
    const addedItems = [];
    const ctxObj = defaultCtx || {};
    normalized.forEach(item => {
      delete item._needsClassify;
      const sig = computeQuestionSig(item);
      if (existingSig.has(sig)) {
        skipped++;
        return;
      }
      existingSig.add(sig);

      let newId = item.id;
      if (!newId || usedIds.has(newId)) {
        newId = uid('q');
      }
      usedIds.add(newId);
      const record = Object.assign({}, item, {
        id: newId,
        _source: item._source || ctxObj.source || 'local',
        sourceFile: item.sourceFile || ctxObj.sourceFile || ''
      });
      state.questionBank.push(record);
      addedItems.push(record);
      added++;
    });

    if (added > 0) {
      save();
      emitBankChange('import');
    }
    return { added, skipped, addedItems };
  }

  function importBankJson(rawData, defaultCtx) {
    return importBankItemsDetailed(rawData, defaultCtx).added;
  }

  function exportBankJson(questions) {
    const list = Array.isArray(questions) ? questions : (state.questionBank || []);
    const cleanOpt = (s) => (ExamApp.DocxExport && ExamApp.DocxExport.stripOptionPrefix)
      ? ExamApp.DocxExport.stripOptionPrefix(s)
      : String(s || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
    const cleanTf = (s) => (ExamApp.DocxExport && ExamApp.DocxExport.stripTfPrefix)
      ? ExamApp.DocxExport.stripTfPrefix(s)
      : String(s || '').replace(/^\s*[a-d][\.\)\:]\s+/i, '').trim();

    const typeToPart = { mcq: 1, tf: 2, short: 3, essay: 4 };
    const typeToExternal = {
      mcq: 'single_choice',
      tf: 'true_false',
      short: 'short_answer',
      essay: 'essay'
    };

    const out = list.map((q, idx) => {
      const part = typeToPart[q.type] || 1;
      const extType = typeToExternal[q.type] || 'single_choice';
      let questionStr = String(q.content || '').trim();
      if (q.imageDataUrl && String(q.imageDataUrl).startsWith('data:image/')) {
        questionStr += `\n<img src="{'name': 'img_${idx + 1}.png', 'src': '${q.imageDataUrl}'}" />`;
      }

      const obj = {
        id: q.id || `q${idx + 1}`,
        part,
        type: extType,
        question: questionStr,
        media: []
      };

      const sol = String(q.solution || '').trim();
      if (q.type === 'mcq') {
        const letters = ['A', 'B', 'C', 'D'];
        const ansLtr = String(q.answer || 'A').trim().toUpperCase();
        const opts = (q.options || ['', '', '', '']).slice(0, 4);
        while (opts.length < 4) opts.push('');
        obj.options = letters.map((id, i) => ({ id, content: cleanOpt(opts[i]) }));
        obj.answer = ansLtr;
        const optLine = obj.options.map(o => `${o.id}. ${o.id === ansLtr ? '*' : ''}${o.content}`).join(' ');
        obj.explanation = `${String(q.content || '').trim()}\n\n${optLine}\n\nLời giải:\nChọn ${ansLtr}${sol ? '\n' + sol : ''}`;
      } else if (q.type === 'tf') {
        const letters = ['a', 'b', 'c', 'd'];
        const items = (q.tfItems || []).slice(0, 4);
        obj.statements = letters.map((id, i) => ({
          id,
          content: cleanTf(items[i] ? items[i].text : '')
        }));
        const ansMap = {};
        letters.forEach((id, i) => {
          ansMap[id] = Boolean(items[i] && items[i].correct);
        });
        obj.answer = ansMap;
        const stLines = obj.statements.map(s => `${s.id})${ansMap[s.id] ? ' *' : ''} ${s.content}`).join('\n');
        const summaryLine = letters.map(id => `${id}-${ansMap[id] ? 'đúng' : 'sai'}`).join(', ') + '.';
        obj.explanation = `${String(q.content || '').trim()}\n\n${stLines}\n\nLời giải:\n${summaryLine}${sol ? '\n' + sol : ''}`;
      } else if (q.type === 'short') {
        const ansStr = String(q.answer || '').trim();
        obj.answer = ansStr;
        obj.accepted_answers = ansStr ? [ansStr] : [];
        obj.explanation = `${String(q.content || '').trim()}\n\nLời giải:\n${sol ? sol + '\n' : ''}${ansStr ? `Đáp án: ${ansStr}` : ''}`.trim();
      } else {
        obj.answer = '';
        if (Array.isArray(q.rubric)) obj.rubric = q.rubric;
        obj.explanation = sol || (Array.isArray(q.rubric) ? q.rubric.map(r => `${r.step} (${r.point}đ)`).join('\n') : '');
      }

      obj.meta = {
        subject: q.subject || 'math',
        grade: Number(q.grade) || 12,
        chapterId: q.chapterId || '',
        unitId: q.unitId || '',
        level: q.level || 'hieu',
        competency: q.competency || ''
      };
      return obj;
    });

    return JSON.stringify(out, null, 2);
  }

  function exportAllBackup() {
    const safeCopy = clone(state);
    if (safeCopy && safeCopy.settings) {
      safeCopy.settings.unifiedApiKey = '';
      safeCopy.settings.geminiApiKey = '';
      safeCopy.settings.openaiApiKey = '';
      safeCopy.settings.claudeApiKey = '';
    }
    return JSON.stringify(safeCopy, null, 2);
  }

  function importAllBackup(jsonObj) {
    if (!jsonObj || !Array.isArray(jsonObj.profiles)) {
      throw new Error('Tệp JSON sao lưu không đúng định dạng ứng dụng.');
    }
    const prevSettings = clone(state.settings || {});
    state.profiles = jsonObj.profiles;
    state.questionBank = Array.isArray(jsonObj.questionBank) ? jsonObj.questionBank : [];
    state.activeProfileId = jsonObj.activeProfileId || (state.profiles[0] && state.profiles[0].id) || null;
    if (jsonObj.settings) {
      const merged = Object.assign({}, state.settings, jsonObj.settings);
      const importedHasKey = Boolean(
        jsonObj.settings.unifiedApiKey ||
        jsonObj.settings.geminiApiKey ||
        jsonObj.settings.openaiApiKey ||
        jsonObj.settings.claudeApiKey
      );
      if (!importedHasKey) {
        merged.unifiedApiKey = prevSettings.unifiedApiKey || '';
        merged.geminiApiKey = prevSettings.geminiApiKey || '';
        merged.openaiApiKey = prevSettings.openaiApiKey || '';
        merged.claudeApiKey = prevSettings.claudeApiKey || '';
        merged.aiProvider = prevSettings.aiProvider || merged.aiProvider;
        merged.geminiModel = prevSettings.geminiModel || merged.geminiModel;
        merged.customAiModel = prevSettings.customAiModel || '';
        merged.manualModelOverride = Boolean(prevSettings.manualModelOverride);
      }
      state.settings = merged;
    }
    save();
  }

  function stampExamUsage(profile, examSet) {
    if (!profile) return { stamped: 0, label: '' };
    const setKey = examSet === 'backup' ? 'backup' : 'official';
    const assigned = setKey === 'backup'
      ? (profile.backupAssignedQuestions || profile.backupAssigned || {})
      : (profile.assignedQuestions || profile.assigned || {});
    const ids = new Set();
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      const arr = assigned[t];
      if (Array.isArray(arr)) arr.forEach(id => { if (id) ids.add(id); });
    });
    if (ids.size === 0) return { stamped: 0, label: '' };

    const m = profile.meta || {};
    const semMap = { gk1: 'GK1', hk1: 'HK1', gk2: 'GK2', hk2: 'HK2', all: 'Cả năm' };
    const semLbl = semMap[m.semester] || String(m.examType || 'Kiểm tra');
    const yr = String(m.schoolYear || '').trim();
    const label = `${semLbl}${yr ? ' ' + yr : ''}${setKey === 'backup' ? ' (Dự phòng)' : ''}`.slice(0, 120);
    const nowMs = Date.now();
    const modifiedQs = [];

    (state.questionBank || []).forEach(q => {
      if (!q || !ids.has(q.id)) return;
      if (!Array.isArray(q.usageHistory)) q.usageHistory = [];
      // Không cộng dồn trùng cùng 1 đợt trong vòng 5 phút
      const dupRecent = q.usageHistory.some(h => h && h.label === label && Math.abs(nowMs - Number(h.usedAt || 0)) < 300000);
      if (!dupRecent) {
        q.usageHistory.unshift({
          label,
          examType: String(m.examType || '').slice(0, 80),
          schoolYear: yr.slice(0, 30),
          semester: String(m.semester || ''),
          usedAt: nowMs
        });
        if (q.usageHistory.length > 15) q.usageHistory = q.usageHistory.slice(0, 15);
        q.usedCount = Math.min(500, (Number(q.usedCount) || 0) + 1);
      }
      q.lastUsedLabel = label;
      q.lastUsedAt = nowMs;
      if (q._localModified !== true) {
        q._usageOnlyModified = true;
      }
      q._localModified = true;
      q._localUpdatedAt = nowMs;
      modifiedQs.push(q);
    });

    save();
    emitBankChange('usage');
    if (modifiedQs.length > 0 && ExamApp.CloudBank && typeof ExamApp.CloudBank.syncModifiedQuestions === 'function') {
      ExamApp.CloudBank.syncModifiedQuestions(modifiedQs, []).catch(() => {});
    }
    return { stamped: modifiedQs.length, label };
  }

  function setQuestionsApprovalLocal(ids, nextStatus) {
    const idSet = new Set(Array.isArray(ids) ? ids : []);
    const st = nextStatus === 'draft' ? 'draft' : 'approved';
    const modifiedQs = [];
    (state.questionBank || []).forEach(q => {
      if (!q || !idSet.has(q.id)) return;
      q.approvalStatus = st;
      markQuestionModified(q);
      modifiedQs.push(q);
    });
    if (modifiedQs.length > 0) {
      save();
      emitBankChange('approval');
    }
    return modifiedQs;
  }

  function upsertCloudProfileLocally(cloudDoc) {
    if (!cloudDoc || !cloudDoc.payloadJson) {
      throw new Error('Dữ liệu hồ sơ Đám mây không hợp lệ.');
    }
    const parsed = JSON.parse(cloudDoc.payloadJson);
    if (!parsed || !parsed.meta) {
      throw new Error('Nội dung JSON hồ sơ đề bị thiếu thông tin.');
    }
    parsed.id = cloudDoc.id || parsed.id || uid('prof');
    parsed._cloudMeta = {
      cloudId: cloudDoc.id,
      ownerId: cloudDoc.ownerId || '',
      authorName: cloudDoc.authorName || '',
      reviewStatus: cloudDoc.reviewStatus || 'draft',
      reviewNote: cloudDoc.reviewNote || '',
      reviewedBy: cloudDoc.reviewedBy || '',
      reviewedAt: cloudDoc.reviewedAt || null,
      updatedAt: cloudDoc.updatedAt || null
    };
    const idx = state.profiles.findIndex(p => p && p.id === parsed.id);
    if (idx >= 0) {
      state.profiles[idx] = parsed;
    } else {
      state.profiles.unshift(parsed);
    }
    state.activeProfileId = parsed.id;
    save();
    return parsed;
  }

  function computeBankCoverage(subject, grade, semester) {
    const subj = (subject && ExamApp.Presets.isValidSubject(subject)) ? subject : 'math';
    const gr = Number(grade) || 12;
    const sem = semester || 'all';
    const chapters = getCurriculumBySubjectGrade(subj, gr) || [];
    const bank = (state.questionBank || []).filter(q => q && q.subject === subj && Number(q.grade) === gr);

    const byUnit = new Map();
    bank.forEach(q => {
      const uidKey = q.unitId || '__unassigned__';
      if (!byUnit.has(uidKey)) {
        byUnit.set(uidKey, { total: 0, approved: 0, draft: 0, biet: 0, hieu: 0, vd: 0, mcq: 0, tf: 0, short: 0, essay: 0 });
      }
      const b = byUnit.get(uidKey);
      b.total++;
      if ((q.approvalStatus || 'approved') === 'approved') b.approved++;
      else b.draft++;
      if (q.level === 'biet') b.biet++;
      else if (q.level === 'vd') b.vd++;
      else b.hieu++;
      if (b[q.type] !== undefined) b[q.type]++;
    });

    const rows = [];
    let totalUnits = 0;
    let emptyUnits = 0;
    let lowUnits = 0;
    let readyUnits = 0;

    chapters.forEach(ch => {
      const chSem = ch.semester || 'hk1';
      if (sem !== 'all' && chSem !== sem && !(sem === 'gk1' && chSem === 'hk1') && !(sem === 'gk2' && chSem === 'hk2')) {
        return;
      }
      (ch.units || []).forEach(u => {
        totalUnits++;
        const c = byUnit.get(u.id) || { total: 0, approved: 0, draft: 0, biet: 0, hieu: 0, vd: 0, mcq: 0, tf: 0, short: 0, essay: 0 };
        if (c.total === 0) emptyUnits++;
        else if (c.total < 4) lowUnits++;
        else readyUnits++;
        rows.push({
          chapterId: ch.id,
          chapterName: ch.name,
          semester: chSem,
          unitId: u.id,
          unitName: u.name,
          counts: c
        });
      });
    });

    const unassigned = byUnit.get('__unassigned__') || { total: 0, approved: 0, draft: 0, biet: 0, hieu: 0, vd: 0, mcq: 0, tf: 0, short: 0, essay: 0 };
    return {
      subject: subj,
      grade: gr,
      semester: sem,
      totalQuestions: bank.length,
      totalUnits,
      emptyUnits,
      lowUnits,
      readyUnits,
      unassignedCount: unassigned.total,
      rows
    };
  }

  // ===== Hệ thống Hoàn tác (Undo / Redo) theo phiên cho Hồ sơ Ma trận & Đề gốc =====
  const profileUndoStacks = new Map();
  const profileRedoStacks = new Map();
  const MAX_UNDO_STEPS = 15;

  function captureProfileState(p) {
    if (!p) return null;
    return clone({
      meta: p.meta,
      matrixRows: p.matrixRows,
      assignedQuestions: p.assignedQuestions,
      backupAssignedQuestions: p.backupAssignedQuestions,
      variants: p.variants,
      backupVariants: p.backupVariants
    });
  }

  function restoreProfileState(p, snap) {
    if (!p || !snap) return;
    p.meta = clone(snap.meta);
    p.matrixRows = clone(snap.matrixRows || []);
    p.assignedQuestions = clone(snap.assignedQuestions || { mcq: [], tf: [], short: [], essay: [] });
    if (snap.backupAssignedQuestions !== undefined) {
      p.backupAssignedQuestions = clone(snap.backupAssignedQuestions);
    }
    p.variants = clone(snap.variants || []);
    if (snap.backupVariants !== undefined) {
      p.backupVariants = clone(snap.backupVariants);
    }
  }

  function resolveProfileRef(profileOrId) {
    if (!profileOrId) return getActiveProfile();
    if (typeof profileOrId === 'string') {
      return (state.profiles || []).find(x => x && x.id === profileOrId) || null;
    }
    return profileOrId;
  }

  function pushProfileSnapshot(profileOrId, label) {
    const p = resolveProfileRef(profileOrId);
    if (!p || !p.id) return false;
    const snap = captureProfileState(p);
    if (!snap) return false;
    const uStack = profileUndoStacks.get(p.id) || [];
    const serialized = JSON.stringify(snap);
    if (uStack.length > 0 && uStack[uStack.length - 1]._sig === serialized) {
      return false;
    }
    uStack.push({ label: String(label || 'Thay đổi gần nhất'), snap, _sig: serialized, at: Date.now() });
    if (uStack.length > MAX_UNDO_STEPS) uStack.shift();
    profileUndoStacks.set(p.id, uStack);
    profileRedoStacks.set(p.id, []);
    return true;
  }

  function getUndoState(profileOrId) {
    const p = resolveProfileRef(profileOrId);
    if (!p || !p.id) return { canUndo: false, canRedo: false, undoCount: 0, redoCount: 0, lastLabel: '' };
    const uStack = profileUndoStacks.get(p.id) || [];
    const rStack = profileRedoStacks.get(p.id) || [];
    return {
      canUndo: uStack.length > 0,
      canRedo: rStack.length > 0,
      undoCount: uStack.length,
      redoCount: rStack.length,
      lastLabel: uStack.length > 0 ? uStack[uStack.length - 1].label : ''
    };
  }

  function undoProfileChange(profileOrId) {
    const p = resolveProfileRef(profileOrId);
    if (!p || !p.id) return null;
    const uStack = profileUndoStacks.get(p.id) || [];
    if (uStack.length === 0) return null;
    const currentSnap = captureProfileState(p);
    const entry = uStack.pop();
    const rStack = profileRedoStacks.get(p.id) || [];
    rStack.push({ label: entry.label, snap: currentSnap, _sig: JSON.stringify(currentSnap), at: Date.now() });
    if (rStack.length > MAX_UNDO_STEPS) rStack.shift();
    profileRedoStacks.set(p.id, rStack);
    restoreProfileState(p, entry.snap);
    save();
    return { ok: true, label: entry.label };
  }

  function redoProfileChange(profileOrId) {
    const p = resolveProfileRef(profileOrId);
    if (!p || !p.id) return null;
    const rStack = profileRedoStacks.get(p.id) || [];
    if (rStack.length === 0) return null;
    const currentSnap = captureProfileState(p);
    const entry = rStack.pop();
    const uStack = profileUndoStacks.get(p.id) || [];
    uStack.push({ label: entry.label, snap: currentSnap, _sig: JSON.stringify(currentSnap), at: Date.now() });
    if (uStack.length > MAX_UNDO_STEPS) uStack.shift();
    profileUndoStacks.set(p.id, uStack);
    restoreProfileState(p, entry.snap);
    save();
    return { ok: true, label: entry.label };
  }

  function getAlignedEssayRubricsForExport(profile, essayList) {
    const list = Array.isArray(essayList) ? essayList : [];
    const m = (profile && profile.meta) || {};
    const defPt = Number((m.weights && m.weights.essayDefault) || 1.0);
    const stats = computeMatrixStats(profile);
    const targetEssayTotal = round2(Number(stats && stats.typePoints && stats.typePoints.essay) || 0);

    const rawItems = list.map(q => {
      const rubric = (q && Array.isArray(q.rubric) && q.rubric.length > 0)
        ? q.rubric.map(r => ({ step: String((r && r.step) || ''), point: Number((r && r.point) || 0) }))
        : [{ step: (q && q.solution) || 'Học sinh trình bày đúng, đủ bước theo đáp án của giáo viên.', point: defPt }];
      const total = round2(rubric.reduce((s, r) => s + (Number(r.point) || 0), 0) || defPt);
      return { rubric, total };
    });

    const rawTotalSum = round2(rawItems.reduce((s, x) => s + x.total, 0));
    const isMismatch = list.length > 0 && targetEssayTotal > 0 && Math.abs(rawTotalSum - targetEssayTotal) > 0.05;
    if (!isMismatch) {
      return { items: rawItems, rawTotalSum, targetEssayTotal, isMismatch: false };
    }

    const slotReqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
      ? (ExamApp.Mixer.getMatrixRequirements(profile).essay || [])
      : [];
    const rows = (profile && profile.matrixRows) || [];
    const fallbackUnitPt = round2(targetEssayTotal / list.length);
    const targetPerQ = list.map((q, idx) => {
      const sr = slotReqs[idx];
      if (sr) {
        const rowObj = rows.find(r => r.id === sr.rowId);
        if (rowObj && Number(rowObj.essayPoints) > 0) {
          const rStats = stats.rowStats[rows.indexOf(rowObj)];
          const rCnt = rStats ? (rStats.essayCount || 1) : 1;
          return round2(Number(rowObj.essayPoints) / rCnt);
        }
      }
      return fallbackUnitPt;
    });
    const sumPerQ = round2(targetPerQ.reduce((s, x) => s + x, 0));
    if (Math.abs(sumPerQ - targetEssayTotal) > 0.01 && targetPerQ.length > 0) {
      targetPerQ[targetPerQ.length - 1] = round2(Math.max(0.25, targetPerQ[targetPerQ.length - 1] + (targetEssayTotal - sumPerQ)));
    }

    const alignedItems = rawItems.map((it, idx) => {
      const tPt = targetPerQ[idx];
      const totalQuarters = Math.max(1, Math.round(tPt * 4));
      let steps = it.rubric.filter(r => String(r.step || '').trim());
      if (steps.length === 0) steps = [{ step: 'Trình bày lập luận và tính toán chính xác theo yêu cầu bài toán.', point: tPt }];
      if (steps.length > totalQuarters) {
        const head = steps.slice(0, totalQuarters - 1);
        const tailText = steps.slice(totalQuarters - 1).map(x => String(x.step || '').trim()).join(' ');
        steps = [...head, { step: tailText, point: 0.25 }];
      }
      const k = steps.length;
      const baseQ = Math.floor(totalQuarters / k);
      let rem = totalQuarters - baseQ * k;
      const scaled = steps.map(st => {
        const addQ = rem > 0 ? 1 : 0;
        if (rem > 0) rem--;
        return { step: st.step, point: round2((baseQ + addQ) * 0.25) };
      });
      return { rubric: scaled, total: round2(scaled.reduce((s, r) => s + r.point, 0)) };
    });

    return { items: alignedItems, rawTotalSum, targetEssayTotal, isMismatch: true };
  }

  ExamApp.Store = {
    TYPES,
    LEVELS,
    LEVELS_4,
    normalizeCellCounts,
    uid,
    clone,
    round2,
    formatVnNum,
    init,
    hydrateFromIndexedDB,
    writeStateToIdbNow,
    getStorageDiagnostics,
    resetToSampleData,
    save,
    saveDeferred,
    getState,
    getVisibleProfiles,
    getActiveProfile,
    setActiveProfile,
    populateDefaultMatrixRows,
    createNewProfile,
    enforceAllowedScope,
    enforceAllowedSubjects,
    duplicateActiveProfile,
    deleteProfile,
    getMetaTargets,
    getCurriculumBySubjectGrade,
    getCurriculumForProfile,
    pruneInvalidMatrixRows,
    getActiveTypes,
    computeMatrixStats,
    computeRatioGuidance,
    autoDistributeMatrix,
    ensureChapterLevelDiversity,
    autoRepairSetupAndMatrix,
    repairOriginalExamOffline,
    applyAiMatrixSuggestion,
    auditProfile,
    getAlignedEssayRubricsForExport,
    getQuestionById,
    markQuestionModified,
    upsertQuestion,
    deleteQuestion,
    getDeletedBankTrash,
    restoreFromBankTrash,
    clearBankTrash,
    clearPendingCloudDelete,
    replaceQuestionIdInProfiles,
    computeQuestionSig,
    normalizeTextForDup,
    computeQuestionSimilarity,
    findDuplicateClustersInBank,
    syncMatrixAndSpecToExam,
    syncSpecWithMatrixAndExam,
    stampExamUsage,
    setQuestionsApprovalLocal,
    upsertCloudProfileLocally,
    computeBankCoverage,
    onBankChange,
    emitBankChange,
    loadStaticSeedBank,
    syncCloudQuestions,
    importBankItemsDetailed,
    importBankJson,
    exportBankJson,
    exportAllBackup,
    importAllBackup,
    pushProfileSnapshot,
    undoProfileChange,
    redoProfileChange,
    getUndoState
  };
})();
