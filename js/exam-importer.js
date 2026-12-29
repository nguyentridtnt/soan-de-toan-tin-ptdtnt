window.ExamApp = window.ExamApp || {};

(function () {
  // ================= 1. PURE JS UNZIP (SUPPORTS STORED & DEFLATE) =================
  async function unzipEntries(arrayBuffer, matchFn) {
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);

    // Tìm End of Central Directory (0x06054b50) từ cuối file
    let eocdOffset = -1;
    const minSearch = Math.max(0, bytes.length - 65560);
    for (let i = bytes.length - 22; i >= minSearch; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) {
      throw new Error('Tệp .docx không đúng cấu trúc ZIP hợp lệ.');
    }

    const totalEntries = dv.getUint16(eocdOffset + 10, true);
    let cdOffset = dv.getUint32(eocdOffset + 16, true);
    const decoder = new TextDecoder('utf-8');
    const result = new Map();

    for (let idx = 0; idx < totalEntries; idx++) {
      if (cdOffset + 46 > bytes.length || dv.getUint32(cdOffset, true) !== 0x02014b50) break;
      const method = dv.getUint16(cdOffset + 10, true);
      const compSize = dv.getUint32(cdOffset + 20, true);
      const nameLen = dv.getUint16(cdOffset + 28, true);
      const extraLen = dv.getUint16(cdOffset + 30, true);
      const commentLen = dv.getUint16(cdOffset + 32, true);
      const localHdrOffset = dv.getUint32(cdOffset + 42, true);

      const name = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
      if (!matchFn || matchFn(name)) {
        if (dv.getUint32(localHdrOffset, true) !== 0x04034b50) {
          throw new Error('Local File Header trong .docx không hợp lệ.');
        }
        const lNameLen = dv.getUint16(localHdrOffset + 26, true);
        const lExtraLen = dv.getUint16(localHdrOffset + 28, true);
        const dataStart = localHdrOffset + 30 + lNameLen + lExtraLen;
        const compBytes = bytes.subarray(dataStart, dataStart + compSize);

        if (method === 0) {
          result.set(name, compBytes.slice());
        } else if (method === 8) {
          if (typeof DecompressionStream === 'undefined') {
            throw new Error('Trình duyệt không hỗ trợ giải nén DEFLATE (DecompressionStream). Vui lòng dùng Chrome/Edge mới hơn.');
          }
          const ds = new DecompressionStream('deflate-raw');
          const writer = ds.writable.getWriter();
          writer.write(compBytes);
          writer.close();
          const decompBuf = await new Response(ds.readable).arrayBuffer();
          result.set(name, new Uint8Array(decompBuf));
        } else {
          throw new Error(`Phương thức nén ZIP (${method}) không được hỗ trợ.`);
        }
      }
      cdOffset += 46 + nameLen + extraLen + commentLen;
    }
    return result;
  }

  async function unzipEntryText(arrayBuffer, targetPath) {
    const map = await unzipEntries(arrayBuffer, (name) => name === targetPath);
    const bytes = map.get(targetPath);
    if (!bytes) {
      throw new Error(`Không tìm thấy ${targetPath} trong tệp .docx.`);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  // ================= 2. TRÌNH ĐỌC WORD .DOCX (OMML -> LATEX & MARKER ĐÁP ÁN) =================
  function ommlNodeToLatex(node) {
    if (!node) return '';
    const ln = node.localName;
    if (ln === 't') return node.textContent || '';
    if (ln === 'f') {
      const num = ommlChildrenToLatex(node, 'num');
      const den = ommlChildrenToLatex(node, 'den');
      return `\\frac{${num}}{${den}}`;
    }
    if (ln === 'sSup') {
      const e = ommlChildrenToLatex(node, 'e');
      const sup = ommlChildrenToLatex(node, 'sup');
      return `${e}^{${sup}}`;
    }
    if (ln === 'sSub') {
      const e = ommlChildrenToLatex(node, 'e');
      const sub = ommlChildrenToLatex(node, 'sub');
      return `${e}_{${sub}}`;
    }
    if (ln === 'sSubSup') {
      const e = ommlChildrenToLatex(node, 'e');
      const sub = ommlChildrenToLatex(node, 'sub');
      const sup = ommlChildrenToLatex(node, 'sup');
      return `${e}_{${sub}}^{${sup}}`;
    }
    if (ln === 'rad') {
      const deg = ommlChildrenToLatex(node, 'deg');
      const e = ommlChildrenToLatex(node, 'e');
      return deg ? `\\sqrt[${deg}]{${e}}` : `\\sqrt{${e}}`;
    }
    if (ln === 'nary') {
      const chrEl = Array.from(node.children || []).find(c => c.localName === 'naryPr');
      const chrVal = chrEl ? (chrEl.querySelector('*|chr')?.getAttribute('m:val') || '∫') : '∫';
      const sub = ommlChildrenToLatex(node, 'sub');
      const sup = ommlChildrenToLatex(node, 'sup');
      const e = ommlChildrenToLatex(node, 'e');
      const sym = chrVal === '∑' ? '\\sum' : '\\int';
      return `${sym}${sub ? `_{${sub}}` : ''}${sup ? `^{${sup}}` : ''} ${e}`;
    }
    if (ln === 'd') {
      const e = ommlChildrenToLatex(node, 'e');
      return `(${e})`;
    }
    if (ln === 'acc') {
      const e = ommlChildrenToLatex(node, 'e');
      return `\\overrightarrow{${e}}`;
    }
    let res = '';
    for (const child of Array.from(node.children || [])) {
      res += ommlNodeToLatex(child);
    }
    return res;
  }

  function ommlChildrenToLatex(parent, targetLocalName) {
    const child = Array.from(parent.children || []).find(c => c.localName === targetLocalName);
    if (!child) return '';
    return Array.from(child.children || []).map(ommlNodeToLatex).join('');
  }

  function uint8ToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function findDescendantByLocalName(root, localName) {
    const stack = Array.from((root && root.children) || []);
    while (stack.length > 0) {
      const cur = stack.shift();
      if (cur.localName === localName) return cur;
      if (cur.children && cur.children.length > 0) {
        for (let i = 0; i < cur.children.length; i++) stack.push(cur.children[i]);
      }
    }
    return null;
  }

  function getAttrAny(el, names) {
    if (!el) return '';
    for (const nm of names) {
      const v = el.getAttribute(nm);
      if (v) return v;
    }
    return '';
  }

  function isRedColorHex(hex) {
    const c = String(hex || '').replace(/^#/, '').trim().toUpperCase();
    if (!/^[0-9A-F]{6}$/.test(c)) return false;
    if (['FF0000', 'C00000', 'E53935', 'ED1C24', 'DC2626', 'CC0000', 'D90000', 'B91C1C', 'E11D48'].includes(c)) return true;
    const r = parseInt(c.slice(0, 2), 16);
    const g = parseInt(c.slice(2, 4), 16);
    const b = parseInt(c.slice(4, 6), 16);
    return r >= 165 && g <= 85 && b <= 85;
  }

  function isPageFooterLine(line) {
    const l = String(line || '').trim();
    if (!l) return false;
    if (/^(?:trang|page)\s+\d+(?:\s*(?:\/|of)\s*\d+)?(?:\s*[-–—|·]\s*(?:mã\s*đề|đề)\s*[\w\-\s]+)?$/i.test(l)) return true;
    if (/^\d+\s*\/\s*\d+(?:\s*[-–—|·]\s*(?:mã\s*đề|đề)\s*[\w\-\s]+)?$/i.test(l)) return true;
    if (/^(?:mã\s*đề|đề)\s*[\w\-]+\s*[-–—|·]\s*(?:trang\s*)?\d+\s*\/\s*\d+$/i.test(l)) return true;
    if (/^iexam(?:\s*[·•\-–—|]\s*iexam\.vn)?$/i.test(l)) return true;
    if (/^https?:\/\/(?:www\.)?iexam\.vn\b/i.test(l)) return true;
    if (/^iexam\.vn$/i.test(l)) return true;
    return false;
  }

  function extractParagraphText(pNode, ctx) {
    let out = '';
    const markedTfSet = new Set();

    const readImageRel = (target, imgBytes) => {
      if (!imgBytes || !/\.(png|jpg|jpeg|gif|webp)$/i.test(target)) return;
      let imgKey = ctx.pathToImgKey.get(target);
      if (!imgKey) {
        ctx.imgCounter++;
        imgKey = `img_${ctx.imgCounter}`;
        const ext = target.split('.').pop().toLowerCase();
        const mime = (ext === 'jpg' || ext === 'jpeg') ? 'image/jpeg' : (ext === 'gif' ? 'image/gif' : 'image/png');
        ctx.images[imgKey] = `data:${mime};base64,${uint8ToBase64(imgBytes)}`;
        ctx.pathToImgKey.set(target, imgKey);
        ctx.stats.imageCount++;
      }
      out += `\n[[IMG:${imgKey}]]\n`;
    };

    function walk(node) {
      if (!node || node.nodeType !== 1) return;
      const ln = node.localName;
      if (ln === 'oMath' || ln === 'oMathPara') {
        const tex = ommlNodeToLatex(node).trim();
        if (tex) out += ` $${tex}$ `;
        return;
      }
      if (ln === 'object') {
        let decodedTex = '';
        if (ctx && ctx.relMap && ctx.binMap && ExamApp.MathTypeMtef) {
          const oleEl = findDescendantByLocalName(node, 'OLEObject');
          const rId = getAttrAny(oleEl, ['r:id', 'id']);
          const target = rId ? ctx.relMap.get(rId) : '';
          const binBytes = target ? ctx.binMap.get(target) : null;
          if (binBytes) {
            ctx.stats.mathTypeTotal++;
            decodedTex = ExamApp.MathTypeMtef.oleToLatex(binBytes);
            if (decodedTex) ctx.stats.mathTypeDecoded++;
          }
        }
        out += decodedTex ? ` $${decodedTex}$ ` : ' [Công thức] ';
        return;
      }
      if (ln === 'drawing' || ln === 'pict') {
        if (ctx && ctx.relMap && ctx.binMap) {
          const imgEl = ln === 'drawing'
            ? findDescendantByLocalName(node, 'blip')
            : findDescendantByLocalName(node, 'imagedata');
          const rId = getAttrAny(imgEl, ['r:embed', 'embed', 'r:id', 'o:relid', 'relid', 'id']);
          const target = rId ? ctx.relMap.get(rId) : '';
          const imgBytes = target ? ctx.binMap.get(target) : null;
          readImageRel(target, imgBytes);
        }
        return;
      }
      if (ln === 'r') {
        let rTextOnly = '';
        const children = Array.from(node.children || []);
        for (const ch of children) {
          if (ch.localName === 't') rTextOnly += ch.textContent || '';
        }
        let isHighlighted = false;
        if (rTextOnly) {
          const rPr = children.find(c => c.localName === 'rPr');
          if (rPr) {
            const uEl = Array.from(rPr.children || []).find(c => c.localName === 'u');
            const colorEl = Array.from(rPr.children || []).find(c => c.localName === 'color');
            const uVal = uEl ? (uEl.getAttribute('w:val') || 'single') : 'none';
            const cVal = colorEl ? (colorEl.getAttribute('w:val') || '').toUpperCase() : '';
            isHighlighted = (uVal !== 'none' && uVal !== '') || isRedColorHex(cVal);
          }
        }
        let handledHighlightRun = false;
        if (isHighlighted && rTextOnly) {
          const atOptBoundary = out === '' || /(?:^|\s|[\.\?\!\)\”\’\;\:\]\|])$/.test(out);
          const mOpt = rTextOnly.match(/^(\s*)([A-D])(\s*[\.\)]?)([\s\S]*)$/);
          if (mOpt && atOptBoundary && (mOpt[3] || mOpt[4] === '' || /^\s/.test(mOpt[4]))) {
            out += `${mOpt[1]}[*${mOpt[2]}]${mOpt[3]}${mOpt[4]}`;
            handledHighlightRun = true;
          } else {
            const mTf = rTextOnly.match(/^(\s*)([a-d])\)([\s\S]*)$/);
            if (mTf && atOptBoundary) {
              markedTfSet.add(mTf[2]);
              out += `${mTf[1]}[*${mTf[2]})]${mTf[3]}`;
              handledHighlightRun = true;
            }
          }
        }
        for (const ch of children) {
          const cln = ch.localName;
          if (cln === 'rPr') continue;
          if (cln === 't') {
            if (!handledHighlightRun) out += ch.textContent || '';
          } else if (cln === 'tab') out += ' ';
          else if (cln === 'br' || cln === 'cr') out += '\n';
          else walk(ch);
        }
        return;
      }
      for (const ch of Array.from(node.children || [])) {
        walk(ch);
      }
    }

    walk(pNode);
    let clean = out
      .replace(/[ \t]+/g, ' ')
      .replace(/\s+\n/g, '\n')
      .replace(/\n\s+/g, '\n')
      .replace(/\s+([,\.;:\?\!])/g, '$1')
      .trim();
    if (markedTfSet.size > 0 && clean) {
      markedTfSet.forEach(ltr => {
        if (!clean.includes(`[*${ltr})]`)) {
          clean = clean.replace(new RegExp(`(^|\\n|\\s)${ltr}\\)`), `$1[*${ltr})]`);
        }
      });
    }
    return clean;
  }

  function normalizeWordRelTarget(target) {
    const clean = String(target || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean) return '';
    if (clean.startsWith('word/')) return clean;
    if (clean.startsWith('../')) return clean.replace(/^\.\.\//, '');
    return 'word/' + clean.replace(/^\.\//, '');
  }

  async function extractDocxWithImages(arrayBuffer) {
    const decoder = new TextDecoder('utf-8');
    const baseFiles = await unzipEntries(arrayBuffer, (nm) => nm === 'word/document.xml' || nm === 'word/_rels/document.xml.rels');
    const docBytes = baseFiles.get('word/document.xml');
    if (!docBytes) {
      throw new Error('Không tìm thấy word/document.xml trong tệp .docx.');
    }
    const xmlText = decoder.decode(docBytes);

    const relMap = new Map();
    const relBytes = baseFiles.get('word/_rels/document.xml.rels');
    if (relBytes) {
      const relXmlStr = decoder.decode(relBytes);
      const relDoc = new DOMParser().parseFromString(relXmlStr, 'application/xml');
      const relEls = Array.from(relDoc.getElementsByTagNameNS('*', 'Relationship'));
      relEls.forEach(el => {
        const id = el.getAttribute('Id');
        const target = el.getAttribute('Target');
        if (id && target) {
          relMap.set(id, normalizeWordRelTarget(target));
        }
      });
    }

    // Chỉ giải nén các tệp embedding (.bin MathType) & ảnh được tham chiếu trực tiếp để tối ưu tốc độ
    const neededPaths = new Set();
    const reRid = /(?:r:(?:id|embed)|o:relid)="([^"]+)"/g;
    let rm;
    while ((rm = reRid.exec(xmlText)) !== null) {
      const target = relMap.get(rm[1]);
      if (target && (target.startsWith('word/embeddings/') || /\.(png|jpg|jpeg|gif|webp)$/i.test(target))) {
        neededPaths.add(target);
      }
    }

    const binMap = neededPaths.size > 0
      ? await unzipEntries(arrayBuffer, (nm) => neededPaths.has(nm))
      : new Map();

    const ctx = {
      relMap,
      binMap,
      images: {},
      pathToImgKey: new Map(),
      imgCounter: 0,
      stats: { mathTypeTotal: 0, mathTypeDecoded: 0, imageCount: 0 }
    };

    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const body = doc.getElementsByTagNameNS('*', 'body')[0] || doc.documentElement;
    const lines = [];
    const numCounters = {};

    for (const child of Array.from(body.children || [])) {
      if (child.localName === 'p') {
        let txt = extractParagraphText(child, ctx);
        if (!txt) continue;

        // Nhận diện đánh số tự động (Word auto-numbering <w:numPr>) cho Câu 1, Câu 2...
        const pPr = Array.from(child.children || []).find(c => c.localName === 'pPr');
        const numPr = pPr ? Array.from(pPr.children || []).find(c => c.localName === 'numPr') : null;
        if (numPr) {
          const numIdEl = Array.from(numPr.children || []).find(c => c.localName === 'numId');
          const ilvlEl = Array.from(numPr.children || []).find(c => c.localName === 'ilvl');
          const numId = numIdEl ? (numIdEl.getAttribute('w:val') || '1') : '1';
          const ilvl = ilvlEl ? (ilvlEl.getAttribute('w:val') || '0') : '0';
          if (ilvl === '0' && !/^(?:Câu|Bài)\s+\d+|^(?:PHẦN|I|II|III|IV)\b|^[A-D]\.|^[a-d]\)/i.test(txt)) {
            numCounters[numId] = (numCounters[numId] || 0) + 1;
            txt = `Câu ${numCounters[numId]}. ${txt}`;
          }
        }
        lines.push(txt);
      } else if (child.localName === 'tbl') {
        const trs = Array.from(child.children || []).filter(c => c.localName === 'tr');
        const tblRows = [];
        const flatCells = [];
        trs.forEach(tr => {
          const tcs = Array.from(tr.children || []).filter(c => c.localName === 'tc');
          const cells = tcs.map(tc => {
            const ps = Array.from(tc.children || []).filter(c => c.localName === 'p');
            return ps.map(p => extractParagraphText(p, ctx)).filter(Boolean).join('\n');
          });
          if (cells.some(Boolean)) tblRows.push(cells);
          cells.forEach(c => { if (c && c.trim()) flatCells.push(c.trim()); });
        });

        const optCellCnt = flatCells.filter(c => /^(?:\[\*[A-D]\]|\*?[A-D])\s*[\.\)]/i.test(c)).length;
        const tfCellCnt = flatCells.filter(c => /^(?:\[\*[a-d]\)\]|[a-d]\))/i.test(c)).length;
        const isOptionTable = optCellCnt >= 2 || tfCellCnt >= 2;
        const hasSeenExamBody = lines.some(l => /^(?:PHẦN\s+[IVX]+|Câu\s+1\b)/i.test(l));
        const pipeRows = tblRows.map(r => r.map(c => c.replace(/\n+/g, ' ').replace(/\|/g, '/').trim()));
        const colCnt = pipeRows.length > 0 ? pipeRows[0].length : 0;

        if (isOptionTable || !hasSeenExamBody) {
          flatCells.forEach(c => {
            if (c) lines.push(c);
          });
        } else if (pipeRows.length >= 2 && colCnt >= 2 && pipeRows.every(r => r.length === colCnt)) {
          lines.push(`| ${pipeRows[0].join(' | ')} |`);
          lines.push(`| ${Array(colCnt).fill('---').join(' | ')} |`);
          for (let r = 1; r < pipeRows.length; r++) {
            lines.push(`| ${pipeRows[r].join(' | ')} |`);
          }
        } else {
          flatCells.forEach(c => {
            if (c) lines.push(c);
          });
        }
      }
    }
    return {
      text: lines.join('\n'),
      images: ctx.images,
      stats: ctx.stats
    };
  }

  async function extractDocxText(arrayBuffer) {
    const res = await extractDocxWithImages(arrayBuffer);
    return res.text;
  }

  // ================= 3. TRÌNH ĐỌC PDF & BASE64 =================
  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  async function extractPdfText(arrayBuffer) {
    if (!window.pdfjsLib) {
      return {
        ok: false,
        text: '',
        reason: 'Trình đọc PDF ngoại tuyến (pdf.js) chưa tải được. Thầy có thể bấm "Phân tích chuyên sâu bằng Gemini AI" (đọc trực tiếp file PDF) hoặc copy nội dung dán vào ô văn bản.'
      };
    }
    try {
      if (window.pdfjsLib.GlobalWorkerOptions && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      }
      const loadingTask = window.pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      let metaTitle = '';
      let metaCreator = '';
      let metaProducer = '';
      try {
        const meta = await pdf.getMetadata();
        const info = (meta && meta.info) || {};
        metaTitle = String(info.Title || '').trim();
        metaCreator = String(info.Creator || '').trim();
        metaProducer = String(info.Producer || '').trim();
      } catch (e) {}
      const isIExamPdf = /iexam/i.test(`${metaCreator} ${metaProducer}`);
      const pageTexts = [];

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const items = (content.items || [])
          .map(it => ({
            str: String(it.str || ''),
            hasEOL: Boolean(it.hasEOL),
            x: it.transform ? Number(it.transform[4]) : 0,
            y: it.transform ? Number(it.transform[5]) : 0
          }))
          .filter(it => it.str.trim() !== '' || it.hasEOL);

        // Gom theo hàng (sai số Y <= 4px) rồi sắp xếp trái sang phải theo X
        items.sort((a, b) => (Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x));
        const rows = [];
        for (const it of items) {
          let row = rows.length > 0 ? rows[rows.length - 1] : null;
          if (!row || Math.abs(it.y - row.y) > 4) {
            row = { y: it.y, items: [] };
            rows.push(row);
          }
          row.items.push(it);
        }
        const rawLines = rows.map(r => {
          r.items.sort((a, b) => a.x - b.x);
          let txt = '';
          let prevEndX = null;
          for (const it of r.items) {
            if (prevEndX !== null && (it.x - prevEndX) > 25 && !txt.endsWith(' ')) {
              txt += ' ';
            }
            txt += it.str;
            if (!txt.endsWith(' ')) txt += ' ';
            prevEndX = it.x + Math.max(4, it.str.length * 4);
          }
          return txt.replace(/\s+/g, ' ').trim();
        }).filter(Boolean);
        const sawIExamFooter = rawLines.some(ln => /iexam/i.test(ln));
        const lines = rawLines.filter(ln => !isPageFooterLine(ln));
        if (lines.length > 0) {
          const lastLn = lines[lines.length - 1];
          if (lastLn === String(p) || ((isIExamPdf || sawIExamFooter) && /^\d{1,3}$/.test(lastLn))) {
            lines.pop();
          }
        }
        pageTexts.push(lines.join('\n'));
      }
      const fullText = pageTexts.join('\n').trim();
      if (!fullText) {
        return {
          ok: false,
          text: '',
          numPages: pdf.numPages,
          metaTitle,
          metaCreator,
          metaProducer,
          isImageOnly: pdf.numPages > 0,
          reason: isIExamPdf
            ? `PDF iExam (${pdf.numPages} trang) là dạng ảnh nguyên trang (không có lớp văn bản). Hãy dùng nút "Phân tích chuyên sâu bằng AI" để OCR tự động.`
            : `File PDF này (${pdf.numPages} trang) là bản scan/ảnh (không có lớp văn bản). Hãy dùng nút "Phân tích chuyên sâu bằng AI" để OCR tự động.`
        };
      }
      return {
        ok: true,
        text: fullText,
        numPages: pdf.numPages,
        metaTitle,
        metaCreator,
        metaProducer,
        isImageOnly: false
      };
    } catch (err) {
      return { ok: false, text: '', reason: 'Lỗi đọc PDF: ' + err.message };
    }
  }

  // ================= 4. BỘ TÁCH CÂU HỎI LATEX (ex_test) & VĂN BẢN PHỔ THÔNG =================
  function readBraceGroup(str, startIdx) {
    let i = startIdx;
    while (i < str.length && /\s/.test(str[i])) i++;
    if (str[i] !== '{') return null;
    let depth = 0;
    let contentStart = i + 1;
    for (; i < str.length; i++) {
      if (str[i] === '\\') { i++; continue; }
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) {
          return { text: str.slice(contentStart, i), nextIdx: i + 1 };
        }
      }
    }
    return null;
  }

  function cleanLatexText(s) {
    return String(s || '')
      .replace(/\\True\b/g, '')
      .replace(/\\allowbreak\b/g, '')
      .replace(/\\noindent\b/g, '')
      .replace(/\\hfill\b/g, ' ')
      .replace(/\s+\n/g, '\n')
      .trim();
  }

  function parseLatexExTest(raw) {
    const results = [];
    const blockRegex = /\\begin\{(ex|bt)\}([\s\S]*?)\\end\{\1\}/g;
    let m;
    while ((m = blockRegex.exec(raw)) !== null) {
      const env = m[1];
      let body = m[2];

      // Bắt mã ID dạng %[0D1N1-2] hoặc [0D1N1-2]
      let levelHint = null;
      const idMatch = body.match(/%?\[[0-9A-Za-z]{3}([NBHVC])[0-9]-[0-9]\]/);
      if (idMatch) {
        const ch = idMatch[1];
        if (ch === 'N' || ch === 'B') levelHint = 'biet';
        else if (ch === 'H') levelHint = 'hieu';
        else levelHint = 'vd';
        body = body.replace(idMatch[0], '');
      }

      // Tách \loigiai{...}
      let solution = '';
      const lgIdx = body.indexOf('\\loigiai');
      if (lgIdx >= 0) {
        const grp = readBraceGroup(body, lgIdx + 8);
        if (grp) {
          solution = cleanLatexText(grp.text);
          body = body.slice(0, lgIdx) + body.slice(grp.nextIdx);
        }
      }

      // Kiểm tra \choiceTF, \choice, \shortans
      const tfIdx = body.indexOf('\\choiceTF');
      const chIdx = tfIdx < 0 ? body.indexOf('\\choice') : -1;
      const saIdx = body.indexOf('\\shortans');

      if (tfIdx >= 0) {
        const stem = cleanLatexText(body.slice(0, tfIdx));
        let cursor = tfIdx + 9;
        const tfItems = [];
        for (let k = 0; k < 4; k++) {
          const g = readBraceGroup(body, cursor);
          if (!g) break;
          cursor = g.nextIdx;
          const isTrue = /\\True\b/.test(g.text);
          tfItems.push({
            text: cleanLatexText(g.text),
            correct: isTrue,
            level: ['biet', 'hieu', 'hieu', 'vd'][k] || 'hieu'
          });
        }
        results.push({ type: 'tf', levelHint: levelHint || 'hieu', content: stem, tfItems, solution });
      } else if (chIdx >= 0) {
        const stem = cleanLatexText(body.slice(0, chIdx));
        let cursor = chIdx + 7;
        const opts = [];
        let ans = 'A';
        const letters = ['A', 'B', 'C', 'D'];
        for (let k = 0; k < 4; k++) {
          const g = readBraceGroup(body, cursor);
          if (!g) break;
          cursor = g.nextIdx;
          if (/\\True\b/.test(g.text)) ans = letters[k];
          opts.push(cleanLatexText(g.text));
        }
        while (opts.length < 4) opts.push('');
        results.push({ type: 'mcq', levelHint, content: stem, options: opts, answer: ans, solution });
      } else if (saIdx >= 0) {
        const stem = cleanLatexText(body.slice(0, saIdx));
        let cursor = saIdx + 9;
        if (body[cursor] === '[') {
          const closeBr = body.indexOf(']', cursor);
          if (closeBr > cursor) cursor = closeBr + 1;
        }
        const g = readBraceGroup(body, cursor);
        const ans = g ? cleanLatexText(g.text) : '';
        results.push({ type: 'short', levelHint, content: stem, answer: ans, solution });
      } else {
        results.push({ type: 'essay', levelHint: levelHint || (env === 'bt' ? 'vd' : 'hieu'), content: cleanLatexText(body), solution });
      }
    }
    return results;
  }

  function parseAnswerTableSection(ansText) {
    const mcqMap = {};
    const tfMap = {};
    const shortMap = {};
    if (!ansText) return { mcqMap, tfMap, shortMap };

    let sec = 'auto';
    const rawLines = ansText.split('\n').map(l => l.trim()).filter(Boolean);
    // Ghép dòng tiêu đề "Đáp" / "án ..." bị ngắt dòng trong bảng iExam
    const lines = [];
    for (let i = 0; i < rawLines.length; i++) {
      if (/^Đáp$/i.test(rawLines[i]) && i + 1 < rawLines.length && /^án\b/i.test(rawLines[i + 1])) {
        lines.push(`Đáp ${rawLines[i + 1]}`);
        i++;
      } else {
        lines.push(rawLines[i]);
      }
    }

    const assignTableCell = (num, rawVal) => {
      const val = String(rawVal || '').trim();
      if (!num || !val) return;
      const compactTf = val.replace(/[\s,\-\/;]+/g, '');
      if (/^[A-Da-d]$/.test(val) && (sec === 'auto' || sec === 'mcq')) {
        if (!mcqMap[num]) mcqMap[num] = val.toUpperCase();
      } else if (/^[ĐSđsDd]{4}$/.test(compactTf) && (sec === 'auto' || sec === 'tf')) {
        const chars = val.match(/[ĐSđsDd]/g).slice(0, 4);
        if (!tfMap[num]) tfMap[num] = chars.map(ch => ch.toUpperCase() === 'Đ' || ch.toUpperCase() === 'D');
      } else if (sec === 'short') {
        if (!shortMap[num]) shortMap[num] = val;
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      const low = ln.toLowerCase();
      if (/phần\s*i\b|nhiều (?:phương án )?lựa chọn/i.test(low) && !/phần\s*(?:ii|iii|iv)/i.test(low)) {
        sec = 'mcq';
        continue;
      }
      if (/phần\s*ii\b|đúng[\s\-–]*sai/i.test(low)) {
        sec = 'tf';
        continue;
      }
      if (/phần\s*iii\b|trả lời ngắn/i.test(low)) {
        sec = 'short';
        continue;
      }
      if (/phần\s*iv\b|tự luận/i.test(low)) {
        sec = 'essay';
        continue;
      }

      // Dạng bảng | Câu | 1 | 2 | ... / | Chọn | C | C | ... (hoặc ĐĐSS / số)
      if (ln.includes('|') && i + 1 < lines.length && lines[i + 1].includes('|')) {
        const r1 = ln.split('|').map(s => s.trim()).filter(Boolean);
        const r2 = lines[i + 1].split('|').map(s => s.trim()).filter(Boolean);
        if (r1.length > 0 && /câu/i.test(r1[0])) {
          for (let c = 1; c < Math.min(r1.length, r2.length); c++) {
            assignTableCell(parseInt(r1[c], 10), r2[c]);
          }
          i++;
          continue;
        }
      }

      // Dạng bảng iExam không có dấu |: "Câu 1 2 3 ..." / "Đáp án C B A ..."
      if (/^Câu\s+\d+(?:\s+\d+)+$/i.test(ln) && i + 1 < lines.length) {
        const nums = (ln.match(/\d+/g) || []).map(n => parseInt(n, 10));
        const valLine = lines[i + 1].replace(/^(?:Đáp\s*án|Chọn|Trả\s*lời|Kết\s*quả)\s*[:\|]?\s*/i, '').trim();
        const vals = valLine.includes('|')
          ? valLine.split('|').map(s => s.trim()).filter(Boolean)
          : valLine.split(/\s+/).filter(Boolean);
        if (nums.length > 0 && vals.length > 0) {
          for (let c = 0; c < Math.min(nums.length, vals.length); c++) {
            assignTableCell(nums[c], vals[c]);
          }
          i++;
          continue;
        }
      }

      // Đáp án Đúng/Sai dạng "Câu 1: Đ S Đ S" hoặc "1. Đ - S - Đ - S"
      const tfSeq = ln.match(/^(?:Câu\s*)?(\d+)\s*[:\.\-\)]\s*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])[\s,\-\/;]*([ĐSđsDd])\b/);
      if (tfSeq && (sec === 'auto' || sec === 'tf')) {
        const n = parseInt(tfSeq[1], 10);
        tfMap[n] = [tfSeq[2], tfSeq[3], tfSeq[4], tfSeq[5]].map(ch => ch.toUpperCase() === 'Đ' || ch.toUpperCase() === 'D');
        continue;
      }

      // Đáp án Đúng/Sai dạng "1a-Đ 1b-S 1c-Đ 1d-S"
      const tfPairs = [...ln.matchAll(/(?:Câu\s*)?(\d+)\s*([a-d])\s*[-–:\)\.]\s*(đúng|sai|đ|s|d)\b/gi)];
      if (tfPairs.length > 0 && (sec === 'auto' || sec === 'tf')) {
        tfPairs.forEach(pm => {
          const n = parseInt(pm[1], 10);
          const pos = pm[2].toLowerCase().charCodeAt(0) - 97;
          if (!tfMap[n]) tfMap[n] = [true, true, false, false];
          if (pos >= 0 && pos < 4) tfMap[n][pos] = /^(?:đúng|đ|d)$/i.test(pm[3]);
        });
        continue;
      }

      // Đáp án Trả lời ngắn ở Phần III: "Câu 1: 12,5" hoặc "1. -3"
      if (sec === 'short') {
        const reShort = /(?:Câu\s*)?(\d+)\s*[:\.\-\)]\s*(-?\d+(?:[.,\/]\d+)?)/gi;
        let sm;
        while ((sm = reShort.exec(ln)) !== null) {
          const n = parseInt(sm[1], 10);
          if (!shortMap[n]) shortMap[n] = sm[2];
        }
        continue;
      }

      // Dạng "1.A  2.B  3.C" hoặc "Câu 1: A"
      if (sec === 'auto' || sec === 'mcq') {
        const rePair = /(?:Câu\s*)?(\d+)\s*[\.\:\-\)]\s*([A-D])\b/gi;
        let pm;
        while ((pm = rePair.exec(ln)) !== null) {
          const n = parseInt(pm[1], 10);
          if (!mcqMap[n]) mcqMap[n] = pm[2].toUpperCase();
        }
      }
    }

    return { mcqMap, tfMap, shortMap };
  }

  function parsePlainTextExam(raw, imageMap) {
    const imgLookup = imageMap || {};
    let mainText = raw;
    let topAnsLookup = { mcqMap: {}, tfMap: {}, shortMap: {} };

    // 1) Hỗ trợ bảng "ĐÁP ÁN VÀ LỜI GIẢI" / "BẢNG ĐÁP ÁN" đặt ở ĐẦU đề (chuẩn xuất từ iExam)
    const firstQMatch = raw.match(/(?:^|\n)\s*(?:Câu|Bài)\s+\d+\s*[\.\:\)]\s+\S/i);
    if (firstQMatch && firstQMatch.index > 0) {
      const prefix = raw.slice(0, firstQMatch.index);
      if (/(?:ĐÁP\s*ÁN|BẢNG\s*ĐÁP\s*ÁN)/i.test(prefix) && /(?:^|\n)\s*Câu\s+(?:\|\s*)?\d+/im.test(prefix)) {
        topAnsLookup = parseAnswerTableSection(prefix);
        const secMatches = [...prefix.matchAll(/(?:^|\n)\s*PHẦN\s*(?:I|II|III|IV)\b[^\n]*/gi)];
        if (secMatches.length > 0) {
          mainText = raw.slice(secMatches[secMatches.length - 1].index);
        } else {
          mainText = raw.slice(firstQMatch.index);
        }
      }
    }

    // 2) Tách phần Đáp án / Hướng dẫn chấm độc lập ở cuối đề (tránh cắt nhầm dòng "Đáp án: 23" của câu Trả lời ngắn)
    let bottomAnsText = '';
    const ansSplit = mainText.search(/\n\s*(?:BẢNG ĐÁP ÁN|HƯỚNG DẪN CHẤM|ĐÁP ÁN(?:\s+(?:VÀ|&)\s+HƯỚNG DẪN CHẤM|\s+CHI TIẾT|\s+TRẮC NGHIỆM|\s+THAM KHẢO)?)\s*(?:\n|$)/);
    if (ansSplit > mainText.length * 0.35) {
      bottomAnsText = mainText.slice(ansSplit);
      mainText = mainText.slice(0, ansSplit);
    }
    const bottomAnsLookup = parseAnswerTableSection(bottomAnsText);
    const ansLookup = {
      mcqMap: Object.assign({}, topAnsLookup.mcqMap, bottomAnsLookup.mcqMap),
      tfMap: Object.assign({}, topAnsLookup.tfMap, bottomAnsLookup.tfMap),
      shortMap: Object.assign({}, topAnsLookup.shortMap, bottomAnsLookup.shortMap)
    };

    const lines = mainText.split('\n');
    let currentSection = 'auto'; // 'mcq' | 'tf' | 'short' | 'essay'
    const blocks = [];
    let curBlock = null;

    const sectionDetect = (line) => {
      const l = line.toLowerCase();
      if (/phần\s*i\b|trắc nghiệm nhiều (?:phương án )?lựa chọn/i.test(l) && !/phần\s*ii|phần\s*iii|phần\s*iv/i.test(l)) return 'mcq';
      if (/phần\s*ii\b|trắc nghiệm đúng[\s\-–]*sai/i.test(l)) return 'tf';
      if (/phần\s*iii\b|trả lời ngắn/i.test(l)) return 'short';
      if (/phần\s*iv\b|tự luận/i.test(l)) return 'essay';
      return null;
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (isPageFooterLine(line)) continue;
      if (/^[-–]{3,}\s*hết\s*[-–]{3,}$/i.test(line)) break;

      const sec = sectionDetect(line);
      if (sec) {
        currentSection = sec;
        continue;
      }

      const qStart = line.match(/^(?:Câu|Bài)\s+(\d+)\s*[\.\:\)]\s*(.*)$/i);
      if (qStart) {
        if (curBlock) blocks.push(curBlock);
        curBlock = {
          num: parseInt(qStart[1], 10),
          sectionHint: currentSection,
          lines: qStart[2] ? [qStart[2]] : []
        };
      } else if (curBlock) {
        curBlock.lines.push(line);
      }
    }
    if (curBlock) blocks.push(curBlock);

    let mcqCounter = 0;
    let tfCounter = 0;
    let shortCounter = 0;
    return blocks.map(b => {
      let full = b.lines.join('\n').trim();
      let levelHint = '';
      const lvMatch = full.match(/^\s*\[(NB|TH|VDT|VDC|VD|Biết|Hiểu|Vận dụng)\]\s*/i);
      if (lvMatch) {
        const tok = lvMatch[1].toUpperCase();
        if (tok === 'NB' || tok === 'BIẾT') levelHint = 'biet';
        else if (tok === 'TH' || tok === 'HIỂU') levelHint = 'hieu';
        else levelHint = 'vd';
        full = full.slice(lvMatch[0].length).trim();
      }

      let markedAns = '';
      let cleanedFull = full.replace(/\[\*([A-D])\]/g, (_, ltr) => {
        markedAns = ltr;
        return ltr;
      });

      const markedTfSet = new Set();
      cleanedFull = cleanedFull.replace(/\[\*([a-d])\)\]/g, (_, ltr) => {
        markedTfSet.add(ltr.toLowerCase());
        return `${ltr.toLowerCase()})`;
      });

      // Trích xuất mã hình ảnh [[IMG:img_k]] đính kèm trong câu
      let imageDataUrl = '';
      cleanedFull = cleanedFull.replace(/\s*\[\[IMG:([a-zA-Z0-9_]+)\]\]\s*/g, (_, key) => {
        if (!imageDataUrl && imgLookup[key]) {
          imageDataUrl = imgLookup[key];
        }
        return '\n';
      }).replace(/\n{3,}/g, '\n').trim();

      // Tách Lời giải nếu trộn chung trong câu
      let bodyPart = cleanedFull;
      let solution = '';
      const lgIdx = cleanedFull.search(/\n\s*(?:Lời giải|Hướng dẫn giải)\s*[:\.]?/i);
      if (lgIdx > 0) {
        bodyPart = cleanedFull.slice(0, lgIdx).trim();
        solution = cleanedFull.slice(lgIdx).replace(/^\s*(?:Lời giải|Hướng dẫn giải)\s*[:\.]?\s*/i, '').trim();
      }

      // Tách dòng đáp án riêng (Đáp án: B hoặc Đáp án: Đ - S - Đ - S) trước khi phân tách phương án
      let inlineMcqAns = '';
      let inlineTfArr = null;
      const ansLineMcq = bodyPart.match(/(?:^|\n)\s*(?:Đáp án|Chọn)\s*[:\.]?\s*([A-D])\s*$/im);
      if (ansLineMcq) {
        inlineMcqAns = ansLineMcq[1].toUpperCase();
        bodyPart = bodyPart.replace(ansLineMcq[0], '').trim();
      }
      const ansLineTf = bodyPart.match(/(?:^|\n)\s*(?:Đáp án|Kết quả)\s*[:\.]?\s*([ĐSđsDd][\s,\-\/;]+[ĐSđsDd][\s,\-\/;]+[ĐSđsDd][\s,\-\/;]+[ĐSđsDd])\s*$/im);
      if (ansLineTf) {
        inlineTfArr = ansLineTf[1].match(/[ĐSđsDd]/g).map(ch => ch.toUpperCase() === 'Đ' || ch.toUpperCase() === 'D');
        bodyPart = bodyPart.replace(ansLineTf[0], '').trim();
      }

      // Kiểm tra đáp án MCQ A. B. C. D. (tìm bộ A-B-C-D chuẩn ở phần cuối câu, không nhầm "điểm A." trong đề)
      const optRe = /(^|\n|\s|[\.\?\!\)\”\’\;\:\$\|])(\*?)([A-D])\s*[\.\)]\s*/g;
      const matches = [];
      let om;
      while ((om = optRe.exec(bodyPart)) !== null) {
        const atLineStart = om.index === 0 || om[1] === '\n';
        matches.push({ letter: om[3], star: om[2] === '*', idx: om.index + om[1].length, end: optRe.lastIndex, atLineStart });
      }
      const pickBest4 = () => {
        const aCands = matches.filter(m => m.letter === 'A');
        for (let ai = aCands.length - 1; ai >= 0; ai--) {
          const mA = aCands[ai];
          const bCands = matches.filter(m => m.letter === 'B' && m.idx > mA.idx);
          const mB = bCands.find(m => m.atLineStart) || bCands[0];
          if (!mB) continue;
          const cCands = matches.filter(m => m.letter === 'C' && m.idx > mB.idx);
          const mC = cCands.find(m => m.atLineStart) || cCands[0];
          if (!mC) continue;
          const dCands = matches.filter(m => m.letter === 'D' && m.idx > mC.idx);
          const mD = dCands.find(m => m.atLineStart) || dCands[0];
          if (mD) return [mA, mB, mC, mD];
        }
        return [];
      };
      const last4 = pickBest4();
      if (last4.length === 4 && (b.sectionHint === 'mcq' || b.sectionHint === 'auto')) {
        mcqCounter++;
        const starItem = last4.find(x => x.star);
        if (starItem && !markedAns) markedAns = starItem.letter;
        let solMcqAns = '';
        if (!markedAns && !inlineMcqAns && solution) {
          const solM = solution.match(/(?:^|\n|\s)\s*(?:Chọn(?:\s+đáp\s+án)?|Đáp án(?:\s+đúng)?)\s*[:\.]?\s*([A-D])\b/im);
          if (solM) solMcqAns = solM[1].toUpperCase();
        }
        const cleanCellOpt = (txt) => String(txt || '').replace(/^\|+|\|+$/g, '').trim();
        const stem = bodyPart.slice(0, last4[0].idx).trim();
        const opts = [
          cleanCellOpt(bodyPart.slice(last4[0].end, last4[1].idx)),
          cleanCellOpt(bodyPart.slice(last4[1].end, last4[2].idx)),
          cleanCellOpt(bodyPart.slice(last4[2].end, last4[3].idx)),
          cleanCellOpt(bodyPart.slice(last4[3].end))
        ];
        const ans = markedAns || inlineMcqAns || solMcqAns || ansLookup.mcqMap[b.num] || ansLookup.mcqMap[mcqCounter] || 'A';
        return { type: 'mcq', levelHint, content: stem, options: opts, answer: ans, solution, imageDataUrl };
      }

      // Kiểm tra Đúng - Sai a) b) c) d)
      const tfMatches = [...bodyPart.matchAll(/(?:^|\n)\s*([a-d])\s*[\)\.]\s+([\s\S]*?)(?=(?:\n\s*[a-d]\s*[\)\.]\s+)|$)/gi)];
      if (
        b.sectionHint === 'tf'
        || (
          b.sectionHint !== 'essay'
          && tfMatches.length >= 4
          && (
            /đúng[\s\/\-–]*sai|mệnh đề sau|khẳng định sau/i.test(bodyPart)
            || tfMatches.some(m => /^\s*[\[\(]\s*(?:Đúng|Sai|Đ|S)\s*[\]\)]/i.test(m[2]) || /\s*[\[\(]\s*(?:Đúng|Sai|Đ|S)\s*[\]\)]\s*\.?\s*$/i.test(m[2]))
          )
        )
      ) {
        tfCounter++;
        const firstIdx = tfMatches.length > 0 ? tfMatches[0].index : bodyPart.length;
        const stem = bodyPart.slice(0, firstIdx).trim();

        // Nhận diện đáp án Đúng/Sai từ Lời giải nếu có (VD: "a-đúng, b-đúng, c-sai, d-sai." hoặc "a) ... khẳng định đúng.")
        let solTfArr = null;
        if (!inlineTfArr && solution) {
          const headSol = solution.split('\n').slice(0, 3).join(' ');
          const pairMatches = [...headSol.matchAll(/\b([a-d])\s*[-–:\)\.]\s*(đúng|sai|đ|s)\b/gi)];
          if (pairMatches.length >= 2) {
            solTfArr = [true, true, false, false];
            pairMatches.forEach(pm => {
              const kIdx = pm[1].toLowerCase().charCodeAt(0) - 97;
              if (kIdx >= 0 && kIdx < 4) solTfArr[kIdx] = /^(?:đúng|đ)$/i.test(pm[2]);
            });
          } else {
            const perLineMatches = [...solution.matchAll(/(?:^|\n)\s*([a-d])\s*[\)\.]\s*[^\n]*?\b(đúng|sai)\s*[\.\n]/gi)];
            if (perLineMatches.length >= 2) {
              solTfArr = [true, true, false, false];
              perLineMatches.forEach(pm => {
                const kIdx = pm[1].toLowerCase().charCodeAt(0) - 97;
                if (kIdx >= 0 && kIdx < 4) solTfArr[kIdx] = /^đúng$/i.test(pm[2]);
              });
            }
          }
        }
        const tableTfArr = ansLookup.tfMap[b.num] || ansLookup.tfMap[tfCounter] || null;

        const tfItems = [];
        for (let k = 0; k < 4; k++) {
          const chLtr = String.fromCharCode(97 + k);
          let txt = tfMatches[k] ? tfMatches[k][2].trim() : `Ý ${chLtr})`;
          let isCorr = markedTfSet.size > 0
            ? markedTfSet.has(chLtr)
            : (inlineTfArr ? inlineTfArr[k] : (solTfArr ? solTfArr[k] : (tableTfArr ? tableTfArr[k] : (k < 2))));
          const tagM = txt.match(/^\s*[\[\(]\s*(Đúng|Sai|Đ|S)\s*[\]\)]\s*/i);
          if (tagM) {
            isCorr = /^(?:đúng|đ)$/i.test(tagM[1]);
            txt = txt.slice(tagM[0].length).trim();
          }
          const trailM = txt.match(/\s*[\[\(]\s*(Đúng|Sai|Đ|S)\s*[\]\)]\s*\.?\s*$/i);
          if (trailM) {
            isCorr = /^(?:đúng|đ)$/i.test(trailM[1]);
            txt = txt.slice(0, trailM.index).trim();
          }
          tfItems.push({
            text: txt,
            correct: isCorr,
            level: ['biet', 'hieu', 'hieu', 'vd'][k]
          });
        }
        return { type: 'tf', levelHint, content: stem || bodyPart, tfItems, solution, imageDataUrl };
      }

      // Trả lời ngắn (khi ở mục Phần III hoặc có dòng Đáp số / Đáp án)
      const cleanShortVal = (v) => String(v || '').replace(/^\$+|\$+$/g, '').replace(/\.$/, '').trim();
      const ansM = bodyPart.match(/(?:^|\n)\s*(?:Đáp số|Đáp án|Kết quả)\s*[:\.]?\s*([^\n]+)/i);
      if (b.sectionHint === 'short' || (ansM && b.sectionHint !== 'essay')) {
        shortCounter++;
        let shortAns = ansM ? cleanShortVal(ansM[1]) : '';
        if (!shortAns && solution) {
          const solMatches = [...solution.matchAll(/(?:^|\n)\s*(?:Đáp số|Đáp án|Kết quả)\s*[:\.]?\s*([^\n]+)/gi)];
          if (solMatches.length > 0) {
            shortAns = cleanShortVal(solMatches[solMatches.length - 1][1]);
          } else {
            const solLines = solution.split('\n').map(s => s.trim()).filter(Boolean);
            const lastLine = solLines[solLines.length - 1] || '';
            const eqM = lastLine.match(/(?:=|là)\s*\$?\s*(-?\d+(?:[.,]\d+)?)\s*\$?\s*\.?\s*$/i);
            if (eqM) shortAns = eqM[1];
          }
        }
        if (!shortAns) {
          shortAns = ansLookup.shortMap[b.num] || ansLookup.shortMap[shortCounter] || '';
        }
        return {
          type: 'short',
          levelHint,
          content: ansM ? bodyPart.replace(ansM[0], '').trim() : bodyPart,
          answer: shortAns,
          solution,
          imageDataUrl
        };
      }

      return {
        type: b.sectionHint === 'essay' ? 'essay' : (bodyPart.length > 260 || /(?:^|\n)\s*a\)/i.test(bodyPart) ? 'essay' : 'short'),
        levelHint,
        content: bodyPart,
        answer: '',
        solution,
        imageDataUrl
      };
    });
  }

  function parseExamContent(rawText, imageMap) {
    const text = String(rawText || '').trim();
    if (!text) return [];
    if (/\\begin\{(ex|bt)\}/.test(text)) {
      return parseLatexExTest(text);
    }
    return parsePlainTextExam(text, imageMap);
  }

  // ================= 5. PHÂN LOẠI CHƯƠNG/ĐƠN VỊ KNTT, MỨC ĐỘ & NĂNG LỰC OFFLINE =================
  function stripAccents(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  const DOMAIN_KEYWORDS = {
    // Toán 10
    'm10-b1': ['mệnh đề', 'phủ định', 'kéo theo', 'đảo', 'tương đương', 'điều kiện cần', 'điều kiện đủ', '∀', '∃', 'forall', 'exists'],
    'm10-b2': ['tập hợp', 'tập con', 'giao', 'hợp', 'phần bù', 'cup', 'cap', 'liệt kê', 'khoảng', 'đoạn'],
    'm10-b3': ['bất phương trình bậc nhất hai ẩn', 'miền nghiệm', 'cặp số', 'nghiệm của bất phương trình'],
    'm10-b4': ['hệ bất phương trình', 'giá trị lớn nhất', 'giá trị nhỏ nhất', 'lợi nhuận', 'chi phí', 'xưởng', 'tối ưu', 'begin{cases}'],
    'm10-b6': ['tam giác', 'côsin', 'sin', 'diện tích tam giác', 'bán kính', 'đo khoảng cách', 'chiều cao', 'góc', 'độ dài cạnh', 'giải tam giác'],
    'm10-b7': ['vectơ', 'cùng phương', 'cùng hướng', 'ngược hướng', 'vectơ bằng nhau', 'vectơ đối', 'hình bình hành'],
    'm10-b8': ['tổng hai vectơ', 'hiệu hai vectơ', 'trung điểm', 'trọng tâm', 'quy tắc ba điểm', 'tích của một số với vectơ', 'overrightarrow'],
    'm10-b11': ['tích vô hướng', 'vuông góc', 'góc giữa hai vectơ', 'cdot'],
    'm10-b12': ['số gần đúng', 'sai số', 'quy tròn', 'độ chính xác'],
    'm10-b13': ['số trung bình', 'trung vị', 'tứ phân vị', 'mốt', 'khoảng biến thiên', 'phương sai', 'độ lệch chuẩn', 'mẫu số liệu'],
    // Toán 11
    'm11-b1': ['góc lượng giác', 'rađian', 'rad', 'giá trị lượng giác'],
    'm11-b4': ['phương trình lượng giác', 'hàm số lượng giác', 'sin x', 'cos x', 'tan x', 'chu kì'],
    'm11-b6': ['dãy số', 'cấp số cộng', 'cấp số nhân', 'công sai', 'công bội', 'u_n'],
    'm11-b9': ['ghép nhóm', 'mẫu số liệu ghép nhóm', 'trung vị', 'tứ phân vị', 'mốt'],
    'm11-b10': ['giao tuyến', 'chéo nhau', 'hình chóp', 'song song'],
    'm11-b12': ['song song mặt phẳng', 'hai mặt phẳng song song', 'thalès', 'phép chiếu'],
    'm11-b15': ['giới hạn', 'lim'],
    'm11-b17': ['liên tục', 'gián đoạn'],
    // Toán 12
    'm12-b1': ['đơn điệu', 'đồng biến', 'nghịch biến', 'cực trị', 'cực đại', 'cực tiểu', 'bảng biến thiên'],
    'm12-b2': ['giá trị lớn nhất', 'giá trị nhỏ nhất', 'trên đoạn', 'lợi nhuận', 'chi phí'],
    'm12-b3': ['tiệm cận đứng', 'tiệm cận ngang', 'tiệm cận xiên', 'tiệm cận'],
    'm12-b4': ['khảo sát', 'tâm đối xứng', 'đồ thị hàm số', 'đường cong'],
    'm12-b6': ['vectơ trong không gian', 'hình hộp', 'tứ diện', 'trọng tâm tứ diện'],
    'm12-b8': ['tọa độ trung điểm', 'tọa độ trọng tâm', 'hình chiếu vuông góc lên trục', 'tọa độ vectơ', 'biểu thức tọa độ'],
    'm12-b9': ['ghép nhóm', 'phương sai', 'độ lệch chuẩn', 'khoảng tứ phân vị', 'khoảng biến thiên'],
    'm12-b11': ['nguyên hàm', 'họ các nguyên hàm', 'họ tất cả các nguyên hàm', '\\int ', 'chi phí cận biên', 'vận tốc tức thời', 'gia tốc', 'điện lượng', 'tốc độ tăng trưởng', 'tốc độ tăng dân số'],
    'm12-b12': ['tích phân', 'int_', 'f(2) - f(1)', 'f(b) - f(a)', 'quãng đường'],
    'm12-b13': ['diện tích hình phẳng', 'khối tròn xoay', 'thể tích'],
    'm12-b14': ['phương trình mặt phẳng', 'mặt phẳng (p)', 'mặt phẳng (q)', 'mặt phẳng (r)', 'mặt phẳng (α)', 'mặt phẳng (β)', 'mặt phẳng (\\alpha)', 'mặt phẳng (\\beta)', 'mặt phẳng (oxy)', 'mặt phẳng (oyz)', 'mặt phẳng (ozx)', 'mặt phẳng oxy', 'mặt phẳng oyz', 'mặt phẳng ozx', 'mặt phẳng tọa độ', 'vectơ pháp tuyến', 'của mặt phẳng', 'đến mặt phẳng', 'hai mặt phẳng', 'các mặt phẳng', 'mặt phẳng vuông góc', 'mặt phẳng song song', 'theo đoạn chắn', 'song song với mặt phẳng', 'vuông góc với mặt phẳng', 'tích có hướng', 'đồng phẳng', 'mặt phẳng đi qua', 'mặt phẳng chứa', 'mái kính', 'vách ngăn', 'bức tường phẳng'],
    'm12-b15': ['phương trình đường thẳng', 'đường thẳng d', 'vectơ chỉ phương', 'phương trình tham số', 'phương trình chính tắc', 'hai đường thẳng chéo nhau', 'góc giữa đường thẳng'],
    'm12-b17': ['phương trình mặt cầu', 'mặt cầu (s)', 'tâm và bán kính', 'tọa độ tâm i và bán kính'],
    'm12-b18': ['xác suất có điều kiện', 'toàn phần', 'bayes', 'biến cố'],
    // Tin học 12 ICT
    'it12-b1': ['trí tuệ nhân tạo', 'ai', 'ani', 'agi', 'deepfake', 'học máy', 'trợ lí ảo'],
    'it12-b3': ['router', 'switch', 'hub', 'access point', 'modem', 'dns', 'tcp/ip', 'địa chỉ ip', 'mạng lan'],
    'it12-b6': ['nhân văn', 'thế giới ảo', 'ứng xử', 'không gian mạng', 'ngôn từ'],
    'it12-b7': ['html', '<table>', '<form>', '<input>', '<h1>', '<a ', 'siêu liên kết', 'biểu mẫu', 'href', 'radio', 'checkbox'],
    'it12-b13': ['css', 'color:', 'margin', 'padding', 'border', 'class=', 'id=', 'bộ chọn'],
    'it12-b22': ['hdmi', 'usb', 'bluetooth', 'máy chiếu', 'máy in', 'driver', 'chia sẻ máy in', 'thiết bị số'],
    'it12-b24': ['website', 'header', 'footer', 'navigation', 'google sites', 'wordpress', 'xuất bản'],
    // Ngữ văn (THCS & THPT)
    'lit8-b1': ['truyện lịch sử', 'đường luật', 'thất ngôn bát cú', 'từ láy', 'đảo ngữ'],
    'lit10-b1': ['thần thoại', 'sử thi', 'đăm săn', 'không gian sử thi', 'nhân vật anh hùng'],
    'lit11-b1': ['người kể chuyện', 'điểm nhìn', 'ngôi thứ nhất', 'ngôi thứ ba', 'cấu tứ', 'trữ tình'],
    'lit11-b2': ['nghị luận', 'luận điểm', 'dẫn chứng', 'bi kịch', 'xung đột'],
    'lit12-b1': ['tiểu thuyết', 'thơ hiện đại', 'hình tượng thơ'],
    'lit12-b2': ['lập luận', 'hài kịch', 'kì ảo', 'nghị luận xã hội'],
    // Tiếng Anh (THCS & THPT)
    'eng10-u13': ['family life', 'household chores', 'environment', 'carbon footprint', 'music'],
    'eng11-u13': ['healthy life', 'balanced diet', 'generation gap', 'cities of the future', 'green cities', 'sustainable'],
    'eng11-u45': ['asean', 'global warming', 'greenhouse gases', 'climate change', 'emissions'],
    'eng12-u13': ['life stories', 'multicultural', 'green living', 'recyclable', 'eco-friendly'],
    // KHTN THCS
    'khtn6-b2': ['đo chiều dài', 'khối lượng', 'hệ si', 'kilôgam', 'nhiệt kế'],
    'khtn7-b3': ['tốc độ', 'quãng đường', 'đồ thị quãng đường', 'an toàn giao thông'],
    'khtn8-b1': ['phản ứng hóa học', 'bảo toàn khối lượng', 'mol', 'tỉ khối', 'khối lượng mol'],
    'khtn8-b2': ['acid', 'base', 'thang ph', 'quỳ tím', 'oxide', 'muối', 'phân bón'],
    'khtn8-b3': ['khối lượng riêng', 'áp suất', 'archimedes', 'lực đẩy'],
    'khtn9-b1': ['động năng', 'thế năng', 'cơ năng', 'công suất'],
    // Vật lí THPT
    'phy10-b4': ['định luật newton', 'hợp lực', 'gia tốc', 'quán tính', 'lực ma sát'],
    'phy11-b1': ['dao động điều hòa', 'biên độ', 'chu kì', 'tần số góc', 'pha ban đầu'],
    'phy11-b3': ['sóng cơ', 'bước sóng', 'sóng ngang', 'sóng dọc', 'sóng điện từ'],
    'phy12-b2': ['nhiệt dung riêng', 'nhiệt lượng', 'nhiệt nóng chảy', 'nhiệt hóa hơi'],
    // Hóa học THPT
    'chem10-b1': ['proton', 'neutron', 'electron', 'hạt nhân nguyên tử', 'đồng vị'],
    'chem11-b1': ['cân bằng hóa học', 'ph của dung dịch', 'chuẩn độ', 'acid mạnh', 'base mạnh'],
    'chem11-b2': ['nitrogen', 'ammonia', 'nh3', 'haber', 'nitric acid', 'sulfuric acid'],
    'chem12-b1': ['ester', 'lipid', 'ethyl acetate', 'xà phòng hóa', 'chất giặt rửa'],
    'chem12-b2': ['glucose', 'fructose', 'saccharose', 'tinh bột', 'cellulose', 'lên men rượu'],
    // Sinh học THPT
    'bio10-b3': ['tế bào nhân sơ', 'tế bào nhân thực', 'ti thể', 'ribosome', 'atp', 'bào quan'],
    'bio11-b1': ['quang hợp', 'diệp lục', 'chlorophyll', 'hô hấp thực vật', 'trao đổi nước'],
    'bio11-b2': ['tuần hoàn kín', 'huyết áp', 'miễn dịch', 'tiêu hóa', 'cân bằng nội môi'],
    'bio12-b1': ['dna', 'nucleotide', 'adenine', 'guanine', 'phiên mã', 'dịch mã', 'operon lac'],
    'bio12-b2': ['mendel', 'quy luật phân li', 'nhiễm sắc thể', 'allele', 'hoán vị gene'],
    // Lịch sử & Địa lí THCS, Lịch sử THPT, Địa lí THPT
    'lsdl6-b3': ['tự quay quanh trục', 'ngày và đêm', 'kinh tuyến', 'vĩ tuyến', 'tỉ lệ bản đồ'],
    'lsdl8-b1': ['quang trung', 'ngọc hồi', 'đống đa', 'tây sơn', 'cách mạng công nghiệp'],
    'lsdl8-b2': ['nhiệt đới ẩm gió mùa', 'gió mùa', 'địa hình việt nam', 'thủy văn'],
    'lsdl9-b1': ['cách mạng tháng tám', '1945', 'đảng cộng sản', 'chiến tranh thế giới'],
    'hist10-b2': ['ai cập cổ đại', 'kim tự tháp', 'lưỡng hà', 'hy lạp', 'la mã', 'phục hưng'],
    'hist11-b1': ['cách mạng tháng mười nga', '1917', 'lênin', 'chủ nghĩa tư bản', 'chủ nghĩa xã hội'],
    'hist12-b1': ['liên hợp quốc', 'ianta', 'trật tự đa cực', 'asean', '1967', '1995'],
    'hist12-b2': ['điện biên phủ', 'kháng chiến chống pháp', 'chống mĩ', '1954', '1975'],
    'geo10-b1': ['phương pháp kí hiệu', 'bản đồ', 'chấm điểm', 'khoanh vùng', 'đường chuyển động'],
    'geo11-b1': ['hdi', 'chỉ số phát triển con người', 'toàn cầu hóa', 'khu vực hóa', 'gni'],
    'geo12-b1': ['nội chí tuyến', 'bức xạ', 'nhiệt đới ẩm gió mùa', 'dân cư', 'đô thị hóa'],
    'geo12-b2': ['mật độ dân số', 'chuyển dịch cơ cấu', 'nông lâm thủy sản', 'công nghiệp'],
    'geo12-b4': ['đông nam bộ', 'tây ninh', 'hồ dầu tiếng', 'đồng bằng sông cửu long', 'biển đông'],
    // GDCD THCS, GDKT&PL THPT, Công nghệ
    'gdcd6-b1': ['tự lập', 'truyền thống gia đình', 'yêu thương con người', 'siêng năng'],
    'gdcd7-b1': ['giữ chữ tín', 'di sản văn hóa', 'tự hào truyền thống', 'quan tâm cảm thông'],
    'gdcd8-b1': ['đa dạng văn hóa', 'lẽ phải', 'bảo vệ môi trường', 'lao động cần cù'],
    'gdcd8-b2': ['kế hoạch chi tiêu', 'tiết kiệm', 'bạo lực gia đình', 'quyền lao động'],
    'gdcd9-b2': ['tiêu dùng thông minh', 'vi phạm pháp luật', 'trách nhiệm pháp lí', 'đóng thuế'],
    'ktpl10-b1': ['ngân sách nhà nước', 'thuế', 'thị trường', 'cơ chế thị trường', 'chủ thể kinh tế'],
    'ktpl11-b1': ['cung cầu', 'cạnh tranh', 'lạm phát', 'thất nghiệp', 'giá cả thị trường'],
    'ktpl11-b3': ['bình đẳng trước pháp luật', 'quyền dân chủ', 'bầu cử', 'khiếu nại', 'tố cáo'],
    'ktpl12-b1': ['tăng trưởng kinh tế', 'phát triển kinh tế', 'bảo hiểm y tế', 'an sinh xã hội', 'hội nhập'],
    'tech6-b1': ['ngôi nhà thông minh', 'nhà ở', 'tiết kiệm năng lượng'],
    'tech7-b1': ['nhân giống vô tính', 'chiết cành', 'ghép cành', 'trồng trọt'],
    'tech8-b1': ['bản vẽ kĩ thuật', 'tcvn', 'nét đứt mảnh', 'hình chiếu vuông góc'],
    'tech9-b2': ['công tơ điện', 'mạng điện trong nhà', 'thiết bị đóng cắt', 'dụng cụ đo điện'],
    'tech10-b1': ['quy trình thiết kế kĩ thuật', 'đánh giá công nghệ', 'vẽ kĩ thuật'],
    'tech11-b3': ['động cơ đốt trong', '4 kì', 'trục khuỷu', 'nạp nén nổ thải'],
    'tech12-b2': ['aptomat chống giật', 'an toàn điện', 'mạch điện xoay chiều', 'tiết kiệm điện năng']
  };

  const UNIT_TOKEN_STOPWORDS = new Set([
    'trong', 'không', 'gian', 'được', 'tính', 'toán', 'thực', 'tiễn', 'nhận', 'biết',
    'hiểu', 'dụng', 'giải', 'viết', 'biểu', 'thức', 'công', 'điểm', 'phép', 'hình',
    'bằng', 'giữa', 'theo', 'dạng', 'nhau', 'xác', 'định', 'điều', 'kiện', 'tổng',
    'hiệu', 'cách', 'khối', 'chất', 'liệu', 'lượng', 'trình', 'phương', 'trục', 'người',
    'quyết', 'thông', 'trường', 'nhiều', 'khác', 'thành', 'chính', 'cơ', 'bản', 'đơn',
    'giản', 'phân', 'tích', 'tiến', 'hành', 'dưới', 'trên', 'phần', 'một', 'bài', 'chương'
  ]);

  function classifyLevel(text, type, hint) {
    if (hint) return hint;
    const t = String(text || '').toLowerCase();
    if (/thực tế|lợi nhuận|chi phí|tối đa|tối thiểu|nhiều nhất|ít nhất|chứng minh|tối ưu|lập phương trình|giải bài toán|thiết kế|xử lí sự cố|đánh giá rủi ro|một xưởng|một tàu|đo đạc/.test(t)) {
      return 'vd';
    }
    if (/nào sau đây|phát biểu nào|mệnh đề nào|công thức nào|khái niệm|định nghĩa|là gì|kí hiệu nào|bằng bao nhiêu.*\?$|cặp thẻ nào/.test(t) && t.length < 220) {
      return 'biet';
    }
    if (type === 'essay') return 'vd';
    if (type === 'short') return t.length > 180 ? 'vd' : 'hieu';
    return t.length > 150 ? 'hieu' : 'biet';
  }

  function classifyCompetency(text, subject, level) {
    const t = String(text || '').toLowerCase();
    const s = subject || 'math';
    if (s === 'it') {
      if (/đạo đức|bản quyền|pháp luật|nhân văn|lừa đảo|deepfake|an toàn|riêng tư|mật khẩu/.test(t)) return 'NLb';
      if (/python|html|css|sql|thuật toán|chương trình|câu lệnh|vòng lặp|truy vấn|biểu mẫu|switch|router|thiết kế/.test(t)) return 'NLc';
      return 'NLa';
    }
    if (s === 'math') {
      if (/thực tế|lợi nhuận|chi phí|xưởng|tàu|hồ nước|bóng chuyền|nhiệt độ|máy bay|dân số|chiều cao/.test(t)) return 'MH';
      if (level === 'biet') return 'TD';
      return 'GQ';
    }
    if (s === 'lit') {
      if (/viết\s+bài|nghị luận|đoạn văn|bài văn|kể lại|phân tích tác phẩm|thuyết minh/.test(t)) return 'V';
      if (/biện pháp tu từ|hình tượng|giá trị nhân đạo|giá trị hiện thực|nghệ thuật|cảm hứng/.test(t)) return 'VH';
      return 'ĐH';
    }
    if (s === 'eng') {
      if (/write|essay|paragraph|letter|email|rewrite|combine the sentences|rearrange/.test(t)) return 'V';
      if (/passage|read the following|according to the text|main idea|closest in meaning|best title/.test(t)) return 'ĐH';
      if (/dialogue|conversation|speaking|respond|thank you|could you/.test(t)) return 'GT';
      return 'KTNN';
    }
    if (s === 'lsdl') {
      const isGeo = /địa lí|khí hậu|sông ngòi|địa hình|bản đồ|kinh độ|vĩ độ|dân số|biển đảo|đất đai|nhiệt đới|mưa|gió mùa/.test(t);
      if (level === 'vd') return 'VDKT';
      if (isGeo) return level === 'biet' ? 'NTĐL' : 'THĐL';
      return level === 'biet' ? 'NTLS' : 'THLS';
    }
    const comps = (ExamApp.Presets && typeof ExamApp.Presets.getCompetenciesBySubject === 'function')
      ? ExamApp.Presets.getCompetenciesBySubject(s)
      : [];
    if (comps && comps.length > 0) {
      if (level === 'biet') return comps[0].code;
      if (level === 'vd') return (comps[2] || comps[1] || comps[0]).code;
      return (comps[1] || comps[0]).code;
    }
    return (ExamApp.Presets && ExamApp.Presets.getDefaultCompCode) ? ExamApp.Presets.getDefaultCompCode(s) : 'TD';
  }

  function classifyQuestionsOffline(questions, profile) {
    const chapters = ExamApp.Store.getCurriculumForProfile(profile);
    const sem = profile.meta.semester || 'all';
    const units = [];
    chapters.forEach(ch => {
      ch.units.forEach(u => {
        const kws = new Set();
        [ch.name, u.name, ...(u.yccd.biet || []), ...(u.yccd.hieu || []), ...(u.yccd.vd || [])]
          .join(' ')
          .toLowerCase()
          .split(/[\s,\.;:\(\)\-\/]+/)
          .filter(w => w.length >= 4 && !UNIT_TOKEN_STOPWORDS.has(w))
          .forEach(w => kws.add(w));
        const unitShortTitle = String(u.name || '').toLowerCase().replace(/^bài\s+\d+\.?\s*/i, '').trim();
        units.push({
          chapterId: ch.id,
          chapterName: ch.name,
          semester: ch.semester,
          unitId: u.id,
          unitName: u.name,
          unitShortTitle,
          keywords: Array.from(kws)
        });
      });
    });

    const fallbackUnit = units.find(u => sem === 'all' || u.semester === sem) || units[0] || {
      chapterId: 'custom', chapterName: 'Chủ đề chung', unitId: 'custom_u1', unitName: 'Đơn vị kiến thức chưa phân loại'
    };

    return questions.map(q => {
      const fullTxt = [q.content, ...(q.options || []), ...((q.tfItems || []).map(i => i.text))].join(' ');
      const low = fullTxt.toLowerCase().replace(/\$/g, '');
      const noAcc = stripAccents(low);

      // Tín hiệu phương trình mặt phẳng chuẩn ax + by + cz + d = 0 trong Oxyz
      const hasPlaneEq3D = /\((?:[pqrαβ]|\\alpha|\\beta)\)\s*:\s*[^,;]{0,40}[xyz][^,;]{0,40}=/.test(low)
        || (/(?:mặt\s*phẳng|bức\s*tường\s*phẳng|mái\s*kính)/.test(low) && /\boxyz\b/.test(low));

      let bestUnit = fallbackUnit;
      let bestScore = -1;

      units.forEach(u => {
        let score = (sem === 'all' || u.semester === sem) ? 1 : 0;
        if (u.unitShortTitle && u.unitShortTitle.length >= 7 && low.includes(u.unitShortTitle)) {
          score += 28;
        }
        const explicitKws = DOMAIN_KEYWORDS[u.unitId] || [];
        explicitKws.forEach(kw => {
          const kLow = kw.toLowerCase();
          if (low.includes(kLow) || noAcc.includes(stripAccents(kw))) {
            score += kLow.length >= 12 ? 30 : 22;
          }
        });
        if (u.unitId === 'm12-b14' && hasPlaneEq3D) {
          score += 26;
        }
        u.keywords.forEach(kw => {
          if (low.includes(kw)) score += 1;
        });
        if (score > bestScore) {
          bestScore = score;
          bestUnit = u;
        }
      });

      const level = classifyLevel(fullTxt, q.type, q.levelHint);
      const competency = classifyCompetency(fullTxt, profile.meta.subject, level);

      // Phân mức độ & năng lực cho từng ý Đúng - Sai
      let tfItems = q.tfItems;
      if (q.type === 'tf' && Array.isArray(tfItems)) {
        tfItems = tfItems.map((it, idx) => {
          const itLv = it.level || ['biet', 'hieu', 'hieu', 'vd'][idx] || 'hieu';
          const itComp = it.competency || classifyCompetency(fullTxt + ' ' + it.text, profile.meta.subject, itLv);
          return { text: it.text, correct: Boolean(it.correct), level: itLv, competency: itComp };
        });
      }

      return {
        type: q.type,
        chapterId: bestUnit.chapterId,
        chapterName: bestUnit.chapterName,
        unitId: bestUnit.unitId,
        unitName: bestUnit.unitName,
        level,
        competency,
        content: q.content,
        options: q.options,
        answer: q.answer,
        tfItems,
        rubric: q.rubric,
        solution: q.solution || '',
        imageDataUrl: q.imageDataUrl || '',
        yccdHint: q.yccdHint || null
      };
    });
  }

  // ================= 6. DỰNG TỰ ĐỘNG MA TRẬN, ĐẶC TẢ & ĐỀ GỐC =================
  const GRADE_SIGNATURE_PATTERNS = {
    math: {
      12: [
        /\boxyz\b/i, /trong\s*không\s*gian\s*\$?oxyz/i, /phương\s*trình\s*mặt\s*phẳng/i, /vect[ơo]\s*pháp\s*tuyến/i,
        /phương\s*trình\s*mặt\s*cầu/i, /mặt\s*phẳng\s*\([pqrαβ]/i, /nguyên\s*hàm/i, /tích\s*phân|\\int/i,
        /tiệm\s*cận\s*(?:đứng|ngang|xiên)/i, /bảng\s*biến\s*thiên|cực\s*đại|cực\s*tiểu|đồng\s*biến|nghịch\s*biến/i,
        /xác\s*suất\s*có\s*điều\s*kiện|công\s*thức\s*bayes|xác\s*suất\s*toàn\s*phần/i,
        /tọa\s*độ\s*trong\s*không\s*gian|tích\s*có\s*hướng|đoạn\s*chắn/i
      ],
      11: [
        /cấp\s*số\s*cộng|cấp\s*số\s*nhân/i, /giới\s*hạn\s*của\s*(?:dãy|hàm)|\\lim/i,
        /hàm\s*số\s*liên\s*tục/i, /phương\s*trình\s*lượng\s*giác|hàm\s*số\s*lượng\s*giác/i,
        /logarit|hàm\s*số\s*mũ|lũy\s*thừa/i, /đạo\s*hàm\s*của\s*hàm\s*số|tiếp\s*tuyến\s*của\s*đồ\s*thị/i,
        /giao\s*tuyến|hai\s*đường\s*thẳng\s*chéo\s*nhau|góc\s*nhị\s*diện/i
      ],
      10: [
        /mệnh\s*đề\s*(?:phủ\s*định|kéo\s*theo|đảo|tương\s*đương)/i,
        /bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn|hệ\s*bất\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn/i,
        /trong\s*mặt\s*phẳng\s*(?:tọa\s*độ\s*)?\$?oxy\b/i, /nhị\s*thức\s*newton|chỉnh\s*hợp|tổ\s*hợp|hoán\s*vị/i,
        /đường\s*conic|elip|hypebol|parabol|tam\s*thức\s*bậc\s*hai/i
      ],
      9: [
        /căn\s*bậc\s*hai|căn\s*thức\s*bậc\s*hai|hệ\s*hai\s*phương\s*trình\s*bậc\s*nhất\s*hai\s*ẩn/i,
        /định\s*lí\s*vi[èe]te|phương\s*trình\s*bậc\s*hai\s*một\s*ẩn/i,
        /đường\s*tròn\s*ngoại\s*tiếp|tứ\s*giác\s*nội\s*tiếp|góc\s*nội\s*tiếp/i
      ]
    },
    it: {
      12: [/trí\s*tuệ\s*nhân\s*tạo|deepfake|html|css|<table>|<form>|router|switch|tcp\/ip|dns/i],
      11: [/cơ\s*sở\s*dữ\s*liệu|sql|khóa\s*chính|khóa\s*ngoài|select\s+.+\s+from|hệ\s*quản\s*trị/i],
      10: [/python|def\s+\w+|for\s+\w+\s+in\s+range|lưu\s*đồ|mã\s*hóa\s*nhị\s*phân|hệ\s*nhị\s*phân/i]
    }
  };

  function detectBestGradeFromQuestions(questions, subject, fallbackGrade) {
    if (!Array.isArray(questions) || questions.length === 0) return Number(fallbackGrade) || 12;
    const subj = subject || 'math';
    const allowedGrades = (ExamApp.Presets && typeof ExamApp.Presets.getAllowedGrades === 'function')
      ? ExamApp.Presets.getAllowedGrades(subj)
      : [6, 7, 8, 9, 10, 11, 12];
    if (!allowedGrades || allowedGrades.length <= 1) {
      return Number(allowedGrades && allowedGrades[0]) || Number(fallbackGrade) || 12;
    }

    const qTexts = questions.map(q => {
      const raw = [
        q && q.content,
        ...((q && q.options) || []),
        ...(((q && q.tfItems) || []).map(i => i && i.text))
      ].join(' ');
      const cleanLow = raw.toLowerCase().replace(/\$/g, '');
      return { low: cleanLow, noAcc: stripAccents(cleanLow) };
    });

    let bestGrade = Number(fallbackGrade) || allowedGrades[0];
    let bestScore = -1;
    let fallbackScore = 0;

    allowedGrades.forEach(gr => {
      const fakeProf = { meta: { subject: subj, grade: gr, semester: 'all' } };
      const chs = ExamApp.Store.getCurriculumForProfile(fakeProf) || [];
      const sigPats = (GRADE_SIGNATURE_PATTERNS[subj] && GRADE_SIGNATURE_PATTERNS[subj][gr]) || [];
      let score = 0;

      // 1) Điểm chữ ký đặc trưng theo từng câu hỏi (rất chính xác để phân biệt lớp 10 / 11 / 12)
      qTexts.forEach(qt => {
        sigPats.forEach(rx => {
          if (rx.test(qt.low)) score += 35;
        });
      });

      // 2) Điểm cụm từ chuyên đề theo từng câu hỏi (ưu tiên cụm nhiều từ dài >= 8 kí tự)
      chs.forEach(ch => {
        (ch.units || []).forEach(u => {
          const explicitKws = (DOMAIN_KEYWORDS[u.id] || []).filter(kw => String(kw).trim().length >= 5);
          const uLow = String(u.name || '').toLowerCase().replace(/^bài\s+\d+\.?\s*/i, '').trim();
          qTexts.forEach(qt => {
            if (uLow.length >= 8 && qt.low.includes(uLow)) score += 20;
            explicitKws.forEach(kw => {
              const kLow = kw.toLowerCase();
              const weight = kLow.length >= 10 ? 14 : (kLow.length >= 7 ? 7 : 3);
              if (qt.low.includes(kLow) || qt.noAcc.includes(stripAccents(kw))) score += weight;
            });
          });
        });
      });

      if (gr === Number(fallbackGrade)) fallbackScore = score;
      if (score > bestScore) {
        bestScore = score;
        bestGrade = gr;
      }
    });

    // Đổi khối lớp khi khối mới vượt trội rõ rệt so với khối đang chọn
    if (bestGrade !== Number(fallbackGrade) && bestScore >= Math.max(40, fallbackScore * 1.45)) {
      return bestGrade;
    }
    return Number(fallbackGrade) || bestGrade;
  }

  function normalizeAndVerifyClassifiedItems(items, profile) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const chapters = ExamApp.Store.getCurriculumForProfile(profile) || [];
    const unitLookup = new Map();
    chapters.forEach(ch => {
      (ch.units || []).forEach(u => {
        unitLookup.set(u.id, { chapterId: ch.id, chapterName: ch.name, semester: ch.semester || 'all', unit: u });
      });
    });
    const comps = (ExamApp.Presets && ExamApp.Presets.getCompetenciesBySubject)
      ? ExamApp.Presets.getCompetenciesBySubject(profile.meta.subject)
      : [];
    const validCompCodes = new Set(comps.map(c => c.code));
    const defaultComp = (ExamApp.Presets && ExamApp.Presets.getDefaultCompCode)
      ? ExamApp.Presets.getDefaultCompCode(profile.meta.subject)
      : 'TD';
    const validLevels = new Set(['biet', 'hieu', 'vd']);

    return items.map(raw => {
      const q = Object.assign({}, raw);
      if (!['mcq', 'tf', 'short', 'essay'].includes(q.type)) q.type = 'mcq';

      let info = q.unitId ? unitLookup.get(q.unitId) : null;
      if (!info) {
        const offlineOne = classifyQuestionsOffline([q], profile)[0];
        if (offlineOne) {
          q.chapterId = offlineOne.chapterId;
          q.chapterName = offlineOne.chapterName;
          q.unitId = offlineOne.unitId;
          q.unitName = offlineOne.unitName;
          info = unitLookup.get(q.unitId);
          if (!validLevels.has(q.level)) q.level = offlineOne.level;
          if (!validCompCodes.has(q.competency)) q.competency = offlineOne.competency;
        }
      }
      if (info) {
        q.chapterId = info.chapterId;
        q.chapterName = info.chapterName;
        q.unitId = info.unit.id;
        q.unitName = info.unit.name;
      }
      if (!validLevels.has(q.level)) {
        const fullTxt = [q.content, ...(q.options || []), ...((q.tfItems || []).map(i => i && i.text))].join(' ');
        q.level = classifyLevel(fullTxt, q.type, q.levelHint);
      }
      if (!validCompCodes.has(q.competency)) {
        q.competency = classifyCompetency(String(q.content || ''), profile.meta.subject, q.level) || defaultComp;
      }
      if (q.type === 'tf') {
        const rawTf = Array.isArray(q.tfItems) ? q.tfItems : [];
        q.tfItems = [0, 1, 2, 3].map(idx => {
          const it = rawTf[idx] || {};
          const lv = validLevels.has(it.level) ? it.level : (['biet', 'hieu', 'hieu', 'vd'][idx] || 'hieu');
          const comp = validCompCodes.has(it.competency)
            ? it.competency
            : (classifyCompetency(String(q.content || '') + ' ' + String(it.text || ''), profile.meta.subject, lv) || q.competency || defaultComp);
          return {
            text: String(it.text || `Ý ${String.fromCharCode(97 + idx)})`),
            correct: Boolean(it.correct),
            level: lv,
            competency: comp
          };
        });
      }
      return q;
    });
  }

  function calibrateWeightsForExam(counts, currentWeights) {
    const mcqCnt = Number(counts.mcq || 0);
    const tfCnt = Number(counts.tf || 0);
    const shortCnt = Number(counts.short || 0);
    const essayCnt = Number(counts.essay || 0);
    const cur = Object.assign({ mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 }, currentWeights || {});

    const totalTn = (w) => ExamApp.Store.round2(mcqCnt * w.mcq + tfCnt * 4 * w.tf + shortCnt * w.short);

    // Nếu không có Tự luận -> ưu tiên tổ hợp thang điểm chuẩn CV 7991 sao cho tổng = 10,00 điểm
    if (essayCnt === 0) {
      const candidates = [
        { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: cur.essayDefault || 1.0 },
        { mcq: 0.25, tf: 0.25, short: 0.25, essayDefault: cur.essayDefault || 1.0 },
        { mcq: 0.2, tf: 0.25, short: 0.5, essayDefault: cur.essayDefault || 1.0 },
        { mcq: 0.5, tf: 0.25, short: 0.5, essayDefault: cur.essayDefault || 1.0 },
        { mcq: 0.3, tf: 0.25, short: 0.5, essayDefault: cur.essayDefault || 1.0 },
        cur
      ];
      for (const cand of candidates) {
        if (Math.abs(totalTn(cand) - 10) < 0.01) return cand;
      }
      // Thử căn chỉnh điểm NLC nếu chỉ có NLC hoặc NLC+Đ/S
      if (mcqCnt > 0 && shortCnt === 0) {
        const rem = 10 - tfCnt * 4 * 0.25;
        const perMcq = Math.round((rem / mcqCnt) * 100) / 100;
        if (perMcq > 0 && Math.abs(perMcq * mcqCnt + tfCnt * 4 * 0.25 - 10) < 0.05) {
          return { mcq: perMcq, tf: 0.25, short: 0.5, essayDefault: cur.essayDefault || 1.0 };
        }
      }
      return candidates[0];
    }

    // Có Tự luận -> giữ chuẩn 0.25 / 0.25 / 0.5 nếu phần TN < 10đ để dành phần còn lại cho Tự luận
    const std = { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: cur.essayDefault || 1.0 };
    if (totalTn(std) < 9.75) return std;
    if (totalTn(cur) < 9.75) return cur;
    return { mcq: 0.25, tf: 0.25, short: 0.25, essayDefault: cur.essayDefault || 1.0 };
  }

  function buildProposedMatrixAndSpec(profile, classifiedList) {
    const verified = normalizeAndVerifyClassifiedItems(classifiedList || [], profile);
    const chapters = ExamApp.Store.getCurriculumForProfile(profile) || [];
    const unitOrder = new Map();
    const unitLookup = new Map();
    let ord = 0;
    chapters.forEach(ch => {
      (ch.units || []).forEach(u => {
        unitOrder.set(u.id, ord++);
        unitLookup.set(u.id, { chapterId: ch.id, chapterName: ch.name, semester: ch.semester || 'all', unit: u });
      });
    });

    const rowMap = new Map();
    const semSet = new Set();
    const qNumsByType = { mcq: 0, tf: 0, short: 0, essay: 0 };

    const getOrCreateRow = (q) => {
      const key = q.unitId || q.unitName || 'custom';
      if (rowMap.has(key)) return rowMap.get(key);
      const info = unitLookup.get(q.unitId);
      const uObj = info ? info.unit : null;
      if (info && info.semester && info.semester !== 'all') semSet.add(info.semester);
      const fmtYccdList = (arr) => Array.isArray(arr)
        ? arr.map(s => '- ' + String(s || '').replace(/^-\s*/, '').trim()).filter(s => s.length > 2).join('\n')
        : (typeof arr === 'string' ? arr.trim() : '');
      const yccd = uObj && uObj.yccd ? {
        biet: fmtYccdList(uObj.yccd.biet),
        hieu: fmtYccdList(uObj.yccd.hieu),
        vd: fmtYccdList(uObj.yccd.vd)
      } : { biet: '', hieu: '', vd: '' };

      const row = {
        id: ExamApp.Store.uid('row'),
        chapterId: (info && info.chapterId) || q.chapterId || 'custom',
        chapterName: (info && info.chapterName) || q.chapterName || 'Chủ đề bổ sung',
        unitId: q.unitId || key,
        unitName: (uObj && uObj.name) || q.unitName || 'Đơn vị kiến thức',
        counts: {
          mcq: { biet: 0, hieu: 0, vd: 0 },
          tf: { biet: 0, hieu: 0, vd: 0 },
          short: { biet: 0, hieu: 0, vd: 0 },
          essay: { biet: 0, hieu: 0, vd: 0 }
        },
        essayPoints: 0,
        yccd,
        compCodes: {},
        _qRefs: {
          mcq: { biet: [], hieu: [], vd: [] },
          tf: { biet: [], hieu: [], vd: [] },
          short: { biet: [], hieu: [], vd: [] },
          essay: { biet: [], hieu: [], vd: [] }
        }
      };
      rowMap.set(key, row);
      return row;
    };

    let mcqCnt = 0, tfCnt = 0, shortCnt = 0, essayCnt = 0;
    verified.forEach(q => {
      const row = getOrCreateRow(q);
      if (q.type === 'tf') {
        tfCnt++;
        qNumsByType.tf++;
        const qNum = qNumsByType.tf;
        (q.tfItems || []).forEach((it, ii) => {
          const lv = it.level || 'hieu';
          row.counts.tf[lv] = (row.counts.tf[lv] || 0) + 1;
          row.compCodes[`tf-${lv}`] = it.competency || q.competency || ExamApp.Presets.getDefaultCompCode(profile.meta.subject);
          row._qRefs.tf[lv].push(`C${qNum}${String.fromCharCode(97 + ii)}`);
        });
      } else {
        if (q.type === 'mcq') { mcqCnt++; qNumsByType.mcq++; }
        else if (q.type === 'short') { shortCnt++; qNumsByType.short++; }
        else { essayCnt++; qNumsByType.essay++; }
        const qNum = qNumsByType[q.type];
        const lv = q.level || 'hieu';
        row.counts[q.type][lv] = (row.counts[q.type][lv] || 0) + 1;
        row.compCodes[`${q.type}-${lv}`] = q.competency || ExamApp.Presets.getDefaultCompCode(profile.meta.subject);
        row._qRefs[q.type][lv].push(`C${qNum}`);
      }
      if (q.yccdHint && q.level && !row.yccd[q.level]) {
        row.yccd[q.level] = '- ' + String(q.yccdHint).replace(/^-\s*/, '').trim();
      }
    });

    const sortedRows = Array.from(rowMap.values()).sort((a, b) => {
      const oa = unitOrder.has(a.unitId) ? unitOrder.get(a.unitId) : 9999;
      const ob = unitOrder.has(b.unitId) ? unitOrder.get(b.unitId) : 9999;
      return oa - ob;
    });

    const weights = calibrateWeightsForExam({ mcq: mcqCnt, tf: tfCnt, short: shortCnt, essay: essayCnt }, profile.meta.weights);
    const tnPts = ExamApp.Store.round2(mcqCnt * weights.mcq + tfCnt * 4 * weights.tf + shortCnt * weights.short);
    if (essayCnt > 0 && tnPts < 10) {
      const remEssay = ExamApp.Store.round2(10 - tnPts);
      const perEssay = Math.round((remEssay / essayCnt) * 4) / 4;
      let distributed = 0;
      const essayRows = sortedRows.filter(r => (r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vd) > 0);
      essayRows.forEach((r, idx) => {
        const c = r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vd;
        if (idx === essayRows.length - 1) {
          r.essayPoints = ExamApp.Store.round2(Math.max(0.25, remEssay - distributed));
        } else {
          r.essayPoints = ExamApp.Store.round2(Math.max(0.25, c * perEssay));
          distributed = ExamApp.Store.round2(distributed + r.essayPoints);
        }
      });
    }

    // Tính tổng điểm & tỷ lệ % Biết / Hiểu / Vận dụng đúng theo đề nhập
    const byTypePts = {
      mcq: ExamApp.Store.round2(mcqCnt * weights.mcq),
      tf: ExamApp.Store.round2(tfCnt * 4 * weights.tf),
      short: ExamApp.Store.round2(shortCnt * weights.short),
      essay: ExamApp.Store.round2(sortedRows.reduce((s, r) => s + (Number(r.essayPoints) || 0), 0))
    };
    const totalPoints = ExamApp.Store.round2(byTypePts.mcq + byTypePts.tf + byTypePts.short + byTypePts.essay);

    const byLevelPts = { biet: 0, hieu: 0, vd: 0 };
    sortedRows.forEach(r => {
      const eCnt = r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vd;
      const ePer = eCnt > 0 ? ((Number(r.essayPoints) || 0) / eCnt) : 0;
      ['biet', 'hieu', 'vd'].forEach(lv => {
        byLevelPts[lv] += (r.counts.mcq[lv] || 0) * weights.mcq
          + (r.counts.tf[lv] || 0) * weights.tf
          + (r.counts.short[lv] || 0) * weights.short
          + (r.counts.essay[lv] || 0) * ePer;
      });
    });
    const byLevelPct = {
      biet: totalPoints > 0 ? Math.round((byLevelPts.biet / totalPoints) * 100) : 0,
      hieu: totalPoints > 0 ? Math.round((byLevelPts.hieu / totalPoints) * 100) : 0,
      vd: totalPoints > 0 ? Math.round((byLevelPts.vd / totalPoints) * 100) : 0
    };
    const pctDiff = 100 - (byLevelPct.biet + byLevelPct.hieu + byLevelPct.vd);
    if (totalPoints > 0 && Math.abs(pctDiff) <= 2) {
      if (byLevelPts.hieu > 0) byLevelPct.hieu += pctDiff;
      else if (byLevelPts.biet > 0) byLevelPct.biet += pctDiff;
      else byLevelPct.vd += pctDiff;
    }

    const detectedSemester = semSet.size === 1 ? Array.from(semSet)[0] : (semSet.size > 1 ? 'all' : (profile.meta.semester || 'all'));
    const warnings = [];
    if (Math.abs(totalPoints - 10) >= 0.05) {
      warnings.push(`Tổng điểm hiện tại là ${totalPoints.toFixed(2)}đ (khác 10,00đ) — thầy/cô có thể tinh chỉnh lại thang điểm ở Tab 1.`);
    }

    return {
      verifiedItems: verified,
      matrixRows: sortedRows,
      targets: { mcqCount: mcqCnt, tfCount: tfCnt, shortCount: shortCnt, essayCount: essayCnt },
      weights,
      totalPoints,
      byTypePts,
      byLevelPts: {
        biet: ExamApp.Store.round2(byLevelPts.biet),
        hieu: ExamApp.Store.round2(byLevelPts.hieu),
        vd: ExamApp.Store.round2(byLevelPts.vd)
      },
      byLevelPct,
      detectedSemester,
      warnings
    };
  }

  function applyImportedToProfile(profile, classifiedList, opts) {
    const o = Object.assign({ updateMatrix: true, saveToBank: true }, opts || {});
    const proposal = buildProposedMatrixAndSpec(profile, classifiedList);
    const verifiedList = proposal.verifiedItems;

    if (o.updateMatrix) {
      // Bỏ trường nội bộ _qRefs trước khi lưu vào profile.matrixRows
      profile.matrixRows = proposal.matrixRows.map(r => {
        const cleanRow = Object.assign({}, r);
        delete cleanRow._qRefs;
        return cleanRow;
      });
      profile.meta.targets = proposal.targets;
      profile.meta.weights = Object.assign({}, profile.meta.weights || {}, proposal.weights);
      if (proposal.detectedSemester && proposal.detectedSemester !== profile.meta.semester) {
        profile.meta.semester = proposal.detectedSemester;
      }
      if (o.duration && Number(o.duration) >= 15 && Number(o.duration) <= 180) {
        profile.meta.duration = Number(o.duration);
      }
      if (o.examTitle && String(o.examTitle).trim()) {
        profile.meta.examName = String(o.examTitle).trim();
      }
    }

    if (o.saveToBank) {
      const assigned = { mcq: [], tf: [], short: [], essay: [] };
      verifiedList.forEach(q => {
        const saved = ExamApp.Store.upsertQuestion({
          subject: profile.meta.subject,
          grade: Number(profile.meta.grade),
          chapterId: q.chapterId,
          unitId: q.unitId,
          type: q.type,
          level: q.level,
          competency: q.competency,
          content: q.content,
          options: q.options,
          answer: q.answer,
          tfItems: q.tfItems,
          rubric: q.rubric,
          solution: q.solution,
          svg: q.svg || '',
          imageDataUrl: q.imageDataUrl || '',
          sourceFile: o.sourceFile || q.sourceFile || ''
        });
        if (assigned[q.type]) assigned[q.type].push(saved.id);
      });
      profile.assignedQuestions = assigned;
      profile.mixedVariants = [];
    }

    profile.updatedAt = new Date().toISOString();
    ExamApp.Store.save();
    return proposal;
  }

  const SUBJECT_DETECT_PATTERNS = [
    { id: 'lsdl', pats: [/lịch\s*sử\s*(?:và|&)\s*địa\s*lí/i, /\bls\s*&\s*đl\b/i, /\blsdl\b/i] },
    { id: 'ktpl', pats: [/kinh\s*tế\s*(?:và|&)\s*pháp\s*luật/i, /\bgdkt\s*&?\s*pl\b/i, /\bktpl\b/i] },
    { id: 'gdcd', pats: [/giáo\s*dục\s*công\s*dân/i, /\bgdcd\b/i] },
    { id: 'khtn', pats: [/khoa\s*học\s*tự\s*nhiên/i, /\bkhtn\b/i] },
    { id: 'lit', pats: [/ngữ\s*văn/i, /\bngu[\s_-]*van\b/i, /\bmôn\s*văn\b/i] },
    { id: 'eng', pats: [/tiếng\s*anh/i, /\btieng[\s_-]*anh\b/i, /\benglish\b/i] },
    { id: 'phy', pats: [/vật\s*l[íi]/i, /\bvat[\s_-]*l[iy]\b/i] },
    { id: 'chem', pats: [/hóa\s*học/i, /\bhoa[\s_-]*hoc\b/i] },
    { id: 'bio', pats: [/sinh\s*học/i, /\bsinh[\s_-]*hoc\b/i] },
    { id: 'hist', pats: [/lịch\s*sử/i, /\blich[\s_-]*su\b/i] },
    { id: 'geo', pats: [/địa\s*l[íi]/i, /\bdia[\s_-]*l[iy]\b/i] },
    { id: 'tech', pats: [/công\s*nghệ/i, /\bcong[\s_-]*nghe\b/i] },
    { id: 'it', pats: [/tin\s*học/i, /\btin[\s_-]*hoc\b/i, /\bmôn\s*tin\b/i, /(?:^|[\s_-])tin(?:[\s_-]|$)/i] },
    { id: 'math', pats: [/\btoán(?:\s*học)?\b/i, /\btoan[\s_-]*(?:hoc)?\b/i] }
  ];

  function extractExamHeaderMeta(text, fileName, extraMetaText) {
    const head = String(text || '').split('\n').slice(0, 30).join(' ');
    const combined = `${String(extraMetaText || '')} ${String(fileName || '')} ${head}`.trim();
    const noAcc = stripAccents(combined);
    let subject = null;
    for (const entry of SUBJECT_DETECT_PATTERNS) {
      if (entry.pats.some(rx => rx.test(combined) || rx.test(noAcc))) {
        subject = entry.id;
        break;
      }
    }
    let grade = null;
    const grM = combined.match(/(?:toán(?:\s*học)?|tin(?:\s*học)?|ngữ\s*văn|tiếng\s*anh|khoa\s*học\s*tự\s*nhiên|vật\s*l[íi]|hóa\s*học|sinh\s*học|lịch\s*sử\s*(?:và|&)\s*địa\s*l[íi]|lịch\s*sử|địa\s*l[íi]|giáo\s*dục\s*công\s*dân|(?:giáo\s*dục\s*)?kinh\s*tế\s*(?:và|&)\s*pháp\s*luật|gdkt\s*&?\s*pl|khtn|gdcd|ktpl|ls\s*&\s*đl|công\s*nghệ|lớp|lop|toan|tin)[\s_:\-,]*(1[0-2]|[6-9])\b/i);
    if (grM) {
      grade = Number(grM[1]);
    } else if (fileName) {
      const fnM = String(fileName).match(/(?:^|[^0-9])(1[0-2]|[6-9])(?:[^0-9]|$)/);
      if (fnM) grade = Number(fnM[1]);
    }
    if (subject && ['phy', 'chem', 'bio', 'hist', 'geo', 'ktpl'].includes(subject) && grade && grade < 10) grade = 10;
    if (subject && ['khtn', 'lsdl', 'gdcd'].includes(subject) && grade && grade > 9) grade = 9;

    let duration = null;
    const durM = head.match(/thời\s*gian\s*(?:làm\s*bài)?\s*[:\-]?\s*(\d{2,3})\s*phút/i)
      || combined.match(/\b(15|30|45|50|60|90|120)\s*phút\b/i);
    if (durM) {
      const d = Number(durM[1]);
      if (d >= 15 && d <= 180) duration = d;
    }

    let examTitle = '';
    const headLines = String(text || '').split('\n').slice(0, 20).map(l => l.trim()).filter(Boolean);
    for (const line of headLines) {
      if (/^(?:đề\s*(?:kiểm\s*tra|thi|ôn\s*tập|tham\s*khảo|minh\s*họa)|kiểm\s*tra\s*(?:giữa|cuối|định\s*kì|thường\s*xuyên))/i.test(line) && line.length <= 120) {
        examTitle = line.replace(/\s+/g, ' ').trim();
        break;
      }
    }

    return { subject, grade, duration, examTitle };
  }

  function detectPdfMathTypeHint(text) {
    const t = String(text || '');
    if (!t || t.length < 40) return false;
    const hasQuestions = /Câu\s+\d+\s*[\.\:\)]/i.test(t);
    const hasMathTopic = /vect[ơo]|tọa độ|lăng trụ|hình hộp|hình chóp|hàm số|đạo hàm|tích phân|Oxyz/i.test(t);
    const hasDollarLatex = /\$[^$\n]+\$/.test(t);
    const hasGarbledPdfMath = /[\uFFFD]/.test(t) || /\n\s*[xyz]\s*\n/.test(t) || (/\b(?:BA|BC|BB|CD|MN|PQ|EQ)\b/.test(t) && /vect[ơo]/i.test(t) && !hasDollarLatex);
    return hasQuestions && hasMathTopic && (!hasDollarLatex || hasGarbledPdfMath);
  }

  async function autoIngestFile(file, opts) {
    if (!file) throw new Error('Không tìm thấy tệp đầu vào.');
    const o = Object.assign({
      subject: 'auto',
      grade: 'auto',
      autoAiOnScan: true
    }, opts || {});
    const fileName = file.name || 'document.pdf';
    const lower = fileName.toLowerCase();
    const ext = lower.endsWith('.docx') ? 'docx'
      : (lower.endsWith('.pdf') ? 'pdf'
        : (lower.endsWith('.tex') ? 'tex' : 'txt'));

    let rawText = '';
    let pdfBase64 = '';
    let pdfMetaTitle = '';
    let pdfIsImageOnly = false;
    let pdfIsIExam = false;
    let docxImages = {};
    let statsNote = '';

    if (ext === 'docx') {
      const buf = await file.arrayBuffer();
      const docRes = await extractDocxWithImages(buf);
      rawText = docRes.text || '';
      docxImages = docRes.images || {};
      const st = docRes.stats || {};
      const parts = [];
      if (st.mathTypeTotal) parts.push(`giải mã ${st.mathTypeDecoded}/${st.mathTypeTotal} công thức MathType`);
      if (st.imageCount) parts.push(`${st.imageCount} hình vẽ`);
      if (parts.length > 0) statsNote = parts.join(', ');
    } else if (ext === 'pdf') {
      const buf = await file.arrayBuffer();
      pdfBase64 = arrayBufferToBase64(buf);
      const pdfRes = await extractPdfText(buf);
      rawText = (pdfRes && pdfRes.text) ? pdfRes.text : '';
      pdfMetaTitle = (pdfRes && pdfRes.metaTitle) ? pdfRes.metaTitle : '';
      pdfIsImageOnly = Boolean(pdfRes && pdfRes.isImageOnly);
      pdfIsIExam = Boolean(pdfRes && /iexam/i.test(`${pdfRes.metaCreator || ''} ${pdfRes.metaProducer || ''}`));
      if (rawText.trim().length <= 20) {
        statsNote = (pdfRes && pdfRes.reason) || (pdfIsIExam ? 'PDF iExam dạng ảnh' : 'PDF scan/ảnh');
      }
    } else {
      rawText = await file.text();
    }

    const hm = extractExamHeaderMeta(rawText, fileName, pdfMetaTitle);
    const activeProf = (ExamApp.Store && ExamApp.Store.getActiveProfile) ? ExamApp.Store.getActiveProfile() : null;
    const subject = (o.subject && o.subject !== 'auto')
      ? o.subject
      : (hm.subject || (activeProf && activeProf.meta && activeProf.meta.subject) || 'math');
    const grade = (o.grade && o.grade !== 'auto')
      ? Number(o.grade)
      : (hm.grade || (activeProf && activeProf.meta && Number(activeProf.meta.grade)) || 12);

    const fakeProfile = {
      meta: {
        subject,
        grade,
        semester: 'all'
      }
    };

    const hasAiKey = Boolean(ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey());
    const needsAi = ext === 'pdf' && (rawText.trim().length <= 20 || pdfIsImageOnly || detectPdfMathTypeHint(rawText));
    let usedAi = false;
    let aiErrorMsg = '';
    let classified = [];

    if (needsAi && o.autoAiOnScan && hasAiKey && ExamApp.GeminiAI && typeof ExamApp.GeminiAI.analyzeImportedExam === 'function') {
      try {
        const aiRes = await ExamApp.GeminiAI.analyzeImportedExam(fakeProfile, {
          textContent: rawText.trim(),
          pdfBase64: pdfBase64 || '',
          docxImages
        });
        if (Array.isArray(aiRes) && aiRes.length > 0) {
          classified = aiRes;
          usedAi = true;
        }
      } catch (err) {
        aiErrorMsg = (err && err.message) ? err.message : String(err);
        console.warn('AI OCR fallback sang offline parser:', err);
      }
    }

    if (!usedAi) {
      if (!rawText.trim()) {
        if (aiErrorMsg) {
          throw new Error(`AI OCR không đọc được ${fileName}: ${aiErrorMsg}`);
        }
        throw new Error(
          ext === 'pdf'
            ? (pdfIsIExam
              ? 'PDF iExam này là dạng ảnh nguyên trang (không có lớp văn bản). Vui lòng dán API Key Gemini miễn phí ngay ở ô "API Key dùng chung" phía trên trong Tab 6 và tích "Tự dùng AI OCR" (hoặc tải bản .docx).'
              : 'PDF này là bản scan/ảnh (không có lớp văn bản). Vui lòng dán API Key Gemini ngay ở ô phía trên trong Tab 6 và tích "Tự dùng AI OCR" (hoặc tải bản .docx).')
            : `Không đọc được nội dung văn bản từ tệp ${fileName}.`
        );
      }
      const parsed = parseExamContent(rawText, docxImages);
      if (!parsed || parsed.length === 0) {
        throw new Error(`Không nhận diện được câu hỏi chuẩn ("Câu 1.", "Câu 2."...) trong ${fileName}.`);
      }
      const normTxt = (v) => (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
        ? ExamApp.MathRenderer.normalizeSgkMathText(v)
        : String(v || '');
      const normalizedParsed = parsed.map(pq => {
        const cp = Object.assign({}, pq, {
          content: normTxt(pq.content || ''),
          solution: normTxt(pq.solution || '')
        });
        if (Array.isArray(cp.options)) cp.options = cp.options.map(opt => normTxt(opt));
        if (Array.isArray(cp.tfItems)) cp.tfItems = cp.tfItems.map(it => Object.assign({}, it, { text: normTxt(it.text || '') }));
        if (cp.type === 'short' && cp.answer) cp.answer = normTxt(cp.answer);
        return cp;
      });
      classified = classifyQuestionsOffline(normalizedParsed, fakeProfile);
    }

    let effectiveGrade = grade;
    if (o.grade === 'auto' && !hm.grade && Array.isArray(classified) && classified.length > 0) {
      const detectedGr = detectBestGradeFromQuestions(classified, subject, effectiveGrade);
      if (detectedGr && detectedGr !== effectiveGrade) {
        effectiveGrade = detectedGr;
        fakeProfile.meta.grade = effectiveGrade;
        classified = classifyQuestionsOffline(classified, fakeProfile);
      }
    }
    classified = normalizeAndVerifyClassifiedItems(classified, fakeProfile);

    const defaultComp = (ExamApp.Presets && ExamApp.Presets.getDefaultCompCode)
      ? ExamApp.Presets.getDefaultCompCode(subject)
      : 'TD';
    const questions = classified.map(q => ({
      subject,
      grade: effectiveGrade,
      chapterId: q.chapterId || '',
      unitId: q.unitId || '',
      type: q.type || 'mcq',
      level: q.level || 'hieu',
      competency: q.competency || defaultComp,
      content: q.content || '',
      options: q.options,
      answer: q.answer,
      tfItems: q.tfItems,
      rubric: q.rubric,
      solution: q.solution || '',
      svg: q.svg || '',
      imageDataUrl: q.imageDataUrl || '',
      sourceFile: fileName
    }));

    const subjName = (ExamApp.Presets && ExamApp.Presets.getSubjectName) ? ExamApp.Presets.getSubjectName(subject) : subject;
    const statusMsg = `${fileName}: tách được ${questions.length} câu (${subjName} ${effectiveGrade})${usedAi ? ' [AI OCR]' : ''}${statsNote ? ` · ${statsNote}` : ''}.`;

    return {
      fileName,
      fileType: ext,
      subject,
      grade: effectiveGrade,
      questions,
      usedAi,
      statusMsg
    };
  }

  ExamApp.ExamImporter = {
    unzipEntryText,
    extractDocxWithImages,
    extractDocxText,
    extractPdfText,
    arrayBufferToBase64,
    extractExamHeaderMeta,
    detectPdfMathTypeHint,
    parseExamContent,
    classifyQuestionsOffline,
    detectBestGradeFromQuestions,
    normalizeAndVerifyClassifiedItems,
    calibrateWeightsForExam,
    buildProposedMatrixAndSpec,
    applyImportedToProfile,
    autoIngestFile
  };
})();
