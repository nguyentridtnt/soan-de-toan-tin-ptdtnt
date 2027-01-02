window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let lastScoreRaw = '';
  let lastClassSize = 35;
  let lastWrongMap = {};
  let lastAnalysis = null;
  let studyGuideMode = 'similar';
  let studyGuideIncludeSummary = true;
  let studyGuideAiExtra = [];
  const sgCustomCountsByProfile = {};
  let pracLogFilterClass = 'all';
  const cloudPracAttemptsByRoom = {};
  let activePracRoomSubId = '';
  let unsubPracRoomAttempts = null;
  let lastRenderContainer = null;

  function parseScoresFromLines(raw) {
    const lines = String(raw || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (lines.length === 0) return [];
    const out = [];
    const pushIfValid = (tok) => {
      const s = String(tok || '').trim().replace(',', '.');
      if (!/^\d{1,2}(\.\d{1,2})?$/.test(s)) return;
      const v = Number(s);
      if (!isNaN(v) && v >= 0 && v <= 10) out.push(v);
    };
    for (const ln of lines) {
      if (/^\d{1,2}[,.]\d{1,2}$/.test(ln)) {
        pushIfValid(ln);
      } else if (/[;\t]/.test(ln)) {
        ln.split(/[;\t]+/).forEach(cell => {
          const c = cell.trim();
          if (/^\d{1,2}[,.]\d{1,2}$/.test(c)) pushIfValid(c);
          else c.split(/\s+/).forEach(pushIfValid);
        });
      } else {
        // Nếu dòng gồm các số cách nhau bằng khoảng trắng và dùng dấu phẩy thập phân (VD: "7,5 8,25 6,0")
        const wsTokens = ln.split(/\s+/).filter(Boolean);
        const looksLikeSpaceSeparatedVnDecimals = wsTokens.length > 1 && wsTokens.every(t => /^\d{1,2}(,\d{1,2})?$/.test(t));
        if (looksLikeSpaceSeparatedVnDecimals) {
          wsTokens.forEach(pushIfValid);
        } else {
          ln.split(/[\t;,\s]+/).forEach(pushIfValid);
        }
      }
    }
    return out;
  }

  function resolveExamQuestionsFlat(profile, examSet) {
    const state = ExamApp.Store.getState();
    const orig = (ExamApp.Mixer && ExamApp.Mixer.resolveOriginalExamData)
      ? ExamApp.Mixer.resolveOriginalExamData(profile, state.questionBank || [], examSet || 'official')
      : { mcq: [], tf: [], short: [], essay: [] };
    const flat = [];
    const pushList = (arr, partLbl, typeLbl) => {
      (arr || []).forEach((q, idx) => {
        if (!q) return;
        flat.push({
          key: `${q.type}_${idx}_${q.id}`,
          label: `${partLbl} – Câu ${idx + 1}`,
          typeLbl,
          q
        });
      });
    };
    pushList(orig.mcq, 'Phần I (TN)', 'TN');
    pushList(orig.tf, 'Phần II (Đ/S)', 'Đ/S');
    pushList(orig.short, 'Phần III (TLN)', 'TLN');
    pushList(orig.essay, 'Phần IV (TL)', 'TL');
    return flat;
  }

  function resolveUnitName(q) {
    if (!q || !q.unitId) return 'Chưa gắn bài học';
    const chs = ExamApp.Store.getCurriculumBySubjectGrade(q.subject || 'math', Number(q.grade) || 12) || [];
    for (const ch of chs) {
      const u = (ch.units || []).find(item => item.id === q.unitId);
      if (u) return u.name;
    }
    return q.unitId;
  }

  function buildRemedialQuestionsForWeakUnits(profile, weakUnitIds, excludeIds) {
    const bank = ExamApp.Store.getState().questionBank || [];
    const subj = profile.meta.subject;
    const gr = Number(profile.meta.grade);
    const weakSet = new Set(weakUnitIds);
    const excl = new Set(excludeIds || []);

    const candidates = bank.filter(q =>
      q && q.subject === subj && Number(q.grade) === gr && weakSet.has(q.unitId) && !excl.has(q.id)
    );
    // Nếu không đủ câu mới chưa nằm trong đề, cho phép bổ sung thêm câu cùng đơn vị kiến thức
    const fallback = candidates.length >= 6
      ? candidates
      : candidates.concat(bank.filter(q => q && q.subject === subj && Number(q.grade) === gr && weakSet.has(q.unitId) && excl.has(q.id)));

    const picked = { mcq: [], tf: [], short: [], essay: [] };
    const caps = { mcq: 10, tf: 2, short: 4, essay: 2 };
    fallback.forEach(q => {
      if (picked[q.type] && picked[q.type].length < caps[q.type]) {
        picked[q.type].push(q);
      }
    });
    return picked;
  }

  function render(container) {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    const state = ExamApp.Store.getState();
    const variants = profile.mixedVariants || [];
    const backupVariants = profile.backupMixedVariants || [];
    const backupOrig = (ExamApp.Mixer && ExamApp.Mixer.resolveOriginalExamData)
      ? ExamApp.Mixer.resolveOriginalExamData(profile, state.questionBank, 'backup')
      : { mcq: [], tf: [], short: [], essay: [] };
    const hasBackup = (backupOrig.mcq.length + backupOrig.tf.length + backupOrig.short.length + backupOrig.essay.length) > 0;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const fmt = ExamApp.Store.formatVnNum;
    const matrixOrient = state.settings.matrixOrientation === 'portrait' ? 'portrait' : 'landscape';
    const specOrient = state.settings.specOrientation === 'portrait' ? 'portrait' : 'landscape';
    const wordFormulaMode = state.settings.wordFormulaMode || 'omml';
    const flatQuestions = resolveExamQuestionsFlat(profile, 'official');
    const aiReady = Boolean(ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey());

    const renderAnalysisHtml = (an) => {
      if (!an) return '';
      const totalS = an.scores.length;
      const pct = (n) => totalS > 0 ? Math.round((n / totalS) * 100) : 0;
      const barRow = (lbl, cnt, color) => {
        const p = pct(cnt);
        return `<div style="display:flex;align-items:center;gap:8px;margin-bottom:5px;font-size:12.5px;">
          <span style="width:118px;font-weight:600;color:#1e293b;">${lbl}</span>
          <div style="flex:1;height:16px;background:#e2e8f0;border-radius:999px;overflow:hidden;">
            <div style="width:${p}%;height:100%;background:${color};transition:width 0.25s;"></div>
          </div>
          <span style="width:76px;text-align:right;font-variant-numeric:tabular-nums;font-weight:700;">${cnt} (${p}%)</span>
        </div>`;
      };

      const scoreHtml = totalS > 0 ? `
        <div class="grid-4 u-mb-10">
          <div style="padding:8px 10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
            <div style="font-size:11px;color:#1e40af;">Số bài chấm</div>
            <strong style="font-size:17px;color:#0f294a;">${totalS} HS</strong>
          </div>
          <div style="padding:8px 10px;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;">
            <div style="font-size:11px;color:#166534;">Điểm trung bình</div>
            <strong style="font-size:17px;color:#15803d;">${fmt(an.avg)}</strong>
          </div>
          <div style="padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
            <div style="font-size:11px;color:#475569;">Cao nhất / Thấp nhất</div>
            <strong style="font-size:16px;color:#0f172a;">${fmt(an.max)} / ${fmt(an.min)}</strong>
          </div>
          <div style="padding:8px 10px;background:${pct(an.below) >= 25 ? '#fef2f2;border:1px solid #fca5a5;' : '#fffbeb;border:1px solid #fcd34d;'}border-radius:8px;">
            <div style="font-size:11px;color:#991b1b;">Tỉ lệ Dưới TB (&lt; 5,0)</div>
            <strong style="font-size:17px;color:#b91c1c;">${an.below} HS (${pct(an.below)}%)</strong>
          </div>
        </div>
        <div style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:12px;">
          ${barRow('Giỏi (≥ 8,0)', an.gioi, '#15803d')}
          ${barRow('Khá (6,5 – 7,9)', an.kha, '#2563eb')}
          ${barRow('Đạt (5,0 – 6,4)', an.dat, '#d97706')}
          ${barRow('Chưa đạt (< 5,0)', an.below, '#dc2626')}
        </div>
      ` : '';

      const weakHtml = an.weakUnits.length > 0 ? `
        <div style="padding:12px;background:#fff7ed;border:1px solid #fdba74;border-radius:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <strong style="color:#9a3412;">🎯 Các đơn vị kiến thức học sinh sai nhiều nhất (cần phụ đạo):</strong>
            <div class="btn-group">
              <button type="button" class="btn btn-primary btn-xs" id="btnGenRemedialHtml">🌐 Tải Phiếu phụ đạo Online (.html tự chấm)</button>
              <button type="button" class="btn btn-soft btn-xs" id="btnGenRemedialDocx">📄 Tải Phiếu phụ đạo Word (.docx)</button>
            </div>
          </div>
          <ul style="margin:0 0 0 18px;padding:0;font-size:12.5px;line-height:1.6;color:#7c2d12;">
            ${an.weakUnits.map(wu => `<li><strong>${esc(wu.unitName)}</strong> — tỉ lệ sai trung bình <strong>${wu.avgErrPct}%</strong> (${wu.qLabels.join(', ')})</li>`).join('')}
          </ul>
        </div>
      ` : '<div style="font-size:12.5px;color:#475569;padding:8px 10px;background:#f8fafc;border-radius:8px;">Nhập số học sinh sai ở bảng câu hỏi phía trên để hệ thống phát hiện bài học bị hổng và tự động sinh Phiếu bài tập phụ đạo.</div>';

      return `${scoreHtml}${weakHtml}`;
    };

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>1. Xuất trọn bộ hồ sơ Word (.docx), PDF (.pdf), Excel (.xlsx) &amp; Phiếu tô 2025</h3>
            <p class="card-subtitle">Tạo file Word OOXML hoàn chỉnh offline 100% (font Times New Roman; A4 Ngang/Dọc cho Ma trận &amp; Đặc tả, A4 dọc cho Đề, Đáp án &amp; Phiếu tô trắc nghiệm 2025).</p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-outline btn-sm" id="btnBackToExamTop">← Trở về Bước 4: Đề gốc</button>
            <button type="button" class="btn btn-soft btn-sm" id="btnGoTab4Review">📋 Mở Phản biện đề</button>
          </div>
        </div>

        ${(profile._variantsStale || profile._backupVariantsStale) ? `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;margin-bottom:12px;border-radius:10px;background:#fffbeb;border:1px solid #f59e0b;color:#92400e;font-size:12.5px;">
          <div>
            <strong>⚠️ Mã đề trộn cần cập nhật:</strong> ${esc(profile._variantsStaleReason || profile._backupVariantsStaleReason || 'Câu hỏi trong đề vừa thay đổi so với lần trộn gần nhất.')}
          </div>
          <button type="button" class="btn btn-warning btn-xs" id="btnRemixStaleVariants">🔄 Trộn lại mã đề ngay</button>
        </div>` : ''}

        <div class="grid-3">
          <div class="q-card">
            <strong>Phụ lục I – Ma trận (A4 Ngang / Dọc)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 8px;">Bảng 19 cột gộp ô chuẩn Công văn 7991 &amp; CV 471 Tây Ninh.</p>
            <select class="form-control" id="selMatrixOrient" style="font-size:12px;margin-bottom:8px;">
              <option value="landscape" ${matrixOrient === 'landscape' ? 'selected' : ''}>Khổ A4 Ngang (mặc định)</option>
              <option value="portrait" ${matrixOrient === 'portrait' ? 'selected' : ''}>Khổ A4 Dọc</option>
            </select>
            <button class="btn btn-primary btn-sm" id="exMatrix">Tải Word Ma trận (.docx)</button>
          </div>
          <div class="q-card">
            <strong>Phụ lục II – Bảng đặc tả (A4 Ngang / Dọc)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 8px;">Bảng 16 cột kèm YCCĐ 3 mức và mã năng lực đặc thù.</p>
            <select class="form-control" id="selSpecOrient" style="font-size:12px;margin-bottom:8px;">
              <option value="landscape" ${specOrient === 'landscape' ? 'selected' : ''}>Khổ A4 Ngang (mặc định)</option>
              <option value="portrait" ${specOrient === 'portrait' ? 'selected' : ''}>Khổ A4 Dọc</option>
            </select>
            <button class="btn btn-primary btn-sm" id="exSpec">Tải Word Đặc tả (.docx)</button>
          </div>
          <div class="q-card">
            <strong>Trọn bộ Hồ sơ Word + PDF (.zip)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 8px;">Xuất đầy đủ <strong>2 định dạng Word (.docx) và PDF (.pdf)</strong> cho Ma trận, Đặc tả, Đề gốc${hasBackup ? ' (Chính thức &amp; Dự phòng)' : ''}, Đáp án, các Đề trộn, Biên bản và Excel chấm thi.</p>
            <select class="form-control" id="exportWordFormulaMode" style="font-size:12px;margin-bottom:8px;" title="Định dạng công thức toán học trong các tệp Word (.docx)">
              <option value="omml" ${wordFormulaMode === 'omml' ? 'selected' : ''}>Công thức Word: OMML (tương thích MathType)</option>
              <option value="mathtype_tex" ${wordFormulaMode === 'mathtype_tex' ? 'selected' : ''}>Công thức Word: MathType Toggle TeX ($...$)</option>
            </select>
            <button class="btn btn-success btn-sm" id="exAllInOne">Tải Trọn bộ Word + PDF (.zip)</button>
          </div>
          <div class="q-card">
            <strong>Biên bản Phản biện Tổ chuyên môn</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 10px;">Tự động điền sẵn kết quả kiểm định bộ ba theo mẫu tập huấn.</p>
            <button class="btn btn-warning btn-sm" id="exMinutes">Tải Biên bản (.docx)</button>
          </div>
          <div class="q-card">
            <strong>Bảng đáp án Excel (.xlsx) Chấm thi</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 6px;">Chọn bộ đề &amp; phần mềm chấm phiếu:</p>
            <select class="form-control" id="exportExcelExamSet" style="font-size:12px;margin-bottom:6px;">
              <option value="official">📘 Đề CHÍNH THỨC (${variants.length > 0 ? variants.length + ' mã đề trộn' : 'Đề gốc'})</option>
              <option value="backup" ${hasBackup ? '' : 'disabled'}>📙 Đề DỰ PHÒNG (${hasBackup ? (backupVariants.length > 0 ? backupVariants.length + ' mã đề trộn' : 'Đề gốc Dự phòng') : 'chưa sinh ở Tab 4'})</option>
            </select>
            <select class="form-control" id="exportExcelFormat" style="font-size:12px;margin-bottom:6px;">
              ${ExamApp.Presets.EXCEL_FORMATS.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}
            </select>
            <div id="exportExcelNote" style="font-size:11px;color:#475569;margin-bottom:8px;">${esc(ExamApp.Presets.EXCEL_FORMATS[0].note)}</div>
            <div class="btn-group">
              <button class="btn btn-primary btn-sm" id="exXlsx">Tải Excel (.xlsx)</button>
            </div>
          </div>
          <div class="q-card" style="border-color:#93c5fd;background:#f8fbff;">
            <strong>📝 Phiếu trả lời trắc nghiệm chuẩn 2025</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 8px;">Khớp chính xác số câu Phần I (TN), Phần II (Đ/S a–d) &amp; Phần III (tô ô số TLN) có 4 mốc định vị chấm máy.</p>
            <select class="form-control" id="exportOmrExamSet" style="font-size:12px;margin-bottom:8px;">
              <option value="official">📘 Khớp Đề CHÍNH THỨC</option>
              <option value="backup" ${hasBackup ? '' : 'disabled'}>📙 Khớp Đề DỰ PHÒNG</option>
            </select>
            <div class="btn-group">
              <button type="button" class="btn btn-primary btn-sm" id="exOmrPrint">🖨️ Mở in / PDF A4</button>
              <button type="button" class="btn btn-outline btn-sm" id="exOmrHtml">⬇️ Tải (.html)</button>
            </div>
          </div>
        </div>
      </div>

      ${(() => {
        const statsBase = (ExamApp.Store && ExamApp.Store.computeMatrixStats)
          ? ExamApp.Store.computeMatrixStats(profile)
          : { counters: { mcq: 0, short: 0, essay: 0 }, tfQuestionCount: 0 };
        const baseCounts = {
          mcq: statsBase.counters.mcq || 0,
          tf: statsBase.tfQuestionCount || 0,
          short: statsBase.counters.short || 0,
          essay: statsBase.counters.essay || 0
        };
        if (!sgCustomCountsByProfile[profile.id]) {
          sgCustomCountsByProfile[profile.id] = Object.assign({}, baseCounts);
        }
        const curCounts = sgCustomCountsByProfile[profile.id];
        const sg = (ExamApp.PracticeExport && typeof ExamApp.PracticeExport.buildStudyGuideQuestions === 'function')
          ? ExamApp.PracticeExport.buildStudyGuideQuestions(profile, {
              mode: studyGuideMode === 'backup' && !hasBackup ? 'similar' : studyGuideMode,
              customCounts: curCounts,
              extraQuestions: studyGuideAiExtra
            })
          : { mcq: [], tf: [], short: [], essay: [], stats: { examCounts: baseCounts, needMcq: 0, needTf: 0, needShort: 0, needEssay: 0, totalNeed: 0, totalPicked: 0, missingSlots: [], overlapOfficial: 0 } };
        const st = sg.stats || {};
        const effectiveMode = st.mode || 'similar';
        const partsSummary = [
          st.needMcq > 0 ? `NLC: ${sg.mcq.length}/${st.needMcq}` : '',
          st.needTf > 0 ? `Đúng–Sai: ${sg.tf.length}/${st.needTf}` : '',
          st.needShort > 0 ? `TLN: ${sg.short.length}/${st.needShort}` : '',
          st.needEssay > 0 ? `Tự luận: ${sg.essay.length}/${st.needEssay}` : ''
        ].filter(Boolean).join(' · ');
        const missCnt = (st.missingSlots || []).length;
        const statusBg = missCnt === 0 && st.totalPicked > 0 ? '#f0fdf4;border:1px solid #86efac;color:#166534;' : '#fffbeb;border:1px solid #fcd34d;color:#92400e;';
        const overlapText = effectiveMode === 'official'
          ? 'Đang lấy đúng bộ câu của Đề Chính thức'
          : (st.overlapOfficial === 0 ? '0 câu trùng Đề Chính thức (an toàn, không lộ đề)' : `Trùng ${st.overlapOfficial} câu với Đề Chính thức`);

        const roomId = String(profile._practiceRoomId || '').trim();
        const cloudReady = Boolean(ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().approved && ExamApp.CloudBank.getStatus().signedIn);
        const shareUrl = roomId && ExamApp.CloudBank && ExamApp.CloudBank.getSharePracticeUrl
          ? ExamApp.CloudBank.getSharePracticeUrl(roomId)
          : '';
        const localLogs = Array.isArray(profile.practiceLogs) ? profile.practiceLogs : [];
        const cloudLogs = roomId && Array.isArray(cloudPracAttemptsByRoom[roomId]) ? cloudPracAttemptsByRoom[roomId] : [];
        const mergedMap = new Map();
        [...cloudLogs, ...localLogs].forEach(r => {
          if (!r || !r.name) return;
          const k = r.id ? `id:${r.id}` : `${r.className}|${String(r.name).toLowerCase()}|${r.attemptNo}|${r.score}|${r.submittedAt || ''}`;
          if (!mergedMap.has(k)) mergedMap.set(k, r);
        });
        const pracLogs = Array.from(mergedMap.values());
        const pracSum = (ExamApp.PracticeExport && typeof ExamApp.PracticeExport.summarizeStudentPracticeLogs === 'function')
          ? ExamApp.PracticeExport.summarizeStudentPracticeLogs(pracLogs, pracLogFilterClass)
          : { allClasses: [], totalStudents: 0, totalAttempts: 0, byClass: [], students: [] };
        const itemAnalysis = (ExamApp.PracticeExport && typeof ExamApp.PracticeExport.summarizeItemAnalysis === 'function')
          ? ExamApp.PracticeExport.summarizeItemAnalysis(pracLogs, state.questionBank, sg)
          : { attemptsWithItemData: 0, totalTrackedQuestions: 0, topWrong: [] };
        const roomCfg = profile.practiceRoomSettings || { deadlineAt: '', maxAttempts: 0, classList: '' };
        const roomCfgClassText = Array.isArray(roomCfg.classList) ? roomCfg.classList.join(', ') : String(roomCfg.classList || '');
        const isRoomClosed = profile._practiceRoomActive === false;
        const hasRoomCfgActive = Boolean(roomCfg.deadlineAt || Number(roomCfg.maxAttempts) > 0 || roomCfgClassText.trim());

        return `
      <div class="card" style="border-top:3px solid #0284c7;">
        <div class="card-header">
          <div>
            <h3>2. 📚 Đề cương ôn tập &amp; Link tự luyện Online (tự động thống kê)</h3>
            <p class="card-subtitle">Nhập số lượng câu hỏi xuất Đề cương ôn tập; tạo Link tự luyện gửi Zalo để học sinh làm từng câu và web tự động thống kê.</p>
          </div>
        </div>

        <div style="padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:10px;">
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:${effectiveMode === 'similar' ? '10px' : '0'};">
            <div style="flex:1;min-width:240px;">
              <label style="display:block;font-size:11.5px;font-weight:700;color:#0f294a;margin-bottom:3px;">Nguồn câu hỏi Đề cương ôn tập</label>
              <select class="form-control" id="exportStudyGuideMode" style="font-size:12.5px;">
                <option value="similar" ${effectiveMode === 'similar' ? 'selected' : ''}>🎯 Câu tương tự từ Ngân hàng (tránh trùng Đề Chính thức)</option>
                <option value="backup" ${effectiveMode === 'backup' ? 'selected' : ''} ${hasBackup ? '' : 'disabled'}>📙 Dùng Đề DỰ PHÒNG (cùng Ma trận)</option>
                <option value="official" ${effectiveMode === 'official' ? 'selected' : ''}>📘 Dùng bộ câu Đề CHÍNH THỨC</option>
              </select>
            </div>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#0f294a;cursor:pointer;margin-top:14px;">
              <input type="checkbox" id="chkStudyGuideSummary" ${studyGuideIncludeSummary ? 'checked' : ''}>
              Kèm Trọng tâm kiến thức (YCCĐ)
            </label>
          </div>

          ${effectiveMode === 'similar' ? `
          <div style="padding-top:8px;border-top:1px dashed #cbd5e1;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
              <span style="font-size:12px;font-weight:700;color:#0f294a;">🔢 Số lượng câu hỏi xuất Đề cương:</span>
              <div class="btn-group">
                <button type="button" class="btn btn-xs btn-outline sg-preset-mult" data-mult="1">= 1 Đề (${baseCounts.mcq + baseCounts.tf + baseCounts.short + baseCounts.essay} câu)</button>
                <button type="button" class="btn btn-xs btn-outline sg-preset-mult" data-mult="2">× 2 Đề</button>
                <button type="button" class="btn btn-xs btn-outline sg-preset-mult" data-mult="3">× 3 Đề</button>
              </div>
            </div>
            <div class="grid-4" style="gap:8px;">
              <div class="form-group u-m-0">
                <label for="sgCountMcq" class="u-text-xs">Phần I – NLC (Đề: ${baseCounts.mcq})</label>
                <input type="number" class="form-control sg-count-inp" id="sgCountMcq" min="0" max="150" value="${curCounts.mcq}" style="font-size:13px;font-weight:700;">
              </div>
              <div class="form-group u-m-0">
                <label for="sgCountTf" class="u-text-xs">Phần II – Đúng/Sai (Đề: ${baseCounts.tf})</label>
                <input type="number" class="form-control sg-count-inp" id="sgCountTf" min="0" max="50" value="${curCounts.tf}" style="font-size:13px;font-weight:700;">
              </div>
              <div class="form-group u-m-0">
                <label for="sgCountShort" class="u-text-xs">Phần III – TL ngắn (Đề: ${baseCounts.short})</label>
                <input type="number" class="form-control sg-count-inp" id="sgCountShort" min="0" max="60" value="${curCounts.short}" style="font-size:13px;font-weight:700;">
              </div>
              <div class="form-group u-m-0">
                <label for="sgCountEssay" class="u-text-xs">Phần IV – Tự luận (Đề: ${baseCounts.essay})</label>
                <input type="number" class="form-control sg-count-inp" id="sgCountEssay" min="0" max="30" value="${curCounts.essay}" style="font-size:13px;font-weight:700;">
              </div>
            </div>
          </div>` : ''}

          <details style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;" ${hasRoomCfgActive ? 'open' : ''}>
            <summary style="cursor:pointer;font-size:12px;font-weight:700;color:#0f294a;">⚙️ Cài đặt quản trị phòng tự luyện (Hạn nộp · Giới hạn lượt · Danh sách lớp)</summary>
            <div class="grid-3" style="gap:8px;margin-top:8px;">
              <div class="form-group u-m-0">
                <label for="prDeadlineAt" class="u-text-xs">⏳ Hạn chót nộp bài (bỏ trống = mở tự do)</label>
                <input type="datetime-local" class="form-control pr-cfg-inp u-text-sm" id="prDeadlineAt" value="${esc(roomCfg.deadlineAt || '')}">
              </div>
              <div class="form-group u-m-0">
                <label for="prMaxAttempts" class="u-text-xs">🔁 Giới hạn số lần làm (0 = không giới hạn)</label>
                <input type="number" class="form-control pr-cfg-inp" id="prMaxAttempts" min="0" max="50" value="${Number(roomCfg.maxAttempts) || 0}" style="font-size:12.5px;font-weight:700;">
              </div>
              <div class="form-group u-m-0">
                <label for="prClassList" class="u-text-xs">🏫 Danh sách lớp chọn sẵn (ngăn bằng dấu phẩy)</label>
                <input type="text" class="form-control pr-cfg-inp u-text-sm" id="prClassList" value="${esc(roomCfgClassText)}" placeholder="VD: 12A1, 12A2, 12A3">
              </div>
            </div>
          </details>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:9px 12px;border-radius:8px;margin-bottom:12px;font-size:12.5px;${statusBg}">
          <div>
            <strong>${missCnt === 0 && st.totalPicked > 0 ? '✅' : '⚠️'} Kho câu Đề cương: ${st.totalPicked}/${st.totalNeed} câu</strong>
            ${partsSummary ? ` (${esc(partsSummary)})` : ''} · <span>${esc(overlapText)}</span>
          </div>
          ${missCnt > 0 ? `<button type="button" class="btn btn-warning btn-xs" id="btnAiFillStudyGuide">✨ AI sinh bổ sung ${Math.min(8, missCnt)} câu</button>` : ''}
        </div>

        <div class="grid-3">
          <div class="q-card" style="margin-bottom:0;border-color:#93c5fd;background:#f8fbff;">
            <strong>📄 Đề cương ôn tập Word (.docx)</strong>
            <div class="btn-group">
              <button type="button" class="btn btn-primary btn-sm" id="exStudyGuideDocxStudent">📄 Bản học sinh</button>
              <button type="button" class="btn btn-outline btn-sm" id="exStudyGuideDocxKey">📘 Kèm Lời giải</button>
            </div>
          </div>
          <div class="q-card" style="margin-bottom:0;border-color:${isRoomClosed ? '#fca5a5' : '#86efac'};background:${isRoomClosed ? '#fef2f2' : '#f0fdf4'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong>🌐 Tự luyện Online (tự động thống kê)</strong>
              ${roomId ? `<span class="badge" style="background:${isRoomClosed ? '#fee2e2;color:#b91c1c;' : '#dcfce7;color:#15803d;'}font-weight:700;">${isRoomClosed ? '🔒 Đang khóa' : '🟢 Đang mở'}</span>` : ''}
            </div>
            ${roomId && profile._practiceRoomStale ? `<div style="font-size:11.5px;color:#b45309;background:#fef3c7;border:1px solid #fcd34d;border-radius:6px;padding:4px 7px;margin:5px 0 6px;font-weight:600;">⚠️ Đề/cài đặt vừa chỉnh — bấm "Cập nhật Link" để đồng bộ cho học sinh.</div>` : ''}
            <div class="btn-group" style="margin-bottom:${shareUrl ? '8px' : '0'};">
              <button type="button" class="btn btn-success btn-sm" id="btnPublishPracticeLink">${roomId ? '🔄 Cập nhật Link' : '🔗 Tạo Link gửi HS'}</button>
              ${roomId ? `<button type="button" class="btn ${isRoomClosed ? 'btn-primary' : 'btn-warning'} btn-sm" id="btnTogglePracticeRoomActive">${isRoomClosed ? '🔓 Mở lại phòng' : '🔒 Khóa phòng'}</button>` : ''}
              <button type="button" class="btn btn-outline btn-sm" id="exStudyGuideHtml" title="Tải file chạy ngoại tuyến không cần mạng">⬇️ Offline (.html)</button>
            </div>
            ${shareUrl ? `
            <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
              <input type="text" class="form-control" id="inpPracticeShareUrl" value="${esc(shareUrl)}" readonly style="flex:1;min-width:140px;font-size:11.5px;padding:4px 7px;background:#fff;">
              <button type="button" class="btn btn-primary btn-xs" id="btnCopyPracticeLink">📋 Copy</button>
              <a class="btn btn-outline btn-xs" href="${esc(shareUrl)}" target="_blank" rel="noopener">👁️ Mở</a>
            </div>` : ''}
          </div>
          <div class="q-card" style="margin-bottom:0;">
            <strong>🖨️ In A4 / Xuất CSV</strong>
            <div class="btn-group">
              <button type="button" class="btn btn-primary btn-sm" id="exStudyGuidePrint">🖨️ In / PDF A4</button>
              <button type="button" class="btn btn-outline btn-sm" id="exGoogleCsv">📊 Tải (.csv)</button>
            </div>
          </div>
        </div>

        <!-- BẢNG THỐNG KÊ TỰ ĐỘNG HỌC SINH TỰ LUYỆN (LỚP · ĐIỂM · SỐ LẦN LÀM BÀI) -->
        <div style="margin-top:14px;padding:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <div class="u-flex-wrap">
              <strong style="color:#0f294a;font-size:13.5px;">📊 Thống kê tự luyện (Lớp · Điểm · Số lần làm bài)</strong>
              ${roomId && cloudReady ? `<span class="badge" style="background:#dcfce7;color:#15803d;font-weight:700;">🟢 Tự động cập nhật</span>` : ''}
              ${baseCounts.essay > 0 ? `<span class="badge" style="background:#e0f2fe;color:#0369a1;font-weight:600;">ℹ️ Điểm chấm tự động phần Trắc nghiệm (chưa gồm ${baseCounts.essay} câu Tự luận)</span>` : ''}
            </div>
            <div class="btn-group">
              ${pracLogs.length > 0 ? `<button type="button" class="btn btn-success btn-xs" id="btnExportPracStatsCsv">📥 Xuất Excel (.csv)</button>` : ''}
              ${pracLogs.length > 0 ? `<button type="button" class="btn btn-danger btn-xs" id="btnClearPracLogs">🗑️ Xóa bảng</button>` : ''}
            </div>
          </div>

          ${pracLogs.length === 0
            ? `<div style="font-size:12.5px;color:#475569;padding:8px 10px;background:#ffffff;border:1px dashed #cbd5e1;border-radius:8px;">${roomId ? 'Đang chờ học sinh nộp bài qua Link tự luyện — kết quả sẽ <strong>tự động hiện ngay tại đây</strong>.' : 'Bấm <strong>🔗 Tạo Link gửi HS</strong> ở trên và gửi vào nhóm Zalo lớp; khi học sinh nộp bài, web sẽ <strong>tự động thống kê</strong> tại đây.'}</div>`
            : `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <span class="badge" style="background:#dbeafe;color:#1e40af;font-weight:700;">🏫 ${pracSum.allClasses.length} lớp</span>
                <span class="badge" style="background:#dcfce7;color:#15803d;font-weight:700;">👨‍🎓 ${pracSum.totalStudents} học sinh</span>
                <span class="badge" style="background:#fef3c7;color:#92400e;font-weight:700;">🔁 ${pracSum.totalAttempts} lượt làm bài</span>
              </div>
              <select class="form-control" id="selPracLogClass" style="width:auto;font-size:12px;padding:4px 8px;">
                <option value="all" ${pracLogFilterClass === 'all' ? 'selected' : ''}>Tất cả các lớp (${pracSum.allClasses.length})</option>
                ${pracSum.allClasses.map(c => `<option value="${esc(c)}" ${pracLogFilterClass === c ? 'selected' : ''}>Lớp ${esc(c)}</option>`).join('')}
              </select>
            </div>
            <div class="table-scroll u-mb-10">
              <table class="cv-table" style="min-width:560px;font-size:12px;">
                <thead>
                  <tr>
                    <th>Lớp</th>
                    <th>Số HS</th>
                    <th>Số lần làm bài</th>
                    <th>Điểm TB (cao nhất)</th>
                    <th>Cao nhất / Thấp nhất</th>
                    <th>Đạt (≥ 50%)</th>
                  </tr>
                </thead>
                <tbody>
                  ${pracSum.byClass.map(c => `
                    <tr>
                      <td style="font-weight:700;text-align:center;">${esc(c.className)}</td>
                      <td class="u-center">${c.studentCount} HS</td>
                      <td style="text-align:center;font-weight:700;color:#1d4ed8;">${c.totalAttempts} lượt</td>
                      <td class="u-center-bold">${fmt(c.avgBest)}${c.scaleMax && c.scaleMax < 9.99 ? ` / ${fmt(c.scaleMax)}` : ''}</td>
                      <td class="u-center">${fmt(c.maxScore)} / ${fmt(c.minScore)}</td>
                      <td style="text-align:center;font-weight:700;color:${c.passedPct >= 80 ? '#15803d' : '#b45309'};">${c.passedPct}%</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="table-scroll" style="max-height:250px;overflow-y:auto;">
              <table class="cv-table" style="min-width:640px;font-size:12px;">
                <thead>
                  <tr>
                    <th style="width:36px;">STT</th>
                    <th>Họ và tên</th>
                    <th style="width:76px;">Lớp</th>
                    <th style="width:96px;">Số lần làm</th>
                    <th style="width:86px;">Gần nhất</th>
                    <th style="width:96px;">Cao nhất</th>
                    <th style="width:80px;">Điểm TB</th>
                    <th>Chi tiết các lần</th>
                  </tr>
                </thead>
                <tbody>
                  ${pracSum.students.map((st, idx) => `
                    <tr>
                      <td class="u-center">${idx + 1}</td>
                      <td style="font-weight:600;">${esc(st.name)}</td>
                      <td class="u-center-bold">${esc(st.className)}</td>
                      <td style="text-align:center;font-weight:700;color:#1d4ed8;">${st.attemptCount} lần</td>
                      <td class="u-center">${fmt(st.latestScore)}</td>
                      <td style="text-align:center;font-weight:700;color:#15803d;">${fmt(st.bestScore)}${st.maxScore && st.maxScore < 9.99 ? `/${fmt(st.maxScore)}` : ''}</td>
                      <td class="u-center">${fmt(st.avgScore)}</td>
                      <td style="font-size:11.5px;color:#475569;">${esc(st.attempts.map((a, i) => {
                        const mDur = String(a.examCode || '').match(/_(\d+m\d+s|\d+s)$/);
                        const durLbl = mDur ? ` · ⏱${mDur[1].replace('m', 'p')}` : '';
                        return `L${i + 1}: ${fmt(a.score)}${durLbl}`;
                      }).join(' | '))}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            ${itemAnalysis.topWrong.length > 0 ? `
            <div style="margin-top:12px;padding:10px 12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
                <strong style="font-size:13px;color:#9a3412;">🔥 Top ${itemAnalysis.topWrong.length} câu học sinh sai nhiều nhất (Item Analysis)</strong>
                <span style="font-size:11.5px;color:#c2410c;">Dựa trên ${itemAnalysis.attemptsWithItemData} lượt có dữ liệu từng câu · Bấm "Chiếu chữa bài" để giảng trên lớp</span>
              </div>
              <div class="table-scroll">
                <table class="cv-table" style="min-width:580px;font-size:12px;background:#fff;">
                  <thead>
                    <tr>
                      <th style="width:36px;">#</th>
                      <th>Nội dung câu hỏi &amp; Bài học</th>
                      <th style="width:145px;">Tỷ lệ sai</th>
                      <th style="width:128px;">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemAnalysis.topWrong.map((it, idx) => {
                      const qObj = it.question;
                      const snippet = qObj
                        ? String(qObj.content || '').replace(/\s+/g, ' ').slice(0, 110) + (String(qObj.content || '').length > 110 ? '…' : '')
                        : `Mã câu: ${it.qId}`;
                      const unitTxt = qObj ? resolveUnitName(qObj) : '';
                      const barColor = it.wrongPct >= 60 ? '#dc2626' : (it.wrongPct >= 35 ? '#ea580c' : '#d97706');
                      return `<tr>
                        <td style="text-align:center;font-weight:700;color:#9a3412;">${idx + 1}</td>
                        <td>
                          <div style="font-weight:600;color:#0f172a;">${esc(snippet)}</div>
                          ${unitTxt ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">📚 ${esc(unitTxt)}</div>` : ''}
                        </td>
                        <td>
                          <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:${barColor};margin-bottom:3px;">
                            <span>${it.wrongPct}% sai</span>
                            <span>${it.wrongCount}/${it.seenCount} lượt</span>
                          </div>
                          <div class="item-analysis-bar"><div class="item-analysis-fill" style="width:${it.wrongPct}%;background:${barColor};"></div></div>
                        </td>
                        <td class="u-center">
                          <button type="button" class="btn btn-primary btn-xs btn-proj-wrong-q" data-proj-qid="${esc(it.qId)}" data-proj-pct="${it.wrongPct}" data-proj-ratio="${it.wrongCount}/${it.seenCount}">👁️ Chiếu chữa bài</button>
                        </td>
                      </tr>`;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>` : ''}
          `}

          <details class="u-mt-8">
            <summary style="cursor:pointer;font-size:12px;color:#475569;font-weight:600;">📂 Nhập bổ sung thủ công (từ file Offline .html / Zalo / CSV)</summary>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;margin-top:8px;">
              <textarea class="form-control" id="taPracLogsPaste" rows="2" style="flex:1;min-width:220px;font-size:12px;" placeholder="Dán dòng kết quả KQ|12A1|Họ tên|Lan 1|8.50/10.00|..."></textarea>
              <div style="display:flex;flex-direction:column;gap:6px;">
                <button type="button" class="btn btn-primary btn-xs" id="btnImportPracLogsText">➕ Cộng dồn</button>
                <label class="btn btn-outline btn-xs" style="margin:0;cursor:pointer;text-align:center;">
                  📂 Nhập CSV
                  <input type="file" id="inpPracLogsCsv" accept=".csv,.txt" style="display:none;">
                </label>
              </div>
            </div>
          </details>
        </div>
      </div>`;
      })()}

      <div class="card" style="border-top:3px solid #15803d;">
        <div class="card-header">
          <div>
            <h3>3. 📊 Phân tích phổ điểm sau kiểm tra &amp; Tự động sinh Phiếu bài tập phụ đạo</h3>
            <p class="card-subtitle">Dán cột điểm của lớp và số học sinh sai từng câu để thống kê phổ điểm, tìm đúng đơn vị kiến thức học sinh yếu và xuất ngay phiếu ôn tập phụ đạo.</p>
          </div>
          <div class="btn-group">
            <label class="btn btn-outline btn-sm" style="margin:0;cursor:pointer;">
              📂 Nhập điểm từ CSV
              <input type="file" id="inpScoreCsv" accept=".csv,.txt" style="display:none;">
            </label>
            <button type="button" class="btn btn-primary btn-sm" id="btnAnalyzeScores">📈 Phân tích &amp; Gợi ý phụ đạo</button>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:12px;">
          <div class="form-group">
            <label for="taClassScores">Danh sách điểm bài kiểm tra (dán từ Excel hoặc cách nhau bằng dấu cách / xuống dòng)</label>
            <textarea class="form-control" id="taClassScores" rows="4" placeholder="Ví dụ: 8.5, 7.25, 6.0, 4.5, 9.0, 5.5, 3.75, 8.0...">${esc(lastScoreRaw)}</textarea>
          </div>
          <div class="form-group">
            <label>Số học sinh sai từng câu (Sĩ số lớp: <input type="number" id="inpClassSize" value="${lastClassSize}" min="1" max="200" style="width:62px;padding:2px 6px;border:1px solid #cbd5e1;border-radius:6px;font-weight:700;"> HS)</label>
            ${flatQuestions.length === 0
              ? '<div style="padding:12px;font-size:12.5px;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;">Đề gốc Chính thức chưa có câu hỏi (vào Tab 4 để bốc đề trước).</div>'
              : `<div style="max-height:132px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;padding:6px 8px;background:#f8fafc;">
                  ${flatQuestions.map(item => {
                    const val = lastWrongMap[item.key] !== undefined ? lastWrongMap[item.key] : '';
                    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px solid #e2e8f0;font-size:12px;">
                      <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(resolveUnitName(item.q))}"><strong>${esc(item.label)}</strong> · ${esc(resolveUnitName(item.q))}</span>
                      <input type="number" class="inp-q-wrong" data-qkey="${esc(item.key)}" value="${esc(val)}" min="0" max="200" placeholder="HS sai" style="width:72px;padding:2px 6px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">
                    </div>`;
                  }).join('')}
                </div>`}
          </div>
        </div>

        <div id="scoreAnalysisResult">${renderAnalysisHtml(lastAnalysis)}</div>
      </div>

      <div class="card" style="padding:12px 16px;background:#f8fafc;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:13px;">
          <div>
            <strong>⚙️ Cài đặt hệ thống &amp; Quản trị Tổ:</strong>
            Đăng nhập/Đăng xuất Gmail, cấu hình trợ lý AI, Duyệt đề Tổ chuyên môn &amp; Sao lưu JSON đều nằm gọn tại Tab đầu tiên.
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-outline btn-sm" id="btnBackToExamBottom">← Trở về Bước 4: Đề gốc &amp; Trộn mã đề</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnGoAccountFromExport">⚙️ Mở Tài khoản &amp; Cài đặt</button>
          </div>
        </div>
      </div>
    `;

    // ===== Bind Tab 5 Export events =====
    const btnBackTop = container.querySelector('#btnBackToExamTop');
    const btnBackBot = container.querySelector('#btnBackToExamBottom');
    if (btnBackTop) btnBackTop.addEventListener('click', () => ExamApp.App.switchTab('exam'));
    if (btnBackBot) btnBackBot.addEventListener('click', () => ExamApp.App.switchTab('exam'));
    container.querySelector('#btnGoTab4Review').addEventListener('click', () => ExamApp.App.switchTab('exam'));
    container.querySelector('#btnGoAccountFromExport').addEventListener('click', () => ExamApp.App.switchTab('account'));

    const selMatrixOrient = container.querySelector('#selMatrixOrient');
    const selSpecOrient = container.querySelector('#selSpecOrient');
    selMatrixOrient.addEventListener('change', () => {
      state.settings.matrixOrientation = selMatrixOrient.value;
      ExamApp.Store.save();
    });
    selSpecOrient.addEventListener('change', () => {
      state.settings.specOrientation = selSpecOrient.value;
      ExamApp.Store.save();
    });

    container.querySelector('#exMatrix').addEventListener('click', () => {
      const isLand = selMatrixOrient.value !== 'portrait';
      ExamApp.DocxExport.exportMatrixDocx(profile, { landscape: isLand });
      ExamApp.App.showToast(`Đang tải Phụ lục I – Ma trận (${isLand ? 'A4 Ngang' : 'A4 Dọc'})...`, 'success');
    });
    container.querySelector('#exSpec').addEventListener('click', () => {
      const isLand = selSpecOrient.value !== 'portrait';
      ExamApp.DocxExport.exportSpecDocx(profile, { landscape: isLand });
      ExamApp.App.showToast(`Đang tải Phụ lục II – Bảng đặc tả (${isLand ? 'A4 Ngang' : 'A4 Dọc'})...`, 'success');
    });
    container.querySelector('#exAllInOne').addEventListener('click', async () => {
      const btn = container.querySelector('#exAllInOne');
      btn.disabled = true;
      btn.textContent = 'Đang tạo Word + PDF (.zip)...';
      try {
        const res = await ExamApp.DocxExport.exportFullBundleZip(profile, (msg) => {
          btn.textContent = msg;
        });
        const pdfPart = res.pdfCount > 0 ? `, ${res.pdfCount} file PDF` : ' (chưa tạo PDF do đang offline không tải được html2canvas)';
        ExamApp.App.showToast(`Đã tải ${res.zipName} (gồm ${res.docxCount} file Word${pdfPart} và ${res.excelCount} file Excel)!`, 'success');
        if (res.generatedNew) {
          render(container);
          return;
        }
      } catch (err) {
        ExamApp.App.showToast(`Lỗi xuất trọn bộ hồ sơ: ${err.message}`, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Tải Trọn bộ Word + PDF (.zip)';
      }
    });
    const expFormulaSel = container.querySelector('#exportWordFormulaMode');
    if (expFormulaSel) {
      expFormulaSel.addEventListener('change', () => {
        state.settings.wordFormulaMode = expFormulaSel.value;
        ExamApp.Store.save();
      });
    }
    container.querySelector('#exMinutes').addEventListener('click', () => {
      ExamApp.DocxExport.exportReviewMinutesDocx(profile);
      ExamApp.App.showToast('Đang tải Biên bản phản biện (.docx)...', 'success');
    });

    const exFmtSel = container.querySelector('#exportExcelFormat');
    const exFmtNote = container.querySelector('#exportExcelNote');
    exFmtSel.addEventListener('change', () => {
      const f = ExamApp.Presets.EXCEL_FORMATS.find(x => x.id === exFmtSel.value);
      if (f && exFmtNote) exFmtNote.textContent = f.note;
    });
    const exSetSel = container.querySelector('#exportExcelExamSet');
    container.querySelector('#exXlsx').addEventListener('click', () => {
      const targetSet = exSetSel ? exSetSel.value : 'official';
      const fname = ExamApp.XlsxExport.exportAnswerExcel(profile, exFmtSel.value, targetSet);
      ExamApp.App.showToast(`Đang tải file Excel: ${fname}`, 'success');
    });

    // ===== Bind 2025 OMR Sheet events =====
    const omrSetSel = container.querySelector('#exportOmrExamSet');
    container.querySelector('#exOmrPrint').addEventListener('click', () => {
      const targetSet = omrSetSel ? omrSetSel.value : 'official';
      if (ExamApp.OmrExport) {
        const opened = ExamApp.OmrExport.openPrintOmrSheet(profile, targetSet);
        ExamApp.App.showToast(opened ? 'Đã mở Phiếu tô trắc nghiệm chuẩn 2025 (bấm In / Lưu PDF A4)!' : 'Đã tải file Phiếu tô 2025 (.html)!', 'success');
      }
    });
    container.querySelector('#exOmrHtml').addEventListener('click', () => {
      const targetSet = omrSetSel ? omrSetSel.value : 'official';
      if (ExamApp.OmrExport) {
        const fname = ExamApp.OmrExport.downloadOmrSheetHtml(profile, targetSet);
        ExamApp.App.showToast(`Đã tải Phiếu tô trắc nghiệm 2025: ${fname}`, 'success');
      }
    });

    // ===== Bind Study Guide (Đề cương ôn tập) & Student Practice Stats events =====
    const getCurrentStudyGuide = () => (ExamApp.PracticeExport && typeof ExamApp.PracticeExport.buildStudyGuideQuestions === 'function')
      ? ExamApp.PracticeExport.buildStudyGuideQuestions(profile, {
          mode: studyGuideMode === 'backup' && !hasBackup ? 'similar' : studyGuideMode,
          customCounts: sgCustomCountsByProfile[profile.id] || null,
          extraQuestions: studyGuideAiExtra
        })
      : { mcq: [], tf: [], short: [], essay: [], stats: { totalPicked: 0, missingSlots: [] } };

    const sgModeSel = container.querySelector('#exportStudyGuideMode');
    if (sgModeSel) {
      sgModeSel.addEventListener('change', () => {
        studyGuideMode = sgModeSel.value || 'similar';
        render(container);
      });
    }
    const sgSumChk = container.querySelector('#chkStudyGuideSummary');
    if (sgSumChk) {
      sgSumChk.addEventListener('change', () => {
        studyGuideIncludeSummary = Boolean(sgSumChk.checked);
      });
    }

    const syncCustomCountsFromInputs = () => {
      const mEl = container.querySelector('#sgCountMcq');
      const tEl = container.querySelector('#sgCountTf');
      const sEl = container.querySelector('#sgCountShort');
      const eEl = container.querySelector('#sgCountEssay');
      if (!mEl && !tEl && !sEl && !eEl) return;
      sgCustomCountsByProfile[profile.id] = {
        mcq: Math.max(0, Math.min(150, Math.floor(Number(mEl ? mEl.value : 0) || 0))),
        tf: Math.max(0, Math.min(50, Math.floor(Number(tEl ? tEl.value : 0) || 0))),
        short: Math.max(0, Math.min(60, Math.floor(Number(sEl ? sEl.value : 0) || 0))),
        essay: Math.max(0, Math.min(30, Math.floor(Number(eEl ? eEl.value : 0) || 0)))
      };
    };

    container.querySelectorAll('.sg-count-inp').forEach(inp => {
      inp.addEventListener('change', () => {
        syncCustomCountsFromInputs();
        render(container);
      });
    });

    container.querySelectorAll('.sg-preset-mult').forEach(btn => {
      btn.addEventListener('click', () => {
        const mult = Math.max(1, Number(btn.getAttribute('data-mult')) || 1);
        const sb = (ExamApp.Store && ExamApp.Store.computeMatrixStats)
          ? ExamApp.Store.computeMatrixStats(profile)
          : { counters: { mcq: 0, short: 0, essay: 0 }, tfQuestionCount: 0 };
        sgCustomCountsByProfile[profile.id] = {
          mcq: (sb.counters.mcq || 0) * mult,
          tf: (sb.tfQuestionCount || 0) * mult,
          short: (sb.counters.short || 0) * mult,
          essay: (sb.counters.essay || 0) * mult
        };
        render(container);
      });
    });

    const btnAiFillSg = container.querySelector('#btnAiFillStudyGuide');
    if (btnAiFillSg) {
      btnAiFillSg.addEventListener('click', () => {
        syncCustomCountsFromInputs();
        const sg = getCurrentStudyGuide();
        const gaps = (sg.stats && sg.stats.missingSlots) || [];
        if (gaps.length === 0) {
          ExamApp.App.showToast('Đề cương ôn tập đã đủ 100% số lượng câu hỏi yêu cầu!', 'success');
          return;
        }
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          btnAiFillSg.disabled = true;
          btnAiFillSg.textContent = `🤖 AI đang sinh ${Math.min(8, gaps.length)} câu ôn tập...`;
          try {
            const generated = await ExamApp.GeminiAI.generateQuestionsForGaps(profile, gaps.slice(0, 8));
            let added = 0;
            (generated || []).forEach((gq, gIdx) => {
              const gap = gaps[gIdx] || {};
              const savedQ = ExamApp.Store.upsertQuestion(Object.assign({
                subject: profile.meta.subject,
                grade: Number(profile.meta.grade),
                chapterId: gap.chapterId || gq.chapterId || '',
                unitId: gap.unitId || gq.unitId || '',
                type: gq.type || gap.type || 'mcq',
                level: gq.level || gap.level || 'hieu',
                competency: gq.competency || gap.competency || ExamApp.Presets.getDefaultCompCode(profile.meta.subject),
                sourceFile: 'AI_DeCuongOnTap'
              }, gq));
              studyGuideAiExtra.push(savedQ);
              added++;
            });
            ExamApp.App.showToast(`✅ AI đã sinh bổ sung ${added} câu hỏi ôn tập tương tự khớp Ma trận (không trùng Đề Chính thức)!`, 'success');
            render(container);
          } catch (err) {
            ExamApp.App.showToast(`Lỗi AI sinh câu ôn tập: ${err.message}`, 'error');
            btnAiFillSg.disabled = false;
            btnAiFillSg.textContent = `✨ AI sinh bổ sung ${Math.min(8, gaps.length)} câu ôn tập tương tự`;
          }
        });
      });
    }

    const exportSgDocx = async (withKey, btnEl) => {
      syncCustomCountsFromInputs();
      const sg = getCurrentStudyGuide();
      const total = sg.mcq.length + sg.tf.length + sg.short.length + sg.essay.length;
      if (total === 0) {
        ExamApp.App.showToast('Chưa có câu hỏi nào để xuất Đề cương ôn tập. Thầy/cô chọn nguồn câu hỏi hoặc bấm "AI sinh bổ sung".', 'warn');
        return;
      }
      const oldTxt = btnEl ? btnEl.textContent : '';
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Đang tạo Word...'; }
      try {
        const fname = await ExamApp.DocxExport.exportStudyGuideDocx(profile, sg, {
          withKey,
          includeSummary: studyGuideIncludeSummary
        });
        ExamApp.App.showToast(`✅ Đã xuất Đề cương ôn tập Word (${total} câu${withKey ? ', kèm Đáp án & Lời giải' : ', bản phát học sinh'}): ${fname}`, 'success');
      } catch (err) {
        ExamApp.App.showToast(`Lỗi xuất Đề cương Word: ${err.message}`, 'error');
      } finally {
        if (btnEl) { btnEl.disabled = false; btnEl.textContent = oldTxt; }
      }
    };

    const btnSgStudent = container.querySelector('#exStudyGuideDocxStudent');
    if (btnSgStudent) btnSgStudent.addEventListener('click', () => exportSgDocx(false, btnSgStudent));
    const btnSgKey = container.querySelector('#exStudyGuideDocxKey');
    if (btnSgKey) btnSgKey.addEventListener('click', () => exportSgDocx(true, btnSgKey));

    const btnRemixStale = container.querySelector('#btnRemixStaleVariants');
    if (btnRemixStale) {
      btnRemixStale.addEventListener('click', () => {
        if (profile._variantsStale && Array.isArray(profile.mixedVariants) && profile.mixedVariants.length > 0) {
          const codes = profile.mixedVariants.map(v => v.code).filter(Boolean);
          ExamApp.Mixer.generateVariants(profile, state.questionBank, { examSet: 'official', codes: codes.length ? codes : undefined });
        }
        if (profile._backupVariantsStale && Array.isArray(profile.backupMixedVariants) && profile.backupMixedVariants.length > 0) {
          const bCodes = profile.backupMixedVariants.map(v => v.code).filter(Boolean);
          ExamApp.Mixer.generateVariants(profile, state.questionBank, { examSet: 'backup', codes: bCodes.length ? bCodes : undefined });
        }
        ExamApp.App.showToast('✅ Đã trộn lại mã đề khớp 100% với đề gốc & ngân hàng mới nhất!', 'success');
        render(container);
      });
    }

    // Tự động đăng ký lắng nghe kết quả tự luyện trực tuyến (Firestore) của hồ sơ hiện tại
    lastRenderContainer = container;
    const activeRoomId = String(profile._practiceRoomId || '').trim();
    if (activeRoomId && ExamApp.CloudBank && typeof ExamApp.CloudBank.subscribePracticeRoomAttempts === 'function') {
      const cbSt = ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus() : {};
      if (cbSt.signedIn && cbSt.approved && activePracRoomSubId !== activeRoomId) {
        if (typeof unsubPracRoomAttempts === 'function') {
          try { unsubPracRoomAttempts(); } catch (e) {}
        }
        activePracRoomSubId = activeRoomId;
        unsubPracRoomAttempts = ExamApp.CloudBank.subscribePracticeRoomAttempts(activeRoomId, (cloudList) => {
          cloudPracAttemptsByRoom[activeRoomId] = Array.isArray(cloudList) ? cloudList : [];
          const curTab = (ExamApp.Store && ExamApp.Store.getState && ExamApp.Store.getState().activeTab) || '';
          const activeBtn = document.querySelector('.nav-btn.active');
          const isExportVisible = curTab === 'export' || (!curTab && activeBtn && activeBtn.getAttribute('data-tab') === 'export');
          if (isExportVisible && lastRenderContainer && document.body.contains(lastRenderContainer)) {
            render(lastRenderContainer);
          }
        });
      }
    }

    const getMergedPracticeLogs = () => {
      const rid = String(profile._practiceRoomId || '').trim();
      const localArr = Array.isArray(profile.practiceLogs) ? profile.practiceLogs : [];
      const cloudArr = rid && Array.isArray(cloudPracAttemptsByRoom[rid]) ? cloudPracAttemptsByRoom[rid] : [];
      const mp = new Map();
      [...cloudArr, ...localArr].forEach(r => {
        if (!r || !r.name) return;
        const k = r.id ? `id:${r.id}` : `${r.className}|${String(r.name).toLowerCase()}|${r.attemptNo}|${r.score}|${r.submittedAt || ''}`;
        if (!mp.has(k)) mp.set(k, r);
      });
      return Array.from(mp.values());
    };

    const syncRoomSettingsFromInputs = () => {
      const dlEl = container.querySelector('#prDeadlineAt');
      const maxEl = container.querySelector('#prMaxAttempts');
      const clsEl = container.querySelector('#prClassList');
      if (!dlEl && !maxEl && !clsEl) return profile.practiceRoomSettings || {};
      const next = {
        deadlineAt: dlEl ? String(dlEl.value || '').trim() : '',
        maxAttempts: Math.max(0, Math.min(50, Math.floor(Number(maxEl ? maxEl.value : 0) || 0))),
        classList: clsEl
          ? String(clsEl.value || '').split(/[,;\n]+/).map(s => s.trim().toUpperCase().replace(/\s+/g, '')).filter(Boolean)
          : []
      };
      profile.practiceRoomSettings = next;
      if (profile._practiceRoomId) profile._practiceRoomStale = true;
      ExamApp.Store.save();
      return next;
    };

    container.querySelectorAll('.pr-cfg-inp').forEach(inp => {
      inp.addEventListener('change', () => {
        syncRoomSettingsFromInputs();
      });
    });

    const btnPublishLink = container.querySelector('#btnPublishPracticeLink');
    if (btnPublishLink) {
      btnPublishLink.addEventListener('click', async () => {
        syncCustomCountsFromInputs();
        const roomSettings = syncRoomSettingsFromInputs();
        const sg = getCurrentStudyGuide();
        const total = sg.mcq.length + sg.tf.length + sg.short.length + sg.essay.length;
        if (total === 0) {
          ExamApp.App.showToast('Chưa có câu hỏi nào để tạo Link tự luyện Online.', 'warn');
          return;
        }
        if (!ExamApp.CloudBank || !ExamApp.CloudBank.publishPracticeRoom) {
          ExamApp.App.showToast('Tính năng Link trực tuyến cần chạy trên trang web (HTTPS).', 'warn');
          return;
        }
        const cbSt = ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus() : {};
        if (!cbSt.signedIn || !cbSt.approved) {
          ExamApp.App.showToast('Vui lòng đăng nhập Gmail giáo viên (Tab Tài khoản) trước khi tạo Link trực tuyến.', 'warn');
          return;
        }
        const oldTxt = btnPublishLink.textContent;
        btnPublishLink.disabled = true;
        btnPublishLink.textContent = 'Đang tạo Link...';
        try {
          const subjName = ExamApp.Presets.getSubjectFullName(profile.meta.subject);
          const title = `Luyện tập – ${subjName} Lớp ${profile.meta.grade}`;
          const payload = ExamApp.PracticeExport.buildPracticeRoomPayload(profile, 'official', sg, title, {
            includeSummary: studyGuideIncludeSummary,
            examCounts: sg.stats && sg.stats.examCounts,
            roomSettings
          });
          const res = await ExamApp.CloudBank.publishPracticeRoom(profile, payload);
          profile._practiceRoomStale = false;
          profile._practiceRoomActive = true;
          ExamApp.Store.save();
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(res.shareUrl).catch(() => {});
          }
          activePracRoomSubId = ''; // kích hoạt subscribe ngay khi re-render
          ExamApp.App.showToast(`✅ Đã ${res.updated ? 'cập nhật' : 'tạo'} Link tự luyện & copy sẵn — gửi vào Zalo lớp để học sinh làm bài, web tự thống kê!`, 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast(`Lỗi tạo Link tự luyện: ${err.message}`, 'error');
          btnPublishLink.disabled = false;
          btnPublishLink.textContent = oldTxt;
        }
      });
    }

    const btnToggleRoomActive = container.querySelector('#btnTogglePracticeRoomActive');
    if (btnToggleRoomActive) {
      btnToggleRoomActive.addEventListener('click', async () => {
        const rid = String(profile._practiceRoomId || '').trim();
        if (!rid || !ExamApp.CloudBank || typeof ExamApp.CloudBank.setPracticeRoomActive !== 'function') return;
        const targetActive = profile._practiceRoomActive === false;
        const ok = await ExamApp.App.confirmDialog(
          targetActive
            ? 'Mở lại phòng tự luyện này để học sinh tiếp tục vào làm bài?'
            : 'Khóa tạm phòng tự luyện này? Học sinh sẽ không thể mở đề hoặc nộp lượt mới cho đến khi thầy/cô mở lại.',
          { title: targetActive ? 'Mở lại phòng tự luyện' : 'Khóa phòng tự luyện', okText: targetActive ? 'Mở lại phòng' : 'Khóa phòng' }
        );
        if (!ok) return;
        btnToggleRoomActive.disabled = true;
        try {
          await ExamApp.CloudBank.setPracticeRoomActive(rid, targetActive);
          profile._practiceRoomActive = targetActive;
          ExamApp.Store.save();
          ExamApp.App.showToast(targetActive ? '🔓 Đã mở lại phòng tự luyện!' : '🔒 Đã khóa phòng tự luyện (học sinh không thể nộp thêm).', 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast(`Lỗi đổi trạng thái phòng: ${err.message}`, 'error');
          btnToggleRoomActive.disabled = false;
        }
      });
    }

    // Chiếu chữa bài câu học sinh sai nhiều nhất (Item Analysis Modal)
    container.querySelectorAll('.btn-proj-wrong-q').forEach(btn => {
      btn.addEventListener('click', () => {
        const qid = btn.getAttribute('data-proj-qid') || '';
        const pct = btn.getAttribute('data-proj-pct') || '0';
        const ratio = btn.getAttribute('data-proj-ratio') || '';
        const sgNow = getCurrentStudyGuide();
        let q = (state.questionBank || []).find(x => x && String(x.id) === qid);
        if (!q) {
          const allSg = [...(sgNow.mcq || []), ...(sgNow.tf || []), ...(sgNow.short || []), ...(sgNow.essay || [])];
          q = allSg.find(x => x && String(x.id) === qid);
        }
        if (!q) {
          ExamApp.App.showToast('Không tìm thấy chi tiết câu hỏi này trong ngân hàng hiện tại.', 'warn');
          return;
        }
        const renderMathHtml = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.renderRichContent === 'function')
          ? ExamApp.MathRenderer.renderRichContent
          : (s) => esc(s).replace(/\n/g, '<br>');
        const letters = ['A', 'B', 'C', 'D'];
        let optsHtml = '';
        if (q.type === 'mcq' && Array.isArray(q.options)) {
          const ans = String(q.answer || '').trim().toUpperCase();
          optsHtml = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin:12px 0;">
            ${letters.map((L, i) => {
              const isOk = L === ans;
              return `<div style="padding:10px 12px;border-radius:10px;border:1.5px solid ${isOk ? '#16a34a' : '#cbd5e1'};background:${isOk ? '#dcfce7' : '#f8fafc'};font-size:15px;">
                <strong style="color:${isOk ? '#15803d' : '#1e293b'};">${L}.</strong> ${renderMathHtml(q.options[i] || '')}
                ${isOk ? ' <span class="badge" style="background:#16a34a;color:#fff;margin-left:6px;">✓ Đáp án đúng</span>' : ''}
              </div>`;
            }).join('')}
          </div>`;
        } else if (q.type === 'tf' && Array.isArray(q.tfItems)) {
          const subL = ['a', 'b', 'c', 'd'];
          optsHtml = `<div style="margin:12px 0;display:flex;flex-direction:column;gap:6px;">
            ${q.tfItems.map((it, i) => `<div style="padding:9px 11px;border-radius:9px;border:1px solid #cbd5e1;background:#f8fafc;font-size:14.5px;display:flex;justify-content:space-between;gap:10px;">
              <div><strong>${subL[i]})</strong> ${renderMathHtml(it.text || '')}</div>
              <span class="badge" style="background:${it.correct ? '#dcfce7;color:#15803d;' : '#fee2e2;color:#b91c1c;'}font-weight:700;flex-shrink:0;">${it.correct ? 'Đúng' : 'Sai'}</span>
            </div>`).join('')}
          </div>`;
        } else if (q.type === 'short') {
          optsHtml = `<div style="margin:12px 0;padding:10px 12px;background:#dcfce7;border:1px solid #86efac;border-radius:9px;font-size:15px;">
            <strong>Đáp án chuẩn:</strong> <strong style="color:#15803d;">${renderMathHtml(q.answer || '')}</strong>
          </div>`;
        }
        const modalBody = `
          <div style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="badge" style="background:#fee2e2;color:#b91c1c;font-weight:700;font-size:12.5px;">🔥 ${esc(pct)}% học sinh làm sai (${esc(ratio)} lượt)</span>
            <span class="badge" style="background:#dbeafe;color:#1e40af;font-weight:600;">📚 ${esc(resolveUnitName(q))}</span>
          </div>
          ${q.passageText ? `<div style="padding:10px 12px;background:#f8fafc;border-left:4px solid #0284c7;border-radius:8px;margin-bottom:10px;max-height:180px;overflow-y:auto;font-size:14px;"><strong>📖 ${esc(q.passageTitle || 'Ngữ liệu')}</strong><div class="u-mt-4">${renderMathHtml(q.passageText)}</div></div>` : ''}
          <div style="font-size:16px;line-height:1.65;color:#0f172a;padding:12px;background:#fff;border:1px solid #cbd5e1;border-radius:10px;">
            ${renderMathHtml(q.content || '')}
          </div>
          ${optsHtml}
          <div style="margin-top:12px;padding:12px 14px;background:#f0fdf4;border:1px solid #86efac;border-left:4px solid #16a34a;border-radius:10px;font-size:14.5px;line-height:1.6;">
            <strong style="display:block;color:#14532d;margin-bottom:4px;">💡 Lời giải chi tiết (Chiếu chữa bài trên lớp):</strong>
            <div>${q.solution ? renderMathHtml(q.solution) : '<em style="color:#64748b;">Chưa có lời giải chi tiết — giáo viên hướng dẫn theo đáp án chuẩn ở trên.</em>'}</div>
          </div>
        `;
        ExamApp.App.openModal(
          '📺 Chiếu chữa bài câu học sinh sai nhiều',
          modalBody,
          `<button type="button" class="btn btn-primary btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>`
        );
      });
    });

    const btnCopyLink = container.querySelector('#btnCopyPracticeLink');
    if (btnCopyLink) {
      btnCopyLink.addEventListener('click', () => {
        const inp = container.querySelector('#inpPracticeShareUrl');
        const url = inp ? inp.value : '';
        if (!url) return;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(url).then(() => {
            ExamApp.App.showToast('✅ Đã copy Link tự luyện — dán vào nhóm Zalo cho học sinh!', 'success');
          }).catch(() => {
            if (inp) { inp.select(); document.execCommand('copy'); }
            ExamApp.App.showToast('✅ Đã copy Link tự luyện!', 'success');
          });
        } else {
          if (inp) { inp.select(); document.execCommand('copy'); }
          ExamApp.App.showToast('✅ Đã copy Link tự luyện!', 'success');
        }
      });
    }

    const btnSgHtml = container.querySelector('#exStudyGuideHtml');
    if (btnSgHtml) {
      btnSgHtml.addEventListener('click', () => {
        syncCustomCountsFromInputs();
        const sg = getCurrentStudyGuide();
        const total = sg.mcq.length + sg.tf.length + sg.short.length + sg.essay.length;
        if (total === 0) {
          ExamApp.App.showToast('Chưa có câu hỏi nào để xuất Đề tự luyện.', 'warn');
          return;
        }
        const subjName = ExamApp.Presets.getSubjectFullName(profile.meta.subject);
        const title = `Luyện tập – ${subjName} Lớp ${profile.meta.grade}`;
        const fname = ExamApp.PracticeExport.exportOnlinePracticeHtml(profile, 'official', sg, title, {
          includeSummary: studyGuideIncludeSummary,
          examCounts: sg.stats && sg.stats.examCounts
        });
        ExamApp.App.showToast(`✅ Đã tải file Tự luyện Offline (${fname})!`, 'success');
      });
    }

    const btnSgPrint = container.querySelector('#exStudyGuidePrint');
    if (btnSgPrint) {
      btnSgPrint.addEventListener('click', () => {
        syncCustomCountsFromInputs();
        const sg = getCurrentStudyGuide();
        const total = sg.mcq.length + sg.tf.length + sg.short.length + sg.essay.length;
        if (total === 0) {
          ExamApp.App.showToast('Chưa có câu hỏi nào để xem trước Đề cương ôn tập.', 'warn');
          return;
        }
        const opened = ExamApp.PracticeExport.openPrintStudyGuide(profile, sg, {
          includeSummary: studyGuideIncludeSummary,
          withKey: false
        });
        ExamApp.App.showToast(opened ? `Đã mở bản Xem trước & In A4 Đề cương ôn tập (${total} câu)!` : 'Đã tải file Đề cương ôn tập A4 (.html)!', 'success');
      });
    }

    const btnGoogleCsv = container.querySelector('#exGoogleCsv');
    if (btnGoogleCsv) {
      btnGoogleCsv.addEventListener('click', () => {
        syncCustomCountsFromInputs();
        const sg = getCurrentStudyGuide();
        if (ExamApp.PracticeExport) {
          const fname = ExamApp.PracticeExport.exportGoogleFormsCsv(profile, 'official', sg);
          ExamApp.App.showToast(`Đã xuất CSV Đề cương ôn tập (Google Forms / Quizizz): ${fname}`, 'success');
        }
      });
    }

    // Nhập / Cộng dồn kết quả tự luyện của học sinh (Lớp · Điểm · Số lần làm bài)
    const appendParsedPracticeLogs = (rawTxt) => {
      const parsed = (ExamApp.PracticeExport && ExamApp.PracticeExport.parseStudentPracticeLogs)
        ? ExamApp.PracticeExport.parseStudentPracticeLogs(rawTxt)
        : [];
      if (parsed.length === 0) {
        ExamApp.App.showToast('Không tìm thấy dòng kết quả hợp lệ (dạng KQ|Lớp|Họ tên|Lan 1|8.50/10.00|... hoặc file CSV thống kê).', 'warn');
        return;
      }
      if (!Array.isArray(profile.practiceLogs)) profile.practiceLogs = [];
      const existingSig = new Set(profile.practiceLogs.map(r => `${r.className}|${String(r.name).toLowerCase()}|${r.attemptNo}|${r.score}|${r.submittedAt || ''}`));
      let added = 0;
      parsed.forEach(item => {
        const sig = `${item.className}|${String(item.name).toLowerCase()}|${item.attemptNo}|${item.score}|${item.submittedAt || ''}`;
        if (!existingSig.has(sig)) {
          profile.practiceLogs.push(item);
          existingSig.add(sig);
          added++;
        }
      });
      ExamApp.Store.save();
      ExamApp.App.showToast(
        added > 0 ? `✅ Đã cộng dồn +${added} lượt làm bài vào bảng thống kê (tổng ${getMergedPracticeLogs().length} lượt)!` : 'Các lượt làm bài này đã có sẵn trong bảng thống kê.',
        'success'
      );
      render(container);
    };

    const btnImpPracTxt = container.querySelector('#btnImportPracLogsText');
    if (btnImpPracTxt) {
      btnImpPracTxt.addEventListener('click', () => {
        const ta = container.querySelector('#taPracLogsPaste');
        appendParsedPracticeLogs(ta ? ta.value : '');
      });
    }
    const inpPracCsv = container.querySelector('#inpPracLogsCsv');
    if (inpPracCsv) {
      inpPracCsv.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => appendParsedPracticeLogs(String(reader.result || ''));
        reader.readAsText(f);
        e.target.value = '';
      });
    }
    const selPracCls = container.querySelector('#selPracLogClass');
    if (selPracCls) {
      selPracCls.addEventListener('change', () => {
        pracLogFilterClass = selPracCls.value || 'all';
        render(container);
      });
    }
    const btnExpPracCsv = container.querySelector('#btnExportPracStatsCsv');
    if (btnExpPracCsv) {
      btnExpPracCsv.addEventListener('click', () => {
        const fname = ExamApp.PracticeExport.exportStudentPracticeStatsCsv(profile, getMergedPracticeLogs(), pracLogFilterClass);
        ExamApp.App.showToast(`✅ Đã xuất báo cáo thống kê học sinh tự luyện: ${fname}`, 'success');
      });
    }
    const btnClearPrac = container.querySelector('#btnClearPracLogs');
    if (btnClearPrac) {
      btnClearPrac.addEventListener('click', async () => {
        const ok = await ExamApp.App.confirmDialog('Xóa toàn bộ bảng thống kê kết quả tự luyện của hồ sơ này?', {
          title: 'Xóa bảng thống kê tự luyện',
          okText: 'Xóa bảng',
          danger: true
        });
        if (!ok) return;
        const rid = String(profile._practiceRoomId || '').trim();
        if (rid && ExamApp.CloudBank && typeof ExamApp.CloudBank.clearPracticeRoomAttempts === 'function') {
          try {
            await ExamApp.CloudBank.clearPracticeRoomAttempts(rid);
            cloudPracAttemptsByRoom[rid] = [];
          } catch (err) {
            ExamApp.App.showToast(`Cảnh báo khi xóa dữ liệu Đám mây: ${err.message}`, 'warn');
          }
        }
        profile.practiceLogs = [];
        pracLogFilterClass = 'all';
        ExamApp.Store.save();
        ExamApp.App.showToast('Đã xóa bảng thống kê tự luyện.', 'info');
        render(container);
      });
    }

    // ===== Bind Score Analytics & Remedial Worksheet events =====
    const bindRemedialButtons = () => {
      const btnRemHtml = container.querySelector('#btnGenRemedialHtml');
      const btnRemDocx = container.querySelector('#btnGenRemedialDocx');
      if (!lastAnalysis || !lastAnalysis.weakUnits || lastAnalysis.weakUnits.length === 0) return;

      const buildRemedialSet = () => {
        const weakUnitIds = lastAnalysis.weakUnits.map(w => w.unitId).filter(Boolean);
        const origIds = flatQuestions.map(x => x.q.id);
        return buildRemedialQuestionsForWeakUnits(profile, weakUnitIds, origIds);
      };

      if (btnRemHtml) {
        btnRemHtml.addEventListener('click', () => {
          const qs = buildRemedialSet();
          const total = qs.mcq.length + qs.tf.length + qs.short.length + qs.essay.length;
          if (total === 0) {
            ExamApp.App.showToast('Chưa có thêm câu hỏi cùng bài trong Ngân hàng để sinh phiếu phụ đạo.', 'warn');
            return;
          }
          const subjName = ExamApp.Presets.getSubjectName(profile.meta.subject);
          const title = `Phiếu bài tập phụ đạo – ${subjName} Lớp ${profile.meta.grade}`;
          const fname = ExamApp.PracticeExport.exportOnlinePracticeHtml(profile, 'official', qs, title, {
            includeSummary: false,
            examCounts: { mcq: qs.mcq.length, tf: qs.tf.length, short: qs.short.length, essay: qs.essay.length }
          });
          ExamApp.App.showToast(`Đã sinh Phiếu phụ đạo (${total} câu đúng phần kiến thức yếu): ${fname}`, 'success');
        });
      }

      if (btnRemDocx) {
        btnRemDocx.addEventListener('click', async () => {
          const qs = buildRemedialSet();
          const total = qs.mcq.length + qs.tf.length + qs.short.length + qs.essay.length;
          if (total === 0) {
            ExamApp.App.showToast('Chưa có thêm câu hỏi cùng bài trong Ngân hàng để sinh phiếu phụ đạo.', 'warn');
            return;
          }
          btnRemDocx.disabled = true;
          try {
            const fname = await ExamApp.DocxExport.exportStudyGuideDocx(profile, qs, {
              customTitle: `PHIẾU BÀI TẬP PHỤ ĐẠO – ${ExamApp.Presets.getSubjectFullName(profile.meta.subject).toUpperCase()} LỚP ${profile.meta.grade}`,
              fileBaseTag: 'PhieuPhuDao',
              withKey: true,
              includeSummary: false
            });
            ExamApp.App.showToast(`✅ Đã tải Phiếu phụ đạo Word (${total} câu, kèm lời giải): ${fname}`, 'success');
          } catch (err) {
            ExamApp.App.showToast(`Lỗi xuất Phiếu phụ đạo Word: ${err.message}`, 'error');
          } finally {
            btnRemDocx.disabled = false;
          }
        });
      }
    };

    const inpScoreCsv = container.querySelector('#inpScoreCsv');
    if (inpScoreCsv) {
      inpScoreCsv.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          const ta = container.querySelector('#taClassScores');
          if (ta) ta.value = String(reader.result || '').trim();
          lastScoreRaw = ta ? ta.value : '';
          ExamApp.App.showToast('Đã nạp danh sách điểm từ tệp CSV — bấm "Phân tích & Gợi ý phụ đạo"!', 'success');
        };
        reader.readAsText(f);
        e.target.value = '';
      });
    }

    container.querySelector('#btnAnalyzeScores').addEventListener('click', () => {
      const ta = container.querySelector('#taClassScores');
      const szInp = container.querySelector('#inpClassSize');
      lastScoreRaw = ta ? ta.value : '';
      const scores = parseScoresFromLines(lastScoreRaw);
      const classSize = Math.max(1, Number(szInp ? szInp.value : 35) || scores.length || 35);
      lastClassSize = classSize;

      const unitMap = new Map();
      container.querySelectorAll('.inp-q-wrong').forEach(inp => {
        const qk = inp.getAttribute('data-qkey');
        const w = Number(inp.value);
        lastWrongMap[qk] = inp.value;
        if (!isNaN(w) && w > 0) {
          const item = flatQuestions.find(x => x.key === qk);
          if (!item) return;
          const uid = item.q.unitId || '__unassigned__';
          const uName = resolveUnitName(item.q);
          if (!unitMap.has(uid)) {
            unitMap.set(uid, { unitId: item.q.unitId || '', unitName: uName, errPcts: [], qLabels: [] });
          }
          const rec = unitMap.get(uid);
          rec.errPcts.push(Math.min(100, Math.round((w / classSize) * 100)));
          rec.qLabels.push(`${item.label} (${w}/${classSize} sai)`);
        }
      });

      const weakUnits = Array.from(unitMap.values())
        .map(r => ({
          unitId: r.unitId,
          unitName: r.unitName,
          avgErrPct: Math.round(r.errPcts.reduce((a, b) => a + b, 0) / r.errPcts.length),
          qLabels: r.qLabels
        }))
        .sort((a, b) => b.avgErrPct - a.avgErrPct)
        .slice(0, 6);

      if (scores.length === 0 && weakUnits.length === 0) {
        ExamApp.App.showToast('Thầy hãy dán danh sách điểm hoặc nhập số học sinh sai ở ít nhất 1 câu hỏi để phân tích.', 'warn');
        return;
      }

      const avg = scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100 : 0;
      const max = scores.length > 0 ? Math.max(...scores) : 0;
      const min = scores.length > 0 ? Math.min(...scores) : 0;
      const gioi = scores.filter(x => x >= 8).length;
      const kha = scores.filter(x => x >= 6.5 && x < 8).length;
      const dat = scores.filter(x => x >= 5 && x < 6.5).length;
      const below = scores.filter(x => x < 5).length;

      lastAnalysis = { scores, avg, max, min, gioi, kha, dat, below, weakUnits };
      const outEl = container.querySelector('#scoreAnalysisResult');
      if (outEl) outEl.innerHTML = renderAnalysisHtml(lastAnalysis);
      bindRemedialButtons();
      ExamApp.App.showToast('Đã hoàn tất phân tích phổ điểm & phát hiện kiến thức cần phụ đạo!', 'success');
    });

    bindRemedialButtons();
  }

  ExamApp.UI.Export = { render };
})();
