window.ExamApp = window.ExamApp || {};

(function () {
  function isSupported() {
    return typeof window.html2canvas === 'function';
  }

  function dataUrlToUint8(dataUrl) {
    const base64 = String(dataUrl || '').split(',')[1] || '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function buildPdfUint8FromJpegPages(pages) {
    const encoder = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const pushBytes = (u8) => {
      chunks.push(u8);
      offset += u8.length;
    };
    const pushStr = (str) => pushBytes(encoder.encode(str));

    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    const offsets = [0]; // obj 0 free entry
    const totalObjs = 2 + pages.length * 3;
    const kidRefs = pages.map((_, idx) => `${3 + idx * 3} 0 R`).join(' ');

    offsets[1] = offset;
    pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    offsets[2] = offset;
    pushStr(`2 0 obj\n<< /Type /Pages /Kids [ ${kidRefs} ] /Count ${pages.length} >>\nendobj\n`);

    pages.forEach((pg, idx) => {
      const pageObjId = 3 + idx * 3;
      const contentObjId = 4 + idx * 3;
      const imgObjId = 5 + idx * 3;
      const W = pg.widthPt.toFixed(2);
      const H = pg.heightPt.toFixed(2);
      const scale = Math.min(pg.widthPt / pg.pxW, pg.heightPt / pg.pxH);
      const drawW = (pg.pxW * scale).toFixed(2);
      const drawH = (pg.pxH * scale).toFixed(2);
      const drawX = ((pg.widthPt - pg.pxW * scale) / 2).toFixed(2);
      const drawY = (pg.heightPt - pg.pxH * scale).toFixed(2);

      offsets[pageObjId] = offset;
      pushStr(`${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im1 ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`);

      const contentStream = `q\n${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm\n/Im1 Do\nQ\n`;
      const contentBytes = encoder.encode(contentStream);
      offsets[contentObjId] = offset;
      pushStr(`${contentObjId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
      pushBytes(contentBytes);
      pushStr('endstream\nendobj\n');

      offsets[imgObjId] = offset;
      pushStr(`${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.pxW} /Height ${pg.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`);
      pushBytes(pg.jpegBytes);
      pushStr('\nendstream\nendobj\n');
    });

    const xrefOffset = offset;
    pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
    for (let i = 1; i <= totalObjs; i++) {
      pushStr(String(offsets[i] || 0).padStart(10, '0') + ' 00000 n \n');
    }
    pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    const totalLen = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(totalLen);
    let pos = 0;
    chunks.forEach(c => {
      out.set(c, pos);
      pos += c.length;
    });
    return out;
  }

  function findCleanCutY(ctx, canvasW, startY, targetEndY) {
    const minSearchY = Math.max(startY + 200, targetEndY - 120);
    const scanH = targetEndY - minSearchY;
    if (scanH <= 4) return targetEndY;
    const imgData = ctx.getImageData(0, minSearchY, canvasW, scanH).data;
    const stride = canvasW * 4;
    for (let row = scanH - 1; row >= 0; row--) {
      let allWhite = true;
      const rowBase = row * stride;
      for (let x = 0; x < canvasW; x += 3) {
        const p = rowBase + x * 4;
        if (imgData[p] < 246 || imgData[p + 1] < 246 || imgData[p + 2] < 246) {
          allWhite = false;
          break;
        }
      }
      if (allWhite) return minSearchY + row;
    }
    return targetEndY;
  }

  async function rasterizeSvgsInHost(host) {
    if (!ExamApp.GraphBuilder || typeof ExamApp.GraphBuilder.svgToPngDataUrl !== 'function') return;
    const svgs = Array.from(host.querySelectorAll('svg'));
    for (const svg of svgs) {
      if (svg.closest('.katex')) continue;
      const isBbt = svg.getAttribute('data-kind') === 'bbt' || Boolean(svg.closest('.bbt-holder'));
      const w = Number(svg.getAttribute('width')) || Math.round(svg.getBoundingClientRect().width) || (isBbt ? 440 : 360);
      const h = Number(svg.getAttribute('height')) || Math.round(svg.getBoundingClientRect().height) || (isBbt ? 176 : 270);
      try {
        const pngUrl = await ExamApp.GraphBuilder.svgToPngDataUrl(svg.outerHTML, w, h);
        if (pngUrl) {
          const img = document.createElement('img');
          img.src = pngUrl;
          img.style.width = `${Math.min(isBbt ? 460 : 300, w)}px`;
          img.style.height = 'auto';
          img.style.display = 'inline-block';
          svg.parentNode.replaceChild(img, svg);
        }
      } catch (e) {}
    }
  }

  async function renderHtmlToPdfBytes(innerHtml, opts) {
    if (!isSupported()) return null;
    const o = opts || {};
    const landscape = Boolean(o.landscape);
    const pageCssW = landscape ? 1122 : 794;
    const pagePtW = landscape ? 841.89 : 595.28;
    const pagePtH = landscape ? 595.28 : 841.89;

    const host = document.createElement('div');
    host.style.cssText = [
      'position:fixed',
      'left:-14000px',
      'top:0',
      `width:${pageCssW}px`,
      'background:#ffffff',
      'color:#000000',
      "font-family:'Times New Roman',Times,serif",
      'z-index:-1',
      'box-sizing:border-box'
    ].join(';');
    host.innerHTML = innerHtml;
    document.body.appendChild(host);

    try {
      const a4 = host.querySelector('.a4-paper');
      if (a4) {
        a4.style.border = 'none';
        a4.style.boxShadow = 'none';
        a4.style.maxWidth = '100%';
        a4.style.margin = '0';
      }
      host.querySelectorAll('.exam-footer-bar').forEach(el => el.remove());
      await rasterizeSvgsInHost(host);
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready.catch(() => {});
      }

      const renderScale = 1.5;
      const computeSlices = (srcCanvas) => {
        const ctx = srcCanvas.getContext('2d');
        const fullPagePxH = Math.floor(srcCanvas.width * (pagePtH / pagePtW));
        const hasFooter = Boolean(o.footerLeft || o.showPageNumber);
        const footerBandPx = hasFooter ? Math.round(54 * renderScale) : 0;
        const out = [];
        let curY = 0;

        while (curY < srcCanvas.height) {
          const remaining = srcCanvas.height - curY;
          const topPadPx = out.length > 0 ? Math.round(28 * renderScale) : 0;
          const availH = Math.max(120, fullPagePxH - footerBandPx - topPadPx);
          let nextY = curY + Math.min(availH, remaining);
          if (remaining > availH) {
            nextY = findCleanCutY(ctx, srcCanvas.width, curY, nextY);
          }
          const sliceH = Math.max(10, nextY - curY);
          out.push({ curY, sliceH, topPadPx });
          curY = nextY;
        }
        return { slices: out, fullPagePxH, hasFooter };
      };

      let canvas = await window.html2canvas(host, {
        scale: renderScale,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: pageCssW
      });

      let sliced = computeSlices(canvas);
      const countEl = host.querySelector('.exam-page-count');
      if (countEl && sliced.slices.length > 0) {
        const actualPageStr = String(sliced.slices.length).padStart(2, '0');
        if (countEl.textContent.trim() !== actualPageStr) {
          countEl.textContent = actualPageStr;
          canvas = await window.html2canvas(host, {
            scale: renderScale,
            useCORS: true,
            backgroundColor: '#ffffff',
            logging: false,
            windowWidth: pageCssW
          });
          sliced = computeSlices(canvas);
        }
      }

      const { slices, fullPagePxH, hasFooter } = sliced;
      const totalPages = slices.length;
      if (o.outMeta && typeof o.outMeta === 'object') {
        o.outMeta.pageCount = totalPages;
      }
      const pages = slices.map((sl, idx) => {
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = fullPagePxH;
        const pctx = pageCanvas.getContext('2d');
        pctx.fillStyle = '#ffffff';
        pctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        pctx.drawImage(canvas, 0, sl.curY, canvas.width, sl.sliceH, 0, sl.topPadPx, canvas.width, sl.sliceH);

        if (hasFooter) {
          const leftX = Math.round((landscape ? 38 : 94) * renderScale);
          const rightX = pageCanvas.width - Math.round((landscape ? 38 : 56) * renderScale);
          const lineY = fullPagePxH - Math.round(36 * renderScale);
          const textY = lineY + Math.round(6 * renderScale);

          pctx.save();
          pctx.strokeStyle = '#595959';
          pctx.lineWidth = Math.max(1, Math.round(1.1 * renderScale));
          pctx.beginPath();
          pctx.moveTo(leftX, lineY);
          pctx.lineTo(rightX, lineY);
          pctx.stroke();

          pctx.fillStyle = '#595959';
          pctx.font = `${Math.round(14.7 * renderScale)}px "Times New Roman", Times, serif`;
          pctx.textBaseline = 'top';
          if (o.footerLeft) {
            pctx.textAlign = 'left';
            pctx.fillText(String(o.footerLeft), leftX, textY);
          }
          if (o.showPageNumber) {
            pctx.textAlign = 'right';
            pctx.fillText(`Trang ${idx + 1}/${totalPages}`, rightX, textY);
          }
          pctx.restore();
        }

        const jpegUrl = pageCanvas.toDataURL('image/jpeg', 0.90);
        return {
          widthPt: pagePtW,
          heightPt: pagePtH,
          pxW: pageCanvas.width,
          pxH: pageCanvas.height,
          jpegBytes: dataUrlToUint8(jpegUrl)
        };
      });

      return pages.length > 0 ? buildPdfUint8FromJpegPages(pages) : null;
    } finally {
      if (host.parentNode) host.parentNode.removeChild(host);
    }
  }

  function wrapPdfSheet(contentHtml, opts) {
    const o = opts || {};
    const pad = o.landscape ? '12mm 10mm' : '15mm 14mm 15mm 20mm';
    return `<div style="padding:${pad};background:#ffffff;color:#000000;font-family:'Times New Roman',Times,serif;font-size:11pt;line-height:1.38;">
      <style>
        .pdf-tbl { width:100%; border-collapse:collapse; font-size:9.2pt; margin-top:6px; }
        .pdf-tbl th, .pdf-tbl td { border:1px solid #000000; padding:4px 5px; vertical-align:middle; }
        .pdf-tbl th { background:#E8EEF7; font-weight:700; text-align:center; }
      </style>
      ${contentHtml}
    </div>`;
  }

  function buildMatrixPdfBytes(profile, opts) {
    ExamApp.Store.pruneInvalidMatrixRows(profile);
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const displayMode = ExamApp.Store.getState().settings.matrixDisplayMode || 'count';
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.matrixOrientation !== 'portrait');

    const rowEntries = (profile.matrixRows || []).map((row, idx) => ({ row, rs: stats.rowStats[idx] }));
    const nonZeroEntries = rowEntries.filter(e => e.rs && (e.rs.totalsByLevel.biet + e.rs.totalsByLevel.hieu + e.rs.totalsByLevel.vd) > 0);
    const matrixEntries = nonZeroEntries.length > 0 ? nonZeroEntries : rowEntries;

    const chapSpans = [];
    for (let i = 0; i < matrixEntries.length; i++) {
      if (i > 0 && matrixEntries[i].row.chapterName === matrixEntries[i - 1].row.chapterName) chapSpans.push(0);
      else {
        let span = 1;
        for (let j = i + 1; j < matrixEntries.length && matrixEntries[j].row.chapterName === matrixEntries[i].row.chapterName; j++) span++;
        chapSpans.push(span);
      }
    }

    let chapNum = 0;
    const rowsHtml = matrixEntries.map(({ row, rs }, idx) => {
      const span = chapSpans[idx];
      if (span > 0) chapNum++;
      const cellVal = (t, l) => {
        const c = (row.counts && row.counts[t] && row.counts[t][l]) || 0;
        if (!c) return '';
        return displayMode === 'numbering' ? esc((rs.cellNumbers[`${t}-${l}`] || []).join(', ')) : String(c);
      };
      return `<tr>
        ${span > 0 ? `<td rowspan="${span}" style="text-align:center;">${chapNum}</td>` : ''}
        ${span > 0 ? `<td rowspan="${span}" style="font-weight:700;">${esc(row.chapterName)}</td>` : ''}
        <td>${esc(row.unitName)}</td>
        <td style="text-align:center;">${cellVal('mcq', 'biet')}</td><td style="text-align:center;">${cellVal('mcq', 'hieu')}</td><td style="text-align:center;">${cellVal('mcq', 'vd')}</td>
        <td style="text-align:center;">${cellVal('tf', 'biet')}</td><td style="text-align:center;">${cellVal('tf', 'hieu')}</td><td style="text-align:center;">${cellVal('tf', 'vd')}</td>
        <td style="text-align:center;">${cellVal('short', 'biet')}</td><td style="text-align:center;">${cellVal('short', 'hieu')}</td><td style="text-align:center;">${cellVal('short', 'vd')}</td>
        <td style="text-align:center;">${cellVal('essay', 'biet')}</td><td style="text-align:center;">${cellVal('essay', 'hieu')}</td><td style="text-align:center;">${cellVal('essay', 'vd')}</td>
        <td style="text-align:center;font-weight:700;">${rs.totalsByLevel.biet || ''}</td>
        <td style="text-align:center;font-weight:700;">${rs.totalsByLevel.hieu || ''}</td>
        <td style="text-align:center;font-weight:700;">${rs.totalsByLevel.vd || ''}</td>
        <td style="text-align:center;font-weight:700;">${fmt(rs.percent)}%</td>
      </tr>`;
    }).join('');

    const cNum = (t, l) => stats.colCounts[`${t}-${l}`] ? String(stats.colCounts[`${t}-${l}`]) : '';
    const html = wrapPdfSheet(`
      <div style="font-weight:700;">Phụ lục I</div>
      <div style="text-align:center;font-weight:700;font-size:12.5pt;">MA TRẬN ${esc(m.examType.toUpperCase())}</div>
      <div style="text-align:center;font-weight:700;font-size:11.5pt;">MÔN HỌC: ${subjName}, LỚP ${m.grade}, NĂM HỌC ${esc(m.schoolYear)}</div>
      <div style="text-align:center;font-style:italic;font-size:10.5pt;margin-bottom:8px;">(${esc(m.referenceDoc)})</div>
      <table class="pdf-tbl">
        <thead>
          <tr>
            <th rowspan="4">TT</th>
            <th rowspan="4">Chủ đề/Chương</th>
            <th rowspan="4">Nội dung/đơn vị kiến thức</th>
            <th colspan="12">Mức độ đánh giá</th>
            <th colspan="3" rowspan="3">Tổng</th>
            <th rowspan="4">Tỉ lệ % điểm</th>
          </tr>
          <tr>
            <th colspan="9">Trắc nghiệm khách quan</th>
            <th colspan="3" rowspan="2">Tự luận</th>
          </tr>
          <tr>
            <th colspan="3">Nhiều lựa chọn</th>
            <th colspan="3">“Đúng – Sai”</th>
            <th colspan="3">Trả lời ngắn</th>
          </tr>
          <tr>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr style="background:#F1F5F9;font-weight:700;text-align:center;">
            <td colspan="3">Tổng số câu</td>
            <td>${cNum('mcq', 'biet')}</td><td>${cNum('mcq', 'hieu')}</td><td>${cNum('mcq', 'vd')}</td>
            <td>${cNum('tf', 'biet')}</td><td>${cNum('tf', 'hieu')}</td><td>${cNum('tf', 'vd')}</td>
            <td>${cNum('short', 'biet')}</td><td>${cNum('short', 'hieu')}</td><td>${cNum('short', 'vd')}</td>
            <td>${cNum('essay', 'biet')}</td><td>${cNum('essay', 'hieu')}</td><td>${cNum('essay', 'vd')}</td>
            <td>${stats.levelCounts.biet}</td><td>${stats.levelCounts.hieu}</td><td>${stats.levelCounts.vd}</td>
            <td></td>
          </tr>
          <tr style="background:#F1F5F9;font-weight:700;text-align:center;">
            <td colspan="3">Tổng số điểm</td>
            <td colspan="3">${fmt(stats.typePoints.mcq, 2)}</td>
            <td colspan="3">${fmt(stats.typePoints.tf, 2)}</td>
            <td colspan="3">${fmt(stats.typePoints.short, 2)}</td>
            <td colspan="3">${fmt(stats.typePoints.essay, 2)}</td>
            <td>${fmt(stats.levelPoints.biet, 1)}</td><td>${fmt(stats.levelPoints.hieu, 1)}</td><td>${fmt(stats.levelPoints.vd, 1)}</td>
            <td>${fmt(stats.totalPoints, 1)}</td>
          </tr>
          <tr style="background:#F1F5F9;font-weight:700;text-align:center;">
            <td colspan="3">Tỉ lệ %</td>
            <td colspan="3">${fmt(stats.typePercents.mcq)}%</td>
            <td colspan="3">${fmt(stats.typePercents.tf)}%</td>
            <td colspan="3">${fmt(stats.typePercents.short)}%</td>
            <td colspan="3">${fmt(stats.typePercents.essay)}%</td>
            <td>${fmt(stats.levelPercents.biet)}%</td><td>${fmt(stats.levelPercents.hieu)}%</td><td>${fmt(stats.levelPercents.vd)}%</td>
            <td>100%</td>
          </tr>
        </tbody>
      </table>
      <div style="font-style:italic;font-size:9.5pt;margin-top:6px;">
        Ghi chú: Tổng điểm Đúng–Sai theo cấu trúc Tốt nghiệp THPT 2026 (${esc(ExamApp.Presets.getTfScoringText(m).examNote)}).
      </div>
    `, { landscape });

    return renderHtmlToPdfBytes(html, { landscape });
  }

  function buildSpecPdfBytes(profile, opts) {
    ExamApp.Store.pruneInvalidMatrixRows(profile);
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);
    const defaultComp = ExamApp.Presets.getDefaultCompCode(m.subject);
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.specOrientation !== 'portrait');

    const rowEntries = (profile.matrixRows || []).map((row, idx) => ({ row, rs: stats.rowStats[idx] }));
    const activeEntries = rowEntries.filter(e => e.rs && (e.rs.totalsByLevel.biet + e.rs.totalsByLevel.hieu + e.rs.totalsByLevel.vd) > 0);
    const specEntries = activeEntries.length > 0 ? activeEntries : rowEntries;

    const chapSpans = [];
    for (let i = 0; i < specEntries.length; i++) {
      if (i > 0 && specEntries[i].row.chapterName === specEntries[i - 1].row.chapterName) chapSpans.push(0);
      else {
        let span = 1;
        for (let j = i + 1; j < specEntries.length && specEntries[j].row.chapterName === specEntries[i].row.chapterName; j++) span++;
        chapSpans.push(span);
      }
    }

    let chapNum = 0;
    const rowsHtml = specEntries.map(({ row, rs }, idx) => {
      const span = chapSpans[idx];
      if (span > 0) chapNum++;
      const y = row.yccd || { biet: '', hieu: '', vd: '' };
      const yParts = [];
      if (rs.totalsByLevel.biet > 0 || y.biet) yParts.push(`<div><strong>* Biết:</strong> ${esc(y.biet || '(Chưa nhập YCCĐ)').replace(/\n/g, '<br>')}</div>`);
      if (rs.totalsByLevel.hieu > 0 || y.hieu) yParts.push(`<div><strong>* Hiểu:</strong> ${esc(y.hieu || '(Chưa nhập YCCĐ)').replace(/\n/g, '<br>')}</div>`);
      if (rs.totalsByLevel.vd > 0 || y.vd) yParts.push(`<div><strong>* Vận dụng:</strong> ${esc(y.vd || '(Chưa nhập YCCĐ)').replace(/\n/g, '<br>')}</div>`);

      const cellSpec = (t, l) => {
        const nums = rs.cellNumbers[`${t}-${l}`] || [];
        if (nums.length === 0) return '';
        const comp = (row.compCodes && row.compCodes[`${t}-${l}`]) || defaultComp;
        return `${esc(nums.join(', '))}<br>(${esc(comp)})`;
      };

      return `<tr>
        ${span > 0 ? `<td rowspan="${span}" style="text-align:center;">${chapNum}</td>` : ''}
        ${span > 0 ? `<td rowspan="${span}" style="font-weight:700;">${esc(row.chapterName)}</td>` : ''}
        <td>${esc(row.unitName)}</td>
        <td style="text-align:left;">${yParts.join('')}</td>
        <td style="text-align:center;">${cellSpec('mcq', 'biet')}</td><td style="text-align:center;">${cellSpec('mcq', 'hieu')}</td><td style="text-align:center;">${cellSpec('mcq', 'vd')}</td>
        <td style="text-align:center;">${cellSpec('tf', 'biet')}</td><td style="text-align:center;">${cellSpec('tf', 'hieu')}</td><td style="text-align:center;">${cellSpec('tf', 'vd')}</td>
        <td style="text-align:center;">${cellSpec('short', 'biet')}</td><td style="text-align:center;">${cellSpec('short', 'hieu')}</td><td style="text-align:center;">${cellSpec('short', 'vd')}</td>
        <td style="text-align:center;">${cellSpec('essay', 'biet')}</td><td style="text-align:center;">${cellSpec('essay', 'hieu')}</td><td style="text-align:center;">${cellSpec('essay', 'vd')}</td>
      </tr>`;
    }).join('');

    const cNum = (t, l) => stats.colCounts[`${t}-${l}`] ? String(stats.colCounts[`${t}-${l}`]) : '';
    const comps = ExamApp.Presets.getCompetenciesBySubject(m.subject);
    const note = comps.map(c => `${c.code}: ${c.name}`).join('; ');

    const html = wrapPdfSheet(`
      <div style="font-weight:700;">Phụ lục II</div>
      <div style="text-align:center;font-weight:700;font-size:12.5pt;">BẢNG ĐẶC TẢ ĐỀ ${esc(m.examType.toUpperCase())}</div>
      <div style="text-align:center;font-weight:700;font-size:11.5pt;">MÔN HỌC: ${subjName}, LỚP ${m.grade}, NĂM HỌC ${esc(m.schoolYear)}</div>
      <div style="text-align:center;font-style:italic;font-size:10.5pt;margin-bottom:8px;">(${esc(m.referenceDoc)})</div>
      <table class="pdf-tbl">
        <thead>
          <tr>
            <th rowspan="4">TT</th>
            <th rowspan="4">Chủ đề/Chương</th>
            <th rowspan="4">Nội dung/đơn vị kiến thức</th>
            <th rowspan="4" style="min-width:190px;">Yêu cầu cần đạt</th>
            <th colspan="12">Số câu hỏi ở các mức độ đánh giá</th>
          </tr>
          <tr>
            <th colspan="9">Trắc nghiệm khách quan</th>
            <th colspan="3" rowspan="2">Tự luận</th>
          </tr>
          <tr>
            <th colspan="3">Nhiều lựa chọn</th>
            <th colspan="3">“Đúng – Sai”</th>
            <th colspan="3">Trả lời ngắn</th>
          </tr>
          <tr>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
            <th>Biết</th><th>Hiểu</th><th>VD</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr style="background:#F1F5F9;font-weight:700;text-align:center;">
            <td colspan="4">Tổng số câu</td>
            <td>${cNum('mcq', 'biet')}</td><td>${cNum('mcq', 'hieu')}</td><td>${cNum('mcq', 'vd')}</td>
            <td>${cNum('tf', 'biet')}</td><td>${cNum('tf', 'hieu')}</td><td>${cNum('tf', 'vd')}</td>
            <td>${cNum('short', 'biet')}</td><td>${cNum('short', 'hieu')}</td><td>${cNum('short', 'vd')}</td>
            <td>${cNum('essay', 'biet')}</td><td>${cNum('essay', 'hieu')}</td><td>${cNum('essay', 'vd')}</td>
          </tr>
          <tr style="background:#F1F5F9;font-weight:700;text-align:center;">
            <td colspan="4">Tổng số điểm</td>
            <td colspan="3">${fmt(stats.typePoints.mcq, 1)}</td>
            <td colspan="3">${fmt(stats.typePoints.tf, 1)}</td>
            <td colspan="3">${fmt(stats.typePoints.short, 1)}</td>
            <td colspan="3">${fmt(stats.typePoints.essay, 1)}</td>
          </tr>
          <tr style="background:#F1F5F9;font-weight:700;text-align:center;">
            <td colspan="4">Tỉ lệ %</td>
            <td colspan="3">${fmt(stats.typePercents.mcq)}%</td>
            <td colspan="3">${fmt(stats.typePercents.tf)}%</td>
            <td colspan="3">${fmt(stats.typePercents.short)}%</td>
            <td colspan="3">${fmt(stats.typePercents.essay)}%</td>
          </tr>
        </tbody>
      </table>
      <div style="font-style:italic;font-size:9.5pt;margin-top:6px;">Ghi chú mã năng lực đặc thù: ${esc(note)}.</div>
    `, { landscape });

    return renderHtmlToPdfBytes(html, { landscape });
  }

  function buildExamPdfBytes(profile, examData, outMeta) {
    if (!ExamApp.UI || !ExamApp.UI.Exam || !ExamApp.UI.Exam.renderExamPaperHtml) return Promise.resolve(null);
    const html = ExamApp.UI.Exam.renderExamPaperHtml(profile, examData, { withSolutions: false });
    return renderHtmlToPdfBytes(html, {
      landscape: false,
      footerLeft: `Mã đề ${examData.code || 'GỐC'}`,
      showPageNumber: true,
      outMeta
    });
  }

  function buildAnswerKeyPdfBytes(profile, examList) {
    if (!ExamApp.UI || !ExamApp.UI.Exam || !ExamApp.UI.Exam.renderAnswerKeyPaperHtml) return Promise.resolve(null);
    const html = ExamApp.UI.Exam.renderAnswerKeyPaperHtml(profile, examList);
    return renderHtmlToPdfBytes(html, {
      landscape: false,
      footerLeft: 'Đáp án & Hướng dẫn chấm',
      showPageNumber: true
    });
  }

  function buildReviewMinutesPdfBytes(profile) {
    const m = profile.meta;
    const audit = ExamApp.Store.auditProfile(profile, ExamApp.Store.getState().questionBank);
    const subjName = ExamApp.Presets.getSubjectName(m.subject);
    const esc = ExamApp.MathRenderer.escapeHtml;

    const findingsHtml = audit.findings.map(f => {
      const icon = f.level === 'ok' ? '[ĐẠT]' : (f.level === 'warn' ? '[LƯU Ý]' : '[CẦN SỬA]');
      const legal = f.legalRef ? ` <em>[${esc(f.legalRef)}]</em>` : '';
      return `<div style="margin:3px 0;">&nbsp;&nbsp;<strong>${icon} (${esc(f.category)})${legal}:</strong> ${esc(f.message)}</div>`;
    }).join('');

    const html = wrapPdfSheet(`
      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
        <tr>
          <td style="width:47%;text-align:center;vertical-align:top;">
            <span style="font-weight:400;">${esc(m.school)}</span><br><strong style="font-weight:700;">${esc(m.group)}</strong>
          </td>
          <td style="width:53%;text-align:center;font-weight:700;vertical-align:top;">
            CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br>Độc lập - Tự do - Hạnh phúc
          </td>
        </tr>
      </table>
      <div style="text-align:center;font-weight:700;font-size:14pt;margin-bottom:4px;">BIÊN BẢN</div>
      <div style="text-align:center;font-weight:700;font-size:11.5pt;margin-bottom:4px;">Nhận xét, phản biện ma trận, bảng đặc tả, đề kiểm tra và hướng dẫn chấm</div>
      <div style="text-align:center;font-style:italic;font-size:11pt;margin-bottom:14px;">${esc(m.examType)} – Môn ${subjName} – Lớp ${m.grade} (Năm học ${esc(m.schoolYear)})</div>

      <p style="margin:4px 0;"><strong>1. Đơn vị chuyên môn:</strong> ${esc(m.group)} – ${esc(m.school)}</p>
      <p style="margin:4px 0;"><strong>2. Căn cứ đối chiếu:</strong> Chương trình GDPT 2018 (TT 32/2018/TT-BGDĐT ngày 26/12/2018, TT 13/2022/TT-BGDĐT ngày 03/08/2022), Thông tư 22/2021/TT-BGDĐT (20/07/2021), Công văn 7991/BGDĐT-GDTrH (17/12/2024), Công văn 1760/SGDĐT-GDTrH và Công văn 471/SGDĐT-GDPT Tây Ninh.</p>
      <p style="margin:8px 0 4px;"><strong>3. Kết quả kiểm định tự động cấu trúc và tính thống nhất bộ ba (Ma trận – Đặc tả – Đề gốc):</strong></p>
      ${findingsHtml}
      <p style="margin:10px 0 4px;"><strong>4. Ý kiến nhận xét bổ sung của Tổ/Nhóm phản biện:</strong></p>
      <p style="margin:4px 0;">- Về tính chính xác khoa học, diễn đạt câu hỏi, hình vẽ/mã nguồn: .......................................................................</p>
      <p style="margin:4px 0;">- Về sự bám sát YCCĐ (không vượt mức): ..........................................................................................................</p>
      <p style="margin:4px 0;">- Kết luận: .............................................................................................................................................................</p>

      <table style="width:100%;border-collapse:collapse;margin-top:20px;">
        <tr>
          <td style="width:50%;text-align:center;font-weight:700;vertical-align:top;">
            NGƯỜI BIÊN SOẠN<br><br><br><br>.............................................
          </td>
          <td style="width:50%;text-align:center;font-weight:700;vertical-align:top;">
            TỔ TRƯỞNG CHUYÊN MÔN / PHẢN BIỆN<br><br><br><br>Nguyễn Minh Trí
          </td>
        </tr>
      </table>
    `, { landscape: false });

    return renderHtmlToPdfBytes(html, { landscape: false });
  }

  ExamApp.PdfExport = {
    isSupported,
    renderHtmlToPdfBytes,
    buildMatrixPdfBytes,
    buildSpecPdfBytes,
    buildExamPdfBytes,
    buildAnswerKeyPdfBytes,
    buildReviewMinutesPdfBytes
  };
})();
