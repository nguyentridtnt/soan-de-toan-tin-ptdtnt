window.ExamApp = window.ExamApp || {};

(function () {
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Tô màu cú pháp Pure JS gọn nhẹ cho Python, HTML, CSS, SQL, C++
  function highlightCode(code, lang) {
    const l = (lang || 'python').toLowerCase();
    let esc = escapeHtml(code);

    if (l === 'html' || l === 'xml') {
      esc = esc.replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tok-cmt">$1</span>');
      esc = esc.replace(/(&lt;\/?[a-zA-Z0-9-]+)([^&]*?)(&gt;)/g, function (_, open, attrs, close) {
        const coloredAttrs = attrs.replace(/(".*?")/g, '<span class="tok-str">$1</span>');
        return `<span class="tok-tag">${open}</span>${coloredAttrs}<span class="tok-tag">${close}</span>`;
      });
      return esc;
    }

    if (l === 'sql') {
      esc = esc.replace(/(--[^\n]*)/g, '<span class="tok-cmt">$1</span>');
      esc = esc.replace(/('[^']*')/g, '<span class="tok-str">$1</span>');
      esc = esc.replace(/\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|PRIMARY|KEY|FOREIGN|REFERENCES|JOIN|INNER|LEFT|RIGHT|ON|GROUP|BY|ORDER|ASC|DESC|HAVING|COUNT|SUM|AVG|MAX|MIN|INT|VARCHAR|DATE|FLOAT|AND|OR|NOT|NULL|AS|DISTINCT)\b/gi, '<span class="tok-kw">$1</span>');
      esc = esc.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
      return esc;
    }

    // Python / C++ / Pseudocode
    const strings = [];
    esc = esc.replace(/(".*?"|'.*?')/g, function (m) {
      strings.push(`<span class="tok-str">${m}</span>`);
      return `__STR_${strings.length - 1}__`;
    });
    const comments = [];
    esc = esc.replace(/(#[^\n]*|\/\/[^\n]*)/g, function (m) {
      comments.push(`<span class="tok-cmt">${m}</span>`);
      return `__CMT_${comments.length - 1}__`;
    });

    esc = esc.replace(/\b(def|return|if|elif|else|for|while|in|range|import|from|as|True|False|None|and|or|not|print|input|int|float|str|len|append|break|continue|class|void|using|namespace|cout|cin|include)\b/g, '<span class="tok-kw">$1</span>');
    esc = esc.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="tok-num">$1</span>');

    esc = esc.replace(/__CMT_(\d+)__/g, (_, i) => comments[Number(i)]);
    esc = esc.replace(/__STR_(\d+)__/g, (_, i) => strings[Number(i)]);
    return esc;
  }

  function expandChemCeHtml(ceExpr) {
    let c = escapeHtml(String(ceExpr || '').trim());
    c = c
      .replace(/&lt;=&gt;\[([^\]]*)\]\[([^\]]*)\]/g, ' <span style="display:inline-flex;flex-direction:column;align-items:center;font-size:0.78em;vertical-align:middle;line-height:1;"><span>$1</span><span>⇌</span><span>$2</span></span> ')
      .replace(/&lt;=&gt;\[([^\]]*)\]/g, ' <span style="display:inline-flex;flex-direction:column;align-items:center;font-size:0.78em;vertical-align:middle;line-height:1;"><span>$1</span><span>⇌</span></span> ')
      .replace(/&lt;=&gt;/g, ' ⇌ ')
      .replace(/&lt;-&gt;/g, ' ↔ ')
      .replace(/-&gt;\[([^\]]*)\]\[([^\]]*)\]/g, ' <span style="display:inline-flex;flex-direction:column;align-items:center;font-size:0.78em;vertical-align:middle;line-height:1;"><span>$1</span><span>→</span><span>$2</span></span> ')
      .replace(/-&gt;\[([^\]]*)\]/g, ' <span style="display:inline-flex;flex-direction:column;align-items:center;font-size:0.78em;vertical-align:middle;line-height:1;"><span>$1</span><span>→</span></span> ')
      .replace(/-&gt;/g, ' → ')
      .replace(/\s+\^(?=\s|$|,|\.)/g, '↑')
      .replace(/\s+v(?=\s|$|,|\.)/g, '↓')
      .replace(/\^\\(?:circ|degree)\b|\^\{\\(?:circ|degree)\}/g, '°')
      .replace(/\\(?:circ|degree)\b/g, '°')
      .replace(/\\(?:text|mathrm)\{([^{}]*)\}/g, '$1');
    // Đồng vị hạt nhân đầu công thức trong \ce{^{14}_{6}C}
    c = c.replace(/(^|\s)\^\{([^{}]+)\}_\{([^{}]+)\}/g, '$1<span style="display:inline-flex;flex-direction:column;font-size:0.72em;line-height:1;vertical-align:middle;text-align:right;margin-right:1px;"><span>$2</span><span>$3</span></span>');
    c = c.replace(/(^|\s)_\{([^{}]+)\}\^\{([^{}]+)\}/g, '$1<span style="display:inline-flex;flex-direction:column;font-size:0.72em;line-height:1;vertical-align:middle;text-align:right;margin-right:1px;"><span>$3</span><span>$2</span></span>');
    c = c.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>').replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>');
    c = c.replace(/\^([0-9]*[+-])/g, '<sup>$1</sup>');
    c = c.replace(/([A-Za-z)\]])(\d+)/g, '$1<sub>$2</sub>');
    return `<span style="font-style:normal;">${c}</span>`;
  }

  // Fallback chuyển LaTeX cơ bản sang HTML đẹp khi máy hoàn toàn offline (không load được KaTeX CDN)
  function fallbackLatexToHtml(tex) {
    const ceHolders = [];
    let raw = String(tex || '')
      .replace(/\\(?:displaystyle|textstyle|limits|nolimits)(?![a-zA-Z])/g, '')
      .replace(/\\dfrac(?![a-zA-Z])/g, '\\frac')
      .replace(/\\tfrac(?![a-zA-Z])/g, '\\frac')
      .replace(/\\ce\s*\{((?:[^{}]|\{[^{}]*\})+)\}/g, (_, inner) => {
        const idx = ceHolders.length;
        ceHolders.push(expandChemCeHtml(inner));
        return `@@CEHOLD${idx}@@`;
      })
      .trim();
    let s = escapeHtml(raw);
    const NB = '(?![a-zA-Z])';
    const map = {
      [`\\\\le${NB}|\\\\leq${NB}|\\\\leqslant${NB}`]: '≤', [`\\\\ge${NB}|\\\\geq${NB}|\\\\geqslant${NB}`]: '≥',
      [`\\\\ne${NB}|\\\\neq${NB}`]: '≠', [`\\\\approx${NB}`]: '≈', [`\\\\equiv${NB}`]: '≡', [`\\\\pm${NB}`]: '±', [`\\\\mp${NB}`]: '∓',
      [`\\\\times${NB}`]: '×', [`\\\\cdot${NB}`]: '·', [`\\\\div${NB}`]: '÷', [`\\\\infty${NB}`]: '∞',
      [`\\\\in${NB}`]: '∈', [`\\\\notin${NB}`]: '∉', [`\\\\subset${NB}`]: '⊂', [`\\\\subseteq${NB}`]: '⊆',
      [`\\\\cup${NB}`]: '∪', [`\\\\cap${NB}`]: '∩', [`\\\\emptyset${NB}|\\\\varnothing${NB}`]: '∅',
      [`\\\\forall${NB}`]: '∀', [`\\\\exists${NB}`]: '∃',
      [`\\\\rightleftharpoons${NB}|\\\\leftrightharpoons${NB}`]: '⇌',
      [`\\\\Longrightarrow${NB}|\\\\Rightarrow${NB}`]: '⇒', [`\\\\Longleftrightarrow${NB}|\\\\Leftrightarrow${NB}`]: '⇔',
      [`\\\\longrightarrow${NB}|\\\\rightarrow${NB}|\\\\to${NB}`]: '→', [`\\\\longleftarrow${NB}|\\\\leftarrow${NB}`]: '←',
      [`\\\\uparrow${NB}`]: '↑', [`\\\\downarrow${NB}`]: '↓', [`\\\\circ${NB}|\\\\degree${NB}`]: '°',
      [`\\\\alpha${NB}`]: 'α', [`\\\\beta${NB}`]: 'β', [`\\\\gamma${NB}`]: 'γ', [`\\\\delta${NB}`]: 'δ', [`\\\\Delta${NB}`]: 'Δ',
      [`\\\\varepsilon${NB}|\\\\epsilon${NB}`]: 'ε', [`\\\\lambda${NB}`]: 'λ', [`\\\\mu${NB}`]: 'μ', [`\\\\rho${NB}`]: 'ρ',
      [`\\\\eta${NB}`]: 'η', [`\\\\tau${NB}`]: 'τ', [`\\\\pi${NB}`]: 'π', [`\\\\theta${NB}`]: 'θ', [`\\\\varphi${NB}|\\\\phi${NB}`]: 'φ',
      [`\\\\omega${NB}`]: 'ω', [`\\\\Omega${NB}|\\\\ohm${NB}`]: 'Ω', [`\\\\Phi${NB}`]: 'Φ', [`\\\\sigma${NB}`]: 'σ',
      '\\\\mathbb\\{R\\}': 'ℝ', '\\\\mathbb\\{N\\}': 'ℕ', '\\\\mathbb\\{Z\\}': 'ℤ', '\\\\mathbb\\{Q\\}': 'ℚ',
      [`\\\\int${NB}`]: '∫', [`\\\\sum${NB}`]: '∑', [`\\\\prod${NB}`]: '∏', [`\\\\lim${NB}`]: 'lim',
      [`\\\\sin${NB}`]: 'sin', [`\\\\cos${NB}`]: 'cos', [`\\\\tan${NB}`]: 'tan', [`\\\\cot${NB}`]: 'cot',
      [`\\\\log${NB}`]: 'log', [`\\\\ln${NB}`]: 'ln', [`\\\\perp${NB}`]: '⊥',
      [`\\\\parallel${NB}`]: '∥', '\\\\widehat\\{([^{}]+)\\}': '∠$1', [`\\\\angle${NB}`]: '∠',
      '\\\\vec\\{([^{}]+)\\}': '<span style="text-decoration:overline;">$1</span>⃗',
      '\\\\overrightarrow\\{([^{}]+)\\}': '<span style="text-decoration:overline;">$1</span>⃗',
      '\\\\overline\\{([^{}]+)\\}': '<span style="text-decoration:overline;">$1</span>',
      '\\\\(?:text|mathrm|textrm|textbf)\\{([^{}]*)\\}': '<span style="font-style:normal;">$1</span>',
      '\\\\xrightarrow(?:\\[[^\\]]*\\])?\\{([^{}]*)\\}': ' <span style="font-style:normal;font-size:0.85em;">—($1)→</span> ',
      '\\\\sqrt\\{([^{}]+)\\}': '√($1)',
      '\\{\\s*,\\s*\\}': ','
    };
    for (const [k, v] of Object.entries(map)) {
      s = s.replace(new RegExp(k, 'g'), v);
    }
    // Phân số đơn giản \frac{a}{b}
    for (let i = 0; i < 3; i++) {
      s = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '<span style="display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:0.88em;line-height:1.1;margin:0 2px;"><span style="border-bottom:1px solid currentColor;padding:0 2px;">$1</span><span style="padding:0 2px;">$2</span></span>');
    }
    // Đồng vị hạt nhân {}^{A}_{Z}X hoặc ^{A}_{Z}X
    s = s.replace(/(?:\{\})?\^\{([^{}]+)\}_\{([^{}]+)\}/g, '<span style="display:inline-flex;flex-direction:column;font-size:0.72em;line-height:1;vertical-align:middle;text-align:right;margin-right:1px;"><span>$1</span><span>$2</span></span>');
    s = s.replace(/(?:\{\})?_\{([^{}]+)\}\^\{([^{}]+)\}/g, '<span style="display:inline-flex;flex-direction:column;font-size:0.72em;line-height:1;vertical-align:middle;text-align:right;margin-right:1px;"><span>$2</span><span>$1</span></span>');
    s = s.replace(/\^\{([^{}]+)\}/g, '<sup>$1</sup>').replace(/\^([a-zA-Z0-9°])/g, '<sup>$1</sup>');
    s = s.replace(/_\{([^{}]+)\}/g, '<sub>$1</sub>').replace(/_([a-zA-Z0-9])/g, '<sub>$1</sub>');
    s = s.replace(/\\left\(/g, '(').replace(/\\right\)/g, ')').replace(/\\left\[/g, '[').replace(/\\right\]/g, ']');
    s = s.replace(/\\[,;:! ]/g, ' ').replace(/\\\{/g, '{').replace(/\\\}/g, '}');
    s = s.replace(/@@CEHOLD(\d+)@@/g, (_, i) => ceHolders[Number(i)] || '');
    return `<span class="math-fallback" style="font-family:'Times New Roman',serif;font-style:italic;">${s}</span>`;
  }

  // Tự động sửa các lỗi cặp dấu $ / $$ bị lệch, lồng nhau hoặc mở $$ mà quên đóng (rất hay gặp khi AI sinh lời giải nhiều dòng)
  function repairMismatchedMathDelimiters(str) {
    if (str === null || str === undefined) return '';
    let s = String(str);
    if (!s.includes('$')) return s;

    const codeSegs = s.split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
    const fixSeg = (seg) => {
      if (!seg || !seg.includes('$')) return seg;
      let t = seg;

      // 1. Sửa khối $$...$$ có lỡ đóng bằng 1 dấu $ ngay trước chữ tiếng Việt hoặc xuống dòng:
      // VD: $$x^2 - 4x + 3 = 0 \Leftrightarrow ... \right.$Diện tích... -> $$...$$\nDiện tích...
      t = t.replace(/\$\$([^\n$]+?\\(?:right\.|right\)|right\]|right\}|end\{[a-zA-Z*]+\}|dx|dy|dt))\$(?!\$)/g, '$$$$$1$$$$\n');

      // 2. Xử lý từng dòng có lỗi cặp $$ / $ bị lệch
      const lines = t.split('\n');
      let inDisplayBlock = false;
      const fixedLines = [];
      for (let i = 0; i < lines.length; i++) {
        let ln = lines[i];
        const trimmed = ln.trim();

        // Dòng chỉ có $$ thuần túy -> mở/đóng khối display
        if (trimmed === '$$') {
          inDisplayBlock = !inDisplayBlock;
          fixedLines.push('$$');
          continue;
        }

        if (inDisplayBlock) {
          // Đang ở trong khối $$ nhiều dòng: nếu gặp chữ tiếng Việt dài (không nằm trong \text{}) mà chưa đóng $$ -> tự chèn $$ đóng trước dòng đó
          const hasVnSentence = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ]{1,}/.test(trimmed)
            && !/\\text\s*\{|\\mbox\s*\{/.test(trimmed)
            && !trimmed.includes('$$');
          if (hasVnSentence && !/^\\/.test(trimmed)) {
            fixedLines.push('$$');
            inDisplayBlock = false;
            // Rơi xuống xử lý dòng hiện tại như dòng văn bản bình thường
          } else {
            if (trimmed.endsWith('$$')) {
              const innerPart = trimmed.slice(0, -2).replace(/(^|[^\\])\$/g, '$1');
              fixedLines.push(innerPart + '$$');
              inDisplayBlock = false;
            } else {
              // Xóa mọi dấu $ đơn lồng nhầm bên trong khối $$
              fixedLines.push(ln.replace(/(^|[^\\])\$/g, '$1'));
            }
            continue;
          }
        }

        // Dòng bắt đầu bằng $$ (công thức hiển thị 1 dòng)
        if (/^\s*\$\$/.test(ln)) {
          const afterOpen = ln.replace(/^\s*\$\$/, '');
          const closeIdx = afterOpen.indexOf('$$');
          if (closeIdx >= 0) {
            const inner = afterOpen.slice(0, closeIdx).replace(/(^|[^\\])\$/g, '$1').trim();
            const rest = afterOpen.slice(closeIdx + 2);
            fixedLines.push(`$$${inner}$$` + (rest.trim() ? '\n' + rest.trimStart() : ''));
            continue;
          }
          // Không có $$ đóng trên dòng: kiểm tra có phải dòng công thức 1 dòng quên đóng $$ (hoặc đóng nhầm bằng 1 dấu $)
          const isMultiEnvStart = /\\begin\s*\{(?:aligned|align\*?|cases|array|pmatrix|bmatrix|vmatrix)\}/.test(afterOpen)
            && !/\\end\s*\{(?:aligned|align\*?|cases|array|pmatrix|bmatrix|vmatrix)\}/.test(afterOpen);
          if (isMultiEnvStart) {
            inDisplayBlock = true;
            fixedLines.push('$$' + afterOpen.replace(/(^|[^\\])\$/g, '$1'));
            continue;
          }
          // Gỡ mọi dấu $ lồng bên trong rồi đóng $$ gọn ở cuối dòng
          const cleanedInner = afterOpen.replace(/\$\s*$/, '').replace(/(^|[^\\])\$/g, '$1').trim();
          fixedLines.push(cleanedInner ? `$$${cleanedInner}$$` : '$$');
          continue;
        }

        // Dòng kết thúc bằng $$ nhưng chỉ mở bằng 1 dấu $ -> chuẩn hóa thành $$...$$
        if (/^\s*\$(?!\$)[^$\n]+\$\$\s*$/.test(ln)) {
          const inner = trimmed.slice(1, -2).trim();
          fixedLines.push(`$$${inner}$$`);
          continue;
        }

        // Nếu trên cùng 1 dòng có lỗi mở $$ nhưng đóng bằng 1 dấu $ (VD: "Tính $$\int_0^1 x\,dx$ và $$f(x)$") -> chuẩn hóa thành $...$
        if (ln.includes('$$')) {
          ln = ln.replace(/\$\$([^$\n]+?)\$(?!\$)(?=\s|$|[.,;:!?)\]])/g, (_, inner) => `$${inner.trim()}$`);
        }

        // Dòng chứa $$...$$ xen kẽ với chữ trên cùng 1 dòng: gỡ mọi $ đơn lồng bên trong $$...$$
        if (ln.includes('$$')) {
          ln = ln.replace(/\$\$([^$]*(?:\$(?!\$)[^$]*)*)\$\$/g, (_, inner) => `$$${inner.replace(/(^|[^\\])\$/g, '$1').trim()}$$`);
        }

        // Sửa lỗi chữ tiếng Việt bị lệch $ kiểu "Trên$ đoạn[1; 3]$,$ ta cóx^2 - 4x + 3 \le 0$"
        ln = ln.replace(/([A-Za-zÀ-ỹ]+)\$\s*([a-zA-ZÀ-ỹ\s]{1,20}?)\s*(\[[^\]\n]+\]|\([^)\n]+\))\$\s*([.,;:])?\s*\$/g, (_, w1, w2, brk, punc) => {
          return `${w1} ${w2.trim()} $${brk}$${punc || ''} $`;
        });
        ln = ln.replace(/\$([^$\n]*)\$/g, (full, inner) => {
          // Nếu mở đầu bên trong $...$ là chữ tiếng Việt thuần (VD: "$ ta có x^2 - 4x + 3 \le 0$" hoặc "$ đoạn [1; 3]$")
          const mVnPrefix = inner.match(/^(\s*(?:[A-Za-zÀ-ỹ]+\s+){0,3}[A-Za-zÀ-ỹ]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ][A-Za-zÀ-ỹ]*)\s*([(\[\\a-zA-Z0-9].*)$/);
          if (mVnPrefix && !/\\text\s*\{|\\begin\s*\{/.test(inner)) {
            const vnPart = mVnPrefix[1].trim();
            const mathPart = mVnPrefix[2].trim();
            if (vnPart && mathPart) return ` ${vnPart} $${mathPart}$`;
          }
          return full;
        });

        // Kiểm tra lẻ dấu $ trên dòng văn bản thường (bỏ qua $$...$$)
        const withoutDisp = ln.replace(/\$\$[\s\S]*?\$\$/g, '');
        const singleDollars = withoutDisp.match(/(^|[^\\])\$/g);
        if (singleDollars && singleDollars.length % 2 === 1) {
          // Nếu kết thúc bằng công thức trần sau dấu $ cuối cùng mà quên đóng $ -> tự đóng $ trước dấu câu cuối
          if (/\$[^$\n]+$/.test(ln) && !/\$\s*$/.test(ln)) {
            ln = ln.replace(/([.,;:?!]?)\s*$/, '$$$1');
          } else {
            // Dấu $ lẻ đứng trơ ở cuối dòng (VD: "Vậy diện tích $") -> gỡ bỏ dấu $ thừa
            ln = ln.replace(/\s*\$\s*$/, '');
          }
        }

        fixedLines.push(ln);
      }

      if (inDisplayBlock) {
        fixedLines.push('$$');
      }
      return fixedLines.join('\n');
    };

    return codeSegs.map((seg, idx) => (idx % 2 === 1 ? seg : fixSeg(seg))).join('');
  }

  function repairCorruptedLatex(str) {
    if (str === null || str === undefined) return '';
    let s = String(str);
    // Phục hồi các lệnh LaTeX bị nuốt dấu '\' thành kí tự điều khiển (\f=0x0C, \b=0x08, \t=0x09, \r=0x0D)
    s = s.replace(/\u000C([a-zA-Z])/g, '\\f$1');
    s = s.replace(/\u0008([a-zA-Z])/g, '\\b$1');
    s = s.replace(/\u0009(extbf|extit|extrm|ext|imes|heta|riangle|abular|oprule|ilde|an|au|op|iny|o\b)/g, '\\t$1');
    s = s.replace(/\u000D(ightarrow|ight|angle|ceil|floor|ho|ule|ef|m\b)/g, '\\r$1');
    s = repairMismatchedMathDelimiters(s);

    const fixInsideMath = (expr) => String(expr || '')
      .replace(/(^|[^\\a-zA-Z])rac\{/g, '$1\\frac{')
      .replace(/(^|[^\\a-zA-Z])frac\{/g, '$1\\frac{')
      .replace(/(^|[^\\a-zA-Z])dfrac\{/g, '$1\\dfrac{')
      .replace(/(^|[^\\a-zA-Z])sqrt(\{|\[)/g, '$1\\sqrt$2')
      .replace(/(^|[^\\a-zA-Z])overrightarrow\{/g, '$1\\overrightarrow{')
      .replace(/(^|[^\\a-zA-Z])widehat\{/g, '$1\\widehat{')
      .replace(/(^|[^\\a-zA-Z])mathbb\{/g, '$1\\mathbb{')
      .replace(/(^|[^\\a-zA-Z])ext\{/g, '$1\\text{')
      .replace(/(^|[^\\a-zA-Z])egin\{(array|tabular|tabularx|cases|pmatrix|bmatrix|vmatrix|aligned|align\*?)\}/g, '$1\\begin{$2}')
      .replace(/(^|[^\\a-zA-Z])nd\{(array|tabular|tabularx|cases|pmatrix|bmatrix|vmatrix|aligned|align\*?)\}/g, '$1\\end{$2}')
      // Sửa các macro không được KaTeX hỗ trợ (\bvec, \bvecb, \vecb, \tg, \cotg, \dint, \heva, \hoac...)
      .replace(/\\bvec\s*\{([^{}]+)\}/g, (_, inner) => {
        const lettersOnly = inner.replace(/[^A-Za-z]/g, '');
        return (lettersOnly.length >= 2 || /^[A-Z]/.test(inner.trim())) ? `\\overrightarrow{${inner}}` : `\\vec{${inner}}`;
      })
      .replace(/\\bvec\s+([A-Za-z])(?![a-zA-Z])/g, '\\vec{$1}')
      .replace(/\\bvec([a-z])(?![a-zA-Z])/g, '\\vec{$1}')
      .replace(/\\bvec([A-Z][A-Z0-9']*)(?![a-zA-Z])/g, (_, v) => (v.length >= 2 ? `\\overrightarrow{${v}}` : `\\vec{${v}}`))
      .replace(/\\vec([a-z])(?![a-zA-Z])/g, '\\vec{$1}')
      .replace(/\\vec([A-Z][A-Z0-9']+)(?![a-zA-Z])/g, '\\overrightarrow{$1}')
      .replace(/\\overrightarrow([A-Z][A-Z0-9']+)(?![a-zA-Z])/g, '\\overrightarrow{$1}')
      .replace(/\\widehat([A-Z][A-Z0-9']{2,})(?![a-zA-Z])/g, '\\widehat{$1}')
      .replace(/\\mathbb([RNZQC])(?![a-zA-Z])/g, '\\mathbb{$1}')
      .replace(/\\dint(?![a-zA-Z])/g, '\\displaystyle\\int')
      .replace(/\\dsum(?![a-zA-Z])/g, '\\displaystyle\\sum')
      .replace(/\\dlim(?![a-zA-Z])/g, '\\displaystyle\\lim')
      .replace(/\\arccotg(?![a-zA-Z])/g, '\\operatorname{arccot}')
      .replace(/\\arctg(?![a-zA-Z])/g, '\\arctan')
      .replace(/\\cotg(?![a-zA-Z])/g, '\\cot')
      .replace(/\\tg(?![a-zA-Z])/g, '\\tan')
      .replace(/\\heva\s*\{([\s\S]*?)\}/g, '\\begin{cases}$1\\end{cases}')
      .replace(/\\hoac\s*\{([\s\S]*?)\}/g, '\\left[\\begin{aligned}$1\\end{aligned}\\right.');

    // Tách chữ tiếng Việt trần bị dính trong $...$ (ngoài \text{...}) để không mất khoảng trắng
    const splitVnWordsInMath = (tex) => {
      if (!tex || /\\begin\s*\{|\\text\s*\{/.test(tex)) return `$${tex}$`;
      const mLead = tex.match(/^([a-zA-ZÀ-ỹ\s]{2,}?[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ][a-zA-ZÀ-ỹ\s]*)\s+([a-zA-Z\\({\[].*)$/);
      let lead = '';
      let core = tex;
      if (mLead && mLead[1].trim().length >= 2) {
        lead = mLead[1].trim() + ' ';
        core = mLead[2].trim();
      }
      const mTrail = core.match(/^(.*?)\s+([a-zA-ZÀ-ỹ\s]*[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ][a-zA-ZÀ-ỹ\s]{1,})$/);
      let trail = '';
      if (mTrail && mTrail[2].trim().length >= 2) {
        core = mTrail[1].trim();
        trail = ' ' + mTrail[2].trim();
      }
      return `${lead}$${core}$${trail}`;
    };

    // Tách 1 lần duy nhất ($$...$$ trước, $...$ sau) để tuyệt đối không làm lệch biên $$...$$
    const parts = s.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
    s = parts.map((tok, idx) => {
      if (idx % 2 === 0 || !tok) return tok;
      if (tok.startsWith('$$') && tok.endsWith('$$')) {
        const cleanDisp = fixInsideMath(tok.slice(2, -2).replace(/(^|[^\\])\$/g, '$1'));
        return `$$${cleanDisp}$$`;
      }
      return splitVnWordsInMath(fixInsideMath(tok.slice(1, -1)));
    }).join('');
    return ensureMathSpacing(s);
  }

  // Đảm bảo khoảng trắng tự nhiên giữa chữ tiếng Việt/số và công thức $...$ (không dính chữ, không chèn thừa trước dấu câu)
  function ensureMathSpacing(str) {
    if (str === null || str === undefined) return '';
    const raw = String(str);
    if (!raw.includes('$')) return raw;

    const codeSegs = raw.split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
    return codeSegs.map((seg, cIdx) => {
      if (cIdx % 2 === 1 || !seg.includes('$')) return seg;
      const tokens = seg.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
      if (tokens.length <= 1) return seg;
      for (let i = 1; i < tokens.length; i += 2) {
        const mathTok = tokens[i];
        if (!mathTok || mathTok.startsWith('$$')) continue;
        const inner = mathTok.slice(1, -1).trim();
        if (!inner) continue;

        const prev = tokens[i - 1] || '';
        if (prev) {
          // Ngoại lệ: 1 chữ hoa đơn lẻ ngay trước tọa độ dạng $(1; 2)$ kiểu A(1; 2) -> không tách rời tên điểm
          const isSinglePointBeforeParen = /(?:^|[\s(\[“"'])[A-Z]$/.test(prev) && /^\s*\(/.test(inner);
          const needsSpaceBefore = !isSinglePointBeforeParen && /[A-Za-zÀ-ỹ0-9.,;:?!)\]”»]$/.test(prev);
          if (needsSpaceBefore) {
            tokens[i - 1] = prev + ' ';
          }
        }

        const next = tokens[i + 1] || '';
        if (next) {
          // Chèn dấu cách sau $...$ nếu ký tự kế tiếp là chữ/số/ngoặc mở (không chèn trước dấu câu .,;:?!)]}”»'")
          if (/^[A-Za-zÀ-ỹ0-9(\[“«]/.test(next)) {
            tokens[i + 1] = ' ' + next;
          }
        }
      }
      return tokens.join('');
    }).join('');
  }

  // Định dạng LaTeX inline sang kiểu hiển thị chuẩn Sách giáo khoa Toán GDPT 2018:
  // - \lim_{...}, \max_{...}, \min_{...} đặt cận ngay dưới ký hiệu
  // - Phân số \frac, tích phân \int, tổng \sum, hệ phương trình cases hiển thị cỡ đầy đủ (\displaystyle)
  function formatTexForSgkDisplay(tex) {
    let s = String(tex || '').trim();
    if (!s) return s;

    // Chuẩn hóa vector 2 điểm/chữ hoa \vec{AB} -> \overrightarrow{AB}
    s = s.replace(/\\vec\s*\{([^{}]+)\}/g, (all, inner) => {
      const lettersOnly = inner.replace(/[^A-Za-z]/g, '');
      return (lettersOnly.length >= 2 || /^[A-Z]/.test(inner.trim()))
        ? `\\overrightarrow{${inner}}`
        : all;
    });

    // Đặt cận ngay phía dưới chữ lim / max / min theo chuẩn SGK
    s = s.replace(/\\(lim|max|min)(?!\s*\\(?:no)?limits)\s*_/g, '\\$1\\limits_');

    // Tự động bật \displaystyle cho công thức có phân số, giới hạn, tích phân, tổng/tích, hệ phương trình
    const needsDisplayStyle = /\\(?:frac|dfrac|lim(?:\s*\\limits)?\s*_|sum(?:\s*\\limits)?\s*[_^]|prod(?:\s*\\limits)?\s*[_^]|int(?:\s*\\limits)?\s*[_^]|iint|max(?:\s*\\limits)?\s*_|min(?:\s*\\limits)?\s*_|begin\s*\{cases\})/.test(s);
    if (needsDisplayStyle && !/\\(?:displaystyle|textstyle)\b/.test(s)) {
      s = `\\displaystyle ${s}`;
    }
    return s;
  }

  const BARE_LATEX_MATH_RE = /\\(?:ce|xrightarrow|xleftarrow|rightleftharpoons|leftrightharpoons|uparrow|downarrow|sin|cos|tan|cot|log|ln|lim|int|sum|frac|dfrac|tfrac|sqrt|overrightarrow|overleftarrow|vec|widehat|overline|angle|mathbb|mathrm|text|le|leq|ge|geq|ne|neq|pm|mp|infty|in|notin|subset|subseteq|cap|cup|emptyset|varnothing|perp|parallel|approx|equiv|Rightarrow|Leftrightarrow|rightarrow|to|alpha|beta|gamma|delta|Delta|pi|theta|varphi|omega|Omega|lambda|mu|Phi|rho|eta|tau|varepsilon|sigma|circ|times|cdot|left|right)(?![a-zA-Z])/;

  // Chuẩn hóa công thức Toán học hiển thị đúng chuẩn Sách giáo khoa GDPT 2018
  function normalizeSgkMathText(str) {
    if (str === null || str === undefined) return '';
    const raw = String(str);
    if (!raw.trim()) return raw;

    const segments = raw.split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
    const normSegment = (seg) => {
      if (!seg) return '';
      let s = seg
        .replace(/\\\(\s*([\s\S]*?)\s*\\\)/g, '$$$1$$')
        .replace(/\\\[\s*([\s\S]*?)\s*\\\]/g, '$$$$$1$$$$');
      s = repairCorruptedLatex(s);

      const normalizeInnerMath = (expr) => {
        let m = String(expr || '').trim();
        if (!m) return m;
        // Bảo vệ nguyên vẹn các khối hóa học \ce{...} (tránh biến -> thành \to hoặc <=> thành \Leftrightarrow làm hỏng mhchem)
        const ceSlots = [];
        m = m.replace(/\\ce\s*\{((?:[^{}]|\{[^{}]*\})+)\}/g, (full) => {
          const id = ceSlots.length;
          ceSlots.push(full);
          return `@@CE_SLOT_${id}@@`;
        });
        // \vec{AB}, \vec{BB_1}, \vec{A'B'} -> \overrightarrow{...} (giữ \vec{a} cho 1 chữ thường)
        m = m.replace(/\\vec\s*\{([^{}]+)\}/g, (all, inner) => {
          const lettersOnly = inner.replace(/[^A-Za-z]/g, '');
          return (lettersOnly.length >= 2 || /^[A-Z]/.test(inner.trim()))
            ? `\\overrightarrow{${inner}}`
            : all;
        });
        // \angle ABC -> \widehat{ABC}
        m = m.replace(/\\angle\s+([A-Z][A-Z0-9']{2})\b/g, '\\widehat{$1}');
        // Toán tử & kí hiệu chuẩn SGK + Hy Lạp Unicode
        m = m
          .replace(/<=>/g, '\\Leftrightarrow ')
          .replace(/=>/g, '\\Rightarrow ')
          .replace(/->/g, '\\to ')
          .replace(/<=/g, '\\le ')
          .replace(/>=/g, '\\ge ')
          .replace(/!=/g, '\\ne ')
          .replace(/\+\-/g, '\\pm ')
          .replace(/≤/g, '\\le ')
          .replace(/≥/g, '\\ge ')
          .replace(/≠/g, '\\ne ')
          .replace(/±/g, '\\pm ')
          .replace(/∞/g, '\\infty ')
          .replace(/∈/g, '\\in ')
          .replace(/∉/g, '\\notin ')
          .replace(/⊂/g, '\\subset ')
          .replace(/∩/g, '\\cap ')
          .replace(/∪/g, '\\cup ')
          .replace(/∅/g, '\\varnothing ')
          .replace(/ℝ/g, '\\mathbb{R}')
          .replace(/ℤ/g, '\\mathbb{Z}')
          .replace(/ℕ/g, '\\mathbb{N}')
          .replace(/⊥/g, '\\perp ')
          .replace(/∥/g, '\\parallel ')
          .replace(/×/g, '\\times ')
          .replace(/·/g, '\\cdot ')
          .replace(/α/g, '\\alpha ')
          .replace(/β/g, '\\beta ')
          .replace(/γ/g, '\\gamma ')
          .replace(/δ/g, '\\delta ')
          .replace(/Δ/g, '\\Delta ')
          .replace(/φ/g, '\\varphi ')
          .replace(/θ/g, '\\theta ')
          .replace(/ω/g, '\\omega ')
          .replace(/Ω/g, '\\Omega ')
          .replace(/λ/g, '\\lambda ')
          .replace(/μ/g, '\\mu ')
          .replace(/Φ/g, '\\Phi ')
          .replace(/σ/g, '\\sigma ')
          .replace(/π/g, '\\pi ')
          .replace(/(\d|\)|\})\s*°/g, '$1^\\circ');

        // Đảm bảo khoảng trắng sau các lệnh Hy Lạp/hàm lượng giác nếu sát chữ cái (VD: \alpha+ hoặc \cos^2\alpha)
        m = m.replace(/\\(alpha|beta|gamma|delta|Delta|varphi|theta|omega|Omega|lambda|mu|Phi|sigma|pi|sin|cos|tan|cot|log|ln)(?=[a-zA-Z0-9])/g, '\\$1 ');

        // Tọa độ Oxyz 3 thành phần (1, 2, 3) -> (1; 2; 3) theo SGK VN
        m = m.replace(/\(\s*([^(),;\n]+?)\s*,\s*([^(),;\n]+?)\s*,\s*([^(),;\n]+?)\s*\)/g, '($1; $2; $3)');
        // Tọa độ 2 thành phần có dấu cách sau dấu phẩy (1, -2) -> (1; -2) (tránh số thập phân (2,5))
        m = m.replace(/\(\s*([^(),;\n]+?)\s*,\s+([^(),;\n]+?)\s*\)/g, '($1; $2)');
        // Khoảng/đoạn chứa \infty dùng dấu ;
        m = m.replace(/([(\[])\s*([^()[\];\n]*\\infty[^()[\];\n]*)\s*,\s*([^()[\];\n]+?)\s*([)\]])/g, '$1$2; $3$4');
        m = m.replace(/([(\[])\s*([^()[\];\n]+?)\s*,\s*([^()[\];\n]*\\infty[^()[\];\n]*)\s*([)\]])/g, '$1$2; $3$4');

        m = m.replace(/@@CE_SLOT_(\d+)@@/g, (_, idx) => ceSlots[Number(idx)] || '');
        return m.replace(/\s{2,}/g, ' ').trim();
      };

      // Nếu cả đoạn không có '$' và không có chữ tiếng Việt có dấu, nhưng chứa lệnh LaTeX toán -> bọc nguyên biểu thức chuẩn
      const hasVnLetters = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ]/.test(s);
      if (!s.includes('$') && !s.includes('|') && !s.includes('\n') && !hasVnLetters && BARE_LATEX_MATH_RE.test(s) && !/\b(?:the|and|with|for|from|that|this|which|what|find|let)\b/i.test(s)) {
        return `$${normalizeInnerMath(s)}$`;
      }

      const wrapOutsideMath = (plain) => {
        if (!plain) return '';
        let p = plain
          .replace(/\\bvec\s*\{([^{}]+)\}/g, (_, inner) => {
            const lettersOnly = inner.replace(/[^A-Za-z]/g, '');
            return (lettersOnly.length >= 2 || /^[A-Z]/.test(inner.trim())) ? `\\overrightarrow{${inner}}` : `\\vec{${inner}}`;
          })
          .replace(/\\bvec\s+([A-Za-z])(?![a-zA-Z])/g, '\\vec{$1}')
          .replace(/\\bvec([a-z])(?![a-zA-Z])/g, '\\vec{$1}')
          .replace(/\\bvec([A-Z][A-Z0-9']*)(?![a-zA-Z])/g, (_, v) => (v.length >= 2 ? `\\overrightarrow{${v}}` : `\\vec{${v}}`))
          .replace(/\\vec([a-z])(?![a-zA-Z])/g, '\\vec{$1}')
          .replace(/\\vec([A-Z][A-Z0-9']+)(?![a-zA-Z])/g, '\\overrightarrow{$1}')
          .replace(/\\overrightarrow([A-Z][A-Z0-9']+)(?![a-zA-Z])/g, '\\overrightarrow{$1}')
          .replace(/\\widehat([A-Z][A-Z0-9']{2,})(?![a-zA-Z])/g, '\\widehat{$1}')
          .replace(/\\mathbb([RNZQC])(?![a-zA-Z])/g, '\\mathbb{$1}')
          .replace(/\\dint(?![a-zA-Z])/g, '\\displaystyle\\int')
          .replace(/\\dsum(?![a-zA-Z])/g, '\\displaystyle\\sum')
          .replace(/\\dlim(?![a-zA-Z])/g, '\\displaystyle\\lim')
          .replace(/\\arccotg(?![a-zA-Z])/g, '\\operatorname{arccot}')
          .replace(/\\arctg(?![a-zA-Z])/g, '\\arctan')
          .replace(/\\cotg(?![a-zA-Z])/g, '\\cot')
          .replace(/\\tg(?![a-zA-Z])/g, '\\tan');
        const protectedMath = [];
        const holdMath = (tex) => {
          const id = protectedMath.length;
          protectedMath.push(`$${normalizeInnerMath(tex)}$`);
          return `\u0001M${id}\u0002`;
        };

        // 1. Cụm công thức liên tục có chứa ít nhất 1 lệnh LaTeX trần (lượng giác, phân số, căn, góc, vectơ, bất đẳng thức...)
        const mathAtom = `(?:\\\\[a-zA-Z]+(?:\\s*\\{[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\})*(?:\\s*[\\^_]\\s*(?:\\{[^{}]*\\}|[A-Za-z0-9]+))*|\\{[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\}|\\([^()\\n]+\\)|\\d+(?:[.,]\\d+)?°?|[A-Z][A-Z0-9']{1,3}(?![a-zà-ỹ])|[A-Za-z](?![a-zA-Zà-ỹÀ-Ỹ])'?|[αβγδΔφθωσπ])`;
        const mathOp = `(?:<=|>=|!=|[-+=<>*/^_·×±≤≥≠]|\\s+(?:<=|>=|!=|[-+=<>*/·×±≤≥≠])\\s+|\\s+)`;
        const bareChainRe = new RegExp(
          `(\\\\(?:sin|cos|tan|cot|log|ln|lim|int|sum|frac|dfrac|tfrac|sqrt|overrightarrow|overleftarrow|vec|widehat|overline|angle|mathbb|mathrm|text|le|leq|ge|geq|ne|neq|pm|infty|alpha|beta|gamma|delta|Delta|pi|theta|varphi|omega|sigma)\\b(?:\\s*\\{[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\})*(?:\\s*[\\^_]\\s*(?:\\{[^{}]*\\}|[A-Za-z0-9]+))*(?:${mathOp}${mathAtom})*)`,
          'g'
        );
        p = p.replace(bareChainRe, (m) => {
          const cleaned = m.replace(/\s+$/, '');
          const trail = m.slice(cleaned.length);
          return holdMath(cleaned) + trail;
        });

        // 2. Cụm lệnh LaTeX có ngoặc nhọn rơi ngoài $...$
        p = p.replace(/(\\(?:frac|dfrac|tfrac|sqrt|overrightarrow|overleftarrow|vec|widehat|overline|mathbb|mathrm|text)\s*(?:\[[^\]]*\]\s*)?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}(?:\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})?)/g, (m) => holdMath(m));
        // 3. Giới hạn/tích phân đơn giản rơi ngoài $...$
        p = p.replace(/(\\(?:lim|int|sum)\s*(?:_\{[^{}]+\})?(?:\^\{[^{}]+\})?)/g, (m) => holdMath(m));
        // 4. Lệnh LaTeX độc lập rơi ngoài $...$
        p = p.replace(/(\\(?:le|leq|ge|geq|ne|neq|pm|mp|infty|in|notin|subset|subseteq|cap|cup|emptyset|varnothing|perp|parallel|approx|equiv|Rightarrow|Leftrightarrow|rightarrow|to|alpha|beta|gamma|delta|Delta|pi|theta|varphi|omega|sigma|circ|times|cdot)\b)/g, (m) => holdMath(m));
        // 5. Kí hiệu Unicode toán học & chữ Hy Lạp đơn lẻ ngoài $...$
        const uMap = {
          '≤': '\\le', '≥': '\\ge', '≠': '\\ne', '±': '\\pm',
          '∞': '\\infty', '∈': '\\in', '∉': '\\notin',
          'ℝ': '\\mathbb{R}', '⊥': '\\perp', '∥': '\\parallel',
          'α': '\\alpha', 'β': '\\beta', 'γ': '\\gamma', 'δ': '\\delta',
          'φ': '\\varphi', 'θ': '\\theta', 'ω': '\\omega', 'π': '\\pi'
        };
        p = p.replace(/[≤≥≠±∞∈∉ℝ⊥∥αβγδφθωπ]/g, ch => uMap[ch] ? holdMath(uMap[ch]) : ch);
        // 6. Số đo độ đơn lẻ (90°, 60°) ngoài $...$
        p = p.replace(/(^|[\s(=<>])(\d+(?:[.,]\d+)?)\s*°/g, (_, pre, num) => `${pre}${holdMath(`${num}^\\circ`)}`);
        // 7. Biểu thức mũ / chỉ số đứng độc lập ngoài $...$ (VD: x^2, y', f'(x), u_n)
        p = p.replace(/(^|[\s(\[=+\-:,;])([A-Za-z][A-Za-z0-9]*(?:\^[A-Za-z0-9{}\-]+|_[A-Za-z0-9{}\-]+)|[fgy]'?\([A-Za-z0-9]+\)|[A-Za-z]')(\s|[,.;:?!)\]]|$)/g, (all, pre, expr, suf) => {
          return `${pre}${holdMath(expr)}${suf}`;
        });
        return p.replace(/\u0001M(\d+)\u0002/g, (_, idx) => protectedMath[Number(idx)] || '');
      };

      // Tách bảo vệ $$...$$ và $...$ để xử lý chính xác từng vùng
      const tokens = s.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
      let joined = tokens.map((tok, idx) => {
        if (!tok) return '';
        if (idx % 2 === 1) {
          if (tok.startsWith('$$') && tok.endsWith('$$')) {
            return `$$${normalizeInnerMath(tok.slice(2, -2))}$$`;
          }
          return `$${normalizeInnerMath(tok.slice(1, -1))}$`;
        }
        return wrapOutsideMath(tok);
      }).join('');

      // Gộp các cặp $a$ op $b$ liền nhau (kể cả +, -, =, <=, >=, !=) và dạng `y = $...$`
      for (let k = 0; k < 4; k++) {
        joined = joined.replace(/\$([^$\n]+?)\$\s*(<=|>=|!=|=|\+|-|<|>)\s*\$([^$\n]+?)\$/g, (_, a, op, b) => {
          const opTex = op === '<=' ? '\\le' : (op === '>=' ? '\\ge' : (op === '!=' ? '\\ne' : op));
          return `$${a} ${opTex} ${b}$`;
        });
        joined = joined.replace(/(^|[\s:;])([A-Za-z](?:\([A-Za-z0-9;, ]+\))?\s*=\s*)\$([^$\n]+?)\$/g, (_, pre, lhs, rhs) => {
          return `${pre}$${lhs.trim()} ${rhs}$`;
        });
        joined = joined.replace(/\$([^$\n]+?)\$\s*(<=|>=|!=|=|<|>)\s*(-?\d+(?:[.,]\d+)?°?)(?=\s|[,.;:?!)\]]|$)/g, (_, a, op, num) => {
          const opTex = op === '<=' ? '\\le' : (op === '>=' ? '\\ge' : (op === '!=' ? '\\ne' : op));
          const numTex = num.replace(/°$/, '^\\circ');
          return `$${a} ${opTex} ${numTex}$`;
        });
      }
      // Loại bỏ cụm tự sửa lặp thừa kiểu "$\vec{b} = (-2; 4; 1)$ (hoặc $\vec{b} = (-2; 4; 1)$)"
      joined = joined.replace(/\$([^$\n]+?)\$\s*\(\s*hoặc\s*\$([^$\n]+?)\$\s*\)/gi, (all, m1, m2) => {
        const n1 = m1.replace(/\s+/g, '');
        const n2 = m2.replace(/\s+/g, '');
        return n1 === n2 ? `$${m1}$` : all;
      });
      return ensureMathSpacing(joined);
    };

    return segments.map((seg, idx) => (idx % 2 === 1 ? seg : normSegment(seg))).join('');
  }

  // Phát hiện tất cả lỗi công thức KaTeX / LaTeX bị đỏ hoặc chưa đóng ngoặc trong một chuỗi
  function detectLatexErrors(str) {
    const errors = [];
    if (str === null || str === undefined) return errors;
    const raw = String(str);
    if (!raw.trim()) return errors;

    const codeSegs = raw.split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
    const hasKatex = Boolean(typeof window !== 'undefined' && window.katex && typeof window.katex.renderToString === 'function');
    const knownBadMacroRe = /\\(?:bvec[a-zA-Z]*|hoac|heva|tg|cotg|arctg|arccotg|dint|dsum|dlim|vec[a-zA-Z]+|overrightarrow[A-Z]+|widehat[A-Z]+|mathbb[RNZQC])\b/;
    const brokenNoSlashRe = /(^|[^\\a-zA-Z])(?:rac|ext|egin|nd)\{/;

    codeSegs.forEach((seg, cIdx) => {
      if (cIdx % 2 === 1 || !seg) return;

      // Kiểm tra lẻ dấu $ (công thức chưa đóng)
      const withoutDouble = seg.replace(/\$\$[\s\S]*?\$\$/g, '');
      const dollarMatches = withoutDouble.match(/(^|[^\\])\$/g);
      if (dollarMatches && dollarMatches.length % 2 === 1) {
        errors.push({ expr: '$', message: 'Thiếu dấu $ đóng/mở công thức LaTeX' });
      }

      // Kiểm tra từng biểu thức $...$ và $$...$$
      const tokens = seg.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
      for (let i = 1; i < tokens.length; i += 2) {
        const tok = tokens[i];
        const isDisplay = tok.startsWith('$$') && tok.endsWith('$$');
        const inner = (isDisplay ? tok.slice(2, -2) : tok.slice(1, -1)).trim();
        if (!inner) continue;
        if (hasKatex) {
          try {
            window.katex.renderToString(formatTexForSgkDisplay(inner), { displayMode: isDisplay, throwOnError: true, strict: 'ignore' });
          } catch (err) {
            errors.push({ expr: inner.slice(0, 80), message: String((err && err.message) || err).replace(/^KaTeX parse error:\s*/i, '') });
          }
        } else {
          const badM = inner.match(knownBadMacroRe);
          if (badM) {
            errors.push({ expr: inner.slice(0, 80), message: `Lệnh LaTeX không hợp lệ trong KaTeX: ${badM[0]}` });
          } else if (brokenNoSlashRe.test(inner)) {
            errors.push({ expr: inner.slice(0, 80), message: 'Lệnh LaTeX bị thiếu dấu \\ (ví dụ rac{, ext{)' });
          } else {
            let depth = 0;
            for (let k = 0; k < inner.length; k++) {
              if (inner[k] === '\\') { k++; continue; }
              if (inner[k] === '{') depth++;
              else if (inner[k] === '}') depth--;
              if (depth < 0) break;
            }
            if (depth !== 0) {
              errors.push({ expr: inner.slice(0, 80), message: 'Dấu ngoặc nhọn { } không cân xứng trong công thức' });
            }
          }
        }
      }

      // Kiểm tra lệnh LaTeX lỗi rơi hẳn ra ngoài $...$
      for (let i = 0; i < tokens.length; i += 2) {
        const plain = tokens[i] || '';
        const badPlain = plain.match(knownBadMacroRe);
        if (badPlain) {
          errors.push({ expr: badPlain[0], message: `Lệnh LaTeX lỗi ngoài cặp $: ${badPlain[0]}` });
        }
      }
    });
    return errors;
  }

  function detectQuestionLatexErrors(q) {
    if (!q || typeof q !== 'object') return [];
    const out = [];
    const scan = (field, val) => {
      if (!val) return;
      detectLatexErrors(val).forEach(e => out.push(Object.assign({ field }, e)));
    };
    scan('content', q.content);
    if (Array.isArray(q.options)) q.options.forEach((o, i) => scan(`options[${i}]`, o));
    if (Array.isArray(q.tfItems)) q.tfItems.forEach((it, i) => scan(`tfItems[${i}]`, it && it.text));
    if (q.type === 'short' && q.answer) scan('answer', q.answer);
    if (Array.isArray(q.rubric)) q.rubric.forEach((r, i) => scan(`rubric[${i}]`, r && r.step));
    scan('solution', q.solution);
    return out;
  }

  function readBracedArgAt(str, startPos) {
    let i = startPos;
    while (i < str.length && /\s/.test(str[i])) i++;
    if (i >= str.length || str[i] !== '{') return null;
    i++;
    let depth = 1;
    const contentStart = i;
    while (i < str.length && depth > 0) {
      const ch = str[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) break;
      }
      i++;
    }
    return { content: str.slice(contentStart, i), nextPos: i < str.length ? i + 1 : i };
  }

  function splitTopLevelLatexRows(body) {
    const rows = [];
    let cur = '';
    let braceDepth = 0;
    let envDepth = 0;
    let i = 0;
    while (i < body.length) {
      if (body.startsWith('\\begin{', i)) {
        envDepth++;
        cur += '\\begin{';
        i += 7;
        continue;
      }
      if (body.startsWith('\\end{', i)) {
        if (envDepth > 0) envDepth--;
        cur += '\\end{';
        i += 5;
        continue;
      }
      const ch = body[i];
      if (ch === '{' && (i === 0 || body[i - 1] !== '\\')) {
        braceDepth++;
        cur += ch;
        i++;
      } else if (ch === '}' && (i === 0 || body[i - 1] !== '\\')) {
        if (braceDepth > 0) braceDepth--;
        cur += ch;
        i++;
      } else if (braceDepth === 0 && envDepth === 0 && body.startsWith('\\\\', i)) {
        rows.push(cur);
        cur = '';
        i += 2;
        while (i < body.length && /[ \t]/.test(body[i])) i++;
        if (body[i] === '[') {
          const closeBr = body.indexOf(']', i);
          if (closeBr !== -1 && closeBr - i <= 20) i = closeBr + 1;
        }
      } else {
        cur += ch;
        i++;
      }
    }
    if (cur.trim() !== '') rows.push(cur);
    return rows;
  }

  function splitTopLevelLatexCols(rowContent) {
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

  function parseAlignSpecChar(spec) {
    const m = String(spec || '').match(/[lcr]/i);
    if (!m) return 'center';
    const c = m[0].toLowerCase();
    return c === 'l' ? 'left' : (c === 'r' ? 'right' : 'center');
  }

  function parseColumnAligns(colSpec) {
    const aligns = [];
    const s = String(colSpec || '');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '{') {
        const arg = readBracedArgAt(s, i);
        if (arg) { i = arg.nextPos - 1; continue; }
      }
      if (ch === 'l') aligns.push('left');
      else if (ch === 'r') aligns.push('right');
      else if (ch === 'c' || ch === 'p' || ch === 'm' || ch === 'b' || ch === 'X') aligns.push('center');
    }
    return aligns;
  }

  function unwrapTextMacrosInCell(raw) {
    let s = String(raw || '').trim();
    if (!s) return '';
    // Chuyển đổi các macro văn bản \text{...}, \textrm{...}, \mathrm{...}, \textbf{...}, \textit{...} thành chuỗi có phân biệt phần chữ / toán
    let out = '';
    let i = 0;
    const textMacroRe = /^\\(?:textbf|textit|textrm|text|mbox|mathrm)\s*\{/;
    let mathBuf = '';
    const flushMath = () => {
      const trimmed = mathBuf.trim();
      if (!trimmed) {
        if (mathBuf && out && !out.endsWith(' ')) out += ' ';
        mathBuf = '';
        return;
      }
      if (/[\\^_]/.test(trimmed)) {
        out += `$${trimmed}$`;
      } else {
        out += trimmed;
      }
      mathBuf = '';
    };
    while (i < s.length) {
      const sub = s.slice(i);
      const mm = sub.match(textMacroRe);
      if (mm) {
        const argStart = i + mm[0].length - 1;
        const arg = readBracedArgAt(s, argStart);
        if (arg) {
          flushMath();
          out += arg.content;
          i = arg.nextPos;
          continue;
        }
      }
      mathBuf += s[i];
      i++;
    }
    flushMath();
    return out.replace(/\\,/g, ' ').replace(/\\;/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }

  function convertLatexTableCell(rawCell, defaultAlign) {
    let s = String(rawCell || '').trim();
    let colSpan = 1;
    let align = defaultAlign || 'center';
    let bold = false;

    if (/^\\multicolumn\s*\{/.test(s)) {
      const a1 = readBracedArgAt(s, s.indexOf('{'));
      if (a1) {
        const spanN = parseInt(a1.content.trim(), 10);
        if (spanN > 1) colSpan = spanN;
        const a2 = readBracedArgAt(s, a1.nextPos);
        if (a2) {
          align = parseAlignSpecChar(a2.content);
          const a3 = readBracedArgAt(s, a2.nextPos);
          if (a3) s = a3.content.trim();
        }
      }
    }

    if (/^\\textbf\s*\{/.test(s)) {
      const arg = readBracedArgAt(s, s.indexOf('{'));
      if (arg && arg.nextPos >= s.length) {
        bold = true;
        s = arg.content.trim();
      }
    }

    const text = unwrapTextMacrosInCell(s);
    return { text, colSpan, align, bold };
  }

  function stripTableRuleCommands(rowStr) {
    let s = String(rowStr || '');
    s = s.replace(/\\(?:hline|toprule|midrule|bottomrule|hdashline)\b/g, '');
    s = s.replace(/\\(?:cline|cmidrule(?:\([^)]*\))?)\s*\{[^{}]*\}/g, '');
    s = s.replace(/\\noalign\s*\{[^{}]*\}/g, '');
    return s;
  }

  function isDataLatexTable(envName, colSpec, body, beforeSlice) {
    if (/\\left\s*(?:\\\{|\(|\[|\||\\lvert|\\lVert|\.)\s*$/.test(beforeSlice || '')) {
      return false;
    }
    if (envName === 'tabular' || envName === 'tabularx' || envName === 'longtable') return true;
    if (String(colSpec || '').includes('|')) return true;
    if (/\\(?:hline|cline|toprule|midrule|bottomrule|text\s*\{)/.test(body || '')) return true;
    return false;
  }

  function parseLatexTable(envName, colSpec, body) {
    const colAligns = parseColumnAligns(colSpec);
    const rawRows = splitTopLevelLatexRows(body || '');
    const rows = [];
    let maxCols = colAligns.length;

    rawRows.forEach(rawRow => {
      const cleaned = stripTableRuleCommands(rawRow).trim();
      if (!cleaned) return;
      const rawCells = splitTopLevelLatexCols(cleaned);
      const rowCells = [];
      let colCursor = 0;
      rawCells.forEach(rc => {
        const cell = convertLatexTableCell(rc, colAligns[colCursor] || 'center');
        rowCells.push(cell);
        colCursor += cell.colSpan;
      });
      if (rowCells.every(c => !c.text)) return;
      if (colCursor > maxCols) maxCols = colCursor;
      rows.push(rowCells);
    });

    if (rows.length === 0 || maxCols < 2) return null;
    const hasHeader = rows.length >= 2;
    return { colAligns, colCnt: maxCols, hasHeader, rows };
  }

  function splitContentAndLatexTables(rawText) {
    const src = repairCorruptedLatex(rawText || '');
    if (!src || !/\\begin\s*\{(?:array|tabular|tabularx|longtable)\}/.test(src)) {
      return [{ type: 'text', value: src }];
    }
    const out = [];
    let cursor = 0;
    const beginRe = /\\begin\s*\{(array|tabular|tabularx|longtable)\}/g;

    while (cursor < src.length) {
      beginRe.lastIndex = cursor;
      const m = beginRe.exec(src);
      if (!m) break;

      const envName = m[1];
      const envStart = m.index;
      let pos = m.index + m[0].length;
      if ((envName === 'tabularx' || envName === 'longtable') && src.slice(pos).trimStart().startsWith('{')) {
        if (envName === 'tabularx') {
          const widthArg = readBracedArgAt(src, pos);
          if (widthArg) pos = widthArg.nextPos;
        }
      }
      let colSpec = '';
      const specArg = readBracedArgAt(src, pos);
      if (specArg) {
        colSpec = specArg.content;
        pos = specArg.nextPos;
      }

      const bodyStart = pos;
      const nestedRe = new RegExp(`\\\\(begin|end)\\s*\\{${envName}\\}`, 'g');
      nestedRe.lastIndex = bodyStart;
      let depth = 1;
      let endMatch = null;
      while (depth > 0) {
        const nm = nestedRe.exec(src);
        if (!nm) break;
        if (nm[1] === 'begin') depth++;
        else depth--;
        if (depth === 0) {
          endMatch = nm;
          break;
        }
      }
      if (!endMatch) {
        cursor = bodyStart;
        continue;
      }

      const body = src.slice(bodyStart, endMatch.index);
      const envEnd = endMatch.index + endMatch[0].length;
      const beforeSlice = src.slice(Math.max(0, envStart - 24), envStart);

      if (!isDataLatexTable(envName, colSpec, body, beforeSlice)) {
        cursor = envEnd;
        continue;
      }

      const parsedTbl = parseLatexTable(envName, colSpec, body);
      if (!parsedTbl) {
        cursor = envEnd;
        continue;
      }

      let outerStart = envStart;
      let outerEnd = envEnd;
      const leftBefore = src.slice(cursor, envStart);
      const rightAfter = src.slice(envEnd);
      const mOpen = leftBefore.match(/(\$\$|\\\[|\$)\s*$/);
      if (mOpen) {
        const delim = mOpen[1];
        const closeRe = delim === '$$' ? /^\s*\$\$/ : (delim === '\\[' ? /^\s*\\\]/ : /^\s*\$/);
        const mClose = rightAfter.match(closeRe);
        if (mClose) {
          outerStart -= mOpen[0].length;
          outerEnd += mClose[0].length;
        }
      }

      if (outerStart > cursor) {
        out.push({ type: 'text', value: src.slice(cursor, outerStart) });
      }
      out.push({ type: 'table', table: parsedTbl });
      cursor = outerEnd;
    }

    if (cursor < src.length) {
      out.push({ type: 'text', value: src.slice(cursor) });
    }
    return out.length > 0 ? out : [{ type: 'text', value: src }];
  }

  const KATEX_CACHE = new Map();
  const MAX_KATEX_CACHE = 3000;
  const TEXT_MATH_CACHE = new Map();
  const MAX_TEXT_MATH_CACHE = 2500;

  function renderKatexCached(tex, displayMode) {
    const key = (displayMode ? 'D|' : 'I|') + tex;
    const cached = KATEX_CACHE.get(key);
    if (cached !== undefined) return cached;
    const html = window.katex.renderToString(tex, { displayMode: !!displayMode, throwOnError: false });
    if (KATEX_CACHE.size >= MAX_KATEX_CACHE) {
      const firstKey = KATEX_CACHE.keys().next().value;
      if (firstKey !== undefined) KATEX_CACHE.delete(firstKey);
    }
    KATEX_CACHE.set(key, html);
    return html;
  }

  function renderTextWithMath(text) {
    if (!text) return '';
    const rawStr = String(text);
    const hasKatex = !!(window.katex && typeof window.katex.renderToString === 'function');
    const canCacheWhole = rawStr.length <= 4000;
    const wholeKey = canCacheWhole ? ((hasKatex ? 'K|' : 'F|') + rawStr) : '';
    if (canCacheWhole) {
      const hit = TEXT_MATH_CACHE.get(wholeKey);
      if (hit !== undefined) return hit;
    }

    let fixed = repairCorruptedLatex(rawStr);
    const hasBareOutside = String(fixed)
      .split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g)
      .some((tok, idx) => idx % 2 === 0 && BARE_LATEX_MATH_RE.test(tok));
    if (hasBareOutside) {
      fixed = normalizeSgkMathText(fixed);
    }
    // Tách theo khối $$...$$ trước, sau đó $...$
    let out = '';
    const parts = String(fixed).split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
    for (const part of parts) {
      if (part.startsWith('$$') && part.endsWith('$$')) {
        const tex = part.slice(2, -2).trim();
        if (hasKatex) {
          try {
            out += `<div class="katex-block" style="margin:6px 0;text-align:center;">${renderKatexCached(tex, true)}</div>`;
            continue;
          } catch (e) {}
        }
        out += `<div style="margin:6px 0;text-align:center;">${fallbackLatexToHtml(tex)}</div>`;
      } else if (part.startsWith('$') && part.endsWith('$') && part.length >= 2) {
        const tex = formatTexForSgkDisplay(part.slice(1, -1).trim());
        if (hasKatex) {
          try {
            out += renderKatexCached(tex, false);
            continue;
          } catch (e) {}
        }
        out += fallbackLatexToHtml(tex);
      } else {
        let txtHtml = escapeHtml(part).replace(/\n/g, '<br>');
        txtHtml = txtHtml.replace(/\*\*([^*\n<>]{1,120})\*\*/g, '<strong>$1</strong>');
        // Hỗ trợ gạch chân phần phát âm Tiếng Anh (<u>a</u> hoặc __a__) an toàn (chỉ cho phép văn bản thuần, không đụng Python dunder __init__/__name__)
        txtHtml = txtHtml.replace(/&lt;u&gt;((?:[^&<>]|&#39;|&quot;){1,60})&lt;\/u&gt;/gi, '<u>$1</u>');
        txtHtml = txtHtml.replace(/(?<!`)__(?!(?:init|main|name|str|repr|len|new|del|call|iter|next|dict|class|file|doc|all|version|eq|ne|lt|le|gt|ge|add|sub|mul|truediv)__)([^_\n<>`]{1,60})__(?!`)/g, '<u>$1</u>');
        out += txtHtml;
      }
    }

    if (canCacheWhole) {
      if (TEXT_MATH_CACHE.size >= MAX_TEXT_MATH_CACHE) {
        const firstKey = TEXT_MATH_CACHE.keys().next().value;
        if (firstKey !== undefined) TEXT_MATH_CACHE.delete(firstKey);
      }
      TEXT_MATH_CACHE.set(wholeKey, out);
    }
    return out;
  }

  function hasPipeOutsideMath(line) {
    const s = String(line || '');
    if (!s.includes('|')) return false;
    const outside = s.replace(/\$\$[^$\n]*\$\$|\$[^$\n]*\$/g, '');
    return /\|/.test(outside);
  }

  function parseMarkdownPipeRow(line) {
    let s = String(line || '').trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|')) s = s.slice(0, -1);
    // Bảo vệ mọi ký tự '|' nằm trong công thức LaTeX $...$ / $$...$$ (VD: \Big|_0^1, |x|, P(A|B), ||)
    s = s.replace(/\$\$[^$\n]*\$\$|\$[^$\n]*\$/g, (m) => m.replace(/\|/g, '__MATH_PIPE__'));
    s = s.replace(/\|\s+\|\|\s+\|/g, '| __BBT_DP__ |');
    s = s.replace(/([^|\s])\s+\|\|\s+([^|\s])/g, '$1 __BBT_DP__ $2');
    return s.split('|').map(c => c.trim().replace(/__MATH_PIPE__/g, '|').replace(/__BBT_DP__/g, '||'));
  }

  function parseMarkdownTableBlock(lines, startIdx) {
    const parseRow = parseMarkdownPipeRow;
    const isSepRow = (line) => /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?:\s*:?-{2,}:?\s*\|?)?\s*$/.test(line);

    const rowLines = [];
    let j = startIdx;
    while (j < lines.length && hasPipeOutsideMath(lines[j]) && lines[j].trim().length > 0) {
      rowLines.push(lines[j]);
      j++;
    }
    if (rowLines.length < 2) return null;
    const parsedRows = rowLines.map(parseRow);
    const colCnt = parsedRows[0].length;
    if (colCnt < 2 || parsedRows.some(r => r.length < 2)) return null;

    const hasSep = rowLines.length >= 2 && isSepRow(rowLines[1]);
    const headerRow = hasSep ? parsedRows[0] : null;
    const bodyRows = hasSep ? parsedRows.slice(2) : parsedRows;
    const allDataRows = headerRow ? [headerRow, ...bodyRows] : bodyRows;

    if (isVariationTableRows(allDataRows)) {
      const bbtSpec = parseVariationTableFromGrid(allDataRows);
      if (bbtSpec) {
        const bbtSvg = buildVariationTableSvg(bbtSpec);
        if (bbtSvg) {
          return { html: `<div class="svg-holder bbt-holder">${bbtSvg}</div>`, nextIdx: j };
        }
      }
    }

    let html = '<div class="q-data-table-wrap"><table class="q-data-table">';
    if (headerRow) {
      html += `<thead><tr>${headerRow.map(c => `<th>${renderTextWithMath(c)}</th>`).join('')}</tr></thead>`;
    }
    html += '<tbody>';
    bodyRows.forEach(r => {
      const cells = Array.from({ length: colCnt }, (_, ci) => r[ci] !== undefined ? r[ci] : '');
      html += `<tr>${cells.map(c => `<td>${renderTextWithMath(c)}</td>`).join('')}</tr>`;
    });
    html += '</tbody></table></div>';
    return { html, nextIdx: j };
  }

  function renderParsedLatexTableHtml(tbl) {
    if (!tbl || !Array.isArray(tbl.rows) || tbl.rows.length === 0) return '';
    if (isVariationTableRows(tbl.rows)) {
      const bbtSpec = parseVariationTableFromGrid(tbl.rows);
      if (bbtSpec) {
        const bbtSvg = buildVariationTableSvg(bbtSpec);
        if (bbtSvg) {
          return `<div class="svg-holder bbt-holder">${bbtSvg}</div>`;
        }
      }
    }
    const renderRow = (row, tag) => row.map(c => {
      const spanAttr = c.colSpan > 1 ? ` colspan="${c.colSpan}"` : '';
      const styleParts = [`text-align:${c.align || 'center'}`];
      if (c.bold) styleParts.push('font-weight:700');
      return `<${tag}${spanAttr} style="${styleParts.join(';')}">${renderTextWithMath(c.text)}</${tag}>`;
    }).join('');
    let html = '<div class="q-data-table-wrap"><table class="q-data-table">';
    if (tbl.hasHeader) {
      html += `<thead><tr>${renderRow(tbl.rows[0], 'th')}</tr></thead>`;
    }
    const bodyRows = tbl.hasHeader ? tbl.rows.slice(1) : tbl.rows;
    html += '<tbody>';
    bodyRows.forEach(r => {
      html += `<tr>${renderRow(r, 'td')}</tr>`;
    });
    html += '</tbody></table></div>';
    return html;
  }

  function renderTextWithMarkdownTablesAndMath(seg) {
    if (!seg) return '';
    if (!seg.includes('|')) return renderTextWithMath(seg);
    const lines = String(seg).split('\n');
    let outHtml = '';
    let textBuf = [];
    const flushText = () => {
      if (textBuf.length > 0) {
        outHtml += renderTextWithMath(textBuf.join('\n'));
        textBuf = [];
      }
    };
    for (let i = 0; i < lines.length; i++) {
      if (hasPipeOutsideMath(lines[i])) {
        const tbl = parseMarkdownTableBlock(lines, i);
        if (tbl) {
          flushText();
          outHtml += tbl.html;
          i = tbl.nextIdx - 1;
          continue;
        }
      }
      textBuf.push(lines[i]);
    }
    flushText();
    return outHtml;
  }

  function renderTextWithTablesAndMath(seg) {
    if (!seg) return '';
    const chunks = splitContentAndLatexTables(seg);
    return chunks.map(ch => {
      if (ch.type === 'table') return renderParsedLatexTableHtml(ch.table);
      return renderTextWithMarkdownTablesAndMath(ch.value);
    }).join('');
  }

  // Render nội dung giàu định dạng: code block ```lang ... ```, bảng Markdown, LaTeX, dòng văn bản
  function renderRichContent(text) {
    if (!text) return '';
    const segments = String(text).split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
    return segments.map(seg => {
      const m = seg.match(/^```([a-zA-Z0-9]*)\n([\s\S]*?)```$/);
      if (m) {
        const lang = m[1] || 'python';
        const code = m[2].replace(/\n$/, '');
        return `<pre class="code-block"><code>${highlightCode(code, lang)}</code></pre>`;
      }
      return renderTextWithTablesAndMath(seg);
    }).join('');
  }

  // Công cụ tạo đồ thị hàm số SVG chuẩn cho môn Toán
  function safeCompileMathExpr(expr) {
    let s = String(expr || 'x^2').trim();
    // Chuyển cú pháp toán học quen thuộc sang JS Math
    s = s.replace(/\^/g, '**')
      .replace(/\b(sin|cos|tan|sqrt|abs|log|exp|pow|min|max|floor|ceil)\b/g, 'Math.$1')
      .replace(/\bln\b/g, 'Math.log')
      .replace(/\bpi\b/gi, 'Math.PI')
      .replace(/\be\b/g, 'Math.E')
      .replace(/(\d)(x)/gi, '$1*$2')
      .replace(/(\d)\(/g, '$1*(')
      .replace(/\)(x)/gi, ')*$1');
    // Chặn các ký tự nguy hiểm ngoài biểu thức toán học
    if (/[^0-9xX+\-*/().,\sMathsincoqrtablgexpwmfuPI_E]/.test(s.replace(/Math\.[a-zA-Z]+/g, ''))) {
      throw new Error('Biểu thức hàm số chứa kí tự không hợp lệ.');
    }
    const fn = new Function('x', `return (${s});`);
    return fn;
  }

  function formatSvgMathExprTspans(expr) {
    let s = String(expr || '')
      .replace(/\$/g, '')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/\\cdot/g, '·')
      .replace(/\\times/g, '×')
      .replace(/(\d)\s*\*\s*([a-zA-Z(])/g, '$1$2')
      .replace(/\s-\s/g, ' − ')
      .replace(/([=,(])\s*-/g, '$1 −')
      .trim();

    let out = '';
    let i = 0;
    let pendingDy = 0;
    const emitPlain = (txt, italic) => {
      if (!txt) return '';
      const dyAttr = pendingDy !== 0 ? ` dy="${pendingDy}"` : '';
      pendingDy = 0;
      const styleAttr = italic ? ' font-style="italic"' : '';
      if (!dyAttr && !styleAttr) return escapeHtml(txt);
      return `<tspan${styleAttr}${dyAttr}>${escapeHtml(txt)}</tspan>`;
    };

    while (i < s.length) {
      const ch = s[i];
      if ((ch === '^' || ch === '_') && i + 1 < s.length) {
        const isSup = ch === '^';
        i++;
        let scriptText = '';
        if (s[i] === '{') {
          const endB = s.indexOf('}', i + 1);
          if (endB !== -1) {
            scriptText = s.slice(i + 1, endB);
            i = endB + 1;
          } else {
            scriptText = s[i++];
          }
        } else {
          const mTok = s.slice(i).match(/^(?:[+-]?\d+|[a-zA-Z])/);
          if (mTok) {
            scriptText = mTok[0];
            i += mTok[0].length;
          }
        }
        if (scriptText) {
          const shift = isSup ? -4.5 : 3.5;
          const curDy = shift + pendingDy;
          out += `<tspan font-size="9" font-weight="600" dy="${curDy}">${escapeHtml(scriptText)}</tspan>`;
          pendingDy = -shift;
          continue;
        }
      }
      if (/[a-zA-Z]/.test(ch)) {
        let j = i;
        while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
        const word = s.slice(i, j);
        const isMathFunc = /^(sin|cos|tan|cot|log|ln|lim|exp|sqrt)$/i.test(word);
        out += emitPlain(word, !isMathFunc && word.length === 1);
        i = j;
        continue;
      }
      out += emitPlain(ch, false);
      i++;
    }
    return out;
  }

  function formatSvgMathLabel(label) {
    const raw = String(label || '').trim();
    if (!raw) return '';
    // Tách phần mô tả tiếng Việt đứng trước biểu thức toán học (nếu có)
    const mSplit = raw.match(/^(.*?(?:hàm số|đồ thị|parabol|đường thẳng|của|là)\s+)([a-zA-Z0-9\\(\[].*)$/i);
    if (mSplit && /[=^_\\]/.test(mSplit[2])) {
      return `${escapeHtml(mSplit[1])}${formatSvgMathExprTspans(mSplit[2])}`;
    }
    if (/[=^_\\]/.test(raw)) {
      return formatSvgMathExprTspans(raw);
    }
    return escapeHtml(raw);
  }

  function upgradeSvgStringMathTitle(svgStr) {
    const src = String(svgStr || '');
    if (!src || !src.includes('<svg') || src.includes('<tspan')) return src;
    const titleRe = /<text\b([^>]*\sy="16"[^>]*)>([^<]+)<\/text>/;
    const m = src.match(titleRe);
    if (!m) return src;
    const attrs = m[1];
    const rawTitle = m[2]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"');
    const formatted = formatSvgMathLabel(rawTitle);
    let updated = src;
    // Mở rộng lề trên trong viewBox thêm 14px để tiêu đề không đè mũi tên trục Oy
    updated = updated.replace(/viewBox="0\s+0\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)"/, (_, w, h) => {
      const nh = Number(h) + 14;
      return `viewBox="0 -14 ${w} ${nh}"`;
    });
    updated = updated.replace(/<rect\s+width="([^"]+)"\s+height="([^"]+)"\s+fill="#ffffff"\/>/, (_, w, h) => {
      const nh = Number(h) + 14;
      return `<rect x="0" y="-14" width="${w}" height="${nh}" fill="#ffffff"/>`;
    });
    const newAttrs = attrs.replace(/\sy="16"/, ' y="2" font-family="Times New Roman, serif"');
    updated = updated.replace(titleRe, `<text${newAttrs}>${formatted}</text>`);
    return updated;
  }

  function buildFunctionGraphSvg(opts) {
    const {
      expr = 'x^2 - 2*x - 3',
      expr2 = '',
      xmin = -4, xmax = 6,
      ymin = -5, ymax = 6,
      width = 360, height = 270,
      label = ''
    } = opts || {};

    const pad = 28;
    const topPad = label ? 44 : 28;
    const plotW = width - 2 * pad;
    const plotH = height - topPad - pad;
    const toPx = (x) => pad + ((x - xmin) / (xmax - xmin)) * plotW;
    const toPy = (y) => topPad + ((ymax - y) / (ymax - ymin)) * plotH;

    let gridLines = '';
    for (let x = Math.ceil(xmin); x <= Math.floor(xmax); x++) {
      const px = toPx(x);
      gridLines += `<line x1="${px.toFixed(1)}" y1="${topPad}" x2="${px.toFixed(1)}" y2="${height - pad}" stroke="#e2e8f0" stroke-width="1"/>`;
      if (x !== 0) {
        const ay = (ymin <= 0 && ymax >= 0) ? toPy(0) + 12 : height - pad + 12;
        gridLines += `<text x="${px.toFixed(1)}" y="${ay.toFixed(1)}" font-size="10" text-anchor="middle" fill="#475569">${x}</text>`;
      }
    }
    for (let y = Math.ceil(ymin); y <= Math.floor(ymax); y++) {
      const py = toPy(y);
      gridLines += `<line x1="${pad}" y1="${py.toFixed(1)}" x2="${width - pad}" y2="${py.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
      if (y !== 0) {
        const ax = (xmin <= 0 && xmax >= 0) ? toPx(0) - 6 : pad - 6;
        gridLines += `<text x="${ax.toFixed(1)}" y="${(py + 3).toFixed(1)}" font-size="10" text-anchor="end" fill="#475569">${y}</text>`;
      }
    }

    let axes = '';
    if (ymin <= 0 && ymax >= 0) {
      const y0 = toPy(0);
      axes += `<line x1="${pad - 8}" y1="${y0.toFixed(1)}" x2="${width - pad + 10}" y2="${y0.toFixed(1)}" stroke="#0f172a" stroke-width="1.4" marker-end="url(#arrow)"/>`;
      axes += `<text x="${width - pad + 14}" y="${(y0 + 4).toFixed(1)}" font-size="12" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" fill="#0f172a">x</text>`;
    }
    if (xmin <= 0 && xmax >= 0) {
      const x0 = toPx(0);
      axes += `<line x1="${x0.toFixed(1)}" y1="${height - pad + 8}" x2="${x0.toFixed(1)}" y2="${topPad - 10}" stroke="#0f172a" stroke-width="1.4" marker-end="url(#arrow)"/>`;
      axes += `<text x="${(x0 + 6).toFixed(1)}" y="${topPad - 8}" font-size="12" font-family="Times New Roman, serif" font-style="italic" font-weight="bold" fill="#0f172a">y</text>`;
    }
    if (xmin <= 0 && xmax >= 0 && ymin <= 0 && ymax >= 0) {
      axes += `<text x="${(toPx(0) - 9).toFixed(1)}" y="${(toPy(0) + 12).toFixed(1)}" font-size="11" font-family="Times New Roman, serif" font-style="italic" fill="#0f172a">O</text>`;
    }

    function traceCurve(expression, color) {
      if (!expression || !expression.trim()) return '';
      const fn = safeCompileMathExpr(expression);
      const steps = 280;
      const dx = (xmax - xmin) / steps;
      let path = '';
      let prevY = null;
      let drawing = false;
      for (let i = 0; i <= steps; i++) {
        const x = xmin + i * dx;
        let y;
        try { y = fn(x); } catch (e) { y = NaN; }
        if (!Number.isFinite(y) || y < ymin - 2 || y > ymax + 2 || (prevY !== null && Math.abs(y - prevY) > (ymax - ymin) * 0.75)) {
          drawing = false;
          prevY = Number.isFinite(y) ? y : null;
          continue;
        }
        const px = toPx(x).toFixed(1);
        const py = toPy(y).toFixed(1);
        path += drawing ? ` L ${px} ${py}` : ` M ${px} ${py}`;
        drawing = true;
        prevY = y;
      }
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="2.2" clip-path="url(#plotArea)"/>`;
    }

    const curve1 = traceCurve(expr, '#1d4ed8');
    const curve2 = expr2 ? traceCurve(expr2, '#dc2626') : '';
    const titleEl = label ? `<text x="${width / 2}" y="18" font-size="12.5" font-family="Times New Roman, serif" font-weight="bold" text-anchor="middle" fill="#0f172a">${formatSvgMathLabel(label)}</text>` : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f172a"/>
    </marker>
    <clipPath id="plotArea">
      <rect x="${pad}" y="${topPad}" width="${plotW}" height="${plotH}"/>
    </clipPath>
  </defs>
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  ${titleEl}
  ${gridLines}
  ${axes}
  ${curve1}
  ${curve2}
</svg>`;
  }

  // Chuyển SVG string sang PNG base64 để nhúng vào file Word (.docx)
  function svgToPngDataUrl(svgString, width = 360, height = 270) {
    return new Promise((resolve) => {
      try {
        const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = function () {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = width * 2;
            canvas.height = height * 2;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const png = canvas.toDataURL('image/png');
            URL.revokeObjectURL(url);
            resolve(png);
          } catch (err) {
            URL.revokeObjectURL(url);
            resolve(null);
          }
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      } catch (e) {
        resolve(null);
      }
    });
  }

  // ================= BẢNG BIẾN THIÊN CHUẨN SÁCH GIÁO KHOA (SVG) =================
  function cleanBbtExprText(raw) {
    let s = String(raw || '').trim();
    s = s.replace(/^\$+|\$+$/g, '').replace(/^\\\(|\\\)$/g, '').trim();
    s = s
      .replace(/\\infty\b/g, '∞')
      .replace(/\\pm\b/g, '±')
      .replace(/\\mp\b/g, '∓')
      .replace(/\\pi\b/g, 'π')
      .replace(/\\le\b|\\leq\b/g, '≤')
      .replace(/\\ge\b|\\geq\b/g, '≥')
      .replace(/\\ne\b|\\neq\b/g, '≠')
      .replace(/\\cdot\b|\\times\b/g, '·')
      .replace(/\\left\(/g, '(').replace(/\\right\)/g, ')')
      .replace(/\\left\[/g, '[').replace(/\\right\]/g, ']')
      .replace(/\\left\|/g, '|').replace(/\\right\|/g, '|')
      .replace(/\\\{/g, '{').replace(/\\\}/g, '}')
      .replace(/\\prime\b/g, '′')
      .replace(/\\,/g, ' ').replace(/\\;/g, ' ')
      .replace(/\\(?:text|mathrm|textbf|textit)\{([^{}]*)\}/g, '$1')
      .replace(/'/g, '′')
      .trim();
    // Hàm căn bậc hai dạng \sqrt{a} -> √a hoặc √(a)
    for (let i = 0; i < 3; i++) {
      s = s.replace(/\\sqrt\{([^{}]+)\}/g, (_, inside) => {
        const t = inside.trim();
        return t.length <= 2 ? `√${t}` : `√(${t})`;
      });
    }
    return s;
  }

  function formatInlineBbtTspans(expr) {
    let s = String(expr || '')
      .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
      .replace(/-/g, '−')
      .trim();
    let out = '';
    let i = 0;
    let pendingDy = 0;
    let charUnits = 0;
    const emitPlain = (txt, italic) => {
      if (!txt) return '';
      charUnits += txt.length;
      const dyAttr = pendingDy !== 0 ? ` dy="${pendingDy}"` : '';
      pendingDy = 0;
      const styleAttr = italic ? ' font-style="italic"' : '';
      if (!dyAttr && !styleAttr) return escapeHtml(txt);
      return `<tspan${styleAttr}${dyAttr}>${escapeHtml(txt)}</tspan>`;
    };

    while (i < s.length) {
      const ch = s[i];
      if ((ch === '^' || ch === '_') && i + 1 < s.length) {
        const isSup = ch === '^';
        i++;
        let scriptText = '';
        if (s[i] === '{') {
          const endB = s.indexOf('}', i + 1);
          if (endB !== -1) {
            scriptText = s.slice(i + 1, endB);
            i = endB + 1;
          } else {
            scriptText = s[i++];
          }
        } else {
          const mTok = s.slice(i).match(/^(?:[+−-]?\d+|[a-zA-Z′])/);
          if (mTok) {
            scriptText = mTok[0];
            i += mTok[0].length;
          }
        }
        if (scriptText) {
          charUnits += scriptText.length * 0.65;
          const shift = isSup ? -4.5 : 3.5;
          const curDy = shift + pendingDy;
          out += `<tspan font-size="9.5" dy="${curDy}">${escapeHtml(scriptText)}</tspan>`;
          pendingDy = -shift;
          continue;
        }
      }
      if (/[a-zA-Z]/.test(ch)) {
        let j = i;
        while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
        const word = s.slice(i, j);
        const isFunc = /^(sin|cos|tan|cot|log|ln|lim|exp|max|min)$/i.test(word);
        out += emitPlain(word, !isFunc && word.length <= 2);
        i = j;
        continue;
      }
      out += emitPlain(ch, false);
      i++;
    }
    return { tspans: out, charUnits };
  }

  function renderBbtMathSvg(rawExpr, cx, cy, opts) {
    const o = opts || {};
    const fontSize = o.fontSize || 14;
    const anchor = o.anchor || 'middle';
    const fontFamily = "'Times New Roman', Times, serif";
    const s = cleanBbtExprText(rawExpr);
    if (!s) return { svg: '', approxWidth: 0, approxHalfW: 0 };

    const mFrac = s.match(/^([+-]?)\s*\\frac\{([^{}]+)\}\{([^{}]+)\}$/);
    if (mFrac) {
      const sign = mFrac[1] === '-' ? '−' : mFrac[1];
      const num = formatInlineBbtTspans(mFrac[2]);
      const den = formatInlineBbtTspans(mFrac[3]);
      const barW = Math.max(16, Math.max(num.charUnits, den.charUnits) * (fontSize * 0.5) + 6);
      const signW = sign ? 10 : 0;
      const totalW = signW + barW;
      let fracCx = cx;
      if (anchor === 'start') fracCx = cx + signW + barW / 2;
      else if (anchor === 'end') fracCx = cx - barW / 2;
      else fracCx = cx + signW / 2;

      const signX = fracCx - barW / 2 - 4;
      const smallFs = Math.max(10.5, fontSize - 2.2);
      const svg = `<g font-family="${fontFamily}" fill="#000000">
        ${sign ? `<text x="${signX.toFixed(1)}" y="${(cy + 4.5).toFixed(1)}" font-size="${fontSize}" text-anchor="end">${escapeHtml(sign)}</text>` : ''}
        <text x="${fracCx.toFixed(1)}" y="${(cy - 3.8).toFixed(1)}" font-size="${smallFs}" text-anchor="middle">${num.tspans}</text>
        <line x1="${(fracCx - barW / 2).toFixed(1)}" y1="${(cy - 0.5).toFixed(1)}" x2="${(fracCx + barW / 2).toFixed(1)}" y2="${(cy - 0.5).toFixed(1)}" stroke="#000000" stroke-width="0.95"/>
        <text x="${fracCx.toFixed(1)}" y="${(cy + 10.5).toFixed(1)}" font-size="${smallFs}" text-anchor="middle">${den.tspans}</text>
      </g>`;
      return { svg, approxWidth: totalW, approxHalfW: totalW / 2 };
    }

    const parsed = formatInlineBbtTspans(s);
    const approxWidth = Math.max(8, parsed.charUnits * (fontSize * 0.56));
    const svg = `<text x="${cx.toFixed(1)}" y="${(cy + 4.5).toFixed(1)}" font-size="${fontSize}" font-family="${fontFamily}" text-anchor="${anchor}" fill="#000000">${parsed.tspans}</text>`;
    return { svg, approxWidth, approxHalfW: approxWidth / 2 };
  }

  function normalizeGridRowsToText(rows) {
    return (rows || []).map(r => (r || []).map(c => (c && typeof c === 'object' && 'text' in c) ? String(c.text || '') : String(c || '')));
  }

  function stripBbtToken(t) {
    return String(t || '').replace(/\$/g, '').replace(/\s+/g, '').replace(/\\prime\b/g, '′').replace(/'/g, '′').trim();
  }

  function collapseMultiRowYGrid(grid) {
    if (!Array.isArray(grid) || grid.length < 4 || grid.length > 6) return grid;
    const c0 = stripBbtToken((grid[0] && grid[0][0]) || '').toLowerCase();
    const c1 = stripBbtToken((grid[1] && grid[1][0]) || '').toLowerCase();
    if (!/^(?:x|t|u)$/.test(c0)) return grid;
    const hasYPrime = /^(?:y′|y\^\{?′\}?|f′(?:\([^)]*\))?|g′(?:\([^)]*\))?|h′(?:\([^)]*\))?)$/.test(c1);
    const yStartRow = hasYPrime ? 2 : 1;
    let yLabelRaw = '';
    for (let r = yStartRow; r < grid.length; r++) {
      const lbl = stripBbtToken((grid[r] && grid[r][0]) || '').toLowerCase();
      if (!lbl) continue;
      if (/^(?:y|f(?:\([^)]*\))?|g(?:\([^)]*\))?|h(?:\([^)]*\))?)$/.test(lbl)) {
        yLabelRaw = grid[r][0];
      } else {
        return grid; // Một hàng khác không phải phần thân của hàng y
      }
    }
    if (!yLabelRaw) return grid;

    let maxCols = 0;
    grid.forEach(row => { if (row.length > maxCols) maxCols = row.length; });
    const mergedYRow = [yLabelRaw];
    for (let col = 1; col < maxCols; col++) {
      let picked = '';
      for (let r = yStartRow; r < grid.length; r++) {
        const cell = String((grid[r] && grid[r][col]) || '').trim();
        if (!cell || isArrowOnlyToken(cell)) continue;
        picked = cell;
        break;
      }
      mergedYRow.push(picked);
    }
    return hasYPrime ? [grid[0], grid[1], mergedYRow] : [grid[0], mergedYRow];
  }

  function isVariationTableRows(rows) {
    const grid = collapseMultiRowYGrid(normalizeGridRowsToText(rows));
    if (grid.length < 2 || grid.length > 3 || (grid[0] || []).length < 3) return false;
    const c0 = stripBbtToken(grid[0][0]).toLowerCase();
    if (!/^(?:x|t|u)$/.test(c0)) return false;

    if (grid.length === 3) {
      const c1 = stripBbtToken(grid[1][0]).toLowerCase();
      const c2 = stripBbtToken(grid[2][0]).toLowerCase();
      const c1Ok = /^(?:y′|y\^\{?′\}?|f′(?:\([^)]*\))?|g′(?:\([^)]*\))?|h′(?:\([^)]*\))?)$/.test(c1);
      const c2Ok = /^(?:y|f(?:\([^)]*\))?|g(?:\([^)]*\))?|h(?:\([^)]*\))?)$/.test(c2);
      if (!c1Ok || !c2Ok) return false;
      const r0Txt = grid[0].slice(1).join(' ');
      const r1Txt = grid[1].slice(1).join(' ');
      const r2Txt = grid[2].slice(1).join(' ');
      return /∞|\\infty|\+|-|−|0|\|\||→|↗|↘|↑|↓|\\to|\\nearrow|\\searrow/.test(`${r0Txt} ${r1Txt} ${r2Txt}`);
    }

    // BBT 2 hàng (lớp 10): x và y
    const c1 = stripBbtToken(grid[1][0]).toLowerCase();
    if (!/^(?:y|f(?:\([^)]*\))?|g(?:\([^)]*\))?|h(?:\([^)]*\))?)$/.test(c1)) return false;
    const r0Txt = grid[0].slice(1).join(' ');
    const r1Txt = grid[1].slice(1).join(' ');
    return /∞|\\infty/.test(r0Txt) && /(?:→|↗|↘|↑|↓|\\to|\\nearrow|\\searrow|∞|\\infty)/.test(r1Txt);
  }

  function isArrowOnlyToken(raw) {
    const s = cleanBbtExprText(raw).replace(/\s+/g, '');
    if (!s) return true;
    return /^(?:→|↗|↘|↑|↓|\\to|\\rightarrow|\\nearrow|\\searrow|\\uparrow|\\downarrow)+$/.test(s);
  }

  function parseVariationTableFromGrid(rows) {
    const grid = collapseMultiRowYGrid(normalizeGridRowsToText(rows));
    if (!isVariationTableRows(grid)) return null;

    const xLabel = cleanBbtExprText(grid[0][0]) || 'x';
    const hasYPrime = grid.length === 3;
    const yPrimeLabel = hasYPrime ? (cleanBbtExprText(grid[1][0]) || "y'") : '';
    const yLabel = cleanBbtExprText(grid[hasYPrime ? 2 : 1][0]) || 'y';

    const x = [];
    grid[0].slice(1).forEach(cell => {
      const cleaned = cleanBbtExprText(cell);
      if (cleaned) x.push(cell.trim());
    });
    if (x.length < 2) return null;

    const nIntervals = x.length - 1;
    const nInner = Math.max(0, x.length - 2);
    const yPrimeSigns = Array(nIntervals).fill('');
    const yPrimeNodes = Array(nInner).fill('');

    if (hasYPrime) {
      const rawTokens = [];
      grid[1].slice(1).forEach(cell => {
        const cleaned = cleanBbtExprText(cell).replace(/\s+/g, '');
        if (!cleaned) return;
        rawTokens.push(cleaned);
      });

      const normSign = (tok) => {
        const lo = String(tok || '').toLowerCase();
        if (lo === '+' || lo === 'plus' || lo === 'pos' || lo === 'dương') return '+';
        if (lo === '-' || lo === '−' || lo === 'minus' || lo === 'neg' || lo === 'âm') return '-';
        return '';
      };
      const normNode = (tok) => {
        const lo = String(tok || '').toLowerCase();
        if (lo === '||' || lo === '∥' || /\\parallel/.test(lo) || lo === 'asymptote' || lo === 'double') return '||';
        if (lo === '|') return '|';
        if (lo === '0' || lo === 'zero') return '0';
        return '';
      };

      let ti = 0;
      for (let i = 0; i < nIntervals; i++) {
        if (ti < rawTokens.length) {
          const s = normSign(rawTokens[ti]);
          if (s) { yPrimeSigns[i] = s; ti++; }
        }
        if (i < nInner && ti < rawTokens.length) {
          const nd = normNode(rawTokens[ti]);
          if (nd) { yPrimeNodes[i] = nd; ti++; }
        }
      }
      // Nếu bảng AI bị cắt mất dấu ở khoảng cuối sau khi ghi số 0/||, tự suy dấu ngược lại ở điểm cực trị '0'
      if (nIntervals >= 2 && !yPrimeSigns[nIntervals - 1] && yPrimeNodes[nInner - 1] === '0') {
        const prev = yPrimeSigns[nIntervals - 2];
        if (prev === '+') yPrimeSigns[nIntervals - 1] = '-';
        else if (prev === '-') yPrimeSigns[nIntervals - 1] = '+';
      }
    }

    // Parse hàng y
    const yRawCells = grid[hasYPrime ? 2 : 1].slice(1);
    const yTokens = [];
    for (let k = 0; k < yRawCells.length; k++) {
      const c = yRawCells[k].trim();
      if (!c || isArrowOnlyToken(c)) continue;
      // Kiểm tra tiệm cận đứng viết gộp "a || b" trong 1 ô
      if (/\|\||∥|\\parallel/.test(c)) {
        const parts = c.split(/\|\||∥|\\parallel/);
        const left = (parts[0] || '').trim();
        const right = (parts[1] || '').trim();
        if (!left && !right && yTokens.length > 0 && k + 1 < yRawCells.length) {
          const prevVal = typeof yTokens[yTokens.length - 1] === 'string' ? yTokens[yTokens.length - 1] : '';
          let nextVal = '';
          while (k + 1 < yRawCells.length) {
            const nxt = yRawCells[k + 1].trim();
            k++;
            if (nxt && !isArrowOnlyToken(nxt)) { nextVal = nxt; break; }
          }
          yTokens[yTokens.length - 1] = { isAsymptote: true, left: prevVal, right: nextVal };
          continue;
        }
        yTokens.push({ isAsymptote: true, left, right });
        continue;
      }
      yTokens.push(c);
    }

    const y = Array(x.length).fill('');
    if (yTokens.length >= x.length) {
      for (let i = 0; i < x.length; i++) y[i] = yTokens[i];
    } else {
      for (let i = 0; i < yTokens.length && i < x.length; i++) y[i] = yTokens[i];
    }

    // BBT 2 hàng (parabol): suy dấu mũi tên theo giá trị hai đầu nếu chưa có hàng y'
    if (!hasYPrime) {
      for (let i = 0; i < nIntervals; i++) {
        const a = cleanBbtExprText(typeof y[i] === 'string' ? y[i] : '');
        const b = cleanBbtExprText(typeof y[i + 1] === 'string' ? y[i + 1] : '');
        if (/^\+?\s*∞$/.test(a) || /^−∞$/.test(b)) yPrimeSigns[i] = '-';
        else if (/^−∞$/.test(a) || /^\+?\s*∞$/.test(b)) yPrimeSigns[i] = '+';
        else {
          const na = Number(a.replace('−', '-'));
          const nb = Number(b.replace('−', '-'));
          if (Number.isFinite(na) && Number.isFinite(nb)) {
            yPrimeSigns[i] = nb >= na ? '+' : '-';
          }
        }
      }
    }

    return { xLabel, yPrimeLabel, yLabel, x, yPrimeSigns, yPrimeNodes, y };
  }

  function parseBbtYNumericRank(val) {
    const rawStr = (val && typeof val === 'object') ? String(val.right || val.left || '') : String(val || '');
    const c = cleanBbtExprText(rawStr).replace(/\s+/g, '');
    if (!c) return NaN;
    if (/^−∞$|^-∞$/.test(c)) return -Infinity;
    if (/^\+?∞$/.test(c)) return Infinity;

    const evalSimpleAtom = (expr) => {
      let s = String(expr || '').trim().replace(/−/g, '-').replace(/,/g, '.');
      if (!s) return NaN;
      // Phân số LaTeX \frac{a}{b} hoặc a/b
      const mFrac = s.match(/^([+-]?)\\frac\{([^{}]+)\}\{([^{}]+)\}$/);
      if (mFrac) {
        const sign = mFrac[1] === '-' ? -1 : 1;
        const a = evalSimpleAtom(mFrac[2]);
        const b = evalSimpleAtom(mFrac[3]);
        return (Number.isFinite(a) && Number.isFinite(b) && b !== 0) ? (sign * a) / b : NaN;
      }
      if (s.includes('/') && !s.includes('\\')) {
        const parts = s.split('/');
        if (parts.length === 2) {
          const a = evalSimpleAtom(parts[0]);
          const b = evalSimpleAtom(parts[1]);
          return (Number.isFinite(a) && Number.isFinite(b) && b !== 0) ? a / b : NaN;
        }
      }
      // Hằng số π, e và căn bậc hai √k hoặc \sqrt{k}
      const mSqrt = s.match(/^([+-]?\d*(?:\.\d+)?)?(?:√|\\sqrt\{?)(\d+(?:\.\d+)?)\}?$/);
      if (mSqrt) {
        const coefRaw = mSqrt[1];
        const coef = (!coefRaw || coefRaw === '+') ? 1 : (coefRaw === '-' ? -1 : Number(coefRaw));
        const rad = Number(mSqrt[2]);
        return (Number.isFinite(coef) && Number.isFinite(rad) && rad >= 0) ? coef * Math.sqrt(rad) : NaN;
      }
      if (s === 'π' || s === '+π') return Math.PI;
      if (s === '-π') return -Math.PI;
      if (s === 'e' || s === '+e') return Math.E;
      if (s === '-e') return -Math.E;
      const num = Number(s);
      return Number.isFinite(num) ? num : NaN;
    };

    return evalSimpleAtom(c);
  }

  function inferForcedBbtSign(leftVal, rightVal) {
    const ra = parseBbtYNumericRank(leftVal);
    const rb = parseBbtYNumericRank(rightVal);
    if (ra === -Infinity || rb === Infinity) return '+';
    if (ra === Infinity || rb === -Infinity) return '-';
    if (Number.isFinite(ra) && Number.isFinite(rb) && Math.abs(rb - ra) > 1e-9) {
      return rb > ra ? '+' : '-';
    }
    return '';
  }

  function buildVariationTableSvg(spec) {
    if (!spec || !Array.isArray(spec.x) || spec.x.length < 2) return '';
    const xNodes = spec.x.map(v => String(v || '').trim());
    const nIntervals = xNodes.length - 1;
    const nInner = Math.max(0, xNodes.length - 2);
    const xLabel = String(spec.xLabel || 'x');
    const yPrimeLabel = spec.yPrimeLabel !== undefined ? String(spec.yPrimeLabel) : "y'";
    const hasYPrime = Boolean(yPrimeLabel.trim());
    const yLabel = String(spec.yLabel || 'y');
    const yNodesRaw = Array.isArray(spec.y) ? spec.y : [];

    const normalizeSignToken = (raw) => {
      const s = String(raw || '').trim().toLowerCase();
      if (s === '+' || s === 'plus' || s === 'pos' || s === 'dương') return '+';
      if (s === '-' || s === '−' || s === 'minus' || s === 'neg' || s === 'âm') return '-';
      return '';
    };
    const normalizeNodeToken = (raw) => {
      const s = String(raw || '').trim().toLowerCase();
      if (s === '||' || s === '∥' || /\\parallel/.test(s) || s === 'asymptote' || s === 'double' || s === 'kxd') return '||';
      if (s === '|') return '|';
      if (s === '0' || s === 'zero') return '0';
      if (s === '+' || s === '-' || s === '−' || s === 'plus' || s === 'minus') return '';
      return String(raw || '').trim();
    };

    // Ràng buộc đơn điệu toán học nghiêm ngặt: trên mỗi khoảng liên tục (x_i, x_{i+1}),
    // dấu y' và chiều mũi tên PHẢI khớp tuyệt đối với cặp giá trị y[i] -> y[i+1] (chặn lỗi vẽ -1 ↘ +∞).
    const yPrimeSigns = Array.from({ length: nIntervals }, (_, i) => {
      const rawSign = normalizeSignToken(spec.yPrimeSigns && spec.yPrimeSigns[i]);
      const leftObj = yNodesRaw[i];
      const rightObj = yNodesRaw[i + 1];
      const aVal = (leftObj && typeof leftObj === 'object') ? leftObj.right : leftObj;
      const bVal = (rightObj && typeof rightObj === 'object') ? rightObj.left : rightObj;
      const forced = inferForcedBbtSign(aVal, bVal);
      if (forced) return forced;
      return rawSign;
    });
    const yPrimeNodes = Array.from({ length: nInner }, (_, i) => {
      let nd = normalizeNodeToken(spec.yPrimeNodes && spec.yPrimeNodes[i]);
      if (!nd && yPrimeSigns[i] && yPrimeSigns[i + 1] && yPrimeSigns[i] !== yPrimeSigns[i + 1]) {
        const yv = yNodesRaw[i + 1];
        const isAsym = (yv && typeof yv === 'object' && yv.isAsymptote) || (typeof yv === 'string' && /\|\||∥/.test(yv));
        nd = isAsym ? '||' : '0';
      }
      return nd;
    });

    const maxLblLen = Math.max(cleanBbtExprText(xLabel).length, cleanBbtExprText(yPrimeLabel).length, cleanBbtExprText(yLabel).length);
    const labelW = Math.max(54, Math.min(72, maxLblLen * 9 + 26));
    const width = Math.min(540, labelW + Math.max(360, nIntervals * 108));
    const rowXH = 34;
    const rowYPH = hasYPrime ? 34 : 0;
    const rowYH = 108;
    const height = rowXH + rowYPH + rowYH;

    const xPad = 30;
    const xStart = labelW + xPad;
    const xEnd = width - xPad;
    const nodeX = xNodes.map((_, i) => xStart + (i * (xEnd - xStart)) / nIntervals);

    const parts = [];
    // Nền trắng & khung viền chuẩn SGK
    parts.push(`<rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="#ffffff" stroke="#000000" stroke-width="1.2"/>`);
    parts.push(`<line x1="${labelW}" y1="1" x2="${labelW}" y2="${height - 1}" stroke="#000000" stroke-width="1.1"/>`);
    parts.push(`<line x1="1" y1="${rowXH}" x2="${width - 1}" y2="${rowXH}" stroke="#000000" stroke-width="1.1"/>`);
    if (hasYPrime) {
      parts.push(`<line x1="1" y1="${rowXH + rowYPH}" x2="${width - 1}" y2="${rowXH + rowYPH}" stroke="#000000" stroke-width="1.1"/>`);
    }

    // Nhãn cột đầu
    const lblCx = labelW / 2;
    parts.push(renderBbtMathSvg(xLabel, lblCx, rowXH / 2, { fontSize: 14 }).svg);
    if (hasYPrime) {
      parts.push(renderBbtMathSvg(yPrimeLabel, lblCx, rowXH + rowYPH / 2, { fontSize: 14 }).svg);
    }
    const yRowTop = rowXH + rowYPH;
    parts.push(renderBbtMathSvg(yLabel, lblCx, yRowTop + rowYH / 2, { fontSize: 14 }).svg);

    // Hàng x
    xNodes.forEach((xv, i) => {
      parts.push(renderBbtMathSvg(xv, nodeX[i], rowXH / 2, { fontSize: 13.5 }).svg);
    });

    // Hàng y' (dấu và điểm chia 0 / ||)
    if (hasYPrime) {
      const ypCy = rowXH + rowYPH / 2;
      for (let i = 0; i < nIntervals; i++) {
        if (yPrimeSigns[i]) {
          const midX = (nodeX[i] + nodeX[i + 1]) / 2;
          const signTxt = yPrimeSigns[i] === '-' ? '−' : '+';
          parts.push(`<text x="${midX.toFixed(1)}" y="${(ypCy + 4.5).toFixed(1)}" font-size="14" font-family="'Times New Roman', Times, serif" text-anchor="middle" fill="#000000">${signTxt}</text>`);
        }
      }
      for (let j = 1; j < xNodes.length - 1; j++) {
        const nd = yPrimeNodes[j - 1];
        const yVal = yNodesRaw[j];
        const isAsym = nd === '||' || nd === '∥' || (yVal && typeof yVal === 'object' && yVal.isAsymptote) || (typeof yVal === 'string' && /\|\||∥/.test(yVal));
        if (isAsym) {
          parts.push(`<line x1="${(nodeX[j] - 2.3).toFixed(1)}" y1="${rowXH}" x2="${(nodeX[j] - 2.3).toFixed(1)}" y2="${height - 1}" stroke="#000000" stroke-width="1.05"/>`);
          parts.push(`<line x1="${(nodeX[j] + 2.3).toFixed(1)}" y1="${rowXH}" x2="${(nodeX[j] + 2.3).toFixed(1)}" y2="${height - 1}" stroke="#000000" stroke-width="1.05"/>`);
        } else if (nd === '|') {
          parts.push(`<line x1="${nodeX[j].toFixed(1)}" y1="${rowXH}" x2="${nodeX[j].toFixed(1)}" y2="${rowXH + rowYPH}" stroke="#000000" stroke-width="1.05"/>`);
        } else if (nd) {
          parts.push(renderBbtMathSvg(nd, nodeX[j], ypCy, { fontSize: 13.5 }).svg);
        }
      }
    }

    // Hàng y: xác định cao/giữa/thấp cho từng mốc và vẽ mũi tên
    const yHigh = yRowTop + 22;
    const yMid = yRowTop + rowYH / 2;
    const yLow = yRowTop + rowYH - 20;
    const posToY = (pos) => (pos === 'top' ? yHigh : (pos === 'bottom' ? yLow : yMid));

    const nodeMeta = xNodes.map((_, j) => {
      const leftSign = j > 0 ? yPrimeSigns[j - 1] : '';
      const rightSign = j < nIntervals ? yPrimeSigns[j] : '';
      const raw = yNodesRaw[j];
      const nd = (j > 0 && j < xNodes.length - 1) ? yPrimeNodes[j - 1] : '';
      const isAsym = (j > 0 && j < xNodes.length - 1) && (nd === '||' || nd === '∥' || (raw && typeof raw === 'object' && raw.isAsymptote) || (typeof raw === 'string' && /\|\||∥/.test(raw)));

      if (isAsym) {
        let lVal = '';
        let rVal = '';
        let lPos = leftSign === '+' ? 'top' : (leftSign === '-' ? 'bottom' : 'top');
        let rPos = rightSign === '+' ? 'bottom' : (rightSign === '-' ? 'top' : 'bottom');
        if (raw && typeof raw === 'object') {
          lVal = raw.left || '';
          rVal = raw.right || '';
          if (raw.leftPos) lPos = raw.leftPos;
          if (raw.rightPos) rPos = raw.rightPos;
        } else if (typeof raw === 'string') {
          const sp = raw.split(/\|\||∥|\\parallel/);
          lVal = (sp[0] || '').trim();
          rVal = (sp[1] || '').trim();
        }
        const lCy = posToY(lPos);
        const rCy = posToY(rPos);
        const lObj = renderBbtMathSvg(lVal, nodeX[j] - 9, lCy, { fontSize: 13.5, anchor: 'end' });
        const rObj = renderBbtMathSvg(rVal, nodeX[j] + 9, rCy, { fontSize: 13.5, anchor: 'start' });
        if (lObj.svg) parts.push(lObj.svg);
        if (rObj.svg) parts.push(rObj.svg);
        return {
          isAsym: true,
          leftCy: lCy,
          leftEdgeX: nodeX[j] - 9 - (lObj.approxWidth || 0) - 6,
          rightCy: rCy,
          rightEdgeX: nodeX[j] + 9 + (rObj.approxWidth || 0) + 6
        };
      }

      let valText = '';
      let explicitPos = '';
      if (raw && typeof raw === 'object') {
        valText = String(raw.val !== undefined ? raw.val : (raw.text || ''));
        explicitPos = raw.pos || '';
      } else {
        valText = String(raw || '');
      }

      let pos = explicitPos;
      if (!pos) {
        if (j === 0) {
          pos = rightSign === '+' ? 'bottom' : (rightSign === '-' ? 'top' : 'mid');
        } else if (j === xNodes.length - 1) {
          pos = leftSign === '+' ? 'top' : (leftSign === '-' ? 'bottom' : 'mid');
        } else if (leftSign === '+' && rightSign === '-') {
          pos = 'top';
        } else if (leftSign === '-' && rightSign === '+') {
          pos = 'bottom';
        } else if (leftSign && leftSign === rightSign) {
          pos = 'mid';
        } else if (leftSign === '+' || rightSign === '-') {
          pos = 'top';
        } else if (leftSign === '-' || rightSign === '+') {
          pos = 'bottom';
        } else {
          pos = 'mid';
        }
      }

      const cy = posToY(pos);
      const rendered = renderBbtMathSvg(valText, nodeX[j], cy, { fontSize: 13.5, anchor: 'middle' });
      if (rendered.svg) parts.push(rendered.svg);
      const padH = rendered.svg ? Math.max(12, rendered.approxHalfW + 8) : 6;
      return {
        isAsym: false,
        cy,
        leftEdgeX: nodeX[j] - padH,
        rightEdgeX: nodeX[j] + padH
      };
    });

    // Vẽ mũi tên chéo cho từng khoảng
    for (let i = 0; i < nIntervals; i++) {
      const sign = yPrimeSigns[i];
      const leftN = nodeMeta[i];
      const rightN = nodeMeta[i + 1];
      let y1 = leftN.isAsym ? leftN.rightCy : leftN.cy;
      let y2 = rightN.isAsym ? rightN.leftCy : rightN.cy;
      if (!sign && y1 === y2) continue;

      if (sign === '+' && y1 <= y2) {
        y1 = yLow;
        y2 = yHigh;
      } else if (sign === '-' && y1 >= y2) {
        y1 = yHigh;
        y2 = yLow;
      }

      const x1 = leftN.rightEdgeX;
      const x2 = rightN.leftEdgeX;
      if (x2 - x1 < 16) continue;

      const dy = y2 - y1;
      const nudgeY = Math.abs(dy) > 10 ? Math.sign(dy) * 4 : 0;
      parts.push(`<line x1="${x1.toFixed(1)}" y1="${(y1 + nudgeY).toFixed(1)}" x2="${x2.toFixed(1)}" y2="${(y2 - nudgeY).toFixed(1)}" stroke="#000000" stroke-width="1.2" marker-end="url(#bbtArrow)"/>`);
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" data-kind="bbt" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <marker id="bbtArrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.2 L 10 5 L 0 8.8 L 2.2 5 z" fill="#000000"/>
    </marker>
  </defs>
  ${parts.join('\n  ')}
</svg>`;
  }

  function extractVariationTableSvgsFromText(rawText) {
    const out = [];
    if (!rawText) return out;
    const segments = String(rawText).split(/(```[a-zA-Z0-9]*\n[\s\S]*?```)/g);
    segments.forEach(seg => {
      if (!seg || /^```/.test(seg)) return;
      const chunks = splitContentAndLatexTables(seg);
      chunks.forEach(ch => {
        if (ch.type === 'table' && ch.table && isVariationTableRows(ch.table.rows)) {
          const spec = parseVariationTableFromGrid(ch.table.rows);
          const svg = spec ? buildVariationTableSvg(spec) : '';
          if (svg) out.push(svg);
        } else if (ch.type === 'text' && ch.value && ch.value.includes('|')) {
          const lines = String(ch.value).split('\n');
          const isSep = (ln) => /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*(?:\s*:?-{2,}:?\s*\|?)?\s*$/.test(ln);
          for (let i = 0; i < lines.length; i++) {
            if (hasPipeOutsideMath(lines[i])) {
              const rLines = [];
              let j = i;
              while (j < lines.length && hasPipeOutsideMath(lines[j]) && lines[j].trim().length > 0) {
                rLines.push(lines[j]);
                j++;
              }
              if (rLines.length >= 2) {
                const pRows = rLines.map(parseMarkdownPipeRow);
                const hasSep = isSep(rLines[1]);
                const dataRows = hasSep ? [pRows[0], ...pRows.slice(2)] : pRows;
                if (isVariationTableRows(dataRows)) {
                  const spec = parseVariationTableFromGrid(dataRows);
                  const svg = spec ? buildVariationTableSvg(spec) : '';
                  if (svg) out.push(svg);
                }
              }
              i = j - 1;
            }
          }
        }
      });
    });
    return out;
  }

  function hasInlineVariationTable(rawText) {
    if (!rawText) return false;
    const s = String(rawText);
    if (!s.includes('|') && !/\\begin\s*\{(?:array|tabular)\}/.test(s)) return false;
    return extractVariationTableSvgsFromText(s).length > 0;
  }

  function isDuplicateBbtVisual(q) {
    if (!q || !q.svg) return false;
    return String(q.svg).includes('data-kind="bbt"') && hasInlineVariationTable(q.content || '');
  }

  // Kiểm định & tự sửa Bảng biến thiên SVG đã lưu (phát hiện chữ plus/minus/zero, dấu y' sai hoặc mũi tên ngược toán học như -1 ↘ +∞)
  function inspectBbtSvg(svgStr) {
    const emptyRes = { isBbt: false, valid: true, issues: [], repairedSvg: '' };
    const s = String(svgStr || '').trim();
    if (!s || !s.includes('data-kind="bbt"')) return emptyRes;

    const issues = [];
    const hasWordCorrupt = />\s*(?:plus|minus|zero)\s*</i.test(s);
    if (hasWordCorrupt) {
      issues.push('Bảng biến thiên SVG chứa chữ lỗi "plus/minus/zero" thay cho kí hiệu toán học.');
    }

    // Xác định vạch chia cột nhãn và vạch chia hàng từ các thẻ <line>
    let labelW = 54;
    const hLines = [];
    const asymXs = [];
    const arrows = [];
    const lineRe = /<line\b([^>]*?)\/>/gi;
    let lm;
    const vertLines = [];
    while ((lm = lineRe.exec(s)) !== null) {
      const attrs = lm[1];
      const getAttr = (k) => {
        const m = attrs.match(new RegExp(`\\b${k}="([^"]*)"`, 'i'));
        return m ? m[1] : '';
      };
      const x1 = Number(getAttr('x1')), y1 = Number(getAttr('y1'));
      const x2 = Number(getAttr('x2')), y2 = Number(getAttr('y2'));
      if (attrs.includes('marker-end')) {
        arrows.push({ x1, y1, x2, y2 });
      } else if (Math.abs(y1 - y2) < 0.5 && x1 <= 2 && x2 > 150) {
        hLines.push(y1);
      } else if (Math.abs(x1 - x2) < 0.5 && y1 <= 2 && y2 > 80 && x1 >= 30 && x1 <= 100) {
        labelW = x1;
      } else if (Math.abs(x1 - x2) < 0.5 && y1 >= 25 && y2 > 100) {
        vertLines.push(x1);
      }
    }
    hLines.sort((a, b) => a - b);
    const rowXH = hLines[0] || 34;
    const hasYPrime = hLines.length >= 2;
    const yRowTop = hasYPrime ? hLines[1] : rowXH;

    // Nhận diện cặp vạch dọc tiệm cận đứng || (cách nhau ~4.6px)
    vertLines.sort((a, b) => a - b);
    for (let i = 0; i < vertLines.length - 1; i++) {
      if (Math.abs(vertLines[i + 1] - vertLines[i]) <= 8) {
        asymXs.push((vertLines[i] + vertLines[i + 1]) / 2);
        i++;
      }
    }

    const decodeSvgTxt = (inner) => String(inner || '')
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .trim();

    // Tách phân số <g>...</g> trước để không bị tách rời tử/mẫu thành 2 token riêng
    const tokens = [];
    const stripped = s.replace(/<g\b[^>]*>([\s\S]*?)<\/g>/gi, (full, body) => {
      const innerTexts = [];
      const tRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
      let tm;
      while ((tm = tRe.exec(body)) !== null) {
        const ax = Number((tm[1].match(/\bx="([^"]*)"/) || [])[1]);
        const ay = Number((tm[1].match(/\by="([^"]*)"/) || [])[1]);
        const txt = decodeSvgTxt(tm[2]);
        if (txt) innerTexts.push({ x: ax, y: ay, text: txt });
      }
      if (innerTexts.length >= 2) {
        innerTexts.sort((a, b) => a.y - b.y);
        let sign = '';
        let num = '', den = '';
        if (innerTexts.length === 3) {
          const signItem = innerTexts.find(t => /^[+-−]$/.test(t.text));
          const others = innerTexts.filter(t => t !== signItem).sort((a, b) => a.y - b.y);
          sign = signItem ? (signItem.text === '−' ? '-' : signItem.text) : '';
          num = others[0].text;
          den = others[1].text;
          tokens.push({ x: others[0].x, y: (others[0].y + others[1].y) / 2, text: `${sign}\\frac{${num}}{${den}}` });
        } else {
          num = innerTexts[0].text;
          den = innerTexts[1].text;
          tokens.push({ x: innerTexts[0].x, y: (innerTexts[0].y + innerTexts[1].y) / 2, text: `\\frac{${num}}{${den}}` });
        }
      }
      return '';
    });

    const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
    let tm;
    while ((tm = textRe.exec(stripped)) !== null) {
      const ax = Number((tm[1].match(/\bx="([^"]*)"/) || [])[1]);
      const ay = Number((tm[1].match(/\by="([^"]*)"/) || [])[1]);
      const txt = decodeSvgTxt(tm[2]);
      if (txt && Number.isFinite(ax) && Number.isFinite(ay)) {
        tokens.push({ x: ax, y: ay, text: txt });
      }
    }

    const labelToks = tokens.filter(t => t.x <= labelW + 2);
    const dataToks = tokens.filter(t => t.x > labelW + 2);

    const xLabel = (labelToks.find(t => t.y <= rowXH + 2) || {}).text || 'x';
    const yPrimeLabel = hasYPrime ? ((labelToks.find(t => t.y > rowXH && t.y <= yRowTop + 2) || {}).text || "y'") : '';
    const yLabel = (labelToks.find(t => t.y > yRowTop) || {}).text || 'y';

    const xItems = dataToks.filter(t => t.y <= rowXH + 2).sort((a, b) => a.x - b.x);
    if (xItems.length < 2) {
      return { isBbt: true, valid: issues.length === 0, issues, repairedSvg: '' };
    }

    const nIntervals = xItems.length - 1;
    const nInner = Math.max(0, xItems.length - 2);
    const ypItems = hasYPrime ? dataToks.filter(t => t.y > rowXH + 2 && t.y <= yRowTop + 2) : [];
    const yItems = dataToks.filter(t => t.y > yRowTop + 2);

    const normSignTok = (t) => {
      const lo = String(t || '').trim().toLowerCase();
      if (lo === '+' || lo === 'plus') return '+';
      if (lo === '-' || lo === '−' || lo === 'minus') return '-';
      return '';
    };

    const yPrimeSigns = Array(nIntervals).fill('');
    const yPrimeNodes = Array(nInner).fill('');

    if (hasYPrime) {
      for (let i = 0; i < nIntervals; i++) {
        const midX = (xItems[i].x + xItems[i + 1].x) / 2;
        const halfSpan = Math.abs(xItems[i + 1].x - xItems[i].x) * 0.35;
        const hit = ypItems.find(t => Math.abs(t.x - midX) <= halfSpan && normSignTok(t.text));
        if (hit) yPrimeSigns[i] = normSignTok(hit.text);
      }
      for (let j = 1; j < xItems.length - 1; j++) {
        const nx = xItems[j].x;
        if (asymXs.some(ax => Math.abs(ax - nx) <= 12)) {
          yPrimeNodes[j - 1] = '||';
        } else {
          const hit = ypItems.find(t => Math.abs(t.x - nx) <= 16);
          if (hit) {
            const lo = hit.text.toLowerCase();
            yPrimeNodes[j - 1] = (lo === 'zero' || lo === '0') ? '0' : hit.text;
          }
        }
      }
    }

    // Ghép các giá trị hàng y theo từng mốc x (kể cả giới hạn trái/phải quanh tiệm cận đứng)
    const yNodes = xItems.map((xi, j) => {
      const nx = xi.x;
      const isAsym = j > 0 && j < xItems.length - 1 && yPrimeNodes[j - 1] === '||';
      const leftBound = j === 0 ? labelW : (xItems[j - 1].x + nx) / 2;
      const rightBound = j === xItems.length - 1 ? 10000 : (nx + xItems[j + 1].x) / 2;
      const near = yItems.filter(t => t.x >= leftBound && t.x <= rightBound);
      if (isAsym) {
        const leftTok = near.filter(t => t.x < nx).sort((a, b) => Math.abs(a.x - nx) - Math.abs(b.x - nx))[0];
        const rightTok = near.filter(t => t.x > nx).sort((a, b) => Math.abs(a.x - nx) - Math.abs(b.x - nx))[0];
        return { isAsymptote: true, left: leftTok ? leftTok.text : '', right: rightTok ? rightTok.text : '' };
      }
      near.sort((a, b) => Math.abs(a.x - nx) - Math.abs(b.x - nx));
      return near[0] ? near[0].text : '';
    });

    // Kiểm tra mâu thuẫn toán học trên từng khoảng (x_i, x_{i+1})
    for (let i = 0; i < nIntervals; i++) {
      const leftObj = yNodes[i];
      const rightObj = yNodes[i + 1];
      const aVal = (leftObj && typeof leftObj === 'object') ? leftObj.right : leftObj;
      const bVal = (rightObj && typeof rightObj === 'object') ? rightObj.left : rightObj;
      const forced = inferForcedBbtSign(aVal, bVal);
      const ypSign = yPrimeSigns[i];
      const arr = arrows.find(a => a.x1 >= xItems[i].x - 10 && a.x2 <= xItems[i + 1].x + 10);
      const arrDir = arr ? (arr.y2 < arr.y1 - 3 ? '+' : (arr.y2 > arr.y1 + 3 ? '-' : '')) : '';

      if (forced && ypSign && ypSign !== forced) {
        issues.push(`Khoảng (${xItems[i].text}; ${xItems[i + 1].text}): giá trị y đi từ ${aVal} đến ${bVal} nên y' phải mang dấu "${forced}", nhưng bảng vẽ dấu "${ypSign}".`);
      }
      if (forced && arrDir && arrDir !== forced) {
        issues.push(`Khoảng (${xItems[i].text}; ${xItems[i + 1].text}): chiều mũi tên (${arrDir === '+' ? 'đi lên' : 'đi xuống'}) mâu thuẫn với giá trị y (${aVal} → ${bVal}).`);
      }
      if (!forced && ypSign && arrDir && ypSign !== arrDir) {
        issues.push(`Khoảng (${xItems[i].text}; ${xItems[i + 1].text}): dấu y' ("${ypSign}") ngược với chiều mũi tên.`);
      }
    }

    let repairedSvg = '';
    if (issues.length > 0) {
      try {
        repairedSvg = buildVariationTableSvg({
          xLabel,
          yPrimeLabel,
          yLabel,
          x: xItems.map(it => it.text),
          yPrimeSigns,
          yPrimeNodes,
          y: yNodes
        });
      } catch (e) {}
    }

    return {
      isBbt: true,
      valid: issues.length === 0,
      issues,
      repairedSvg
    };
  }

  // Trả về SVG an toàn & chuẩn xác cho câu hỏi: chặn lặp BBT (khi nội dung đã có bảng BBT) và tự sửa BBT SVG sai chiều toán học
  function getSafeVisualSvg(q) {
    if (!q || !q.svg) return '';
    const svgStr = String(q.svg).trim();
    if (!svgStr) return '';
    if (svgStr.includes('data-kind="bbt"')) {
      if (hasInlineVariationTable(q.content || '')) return '';
      const chk = inspectBbtSvg(svgStr);
      if (!chk.valid && chk.repairedSvg) return chk.repairedSvg;
    }
    return svgStr;
  }

  ExamApp.MathRenderer = {
    escapeHtml,
    highlightCode,
    repairCorruptedLatex,
    ensureMathSpacing,
    formatTexForSgkDisplay,
    normalizeSgkMathText,
    detectLatexErrors,
    detectQuestionLatexErrors,
    hasPipeOutsideMath,
    parseMarkdownPipeRow,
    parseLatexTable,
    splitContentAndLatexTables,
    renderTextWithMath,
    renderRichContent
  };

  ExamApp.GraphBuilder = {
    buildFunctionGraphSvg,
    buildVariationTableSvg,
    isVariationTableRows,
    parseVariationTableFromGrid,
    extractVariationTableSvgsFromText,
    hasInlineVariationTable,
    isDuplicateBbtVisual,
    inspectBbtSvg,
    getSafeVisualSvg,
    upgradeSvgStringMathTitle,
    svgToPngDataUrl
  };
})();
