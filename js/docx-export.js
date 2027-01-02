window.ExamApp = window.ExamApp || {};

(function () {
  // ================= PURE JS PKZIP BUILDER (OFFLINE 100%) =================
  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  class PureZip {
    constructor() {
      this.files = [];
      this.encoder = new TextEncoder();
    }
    addText(name, text) {
      this.files.push({ name, data: this.encoder.encode(text) });
    }
    addBytes(name, uint8) {
      this.files.push({ name, data: uint8 });
    }
    buildUint8() {
      const localParts = [];
      const centralParts = [];
      let offset = 0;

      for (const f of this.files) {
        const nameBytes = this.encoder.encode(f.name);
        const data = f.data;
        const crc = crc32(data);
        const size = data.length;

        const lh = new Uint8Array(30 + nameBytes.length);
        const lv = new DataView(lh.buffer);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0x0800, true); // UTF-8
        lv.setUint16(8, 0, true); // STORED
        lv.setUint16(10, 0, true);
        lv.setUint16(12, 0x5421, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, size, true);
        lv.setUint32(22, size, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);
        lh.set(nameBytes, 30);

        localParts.push(lh, data);

        const ch = new Uint8Array(46 + nameBytes.length);
        const cv = new DataView(ch.buffer);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, 0, true);
        cv.setUint16(14, 0x5421, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, size, true);
        cv.setUint32(24, size, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);
        ch.set(nameBytes, 46);

        centralParts.push(ch);
        offset += lh.length + size;
      }

      const cdSize = centralParts.reduce((s, a) => s + a.length, 0);
      const eocd = new Uint8Array(22);
      const ev = new DataView(eocd.buffer);
      ev.setUint32(0, 0x06054b50, true);
      ev.setUint16(4, 0, true);
      ev.setUint16(6, 0, true);
      ev.setUint16(8, this.files.length, true);
      ev.setUint16(10, this.files.length, true);
      ev.setUint32(12, cdSize, true);
      ev.setUint32(16, offset, true);
      ev.setUint16(20, 0, true);

      const totalLen = localParts.reduce((s, a) => s + a.length, 0) + cdSize + eocd.length;
      const out = new Uint8Array(totalLen);
      let cursor = 0;
      for (const p of localParts) { out.set(p, cursor); cursor += p.length; }
      for (const p of centralParts) { out.set(p, cursor); cursor += p.length; }
      out.set(eocd, cursor);
      return out;
    }
    buildBlob(mimeType) {
      return new Blob([this.buildUint8()], {
        type: mimeType || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
    }
  }

  // ================= XML & LATEX HELPERS =================
  function escXml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  // Chuyển LaTeX sang Unicode dễ đọc, chuẩn in ấn trong Microsoft Word
  function latexToWordText(text) {
    if (!text) return '';
    // Bỏ HTML entities nếu có trong option mẫu
    let s = String(text)
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&');

    const supMap = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', 'n': 'ⁿ', 'x': 'ˣ' };
    const subMap = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', 'a': 'ₐ', 'n': 'ₙ', 'x': 'ₓ' };

    const toSup = (str) => String(str || '').split('').map(c => supMap[c] || c).join('');
    const toSub = (str) => String(str || '').split('').map(c => subMap[c] || c).join('');

    const readBraceMacros = (str, macroName, transformer) => {
      let out = '';
      let i = 0;
      const needle = '\\' + macroName + '{';
      while (i < str.length) {
        const idx = str.indexOf(needle, i);
        if (idx < 0) { out += str.slice(i); break; }
        out += str.slice(i, idx);
        let j = idx + needle.length;
        let depth = 1;
        while (j < str.length && depth > 0) {
          if (str[j] === '{' && str[j - 1] !== '\\') depth++;
          else if (str[j] === '}' && str[j - 1] !== '\\') depth--;
          if (depth > 0) j++;
        }
        const inner = str.slice(idx + needle.length, j);
        out += transformer(inner);
        i = j + 1;
      }
      return out;
    };

    const chemToUnicode = (ceRaw) => {
      let c = String(ceRaw || '').trim();
      c = c.replace(/->\[([^\]]*)\]\[([^\]]*)\]/g, ' →($1/$2) ');
      c = c.replace(/->\[([^\]]*)\]/g, ' →($1) ');
      c = c.replace(/<=>\[([^\]]*)\]/g, ' ⇌($1) ');
      c = c.replace(/<=>/g, ' ⇌ ');
      c = c.replace(/->/g, ' → ');
      c = c.replace(/<-/g, ' ← ');
      c = c.replace(/\s+\^(?=\s|$|,|\.)/g, '↑');
      c = c.replace(/\s+v(?=\s|$|,|\.)/g, '↓');
      c = c.replace(/\\circ\b/g, '°');
      c = c.replace(/\^\{([^{}]+)\}/g, (_, g) => toSup(g.replace(/\\circ/g, '°')));
      c = c.replace(/\^([0-9+-]+)/g, (_, g) => toSup(g));
      c = c.replace(/_\{([^{}]+)\}/g, (_, g) => toSub(g));
      c = c.replace(/([A-Za-z)\]])(\d+)/g, (_, a, d) => a + toSub(d));
      return c.replace(/\s+/g, ' ').trim();
    };

    const puToUnicode = (puRaw) => {
      let p = String(puRaw || '').trim();
      p = p.replace(/(\d+(?:[.,]\d+)?)[eE]([+-]?\d+)/g, (_, m, e) => `${m} × 10${toSup(e)}`);
      p = p.replace(/\^\{([^{}]+)\}/g, (_, g) => toSup(g));
      p = p.replace(/\^([+-]?\d+)/g, (_, g) => toSup(g));
      return p;
    };

    s = s.replace(/\$\$([\s\S]+?)\$\$/g, '$1').replace(/\$([^$\n]+?)\$/g, '$1');
    s = readBraceMacros(s, 'ce', chemToUnicode);
    s = readBraceMacros(s, 'pu', puToUnicode);

    const replacements = [
      [/\\le\b|\\leq\b|\\leqslant\b/g, '≤'],
      [/\\ge\b|\\geq\b|\\geqslant\b/g, '≥'],
      [/\\ne\b|\\neq\b/g, '≠'],
      [/\\approx\b/g, '≈'],
      [/\\equiv\b/g, '≡'],
      [/\\pm\b/g, '±'],
      [/\\times\b/g, '×'],
      [/\\cdot\b/g, '·'],
      [/\\infty\b/g, '∞'],
      [/\\in\b/g, '∈'],
      [/\\notin\b/g, '∉'],
      [/\\subset\b|\\subseteq\b/g, '⊂'],
      [/\\cup\b/g, '∪'],
      [/\\cap\b/g, '∩'],
      [/\\emptyset\b|\\varnothing\b/g, '∅'],
      [/\\forall\b/g, '∀'],
      [/\\exists\b/g, '∃'],
      [/\\Rightarrow\b/g, '⇒'],
      [/\\Leftrightarrow\b/g, '⇔'],
      [/\\rightleftharpoons\b/g, '⇌'],
      [/\\rightarrow\b|\\to\b/g, '→'],
      [/\\leftarrow\b/g, '←'],
      [/\\uparrow\b/g, '↑'], [/\\downarrow\b/g, '↓'],
      [/\\alpha\b/g, 'α'], [/\\beta\b/g, 'β'], [/\\gamma\b/g, 'γ'],
      [/\\delta\b/g, 'δ'], [/\\Delta\b/g, 'Δ'], [/\\epsilon\b|\\varepsilon\b/g, 'ε'],
      [/\\lambda\b/g, 'λ'], [/\\Lambda\b/g, 'Λ'], [/\\mu\b/g, 'μ'],
      [/\\rho\b/g, 'ρ'], [/\\pi\b/g, 'π'], [/\\Pi\b/g, 'Π'],
      [/\\theta\b/g, 'θ'], [/\\phi\b|\\varphi\b/g, 'φ'], [/\\Phi\b/g, 'Φ'],
      [/\\sigma\b/g, 'σ'], [/\\Sigma\b/g, 'Σ'], [/\\omega\b/g, 'ω'], [/\\Omega\b|\\ohm\b/g, 'Ω'],
      [/\\tau\b/g, 'τ'], [/\\eta\b/g, 'η'],
      [/\\mathbb\{R\}/g, 'ℝ'], [/\\mathbb\{N\}/g, 'ℕ'], [/\\mathbb\{Z\}/g, 'ℤ'],
      [/\\mathbb\{Q\}/g, 'ℚ'], [/\\mathbb\{C\}/g, 'ℂ'],
      [/\\int\b/g, '∫'], [/\\sum\b/g, '∑'], [/\\perp\b/g, '⊥'], [/\\parallel\b/g, '∥'],
      [/\\circ\b|\\degree\b/g, '°'],
      [/\\text\{([^{}]+)\}/g, '$1'],
      [/\\mathrm\{([^{}]+)\}/g, '$1'],
      [/\\widehat\{([^{}]+)\}/g, '∠$1'],
      [/\\vec\{([^{}]+)\}/g, '$1⃗'],
      [/\\overrightarrow\{([^{}]+)\}/g, '$1⃗'],
      [/\\overline\{([^{}]+)\}/g, '$1'],
      [/\\sqrt\{([^{}]+)\}/g, '√($1)'],
      [/\\left\(/g, '('], [/\\right\)/g, ')'],
      [/\\left\[/g, '['], [/\\right\]/g, ']'],
      [/\\left\\\{/g, '{'], [/\\right\\\}/g, '}'],
      [/\\left\|/g, '|'], [/\\right\|/g, '|'],
      [/\\begin\{cases\}/g, '{ '], [/\\end\{cases\}/g, ' }'],
      [/\\\\/g, '; '],
      [/\\\{/g, '{'], [/\\\}/g, '}'],
      [/\\%/g, '%'],
      [/\\,|\\;|\\:|\\!|\\quad\b|\\qquad\b/g, ' '],
      [/\\lim\b/g, 'lim'], [/\\sin\b/g, 'sin'], [/\\cos\b/g, 'cos'],
      [/\\tan\b/g, 'tan'], [/\\cot\b/g, 'cot'], [/\\log\b/g, 'log'], [/\\ln\b/g, 'ln']
    ];
    for (const [re, rep] of replacements) s = s.replace(re, rep);

    for (let i = 0; i < 4; i++) {
      s = s.replace(/\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    }
    s = s.replace(/\^\{([^{}]+)\}/g, (_, g) => g.split('').map(c => supMap[c] || '^' + c).join(''));
    s = s.replace(/\^([0-9nx])/g, (_, c) => supMap[c] || '^' + c);
    s = s.replace(/_\{([^{}]+)\}/g, (_, g) => g.split('').map(c => subMap[c] || '_' + c).join(''));
    s = s.replace(/_([0-9anx])/g, (_, c) => subMap[c] || '_' + c);
    return s.replace(/\s{2,}/g, ' ').trim();
  }

  function dataUrlToUint8(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  // ================= OOXML DOCUMENT BUILDER =================
  class DocxBuilder {
    constructor(opts) {
      const o = opts || {};
      this.media = []; // { id, rId, filename, bytes }
      this.bodyParts = [];
      this.nextImgId = 1;
      this.footerConfig = null;
      this.firstPageHeaderXml = null;
      this.docPagesHint = 1;
      this.hasDynamicFields = false;
      this.formulaMode = o.formulaMode || null;
    }

    setFirstPageHeaderXml(innerXml) {
      this.firstPageHeaderXml = String(innerXml || '').trim() || null;
      if (this.firstPageHeaderXml) this.hasDynamicFields = true;
    }

    setFooter(leftText, opts) {
      const o = opts || {};
      const est = Math.max(1, Number(o.estPages || 1));
      this.docPagesHint = est;
      this.footerConfig = {
        leftText: String(leftText || ''),
        showPageNumber: o.showPageNumber !== undefined ? Boolean(o.showPageNumber) : true,
        estPages: est
      };
    }

    buildFooterXml(finalLandscape) {
      if (!this.footerConfig) return null;
      const cfg = this.footerConfig;
      const rightTabPos = finalLandscape ? 15038 : 9638;
      const rPr = '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:color w:val="595959"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>';
      const leftRun = cfg.leftText
        ? `<w:r>${rPr}<w:t xml:space="preserve">${escXml(cfg.leftText)}</w:t></w:r>`
        : '';
      const pageRuns = cfg.showPageNumber
        ? `<w:r>${rPr}<w:tab/></w:r>`
          + `<w:r>${rPr}<w:t xml:space="preserve">Trang </w:t></w:r>`
          + `<w:fldSimple w:instr=" PAGE "><w:r>${rPr}<w:t>1</w:t></w:r></w:fldSimple>`
          + `<w:r>${rPr}<w:t>/</w:t></w:r>`
          + `<w:fldSimple w:instr=" NUMPAGES "><w:r>${rPr}<w:t>${cfg.estPages}</w:t></w:r></w:fldSimple>`
        : '';

      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:pBdr><w:top w:val="single" w:sz="6" w:space="4" w:color="595959"/></w:pBdr>
      <w:tabs><w:tab w:val="right" w:pos="${rightTabPos}"/></w:tabs>
      <w:spacing w:before="40" w:after="0"/>
    </w:pPr>
    ${leftRun}
    ${pageRuns}
  </w:p>
</w:ftr>`;
    }

    buildFirstPageHeaderXml() {
      if (!this.firstPageHeaderXml) return null;
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  ${this.firstPageHeaderXml}
  <w:p><w:pPr><w:spacing w:before="0" w:after="20" w:line="40" w:lineRule="exact"/><w:rPr><w:sz w:val="4"/><w:szCs w:val="4"/></w:rPr></w:pPr></w:p>
</w:hdr>`;
    }

    buildDefaultEmptyHeaderXml() {
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr></w:pPr></w:p>
</w:hdr>`;
    }

    addImagePng(pngDataUrl, maxWidthPx = 320, heightPx = 240) {
      if (!pngDataUrl || !pngDataUrl.startsWith('data:image/png')) return;
      const bytes = dataUrlToUint8(pngDataUrl);
      let finalW = maxWidthPx;
      let finalH = heightPx;
      // Đọc kích thước thực từ header PNG IHDR (byte 16..23 big-endian) để giữ nguyên tỉ lệ khung hình
      if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[12] === 0x49 && bytes[13] === 0x48) {
        const natW = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
        const natH = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;
        if (natW > 0 && natH > 0) {
          const maxW = maxWidthPx || 340;
          const maxH = heightPx || 240;
          const ratio = Math.min(maxW / natW, maxH / natH, 1.35);
          finalW = Math.max(40, Math.round(natW * ratio));
          finalH = Math.max(30, Math.round(natH * ratio));
        }
      }
      const id = this.nextImgId++;
      const rId = `rIdImg${id}`;
      const filename = `image${id}.png`;
      this.media.push({ id, rId, filename, bytes });

      const cx = Math.round(finalW * 9525);
      const cy = Math.round(finalH * 9525);
      this.bodyParts.push(`<w:p>
        <w:pPr><w:jc w:val="center"/><w:spacing w:before="60" w:after="60"/></w:pPr>
        <w:r>
          <w:drawing>
            <wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
              <wp:extent cx="${cx}" cy="${cy}"/>
              <wp:docPr id="${id}" name="Picture ${id}"/>
              <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
                <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                  <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                    <pic:nvPicPr><pic:cNvPr id="${id}" name="${filename}"/><pic:cNvPicPr/></pic:nvPicPr>
                    <pic:blipFill>
                      <a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
                      <a:stretch><a:fillRect/></a:stretch>
                    </pic:blipFill>
                    <pic:spPr>
                      <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
                      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                    </pic:spPr>
                  </pic:pic>
                </a:graphicData>
              </a:graphic>
            </wp:inline>
          </w:drawing>
        </w:r>
      </w:p>`);
    }

    p(text, opts) {
      const o = opts || {};
      const align = o.align || 'left';
      const bold = Boolean(o.bold);
      const italic = Boolean(o.italic);
      const sz = (o.sizePt || 12) * 2;
      const before = o.before !== undefined ? o.before : 40;
      const after = o.after !== undefined ? o.after : 40;
      const font = o.mono ? 'Consolas' : 'Times New Roman';
      const shading = o.shaded ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>' : '';

      let runs = '';
      const formulaMode = o.formulaMode || this.formulaMode || (ExamApp.Store && ExamApp.Store.getState && ExamApp.Store.getState().settings && ExamApp.Store.getState().settings.wordFormulaMode) || 'omml';
      if (!o.mono && ExamApp.OmmlMath && ExamApp.OmmlMath.textToWordRunsXml) {
        const pColorXml = o.prefixColor ? `<w:color w:val="${escXml(o.prefixColor)}"/>` : '';
        const pUlXml = o.prefixUnderline ? '<w:u w:val="single"/>' : '';
        const prefixXml = o.prefixBold
          ? `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/><w:b/>${pColorXml}${pUlXml}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escXml(o.prefixBold)}</w:t></w:r>`
          : '';
        runs = prefixXml + ExamApp.OmmlMath.textToWordRunsXml(text, { font, szHalfPt: sz, bold, italic, color: o.color || '', formulaMode });
      } else {
        const boldXml = bold ? '<w:b/>' : '';
        const italicXml = italic ? '<w:i/>' : '';
        const lines = String(text || '').split('\n');
        runs = lines.map((line, idx) => {
          const br = idx > 0 ? '<w:br/>' : '';
          return `${br}<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>${boldXml}${italicXml}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escXml(line)}</w:t></w:r>`;
        }).join('');
      }

      this.bodyParts.push(`<w:p><w:pPr><w:jc w:val="${align}"/><w:spacing w:before="${before}" w:after="${after}"/>${shading}</w:pPr>${runs}</w:p>`);
    }

    richContent(rawText, prefixBold, inlineBbtMap, pOpts) {
      const po = pOpts || {};
      const segments = String(rawText || '').split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
      let usedPrefix = false;
      const emitBbtFromRows = (rows) => {
        if (!ExamApp.GraphBuilder || !ExamApp.GraphBuilder.isVariationTableRows || !ExamApp.GraphBuilder.isVariationTableRows(rows)) return false;
        const spec = ExamApp.GraphBuilder.parseVariationTableFromGrid(rows);
        const svg = spec ? ExamApp.GraphBuilder.buildVariationTableSvg(spec) : '';
        const png = (svg && inlineBbtMap) ? inlineBbtMap.get(svg) : '';
        if (!png) return false;
        if (prefixBold && !usedPrefix) {
          this.p(prefixBold, { bold: true, sizePt: 12, before: 60, after: 20 });
          usedPrefix = true;
        }
        this.addImagePng(png, 440, 200);
        return true;
      };
      segments.forEach(seg => {
        if (!seg) return;
        const m = seg.match(/^```([a-zA-Z0-9]*)\n([\s\S]*?)```$/);
        if (m) {
          if (prefixBold && !usedPrefix) {
            this.p(prefixBold, { bold: true, sizePt: 12, after: 20 });
            usedPrefix = true;
          }
          const code = m[2].replace(/\n$/, '');
          this.p(code, { mono: true, shaded: true, sizePt: 10.5, before: 40, after: 60 });
        } else {
          const emitPlainSeg = (rawSeg) => {
            const cleanRaw = String(rawSeg || '').trim();
            if (!cleanRaw) return;
            if (prefixBold && !usedPrefix) {
              this.p(cleanRaw, {
                prefixBold,
                prefixColor: po.prefixColor,
                prefixUnderline: po.prefixUnderline,
                formulaMode: po.formulaMode || this.formulaMode,
                sizePt: po.sizePt || 12,
                before: po.before !== undefined ? po.before : 60,
                after: po.after !== undefined ? po.after : 40
              });
              usedPrefix = true;
            } else {
              this.p(cleanRaw, {
                formulaMode: po.formulaMode || this.formulaMode,
                sizePt: po.sizePt || 12,
                before: po.before !== undefined ? po.before : 30,
                after: po.after !== undefined ? po.after : 40
              });
            }
          };

          const emitTextAndMarkdownTables = (plainSeg) => {
            if (!plainSeg) return;
            if (!plainSeg.includes('|')) {
              emitPlainSeg(plainSeg);
              return;
            }
            const lines = String(plainSeg).split('\n');
            const isSepRow = (ln) => /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?:\s*:?-{2,}:?\s*\|?)?\s*$/.test(ln);
            const parseRow = (ExamApp.MathRenderer && ExamApp.MathRenderer.parseMarkdownPipeRow)
              ? ExamApp.MathRenderer.parseMarkdownPipeRow
              : ((ln) => {
                  let s = ln.trim();
                  if (s.startsWith('|')) s = s.slice(1);
                  if (s.endsWith('|')) s = s.slice(0, -1);
                  return s.split('|').map(c => c.trim());
                });
            const hasOuterPipe = (ExamApp.MathRenderer && ExamApp.MathRenderer.hasPipeOutsideMath)
              ? ExamApp.MathRenderer.hasPipeOutsideMath
              : ((ln) => /\|/.test(String(ln || '').replace(/\$\$[^$\n]*\$\$|\$[^$\n]*\$/g, '')));
            let buf = [];
            const flushBuf = () => {
              if (buf.length > 0) {
                emitPlainSeg(buf.join('\n'));
                buf = [];
              }
            };
            for (let i = 0; i < lines.length; i++) {
              if (hasOuterPipe(lines[i])) {
                const rowLines = [];
                let j = i;
                while (j < lines.length && hasOuterPipe(lines[j]) && lines[j].trim().length > 0) {
                  rowLines.push(lines[j]);
                  j++;
                }
                const parsedRows = rowLines.map(parseRow);
                if (rowLines.length >= 2 && parsedRows[0].length >= 2 && parsedRows.every(r => r.length >= 2)) {
                  flushBuf();
                  if (prefixBold && !usedPrefix) {
                    this.p(prefixBold, { bold: true, sizePt: 12, before: 60, after: 20 });
                    usedPrefix = true;
                  }
                  const hasSep = isSepRow(rowLines[1]);
                  const colCnt = parsedRows[0].length;
                  const dataRows = hasSep ? [parsedRows[0], ...parsedRows.slice(2)] : parsedRows;
                  if (emitBbtFromRows(dataRows)) {
                    i = j - 1;
                    continue;
                  }
                  const colW = Math.floor(9400 / colCnt);
                  const colWidths = Array(colCnt).fill(colW);
                  const tableRows = dataRows.map((r, rIdx) =>
                    Array.from({ length: colCnt }, (_, ci) => ({
                      text: r[ci] !== undefined ? r[ci] : '',
                      align: 'center',
                      bold: hasSep && rIdx === 0,
                      fill: hasSep && rIdx === 0 ? 'F1F5F9' : undefined,
                      sizePt: 11
                    }))
                  );
                  this.table(colWidths, tableRows, { headerRows: hasSep ? 1 : 0, sizePt: 11 });
                  i = j - 1;
                  continue;
                }
              }
              buf.push(lines[i]);
            }
            flushBuf();
          };

          const chunks = (ExamApp.MathRenderer && ExamApp.MathRenderer.splitContentAndLatexTables)
            ? ExamApp.MathRenderer.splitContentAndLatexTables(seg)
            : [{ type: 'text', value: seg }];

          chunks.forEach(chunk => {
            if (chunk.type === 'table' && chunk.table) {
              const tbl = chunk.table;
              if (emitBbtFromRows(tbl.rows)) return;
              if (prefixBold && !usedPrefix) {
                this.p(prefixBold, { bold: true, sizePt: 12, before: 60, after: 20 });
                usedPrefix = true;
              }
              const colCnt = Math.max(1, tbl.colCnt || 2);
              const colW = Math.floor(9400 / colCnt);
              const colWidths = Array(colCnt).fill(colW);
              const tableRows = tbl.rows.map((r, rIdx) => {
                const rowOut = r.map(c => ({
                  text: c.text || '',
                  align: c.align || 'center',
                  colSpan: c.colSpan > 1 ? c.colSpan : undefined,
                  bold: Boolean(c.bold || (tbl.hasHeader && rIdx === 0)),
                  fill: (tbl.hasHeader && rIdx === 0) ? 'F1F5F9' : undefined,
                  sizePt: 11
                }));
                const usedSpan = rowOut.reduce((s, c) => s + (c.colSpan || 1), 0);
                for (let k = usedSpan; k < colCnt; k++) {
                  rowOut.push({
                    text: '',
                    align: 'center',
                    bold: Boolean(tbl.hasHeader && rIdx === 0),
                    fill: (tbl.hasHeader && rIdx === 0) ? 'F1F5F9' : undefined,
                    sizePt: 11
                  });
                }
                return rowOut;
              });
              this.table(colWidths, tableRows, { headerRows: tbl.hasHeader ? 1 : 0, sizePt: 11 });
            } else {
              emitTextAndMarkdownTables(chunk.value);
            }
          });
        }
      });
      if (prefixBold && !usedPrefix) {
        this.p(prefixBold, { bold: true, sizePt: 12 });
      }
    }

    sectionBreak(landscape) {
      const sect = landscape
        ? '<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="950"/>'
        : '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1417"/>';
      this.bodyParts.push(`<w:p><w:pPr><w:sectPr>${sect}</w:sectPr></w:pPr></w:p>`);
    }

    table(colWidthsDxa, rowsData, opts) {
      const o = opts || {};
      const borderStyle = o.noBorder
        ? '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/><w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/></w:tblBorders>'
        : '<w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tblBorders>';

      const gridCols = colWidthsDxa.map(w => `<w:gridCol w:w="${w}"/>`).join('');
      const totalW = colWidthsDxa.reduce((a, b) => a + b, 0);

      const formulaMode = o.formulaMode || this.formulaMode || (ExamApp.Store && ExamApp.Store.getState && ExamApp.Store.getState().settings && ExamApp.Store.getState().settings.wordFormulaMode) || 'omml';

      const trXml = rowsData.map((row, rIdx) => {
        const isHeader = o.headerRows && rIdx < o.headerRows;
        const trPr = isHeader ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>';
        const tcXml = row.map(cell => {
          const c = (typeof cell === 'object' && cell !== null) ? cell : { text: String(cell || '') };
          const gs = c.colSpan && c.colSpan > 1 ? `<w:gridSpan w:val="${c.colSpan}"/>` : '';
          let vm = '';
          if (c.vMerge === 'restart') vm = '<w:vMerge w:val="restart"/>';
          else if (c.vMerge === 'continue') vm = '<w:vMerge/>';
          const fill = c.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${c.fill}"/>` : '';
          const boxBdr = c.boxBorder
            ? '<w:tcBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="6" w:space="0" w:color="000000"/></w:tcBorders>'
            : '';
          const vAlign = `<w:vAlign w:val="${c.vAlign || 'center'}"/>`;
          const align = c.align || (isHeader ? 'center' : 'left');
          const wProp = c.width ? `<w:tcW w:w="${c.width}" w:type="dxa"/>` : '';
          let psXml = '';
          if (c.richCell) {
            const sub = new DocxBuilder();
            const cellSzPt = c.sizePt || o.sizePt || 10.5;
            const cellBold = Boolean(c.bold || isHeader);
            const emitRichCellText = (rawCellText) => {
              const chunks = (ExamApp.MathRenderer && ExamApp.MathRenderer.splitContentAndLatexTables)
                ? ExamApp.MathRenderer.splitContentAndLatexTables(rawCellText)
                : [{ type: 'text', value: String(rawCellText || '') }];
              const cellW = c.cellWidthDxa || 7200;
              chunks.forEach(chunk => {
                if (chunk.type === 'table' && chunk.table) {
                  const tbl = chunk.table;
                  const cc = Math.max(1, tbl.colCnt || 2);
                  const cw = Math.floor(cellW / cc);
                  const tRows = tbl.rows.map((rr, ri) => {
                    const rowOut = rr.map(ccObj => ({
                      text: ccObj.text || '',
                      align: ccObj.align || 'center',
                      colSpan: ccObj.colSpan > 1 ? ccObj.colSpan : undefined,
                      bold: Boolean(ccObj.bold || (tbl.hasHeader && ri === 0)),
                      fill: (tbl.hasHeader && ri === 0) ? 'F1F5F9' : undefined,
                      sizePt: 10
                    }));
                    const used = rowOut.reduce((s, it) => s + (it.colSpan || 1), 0);
                    for (let k = used; k < cc; k++) rowOut.push({ text: '', align: 'center', sizePt: 10 });
                    return rowOut;
                  });
                  sub.table(Array(cc).fill(cw), tRows, { headerRows: tbl.hasHeader ? 1 : 0, sizePt: 10, formulaMode });
                } else {
                  const sVal = String(chunk.value || '').trim();
                  if (!sVal) return;
                  if (sVal.includes('|')) {
                    const lines = sVal.split('\n');
                    const isSep = (ln) => /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?:\s*:?-{2,}:?\s*\|?)?\s*$/.test(ln);
                    const hasOuterPipe = (ExamApp.MathRenderer && ExamApp.MathRenderer.hasPipeOutsideMath)
                      ? ExamApp.MathRenderer.hasPipeOutsideMath
                      : ((ln) => /\|/.test(String(ln || '').replace(/\$\$[^$\n]*\$\$|\$[^$\n]*\$/g, '')));
                    const parseLn = (ExamApp.MathRenderer && ExamApp.MathRenderer.parseMarkdownPipeRow)
                      ? ExamApp.MathRenderer.parseMarkdownPipeRow
                      : ((ln) => {
                          let s = ln.trim();
                          if (s.startsWith('|')) s = s.slice(1);
                          if (s.endsWith('|')) s = s.slice(0, -1);
                          return s.split('|').map(x => x.trim());
                        });
                    let buf = [];
                    const flush = () => {
                      if (buf.length > 0) {
                        sub.p(buf.join('\n'), { align, bold: cellBold, sizePt: cellSzPt, before: 20, after: 20, formulaMode });
                        buf = [];
                      }
                    };
                    for (let i = 0; i < lines.length; i++) {
                      if (hasOuterPipe(lines[i])) {
                        const rowLines = [];
                        let j = i;
                        while (j < lines.length && hasOuterPipe(lines[j]) && lines[j].trim().length > 0) {
                          rowLines.push(lines[j]);
                          j++;
                        }
                        const parsed = rowLines.map(parseLn);
                        if (rowLines.length >= 2 && parsed[0].length >= 2 && parsed.every(r => r.length >= 2)) {
                          flush();
                          const hasSep = isSep(rowLines[1]);
                          const cc = parsed[0].length;
                          const dataRows = hasSep ? [parsed[0], ...parsed.slice(2)] : parsed;
                          const cw = Math.floor(cellW / cc);
                          const tRows = dataRows.map((rr, ri) =>
                            Array.from({ length: cc }, (_, ci) => ({
                              text: rr[ci] !== undefined ? rr[ci] : '',
                              align: 'center',
                              bold: hasSep && ri === 0,
                              fill: hasSep && ri === 0 ? 'F1F5F9' : undefined,
                              sizePt: 10
                            }))
                          );
                          sub.table(Array(cc).fill(cw), tRows, { headerRows: hasSep ? 1 : 0, sizePt: 10, formulaMode });
                          i = j - 1;
                          continue;
                        }
                      }
                      buf.push(lines[i]);
                    }
                    flush();
                  } else {
                    sub.p(sVal, { align, bold: cellBold, sizePt: cellSzPt, before: 20, after: 20, formulaMode });
                  }
                }
              });
            };
            emitRichCellText(c.text || '');
            if (sub.bodyParts.length === 0) {
              sub.p('', { align, bold: cellBold, sizePt: cellSzPt, before: 20, after: 20, formulaMode });
            } else if (sub.bodyParts[sub.bodyParts.length - 1].trim().endsWith('</w:tbl>')) {
              // OOXML yêu cầu ô <w:tc> kết thúc bằng <w:p/> sau bảng lồng
              sub.bodyParts.push('<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>');
            }
            psXml = sub.bodyParts.join('');
          } else if (Array.isArray(c.lines) && c.lines.length > 0) {
            psXml = c.lines.map(ln => {
              const lObj = (typeof ln === 'object' && ln !== null) ? ln : { text: String(ln || '') };
              const lSz = ((lObj.sizePt || c.sizePt || o.sizePt || 10.5) * 2);
              const lBold = Boolean(lObj.bold || isHeader);
              const lItalic = Boolean(lObj.italic);
              const lAlign = lObj.align || align;
              const lRuns = lObj.rawRunsXml
                ? lObj.rawRunsXml
                : ((ExamApp.OmmlMath && ExamApp.OmmlMath.textToWordRunsXml)
                  ? ExamApp.OmmlMath.textToWordRunsXml(lObj.text || '', { font: 'Times New Roman', szHalfPt: lSz, bold: lBold, italic: lItalic, formulaMode })
                  : `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${lBold ? '<w:b/>' : ''}${lItalic ? '<w:i/>' : ''}<w:sz w:val="${lSz}"/><w:szCs w:val="${lSz}"/></w:rPr><w:t xml:space="preserve">${escXml(lObj.text || '')}</w:t></w:r>`);
              return `<w:p><w:pPr><w:jc w:val="${lAlign}"/><w:spacing w:before="15" w:after="15"/></w:pPr>${lRuns}</w:p>`;
            }).join('');
          } else {
            const sz = ((c.sizePt || o.sizePt || 10.5) * 2);
            const bold = Boolean(c.bold || isHeader);
            const italic = Boolean(c.italic);
            const pColorXml = c.prefixColor ? `<w:color w:val="${escXml(c.prefixColor)}"/>` : '';
            const pUlXml = c.prefixUnderline ? '<w:u w:val="single"/>' : '';
            const pBoldXml = c.prefixBold
              ? `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:b/>${pColorXml}${pUlXml}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escXml(c.prefixBold)}</w:t></w:r>`
              : '';
            const bodyRuns = (ExamApp.OmmlMath && ExamApp.OmmlMath.textToWordRunsXml)
              ? ExamApp.OmmlMath.textToWordRunsXml(c.text || '', { font: 'Times New Roman', szHalfPt: sz, bold, italic, formulaMode })
              : (() => {
                  const lines = String(c.text || '').split('\n');
                  return lines.map((line, li) => {
                    const br = li > 0 ? '<w:br/>' : '';
                    return `${br}<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>${bold ? '<w:b/>' : ''}${italic ? '<w:i/>' : ''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escXml(line)}</w:t></w:r>`;
                  }).join('');
                })();
            psXml = `<w:p><w:pPr><w:jc w:val="${align}"/><w:spacing w:before="20" w:after="20"/></w:pPr>${pBoldXml}${bodyRuns}</w:p>`;
          }
          return `<w:tc><w:tcPr>${wProp}${gs}${vm}${boxBdr}${fill}${vAlign}</w:tcPr>${psXml}</w:tc>`;
        }).join('');
        return `<w:tr>${trPr}${tcXml}</w:tr>`;
      }).join('');

      this.bodyParts.push(`<w:tbl>
        <w:tblPr>
          <w:tblW w:w="${totalW}" w:type="dxa"/>
          <w:tblLayout w:type="fixed"/>
          ${borderStyle}
          <w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar>
        </w:tblPr>
        <w:tblGrid>${gridCols}</w:tblGrid>
        ${trXml}
      </w:tbl>`);
    }

    buildUint8(finalLandscape) {
      const zip = new PureZip();
      const footerXml = this.buildFooterXml(finalLandscape);
      const firstHeaderXml = this.buildFirstPageHeaderXml();
      const hasFooter = Boolean(footerXml);
      const hasHeader = Boolean(firstHeaderXml);
      const hasSettings = hasFooter || hasHeader || this.hasDynamicFields;

      const headerRefXml = hasHeader
        ? '<w:headerReference w:type="first" r:id="rIdHdrFirst"/><w:headerReference w:type="default" r:id="rIdHdrDef"/>'
        : '';
      const footerRefXml = hasFooter
        ? (hasHeader
          ? '<w:footerReference w:type="first" r:id="rIdFtr1"/><w:footerReference w:type="default" r:id="rIdFtr1"/>'
          : '<w:footerReference w:type="default" r:id="rIdFtr1"/>')
        : '';
      const titlePgXml = hasHeader ? '<w:titlePg/>' : '';
      const topMarPortrait = hasHeader ? '1020' : '1134';
      const sect = finalLandscape
        ? `${headerRefXml}${footerRefXml}<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="850" w:right="850" w:bottom="850" w:left="950"${hasHeader ? ' w:header="567"' : ''}${hasFooter ? ' w:footer="567"' : ''}/>${titlePgXml}`
        : `${headerRefXml}${footerRefXml}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${topMarPortrait}" w:right="850" w:bottom="1134" w:left="1417"${hasHeader ? ' w:header="567"' : ''}${hasFooter ? ' w:footer="567"' : ''}/>${titlePgXml}`;

      const headerOverride = hasHeader
        ? '\n  <Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>'
          + '\n  <Override PartName="/word/header2.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>'
        : '';
      const footerOverride = hasFooter
        ? '\n  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>'
        : '';
      const settingsOverride = hasSettings
        ? '\n  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
        : '';
      const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>${headerOverride}${footerOverride}${settingsOverride}
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

      const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

      const mediaRels = this.media.map(m =>
        `<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.filename}"/>`
      ).join('\n  ');
      const headerRel = hasHeader
        ? `\n  <Relationship Id="rIdHdrFirst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>`
          + `\n  <Relationship Id="rIdHdrDef" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header2.xml"/>`
        : '';
      const footerRel = hasFooter
        ? `\n  <Relationship Id="rIdFtr1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>`
        : '';
      const settingsRel = hasSettings
        ? `\n  <Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>`
        : '';

      const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${headerRel}${footerRel}${settingsRel}
  ${mediaRels}
</Relationships>`;

      const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:rPrDefault>
  </w:docDefaults>
</w:styles>`;

      const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:defaultTabStop w:val="720"/>
</w:settings>`;

      const nowIso = new Date().toISOString();
      const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:creator>To Toan - Tin PTDTNT Tay Ninh</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>
</cp:coreProperties>`;

      const appXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Microsoft Office Word</Application>
  <Pages>${Math.max(1, Number(this.docPagesHint) || 1)}</Pages>
</Properties>`;

      const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
  <w:body>
    ${this.bodyParts.join('\n')}
    <w:sectPr>${sect}</w:sectPr>
  </w:body>
</w:document>`;

      zip.addText('[Content_Types].xml', contentTypes);
      zip.addText('_rels/.rels', rootRels);
      zip.addText('docProps/core.xml', coreXml);
      zip.addText('docProps/app.xml', appXml);
      zip.addText('word/_rels/document.xml.rels', docRels);
      zip.addText('word/styles.xml', stylesXml);
      if (hasSettings) zip.addText('word/settings.xml', settingsXml);
      if (hasHeader) {
        zip.addText('word/header1.xml', firstHeaderXml);
        zip.addText('word/header2.xml', this.buildDefaultEmptyHeaderXml());
      }
      if (hasFooter) zip.addText('word/footer1.xml', footerXml);
      zip.addText('word/document.xml', docXml);
      this.media.forEach(m => zip.addBytes(`word/media/${m.filename}`, m.bytes));

      return zip.buildUint8();
    }

    buildBlob(finalLandscape) {
      return new Blob([this.buildUint8(finalLandscape)], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
    }
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { document.body.removeChild(a); } catch (e) {}
    }, 300);
    setTimeout(() => {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 15000);
  }

  function sanitizeSchoolYearSlug(schoolYear) {
    return String(schoolYear || '')
      .trim()
      .replace(/\s*[-–—\/]\s*/g, '-')
      .replace(/[^0-9A-Za-z_-]/g, '');
  }

  function safeFilePrefix(profile) {
    const m = profile.meta;
    const subj = ExamApp.Presets.getSubjectSlug(m.subject);
    const sem = (m.semester || 'HK1').toUpperCase();
    const yearSlug = sanitizeSchoolYearSlug(m.schoolYear);
    return yearSlug ? `${subj}_Lop${m.grade}_${sem}_${yearSlug}` : `${subj}_Lop${m.grade}_${sem}`;
  }

  function stripOptionPrefix(text) {
    let s = String(text || '').trim();
    while (/^(?:\*\s*)?[A-D][\.\)\:]\s+/i.test(s)) {
      s = s.replace(/^(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
    }
    return s;
  }

  function stripTfPrefix(text) {
    let s = String(text || '').trim();
    while (/^[a-d][\.\)\:]\s+/i.test(s)) {
      s = s.replace(/^[a-d][\.\)\:]\s+/i, '').trim();
    }
    return s;
  }

  function formatExamPts(n) {
    const v = ExamApp.Store.round2(n);
    if (Math.abs(v - Math.round(v)) < 0.005) return String(Math.round(v));
    return String(v).replace('.', ',');
  }

  function estimateExamPages(examData) {
    const e = examData || { mcq: [], tf: [], short: [], essay: [] };
    const all = [...(e.mcq || []), ...(e.tf || []), ...(e.short || []), ...(e.essay || [])];
    let weight = 6;
    const addVisualWeight = (q) => {
      if (!q) return 0;
      let w = 0;
      if (q.svg || q.imageDataUrl) w += 4.2;
      if (/\\begin\s*\{(?:array|tabular)\}|\|[^|\n]+\|/.test(q.content || '')) w += 3.2;
      if ((q.content || '').length > 220) w += 1.5;
      return w;
    };
    (e.mcq || []).forEach(q => { weight += 2.6 + addVisualWeight(q); });
    (e.tf || []).forEach(q => { weight += 4.6 + addVisualWeight(q); });
    (e.short || []).forEach(q => { weight += 2.1 + addVisualWeight(q); });
    (e.essay || []).forEach(q => { weight += 3.2 + addVisualWeight(q); });
    const pages = all.length === 0 ? 1 : Math.max(1, Math.ceil(weight / 23));
    return String(pages).padStart(2, '0');
  }

  function scaleCols(cols, targetWidth) {
    const total = cols.reduce((s, w) => s + w, 0) || 1;
    const ratio = targetWidth / total;
    const out = cols.map(w => Math.max(240, Math.round(w * ratio)));
    const sum = out.reduce((s, w) => s + w, 0);
    if (out.length > 0) out[out.length - 1] += (targetWidth - sum);
    return out;
  }

  // ================= 1. PHỤ LỤC I: MA TRẬN (19 CỘT, A4 NGANG HOẶC DỌC) =================
  function appendMatrixToBuilder(doc, profile, opts) {
    ExamApp.Store.pruneInvalidMatrixRows(profile);
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const displayMode = ExamApp.Store.getState().settings.matrixDisplayMode || 'count';
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.matrixOrientation !== 'portrait');

    doc.p('Phụ lục I', { bold: true, sizePt: 12, before: 0, after: 20 });
    doc.p(`MA TRẬN ${m.examType.toUpperCase()}`, { bold: true, align: 'center', sizePt: 13, before: 20, after: 20 });
    doc.p(`MÔN HỌC: ${subjName}, LỚP ${m.grade}, NĂM HỌC ${m.schoolYear}`, { bold: true, align: 'center', sizePt: 12, before: 0, after: 20 });
    const refDoc = String(m.referenceDoc || '').trim();
    if (refDoc) doc.p(`(${refDoc})`, { italic: true, align: 'center', sizePt: 11, before: 0, after: 100 });

    // Tổng bề rộng A4 ngang ~ 15000 dxa (19 cột), A4 dọc = 9600 dxa
    const baseCols = [420, 1850, 2450, 560, 560, 560, 620, 620, 620, 560, 560, 560, 560, 560, 560, 600, 600, 600, 750];
    const cols = landscape ? baseCols : scaleCols(baseCols, 9600);
    const H = 'E8EEF7';

    const r1 = [
      { text: 'TT', vMerge: 'restart', fill: H },
      { text: 'Chủ đề/Chương', vMerge: 'restart', fill: H },
      { text: 'Nội dung/đơn vị kiến thức', vMerge: 'restart', fill: H },
      { text: 'Mức độ đánh giá', colSpan: 12, fill: H },
      { text: 'Tổng', colSpan: 3, fill: H },
      { text: 'Tỉ lệ %\nđiểm', vMerge: 'restart', fill: H }
    ];
    const r2 = [
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: 'Trắc nghiệm khách quan', colSpan: 9, fill: H },
      { text: 'Tự luận', colSpan: 3, vMerge: 'restart', fill: H },
      { text: '', colSpan: 3, vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H }
    ];
    const r3 = [
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: 'Nhiều lựa chọn', colSpan: 3, fill: H },
      { text: '“Đúng – Sai”', colSpan: 3, fill: H },
      { text: 'Trả lời ngắn', colSpan: 3, fill: H },
      { text: '', colSpan: 3, vMerge: 'continue', fill: H },
      { text: '', colSpan: 3, vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H }
    ];
    const r4 = [
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: '', vMerge: 'continue', fill: H }
    ];

    const tableRows = [r1, r2, r3, r4];
    const rowEntries = (profile.matrixRows || []).map((row, idx) => ({ row, rs: stats.rowStats[idx] }));
    const nonZeroEntries = rowEntries.filter(e => e.rs && (e.rs.totalsByLevel.biet + e.rs.totalsByLevel.hieu + e.rs.totalsByLevel.vd) > 0);
    const matrixEntries = nonZeroEntries.length > 0 ? nonZeroEntries : rowEntries;

    let chapCounter = 0;
    let prevChap = null;

    matrixEntries.forEach(({ row, rs }) => {
      const isNewChap = row.chapterName !== prevChap;
      if (isNewChap) chapCounter++;
      prevChap = row.chapterName;

      const cellVal = (t, l) => {
        const c = (row.counts && row.counts[t] && row.counts[t][l]) || 0;
        if (!c) return { text: '', align: 'center' };
        if (displayMode === 'numbering') {
          return { text: (rs.cellNumbers[`${t}-${l}`] || []).join(', '), align: 'center' };
        }
        return { text: String(c), align: 'center' };
      };

      tableRows.push([
        isNewChap ? { text: String(chapCounter), vMerge: 'restart', align: 'center' } : { text: '', vMerge: 'continue' },
        isNewChap ? { text: row.chapterName, vMerge: 'restart', bold: true } : { text: '', vMerge: 'continue' },
        { text: row.unitName },
        cellVal('mcq', 'biet'), cellVal('mcq', 'hieu'), cellVal('mcq', 'vd'),
        cellVal('tf', 'biet'), cellVal('tf', 'hieu'), cellVal('tf', 'vd'),
        cellVal('short', 'biet'), cellVal('short', 'hieu'), cellVal('short', 'vd'),
        cellVal('essay', 'biet'), cellVal('essay', 'hieu'), cellVal('essay', 'vd'),
        { text: rs.totalsByLevel.biet ? String(rs.totalsByLevel.biet) : '', align: 'center', bold: true },
        { text: rs.totalsByLevel.hieu ? String(rs.totalsByLevel.hieu) : '', align: 'center', bold: true },
        { text: rs.totalsByLevel.vd ? String(rs.totalsByLevel.vd) : '', align: 'center', bold: true },
        { text: fmt(rs.percent) + '%', align: 'center', bold: true }
      ]);
    });

    const S = 'F1F5F9';
    const cNum = (t, l) => ({ text: stats.colCounts[`${t}-${l}`] ? String(stats.colCounts[`${t}-${l}`]) : '', align: 'center', bold: true, fill: S });

    tableRows.push([
      { text: 'Tổng số câu', colSpan: 3, align: 'center', bold: true, fill: S },
      cNum('mcq', 'biet'), cNum('mcq', 'hieu'), cNum('mcq', 'vd'),
      cNum('tf', 'biet'), cNum('tf', 'hieu'), cNum('tf', 'vd'),
      cNum('short', 'biet'), cNum('short', 'hieu'), cNum('short', 'vd'),
      cNum('essay', 'biet'), cNum('essay', 'hieu'), cNum('essay', 'vd'),
      { text: String(stats.levelCounts.biet), align: 'center', bold: true, fill: S },
      { text: String(stats.levelCounts.hieu), align: 'center', bold: true, fill: S },
      { text: String(stats.levelCounts.vd), align: 'center', bold: true, fill: S },
      { text: String(stats.totalItems), align: 'center', bold: true, fill: S }
    ]);

    tableRows.push([
      { text: 'Tổng số điểm', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.mcq, 1), colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.tf, 1), colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.short, 1), colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.essay, 1), colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.levelPoints.biet, 1), align: 'center', bold: true, fill: S },
      { text: fmt(stats.levelPoints.hieu, 1), align: 'center', bold: true, fill: S },
      { text: fmt(stats.levelPoints.vd, 1), align: 'center', bold: true, fill: S },
      { text: fmt(stats.totalPoints, 1), align: 'center', bold: true, fill: S }
    ]);

    tableRows.push([
      { text: 'Tỉ lệ %', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.mcq) + '%', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.tf) + '%', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.short) + '%', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.essay) + '%', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.levelPercents.biet) + '%', align: 'center', bold: true, fill: S },
      { text: fmt(stats.levelPercents.hieu) + '%', align: 'center', bold: true, fill: S },
      { text: fmt(stats.levelPercents.vd) + '%', align: 'center', bold: true, fill: S },
      { text: '100%', align: 'center', bold: true, fill: S }
    ]);

    doc.table(cols, tableRows, { headerRows: 4, sizePt: landscape ? 9.5 : 8 });
    if (stats.counters.tf > 0) {
      doc.p(ExamApp.Presets.getTfScoringText(m).matrixNote, { italic: true, sizePt: 10.5, before: 80 });
    }
  }

  // ================= 2. PHỤ LỤC II: BẢNG ĐẶC TẢ (16 CỘT, A4 NGANG HOẶC DỌC) =================
  function appendSpecToBuilder(doc, profile, opts) {
    ExamApp.Store.pruneInvalidMatrixRows(profile);
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.specOrientation !== 'portrait');

    doc.p('Phụ lục II', { bold: true, sizePt: 12, before: 0, after: 20 });
    doc.p(`BẢNG ĐẶC TẢ ${m.examType.toUpperCase()}`, { bold: true, align: 'center', sizePt: 13, before: 20, after: 20 });
    doc.p(`MÔN HỌC: ${subjName}, LỚP ${m.grade}, NĂM HỌC ${m.schoolYear}`, { bold: true, align: 'center', sizePt: 12, before: 0, after: 20 });
    const refDoc = String(m.referenceDoc || '').trim();
    if (refDoc) doc.p(`(${refDoc})`, { italic: true, align: 'center', sizePt: 11, before: 0, after: 100 });

    const baseCols = [420, 1550, 1950, 3600, 620, 620, 620, 650, 650, 650, 620, 620, 620, 620, 620, 620];
    const cols = landscape ? baseCols : scaleCols(baseCols, 9600);
    const H = 'E8EEF7';

    const r1 = [
      { text: 'TT', vMerge: 'restart', fill: H },
      { text: 'Chủ đề/Chương', vMerge: 'restart', fill: H },
      { text: 'Nội dung/đơn vị kiến thức', vMerge: 'restart', fill: H },
      { text: 'Yêu cầu cần đạt', vMerge: 'restart', fill: H },
      { text: 'Số câu hỏi ở các mức độ đánh giá', colSpan: 12, fill: H }
    ];
    const r2 = [
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: 'Trắc nghiệm khách quan', colSpan: 9, fill: H },
      { text: 'Tự luận', colSpan: 3, vMerge: 'restart', fill: H }
    ];
    const r3 = [
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: 'Nhiều lựa chọn', colSpan: 3, fill: H },
      { text: '“Đúng – Sai”', colSpan: 3, fill: H },
      { text: 'Trả lời ngắn', colSpan: 3, fill: H },
      { text: '', colSpan: 3, vMerge: 'continue', fill: H }
    ];
    const r4 = [
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: '', vMerge: 'continue', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H },
      { text: 'Biết', fill: H }, { text: 'Hiểu', fill: H }, { text: 'Vận dụng', fill: H }
    ];

    const tableRows = [r1, r2, r3, r4];
    const activeEntries = (profile.matrixRows || [])
      .map((row, idx) => ({ row, rs: stats.rowStats[idx] }))
      .filter(e => e.rs && (e.rs.totalsByLevel.biet + e.rs.totalsByLevel.hieu + e.rs.totalsByLevel.vd) > 0);

    let chapCounter = 0;
    let prevChap = null;

    activeEntries.forEach(({ row, rs }) => {
      const isNewChap = row.chapterName !== prevChap;
      if (isNewChap) chapCounter++;
      prevChap = row.chapterName;

      const yLines = [];
      if (rs.totalsByLevel.biet > 0 && row.yccd && row.yccd.biet) yLines.push(`Biết:\n${row.yccd.biet}`);
      if (rs.totalsByLevel.hieu > 0 && row.yccd && row.yccd.hieu) yLines.push(`Hiểu:\n${row.yccd.hieu}`);
      if (rs.totalsByLevel.vd > 0 && row.yccd && row.yccd.vd) yLines.push(`Vận dụng:\n${row.yccd.vd}`);

      const specCell = (t, l) => {
        const nums = rs.cellNumbers[`${t}-${l}`] || [];
        if (nums.length === 0) return { text: '', align: 'center' };
        const comp = (row.compCodes && row.compCodes[`${t}-${l}`]) || ExamApp.Presets.getDefaultCompCode(m.subject);
        return { text: `${nums.join(', ')}\n(${comp})`, align: 'center' };
      };

      tableRows.push([
        isNewChap ? { text: String(chapCounter), vMerge: 'restart', align: 'center' } : { text: '', vMerge: 'continue' },
        isNewChap ? { text: row.chapterName, vMerge: 'restart', bold: true } : { text: '', vMerge: 'continue' },
        { text: row.unitName },
        { text: yLines.join('\n') },
        specCell('mcq', 'biet'), specCell('mcq', 'hieu'), specCell('mcq', 'vd'),
        specCell('tf', 'biet'), specCell('tf', 'hieu'), specCell('tf', 'vd'),
        specCell('short', 'biet'), specCell('short', 'hieu'), specCell('short', 'vd'),
        specCell('essay', 'biet'), specCell('essay', 'hieu'), specCell('essay', 'vd')
      ]);
    });

    const S = 'F1F5F9';
    const cNum = (t, l) => ({ text: stats.colCounts[`${t}-${l}`] ? String(stats.colCounts[`${t}-${l}`]) : '', align: 'center', bold: true, fill: S });

    tableRows.push([
      { text: 'Tổng số câu', colSpan: 4, align: 'center', bold: true, fill: S },
      cNum('mcq', 'biet'), cNum('mcq', 'hieu'), cNum('mcq', 'vd'),
      cNum('tf', 'biet'), cNum('tf', 'hieu'), cNum('tf', 'vd'),
      cNum('short', 'biet'), cNum('short', 'hieu'), cNum('short', 'vd'),
      cNum('essay', 'biet'), cNum('essay', 'hieu'), cNum('essay', 'vd')
    ]);
    tableRows.push([
      { text: 'Tổng số điểm', colSpan: 4, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.mcq, 1), colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.tf, 1), colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.short, 1), colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePoints.essay, 1), colSpan: 3, align: 'center', bold: true, fill: S }
    ]);
    tableRows.push([
      { text: 'Tỉ lệ %', colSpan: 4, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.mcq) + '%', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.tf) + '%', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.short) + '%', colSpan: 3, align: 'center', bold: true, fill: S },
      { text: fmt(stats.typePercents.essay) + '%', colSpan: 3, align: 'center', bold: true, fill: S }
    ]);

    doc.table(cols, tableRows, { headerRows: 4, sizePt: landscape ? 9.5 : 8 });

    const comps = ExamApp.Presets.getCompetenciesBySubject(m.subject);
    const note = comps.map(c => `${c.code}: ${c.name}`).join('; ');
    doc.p(`Ghi chú mã năng lực đặc thù: ${note}.`, { italic: true, sizePt: 10.5, before: 80 });
  }

  // ================= 3. ĐỀ KIỂM TRA (A4 DỌC) =================
  function imageDataUrlToPng(dataUrl) {
    return new Promise((resolve) => {
      try {
        const img = new Image();
        img.onload = function () {
          try {
            const canvas = document.createElement('canvas');
            const w = img.naturalWidth || 360;
            const h = img.naturalHeight || 270;
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/png'));
          } catch (err) {
            resolve(null);
          }
        };
        img.onerror = function () { resolve(null); };
        img.src = dataUrl;
      } catch (e) {
        resolve(null);
      }
    });
  }

  function parseSvgDims(svgStr) {
    const mw = String(svgStr || '').match(/\bwidth="(\d+(?:\.\d+)?)"/);
    const mh = String(svgStr || '').match(/\bheight="(\d+(?:\.\d+)?)"/);
    return {
      w: mw ? Math.round(Number(mw[1])) : 360,
      h: mh ? Math.round(Number(mh[1])) : 270,
      isBbt: String(svgStr || '').includes('data-kind="bbt"')
    };
  }

  async function rasterizeQuestionImages(examData) {
    const imgMap = new Map();
    const inlineBbtMap = new Map();
    const all = Array.isArray(examData)
      ? examData.filter(Boolean)
      : [...(examData && examData.mcq || []), ...(examData && examData.tf || []), ...(examData && examData.short || []), ...(examData && examData.essay || [])];
    for (const q of all) {
      if (q.imageDataUrl && q.imageDataUrl.startsWith('data:image/png')) {
        imgMap.set(q.id, { dataUrl: q.imageDataUrl, maxW: 300, maxH: 225 });
      } else if (q.imageDataUrl && q.imageDataUrl.startsWith('data:image/')) {
        const png = await imageDataUrlToPng(q.imageDataUrl);
        if (png) imgMap.set(q.id, { dataUrl: png, maxW: 300, maxH: 225 });
      } else if (q.svg && ExamApp.GraphBuilder) {
        const safeSvg = typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function'
          ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
          : q.svg;
        if (safeSvg) {
          const dims = parseSvgDims(safeSvg);
          const png = await ExamApp.GraphBuilder.svgToPngDataUrl(safeSvg, dims.w, dims.h);
          if (png) {
            imgMap.set(q.id, {
              dataUrl: png,
              maxW: dims.isBbt ? 440 : 300,
              maxH: dims.isBbt ? 210 : 225
            });
          }
        }
      }
      if (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.extractVariationTableSvgsFromText === 'function') {
        const bbtSvgs = ExamApp.GraphBuilder.extractVariationTableSvgsFromText(q.content || '');
        for (const svg of bbtSvgs) {
          if (inlineBbtMap.has(svg)) continue;
          const dims = parseSvgDims(svg);
          const png = await ExamApp.GraphBuilder.svgToPngDataUrl(svg, dims.w, dims.h);
          if (png) inlineBbtMap.set(svg, png);
        }
      }
    }
    return { imgMap, inlineBbtMap };
  }

  function buildWordDynamicPageCountRuns(szHalfPt, fallbackStr) {
    const rPr = `<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:i/><w:sz w:val="${szHalfPt}"/><w:szCs w:val="${szHalfPt}"/></w:rPr>`;
    return `<w:r>${rPr}<w:t xml:space="preserve">(Đề thi có </w:t></w:r>`
      + `<w:fldSimple w:instr=" NUMPAGES \\# &quot;00&quot; "><w:r>${rPr}<w:t>${escXml(fallbackStr)}</w:t></w:r></w:fldSimple>`
      + `<w:r>${rPr}<w:t xml:space="preserve"> trang)</w:t></w:r>`;
  }

  async function appendExamToBuilder(doc, profile, examData, opts) {
    const o = opts || {};
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);
    const { imgMap, inlineBbtMap } = await rasterizeQuestionImages(examData);
    const actualPageNum = (o && Number(o.actualPages) > 0) ? Math.round(Number(o.actualPages)) : 0;
    const pageStr = actualPageNum > 0 ? String(actualPageNum).padStart(2, '0') : estimateExamPages(examData);
    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(examData)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    doc.hasDynamicFields = true;

    const isBackupExam = (examData && examData.examSet === 'backup') || (o && o.examSet === 'backup') || /dự\s*phòng/i.test(m.examType || '');
    const examStatusTitle = isBackupExam ? 'ĐỀ DỰ PHÒNG' : 'ĐỀ CHÍNH THỨC';

    const headerRows = [
      [
        {
          align: 'center',
          lines: [
            { text: m.department, bold: false, sizePt: 11 },
            { text: m.school, bold: true, sizePt: 11 },
            { text: examStatusTitle, bold: true, sizePt: 11 },
            { text: `(Đề thi có ${pageStr} trang)`, italic: true, sizePt: 11, rawRunsXml: buildWordDynamicPageCountRuns(22, pageStr) }
          ]
        },
        {
          align: 'center',
          lines: [
            { text: m.examType.toUpperCase(), bold: true, sizePt: 11 },
            { text: `NĂM HỌC ${m.schoolYear}`, bold: true, sizePt: 11 },
            { text: `Môn kiểm tra: ${subjName}, Lớp: ${m.grade}`, bold: true, sizePt: 11 },
            { text: `Thời gian làm bài: ${m.duration} phút`, bold: true, sizePt: 11 },
            { text: '(không kể thời gian phát đề)', italic: true, sizePt: 11 }
          ]
        }
      ]
    ];

    if (o.headerInFirstPageHdr) {
      const hdrSub = new DocxBuilder();
      hdrSub.table([4700, 4900], headerRows, { noBorder: true, sizePt: 11 });
      doc.setFirstPageHeaderXml(hdrSub.bodyParts.join('\n'));
    } else {
      doc.table([4700, 4900], headerRows, { noBorder: true, sizePt: 11 });
      doc.p('', { before: 10, after: 10 });
    }

    doc.table([7200, 2400], [
      [
        {
          align: 'left',
          lines: [
            { text: 'Họ và tên học sinh: ..................................................................', sizePt: 11 },
            { text: 'Số báo danh: ............................... lớp ...................................', sizePt: 11 }
          ]
        },
        {
          text: `Mã đề: ${examData.code || 'GỐC'}`,
          align: 'center',
          bold: true,
          sizePt: 11.5,
          boxBorder: true
        }
      ]
    ], { noBorder: true, sizePt: 11 });

    doc.p('', { before: 20, after: 20 });

    const emitQuestionVisual = (q) => {
      const info = imgMap.get(q.id);
      if (!info) return;
      if (typeof info === 'string') doc.addImagePng(info, 300, 225);
      else doc.addImagePng(info.dataUrl, info.maxW, info.maxH);
    };

    const emitPassageIfNeeded = (list, idx) => {
      const q = list[idx];
      const pg = q && String(q.passageGroup || '').trim();
      const pText = q && String(q.passageText || '').trim();
      if (!pText) return;
      const prevPg = idx > 0 && list[idx - 1] ? String(list[idx - 1].passageGroup || '').trim() : '';
      if (pg && prevPg === pg) return;
      let endIdx = idx;
      if (pg) {
        while (endIdx + 1 < list.length && String((list[endIdx + 1] && list[endIdx + 1].passageGroup) || '').trim() === pg) {
          endIdx++;
        }
      }
      const rangeLbl = endIdx > idx ? ` (Câu ${idx + 1} – Câu ${endIdx + 1})` : '';
      const pTitle = String(q.passageTitle || 'Đọc ngữ liệu sau và trả lời các câu hỏi:').trim();
      doc.p(`${pTitle}${rangeLbl}`, { bold: true, italic: true, sizePt: 11.5, before: 60, after: 25 });
      doc.table([9600], [[{ text: pText, sizePt: 11.5, align: 'left' }]], { sizePt: 11.5 });
      doc.p('', { before: 10, after: 15 });
    };

    if (examData.mcq.length > 0) {
      doc.p(`PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${formatExamPts(stats.typePoints.mcq)} điểm). Thí sinh trả lời từ câu 1 đến câu ${examData.mcq.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.`, { bold: true, sizePt: 12, before: 80, after: 40 });
      examData.mcq.forEach((q, idx) => {
        emitPassageIfNeeded(examData.mcq, idx);
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitQuestionVisual(q);
        const opts = (q.options || ['', '', '', '']).map(o => stripOptionPrefix(o));
        const letters = ['A', 'B', 'C', 'D'];
        const hasCodeOpt = opts.some(o => String(o).includes('```'));
        if (hasCodeOpt) {
          opts.forEach((opt, oi) => doc.richContent(opt, `${letters[oi]}. `, inlineBbtMap));
        } else {
          doc.table([4800, 4800], [
            [
              { prefixBold: 'A. ', text: opts[0] || '', sizePt: 12 },
              { prefixBold: 'B. ', text: opts[1] || '', sizePt: 12 }
            ],
            [
              { prefixBold: 'C. ', text: opts[2] || '', sizePt: 12 },
              { prefixBold: 'D. ', text: opts[3] || '', sizePt: 12 }
            ]
          ], { noBorder: true, sizePt: 12 });
        }
      });
    }

    if (examData.tf.length > 0) {
      doc.p(`PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${formatExamPts(stats.typePoints.tf)} điểm). Thí sinh trả lời từ câu 1 đến câu ${examData.tf.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`, { bold: true, sizePt: 12, before: 100, after: 40 });
      examData.tf.forEach((q, idx) => {
        emitPassageIfNeeded(examData.tf, idx);
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitQuestionVisual(q);
        (q.tfItems || []).forEach((it, ii) => {
          const ch = String.fromCharCode(97 + ii);
          doc.p(stripTfPrefix(it.text), { prefixBold: `${ch}) `, sizePt: 12, before: 15, after: 15 });
        });
      });
    }

    if (examData.short.length > 0) {
      doc.p(`PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${formatExamPts(stats.typePoints.short)} điểm). Thí sinh trả lời từ câu 1 đến câu ${examData.short.length}.`, { bold: true, sizePt: 12, before: 100, after: 40 });
      examData.short.forEach((q, idx) => {
        emitPassageIfNeeded(examData.short, idx);
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitQuestionVisual(q);
      });
    }

    if (examData.essay.length > 0) {
      doc.p(`PHẦN ${partRom.essay || 'IV'}. Tự luận (${formatExamPts(stats.typePoints.essay)} điểm)`, { bold: true, sizePt: 12, before: 100, after: 40 });
      examData.essay.forEach((q, idx) => {
        emitPassageIfNeeded(examData.essay, idx);
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitQuestionVisual(q);
      });
    }

    doc.p('------ HẾT ------', { bold: true, align: 'center', sizePt: 12, before: 120 });
  }

  // ================= 4. HƯỚNG DẪN CHẤM & ĐÁP ÁN (MẪU TRƯỜNG PTDTNT TÂY NINH) =================
  function appendAnswerKeyToBuilder(doc, profile, examDataOrList) {
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);

    const list = Array.isArray(examDataOrList)
      ? examDataOrList.filter(Boolean)
      : (examDataOrList ? [examDataOrList] : []);
    if (list.length === 0) {
      list.push(ExamApp.Mixer.resolveOriginalExamData(profile, ExamApp.Store.getState().questionBank));
    }
    const baseExam = list[0];
    const isReserve = (baseExam && baseExam.examSet === 'backup') || /dự\s*phòng/i.test(m.examType || '');
    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(baseExam)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };

    doc.p(m.department, { bold: false, align: 'center', sizePt: 12, before: 0, after: 15 });
    doc.p(m.school, { bold: true, align: 'center', sizePt: 12, before: 0, after: 20 });
    doc.p(`ĐÁP ÁN ${m.examType.toUpperCase()} - NĂM HỌC ${m.schoolYear}`, { bold: true, align: 'center', sizePt: 12.5, before: 10, after: 15 });
    doc.p(`Môn : ${subjName} ${m.grade}`, { bold: true, align: 'center', sizePt: 12, before: 0, after: 15 });
    doc.p(isReserve ? 'ĐỀ DỰ PHÒNG' : 'ĐỀ CHÍNH THỨC', { bold: true, align: 'center', sizePt: 12, before: 0, after: 90 });

    const buildCodeTableCols = () => {
      const firstW = 1800;
      const remain = 9600 - firstW;
      const n = Math.max(1, list.length);
      const eachW = Math.floor(remain / n);
      const cols = [firstW];
      for (let i = 0; i < n; i++) {
        cols.push(i === n - 1 ? remain - eachW * (n - 1) : eachW);
      }
      return cols;
    };

    if (baseExam.mcq && baseExam.mcq.length > 0) {
      doc.p(`PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${formatExamPts(stats.typePoints.mcq)} điểm). Thí sinh trả lời từ câu 1 đến câu ${baseExam.mcq.length} (Mỗi câu trả lời đúng thí sinh được ${fmt(m.weights.mcq)} điểm)`, { bold: true, sizePt: 11.5, before: 60, after: 40 });
      const rows = [[
        { text: 'Câu\\Mã Đề', bold: true, align: 'center', fill: 'E8EEF7' },
        ...list.map(v => ({ text: String(v.code || 'GỐC'), bold: true, align: 'center', fill: 'E8EEF7' }))
      ]];
      for (let i = 0; i < baseExam.mcq.length; i++) {
        rows.push([
          { text: String(i + 1), bold: true, align: 'center' },
          ...list.map(v => ({ text: String((v.mcq[i] && v.mcq[i].answer) || 'A').trim().toUpperCase(), bold: true, align: 'center' }))
        ]);
      }
      doc.table(buildCodeTableCols(), rows, { headerRows: 1, sizePt: 11 });
    }

    if (baseExam.tf && baseExam.tf.length > 0) {
      doc.p(`PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${formatExamPts(stats.typePoints.tf)} điểm). Thí sinh trả lời từ câu 1 đến câu ${baseExam.tf.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`, { bold: true, sizePt: 11.5, before: 100, after: 30 });
      const tfTextObj = (ExamApp.Presets && typeof ExamApp.Presets.getTfScoringText === 'function')
        ? ExamApp.Presets.getTfScoringText(m)
        : null;
      const tfBullets = (tfTextObj && Array.isArray(tfTextObj.bulletLines) && tfTextObj.bulletLines.length > 0)
        ? tfTextObj.bulletLines
        : [`Mỗi ý trả lời đúng thí sinh được ${fmt(m.weights.tf)} điểm.`];
      tfBullets.forEach((line, idx) => {
        doc.p(`- ${line}`, { sizePt: 11, before: 10, after: idx === tfBullets.length - 1 ? 40 : 10 });
      });
      const tfRows = [[
        { text: 'Câu\\Mã Đề', bold: true, align: 'center', fill: 'E8EEF7' },
        ...list.map(v => ({ text: String(v.code || 'GỐC'), bold: true, align: 'center', fill: 'E8EEF7' }))
      ]];
      for (let i = 0; i < baseExam.tf.length; i++) {
        tfRows.push([
          { text: String(i + 1), bold: true, align: 'center' },
          ...list.map(v => {
            const q = v.tf[i];
            const ansStr = q ? (q.tfItems || []).map(it => (it.correct ? 'Đ' : 'S')).join('') : '';
            return { text: ansStr, bold: true, align: 'center' };
          })
        ]);
      }
      doc.table(buildCodeTableCols(), tfRows, { headerRows: 1, sizePt: 11 });
    }

    if (baseExam.short && baseExam.short.length > 0) {
      doc.p(`PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${formatExamPts(stats.typePoints.short)} điểm). Thí sinh trả lời từ câu 1 đến câu ${baseExam.short.length}. Mỗi câu trả lời đúng thí sinh được ${fmt(m.weights.short)} điểm`, { bold: true, sizePt: 11.5, before: 100, after: 40 });
      const sRows = [[
        { text: 'Câu\\Mã Đề', bold: true, align: 'center', fill: 'E8EEF7' },
        ...list.map(v => ({ text: String(v.code || 'GỐC'), bold: true, align: 'center', fill: 'E8EEF7' }))
      ]];
      for (let i = 0; i < baseExam.short.length; i++) {
        sRows.push([
          { text: String(i + 1), bold: true, align: 'center' },
          ...list.map(v => {
            let rawAns = String((v.short[i] && v.short[i].answer) || '').trim();
            if (rawAns && !rawAns.includes('$') && /[\\^_]/.test(rawAns)) {
              rawAns = `$${rawAns}$`;
            }
            return { text: rawAns, bold: true, align: 'center' };
          })
        ]);
      }
      doc.table(buildCodeTableCols(), sRows, { headerRows: 1, sizePt: 11 });
    }

    if (baseExam.essay && baseExam.essay.length > 0) {
      doc.p(`PHẦN ${partRom.essay || 'IV'}. Tự luận (${formatExamPts(stats.typePoints.essay)} điểm)`, { bold: true, sizePt: 11.5, before: 100, after: 40 });
      const alignedInfo = (ExamApp.Store && typeof ExamApp.Store.getAlignedEssayRubricsForExport === 'function')
        ? ExamApp.Store.getAlignedEssayRubricsForExport(profile, baseExam.essay)
        : null;
      const eRows = [[
        { text: 'Câu', bold: true, align: 'center', fill: 'E8EEF7' },
        { text: 'HƯỚNG DẪN CHẤM', bold: true, align: 'center', fill: 'E8EEF7' },
        { text: 'THANG ĐIỂM', bold: true, align: 'center', fill: 'E8EEF7' }
      ]];
      baseExam.essay.forEach((q, idx) => {
        const alignedEntry = alignedInfo && alignedInfo.items && alignedInfo.items[idx];
        const rubric = alignedEntry
          ? alignedEntry.rubric
          : (Array.isArray(q.rubric) && q.rubric.length > 0
            ? q.rubric
            : [{ step: q.solution || 'Học sinh trình bày đúng, đủ bước theo đáp án của giáo viên.', point: m.weights.essayDefault || 1.0 }]);
        const qTotalPts = alignedEntry
          ? alignedEntry.total
          : (rubric.reduce((sum, rb) => sum + (Number(rb.point) || 0), 0) || (m.weights.essayDefault || 1.0));
        eRows.push([
          { text: String(idx + 1), bold: true, align: 'center' },
          { text: String(q.content || ''), bold: true, richCell: true, cellWidthDxa: 7300, sizePt: 10.5 },
          { text: formatExamPts(qTotalPts), bold: true, align: 'center' }
        ]);
        rubric.forEach((rb) => {
          eRows.push([
            { text: '', align: 'center' },
            { text: String(rb.step || ''), richCell: true, cellWidthDxa: 7300, sizePt: 10.5 },
            { text: formatExamPts(rb.point), align: 'center' }
          ]);
        });
      });
      doc.table([800, 7600, 1200], eRows, { headerRows: 1, sizePt: 10.5 });
    }

    doc.p('Lưu ý: Nếu thí sinh giải bằng phương pháp khác mà kết quả vẫn đúng so với đáp án thì vẫn chấm điểm tối đa.', { italic: true, sizePt: 11, before: 80 });
  }

  // ================= 5. BIÊN BẢN PHẢN BIỆN NỘI BỘ =================
  function appendReviewMinutesToBuilder(doc, profile) {
    const m = profile.meta;
    const audit = ExamApp.Store.auditProfile(profile, ExamApp.Store.getState().questionBank);
    const subjName = ExamApp.Presets.getSubjectName(m.subject);
    const isSchoolCustom = (ExamApp.Presets && ExamApp.Presets.getRegulationMode)
      ? ExamApp.Presets.getRegulationMode(m) === 'school_custom'
      : (m.regulationMode !== 'cv7991');
    const legalLine = isSchoolCustom
      ? `2. Căn cứ đối chiếu: Chương trình GDPT 2018 (TT 32/2018/TT-BGDĐT, TT 13/2022/TT-BGDĐT), Thông tư 22/2021/TT-BGDĐT và ${m.referenceDoc || 'Quy định kiểm tra, đánh giá riêng của nhà trường / Tổ chuyên môn'}.`
      : '2. Căn cứ đối chiếu: Chương trình GDPT 2018 (TT 32/2018/TT-BGDĐT ngày 26/12/2018, TT 13/2022/TT-BGDĐT ngày 03/08/2022), Thông tư 22/2021/TT-BGDĐT (20/07/2021), Công văn 7991/BGDĐT-GDTrH (17/12/2024), Công văn 1760/SGDĐT-GDTrH và Công văn 471/SGDĐT-GDPT Tây Ninh.';

    doc.table([4500, 5100], [[
      {
        align: 'center',
        lines: [
          { text: m.school, bold: false, sizePt: 11 },
          { text: m.group, bold: true, sizePt: 11 }
        ]
      },
      { text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc', align: 'center', bold: true, sizePt: 11 }
    ]], { noBorder: true });

    doc.p('BIÊN BẢN', { bold: true, align: 'center', sizePt: 14, before: 100, after: 20 });
    doc.p('Nhận xét, phản biện ma trận, bảng đặc tả, đề kiểm tra và hướng dẫn chấm', { bold: true, align: 'center', sizePt: 12, after: 20 });
    doc.p(`${m.examType} – Môn ${subjName} – Lớp ${m.grade} (Năm học ${m.schoolYear})`, { italic: true, align: 'center', sizePt: 11.5, after: 100 });

    doc.p(`1. Đơn vị chuyên môn: ${m.group} – ${m.school}`, { sizePt: 12 });
    doc.p(legalLine, { sizePt: 12 });
    doc.p('3. Kết quả kiểm định tự động cấu trúc và tính thống nhất bộ ba (Ma trận – Đặc tả – Đề gốc):', { bold: true, sizePt: 12, before: 60 });

    audit.findings.forEach(f => {
      const icon = f.level === 'ok' ? '[ĐẠT]' : (f.level === 'warn' ? '[LƯU Ý]' : '[CẦN SỬA]');
      const legal = f.legalRef ? ` [${f.legalRef}]` : '';
      doc.p(`   ${icon} (${f.category})${legal}: ${f.message}`, { sizePt: 11.5 });
    });

    doc.p('4. Ý kiến nhận xét bổ sung của Tổ/Nhóm phản biện:', { bold: true, sizePt: 12, before: 80 });
    doc.p('- Về tính chính xác khoa học, diễn đạt câu hỏi, hình vẽ/mã nguồn: .......................................................................', { sizePt: 12 });
    doc.p('- Về sự bám sát YCCĐ (không vượt mức): ..........................................................................................................', { sizePt: 12 });
    doc.p('- Kết luận: .............................................................................................................................................................', { sizePt: 12 });

    const reviewerSignName = String(m.reviewerName || '').trim()
      || (/toán\s*[–\-]\s*tin/i.test(String(m.group || '')) ? 'Nguyễn Minh Trí' : '.............................................');
    doc.table([4800, 4800], [[
      { text: 'NGƯỜI BIÊN SOẠN\n\n\n\n.............................................', align: 'center', bold: true, sizePt: 11.5 },
      { text: `TỔ TRƯỞNG CHUYÊN MÔN / PHẢN BIỆN\n\n\n\n${reviewerSignName}`, align: 'center', bold: true, sizePt: 11.5 }
    ]], { noBorder: true });
  }

  function exportReviewMinutesDocx(profile) {
    const doc = new DocxBuilder();
    appendReviewMinutesToBuilder(doc, profile);
    downloadBlob(doc.buildBlob(false), `${safeFilePrefix(profile)}_BienBanPhanBien.docx`);
  }

  function buildReviewMinutesDocxBytes(profile) {
    const doc = new DocxBuilder();
    appendReviewMinutesToBuilder(doc, profile);
    return doc.buildUint8(false);
  }

  // ================= CÁC HÀM EXPORT CHÍNH =================
  function exportMatrixDocx(profile, opts) {
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.matrixOrientation !== 'portrait');
    const doc = new DocxBuilder();
    appendMatrixToBuilder(doc, profile, { landscape });
    downloadBlob(doc.buildBlob(landscape), `${safeFilePrefix(profile)}_PhuLucI_MaTran.docx`);
  }

  function exportSpecDocx(profile, opts) {
    if (ExamApp.Store && typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
      ExamApp.Store.syncSpecWithMatrixAndExam(profile, { syncCompFromExam: false });
    }
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.specOrientation !== 'portrait');
    const doc = new DocxBuilder();
    appendSpecToBuilder(doc, profile, { landscape });
    downloadBlob(doc.buildBlob(landscape), `${safeFilePrefix(profile)}_PhuLucII_BangDacTa.docx`);
  }

  function sanitizeCodeForFile(code) {
    if (!code) return '';
    return String(code)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .trim()
      .replace(/[^0-9A-Za-z_-]+/g, '_');
  }

  async function exportExamDocx(profile, examData, opts) {
    const doc = new DocxBuilder();
    const mergedOpts = Object.assign({}, opts, { headerInFirstPageHdr: true });
    await appendExamToBuilder(doc, profile, examData, mergedOpts);
    const estPages = (mergedOpts && Number(mergedOpts.actualPages) > 0)
      ? Math.round(Number(mergedOpts.actualPages))
      : (Number(estimateExamPages(examData)) || 3);
    doc.setFooter(`Mã đề ${examData.code || 'GỐC'}`, {
      showPageNumber: true,
      estPages
    });
    const isBackup = (examData && examData.examSet === 'backup') || (mergedOpts && mergedOpts.examSet === 'backup');
    const setTag = isBackup ? '_DuPhong' : '';
    const cleanCode = sanitizeCodeForFile(examData.code);
    const code = cleanCode ? `_MaDe_${cleanCode}` : '';
    downloadBlob(doc.buildBlob(false), `${safeFilePrefix(profile)}_DeKiemTra${setTag}${code}.docx`);
  }

  function exportAnswerKeyDocx(profile, examDataOrList) {
    const doc = new DocxBuilder();
    appendAnswerKeyToBuilder(doc, profile, examDataOrList);
    const list = Array.isArray(examDataOrList) ? examDataOrList.filter(Boolean) : (examDataOrList ? [examDataOrList] : []);
    const isBackup = list.length > 0 && list[0] && list[0].examSet === 'backup';
    const setTag = isBackup ? '_DuPhong' : '';
    doc.setFooter(isBackup ? 'Đáp án & Hướng dẫn chấm (Dự phòng)' : 'Đáp án & Hướng dẫn chấm', { showPageNumber: true, estPages: 2 });
    if (list.length > 1) {
      downloadBlob(doc.buildBlob(false), `${safeFilePrefix(profile)}_DapAn${setTag}_TongHop.docx`);
      return;
    }
    const single = list[0];
    const cleanCode = sanitizeCodeForFile(single && single.code);
    const code = cleanCode ? `_MaDe_${cleanCode}` : '';
    downloadBlob(doc.buildBlob(false), `${safeFilePrefix(profile)}_DapAn${setTag}${code}.docx`);
  }

  function buildMatrixDocxBytes(profile, opts) {
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.matrixOrientation !== 'portrait');
    const doc = new DocxBuilder();
    appendMatrixToBuilder(doc, profile, { landscape });
    return doc.buildUint8(landscape);
  }

  function buildSpecDocxBytes(profile, opts) {
    const landscape = (opts && opts.landscape !== undefined)
      ? Boolean(opts.landscape)
      : (ExamApp.Store.getState().settings.specOrientation !== 'portrait');
    const doc = new DocxBuilder();
    appendSpecToBuilder(doc, profile, { landscape });
    return doc.buildUint8(landscape);
  }

  async function buildExamDocxBytes(profile, examData, opts) {
    const doc = new DocxBuilder();
    const mergedOpts = Object.assign({}, opts, { headerInFirstPageHdr: true });
    await appendExamToBuilder(doc, profile, examData, mergedOpts);
    const estPages = (mergedOpts && Number(mergedOpts.actualPages) > 0)
      ? Math.round(Number(mergedOpts.actualPages))
      : (Number(estimateExamPages(examData)) || 3);
    doc.setFooter(`Mã đề ${examData.code || 'GỐC'}`, {
      showPageNumber: true,
      estPages
    });
    return doc.buildUint8(false);
  }

  function buildAnswerKeyDocxBytes(profile, examDataOrList) {
    const doc = new DocxBuilder();
    appendAnswerKeyToBuilder(doc, profile, examDataOrList);
    doc.setFooter('Đáp án & Hướng dẫn chấm', { showPageNumber: true, estPages: 2 });
    return doc.buildUint8(false);
  }

  async function exportFullBundleZip(profile, onProgress) {
    if (ExamApp.Store && typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
      ExamApp.Store.syncSpecWithMatrixAndExam(profile, { syncCompFromExam: false });
    }
    const bank = ExamApp.Store.getState().questionBank;
    const orig = ExamApp.Mixer.resolveOriginalExamData(profile, bank);
    const totalOrigQ = orig.mcq.length + orig.tf.length + orig.short.length + orig.essay.length;
    const prevVarsLen = (profile.mixedVariants || []).length;
    const wasStale = Boolean(profile._variantsStale);
    let variants = (typeof ExamApp.Mixer.ensureFreshVariants === 'function')
      ? ExamApp.Mixer.ensureFreshVariants(profile, bank, 'official', { autoGenerateIfEmpty: true })
      : (profile.mixedVariants || []);
    let generatedNew = (prevVarsLen === 0 && variants.length > 0) || wasStale;
    if (variants.length === 0 && totalOrigQ > 0) {
      variants = ExamApp.Mixer.generateVariants(profile, bank);
      generatedNew = true;
    }

    const prefix = safeFilePrefix(profile);
    const bundle = new PureZip();
    const hasPdf = ExamApp.PdfExport && typeof ExamApp.PdfExport.isSupported === 'function' && ExamApp.PdfExport.isSupported();
    const notify = (msg) => { if (typeof onProgress === 'function') onProgress(msg); };
    let docxCount = 0;
    let pdfCount = 0;

    notify('Đang tạo Word & PDF Ma trận...');
    bundle.addBytes(`01_MaTran/${prefix}_PhuLucI_MaTran.docx`, buildMatrixDocxBytes(profile));
    docxCount++;
    if (hasPdf) {
      const mPdf = await ExamApp.PdfExport.buildMatrixPdfBytes(profile);
      if (mPdf) { bundle.addBytes(`01_MaTran/${prefix}_PhuLucI_MaTran.pdf`, mPdf); pdfCount++; }
    }

    notify('Đang tạo Word & PDF Bảng đặc tả...');
    bundle.addBytes(`02_BangDacTa/${prefix}_PhuLucII_BangDacTa.docx`, buildSpecDocxBytes(profile));
    docxCount++;
    if (hasPdf) {
      const sPdf = await ExamApp.PdfExport.buildSpecPdfBytes(profile);
      if (sPdf) { bundle.addBytes(`02_BangDacTa/${prefix}_PhuLucII_BangDacTa.pdf`, sPdf); pdfCount++; }
    }

    notify('Đang tạo Word & PDF Đề gốc...');
    let origPdfMeta = null;
    if (hasPdf) {
      origPdfMeta = {};
      const ePdf = await ExamApp.PdfExport.buildExamPdfBytes(profile, orig, origPdfMeta);
      if (ePdf) { bundle.addBytes(`03_DeGoc/${prefix}_DeGoc_KhongDapAn.pdf`, ePdf); pdfCount++; }
    }
    bundle.addBytes(
      `03_DeGoc/${prefix}_DeGoc_KhongDapAn.docx`,
      await buildExamDocxBytes(profile, orig, origPdfMeta && origPdfMeta.pageCount > 0 ? { actualPages: origPdfMeta.pageCount } : undefined)
    );
    docxCount++;

    notify('Đang tạo Word & PDF Đáp án...');
    const ansList = variants.length > 0 ? variants : [orig];
    bundle.addBytes(`04_DapAn/${prefix}_DapAn_HuongDanCham.docx`, buildAnswerKeyDocxBytes(profile, ansList));
    docxCount++;
    if (hasPdf) {
      const kPdf = await ExamApp.PdfExport.buildAnswerKeyPdfBytes(profile, ansList);
      if (kPdf) { bundle.addBytes(`04_DapAn/${prefix}_DapAn_HuongDanCham.pdf`, kPdf); pdfCount++; }
    }

    for (let vi = 0; vi < variants.length; vi++) {
      const v = variants[vi];
      const cleanCode = sanitizeCodeForFile(v.code);
      notify(`Đang tạo Word & PDF Mã đề ${cleanCode} (${vi + 1}/${variants.length})...`);
      let varPdfMeta = null;
      if (hasPdf) {
        varPdfMeta = {};
        const vPdf = await ExamApp.PdfExport.buildExamPdfBytes(profile, v, varPdfMeta);
        if (vPdf) { bundle.addBytes(`05_DeTron/${prefix}_DeKiemTra_MaDe_${cleanCode}.pdf`, vPdf); pdfCount++; }
      }
      bundle.addBytes(
        `05_DeTron/${prefix}_DeKiemTra_MaDe_${cleanCode}.docx`,
        await buildExamDocxBytes(profile, v, varPdfMeta && varPdfMeta.pageCount > 0 ? { actualPages: varPdfMeta.pageCount } : undefined)
      );
      docxCount++;
    }

    notify('Đang tạo Word & PDF Biên bản phản biện...');
    bundle.addBytes(`06_BienBanPhanBien/${prefix}_BienBanPhanBien.docx`, buildReviewMinutesDocxBytes(profile));
    docxCount++;
    if (hasPdf) {
      const rPdf = await ExamApp.PdfExport.buildReviewMinutesPdfBytes(profile);
      if (rPdf) { bundle.addBytes(`06_BienBanPhanBien/${prefix}_BienBanPhanBien.pdf`, rPdf); pdfCount++; }
    }

    notify('Đang đóng gói Excel đáp án...');
    const excels = (ExamApp.XlsxExport && ExamApp.XlsxExport.buildAllAnswerExcels)
      ? ExamApp.XlsxExport.buildAllAnswerExcels(profile, 'official')
      : [];
    excels.forEach(item => {
      bundle.addBytes(`07_DapAn_Excel/${item.filename}`, item.uint8);
    });

    // Đóng gói thêm trọn bộ Đề DỰ PHÒNG (Word + PDF + Đáp án + Đề trộn + Excel) nếu hồ sơ đã sinh Đề dự phòng
    const backupOrig = ExamApp.Mixer.resolveOriginalExamData(profile, bank, 'backup');
    const totalBackupQ = backupOrig.mcq.length + backupOrig.tf.length + backupOrig.short.length + backupOrig.essay.length;
    let backupExcelCount = 0;
    let backupVariantCount = 0;
    if (totalBackupQ > 0) {
      const prevBakLen = ExamApp.Mixer.getVariantsArr(profile, 'backup').length;
      const bakWasStale = Boolean(profile._backupVariantsStale);
      let backupVars = (typeof ExamApp.Mixer.ensureFreshVariants === 'function')
        ? ExamApp.Mixer.ensureFreshVariants(profile, bank, 'backup', { autoGenerateIfEmpty: true })
        : ExamApp.Mixer.getVariantsArr(profile, 'backup');
      if (prevBakLen === 0 || bakWasStale) generatedNew = true;
      backupVariantCount = backupVars.length;

      notify('Đang tạo Word & PDF Đề gốc Dự phòng...');
      let bakOrigMeta = null;
      if (hasPdf) {
        bakOrigMeta = {};
        const bp = await ExamApp.PdfExport.buildExamPdfBytes(profile, backupOrig, bakOrigMeta);
        if (bp) { bundle.addBytes(`03b_DeGoc_DuPhong/${prefix}_DeGoc_DuPhong_KhongDapAn.pdf`, bp); pdfCount++; }
      }
      bundle.addBytes(
        `03b_DeGoc_DuPhong/${prefix}_DeGoc_DuPhong_KhongDapAn.docx`,
        await buildExamDocxBytes(profile, backupOrig, Object.assign({ examSet: 'backup' }, bakOrigMeta && bakOrigMeta.pageCount > 0 ? { actualPages: bakOrigMeta.pageCount } : {}))
      );
      docxCount++;

      notify('Đang tạo Word & PDF Đáp án Dự phòng...');
      const bakAnsList = backupVars.length > 0 ? backupVars : [backupOrig];
      bundle.addBytes(`04b_DapAn_DuPhong/${prefix}_DapAn_DuPhong_HuongDanCham.docx`, buildAnswerKeyDocxBytes(profile, bakAnsList));
      docxCount++;
      if (hasPdf) {
        const bkp = await ExamApp.PdfExport.buildAnswerKeyPdfBytes(profile, bakAnsList);
        if (bkp) { bundle.addBytes(`04b_DapAn_DuPhong/${prefix}_DapAn_DuPhong_HuongDanCham.pdf`, bkp); pdfCount++; }
      }

      for (let bi = 0; bi < backupVars.length; bi++) {
        const bv = Object.assign({ examSet: 'backup' }, backupVars[bi]);
        const cleanCode = sanitizeCodeForFile(bv.code);
        notify(`Đang tạo Word & PDF Đề Dự phòng Mã ${cleanCode} (${bi + 1}/${backupVars.length})...`);
        let bVarMeta = null;
        if (hasPdf) {
          bVarMeta = {};
          const bvp = await ExamApp.PdfExport.buildExamPdfBytes(profile, bv, bVarMeta);
          if (bvp) { bundle.addBytes(`05b_DeTron_DuPhong/${prefix}_DeDuPhong_MaDe_${cleanCode}.pdf`, bvp); pdfCount++; }
        }
        bundle.addBytes(
          `05b_DeTron_DuPhong/${prefix}_DeDuPhong_MaDe_${cleanCode}.docx`,
          await buildExamDocxBytes(profile, bv, Object.assign({ examSet: 'backup' }, bVarMeta && bVarMeta.pageCount > 0 ? { actualPages: bVarMeta.pageCount } : {}))
        );
        docxCount++;
      }

      const bakExcels = (ExamApp.XlsxExport && ExamApp.XlsxExport.buildAllAnswerExcels)
        ? ExamApp.XlsxExport.buildAllAnswerExcels(profile, 'backup')
        : [];
      bakExcels.forEach(item => {
        bundle.addBytes(`07b_DapAn_Excel_DuPhong/${item.filename}`, item.uint8);
      });
      backupExcelCount = bakExcels.length;
    }

    const zipName = `${prefix}_HoSoTronBo_Word_PDF.zip`;
    downloadBlob(bundle.buildBlob('application/zip'), zipName);
    return {
      zipName,
      docxCount,
      pdfCount,
      variantCount: variants.length + backupVariantCount,
      excelCount: excels.length + backupExcelCount,
      generatedNew
    };
  }

  async function exportAllInOneDocx(profile) {
    if (ExamApp.Store && typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
      ExamApp.Store.syncSpecWithMatrixAndExam(profile, { syncCompFromExam: false });
    }
    const bank = ExamApp.Store.getState().questionBank;
    const orig = ExamApp.Mixer.resolveOriginalExamData(profile, bank);
    const freshVars = (typeof ExamApp.Mixer.ensureFreshVariants === 'function')
      ? ExamApp.Mixer.ensureFreshVariants(profile, bank, 'official', { autoGenerateIfEmpty: false })
      : (profile.mixedVariants || []);
    const variants = (freshVars && freshVars.length > 0) ? freshVars : [orig];
    const doc = new DocxBuilder();
    appendMatrixToBuilder(doc, profile);
    doc.sectionBreak(true); // Kết thúc Section Ngang 1 -> sang Ngang 2
    appendSpecToBuilder(doc, profile);
    doc.sectionBreak(true); // Kết thúc Section Ngang 2 -> sang Dọc
    await appendExamToBuilder(doc, profile, orig);
    doc.p('', { before: 120 });
    doc.sectionBreak(false);
    appendAnswerKeyToBuilder(doc, profile, variants);
    downloadBlob(doc.buildBlob(false), `${safeFilePrefix(profile)}_HoSoTronBo_CV7991.docx`);
  }

  // Xuất bảng đáp án tổng hợp tất cả mã đề ra CSV (UTF-8 BOM cho Excel)
  function exportAnswerMatrixCsv(profile) {
    const bank = ExamApp.Store.getState().questionBank;
    const variants = (typeof ExamApp.Mixer.ensureFreshVariants === 'function')
      ? ExamApp.Mixer.ensureFreshVariants(profile, bank, 'official', { autoGenerateIfEmpty: false })
      : (profile.mixedVariants || []);
    const list = variants.length > 0 ? variants : [ExamApp.Mixer.resolveOriginalExamData(profile, bank)];
    const lines = [];
    lines.push(['Mã đề', 'Phần', 'Câu', 'Đáp án đúng'].join(','));
    list.forEach(v => {
      const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
        ? ExamApp.Presets.getActivePartRomans(v)
        : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
      v.mcq.forEach((q, i) => lines.push([v.code, `Phần ${partRom.mcq || 'I'} (NLC)`, `Câu ${i + 1}`, q.answer || ''].join(',')));
      v.tf.forEach((q, i) => {
        const ans = (q.tfItems || []).map((it, ii) => `${String.fromCharCode(97 + ii)})${it.correct ? 'Đ' : 'S'}`).join(' ');
        lines.push([v.code, `Phần ${partRom.tf || 'II'} (Đ/S)`, `Câu ${i + 1}`, `"${ans}"`].join(','));
      });
      v.short.forEach((q, i) => lines.push([v.code, `Phần ${partRom.short || 'III'} (TLN)`, `Câu ${i + 1}`, `"${latexToWordText(q.answer || '')}"`].join(',')));
    });
    const csv = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, `${safeFilePrefix(profile)}_BangDapAnTongHop.csv`);
  }

  function getBankImportTemplateData(subject, grade) {
    const subjCode = subject || 'math';
    const isIt = subjCode === 'it';
    const subjLabel = ExamApp.Presets.getSubjectUpperName(subjCode);
    const subjSlug = (ExamApp.Presets && typeof ExamApp.Presets.getSubjectSlug === 'function')
      ? ExamApp.Presets.getSubjectSlug(subjCode)
      : (isIt ? 'TinHoc' : 'Toan');
    const gr = Number(grade || 10);

    const rules = [
      'Mỗi câu hỏi bắt đầu bằng "Câu 1.", "Câu 2.", ... Có thể gắn nhãn mức độ [NB], [TH], [VD] ngay sau số câu.',
      'Phần I (Nhiều lựa chọn): Ghi 4 phương án A. B. C. D.; đánh dấu đáp án đúng bằng dấu * trước chữ cái (VD: *B.), gạch chân/tô đỏ chữ cái, hoặc ghi dòng "Đáp án: C".',
      'Phần II (Đúng – Sai): Gồm 4 ý a), b), c), d) gắn [Đ] hoặc [S] ở đầu mỗi ý (VD: a) [Đ] ...), hoặc ghi dòng "Đáp án: Đ - S - Đ - S".',
      'Phần III (Trả lời ngắn): Ghi dòng "Đáp số: ..." ở cuối câu (hỗ trợ số, phân số, công thức hoặc từ khóa ngắn).',
      'Phần IV (Tự luận): Ghi đề bài và dòng "Lời giải: ..." / "Hướng dẫn chấm: ..." (nếu có). Hỗ trợ công thức chuẩn Word Equation / MathType, mã nguồn và hình vẽ đính kèm.'
    ];

    const buildSubjectSections = (code) => {
      if (code === 'it') {
        return [
          {
            header: 'PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN',
            questions: [
              { num: 1, levelTag: '[NB]', type: 'mcq', content: 'Thiết bị nào có chức năng định tuyến gói tin giữa các mạng khác nhau trên Internet?', options: ['A. Hub', '*B. Router', 'C. Switch', 'D. Repeater'], answer: 'B', answerLine: '', solution: 'Router thực hiện định tuyến gói tin giữa các mạng khác nhau.' },
              { num: 2, levelTag: '[TH]', type: 'mcq', content: 'Trong HTML, phần tử nào được dùng để tạo siêu liên kết dẫn tới trang web khác?', options: ['A. <div>', 'B. <p>', 'C. <a>', 'D. <img>'], answer: 'C', answerLine: 'Đáp án: C', solution: 'Thẻ <a> kết hợp thuộc tính href dùng để tạo liên kết siêu văn bản.' }
            ]
          },
          {
            header: 'PHẦN II. TRẮC NGHIỆM ĐÚNG – SAI',
            questions: [
              { num: 3, levelTag: '[TH]', type: 'tf', content: 'Cho đoạn mã HTML tạo liên kết trang chủ trường: <a href="https://truong.edu.vn">Trang chủ</a>', tfLines: [{ prefix: 'a) [Đ] ', text: 'Thẻ <a> dùng để tạo siêu liên kết trong HTML.', correct: true }, { prefix: 'b) [Đ] ', text: 'Thuộc tính href chỉ định địa chỉ URL đích khi người dùng nhấp chuột.', correct: true }, { prefix: 'c) [S] ', text: 'Thẻ <a> là thẻ rỗng không cần thẻ đóng </a>.', correct: false }, { prefix: 'd) [S] ', text: 'Thuộc tính src thay thế hoàn toàn thuộc tính href trong thẻ <a>.', correct: false }], solution: 'Thẻ <a> có cặp thẻ mở/đóng và dùng thuộc tính href để khai báo đường dẫn liên kết.' }
            ]
          },
          { header: 'PHẦN III. TRẢ LỜI NGẮN', questions: [{ num: 4, levelTag: '[TH]', type: 'short', content: 'Trong bảng mã ASCII chuẩn, mỗi kí tự được mã hóa bằng bao nhiêu bit?', answerLine: 'Đáp số: 7', solution: 'Bảng mã ASCII chuẩn sử dụng 7 bit để biểu diễn 128 kí tự khác nhau.' }] },
          { header: 'PHẦN IV. TỰ LUẬN', questions: [{ num: 5, levelTag: '[VD]', type: 'essay', content: 'Hãy trình bày 02 nguyên tắc đảm bảo an toàn khi chia sẻ thư mục dùng chung trong mạng LAN phòng máy thực hành.', solution: 'Phân quyền truy cập (Read/Change) đúng đối tượng được phép và đặt mật khẩu bảo vệ tài khoản mạng cục bộ.' }] }
        ];
      }
      if (code === 'lit') {
        return [
          {
            header: 'PHẦN I. ĐỌC HIỂU (TỰ LUẬN)',
            questions: [
              { num: 1, levelTag: '[NB]', type: 'essay', content: 'Đọc đoạn thơ: "Quê hương là chùm khế ngọt / Cho con trèo hái mỗi ngày..." (Đỗ Trung Quân). Xác định biện pháp tu từ nổi bật trong hai dòng thơ trên.', solution: 'Biện pháp tu từ so sánh ("Quê hương là chùm khế ngọt") làm nổi bật tình yêu quê hương ngọt ngào, bình dị.' },
              { num: 2, levelTag: '[TH]', type: 'essay', content: 'Phân tích tác dụng của hình ảnh "chùm khế ngọt" trong việc thể hiện cảm xúc của chủ thể trữ tình.', solution: 'Hình ảnh giản dị, gắn với kí ức tuổi thơ giúp cụ thể hóa tình yêu quê hương tha thiết, gần gũi.' }
            ]
          },
          {
            header: 'PHẦN II. VIẾT (TỰ LUẬN)',
            questions: [
              { num: 3, levelTag: '[VD]', type: 'essay', content: 'Viết đoạn văn nghị luận (khoảng 200 chữ) trình bày suy nghĩ của em về ý nghĩa của tinh thần tự học đối với học sinh hiện nay.', solution: 'Đảm bảo cấu trúc đoạn văn nghị luận, giải thích đúng vấn đề, phân tích vai trò tự học, nêu dẫn chứng và bài học hành động.' }
            ]
          }
        ];
      }
      if (code === 'eng') {
        return [
          {
            header: 'PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN',
            questions: [
              { num: 1, levelTag: '[NB]', type: 'mcq', content: 'My sister enjoys _______ books about Vietnamese culture in her free time.', options: ['*A. reading', 'B. to read', 'C. read', 'D. reads'], answer: 'A', answerLine: '', solution: 'Sau động từ "enjoy" dùng V-ing → reading. Answer: A.' },
              { num: 2, levelTag: '[TH]', type: 'mcq', content: 'She _______ in this boarding school since 2024.', options: ['A. studies', 'B. studied', 'C. has studied', 'D. will study'], answer: 'C', answerLine: 'Đáp án: C', solution: 'Có "since + mốc thời gian" dùng thì hiện tại hoàn thành → has studied. Answer: C.' }
            ]
          },
          { header: 'PHẦN II. TRẢ LỜI NGẮN (WORD FORM)', questions: [{ num: 3, levelTag: '[TH]', type: 'short', content: 'Regular exercise helps students stay _______ (ENERGY) all day.', answerLine: 'Đáp số: energetic', solution: 'Sau động từ nối "stay" cần tính từ → energetic.' }] },
          { header: 'PHẦN III. TỰ LUẬN (WRITING)', questions: [{ num: 4, levelTag: '[VD]', type: 'essay', content: 'Write a short paragraph (100–120 words) about ways to keep your school green and clean.', solution: 'Present 2–3 practical actions such as reducing plastic, sorting waste, and planting trees.' }] }
        ];
      }
      if (['phy', 'chem', 'bio', 'khtn'].includes(code)) {
        return [
          {
            header: 'PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN',
            questions: [
              { num: 1, levelTag: '[NB]', type: 'mcq', content: 'Ở điều kiện chuẩn, dung dịch có giá trị $\\text{pH} < 7$ làm giấy quỳ tím chuyển sang màu nào?', options: ['*A. Màu đỏ', 'B. Màu xanh', 'C. Không đổi màu', 'D. Màu vàng'], answer: 'A', answerLine: '', solution: 'Dung dịch có $\\text{pH} < 7$ là môi trường acid, làm quỳ tím hóa đỏ. Chọn A.' },
              { num: 2, levelTag: '[TH]', type: 'mcq', content: 'Bào quan nào sau đây thực hiện hô hấp tế bào tạo phần lớn năng lượng ATP ở tế bào nhân thực?', options: ['A. Ribosome', 'B. Ti thể', 'C. Không bào', 'D. Lục lạp'], answer: 'B', answerLine: 'Đáp án: B', solution: 'Ti thể là "nhà máy năng lượng" thực hiện hô hấp tế bào tạo ATP. Chọn B.' }
            ]
          },
          {
            header: 'PHẦN II. TRẮC NGHIỆM ĐÚNG – SAI',
            questions: [
              { num: 3, levelTag: '[TH]', type: 'tf', content: 'Xét một vật chuyển động thẳng đều với tốc độ $v = 10\\text{ m/s}$. Các nhận định sau đúng hay sai?', tfLines: [{ prefix: 'a) [Đ] ', text: 'Quãng đường vật đi được trong $5\\text{ s}$ là $50\\text{ m}$.', correct: true }, { prefix: 'b) [Đ] ', text: 'Gia tốc của vật trong suốt quá trình chuyển động bằng $0$.', correct: true }, { prefix: 'c) [S] ', text: 'Tốc độ của vật tăng dần theo thời gian.', correct: false }, { prefix: 'd) [S] ', text: 'Đồ thị quãng đường – thời gian là một đường cong parabol.', correct: false }], solution: 'Chuyển động thẳng đều có $v$ không đổi, $a = 0$, $s = v\\cdot t$ là đường thẳng.' }
            ]
          },
          { header: 'PHẦN III. TRẢ LỜI NGẮN', questions: [{ num: 4, levelTag: '[TH]', type: 'short', content: 'Tính khối lượng mol phân tử của nước ($\\text{H}_2\\text{O}$) theo đơn vị g/mol (biết $H=1, O=16$).', answerLine: 'Đáp số: 18', solution: '$M_{\\text{H}_2\\text{O}} = 2\\cdot 1 + 16 = 18$ g/mol.' }] },
          { header: 'PHẦN IV. TỰ LUẬN', questions: [{ num: 5, levelTag: '[VD]', type: 'essay', content: 'Giải thích vì sao cần trồng nhiều cây xanh xung quanh khu nội trú để cải thiện chất lượng không khí.', solution: 'Cây xanh quang hợp hấp thụ $\\text{CO}_2$, giải phóng $\\text{O}_2$, lọc bụi mịn và điều hòa vi khí hậu.' }] }
        ];
      }
      if (['hist', 'geo', 'lsdl', 'gdcd', 'ktpl', 'tech'].includes(code)) {
        return [
          {
            header: 'PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN',
            questions: [
              { num: 1, levelTag: '[NB]', type: 'mcq', content: 'Chiến thắng lịch sử nào ngày 07/5/1954 đã kết thúc thắng lợi cuộc kháng chiến chống thực dân Pháp của nhân dân Việt Nam?', options: ['*A. Chiến thắng Điện Biên Phủ', 'B. Chiến thắng Bạch Đằng', 'C. Chiến thắng Chi Lăng', 'D. Chiến thắng Ngọc Hồi – Đống Đa'], answer: 'A', answerLine: '', solution: 'Ngày 07/5/1954, quân dân ta làm nên chiến thắng Điện Biên Phủ lừng lẫy năm châu. Chọn A.' },
              { num: 2, levelTag: '[TH]', type: 'mcq', content: 'Tính chất chung nổi bật nhất của khí hậu nước ta là', options: ['A. Ôn đới lục địa', 'B. Nhiệt đới ẩm gió mùa', 'C. Hàn đới quanh năm', 'D. Hoang mạc khô hạn'], answer: 'B', answerLine: 'Đáp án: B', solution: 'Việt Nam nằm trong vùng nội chí tuyến gió mùa nên có khí hậu nhiệt đới ẩm gió mùa. Chọn B.' }
            ]
          },
          {
            header: 'PHẦN II. TRẮC NGHIỆM ĐÚNG – SAI',
            questions: [
              { num: 3, levelTag: '[TH]', type: 'tf', content: 'Xét quyền và nghĩa vụ của công dân trước pháp luật nước CHXHCN Việt Nam:', tfLines: [{ prefix: 'a) [Đ] ', text: 'Mọi công dân đều bình đẳng trước pháp luật.', correct: true }, { prefix: 'b) [Đ] ', text: 'Công dân có quyền học tập và nghĩa vụ bảo vệ Tổ quốc.', correct: true }, { prefix: 'c) [S] ', text: 'Chỉ người trưởng thành mới cần tôn trọng nội quy và pháp luật.', correct: false }, { prefix: 'd) [S] ', text: 'Công dân không cần đóng góp bảo vệ môi trường sống chung.', correct: false }], solution: 'Mọi công dân đều bình đẳng về quyền và nghĩa vụ theo Hiến pháp và pháp luật.' }
            ]
          },
          { header: 'PHẦN III. TỰ LUẬN', questions: [{ num: 4, levelTag: '[VD]', type: 'essay', content: 'Trình bày 02 việc làm thiết thực của học sinh trường PTDTNT góp phần giữ gìn bản sắc văn hóa dân tộc và bảo vệ môi trường địa phương.', solution: 'Tôn trọng, giới thiệu nét đẹp văn hóa các dân tộc anh em; tích cực trồng cây, phân loại rác và tiết kiệm điện nước.' }] }
        ];
      }
      return [
        {
          header: 'PHẦN I. TRẮC NGHIỆM NHIỀU LỰA CHỌN',
          questions: [
            { num: 1, levelTag: '[NB]', type: 'mcq', content: 'Cho hai tập hợp $A = \\{1; 2; 3\\}$ và $B = \\{2; 3; 4\\}$. Tập hợp $A \\cap B$ là', options: ['A. $\\{1; 2; 3; 4\\}$', '*B. $\\{2; 3\\}$', 'C. $\\{1\\}$', 'D. $\\{4\\}$'], answer: 'B', answerLine: '', solution: 'Giao của hai tập hợp $A$ và $B$ gồm các phần tử chung là $2$ và $3$. Chọn B.' },
            { num: 2, levelTag: '[TH]', type: 'mcq', content: 'Tiệm cận ngang của đồ thị hàm số $y = \\frac{2x - 1}{x + 1}$ là đường thẳng có phương trình', options: ['A. $x = -1$', 'B. $y = -1$', 'C. $y = 2$', 'D. $x = 2$'], answer: 'C', answerLine: 'Đáp án: C', solution: 'Ta có $\\lim_{x \\to \\pm\\infty} \\frac{2x - 1}{x + 1} = 2$ nên tiệm cận ngang là $y = 2$. Chọn C.' }
          ]
        },
        {
          header: 'PHẦN II. TRẮC NGHIỆM ĐÚNG – SAI',
          questions: [
            { num: 3, levelTag: '[TH]', type: 'tf', content: 'Cho bất phương trình bậc nhất hai ẩn $x + 2y \\le 4$. Xét tính đúng, sai của các khẳng định sau:', tfLines: [{ prefix: 'a) [Đ] ', text: 'Cặp số $(0; 0)$ là một nghiệm của bất phương trình.', correct: true }, { prefix: 'b) [Đ] ', text: 'Cặp số $(2; 1)$ thuộc miền nghiệm của bất phương trình.', correct: true }, { prefix: 'c) [S] ', text: 'Bất phương trình trên có bậc bằng $2$.', correct: false }, { prefix: 'd) [S] ', text: 'Cặp số $(3; 1)$ là một nghiệm của bất phương trình.', correct: false }], solution: 'Thay $(0; 0)$ được $0 \\le 4$ (Đúng); $(2; 1)$ được $4 \\le 4$ (Đúng); bậc là $1$ (Sai); $(3; 1)$ được $5 > 4$ (Sai).' }
          ]
        },
        { header: 'PHẦN III. TRẢ LỜI NGẮN', questions: [{ num: 4, levelTag: '[TH]', type: 'short', content: 'Cho tam giác $ABC$ vuông tại $A$ có $AB = 3$, $AC = 4$. Tính độ dài cạnh huyền $BC$.', answerLine: 'Đáp số: 5', solution: 'Áp dụng định lí Pythagore: $BC = \\sqrt{AB^2 + AC^2} = \\sqrt{3^2 + 4^2} = 5$.' }] },
        { header: 'PHẦN IV. TỰ LUẬN', questions: [{ num: 5, levelTag: '[VD]', type: 'essay', content: 'Cho tam giác $ABC$ có $M$ là trung điểm cạnh $BC$. Chứng minh rằng $\\overrightarrow{AB} + \\overrightarrow{AC} = 2\\overrightarrow{AM}$.', solution: 'Lấy điểm $D$ đối xứng với $A$ qua $M$. Khi đó $ABDC$ là hình bình hành nên $\\overrightarrow{AB} + \\overrightarrow{AC} = \\overrightarrow{AD} = 2\\overrightarrow{AM}$ (đpcm).' }] }
      ];
    };
    const sections = buildSubjectSections(subjCode);

    const plainChunks = [];
    sections.forEach(sec => {
      plainChunks.push(sec.header);
      sec.questions.forEach(q => {
        plainChunks.push(`Câu ${q.num}. ${q.levelTag} ${q.content}`);
        if (q.type === 'mcq') {
          q.options.forEach(opt => plainChunks.push(opt));
          if (q.answerLine) plainChunks.push(q.answerLine);
        } else if (q.type === 'tf') {
          q.tfLines.forEach(it => plainChunks.push(`${it.prefix}${it.text}`));
        } else if (q.type === 'short' && q.answerLine) {
          plainChunks.push(q.answerLine);
        }
        if (q.solution) plainChunks.push(`Lời giải: ${q.solution}`);
        plainChunks.push('');
      });
    });

    return {
      subject,
      grade: gr,
      subjLabel,
      subjSlug,
      title: `MẪU NHẬP NGÂN HÀNG CÂU HỎI – MÔN ${subjLabel} LỚP ${gr}`,
      rules,
      sections,
      plainText: plainChunks.join('\n').trim()
    };
  }

  function buildBankTemplateDocxBytes(subject, grade) {
    const tpl = getBankImportTemplateData(subject, grade);
    const doc = new DocxBuilder({ formulaMode: 'omml' });
    doc.hasDynamicFields = true;
    doc.setFooter('Mã đề 001', { showPageNumber: true, estPages: 1 });

    // Khung tiêu đề chuẩn 2 cột giống mẫu đề giáo viên
    doc.table([5200, 4400], [[
      {
        align: 'center',
        lines: [
          { text: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH', bold: false, sizePt: 11, align: 'center' },
          { text: 'TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH', bold: true, sizePt: 10.5, align: 'center' }
        ]
      },
      {
        align: 'center',
        lines: [
          { text: 'MẪU NHẬP NGÂN HÀNG CÂU HỎI', bold: true, sizePt: 11.5, align: 'center' },
          { text: `Môn học: ${tpl.subjLabel} ${tpl.grade}`, bold: true, sizePt: 11, align: 'center' },
          { text: 'Mã đề: 001', bold: true, sizePt: 10.5, align: 'center' }
        ]
      }
    ]], { noBorder: true });

    doc.p('Họ tên HS: ....................................................................................  Số báo danh: ..............................', { sizePt: 11, before: 40, after: 40 });
    doc.p('Hướng dẫn quy ước chuẩn khi soạn tệp Word (.docx) hoặc PDF (.pdf) để hệ thống tự động nhận dạng chính xác:', { italic: true, sizePt: 10.5, after: 20 });
    tpl.rules.forEach((rule, idx) => {
      doc.p(`${idx + 1}. ${rule}`, { sizePt: 10.5, before: 15, after: idx === tpl.rules.length - 1 ? 60 : 15 });
    });

    const letters = ['A', 'B', 'C', 'D'];
    const partNames = [
      'PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.',
      'PHẦN II. Câu trắc nghiệm đúng sai.',
      'PHẦN III. Câu trắc nghiệm trả lời ngắn.',
      'PHẦN IV. Tự luận.'
    ];

    tpl.sections.forEach((sec, sIdx) => {
      doc.p(partNames[sIdx] || sec.header, { bold: true, color: '0000FF', sizePt: 12, before: 80, after: 30 });
      sec.questions.forEach(q => {
        doc.richContent(q.content, `Câu ${q.num}. ${q.levelTag} `, null, { prefixColor: '7030A0', before: 50, after: 30 });
        if (q.type === 'mcq') {
          const correctLetter = String(q.answer || 'A').toUpperCase();
          const optCells = [0, 1, 2, 3].map(oi => {
            const rawOpt = String(q.options[oi] || '').replace(/^\*?[A-D]\.\s*/, '').trim();
            const isAns = letters[oi] === correctLetter;
            return {
              prefixBold: `${letters[oi]}. `,
              prefixColor: isAns ? 'FF0000' : '0000FF',
              prefixUnderline: isAns,
              text: rawOpt,
              sizePt: 12
            };
          });
          doc.table([4800, 4800], [
            [optCells[0], optCells[1]],
            [optCells[2], optCells[3]]
          ], { noBorder: true, sizePt: 12 });

          if (q.solution || correctLetter) {
            doc.p('Lời giải:', { bold: true, align: 'center', sizePt: 12, before: 20, after: 15 });
            doc.p(`Chọn ${correctLetter}`, { sizePt: 12, before: 10, after: 15 });
            if (q.solution) doc.richContent(q.solution, '', null, { before: 10, after: 30 });
          }
        } else if (q.type === 'tf') {
          q.tfLines.forEach(it => {
            doc.richContent(it.text, it.prefix, null, {
              prefixColor: it.correct ? 'FF0000' : '0000FF',
              prefixUnderline: Boolean(it.correct),
              before: 20,
              after: 20
            });
          });
          if (q.solution) {
            doc.p('Lời giải:', { bold: true, align: 'center', sizePt: 12, before: 20, after: 15 });
            doc.richContent(q.solution, '', null, { before: 10, after: 30 });
          }
        } else if (q.type === 'short') {
          if (q.answerLine) doc.p(q.answerLine, { bold: true, color: 'FF0000', sizePt: 12, before: 20, after: 20 });
          if (q.solution) {
            doc.p('Lời giải:', { bold: true, align: 'center', sizePt: 12, before: 20, after: 15 });
            doc.richContent(q.solution, '', null, { before: 10, after: 30 });
          }
        } else if (q.solution) {
          doc.p('Lời giải:', { bold: true, align: 'center', sizePt: 12, before: 20, after: 15 });
          doc.richContent(q.solution, '', null, { before: 10, after: 30 });
        }
      });
    });

    doc.p('------HẾT------', { bold: true, align: 'center', sizePt: 12, before: 90, after: 20 });

    const filename = `Mau_Nhap_NganHangCauHoi_${tpl.subjSlug}_Lop${tpl.grade}.docx`;
    return { filename, blob: doc.buildBlob(false), tpl };
  }

  function exportBankTemplateDocx(subject, grade) {
    const res = buildBankTemplateDocxBytes(subject, grade);
    downloadBlob(res.blob, res.filename);
    return res.filename;
  }

  async function buildStudyGuideDocxBlob(profile, studyData, opts) {
    const o = opts || {};
    const m = (profile && profile.meta) || {};
    const doc = new DocxBuilder();
    const subjUpper = ExamApp.Presets.getSubjectUpperName(m.subject);
    const data = studyData || { mcq: [], tf: [], short: [], essay: [] };
    const { imgMap, inlineBbtMap } = await rasterizeQuestionImages(data);
    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(data)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    const totalQ = (data.mcq || []).length + (data.tf || []).length + (data.short || []).length + (data.essay || []).length;
    const guideTitle = (o.customTitle || `ĐỀ CƯƠNG ÔN TẬP ${String(m.examType || 'KIỂM TRA').toUpperCase()}`).toUpperCase();
    const withKey = Boolean(o.withKey);
    const includeSummary = o.includeSummary !== false;

    // Header hành chính chuẩn Thông tư 30 (cơ quan cấp trên KHÔNG in đậm, trường in đậm)
    doc.table([4700, 4900], [
      [
        {
          align: 'center',
          lines: [
            { text: m.department || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH', bold: false, sizePt: 11 },
            { text: m.school || 'TRƯỜNG PTDTNT TỈNH TÂY NINH', bold: true, sizePt: 11 },
            { text: withKey ? '(BẢN KÈM ĐÁP ÁN & LỜI GIẢI)' : '(TÀI LIỆU ÔN TẬP CHO HỌC SINH)', italic: true, sizePt: 10.5 }
          ]
        },
        {
          align: 'center',
          lines: [
            { text: guideTitle, bold: true, sizePt: 11 },
            { text: `NĂM HỌC ${m.schoolYear || '2025 – 2026'}`, bold: true, sizePt: 11 },
            { text: `Môn: ${subjUpper} – Lớp ${m.grade || 12}`, bold: true, sizePt: 11 },
            { text: `Cấu trúc: ${totalQ} câu (tương tự đề kiểm tra ${m.duration || 45} phút)`, italic: true, sizePt: 10.5 }
          ]
        }
      ]
    ], { noBorder: true, sizePt: 11 });

    doc.p('Họ và tên học sinh: .................................................................   Lớp: .........................', { sizePt: 11, before: 60, after: 60 });

    // PHẦN A. TÓM TẮT TRỌNG TÂM ÔN TẬP (YCCĐ từ Ma trận – Đặc tả)
    const topics = (includeSummary && ExamApp.PracticeExport && typeof ExamApp.PracticeExport.buildStudyGuideTopics === 'function')
      ? ExamApp.PracticeExport.buildStudyGuideTopics(profile)
      : [];
    if (topics.length > 0) {
      doc.p('PHẦN A. TRỌNG TÂM KIẾN THỨC & YÊU CẦU CẦN ĐẠT ÔN TẬP', { bold: true, sizePt: 12, before: 80, after: 40 });
      topics.forEach((ch, cIdx) => {
        doc.p(`${cIdx + 1}. ${ch.chapterName}`, { bold: true, sizePt: 11.5, before: 50, after: 20 });
        (ch.units || []).forEach(u => {
          doc.p(`• ${u.unitName}`, { bold: true, sizePt: 11, before: 30, after: 15, indentLeft: 180 });
          if (u.biet) doc.richContent(u.biet, '  - Nhận biết: ', inlineBbtMap);
          if (u.hieu) doc.richContent(u.hieu, '  - Thông hiểu: ', inlineBbtMap);
          if (u.vd) doc.richContent(u.vd, '  - Vận dụng: ', inlineBbtMap);
        });
      });
    }

    // PHẦN B. HỆ THỐNG CÂU HỎI ÔN TẬP
    doc.p(topics.length > 0 ? 'PHẦN B. HỆ THỐNG CÂU HỎI ÔN TẬP (SỐ LƯỢNG TƯƠNG TỰ ĐỀ KIỂM TRA)' : 'HỆ THỐNG CÂU HỎI ÔN TẬP', { bold: true, sizePt: 12, before: 100, after: 40 });

    const emitVisual = (q) => {
      const info = imgMap.get(q.id);
      if (!info) return;
      if (typeof info === 'string') doc.addImagePng(info, 300, 225);
      else doc.addImagePng(info.dataUrl, info.maxW, info.maxH);
    };

    if ((data.mcq || []).length > 0) {
      doc.p(`PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${data.mcq.length} câu). Mỗi câu hỏi học sinh chỉ chọn một phương án.`, { bold: true, sizePt: 12, before: 70, after: 35 });
      data.mcq.forEach((q, idx) => {
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitVisual(q);
        const opts = (q.options || ['', '', '', '']).map(o => stripOptionPrefix(o));
        const letters = ['A', 'B', 'C', 'D'];
        if (opts.some(o => String(o).includes('```'))) {
          opts.forEach((opt, oi) => doc.richContent(opt, `${letters[oi]}. `, inlineBbtMap));
        } else {
          doc.table([4800, 4800], [
            [{ prefixBold: 'A. ', text: opts[0] || '', sizePt: 12 }, { prefixBold: 'B. ', text: opts[1] || '', sizePt: 12 }],
            [{ prefixBold: 'C. ', text: opts[2] || '', sizePt: 12 }, { prefixBold: 'D. ', text: opts[3] || '', sizePt: 12 }]
          ], { noBorder: true, sizePt: 12 });
        }
      });
    }

    if ((data.tf || []).length > 0) {
      doc.p(`PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${data.tf.length} câu). Trong mỗi ý a), b), c), d) ở mỗi câu, học sinh chọn đúng hoặc sai.`, { bold: true, sizePt: 12, before: 90, after: 35 });
      data.tf.forEach((q, idx) => {
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitVisual(q);
        (q.tfItems || []).forEach((it, si) => {
          doc.richContent(stripTfPrefix(it.text || ''), `${String.fromCharCode(97 + si)}) `, inlineBbtMap);
        });
      });
    }

    if ((data.short || []).length > 0) {
      doc.p(`PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${data.short.length} câu).`, { bold: true, sizePt: 12, before: 90, after: 35 });
      data.short.forEach((q, idx) => {
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitVisual(q);
      });
    }

    if ((data.essay || []).length > 0) {
      doc.p(`PHẦN ${partRom.essay || 'IV'}. Tự luận (${data.essay.length} câu).`, { bold: true, sizePt: 12, before: 90, after: 35 });
      data.essay.forEach((q, idx) => {
        doc.richContent(q.content, `Câu ${idx + 1}. `, inlineBbtMap);
        emitVisual(q);
      });
    }

    // PHẦN C. ĐÁP ÁN & HƯỚNG DẪN GIẢI CHI TIẾT (khi chọn bản có đáp án)
    if (withKey) {
      doc.p(topics.length > 0 ? 'PHẦN C. ĐÁP ÁN & HƯỚNG DẪN GIẢI CHI TIẾT' : 'ĐÁP ÁN & HƯỚNG DẪN GIẢI CHI TIẾT', { bold: true, sizePt: 12, before: 140, after: 50, pageBreakBefore: true });

      if ((data.mcq || []).length > 0) {
        doc.p(`1. Bảng đáp án Phần ${partRom.mcq || 'I'} (Trắc nghiệm nhiều lựa chọn):`, { bold: true, sizePt: 11.5, before: 50, after: 30 });
        const perRow = 10;
        for (let s = 0; s < data.mcq.length; s += perRow) {
          const chunk = data.mcq.slice(s, s + perRow);
          const colW = Math.floor(9600 / chunk.length);
          doc.table(
            chunk.map(() => colW),
            [
              chunk.map((_, i) => ({ text: `C${s + i + 1}`, bold: true, align: 'center', sizePt: 10.5, shade: 'E2E8F0' })),
              chunk.map(q => ({ text: String(q.answer || 'A').toUpperCase(), bold: true, align: 'center', sizePt: 11 }))
            ],
            { sizePt: 10.5 }
          );
        }
        data.mcq.forEach((q, idx) => {
          if (q.solution && String(q.solution).trim()) {
            doc.richContent(q.solution, `Câu ${idx + 1} (Chọn ${String(q.answer || 'A').toUpperCase()}): `, inlineBbtMap);
          }
        });
      }

      if ((data.tf || []).length > 0) {
        doc.p(`2. Đáp án & lời giải Phần ${partRom.tf || 'II'} (Đúng – Sai):`, { bold: true, sizePt: 11.5, before: 80, after: 30 });
        data.tf.forEach((q, idx) => {
          const keyStr = (q.tfItems || []).map((it, si) => `${String.fromCharCode(97 + si)}) ${it.correct ? 'Đúng' : 'Sai'}`).join('   ');
          doc.p(`Câu ${idx + 1}: ${keyStr}`, { bold: true, sizePt: 11.5, before: 40, after: 15 });
          if (q.solution && String(q.solution).trim()) {
            doc.richContent(q.solution, 'Lời giải: ', inlineBbtMap);
          }
        });
      }

      if ((data.short || []).length > 0) {
        doc.p(`3. Đáp số & lời giải Phần ${partRom.short || 'III'} (Trả lời ngắn):`, { bold: true, sizePt: 11.5, before: 80, after: 30 });
        data.short.forEach((q, idx) => {
          doc.richContent(String(q.answer || ''), `Câu ${idx + 1} – Đáp số: `, inlineBbtMap);
          if (q.solution && String(q.solution).trim()) {
            doc.richContent(q.solution, 'Lời giải: ', inlineBbtMap);
          }
        });
      }

      if ((data.essay || []).length > 0) {
        doc.p(`4. Hướng dẫn chấm & lời giải Phần ${partRom.essay || 'IV'} (Tự luận):`, { bold: true, sizePt: 11.5, before: 80, after: 30 });
        data.essay.forEach((q, idx) => {
          doc.p(`Câu ${idx + 1}:`, { bold: true, sizePt: 11.5, before: 40, after: 15 });
          if (Array.isArray(q.rubric) && q.rubric.length > 0) {
            q.rubric.forEach(r => {
              doc.richContent(`${r.step || ''} (${r.point || 0.25} điểm)`, '• ', inlineBbtMap);
            });
          }
          if (q.solution && String(q.solution).trim()) {
            doc.richContent(q.solution, 'Lời giải chi tiết: ', inlineBbtMap);
          }
        });
      }
    }

    doc.p('---------- HẾT ----------', { align: 'center', bold: true, sizePt: 11.5, before: 120, after: 40 });
    doc.setFooter(withKey ? 'Đề cương ôn tập (Kèm đáp án & lời giải)' : 'Đề cương ôn tập cho học sinh', { showPageNumber: true, estPages: 3 });

    const prefix = safeFilePrefix(profile);
    const baseTag = o.fileBaseTag || 'DeCuongOnTap';
    const keyTag = withKey ? '_KemDapAn' : '_HocSinh';
    const filename = `${prefix}_${baseTag}${keyTag}.docx`;
    return { blob: doc.buildBlob(false), filename };
  }

  async function exportStudyGuideDocx(profile, studyData, opts) {
    const res = await buildStudyGuideDocxBlob(profile, studyData, opts);
    downloadBlob(res.blob, res.filename);
    return res.filename;
  }

  ExamApp.DocxExport = {
    PureZip,
    DocxBuilder,
    latexToWordText,
    stripOptionPrefix,
    stripTfPrefix,
    sanitizeSchoolYearSlug,
    safeFilePrefix,
    formatExamPts,
    estimateExamPages,
    exportMatrixDocx,
    exportSpecDocx,
    exportExamDocx,
    exportAnswerKeyDocx,
    buildAnswerKeyDocxBytes,
    exportAllInOneDocx,
    exportFullBundleZip,
    exportReviewMinutesDocx,
    buildReviewMinutesDocxBytes,
    exportAnswerMatrixCsv,
    getBankImportTemplateData,
    buildBankTemplateDocxBytes,
    exportBankTemplateDocx,
    buildStudyGuideDocxBlob,
    exportStudyGuideDocx,
    rasterizeQuestionImages,
    downloadBlob
  };
})();
