/* ==========================================================================
   GOOGLE DRIVE AUTO-SYNC BANK (GSI OAuth 2.0 + Google Drive API v3)
   - Least-privilege scope: https://www.googleapis.com/auth/drive.file
   - In-memory access token cache ONLY (never localStorage/sessionStorage/IndexedDB)
   - Auto-uploads & merges question bank JSON directly into the shared Drive folder
   ========================================================================== */
(function () {
  window.ExamApp = window.ExamApp || {};

  const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
  const DEFAULT_EXPIRY_S = 3599;
  const EXPIRY_BUFFER_S = 300;
  const AUTH_TIMEOUT_MS = 60000;
  const CLIENT_ID_STORAGE_KEY = 'exam_app_google_oauth_client_id_v1';
  const AUTO_DRIVE_PREF_KEY = 'exam_app_drive_autosync_enabled_v1';

  const PROJECT_ID = 'inlaid-topic-ncbh2';
  const DEFAULT_CLIENT_ID = '943512592847-eek9knoqt9qdeik1d8fe4a98g2o4mhnl.apps.googleusercontent.com';
  const CONSOLE_CLIENTS_URL = `https://console.cloud.google.com/auth/clients?project=${PROJECT_ID}&utm_source=antigravity`;
  const CONSOLE_AUDIENCE_URL = `https://console.cloud.google.com/auth/audience?project=${PROJECT_ID}&utm_source=antigravity`;

  // In-memory token cache ONLY (strictly never persisted to browser storage)
  let tokenClient = null;
  let initializedClientId = '';
  let inFlightRequest = null;
  let authInitialized = false;
  let cachedAccessToken = null;
  let tokenExpiryTime = null;
  let pendingResolve = null;
  let pendingReject = null;
  let lastSyncInfo = null;
  let listeners = [];

  function emit() {
    const st = getStatus();
    listeners.forEach(fn => {
      try { fn(st); } catch (e) {}
    });
  }

  function onStateChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
    return () => { listeners = listeners.filter(x => x !== fn); };
  }

  function getDriveFolderConfig() {
    if (ExamApp.CloudBank && ExamApp.CloudBank.DRIVE_BANK) {
      return ExamApp.CloudBank.DRIVE_BANK;
    }
    return {
      folderId: '18S-At7bc00p9usOWWZ8Acz9RZIa3CHAF',
      folderName: 'Ngân hàng câu hỏi dùng chung - PTDTNT Tây Ninh',
      folderUrl: 'https://drive.google.com/drive/folders/18S-At7bc00p9usOWWZ8Acz9RZIa3CHAF',
      bySubjectFolderId: '1gqGjn_OX54fcYxz-5mj9pAoYxliTwW29',
      bySubjectFolderUrl: 'https://drive.google.com/drive/folders/1gqGjn_OX54fcYxz-5mj9pAoYxliTwW29',
      contributeFolderId: '1ynYlCf8eilAB7J7tT_DeCI_bW4-k6llm',
      contributeFolderUrl: 'https://drive.google.com/drive/folders/1ynYlCf8eilAB7J7tT_DeCI_bW4-k6llm',
      mainFileId: '1nZ8HylYQiQ-B8Hju1rmc1mQLTBrtSkqG',
      mainDownloadUrl: 'https://drive.google.com/uc?export=download&id=1nZ8HylYQiQ-B8Hju1rmc1mQLTBrtSkqG'
    };
  }

  function isValidClientId(id) {
    const s = String(id || '').trim();
    return s.length > 15 && /\.apps\.googleusercontent\.com$/i.test(s) && !/^YOUR_CLIENT_ID/i.test(s);
  }

  function getClientId() {
    if (typeof window !== 'undefined' && isValidClientId(window.EXAM_GOOGLE_CLIENT_ID)) {
      return String(window.EXAM_GOOGLE_CLIENT_ID).trim();
    }
    try {
      const saved = localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '';
      if (isValidClientId(saved)) return saved.trim();
    } catch (e) {}
    return DEFAULT_CLIENT_ID;
  }

  function setClientId(rawId) {
    const clean = String(rawId || '').trim();
    if (!clean) {
      try { localStorage.removeItem(CLIENT_ID_STORAGE_KEY); } catch (e) {}
      resetClient();
      emit();
      return { ok: true, cleared: true };
    }
    if (!isValidClientId(clean)) {
      return { ok: false, message: 'OAuth Client ID không hợp lệ (phải có dạng xxxxxx.apps.googleusercontent.com).' };
    }
    try { localStorage.setItem(CLIENT_ID_STORAGE_KEY, clean); } catch (e) {}
    resetClient();
    initGoogleAuth(clean);
    emit();
    return { ok: true, clientId: clean };
  }

  function isAutoSyncEnabled() {
    try {
      const v = localStorage.getItem(AUTO_DRIVE_PREF_KEY);
      return v === null ? true : v === '1';
    } catch (e) {
      return true;
    }
  }

  function setAutoSyncEnabled(flag) {
    try {
      localStorage.setItem(AUTO_DRIVE_PREF_KEY, flag ? '1' : '0');
    } catch (e) {}
    emit();
  }

  function resetClient() {
    clearAccessToken();
    tokenClient = null;
    initializedClientId = '';
    authInitialized = false;
  }

  function setAccessToken(token, expiresInSeconds) {
    const expSec = typeof expiresInSeconds === 'number' && expiresInSeconds > 0 ? expiresInSeconds : DEFAULT_EXPIRY_S;
    cachedAccessToken = token;
    tokenExpiryTime = Date.now() + Math.max(60, expSec - EXPIRY_BUFFER_S) * 1000;
    emit();
  }

  function hasValidAccessToken() {
    return Boolean(cachedAccessToken && tokenExpiryTime && Date.now() < tokenExpiryTime);
  }

  function clearAccessToken() {
    cachedAccessToken = null;
    tokenExpiryTime = null;
    const reject = pendingReject;
    pendingResolve = null;
    pendingReject = null;
    inFlightRequest = null;
    if (reject) {
      try { reject(new Error('Authentication cleared')); } catch (e) {}
    }
    emit();
  }

  function revokeAccessToken() {
    const token = cachedAccessToken;
    clearAccessToken();
    if (token && typeof window !== 'undefined' && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try {
        window.google.accounts.oauth2.revoke(token, () => {});
      } catch (e) {}
    }
  }

  function initGoogleAuth(customClientId) {
    const cid = customClientId || getClientId();
    if (typeof window === 'undefined' || !window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      return false;
    }
    if (!isValidClientId(cid)) {
      return false;
    }
    if (authInitialized && initializedClientId === cid && tokenClient) {
      return true;
    }
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: cid,
      scope: SCOPES.join(' '),
      callback: (res) => {
        const resolve = pendingResolve;
        const reject = pendingReject;
        pendingResolve = null;
        pendingReject = null;
        if (res && res.error) {
          if (reject) reject(new Error(res.error_description || res.error));
          return;
        }
        if (!res || !res.access_token) {
          if (reject) reject(new Error('Không nhận được access_token từ Google Identity Services.'));
          return;
        }
        setAccessToken(res.access_token, res.expires_in || DEFAULT_EXPIRY_S);
        if (resolve) resolve(res.access_token);
      },
      error_callback: (err) => {
        const reject = pendingReject;
        pendingResolve = null;
        pendingReject = null;
        if (reject) reject(new Error((err && (err.message || err.type)) || 'popup_closed_or_blocked'));
      }
    });
    initializedClientId = cid;
    authInitialized = true;
    emit();
    return true;
  }

  let gsiLoadPromise = null;
  function ensureGsiLoaded() {
    if (typeof window !== 'undefined' && window.google && window.google.accounts && window.google.accounts.oauth2) {
      return Promise.resolve(true);
    }
    if (gsiLoadPromise) return gsiLoadPromise;
    gsiLoadPromise = new Promise((resolve) => {
      if (typeof document === 'undefined' || !document.head) {
        resolve(false);
        return;
      }
      const existing = Array.from(document.scripts || []).find(s => (s.getAttribute('src') || '').includes('accounts.google.com/gsi/client'));
      if (existing) {
        if (window.google && window.google.accounts && window.google.accounts.oauth2) {
          resolve(true);
          return;
        }
        existing.addEventListener('load', () => resolve(Boolean(window.google && window.google.accounts && window.google.accounts.oauth2)), { once: true });
        existing.addEventListener('error', () => { gsiLoadPromise = null; resolve(false); }, { once: true });
        return;
      }
      const el = document.createElement('script');
      el.src = 'https://accounts.google.com/gsi/client';
      el.async = true;
      el.defer = true;
      el.onload = () => {
        emit();
        resolve(Boolean(window.google && window.google.accounts && window.google.accounts.oauth2));
      };
      el.onerror = () => {
        gsiLoadPromise = null;
        resolve(false);
      };
      document.head.appendChild(el);
    });
    return gsiLoadPromise;
  }

  async function getAccessToken(options) {
    const opts = options || { interactive: true };
    const interactive = opts.interactive !== false;
    if (hasValidAccessToken() && cachedAccessToken) return cachedAccessToken;
    if (!interactive) throw new Error('Not authenticated');

    const cid = getClientId();
    if (!isValidClientId(cid)) {
      const err = new Error('Chưa cấu hình Google OAuth Client ID để tự động ghi lên Google Drive.');
      err.code = 'MISSING_CLIENT_ID';
      throw err;
    }

    if (typeof window === 'undefined' || !window.google || !window.google.accounts || !window.google.accounts.oauth2) {
      await ensureGsiLoaded();
    }

    if (!authInitialized || initializedClientId !== cid) {
      initGoogleAuth(cid);
    }
    if (!tokenClient) {
      const err = new Error('Không tải được thư viện Google Identity Services (GSI). Vui lòng kiểm tra kết nối mạng và thử lại.');
      err.code = 'GSI_NOT_LOADED';
      throw err;
    }
    if (inFlightRequest) return inFlightRequest;

    const client = tokenClient;
    inFlightRequest = new Promise((resolve, reject) => {
      const tid = window.setTimeout(() => {
        if (!pendingReject) return;
        pendingResolve = null;
        pendingReject = null;
        inFlightRequest = null;
        reject(new Error('Hết thời gian chờ cửa sổ cấp quyền Google Drive (timeout).'));
      }, AUTH_TIMEOUT_MS);

      pendingResolve = (t) => {
        window.clearTimeout(tid);
        inFlightRequest = null;
        resolve(t);
      };
      pendingReject = (e) => {
        window.clearTimeout(tid);
        inFlightRequest = null;
        reject(e);
      };

      try {
        const reqCfg = opts.prompt !== undefined ? { prompt: opts.prompt } : {};
        client.requestAccessToken(reqCfg);
      } catch (err) {
        window.clearTimeout(tid);
        pendingResolve = null;
        pendingReject = null;
        inFlightRequest = null;
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
    return inFlightRequest;
  }

  async function fetchWorkspaceApi(url, init, options) {
    const opts = options || { interactive: true };
    const token = await getAccessToken({ interactive: opts.interactive !== false });
    const reqInit = init || {};
    const headers = new Headers(reqInit.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    if (reqInit.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(url, Object.assign({}, reqInit, { headers }));
    if (res.status === 401) {
      clearAccessToken();
      const err = new Error('Phiên cấp quyền Google Drive đã hết hạn (401). Vui lòng kết nối lại Google Drive.');
      err.status = 401;
      throw err;
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Google Drive API (${res.status}): ${txt || res.statusText}`);
    }
    if (res.status === 204) return undefined;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) return res.json();
    return res.text();
  }

  function cleanQuestionForDrive(q) {
    const c = Object.assign({}, q);
    if (c.svg) {
      c.svg = String(c.svg).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
    }
    c.approvalStatus = 'approved';
    delete c._source;
    delete c._localModified;
    delete c._localUpdatedAt;
    delete c._usageOnlyModified;
    delete c._allowDuplicate;
    return c;
  }

  function buildAuthorSlug() {
    const user = ExamApp.CloudBank && ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus().user : null;
    const name = (user && user.displayName) ? String(user.displayName) : 'GiaoVien';
    return name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 24) || 'GiaoVien';
  }

  function mergeQuestionsBySig(existingList, incomingList) {
    const sigOf = (q) => {
      if (ExamApp.Store && typeof ExamApp.Store.computeQuestionSig === 'function') {
        return ExamApp.Store.computeQuestionSig(q);
      }
      return `${q.subject || 'math'}|${q.type || 'mcq'}|${String(q.content || '').trim().toLowerCase()}`;
    };
    const bySig = new Map();
    (Array.isArray(existingList) ? existingList : []).forEach(raw => {
      if (!raw || !String(raw.content || '').trim()) return;
      const clean = cleanQuestionForDrive(raw);
      bySig.set(sigOf(clean), clean);
    });
    let added = 0;
    let updated = 0;
    (Array.isArray(incomingList) ? incomingList : []).forEach(raw => {
      if (!raw || !String(raw.content || '').trim()) return;
      const clean = cleanQuestionForDrive(raw);
      const s = sigOf(clean);
      if (bySig.has(s)) {
        // Cập nhật phân loại Bài học / Mức độ mới nhất nếu có
        const prev = bySig.get(s);
        bySig.set(s, Object.assign({}, prev, clean));
        updated++;
      } else {
        bySig.set(s, clean);
        added++;
      }
    });
    return {
      merged: Array.from(bySig.values()),
      added,
      updated
    };
  }

  async function findExistingContributionFile(fileName, parentFolderId, interactive) {
    const safeName = String(fileName || '').replace(/'/g, "\\'");
    const q = `name = '${safeName}' and '${parentFolderId}' in parents and trashed = false`;
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,webViewLink,modifiedTime)&pageSize=5&supportsAllDrives=true&includeItemsFromAllDrives=true`;
    const data = await fetchWorkspaceApi(url, { method: 'GET' }, { interactive });
    const files = (data && Array.isArray(data.files)) ? data.files : [];
    return files[0] || null;
  }

  async function readDriveJsonFile(fileId, interactive) {
    const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
    const raw = await fetchWorkspaceApi(url, { method: 'GET' }, { interactive });
    if (typeof raw === 'string') {
      return JSON.parse(raw);
    }
    return raw;
  }

  async function createMultipartJsonFile(fileName, parentFolderId, jsonString, interactive) {
    const boundary = '-------ExamAppDriveBoundary' + Date.now().toString(36);
    const metadata = {
      name: fileName,
      mimeType: 'application/json',
      parents: [parentFolderId]
    };
    const multipartBody = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      JSON.stringify(metadata),
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      jsonString,
      `--${boundary}--`,
      ''
    ].join('\r\n');

    const url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,modifiedTime&supportsAllDrives=true';
    return fetchWorkspaceApi(url, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    }, { interactive });
  }

  async function updateJsonFileInPlace(fileId, jsonString, interactive) {
    const url = `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,webViewLink,modifiedTime&supportsAllDrives=true`;
    return fetchWorkspaceApi(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8'
      },
      body: jsonString
    }, { interactive });
  }

  /**
   * Trực tiếp đẩy & gộp danh sách câu hỏi lên thư mục Dong_Gop_Tu_Giao_Vien trên Google Drive.
   * Mỗi giáo viên + môn học giữ 1 tệp JSON gọn gàng (tự động gộp câu mới + lọc trùng khi cập nhật lại).
   */
  async function uploadQuestionsToDrive(questions, opts) {
    const o = opts || {};
    const interactive = o.interactive !== false;
    const list = Array.isArray(questions) ? questions.filter(q => q && String(q.content || '').trim()) : [];
    if (list.length === 0) {
      return { uploaded: 0, totalInFile: 0, fileId: '', fileName: '', webViewLink: '' };
    }

    const drive = getDriveFolderConfig();
    const targetFolderId = o.parentFolderId || drive.contributeFolderId;
    const subjs = Array.from(new Set(list.map(q => q.subject || 'math')));
    const subjTag = subjs.length === 1 ? subjs[0] : 'TongHop';
    const authorSlug = buildAuthorSlug();
    const fileName = o.fileName || `NganHang_${subjTag}_${authorSlug}.json`;

    const user = ExamApp.CloudBank && ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus().user : null;
    const authorName = (user && user.displayName) ? user.displayName : 'Giáo viên';

    // Tự động phân loại bổ sung Bài học / Mức độ nếu còn thiếu
    const preparedList = list.map(q => {
      if (ExamApp.CloudBank && typeof ExamApp.CloudBank.autoClassifyQuestionForSharedBank === 'function') {
        return ExamApp.CloudBank.autoClassifyQuestionForSharedBank(q).prepared;
      }
      return q;
    });

    // Kiểm tra xem tệp của giáo viên + môn này đã tồn tại trong thư mục đóng góp chưa (app-created)
    let existingFile = null;
    let existingQuestions = [];
    try {
      existingFile = await findExistingContributionFile(fileName, targetFolderId, interactive);
      if (existingFile && existingFile.id) {
        const prevPkg = await readDriveJsonFile(existingFile.id, interactive);
        existingQuestions = Array.isArray(prevPkg) ? prevPkg : (Array.isArray(prevPkg && prevPkg.questions) ? prevPkg.questions : []);
      }
    } catch (readErr) {
      // Nếu chưa đọc được tệp cũ, tạo tệp mới gọn gàng
      existingFile = null;
      existingQuestions = [];
    }

    const { merged, added, updated } = mergeQuestionsBySig(existingQuestions, preparedList);
    const pkg = {
      version: '1.0',
      name: `Ngân hàng câu hỏi dùng chung (${subjTag} · ${authorName})`,
      school: 'Trường PTDTNT tỉnh Tây Ninh',
      authorName,
      subject: subjs.length === 1 ? subjs[0] : 'all',
      updatedAt: new Date().toISOString(),
      totalQuestions: merged.length,
      questions: merged
    };
    const jsonString = JSON.stringify(pkg, null, 2);

    const savedMeta = (existingFile && existingFile.id)
      ? await updateJsonFileInPlace(existingFile.id, jsonString, interactive)
      : await createMultipartJsonFile(fileName, targetFolderId, jsonString, interactive);

    // Đánh dấu cục bộ là đã đồng bộ lên kho dùng chung để không bị lặp thông báo chưa đồng bộ
    if (ExamApp.Store && typeof ExamApp.Store.getState === 'function') {
      const bank = ExamApp.Store.getState().questionBank || [];
      const syncedIdSet = new Set(list.map(q => q.id).filter(Boolean));
      let touched = false;
      bank.forEach(item => {
        if (item && item.id && syncedIdSet.has(item.id) && item._source !== 'cloud') {
          item._driveSyncedAt = Date.now();
          item._driveFileId = savedMeta && savedMeta.id ? savedMeta.id : '';
          touched = true;
        }
      });
      if (touched && typeof ExamApp.Store.save === 'function') {
        try { ExamApp.Store.save(); } catch (e) {}
      }
    }

    lastSyncInfo = {
      fileId: savedMeta && savedMeta.id ? savedMeta.id : '',
      fileName: savedMeta && savedMeta.name ? savedMeta.name : fileName,
      webViewLink: savedMeta && savedMeta.webViewLink ? savedMeta.webViewLink : drive.contributeFolderUrl,
      modifiedTime: savedMeta && savedMeta.modifiedTime ? savedMeta.modifiedTime : new Date().toISOString(),
      added,
      updated,
      totalInFile: merged.length,
      isUpdate: Boolean(existingFile && existingFile.id)
    };
    emit();

    return {
      uploaded: preparedList.length,
      added,
      updated,
      totalInFile: merged.length,
      fileId: lastSyncInfo.fileId,
      fileName: lastSyncInfo.fileName,
      webViewLink: lastSyncInfo.webViewLink,
      isUpdate: lastSyncInfo.isUpdate
    };
  }

  /**
   * Tự động cập nhật ngầm lên Google Drive nếu giáo viên đã bật tùy chọn và đã cấp quyền phiên hiện tại.
   * Không bao giờ tự bật popup ngoài ý muốn.
   */
  async function autoSyncIfAuthorized(questions, opts) {
    if (!isAutoSyncEnabled() || !hasValidAccessToken()) {
      return { skipped: true, reason: 'not_authorized' };
    }
    try {
      return await uploadQuestionsToDrive(questions, Object.assign({}, opts, { interactive: false }));
    } catch (err) {
      console.warn('Auto Drive sync skipped:', err && err.message ? err.message : err);
      return { skipped: true, error: err && err.message ? err.message : String(err) };
    }
  }

  /**
   * Liệt kê các tệp JSON do ứng dụng tạo trong thư mục đóng góp để nhập nhanh.
   */
  async function listMyAppDriveFiles(interactive) {
    const drive = getDriveFolderConfig();
    const q = `'${drive.contributeFolderId}' in parents and mimeType = 'application/json' and trashed = false`;
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,webViewLink,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=20&supportsAllDrives=true&includeItemsFromAllDrives=true`;
    const data = await fetchWorkspaceApi(url, { method: 'GET' }, { interactive: interactive !== false });
    return (data && Array.isArray(data.files)) ? data.files : [];
  }

  function renderGsiDriveButtonHtml(btnId, label) {
    const esc = (s) => (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml)
      ? ExamApp.MathRenderer.escapeHtml(s)
      : String(s || '');
    return `<button type="button" id="${esc(btnId)}" class="gsi-material-button btn btn-sm" style="display:inline-flex;align-items:center;gap:8px;background:#ffffff;color:#1f2937;border:1px solid #cbd5e1;font-weight:600;box-shadow:0 1px 2px rgba(15,23,42,0.06);">
      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style="width:16px;height:16px;flex-shrink:0;" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
      </svg>
      <span>${esc(label || 'Kết nối Google Drive tự động')}</span>
    </button>`;
  }

  function getStatus() {
    const cid = getClientId();
    return {
      hasClientId: isValidClientId(cid),
      clientId: cid,
      gsiReady: Boolean(typeof window !== 'undefined' && window.google && window.google.accounts && window.google.accounts.oauth2),
      authorized: hasValidAccessToken(),
      autoSyncEnabled: isAutoSyncEnabled(),
      lastSyncInfo,
      consoleClientsUrl: CONSOLE_CLIENTS_URL,
      consoleAudienceUrl: CONSOLE_AUDIENCE_URL,
      drive: getDriveFolderConfig()
    };
  }

  // Tự động xóa token Google Drive trong RAM khi giáo viên đăng xuất khỏi Firebase
  if (ExamApp.CloudBank && typeof ExamApp.CloudBank.onStateChange === 'function') {
    ExamApp.CloudBank.onStateChange((st) => {
      if (!st || !st.signedIn) {
        clearAccessToken();
      }
    });
  }

  ExamApp.DriveBank = {
    SCOPES,
    PROJECT_ID,
    CONSOLE_CLIENTS_URL,
    CONSOLE_AUDIENCE_URL,
    getClientId,
    setClientId,
    isValidClientId,
    isAutoSyncEnabled,
    setAutoSyncEnabled,
    initGoogleAuth,
    setAccessToken,
    hasValidAccessToken,
    clearAccessToken,
    revokeAccessToken,
    getAccessToken,
    fetchWorkspaceApi,
    uploadQuestionsToDrive,
    autoSyncIfAuthorized,
    listMyAppDriveFiles,
    readDriveJsonFile,
    renderGsiDriveButtonHtml,
    getStatus,
    onStateChange
  };
})();
