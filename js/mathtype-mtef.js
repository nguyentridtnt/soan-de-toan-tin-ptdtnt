window.ExamApp = window.ExamApp || {};

(function () {
  const END_OF_CHAIN = 0xFFFFFFFE;

  function toHex(b) {
    return (b & 0xff).toString(16).padStart(2, '0');
  }

  // Trích xuất luồng "Equation Native" từ tệp nhị phân OLE2 (.bin) của Word
  function extractEquationNative(uint8Array) {
    const bytes = uint8Array instanceof Uint8Array ? uint8Array : new Uint8Array(uint8Array || 0);
    if (bytes.length < 512) return null;

    // Kiểm tra chữ ký OLE2 CFB: D0 CF 11 E0 A1 B1 1A E1
    const isCfb = bytes[0] === 0xD0 && bytes[1] === 0xCF && bytes[2] === 0x11 && bytes[3] === 0xE0
      && bytes[4] === 0xA1 && bytes[5] === 0xB1 && bytes[6] === 0x1A && bytes[7] === 0xE1;

    if (isCfb) {
      try {
        const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const secShift = dv.getUint16(30, true);
        const miniShift = dv.getUint16(32, true);
        const secSize = 1 << secShift;
        const miniSize = 1 << miniShift;
        const numFat = dv.getUint32(44, true);
        const dirStart = dv.getUint32(48, true);
        const miniCutoff = dv.getUint32(56, true);
        const miniFatStart = dv.getUint32(60, true);
        let difatStart = dv.getUint32(68, true);
        const numDifat = dv.getUint32(72, true);

        const fatSectors = [];
        for (let i = 0; i < Math.min(109, numFat); i++) {
          const s = dv.getUint32(76 + i * 4, true);
          if (s < END_OF_CHAIN) fatSectors.push(s);
        }
        // Đọc thêm các DIFAT sector nếu file lớn
        let dGuard = 0;
        while (difatStart < END_OF_CHAIN && dGuard < numDifat + 4) {
          dGuard++;
          const dOff = (difatStart + 1) * secSize;
          if (dOff + secSize > bytes.length) break;
          const entriesPerSec = (secSize / 4) - 1;
          for (let i = 0; i < entriesPerSec && fatSectors.length < numFat; i++) {
            const s = dv.getUint32(dOff + i * 4, true);
            if (s < END_OF_CHAIN) fatSectors.push(s);
          }
          difatStart = dv.getUint32(dOff + entriesPerSec * 4, true);
        }

        const fat = [];
        for (const sIdx of fatSectors) {
          const off = (sIdx + 1) * secSize;
          if (off + secSize > bytes.length) break;
          const cnt = secSize / 4;
          for (let k = 0; k < cnt; k++) {
            fat.push(dv.getUint32(off + k * 4, true));
          }
        }

        const readChain = (startSec, maxBytes) => {
          const chunks = [];
          let total = 0;
          let cur = startSec >>> 0;
          const visited = new Set();
          while (cur < END_OF_CHAIN && !visited.has(cur)) {
            visited.add(cur);
            const off = (cur + 1) * secSize;
            if (off >= bytes.length) break;
            const avail = Math.min(secSize, bytes.length - off);
            const take = maxBytes != null ? Math.min(avail, maxBytes - total) : avail;
            if (take <= 0) break;
            chunks.push(bytes.subarray(off, off + take));
            total += take;
            if (maxBytes != null && total >= maxBytes) break;
            cur = cur < fat.length ? (fat[cur] >>> 0) : END_OF_CHAIN;
          }
          const out = new Uint8Array(total);
          let pos = 0;
          for (const ch of chunks) {
            out.set(ch, pos);
            pos += ch.length;
          }
          return out;
        };

        const dirBytes = readChain(dirStart, null);
        let rootStart = 0;
        let rootLen = 0;
        let eqEntry = null;
        for (let o = 0; o + 128 <= dirBytes.length; o += 128) {
          const nameLen = dirBytes[o + 64] | (dirBytes[o + 65] << 8);
          const type = dirBytes[o + 66];
          if (type === 0) continue;
          let nm = '';
          const charBytes = Math.max(0, Math.min(64, nameLen - 2));
          for (let i = 0; i < charBytes; i += 2) {
            const code = dirBytes[o + i] | (dirBytes[o + i + 1] << 8);
            if (code === 0) break;
            nm += String.fromCharCode(code);
          }
          const startSec = (dirBytes[o + 116] | (dirBytes[o + 117] << 8) | (dirBytes[o + 118] << 16) | (dirBytes[o + 119] << 24)) >>> 0;
          const sizeLow = (dirBytes[o + 120] | (dirBytes[o + 121] << 8) | (dirBytes[o + 122] << 16) | (dirBytes[o + 123] << 24)) >>> 0;
          if (type === 5) {
            rootStart = startSec;
            rootLen = sizeLow;
          } else if (nm === 'Equation Native') {
            eqEntry = { start: startSec, len: sizeLow };
          }
        }

        if (eqEntry && eqEntry.len > 28) {
          let eqStream;
          if (eqEntry.len >= miniCutoff) {
            eqStream = readChain(eqEntry.start, eqEntry.len);
          } else {
            const miniFatRaw = readChain(miniFatStart, null);
            const miniFat = [];
            for (let i = 0; i + 4 <= miniFatRaw.length; i += 4) {
              miniFat.push((miniFatRaw[i] | (miniFatRaw[i + 1] << 8) | (miniFatRaw[i + 2] << 16) | (miniFatRaw[i + 3] << 24)) >>> 0);
            }
            const miniStream = readChain(rootStart, rootLen);
            const out = new Uint8Array(eqEntry.len);
            let pos = 0;
            let cur = eqEntry.start >>> 0;
            const visited = new Set();
            while (cur < END_OF_CHAIN && pos < eqEntry.len && !visited.has(cur)) {
              visited.add(cur);
              const off = cur * miniSize;
              if (off >= miniStream.length) break;
              const take = Math.min(miniSize, eqEntry.len - pos, miniStream.length - off);
              if (take <= 0) break;
              out.set(miniStream.subarray(off, off + take), pos);
              pos += take;
              cur = cur < miniFat.length ? (miniFat[cur] >>> 0) : END_OF_CHAIN;
            }
            eqStream = out;
          }
          if (eqStream && eqStream.length > 28) {
            const cbHdr = eqStream[0] | (eqStream[1] << 8);
            if (cbHdr >= 20 && cbHdr < eqStream.length) {
              return eqStream.subarray(cbHdr);
            }
          }
        }
      } catch (e) {
        // Fallback quét thô nếu header CFB gặp biến thể lạ
      }
    }

    // Fallback: tìm EQNOLEFILEHDR (28 bytes) có byte +28 = MTEF v5 (0x05)
    for (let p = 0; p + 32 < bytes.length; p++) {
      if (bytes[p] === 0x1C && bytes[p + 1] === 0x00 && bytes[p + 2] === 0x00 && bytes[p + 3] === 0x00 && bytes[p + 28] === 0x05) {
        return bytes.subarray(p + 28);
      }
    }
    return null;
  }

  // Bảng ánh xạ mã Unicode / MathType sang LaTeX
  const MTCODE_MAP = {
    0x00A0: ' ',
    0x00B0: '^\\circ ',
    0x00B1: '\\pm ',
    0x00B7: '\\cdot ',
    0x00D7: '\\times ',
    0x00F7: '\\div ',
    0x0391: 'A', 0x0392: 'B', 0x0393: '\\Gamma ', 0x0394: '\\Delta ',
    0x0395: 'E', 0x0396: 'Z', 0x0397: 'H', 0x0398: '\\Theta ',
    0x0399: 'I', 0x039A: 'K', 0x039B: '\\Lambda ', 0x039C: 'M',
    0x039D: 'N', 0x039E: '\\Xi ', 0x039F: 'O', 0x03A0: '\\Pi ',
    0x03A1: 'P', 0x03A3: '\\Sigma ', 0x03A4: 'T', 0x03A5: '\\Upsilon ',
    0x03A6: '\\Phi ', 0x03A7: 'X', 0x03A8: '\\Psi ', 0x03A9: '\\Omega ',
    0x03B1: '\\alpha ', 0x03B2: '\\beta ', 0x03B3: '\\gamma ', 0x03B4: '\\delta ',
    0x03B5: '\\varepsilon ', 0x03B6: '\\zeta ', 0x03B7: '\\eta ', 0x03B8: '\\theta ',
    0x03B9: '\\iota ', 0x03BA: '\\kappa ', 0x03BB: '\\lambda ', 0x03BC: '\\mu ',
    0x03BD: '\\nu ', 0x03BE: '\\xi ', 0x03BF: 'o', 0x03C0: '\\pi ',
    0x03C1: '\\rho ', 0x03C2: '\\varsigma ', 0x03C3: '\\sigma ', 0x03C4: '\\tau ',
    0x03C5: '\\upsilon ', 0x03C6: '\\varphi ', 0x03C7: '\\chi ', 0x03C8: '\\psi ',
    0x03C9: '\\omega ', 0x03D1: '\\vartheta ', 0x03D5: '\\phi ', 0x03D6: '\\varpi ',
    0x2013: '-', 0x2014: '-',
    0x2022: '\\bullet ', 0x2026: '\\ldots ',
    0x2032: "'", 0x2033: "''", 0x2034: "'''",
    0x2115: '\\mathbb{N}', 0x211A: '\\mathbb{Q}', 0x211D: '\\mathbb{R}', 0x2124: '\\mathbb{Z}',
    0x2190: '\\leftarrow ', 0x2192: '\\to ', 0x2194: '\\leftrightarrow ',
    0x21A6: '\\mapsto ', 0x21D0: '\\Leftarrow ', 0x21D2: '\\Rightarrow ', 0x21D4: '\\Leftrightarrow ',
    0x2200: '\\forall ', 0x2202: '\\partial ', 0x2203: '\\exists ', 0x2204: '\\nexists ',
    0x2205: '\\emptyset ', 0x2208: '\\in ', 0x2209: '\\notin ',
    0x220B: '\\ni ', 0x220F: '\\prod ', 0x2211: '\\sum ',
    0x2212: '-', 0x2213: '\\mp ', 0x2215: '/', 0x2217: '*', 0x221A: '\\sqrt',
    0x221D: '\\propto ', 0x221E: '\\infty ', 0x2220: '\\angle ',
    0x2225: '\\parallel ', 0x2226: '\\nparallel ', 0x2227: '\\wedge ', 0x2228: '\\vee ',
    0x2229: '\\cap ', 0x222A: '\\cup ', 0x222B: '\\int ', 0x222C: '\\iint ', 0x222D: '\\iiint ',
    0x2234: '\\therefore ', 0x2235: '\\because ', 0x223C: '\\sim ', 0x2245: '\\cong ',
    0x2248: '\\approx ', 0x2260: '\\neq ', 0x2261: '\\equiv ', 0x2264: '\\le ', 0x2265: '\\ge ',
    0x226A: '\\ll ', 0x226B: '\\gg ', 0x2282: '\\subset ', 0x2283: '\\supset ',
    0x2284: '\\not\\subset ', 0x2286: '\\subseteq ', 0x2287: '\\supseteq ',
    0x22A5: '\\perp ', 0x22C5: '\\cdot ', 0x22EE: '\\vdots ', 0x22EF: '\\cdots ',
    0x27E8: '\\langle ', 0x27E9: '\\rangle '
  };

  // Một số ký hiệu font Symbol khi fontPos được dùng
  const SYMBOL_POS_MAP = {
    0x22: '\\forall ', 0x24: '\\exists ', 0x27: '\\ni ', 0x2A: '*', 0x2D: '-',
    0x40: '\\cong ', 0x44: '\\Delta ', 0x47: '\\Gamma ', 0x4C: '\\Lambda ',
    0x50: '\\Pi ', 0x51: '\\Theta ', 0x53: '\\Sigma ', 0x55: '\\Upsilon ',
    0x56: '\\varsigma ', 0x57: '\\Omega ', 0x58: '\\Xi ', 0x59: '\\Psi ',
    0x5C: '\\therefore ', 0x5E: '\\perp ',
    0x61: '\\alpha ', 0x62: '\\beta ', 0x63: '\\chi ', 0x64: '\\delta ',
    0x65: '\\varepsilon ', 0x66: '\\varphi ', 0x67: '\\gamma ', 0x68: '\\eta ',
    0x69: '\\iota ', 0x6A: '\\phi ', 0x6B: '\\kappa ', 0x6C: '\\lambda ',
    0x6D: '\\mu ', 0x6E: '\\nu ', 0x6F: 'o', 0x70: '\\pi ',
    0x71: '\\theta ', 0x72: '\\rho ', 0x73: '\\sigma ', 0x74: '\\tau ',
    0x75: '\\upsilon ', 0x76: '\\varpi ', 0x77: '\\omega ', 0x78: '\\xi ',
    0x79: '\\psi ', 0x7A: '\\zeta ',
    0xA3: '\\le ', 0xA5: '\\infty ', 0xAB: '\\leftrightarrow ',
    0xAC: '\\leftarrow ', 0xAE: '\\to ', 0xB0: '^\\circ ',
    0xB1: '\\pm ', 0xB3: '\\ge ', 0xB4: '\\times ', 0xB7: '\\cdot ',
    0xB8: '\\div ', 0xB9: '\\neq ', 0xBA: '\\equiv ', 0xBB: '\\approx ',
    0xBC: '\\ldots ', 0xC6: '\\emptyset ', 0xC7: '\\cap ', 0xC8: '\\cup ',
    0xC9: '\\supset ', 0xCA: '\\supseteq ', 0xCB: '\\not\\subset ',
    0xCC: '\\subset ', 0xCD: '\\subseteq ', 0xCE: '\\in ', 0xCF: '\\notin ',
    0xD0: '\\angle ', 0xD5: '\\prod ', 0xD6: '\\sqrt', 0xD7: '\\cdot ',
    0xDB: '\\Leftrightarrow ', 0xDC: '\\Leftarrow ', 0xDE: '\\Rightarrow ',
    0xE1: '\\langle ', 0xE5: '\\sum ', 0xF1: '\\rangle ', 0xF2: '\\int '
  };

  function mapCharToLatex(mtcode, fontPos, typeface) {
    // Khoảng trắng MTEF (PUA EF00..EF0F) hoặc combining arrow trang trí
    if (mtcode >= 0xEF00 && mtcode <= 0xEF0F) return ' ';
    if (mtcode === 0x20D7 || mtcode === 0x20D6 || mtcode === 0x20E1 || mtcode === 0x20D1) return '';
    if (MTCODE_MAP[mtcode] !== undefined) return MTCODE_MAP[mtcode];

    if (mtcode >= 0x20 && mtcode <= 0x7E) {
      const ch = String.fromCharCode(mtcode);
      if (ch === '{' || ch === '}') return '\\' + ch;
      if (ch === '%' || ch === '#') return '\\' + ch;
      return ch;
    }

    if (fontPos != null && fontPos > 0) {
      if (fontPos >= 0x20 && fontPos <= 0x7E && typeface !== 6) {
        const ch = String.fromCharCode(fontPos);
        if (ch === '{' || ch === '}') return '\\' + ch;
        return ch;
      }
      if (SYMBOL_POS_MAP[fontPos] !== undefined) return SYMBOL_POS_MAP[fontPos];
    }

    // Ký tự tiếng Việt hoặc Unicode mở rộng thông dụng
    if (mtcode >= 0x00A1 && mtcode < 0xE000) {
      return String.fromCharCode(mtcode);
    }
    return '';
  }

  function applyEmbellishments(baseTex, embellIds) {
    let out = baseTex;
    for (const emb of embellIds) {
      switch (emb) {
        case 2: out = `\\dot{${out}}`; break;
        case 3: out = `\\ddot{${out}}`; break;
        case 4: out = `\\dddot{${out}}`; break;
        case 5: case 6: out = `${out}'`; break;
        case 7: out = `${out}''`; break;
        case 8: case 9: case 10: out = `\\widetilde{${out}}`; break;
        case 11: case 12: case 13: case 14: out = `\\widehat{${out}}`; break;
        case 15: case 16: out = `\\overline{${out}}`; break;
        case 17: out = `\\overline{${out}}`; break;
        case 18: case 20: out = `\\overrightarrow{${out}}`; break;
        case 19: case 21: out = `\\overleftarrow{${out}}`; break;
        case 22: case 23: out = `\\overleftrightarrow{${out}}`; break;
        case 24: out = `\\underline{${out}}`; break;
        default: break;
      }
    }
    return out;
  }

  function mtefToLatex(mtefBytes) {
    const b = mtefBytes instanceof Uint8Array ? mtefBytes : new Uint8Array(mtefBytes || 0);
    if (b.length < 8) return '';
    if (b[0] !== 5) return '';

    let pos = 5; // ver(1), platform(1), product(1), productVer(1), productSub(1)
    const readByte = () => (pos < b.length ? b[pos++] : 0);
    const readUInt16 = () => {
      if (pos + 1 >= b.length) { pos = b.length; return 0; }
      const v = b[pos] | (b[pos + 1] << 8);
      pos += 2;
      return v;
    };
    const readUInt = () => {
      const v = readByte();
      return v === 255 ? readUInt16() : v;
    };
    const readSInt = () => {
      const v = readByte();
      if (v === 255) {
        const u = readUInt16();
        return u > 32767 ? u - 65536 : u;
      }
      return v - 128;
    };
    const readNudge = () => {
      const dx = readByte();
      const dy = readByte();
      if (dx === 128 && dy === 128) {
        pos += 4;
      }
    };
    const readNullString = () => {
      let s = '';
      while (pos < b.length) {
        const ch = b[pos++];
        if (ch === 0) break;
        s += String.fromCharCode(ch);
      }
      return s;
    };
    const skipNibbles = (count) => {
      let high = true;
      let done = 0;
      while (done < count && pos < b.length) {
        const nib = high ? ((b[pos] >> 4) & 0x0F) : (b[pos] & 0x0F);
        if (!high) pos++;
        high = !high;
        if (nib === 0x0F) done++;
      }
      if (!high && pos < b.length) pos++;
    };

    readNullString(); // appKey (VD: DSMT7)
    readByte(); // eqOpts

    const fontNames = {};
    let fontCounter = 0;

    function readRecordList(stopOnEnd) {
      const items = [];
      let guard = 0;
      while (pos < b.length && guard++ < 50000) {
        const tag = readByte();
        if (tag === 0) {
          if (stopOnEnd) break;
          continue;
        }
        const rec = parseRecord(tag);
        if (rec) items.push(rec);
      }
      return items;
    }

    function renderItems(items) {
      let out = '';
      for (let i = 0; i < items.length; i++) {
        const cur = items[i];
        if (!cur) continue;
        if (cur.isPile) {
          out += `\\begin{aligned} ${cur.lines.join(' \\\\ ')} \\end{aligned}`;
        } else {
          out += cur.tex || '';
        }
      }
      return out;
    }

    function skipRulerIfPresent() {
      if (pos < b.length && b[pos] === 0x07) {
        pos++;
        const nStops = readByte();
        for (let i = 0; i < nStops; i++) {
          readByte();
          readUInt();
        }
      }
    }

    function formatFence(leftDelim, rightDelim, content, variation, defaultLeft, defaultRight) {
      const hasLeft = (variation & 0x01) !== 0 || (!((variation & 0x03) !== 0));
      const hasRight = (variation & 0x02) !== 0 || (!((variation & 0x03) !== 0));
      const l = hasLeft ? leftDelim : '.';
      const r = hasRight ? rightDelim : '.';
      if (l === '(' && r === ')' && !/\\frac|\\begin|\\sum|\\int/.test(content)) return `(${content})`;
      return `\\left${l} ${content} \\right${r}`;
    }

    function formatTemplate(selector, variation, children) {
      const slots = children.filter(c => c && (c.kind === 'line' || c.kind === 'pile' || c.kind === 'matrix'));
      const slotText = (idx) => {
        const sl = slots[idx];
        if (!sl) return '';
        if (sl.isPile) return `\\begin{aligned} ${sl.lines.join(' \\\\ ')} \\end{aligned}`;
        return sl.tex || '';
      };

      switch (selector) {
        case 0: // tmANGLE
          return formatFence('\\langle', '\\rangle', slotText(0), variation);
        case 1: // tmPAREN
          return formatFence('(', ')', slotText(0), variation);
        case 2: { // tmBRACE
          const s0 = slots[0];
          const hasLeft = (variation & 0x01) !== 0;
          const hasRight = (variation & 0x02) !== 0;
          if (s0 && s0.isPile && hasLeft && !hasRight) {
            return `\\begin{cases} ${s0.lines.join(' \\\\ ')} \\end{cases}`;
          }
          return formatFence('\\{', '\\}', slotText(0), variation);
        }
        case 3: // tmBRACK
          return formatFence('[', ']', slotText(0), variation);
        case 4: // tmBAR
          return formatFence('|', '|', slotText(0), variation);
        case 5: // tmDBAR
          return formatFence('\\|', '\\|', slotText(0), variation);
        case 6: // tmFLOOR
          return `\\lfloor ${slotText(0)} \\rfloor`;
        case 7: // tmCEILING
          return `\\lceil ${slotText(0)} \\rceil`;
        case 8: // tmOBRACK ]...[
          return `\\left] ${slotText(0)} \\right[`;
        case 9: // tmINTERVAL
          return formatFence('[', ']', slotText(0), variation);
        case 10: { // tmROOT
          const body = slotText(0);
          const deg = slotText(1);
          return (variation === 1 || deg) && deg ? `\\sqrt[${deg}]{${body}}` : `\\sqrt{${body}}`;
        }
        case 11: // tmFRACT
          return `\\frac{${slotText(0)}}{${slotText(1)}}`;
        case 12: // tmUBAR
          return `\\underline{${slotText(0)}}`;
        case 13: // tmOBAR
          return `\\overline{${slotText(0)}}`;
        case 14: // tmBOX / tmLARROW
        case 33: // tmBOX
          return slotText(0);
        case 15: // tmSUM
        case 23: { // tmSUMOP
          const body = slotText(0);
          const low = slotText(1);
          const up = slotText(2);
          return `\\sum${low ? `_{${low}}` : ''}${up ? `^{${up}}` : ''} ${body}`;
        }
        case 16: { // tmLIM / tmPROD fallback
          const fn = slotText(0);
          const sub = slotText(1);
          const up = slotText(2);
          if (sub || up) return `${fn || '\\lim'}${sub ? `_{${sub}}` : ''}${up ? `^{${up}}` : ''} `;
          return fn;
        }
        case 17: // tmSUM / tmPROD alt
        case 18: { // tmPROD
          const body = slotText(0);
          const low = slotText(1);
          const up = slotText(2);
          return `\\prod${low ? `_{${low}}` : ''}${up ? `^{${up}}` : ''} ${body}`;
        }
        case 19: { // tmCOPROD
          const body = slotText(0);
          const low = slotText(1);
          const up = slotText(2);
          return `\\coprod${low ? `_{${low}}` : ''}${up ? `^{${up}}` : ''} ${body}`;
        }
        case 20: { // tmUNION
          const body = slotText(0);
          const low = slotText(1);
          const up = slotText(2);
          return `\\bigcup${low ? `_{${low}}` : ''}${up ? `^{${up}}` : ''} ${body}`;
        }
        case 21: { // tmINTER
          const body = slotText(0);
          const low = slotText(1);
          const up = slotText(2);
          return `\\bigcap${low ? `_{${low}}` : ''}${up ? `^{${up}}` : ''} ${body}`;
        }
        case 22: // tmINTOP
        case 32: { // tmINTEG
          const body = slotText(0);
          const low = slotText(1);
          const up = slotText(2);
          return `\\int${low ? `_{${low}}` : ''}${up ? `^{${up}}` : ''} ${body}`;
        }
        case 24: { // tmLIM
          const fn = slotText(0) || '\\lim';
          const sub = slotText(1);
          const sup = slotText(2);
          return `${fn}${sub ? `_{${sub}}` : ''}${sup ? `^{${sup}}` : ''} `;
        }
        case 25: // tmHBRACE
          return slotText(1) ? `\\overbrace{${slotText(0)}}^{${slotText(1)}}` : slotText(0);
        case 26: // tmHBRACK
          return slotText(1) ? `\\underbrace{${slotText(0)}}_{${slotText(1)}}` : slotText(0);
        case 27: { // tmSUB
          const nonEmpty = slots.map((_, i) => slotText(i)).filter(Boolean);
          return nonEmpty.length ? `_{${nonEmpty.join('')}}` : '';
        }
        case 28: { // tmSUP
          const nonEmpty = slots.map((_, i) => slotText(i)).filter(Boolean);
          return nonEmpty.length ? `^{${nonEmpty.join('')}}` : '';
        }
        case 29: { // tmSUBSUP
          const s0 = slotText(0);
          const s1 = slotText(1);
          return `${s0 ? `_{${s0}}` : ''}${s1 ? `^{${s1}}` : ''}`;
        }
        case 30: // tmDIRAC
          return `\\langle ${slotText(0)} | ${slotText(1)} \\rangle`;
        case 31: { // tmARROW (vectơ)
          const body = slotText(0);
          if ((variation & 0x0C) === 0x04) return `\\overleftarrow{${body}}`;
          if ((variation & 0x0C) === 0x0C) return `\\overleftrightarrow{${body}}`;
          return `\\overrightarrow{${body}}`;
        }
        case 33: // tmBOX
          return slotText(0);
        case 34: // tmARC
        case 37: // tmHAT
          return `\\widehat{${slotText(0)}}`;
        case 35: // tmVEC
          return `\\overrightarrow{${slotText(0)}}`;
        case 38: // tmTILDE
          return `\\widetilde{${slotText(0)}}`;
        case 39: // tmCHECK
          return `\\check{${slotText(0)}}`;
        default:
          return slots.map((_, i) => slotText(i)).filter(Boolean).join(' ');
      }
    }

    function parseRecord(tag) {
      switch (tag) {
        case 1: { // LINE (MTEF5: 0x01=NULL, 0x02=RULER, 0x04=LSPACE, 0x08=NUDGE)
          const opt = readByte();
          if (opt & 0x08) readNudge();
          if (opt & 0x01) {
            return { kind: 'line', tex: '' }; // xfNULL: dòng trống, không có con & END
          }
          if (opt & 0x04) readUInt16(); // lineSpacing
          if (opt & 0x02) skipRulerIfPresent();
          const children = readRecordList(true);
          return { kind: 'line', tex: renderItems(children) };
        }
        case 2: { // CHAR (MTEF5: 0x01=EMBELL, 0x02=FUNC_START, 0x04=ENC8, 0x08=NUDGE, 0x10=ENC16, 0x20=NO_MTCODE)
          const opt = readByte();
          if (opt & 0x08) readNudge();
          const typeface = readSInt();
          let mtcode = 0;
          let fontPos = null;
          if (!(opt & 0x20)) {
            mtcode = readUInt16();
          }
          if (opt & 0x04) {
            fontPos = readByte();
          } else if (opt & 0x10) {
            fontPos = readUInt16();
          }
          const embellIds = [];
          if (opt & 0x01) {
            let eg = 0;
            while (pos < b.length && eg++ < 32) {
              const etag = readByte();
              if (etag === 0) break;
              if (etag === 6) {
                const eopt = readByte();
                if (eopt & 0x08) readNudge();
                embellIds.push(readByte());
              }
            }
          }
          let tex = mapCharToLatex(mtcode, fontPos, typeface);
          if (embellIds.length > 0 && tex) {
            tex = applyEmbellishments(tex, embellIds);
          }
          return { kind: 'char', tex };
        }
        case 3: { // TMPL
          const opt = readByte();
          if (opt & 0x08) readNudge();
          const selector = readByte();
          let variation = readByte();
          if (variation & 0x80) {
            variation = (variation & 0x7F) | (readByte() << 8);
          }
          readByte(); // tmplSpecificOptions
          const children = readRecordList(true);
          return { kind: 'tmpl', tex: formatTemplate(selector, variation, children) };
        }
        case 4: { // PILE
          const opt = readByte();
          if (opt & 0x08) readNudge();
          readByte(); // halign
          readByte(); // valign
          if (opt & 0x02) skipRulerIfPresent();
          const children = readRecordList(true);
          const lines = children.map(c => c.tex || '').filter(Boolean);
          return { kind: 'pile', isPile: true, lines, tex: lines.join(' \\\\ ') };
        }
        case 5: { // MATRIX
          const opt = readByte();
          if (opt & 0x08) readNudge();
          readByte(); // valign
          readByte(); // h_just
          readByte(); // v_just
          const rows = readByte();
          const cols = readByte();
          const rowParts = Math.ceil((rows + 1) / 4);
          const colParts = Math.ceil((cols + 1) / 4);
          pos += rowParts + colParts;
          const cells = readRecordList(true);
          const matrixRows = [];
          for (let r = 0; r < rows; r++) {
            const rowCells = [];
            for (let c = 0; c < cols; c++) {
              const idx = r * cols + c;
              rowCells.push(cells[idx] ? (cells[idx].tex || '') : '');
            }
            matrixRows.push(rowCells.join(' & '));
          }
          return { kind: 'matrix', tex: `\\begin{matrix} ${matrixRows.join(' \\\\ ')} \\end{matrix}` };
        }
        case 6: { // EMBELL lẻ
          const opt = readByte();
          if (opt & 0x08) readNudge();
          readByte();
          return null;
        }
        case 7: { // RULER
          const n = readByte();
          for (let i = 0; i < n; i++) { readByte(); readUInt(); }
          return null;
        }
        case 8: { // FONT_STYLE_DEF
          readUInt();
          readByte();
          return null;
        }
        case 9: { // SIZE
          const opt = readByte();
          if (opt === 101) {
            readSInt(); readSInt();
          } else if (opt === 100) {
            readByte(); readSInt();
          } else {
            readByte();
            readSInt();
          }
          return null;
        }
        case 10: case 11: case 12: case 13: case 14: // FULL/SUB/SUB2/SYM/SUBSYM
          return null;
        case 15: { // COLOR
          readUInt();
          return null;
        }
        case 16: { // COLOR_DEF
          const opt = readByte();
          const valCount = (opt & 0x01) ? 4 : 3;
          for (let i = 0; i < valCount; i++) readUInt16();
          if (opt & 0x04) readNullString();
          return null;
        }
        case 17: { // FONT_DEF
          fontCounter++;
          const encIdx = readUInt();
          const nm = readNullString();
          fontNames[fontCounter] = { encIdx, name: nm };
          return null;
        }
        case 18: { // EQN_PREFS
          readByte(); // options
          const sizeCnt = readByte();
          skipNibbles(sizeCnt);
          const spaceCnt = readByte();
          skipNibbles(spaceCnt);
          const styleCnt = readByte();
          for (let i = 0; i < styleCnt; i++) {
            const fontIdx = readUInt();
            if (fontIdx !== 0) readByte();
          }
          return null;
        }
        case 19: { // ENCODING_DEF
          readNullString();
          return null;
        }
        default: {
          if (tag >= 100) {
            const len = readUInt();
            pos += len;
          }
          return null;
        }
      }
    }

    const topItems = readRecordList(false);
    let latex = renderItems(topItems)
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\\overrightarrow\{([^{}]+)\}\s*/g, '\\overrightarrow{$1}')
      .replace(/(^|[^\\])\b(sin|cos|tan|cot|lim|log|ln)\b/g, '$1\\$2')
      .trim();

    return latex;
  }

  function oleToLatex(uint8Array) {
    try {
      const mtef = extractEquationNative(uint8Array);
      if (!mtef) return '';
      return mtefToLatex(mtef);
    } catch (e) {
      return '';
    }
  }

  ExamApp.MathTypeMtef = {
    extractEquationNative,
    mtefToLatex,
    oleToLatex
  };
})();
