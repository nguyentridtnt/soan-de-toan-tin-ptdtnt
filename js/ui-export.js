window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let lastScoreRaw = '';
  let lastClassSize = 35;
  let lastWrongMap = {};
  let lastAnalysis = null;

  function parseScoresList(raw) {
    const tokens = String(raw || '').replace(/;/g, ' ').replace(/\r?\n/g, ' ').split(/[\s,]+/);
    const nums = [];
    for (const tok of tokens) {
      if (!tok) continue;
      // Hỗ trợ dấu phẩy thập phân kiểu Việt (VD: 7,5 nếu người dùng dán cột Excel mỗi dòng 1 số)
      const cleaned = tok.replace(',', '.');
      const v = Number(cleaned);
      if (!isNaN(v) && v >= 0 && v <= 10) nums.push(v);
    }
    return nums;
  }

  function parseScoresFromLines(raw) {
    const lines = String(raw || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (lines.length === 0) return [];
    const out = [];
    for (const ln of lines) {
      // Nếu dòng có dấu phẩy dạng "7,5" đơn lẻ -> xem như số thập phân; nếu nhiều số cách bằng dấu phẩy/tab -> tách từng số
      if (/^\d{1,2}[,.]\d{1,2}$/.test(ln)) {
        const v = Number(ln.replace(',', '.'));
        if (!isNaN(v) && v >= 0 && v <= 10) out.push(v);
      } else {
        const parts = ln.split(/[\t;,\s]+/);
        parts.forEach(p => {
          if (/^\d{1,2}(\.\d{1,2})?$/.test(p)) {
            const v = Number(p);
            if (!isNaN(v) && v >= 0 && v <= 10) out.push(v);
          }
        });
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
        <div class="grid-4" style="margin-bottom:10px;">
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
              <button type="button" class="btn btn-soft btn-xs" id="btnGenRemedialAzota">⚡ Tải Phiếu phụ đạo chuẩn Azota (.txt)</button>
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
          <button type="button" class="btn btn-soft btn-sm" id="btnGoTab4Review">📋 Mở Phản biện đề (Tab 4)</button>
        </div>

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
            <strong>Biên bản Phản biện Tổ Toán - Tin</strong>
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

      <div class="card" style="border-top:3px solid #0284c7;">
        <div class="card-header">
          <div>
            <h3>2. Ôn tập Online cho học sinh PTDTNT &amp; Xuất Azota / Google Forms</h3>
            <p class="card-subtitle">Tạo ngay đề tự luyện tập có đồng hồ đếm ngược, tự chấm điểm theo thang CV 7991 và hiện lời giải chi tiết (gửi thẳng file .html qua Zalo cho học sinh nội trú ôn buổi tối).</p>
          </div>
          <select class="form-control" id="exportPracticeSet" style="width:auto;font-size:12.5px;">
            <option value="official">📘 Nguồn: Đề CHÍNH THỨC</option>
            <option value="backup" ${hasBackup ? '' : 'disabled'}>📙 Nguồn: Đề DỰ PHÒNG</option>
          </select>
        </div>
        <div class="grid-3">
          <div class="q-card" style="margin-bottom:0;">
            <strong>🌐 Đề luyện tập Online tự chấm (.html)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 10px;">1 file duy nhất mở được trên mọi điện thoại/máy tính, có tính điểm Đúng–Sai 4 mức (0,1–0,25–0,5–1,0) &amp; hiện lời giải sau khi nộp.</p>
            <button type="button" class="btn btn-primary btn-sm" id="exOnlinePractice">🌐 Tải Đề Online (.html)</button>
          </div>
          <div class="q-card" style="margin-bottom:0;">
            <strong>⚡ Đề chuẩn cú pháp Azota (.txt)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 10px;">Đánh dấu sẵn đáp án đúng (<code>*A.</code>, <code>*a)</code>, <code>Đáp án:</code>) &amp; lời giải — tải lên hoặc dán trực tiếp vào Azota nhận diện tự động.</p>
            <button type="button" class="btn btn-success btn-sm" id="exAzota">⚡ Tải file chuẩn Azota (.txt)</button>
          </div>
          <div class="q-card" style="margin-bottom:0;">
            <strong>📊 Bảng câu hỏi Google Forms / Quizizz (.csv)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 10px;">Chuẩn UTF-8 (mở Excel không lỗi font tiếng Việt) sẵn sàng nhập nhanh vào Google Sheets / Forms / Quizizz.</p>
            <button type="button" class="btn btn-outline btn-sm" id="exGoogleCsv">📊 Tải file (.csv)</button>
          </div>
        </div>
      </div>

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
            <label for="taClassScores">Danh sách điểm bài kiểm tra (dán từ Excel/Azota hoặc cách nhau bằng dấu cách / xuống dòng)</label>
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
            API Key AI (${aiReady ? '<span style="color:#15803d;font-weight:700;">Đã kết nối ✓</span>' : '<span style="color:#b45309;font-weight:600;">Chưa cấu hình</span>'}), Đăng nhập/Đăng xuất Gmail, Duyệt đề Tổ chuyên môn &amp; Sao lưu JSON đều nằm gọn tại Tab đầu tiên.
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="btnGoAccountFromExport">⚙️ Mở Tài khoản &amp; Cài đặt</button>
        </div>
      </div>
    `;

    // ===== Bind Tab 5 Export events =====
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

    // ===== Bind Online Practice / Azota / Google Forms events =====
    const pracSetSel = container.querySelector('#exportPracticeSet');
    container.querySelector('#exOnlinePractice').addEventListener('click', () => {
      const targetSet = pracSetSel ? pracSetSel.value : 'official';
      if (ExamApp.PracticeExport) {
        const fname = ExamApp.PracticeExport.exportOnlinePracticeHtml(profile, targetSet);
        ExamApp.App.showToast(`Đã xuất Đề luyện tập Online tự chấm: ${fname} (gửi thẳng qua Zalo cho học sinh)!`, 'success');
      }
    });
    container.querySelector('#exAzota').addEventListener('click', () => {
      const targetSet = pracSetSel ? pracSetSel.value : 'official';
      if (ExamApp.PracticeExport) {
        const fname = ExamApp.PracticeExport.exportAzotaText(profile, targetSet);
        ExamApp.App.showToast(`Đã xuất file chuẩn cú pháp Azota: ${fname}`, 'success');
      }
    });
    container.querySelector('#exGoogleCsv').addEventListener('click', () => {
      const targetSet = pracSetSel ? pracSetSel.value : 'official';
      if (ExamApp.PracticeExport) {
        const fname = ExamApp.PracticeExport.exportGoogleFormsCsv(profile, targetSet);
        ExamApp.App.showToast(`Đã xuất CSV tương thích Google Forms / Quizizz: ${fname}`, 'success');
      }
    });

    // ===== Bind Score Analytics & Remedial Worksheet events =====
    const bindRemedialButtons = () => {
      const btnRemHtml = container.querySelector('#btnGenRemedialHtml');
      const btnRemAzota = container.querySelector('#btnGenRemedialAzota');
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
          const fname = ExamApp.PracticeExport.exportOnlinePracticeHtml(profile, 'official', qs, title);
          ExamApp.App.showToast(`Đã sinh Phiếu phụ đạo (${total} câu đúng phần kiến thức yếu): ${fname}`, 'success');
        });
      }

      if (btnRemAzota) {
        btnRemAzota.addEventListener('click', () => {
          const qs = buildRemedialSet();
          const total = qs.mcq.length + qs.tf.length + qs.short.length + qs.essay.length;
          if (total === 0) {
            ExamApp.App.showToast('Chưa có thêm câu hỏi cùng bài trong Ngân hàng để sinh phiếu phụ đạo.', 'warn');
            return;
          }
          const lines = [`PHIẾU BÀI TẬP PHỤ ĐẠO – ${ExamApp.Presets.getSubjectFullName(profile.meta.subject).toUpperCase()} LỚP ${profile.meta.grade}`, ''];
          let n = 1;
          qs.mcq.forEach(q => {
            lines.push(`Câu ${n++}. ${q.content}`);
            const ans = String(q.answer || 'A').trim().toUpperCase();
            ['A', 'B', 'C', 'D'].forEach((L, i) => lines.push(`${L === ans ? '*' : ''}${L}. ${String((q.options || [])[i] || '').replace(/^[A-D][\.\)]\s*/i, '')}`));
            if (q.solution) lines.push(`Lời giải: ${q.solution}`);
            lines.push('');
          });
          qs.tf.forEach(q => {
            lines.push(`Câu ${n++}. ${q.content}`);
            ['a', 'b', 'c', 'd'].forEach((L, i) => {
              const it = (q.tfItems || [])[i] || {};
              lines.push(`${it.correct ? '*' : ''}${L}) ${String(it.text || '').replace(/^[a-d][\.\)]\s*/i, '')}`);
            });
            lines.push('');
          });
          qs.short.forEach(q => {
            lines.push(`Câu ${n++}. ${q.content}`);
            lines.push(`Đáp án: ${q.answer || ''}`);
            lines.push('');
          });
          const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `PhieuPhuDao_Azota_${profile.meta.subject}_Lop${profile.meta.grade}.txt`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          ExamApp.App.showToast(`Đã tải Phiếu phụ đạo chuẩn Azota (${total} câu)!`, 'success');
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
