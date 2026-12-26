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

  function showToast(msg, type = 'info') {
    const box = document.getElementById('toastContainer');
    if (!box) return;
    const div = document.createElement('div');
    div.className = `toast ${type}`;
    div.textContent = msg;
    box.appendChild(div);
    setTimeout(() => {
      div.remove();
    }, 3400);
  }

  function openModal(title, bodyHtml, footerHtml, onMount) {
    const backdrop = document.getElementById('modalBackdrop');
    const titleEl = document.getElementById('modalTitle');
    const bodyEl = document.getElementById('modalBody');
    const footerEl = document.getElementById('modalFooter');
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    footerEl.innerHTML = footerHtml || '';
    backdrop.classList.add('open');
    if (typeof onMount === 'function') onMount(backdrop);
  }

  function closeModal() {
    const backdrop = document.getElementById('modalBackdrop');
    if (backdrop) {
      backdrop.classList.remove('open');
      const box = backdrop.querySelector('.modal-box');
      if (box) box.classList.remove('modal-wide');
    }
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
      const aiTag = aiSt.ready ? 'AI ✓' : 'Chưa có AI Key';
      topAccBtn.style.display = 'inline-flex';
      topAccBtn.style.alignItems = 'center';
      topAccBtn.style.gap = '4px';
      if (pCnt > 0) {
        topAccBtn.style.background = '#fffbeb';
        topAccBtn.style.color = '#92400e';
        topAccBtn.style.borderColor = '#fcd34d';
      } else if (aiSt.ready && cst.signedIn) {
        topAccBtn.style.background = '#f0fdf4';
        topAccBtn.style.color = '#15803d';
        topAccBtn.style.borderColor = '#86efac';
      } else {
        topAccBtn.style.background = '';
        topAccBtn.style.color = '';
        topAccBtn.style.borderColor = '';
      }
      topAccBtn.innerHTML = `<span>${cst.user && cst.user.isAdmin ? '👑' : '⚙️'} ${esc(shortName)} · ${esc(aiTag)}</span>${pCnt > 0 ? `<span class="admin-pending-pill" title="${pUsers} tài khoản + ${pProfs} đề chờ duyệt">${pCnt}</span>` : ''}`;
      topAccBtn.title = 'Mở tab Tài khoản & Cài đặt (Gmail, API Key AI, duyệt tài khoản & duyệt đề Tổ chuyên môn)';
    }

    const navBadge = document.getElementById('navAccountBadge');
    if (navBadge) {
      const pCnt = (cst.user && cst.user.isAdmin) ? ((cst.pendingUsersCount || 0) + (cst.pendingProfilesCount || 0)) : 0;
      if (pCnt > 0) {
        navBadge.innerHTML = `<span class="admin-pending-pill">${pCnt}</span>`;
      } else if (!aiSt.ready) {
        navBadge.innerHTML = `<span style="font-size:10px;padding:1px 5px;border-radius:999px;background:#fef3c7;color:#92400e;font-weight:700;">API</span>`;
      } else {
        navBadge.innerHTML = '';
      }
    }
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

  function switchTab(tabKey) {
    const state = ExamApp.Store.getState();
    state.activeTab = TAB_VIEWS[tabKey] ? tabKey : 'setup';
    ExamApp.Store.save();

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === state.activeTab);
    });

    closeSidebarDrawer();

    const workspace = document.getElementById('workspace');
    const mod = TAB_VIEWS[state.activeTab]();
    if (mod && typeof mod.render === 'function') {
      mod.render(workspace);
    }
    try {
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    } catch (e) {}
    refreshHeader();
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
      const chosen = gs.includes(Number(curGrade)) ? Number(curGrade) : (ExamApp.Presets.getSubjectInfo(subjId).defaultGrade || gs[0]);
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
    if (ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey()) {
      if (typeof onReady === 'function') onReady();
      return true;
    }
    showToast('Chưa có API Key dùng chung. Vui lòng nhập 1 khóa để sử dụng cho toàn bộ tính năng AI.', 'warn');
    openSharedAiKeyModal(onReady);
    return false;
  }

  function bootstrap() {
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

    document.getElementById('btnOpenImporter').addEventListener('click', () => {
      if (ExamApp.UI.Importer) ExamApp.UI.Importer.openModal();
    });

    const btnGuide = document.getElementById('btnOpenUserGuide');
    if (btnGuide) {
      btnGuide.addEventListener('click', () => {
        if (ExamApp.UI.Help && typeof ExamApp.UI.Help.openUserGuideModal === 'function') {
          ExamApp.UI.Help.openUserGuideModal();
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

    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const backdrop = document.getElementById('modalBackdrop');
      if (backdrop && backdrop.classList.contains('open')) {
        closeModal();
        return;
      }
      closeSidebarDrawer();
    });

    const topAccountBtn = document.getElementById('btnTopbarAccount');
    if (topAccountBtn) {
      topAccountBtn.addEventListener('click', () => switchTab('account'));
    }

    let seedBankLoadedOnce = false;
    let lastNotifiedPendingCount = -1;
    let justSignedOut = false;

    const signOutWithGate = async (skipConfirm) => {
      if (!skipConfirm && !confirm('Thầy/cô có chắc chắn muốn đăng xuất khỏi tài khoản Gmail hiện tại? (Sau khi đăng xuất sẽ cần đăng nhập lại mới sử dụng được web.)')) {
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
      if (ExamApp.Store && typeof ExamApp.Store.loadStaticSeedBank === 'function') {
        ExamApp.Store.loadStaticSeedBank().then(res => {
          if (res && res.added > 0) {
            showToast(`Đã tự động cập nhật +${res.added} câu hỏi mới có sẵn từ trang web!`, 'success');
          }
        }).catch(() => {});
      }
    };

    const googleLogoSvg = `<span class="auth-gate-g-badge" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24"><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.86-3c-1.07.72-2.44 1.15-3.42 1.15-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/></svg></span>`;

    function renderAuthGate() {
      const overlay = document.getElementById('authGateOverlay');
      if (!overlay) return;
      const cst = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function')
        ? ExamApp.CloudBank.getStatus()
        : { isHttp: false, approved: true, accessStatus: 'offline_file' };

      // Cho phép chạy trực tiếp dưới file:// offline; trên web (http/https) bắt buộc đăng nhập Gmail & được Admin duyệt
      if (!cst.isHttp || cst.approved) {
        justSignedOut = false;
        document.body.classList.remove('auth-gate-locked');
        overlay.style.display = 'none';
        overlay.innerHTML = '';
        triggerSeedLoadOnce();
        return;
      }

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

      const buildGateSubjectPickerHtml = (selectedArr, noteVal, btnId, btnLabel) => {
        const selSet = new Set(Array.isArray(selectedArr) ? selectedArr : []);
        const subjects = (ExamApp.Presets && ExamApp.Presets.SUBJECTS) ? ExamApp.Presets.SUBJECTS : [];
        return `
          <div style="text-align:left;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;margin:10px 0;">
            <div style="font-size:12.5px;font-weight:700;color:#0f294a;margin-bottom:4px;">📚 Chọn môn thầy/cô giảng dạy để gửi Quản trị viên phân quyền:</div>
            <div class="subj-chip-grid" id="gateSubjGrid">
              ${subjects.map(s => {
                const checked = selSet.has(s.id);
                return `<label class="subj-chip ${checked ? 'is-checked' : ''}">
                  <input type="checkbox" class="chk-gate-subj" value="${esc(s.id)}" ${checked ? 'checked' : ''}>
                  <span>${esc(s.name)}</span>
                </label>`;
              }).join('')}
            </div>
            <input type="text" class="form-control" id="inpGateReqNote" value="${esc(noteVal || '')}" maxlength="200" placeholder="Ghi chú gửi Admin (VD: Tổ Ngữ văn, dạy lớp 10 & 11)..." style="font-size:12.5px;margin-bottom:8px;">
            <div style="text-align:center;">
              <button type="button" class="btn btn-primary btn-sm" id="${esc(btnId)}">${btnLabel}</button>
            </div>
          </div>
        `;
      };

      const reqSubjs = Array.isArray(cst.requestedSubjects) ? cst.requestedSubjects : [];
      const curNote = (cst.myAccessRecord && cst.myAccessRecord.note) ? String(cst.myAccessRecord.note) : '';
      const reqLabel = reqSubjs.length > 0 && ExamApp.CloudBank && ExamApp.CloudBank.getAllowedSubjectsLabel
        ? ExamApp.CloudBank.getAllowedSubjectsLabel(reqSubjs)
        : '';

      let bodyHtml = '';
      if (cst.accessStatus === 'checking') {
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest">📘</div>
            <h2>Hệ thống Soạn đề Kiểm tra GDPT 2018</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Tổ Toán – Tin</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-pending" style="text-align:center;">
              ⏳ Đang kiểm tra trạng thái đăng nhập và phân quyền môn học...
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'pending') {
        bodyHtml = `
          <div class="auth-gate-card" style="max-width:560px;">
            <div class="auth-gate-crest">⏳</div>
            <h2>Đăng nhập lần đầu — Chờ Admin duyệt &amp; phân môn</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Phân quyền soạn đề theo từng bộ môn</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-pending">
              <strong>✓ Đã gửi yêu cầu sử dụng tới Quản trị viên (<code>${esc(adminMail)}</code>)!</strong><br>
              ${reqLabel
                ? `Môn thầy/cô đã đăng ký: <strong>${esc(reqLabel)}</strong>. Thầy/cô có thể cập nhật lại bên dưới trước khi Admin duyệt.`
                : 'Thầy/cô hãy chọn đúng môn mình giảng dạy bên dưới rồi bấm <strong>Gửi môn đăng ký</strong> để Admin duyệt nhanh.'}<br>
              <span style="font-size:12px;">Ngay khi Quản trị viên bấm <strong>Duyệt &amp; Gán môn</strong>, hệ thống sẽ <strong>tự động mở khóa</strong> vào đúng môn được phân công.</span>
            </div>
            ${buildGateSubjectPickerHtml(reqSubjs, curNote, 'btnGateSaveSubjects', reqLabel ? '💾 Cập nhật môn đăng ký gửi Admin' : '📩 Gửi môn đăng ký cho Admin')}
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
              <button type="button" class="btn btn-soft btn-sm" id="btnGateRefreshStatus">🔄 Kiểm tra lại trạng thái</button>
              <button type="button" class="btn btn-outline btn-sm" id="btnGateSignOut">🚪 Đăng xuất / Đổi Gmail khác</button>
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'no_subjects') {
        bodyHtml = `
          <div class="auth-gate-card" style="max-width:560px;">
            <div class="auth-gate-crest" style="background:linear-gradient(135deg,#0284c7,#1d4ed8);">📚</div>
            <h2>Chờ Quản trị viên phân công môn giảng dạy</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Phân quyền soạn đề theo từng bộ môn</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-pending">
              Tài khoản Gmail của thầy/cô đã được duyệt nhưng <strong>chưa được gán môn học cụ thể</strong> (mỗi giáo viên chỉ soạn đề đúng môn được phân công).<br>
              ${reqLabel ? `Môn đã đăng ký: <strong>${esc(reqLabel)}</strong>.` : 'Vui lòng chọn môn thầy/cô giảng dạy bên dưới để Quản trị viên (<code>' + esc(adminMail) + '</code>) gán môn ngay.'}
            </div>
            ${buildGateSubjectPickerHtml(reqSubjs, curNote, 'btnGateSaveSubjects', '📩 Gửi môn giảng dạy cho Admin')}
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
              <button type="button" class="btn btn-soft btn-sm" id="btnGateRefreshStatus">🔄 Kiểm tra lại phân quyền</button>
              <button type="button" class="btn btn-outline btn-sm" id="btnGateSignOut">🚪 Đăng xuất / Đổi Gmail khác</button>
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'deleted') {
        bodyHtml = `
          <div class="auth-gate-card" style="max-width:560px;">
            <div class="auth-gate-crest" style="background:linear-gradient(135deg,#dc2626,#991b1b);">🗑️</div>
            <h2>Tài khoản đã bị xóa khỏi danh sách sử dụng</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Hệ thống Soạn đề CV 7991</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-rejected">
              Quản trị viên (<code>${esc(adminMail)}</code>) đã xóa tài khoản Gmail này khỏi danh sách được phép truy cập hệ thống.<br>
              <span style="font-size:12px;">Chọn môn giảng dạy bên dưới và gửi lại yêu cầu để Quản trị viên phê duyệt lại.</span>
            </div>
            ${buildGateSubjectPickerHtml(reqSubjs, curNote, 'btnGateReapply', '📩 Gửi lại yêu cầu duyệt & phân môn')}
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
            <h2>Tài khoản chưa được cấp quyền sử dụng</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Hệ thống Soạn đề CV 7991</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-rejected">
              Quản trị viên đã từ chối hoặc tạm thu hồi quyền truy cập của tài khoản Gmail này.
              ${note ? `<div style="margin-top:6px;"><strong>Lý do / Ghi chú:</strong> ${esc(note)}</div>` : ''}
              <div style="margin-top:6px;font-size:12px;">Nếu có nhầm lẫn, vui lòng liên hệ Quản trị viên (<code>${esc(adminMail)}</code>).</div>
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
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest">🔐</div>
            <h2>Đăng nhập Hệ thống Soạn đề CV 7991</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · 14 môn GDPT 2018<br><strong>Bắt buộc đăng nhập Gmail &amp; phân quyền theo môn học</strong> — mỗi giáo viên chỉ soạn đề đúng môn được Admin duyệt.</p>
            ${justSignedOut ? '<div class="auth-gate-banner">✓ Bạn đã đăng xuất an toàn khỏi hệ thống. Đăng nhập lại bằng Gmail để tiếp tục.</div>' : ''}
            <div class="auth-gate-steps">
              <div class="auth-gate-step"><strong>Bước 1</strong>Đăng nhập Gmail &amp; chọn môn dạy</div>
              <div class="auth-gate-step"><strong>Bước 2</strong>Admin duyệt &amp; phân quyền môn</div>
              <div class="auth-gate-step"><strong>Bước 3</strong>Soạn đề đúng môn được giao</div>
            </div>
            <button type="button" class="auth-gate-btn-google" id="btnGateGoogleSignIn">
              ${googleLogoSvg}
              <span>Đăng nhập bằng tài khoản Gmail</span>
            </button>
            <div class="auth-gate-note">
              👑 Quản trị viên hệ thống: <code>${esc(adminMail)}</code> (vào thẳng tất cả 14 môn, có quyền <strong>duyệt</strong>, <strong>phân quyền môn</strong> &amp; <strong>xóa tài khoản</strong>).
            </div>
          </div>
        `;
      }

      overlay.innerHTML = bodyHtml;

      overlay.querySelectorAll('.chk-gate-subj').forEach(chk => {
        chk.addEventListener('change', () => {
          const lbl = chk.closest('.subj-chip');
          if (lbl) lbl.classList.toggle('is-checked', chk.checked);
        });
      });

      const collectGateSubjects = () => Array.from(overlay.querySelectorAll('.chk-gate-subj:checked')).map(el => el.value);

      const btnSaveSubjs = overlay.querySelector('#btnGateSaveSubjects');
      if (btnSaveSubjs) {
        btnSaveSubjs.addEventListener('click', async () => {
          const picked = collectGateSubjects();
          if (picked.length === 0) {
            showToast('Thầy/cô vui lòng tích chọn ít nhất 1 môn giảng dạy trước khi gửi!', 'warn');
            return;
          }
          const noteEl = overlay.querySelector('#inpGateReqNote');
          const noteVal = noteEl ? noteEl.value.trim() : '';
          btnSaveSubjs.disabled = true;
          btnSaveSubjs.textContent = 'Đang gửi tới Admin...';
          try {
            await ExamApp.CloudBank.updateMyRequestedSubjects(picked, noteVal);
            showToast(`Đã gửi đăng ký môn (${ExamApp.CloudBank.getAllowedSubjectsLabel(picked)}) cho Quản trị viên!`, 'success');
          } catch (err) {
            showToast('Lỗi gửi đăng ký môn: ' + (err && err.message ? err.message : String(err)), 'error');
          } finally {
            renderAuthGate();
          }
        });
      }

      const btnSignIn = overlay.querySelector('#btnGateGoogleSignIn') || overlay.querySelector('#btnGateRetryLogin');
      if (btnSignIn) {
        btnSignIn.addEventListener('click', async () => {
          btnSignIn.disabled = true;
          try {
            justSignedOut = false;
            await ExamApp.CloudBank.signIn();
          } catch (err) {
            showToast('Lỗi đăng nhập Gmail: ' + (err && err.message ? err.message : String(err)), 'error');
            btnSignIn.disabled = false;
          }
        });
      }

      const btnRefresh = overlay.querySelector('#btnGateRefreshStatus');
      if (btnRefresh) {
        btnRefresh.addEventListener('click', async () => {
          btnRefresh.disabled = true;
          btnRefresh.textContent = 'Đang kiểm tra...';
          try {
            await ExamApp.CloudBank.refreshMyAccessStatus();
            const stNow = ExamApp.CloudBank.getStatus();
            if (stNow.approved) {
              showToast(`Tài khoản đã được duyệt (${stNow.allowedSubjectsLabel})! Đang mở ứng dụng...`, 'success');
            } else if (stNow.accessStatus === 'no_subjects') {
              showToast('Tài khoản đã duyệt nhưng đang chờ Quản trị viên gán môn giảng dạy.', 'info');
            } else {
              showToast('Tài khoản vẫn đang chờ Quản trị viên phê duyệt.', 'info');
            }
          } finally {
            renderAuthGate();
          }
        });
      }

      const btnReapply = overlay.querySelector('#btnGateReapply');
      if (btnReapply) {
        btnReapply.addEventListener('click', async () => {
          const picked = collectGateSubjects();
          const noteEl = overlay.querySelector('#inpGateReqNote');
          const noteVal = noteEl ? noteEl.value.trim() : '';
          btnReapply.disabled = true;
          btnReapply.textContent = 'Đang gửi yêu cầu...';
          try {
            await ExamApp.CloudBank.requestAccessAgain(picked, noteVal);
            showToast('Đã gửi lại yêu cầu phê duyệt & phân môn tới Quản trị viên!', 'info');
          } catch (err) {
            showToast('Không gửi lại được yêu cầu: ' + err.message, 'error');
          } finally {
            renderAuthGate();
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
    }

    let lastAppliedAllowedKey = '__init__';
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.onStateChange === 'function') {
      ExamApp.CloudBank.onStateChange((cst) => {
        if (cst && cst.approved) {
          const nextKey = cst.allowedSubjects === null
            ? '*'
            : (Array.isArray(cst.allowedSubjects) ? cst.allowedSubjects.slice().sort().join(',') : '');
          if (nextKey !== lastAppliedAllowedKey) {
            lastAppliedAllowedKey = nextKey;
            if (ExamApp.Store && typeof ExamApp.Store.enforceAllowedSubjects === 'function') {
              ExamApp.Store.enforceAllowedSubjects(cst.allowedSubjects);
            }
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
        if (cst && cst.user && cst.user.isAdmin) {
          const curPending = cst.pendingUsersCount || 0;
          if (lastNotifiedPendingCount >= 0 && curPending > lastNotifiedPendingCount) {
            showToast(`🔔 Có ${curPending} tài khoản Gmail đang chờ thầy duyệt / phân môn! Mở tab "⚙️ Tài khoản & Cài đặt" ở đầu menu.`, 'info');
          }
          lastNotifiedPendingCount = curPending;
        } else {
          lastNotifiedPendingCount = -1;
        }
      });
    }

    renderAll();
    renderAuthGate();

    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.init === 'function') {
      ExamApp.CloudBank.init().catch(() => {});
    }

    // Đảm bảo luôn lưu an toàn toàn bộ cập nhật trước khi thoát/chuyển app (Zalo, di động, trình duyệt)
    const flushStateOnExit = () => {
      try {
        if (ExamApp.Store && typeof ExamApp.Store.save === 'function') {
          ExamApp.Store.save();
        }
      } catch (e) {}
    };
    window.addEventListener('pagehide', flushStateOnExit);
    window.addEventListener('beforeunload', flushStateOnExit);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushStateOnExit();
    });
  }

  ExamApp.App = {
    bootstrap,
    switchTab,
    refreshHeader,
    refreshProfileSelect,
    renderAll,
    showToast,
    openModal,
    closeModal,
    openSharedAiKeyModal,
    ensureAiKeyOrPrompt
  };

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
