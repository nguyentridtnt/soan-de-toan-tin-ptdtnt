window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let adminTabFilter = 'pending'; // 'pending' | 'approved' | 'rejected' | 'all'
  let adminSearchKw = '';

  function formatTsVn(ts) {
    try {
      let d = null;
      if (ts && typeof ts.toDate === 'function') d = ts.toDate();
      else if (ts && typeof ts.seconds === 'number') d = new Date(ts.seconds * 1000);
      else if (typeof ts === 'string' || typeof ts === 'number') d = new Date(ts);
      if (!d || isNaN(d.getTime())) return '—';
      return d.toLocaleString('vi-VN', {
        hour12: false,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '—';
    }
  }

  function buildAdminUsersListHtml(cst, esc) {
    const all = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getAccessUsers === 'function'
      ? ExamApp.CloudBank.getAccessUsers()
      : []
    ).filter(u => u && String(u.email || '').toLowerCase() !== String(cst.adminEmail || '').toLowerCase());

    const kw = adminSearchKw.trim().toLowerCase();
    const filtered = all.filter(u => {
      if (adminTabFilter !== 'all' && u.status !== adminTabFilter) return false;
      if (!kw) return true;
      return String(u.displayName || '').toLowerCase().includes(kw) || String(u.email || '').toLowerCase().includes(kw);
    });

    const statusBadge = (st) => {
      if (st === 'approved') return '<span class="badge badge-biet">✓ Đã duyệt</span>';
      if (st === 'rejected') return '<span class="badge badge-vd">🚫 Đã từ chối</span>';
      return '<span class="badge badge-hieu">⏳ Chờ duyệt</span>';
    };

    if (filtered.length === 0) {
      return `<div style="padding:20px;text-align:center;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
        ${adminTabFilter === 'pending' ? 'Hiện không có tài khoản Gmail nào đang chờ duyệt.' : 'Không có tài khoản nào trong mục này.'}
      </div>`;
    }

    return `<div style="display:flex;flex-direction:column;gap:8px;max-height:420px;overflow-y:auto;padding-right:4px;">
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
          <div class="btn-group" style="gap:5px;">
            ${u.status !== 'approved' ? `<button type="button" class="btn btn-xs btn-success btn-acc-adm-approve" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}">✅ Duyệt</button>` : ''}
            ${u.status !== 'rejected' ? `<button type="button" class="btn btn-xs btn-warning btn-acc-adm-reject" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}">${u.status === 'approved' ? '🚫 Thu hồi' : '❌ Từ chối'}</button>` : ''}
            <button type="button" class="btn btn-xs btn-danger btn-acc-adm-delete" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}" title="Xóa tài khoản này khỏi hệ thống (khóa truy cập ngay)">🗑️ Xóa</button>
          </div>
        </div>`;
      }).join('')}
    </div>`;
  }

  function renderAdminUsersCardHtml(cst, esc) {
    if (!cst || !cst.isHttp || !cst.signedIn || !cst.user || !cst.user.isAdmin) return '';
    const all = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getAccessUsers === 'function'
      ? ExamApp.CloudBank.getAccessUsers()
      : []
    ).filter(u => u && String(u.email || '').toLowerCase() !== String(cst.adminEmail || '').toLowerCase());

    const cPending = all.filter(u => u.status === 'pending').length;
    const cApproved = all.filter(u => u.status === 'approved').length;
    const cRejected = all.filter(u => u.status === 'rejected').length;

    return `
      <div class="card" id="adminUsersCard" style="border-top:3px solid #2563eb;">
        <div class="card-header">
          <div>
            <h3>👑 Quản trị: Duyệt &amp; Xóa tài khoản người dùng (${all.length} tài khoản)</h3>
            <p class="card-subtitle">Tài khoản Quản trị viên: <code>Nguyentridtnt01@gmail.com</code> · Duyệt mở khóa ngay lập tức hoặc thu hồi / xóa tài khoản khỏi hệ thống.</p>
          </div>
          ${cPending > 0 ? `<span class="badge badge-vd" style="font-size:12.5px;">⏳ ${cPending} yêu cầu chờ duyệt</span>` : '<span class="badge badge-biet">✓ Không có yêu cầu tồn đọng</span>'}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <div class="btn-group" style="gap:6px;">
            <button type="button" class="btn btn-xs ${adminTabFilter === 'pending' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="pending">⏳ Chờ duyệt (${cPending})</button>
            <button type="button" class="btn btn-xs ${adminTabFilter === 'approved' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="approved">✅ Đã duyệt (${cApproved})</button>
            <button type="button" class="btn btn-xs ${adminTabFilter === 'rejected' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="rejected">🚫 Từ chối (${cRejected})</button>
            <button type="button" class="btn btn-xs ${adminTabFilter === 'all' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="all">Tất cả (${all.length})</button>
          </div>
          <input type="text" class="form-control" id="inpAccAdminSearch" placeholder="Tìm theo tên hoặc Gmail..." value="${esc(adminSearchKw)}" style="max-width:250px;padding:5px 10px;font-size:12.5px;">
        </div>

        <div id="accAdminUsersList">${buildAdminUsersListHtml(cst, esc)}</div>
      </div>
    `;
  }

  let cloudProfileFilter = 'all'; // 'all' | 'pending_review' | 'approved' | 'needs_revision' | 'draft'

  function renderCloudProfilesCardHtml(cst, activeProfile, esc) {
    if (!cst || !cst.isHttp || !cst.signedIn || !cst.approved) {
      return `
        <div class="card" id="cloudProfilesCard">
          <div class="card-header">
            <div>
              <h3>☁️ Đồng bộ Hồ sơ đề &amp; Quy trình duyệt Tổ chuyên môn</h3>
              <p class="card-subtitle">Lưu bộ đề lên Đám mây để mở lại trên mọi máy tính/điện thoại và gửi Tổ trưởng duyệt chốt in trực tuyến.</p>
            </div>
          </div>
          <div style="font-size:12.5px;color:#64748b;padding:10px 12px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;">
            Đăng nhập tài khoản Gmail đã được duyệt (trên bản web HTTPS) để bật đồng bộ hồ sơ đề và gửi Tổ trưởng duyệt trực tiếp.
          </div>
        </div>
      `;
    }

    const isAdm = Boolean(cst.user && cst.user.isAdmin);
    const list = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getCloudProfiles === 'function')
      ? ExamApp.CloudBank.getCloudProfiles()
      : [];
    const cPending = list.filter(p => p.reviewStatus === 'pending_review').length;
    const cApproved = list.filter(p => p.reviewStatus === 'approved').length;
    const cNeedsRev = list.filter(p => p.reviewStatus === 'needs_revision').length;

    const filtered = list.filter(p => {
      if (cloudProfileFilter === 'all') return true;
      return (p.reviewStatus || 'draft') === cloudProfileFilter;
    });

    const statusBadge = (st) => {
      if (st === 'approved') return '<span class="badge badge-biet">✅ Đã duyệt chốt in</span>';
      if (st === 'pending_review') return '<span class="badge badge-hieu">⏳ Chờ Tổ trưởng duyệt</span>';
      if (st === 'needs_revision') return '<span class="badge badge-vd">✏️ Cần chỉnh sửa</span>';
      return '<span class="badge badge-type">📝 Bản nháp Cloud</span>';
    };

    const curTitle = activeProfile && activeProfile.meta
      ? `${activeProfile.meta.examType} – ${ExamApp.Presets.getSubjectName(activeProfile.meta.subject)} ${activeProfile.meta.grade}`
      : 'Hồ sơ hiện tại';

    return `
      <div class="card" id="cloudProfilesCard" style="border-top:3px solid #0284c7;">
        <div class="card-header">
          <div>
            <h3>☁️ Hồ sơ đề trên Đám mây &amp; Duyệt Tổ chuyên môn (${list.length} hồ sơ)</h3>
            <p class="card-subtitle">${isAdm
              ? 'Tổ trưởng xem toàn bộ hồ sơ đề giáo viên gửi lên, mở kiểm tra Ma trận – Đặc tả – Đề, ghi nhận xét hoặc duyệt chốt in.'
              : 'Lưu hồ sơ đang soạn lên Đám mây để đồng bộ giữa máy ở trường &amp; ở nhà, hoặc gửi Tổ trưởng duyệt trực tuyến.'}</p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-primary btn-sm" id="btnCloudSaveProfile" title="Lưu hồ sơ '${esc(curTitle)}' lên Đám mây">☁️ Lưu hồ sơ đang mở lên Cloud</button>
            <button type="button" class="btn btn-success btn-sm" id="btnCloudSubmitProfile" title="Gửi hồ sơ '${esc(curTitle)}' lên Tổ trưởng duyệt">📤 Gửi Tổ trưởng duyệt</button>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div class="btn-group" style="gap:5px;">
            <button type="button" class="btn btn-xs ${cloudProfileFilter === 'all' ? 'btn-primary' : 'btn-outline'} btn-cp-tab" data-tab="all">Tất cả (${list.length})</button>
            <button type="button" class="btn btn-xs ${cloudProfileFilter === 'pending_review' ? 'btn-primary' : 'btn-outline'} btn-cp-tab" data-tab="pending_review">⏳ Chờ duyệt (${cPending})</button>
            <button type="button" class="btn btn-xs ${cloudProfileFilter === 'approved' ? 'btn-primary' : 'btn-outline'} btn-cp-tab" data-tab="approved">✅ Đã duyệt (${cApproved})</button>
            <button type="button" class="btn btn-xs ${cloudProfileFilter === 'needs_revision' ? 'btn-primary' : 'btn-outline'} btn-cp-tab" data-tab="needs_revision">✏️ Cần sửa (${cNeedsRev})</button>
          </div>
          <span style="font-size:12px;color:#475569;">Đang mở: <strong>${esc(curTitle)}</strong></span>
        </div>

        ${filtered.length === 0
          ? `<div style="padding:18px;text-align:center;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
              Chưa có hồ sơ đề nào trong mục này. Bấm <strong>☁️ Lưu hồ sơ đang mở lên Cloud</strong> hoặc <strong>📤 Gửi Tổ trưởng duyệt</strong> ở trên.
            </div>`
          : `<div style="display:flex;flex-direction:column;gap:8px;max-height:380px;overflow-y:auto;padding-right:4px;">
              ${filtered.map(cp => {
                const rowCls = cp.reviewStatus === 'approved'
                  ? 'is-approved'
                  : (cp.reviewStatus === 'needs_revision' ? 'is-rejected' : (cp.reviewStatus === 'pending_review' ? 'is-pending' : ''));
                const isMine = cst.user && cp.ownerId === cst.user.uid;
                return `<div class="admin-user-row ${rowCls}">
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <strong style="font-size:13.5px;">${esc(cp.title || 'Hồ sơ đề')}</strong>
                      ${statusBadge(cp.reviewStatus)}
                    </div>
                    <div style="font-size:12px;color:#475569;margin-top:2px;">
                      👤 ${esc(cp.authorName || 'Giáo viên')} · ${Number(cp.questionCount) || 0} câu (${ExamApp.Store.formatVnNum(Number(cp.totalPoints) || 0)} điểm) · Cập nhật: ${esc(formatTsVn(cp.updatedAt))}
                    </div>
                    ${cp.reviewNote ? `<div style="font-size:12px;color:#9a3412;background:#fff7ed;border:1px solid #fed7aa;padding:5px 8px;border-radius:6px;margin-top:5px;"><strong>💬 Nhận xét Tổ trưởng (${esc(cp.reviewedBy || 'Tổ trưởng')}):</strong> ${esc(cp.reviewNote)}</div>` : ''}
                  </div>
                  <div class="btn-group" style="gap:5px;">
                    <button type="button" class="btn btn-xs btn-soft btn-cp-load" data-cpid="${esc(cp.id)}">📂 Mở kiểm tra / soạn tiếp</button>
                    ${isAdm && cp.reviewStatus !== 'approved' ? `<button type="button" class="btn btn-xs btn-success btn-cp-approve" data-cpid="${esc(cp.id)}">✅ Duyệt chốt in</button>` : ''}
                    ${isAdm ? `<button type="button" class="btn btn-xs btn-warning btn-cp-revise" data-cpid="${esc(cp.id)}">✏️ Nhận xét / Yêu cầu sửa</button>` : ''}
                    ${(isAdm || isMine) ? `<button type="button" class="btn btn-xs btn-danger btn-cp-delete" data-cpid="${esc(cp.id)}" title="Xóa hồ sơ này trên Đám mây">🗑️</button>` : ''}
                  </div>
                </div>`;
              }).join('')}
            </div>`
        }
      </div>
    `;
  }

  function render(container) {
    if (!container) return;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const state = ExamApp.Store.getState();
    const bank = state.questionBank || [];
    const profiles = state.profiles || [];
    const localUnsynced = bank.filter(q => q && q._source !== 'cloud').length;
    const cst = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function')
      ? ExamApp.CloudBank.getStatus()
      : { isHttp: false, signedIn: false, user: null, cloudCount: 0, databaseId: 'soan-de-bank-db' };
    const aiSt = (ExamApp.GeminiAI && typeof ExamApp.GeminiAI.getSharedApiStatus === 'function')
      ? ExamApp.GeminiAI.getSharedApiStatus()
      : { apiKey: '', status: 'empty', ready: false, message: '' };

    const u = cst.user;
    const safePhoto = (u && u.photoURL && /^https?:\/\//i.test(u.photoURL)) ? u.photoURL : '';
    const initials = u ? String(u.displayName || u.email || 'G').trim().charAt(0).toUpperCase() : 'G';
    const badgeColor = aiSt.status === 'ok'
      ? '#15803d'
      : (aiSt.status === 'incomplete' ? '#b45309' : (aiSt.status === 'unknown' ? '#b91c1c' : '#64748b'));

    const lastSaved = (state.settings && state.settings.lastSavedAt)
      ? formatTsVn(state.settings.lastSavedAt)
      : 'Tự động lưu liên tục';

    container.innerHTML = `
      <div class="account-grid-2">
        <!-- Card 1: Tài khoản Gmail & Đám mây -->
        <div class="card" style="margin-bottom:0;">
          <div class="card-header">
            <div>
              <h3>🔐 Tài khoản Gmail &amp; Đám mây</h3>
              <p class="card-subtitle">Đăng nhập, đăng xuất và đồng bộ Ngân hàng câu hỏi Đám mây dùng chung.</p>
            </div>
            ${cst.signedIn && u
              ? `<span class="badge ${u.isAdmin ? 'badge-cloud' : 'badge-biet'}">${u.isAdmin ? '👑 Quản trị viên' : '✓ Đã duyệt'}</span>`
              : `<span class="badge badge-type">${cst.isHttp ? 'Chưa đăng nhập' : 'Chế độ Offline'}</span>`}
          </div>

          ${cst.signedIn && u ? `
            <div class="auth-gate-userbox" style="margin-bottom:12px;">
              ${safePhoto
                ? `<img class="auth-gate-avatar" src="${esc(safePhoto)}" alt="Avatar" referrerpolicy="no-referrer" />`
                : `<div class="auth-gate-avatar">${esc(initials)}</div>`}
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:14.5px;color:#0f172a;">${esc(u.displayName || 'Giáo viên')}</div>
                <div style="font-size:12.5px;color:#475569;word-break:break-all;">${esc(u.email || '')}</div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:12px;font-size:12.5px;">
              <div style="padding:8px 10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;">
                <div style="color:#0369a1;font-size:11.5px;">Câu hỏi trên Đám mây</div>
                <strong style="font-size:16px;color:#0c4a6e;">${cst.cloudCount || 0} câu</strong>
              </div>
              <div style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
                <div style="color:#475569;font-size:11.5px;">Cục bộ / Có sẵn chưa đẩy</div>
                <strong style="font-size:16px;color:#0f172a;">${localUnsynced} câu</strong>
              </div>
            </div>
            <div style="font-size:12px;color:#64748b;margin-bottom:12px;">
              Cơ sở dữ liệu: <code>${esc(cst.databaseId || 'soan-de-bank-db')}</code> · Mọi cập nhật câu hỏi tự động đồng bộ cho lần dùng sau.
            </div>
            <div class="btn-group">
              <button type="button" class="btn btn-primary btn-sm" id="btnAccSyncCloud" ${localUnsynced === 0 ? 'disabled' : ''}>☁️ Đồng bộ ${localUnsynced} câu lên Đám mây</button>
              <button type="button" class="btn btn-soft btn-sm" id="btnAccSwitchAccount">🔄 Đổi tài khoản Gmail</button>
              <button type="button" class="btn btn-danger btn-sm" id="btnAccSignOut">🚪 Đăng xuất</button>
            </div>
          ` : `
            <div style="padding:14px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;color:#475569;margin-bottom:12px;line-height:1.55;">
              ${cst.isHttp
                ? 'Bạn chưa đăng nhập tài khoản Gmail. Hãy bấm nút bên dưới để đăng nhập.'
                : 'Ứng dụng đang mở trực tiếp dưới dạng file ngoại tuyến (<code>file://</code>). Để đăng nhập Gmail và đồng bộ Ngân hàng Đám mây, hãy mở đường dẫn web HTTPS.'}
            </div>
            ${cst.isHttp ? '<button type="button" class="btn btn-primary btn-sm" id="btnAccSignIn">🔑 Đăng nhập bằng Gmail</button>' : ''}
          `}
        </div>

        <!-- Card 2: Cấu hình API Key AI -->
        <div class="card" style="margin-bottom:0;">
          <div class="card-header">
            <div>
              <h3>🔑 Cấu hình API Key AI dùng chung</h3>
              <p class="card-subtitle">Nhập 1 lần — dùng cho tất cả chức năng AI &amp; đọc OCR PDF trên toàn hệ thống.</p>
            </div>
            ${aiSt.ready
              ? `<span class="badge badge-biet">✓ ${esc(aiSt.shortProvider || aiSt.provider)} (${esc(aiSt.model)})</span>`
              : '<span class="badge badge-hieu">Chưa có API Key</span>'}
          </div>

          <div class="form-group" style="margin-bottom:10px;">
            <label for="accAiApiKey">API Key (Gemini / ChatGPT / Claude / Groq / OpenRouter)</label>
            <div style="display:flex;gap:6px;align-items:center;">
              <input type="password" class="form-control" id="accAiApiKey" value="${esc(aiSt.apiKey || '')}" placeholder="Dán API Key: AIza... / AQ.... (Gemini), sk-... (ChatGPT), sk-ant-... (Claude)" style="flex:1;">
              <button type="button" class="btn btn-outline btn-sm" id="btnAccToggleKeyVis" title="Hiện / Ẩn API Key">👁️</button>
              <button type="button" class="btn btn-outline btn-sm" id="btnAccClearKey" title="Xóa API Key">✕</button>
            </div>
            <div id="accAiDetectBadge" style="font-size:12px;margin-top:6px;min-height:18px;color:${badgeColor};font-weight:${aiSt.status === 'empty' ? '400' : '600'};">
              ${esc(aiSt.message || 'Dán 1 API Key duy nhất vào ô trên — tự động nhận diện nhà cung cấp & mô hình.')}
            </div>
          </div>

          <div class="btn-group" style="margin-bottom:10px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnAccSaveKey">💾 Lưu API Key</button>
            <button type="button" class="btn btn-soft btn-sm" id="btnAccTestKey">🧪 Kiểm tra kết nối AI</button>
          </div>

          <div id="accAiTestOutput" style="display:none;margin-bottom:10px;padding:9px 11px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;white-space:pre-wrap;"></div>

          <details style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:12px;">
            <summary style="cursor:pointer;font-weight:600;color:#0f294a;">📘 Hướng dẫn lấy API Key Google Gemini miễn phí</summary>
            <ul style="margin:6px 0 0 18px;padding:0;line-height:1.55;color:#334155;">
              <li>Truy cập <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> → bấm <em>Create API key</em> → sao chép khóa <code>AIza...</code>.</li>
              <li>Dán vào ô trên rồi bấm <strong>Lưu API Key</strong> — hệ thống tự lưu cục bộ trên trình duyệt (không gửi sang máy chủ khác) và dùng chung cho mọi Tab 1–6.</li>
            </ul>
          </details>
        </div>
      </div>

      ${renderCloudProfilesCardHtml(cst, ExamApp.Store.getActiveProfile(), esc)}

      ${renderAdminUsersCardHtml(cst, esc)}

      <!-- Card 4: Sao lưu, Khôi phục & Tùy chọn hiển thị -->
      <div class="card">
        <div class="card-header">
          <div>
            <h3>💾 Sao lưu, Khôi phục &amp; Hướng dẫn sử dụng</h3>
            <p class="card-subtitle">Hiện có <strong>${profiles.length}</strong> hồ sơ đề và <strong>${bank.length}</strong> câu hỏi trong ngân hàng · Lưu gần nhất: <strong>${esc(lastSaved)}</strong>.</p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-outline btn-sm" id="btnAccExportBackup">📦 Tải bản sao lưu (.json)</button>
            <label class="btn btn-soft btn-sm" style="margin:0;cursor:pointer;">
              📂 Khôi phục từ file (.json)
              <input type="file" id="inpAccImportBackup" accept=".json" style="display:none;">
            </label>
            <button type="button" class="btn btn-danger btn-sm" id="btnAccResetSample">↺ Dữ liệu mẫu ban đầu</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding-top:10px;border-top:1px dashed #e2e8f0;">
          <label class="guide-hint-toggle" for="chkAccHoverHints" style="margin-right:0;">
            <input type="checkbox" id="chkAccHoverHints" ${(!ExamApp.UI.Help || ExamApp.UI.Help.isHoverHintsEnabled()) ? 'checked' : ''}>
            <span>💡 Hiện gợi ý hướng dẫn cụ thể khi rê chuột đến từng mục</span>
          </label>
          <button type="button" class="btn btn-soft btn-sm" id="btnAccOpenGuide">📘 Mở Sổ tay Hướng dẫn sử dụng</button>
        </div>
      </div>
    `;

    // ===== Bind Account & Cloud events =====
    const btnSignIn = container.querySelector('#btnAccSignIn');
    if (btnSignIn) {
      btnSignIn.addEventListener('click', async () => {
        btnSignIn.disabled = true;
        try {
          await ExamApp.CloudBank.signIn();
        } catch (err) {
          ExamApp.App.showToast('Lỗi đăng nhập Gmail: ' + err.message, 'error');
          btnSignIn.disabled = false;
        }
      });
    }

    const btnSwitchAcc = container.querySelector('#btnAccSwitchAccount');
    if (btnSwitchAcc) {
      btnSwitchAcc.addEventListener('click', async () => {
        btnSwitchAcc.disabled = true;
        try {
          await ExamApp.CloudBank.signIn();
          ExamApp.App.showToast('Đã chuyển tài khoản Gmail thành công!', 'success');
        } catch (err) {
          ExamApp.App.showToast('Chưa đổi được tài khoản: ' + err.message, 'warn');
        } finally {
          btnSwitchAcc.disabled = false;
        }
      });
    }

    const btnSignOut = container.querySelector('#btnAccSignOut');
    if (btnSignOut) {
      btnSignOut.addEventListener('click', () => {
        if (typeof ExamApp.App.signOutWithGate === 'function') {
          ExamApp.App.signOutWithGate(false);
        }
      });
    }

    const btnSyncCloud = container.querySelector('#btnAccSyncCloud');
    if (btnSyncCloud) {
      btnSyncCloud.addEventListener('click', async () => {
        const oldTxt = btnSyncCloud.textContent;
        btnSyncCloud.disabled = true;
        btnSyncCloud.textContent = 'Đang đồng bộ lên Đám mây...';
        try {
          const res = await ExamApp.CloudBank.syncUnsyncedLocalQuestions();
          ExamApp.App.showToast(`Đã đồng bộ +${res.uploaded || 0} câu mới lên Đám mây (bỏ qua ${res.skipped || 0} câu trùng).`, 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast('Lỗi đồng bộ: ' + err.message, 'error');
          btnSyncCloud.disabled = false;
          btnSyncCloud.textContent = oldTxt;
        }
      });
    }

    // ===== Bind API Key events =====
    const keyInp = container.querySelector('#accAiApiKey');
    const keyBadge = container.querySelector('#accAiDetectBadge');
    const outBox = container.querySelector('#accAiTestOutput');
    const visBtn = container.querySelector('#btnAccToggleKeyVis');
    const clearBtn = container.querySelector('#btnAccClearKey');
    const saveBtn = container.querySelector('#btnAccSaveKey');
    const testBtn = container.querySelector('#btnAccTestKey');

    const updateKeyBadge = (info) => {
      if (!keyBadge || !info) return;
      keyBadge.textContent = info.message || '';
      keyBadge.style.color = info.status === 'ok'
        ? '#15803d'
        : (info.status === 'incomplete' ? '#b45309' : (info.status === 'unknown' ? '#b91c1c' : '#64748b'));
      keyBadge.style.fontWeight = info.status === 'empty' ? '400' : '600';
    };

    if (visBtn && keyInp) {
      visBtn.addEventListener('click', () => {
        const isPwd = keyInp.type === 'password';
        keyInp.type = isPwd ? 'text' : 'password';
        visBtn.textContent = isPwd ? '🙈' : '👁️';
      });
    }

    if (keyInp) {
      keyInp.addEventListener('input', () => {
        if (ExamApp.GeminiAI && typeof ExamApp.GeminiAI.inspectApiKey === 'function') {
          updateKeyBadge(ExamApp.GeminiAI.inspectApiKey(keyInp.value));
        }
      });
    }

    if (clearBtn && keyInp) {
      clearBtn.addEventListener('click', () => {
        keyInp.value = '';
        if (ExamApp.GeminiAI && ExamApp.GeminiAI.clearSharedApiKey) {
          ExamApp.GeminiAI.clearSharedApiKey();
        }
        ExamApp.App.refreshHeader();
        ExamApp.App.showToast('Đã xóa API Key AI.', 'info');
        render(container);
      });
    }

    if (saveBtn && keyInp) {
      saveBtn.addEventListener('click', () => {
        const info = ExamApp.GeminiAI.setSharedApiKey(keyInp.value);
        updateKeyBadge(info);
        ExamApp.App.refreshHeader();
        if (info.status === 'ok') {
          ExamApp.App.showToast(`Đã lưu API Key (${info.providerLabel} · ${info.model}) dùng chung toàn hệ thống!`, 'success');
          render(container);
        } else if (info.status === 'empty') {
          ExamApp.App.showToast('Đã xóa API Key dùng chung.', 'info');
          render(container);
        } else {
          ExamApp.App.showToast(info.message || 'API Key chưa đúng định dạng, vui lòng kiểm tra lại.', 'warn');
        }
      });
    }

    if (testBtn && keyInp) {
      testBtn.addEventListener('click', async () => {
        const info = ExamApp.GeminiAI.setSharedApiKey(keyInp.value);
        updateKeyBadge(info);
        if (info.status !== 'ok') {
          ExamApp.App.showToast(info.message || 'Vui lòng nhập API Key hợp lệ trước khi kiểm tra.', 'warn');
          return;
        }
        testBtn.disabled = true;
        testBtn.textContent = 'Đang kiểm tra...';
        outBox.style.display = 'block';
        outBox.textContent = `Đang gửi yêu cầu kiểm tra kết nối tới ${info.providerLabel}...`;
        try {
          const res = await ExamApp.GeminiAI.testConnection();
          outBox.textContent = '✓ Kết nối AI thành công!\n' + (typeof res === 'string' ? res : JSON.stringify(res, null, 2));
          ExamApp.App.refreshHeader();
          ExamApp.App.showToast('Kết nối AI thành công!', 'success');
        } catch (err) {
          outBox.textContent = '✗ Lỗi kết nối AI: ' + err.message;
          ExamApp.App.showToast(err.message, 'error');
        } finally {
          testBtn.disabled = false;
          testBtn.textContent = '🧪 Kiểm tra kết nối AI';
        }
      });
    }

    // ===== Bind Admin User Management events =====
    const bindAdminListButtons = (rootEl) => {
      if (!rootEl) return;
      rootEl.querySelectorAll('.btn-acc-adm-approve').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.getAttribute('data-uid');
          const mail = btn.getAttribute('data-email');
          btn.disabled = true;
          btn.textContent = 'Đang duyệt...';
          try {
            await ExamApp.CloudBank.approveUserAccess(uid, '');
            ExamApp.App.showToast(`Đã duyệt tài khoản ${mail} được sử dụng ứng dụng!`, 'success');
          } catch (err) {
            ExamApp.App.showToast('Lỗi duyệt tài khoản: ' + err.message, 'error');
            btn.disabled = false;
            btn.textContent = '✅ Duyệt';
          }
        });
      });

      rootEl.querySelectorAll('.btn-acc-adm-reject').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.getAttribute('data-uid');
          const mail = btn.getAttribute('data-email');
          const reason = prompt(`Nhập lý do từ chối / thu hồi quyền cho ${mail} (có thể để trống):`, '');
          if (reason === null) return;
          btn.disabled = true;
          try {
            await ExamApp.CloudBank.rejectUserAccess(uid, reason);
            ExamApp.App.showToast(`Đã từ chối / thu hồi quyền của ${mail}.`, 'info');
          } catch (err) {
            ExamApp.App.showToast('Lỗi cập nhật quyền: ' + err.message, 'error');
            btn.disabled = false;
          }
        });
      });

      rootEl.querySelectorAll('.btn-acc-adm-delete').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.getAttribute('data-uid');
          const mail = btn.getAttribute('data-email');
          if (!confirm(`Xóa tài khoản ${mail} khỏi danh sách người dùng?\nNgười dùng này sẽ lập tức bị khóa truy cập web và ngân hàng câu hỏi.`)) return;
          btn.disabled = true;
          btn.textContent = 'Đang xóa...';
          try {
            await ExamApp.CloudBank.deleteUserAccess(uid);
            ExamApp.App.showToast(`Đã xóa tài khoản ${mail} khỏi hệ thống.`, 'success');
          } catch (err) {
            ExamApp.App.showToast('Lỗi xóa tài khoản: ' + err.message, 'error');
            btn.disabled = false;
            btn.textContent = '🗑️ Xóa';
          }
        });
      });
    };

    const refreshAdminUsersListOnly = () => {
      const listHost = container.querySelector('#accAdminUsersList');
      if (!listHost) return;
      const curCst = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function')
        ? ExamApp.CloudBank.getStatus()
        : cst;
      listHost.innerHTML = buildAdminUsersListHtml(curCst, esc);
      bindAdminListButtons(listHost);
    };

    container.querySelectorAll('.btn-acc-adm-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        adminTabFilter = btn.getAttribute('data-tab') || 'pending';
        container.querySelectorAll('.btn-acc-adm-tab').forEach(b => {
          const active = (b.getAttribute('data-tab') || '') === adminTabFilter;
          b.classList.toggle('btn-primary', active);
          b.classList.toggle('btn-outline', !active);
        });
        refreshAdminUsersListOnly();
      });
    });

    const admSearch = container.querySelector('#inpAccAdminSearch');
    if (admSearch) {
      admSearch.addEventListener('input', () => {
        adminSearchKw = admSearch.value;
        refreshAdminUsersListOnly();
      });
    }

    bindAdminListButtons(container.querySelector('#accAdminUsersList'));

    // ===== Bind Cloud Exam Profiles & Department Review events =====
    const btnCloudSaveProf = container.querySelector('#btnCloudSaveProfile');
    if (btnCloudSaveProf) {
      btnCloudSaveProf.addEventListener('click', async () => {
        const curProf = ExamApp.Store.getActiveProfile();
        if (!curProf) return;
        btnCloudSaveProf.disabled = true;
        btnCloudSaveProf.textContent = 'Đang lưu lên Cloud...';
        try {
          await ExamApp.CloudBank.saveProfileToCloud(curProf, { reviewStatus: 'draft' });
          ExamApp.App.showToast('Đã đồng bộ hồ sơ đề đang mở lên Đám mây thành công!', 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast('Lỗi lưu hồ sơ lên Đám mây: ' + err.message, 'error');
          btnCloudSaveProf.disabled = false;
          btnCloudSaveProf.textContent = '☁️ Lưu hồ sơ đang mở lên Cloud';
        }
      });
    }

    const btnCloudSubmitProf = container.querySelector('#btnCloudSubmitProfile');
    if (btnCloudSubmitProf) {
      btnCloudSubmitProf.addEventListener('click', async () => {
        const curProf = ExamApp.Store.getActiveProfile();
        if (!curProf) return;
        btnCloudSubmitProf.disabled = true;
        btnCloudSubmitProf.textContent = 'Đang gửi duyệt...';
        try {
          await ExamApp.CloudBank.submitProfileForReview(curProf);
          ExamApp.App.showToast('Đã gửi hồ sơ đề lên Tổ trưởng phê duyệt!', 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast('Lỗi gửi duyệt hồ sơ: ' + err.message, 'error');
          btnCloudSubmitProf.disabled = false;
          btnCloudSubmitProf.textContent = '📤 Gửi Tổ trưởng duyệt';
        }
      });
    }

    container.querySelectorAll('.btn-cp-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        cloudProfileFilter = btn.getAttribute('data-tab') || 'all';
        render(container);
      });
    });

    container.querySelectorAll('.btn-cp-load').forEach(btn => {
      btn.addEventListener('click', () => {
        const cpid = btn.getAttribute('data-cpid');
        const doc = (ExamApp.CloudBank.getCloudProfiles ? ExamApp.CloudBank.getCloudProfiles() : []).find(x => x.id === cpid);
        if (!doc) return;
        try {
          ExamApp.Store.upsertCloudProfileLocally(doc);
          ExamApp.App.refreshProfileSelect();
          ExamApp.App.showToast(`Đã mở hồ sơ "${doc.title}" vào không gian làm việc!`, 'success');
          ExamApp.App.switchTab('exam');
        } catch (err) {
          ExamApp.App.showToast('Không mở được hồ sơ Cloud: ' + err.message, 'error');
        }
      });
    });

    container.querySelectorAll('.btn-cp-approve').forEach(btn => {
      btn.addEventListener('click', async () => {
        const cpid = btn.getAttribute('data-cpid');
        const note = prompt('Ghi chú duyệt đề (có thể để trống, ví dụ: "Đề chuẩn CV 7991, duyệt chốt in"):', 'Đề đạt chuẩn, duyệt chốt in.');
        if (note === null) return;
        btn.disabled = true;
        try {
          await ExamApp.CloudBank.reviewCloudProfile(cpid, 'approved', note);
          ExamApp.App.showToast('Đã duyệt chốt in hồ sơ đề thành công!', 'success');
        } catch (err) {
          ExamApp.App.showToast('Lỗi duyệt đề: ' + err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    container.querySelectorAll('.btn-cp-revise').forEach(btn => {
      btn.addEventListener('click', async () => {
        const cpid = btn.getAttribute('data-cpid');
        const note = prompt('Nhập nhận xét / yêu cầu chỉnh sửa gửi lại cho giáo viên:', '');
        if (note === null) return;
        btn.disabled = true;
        try {
          await ExamApp.CloudBank.reviewCloudProfile(cpid, 'needs_revision', note);
          ExamApp.App.showToast('Đã gửi nhận xét yêu cầu chỉnh sửa cho giáo viên.', 'info');
        } catch (err) {
          ExamApp.App.showToast('Lỗi gửi nhận xét: ' + err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    container.querySelectorAll('.btn-cp-delete').forEach(btn => {
      btn.addEventListener('click', async () => {
        const cpid = btn.getAttribute('data-cpid');
        if (!confirm('Xóa hồ sơ đề này khỏi Đám mây? (Bản lưu cục bộ trên máy cá nhân vẫn giữ nguyên.)')) return;
        btn.disabled = true;
        try {
          await ExamApp.CloudBank.deleteCloudProfile(cpid);
          ExamApp.App.showToast('Đã xóa hồ sơ khỏi Đám mây.', 'success');
        } catch (err) {
          ExamApp.App.showToast('Lỗi xóa hồ sơ: ' + err.message, 'error');
          btn.disabled = false;
        }
      });
    });

    // ===== Bind Backup / Restore events =====
    const btnExportBk = container.querySelector('#btnAccExportBackup');
    if (btnExportBk) {
      btnExportBk.addEventListener('click', () => {
        try {
          const raw = ExamApp.Store.exportAllBackup();
          const jsonText = typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2);
          const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `SaoLuu_SoanDe_PTDTNT_${new Date().toISOString().slice(0, 10)}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          ExamApp.App.showToast('Đã tải xuống file sao lưu dữ liệu toàn hệ thống!', 'success');
        } catch (err) {
          ExamApp.App.showToast('Lỗi tạo file sao lưu: ' + err.message, 'error');
        }
      });
    }

    const inpImportBk = container.querySelector('#inpAccImportBackup');
    if (inpImportBk) {
      inpImportBk.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            if (!confirm('Khôi phục dữ liệu từ file sao lưu sẽ thay thế danh sách hồ sơ & ngân hàng hiện tại (giữ lại API Key). Thầy tiếp tục?')) return;
            ExamApp.Store.importAllBackup(parsed);
            ExamApp.App.renderAll();
            ExamApp.App.showToast('Đã khôi phục dữ liệu sao lưu thành công!', 'success');
          } catch (err) {
            ExamApp.App.showToast('File sao lưu không hợp lệ: ' + err.message, 'error');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });
    }

    const btnResetSample = container.querySelector('#btnAccResetSample');
    if (btnResetSample) {
      btnResetSample.addEventListener('click', () => {
        if (confirm('Khôi phục dữ liệu mẫu ban đầu sẽ ghi đè dữ liệu hiện tại trên trình duyệt (không xóa ngân hàng Đám mây). Thầy chắc chắn muốn thực hiện?')) {
          ExamApp.Store.resetToSampleData(true);
          ExamApp.App.showToast('Đã khôi phục dữ liệu mẫu ban đầu.', 'success');
          ExamApp.App.renderAll();
        }
      });
    }

    const chkAccHints = container.querySelector('#chkAccHoverHints');
    if (chkAccHints) {
      chkAccHints.addEventListener('change', () => {
        if (ExamApp.UI.Help && typeof ExamApp.UI.Help.setHoverHintsEnabled === 'function') {
          ExamApp.UI.Help.setHoverHintsEnabled(chkAccHints.checked);
        }
        ExamApp.App.showToast(
          chkAccHints.checked
            ? 'Đã bật gợi ý hướng dẫn khi rê chuột qua từng mục.'
            : 'Đã tắt gợi ý khi rê chuột (có thể bật lại bất cứ lúc nào).',
          'info'
        );
      });
    }

    const btnAccGuide = container.querySelector('#btnAccOpenGuide');
    if (btnAccGuide) {
      btnAccGuide.addEventListener('click', () => {
        if (ExamApp.UI.Help && typeof ExamApp.UI.Help.openUserGuideModal === 'function') {
          ExamApp.UI.Help.openUserGuideModal();
        }
      });
    }
  }

  ExamApp.UI.Account = {
    render
  };
})();
