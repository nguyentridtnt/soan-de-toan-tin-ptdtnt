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

  // Trích xuất danh sách Chương -> Bài học & Yêu cầu cần đạt (YCCĐ) đúng theo Ma trận – Đặc tả của đề kiểm tra
  function buildStudyGuideTopics(profile) {
    if (!profile || !Array.isArray(profile.matrixRows)) return [];
    const chapMap = new Map();
    const cleanYccd = (txt) => String(txt || '').replace(/\r/g, '').trim();

    profile.matrixRows.forEach(r => {
      const c = r.counts || {};
      const hasAny = ['mcq', 'tf', 'short', 'essay'].some(t =>
        ((c[t] && c[t].biet) || 0) + ((c[t] && c[t].hieu) || 0) + ((c[t] && c[t].vd) || 0) > 0
      );
      if (!hasAny) return;
      const cid = r.chapterId || r.chapterName || 'ch';
      if (!chapMap.has(cid)) {
        chapMap.set(cid, {
          chapterId: cid,
          chapterName: r.chapterName || 'Chủ đề ôn tập',
          units: []
        });
      }
      const hasLv = (lv) => ['mcq', 'tf', 'short', 'essay'].some(t => ((c[t] && c[t][lv]) || 0) > 0);
      chapMap.get(cid).units.push({
        unitId: r.unitId || '',
        unitName: r.unitName || 'Đơn vị kiến thức',
        biet: hasLv('biet') ? cleanYccd(r.yccd && r.yccd.biet) : '',
        hieu: hasLv('hieu') ? cleanYccd(r.yccd && r.yccd.hieu) : '',
        vd: hasLv('vd') ? cleanYccd(r.yccd && r.yccd.vd) : ''
      });
    });
    return Array.from(chapMap.values());
  }

  // Dựng bộ câu hỏi Đề cương ôn tập có số lượng & cấu trúc tương tự đề kiểm tra
  function buildStudyGuideQuestions(profile, opts) {
    const o = Object.assign({
      mode: 'similar', // 'similar' | 'backup' | 'official'
      multiplier: 1,
      extraQuestions: [] // câu hỏi vừa được AI sinh bổ sung riêng cho đề cương
    }, opts || {});

    const state = ExamApp.Store ? ExamApp.Store.getState() : { questionBank: [] };
    const bank = (state.questionBank || []).slice();
    const m = (profile && profile.meta) || {};
    const mult = Math.max(1, Math.min(3, Number(o.multiplier) || 1));

    const officialData = resolveExamPayload(profile, 'official');
    const officialIds = new Set(
      [...officialData.mcq, ...officialData.tf, ...officialData.short, ...officialData.essay]
        .filter(Boolean).map(q => q.id)
    );

    const statsBase = (ExamApp.Store && ExamApp.Store.computeMatrixStats)
      ? ExamApp.Store.computeMatrixStats(profile)
      : { counters: { mcq: officialData.mcq.length, short: officialData.short.length, essay: officialData.essay.length }, tfQuestionCount: officialData.tf.length };

    const needMcq = (statsBase.counters.mcq || officialData.mcq.length) * (o.mode === 'similar' ? mult : 1);
    const needTf = (statsBase.tfQuestionCount || officialData.tf.length) * (o.mode === 'similar' ? mult : 1);
    const needShort = (statsBase.counters.short || officialData.short.length) * (o.mode === 'similar' ? mult : 1);
    const needEssay = (statsBase.counters.essay || officialData.essay.length) * (o.mode === 'similar' ? mult : 1);
    const totalNeed = needMcq + needTf + needShort + needEssay;

    if (o.mode === 'official') {
      const totalPicked = officialData.mcq.length + officialData.tf.length + officialData.short.length + officialData.essay.length;
      return {
        mcq: officialData.mcq.slice(),
        tf: officialData.tf.slice(),
        short: officialData.short.slice(),
        essay: officialData.essay.slice(),
        stats: {
          mode: 'official',
          multiplier: 1,
          needMcq, needTf, needShort, needEssay, totalNeed,
          totalPicked,
          missingSlots: [],
          overlapOfficial: totalPicked
        }
      };
    }

    if (o.mode === 'backup') {
      const bData = resolveExamPayload(profile, 'backup');
      const totalPicked = bData.mcq.length + bData.tf.length + bData.short.length + bData.essay.length;
      const overlap = [...bData.mcq, ...bData.tf, ...bData.short, ...bData.essay].filter(q => q && officialIds.has(q.id)).length;
      return {
        mcq: bData.mcq.slice(),
        tf: bData.tf.slice(),
        short: bData.short.slice(),
        essay: bData.essay.slice(),
        stats: {
          mode: 'backup',
          multiplier: 1,
          needMcq, needTf, needShort, needEssay, totalNeed,
          totalPicked,
          missingSlots: [],
          overlapOfficial: overlap
        }
      };
    }

    // Mode 'similar': bốc tự động câu hỏi tương tự từ Ngân hàng theo đúng Ma trận – Đặc tả, TRÁNH TRÙNG Đề Chính thức
    const reqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
      ? ExamApp.Mixer.getMatrixRequirements(profile)
      : { mcq: [], tf: [], short: [], essay: [] };

    const subj = m.subject || 'math';
    const grade = Number(m.grade) || 12;
    const extraPool = Array.isArray(o.extraQuestions) ? o.extraQuestions.filter(Boolean) : [];
    const candidatePool = [
      ...extraPool,
      ...bank.filter(q => q && q.subject === subj && Number(q.grade) === grade && !officialIds.has(q.id))
    ];

    const usedIds = new Set();
    const out = { mcq: [], tf: [], short: [], essay: [] };
    const missingSlots = [];

    const pickForType = (typeKey, baseSlots) => {
      const expanded = [];
      for (let k = 0; k < mult; k++) {
        (baseSlots || []).forEach(sl => expanded.push(sl));
      }
      expanded.forEach((slotReq, idx) => {
        const unitSet = typeKey === 'tf'
          ? new Set(slotReq && slotReq.unitIds ? Array.from(slotReq.unitIds) : [])
          : new Set(slotReq && slotReq.unitId ? [slotReq.unitId] : []);
        const chapSet = typeKey === 'tf'
          ? new Set(slotReq && slotReq.chapterIds ? Array.from(slotReq.chapterIds) : [])
          : new Set(slotReq && slotReq.chapterId ? [slotReq.chapterId] : []);
        const targetLv = (slotReq && slotReq.level) || (typeKey === 'tf' && slotReq && slotReq.tfLevels && slotReq.tfLevels[0]) || 'hieu';

        const avail = candidatePool.filter(q => q && q.type === typeKey && !usedIds.has(q.id));
        let chosen =
          // Ưu tiên 1: đúng Bài học + đúng Mức độ
          avail.find(q => unitSet.has(q.unitId) && (typeKey === 'tf' || q.level === targetLv)) ||
          // Ưu tiên 2: đúng Bài học (mức gần nhất)
          avail.find(q => unitSet.has(q.unitId)) ||
          // Ưu tiên 3: cùng Chương + đúng Mức độ
          avail.find(q => chapSet.has(q.chapterId) && (typeKey === 'tf' || q.level === targetLv)) ||
          // Ưu tiên 4: cùng Chương
          avail.find(q => chapSet.has(q.chapterId));

        if (chosen) {
          usedIds.add(chosen.id);
          out[typeKey].push(chosen);
        } else {
          const firstUnitId = unitSet.size > 0 ? Array.from(unitSet)[0] : '';
          const firstChapId = chapSet.size > 0 ? Array.from(chapSet)[0] : '';
          missingSlots.push({
            type: typeKey,
            slotIdx: idx,
            unitId: firstUnitId,
            chapterId: firstChapId,
            unitName: (slotReq && (slotReq.unitName || (slotReq.unitNames && Array.from(slotReq.unitNames).join(' · ')))) || 'Đơn vị kiến thức theo Ma trận',
            level: targetLv,
            competency: (slotReq && (slotReq.competency || (slotReq.tfCompetencies && slotReq.tfCompetencies[0]))) || ExamApp.Presets.getDefaultCompCode(subj),
            tfLevels: typeKey === 'tf' && slotReq && slotReq.tfLevels ? slotReq.tfLevels : undefined
          });
        }
      });
    };

    pickForType('mcq', reqs.mcq);
    pickForType('tf', reqs.tf);
    pickForType('short', reqs.short);
    pickForType('essay', reqs.essay);

    const totalPicked = out.mcq.length + out.tf.length + out.short.length + out.essay.length;
    return {
      mcq: out.mcq,
      tf: out.tf,
      short: out.short,
      essay: out.essay,
      stats: {
        mode: 'similar',
        multiplier: mult,
        needMcq, needTf, needShort, needEssay, totalNeed,
        totalPicked,
        missingSlots,
        overlapOfficial: 0
      }
    };
  }

  // 1. Xuất Đề cương luyện tập Online tự chấm điểm chuẩn CV 7991 (.html độc lập — gửi qua Zalo/Drive cho học sinh tự ôn)
  function buildOnlinePracticeHtml(profile, examSet, customQuestions, customTitle, opts) {
    const o = opts || {};
    const m = (profile && profile.meta) || {};
    const subjName = (ExamApp.Presets && ExamApp.Presets.getSubjectFullName)
      ? ExamApp.Presets.getSubjectFullName(m.subject)
      : (m.subject || 'Toán');
    const orig = customQuestions || resolveExamPayload(profile, examSet);
    const w = (m.weights) || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const tfScoringMode = m.tfScoringMode === 'per_item' ? 'per_item' : 'tnthpt_2026';
    const title = customTitle || `Đề cương ôn tập – ${m.examType || 'Kiểm tra'} – ${subjName} Lớp ${m.grade || 12}`;
    const durationMin = Math.max(5, Number(m.duration) || 45);
    const topics = o.includeSummary ? buildStudyGuideTopics(profile) : [];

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
      topics,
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
  .topic-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; margin-bottom: 8px; }
  .topic-card h4 { margin: 0 0 6px; color: #0f294a; font-size: 14px; }
  .topic-unit { margin: 6px 0; font-size: 13px; }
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
      <div class="sub">${escHtml(payload.school)} · Đề cương ôn tập &amp; tự chấm điểm (Chuẩn CV 7991)</div>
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
    <div id="topicsRoot"></div>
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
  function renderTopics() {
    const tRoot = document.getElementById('topicsRoot');
    if (!tRoot || !Array.isArray(DATA.topics) || DATA.topics.length === 0) return;
    tRoot.innerHTML = '<div class="card"><details open><summary style="cursor:pointer;font-size:15px;font-weight:700;color:#0b2239;">📚 PHẦN A. Trọng tâm kiến thức &amp; Yêu cầu cần đạt ôn tập (' + DATA.topics.length + ' chương/chủ đề)</summary><div style="margin-top:10px;">'
      + DATA.topics.map((ch, idx) => '<div class="topic-card"><h4>' + (idx + 1) + '. ' + esc(ch.chapterName) + '</h4>'
        + (ch.units || []).map(u => '<div class="topic-unit"><strong>• ' + esc(u.unitName) + '</strong>'
          + (u.biet ? '<div style="margin-left:12px;"><em>Nhận biết:</em> ' + renderMath(u.biet) + '</div>' : '')
          + (u.hieu ? '<div style="margin-left:12px;"><em>Thông hiểu:</em> ' + renderMath(u.hieu) + '</div>' : '')
          + (u.vd ? '<div style="margin-left:12px;"><em>Vận dụng:</em> ' + renderMath(u.vd) + '</div>' : '')
          + '</div>').join('')
        + '</div>').join('')
      + '</div></details></div>';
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
    banner.innerHTML = '<h2 style="margin:0 0 6px;">🎉 Kết quả ôn tập: ' + score.toFixed(2).replace('.', ',') + ' / ' + maxAuto.toFixed(2).replace('.', ',') + ' điểm trắc nghiệm</h2>'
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
    renderTopics();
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

  function exportOnlinePracticeHtml(profile, examSet, customQuestions, customTitle, opts) {
    const html = buildOnlinePracticeHtml(profile, examSet, customQuestions, customTitle, opts);
    const m = (profile && profile.meta) || {};
    const prefix = customTitle && /phụ đạo/i.test(customTitle) ? 'PhieuPhuDao' : 'DeCuongOnTap_Online';
    const fname = `${prefix}_${m.subject || 'Toan'}_Lop${m.grade || 12}.html`;
    triggerDownload(html, fname, 'text/html;charset=utf-8');
    return fname;
  }

  // 2. Tạo bản Xem trước & In / Lưu PDF A4 cho Đề cương ôn tập (chuẩn Thông tư 30)
  function buildStudyGuidePrintHtml(profile, studyData, opts) {
    const o = opts || {};
    const m = (profile && profile.meta) || {};
    const subjUpper = (ExamApp.Presets && ExamApp.Presets.getSubjectUpperName)
      ? ExamApp.Presets.getSubjectUpperName(m.subject)
      : String(m.subject || 'TOÁN').toUpperCase();
    const data = studyData || { mcq: [], tf: [], short: [], essay: [] };
    const topics = o.includeSummary !== false ? buildStudyGuideTopics(profile) : [];
    const totalQ = (data.mcq || []).length + (data.tf || []).length + (data.short || []).length + (data.essay || []).length;
    const renderRich = (ExamApp.MathRenderer && ExamApp.MathRenderer.renderRichContent)
      ? ExamApp.MathRenderer.renderRichContent
      : (t) => escHtml(t);
    const renderVis = (q) => {
      if (q && q.svg && ExamApp.CloudBank && ExamApp.CloudBank.svgToSafeImgHtml) {
        return `<div style="text-align:center;margin:6px 0;">${ExamApp.CloudBank.svgToSafeImgHtml(q.svg, 'max-height:190px;max-width:100%;height:auto;')}</div>`;
      }
      if (q && q.imageDataUrl && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(q.imageDataUrl)) {
        return `<div style="text-align:center;margin:6px 0;"><img src="${q.imageDataUrl}" style="max-height:190px;max-width:100%;" /></div>`;
      }
      return '';
    };

    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(data)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };

    const topicsHtml = topics.length > 0 ? `
      <h3 class="sec-title">PHẦN A. TRỌNG TÂM KIẾN THỨC &amp; YÊU CẦU CẦN ĐẠT ÔN TẬP</h3>
      ${topics.map((ch, idx) => `
        <div class="topic-blk">
          <div style="font-weight:700;">${idx + 1}. ${escHtml(ch.chapterName)}</div>
          ${(ch.units || []).map(u => `
            <div style="margin:3px 0 4px 16px;">
              <div><strong>• ${escHtml(u.unitName)}</strong></div>
              ${u.biet ? `<div style="margin-left:14px;"><em>- Nhận biết:</em> ${renderRich(u.biet)}</div>` : ''}
              ${u.hieu ? `<div style="margin-left:14px;"><em>- Thông hiểu:</em> ${renderRich(u.hieu)}</div>` : ''}
              ${u.vd ? `<div style="margin-left:14px;"><em>- Vận dụng:</em> ${renderRich(u.vd)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      `).join('')}
    ` : '';

    const mcqHtml = (data.mcq || []).length > 0 ? `
      <h4 class="part-title">PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${data.mcq.length} câu)</h4>
      ${data.mcq.map((q, i) => `
        <div class="q-blk">
          <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
          ${renderVis(q)}
          <div class="opts-grid">
            ${['A', 'B', 'C', 'D'].map((L, oi) => `<div><strong>${L}.</strong> ${renderRich(stripOptPrefix((q.options || [])[oi] || ''))}</div>`).join('')}
          </div>
        </div>
      `).join('')}
    ` : '';

    const tfHtml = (data.tf || []).length > 0 ? `
      <h4 class="part-title">PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${data.tf.length} câu)</h4>
      ${data.tf.map((q, i) => `
        <div class="q-blk">
          <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
          ${renderVis(q)}
          ${(q.tfItems || []).map((it, si) => `<div style="margin-left:14px;"><strong>${String.fromCharCode(97 + si)})</strong> ${renderRich(stripTfPrefix(it.text || ''))}</div>`).join('')}
        </div>
      `).join('')}
    ` : '';

    const shortHtml = (data.short || []).length > 0 ? `
      <h4 class="part-title">PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${data.short.length} câu)</h4>
      ${data.short.map((q, i) => `
        <div class="q-blk">
          <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
          ${renderVis(q)}
        </div>
      `).join('')}
    ` : '';

    const essayHtml = (data.essay || []).length > 0 ? `
      <h4 class="part-title">PHẦN ${partRom.essay || 'IV'}. Tự luận (${data.essay.length} câu)</h4>
      ${data.essay.map((q, i) => `
        <div class="q-blk">
          <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
          ${renderVis(q)}
        </div>
      `).join('')}
    ` : '';

    const keySectionHtml = `
      <div id="keySection" style="margin-top:18px;page-break-before:always;${o.withKey ? '' : 'display:none;'}">
        <h3 class="sec-title">${topics.length > 0 ? 'PHẦN C.' : ''} ĐÁP ÁN &amp; HƯỚNG DẪN GIẢI CHI TIẾT</h3>
        ${(data.mcq || []).length > 0 ? `
          <div style="margin-bottom:10px;">
            <strong>1. Phần ${partRom.mcq || 'I'} (Nhiều lựa chọn):</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;">
              ${data.mcq.map((q, i) => `<span style="border:1px solid #94a3b8;padding:2px 7px;border-radius:4px;"><strong>C${i + 1}:</strong> ${escHtml(String(q.answer || 'A').toUpperCase())}</span>`).join('')}
            </div>
            ${data.mcq.map((q, i) => q.solution ? `<div class="sol-line"><strong>Câu ${i + 1} (${escHtml(String(q.answer || 'A').toUpperCase())}):</strong> ${renderRich(q.solution)}</div>` : '').join('')}
          </div>
        ` : ''}
        ${(data.tf || []).length > 0 ? `
          <div style="margin-bottom:10px;">
            <strong>2. Phần ${partRom.tf || 'II'} (Đúng – Sai):</strong>
            ${data.tf.map((q, i) => `<div class="sol-line"><strong>Câu ${i + 1}:</strong> ${(q.tfItems || []).map((it, si) => `${String.fromCharCode(97 + si)}) ${it.correct ? 'Đúng' : 'Sai'}`).join(' · ')}${q.solution ? `<div>${renderRich(q.solution)}</div>` : ''}</div>`).join('')}
          </div>
        ` : ''}
        ${(data.short || []).length > 0 ? `
          <div style="margin-bottom:10px;">
            <strong>3. Phần ${partRom.short || 'III'} (Trả lời ngắn):</strong>
            ${data.short.map((q, i) => `<div class="sol-line"><strong>Câu ${i + 1}:</strong> Đáp số <strong>${renderRich(String(q.answer || ''))}</strong>${q.solution ? `<div>${renderRich(q.solution)}</div>` : ''}</div>`).join('')}
          </div>
        ` : ''}
        ${(data.essay || []).length > 0 ? `
          <div style="margin-bottom:10px;">
            <strong>4. Phần ${partRom.essay || 'IV'} (Tự luận):</strong>
            ${data.essay.map((q, i) => `<div class="sol-line"><strong>Câu ${i + 1}:</strong> ${q.solution ? renderRich(q.solution) : ''}</div>`).join('')}
          </div>
        ` : ''}
      </div>
    `;

    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<title>Đề cương ôn tập – ${escHtml(subjUpper)} Lớp ${m.grade || 12}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<style>
  @page { size: A4 portrait; margin: 15mm 15mm 15mm 20mm; }
  body { margin: 0; font-family: 'Times New Roman', Times, serif; font-size: 13pt; line-height: 1.45; color: #000; background: #e2e8f0; }
  .toolbar { position: sticky; top: 0; z-index: 10; background: #0b2239; color: #fff; padding: 10px 18px; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; font-family: system-ui, sans-serif; font-size: 13px; }
  .toolbar button { padding: 7px 14px; border-radius: 7px; border: none; font-weight: 700; cursor: pointer; }
  .paper { max-width: 210mm; min-height: 297mm; margin: 16px auto; background: #fff; padding: 16mm 16mm 18mm 20mm; box-shadow: 0 4px 18px rgba(0,0,0,0.12); }
  .hdr { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
  .hdr td { width: 50%; text-align: center; vertical-align: top; font-size: 12pt; }
  .sec-title { font-size: 13pt; font-weight: 700; margin: 12px 0 6px; text-transform: uppercase; }
  .part-title { font-size: 12.5pt; font-weight: 700; margin: 10px 0 6px; }
  .q-blk { margin-bottom: 9px; page-break-inside: avoid; }
  .opts-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 16px; margin-top: 4px; }
  .topic-blk { margin-bottom: 6px; font-size: 12pt; }
  .sol-line { margin: 5px 0; font-size: 12pt; }
  @media print { .no-print { display: none !important; } body { background: #fff; } .paper { margin: 0; padding: 0; box-shadow: none; max-width: none; } }
</style>
</head>
<body>
  <div class="toolbar no-print">
    <strong>📚 Xem trước Đề cương ôn tập A4 (${totalQ} câu · chuẩn Thông tư 30)</strong>
    <div style="display:flex;gap:8px;align-items:center;">
      <label style="cursor:pointer;"><input type="checkbox" id="chkToggleKey" ${o.withKey ? 'checked' : ''} onchange="document.getElementById('keySection').style.display=this.checked?'block':'none'"> Hiện Đáp án &amp; Lời giải</label>
      <button type="button" style="background:#2563eb;color:#fff;" onclick="window.print()">🖨️ In / Lưu PDF A4</button>
    </div>
  </div>
  <div class="paper">
    <table class="hdr">
      <tr>
        <td>
          <div>${escHtml(m.department || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH')}</div>
          <div style="font-weight:700;">${escHtml(m.school || 'TRƯỜNG PTDTNT TỈNH TÂY NINH')}</div>
          <div style="font-style:italic;font-size:11pt;">(Tài liệu ôn tập dành cho học sinh)</div>
        </td>
        <td>
          <div style="font-weight:700;">ĐỀ CƯƠNG ÔN TẬP ${escHtml(String(m.examType || 'KIỂM TRA').toUpperCase())}</div>
          <div style="font-weight:700;">NĂM HỌC ${escHtml(m.schoolYear || '2025 – 2026')}</div>
          <div style="font-weight:700;">Môn: ${escHtml(subjUpper)} – Lớp ${m.grade || 12}</div>
          <div style="font-style:italic;font-size:11pt;">Cấu trúc: ${totalQ} câu (tương tự đề kiểm tra ${m.duration || 45} phút)</div>
        </td>
      </tr>
    </table>
    <div style="margin:6px 0 10px;font-size:12pt;">Họ và tên học sinh: ........................................................................ Lớp: ......................</div>
    ${topicsHtml}
    <h3 class="sec-title">${topics.length > 0 ? 'PHẦN B. ' : ''}HỆ THỐNG CÂU HỎI ÔN TẬP (SỐ LƯỢNG TƯƠNG TỰ ĐỀ KIỂM TRA)</h3>
    ${mcqHtml}${tfHtml}${shortHtml}${essayHtml}
    <div style="text-align:center;font-weight:700;margin-top:16px;">---------- HẾT ----------</div>
    ${keySectionHtml}
  </div>
</body>
</html>`;
  }

  function openPrintStudyGuide(profile, studyData, opts) {
    const html = buildStudyGuidePrintHtml(profile, studyData, opts);
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return true;
    }
    const m = (profile && profile.meta) || {};
    triggerDownload(html, `DeCuongOnTap_InA4_${m.subject || 'Toan'}_Lop${m.grade || 12}.html`, 'text/html;charset=utf-8');
    return false;
  }

  // 3. Xuất CSV tương thích Google Forms / Quizizz (UTF-8 BOM)
  function csvCell(v) {
    const s = String(v === null || v === undefined ? '' : v).replace(/\r?\n/g, ' ');
    if (/[",]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildGoogleFormsCsv(profile, examSet, customQuestions) {
    const orig = customQuestions || resolveExamPayload(profile, examSet);
    const rows = [
      ['STT', 'DangCauHoi', 'NoiDungCauHoi', 'PhuongAnA', 'PhuongAnB', 'PhuongAnC', 'PhuongAnD', 'DapAnDung', 'MucDo', 'LoiGiai']
    ];
    let idx = 1;
    (orig.mcq || []).forEach(q => {
      const o = q.options || [];
      rows.push([idx++, 'TracNghiem', q.content, stripOptPrefix(o[0]), stripOptPrefix(o[1]), stripOptPrefix(o[2]), stripOptPrefix(o[3]), q.answer || 'A', q.level || '', q.solution || '']);
    });
    (orig.tf || []).forEach(q => {
      const items = q.tfItems || [];
      const ansStr = ['a', 'b', 'c', 'd'].map((ch, i) => `${ch}:${items[i] && items[i].correct ? 'Đ' : 'S'}`).join('; ');
      rows.push([idx++, 'DungSai', q.content, stripTfPrefix(items[0] && items[0].text), stripTfPrefix(items[1] && items[1].text), stripTfPrefix(items[2] && items[2].text), stripTfPrefix(items[3] && items[3].text), ansStr, q.level || '', q.solution || '']);
    });
    (orig.short || []).forEach(q => {
      rows.push([idx++, 'TraLoiNgan', q.content, '', '', '', '', q.answer || '', q.level || '', q.solution || '']);
    });
    (orig.essay || []).forEach(q => {
      rows.push([idx++, 'TuLuan', q.content, '', '', '', '', '', q.level || '', q.solution || '']);
    });
    return '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  }

  function exportGoogleFormsCsv(profile, examSet, customQuestions) {
    const csv = buildGoogleFormsCsv(profile, examSet, customQuestions);
    const m = (profile && profile.meta) || {};
    const fname = `DeCuong_GoogleForms_Quizizz_${m.subject || 'Toan'}_Lop${m.grade || 12}.csv`;
    triggerDownload(csv, fname, 'text/csv;charset=utf-8');
    return fname;
  }

  ExamApp.PracticeExport = {
    buildStudyGuideTopics,
    buildStudyGuideQuestions,
    buildOnlinePracticeHtml,
    exportOnlinePracticeHtml,
    buildStudyGuidePrintHtml,
    openPrintStudyGuide,
    buildGoogleFormsCsv,
    exportGoogleFormsCsv
  };
})();
