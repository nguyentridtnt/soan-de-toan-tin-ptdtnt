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

  function decodeHtmlEntities(s) {
    return String(s || '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");
  }

  function makeWRPr(opts) {
    const o = opts || {};
    const font = o.font || 'Times New Roman';
    const sz = o.szHalfPt || 24;
    const bold = o.bold ? '<w:b/>' : '';
    const italic = o.italic ? '<w:i/>' : '';
    const color = o.color ? `<w:color w:val="${escXml(o.color)}"/>` : '';
    return `<w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>${bold}${italic}${color}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
  }

  function makeMathWRPr(szHalfPt) {
    const sz = szHalfPt || 24;
    return `<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math" w:cs="Cambria Math"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr>`;
  }

  function makeMathRun(text, szHalfPt, normalStyle) {
    if (text === null || text === undefined || text === '') return '';
    const rPr = normalStyle ? '<m:rPr><m:nor/></m:rPr>' : '';
    return `<m:r>${rPr}${makeMathWRPr(szHalfPt)}<m:t xml:space="preserve">${escXml(String(text))}</m:t></m:r>`;
  }

  function ensureNonEmpty(xml, szHalfPt) {
    if (xml && String(xml).trim() !== '') return xml;
    return makeMathRun(' ', szHalfPt, false);
  }

  const SYMBOL_MAP = {
    le: '≤', leq: '≤', leqslant: '≤',
    ge: '≥', geq: '≥', geqslant: '≥',
    ne: '≠', neq: '≠',
    approx: '≈', equiv: '≡', sim: '∼',
    pm: '±', mp: '∓',
    times: '×', cdot: '·', div: '÷', ast: '∗', star: '⋆',
    infty: '∞', in: '∈', notin: '∉', ni: '∋',
    subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
    cup: '∪', cap: '∩', setminus: '∖', empty: '∅', varnothing: '∅', emptyset: '∅',
    forall: '∀', exists: '∃', nexists: '∄',
    Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
    rightarrow: '→', to: '→', leftarrow: '←', mapsto: '↦',
    uparrow: '↑', downarrow: '↓',
    perp: '⊥', parallel: '∥', angle: '∠', triangle: '△',
    circ: '°', degree: '°', prime: '′',
    int: '∫', iint: '∬', sum: '∑', prod: '∏',
    partial: '∂', nabla: '∇',
    ldots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱',
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ',
    rho: 'ρ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
    phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ',
    Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
  };

  const UPRIGHT_FUNCS = new Set([
    'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
    'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh',
    'log', 'ln', 'lg', 'exp', 'lim', 'max', 'min', 'sup', 'inf',
    'gcd', 'lcm', 'det', 'deg', 'dim', 'mod', 'arg', 'Pr'
  ]);

  const MATHBB_MAP = {
    R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ'
  };

  const IGNORE_CMDS = new Set([
    'displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle',
    'limits', 'nolimits', 'mathstrut', 'strut',
    'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr', 'Biggl', 'Biggr'
  ]);

  const SPACE_CMDS = {
    ',': ' ', ':': ' ', ';': ' ', ' ': ' ', quad: '  ', qquad: '    ', enspace: ' ', thinspace: ' '
  };

  function parseDelimiterToken(src, pos) {
    let i = pos;
    while (i < src.length && /\s/.test(src[i])) i++;
    if (i >= src.length) return { chr: '', nextPos: i };
    if (src[i] === '\\') {
      i++;
      if (i < src.length && !/[a-zA-Z]/.test(src[i])) {
        const ch = src[i];
        return { chr: ch, nextPos: i + 1 };
      }
      let cmd = '';
      while (i < src.length && /[a-zA-Z]/.test(src[i])) cmd += src[i++];
      if (cmd === 'langle') return { chr: '⟨', nextPos: i };
      if (cmd === 'rangle') return { chr: '⟩', nextPos: i };
      if (cmd === 'lfloor') return { chr: '⌊', nextPos: i };
      if (cmd === 'rfloor') return { chr: '⌋', nextPos: i };
      if (cmd === 'lceil') return { chr: '⌈', nextPos: i };
      if (cmd === 'rceil') return { chr: '⌉', nextPos: i };
      if (cmd === 'lbrace') return { chr: '{', nextPos: i };
      if (cmd === 'rbrace') return { chr: '}', nextPos: i };
      if (cmd === 'vert' || cmd === 'lvert' || cmd === 'rvert') return { chr: '|', nextPos: i };
      if (cmd === 'Vert' || cmd === 'lVert' || cmd === 'rVert') return { chr: '‖', nextPos: i };
      return { chr: SYMBOL_MAP[cmd] || '', nextPos: i };
    }
    const ch = src[i];
    return { chr: ch === '.' ? '' : ch, nextPos: i + 1 };
  }

  function findEnvEnd(src, startPos, envName) {
    const beginTag = `\\begin{${envName}}`;
    const endTag = `\\end{${envName}}`;
    let depth = 1;
    let i = startPos;
    while (i < src.length) {
      if (src.startsWith(beginTag, i)) {
        depth++;
        i += beginTag.length;
      } else if (src.startsWith(endTag, i)) {
        depth--;
        if (depth === 0) {
          return { content: src.slice(startPos, i), nextPos: i + endTag.length };
        }
        i += endTag.length;
      } else {
        i++;
      }
    }
    return { content: src.slice(startPos), nextPos: src.length };
  }

  function findLeftRightEnd(src, startPos) {
    let depth = 1;
    let i = startPos;
    while (i < src.length) {
      if (src[i] === '\\') {
        if (/^\\left(?![a-zA-Z])/.test(src.slice(i))) {
          depth++;
          i += 5;
          continue;
        }
        if (/^\\right(?![a-zA-Z])/.test(src.slice(i))) {
          depth--;
          if (depth === 0) {
            const inner = src.slice(startPos, i);
            const delim = parseDelimiterToken(src, i + 6);
            return { inner, endChr: delim.chr, nextPos: delim.nextPos };
          }
          i += 6;
          continue;
        }
      }
      i++;
    }
    return { inner: src.slice(startPos), endChr: '', nextPos: src.length };
  }

  function splitTopLevelRows(envContent) {
    const rows = [];
    let cur = '';
    let braceDepth = 0;
    let envDepth = 0;
    let i = 0;
    while (i < envContent.length) {
      if (envContent.startsWith('\\begin{', i)) {
        envDepth++;
        cur += '\\begin{';
        i += 7;
        continue;
      }
      if (envContent.startsWith('\\end{', i)) {
        if (envDepth > 0) envDepth--;
        cur += '\\end{';
        i += 5;
        continue;
      }
      const ch = envContent[i];
      if (ch === '{' && (i === 0 || envContent[i - 1] !== '\\')) {
        braceDepth++;
        cur += ch;
        i++;
      } else if (ch === '}' && (i === 0 || envContent[i - 1] !== '\\')) {
        if (braceDepth > 0) braceDepth--;
        cur += ch;
        i++;
      } else if (braceDepth === 0 && envDepth === 0 && envContent.startsWith('\\\\', i)) {
        rows.push(cur);
        cur = '';
        i += 2;
      } else {
        cur += ch;
        i++;
      }
    }
    if (cur.trim() !== '') rows.push(cur);
    return rows;
  }

  function splitTopLevelCols(rowContent) {
    const cols = [];
    let cur = '';
    let braceDepth = 0;
    let envDepth = 0;
    let i = 0;
    while (i < rowContent.length) {
      if (rowContent.startsWith('\\begin{', i)) {
        envDepth++;
        cur += '\\begin{';
        i += 7;
        continue;
      }
      if (rowContent.startsWith('\\end{', i)) {
        if (envDepth > 0) envDepth--;
        cur += '\\end{';
        i += 5;
        continue;
      }
      const ch = rowContent[i];
      if (ch === '{' && (i === 0 || rowContent[i - 1] !== '\\')) {
        braceDepth++;
        cur += ch;
        i++;
      } else if (ch === '}' && (i === 0 || rowContent[i - 1] !== '\\')) {
        if (braceDepth > 0) braceDepth--;
        cur += ch;
        i++;
      } else if (braceDepth === 0 && envDepth === 0 && ch === '&' && (i === 0 || rowContent[i - 1] !== '\\')) {
        cols.push(cur);
        cur = '';
        i++;
      } else {
        cur += ch;
        i++;
      }
    }
    cols.push(cur);
    return cols;
  }

  function parseMathToOmmlInner(src, szHalfPt) {
    const parser = new OmmlParser(String(src || ''), szHalfPt);
    return parser.parseSequence(false);
  }

  class OmmlParser {
    constructor(src, szHalfPt) {
      this.src = src;
      this.pos = 0;
      this.sz = szHalfPt || 24;
    }

    skipSpaces() {
      while (this.pos < this.src.length && /\s/.test(this.src[this.pos])) {
        this.pos++;
      }
    }

    readBraceGroupRaw() {
      this.skipSpaces();
      if (this.pos >= this.src.length) return '';
      if (this.src[this.pos] !== '{') {
        if (this.src[this.pos] === '\\') {
          const start = this.pos;
          this.pos++;
          if (this.pos < this.src.length && !/[a-zA-Z]/.test(this.src[this.pos])) {
            this.pos++;
            return this.src.slice(start, this.pos);
          }
          while (this.pos < this.src.length && /[a-zA-Z]/.test(this.src[this.pos])) {
            this.pos++;
          }
          return this.src.slice(start, this.pos);
        }
        return this.src[this.pos++];
      }
      this.pos++; // skip '{'
      let depth = 1;
      const start = this.pos;
      while (this.pos < this.src.length && depth > 0) {
        const ch = this.src[this.pos];
        if (ch === '\\') {
          this.pos += 2;
          continue;
        }
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) break;
        }
        this.pos++;
      }
      const res = this.src.slice(start, this.pos);
      if (this.pos < this.src.length && this.src[this.pos] === '}') this.pos++;
      return res;
    }

    readBracketGroupRaw() {
      this.skipSpaces();
      if (this.src[this.pos] !== '[') return null;
      this.pos++;
      let depth = 1;
      const start = this.pos;
      while (this.pos < this.src.length && depth > 0) {
        const ch = this.src[this.pos];
        if (ch === '\\') {
          this.pos += 2;
          continue;
        }
        if (ch === '[') depth++;
        else if (ch === ']') {
          depth--;
          if (depth === 0) break;
        }
        this.pos++;
      }
      const res = this.src.slice(start, this.pos);
      if (this.pos < this.src.length && this.src[this.pos] === ']') this.pos++;
      return res;
    }

    parseGroupOmml() {
      this.skipSpaces();
      if (this.pos >= this.src.length) return '';
      if (this.src[this.pos] === '{') {
        const raw = this.readBraceGroupRaw();
        return parseMathToOmmlInner(raw, this.sz);
      }
      return this.parseAtomCore();
    }

    parseAtomCore() {
      this.skipSpaces();
      if (this.pos >= this.src.length) return '';
      const ch = this.src[this.pos];

      if (ch === '{') {
        const raw = this.readBraceGroupRaw();
        return parseMathToOmmlInner(raw, this.sz);
      }

      if (ch === '\\') {
        return this.parseCommand();
      }

      // Số liên tục: giữ cùng một run <m:r>
      if (/[0-9]/.test(ch)) {
        let num = '';
        while (this.pos < this.src.length && /[0-9]/.test(this.src[this.pos])) {
          num += this.src[this.pos++];
        }
        return makeMathRun(num, this.sz, true);
      }

      // Chữ cái đơn (biến số in nghiêng trong Equation)
      if (/[a-zA-Z]/.test(ch)) {
        this.pos++;
        return makeMathRun(ch, this.sz, false);
      }

      // Dấu trừ toán học chuẩn SGK/MathType (U+2212) thay vì gạch nối ngắn ASCII
      if (ch === '-') {
        this.pos++;
        return makeMathRun('−', this.sz, true);
      }

      // Ký tự tiếng Việt hoặc ký tự thường/dấu toán tử
      this.pos++;
      return makeMathRun(ch, this.sz, true);
    }

    parseCommand() {
      this.pos++; // skip '\'
      if (this.pos >= this.src.length) return '';
      const nextCh = this.src[this.pos];

      // Ký tự thoát không phải chữ cái (\{, \}, \%, \$, \,, \;, \!, \\...)
      if (!/[a-zA-Z]/.test(nextCh)) {
        this.pos++;
        if (SPACE_CMDS[nextCh] !== undefined) return makeMathRun(SPACE_CMDS[nextCh], this.sz, true);
        if (nextCh === '!') return '';
        if (nextCh === '|') return makeMathRun('‖', this.sz, true);
        if (nextCh === '\\') return makeMathRun('; ', this.sz, true);
        return makeMathRun(nextCh, this.sz, true);
      }

      let cmd = '';
      while (this.pos < this.src.length && /[a-zA-Z]/.test(this.src[this.pos])) {
        cmd += this.src[this.pos++];
      }

      if (IGNORE_CMDS.has(cmd)) return '';
      if (SPACE_CMDS[cmd] !== undefined) return makeMathRun(SPACE_CMDS[cmd], this.sz, true);

      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const numRaw = this.readBraceGroupRaw();
        const denRaw = this.readBraceGroupRaw();
        const numXml = ensureNonEmpty(parseMathToOmmlInner(numRaw, this.sz), this.sz);
        const denXml = ensureNonEmpty(parseMathToOmmlInner(denRaw, this.sz), this.sz);
        return `<m:f><m:fPr><m:type m:val="bar"/></m:fPr><m:num>${numXml}</m:num><m:den>${denXml}</m:den></m:f>`;
      }

      if (cmd === 'sqrt') {
        const degRaw = this.readBracketGroupRaw();
        const bodyRaw = this.readBraceGroupRaw();
        const bodyXml = ensureNonEmpty(parseMathToOmmlInner(bodyRaw, this.sz), this.sz);
        if (degRaw !== null && degRaw.trim() !== '') {
          const degXml = ensureNonEmpty(parseMathToOmmlInner(degRaw, this.sz), this.sz);
          return `<m:rad><m:deg>${degXml}</m:deg><m:e>${bodyXml}</m:e></m:rad>`;
        }
        return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${bodyXml}</m:e></m:rad>`;
      }

      if (cmd === 'vec' || cmd === 'overrightarrow') {
        const argRaw = this.readBraceGroupRaw();
        const argXml = ensureNonEmpty(parseMathToOmmlInner(argRaw, this.sz), this.sz);
        return `<m:acc><m:accPr><m:chr m:val="&#x20D7;"/></m:accPr><m:e>${argXml}</m:e></m:acc>`;
      }

      if (cmd === 'widehat' || cmd === 'hat') {
        const argRaw = this.readBraceGroupRaw();
        const argXml = ensureNonEmpty(parseMathToOmmlInner(argRaw, this.sz), this.sz);
        return `<m:acc><m:accPr><m:chr m:val="&#x0302;"/></m:accPr><m:e>${argXml}</m:e></m:acc>`;
      }

      if (cmd === 'overline' || cmd === 'bar') {
        const argRaw = this.readBraceGroupRaw();
        const argXml = ensureNonEmpty(parseMathToOmmlInner(argRaw, this.sz), this.sz);
        return `<m:bar><m:barPr><m:pos m:val="top"/></m:barPr><m:e>${argXml}</m:e></m:bar>`;
      }

      if (cmd === 'underline') {
        const argRaw = this.readBraceGroupRaw();
        const argXml = ensureNonEmpty(parseMathToOmmlInner(argRaw, this.sz), this.sz);
        return `<m:bar><m:barPr><m:pos m:val="bot"/></m:barPr><m:e>${argXml}</m:e></m:bar>`;
      }

      if (cmd === 'mathbb') {
        const raw = this.readBraceGroupRaw().trim();
        const mapped = raw.split('').map(c => MATHBB_MAP[c] || c).join('');
        return makeMathRun(mapped, this.sz, true);
      }

      if (cmd === 'text' || cmd === 'textrm' || cmd === 'mathrm' || cmd === 'textbf' || cmd === 'operatorname' || cmd === 'mbox') {
        const raw = this.readBraceGroupRaw();
        return makeMathRun(raw, this.sz, true);
      }

      if (cmd === 'left') {
        const begDelim = parseDelimiterToken(this.src, this.pos);
        const lr = findLeftRightEnd(this.src, begDelim.nextPos);
        this.pos = lr.nextPos;
        const innerXml = ensureNonEmpty(parseMathToOmmlInner(lr.inner, this.sz), this.sz);
        return `<m:d><m:dPr><m:begChr m:val="${escXml(begDelim.chr)}"/><m:endChr m:val="${escXml(lr.endChr)}"/></m:dPr><m:e>${innerXml}</m:e></m:d>`;
      }

      if (cmd === 'begin') {
        const envName = this.readBraceGroupRaw().trim();
        const envRes = findEnvEnd(this.src, this.pos, envName);
        this.pos = envRes.nextPos;
        return this.buildEnvOmml(envName, envRes.content);
      }

      if (UPRIGHT_FUNCS.has(cmd)) {
        return makeMathRun(cmd, this.sz, true);
      }

      if (SYMBOL_MAP[cmd] !== undefined) {
        return makeMathRun(SYMBOL_MAP[cmd], this.sz, true);
      }

      return makeMathRun(cmd, this.sz, true);
    }

    buildEnvOmml(envName, content) {
      if (envName === 'cases') {
        const rows = splitTopLevelRows(content);
        const eqRows = (rows.length > 0 ? rows : ['']).map(r => {
          const cols = splitTopLevelCols(r);
          const joined = cols.map(c => parseMathToOmmlInner(c, this.sz)).join(makeMathRun('  ', this.sz, true));
          return `<m:e>${ensureNonEmpty(joined, this.sz)}</m:e>`;
        }).join('');
        return `<m:d><m:dPr><m:begChr m:val="{"/><m:endChr m:val=""/></m:dPr><m:e><m:eqArr>${eqRows}</m:eqArr></m:e></m:d>`;
      }

      if (envName === 'array') {
        // Bỏ qua tham số định dạng cột {cc...} nếu có ở đầu content
        let body = content.trim();
        if (body.startsWith('{')) {
          const p = new OmmlParser(body, this.sz);
          p.readBraceGroupRaw();
          body = body.slice(p.pos);
        }
        return this.buildMatrixOmml(body, '', '');
      }
      if (envName === 'pmatrix') return this.buildMatrixOmml(content, '(', ')');
      if (envName === 'bmatrix') return this.buildMatrixOmml(content, '[', ']');
      if (envName === 'vmatrix') return this.buildMatrixOmml(content, '|', '|');
      if (envName === 'aligned' || envName === 'align' || envName === 'align*') {
        const rows = splitTopLevelRows(content);
        const eqRows = (rows.length > 0 ? rows : ['']).map(r => {
          const cols = splitTopLevelCols(r);
          const joined = cols.map(c => parseMathToOmmlInner(c, this.sz)).join('');
          return `<m:e>${ensureNonEmpty(joined, this.sz)}</m:e>`;
        }).join('');
        return `<m:eqArr>${eqRows}</m:eqArr>`;
      }
      return parseMathToOmmlInner(content, this.sz);
    }

    buildMatrixOmml(content, begChr, endChr) {
      const rows = splitTopLevelRows(content)
        .map(r => r
          .replace(/\\(?:hline|toprule|midrule|bottomrule|hdashline)\b/g, '')
          .replace(/\\(?:cline|cmidrule(?:\([^)]*\))?)\s*\{[^{}]*\}/g, '')
          .replace(/\\noalign\s*\{[^{}]*\}/g, '')
          .trim())
        .filter(r => r !== '');
      const mrXml = (rows.length > 0 ? rows : ['']).map(r => {
        const cols = splitTopLevelCols(r);
        return `<m:mr>${cols.map(c => `<m:e>${ensureNonEmpty(parseMathToOmmlInner(c, this.sz), this.sz)}</m:e>`).join('')}</m:mr>`;
      }).join('');
      const mat = `<m:m>${mrXml}</m:m>`;
      if (begChr || endChr) {
        return `<m:d><m:dPr><m:begChr m:val="${escXml(begChr)}"/><m:endChr m:val="${escXml(endChr)}"/></m:dPr><m:e>${mat}</m:e></m:d>`;
      }
      return mat;
    }

    peekLimitModifier() {
      const saved = this.pos;
      this.skipSpaces();
      const rest = this.src.slice(this.pos);
      const m = rest.match(/^\\(limits|nolimits)(?![a-zA-Z])/);
      if (m) {
        this.pos += m[0].length;
        return m[1];
      }
      this.pos = saved;
      return null;
    }

    parseNaryBody() {
      const pieces = [];
      while (this.pos < this.src.length) {
        const saved = this.pos;
        this.skipSpaces();
        if (this.pos >= this.src.length) break;
        const rest = this.src.slice(this.pos);
        // Dừng phần biểu thức dưới dấu tích phân / tổng khi gặp dấu quan hệ hoặc dấu tách mệnh đề
        if (/^(?:[=<>,;]|\\(?:le|leq|leqslant|ge|geq|geqslant|ne|neq|approx|equiv|Rightarrow|Leftrightarrow|Leftarrow)\b)/.test(rest)) {
          this.pos = saved;
          break;
        }
        const before = this.pos;
        const piece = this.parseAtomWithScripts();
        if (piece) pieces.push(piece);
        if (this.pos === before) {
          this.pos++;
        }
      }
      return ensureNonEmpty(pieces.join(''), this.sz);
    }

    parseAtomWithScripts() {
      const baseXml = this.parseAtomCore();
      if (!baseXml) return '';

      let subRaw = null;
      let supRaw = null;
      const isLimOp = /<m:t xml:space="preserve">(?:lim|max|min|sup|inf)<\/m:t>/.test(baseXml);
      const naryMatch = baseXml.match(/<m:t xml:space="preserve">(∫|∬|∑|∏)<\/m:t>/);
      const naryChr = naryMatch ? naryMatch[1] : null;
      let explicitLimMod = null;

      while (true) {
        const saved = this.pos;
        this.skipSpaces();
        if (this.pos >= this.src.length) {
          this.pos = saved;
          break;
        }
        const mod = this.peekLimitModifier();
        if (mod) {
          explicitLimMod = mod;
          continue;
        }
        const ch = this.src[this.pos];
        if (ch === '_' && subRaw === null) {
          this.pos++;
          subRaw = this.readBraceGroupRaw();
        } else if (ch === '^' && supRaw === null) {
          this.pos++;
          supRaw = this.readBraceGroupRaw();
        } else {
          this.pos = saved;
          break;
        }
      }

      // Toán tử tích phân / tổng / tích chuẩn OOXML <m:nary> (hiển thị chuẩn SGK & MathType)
      if (naryChr && (subRaw !== null || supRaw !== null)) {
        const subXml = subRaw !== null ? ensureNonEmpty(parseMathToOmmlInner(subRaw, this.sz), this.sz) : '';
        const supXml = supRaw !== null ? ensureNonEmpty(parseMathToOmmlInner(supRaw, this.sz), this.sz) : '';
        const isUndOvr = explicitLimMod === 'limits' || (explicitLimMod !== 'nolimits' && (naryChr === '∑' || naryChr === '∏'));
        const limLoc = isUndOvr ? 'undOvr' : 'subSup';
        const subHide = subRaw === null ? '<m:subHide m:val="1"/>' : '';
        const supHide = supRaw === null ? '<m:supHide m:val="1"/>' : '';
        const bodyXml = this.parseNaryBody();
        return `<m:nary><m:naryPr><m:chr m:val="${naryChr}"/><m:limLoc m:val="${limLoc}"/><m:grow m:val="1"/>${subHide}${supHide}</m:naryPr><m:sub>${subXml}</m:sub><m:sup>${supXml}</m:sup><m:e>${bodyXml}</m:e></m:nary>`;
      }

      if (subRaw === null && supRaw === null) return baseXml;

      const safeBase = ensureNonEmpty(baseXml, this.sz);
      const subXml = subRaw !== null ? ensureNonEmpty(parseMathToOmmlInner(subRaw, this.sz), this.sz) : null;
      const supXml = supRaw !== null ? ensureNonEmpty(parseMathToOmmlInner(supRaw, this.sz), this.sz) : null;

      if (isLimOp && subXml && !supXml && explicitLimMod !== 'nolimits') {
        return `<m:limLow><m:e>${safeBase}</m:e><m:lim>${subXml}</m:lim></m:limLow>`;
      }
      if (subXml && supXml) {
        return `<m:sSubSup><m:e>${safeBase}</m:e><m:sub>${subXml}</m:sub><m:sup>${supXml}</m:sup></m:sSubSup>`;
      }
      if (supXml) {
        return `<m:sSup><m:e>${safeBase}</m:e><m:sup>${supXml}</m:sup></m:sSup>`;
      }
      return `<m:sSub><m:e>${safeBase}</m:e><m:sub>${subXml}</m:sub></m:sSub>`;
    }

    parseSequence() {
      const out = [];
      while (this.pos < this.src.length) {
        const before = this.pos;
        const piece = this.parseAtomWithScripts();
        if (piece) out.push(piece);
        if (this.pos === before) {
          this.pos++;
        }
      }
      return out.join('');
    }
  }

  function repairLatexInput(str) {
    if (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.repairCorruptedLatex === 'function') {
      return ExamApp.MathRenderer.repairCorruptedLatex(str);
    }
    return String(str === null || str === undefined ? '' : str)
      .replace(/\u000C([a-zA-Z])/g, '\\f$1')
      .replace(/\u0008([a-zA-Z])/g, '\\b$1')
      .replace(/\u0009(extbf|extit|extrm|ext|imes|heta|riangle|abular|oprule|ilde|an|au|op|iny|o\b)/g, '\\t$1')
      .replace(/\u000D(ightarrow|ight|angle|ceil|floor|ho|ule|ef|m\b)/g, '\\r$1');
  }

  function latexToOmml(latexExpr, szHalfPt) {
    const sz = szHalfPt || 24;
    const fixed = repairLatexInput(String(latexExpr || '').trim());
    const inner = ensureNonEmpty(parseMathToOmmlInner(fixed, sz), sz);
    return `<m:oMath>${inner}</m:oMath>`;
  }

  function makeTextRuns(text, opts) {
    const o = opts || {};
    const decoded = decodeHtmlEntities(text);
    if (decoded === '') return '';
    const lines = decoded.split('\n');
    return lines.map((line, idx) => {
      const br = idx > 0 ? '<w:br/>' : '';
      // Hỗ trợ **chữ in đậm** trong văn bản Word
      const chunks = line.split(/(\*\*[^*\n]{1,120}\*\*)/g);
      return chunks.map((chunk, ci) => {
        if (!chunk) return '';
        const isStrong = chunk.startsWith('**') && chunk.endsWith('**') && chunk.length > 4;
        const innerTxt = isStrong ? chunk.slice(2, -2) : chunk;
        const wRPr = makeWRPr(Object.assign({}, o, { bold: Boolean(o.bold || isStrong) }));
        const brTag = ci === 0 ? br : '';
        return `<w:r>${wRPr}${brTag}<w:t xml:space="preserve">${escXml(innerTxt)}</w:t></w:r>`;
      }).join('');
    }).join('');
  }

  // Tách chuỗi hỗn hợp Văn bản + $LaTeX$ / $$LaTeX$$ -> chuỗi XML chứa <w:r> và <m:oMath> (hoặc $LaTeX$ chuẩn MathType Toggle TeX)
  function textToWordRunsXml(rawText, opts) {
    const o = opts || {};
    const sz = o.szHalfPt || 24;
    const mode = o.formulaMode || (ExamApp.Store && ExamApp.Store.getState && ExamApp.Store.getState().settings && ExamApp.Store.getState().settings.wordFormulaMode) || 'omml';
    let src = repairLatexInput(rawText === null || rawText === undefined ? '' : String(rawText));
    if (!src) return `<w:r>${makeWRPr(o)}<w:t xml:space="preserve"></w:t></w:r>`;

    // Đồng bộ chuẩn hóa SGK: nếu còn lệnh LaTeX trần ngoài $...$ thì bọc lại, và luôn giữ khoảng trắng quanh công thức
    if (ExamApp.MathRenderer) {
      const bareRe = /\\(?:sin|cos|tan|cot|log|ln|lim|int|sum|frac|dfrac|tfrac|sqrt|overrightarrow|overleftarrow|vec|widehat|overline|angle|mathbb|mathrm|text|le|leq|ge|geq|ne|neq|pm|mp|infty|in|notin|subset|subseteq|cap|cup|emptyset|varnothing|perp|parallel|approx|equiv|Rightarrow|Leftrightarrow|rightarrow|to|alpha|beta|gamma|delta|Delta|pi|theta|varphi|omega|sigma|circ|times|cdot|left|right)\b/;
      const hasBareOutside = src
        .split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)
        .some((tok, idx) => idx % 2 === 0 && bareRe.test(tok));
      if (hasBareOutside && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function') {
        src = ExamApp.MathRenderer.normalizeSgkMathText(src);
      }
      if (typeof ExamApp.MathRenderer.ensureMathSpacing === 'function') {
        src = ExamApp.MathRenderer.ensureMathSpacing(src);
      }
    }

    if (mode === 'mathtype_tex') {
      return makeTextRuns(src, o) || `<w:r>${makeWRPr(o)}<w:t xml:space="preserve"></w:t></w:r>`;
    }

    const out = [];
    let textBuf = '';
    let i = 0;

    const flushText = () => {
      if (textBuf !== '') {
        out.push(makeTextRuns(textBuf, o));
        textBuf = '';
      }
    };

    while (i < src.length) {
      if (src[i] === '\\' && src[i + 1] === '$') {
        textBuf += '$';
        i += 2;
        continue;
      }
      if (src[i] === '$' && src[i + 1] === '$') {
        const endIdx = src.indexOf('$$', i + 2);
        if (endIdx !== -1) {
          flushText();
          const expr = src.slice(i + 2, endIdx);
          out.push(latexToOmml(expr, sz));
          i = endIdx + 2;
          continue;
        }
      }
      if (src[i] === '$') {
        let endIdx = -1;
        let j = i + 1;
        while (j < src.length) {
          if (src[j] === '\\' && src[j + 1] === '$') {
            j += 2;
            continue;
          }
          if (src[j] === '\n') break;
          if (src[j] === '$') {
            endIdx = j;
            break;
          }
          j++;
        }
        if (endIdx !== -1 && endIdx > i + 1) {
          flushText();
          const expr = src.slice(i + 1, endIdx);
          out.push(latexToOmml(expr, sz));
          i = endIdx + 1;
          continue;
        }
      }
      textBuf += src[i];
      i++;
    }
    flushText();

    if (out.length === 0) {
      return `<w:r>${makeWRPr(o)}<w:t xml:space="preserve"></w:t></w:r>`;
    }
    return out.join('');
  }

  ExamApp.OmmlMath = {
    latexToOmml,
    textToWordRunsXml
  };
})();
