window.ExamApp = window.ExamApp || {};

(function () {
  function escXml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colIndexToLetter(idx0) {
    let n = idx0 + 1;
    let s = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  // Đóng gói file .xlsx chuẩn OpenXML SpreadsheetML (100% offline qua PureZip)
  function buildXlsxUint8(sheetName, rows, opts) {
    const o = opts || {};
    const headerRowCount = o.headerRowCount || 1;
    const colWidths = o.colWidths || [];
    const safeSheet = String(sheetName || 'Sheet1').replace(/[\\/?*\[\]:]/g, '').slice(0, 31) || 'Sheet1';

    const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 1);
    const colsXml = [];
    for (let c = 0; c < maxCols; c++) {
      const w = colWidths[c] || 13;
      colsXml.push(`<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`);
    }

    const sheetRowsXml = rows.map((row, rIdx) => {
      const rNum = rIdx + 1;
      const isHeader = rIdx < headerRowCount;
      const cellsXml = row.map((val, cIdx) => {
        const ref = `${colIndexToLetter(cIdx)}${rNum}`;
        if (val === null || val === undefined || val === '') {
          return `<c r="${ref}" t="inlineStr" s="${isHeader ? 1 : 2}"><is><t></t></is></c>`;
        }
        if (typeof val === 'number' && Number.isFinite(val)) {
          return `<c r="${ref}" s="${isHeader ? 1 : 2}"><v>${val}</v></c>`;
        }
        const styleId = isHeader ? 1 : (cIdx === 0 && o.leftCol0 ? 3 : 2);
        return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${escXml(val)}</t></is></c>`;
      }).join('');
      return `<row r="${rNum}">${cellsXml}</row>`;
    }).join('\n    ');

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${escXml(safeSheet)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Times New Roman"/></font>
    <font><b/><sz val="11"/><name val="Times New Roman"/><color rgb="FF0F294A"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF7"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FF94A3B8"/></left>
      <right style="thin"><color rgb="FF94A3B8"/></right>
      <top style="thin"><color rgb="FF94A3B8"/></top>
      <bottom style="thin"><color rgb="FF94A3B8"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml.join('')}</cols>
  <sheetData>
    ${sheetRowsXml}
  </sheetData>
</worksheet>`;

    const zip = new ExamApp.DocxExport.PureZip();
    zip.addText('[Content_Types].xml', contentTypes);
    zip.addText('_rels/.rels', rootRels);
    zip.addText('xl/_rels/workbook.xml.rels', wbRels);
    zip.addText('xl/workbook.xml', workbookXml);
    zip.addText('xl/styles.xml', stylesXml);
    zip.addText('xl/worksheets/sheet1.xml', sheetXml);

    const rawBytes = zip.buildUint8();
    return rawBytes;
  }

  function buildXlsxBlob(sheetName, rows, opts) {
    return new Blob([buildXlsxUint8(sheetName, rows, opts)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  function cleanShortAnswer(ans) {
    return ExamApp.DocxExport.latexToWordText(String(ans || '').trim());
  }

  function getVariantsOrOriginal(profile, examSet) {
    const setKey = (ExamApp.Mixer && ExamApp.Mixer.normalizeExamSet) ? ExamApp.Mixer.normalizeExamSet(examSet) : 'official';
    const variants = (ExamApp.Mixer && ExamApp.Mixer.getVariantsArr)
      ? ExamApp.Mixer.getVariantsArr(profile, setKey)
      : (setKey === 'backup' ? (profile.backupMixedVariants || []) : (profile.mixedVariants || []));
    if (variants.length > 0) return variants;
    const bank = ExamApp.Store.getState().questionBank;
    return [ExamApp.Mixer.resolveOriginalExamData(profile, bank, setKey)];
  }

  function tfStringCompact(q, useAsciiD) {
    return (q.tfItems || []).map(it => it.correct ? (useAsciiD ? 'D' : 'Đ') : 'S').join('');
  }

  function tfStringComma(q) {
    return (q.tfItems || []).map(it => it.correct ? 'Đ' : 'S').join(',');
  }

  function tfStringLabeled(q) {
    return (q.tfItems || []).map((it, i) => `${String.fromCharCode(97 + i)})${it.correct ? 'Đ' : 'S'}`).join(' ');
  }

  // 1. Chuẩn TNMaker (qr-code.tnmaker.net): 1 sheet, cột A "Câu \ Mã đề", câu 1..N, Đ/S viết liền ĐSSS
  function buildTnmakerRows(variants) {
    const header = ['Câu \\ Mã đề', ...variants.map(v => String(v.code))];
    const rows = [header];
    const base = variants[0];
    let qNum = 1;

    base.mcq.forEach((_, i) => {
      rows.push([qNum++, ...variants.map(v => String((v.mcq[i] && v.mcq[i].answer) || ''))]);
    });
    base.tf.forEach((_, i) => {
      rows.push([qNum++, ...variants.map(v => v.tf[i] ? tfStringCompact(v.tf[i], false) : '')]);
    });
    base.short.forEach((_, i) => {
      rows.push([qNum++, ...variants.map(v => cleanShortAnswer(v.short[i] && v.short[i].answer))]);
    });

    return {
      sheetName: 'DapAn_TNMaker',
      rows,
      opts: { headerRowCount: 1, colWidths: [16, ...variants.map(() => 14)] }
    };
  }

  // 2. Chuẩn QM Chấm thi 2025 (chamthi.com): Đề\Câu | 1..40 | 1a..8d (D/S) | 1..6 (hoặc maxShort)
  function buildQmRows(variants) {
    const maxMcq = Math.max(40, variants[0].mcq.length);
    const maxTf = Math.max(8, variants[0].tf.length);
    const maxShort = Math.max(6, variants[0].short.length);

    const header = ['Đề\\Câu'];
    for (let i = 1; i <= maxMcq; i++) header.push(String(i));
    for (let i = 1; i <= maxTf; i++) {
      ['a', 'b', 'c', 'd'].forEach(ch => header.push(`${i}${ch}`));
    }
    for (let i = 1; i <= maxShort; i++) header.push(String(i));

    const rows = [header];
    variants.forEach(v => {
      const r = [String(v.code)];
      for (let i = 0; i < maxMcq; i++) {
        r.push(v.mcq[i] ? String(v.mcq[i].answer || '') : '');
      }
      for (let i = 0; i < maxTf; i++) {
        const q = v.tf[i];
        if (q && Array.isArray(q.tfItems)) {
          for (let k = 0; k < 4; k++) {
            r.push(q.tfItems[k] ? (q.tfItems[k].correct ? 'D' : 'S') : '');
          }
        } else {
          r.push('', '', '', '');
        }
      }
      for (let i = 0; i < maxShort; i++) {
        r.push(v.short[i] ? cleanShortAnswer(v.short[i].answer) : '');
      }
      rows.push(r);
    });

    const colWidths = [14, ...Array(maxMcq + maxTf * 4).fill(5), ...Array(maxShort).fill(11)];
    return {
      sheetName: 'DapAn_QM2025',
      rows,
      opts: { headerRowCount: 1, colWidths }
    };
  }

  // 3. Chuẩn TestPro: Câu | Phần | Dạng câu hỏi | Mã đề ... | Điểm
  function buildTestProRows(profile, variants) {
    const w = profile.meta.weights || { mcq: 0.25, tf: 0.25, short: 0.5 };
    const header = ['Câu', 'Phần', 'Dạng câu hỏi', ...variants.map(v => `Mã đề ${v.code}`), 'Điểm tối đa'];
    const rows = [header];
    const base = variants[0];
    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(base)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };

    base.mcq.forEach((_, i) => {
      rows.push([
        `Câu ${i + 1}`, `Phần ${partRom.mcq || 'I'}`, 'Nhiều lựa chọn',
        ...variants.map(v => String((v.mcq[i] && v.mcq[i].answer) || '')),
        Number(w.mcq || 0.25)
      ]);
    });
    base.tf.forEach((_, i) => {
      rows.push([
        `Câu ${i + 1}`, `Phần ${partRom.tf || 'II'}`, 'Đúng/Sai',
        ...variants.map(v => v.tf[i] ? tfStringComma(v.tf[i]) : ''),
        Number((w.tf || 0.25) * 4)
      ]);
    });
    base.short.forEach((_, i) => {
      rows.push([
        `Câu ${i + 1}`, `Phần ${partRom.short || 'III'}`, 'Trả lời ngắn',
        ...variants.map(v => cleanShortAnswer(v.short[i] && v.short[i].answer)),
        Number(w.short || 0.5)
      ]);
    });

    return {
      sheetName: 'DapAn_TestPro',
      rows,
      opts: { headerRowCount: 1, colWidths: [10, 11, 18, ...variants.map(() => 14), 13] }
    };
  }

  // 4. Chuẩn Azota Offline: Mã đề | Phần | Câu | Đáp án | Điểm
  function buildAzotaRows(profile, variants) {
    const w = profile.meta.weights || { mcq: 0.25, tf: 0.25, short: 0.5 };
    const rows = [['Mã đề', 'Phần', 'Câu', 'Đáp án', 'Điểm']];
    variants.forEach(v => {
      const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
        ? ExamApp.Presets.getActivePartRomans(v)
        : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
      v.mcq.forEach((q, i) => rows.push([String(v.code), `Phần ${partRom.mcq || 'I'} (NLC)`, `Câu ${i + 1}`, String(q.answer || ''), Number(w.mcq || 0.25)]));
      v.tf.forEach((q, i) => rows.push([String(v.code), `Phần ${partRom.tf || 'II'} (Đ/S)`, `Câu ${i + 1}`, tfStringComma(q), Number((w.tf || 0.25) * 4)]));
      v.short.forEach((q, i) => rows.push([String(v.code), `Phần ${partRom.short || 'III'} (TLN)`, `Câu ${i + 1}`, cleanShortAnswer(q.answer), Number(w.short || 0.5)]));
    });
    return {
      sheetName: 'DapAn_Azota',
      rows,
      opts: { headerRowCount: 1, colWidths: [12, 18, 12, 18, 10] }
    };
  }

  // 5. Tổng hợp chuẩn Tổ Toán – Tin
  function buildSummaryRows(profile, variants) {
    const m = profile.meta;
    const subjName = ExamApp.Presets.getSubjectName(m.subject);
    const rows = [
      [`BẢNG ĐÁP ÁN TỔNG HỢP – ${m.examType.toUpperCase()} (${m.school})`],
      [`Môn: ${subjName} – Lớp ${m.grade} | Năm học ${m.schoolYear} | ${ExamApp.Presets.getTfScoringText(m).matrixNote}`],
      ['Phần', 'Câu', ...variants.map(v => `Mã đề ${v.code}`)]
    ];
    const base = variants[0];
    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(base)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    base.mcq.forEach((_, i) => rows.push([`Phần ${partRom.mcq || 'I'} (NLC)`, `Câu ${i + 1}`, ...variants.map(v => String((v.mcq[i] && v.mcq[i].answer) || ''))]));
    base.tf.forEach((_, i) => rows.push([`Phần ${partRom.tf || 'II'} (Đ/S)`, `Câu ${i + 1}`, ...variants.map(v => v.tf[i] ? tfStringLabeled(v.tf[i]) : '')]));
    base.short.forEach((_, i) => rows.push([`Phần ${partRom.short || 'III'} (TLN)`, `Câu ${i + 1}`, ...variants.map(v => cleanShortAnswer(v.short[i] && v.short[i].answer))]));

    return {
      sheetName: 'BangDapAnTongHop',
      rows,
      opts: { headerRowCount: 3, leftCol0: true, colWidths: [18, 12, ...variants.map(() => 20)] }
    };
  }

  function buildAnswerExcelData(profile, formatId, examSet) {
    const setKey = (ExamApp.Mixer && ExamApp.Mixer.normalizeExamSet) ? ExamApp.Mixer.normalizeExamSet(examSet) : 'official';
    const variants = getVariantsOrOriginal(profile, setKey);
    const fmtId = formatId || 'tnmaker';
    let spec;
    if (fmtId === 'qm') spec = buildQmRows(variants);
    else if (fmtId === 'testpro') spec = buildTestProRows(profile, variants);
    else if (fmtId === 'azota') spec = buildAzotaRows(profile, variants);
    else if (fmtId === 'summary') spec = buildSummaryRows(profile, variants);
    else spec = buildTnmakerRows(variants);

    const uint8 = buildXlsxUint8(spec.sheetName, spec.rows, spec.opts);
    const m = profile.meta;
    const subj = ExamApp.Presets.getSubjectSlug(m.subject);
    const prefix = (ExamApp.DocxExport && ExamApp.DocxExport.safeFilePrefix)
      ? ExamApp.DocxExport.safeFilePrefix(profile)
      : `${subj}_Lop${m.grade}`;
    const setTag = setKey === 'backup' ? '_DuPhong' : '';
    const suffixMap = {
      tnmaker: 'TNMaker',
      qm: 'QMChamThi2025',
      testpro: 'TestPro',
      azota: 'Azota',
      summary: 'TongHopToToanTin'
    };
    const filename = `${prefix}_DapAn${setTag}_${suffixMap[fmtId] || 'Excel'}.xlsx`;
    const blob = new Blob([uint8], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    return { formatId: fmtId, examSet: setKey, filename, uint8, blob };
  }

  function buildAllAnswerExcels(profile, examSet) {
    const formats = ((ExamApp.Presets && ExamApp.Presets.EXCEL_FORMATS) || []).filter(f => f.id !== 'all');
    return formats.map(f => buildAnswerExcelData(profile, f.id, examSet));
  }

  function exportAllAnswersZip(profile, examSet) {
    const setKey = (ExamApp.Mixer && ExamApp.Mixer.normalizeExamSet) ? ExamApp.Mixer.normalizeExamSet(examSet) : 'official';
    const excels = buildAllAnswerExcels(profile, setKey);
    const zip = new ExamApp.DocxExport.PureZip();
    excels.forEach(item => {
      zip.addBytes(item.filename, item.uint8);
    });

    const m = profile.meta;
    const subj = ExamApp.Presets.getSubjectSlug(m.subject);
    const prefix = (ExamApp.DocxExport && ExamApp.DocxExport.safeFilePrefix)
      ? ExamApp.DocxExport.safeFilePrefix(profile)
      : `${subj}_Lop${m.grade}`;
    const setTag = setKey === 'backup' ? '_DuPhong' : '';

    if (ExamApp.DocxExport && ExamApp.DocxExport.buildAnswerKeyDocxBytes) {
      const variants = getVariantsOrOriginal(profile, setKey);
      const docxBytes = ExamApp.DocxExport.buildAnswerKeyDocxBytes(profile, variants);
      zip.addBytes(`${prefix}_DapAn${setTag}_HuongDanCham.docx`, docxBytes);
    }

    const zipName = `${prefix}_TatCaDapAn${setTag}.zip`;
    const blob = zip.buildBlob('application/zip');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = zipName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
    return zipName;
  }

  function exportAnswerExcel(profile, formatId, examSet) {
    if (formatId === 'all') {
      return exportAllAnswersZip(profile, examSet);
    }
    const data = buildAnswerExcelData(profile, formatId, examSet);
    const url = URL.createObjectURL(data.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = data.filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
    return data.filename;
  }

  ExamApp.XlsxExport = {
    buildXlsxUint8,
    buildXlsxBlob,
    buildAnswerExcelData,
    buildAllAnswerExcels,
    exportAllAnswersZip,
    exportAnswerExcel
  };
})();
