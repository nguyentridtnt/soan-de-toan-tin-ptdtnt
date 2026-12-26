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
              await ExamApp.CloudBank.signOut();
              closeModal();
              refreshHeader();
              showToast('Đã đăng xuất khỏi Ngân hàng Đám mây.', 'info');
            });
          }
        );
      });
    }

    document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('modalBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });

    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.onStateChange === 'function') {
      ExamApp.CloudBank.onStateChange(() => refreshHeader());
    }

    renderAll();

    // Tải ngân hàng có sẵn trên web (tự gộp câu mới cho người dùng cũ) & khởi tạo Firebase Đám mây
    if (ExamApp.Store && typeof ExamApp.Store.loadStaticSeedBank === 'function') {
      ExamApp.Store.loadStaticSeedBank().then(res => {
        if (res && res.added > 0) {
          showToast(`Đã tự động cập nhật +${res.added} câu hỏi mới có sẵn từ trang web!`, 'success');
        }
      }).catch(() => {});
    }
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
