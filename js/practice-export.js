window.ExamApp = window.ExamApp || {};

(function () {
  function escHtml(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function stripOptPrefix(text) {
    return String(text || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
  }

  function stripTfPrefix(text) {
    return String(text || '').replace(/^\s*[a-d][\.\)\:]\s+/i, '').trim();
  }

  function resolveExamPayload(profile, examSet) {
    const state = ExamApp.Store ? ExamApp.Store.getState() : { questionBank: [] };
    const orig = (ExamApp.Mixer && ExamApp.Mixer.resolveOriginalExamData)
      ? ExamApp.Mixer.resolveOriginalExamData(profile, state.questionBank || [], examSet || 'official')
      : { mcq: [], tf: [], short: [], essay: [] };
    return orig;
  }

  function triggerDownload(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // 1. Xuất Đề luyện tập Online tự chấm điểm chuẩn CV 7991 (.html độc lập — gửi thẳng qua Zalo/Drive cho học sinh PTDTNT ôn tối)
  function buildOnlinePracticeHtml(profile, examSet, customQuestions, customTitle) {
    const m = (profile && profile.meta) || {};
    const subjName = (ExamApp.Presets && ExamApp.Presets.getSubjectFullName)
      ? ExamApp.Presets.getSubjectFullName(m.subject)
      : (m.subject || 'Toán');
    const orig = customQuestions || resolveExamPayload(profile, examSet);
    const w = (m.weights) || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const tfScoringMode = m.tfScoringMode === 'per_item' ? 'per_item' : 'tnthpt_2026';
    const title = customTitle || `Đề luyện tập – ${m.examType || 'Kiểm tra'} – ${subjName} Lớp ${m.grade || 12}`;
    const durationMin = Math.max(5, Number(m.duration) || 45);

    const safeSanitizeSvg = (svg) => {
      if (ExamApp.CloudBank && typeof ExamApp.CloudBank.svgToSafeImgHtml === 'function') {
        return ExamApp.CloudBank.svgToSafeImgHtml(svg, 'max-height:220px;max-width:100%;height:auto;');
      }
      return '';
    };

    const serializeQ = (q) => ({
      id: q.id || '',
      type: q.type || 'mcq',
      content: String(q.content || ''),
      options: Array.isArray(q.options) ? q.options.map(stripOptPrefix) : [],
      answer: String(q.answer || ''),
      tfItems: Array.isArray(q.tfItems) ? q.tfItems.map(it => ({ text: stripTfPrefix(it.text), correct: Boolean(it.correct) })) : [],
      solution: String(q.solution || ''),
      rubric: Array.isArray(q.rubric) ? q.rubric : [],
      visualHtml: q.svg ? safeSanitizeSvg(q.svg) : (q.imageDataUrl && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(q.imageDataUrl) ? `<img src="${q.imageDataUrl}" alt="Hình minh họa" style="max-height:220px;max-width:100%;" />` : '')
    });

    const payload = {
      title,
      school: m.school || 'Trường PTDTNT tỉnh Tây Ninh',
      subject: subjName,
      grade: m.grade || 12,
      durationMin,
      tfScoringMode,
      pointsPerQ: {
        mcq: Number(w.mcq) > 0 ? Number(w.mcq) : 0.25,
        tf: Number(w.tf) > 0 ? Math.round(Number(w.tf) * 4 * 100) / 100 : 1.0,
        short: Number(w.short) > 0 ? Number(w.short) : 0.5,
        essay: Number(w.essayDefault) > 0 ? Number(w.essayDefault) : 1.0
      },
      mcq: (orig.mcq || []).map(serializeQ),
      tf: (orig.tf || []).map(serializeQ),
      short: (orig.short || []).map(serializeQ),
      essay: (orig.essay || []).map(serializeQ)
    };
    const jsonSafe = JSON.stringify(payload).replace(/<\/script/gi, '<\\/script');

    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background: #f1f5f9; color: #0f172a; line-height: 1.55; }
  .topbar { position: sticky; top: 0; z-index: 20; background: #0b2239; color: #fff; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.18); }
  .topbar h1 { margin: 0; font-size: 16px; }
  .topbar .sub { font-size: 12px; color: #cbd5e1; }
  .timer { background: #1d4ed8; padding: 6px 12px; border-radius: 999px; font-weight: 700; font-variant-numeric: tabular-nums; font-size: 14px; }
  .wrap { max-width: 880px; margin: 18px auto 48px; padding: 0 14px; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 18px; margin-bottom: 14px; box-shadow: 0 1px 3px rgba(15,23,42,0.05); }
  .sec-hdr { font-size: 15px; font-weight: 700; color: #0b2239; border-bottom: 2px solid #dbeafe; padding-bottom: 6px; margin-bottom: 12px; }
  .q-item { padding: 12px 14px; border: 1px solid #e2e8f0; border-radius: 10px; margin-bottom: 12px; background: #fff; }
  .q-item.is-ok { border-color: #86efac; background: #f0fdf4; }
  .q-item.is-wrong { border-color: #fca5a5; background: #fef2f2; }
  .q-stem { margin-bottom: 8px; }
  .opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  @media (max-width: 640px) { .opts { grid-template-columns: 1fr; } }
  .opt-lbl { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; cursor: pointer; background: #f8fafc; }
  .opt-lbl:hover { border-color: #2563eb; background: #eff6ff; }
  .opt-lbl.correct-ans { border-color: #16a34a; background: #dcfce7; font-weight: 700; }
  .tf-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 7px 10px; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 6px; background: #f8fafc; flex-wrap: wrap; }
  .tf-btns { display: inline-flex; gap: 6px; }
  .tf-btns label { padding: 4px 10px; border: 1px solid #cbd5e1; border-radius: 6px; cursor: pointer; font-size: 13px; background: #fff; }
  .sh-inp { width: 100%; max-width: 280px; padding: 8px 10px; border: 1px solid #94a3b8; border-radius: 8px; font-size: 14px; }
  .sol-box { display: none; margin-top: 10px; padding: 10px 12px; background: #ecfdf5; border-left: 4px solid #16a34a; border-radius: 6px; font-size: 13.5px; }
  .btn { padding: 10px 18px; border-radius: 9px; border: none; font-weight: 700; font-size: 14px; cursor: pointer; }
  .btn-primary { background: #1d4ed8; color: #fff; }
  .btn-primary:hover { background: #1e40af; }
  .btn-outline { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }
  .result-banner { display: none; padding: 18px; border-radius: 12px; background: linear-gradient(135deg, #0b2239, #1d4ed8); color: #fff; margin-bottom: 16px; }
  .visual { text-align: center; margin: 8px 0; }
</style>
</head>
<body>
  <div class="topbar">
    <div>
      <h1>${escHtml(title)}</h1>
      <div class="sub">${escHtml(payload.school)} · Tự luyện tập &amp; chấm điểm tự động (Chuẩn CV 7991)</div>
    </div>
    <div style="display:flex;align-items:center;gap:10px;">
      <span class="timer" id="timerBox">⏱️ ${durationMin}:00</span>
      <button type="button" class="btn btn-primary" id="btnSubmitTop" style="padding:7px 14px;font-size:13px;">✅ Nộp bài</button>
    </div>
  </div>
  <div class="wrap">
    <div class="card" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
      <input type="text" id="stuName" placeholder="Nhập Họ và tên học sinh..." style="flex:1;min-width:200px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;">
      <input type="text" id="stuClass" placeholder="Lớp (VD: 12A1)" style="width:140px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;">
    </div>
    <div class="result-banner" id="resultBanner"></div>
    <div id="examRoot"></div>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:18px;flex-wrap:wrap;">
      <button type="button" class="btn btn-primary" id="btnSubmitBottom">✅ Nộp bài &amp; Xem lời giải chi tiết</button>
      <button type="button" class="btn btn-outline" id="btnRetry" style="display:none;">🔄 Làm lại bài</button>
    </div>
  </div>
  <script>
  const DATA = ${jsonSafe};
  let submitted = false;
  let secLeft = DATA.durationMin * 60;
  let timerId = null;

  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function renderMath(str) {
    const parts = String(str || '').split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
    return parts.map(p => {
      if (p.startsWith('$$') && p.endsWith('$$')) {
        const tex = p.slice(2, -2).trim();
        if (window.katex) { try { return '<div style="text-align:center;margin:6px 0;">' + katex.renderToString(tex, { displayMode: true, throwOnError: false }) + '</div>'; } catch(e){} }
        return '<code>' + esc(tex) + '</code>';
      }
      if (p.startsWith('$') && p.endsWith('$') && p.length >= 2) {
        const tex = p.slice(1, -1).trim();
        if (window.katex) { try { return katex.renderToString(tex, { displayMode: false, throwOnError: false }); } catch(e){} }
        return '<code>' + esc(tex) + '</code>';
      }
      return esc(p).replace(/\\n/g, '<br>');
    }).join('');
  }
  function normNum(s) {
    return String(s || '').trim().replace(/,/g, '.').replace(/\\s+/g, '').toLowerCase();
  }
  function renderExam() {
    const root = document.getElementById('examRoot');
    let html = '';
    if (DATA.mcq.length > 0) {
      html += '<div class="card"><div class="sec-hdr">PHẦN I. Trắc nghiệm nhiều phương án lựa chọn (' + DATA.mcq.length + ' câu · ' + DATA.pointsPerQ.mcq + ' điểm/câu)</div>';
      DATA.mcq.forEach((q, idx) => {
        const letters = ['A','B','C','D'];
        html += '<div class="q-item" id="mcq_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + '<div class="opts">' + letters.map((L, oi) => '<label class="opt-lbl" data-opt="' + L + '"><input type="radio" name="mcq_' + idx + '" value="' + L + '"><span><strong>' + L + '.</strong> ' + renderMath(q.options[oi] || '') + '</span></label>').join('') + '</div>'
          + '<div class="sol-box" id="sol_mcq_' + idx + '"><strong>Đáp án đúng: ' + esc(q.answer) + '</strong>' + (q.solution ? '<div style="margin-top:4px;">' + renderMath(q.solution) + '</div>' : '') + '</div></div>';
      });
      html += '</div>';
    }
    if (DATA.tf.length > 0) {
      const tfModeLbl = DATA.tfScoringMode === 'per_item'
        ? 'Mỗi ý đúng 25% số điểm câu'
        : 'Thang CV 7991: 1 ý=10%, 2 ý=25%, 3 ý=50%, 4 ý=100%';
      html += '<div class="card"><div class="sec-hdr">PHẦN II. Trắc nghiệm Đúng – Sai (' + DATA.tf.length + ' câu · ' + tfModeLbl + ')</div>';
      DATA.tf.forEach((q, idx) => {
        const subLetters = ['a','b','c','d'];
        html += '<div class="q-item" id="tf_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + q.tfItems.map((it, si) => '<div class="tf-row" id="tf_' + idx + '_' + si + '"><div><strong>' + subLetters[si] + ')</strong> ' + renderMath(it.text) + '</div><div class="tf-btns"><label><input type="radio" name="tf_' + idx + '_' + si + '" value="true"> Đúng</label><label><input type="radio" name="tf_' + idx + '_' + si + '" value="false"> Sai</label></div></div>').join('')
          + '<div class="sol-box" id="sol_tf_' + idx + '"><strong>Đáp án:</strong> ' + q.tfItems.map((it, si) => subLetters[si] + ') ' + (it.correct ? 'Đúng' : 'Sai')).join(' · ') + (q.solution ? '<div style="margin-top:4px;">' + renderMath(q.solution) + '</div>' : '') + '</div></div>';
      });
      html += '</div>';
    }
    if (DATA.short.length > 0) {
      html += '<div class="card"><div class="sec-hdr">PHẦN III. Trắc nghiệm Trả lời ngắn (' + DATA.short.length + ' câu · ' + DATA.pointsPerQ.short + ' điểm/câu)</div>';
      DATA.short.forEach((q, idx) => {
        html += '<div class="q-item" id="short_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + '<input type="text" class="sh-inp" id="inp_short_' + idx + '" placeholder="Nhập đáp số (VD: 12,5 hoặc -3)">'
          + '<div class="sol-box" id="sol_short_' + idx + '"><strong>Đáp số chuẩn: ' + esc(q.answer) + '</strong>' + (q.solution ? '<div style="margin-top:4px;">' + renderMath(q.solution) + '</div>' : '') + '</div></div>';
      });
      html += '</div>';
    }
    if (DATA.essay.length > 0) {
      html += '<div class="card"><div class="sec-hdr">PHẦN IV. Tự luận (' + DATA.essay.length + ' câu — tự làm ra giấy/khung dưới và đối chiếu biểu điểm sau khi nộp)</div>';
      DATA.essay.forEach((q, idx) => {
        html += '<div class="q-item" id="essay_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + '<textarea style="width:100%;min-height:76px;padding:8px;border:1px solid #cbd5e1;border-radius:8px;font-family:inherit;" placeholder="Ghi nháp ý chính bài làm tự luận..."></textarea>'
          + '<div class="sol-box" id="sol_essay_' + idx + '"><strong>Hướng dẫn chấm / Lời giải:</strong><div style="margin-top:4px;">' + renderMath(q.solution || 'Xem biểu điểm chi tiết.') + '</div></div></div>';
      });
      html += '</div>';
    }
    root.innerHTML = html;
  }
  function gradeExam() {
    if (submitted) return;
    submitted = true;
    if (timerId) clearInterval(timerId);
    let score = 0;
    let maxAuto = 0;
    let rightMcq = 0, rightShort = 0, tfFull = 0;

    DATA.mcq.forEach((q, idx) => {
      maxAuto += DATA.pointsPerQ.mcq;
      const box = document.getElementById('mcq_' + idx);
      const sel = box.querySelector('input[type="radio"]:checked');
      const ans = String(q.answer || '').trim().toUpperCase();
      const ok = sel && sel.value === ans;
      if (ok) { score += DATA.pointsPerQ.mcq; rightMcq++; }
      box.classList.add(ok ? 'is-ok' : 'is-wrong');
      box.querySelectorAll('.opt-lbl').forEach(l => { if (l.getAttribute('data-opt') === ans) l.classList.add('correct-ans'); });
      document.getElementById('sol_mcq_' + idx).style.display = 'block';
    });

    const tfScale = DATA.tfScoringMode === 'per_item' ? [0, 0.25, 0.5, 0.75, 1.0] : [0, 0.1, 0.25, 0.5, 1.0];
    DATA.tf.forEach((q, idx) => {
      maxAuto += DATA.pointsPerQ.tf;
      const box = document.getElementById('tf_' + idx);
      let cnt = 0;
      q.tfItems.forEach((it, si) => {
        const sel = document.querySelector('input[name="tf_' + idx + '_' + si + '"]:checked');
        const ok = sel && (sel.value === String(Boolean(it.correct)));
        if (ok) cnt++;
      });
      score += DATA.pointsPerQ.tf * (tfScale[cnt] || 0);
      if (cnt === 4) tfFull++;
      box.classList.add(cnt === 4 ? 'is-ok' : 'is-wrong');
      document.getElementById('sol_tf_' + idx).style.display = 'block';
    });

    DATA.short.forEach((q, idx) => {
      maxAuto += DATA.pointsPerQ.short;
      const box = document.getElementById('short_' + idx);
      const val = document.getElementById('inp_short_' + idx).value;
      const ok = normNum(val) !== '' && normNum(val) === normNum(q.answer);
      if (ok) { score += DATA.pointsPerQ.short; rightShort++; }
      box.classList.add(ok ? 'is-ok' : 'is-wrong');
      document.getElementById('sol_short_' + idx).style.display = 'block';
    });

    DATA.essay.forEach((q, idx) => {
      document.getElementById('sol_essay_' + idx).style.display = 'block';
    });

    const stu = document.getElementById('stuName').value.trim() || 'Học sinh';
    const cls = document.getElementById('stuClass').value.trim();
    const banner = document.getElementById('resultBanner');
    banner.style.display = 'block';
    banner.innerHTML = '<h2 style="margin:0 0 6px;">🎉 Kết quả làm bài: ' + score.toFixed(2).replace('.', ',') + ' / ' + maxAuto.toFixed(2).replace('.', ',') + ' điểm trắc nghiệm</h2>'
      + '<div style="font-size:13.5px;opacity:0.95;">Học sinh: <strong>' + esc(stu) + (cls ? ' (' + esc(cls) + ')' : '') + '</strong> · TN đúng: ' + rightMcq + '/' + DATA.mcq.length + ' · Đ/S đúng trọn: ' + tfFull + '/' + DATA.tf.length + ' · TLN đúng: ' + rightShort + '/' + DATA.short.length + (DATA.essay.length > 0 ? ' · Tự luận: tự đối chiếu biểu điểm bên dưới' : '') + '</div>';
    document.getElementById('btnRetry').style.display = 'inline-block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function startTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (submitted) return;
      secLeft--;
      if (secLeft <= 0) {
        document.getElementById('timerBox').textContent = '⏱️ Hết giờ';
        gradeExam();
        return;
      }
      const mm = Math.floor(secLeft / 60);
      const ss = String(secLeft % 60).padStart(2, '0');
      document.getElementById('timerBox').textContent = '⏱️ ' + mm + ':' + ss;
    }, 1000);
  }
  window.addEventListener('load', () => {
    renderExam();
    startTimer();
    document.getElementById('btnSubmitTop').addEventListener('click', gradeExam);
    document.getElementById('btnSubmitBottom').addEventListener('click', gradeExam);
    document.getElementById('btnRetry').addEventListener('click', () => {
      submitted = false;
      secLeft = DATA.durationMin * 60;
      document.getElementById('resultBanner').style.display = 'none';
      document.getElementById('btnRetry').style.display = 'none';
      renderExam();
      startTimer();
    });
  });
  </script>
</body>
</html>`;
  }

  function exportOnlinePracticeHtml(profile, examSet, customQuestions, customTitle) {
    const html = buildOnlinePracticeHtml(profile, examSet, customQuestions, customTitle);
    const m = (profile && profile.meta) || {};
    const fname = `${customTitle ? 'PhieuPhuDao' : 'DeLuyenTap_Online'}_${m.subject || 'Toan'}_Lop${m.grade || 12}${examSet === 'backup' ? '_DuPhong' : ''}.html`;
    triggerDownload(html, fname, 'text/html;charset=utf-8');
    return fname;
  }

  // 2. Xuất file cú pháp chuẩn Azota (.txt — dán trực tiếp hoặc lưu Word tải lên Azota nhận diện tự động 100%)
  function buildAzotaText(profile, examSet, customQuestions) {
    const orig = customQuestions || resolveExamPayload(profile, examSet);
    const lines = [];
    let qNo = 1;
    if (orig.mcq.length > 0) {
      lines.push('PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.');
      orig.mcq.forEach(q => {
        lines.push(`Câu ${qNo}. ${String(q.content || '').trim()}`);
        const ans = String(q.answer || 'A').trim().toUpperCase();
        ['A', 'B', 'C', 'D'].forEach((L, i) => {
          const mark = L === ans ? '*' : '';
          lines.push(`${mark}${L}. ${stripOptPrefix((q.options || [])[i] || '')}`);
        });
        if (q.solution) lines.push(`Lời giải: ${String(q.solution).trim()}`);
        lines.push('');
        qNo++;
      });
    }
    if (orig.tf.length > 0) {
      lines.push('PHẦN II. Câu trắc nghiệm đúng sai.');
      orig.tf.forEach(q => {
        lines.push(`Câu ${qNo}. ${String(q.content || '').trim()}`);
        const subL = ['a', 'b', 'c', 'd'];
        (q.tfItems || []).forEach((it, i) => {
          const mark = it.correct ? '*' : '';
          lines.push(`${mark}${subL[i]}) ${stripTfPrefix(it.text)}`);
        });
        if (q.solution) lines.push(`Lời giải: ${String(q.solution).trim()}`);
        lines.push('');
        qNo++;
      });
    }
    if (orig.short.length > 0) {
      lines.push('PHẦN III. Câu trắc nghiệm trả lời ngắn.');
      orig.short.forEach(q => {
        lines.push(`Câu ${qNo}. ${String(q.content || '').trim()}`);
        lines.push(`Đáp án: ${String(q.answer || '').trim()}`);
        if (q.solution) lines.push(`Lời giải: ${String(q.solution).trim()}`);
        lines.push('');
        qNo++;
      });
    }
    if (orig.essay.length > 0) {
      lines.push('PHẦN IV. Tự luận.');
      orig.essay.forEach(q => {
        lines.push(`Câu ${qNo}. ${String(q.content || '').trim()}`);
        if (q.solution) lines.push(`Hướng dẫn chấm: ${String(q.solution).trim()}`);
        lines.push('');
        qNo++;
      });
    }
    return lines.join('\n');
  }

  function exportAzotaText(profile, examSet) {
    const txt = buildAzotaText(profile, examSet);
    const m = (profile && profile.meta) || {};
    const fname = `De_Chuan_Azota_${m.subject || 'Toan'}_Lop${m.grade || 12}${examSet === 'backup' ? '_DuPhong' : ''}.txt`;
    triggerDownload('\uFEFF' + txt, fname, 'text/plain;charset=utf-8');
    return fname;
  }

  // 3. Xuất CSV tương thích Google Forms / Quizizz / Kahoot (UTF-8 BOM)
  function csvCell(v) {
    const s = String(v === null || v === undefined ? '' : v).replace(/\r?\n/g, ' ');
    if (/[",]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildGoogleFormsCsv(profile, examSet) {
    const orig = resolveExamPayload(profile, examSet);
    const rows = [
      ['STT', 'DangCauHoi', 'NoiDungCauHoi', 'PhuongAnA', 'PhuongAnB', 'PhuongAnC', 'PhuongAnD', 'DapAnDung', 'MucDo', 'LoiGiai']
    ];
    let idx = 1;
    orig.mcq.forEach(q => {
      const o = q.options || [];
      rows.push([idx++, 'TracNghiem', q.content, stripOptPrefix(o[0]), stripOptPrefix(o[1]), stripOptPrefix(o[2]), stripOptPrefix(o[3]), q.answer || 'A', q.level || '', q.solution || '']);
    });
    orig.tf.forEach(q => {
      const items = q.tfItems || [];
      const ansStr = ['a', 'b', 'c', 'd'].map((ch, i) => `${ch}:${items[i] && items[i].correct ? 'Đ' : 'S'}`).join('; ');
      rows.push([idx++, 'DungSai', q.content, stripTfPrefix(items[0] && items[0].text), stripTfPrefix(items[1] && items[1].text), stripTfPrefix(items[2] && items[2].text), stripTfPrefix(items[3] && items[3].text), ansStr, q.level || '', q.solution || '']);
    });
    orig.short.forEach(q => {
      rows.push([idx++, 'TraLoiNgan', q.content, '', '', '', '', q.answer || '', q.level || '', q.solution || '']);
    });
    orig.essay.forEach(q => {
      rows.push([idx++, 'TuLuan', q.content, '', '', '', '', '', q.level || '', q.solution || '']);
    });
    return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  }

  function exportGoogleFormsCsv(profile, examSet) {
    const csv = buildGoogleFormsCsv(profile, examSet);
    const m = (profile && profile.meta) || {};
    const fname = `De_GoogleForms_Quizizz_${m.subject || 'Toan'}_Lop${m.grade || 12}${examSet === 'backup' ? '_DuPhong' : ''}.csv`;
    triggerDownload(csv, fname, 'text/csv;charset=utf-8');
    return fname;
  }

  ExamApp.PracticeExport = {
    buildOnlinePracticeHtml,
    exportOnlinePracticeHtml,
    buildAzotaText,
    exportAzotaText,
    buildGoogleFormsCsv,
    exportGoogleFormsCsv
  };
})();
