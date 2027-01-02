window.ExamApp = window.ExamApp || {};

(function () {
  const TAB_VIEWS = {
    account: () => ExamApp.UI.Account,
    setup: () => ExamApp.UI.Setup,
    matrix: () => ExamApp.UI.Matrix,
    spec: () => ExamApp.UI.Spec,
    bank: () => ExamApp.UI.Bank,
    exam: () => ExamApp.UI.Exam,
    export: () => ExamApp.UI.Export
  };

  function showToast(msg, type = 'info', opts) {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    while (box.children.length >= 4) {
      box.firstElementChild.remove();
    }
    const text = String(msg || '');
    const baseMs = (type === 'error' || type === 'warn') ? 5600 : 3800;
    const durationMs = (opts && Number(opts.duration)) || (baseMs + (text.length > 95 ? 1400 : 0));

    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const msgSpan = document.createElement('span');
    msgSpan.className = 'toast-msg';
    msgSpan.textContent = text;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Đóng thông báo');
    closeBtn.textContent = '×';

    div.appendChild(msgSpan);
    div.appendChild(closeBtn);
    box.appendChild(div);

    let remaining = durationMs;
    let startedAt = Date.now();
    let timer = null;
    const dismiss = () => {
      if (timer) clearTimeout(timer);
      div.remove();
    };
    const startTimer = () => {
      startedAt = Date.now();
      timer = setTimeout(dismiss, Math.max(800, remaining));
    };
    div.addEventListener('mouseenter', () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
        remaining = Math.max(1200, remaining - (Date.now() - startedAt));
      }
    });
    div.addEventListener('mouseleave', () => {
      if (!timer && div.isConnected) startTimer();
    });
    closeBtn.addEventListener('click', dismiss);
    startTimer();
  }

  // Ngăn xếp Modal (Modal Stack): giữ trọn trạng thái DOM & dữ liệu nhập dở của modal cha khi mở modal con
  const modalStack = [];
  let activeModalMeta = null;

  function isAuthoringModalTitle(title) {
    return /(soạn|chỉnh sửa|sửa câu|tạo hồ sơ|cấu hình|thêm mới|biên tập)/i.test(String(title || ''));
  }

  function markModalDirty(isDirty) {
    if (activeModalMeta) activeModalMeta.dirty = Boolean(isDirty);
  }

  function getFocusableIn(el) {
    if (!el) return [];
    return Array.from(el.querySelectorAll('button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(node => node.offsetParent !== null);
  }

  function openModal(title, bodyHtml, footerHtml, onMount, opts) {
    const backdrop = document.getElementById('modalBackdrop');
    const box = backdrop ? backdrop.querySelector('.modal-box') : null;
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    const footerEl = document.getElementById('modalFooter');
    if (!backdrop || !titleEl || !bodyEl || !footerEl) return;

    const o = opts || {};
    const prevFocused = (typeof document !== 'undefined' && document.activeElement) ? document.activeElement : null;

    if (backdrop.classList.contains('open') && activeModalMeta && !o.replace) {
      // Bảo lưu nguyên vẹn DOM con (giá trị input, listener, cuộn) của modal hiện tại vào ngăn xếp
      const bodyFrag = document.createDocumentFragment();
      while (bodyEl.firstChild) bodyFrag.appendChild(bodyEl.firstChild);
      const footerFrag = document.createDocumentFragment();
      while (footerEl.firstChild) footerFrag.appendChild(footerEl.firstChild);
      modalStack.push({
        title: titleEl.textContent,
        bodyFrag,
        footerFrag,
        scrollTop: bodyEl.scrollTop || 0,
        wideClass: Boolean(box && box.classList.contains('modal-wide')),
        maxWidth: box ? box.style.maxWidth : '',
        meta: activeModalMeta
      });
    } else if (o.replace) {
      modalStack.length = 0;
    }

    if (box) {
      box.classList.remove('modal-wide');
      box.style.maxWidth = '';
    }
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    bodyEl.scrollTop = 0;
    footerEl.innerHTML = footerHtml || '';
    backdrop.classList.add('open');

    activeModalMeta = {
      title: String(title || ''),
      trackDirty: o.trackDirty !== undefined ? Boolean(o.trackDirty) : isAuthoringModalTitle(title),
      dirty: false,
      prevFocus: prevFocused
    };

    if (typeof onMount === 'function') onMount(backdrop);

    // Đưa tiêu điểm vào phần tử đầu tiên trong hộp thoại để hỗ trợ điều hướng bàn phím chuẩn A11y
    setTimeout(() => {
      const focusables = getFocusableIn(box || backdrop);
      if (focusables.length > 0 && !backdrop.contains(document.activeElement)) {
        try { focusables[0].focus(); } catch (_) {}
      }
    }, 20);
  }

  function performCloseModalNow() {
    const backdrop = document.getElementById('modalBackdrop');
    const box = backdrop ? backdrop.querySelector('.modal-box') : null;
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    const footerEl = document.getElementById('modalFooter');
    const closingMeta = activeModalMeta;

    if (modalStack.length > 0 && backdrop && titleEl && bodyEl && footerEl) {
      const prev = modalStack.pop();
      titleEl.textContent = prev.title;
      bodyEl.innerHTML = '';
      bodyEl.appendChild(prev.bodyFrag);
      footerEl.innerHTML = '';
      footerEl.appendChild(prev.footerFrag);
      if (box) {
        box.classList.toggle('modal-wide', Boolean(prev.wideClass));
        box.style.maxWidth = prev.maxWidth || '';
      }
      bodyEl.scrollTop = prev.scrollTop || 0;
      activeModalMeta = prev.meta || null;
      return;
    }

    activeModalMeta = null;
    if (backdrop) {
      backdrop.classList.remove('open');
      if (box) {
        box.classList.remove('modal-wide');
        box.style.maxWidth = '';
      }
    }
    if (closingMeta && closingMeta.prevFocus && typeof closingMeta.prevFocus.focus === 'function' && closingMeta.prevFocus.isConnected) {
      try { closingMeta.prevFocus.focus(); } catch (_) {}
    }
  }

  function closeModal() {
    performCloseModalNow();
  }

  function requestCloseModal() {
    if (activeModalMeta && activeModalMeta.trackDirty && activeModalMeta.dirty && typeof confirmDialog === 'function') {
      confirmDialog('Thầy/cô đang có nội dung chỉnh sửa chưa lưu. Bạn có chắc muốn đóng hộp thoại này không?', {
        title: 'Chưa lưu thay đổi',
        okLabel: 'Đóng không lưu',
        cancelLabel: 'Quay lại sửa',
        danger: true
      }).then((ok) => {
        if (ok) performCloseModalNow();
      });
      return;
    }
    performCloseModalNow();
  }

  // Hộp thoại xác nhận / nhập liệu dùng giao diện đồng bộ (lớp phủ riêng z-index cao hơn #modalBackdrop để không đè mất modal đang mở)
  function confirmDialog(message, opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      if (typeof document === 'undefined' || !document.body) {
        resolve(true);
        return;
      }
      const esc = (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml)
        ? ExamApp.MathRenderer.escapeHtml
        : (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const old = document.getElementById('appConfirmOverlay');
      if (old) old.remove();
      const overlay = document.createElement('div');
      overlay.id = 'appConfirmOverlay';
      overlay.className = 'modal-backdrop open';
      overlay.style.zIndex = '11000';
      const title = o.title || 'Xác nhận thao tác';
      const okLabel = o.okText || o.okLabel || 'Đồng ý';
      const cancelLabel = o.cancelText || o.cancelLabel || 'Hủy';
      const okClass = o.danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';
      overlay.innerHTML = `
        <div class="modal-box" role="alertdialog" aria-modal="true" style="max-width:460px;">
          <div class="modal-header">
            <h3>${esc(title)}</h3>
            <button type="button" class="modal-close" data-act="cancel" aria-label="Đóng">&times;</button>
          </div>
          <div class="modal-body" style="font-size:13.5px;line-height:1.6;color:#1e293b;white-space:pre-line;">${esc(message || '')}</div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline btn-sm" data-act="cancel">${esc(cancelLabel)}</button>
            <button type="button" class="${okClass}" data-act="ok">${esc(okLabel)}</button>
          </div>
        </div>
      `;
      const finish = (val) => {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); finish(false); }
        else if (e.key === 'Enter') { e.stopPropagation(); finish(true); }
      };
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target.closest('[data-act="cancel"]')) finish(false);
        else if (e.target.closest('[data-act="ok"]')) finish(true);
      });
      document.body.appendChild(overlay);
      const okBtn = overlay.querySelector('[data-act="ok"]');
      if (okBtn) okBtn.focus();
    });
  }

  function promptDialog(message, defaultVal, opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      if (typeof document === 'undefined' || !document.body) {
        resolve(defaultVal !== undefined ? String(defaultVal) : null);
        return;
      }
      const esc = (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml)
        ? ExamApp.MathRenderer.escapeHtml
        : (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const old = document.getElementById('appConfirmOverlay');
      if (old) old.remove();
      const overlay = document.createElement('div');
      overlay.id = 'appConfirmOverlay';
      overlay.className = 'modal-backdrop open';
      overlay.style.zIndex = '11000';
      const title = o.title || 'Nhập thông tin';
      const okLabel = o.okLabel || 'Xác nhận';
      const cancelLabel = o.cancelLabel || 'Hủy';
      overlay.innerHTML = `
        <div class="modal-box" role="dialog" aria-modal="true" style="max-width:480px;">
          <div class="modal-header">
            <h3>${esc(title)}</h3>
            <button type="button" class="modal-close" data-act="cancel" aria-label="Đóng">&times;</button>
          </div>
          <div class="modal-body" style="font-size:13.5px;line-height:1.55;color:#1e293b;">
            <div style="margin-bottom:8px;white-space:pre-line;">${esc(message || '')}</div>
            <input type="text" class="form-control" id="appPromptInput" value="${esc(defaultVal !== undefined && defaultVal !== null ? String(defaultVal) : '')}" placeholder="${esc(o.placeholder || '')}">
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline btn-sm" data-act="cancel">${esc(cancelLabel)}</button>
            <button type="button" class="btn btn-primary btn-sm" data-act="ok">${esc(okLabel)}</button>
          </div>
        </div>
      `;
      const inp = overlay.querySelector('#appPromptInput');
      const finish = (val) => {
        document.removeEventListener('keydown', onKey);
        overlay.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); finish(null); }
        else if (e.key === 'Enter') { e.stopPropagation(); finish(inp ? inp.value : ''); }
      };
      document.addEventListener('keydown', onKey);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target.closest('[data-act="cancel"]')) finish(null);
        else if (e.target.closest('[data-act="ok"]')) finish(inp ? inp.value : '');
      });
      document.body.appendChild(overlay);
      if (inp) { inp.focus(); inp.select(); }
    });
  }

  function refreshProfileSelect() {
    const sel = document.getElementById('profileSelect');
    const state = ExamApp.Store.getState();
    const esc = ExamApp.MathRenderer.escapeHtml;
    const profiles = (typeof ExamApp.Store.getVisibleProfiles === 'function')
      ? ExamApp.Store.getVisibleProfiles()
      : (state.profiles || []);
    const active = ExamApp.Store.getActiveProfile();
    const activeId = active ? active.id : state.activeProfileId;
    sel.innerHTML = profiles.map(p => {
      const m = p.meta;
      const subj = ExamApp.Presets.getSubjectName(m.subject);
      const label = `${subj} ${m.grade} – ${m.examType}`;
      return `<option value="${esc(p.id)}" ${p.id === activeId ? 'selected' : ''}>${esc(label)}</option>`;
    }).join('');
  }

  function refreshHeader() {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;

    const subjLabel = ExamApp.Presets.getSubjectFullName(m.subject);
    const bookName = ExamApp.Presets.getSubjectBookName(m.subject);
    const brandEl = document.getElementById('sidebarBrandGroup');
    if (brandEl) {
      const subjInfo = (ExamApp.Presets && typeof ExamApp.Presets.getSubjectInfo === 'function')
        ? ExamApp.Presets.getSubjectInfo(m.subject)
        : null;
      const grp = String(m.group || (subjInfo && subjInfo.defaultGroup) || 'Soạn đề Đa môn').trim();
      brandEl.textContent = grp.length <= 26 ? grp : `Môn ${ExamApp.Presets.getSubjectName(m.subject)}`;
    }
    document.getElementById('topbarTitle').textContent = `${m.examType} – Môn ${subjLabel} – Lớp ${m.grade}`;
    document.getElementById('topbarMeta').innerHTML = `
      <span>🏫 ${ExamApp.MathRenderer.escapeHtml(m.school)}</span>
      <span>📚 SGK thống nhất: ${ExamApp.MathRenderer.escapeHtml(bookName)}</span>
    `;

    const ptsOk = Math.abs(stats.totalPoints - 10) <= 0.01;

    document.getElementById('topbarStats').innerHTML = `
      <span class="stat-pill ${ptsOk ? 'ok' : 'error'}">Tổng điểm: ${fmt(stats.totalPoints)} / 10</span>
      <span class="stat-pill">Biết ${fmt(stats.levelPercents.biet)}% · Hiểu ${fmt(stats.levelPercents.hieu)}% · VD ${fmt(stats.levelPercents.vd)}%</span>
    `;

    const esc = ExamApp.MathRenderer.escapeHtml;
    const aiSt = (ExamApp.GeminiAI && typeof ExamApp.GeminiAI.getSharedApiStatus === 'function')
      ? ExamApp.GeminiAI.getSharedApiStatus()
      : { ready: false, status: 'empty' };
    const cst = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function')
      ? ExamApp.CloudBank.getStatus()
      : { isHttp: false, signedIn: false, user: null, pendingUsersCount: 0, cloudCount: 0 };

    const topAccBtn = document.getElementById('btnTopbarAccount');
    if (topAccBtn) {
      const pUsers = (cst.user && cst.user.isAdmin) ? (cst.pendingUsersCount || 0) : 0;
      const pProfs = (cst.user && cst.user.isAdmin) ? (cst.pendingProfilesCount || 0) : 0;
      const pCnt = pUsers + pProfs;
      const shortName = (cst.signedIn && cst.user)
        ? String(cst.user.displayName || 'Tài khoản').trim().split(/\s+/).slice(-2).join(' ')
        : (cst.isHttp ? 'Tài khoản' : 'Cài đặt');
      topAccBtn.style.display = 'inline-flex';
      topAccBtn.style.alignItems = 'center';
      topAccBtn.style.gap = '4px';
      if (pCnt > 0) {
        topAccBtn.style.background = '#fffbeb';
        topAccBtn.style.color = '#92400e';
        topAccBtn.style.borderColor = '#fcd34d';
      } else if (cst.signedIn) {
        topAccBtn.style.background = '#f0fdf4';
        topAccBtn.style.color = '#15803d';
        topAccBtn.style.borderColor = '#86efac';
      } else {
        topAccBtn.style.background = '';
        topAccBtn.style.color = '';
        topAccBtn.style.borderColor = '';
      }
      topAccBtn.innerHTML = `<span>${cst.user && cst.user.isAdmin ? '👑' : '⚙️'} ${esc(shortName)}</span>${pCnt > 0 ? `<span class="admin-pending-pill" title="${pUsers} tài khoản + ${pProfs} đề chờ duyệt">${pCnt}</span>` : ''}`;
      topAccBtn.title = 'Mở tab Tài khoản & Cài đặt';
    }

    const navBadge = document.getElementById('navAccountBadge');
    if (navBadge) {
      const pCnt = (cst.user && cst.user.isAdmin) ? ((cst.pendingUsersCount || 0) + (cst.pendingProfilesCount || 0)) : 0;
      if (pCnt > 0) {
        navBadge.innerHTML = `<span class="admin-pending-pill">${pCnt}</span>`;
      } else {
        navBadge.innerHTML = '';
      }
    }

    updateSidebarStepBadges(profile, stats);
    updateAutosavePill();
  }

  function updateSidebarStepBadges(profile, stats) {
    if (!profile || !stats) return;
    const setDot = (tabId, status, title) => {
      const el = document.getElementById('navStatus-' + tabId);
      if (!el) return;
      el.className = 'nav-status-dot' + (status ? ' is-' + status : '');
      el.textContent = status === 'ok' ? '✓' : (status === 'warn' ? '!' : '');
      if (title) el.title = title;
      else el.removeAttribute('title');
    };

    // Bước 1: Thiết lập
    const hasMeta = Boolean(profile.meta && profile.meta.subject && profile.meta.grade);
    setDot('setup', hasMeta ? 'ok' : 'warn', hasMeta ? 'Thiết lập & thang điểm đã sẵn sàng' : 'Chưa chọn môn hoặc khối lớp');

    // Bước 2: Ma trận
    const reqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
      ? ExamApp.Mixer.getMatrixRequirements(profile)
      : { mcq: [], tf: [], short: [], essay: [] };
    const needTotal = (reqs.mcq || []).length + (reqs.tf || []).length + (reqs.short || []).length + (reqs.essay || []).length;
    const ptsOk = Math.abs((stats.totalPoints || 0) - 10) <= 0.01 && needTotal > 0;
    const fmt = ExamApp.Store.formatVnNum;
    setDot('matrix', ptsOk ? 'ok' : 'warn', ptsOk
      ? `Ma trận chuẩn 10,0đ (${needTotal} câu)`
      : `Tổng điểm Ma trận đang là ${fmt(stats.totalPoints || 0)} / 10,0đ`);

    // Bước 3: Bảng đặc tả (kiểm tra các dòng có câu hỏi đã đủ YCCĐ theo đúng mức độ chưa)
    const activeRows = (profile.matrixRows || []).filter(r => {
      const c = r && r.counts;
      if (!c) return false;
      return ['mcq', 'tf', 'short', 'essay'].some(t => ((c[t] && ((c[t].biet || 0) + (c[t].hieu || 0) + (c[t].vd || 0))) || 0) > 0);
    });
    const missingYccd = activeRows.filter(r => {
      const y = (r && r.yccd) || {};
      const c = r.counts || {};
      const sumLv = (lv) => ['mcq', 'tf', 'short', 'essay'].reduce((s, t) => s + ((c[t] && c[t][lv]) || 0), 0);
      return (sumLv('biet') > 0 && !String(y.biet || '').trim())
        || (sumLv('hieu') > 0 && !String(y.hieu || '').trim())
        || (sumLv('vd') > 0 && !String(y.vd || '').trim());
    }).length;
    const specOk = activeRows.length > 0 && missingYccd === 0;
    setDot('spec', specOk ? 'ok' : (activeRows.length > 0 ? 'warn' : ''), specOk
      ? 'Bảng đặc tả đã đủ YCCĐ cho toàn bộ đơn vị kiến thức'
      : (missingYccd > 0 ? `Còn ${missingYccd} bài chưa điền YCCĐ` : 'Chưa có đơn vị kiến thức trong Ma trận'));

    // Bước 4: Đề gốc
    const assigned = (ExamApp.Mixer && typeof ExamApp.Mixer.getAssignedObj === 'function')
      ? ExamApp.Mixer.getAssignedObj(profile, 'official')
      : { mcq: [], tf: [], short: [], essay: [] };
    const haveTotal = (assigned.mcq || []).filter(Boolean).length
      + (assigned.tf || []).filter(Boolean).length
      + (assigned.short || []).filter(Boolean).length
      + (assigned.essay || []).filter(Boolean).length;
    const examOk = needTotal > 0 && haveTotal === needTotal
      && (reqs.mcq || []).length === (assigned.mcq || []).filter(Boolean).length
      && (reqs.tf || []).length === (assigned.tf || []).filter(Boolean).length
      && (reqs.short || []).length === (assigned.short || []).filter(Boolean).length
      && (reqs.essay || []).length === (assigned.essay || []).filter(Boolean).length;
    setDot('exam', examOk ? 'ok' : (needTotal > 0 ? 'warn' : ''), examOk
      ? `Đề gốc đã gắn đủ ${haveTotal}/${needTotal} câu hỏi`
      : `Đề gốc hiện có ${haveTotal}/${needTotal} câu khớp Ma trận`);

    // Bước 5: Xuất Word / Excel & Ôn tập
    setDot('export', (ptsOk && examOk) ? 'ok' : '', (ptsOk && examOk)
      ? 'Sẵn sàng xuất trọn bộ Word / Excel / Đề ôn tập'
      : 'Hoàn thiện Ma trận 10đ và Đề gốc để xuất bản');
  }

  function updateAutosavePill(detail) {
    const pill = document.getElementById('autosaveStatusPill');
    if (!pill) return;
    const st = (ExamApp.Store && typeof ExamApp.Store.getState === 'function') ? ExamApp.Store.getState() : null;
    const iso = (detail && detail.ts) || (st && st.settings && st.settings.lastSavedAt) || '';
    let hm = '';
    if (iso) {
      try {
        const d = new Date(iso);
        if (!isNaN(d.getTime())) {
          hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        }
      } catch (_) {}
    }
    pill.textContent = hm ? `✓ Đã lưu ${hm}` : '✓ Đã lưu';
    pill.classList.add('is-pulse');
    clearTimeout(pill._pulseTimer);
    pill._pulseTimer = setTimeout(() => pill.classList.remove('is-pulse'), 900);
  }

  function getTheme() {
    try {
      return localStorage.getItem('examapp_theme') === 'dark' ? 'dark' : 'light';
    } catch (_) {
      return 'light';
    }
  }

  function applyTheme(theme) {
    const mode = theme === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem('examapp_theme', mode); } catch (_) {}
    if (typeof document !== 'undefined' && document.documentElement) {
      if (mode === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
      const mc = document.getElementById('metaThemeColor');
      if (mc) mc.setAttribute('content', mode === 'dark' ? '#091526' : '#0b2239');
    }
    const btn = document.getElementById('btnToggleTheme');
    if (btn) {
      btn.textContent = mode === 'dark' ? '☀️ Sáng' : '🌙 Tối';
      btn.title = mode === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang chế độ Nền tối bảo vệ mắt khi soạn đề buổi tối';
      btn.setAttribute('aria-pressed', mode === 'dark' ? 'true' : 'false');
    }
  }

  function toggleTheme() {
    const next = getTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    showToast(next === 'dark' ? '🌙 Đã bật chế độ Nền tối bảo vệ mắt.' : '☀️ Đã chuyển về giao diện Sáng.', 'info', { duration: 2200 });
  }

  function closeSidebarDrawer() {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const btn = document.getElementById('btnMobileMenu');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('sidebar-drawer-open');
  }

  function toggleSidebarDrawer() {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const btn = document.getElementById('btnMobileMenu');
    if (!sidebar) return;
    const isOpen = sidebar.classList.toggle('open');
    if (backdrop) backdrop.classList.toggle('open', isOpen);
    if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    document.body.classList.toggle('sidebar-drawer-open', isOpen);
  }

  function scrollPageToTop() {
    const doScroll = () => {
      try {
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          try {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          } catch (_) {
            window.scrollTo(0, 0);
          }
        }
        if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
        if (document.documentElement) document.documentElement.scrollTop = 0;
        if (document.body) document.body.scrollTop = 0;
        const mainEl = document.querySelector('.main-content');
        if (mainEl) mainEl.scrollTop = 0;
        const wsEl = document.getElementById('workspace');
        if (wsEl) wsEl.scrollTop = 0;
      } catch (e) {}
    };
    doScroll();
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        doScroll();
        window.requestAnimationFrame(doScroll);
      });
    }
    setTimeout(doScroll, 60);
  }

  const LAZY_VERSION = '20270102_pwa1';
  const LAZY_GROUPS = {
    ai: {
      check: () => Boolean(ExamApp.GeminiAI),
      files: ['js/gemini-ai.js']
    },
    drive: {
      check: () => Boolean(ExamApp.DriveBank),
      files: ['js/google-drive-bank.js']
    },
    help: {
      check: () => Boolean(ExamApp.UI && ExamApp.UI.Help),
      files: ['js/ui-help.js']
    },
    account: {
      check: () => Boolean(ExamApp.UI && ExamApp.UI.Account),
      files: ['js/ui-account.js']
    },
    matrix: {
      check: () => Boolean(ExamApp.UI && ExamApp.UI.Matrix),
      files: ['js/ui-matrix.js']
    },
    spec: {
      check: () => Boolean(ExamApp.UI && ExamApp.UI.Spec),
      files: ['js/ui-spec.js']
    },
    exam: {
      check: () => Boolean(ExamApp.SolidBuilder && ExamApp.UI && ExamApp.UI.Exam),
      files: [
        'js/solid-svg.js',
        'js/ui-exam.js'
      ]
    },
    export: {
      check: () => Boolean(ExamApp.DocxExport && ExamApp.PracticeExport && ExamApp.XlsxExport && ExamApp.BankExport && ExamApp.UI && ExamApp.UI.Export),
      files: [
        'js/omml-math.js',
        'js/mathtype-mtef.js',
        'js/docx-export.js',
        'js/pdf-export.js',
        'js/omr-export.js',
        'js/practice-export.js',
        'js/bank-export.js',
        'js/xlsx-export.js',
        'js/ui-export.js'
      ],
      optionalCdn: [
        'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'
      ]
    },
    importer: {
      check: () => Boolean(ExamApp.ExamImporter && ExamApp.UI && ExamApp.UI.Importer),
      files: [
        'js/mathtype-mtef.js',
        'js/exam-importer.js',
        'js/ui-importer.js'
      ],
      optionalCdn: [
        'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'
      ]
    },
    bank: {
      check: () => Boolean(ExamApp.SolidBuilder && ExamApp.UI && ExamApp.UI.Bank),
      files: [
        'js/solid-svg.js',
        'js/ui-bank.js'
      ]
    },
    practice: {
      check: () => Boolean(ExamApp.StudentPractice),
      files: ['js/student-practice.js']
    }
  };
  const TAB_LAZY_DEPS = {
    account: ['ai', 'drive', 'help', 'account'],
    matrix: ['ai', 'matrix'],
    spec: ['ai', 'spec'],
    exam: ['ai', 'exam', 'bank', 'export', 'importer'],
    export: ['ai', 'exam', 'export', 'bank'],
    bank: ['ai', 'drive', 'bank', 'export', 'importer']
  };
  const lazyScriptPromises = new Map();
  const lazyGroupPromises = new Map();
  let tabSwitchSeq = 0;

  function loadScriptOnce(relPath, opts) {
    const o = opts || {};
    if (lazyScriptPromises.has(relPath)) return lazyScriptPromises.get(relPath);
    const isExternal = /^https?:\/\//i.test(relPath);
    const isHttp = typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
    if (isExternal && !isHttp) {
      return Promise.resolve(false);
    }
    const p = new Promise((resolve, reject) => {
      if (typeof document === 'undefined' || !document.head) {
        resolve(false);
        return;
      }
      const src = (isHttp && !isExternal) ? `${relPath}?v=${LAZY_VERSION}` : relPath;
      const existing = Array.from(document.scripts || []).find(s => {
        const attr = s.getAttribute('src') || '';
        return attr === relPath || attr.startsWith(relPath + '?');
      });
      if (existing) {
        if (existing.dataset && existing.dataset.lazyLoaded === '1') {
          resolve(true);
          return;
        }
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => {
          if (o.optional) resolve(false);
          else reject(new Error(`Không tải được module ${relPath}`));
        }, { once: true });
        return;
      }
      const el = document.createElement('script');
      el.src = src;
      el.async = false;
      el.onload = () => {
        el.dataset.lazyLoaded = '1';
        resolve(true);
      };
      el.onerror = () => {
        lazyScriptPromises.delete(relPath);
        if (o.optional) resolve(false);
        else reject(new Error(`Không tải được module ${relPath}`));
      };
      document.head.appendChild(el);
    });
    lazyScriptPromises.set(relPath, p);
    return p;
  }

  function isGroupLoaded(groupName) {
    const g = LAZY_GROUPS[groupName];
    if (!g) return true;
    try { return Boolean(g.check()); } catch (_) { return false; }
  }

  function areGroupsLoaded(groupNames) {
    return (groupNames || []).every(isGroupLoaded);
  }

  function ensureGroup(groupName) {
    const g = LAZY_GROUPS[groupName];
    if (!g || isGroupLoaded(groupName)) return Promise.resolve(true);
    if (lazyGroupPromises.has(groupName)) return lazyGroupPromises.get(groupName);
    const p = (async () => {
      // Tạo toàn bộ thẻ <script async="false"> cùng lúc để trình duyệt tải SONG SONG trong 1 đợt mà vẫn thực thi đúng thứ tự!
      const reqPromises = g.files.map(file => loadScriptOnce(file));
      if (Array.isArray(g.optionalCdn)) {
        g.optionalCdn.forEach(url => { loadScriptOnce(url, { optional: true }).catch(() => {}); });
      }
      await Promise.all(reqPromises);
      return true;
    })().catch(err => {
      lazyGroupPromises.delete(groupName);
      throw err;
    });
    lazyGroupPromises.set(groupName, p);
    return p;
  }

  function ensureGroups(groupNames) {
    const list = (groupNames || []).filter(g => LAZY_GROUPS[g] && !isGroupLoaded(g));
    if (list.length === 0) return Promise.resolve(true);
    return Promise.all(list.map(g => ensureGroup(g))).then(() => true);
  }

  ExamApp.LazyLoader = {
    VERSION: LAZY_VERSION,
    GROUPS: LAZY_GROUPS,
    isGroupLoaded,
    areGroupsLoaded,
    ensureGroup,
    ensureGroups
  };

  function switchTab(tabKey) {
    const state = ExamApp.Store.getState();
    state.activeTab = TAB_VIEWS[tabKey] ? tabKey : 'setup';
    ExamApp.Store.save();

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === state.activeTab);
    });

    closeSidebarDrawer();

    const workspace = document.getElementById('workspace');
    const deps = TAB_LAZY_DEPS[state.activeTab] || [];
    const mySeq = ++tabSwitchSeq;
    const safeRenderTab = (tabName) => {
      const mod = TAB_VIEWS[tabName] && TAB_VIEWS[tabName]();
      if (!mod || typeof mod.render !== 'function' || !workspace) return;
      try {
        mod.render(workspace);
      } catch (err) {
        console.error(`Lỗi hiển thị tab "${tabName}":`, err);
        const msg = err && err.message ? err.message : String(err);
        const escFn = (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml) ? ExamApp.MathRenderer.escapeHtml : (s) => String(s || '');
        workspace.innerHTML = `<div class="card" style="padding:24px;">
          <h3 style="margin-top:0;color:#b91c1c;">⚠️ Không thể hiển thị tab hiện tại</h3>
          <p style="font-size:13.5px;color:#475569;">Đã xảy ra sự cố kỹ thuật khi chuyển bước: <code>${escFn(msg)}</code></p>
          <div class="btn-group">
            <button type="button" class="btn btn-primary btn-sm" id="btnRetryTabRender">🔄 Thử tải lại bước này</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnFallbackSetup">← Về Bước 1: Thiết lập</button>
          </div>
        </div>`;
        const btnRetry = workspace.querySelector('#btnRetryTabRender');
        if (btnRetry) btnRetry.addEventListener('click', () => switchTab(tabName));
        const btnBack = workspace.querySelector('#btnFallbackSetup');
        if (btnBack) btnBack.addEventListener('click', () => switchTab('setup'));
        showToast('Lỗi hiển thị bước hiện tại: ' + msg, 'error');
      }
    };

    if (deps.length > 0 && !areGroupsLoaded(deps)) {
      if (workspace) {
        workspace.innerHTML = `<div class="card" style="text-align:center;padding:36px 20px;color:#475569;">
          <div style="font-size:26px;margin-bottom:8px;">⏳</div>
          <strong style="color:#0f294a;font-size:15px;">Đang tải mô-đun chức năng...</strong>
          <div style="font-size:12.5px;margin-top:4px;">Chỉ tải 1 lần đầu tiên trong phiên làm việc.</div>
        </div>`;
      }
      refreshHeader();
      ensureGroups(deps).then(() => {
        if (mySeq !== tabSwitchSeq) return;
        safeRenderTab(state.activeTab);
        refreshHeader();
        scrollPageToTop();
      }).catch(err => {
        if (mySeq !== tabSwitchSeq) return;
        showToast('Không thể tải mô-đun: ' + (err && err.message ? err.message : String(err)), 'error');
      });
      return;
    }

    safeRenderTab(state.activeTab);
    refreshHeader();
    scrollPageToTop();
  }

  async function openBankWithSubject(subjId) {
    try {
      await ensureGroups(['ai', 'drive', 'bank', 'export', 'importer']);
      if (subjId && ExamApp.UI && ExamApp.UI.Bank && typeof ExamApp.UI.Bank.setSubjectFilter === 'function') {
        ExamApp.UI.Bank.setSubjectFilter(subjId);
      }
      switchTab('bank');
    } catch (err) {
      showToast('Không tải được mô-đun Ngân hàng: ' + (err && err.message ? err.message : String(err)), 'error');
    }
  }

  function renderAll() {
    refreshProfileSelect();
    refreshHeader();
    switchTab(ExamApp.Store.getState().activeTab || 'setup');
  }

  function openNewProfileModal() {
    const defSubj = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getFirstAllowedSubject === 'function')
      ? ExamApp.CloudBank.getFirstAllowedSubject()
      : 'math';
    const defInfo = ExamApp.Presets.getSubjectInfo(defSubj);
    const buildGradeOpts = (subjId, curGrade) => {
      const gs = ExamApp.Presets.getGradesForSubject(subjId);
      const defGr = ExamApp.Presets.getSubjectInfo(subjId).defaultGrade;
      const chosen = gs.includes(Number(curGrade))
        ? Number(curGrade)
        : (gs.includes(defGr) ? defGr : (gs.includes(8) && gs[gs.length - 1] <= 9 ? 8 : gs[gs.length - 1]));
      return gs.map(g => `<option value="${g}" ${g === chosen ? 'selected' : ''}>Lớp ${g}</option>`).join('');
    };
    const html = `
      <div class="grid-2">
        <div class="form-group">
          <label>Môn học</label>
          <select class="form-control" id="npSubject">
            ${ExamApp.Presets.renderSubjectOptionsHtml(defSubj, { withGradeHint: true })}
          </select>
        </div>
        <div class="form-group">
          <label>Khối lớp</label>
          <select class="form-control" id="npGrade">
            ${buildGradeOpts(defSubj, defInfo.defaultGrade)}
          </select>
        </div>
        <div class="form-group">
          <label>Học kì / Kì kiểm tra</label>
          <select class="form-control" id="npSemester">
            <option value="gk1">Giữa học kì I</option>
            <option value="hk1" selected>Cuối học kì I</option>
            <option value="gk2">Giữa học kì II</option>
            <option value="hk2">Cuối học kì II</option>
            <option value="all">Cả năm (HK1 + HK2)</option>
          </select>
        </div>
        <div class="form-group">
          <label>Tên kì kiểm tra</label>
          <input type="text" class="form-control" id="npType" value="KIỂM TRA CUỐI KÌ I">
        </div>
      </div>
    `;
    const footer = `
      <button class="btn btn-outline" onclick="ExamApp.App.closeModal()">Hủy</button>
      <button class="btn btn-primary" id="btnConfirmNewProf">Tạo hồ sơ mới</button>
    `;
    openModal('Tạo Hồ sơ đề kiểm tra mới', html, footer, (modal) => {
      const subjSel = modal.querySelector('#npSubject');
      const gradeSel = modal.querySelector('#npGrade');
      if (subjSel && gradeSel) {
        subjSel.addEventListener('change', () => {
          gradeSel.innerHTML = buildGradeOpts(subjSel.value, gradeSel.value);
        });
      }
      modal.querySelector('#npSemester').addEventListener('change', (e) => {
        const semMap = {
          gk1: 'KIỂM TRA GIỮA KÌ I',
          hk1: 'KIỂM TRA CUỐI KÌ I',
          gk2: 'KIỂM TRA GIỮA KÌ II',
          hk2: 'KIỂM TRA CUỐI KÌ II',
          all: 'KIỂM TRA CUỐI NĂM'
        };
        modal.querySelector('#npType').value = semMap[e.target.value] || 'KIỂM TRA CUỐI KÌ I';
      });
      modal.querySelector('#btnConfirmNewProf').addEventListener('click', () => {
        ExamApp.Store.createNewProfile({
          subject: modal.querySelector('#npSubject').value,
          grade: Number(modal.querySelector('#npGrade').value),
          semester: modal.querySelector('#npSemester').value,
          examType: modal.querySelector('#npType').value.trim(),
          autoPopulateRows: true
        });
        closeModal();
        showToast('Đã tạo hồ sơ đề mới.', 'success');
        renderAll();
        switchTab('setup');
      });
    });
  }

  function syncTab6KeyUiIfVisible() {
    const active = ExamApp.Store.getState().activeTab;
    const ws = document.getElementById('workspace');
    if (!ws) return;
    if (active === 'export' && document.getElementById('aiApiKey') && ExamApp.UI && ExamApp.UI.Export) {
      ExamApp.UI.Export.render(ws);
    } else if (active === 'account' && ExamApp.UI && ExamApp.UI.Account) {
      ExamApp.UI.Account.render(ws);
    }
  }

  function openSharedAiKeyModal(onReadyAfterSave) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const st = (ExamApp.GeminiAI && ExamApp.GeminiAI.getSharedApiStatus)
      ? ExamApp.GeminiAI.getSharedApiStatus()
      : { apiKey: '', status: 'empty', message: '' };
    const badgeColor = st.status === 'ok'
      ? '#15803d'
      : (st.status === 'incomplete' ? '#b45309' : (st.status === 'unknown' ? '#b91c1c' : '#64748b'));

    const html = `
      <div style="font-size:13.5px;line-height:1.5;color:#1e293b;">
        <p style="margin-top:0;">Chỉ cần nhập <strong>1 API Key duy nhất</strong> tại đây — khóa sẽ tự động nhận diện nhà cung cấp &amp; mô hình, lưu cục bộ trên trình duyệt (<code>localStorage</code>) và <strong>dùng chung cho toàn bộ ứng dụng</strong> (Gợi ý YCCĐ, Nhập đề/Ngân hàng AI, Phân loại mức độ, Sinh đề tương tự, Kiểm định &amp; Phản biện).</p>
        <div class="form-group">
          <label for="sharedAiApiKey">API Key dùng chung toàn hệ thống</label>
          <div style="display:flex;gap:6px;align-items:center;">
            <input type="password" class="form-control" id="sharedAiApiKey" value="${esc(st.apiKey || '')}" placeholder="Dán API Key bất kỳ: AIza... / AQ.... (Gemini), sk-... (ChatGPT), sk-ant-... (Claude), sk-or-... (OpenRouter), gsk_... (Groq)" style="flex:1;">
            <button type="button" class="btn btn-outline btn-sm" id="btnSharedToggleVis" title="Hiện / Ẩn API Key">👁️ Hiện</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnSharedClearKey" title="Xóa API Key">✕ Xóa</button>
          </div>
          <div id="sharedAiDetectBadge" style="font-size:12px;margin-top:6px;min-height:18px;color:${badgeColor};font-weight:${st.status === 'empty' ? '400' : '600'};">${esc(st.message || 'Dán 1 API Key duy nhất vào ô trên — tự động nhận diện nhà cung cấp & mô hình.')}</div>
        </div>

        <details style="margin-top:8px;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:12.5px;">
          <summary style="cursor:pointer;font-weight:600;color:#0f294a;">🔑 Hướng dẫn nhanh cách lấy API Key (Gemini / ChatGPT / Claude)</summary>
          <ul style="margin:6px 0 0 18px;padding:0;line-height:1.5;">
            <li><strong>Google Gemini (Miễn phí hạn mức cao):</strong> Truy cập <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> → <em>Create API key</em> → sao chép khóa bắt đầu bằng <code>AIza...</code> hoặc <code>AQ....</code>.</li>
            <li><strong>OpenAI ChatGPT:</strong> Truy cập <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">platform.openai.com/api-keys</a> → tạo secret key bắt đầu bằng <code>sk-...</code>.</li>
            <li><strong>Anthropic Claude:</strong> Truy cập <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com/settings/keys</a> → tạo key bắt đầu bằng <code>sk-ant-...</code>.</li>
          </ul>
        </details>

        <div id="sharedAiOutputBox" style="display:none;margin-top:10px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;white-space:pre-wrap;"></div>
      </div>
    `;
    const footer = `
      <button type="button" class="btn btn-outline btn-sm" id="btnSharedTestAi">Kiểm tra kết nối AI</button>
      <button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-primary" id="btnSharedSaveAiKey">${typeof onReadyAfterSave === 'function' ? 'Lưu &amp; Tiếp tục thực hiện AI' : 'Lưu &amp; Đóng'}</button>
    `;

    openModal('🔑 Cấu hình API Key AI dùng chung toàn hệ thống', html, footer, (modal) => {
      const inp = modal.querySelector('#sharedAiApiKey');
      const badge = modal.querySelector('#sharedAiDetectBadge');
      const outBox = modal.querySelector('#sharedAiOutputBox');
      const visBtn = modal.querySelector('#btnSharedToggleVis');
      const clearBtn = modal.querySelector('#btnSharedClearKey');
      const testBtn = modal.querySelector('#btnSharedTestAi');
      const saveBtn = modal.querySelector('#btnSharedSaveAiKey');

      const applyKeyChange = () => {
        const info = ExamApp.GeminiAI.setSharedApiKey(inp.value);
        if (info.cleanKey !== inp.value) inp.value = info.cleanKey;
        if (info.status === 'ok') {
          badge.style.color = '#15803d';
          badge.style.fontWeight = '600';
          badge.textContent = `${info.message} (dùng chung toàn hệ thống)`;
        } else if (info.status === 'incomplete') {
          badge.style.color = '#b45309';
          badge.style.fontWeight = '600';
          badge.textContent = info.message;
        } else if (info.status === 'unknown') {
          badge.style.color = '#b91c1c';
          badge.style.fontWeight = '600';
          badge.textContent = info.message;
        } else {
          badge.style.color = '#64748b';
          badge.style.fontWeight = '400';
          badge.textContent = 'Dán 1 API Key duy nhất vào ô trên — tự động nhận diện nhà cung cấp & mô hình.';
        }
        syncTab6KeyUiIfVisible();
        return info;
      };

      inp.addEventListener('input', applyKeyChange);
      inp.addEventListener('change', applyKeyChange);

      visBtn.addEventListener('click', () => {
        const isPwd = inp.type === 'password';
        inp.type = isPwd ? 'text' : 'password';
        visBtn.textContent = isPwd ? '🙈 Ẩn' : '👁️ Hiện';
      });

      clearBtn.addEventListener('click', () => {
        inp.value = '';
        ExamApp.GeminiAI.clearSharedApiKey();
        applyKeyChange();
        outBox.style.display = 'none';
        outBox.textContent = '';
        showToast('Đã xóa API Key dùng chung khỏi trình duyệt.', 'success');
      });

      testBtn.addEventListener('click', async () => {
        applyKeyChange();
        outBox.style.display = 'block';
        outBox.style.color = '#1e293b';
        outBox.textContent = 'Đang kiểm tra kết nối AI với khóa dùng chung...';
        testBtn.disabled = true;
        try {
          const msg = await ExamApp.GeminiAI.testConnection();
          outBox.style.color = '#15803d';
          outBox.textContent = msg;
          applyKeyChange();
          showToast('Kết nối AI dùng chung thành công!', 'success');
        } catch (err) {
          outBox.style.color = '#b91c1c';
          outBox.textContent = err.message;
          showToast('Lỗi kiểm tra kết nối AI.', 'error');
        } finally {
          testBtn.disabled = false;
        }
      });

      saveBtn.addEventListener('click', () => {
        const info = applyKeyChange();
        if (info.status !== 'ok') {
          showToast(info.message || 'Vui lòng dán API Key hợp lệ trước khi tiếp tục.', 'warn');
          inp.focus();
          return;
        }
        closeModal();
        showToast(`Đã lưu API Key dùng chung (${info.providerLabel} — ${info.model}).`, 'success');
        if (typeof onReadyAfterSave === 'function') {
          onReadyAfterSave();
        }
      });
    });
  }

  function ensureAiKeyOrPrompt(onReady) {
    if (!ExamApp.GeminiAI) {
      ensureGroup('ai').then(() => {
        ensureAiKeyOrPrompt(onReady);
      }).catch(err => {
        showToast('Không tải được mô-đun AI: ' + (err && err.message ? err.message : String(err)), 'error');
      });
      return false;
    }
    if (typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey()) {
      if (typeof onReady === 'function') onReady();
      return true;
    }
    showToast('Tính năng AI chưa được cấu hình. Vui lòng vào tab ⚙️ Tài khoản & Cài đặt để thiết lập.', 'warn');
    return false;
  }

  function bootstrap() {
    const practiceRoomId = (typeof window !== 'undefined' && window.location)
      ? (new URLSearchParams(window.location.search).get('practice') || '').trim()
      : '';
    if (practiceRoomId) {
      ensureGroup('practice').then(() => {
        if (ExamApp.StudentPractice && typeof ExamApp.StudentPractice.init === 'function') {
          ExamApp.StudentPractice.init(practiceRoomId);
        }
      }).catch(() => {});
      return;
    }

    // Khởi động Firebase Auth sớm nhất có thể (song song với Store.init):
    // - Người dùng đã từng đăng nhập: nạp song song Auth + Firestore ngay lập tức để tự khôi phục phiên nhanh nhất.
    // - Người dùng mới / chưa đăng nhập: chỉ nạp Firebase Auth trước (~105 KB) để popup Gmail mở tức thì, sau đó tải nền Firestore lúc rảnh.
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.initAuthOnly === 'function') {
      const cstBoot = typeof ExamApp.CloudBank.getStatus === 'function' ? ExamApp.CloudBank.getStatus() : null;
      if (cstBoot && cstBoot.accessStatus === 'checking') {
        ExamApp.CloudBank.init().catch(() => {});
      } else {
        ExamApp.CloudBank.initAuthOnly().catch(() => {});
        const warmFs = () => {
          if (ExamApp.CloudBank && typeof ExamApp.CloudBank.init === 'function') {
            ExamApp.CloudBank.init().catch(() => {});
          }
        };
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(warmFs, { timeout: 1400 });
        } else {
          setTimeout(warmFs, 900);
        }
      }
    } else if (ExamApp.CloudBank && typeof ExamApp.CloudBank.init === 'function') {
      ExamApp.CloudBank.init().catch(() => {});
    }

    ExamApp.Store.init();

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    document.getElementById('profileSelect').addEventListener('change', (e) => {
      ExamApp.Store.setActiveProfile(e.target.value);
      renderAll();
    });

    document.getElementById('btnNewProfile').addEventListener('click', openNewProfileModal);
    document.getElementById('btnDupProfile').addEventListener('click', () => {
      ExamApp.Store.duplicateActiveProfile();
      showToast('Đã nhân bản hồ sơ hiện tại.', 'success');
      renderAll();
    });
    document.getElementById('btnDelProfile').addEventListener('click', () => {
      const cur = ExamApp.Store.getActiveProfile();
      if (!cur) return;
      if (!ExamApp.Store.deleteProfile(cur.id)) {
        showToast('Phải giữ lại ít nhất 1 hồ sơ đề kiểm tra.', 'warn');
        return;
      }
      showToast('Đã xóa hồ sơ đề.', 'success');
      renderAll();
    });

    document.getElementById('btnOpenImporter').addEventListener('click', async () => {
      try {
        await ensureGroups(['ai', 'drive', 'importer']);
        if (ExamApp.UI && ExamApp.UI.Importer) ExamApp.UI.Importer.openModal();
      } catch (err) {
        showToast('Không tải được mô-đun Nhập đề: ' + (err && err.message ? err.message : String(err)), 'error');
      }
    });

    const btnGuide = document.getElementById('btnOpenUserGuide');
    if (btnGuide) {
      btnGuide.addEventListener('click', async () => {
        try {
          await ensureGroup('help');
          if (ExamApp.UI.Help && typeof ExamApp.UI.Help.openUserGuideModal === 'function') {
            ExamApp.UI.Help.openUserGuideModal();
          }
        } catch (err) {
          showToast('Không tải được Hướng dẫn sử dụng.', 'error');
        }
      });
    }

    if (ExamApp.UI.Help && typeof ExamApp.UI.Help.initHoverTooltips === 'function') {
      ExamApp.UI.Help.initHoverTooltips();
    }

    const mobileMenuBtn = document.getElementById('btnMobileMenu');
    if (mobileMenuBtn) {
      mobileMenuBtn.addEventListener('click', toggleSidebarDrawer);
    }
    const sidebarBackdrop = document.getElementById('sidebarBackdrop');
    if (sidebarBackdrop) {
      sidebarBackdrop.addEventListener('click', closeSidebarDrawer);
    }

    applyTheme(getTheme());
    const themeToggleBtn = document.getElementById('btnToggleTheme');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', toggleTheme);
    }
    window.addEventListener('examapp:saved', (e) => {
      updateAutosavePill(e && e.detail);
    });

    const modalBackdropEl = document.getElementById('modalBackdrop');
    const modalBodyEl = document.getElementById('modalBody');
    const modalFooterEl = document.getElementById('modalFooter');
    if (modalBodyEl) {
      modalBodyEl.addEventListener('input', (e) => {
        if (!activeModalMeta || !activeModalMeta.trackDirty) return;
        const tag = e.target && e.target.tagName;
        if (tag === 'TEXTAREA' || (tag === 'INPUT' && !['checkbox', 'radio', 'file', 'search'].includes(e.target.type))) {
          activeModalMeta.dirty = true;
        }
      });
    }
    if (modalFooterEl) {
      modalFooterEl.addEventListener('click', (e) => {
        if (activeModalMeta && e.target && e.target.closest('.btn-primary, .btn-success')) {
          activeModalMeta.dirty = false;
        }
      }, true);
    }

    document.getElementById('modalCloseBtn').addEventListener('click', requestCloseModal);
    if (modalBackdropEl) {
      modalBackdropEl.addEventListener('click', (e) => {
        if (e.target.id === 'modalBackdrop') requestCloseModal();
      });
    }

    document.addEventListener('keydown', (e) => {
      const backdrop = document.getElementById('modalBackdrop');
      const modalOpen = Boolean(backdrop && backdrop.classList.contains('open'));
      if (e.key === 'Tab' && modalOpen && !document.getElementById('appConfirmOverlay')) {
        const box = backdrop.querySelector('.modal-box') || backdrop;
        const focusables = getFocusableIn(box);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if (e.key !== 'Escape') return;
      if (document.getElementById('appConfirmOverlay')) return;
      if (modalOpen) {
        requestCloseModal();
        return;
      }
      closeSidebarDrawer();
    });

    const topAccountBtn = document.getElementById('btnTopbarAccount');
    if (topAccountBtn) {
      topAccountBtn.addEventListener('click', () => switchTab('account'));
    }

    let seedBankLoadedOnce = false;
    let postLoginPrefetchScheduled = false;
    let hasRenderedWorkspaceOnce = false;
    let lastKnownUsersCount = -1;
    let justSignedOut = false;

    const signOutWithGate = async (skipConfirm) => {
      if (!skipConfirm && !(await confirmDialog('Thầy/cô có chắc chắn muốn đăng xuất khỏi tài khoản Gmail hiện tại? (Sau khi đăng xuất sẽ cần đăng nhập lại mới sử dụng được web.)', { title: 'Đăng xuất tài khoản', okLabel: 'Đăng xuất', danger: true }))) {
        return;
      }
      try {
        if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
        closeModal();
        justSignedOut = true;
        await ExamApp.CloudBank.signOut();
        refreshHeader();
        renderAuthGate();
        showToast('Đã đăng xuất khỏi tài khoản Gmail.', 'info');
      } catch (err) {
        justSignedOut = false;
        showToast('Lỗi đăng xuất: ' + (err && err.message ? err.message : String(err)), 'error');
      }
    };
    ExamApp.App.signOutWithGate = signOutWithGate;

    const triggerSeedLoadOnce = () => {
      if (seedBankLoadedOnce) return;
      seedBankLoadedOnce = true;
      // Trì hoãn nhẹ nạp shared-bank.json (309 KB) sau khi giao diện chính đã mở mượt và Firestore đã đồng bộ xong lô đầu
      const runSeed = () => {
        if (ExamApp.Store && typeof ExamApp.Store.loadStaticSeedBank === 'function') {
          ExamApp.Store.loadStaticSeedBank().then(res => {
            if (res && res.added > 0) {
              showToast(`Đã tự động cập nhật +${res.added} câu hỏi mới có sẵn từ trang web!`, 'success');
            }
          }).catch(() => {});
        }
      };
      setTimeout(runSeed, 1400);
    };

    const schedulePostLoginPrefetch = () => {
      if (postLoginPrefetchScheduled) return;
      if (typeof location === 'undefined' || (location.protocol !== 'http:' && location.protocol !== 'https:')) return;
      postLoginPrefetchScheduled = true;
      // Chỉ prefetch các mô-đun tab nặng SAU KHI giáo viên đã đăng nhập & vào làm việc (không cạnh tranh băng thông lúc đăng nhập/đăng ký)
      const runPhase1 = () => {
        ensureGroups(['ai', 'matrix', 'spec', 'help']).then(() => {
          if (ExamApp.UI && ExamApp.UI.Help && typeof ExamApp.UI.Help.initHoverTooltips === 'function') {
            ExamApp.UI.Help.initHoverTooltips();
          }
        }).catch(() => {});
      };
      const runPhase2 = () => {
        ensureGroups(['account', 'drive', 'exam', 'bank', 'export', 'importer']).catch(() => {});
      };
      const idle = (fn, timeout) => {
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(fn, { timeout });
        } else {
          setTimeout(fn, Math.min(timeout, 1500));
        }
      };
      setTimeout(() => idle(runPhase1, 2500), 900);
      setTimeout(() => idle(runPhase2, 6000), 3200);
    };

    const googleLogoSvg = `<span class="auth-gate-g-badge" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24"><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.86-3c-1.07.72-2.44 1.15-3.42 1.15-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/></svg></span>`;

    let lastGateRenderKey = '';

    function renderAuthGate(force) {
      const overlay = document.getElementById('authGateOverlay');
      if (!overlay) return;
      const cst = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function')
        ? ExamApp.CloudBank.getStatus()
        : { isHttp: false, approved: true, accessStatus: 'offline_file' };

      // Cho phép chạy trực tiếp dưới file:// offline; trên web (http/https) bắt buộc đăng nhập Gmail & chọn môn/khối (dùng ngay không cần chờ duyệt)
      if (!cst.isHttp || cst.approved) {
        lastGateRenderKey = '';
        justSignedOut = false;
        document.body.classList.remove('auth-gate-locked');
        overlay.style.display = 'none';
        overlay.innerHTML = '';
        if (!hasRenderedWorkspaceOnce) {
          hasRenderedWorkspaceOnce = true;
          renderAll();
        }
        triggerSeedLoadOnce();
        schedulePostLoginPrefetch();
        return;
      }

      const recForKey = cst.myAccessRecord || null;
      const gateKey = [
        cst.accessStatus || '',
        (cst.user && cst.user.uid) || '',
        justSignedOut ? '1' : '0',
        (recForKey && recForKey.status) || '',
        (recForKey && Array.isArray(recForKey.allowedSubjects) ? recForKey.allowedSubjects.join(',') : ''),
        (recForKey && Array.isArray(recForKey.allowedLevels) ? recForKey.allowedLevels.join(',') : ''),
        cst.accessStatus === 'error' ? String(cst.lastError || '') : ''
      ].join('|');
      if (!force && gateKey === lastGateRenderKey && overlay.style.display === 'flex' && overlay.innerHTML) {
        return;
      }
      lastGateRenderKey = gateKey;

      closeModal();
      document.body.classList.add('auth-gate-locked');
      overlay.style.display = 'flex';
      const esc = ExamApp.MathRenderer.escapeHtml;
      const adminMail = 'Nguyentridtnt01@gmail.com';
      const u = cst.user;
      const safePhoto = (u && u.photoURL && /^https?:\/\//i.test(u.photoURL)) ? u.photoURL : '';
      const initials = u ? String(u.displayName || u.email || 'G').trim().charAt(0).toUpperCase() : 'G';
      const userBoxHtml = u ? `
        <div class="auth-gate-userbox">
          ${safePhoto
            ? `<img class="auth-gate-avatar" src="${esc(safePhoto)}" alt="Avatar" referrerpolicy="no-referrer" />`
            : `<div class="auth-gate-avatar">${esc(initials)}</div>`}
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:14px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(u.displayName || 'Giáo viên')}</div>
            <div style="font-size:12.5px;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(u.email || '')}</div>
          </div>
        </div>
      ` : '';

      const rec = cst.myAccessRecord || null;
      const existingSubjs = (rec && Array.isArray(rec.allowedSubjects) && rec.allowedSubjects.length > 0) ? rec.allowedSubjects : [];
      const existingLvls = (rec && Array.isArray(rec.allowedLevels) && rec.allowedLevels.length > 0) ? rec.allowedLevels : [];
      const reqSubjs = Array.isArray(cst.requestedSubjects) ? cst.requestedSubjects : [];
      const curNote = (rec && rec.note) ? String(rec.note) : '';
      const lockedSubjs = Boolean(rec && (rec.status === 'approved' || rec.status === 'pending') && existingSubjs.length > 0 && existingLvls.length === 0);
      const lockedLvls = Boolean(rec && (rec.status === 'approved' || rec.status === 'pending') && existingLvls.length > 0 && existingSubjs.length === 0);

      const buildGateOnboardingPickerHtml = (selectedSubjs, selectedLvls, noteVal, btnId, btnLabel) => {
        const selSubjSet = new Set(Array.isArray(selectedSubjs) ? selectedSubjs : []);
        const initLvls = (Array.isArray(selectedLvls) && selectedLvls.length > 0) ? selectedLvls : ['THPT'];
        const selLvlSet = new Set(initLvls);
        const subjects = (ExamApp.Presets && ExamApp.Presets.SUBJECTS) ? ExamApp.Presets.SUBJECTS : [];

        const lvlSection = lockedLvls
          ? `<div style="margin-bottom:8px;padding:7px 10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;font-size:12.5px;color:#1e3a8a;">
               🏫 Khối dạy đã được phân công: <strong>${esc(ExamApp.CloudBank.getAllowedLevelsLabel(existingLvls))}</strong>
             </div>`
          : `<div style="margin-bottom:10px;">
               <div style="font-size:12.5px;font-weight:700;color:#0f294a;margin-bottom:6px;">🏫 Bước 1: Chọn khối / cấp học giảng dạy (có thể chọn 1 hoặc cả 2):</div>
               <div style="display:flex;gap:8px;flex-wrap:wrap;" id="gateLevelGrid">
                 <label class="subj-chip ${selLvlSet.has('THCS') ? 'is-checked' : ''}" style="flex:1;min-width:155px;justify-content:center;padding:8px 12px;">
                   <input type="checkbox" class="chk-gate-level" value="THCS" ${selLvlSet.has('THCS') ? 'checked' : ''}>
                   <span><strong>Khối THCS</strong> <small style="opacity:0.8;">(Lớp 6 – 9)</small></span>
                 </label>
                 <label class="subj-chip ${selLvlSet.has('THPT') ? 'is-checked' : ''}" style="flex:1;min-width:155px;justify-content:center;padding:8px 12px;">
                   <input type="checkbox" class="chk-gate-level" value="THPT" ${selLvlSet.has('THPT') ? 'checked' : ''}>
                   <span><strong>Khối THPT</strong> <small style="opacity:0.8;">(Lớp 10 – 12)</small></span>
                 </label>
               </div>
             </div>`;

        const subjSection = lockedSubjs
          ? `<div style="margin-bottom:10px;padding:7px 10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;font-size:12.5px;color:#1e3a8a;">
               📚 Môn giảng dạy đã được Admin phân công: <strong>${esc(ExamApp.CloudBank.getAllowedSubjectsLabel(existingSubjs))}</strong>
             </div>`
          : `<div style="margin-bottom:8px;">
               <div style="font-size:12.5px;font-weight:700;color:#0f294a;margin-bottom:4px;">📚 ${lockedLvls ? 'Chọn' : 'Bước 2: Chọn'} môn thầy/cô giảng dạy:</div>
               <div class="subj-chip-grid" id="gateSubjGrid">
                 ${subjects.map(s => {
                   const checked = selSubjSet.has(s.id);
                   const hasThcs = s.grades.some(g => g <= 9);
                   const hasThpt = s.grades.some(g => g >= 10);
                   const tag = (hasThcs && hasThpt) ? '6–12' : (hasThcs ? 'THCS' : 'THPT');
                   return `<label class="subj-chip ${checked ? 'is-checked' : ''}" data-has-thcs="${hasThcs ? '1' : '0'}" data-has-thpt="${hasThpt ? '1' : '0'}">
                     <input type="checkbox" class="chk-gate-subj" value="${esc(s.id)}" ${checked ? 'checked' : ''}>
                     <span>${esc(s.name)} <small style="opacity:0.65;font-size:10.5px;">(${tag})</small></span>
                   </label>`;
                 }).join('')}
               </div>
             </div>`;

        return `
          <div style="text-align:left;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px 14px;margin:10px 0;">
            ${lvlSection}
            ${subjSection}
            <input type="text" class="form-control" id="inpGateReqNote" value="${esc(noteVal || '')}" maxlength="200" placeholder="Ghi chú ngắn (không bắt buộc, VD: Tổ Toán – Tin, dạy lớp 10 & 11)..." style="font-size:12.5px;margin-bottom:10px;">
            <div style="text-align:center;">
              <button type="button" class="btn btn-primary" id="${esc(btnId)}" style="width:100%;font-weight:700;">${btnLabel}</button>
            </div>
          </div>
        `;
      };

      let bodyHtml = '';
      if (cst.accessStatus === 'checking') {
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest">📘</div>
            <h2>Hệ thống Soạn đề Kiểm tra GDPT 2018</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Đa môn THCS &amp; THPT</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-pending" style="text-align:center;">
              ⏳ Đang kiểm tra trạng thái đăng nhập và phân quyền môn học / khối dạy...
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'onboarding' || cst.accessStatus === 'pending' || cst.accessStatus === 'no_subjects') {
        const preSubjs = existingSubjs.length > 0 ? existingSubjs : reqSubjs;
        const preLvls = existingLvls.length > 0 ? existingLvls : ['THPT'];
        bodyHtml = `
          <div class="auth-gate-card" style="max-width:580px;">
            <div class="auth-gate-crest" style="background:linear-gradient(135deg,#0284c7,#1d4ed8);">🎓</div>
            <h2>Chọn Khối dạy &amp; Môn học — Bắt đầu dùng ngay</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Không cần chờ duyệt</p>
            ${userBoxHtml}
            <div class="auth-gate-status" style="background:#f0fdf4;border-color:#86efac;color:#166534;">
              <strong>✓ Đăng nhập Gmail thành công!</strong> Thầy/cô chọn đúng <strong>khối dạy (THCS / THPT)</strong> và <strong>môn giảng dạy</strong> bên dưới rồi bấm xác nhận để <strong>vào soạn đề ngay lập tức</strong>.<br>
              <span style="font-size:12px;">Quản trị viên (<code>${esc(adminMail)}</code>) sẽ nhận thông tin tài khoản và có thể hỗ trợ đổi khối dạy, đổi môn dạy khi cần.</span>
            </div>
            ${buildGateOnboardingPickerHtml(preSubjs, preLvls, curNote, 'btnGateCompleteOnboarding', '🚀 Xác nhận & Bắt đầu sử dụng ngay')}
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
              <button type="button" class="btn btn-outline btn-sm" id="btnGateSignOut">🚪 Đăng xuất / Đổi Gmail khác</button>
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'deleted') {
        bodyHtml = `
          <div class="auth-gate-card" style="max-width:580px;">
            <div class="auth-gate-crest" style="background:linear-gradient(135deg,#dc2626,#991b1b);">🗑️</div>
            <h2>Tài khoản đã bị Quản trị viên xóa khỏi hệ thống</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Hệ thống Soạn đề CV 7991</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-rejected">
              Quản trị viên (<code>${esc(adminMail)}</code>) vừa xóa hồ sơ phân quyền của tài khoản Gmail này khỏi hệ thống.<br>
              <span style="font-size:12px;">Nếu thầy/cô muốn đăng ký lại, hãy chọn khối dạy &amp; môn học bên dưới hoặc đăng xuất sang Gmail khác.</span>
            </div>
            ${buildGateOnboardingPickerHtml([], ['THPT'], '', 'btnGateCompleteOnboarding', '🔄 Đăng ký lại & Bắt đầu sử dụng')}
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
              <button type="button" class="btn btn-outline btn-sm" id="btnGateSignOut">🚪 Đăng xuất / Đổi Gmail</button>
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'rejected') {
        const note = cst.myAccessRecord && cst.myAccessRecord.reviewNote ? String(cst.myAccessRecord.reviewNote).trim() : '';
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest" style="background:linear-gradient(135deg,#dc2626,#991b1b);">🚫</div>
            <h2>Tài khoản đang bị Quản trị viên tạm khóa</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Hệ thống Soạn đề CV 7991</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-rejected">
              Quản trị viên đã tạm khóa quyền truy cập của tài khoản Gmail này.
              ${note ? `<div style="margin-top:6px;"><strong>Lý do / Ghi chú:</strong> ${esc(note)}</div>` : ''}
              <div style="margin-top:6px;font-size:12px;">Nếu có nhầm lẫn, vui lòng liên hệ Quản trị viên (<code>${esc(adminMail)}</code>) để mở khóa lại.</div>
            </div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-outline btn-sm" id="btnGateSignOut">🚪 Đăng xuất / Đổi Gmail khác</button>
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'error') {
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest" style="background:linear-gradient(135deg,#d97706,#b45309);">⚠️</div>
            <h2>Không thể kết nối xác thực Gmail</h2>
            <p class="auth-gate-sub">${esc(cst.error || 'Vui lòng kiểm tra kết nối mạng và thử lại.')}</p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="btnGateRetryLogin">🔄 Thử đăng nhập lại</button>
              ${u ? '<button type="button" class="btn btn-outline btn-sm" id="btnGateSignOut">🚪 Đăng xuất</button>' : ''}
            </div>
          </div>
        `;
      } else {
        // signed_out
        const showGateInstall = !(ExamApp.PwaInstall && ExamApp.PwaInstall.isStandalone());
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest">🔐</div>
            <h2>Đăng nhập Hệ thống Soạn đề GDPT 2018</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · 14 môn GDPT 2018 (THCS &amp; THPT)<br><strong>Đăng nhập Gmail, chọn môn dạy &amp; khối lớp để sử dụng ngay</strong> — không cần chờ duyệt.</p>
            ${justSignedOut ? '<div class="auth-gate-banner">✓ Bạn đã đăng xuất an toàn khỏi hệ thống. Đăng nhập lại bằng Gmail để tiếp tục.</div>' : ''}
            <div class="auth-gate-steps">
              <div class="auth-gate-step"><strong>Bước 1</strong>Đăng nhập tài khoản Gmail</div>
              <div class="auth-gate-step"><strong>Bước 2</strong>Chọn khối THCS / THPT &amp; môn dạy</div>
              <div class="auth-gate-step"><strong>Bước 3</strong>Vào soạn đề ngay lập tức</div>
            </div>
            <button type="button" class="auth-gate-btn-google" id="btnGateGoogleSignIn">
              ${googleLogoSvg}
              <span>Đăng nhập bằng tài khoản Gmail</span>
            </button>
            ${showGateInstall ? `
              <button type="button" class="auth-gate-btn-install" id="btnGateInstallApp">
                <span>📲 Tải ứng dụng về điện thoại (Android / iPhone)</span>
              </button>
            ` : ''}
            <div class="auth-gate-note">
              👑 Quản trị viên hệ thống: <code>${esc(adminMail)}</code> (quản lí danh sách người dùng, có quyền <strong>đổi môn dạy</strong>, <strong>đổi khối THCS/THPT</strong>, <strong>tạm khóa</strong> hoặc <strong>xóa tài khoản</strong>).
            </div>
          </div>
        `;
      }

      overlay.innerHTML = bodyHtml;

      const collectGateLevels = () => lockedLvls
        ? existingLvls.slice()
        : Array.from(overlay.querySelectorAll('.chk-gate-level:checked')).map(el => el.value);
      const collectGateSubjects = () => lockedSubjs
        ? existingSubjs.slice()
        : Array.from(overlay.querySelectorAll('.chk-gate-subj:checked')).map(el => el.value);

      const syncSubjectChipsWithLevels = () => {
        const lvls = collectGateLevels();
        const allowThcs = lvls.includes('THCS');
        const allowThpt = lvls.includes('THPT');
        overlay.querySelectorAll('#gateSubjGrid .subj-chip').forEach(lbl => {
          const chk = lbl.querySelector('.chk-gate-subj');
          if (!chk) return;
          const hasThcs = lbl.getAttribute('data-has-thcs') === '1';
          const hasThpt = lbl.getAttribute('data-has-thpt') === '1';
          const ok = (allowThcs && hasThcs) || (allowThpt && hasThpt);
          chk.disabled = !ok;
          lbl.style.opacity = ok ? '1' : '0.42';
          lbl.style.pointerEvents = ok ? 'auto' : 'none';
          if (!ok && chk.checked) {
            chk.checked = false;
            lbl.classList.remove('is-checked');
          }
        });
      };

      overlay.querySelectorAll('.chk-gate-level').forEach(chk => {
        chk.addEventListener('change', () => {
          const lbl = chk.closest('.subj-chip');
          if (lbl) lbl.classList.toggle('is-checked', chk.checked);
          syncSubjectChipsWithLevels();
        });
      });

      overlay.querySelectorAll('.chk-gate-subj').forEach(chk => {
        chk.addEventListener('change', () => {
          const lbl = chk.closest('.subj-chip');
          if (lbl) lbl.classList.toggle('is-checked', chk.checked);
        });
      });

      if (overlay.querySelector('#gateSubjGrid')) {
        syncSubjectChipsWithLevels();
      }

      const btnOnboard = overlay.querySelector('#btnGateCompleteOnboarding');
      if (btnOnboard) {
        btnOnboard.addEventListener('click', async () => {
          const pickedLvls = collectGateLevels();
          const pickedSubjs = collectGateSubjects();
          if (pickedLvls.length === 0) {
            showToast('Thầy/cô vui lòng chọn ít nhất 1 khối dạy (THCS hoặc THPT)!', 'warn');
            return;
          }
          if (pickedSubjs.length === 0) {
            showToast('Thầy/cô vui lòng tích chọn ít nhất 1 môn giảng dạy!', 'warn');
            return;
          }
          const noteEl = overlay.querySelector('#inpGateReqNote');
          const noteVal = noteEl ? noteEl.value.trim() : '';
          const origOnboardText = btnOnboard.textContent;
          btnOnboard.disabled = true;
          btnOnboard.textContent = '⏳ Đang kích hoạt tài khoản...';
          try {
            const res = await ExamApp.CloudBank.completeTeacherOnboarding(pickedSubjs, pickedLvls, noteVal);
            const subjLbl = ExamApp.CloudBank.getAllowedSubjectsLabel(pickedSubjs);
            const lvlLbl = ExamApp.CloudBank.getAllowedLevelsLabel(pickedLvls);
            if (res && res.status === 'pending') {
              showToast(`⏳ Đã gửi yêu cầu đăng ký giáo viên (${subjLbl} · ${lvlLbl}) đến Quản trị viên duyệt!`, 'info');
            } else {
              showToast(`Chào mừng thầy/cô! Đã kích hoạt quyền soạn đề: ${subjLbl} (${lvlLbl}).`, 'success');
            }
          } catch (err) {
            showToast('Không thể kích hoạt tài khoản: ' + (err && err.message ? err.message : String(err)), 'error');
            btnOnboard.disabled = false;
            btnOnboard.textContent = origOnboardText;
          }
        });
      }

      const btnSignIn = overlay.querySelector('#btnGateGoogleSignIn') || overlay.querySelector('#btnGateRetryLogin');
      if (btnSignIn) {
        btnSignIn.addEventListener('click', async () => {
          const origHtml = btnSignIn.innerHTML;
          btnSignIn.disabled = true;
          btnSignIn.innerHTML = '<span>⏳ Đang mở cửa sổ đăng nhập Gmail...</span>';
          try {
            justSignedOut = false;
            const signedUser = await ExamApp.CloudBank.signIn();
            if (!signedUser) {
              btnSignIn.disabled = false;
              btnSignIn.innerHTML = origHtml;
            }
          } catch (err) {
            showToast('Lỗi đăng nhập Gmail: ' + (err && err.message ? err.message : String(err)), 'error');
            btnSignIn.disabled = false;
            btnSignIn.innerHTML = origHtml;
          }
        });
      }

      const btnOut = overlay.querySelector('#btnGateSignOut');
      if (btnOut) {
        btnOut.addEventListener('click', async () => {
          btnOut.disabled = true;
          await signOutWithGate(true);
        });
      }

      const btnGateInstall = overlay.querySelector('#btnGateInstallApp');
      if (btnGateInstall && ExamApp.PwaInstall) {
        btnGateInstall.addEventListener('click', () => {
          ExamApp.PwaInstall.triggerInstall();
        });
      }
    }

    let lastAppliedScopeKey = '__init__';
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.onStateChange === 'function') {
      ExamApp.CloudBank.onStateChange((cst) => {
        if (cst && cst.approved) {
          const subjKey = cst.allowedSubjects === null
            ? '*'
            : (Array.isArray(cst.allowedSubjects) ? cst.allowedSubjects.slice().sort().join(',') : '');
          const lvlKey = cst.allowedLevels === null
            ? 'ALL'
            : (Array.isArray(cst.allowedLevels) ? cst.allowedLevels.slice().sort().join(',') : '');
          const nextKey = `${subjKey}|${lvlKey}`;
          if (nextKey !== lastAppliedScopeKey) {
            lastAppliedScopeKey = nextKey;
            if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedScope === 'function') {
              ExamApp.Store.enforceAllowedScope(cst.allowedSubjects, cst.allowedLevels);
            } else if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedSubjects === 'function') {
              ExamApp.Store.enforceAllowedSubjects(cst.allowedSubjects);
            }
            hasRenderedWorkspaceOnce = true;
            refreshProfileSelect();
            renderAll();
          }
        }
        refreshHeader();
        renderAuthGate();
        if (ExamApp.Store && ExamApp.Store.getState().activeTab === 'account' && ExamApp.UI && ExamApp.UI.Account) {
          const ws = document.getElementById('workspace');
          const activeEl = document.activeElement;
          const isTypingInAccount = ws && activeEl && ws.contains(activeEl) && activeEl.tagName === 'INPUT';
          if (ws && !isTypingInAccount) {
            ExamApp.UI.Account.render(ws);
          }
        }
        if (cst && cst.user && cst.user.isAdmin && typeof ExamApp.CloudBank.getAccessUsers === 'function') {
          const totalUsers = ExamApp.CloudBank.getAccessUsers().filter(x => x && String(x.email || '').toLowerCase() !== String(cst.adminEmail || '').toLowerCase()).length;
          if (lastKnownUsersCount >= 0 && totalUsers > lastKnownUsersCount) {
            showToast(`🔔 Có giáo viên mới vừa đăng nhập Gmail & bắt đầu sử dụng web (tổng ${totalUsers} tài khoản)! Xem hoặc điều chỉnh môn/khối tại tab "⚙️ Tài khoản & Cài đặt".`, 'info');
          }
          lastKnownUsersCount = totalUsers;
        } else {
          lastKnownUsersCount = -1;
        }
      });
    }

    // Hiển thị cổng đăng nhập ngay lập tức (tránh tốn CPU vẽ workspace ẩn phía sau khi chưa đăng nhập)
    const initCst = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function')
      ? ExamApp.CloudBank.getStatus()
      : { isHttp: false, approved: true };
    if (!initCst.isHttp || initCst.approved) {
      hasRenderedWorkspaceOnce = true;
      renderAll();
    }
    renderAuthGate();

    if (ExamApp.Store && typeof ExamApp.Store.hydrateFromIndexedDB === 'function') {
      ExamApp.Store.hydrateFromIndexedDB().then((res) => {
        if (res && res.hydrated && hasRenderedWorkspaceOnce) {
          refreshProfileSelect();
          renderAll();
        }
      }).catch(() => {});
    }

    // Đăng ký PWA Service Worker (chỉ trên http/https, tuyệt đối không chạy trên file://)
    if (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')
      && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      let swReloading = false;
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || swReloading) return;
        try {
          const lastAt = Number(sessionStorage.getItem('examapp_sw_reloaded_at') || 0);
          if (Date.now() - lastAt < 8000) return;
          sessionStorage.setItem('examapp_sw_reloaded_at', String(Date.now()));
        } catch (e) {}
        swReloading = true;
        window.location.reload();
      });
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
          if (reg && typeof reg.update === 'function') {
            reg.update().catch(() => {});
            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState === 'visible') reg.update().catch(() => {});
            });
          }
        }).catch(() => {});
      });
    }

    // Khởi tạo trình tải & cài đặt ứng dụng về điện thoại (Android, iPhone Safari, Zalo/FB)
    if (ExamApp.PwaInstall && typeof ExamApp.PwaInstall.init === 'function') {
      ExamApp.PwaInstall.init();
    }

    // Đảm bảo luôn lưu an toàn toàn bộ cập nhật trước khi thoát/chuyển app (Zalo, di động, trình duyệt)
    const flushStateOnExit = () => {
      try {
        if (ExamApp.Store && typeof ExamApp.Store.save === 'function') {
          ExamApp.Store.save();
        }
        if (ExamApp.Store && typeof ExamApp.Store.writeStateToIdbNow === 'function') {
          ExamApp.Store.writeStateToIdbNow();
        }
      } catch (e) {}
    };
    window.addEventListener('pagehide', flushStateOnExit);
    window.addEventListener('beforeunload', (e) => {
      flushStateOnExit();
      if (activeModalMeta && activeModalMeta.trackDirty && activeModalMeta.dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushStateOnExit();
    });
  }

  // ==================== TRÌNH TẢI & CÀI ĐẶT ỨNG DỤNG VỀ ĐIỆN THOẠI (PWA) ====================
  const PwaInstall = (function () {
    const DISMISS_KEY = 'examapp_pwa_banner_dismissed_at';
    const INSTALLED_KEY = 'examapp_pwa_installed_flag';
    const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
    let deferredPrompt = (typeof window !== 'undefined' && window.__examAppDeferredPrompt) ? window.__examAppDeferredPrompt : null;
    let installedFlag = false;
    let inited = false;
    const listeners = [];

    function getUa() {
      return (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
    }

    function isStandalone() {
      try {
        if (typeof window !== 'undefined' && window.matchMedia) {
          if (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches) {
            return true;
          }
        }
        if (typeof navigator !== 'undefined' && navigator.standalone === true) return true;
      } catch (e) {}
      return false;
    }

    function isIOS() {
      const ua = getUa();
      if (/iPad|iPhone|iPod/i.test(ua)) return true;
      try {
        if (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1) {
          return true;
        }
      } catch (e) {}
      return false;
    }

    function isAndroid() {
      return /Android/i.test(getUa());
    }

    function isMobile() {
      if (isIOS() || isAndroid()) return true;
      try {
        if (typeof window !== 'undefined' && window.innerWidth <= 900 && ('ontouchstart' in window || Number(navigator.maxTouchPoints || 0) > 0)) {
          return true;
        }
      } catch (e) {}
      return false;
    }

    function getInAppBrowser() {
      const ua = getUa();
      if (/Zalo/i.test(ua)) return 'Zalo';
      if (/FBAN|FBAV|FB_IAB|Messenger/i.test(ua)) return 'Facebook / Messenger';
      if (/Instagram/i.test(ua)) return 'Instagram';
      if (/Bytedance|TikTok|musical_ly/i.test(ua)) return 'TikTok';
      if (/Line\//i.test(ua)) return 'Line';
      if (/MicroMessenger/i.test(ua)) return 'WeChat';
      return '';
    }

    function isHttpEnv() {
      return typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
    }

    function canNativePrompt() {
      return Boolean(deferredPrompt && typeof deferredPrompt.prompt === 'function');
    }

    function getStatus() {
      const standalone = isStandalone();
      const inApp = getInAppBrowser();
      const ios = isIOS();
      const android = isAndroid();
      const mobile = isMobile();
      const nativeReady = canNativePrompt();
      let wasInstalledBefore = installedFlag;
      try {
        if (localStorage.getItem(INSTALLED_KEY) === '1') wasInstalledBefore = true;
      } catch (e) {}
      return {
        isStandalone: standalone,
        isInstalled: standalone || installedFlag,
        wasInstalledBefore,
        isIOS: ios,
        isAndroid: android,
        isMobile: mobile,
        inAppBrowser: inApp,
        canNativePrompt: nativeReady,
        isHttp: isHttpEnv(),
        platformLabel: standalone
          ? 'Đang mở dạng Ứng dụng đã cài'
          : (inApp
            ? `Đang mở trong trình duyệt ${inApp}`
            : (ios ? 'iPhone / iPad (iOS)' : (android ? 'Điện thoại Android' : 'Máy tính (Chrome / Edge)')))
      };
    }

    function notifyChange() {
      syncInstallButtons();
      listeners.forEach(fn => {
        try { fn(getStatus()); } catch (e) {}
      });
    }

    function onChange(fn) {
      if (typeof fn === 'function') listeners.push(fn);
    }

    function getCleanAppUrl() {
      try {
        if (isHttpEnv()) {
          const u = new URL(location.href);
          u.search = '';
          u.hash = '';
          return u.toString();
        }
      } catch (e) {}
      return 'https://nguyentridtnt.github.io/soan-de-toan-tin-ptdtnt/';
    }

    function copyUrlFallback(url) {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          return navigator.clipboard.writeText(url).then(() => true).catch(() => fallbackExecCopy(url));
        }
      } catch (e) {}
      return Promise.resolve(fallbackExecCopy(url));
    }

    function fallbackExecCopy(text) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        ta.remove();
        return Boolean(ok);
      } catch (e) {
        return false;
      }
    }

    async function shareAppLink() {
      const url = getCleanAppUrl();
      const shareData = {
        title: 'Soạn Đề Đa Môn GDPT 2018 – PTDTNT Tây Ninh',
        text: 'Mở bằng Chrome (Android) hoặc Safari (iPhone) để tải App Soạn Đề Đa Môn về điện thoại:',
        url
      };
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share(shareData);
          return true;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return false;
      }
      const copied = await copyUrlFallback(url);
      if (copied) {
        showToast('📋 Đã sao chép đường link tải App! Dán vào Chrome / Safari hoặc gửi cho đồng nghiệp.', 'success');
      } else {
        showToast('Đường link App: ' + url, 'info');
      }
      return copied;
    }

    function dismissBanner() {
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
      const banner = document.getElementById('pwaInstallBanner');
      if (banner) {
        banner.style.display = 'none';
        banner.classList.remove('is-visible');
      }
    }

    function isBannerDismissed() {
      try {
        const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
        return ts > 0 && (Date.now() - ts) < DISMISS_TTL_MS;
      } catch (e) {
        return false;
      }
    }

    function renderBanner() {
      const banner = document.getElementById('pwaInstallBanner');
      if (!banner) return;
      const st = getStatus();
      if (st.isStandalone || st.isInstalled || !st.isHttp || isBannerDismissed()) {
        banner.style.display = 'none';
        banner.classList.remove('is-visible');
        return;
      }
      // Tự động hiện thanh tải gọn trên điện thoại (hoặc trên máy tính khi trình duyệt báo sẵn sàng cài native)
      if (!st.isMobile && !st.canNativePrompt) {
        banner.style.display = 'none';
        banner.classList.remove('is-visible');
        return;
      }
      const esc = (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml) ? ExamApp.MathRenderer.escapeHtml : (s => String(s || ''));
      const subText = st.inAppBrowser
        ? `Mở bằng ${st.isIOS ? 'Safari' : 'Chrome'} để tải về màn hình chính`
        : (st.canNativePrompt
          ? 'Cài 1 chạm · Mở toàn màn hình mượt như App gốc'
          : (st.isIOS
            ? 'Thêm vào Màn hình chính iPhone · Dùng mượt như App'
            : 'Tải về màn hình chính · Dùng nhanh & lưu sẵn ngoại tuyến'));
      const btnText = st.canNativePrompt ? 'Cài ngay' : 'Tải về';

      banner.innerHTML = `
        <div class="pwa-banner-inner">
          <img src="icons/icon-192.png" alt="Soạn Đề PTDTNT" class="pwa-banner-icon" width="44" height="44">
          <div class="pwa-banner-info">
            <div class="pwa-banner-title">Tải App Soạn Đề về điện thoại</div>
            <div class="pwa-banner-sub">${esc(subText)}</div>
          </div>
          <div class="pwa-banner-actions">
            <button type="button" class="pwa-banner-btn" id="btnPwaBannerInstall">${esc(btnText)}</button>
            <button type="button" class="pwa-banner-close" id="btnPwaBannerDismiss" aria-label="Ẩn gợi ý tải ứng dụng" title="Để sau">&times;</button>
          </div>
        </div>
      `;
      banner.style.display = 'block';
      requestAnimationFrame(() => banner.classList.add('is-visible'));

      const btnGo = banner.querySelector('#btnPwaBannerInstall');
      const btnClose = banner.querySelector('#btnPwaBannerDismiss');
      if (btnGo) btnGo.addEventListener('click', () => triggerInstall());
      if (btnClose) btnClose.addEventListener('click', () => dismissBanner());
    }

    function syncInstallButtons() {
      const st = getStatus();
      const shouldShow = !st.isStandalone && !st.isInstalled && st.isHttp;
      const topBtn = document.getElementById('btnInstallAppTop');
      const sideBtn = document.getElementById('btnInstallAppSidebar');
      const gateBtn = document.getElementById('btnGateInstallApp');

      if (topBtn) {
        topBtn.style.display = shouldShow ? '' : 'none';
        topBtn.textContent = st.canNativePrompt ? '📲 Cài App' : '📲 Tải App';
      }
      if (sideBtn) {
        sideBtn.style.display = shouldShow ? 'flex' : 'none';
        const span = sideBtn.querySelector('span');
        if (span) span.textContent = st.canNativePrompt ? '📲 Cài App về máy (1 chạm)' : '📲 Tải App về điện thoại';
      }
      if (gateBtn) {
        gateBtn.style.display = shouldShow ? 'flex' : 'none';
      }
    }

    function openInstallGuideModal(forcedMode) {
      const st = getStatus();
      const mode = forcedMode || (st.inAppBrowser ? 'inapp' : (st.isIOS ? 'ios' : (st.isAndroid ? 'android' : 'desktop')));
      const appUrl = getCleanAppUrl();
      const esc = (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml) ? ExamApp.MathRenderer.escapeHtml : (s => String(s || ''));

      const shareSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1d4ed8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>';
      const plusBoxSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>';

      let guideHtml = '';
      if (mode === 'inapp') {
        const targetBrowser = st.isIOS ? 'Safari' : 'Google Chrome';
        guideHtml = `
          <div class="pwa-guide-alert is-warn">
            <strong>⚠️ Bạn đang mở trong ứng dụng ${esc(st.inAppBrowser)}</strong><br>
            Trình duyệt tích hợp bên trong ${esc(st.inAppBrowser)} không hỗ trợ nút tải App trực tiếp. Chỉ cần mở sang <strong>${targetBrowser}</strong> là cài được ngay trong 5 giây!
          </div>
          <ol class="pwa-step-list">
            <li class="pwa-step-item">
              <span class="pwa-step-num">1</span>
              <div>Chạm biểu tượng <strong>ba chấm (<code>⋮</code> hoặc <code>⋯</code>)</strong> ở góc trên bên phải màn hình ${esc(st.inAppBrowser)}.</div>
            </li>
            <li class="pwa-step-item">
              <span class="pwa-step-num">2</span>
              <div>Chọn <strong>"Mở bằng trình duyệt"</strong> (hoặc bấm nút <strong>Sao chép đường link</strong> bên dưới rồi dán vào <strong>${targetBrowser}</strong>).</div>
            </li>
            <li class="pwa-step-item">
              <span class="pwa-step-num">3</span>
              <div>Trong <strong>${targetBrowser}</strong>, bấm nút <strong>📲 Tải App</strong> để đưa biểu tượng <strong>Soạn Đề PTDTNT</strong> ra màn hình chính điện thoại!</div>
            </li>
          </ol>
          <div class="pwa-copy-row">
            <input type="text" class="form-control" id="inpPwaCopyUrl" value="${esc(appUrl)}" readonly style="font-size:12.5px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnPwaCopyUrl">📋 Sao chép link</button>
          </div>
        `;
      } else if (mode === 'ios') {
        guideHtml = `
          <div class="pwa-guide-hero">
            <img src="icons/icon-180.png" alt="Soạn Đề PTDTNT" width="56" height="56" style="border-radius:14px;box-shadow:0 4px 12px rgba(15,41,74,0.22);">
            <div>
              <div style="font-weight:700;font-size:15px;color:#0f294a;">Cài về màn hình chính iPhone / iPad</div>
              <div style="font-size:12.5px;color:#475569;">Mở toàn màn hình không thanh địa chỉ · Nhanh &amp; mượt như App Store</div>
            </div>
          </div>
          <ol class="pwa-step-list">
            <li class="pwa-step-item">
              <span class="pwa-step-num">1</span>
              <div>Mở trang web này bằng trình duyệt <strong>Safari</strong> trên iPhone/iPad (nếu đang mở trong Chrome iPhone cũng có thể dùng nút Chia sẻ ở góc trên phải).</div>
            </li>
            <li class="pwa-step-item">
              <span class="pwa-step-num">2</span>
              <div>Chạm vào nút <strong>Chia sẻ</strong> ${shareSvg} ở thanh công cụ phía dưới màn hình Safari.</div>
            </li>
            <li class="pwa-step-item">
              <span class="pwa-step-num">3</span>
              <div>Vuốt xuống và chọn <strong>"Thêm vào MH chính"</strong> ${plusBoxSvg} (Add to Home Screen).</div>
            </li>
            <li class="pwa-step-item">
              <span class="pwa-step-num">4</span>
              <div>Bấm <strong>"Thêm" (Add)</strong> ở góc trên bên phải → Biểu tượng <strong>Soạn Đề 2018</strong> sẽ xuất hiện ngay trên màn hình chính iPhone!</div>
            </li>
          </ol>
        `;
      } else {
        guideHtml = `
          <div class="pwa-guide-hero">
            <img src="icons/icon-192.png" alt="Soạn Đề PTDTNT" width="56" height="56" style="border-radius:14px;box-shadow:0 4px 12px rgba(15,41,74,0.22);">
            <div>
              <div style="font-weight:700;font-size:15px;color:#0f294a;">Cài ứng dụng về ${mode === 'android' ? 'điện thoại Android' : 'máy tính / điện thoại'}</div>
              <div style="font-size:12.5px;color:#475569;">Dùng toàn màn hình, tự động cập nhật &amp; không tốn dung lượng bộ nhớ</div>
            </div>
          </div>
          <ol class="pwa-step-list">
            <li class="pwa-step-item">
              <span class="pwa-step-num">1</span>
              <div>${mode === 'android'
                ? 'Mở trang bằng trình duyệt <strong>Google Chrome</strong> (hoặc Samsung Internet / Edge) trên Android.'
                : 'Mở trang bằng trình duyệt <strong>Google Chrome</strong> hoặc <strong>Microsoft Edge</strong>.'}</div>
            </li>
            <li class="pwa-step-item">
              <span class="pwa-step-num">2</span>
              <div>${mode === 'android'
                ? 'Chạm biểu tượng <strong>ba chấm dọc (<code>⋮</code>)</strong> ở góc trên bên phải màn hình.'
                : 'Nhấn vào biểu tượng <strong>Cài đặt ứng dụng (màn hình có mũi tên ↓)</strong> ở cuối thanh địa chỉ, hoặc bấm menu <code>⋮</code>.'}</div>
            </li>
            <li class="pwa-step-item">
              <span class="pwa-step-num">3</span>
              <div>Chọn <strong>"Cài đặt ứng dụng"</strong> (hoặc <strong>"Thêm vào màn hình chính"</strong>) → bấm <strong>"Cài đặt"</strong> để hoàn tất.</div>
            </li>
          </ol>
          <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-outline btn-xs" id="btnPwaSwitchIosGuide">🍎 Xem hướng dẫn cho iPhone / iPad</button>
          </div>
        `;
      }

      const footerHtml = `
        <button type="button" class="btn btn-outline btn-sm" id="btnPwaModalShare">🔗 Chia sẻ link App</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnPwaModalClose">Đã hiểu</button>
      `;
      openModal(
        '📲 Tải ứng dụng Soạn Đề về điện thoại',
        guideHtml,
        footerHtml,
        (modal) => {
          const btnClose = modal.querySelector('#btnPwaModalClose');
          if (btnClose) btnClose.addEventListener('click', closeModal);
          const btnShare = modal.querySelector('#btnPwaModalShare');
          if (btnShare) btnShare.addEventListener('click', () => shareAppLink());
          const btnCopy = modal.querySelector('#btnPwaCopyUrl');
          if (btnCopy) {
            btnCopy.addEventListener('click', async () => {
              const ok = await copyUrlFallback(appUrl);
              showToast(ok ? '✅ Đã sao chép đường link! Hãy dán vào Chrome hoặc Safari.' : ('Link: ' + appUrl), ok ? 'success' : 'info');
            });
          }
          const btnIos = modal.querySelector('#btnPwaSwitchIosGuide');
          if (btnIos) {
            btnIos.addEventListener('click', () => openInstallGuideModal('ios'));
          }
        },
        { replace: true, trackDirty: false }
      );
    }

    async function triggerInstall() {
      const st = getStatus();
      if (st.isStandalone || st.isInstalled) {
        showToast('✅ Ứng dụng Soạn Đề đã được cài đặt trên thiết bị của bạn!', 'success');
        return { outcome: 'already_installed' };
      }
      if (canNativePrompt()) {
        try {
          const promptEvent = deferredPrompt;
          deferredPrompt = null;
          if (typeof window !== 'undefined') window.__examAppDeferredPrompt = null;
          await promptEvent.prompt();
          const choice = await promptEvent.userChoice;
          if (choice && choice.outcome === 'accepted') {
            installedFlag = true;
            try { localStorage.setItem(INSTALLED_KEY, '1'); } catch (e) {}
            dismissBanner();
            notifyChange();
            showToast('🎉 Đang cài đặt ứng dụng về điện thoại! Biểu tượng sẽ xuất hiện trên màn hình chính sau vài giây.', 'success');
            return { outcome: 'accepted' };
          }
          notifyChange();
          showToast('Bạn có thể nhấn lại nút "📲 Tải App" bất cứ lúc nào để cài về điện thoại.', 'info');
          return { outcome: 'dismissed' };
        } catch (err) {
          openInstallGuideModal();
          return { outcome: 'fallback_guide' };
        }
      }
      openInstallGuideModal();
      return { outcome: 'guide_opened' };
    }

    function init() {
      if (inited) return;
      inited = true;

      if (typeof window !== 'undefined') {
        if (window.__examAppDeferredPrompt) {
          deferredPrompt = window.__examAppDeferredPrompt;
        }
        window.addEventListener('beforeinstallprompt', (e) => {
          e.preventDefault();
          deferredPrompt = e;
          window.__examAppDeferredPrompt = e;
          notifyChange();
          renderBanner();
        });
        window.addEventListener('examapp:pwa-ready', () => {
          if (window.__examAppDeferredPrompt) {
            deferredPrompt = window.__examAppDeferredPrompt;
            notifyChange();
            renderBanner();
          }
        });
        window.addEventListener('appinstalled', () => {
          installedFlag = true;
          deferredPrompt = null;
          window.__examAppDeferredPrompt = null;
          try { localStorage.setItem(INSTALLED_KEY, '1'); } catch (e) {}
          dismissBanner();
          notifyChange();
          showToast('🎉 Đã tải và cài đặt App Soạn Đề PTDTNT thành công về điện thoại!', 'success');
        });
      }

      const topBtn = document.getElementById('btnInstallAppTop');
      if (topBtn) topBtn.addEventListener('click', () => triggerInstall());
      const sideBtn = document.getElementById('btnInstallAppSidebar');
      if (sideBtn) {
        sideBtn.addEventListener('click', () => {
          const sidebar = document.getElementById('appSidebar');
          if (sidebar && sidebar.classList.contains('is-open')) {
            sidebar.classList.remove('is-open');
            const bd = document.getElementById('sidebarBackdrop');
            if (bd) bd.classList.remove('is-open');
          }
          triggerInstall();
        });
      }

      syncInstallButtons();
      // Hiện thanh tải App nhẹ nhàng trên điện thoại sau 1.2 giây để không che thao tác đầu tiên
      setTimeout(() => renderBanner(), 1200);
    }

    return {
      init,
      isStandalone,
      isIOS,
      isAndroid,
      isMobile,
      getInAppBrowser,
      canNativePrompt,
      getStatus,
      triggerInstall,
      openInstallGuideModal,
      shareAppLink,
      renderBanner,
      dismissBanner,
      syncInstallButtons,
      onChange
    };
  })();

  ExamApp.PwaInstall = PwaInstall;

  ExamApp.App = {
    bootstrap,
    switchTab,
    openBankWithSubject,
    scrollPageToTop,
    refreshHeader,
    refreshProfileSelect,
    renderAll,
    showToast,
    openModal,
    closeModal,
    requestCloseModal,
    markModalDirty,
    getTheme,
    toggleTheme,
    confirmDialog,
    promptDialog,
    openSharedAiKeyModal,
    ensureAiKeyOrPrompt
  };

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
