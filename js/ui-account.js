window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let adminTabFilter = 'all'; // 'all' | 'approved' | 'rejected' | 'incomplete'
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

  function buildPermissionsPickerForUserHtml(u, esc) {
    const allowed = Array.isArray(u.allowedSubjects) ? u.allowedSubjects : [];
    const req = Array.isArray(u.requestedSubjects) ? u.requestedSubjects : [];
    const preSelected = allowed.length > 0 ? allowed : req;
    const isAll = preSelected.includes('*');
    const selectedSet = new Set(preSelected);
    const levels = Array.isArray(u.allowedLevels) && u.allowedLevels.length > 0 ? u.allowedLevels : ['THPT'];
    const lvlSet = new Set(levels);
    const subjects = (ExamApp.Presets && ExamApp.Presets.SUBJECTS) ? ExamApp.Presets.SUBJECTS : [];

    return `
      <div class="admin-subj-picker" data-uid="${esc(u.uid)}">
        <div class="admin-subj-picker-head" style="margin-bottom:6px;">
          <span>🏫 <strong>Khối dạy (THCS / THPT):</strong></span>
          <div style="display:inline-flex;gap:6px;flex-wrap:wrap;margin-left:6px;">
            <label class="admin-subj-pill ${lvlSet.has('THCS') ? 'is-checked' : ''}" style="border-color:#0284c7;">
              <input type="checkbox" class="chk-adm-level" data-uid="${esc(u.uid)}" value="THCS" ${lvlSet.has('THCS') ? 'checked' : ''}>
              <span>🏫 THCS (Lớp 6–9)</span>
            </label>
            <label class="admin-subj-pill ${lvlSet.has('THPT') ? 'is-checked' : ''}" style="border-color:#0284c7;">
              <input type="checkbox" class="chk-adm-level" data-uid="${esc(u.uid)}" value="THPT" ${lvlSet.has('THPT') ? 'checked' : ''}>
              <span>🎓 THPT (Lớp 10–12)</span>
            </label>
          </div>
        </div>
        <div class="admin-subj-picker-head">
          <span>📚 <strong>Môn giảng dạy được phép soạn đề:</strong></span>
          ${req.length > 0 ? `<span class="admin-subj-req-tag">GV tự chọn: <strong>${esc(ExamApp.CloudBank.getAllowedSubjectsLabel(req))}</strong></span>` : ''}
        </div>
        <div class="admin-subj-pills">
          <label class="admin-subj-pill is-all ${isAll ? 'is-checked' : ''}">
            <input type="checkbox" class="chk-adm-subj" data-uid="${esc(u.uid)}" value="*" ${isAll ? 'checked' : ''}>
            <span>🌐 Tất cả 14 môn</span>
          </label>
          ${subjects.map(s => {
            const checked = !isAll && selectedSet.has(s.id);
            return `<label class="admin-subj-pill ${checked ? 'is-checked' : ''}">
              <input type="checkbox" class="chk-adm-subj" data-uid="${esc(u.uid)}" value="${esc(s.id)}" ${checked ? 'checked' : ''}>
              <span>${esc(s.shortName || s.name)}</span>
            </label>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function buildAdminUsersListHtml(cst, esc) {
    const all = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getAccessUsers === 'function'
      ? ExamApp.CloudBank.getAccessUsers()
      : []
    ).filter(u => u && String(u.email || '').toLowerCase() !== String(cst.adminEmail || '').toLowerCase());

    const isIncomplete = (u) => u.status === 'pending' || (u.status === 'approved' && (!Array.isArray(u.allowedSubjects) || u.allowedSubjects.length === 0 || !Array.isArray(u.allowedLevels) || u.allowedLevels.length === 0));

    const kw = adminSearchKw.trim().toLowerCase();
    const filtered = all.filter(u => {
      if (adminTabFilter === 'incomplete' && !isIncomplete(u)) return false;
      else if (adminTabFilter === 'approved' && (u.status !== 'approved' || isIncomplete(u))) return false;
      else if (adminTabFilter === 'rejected' && u.status !== 'rejected') return false;
      if (!kw) return true;
      const reqStr = Array.isArray(u.requestedSubjects) ? ExamApp.CloudBank.getAllowedSubjectsLabel(u.requestedSubjects).toLowerCase() : '';
      const allStr = Array.isArray(u.allowedSubjects) ? ExamApp.CloudBank.getAllowedSubjectsLabel(u.allowedSubjects).toLowerCase() : '';
      const lvlStr = Array.isArray(u.allowedLevels) ? ExamApp.CloudBank.getAllowedLevelsLabel(u.allowedLevels).toLowerCase() : '';
      return String(u.displayName || '').toLowerCase().includes(kw)
        || String(u.email || '').toLowerCase().includes(kw)
        || reqStr.includes(kw)
        || allStr.includes(kw)
        || lvlStr.includes(kw);
    });

    const statusBadge = (u) => {
      if (u.status === 'rejected') return '<span class="badge badge-vd">🚫 Đang khóa</span>';
      if (isIncomplete(u)) return '<span class="badge badge-hieu">⏳ Chưa đủ môn/khối</span>';
      return '<span class="badge badge-biet">✓ Đang hoạt động</span>';
    };

    if (filtered.length === 0) {
      return `<div style="padding:20px;text-align:center;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
        ${adminTabFilter === 'all' ? 'Chưa có giáo viên nào đăng nhập Gmail vào hệ thống.' : 'Không có tài khoản nào trong mục này.'}
      </div>`;
    }

    return `<div style="display:flex;flex-direction:column;gap:10px;max-height:540px;overflow-y:auto;padding-right:4px;">
      ${filtered.map(u => {
        const hasSubjects = Array.isArray(u.allowedSubjects) && u.allowedSubjects.length > 0;
        const hasLevels = Array.isArray(u.allowedLevels) && u.allowedLevels.length > 0;
        const isFullyActive = u.status === 'approved' && hasSubjects && hasLevels;
        const rowCls = isFullyActive ? 'is-approved' : (u.status === 'rejected' ? 'is-rejected' : 'is-pending');
        const currentSubjLabel = hasSubjects ? ExamApp.CloudBank.getAllowedSubjectsLabel(u.allowedSubjects) : '';
        const currentLvlLabel = hasLevels ? ExamApp.CloudBank.getAllowedLevelsLabel(u.allowedLevels) : '';
        return `<div class="admin-user-row ${rowCls}" style="flex-direction:column;align-items:stretch;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="font-size:13.5px;">${esc(u.displayName || 'Giáo viên')}</strong>
                ${statusBadge(u)}
                ${currentLvlLabel ? `<span class="badge badge-type">🏫 ${esc(currentLvlLabel)}</span>` : ''}
                ${currentSubjLabel ? `<span class="badge badge-cloud">📚 ${esc(currentSubjLabel)}</span>` : ''}
              </div>
              <div style="font-size:12.5px;color:#334155;margin-top:2px;"><code>${esc(u.email || '')}</code></div>
              <div style="font-size:11.5px;color:#64748b;margin-top:2px;">
                Tham gia: ${esc(formatTsVn(u.createdAt))}
                ${u.reviewedAt ? ` · Admin chỉnh sửa: ${esc(formatTsVn(u.reviewedAt))}` : ''}
                ${u.note ? ` · Ghi chú GV: <em>"${esc(u.note)}"</em>` : ''}
                ${u.reviewNote ? ` · Ghi chú Admin: ${esc(u.reviewNote)}` : ''}
              </div>
            </div>
            <div class="btn-group" style="gap:5px;">
              ${!isFullyActive
                ? `<button type="button" class="btn btn-xs btn-success btn-acc-adm-approve" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}">${u.status === 'rejected' ? '🔓 Mở khóa & Lưu' : '✅ Kích hoạt & Lưu'}</button>`
                : `<button type="button" class="btn btn-xs btn-primary btn-acc-adm-save-subj" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}">💾 Lưu môn &amp; khối</button>`}
              ${u.status !== 'rejected' ? `<button type="button" class="btn btn-xs btn-warning btn-acc-adm-reject" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}">🚫 Khóa tài khoản</button>` : ''}
              <button type="button" class="btn btn-xs btn-danger btn-acc-adm-delete" data-uid="${esc(u.uid)}" data-email="${esc(u.email || '')}" title="Xóa tài khoản này khỏi hệ thống">🗑️ Xóa</button>
            </div>
          </div>
          ${buildPermissionsPickerForUserHtml(u, esc)}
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

    const isIncomplete = (u) => u.status === 'pending' || (u.status === 'approved' && (!Array.isArray(u.allowedSubjects) || u.allowedSubjects.length === 0 || !Array.isArray(u.allowedLevels) || u.allowedLevels.length === 0));
    const cIncomplete = all.filter(isIncomplete).length;
    const cActive = all.filter(u => u.status === 'approved' && !isIncomplete(u)).length;
    const cRejected = all.filter(u => u.status === 'rejected').length;

    return `
      <div class="card" id="adminUsersCard" style="border-top:3px solid #2563eb;">
        <div class="card-header">
          <div>
            <h3>👑 Quản trị người dùng: Xem, Đổi khối dạy / Môn dạy &amp; Xóa tài khoản (${all.length} GV)</h3>
            <p class="card-subtitle">Quản trị viên: <code>Nguyentridtnt01@gmail.com</code> · Giáo viên đăng nhập Gmail &amp; tự chọn khối THCS/THPT, môn dạy để sử dụng ngay; Admin xem đầy đủ danh sách và có quyền <strong>đổi khối dạy</strong>, <strong>đổi môn dạy</strong>, <strong>khóa</strong> hoặc <strong>xóa tài khoản</strong> bất cứ lúc nào.</p>
          </div>
          <span class="badge badge-biet" style="font-size:12.5px;">👥 ${cActive} đang hoạt động${cRejected > 0 ? ` · ${cRejected} đã khóa` : ''}</span>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <div class="btn-group" style="gap:6px;">
            <button type="button" class="btn btn-xs ${adminTabFilter === 'all' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="all">Tất cả (${all.length})</button>
            <button type="button" class="btn btn-xs ${adminTabFilter === 'approved' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="approved">✅ Đang hoạt động (${cActive})</button>
            <button type="button" class="btn btn-xs ${adminTabFilter === 'rejected' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="rejected">🚫 Đã khóa (${cRejected})</button>
            ${cIncomplete > 0 ? `<button type="button" class="btn btn-xs ${adminTabFilter === 'incomplete' ? 'btn-primary' : 'btn-outline'} btn-acc-adm-tab" data-tab="incomplete">⏳ Chưa đủ môn/khối (${cIncomplete})</button>` : ''}
          </div>
          <input type="text" class="form-control" id="inpAccAdminSearch" placeholder="Tìm theo tên, Gmail, môn hoặc THCS/THPT..." value="${esc(adminSearchKw)}" style="max-width:290px;padding:5px 10px;font-size:12.5px;">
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
    const localUnsynced = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getUnsyncedLocalQuestions === 'function')
      ? ExamApp.CloudBank.getUnsyncedLocalQuestions().length
      : bank.filter(q => q && q._source !== 'cloud').length;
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
        <!-- Card 1: Tài khoản Gmail & Ngân hàng câu hỏi dùng chung -->
        <div class="card" style="margin-bottom:0;">
          <div class="card-header">
            <div>
              <h3>🔐 Tài khoản Gmail &amp; Ngân hàng dùng chung</h3>
              <p class="card-subtitle">Đăng nhập, đăng xuất và đồng bộ câu hỏi lên Ngân hàng câu hỏi dùng chung theo môn.</p>
            </div>
            ${cst.signedIn && u
              ? `<span class="badge ${u.isAdmin ? 'badge-cloud' : 'badge-biet'}">${u.isAdmin ? '👑 Quản trị viên' : '✓ Đang hoạt động'}</span>`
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
                <div style="margin-top:4px;font-size:12px;color:#0369a1;display:flex;gap:10px;flex-wrap:wrap;">
                  <span>🏫 Khối: <strong>${esc(cst.allowedLevelsLabel || (u.isAdmin ? 'THCS & THPT (Lớp 6–12)' : 'Đang kiểm tra...'))}</strong></span>
                  <span>📚 Môn: <strong>${esc(cst.allowedSubjectsLabel || (u.isAdmin ? 'Tất cả 14 môn (Quản trị viên)' : 'Đang kiểm tra...'))}</strong></span>
                </div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:12px;font-size:12.5px;">
              <div style="padding:8px 10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;">
                <div style="color:#0369a1;font-size:11.5px;">Ngân hàng câu hỏi dùng chung</div>
                <strong style="font-size:16px;color:#0c4a6e;">${cst.cloudCount || 0} câu</strong>
              </div>
              <div style="padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
                <div style="color:#475569;font-size:11.5px;">Chưa đồng bộ lên kho chung</div>
                <strong style="font-size:16px;color:#0f172a;">${localUnsynced} câu</strong>
              </div>
            </div>
            <div style="font-size:12px;color:#64748b;margin-bottom:12px;">
              Cơ sở dữ liệu: <code>${esc(cst.databaseId || 'soan-de-bank-db')}</code> · Trước khi đồng bộ sẽ tự động kiểm tra trùng nội dung và phân loại đúng Bài học, Mức độ.
            </div>
            <div class="btn-group">
              <button type="button" class="btn btn-primary btn-sm" id="btnAccSyncCloud" ${localUnsynced === 0 ? 'disabled' : ''}>🛡️ Kiểm tra &amp; Đồng bộ ${localUnsynced} câu lên Ngân hàng dùng chung</button>
              <button type="button" class="btn btn-success btn-sm" id="btnAccOpenDriveBank">📁 Kho Google Drive dùng chung</button>
              <button type="button" class="btn btn-soft btn-sm" id="btnAccSwitchAccount">🔄 Đổi tài khoản Gmail</button>
              <button type="button" class="btn btn-danger btn-sm" id="btnAccSignOut">🚪 Đăng xuất</button>
            </div>
            ${(() => {
              const dst = (ExamApp.DriveBank && ExamApp.DriveBank.getStatus) ? ExamApp.DriveBank.getStatus() : null;
              if (!dst) return '';
              return `<div style="margin-top:10px;padding:9px 11px;background:${dst.authorized ? '#f0fdf4' : '#f8fafc'};border:1px solid ${dst.authorized ? '#bbf7d0' : '#e2e8f0'};border-radius:8px;font-size:12px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <div>
                    <strong style="color:${dst.authorized ? '#15803d' : '#0f294a'};">
                      ${dst.authorized ? '✅ Tự động cập nhật Google Drive: Đang bật' : '📁 Tự động cập nhật trực tiếp lên Google Drive'}
                    </strong>
                    <div style="color:#475569;margin-top:2px;">
                      ${dst.authorized
                        ? (dst.lastSyncInfo
                            ? `Tệp gần nhất: <a href="${esc(dst.lastSyncInfo.webViewLink)}" target="_blank" rel="noopener">${esc(dst.lastSyncInfo.fileName)}</a> (${dst.lastSyncInfo.totalInFile} câu)`
                            : 'Mọi câu hỏi mới / đã duyệt sẽ tự động gộp lên thư mục Dong_Gop_Tu_Giao_Vien.')
                        : (dst.hasClientId
                            ? 'Bấm nút bên cạnh để cấp quyền 1 lần trong phiên này.'
                            : 'Bấm "📁 Kho Google Drive dùng chung" để dán OAuth Client ID 1 lần và bật tự động cập nhật.')}
                    </div>
                  </div>
                  ${dst.authorized
                    ? '<button type="button" class="btn btn-xs btn-outline" id="btnAccDisconnectDrive">Ngắt Drive</button>'
                    : (dst.hasClientId ? ExamApp.DriveBank.renderGsiDriveButtonHtml('btnAccConnectDrive', 'Kết nối Google Drive') : '')}
                </div>
              </div>`;
            })()}
          ` : `
            <div style="padding:14px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;color:#475569;margin-bottom:12px;line-height:1.55;">
              ${cst.isHttp
                ? 'Bạn chưa đăng nhập tài khoản Gmail. Hãy bấm nút bên dưới để đăng nhập.'
                : 'Ứng dụng đang mở trực tiếp dưới dạng file ngoại tuyến (<code>file://</code>). Để đăng nhập Gmail và đồng bộ Ngân hàng câu hỏi dùng chung, hãy mở đường dẫn web HTTPS.'}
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

      <!-- Card 3b: Tải & Cài đặt Ứng dụng về điện thoại (PWA Android & iPhone) -->
      ${(() => {
        const pwa = ExamApp.PwaInstall && typeof ExamApp.PwaInstall.getStatus === 'function'
          ? ExamApp.PwaInstall.getStatus()
          : { isStandalone: false, isInstalled: false, isIOS: false, isAndroid: false, inAppBrowser: '', canNativePrompt: false, platformLabel: 'Trình duyệt web' };
        const installedOk = pwa.isStandalone || pwa.isInstalled;
        const badgeHtml = installedOk
          ? '<span class="badge badge-ok">✅ Đã cài dạng Ứng dụng</span>'
          : (pwa.canNativePrompt
            ? '<span class="badge badge-info">⚡ Sẵn sàng cài 1 chạm</span>'
            : '<span class="badge badge-warn">📲 Hỗ trợ Android &amp; iPhone</span>');
        return `
          <div class="card" id="accPwaInstallCard" style="border-left:4px solid #0f766e;">
            <div class="card-header">
              <div style="display:flex;align-items:center;gap:12px;">
                <img src="icons/icon-192.png" alt="Soạn Đề PTDTNT" width="46" height="46" style="border-radius:12px;box-shadow:0 3px 10px rgba(15,41,74,0.2);flex-shrink:0;">
                <div>
                  <h3 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">📲 Tải &amp; Cài đặt App về điện thoại ${badgeHtml}</h3>
                  <p class="card-subtitle">Thiết bị hiện tại: <strong>${esc(pwa.platformLabel)}</strong> · Mở toàn màn hình không thanh địa chỉ, chạy nhanh và tự cập nhật bản mới.</p>
                </div>
              </div>
              <div class="btn-group">
                ${installedOk
                  ? `<button type="button" class="btn btn-soft btn-sm" id="btnAccShareApp">🔗 Chia sẻ link tải App</button>`
                  : `<button type="button" class="btn btn-primary btn-sm" id="btnAccInstallApp" style="background:#0f766e;border-color:#0f766e;">${pwa.canNativePrompt ? '📲 Cài đặt App ngay (1 chạm)' : '📲 Tải về điện thoại'}</button>
                     <button type="button" class="btn btn-outline btn-sm" id="btnAccGuideIos">🍎 Hướng dẫn iPhone</button>
                     <button type="button" class="btn btn-soft btn-sm" id="btnAccShareApp">🔗 Chia sẻ link App</button>`}
              </div>
            </div>
            <div style="font-size:12.5px;color:#475569;line-height:1.55;">
              ${pwa.inAppBrowser
                ? `⚠️ Bạn đang mở trong <strong>${esc(pwa.inAppBrowser)}</strong>. Hãy bấm <strong>📲 Tải về điện thoại</strong> để sao chép link và mở bằng <strong>${pwa.isIOS ? 'Safari' : 'Chrome'}</strong>.`
                : '💡 <strong>Android (Chrome):</strong> Bấm <em>Cài đặt App</em> để tạo biểu tượng trên màn hình chính. <strong>iPhone / iPad (Safari):</strong> Chạm <em>Chia sẻ (□↑) → Thêm vào MH chính (+)</em>.'}
            </div>
          </div>
        `;
      })()}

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

      ${(() => {
        const allSubjs = (ExamApp.Presets && ExamApp.Presets.SUBJECTS) || [];
        const visibleSubjs = (cst && cst.user && cst.user.isAdmin) || !ExamApp.CloudBank || typeof ExamApp.CloudBank.isSubjectAllowed !== 'function'
          ? allSubjs
          : allSubjs.filter(s => ExamApp.CloudBank.isSubjectAllowed(s.id));
        const diag = (ExamApp.Store && typeof ExamApp.Store.getStorageDiagnostics === 'function')
          ? ExamApp.Store.getStorageDiagnostics()
          : { approxKb: 0, idbSupported: false, idbReady: false };
        let totalSlots = 0, coveredSlots = 0, totalPassages = 0;
        const rowsHtml = visibleSubjs.map(s => {
          const qs = bank.filter(q => q && q.subject === s.id);
          const grSet = new Set(qs.map(q => Number(q.grade)));
          const gTotal = (s.grades || []).length;
          const gCov = (s.grades || []).filter(g => grSet.has(g)).length;
          totalSlots += gTotal;
          coveredSlots += gCov;
          const cMcq = qs.filter(q => q.type === 'mcq').length;
          const cTf = qs.filter(q => q.type === 'tf').length;
          const cShort = qs.filter(q => q.type === 'short').length;
          const cEssay = qs.filter(q => q.type === 'essay').length;
          const pgSet = new Set(qs.map(q => String(q.passageGroup || '').trim()).filter(Boolean));
          totalPassages += pgSet.size;
          const noSol = qs.filter(q => !String(q.solution || '').trim()).length;
          const noRub = qs.filter(q => q.type === 'essay' && (!Array.isArray(q.rubric) || q.rubric.length === 0)).length;
          const warnCnt = noSol + noRub;
          const covColor = gCov === gTotal ? '#15803d' : (gCov > 0 ? '#b45309' : '#b91c1c');
          const statusBadge = warnCnt === 0 && gCov === gTotal
            ? '<span class="badge badge-ok">Đạt chuẩn</span>'
            : (warnCnt > 0
              ? `<span class="badge badge-warn">${warnCnt} cần bổ sung</span>`
              : `<span class="badge badge-info">Thiếu ${gTotal - gCov} khối</span>`);
          return `<tr>
            <td><strong>${esc(s.name)}</strong><div style="font-size:11px;color:#64748b;">${esc(s.defaultGroup || '')}</div></td>
            <td style="text-align:center;font-weight:700;color:#0f294a;">${qs.length}</td>
            <td style="text-align:center;font-size:12px;">${cMcq} / ${cTf} / ${cShort} / ${cEssay}${pgSet.size ? `<div style="font-size:11px;color:#0369a1;">📖 ${pgSet.size} chùm ngữ liệu</div>` : ''}</td>
            <td style="text-align:center;font-weight:700;color:${covColor};">${gCov}/${gTotal} lớp</td>
            <td style="text-align:center;">${statusBadge}</td>
            <td style="text-align:right;"><button type="button" class="btn btn-soft btn-xs btn-acc-jump-bank" data-subj="${esc(s.id)}">Mở kho →</button></td>
          </tr>`;
        }).join('');
        return `
          <div class="card" id="accBankQualityCard">
            <div class="card-header">
              <div>
                <h3>📊 Bảng theo dõi chất lượng Ngân hàng câu hỏi (${visibleSubjs.length} môn học)</h3>
                <p class="card-subtitle">Tổng quan độ phủ khối lớp, cơ cấu dạng câu và tình trạng lưu trữ cục bộ.</p>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;font-size:12px;">
                <span class="badge badge-ok">📚 ${bank.length} câu · Phủ ${coveredSlots}/${totalSlots} môn–lớp</span>
                ${totalPassages > 0 ? `<span class="badge badge-info">📖 ${totalPassages} chùm ngữ liệu</span>` : ''}
                <span class="badge" style="background:#f1f5f9;color:#334155;">💾 ${diag.approxKb || 0} KB (${diag.idbSupported ? 'IndexedDB + Local' : 'LocalStorage'})</span>
              </div>
            </div>
            <div style="overflow-x:auto;">
              <table class="data-table" style="width:100%;font-size:12.5px;">
                <thead>
                  <tr>
                    <th>Môn học / Tổ chuyên môn</th>
                    <th style="text-align:center;">Tổng câu</th>
                    <th style="text-align:center;">NLC / Đ-S / TLN / TL</th>
                    <th style="text-align:center;">Độ phủ khối lớp</th>
                    <th style="text-align:center;">Chất lượng</th>
                    <th style="text-align:right;">Thao tác</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
          </div>
        `;
      })()}
    `;

    container.querySelectorAll('.btn-acc-jump-bank').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-subj');
        if (ExamApp.App && typeof ExamApp.App.openBankWithSubject === 'function') {
          ExamApp.App.openBankWithSubject(sid);
          return;
        }
        if (sid && ExamApp.UI && ExamApp.UI.Bank && typeof ExamApp.UI.Bank.setSubjectFilter === 'function') {
          ExamApp.UI.Bank.setSubjectFilter(sid);
        }
        if (ExamApp.App && typeof ExamApp.App.switchTab === 'function') {
          ExamApp.App.switchTab('bank');
        }
      });
    });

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
        try {
          if (ExamApp.LazyLoader) await ExamApp.LazyLoader.ensureGroups(['bank', 'importer']);
        } catch (_) {}
        if (ExamApp.UI && ExamApp.UI.Bank && typeof ExamApp.UI.Bank.openSharedSyncReviewModal === 'function') {
          ExamApp.UI.Bank.openSharedSyncReviewModal(null, {
            fileName: 'Dong_bo_ngan_hang_dung_chung',
            fileType: 'sync',
            onSynced: () => render(container)
          });
          return;
        }
        const oldTxt = btnSyncCloud.textContent;
        btnSyncCloud.disabled = true;
        btnSyncCloud.textContent = 'Đang kiểm tra & đồng bộ...';
        try {
          const res = await ExamApp.CloudBank.syncUnsyncedLocalQuestions();
          ExamApp.App.showToast(`☁️ Đã đồng bộ +${res.uploaded || 0} câu lên Ngân hàng câu hỏi dùng chung (bỏ qua ${res.skipped || 0} câu trùng).`, 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast('Lỗi đồng bộ: ' + err.message, 'error');
          btnSyncCloud.disabled = false;
          btnSyncCloud.textContent = oldTxt;
        }
      });
    }

    const btnAccDrive = container.querySelector('#btnAccOpenDriveBank');
    if (btnAccDrive) {
      btnAccDrive.addEventListener('click', async () => {
        try {
          if (ExamApp.LazyLoader) await ExamApp.LazyLoader.ensureGroup('bank');
        } catch (_) {}
        if (ExamApp.UI && ExamApp.UI.Bank && typeof ExamApp.UI.Bank.openDriveBankModal === 'function') {
          ExamApp.UI.Bank.openDriveBankModal(() => render(container));
        } else if (ExamApp.CloudBank && ExamApp.CloudBank.DRIVE_BANK) {
          window.open(ExamApp.CloudBank.DRIVE_BANK.folderUrl, '_blank', 'noopener');
        }
      });
    }

    const btnAccConnDrive = container.querySelector('#btnAccConnectDrive');
    if (btnAccConnDrive && ExamApp.DriveBank) {
      btnAccConnDrive.addEventListener('click', async () => {
        btnAccConnDrive.disabled = true;
        try {
          await ExamApp.DriveBank.getAccessToken({ interactive: true });
          ExamApp.App.showToast('✅ Đã kết nối Google Drive tự động! Từ giờ câu hỏi mới sẽ tự động cập nhật lên thư mục Google Drive dùng chung.', 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast('Chưa cấp quyền Google Drive: ' + (err && err.message ? err.message : err), 'warn');
          btnAccConnDrive.disabled = false;
        }
      });
    }

    const btnAccDiscDrive = container.querySelector('#btnAccDisconnectDrive');
    if (btnAccDiscDrive && ExamApp.DriveBank) {
      btnAccDiscDrive.addEventListener('click', () => {
        ExamApp.DriveBank.revokeAccessToken();
        ExamApp.App.showToast('Đã ngắt phiên kết nối Google Drive tự động.', 'info');
        render(container);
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

      const findPickerByUid = (uid) => {
        const escUid = (typeof CSS !== 'undefined' && CSS && CSS.escape) ? CSS.escape(uid) : uid;
        return rootEl.querySelector(`.admin-subj-picker[data-uid="${escUid}"]`);
      };

      const getSelectedSubjectsForUid = (uid) => {
        const picker = findPickerByUid(uid);
        if (!picker) return [];
        const checked = Array.from(picker.querySelectorAll('.chk-adm-subj:checked')).map(el => el.value);
        if (checked.includes('*')) return ['*'];
        return checked;
      };

      const getSelectedLevelsForUid = (uid) => {
        const picker = findPickerByUid(uid);
        if (!picker) return [];
        return Array.from(picker.querySelectorAll('.chk-adm-level:checked')).map(el => el.value);
      };

      rootEl.querySelectorAll('.chk-adm-level').forEach(chk => {
        chk.addEventListener('change', () => {
          const lbl = chk.closest('.admin-subj-pill');
          if (lbl) lbl.classList.toggle('is-checked', chk.checked);
        });
      });

      rootEl.querySelectorAll('.chk-adm-subj').forEach(chk => {
        chk.addEventListener('change', () => {
          const picker = chk.closest('.admin-subj-picker');
          if (!picker) return;
          if (chk.value === '*' && chk.checked) {
            picker.querySelectorAll('.chk-adm-subj').forEach(other => {
              if (other.value !== '*') {
                other.checked = false;
                const ol = other.closest('.admin-subj-pill');
                if (ol) ol.classList.remove('is-checked');
              }
            });
          } else if (chk.value !== '*' && chk.checked) {
            const allChk = picker.querySelector('.chk-adm-subj[value="*"]');
            if (allChk) {
              allChk.checked = false;
              const al = allChk.closest('.admin-subj-pill');
              if (al) al.classList.remove('is-checked');
            }
          }
          const lbl = chk.closest('.admin-subj-pill');
          if (lbl) lbl.classList.toggle('is-checked', chk.checked);
        });
      });

      rootEl.querySelectorAll('.btn-acc-adm-approve').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.getAttribute('data-uid');
          const mail = btn.getAttribute('data-email');
          const pickedSubjs = getSelectedSubjectsForUid(uid);
          const pickedLvls = getSelectedLevelsForUid(uid);
          if (pickedLvls.length === 0) {
            ExamApp.App.showToast(`Vui lòng chọn ít nhất 1 khối dạy (THCS hoặc THPT) cho ${mail}!`, 'warn');
            return;
          }
          if (pickedSubjs.length === 0) {
            ExamApp.App.showToast(`Vui lòng tích chọn ít nhất 1 môn giảng dạy (hoặc "Tất cả 14 môn") cho ${mail}!`, 'warn');
            return;
          }
          const origLabel = btn.textContent;
          btn.disabled = true;
          btn.textContent = 'Đang lưu...';
          try {
            await ExamApp.CloudBank.approveUserAccess(uid, '', pickedSubjs, pickedLvls);
            const subjLbl = ExamApp.CloudBank.getAllowedSubjectsLabel(pickedSubjs);
            const lvlLbl = ExamApp.CloudBank.getAllowedLevelsLabel(pickedLvls);
            ExamApp.App.showToast(`Đã kích hoạt ${mail}: ${subjLbl} (${lvlLbl})!`, 'success');
          } catch (err) {
            ExamApp.App.showToast('Lỗi cập nhật tài khoản: ' + err.message, 'error');
            btn.disabled = false;
            btn.textContent = origLabel;
          }
        });
      });

      rootEl.querySelectorAll('.btn-acc-adm-save-subj').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.getAttribute('data-uid');
          const mail = btn.getAttribute('data-email');
          const pickedSubjs = getSelectedSubjectsForUid(uid);
          const pickedLvls = getSelectedLevelsForUid(uid);
          if (pickedLvls.length === 0) {
            ExamApp.App.showToast(`Phải chọn ít nhất 1 khối dạy (THCS hoặc THPT) cho ${mail}!`, 'warn');
            return;
          }
          if (pickedSubjs.length === 0) {
            ExamApp.App.showToast(`Phải chọn ít nhất 1 môn giảng dạy (hoặc "Tất cả 14 môn") cho ${mail}!`, 'warn');
            return;
          }
          btn.disabled = true;
          btn.textContent = 'Đang lưu...';
          try {
            const fn = ExamApp.CloudBank.updateUserPermissions || ExamApp.CloudBank.updateUserAllowedSubjects;
            await fn(uid, pickedSubjs, pickedLvls);
            const subjLbl = ExamApp.CloudBank.getAllowedSubjectsLabel(pickedSubjs);
            const lvlLbl = ExamApp.CloudBank.getAllowedLevelsLabel(pickedLvls);
            ExamApp.App.showToast(`Đã đổi phân quyền cho ${mail}: ${subjLbl} (${lvlLbl})!`, 'success');
          } catch (err) {
            ExamApp.App.showToast('Lỗi cập nhật phân quyền: ' + err.message, 'error');
            btn.disabled = false;
            btn.textContent = '💾 Lưu môn & khối';
          }
        });
      });

      rootEl.querySelectorAll('.btn-acc-adm-reject').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.getAttribute('data-uid');
          const mail = btn.getAttribute('data-email');
          const reason = await ExamApp.App.promptDialog(`Nhập lý do khóa tài khoản ${mail} (có thể để trống):`, '', { title: 'Khóa tài khoản giáo viên', okLabel: 'Khóa tài khoản' });
          if (reason === null) return;
          btn.disabled = true;
          try {
            await ExamApp.CloudBank.rejectUserAccess(uid, reason);
            ExamApp.App.showToast(`Đã tạm khóa tài khoản ${mail}.`, 'info');
          } catch (err) {
            ExamApp.App.showToast('Lỗi khóa tài khoản: ' + err.message, 'error');
            btn.disabled = false;
          }
        });
      });

      rootEl.querySelectorAll('.btn-acc-adm-delete').forEach(btn => {
        btn.addEventListener('click', async () => {
          const uid = btn.getAttribute('data-uid');
          const mail = btn.getAttribute('data-email');
          if (!(await ExamApp.App.confirmDialog(`Xóa tài khoản ${mail} khỏi danh sách người dùng?\nNếu muốn ngăn đăng nhập lại vĩnh viễn, hãy dùng nút "🚫 Khóa tài khoản".`, { title: 'Xóa tài khoản', okLabel: 'Xóa', danger: true }))) return;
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
        adminTabFilter = btn.getAttribute('data-tab') || 'all';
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
        const note = await ExamApp.App.promptDialog('Ghi chú duyệt đề (có thể để trống, ví dụ: "Đề chuẩn CV 7991, duyệt chốt in"):', 'Đề đạt chuẩn, duyệt chốt in.', { title: 'Duyệt chốt in hồ sơ đề', okLabel: 'Duyệt đề' });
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
        const note = await ExamApp.App.promptDialog('Nhập nhận xét / yêu cầu chỉnh sửa gửi lại cho giáo viên:', '', { title: 'Yêu cầu chỉnh sửa hồ sơ đề', okLabel: 'Gửi nhận xét' });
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
        if (!(await ExamApp.App.confirmDialog('Xóa hồ sơ đề này khỏi Đám mây? (Bản lưu cục bộ trên máy cá nhân vẫn giữ nguyên.)', { title: 'Xóa hồ sơ Cloud', okLabel: 'Xóa', danger: true }))) return;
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

    // ===== Bind PWA Mobile App Install card events =====
    const btnAccInstallApp = container.querySelector('#btnAccInstallApp');
    if (btnAccInstallApp && ExamApp.PwaInstall) {
      btnAccInstallApp.addEventListener('click', () => {
        ExamApp.PwaInstall.triggerInstall();
      });
    }
    const btnAccGuideIos = container.querySelector('#btnAccGuideIos');
    if (btnAccGuideIos && ExamApp.PwaInstall) {
      btnAccGuideIos.addEventListener('click', () => {
        ExamApp.PwaInstall.openInstallGuideModal('ios');
      });
    }
    const btnAccShareApp = container.querySelector('#btnAccShareApp');
    if (btnAccShareApp && ExamApp.PwaInstall) {
      btnAccShareApp.addEventListener('click', () => {
        ExamApp.PwaInstall.shareAppLink();
      });
    }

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
          setTimeout(() => URL.revokeObjectURL(url), 15000);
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
        reader.onload = async () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            if (!(await ExamApp.App.confirmDialog('Khôi phục dữ liệu từ file sao lưu sẽ thay thế danh sách hồ sơ & ngân hàng hiện tại (giữ lại API Key). Thầy/cô tiếp tục?', { title: 'Khôi phục sao lưu', okLabel: 'Khôi phục', danger: true }))) return;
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
      btnResetSample.addEventListener('click', async () => {
        if (await ExamApp.App.confirmDialog('Khôi phục dữ liệu mẫu ban đầu sẽ ghi đè dữ liệu hiện tại trên trình duyệt (không xóa ngân hàng Đám mây). Thầy/cô chắc chắn muốn thực hiện?', { title: 'Khôi phục dữ liệu mẫu', okLabel: 'Khôi phục', danger: true })) {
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
