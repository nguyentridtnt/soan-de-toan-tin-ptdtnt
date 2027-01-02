window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  function openCompetencyHandbookModal(subject) {
    const comps = ExamApp.Presets.getCompetenciesBySubject(subject);
    const verbs = ExamApp.Presets.THINKING_VERBS;
    const esc = ExamApp.MathRenderer.escapeHtml;

    const html = `
      <h4 style="margin-top:0;color:#0f294a;">1. Bảng mã Năng lực đặc thù (Môn ${ExamApp.Presets.getSubjectName(subject)} – Chương trình GDPT 2018 / Thông tư 32/2018)</h4>
      ${comps.map(c => `
        <div class="q-card">
          <div><span class="badge badge-comp">${esc(c.code)}</span> <strong>${esc(c.name)}</strong></div>
          <div style="font-size:12.5px;color:#475569;margin:4px 0;">${esc(c.shortNote)}</div>
          <ul style="margin:4px 0 0 18px;padding:0;font-size:12px;">
            ${c.indicators.map(ind => `<li>${esc(ind)}</li>`).join('')}
          </ul>
        </div>
      `).join('')}

      <h4 style="color:#0f294a;">2. Động từ mô tả 3 mức độ tư duy chuẩn Công văn 7991</h4>
      <table class="cv-table" style="min-width:100%;">
        <thead><tr><th>Mức độ</th><th>Ý nghĩa</th><th>Động từ nên dùng</th><th>Lưu ý</th></tr></thead>
        <tbody>
          ${verbs.map(v => `<tr>
            <td style="font-weight:700;text-align:center;">${esc(v.level)}</td>
            <td>${esc(v.meaning)}</td>
            <td>${esc(v.verbs)}</td>
            <td style="color:#b45309;">${esc(v.avoid)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    `;
    ExamApp.App.openModal('Sổ tay tra cứu Năng lực & Động từ đặc tả (CV 7991 – CV 1760)', html, '<button class="btn btn-primary" onclick="ExamApp.App.closeModal()">Đóng</button>');
  }

  function render(container) {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    let dirty = Boolean(ExamApp.Store.pruneInvalidMatrixRows(profile));
    if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
      const syncRes = ExamApp.Store.syncSpecWithMatrixAndExam(profile, { syncCompFromExam: false });
      if (syncRes && (syncRes.filledYccd > 0 || syncRes.updatedComp > 0 || syncRes.cleanedComp > 0)) dirty = true;
    }
    if (dirty) {
      ExamApp.Store.save();
    }
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const comps = ExamApp.Presets.getCompetenciesBySubject(m.subject);
    const compOpts = comps.map(c => c.code);

    const activeTypes = ExamApp.Store.getActiveTypes(profile, stats);
    const tnTypes = activeTypes.filter(t => t !== 'essay');
    const hasEssay = activeTypes.includes('essay');
    const typeLabelMap = {
      mcq: 'Nhiều lựa chọn',
      tf: '“Đúng – Sai” (ý)',
      short: 'Trả lời ngắn'
    };
    const evalColSpan = activeTypes.length * 3;
    const totalSpecCols = 4 + evalColSpan;

    // Chỉ hiển thị trong Bảng đặc tả những chủ đề/bài học đã phân bổ ít nhất 1 câu hỏi
    const activeEntries = (profile.matrixRows || [])
      .map((row, origIdx) => ({ row, origIdx, rs: stats.rowStats[origIdx] }))
      .filter(e => e.rs && (e.rs.totalsByLevel.biet + e.rs.totalsByLevel.hieu + e.rs.totalsByLevel.vd) > 0);
    const hiddenZeroCount = (profile.matrixRows || []).length - activeEntries.length;

    const chapSpans = [];
    for (let i = 0; i < activeEntries.length; i++) {
      if (i > 0 && activeEntries[i].row.chapterName === activeEntries[i - 1].row.chapterName) {
        chapSpans.push(0);
      } else {
        let span = 1;
        for (let j = i + 1; j < activeEntries.length; j++) {
          if (activeEntries[j].row.chapterName === activeEntries[i].row.chapterName) span++;
          else break;
        }
        chapSpans.push(span);
      }
    }

    let chapNum = 0;
    const bodyRowsHtml = activeEntries.map((entry, idx) => {
      const { row, origIdx, rs } = entry;
      const span = chapSpans[idx];
      if (span > 0) chapNum++;

      const makeSpecCell = (type, level) => {
        const nums = rs.cellNumbers[`${type}-${level}`] || [];
        if (nums.length === 0) return '<td class="spec-cell"></td>';
        const key = `${type}-${level}`;
        const curComp = (row.compCodes && row.compCodes[key]) || ExamApp.Presets.getDefaultCompCode(m.subject);
        return `<td class="spec-cell">
          <div><span class="spec-code-tag">${esc(nums.join(', '))}</span></div>
          <select class="form-control spec-comp-sel" data-row="${origIdx}" data-key="${key}" style="padding:2px 3px;font-size:11px;margin-top:3px;">
            ${compOpts.map(code => `<option value="${code}" ${curComp === code ? 'selected' : ''}>${code}</option>`).join('')}
          </select>
        </td>`;
      };

      const y = row.yccd || { biet: '', hieu: '', vd: '' };
      return `<tr>
        ${span > 0 ? `<td class="col-tt" rowspan="${span}">${chapNum}</td>` : ''}
        ${span > 0 ? `<td class="col-chap" rowspan="${span}">${esc(row.chapterName)}</td>` : ''}
        <td class="col-unit">
          <strong>${esc(row.unitName)}</strong>
          <div class="btn-group" style="margin-top:6px;">
            <button class="btn btn-xs btn-outline btn-fill-yccd" data-row="${origIdx}">Nạp YCCĐ chuẩn</button>
            <button class="btn btn-xs btn-soft btn-ai-yccd" data-row="${origIdx}">AI gợi ý</button>
          </div>
        </td>
        <td class="col-yccd">
          <div class="yccd-block">
            ${rs.totalsByLevel.biet > 0 ? `<div><span class="yccd-level-label">Biết:</span><textarea class="form-control yccd-inp" data-row="${origIdx}" data-level="biet" rows="2" style="font-size:12px;margin:2px 0 6px;">${esc(y.biet || '')}</textarea></div>` : ''}
            ${rs.totalsByLevel.hieu > 0 ? `<div><span class="yccd-level-label">Hiểu:</span><textarea class="form-control yccd-inp" data-row="${origIdx}" data-level="hieu" rows="2" style="font-size:12px;margin:2px 0 6px;">${esc(y.hieu || '')}</textarea></div>` : ''}
            ${rs.totalsByLevel.vd > 0 ? `<div><span class="yccd-level-label">Vận dụng:</span><textarea class="form-control yccd-inp" data-row="${origIdx}" data-level="vd" rows="2" style="font-size:12px;margin:2px 0;">${esc(y.vd || '')}</textarea></div>` : ''}
          </div>
        </td>
        ${activeTypes.map(t => `${makeSpecCell(t, 'biet')}${makeSpecCell(t, 'hieu')}${makeSpecCell(t, 'vd')}`).join('')}
      </tr>`;
    }).join('');

    const levelSubHeaders = activeTypes.map(() => '<th>Biết</th><th>Hiểu</th><th>Vận dụng</th>').join('');
    const theadHtml = tnTypes.length > 0 ? `
      <tr>
        <th rowspan="4" class="col-tt">TT</th>
        <th rowspan="4" class="col-chap">Chủ đề/Chương</th>
        <th rowspan="4" class="col-unit">Nội dung/đơn vị kiến thức</th>
        <th rowspan="4" class="col-yccd">Yêu cầu cần đạt</th>
        <th colspan="${evalColSpan}">Số câu hỏi ở các mức độ đánh giá</th>
      </tr>
      <tr>
        <th colspan="${tnTypes.length * 3}">Trắc nghiệm khách quan</th>
        ${hasEssay ? '<th colspan="3" rowspan="2">Tự luận</th>' : ''}
      </tr>
      <tr>
        ${tnTypes.map(t => `<th colspan="3">${typeLabelMap[t]}</th>`).join('')}
      </tr>
      <tr>
        ${levelSubHeaders}
      </tr>
    ` : `
      <tr>
        <th rowspan="3" class="col-tt">TT</th>
        <th rowspan="3" class="col-chap">Chủ đề/Chương</th>
        <th rowspan="3" class="col-unit">Nội dung/đơn vị kiến thức</th>
        <th rowspan="3" class="col-yccd">Yêu cầu cần đạt</th>
        <th colspan="3">Số câu hỏi ở các mức độ đánh giá</th>
      </tr>
      <tr>
        <th colspan="3">Tự luận</th>
      </tr>
      <tr>
        ${levelSubHeaders}
      </tr>
    `;

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Phụ lục II – Bảng đặc tả đề kiểm tra (chuẩn CV 7991 & CV 1760)</h3>
            <p class="card-subtitle">Tự động lọc đúng các chủ đề và mức độ có câu hỏi từ Ma trận. ${hiddenZeroCount > 0 ? `<strong>Đã ẩn ${hiddenZeroCount} bài chưa phân bổ câu hỏi.</strong>` : ''}</p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-outline btn-sm" id="btnBackToMatrixTop">← Trở về Ma trận</button>
            <button class="btn btn-outline btn-sm" id="btnOpenHandbook">Sổ tay Năng lực & Động từ</button>
            <button class="btn btn-soft btn-sm" id="btnFillAllYccd">Nạp YCCĐ chuẩn cho tất cả dòng</button>
          </div>
        </div>

        ${(() => {
          const missingYccd = activeRowInfos.filter(({ row, rs }) => {
            const y = row.yccd || {};
            return (rs.totalsByLevel.biet > 0 && !String(y.biet || '').trim())
              || (rs.totalsByLevel.hieu > 0 && !String(y.hieu || '').trim())
              || (rs.totalsByLevel.vd > 0 && !String(y.vd || '').trim());
          }).length;
          if (missingYccd === 0) return '';
          return `<div class="u-sync-banner is-warn">
            <span>⚠️ <strong>Liên kết Đặc tả ↔ Đề gốc:</strong> Còn <strong>${missingYccd} dòng bài học</strong> chưa điền đủ Yêu cầu cần đạt (YCCĐ) theo các mức độ trong Ma trận.</span>
            <button type="button" class="btn btn-xs btn-warning" id="btnSpecQuickFillBanner">⚡ Tự nạp YCCĐ chuẩn ngay</button>
          </div>`;
        })()}

        <div class="table-scroll">
          <table class="cv-table">
            <thead>
              ${theadHtml}
            </thead>
            <tbody>
              ${bodyRowsHtml || `<tr><td colspan="${totalSpecCols}" style="text-align:center;padding:24px;color:#64748b;">Chưa có chủ đề/bài học nào được phân bổ câu hỏi ở Ma trận (Bước 2). Hãy chọn bài học và nhập số câu để Bảng đặc tả hiển thị tương ứng.</td></tr>`}
              <tr class="summary-row">
                <td colspan="4">Tổng số câu</td>
                ${activeTypes.map(t => `<td>${stats.colCounts[`${t}-biet`] || 0}</td><td>${stats.colCounts[`${t}-hieu`] || 0}</td><td>${stats.colCounts[`${t}-vd`] || 0}</td>`).join('')}
              </tr>
              <tr class="summary-row">
                <td colspan="4">Tổng số điểm</td>
                ${activeTypes.map(t => `<td colspan="3">${fmt(stats.typePoints[t], 2)}</td>`).join('')}
              </tr>
              <tr class="summary-row">
                <td colspan="4">Tỉ lệ %</td>
                ${activeTypes.map(t => `<td colspan="3">${fmt(stats.typePercents[t])}%</td>`).join('')}
              </tr>
            </tbody>
          </table>
        </div>
        <div style="margin-top:10px;font-size:12px;color:#475569;">
          <strong>Ghi chú mã năng lực:</strong> ${comps.map(c => `<strong>${c.code}</strong>: ${c.name}`).join(' | ')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline" id="btnBackToMatrixBottom">← Trở về Bước 2: Ma trận</button>
          <div class="btn-group">
            <button class="btn btn-success" id="btnExportSpecQuick">Xuất Word Đặc tả</button>
            <button class="btn btn-primary" id="btnNextToExam">Sang Bước 4: Đề gốc &amp; Trộn mã đề →</button>
          </div>
        </div>
      </div>
    `;

    const backToMatrix = () => ExamApp.App.switchTab('matrix');
    const btnBackTop = container.querySelector('#btnBackToMatrixTop');
    if (btnBackTop) btnBackTop.addEventListener('click', backToMatrix);
    const btnBackBottom = container.querySelector('#btnBackToMatrixBottom');
    if (btnBackBottom) btnBackBottom.addEventListener('click', backToMatrix);

    container.querySelector('#btnOpenHandbook').addEventListener('click', () => openCompetencyHandbookModal(m.subject));

    container.querySelector('#btnExportSpecQuick').addEventListener('click', async () => {
      try {
        if (ExamApp.LazyLoader) await ExamApp.LazyLoader.ensureGroup('export');
        ExamApp.DocxExport.exportSpecDocx(profile);
        ExamApp.App.showToast('Đang tải file Word Phụ lục II (Bảng đặc tả)...', 'success');
      } catch (err) {
        ExamApp.App.showToast('Không tải được mô-đun Xuất Word: ' + (err && err.message ? err.message : err), 'error');
      }
    });

    container.querySelector('#btnNextToExam').addEventListener('click', () => ExamApp.App.switchTab('exam'));

    function fillRowFromCurriculum(rowIdx) {
      const row = profile.matrixRows[rowIdx];
      const chapters = ExamApp.Store.getCurriculumForProfile(profile);
      let found = null;
      chapters.forEach(c => c.units.forEach(u => { if (u.id === row.unitId) found = u; }));
      if (!found || !found.yccd) return false;
      row.yccd = {
        biet: (found.yccd.biet || []).map(s => '- ' + s).join('\n'),
        hieu: (found.yccd.hieu || []).map(s => '- ' + s).join('\n'),
        vd: (found.yccd.vd || []).map(s => '- ' + s).join('\n')
      };
      return true;
    }

    const runFillAllYccd = () => {
      let cnt = 0;
      profile.matrixRows.forEach((_, idx) => { if (fillRowFromCurriculum(idx)) cnt++; });
      ExamApp.Store.save();
      ExamApp.App.showToast(`Đã nạp YCCĐ chuẩn cho ${cnt} đơn vị kiến thức.`, 'success');
      render(container);
    };
    container.querySelector('#btnFillAllYccd').addEventListener('click', runFillAllYccd);
    const btnBannerFill = container.querySelector('#btnSpecQuickFillBanner');
    if (btnBannerFill) btnBannerFill.addEventListener('click', runFillAllYccd);

    container.querySelectorAll('.btn-fill-yccd').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-row'));
        if (fillRowFromCurriculum(idx)) {
          ExamApp.Store.save();
          ExamApp.App.showToast('Đã nạp YCCĐ chuẩn.', 'success');
          render(container);
        } else {
          ExamApp.App.showToast('Đơn vị tùy chỉnh không có sẵn YCCĐ mẫu; thầy có thể dùng "AI gợi ý".', 'warn');
        }
      });
    });

    container.querySelectorAll('.btn-ai-yccd').forEach(btn => {
      btn.addEventListener('click', () => {
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          const idx = Number(btn.getAttribute('data-row'));
          const row = profile.matrixRows[idx];
          btn.disabled = true;
          btn.textContent = 'Đang tạo...';
          try {
            const res = await ExamApp.GeminiAI.suggestYccdAndCompetency(profile, row);
            row.yccd = {
              biet: res.biet || '',
              hieu: res.hieu || '',
              vd: res.vd || ''
            };
            ExamApp.Store.save();
            ExamApp.App.showToast('AI đã gợi ý xong YCCĐ chuẩn 3 mức.', 'success');
            render(container);
          } catch (err) {
            ExamApp.App.showToast(err.message, 'error');
            btn.disabled = false;
            btn.textContent = 'AI gợi ý';
          }
        });
      });
    });

    container.querySelectorAll('.yccd-inp').forEach(ta => {
      ta.addEventListener('change', () => {
        const idx = Number(ta.getAttribute('data-row'));
        const lv = ta.getAttribute('data-level');
        profile.matrixRows[idx].yccd = profile.matrixRows[idx].yccd || {};
        profile.matrixRows[idx].yccd[lv] = ta.value;
        ExamApp.Store.save();
      });
    });

    container.querySelectorAll('.spec-comp-sel').forEach(sel => {
      sel.addEventListener('change', () => {
        const idx = Number(sel.getAttribute('data-row'));
        const key = sel.getAttribute('data-key');
        profile.matrixRows[idx].compCodes = profile.matrixRows[idx].compCodes || {};
        profile.matrixRows[idx].compCodes[key] = sel.value;
        ExamApp.Store.save();
      });
    });
  }

  ExamApp.UI.Spec = { render };
})();
