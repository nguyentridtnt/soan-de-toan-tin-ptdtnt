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

  // Dựng bộ câu hỏi Đề cương ôn tập theo số lượng tùy chỉnh (phân bổ đúng tỉ lệ Ma trận)
  function buildStudyGuideQuestions(profile, opts) {
    const o = Object.assign({
      mode: 'similar', // 'similar' | 'backup' | 'official'
      multiplier: 1,
      customCounts: null, // { mcq, tf, short, essay } — khi giáo viên tự nhập số lượng câu
      extraQuestions: []
    }, opts || {});

    const state = ExamApp.Store ? ExamApp.Store.getState() : { questionBank: [] };
    const bank = (state.questionBank || []).slice();
    const m = (profile && profile.meta) || {};
    const mult = Math.max(1, Math.min(5, Number(o.multiplier) || 1));

    const officialData = resolveExamPayload(profile, 'official');
    const officialIds = new Set(
      [...officialData.mcq, ...officialData.tf, ...officialData.short, ...officialData.essay]
        .filter(Boolean).map(q => q.id)
    );

    const statsBase = (ExamApp.Store && ExamApp.Store.computeMatrixStats)
      ? ExamApp.Store.computeMatrixStats(profile)
      : { counters: { mcq: officialData.mcq.length, short: officialData.short.length, essay: officialData.essay.length }, tfQuestionCount: officialData.tf.length };

    const examNeedMcq = statsBase.counters.mcq || officialData.mcq.length;
    const examNeedTf = statsBase.tfQuestionCount || officialData.tf.length;
    const examNeedShort = statsBase.counters.short || officialData.short.length;
    const examNeedEssay = statsBase.counters.essay || officialData.essay.length;

    const cc = o.customCounts && typeof o.customCounts === 'object' ? o.customCounts : null;
    const clampCnt = (v, maxV) => Math.max(0, Math.min(maxV, Math.floor(Number(v) || 0)));

    const needMcq = (o.mode === 'similar' && cc && cc.mcq !== undefined) ? clampCnt(cc.mcq, 150) : examNeedMcq * (o.mode === 'similar' ? mult : 1);
    const needTf = (o.mode === 'similar' && cc && cc.tf !== undefined) ? clampCnt(cc.tf, 50) : examNeedTf * (o.mode === 'similar' ? mult : 1);
    const needShort = (o.mode === 'similar' && cc && cc.short !== undefined) ? clampCnt(cc.short, 60) : examNeedShort * (o.mode === 'similar' ? mult : 1);
    const needEssay = (o.mode === 'similar' && cc && cc.essay !== undefined) ? clampCnt(cc.essay, 30) : examNeedEssay * (o.mode === 'similar' ? mult : 1);
    const totalNeed = needMcq + needTf + needShort + needEssay;

    const examCounts = {
      mcq: examNeedMcq,
      tf: examNeedTf,
      short: examNeedShort,
      essay: examNeedEssay
    };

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
          examCounts,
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
          examCounts,
          needMcq, needTf, needShort, needEssay, totalNeed,
          totalPicked,
          missingSlots: [],
          overlapOfficial: overlap
        }
      };
    }

    // Mode 'similar': bốc tự động đúng số lượng câu yêu cầu, phân bổ theo Ma trận – Đặc tả, TRÁNH TRÙNG Đề Chính thức
    const reqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
      ? ExamApp.Mixer.getMatrixRequirements(profile)
      : { mcq: [], tf: [], short: [], essay: [] };

    const activeRows = (profile.matrixRows || []).filter(r => r && r.unitId);
    const fallbackSlot = activeRows.length > 0
      ? {
          unitId: activeRows[0].unitId,
          chapterId: activeRows[0].chapterId || '',
          unitName: activeRows[0].unitName || 'Đơn vị kiến thức theo Ma trận',
          level: 'hieu',
          competency: ExamApp.Presets.getDefaultCompCode(m.subject || 'math')
        }
      : null;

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

    const pickForType = (typeKey, baseSlots, targetCount) => {
      if (targetCount <= 0) return;
      const templateSlots = (baseSlots && baseSlots.length > 0)
        ? baseSlots
        : (activeRows.length > 0
          ? activeRows.map(r => ({
              unitId: r.unitId,
              chapterId: r.chapterId || '',
              unitName: r.unitName || '',
              level: 'hieu',
              competency: ExamApp.Presets.getDefaultCompCode(subj)
            }))
          : (fallbackSlot ? [fallbackSlot] : []));

      for (let idx = 0; idx < targetCount; idx++) {
        const slotReq = templateSlots.length > 0 ? templateSlots[idx % templateSlots.length] : null;
        const unitSet = typeKey === 'tf'
          ? new Set(slotReq && slotReq.unitIds ? Array.from(slotReq.unitIds) : (slotReq && slotReq.unitId ? [slotReq.unitId] : []))
          : new Set(slotReq && slotReq.unitId ? [slotReq.unitId] : []);
        const chapSet = typeKey === 'tf'
          ? new Set(slotReq && slotReq.chapterIds ? Array.from(slotReq.chapterIds) : (slotReq && slotReq.chapterId ? [slotReq.chapterId] : []))
          : new Set(slotReq && slotReq.chapterId ? [slotReq.chapterId] : []);
        const targetLv = (slotReq && slotReq.level) || (typeKey === 'tf' && slotReq && slotReq.tfLevels && slotReq.tfLevels[0]) || 'hieu';

        const avail = candidatePool.filter(q => q && q.type === typeKey && !usedIds.has(q.id));
        const chosen =
          avail.find(q => unitSet.has(q.unitId) && (typeKey === 'tf' || q.level === targetLv)) ||
          avail.find(q => unitSet.has(q.unitId)) ||
          avail.find(q => chapSet.has(q.chapterId) && (typeKey === 'tf' || q.level === targetLv)) ||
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
      }
    };

    pickForType('mcq', reqs.mcq, needMcq);
    pickForType('tf', reqs.tf, needTf);
    pickForType('short', reqs.short, needShort);
    pickForType('essay', reqs.essay, needEssay);

    const totalPicked = out.mcq.length + out.tf.length + out.short.length + out.essay.length;
    return {
      mcq: out.mcq,
      tf: out.tf,
      short: out.short,
      essay: out.essay,
      stats: {
        mode: 'similar',
        multiplier: mult,
        examCounts,
        needMcq, needTf, needShort, needEssay, totalNeed,
        totalPicked,
        missingSlots,
        overlapOfficial: 0
      }
    };
  }

  // ===== PARSE & TỔNG HỢP THỐNG KÊ KẾT QUẢ HỌC SINH TỰ LUYỆN (Lớp · Điểm · Số lần làm bài) =====
  function normalizeClassName(cls) {
    return String(cls || '').trim().toUpperCase().replace(/\s+/g, '') || 'CHƯA RÕ LỚP';
  }

  function normalizeStudentKey(name, className) {
    const n = String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const c = normalizeClassName(className);
    return `${c}__${n}`;
  }

  function parseStudentPracticeLogs(rawText) {
    const lines = String(rawText || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const out = [];
    for (const ln of lines) {
      // Định dạng chuẩn copy từ Zalo: KQ|12A1|Nguyen Van A|Lan 2|8.50/10.00|28/12 19:45|Ma:1204
      if (/^KQ\|/i.test(ln)) {
        const parts = ln.split('|').map(s => s.trim());
        const className = normalizeClassName(parts[1] || '');
        const name = String(parts[2] || '').trim();
        const attM = String(parts[3] || '').match(/(\d+)/);
        const attemptNo = attM ? Number(attM[1]) : 1;
        const scParts = String(parts[4] || '').split('/');
        const score = parseFloat(String(scParts[0] || '').replace(',', '.'));
        const maxScore = parseFloat(String(scParts[1] || '10').replace(',', '.')) || 10;
        const submittedAt = parts[5] || '';
        const examCode = (parts[6] || '').replace(/^M[aã]:\s*/i, '');
        if (name && !isNaN(score)) {
          out.push({ name, className, attemptNo, score, maxScore, submittedAt, examCode });
        }
        continue;
      }
      // Định dạng CSV xuất từ trang tự luyện Online: HoTen,Lop,SoLanLam,Diem,DiemToiDa,MaDe,ThoiGian
      if (ln.includes(',') && !/^STT|^HoTen|^Họ/i.test(ln)) {
        const cells = ln.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
        // Hỗ trợ cả định dạng 7 cột chi tiết lượt làm (HoTen,Lop,Lan,Diem,Max,MaDe,ThoiGian) và dạng có STT ở cột 0
        let offset = /^\d+$/.test(cells[0]) ? 1 : 0;
        const name = cells[offset] || '';
        const className = normalizeClassName(cells[offset + 1] || '');
        const attNum = Number(String(cells[offset + 2] || '1').replace(/[^\d]/g, '')) || 1;
        const score = parseFloat(String(cells[offset + 3] || '').replace(',', '.'));
        const maxScore = parseFloat(String(cells[offset + 4] || '10').replace(',', '.')) || 10;
        const examCode = cells[offset + 5] || '';
        const submittedAt = cells[offset + 6] || '';
        if (name && !isNaN(score) && score >= 0 && score <= 100) {
          out.push({ name, className, attemptNo: attNum, score, maxScore, submittedAt, examCode });
        }
      }
    }
    return out;
  }

  function summarizeStudentPracticeLogs(logs, filterClass) {
    const list = (Array.isArray(logs) ? logs : []).filter(r => r && r.name && !isNaN(Number(r.score)));
    const allClasses = Array.from(new Set(list.map(r => normalizeClassName(r.className)))).sort();
    const scoped = (filterClass && filterClass !== 'all')
      ? list.filter(r => normalizeClassName(r.className) === normalizeClassName(filterClass))
      : list;

    const studentMap = new Map();
    scoped.forEach(rec => {
      const cls = normalizeClassName(rec.className);
      const key = normalizeStudentKey(rec.name, cls);
      if (!studentMap.has(key)) {
        studentMap.set(key, {
          key,
          name: String(rec.name).trim(),
          className: cls,
          attempts: []
        });
      }
      studentMap.get(key).attempts.push({
        attemptNo: Number(rec.attemptNo) || (studentMap.get(key).attempts.length + 1),
        score: Number(rec.score),
        maxScore: Number(rec.maxScore) || 10,
        submittedAt: rec.submittedAt || '',
        examCode: rec.examCode || ''
      });
    });

    const students = Array.from(studentMap.values()).map(st => {
      const scores = st.attempts.map(a => a.score);
      const maxAtt = st.attempts.reduce((mx, a) => Math.max(mx, Number(a.attemptNo) || 0), st.attempts.length);
      const bestScore = Math.max(...scores);
      const latestScore = scores[scores.length - 1];
      const avgScore = Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 100) / 100;
      return {
        name: st.name,
        className: st.className,
        attemptCount: Math.max(st.attempts.length, maxAtt),
        recordedCount: st.attempts.length,
        latestScore,
        bestScore,
        avgScore,
        attempts: st.attempts
      };
    }).sort((a, b) => a.className.localeCompare(b.className, 'vi') || b.bestScore - a.bestScore || a.name.localeCompare(b.name, 'vi'));

    const classMap = new Map();
    students.forEach(st => {
      if (!classMap.has(st.className)) {
        classMap.set(st.className, {
          className: st.className,
          studentCount: 0,
          totalAttempts: 0,
          bestScores: [],
          passedCount: 0
        });
      }
      const c = classMap.get(st.className);
      c.studentCount++;
      c.totalAttempts += st.attemptCount;
      c.bestScores.push(st.bestScore);
      if (st.bestScore >= 5) c.passedCount++;
    });

    const byClass = Array.from(classMap.values()).map(c => ({
      className: c.className,
      studentCount: c.studentCount,
      totalAttempts: c.totalAttempts,
      avgBest: c.bestScores.length > 0 ? Math.round((c.bestScores.reduce((s, x) => s + x, 0) / c.bestScores.length) * 100) / 100 : 0,
      maxScore: c.bestScores.length > 0 ? Math.max(...c.bestScores) : 0,
      minScore: c.bestScores.length > 0 ? Math.min(...c.bestScores) : 0,
      passedPct: c.studentCount > 0 ? Math.round((c.passedCount / c.studentCount) * 100) : 0
    })).sort((a, b) => a.className.localeCompare(b.className, 'vi'));

    return {
      allClasses,
      totalStudents: students.length,
      totalAttempts: students.reduce((s, st) => s + st.attemptCount, 0),
      byClass,
      students
    };
  }

  // 1. Xuất Đề tự luyện Online KHÔNG hiển thị câu hỏi trước — sinh đề tương tự đề thi đúng Ma trận + Thống kê Lớp / Điểm / Số lần làm bài
  function buildOnlinePracticeHtml(profile, examSet, customQuestions, customTitle, opts) {
    const o = opts || {};
    const m = (profile && profile.meta) || {};
    const subjName = (ExamApp.Presets && ExamApp.Presets.getSubjectFullName)
      ? ExamApp.Presets.getSubjectFullName(m.subject)
      : (m.subject || 'Toán');
    const pool = customQuestions || resolveExamPayload(profile, examSet);
    const w = (m.weights) || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const tfScoringMode = m.tfScoringMode === 'per_item' ? 'per_item' : 'tnthpt_2026';
    const title = customTitle || `Luyện thi trực tuyến chuẩn Ma trận – ${m.examType || 'Kiểm tra'} – ${subjName} Lớp ${m.grade || 12}`;
    const durationMin = Math.max(5, Number(m.duration) || 45);
    const topics = o.includeSummary ? buildStudyGuideTopics(profile) : [];

    const statsBase = (ExamApp.Store && ExamApp.Store.computeMatrixStats)
      ? ExamApp.Store.computeMatrixStats(profile)
      : { counters: { mcq: (pool.mcq || []).length, short: (pool.short || []).length, essay: (pool.essay || []).length }, tfQuestionCount: (pool.tf || []).length };

    // Số câu cho mỗi lượt thi = đúng cấu trúc Ma trận 1 đề kiểm tra (nhưng không vượt quá kho hiện có)
    const examCounts = {
      mcq: Math.min((pool.mcq || []).length, (o.examCounts && o.examCounts.mcq !== undefined) ? o.examCounts.mcq : (statsBase.counters.mcq || (pool.mcq || []).length)),
      tf: Math.min((pool.tf || []).length, (o.examCounts && o.examCounts.tf !== undefined) ? o.examCounts.tf : (statsBase.tfQuestionCount || (pool.tf || []).length)),
      short: Math.min((pool.short || []).length, (o.examCounts && o.examCounts.short !== undefined) ? o.examCounts.short : (statsBase.counters.short || (pool.short || []).length)),
      essay: Math.min((pool.essay || []).length, (o.examCounts && o.examCounts.essay !== undefined) ? o.examCounts.essay : (statsBase.counters.essay || (pool.essay || []).length))
    };
    const totalPerAttempt = examCounts.mcq + examCounts.tf + examCounts.short + examCounts.essay;
    const examKey = `${m.subject || 'math'}_${m.grade || 12}_${String(profile && profile.id || 'default').replace(/[^a-zA-Z0-9_-]/g, '')}`;

    const safeSanitizeSvg = (svg) => {
      if (ExamApp.CloudBank && typeof ExamApp.CloudBank.svgToSafeImgHtml === 'function') {
        return ExamApp.CloudBank.svgToSafeImgHtml(svg, 'max-height:220px;max-width:100%;height:auto;');
      }
      return '';
    };

    const rawReqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
      ? ExamApp.Mixer.getMatrixRequirements(profile)
      : { mcq: [], tf: [], short: [], essay: [] };
    const simplifySlots = (arr, typeKey) => (Array.isArray(arr) ? arr : []).map(s => ({
      unitIds: typeKey === 'tf' && s.unitIds ? Array.from(s.unitIds) : (s.unitId ? [s.unitId] : []),
      chapterIds: typeKey === 'tf' && s.chapterIds ? Array.from(s.chapterIds) : (s.chapterId ? [s.chapterId] : []),
      level: s.level || (s.tfLevels && s.tfLevels[0]) || ''
    }));

    const serializeQ = (q) => ({
      id: q.id || '',
      chapterId: q.chapterId || '',
      unitId: q.unitId || '',
      level: q.level || 'hieu',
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
      examKey,
      title,
      school: m.school || 'Trường PTDTNT tỉnh Tây Ninh',
      subject: subjName,
      grade: m.grade || 12,
      durationMin,
      tfScoringMode,
      examCounts,
      matrixSlots: {
        mcq: simplifySlots(rawReqs.mcq, 'mcq'),
        tf: simplifySlots(rawReqs.tf, 'tf'),
        short: simplifySlots(rawReqs.short, 'short'),
        essay: simplifySlots(rawReqs.essay, 'essay')
      },
      topics,
      pointsPerQ: {
        mcq: Number(w.mcq) > 0 ? Number(w.mcq) : 0.25,
        tf: Number(w.tf) > 0 ? Math.round(Number(w.tf) * 4 * 100) / 100 : 1.0,
        short: Number(w.short) > 0 ? Number(w.short) : 0.5,
        essay: Number(w.essayDefault) > 0 ? Number(w.essayDefault) : 1.0
      },
      pool: {
        mcq: (pool.mcq || []).map(serializeQ),
        tf: (pool.tf || []).map(serializeQ),
        short: (pool.short || []).map(serializeQ),
        essay: (pool.essay || []).map(serializeQ)
      }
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
  .topbar h1 { margin: 0; font-size: 15.5px; }
  .topbar .sub { font-size: 12px; color: #cbd5e1; }
  .timer { background: #1d4ed8; padding: 6px 12px; border-radius: 999px; font-weight: 700; font-variant-numeric: tabular-nums; font-size: 14px; display: none; }
  .wrap { max-width: 900px; margin: 18px auto 48px; padding: 0 14px; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 18px; margin-bottom: 14px; box-shadow: 0 1px 3px rgba(15,23,42,0.05); }
  .sec-hdr { font-size: 15px; font-weight: 700; color: #0b2239; border-bottom: 2px solid #dbeafe; padding-bottom: 6px; margin-bottom: 12px; }
  .gate-hero { background: linear-gradient(135deg, #0b2239, #1e40af); color: #fff; border-radius: 12px; padding: 20px; margin-bottom: 14px; }
  .pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: rgba(255,255,255,0.18); margin: 3px 4px 0 0; }
  .topic-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; margin-bottom: 8px; }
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
  .btn { padding: 9px 16px; border-radius: 9px; border: none; font-weight: 700; font-size: 13.5px; cursor: pointer; }
  .btn-primary { background: #1d4ed8; color: #fff; }
  .btn-success { background: #15803d; color: #fff; }
  .btn-outline { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }
  .result-banner { display: none; padding: 18px; border-radius: 12px; background: linear-gradient(135deg, #0b2239, #15803d); color: #fff; margin-bottom: 16px; }
  .visual { text-align: center; margin: 8px 0; }
  table.stat-tbl { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
  table.stat-tbl th, table.stat-tbl td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  table.stat-tbl th { background: #f1f5f9; color: #0f294a; }
  .toast { position: fixed; bottom: 18px; right: 18px; background: #0f172a; color: #fff; padding: 10px 16px; border-radius: 8px; font-size: 13px; display: none; z-index: 50; box-shadow: 0 4px 14px rgba(0,0,0,0.25); }
</style>
</head>
<body>
  <div class="topbar">
    <div>
      <h1>${escHtml(title)}</h1>
      <div class="sub">${escHtml(payload.school)} · Đề luyện tập tương tự đề thi (đúng Ma trận CV 7991)</div>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
      <button type="button" class="btn btn-outline" id="btnToggleStats" style="padding:6px 12px;font-size:12.5px;">📊 Thống kê Lớp &amp; Điểm</button>
      <span class="timer" id="timerBox">⏱️ ${durationMin}:00</span>
      <button type="button" class="btn btn-primary" id="btnSubmitTop" style="display:none;padding:7px 14px;font-size:13px;">✅ Nộp bài</button>
    </div>
  </div>

  <div class="wrap">
    <!-- MÀN HÌNH CHÀO (KHÔNG HIỂN THỊ TRƯỚC CÂU HỎI) -->
    <div id="startGate">
      <div class="gate-hero">
        <h2 style="margin:0 0 6px;font-size:20px;">🎯 Phòng luyện tập trực tuyến chuẩn Ma trận đề kiểm tra</h2>
        <div style="font-size:13.5px;opacity:0.95;margin-bottom:10px;">
          Câu hỏi được <strong>ẩn trước khi làm bài</strong>. Khi bấm <strong>Bắt đầu</strong>, hệ thống tự sinh 1 đề tương tự đề thi thật khớp đúng Ma trận (đảo câu hỏi &amp; phương án) và tự động thống kê <strong>Lớp · Điểm · Số lần làm bài</strong>.
        </div>
        <div>
          <span class="pill">⏱️ Thời gian: ${durationMin} phút</span>
          <span class="pill">📋 Tổng: ${totalPerAttempt} câu/lượt</span>
          ${examCounts.mcq > 0 ? `<span class="pill">NLC: ${examCounts.mcq} câu</span>` : ''}
          ${examCounts.tf > 0 ? `<span class="pill">Đúng–Sai: ${examCounts.tf} câu</span>` : ''}
          ${examCounts.short > 0 ? `<span class="pill">TLN: ${examCounts.short} câu</span>` : ''}
          ${examCounts.essay > 0 ? `<span class="pill">Tự luận: ${examCounts.essay} câu</span>` : ''}
        </div>
      </div>

      <div class="card">
        <h3 style="margin:0 0 10px;color:#0f294a;font-size:15px;">👤 Nhập thông tin học sinh để bắt đầu làm bài</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div style="flex:2;min-width:210px;">
            <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;">Họ và tên học sinh *</label>
            <input type="text" id="stuName" placeholder="Ví dụ: Nguyễn Văn An" style="width:100%;padding:9px 12px;border:1px solid #94a3b8;border-radius:8px;font-size:14px;">
          </div>
          <div style="flex:1;min-width:140px;">
            <label style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;">Lớp *</label>
            <input type="text" id="stuClass" placeholder="Ví dụ: 12A1" style="width:100%;padding:9px 12px;border:1px solid #94a3b8;border-radius:8px;font-size:14px;">
          </div>
        </div>
        <div id="gateErr" style="color:#dc2626;font-size:13px;font-weight:600;margin-bottom:8px;display:none;"></div>
        <button type="button" class="btn btn-primary" id="btnStartExam" style="width:100%;padding:12px;font-size:15px;">🚀 Bắt đầu làm bài (Tự sinh đề tương tự chuẩn Ma trận)</button>
      </div>

      <div id="topicsRoot"></div>
    </div>

    <!-- KHU VỰC BẢNG THỐNG KÊ LỚP · ĐIỂM · SỐ LẦN LÀM BÀI -->
    <div id="statsPanel" class="card" style="display:none;border-top:3px solid #0284c7;"></div>

    <!-- KHU VỰC LÀM BÀI (CHỈ HIỆN SAU KHI BẤM BẮT ĐẦU) -->
    <div id="examArea" style="display:none;">
      <div class="card" id="activeStudentBar" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;background:#eff6ff;border-color:#bfdbfe;padding:10px 14px;font-size:13.5px;"></div>
      <div class="result-banner" id="resultBanner"></div>
      <div id="examRoot"></div>
      <div style="display:flex;gap:10px;justify-content:center;margin-top:18px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary" id="btnSubmitBottom">✅ Nộp bài &amp; Xem lời giải chi tiết</button>
        <button type="button" class="btn btn-success" id="btnNewAttempt" style="display:none;">🔄 Làm đề tương tự mới (Đúng Ma trận)</button>
      </div>
    </div>
  </div>

  <div class="toast" id="toastBox"></div>

  <script>
  const DATA = ${jsonSafe};
  const STORAGE_KEY = 'examapp_practice_stats_' + DATA.examKey;
  let currentAttempt = null;
  let currentStudent = { name: '', className: '' };
  let currentExamCode = '1001';
  let submitted = false;
  let secLeft = DATA.durationMin * 60;
  let timerId = null;
  let statsFilterClass = 'all';

  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function showToast(msg) {
    const t = document.getElementById('toastBox');
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(t._tid);
    t._tid = setTimeout(() => { t.style.display = 'none'; }, 2800);
  }
  function copyTextSafe(txt, okMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(txt).then(() => showToast(okMsg)).catch(() => fallbackCopy(txt, okMsg));
      return;
    }
    fallbackCopy(txt, okMsg);
  }
  function fallbackCopy(txt, okMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(okMsg);
    } catch (e) {
      window.prompt('Copy dòng kết quả bên dưới để gửi Zalo thầy/cô:', txt);
    }
  }
  function loadLogs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveLogs(arr) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(arr)); } catch (e) {}
  }
  function normCls(c) {
    return String(c || '').trim().toUpperCase().replace(/\\s+/g, '') || 'CHƯA RÕ';
  }
  function shuffleArr(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
  function shuffleMcqOptions(q) {
    const letters = ['A', 'B', 'C', 'D'];
    const ansIdx = Math.max(0, letters.indexOf(String(q.answer || 'A').trim().toUpperCase()));
    const pairs = letters.map((L, i) => ({ text: (q.options || [])[i] || '', isCorrect: i === ansIdx }));
    const mixed = shuffleArr(pairs);
    const newAns = letters[mixed.findIndex(p => p.isCorrect)] || 'A';
    return Object.assign({}, q, { options: mixed.map(p => p.text), answer: newAns });
  }
  function drawMatrixAttempt() {
    const pickByMatrix = (typeKey, poolArr, targetN) => {
      const pool = shuffleArr(poolArr || []);
      const n = Math.min(Number(targetN) || 0, pool.length);
      if (n <= 0) return [];
      const slots = (DATA.matrixSlots && Array.isArray(DATA.matrixSlots[typeKey])) ? DATA.matrixSlots[typeKey] : [];
      if (slots.length === 0 || pool.length <= n) {
        return pool.slice(0, n);
      }
      const picked = [];
      const usedIdx = new Set();
      const takeMatch = (pred) => {
        for (let i = 0; i < pool.length; i++) {
          if (!usedIdx.has(i) && pred(pool[i])) {
            usedIdx.add(i);
            picked.push(pool[i]);
            return true;
          }
        }
        return false;
      };
      for (let s = 0; s < n; s++) {
        const slot = slots[s % slots.length];
        const uSet = new Set(slot.unitIds || []);
        const cSet = new Set(slot.chapterIds || []);
        const lv = slot.level || '';
        const ok =
          takeMatch(q => uSet.has(q.unitId) && (typeKey === 'tf' || !lv || q.level === lv)) ||
          takeMatch(q => uSet.has(q.unitId)) ||
          takeMatch(q => cSet.has(q.chapterId) && (typeKey === 'tf' || !lv || q.level === lv)) ||
          takeMatch(q => cSet.has(q.chapterId)) ||
          takeMatch(() => true);
        if (!ok) break;
      }
      return shuffleArr(picked);
    };
    return {
      mcq: pickByMatrix('mcq', DATA.pool.mcq, DATA.examCounts.mcq).map(shuffleMcqOptions),
      tf: pickByMatrix('tf', DATA.pool.tf, DATA.examCounts.tf),
      short: pickByMatrix('short', DATA.pool.short, DATA.examCounts.short),
      essay: pickByMatrix('essay', DATA.pool.essay, DATA.examCounts.essay)
    };
  }
  function renderMath(str) {
    const parts = String(str || '').split(/(\\$\\$[\\s\\S]+?\\$\\$|\\$[^$\\n]+?\\$)/g);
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
    tRoot.innerHTML = '<div class="card"><details><summary style="cursor:pointer;font-size:14.5px;font-weight:700;color:#0b2239;">📚 Xem Trọng tâm kiến thức &amp; Yêu cầu cần đạt trước khi làm bài (' + DATA.topics.length + ' chủ đề)</summary><div style="margin-top:10px;">'
      + DATA.topics.map((ch, idx) => '<div class="topic-card"><h4 style="margin:0 0 4px;">' + (idx + 1) + '. ' + esc(ch.chapterName) + '</h4>'
        + (ch.units || []).map(u => '<div style="margin:5px 0;font-size:13px;"><strong>• ' + esc(u.unitName) + '</strong>'
          + (u.biet ? '<div style="margin-left:12px;"><em>Nhận biết:</em> ' + renderMath(u.biet) + '</div>' : '')
          + (u.hieu ? '<div style="margin-left:12px;"><em>Thông hiểu:</em> ' + renderMath(u.hieu) + '</div>' : '')
          + (u.vd ? '<div style="margin-left:12px;"><em>Vận dụng:</em> ' + renderMath(u.vd) + '</div>' : '')
          + '</div>').join('')
        + '</div>').join('')
      + '</div></details></div>';
  }
  function renderExam() {
    const root = document.getElementById('examRoot');
    if (!currentAttempt) return;
    let html = '';
    if (currentAttempt.mcq.length > 0) {
      html += '<div class="card"><div class="sec-hdr">PHẦN I. Trắc nghiệm nhiều phương án lựa chọn (' + currentAttempt.mcq.length + ' câu · ' + DATA.pointsPerQ.mcq + ' điểm/câu)</div>';
      currentAttempt.mcq.forEach((q, idx) => {
        const letters = ['A','B','C','D'];
        html += '<div class="q-item" id="mcq_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + '<div class="opts">' + letters.map((L, oi) => '<label class="opt-lbl" data-opt="' + L + '"><input type="radio" name="mcq_' + idx + '" value="' + L + '"><span><strong>' + L + '.</strong> ' + renderMath(q.options[oi] || '') + '</span></label>').join('') + '</div>'
          + '<div class="sol-box" id="sol_mcq_' + idx + '"><strong>Đáp án đúng: ' + esc(q.answer) + '</strong>' + (q.solution ? '<div style="margin-top:4px;">' + renderMath(q.solution) + '</div>' : '') + '</div></div>';
      });
      html += '</div>';
    }
    if (currentAttempt.tf.length > 0) {
      const tfModeLbl = DATA.tfScoringMode === 'per_item'
        ? 'Mỗi ý đúng 25% số điểm câu'
        : 'Thang CV 7991: 1 ý=10%, 2 ý=25%, 3 ý=50%, 4 ý=100%';
      html += '<div class="card"><div class="sec-hdr">PHẦN II. Trắc nghiệm Đúng – Sai (' + currentAttempt.tf.length + ' câu · ' + tfModeLbl + ')</div>';
      currentAttempt.tf.forEach((q, idx) => {
        const subLetters = ['a','b','c','d'];
        html += '<div class="q-item" id="tf_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + q.tfItems.map((it, si) => '<div class="tf-row" id="tf_' + idx + '_' + si + '"><div><strong>' + subLetters[si] + ')</strong> ' + renderMath(it.text) + '</div><div class="tf-btns"><label><input type="radio" name="tf_' + idx + '_' + si + '" value="true"> Đúng</label><label><input type="radio" name="tf_' + idx + '_' + si + '" value="false"> Sai</label></div></div>').join('')
          + '<div class="sol-box" id="sol_tf_' + idx + '"><strong>Đáp án:</strong> ' + q.tfItems.map((it, si) => subLetters[si] + ') ' + (it.correct ? 'Đúng' : 'Sai')).join(' · ') + (q.solution ? '<div style="margin-top:4px;">' + renderMath(q.solution) + '</div>' : '') + '</div></div>';
      });
      html += '</div>';
    }
    if (currentAttempt.short.length > 0) {
      html += '<div class="card"><div class="sec-hdr">PHẦN III. Trắc nghiệm Trả lời ngắn (' + currentAttempt.short.length + ' câu · ' + DATA.pointsPerQ.short + ' điểm/câu)</div>';
      currentAttempt.short.forEach((q, idx) => {
        html += '<div class="q-item" id="short_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + '<input type="text" class="sh-inp" id="inp_short_' + idx + '" placeholder="Nhập đáp số (VD: 12,5 hoặc -3)">'
          + '<div class="sol-box" id="sol_short_' + idx + '"><strong>Đáp số chuẩn: ' + esc(q.answer) + '</strong>' + (q.solution ? '<div style="margin-top:4px;">' + renderMath(q.solution) + '</div>' : '') + '</div></div>';
      });
      html += '</div>';
    }
    if (currentAttempt.essay.length > 0) {
      html += '<div class="card"><div class="sec-hdr">PHẦN IV. Tự luận (' + currentAttempt.essay.length + ' câu)</div>';
      currentAttempt.essay.forEach((q, idx) => {
        html += '<div class="q-item" id="essay_' + idx + '"><div class="q-stem"><strong>Câu ' + (idx+1) + '.</strong> ' + renderMath(q.content) + '</div>'
          + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
          + '<textarea style="width:100%;min-height:76px;padding:8px;border:1px solid #cbd5e1;border-radius:8px;font-family:inherit;" placeholder="Ghi nháp ý chính bài làm tự luận..."></textarea>'
          + '<div class="sol-box" id="sol_essay_' + idx + '"><strong>Hướng dẫn chấm / Lời giải:</strong><div style="margin-top:4px;">' + renderMath(q.solution || 'Xem biểu điểm chi tiết.') + '</div></div></div>';
      });
      html += '</div>';
    }
    root.innerHTML = html;
  }
  function renderStatsPanel() {
    const panel = document.getElementById('statsPanel');
    const logs = loadLogs();
    const classes = Array.from(new Set(logs.map(r => normCls(r.className)))).sort();
    const scoped = statsFilterClass === 'all' ? logs : logs.filter(r => normCls(r.className) === statsFilterClass);

    const stuMap = new Map();
    scoped.forEach(r => {
      const cls = normCls(r.className);
      const k = cls + '__' + String(r.name || '').trim().toLowerCase();
      if (!stuMap.has(k)) stuMap.set(k, { name: r.name, className: cls, list: [] });
      stuMap.get(k).list.push(r);
    });
    const students = Array.from(stuMap.values()).map(s => {
      const scs = s.list.map(x => Number(x.score) || 0);
      return {
        name: s.name,
        className: s.className,
        attempts: s.list.length,
        latest: scs[scs.length - 1],
        best: Math.max(...scs),
        avg: Math.round((scs.reduce((a,b)=>a+b,0)/scs.length)*100)/100,
        history: scs.map((v, i) => 'L' + (i+1) + ': ' + v.toFixed(2).replace('.', ',')).join(' · ')
      };
    });

    const clsMap = new Map();
    students.forEach(st => {
      if (!clsMap.has(st.className)) clsMap.set(st.className, { className: st.className, hs: 0, turns: 0, bests: [] });
      const c = clsMap.get(st.className);
      c.hs++; c.turns += st.attempts; c.bests.push(st.best);
    });
    const byClass = Array.from(clsMap.values());

    panel.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">'
      + '<strong style="color:#0f294a;font-size:15px;">📊 Thống kê Lớp · Điểm · Số lần làm bài (' + logs.length + ' lượt làm)</strong>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">'
      + '<select id="selStatClass" style="padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;"><option value="all">Tất cả các lớp (' + classes.length + ')</option>'
      + classes.map(c => '<option value="' + esc(c) + '"' + (statsFilterClass === c ? ' selected' : '') + '>Lớp ' + esc(c) + '</option>').join('') + '</select>'
      + '<button type="button" class="btn btn-primary" id="btnCopyAllLogs" style="padding:5px 10px;font-size:12px;">📋 Copy gửi GV</button>'
      + '<button type="button" class="btn btn-success" id="btnExportStatsCsv" style="padding:5px 10px;font-size:12px;">📥 Tải CSV Excel</button>'
      + '</div></div>'
      + (logs.length === 0
        ? '<div style="color:#64748b;font-size:13px;">Chưa có lượt nộp bài nào trên thiết bị này.</div>'
        : '<div style="overflow-x:auto;"><table class="stat-tbl"><thead><tr><th>Lớp</th><th>Số HS</th><th>Tổng số lần làm</th><th>Điểm TB (cao nhất)</th><th>Cao nhất</th><th>Thấp nhất</th></tr></thead><tbody>'
          + byClass.map(c => '<tr><td><strong>' + esc(c.className) + '</strong></td><td>' + c.hs + '</td><td><strong>' + c.turns + '</strong></td><td>' + (c.bests.reduce((a,b)=>a+b,0)/c.bests.length).toFixed(2).replace('.', ',') + '</td><td>' + Math.max(...c.bests).toFixed(2).replace('.', ',') + '</td><td>' + Math.min(...c.bests).toFixed(2).replace('.', ',') + '</td></tr>').join('')
          + '</tbody></table></div>'
          + '<div style="overflow-x:auto;margin-top:10px;"><table class="stat-tbl"><thead><tr><th>STT</th><th>Họ và tên</th><th>Lớp</th><th>Số lần làm bài</th><th>Điểm gần nhất</th><th>Điểm cao nhất</th><th>Chi tiết các lần</th></tr></thead><tbody>'
          + students.map((st, idx) => '<tr><td>' + (idx+1) + '</td><td><strong>' + esc(st.name) + '</strong></td><td>' + esc(st.className) + '</td><td><strong>' + st.attempts + ' lần</strong></td><td>' + st.latest.toFixed(2).replace('.', ',') + '</td><td><strong style="color:#15803d;">' + st.best.toFixed(2).replace('.', ',') + '</strong></td><td style="font-size:12px;color:#475569;">' + esc(st.history) + '</td></tr>').join('')
          + '</tbody></table></div>');

    const sel = document.getElementById('selStatClass');
    if (sel) sel.addEventListener('change', () => { statsFilterClass = sel.value; renderStatsPanel(); });
    const btnCopyAll = document.getElementById('btnCopyAllLogs');
    if (btnCopyAll) btnCopyAll.addEventListener('click', () => {
      const txt = scoped.map(r => 'KQ|' + normCls(r.className) + '|' + r.name + '|Lan ' + r.attemptNo + '|' + Number(r.score).toFixed(2) + '/' + Number(r.maxScore || 10).toFixed(2) + '|' + (r.submittedAt || '') + '|Ma:' + (r.examCode || '')).join('\\n');
      copyTextSafe(txt, 'Đã copy ' + scoped.length + ' lượt kết quả — dán vào Zalo hoặc Tab 5 của GV!');
    });
    const btnCsv = document.getElementById('btnExportStatsCsv');
    if (btnCsv) btnCsv.addEventListener('click', () => {
      const rows = [['HoTen', 'Lop', 'LanThu', 'Diem', 'DiemToiDa', 'MaDe', 'ThoiGian']];
      scoped.forEach(r => rows.push([r.name, normCls(r.className), r.attemptNo, Number(r.score).toFixed(2), Number(r.maxScore || 10).toFixed(2), r.examCode || '', r.submittedAt || '']));
      const csv = '\\uFEFF' + rows.map(r => r.map(x => '"' + String(x || '').replace(/"/g, '""') + '"').join(',')).join('\\r\\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = u; a.download = 'ThongKe_TuLuyen_' + DATA.examKey + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 1000);
    });
  }
  function startNewAttempt() {
    currentAttempt = drawMatrixAttempt();
    currentExamCode = String(1000 + Math.floor(Math.random() * 9000));
    submitted = false;
    secLeft = DATA.durationMin * 60;
    const prevCount = loadLogs().filter(r => normCls(r.className) === currentStudent.className && String(r.name || '').trim().toLowerCase() === currentStudent.name.toLowerCase()).length;
    document.getElementById('startGate').style.display = 'none';
    document.getElementById('examArea').style.display = 'block';
    document.getElementById('timerBox').style.display = 'inline-block';
    document.getElementById('btnSubmitTop').style.display = 'inline-block';
    document.getElementById('resultBanner').style.display = 'none';
    document.getElementById('btnNewAttempt').style.display = 'none';
    document.getElementById('activeStudentBar').innerHTML = '<span>👤 Học sinh: <strong>' + esc(currentStudent.name) + '</strong> · Lớp: <strong>' + esc(currentStudent.className) + '</strong></span><span>📋 Mã đề luyện: <strong>' + currentExamCode + '</strong> · Lần làm thứ <strong>' + (prevCount + 1) + '</strong></span>';
    renderExam();
    startTimer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function gradeExam() {
    if (submitted || !currentAttempt) return;
    submitted = true;
    if (timerId) clearInterval(timerId);
    let score = 0;
    let maxAuto = 0;
    let rightMcq = 0, rightShort = 0, tfFull = 0;

    currentAttempt.mcq.forEach((q, idx) => {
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
    currentAttempt.tf.forEach((q, idx) => {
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

    currentAttempt.short.forEach((q, idx) => {
      maxAuto += DATA.pointsPerQ.short;
      const box = document.getElementById('short_' + idx);
      const val = document.getElementById('inp_short_' + idx).value;
      const ok = normNum(val) !== '' && normNum(val) === normNum(q.answer);
      if (ok) { score += DATA.pointsPerQ.short; rightShort++; }
      box.classList.add(ok ? 'is-ok' : 'is-wrong');
      document.getElementById('sol_short_' + idx).style.display = 'block';
    });

    currentAttempt.essay.forEach((q, idx) => {
      document.getElementById('sol_essay_' + idx).style.display = 'block';
    });

    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const ts = pad2(now.getDate()) + '/' + pad2(now.getMonth() + 1) + ' ' + pad2(now.getHours()) + ':' + pad2(now.getMinutes());
    const logs = loadLogs();
    const myPrev = logs.filter(r => normCls(r.className) === currentStudent.className && String(r.name || '').trim().toLowerCase() === currentStudent.name.toLowerCase());
    const attemptNo = myPrev.length + 1;
    const rec = {
      name: currentStudent.name,
      className: currentStudent.className,
      attemptNo,
      score: Math.round(score * 100) / 100,
      maxScore: Math.round(maxAuto * 100) / 100,
      examCode: currentExamCode,
      submittedAt: ts
    };
    logs.push(rec);
    saveLogs(logs);
    const myBest = Math.max(...logs.filter(r => normCls(r.className) === currentStudent.className && String(r.name || '').trim().toLowerCase() === currentStudent.name.toLowerCase()).map(r => r.score));
    const reportLine = 'KQ|' + rec.className + '|' + rec.name + '|Lan ' + rec.attemptNo + '|' + rec.score.toFixed(2) + '/' + rec.maxScore.toFixed(2) + '|' + rec.submittedAt + '|Ma:' + rec.examCode;

    const banner = document.getElementById('resultBanner');
    banner.style.display = 'block';
    banner.innerHTML = '<h2 style="margin:0 0 6px;">🎉 Kết quả lần ' + attemptNo + ': ' + rec.score.toFixed(2).replace('.', ',') + ' / ' + rec.maxScore.toFixed(2).replace('.', ',') + ' điểm</h2>'
      + '<div style="font-size:13.5px;opacity:0.95;margin-bottom:10px;">Học sinh: <strong>' + esc(rec.name) + '</strong> · Lớp: <strong>' + esc(rec.className) + '</strong> · Số lần đã làm: <strong>' + attemptNo + ' lần</strong> · Điểm cao nhất: <strong>' + myBest.toFixed(2).replace('.', ',') + '</strong><br>TN đúng: ' + rightMcq + '/' + currentAttempt.mcq.length + ' · Đ/S đúng trọn: ' + tfFull + '/' + currentAttempt.tf.length + ' · TLN đúng: ' + rightShort + '/' + currentAttempt.short.length + '</div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
      + '<button type="button" class="btn" id="btnCopyMyResult" style="background:#fff;color:#0b2239;">📋 Copy kết quả gửi Zalo GV</button>'
      + '<button type="button" class="btn" id="btnOpenStatsAfter" style="background:rgba(255,255,255,0.2);color:#fff;border:1px solid rgba(255,255,255,0.4);">📊 Xem bảng thống kê Lớp</button>'
      + '</div>';
    document.getElementById('btnCopyMyResult').addEventListener('click', () => {
      copyTextSafe(reportLine, 'Đã copy kết quả! Học sinh dán gửi vào nhóm Zalo cho thầy/cô.');
    });
    document.getElementById('btnOpenStatsAfter').addEventListener('click', () => {
      const p = document.getElementById('statsPanel');
      p.style.display = 'block';
      renderStatsPanel();
      p.scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('btnNewAttempt').style.display = 'inline-block';
    document.getElementById('btnSubmitTop').style.display = 'none';
    if (document.getElementById('statsPanel').style.display !== 'none') renderStatsPanel();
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
    // Khôi phục họ tên & lớp lần trước để học sinh tiện làm lại
    try {
      const savedStu = JSON.parse(localStorage.getItem(STORAGE_KEY + '_stu') || 'null');
      if (savedStu) {
        if (savedStu.name) document.getElementById('stuName').value = savedStu.name;
        if (savedStu.className) document.getElementById('stuClass').value = savedStu.className;
      }
    } catch (e) {}

    document.getElementById('btnStartExam').addEventListener('click', () => {
      const name = document.getElementById('stuName').value.trim();
      const cls = normCls(document.getElementById('stuClass').value);
      const errEl = document.getElementById('gateErr');
      if (!name || cls === 'CHƯA RÕ') {
        errEl.textContent = 'Vui lòng nhập đầy đủ Họ và tên và Lớp (ví dụ: 12A1) trước khi bắt đầu!';
        errEl.style.display = 'block';
        return;
      }
      errEl.style.display = 'none';
      currentStudent = { name, className: cls };
      try { localStorage.setItem(STORAGE_KEY + '_stu', JSON.stringify(currentStudent)); } catch (e) {}
      startNewAttempt();
    });

    document.getElementById('btnToggleStats').addEventListener('click', () => {
      const p = document.getElementById('statsPanel');
      if (p.style.display === 'none') {
        p.style.display = 'block';
        renderStatsPanel();
      } else {
        p.style.display = 'none';
      }
    });

    document.getElementById('btnSubmitTop').addEventListener('click', gradeExam);
    document.getElementById('btnSubmitBottom').addEventListener('click', gradeExam);
    document.getElementById('btnNewAttempt').addEventListener('click', startNewAttempt);
  });
  </script>
</body>
</html>`;
  }

  function exportOnlinePracticeHtml(profile, examSet, customQuestions, customTitle, opts) {
    const html = buildOnlinePracticeHtml(profile, examSet, customQuestions, customTitle, opts);
    const m = (profile && profile.meta) || {};
    const prefix = customTitle && /phụ đạo/i.test(customTitle) ? 'PhieuPhuDao' : 'DeTuLuyen_ChuanMaTran';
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
          <div style="font-style:italic;font-size:11pt;">Số lượng: ${totalQ} câu ôn tập theo Ma trận đề kiểm tra</div>
        </td>
      </tr>
    </table>
    <div style="margin:6px 0 10px;font-size:12pt;">Họ và tên học sinh: ........................................................................ Lớp: ......................</div>
    ${topicsHtml}
    <h3 class="sec-title">${topics.length > 0 ? 'PHẦN B. ' : ''}HỆ THỐNG CÂU HỎI ÔN TẬP (${totalQ} CÂU)</h3>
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

  function exportStudentPracticeStatsCsv(profile, logs, filterClass) {
    const sum = summarizeStudentPracticeLogs(logs, filterClass);
    const rows = [
      ['STT', 'HoTen', 'Lop', 'SoLanLamBai', 'DiemGanNhat', 'DiemCaoNhat', 'DiemTrungBinh', 'ChiTietCacLan']
    ];
    sum.students.forEach((st, idx) => {
      const hist = st.attempts.map((a, i) => `L${i + 1}:${a.score.toFixed(2)}`).join('; ');
      rows.push([idx + 1, st.name, st.className, st.attemptCount, st.latestScore.toFixed(2), st.bestScore.toFixed(2), st.avgScore.toFixed(2), hist]);
    });
    const csv = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
    const m = (profile && profile.meta) || {};
    const fname = `ThongKe_TuLuyen_${m.subject || 'Toan'}_Lop${m.grade || 12}.csv`;
    triggerDownload(csv, fname, 'text/csv;charset=utf-8');
    return fname;
  }

  ExamApp.PracticeExport = {
    buildStudyGuideTopics,
    buildStudyGuideQuestions,
    parseStudentPracticeLogs,
    summarizeStudentPracticeLogs,
    exportStudentPracticeStatsCsv,
    buildOnlinePracticeHtml,
    exportOnlinePracticeHtml,
    buildStudyGuidePrintHtml,
    openPrintStudyGuide,
    buildGoogleFormsCsv,
    exportGoogleFormsCsv
  };
})();
