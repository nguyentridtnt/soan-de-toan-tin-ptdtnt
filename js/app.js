window.ExamApp = window.ExamApp || {};

(function () {
  const TAB_VIEWS = {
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
    if (backdrop) backdrop.classList.remove('open');
  }

  function refreshProfileSelect() {
    const sel = document.getElementById('profileSelect');
    const state = ExamApp.Store.getState();
    const esc = ExamApp.MathRenderer.escapeHtml;
    sel.innerHTML = state.profiles.map(p => {
      const m = p.meta;
      const subj = ExamApp.Presets.getSubjectName(m.subject);
      const label = `${subj} ${m.grade} – ${m.examType}`;
      return `<option value="${esc(p.id)}" ${p.id === state.activeProfileId ? 'selected' : ''}>${esc(label)}</option>`;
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

    const aiKeyBtn = document.getElementById('btnTopbarAiKey');
    if (aiKeyBtn && ExamApp.GeminiAI && typeof ExamApp.GeminiAI.getSharedApiStatus === 'function') {
      const st = ExamApp.GeminiAI.getSharedApiStatus();
      aiKeyBtn.style.background = '';
      aiKeyBtn.style.color = '';
      aiKeyBtn.style.borderColor = '';
      if (st.ready) {
        aiKeyBtn.textContent = `🔑 AI: ${st.shortProvider || st.provider} (${st.model})`;
        aiKeyBtn.style.background = '#dcfce7';
        aiKeyBtn.style.color = '#15803d';
        aiKeyBtn.style.borderColor = '#86efac';
        aiKeyBtn.title = `Đang dùng chung API Key: ${st.providerLabel} (${st.model}). Bấm để đổi hoặc kiểm tra kết nối.`;
      } else if (st.status === 'incomplete' || st.status === 'unknown') {
        aiKeyBtn.textContent = '🔑 API Key AI (kiểm tra lại)';
        aiKeyBtn.style.background = st.status === 'incomplete' ? '#fef3c7' : '#fee2e2';
        aiKeyBtn.style.color = st.status === 'incomplete' ? '#b45309' : '#b91c1c';
        aiKeyBtn.style.borderColor = st.status === 'incomplete' ? '#fcd34d' : '#fca5a5';
        aiKeyBtn.title = st.message || 'Vui lòng kiểm tra lại API Key dùng chung.';
      } else {
        aiKeyBtn.textContent = '🔑 Nhập API Key AI';
        aiKeyBtn.title = 'Cấu hình 1 API Key duy nhất dùng chung cho mọi tính năng AI trong ứng dụng';
      }
    }

    const cloudBtn = document.getElementById('btnTopbarCloudAuth');
    if (cloudBtn && ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function') {
      const cst = ExamApp.CloudBank.getStatus();
      cloudBtn.style.background = '';
      cloudBtn.style.color = '';
      cloudBtn.style.borderColor = '';
      if (!cst.isHttp) {
        cloudBtn.textContent = '☁️ Đám mây (Offline)';
        cloudBtn.title = 'Mở trên web HTTPS để đồng bộ Ngân hàng Đám mây dùng chung.';
      } else if (cst.signedIn && cst.user) {
        cloudBtn.textContent = `☁️ ${cst.user.displayName || 'Đã kết nối'} (${cst.cloudCount} câu)`;
        cloudBtn.style.background = '#e0f2fe';
        cloudBtn.style.color = '#0369a1';
        cloudBtn.style.borderColor = '#7dd3fc';
        cloudBtn.title = `Đang đồng bộ Ngân hàng Đám mây (${cst.databaseId}). Bấm để xem chi tiết hoặc đăng xuất.`;
      } else {
        cloudBtn.textContent = '☁️ Đăng nhập Đám mây';
        cloudBtn.title = 'Đăng nhập Google để đồng bộ & cập nhật Ngân hàng câu hỏi Đám mây dùng chung.';
      }

      const adminBtn = document.getElementById('btnTopbarAdminUsers');
      if (adminBtn) {
        if (cst.isHttp && cst.signedIn && cst.user && cst.user.isAdmin) {
          const pCnt = cst.pendingUsersCount || 0;
          adminBtn.style.display = 'inline-flex';
          adminBtn.style.alignItems = 'center';
          adminBtn.innerHTML = pCnt > 0
            ? `👑 Duyệt tài khoản <span class="admin-pending-pill">${pCnt}</span>`
            : '👑 Duyệt &amp; xóa tài khoản';
        } else {
          adminBtn.style.display = 'none';
        }
      }

      const topSignOutBtn = document.getElementById('btnTopbarSignOut');
      if (topSignOutBtn) {
        topSignOutBtn.style.display = (cst.isHttp && cst.signedIn) ? 'inline-flex' : 'none';
      }

      const sideBox = document.getElementById('sidebarAccountBox');
      if (sideBox) {
        if (cst.isHttp && cst.signedIn && cst.user) {
          const esc = ExamApp.MathRenderer.escapeHtml;
          sideBox.style.display = 'block';
          sideBox.innerHTML = `
            <div style="font-weight:700;color:#ffffff;display:flex;align-items:center;gap:4px;flex-wrap:wrap;">
              <span>${esc(cst.user.displayName || 'Giáo viên')}</span>
              <span style="font-size:10px;padding:1px 5px;border-radius:999px;background:${cst.user.isAdmin ? '#7c3aed' : '#16a34a'};color:#fff;">${cst.user.isAdmin ? 'Admin' : 'Đã duyệt'}</span>
            </div>
            <div class="sidebar-account-email" title="${esc(cst.user.email || '')}">${esc(cst.user.email || '')}</div>
            <button type="button" class="sidebar-signout-btn" id="btnSidebarSignOut">🚪 Đăng xuất Gmail</button>
          `;
          const sbOut = sideBox.querySelector('#btnSidebarSignOut');
          if (sbOut) {
            sbOut.addEventListener('click', () => {
              if (typeof ExamApp.App.signOutWithGate === 'function') ExamApp.App.signOutWithGate();
            });
          }
        } else {
          sideBox.style.display = 'none';
          sideBox.innerHTML = '';
        }
      }
    }
  }

  function switchTab(tabKey) {
    const state = ExamApp.Store.getState();
    state.activeTab = TAB_VIEWS[tabKey] ? tabKey : 'setup';
    ExamApp.Store.save();

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === state.activeTab);
    });

    const workspace = document.getElementById('workspace');
    const mod = TAB_VIEWS[state.activeTab]();
    if (mod && typeof mod.render === 'function') {
      mod.render(workspace);
    }
    refreshHeader();
  }

  function renderAll() {
    refreshProfileSelect();
    refreshHeader();
    switchTab(ExamApp.Store.getState().activeTab || 'setup');
  }

  function openNewProfileModal() {
    const html = `
      <div class="grid-2">
        <div class="form-group">
          <label>Môn học</label>
          <select class="form-control" id="npSubject">
            <option value="math">Toán</option>
            <option value="it">Tin học</option>
          </select>
        </div>
        <div class="form-group">
          <label>Khối lớp</label>
          <select class="form-control" id="npGrade">
            ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${g === 10 ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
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
          examType: modal.querySelector('#npType').value.trim()
        });
        closeModal();
        showToast('Đã tạo hồ sơ đề mới.', 'success');
        renderAll();
        switchTab('setup');
      });
    });
  }

  function syncTab6KeyUiIfVisible() {
    const tab6Inp = document.getElementById('aiApiKey');
    if (!tab6Inp) return;
    if (ExamApp.Store.getState().activeTab === 'export' && ExamApp.UI && ExamApp.UI.Export) {
      const ws = document.getElementById('workspace');
      if (ws) ExamApp.UI.Export.render(ws);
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

    const topAiBtn = document.getElementById('btnTopbarAiKey');
    if (topAiBtn) {
      topAiBtn.addEventListener('click', () => openSharedAiKeyModal());
    }

    const topCloudBtn = document.getElementById('btnTopbarCloudAuth');
    if (topCloudBtn && ExamApp.CloudBank) {
      topCloudBtn.addEventListener('click', async () => {
        const cst = ExamApp.CloudBank.getStatus();
        if (!cst.isHttp) {
          showToast('Ngân hàng Đám mây cần mở qua trang web HTTPS (ví dụ GitHub Pages) để đồng bộ.', 'warn');
          return;
        }
        if (!cst.signedIn) {
          try {
            const u = await ExamApp.CloudBank.signIn();
            if (u) {
              showToast(`Đã đăng nhập ${u.displayName || 'Google'} — đang đồng bộ Ngân hàng Đám mây!`, 'success');
              refreshHeader();
            }
          } catch (err) {
            showToast('Lỗi đăng nhập Google: ' + err.message, 'error');
          }
          return;
        }
        const esc = ExamApp.MathRenderer.escapeHtml;
        const bank = ExamApp.Store.getState().questionBank || [];
        const localCnt = bank.filter(q => q && q._source !== 'cloud').length;
        openModal(
          '☁️ Tài khoản Ngân hàng Đám mây',
          `<div style="font-size:13.5px;line-height:1.6;">
            <div><strong>Giáo viên:</strong> ${esc(cst.user.displayName)}${cst.user.isAdmin ? ' <span class="badge badge-cloud">Quản trị</span>' : ''}</div>
            <div><strong>Cơ sở dữ liệu:</strong> <code>${esc(cst.databaseId)}</code></div>
            <div><strong>Câu hỏi trên Đám mây:</strong> <strong>${cst.cloudCount}</strong> câu</div>
            <div><strong>Câu hỏi cục bộ/có sẵn chưa đẩy:</strong> <strong>${localCnt}</strong> câu</div>
            <p style="font-size:12px;color:#475569;margin-top:8px;">Mọi đề PDF/Word thầy cô thả vào Tab 6 sẽ tự động đồng bộ lên ngân hàng dùng chung này cho tất cả giáo viên.</p>
          </div>`,
          `<button type="button" class="btn btn-soft btn-sm" id="mdlGoTab6Cloud">Mở Tab 6 (Thả PDF)</button>
           <button type="button" class="btn btn-outline btn-sm" id="mdlCloudSignOut">Đăng xuất</button>
           <button type="button" class="btn btn-primary btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>`,
          (modal) => {
            modal.querySelector('#mdlGoTab6Cloud').addEventListener('click', () => {
              closeModal();
              switchTab('bank');
            });
            modal.querySelector('#mdlCloudSignOut').addEventListener('click', async () => {
              if (typeof ExamApp.App.signOutWithGate === 'function') {
                await ExamApp.App.signOutWithGate(true);
              } else {
                await ExamApp.CloudBank.signOut();
                closeModal();
                refreshHeader();
              }
            });
          }
        );
      });
    }

    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });

    const adminUsersBtn = document.getElementById('btnTopbarAdminUsers');
    if (adminUsersBtn) {
      adminUsersBtn.addEventListener('click', () => openAdminUsersModal());
    }

    let seedBankLoadedOnce = false;
    let lastNotifiedPendingCount = -1;
    let adminModalRefreshCb = null;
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

    const topSignOutBtn = document.getElementById('btnTopbarSignOut');
    if (topSignOutBtn) {
      topSignOutBtn.addEventListener('click', () => signOutWithGate(false));
    }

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

    const formatTsVn = (ts) => {
      try {
        let d = null;
        if (ts && typeof ts.toDate === 'function') d = ts.toDate();
        else if (ts && typeof ts.seconds === 'number') d = new Date(ts.seconds * 1000);
        else if (typeof ts === 'string' || typeof ts === 'number') d = new Date(ts);
        if (!d || isNaN(d.getTime())) return '—';
        return d.toLocaleString('vi-VN', { hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      } catch (e) {
        return '—';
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

      let bodyHtml = '';
      if (cst.accessStatus === 'checking') {
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest">📘</div>
            <h2>Hệ thống Soạn đề Kiểm tra GDPT 2018</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Tổ Toán – Tin</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-pending" style="text-align:center;">
              ⏳ Đang kiểm tra trạng thái đăng nhập và quyền truy cập Gmail...
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'pending') {
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest">⏳</div>
            <h2>Tài khoản đang chờ Quản trị viên duyệt</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Tổ Toán – Tin</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-pending">
              <strong>✓ Đã gửi yêu cầu sử dụng thành công!</strong><br>
              Tài khoản Gmail của thầy/cô hiện đang <strong>Chờ phê duyệt</strong>. Vui lòng liên hệ Quản trị viên (<code>${esc(adminMail)}</code>) để duyệt.<br>
              <span style="font-size:12px;">Ngay khi Quản trị viên bấm <strong>Duyệt</strong>, màn hình này sẽ <strong>tự động mở khóa</strong> vào hệ thống.</span>
            </div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="btnGateRefreshStatus">🔄 Kiểm tra lại trạng thái</button>
              <button type="button" class="btn btn-outline btn-sm" id="btnGateSignOut">🚪 Đăng xuất / Đổi Gmail khác</button>
            </div>
          </div>
        `;
      } else if (cst.accessStatus === 'deleted') {
        bodyHtml = `
          <div class="auth-gate-card">
            <div class="auth-gate-crest" style="background:linear-gradient(135deg,#dc2626,#991b1b);">🗑️</div>
            <h2>Tài khoản đã bị xóa khỏi danh sách sử dụng</h2>
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Tổ Toán – Tin</p>
            ${userBoxHtml}
            <div class="auth-gate-status is-rejected">
              Quản trị viên (<code>${esc(adminMail)}</code>) đã xóa tài khoản Gmail này khỏi danh sách được phép truy cập hệ thống.<br>
              <span style="font-size:12px;">Thầy/cô không thể tiếp tục sử dụng cho tới khi gửi lại yêu cầu và được Quản trị viên phê duyệt lại.</span>
            </div>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" id="btnGateReapply">📩 Gửi lại yêu cầu duyệt</button>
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
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Tổ Toán – Tin</p>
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
            <p class="auth-gate-sub">Trường PTDTNT tỉnh Tây Ninh · Tổ Toán – Tin<br><strong>Bắt buộc đăng nhập Gmail</strong> — không đăng nhập sẽ không thể sử dụng hệ thống.</p>
            ${justSignedOut ? '<div class="auth-gate-banner">✓ Bạn đã đăng xuất an toàn khỏi hệ thống. Đăng nhập lại bằng Gmail để tiếp tục.</div>' : ''}
            <div class="auth-gate-steps">
              <div class="auth-gate-step"><strong>Bước 1</strong>Đăng nhập tài khoản Gmail</div>
              <div class="auth-gate-step"><strong>Bước 2</strong>Quản trị viên phê duyệt</div>
              <div class="auth-gate-step"><strong>Bước 3</strong>Mở khóa toàn bộ web</div>
            </div>
            <button type="button" class="auth-gate-btn-google" id="btnGateGoogleSignIn">
              ${googleLogoSvg}
              <span>Đăng nhập bằng tài khoản Gmail</span>
            </button>
            <div class="auth-gate-note">
              👑 Quản trị viên hệ thống: <code>${esc(adminMail)}</code> (vào thẳng, có quyền <strong>duyệt</strong> &amp; <strong>xóa tài khoản</strong> người dùng).
            </div>
          </div>
        `;
      }

      overlay.innerHTML = bodyHtml;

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
              showToast('Tài khoản đã được Quản trị viên duyệt! Đang mở ứng dụng...', 'success');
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
          btnReapply.disabled = true;
          btnReapply.textContent = 'Đang gửi yêu cầu...';
          try {
            await ExamApp.CloudBank.requestAccessAgain();
            showToast('Đã gửi lại yêu cầu phê duyệt tới Quản trị viên!', 'info');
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

    function openAdminUsersModal() {
      const cst = ExamApp.CloudBank && ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus() : null;
      if (!cst || !cst.user || !cst.user.isAdmin) {
        showToast('Chỉ Quản trị viên (Nguyentridtnt01@gmail.com) mới có quyền truy cập mục này.', 'warn');
        return;
      }
      const esc = ExamApp.MathRenderer.escapeHtml;
      let tabFilter = 'pending'; // 'pending' | 'approved' | 'rejected' | 'all'
      let searchKw = '';
      let isOpen = true;

      const buildBody = () => {
        const all = (ExamApp.CloudBank.getAccessUsers ? ExamApp.CloudBank.getAccessUsers() : [])
          .filter(u => u && String(u.email || '').toLowerCase() !== String(cst.adminEmail || '').toLowerCase());
        const cPending = all.filter(u => u.status === 'pending').length;
        const cApproved = all.filter(u => u.status === 'approved').length;
        const cRejected = all.filter(u => u.status === 'rejected').length;

        const kw = searchKw.trim().toLowerCase();
        const filtered = all.filter(u => {
          if (tabFilter !== 'all' && u.status !== tabFilter) return false;
          if (!kw) return true;
          return String(u.displayName || '').toLowerCase().includes(kw) || String(u.email || '').toLowerCase().includes(kw);
        });

        const statusBadge = (st) => {
          if (st === 'approved') return '<span class="badge badge-biet">✓ Đã duyệt</span>';
          if (st === 'rejected') return '<span class="badge badge-vd">🚫 Đã từ chối</span>';
          return '<span class="badge badge-hieu">⏳ Chờ duyệt</span>';
        };

        return `
          <div style="padding:10px 12px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:8px;margin-bottom:10px;font-size:13px;">
            <div><strong>👑 Quản trị viên:</strong> ${esc(cst.user.displayName)} (<code>Nguyentridtnt01@gmail.com</code>)</div>
            <div style="margin-top:4px;font-size:12px;color:#475569;">
              Thầy có toàn quyền <strong>✅ Duyệt</strong>, <strong>🚫 Thu hồi</strong> hoặc <strong>🗑️ Xóa tài khoản</strong> người dùng. Khi bấm <strong>Duyệt</strong> người dùng tự mở khóa ngay; khi bấm <strong>Xóa</strong> hoặc <strong>Thu hồi</strong>, tài khoản đó bị khóa truy cập ngay lập tức.
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <div class="btn-group" style="gap:4px;">
              <button type="button" class="btn btn-xs ${tabFilter === 'pending' ? 'btn-primary' : 'btn-outline'} btn-adm-tab" data-tab="pending">⏳ Chờ duyệt (${cPending})</button>
              <button type="button" class="btn btn-xs ${tabFilter === 'approved' ? 'btn-primary' : 'btn-outline'} btn-adm-tab" data-tab="approved">✅ Đã duyệt (${cApproved})</button>
              <button type="button" class="btn btn-xs ${tabFilter === 'rejected' ? 'btn-primary' : 'btn-outline'} btn-adm-tab" data-tab="rejected">🚫 Từ chối (${cRejected})</button>
              <button type="button" class="btn btn-xs ${tabFilter === 'all' ? 'btn-primary' : 'btn-outline'} btn-adm-tab" data-tab="all">Tất cả (${all.length})</button>
            </div>
            <input type="text" class="form-control" id="inpAdmUserSearch" placeholder="Tìm theo tên hoặc Gmail..." value="${esc(searchKw)}" style="max-width:220px;padding:4px 8px;font-size:12.5px;">
          </div>

          ${filtered.length === 0
            ? `<div style="padding:20px;text-align:center;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
                ${tabFilter === 'pending' ? 'Hiện không có yêu cầu Gmail nào đang chờ duyệt.' : 'Không có tài khoản nào trong mục này.'}
              </div>`
            : `<div style="max-height:390px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;">
                ${filtered.map(u => {
                  const rowCls = u.status === 'approved' ? 'is-approved' : (u.status === 'rejected' ? 'is-rejected' : 'is-pending');
                  return `<div class="admin-user-row ${rowCls}">
                    <div style="min-width:0;flex:1;">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <strong style="font-size:13.5px;">${esc(u.displayName || 'Giáo viên')}</strong>
                        ${statusBadge(u.status)}
                      </div>
                      <div style="font-size:12.5px;color:#334155;margin-top:2px;"><code>${esc(u.email || '')}</code></div>
                      <div style="font-size:11.5px;color:#64748b;margin-top:2px;">
                        Gửi yêu cầu: ${esc(formatTsVn(u.createdAt))}
                        ${u.reviewedAt ? ` · Cập nhật: ${esc(formatTsVn(u.reviewedAt))}` : ''}
                        ${u.reviewNote ? ` · Ghi chú: ${esc(u.reviewNote)}` : ''}
                      </div>
                    </div>
                    <div class="btn-group" style="gap:4px;">
                      ${u.status !== 'approved' ? `<button type="button" class="btn btn-xs btn-success btn-adm-approve" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}">✅ Duyệt</button>` : ''}
                      ${u.status !== 'rejected' ? `<button type="button" class="btn btn-xs btn-warning btn-adm-reject" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}">${u.status === 'approved' ? '🚫 Thu hồi' : '❌ Từ chối'}</button>` : ''}
                      <button type="button" class="btn btn-xs btn-danger btn-adm-delete" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}" title="Xóa tài khoản này khỏi hệ thống (khóa truy cập ngay)">🗑️ Xóa</button>
                    </div>
                  </div>`;
                }).join('')}
              </div>`
          }
        `;
      };

      const footer = `<button type="button" class="btn btn-primary btn-sm" id="btnAdmClose">Đóng</button>`;

      const bind = (modal) => {
        modal.querySelectorAll('.btn-adm-tab').forEach(btn => {
          btn.addEventListener('click', () => {
            tabFilter = btn.getAttribute('data-tab') || 'pending';
            rerender(modal);
          });
        });
        const sInp = modal.querySelector('#inpAdmUserSearch');
        if (sInp) {
          sInp.addEventListener('input', () => {
            searchKw = sInp.value;
            rerender(modal);
            const nextInp = modal.querySelector('#inpAdmUserSearch');
            if (nextInp) { nextInp.focus(); nextInp.selectionStart = nextInp.selectionEnd = nextInp.value.length; }
          });
        }
        modal.querySelectorAll('.btn-adm-approve').forEach(btn => {
          btn.addEventListener('click', async () => {
            const uid = btn.getAttribute('data-uid');
            const mail = btn.getAttribute('data-email');
            btn.disabled = true;
            btn.textContent = 'Đang duyệt...';
            try {
              await ExamApp.CloudBank.approveUserAccess(uid, '');
              showToast(`Đã duyệt tài khoản ${mail} được sử dụng ứng dụng!`, 'success');
            } catch (err) {
              showToast('Lỗi duyệt tài khoản: ' + err.message, 'error');
              btn.disabled = false;
              btn.textContent = '✅ Duyệt';
            }
          });
        });
        modal.querySelectorAll('.btn-adm-reject').forEach(btn => {
          btn.addEventListener('click', async () => {
            const uid = btn.getAttribute('data-uid');
            const mail = btn.getAttribute('data-email');
            const reason = prompt(`Nhập lý do từ chối / thu hồi quyền cho ${mail} (có thể để trống):`, '');
            if (reason === null) return;
            btn.disabled = true;
            try {
              await ExamApp.CloudBank.rejectUserAccess(uid, reason);
              showToast(`Đã từ chối / thu hồi quyền của ${mail}.`, 'info');
            } catch (err) {
              showToast('Lỗi cập nhật quyền: ' + err.message, 'error');
              btn.disabled = false;
            }
          });
        });
        modal.querySelectorAll('.btn-adm-delete').forEach(btn => {
          btn.addEventListener('click', async () => {
            const uid = btn.getAttribute('data-uid');
            const mail = btn.getAttribute('data-email');
            if (!confirm(`Xóa tài khoản ${mail} khỏi danh sách người dùng?\nNgười dùng này sẽ lập tức bị khóa truy cập web và ngân hàng câu hỏi.`)) return;
            btn.disabled = true;
            btn.textContent = 'Đang xóa...';
            try {
              await ExamApp.CloudBank.deleteUserAccess(uid);
              showToast(`Đã xóa tài khoản ${mail} khỏi hệ thống.`, 'success');
            } catch (err) {
              showToast('Lỗi xóa tài khoản: ' + err.message, 'error');
              btn.disabled = false;
              btn.textContent = '🗑️ Xóa';
            }
          });
        });
        const closeBtn = modal.querySelector('#btnAdmClose');
        if (closeBtn) {
          closeBtn.addEventListener('click', () => {
            isOpen = false;
            adminModalRefreshCb = null;
            closeModal();
          });
        }
      };

      const rerender = (modal) => {
        if (!isOpen || !modal.classList.contains('open')) {
          adminModalRefreshCb = null;
          return;
        }
        modal.querySelector('#modalBody').innerHTML = buildBody();
        bind(modal);
      };

      openModal(
        '👑 Quản trị: Duyệt & Xóa tài khoản Gmail',
        buildBody(),
        footer,
        (modal) => {
          bind(modal);
          adminModalRefreshCb = () => rerender(modal);
        }
      );
    }

    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.onStateChange === 'function') {
      ExamApp.CloudBank.onStateChange((cst) => {
        refreshHeader();
        renderAuthGate();
        if (typeof adminModalRefreshCb === 'function') adminModalRefreshCb();
        if (cst && cst.user && cst.user.isAdmin) {
          const curPending = cst.pendingUsersCount || 0;
          if (lastNotifiedPendingCount >= 0 && curPending > lastNotifiedPendingCount) {
            showToast(`🔔 Có ${curPending} tài khoản Gmail đang chờ thầy duyệt! Bấm nút "👑 Duyệt tài khoản" trên thanh trên cùng.`, 'info');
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
