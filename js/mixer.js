window.ExamApp = window.ExamApp || {};

(function () {
  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Xây dựng danh sách các slot yêu cầu từ Ma trận & Bảng đặc tả để bốc đề chuẩn xác từng ô
  function getMatrixRequirements(profile) {
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const rows = profile.matrixRows || [];
    const defEssayPt = Number((profile.meta && profile.meta.weights && profile.meta.weights.essayDefault) || 1);
    const reqs = { mcq: [], tf: [], short: [], essay: [] };

    rows.forEach((row, idx) => {
      const rs = stats.rowStats[idx];
      const rowEssayCnt = rs ? (rs.essayCount || 0) : 0;
      const rowEssayPts = Number(row.essayPoints) || 0;
      const unitEssayPt = rowEssayCnt > 0 && rowEssayPts > 0
        ? Math.round((rowEssayPts / rowEssayCnt) * 100) / 100
        : defEssayPt;

      ['mcq', 'short', 'essay'].forEach(t => {
        ['biet', 'hieu', 'vd'].forEach(l => {
          const nums = (rs && rs.cellNumbers && rs.cellNumbers[`${t}-${l}`]) || [];
          nums.forEach(num => {
            reqs[t].push({
              number: Number(num),
              rowId: row.id,
              chapterId: row.chapterId,
              chapterName: row.chapterName || '',
              unitId: row.unitId,
              unitName: row.unitName,
              level: l,
              competency: (row.compCodes && row.compCodes[`${t}-${l}`]) || '',
              yccd: (row.yccd && row.yccd[l]) || '',
              essayTargetPoint: t === 'essay' ? unitEssayPt : undefined
            });
          });
        });
      });

      // Đúng-Sai: gom theo số thứ tự câu (1, 2, ...) kèm phân tầng 4 ý, năng lực & YCCĐ
      ['biet', 'hieu', 'vd'].forEach(l => {
        const nums = (rs && rs.cellNumbers && rs.cellNumbers[`tf-${l}`]) || [];
        nums.forEach(lbl => {
          const qNum = parseInt(lbl, 10);
          let group = reqs.tf.find(g => g.number === qNum);
          if (!group) {
            group = {
              number: qNum,
              items: [],
              unitIds: new Set(),
              chapterIds: new Set(),
              unitNames: new Set(),
              chapterNames: new Set(),
              tfLevels: [],
              tfCompetencies: [],
              yccdList: []
            };
            reqs.tf.push(group);
          }
          const compCode = (row.compCodes && row.compCodes[`tf-${l}`]) || '';
          const yccdTxt = (row.yccd && row.yccd[l]) || '';
          group.items.push({
            label: lbl,
            level: l,
            unitId: row.unitId,
            unitName: row.unitName,
            chapterId: row.chapterId,
            competency: compCode,
            yccd: yccdTxt
          });
          group.unitIds.add(row.unitId);
          group.chapterIds.add(row.chapterId);
          if (row.unitName) group.unitNames.add(row.unitName);
          if (row.chapterName) group.chapterNames.add(row.chapterName);
          group.tfLevels.push(l);
          if (compCode && !group.tfCompetencies.includes(compCode)) group.tfCompetencies.push(compCode);
          if (yccdTxt && !group.yccdList.includes(yccdTxt)) group.yccdList.push(yccdTxt);
        });
      });
    });

    ['mcq', 'short', 'essay'].forEach(t => {
      reqs[t].sort((a, b) => Number(a.number) - Number(b.number));
    });
    reqs.tf.sort((a, b) => a.number - b.number);
    return reqs;
  }

  function normTxt(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function normOpt(s) {
    return normTxt(s).replace(/^(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
  }

  function isCleanQuestion(q) {
    if (!q || !normTxt(q.content)) return false;
    if (q.type === 'mcq') {
      const optsArr = (q.options || []).map(normOpt);
      if (optsArr.length < 4 || optsArr.some(x => !x) || new Set(optsArr).size < 4) return false;
      const ans = String(q.answer || '').trim().toUpperCase();
      return ['A', 'B', 'C', 'D'].includes(ans);
    }
    if (q.type === 'tf') {
      const items = q.tfItems || [];
      return items.length === 4 && items.every(it => normTxt(it && it.text) && typeof it.correct === 'boolean');
    }
    if (q.type === 'short') return Boolean(normTxt(q.answer));
    if (q.type === 'essay') {
      const hasRub = Array.isArray(q.rubric) && q.rubric.length > 0 && q.rubric.reduce((s, r) => s + (Number(r.point) || 0), 0) > 0;
      return hasRub || Boolean(normTxt(q.solution));
    }
    return true;
  }

  function yccdOverlapScore(yccdText, q) {
    const raw = String(yccdText || '').toLowerCase();
    if (!raw.trim() || !q) return 0;
    const stopWords = new Set(['của', 'và', 'các', 'cho', 'trong', 'với', 'được', 'học', 'sinh', 'nhận', 'biết', 'hiểu', 'vận', 'dụng', 'giải', 'quyết', 'bài', 'toán', 'tính', 'tìm', 'một', 'hai', 'nêu', 'khái', 'niệm', 'công', 'thức', 'thực', 'hiện', 'trình', 'bày']);
    const words = raw
      .replace(/[^0-9a-zA-ZÀ-ỹ\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3 && !stopWords.has(w));
    if (words.length === 0) return 0;
    const uniq = Array.from(new Set(words));
    const qText = `${q.content || ''} ${q.solution || ''}`.toLowerCase();
    let score = 0;
    uniq.forEach(w => {
      if (qText.includes(w)) score++;
    });
    return score;
  }

  function tfLevelDistance(q, requiredLevels) {
    const rCnt = { biet: 0, hieu: 0, vd: 0 };
    (requiredLevels || []).forEach(lv => {
      if (rCnt[lv] !== undefined) rCnt[lv]++;
    });
    const qCnt = { biet: 0, hieu: 0, vd: 0 };
    ((q && q.tfItems) || []).forEach(it => {
      const lv = (it && it.level) || 'hieu';
      if (qCnt[lv] !== undefined) qCnt[lv]++;
    });
    const dist = Math.abs(qCnt.biet - rCnt.biet) + Math.abs(qCnt.hieu - rCnt.hieu) + Math.abs(qCnt.vd - rCnt.vd);
    const qUniqueLevels = ['biet', 'hieu', 'vd'].filter(l => qCnt[l] > 0).length;
    const rUniqueLevels = ['biet', 'hieu', 'vd'].filter(l => rCnt[l] > 0).length;
    return { dist, qUniqueLevels, rUniqueLevels };
  }

  function pickTopScored(candidates, scoreFn, tieBand) {
    if (!candidates || candidates.length === 0) return null;
    const band = Math.max(0, Number(tieBand) || 0);
    const scored = candidates.map(c => ({ c, sc: scoreFn(c) }));
    let bestScore = -Infinity;
    scored.forEach(item => {
      if (item.sc > bestScore) bestScore = item.sc;
    });
    const topList = scored.filter(item => item.sc >= bestScore - band).map(item => item.c);
    return topList[Math.floor(Math.random() * topList.length)] || null;
  }

  function pickBestSimpleCandidate(pool, type, slot, usedIds, preferAvoidIds) {
    const candidates = pool.filter(q =>
      q.type === type && !usedIds.has(q.id) && q.unitId === slot.unitId && q.level === slot.level && isCleanQuestion(q)
    );
    const hasPreferAvoid = preferAvoidIds && preferAvoidIds.size > 0;
    return pickTopScored(candidates, (q) => {
      let sc = 0;
      if (slot.competency && q.competency === slot.competency) sc += 100;
      sc += Math.min(36, yccdOverlapScore(slot.yccd, q) * 12);
      if (type === 'essay' && slot.essayTargetPoint > 0 && Array.isArray(q.rubric) && q.rubric.length > 0) {
        const sumPts = q.rubric.reduce((s, r) => s + (Number(r.point) || 0), 0);
        if (Math.abs(sumPts - slot.essayTargetPoint) <= 0.05) sc += 30;
      }
      // Khi sinh lại đề mới: ưu tiên bốc câu khác với lần bốc trước (phạt mềm -45đ; vẫn lấy lại nếu kho không còn câu khác)
      if (hasPreferAvoid && preferAvoidIds.has(q.id)) sc -= 45;
      return sc;
    }, 12);
  }

  function pickBestTfCandidate(pool, group, usedIds, preferAvoidIds) {
    const unitArr = Array.from(group.unitIds || []);
    const reqLevels = group.tfLevels || group.items.map(i => i.level);
    const reqComps = group.tfCompetencies || [];
    const reqYccd = (group.yccdList || []).join(' ');
    const hasPreferAvoid = preferAvoidIds && preferAvoidIds.size > 0;

    const candidates = pool.filter(q => {
      if (q.type !== 'tf' || usedIds.has(q.id) || !unitArr.includes(q.unitId) || !isCleanQuestion(q)) return false;
      const lvInfo = tfLevelDistance(q, reqLevels);
      // Nếu Ma trận phân tầng nhiều mức độ (>= 2 mức) thì tránh bốc câu Đ/S bị dồn cả 4 ý vào 1 mức
      if (lvInfo.rUniqueLevels >= 2 && lvInfo.qUniqueLevels === 1 && lvInfo.dist > 2) return false;
      return true;
    });

    return pickTopScored(candidates, (q) => {
      let sc = 0;
      const lvInfo = tfLevelDistance(q, reqLevels);
      if (lvInfo.dist === 0) sc += 150;
      else if (lvInfo.dist <= 2) sc += 60;
      if (reqComps.length > 0 && reqComps.includes(q.competency)) sc += 40;
      sc += Math.min(30, yccdOverlapScore(reqYccd, q) * 10);
      if (hasPreferAvoid && preferAvoidIds.has(q.id)) sc -= 45;
      return sc;
    }, 10);
  }

  function normalizeExamSet(examSet) {
    return examSet === 'backup' ? 'backup' : 'official';
  }

  function ensureAssignedShape(obj) {
    return {
      mcq: Array.isArray(obj && obj.mcq) ? obj.mcq : [],
      tf: Array.isArray(obj && obj.tf) ? obj.tf : [],
      short: Array.isArray(obj && obj.short) ? obj.short : [],
      essay: Array.isArray(obj && obj.essay) ? obj.essay : []
    };
  }

  function getAssignedObj(profile, examSet) {
    const key = normalizeExamSet(examSet);
    if (!profile) return { mcq: [], tf: [], short: [], essay: [] };
    if (key === 'backup') {
      if (!profile.backupAssignedQuestions) {
        profile.backupAssignedQuestions = { mcq: [], tf: [], short: [], essay: [] };
      }
      return ensureAssignedShape(profile.backupAssignedQuestions);
    }
    if (!profile.assignedQuestions) {
      profile.assignedQuestions = { mcq: [], tf: [], short: [], essay: [] };
    }
    return ensureAssignedShape(profile.assignedQuestions);
  }

  function setAssignedObj(profile, examSet, obj) {
    const key = normalizeExamSet(examSet);
    const clean = ensureAssignedShape(obj);
    if (key === 'backup') profile.backupAssignedQuestions = clean;
    else profile.assignedQuestions = clean;
  }

  function getVariantsArr(profile, examSet) {
    const key = normalizeExamSet(examSet);
    if (!profile) return [];
    if (key === 'backup') return Array.isArray(profile.backupMixedVariants) ? profile.backupMixedVariants : [];
    return Array.isArray(profile.mixedVariants) ? profile.mixedVariants : [];
  }

  function setVariantsArr(profile, examSet, arr) {
    const key = normalizeExamSet(examSet);
    const clean = Array.isArray(arr) ? arr : [];
    if (key === 'backup') profile.backupMixedVariants = clean;
    else profile.mixedVariants = clean;
  }

  function getOtherAssignedIdSet(profile, examSet) {
    const otherKey = normalizeExamSet(examSet) === 'backup' ? 'official' : 'backup';
    const other = getAssignedObj(profile, otherKey);
    const set = new Set();
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      (other[t] || []).forEach(id => { if (id) set.add(id); });
    });
    return set;
  }

  function getSetOverlapIds(profile) {
    const off = getAssignedObj(profile, 'official');
    const bak = getAssignedObj(profile, 'backup');
    const offSet = new Set();
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      (off[t] || []).forEach(id => { if (id) offSet.add(id); });
    });
    const dup = [];
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      (bak[t] || []).forEach(id => {
        if (id && offSet.has(id) && !dup.includes(id)) dup.push(id);
      });
    });
    return dup;
  }

  function isRecentlyUsedQuestion(q, months) {
    const m = Number(months);
    if (!q || !m || m <= 0) return false;
    const cutoff = Date.now() - m * 30.5 * 24 * 3600 * 1000;
    if (typeof q.lastUsedAt === 'number' && q.lastUsedAt >= cutoff) return true;
    if (Array.isArray(q.usageHistory) && q.usageHistory.length > 0) {
      return q.usageHistory.some(h => h && Number(h.usedAt) >= cutoff);
    }
    return false;
  }

  // Bốc câu hỏi tự động từ Ngân hàng khớp chặt Ma trận (bài học, mức độ, phân tầng Đ/S) và Đặc tả (năng lực, YCCĐ)
  function autoPickFromBank(profile, bank, opts) {
    const o = opts || {};
    const setKey = normalizeExamSet(o.examSet);
    const avoidOtherSet = o.avoidOtherSet !== undefined ? Boolean(o.avoidOtherSet) : true;
    const approvedOnly = Boolean(o.approvedOnly);
    const avoidUsedMonths = Number(o.avoidUsedMonths || 0);
    const preferFresh = o.preferFresh !== false;
    const reqs = getMatrixRequirements(profile);
    const subject = profile.meta.subject;
    const grade = Number(profile.meta.grade);
    const allBank = Array.isArray(bank) ? bank : [];
    const bankById = new Map(allBank.map(q => [q.id, q]));
    let pool = allBank.filter(q => q && q.subject === subject && Number(q.grade) === grade);
    let filteredDraftCount = 0;
    if (approvedOnly) {
      const beforeLen = pool.length;
      pool = pool.filter(q => (q.approvalStatus || 'approved') === 'approved');
      filteredDraftCount = beforeLen - pool.length;
    }
    let skippedRecentCount = 0;
    if (avoidUsedMonths > 0) {
      const freshPool = pool.filter(q => !isRecentlyUsedQuestion(q, avoidUsedMonths));
      skippedRecentCount = pool.length - freshPool.length;
      pool = freshPool;
    }

    const prevSame = getAssignedObj(profile, setKey);
    const preferAvoidIds = new Set();
    if (o.preferAvoidIds && typeof o.preferAvoidIds.forEach === 'function') {
      o.preferAvoidIds.forEach(id => { if (id) preferAvoidIds.add(id); });
    } else if (preferFresh) {
      ['mcq', 'tf', 'short', 'essay'].forEach(t => {
        (prevSame[t] || []).forEach(id => { if (id) preferAvoidIds.add(id); });
      });
    }

    const usedIds = new Set();
    if (o.avoidIds && typeof o.avoidIds.forEach === 'function') {
      o.avoidIds.forEach(id => { if (id) usedIds.add(id); });
    }
    if (avoidOtherSet) {
      getOtherAssignedIdSet(profile, setKey).forEach(id => usedIds.add(id));
    }
    const otherKey = setKey === 'backup' ? 'official' : 'backup';
    const otherAssigned = getAssignedObj(profile, otherKey);

    const assigned = { mcq: [], tf: [], short: [], essay: [] };
    const missing = [];
    let pickedCount = 0;
    let exactCompCount = 0;
    let exactTfLevelCount = 0;

    // 1. NLC, Trả lời ngắn, Tự luận: bốc câu sạch khớp ĐÚNG đơn vị kiến thức, mức độ, ưu tiên mã năng lực & YCCĐ
    ['mcq', 'short', 'essay'].forEach(type => {
      reqs[type].forEach((slot, idx) => {
        const picked = pickBestSimpleCandidate(pool, type, slot, usedIds, preferAvoidIds);
        if (picked) {
          usedIds.add(picked.id);
          assigned[type].push(picked.id);
          pickedCount++;
          if (!slot.competency || picked.competency === slot.competency) exactCompCount++;
        } else {
          assigned[type].push(null);
          const otherQ = (otherAssigned[type] || [])[idx] ? bankById.get(otherAssigned[type][idx]) : null;
          missing.push({
            type,
            slotIdx: idx,
            number: slot.number,
            unitId: slot.unitId,
            chapterId: slot.chapterId,
            unitName: slot.unitName,
            level: slot.level,
            competency: slot.competency,
            yccd: slot.yccd || '',
            avoidContent: otherQ ? otherQ.content : ''
          });
        }
      });
    });

    // 2. Đúng - Sai: khớp đơn vị kiến thức, phân tầng mức độ 4 ý, ưu tiên năng lực & YCCĐ
    reqs.tf.forEach((group, idx) => {
      const unitArr = Array.from(group.unitIds);
      const chapArr = Array.from(group.chapterIds);
      const uNameArr = Array.from(group.unitNames || []);
      const picked = pickBestTfCandidate(pool, group, usedIds, preferAvoidIds);
      if (picked) {
        usedIds.add(picked.id);
        assigned.tf.push(picked.id);
        pickedCount++;
        const lvInfo = tfLevelDistance(picked, group.tfLevels);
        if (lvInfo.dist === 0) exactTfLevelCount++;
        if (group.tfCompetencies.length === 0 || group.tfCompetencies.includes(picked.competency)) exactCompCount++;
      } else {
        assigned.tf.push(null);
        const otherQ = (otherAssigned.tf || [])[idx] ? bankById.get(otherAssigned.tf[idx]) : null;
        missing.push({
          type: 'tf',
          slotIdx: idx,
          number: group.number,
          unitId: unitArr[0],
          chapterId: chapArr[0],
          unitName: uNameArr.join(' · ') || ('Câu Đúng–Sai số ' + group.number),
          level: (group.items[0] && group.items[0].level) || 'hieu',
          competency: (group.items[0] && group.items[0].competency) || '',
          tfLevels: group.items.map(i => i.level),
          avoidContent: otherQ ? otherQ.content : ''
        });
      }
    });

    let changedCount = 0;
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      const prevArr = prevSame[t] || [];
      (assigned[t] || []).forEach((id, i) => {
        if (id !== (prevArr[i] || null)) changedCount++;
      });
    });

    setAssignedObj(profile, setKey, assigned);
    setVariantsArr(profile, setKey, []);
    if (setKey === 'official' && ExamApp.Store && typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
      ExamApp.Store.syncSpecWithMatrixAndExam(profile);
    }
    const totalSlots = reqs.mcq.length + reqs.tf.length + reqs.short.length + reqs.essay.length;
    return {
      examSet: setKey,
      assigned,
      missing,
      stats: {
        totalSlots,
        pickedCount,
        missingCount: missing.length,
        changedCount,
        exactCompCount,
        exactTfLevelCount,
        filteredDraftCount,
        skippedRecentCount
      }
    };
  }

  // Bốc đồng thời cả 2 đề gốc (Chính thức + Dự phòng) cùng Ma trận – Đặc tả, bảo đảm không trùng câu hỏi & luôn đổi mới khi sinh lại
  function autoPickBothSets(profile, bank, opts) {
    const o = opts || {};
    const preferFresh = o.preferFresh !== false;
    const prevOffIds = new Set();
    const prevBakIds = new Set();
    if (preferFresh) {
      const curOff = getAssignedObj(profile, 'official');
      const curBak = getAssignedObj(profile, 'backup');
      ['mcq', 'tf', 'short', 'essay'].forEach(t => {
        (curOff[t] || []).forEach(id => { if (id) prevOffIds.add(id); });
        (curBak[t] || []).forEach(id => { if (id) prevBakIds.add(id); });
      });
    }
    const official = autoPickFromBank(profile, bank, Object.assign({}, o, {
      examSet: 'official',
      avoidOtherSet: false,
      preferFresh,
      preferAvoidIds: prevOffIds
    }));
    const backup = autoPickFromBank(profile, bank, Object.assign({}, o, {
      examSet: 'backup',
      avoidOtherSet: true,
      preferFresh,
      preferAvoidIds: prevBakIds
    }));
    return { official, backup };
  }

  // Đồng bộ Đề gốc khớp Ma trận hiện tại: giữ câu hợp lệ (không trùng), gỡ câu thừa/lỗi, bốc bù câu thiếu khớp Ma trận – Đặc tả
  function syncAssignedWithMatrix(profile, bank, opts) {
    const o = opts || {};
    const setKey = normalizeExamSet(o.examSet);
    const strictMatchUnitLevel = Boolean(o.strictMatchUnitLevel);
    const reqs = getMatrixRequirements(profile);
    const subject = profile.meta.subject;
    const grade = Number(profile.meta.grade);
    const allBank = Array.isArray(bank) ? bank : [];
    const bankMap = new Map(allBank.map(q => [q.id, q]));
    const pool = allBank.filter(q => q && q.subject === subject && Number(q.grade) === grade);

    const prevAssigned = getAssignedObj(profile, setKey);
    const newAssigned = { mcq: [], tf: [], short: [], essay: [] };
    const usedIds = new Set();
    if (setKey === 'backup' || o.avoidOtherSet) {
      getOtherAssignedIdSet(profile, setKey).forEach(id => usedIds.add(id));
    }
    const missing = [];
    let kept = 0;
    let picked = 0;
    let removed = 0;

    // Bước A: Giữ câu hợp lệ đang gán theo slot
    ['mcq', 'short', 'essay'].forEach(type => {
      const prevArr = Array.isArray(prevAssigned[type]) ? prevAssigned[type] : [];
      if (prevArr.length > reqs[type].length) {
        removed += (prevArr.length - reqs[type].length);
      }
      reqs[type].forEach((slot, idx) => {
        const curId = prevArr[idx];
        const q = curId ? bankMap.get(curId) : null;
        const unitMatch = !strictMatchUnitLevel || (q && q.unitId === slot.unitId && q.level === slot.level);
        if (q && q.type === type && !usedIds.has(q.id) && unitMatch) {
          newAssigned[type].push(q.id);
          usedIds.add(q.id);
          kept++;
        } else {
          if (curId) removed++;
          newAssigned[type].push(null);
        }
      });
    });

    const prevTf = Array.isArray(prevAssigned.tf) ? prevAssigned.tf : [];
    if (prevTf.length > reqs.tf.length) {
      removed += (prevTf.length - reqs.tf.length);
    }
    reqs.tf.forEach((group, idx) => {
      const curId = prevTf[idx];
      const q = curId ? bankMap.get(curId) : null;
      const unitMatch = !strictMatchUnitLevel || (q && group.unitIds.has(q.unitId));
      if (q && q.type === 'tf' && !usedIds.has(q.id) && unitMatch) {
        newAssigned.tf.push(q.id);
        usedIds.add(q.id);
        kept++;
      } else {
        if (curId) removed++;
        newAssigned.tf.push(null);
      }
    });

    // Bước B: Bốc bù các slot còn null từ Ngân hàng (khớp chặt Ma trận – Đặc tả)
    ['mcq', 'short', 'essay'].forEach(type => {
      reqs[type].forEach((slot, idx) => {
        if (newAssigned[type][idx]) return;
        const pickedQ = pickBestSimpleCandidate(pool, type, slot, usedIds);
        if (pickedQ) {
          usedIds.add(pickedQ.id);
          newAssigned[type][idx] = pickedQ.id;
          picked++;
        } else {
          missing.push({
            type,
            slotIdx: idx,
            number: slot.number,
            unitId: slot.unitId,
            chapterId: slot.chapterId,
            unitName: slot.unitName,
            level: slot.level,
            competency: slot.competency,
            yccd: slot.yccd || ''
          });
        }
      });
    });

    reqs.tf.forEach((group, idx) => {
      if (newAssigned.tf[idx]) return;
      const unitArr = Array.from(group.unitIds);
      const chapArr = Array.from(group.chapterIds);
      const uNameArr = Array.from(group.unitNames || []);
      const pickedQ = pickBestTfCandidate(pool, group, usedIds);
      if (pickedQ) {
        usedIds.add(pickedQ.id);
        newAssigned.tf[idx] = pickedQ.id;
        picked++;
      } else {
        missing.push({
          type: 'tf',
          slotIdx: idx,
          number: group.number,
          unitId: unitArr[0],
          chapterId: chapArr[0],
          unitName: uNameArr.join(' · ') || ('Câu Đúng–Sai số ' + group.number),
          level: (group.items[0] && group.items[0].level) || 'hieu',
          competency: (group.items[0] && group.items[0].competency) || '',
          tfLevels: group.items.map(i => i.level)
        });
      }
    });

    setAssignedObj(profile, setKey, newAssigned);
    if (setKey === 'official' && ExamApp.Store && typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
      ExamApp.Store.syncSpecWithMatrixAndExam(profile);
    }
    return { examSet: setKey, assigned: newAssigned, missing, kept, picked, removed };
  }

  function findMissingSlots(profile, bank, examSet) {
    const setKey = normalizeExamSet(examSet);
    const reqs = getMatrixRequirements(profile);
    const assigned = getAssignedObj(profile, setKey);
    const otherAssigned = getAssignedObj(profile, setKey === 'backup' ? 'official' : 'backup');
    const bankById = new Map((bank || []).map(q => [q.id, q]));
    const missing = [];

    ['mcq', 'short', 'essay'].forEach(type => {
      reqs[type].forEach((slot, idx) => {
        const qid = (assigned[type] || [])[idx];
        if (!qid || !bankById.has(qid)) {
          const otherQ = (otherAssigned[type] || [])[idx] ? bankById.get(otherAssigned[type][idx]) : null;
          missing.push({
            type,
            slotIdx: idx,
            number: slot.number,
            unitId: slot.unitId,
            chapterId: slot.chapterId,
            unitName: slot.unitName,
            level: slot.level,
            competency: slot.competency,
            yccd: slot.yccd || '',
            avoidContent: otherQ ? otherQ.content : ''
          });
        }
      });
    });

    reqs.tf.forEach((group, idx) => {
      const qid = (assigned.tf || [])[idx];
      if (!qid || !bankById.has(qid)) {
        const unitArr = Array.from(group.unitIds);
        const chapArr = Array.from(group.chapterIds);
        const uNameArr = Array.from(group.unitNames || []);
        const otherQ = (otherAssigned.tf || [])[idx] ? bankById.get(otherAssigned.tf[idx]) : null;
        missing.push({
          type: 'tf',
          slotIdx: idx,
          number: group.number,
          unitId: unitArr[0],
          chapterId: chapArr[0],
          unitName: uNameArr.join(' · ') || ('Câu Đúng–Sai số ' + group.number),
          level: (group.items[0] && group.items[0].level) || 'hieu',
          competency: (group.items[0] && group.items[0].competency) || '',
          tfLevels: group.items.map(i => i.level),
          avoidContent: otherQ ? otherQ.content : ''
        });
      }
    });

    return missing;
  }

  // Tạo bản sao sâu danh sách câu hỏi gốc của đề để render hoặc trộn
  function resolveOriginalExamData(profile, bank, examSet) {
    const setKey = normalizeExamSet(examSet);
    const lookup = new Map((bank || []).map(q => [q.id, q]));
    const a = getAssignedObj(profile, setKey);
    return {
      code: setKey === 'backup' ? 'GỐC-DP' : 'GỐC',
      examSet: setKey,
      mcq: (a.mcq || []).map(id => lookup.get(id)).filter(Boolean).map(q => ExamApp.Store.clone(q)),
      tf: (a.tf || []).map(id => lookup.get(id)).filter(Boolean).map(q => ExamApp.Store.clone(q)),
      short: (a.short || []).map(id => lookup.get(id)).filter(Boolean).map(q => ExamApp.Store.clone(q)),
      essay: (a.essay || []).map(id => lookup.get(id)).filter(Boolean).map(q => ExamApp.Store.clone(q))
    };
  }

  function getDefaultCodes(profile, examSet) {
    const g = Number((profile && profile.meta && profile.meta.grade) || 10);
    const prefix = String(g).padStart(2, '0');
    if (normalizeExamSet(examSet) === 'backup') {
      return [`${prefix}05`, `${prefix}06`, `${prefix}07`, `${prefix}08`];
    }
    return [`${prefix}01`, `${prefix}02`, `${prefix}03`, `${prefix}04`];
  }

  // Trộn nhiều mã đề chuẩn 4 phần CV 7991 (hỗ trợ trộn riêng Đề chính thức hoặc Đề dự phòng)
  function hasPositionalMcqOption(opts) {
    return (opts || []).some(txt =>
      /\b(?:cả\s+[A-D]\s*(?:,|và|với)\s*[A-D]|tất cả\s+(?:các|những)?\s*(?:phương án|đáp án|ý)\s*trên|câu\s+[A-D]\s*(?:và|&)\s*[A-D]|both\s+\(?[A-D]\)?\s*(?:and|&)\s*\(?[A-D]\)?|all\s+of\s+the\s+above|none\s+of\s+the\s+above|\(?[A-D]\)?\s+and\s+\(?[A-D]\)?\s+are\s+correct)\b/i.test(String(txt || ''))
    );
  }

  function hasPositionalTfItem(tfItems) {
    return (tfItems || []).some(it =>
      /\b(?:từ\s+(?:ý|câu|phần|kết\s*quả)\s+[a-d]|cả\s+[a-d]\)\s*(?:,|và)\s*[a-d]\)|theo\s+(?:ý|câu)\s+[a-d]|các\s+(?:ý|mệnh\s*đề)\s+trên|from\s+(?:statement|part)\s+[a-d])\b/i.test(String((it && it.text) || ''))
    );
  }

  function stripOptionLetterPrefix(txt) {
    return String(txt || '').replace(/^\s*(?:[A-Da-d][\.\):]\s+)/, '').trim();
  }

  function syncMcqSolutionLetter(solution, oldLetter, newLetter) {
    const s = String(solution || '');
    const oldL = String(oldLetter || '').trim().toUpperCase();
    const newL = String(newLetter || '').trim().toUpperCase();
    if (!s || !oldL || !newL || oldL === newL) return s;
    return s.replace(
      /(^|[\s.,;:(\-–—→⇒])((?:chọn|đáp\s*án(?:\s*đúng)?(?:\s*là)?|phương\s*án(?:\s*đúng)?(?:\s*là)?|choose|correct\s+answer(?:\s+is)?|answer(?:\s+is)?|key)\s*(?:đáp\s*án\s*|phương\s*án\s*)?:?\s*)([A-D])(?=$|[\s.,;:)\!\?])/gi,
      (full, pfx, label, ltr) => (ltr.toUpperCase() === oldL ? `${pfx}${label}${newL}` : full)
    );
  }

  function remapTfSolutionLetters(solution, oldToNewMap) {
    const s = String(solution || '');
    if (!s || !oldToNewMap) return s;
    const changed = Object.keys(oldToNewMap).some(k => oldToNewMap[k] && oldToNewMap[k] !== k);
    if (!changed) return s;
    return s.replace(/(^|[\n\r.;:\s(\[])([a-d])(\))/gi, (full, pfx, ltr, cl) => {
      const mapped = oldToNewMap[ltr.toLowerCase()];
      if (!mapped) return full;
      const out = ltr === ltr.toUpperCase() ? mapped.toUpperCase() : mapped;
      return `${pfx}${out}${cl}`;
    });
  }

  function shuffleWithPassageGroups(arr) {
    const blocks = [];
    const groupMap = new Map();
    (arr || []).forEach(q => {
      const pg = q && String(q.passageGroup || '').trim();
      if (pg) {
        if (!groupMap.has(pg)) {
          const blk = [];
          groupMap.set(pg, blk);
          blocks.push(blk);
        }
        groupMap.get(pg).push(q);
      } else {
        blocks.push([q]);
      }
    });
    return shuffleArray(blocks).reduce((acc, blk) => acc.concat(blk), []);
  }

  function generateVariants(profile, bank, opts) {
    const setKey = normalizeExamSet(opts && opts.examSet);
    const savedPrevOpts = setKey === 'backup' ? profile._backupLastMixOptions : profile._lastMixOptions;
    const options = Object.assign({
      examSet: setKey,
      codes: getDefaultCodes(profile, setKey),
      shuffleMcqOrder: true,
      shuffleMcqOptions: true,
      shuffleTfOrder: true,
      shuffleTfStatements: false,
      shuffleShortOrder: true,
      shuffleEssayOrder: false
    }, savedPrevOpts || {}, opts || {});

    const orig = resolveOriginalExamData(profile, bank, setKey);
    const variants = [];

    options.codes.forEach(code => {
      const cleanCode = String(code).trim();
      if (!cleanCode) return;

      // 1. Trộn NLC (giữ liền khối các chùm câu hỏi chung ngữ liệu passageGroup)
      let mcqList = orig.mcq.map(q => ExamApp.Store.clone(q));
      if (options.shuffleMcqOrder) mcqList = shuffleWithPassageGroups(mcqList);
      mcqList = mcqList.map(q => {
        const optsArr = (q.options || []).map(stripOptionLetterPrefix);
        q.options = optsArr;
        const letters = ['A', 'B', 'C', 'D'];
        const oldAns = String(q.answer || 'A').trim().toUpperCase();
        const correctIdx = Math.max(0, letters.indexOf(oldAns));
        // Giữ nguyên thứ tự A–D nếu không bật trộn phương án hoặc câu có phương án phụ thuộc vị trí chữ cái
        if (!options.shuffleMcqOptions || hasPositionalMcqOption(optsArr)) {
          q._optOrder = optsArr.map((_, idx) => idx);
          q.answer = letters[correctIdx] || 'A';
          return q;
        }
        const tagged = optsArr.map((txt, idx) => ({ txt, origIdx: idx, isCorrect: idx === correctIdx }));
        const mixed = shuffleArray(tagged);
        const newCorrectIdx = mixed.findIndex(item => item.isCorrect);
        const newAns = letters[newCorrectIdx >= 0 ? newCorrectIdx : 0];
        q.options = mixed.map(item => item.txt);
        q._optOrder = mixed.map(item => item.origIdx);
        q.answer = newAns;
        if (q.solution) q.solution = syncMcqSolutionLetter(q.solution, oldAns, newAns);
        return q;
      });

      // 2. Trộn Đúng - Sai (bảo vệ các câu có ý phụ thuộc thứ tự a/b/c/d)
      let tfList = orig.tf.map(q => ExamApp.Store.clone(q));
      if (options.shuffleTfOrder) tfList = shuffleWithPassageGroups(tfList);
      tfList = tfList.map(q => {
        if (Array.isArray(q.tfItems)) {
          if (!options.shuffleTfStatements || hasPositionalTfItem(q.tfItems)) {
            q._tfOrder = q.tfItems.map((_, idx) => idx);
            return q;
          }
          const subLetters = ['a', 'b', 'c', 'd'];
          const tagged = q.tfItems.map((it, idx) => ({ it, origIdx: idx, oldL: subLetters[idx] || '' }));
          const mixed = shuffleArray(tagged);
          const map = {};
          mixed.forEach((entry, newIdx) => {
            if (entry.oldL && subLetters[newIdx]) map[entry.oldL] = subLetters[newIdx];
          });
          q.tfItems = mixed.map(entry => entry.it);
          q._tfOrder = mixed.map(entry => entry.origIdx);
          if (q.solution) q.solution = remapTfSolutionLetters(q.solution, map);
        }
        return q;
      });

      // 3. Trộn Trả lời ngắn
      let shortList = orig.short.map(q => ExamApp.Store.clone(q));
      if (options.shuffleShortOrder) shortList = shuffleWithPassageGroups(shortList);

      // 4. Tự luận
      let essayList = orig.essay.map(q => ExamApp.Store.clone(q));
      if (options.shuffleEssayOrder) essayList = shuffleWithPassageGroups(essayList);

      variants.push({
        code: cleanCode,
        examSet: setKey,
        mcq: mcqList,
        tf: tfList,
        short: shortList,
        essay: essayList
      });
    });

    setVariantsArr(profile, setKey, variants);
    const savedOptsCopy = {
      codes: options.codes.slice(),
      shuffleMcqOrder: Boolean(options.shuffleMcqOrder),
      shuffleMcqOptions: Boolean(options.shuffleMcqOptions),
      shuffleTfOrder: Boolean(options.shuffleTfOrder),
      shuffleTfStatements: Boolean(options.shuffleTfStatements),
      shuffleShortOrder: Boolean(options.shuffleShortOrder),
      shuffleEssayOrder: Boolean(options.shuffleEssayOrder)
    };
    if (setKey === 'backup') {
      profile._backupLastMixOptions = savedOptsCopy;
      profile._backupVariantsStale = false;
      profile._backupVariantsStaleReason = '';
    } else {
      profile._lastMixOptions = savedOptsCopy;
      profile._variantsStale = false;
      profile._variantsStaleReason = '';
    }
    ExamApp.Store.save();
    return variants;
  }

  // Bảo đảm mã đề trộn luôn mới nhất & khớp 100% với Đề gốc trước khi xuất Word / PDF / Excel
  function ensureFreshVariants(profile, bank, examSet, opts) {
    const setKey = normalizeExamSet(examSet);
    const o = opts || {};
    const curVars = getVariantsArr(profile, setKey);
    const isStale = setKey === 'backup' ? Boolean(profile && profile._backupVariantsStale) : Boolean(profile && profile._variantsStale);
    const orig = resolveOriginalExamData(profile, bank, setKey);
    const origTotal = orig.mcq.length + orig.tf.length + orig.short.length + orig.essay.length;
    if (origTotal === 0) return [];

    // Kiểm tra xem bộ mã đề hiện có có bị lệch số câu so với Đề gốc không
    const countMismatch = curVars.length > 0 && curVars.some(v =>
      !v
      || (v.mcq || []).length !== orig.mcq.length
      || (v.tf || []).length !== orig.tf.length
      || (v.short || []).length !== orig.short.length
      || (v.essay || []).length !== orig.essay.length
    );

    if ((curVars.length === 0 && o.autoGenerateIfEmpty) || (curVars.length > 0 && (isStale || countMismatch))) {
      const codes = curVars.length > 0
        ? curVars.map(v => v.code).filter(Boolean)
        : getDefaultCodes(profile, setKey);
      return generateVariants(profile, bank, { examSet: setKey, codes });
    }
    return curVars;
  }

  ExamApp.Mixer = {
    normalizeExamSet,
    getAssignedObj,
    setAssignedObj,
    getVariantsArr,
    setVariantsArr,
    getOtherAssignedIdSet,
    getSetOverlapIds,
    getDefaultCodes,
    getMatrixRequirements,
    findMissingSlots,
    autoPickFromBank,
    autoPickBothSets,
    syncAssignedWithMatrix,
    resolveOriginalExamData,
    hasPositionalMcqOption,
    hasPositionalTfItem,
    syncMcqSolutionLetter,
    remapTfSolutionLetters,
    shuffleWithPassageGroups,
    generateVariants,
    ensureFreshVariants
  };
})();
