window.ExamApp = window.ExamApp || {};

(function () {
  function slugifyVn(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^0-9A-Za-z]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  function resolveCurriculumMeta(q) {
    if (!q) return { chapterId: '', chapterName: '', unitId: '', unitName: '' };
    const subj = (q.subject && ExamApp.Presets.isValidSubject(q.subject)) ? q.subject : 'math';
    const chapters = ExamApp.Store.getCurriculumBySubjectGrade(subj, Number(q.grade) || 12);
    for (const ch of chapters) {
      if (q.unitId) {
        const u = (ch.units || []).find(item => item.id === q.unitId);
        if (u) {
          return {
            chapterId: ch.id,
            chapterName: ch.name,
            unitId: u.id,
            unitName: u.name
          };
        }
      }
      if (q.chapterId && ch.id === q.chapterId) {
        return { chapterId: ch.id, chapterName: ch.name, unitId: q.unitId || '', unitName: '' };
      }
    }
    return {
      chapterId: q.chapterId || '',
      chapterName: '',
      unitId: q.unitId || '',
      unitName: ''
    };
  }

  function buildScopeMeta(questions, scope) {
    const sc = scope || {};
    const list = Array.isArray(questions) ? questions : [];

    const subjVal = (sc.subject && sc.subject !== 'all')
      ? sc.subject
      : (list.length > 0 && list.every(q => q.subject === list[0].subject) ? list[0].subject : 'all');
    const gradeVal = (sc.grade && sc.grade !== 'all')
      ? Number(sc.grade)
      : (list.length > 0 && list.every(q => Number(q.grade) === Number(list[0].grade)) ? Number(list[0].grade) : 'all');

    let chapterName = sc.chapterName || '';
    let unitName = sc.unitName || '';
    const lookupSubj = subjVal !== 'all' ? subjVal : (list[0] && list[0].subject) || 'math';
    const lookupGrade = gradeVal !== 'all' ? Number(gradeVal) : (list[0] && Number(list[0].grade)) || 12;
    const chapters = ExamApp.Store.getCurriculumBySubjectGrade(lookupSubj, lookupGrade);

    if (!chapterName && sc.chapterId && sc.chapterId !== 'all') {
      const ch = chapters.find(c => c.id === sc.chapterId);
      if (ch) chapterName = ch.name;
    }
    if (!unitName && sc.unitId && sc.unitId !== 'all') {
      for (const ch of chapters) {
        const u = (ch.units || []).find(item => item.id === sc.unitId);
        if (u) {
          unitName = u.name;
          if (!chapterName) chapterName = ch.name;
          break;
        }
      }
    }

    const subjInfo = (subjVal && subjVal !== 'all' && ExamApp.Presets && ExamApp.Presets.getSubjectInfo)
      ? ExamApp.Presets.getSubjectInfo(subjVal)
      : null;
    const subjLabel = subjInfo ? subjInfo.upperName : 'ĐA MÔN';
    const groupLabel = subjInfo ? subjInfo.defaultGroup : 'CÁC TỔ CHUYÊN MÔN';
    const gradeLabel = gradeVal !== 'all' ? `LỚP ${gradeVal}` : 'CÁC KHỐI 6–12';
    const title = `NGÂN HÀNG CÂU HỎI MÔN ${subjLabel} – ${gradeLabel}`;

    const parts = [];
    if (chapterName) parts.push(`Chương/Chủ đề: ${chapterName}`);
    if (unitName) parts.push(`Bài: ${unitName}`);
    if (sc.type && sc.type !== 'all') {
      const tMap = { mcq: 'Nhiều lựa chọn', tf: 'Đúng – Sai', short: 'Trả lời ngắn', essay: 'Tự luận' };
      parts.push(`Dạng: ${tMap[sc.type] || sc.type}`);
    }
    if (sc.level && sc.level !== 'all') {
      const lMap = { biet: 'Nhận biết', hieu: 'Thông hiểu', vd: 'Vận dụng' };
      parts.push(`Mức độ: ${lMap[sc.level] || sc.level}`);
    }
    if (sc.onlySelectedCount > 0) {
      parts.push(`Chọn lọc thủ công: ${sc.onlySelectedCount} câu`);
    }
    parts.push(`Tổng số: ${list.length} câu hỏi`);

    const slugParts = ['NganHang'];
    slugParts.push(subjInfo ? subjInfo.slug : 'DaMon');
    if (gradeVal !== 'all') slugParts.push(`Lop${gradeVal}`);
    if (chapterName) slugParts.push(slugifyVn(chapterName).slice(0, 26));
    if (unitName) slugParts.push(slugifyVn(unitName).slice(0, 28));
    slugParts.push(`${list.length}cau`);

    return {
      title,
      subtitle: parts.join(' | '),
      chapterName,
      unitName,
      subjLabel,
      groupLabel,
      gradeLabel,
      fileSlug: slugParts.filter(Boolean).join('_')
    };
  }

  function groupQuestionsByType(questions) {
    const grouped = { mcq: [], tf: [], short: [], essay: [] };
    (questions || []).forEach(q => {
      if (!q) return;
      if (grouped[q.type]) grouped[q.type].push(q);
      else grouped.mcq.push(q);
    });
    return grouped;
  }

  function getActiveRomans(grouped) {
    if (ExamApp.Presets && typeof ExamApp.Presets.getActivePartRomans === 'function') {
      return ExamApp.Presets.getActivePartRomans(grouped);
    }
    const order = [];
    if (grouped.mcq.length > 0) order.push('mcq');
    if (grouped.tf.length > 0) order.push('tf');
    if (grouped.short.length > 0) order.push('short');
    if (grouped.essay.length > 0) order.push('essay');
    const rom = ['I', 'II', 'III', 'IV'];
    const out = {};
    order.forEach((k, i) => { out[k] = rom[i]; });
    return out;
  }

  function formatTagText(q) {
    const lvMap = { biet: 'Nhận biết', hieu: 'Thông hiểu', vd: 'Vận dụng' };
    const meta = resolveCurriculumMeta(q);
    const items = [];
    items.push(`${ExamApp.Presets.getSubjectShortName(q.subject)} ${q.grade || 12}`);
    items.push(lvMap[q.level] || q.level || 'Hiểu');
    if (q.competency) items.push(q.competency);
    if (meta.unitName) items.push(meta.unitName);
    else if (meta.chapterName) items.push(meta.chapterName);
    return `[${items.join(' · ')}]`;
  }

  // ==================== 1. XUẤT WORD (.docx) ====================
  async function exportBankDocx(questions, opts) {
    const o = opts || {};
    const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
    if (list.length === 0) throw new Error('Không có câu hỏi nào trong phạm vi đã chọn để xuất Word.');

    const meta = buildScopeMeta(list, o.scope);
    const includeAnswers = o.includeAnswers !== false;
    const includeSolutions = o.includeSolutions !== false;
    const includeTags = o.includeTags !== false;
    const storeSettings = (ExamApp.Store && ExamApp.Store.getState && ExamApp.Store.getState().settings) || null;
    const prevFormulaMode = storeSettings ? storeSettings.wordFormulaMode : undefined;

    if (storeSettings && o.wordFormulaMode) {
      storeSettings.wordFormulaMode = o.wordFormulaMode;
    }

    try {
      const grouped = groupQuestionsByType(list);
      const partRom = getActiveRomans(grouped);
      const { imgMap, inlineBbtMap } = await ExamApp.DocxExport.rasterizeQuestionImages(list);
      const doc = new ExamApp.DocxExport.DocxBuilder();
      doc.hasDynamicFields = true;

      const emitVisual = (q) => {
        const info = imgMap.get(q.id);
        if (!info) return;
        if (typeof info === 'string') doc.addImagePng(info, 300, 225);
        else doc.addImagePng(info.dataUrl, info.maxW, info.maxH);
      };

      doc.p('SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH', { bold: false, align: 'center', sizePt: 11, before: 0, after: 10 });
      doc.p(`TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH – ${meta.groupLabel || 'CÁC TỔ CHUYÊN MÔN'}`, { bold: true, align: 'center', sizePt: 11, before: 0, after: 30 });
      doc.p(meta.title, { bold: true, align: 'center', sizePt: 13.5, before: 20, after: 20 });
      doc.p(meta.subtitle, { italic: true, align: 'center', sizePt: 11, before: 0, after: 80 });

      const stripOpt = ExamApp.DocxExport.stripOptionPrefix;
      const stripTf = ExamApp.DocxExport.stripTfPrefix;
      const letters = ['A', 'B', 'C', 'D'];

      if (grouped.mcq.length > 0) {
        doc.p(`PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${grouped.mcq.length} câu)`, { bold: true, sizePt: 12, before: 80, after: 40 });
        grouped.mcq.forEach((q, idx) => {
          doc.richContent(q.content || '', `Câu ${idx + 1}. `, inlineBbtMap);
          if (includeTags) doc.p(formatTagText(q), { italic: true, sizePt: 10, before: 10, after: 20 });
          emitVisual(q);
          const cleanOpts = [0, 1, 2, 3].map(i => stripOpt((q.options || [])[i] || ''));
          const hasCodeOpt = cleanOpts.some(s => String(s).includes('```'));
          if (hasCodeOpt) {
            cleanOpts.forEach((opt, oi) => doc.richContent(opt, `${letters[oi]}. `, inlineBbtMap));
          } else {
            doc.table([4800, 4800], [
              [
                { prefixBold: 'A. ', text: cleanOpts[0] || '', sizePt: 12 },
                { prefixBold: 'B. ', text: cleanOpts[1] || '', sizePt: 12 }
              ],
              [
                { prefixBold: 'C. ', text: cleanOpts[2] || '', sizePt: 12 },
                { prefixBold: 'D. ', text: cleanOpts[3] || '', sizePt: 12 }
              ]
            ], { noBorder: true, sizePt: 12 });
          }
          if (includeAnswers && q.answer) {
            doc.p(String(q.answer).toUpperCase(), { prefixBold: 'Đáp án đúng: ', bold: true, sizePt: 11.5, before: 15, after: 20 });
          }
          if (includeSolutions && q.solution) {
            doc.richContent(q.solution, 'Lời giải: ', inlineBbtMap);
          }
        });
      }

      if (grouped.tf.length > 0) {
        doc.p(`PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${grouped.tf.length} câu)`, { bold: true, sizePt: 12, before: 100, after: 40 });
        grouped.tf.forEach((q, idx) => {
          doc.richContent(q.content || '', `Câu ${idx + 1}. `, inlineBbtMap);
          if (includeTags) doc.p(formatTagText(q), { italic: true, sizePt: 10, before: 10, after: 20 });
          emitVisual(q);
          (q.tfItems || []).forEach((it, ii) => {
            const ch = String.fromCharCode(97 + ii);
            const ansSuffix = includeAnswers ? ` [${it.correct ? 'Đúng' : 'Sai'}]` : '';
            doc.p(`${stripTf(it.text)}${ansSuffix}`, { prefixBold: `${ch}) `, sizePt: 12, before: 15, after: 15 });
          });
          if (includeAnswers && Array.isArray(q.tfItems)) {
            const codeAns = q.tfItems.map((it, ii) => `${String.fromCharCode(97 + ii)}-${it.correct ? 'Đúng' : 'Sai'}`).join(' · ');
            doc.p(codeAns, { prefixBold: 'Đáp án: ', sizePt: 11.5, before: 15, after: 20 });
          }
          if (includeSolutions && q.solution) {
            doc.richContent(q.solution, 'Lời giải: ', inlineBbtMap);
          }
        });
      }

      if (grouped.short.length > 0) {
        doc.p(`PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${grouped.short.length} câu)`, { bold: true, sizePt: 12, before: 100, after: 40 });
        grouped.short.forEach((q, idx) => {
          doc.richContent(q.content || '', `Câu ${idx + 1}. `, inlineBbtMap);
          if (includeTags) doc.p(formatTagText(q), { italic: true, sizePt: 10, before: 10, after: 20 });
          emitVisual(q);
          if (includeAnswers && q.answer !== undefined && q.answer !== '') {
            doc.p(String(q.answer), { prefixBold: 'Đáp số: ', sizePt: 11.5, before: 15, after: 20 });
          }
          if (includeSolutions && q.solution) {
            doc.richContent(q.solution, 'Lời giải: ', inlineBbtMap);
          }
        });
      }

      if (grouped.essay.length > 0) {
        doc.p(`PHẦN ${partRom.essay || 'IV'}. Tự luận (${grouped.essay.length} câu)`, { bold: true, sizePt: 12, before: 100, after: 40 });
        grouped.essay.forEach((q, idx) => {
          doc.richContent(q.content || '', `Câu ${idx + 1}. `, inlineBbtMap);
          if (includeTags) doc.p(formatTagText(q), { italic: true, sizePt: 10, before: 10, after: 20 });
          emitVisual(q);
          if ((includeAnswers || includeSolutions) && Array.isArray(q.rubric) && q.rubric.length > 0) {
            doc.p('Hướng dẫn chấm & Thang điểm:', { bold: true, sizePt: 11.5, before: 20, after: 15 });
            q.rubric.forEach(rb => {
              doc.p(`${rb.step || ''} (${rb.point || 0.25}đ)`, { prefixBold: '• ', sizePt: 11.5, before: 10, after: 15 });
            });
          }
          if (includeSolutions && q.solution) {
            doc.richContent(q.solution, 'Lời giải: ', inlineBbtMap);
          }
        });
      }

      const estPages = Math.max(1, Math.ceil(list.length / 5));
      doc.setFooter(`Ngân hàng câu hỏi ${meta.groupLabel || 'Đa môn'}`, { showPageNumber: true, estPages });
      ExamApp.DocxExport.downloadBlob(doc.buildBlob(false), `${meta.fileSlug}.docx`);
      return `${meta.fileSlug}.docx`;
    } finally {
      if (storeSettings && prevFormulaMode !== undefined) {
        storeSettings.wordFormulaMode = prevFormulaMode;
      }
    }
  }

  // ==================== 2. XUẤT PDF (.pdf) ====================
  async function exportBankPdf(questions, opts) {
    const o = opts || {};
    const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
    if (list.length === 0) throw new Error('Không có câu hỏi nào trong phạm vi đã chọn để xuất PDF.');
    if (!ExamApp.PdfExport || !ExamApp.PdfExport.isSupported || !ExamApp.PdfExport.isSupported()) {
      throw new Error('Thư viện tạo PDF (html2canvas) chưa sẵn sàng. Thầy vui lòng kiểm tra kết nối mạng hoặc dùng In bản PDF / Xuất Word.');
    }

    const meta = buildScopeMeta(list, o.scope);
    const includeAnswers = o.includeAnswers !== false;
    const includeSolutions = o.includeSolutions !== false;
    const includeTags = o.includeTags !== false;
    const grouped = groupQuestionsByType(list);
    const partRom = getActiveRomans(grouped);
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const stripOpt = ExamApp.DocxExport.stripOptionPrefix;
    const stripTf = ExamApp.DocxExport.stripTfPrefix;
    const letters = ['A', 'B', 'C', 'D'];

    const renderVis = (q) => {
      const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
        ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
        : (q && q.svg || '');
      if (safeSvg) {
        return `<div class="svg-holder${safeSvg.includes('data-kind="bbt"') ? ' bbt-holder' : ''}" style="margin:6px 0;text-align:center;">${safeSvg}</div>`;
      }
      return q && q.imageDataUrl
        ? `<div class="svg-holder" style="margin:6px 0;text-align:center;"><img src="${q.imageDataUrl}" style="max-height:190px;max-width:95%;"></div>`
        : '';
    };

    const renderTag = (q) => includeTags
      ? `<div style="font-size:9.5pt;color:#475569;font-style:italic;margin:2px 0 4px;">${esc(formatTagText(q))}</div>`
      : '';

    const partsHtml = [];
    if (grouped.mcq.length > 0) {
      partsHtml.push(`<div class="exam-section-title" style="margin-top:10px;font-weight:700;">PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${grouped.mcq.length} câu)</div>`);
      grouped.mcq.forEach((q, idx) => {
        const cleanOpts = [0, 1, 2, 3].map(i => stripOpt((q.options || [])[i] || ''));
        const hasCode = cleanOpts.some(s => String(s).includes('```'));
        partsHtml.push(`
          <div style="margin:8px 0 10px;">
            <div><strong>Câu ${idx + 1}.</strong> ${renderRich(q.content || '')}</div>
            ${renderTag(q)}
            ${renderVis(q)}
            <div style="display:grid;grid-template-columns:${hasCode ? '1fr' : '1fr 1fr'};gap:4px 18px;margin-top:4px;margin-left:10px;">
              ${letters.map((ltr, i) => `<div><strong>${ltr}.</strong> ${renderRich(cleanOpts[i])}</div>`).join('')}
            </div>
            ${includeAnswers && q.answer ? `<div style="margin-top:4px;font-size:10.5pt;color:#15803d;"><strong>Đáp án đúng: ${esc(String(q.answer).toUpperCase())}</strong></div>` : ''}
            ${includeSolutions && q.solution ? `<div style="margin-top:3px;font-size:10.5pt;color:#1e293b;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : ''}
          </div>
        `);
      });
    }

    if (grouped.tf.length > 0) {
      partsHtml.push(`<div class="exam-section-title" style="margin-top:12px;font-weight:700;">PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${grouped.tf.length} câu)</div>`);
      grouped.tf.forEach((q, idx) => {
        partsHtml.push(`
          <div style="margin:8px 0 10px;">
            <div><strong>Câu ${idx + 1}.</strong> ${renderRich(q.content || '')}</div>
            ${renderTag(q)}
            ${renderVis(q)}
            <div style="margin-left:14px;margin-top:4px;">
              ${(q.tfItems || []).map((it, ii) => {
                const ch = String.fromCharCode(97 + ii);
                const badge = includeAnswers ? ` <strong style="color:${it.correct ? '#15803d' : '#b91c1c'};">[${it.correct ? 'Đúng' : 'Sai'}]</strong>` : '';
                return `<div style="margin:2px 0;"><strong>${ch})</strong> ${renderRich(stripTf(it.text))}${badge}</div>`;
              }).join('')}
            </div>
            ${includeSolutions && q.solution ? `<div style="margin-top:3px;font-size:10.5pt;color:#1e293b;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : ''}
          </div>
        `);
      });
    }

    if (grouped.short.length > 0) {
      partsHtml.push(`<div class="exam-section-title" style="margin-top:12px;font-weight:700;">PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${grouped.short.length} câu)</div>`);
      grouped.short.forEach((q, idx) => {
        partsHtml.push(`
          <div style="margin:8px 0 10px;">
            <div><strong>Câu ${idx + 1}.</strong> ${renderRich(q.content || '')}</div>
            ${renderTag(q)}
            ${renderVis(q)}
            ${includeAnswers && q.answer !== undefined && q.answer !== '' ? `<div style="margin-top:4px;font-size:10.5pt;color:#15803d;"><strong>Đáp số:</strong> ${renderRich(String(q.answer))}</div>` : ''}
            ${includeSolutions && q.solution ? `<div style="margin-top:3px;font-size:10.5pt;color:#1e293b;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : ''}
          </div>
        `);
      });
    }

    if (grouped.essay.length > 0) {
      partsHtml.push(`<div class="exam-section-title" style="margin-top:12px;font-weight:700;">PHẦN ${partRom.essay || 'IV'}. Tự luận (${grouped.essay.length} câu)</div>`);
      grouped.essay.forEach((q, idx) => {
        const rbHtml = (includeAnswers || includeSolutions) && Array.isArray(q.rubric) && q.rubric.length > 0
          ? `<div style="margin-top:4px;font-size:10.5pt;"><strong>Hướng dẫn chấm:</strong><ul style="margin:2px 0 0 18px;padding:0;">${q.rubric.map(r => `<li>${renderRich(r.step || '')} <strong>(${r.point || 0.25}đ)</strong></li>`).join('')}</ul></div>`
          : '';
        partsHtml.push(`
          <div style="margin:8px 0 10px;">
            <div><strong>Câu ${idx + 1}.</strong> ${renderRich(q.content || '')}</div>
            ${renderTag(q)}
            ${renderVis(q)}
            ${rbHtml}
            ${includeSolutions && q.solution ? `<div style="margin-top:3px;font-size:10.5pt;color:#1e293b;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : ''}
          </div>
        `);
      });
    }

    const sheetHtml = `
      <div class="a4-paper" style="padding:14mm 14mm 14mm 20mm;font-family:'Times New Roman',Times,serif;font-size:11.5pt;line-height:1.42;color:#000;background:#fff;">
        <div style="text-align:center;font-weight:400;font-size:11pt;">SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH</div>
        <div style="text-align:center;font-weight:700;font-size:11pt;margin-bottom:6px;">TRƯỜNG PTDTNT TỈNH TÂY NINH – ${esc(meta.groupLabel || 'CÁC TỔ CHUYÊN MÔN')}</div>
        <div style="text-align:center;font-weight:700;font-size:13.5pt;">${esc(meta.title)}</div>
        <div style="text-align:center;font-style:italic;font-size:10.5pt;margin-bottom:10px;border-bottom:1px solid #94a3b8;padding-bottom:6px;">${esc(meta.subtitle)}</div>
        ${partsHtml.join('')}
      </div>
    `;

    const bytes = await ExamApp.PdfExport.renderHtmlToPdfBytes(sheetHtml, {
      landscape: false,
      footerLeft: `Ngân hàng câu hỏi ${meta.groupLabel || 'Đa môn'}`,
      showPageNumber: true
    });
    if (!bytes) throw new Error('Không thể khởi tạo PDF.');
    const blob = new Blob([bytes], { type: 'application/pdf' });
    ExamApp.DocxExport.downloadBlob(blob, `${meta.fileSlug}.pdf`);
    return `${meta.fileSlug}.pdf`;
  }

  async function exportBankTemplatePdf(subject, grade) {
    if (!ExamApp.PdfExport || !ExamApp.PdfExport.isSupported || !ExamApp.PdfExport.isSupported()) {
      throw new Error('Thư viện tạo PDF (html2canvas) chưa sẵn sàng. Thầy vui lòng kiểm tra kết nối mạng.');
    }
    const tpl = ExamApp.DocxExport.getBankImportTemplateData(subject, grade);
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;

    const partNames = [
      'PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.',
      'PHẦN II. Câu trắc nghiệm đúng sai.',
      'PHẦN III. Câu trắc nghiệm trả lời ngắn.',
      'PHẦN IV. Tự luận.'
    ];
    const letters = ['A', 'B', 'C', 'D'];
    const rulesHtml = tpl.rules.map((r, i) => `<li style="margin:2px 0;">${i + 1}. ${esc(r)}</li>`).join('');
    const sectionsHtml = tpl.sections.map((sec, sIdx) => {
      const qHtml = sec.questions.map(q => {
        let body = '';
        if (q.type === 'mcq') {
          const correctLetter = String(q.answer || 'A').toUpperCase();
          body = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 18px;margin:4px 0 0 8px;">${[0, 1, 2, 3].map(oi => {
            const rawOpt = String(q.options[oi] || '').replace(/^\*?[A-D]\.\s*/, '').trim();
            const isAns = letters[oi] === correctLetter;
            const ltrStyle = isAns
              ? 'color:#dc2626;font-weight:700;text-decoration:underline;'
              : 'color:#1d4ed8;font-weight:700;';
            return `<div style="margin:2px 0;"><span style="${ltrStyle}">${letters[oi]}.</span> ${renderRich(rawOpt)}</div>`;
          }).join('')}</div>`;
          body += `<div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div>`;
          body += `<div style="margin-top:2px;">Chọn ${esc(correctLetter)}</div>`;
          if (q.solution) body += `<div style="margin-top:2px;">${renderRich(q.solution)}</div>`;
        } else if (q.type === 'tf') {
          body = `<div style="margin:4px 0 0 12px;">${q.tfLines.map(it =>
            `<div style="margin:2px 0;"><span style="color:${it.correct ? '#dc2626;text-decoration:underline' : '#1d4ed8'};font-weight:700;">${esc(it.prefix)}</span>${renderRich(it.text)}</div>`
          ).join('')}</div>`;
          if (q.solution) body += `<div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div><div>${renderRich(q.solution)}</div>`;
        } else if (q.type === 'short') {
          body = q.answerLine ? `<div style="margin:4px 0 0 12px;font-weight:700;color:#dc2626;">${esc(q.answerLine)}</div>` : '';
          if (q.solution) body += `<div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div><div>${renderRich(q.solution)}</div>`;
        } else if (q.solution) {
          body = `<div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div><div>${renderRich(q.solution)}</div>`;
        }
        return `<div style="margin:7px 0 9px;">
          <div><strong style="color:#7030a0;">Câu ${q.num}. ${esc(q.levelTag)}</strong> ${renderRich(q.content)}</div>
          ${body}
        </div>`;
      }).join('');
      return `<div style="margin-top:10px;font-weight:700;font-size:11.5pt;color:#1d4ed8;">${esc(partNames[sIdx] || sec.header)}</div>${qHtml}`;
    }).join('');

    const sheetHtml = `
      <div class="a4-paper" style="padding:14mm 14mm 14mm 20mm;font-family:'Times New Roman',Times,serif;font-size:11.5pt;line-height:1.42;color:#000;background:#fff;">
        <div style="display:grid;grid-template-columns:1.15fr 0.85fr;gap:12px;text-align:center;font-weight:700;font-size:11pt;margin-bottom:6px;">
          <div>
            <div style="font-weight:400;">SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH</div>
            <div>TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH</div>
          </div>
          <div>
            <div>MẪU NHẬP NGÂN HÀNG CÂU HỎI</div>
            <div>Môn học: ${esc(tpl.subjLabel)} ${tpl.grade}</div>
            <div>Mã đề: 001</div>
          </div>
        </div>
        <div style="margin-bottom:6px;font-size:10.5pt;">Họ tên HS: ........................................................................  Số báo danh: ..............................</div>
        <div style="background:#eff6ff;border:1px solid #93c5fd;padding:8px 10px;margin-bottom:10px;font-size:10pt;">
          <div style="font-weight:700;color:#1e3a8a;margin-bottom:3px;">QUY ƯỚC NHẬP NGÂN HÀNG WORD / PDF CHUẨN GIÁO VIÊN:</div>
          <ul style="margin:0 0 0 12px;padding:0;list-style:none;">${rulesHtml}</ul>
        </div>
        ${sectionsHtml}
        <div style="text-align:center;font-weight:700;margin-top:14px;">------HẾT------</div>
      </div>
    `;

    const bytes = await ExamApp.PdfExport.renderHtmlToPdfBytes(sheetHtml, {
      landscape: false,
      footerLeft: 'Mã đề 001',
      showPageNumber: true
    });
    if (!bytes) throw new Error('Không thể khởi tạo file PDF mẫu.');
    const filename = `Mau_Nhap_NganHangCauHoi_${tpl.subjSlug}_Lop${tpl.grade}.pdf`;
    ExamApp.DocxExport.downloadBlob(new Blob([bytes], { type: 'application/pdf' }), filename);
    return filename;
  }

  // ==================== 3. XUẤT LATEX (.tex) ====================
  function escapeTexOutsideMath(str) {
    const s = String(str || '');
    const tokens = s.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g);
    return tokens.map((tok, idx) => {
      if (idx % 2 === 1) return tok;
      return tok
        .replace(/\\/g, '\\textbackslash{}')
        .replace(/([%&#_{}])/g, '\\$1')
        .replace(/\^/g, '\\^{}')
        .replace(/~/g, '\\~{}');
    }).join('');
  }

  function convertMarkdownTableToLatex(lines) {
    const parseRow = (ExamApp.MathRenderer && ExamApp.MathRenderer.parseMarkdownPipeRow)
      ? ExamApp.MathRenderer.parseMarkdownPipeRow
      : ((ln) => ln.replace(/^\s*\||\|\s*$/g, '').split('|').map(c => c.trim()));
    const isSep = (ln) => /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?:\s*:?-{2,}:?\s*\|?)?\s*$/.test(ln);
    const parsed = lines.map(parseRow);
    const hasSep = lines.length >= 2 && isSep(lines[1]);
    const rows = hasSep ? [parsed[0], ...parsed.slice(2)] : parsed;
    const colCnt = Math.max(1, (rows[0] || []).length);
    const spec = '|' + Array(colCnt).fill('c').join('|') + '|';
    const body = rows.map(r => {
      const cells = Array.from({ length: colCnt }, (_, i) => escapeTexOutsideMath(r[i] || ''));
      return cells.join(' & ') + ' \\\\ \\hline';
    }).join('\n');
    return `\\begin{center}\n\\begin{tabular}{${spec}}\n\\hline\n${body}\n\\end{tabular}\n\\end{center}`;
  }

  function richTextToLatex(rawText) {
    const repaired = (ExamApp.MathRenderer && ExamApp.MathRenderer.repairCorruptedLatex)
      ? ExamApp.MathRenderer.repairCorruptedLatex(String(rawText || ''))
      : String(rawText || '');
    const segments = repaired.split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
    const out = [];
    segments.forEach(seg => {
      if (!seg) return;
      const mCode = seg.match(/^```([a-zA-Z0-9]*)\n([\s\S]*?)```$/);
      if (mCode) {
        const lang = mCode[1] || 'Python';
        out.push(`\\begin{lstlisting}[language=${lang}]\n${mCode[2].replace(/\n$/, '')}\n\\end{lstlisting}`);
        return;
      }
      const chunks = (ExamApp.MathRenderer && ExamApp.MathRenderer.splitContentAndLatexTables)
        ? ExamApp.MathRenderer.splitContentAndLatexTables(seg)
        : [{ type: 'text', value: seg }];
      chunks.forEach(ch => {
        if (ch.type === 'table' && ch.rawLatex) {
          out.push(`\\begin{center}\n${ch.rawLatex}\n\\end{center}`);
          return;
        }
        const hasOuterPipe = (ExamApp.MathRenderer && ExamApp.MathRenderer.hasPipeOutsideMath)
          ? ExamApp.MathRenderer.hasPipeOutsideMath
          : ((ln) => /\|/.test(String(ln || '').replace(/\$\$[^$\n]*\$\$|\$[^$\n]*\$/g, '')));
        const lines = String(ch.value || '').split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (hasOuterPipe(lines[i])) {
            const tblLines = [];
            let j = i;
            while (j < lines.length && hasOuterPipe(lines[j]) && lines[j].trim().length > 0) {
              tblLines.push(lines[j]);
              j++;
            }
            if (tblLines.length >= 2) {
              out.push(convertMarkdownTableToLatex(tblLines));
              i = j - 1;
              continue;
            }
          }
          const ln = lines[i].trim();
          if (ln) out.push(escapeTexOutsideMath(ln));
        }
      });
    });
    return out.join('\n\n');
  }

  function exportBankTex(questions, opts) {
    const o = opts || {};
    const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
    if (list.length === 0) throw new Error('Không có câu hỏi nào trong phạm vi đã chọn để xuất LaTeX.');

    const meta = buildScopeMeta(list, o.scope);
    const includeAnswers = o.includeAnswers !== false;
    const includeSolutions = o.includeSolutions !== false;
    const includeTags = o.includeTags !== false;
    const grouped = groupQuestionsByType(list);
    const partRom = getActiveRomans(grouped);
    const stripOpt = ExamApp.DocxExport.stripOptionPrefix;
    const stripTf = ExamApp.DocxExport.stripTfPrefix;
    const letters = ['A', 'B', 'C', 'D'];

    const lines = [
      '% !TEX encoding = UTF-8 Unicode',
      '\\documentclass[12pt,a4paper]{article}',
      '\\usepackage[utf8]{inputenc}',
      '\\usepackage[vietnamese]{babel}',
      '\\usepackage{amsmath,amssymb,amsthm,geometry,enumitem,array,booktabs,xcolor,listings}',
      '\\geometry{top=1.8cm,bottom=1.8cm,left=2.0cm,right=1.5cm}',
      '\\lstset{basicstyle=\\ttfamily\\small,breaklines=true,frame=single,backgroundcolor=\\color{gray!10}}',
      '',
      '\\begin{document}',
      '\\begin{center}',
      '  SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH\\\\',
      '  {\\bfseries TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH -- TỔ TOÁN -- TIN}\\\\[4pt]',
      `  {\\Large\\bfseries ${escapeTexOutsideMath(meta.title)}}\\\\[3pt]`,
      `  {\\itshape ${escapeTexOutsideMath(meta.subtitle)}}`,
      '\\end{center}',
      '\\vspace{6pt}',
      ''
    ];

    const emitVisualComment = (q) => {
      const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
        ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
        : (q && q.svg || '');
      if (safeSvg && safeSvg.includes('data-kind="bbt"')) {
        lines.push('\\noindent{\\itshape [Xem Bảng biến thiên đính kèm trong bản Word/PDF]}');
      } else if (safeSvg) {
        lines.push('\\noindent{\\itshape [Xem Đồ thị hàm số SVG đính kèm trong bản Word/PDF]}');
      } else if (q && q.imageDataUrl) {
        lines.push('\\noindent{\\itshape [Xem Hình ảnh minh họa đính kèm trong bản Word/PDF]}');
      }
    };

    if (grouped.mcq.length > 0) {
      lines.push(`\\section*{PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${grouped.mcq.length} câu)}`);
      grouped.mcq.forEach((q, idx) => {
        lines.push(`\\noindent\\textbf{Câu ${idx + 1}.} ${richTextToLatex(q.content || '')}`);
        if (includeTags) lines.push(`\\\\{\\small\\itshape ${escapeTexOutsideMath(formatTagText(q))}}`);
        emitVisualComment(q);
        const cleanOpts = [0, 1, 2, 3].map(i => stripOpt((q.options || [])[i] || ''));
        lines.push('\\begin{enumerate}[label=\\textbf{\\Alph*.}, leftmargin=1.8em, itemsep=2pt]');
        cleanOpts.forEach((opt, i) => lines.push(`  \\item ${richTextToLatex(opt)}${includeAnswers && String(q.answer || '').toUpperCase() === letters[i] ? ' \\;\\textbf{[ĐÁP ÁN ĐÚNG]}' : ''}`));
        lines.push('\\end{enumerate}');
        if (includeAnswers && q.answer) lines.push(`\\noindent\\textbf{Đáp án đúng:} ${escapeTexOutsideMath(String(q.answer).toUpperCase())}\\\\`);
        if (includeSolutions && q.solution) lines.push(`\\noindent\\textbf{Lời giải:} ${richTextToLatex(q.solution)}\\\\`);
        lines.push('');
      });
    }

    if (grouped.tf.length > 0) {
      lines.push(`\\section*{PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${grouped.tf.length} câu)}`);
      grouped.tf.forEach((q, idx) => {
        lines.push(`\\noindent\\textbf{Câu ${idx + 1}.} ${richTextToLatex(q.content || '')}`);
        if (includeTags) lines.push(`\\\\{\\small\\itshape ${escapeTexOutsideMath(formatTagText(q))}}`);
        emitVisualComment(q);
        lines.push('\\begin{enumerate}[label=\\textbf{\\alph*)}, leftmargin=1.8em, itemsep=2pt]');
        (q.tfItems || []).forEach(it => {
          const suffix = includeAnswers ? ` \\;\\textbf{[${it.correct ? 'Đúng' : 'Sai'}]}` : '';
          lines.push(`  \\item ${richTextToLatex(stripTf(it.text || ''))}${suffix}`);
        });
        lines.push('\\end{enumerate}');
        if (includeSolutions && q.solution) lines.push(`\\noindent\\textbf{Lời giải:} ${richTextToLatex(q.solution)}\\\\`);
        lines.push('');
      });
    }

    if (grouped.short.length > 0) {
      lines.push(`\\section*{PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${grouped.short.length} câu)}`);
      grouped.short.forEach((q, idx) => {
        lines.push(`\\noindent\\textbf{Câu ${idx + 1}.} ${richTextToLatex(q.content || '')}`);
        if (includeTags) lines.push(`\\\\{\\small\\itshape ${escapeTexOutsideMath(formatTagText(q))}}`);
        emitVisualComment(q);
        if (includeAnswers && q.answer !== undefined && q.answer !== '') {
          lines.push(`\\\\\\noindent\\textbf{Đáp số:} ${richTextToLatex(String(q.answer))}`);
        }
        if (includeSolutions && q.solution) lines.push(`\\\\\\noindent\\textbf{Lời giải:} ${richTextToLatex(q.solution)}`);
        lines.push('');
      });
    }

    if (grouped.essay.length > 0) {
      lines.push(`\\section*{PHẦN ${partRom.essay || 'IV'}. Tự luận (${grouped.essay.length} câu)}`);
      grouped.essay.forEach((q, idx) => {
        lines.push(`\\noindent\\textbf{Câu ${idx + 1}.} ${richTextToLatex(q.content || '')}`);
        if (includeTags) lines.push(`\\\\{\\small\\itshape ${escapeTexOutsideMath(formatTagText(q))}}`);
        emitVisualComment(q);
        if ((includeAnswers || includeSolutions) && Array.isArray(q.rubric) && q.rubric.length > 0) {
          lines.push('\\noindent\\textbf{Hướng dẫn chấm:}');
          lines.push('\\begin{itemize}[leftmargin=1.8em, itemsep=2pt]');
          q.rubric.forEach(rb => lines.push(`  \\item ${richTextToLatex(rb.step || '')} \\textbf{(${rb.point || 0.25} điểm)}`));
          lines.push('\\end{itemize}');
        }
        if (includeSolutions && q.solution) lines.push(`\\noindent\\textbf{Lời giải:} ${richTextToLatex(q.solution)}\\\\`);
        lines.push('');
      });
    }

    lines.push('\\end{document}');
    const texStr = lines.join('\n');
    const blob = new Blob([texStr], { type: 'application/x-tex;charset=utf-8' });
    ExamApp.DocxExport.downloadBlob(blob, `${meta.fileSlug}.tex`);
    return `${meta.fileSlug}.tex`;
  }

  // ==================== 4. XUẤT JSON (.json) ====================
  function exportBankJson(questions, opts) {
    const o = opts || {};
    const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
    if (list.length === 0) throw new Error('Không có câu hỏi nào trong phạm vi đã chọn để xuất JSON.');
    const meta = buildScopeMeta(list, o.scope);
    const jsonStr = ExamApp.Store.exportBankJson(list);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    ExamApp.DocxExport.downloadBlob(blob, `${meta.fileSlug}.json`);
    return `${meta.fileSlug}.json`;
  }

  ExamApp.BankExport = {
    resolveCurriculumMeta,
    buildScopeMeta,
    exportBankDocx,
    exportBankPdf,
    exportBankTemplatePdf,
    exportBankTex,
    exportBankJson
  };
})();
