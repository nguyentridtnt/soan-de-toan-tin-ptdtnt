window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  function fmtNum(n) {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return v === 0 ? '' : String(v);
  }

  function fmtPts(n) {
    const v = Math.round((Number(n) || 0) * 100) / 100;
    return v.toFixed(2).replace('.', ',');
  }

  function semLabel(sem) {
    if (sem === 'hk1') return 'Học kì I';
    if (sem === 'hk2') return 'Học kì II';
    return 'Cả năm (HK I & HK II)';
  }

  function buildProposedMatrixHtml(proposal, esc) {
    if (!proposal || !Array.isArray(proposal.matrixRows) || proposal.matrixRows.length === 0) {
      return '<div style="padding:18px;text-align:center;color:#64748b;">Chưa có dữ liệu câu hỏi để dựng Ma trận đề xuất.</div>';
    }
    const rows = proposal.matrixRows;
    const w = proposal.weights || { mcq: 0.25, tf: 0.25, short: 0.5 };
    const totalPts = proposal.totalPoints || 0;

    // Nhóm theo chapterId để gộp ô Chương (rowspan)
    const chapterGroups = [];
    rows.forEach(r => {
      const last = chapterGroups[chapterGroups.length - 1];
      if (last && last.chapterId === r.chapterId) {
        last.rows.push(r);
      } else {
        chapterGroups.push({ chapterId: r.chapterId, chapterName: r.chapterName, rows: [r] });
      }
    });

    const totals = {
      mcq: { biet: 0, hieu: 0, vd: 0 },
      tf: { biet: 0, hieu: 0, vd: 0 },
      short: { biet: 0, hieu: 0, vd: 0 },
      essay: { biet: 0, hieu: 0, vd: 0 },
      lv: { biet: 0, hieu: 0, vd: 0 },
      pts: 0
    };

    let rowIdx = 0;
    const bodyRowsHtml = chapterGroups.map(grp => {
      return grp.rows.map((r, gi) => {
        rowIdx++;
        const c = r.counts;
        const sumLv = (lv) => (c.mcq[lv] || 0) + (c.tf[lv] || 0) + (c.short[lv] || 0) + (c.essay[lv] || 0);
        const rB = sumLv('biet');
        const rH = sumLv('hieu');
        const rV = sumLv('vd');
        const rPts = ExamApp.Store.round2(
          (c.mcq.biet + c.mcq.hieu + c.mcq.vd) * w.mcq +
          (c.tf.biet + c.tf.hieu + c.tf.vd) * w.tf +
          (c.short.biet + c.short.hieu + c.short.vd) * w.short +
          (Number(r.essayPoints) || 0)
        );
        const rPct = totalPts > 0 ? Math.round((rPts / totalPts) * 100) : 0;

        ['biet', 'hieu', 'vd'].forEach(lv => {
          totals.mcq[lv] += c.mcq[lv] || 0;
          totals.tf[lv] += c.tf[lv] || 0;
          totals.short[lv] += c.short[lv] || 0;
          totals.essay[lv] += c.essay[lv] || 0;
        });
        totals.lv.biet += rB;
        totals.lv.hieu += rH;
        totals.lv.vd += rV;
        totals.pts = ExamApp.Store.round2(totals.pts + rPts);

        return `
          <tr>
            <td style="text-align:center;font-weight:600;">${rowIdx}</td>
            ${gi === 0 ? `<td rowspan="${grp.rows.length}" style="font-weight:600;background:#f8fafc;vertical-align:top;">${esc(grp.chapterName)}</td>` : ''}
            <td>${esc(r.unitName)}</td>
            <td style="text-align:center;">${fmtNum(c.mcq.biet)}</td>
            <td style="text-align:center;">${fmtNum(c.mcq.hieu)}</td>
            <td style="text-align:center;">${fmtNum(c.mcq.vd)}</td>
            <td style="text-align:center;">${fmtNum(c.tf.biet)}</td>
            <td style="text-align:center;">${fmtNum(c.tf.hieu)}</td>
            <td style="text-align:center;">${fmtNum(c.tf.vd)}</td>
            <td style="text-align:center;">${fmtNum(c.short.biet)}</td>
            <td style="text-align:center;">${fmtNum(c.short.hieu)}</td>
            <td style="text-align:center;">${fmtNum(c.short.vd)}</td>
            <td style="text-align:center;">${fmtNum(c.essay.biet)}</td>
            <td style="text-align:center;">${fmtNum(c.essay.hieu)}</td>
            <td style="text-align:center;">${fmtNum(c.essay.vd)}</td>
            <td style="text-align:center;font-weight:600;background:#f0fdf4;">${fmtNum(rB)}</td>
            <td style="text-align:center;font-weight:600;background:#eff6ff;">${fmtNum(rH)}</td>
            <td style="text-align:center;font-weight:600;background:#fefce8;">${fmtNum(rV)}</td>
            <td style="text-align:center;font-weight:700;color:#0f294a;">${fmtPts(rPts)}</td>
            <td style="text-align:center;font-weight:600;">${rPct}%</td>
          </tr>
        `;
      }).join('');
    }).join('');

    const pct = proposal.byLevelPct || { biet: 0, hieu: 0, vd: 0 };
    const lvPts = proposal.byLevelPts || { biet: 0, hieu: 0, vd: 0 };

    return `
      <div style="font-size:12px;color:#334155;margin-bottom:8px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;background:#f8fafc;padding:8px 10px;border-radius:6px;border:1px solid #e2e8f0;">
        <span>📐 <strong>Thang điểm tự động khớp đề:</strong> NLC <strong>${fmtPts(w.mcq)}đ</strong>/câu · Đúng–Sai <strong>${fmtPts(w.tf)}đ</strong>/ý · TLN <strong>${fmtPts(w.short)}đ</strong>/câu${proposal.targets.essayCount > 0 ? ` · Tự luận <strong>${fmtPts(proposal.byTypePts.essay)}đ</strong>` : ''}</span>
        <span>🎯 <strong>Tỷ lệ nhận thức:</strong> Biết <strong>${pct.biet}%</strong> (${fmtPts(lvPts.biet)}đ) · Hiểu <strong>${pct.hieu}%</strong> (${fmtPts(lvPts.hieu)}đ) · VD <strong>${pct.vd}%</strong> (${fmtPts(lvPts.vd)}đ)</span>
      </div>
      <div class="table-scroll" style="max-height:330px;overflow:auto;">
        <table class="cv-table" style="min-width:920px;font-size:11.5px;">
          <thead>
            <tr>
              <th rowspan="2" style="width:34px;">TT</th>
              <th rowspan="2" style="width:155px;">Chủ đề / Chương</th>
              <th rowspan="2" style="min-width:170px;">Nội dung / Đơn vị kiến thức</th>
              <th colspan="3">Nhiều lựa chọn</th>
              <th colspan="3">Đúng – Sai (ý)</th>
              <th colspan="3">Trả lời ngắn</th>
              <th colspan="3">Tự luận</th>
              <th colspan="3">Tổng số lệnh</th>
              <th rowspan="2" style="width:54px;">Điểm</th>
              <th rowspan="2" style="width:48px;">Tỷ lệ</th>
            </tr>
            <tr>
              <th>B</th><th>H</th><th>VD</th>
              <th>B</th><th>H</th><th>VD</th>
              <th>B</th><th>H</th><th>VD</th>
              <th>B</th><th>H</th><th>VD</th>
              <th style="background:#dcfce7;">B</th>
              <th style="background:#dbeafe;">H</th>
              <th style="background:#fef9c3;">VD</th>
            </tr>
          </thead>
          <tbody>
            ${bodyRowsHtml}
          </tbody>
          <tfoot>
            <tr style="background:#f1f5f9;font-weight:700;">
              <td colspan="3" style="text-align:right;">Tổng số câu / ý</td>
              <td style="text-align:center;">${fmtNum(totals.mcq.biet)}</td>
              <td style="text-align:center;">${fmtNum(totals.mcq.hieu)}</td>
              <td style="text-align:center;">${fmtNum(totals.mcq.vd)}</td>
              <td style="text-align:center;">${fmtNum(totals.tf.biet)}</td>
              <td style="text-align:center;">${fmtNum(totals.tf.hieu)}</td>
              <td style="text-align:center;">${fmtNum(totals.tf.vd)}</td>
              <td style="text-align:center;">${fmtNum(totals.short.biet)}</td>
              <td style="text-align:center;">${fmtNum(totals.short.hieu)}</td>
              <td style="text-align:center;">${fmtNum(totals.short.vd)}</td>
              <td style="text-align:center;">${fmtNum(totals.essay.biet)}</td>
              <td style="text-align:center;">${fmtNum(totals.essay.hieu)}</td>
              <td style="text-align:center;">${fmtNum(totals.essay.vd)}</td>
              <td style="text-align:center;color:#15803d;">${totals.lv.biet}</td>
              <td style="text-align:center;color:#1d4ed8;">${totals.lv.hieu}</td>
              <td style="text-align:center;color:#a16207;">${totals.lv.vd}</td>
              <td style="text-align:center;color:#0f294a;">${fmtPts(totals.pts)}</td>
              <td style="text-align:center;">100%</td>
            </tr>
            <tr style="background:#e2e8f0;font-weight:700;">
              <td colspan="3" style="text-align:right;">Tổng điểm theo phần</td>
              <td colspan="3" style="text-align:center;">${fmtPts(proposal.byTypePts.mcq)}đ</td>
              <td colspan="3" style="text-align:center;">${fmtPts(proposal.byTypePts.tf)}đ</td>
              <td colspan="3" style="text-align:center;">${fmtPts(proposal.byTypePts.short)}đ</td>
              <td colspan="3" style="text-align:center;">${fmtPts(proposal.byTypePts.essay)}đ</td>
              <td style="text-align:center;color:#15803d;">${pct.biet}%</td>
              <td style="text-align:center;color:#1d4ed8;">${pct.hieu}%</td>
              <td style="text-align:center;color:#a16207;">${pct.vd}%</td>
              <td style="text-align:center;color:#0f294a;">${fmtPts(totalPts)}đ</td>
              <td style="text-align:center;">100%</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  }

  function buildProposedSpecHtml(proposal, esc) {
    if (!proposal || !Array.isArray(proposal.matrixRows) || proposal.matrixRows.length === 0) {
      return '<div style="padding:18px;text-align:center;color:#64748b;">Chưa có dữ liệu câu hỏi để dựng Bảng đặc tả đề xuất.</div>';
    }
    const rows = proposal.matrixRows;
    const lvMeta = [
      { key: 'biet', label: 'Nhận biết', color: '#15803d', bg: '#dcfce7' },
      { key: 'hieu', label: 'Thông hiểu', color: '#1d4ed8', bg: '#dbeafe' },
      { key: 'vd', label: 'Vận dụng', color: '#a16207', bg: '#fef9c3' }
    ];

    const formatRefBadge = (refs, label) => {
      if (!Array.isArray(refs) || refs.length === 0) return '';
      return `<div style="margin-bottom:3px;"><span style="font-weight:600;color:#0f294a;">${label}:</span> <span style="color:#334155;">${esc(refs.join(', '))}</span> <span style="color:#64748b;">(${refs.length})</span></div>`;
    };

    const rowsHtml = rows.map((r, idx) => {
      const c = r.counts;
      const refs = r._qRefs || { mcq: { biet: [], hieu: [], vd: [] }, tf: { biet: [], hieu: [], vd: [] }, short: { biet: [], hieu: [], vd: [] }, essay: { biet: [], hieu: [], vd: [] } };
      const yccdBlocks = lvMeta.map(lm => {
        const cntLv = (c.mcq[lm.key] || 0) + (c.tf[lm.key] || 0) + (c.short[lm.key] || 0) + (c.essay[lm.key] || 0);
        if (cntLv === 0) return '';
        const yText = String((r.yccd && r.yccd[lm.key]) || '').trim();
        const refParts = [
          formatRefBadge(refs.mcq[lm.key], 'NLC'),
          formatRefBadge(refs.tf[lm.key], 'Đ–S'),
          formatRefBadge(refs.short[lm.key], 'TLN'),
          formatRefBadge(refs.essay[lm.key], 'TL')
        ].filter(Boolean).join('');
        return `
          <div style="margin-bottom:7px;padding:6px 8px;border-radius:6px;background:#ffffff;border:1px solid #e2e8f0;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;flex-wrap:wrap;">
              <span style="display:inline-block;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:700;background:${lm.bg};color:${lm.color};">${lm.label} (${cntLv} lệnh)</span>
            </div>
            <div style="white-space:pre-line;font-size:11.5px;color:#1e293b;line-height:1.45;">${yText ? esc(yText) : '<em style="color:#64748b;">(Sử dụng YCCĐ chuẩn trong chương trình GDPT 2018 KNTT)</em>'}</div>
            ${refParts ? `<div style="margin-top:4px;padding-top:4px;border-top:1px dashed #e2e8f0;font-size:11px;">${refParts}</div>` : ''}
          </div>
        `;
      }).filter(Boolean).join('');

      const allMcq = [...refs.mcq.biet, ...refs.mcq.hieu, ...refs.mcq.vd];
      const allTf = [...refs.tf.biet, ...refs.tf.hieu, ...refs.tf.vd];
      const allShort = [...refs.short.biet, ...refs.short.hieu, ...refs.short.vd];
      const allEssay = [...refs.essay.biet, ...refs.essay.hieu, ...refs.essay.vd];

      return `
        <tr>
          <td style="text-align:center;font-weight:700;vertical-align:top;">${idx + 1}</td>
          <td style="vertical-align:top;">
            <div style="font-weight:700;color:#0f294a;margin-bottom:3px;">${esc(r.chapterName)}</div>
            <div style="color:#334155;">${esc(r.unitName)}</div>
          </td>
          <td style="vertical-align:top;background:#f8fafc;">${yccdBlocks}</td>
          <td style="vertical-align:top;font-size:11.5px;">
            ${formatRefBadge(allMcq, 'Phần I (NLC)')}
            ${formatRefBadge(allTf, 'Phần II (Đ–S)')}
            ${formatRefBadge(allShort, 'Phần III (TLN)')}
            ${formatRefBadge(allEssay, 'Phần IV (TL)')}
          </td>
        </tr>
      `;
    }).join('');

    return `
      <div style="font-size:12px;color:#334155;margin-bottom:8px;background:#f0fdf4;padding:8px 10px;border-radius:6px;border:1px solid #bbf7d0;">
        ✅ <strong>Bảng đặc tả (Phụ lục II) tự động ánh xạ Yêu cầu cần đạt (YCCĐ)</strong> theo đúng Chương/Bài học và vị trí từng câu hỏi (<code>C1, C2...</code> / <code>C1a, C1b...</code>) trong đề vừa nhập.
      </div>
      <div class="table-scroll" style="max-height:330px;overflow:auto;">
        <table class="cv-table" style="min-width:860px;font-size:11.5px;">
          <thead>
            <tr>
              <th style="width:36px;">TT</th>
              <th style="width:210px;">Chương / Đơn vị kiến thức</th>
              <th>Yêu cầu cần đạt theo mức độ (Biết / Hiểu / Vận dụng)</th>
              <th style="width:190px;">Vị trí câu hỏi trong đề</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  function openModal() {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    const esc = ExamApp.MathRenderer.escapeHtml;

    let currentPdfBase64 = '';
    let currentFileName = '';
    let docxImages = {};
    let classifiedItems = [];
    let previewTab = 'questions'; // 'questions' | 'matrix' | 'spec'
    let manualGradeLocked = false;
    let detectedDuration = null;
    let detectedTitle = '';
    let autoDetectedNote = '';

    const isSubjectAllowed = (subjId) => {
      if (!subjId || !ExamApp.Presets.isValidSubject(subjId)) return false;
      const cb = ExamApp.CloudBank;
      if (cb && typeof cb.getAllowedSubjects === 'function') {
        const allowed = cb.getAllowedSubjects();
        if (Array.isArray(allowed) && allowed.length > 0 && !allowed.includes(subjId)) return false;
      }
      return true;
    };

    const isGradeAllowedForSubject = (subjId, gr) => {
      const allowed = ExamApp.Presets.getAllowedGrades(subjId);
      return Array.isArray(allowed) && allowed.includes(Number(gr));
    };

    const buildBodyHtml = () => {
      const m = profile.meta;
      const comps = ExamApp.Presets.getCompetenciesBySubject(m.subject);
      const chapters = ExamApp.Store.getCurriculumForProfile(profile);
      const unitOptionsHtml = (selectedUnitId) => chapters.map(ch =>
        `<optgroup label="${esc(ch.name)}">${ch.units.map(u => `<option value="${esc(ch.id)}|${esc(u.id)}" ${selectedUnitId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</optgroup>`
      ).join('');

      const proposal = classifiedItems.length > 0 && ExamApp.ExamImporter.buildProposedMatrixAndSpec
        ? ExamApp.ExamImporter.buildProposedMatrixAndSpec(profile, classifiedItems)
        : null;

      const cntMcq = classifiedItems.filter(q => q.type === 'mcq').length;
      const cntTf = classifiedItems.filter(q => q.type === 'tf').length;
      const cntShort = classifiedItems.filter(q => q.type === 'short').length;
      const cntEssay = classifiedItems.filter(q => q.type === 'essay').length;
      const subjName = ExamApp.Presets.getSubjectName(m.subject);

      let step2Html = '';
      if (classifiedItems.length > 0 && proposal) {
        const totalOk = Math.abs(proposal.totalPoints - 10) < 0.05;
        const unitCount = proposal.matrixRows.length;
        const chapCount = new Set(proposal.matrixRows.map(r => r.chapterId)).size;
        const pct = proposal.byLevelPct || { biet: 0, hieu: 0, vd: 0 };

        const tabBtnStyle = (active) => active
          ? 'background:#0f294a;color:#ffffff;border:1px solid #0f294a;font-weight:700;'
          : 'background:#ffffff;color:#334155;border:1px solid #cbd5e1;font-weight:600;';

        let tabContentHtml = '';
        if (previewTab === 'matrix') {
          tabContentHtml = buildProposedMatrixHtml(proposal, esc);
        } else if (previewTab === 'spec') {
          tabContentHtml = buildProposedSpecHtml(proposal, esc);
        } else {
          tabContentHtml = `
            <div class="table-scroll" style="max-height:330px;overflow:auto;">
              <table class="cv-table" style="min-width:780px;">
                <thead>
                  <tr>
                    <th style="width:42px;">STT</th>
                    <th style="width:118px;">Dạng câu</th>
                    <th>Nội dung câu hỏi (rút gọn)</th>
                    <th style="width:230px;">Chương / Bài học</th>
                    <th style="width:105px;">Mức độ</th>
                    <th style="width:76px;">Năng lực</th>
                    <th style="width:42px;">Xóa</th>
                  </tr>
                </thead>
                <tbody id="impPreviewBody">
                  ${classifiedItems.map((q, idx) => `
                    <tr>
                      <td style="text-align:center;font-weight:700;">${idx + 1}</td>
                      <td>
                        <select class="form-control imp-row-type" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                          <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
                          <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
                          <option value="short" ${q.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
                          <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>Tự luận</option>
                        </select>
                      </td>
                      <td style="font-size:12px;">
                        <div>${ExamApp.MathRenderer.renderRichContent(String(q.content || ''))}</div>
                        ${q.svg ? `<div class="svg-holder" style="margin-top:4px;max-width:240px;">${q.svg}</div>` : ''}
                        ${q.imageDataUrl ? `<div style="margin-top:4px;"><img src="${q.imageDataUrl}" style="max-height:70px;border-radius:4px;border:1px solid #cbd5e1;"></div>` : ''}
                        ${q.type === 'mcq' ? `<div style="color:#15803d;font-size:11px;margin-top:2px;">Đáp án: <strong>${esc(q.answer || 'A')}</strong></div>` : ''}
                        ${q.type === 'short' && q.answer ? `<div style="color:#0369a1;font-size:11px;margin-top:2px;">Đáp số: <strong>${esc(q.answer)}</strong></div>` : ''}
                        ${q.type === 'tf' ? `
                          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center;">
                            ${(q.tfItems || []).map((it, ii) => `
                              <label style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:#1e3a8a;background:#eff6ff;padding:1px 5px;border-radius:4px;border:1px solid #bfdbfe;">
                                <span>${String.fromCharCode(97 + ii)}) ${it.correct ? 'Đ' : 'S'}:</span>
                                <select class="imp-row-tf-level" data-idx="${idx}" data-sub="${ii}" style="font-size:10.5px;border:none;background:transparent;font-weight:700;color:#1d4ed8;cursor:pointer;">
                                  <option value="biet" ${it.level === 'biet' ? 'selected' : ''}>Biết</option>
                                  <option value="hieu" ${it.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                                  <option value="vd" ${it.level === 'vd' ? 'selected' : ''}>VD</option>
                                </select>
                              </label>
                            `).join('')}
                          </div>
                        ` : ''}
                      </td>
                      <td>
                        <select class="form-control imp-row-unit" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                          ${unitOptionsHtml(q.unitId)}
                        </select>
                      </td>
                      <td>
                        <select class="form-control imp-row-level" data-idx="${idx}" style="font-size:11.5px;padding:3px;" ${q.type === 'tf' ? 'title="Mức độ từng ý a–d chỉnh trực tiếp ở cột Nội dung"' : ''}>
                          <option value="biet" ${q.level === 'biet' ? 'selected' : ''}>Biết</option>
                          <option value="hieu" ${q.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                          <option value="vd" ${q.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
                        </select>
                      </td>
                      <td>
                        <select class="form-control imp-row-comp" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                          ${comps.map(c => `<option value="${c.code}" ${q.competency === c.code ? 'selected' : ''}>${c.code}</option>`).join('')}
                        </select>
                      </td>
                      <td style="text-align:center;">
                        <button type="button" class="btn btn-xs btn-danger imp-row-del" data-idx="${idx}">×</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;
        }

        step2Html = `
          <div style="margin-top:14px;padding:10px 12px;background:linear-gradient(135deg,#f8fafc,#eff6ff);border:1px solid #bfdbfe;border-radius:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
              <div>
                <strong style="color:#0f294a;font-size:13.5px;">🎯 Đề xuất tự động cho ${esc(subjName)} Lớp ${m.grade} · ${esc(semLabel(proposal.detectedSemester))}${detectedDuration ? ` · ${detectedDuration} phút` : ''}</strong>
                ${autoDetectedNote ? `<div style="font-size:11.5px;color:#1d4ed8;margin-top:2px;">${esc(autoDetectedNote)}</div>` : ''}
              </div>
              <button type="button" class="btn btn-warning btn-xs" id="btnImpAiReclassify" title="Dùng AI kiểm tra lại Chương, Bài học và Mức độ nhận thức (Biết/Hiểu/VD) cho từng câu">🤖 AI rà soát lại Chương/Bài &amp; Mức độ</button>
            </div>

            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
              <span class="badge" style="background:${totalOk ? '#dcfce7' : '#fef3c7'};color:${totalOk ? '#15803d' : '#b45309'};font-weight:700;">Tổng điểm: ${fmtPts(proposal.totalPoints)}đ</span>
              <span class="badge badge-type">NLC: ${cntMcq}</span>
              <span class="badge badge-type">Đúng–Sai: ${cntTf} (${cntTf * 4} ý)</span>
              <span class="badge badge-type">TLN: ${cntShort}</span>
              ${cntEssay > 0 ? `<span class="badge badge-type">Tự luận: ${cntEssay}</span>` : ''}
              <span class="badge" style="background:#e0f2fe;color:#0369a1;">${chapCount} Chương · ${unitCount} Bài học</span>
              <span class="badge" style="background:#f3e8ff;color:#6b21a8;">Biết ${pct.biet}% · Hiểu ${pct.hieu}% · VD ${pct.vd}%</span>
            </div>

            ${proposal.warnings && proposal.warnings.length > 0 ? `
              <div style="margin-bottom:8px;padding:6px 9px;border-radius:6px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;font-size:11.5px;">
                ⚠️ ${esc(proposal.warnings.join(' '))}
              </div>
            ` : ''}

            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;" role="tablist">
              <button type="button" class="btn btn-sm imp-preview-tab" data-tab="questions" style="${tabBtnStyle(previewTab === 'questions')}">📋 Câu hỏi &amp; Phân loại (${classifiedItems.length})</button>
              <button type="button" class="btn btn-sm imp-preview-tab" data-tab="matrix" style="${tabBtnStyle(previewTab === 'matrix')}">📊 Đề xuất Ma trận (Phụ lục I)</button>
              <button type="button" class="btn btn-sm imp-preview-tab" data-tab="spec" style="${tabBtnStyle(previewTab === 'spec')}">📑 Đề xuất Bảng đặc tả (Phụ lục II)</button>
            </div>

            ${tabContentHtml}

            <div style="margin-top:10px;display:flex;gap:16px;flex-wrap:wrap;font-size:12.5px;">
              <label><input type="checkbox" id="impChkMatrix" checked> Dựng tự động Phụ lục I (Ma trận) &amp; Phụ lục II (Bảng đặc tả) + căn chỉnh thang điểm 10đ</label>
              <label><input type="checkbox" id="impChkBank" checked> Lưu câu hỏi vào Ngân hàng &amp; Gán làm Đề gốc</label>
            </div>
          </div>
        `;
      }

      return `
        <div class="grid-3" style="margin-bottom:10px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;">
          <div class="form-group">
            <label>Môn học</label>
            <select class="form-control" id="impSubject">
              ${ExamApp.Presets.renderSubjectOptionsHtml(m.subject)}
            </select>
          </div>
          <div class="form-group">
            <label>Khối lớp</label>
            <select class="form-control" id="impGrade">
              ${ExamApp.Presets.getAllowedGrades(m.subject).map(g => `<option value="${g}" ${Number(m.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Chọn tệp đề (.docx, .pdf, .tex, .txt)</label>
            <input type="file" class="form-control" id="impFileInput" accept=".docx,.pdf,.tex,.txt">
          </div>
        </div>

        <div id="impStep1">
          <div class="form-group">
            <label>Nội dung đề thi / Mã LaTeX (kéo thả tệp vào ô bên dưới, chọn tệp hoặc dán trực tiếp — hệ thống tự nhận diện khối, bài học, mức độ và đề xuất Ma trận + Đặc tả)</label>
            <div class="file-drop-zone" id="impDropZone">
              <textarea class="form-control" id="impRawText" rows="${classifiedItems.length > 0 ? 4 : 6}" placeholder="Kéo thả tệp .docx, .pdf, .tex vào đây, chọn tệp ở trên, hoặc dán văn bản đề / mã LaTeX ex_test (\\begin{ex}...\\end{ex})..."></textarea>
            </div>
          </div>
          <div id="impStatusLine" style="font-size:12px;color:#475569;margin-top:6px;"></div>

          ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('examImpAiBar') : ''}

          <div class="btn-group" style="margin-top:10px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnImpAnalyzeOffline">Phân tích nhanh &amp; Đề xuất Ma trận (Offline)</button>
            <button type="button" class="btn btn-warning btn-sm" id="btnImpAnalyzeAi">Phân tích chuyên sâu bằng AI (hỗ trợ PDF scan / iExam)</button>
          </div>
        </div>

        <div id="impStep2">${step2Html}</div>
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-success" id="btnImpApply" disabled>Áp dụng tạo Ma trận, Đặc tả &amp; Đề gốc</button>
    `;

    function finalizeClassifiedItems(rawItems, opts) {
      const o = opts || {};
      let working = Array.isArray(rawItems) ? rawItems : [];
      autoDetectedNote = '';

      if (!manualGradeLocked && working.length > 0 && ExamApp.ExamImporter.detectBestGradeFromQuestions) {
        const bestGr = ExamApp.ExamImporter.detectBestGradeFromQuestions(working, profile.meta.subject, profile.meta.grade);
        if (bestGr && Number(bestGr) !== Number(profile.meta.grade) && isGradeAllowedForSubject(profile.meta.subject, bestGr)) {
          profile.meta.grade = Number(bestGr);
          profile.meta.levelSchool = Number(bestGr) <= 9 ? 'THCS' : 'THPT';
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          autoDetectedNote = `Tự nhận diện nội dung thuộc Lớp ${bestGr} (đã chuyển đúng chương trình KNTT Lớp ${bestGr}).`;
          if (o.reclassifyOnGradeChange) {
            working = ExamApp.ExamImporter.classifyQuestionsOffline(working, profile);
          }
        }
      }

      if (ExamApp.ExamImporter.normalizeAndVerifyClassifiedItems) {
        classifiedItems = ExamApp.ExamImporter.normalizeAndVerifyClassifiedItems(working, profile);
      } else {
        classifiedItems = working;
      }
      return classifiedItems;
    }

    function runOfflineAnalysisFromText(txt, modal, silentIfEmpty) {
      const cleanTxt = String(txt || '').trim();
      if (!cleanTxt) {
        if (!silentIfEmpty) {
          ExamApp.App.showToast('Chưa có văn bản đề để phân tích offline. Thầy/cô vui lòng chọn file hoặc dán nội dung.', 'warn');
        }
        return false;
      }
      const hm = ExamApp.ExamImporter.extractExamHeaderMeta
        ? ExamApp.ExamImporter.extractExamHeaderMeta(cleanTxt, currentFileName)
        : {};
      if (hm.duration) detectedDuration = hm.duration;
      if (hm.examTitle) detectedTitle = hm.examTitle;
      if (hm.subject && hm.subject !== profile.meta.subject && isSubjectAllowed(hm.subject)) {
        profile.meta.subject = hm.subject;
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
      }
      if (!manualGradeLocked && hm.grade && Number(hm.grade) !== Number(profile.meta.grade) && isGradeAllowedForSubject(profile.meta.subject, hm.grade)) {
        profile.meta.grade = Number(hm.grade);
        profile.meta.levelSchool = Number(hm.grade) <= 9 ? 'THCS' : 'THPT';
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
      }

      const parsed = ExamApp.ExamImporter.parseExamContent(cleanTxt, docxImages);
      if (!parsed || parsed.length === 0) {
        if (!silentIfEmpty) {
          ExamApp.App.showToast('Không tách được câu hỏi nào. Thầy/cô kiểm tra định dạng "Câu 1.", "Câu 2." hoặc dùng Gemini AI.', 'warn');
        }
        return false;
      }

      const normTxt = (v) => (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
        ? ExamApp.MathRenderer.normalizeSgkMathText(v)
        : String(v || '');
      const normalizedParsed = parsed.map(pq => {
        const cp = Object.assign({}, pq, {
          content: normTxt(pq.content || ''),
          solution: normTxt(pq.solution || '')
        });
        if (Array.isArray(cp.options)) cp.options = cp.options.map(o => normTxt(o));
        if (Array.isArray(cp.tfItems)) cp.tfItems = cp.tfItems.map(it => Object.assign({}, it, { text: normTxt(it.text || '') }));
        if (cp.type === 'short' && cp.answer) cp.answer = normTxt(cp.answer);
        return cp;
      });

      // Tự động dò khối lớp TRƯỚC khi phân loại để ánh xạ đúng Chương/Bài học ngay từ lần đầu
      if (!manualGradeLocked && ExamApp.ExamImporter.detectBestGradeFromQuestions) {
        const bestGr = ExamApp.ExamImporter.detectBestGradeFromQuestions(normalizedParsed, profile.meta.subject, profile.meta.grade);
        if (bestGr && Number(bestGr) !== Number(profile.meta.grade) && isGradeAllowedForSubject(profile.meta.subject, bestGr)) {
          profile.meta.grade = Number(bestGr);
          profile.meta.levelSchool = Number(bestGr) <= 9 ? 'THCS' : 'THPT';
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
        }
      }

      const offlineClassified = ExamApp.ExamImporter.classifyQuestionsOffline(normalizedParsed, profile);
      finalizeClassifiedItems(offlineClassified, { reclassifyOnGradeChange: true });

      const savedRaw = cleanTxt;
      refreshModalBody(modal);
      const taAfter = modal.querySelector('#impRawText');
      if (taAfter) taAfter.value = savedRaw;
      return true;
    }

    function bindEvents(modal) {
      const box = modal.querySelector('.modal-box');
      if (box) box.style.maxWidth = '1060px';

      const statusEl = modal.querySelector('#impStatusLine');
      const rawTa = modal.querySelector('#impRawText');
      const applyBtn = modal.querySelector('#btnImpApply');
      applyBtn.disabled = classifiedItems.length === 0;
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'examImpAiBar');
      }

      modal.querySelector('#impSubject').addEventListener('change', (e) => {
        const savedRaw = rawTa.value;
        profile.meta.subject = e.target.value;
        const allowedG = ExamApp.Presets.getAllowedGrades(profile.meta.subject);
        if (!allowedG.includes(Number(profile.meta.grade)) && allowedG.length > 0) {
          profile.meta.grade = allowedG[allowedG.length - 1];
          profile.meta.levelSchool = profile.meta.grade <= 9 ? 'THCS' : 'THPT';
        }
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        if (classifiedItems.length > 0) {
          const re = ExamApp.ExamImporter.classifyQuestionsOffline(classifiedItems, profile);
          classifiedItems = ExamApp.ExamImporter.normalizeAndVerifyClassifiedItems
            ? ExamApp.ExamImporter.normalizeAndVerifyClassifiedItems(re, profile)
            : re;
        }
        refreshModalBody(modal);
        modal.querySelector('#impRawText').value = savedRaw;
      });

      modal.querySelector('#impGrade').addEventListener('change', (e) => {
        const savedRaw = rawTa.value;
        manualGradeLocked = true;
        profile.meta.grade = Number(e.target.value);
        profile.meta.levelSchool = profile.meta.grade <= 9 ? 'THCS' : 'THPT';
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        if (classifiedItems.length > 0) {
          const re = ExamApp.ExamImporter.classifyQuestionsOffline(classifiedItems, profile);
          classifiedItems = ExamApp.ExamImporter.normalizeAndVerifyClassifiedItems
            ? ExamApp.ExamImporter.normalizeAndVerifyClassifiedItems(re, profile)
            : re;
        }
        refreshModalBody(modal);
        modal.querySelector('#impRawText').value = savedRaw;
      });

      const applyHeaderMeta = (txt, extraMetaText) => {
        if (!ExamApp.ExamImporter || typeof ExamApp.ExamImporter.extractExamHeaderMeta !== 'function') return false;
        const hm = ExamApp.ExamImporter.extractExamHeaderMeta(txt, currentFileName, extraMetaText);
        if (hm.duration) detectedDuration = hm.duration;
        if (hm.examTitle) detectedTitle = hm.examTitle;
        let changed = false;
        if (hm.subject && hm.subject !== profile.meta.subject && isSubjectAllowed(hm.subject)) {
          profile.meta.subject = hm.subject;
          changed = true;
        }
        if (!manualGradeLocked && hm.grade && hm.grade !== Number(profile.meta.grade) && isGradeAllowedForSubject(profile.meta.subject, hm.grade)) {
          profile.meta.grade = hm.grade;
          profile.meta.levelSchool = hm.grade <= 9 ? 'THCS' : 'THPT';
          changed = true;
        }
        if (changed) {
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
        }
        return changed;
      };

      const processImpFile = async (file) => {
        if (!file) return;
        currentFileName = file.name;
        currentPdfBase64 = '';
        docxImages = {};
        manualGradeLocked = false;
        detectedDuration = null;
        detectedTitle = '';
        const ext = file.name.split('.').pop().toLowerCase();
        statusEl.textContent = `Đang đọc tệp ${file.name}...`;

        try {
          if (ext === 'docx') {
            const buf = await file.arrayBuffer();
            const docRes = await ExamApp.ExamImporter.extractDocxWithImages(buf);
            const txtVal = docRes.text || '';
            docxImages = docRes.images || {};
            applyHeaderMeta(txtVal);
            const st = docRes.stats || {};
            const extraInfo = [
              st.mathTypeTotal ? `giải mã ${st.mathTypeDecoded}/${st.mathTypeTotal} công thức MathType` : '',
              st.imageCount ? `${st.imageCount} hình vẽ` : ''
            ].filter(Boolean).join(', ');
            const autoOk = runOfflineAnalysisFromText(txtVal, modal, true);
            const curStatus = modal.querySelector('#impStatusLine');
            if (autoOk) {
              curStatus.innerHTML = `<span style="color:#15803d;font-weight:600;">✅ Đã đọc Word (${esc(file.name)}${extraInfo ? ` – ${esc(extraInfo)}` : ''}) → Tự phân loại ${classifiedItems.length} câu &amp; đề xuất Ma trận, Bảng đặc tả bên dưới!</span>`;
            } else {
              modal.querySelector('#impRawText').value = txtVal;
              curStatus.textContent = `Đã trích xuất văn bản từ Word (${file.name}${extraInfo ? ` – ${extraInfo}` : ''}). Bấm "Phân tích nhanh" hoặc "Phân tích chuyên sâu bằng AI".`;
            }
          } else if (ext === 'pdf') {
            const buf = await file.arrayBuffer();
            currentPdfBase64 = ExamApp.ExamImporter.arrayBufferToBase64(buf);
            const pdfRes = await ExamApp.ExamImporter.extractPdfText(buf);
            if (pdfRes.ok) {
              applyHeaderMeta(pdfRes.text, pdfRes.metaTitle || '');
              const hasMathHint = ExamApp.ExamImporter.detectPdfMathTypeHint && ExamApp.ExamImporter.detectPdfMathTypeHint(pdfRes.text);
              const autoOk = runOfflineAnalysisFromText(pdfRes.text, modal, true);
              const curStatus = modal.querySelector('#impStatusLine');
              if (autoOk) {
                curStatus.innerHTML = hasMathHint
                  ? `<span style="color:#0369a1;font-weight:600;">✅ Đã đọc PDF (${esc(file.name)}) → Tự phân loại ${classifiedItems.length} câu &amp; đề xuất Ma trận/Đặc tả. (Nếu có công thức MathType/đáp án tô đỏ, bấm "Phân tích chuyên sâu bằng AI" để nhận diện hoàn hảo hơn).</span>`
                  : `<span style="color:#15803d;font-weight:600;">✅ Đã đọc PDF (${esc(file.name)}) → Tự phân loại ${classifiedItems.length} câu &amp; đề xuất Ma trận, Bảng đặc tả bên dưới!</span>`;
              } else {
                modal.querySelector('#impRawText').value = pdfRes.text;
                curStatus.textContent = hasMathHint
                  ? `Đã đọc PDF (${file.name}). Phát hiện PDF có công thức MathType/hình vẽ: khuyên dùng "Phân tích chuyên sâu bằng AI".`
                  : `Đã đọc văn bản từ PDF (${file.name}). Bấm "Phân tích nhanh" hoặc "Phân tích chuyên sâu bằng AI".`;
              }
            } else {
              rawTa.value = '';
              const hasAiKey = Boolean(ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey());
              if (hasAiKey && currentPdfBase64) {
                const pgTxt = pdfRes && pdfRes.numPages ? ` (${pdfRes.numPages} trang)` : '';
                statusEl.innerHTML = `<span style="color:#1d4ed8;font-weight:600;">🤖 Phát hiện PDF dạng ảnh${pgTxt} — đã có API Key AI, đang tự động đọc đề, phân loại Chương/Bài/Mức độ &amp; đề xuất Ma trận...</span>`;
                const aiBtnEl = modal.querySelector('#btnImpAnalyzeAi');
                if (aiBtnEl && !aiBtnEl.disabled) {
                  setTimeout(() => aiBtnEl.click(), 60);
                }
              } else {
                statusEl.innerHTML = `<span style="color:#b45309;">${esc(pdfRes.reason)}</span>`;
              }
            }
          } else {
            const txt = await file.text();
            applyHeaderMeta(txt);
            const autoOk = runOfflineAnalysisFromText(txt, modal, true);
            const curStatus = modal.querySelector('#impStatusLine');
            if (autoOk) {
              curStatus.innerHTML = `<span style="color:#15803d;font-weight:600;">✅ Đã đọc ${esc(file.name)} → Tự phân loại ${classifiedItems.length} câu &amp; đề xuất Ma trận, Bảng đặc tả bên dưới!</span>`;
            } else {
              modal.querySelector('#impRawText').value = txt;
              curStatus.textContent = `Đã nạp nội dung từ ${file.name}. Bấm "Phân tích nhanh" để nhận diện câu hỏi.`;
            }
          }
        } catch (err) {
          const curStatus = modal.querySelector('#impStatusLine');
          if (curStatus) curStatus.innerHTML = `<span style="color:#b91c1c;">Lỗi đọc tệp: ${esc(err.message)}</span>`;
        }
      };

      modal.querySelector('#impFileInput').addEventListener('change', (e) => {
        processImpFile(e.target.files[0]);
      });
      const impDrop = modal.querySelector('#impDropZone');
      if (impDrop) {
        let dragCnt = 0;
        const stopEv = (e) => { e.preventDefault(); e.stopPropagation(); };
        impDrop.addEventListener('dragenter', (e) => { stopEv(e); dragCnt++; impDrop.classList.add('drag-over'); });
        impDrop.addEventListener('dragover', (e) => { stopEv(e); impDrop.classList.add('drag-over'); });
        impDrop.addEventListener('dragleave', (e) => { stopEv(e); dragCnt = Math.max(0, dragCnt - 1); if (dragCnt === 0) impDrop.classList.remove('drag-over'); });
        impDrop.addEventListener('drop', (e) => {
          stopEv(e); dragCnt = 0; impDrop.classList.remove('drag-over');
          const files = e.dataTransfer && e.dataTransfer.files;
          if (files && files.length > 0) processImpFile(files[0]);
        });
      }

      modal.querySelector('#btnImpAnalyzeOffline').addEventListener('click', () => {
        const ok = runOfflineAnalysisFromText(rawTa.value, modal, false);
        if (ok) {
          ExamApp.App.showToast(`Đã nhận diện ${classifiedItems.length} câu, phân loại Chương/Bài/Mức độ & đề xuất Ma trận + Đặc tả!`, 'success');
        }
      });

      modal.querySelector('#btnImpAnalyzeAi').addEventListener('click', async () => {
        const txt = rawTa.value.trim();
        if (!txt && !currentPdfBase64) {
          ExamApp.App.showToast('Vui lòng chọn file (.pdf/.docx/.tex) hoặc dán nội dung đề trước.', 'warn');
          return;
        }
        if (ExamApp.GeminiAI && !ExamApp.GeminiAI.hasValidSharedKey()) {
          ExamApp.App.showToast('Vui lòng dán API Key dùng chung vào thanh 🔑 phía trên trước khi phân tích bằng AI.', 'warn');
          const kInp = modal.querySelector('#examImpAiBar .inline-ai-key-inp');
          if (kInp) kInp.focus();
          return;
        }
        const btn = modal.querySelector('#btnImpAnalyzeAi');
        btn.disabled = true;
        btn.textContent = '🤖 AI đang đọc đề & đề xuất Ma trận...';
        try {
          const aiRes = await ExamApp.GeminiAI.analyzeImportedExam(profile, {
            textContent: txt || null,
            pdfBase64: currentPdfBase64 || null,
            docxImages
          });
          if (!Array.isArray(aiRes) || aiRes.length === 0) {
            throw new Error('AI không trả về danh sách câu hỏi hợp lệ.');
          }
          finalizeClassifiedItems(aiRes, { reclassifyOnGradeChange: true });
          ExamApp.App.showToast(`Gemini AI đã đọc xong ${classifiedItems.length} câu, phân loại & đề xuất Ma trận + Đặc tả!`, 'success');
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Phân tích chuyên sâu bằng AI (hỗ trợ PDF scan / iExam)';
        }
      });

      // Chuyển 3 tab xem trước (Câu hỏi / Ma trận / Đặc tả)
      modal.querySelectorAll('.imp-preview-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          previewTab = btn.getAttribute('data-tab') || 'questions';
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
          const modalBody = modal.querySelector('.modal-body');
          if (modalBody) modalBody.scrollTop = 0;
        });
      });

      // AI rà soát lại Chương/Bài & Mức độ cho danh sách câu đã nhận diện
      const reclassBtn = modal.querySelector('#btnImpAiReclassify');
      if (reclassBtn) {
        reclassBtn.addEventListener('click', async () => {
          if (classifiedItems.length === 0) return;
          if (!ExamApp.GeminiAI || !ExamApp.GeminiAI.hasValidSharedKey()) {
            ExamApp.App.showToast('Vui lòng dán API Key AI ở ô 🔑 phía trên để AI rà soát Chương/Bài & Mức độ.', 'warn');
            const kInp = modal.querySelector('#examImpAiBar .inline-ai-key-inp');
            if (kInp) kInp.focus();
            return;
          }
          reclassBtn.disabled = true;
          reclassBtn.textContent = '🤖 Đang rà soát Chương/Bài & Mức độ...';
          try {
            const payload = classifiedItems.map((q, idx) => Object.assign({}, q, {
              id: `imp_${idx}`,
              subject: profile.meta.subject,
              grade: Number(profile.meta.grade)
            }));
            const aiList = await ExamApp.GeminiAI.classifyQuestionLevels(payload, profile.meta.subject, profile.meta.grade);
            const aiMap = new Map((aiList || []).map(x => [x.id, x]));
            let updatedCnt = 0;
            const merged = classifiedItems.map((q, idx) => {
              const hit = aiMap.get(`imp_${idx}`);
              if (!hit) return q;
              updatedCnt++;
              return Object.assign({}, q, {
                chapterId: hit.chapterId || q.chapterId,
                unitId: hit.unitId || q.unitId,
                level: hit.level || q.level,
                competency: hit.competency || q.competency
              });
            });
            finalizeClassifiedItems(merged, { reclassifyOnGradeChange: false });
            ExamApp.App.showToast(`🤖 AI đã rà soát và cập nhật Chương/Bài & Mức độ cho ${updatedCnt}/${classifiedItems.length} câu — Ma trận & Đặc tả đã cập nhật!`, 'success');
            const savedRaw = rawTa.value;
            refreshModalBody(modal);
            modal.querySelector('#impRawText').value = savedRaw;
          } catch (err) {
            ExamApp.App.showToast(`Lỗi AI rà soát: ${err.message}`, 'error');
            reclassBtn.disabled = false;
            reclassBtn.textContent = '🤖 AI rà soát lại Chương/Bài & Mức độ';
          }
        });
      }

      modal.querySelectorAll('.imp-row-type').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.getAttribute('data-idx'));
          classifiedItems[idx].type = sel.value;
          if (sel.value === 'tf' && !Array.isArray(classifiedItems[idx].tfItems)) {
            classifiedItems[idx].tfItems = [
              { text: 'Ý a)', correct: true, level: 'biet' },
              { text: 'Ý b)', correct: true, level: 'hieu' },
              { text: 'Ý c)', correct: false, level: 'hieu' },
              { text: 'Ý d)', correct: false, level: 'vd' }
            ];
          }
          if (sel.value === 'mcq' && !Array.isArray(classifiedItems[idx].options)) {
            classifiedItems[idx].options = ['', '', '', ''];
            classifiedItems[idx].answer = 'A';
          }
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        });
      });

      modal.querySelectorAll('.imp-row-unit').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.getAttribute('data-idx'));
          const [cid, uid] = sel.value.split('|');
          classifiedItems[idx].chapterId = cid;
          classifiedItems[idx].unitId = uid;
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        });
      });

      modal.querySelectorAll('.imp-row-level').forEach(sel => {
        sel.addEventListener('change', () => {
          classifiedItems[Number(sel.getAttribute('data-idx'))].level = sel.value;
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        });
      });

      modal.querySelectorAll('.imp-row-tf-level').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.getAttribute('data-idx'));
          const sub = Number(sel.getAttribute('data-sub'));
          if (classifiedItems[idx] && Array.isArray(classifiedItems[idx].tfItems) && classifiedItems[idx].tfItems[sub]) {
            classifiedItems[idx].tfItems[sub].level = sel.value;
            const savedRaw = rawTa.value;
            refreshModalBody(modal);
            modal.querySelector('#impRawText').value = savedRaw;
          }
        });
      });

      modal.querySelectorAll('.imp-row-comp').forEach(sel => {
        sel.addEventListener('change', () => {
          classifiedItems[Number(sel.getAttribute('data-idx'))].competency = sel.value;
        });
      });

      modal.querySelectorAll('.imp-row-del').forEach(btn => {
        btn.addEventListener('click', () => {
          classifiedItems.splice(Number(btn.getAttribute('data-idx')), 1);
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        });
      });

      applyBtn.onclick = () => {
        const updateMatrix = modal.querySelector('#impChkMatrix') ? modal.querySelector('#impChkMatrix').checked : true;
        const saveToBank = modal.querySelector('#impChkBank') ? modal.querySelector('#impChkBank').checked : true;
        const proposal = ExamApp.ExamImporter.applyImportedToProfile(profile, classifiedItems, {
          updateMatrix,
          saveToBank,
          duration: detectedDuration || undefined,
          sourceFile: currentFileName || ''
        });

        if (saveToBank && classifiedItems.length > 0) {
          if (ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().signedIn) {
            const ext = String(currentFileName || '').split('.').pop().toLowerCase();
            const fType = ['pdf', 'docx', 'tex', 'txt', 'json'].includes(ext) ? ext : 'manual';
            ExamApp.CloudBank.uploadQuestions(classifiedItems, {
              fileName: currentFileName || 'Nhap_de_co_san',
              fileType: fType,
              subject: profile.meta.subject,
              grade: profile.meta.grade
            }).then(cRes => {
              if (cRes && cRes.uploaded > 0) {
                ExamApp.App.showToast(`☁️ Đã tự động cập nhật +${cRes.uploaded} câu vào Ngân hàng dùng chung!`, 'success');
              }
            }).catch(err => console.warn('Auto cloud sync from Importer failed:', err));
          }
          if (ExamApp.DriveBank && typeof ExamApp.DriveBank.autoSyncIfAuthorized === 'function') {
            ExamApp.DriveBank.autoSyncIfAuthorized(classifiedItems, {
              subject: profile.meta.subject
            }).then(dRes => {
              if (dRes && !dRes.skipped && dRes.uploaded > 0) {
                ExamApp.App.showToast(`📁 Đã tự động cập nhật +${dRes.uploaded} câu lên Google Drive dùng chung!`, 'success');
              }
            }).catch(err => console.warn('Auto Drive sync from Importer failed:', err));
          }
        }

        if (box) box.style.maxWidth = '';
        ExamApp.App.closeModal();
        const ptsTxt = proposal ? ` (${fmtPts(proposal.totalPoints)}đ · ${semLabel(proposal.detectedSemester)})` : '';
        ExamApp.App.showToast(`✅ Đã dựng Ma trận, Bảng đặc tả & Đề gốc chuẩn từ ${classifiedItems.length} câu hỏi${ptsTxt}!`, 'success');
        ExamApp.App.refreshHeader();
        ExamApp.App.switchTab('matrix');
      };
    }

    function refreshModalBody(modal) {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    }

    ExamApp.App.openModal(
      'Nhập Đề có sẵn (.pdf, .docx, LaTeX) → Tự phân loại & Đề xuất Ma trận, Đặc tả',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  ExamApp.UI.Importer = { openModal };
})();
