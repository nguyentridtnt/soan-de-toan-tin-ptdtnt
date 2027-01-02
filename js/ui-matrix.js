window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  function openAddUnitsModal(profile, onDone) {
    const chapters = ExamApp.Store.getCurriculumForProfile(profile);
    const sem = profile.meta.semester;
    const baseSem = (sem === 'gk1' || sem === 'hk1') ? 'hk1' : ((sem === 'gk2' || sem === 'hk2') ? 'hk2' : 'all');
    const esc = ExamApp.MathRenderer.escapeHtml;
    const existingIds = new Set(profile.matrixRows.map(r => r.unitId));

    const html = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
        <span style="font-size:13px;color:#475569;">Chương trình <strong>${ExamApp.Presets.getSubjectName(profile.meta.subject)} Lớp ${profile.meta.grade}</strong> · ${ExamApp.Presets.getSubjectBookName(profile.meta.subject)}</span>
        <div class="btn-group">
          <button class="btn btn-sm btn-soft" id="btnSelectSem">Chọn tất cả ${baseSem === 'hk2' ? 'HK2' : (baseSem === 'all' ? 'Cả năm' : 'HK1')}</button>
          <button class="btn btn-sm btn-outline" id="btnUnselectAll">Bỏ chọn</button>
        </div>
      </div>
      <div style="max-height:52vh;overflow-y:auto;border:1px solid #cbd5e1;border-radius:6px;padding:10px;">
        ${chapters.map(ch => `
          <div style="margin-bottom:10px;">
            <div style="font-weight:700;color:#0f294a;background:#f1f5f9;padding:6px 10px;border-radius:4px;margin-bottom:6px;">
              ${esc(ch.name)} <span class="badge badge-type">${ch.semester.toUpperCase()}</span>
            </div>
            ${ch.units.map(u => {
              const checked = existingIds.has(u.id);
              const trackTag = u.track === 'ICT' ? '<span class="badge badge-ict">Định hướng ICT</span>' : '';
              return `<label style="display:flex;align-items:center;gap:8px;padding:4px 10px;cursor:pointer;">
                <input type="checkbox" class="unit-chk" data-chap="${esc(ch.id)}" data-chapname="${esc(ch.name)}" data-unit="${esc(u.id)}" data-unitname="${esc(u.name)}" data-sem="${esc(ch.semester)}" ${checked ? 'checked' : ''}>
                <span>${esc(u.name)}</span> ${trackTag}
              </label>`;
            }).join('')}
          </div>
        `).join('')}
      </div>
    `;

    const footer = `
      <button class="btn btn-outline" id="btnCancelUnits">Đóng</button>
      <button class="btn btn-primary" id="btnApplyUnits">Cập nhật vào Ma trận</button>
    `;

    ExamApp.App.openModal('Chọn Chủ đề / Đơn vị kiến thức', html, footer, (modal) => {
      modal.querySelector('#btnSelectSem').addEventListener('click', () => {
        modal.querySelectorAll('.unit-chk').forEach(chk => {
          if (baseSem === 'all' || chk.getAttribute('data-sem') === baseSem) chk.checked = true;
        });
      });
      modal.querySelector('#btnUnselectAll').addEventListener('click', () => {
        modal.querySelectorAll('.unit-chk').forEach(chk => { chk.checked = false; });
      });
      modal.querySelector('#btnCancelUnits').addEventListener('click', ExamApp.App.closeModal);
      modal.querySelector('#btnApplyUnits').addEventListener('click', () => {
        const selected = [];
        modal.querySelectorAll('.unit-chk:checked').forEach(chk => {
          selected.push({
            chapterId: chk.getAttribute('data-chap'),
            chapterName: chk.getAttribute('data-chapname'),
            unitId: chk.getAttribute('data-unit'),
            unitName: chk.getAttribute('data-unitname')
          });
        });

        const curMap = new Map(profile.matrixRows.map(r => [r.unitId, r]));
        const chaptersTree = ExamApp.Store.getCurriculumForProfile(profile);
        const unitLookup = new Map();
        chaptersTree.forEach(c => c.units.forEach(u => unitLookup.set(u.id, u)));

        const nextRows = selected.map(item => {
          if (curMap.has(item.unitId)) return curMap.get(item.unitId);
          const uObj = unitLookup.get(item.unitId);
          const yccd = uObj && uObj.yccd ? {
            biet: (uObj.yccd.biet || []).map(s => '- ' + s).join('\n'),
            hieu: (uObj.yccd.hieu || []).map(s => '- ' + s).join('\n'),
            vd: (uObj.yccd.vd || []).map(s => '- ' + s).join('\n')
          } : { biet: '', hieu: '', vd: '' };
          return {
            id: ExamApp.Store.uid('row'),
            chapterId: item.chapterId,
            chapterName: item.chapterName,
            unitId: item.unitId,
            unitName: item.unitName,
            counts: {
              mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
              tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
              short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
              essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }
            },
            essayPoints: 0,
            yccd,
            compCodes: {}
          };
        });

        // Giữ lại các dòng tùy chỉnh người dùng tự thêm tay
        profile.matrixRows.filter(r => r.isCustom).forEach(r => nextRows.push(r));
        profile.matrixRows = nextRows;
        let autoDist = false;
        if (nextRows.length > 0 && (ExamApp.Store.computeMatrixStats(profile).totalPoints || 0) <= 0.01) {
          const distRes = ExamApp.Store.autoDistributeMatrix(profile, { dryRun: false });
          if (distRes && distRes.ok) {
            autoDist = true;
            if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
              ExamApp.Store.syncSpecWithMatrixAndExam(profile);
            }
          }
        }
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        ExamApp.App.closeModal();
        ExamApp.App.showToast(
          autoDist
            ? `Đã cập nhật ${nextRows.length} đơn vị kiến thức và tự động phân bổ đủ 10,0đ vào Ma trận.`
            : `Đã cập nhật ${nextRows.length} đơn vị kiến thức vào Ma trận.`,
          'success'
        );
        onDone();
      });
    });
  }

  function getTargetBaseSemester(profile) {
    const m = (profile && profile.meta) || {};
    const sem = String(m.semester || '').toLowerCase();
    if (sem === 'gk1' || sem === 'hk1') return 'hk1';
    if (sem === 'gk2' || sem === 'hk2') return 'hk2';
    const ex = String(m.examType || '').toLowerCase();
    if (/(học\s*kì|hk|kì)\s*(ii|2)\b/.test(ex)) return 'hk2';
    if (/(học\s*kì|hk|kì)\s*(i|1)\b/.test(ex)) return 'hk1';
    return 'all';
  }

  function resolveRowSemester(profile, row) {
    if (!row) return 'all';
    const cur = (ExamApp.Store && typeof ExamApp.Store.getCurriculumForProfile === 'function')
      ? (ExamApp.Store.getCurriculumForProfile(profile) || [])
      : [];
    for (let i = 0; i < cur.length; i++) {
      const ch = cur[i];
      if (ch.id === row.chapterId || (ch.units || []).some(u => u.id === row.unitId)) {
        return ch.semester || 'all';
      }
    }
    return 'all';
  }

  function render(container) {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    if (ExamApp.Store.pruneInvalidMatrixRows(profile)) {
      ExamApp.Store.save();
    }
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const guide = ExamApp.Store.computeRatioGuidance(profile, stats);
    const fmt = ExamApp.Store.formatVnNum;
    const round2 = ExamApp.Store.round2;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const displayMode = 'count';

    const targetBaseSem = getTargetBaseSemester(profile);
    const targetSemLabel = targetBaseSem === 'hk1' ? 'Học kì I' : (targetBaseSem === 'hk2' ? 'Học kì II' : 'Cả năm');
    const offSemesterRows = targetBaseSem === 'all'
      ? []
      : (profile.matrixRows || []).filter(r => {
          const rs = resolveRowSemester(profile, r);
          return rs !== 'all' && rs !== targetBaseSem;
        });

    const activeTypes = ExamApp.Store.getActiveTypes(profile, stats);
    const tnTypes = activeTypes.filter(t => t !== 'essay');
    const hasEssay = activeTypes.includes('essay');
    const typeLabelMap = {
      mcq: 'Nhiều lựa chọn',
      tf: '“Đúng – Sai” (ý)',
      short: 'Trả lời ngắn'
    };
    const evalColSpan = activeTypes.length * 4;
    const totalTableCols = 3 + evalColSpan + 4 + 1;

    // Tính rowSpan cho cột TT và Chủ đề/Chương
    const chapSpans = [];
    for (let i = 0; i < profile.matrixRows.length; i++) {
      if (i > 0 && profile.matrixRows[i].chapterName === profile.matrixRows[i - 1].chapterName) {
        chapSpans.push(0);
      } else {
        let span = 1;
        for (let j = i + 1; j < profile.matrixRows.length; j++) {
          if (profile.matrixRows[j].chapterName === profile.matrixRows[i].chapterName) span++;
          else break;
        }
        chapSpans.push(span);
      }
    }

    let chapNum = 0;
    const bodyRowsHtml = profile.matrixRows.map((row, idx) => {
      const rs = stats.rowStats[idx];
      const span = chapSpans[idx];
      if (span > 0) chapNum++;
      const rowSem = resolveRowSemester(profile, row);
      const isOffSem = targetBaseSem !== 'all' && rowSem !== 'all' && rowSem !== targetBaseSem;
      const semTagText = rowSem === 'hk1' ? 'HK I' : (rowSem === 'hk2' ? 'HK II' : '');
      const semTagHtml = semTagText
        ? `<div style="margin-top:4px;"><span class="badge" style="${isOffSem ? 'background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;' : 'background:#eff6ff;color:#1e40af;'}font-size:10.5px;font-weight:700;">${semTagText}${isOffSem ? ' · Khác kì' : ''}</span></div>`
        : '';

      const makeInputCell = (type, level4) => {
        const nc = ExamApp.Store.normalizeCellCounts(row.counts && row.counts[type]);
        const val = nc[level4];
        const nums = (rs.cellNumbers4 && rs.cellNumbers4[`${type}-${level4}`]) || [];
        const numBadge = (displayMode === 'numbering' && nums.length > 0)
          ? `<div class="cell-num-preview">${esc(nums.join(', '))}</div>`
          : '';
        return `<td class="col-num">
          <input type="number" min="0" max="40" class="cell-input ${val > 0 ? 'has-val' : ''}" data-row="${idx}" data-type="${type}" data-level="${level4}" value="${val || ''}" placeholder="0">
          ${numBadge}
        </td>`;
      };

      const essayNc = ExamApp.Store.normalizeCellCounts(row.counts && row.counts.essay);
      const essayCount = essayNc.biet + essayNc.hieu + essayNc.vd;
      const essayPtCtrl = essayCount > 0
        ? `<div style="margin-top:4px;font-size:11px;color:#0f294a;">Điểm TL: <input type="number" step="0.25" min="0" class="essay-pt-input" data-row="${idx}" value="${rs.rowEssayPts}" style="width:48px;text-align:center;border:1px solid #93c5fd;border-radius:3px;"></div>`
        : '';

      return `<tr${isOffSem ? ' style="background:#fff7ed;"' : ''}>
        ${span > 0 ? `<td class="col-tt" rowspan="${span}">${chapNum}</td>` : ''}
        ${span > 0 ? `<td class="col-chap" rowspan="${span}">${esc(row.chapterName)}${semTagHtml}</td>` : ''}
        <td class="col-unit">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:4px;">
            <span contenteditable="true" class="editable-unit" data-row="${idx}" style="flex:1;">${esc(row.unitName)}</span>
            <button class="btn btn-xs btn-outline btn-del-row" data-row="${idx}" title="Xóa dòng này">×</button>
          </div>
          ${essayPtCtrl}
        </td>
        ${activeTypes.map(t => `${makeInputCell(t, 'biet')}${makeInputCell(t, 'hieu')}${makeInputCell(t, 'vdt')}${makeInputCell(t, 'vdc')}`).join('')}
        <td class="col-num"><strong>${rs.totalsByLevel4.biet || ''}</strong></td>
        <td class="col-num"><strong>${rs.totalsByLevel4.hieu || ''}</strong></td>
        <td class="col-num"><strong>${rs.totalsByLevel4.vdt || ''}</strong></td>
        <td class="col-num"><strong>${rs.totalsByLevel4.vdc || ''}</strong></td>
        <td class="col-pct">${fmt(rs.percent)}%<div style="font-size:10.5px;color:#64748b;font-weight:400;">(${fmt(rs.rowPoints)}đ)</div></td>
      </tr>`;
    }).join('');

    const deltaBadge = (delta) => {
      if (Math.abs(delta) <= 0.05) return '<span class="ratio-kpi-delta ok">✓ Đạt mục tiêu</span>';
      if (delta > 0) return `<span class="ratio-kpi-delta warn">Thiếu +${fmt(delta)}đ</span>`;
      return `<span class="ratio-kpi-delta error">Dư ${fmt(round2(-delta))}đ</span>`;
    };

    const sugIcon = (t) => t === 'ok' ? '✓' : (t === 'warn' ? '⚠️' : '💡');
    const sugHtml = guide.suggestions.map(s =>
      `<div class="ratio-sug-item ${s.type}"><span>${sugIcon(s.type)}</span><span>${esc(s.text)}</span></div>`
    ).join('');

    const subHeaderHtml = `
      <th class="lvl-nb" title="Nhận biết">NB</th>
      <th class="lvl-th" title="Thông hiểu">TH</th>
      <th class="lvl-vdt" title="Vận dụng thấp">VDT</th>
      <th class="lvl-vdc" title="Vận dụng cao">VDC</th>
    `;

    const theadHtml = tnTypes.length > 0 ? `
      <tr>
        <th rowspan="4" class="col-tt">TT</th>
        <th rowspan="4" class="col-chap">Chủ đề/Chương</th>
        <th rowspan="4" class="col-unit">Nội dung/đơn vị kiến thức</th>
        <th colspan="${evalColSpan}">Mức độ đánh giá</th>
        <th colspan="4" rowspan="3">Tổng</th>
        <th rowspan="4" class="col-pct">Tỉ lệ % điểm</th>
      </tr>
      <tr>
        <th colspan="${tnTypes.length * 4}">Trắc nghiệm khách quan</th>
        ${hasEssay ? '<th colspan="4" rowspan="2">Tự luận</th>' : ''}
      </tr>
      <tr>
        ${tnTypes.map(t => `<th colspan="4">${typeLabelMap[t]}</th>`).join('')}
      </tr>
      <tr>
        ${activeTypes.map(() => subHeaderHtml).join('')}${subHeaderHtml}
      </tr>
    ` : `
      <tr>
        <th rowspan="3" class="col-tt">TT</th>
        <th rowspan="3" class="col-chap">Chủ đề/Chương</th>
        <th rowspan="3" class="col-unit">Nội dung/đơn vị kiến thức</th>
        <th colspan="4">Mức độ đánh giá</th>
        <th colspan="4" rowspan="2">Tổng</th>
        <th rowspan="3" class="col-pct">Tỉ lệ % điểm</th>
      </tr>
      <tr>
        <th colspan="4">Tự luận</th>
      </tr>
      <tr>
        ${subHeaderHtml}${subHeaderHtml}
      </tr>
    `;

    const regMode = (ExamApp.Presets && ExamApp.Presets.getRegulationMode) ? ExamApp.Presets.getRegulationMode(m) : (m.regulationMode === 'cv7991' ? 'cv7991' : 'school_custom');
    const isSchoolCustom = regMode === 'school_custom';

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Phụ lục I – Ma trận phân bổ 4 mức độ (NB – TH – VDT – VDC) <span class="badge" style="font-size:11.5px;vertical-align:middle;margin-left:6px;background:${isSchoolCustom ? '#ecfdf5;color:#065f46;border:1px solid #6ee7b7;' : '#eff6ff;color:#1e40af;border:1px solid #93c5fd;'}">${isSchoolCustom ? '🏫 Linh hoạt theo quy định trường' : '📜 Theo chuẩn CV 7991'}</span></h3>
            <p class="card-subtitle">Môn ${ExamApp.Presets.getSubjectName(m.subject)} – Lớp ${m.grade} (${ExamApp.Presets.getSubjectBookName(m.subject)}) | Nhập số câu theo 4 mức <strong>NB – TH – VDT – VDC</strong> (Đúng–Sai nhập theo <strong>số ý</strong>); app tự gộp <strong>VD = VDT + VDC</strong> theo mục tiêu <strong>${guide.target.biet}% – ${guide.target.hieu}% – ${guide.target.vd}%</strong>${isSchoolCustom ? ' (tự do tùy chỉnh theo quy định của trường, không bắt buộc CV 7991)' : ' và xuất Word chuẩn CV 7991'}.</p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-outline btn-sm" id="btnBackToSetupTop">← Trở về Thiết lập</button>
            ${(() => {
              const u = (ExamApp.Store && ExamApp.Store.getUndoState) ? ExamApp.Store.getUndoState(profile.id) : { canUndo: false, canRedo: false, undoCount: 0, lastLabel: '' };
              return `
                <button type="button" class="btn btn-outline btn-sm" id="btnMatrixUndo" ${u.canUndo ? '' : 'disabled'} title="${u.canUndo ? esc('Hoàn tác: ' + u.lastLabel) : 'Chưa có thao tác để hoàn tác'}">↩ Hoàn tác${u.undoCount ? ` (${u.undoCount})` : ''}</button>
                ${u.canRedo ? '<button type="button" class="btn btn-outline btn-sm" id="btnMatrixRedo" title="Làm lại thao tác vừa hoàn tác">↪</button>' : ''}
              `;
            })()}
            <button class="btn btn-soft btn-sm" id="btnMatrixImport">📥 Nhập Đề (.pdf/.docx/.tex)</button>
            <button class="btn btn-primary btn-sm" id="btnPickUnits">+ Chọn chủ đề/đơn vị</button>
            <button class="btn btn-success btn-sm" id="btnExportMatrixQuick">Xuất Word Ma trận</button>
          </div>
        </div>

        ${(() => {
          const reqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
            ? ExamApp.Mixer.getMatrixRequirements(profile)
            : { mcq: [], tf: [], short: [], essay: [] };
          const needTotal = (reqs.mcq || []).length + (reqs.tf || []).length + (reqs.short || []).length + (reqs.essay || []).length;
          const assigned = (ExamApp.Mixer && typeof ExamApp.Mixer.getAssignedObj === 'function')
            ? ExamApp.Mixer.getAssignedObj(profile, 'official')
            : { mcq: [], tf: [], short: [], essay: [] };
          const haveTotal = (assigned.mcq || []).filter(Boolean).length + (assigned.tf || []).filter(Boolean).length + (assigned.short || []).filter(Boolean).length + (assigned.essay || []).filter(Boolean).length;
          const ptDiff = Math.abs((stats.totalPoints || 0) - 10) > 0.01;
          const examOutOfSync = haveTotal > 0 && (
            (reqs.mcq || []).length !== (assigned.mcq || []).filter(Boolean).length
            || (reqs.tf || []).length !== (assigned.tf || []).filter(Boolean).length
            || (reqs.short || []).length !== (assigned.short || []).filter(Boolean).length
            || (reqs.essay || []).length !== (assigned.essay || []).filter(Boolean).length
          );
          if (!ptDiff && !examOutOfSync) return '';
          return `<div class="u-sync-banner ${ptDiff ? 'is-danger' : 'is-info'}">
            <span>${ptDiff
              ? `⚠️ <strong>Liên kết Ma trận – Thang điểm:</strong> Tổng điểm hiện là <strong>${fmt(stats.totalPoints)}đ</strong> (chưa đạt 10,0đ).`
              : `🔔 <strong>Liên kết Ma trận ↔ Đề gốc:</strong> Ma trận hiện cần <strong>${needTotal} câu</strong> nhưng Đề gốc (Tab 4) đang giữ <strong>${haveTotal} câu</strong>.`
            }</span>
            <div class="btn-group" style="gap:6px;">
              ${ptDiff ? '<button type="button" class="btn btn-xs btn-primary" id="btnMatrixQuickAutoFill">⚡ Tự phân bổ đủ 10,0đ ngay</button>' : ''}
              ${examOutOfSync ? '<button type="button" class="btn btn-xs btn-primary" id="btnMatrixSyncToExamNow">🔄 Đồng bộ sang Đề gốc (Tab 4)</button>' : ''}
              <button type="button" class="btn btn-xs btn-outline" id="btnMatrixJumpSpec">Sang Phụ lục II: Đặc tả →</button>
            </div>
          </div>`;
        })()}

        <div class="ratio-guide-panel" id="ratioGuidePanel">
          <div class="ratio-guide-head">
            <div>
              <strong>Theo dõi tỉ lệ NB – TH – VDT – VDC</strong>
              <span style="font-size:12.5px;color:#475569;margin-left:6px;">(Quy đổi chuẩn: Biết ${guide.target.biet}% – Hiểu ${guide.target.hieu}% – VD ${guide.target.vd}%)</span>
            </div>
            <div class="btn-group">
              ${!guide.isBalanced ? `<button type="button" class="btn btn-warning btn-sm" id="btnQuickRebalanceRatio">⚡ Cân chỉnh đúng ${guide.target.biet}–${guide.target.hieu}–${guide.target.vd}% ngay</button>` : ''}
              <button type="button" class="btn btn-primary btn-sm" id="btnAutoDistribute">✨ Gợi ý phân bổ tự động (${guide.target.biet}–${guide.target.hieu}–${guide.target.vd})</button>
            </div>
          </div>
          <div class="ratio-bar-track" title="NB ${fmt(stats.levelPercents4.biet)}% · TH ${fmt(stats.levelPercents4.hieu)}% · VDT ${fmt(stats.levelPercents4.vdt)}% · VDC ${fmt(stats.levelPercents4.vdc)}%">
            <div class="ratio-bar-seg seg-nb" style="width:${stats.levelPercents4.biet}%">${stats.levelPercents4.biet >= 8 ? `NB ${fmt(stats.levelPercents4.biet)}%` : ''}</div>
            <div class="ratio-bar-seg seg-th" style="width:${stats.levelPercents4.hieu}%">${stats.levelPercents4.hieu >= 8 ? `TH ${fmt(stats.levelPercents4.hieu)}%` : ''}</div>
            <div class="ratio-bar-seg seg-vdt" style="width:${stats.levelPercents4.vdt}%">${stats.levelPercents4.vdt >= 8 ? `VDT ${fmt(stats.levelPercents4.vdt)}%` : ''}</div>
            <div class="ratio-bar-seg seg-vdc" style="width:${stats.levelPercents4.vdc}%">${stats.levelPercents4.vdc >= 8 ? `VDC ${fmt(stats.levelPercents4.vdc)}%` : ''}</div>
          </div>
          <div class="ratio-kpi-grid">
            <div class="ratio-kpi">
              <div class="ratio-kpi-top">
                <strong>Nhận biết (NB)</strong>
                ${deltaBadge(guide.deltaPts.biet)}
              </div>
              <div class="ratio-kpi-val">${fmt(stats.levelPoints.biet)}đ <span class="ratio-kpi-pct">(${fmt(stats.levelPercents.biet)}%)</span></div>
              <div class="ratio-kpi-sub">Mục tiêu: ${fmt(guide.targetPts.biet)}đ (${guide.target.biet}%)</div>
            </div>
            <div class="ratio-kpi">
              <div class="ratio-kpi-top">
                <strong>Thông hiểu (TH)</strong>
                ${deltaBadge(guide.deltaPts.hieu)}
              </div>
              <div class="ratio-kpi-val">${fmt(stats.levelPoints.hieu)}đ <span class="ratio-kpi-pct">(${fmt(stats.levelPercents.hieu)}%)</span></div>
              <div class="ratio-kpi-sub">Mục tiêu: ${fmt(guide.targetPts.hieu)}đ (${guide.target.hieu}%)</div>
            </div>
            <div class="ratio-kpi">
              <div class="ratio-kpi-top">
                <strong>Vận dụng (VD = VDT + VDC)</strong>
                ${deltaBadge(guide.deltaPts.vd)}
              </div>
              <div class="ratio-kpi-val">${fmt(stats.levelPoints.vd)}đ <span class="ratio-kpi-pct">(${fmt(stats.levelPercents.vd)}%)</span></div>
              <div class="ratio-kpi-sub">VDT: ${fmt(stats.levelPoints4.vdt)}đ (${fmt(stats.levelPercents4.vdt)}%) · VDC: ${fmt(stats.levelPoints4.vdc)}đ (${fmt(stats.levelPercents4.vdc)}%) · Mục tiêu: ${fmt(guide.targetPts.vd)}đ</div>
            </div>
          </div>
          <div class="ratio-suggestions">${sugHtml}</div>
          ${profile.lastMatrixWebRef && profile.lastMatrixWebRef.webSummary ? `
            <div style="margin-top:8px;padding:8px 10px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;font-size:12px;color:#14532d;">
              <strong>🌐 Tham khảo đề các trường trên Internet:</strong> ${esc(profile.lastMatrixWebRef.webSummary)}
              ${Array.isArray(profile.lastMatrixWebRef.sources) && profile.lastMatrixWebRef.sources.length > 0 ? `
                <div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:6px;">
                  ${profile.lastMatrixWebRef.sources.slice(0, 4).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:#1d4ed8;text-decoration:underline;">🔗 ${esc(s.title)}</a>`).join(' · ')}
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>

        ${offSemesterRows.length > 0 ? `
        <div id="matrixOffSemBanner" style="margin:10px 0;padding:10px 12px;background:#fef2f2;border:1px solid #fca5a5;border-left:4px solid #dc2626;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;color:#991b1b;">
          <div style="flex:1;min-width:220px;">
            <strong>⚠️ Phát hiện ${offSemesterRows.length} bài học ngoài ${targetSemLabel} trong Ma trận:</strong>
            <span>${esc(offSemesterRows.map(r => r.unitName || r.chapterName).slice(0, 3).join('; '))}${offSemesterRows.length > 3 ? ` và ${offSemesterRows.length - 3} bài khác` : ''}</span>.
          </div>
          <button type="button" class="btn btn-xs btn-danger" id="btnMatrixPruneOffSem">🧹 Gỡ ${offSemesterRows.length} bài ngoài ${targetSemLabel}</button>
        </div>` : ''}

        <div class="table-scroll">
          <table class="cv-table">
            <thead>
              ${theadHtml}
            </thead>
            <tbody>
              ${bodyRowsHtml || `<tr><td colspan="${totalTableCols}" style="text-align:center;padding:24px;color:#64748b;">Chưa có chủ đề/bài học nào. Hãy quay lại <strong>Tab 1 (Chọn Chủ đề / Bài học)</strong> hoặc bấm <strong>"+ Chọn chủ đề/đơn vị"</strong>.</td></tr>`}
              <tr class="summary-row">
                <td colspan="3">Tổng số câu (lệnh hỏi)</td>
                ${activeTypes.map(t => `<td>${stats.colCounts4[`${t}-biet`] || 0}</td><td>${stats.colCounts4[`${t}-hieu`] || 0}</td><td>${stats.colCounts4[`${t}-vdt`] || 0}</td><td>${stats.colCounts4[`${t}-vdc`] || 0}</td>`).join('')}
                <td>${stats.levelCounts4.biet}</td><td>${stats.levelCounts4.hieu}</td><td>${stats.levelCounts4.vdt}</td><td>${stats.levelCounts4.vdc}</td>
                <td>${stats.totalItems}</td>
              </tr>
              <tr class="summary-row">
                <td colspan="3">Tổng số điểm</td>
                ${activeTypes.map(t => `<td colspan="4">${fmt(stats.typePoints[t], 2)}</td>`).join('')}
                <td>${fmt(stats.levelPoints4.biet, 2)}</td><td>${fmt(stats.levelPoints4.hieu, 2)}</td><td>${fmt(stats.levelPoints4.vdt, 2)}</td><td>${fmt(stats.levelPoints4.vdc, 2)}</td>
                <td>${fmt(stats.totalPoints, 2)}</td>
              </tr>
              <tr class="summary-row">
                <td colspan="3">Tỉ lệ % (4 mức)</td>
                ${activeTypes.map(t => `<td colspan="4">${fmt(stats.typePercents[t])}%</td>`).join('')}
                <td>${fmt(stats.levelPercents4.biet)}%</td><td>${fmt(stats.levelPercents4.hieu)}%</td><td>${fmt(stats.levelPercents4.vdt)}%</td><td>${fmt(stats.levelPercents4.vdc)}%</td>
                <td>100%</td>
              </tr>
              <tr class="summary-row cv-ratio-row">
                <td colspan="3">Tỉ lệ quy đổi chuẩn CV 7991</td>
                <td colspan="${evalColSpan}" style="text-align:left;padding-left:10px;">
                  Biết (NB): <strong>${fmt(stats.levelPercents.biet)}%</strong> &nbsp;|&nbsp;
                  Hiểu (TH): <strong>${fmt(stats.levelPercents.hieu)}%</strong> &nbsp;|&nbsp;
                  Vận dụng (VDT + VDC): <strong>${fmt(stats.levelPercents.vd)}%</strong>
                  <span style="font-weight:400;color:#475569;">(Mục tiêu: ${guide.target.biet}% – ${guide.target.hieu}% – ${guide.target.vd}%)</span>
                </td>
                <td>${fmt(stats.levelPercents.biet)}%</td>
                <td>${fmt(stats.levelPercents.hieu)}%</td>
                <td colspan="2">${fmt(stats.levelPercents.vd)}%</td>
                <td>${guide.isBalanced ? 'Đạt' : 'Lệch'}</td>
              </tr>
            </tbody>
          </table>
        </div>
        ${stats.counters.tf > 0 ? `<div style="margin-top:8px;font-size:12px;color:#1e3a8a;background:#eff6ff;padding:6px 10px;border-radius:6px;border:1px solid #bfdbfe;">${esc(ExamApp.Presets.getTfScoringText(m).matrixNote)}</div>` : ''}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline" id="btnBackToSetupBottom">← Trở về Bước 1: Thiết lập</button>
          <button type="button" class="btn btn-primary" id="btnNextToSpec">Sang Bước 3: Bảng đặc tả →</button>
        </div>
      </div>
    `;

    const backToSetup = () => ExamApp.App.switchTab('setup');
    const btnBackTop = container.querySelector('#btnBackToSetupTop');
    if (btnBackTop) btnBackTop.addEventListener('click', backToSetup);
    const btnBackBottom = container.querySelector('#btnBackToSetupBottom');
    if (btnBackBottom) btnBackBottom.addEventListener('click', backToSetup);

    const btnQuickAutoFill = container.querySelector('#btnMatrixQuickAutoFill');
    if (btnQuickAutoFill) {
      btnQuickAutoFill.addEventListener('click', () => {
        ExamApp.Store.pushProfileSnapshot(profile, 'Tự phân bổ Ma trận đủ 10,0đ');
        const res = (typeof ExamApp.Store.populateDefaultMatrixRows === 'function')
          ? ExamApp.Store.populateDefaultMatrixRows(profile, { distribute: true, forceDistribute: true })
          : null;
        if (!res || !res.distributed) {
          const fallback = ExamApp.Store.autoDistributeMatrix(profile, { dryRun: false });
          if (!fallback || !fallback.ok) {
            ExamApp.App.showToast((fallback && fallback.message) || 'Không thể tự phân bổ Ma trận. Vui lòng kiểm tra cấu trúc điểm ở Bước 1.', 'warn');
            return;
          }
          if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
            ExamApp.Store.syncSpecWithMatrixAndExam(profile);
          }
        }
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        const stAfter = ExamApp.Store.computeMatrixStats(profile);
        ExamApp.App.showToast(
          `✨ Đã phân bổ Ma trận đủ ${fmt(stAfter.totalPoints)}đ (${fmt(stAfter.levelPercents.biet)}% Biết – ${fmt(stAfter.levelPercents.hieu)}% Hiểu – ${fmt(stAfter.levelPercents.vd)}% VD) cho ${(profile.matrixRows || []).length} bài học!`,
          'success'
        );
        render(container);
      });
    }

    const btnPruneOffSem = container.querySelector('#btnMatrixPruneOffSem');
    if (btnPruneOffSem && offSemesterRows.length > 0) {
      btnPruneOffSem.addEventListener('click', () => {
        ExamApp.Store.pushProfileSnapshot(profile, `Gỡ bài ngoài ${targetSemLabel}`);
        const offSet = new Set(offSemesterRows.map(r => r.unitId || r.id));
        profile.matrixRows = (profile.matrixRows || []).filter(r => !offSet.has(r.unitId || r.id));
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        ExamApp.App.showToast(`Đã gỡ ${offSemesterRows.length} bài học ngoài ${targetSemLabel} khỏi Ma trận!`, 'success');
        render(container);
      });
    }

    const btnUndo = container.querySelector('#btnMatrixUndo');
    if (btnUndo) {
      btnUndo.addEventListener('click', () => {
        const res = ExamApp.Store.undoProfileChange(profile);
        if (res) {
          ExamApp.App.showToast(`↩ Đã hoàn tác: ${res.label}`, 'info');
          ExamApp.App.refreshHeader();
          render(container);
        }
      });
    }
    const btnRedo = container.querySelector('#btnMatrixRedo');
    if (btnRedo) {
      btnRedo.addEventListener('click', () => {
        const res = ExamApp.Store.redoProfileChange(profile);
        if (res) {
          ExamApp.App.showToast(`↪ Đã làm lại: ${res.label}`, 'info');
          ExamApp.App.refreshHeader();
          render(container);
        }
      });
    }

    container.querySelector('#btnMatrixImport').addEventListener('click', async () => {
      try {
        if (ExamApp.LazyLoader) await ExamApp.LazyLoader.ensureGroup('importer');
        if (ExamApp.UI && ExamApp.UI.Importer) ExamApp.UI.Importer.openModal();
      } catch (err) {
        ExamApp.App.showToast('Không tải được mô-đun Nhập đề: ' + (err && err.message ? err.message : err), 'error');
      }
    });
    container.querySelector('#btnPickUnits').addEventListener('click', () => {
      ExamApp.Store.pushProfileSnapshot(profile, 'Chọn chủ đề/đơn vị Ma trận');
      openAddUnitsModal(profile, () => render(container));
    });

    const btnQuickRebal = container.querySelector('#btnQuickRebalanceRatio');
    if (btnQuickRebal) {
      btnQuickRebal.addEventListener('click', () => {
        ExamApp.Store.pushProfileSnapshot(profile, `Cân chỉnh đúng tỉ lệ ${guide.target.biet}–${guide.target.hieu}–${guide.target.vd}%`);
        if (!profile.matrixRows || profile.matrixRows.length === 0) {
          if (typeof ExamApp.Store.populateDefaultMatrixRows === 'function') {
            ExamApp.Store.populateDefaultMatrixRows(profile, { distribute: true, forceDistribute: true });
          }
        } else {
          const curWeights = {};
          const avgRowPts = Math.max(0.25, (stats.totalPoints || 10) / profile.matrixRows.length);
          profile.matrixRows.forEach((r, idx) => {
            const rp = (stats.rowStats[idx] && stats.rowStats[idx].rowPoints) || 0;
            if (rp > 0 && r.unitId) curWeights[r.unitId] = rp / avgRowPts;
          });
          const res = ExamApp.Store.autoDistributeMatrix(profile, { rowWeights: curWeights, dryRun: false });
          if (!res || !res.ok) {
            ExamApp.App.showToast((res && res.message) || 'Không thể cân chỉnh tỉ lệ Ma trận.', 'warn');
            return;
          }
          if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
            ExamApp.Store.syncSpecWithMatrixAndExam(profile);
          }
        }
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        const stNow = ExamApp.Store.computeMatrixStats(profile);
        ExamApp.App.showToast(
          `✨ Đã cân chỉnh Ma trận chuẩn ${fmt(stNow.totalPoints)}đ (${fmt(stNow.levelPercents.biet)}% Biết – ${fmt(stNow.levelPercents.hieu)}% Hiểu – ${fmt(stNow.levelPercents.vd)}% VD)!`,
          'success'
        );
        render(container);
      });
    }

    container.querySelector('#btnAutoDistribute').addEventListener('click', () => {
      ExamApp.Store.pushProfileSnapshot(profile, 'Phân bổ tự động Ma trận');
      openAutoDistributeModal(profile, () => {
        ExamApp.App.refreshHeader();
        render(container);
      });
    });

    container.querySelector('#btnExportMatrixQuick').addEventListener('click', async () => {
      try {
        if (ExamApp.LazyLoader) await ExamApp.LazyLoader.ensureGroup('export');
        ExamApp.DocxExport.exportMatrixDocx(profile);
        ExamApp.App.showToast('Đang tải file Word Phụ lục I (Ma trận)...', 'success');
      } catch (err) {
        ExamApp.App.showToast('Không tải được mô-đun Xuất Word: ' + (err && err.message ? err.message : err), 'error');
      }
    });

    container.querySelector('#btnNextToSpec').addEventListener('click', () => ExamApp.App.switchTab('spec'));

    container.querySelectorAll('.cell-input').forEach(inp => {
      inp.addEventListener('change', () => {
        ExamApp.Store.pushProfileSnapshot(profile, 'Chỉnh số câu trên Ma trận');
        const r = Number(inp.getAttribute('data-row'));
        const t = inp.getAttribute('data-type');
        const l = inp.getAttribute('data-level');
        const v = Math.max(0, parseInt(inp.value, 10) || 0);
        const nc = ExamApp.Store.normalizeCellCounts(profile.matrixRows[r].counts && profile.matrixRows[r].counts[t]);
        nc[l] = v;
        nc.vd = nc.vdt + nc.vdc;
        profile.matrixRows[r].counts = profile.matrixRows[r].counts || {};
        profile.matrixRows[r].counts[t] = nc;
        if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
          ExamApp.Store.syncSpecWithMatrixAndExam(profile);
        }
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        render(container);
      });
    });

    container.querySelectorAll('.essay-pt-input').forEach(inp => {
      inp.addEventListener('change', () => {
        ExamApp.Store.pushProfileSnapshot(profile, 'Chỉnh điểm Tự luận trên Ma trận');
        const r = Number(inp.getAttribute('data-row'));
        profile.matrixRows[r].essayPoints = Math.max(0, parseFloat(inp.value) || 0);
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        render(container);
      });
    });

    container.querySelectorAll('.editable-unit').forEach(el => {
      el.addEventListener('blur', () => {
        const r = Number(el.getAttribute('data-row'));
        profile.matrixRows[r].unitName = el.textContent.trim();
        ExamApp.Store.save();
      });
    });

    container.querySelectorAll('.btn-del-row').forEach(btn => {
      btn.addEventListener('click', () => {
        ExamApp.Store.pushProfileSnapshot(profile, 'Xóa dòng bài học khỏi Ma trận');
        const r = Number(btn.getAttribute('data-row'));
        profile.matrixRows.splice(r, 1);
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        render(container);
      });
    });

    const btnSyncExam = container.querySelector('#btnMatrixSyncToExamNow');
    if (btnSyncExam) {
      btnSyncExam.addEventListener('click', () => {
        if (ExamApp.Mixer && typeof ExamApp.Mixer.syncAssignedWithMatrix === 'function') {
          const bank = ExamApp.Store.getState().questionBank || [];
          ExamApp.Mixer.syncAssignedWithMatrix(profile, bank, { examSet: 'official' });
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          ExamApp.App.showToast('🔄 Đã đồng bộ Ma trận sang Đề gốc (Tab 4)!', 'success');
        }
        ExamApp.App.switchTab('exam');
      });
    }
    const btnJumpSpec = container.querySelector('#btnMatrixJumpSpec');
    if (btnJumpSpec) {
      btnJumpSpec.addEventListener('click', () => ExamApp.App.switchTab('spec'));
    }
  }

  function openAutoDistributeModal(profile, onApplied) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const fmt = ExamApp.Store.formatVnNum;
    if (!profile) return;
    if (!Array.isArray(profile.matrixRows) || profile.matrixRows.length === 0) {
      if (typeof ExamApp.Store.populateDefaultMatrixRows === 'function') {
        ExamApp.Store.populateDefaultMatrixRows(profile, { distribute: false });
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
      }
      if (!Array.isArray(profile.matrixRows) || profile.matrixRows.length === 0) {
        ExamApp.App.showToast('Chưa có bài học nào trong Ma trận. Hãy chọn bài học ở Tab 1 hoặc bấm "+ Chọn chủ đề/đơn vị".', 'warn');
        return;
      }
    }

    const m = profile.meta || {};
    const mt = ExamApp.Store.getMetaTargets(profile);
    const guide = ExamApp.Store.computeRatioGuidance(profile);

    let isRunning = false;
    let statusMsg = '';
    const initStats = ExamApp.Store.computeMatrixStats(profile);
    // Nếu Ma trận đang 0đ, tạo sẵn bản xem trước phân bổ 10,0đ để thầy/cô bấm "✅ Áp dụng" ngay trong 1 chạm
    let previewRes = (initStats.totalPoints || 0) <= 0.01
      ? ExamApp.Store.autoDistributeMatrix(profile, { dryRun: true })
      : null;
    if (previewRes && !previewRes.ok) previewRes = null;
    let webRefInfo = null;

    const sumRowCounts = (r, type) => {
      const nc = ExamApp.Store.normalizeCellCounts(r.counts && r.counts[type]);
      return nc.biet + nc.hieu + nc.vdt + nc.vdc;
    };

    const buildBodyHtml = () => {
      const rows = (profile && profile.matrixRows) || [];
      const chapterCount = new Set(rows.map(r => r.chapterId || r.chapterName)).size;
      const targetBaseSem = getTargetBaseSemester(profile);
      const targetSemLabel = targetBaseSem === 'hk1' ? 'Học kì I' : (targetBaseSem === 'hk2' ? 'Học kì II' : 'Cả năm');
      const offSemRows = targetBaseSem === 'all'
        ? []
        : rows.filter(r => {
            const rs = resolveRowSemester(profile, r);
            return rs !== 'all' && rs !== targetBaseSem;
          });
      const scopeChipsHtml = rows.map(r => {
        const rs = resolveRowSemester(profile, r);
        const isOff = targetBaseSem !== 'all' && rs !== 'all' && rs !== targetBaseSem;
        const semLbl = rs === 'hk1' ? 'HK I' : (rs === 'hk2' ? 'HK II' : '');
        return `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11.5px;border:1px solid ${isOff ? '#fca5a5' : '#cbd5e1'};background:${isOff ? '#fee2e2' : '#fff'};color:${isOff ? '#991b1b' : '#1e293b'};font-weight:${isOff ? '700' : '500'};">
          ${semLbl ? `<strong style="font-size:10.5px;color:${isOff ? '#b91c1c' : '#1d4ed8'};">[${semLbl}]</strong>` : ''}
          ${esc(r.unitName || r.chapterName)}
        </span>`;
      }).join('');

      const activeTypes = ExamApp.Store.getActiveTypes(profile, previewRes ? previewRes.stats : null);
      let previewHtml = `<div style="padding:16px;text-align:center;color:#475569;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
        Bấm <strong>🌐 AI tra cứu đề các trường trên Internet &amp; gợi ý ma trận</strong> để AI tìm hiểu đề kiểm tra thực tế trên web theo đúng Môn – Lớp – Kì thi rồi phân bổ đều toàn bộ <strong>${rows.length}</strong> bài học đã chọn, hoặc bấm <strong>⚡ Rải đều tự động nhanh (Offline)</strong>.
      </div>`;

      if (previewRes && previewRes.ok) {
        const st = previewRes.stats;
        const pRows = previewRes.rows || [];
        const refBlock = webRefInfo ? `
          <div style="padding:10px 12px;background:#f0fdf4;border:1px solid #86efac;border-radius:6px;margin-bottom:10px;font-size:12.5px;">
            <div style="font-weight:700;color:#166534;margin-bottom:4px;">🌐 Tổng hợp tham khảo từ đề kiểm tra các trường trên Internet</div>
            ${webRefInfo.webSummary ? `<div style="color:#14532d;line-height:1.45;">${esc(webRefInfo.webSummary)}</div>` : ''}
            ${Array.isArray(webRefInfo.referenceNotes) && webRefInfo.referenceNotes.length > 0 ? `
              <ul style="margin:5px 0 0 18px;padding:0;color:#166534;">
                ${webRefInfo.referenceNotes.map(n => `<li>${esc(n)}</li>`).join('')}
              </ul>
            ` : ''}
            ${Array.isArray(webRefInfo.sources) && webRefInfo.sources.length > 0 ? `
              <div style="margin-top:6px;padding-top:5px;border-top:1px dashed #86efac;font-size:12px;">
                <strong>Nguồn tham khảo web:</strong>
                ${webRefInfo.sources.slice(0, 5).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="margin-left:8px;color:#1d4ed8;text-decoration:underline;">🔗 ${esc(s.title)}</a>`).join('')}
              </div>
            ` : ''}
          </div>
        ` : '';

        previewHtml = `
          ${refBlock}
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;background:#eff6ff;border:1px solid #93c5fd;border-radius:6px;margin-bottom:8px;font-size:12.5px;">
            <div>
              <strong>Phủ ${previewRes.coveredRows}/${previewRes.totalRows} bài học đã chọn</strong>
              ${previewRes.emptyRows === 0 ? '<span class="badge badge-biet" style="margin-left:6px;">✓ 100% bài có câu hỏi</span>' : `<span class="badge badge-hieu" style="margin-left:6px;">${previewRes.emptyRows} bài chưa có câu (do tổng câu ít hơn số bài)</span>`}
            </div>
            <div>
              <strong>Tổng ${fmt(st.totalPoints, 2)}đ</strong> ·
              Biết <strong>${fmt(st.levelPercents.biet)}%</strong> –
              Hiểu <strong>${fmt(st.levelPercents.hieu)}%</strong> –
              VD <strong>${fmt(st.levelPercents.vd)}%</strong>
            </div>
          </div>
          <div class="table-scroll" style="max-height:290px;overflow-y:auto;">
            <table class="cv-table" style="min-width:680px;font-size:12px;">
              <thead>
                <tr>
                  <th style="width:36px;">TT</th>
                  <th>Chương / Chủ đề</th>
                  <th>Bài học / Đơn vị kiến thức</th>
                  ${activeTypes.includes('mcq') ? '<th style="width:54px;">NLC</th>' : ''}
                  ${activeTypes.includes('tf') ? '<th style="width:62px;">Đ/S (ý)</th>' : ''}
                  ${activeTypes.includes('short') ? '<th style="width:54px;">TLN</th>' : ''}
                  ${activeTypes.includes('essay') ? '<th style="width:54px;">TL</th>' : ''}
                  <th style="width:78px;">Điểm (%)</th>
                </tr>
              </thead>
              <tbody>
                ${pRows.map((r, i) => {
                  const rs = st.rowStats[i] || { rowPoints: 0, percent: 0 };
                  return `<tr>
                    <td style="text-align:center;">${i + 1}</td>
                    <td>${esc(r.chapterName)}</td>
                    <td>${esc(r.unitName)}</td>
                    ${activeTypes.includes('mcq') ? `<td style="text-align:center;">${sumRowCounts(r, 'mcq') || '0'}</td>` : ''}
                    ${activeTypes.includes('tf') ? `<td style="text-align:center;">${sumRowCounts(r, 'tf') || '0'}</td>` : ''}
                    ${activeTypes.includes('short') ? `<td style="text-align:center;">${sumRowCounts(r, 'short') || '0'}</td>` : ''}
                    ${activeTypes.includes('essay') ? `<td style="text-align:center;">${sumRowCounts(r, 'essay') || '0'}</td>` : ''}
                    <td style="text-align:center;font-weight:700;">${fmt(rs.rowPoints, 2)}đ (${fmt(rs.percent, 0)}%)</td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        `;
      }

      return `
        <div style="padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:10px;font-size:12.5px;">
          <div>
            <strong>Phạm vi nội dung kiểm tra sẽ gửi cho AI:</strong> ${rows.length} bài học thuộc ${chapterCount} chương ·
            Môn <strong>${ExamApp.Presets.getSubjectName(m.subject)}</strong> Lớp <strong>${m.grade}</strong> · ${esc(m.examType || '')}
          </div>
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:5px;">
            ${scopeChipsHtml}
          </div>
          ${offSemRows.length > 0 ? `
          <div id="modalOffSemWarn" style="margin-top:8px;padding:8px 10px;background:#fef2f2;border:1px solid #fca5a5;border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;color:#991b1b;font-size:12px;">
            <span><strong>⚠️ Cảnh báo lệch học kì:</strong> Có <strong>${offSemRows.length}</strong> bài ngoài <strong>${targetSemLabel}</strong> (tô đỏ ở trên). Hãy gỡ trước khi gọi AI!</span>
            <button type="button" class="btn btn-xs btn-danger" id="btnModalPruneOffSem">🧹 Gỡ ${offSemRows.length} bài ngoài ${targetSemLabel} ngay</button>
          </div>` : ''}
          <div style="margin-top:6px;color:#475569;">
            Cấu trúc Tab 1: NLC <strong>${mt.mcqCount}</strong> câu · Đúng–Sai <strong>${mt.tfCount}</strong> câu (${mt.tfCount * 4} ý) · TL ngắn <strong>${mt.shortCount}</strong> câu · Tự luận <strong>${mt.essayCount}</strong> câu ·
            Mục tiêu: <strong>${guide.target.biet}% – ${guide.target.hieu}% – ${guide.target.vd}%</strong>
          </div>
        </div>

        ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('matrixAiSuggestBar') : ''}

        <div class="btn-group" style="margin-bottom:10px;">
          <button type="button" class="btn btn-primary btn-sm" id="btnMatrixAiWebSuggest" ${isRunning || rows.length === 0 ? 'disabled' : ''}>🌐 AI tra cứu đề các trường trên Internet &amp; gợi ý ma trận</button>
          <button type="button" class="btn btn-soft btn-sm" id="btnMatrixOfflineEven" ${isRunning || rows.length === 0 ? 'disabled' : ''}>⚡ Rải đều tự động nhanh (Offline)</button>
        </div>

        ${statusMsg ? `<div style="margin-bottom:8px;padding:7px 10px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:12.5px;color:#92400e;">${esc(statusMsg)}</div>` : ''}
        ${previewHtml}
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-success btn-sm" id="btnApplyMatrixPreview" disabled>✅ Áp dụng ma trận này</button>
    `;

    const bindEvents = (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'matrixAiSuggestBar');
      }
      const applyBtn = modal.querySelector('#btnApplyMatrixPreview');
      if (applyBtn) {
        applyBtn.disabled = !previewRes || !previewRes.ok || isRunning;
      }

      const btnModalPrune = modal.querySelector('#btnModalPruneOffSem');
      if (btnModalPrune) {
        btnModalPrune.addEventListener('click', () => {
          const targetBaseSem = getTargetBaseSemester(profile);
          const targetSemLabel = targetBaseSem === 'hk1' ? 'Học kì I' : (targetBaseSem === 'hk2' ? 'Học kì II' : 'Cả năm');
          const beforeCnt = (profile.matrixRows || []).length;
          profile.matrixRows = (profile.matrixRows || []).filter(r => {
            const rs = resolveRowSemester(profile, r);
            return targetBaseSem === 'all' || rs === 'all' || rs === targetBaseSem;
          });
          const removed = beforeCnt - profile.matrixRows.length;
          previewRes = null;
          webRefInfo = null;
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          if (typeof onApplied === 'function') onApplied();
          ExamApp.App.showToast(`Đã gỡ ${removed} bài ngoài ${targetSemLabel}!`, 'success');
          refresh(modal);
        });
      }

      modal.querySelector('#btnMatrixOfflineEven').addEventListener('click', () => {
        webRefInfo = null;
        statusMsg = '';
        previewRes = ExamApp.Store.autoDistributeMatrix(profile, { dryRun: true });
        if (!previewRes.ok) {
          ExamApp.App.showToast(previewRes.message, 'warn');
        }
        refresh(modal);
      });

      modal.querySelector('#btnMatrixAiWebSuggest').addEventListener('click', () => {
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          isRunning = true;
          const curLen = (profile.matrixRows || []).length;
          statusMsg = `AI đang tìm kiếm tham khảo đề kiểm tra ${ExamApp.Presets.getSubjectName(m.subject)} lớp ${m.grade} (bộ SGK Kết nối tri thức) của các trường trên Internet và phân bổ đều ${curLen} bài học...`;
          refresh(modal);
          try {
            const { suggestion, grounding } = await ExamApp.GeminiAI.suggestMatrixFromWebWithAI(profile);
            previewRes = ExamApp.Store.applyAiMatrixSuggestion(profile, suggestion, { dryRun: true });
            webRefInfo = {
              webSummary: suggestion.webSummary || '',
              referenceNotes: Array.isArray(suggestion.referenceNotes) ? suggestion.referenceNotes : [],
              sources: (grounding && Array.isArray(grounding.sources)) ? grounding.sources : [],
              queries: (grounding && Array.isArray(grounding.queries)) ? grounding.queries : [],
              createdAt: new Date().toISOString()
            };
            statusMsg = '';
            if (!previewRes.ok) {
              ExamApp.App.showToast(previewRes.message, 'warn');
            }
          } catch (err) {
            statusMsg = '';
            ExamApp.App.showToast(err.message, 'error');
          } finally {
            isRunning = false;
            refresh(modal);
          }
        });
      });

      if (applyBtn) {
        applyBtn.addEventListener('click', () => {
          if (!previewRes || !previewRes.ok) return;
          profile.matrixRows = ExamApp.Store.clone(previewRes.rows);
          if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
            ExamApp.Store.syncSpecWithMatrixAndExam(profile);
          }
          if (webRefInfo) {
            profile.lastMatrixWebRef = webRefInfo;
          } else {
            delete profile.lastMatrixWebRef;
          }
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          ExamApp.App.closeModal();
          ExamApp.App.showToast(
            `Đã phân bổ đều ${previewRes.coveredRows}/${previewRes.totalRows} bài học: ${fmt(previewRes.stats.levelPercents.biet)}% Biết – ${fmt(previewRes.stats.levelPercents.hieu)}% Hiểu – ${fmt(previewRes.stats.levelPercents.vd)}% Vận dụng.`,
            'success'
          );
          if (typeof onApplied === 'function') onApplied();
        });
      }
    };

    const refresh = (modal) => {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    };

    ExamApp.App.openModal(
      '✨ Gợi ý phân bổ Ma trận (Tham khảo đề Internet & Rải đều bài học)',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  ExamApp.UI.Matrix = { render, openAutoDistributeModal };
})();
