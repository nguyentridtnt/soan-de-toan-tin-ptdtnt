window.ExamApp = window.ExamApp || {};

(function () {
  const ADMIN_EMAIL = 'nguyentridtnt01@gmail.com';
  const FALLBACK_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBXgbZIBZngG9YSN9NdfHMpQrGYnY9aM4A',
    appId: '1:943512592847:web:f6eceee2835cb10bdf72ba',
    authDomain: 'inlaid-topic-ncbh2.firebaseapp.com',
    messagingSenderId: '943512592847',
    projectId: 'inlaid-topic-ncbh2',
    projectNumber: '943512592847',
    storageBucket: 'inlaid-topic-ncbh2.firebasestorage.app',
    version: '2',
    firestoreDatabaseId: 'soan-de-bank-db'
  };

  const VALID_SUBJECTS = new Set([
    'math', 'it', 'lit', 'eng', 'khtn', 'phy', 'chem', 'bio',
    'lsdl', 'hist', 'geo', 'gdcd', 'ktpl', 'tech'
  ]);
  const VALID_TYPES = new Set(['mcq', 'tf', 'short', 'essay']);
  const VALID_LEVELS = new Set(['biet', 'hieu', 'vd']);
  const VALID_FILE_TYPES = new Set(['pdf', 'docx', 'tex', 'txt', 'json', 'manual', 'sync']);

  const OperationType = {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
  };

  const AUTH_HINT_KEY = 'examapp_auth_hint_v1';
  function readAuthHint() {
    try { return localStorage.getItem(AUTH_HINT_KEY) === '1'; } catch (e) { return false; }
  }
  function writeAuthHint(signedInFlag) {
    try {
      if (signedInFlag) localStorage.setItem(AUTH_HINT_KEY, '1');
      else localStorage.removeItem(AUTH_HINT_KEY);
    } catch (e) {}
  }

  let sdk = null; // { app, db, auth, authMod, fsMod }
  let authSdk = null; // { app, auth, authMod, cfg } — sẵn sàng nhanh hơn để mở popup Gmail tức thì không cần chờ firebase-firestore.js
  let initPromise = null;
  let authInitPromise = null;
  let currentUser = null;
  let status = 'idle'; // idle | offline_file | loading | ready | signed_in | error
  // Người dùng mới / chưa từng đăng nhập hiện nút Đăng nhập Gmail ngay tức thì (0ms chờ) thay vì đứng ở màn hình "Đang kiểm tra..."
  let accessStatus = (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:'))
    ? (readAuthHint() ? 'checking' : 'signed_out')
    : 'offline_file';
  let myAccessRecord = null;
  let allUserAccessList = [];
  let lastError = '';
  let unsubQuestions = null;
  let unsubBatches = null;
  let unsubExamProfiles = null;
  let unsubMyAccess = null;
  let unsubAdminUsers = null;
  let activeAccessUid = '';
  let secondaryListenersTimer = null;
  let inviteCheckCache = { email: '', promise: null, result: null };
  let cloudDocsById = new Map();
  let olderCloudDocsById = new Map();
  let cloudSigSet = new Set();
  let recentBatches = [];
  let cloudProfilesList = [];
  let listeners = [];
  let didFlushPendingThisSession = false;
  let didFetchOlderPagesThisSession = false;
  let listenerGeneration = 0;

  function emit() {
    const snap = getStatus();
    listeners.slice().forEach(fn => {
      try { fn(snap); } catch (e) { console.warn('CloudBank listener error:', e); }
    });
  }

  function onStateChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.push(fn);
    return () => {
      listeners = listeners.filter(x => x !== fn);
    };
  }

  function isHttpProtocol() {
    return location.protocol === 'http:' || location.protocol === 'https:';
  }

  function isSafeHttpUrl(url) {
    const s = String(url || '').trim();
    return Boolean(s && s.length <= 2048 && /^https?:\/\//i.test(s));
  }

  function isAdmin(user) {
    const u = user || currentUser;
    return Boolean(u && u.emailVerified === true && String(u.email || '').toLowerCase() === ADMIN_EMAIL);
  }

  function normalizeSubjectList(raw, allowWildcard) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (const item of raw) {
      const s = String(item || '').trim();
      if (allowWildcard && s === '*') return ['*'];
      if (VALID_SUBJECTS.has(s) && !seen.has(s)) {
        seen.add(s);
        out.push(s);
      }
    }
    return out;
  }

  // null = không giới hạn (Admin, offline file://, hoặc được cấp ['*'])
  // []   = chưa được phân công môn nào
  // ['math', ...] = danh sách mã môn được phép sử dụng
  function getAllowedSubjects() {
    if (!isHttpProtocol()) return null;
    if (!currentUser) return [];
    if (isAdmin(currentUser)) return null;
    if (!myAccessRecord || myAccessRecord.status !== 'approved') return [];
    const list = normalizeSubjectList(myAccessRecord.allowedSubjects, true);
    if (list.includes('*')) return null;
    return list;
  }

  function getRequestedSubjects() {
    if (!myAccessRecord) return [];
    return normalizeSubjectList(myAccessRecord.requestedSubjects, false);
  }

  function isSubjectAllowed(subjectId) {
    const allowed = getAllowedSubjects();
    if (allowed === null) return true;
    return allowed.includes(String(subjectId || ''));
  }

  function getFirstAllowedSubject() {
    const allowed = getAllowedSubjects();
    if (allowed === null) return 'math';
    return allowed[0] || 'math';
  }

  function getAllowedSubjectsLabel(customList) {
    const allowed = customList !== undefined
      ? (customList === null ? null : normalizeSubjectList(customList, true))
      : getAllowedSubjects();
    if (allowed === null || (Array.isArray(allowed) && allowed.includes('*'))) {
      return isAdmin(currentUser) && customList === undefined ? 'Tất cả 14 môn (Quản trị viên)' : 'Tất cả 14 môn';
    }
    if (!Array.isArray(allowed) || allowed.length === 0) return 'Chưa phân công môn';
    return allowed.map(code => (ExamApp.Presets && ExamApp.Presets.getSubjectName) ? ExamApp.Presets.getSubjectName(code) : code).join(', ');
  }

  function normalizeLevelList(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const item of raw) {
      const s = String(item || '').trim().toUpperCase();
      if ((s === 'THCS' || s === 'THPT') && !out.includes(s)) out.push(s);
    }
    return out;
  }

  // null = không giới hạn (Admin hoặc offline file://)
  // []   = chưa chọn cấp học
  // ['THCS'] | ['THPT'] | ['THCS', 'THPT']
  function getAllowedLevels() {
    if (!isHttpProtocol()) return null;
    if (!currentUser) return [];
    if (isAdmin(currentUser)) return null;
    if (!myAccessRecord || myAccessRecord.status !== 'approved') return [];
    return normalizeLevelList(myAccessRecord.allowedLevels);
  }

  function isGradeAllowed(grade) {
    const levels = getAllowedLevels();
    if (levels === null) return true;
    const g = Number(grade);
    if (g >= 6 && g <= 9) return levels.includes('THCS');
    if (g >= 10 && g <= 12) return levels.includes('THPT');
    return false;
  }

  function getAllowedLevelsLabel(customList) {
    const levels = customList !== undefined
      ? (customList === null ? null : normalizeLevelList(customList))
      : getAllowedLevels();
    if (levels === null) {
      return isAdmin(currentUser) && customList === undefined ? 'THCS & THPT (Quản trị viên)' : 'THCS & THPT (Lớp 6–12)';
    }
    if (!Array.isArray(levels) || levels.length === 0) return 'Chưa chọn khối dạy';
    if (levels.includes('THCS') && levels.includes('THPT')) return 'THCS & THPT (Lớp 6–12)';
    return levels.includes('THCS') ? 'THCS (Lớp 6–9)' : 'THPT (Lớp 10–12)';
  }

  function hasCompatibleSubjectGrade(subjects, levels) {
    const sList = normalizeSubjectList(subjects, true);
    const lList = normalizeLevelList(levels);
    if (sList.length === 0 || lList.length === 0) return false;
    if (sList.includes('*')) return true;
    return sList.some(sid => {
      const info = (ExamApp.Presets && ExamApp.Presets.getSubjectInfo) ? ExamApp.Presets.getSubjectInfo(sid) : null;
      const gs = (info && Array.isArray(info.grades)) ? info.grades : [6, 7, 8, 9, 10, 11, 12];
      return gs.some(g => (g <= 9 && lList.includes('THCS')) || (g >= 10 && lList.includes('THPT')));
    });
  }

  function isApproved() {
    if (!isHttpProtocol()) return true;
    if (!currentUser) return false;
    if (isAdmin(currentUser)) return true;
    if (accessStatus !== 'approved') return false;
    const allowed = getAllowedSubjects();
    const levels = getAllowedLevels();
    const subjOk = allowed === null || (Array.isArray(allowed) && allowed.length > 0);
    const lvlOk = levels === null || (Array.isArray(levels) && levels.length > 0);
    return subjOk && lvlOk;
  }

  function canModifyQuestion(q) {
    if (!q) return false;
    if (!isSubjectAllowed(q.subject) || !isGradeAllowed(q.grade)) return false;
    if (q._source !== 'cloud') return true;
    if (!currentUser || !isApproved()) return false;
    return q.ownerId === currentUser.uid || isAdmin(currentUser);
  }

  function getPendingUsersCount() {
    return allUserAccessList.filter(u => u && (
      u.status === 'pending'
      || (u.status === 'approved' && (normalizeSubjectList(u.allowedSubjects, true).length === 0 || normalizeLevelList(u.allowedLevels).length === 0))
    )).length;
  }

  function getAccessUsers() {
    return allUserAccessList.slice();
  }

  function getCloudProfiles() {
    return cloudProfilesList.slice();
  }

  function getPendingProfilesCount() {
    return cloudProfilesList.filter(p => p && p.reviewStatus === 'pending_review').length;
  }

  function getStatus() {
    const allowed = getAllowedSubjects();
    const levels = getAllowedLevels();
    return {
      status,
      accessStatus,
      approved: isApproved(),
      isHttp: isHttpProtocol(),
      ready: status === 'ready' || status === 'signed_in',
      signedIn: Boolean(currentUser),
      adminEmail: ADMIN_EMAIL,
      allowedSubjects: allowed === null ? null : allowed.slice(),
      allowedLevels: levels === null ? null : levels.slice(),
      requestedSubjects: getRequestedSubjects(),
      allowedSubjectsLabel: getAllowedSubjectsLabel(),
      allowedLevelsLabel: getAllowedLevelsLabel(),
      myAccessRecord: myAccessRecord ? Object.assign({}, myAccessRecord) : null,
      pendingUsersCount: getPendingUsersCount(),
      pendingProfilesCount: getPendingProfilesCount(),
      cloudProfilesCount: cloudProfilesList.length,
      user: currentUser ? {
        uid: currentUser.uid,
        email: currentUser.email || '',
        displayName: currentUser.displayName || 'Giáo viên',
        emailVerified: Boolean(currentUser.emailVerified),
        photoURL: currentUser.photoURL || '',
        isAdmin: isAdmin(currentUser)
      } : null,
      cloudCount: cloudDocsById.size,
      recentBatchesCount: recentBatches.length,
      databaseId: FALLBACK_FIREBASE_CONFIG.firestoreDatabaseId,
      projectId: FALLBACK_FIREBASE_CONFIG.projectId,
      error: lastError
    };
  }

  function getRecentBatches() {
    return recentBatches.slice();
  }

  function normalizeWs(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function computeLocalSig(q) {
    if (!q || typeof q !== 'object') return '';
    return `${String(q.subject || 'math')}|${Number(q.grade) || 12}|${String(q.type || 'mcq')}|${normalizeWs(q.content)}`;
  }

  function hasCloudSig(q) {
    return cloudSigSet.has(computeLocalSig(q));
  }

  function handleFirestoreError(error, operationType, path) {
    const u = sdk && sdk.auth ? sdk.auth.currentUser : currentUser;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType,
      path,
      authInfo: {
        userId: u ? u.uid : null,
        emailVerified: u ? Boolean(u.emailVerified) : null,
        isAnonymous: u ? Boolean(u.isAnonymous) : null
      }
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    lastError = errInfo.error;
    emit();
    return new Error(JSON.stringify(errInfo));
  }

  function pureHexHash(str) {
    // Deterministic 64-hex fallback when crypto.subtle is unavailable
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    let h3 = 0x9e3779b9 ^ str.length;
    let h4 = 0x85ebca6b ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
      h3 = Math.imul(h3 ^ (ch + i), 2246822507);
      h4 = Math.imul(h4 ^ (ch * 31), 3266489909);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    h3 = Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^ Math.imul(h4 ^ (h4 >>> 13), 3266489909);
    h4 = Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^ Math.imul(h3 ^ (h3 >>> 13), 3266489909);
    return [h1, h2, h3, h4, h1 ^ h3, h2 ^ h4, h1 ^ h4, h2 ^ h3]
      .map(n => (n >>> 0).toString(16).padStart(8, '0'))
      .join('');
  }

  async function computeContentHash(q) {
    const sig = computeLocalSig(q);
    try {
      if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(sig));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) {}
    return pureHexHash(sig);
  }

  function sanitizeSvg(svg) {
    const s = String(svg || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (!s || s.length > 30000) return '';
    if (!/^\s*<svg[\s>][\s\S]*<\/svg>\s*$/i.test(s)) return '';
    if (/<\/svg[\s\S]*</i.test(s)) return '';
    if (/(<script|<foreignobject|<iframe|<object|<embed|<style|<form|<input|<button|<meta|<link|<base|<animate|<set|<use|<image|<feimage|<img|<video|<audio|<source|<track|<discard|<tref|<handler|<listener|<marquee|<details|<dialog|<frame|<frameset|<applet|<cursor|<font-face-uri|<altglyph|<mpath|<color-profile|<a[\s>/]|<[a-z0-9._-]+:|<\/[a-z0-9._-]+:|xmlns:|xlink:|xhtml|\bhref\b|\bsrc\s*=|\baction\s*=|\bformaction\s*=|\bposter\s*=|&#|data:|javascript:|vbscript:|\bon[a-z]+\s*=|[\x00-\x1f\x7f])/i.test(s)) {
      return '';
    }
    if (/url\s*\(\s*("[^#]|"\s|[^#"\s)])/i.test(s.replace(/'/g, '"'))) return '';
    return s;
  }

  function svgToSafeImgHtml(svg, extraStyle) {
    const safe = sanitizeSvg(svg);
    if (!safe) return '';
    const withNs = /\bxmlns\s*=/i.test(safe)
      ? safe
      : safe.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(withNs);
    const st = extraStyle ? ` style="${extraStyle}"` : '';
    return `<img src="${src}" alt="Hình minh họa"${st} />`;
  }

  function isSafeImageDataUrl(url) {
    const raw = String(url || '').trim();
    return raw.length >= 40 && raw.length <= 150000 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw);
  }

  function compressImageDataUrl(dataUrl, maxLen) {
    const limit = maxLen || 120000;
    const raw = String(dataUrl || '').trim();
    if (!raw) return Promise.resolve('');
    if (raw.length < 40 || !/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(raw)) {
      return Promise.resolve('');
    }
    if (raw.length <= limit && !/^data:image\/jpg;/i.test(raw) && isSafeImageDataUrl(raw)) return Promise.resolve(raw);

    return new Promise((resolve) => {
      try {
        const img = new Image();
        img.onload = () => {
          try {
            const maxDim = 860;
            let w = img.width || 600;
            let h = img.height || 400;
            if (w > maxDim || h > maxDim) {
              const ratio = Math.min(maxDim / w, maxDim / h);
              w = Math.max(1, Math.round(w * ratio));
              h = Math.max(1, Math.round(h * ratio));
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            for (const qual of [0.78, 0.62, 0.48, 0.34]) {
              const out = canvas.toDataURL('image/jpeg', qual);
              if (out.length <= limit && isSafeImageDataUrl(out)) {
                resolve(out);
                return;
              }
            }
            canvas.width = Math.max(1, Math.round(w * 0.6));
            canvas.height = Math.max(1, Math.round(h * 0.6));
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            const tiny = canvas.toDataURL('image/jpeg', 0.42);
            resolve((tiny.length <= 145000 && isSafeImageDataUrl(tiny)) ? tiny : '');
          } catch (e) {
            resolve('');
          }
        };
        img.onerror = () => resolve('');
        img.src = raw;
      } catch (e) {
        resolve('');
      }
    });
  }

  function safeStr(v, maxLen) {
    return String(v === null || v === undefined ? '' : v).slice(0, maxLen);
  }

  function sanitizeFileName(raw) {
    let s = String(raw || '').replace(/[\x00-\x1f\x7f]/g, ' ').trim();
    // Ẩn email/SĐT nếu vô tình nằm trong tên tệp
    s = s.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, 'da-an-email');
    s = s.replace(/@/g, '_');
    s = s.replace(/\b0\d{8,10}\b/g, 'da-an-sdt');
    s = s.replace(/\s+/g, ' ').trim();
    if (!s) return 'Tai_lieu_de_thi';
    return safeStr(s, 255);
  }

  function sanitizeAuthorName(user) {
    // Khớp tuyệt đối với firestore.rules: không fallback email, nếu >100 kí tự hoặc chứa '@' -> 'Giáo viên'
    const raw = (user && user.displayName) ? String(user.displayName).trim() : '';
    if (!raw || raw.includes('@') || /[\x00-\x1f\x7f]/.test(raw) || raw.length > 100) return 'Giáo viên';
    return raw;
  }

  function sanitizeDocId(id, fallbackPrefix) {
    const clean = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
    if (clean.length >= 3) return clean;
    return `${fallbackPrefix || 'doc'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function generateUniqueQuestionDocId(uid, hash) {
    const uidPart = String(uid || 'u').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'u';
    const rand = Math.random().toString(36).slice(2, 8);
    return sanitizeDocId(`cq_${uidPart}_${hash.slice(0, 16)}_${rand}`, 'cq');
  }

  async function buildMutableFields(q) {
    const subj = VALID_SUBJECTS.has(q.subject) ? q.subject : 'math';
    let grade = parseInt(q.grade, 10);
    if (isNaN(grade) || grade < 6 || grade > 12) grade = 12;
    const qtype = VALID_TYPES.has(q.type) ? q.type : 'mcq';
    const level = VALID_LEVELS.has(q.level) ? q.level : 'hieu';
    const content = safeStr(q.content, 15000).trim();
    if (!content) return null;

    // Luôn tính lại contentHash 64-hex từ nội dung hiện tại để tránh hash cũ khi sửa câu
    const hash = await computeContentHash({ subject: subj, grade, type: qtype, content });
    const safeSvg = sanitizeSvg(q.svg);
    const safeImg = q.imageDataUrl ? await compressImageDataUrl(q.imageDataUrl, 120000) : '';

    const usedAtNum = Number(q.lastUsedAt);
    const safeUsedAt = (!isNaN(usedAtNum) && usedAtNum >= 0 && usedAtNum <= 4102444800000) ? Math.floor(usedAtNum) : 0;
    const usedCntNum = Number(q.usedCount);
    const safeUsedCount = (!isNaN(usedCntNum) && usedCntNum >= 0 && usedCntNum <= 500) ? Math.floor(usedCntNum) : 0;

    const fields = {
      contentHash: hash,
      subject: subj,
      grade,
      chapterId: safeStr(q.chapterId || '', 80),
      unitId: safeStr(q.unitId || '', 80),
      type: qtype,
      level,
      competency: safeStr(q.competency || '', 30),
      content,
      solution: safeStr(q.solution || '', 15000),
      svg: safeSvg,
      imageDataUrl: safeImg,
      lastUsedLabel: safeStr(q.lastUsedLabel || '', 120),
      lastUsedAt: safeUsedAt,
      usedCount: safeUsedCount,
      updatedAt: sdk.fsMod.serverTimestamp()
    };
    const rawAudioUrl = String(q.audioUrl || '').trim().replace(/^https?:\/\//i, m => m.toLowerCase());
    if (rawAudioUrl && /^https?:\/\/\S{4,490}$/.test(rawAudioUrl) && !/[\x00-\x1f\x7f]/.test(rawAudioUrl)) {
      fields.audioUrl = rawAudioUrl.slice(0, 500);
      const amp = Math.floor(Number(q.audioMaxPlays) || 0);
      if (amp >= 0 && amp <= 20) fields.audioMaxPlays = amp;
    }
    const pGroup = safeStr(String(q.passageGroup || '').replace(/[\x00-\x1f\x7f]+/g, ' '), 80).trim();
    if (pGroup) fields.passageGroup = pGroup;
    const pTitle = safeStr(String(q.passageTitle || '').replace(/[\x00-\x1f\x7f]+/g, ' '), 200).trim();
    if (pTitle) fields.passageTitle = pTitle;
    const pText = safeStr(q.passageText || '', 15000).trim();
    if (pText) fields.passageText = pText;
    fields.approvalStatus = 'approved';

    if (qtype === 'mcq') {
      const optsRaw = Array.isArray(q.options) ? q.options : [];
      fields.options = [0, 1, 2, 3].map(i => safeStr(optsRaw[i] !== undefined ? optsRaw[i] : '', 4000));
      const ans = String(q.answer || 'A').trim().toUpperCase();
      fields.answer = /^[A-D]$/.test(ans) ? ans : 'A';
    } else if (qtype === 'tf') {
      const itemsRaw = Array.isArray(q.tfItems) ? q.tfItems : [];
      fields.tfItems = [0, 1, 2, 3].map(i => {
        const it = itemsRaw[i] || {};
        const lv = VALID_LEVELS.has(it.level) ? it.level : ['biet', 'hieu', 'hieu', 'vd'][i];
        return {
          text: safeStr(it.text !== undefined ? it.text : `Ý ${String.fromCharCode(97 + i)})`, 4000),
          correct: Boolean(it.correct),
          level: lv,
          competency: safeStr(it.competency || '', 30)
        };
      });
      fields.answer = '';
    } else if (qtype === 'short') {
      fields.answer = safeStr(q.answer !== undefined ? q.answer : '', 2000).trim();
    } else {
      fields.answer = '';
      if (Array.isArray(q.rubric) && q.rubric.length > 0) {
        const validRubric = q.rubric.slice(0, 10).map(r => {
          const pt = Number(r && r.point);
          const step = safeStr(r && r.step || '', 2000).trim();
          return {
            step,
            point: (isNaN(pt) || pt < 0 || pt > 10) ? 0.25 : pt
          };
        }).filter(r => r.step.length >= 1);
        if (validRubric.length > 0) fields.rubric = validRubric;
      }
    }

    return { hash, fields };
  }

  async function buildCreateQuestionPayload(q, user, opts) {
    const o = opts || {};
    const built = await buildMutableFields(q);
    if (!built) return null;
    const docId = generateUniqueQuestionDocId(user.uid, built.hash);
    const payload = Object.assign({}, built.fields, {
      id: docId,
      sourceFile: (o.sourceFile || q.sourceFile) ? sanitizeFileName(o.sourceFile || q.sourceFile) : '',
      batchId: safeStr(o.batchId || '', 100),
      approvalStatus: 'approved',
      ownerId: user.uid,
      authorName: sanitizeAuthorName(user),
      createdAt: sdk.fsMod.serverTimestamp()
    });
    if (!isAdmin(user)) {
      payload.lastUsedLabel = '';
      payload.lastUsedAt = 0;
      payload.usedCount = 0;
    }
    return { docId, hash: built.hash, sig: computeLocalSig(built.fields), payload };
  }

  let activeListenerScopeKey = '';

  function detachBankListeners() {
    listenerGeneration++;
    activeListenerScopeKey = '';
    if (secondaryListenersTimer) {
      clearTimeout(secondaryListenersTimer);
      secondaryListenersTimer = null;
    }
    olderCloudDocsById = new Map();
    didFetchOlderPagesThisSession = false;
    if (unsubQuestions) {
      try { unsubQuestions(); } catch (e) {}
      unsubQuestions = null;
    }
    if (unsubBatches) {
      try { unsubBatches(); } catch (e) {}
      unsubBatches = null;
    }
    if (unsubExamProfiles) {
      try { unsubExamProfiles(); } catch (e) {}
      unsubExamProfiles = null;
    }
  }

  function detachAllListeners() {
    detachBankListeners();
    activeAccessUid = '';
    inviteCheckCache = { email: '', promise: null, result: null };
    if (unsubMyAccess) {
      try { unsubMyAccess(); } catch (e) {}
      unsubMyAccess = null;
    }
    if (unsubAdminUsers) {
      try { unsubAdminUsers(); } catch (e) {}
      unsubAdminUsers = null;
    }
  }

  function tsToMillis(ts) {
    if (!ts) return 0;
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
    const n = Number(ts);
    return isNaN(n) ? 0 : n;
  }

  function attachRealtimeListeners() {
    if (!sdk || !currentUser || currentUser.emailVerified !== true || currentUser.isAnonymous === true || !isApproved()) return;
    const { db, fsMod } = sdk;
    const allowed = getAllowedSubjects();
    const allowedLvls = getAllowedLevels();
    if ((Array.isArray(allowed) && allowed.length === 0) || (Array.isArray(allowedLvls) && allowedLvls.length === 0)) return;

    const scopeKey = `${(allowed || ['all']).join(',')}_${(allowedLvls || ['all']).join(',')}`;
    // Tránh hủy & kết nối lại nếu bộ lắng nghe cho đúng phạm vi môn/khối này đang hoạt động
    if (unsubQuestions && activeListenerScopeKey === scopeKey) return;

    detachBankListeners();
    activeListenerScopeKey = scopeKey;

    const isDualOrAdminLevels = (allowedLvls === null) || (allowedLvls.includes('THCS') && allowedLvls.includes('THPT'));
    const gradeConstraints = isDualOrAdminLevels
      ? []
      : (allowedLvls.includes('THCS')
          ? [fsMod.where('grade', '>=', 6), fsMod.where('grade', '<=', 9)]
          : [fsMod.where('grade', '>=', 10), fsMod.where('grade', '<=', 12)]);

    const buildScopedListQuery = (colName, maxLimit, orderField, afterDoc) => {
      const colRef = fsMod.collection(db, colName);
      if (allowed === null && gradeConstraints.length === 0) {
        const parts = [fsMod.orderBy(orderField, 'desc')];
        if (afterDoc && typeof fsMod.startAfter === 'function') parts.push(fsMod.startAfter(afterDoc));
        parts.push(fsMod.limit(maxLimit));
        return fsMod.query(colRef, ...parts);
      }
      const constraints = [];
      if (allowed !== null) {
        constraints.push(allowed.length === 1
          ? fsMod.where('subject', '==', allowed[0])
          : fsMod.where('subject', 'in', allowed));
      }
      gradeConstraints.forEach(c => constraints.push(c));
      if (afterDoc && typeof fsMod.startAfter === 'function') constraints.push(fsMod.startAfter(afterDoc));
      constraints.push(fsMod.limit(maxLimit));
      return fsMod.query(colRef, ...constraints);
    };

    const normalizeCloudDoc = (docSnap) => {
      const data = docSnap.data();
      if (!data) return null;
      if (!isGradeAllowed(data.grade)) return null;
      const id = data.id || docSnap.id;
      return Object.assign({}, data, {
        id,
        approvalStatus: 'approved',
        svg: sanitizeSvg(data.svg),
        imageDataUrl: isSafeImageDataUrl(data.imageDataUrl) ? data.imageDataUrl : '',
        audioUrl: (typeof data.audioUrl === 'string' && /^https?:\/\/\S{4,490}$/i.test(data.audioUrl.trim())) ? data.audioUrl.trim() : '',
        audioMaxPlays: Math.max(0, Math.min(20, Math.floor(Number(data.audioMaxPlays) || 0))),
        _source: 'cloud'
      });
    };

    let latestRealtimeMap = new Map();
    const publishMergedCloudDocs = (realtimeMap) => {
      latestRealtimeMap = realtimeMap;
      const mergedMap = new Map();
      olderCloudDocsById.forEach((v, k) => mergedMap.set(k, v));
      realtimeMap.forEach((v, k) => mergedMap.set(k, v));
      const nextSigs = new Set();
      const list = [];
      mergedMap.forEach((item) => {
        nextSigs.add(computeLocalSig(item));
        list.push(item);
      });
      list.sort((a, b) => tsToMillis(b.updatedAt) - tsToMillis(a.updatedAt));
      cloudDocsById = mergedMap;
      cloudSigSet = nextSigs;
      if (ExamApp.Store && typeof ExamApp.Store.syncCloudQuestions === 'function') {
        ExamApp.Store.syncCloudQuestions(list);
      }
      emit();
    };

    const myGen = listenerGeneration;
    const fullSyncKey = `examapp_cloud_full_sync_v1_${scopeKey}`;
    let lastFullSyncAt = 0;
    try { lastFullSyncAt = Number(localStorage.getItem(fullSyncKey) || 0); } catch (e) {}

    // Nạp trước bản đệm kho dùng chung từ IndexedDB/Store để hiển thị tức thì & tiết kiệm 90-95% lượt đọc Firestore (Delta Sync)
    olderCloudDocsById = new Map();
    let cachedMaxUpdatedMs = 0;
    if (ExamApp.Store && typeof ExamApp.Store.getState === 'function') {
      const cachedBank = ExamApp.Store.getState().questionBank || [];
      cachedBank.forEach((cq) => {
        if (!cq || cq._source !== 'cloud' || !cq.id) return;
        const s = VALID_SUBJECTS.has(cq.subject) ? cq.subject : 'math';
        if (!isSubjectAllowed(s) || !isGradeAllowed(cq.grade)) return;
        olderCloudDocsById.set(cq.id, cq);
        const ms = tsToMillis(cq.updatedAt);
        if (ms > cachedMaxUpdatedMs) cachedMaxUpdatedMs = ms;
      });
    }
    const isFreshFullCache = olderCloudDocsById.size >= 200 && lastFullSyncAt > 0 && (Date.now() - lastFullSyncAt) < (24 * 60 * 60 * 1000);
    didFetchOlderPagesThisSession = false;

    // Đọc realtime 200 câu mới nhất + phân trang thông minh (Delta Sync tới 50.000 câu = 250 đợt × 200, giữ nguyên limit <= 200 của firestore.rules)
    const MAX_EXTRA_PAGES = 249;
    const questionsQuery = buildScopedListQuery('shared_questions', 200, 'updatedAt');

    unsubQuestions = fsMod.onSnapshot(
      questionsQuery,
      (snap) => {
        if (myGen !== listenerGeneration) return;
        const nextMap = new Map();
        let oldestSnapMs = Infinity;
        snap.forEach((docSnap) => {
          const safeData = normalizeCloudDoc(docSnap);
          if (safeData) {
            nextMap.set(safeData.id, safeData);
            const ms = tsToMillis(safeData.updatedAt);
            if (ms > 0 && ms < oldestSnapMs) oldestSnapMs = ms;
          }
        });
        publishMergedCloudDocs(nextMap);

        if (!didFetchOlderPagesThisSession) {
          didFetchOlderPagesThisSession = true;
          // Nhường luồng UI 450ms sau khi vào app để giao diện mượt 60fps rồi mới phân trang nền các lô cũ hơn
          setTimeout(() => {
            if (myGen !== listenerGeneration) return;
            (async () => {
              try {
                const deltaAlreadyCovered = isFreshFullCache && cachedMaxUpdatedMs > 0 && oldestSnapMs <= cachedMaxUpdatedMs;
                if (!deltaAlreadyCovered && snap.docs && snap.docs.length >= 200 && typeof fsMod.startAfter === 'function' && typeof fsMod.getDocs === 'function') {
                  let cursorDoc = snap.docs[snap.docs.length - 1];
                  const extraMap = new Map(olderCloudDocsById);
                  let reachedFullEnd = false;
                  for (let pageIdx = 0; pageIdx < MAX_EXTRA_PAGES && cursorDoc; pageIdx++) {
                    if (myGen !== listenerGeneration) return;
                    const nextPageQuery = buildScopedListQuery('shared_questions', 200, 'updatedAt', cursorDoc);
                    const pageSnap = await fsMod.getDocs(nextPageQuery);
                    if (myGen !== listenerGeneration) return;
                    if (!pageSnap || pageSnap.empty) { reachedFullEnd = true; break; }
                    let pageOldestMs = Infinity;
                    pageSnap.forEach((dSnap) => {
                      const sd = normalizeCloudDoc(dSnap);
                      if (sd) {
                        extraMap.set(sd.id, sd);
                        const ms = tsToMillis(sd.updatedAt);
                        if (ms > 0 && ms < pageOldestMs) pageOldestMs = ms;
                      }
                    });
                    // Cập nhật tiến trình mỗi 5 trang (1.000 câu) và nhường luồng UI tránh đứng máy trên điện thoại
                    if ((pageIdx + 1) % 5 === 0 && extraMap.size > 0) {
                      olderCloudDocsById = new Map(extraMap);
                      publishMergedCloudDocs(latestRealtimeMap);
                    }
                    if (pageSnap.docs.length < 200) { reachedFullEnd = true; break; }
                    // Dừng sớm khi đã nối khớp mốc thời gian của bản đệm IndexedDB trong vòng 24 giờ
                    if (isFreshFullCache && cachedMaxUpdatedMs > 0 && pageOldestMs <= cachedMaxUpdatedMs) {
                      reachedFullEnd = true;
                      break;
                    }
                    cursorDoc = pageSnap.docs[pageSnap.docs.length - 1];
                    await new Promise(r => setTimeout(r, 16));
                  }
                  if (myGen !== listenerGeneration) return;
                  if (extraMap.size > 0) {
                    olderCloudDocsById = extraMap;
                    publishMergedCloudDocs(latestRealtimeMap);
                  }
                  if (reachedFullEnd) {
                    try { localStorage.setItem(fullSyncKey, String(Date.now())); } catch (e) {}
                  }
                } else if (snap.docs && snap.docs.length < 200) {
                  try { localStorage.setItem(fullSyncKey, String(Date.now())); } catch (e) {}
                }
              } catch (pageErr) {
                console.warn('Cloud pagination skipped:', pageErr && pageErr.message ? pageErr.message : pageErr);
              }

              if (myGen !== listenerGeneration) return;
              if (!didFlushPendingThisSession) {
                didFlushPendingThisSession = true;
                try {
                  await flushPendingLocalChanges();
                } catch (e) {}
                // Tự động rà soát, chuẩn hóa công thức, xóa câu trùng & đồng bộ các câu hỏi do giáo viên TỰ TẠO/NHẬP cục bộ lên Ngân hàng dùng chung
                // (KHÔNG tự đẩy lại câu hỏi mẫu/seed có sẵn gây lag & tốn băng thông cho người dùng mới đăng ký!)
                try {
                  let cleanedStaleLocal = 0;
                  if (ExamApp.Store && typeof ExamApp.Store.getState === 'function' && typeof ExamApp.Store.deleteQuestion === 'function') {
                    const cloudIdBySig = new Map();
                    cloudDocsById.forEach((cd, cid) => cloudIdBySig.set(computeLocalSig(cd), cid));
                    const curBank = (ExamApp.Store.getState().questionBank || []).slice();
                    curBank.forEach(lq => {
                      if (!lq || lq._source === 'cloud' || !lq.id) return;
                      const sig = computeLocalSig(lq);
                      if (cloudIdBySig.has(sig)) {
                        const keepCloudId = cloudIdBySig.get(sig);
                        ExamApp.Store.deleteQuestion(lq.id, {
                          replaceWithId: (keepCloudId && keepCloudId !== lq.id) ? keepCloudId : '',
                          skipSave: true,
                          skipEmit: true
                        });
                        cleanedStaleLocal++;
                      }
                    });
                    if (cleanedStaleLocal > 0) {
                      if (typeof ExamApp.Store.saveDeferred === 'function') ExamApp.Store.saveDeferred();
                      else if (typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
                      if (typeof ExamApp.Store.emitBankChange === 'function') ExamApp.Store.emitBankChange('delete');
                    }
                  }

                  const unsynced = getUnsyncedLocalQuestions({ userAuthoredOnly: true });
                  if (unsynced.length > 0) {
                    const upRes = await uploadQuestions(unsynced, {
                      fileName: 'Tu_dong_cap_nhat_ngan_hang_dung_chung',
                      fileType: 'auto_sync',
                      grade: 0
                    });
                    if (upRes && (upRes.uploaded > 0 || upRes.duplicatesDeleted > 0 || cleanedStaleLocal > 0)) {
                      if (upRes.uploaded > 0 && ExamApp.DriveBank && typeof ExamApp.DriveBank.autoSyncIfAuthorized === 'function') {
                        ExamApp.DriveBank.autoSyncIfAuthorized(unsynced, { interactive: false }).catch(() => {});
                      }
                      if (ExamApp.App && typeof ExamApp.App.showToast === 'function') {
                        const parts = [];
                        if (upRes.uploaded > 0) parts.push(`cập nhật +${upRes.uploaded} câu vào Ngân hàng dùng chung`);
                        if (upRes.autoFixed > 0) parts.push(`tự chỉnh sửa/chuẩn hóa ${upRes.autoFixed} câu`);
                        const delTotal = (upRes.duplicatesDeleted || 0) + cleanedStaleLocal;
                        if (delTotal > 0) parts.push(`tự xóa ${delTotal} câu trùng`);
                        if (parts.length > 0) {
                          ExamApp.App.showToast(`☁️ Đã tự động rà soát: ${parts.join(' · ')}!`, 'success');
                        }
                      }
                    }
                  }
                } catch (autoErr) {
                  console.warn('Auto sync unsynced local questions skipped:', autoErr && autoErr.message ? autoErr.message : autoErr);
                }
              }
            })();
          }, 450);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'shared_questions');
      }
    );

    // Trì hoãn nhẹ 2 luồng phụ (lịch sử đợt nhập & hồ sơ đề trên mây) 550ms để ưu tiên băng thông & CPU cho thao tác đầu tiên sau đăng nhập
    secondaryListenersTimer = setTimeout(() => {
      secondaryListenersTimer = null;
      if (myGen !== listenerGeneration || !sdk || !currentUser || !isApproved()) return;

      const batchesQuery = buildScopedListQuery('import_batches', 20, 'createdAt');
      unsubBatches = fsMod.onSnapshot(
        batchesQuery,
        (snap) => {
          if (myGen !== listenerGeneration) return;
          const arr = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            if (!d) return;
            if (d.grade && Number(d.grade) >= 6 && !isGradeAllowed(d.grade)) return;
            arr.push(Object.assign({ id: docSnap.id }, d));
          });
          arr.sort((a, b) => tsToMillis(b.createdAt) - tsToMillis(a.createdAt));
          recentBatches = arr;
          emit();
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'import_batches');
        }
      );

      // Đồng bộ hồ sơ đề trên Đám mây (Admin thấy tất cả để duyệt; giáo viên thấy hồ sơ của chính mình)
      const profilesQuery = isAdmin(currentUser)
        ? fsMod.query(
            fsMod.collection(db, 'exam_profiles'),
            fsMod.orderBy('updatedAt', 'desc'),
            fsMod.limit(100)
          )
        : fsMod.query(
            fsMod.collection(db, 'exam_profiles'),
            fsMod.where('ownerId', '==', currentUser.uid),
            fsMod.limit(100)
          );
      unsubExamProfiles = fsMod.onSnapshot(
        profilesQuery,
        (snap) => {
          if (myGen !== listenerGeneration) return;
          const arr = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            if (d) arr.push(Object.assign({ id: docSnap.id }, d));
          });
          arr.sort((a, b) => tsToMillis(b.updatedAt) - tsToMillis(a.updatedAt));
          cloudProfilesList = arr;
          emit();
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'exam_profiles');
        }
      );
    }, 550);
  }

  function attachAdminUsersListener() {
    if (unsubAdminUsers) {
      try { unsubAdminUsers(); } catch (e) {}
      unsubAdminUsers = null;
    }
    if (!sdk || !currentUser || !isAdmin(currentUser)) return;
    const { db, fsMod } = sdk;
    unsubAdminUsers = fsMod.onSnapshot(
      fsMod.query(
        fsMod.collection(db, 'user_access'),
        fsMod.orderBy('updatedAt', 'desc'),
        fsMod.limit(200)
      ),
      (snap) => {
        const arr = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (d) arr.push(Object.assign({ uid: docSnap.id }, d));
        });
        allUserAccessList = arr;
        emit();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'user_access');
      }
    );
  }

  // Tra trước danh sách mời giáo viên /teacher_invites/{emailLower} ngay khi mở màn hình chọn môn/khối (0ms chờ khi bấm Xác nhận!)
  function prefetchInviteStatus(emailLower) {
    const em = String(emailLower || '').trim().toLowerCase();
    if (!em || !sdk || !sdk.db || !sdk.fsMod) return Promise.resolve(false);
    if (inviteCheckCache.email === em && inviteCheckCache.promise) {
      return inviteCheckCache.promise;
    }
    const { db, fsMod } = sdk;
    const p = fsMod.getDoc(fsMod.doc(db, 'teacher_invites', em))
      .then((invSnap) => {
        const exists = Boolean(invSnap && invSnap.exists());
        if (inviteCheckCache.email === em) inviteCheckCache.result = exists;
        return exists;
      })
      .catch(() => {
        if (inviteCheckCache.email === em) inviteCheckCache.result = false;
        return false;
      });
    inviteCheckCache = { email: em, promise: p, result: null };
    return p;
  }

  function attachMyAccessListener(user) {
    if (!sdk || !user || !user.uid) return;
    if (unsubMyAccess && activeAccessUid === user.uid) return;
    if (unsubMyAccess) {
      try { unsubMyAccess(); } catch (e) {}
      unsubMyAccess = null;
    }
    activeAccessUid = user.uid;
    const { db, fsMod } = sdk;
    let hadDocPreviously = false;
    let prevScopeKey = '';

    unsubMyAccess = fsMod.onSnapshot(
      fsMod.doc(db, 'user_access', user.uid),
      async (docSnap) => {
        if (!currentUser || currentUser.uid !== user.uid) return;
        if (!docSnap.exists()) {
          myAccessRecord = null;
          detachBankListeners();
          cloudDocsById = new Map();
          cloudSigSet = new Set();
          recentBatches = [];
          prevScopeKey = '';
          if (hadDocPreviously) {
            accessStatus = 'deleted';
          } else {
            // Đăng nhập Gmail lần đầu: hiển thị màn hình chọn môn dạy & khối THCS/THPT để vào sử dụng ngay
            accessStatus = 'onboarding';
            prefetchInviteStatus(user.email);
          }
          emit();
          return;
        }
        hadDocPreviously = true;
        const d = docSnap.data() || {};
        myAccessRecord = Object.assign({ uid: docSnap.id }, d);
        const st = String(d.status || 'pending');
        if (st === 'rejected') {
          accessStatus = 'rejected';
          detachBankListeners();
          cloudDocsById = new Map();
          cloudSigSet = new Set();
          recentBatches = [];
          prevScopeKey = '';
        } else if (st === 'pending') {
          accessStatus = 'pending';
          prefetchInviteStatus(user.email);
          detachBankListeners();
          cloudDocsById = new Map();
          cloudSigSet = new Set();
          recentBatches = [];
          prevScopeKey = '';
        } else {
          const allowed = normalizeSubjectList(d.allowedSubjects, true);
          const levels = normalizeLevelList(d.allowedLevels);
          const hasSubj = allowed.length > 0;
          const hasLvl = levels.length > 0;
          if (st !== 'approved' || !hasSubj || !hasLvl) {
            // Tài khoản cũ đã được duyệt nhưng chưa có khối dạy -> mở màn hình chọn bổ sung khối
            accessStatus = 'onboarding';
            prefetchInviteStatus(user.email);
            detachBankListeners();
            cloudDocsById = new Map();
            cloudSigSet = new Set();
            recentBatches = [];
            prevScopeKey = '';
          } else {
            const wasApproved = accessStatus === 'approved';
            const effAllowed = allowed.includes('*') ? null : allowed;
            const nextKey = `${effAllowed === null ? '*' : effAllowed.slice().sort().join(',')}|${levels.slice().sort().join(',')}`;
            accessStatus = 'approved';
            if (!wasApproved || !unsubQuestions || prevScopeKey !== nextKey) {
              prevScopeKey = nextKey;
              attachRealtimeListeners();
              if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedScope === 'function') {
                ExamApp.Store.enforceAllowedScope(effAllowed, levels);
              } else if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedSubjects === 'function') {
                ExamApp.Store.enforceAllowedSubjects(effAllowed);
              }
            }
          }
        }
        emit();
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `user_access/${user.uid}`);
        accessStatus = 'error';
        emit();
      }
    );
  }

  async function completeTeacherOnboarding(subjects, levels, note) {
    await init();
    if (!sdk || !currentUser || isAdmin(currentUser)) return { status: 'approved' };
    const cleanSubjs = normalizeSubjectList(subjects, false);
    const cleanLvls = normalizeLevelList(levels);
    const { db, fsMod } = sdk;
    const ref = fsMod.doc(db, 'user_access', currentUser.uid);
    const emailLower = String(currentUser.email || '').trim().toLowerCase();
    const safeNote = safeStr(note || '', 300);

    const activateApprovedImmediately = (recordObj, effSubjs, effLvls) => {
      myAccessRecord = Object.assign({ uid: currentUser.uid }, recordObj);
      accessStatus = 'approved';
      const effAllowed = effSubjs.includes('*') ? null : effSubjs;
      if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedScope === 'function') {
        ExamApp.Store.enforceAllowedScope(effAllowed, effLvls);
      } else if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedSubjects === 'function') {
        ExamApp.Store.enforceAllowedSubjects(effAllowed);
      }
      emit();
      attachRealtimeListeners();
    };

    try {
      if (myAccessRecord && myAccessRecord.status === 'rejected') {
        throw new Error('Tài khoản của thầy/cô hiện đang bị Quản trị viên tạm khóa.');
      }

      // Dùng ngay kết quả tra cứu /teacher_invites/{emailLower} đã chạy ngầm từ lúc mở màn hình chọn môn (0ms chờ!)
      let isInvitedTeacher = false;
      if (emailLower) {
        if (inviteCheckCache.email === emailLower && inviteCheckCache.result !== null) {
          isInvitedTeacher = Boolean(inviteCheckCache.result);
        } else {
          isInvitedTeacher = await prefetchInviteStatus(emailLower);
        }
      }

      if (myAccessRecord) {
        const oldStatus = myAccessRecord.status;
        const oldSubjs = normalizeSubjectList(myAccessRecord.allowedSubjects, true);
        const oldLvls = normalizeLevelList(myAccessRecord.allowedLevels);
        if (oldStatus === 'approved' && oldSubjs.length > 0 && oldLvls.length === 0) {
          if (cleanLvls.length === 0) {
            throw new Error('Vui lòng chọn ít nhất 1 khối dạy: THCS (Lớp 6–9) hoặc THPT (Lớp 10–12).');
          }
          if (!hasCompatibleSubjectGrade(oldSubjs, cleanLvls)) {
            throw new Error('Khối dạy vừa chọn chưa khớp với môn đã được phân công. Vui lòng chọn khối phù hợp (THCS hoặc THPT)!');
          }
          await fsMod.updateDoc(ref, {
            allowedLevels: cleanLvls,
            note: safeNote,
            updatedAt: fsMod.serverTimestamp()
          });
          activateApprovedImmediately(Object.assign({}, myAccessRecord, {
            allowedLevels: cleanLvls,
            note: safeNote
          }), oldSubjs, cleanLvls);
          return { status: 'approved' };
        }
        if (oldStatus === 'pending' && isInvitedTeacher && oldSubjs.length === 0 && oldLvls.length === 0) {
          if (cleanLvls.length === 0 || cleanSubjs.length === 0 || !hasCompatibleSubjectGrade(cleanSubjs, cleanLvls)) {
            throw new Error('Vui lòng chọn môn học và khối dạy khớp nhau!');
          }
          await fsMod.updateDoc(ref, {
            status: 'approved',
            allowedSubjects: cleanSubjs,
            allowedLevels: cleanLvls,
            requestedSubjects: cleanSubjs,
            note: safeNote,
            updatedAt: fsMod.serverTimestamp()
          });
          activateApprovedImmediately(Object.assign({}, myAccessRecord, {
            status: 'approved',
            allowedSubjects: cleanSubjs,
            allowedLevels: cleanLvls,
            requestedSubjects: cleanSubjs,
            note: safeNote
          }), cleanSubjs, cleanLvls);
          return { status: 'approved' };
        }
        const pendingNote = safeStr(cleanLvls.length > 0 ? `[Khối: ${cleanLvls.join(', ')}] ${safeNote}`.trim() : safeNote, 300);
        await fsMod.updateDoc(ref, {
          requestedSubjects: cleanSubjs,
          note: pendingNote,
          updatedAt: fsMod.serverTimestamp()
        });
        myAccessRecord = Object.assign({}, myAccessRecord, { requestedSubjects: cleanSubjs, note: pendingNote });
        accessStatus = 'pending';
        emit();
        return { status: 'pending' };
      }

      if (cleanLvls.length === 0) {
        throw new Error('Vui lòng chọn ít nhất 1 khối dạy: THCS (Lớp 6–9) hoặc THPT (Lớp 10–12).');
      }
      if (cleanSubjs.length === 0) {
        throw new Error('Vui lòng chọn ít nhất 1 môn giảng dạy trước khi gửi đăng ký.');
      }
      if (!hasCompatibleSubjectGrade(cleanSubjs, cleanLvls)) {
        throw new Error('Môn học đã chọn không thuộc cấp học vừa tích (VD: Vật lí/Hóa/Sinh/Sử/Địa/KTPL thuộc THPT; KHTN/LS&ĐL/GDCD thuộc THCS). Vui lòng chọn khớp nhau!');
      }

      if (isInvitedTeacher) {
        const approvedPayload = {
          uid: currentUser.uid,
          email: emailLower,
          displayName: sanitizeAuthorName(currentUser),
          photoURL: isSafeHttpUrl(currentUser.photoURL) ? safeStr(currentUser.photoURL, 2048) : '',
          status: 'approved',
          role: 'teacher',
          note: safeNote,
          requestedSubjects: cleanSubjs,
          allowedSubjects: cleanSubjs,
          allowedLevels: cleanLvls,
          reviewNote: '',
          reviewedBy: '',
          createdAt: fsMod.serverTimestamp(),
          updatedAt: fsMod.serverTimestamp()
        };
        await fsMod.setDoc(ref, approvedPayload);
        activateApprovedImmediately(approvedPayload, cleanSubjs, cleanLvls);
        return { status: 'approved' };
      }

      const pendingNote = safeStr(`[Khối đề nghị: ${cleanLvls.join(', ')}] ${safeNote}`.trim(), 300);
      const pendingPayload = {
        uid: currentUser.uid,
        email: emailLower,
        displayName: sanitizeAuthorName(currentUser),
        photoURL: isSafeHttpUrl(currentUser.photoURL) ? safeStr(currentUser.photoURL, 2048) : '',
        status: 'pending',
        role: 'teacher',
        note: pendingNote,
        requestedSubjects: cleanSubjs,
        allowedSubjects: [],
        reviewNote: '',
        reviewedBy: '',
        createdAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      };
      await fsMod.setDoc(ref, pendingPayload);
      myAccessRecord = Object.assign({ uid: currentUser.uid }, pendingPayload);
      accessStatus = 'pending';
      emit();
      return { status: 'pending' };
    } catch (err) {
      throw handleFirestoreError(err, myAccessRecord ? OperationType.UPDATE : OperationType.CREATE, `user_access/${currentUser.uid}`);
    }
  }

  async function updateMyRequestedSubjects(subjects, note, levels) {
    return completeTeacherOnboarding(subjects, levels || ['THPT'], note);
  }

  async function requestAccessAgain(requestedSubjects, note, levels) {
    if (!sdk || !currentUser || isAdmin(currentUser)) return getStatus();
    await completeTeacherOnboarding(requestedSubjects, levels || ['THPT'], note);
    return getStatus();
  }

  async function refreshMyAccessStatus() {
    if (!sdk || !currentUser) return getStatus();
    if (isAdmin(currentUser)) {
      accessStatus = 'approved';
      emit();
      return getStatus();
    }
    const { db, fsMod } = sdk;
    try {
      const snap = await fsMod.getDoc(fsMod.doc(db, 'user_access', currentUser.uid));
      if (!snap.exists()) {
        myAccessRecord = null;
        accessStatus = 'onboarding';
      } else {
        const d = snap.data() || {};
        myAccessRecord = Object.assign({ uid: snap.id }, d);
        if (d.status === 'rejected') {
          accessStatus = 'rejected';
        } else {
          const allowed = normalizeSubjectList(d.allowedSubjects, true);
          const levels = normalizeLevelList(d.allowedLevels);
          if (d.status === 'approved' && allowed.length > 0 && levels.length > 0) {
            accessStatus = 'approved';
            const effAllowed = allowed.includes('*') ? null : allowed;
            if (!unsubQuestions) attachRealtimeListeners();
            if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedScope === 'function') {
              ExamApp.Store.enforceAllowedScope(effAllowed, levels);
            }
          } else {
            accessStatus = 'onboarding';
          }
        }
      }
      emit();
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `user_access/${currentUser.uid}`);
    }
    return getStatus();
  }

  async function approveUserAccess(uid, reviewNote, allowedSubjects, allowedLevels) {
    if (!sdk || !currentUser || !isAdmin(currentUser) || !uid) {
      throw new Error('Chỉ Quản trị viên mới có quyền cập nhật trạng thái tài khoản.');
    }
    const cleanAllowed = normalizeSubjectList(allowedSubjects, true);
    const cleanLevels = normalizeLevelList(allowedLevels && allowedLevels.length ? allowedLevels : ['THCS', 'THPT']);
    if (cleanAllowed.length === 0) {
      throw new Error('Vui lòng chọn ít nhất 1 môn học (hoặc "Tất cả 14 môn").');
    }
    if (cleanLevels.length === 0) {
      throw new Error('Vui lòng chọn ít nhất 1 khối dạy (THCS hoặc THPT).');
    }
    if (!hasCompatibleSubjectGrade(cleanAllowed, cleanLevels)) {
      throw new Error('Môn học và khối dạy (THCS / THPT) được chọn không tương thích nhau.');
    }
    const { db, fsMod } = sdk;
    try {
      await fsMod.updateDoc(fsMod.doc(db, 'user_access', uid), {
        status: 'approved',
        allowedSubjects: cleanAllowed,
        allowedLevels: cleanLevels,
        reviewNote: safeStr(reviewNote || '', 300),
        reviewedBy: sanitizeAuthorName(currentUser),
        reviewedAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.UPDATE, `user_access/${uid}`);
    }
  }

  async function updateUserPermissions(uid, allowedSubjects, allowedLevels) {
    if (!sdk || !currentUser || !isAdmin(currentUser) || !uid) {
      throw new Error('Chỉ Quản trị viên mới có quyền đổi môn dạy hoặc khối dạy của giáo viên.');
    }
    const cleanAllowed = normalizeSubjectList(allowedSubjects, true);
    const cleanLevels = normalizeLevelList(allowedLevels && allowedLevels.length ? allowedLevels : ['THCS', 'THPT']);
    if (cleanAllowed.length === 0) {
      throw new Error('Phải chọn ít nhất 1 môn học (hoặc "Tất cả 14 môn") cho tài khoản.');
    }
    if (cleanLevels.length === 0) {
      throw new Error('Phải chọn ít nhất 1 khối dạy (THCS hoặc THPT) cho tài khoản.');
    }
    if (!hasCompatibleSubjectGrade(cleanAllowed, cleanLevels)) {
      throw new Error('Môn học và khối dạy (THCS / THPT) không khớp nhau (VD: Vật lí/Hóa/Sinh/Sử/Địa/KTPL chỉ có ở THPT; KHTN/LS&ĐL/GDCD chỉ có ở THCS).');
    }
    const { db, fsMod } = sdk;
    try {
      await fsMod.updateDoc(fsMod.doc(db, 'user_access', uid), {
        allowedSubjects: cleanAllowed,
        allowedLevels: cleanLevels,
        reviewedBy: sanitizeAuthorName(currentUser),
        reviewedAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.UPDATE, `user_access/${uid}`);
    }
  }

  async function updateUserAllowedSubjects(uid, allowedSubjects, allowedLevels) {
    return updateUserPermissions(uid, allowedSubjects, allowedLevels);
  }

  async function rejectUserAccess(uid, reviewNote) {
    if (!sdk || !currentUser || !isAdmin(currentUser) || !uid) {
      throw new Error('Chỉ Quản trị viên mới có quyền từ chối hoặc thu hồi tài khoản.');
    }
    const { db, fsMod } = sdk;
    try {
      await fsMod.updateDoc(fsMod.doc(db, 'user_access', uid), {
        status: 'rejected',
        reviewNote: safeStr(reviewNote || '', 300),
        reviewedBy: sanitizeAuthorName(currentUser),
        reviewedAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.UPDATE, `user_access/${uid}`);
    }
  }

  async function deleteUserAccess(uid) {
    if (!sdk || !currentUser || !isAdmin(currentUser) || !uid) {
      throw new Error('Chỉ Quản trị viên mới có quyền xóa yêu cầu.');
    }
    const { db, fsMod } = sdk;
    try {
      await fsMod.deleteDoc(fsMod.doc(db, 'user_access', uid));
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.DELETE, `user_access/${uid}`);
    }
  }

  function isStudentPracticeUrl() {
    try {
      return Boolean(window.location && new URLSearchParams(window.location.search).get('practice'));
    } catch (e) { return false; }
  }

  let authListenerBound = false;

  function initAuthOnly() {
    if (authInitPromise) return authInitPromise;
    authInitPromise = (async () => {
      if (!isHttpProtocol()) {
        status = 'offline_file';
        accessStatus = 'offline_file';
        emit();
        return null;
      }
      if (status === 'idle') status = 'loading';
      // Chỉ hiện trạng thái 'checking' nếu có dấu hiệu đã đăng nhập trước đó; người dùng mới giữ 'signed_out' để thấy nút Gmail ngay 0ms
      if (readAuthHint() && accessStatus === 'signed_out') {
        accessStatus = 'checking';
      }
      lastError = '';

      try {
        const cfg = FALLBACK_FIREBASE_CONFIG;
        const [appMod, authMod] = await Promise.all([
          import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js')
        ]);
        const app = appMod.getApps().length > 0 ? appMod.getApp() : appMod.initializeApp(cfg);
        const auth = authMod.getAuth(app);
        authSdk = { app, auth, authMod, cfg };

        if (!authListenerBound) {
          authListenerBound = true;
          authMod.onAuthStateChanged(auth, (user) => {
            const verifiedUser = (user && user.emailVerified === true && user.isAnonymous !== true) ? user : null;
            currentUser = verifiedUser;
            writeAuthHint(Boolean(verifiedUser));
            lastError = '';
            if (isStudentPracticeUrl()) {
              detachAllListeners();
              status = currentUser ? 'signed_in' : 'ready';
              accessStatus = currentUser ? 'student' : 'signed_out';
              emit();
              return;
            }
            if (currentUser) {
              status = 'signed_in';
              if (isAdmin(currentUser)) {
                accessStatus = 'approved';
                myAccessRecord = {
                  uid: currentUser.uid,
                  email: String(currentUser.email || '').toLowerCase(),
                  displayName: sanitizeAuthorName(currentUser),
                  status: 'approved',
                  role: 'admin'
                };
                emit();
                const attachAdmin = () => {
                  if (!sdk || !currentUser || !isAdmin(currentUser)) return;
                  attachRealtimeListeners();
                  attachAdminUsersListener();
                };
                if (sdk) attachAdmin();
                else init().then(attachAdmin).catch(() => {});
              } else {
                const alreadyApprovedSameUid = accessStatus === 'approved' && myAccessRecord && myAccessRecord.uid === currentUser.uid;
                if (!alreadyApprovedSameUid) accessStatus = 'checking';
                allUserAccessList = [];
                emit();
                const targetUser = currentUser;
                const attachTeacher = () => {
                  if (!sdk || !currentUser || currentUser.uid !== targetUser.uid) return;
                  attachMyAccessListener(targetUser);
                };
                if (sdk) attachTeacher();
                else init().then(attachTeacher).catch(() => {});
              }
            } else {
              const hadCloudDocs = cloudDocsById.size > 0 || olderCloudDocsById.size > 0;
              detachAllListeners();
              cloudDocsById = new Map();
              olderCloudDocsById = new Map();
              cloudSigSet = new Set();
              recentBatches = [];
              cloudProfilesList = [];
              myAccessRecord = null;
              allUserAccessList = [];
              inviteCheckCache = { email: '', promise: null, result: null };
              status = 'ready';
              accessStatus = 'signed_out';
              if (ExamApp.Store && typeof ExamApp.Store.syncCloudQuestions === 'function') {
                const curBank = (typeof ExamApp.Store.getState === 'function' && ExamApp.Store.getState().questionBank) || [];
                const bankHasCloud = hadCloudDocs || curBank.some(q => q && q._source === 'cloud');
                if (bankHasCloud) ExamApp.Store.syncCloudQuestions([]);
              }
              emit();
            }
          });
        }
        return authSdk;
      } catch (err) {
        authInitPromise = null;
        throw err;
      }
    })();
    return authInitPromise;
  }

  async function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      if (!isHttpProtocol()) {
        status = 'offline_file';
        accessStatus = 'offline_file';
        emit();
        return getStatus();
      }
      if (status === 'idle') status = 'loading';
      if (readAuthHint() && accessStatus === 'signed_out') {
        accessStatus = 'checking';
      }
      lastError = '';
      emit();

      try {
        // Song song hóa tối đa: Auth khởi chạy ngay lập tức bằng FALLBACK_FIREBASE_CONFIG, đồng thời tải firebase-firestore.js + config song song
        const [aSdk, fsMod, fetchedCfg] = await Promise.all([
          initAuthOnly(),
          import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js'),
          fetch('./firebase-applet-config.json', { cache: 'default' })
            .then(r => (r && r.ok ? r.json() : null))
            .catch(() => null)
        ]);
        if (!aSdk) return getStatus();

        const dbId = (fetchedCfg && fetchedCfg.firestoreDatabaseId) || (aSdk.cfg && aSdk.cfg.firestoreDatabaseId) || 'soan-de-bank-db';
        const db = fsMod.getFirestore(aSdk.app, dbId);
        sdk = { app: aSdk.app, db, auth: aSdk.auth, authMod: aSdk.authMod, fsMod };

        if (currentUser && !isStudentPracticeUrl()) {
          if (isAdmin(currentUser)) {
            attachRealtimeListeners();
            attachAdminUsersListener();
          } else {
            attachMyAccessListener(currentUser);
          }
        }
        emit();
      } catch (err) {
        initPromise = null;
        status = 'error';
        accessStatus = 'error';
        lastError = err && err.message ? err.message : String(err);
        console.warn('Không khởi tạo được Firebase Cloud Bank:', lastError);
        emit();
      }
      return getStatus();
    })();
    return initPromise;
  }

  function showBrowserSignInFallbackModal(reasonMsg) {
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
    }
    const esc = (s) => (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml)
      ? ExamApp.MathRenderer.escapeHtml(s)
      : String(s || '');
    const html = `
      <div style="font-size:13.5px;line-height:1.55;color:#1e293b;">
        <p style="margin-top:0;">${esc(reasonMsg || 'Trình duyệt hiện tại đang chặn cửa sổ đăng nhập Google (popup) hoặc đang chạy trong khung xem trước nhúng.')}</p>
        <p>Thầy cô vui lòng bấm nút dưới đây để mở trực tiếp trên trình duyệt ngoài và đăng nhập bằng tài khoản Google:</p>
        <div style="margin:14px 0;text-align:center;">
          <a href="${esc(standaloneUrl.toString())}" target="_blank" rel="noopener noreferrer" class="btn btn-primary" style="text-decoration:none;">
            🌐 Open in Browser to Sign In (Mở trên trình duyệt)
          </a>
        </div>
        <p style="font-size:12px;color:#64748b;margin-bottom:0;">Lưu ý: Nếu vừa cấu hình tên miền mới, Firebase có thể cần tối đa 60 giây để đồng bộ — vui lòng tải lại trang rồi thử lại.</p>
      </div>
    `;
    if (ExamApp.App && typeof ExamApp.App.openModal === 'function') {
      ExamApp.App.openModal(
        'Đăng nhập Google cho Ngân hàng câu hỏi dùng chung',
        html,
        '<button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Đóng</button>'
      );
    }
  }

  async function signIn() {
    if (!isHttpProtocol()) {
      if (ExamApp.App) {
        ExamApp.App.showToast('Tính năng Ngân hàng câu hỏi dùng chung chỉ hoạt động khi mở qua web (HTTPS / localhost).', 'warn');
      }
      return null;
    }

    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return null;
    }

    if (window.self !== window.top) {
      showBrowserSignInFallbackModal('Ứng dụng đang chạy trong khung xem trước nhúng (iframe), không thể mở popup đăng nhập Google trực tiếp.');
      return null;
    }

    // Khởi chạy tải Firestore ngầm song song trong lúc mở popup Gmail — không bắt người dùng chờ firebase-firestore.js (~380 KB)
    const firestoreWarmup = init().catch(() => {});
    const aSdk = authSdk || await initAuthOnly();
    if (!aSdk || !aSdk.authMod) {
      throw new Error(lastError || 'Chưa kết nối được dịch vụ Firebase Auth.');
    }

    try {
      const provider = new aSdk.authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await aSdk.authMod.signInWithPopup(aSdk.auth, provider);
      if (!cred.user || cred.user.emailVerified !== true || cred.user.isAnonymous === true) {
        await aSdk.authMod.signOut(aSdk.auth);
        throw new Error('Vui lòng đăng nhập bằng tài khoản Gmail/Google đã xác minh email.');
      }
      currentUser = cred.user;
      writeAuthHint(true);
      status = 'signed_in';
      lastError = '';
      if (!isStudentPracticeUrl()) {
        if (isAdmin(cred.user)) {
          accessStatus = 'approved';
          myAccessRecord = {
            uid: cred.user.uid,
            email: String(cred.user.email || '').toLowerCase(),
            displayName: sanitizeAuthorName(cred.user),
            status: 'approved',
            role: 'admin'
          };
          emit();
          firestoreWarmup.then(() => {
            if (sdk && currentUser && currentUser.uid === cred.user.uid && isAdmin(currentUser)) {
              attachRealtimeListeners();
              attachAdminUsersListener();
            }
          });
        } else {
          accessStatus = 'checking';
          emit();
          firestoreWarmup.then(() => {
            if (sdk && currentUser && currentUser.uid === cred.user.uid) {
              attachMyAccessListener(cred.user);
            }
          });
        }
      } else {
        accessStatus = 'student';
        emit();
      }
      return cred.user;
    } catch (err) {
      const code = err && err.code ? err.code : '';
      if (['auth/popup-blocked', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/unauthorized-domain'].includes(code)) {
        const msg = code === 'auth/unauthorized-domain'
          ? `Tên miền ${window.location.hostname} chưa được kích hoạt hoặc đang đồng bộ quyền đăng nhập Firebase (${code}).`
          : `Không hoàn tất được cửa sổ đăng nhập Google (${code}).`;
        showBrowserSignInFallbackModal(msg);
        return null;
      }
      lastError = err && err.message ? err.message : String(err);
      emit();
      throw err;
    }
  }

  async function signOut() {
    const activeAuth = (sdk && sdk.authMod) ? sdk : authSdk;
    if (!activeAuth || !activeAuth.authMod) return;
    didFlushPendingThisSession = false;
    writeAuthHint(false);
    inviteCheckCache = { email: '', promise: null, result: null };
    detachAllListeners();
    await activeAuth.authMod.signOut(activeAuth.auth);
    currentUser = null;
    cloudDocsById = new Map();
    olderCloudDocsById = new Map();
    cloudSigSet = new Set();
    recentBatches = [];
    cloudProfilesList = [];
    myAccessRecord = null;
    allUserAccessList = [];
    status = 'ready';
    accessStatus = 'signed_out';
    if (ExamApp.Store && typeof ExamApp.Store.syncCloudQuestions === 'function') {
      ExamApp.Store.syncCloudQuestions([]);
    }
    emit();
  }

  // ================= KIỂM TRA TRÙNG & PHÂN LOẠI TRƯỚC KHI ĐỒNG BỘ KHO DÙNG CHUNG =================
  function resolveCurriculumUnit(subject, grade, unitId) {
    if (!unitId || !ExamApp.Store || typeof ExamApp.Store.getCurriculumBySubjectGrade !== 'function') return null;
    const chaps = ExamApp.Store.getCurriculumBySubjectGrade(subject, Number(grade)) || [];
    for (const ch of chaps) {
      const units = Array.isArray(ch && ch.units) ? ch.units : [];
      for (const u of units) {
        if (u && u.id === unitId) {
          return {
            chapterId: ch.id || '',
            chapterName: ch.name || '',
            unitId: u.id,
            unitName: u.name || ''
          };
        }
      }
    }
    return null;
  }

  function autoClassifyQuestionForSharedBank(rawQ) {
    const base = rawQ ? Object.assign({}, rawQ) : {};
    const subj = VALID_SUBJECTS.has(base.subject) ? base.subject : 'math';
    let grade = parseInt(base.grade, 10);
    if (isNaN(grade) || grade < 6 || grade > 12) grade = 12;
    const qtype = VALID_TYPES.has(base.type) ? base.type : 'mcq';
    base.subject = subj;
    base.grade = grade;
    base.type = qtype;
    base.approvalStatus = 'approved';

    let unitInfo = resolveCurriculumUnit(subj, grade, base.unitId);
    const hasValidLevel = VALID_LEVELS.has(base.level);
    const hasComp = Boolean(String(base.competency || '').trim());
    const tfNeedsMeta = qtype === 'tf' && Array.isArray(base.tfItems)
      && base.tfItems.some(it => !it || !VALID_LEVELS.has(it.level) || !String(it.competency || '').trim());

    let autoClassified = false;
    if ((!unitInfo || !base.chapterId || !hasValidLevel || !hasComp || tfNeedsMeta)
      && ExamApp.ExamImporter && typeof ExamApp.ExamImporter.classifyQuestionsOffline === 'function'
      && String(base.content || '').trim()) {
      try {
        const fakeProf = { meta: { subject: subj, grade, semester: 'all', itTrack: 'ICT' } };
        const resArr = ExamApp.ExamImporter.classifyQuestionsOffline([base], fakeProf);
        const cls = Array.isArray(resArr) && resArr[0] ? resArr[0] : null;
        if (cls) {
          if (!unitInfo && cls.unitId && cls.unitId !== 'custom_u1') {
            base.chapterId = cls.chapterId || base.chapterId || '';
            base.unitId = cls.unitId;
            unitInfo = resolveCurriculumUnit(subj, grade, base.unitId) || {
              chapterId: cls.chapterId || '',
              chapterName: cls.chapterName || '',
              unitId: cls.unitId,
              unitName: cls.unitName || ''
            };
            autoClassified = true;
          } else if (unitInfo && !base.chapterId && unitInfo.chapterId) {
            base.chapterId = unitInfo.chapterId;
            autoClassified = true;
          }
          if (!hasValidLevel && VALID_LEVELS.has(cls.level)) {
            base.level = cls.level;
            autoClassified = true;
          }
          if (!hasComp && cls.competency) {
            base.competency = cls.competency;
            autoClassified = true;
          }
          if (qtype === 'tf' && Array.isArray(cls.tfItems) && cls.tfItems.length === 4 && tfNeedsMeta) {
            base.tfItems = cls.tfItems;
            autoClassified = true;
          }
        }
      } catch (e) {}
    }

    if (!VALID_LEVELS.has(base.level)) {
      base.level = 'hieu';
      autoClassified = true;
    }
    if (!String(base.competency || '').trim() && ExamApp.Presets && typeof ExamApp.Presets.getDefaultCompCode === 'function') {
      base.competency = ExamApp.Presets.getDefaultCompCode(subj);
      autoClassified = true;
    }
    if (unitInfo && !base.chapterId && unitInfo.chapterId) {
      base.chapterId = unitInfo.chapterId;
    }

    return { prepared: base, autoClassified, unitInfo };
  }

  function findSharedBankDuplicate(q, extraPool, minSim) {
    if (!q || !String(q.content || '').trim()) return null;
    const threshold = typeof minSim === 'number' ? minSim : 0.80;
    const candSubj = VALID_SUBJECTS.has(q.subject) ? q.subject : 'math';
    const candType = VALID_TYPES.has(q.type) ? q.type : 'mcq';
    const candSig = computeLocalSig(Object.assign({}, q, { subject: candSubj, type: candType }));
    const simFn = (ExamApp.Store && typeof ExamApp.Store.computeQuestionSimilarity === 'function')
      ? ExamApp.Store.computeQuestionSimilarity
      : null;

    let bestMatch = null;
    let bestSim = 0;
    let bestScope = 'shared';

    const checkList = (iterable, scopeTag) => {
      if (!iterable) return;
      for (const refQ of iterable) {
        if (!refQ || !refQ.content) continue;
        if (q.id && refQ.id && q.id === refQ.id) continue;
        const refSubj = VALID_SUBJECTS.has(refQ.subject) ? refQ.subject : 'math';
        const refType = VALID_TYPES.has(refQ.type) ? refQ.type : 'mcq';
        const refSig = computeLocalSig(Object.assign({}, refQ, { subject: refSubj, type: refType }));
        if (refSig === candSig) {
          bestMatch = refQ;
          bestSim = 1;
          bestScope = scopeTag;
          return true;
        }
        if (simFn && refSubj === candSubj && refType === candType) {
          const sim = simFn(q, refQ);
          if (sim >= threshold && sim > bestSim) {
            bestSim = sim;
            bestMatch = refQ;
            bestScope = scopeTag;
          }
        }
      }
      return false;
    };

    let hitExactShared = checkList(cloudDocsById.values(), 'shared');
    if (!hitExactShared && ExamApp.Store && typeof ExamApp.Store.getState === 'function') {
      const storeBank = ExamApp.Store.getState().questionBank || [];
      const cachedShared = storeBank.filter(x => x && x._source === 'cloud' && (!x.id || !cloudDocsById.has(x.id)));
      if (cachedShared.length > 0) {
        hitExactShared = checkList(cachedShared, 'shared');
      }
    }
    if (!hitExactShared && Array.isArray(extraPool) && extraPool.length > 0) {
      checkList(extraPool, 'batch');
    }

    if (!bestMatch) return null;
    const pct = Math.round(bestSim * 100);
    const scopeLbl = bestScope === 'batch' ? 'trong cùng đợt đồng bộ' : 'trong Ngân hàng dùng chung';
    return {
      match: bestMatch,
      similarity: bestSim,
      scope: bestScope,
      reason: bestSim >= 0.999 ? `Trùng hoàn toàn (100%) ${scopeLbl}` : `Trùng nội dung (${pct}%) ${scopeLbl}`
    };
  }

  function checkSubjPerm(s) {
    return (ExamApp.CloudBank && typeof ExamApp.CloudBank.isSubjectAllowed === 'function')
      ? ExamApp.CloudBank.isSubjectAllowed(s)
      : isSubjectAllowed(s);
  }

  function checkGradePerm(g) {
    return (ExamApp.CloudBank && typeof ExamApp.CloudBank.isGradeAllowed === 'function')
      ? ExamApp.CloudBank.isGradeAllowed(g)
      : isGradeAllowed(g);
  }

  function getUnsyncedLocalQuestions(opts) {
    if (!ExamApp.Store) return [];
    const userAuthoredOnly = Boolean(opts && opts.userAuthoredOnly);
    const bank = ExamApp.Store.getState().questionBank || [];
    return bank.filter(q => {
      if (!q || q._source === 'cloud' || !String(q.content || '').trim()) return false;
      if (userAuthoredOnly && q._source === 'seed' && q._localModified !== true) return false;
      if (cloudSigSet.size > 0 && cloudSigSet.has(computeLocalSig(q))) return false;
      const s = VALID_SUBJECTS.has(q.subject) ? q.subject : 'math';
      let gr = parseInt(q.grade, 10);
      if (isNaN(gr) || gr < 6 || gr > 12) gr = 12;
      return checkSubjPerm(s) && checkGradePerm(gr);
    });
  }

  function inspectQuestionsForSharedSync(questions, opts) {
    const o = opts || {};
    const minSim = typeof o.minSimilarity === 'number' ? o.minSimilarity : 0.80;
    const sourceList = Array.isArray(questions) ? questions : getUnsyncedLocalQuestions();
    const acceptedPool = [];
    const items = [];
    const summary = {
      total: sourceList.length,
      ready: 0,
      duplicate: 0,
      blocked: 0,
      invalid: 0,
      autoClassified: 0,
      withWarnings: 0
    };

    sourceList.forEach((rawQ, idx) => {
      if (!rawQ || !String(rawQ.content || '').trim()) {
        summary.invalid++;
        items.push({
          index: idx,
          original: rawQ,
          prepared: rawQ || {},
          status: 'invalid',
          selected: false,
          autoClassified: false,
          chapterName: '',
          unitName: '',
          duplicateOf: null,
          issues: ['Thiếu nội dung câu hỏi']
        });
        return;
      }

      const { prepared, autoClassified, unitInfo } = autoClassifyQuestionForSharedBank(rawQ);
      const issues = [];
      if (!checkSubjPerm(prepared.subject) || !checkGradePerm(prepared.grade)) {
        summary.blocked++;
        const sLbl = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getAllowedSubjectsLabel === 'function')
          ? ExamApp.CloudBank.getAllowedSubjectsLabel()
          : getAllowedSubjectsLabel();
        const lLbl = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getAllowedLevelsLabel === 'function')
          ? ExamApp.CloudBank.getAllowedLevelsLabel()
          : getAllowedLevelsLabel();
        items.push({
          index: idx,
          original: rawQ,
          prepared,
          status: 'blocked',
          selected: false,
          autoClassified,
          chapterName: unitInfo ? unitInfo.chapterName : '',
          unitName: unitInfo ? unitInfo.unitName : '',
          duplicateOf: null,
          issues: [`Ngoài phạm vi phân quyền (${sLbl} · ${lLbl})`]
        });
        return;
      }

      if (!unitInfo) issues.push('Chưa gắn đúng Bài học theo chương trình');
      if (prepared.type === 'mcq') {
        const optsArr = Array.isArray(prepared.options) ? prepared.options : [];
        if (optsArr.filter(x => String(x || '').trim()).length < 4) issues.push('Trắc nghiệm còn thiếu phương án A–D');
        if (!/^[A-D]$/i.test(String(prepared.answer || '').trim())) issues.push('Chưa rõ đáp án đúng A–D');
      } else if (prepared.type === 'tf') {
        const tfArr = Array.isArray(prepared.tfItems) ? prepared.tfItems : [];
        if (tfArr.length < 4 || tfArr.some(it => !it || !String(it.text || '').trim())) issues.push('Câu Đúng–Sai chưa đủ 4 ý a–d');
      } else if (prepared.type === 'short') {
        if (!String(prepared.answer || '').trim()) issues.push('Câu Trả lời ngắn chưa có đáp án');
      }

      const dupHit = findSharedBankDuplicate(prepared, acceptedPool, minSim);
      if (dupHit) {
        summary.duplicate++;
        items.push({
          index: idx,
          original: rawQ,
          prepared,
          status: 'duplicate',
          selected: false,
          autoClassified,
          chapterName: unitInfo ? unitInfo.chapterName : '',
          unitName: unitInfo ? unitInfo.unitName : '',
          duplicateOf: {
            id: dupHit.match.id || '',
            content: safeStr(dupHit.match.content || '', 260),
            authorName: dupHit.match.authorName || '',
            similarity: dupHit.similarity,
            reason: dupHit.reason
          },
          issues
        });
        return;
      }

      if (autoClassified) summary.autoClassified++;
      if (issues.length > 0) summary.withWarnings++;
      summary.ready++;
      acceptedPool.push(prepared);
      items.push({
        index: idx,
        original: rawQ,
        prepared,
        status: 'ready',
        selected: true,
        autoClassified,
        chapterName: unitInfo ? unitInfo.chapterName : '',
        unitName: unitInfo ? unitInfo.unitName : '',
        duplicateOf: null,
        issues
      });
    });

    return { items, summary };
  }

  function sanitizeAndNormalizeQuestionOffline(q) {
    if (!q || typeof q !== 'object') return false;
    const norm = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
      ? ExamApp.MathRenderer.normalizeSgkMathText
      : (v => String(v === undefined || v === null ? '' : v));
    let changed = false;
    const fixStr = (val) => {
      const prev = String(val === undefined || val === null ? '' : val);
      if (!prev.trim()) return prev;
      const next = norm(prev);
      if (next !== prev) changed = true;
      return next;
    };

    q.content = fixStr(q.content);
    if (q.solution) q.solution = fixStr(q.solution);

    if (q.type === 'mcq') {
      if (Array.isArray(q.options)) {
        q.options = q.options.map(opt => {
          const stripped = String(opt || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
          if (stripped !== String(opt || '').trim()) changed = true;
          return fixStr(stripped);
        });
      }
      const cleanAns = String(q.answer || 'A').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1) || 'A';
      if (cleanAns !== q.answer) {
        q.answer = cleanAns;
        changed = true;
      }
    } else if (q.type === 'tf' && Array.isArray(q.tfItems)) {
      q.tfItems = q.tfItems.map(it => {
        const rawTxt = String((it && it.text) || '');
        const stripped = rawTxt.replace(/^\s*[a-d][\.\)\:]\s+/i, '').trim();
        const fixedTxt = fixStr(stripped);
        const boolCorrect = Boolean(it && it.correct);
        if (fixedTxt !== rawTxt || (it && it.correct !== boolCorrect)) changed = true;
        return Object.assign({}, it, { text: fixedTxt, correct: boolCorrect });
      });
    } else if (q.type === 'short' && q.answer !== undefined && q.answer !== null) {
      q.answer = fixStr(q.answer);
    } else if (q.type === 'essay' && Array.isArray(q.rubric)) {
      q.rubric = q.rubric.map(r => {
        const fixedStep = fixStr(r && r.step);
        return Object.assign({}, r, { step: fixedStep });
      });
    }
    return changed;
  }

  function validateQuestionStrictForSharedBank(q, aiInvalidReason) {
    if (!q || typeof q !== 'object') return { ok: false, reason: 'Dữ liệu câu hỏi rỗng' };
    if (aiInvalidReason) return { ok: false, reason: String(aiInvalidReason) };
    const content = String(q.content || '').trim();
    if (content.length < 8) return { ok: false, reason: 'Nội dung câu hỏi quá ngắn hoặc bị trống' };
    if (!VALID_SUBJECTS.has(q.subject || 'math')) return { ok: false, reason: 'Môn học không hợp lệ' };
    const gr = parseInt(q.grade, 10);
    if (isNaN(gr) || gr < 6 || gr > 12) return { ok: false, reason: 'Khối lớp không hợp lệ' };
    const t = String(q.type || 'mcq');
    if (!['mcq', 'tf', 'short', 'essay'].includes(t)) return { ok: false, reason: 'Dạng câu hỏi không hợp lệ' };

    // Kiểm tra dấu $ công thức toán học chưa đóng mở cặp sau khi đã chuẩn hóa
    const dollarStripped = content.replace(/\\\$/g, '').replace(/\$\$/g, '');
    const dollarCount = (dollarStripped.match(/\$/g) || []).length;
    if (dollarCount % 2 !== 0) {
      return { ok: false, reason: 'Công thức toán học bị lỗi cú pháp (thiếu dấu $ đóng/mở)' };
    }

    if (t === 'mcq') {
      if (!Array.isArray(q.options) || q.options.length !== 4) {
        return { ok: false, reason: 'Câu trắc nghiệm không đủ 4 phương án A, B, C, D' };
      }
      const cleanOpts = q.options.map(o => String(o || '').trim());
      if (cleanOpts.some(o => !o)) {
        return { ok: false, reason: 'Câu trắc nghiệm có phương án bị trống' };
      }
      const uniqOpts = new Set(cleanOpts.map(o => o.toLowerCase().replace(/\s+/g, ' ')));
      if (uniqOpts.size < 3) {
        return { ok: false, reason: 'Các phương án trắc nghiệm bị trùng lặp nhau' };
      }
      const ans = String(q.answer || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(ans)) {
        return { ok: false, reason: 'Câu trắc nghiệm thiếu hoặc sai định dạng đáp án (A/B/C/D)' };
      }
    } else if (t === 'tf') {
      if (!Array.isArray(q.tfItems) || q.tfItems.length !== 4) {
        return { ok: false, reason: 'Câu Đúng – Sai không đủ 4 mệnh đề a, b, c, d' };
      }
      if (q.tfItems.some(it => !it || !String(it.text || '').trim())) {
        return { ok: false, reason: 'Câu Đúng – Sai có mệnh đề bị trống' };
      }
    } else if (t === 'short') {
      const ans = String(q.answer || '').trim();
      if (!ans) return { ok: false, reason: 'Câu Trả lời ngắn thiếu đáp số' };
      if (ans.length > 120) return { ok: false, reason: 'Đáp số câu Trả lời ngắn không hợp lệ (quá dài)' };
    } else if (t === 'essay') {
      const hasSol = String(q.solution || '').trim().length >= 5;
      const hasRubric = Array.isArray(q.rubric) && q.rubric.some(r => r && String(r.step || '').trim());
      if (!hasSol && !hasRubric) {
        return { ok: false, reason: 'Câu Tự luận thiếu cả lời giải lẫn hướng dẫn chấm' };
      }
    }

    return { ok: true, reason: '' };
  }

  // Bước 4 trước khi đẩy lên kho dùng chung: AI phân loại câu chưa rõ bài + kiểm tra tính đúng/sai SGK & tự sửa nếu sửa được
  async function autoReviewAndFixBatchWithAI(entries) {
    if (!Array.isArray(entries) || entries.length === 0) return 0;
    if (!ExamApp.GeminiAI || typeof ExamApp.GeminiAI.hasValidSharedKey !== 'function' || !ExamApp.GeminiAI.hasValidSharedKey()) {
      return 0;
    }

    let fixedTotal = 0;

    // 4a. Phân loại bằng AI cho các câu vẫn chưa xác định được Chương / Bài học
    if (typeof ExamApp.GeminiAI.classifyQuestionLevels === 'function') {
      const unclassified = entries.filter(e => e && e.prepared && (!e.prepared.unitId || !e.prepared.chapterId || e.prepared._needsClassify));
      for (let i = 0; i < unclassified.length && i < 30; i += 15) {
        const chunk = unclassified.slice(i, i + 15);
        try {
          const clsInput = chunk.map((e, idx) => Object.assign({}, e.prepared, { id: e.prepared.id || `cls_${i}_${idx}` }));
          const firstQ = clsInput[0] || {};
          const clsRes = await ExamApp.GeminiAI.classifyQuestionLevels(clsInput, firstQ.subject || 'math', Number(firstQ.grade) || 12);
          if (Array.isArray(clsRes)) {
            const byId = new Map(clsRes.filter(r => r && r.id).map(r => [String(r.id), r]));
            chunk.forEach((entry, idx) => {
              const idKey = String(entry.prepared.id || `cls_${i}_${idx}`);
              const hit = byId.get(idKey);
              if (!hit) return;
              const p = entry.prepared;
              const orig = entry.original;
              if (hit.subject && VALID_SUBJECTS.has(hit.subject)) {
                p.subject = hit.subject;
                if (orig && typeof orig === 'object') orig.subject = hit.subject;
              }
              if (hit.grade >= 6 && hit.grade <= 12) {
                p.grade = Number(hit.grade);
                if (orig && typeof orig === 'object') orig.grade = Number(hit.grade);
              }
              if (hit.chapterId) {
                p.chapterId = hit.chapterId;
                if (orig && typeof orig === 'object') orig.chapterId = hit.chapterId;
              }
              if (hit.unitId) {
                p.unitId = hit.unitId;
                if (orig && typeof orig === 'object') orig.unitId = hit.unitId;
              }
              if (hit.level && VALID_LEVELS.has(hit.level)) {
                p.level = hit.level;
                if (orig && typeof orig === 'object') orig.level = hit.level;
              }
              delete p._needsClassify;
              if (orig && typeof orig === 'object') delete orig._needsClassify;
            });
          }
        } catch (clsErr) {
          console.warn('Pre-upload AI classification skipped:', clsErr && clsErr.message ? clsErr.message : clsErr);
        }
      }
    }

    // 4b. Kiểm tra tính đúng/sai chuyên môn SGK KNTT & tự sửa lỗi (nếu sai nghiêm trọng không thể sửa -> gắn cờ _aiInvalidReason để xóa luôn)
    const auditPool = entries.slice(0, 24);
    if (typeof ExamApp.GeminiAI.auditAndFixBankQuestions === 'function') {
      const payload = auditPool.map((e, idx) => {
        const tmpId = (e.prepared && e.prepared.id) || `sync_audit_${idx}`;
        e._aiTmpId = tmpId;
        return Object.assign({}, e.prepared, { id: tmpId });
      });
      try {
        const auditResults = await ExamApp.GeminiAI.auditAndFixBankQuestions(payload, null, { batchSize: 8 });
        if (Array.isArray(auditResults)) {
          const byId = new Map(auditResults.filter(r => r && r.id).map(r => [String(r.id), r]));
          auditPool.forEach(entry => {
            const r = byId.get(String(entry._aiTmpId));
            if (!r) return;
            const p = entry.prepared;
            const orig = entry.original;
            if (r.status === 'needs_fix' && r.fixed && typeof r.fixed === 'object') {
              const fix = r.fixed;
              let entryChanged = false;
              const applyField = (k, val) => {
                if (val === undefined || val === null) return;
                if (JSON.stringify(p[k]) !== JSON.stringify(val)) {
                  p[k] = val;
                  if (orig && typeof orig === 'object') orig[k] = val;
                  entryChanged = true;
                }
              };
              if (typeof fix.content === 'string' && fix.content.trim()) applyField('content', fix.content.trim());
              if (typeof fix.solution === 'string' && fix.solution.trim()) applyField('solution', fix.solution.trim());
              if (p.type === 'mcq') {
                if (Array.isArray(fix.options) && fix.options.length === 4) applyField('options', fix.options.map(x => String(x || '').trim()));
                if (typeof fix.answer === 'string' && /^[A-D]$/i.test(fix.answer.trim())) applyField('answer', fix.answer.trim().toUpperCase());
              } else if (p.type === 'tf' && Array.isArray(fix.tfItems) && fix.tfItems.length === 4) {
                applyField('tfItems', fix.tfItems.map((it, ii) => Object.assign({}, (p.tfItems && p.tfItems[ii]) || {}, {
                  text: String((it && it.text) || '').trim(),
                  correct: Boolean(it && it.correct)
                })));
              } else if (p.type === 'short' && fix.answer !== undefined && String(fix.answer).trim()) {
                applyField('answer', String(fix.answer).trim());
              } else if (p.type === 'essay' && Array.isArray(fix.rubric) && fix.rubric.length > 0) {
                applyField('rubric', fix.rubric);
              }
              if (fix.svg) {
                applyField('svg', fix.svg);
                applyField('imageDataUrl', '');
              }
              if (entryChanged) {
                sanitizeAndNormalizeQuestionOffline(p);
                if (orig && typeof orig === 'object') sanitizeAndNormalizeQuestionOffline(orig);
                entry.aiFixed = true;
                fixedTotal++;
              }
            } else if (r.knowledgeScope === 'unverified' || r.sgkAligned === false || (r.status === 'needs_fix' && r.severity === 'major' && !r.fixed)) {
              entry._aiInvalidReason = (Array.isArray(r.issues) && r.issues[0]) || 'AI kiểm tra phát hiện câu hỏi sai kiến thức/đáp án và không thể tự chỉnh sửa';
            }
          });
        }
      } catch (aiErr) {
        console.warn('Pre-upload AI scientific audit skipped:', aiErr && aiErr.message ? aiErr.message : aiErr);
      }
    }
    return fixedTotal;
  }

  async function uploadQuestions(questions, batchMeta) {
    if (!Array.isArray(questions) || questions.length === 0) {
      return { uploaded: 0, skipped: 0, duplicatesSkipped: 0, duplicatesDeleted: 0, invalidDeleted: 0, autoClassified: 0, autoFixed: 0, total: 0, batchId: '' };
    }
    await init();
    if (!sdk) throw new Error('Không thể kết nối Ngân hàng câu hỏi dùng chung (Firebase Firestore).');
    if (!currentUser || currentUser.emailVerified !== true || currentUser.isAnonymous === true) {
      const user = await signIn();
      if (!user) throw new Error('Đã hủy đăng nhập Google — câu hỏi vẫn được lưu cục bộ trên trình duyệt.');
    }
    if (!isApproved()) {
      throw new Error('Vui lòng đăng nhập Gmail và chọn môn dạy, khối THCS/THPT trước khi đồng bộ lên Ngân hàng câu hỏi dùng chung.');
    }

    const meta = batchMeta || {};
    const rawType = String(meta.fileType || 'manual').toLowerCase();
    const fileType = VALID_FILE_TYPES.has(rawType) ? rawType : 'manual';
    const sourceFile = sanitizeFileName(meta.fileName || 'manual-upload');
    const allowed = getAllowedSubjects();

    const filteredInput = questions.filter(q => {
      if (!q) return false;
      const s = VALID_SUBJECTS.has(q.subject) ? q.subject : 'math';
      let gr = parseInt(q.grade, 10);
      if (isNaN(gr) || gr < 6 || gr > 12) gr = 12;
      return isSubjectAllowed(s) && isGradeAllowed(gr);
    });
    const blockedCount = questions.length - filteredInput.length;
    if (filteredInput.length === 0) {
      throw new Error(`Tài khoản của thầy/cô chỉ được phân quyền môn ${getAllowedSubjectsLabel()} (${getAllowedLevelsLabel()}), không thể tải câu hỏi ngoài phạm vi này lên Ngân hàng câu hỏi dùng chung.`);
    }

    // Nếu người dùng bị giới hạn môn và có nhiều môn khác nhau (VD: Toán + Tin), tách lô theo từng môn để không ghi subject:'mixed'
    const distinctInputSubjs = Array.from(new Set(filteredInput.map(q => (VALID_SUBJECTS.has(q.subject) ? q.subject : 'math'))));
    if (allowed !== null && distinctInputSubjs.length > 1) {
      let totalUploaded = 0;
      let totalSkipped = blockedCount;
      let totalDupSkipped = 0;
      let totalDupDeleted = 0;
      let totalInvalidDeleted = 0;
      let totalAutoCls = 0;
      let totalAutoFixed = 0;
      let lastBatchId = '';
      for (const sCode of distinctInputSubjs) {
        const subQs = filteredInput.filter(q => (VALID_SUBJECTS.has(q.subject) ? q.subject : 'math') === sCode);
        const subRes = await uploadQuestions(subQs, Object.assign({}, meta, { subject: sCode }));
        totalUploaded += (subRes && subRes.uploaded) || 0;
        totalSkipped += (subRes && subRes.skipped) || 0;
        totalDupSkipped += (subRes && subRes.duplicatesSkipped) || 0;
        totalDupDeleted += (subRes && subRes.duplicatesDeleted) || 0;
        totalInvalidDeleted += (subRes && subRes.invalidDeleted) || 0;
        totalAutoCls += (subRes && subRes.autoClassified) || 0;
        totalAutoFixed += (subRes && subRes.autoFixed) || 0;
        if (subRes && subRes.batchId) lastBatchId = subRes.batchId;
      }
      return {
        uploaded: totalUploaded,
        skipped: totalSkipped,
        duplicatesSkipped: totalDupSkipped,
        duplicatesDeleted: totalDupDeleted,
        invalidDeleted: totalInvalidDeleted,
        autoClassified: totalAutoCls,
        autoFixed: totalAutoFixed,
        total: questions.length,
        batchId: lastBatchId
      };
    }

    const batchId = sanitizeDocId(`batch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, 'batch');
    const seenBatchSigs = new Set();
    const acceptedEntries = [];
    const acceptedPrepared = [];
    let skipped = blockedCount;
    let duplicatesSkipped = 0;
    let duplicatesDeleted = 0;
    let invalidDeleted = 0;
    let autoClassifiedCount = 0;
    let autoFixedCount = 0;
    let localMutated = false;

    const autoDeleteDuplicateLocal = (origQ, keepId) => {
      if (!origQ || origQ._source === 'cloud' || !origQ.id) return;
      if (!ExamApp.Store || typeof ExamApp.Store.deleteQuestion !== 'function') return;
      const exists = ExamApp.Store.getQuestionById ? ExamApp.Store.getQuestionById(origQ.id) : null;
      if (exists && exists._source !== 'cloud') {
        ExamApp.Store.deleteQuestion(origQ.id, {
          replaceWithId: (keepId && keepId !== origQ.id) ? keepId : '',
          skipSave: true,
          skipEmit: true
        });
        duplicatesDeleted++;
        localMutated = true;
      }
    };

    const autoDeleteInvalidLocal = (origQ) => {
      if (!origQ || origQ._source === 'cloud' || !origQ.id) return;
      if (!ExamApp.Store || typeof ExamApp.Store.deleteQuestion !== 'function') return;
      const exists = ExamApp.Store.getQuestionById ? ExamApp.Store.getQuestionById(origQ.id) : null;
      if (exists && exists._source !== 'cloud') {
        ExamApp.Store.deleteQuestion(origQ.id, {
          skipSave: true,
          skipEmit: true
        });
        invalidDeleted++;
        localMutated = true;
      }
    };

    for (const q of filteredInput) {
      // 1. Tự động kiểm tra & phân loại đúng Bài học, Chương, Mức độ, Mã năng lực trước khi đồng bộ
      const { prepared, autoClassified } = autoClassifyQuestionForSharedBank(q);
      if (autoClassified) {
        autoClassifiedCount++;
        if (q && typeof q === 'object') {
          if (!q.chapterId && prepared.chapterId) q.chapterId = prepared.chapterId;
          if (!q.unitId && prepared.unitId) q.unitId = prepared.unitId;
          if (!VALID_LEVELS.has(q.level)) q.level = prepared.level;
          if (!q.competency && prepared.competency) q.competency = prepared.competency;
          localMutated = true;
        }
      }

      // 2. Tự động chuẩn hóa công thức toán học / SGK & cấu trúc đáp án
      const fixedOffline = sanitizeAndNormalizeQuestionOffline(prepared);
      if (fixedOffline) {
        autoFixedCount++;
        if (q && typeof q === 'object') {
          sanitizeAndNormalizeQuestionOffline(q);
          localMutated = true;
        }
      }

      // 3. Kiểm tra trùng sâu (khớp chính xác 100% hoặc độ tương đồng >= 80%) — CÂU TRÙNG XÓA LUÔN BẢN CỤC BỘ (CHỪA LẠI BẢN GỐC)
      if (!q._allowDuplicate) {
        const dupHit = findSharedBankDuplicate(prepared, acceptedPrepared, 0.80);
        if (dupHit) {
          skipped++;
          duplicatesSkipped++;
          autoDeleteDuplicateLocal(q, dupHit.id || '');
          continue;
        }
      }

      const prelimSig = computeLocalSig(prepared);
      if (!q._allowDuplicate && (cloudSigSet.has(prelimSig) || seenBatchSigs.has(prelimSig))) {
        skipped++;
        duplicatesSkipped++;
        autoDeleteDuplicateLocal(q, '');
        continue;
      }
      seenBatchSigs.add(prelimSig);
      acceptedPrepared.push(prepared);
      acceptedEntries.push({ original: q, prepared });
    }

    // 4. AI phân loại câu chưa rõ bài + kiểm tra tính đúng/sai khoa học, đáp án & công thức toán (tự sửa nếu sửa được)
    if (acceptedEntries.length > 0 && meta.skipAiReview !== true) {
      const aiFixed = await autoReviewAndFixBatchWithAI(acceptedEntries);
      if (aiFixed > 0) {
        autoFixedCount += aiFixed;
        localMutated = true;
      }
    }

    // 5. Kiểm duyệt chặt cuối cùng: câu nào KHÔNG THỎA MÃN tính đúng/sai, thiếu đáp án hoặc lỗi cấu trúc -> XÓA LUÔN
    const toWrite = [];
    const finalSigs = new Set();
    for (const entry of acceptedEntries) {
      const verdict = validateQuestionStrictForSharedBank(entry.prepared, entry._aiInvalidReason);
      if (!verdict.ok) {
        skipped++;
        autoDeleteInvalidLocal(entry.original);
        continue;
      }
      const built = await buildCreateQuestionPayload(entry.prepared, currentUser, {
        batchId,
        sourceFile
      });
      if (!built) {
        skipped++;
        autoDeleteInvalidLocal(entry.original);
        continue;
      }
      if (!entry.original._allowDuplicate && (cloudSigSet.has(built.sig) || finalSigs.has(built.sig))) {
        skipped++;
        duplicatesSkipped++;
        autoDeleteDuplicateLocal(entry.original, '');
        continue;
      }
      finalSigs.add(built.sig);
      built.original = entry.original;
      toWrite.push(built);
    }

    if (localMutated && ExamApp.Store && typeof ExamApp.Store.save === 'function') {
      try { ExamApp.Store.save(); } catch (e) {}
      if ((duplicatesDeleted > 0 || invalidDeleted > 0) && typeof ExamApp.Store.emitBankChange === 'function') {
        try { ExamApp.Store.emitBankChange('delete'); } catch (e) {}
      }
    }

    const markUploadedLocally = (origQ, newCloudId) => {
      if (!origQ || typeof origQ !== 'object') return;
      delete origQ._localModified;
      delete origQ._localUpdatedAt;
      if (origQ._source !== 'cloud' && origQ.id && newCloudId && origQ.id !== newCloudId
        && ExamApp.Store && typeof ExamApp.Store.deleteQuestion === 'function') {
        ExamApp.Store.deleteQuestion(origQ.id, {
          replaceWithId: newCloudId,
          skipSave: true,
          skipEmit: true
        });
      } else {
        origQ._source = 'cloud';
      }
    };

    if (toWrite.length > 0) {
      const { db, fsMod } = sdk;
      const writeSubjs = Array.from(new Set(toWrite.map(x => x.payload.subject)));
      let subjMeta = writeSubjs.length === 1 ? writeSubjs[0] : 'mixed';
      if (meta.subject && VALID_SUBJECTS.has(meta.subject) && (allowed === null || isSubjectAllowed(meta.subject))) {
        subjMeta = meta.subject;
      } else if (allowed !== null && subjMeta === 'mixed') {
        subjMeta = writeSubjs[0] || getFirstAllowedSubject();
      }
      const writeGrades = Array.from(new Set(toWrite.map(x => x.payload.grade)));
      const grNum = parseInt(meta.grade, 10);
      const allowedLvlsNow = getAllowedLevels();
      const isDualOrAdminLvls = (allowedLvlsNow === null) || (allowedLvlsNow.includes('THCS') && allowedLvlsNow.includes('THPT'));
      let gradeMeta = 0;
      if (!isNaN(grNum) && grNum >= 6 && grNum <= 12 && isGradeAllowed(grNum)) {
        gradeMeta = grNum;
      } else if (writeGrades.length === 1 && isGradeAllowed(writeGrades[0])) {
        gradeMeta = writeGrades[0];
      } else if (!isDualOrAdminLvls) {
        gradeMeta = (writeGrades.length > 0 && isGradeAllowed(writeGrades[0]))
          ? writeGrades[0]
          : (allowedLvlsNow.includes('THCS') ? 8 : 12);
      }

      // Tạo bản ghi /import_batches TRƯỚC để rule xác thực quyền sở hữu batchId trên shared_questions khi tạo
      const batchRef = fsMod.doc(db, 'import_batches', batchId);
      const batchPayload = {
        id: batchId,
        fileName: sourceFile,
        fileType,
        subject: subjMeta,
        grade: gradeMeta,
        addedCount: Math.min(toWrite.length, 5000),
        skippedCount: Math.min(skipped, 5000),
        ownerId: currentUser.uid,
        authorName: sanitizeAuthorName(currentUser),
        createdAt: fsMod.serverTimestamp()
      };
      try {
        await fsMod.setDoc(batchRef, batchPayload);
      } catch (err) {
        throw handleFirestoreError(err, OperationType.CREATE, `import_batches/${batchId}`);
      }

      // Mỗi writeBatch giới hạn tối đa 20 lần gọi exists()/get() trong security rules -> chia lô 4 câu/batch (<= 8 get)
      // Nếu 1 lô gặp lỗi quyền/định dạng từ 1 câu cá biệt, tự động tách ghi từng câu và thử làm sạch trường tùy chọn để không bỏ sót câu nào
      const CHUNK = 4;
      let committedCount = 0;
      const failedItems = [];
      let lastWriteErr = null;

      for (let i = 0; i < toWrite.length; i += CHUNK) {
        const chunk = toWrite.slice(i, i + CHUNK);
        try {
          const batch = fsMod.writeBatch(db);
          chunk.forEach(({ docId, payload }) => {
            const ref = fsMod.doc(db, 'shared_questions', docId);
            batch.set(ref, payload);
          });
          await batch.commit();
          chunk.forEach(({ docId, original }) => markUploadedLocally(original, docId));
          committedCount += chunk.length;
        } catch (batchErr) {
          lastWriteErr = batchErr;
          for (const item of chunk) {
            const { docId, payload, original } = item;
            const ref = fsMod.doc(db, 'shared_questions', docId);
            try {
              await fsMod.setDoc(ref, payload);
              markUploadedLocally(original, docId);
              committedCount++;
            } catch (singleErr) {
              // Thử lại 1: bỏ SVG/ảnh nếu hình nhúng vi phạm luật kiểm tra chuỗi chặt trên Firestore
              let recovered = false;
              if (payload.svg || payload.imageDataUrl) {
                try {
                  const fallbackPayload = Object.assign({}, payload, {
                    svg: '',
                    imageDataUrl: '',
                    createdAt: fsMod.serverTimestamp(),
                    updatedAt: fsMod.serverTimestamp()
                  });
                  await fsMod.setDoc(ref, fallbackPayload);
                  markUploadedLocally(original, docId);
                  committedCount++;
                  recovered = true;
                } catch (retryErr) {
                  lastWriteErr = retryErr;
                }
              }
              // Thử lại 2: bản tối giản chuẩn 100% firestore.rules (loại bỏ mọi trường tùy chọn có thể dính ký tự điều khiển)
              if (!recovered) {
                try {
                  const cleanMinimal = {
                    id: docId,
                    contentHash: payload.contentHash,
                    subject: payload.subject,
                    grade: payload.grade,
                    chapterId: safeStr(payload.chapterId || '', 80),
                    unitId: safeStr(payload.unitId || '', 80),
                    type: payload.type,
                    level: payload.level,
                    competency: safeStr(payload.competency || '', 30),
                    content: safeStr(payload.content || '', 15000).trim(),
                    solution: safeStr(payload.solution || '', 15000),
                    svg: '',
                    imageDataUrl: '',
                    sourceFile: '',
                    batchId: payload.batchId || '',
                    approvalStatus: 'approved',
                    lastUsedLabel: '',
                    lastUsedAt: 0,
                    usedCount: 0,
                    ownerId: payload.ownerId,
                    authorName: payload.authorName,
                    createdAt: fsMod.serverTimestamp(),
                    updatedAt: fsMod.serverTimestamp()
                  };
                  if (payload.type === 'mcq') {
                    cleanMinimal.options = payload.options;
                    cleanMinimal.answer = payload.answer;
                  } else if (payload.type === 'tf') {
                    cleanMinimal.tfItems = payload.tfItems;
                    cleanMinimal.answer = '';
                  } else if (payload.type === 'short') {
                    cleanMinimal.answer = safeStr(payload.answer || '', 2000).trim();
                  } else {
                    cleanMinimal.answer = '';
                  }
                  await fsMod.setDoc(ref, cleanMinimal);
                  markUploadedLocally(original, docId);
                  committedCount++;
                  recovered = true;
                } catch (retryErr2) {
                  lastWriteErr = retryErr2;
                }
              }
              if (!recovered) {
                lastWriteErr = singleErr;
                const diag = `${payload.subject}/L${payload.grade}/${payload.type}` + (payload.svg ? '/svg' : '') + (payload.imageDataUrl ? '/img' : '');
                console.warn('Firestore shared_questions write failed for item:', docId, diag, singleErr);
                failedItems.push({
                  id: docId,
                  diag,
                  message: (singleErr && singleErr.message) ? singleErr.message : String(singleErr)
                });
              }
            }
          }
        }
      }

      if (committedCount > 0 && ExamApp.Store && typeof ExamApp.Store.save === 'function') {
        try { ExamApp.Store.save(); } catch (e) {}
      }

      if (committedCount === 0 && failedItems.length > 0) {
        fsMod.deleteDoc(batchRef).catch(() => {});
        const firstDiag = failedItems[0] ? ` [${failedItems[0].diag}]` : '';
        const errToReport = lastWriteErr || new Error('Không thể ghi câu hỏi lên Ngân hàng dùng chung.');
        throw handleFirestoreError(
          new Error(`${(errToReport && errToReport.message) ? errToReport.message : String(errToReport)}${firstDiag}`),
          OperationType.WRITE,
          'shared_questions'
        );
      }

      return {
        uploaded: committedCount,
        skipped: skipped + failedItems.length,
        duplicatesSkipped,
        duplicatesDeleted,
        invalidDeleted,
        failedCount: failedItems.length,
        failedItems,
        autoClassified: autoClassifiedCount,
        autoFixed: autoFixedCount,
        total: questions.length,
        batchId
      };
    }

    return {
      uploaded: 0,
      skipped,
      duplicatesSkipped,
      duplicatesDeleted,
      invalidDeleted,
      failedCount: 0,
      failedItems: [],
      autoClassified: autoClassifiedCount,
      autoFixed: autoFixedCount,
      total: questions.length,
      batchId
    };
  }

  async function upsertCloudQuestion(q) {
    if (!q || !currentUser || currentUser.emailVerified !== true || currentUser.isAnonymous === true || !isApproved() || !sdk) return false;
    const subj = VALID_SUBJECTS.has(q.subject) ? q.subject : 'math';
    let grCheck = parseInt(q.grade, 10);
    if (isNaN(grCheck) || grCheck < 6 || grCheck > 12) grCheck = 12;
    if (!isSubjectAllowed(subj) || !isGradeAllowed(grCheck)) return false;
    const isExistingCloud = q._source === 'cloud' && cloudDocsById.has(q.id);
    if (isExistingCloud && !canModifyQuestion(q)) {
      return false;
    }

    // Tự động phân loại bổ sung Bài học / Mức độ / Năng lực trước khi đồng bộ lên Ngân hàng dùng chung
    if (q._usageOnlyModified !== true) {
      const { prepared, autoClassified } = autoClassifyQuestionForSharedBank(q);
      if (autoClassified) {
        if (!q.chapterId && prepared.chapterId) q.chapterId = prepared.chapterId;
        if (!q.unitId && prepared.unitId) q.unitId = prepared.unitId;
        if (!VALID_LEVELS.has(q.level)) q.level = prepared.level;
        if (!q.competency && prepared.competency) q.competency = prepared.competency;
      }
      if (!isExistingCloud && !q._allowDuplicate) {
        const dup = findSharedBankDuplicate(q, null, 0.80);
        if (dup) {
          return false;
        }
      }
    }

    const { db, fsMod } = sdk;
    if (isExistingCloud) {
      // Nếu chỉ cập nhật lịch sử ra đề (không sửa nội dung câu hỏi), chỉ gửi các trường usage để giữ nguyên trạng thái đã duyệt chuẩn Tổ
      if (q._usageOnlyModified === true) {
        const usedAtNum = Number(q.lastUsedAt);
        const safeUsedAt = (!isNaN(usedAtNum) && usedAtNum >= 0 && usedAtNum <= 4102444800000) ? Math.floor(usedAtNum) : 0;
        const usedCntNum = Number(q.usedCount);
        const safeUsedCount = (!isNaN(usedCntNum) && usedCntNum >= 0 && usedCntNum <= 500) ? Math.floor(usedCntNum) : 0;
        try {
          await fsMod.updateDoc(fsMod.doc(db, 'shared_questions', q.id), {
            lastUsedLabel: safeStr(q.lastUsedLabel || '', 120),
            lastUsedAt: safeUsedAt,
            usedCount: safeUsedCount,
            updatedAt: fsMod.serverTimestamp()
          });
          delete q._usageOnlyModified;
          delete q._localModified;
          delete q._localUpdatedAt;
          if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
          return true;
        } catch (err) {
          throw handleFirestoreError(err, OperationType.UPDATE, `shared_questions/${q.id}`);
        }
      }

      // Dùng updateDoc chỉ gửi các trường cho phép sửa (không động tới id/ownerId/authorName/createdAt/batchId/sourceFile)
      const built = await buildMutableFields(q);
      if (!built) return false;
      const updatePayload = Object.assign({}, built.fields);
      if (!isAdmin(currentUser)) {
        delete updatePayload.lastUsedLabel;
        delete updatePayload.lastUsedAt;
        delete updatePayload.usedCount;
      }
      if (q.type === 'mcq') {
        updatePayload.tfItems = fsMod.deleteField();
        updatePayload.rubric = fsMod.deleteField();
      } else if (q.type === 'tf') {
        updatePayload.options = fsMod.deleteField();
        updatePayload.rubric = fsMod.deleteField();
      } else if (q.type === 'short') {
        updatePayload.options = fsMod.deleteField();
        updatePayload.tfItems = fsMod.deleteField();
        updatePayload.rubric = fsMod.deleteField();
      } else {
        updatePayload.options = fsMod.deleteField();
        updatePayload.tfItems = fsMod.deleteField();
        if (!('rubric' in built.fields)) updatePayload.rubric = fsMod.deleteField();
      }
      try {
        await fsMod.updateDoc(fsMod.doc(db, 'shared_questions', q.id), updatePayload);
        q.approvalStatus = 'approved';
        delete q._usageOnlyModified;
        delete q._localModified;
        delete q._localUpdatedAt;
        if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
        return true;
      } catch (err) {
        throw handleFirestoreError(err, OperationType.UPDATE, `shared_questions/${q.id}`);
      }
    }

    const builtCreate = await buildCreateQuestionPayload(q, currentUser, {
      batchId: '',
      sourceFile: q.sourceFile ? sanitizeFileName(q.sourceFile) : 'manual'
    });
    if (!builtCreate) return false;
    try {
      await fsMod.setDoc(fsMod.doc(db, 'shared_questions', builtCreate.docId), builtCreate.payload);
      delete q._usageOnlyModified;
      delete q._localModified;
      delete q._localUpdatedAt;
      if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.CREATE, `shared_questions/${builtCreate.docId}`);
    }
  }

  async function deleteCloudQuestion(q) {
    if (!q || q._source !== 'cloud' || !currentUser || currentUser.emailVerified !== true || currentUser.isAnonymous === true || !isApproved() || !sdk) return false;
    if (!canModifyQuestion(q)) {
      return false;
    }
    const { db, fsMod } = sdk;
    try {
      await fsMod.deleteDoc(fsMod.doc(db, 'shared_questions', q.id));
      cloudDocsById.delete(q.id);
      if (ExamApp.Store && typeof ExamApp.Store.clearPendingCloudDelete === 'function') {
        ExamApp.Store.clearPendingCloudDelete(q.id);
      }
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.DELETE, `shared_questions/${q.id}`);
    }
  }

  // Đồng bộ tự động danh sách câu vừa chỉnh sửa/thêm mới/xóa lên Firebase Cloud (không chặn giao diện)
  async function syncModifiedQuestions(modifiedList, deletedList) {
    const out = { updated: 0, uploaded: 0, deleted: 0, errors: 0 };
    if (!currentUser || currentUser.emailVerified !== true || currentUser.isAnonymous === true || !isApproved() || !sdk) {
      return out;
    }
    const mods = Array.isArray(modifiedList) ? modifiedList.filter(Boolean) : [];
    const dels = Array.isArray(deletedList) ? deletedList.filter(Boolean) : [];

    for (const dq of dels) {
      if (dq && dq._source === 'cloud' && canModifyQuestion(dq)) {
        try {
          const ok = await deleteCloudQuestion(dq);
          if (ok) out.deleted++;
        } catch (e) {
          out.errors++;
        }
      }
    }

    const toCreate = [];
    for (const mq of mods) {
      if (!mq || !mq.content) continue;
      if (mq._source === 'cloud' && cloudDocsById.has(mq.id)) {
        if (canModifyQuestion(mq)) {
          try {
            const ok = await upsertCloudQuestion(mq);
            if (ok) out.updated++;
          } catch (e) {
            out.errors++;
          }
        }
      } else {
        toCreate.push(mq);
      }
    }

    if (toCreate.length > 0) {
      try {
        const res = await uploadQuestions(toCreate, {
          fileName: 'Tu_dong_cap_nhat_cau_hoi',
          fileType: 'sync',
          subject: toCreate.length === 1 ? (toCreate[0].subject || 'mixed') : 'mixed',
          grade: toCreate.length === 1 ? (Number(toCreate[0].grade) || 0) : 0
        });
        out.uploaded += (res && res.uploaded) || 0;
        toCreate.forEach(q => {
          delete q._localModified;
          delete q._localUpdatedAt;
        });
        if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
      } catch (e) {
        out.errors++;
      }
    }

    if (out.deleted > 0 || out.updated > 0 || out.uploaded > 0) {
      emit();
    }
    return out;
  }

  // Khi mở lại app & đăng nhập Cloud, tự động đẩy các thay đổi/xóa đã làm ở lần dùng trước
  async function flushPendingLocalChanges() {
    if (!currentUser || !isApproved() || !sdk || !ExamApp.Store) return { updated: 0, uploaded: 0, deleted: 0, errors: 0 };
    const st = ExamApp.Store.getState();
    const bank = Array.isArray(st.questionBank) ? st.questionBank : [];
    const pendingDels = Array.isArray(st.settings && st.settings.pendingCloudDeletes)
      ? st.settings.pendingCloudDeletes.slice()
      : [];

    const delObjs = [];
    pendingDels.forEach(id => {
      const existing = cloudDocsById.get(id);
      if (existing && canModifyQuestion(existing)) {
        delObjs.push(existing);
      } else if (!existing && ExamApp.Store.clearPendingCloudDelete) {
        ExamApp.Store.clearPendingCloudDelete(id);
      }
    });

    const modObjs = bank.filter(q => {
      if (!q || q._localModified !== true) return false;
      const s = VALID_SUBJECTS.has(q.subject) ? q.subject : 'math';
      let gr = parseInt(q.grade, 10);
      if (isNaN(gr) || gr < 6 || gr > 12) gr = 12;
      return isSubjectAllowed(s) && isGradeAllowed(gr);
    });
    if (modObjs.length === 0 && delObjs.length === 0) {
      return { updated: 0, uploaded: 0, deleted: 0, errors: 0 };
    }
    return syncModifiedQuestions(modObjs, delObjs);
  }

  async function syncUnsyncedLocalQuestions() {
    const localOnly = getUnsyncedLocalQuestions();
    if (localOnly.length === 0) {
      return { uploaded: 0, skipped: 0, duplicatesSkipped: 0, autoClassified: 0, total: 0 };
    }
    return uploadQuestions(localOnly, {
      fileName: 'Dong_bo_ngan_hang_dung_chung',
      fileType: 'sync',
      grade: 0
    });
  }

  const VALID_SEMESTERS = new Set(['gk1', 'hk1', 'gk2', 'hk2', 'all']);

  async function saveProfileToCloud(profile, opts) {
    const o = opts || {};
    await init();
    if (!sdk || !currentUser || !isApproved()) {
      throw new Error('Vui lòng đăng nhập Gmail và chọn môn dạy, khối THCS/THPT trước khi đồng bộ hồ sơ đề lên Đám mây.');
    }
    if (!profile || !profile.meta) {
      throw new Error('Hồ sơ đề không hợp lệ.');
    }
    const { db, fsMod } = sdk;
    const m = profile.meta;
    const subj = VALID_SUBJECTS.has(m.subject) ? m.subject : 'math';
    let gr = parseInt(m.grade, 10);
    if (isNaN(gr) || gr < 6 || gr > 12) gr = 12;
    if (!isSubjectAllowed(subj) || !isGradeAllowed(gr)) {
      const subjLbl = (ExamApp.Presets && ExamApp.Presets.getSubjectName) ? ExamApp.Presets.getSubjectName(subj) : subj;
      throw new Error(`Tài khoản của thầy/cô chỉ được phân quyền môn ${getAllowedSubjectsLabel()} (${getAllowedLevelsLabel()}), không thể lưu hoặc gửi duyệt hồ sơ môn ${subjLbl} lớp ${gr}.`);
    }
    const sem = VALID_SEMESTERS.has(m.semester) ? m.semester : 'hk1';
    const subjName = (ExamApp.Presets && ExamApp.Presets.getSubjectName) ? ExamApp.Presets.getSubjectName(subj) : subj;
    const rawTitle = `${m.examType || 'Đề kiểm tra'} – ${subjName} ${gr}${m.schoolYear ? ' (' + m.schoolYear + ')' : ''}`
      .replace(/[\x00-\x1f\x7f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const title = safeStr(rawTitle || 'Hồ sơ đề kiểm tra', 200);
    const schoolYear = safeStr(String(m.schoolYear || '').replace(/[\x00-\x1f\x7f]/g, ' ').trim(), 30);

    // Chuẩn bị bản chụp gọn nhẹ của hồ sơ (không gồm ảnh base64 thừa trong variants)
    const snapshotObj = ExamApp.Store ? ExamApp.Store.clone(profile) : JSON.parse(JSON.stringify(profile));
    delete snapshotObj._cloudMeta;
    let payloadJson = JSON.stringify(snapshotObj);
    if (payloadJson.length > 345000) {
      // Lược bỏ các đề trộn tạm thời để đảm bảo luôn dưới giới hạn 350KB
      snapshotObj.mixedVariants = [];
      snapshotObj.backupMixedVariants = [];
      payloadJson = JSON.stringify(snapshotObj);
    }
    if (payloadJson.length > 349000) {
      throw new Error('Hồ sơ đề quá lớn để lưu Đám mây (>350KB). Vui lòng giảm số dòng thừa rồi thử lại.');
    }

    const stats = (ExamApp.Store && ExamApp.Store.computeMatrixStats) ? ExamApp.Store.computeMatrixStats(profile) : { totalPoints: 0 };
    const assigned = profile.assignedQuestions || profile.assigned || {};
    const qCnt = ['mcq', 'tf', 'short', 'essay'].reduce((acc, k) => {
      const arr = Array.isArray(assigned[k]) ? assigned[k] : [];
      return acc + arr.filter(Boolean).length;
    }, 0);

    const existingCloudId = (profile._cloudMeta && profile._cloudMeta.cloudId) || profile.id || '';
    const existingDoc = cloudProfilesList.find(p => p && p.id === existingCloudId);
    const isOwnerOrAdminOfExisting = existingDoc && (existingDoc.ownerId === currentUser.uid || isAdmin(currentUser));
    const canUpdateExisting = Boolean(isOwnerOrAdminOfExisting && (isAdmin(currentUser) || existingDoc.reviewStatus !== 'approved'));
    const docId = canUpdateExisting
      ? sanitizeDocId(existingDoc.id, 'prof')
      : sanitizeDocId(`prof_${currentUser.uid.slice(0, 8)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, 'prof');

    const desiredStatus = o.reviewStatus === 'pending_review'
      ? 'pending_review'
      : (isAdmin(currentUser) && o.reviewStatus === 'approved' ? 'approved' : 'draft');

    const ref = fsMod.doc(db, 'exam_profiles', docId);
    try {
      if (canUpdateExisting) {
        const upd = {
          title,
          subject: subj,
          grade: gr,
          semester: sem,
          schoolYear,
          reviewStatus: desiredStatus,
          payloadJson,
          questionCount: Math.min(200, Math.max(0, qCnt)),
          totalPoints: Math.min(20, Math.max(0, Number(stats.totalPoints) || 0)),
          updatedAt: fsMod.serverTimestamp()
        };
        await fsMod.updateDoc(ref, upd);
      } else {
        const createPayload = {
          id: docId,
          title,
          subject: subj,
          grade: gr,
          semester: sem,
          schoolYear,
          ownerId: currentUser.uid,
          authorName: sanitizeAuthorName(currentUser),
          reviewStatus: desiredStatus,
          payloadJson,
          reviewNote: '',
          reviewedBy: '',
          questionCount: Math.min(200, Math.max(0, qCnt)),
          totalPoints: Math.min(20, Math.max(0, Number(stats.totalPoints) || 0)),
          createdAt: fsMod.serverTimestamp(),
          updatedAt: fsMod.serverTimestamp()
        };
        await fsMod.setDoc(ref, createPayload);
      }
      profile._cloudMeta = Object.assign({}, profile._cloudMeta || {}, {
        cloudId: docId,
        ownerId: canUpdateExisting ? existingDoc.ownerId : currentUser.uid,
        authorName: canUpdateExisting ? existingDoc.authorName : sanitizeAuthorName(currentUser),
        reviewStatus: desiredStatus
      });
      if (ExamApp.Store && ExamApp.Store.save) ExamApp.Store.save();
      emit();
      return { id: docId, reviewStatus: desiredStatus };
    } catch (err) {
      throw handleFirestoreError(err, canUpdateExisting ? OperationType.UPDATE : OperationType.CREATE, `exam_profiles/${docId}`);
    }
  }

  async function submitProfileForReview(profile) {
    return saveProfileToCloud(profile, { reviewStatus: 'pending_review' });
  }

  async function reviewCloudProfile(profileId, nextStatus, reviewNote) {
    if (!sdk || !currentUser || !isAdmin(currentUser) || !profileId) {
      throw new Error('Chỉ Tổ trưởng / Quản trị viên mới có quyền duyệt đề kiểm tra.');
    }
    const st = nextStatus === 'approved' ? 'approved' : 'needs_revision';
    const { db, fsMod } = sdk;
    try {
      await fsMod.updateDoc(fsMod.doc(db, 'exam_profiles', profileId), {
        reviewStatus: st,
        reviewNote: safeStr(reviewNote || '', 1000),
        reviewedBy: sanitizeAuthorName(currentUser),
        reviewedAt: fsMod.serverTimestamp(),
        updatedAt: fsMod.serverTimestamp()
      });
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.UPDATE, `exam_profiles/${profileId}`);
    }
  }

  async function deleteCloudProfile(profileId) {
    if (!sdk || !currentUser || !isApproved() || !profileId) {
      throw new Error('Chưa đăng nhập hoặc không đủ quyền xóa hồ sơ Đám mây.');
    }
    const { db, fsMod } = sdk;
    try {
      await fsMod.deleteDoc(fsMod.doc(db, 'exam_profiles', profileId));
      return true;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.DELETE, `exam_profiles/${profileId}`);
    }
  }

  async function setQuestionsApprovalStatus(questions, nextStatus) {
    if (!sdk || !currentUser || !isAdmin(currentUser)) {
      throw new Error('Chỉ Tổ trưởng / Quản trị viên mới có quyền duyệt câu hỏi vào Ngân hàng chuẩn Tổ.');
    }
    const st = nextStatus === 'draft' ? 'draft' : 'approved';
    const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
    const { db, fsMod } = sdk;
    let updated = 0;
    const cloudList = list.filter(q => q._source === 'cloud' && cloudDocsById.has(q.id));
    const CHUNK = 8;
    for (let i = 0; i < cloudList.length; i += CHUNK) {
      const chunk = cloudList.slice(i, i + CHUNK);
      const batch = fsMod.writeBatch(db);
      chunk.forEach(q => {
        batch.update(fsMod.doc(db, 'shared_questions', q.id), {
          approvalStatus: st,
          updatedAt: fsMod.serverTimestamp()
        });
      });
      await batch.commit();
      updated += chunk.length;
    }
    if (ExamApp.Store && typeof ExamApp.Store.setQuestionsApprovalLocal === 'function') {
      ExamApp.Store.setQuestionsApprovalLocal(list.map(q => q.id), st);
    }
    return { updated, total: list.length, status: st };
  }

  function getSharePracticeUrl(roomId) {
    const rid = String(roomId || '').trim();
    if (!rid) return '';
    if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
      const dir = window.location.pathname.replace(/[^/]*$/, '');
      return `${window.location.origin}${dir}practice.html?practice=${encodeURIComponent(rid)}`;
    }
    return `https://nguyentridtnt.github.io/soan-de-toan-tin-ptdtnt/practice.html?practice=${encodeURIComponent(rid)}`;
  }

  function sanitizePracticeName(str, maxLen) {
    return String(str || '')
      .replace(/@/g, '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen || 100);
  }

  function formatAttemptTimestamp(tsVal) {
    let d = null;
    if (tsVal && typeof tsVal.toDate === 'function') {
      d = tsVal.toDate();
    } else if (typeof tsVal === 'number' && tsVal > 0) {
      d = new Date(tsVal);
    } else {
      d = new Date();
    }
    const pad2 = (n) => String(n).padStart(2, '0');
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  async function publishPracticeRoom(profile, payloadObj) {
    if (!sdk || !currentUser || !isApproved()) {
      throw new Error('Cần đăng nhập tài khoản Gmail giáo viên trước khi tạo Link tự luyện Online.');
    }
    if (!profile || !payloadObj) {
      throw new Error('Thiếu dữ liệu đề luyện tập.');
    }
    const subj = String(profile.meta && profile.meta.subject || payloadObj.subjectId || 'math');
    const gr = Math.max(6, Math.min(12, Math.round(Number(profile.meta && profile.meta.grade || payloadObj.grade) || 12)));
    if (!VALID_SUBJECTS.has(subj)) throw new Error('Mã môn học không hợp lệ.');
    if (!isSubjectAllowed(subj) || !isGradeAllowed(gr)) {
      throw new Error('Tài khoản của bạn chưa được phân công môn/khối này.');
    }

    const { db, fsMod } = sdk;
    let roomId = String(profile._practiceRoomId || '').trim();
    const isValidExisting = /^PR_[a-zA-Z0-9_-]{4,60}$/.test(roomId);
    if (!isValidExisting) {
      const uidPart = String(currentUser.uid || 'gv').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'gv';
      const randPart = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      roomId = `PR_${uidPart}_${randPart}`.slice(0, 60);
    }

    // Bảo đảm kích thước JSON <= 450000 byte (nếu nhiều hình nặng thì cắt gọn hình ảnh trước)
    let safePayload = Object.assign({}, payloadObj);
    let payloadJson = JSON.stringify(safePayload);
    if (payloadJson.length > 440000 && safePayload.pool) {
      const stripHeavyImg = (arr) => (arr || []).map(q => {
        if (q && q.visualHtml && q.visualHtml.length > 12000) {
          return Object.assign({}, q, { visualHtml: '' });
        }
        return q;
      });
      safePayload = Object.assign({}, safePayload, {
        pool: {
          mcq: stripHeavyImg(safePayload.pool.mcq),
          tf: stripHeavyImg(safePayload.pool.tf),
          short: stripHeavyImg(safePayload.pool.short),
          essay: stripHeavyImg(safePayload.pool.essay)
        }
      });
      payloadJson = JSON.stringify(safePayload);
    }
    if (payloadJson.length > 450000) {
      throw new Error('Bộ câu hỏi vượt quá dung lượng cho phép (450KB). Thầy/cô hãy giảm bớt số lượng câu hỏi xuất đề cương.');
    }

    const title = sanitizePracticeName(safePayload.title || `Luyện tập ${subj} lớp ${gr}`, 200) || 'Đề tự luyện chuẩn Ma trận';
    const durationMin = Math.max(5, Math.min(180, Math.round(Number(safePayload.durationMin) || 45)));
    const tfScoringMode = safePayload.tfScoringMode === 'per_item' ? 'per_item' : 'tnthpt_2026';
    const ec = safePayload.examCounts || {};
    const pq = safePayload.pointsPerQ || { mcq: 0.25, tf: 1.0, short: 0.5 };
    const computedMaxScore = Math.max(0, Math.min(100, Math.round((
      (Number(ec.mcq) || 0) * (Number(pq.mcq) || 0.25)
      + (Number(ec.tf) || 0) * (Number(pq.tf) || 1.0)
      + (Number(ec.short) || 0) * (Number(pq.short) || 0.5)
    ) * 100) / 100));
    const ref = fsMod.doc(db, 'practice_rooms', roomId);

    let existsRoom = false;
    if (isValidExisting) {
      try {
        const snap = await fsMod.getDoc(ref);
        if (snap.exists() && snap.data().ownerId === currentUser.uid) {
          existsRoom = true;
        } else if (snap.exists()) {
          // Đã thuộc tài khoản khác -> tạo mã phòng mới cho giáo viên này
          const uidPart = String(currentUser.uid || 'gv').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'gv';
          roomId = `PR_${uidPart}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 60);
        }
      } catch (e) {
        // Nếu roomId thuộc giáo viên khác đang đóng (permission-denied) -> xoay sang mã phòng mới
        const uidPart = String(currentUser.uid || 'gv').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'gv';
        roomId = `PR_${uidPart}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 60);
      }
    }

    const targetRef = fsMod.doc(db, 'practice_rooms', roomId);
    try {
      if (existsRoom) {
        await fsMod.updateDoc(targetRef, {
          profileId: safeStr(profile.id || 'default', 100),
          subject: subj,
          grade: gr,
          title,
          durationMin,
          maxScore: computedMaxScore,
          tfScoringMode,
          active: true,
          payloadJson,
          updatedAt: fsMod.serverTimestamp()
        });
      } else {
        await fsMod.setDoc(targetRef, {
          id: roomId,
          profileId: safeStr(profile.id || 'default', 100),
          ownerId: currentUser.uid,
          authorName: sanitizeAuthorName(currentUser),
          subject: subj,
          grade: gr,
          title,
          durationMin,
          maxScore: computedMaxScore,
          tfScoringMode,
          active: true,
          payloadJson,
          createdAt: fsMod.serverTimestamp(),
          updatedAt: fsMod.serverTimestamp()
        });
      }
      profile._practiceRoomId = roomId;
      profile._practiceUpdatedAt = new Date().toISOString();
      if (ExamApp.Store && ExamApp.Store.save) ExamApp.Store.save();
      emit();
      return { roomId, shareUrl: getSharePracticeUrl(roomId), updated: existsRoom };
    } catch (err) {
      throw handleFirestoreError(err, existsRoom ? OperationType.UPDATE : OperationType.CREATE, `practice_rooms/${roomId}`);
    }
  }

  async function loadPracticeRoom(roomId) {
    if (!sdk || !currentUser) {
      throw new Error('Vui lòng đăng nhập Gmail trước khi mở đề tự luyện.');
    }
    const rid = String(roomId || '').trim();
    if (!/^PR_[a-zA-Z0-9_-]{4,60}$/.test(rid)) {
      throw new Error('Mã phòng tự luyện không hợp lệ.');
    }
    const { db, fsMod } = sdk;
    try {
      const snap = await fsMod.getDoc(fsMod.doc(db, 'practice_rooms', rid));
      if (!snap.exists()) {
        throw new Error('Không tìm thấy đề tự luyện này (thầy/cô có thể đã xóa hoặc đường link chưa đúng).');
      }
      const d = snap.data() || {};
      if (d.active !== true && d.ownerId !== currentUser.uid && !isAdmin(currentUser)) {
        throw new Error('Phòng tự luyện này hiện đang tạm đóng.');
      }
      let payload = null;
      try { payload = JSON.parse(d.payloadJson || '{}'); } catch (e) {}
      if (!payload || !payload.pool) {
        throw new Error('Dữ liệu đề tự luyện bị lỗi định dạng.');
      }
      return {
        id: rid,
        title: d.title || payload.title || 'Đề tự luyện chuẩn Ma trận',
        subject: d.subject || payload.subjectId || 'math',
        grade: Number(d.grade) || 12,
        durationMin: Number(d.durationMin) || 45,
        maxScore: Number(d.maxScore) || 10,
        tfScoringMode: d.tfScoringMode === 'per_item' ? 'per_item' : 'tnthpt_2026',
        active: Boolean(d.active),
        authorName: d.authorName || 'Giáo viên',
        payload
      };
    } catch (err) {
      const msg = String((err && err.message) || '');
      if (/Không tìm thấy|đang tạm đóng|không hợp lệ|lỗi định dạng/.test(msg)) throw err;
      if ((err && err.code === 'permission-denied') || /permission-denied|Missing or insufficient permissions/i.test(msg)) {
        throw new Error('Không tìm thấy phòng tự luyện này hoặc phòng hiện đang tạm đóng.');
      }
      throw handleFirestoreError(err, OperationType.GET, `practice_rooms/${rid}`);
    }
  }

  async function loadMyPracticeAttempts(roomId) {
    if (!sdk || !currentUser) return [];
    const rid = String(roomId || '').trim();
    if (!/^PR_[a-zA-Z0-9_-]{4,60}$/.test(rid)) return [];
    const { db, fsMod } = sdk;
    try {
      const q = fsMod.query(
        fsMod.collection(db, 'practice_rooms', rid, 'attempts'),
        fsMod.where('studentUid', '==', currentUser.uid),
        fsMod.limit(50)
      );
      const snap = await fsMod.getDocs(q);
      const list = [];
      snap.forEach(docSnap => {
        const d = docSnap.data() || {};
        list.push({
          id: docSnap.id,
          name: d.studentName || '',
          className: d.className || '',
          attemptNo: Number(d.attemptNo) || 1,
          score: Number(d.score) || 0,
          maxScore: Number(d.maxScore) || 10,
          examCode: d.examCode || '',
          submittedAt: formatAttemptTimestamp(d.createdAt),
          createdAtMs: d.createdAt && typeof d.createdAt.toMillis === 'function' ? d.createdAt.toMillis() : 0
        });
      });
      list.sort((a, b) => a.createdAtMs - b.createdAtMs || a.attemptNo - b.attemptNo);
      return list;
    } catch (err) {
      console.warn('Không tải được lịch sử lượt làm bài của học sinh:', err);
      return [];
    }
  }

  async function submitPracticeAttempt(roomId, rec) {
    if (!sdk || !currentUser) {
      throw new Error('Cần đăng nhập Gmail để tự động lưu kết quả về bảng thống kê của thầy/cô.');
    }
    const rid = String(roomId || '').trim();
    if (!/^PR_[a-zA-Z0-9_-]{4,60}$/.test(rid)) {
      throw new Error('Mã phòng tự luyện không hợp lệ.');
    }
    const { db, fsMod } = sdk;
    const attemptNo = Math.max(1, Math.min(50, Math.round(Number(rec.attemptNo) || 1)));
    const attemptId = `PA_${currentUser.uid}_${attemptNo}`;

    const maxScore = Math.max(0, Math.min(100, Math.round((Number(rec.maxScore) || 0) * 100) / 100));
    const score = Math.max(0, Math.min(maxScore, Math.round((Number(rec.score) || 0) * 100) / 100));
    const clampInt = (v, hi) => Math.max(0, Math.min(hi, Math.round(Number(v) || 0)));
    const cleanCode = String(rec.examCode || '1001').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || '1001';

    const cleanIdCsv = (arr) => {
      const list = Array.isArray(arr) ? arr : (typeof arr === 'string' ? arr.split(',') : []);
      const cleaned = [];
      let totalLen = 0;
      for (let i = 0; i < list.length; i++) {
        const s = String(list[i] || '').replace(/[^a-zA-Z0-9_:-]/g, '').slice(0, 64);
        if (!s) continue;
        const addLen = s.length + (cleaned.length > 0 ? 1 : 0);
        if (totalLen + addLen > 2450) break;
        cleaned.push(s);
        totalLen += addLen;
      }
      return cleaned.join(',');
    };
    const wrongQIdsStr = cleanIdCsv(rec.wrongQIds);
    const seenQIdsStr = cleanIdCsv(rec.seenQIds);

    const payload = {
      id: attemptId,
      roomId: rid,
      studentUid: currentUser.uid,
      studentName: sanitizePracticeName(rec.name || currentUser.displayName || 'Học sinh', 100) || 'Học sinh',
      className: sanitizePracticeName(rec.className || 'CHUA_RO', 30).toUpperCase().replace(/\s+/g, '') || 'CHUA_RO',
      attemptNo,
      score,
      maxScore,
      rightMcq: clampInt(rec.rightMcq, 150),
      totalMcq: clampInt(rec.totalMcq, 150),
      tfFull: clampInt(rec.tfFull, 50),
      totalTf: clampInt(rec.totalTf, 50),
      rightShort: clampInt(rec.rightShort, 60),
      totalShort: clampInt(rec.totalShort, 60),
      examCode: cleanCode,
      createdAt: fsMod.serverTimestamp()
    };
    if (wrongQIdsStr) payload.wrongQIds = wrongQIdsStr;
    if (seenQIdsStr) payload.seenQIds = seenQIdsStr;

    try {
      await fsMod.setDoc(fsMod.doc(db, 'practice_rooms', rid, 'attempts', attemptId), payload);
      return { id: attemptId, payload };
    } catch (err) {
      throw handleFirestoreError(err, OperationType.CREATE, `practice_rooms/${rid}/attempts/${attemptId}`);
    }
  }

  async function setPracticeRoomActive(roomId, active) {
    if (!sdk || !currentUser || !isApproved()) {
      throw new Error('Vui lòng đăng nhập Gmail giáo viên trước khi đổi trạng thái phòng.');
    }
    const rid = String(roomId || '').trim();
    if (!/^PR_[a-zA-Z0-9_-]{4,60}$/.test(rid)) {
      throw new Error('Mã phòng tự luyện không hợp lệ.');
    }
    const { db, fsMod } = sdk;
    try {
      await fsMod.updateDoc(fsMod.doc(db, 'practice_rooms', rid), {
        active: Boolean(active),
        updatedAt: fsMod.serverTimestamp()
      });
      return { roomId: rid, active: Boolean(active) };
    } catch (err) {
      throw handleFirestoreError(err, OperationType.UPDATE, `practice_rooms/${rid}`);
    }
  }

  function subscribePracticeRoomAttempts(roomId, onUpdate) {
    if (!sdk || !currentUser || !isApproved()) return () => {};
    const rid = String(roomId || '').trim();
    if (!/^PR_[a-zA-Z0-9_-]{4,60}$/.test(rid)) return () => {};
    const { db, fsMod } = sdk;
    try {
      const q = fsMod.query(
        fsMod.collection(db, 'practice_rooms', rid, 'attempts'),
        fsMod.limit(500)
      );
      return fsMod.onSnapshot(q, (snap) => {
        const list = [];
        snap.forEach(docSnap => {
          const d = docSnap.data() || {};
          const splitIds = (v) => typeof v === 'string' && v.trim() ? v.split(',').map(s => s.trim()).filter(Boolean) : [];
          list.push({
            id: docSnap.id,
            name: d.studentName || 'Học sinh',
            className: d.className || 'CHƯA RÕ',
            attemptNo: Number(d.attemptNo) || 1,
            score: Number(d.score) || 0,
            maxScore: Number(d.maxScore) || 10,
            rightMcq: Number(d.rightMcq) || 0,
            totalMcq: Number(d.totalMcq) || 0,
            tfFull: Number(d.tfFull) || 0,
            totalTf: Number(d.totalTf) || 0,
            rightShort: Number(d.rightShort) || 0,
            totalShort: Number(d.totalShort) || 0,
            examCode: d.examCode || '',
            wrongQIds: splitIds(d.wrongQIds),
            seenQIds: splitIds(d.seenQIds),
            submittedAt: formatAttemptTimestamp(d.createdAt),
            createdAtMs: d.createdAt && typeof d.createdAt.toMillis === 'function' ? d.createdAt.toMillis() : 0,
            _cloud: true
          });
        });
        list.sort((a, b) => a.createdAtMs - b.createdAtMs || a.attemptNo - b.attemptNo);
        if (typeof onUpdate === 'function') onUpdate(list);
      }, (err) => {
        console.warn('Lỗi theo dõi thống kê tự luyện:', err);
      });
    } catch (e) {
      return () => {};
    }
  }

  async function clearPracticeRoomAttempts(roomId) {
    if (!sdk || !currentUser || !isApproved()) return 0;
    const rid = String(roomId || '').trim();
    if (!/^PR_[a-zA-Z0-9_-]{4,60}$/.test(rid)) return 0;
    const { db, fsMod } = sdk;
    try {
      const snap = await fsMod.getDocs(fsMod.query(
        fsMod.collection(db, 'practice_rooms', rid, 'attempts'),
        fsMod.limit(500)
      ));
      const docs = [];
      snap.forEach(d => docs.push(d.ref));
      for (let i = 0; i < docs.length; i += 5) {
        const batch = fsMod.writeBatch(db);
        docs.slice(i, i + 5).forEach(r => batch.delete(r));
        await batch.commit();
      }
      return docs.length;
    } catch (err) {
      throw handleFirestoreError(err, OperationType.DELETE, `practice_rooms/${rid}/attempts`);
    }
  }

  const DRIVE_BANK = {
    folderId: '18S-At7bc00p9usOWWZ8Acz9RZIa3CHAF',
    folderName: 'Ngân hàng câu hỏi dùng chung - PTDTNT Tây Ninh',
    folderUrl: 'https://drive.google.com/drive/folders/18S-At7bc00p9usOWWZ8Acz9RZIa3CHAF',
    bySubjectFolderId: '1gqGjn_OX54fcYxz-5mj9pAoYxliTwW29',
    bySubjectFolderUrl: 'https://drive.google.com/drive/folders/1gqGjn_OX54fcYxz-5mj9pAoYxliTwW29',
    contributeFolderId: '1ynYlCf8eilAB7J7tT_DeCI_bW4-k6llm',
    contributeFolderUrl: 'https://drive.google.com/drive/folders/1ynYlCf8eilAB7J7tT_DeCI_bW4-k6llm',
    mainFileId: '1nZ8HylYQiQ-B8Hju1rmc1mQLTBrtSkqG',
    mainDownloadUrl: 'https://drive.google.com/uc?export=download&id=1nZ8HylYQiQ-B8Hju1rmc1mQLTBrtSkqG',
    mainViewUrl: 'https://drive.google.com/file/d/1nZ8HylYQiQ-B8Hju1rmc1mQLTBrtSkqG/view'
  };

  ExamApp.CloudBank = {
    OperationType,
    DRIVE_BANK,
    initAuthOnly,
    init,
    signIn,
    signOut,
    getStatus,
    getRecentBatches,
    isAdmin,
    isApproved,
    getAllowedSubjects,
    getRequestedSubjects,
    isSubjectAllowed,
    getFirstAllowedSubject,
    getAllowedSubjectsLabel,
    getAllowedLevels,
    isGradeAllowed,
    getAllowedLevelsLabel,
    hasCompatibleSubjectGrade,
    getAccessUsers,
    getPendingUsersCount,
    getCloudProfiles,
    getPendingProfilesCount,
    refreshMyAccessStatus,
    completeTeacherOnboarding,
    updateMyRequestedSubjects,
    requestAccessAgain,
    approveUserAccess,
    updateUserPermissions,
    updateUserAllowedSubjects,
    rejectUserAccess,
    deleteUserAccess,
    canModifyQuestion,
    hasCloudSig,
    computeContentHash,
    svgToSafeImgHtml,
    isSafeImageDataUrl,
    autoClassifyQuestionForSharedBank,
    sanitizeAndNormalizeQuestionOffline,
    validateQuestionStrictForSharedBank,
    autoReviewAndFixBatchWithAI,
    findSharedBankDuplicate,
    getUnsyncedLocalQuestions,
    inspectQuestionsForSharedSync,
    uploadQuestions,
    upsertCloudQuestion,
    deleteCloudQuestion,
    syncModifiedQuestions,
    flushPendingLocalChanges,
    syncUnsyncedLocalQuestions,
    saveProfileToCloud,
    submitProfileForReview,
    reviewCloudProfile,
    deleteCloudProfile,
    setQuestionsApprovalStatus,
    getSharePracticeUrl,
    publishPracticeRoom,
    setPracticeRoomActive,
    loadPracticeRoom,
    loadMyPracticeAttempts,
    submitPracticeAttempt,
    subscribePracticeRoomAttempts,
    clearPracticeRoomAttempts,
    onStateChange
  };
})();
