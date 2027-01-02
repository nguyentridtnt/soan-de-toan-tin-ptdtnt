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
    setTimeout(() => URL.revokeObjectURL(url), 15000);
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
      let bestIdx = 0;
      for (let i = 1; i < st.attempts.length; i++) {
        if (st.attempts[i].score > st.attempts[bestIdx].score) bestIdx = i;
      }
      const bestAtt = st.attempts[bestIdx] || { score: 0, maxScore: 10 };
      const bestScore = bestAtt.score;
      const bestMaxScore = bestAtt.maxScore > 0 ? bestAtt.maxScore : 10;
      const bestRatio = bestMaxScore > 0 ? (bestScore / bestMaxScore) : 0;
      const latestScore = scores[scores.length - 1];
      const avgScore = Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 100) / 100;
      return {
        name: st.name,
        className: st.className,
        attemptCount: Math.max(st.attempts.length, maxAtt),
        recordedCount: st.attempts.length,
        latestScore,
        bestScore,
        maxScore: bestMaxScore,
        bestPct: Math.round(bestRatio * 100),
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
          maxScoreRef: st.maxScore || 10,
          passedCount: 0
        });
      }
      const c = classMap.get(st.className);
      c.studentCount++;
      c.totalAttempts += st.attemptCount;
      c.bestScores.push(st.bestScore);
      const effMax = st.maxScore > 0 ? st.maxScore : 10;
      if (st.bestScore + 1e-6 >= effMax * 0.5) c.passedCount++;
    });

    const byClass = Array.from(classMap.values()).map(c => ({
      className: c.className,
      studentCount: c.studentCount,
      totalAttempts: c.totalAttempts,
      maxScore: c.maxScoreRef,
      avgBest: c.bestScores.length > 0 ? Math.round((c.bestScores.reduce((s, x) => s + x, 0) / c.bestScores.length) * 100) / 100 : 0,
      maxScoreVal: c.bestScores.length > 0 ? Math.max(...c.bestScores) : 0,
      maxScoreEarned: c.bestScores.length > 0 ? Math.max(...c.bestScores) : 0,
      minScore: c.bestScores.length > 0 ? Math.min(...c.bestScores) : 0,
      passedPct: c.studentCount > 0 ? Math.round((c.passedCount / c.studentCount) * 100) : 0
    })).map(c => Object.assign(c, { maxScore: c.maxScoreEarned, scaleMax: c.maxScore })).sort((a, b) => a.className.localeCompare(b.className, 'vi'));

    return {
      allClasses,
      totalStudents: students.length,
      totalAttempts: students.reduce((s, st) => s + st.attemptCount, 0),
      byClass,
      students
    };
  }

  // Tạo payload chuẩn hóa công thức toán SGK + Ma trận để dùng chung cho Link Tự luyện Online (Firestore) và file Offline (.html)
  function buildPracticeRoomPayload(profile, examSet, customQuestions, customTitle, opts) {
    const o = opts || {};
    const m = (profile && profile.meta) || {};
    const subjName = (ExamApp.Presets && ExamApp.Presets.getSubjectFullName)
      ? ExamApp.Presets.getSubjectFullName(m.subject)
      : (m.subject || 'Toán');
    const pool = customQuestions || resolveExamPayload(profile, examSet);
    const w = (m.weights) || { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 };
    const tfScoringMode = m.tfScoringMode === 'per_item' ? 'per_item' : 'tnthpt_2026';
    const title = customTitle || `Luyện tập – ${subjName} Lớp ${m.grade || 12}`;
    const durationMin = Math.max(5, Number(m.duration) || 45);
    const normMath = (txt) => {
      const s = String(txt === null || txt === undefined ? '' : txt);
      if (!s.trim()) return '';
      if (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function') {
        return ExamApp.MathRenderer.normalizeSgkMathText(s);
      }
      return s;
    };
    const topics = o.includeSummary
      ? buildStudyGuideTopics(profile).map(ch => ({
          chapterId: ch.chapterId,
          chapterName: ch.chapterName,
          units: (ch.units || []).map(u => ({
            unitId: u.unitId,
            unitName: u.unitName,
            biet: normMath(u.biet),
            hieu: normMath(u.hieu),
            vd: normMath(u.vd)
          }))
        }))
      : [];

    const statsBase = (ExamApp.Store && ExamApp.Store.computeMatrixStats)
      ? ExamApp.Store.computeMatrixStats(profile)
      : { counters: { mcq: (pool.mcq || []).length, short: (pool.short || []).length, essay: (pool.essay || []).length }, tfQuestionCount: (pool.tf || []).length };

    const examCounts = {
      mcq: Math.min((pool.mcq || []).length, (o.examCounts && o.examCounts.mcq !== undefined) ? o.examCounts.mcq : (statsBase.counters.mcq || (pool.mcq || []).length)),
      tf: Math.min((pool.tf || []).length, (o.examCounts && o.examCounts.tf !== undefined) ? o.examCounts.tf : (statsBase.tfQuestionCount || (pool.tf || []).length)),
      short: Math.min((pool.short || []).length, (o.examCounts && o.examCounts.short !== undefined) ? o.examCounts.short : (statsBase.counters.short || (pool.short || []).length)),
      essay: Math.min((pool.essay || []).length, (o.examCounts && o.examCounts.essay !== undefined) ? o.examCounts.essay : (statsBase.counters.essay || (pool.essay || []).length))
    };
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

    const normalizeAudioUrlLocal = (raw) => {
      const s = String(raw || '').trim();
      if (!s || !/^https?:\/\//i.test(s) || s.length > 500) return '';
      const gdFile = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
      if (gdFile) return `https://drive.google.com/uc?export=download&id=${gdFile[1]}`;
      const gdOpen = s.match(/drive\.google\.com\/open\?[^#]*id=([a-zA-Z0-9_-]{10,})/);
      if (gdOpen) return `https://drive.google.com/uc?export=download&id=${gdOpen[1]}`;
      return s;
    };

    const rawRs = o.roomSettings || (profile && profile.practiceRoomSettings) || {};
    const cleanClassList = (Array.isArray(rawRs.classList)
      ? rawRs.classList
      : String(rawRs.classList || '').split(/[,;\n]+/))
      .map(c => String(c || '').trim().toUpperCase().replace(/\s+/g, ''))
      .filter(Boolean)
      .slice(0, 40);
    const roomSettings = {
      deadlineAt: String(rawRs.deadlineAt || '').trim().slice(0, 32),
      maxAttempts: Math.max(0, Math.min(50, Math.floor(Number(rawRs.maxAttempts) || 0))),
      classList: Array.from(new Set(cleanClassList))
    };

    const serializeQ = (q) => ({
      id: q.id || '',
      chapterId: q.chapterId || '',
      unitId: q.unitId || '',
      level: q.level || 'hieu',
      type: q.type || 'mcq',
      passageGroup: String(q.passageGroup || '').trim(),
      passageTitle: String(q.passageTitle || '').trim(),
      passageText: q.passageText ? normMath(q.passageText) : '',
      audioUrl: normalizeAudioUrlLocal(q.audioUrl || ''),
      audioMaxPlays: Math.max(0, Math.min(20, Math.floor(Number(q.audioMaxPlays) || 0))),
      content: normMath(q.content || ''),
      options: Array.isArray(q.options) ? q.options.map(opt => normMath(stripOptPrefix(opt))) : [],
      answer: String(q.answer || ''),
      answerDisplay: normMath(q.answer || ''),
      tfItems: Array.isArray(q.tfItems) ? q.tfItems.map(it => ({ text: normMath(stripTfPrefix(it.text)), correct: Boolean(it.correct) })) : [],
      solution: normMath(q.solution || ''),
      rubric: Array.isArray(q.rubric)
        ? q.rubric.filter(r => r && String(r.step || '').trim()).map(r => ({
            step: normMath(r.step || ''),
            point: Number(r.point ?? r.points ?? 0) || 0
          }))
        : [],
      visualHtml: (() => {
        const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
          ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
          : (q.svg || '');
        if (safeSvg) return safeSanitizeSvg(safeSvg);
        return (q.imageDataUrl && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(q.imageDataUrl))
          ? `<img src="${q.imageDataUrl}" alt="Hình minh họa" style="max-height:220px;max-width:100%;" />`
          : '';
      })()
    });

    return {
      examKey,
      title,
      subject: subjName,
      subjectId: m.subject || 'math',
      grade: Number(m.grade) || 12,
      durationMin,
      tfScoringMode,
      examCounts,
      roomSettings,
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
  }

  // 1. Xuất Đề tự luyện Online KHÔNG hiển thị câu hỏi trước — hiển thị từng câu, bỏ tiêu đề rườm rà, chuẩn công thức KaTeX + Thống kê Lớp / Điểm / Số lần làm bài
  function buildOnlinePracticeHtml(profile, examSet, customQuestions, customTitle, opts) {
    const payload = buildPracticeRoomPayload(profile, examSet, customQuestions, customTitle, opts);
    const title = payload.title;
    const durationMin = payload.durationMin;
    const examCounts = payload.examCounts;
    const totalPerAttempt = examCounts.mcq + examCounts.tf + examCounts.short + examCounts.essay;
    const jsonSafe = JSON.stringify(payload).replace(/<\/script/gi, '<\\/script');

    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
<title>${escHtml(title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js"></script>
<script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/mhchem.min.js"></script>
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background: #f1f5f9; color: #0f172a; line-height: 1.6; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 12px 12px 92px; }
  .exam-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; align-items: start; }
  @media (min-width: 820px) { .exam-layout { grid-template-columns: minmax(0, 1fr) 268px; } }
  .exam-main { min-width: 0; }
  .side-nav { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 13px 14px; box-shadow: 0 2px 10px rgba(15,23,42,0.05); }
  @media (min-width: 820px) { .side-nav { position: sticky; top: 60px; max-height: calc(100vh - 144px); overflow-y: auto; } }
  .side-part { font-size: 11.5px; font-weight: 800; color: #1e40af; text-transform: uppercase; letter-spacing: 0.02em; margin: 10px 0 6px; padding-bottom: 3px; border-bottom: 1px dashed #dbeafe; }
  .side-part:first-child { margin-top: 0; }
  .side-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .side-dot { height: 36px; border-radius: 9px; border: 1.5px solid #cbd5e1; background: #f8fafc; font-weight: 800; font-size: 13px; color: #334155; cursor: pointer; transition: all 0.12s ease; }
  .side-dot:hover { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; }
  .side-dot.done { background: #dbeafe; border-color: #3b82f6; color: #1d4ed8; }
  .side-dot.cur { box-shadow: 0 0 0 2.5px #1d4ed8; border-color: #1d4ed8; background: #1d4ed8; color: #fff; }
  .side-dot.ok { background: #dcfce7; border-color: #16a34a; color: #15803d; }
  .side-dot.part { background: #fef3c7; border-color: #d97706; color: #b45309; }
  .side-dot.bad { background: #fee2e2; border-color: #dc2626; color: #b91c1c; }
  .side-dot.cur.ok { background: #16a34a; color: #fff; box-shadow: 0 0 0 2.5px #15803d; }
  .side-dot.cur.part { background: #d97706; color: #fff; box-shadow: 0 0 0 2.5px #b45309; }
  .side-dot.cur.bad { background: #dc2626; color: #fff; box-shadow: 0 0 0 2.5px #b91c1c; }
  .side-legend { display: flex; flex-wrap: wrap; gap: 8px; font-size: 11px; color: #475569; margin-top: 10px; padding-top: 8px; border-top: 1px solid #f1f5f9; }
  .leg-i { display: inline-flex; align-items: center; gap: 4px; }
  .leg-sw { width: 10px; height: 10px; border-radius: 3px; border: 1px solid #cbd5e1; display: inline-block; }

  .gate-wrap { max-width: 520px; margin: 22px auto 40px; padding: 0 14px; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 16px; margin-bottom: 12px; box-shadow: 0 2px 8px rgba(15,23,42,0.05); }
  .pill { display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; }
  .pill-dark { background: #0f172a; color: #fff; border-color: #0f172a; }
  .pill-ok { background: #dcfce7; color: #15803d; border-color: #86efac; }

  /* Thanh điều khiển siêu gọn khi làm bài (KHÔNG tiêu đề rườm rà) */
  .exam-bar { position: sticky; top: 0; z-index: 30; background: rgba(255,255,255,0.96); backdrop-filter: blur(8px); border-bottom: 1px solid #e2e8f0; }
  .exam-bar-inner { max-width: 1080px; margin: 0 auto; padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .prog-track { height: 3px; background: #e2e8f0; width: 100%; }
  .prog-fill { height: 100%; background: linear-gradient(90deg, #2563eb, #0ea5e9); width: 0%; transition: width 0.2s ease; }
  .timer-pill { display: inline-flex; align-items: center; gap: 4px; padding: 5px 11px; border-radius: 999px; background: #eff6ff; color: #1d4ed8; font-weight: 800; font-size: 13.5px; font-variant-numeric: tabular-nums; border: 1px solid #bfdbfe; }
  .timer-pill.warn { background: #fef2f2; color: #dc2626; border-color: #fca5a5; }
  .bar-btn { display: inline-flex; align-items: center; gap: 5px; padding: 6px 11px; border-radius: 9px; border: 1px solid #cbd5e1; background: #fff; color: #0f172a; font-weight: 700; font-size: 13px; cursor: pointer; }
  .bar-btn-submit { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
  .bar-btn-new { background: #15803d; color: #fff; border-color: #15803d; }

  /* Thẻ câu hỏi tối ưu hiển thị từng câu trên điện thoại */
  .q-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; box-shadow: 0 2px 10px rgba(15,23,42,0.06); margin-bottom: 12px; }
  .q-card.is-ok { border-color: #4ade80; box-shadow: 0 2px 10px rgba(22,163,74,0.1); }
  .q-card.is-part { border-color: #fbbf24; box-shadow: 0 2px 10px rgba(217,119,6,0.1); }
  .q-card.is-wrong { border-color: #f87171; box-shadow: 0 2px 10px rgba(220,38,38,0.1); }
  .q-meta { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #f1f5f9; font-size: 12px; color: #475569; }
  .q-part-badge { font-weight: 700; color: #1e40af; background: #eff6ff; padding: 3px 9px; border-radius: 999px; }
  .q-score { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 999px; font-size: 12px; font-weight: 800; }
  .q-score.ok { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
  .q-score.part { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
  .q-score.bad { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }
  .q-score.essay { background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; }
  .q-stem { font-size: 16px; line-height: 1.65; color: #0f172a; margin-bottom: 14px; overflow-x: auto; }
  .q-stem .katex-display { margin: 8px 0; overflow-x: auto; overflow-y: hidden; }
  .visual { text-align: center; margin: 10px 0 14px; }

  /* Phương án A B C D cảm ứng mượt */
  .opts { display: grid; grid-template-columns: 1fr; gap: 10px; }
  @media (min-width: 680px) { .opts { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .opt-lbl { display: flex; align-items: center; gap: 11px; padding: 12px 13px; border: 1.5px solid #cbd5e1; border-radius: 12px; cursor: pointer; background: #f8fafc; transition: all 0.14s ease; min-height: 52px; }
  .opt-lbl:active { transform: scale(0.99); }
  .opt-lbl input { position: absolute; opacity: 0; pointer-events: none; }
  .opt-key { flex: 0 0 30px; width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid #94a3b8; background: #fff; color: #334155; font-weight: 800; font-size: 13.5px; display: inline-flex; align-items: center; justify-content: center; }
  .opt-body { flex: 1; min-width: 0; font-size: 15.5px; line-height: 1.5; overflow-x: auto; }
  .opt-lbl.selected { border-color: #2563eb; background: #eff6ff; }
  .opt-lbl.selected .opt-key { background: #2563eb; border-color: #2563eb; color: #fff; }
  .opt-lbl.correct-ans { border-color: #16a34a !important; background: #dcfce7 !important; }
  .opt-lbl.correct-ans .opt-key { background: #16a34a !important; border-color: #16a34a !important; color: #fff !important; }
  .opt-lbl.wrong-ans { border-color: #dc2626 !important; background: #fef2f2 !important; }
  .opt-lbl.wrong-ans .opt-key { background: #dc2626 !important; border-color: #dc2626 !important; color: #fff !important; }

  /* Đúng - Sai */
  .tf-row { display: flex; flex-direction: column; gap: 8px; padding: 11px 12px; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 9px; background: #f8fafc; }
  @media (min-width: 640px) { .tf-row { flex-direction: row; align-items: center; justify-content: space-between; } }
  .tf-text { flex: 1; font-size: 15px; line-height: 1.55; overflow-x: auto; }
  .tf-btns { display: inline-flex; gap: 8px; flex-shrink: 0; align-items: center; flex-wrap: wrap; }
  .tf-pill { display: inline-flex; align-items: center; justify-content: center; min-width: 72px; padding: 7px 14px; border: 1.5px solid #cbd5e1; border-radius: 9px; background: #fff; font-weight: 700; font-size: 13.5px; cursor: pointer; color: #334155; }
  .tf-pill input { position: absolute; opacity: 0; pointer-events: none; }
  .tf-pill.sel-true { background: #dbeafe; border-color: #2563eb; color: #1d4ed8; }
  .tf-pill.sel-false { background: #fee2e2; border-color: #dc2626; color: #b91c1c; }
  .tf-row.tf-ok { border-color: #86efac; background: #f0fdf4; }
  .tf-row.tf-bad { border-color: #fca5a5; background: #fef2f2; }
  .tf-key-tag { font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: 999px; }
  .tf-key-tag.ok { background: #dcfce7; color: #15803d; }
  .tf-key-tag.bad { background: #fee2e2; color: #b91c1c; }

  /* Trả lời ngắn & Tự luận */
  .sh-inp { width: 100%; max-width: 340px; padding: 12px 14px; border: 1.5px solid #94a3b8; border-radius: 11px; font-size: 16px; font-weight: 700; outline: none; }
  .sh-inp:focus { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,0.14); }
  .essay-ta { width: 100%; min-height: 100px; padding: 11px 12px; border: 1.5px solid #cbd5e1; border-radius: 11px; font-family: inherit; font-size: 15px; line-height: 1.55; outline: none; }
  .essay-ta:focus { border-color: #2563eb; }

  .sol-box { margin-top: 14px; padding: 12px 14px; background: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #16a34a; border-radius: 10px; font-size: 14.5px; line-height: 1.6; overflow-x: auto; }
  .sol-box.is-wrong { background: #fff7ed; border-color: #fed7aa; border-left-color: #ea580c; }
  .sol-cmp { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 13.5px; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px dashed rgba(15,23,42,0.12); }
  .sol-title { font-size: 13px; font-weight: 800; color: #0f294a; margin-bottom: 4px; }
  .part-scores { display: grid; grid-template-columns: repeat(auto-fit, minmax(145px, 1fr)); gap: 8px; margin: 10px 0 12px; }
  .ps-chip { background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.22); border-radius: 10px; padding: 7px 10px; font-size: 12.5px; line-height: 1.4; }
  .ps-chip strong { display: block; font-size: 14px; color: #fef08a; }
  .detail-panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 15px 16px; margin-top: 12px; box-shadow: 0 2px 10px rgba(15,23,42,0.05); }
  .detail-filters { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 12px; }
  .df-btn { padding: 6px 11px; border-radius: 999px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; font-size: 12.5px; font-weight: 700; cursor: pointer; }
  .df-btn.active { background: #1d4ed8; border-color: #1d4ed8; color: #fff; }
  .detail-part-hd { font-size: 12px; font-weight: 800; color: #1e40af; text-transform: uppercase; letter-spacing: 0.02em; margin: 12px 0 6px; padding-bottom: 4px; border-bottom: 1px dashed #cbd5e1; }
  .detail-row { border: 1px solid #e2e8f0; border-radius: 12px; padding: 10px 12px; margin-bottom: 8px; background: #f8fafc; }
  .detail-row.ok { border-left: 4px solid #16a34a; background: #f0fdf4; }
  .detail-row.part { border-left: 4px solid #d97706; background: #fffbeb; }
  .detail-row.bad { border-left: 4px solid #dc2626; background: #fef2f2; }
  .detail-row.essay { border-left: 4px solid #0284c7; background: #f0f9ff; }
  .dr-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .dr-ans { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; color: #1e293b; margin-top: 6px; }
  .dr-det { margin-top: 7px; font-size: 13.5px; }
  .dr-det summary { cursor: pointer; font-weight: 700; color: #1d4ed8; user-select: none; }
  .dr-det-body { margin-top: 8px; padding: 10px 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 9px; line-height: 1.6; overflow-x: auto; }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 16px; border-radius: 11px; border: none; font-weight: 700; font-size: 14px; cursor: pointer; }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-primary { background: #1d4ed8; color: #fff; }
  .btn-success { background: #15803d; color: #fff; }
  .btn-outline { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }
  .inp-field { width: 100%; padding: 11px 13px; border: 1.5px solid #cbd5e1; border-radius: 10px; font-size: 16px; outline: none; }
  .inp-field:focus { border-color: #2563eb; }

  /* Thanh điều hướng cố định dưới đáy cho điện thoại */
  .bottom-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; background: rgba(255,255,255,0.97); backdrop-filter: blur(8px); border-top: 1px solid #e2e8f0; padding: 9px 12px calc(9px + env(safe-area-inset-bottom, 0px)); }
  .bottom-nav-inner { max-width: 1080px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .nav-btn { flex: 1; max-width: 170px; padding: 11px 12px; border-radius: 11px; font-weight: 700; font-size: 14px; cursor: pointer; border: 1px solid #cbd5e1; background: #fff; color: #0f172a; }
  .nav-btn-next { background: #1d4ed8; color: #fff; border-color: #1d4ed8; }
  .nav-btn-done { background: #15803d; color: #fff; border-color: #15803d; }
  .nav-btn:disabled { opacity: 0.4; cursor: not-allowed; }
  .nav-mid { padding: 9px 12px; border-radius: 10px; background: #f1f5f9; border: 1px solid #cbd5e1; font-weight: 800; font-size: 13.5px; color: #0f294a; cursor: pointer; white-space: nowrap; }

  /* Ngăn kéo chọn nhanh câu hỏi trượt từ cạnh phải */
  .modal-bg { position: fixed; inset: 0; z-index: 50; background: rgba(15,23,42,0.52); display: none; align-items: stretch; justify-content: flex-end; }
  .modal-sheet { width: min(320px, 88vw); height: 100%; overflow-y: auto; background: #fff; padding: 16px; box-shadow: -6px 0 24px rgba(0,0,0,0.2); }
  .q-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 7px; margin: 6px 0 12px; }
  .q-dot { height: 38px; border-radius: 9px; border: 1.5px solid #cbd5e1; background: #f8fafc; font-weight: 800; font-size: 13.5px; color: #334155; cursor: pointer; }
  .q-dot.done { background: #dbeafe; border-color: #3b82f6; color: #1d4ed8; }
  .q-dot.cur { box-shadow: 0 0 0 2.5px #1d4ed8; border-color: #1d4ed8; background: #1d4ed8; color: #fff; }
  .q-dot.ok { background: #dcfce7; border-color: #16a34a; color: #15803d; }
  .q-dot.part { background: #fef3c7; border-color: #d97706; color: #b45309; }
  .q-dot.bad { background: #fee2e2; border-color: #dc2626; color: #b91c1c; }

  .result-banner { display: none; padding: 16px; border-radius: 14px; background: linear-gradient(135deg, #0b2239, #15803d); color: #fff; margin-bottom: 12px; }
  table.stat-tbl, table.md-tbl { width: 100%; border-collapse: collapse; font-size: 13px; margin: 8px 0; }
  table.stat-tbl th, table.stat-tbl td, table.md-tbl th, table.md-tbl td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  table.stat-tbl th, table.md-tbl th { background: #f1f5f9; color: #0f294a; }
  .topic-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; }
  .code-blk { background: #0f172a; color: #e2e8f0; padding: 10px 12px; border-radius: 10px; overflow-x: auto; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; line-height: 1.5; margin: 8px 0; white-space: pre; }
  .toast { position: fixed; bottom: 72px; left: 50%; transform: translateX(-50%); background: #0f172a; color: #fff; padding: 9px 16px; border-radius: 999px; font-size: 13px; font-weight: 600; display: none; z-index: 60; box-shadow: 0 4px 14px rgba(0,0,0,0.28); max-width: 92vw; text-align: center; }
</style>
</head>
<body>
  <!-- MÀN HÌNH NHẬP THÔNG TIN HỌC SINH (ẨN TOÀN BỘ CÂU HỎI, KHÔNG TIÊU ĐỀ RƯỜM RÀ) -->
  <div id="startGate" class="gate-wrap">
    <div class="card">
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
        <span class="pill pill-dark">⏱️ ${durationMin} phút</span>
        <span class="pill">📋 ${totalPerAttempt} câu chuẩn Ma trận</span>
        ${examCounts.mcq > 0 ? `<span class="pill">NLC: ${examCounts.mcq}</span>` : ''}
        ${examCounts.tf > 0 ? `<span class="pill">Đ/S: ${examCounts.tf}</span>` : ''}
        ${examCounts.short > 0 ? `<span class="pill">TLN: ${examCounts.short}</span>` : ''}
        ${examCounts.essay > 0 ? `<span class="pill">TL: ${examCounts.essay}</span>` : ''}
      </div>
      <div id="draftResumeBox" style="display:none;"></div>
      <div style="margin-bottom:10px;">
        <label for="stuName" style="display:block;font-size:12.5px;font-weight:700;color:#334155;margin-bottom:4px;">Họ và tên học sinh *</label>
        <input type="text" id="stuName" class="inp-field" placeholder="Ví dụ: Nguyễn Văn An" autocomplete="name">
      </div>
      <div style="margin-bottom:12px;">
        <label for="stuClass" style="display:block;font-size:12.5px;font-weight:700;color:#334155;margin-bottom:4px;">Lớp *</label>
        <input type="text" id="stuClass" class="inp-field" placeholder="Ví dụ: 12A1">
      </div>
      <div id="gateErr" style="color:#dc2626;font-size:13px;font-weight:600;margin-bottom:8px;display:none;"></div>
      <button type="button" class="btn btn-primary" id="btnStartExam" style="width:100%;padding:13px;font-size:15.5px;">🚀 Bắt đầu làm bài</button>
    </div>
    <div id="topicsRoot"></div>
  </div>

  <!-- KHU VỰC LÀM BÀI TỪNG CÂU (KHÔNG TIÊU ĐỀ, KHÔNG NÚT THỐNG KÊ Ở PHÍA HỌC SINH) -->
  <div id="examArea" style="display:none;">
    <div class="exam-bar" id="examBar">
      <div class="exam-bar-inner">
        <button type="button" class="bar-btn" id="btnOpenGrid">☰ <span id="barCounter">1/1</span> <span id="barDoneBadge" style="font-size:11.5px;color:#2563eb;">(0)</span></button>
        <span class="timer-pill" id="timerBox">⏱️ ${durationMin}:00</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <button type="button" class="bar-btn bar-btn-submit" id="btnSubmitTop">Nộp bài</button>
          <button type="button" class="bar-btn bar-btn-new" id="btnNewTop" style="display:none;">🔄 Đề mới</button>
        </div>
      </div>
      <div class="prog-track"><div class="prog-fill" id="progFill"></div></div>
    </div>

    <div class="wrap">
      <div class="exam-layout">
        <div class="exam-main">
          <div class="result-banner" id="resultBanner"></div>
          <div id="examRoot"></div>
          <div id="detailPanel" style="display:none;"></div>
        </div>
        <aside class="side-nav" id="qSideNav" aria-label="Thứ tự câu hỏi theo từng phần"></aside>
      </div>
    </div>

    <div class="bottom-nav" id="bottomNav">
      <div class="bottom-nav-inner">
        <button type="button" class="nav-btn" id="btnPrevQ">◀ Câu trước</button>
        <button type="button" class="nav-mid" id="btnMidGrid">Câu 1 / 1</button>
        <button type="button" class="nav-btn nav-btn-next" id="btnNextQ">Câu tiếp ▶</button>
      </div>
    </div>
  </div>

  <!-- BẢNG CHỌN NHANH CÂU HỎI -->
  <div class="modal-bg" id="qGridModal">
    <div class="modal-sheet">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="font-size:15px;color:#0f294a;">📋 Danh sách câu hỏi</strong>
        <button type="button" class="bar-btn" id="btnCloseGrid">✕ Đóng</button>
      </div>
      <div id="gridStudentMeta" style="font-size:12.5px;color:#475569;margin-bottom:8px;"></div>
      <div id="qGridBody"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
        <button type="button" class="btn btn-primary" id="btnSubmitFromGrid" style="flex:1;font-size:13px;">✅ Nộp bài ngay</button>
      </div>
    </div>
  </div>

  <div class="modal-bg" id="confirmSubmitModal" style="align-items:center;justify-content:center;padding:16px;">
    <div style="background:#fff;border-radius:16px;padding:18px;max-width:380px;width:100%;box-shadow:0 16px 40px rgba(0,0,0,0.24);">
      <strong style="display:block;font-size:16px;color:#0f294a;margin-bottom:8px;">⚠️ Xác nhận nộp bài</strong>
      <div id="confirmSubmitMsg" style="font-size:14px;color:#334155;line-height:1.55;margin-bottom:14px;"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-outline" id="btnCancelSubmit" style="padding:9px 14px;font-size:13.5px;">◀ Làm tiếp</button>
        <button type="button" class="btn btn-primary" id="btnConfirmSubmit" style="padding:9px 14px;font-size:13.5px;">✅ Vẫn nộp bài</button>
      </div>
    </div>
  </div>

  <div class="toast" id="toastBox"></div>

  <script>
  const DATA = ${jsonSafe};
  const STORAGE_KEY = 'examapp_practice_stats_' + DATA.examKey;
  let currentAttempt = null;
  let flatList = [];
  let currentIdx = 0;
  let viewAllMode = false;
  let userAnswers = { mcq: {}, tf: {}, short: {}, essay: {} };
  let currentStudent = { name: '', className: '' };
  let currentExamCode = '1001';
  let submitted = false;
  let lastSubmitRec = null;
  let detailFilter = 'all';
  let detailExpanded = true;
  let secLeft = DATA.durationMin * 60;
  let timerId = null;
  let statsFilterClass = 'all';

  function fmtPt(v) {
    const n = Math.round((Number(v) || 0) * 100) / 100;
    return String(n).replace('.', ',');
  }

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
  function syncSolLetter(solution, oldL, newL) {
    const s = String(solution || '');
    if (!s || !oldL || !newL || oldL === newL) return s;
    return s.replace(
      /(^|[\\s.,;:(\\-–—→⇒])((?:chọn|đáp\\s*án(?:\\s*đúng)?(?:\\s*là)?|phương\\s*án(?:\\s*đúng)?(?:\\s*là)?|choose|correct\\s+answer(?:\\s+is)?|answer(?:\\s+is)?|key)\\s*(?:đáp\\s*án\\s*|phương\\s*án\\s*)?:?\\s*)([A-D])(?=$|[\\s.,;:)!?])/gi,
      (full, pfx, label, ltr) => (ltr.toUpperCase() === oldL ? pfx + label + newL : full)
    );
  }
  function shuffleMcqOptions(q) {
    const optsArr = q.options || [];
    const hasPos = optsArr.some(txt => /\\b(?:cả\\s+[A-D]\\s*(?:,|và|với)\\s*[A-D]|tất cả\\s+(?:các|những)?\\s*(?:phương án|đáp án|ý)\\s*trên|câu\\s+[A-D]\\s*(?:và|&)\\s*[A-D]|both\\s+\\(?[A-D]\\)?\\s*(?:and|&)\\s*\\(?[A-D]\\)?|all\\s+of\\s+the\\s+above|none\\s+of\\s+the\\s+above|\\(?[A-D]\\)?\\s+and\\s+\\(?[A-D]\\)?\\s+are\\s+correct)\\b/i.test(String(txt || '')));
    if (hasPos) return Object.assign({}, q);
    const letters = ['A', 'B', 'C', 'D'];
    const oldAns = String(q.answer || 'A').trim().toUpperCase();
    const ansIdx = Math.max(0, letters.indexOf(oldAns));
    const pairs = letters.map((L, i) => ({ text: optsArr[i] || '', isCorrect: i === ansIdx }));
    const mixed = shuffleArr(pairs);
    const newAns = letters[mixed.findIndex(p => p.isCorrect)] || 'A';
    const nextSol = q.solution ? syncSolLetter(q.solution, oldAns, newAns) : q.solution;
    return Object.assign({}, q, { options: mixed.map(p => p.text), answer: newAns, solution: nextSol });
  }
  function getPartRomans(att) {
    const a = att || currentAttempt || { mcq: [], tf: [], short: [], essay: [] };
    const romans = ['I', 'II', 'III', 'IV'];
    const map = {};
    let idx = 0;
    ['mcq', 'tf', 'short', 'essay'].forEach(k => {
      if (Array.isArray(a[k]) && a[k].length > 0) map[k] = romans[idx++] || 'IV';
    });
    return map;
  }
  function saveDraft() {
    if (submitted || !currentAttempt) return;
    try {
      localStorage.setItem(STORAGE_KEY + '_draft', JSON.stringify({
        savedAt: Date.now(), student: currentStudent, examCode: currentExamCode,
        currentIdx, secLeft, attempt: currentAttempt, userAnswers
      }));
    } catch (e) {}
  }
  function loadDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(STORAGE_KEY + '_draft') || 'null');
      if (!d || !d.attempt || !d.savedAt || (Date.now() - d.savedAt) > 6 * 3600 * 1000) return null;
      const tot = (d.attempt.mcq || []).length + (d.attempt.tf || []).length + (d.attempt.short || []).length + (d.attempt.essay || []).length;
      return tot > 0 ? d : null;
    } catch (e) { return null; }
  }
  function clearDraft() {
    try { localStorage.removeItem(STORAGE_KEY + '_draft'); } catch (e) {}
  }
  function drawMatrixAttempt() {
    const groupPassageBlocks = (arr) => {
      const blocks = [];
      const map = new Map();
      (arr || []).forEach(q => {
        const pg = q && String(q.passageGroup || '').trim();
        if (pg) {
          if (!map.has(pg)) {
            const b = [];
            map.set(pg, b);
            blocks.push(b);
          }
          map.get(pg).push(q);
        } else {
          blocks.push([q]);
        }
      });
      return shuffleArr(blocks).reduce((acc, b) => acc.concat(b), []);
    };
    const pickByMatrix = (typeKey, poolArr, targetN) => {
      const pool = groupPassageBlocks(poolArr || []);
      const n = Math.min(Number(targetN) || 0, pool.length);
      if (n <= 0) return [];
      const slots = (DATA.matrixSlots && Array.isArray(DATA.matrixSlots[typeKey])) ? DATA.matrixSlots[typeKey] : [];
      if (slots.length === 0 || pool.length <= n) {
        return groupPassageBlocks(pool.slice(0, n));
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
      return groupPassageBlocks(picked);
    };
    return {
      mcq: pickByMatrix('mcq', DATA.pool.mcq, DATA.examCounts.mcq).map(shuffleMcqOptions),
      tf: pickByMatrix('tf', DATA.pool.tf, DATA.examCounts.tf),
      short: pickByMatrix('short', DATA.pool.short, DATA.examCounts.short),
      essay: pickByMatrix('essay', DATA.pool.essay, DATA.examCounts.essay)
    };
  }

  /* ===== BỘ RENDER CÔNG THỨC TOÁN CHUẨN SGK (KaTeX + Auto-wrap LaTeX trần + Code Block + Fallback offline) ===== */
  function formatSgkTex(tex) {
    let s = String(tex || '').trim();
    if (!s) return s;
    s = s
      .replace(/\\\\bvec\\s*\\{([^{}]+)\\}/g, (_, inner) => (/^[A-Z]/.test(inner.trim()) || inner.replace(/[^A-Za-z]/g, '').length >= 2) ? '\\\\overrightarrow{' + inner + '}' : '\\\\vec{' + inner + '}')
      .replace(/\\\\bvec([a-z])(?![a-zA-Z])/g, '\\\\vec{$1}')
      .replace(/\\\\tg(?![a-zA-Z])/g, '\\\\tan')
      .replace(/\\\\cotg(?![a-zA-Z])/g, '\\\\cot')
      .replace(/\\\\dint(?![a-zA-Z])/g, '\\\\displaystyle\\\\int')
      .replace(/\\\\heva\\s*\\{([\\s\\S]*?)\\}/g, '\\\\begin{cases}$1\\\\end{cases}')
      .replace(/\\\\hoac\\s*\\{([\\s\\S]*?)\\}/g, '\\\\left[\\\\begin{aligned}$1\\\\end{aligned}\\\\right.');
    s = s.replace(/\\\\(lim|max|min)(?!\\s*\\\\(?:no)?limits)\\s*_/g, '\\\\$1\\\\limits_');
    if (/\\\\(?:frac|dfrac|lim|sum|int|begin\\s*\\{cases\\})/.test(s) && !/\\\\(?:displaystyle|textstyle)\\b/.test(s)) {
      s = '\\\\displaystyle ' + s;
    }
    return s;
  }
  function fallbackTexHtml(tex) {
    let s = esc(String(tex || '').replace(/\\\\(?:displaystyle|textstyle|limits|nolimits)\\b/g, '').replace(/\\\\dfrac\\b/g, '\\\\frac').trim());
    const pairs = [
      [/\\\\le\\b|\\\\leq\\b/g, '≤'], [/\\\\ge\\b|\\\\geq\\b/g, '≥'], [/\\\\ne\\b|\\\\neq\\b/g, '≠'],
      [/\\\\pm\\b/g, '±'], [/\\\\times\\b/g, '×'], [/\\\\cdot\\b/g, '·'], [/\\\\infty\\b/g, '∞'],
      [/\\\\pi\\b/g, 'π'], [/\\\\alpha\\b/g, 'α'], [/\\\\beta\\b/g, 'β'], [/\\\\Delta\\b/g, 'Δ'],
      [/\\\\Rightarrow\\b/g, '⇒'], [/\\\\Leftrightarrow\\b/g, '⇔'], [/\\\\to\\b|\\\\rightarrow\\b/g, '→'],
      [/\\\\in\\b/g, '∈'], [/\\\\mathbb\\{R\\}/g, 'ℝ'], [/\\\\sqrt\\{([^{}]+)\\}/g, '√($1)'],
      [/\\\\vec\\{([^{}]+)\\}/g, '$1⃗'], [/\\\\overrightarrow\\{([^{}]+)\\}/g, '$1⃗']
    ];
    pairs.forEach(([re, v]) => { s = s.replace(re, v); });
    for (let k = 0; k < 3; k++) {
      s = s.replace(/\\\\frac\\{([^{}]+)\\}\\{([^{}]+)\\}/g, '<span style="display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:0.88em;line-height:1.1;margin:0 2px;"><span style="border-bottom:1px solid currentColor;padding:0 2px;">$1</span><span style="padding:0 2px;">$2</span></span>');
    }
    s = s.replace(/\\^\\{([^{}]+)\\}/g, '<sup>$1</sup>').replace(/\\^([a-zA-Z0-9])/g, '<sup>$1</sup>');
    s = s.replace(/_\\{([^{}]+)\\}/g, '<sub>$1</sub>').replace(/_([a-zA-Z0-9])/g, '<sub>$1</sub>');
    return '<span style="font-family:Times New Roman,serif;font-style:italic;">' + s + '</span>';
  }
  function normalizeRawMathInput(raw) {
    let s = String(raw === null || raw === undefined ? '' : raw)
      .replace(/\\\\\\(\\s*([\\s\\S]*?)\\s*\\\\\\)/g, '$$$1$$')
      .replace(/\\\\\\[\\s*([\\s\\S]*?)\\s*\\\\\\]/g, '$$$$$1$$$$');
    const bareRe = /\\\\(?:frac|dfrac|tfrac|sqrt|vec|overrightarrow|widehat|sin|cos|tan|cot|log|ln|lim|int|sum|mathbb|le|leq|ge|geq|ne|neq|pm|infty|pi|alpha|beta|Delta|cdot|times|left|right)\\b/;
    const hasVn = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀ-Ỹ]/.test(s);
    if (!s.includes('$') && !s.includes('\\n') && !hasVn && bareRe.test(s)) {
      return '$' + s.trim() + '$';
    }
    return s;
  }
  function renderInlineMath(str) {
    const s = normalizeRawMathInput(str);
    const parts = s.split(/(\\$\\$[\\s\\S]+?\\$\\$|\\$[^$\\n]+?\\$)/g);
    const bt = String.fromCharCode(96);
    const inlineCodeRe = new RegExp(bt + '([^' + bt + '\\n]+)' + bt, 'g');
    return parts.map(p => {
      if (p.startsWith('$$') && p.endsWith('$$')) {
        const tex = formatSgkTex(p.slice(2, -2));
        if (window.katex && typeof window.katex.renderToString === 'function') {
          try { return '<div style="text-align:center;margin:8px 0;overflow-x:auto;">' + window.katex.renderToString(tex, { displayMode: true, throwOnError: false, strict: 'ignore' }) + '</div>'; } catch(e){}
        }
        return '<div style="text-align:center;margin:8px 0;">' + fallbackTexHtml(tex) + '</div>';
      }
      if (p.startsWith('$') && p.endsWith('$') && p.length >= 2) {
        const tex = formatSgkTex(p.slice(1, -1));
        if (window.katex && typeof window.katex.renderToString === 'function') {
          try { return window.katex.renderToString(tex, { displayMode: false, throwOnError: false, strict: 'ignore' }); } catch(e){}
        }
        return fallbackTexHtml(tex);
      }
      return esc(p)
        .replace(inlineCodeRe, '<code style="background:#f1f5f9;padding:1px 5px;border-radius:4px;font-family:monospace;font-size:0.92em;">$1</code>')
        .replace(/\\*\\*([^\\n*]+?)\\*\\*/g, '<strong>$1</strong>')
        .replace(/\\n/g, '<br>');
    }).join('');
  }
  function hasPipeOutsideMath(line) {
    const stripped = String(line || '').replace(/\\$\\$[\\s\\S]+?\\$\\$/g, '').replace(/\\$[^$\\n]+?\\$/g, '');
    return stripped.includes('|');
  }
  function renderMathBlock(s) {
    if (!s.includes('|') || !s.includes('\\n')) return renderInlineMath(s);
    const lines = s.split(/\\r?\\n/);
    let out = [];
    let i = 0;
    while (i < lines.length) {
      if (hasPipeOutsideMath(lines[i]) && i + 1 < lines.length && /^\\s*\\|?[\\s:\\-|]+\\|?\\s*$/.test(lines[i + 1]) && lines[i + 1].includes('-')) {
        const parseRow = (ln) => ln.trim().replace(/^\\|/, '').replace(/\\|$/, '').split('|').map(c => c.trim());
        const hdr = parseRow(lines[i]);
        i += 2;
        const body = [];
        while (i < lines.length && hasPipeOutsideMath(lines[i])) {
          body.push(parseRow(lines[i]));
          i++;
        }
        out.push('<div style="overflow-x:auto;"><table class="md-tbl"><thead><tr>' + hdr.map(c => '<th>' + renderInlineMath(c) + '</th>').join('') + '</tr></thead><tbody>'
          + body.map(r => '<tr>' + r.map(c => '<td>' + renderInlineMath(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
      } else {
        out.push(renderInlineMath(lines[i]));
        i++;
      }
    }
    return out.join('<br>');
  }
  function renderMath(str) {
    const s = String(str === null || str === undefined ? '' : str);
    const fence = String.fromCharCode(96).repeat(3);
    if (!s.includes(fence)) return renderMathBlock(s);
    const segs = s.split(fence);
    return segs.map((seg, idx) => {
      if (idx % 2 === 1) {
        const cleaned = seg.replace(/^[a-zA-Z0-9_-]*\\r?\\n/, '').replace(/\\r?\\n$/, '');
        return '<pre class="code-blk"><code>' + esc(cleaned) + '</code></pre>';
      }
      return seg.trim() ? renderMathBlock(seg.replace(/^\\r?\\n|\\r?\\n$/g, '')) : '';
    }).join('');
  }
  function stripLatexMathAnswer(s) {
    let t = String(s || '').trim();
    t = t.replace(/^\\$\\$|\\$\\$$/g, '').replace(/^\\$|\\$$/g, '')
      .replace(/^\\\\\\(|\\\\\\)$/g, '').replace(/^\\\\\\[|\\\\\\]$/g, '')
      .replace(/\\\\left|\\\\right/g, '')
      .replace(/\\\\text\\{([^}]*)\\}/g, '$1')
      .replace(/\\\\mathrm\\{([^}]*)\\}/g, '$1')
      .replace(/\\\\pu\\{([^}]*)\\}/g, '$1')
      .replace(/\\\\,/g, ' ')
      .replace(/\\{\\s*,\\s*\\}/g, '.')
      .replace(/[−–—]/g, '-')
      .replace(/[×·]/g, '*')
      .replace(/\\\\cdot|\\\\times/g, '*')
      .replace(/\\\\pi\\b|π/gi, 'π')
      .replace(/\\bpi\\b|(?<=\\d)pi\\b/gi, 'π');
    t = t.replace(/sqrt\\s*\\(([^()]+)\\)/gi, '\\\\sqrt{$1}')
      .replace(/√\\s*\\(([^()]+)\\)/g, '\\\\sqrt{$1}')
      .replace(/√\\s*(\\d+(?:[.,]\\d+)?)/g, '\\\\sqrt{$1}');
    for (let i = 0; i < 4; i++) {
      const next = t.replace(/\\\\[dt]?frac\\s*\\{((?:[^{}]|\\{[^{}]*\\})+)\\}\\s*\\{((?:[^{}]|\\{[^{}]*\\})+)\\}/g, '($1)/($2)');
      if (next === t) break;
      t = next;
    }
    return t.trim();
  }
  function splitAnswerKeys(raw) {
    const s = String(raw || '');
    const out = [];
    let buf = '';
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
      if ((ch === ';' || ch === '|') && depth === 0) {
        if (buf.trim()) out.push(buf.trim());
        buf = '';
      } else {
        buf += ch;
      }
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }
  function stripTrailingUnit(s) {
    const t = String(s || '').trim();
    if (!t) return '';
    const m = t.match(/^([+-]?(?:\\d+(?:[.,]\\d+)?|\\.\\d+|\\\\sqrt\\{[0-9.,]+\\}|[()/*^eE0-9.,+\\-\\\\sqrt{}π]+))\\s*(%|°|độ|rad|cm\\^?[23]|m\\^?[23]|mm\\^?[23]|dm\\^?[23]|km\\^?[23]|m\\/s\\^?2|m\\/s|km\\/h|cm\\/s|mm|cm|dm|km|m|kg|mg|g|tấn|tạ|yến|ml|lít|l|mol\\/l|mol|M|giây|phút|giờ|s|p|h|Hz|kHz|MHz|V|mV|kV|A|mA|W|kW|J|kJ|N|Pa|kPa|Ω|ohm|triệu\\s*đồng|nghìn\\s*đồng|tỉ\\s*đồng|tỷ\\s*đồng|đồng|đvdt|đvtt|người|học\\s*sinh|xe|chiếc|cây)\\s*\\.?$/i);
    return m ? m[1].trim() : t;
  }
  function normNum(s) {
    return stripLatexMathAnswer(s).replace(/,/g, '.').replace(/\\s+/g, '').replace(/[()]/g, '').toLowerCase();
  }
  function parseMathNum(s) {
    let clean = stripLatexMathAnswer(s).replace(/,/g, '.').replace(/\\s+/g, '');
    if (!clean) return null;
    clean = clean.replace(/^\\(([^()]+)\\)$/, '$1');
    const evalSimpleAtom = (expr) => {
      let e = String(expr || '').trim();
      let sign = 1;
      for (let k = 0; k < 4; k++) {
        if (e.startsWith('+')) { e = e.slice(1); continue; }
        if (e.startsWith('-')) { sign = -sign; e = e.slice(1); continue; }
        const mp = e.match(/^\\(([^()]+)\\)$/);
        if (mp) { e = mp[1]; continue; }
        break;
      }
      if (/^(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][+-]?\\d+)?$/.test(e)) {
        const v = Number(e);
        return Number.isFinite(v) ? sign * v : null;
      }
      const sci = e.match(/^(?:(\\d+(?:\\.\\d+)?|\\.\\d+)\\*)?10\\^\\{?([+-]?\\d+)\\}?$/);
      if (sci) {
        const mant = sci[1] ? Number(sci[1]) : 1;
        const exp = parseInt(sci[2], 10);
        if (Number.isFinite(mant) && Number.isFinite(exp) && Math.abs(exp) <= 30) return sign * mant * Math.pow(10, exp);
      }
      const sq = e.match(/^((?:\\d+(?:\\.\\d+)?)?)\\*?\\\\sqrt\\{(\\d+(?:\\.\\d+)?)\\}$/);
      if (sq) {
        const coef = sq[1] ? Number(sq[1]) : 1;
        const rad = Number(sq[2]);
        if (Number.isFinite(coef) && Number.isFinite(rad) && rad >= 0) return sign * coef * Math.sqrt(rad);
      }
      return null;
    };
    const direct = evalSimpleAtom(clean);
    if (direct !== null) return direct;
    const fm = clean.match(/^([^/]+)\\/([^/]+)$/);
    if (fm) {
      const num = evalSimpleAtom(fm[1]), den = evalSimpleAtom(fm[2]);
      if (num !== null && den !== null && den !== 0) return num / den;
    }
    return null;
  }
  function normTextAns(s) {
    return stripLatexMathAnswer(s).replace(/\\s+/g, ' ').replace(/[.!?]+$/g, '').trim().toLowerCase();
  }
  function isShortAnswerMatch(userRaw, keyRaw) {
    const uNorm = normNum(userRaw);
    const uTxt = normTextAns(userRaw);
    if (!uNorm && !uTxt) return false;
    const keys = splitAnswerKeys(keyRaw);
    if (keys.length === 0) return false;
    const uNumDirect = parseMathNum(userRaw);
    const uNoUnit = stripTrailingUnit(stripLatexMathAnswer(userRaw));
    const uNumNoUnit = uNumDirect !== null ? uNumDirect : parseMathNum(uNoUnit);
    const uNormNoUnit = normNum(uNoUnit);
    return keys.some(k => {
      if (uNorm && uNorm === normNum(k)) return true;
      if (uTxt && uTxt === normTextAns(k)) return true;
      const kNum = parseMathNum(k);
      if (kNum !== null) {
        const uNum = uNumNoUnit;
        if (uNum !== null) {
          const tol = Math.max(1e-4, Math.abs(kNum) * 1e-6);
          if (Math.abs(uNum - kNum) <= tol) return true;
        }
        if (uNormNoUnit && uNormNoUnit === normNum(k)) return true;
      }
      return false;
    });
  }

  function buildFlatQuestions(attempt) {
    const rom = getPartRomans(attempt);
    const list = [];
    (attempt.mcq || []).forEach((q, i) => list.push({ idx: list.length, type: 'mcq', subIdx: i, partLabel: 'PHẦN ' + (rom.mcq || 'I') + ' · Trắc nghiệm 4 chọn 1', qNumLabel: 'Câu ' + (i + 1), pts: DATA.pointsPerQ.mcq, q }));
    (attempt.tf || []).forEach((q, i) => list.push({ idx: list.length, type: 'tf', subIdx: i, partLabel: 'PHẦN ' + (rom.tf || 'II') + ' · Trắc nghiệm Đúng – Sai', qNumLabel: 'Câu ' + (i + 1), pts: DATA.pointsPerQ.tf, q }));
    (attempt.short || []).forEach((q, i) => list.push({ idx: list.length, type: 'short', subIdx: i, partLabel: 'PHẦN ' + (rom.short || 'III') + ' · Trả lời ngắn', qNumLabel: 'Câu ' + (i + 1), pts: DATA.pointsPerQ.short, q }));
    (attempt.essay || []).forEach((q, i) => list.push({ idx: list.length, type: 'essay', subIdx: i, partLabel: 'PHẦN ' + (rom.essay || 'IV') + ' · Tự luận', qNumLabel: 'Câu ' + (i + 1), pts: DATA.pointsPerQ.essay, q }));
    return list;
  }

  function isItemAnswered(item) {
    if (item.type === 'mcq') return Boolean(userAnswers.mcq[item.subIdx]);
    if (item.type === 'tf') {
      const a = userAnswers.tf[item.subIdx] || {};
      return (item.q.tfItems || []).some((_, si) => a[si] === 'true' || a[si] === 'false');
    }
    if (item.type === 'short') return String(userAnswers.short[item.subIdx] || '').trim() !== '';
    if (item.type === 'essay') return String(userAnswers.essay[item.subIdx] || '').trim() !== '';
    return false;
  }

  function isItemCorrect(item) {
    if (!submitted) return null;
    if (item.type === 'mcq') {
      return String(userAnswers.mcq[item.subIdx] || '').toUpperCase() === String(item.q.answer || '').trim().toUpperCase();
    }
    if (item.type === 'tf') {
      const a = userAnswers.tf[item.subIdx] || {};
      const items = item.q.tfItems || [];
      return items.length > 0 && items.every((it, si) => a[si] === String(Boolean(it.correct)));
    }
    if (item.type === 'short') {
      return isShortAnswerMatch(userAnswers.short[item.subIdx] || '', item.q.answer);
    }
    return null;
  }

  function evaluateItem(item) {
    const q = item.q;
    const max = Number(item.pts) || 0;
    if (item.type === 'mcq') {
      const chosen = String(userAnswers.mcq[item.subIdx] || '').trim().toUpperCase();
      const ans = String(q.answer || '').trim().toUpperCase();
      const ok = Boolean(chosen) && chosen === ans;
      return {
        earned: ok ? max : 0,
        max,
        status: ok ? 'ok' : 'bad',
        skipped: !chosen,
        userText: chosen ? 'Chọn ' + chosen : 'Chưa chọn',
        ansText: ans,
        badgeText: ok ? '✅ +' + fmtPt(max) + ' / ' + fmtPt(max) + 'đ' : '❌ 0 / ' + fmtPt(max) + 'đ'
      };
    }
    if (item.type === 'tf') {
      const subLetters = ['a', 'b', 'c', 'd'];
      const cur = userAnswers.tf[item.subIdx] || {};
      const items = q.tfItems || [];
      const tfScale = DATA.tfScoringMode === 'per_item' ? [0, 0.25, 0.5, 0.75, 1.0] : [0, 0.1, 0.25, 0.5, 1.0];
      let rightSub = 0;
      let answeredAny = false;
      items.forEach((it, si) => {
        if (cur[si] === 'true' || cur[si] === 'false') answeredAny = true;
        if (cur[si] === String(Boolean(it.correct))) rightSub++;
      });
      const earned = Math.round(max * (tfScale[rightSub] || 0) * 1000) / 1000;
      const status = rightSub === items.length && items.length > 0 ? 'ok' : (rightSub > 0 ? 'part' : 'bad');
      const userText = items.map((_, si) => subLetters[si] + ') ' + (cur[si] === 'true' ? 'Đ' : (cur[si] === 'false' ? 'S' : '—'))).join(' · ');
      const ansText = items.map((it, si) => subLetters[si] + ') ' + (it.correct ? 'Đúng' : 'Sai')).join(' · ');
      const icon = status === 'ok' ? '✅' : (status === 'part' ? '🟡' : '❌');
      return {
        earned,
        max,
        status,
        skipped: !answeredAny,
        rightSub,
        totalSub: items.length,
        userText: answeredAny ? userText : 'Chưa chọn',
        ansText,
        badgeText: icon + ' +' + fmtPt(earned) + ' / ' + fmtPt(max) + 'đ (' + rightSub + '/' + items.length + ' ý)'
      };
    }
    if (item.type === 'short') {
      const raw = String(userAnswers.short[item.subIdx] || '').trim();
      const ok = isShortAnswerMatch(raw, q.answer);
      return {
        earned: ok ? max : 0,
        max,
        status: ok ? 'ok' : 'bad',
        skipped: !raw,
        userText: raw || 'Chưa nhập',
        ansText: String(q.answerDisplay || q.answer || ''),
        badgeText: ok ? '✅ +' + fmtPt(max) + ' / ' + fmtPt(max) + 'đ' : '❌ 0 / ' + fmtPt(max) + 'đ'
      };
    }
    return {
      earned: null,
      max,
      status: 'essay',
      skipped: !String(userAnswers.essay[item.subIdx] || '').trim(),
      userText: String(userAnswers.essay[item.subIdx] || '').trim() ? 'Đã ghi nháp' : 'Chưa ghi',
      ansText: 'Xem hướng dẫn chấm',
      badgeText: '📝 Tự luận (' + fmtPt(max) + 'đ)'
    };
  }

  function countAnswered() {
    return flatList.filter(isItemAnswered).length;
  }

  function updateChrome() {
    const total = flatList.length;
    const done = countAnswered();
    const curNum = total > 0 ? (currentIdx + 1) : 0;
    const barCounter = document.getElementById('barCounter');
    const barDone = document.getElementById('barDoneBadge');
    const progFill = document.getElementById('progFill');
    const btnMid = document.getElementById('btnMidGrid');
    const btnPrev = document.getElementById('btnPrevQ');
    const btnNext = document.getElementById('btnNextQ');
    const bottomNav = document.getElementById('bottomNav');

    if (barCounter) barCounter.textContent = curNum + '/' + total;
    if (barDone) barDone.textContent = '(Đã làm ' + done + ')';
    if (progFill) progFill.style.width = (total > 0 ? Math.round((done / total) * 100) : 0) + '%';
    if (btnMid) btnMid.textContent = '☰ Câu ' + curNum + ' / ' + total;

    if (bottomNav) bottomNav.style.display = 'block';
    if (btnPrev) btnPrev.disabled = currentIdx <= 0;
    if (btnNext) {
      if (!submitted && currentIdx >= total - 1) {
        btnNext.textContent = '✅ Nộp bài';
        btnNext.className = 'nav-btn nav-btn-done';
        btnNext.disabled = false;
      } else {
        btnNext.textContent = 'Câu tiếp ▶';
        btnNext.className = 'nav-btn nav-btn-next';
        btnNext.disabled = currentIdx >= total - 1;
      }
    }
    renderSideNav();
    saveDraft();
  }

  function renderSideNav() {
    const side = document.getElementById('qSideNav');
    if (!side) return;
    const done = countAnswered();
    const rom = getPartRomans();
    const groups = [
      { key: 'mcq', title: 'Phần ' + (rom.mcq || 'I') + ' – Trắc nghiệm NLC' },
      { key: 'tf', title: 'Phần ' + (rom.tf || 'II') + ' – Đúng / Sai' },
      { key: 'short', title: 'Phần ' + (rom.short || 'III') + ' – Trả lời ngắn' },
      { key: 'essay', title: 'Phần ' + (rom.essay || 'IV') + ' – Tự luận' }
    ];
    let hasPart = false;
    let partsHtml = '';
    groups.forEach(g => {
      const items = flatList.filter(it => it.type === g.key);
      if (items.length === 0) return;
      partsHtml += '<div class="side-part">' + g.title + ' (' + items.length + ')</div><div class="side-grid">'
        + items.map(it => {
          let cls = 'side-dot';
          if (submitted) {
            const ev = evaluateItem(it);
            if (ev.status === 'ok') cls += ' ok';
            else if (ev.status === 'part') { cls += ' part'; hasPart = true; }
            else if (ev.status === 'bad') cls += ' bad';
            else if (isItemAnswered(it)) cls += ' done';
          } else if (isItemAnswered(it)) {
            cls += ' done';
          }
          if (it.idx === currentIdx) cls += ' cur';
          return '<button type="button" class="' + cls + '" data-side-jump="' + it.idx + '">' + (it.subIdx + 1) + '</button>';
        }).join('') + '</div>';
    });
    const legHtml = submitted
      ? '<div class="side-legend"><span class="leg-i"><span class="leg-sw" style="background:#dcfce7;border-color:#16a34a;"></span>Đúng</span>'
        + (hasPart ? '<span class="leg-i"><span class="leg-sw" style="background:#fef3c7;border-color:#d97706;"></span>1 phần</span>' : '')
        + '<span class="leg-i"><span class="leg-sw" style="background:#fee2e2;border-color:#dc2626;"></span>Sai</span><span class="leg-i"><span class="leg-sw" style="background:#1d4ed8;border-color:#1d4ed8;"></span>Đang xem</span></div>'
      : '<div class="side-legend"><span class="leg-i"><span class="leg-sw" style="background:#1d4ed8;border-color:#1d4ed8;"></span>Đang xem</span><span class="leg-i"><span class="leg-sw" style="background:#dbeafe;border-color:#3b82f6;"></span>Đã làm</span><span class="leg-i"><span class="leg-sw" style="background:#f8fafc;"></span>Chưa làm</span></div>';

    const sideScoreHtml = submitted && lastSubmitRec
      ? '<div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:7px 10px;margin-bottom:9px;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;"><span style="font-weight:700;color:#166534;">🎯 Điểm đạt được</span><strong style="font-size:14.5px;color:#15803d;">' + lastSubmitRec.score.toFixed(2).replace('.', ',') + ' / ' + lastSubmitRec.maxScore.toFixed(2).replace('.', ',') + '</strong></div>'
      : '';

    side.innerHTML = sideScoreHtml
      + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><strong style="font-size:13.5px;color:#0f294a;">📋 Thứ tự câu hỏi</strong><span style="font-size:12px;font-weight:700;color:#1d4ed8;">' + done + '/' + flatList.length + '</span></div>'
      + partsHtml + legHtml
      + '<div style="margin-top:10px;">'
      + (submitted
        ? '<button type="button" class="btn btn-success" id="sideBtnNew" style="width:100%;padding:9px;font-size:13.5px;">🔄 Làm đề mới</button>'
        : '<button type="button" class="btn btn-primary" id="sideBtnSub" style="width:100%;padding:9px;font-size:13.5px;">✅ Nộp bài</button>')
      + '</div>';
    side.querySelectorAll('[data-side-jump]').forEach(btn => {
      btn.addEventListener('click', () => goToQuestion(Number(btn.getAttribute('data-side-jump'))));
    });
    const bSub = document.getElementById('sideBtnSub');
    if (bSub) bSub.addEventListener('click', () => requestGradeExam());
    const bNew = document.getElementById('sideBtnNew');
    if (bNew) bNew.addEventListener('click', () => startNewAttempt());
  }

  function buildQuestionCardHtml(item) {
    const q = item.q;
    const ev = submitted ? evaluateItem(item) : null;
    const statusCls = ev ? (ev.status === 'ok' ? ' is-ok' : (ev.status === 'part' ? ' is-part' : (ev.status === 'bad' ? ' is-wrong' : ''))) : '';
    const ptsText = fmtPt(item.pts) + 'đ';
    let bodyHtml = '';

    if (item.type === 'mcq') {
      const letters = ['A', 'B', 'C', 'D'];
      const chosen = userAnswers.mcq[item.subIdx] || '';
      const ans = String(q.answer || '').trim().toUpperCase();
      bodyHtml = '<div class="opts">' + letters.map((L, oi) => {
        let cls = 'opt-lbl';
        if (submitted) {
          if (L === ans) cls += ' correct-ans';
          else if (L === chosen && chosen !== ans) cls += ' wrong-ans';
        } else if (L === chosen) {
          cls += ' selected';
        }
        return '<label class="' + cls + '" data-mcq-idx="' + item.subIdx + '" data-opt="' + L + '">'
          + '<input type="radio" name="mcq_' + item.subIdx + '" value="' + L + '"' + (chosen === L ? ' checked' : '') + (submitted ? ' disabled' : '') + '>'
          + '<span class="opt-key">' + L + '</span>'
          + '<span class="opt-body">' + renderMath((q.options || [])[oi] || '') + '</span>'
          + '</label>';
      }).join('') + '</div>';
      if (submitted && ev) {
        const ai = letters.indexOf(ans);
        const ansBody = ai >= 0 && q.options && q.options[ai] ? ' — ' + renderMath(q.options[ai]) : '';
        bodyHtml += '<div class="sol-box' + (ev.status === 'bad' ? ' is-wrong' : '') + '">'
          + '<div class="sol-cmp"><span><strong>Bài làm của em:</strong> ' + esc(ev.userText) + '</span><span><strong>Đáp án đúng:</strong> <strong style="color:#15803d;">' + esc(ans) + '</strong>' + ansBody + '</span><span><strong>Điểm câu:</strong> ' + esc(ev.badgeText) + '</span></div>'
          + '<div class="sol-title">💡 Lời giải chi tiết:</div><div>' + (q.solution ? renderMath(q.solution) : '<em style="color:#64748b;">Câu hỏi này chưa nhập lời giải chi tiết — học sinh đối chiếu phương án đúng ở trên.</em>') + '</div></div>';
      }
    } else if (item.type === 'tf') {
      const subLetters = ['a', 'b', 'c', 'd'];
      const curAns = userAnswers.tf[item.subIdx] || {};
      bodyHtml = (q.tfItems || []).map((it, si) => {
        const picked = curAns[si] || '';
        const rightVal = String(Boolean(it.correct));
        const isSubOk = picked === rightVal;
        const rowCls = submitted ? (isSubOk ? 'tf-row tf-ok' : 'tf-row tf-bad') : 'tf-row';
        const keyBadge = submitted ? '<span class="tf-key-tag ' + (isSubOk ? 'ok' : 'bad') + '">' + (isSubOk ? '✓ Đúng' : '✗ Đáp án: ' + (it.correct ? 'Đúng' : 'Sai')) + '</span>' : '';
        return '<div class="' + rowCls + '">'
          + '<div class="tf-text"><strong>' + subLetters[si] + ')</strong> ' + renderMath(it.text) + '</div>'
          + '<div class="tf-btns">'
          + '<label class="tf-pill' + (picked === 'true' ? ' sel-true' : '') + '" data-tf-idx="' + item.subIdx + '" data-tf-sub="' + si + '" data-tf-val="true"><input type="radio" name="tf_' + item.subIdx + '_' + si + '" value="true"' + (picked === 'true' ? ' checked' : '') + (submitted ? ' disabled' : '') + '>Đúng</label>'
          + '<label class="tf-pill' + (picked === 'false' ? ' sel-false' : '') + '" data-tf-idx="' + item.subIdx + '" data-tf-sub="' + si + '" data-tf-val="false"><input type="radio" name="tf_' + item.subIdx + '_' + si + '" value="false"' + (picked === 'false' ? ' checked' : '') + (submitted ? ' disabled' : '') + '>Sai</label>'
          + keyBadge
          + '</div></div>';
      }).join('');
      if (submitted && ev) {
        bodyHtml += '<div class="sol-box' + (ev.status !== 'ok' ? ' is-wrong' : '') + '">'
          + '<div class="sol-cmp"><span><strong>Bài làm của em:</strong> ' + esc(ev.userText) + '</span><span><strong>Đáp án chuẩn:</strong> <strong style="color:#15803d;">' + esc(ev.ansText) + '</strong></span><span><strong>Điểm câu:</strong> ' + esc(ev.badgeText) + '</span></div>'
          + '<div class="sol-title">💡 Lời giải chi tiết:</div><div>' + (q.solution ? renderMath(q.solution) : '<em style="color:#64748b;">Xem đối chiếu Đúng/Sai từng ý a, b, c, d ở trên.</em>') + '</div></div>';
      }
    } else if (item.type === 'short') {
      const curVal = userAnswers.short[item.subIdx] || '';
      const subjId = String(DATA.subjectId || '').toLowerCase();
      const isTextSubj = subjId === 'eng' || subjId === 'lit' || subjId === 'hist' || subjId === 'gdcd';
      const placeholderTxt = isTextSubj ? 'Nhập câu trả lời ngắn...' : 'Nhập đáp số (VD: 12,5 · -3/2 · 2√3)';
      const symBarHtml = (!submitted && !isTextSubj)
        ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px;">'
          + ['-', ',', '/', '√', 'π', '^'].map(sym => '<button type="button" class="sym-btn" data-sym-target="' + item.subIdx + '" data-sym="' + sym + '" style="min-width:38px;height:34px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#0f294a;font-size:15px;font-weight:700;cursor:pointer;">' + (sym === '-' ? '−' : sym) + '</button>').join('')
          + '</div>'
        : '';
      bodyHtml = '<div><input type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" class="sh-inp" id="inp_short_' + item.subIdx + '" data-short-idx="' + item.subIdx + '" value="' + esc(curVal) + '"' + (submitted ? ' disabled' : '') + ' placeholder="' + placeholderTxt + '">' + symBarHtml + '</div>';
      if (submitted && ev) {
        bodyHtml += '<div class="sol-box' + (ev.status === 'bad' ? ' is-wrong' : '') + '">'
          + '<div class="sol-cmp"><span><strong>Em đã nhập:</strong> ' + esc(ev.userText) + '</span><span><strong>Đáp số chuẩn:</strong> <strong style="color:#15803d;">' + renderMath(q.answerDisplay || q.answer) + '</strong></span><span><strong>Điểm câu:</strong> ' + esc(ev.badgeText) + '</span></div>'
          + '<div class="sol-title">💡 Lời giải chi tiết:</div><div>' + (q.solution ? renderMath(q.solution) : '<em style="color:#64748b;">Học sinh đối chiếu đáp số chuẩn ở trên.</em>') + '</div></div>';
      }
    } else if (item.type === 'essay') {
      const curVal = userAnswers.essay[item.subIdx] || '';
      bodyHtml = '<textarea class="essay-ta" id="inp_essay_' + item.subIdx + '" data-essay-idx="' + item.subIdx + '"' + (submitted ? ' disabled' : '') + ' placeholder="Ghi nháp ý chính bài làm tự luận...">' + esc(curVal) + '</textarea>';
      if (submitted) {
        const rub = Array.isArray(q.rubric) ? q.rubric.filter(r => r && String(r.step || '').trim()) : [];
        const rubTbl = rub.length > 0
          ? '<table style="width:100%;border-collapse:collapse;margin:6px 0 8px;font-size:13.5px;background:#fff;"><thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Các bước / Yêu cầu chấm</th><th style="border:1px solid #cbd5e1;padding:6px 8px;width:78px;text-align:center;">Điểm</th></tr></thead><tbody>'
            + rub.map(r => '<tr><td style="border:1px solid #cbd5e1;padding:6px 8px;">' + renderMath(r.step) + '</td><td style="border:1px solid #cbd5e1;padding:6px 8px;text-align:center;font-weight:700;color:#15803d;">' + fmtPt(r.point !== undefined ? r.point : (r.points || 0)) + 'đ</td></tr>').join('')
            + '</tbody></table>'
          : '';
        const solPart = q.solution ? '<div style="margin-top:' + (rub.length ? '6px' : '0') + ';">' + (rub.length ? '<strong>Lời giải tham khảo:</strong> ' : '') + renderMath(q.solution) + '</div>' : '';
        bodyHtml += '<div class="sol-box"><div class="sol-title">📝 Hướng dẫn chấm &amp; Biểu điểm chi tiết (' + ptsText + '):</div>' + rubTbl + (solPart || (!rub.length ? '<div><em style="color:#64748b;">Xem hướng dẫn chấm của giáo viên.</em></div>' : '')) + '</div>';
      }
    }

    const scorePillHtml = submitted && ev
      ? '<span class="q-score ' + ev.status + '">' + esc(ev.badgeText) + '</span>'
      : '<span><strong>' + esc(item.qNumLabel) + '</strong> (' + (item.idx + 1) + '/' + flatList.length + ') · ' + ptsText + '</span>';

    const passageBoxHtml = q.passageText
      ? '<div class="passage-box" style="margin:0 0 12px;padding:11px 13px;background:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #0284c7;border-radius:10px;max-height:240px;overflow-y:auto;"><div style="font-size:12px;font-weight:700;color:#0369a1;margin-bottom:5px;">📖 ' + esc(q.passageTitle || 'Ngữ liệu đọc hiểu chung') + '</div><div style="font-size:14.5px;line-height:1.65;color:#1e293b;">' + renderMath(q.passageText) + '</div></div>'
      : '';

    return '<div class="q-card' + statusCls + '" id="' + item.type + '_' + item.subIdx + '">'
      + '<div class="q-meta"><span class="q-part-badge">' + esc(item.partLabel) + '</span>' + scorePillHtml + '</div>'
      + passageBoxHtml
      + (q.audioUrl ? '<div style="margin:0 0 12px;padding:10px 12px;background:#eef2ff;border:1px solid #c7d2fe;border-left:4px solid #4f46e5;border-radius:10px;"><div style="font-size:12px;font-weight:700;color:#3730a3;margin-bottom:6px;">🎧 Bài nghe Listening' + (q.audioMaxPlays > 0 ? ' (Tối đa ' + q.audioMaxPlays + ' lần nghe)' : '') + '</div><audio controls preload="none" style="width:100%;height:38px;" src="' + esc(q.audioUrl) + '"></audio></div>' : '')
      + '<div class="q-stem"><strong>' + esc(item.qNumLabel) + '.</strong> ' + renderMath(q.content) + '</div>'
      + (q.visualHtml ? '<div class="visual">' + q.visualHtml + '</div>' : '')
      + bodyHtml
      + '</div>';
  }

  function bindStageEvents(root) {
    if (submitted) return;
    root.querySelectorAll('.opt-lbl[data-mcq-idx]').forEach(lbl => {
      lbl.addEventListener('click', () => {
        const sIdx = Number(lbl.getAttribute('data-mcq-idx'));
        const opt = lbl.getAttribute('data-opt');
        userAnswers.mcq[sIdx] = opt;
        const card = lbl.closest('.q-card');
        if (card) {
          card.querySelectorAll('.opt-lbl').forEach(el => {
            const isSel = el.getAttribute('data-opt') === opt;
            el.classList.toggle('selected', isSel);
            const r = el.querySelector('input');
            if (r) r.checked = isSel;
          });
        }
        updateChrome();
      });
    });
    root.querySelectorAll('.tf-pill[data-tf-idx]').forEach(lbl => {
      lbl.addEventListener('click', () => {
        const sIdx = Number(lbl.getAttribute('data-tf-idx'));
        const sub = Number(lbl.getAttribute('data-tf-sub'));
        const val = lbl.getAttribute('data-tf-val');
        if (!userAnswers.tf[sIdx]) userAnswers.tf[sIdx] = {};
        userAnswers.tf[sIdx][sub] = val;
        const row = lbl.closest('.tf-row');
        if (row) {
          row.querySelectorAll('.tf-pill').forEach(el => {
            const v = el.getAttribute('data-tf-val');
            el.classList.toggle('sel-true', v === 'true' && val === 'true');
            el.classList.toggle('sel-false', v === 'false' && val === 'false');
            const r = el.querySelector('input');
            if (r) r.checked = (v === val);
          });
        }
        updateChrome();
      });
    });
    root.querySelectorAll('.sh-inp[data-short-idx]').forEach(inp => {
      inp.addEventListener('input', () => {
        userAnswers.short[Number(inp.getAttribute('data-short-idx'))] = inp.value;
        updateChrome();
      });
    });
    root.querySelectorAll('.sym-btn[data-sym-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = btn.getAttribute('data-sym-target');
        const sym = btn.getAttribute('data-sym') || '';
        const inp = root.querySelector('.sh-inp[data-short-idx="' + idx + '"]');
        if (!inp || inp.disabled) return;
        const start = typeof inp.selectionStart === 'number' ? inp.selectionStart : inp.value.length;
        const end = typeof inp.selectionEnd === 'number' ? inp.selectionEnd : inp.value.length;
        inp.value = inp.value.slice(0, start) + sym + inp.value.slice(end);
        userAnswers.short[Number(idx)] = inp.value;
        inp.focus();
        try { inp.setSelectionRange(start + sym.length, start + sym.length); } catch (_) {}
        updateChrome();
      });
    });
    root.querySelectorAll('.essay-ta[data-essay-idx]').forEach(ta => {
      ta.addEventListener('input', () => {
        userAnswers.essay[Number(ta.getAttribute('data-essay-idx'))] = ta.value;
        updateChrome();
      });
    });
  }

  function renderExam() {
    const root = document.getElementById('examRoot');
    if (!root || flatList.length === 0) return;
    if (viewAllMode) {
      root.innerHTML = flatList.map(buildQuestionCardHtml).join('');
    } else {
      const item = flatList[currentIdx] || flatList[0];
      root.innerHTML = buildQuestionCardHtml(item);
    }
    bindStageEvents(root);
    updateChrome();
  }

  function goToQuestion(idx) {
    if (flatList.length === 0) return;
    currentIdx = Math.max(0, Math.min(flatList.length - 1, idx));
    viewAllMode = false;
    renderExam();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openQuestionGrid() {
    const modal = document.getElementById('qGridModal');
    const body = document.getElementById('qGridBody');
    const meta = document.getElementById('gridStudentMeta');
    const btnMode = document.getElementById('btnToggleViewMode');
    const btnSub = document.getElementById('btnSubmitFromGrid');
    const prevCount = loadLogs().filter(r => normCls(r.className) === currentStudent.className && String(r.name || '').trim().toLowerCase() === currentStudent.name.toLowerCase()).length;
    if (meta) meta.innerHTML = '👤 <strong>' + esc(currentStudent.name) + '</strong> · Lớp <strong>' + esc(currentStudent.className) + '</strong> · Mã <strong>' + currentExamCode + '</strong> · Lần ' + (submitted ? prevCount : (prevCount + 1)) + ' · Đã làm <strong>' + countAnswered() + '/' + flatList.length + '</strong>';
    if (btnMode) btnMode.textContent = viewAllMode ? '🎯 Chế độ từng câu (1 câu/màn hình)' : '👁️ Xem tất cả câu';
    if (btnSub) btnSub.style.display = submitted ? 'none' : 'inline-flex';

    const rom = getPartRomans();
    const groups = [
      { key: 'mcq', title: 'Phần ' + (rom.mcq || 'I') + ' – Trắc nghiệm NLC' },
      { key: 'tf', title: 'Phần ' + (rom.tf || 'II') + ' – Đúng / Sai' },
      { key: 'short', title: 'Phần ' + (rom.short || 'III') + ' – Trả lời ngắn' },
      { key: 'essay', title: 'Phần ' + (rom.essay || 'IV') + ' – Tự luận' }
    ];
    let html = '';
    groups.forEach(g => {
      const items = flatList.filter(it => it.type === g.key);
      if (items.length === 0) return;
      html += '<div style="font-size:12px;font-weight:700;color:#475569;margin-top:6px;">' + g.title + '</div><div class="q-grid">'
        + items.map(it => {
          let cls = 'q-dot';
          if (submitted) {
            const ev = evaluateItem(it);
            if (ev.status === 'ok') cls += ' ok';
            else if (ev.status === 'part') cls += ' part';
            else if (ev.status === 'bad') cls += ' bad';
            else if (isItemAnswered(it)) cls += ' done';
          } else if (isItemAnswered(it)) {
            cls += ' done';
          }
          if (!viewAllMode && it.idx === currentIdx) cls += ' cur';
          return '<button type="button" class="' + cls + '" data-jump-idx="' + it.idx + '">' + (it.subIdx + 1) + '</button>';
        }).join('')
        + '</div>';
    });
    body.innerHTML = html;
    body.querySelectorAll('[data-jump-idx]').forEach(b => {
      b.addEventListener('click', () => {
        modal.style.display = 'none';
        goToQuestion(Number(b.getAttribute('data-jump-idx')));
      });
    });
    modal.style.display = 'flex';
  }

  function renderTopics() {
    const tRoot = document.getElementById('topicsRoot');
    if (!tRoot || !Array.isArray(DATA.topics) || DATA.topics.length === 0) return;
    tRoot.innerHTML = '<div class="card"><details><summary style="cursor:pointer;font-size:14px;font-weight:700;color:#0b2239;">📚 Xem Trọng tâm kiến thức &amp; Yêu cầu cần đạt trước khi làm bài (' + DATA.topics.length + ' chủ đề)</summary><div style="margin-top:10px;">'
      + DATA.topics.map((ch, idx) => '<div class="topic-card"><h4 style="margin:0 0 4px;font-size:13.5px;">' + (idx + 1) + '. ' + esc(ch.chapterName) + '</h4>'
        + (ch.units || []).map(u => '<div style="margin:5px 0;font-size:13px;"><strong>• ' + esc(u.unitName) + '</strong>'
          + (u.biet ? '<div style="margin-left:12px;"><em>Nhận biết:</em> ' + renderMath(u.biet) + '</div>' : '')
          + (u.hieu ? '<div style="margin-left:12px;"><em>Thông hiểu:</em> ' + renderMath(u.hieu) + '</div>' : '')
          + (u.vd ? '<div style="margin-left:12px;"><em>Vận dụng:</em> ' + renderMath(u.vd) + '</div>' : '')
          + '</div>').join('')
        + '</div>').join('')
      + '</div></details></div>';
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
      + '<strong style="color:#0f294a;font-size:14.5px;">📊 Thống kê Lớp · Điểm · Số lần làm bài (' + logs.length + ' lượt)</strong>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">'
      + '<select id="selStatClass" style="padding:5px 8px;border:1px solid #cbd5e1;border-radius:7px;font-size:12.5px;"><option value="all">Tất cả lớp (' + classes.length + ')</option>'
      + classes.map(c => '<option value="' + esc(c) + '"' + (statsFilterClass === c ? ' selected' : '') + '>Lớp ' + esc(c) + '</option>').join('') + '</select>'
      + '<button type="button" class="bar-btn bar-btn-submit" id="btnCopyAllLogs" style="font-size:12px;">📋 Copy gửi GV</button>'
      + '<button type="button" class="bar-btn bar-btn-new" id="btnExportStatsCsv" style="font-size:12px;">📥 CSV</button>'
      + '<button type="button" class="bar-btn" id="btnCloseStats" style="font-size:12px;">✕</button>'
      + '</div></div>'
      + (logs.length === 0
        ? '<div style="color:#64748b;font-size:13px;">Chưa có lượt nộp bài nào trên thiết bị này.</div>'
        : '<div style="overflow-x:auto;"><table class="stat-tbl"><thead><tr><th>Lớp</th><th>Số HS</th><th>Tổng lần làm</th><th>TB cao nhất</th><th>Cao nhất</th><th>Thấp nhất</th></tr></thead><tbody>'
          + byClass.map(c => '<tr><td><strong>' + esc(c.className) + '</strong></td><td>' + c.hs + '</td><td><strong>' + c.turns + '</strong></td><td>' + (c.bests.reduce((a,b)=>a+b,0)/c.bests.length).toFixed(2).replace('.', ',') + '</td><td>' + Math.max(...c.bests).toFixed(2).replace('.', ',') + '</td><td>' + Math.min(...c.bests).toFixed(2).replace('.', ',') + '</td></tr>').join('')
          + '</tbody></table></div>'
          + '<div style="overflow-x:auto;margin-top:10px;"><table class="stat-tbl"><thead><tr><th>STT</th><th>Họ và tên</th><th>Lớp</th><th>Số lần làm</th><th>Gần nhất</th><th>Cao nhất</th><th>Chi tiết</th></tr></thead><tbody>'
          + students.map((st, idx) => '<tr><td>' + (idx+1) + '</td><td><strong>' + esc(st.name) + '</strong></td><td>' + esc(st.className) + '</td><td><strong>' + st.attempts + ' lần</strong></td><td>' + st.latest.toFixed(2).replace('.', ',') + '</td><td><strong style="color:#15803d;">' + st.best.toFixed(2).replace('.', ',') + '</strong></td><td style="font-size:12px;color:#475569;">' + esc(st.history) + '</td></tr>').join('')
          + '</tbody></table></div>');

    const sel = document.getElementById('selStatClass');
    if (sel) sel.addEventListener('change', () => { statsFilterClass = sel.value; renderStatsPanel(); });
    const btnClose = document.getElementById('btnCloseStats');
    if (btnClose) btnClose.addEventListener('click', () => { document.getElementById('statsPanelWrap').style.display = 'none'; });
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

  function toggleStatsPanel(forceOpen) {
    const wrap = document.getElementById('statsPanelWrap');
    const shouldOpen = forceOpen === true ? true : (wrap.style.display === 'none');
    if (shouldOpen) {
      wrap.style.display = 'block';
      renderStatsPanel();
      if (typeof wrap.scrollIntoView === 'function') wrap.scrollIntoView({ behavior: 'smooth' });
    } else {
      wrap.style.display = 'none';
    }
  }

  function jumpToNextWrong() {
    if (!submitted || flatList.length === 0) return;
    const wrongIdxs = flatList.filter(it => {
      const st = evaluateItem(it).status;
      return st === 'bad' || st === 'part';
    }).map(it => it.idx);
    if (wrongIdxs.length === 0) return;
    const next = wrongIdxs.find(i => i > currentIdx);
    goToQuestion(next !== undefined ? next : wrongIdxs[0]);
  }

  function renderDetailReviewPanel() {
    const panel = document.getElementById('detailPanel');
    if (!panel) return;
    if (!submitted || flatList.length === 0) {
      panel.style.display = 'none';
      panel.innerHTML = '';
      return;
    }
    const evals = flatList.map(it => ({ item: it, ev: evaluateItem(it) }));
    const cntAll = evals.length;
    const cntWrong = evals.filter(x => x.ev.status === 'bad' || x.ev.status === 'part').length;
    const cntOk = evals.filter(x => x.ev.status === 'ok').length;
    const filtered = evals.filter(x => {
      if (detailFilter === 'wrong') return x.ev.status === 'bad' || x.ev.status === 'part';
      if (detailFilter === 'ok') return x.ev.status === 'ok';
      return true;
    });
    const rom = getPartRomans();
    const groups = [
      { key: 'mcq', title: 'Phần ' + (rom.mcq || 'I') + ' – Trắc nghiệm nhiều lựa chọn' },
      { key: 'tf', title: 'Phần ' + (rom.tf || 'II') + ' – Trắc nghiệm Đúng / Sai' },
      { key: 'short', title: 'Phần ' + (rom.short || 'III') + ' – Trả lời ngắn' },
      { key: 'essay', title: 'Phần ' + (rom.essay || 'IV') + ' – Tự luận' }
    ];
    let rowsHtml = '';
    if (detailExpanded) {
      if (filtered.length === 0) {
        rowsHtml = '<div style="padding:14px;text-align:center;color:#64748b;font-size:13.5px;background:#f8fafc;border-radius:10px;">Không có câu hỏi nào trong mục lọc này.</div>';
      } else {
        groups.forEach(g => {
          const gItems = filtered.filter(x => x.item.type === g.key);
          if (gItems.length === 0) return;
          rowsHtml += '<div class="detail-part-hd">' + g.title + ' (' + gItems.length + ' câu)</div>';
          rowsHtml += gItems.map(pair => {
            const item = pair.item, ev = pair.ev, q = item.q;
            const letters = ['A', 'B', 'C', 'D'];
            let ansRich = esc(ev.ansText);
            if (item.type === 'mcq') {
              const ai = letters.indexOf(String(q.answer || '').trim().toUpperCase());
              const optTxt = ai >= 0 && q.options && q.options[ai] ? ' (' + renderMath(q.options[ai]) + ')' : '';
              ansRich = '<strong style="color:#15803d;">' + esc(ev.ansText) + '</strong>' + optTxt;
            } else if (item.type === 'short') {
              ansRich = '<strong style="color:#15803d;">' + renderMath(q.answerDisplay || q.answer) + '</strong>';
            } else if (item.type === 'tf') {
              ansRich = '<strong style="color:#15803d;">' + esc(ev.ansText) + '</strong>';
            }
            let detailInner = '<div style="margin-bottom:8px;"><strong>Đề bài:</strong> ' + renderMath(q.content) + '</div>';
            if (q.visualHtml) detailInner += '<div style="text-align:center;margin:8px 0;">' + q.visualHtml + '</div>';
            if (item.type === 'tf' && Array.isArray(q.tfItems)) {
              const subL = ['a', 'b', 'c', 'd'];
              const cur = userAnswers.tf[item.subIdx] || {};
              detailInner += '<div style="margin:6px 0 8px;">' + q.tfItems.map((tfIt, si) => {
                const picked = cur[si] === 'true' ? 'Đúng' : (cur[si] === 'false' ? 'Sai' : 'Chưa chọn');
                const right = tfIt.correct ? 'Đúng' : 'Sai';
                const ok = cur[si] === String(Boolean(tfIt.correct));
                return '<div style="margin:3px 0;font-size:13px;"><strong>' + subL[si] + ')</strong> ' + renderMath(tfIt.text) + ' — <span style="color:' + (ok ? '#15803d' : '#dc2626') + ';font-weight:700;">Em: ' + picked + (ok ? ' ✓' : ' ✗ (Đáp án: ' + right + ')') + '</span></div>';
              }).join('') + '</div>';
            }
            if (item.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
              const validRub = q.rubric.filter(r => r && String(r.step || '').trim());
              if (validRub.length > 0) {
                detailInner += '<div style="margin:6px 0 8px;"><strong>📋 Biểu điểm từng ý:</strong><table style="width:100%;border-collapse:collapse;margin-top:4px;font-size:12.5px;background:#fff;"><thead><tr style="background:#f1f5f9;"><th style="border:1px solid #cbd5e1;padding:5px 7px;text-align:left;">Bước giải / Yêu cầu</th><th style="border:1px solid #cbd5e1;padding:5px 7px;width:68px;text-align:center;">Điểm</th></tr></thead><tbody>'
                  + validRub.map(r => '<tr><td style="border:1px solid #cbd5e1;padding:5px 7px;">' + renderMath(r.step) + '</td><td style="border:1px solid #cbd5e1;padding:5px 7px;text-align:center;font-weight:700;color:#15803d;">' + fmtPt(r.point !== undefined ? r.point : (r.points || 0)) + 'đ</td></tr>').join('')
                  + '</tbody></table></div>';
              }
            }
            detailInner += '<div style="padding-top:6px;border-top:1px dashed #e2e8f0;"><strong>💡 Lời giải chi tiết:</strong><div style="margin-top:4px;">' + (q.solution ? renderMath(q.solution) : (item.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0 ? '<em style="color:#64748b;">Xem biểu điểm từng ý ở bảng trên.</em>' : '<em style="color:#64748b;">Chưa có lời giải chi tiết — đối chiếu đáp án chuẩn ở trên.</em>')) + '</div></div>';
            return '<div class="detail-row ' + ev.status + '">'
              + '<div class="dr-head"><div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;"><strong style="font-size:14px;color:#0f294a;">' + esc(item.qNumLabel) + '</strong><span class="q-score ' + ev.status + '">' + esc(ev.badgeText) + '</span></div>'
              + '<button type="button" class="bar-btn" data-detail-jump="' + item.idx + '" style="font-size:12px;padding:4px 9px;">Xem thẻ câu</button></div>'
              + '<div class="dr-ans"><span><strong>Bài làm của em:</strong> ' + esc(ev.userText) + '</span><span><strong>Đáp án đúng:</strong> ' + ansRich + '</span></div>'
              + '<details class="dr-det"><summary>📖 Xem đề &amp; lời giải chi tiết ' + esc(item.qNumLabel) + '</summary><div class="dr-det-body">' + detailInner + '</div></details>'
              + '</div>';
          }).join('');
        });
      }
    }
    panel.style.display = 'block';
    panel.innerHTML = '<div class="detail-panel">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">'
      + '<div><strong style="font-size:15px;color:#0f294a;">📖 Chi tiết điểm &amp; Đáp án từng câu</strong><div style="font-size:12px;color:#64748b;margin-top:2px;">Bấm từng câu để xem đối chiếu bài làm, đáp án chuẩn và lời giải chi tiết.</div></div>'
      + '<button type="button" class="bar-btn" id="btnToggleDetailExpand" style="font-size:12.5px;">' + (detailExpanded ? '▲ Thu gọn' : '▼ Mở xem tất cả') + '</button></div>'
      + (detailExpanded
        ? '<div class="detail-filters">'
          + '<button type="button" class="df-btn' + (detailFilter === 'all' ? ' active' : '') + '" data-df="all">Tất cả (' + cntAll + ')</button>'
          + '<button type="button" class="df-btn' + (detailFilter === 'wrong' ? ' active' : '') + '" data-df="wrong">❌ Sai / Chưa trọn (' + cntWrong + ')</button>'
          + '<button type="button" class="df-btn' + (detailFilter === 'ok' ? ' active' : '') + '" data-df="ok">✅ Đúng (' + cntOk + ')</button>'
          + '</div>' + rowsHtml
        : '')
      + '</div>';
    const bExp = document.getElementById('btnToggleDetailExpand');
    if (bExp) bExp.addEventListener('click', () => { detailExpanded = !detailExpanded; renderDetailReviewPanel(); });
    panel.querySelectorAll('[data-df]').forEach(b => {
      b.addEventListener('click', () => { detailFilter = b.getAttribute('data-df') || 'all'; renderDetailReviewPanel(); });
    });
    panel.querySelectorAll('[data-detail-jump]').forEach(b => {
      b.addEventListener('click', () => goToQuestion(Number(b.getAttribute('data-detail-jump'))));
    });
  }

  function startNewAttempt(resumeDraft) {
    if (resumeDraft && resumeDraft.attempt) {
      currentAttempt = resumeDraft.attempt;
      flatList = buildFlatQuestions(currentAttempt);
      currentIdx = Math.max(0, Math.min(flatList.length - 1, Number(resumeDraft.currentIdx) || 0));
      userAnswers = Object.assign({ mcq: {}, tf: {}, short: {}, essay: {} }, resumeDraft.userAnswers || {});
      currentExamCode = String(resumeDraft.examCode || (1000 + Math.floor(Math.random() * 9000)));
      secLeft = Math.max(30, Number(resumeDraft.secLeft) || (DATA.durationMin * 60));
    } else {
      clearDraft();
      currentAttempt = drawMatrixAttempt();
      flatList = buildFlatQuestions(currentAttempt);
      currentIdx = 0;
      userAnswers = { mcq: {}, tf: {}, short: {}, essay: {} };
      currentExamCode = String(1000 + Math.floor(Math.random() * 9000));
      secLeft = DATA.durationMin * 60;
    }
    viewAllMode = false;
    submitted = false;
    lastSubmitRec = null;
    detailFilter = 'all';
    detailExpanded = true;
    document.getElementById('startGate').style.display = 'none';
    document.getElementById('examArea').style.display = 'block';
    document.getElementById('btnSubmitTop').style.display = 'inline-flex';
    document.getElementById('btnNewTop').style.display = 'none';
    document.getElementById('resultBanner').style.display = 'none';
    const dp = document.getElementById('detailPanel');
    if (dp) { dp.style.display = 'none'; dp.innerHTML = ''; }
    document.getElementById('timerBox').className = 'timer-pill';
    const mm = Math.floor(secLeft / 60), ss = String(secLeft % 60).padStart(2, '0');
    document.getElementById('timerBox').textContent = '⏱️ ' + mm + ':' + ss;
    renderExam();
    startTimer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function requestGradeExam() {
    if (submitted || !currentAttempt) return;
    const unanswered = flatList.length - countAnswered();
    const cm = document.getElementById('confirmSubmitModal');
    const cmsg = document.getElementById('confirmSubmitMsg');
    if (unanswered > 0 && cm && cmsg) {
      document.getElementById('qGridModal').style.display = 'none';
      cmsg.innerHTML = 'Em mới trả lời <strong>' + countAnswered() + '/' + flatList.length + '</strong> câu (còn <strong>' + unanswered + ' câu</strong> chưa làm).<br>Em có chắc chắn muốn nộp bài ngay không?';
      cm.style.display = 'flex';
      return;
    }
    gradeExam();
  }

  function gradeExam() {
    if (submitted || !currentAttempt) return;
    submitted = true;
    currentIdx = 0;
    detailFilter = 'all';
    detailExpanded = true;
    clearDraft();
    if (timerId) clearInterval(timerId);
    const cm = document.getElementById('confirmSubmitModal');
    if (cm) cm.style.display = 'none';
    let score = 0;
    let maxAuto = 0;
    let rightMcq = 0, rightShort = 0, tfFull = 0;

    currentAttempt.mcq.forEach((q, idx) => {
      maxAuto += DATA.pointsPerQ.mcq;
      const sel = String(userAnswers.mcq[idx] || '').trim().toUpperCase();
      const ans = String(q.answer || '').trim().toUpperCase();
      if (sel && sel === ans) { score += DATA.pointsPerQ.mcq; rightMcq++; }
    });

    const tfScale = DATA.tfScoringMode === 'per_item' ? [0, 0.25, 0.5, 0.75, 1.0] : [0, 0.1, 0.25, 0.5, 1.0];
    currentAttempt.tf.forEach((q, idx) => {
      maxAuto += DATA.pointsPerQ.tf;
      const cur = userAnswers.tf[idx] || {};
      let cnt = 0;
      (q.tfItems || []).forEach((it, si) => {
        if (cur[si] === String(Boolean(it.correct))) cnt++;
      });
      score += DATA.pointsPerQ.tf * (tfScale[cnt] || 0);
      if (cnt === 4) tfFull++;
    });

    currentAttempt.short.forEach((q, idx) => {
      maxAuto += DATA.pointsPerQ.short;
      if (isShortAnswerMatch(userAnswers.short[idx] || '', q.answer)) { score += DATA.pointsPerQ.short; rightShort++; }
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
    lastSubmitRec = rec;
    logs.push(rec);
    saveLogs(logs);
    const myBest = Math.max(...logs.filter(r => normCls(r.className) === currentStudent.className && String(r.name || '').trim().toLowerCase() === currentStudent.name.toLowerCase()).map(r => r.score));
    const reportLine = 'KQ|' + rec.className + '|' + rec.name + '|Lan ' + rec.attemptNo + '|' + rec.score.toFixed(2) + '/' + rec.maxScore.toFixed(2) + '|' + rec.submittedAt + '|Ma:' + rec.examCode;
    const pct = rec.maxScore > 0 ? Math.round((rec.score / rec.maxScore) * 100) : 0;

    const rom = getPartRomans();
    const partDefs = [
      { key: 'mcq', label: 'Phần ' + (rom.mcq || 'I') + ' (NLC)' },
      { key: 'tf', label: 'Phần ' + (rom.tf || 'II') + ' (Đ/S)' },
      { key: 'short', label: 'Phần ' + (rom.short || 'III') + ' (TLN)' },
      { key: 'essay', label: 'Phần ' + (rom.essay || 'IV') + ' (Tự luận)' }
    ];
    let wrongCount = 0;
    let essayTotalPts = 0;
    const partChipsHtml = partDefs.map(pd => {
      const items = flatList.filter(it => it.type === pd.key);
      if (items.length === 0) return '';
      const evs = items.map(evaluateItem);
      const okN = evs.filter(e => e.status === 'ok').length;
      const partN = evs.filter(e => e.status === 'part').length;
      wrongCount += evs.filter(e => e.status === 'bad' || e.status === 'part').length;
      if (pd.key === 'essay') {
        essayTotalPts = items.reduce((s, it) => s + (Number(it.pts) || 0), 0);
        return '<div class="ps-chip">' + pd.label + '<strong>' + items.length + ' câu (' + fmtPt(essayTotalPts) + 'đ)</strong><span>Tự đối chiếu lời giải</span></div>';
      }
      const sumEarned = evs.reduce((s, e) => s + (Number(e.earned) || 0), 0);
      const sumMax = evs.reduce((s, e) => s + (Number(e.max) || 0), 0);
      const subTxt = pd.key === 'tf'
        ? 'Trọn: ' + okN + '/' + items.length + (partN > 0 ? ' · 1 phần: ' + partN : '')
        : 'Đúng: ' + okN + '/' + items.length + ' câu';
      return '<div class="ps-chip">' + pd.label + '<strong>' + fmtPt(sumEarned) + ' / ' + fmtPt(sumMax) + 'đ</strong><span>' + subTxt + '</span></div>';
    }).join('');

    const banner = document.getElementById('resultBanner');
    banner.style.display = 'block';
    banner.innerHTML = '<div style="font-size:21px;font-weight:800;margin-bottom:4px;">🎉 Lần ' + attemptNo + ': ' + rec.score.toFixed(2).replace('.', ',') + ' / ' + rec.maxScore.toFixed(2).replace('.', ',') + ' điểm <span style="font-size:14px;font-weight:700;opacity:0.9;">(' + pct + '%)</span></div>'
      + '<div style="font-size:13px;opacity:0.95;"><strong>' + esc(rec.name) + '</strong> · Lớp <strong>' + esc(rec.className) + '</strong> · Đã làm <strong>' + attemptNo + ' lần</strong> · Cao nhất: <strong>' + myBest.toFixed(2).replace('.', ',') + '</strong>'
      + (essayTotalPts > 0 ? '<div style="margin-top:4px;font-size:12px;color:#fef08a;">ℹ️ Thang chấm tự động: ' + rec.maxScore.toFixed(2).replace('.', ',') + 'đ phần Trắc nghiệm (chưa gồm ' + fmtPt(essayTotalPts) + 'đ Tự luận tự đối chiếu).</div>' : '')
      + '</div>'
      + (partChipsHtml ? '<div class="part-scores">' + partChipsHtml + '</div>' : '')
      + '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px;">'
      + '<button type="button" class="btn" id="btnJumpDetail" style="background:#fff;color:#0b2239;padding:8px 12px;font-size:13px;">📖 Xem đáp án chi tiết từng câu</button>'
      + (wrongCount > 0 ? '<button type="button" class="btn" id="btnNextWrong" style="background:#fee2e2;color:#991b1b;padding:8px 12px;font-size:13px;">❌ Xem câu sai (' + wrongCount + ')</button>' : '')
      + '<button type="button" class="btn" id="btnCopyMyResult" style="background:#dbeafe;color:#1e3a8a;padding:8px 12px;font-size:13px;">📋 Copy gửi Zalo GV</button>'
      + '<button type="button" class="btn" id="btnNewAttempt" style="background:#facc15;color:#0f172a;padding:8px 12px;font-size:13px;">🔄 Làm đề mới</button>'
      + '</div>';
    document.getElementById('btnJumpDetail').addEventListener('click', () => {
      detailExpanded = true;
      renderDetailReviewPanel();
      const p = document.getElementById('detailPanel');
      if (p && typeof p.scrollIntoView === 'function') p.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const bWrong = document.getElementById('btnNextWrong');
    if (bWrong) bWrong.addEventListener('click', jumpToNextWrong);
    document.getElementById('btnCopyMyResult').addEventListener('click', () => {
      copyTextSafe(reportLine, 'Đã copy kết quả! Học sinh dán gửi vào nhóm Zalo cho thầy/cô.');
    });
    document.getElementById('btnNewAttempt').addEventListener('click', () => startNewAttempt());

    document.getElementById('btnSubmitTop').style.display = 'none';
    document.getElementById('btnNewTop').style.display = 'inline-flex';
    document.getElementById('qGridModal').style.display = 'none';
    renderExam();
    renderDetailReviewPanel();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function startTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (submitted) return;
      secLeft--;
      const tb = document.getElementById('timerBox');
      if (secLeft <= 0) {
        if (tb) tb.textContent = '⏱️ Hết giờ';
        gradeExam();
        return;
      }
      if (secLeft <= 300 && tb) tb.className = 'timer-pill warn';
      const mm = Math.floor(secLeft / 60);
      const ss = String(secLeft % 60).padStart(2, '0');
      if (tb) tb.textContent = '⏱️ ' + mm + ':' + ss;
      if (secLeft % 15 === 0) saveDraft();
    }, 1000);
  }

  window.addEventListener('load', () => {
    renderTopics();
    try {
      const savedStu = JSON.parse(localStorage.getItem(STORAGE_KEY + '_stu') || 'null');
      if (savedStu) {
        if (savedStu.name) document.getElementById('stuName').value = savedStu.name;
        if (savedStu.className) document.getElementById('stuClass').value = savedStu.className;
      }
    } catch (e) {}

    const draft = loadDraft();
    const dBox = document.getElementById('draftResumeBox');
    if (draft && dBox) {
      const da = draft.attempt, du = draft.userAnswers || { mcq: {}, tf: {}, short: {}, essay: {} };
      const dTot = (da.mcq || []).length + (da.tf || []).length + (da.short || []).length + (da.essay || []).length;
      const dDone = Object.keys(du.mcq || {}).filter(k => du.mcq[k]).length
        + Object.keys(du.tf || {}).filter(k => du.tf[k] && Object.values(du.tf[k]).some(v => v === 'true' || v === 'false')).length
        + Object.keys(du.short || {}).filter(k => String(du.short[k] || '').trim() !== '').length
        + Object.keys(du.essay || {}).filter(k => String(du.essay[k] || '').trim() !== '').length;
      dBox.style.display = 'block';
      dBox.innerHTML = '<div style="padding:10px 12px;background:#eff6ff;border:1px solid #93c5fd;border-radius:11px;font-size:12.5px;color:#1e3a8a;margin-bottom:12px;">'
        + '<div style="font-weight:700;margin-bottom:6px;">♻️ Có bài làm đang dở (đã trả lời ' + dDone + '/' + dTot + ' câu)</div>'
        + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
        + '<button type="button" class="btn btn-primary" id="btnResumeDraft" style="flex:1;padding:8px 12px;font-size:13px;">▶️ Tiếp tục bài đang làm</button>'
        + '<button type="button" class="btn btn-outline" id="btnDiscardDraft" style="padding:8px 11px;font-size:12.5px;">Bỏ nháp</button>'
        + '</div></div>';
      document.getElementById('btnResumeDraft').addEventListener('click', () => {
        const name = (document.getElementById('stuName').value || (draft.student && draft.student.name) || '').trim();
        const cls = normCls(document.getElementById('stuClass').value || (draft.student && draft.student.className) || '');
        currentStudent = { name: name || 'Học sinh', className: cls };
        startNewAttempt(draft);
      });
      document.getElementById('btnDiscardDraft').addEventListener('click', () => {
        clearDraft();
        dBox.style.display = 'none';
      });
    }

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
      clearDraft();
      startNewAttempt();
    });

    document.getElementById('btnOpenGrid').addEventListener('click', openQuestionGrid);
    document.getElementById('btnMidGrid').addEventListener('click', openQuestionGrid);
    document.getElementById('btnCloseGrid').addEventListener('click', () => { document.getElementById('qGridModal').style.display = 'none'; });
    document.getElementById('qGridModal').addEventListener('click', (e) => { if (e.target.id === 'qGridModal') e.target.style.display = 'none'; });
    document.getElementById('btnCancelSubmit').addEventListener('click', () => { document.getElementById('confirmSubmitModal').style.display = 'none'; });
    document.getElementById('btnConfirmSubmit').addEventListener('click', () => gradeExam());
    document.getElementById('btnSubmitTop').addEventListener('click', () => requestGradeExam());
    document.getElementById('btnSubmitFromGrid').addEventListener('click', () => requestGradeExam());
    document.getElementById('btnNewTop').addEventListener('click', () => startNewAttempt());

    document.getElementById('btnPrevQ').addEventListener('click', () => {
      if (currentIdx > 0) goToQuestion(currentIdx - 1);
    });
    document.getElementById('btnNextQ').addEventListener('click', () => {
      if (!submitted && currentIdx >= flatList.length - 1) {
        requestGradeExam();
      } else if (currentIdx < flatList.length - 1) {
        goToQuestion(currentIdx + 1);
      }
    });

    // Hỗ trợ vuốt trái/phải trên điện thoại & phím mũi tên trên máy tính
    let touchX = 0, touchY = 0;
    const examRoot = document.getElementById('examRoot');
    examRoot.addEventListener('touchstart', (e) => {
      if (!e.touches || !e.touches[0]) return;
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }, { passive: true });
    examRoot.addEventListener('touchend', (e) => {
      if (viewAllMode || !e.changedTouches || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0 && currentIdx < flatList.length - 1) goToQuestion(currentIdx + 1);
        else if (dx > 0 && currentIdx > 0) goToQuestion(currentIdx - 1);
      }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (viewAllMode || !currentAttempt || document.getElementById('examArea').style.display === 'none') return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' && currentIdx < flatList.length - 1) goToQuestion(currentIdx + 1);
      else if (e.key === 'ArrowLeft' && currentIdx > 0) goToQuestion(currentIdx - 1);
    });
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
      const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
        ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
        : (q && q.svg || '');
      if (safeSvg && ExamApp.CloudBank && ExamApp.CloudBank.svgToSafeImgHtml) {
        return `<div style="text-align:center;margin:6px 0;">${ExamApp.CloudBank.svgToSafeImgHtml(safeSvg, 'max-height:190px;max-width:100%;height:auto;')}</div>`;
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

  function normalizeAudioUrl(raw) {
    const s = String(raw || '').trim();
    if (!s || !/^https?:\/\//i.test(s) || s.length > 500) return '';
    const gdFile = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/);
    if (gdFile) return `https://drive.google.com/uc?export=download&id=${gdFile[1]}`;
    const gdOpen = s.match(/drive\.google\.com\/open\?[^#]*id=([a-zA-Z0-9_-]{10,})/);
    if (gdOpen) return `https://drive.google.com/uc?export=download&id=${gdOpen[1]}`;
    return s;
  }

  function summarizeItemAnalysis(logs, questionBank, poolQuestions) {
    const arr = Array.isArray(logs) ? logs : [];
    const statsById = new Map();
    const parseIds = (v) => {
      if (Array.isArray(v)) return v.map(x => String(x || '').trim()).filter(Boolean);
      if (typeof v === 'string' && v.trim()) return v.split(',').map(x => x.trim()).filter(Boolean);
      return [];
    };

    let attemptsWithItemData = 0;
    arr.forEach(r => {
      if (!r) return;
      const seen = parseIds(r.seenQIds);
      const wrong = parseIds(r.wrongQIds);
      if (seen.length === 0 && wrong.length === 0) return;
      attemptsWithItemData++;
      const seenSet = new Set([...seen, ...wrong]);
      const wrongSet = new Set(wrong);
      seenSet.forEach(qid => {
        if (!statsById.has(qid)) statsById.set(qid, { qId: qid, seenCount: 0, wrongCount: 0 });
        const st = statsById.get(qid);
        st.seenCount++;
        if (wrongSet.has(qid)) st.wrongCount++;
      });
    });

    const qLookup = new Map();
    (Array.isArray(questionBank) ? questionBank : []).forEach(q => {
      if (q && q.id) qLookup.set(String(q.id), q);
    });
    if (poolQuestions && typeof poolQuestions === 'object') {
      ['mcq', 'tf', 'short', 'essay'].forEach(k => {
        (Array.isArray(poolQuestions[k]) ? poolQuestions[k] : []).forEach(q => {
          if (q && q.id && !qLookup.has(String(q.id))) qLookup.set(String(q.id), q);
        });
      });
    }

    const items = Array.from(statsById.values())
      .filter(it => it.wrongCount > 0)
      .map(it => ({
        qId: it.qId,
        wrongCount: it.wrongCount,
        seenCount: Math.max(it.seenCount, it.wrongCount),
        wrongPct: Math.round((it.wrongCount / Math.max(it.seenCount, it.wrongCount)) * 100),
        question: qLookup.get(it.qId) || null
      }))
      .sort((a, b) => b.wrongPct - a.wrongPct || b.wrongCount - a.wrongCount);

    return {
      attemptsWithItemData,
      totalTrackedQuestions: statsById.size,
      topWrong: items.slice(0, 10),
      allWrong: items
    };
  }

  ExamApp.PracticeExport = {
    normalizeAudioUrl,
    summarizeItemAnalysis,
    buildStudyGuideTopics,
    buildStudyGuideQuestions,
    buildPracticeRoomPayload,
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
