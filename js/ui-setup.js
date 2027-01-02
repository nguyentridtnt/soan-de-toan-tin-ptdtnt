window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let topicFilter = 'all';

  function getBaseSemester(sem) {
    if (sem === 'gk1' || sem === 'hk1') return 'hk1';
    if (sem === 'gk2' || sem === 'hk2') return 'hk2';
    return 'all';
  }

  function getDefaultExamTypeForSemester(sem) {
    if (sem === 'gk1') return 'KIỂM TRA GIỮA KÌ I';
    if (sem === 'hk1') return 'KIỂM TRA CUỐI KÌ I';
    if (sem === 'gk2') return 'KIỂM TRA GIỮA KÌ II';
    if (sem === 'hk2') return 'KIỂM TRA CUỐI KÌ II';
    return 'KIỂM TRA CUỐI NĂM';
  }

  function getRowQuestionCount(row) {
    if (!row || !row.counts) return 0;
    let sum = 0;
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      const nc = ExamApp.Store.normalizeCellCounts(row.counts[t]);
      sum += nc.biet + nc.hieu + nc.vdt + nc.vdc;
    });
    return sum;
  }

  function setRowTotalQuestions(row, newTotal, profile) {
    if (!row) return;
    const target = Math.max(0, Math.min(40, parseInt(newTotal, 10) || 0));
    const cur = getRowQuestionCount(row);
    if (target === cur) return;

    row.counts = row.counts || {};
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      row.counts[t] = ExamApp.Store.normalizeCellCounts(row.counts[t]);
    });

    const mt = ExamApp.Store.getMetaTargets(profile);
    const primaryType = mt.mcqCount > 0 ? 'mcq'
      : (mt.tfCount > 0 ? 'tf' : (mt.shortCount > 0 ? 'short' : 'essay'));

    if (target > cur) {
      row.counts[primaryType].biet += (target - cur);
    } else {
      let rem = cur - target;
      const typeOrder = ['mcq', 'short', 'tf', 'essay'];
      const lvlOrder = ['vdc', 'vdt', 'hieu', 'biet'];
      for (let ti = 0; ti < typeOrder.length && rem > 0; ti++) {
        const t = typeOrder[ti];
        for (let li = 0; li < lvlOrder.length && rem > 0; li++) {
          const lv = lvlOrder[li];
          const avail = row.counts[t][lv] || 0;
          if (avail > 0) {
            const take = Math.min(avail, rem);
            row.counts[t][lv] = avail - take;
            rem -= take;
          }
        }
      }
    }

    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      row.counts[t].vd = row.counts[t].vdt + row.counts[t].vdc;
    });
    const ec = row.counts.essay.biet + row.counts.essay.hieu + row.counts.essay.vd;
    const wEssay = Number((profile && profile.meta && profile.meta.weights && profile.meta.weights.essayDefault) || 0);
    row.essayPoints = ec > 0 ? ExamApp.Store.round2(ec * wEssay) : 0;
  }

  function formatYccdVal(val) {
    if (Array.isArray(val)) return val.map(s => '- ' + s).join('\n');
    return val || '';
  }

  function createRowFromUnit(chap, unit) {
    const y = unit.yccd || {};
    return {
      id: ExamApp.Store.uid('row'),
      chapterId: chap.id,
      chapterName: chap.name,
      unitId: unit.id,
      unitName: unit.name,
      counts: {
        mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
        tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
        short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 },
        essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }
      },
      essayPoints: 0,
      yccd: {
        biet: formatYccdVal(y.biet),
        hieu: formatYccdVal(y.hieu),
        vd: formatYccdVal(y.vd)
      },
      compCodes: {}
    };
  }

  function sortRowsByCurriculum(profile, curriculum) {
    const orderMap = new Map();
    let idx = 0;
    (curriculum || []).forEach(chap => {
      (chap.units || []).forEach(u => {
        orderMap.set(u.id, idx++);
      });
    });
    profile.matrixRows.sort((a, b) => {
      const ia = orderMap.has(a.unitId) ? orderMap.get(a.unitId) : 99999;
      const ib = orderMap.has(b.unitId) ? orderMap.get(b.unitId) : 99999;
      return ia - ib;
    });
  }

  function render(container) {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    if (ExamApp.Store.pruneInvalidMatrixRows(profile)) {
      ExamApp.Store.save();
    }
    const m = profile.meta;
    const mt = ExamApp.Store.getMetaTargets(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const round2 = ExamApp.Store.round2;
    const esc = ExamApp.MathRenderer.escapeHtml;

    const pMcq = round2(mt.mcqCount * (Number(m.weights.mcq) || 0));
    const pTf = round2(mt.tfCount * 4 * (Number(m.weights.tf) || 0));
    const pShort = round2(mt.shortCount * (Number(m.weights.short) || 0));
    const pEssay = round2(mt.essayCount * (Number(m.weights.essayDefault) || 0));
    const totalPlannedPts = round2(pMcq + pTf + pShort + pEssay);
    const totalPlannedQ = mt.mcqCount + mt.tfCount + mt.shortCount + mt.essayCount;
    const denomPts = totalPlannedPts > 0 ? totalPlannedPts : 1;

    const validGrades = ExamApp.Presets.getGradesForSubject(m.subject);
    if (!validGrades.includes(Number(m.grade))) {
      const defGr = ExamApp.Presets.getSubjectInfo(m.subject).defaultGrade;
      m.grade = (defGr && validGrades.includes(defGr))
        ? defGr
        : (validGrades.includes(8) && validGrades[validGrades.length - 1] <= 9 ? 8 : validGrades[validGrades.length - 1]);
      m.levelSchool = m.grade <= 9 ? 'THCS' : 'THPT';
    }
    const gradeOptions = validGrades.map(g => {
      return `<option value="${g}" ${Number(m.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`;
    }).join('');
    const subjBook = ExamApp.Presets.getSubjectBookName(m.subject);

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>1. Thông tin hành chính & Khung đề kiểm tra</h3>
          </div>
        </div>

        <div class="grid-3">
          <div class="form-group">
            <label>Sở Giáo dục và Đào tạo</label>
            <input type="text" class="form-control" id="metaDept" value="${esc(m.department)}">
          </div>
          <div class="form-group">
            <label>Đơn vị / Trường</label>
            <input type="text" class="form-control" id="metaSchool" value="${esc(m.school)}">
          </div>
          <div class="form-group">
            <label>Tổ chuyên môn</label>
            <input type="text" class="form-control" id="metaGroup" value="${esc(m.group)}">
          </div>
        </div>

        <div class="grid-4" style="margin-top:12px;">
          <div class="form-group">
            <label>Môn học (CT GDPT 2018)</label>
            <select class="form-control" id="metaSubject">
              ${ExamApp.Presets.renderSubjectOptionsHtml(m.subject, { withGradeHint: true })}
            </select>
            ${(ExamApp.CloudBank && typeof ExamApp.CloudBank.getAllowedSubjects === 'function' && Array.isArray(ExamApp.CloudBank.getAllowedSubjects()))
              ? `<div style="font-size:11px;color:#0369a1;margin-top:3px;">🔒 Phân quyền môn: <strong>${esc(ExamApp.CloudBank.getAllowedSubjectsLabel())}</strong></div>`
              : ''}
          </div>
          <div class="form-group">
            <label>Khối lớp</label>
            <select class="form-control" id="metaGrade">${gradeOptions}</select>
            ${(ExamApp.CloudBank && typeof ExamApp.CloudBank.getAllowedLevels === 'function' && Array.isArray(ExamApp.CloudBank.getAllowedLevels()))
              ? `<div style="font-size:11px;color:#0369a1;margin-top:3px;">🏫 Khối dạy: <strong>${esc(ExamApp.CloudBank.getAllowedLevelsLabel())}</strong></div>`
              : ''}
          </div>
          <div class="form-group">
            <label>Học kì / Kì kiểm tra</label>
            <select class="form-control" id="metaSemester">
              <option value="gk1" ${m.semester === 'gk1' ? 'selected' : ''}>Giữa học kì I</option>
              <option value="hk1" ${m.semester === 'hk1' ? 'selected' : ''}>Cuối học kì I</option>
              <option value="gk2" ${m.semester === 'gk2' ? 'selected' : ''}>Giữa học kì II</option>
              <option value="hk2" ${m.semester === 'hk2' ? 'selected' : ''}>Cuối học kì II</option>
              <option value="all" ${m.semester === 'all' ? 'selected' : ''}>Cả năm (HK1 + HK2)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Thời gian làm bài (phút)</label>
            <input type="number" class="form-control" id="metaDuration" min="15" max="150" value="${Number(m.duration || 90)}">
          </div>
        </div>

        <div class="grid-2" style="margin-top:12px;">
          <div class="form-group">
            <label>Tên kì kiểm tra</label>
            <input type="text" class="form-control" id="metaExamType" value="${esc(m.examType)}">
          </div>
          <div class="form-group">
            <label>Năm học</label>
            <input type="text" class="form-control" id="metaSchoolYear" value="${esc(m.schoolYear)}">
          </div>
        </div>
        ${(() => {
          const curRegMode = (ExamApp.Presets && ExamApp.Presets.getRegulationMode) ? ExamApp.Presets.getRegulationMode(m) : (m.regulationMode === 'cv7991' ? 'cv7991' : 'school_custom');
          const regInfo = (ExamApp.Presets && ExamApp.Presets.getRegulationModeInfo) ? ExamApp.Presets.getRegulationModeInfo(m) : { defaultRefDoc: '' };
          const refVal = (m.referenceDoc !== undefined && m.referenceDoc !== null) ? m.referenceDoc : regInfo.defaultRefDoc;
          return `
        <div class="grid-2" style="margin-top:12px;">
          <div class="form-group">
            <label>Chế độ quy định Ma trận (không bắt buộc CV 7991)</label>
            <select class="form-control" id="metaRegMode">
              <option value="school_custom" ${curRegMode === 'school_custom' ? 'selected' : ''}>🏫 Linh hoạt theo quy định trường (tự điều chỉnh Ma trận)</option>
              <option value="cv7991" ${curRegMode === 'cv7991' ? 'selected' : ''}>📜 Tham chiếu chuẩn Công văn 7991/BGDĐT-GDTrH</option>
            </select>
          </div>
          <div class="form-group">
            <label>Dòng căn cứ in trên Ma trận &amp; Bảng đặc tả (tùy sửa theo trường)</label>
            <input type="text" class="form-control" id="metaReferenceDoc" value="${esc(refVal)}" placeholder="VD: Theo quy định kiểm tra, đánh giá của nhà trường / Tổ chuyên môn">
          </div>
        </div>
        <div style="margin-top:10px;padding:8px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;font-size:12.5px;color:#166534;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span>📚 <strong>SGK:</strong> ${esc(subjBook)} · ${curRegMode === 'school_custom' ? '<strong>Chế độ linh hoạt:</strong> Thầy/cô tự do chỉnh số câu, điểm/câu, tỉ lệ TN–TL, Biết–Hiểu–VD và thời lượng theo quy định trường.' : 'Đối chiếu tham khảo theo TT 32/2018 &amp; Công văn 7991/BGDĐT-GDTrH.'}</span>
          <button type="button" class="btn btn-xs btn-outline" id="btnApplySubjectPreset">⚡ Nạp khung điểm gợi ý môn này</button>
        </div>`;
        })()}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3>2. Thiết lập Số câu, Điểm mỗi câu &amp; Tỉ lệ mức độ nhận thức</h3>
            <p class="card-subtitle">Tự do điều chỉnh số câu, trọng số điểm từng dạng và tỉ lệ Biết – Hiểu – Vận dụng theo quy định của trường hoặc mẫu gợi ý.</p>
          </div>
          <span class="stat-pill ${Math.abs(totalPlannedPts - 10) <= 0.01 ? 'ok' : 'error'}">
            Tổng dự kiến: ${totalPlannedQ} câu · ${fmt(totalPlannedPts, 2)} / 10,00 điểm
          </span>
        </div>

        <div style="padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">

          <div class="table-scroll">
            <table class="cv-table" style="min-width:680px;">
              <thead>
                <tr>
                  <th>Dạng câu hỏi</th>
                  <th style="width:130px;">Số câu</th>
                  <th style="width:165px;">Điểm / câu (hoặc / ý)</th>
                  <th style="width:120px;">Thành điểm</th>
                  <th style="width:90px;">Tỉ lệ %</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Phần I.</strong> Trắc nghiệm nhiều lựa chọn</td>
                  <td style="text-align:center;"><input type="number" min="0" max="60" class="form-control" id="cntMcq" value="${mt.mcqCount}" style="text-align:center;"></td>
                  <td style="text-align:center;"><input type="number" step="0.05" min="0" class="form-control" id="wMcq" value="${m.weights.mcq}" style="text-align:center;"></td>
                  <td style="text-align:center;font-weight:700;">${fmt(pMcq, 2)} đ</td>
                  <td style="text-align:center;">${fmt((pMcq / denomPts) * 100)}%</td>
                </tr>
                <tr>
                  <td>
                    <strong>Phần II.</strong> Trắc nghiệm Đúng – Sai <span style="color:#64748b;font-size:11.5px;">(= ${mt.tfCount * 4} ý)</span>
                  </td>
                  <td style="text-align:center;"><input type="number" min="0" max="15" class="form-control" id="cntTf" value="${mt.tfCount}" style="text-align:center;"></td>
                  <td style="text-align:center;">
                    <input type="number" step="0.05" min="0" class="form-control" id="wTf" value="${m.weights.tf}" style="text-align:center;" title="Điểm quy đổi mỗi ý (1 câu 4 ý = 4 × điểm/ý; thang lũy tiến tự nhân theo điểm câu)">
                  </td>
                  <td style="text-align:center;font-weight:700;">${fmt(pTf, 2)} đ</td>
                  <td style="text-align:center;">${fmt((pTf / denomPts) * 100)}%</td>
                </tr>
                <tr>
                  <td><strong>Phần III.</strong> Trắc nghiệm trả lời ngắn</td>
                  <td style="text-align:center;"><input type="number" min="0" max="20" class="form-control" id="cntShort" value="${mt.shortCount}" style="text-align:center;"></td>
                  <td style="text-align:center;"><input type="number" step="0.05" min="0" class="form-control" id="wShort" value="${m.weights.short}" style="text-align:center;"></td>
                  <td style="text-align:center;font-weight:700;">${fmt(pShort, 2)} đ</td>
                  <td style="text-align:center;">${fmt((pShort / denomPts) * 100)}%</td>
                </tr>
                <tr>
                  <td><strong>Phần IV.</strong> Tự luận</td>
                  <td style="text-align:center;"><input type="number" min="0" max="15" class="form-control" id="cntEssay" value="${mt.essayCount}" style="text-align:center;"></td>
                  <td style="text-align:center;"><input type="number" step="0.25" min="0" class="form-control" id="wEssay" value="${m.weights.essayDefault}" style="text-align:center;"></td>
                  <td style="text-align:center;font-weight:700;">${fmt(pEssay, 2)} đ</td>
                  <td style="text-align:center;">${fmt((pEssay / denomPts) * 100)}%</td>
                </tr>
                <tr class="summary-row">
                  <td>Tổng cộng dự kiến</td>
                  <td>${totalPlannedQ} câu</td>
                  <td>—</td>
                  <td>${fmt(totalPlannedPts, 2)} đ</td>
                  <td>100%</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="grid-2" style="margin-top:10px;align-items:end;">
            <div class="form-group">
              <label>Cách tính điểm Phần II (Trắc nghiệm Đúng – Sai)</label>
              <select class="form-control" id="tfScoringMode">
                <option value="per_item" ${m.tfScoringMode === 'per_item' ? 'selected' : ''}>${esc(ExamApp.Presets.getTfScoringText(Object.assign({}, m, { tfScoringMode: 'per_item' })).name)}</option>
                <option value="tnthpt_2026" ${(!m.tfScoringMode || m.tfScoringMode === 'tnthpt_2026') ? 'selected' : ''}>${esc(ExamApp.Presets.getTfScoringText(Object.assign({}, m, { tfScoringMode: 'tnthpt_2026' })).name)}</option>
              </select>
            </div>
            <div style="padding:8px 10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;font-size:12px;color:#1e3a8a;">
              <strong>Quy tắc đang áp dụng:</strong> ${esc(ExamApp.Presets.getTfScoringText(m).examNote)}
            </div>
          </div>

          <div class="grid-3" style="margin-top:10px;">
            <div class="form-group">
              <label>Tỉ lệ mục tiêu Biết (%)</label>
              <input type="number" min="0" max="100" class="form-control" id="tBiet" value="${m.targetLevels.biet}">
            </div>
            <div class="form-group">
              <label>Tỉ lệ mục tiêu Hiểu (%)</label>
              <input type="number" min="0" max="100" class="form-control" id="tHieu" value="${m.targetLevels.hieu}">
            </div>
            <div class="form-group">
              <label>Tỉ lệ mục tiêu Vận dụng (%)</label>
              <input type="number" min="0" max="100" class="form-control" id="tVd" value="${m.targetLevels.vd}">
            </div>
          </div>
        </div>
      </div>

      <div class="card" id="topicSelectorCard">
        <div class="card-header">
          <div>
            <h3>3. Chọn Chủ đề / Bài học kiểm tra</h3>
          </div>
        </div>
        <div id="topicSelectorBody"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
          <button class="btn btn-primary" id="btnNextToMatrixBottom">Sang Bước 2: Phân bổ Ma trận →</button>
        </div>
      </div>
    `;

    const numOr = (raw, def) => {
      const n = parseFloat(raw);
      return Number.isFinite(n) ? n : def;
    };

    const saveFields = () => {
      const prevRegMode = (ExamApp.Presets && ExamApp.Presets.getRegulationMode) ? ExamApp.Presets.getRegulationMode(m) : (m.regulationMode === 'cv7991' ? 'cv7991' : 'school_custom');
      m.department = container.querySelector('#metaDept').value.trim();
      m.school = container.querySelector('#metaSchool').value.trim();
      m.group = container.querySelector('#metaGroup').value.trim();
      m.subject = container.querySelector('#metaSubject').value;
      m.grade = Number(container.querySelector('#metaGrade').value);
      m.levelSchool = m.grade <= 9 ? 'THCS' : 'THPT';
      m.semester = container.querySelector('#metaSemester').value;
      m.duration = Number(container.querySelector('#metaDuration').value) || 90;
      m.examType = container.querySelector('#metaExamType').value.trim();
      m.schoolYear = container.querySelector('#metaSchoolYear').value.trim();
      const regSel = container.querySelector('#metaRegMode');
      const refInp = container.querySelector('#metaReferenceDoc');
      const nextRegMode = regSel ? (regSel.value === 'cv7991' ? 'cv7991' : 'school_custom') : prevRegMode;
      m.regulationMode = nextRegMode;
      let nextRefDoc = refInp ? refInp.value.trim() : (m.referenceDoc || '');
      if (nextRegMode !== prevRegMode && ExamApp.Presets && ExamApp.Presets.REGULATION_MODES) {
        const defSchool = ExamApp.Presets.REGULATION_MODES.school_custom.defaultRefDoc;
        const defCv = ExamApp.Presets.REGULATION_MODES.cv7991.defaultRefDoc;
        if (!nextRefDoc || nextRefDoc === defSchool || nextRefDoc === defCv) {
          nextRefDoc = ExamApp.Presets.REGULATION_MODES[nextRegMode].defaultRefDoc;
        }
      }
      m.referenceDoc = nextRefDoc;
      m.tfScoringMode = container.querySelector('#tfScoringMode').value;
      m.targets = {
        mcqCount: Math.max(0, parseInt(container.querySelector('#cntMcq').value, 10) || 0),
        tfCount: Math.max(0, parseInt(container.querySelector('#cntTf').value, 10) || 0),
        shortCount: Math.max(0, parseInt(container.querySelector('#cntShort').value, 10) || 0),
        essayCount: Math.max(0, parseInt(container.querySelector('#cntEssay').value, 10) || 0)
      };
      m.weights.mcq = Math.max(0, numOr(container.querySelector('#wMcq').value, 0));
      m.weights.tf = Math.max(0, numOr(container.querySelector('#wTf').value, 0.25));
      m.weights.short = Math.max(0, numOr(container.querySelector('#wShort').value, 0));
      m.weights.essayDefault = Math.max(0, numOr(container.querySelector('#wEssay').value, 0));
      m.targetLevels.biet = Math.max(0, Math.min(100, numOr(container.querySelector('#tBiet').value, 40)));
      m.targetLevels.hieu = Math.max(0, Math.min(100, numOr(container.querySelector('#tHieu').value, 30)));
      m.targetLevels.vd = Math.max(0, Math.min(100, numOr(container.querySelector('#tVd').value, 30)));
      profile.updatedAt = new Date().toISOString();
      ExamApp.Store.save();
      ExamApp.App.refreshHeader();
    };

    const resolveRowSemester = (row, curriculum) => {
      if (!row || !Array.isArray(curriculum)) return 'all';
      for (let i = 0; i < curriculum.length; i++) {
        const ch = curriculum[i];
        if (ch.id === row.chapterId || (ch.units || []).some(u => u.id === row.unitId)) {
          return ch.semester || 'all';
        }
      }
      return 'all';
    };

    const renderTopicSelector = () => {
      const body = container.querySelector('#topicSelectorBody');
      if (!body) return;
      const curriculum = ExamApp.Store.getCurriculumForProfile(profile) || [];
      const rowByUnit = new Map();
      (profile.matrixRows || []).forEach(r => {
        if (r.unitId) rowByUnit.set(r.unitId, r);
      });

      const visibleChapters = curriculum.filter(chap => topicFilter === 'all' || chap.semester === topicFilter);
      const allRows = profile.matrixRows || [];
      const selectedTotal = allRows.length;
      const totalSelectedQ = allRows.reduce((s, r) => s + getRowQuestionCount(r), 0);
      const hk1SelectedCnt = allRows.filter(r => resolveRowSemester(r, curriculum) === 'hk1').length;
      const hk2SelectedCnt = allRows.filter(r => resolveRowSemester(r, curriculum) === 'hk2').length;
      const hiddenOffFilterRows = topicFilter === 'all'
        ? []
        : allRows.filter(r => {
            const rs = resolveRowSemester(r, curriculum);
            return rs !== 'all' && rs !== topicFilter;
          });
      const activeSemName = topicFilter === 'hk1' ? 'Học kì I' : (topicFilter === 'hk2' ? 'Học kì II' : 'Cả năm');
      const hiddenSemWarnHtml = hiddenOffFilterRows.length > 0 ? `
        <div id="hiddenOffSemWarn" style="margin-bottom:10px;padding:9px 12px;background:#fffbeb;border:1px solid #f59e0b;border-left:4px solid #d97706;border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;color:#92400e;">
          <div style="flex:1;min-width:220px;">
            <strong>⚠️ Đang có ${hiddenOffFilterRows.length} bài học ngoài ${activeSemName} được chọn ngầm:</strong>
            <span style="color:#78350f;">${esc(hiddenOffFilterRows.map(r => r.unitName || r.chapterName).slice(0, 3).join('; '))}${hiddenOffFilterRows.length > 3 ? ` và ${hiddenOffFilterRows.length - 3} bài khác` : ''}</span>.
            <div style="font-size:11.5px;color:#b45309;margin-top:2px;">Nếu không gỡ, AI gợi ý Ma trận &amp; Bảng đặc tả sẽ vẫn tính điểm cho các bài này.</div>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-xs btn-warning" id="btnRemoveHiddenOffSem">🗑️ Gỡ ${hiddenOffFilterRows.length} bài ngoài ${activeSemName}</button>
            <button type="button" class="btn btn-xs btn-outline" id="btnShowAllForHidden">👁️ Hiện cả năm</button>
          </div>
        </div>
      ` : '';

      const chaptersHtml = visibleChapters.map(chap => {
        const units = chap.units || [];
        const selectedInChap = units.filter(u => rowByUnit.has(u.id)).length;
        const allSelected = units.length > 0 && selectedInChap === units.length;
        const semLabel = chap.semester === 'hk1' ? 'HK I' : (chap.semester === 'hk2' ? 'HK II' : 'Cả năm');
        const semCls = chap.semester === 'hk2' ? 'sem-tag hk2' : 'sem-tag';

        const chipsHtml = units.map(u => {
          const row = rowByUnit.get(u.id);
          const isSelected = Boolean(row);
          const qCount = row ? getRowQuestionCount(row) : 0;
          return `
            <div class="lesson-chip ${isSelected ? 'selected' : ''}" role="button" tabindex="0" data-chap-id="${esc(chap.id)}" data-unit-id="${esc(u.id)}">
              <span class="lesson-chip-left">
                <span class="lesson-check">${isSelected ? '✓' : '+'}</span>
                <span>${esc(u.name)}</span>
              </span>
              <span class="lesson-chip-meta">
                ${u.track === 'ICT' ? '<span class="chip-badge">ICT</span>' : ''}
                ${isSelected ? `
                  <span class="chip-qty-box" title="Chọn số câu cho bài học này">
                    <button type="button" class="chip-qty-btn" data-qty-delta="-1" data-unit-id="${esc(u.id)}">−</button>
                    <input type="number" min="0" max="40" class="chip-qty-input" data-unit-id="${esc(u.id)}" value="${qCount}">
                    <button type="button" class="chip-qty-btn" data-qty-delta="1" data-unit-id="${esc(u.id)}">+</button>
                  </span>
                ` : ''}
              </span>
            </div>
          `;
        }).join('');

        return `
          <div class="topic-group">
            <div class="topic-group-head">
              <div class="topic-group-title">
                <span class="${semCls}">${semLabel}</span>
                <span>${esc(chap.name)}</span>
                <span style="font-weight:500; color:var(--text-light); font-size:12px;">(${selectedInChap}/${units.length} bài)</span>
              </div>
              <button type="button" class="btn btn-sm ${allSelected ? 'btn-outline' : 'btn-secondary'}" data-toggle-chap="${esc(chap.id)}">
                ${allSelected ? 'Bỏ cả chương' : '✓ Chọn cả chương'}
              </button>
            </div>
            <div class="lesson-chip-grid">${chipsHtml}</div>
          </div>
        `;
      }).join('');

      body.innerHTML = `
        <div class="topic-toolbar">
          <div class="topic-filter-pills">
            <button type="button" class="topic-pill ${topicFilter === 'all' ? 'active' : ''}" data-filter="all">Tất cả cả năm${selectedTotal > 0 ? ` (${selectedTotal})` : ''}</button>
            <button type="button" class="topic-pill ${topicFilter === 'hk1' ? 'active' : ''}" data-filter="hk1">Học kì I${hk1SelectedCnt > 0 ? ` (${hk1SelectedCnt})` : ''}</button>
            <button type="button" class="topic-pill ${topicFilter === 'hk2' ? 'active' : ''}" data-filter="hk2">Học kì II${hk2SelectedCnt > 0 ? ` (${hk2SelectedCnt})` : ''}</button>
          </div>
          <div class="btn-group" style="align-items:center;">
            <span style="font-size:13px; color:var(--text-muted); margin-right:6px;">
              Đã chọn <strong style="color:var(--primary);">${selectedTotal}</strong> bài học · Tổng <strong style="color:var(--primary);">${totalSelectedQ}</strong> câu/ý
            </span>
            <button type="button" class="btn btn-sm btn-outline" id="btnSelectVisibleTopics">Chọn tất cả đang hiện</button>
            <button type="button" class="btn btn-sm btn-outline" id="btnClearAllTopics">Bỏ chọn tất cả</button>
          </div>
        </div>
        ${hiddenSemWarnHtml}
        <div class="topic-groups">
          ${chaptersHtml || '<div class="empty-state">Không có bài học nào trong bộ lọc học kì này.</div>'}
        </div>
      `;

      body.querySelectorAll('[data-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
          topicFilter = btn.dataset.filter;
          renderTopicSelector();
        });
      });

      const btnRemHidden = body.querySelector('#btnRemoveHiddenOffSem');
      if (btnRemHidden) {
        btnRemHidden.addEventListener('click', () => {
          if (ExamApp.Store.pushProfileSnapshot) {
            ExamApp.Store.pushProfileSnapshot(profile, `Gỡ bài ngoài ${activeSemName}`);
          }
          const hiddenIds = new Set(hiddenOffFilterRows.map(r => r.unitId || r.id));
          profile.matrixRows = (profile.matrixRows || []).filter(r => !hiddenIds.has(r.unitId || r.id));
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          ExamApp.App.showToast(`Đã gỡ ${hiddenOffFilterRows.length} bài học ngoài ${activeSemName}!`, 'success');
          renderTopicSelector();
        });
      }
      const btnShowAllHidden = body.querySelector('#btnShowAllForHidden');
      if (btnShowAllHidden) {
        btnShowAllHidden.addEventListener('click', () => {
          topicFilter = 'all';
          renderTopicSelector();
        });
      }

      body.querySelector('#btnSelectVisibleTopics').addEventListener('click', () => {
        const existingIds = new Set((profile.matrixRows || []).map(r => r.unitId));
        visibleChapters.forEach(chap => {
          (chap.units || []).forEach(u => {
            if (!existingIds.has(u.id)) {
              profile.matrixRows.push(createRowFromUnit(chap, u));
              existingIds.add(u.id);
            }
          });
        });
        sortRowsByCurriculum(profile, curriculum);
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        renderTopicSelector();
      });

      body.querySelector('#btnClearAllTopics').addEventListener('click', () => {
        if (ExamApp.Store.pushProfileSnapshot) ExamApp.Store.pushProfileSnapshot(profile, 'Bỏ chọn tất cả bài học');
        profile.matrixRows = [];
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        renderTopicSelector();
      });

      body.querySelectorAll('[data-toggle-chap]').forEach(btn => {
        btn.addEventListener('click', () => {
          const chapId = btn.dataset.toggleChap;
          const chap = curriculum.find(c => c.id === chapId);
          if (!chap) return;
          const unitIds = new Set((chap.units || []).map(u => u.id));
          const allSelected = (chap.units || []).every(u => profile.matrixRows.some(r => r.unitId === u.id));
          if (allSelected) {
            profile.matrixRows = profile.matrixRows.filter(r => !unitIds.has(r.unitId));
          } else {
            const existing = new Set(profile.matrixRows.map(r => r.unitId));
            (chap.units || []).forEach(u => {
              if (!existing.has(u.id)) {
                profile.matrixRows.push(createRowFromUnit(chap, u));
              }
            });
            sortRowsByCurriculum(profile, curriculum);
          }
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          renderTopicSelector();
        });
      });

      body.querySelectorAll('.chip-qty-box').forEach(box => {
        box.addEventListener('click', (e) => e.stopPropagation());
        box.addEventListener('keydown', (e) => e.stopPropagation());
      });

      body.querySelectorAll('.chip-qty-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const unitId = btn.dataset.unitId;
          const delta = parseInt(btn.dataset.qtyDelta, 10) || 0;
          const row = profile.matrixRows.find(r => r.unitId === unitId);
          if (!row) return;
          setRowTotalQuestions(row, getRowQuestionCount(row) + delta, profile);
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          renderTopicSelector();
        });
      });

      body.querySelectorAll('.chip-qty-input').forEach(inp => {
        inp.addEventListener('click', (e) => e.stopPropagation());
        inp.addEventListener('change', (e) => {
          e.stopPropagation();
          const unitId = inp.dataset.unitId;
          const row = profile.matrixRows.find(r => r.unitId === unitId);
          if (!row) return;
          setRowTotalQuestions(row, inp.value, profile);
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          renderTopicSelector();
        });
      });

      const toggleChip = (btn) => {
        const chapId = btn.dataset.chapId;
        const unitId = btn.dataset.unitId;
        const existingIdx = profile.matrixRows.findIndex(r => r.unitId === unitId);
        if (existingIdx >= 0) {
          profile.matrixRows.splice(existingIdx, 1);
        } else {
          const chap = curriculum.find(c => c.id === chapId);
          const unit = chap && (chap.units || []).find(u => u.id === unitId);
          if (!chap || !unit) return;
          profile.matrixRows.push(createRowFromUnit(chap, unit));
          sortRowsByCurriculum(profile, curriculum);
        }
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        renderTopicSelector();
      };

      body.querySelectorAll('.lesson-chip').forEach(btn => {
        btn.addEventListener('click', () => toggleChip(btn));
        btn.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleChip(btn);
          }
        });
      });
    };

    renderTopicSelector();

    const applyPresetToProfile = (presetObj) => {
      if (!presetObj) return;
      m.weights = Object.assign({}, presetObj.weights);
      m.tfScoringMode = presetObj.tfScoringMode || 'tnthpt_2026';
      m.targets = Object.assign({}, presetObj.targets);
      m.targetLevels = Object.assign({}, presetObj.targetLevels || { biet: 40, hieu: 30, vd: 30 });
    };

    const btnApplySubjPreset = container.querySelector('#btnApplySubjectPreset');
    if (btnApplySubjPreset) {
      btnApplySubjPreset.addEventListener('click', () => {
        saveFields();
        const preset = ExamApp.Presets.getDefaultPresetForSubject(m.subject, m.grade);
        const sInfo = ExamApp.Presets.getSubjectInfo(m.subject);
        applyPresetToProfile(preset);
        m.duration = sInfo.defaultDuration || m.duration;
        profile.updatedAt = new Date().toISOString();
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        ExamApp.App.showToast(`Đã nạp khung điểm gợi ý cho môn ${sInfo.name} Lớp ${m.grade} (thầy/cô có thể chỉnh tự do)!`, 'success');
        render(container);
      });
    }

    container.querySelectorAll('input, select').forEach(el => {
      if (el.classList.contains('chip-qty-input')) return;
      el.addEventListener('change', async () => {
        const prevSubj = m.subject;
        const shouldRerender = ['metaSubject', 'metaGrade', 'metaSemester', 'metaRegMode', 'tfScoringMode', 'cntMcq', 'cntTf', 'cntShort', 'cntEssay', 'wMcq', 'wTf', 'wShort', 'wEssay'].includes(el.id);
        saveFields();
        if (el.id === 'metaExamType') {
          ExamApp.App.refreshProfileSelect && ExamApp.App.refreshProfileSelect();
        } else if (el.id === 'metaSubject') {
          const sInfo = ExamApp.Presets.getSubjectInfo(m.subject);
          const validGrs = ExamApp.Presets.getGradesForSubject(m.subject);
          if (!validGrs.includes(Number(m.grade))) {
            const defGr = sInfo.defaultGrade;
            m.grade = (defGr && validGrs.includes(defGr))
              ? defGr
              : (validGrs.includes(8) && validGrs[validGrs.length - 1] <= 9 ? 8 : validGrs[validGrs.length - 1]);
            m.levelSchool = m.grade <= 9 ? 'THCS' : 'THPT';
          }
          m.duration = sInfo.defaultDuration || m.duration;
          const allDefaultGroups = ExamApp.Presets.SUBJECTS.map(s => s.defaultGroup);
          if (!m.group || allDefaultGroups.includes(m.group)) {
            m.group = sInfo.defaultGroup || m.group;
          }
          if (prevSubj !== m.subject) {
            applyPresetToProfile(ExamApp.Presets.getDefaultPresetForSubject(m.subject, m.grade));
          }
          profile.matrixRows = [];
          profile.assignedQuestions = { mcq: [], tf: [], short: [], essay: [] };
          profile.mixedVariants = [];
          profile.backupAssignedQuestions = { mcq: [], tf: [], short: [], essay: [] };
          profile.backupMixedVariants = [];
          if (typeof ExamApp.Store.populateDefaultMatrixRows === 'function') {
            ExamApp.Store.populateDefaultMatrixRows(profile, { distribute: true });
          }
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          ExamApp.App.refreshProfileSelect && ExamApp.App.refreshProfileSelect();
        } else if (el.id === 'metaGrade') {
          ExamApp.Store.pruneInvalidMatrixRows(profile);
          profile.assignedQuestions = { mcq: [], tf: [], short: [], essay: [] };
          profile.mixedVariants = [];
          profile.backupAssignedQuestions = { mcq: [], tf: [], short: [], essay: [] };
          profile.backupMixedVariants = [];
          if ((!profile.matrixRows || profile.matrixRows.length === 0) && typeof ExamApp.Store.populateDefaultMatrixRows === 'function') {
            ExamApp.Store.populateDefaultMatrixRows(profile, { distribute: true });
          }
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          ExamApp.App.refreshProfileSelect && ExamApp.App.refreshProfileSelect();
        } else if (el.id === 'metaSemester') {
          m.examType = getDefaultExamTypeForSemester(m.semester);
          const nextBaseSem = getBaseSemester(m.semester);
          topicFilter = nextBaseSem;
          if (nextBaseSem !== 'all' && Array.isArray(profile.matrixRows) && profile.matrixRows.length > 0) {
            const curTree = ExamApp.Store.getCurriculumForProfile(profile) || [];
            const offRows = profile.matrixRows.filter(r => {
              const rs = resolveRowSemester(r, curTree);
              return rs !== 'all' && rs !== nextBaseSem;
            });
            if (offRows.length > 0) {
              const nextLbl = nextBaseSem === 'hk1' ? 'Học kì I' : 'Học kì II';
              const oldLbl = nextBaseSem === 'hk1' ? 'Học kì II' : 'Học kì I';
              const previewNames = offRows.map(r => r.unitName || r.chapterName).slice(0, 3).join('; ');
              const shouldClear = (ExamApp.App && typeof ExamApp.App.confirmDialog === 'function')
                ? await ExamApp.App.confirmDialog(
                    `Hồ sơ đang có ${offRows.length} bài học thuộc ${oldLbl} (${previewNames}${offRows.length > 3 ? '...' : ''}).\n\nGỡ các bài thuộc ${oldLbl} để tự nạp bài mới đúng phạm vi ${nextLbl}?`,
                    { title: `Chuyển sang ${nextLbl}`, okText: `Gỡ ${offRows.length} bài ${oldLbl}`, cancelText: 'Giữ nguyên' }
                  )
                : false;
              if (shouldClear) {
                if (ExamApp.Store.pushProfileSnapshot) {
                  ExamApp.Store.pushProfileSnapshot(profile, `Gỡ bài ${oldLbl} khi đổi sang ${nextLbl}`);
                }
                const offSet = new Set(offRows.map(r => r.unitId || r.id));
                profile.matrixRows = profile.matrixRows.filter(r => !offSet.has(r.unitId || r.id));
                if (profile.matrixRows.length === 0 && typeof ExamApp.Store.populateDefaultMatrixRows === 'function') {
                  const popRes = ExamApp.Store.populateDefaultMatrixRows(profile, { distribute: true });
                  ExamApp.App.showToast(`Đã gỡ ${offRows.length} bài ${oldLbl} và tự nạp ${popRes.rowCount} bài ${nextLbl} (đủ 10,0đ)!`, 'success');
                } else {
                  ExamApp.App.showToast(`Đã gỡ ${offRows.length} bài thuộc ${oldLbl}. Thầy/cô chọn bài mới cho ${nextLbl}!`, 'success');
                }
              }
            }
          }
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          ExamApp.App.refreshProfileSelect && ExamApp.App.refreshProfileSelect();
        }
        if (shouldRerender) render(container);
      });
    });

    const goMatrix = () => {
      saveFields();
      const curStats = ExamApp.Store.computeMatrixStats(profile);
      if ((!profile.matrixRows || profile.matrixRows.length === 0 || (curStats.totalPoints || 0) <= 0.01)
          && typeof ExamApp.Store.populateDefaultMatrixRows === 'function') {
        const res = ExamApp.Store.populateDefaultMatrixRows(profile, { distribute: true });
        if (res && (res.added > 0 || res.distributed)) {
          profile.updatedAt = new Date().toISOString();
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          const stAfter = ExamApp.Store.computeMatrixStats(profile);
          if (stAfter.totalPoints > 0) {
            ExamApp.App.showToast(`✨ Đã tự động phân bổ Ma trận (${ExamApp.Store.formatVnNum(stAfter.totalPoints)}đ) cho ${res.rowCount} bài học đã chọn.`, 'success');
          }
        }
      }
      ExamApp.App.switchTab('matrix');
    };
    const nextBtn = container.querySelector('#btnNextToMatrixBottom');
    if (nextBtn) nextBtn.addEventListener('click', goMatrix);
  }

  ExamApp.UI.Setup = { render };
})();
