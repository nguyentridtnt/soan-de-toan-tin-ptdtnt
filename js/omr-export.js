window.ExamApp = window.ExamApp || {};

(function () {
  function escHtml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getExamCounts(profile, examSet) {
    const state = ExamApp.Store ? ExamApp.Store.getState() : { questionBank: [] };
    const orig = (ExamApp.Mixer && ExamApp.Mixer.resolveOriginalExamData)
      ? ExamApp.Mixer.resolveOriginalExamData(profile, state.questionBank || [], examSet || 'official')
      : { mcq: [], tf: [], short: [], essay: [] };
    const stats = (ExamApp.Store && ExamApp.Store.computeMatrixStats)
      ? ExamApp.Store.computeMatrixStats(profile)
      : { typeCounts: { mcq: 0, tf: 0, short: 0, essay: 0 } };
    const tc = stats.typeCounts || {};
    return {
      mcq: Math.max(orig.mcq.length, Number(tc.mcq) || 0),
      tf: Math.max(orig.tf.length, Number(tc.tf) || 0),
      short: Math.max(orig.short.length, Number(tc.short) || 0),
      essay: Math.max(orig.essay.length, Number(tc.essay) || 0)
    };
  }

  function buildDigitGrid(cols, title) {
    const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const headerBoxes = Array.from({ length: cols }, () => '<span class="write-box"></span>').join('');
    const rows = digits.map(d => {
      const bubbles = Array.from({ length: cols }, () => `<span class="bbl">${d}</span>`).join('');
      return `<div class="d-row">${bubbles}</div>`;
    }).join('');
    return `
      <div class="digit-block">
        <div class="digit-title">${escHtml(title)}</div>
        <div class="write-row">${headerBoxes}</div>
        <div class="digit-grid">${rows}</div>
      </div>
    `;
  }

  function buildPart1Mcq(count, roman) {
    if (!count || count <= 0) return '';
    const perCol = count <= 12 ? 6 : (count <= 20 ? 10 : Math.ceil(count / 4));
    const colCount = Math.min(4, Math.max(1, Math.ceil(count / perCol)));
    const colsHtml = [];
    for (let c = 0; c < colCount; c++) {
      const start = c * perCol + 1;
      const end = Math.min(count, (c + 1) * perCol);
      let rows = '<div class="mcq-head"><span class="q-num">Câu</span><span>A</span><span>B</span><span>C</span><span>D</span></div>';
      for (let i = start; i <= end; i++) {
        rows += `<div class="mcq-row"><span class="q-num">${i}</span><span class="bbl">A</span><span class="bbl">B</span><span class="bbl">C</span><span class="bbl">D</span></div>`;
      }
      colsHtml.push(`<div class="mcq-col">${rows}</div>`);
    }
    return `
      <div class="omr-section">
        <div class="sec-title">PHẦN ${roman || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${count} câu)</div>
        <div class="mcq-grid" style="grid-template-columns:repeat(${colCount}, minmax(0, 1fr));">
          ${colsHtml.join('')}
        </div>
      </div>
    `;
  }

  function buildPart2Tf(count, roman) {
    if (!count || count <= 0) return '';
    const cards = [];
    for (let i = 1; i <= count; i++) {
      const subRows = ['a', 'b', 'c', 'd'].map(ch => `
        <div class="tf-row">
          <span class="tf-lbl">${ch})</span>
          <span class="bbl">Đ</span>
          <span class="bbl">S</span>
        </div>
      `).join('');
      cards.push(`
        <div class="tf-box">
          <div class="tf-title">Câu ${i}</div>
          <div class="tf-head"><span></span><span>Đúng</span><span>Sai</span></div>
          ${subRows}
        </div>
      `);
    }
    const cols = Math.min(4, Math.max(2, count));
    return `
      <div class="omr-section">
        <div class="sec-title">PHẦN ${roman || 'II'}. Câu trắc nghiệm đúng sai (${count} câu — mỗi câu gồm 4 ý a, b, c, d)</div>
        <div class="tf-grid" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr));">
          ${cards.join('')}
        </div>
      </div>
    `;
  }

  function buildPart3Short(count, roman) {
    if (!count || count <= 0) return '';
    const symbols = ['-', ',', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const cards = [];
    for (let i = 1; i <= count; i++) {
      const writeRow = Array.from({ length: 4 }, () => '<span class="write-box sm"></span>').join('');
      const rows = symbols.map(sym => {
        const colsHtml = [0, 1, 2, 3].map(ci => {
          // Dấu '-' chỉ dùng ở cột 1; dấu ',' chỉ dùng ở cột 2, 3 (chuẩn phiếu 2025)
          if (sym === '-' && ci !== 0) return '<span class="bbl empty"></span>';
          if (sym === ',' && (ci === 0 || ci === 3)) return '<span class="bbl empty"></span>';
          return `<span class="bbl sm">${sym}</span>`;
        }).join('');
        return `<div class="sh-row"><span class="sh-sym">${sym}</span>${colsHtml}</div>`;
      }).join('');
      cards.push(`
        <div class="sh-box">
          <div class="sh-title">Câu ${i}</div>
          <div class="write-row sm">${writeRow}</div>
          ${rows}
        </div>
      `);
    }
    const cols = Math.min(6, Math.max(2, count));
    return `
      <div class="omr-section">
        <div class="sec-title">PHẦN ${roman || 'III'}. Câu trắc nghiệm trả lời ngắn (${count} câu — ghi kết quả vào ô vuông và tô tương ứng)</div>
        <div class="sh-grid" style="grid-template-columns:repeat(${cols}, minmax(0, 1fr));">
          ${cards.join('')}
        </div>
      </div>
    `;
  }

  function buildOmrSheetHtml(profile, examSet) {
    const m = (profile && profile.meta) || {};
    const subj = (ExamApp.Presets && ExamApp.Presets.getSubjectFullName)
      ? ExamApp.Presets.getSubjectFullName(m.subject)
      : (m.subject || 'Toán');
    const counts = getExamCounts(profile, examSet);
    const partRom = (ExamApp.Presets && typeof ExamApp.Presets.getActivePartRomans === 'function')
      ? ExamApp.Presets.getActivePartRomans({
          mcq: Array(counts.mcq || 0).fill(1),
          tf: Array(counts.tf || 0).fill(1),
          short: Array(counts.short || 0).fill(1),
          essay: Array(counts.essay || 0).fill(1)
        })
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    const setTag = examSet === 'backup' ? ' (ĐỀ DỰ PHÒNG)' : '';
    const title = `PHIẾU TRẢ LỜI TRẮC NGHIỆM – ${m.examType || 'KIỂM TRA ĐỊNH KÌ'}${setTag}`;

    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 10mm 11mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14px; font-family: 'Times New Roman', Times, serif; color: #0f172a; background: #e2e8f0; }
  .toolbar { max-width: 210mm; margin: 0 auto 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px; background: #0b2239; color: #fff; padding: 10px 14px; border-radius: 10px; font-family: system-ui, sans-serif; font-size: 13px; }
  .toolbar button { padding: 7px 14px; border-radius: 7px; border: none; font-weight: 700; cursor: pointer; background: #2563eb; color: #fff; }
  .toolbar button:hover { background: #1d4ed8; }
  .sheet { position: relative; width: 210mm; min-height: 295mm; margin: 0 auto; background: #fff; padding: 11mm 12mm; box-shadow: 0 8px 28px rgba(0,0,0,0.18); }
  .fid { position: absolute; width: 5.5mm; height: 5.5mm; background: #000; }
  .fid.tl { top: 5mm; left: 5mm; }
  .fid.tr { top: 5mm; right: 5mm; }
  .fid.bl { bottom: 5mm; left: 5mm; }
  .fid.br { bottom: 5mm; right: 5mm; }
  .hdr { text-align: center; border-bottom: 1.5px solid #000; padding-bottom: 6px; margin-bottom: 8px; }
  .hdr .school { font-size: 11pt; font-weight: 700; text-transform: uppercase; }
  .hdr h1 { margin: 3px 0 2px; font-size: 14.5pt; letter-spacing: 0.4px; }
  .hdr .sub { font-size: 10.5pt; font-style: italic; }
  .top-grid { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 8px; }
  .info-box { flex: 1; border: 1px solid #000; padding: 7px 9px; font-size: 10.5pt; line-height: 1.75; }
  .info-box .note { margin-top: 6px; padding-top: 5px; border-top: 1px dashed #64748b; font-size: 9.5pt; line-height: 1.4; }
  .digits-wrap { display: flex; gap: 8px; }
  .digit-block { border: 1px solid #000; padding: 4px 6px; text-align: center; }
  .digit-title { font-size: 9pt; font-weight: 700; margin-bottom: 3px; text-transform: uppercase; }
  .write-row { display: flex; justify-content: center; gap: 3px; margin-bottom: 4px; }
  .write-box { width: 16px; height: 18px; border: 1px solid #000; display: inline-block; }
  .write-box.sm { width: 14px; height: 16px; }
  .d-row { display: flex; justify-content: center; gap: 3px; margin-bottom: 2px; }
  .bbl { width: 15px; height: 15px; border: 1px solid #1e293b; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 8pt; font-family: Arial, sans-serif; color: #334155; }
  .bbl.sm { width: 13px; height: 13px; font-size: 7.2pt; }
  .bbl.empty { border-color: transparent; }
  .omr-section { border: 1px solid #000; padding: 6px 8px; margin-bottom: 7px; }
  .sec-title { font-size: 10.5pt; font-weight: 700; margin-bottom: 6px; text-transform: uppercase; background: #f1f5f9; padding: 3px 6px; border-left: 3px solid #0f294a; }
  .mcq-grid { display: grid; gap: 10px; }
  .mcq-col { border: 1px solid #cbd5e1; padding: 4px 6px; }
  .mcq-head, .mcq-row { display: grid; grid-template-columns: 26px repeat(4, 1fr); align-items: center; justify-items: center; gap: 3px; margin-bottom: 3px; font-family: Arial, sans-serif; font-size: 8.5pt; }
  .mcq-head { font-weight: 700; border-bottom: 1px solid #94a3b8; padding-bottom: 2px; }
  .q-num { font-weight: 700; }
  .tf-grid { display: grid; gap: 8px; }
  .tf-box { border: 1px solid #64748b; padding: 4px 6px; }
  .tf-title { font-size: 9.5pt; font-weight: 700; text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 2px; margin-bottom: 3px; }
  .tf-head, .tf-row { display: grid; grid-template-columns: 20px 1fr 1fr; align-items: center; justify-items: center; font-family: Arial, sans-serif; font-size: 8pt; margin-bottom: 2.5px; }
  .tf-head { font-weight: 700; }
  .tf-lbl { font-weight: 700; }
  .sh-grid { display: grid; gap: 6px; }
  .sh-box { border: 1px solid #64748b; padding: 4px 4px; text-align: center; }
  .sh-title { font-size: 9pt; font-weight: 700; margin-bottom: 3px; }
  .sh-row { display: grid; grid-template-columns: 11px repeat(4, 1fr); align-items: center; justify-items: center; gap: 2px; margin-bottom: 1.8px; }
  .sh-sym { font-family: Arial, sans-serif; font-size: 7.5pt; font-weight: 700; }
  .sign-row { display: flex; justify-content: space-between; margin-top: 8px; font-size: 10pt; padding: 0 12px; }
  @media print {
    body { background: #fff; padding: 0; }
    .toolbar { display: none !important; }
    .sheet { box-shadow: none; width: auto; min-height: auto; padding: 6mm 7mm; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <span>📝 <strong>Phiếu trả lời trắc nghiệm chuẩn 2025</strong> (${counts.mcq} TN · ${counts.tf} Đ/S · ${counts.short} TLN)</span>
    <button type="button" onclick="window.print()">🖨️ In / Lưu PDF A4</button>
  </div>
  <div class="sheet">
    <span class="fid tl"></span><span class="fid tr"></span><span class="fid bl"></span><span class="fid br"></span>
    <div class="hdr">
      <div class="dept" style="font-size:10.5pt;font-weight:400;text-transform:uppercase;">${escHtml(m.department || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH')}</div>
      <div class="school">${escHtml(m.school || 'TRƯỜNG PTDTNT TỈNH TÂY NINH')}</div>
      <h1>PHIẾU TRẢ LỜI TRẮC NGHIỆM</h1>
      <div class="sub">${escHtml(m.examType || 'KIỂM TRA ĐỊNH KÌ')} · Môn: ${escHtml(subj)} · Lớp ${escHtml(m.grade || 12)} · Năm học ${escHtml(m.schoolYear || '')}</div>
    </div>

    <div class="top-grid">
      <div class="info-box">
        <div>1. Họ và tên học sinh: .................................................................</div>
        <div>2. Lớp: ......................... Phòng thi: ................... Ngày thi: ....../....../20....</div>
        <div>3. Môn thi: <strong>${escHtml(subj)}</strong> &nbsp;&nbsp; Thời gian làm bài: <strong>${escHtml(m.duration || 45)} phút</strong></div>
        <div style="margin-top:4px;display:flex;justify-content:space-between;">
          <span>Chữ ký thí sinh: .....................</span>
          <span>Điểm bài thi: ..................</span>
        </div>
        <div class="note">
          <strong>Hướng dẫn tô phiếu chuẩn 2025:</strong> Dùng bút chì đen tô kín tròn đáp án chọn (●). Không tẩy xóa rách giấy.${counts.short > 0 ? ` Phần ${partRom.short || 'III'} ghi số từ trái sang phải (kể cả dấu "-" hoặc dấu phẩy ",") rồi tô đúng cột tương ứng.` : ''}
        </div>
      </div>
      <div class="digits-wrap">
        ${buildDigitGrid(6, 'Số báo danh')}
        ${buildDigitGrid(3, 'Mã đề')}
      </div>
    </div>

    ${buildPart1Mcq(counts.mcq, partRom.mcq)}
    ${buildPart2Tf(counts.tf, partRom.tf)}
    ${buildPart3Short(counts.short, partRom.short)}
    ${(counts.mcq + counts.tf + counts.short === 0) ? '<div class="omr-section" style="text-align:center;padding:24px;">Đề kiểm tra hiện tại chỉ có phần Tự luận (chưa có câu hỏi Trắc nghiệm).</div>' : ''}

    <div class="sign-row">
      <div><strong>Giám thị 1</strong> (Ký, ghi rõ họ tên)</div>
      <div><strong>Giám thị 2</strong> (Ký, ghi rõ họ tên)</div>
      <div><strong>Giám khảo</strong> (Ký, ghi rõ họ tên)</div>
    </div>
  </div>
</body>
</html>`;
  }

  function downloadOmrSheetHtml(profile, examSet) {
    const html = buildOmrSheetHtml(profile, examSet);
    const m = (profile && profile.meta) || {};
    const fname = `PhieuTo_TracNghiem_2025_${m.subject || 'Toan'}_Lop${m.grade || 12}${examSet === 'backup' ? '_DuPhong' : ''}.html`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    return fname;
  }

  function openPrintOmrSheet(profile, examSet) {
    const html = buildOmrSheetHtml(profile, examSet);
    const w = window.open('', '_blank', 'width=960,height=920');
    if (w && w.document) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      return true;
    }
    downloadOmrSheetHtml(profile, examSet);
    return false;
  }

  ExamApp.OmrExport = {
    getExamCounts,
    buildOmrSheetHtml,
    openPrintOmrSheet,
    downloadOmrSheetHtml
  };
})();
