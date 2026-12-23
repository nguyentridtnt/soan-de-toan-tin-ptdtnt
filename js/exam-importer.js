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
      const pageTexts = [];

      for (let p = 1; p <= pdf.numPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        let lastY = null;
        let line = '';
        const lines = [];
        for (const item of content.items) {
          const y = item.transform ? Math.round(item.transform[5]) : 0;
          if (lastY !== null && Math.abs(y - lastY) > 4) {
            if (line.trim()) lines.push(line.trim());
            line = '';
          }
          line += (item.str || '') + (item.hasEOL ? '\n' : ' ');
          lastY = y;
        }
        if (line.trim()) lines.push(line.trim());
        pageTexts.push(lines.filter(ln => !isPageFooterLine(ln)).join('\n'));
      }
      const fullText = pageTexts.join('\n').trim();
      if (!fullText) {
        return { ok: false, text: '', reason: 'File PDF này là bản scan/ảnh (không có lớp văn bản). Vui lòng dùng nút "Phân tích chuyên sâu bằng Gemini AI".' };
      }
      return { ok: true, text: fullText };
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

    // Dạng bảng | Câu | 1 | 2 | ... / | Chọn | C | C | ...
    const lines = ansText.split('\n').map(l => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length - 1; i++) {
      if (lines[i].includes('|') && lines[i + 1].includes('|')) {
        const r1 = lines[i].split('|').map(s => s.trim());
        const r2 = lines[i + 1].split('|').map(s => s.trim());
        if (/câu/i.test(r1[0])) {
          for (let c = 1; c < r1.length; c++) {
            const num = parseInt(r1[c], 10);
            const val = (r2[c] || '').toUpperCase();
            if (num && /^[A-D]$/.test(val)) mcqMap[num] = val;
          }
        }
      }
    }

    // Dạng "1.A  2.B  3.C" hoặc "Câu 1: A"
    const rePair = /(?:Câu\s*)?(\d+)\s*[\.\:\-\)]\s*([A-D])\b/gi;
    let pm;
    while ((pm = rePair.exec(ansText)) !== null) {
      const n = parseInt(pm[1], 10);
      if (!mcqMap[n]) mcqMap[n] = pm[2].toUpperCase();
    }

    return { mcqMap, tfMap, shortMap };
  }

  function parsePlainTextExam(raw, imageMap) {
    const imgLookup = imageMap || {};
    // Chỉ tách phần Đáp án / Hướng dẫn chấm độc lập ở cuối đề (tránh cắt nhầm dòng "Đáp án: 23" của câu Trả lời ngắn)
    let mainText = raw;
    let ansText = '';
    const ansSplit = raw.search(/\n\s*(?:BẢNG ĐÁP ÁN|HƯỚNG DẪN CHẤM|ĐÁP ÁN(?:\s+(?:VÀ|&)\s+HƯỚNG DẪN CHẤM|\s+CHI TIẾT|\s+TRẮC NGHIỆM|\s+THAM KHẢO)?)\s*(?:\n|$)/);
    if (ansSplit > raw.length * 0.35) {
      mainText = raw.slice(0, ansSplit);
      ansText = raw.slice(ansSplit);
    }
    const ansLookup = parseAnswerTableSection(ansText);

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
      const ansLineTf = bodyPart.match(/(?:^|\n)\s*(?:Đáp án|Kết quả)\s*[:\.]?\s*([ĐSđs][\s,\-\/;]+[ĐSđs][\s,\-\/;]+[ĐSđs][\s,\-\/;]+[ĐSđs])\s*$/im);
      if (ansLineTf) {
        inlineTfArr = ansLineTf[1].match(/[ĐSđs]/g).map(ch => ch.toUpperCase() === 'Đ');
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
      if (b.sectionHint === 'tf' || (tfMatches.length >= 4 && (/đúng[\s\/\-–]*sai|mệnh đề sau|khẳng định sau/i.test(bodyPart) || tfMatches.some(m => /^\s*[\[\(]\s*(?:Đúng|Sai|Đ|S)\s*[\]\)]/i.test(m[2]))))) {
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

        const tfItems = [];
        for (let k = 0; k < 4; k++) {
          const chLtr = String.fromCharCode(97 + k);
          let txt = tfMatches[k] ? tfMatches[k][2].trim() : `Ý ${chLtr})`;
          let isCorr = markedTfSet.size > 0
            ? markedTfSet.has(chLtr)
            : (inlineTfArr ? inlineTfArr[k] : (solTfArr ? solTfArr[k] : (k < 2)));
          const tagM = txt.match(/^\s*[\[\(]\s*(Đúng|Sai|Đ|S)\s*[\]\)]\s*/i);
          if (tagM) {
            isCorr = /^(?:đúng|đ)$/i.test(tagM[1]);
            txt = txt.slice(tagM[0].length).trim();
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
    'm12-b6': ['vectơ trong không gian', 'hình hộp', 'tứ diện'],
    'm12-b8': ['oxyz', 'tọa độ', 'hình chiếu', 'không gian'],
    'm12-b9': ['ghép nhóm', 'phương sai', 'độ lệch chuẩn', 'khoảng tứ phân vị', 'khoảng biến thiên'],
    'm12-b11': ['nguyên hàm'],
    'm12-b12': ['tích phân', 'int_'],
    'm12-b13': ['diện tích hình phẳng', 'khối tròn xoay', 'thể tích'],
    'm12-b14': ['phương trình mặt phẳng', 'vectơ pháp tuyến', 'khoảng cách từ điểm đến mặt phẳng'],
    'm12-b15': ['phương trình đường thẳng', 'vectơ chỉ phương', 'tham số', 'chính tắc'],
    'm12-b17': ['phương trình mặt cầu', 'tâm và bán kính'],
    'm12-b18': ['xác suất có điều kiện', 'toàn phần', 'bayes', 'biến cố'],
    // Tin học 12 ICT
    'it12-b1': ['trí tuệ nhân tạo', 'ai', 'ani', 'agi', 'deepfake', 'học máy', 'trợ lí ảo'],
    'it12-b3': ['router', 'switch', 'hub', 'access point', 'modem', 'dns', 'tcp/ip', 'địa chỉ ip', 'mạng lan'],
    'it12-b6': ['nhân văn', 'thế giới ảo', 'ứng xử', 'không gian mạng', 'ngôn từ'],
    'it12-b7': ['html', '<table>', '<form>', '<input>', '<h1>', '<a ', 'siêu liên kết', 'biểu mẫu', 'href', 'radio', 'checkbox'],
    'it12-b13': ['css', 'color:', 'margin', 'padding', 'border', 'class=', 'id=', 'bộ chọn'],
    'it12-b22': ['hdmi', 'usb', 'bluetooth', 'máy chiếu', 'máy in', 'driver', 'chia sẻ máy in', 'thiết bị số'],
    'it12-b24': ['website', 'header', 'footer', 'navigation', 'google sites', 'wordpress', 'xuất bản']
  };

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
    if (subject === 'it') {
      if (/đạo đức|bản quyền|pháp luật|nhân văn|lừa đảo|deepfake|an toàn|riêng tư|mật khẩu/.test(t)) return 'NLb';
      if (/python|html|css|sql|thuật toán|chương trình|câu lệnh|vòng lặp|truy vấn|biểu mẫu|switch|router|thiết kế/.test(t)) return 'NLc';
      return 'NLa';
    }
    if (/thực tế|lợi nhuận|chi phí|xưởng|tàu|hồ nước|bóng chuyền|nhiệt độ|máy bay|dân số|chiều cao/.test(t)) return 'MH';
    if (level === 'biet') return 'TD';
    return 'GQ';
  }

  function classifyQuestionsOffline(questions, profile) {
    const chapters = ExamApp.Store.getCurriculumForProfile(profile);
    const sem = profile.meta.semester || 'hk1';
    const units = [];
    chapters.forEach(ch => {
      ch.units.forEach(u => {
        const kws = new Set(DOMAIN_KEYWORDS[u.id] || []);
        [ch.name, u.name, ...(u.yccd.biet || []), ...(u.yccd.hieu || []), ...(u.yccd.vd || [])]
          .join(' ')
          .toLowerCase()
          .split(/[\s,\.;:\(\)\-\/]+/)
          .filter(w => w.length >= 4)
          .forEach(w => kws.add(w));
        units.push({
          chapterId: ch.id,
          chapterName: ch.name,
          semester: ch.semester,
          unitId: u.id,
          unitName: u.name,
          keywords: Array.from(kws)
        });
      });
    });

    const fallbackUnit = units.find(u => sem === 'all' || u.semester === sem) || units[0] || {
      chapterId: 'custom', chapterName: 'Chủ đề chung', unitId: 'custom_u1', unitName: 'Đơn vị kiến thức chưa phân loại'
    };

    return questions.map(q => {
      const fullTxt = [q.content, ...(q.options || []), ...((q.tfItems || []).map(i => i.text))].join(' ');
      const low = fullTxt.toLowerCase();
      const noAcc = stripAccents(fullTxt);

      let bestUnit = fallbackUnit;
      let bestScore = -1;

      units.forEach(u => {
        let score = (sem === 'all' || u.semester === sem) ? 1 : 0;
        const explicitKws = DOMAIN_KEYWORDS[u.id] || [];
        explicitKws.forEach(kw => {
          if (low.includes(kw.toLowerCase()) || noAcc.includes(stripAccents(kw))) score += 10;
        });
        u.keywords.forEach(kw => {
          if (low.includes(kw)) score += 2;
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
  function applyImportedToProfile(profile, classifiedList, opts) {
    const o = Object.assign({ updateMatrix: true, saveToBank: true }, opts || {});
    const chapters = ExamApp.Store.getCurriculumForProfile(profile);
    const unitOrder = new Map();
    const unitLookup = new Map();
    let ord = 0;
    chapters.forEach(ch => {
      ch.units.forEach(u => {
        unitOrder.set(u.id, ord++);
        unitLookup.set(u.id, { chapterId: ch.id, chapterName: ch.name, unit: u });
      });
    });

    if (o.updateMatrix) {
      const rowMap = new Map();
      const getOrCreateRow = (q) => {
        const key = q.unitId || q.unitName || 'custom';
        if (rowMap.has(key)) return rowMap.get(key);
        const info = unitLookup.get(q.unitId);
        const uObj = info ? info.unit : null;
        const yccd = uObj && uObj.yccd ? {
          biet: (uObj.yccd.biet || []).map(s => '- ' + s).join('\n'),
          hieu: (uObj.yccd.hieu || []).map(s => '- ' + s).join('\n'),
          vd: (uObj.yccd.vd || []).map(s => '- ' + s).join('\n')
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
          compCodes: {}
        };
        rowMap.set(key, row);
        return row;
      };

      let mcqCnt = 0, tfCnt = 0, shortCnt = 0, essayCnt = 0;

      classifiedList.forEach(q => {
        const row = getOrCreateRow(q);
        if (q.type === 'tf') {
          tfCnt++;
          (q.tfItems || []).forEach(it => {
            const lv = it.level || 'hieu';
            row.counts.tf[lv] = (row.counts.tf[lv] || 0) + 1;
            row.compCodes[`tf-${lv}`] = it.competency || q.competency || ExamApp.Presets.getDefaultCompCode(profile.meta.subject);
          });
        } else {
          if (q.type === 'mcq') mcqCnt++;
          else if (q.type === 'short') shortCnt++;
          else essayCnt++;

          const lv = q.level || 'hieu';
          row.counts[q.type][lv] = (row.counts[q.type][lv] || 0) + 1;
          row.compCodes[`${q.type}-${lv}`] = q.competency || ExamApp.Presets.getDefaultCompCode(profile.meta.subject);
        }

        // Bổ sung YCCĐ gợi ý từ AI nếu ô YCCĐ hiện tại đang trống
        if (q.yccdHint && q.level && !row.yccd[q.level]) {
          row.yccd[q.level] = '- ' + q.yccdHint;
        }
      });

      const sortedRows = Array.from(rowMap.values()).sort((a, b) => {
        const oa = unitOrder.has(a.unitId) ? unitOrder.get(a.unitId) : 9999;
        const ob = unitOrder.has(b.unitId) ? unitOrder.get(b.unitId) : 9999;
        return oa - ob;
      });

      // Tự cân đối điểm Tự luận sao cho tổng điểm hướng tới 10,0
      const w = profile.meta.weights || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
      const tnPts = mcqCnt * (Number(w.mcq) || 0) + tfCnt * 4 * (Number(w.tf) || 0) + shortCnt * (Number(w.short) || 0);
      if (essayCnt > 0 && tnPts < 10) {
        const perEssay = Math.round(((10 - tnPts) / essayCnt) * 4) / 4;
        if (perEssay > 0) {
          sortedRows.forEach(r => {
            const c = r.counts.essay.biet + r.counts.essay.hieu + r.counts.essay.vd;
            if (c > 0) r.essayPoints = ExamApp.Store.round2(c * perEssay);
          });
        }
      }

      profile.matrixRows = sortedRows;
      profile.meta.targets = {
        mcqCount: mcqCnt,
        tfCount: tfCnt,
        shortCount: shortCnt,
        essayCount: essayCnt
      };
    }

    if (o.saveToBank) {
      const assigned = { mcq: [], tf: [], short: [], essay: [] };
      classifiedList.forEach(q => {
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
          imageDataUrl: q.imageDataUrl || ''
        });
        if (assigned[q.type]) assigned[q.type].push(saved.id);
      });
      profile.assignedQuestions = assigned;
      profile.mixedVariants = [];
    }

    profile.updatedAt = new Date().toISOString();
    ExamApp.Store.save();
  }

  function extractExamHeaderMeta(text) {
    const head = String(text || '').split('\n').slice(0, 24).join(' ');
    let subject = null;
    let grade = null;
    if (/môn(?:\s+(?:học|kiểm\s*tra|thi))?\s*[:\s]*(?:tin\s*học|tin\b)/i.test(head) || /\btin\s*học\s+(?:lớp\s*)?(6|7|8|9|10|11|12)\b/i.test(head)) {
      subject = 'it';
    } else if (/môn(?:\s+(?:học|kiểm\s*tra|thi))?\s*[:\s]*toán/i.test(head) || /\btoán\s+(?:học\s+)?(?:lớp\s*)?(6|7|8|9|10|11|12)\b/i.test(head)) {
      subject = 'math';
    }
    const grM = head.match(/(?:toán(?:\s+học)?|tin(?:\s+học)?|lớp)\s*[:\s,]*(6|7|8|9|10|11|12)\b/i);
    if (grM) grade = Number(grM[1]);
    return { subject, grade };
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
    applyImportedToProfile
  };
})();
