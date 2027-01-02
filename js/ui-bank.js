window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let filters = { subject: 'all', grade: 'all', chapter: 'all', unit: 'all', type: 'all', level: 'all', source: 'all', usage: 'all', quick: 'all', search: '' };
  let viewMode = 'cards'; // 'cards' | 'table'
  let sortMode = 'default'; // 'default' | 'grade_unit' | 'level_asc' | 'level_desc' | 'unused_first' | 'needs_fix'
  let showAnswers = true;
  let quickImportOpen = false;
  let advFiltersOpen = false;
  let selectedIds = new Set();
  let page = 1;
  let pageSize = 25;

  function getStarredSet() {
    try {
      const st = ExamApp.Store && typeof ExamApp.Store.getState === 'function' ? ExamApp.Store.getState() : null;
      const arr = (st && st.settings && Array.isArray(st.settings.starredQuestionIds)) ? st.settings.starredQuestionIds : [];
      return new Set(arr);
    } catch (e) {
      return new Set();
    }
  }

  function toggleStarQuestion(qid) {
    if (!qid) return false;
    const st = ExamApp.Store.getState();
    st.settings = st.settings || {};
    const set = new Set(Array.isArray(st.settings.starredQuestionIds) ? st.settings.starredQuestionIds : []);
    let starred = false;
    if (set.has(qid)) {
      set.delete(qid);
      starred = false;
    } else {
      set.add(qid);
      starred = true;
    }
    st.settings.starredQuestionIds = Array.from(set);
    ExamApp.Store.save();
    return starred;
  }

  function assignQuestionsToActiveExam(questions) {
    const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
    if (list.length === 0) return { added: 0, skipped: 0, messages: [] };
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile || !ExamApp.Mixer || typeof ExamApp.Mixer.getMatrixRequirements !== 'function') {
      ExamApp.App.showToast('Chưa có hồ sơ đề đang mở để đưa câu hỏi vào.', 'warn');
      return { added: 0, skipped: list.length, messages: [] };
    }
    const reqs = ExamApp.Mixer.getMatrixRequirements(profile);
    const assigned = ExamApp.Mixer.getAssignedObj(profile, 'official');
    const typeTitle = { mcq: 'Phần I (NLC)', tf: 'Phần II (Đ/S)', short: 'Phần III (TLN)', essay: 'Phần IV (TL)' };
    let added = 0;
    let alreadyIn = 0;
    let noSlot = 0;
    const placedLabels = [];

    list.forEach(q => {
      const t = q.type;
      const slots = Array.isArray(reqs[t]) ? reqs[t] : [];
      if (slots.length === 0) {
        noSlot++;
        return;
      }
      assigned[t] = Array.isArray(assigned[t]) ? assigned[t].slice() : [];
      while (assigned[t].length < slots.length) assigned[t].push(null);

      if (assigned[t].includes(q.id)) {
        alreadyIn++;
        return;
      }

      // Tìm vị trí trống khớp chặt Ma trận:
      // - Với Đ/S (tf): kiểm tra tập s.unitIds (Set) khớp bài học
      // - Với NLC/TLN/Tự luận: bắt buộc khớp đúng bài học & mức độ (tránh làm lệch Ma trận âm thầm)
      const findBestMatchingEmpty = () => {
        let bestIdx = -1;
        let bestScore = -1;
        for (let i = 0; i < slots.length; i++) {
          if (assigned[t][i]) continue;
          const s = slots[i] || {};
          if (t === 'tf') {
            const unitMatch = !s.unitIds || s.unitIds.size === 0 || (q.unitId && s.unitIds.has(q.unitId));
            if (!unitMatch) continue;
            const lvMatch = q.level && Array.isArray(s.tfLevels) && s.tfLevels.includes(q.level);
            const sc = (unitMatch ? 10 : 0) + (lvMatch ? 5 : 0);
            if (sc > bestScore) { bestScore = sc; bestIdx = i; }
          } else {
            const unitMatch = !s.unitId || (q.unitId && s.unitId === q.unitId);
            const lvMatch = !s.level || (q.level && s.level === q.level);
            if (!unitMatch || !lvMatch) continue;
            const sc = 15;
            if (sc > bestScore) { bestScore = sc; bestIdx = i; }
          }
        }
        return bestIdx;
      };

      const emptyIdx = findBestMatchingEmpty();
      if (emptyIdx >= 0) {
        assigned[t][emptyIdx] = q.id;
        added++;
        placedLabels.push(`Câu ${emptyIdx + 1} – ${typeTitle[t] || t}`);
      } else {
        noSlot++;
      }
    });

    if (added > 0) {
      ExamApp.Mixer.setAssignedObj(profile, 'official', assigned);
      ExamApp.Store.save();
      if (ExamApp.App && ExamApp.App.refreshHeader) ExamApp.App.refreshHeader();
      const previewTxt = placedLabels.length <= 2 ? ` (${placedLabels.join(', ')})` : '';
      const skipTxt = noSlot > 0 ? ` · Bỏ qua ${noSlot} câu không khớp ô trống bài học/mức độ trên Ma trận` : '';
      ExamApp.App.showToast(`🎯 Đã đưa +${added} câu khớp Ma trận vào Đề chính thức${previewTxt}${skipTxt}!`, 'success');
    } else if (alreadyIn > 0 && noSlot === 0) {
      ExamApp.App.showToast('Câu hỏi này đã có sẵn trong Đề chính thức đang soạn.', 'info');
    } else {
      ExamApp.App.showToast('Không còn ô trống nào trên Ma trận khớp đúng Bài học & Mức độ của câu này (mở Tab 4 nếu muốn thay trực tiếp tại từng vị trí).', 'warn');
    }
    return { added, alreadyIn, noSlot };
  }

  function renderSafeVisualHtml(q, maxHeightPx) {
    if (!q) return '';
    const mh = Number(maxHeightPx) || 220;
    const style = `max-height:${mh}px;max-width:100%;height:auto;`;
    const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
      ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
      : (q.svg || '');
    if (safeSvg) {
      if (ExamApp.CloudBank && typeof ExamApp.CloudBank.svgToSafeImgHtml === 'function') {
        const html = ExamApp.CloudBank.svgToSafeImgHtml(safeSvg, style);
        if (html) return html;
      }
      const s = String(safeSvg || '').trim();
      if (
        s.length <= 30000
        && /^\s*<svg[\s>][\s\S]*<\/svg>\s*$/i.test(s)
        && !/<\/svg[\s\S]*</i.test(s)
        && !/(<script|<foreignobject|<iframe|<object|<embed|<style|<form|<input|<button|<meta|<link|<base|<animate|<set|<use|<image|<feimage|<img|<video|<audio|<source|<track|<discard|<tref|<handler|<listener|<marquee|<details|<dialog|<frame|<frameset|<applet|<cursor|<font-face-uri|<altglyph|<mpath|<color-profile|<a[\s>/]|<[a-z0-9._-]+:|<\/[a-z0-9._-]+:|xmlns:|xlink:|xhtml|\bhref\b|\bsrc\s*=|\baction\s*=|\bformaction\s*=|\bposter\s*=|&#|data:|javascript:|vbscript:|\bon[a-z]+\s*=|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f])/i.test(s)
        && !/url\s*\(\s*("[^#]|"\s|[^#"\s)])/i.test(s.replace(/'/g, '"'))
      ) {
        const withNs = /\bxmlns\s*=/i.test(s) ? s : s.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
        return `<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}" alt="Hình minh họa" style="${style}" />`;
      }
    }
    if (q.imageDataUrl) {
      const url = String(q.imageDataUrl || '').trim();
      if (url.length >= 40 && url.length <= 150000 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(url)) {
        return `<img src="${url}" alt="Hình minh họa" style="${style}" />`;
      }
    }
    return '';
  }

  function getCurriculumChapters(subject, grade) {
    const subj = (subject && ExamApp.Presets.isValidSubject(subject)) ? subject : 'math';
    return ExamApp.Store.getCurriculumBySubjectGrade(subj, Number(grade));
  }

  const unitDisplayCache = new Map();
  let searchDebounceTimer = null;

  function getUnitDisplay(subject, grade, unitId) {
    if (!unitId) return { short: 'Chưa gắn bài', full: 'Chưa gắn đơn vị kiến thức', chapterName: '', unitName: '' };
    const cacheKey = `${subject || ''}|${grade || ''}|${unitId}`;
    const cached = unitDisplayCache.get(cacheKey);
    if (cached) return cached;

    const allSubjIds = ExamApp.Presets.SUBJECTS.map(s => s.id);
    const subjList = (subject && ExamApp.Presets.isValidSubject(subject)) ? [subject] : allSubjIds;
    const tryGrades = grade ? [Number(grade), 12, 11, 10, 9, 8, 7, 6] : [12, 11, 10, 9, 8, 7, 6];
    const seenG = new Set();
    for (const s of subjList) {
      for (const g of tryGrades) {
        const key = `${s}|${g}`;
        if (seenG.has(key)) continue;
        seenG.add(key);
        const chs = getCurriculumChapters(s, g);
        for (const ch of chs) {
          const u = (ch.units || []).find(item => item.id === unitId);
          if (u) {
            const shortName = u.name.length > 42 ? u.name.slice(0, 40) + '…' : u.name;
            const res = { short: shortName, full: `${ch.name} → ${u.name}`, chapterId: ch.id, chapterName: ch.name, unitName: u.name };
            unitDisplayCache.set(cacheKey, res);
            return res;
          }
        }
      }
    }
    const fallback = { short: unitId, full: unitId, chapterName: '', unitName: unitId };
    unitDisplayCache.set(cacheKey, fallback);
    return fallback;
  }

  function buildChapterOptionsForPair(subject, grade, selectedChapter, placeholderText) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const allSubjIds = ExamApp.Presets.SUBJECTS.map(s => s.id);
    const subjects = (subject && subject !== 'all') ? [subject] : allSubjIds;
    const grades = (grade && grade !== 'all') ? [Number(grade)] : [12, 11, 10, 9, 8, 7, 6];
    let html = placeholderText ? `<option value="${esc(placeholderText.val)}">${esc(placeholderText.text)}</option>` : '';
    subjects.forEach(s => {
      const sLbl = ExamApp.Presets.getSubjectShortName(s);
      grades.forEach(g => {
        const chs = getCurriculumChapters(s, g);
        const prefix = (subjects.length > 1 || grades.length > 1) ? `${sLbl} ${g} · ` : '';
        chs.forEach(ch => {
          const isSel = selectedChapter === ch.id;
          html += `<option value="${esc(ch.id)}" ${isSel ? 'selected' : ''}>${esc(prefix + ch.name)}</option>`;
        });
      });
    });
    return html;
  }

  function buildUnitOptionsForPair(subject, grade, selectedValue, placeholderText, chapterFilter) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const allSubjIds = ExamApp.Presets.SUBJECTS.map(s => s.id);
    const subjects = (subject && subject !== 'all') ? [subject] : allSubjIds;
    const grades = (grade && grade !== 'all') ? [Number(grade)] : [12, 11, 10, 9, 8, 7, 6];
    const chFilter = (chapterFilter && chapterFilter !== 'all') ? chapterFilter : null;
    let html = placeholderText ? `<option value="${placeholderText.val}">${esc(placeholderText.text)}</option>` : '';
    subjects.forEach(s => {
      const sLbl = ExamApp.Presets.getSubjectShortName(s);
      grades.forEach(g => {
        const chs = getCurriculumChapters(s, g);
        chs.forEach(ch => {
          if (chFilter && ch.id !== chFilter) return;
          const prefix = (subjects.length > 1 || grades.length > 1) ? `${sLbl} ${g} · ` : '';
          html += `<optgroup label="${esc(prefix + ch.name)}">`;
          (ch.units || []).forEach(u => {
            const optVal = placeholderText && placeholderText.valueMode === 'unitOnly' ? u.id : `${ch.id}|${u.id}`;
            const isSel = selectedValue === optVal || selectedValue === u.id;
            html += `<option value="${esc(optVal)}" ${isSel ? 'selected' : ''}>${esc(u.name)}</option>`;
          });
          html += `</optgroup>`;
        });
      });
    });
    return html;
  }

  function hasSuspectedQuestionIssue(q) {
    if (!q || typeof q !== 'object') return true;
    const content = String(q.content || '').trim();
    if (content.length < 8) return true;
    // 1. Nghi sai môn rõ rệt (chỉ gắn cờ khi câu KHÔNG có dấu hiệu của môn đang mang)
    if (ExamApp.GeminiAI && typeof ExamApp.GeminiAI.detectStrongSubjectSignal === 'function') {
      const sig = ExamApp.GeminiAI.detectStrongSubjectSignal(q);
      if (sig && sig.confident && (sig.currentSubjectScore || 0) === 0 && sig.subject !== q.subject) {
        return true;
      }
    }
    // 2. Lỗi cấu trúc / thiếu đáp án / cặp dấu $ lệch
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.validateQuestionStrictForSharedBank === 'function') {
      const v = ExamApp.CloudBank.validateQuestionStrictForSharedBank(q);
      if (!v.ok) return true;
    } else {
      const dollarStripped = content.replace(/\\\$/g, '').replace(/\$\$/g, '');
      if (((dollarStripped.match(/\$/g) || []).length % 2) !== 0) return true;
      if (q.type === 'mcq' && (!Array.isArray(q.options) || q.options.length !== 4 || !['A', 'B', 'C', 'D'].includes(String(q.answer || '').trim().toUpperCase()))) return true;
      if (q.type === 'short' && !String(q.answer || '').trim()) return true;
    }
    return false;
  }

  function filterBankQuestions(bank, f) {
    const flt = f || {};
    const qLower = String(flt.search || '').trim().toLowerCase();
    const starredSet = flt.quick === 'starred' ? getStarredSet() : null;
    const chMap = new Map();
    const resolveChId = (q) => {
      if (q.chapterId) return q.chapterId;
      if (!q.unitId) return '';
      const key = `${q.subject}|${q.grade}|${q.unitId}`;
      if (chMap.has(key)) return chMap.get(key);
      const info = getUnitDisplay(q.subject, q.grade, q.unitId);
      const cid = info.chapterId || '';
      chMap.set(key, cid);
      return cid;
    };
    const isSubjOk = (s) => (!ExamApp.CloudBank || typeof ExamApp.CloudBank.isSubjectAllowed !== 'function')
      ? true
      : ExamApp.CloudBank.isSubjectAllowed(s);
    const isGradeOk = (g) => (!ExamApp.CloudBank || typeof ExamApp.CloudBank.isGradeAllowed !== 'function')
      ? true
      : ExamApp.CloudBank.isGradeAllowed(g);
    const res = (bank || []).filter(q => {
      if (!isSubjOk(q.subject) || !isGradeOk(q.grade)) return false;
      if (flt.subject && flt.subject !== 'all' && q.subject !== flt.subject) return false;
      if (flt.grade && flt.grade !== 'all' && Number(q.grade) !== Number(flt.grade)) return false;
      if (flt.chapter && flt.chapter !== 'all' && resolveChId(q) !== flt.chapter) return false;
      if (flt.unit && flt.unit !== 'all' && q.unitId !== flt.unit) return false;
      if (flt.type && flt.type !== 'all' && q.type !== flt.type) return false;
      if (flt.level && flt.level !== 'all' && q.level !== flt.level) return false;
      const srcType = q._source === 'cloud' ? 'cloud' : (q._source === 'seed' ? 'seed' : 'local');
      if (flt.source && flt.source !== 'all' && srcType !== flt.source) return false;
      const isUsed = Boolean((Number(q.usedCount) || 0) > 0 || q.lastUsedLabel);
      if (flt.usage && flt.usage !== 'all') {
        if (flt.usage === 'used' && !isUsed) return false;
        if (flt.usage === 'unused' && isUsed) return false;
      }
      if (flt.quick && flt.quick !== 'all') {
        if (flt.quick === 'cloud' && srcType !== 'cloud') return false;
        if (flt.quick === 'unused' && isUsed) return false;
        if (flt.quick === 'unassigned' && q.unitId) return false;
        if (flt.quick === 'issues' && !hasSuspectedQuestionIssue(q)) return false;
        if (flt.quick === 'starred' && (!starredSet || !starredSet.has(q.id))) return false;
      }
      if (qLower) {
        const inContent = String(q.content || '').toLowerCase().includes(qLower);
        const inOpts = Array.isArray(q.options) && q.options.some(o => String(o || '').toLowerCase().includes(qLower));
        const inSol = String(q.solution || '').toLowerCase().includes(qLower);
        const inUnit = q.unitId && getUnitDisplay(q.subject, q.grade, q.unitId).full.toLowerCase().includes(qLower);
        if (!inContent && !inOpts && !inSol && !inUnit) return false;
      }
      return true;
    });

    if (sortMode === 'grade_unit') {
      const typeOrd = { mcq: 1, tf: 2, short: 3, essay: 4 };
      res.sort((a, b) => (Number(a.grade) - Number(b.grade)) || String(a.unitId || 'zzz').localeCompare(String(b.unitId || 'zzz')) || ((typeOrd[a.type] || 9) - (typeOrd[b.type] || 9)));
    } else if (sortMode === 'level_asc' || sortMode === 'level_desc') {
      const lvOrd = { biet: 1, hieu: 2, vd: 3 };
      const dir = sortMode === 'level_asc' ? 1 : -1;
      res.sort((a, b) => ((lvOrd[a.level] || 2) - (lvOrd[b.level] || 2)) * dir);
    } else if (sortMode === 'unused_first') {
      res.sort((a, b) => (Number(a.usedCount) || 0) - (Number(b.usedCount) || 0));
    } else if (sortMode === 'needs_fix') {
      const scoreFix = (q) => (q.unitId ? 1 : 0) + ((q.approvalStatus || 'approved') === 'draft' ? 0 : 1) + (q.solution ? 1 : 0);
      res.sort((a, b) => scoreFix(a) - scoreFix(b));
    }
    return res;
  }

  function normalizeQuestionTypeChange(q, newType) {
    if (!q || !newType) return;
    q.type = newType;
    if (newType === 'mcq') {
      if (!Array.isArray(q.options) || q.options.length < 4) q.options = ['', '', '', ''];
      if (!['A', 'B', 'C', 'D'].includes(String(q.answer || '').toUpperCase())) q.answer = 'A';
    } else if (newType === 'tf') {
      if (!Array.isArray(q.tfItems) || q.tfItems.length !== 4) {
        q.tfItems = [
          { text: 'Ý a)', correct: true, level: 'biet' },
          { text: 'Ý b)', correct: true, level: 'hieu' },
          { text: 'Ý c)', correct: false, level: 'hieu' },
          { text: 'Ý d)', correct: false, level: 'vd' }
        ];
      }
    } else if (newType === 'essay') {
      if (!Array.isArray(q.rubric) || q.rubric.length === 0) {
        q.rubric = [{ step: q.solution || 'Lời giải tự luận', point: 1.0 }];
      }
    }
  }

  function applyAiClassificationResults(questions, aiResults) {
    const byId = new Map((aiResults || []).map(r => [r.id, r]));
    let updated = 0;
    questions.forEach(q => {
      const hit = byId.get(q.id);
      if (!hit) return;
      let changed = false;
      const subjChanged = Boolean(hit.subject && ExamApp.Presets.isValidSubject(hit.subject) && q.subject !== hit.subject);
      if (subjChanged) {
        q.subject = hit.subject;
        changed = true;
      }
      if (hit.grade && Number(hit.grade) >= 6 && Number(hit.grade) <= 12 && Number(q.grade) !== Number(hit.grade)) {
        q.grade = Number(hit.grade);
        changed = true;
      }
      if (hit.type && ['mcq', 'tf', 'short', 'essay'].includes(hit.type) && q.type !== hit.type) {
        // Không bao giờ đổi sang mcq/tf nếu câu hiện tại không có sẵn 4 phương án / 4 mệnh đề hợp lệ (tránh làm hỏng dữ liệu & bị Firestore từ chối cập nhật)
        const canSwitchToMcq = hit.type === 'mcq' && Array.isArray(q.options) && q.options.length === 4 && q.options.every(o => String(o || '').trim());
        const canSwitchToTf = hit.type === 'tf' && Array.isArray(q.tfItems) && q.tfItems.length === 4 && q.tfItems.every(it => it && String(it.text || '').trim());
        if ((hit.type !== 'mcq' && hit.type !== 'tf') || canSwitchToMcq || canSwitchToTf) {
          normalizeQuestionTypeChange(q, hit.type);
          changed = true;
        }
      }
      if (hit.chapterId && q.chapterId !== hit.chapterId) { q.chapterId = hit.chapterId; changed = true; }
      if (hit.unitId && q.unitId !== hit.unitId) { q.unitId = hit.unitId; changed = true; }
      if (subjChanged && !hit.unitId) {
        q.chapterId = '';
        q.unitId = '';
      }
      if (hit.level && ['biet', 'hieu', 'vd'].includes(hit.level) && q.level !== hit.level) { q.level = hit.level; changed = true; }
      if (hit.competency && q.competency !== hit.competency) {
        const validComps = new Set(ExamApp.Presets.getCompetenciesBySubject(q.subject || 'math').map(c => c.code));
        if (validComps.has(hit.competency)) {
          q.competency = hit.competency;
          changed = true;
        }
      }
      if (changed) updated++;
    });
    return updated;
  }

  function repairMismatchedSubjectsOffline(questions) {
    if (!Array.isArray(questions) || questions.length === 0) return [];
    if (!ExamApp.GeminiAI || typeof ExamApp.GeminiAI.detectStrongSubjectSignal !== 'function') return [];
    const repaired = [];
    questions.forEach(q => {
      if (!q || !q.content) return;
      const sig = ExamApp.GeminiAI.detectStrongSubjectSignal(q);
      if (!sig || !sig.confident || !ExamApp.Presets.isValidSubject(sig.subject)) return;
      if (q.subject === sig.subject) return;
      // Bảo vệ tuyệt đối các câu liên môn: chỉ tự sửa offline khi câu hiện tại KHÔNG có dấu hiệu nào của chính môn đang mang
      if ((sig.currentSubjectScore || 0) > 0) return;
      q.subject = sig.subject;
      q.chapterId = '';
      q.unitId = '';
      const comps = ExamApp.Presets.getCompetenciesBySubject(sig.subject);
      q.competency = comps.length > 0 ? comps[0].code : '';
      if (ExamApp.CloudBank && typeof ExamApp.CloudBank.autoClassifyQuestionForSharedBank === 'function') {
        const auto = ExamApp.CloudBank.autoClassifyQuestionForSharedBank(q);
        if (auto && auto.prepared) {
          if (auto.prepared.chapterId) q.chapterId = auto.prepared.chapterId;
          if (auto.prepared.unitId) q.unitId = auto.prepared.unitId;
        }
      }
      repaired.push(q);
    });
    return repaired;
  }

  function openQuestionViewerModal(q, onEditSaved) {
    if (!q) return;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const lvLabel = { biet: 'Nhận biết (Biết)', hieu: 'Thông hiểu (Hiểu)', vd: 'Vận dụng' }[q.level] || q.level;
    const typeLabel = { mcq: 'I. Nhiều lựa chọn', tf: 'II. Đúng – Sai (4 ý)', short: 'III. Trả lời ngắn', essay: 'IV. Tự luận' }[q.type] || q.type;
    const unitInfo = getUnitDisplay(q.subject, q.grade, q.unitId);

    let detailHtml = '';
    if (q.type === 'mcq') {
      const letters = ['A', 'B', 'C', 'D'];
      detailHtml = `<div class="q-options-grid u-mt-10">
        ${(q.options || []).map((opt, i) => {
          const isC = String(q.answer || '').toUpperCase() === letters[i];
          return `<div class="q-option ${isC ? 'is-correct' : ''}"><strong>${letters[i]}.</strong> ${renderRich(cleanOptText(opt))}</div>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'tf') {
      detailHtml = `<div class="tf-list u-mt-10">
        ${(q.tfItems || []).map((it, i) => {
          const ch = String.fromCharCode(97 + i);
          return `<div class="tf-item">
            <span><strong>${ch})</strong> ${renderRich(cleanTfText(it.text))}</span>
            <span style="white-space:nowrap;">
              <span class="badge badge-type">${esc(it.level || 'hieu')}</span>
              <strong style="margin-left:6px;color:${it.correct ? '#15803d' : '#b91c1c'};">${it.correct ? 'Đúng' : 'Sai'}</strong>
            </span>
          </div>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'short') {
      detailHtml = `<div class="u-mt-10"><strong>Đáp số:</strong> <span class="badge badge-biet" style="font-size:13px;">${renderRich(q.answer || '')}</span></div>`;
    } else if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      detailHtml = `<div class="u-mt-10">
        <strong>Hướng dẫn chấm chi tiết:</strong>
        <ul class="rubric-list">${q.rubric.map(r => `<li>${renderRich(r.step || '')} <strong>(${r.point}đ)</strong></li>`).join('')}</ul>
      </div>`;
    }

    const visInner = renderSafeVisualHtml(q, 240);
    const visual = visInner ? `<div class="svg-holder">${visInner}</div>` : '';
    const solHtml = q.solution
      ? `<div style="margin-top:12px;padding:10px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-left:3px solid #16a34a;border-radius:6px;font-size:13px;">
          <strong style="color:#166534;">Lời giải chi tiết:</strong>
          <div class="u-mt-4">${renderRich(q.solution)}</div>
        </div>`
      : '';

    const html = `
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0;">
        <span class="badge badge-type">${esc(ExamApp.Presets.getSubjectName(q.subject))} – Lớp ${q.grade}</span>
        <span class="badge badge-type">${esc(typeLabel)}</span>
        <span class="badge badge-${q.level === 'biet' ? 'biet' : (q.level === 'hieu' ? 'hieu' : 'vd')}">${esc(lvLabel)}</span>
        <span class="badge badge-comp">Năng lực: ${esc(q.competency || '')}</span>
        <span class="badge q-unit-badge" style="max-width:none;">📚 ${esc(unitInfo.full)}</span>
      </div>
      <div style="font-size:14px;line-height:1.55;">${renderRich(q.content || '')}</div>
      ${visual}
      ${detailHtml}
      ${solHtml}
    `;
    const canMod = !(ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function') || ExamApp.CloudBank.canModifyQuestion(q);
    const footer = `
      <button type="button" class="btn btn-soft btn-sm" id="btnViewCopy">📋 Copy câu hỏi</button>
      <button type="button" class="btn btn-success btn-sm" id="btnViewAiReview">🛡️ AI rà soát câu này</button>
      ${canMod ? '<button type="button" class="btn btn-primary btn-sm" id="btnViewEdit">✏️ Chỉnh sửa câu này</button>' : ''}
      <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
    `;
    ExamApp.App.openModal('Xem chi tiết câu hỏi trong Ngân hàng', html, footer, (modal) => {
      modal.querySelector('#btnViewCopy').addEventListener('click', async () => {
        await copyTextToClipboard(formatQuestionForCopy(q));
        ExamApp.App.showToast('Đã copy câu hỏi vào bộ nhớ tạm!', 'success');
      });
      modal.querySelector('#btnViewAiReview').addEventListener('click', () => {
        ExamApp.App.closeModal();
        openAiReviewBankModal([q], onEditSaved);
      });
      const editBtn = modal.querySelector('#btnViewEdit');
      if (editBtn) editBtn.addEventListener('click', () => {
        ExamApp.App.closeModal();
        openQuestionEditor(q, onEditSaved);
      });
    });
  }

  function copyTextToClipboard(text) {
    const str = String(text || '');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(str).catch(() => fallbackCopyText(str));
    }
    return fallbackCopyText(str);
  }

  function fallbackCopyText(str) {
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement('textarea');
        ta.value = str;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        ta.style.top = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  }

  function cleanOptText(s) {
    return (ExamApp.DocxExport && ExamApp.DocxExport.stripOptionPrefix)
      ? ExamApp.DocxExport.stripOptionPrefix(s)
      : String(s || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
  }

  function cleanTfText(s) {
    return (ExamApp.DocxExport && ExamApp.DocxExport.stripTfPrefix)
      ? ExamApp.DocxExport.stripTfPrefix(s)
      : String(s || '').replace(/^\s*[a-d][\.\)\:]\s+/i, '').trim();
  }

  function formatQuestionForCopy(q) {
    if (!q) return '';
    const lines = [String(q.content || '').trim()];
    if (q.type === 'mcq' && Array.isArray(q.options)) {
      const letters = ['A', 'B', 'C', 'D'];
      q.options.forEach((opt, i) => lines.push(`${letters[i]}. ${cleanOptText(opt)}`));
      if (q.answer) lines.push(`Đáp án: ${q.answer}`);
    } else if (q.type === 'tf' && Array.isArray(q.tfItems)) {
      q.tfItems.forEach((it, i) => lines.push(`${String.fromCharCode(97 + i)}) [${it.correct ? 'Đ' : 'S'}] ${cleanTfText(it.text)}`));
    } else if (q.type === 'short' && q.answer) {
      lines.push(`Đáp số: ${q.answer}`);
    } else if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      lines.push('Hướng dẫn chấm:');
      q.rubric.forEach(r => lines.push(`- ${r.step} (${r.point}đ)`));
    }
    if (q.solution && q.type !== 'essay') {
      lines.push(`Lời giải: ${q.solution}`);
    }
    return lines.join('\n');
  }

  function openGraphModal(onInsertSvg) {
    const html = `
      <div class="grid-2">
        <div>
          <div class="form-group">
            <label>Hàm số chính f(x) (VD: x^3 - 3*x + 1, x^2 - 2*x - 3, (2*x-1)/(x-1), sin(x))</label>
            <input type="text" class="form-control" id="gExpr1" value="x^2 - 2*x - 3">
          </div>
          <div class="form-group u-mt-8">
            <label>Hàm số phụ g(x) (tùy chọn, VD: x - 1)</label>
            <input type="text" class="form-control" id="gExpr2" value="">
          </div>
          <div class="grid-4 u-mt-8">
            <div class="form-group"><label>x min</label><input type="number" class="form-control" id="gXmin" value="-3"></div>
            <div class="form-group"><label>x max</label><input type="number" class="form-control" id="gXmax" value="5"></div>
            <div class="form-group"><label>y min</label><input type="number" class="form-control" id="gYmin" value="-5"></div>
            <div class="form-group"><label>y max</label><input type="number" class="form-control" id="gYmax" value="6"></div>
          </div>
          <div class="form-group u-mt-8">
            <label>Tiêu đề hình vẽ (tùy chọn)</label>
            <input type="text" class="form-control" id="gLabel" value="Đồ thị hàm số">
          </div>
          <button class="btn btn-soft btn-sm u-mt-10" id="btnPreviewGraph">Cập nhật xem trước đồ thị</button>
        </div>
        <div>
          <div id="graphPreviewBox" style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;text-align:center;background:#fff;"></div>
        </div>
      </div>
    `;
    const footer = `
      <button class="btn btn-outline" onclick="ExamApp.App.closeModal()">Hủy</button>
      <button class="btn btn-primary" id="btnSaveGraph">Đính kèm đồ thị vào câu hỏi</button>
    `;

    ExamApp.App.openModal('Trình vẽ đồ thị hàm số SVG (tự động nhúng Word)', html, footer, (modal) => {
      let currentSvg = '';
      const draw = () => {
        try {
          currentSvg = ExamApp.GraphBuilder.buildFunctionGraphSvg({
            expr: modal.querySelector('#gExpr1').value,
            expr2: modal.querySelector('#gExpr2').value,
            xmin: parseFloat(modal.querySelector('#gXmin').value) || -4,
            xmax: parseFloat(modal.querySelector('#gXmax').value) || 4,
            ymin: parseFloat(modal.querySelector('#gYmin').value) || -4,
            ymax: parseFloat(modal.querySelector('#gYmax').value) || 4,
            label: modal.querySelector('#gLabel').value
          });
          modal.querySelector('#graphPreviewBox').innerHTML = currentSvg;
        } catch (err) {
          modal.querySelector('#graphPreviewBox').innerHTML = `<div style="color:#b91c1c;padding:20px;">${err.message}</div>`;
        }
      };
      draw();
      modal.querySelector('#btnPreviewGraph').addEventListener('click', draw);
      modal.querySelector('#btnSaveGraph').addEventListener('click', () => {
        draw();
        if (currentSvg) {
          ExamApp.App.closeModal();
          onInsertSvg(currentSvg);
        }
      });
    });
  }

  function openSolidGeometryModal(onInsertSvg) {
    const shapes = (ExamApp.SolidBuilder && ExamApp.SolidBuilder.SOLID_SHAPES) || [];
    const esc = ExamApp.MathRenderer.escapeHtml;
    const groups = [];
    shapes.forEach(s => {
      let g = groups.find(item => item.name === s.group);
      if (!g) {
        g = { name: s.group, items: [] };
        groups.push(g);
      }
      g.items.push(s);
    });
    const initShape = shapes.find(s => s.id === 'pyramid_quad') || shapes[0] || {
      id: 'pyramid_quad',
      defaultVertices: 'S, A, B, C, D, O',
      defaultDims: { h: 'h', base: 'a', slant: '' },
      defaultYaw: 24,
      defaultPitch: 20
    };
    const initYaw = Number.isFinite(Number(initShape.defaultYaw)) ? Number(initShape.defaultYaw) : 24;
    const initPitch = Number.isFinite(Number(initShape.defaultPitch)) ? Number(initShape.defaultPitch) : 20;

    const shapeOptionsHtml = groups.map(g =>
      `<optgroup label="${esc(g.name)}">${g.items.map(s => `<option value="${esc(s.id)}" ${s.id === initShape.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`
    ).join('');

    const html = `
      <div class="grid-2">
        <div>
          <div class="form-group">
            <label>Chọn mẫu hình không gian chuẩn SGK</label>
            <select class="form-control" id="sgShape">${shapeOptionsHtml}</select>
          </div>
          <div class="form-group u-mt-8">
            <label>Tên các đỉnh / điểm (cách nhau dấu phẩy)</label>
            <input type="text" class="form-control" id="sgVertices" value="${esc(initShape.defaultVertices)}">
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:10px;font-size:12.5px;">
            <label style="display:flex;align-items:center;gap:5px;cursor:pointer;">
              <input type="checkbox" id="sgShowHeight" checked> Đường cao / trục
            </label>
            <label style="display:flex;align-items:center;gap:5px;cursor:pointer;">
              <input type="checkbox" id="sgShowRightAngle" checked> Ký hiệu vuông góc
            </label>
            <label style="display:flex;align-items:center;gap:5px;cursor:pointer;">
              <input type="checkbox" id="sgShowDiagonals" checked> Đường chéo / đường kính
            </label>
          </div>
          <div class="grid-3 u-mt-8">
            <div class="form-group">
              <label>Nhãn chiều cao (h, c)</label>
              <input type="text" class="form-control" id="sgDimH" value="${esc((initShape.defaultDims && initShape.defaultDims.h) || '')}" placeholder="h">
            </div>
            <div class="form-group">
              <label>Cạnh đáy / Bán kính</label>
              <input type="text" class="form-control" id="sgDimBase" value="${esc((initShape.defaultDims && initShape.defaultDims.base) || '')}" placeholder="a, r, R">
            </div>
            <div class="form-group">
              <label>Đường sinh / Cạnh bên</label>
              <input type="text" class="form-control" id="sgDimSlant" value="${esc((initShape.defaultDims && initShape.defaultDims.slant) || '')}" placeholder="l, b">
            </div>
          </div>
          <div class="form-group u-mt-8">
            <label>Chú thích dưới hình (tùy chọn)</label>
            <input type="text" class="form-control" id="sgCaption" value="" placeholder="VD: Hình chóp đều S.ABCD">
          </div>
          <div style="margin-top:10px;padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong>Góc nhìn 3D:</strong>
              <div class="btn-group">
                <button type="button" class="btn btn-xs btn-outline sg-view-preset" data-preset="default">Chuẩn SGK</button>
                <button type="button" class="btn btn-xs btn-outline sg-view-preset" data-preset="left">Nhìn trái</button>
                <button type="button" class="btn btn-xs btn-outline sg-view-preset" data-preset="right">Nhìn phải</button>
                <button type="button" class="btn btn-xs btn-outline sg-view-preset" data-preset="top">Từ trên cao</button>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px;">
              <label style="display:flex;flex-direction:column;gap:2px;">
                <span>Xoay ngang: <strong id="sgYawVal">${initYaw}°</strong></span>
                <input type="range" id="sgYaw" min="-180" max="180" step="1" value="${initYaw}">
              </label>
              <label style="display:flex;flex-direction:column;gap:2px;">
                <span>Nghiêng đứng: <strong id="sgPitchVal">${initPitch}°</strong></span>
                <input type="range" id="sgPitch" min="-60" max="75" step="1" value="${initPitch}">
              </label>
            </div>
          </div>
        </div>
        <div>
          <div style="font-size:12px;color:#475569;margin-bottom:4px;">🖱️ Kéo chuột trực tiếp trên hình hoặc kéo thanh trượt để xoay góc nhìn 3D:</div>
          <div id="solidPreviewBox" style="border:1px solid #cbd5e1;border-radius:6px;padding:8px;text-align:center;background:#fff;min-height:270px;cursor:grab;user-select:none;touch-action:none;"></div>
        </div>
      </div>
    `;
    const footer = `
      <button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Hủy</button>
      <button type="button" class="btn btn-primary" id="btnSaveSolid">Đính kèm hình không gian vào câu hỏi</button>
    `;

    ExamApp.App.openModal('Trình vẽ Hình học không gian 3D chuẩn SGK (SVG)', html, footer, (modal) => {
      let currentSvg = '';
      let yaw = initYaw;
      let pitch = initPitch;
      const shapeSel = modal.querySelector('#sgShape');
      const vertInp = modal.querySelector('#sgVertices');
      const dimHInp = modal.querySelector('#sgDimH');
      const dimBaseInp = modal.querySelector('#sgDimBase');
      const dimSlantInp = modal.querySelector('#sgDimSlant');
      const yawSlider = modal.querySelector('#sgYaw');
      const pitchSlider = modal.querySelector('#sgPitch');
      const yawValEl = modal.querySelector('#sgYawVal');
      const pitchValEl = modal.querySelector('#sgPitchVal');
      const previewBox = modal.querySelector('#solidPreviewBox');

      const syncAnglesUi = () => {
        yaw = Math.round(((yaw + 180) % 360 + 360) % 360 - 180);
        pitch = Math.max(-60, Math.min(75, Math.round(pitch)));
        if (yawSlider) yawSlider.value = String(yaw);
        if (pitchSlider) pitchSlider.value = String(pitch);
        if (yawValEl) yawValEl.textContent = `${yaw}°`;
        if (pitchValEl) pitchValEl.textContent = `${pitch}°`;
      };

      const draw = () => {
        try {
          if (!ExamApp.SolidBuilder || !ExamApp.SolidBuilder.buildSolidGeometrySvg) {
            throw new Error('Module vẽ hình không gian chưa được nạp.');
          }
          syncAnglesUi();
          currentSvg = ExamApp.SolidBuilder.buildSolidGeometrySvg({
            shape: shapeSel.value,
            vertices: vertInp.value,
            showHeight: modal.querySelector('#sgShowHeight').checked,
            showRightAngle: modal.querySelector('#sgShowRightAngle').checked,
            showDiagonals: modal.querySelector('#sgShowDiagonals').checked,
            dimH: dimHInp.value,
            dimBase: dimBaseInp.value,
            dimSlant: dimSlantInp.value,
            caption: modal.querySelector('#sgCaption').value,
            yaw,
            pitch
          });
          previewBox.innerHTML = currentSvg;
        } catch (err) {
          previewBox.innerHTML = `<div style="color:#b91c1c;padding:20px;">${esc(err.message)}</div>`;
        }
      };

      shapeSel.addEventListener('change', () => {
        const hit = shapes.find(s => s.id === shapeSel.value);
        if (hit) {
          vertInp.value = hit.defaultVertices || '';
          dimHInp.value = (hit.defaultDims && hit.defaultDims.h) || '';
          dimBaseInp.value = (hit.defaultDims && hit.defaultDims.base) || '';
          dimSlantInp.value = (hit.defaultDims && hit.defaultDims.slant) || '';
          yaw = Number.isFinite(Number(hit.defaultYaw)) ? Number(hit.defaultYaw) : 24;
          pitch = Number.isFinite(Number(hit.defaultPitch)) ? Number(hit.defaultPitch) : 20;
        }
        draw();
      });

      yawSlider.addEventListener('input', () => {
        yaw = Number(yawSlider.value) || 0;
        draw();
      });
      pitchSlider.addEventListener('input', () => {
        pitch = Number(pitchSlider.value) || 0;
        draw();
      });

      modal.querySelectorAll('.sg-view-preset').forEach(btn => {
        btn.addEventListener('click', () => {
          const preset = btn.getAttribute('data-preset');
          const hit = shapes.find(s => s.id === shapeSel.value) || {};
          const defY = Number.isFinite(Number(hit.defaultYaw)) ? Number(hit.defaultYaw) : 24;
          const defP = Number.isFinite(Number(hit.defaultPitch)) ? Number(hit.defaultPitch) : 20;
          if (preset === 'default') { yaw = defY; pitch = defP; }
          else if (preset === 'left') { yaw = -38; pitch = 20; }
          else if (preset === 'right') { yaw = 42; pitch = 20; }
          else if (preset === 'top') { yaw = defY; pitch = 58; }
          draw();
        });
      });

      // Kéo chuột / chạm trực tiếp trên previewBox để xoay hình 3D
      let dragState = null;
      previewBox.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        dragState = { x: e.clientX, y: e.clientY, yaw0: yaw, pitch0: pitch };
        previewBox.style.cursor = 'grabbing';
        if (previewBox.setPointerCapture) {
          try { previewBox.setPointerCapture(e.pointerId); } catch (err) {}
        }
      });
      previewBox.addEventListener('pointermove', (e) => {
        if (!dragState) return;
        const dx = e.clientX - dragState.x;
        const dy = e.clientY - dragState.y;
        yaw = dragState.yaw0 + dx * 0.65;
        pitch = dragState.pitch0 + dy * 0.45;
        draw();
      });
      const stopDrag = (e) => {
        if (!dragState) return;
        dragState = null;
        previewBox.style.cursor = 'grab';
        if (e && previewBox.releasePointerCapture) {
          try { previewBox.releasePointerCapture(e.pointerId); } catch (err) {}
        }
      };
      previewBox.addEventListener('pointerup', stopDrag);
      previewBox.addEventListener('pointercancel', stopDrag);

      ['#sgVertices', '#sgShowHeight', '#sgShowRightAngle', '#sgShowDiagonals', '#sgDimH', '#sgDimBase', '#sgDimSlant', '#sgCaption'].forEach(sel => {
        const el = modal.querySelector(sel);
        if (el) el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', draw);
      });

      draw();
      modal.querySelector('#btnSaveSolid').addEventListener('click', () => {
        draw();
        if (currentSvg) {
          ExamApp.App.closeModal();
          onInsertSvg(currentSvg);
        }
      });
    });
  }

  function openQuestionEditor(existingQ, onSaved, editorOpts) {
    const eOpts = editorOpts || {};
    const slotLock = eOpts.slotLock || null;
    const isForeignCloud = Boolean(
      existingQ && existingQ._source === 'cloud'
      && ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function'
      && !ExamApp.CloudBank.canModifyQuestion(existingQ)
    );
    if (isForeignCloud && !slotLock) {
      ExamApp.App.showToast('Chỉ người đăng hoặc quản trị viên mới có thể chỉnh sửa câu hỏi trong Ngân hàng dùng chung này.', 'warn');
      return;
    }
    const profile = ExamApp.Store.getActiveProfile();
    const isEdit = Boolean(existingQ && existingQ.id);
    const q = existingQ ? ExamApp.Store.clone(existingQ) : {
      id: null,
      subject: profile ? profile.meta.subject : 'math',
      grade: profile ? Number(profile.meta.grade) : 10,
      chapterId: '',
      unitId: '',
      type: 'mcq',
      level: 'biet',
      competency: ExamApp.Presets.getDefaultCompCode(profile ? profile.meta.subject : 'math'),
      content: '',
      options: ['', '', '', ''],
      answer: 'A',
      tfItems: [
        { text: '', correct: true, level: 'biet' },
        { text: '', correct: true, level: 'hieu' },
        { text: '', correct: false, level: 'hieu' },
        { text: '', correct: false, level: 'vd' }
      ],
      rubric: [{ step: '', point: 0.5 }, { step: '', point: 0.5 }],
      solution: '',
      svg: '',
      imageDataUrl: ''
    };
    if (slotLock) {
      if (slotLock.subject) q.subject = slotLock.subject;
      if (slotLock.grade) q.grade = Number(slotLock.grade);
      if (slotLock.type) q.type = slotLock.type;
      if (slotLock.chapterId) q.chapterId = slotLock.chapterId;
      if (slotLock.unitId) q.unitId = slotLock.unitId;
      if (slotLock.type !== 'tf' && slotLock.level && ['biet', 'hieu', 'vd'].includes(slotLock.level)) {
        q.level = slotLock.level;
      }
      if (slotLock.type === 'tf' && Array.isArray(slotLock.tfLevels) && slotLock.tfLevels.length === 4 && Array.isArray(q.tfItems)) {
        q.tfItems = q.tfItems.map((it, i) => Object.assign({}, it, {
          level: ['biet', 'hieu', 'vd'].includes(slotLock.tfLevels[i]) ? slotLock.tfLevels[i] : (it.level || 'hieu')
        }));
      }
    }
    const esc = ExamApp.MathRenderer.escapeHtml;
    const slotLockBannerHtml = slotLock
      ? `<div class="u-sync-banner is-info u-mb-10">
          <div>
            <strong>📌 Khóa chuẩn Ma trận ban đầu${slotLock.slotLabel ? ` (${esc(slotLock.slotLabel)})` : ''}:</strong>
            Đã cố định <em>Môn · Lớp · Dạng · Đơn vị kiến thức${slotLock.type !== 'tf' ? ' · Mức độ' : ''}</em> để bảo đảm khớp 100% Ma trận. Khi thầy/cô điều chỉnh <strong>Mã năng lực</strong> hoặc nội dung, <strong>Bảng đặc tả (Tab 3)</strong> sẽ tự động cập nhật theo.
            ${isForeignCloud ? '<div class="u-mt-4"><em>ℹ️ Câu này do đồng nghiệp đăng lên Kho chung — khi lưu sẽ tạo bản chỉnh sửa riêng gắn trực tiếp vào đề của thầy/cô (không ghi đè câu gốc của đồng nghiệp).</em></div>' : ''}
          </div>
        </div>`
      : '';
    const lockAttr = slotLock ? 'disabled title="Đã khóa theo Ma trận ban đầu"' : '';
    const lockLvAttr = (slotLock && slotLock.type !== 'tf') ? 'disabled title="Đã khóa mức độ theo Ma trận ban đầu"' : '';

    const html = `
      ${slotLockBannerHtml}
      <div class="grid-4">
        <div class="form-group">
          <label>Môn học</label>
          <select class="form-control" id="qeSubject" ${lockAttr}>
            ${ExamApp.Presets.renderSubjectOptionsHtml(q.subject)}
          </select>
        </div>
        <div class="form-group">
          <label>Khối lớp</label>
          <select class="form-control" id="qeGrade" ${lockAttr}>
            ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}" ${Number(q.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Dạng câu hỏi (CV 7991)</label>
          <select class="form-control" id="qeType" ${lockAttr}>
            <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>I. Nhiều lựa chọn</option>
            <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>II. Đúng – Sai (4 ý)</option>
            <option value="short" ${q.type === 'short' ? 'selected' : ''}>III. Trả lời ngắn</option>
            <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>IV. Tự luận</option>
          </select>
        </div>
        <div class="form-group">
          <label>Mức độ & Năng lực</label>
          <div style="display:flex;gap:4px;">
            <select class="form-control" id="qeLevel" ${lockLvAttr}>
              <option value="biet" ${q.level === 'biet' ? 'selected' : ''}>Biết</option>
              <option value="hieu" ${q.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
              <option value="vd" ${q.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
            </select>
            <select class="form-control" id="qeComp"></select>
          </div>
        </div>
      </div>

      <div class="form-group u-mt-10">
        <label>Đơn vị kiến thức</label>
        <select class="form-control" id="qeUnit" ${lockAttr}></select>
      </div>

      <div class="u-mt-10">
        <label style="font-size:12.5px;font-weight:600;display:block;margin-bottom:4px;">Nội dung câu hỏi (Hỗ trợ LaTeX $...$, khối code \`\`\`python ... \`\`\`)</label>
        <div class="latex-toolbar">
          <button type="button" data-ins="$\\frac{a}{b}$">Phân số</button>
          <button type="button" data-ins="$\\sqrt{x}$">Căn √</button>
          <button type="button" data-ins="$x^2$">Mũ x²</button>
          <button type="button" data-ins="$\\overrightarrow{AB}$">Vectơ</button>
          <button type="button" data-ins="$\\int_{a}^{b} f(x)dx$">Tích phân</button>
          <button type="button" data-ins="$\\lim_{x\\to +\\infty}$">Giới hạn</button>
          <button type="button" data-ins="$\\le$">≤</button>
          <button type="button" data-ins="$\\ge$">≥</button>
          <button type="button" data-ins="$\\in$">∈</button>
          <button type="button" data-ins="\`\`\`python\n\n\`\`\`">Code Python</button>
          <button type="button" data-ins="\`\`\`html\n\n\`\`\`">Code HTML</button>
          <button type="button" data-ins="\`\`\`sql\n\n\`\`\`">Code SQL</button>
          <span id="qeChemTools" style="display:${(q.subject === 'chem' || q.subject === 'khtn') ? 'inline-flex' : 'none'};gap:4px;flex-wrap:wrap;align-items:center;">
            <button type="button" data-ins="$\\ce{H2SO4}$" class="u-pill-mint" title="Công thức Hóa học mhchem">⚗️ \\ce{}</button>
            <button type="button" data-ins="$\\ce{->}$" style="background:#ecfdf5;color:#065f46;border-color:#6ee7b7;" title="Mũi tên phản ứng">→</button>
            <button type="button" data-ins="$\\ce{<=>}$" style="background:#ecfdf5;color:#065f46;border-color:#6ee7b7;" title="Phản ứng thuận nghịch">⇌</button>
            <button type="button" data-ins="$\\ce{->[t^\\circ]}$" style="background:#ecfdf5;color:#065f46;border-color:#6ee7b7;" title="Đun nóng t°">→[t°]</button>
            <button type="button" data-ins="$\\ce{v}$" class="u-pill-mint" title="Kết tủa">↓</button>
            <button type="button" data-ins="$\\ce{^}$" class="u-pill-mint" title="Bay hơi">↑</button>
          </span>
          <button type="button" id="btnOpenGraphFromEditor" style="background:#dbeafe;color:#1e40af;border-color:#93c5fd;">+ Vẽ đồ thị SVG</button>
          <button type="button" id="btnOpenSolidFromEditor" style="background:#ede9fe;color:#5b21b6;border-color:#c4b5fd;">+ Vẽ hình không gian 3D</button>
          <label style="padding:3px 8px;font-size:12px;border:1px solid #cbd5e1;background:#fff;border-radius:4px;cursor:pointer;margin:0;">
            + Tải ảnh
            <input type="file" id="qeImgUpload" accept="image/png,image/jpeg" style="display:none;">
          </label>
        </div>
        <textarea class="form-control" id="qeContent" rows="4" style="border-radius:0 0 6px 6px;">${esc(q.content)}</textarea>
      </div>

      <details style="margin-top:8px;padding:8px 10px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;" ${(q.passageGroup || q.passageText) ? 'open' : ''}>
        <summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:#0369a1;">📖 Ngữ liệu / Đoạn văn dùng chung (Tiếng Anh · Ngữ văn · Đọc hiểu — giữ liền khối khi trộn đề)</summary>
        <div class="grid-2" style="gap:8px;margin-top:8px;">
          <div class="form-group u-m-0">
            <label class="u-text-sm">Mã nhóm ngữ liệu (cùng mã sẽ đi liền khối)</label>
            <input type="text" class="form-control" id="qePassageGroup" value="${esc(q.passageGroup || '')}" placeholder="VD: pg_eng11_bai1 hoặc pg_van11_dochieu">
          </div>
          <div class="form-group u-m-0">
            <label class="u-text-sm">Tiêu đề yêu cầu ngữ liệu</label>
            <input type="text" class="form-control" id="qePassageTitle" value="${esc(q.passageTitle || '')}" placeholder="VD: Read the passage and answer the questions / Đọc đoạn thơ sau:">
          </div>
        </div>
        <div class="form-group" style="margin:8px 0 0;">
          <label class="u-text-sm">Nội dung đoạn văn / thơ / ngữ liệu dùng chung</label>
          <textarea class="form-control" id="qePassageText" rows="3" placeholder="Dán đoạn văn đọc hiểu, bài đục lỗ Tiếng Anh hoặc đoạn trích Ngữ văn...">${esc(q.passageText || '')}</textarea>
        </div>
      </details>

      <details id="qeAudioDetails" style="margin-top:8px;padding:8px 10px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;" ${q.audioUrl ? 'open' : ''}>
        <summary style="cursor:pointer;font-size:12.5px;font-weight:700;color:#3730a3;">🎧 File nghe Audio Listening (Tiếng Anh — hỗ trợ MP3/M4A/WAV hoặc link chia sẻ Google Drive)</summary>
        <div class="grid-3" style="gap:8px;margin-top:8px;">
          <div class="form-group" style="margin:0;grid-column:span 2;">
            <label for="qeAudioUrl" class="u-text-sm">Đường dẫn file âm thanh (URL https:// hoặc link Google Drive đặt chế độ "Bất kỳ ai có liên kết")</label>
            <input type="url" class="form-control" id="qeAudioUrl" value="${esc(q.audioUrl || '')}" placeholder="VD: https://drive.google.com/file/d/.../view hoặc https://.../listening1.mp3">
          </div>
          <div class="form-group u-m-0">
            <label for="qeAudioMaxPlays" class="u-text-sm">Số lần nghe tối đa (0 = tự do)</label>
            <input type="number" class="form-control" id="qeAudioMaxPlays" min="0" max="20" value="${Number(q.audioMaxPlays) || 0}">
          </div>
        </div>
        <div id="qeAudioPreviewWrap" style="margin-top:8px;display:${q.audioUrl ? 'block' : 'none'};"></div>
      </details>

      <div id="qeVisualPreview" class="svg-holder" style="display:${(() => {
        if (q.svg && ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function') {
          q.svg = ExamApp.GraphBuilder.getSafeVisualSvg(q);
        }
        return (q.svg || q.imageDataUrl) ? 'block' : 'none';
      })()};">
        ${renderSafeVisualHtml(q, 220)}
        <div><button type="button" class="btn btn-xs btn-danger u-mt-4" id="btnClearVisual">Xóa hình vẽ đính kèm</button></div>
      </div>

      <div style="margin-top:8px;padding:8px 10px;background:#f0fdf4;border:1px solid #86efac;border-radius:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="font-size:12.5px;color:#166534;">
          <strong>📐 Chuẩn hóa công thức · AI Tự giải bài · Kiểm định tính chính xác</strong>
          <div style="font-size:11.5px;color:#334155;">Chuẩn hóa vectơ, tích phân, phân số, bảng biến thiên chuẩn SGK, tự giải bài chi tiết và kiểm tra đáp án.</div>
        </div>
        <div class="btn-group">
          <button type="button" class="btn btn-xs btn-success" id="btnQeNormOffline">⚡ Chuẩn hóa công thức chuẩn SGK</button>
          <button type="button" class="btn btn-xs btn-warning" id="btnQeNormAi">✨ AI chuẩn hóa công thức SGK</button>
          <button type="button" class="btn btn-xs btn-primary" id="btnQeSolveAi" title="Nhờ AI tự giải chi tiết từ đầu theo chuẩn SGK KNTT, tự điền đáp án, lời giải, biểu điểm và bảng biến thiên / đồ thị SVG">🧠 AI tự giải bài</button>
          <button type="button" class="btn btn-xs" id="btnQeVerifyAi" style="background:#0f766e;color:#fff;border-color:#0f766e;" title="AI tự giải lại từ đầu để kiểm tra tính chính xác của đề bài, đáp án, từng ý Đúng–Sai, lời giải và công thức">🛡️ AI kiểm tra tính chính xác</button>
        </div>
      </div>

      <div id="qeVerifyBox" style="display:none;margin-top:8px;padding:10px 12px;border-radius:6px;font-size:12.5px;line-height:1.45;"></div>

      <div id="qeLivePreview" style="margin-top:8px;padding:10px;background:#f8fafc;border:1px dashed #94a3b8;border-radius:6px;font-size:13px;"></div>

      <div id="qeTypeSpecific" style="margin-top:12px;"></div>

      <div class="form-group u-mt-10">
        <label>Lời giải chi tiết / Ghi chú đáp án</label>
        <textarea class="form-control" id="qeSolution" rows="4">${esc(q.solution || '')}</textarea>
      </div>
    `;

    const footer = `
      <button class="btn btn-outline" onclick="ExamApp.App.closeModal()">Hủy</button>
      <button class="btn btn-primary" id="btnSaveQuestion">${isEdit ? 'Lưu thay đổi' : 'Thêm vào Ngân hàng'}</button>
    `;

    ExamApp.App.openModal(isEdit ? 'Chỉnh sửa câu hỏi' : 'Soạn câu hỏi mới', html, footer, (modal) => {
      const populateUnitsAndComps = () => {
        const subj = modal.querySelector('#qeSubject').value;
        const gr = Number(modal.querySelector('#qeGrade').value);
        const tree = getCurriculumChapters(subj, gr);
        const unitSel = modal.querySelector('#qeUnit');
        unitSel.innerHTML = tree.map(ch =>
          `<optgroup label="${esc(ch.name)}">${ch.units.map(u => `<option value="${esc(ch.id)}|${esc(u.id)}" ${q.unitId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</optgroup>`
        ).join('');

        const compSel = modal.querySelector('#qeComp');
        const comps = ExamApp.Presets.getCompetenciesBySubject(subj);
        compSel.innerHTML = comps.map(c => `<option value="${c.code}" ${q.competency === c.code ? 'selected' : ''}>${c.code}</option>`).join('');
      };

      const renderLivePreview = () => {
        const previewEl = modal.querySelector('#qeLivePreview');
        if (!previewEl) return;
        const renderRich = ExamApp.MathRenderer.renderRichContent;
        const t = modal.querySelector('#qeType') ? modal.querySelector('#qeType').value : q.type;
        const stem = modal.querySelector('#qeContent') ? modal.querySelector('#qeContent').value : '';
        const sol = modal.querySelector('#qeSolution') ? modal.querySelector('#qeSolution').value.trim() : '';

        const syncMathFieldPreviews = () => {
          modal.querySelectorAll('.qe-math-field').forEach(wrap => {
            const inp = wrap.querySelector('input');
            const prev = wrap.querySelector('.qe-math-preview');
            if (!inp || !prev) return;
            const v = inp.value.trim();
            prev.innerHTML = v ? renderRich(v) : '';
            if (document.activeElement !== inp) {
              prev.style.display = v ? 'block' : 'none';
              inp.style.display = v ? 'none' : 'block';
            }
          });
        };
        syncMathFieldPreviews();

        let extraHtml = '';
        if (t === 'mcq') {
          const letters = ['A', 'B', 'C', 'D'];
          const ansEl = modal.querySelector('#qeMcqAns');
          const curAns = ansEl ? ansEl.value : (q.answer || 'A');
          const optsArr = Array.from(modal.querySelectorAll('.qe-opt')).map(el => el.value);
          if (optsArr.some(v => String(v || '').trim())) {
            extraHtml += `<div class="q-options-grid u-mt-6">${letters.map((ltr, i) => {
              const isC = curAns === ltr;
              return `<div class="q-option ${isC ? 'is-correct' : ''}"><strong>${ltr}.</strong> ${renderRich(cleanOptText(optsArr[i] || ''))}</div>`;
            }).join('')}</div>`;
          }
        } else if (t === 'tf') {
          const tfTexts = Array.from(modal.querySelectorAll('.qe-tf-text')).map(el => el.value);
          const tfAns = Array.from(modal.querySelectorAll('.qe-tf-ans')).map(el => el.value === 'true');
          if (tfTexts.some(v => String(v || '').trim())) {
            extraHtml += `<div class="u-mt-6">${tfTexts.map((txt, i) => {
              const ch = String.fromCharCode(97 + i);
              const isC = tfAns[i];
              return `<div style="margin:2px 0;"><strong>${ch})</strong> ${renderRich(cleanTfText(txt))} <strong style="color:${isC ? '#15803d' : '#b91c1c'};">[${isC ? 'Đúng' : 'Sai'}]</strong></div>`;
            }).join('')}</div>`;
          }
        } else if (t === 'short') {
          const shortEl = modal.querySelector('#qeShortAns');
          const sv = shortEl ? shortEl.value.trim() : '';
          if (sv) extraHtml += `<div class="u-mt-6"><strong>Đáp số:</strong> ${renderRich(sv)}</div>`;
        } else if (t === 'essay') {
          const stepEls = Array.from(modal.querySelectorAll('.qe-rb-step'));
          const steps = stepEls.map(el => el.value.trim());
          const pts = Array.from(modal.querySelectorAll('.qe-rb-pt')).map(el => parseFloat(el.value) || 0.25);
          stepEls.forEach(el => {
            const itemWrap = el.closest('.qe-rb-item');
            const prevBox = itemWrap ? itemWrap.querySelector('.qe-rb-preview') : null;
            if (prevBox) {
              const v = el.value.trim();
              prevBox.innerHTML = v ? renderRich(v) : '';
              if (document.activeElement !== el) {
                prevBox.style.display = v ? 'block' : 'none';
                el.style.display = v ? 'none' : 'block';
              }
            }
          });
          if (steps.some(Boolean)) {
            extraHtml += `<div style="margin-top:6px;font-size:12px;"><strong>Hướng dẫn chấm:</strong><ul style="margin:3px 0 0 18px;padding:0;">${steps.map((st, i) => st ? `<li>${renderRich(st)} (<em>${pts[i]}đ</em>)</li>` : '').join('')}</ul></div>`;
          }
        }
        const solHtml = sol ? `<div style="margin-top:6px;padding-top:5px;border-top:1px dashed #cbd5e1;font-size:12px;color:#334155;"><div><strong>Lời giải:</strong></div><div style="margin-top:2px;line-height:1.55;">${renderRich(sol)}</div></div>` : '';
        const detectErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
          ? ExamApp.MathRenderer.detectQuestionLatexErrors
          : () => [];
        const liveErrs = detectErrs({
          type: t,
          content: stem,
          solution: sol,
          options: t === 'mcq' ? Array.from(modal.querySelectorAll('.qe-opt')).map(el => el.value) : undefined,
          tfItems: t === 'tf' ? Array.from(modal.querySelectorAll('.qe-tf-text')).map(el => ({ text: el.value })) : undefined,
          answer: t === 'short' ? (modal.querySelector('#qeShortAns') ? modal.querySelector('#qeShortAns').value : '') : undefined,
          rubric: t === 'essay' ? Array.from(modal.querySelectorAll('.qe-rb-step')).map(el => ({ step: el.value })) : undefined
        });
        const liveErrHtml = liveErrs.length > 0
          ? `<div style="margin-bottom:8px;padding:7px 10px;border-radius:6px;background:#fef2f2;border:1px solid #fca5a5;color:#b91c1c;font-size:11.5px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div style="flex:1;min-width:220px;"><strong>⚠️ Phát hiện ${liveErrs.length} lỗi cú pháp KaTeX:</strong> ${esc(liveErrs.slice(0, 3).map(e => `${e.field}: ${e.message}`).join(' · '))}</div>
              <div class="btn-group">
                <button type="button" class="btn btn-xs btn-success" id="btnQeQuickFixLatex">🔧 Tự sửa mã LaTeX ngay</button>
                <button type="button" class="btn btn-xs btn-warning" id="btnQeAiRewriteLatex">✨ AI viết lại LaTeX chuẩn</button>
              </div>
            </div>`
          : '';

        previewEl.innerHTML = `<div style="font-size:11px;color:#0f766e;font-weight:700;margin-bottom:4px;">👁️ Xem trước hiển thị chuẩn Sách giáo khoa (KaTeX):</div>
          ${liveErrHtml}<div>${renderRich(stem)}</div>${extraHtml}${solHtml}`;

        const btnQuickFix = previewEl.querySelector('#btnQeQuickFixLatex');
        if (btnQuickFix) {
          btnQuickFix.addEventListener('click', () => {
            const topNormBtn = modal.querySelector('#btnQeNormOffline');
            if (topNormBtn) topNormBtn.click();
          });
        }
        const btnAiRewrite = previewEl.querySelector('#btnQeAiRewriteLatex');
        if (btnAiRewrite) {
          btnAiRewrite.addEventListener('click', () => {
            const topAiBtn = modal.querySelector('#btnQeNormAi');
            if (topAiBtn) topAiBtn.click();
          });
        }
      };

      const renderTypeSpecific = () => {
        const t = modal.querySelector('#qeType').value;
        const box = modal.querySelector('#qeTypeSpecific');
        const bindMathFieldToggles = (root) => {
          (root || box).querySelectorAll('.qe-math-field').forEach(wrap => {
            const prevEl = wrap.querySelector('.qe-math-preview');
            const inpEl = wrap.querySelector('input');
            if (!prevEl || !inpEl) return;
            prevEl.addEventListener('click', () => {
              prevEl.style.display = 'none';
              inpEl.style.display = 'block';
              inpEl.focus();
            });
            inpEl.addEventListener('blur', () => {
              const v = inpEl.value.trim();
              if (v) {
                prevEl.innerHTML = ExamApp.MathRenderer.renderRichContent(v);
                inpEl.style.display = 'none';
                prevEl.style.display = 'block';
              }
            });
          });
        };

        if (t === 'mcq') {
          const opts = q.options || ['', '', '', ''];
          box.innerHTML = `
            <div class="grid-2">
              ${['A', 'B', 'C', 'D'].map((ltr, i) => {
                const rawVal = opts[i] || '';
                const hasTxt = Boolean(String(rawVal).trim());
                return `
                <div class="form-group qe-math-field">
                  <label>Phương án ${ltr}</label>
                  <div class="qe-math-preview form-control" title="Bấm để sửa phương án ${ltr}" style="min-height:36px;height:auto;cursor:text;background:#ffffff;line-height:1.5;display:${hasTxt ? 'block' : 'none'};">${hasTxt ? ExamApp.MathRenderer.renderRichContent(rawVal) : ''}</div>
                  <input type="text" class="form-control qe-opt" data-idx="${i}" value="${esc(rawVal)}" style="display:${hasTxt ? 'none' : 'block'};">
                </div>`;
              }).join('')}
            </div>
            <div class="form-group" style="margin-top:8px;max-width:200px;">
              <label>Đáp án đúng</label>
              <select class="form-control" id="qeMcqAns">
                ${['A', 'B', 'C', 'D'].map(ltr => `<option value="${ltr}" ${q.answer === ltr ? 'selected' : ''}>${ltr}</option>`).join('')}
              </select>
            </div>
          `;
          bindMathFieldToggles(box);
        } else if (t === 'tf') {
          const items = q.tfItems || [
            { text: '', correct: true, level: 'biet' },
            { text: '', correct: true, level: 'hieu' },
            { text: '', correct: false, level: 'hieu' },
            { text: '', correct: false, level: 'vd' }
          ];
          box.innerHTML = items.map((it, i) => {
            const ch = String.fromCharCode(97 + i);
            const rawVal = it.text || '';
            const hasTxt = Boolean(String(rawVal).trim());
            return `<div class="qe-math-field" style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
              <strong style="width:24px;">${ch})</strong>
              <div class="qe-math-preview form-control" title="Bấm để sửa mệnh đề ${ch})" style="flex:1;min-width:180px;min-height:36px;height:auto;cursor:text;background:#ffffff;line-height:1.5;display:${hasTxt ? 'block' : 'none'};">${hasTxt ? ExamApp.MathRenderer.renderRichContent(rawVal) : ''}</div>
              <input type="text" class="form-control qe-tf-text" data-idx="${i}" value="${esc(rawVal)}" placeholder="Nội dung mệnh đề ${ch})" style="flex:1;min-width:180px;display:${hasTxt ? 'none' : 'block'};">
              <select class="form-control qe-tf-ans" data-idx="${i}" style="width:96px;">
                <option value="true" ${it.correct ? 'selected' : ''}>Đúng</option>
                <option value="false" ${!it.correct ? 'selected' : ''}>Sai</option>
              </select>
              <select class="form-control qe-tf-lv" data-idx="${i}" style="width:105px;">
                <option value="biet" ${it.level === 'biet' ? 'selected' : ''}>Biết</option>
                <option value="hieu" ${it.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                <option value="vd" ${it.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
              </select>
            </div>`;
          }).join('');
          bindMathFieldToggles(box);
        } else if (t === 'short') {
          const rawAns = q.answer || '';
          const hasAns = Boolean(String(rawAns).trim());
          box.innerHTML = `
            <div class="form-group qe-math-field" style="max-width:320px;">
              <label>Đáp số đúng (Trả lời ngắn)</label>
              <div class="qe-math-preview form-control" title="Bấm để sửa đáp số" style="min-height:36px;height:auto;cursor:text;background:#ffffff;line-height:1.5;display:${hasAns ? 'block' : 'none'};">${hasAns ? ExamApp.MathRenderer.renderRichContent(rawAns) : ''}</div>
              <input type="text" class="form-control" id="qeShortAns" value="${esc(rawAns)}" placeholder="Ví dụ: 18 hoặc 2,5" style="display:${hasAns ? 'none' : 'block'};">
            </div>
          `;
          bindMathFieldToggles(box);
        } else {
          const rb = q.rubric || [{ step: '', point: 0.5 }, { step: '', point: 0.5 }];
          box.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label style="font-size:12.5px;font-weight:600;">Hướng dẫn chấm chi tiết (Bội số 0,25 điểm)</label>
              <button type="button" class="btn btn-xs btn-soft" id="btnAddRubricStep">+ Thêm ý chấm</button>
            </div>
            <div id="qeRubricList">
              ${rb.map((r, i) => {
                const hasText = Boolean(String(r.step || '').trim());
                return `
                <div class="qe-rb-item" style="margin-bottom:6px;">
                  <div style="display:flex;gap:8px;align-items:stretch;">
                    <div class="qe-rb-preview form-control" title="Bấm để chỉnh sửa nội dung ý chấm" style="flex:1;min-height:36px;height:auto;cursor:text;background:#ffffff;line-height:1.5;display:${hasText ? 'block' : 'none'};">${hasText ? ExamApp.MathRenderer.renderRichContent(r.step) : ''}</div>
                    <input type="text" class="form-control qe-rb-step" data-idx="${i}" value="${esc(r.step || '')}" placeholder="Nội dung bước giải (hỗ trợ LaTeX $...$)..." style="flex:1;display:${hasText ? 'none' : 'block'};">
                    <input type="number" step="0.25" min="0" class="form-control qe-rb-pt" data-idx="${i}" value="${r.point || 0.25}" style="width:90px;flex-shrink:0;">
                  </div>
                </div>`;
              }).join('')}
            </div>
          `;
          const bindRubricItemToggle = (itemEl) => {
            if (!itemEl) return;
            const prevEl = itemEl.querySelector('.qe-rb-preview');
            const inpEl = itemEl.querySelector('.qe-rb-step');
            if (!prevEl || !inpEl) return;
            prevEl.addEventListener('click', () => {
              prevEl.style.display = 'none';
              inpEl.style.display = 'block';
              inpEl.focus();
            });
            inpEl.addEventListener('blur', () => {
              const v = inpEl.value.trim();
              if (v) {
                prevEl.innerHTML = ExamApp.MathRenderer.renderRichContent(v);
                inpEl.style.display = 'none';
                prevEl.style.display = 'block';
              }
            });
          };
          box.querySelectorAll('.qe-rb-item').forEach(bindRubricItemToggle);
          box.querySelector('#btnAddRubricStep').addEventListener('click', () => {
            const list = box.querySelector('#qeRubricList');
            const idx = list.children.length;
            const div = document.createElement('div');
            div.className = 'qe-rb-item';
            div.style.cssText = 'margin-bottom:6px;';
            div.innerHTML = `<div style="display:flex;gap:8px;align-items:stretch;"><div class="qe-rb-preview form-control" title="Bấm để chỉnh sửa nội dung ý chấm" style="flex:1;min-height:36px;height:auto;cursor:text;background:#ffffff;line-height:1.5;display:none;"></div><input type="text" class="form-control qe-rb-step" data-idx="${idx}" placeholder="Nội dung bước giải (hỗ trợ LaTeX $...$)..." style="flex:1;"><input type="number" step="0.25" min="0" class="form-control qe-rb-pt" data-idx="${idx}" value="0.25" style="width:90px;flex-shrink:0;"></div>`;
            list.appendChild(div);
            bindRubricItemToggle(div);
            const newInp = div.querySelector('.qe-rb-step');
            if (newInp) newInp.focus();
          });
        }
      };

      populateUnitsAndComps();
      renderTypeSpecific();
      renderLivePreview();

      modal.querySelector('#qeSubject').addEventListener('change', populateUnitsAndComps);
      modal.querySelector('#qeGrade').addEventListener('change', populateUnitsAndComps);
      modal.querySelector('#qeType').addEventListener('change', () => {
        renderTypeSpecific();
        renderLivePreview();
      });
      modal.querySelector('#qeContent').addEventListener('input', renderLivePreview);
      modal.querySelector('#qeSolution').addEventListener('input', renderLivePreview);
      const qeTypeBox = modal.querySelector('#qeTypeSpecific');
      if (qeTypeBox) {
        qeTypeBox.addEventListener('input', renderLivePreview);
        qeTypeBox.addEventListener('change', renderLivePreview);
      }

      const normSgkFn = (val) => (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
        ? ExamApp.MathRenderer.normalizeSgkMathText(val)
        : String(val || '');

      const applyNormalizedFields = (normFn) => {
        let changedCnt = 0;
        const applyInp = (el) => {
          if (!el) return;
          const prev = el.value;
          const next = normFn(prev);
          if (next !== prev) {
            el.value = next;
            changedCnt++;
          }
        };
        applyInp(modal.querySelector('#qeContent'));
        applyInp(modal.querySelector('#qeSolution'));
        modal.querySelectorAll('.qe-opt').forEach(applyInp);
        modal.querySelectorAll('.qe-tf-text').forEach(applyInp);
        applyInp(modal.querySelector('#qeShortAns'));
        modal.querySelectorAll('.qe-rb-step').forEach(applyInp);
        renderLivePreview();
        return changedCnt;
      };

      modal.querySelector('#btnQeNormOffline').addEventListener('click', () => {
        const cnt = applyNormalizedFields(normSgkFn);
        ExamApp.App.showToast(
          cnt > 0 ? `Đã chuẩn hóa công thức chuẩn SGK cho ${cnt} mục nội dung!` : 'Các công thức trong câu hỏi đã đúng chuẩn SGK.',
          'success'
        );
      });

      modal.querySelector('#btnQeNormAi').addEventListener('click', () => {
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          const btnAiNorm = modal.querySelector('#btnQeNormAi');
          const oldTxt = btnAiNorm.textContent;
          btnAiNorm.disabled = true;
          btnAiNorm.textContent = 'AI đang chuẩn hóa...';
          try {
            const draft = collectCurrentEditorDraft();
            const payload = Object.assign({}, draft, {
              id: draft.id || 'qe_live_draft'
            });
            const fixedArr = await ExamApp.GeminiAI.fixFormulasAndAnswersWithAI([payload], draft.subject, draft.grade);
            const fx = Array.isArray(fixedArr) ? fixedArr[0] : null;
            let updatedCnt = 0;
            if (fx) {
              const setIfChanged = (el, nextVal) => {
                if (!el) return;
                const clean = normSgkFn(nextVal);
                if (clean !== el.value) {
                  el.value = clean;
                  updatedCnt++;
                }
              };
              if (fx.content && String(fx.content).trim()) {
                setIfChanged(modal.querySelector('#qeContent'), fx.content);
              }
              if (fx.solution !== undefined) {
                setIfChanged(modal.querySelector('#qeSolution'), fx.solution || '');
              }
              if (draft.type === 'mcq' && Array.isArray(fx.options) && fx.options.length === 4) {
                modal.querySelectorAll('.qe-opt').forEach((el, i) => {
                  setIfChanged(el, cleanOptText(fx.options[i] || ''));
                });
                if (fx.answer && ['A', 'B', 'C', 'D'].includes(String(fx.answer).toUpperCase())) {
                  const ansEl = modal.querySelector('#qeMcqAns');
                  if (ansEl && ansEl.value !== String(fx.answer).toUpperCase()) {
                    ansEl.value = String(fx.answer).toUpperCase();
                    updatedCnt++;
                  }
                }
              } else if (draft.type === 'tf' && Array.isArray(fx.tfItems) && fx.tfItems.length === 4) {
                const txtEls = modal.querySelectorAll('.qe-tf-text');
                const ansEls = modal.querySelectorAll('.qe-tf-ans');
                fx.tfItems.forEach((it, i) => {
                  if (txtEls[i]) setIfChanged(txtEls[i], cleanTfText(it.text || ''));
                  if (ansEls[i] && typeof it.correct === 'boolean') {
                    const nv = it.correct ? 'true' : 'false';
                    if (ansEls[i].value !== nv) { ansEls[i].value = nv; updatedCnt++; }
                  }
                });
              } else if (draft.type === 'short' && fx.answer !== undefined) {
                setIfChanged(modal.querySelector('#qeShortAns'), String(fx.answer));
              } else if (draft.type === 'essay' && Array.isArray(fx.rubric) && fx.rubric.length > 0) {
                const stEls = modal.querySelectorAll('.qe-rb-step');
                fx.rubric.forEach((r, i) => {
                  if (stEls[i]) setIfChanged(stEls[i], r.step || '');
                });
              }
              renderLivePreview();
            } else {
              updatedCnt = applyNormalizedFields(normSgkFn);
            }
            ExamApp.App.showToast(
              updatedCnt > 0 ? `✅ AI đã chuẩn hóa công thức chuẩn SGK cho ${updatedCnt} mục nội dung!` : '✅ AI xác nhận toàn bộ công thức & đáp án câu hỏi đã chuẩn SGK!',
              'success'
            );
          } catch (err) {
            ExamApp.App.showToast('Lỗi AI chuẩn hóa: ' + err.message, 'error');
          } finally {
            btnAiNorm.disabled = false;
            btnAiNorm.textContent = oldTxt;
          }
        });
      });

      const applyFixedObjToEditor = (fx, draftType) => {
        if (!fx || typeof fx !== 'object') return 0;
        let updatedCnt = 0;
        const setIfChanged = (el, nextVal) => {
          if (!el) return;
          const clean = normSgkFn(nextVal);
          if (clean !== el.value) {
            el.value = clean;
            updatedCnt++;
          }
        };
        if (fx.content && String(fx.content).trim()) setIfChanged(modal.querySelector('#qeContent'), fx.content);
        if (fx.solution !== undefined) setIfChanged(modal.querySelector('#qeSolution'), fx.solution || '');
        if (draftType === 'mcq' && Array.isArray(fx.options) && fx.options.length === 4) {
          modal.querySelectorAll('.qe-opt').forEach((el, i) => setIfChanged(el, cleanOptText(fx.options[i] || '')));
          if (fx.answer && ['A', 'B', 'C', 'D'].includes(String(fx.answer).toUpperCase())) {
            const ansEl = modal.querySelector('#qeMcqAns');
            if (ansEl && ansEl.value !== String(fx.answer).toUpperCase()) {
              ansEl.value = String(fx.answer).toUpperCase();
              updatedCnt++;
            }
          }
        } else if (draftType === 'tf' && Array.isArray(fx.tfItems) && fx.tfItems.length === 4) {
          const txtEls = modal.querySelectorAll('.qe-tf-text');
          const ansEls = modal.querySelectorAll('.qe-tf-ans');
          fx.tfItems.forEach((it, i) => {
            if (txtEls[i]) setIfChanged(txtEls[i], cleanTfText(it.text || ''));
            if (ansEls[i] && typeof it.correct === 'boolean') {
              const nv = it.correct ? 'true' : 'false';
              if (ansEls[i].value !== nv) { ansEls[i].value = nv; updatedCnt++; }
            }
          });
        } else if (draftType === 'short' && fx.answer !== undefined) {
          setIfChanged(modal.querySelector('#qeShortAns'), String(fx.answer));
        } else if (draftType === 'essay' && Array.isArray(fx.rubric) && fx.rubric.length > 0) {
          let stEls = modal.querySelectorAll('.qe-rb-step');
          const addStepBtn = modal.querySelector('#btnAddRubricStep');
          while (stEls.length < fx.rubric.length && addStepBtn) {
            addStepBtn.click();
            stEls = modal.querySelectorAll('.qe-rb-step');
          }
          const ptEls = modal.querySelectorAll('.qe-rb-pt');
          fx.rubric.forEach((r, i) => {
            if (stEls[i]) setIfChanged(stEls[i], r.step || '');
            if (ptEls[i] && Number(r.point) > 0 && Number(ptEls[i].value) !== Number(r.point)) {
              ptEls[i].value = Number(r.point);
              updatedCnt++;
            }
          });
        }
        if (fx.svg && String(fx.svg).trim()) {
          q.svg = String(fx.svg).trim();
          const visBox = modal.querySelector('#qeVisualPreview');
          if (visBox) {
            visBox.style.display = 'block';
            visBox.innerHTML = `${renderSafeVisualHtml(q, 220)}<div><button type="button" class="btn btn-xs btn-danger u-mt-4" id="btnClearVisual">Xóa hình vẽ đính kèm</button></div>`;
            const newClr = visBox.querySelector('#btnClearVisual');
            if (newClr) {
              newClr.addEventListener('click', () => {
                q.svg = '';
                q.imageDataUrl = '';
                visBox.style.display = 'none';
              });
            }
          }
          updatedCnt++;
        } else if (fx.svg === '' && q.svg) {
          q.svg = '';
          const visBox = modal.querySelector('#qeVisualPreview');
          if (visBox && !q.imageDataUrl) {
            visBox.style.display = 'none';
          }
          updatedCnt++;
        }
        renderLivePreview();
        return updatedCnt;
      };

      const btnSolveAi = modal.querySelector('#btnQeSolveAi');
      if (btnSolveAi) {
        btnSolveAi.addEventListener('click', () => {
          ExamApp.App.ensureAiKeyOrPrompt(async () => {
            const draft = collectDraftQuestion();
            if (!draft.content) {
              ExamApp.App.showToast('Vui lòng nhập nội dung đề bài trước khi nhờ AI tự giải.', 'warn');
              return;
            }
            const oldTxt = btnSolveAi.textContent;
            btnSolveAi.disabled = true;
            btnSolveAi.textContent = '🧠 AI đang tự giải bài chuẩn SGK...';
            try {
              const solved = await ExamApp.GeminiAI.solveQuestionWithAI(draft, draft.subject, draft.grade);
              const cnt = applyFixedObjToEditor(solved, draft.type);
              ExamApp.App.showToast(
                cnt > 0
                  ? `🧠 AI đã tự giải chi tiết chuẩn SGK và điền tự động vào ${cnt} mục! Thầy/cô xem trước rồi bấm "Lưu thay đổi".`
                  : '🧠 AI đã hoàn tất lời giải chuẩn SGK!',
                'success'
              );
            } catch (err) {
              ExamApp.App.showToast('Lỗi AI tự giải bài: ' + err.message, 'error');
            } finally {
              btnSolveAi.disabled = false;
              btnSolveAi.textContent = oldTxt;
            }
          });
        });
      }

      const btnVerifyAi = modal.querySelector('#btnQeVerifyAi');
      if (btnVerifyAi) {
        btnVerifyAi.addEventListener('click', () => {
          ExamApp.App.ensureAiKeyOrPrompt(async () => {
            const verifyBox = modal.querySelector('#qeVerifyBox');
            const oldTxt = btnVerifyAi.textContent;
            btnVerifyAi.disabled = true;
            btnVerifyAi.textContent = '🛡️ Đang đối chiếu SGK KNTT & tự giải...';
            if (verifyBox) {
              verifyBox.style.display = 'block';
              verifyBox.style.background = '#eff6ff';
              verifyBox.style.border = '1px solid #bfdbfe';
              verifyBox.style.color = '#1e3a8a';
              verifyBox.innerHTML = '⏳ <strong>AI đang tra cứu đối chiếu Bộ SGK thống nhất (KNTT) &amp; tự giải độc lập từng bước</strong> để kiểm tra độ chính xác kiến thức, YCCĐ, đáp án, từng ý Đúng–Sai, lời giải chi tiết và công thức KaTeX...';
            }
            try {
              const draft = collectCurrentEditorDraft();
              const res = await ExamApp.GeminiAI.verifySingleQuestionWithAI(draft);
              const isOk = res.status === 'ok';
              const isErr = res.status === 'error';
              const isAdv = res.knowledgeScope === 'advanced_verified';
              const bg = isOk ? '#f0fdf4' : (isErr ? '#fef2f2' : '#fffbeb');
              const bd = isOk ? '#86efac' : (isErr ? '#fca5a5' : '#fcd34d');
              const titleColor = isOk ? '#166534' : (isErr ? '#b91c1c' : '#92400e');
              const badgeTxt = isOk
                ? (isAdv ? '✅ CHÍNH XÁC · NÂNG CAO NGOÀI SGK (ĐÃ ĐỐI CHIẾU NGUỒN CHÍNH THỐNG)' : '✅ CHÍNH XÁC CHUẨN SGK KNTT')
                : (isErr ? '❌ PHÁT HIỆN SAI SÓT / CHƯA KHỚP NGUỒN CHUẨN' : '⚠️ CẦN LƯU Ý / CHỈNH SỬA');

              const chkItem = (lbl, obj, fullSpan) => {
                const ok = obj && obj.ok !== false;
                return `<div style="${fullSpan ? 'grid-column:1/-1;' : ''}padding:5px 8px;border-radius:5px;background:#ffffff;border:1px solid ${ok ? '#bbf7d0' : '#fecaca'};">
                  <strong style="color:${ok ? '#15803d' : '#dc2626'};">${ok ? '✓' : '✗'} ${lbl}:</strong>
                  <span style="color:#1e293b;">${ExamApp.MathRenderer.renderRichContent((obj && obj.note) || '')}</span>
                </div>`;
              };
              const c = res.checks || {};
              const scopePill = isAdv
                ? '<span class="badge badge-info" style="margin-right:6px;font-size:10.5px;">🎓 Kiến thức nâng cao ngoài SGK</span>'
                : (res.knowledgeScope === 'unverified'
                  ? '<span class="badge badge-vd" style="margin-right:6px;font-size:10.5px;">⚠️ Chưa khớp SGK / Nguồn chính thống</span>'
                  : '<span class="badge badge-biet" style="margin-right:6px;font-size:10.5px;">📚 Chuẩn SGK KNTT</span>');
              const refLineHtml = (res.textbookRef || scopePill)
                ? `<div style="margin-bottom:6px;padding:5px 8px;border-radius:5px;background:#eef2ff;border:1px solid #c7d2fe;font-size:12px;color:#1e3a8a;">
                    ${scopePill}${res.textbookRef ? `📖 <strong>Tham chiếu (${esc(res.bookName || 'KNTT')}):</strong> ${esc(res.textbookRef)}` : ''}${res.usedWebGrounding ? ' <span class="badge badge-info" style="margin-left:6px;font-size:10.5px;">🌐 Đã tra cứu Internet chính thống</span>' : ''}
                  </div>`
                : '';
              const srcList = Array.isArray(res.officialSources) && res.officialSources.length > 0
                ? res.officialSources
                : (Array.isArray(res.groundingSources) ? res.groundingSources : []);
              const srcHtml = srcList.length > 0
                ? `<div style="margin-top:6px;padding:5px 8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:5px;font-size:11.5px;color:#334155;"><strong>🌐 Nguồn chính thống đã đối chiếu:</strong> ${srcList.map(s => s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:#1d4ed8;margin-right:8px;">${esc(s.title)}</a>` : `<span style="margin-right:8px;">• ${esc(s.title)}</span>`).join('')}</div>`
                : '';
              const issuesHtml = (res.issues && res.issues.length > 0)
                ? `<ul style="margin:6px 0 0 18px;padding:0;color:#991b1b;">${res.issues.map(it => `<li>${ExamApp.MathRenderer.renderRichContent(it)}</li>`).join('')}</ul>`
                : '';

              if (verifyBox) {
                verifyBox.style.display = 'block';
                verifyBox.style.background = bg;
                verifyBox.style.border = `1px solid ${bd}`;
                verifyBox.style.color = '#1e293b';
                verifyBox.innerHTML = `
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
                    <strong style="color:${titleColor};">${badgeTxt} — ${esc(res.summary)}</strong>
                    ${res.fixed ? `<button type="button" class="btn btn-xs btn-primary" id="btnQeApplyVerifyFix">🔧 Áp dụng bản sửa của AI</button>` : ''}
                  </div>
                  ${refLineHtml}
                  <div class="grid-2" style="gap:6px;font-size:12px;">
                    ${chkItem('📚 Bộ SGK thống nhất KNTT & YCCĐ', c.textbook, !c.advancedSources)}
                    ${c.advancedSources ? chkItem('🌐 Nguồn chính thống Internet (kiến thức nâng cao)', c.advancedSources) : ''}
                    ${chkItem('Đề bài', c.stem)}
                    ${chkItem('Đáp án', c.answer)}
                    ${chkItem('Lời giải', c.solution)}
                    ${chkItem('Công thức / Kí hiệu SGK', c.formula)}
                  </div>
                  ${issuesHtml}
                  ${srcHtml}
                `;
                const applyFixBtn = verifyBox.querySelector('#btnQeApplyVerifyFix');
                if (applyFixBtn && res.fixed) {
                  applyFixBtn.addEventListener('click', () => {
                    const cnt = applyFixedObjToEditor(res.fixed, draft.type);
                    ExamApp.App.showToast(
                      cnt > 0
                        ? `✅ Đã áp dụng bản sửa chính xác chuẩn SGK KNTT vào ${cnt} mục! Thầy/cô xem trước rồi bấm "Lưu thay đổi".`
                        : '✅ Nội dung câu hỏi đã khớp với bản chuẩn hóa SGK KNTT của AI!',
                      'success'
                    );
                  });
                }
              }
              ExamApp.App.showToast(
                isOk ? '✅ AI kiểm định: Kiến thức, đáp án, lời giải và công thức đều chính xác chuẩn SGK KNTT!' : `⚠️ AI phát hiện ${res.issues.length || 1} điểm cần chỉnh sửa — xem chi tiết trong khung kiểm định.`,
                isOk ? 'success' : 'warn'
              );
            } catch (err) {
              if (verifyBox) {
                verifyBox.style.display = 'block';
                verifyBox.style.background = '#fef2f2';
                verifyBox.style.border = '1px solid #fca5a5';
                verifyBox.style.color = '#b91c1c';
                verifyBox.textContent = 'Lỗi AI kiểm định câu hỏi: ' + err.message;
              }
              ExamApp.App.showToast('Lỗi AI kiểm tra tính chính xác: ' + err.message, 'error');
            } finally {
              btnVerifyAi.disabled = false;
              btnVerifyAi.textContent = oldTxt;
            }
          });
        });
      }

      modal.querySelectorAll('[data-ins]').forEach(btn => {
        btn.addEventListener('click', () => {
          const ta = modal.querySelector('#qeContent');
          const ins = btn.getAttribute('data-ins');
          const start = ta.selectionStart || 0;
          const end = ta.selectionEnd || 0;
          ta.value = ta.value.slice(0, start) + ins + ta.value.slice(end);
          ta.focus();
          renderLivePreview();
        });
      });

      const collectCurrentEditorDraft = () => {
        const curType = modal.querySelector('#qeType').value;
        const unitVal = (modal.querySelector('#qeUnit').value || '|').split('|');
        const rawAudio = (modal.querySelector('#qeAudioUrl') ? modal.querySelector('#qeAudioUrl').value : '').trim();
        const normAudio = (ExamApp.PracticeExport && typeof ExamApp.PracticeExport.normalizeAudioUrl === 'function')
          ? ExamApp.PracticeExport.normalizeAudioUrl(rawAudio)
          : rawAudio;
        const curDraft = Object.assign({}, q, {
          subject: modal.querySelector('#qeSubject').value,
          grade: Number(modal.querySelector('#qeGrade').value),
          chapterId: unitVal[0] || q.chapterId || '',
          unitId: unitVal[1] || q.unitId || '',
          type: curType,
          level: modal.querySelector('#qeLevel').value,
          competency: modal.querySelector('#qeComp').value,
          content: modal.querySelector('#qeContent').value,
          solution: modal.querySelector('#qeSolution').value,
          passageGroup: (modal.querySelector('#qePassageGroup') ? modal.querySelector('#qePassageGroup').value : '').trim(),
          passageTitle: (modal.querySelector('#qePassageTitle') ? modal.querySelector('#qePassageTitle').value : '').trim(),
          passageText: (modal.querySelector('#qePassageText') ? modal.querySelector('#qePassageText').value : '').trim(),
          audioUrl: normAudio,
          audioMaxPlays: Math.max(0, Math.min(20, Math.floor(Number(modal.querySelector('#qeAudioMaxPlays') ? modal.querySelector('#qeAudioMaxPlays').value : 0) || 0)))
        });
        if (curType === 'mcq') {
          curDraft.options = Array.from(modal.querySelectorAll('.qe-opt')).map(el => el.value);
          const ansEl = modal.querySelector('#qeMcqAns');
          if (ansEl) curDraft.answer = ansEl.value;
        } else if (curType === 'tf') {
          curDraft.tfItems = Array.from(modal.querySelectorAll('.qe-tf-text')).map((el, i) => ({
            text: el.value,
            correct: modal.querySelectorAll('.qe-tf-ans')[i].value === 'true',
            level: modal.querySelectorAll('.qe-tf-lv')[i].value
          }));
        } else if (curType === 'short') {
          const shortEl = modal.querySelector('#qeShortAns');
          if (shortEl) curDraft.answer = shortEl.value.trim();
        } else if (curType === 'essay') {
          const steps = modal.querySelectorAll('.qe-rb-step');
          const pts = modal.querySelectorAll('.qe-rb-pt');
          curDraft.rubric = Array.from(steps).map((s, i) => ({
            step: s.value,
            point: parseFloat(pts[i].value) || 0.25
          }));
        }
        return curDraft;
      };

      const qeSubjEl = modal.querySelector('#qeSubject');
      const qeChemEl = modal.querySelector('#qeChemTools');
      if (qeSubjEl && qeChemEl) {
        qeSubjEl.addEventListener('change', () => {
          qeChemEl.style.display = (qeSubjEl.value === 'chem' || qeSubjEl.value === 'khtn') ? 'inline-flex' : 'none';
        });
      }
      const qeAudioInp = modal.querySelector('#qeAudioUrl');
      const qeAudioPrev = modal.querySelector('#qeAudioPreviewWrap');
      const refreshAudioPreview = () => {
        if (!qeAudioInp || !qeAudioPrev) return;
        const raw = qeAudioInp.value.trim();
        const url = (ExamApp.PracticeExport && typeof ExamApp.PracticeExport.normalizeAudioUrl === 'function')
          ? ExamApp.PracticeExport.normalizeAudioUrl(raw)
          : (/^https?:\/\/\S+$/i.test(raw) ? raw : '');
        if (!url) {
          qeAudioPrev.style.display = 'none';
          qeAudioPrev.innerHTML = '';
          return;
        }
        qeAudioPrev.style.display = 'block';
        qeAudioPrev.innerHTML = `<audio controls preload="none" style="width:100%;height:34px;" src="${esc(url)}"></audio>`;
      };
      if (qeAudioInp) {
        qeAudioInp.addEventListener('input', refreshAudioPreview);
        refreshAudioPreview();
      }

      modal.querySelector('#btnOpenGraphFromEditor').addEventListener('click', () => {
        const curDraft = collectCurrentEditorDraft();
        openGraphModal((svgStr) => {
          curDraft.svg = svgStr;
          curDraft.imageDataUrl = '';
          openQuestionEditor(curDraft, onSaved, eOpts);
        });
      });

      modal.querySelector('#btnOpenSolidFromEditor').addEventListener('click', () => {
        const curDraft = collectCurrentEditorDraft();
        openSolidGeometryModal((svgStr) => {
          curDraft.svg = svgStr;
          curDraft.imageDataUrl = '';
          openQuestionEditor(curDraft, onSaved, eOpts);
        });
      });

      modal.querySelector('#qeImgUpload').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          q.imageDataUrl = reader.result;
          q.svg = '';
          const box = modal.querySelector('#qeVisualPreview');
          box.style.display = 'block';
          box.innerHTML = `${renderSafeVisualHtml(q, 220)}<div><button type="button" class="btn btn-xs btn-danger u-mt-4" id="btnClearVisual">Xóa hình vẽ</button></div>`;
          box.querySelector('#btnClearVisual').addEventListener('click', () => {
            q.svg = ''; q.imageDataUrl = ''; box.style.display = 'none';
          });
        };
        reader.readAsDataURL(file);
      });

      const clrBtn = modal.querySelector('#btnClearVisual');
      if (clrBtn) {
        clrBtn.addEventListener('click', () => {
          q.svg = ''; q.imageDataUrl = '';
          modal.querySelector('#qeVisualPreview').style.display = 'none';
        });
      }

      modal.querySelector('#btnSaveQuestion').addEventListener('click', async () => {
        const content = modal.querySelector('#qeContent').value.trim();
        if (!content) {
          ExamApp.App.showToast('Vui lòng nhập nội dung câu hỏi.', 'warn');
          return;
        }
        const unitVal = (modal.querySelector('#qeUnit').value || '|').split('|');
        q.subject = (slotLock && slotLock.subject) || modal.querySelector('#qeSubject').value;
        q.grade = Number((slotLock && slotLock.grade) || modal.querySelector('#qeGrade').value);
        q.chapterId = (slotLock && slotLock.chapterId) || unitVal[0] || '';
        q.unitId = (slotLock && slotLock.unitId) || unitVal[1] || '';
        q.type = (slotLock && slotLock.type) || modal.querySelector('#qeType').value;
        q.level = (slotLock && slotLock.type !== 'tf' && slotLock.level) || modal.querySelector('#qeLevel').value;
        q.competency = modal.querySelector('#qeComp').value;
        q.content = content;
        q.solution = modal.querySelector('#qeSolution').value.trim();
        const pgVal = (modal.querySelector('#qePassageGroup') ? modal.querySelector('#qePassageGroup').value : '').trim();
        const ptVal = (modal.querySelector('#qePassageTitle') ? modal.querySelector('#qePassageTitle').value : '').trim();
        const pTxtVal = (modal.querySelector('#qePassageText') ? modal.querySelector('#qePassageText').value : '').trim();
        if (pgVal) q.passageGroup = pgVal; else delete q.passageGroup;
        if (ptVal) q.passageTitle = ptVal; else delete q.passageTitle;
        if (pTxtVal) q.passageText = pTxtVal; else delete q.passageText;
        const rawAudioVal = (modal.querySelector('#qeAudioUrl') ? modal.querySelector('#qeAudioUrl').value : '').trim();
        const normAudioVal = (ExamApp.PracticeExport && typeof ExamApp.PracticeExport.normalizeAudioUrl === 'function')
          ? ExamApp.PracticeExport.normalizeAudioUrl(rawAudioVal)
          : (/^https?:\/\/\S+$/i.test(rawAudioVal) ? rawAudioVal.slice(0, 500) : '');
        const maxPlaysVal = Math.max(0, Math.min(20, Math.floor(Number(modal.querySelector('#qeAudioMaxPlays') ? modal.querySelector('#qeAudioMaxPlays').value : 0) || 0)));
        if (normAudioVal) {
          q.audioUrl = normAudioVal;
          q.audioMaxPlays = maxPlaysVal;
        } else {
          delete q.audioUrl;
          delete q.audioMaxPlays;
        }

        if (q.type === 'mcq') {
          q.options = Array.from(modal.querySelectorAll('.qe-opt')).map(el => el.value);
          q.answer = modal.querySelector('#qeMcqAns').value;
        } else if (q.type === 'tf') {
          const lockedTfLevels = (slotLock && Array.isArray(slotLock.tfLevels) && slotLock.tfLevels.length === 4) ? slotLock.tfLevels : null;
          q.tfItems = Array.from(modal.querySelectorAll('.qe-tf-text')).map((el, i) => ({
            text: el.value,
            correct: modal.querySelectorAll('.qe-tf-ans')[i].value === 'true',
            level: (lockedTfLevels && ['biet', 'hieu', 'vd'].includes(lockedTfLevels[i]))
              ? lockedTfLevels[i]
              : modal.querySelectorAll('.qe-tf-lv')[i].value
          }));
        } else if (q.type === 'short') {
          q.answer = modal.querySelector('#qeShortAns').value.trim();
        } else if (q.type === 'essay') {
          const steps = modal.querySelectorAll('.qe-rb-step');
          const pts = modal.querySelectorAll('.qe-rb-pt');
          q.rubric = Array.from(steps).map((s, i) => ({
            step: s.value.trim(),
            point: parseFloat(pts[i].value) || 0.25
          })).filter(r => r.step);
        }

        let forkedLocalCopy = false;
        let savePayload = q;
        if (isEdit && savePayload._source === 'cloud' && ExamApp.CloudBank && !ExamApp.CloudBank.canModifyQuestion(savePayload)) {
          // Tạo bản sao chỉnh sửa riêng để giáo viên luôn sửa được câu ngay trên đề mà không ghi đè bản gốc của đồng nghiệp
          savePayload = Object.assign({}, savePayload, {
            id: undefined,
            _source: 'local',
            authorUid: undefined,
            authorName: undefined
          });
          forkedLocalCopy = true;
        }
        // Tự động phân loại bổ sung Bài học, Chương, Mức độ, Mã năng lực nếu thầy/cô để trống
        if (ExamApp.CloudBank && typeof ExamApp.CloudBank.autoClassifyQuestionForSharedBank === 'function') {
          const clsInfo = ExamApp.CloudBank.autoClassifyQuestionForSharedBank(savePayload);
          if (clsInfo && clsInfo.prepared) {
            if (!savePayload.chapterId && clsInfo.prepared.chapterId) savePayload.chapterId = clsInfo.prepared.chapterId;
            if (!savePayload.unitId && clsInfo.prepared.unitId) savePayload.unitId = clsInfo.prepared.unitId;
            if (!savePayload.level && clsInfo.prepared.level) savePayload.level = clsInfo.prepared.level;
            if (!savePayload.competency && clsInfo.prepared.competency) savePayload.competency = clsInfo.prepared.competency;
          }
        }
        // Kiểm tra trùng lặp với Ngân hàng câu hỏi dùng chung trước khi đồng bộ
        let allowCloudPush = !forkedLocalCopy;
        if (!isEdit && ExamApp.CloudBank && typeof ExamApp.CloudBank.findSharedBankDuplicate === 'function') {
          const dupHit = ExamApp.CloudBank.findSharedBankDuplicate(savePayload, null, 0.80);
          if (dupHit) {
            const matchSnip = String((dupHit.match && dupHit.match.content) || '').replace(/\s+/g, ' ').slice(0, 140);
            const proceed = await ExamApp.App.confirmDialog(
              `Phát hiện câu hỏi ${dupHit.reason}:\n"${matchSnip}..."\n\nNếu tiếp tục, câu hỏi sẽ chỉ lưu cục bộ (không đẩy trùng lên Ngân hàng dùng chung).`,
              { title: '⚠️ Cảnh báo câu hỏi trùng lặp', okText: 'Vẫn lưu cục bộ', cancelText: 'Quay lại sửa' }
            );
            if (!proceed) return;
            allowCloudPush = false;
          }
        }
        const savedQ = ExamApp.Store.upsertQuestion(savePayload);
        ExamApp.App.closeModal();
        if (allowCloudPush && ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().signedIn) {
          if (ExamApp.CloudBank.canModifyQuestion(savedQ)) {
            ExamApp.CloudBank.upsertCloudQuestion(savedQ)
              .then(ok => {
                if (ok) ExamApp.App.showToast('☁️ Đã kiểm tra, phân loại & tự động cập nhật vào Ngân hàng câu hỏi dùng chung!', 'success');
              })
              .catch(err => console.warn('Shared bank sync question failed:', err));
          }
        }
        ExamApp.App.showToast(
          forkedLocalCopy
            ? 'Đã lưu bản chỉnh sửa riêng của câu hỏi, khớp Ma trận & cập nhật Bảng đặc tả!'
            : (isEdit ? (slotLock ? 'Đã cập nhật câu hỏi khớp Ma trận & đồng bộ Bảng đặc tả!' : 'Đã cập nhật câu hỏi.') : 'Đã thêm câu hỏi mới vào Ngân hàng.'),
          'success'
        );
        if (typeof onSaved === 'function') onSaved(savedQ);
      });
    });
  }

  function renderQuestionCard(q, opts) {
    const o = opts || {};
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const reveal = o.forceShowAnswers !== undefined ? Boolean(o.forceShowAnswers) : showAnswers;
    const lvLabel = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' }[q.level] || q.level;
    const lvCls = { biet: 'badge-biet', hieu: 'badge-hieu', vd: 'badge-vd' }[q.level] || 'badge-type';
    const typeShort = { mcq: 'NLC', tf: 'Đúng–Sai', short: 'TL ngắn', essay: 'Tự luận' }[q.type] || q.type;

    let bodyHtml = '';
    let hiddenAnswerInner = '';
    if (q.type === 'mcq') {
      const letters = ['A', 'B', 'C', 'D'];
      bodyHtml = `<div class="q-options-grid">
        ${(q.options || []).map((opt, i) => {
          const isC = String(q.answer || '').toUpperCase() === letters[i];
          return `<div class="q-option ${reveal && isC ? 'is-correct' : ''}"><strong>${letters[i]}.</strong> ${renderRich(cleanOptText(opt))}</div>`;
        }).join('')}
      </div>`;
      if (reveal && q.solution) {
        bodyHtml += `<div class="q-card-sol"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
      } else if (!reveal) {
        hiddenAnswerInner = `<div><strong>Đáp án đúng:</strong> <span class="badge badge-biet">${esc(q.answer || 'A')}</span></div>${q.solution ? `<div class="u-mt-4"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : ''}`;
      }
    } else if (q.type === 'tf') {
      bodyHtml = `<div class="tf-list">
        ${(q.tfItems || []).map((it, i) => {
          const ch = String.fromCharCode(97 + i);
          return `<div class="tf-item">
            <span><strong>${ch})</strong> ${renderRich(cleanTfText(it.text))}</span>
            ${reveal ? `<span style="white-space:nowrap;">
              ${it.level ? `<span class="badge badge-${it.level === 'biet' ? 'biet' : (it.level === 'hieu' ? 'hieu' : 'vd')}">${esc(it.level)}</span>` : ''}
              <strong style="margin-left:6px;color:${it.correct ? '#15803d' : '#b91c1c'};">${it.correct ? 'Đúng' : 'Sai'}</strong>
            </span>` : ''}
          </div>`;
        }).join('')}
      </div>`;
      if (reveal && q.solution) {
        bodyHtml += `<div class="q-card-sol"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
      } else if (!reveal) {
        const tfKeyTxt = (q.tfItems || []).map((it, i) => `${String.fromCharCode(97 + i)}) ${it.correct ? 'Đúng' : 'Sai'}`).join(' · ');
        hiddenAnswerInner = `<div><strong>Đáp án:</strong> ${esc(tfKeyTxt)}</div>${q.solution ? `<div class="u-mt-4"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : ''}`;
      }
    } else if (q.type === 'short') {
      if (reveal) {
        bodyHtml = `<div class="u-mt-6"><strong>Đáp số:</strong> <span class="badge badge-biet">${renderRich(q.answer)}</span></div>`;
        if (q.solution) bodyHtml += `<div class="q-card-sol"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
      } else {
        hiddenAnswerInner = `<div><strong>Đáp số:</strong> <span class="badge badge-biet">${renderRich(q.answer)}</span></div>${q.solution ? `<div class="u-mt-4"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : ''}`;
      }
    } else if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      const rubricMarkup = `<div style="font-size:12.5px;color:#334155;">
        <strong>Hướng dẫn chấm:</strong>
        <ul class="rubric-list">${q.rubric.map(r => `<li>${renderRich(r.step || '')} (<em>${r.point}đ</em>)</li>`).join('')}</ul>
      </div>`;
      if (reveal) bodyHtml = `<div class="u-mt-6">${rubricMarkup}</div>`;
      else hiddenAnswerInner = rubricMarkup;
    } else if (q.type === 'essay' && q.solution) {
      if (reveal) bodyHtml = `<div class="q-card-sol"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
      else hiddenAnswerInner = `<div><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
    }

    if (!reveal && hiddenAnswerInner) {
      bodyHtml += `<details class="q-hidden-sol"><summary>👁️ Xem đáp án &amp; lời giải</summary><div class="q-hidden-sol-body">${hiddenAnswerInner}</div></details>`;
    }

    const visInner = renderSafeVisualHtml(q, 180);
    const visual = visInner ? `<div class="svg-holder">${visInner}</div>` : '';
    const unitInfo = getUnitDisplay(q.subject, q.grade, q.unitId);
    const isChecked = selectedIds.has(q.id);
    const isStarred = getStarredSet().has(q.id);
    const canMod = !(ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function') || ExamApp.CloudBank.canModifyQuestion(q);
    const sharedBadge = q._source === 'cloud'
      ? `<span class="badge badge-cloud" title="Ngân hàng Đám mây dùng chung${q.authorName ? ' · ' + esc(q.authorName) : ''}${q.sourceFile ? ' · ' + esc(q.sourceFile) : ''}">☁️ Dùng chung${q.authorName ? ' · ' + esc(q.authorName) : ''}</span>`
      : (q._source === 'seed'
        ? '<span class="badge badge-biet" title="Ngân hàng có sẵn trên web">📦 Có sẵn</span>'
        : '<span class="badge badge-local" title="Lưu cục bộ trên máy này">💻 Cục bộ</span>');
    const usedCnt = Number(q.usedCount) || 0;
    const usageBadge = (q.lastUsedLabel || usedCnt > 0)
      ? `<span class="badge badge-hieu" title="Đã dùng: ${esc(q.lastUsedLabel || (usedCnt + ' lần'))}">📅 ${esc(q.lastUsedLabel || (usedCnt + ' lần'))}</span>`
      : '';
    const audioBadge = q.audioUrl
      ? `<span class="badge" style="background:#eef2ff;color:#3730a3;font-weight:700;" title="Có file nghe Audio Listening${q.audioMaxPlays > 0 ? ' · tối đa ' + q.audioMaxPlays + ' lần' : ''}">🎧 Audio${q.audioMaxPlays > 0 ? ` (${q.audioMaxPlays}×)` : ''}</span>`
      : '';
    const audioPlayerHtml = q.audioUrl && /^https?:\/\/\S+$/i.test(String(q.audioUrl))
      ? `<div style="margin:6px 0 8px;padding:6px 10px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:8px;">
          <audio controls preload="none" style="width:100%;height:32px;" src="${esc(q.audioUrl)}"></audio>
        </div>`
      : '';
    const latexErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
      ? ExamApp.MathRenderer.detectQuestionLatexErrors(q)
      : [];
    const latexErrBadge = latexErrs.length > 0
      ? `<span class="badge" style="background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;font-weight:700;" title="${esc(latexErrs.slice(0, 3).map(e => e.field + ': ' + e.message).join(' · '))}">⚠️ ${latexErrs.length} lỗi LaTeX</span>`
      : '';

    return `<div class="q-card ${isChecked ? 'is-selected' : ''} ${isStarred ? 'is-starred' : ''}" data-qid="${esc(q.id)}">
      <div class="q-card-head">
        <div class="q-card-tags">
          ${o.showSelection ? `<input type="checkbox" class="chk-q-sel" data-id="${esc(q.id)}" ${isChecked ? 'checked' : ''} aria-label="Chọn câu hỏi">` : ''}
          <span class="badge badge-type">${esc(ExamApp.Presets.getSubjectShortName(q.subject))} ${q.grade}</span>
          <span class="badge badge-type">${typeShort}</span>
          <span class="badge ${lvCls}">${lvLabel}</span>
          ${sharedBadge}
          ${usageBadge}
          ${audioBadge}
          ${latexErrBadge}
        </div>
        <div class="q-card-actions">
          ${o.showActions !== false ? `
            ${(latexErrs.length > 0 && canMod) ? `<button type="button" class="btn btn-xs btn-success btn-fix-latex-q" data-id="${esc(q.id)}" title="Tự động sửa lỗi dấu $ / $$ và chuẩn hóa công thức LaTeX SGK">🔧 Sửa LaTeX</button>` : ''}
            <button type="button" class="q-icon-btn btn-star-q ${isStarred ? 'is-active' : ''}" data-id="${esc(q.id)}" aria-label="Đánh dấu câu hay">${isStarred ? '★' : '☆'}</button>
            <button type="button" class="q-icon-btn btn-add-exam-q" data-id="${esc(q.id)}" aria-label="Đưa vào đề đang soạn">🎯</button>
            <button type="button" class="q-icon-btn btn-view-q" data-id="${esc(q.id)}" aria-label="Xem chi tiết">👁️</button>
            <button type="button" class="q-icon-btn btn-dup-q" data-id="${esc(q.id)}" aria-label="Nhân bản câu hỏi">📑</button>
            <button type="button" class="q-icon-btn btn-copy-q" data-id="${esc(q.id)}" aria-label="Copy câu hỏi">📋</button>
            ${canMod ? `<button type="button" class="q-icon-btn btn-edit-q" data-id="${esc(q.id)}" aria-label="Chỉnh sửa">✏️</button>` : ''}
            ${canMod ? `<button type="button" class="q-icon-btn is-danger btn-del-q" data-id="${esc(q.id)}" aria-label="Xóa">🗑️</button>` : ''}
          ` : ''}
        </div>
      </div>
      <div class="q-card-submeta">
        ${q.unitId
          ? `<span class="q-submeta-unit" title="${esc(unitInfo.full)}">📚 ${esc(unitInfo.full)}</span>`
          : '<span class="q-submeta-warn">⚠️ Chưa gắn bài học</span>'}
        ${q.competency ? `<span class="q-submeta-comp">· Năng lực: <strong>${esc(q.competency)}</strong></span>` : ''}
      </div>
      ${audioPlayerHtml}
      <div class="q-card-content">${renderRich(q.content)}</div>
      ${visual}
      ${bodyHtml}
    </div>`;
  }

  function renderBankTable(pageItems, totalFilteredCount) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const allPageChecked = pageItems.length > 0 && pageItems.every(q => selectedIds.has(q.id));
    const starredSet = getStarredSet();

    return `<div class="table-scroll">
      <table class="cv-table bank-inline-table" style="min-width:960px;">
        <thead>
          <tr>
            <th style="width:34px;text-align:center;"><input type="checkbox" id="chkSelectAllPage" ${allPageChecked ? 'checked' : ''} title="Chọn tất cả trang này (${totalFilteredCount} câu)"></th>
            <th style="width:42px;">STT</th>
            <th>Nội dung &amp; Đáp án</th>
            <th style="width:88px;">Môn</th>
            <th style="width:82px;">Lớp</th>
            <th style="width:205px;">Bài học</th>
            <th style="width:116px;">Dạng thức</th>
            <th style="width:96px;">Mức độ</th>
            <th style="width:74px;">NL</th>
            <th style="width:146px;">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${pageItems.map((q, idx) => {
            const comps = ExamApp.Presets.getCompetenciesBySubject(q.subject);
            const previewRaw = String(q.content || '');
            const previewShort = previewRaw.length > 165 ? previewRaw.slice(0, 163) + '…' : previewRaw;
            const canMod = !(ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function') || ExamApp.CloudBank.canModifyQuestion(q);
            const isStarred = starredSet.has(q.id);
            const srcHint = q._source === 'cloud'
              ? ` · <span class="badge badge-cloud" style="font-size:10px;padding:1px 5px;">☁️ ${esc(q.authorName || 'Cloud')}</span>`
              : (q._source === 'seed'
                ? ' · <span class="badge badge-seed" style="font-size:10px;padding:1px 5px;">📦 Web</span>'
                : ' · <span class="badge badge-local" style="font-size:10px;padding:1px 5px;">💻 Cục bộ</span>');
            const ansHint = !showAnswers
              ? '<span style="color:#64748b;">Đang ẩn đáp án</span>'
              : (q.type === 'mcq'
                ? `<span style="color:#15803d;font-weight:700;">ĐA: ${esc(q.answer || 'A')}</span>`
                : (q.type === 'tf'
                  ? `<span style="color:#1e40af;">${(q.tfItems || []).map((it, ii) => `${String.fromCharCode(97 + ii)})${it.correct ? 'Đ' : 'S'}`).join(' ')}</span>`
                  : (q.type === 'short' ? `<span style="color:#15803d;">ĐS: ${esc(q.answer || '')}</span>` : '<span class="u-muted">Tự luận</span>')));
            return `<tr>
              <td class="u-center"><input type="checkbox" class="chk-q-sel" data-id="${esc(q.id)}" ${selectedIds.has(q.id) ? 'checked' : ''}></td>
              <td class="u-center-bold">${(page - 1) * pageSize + idx + 1}</td>
              <td style="font-size:12px;max-width:295px;">
                <div>${renderRich(previewShort)}</div>
                <div style="margin-top:3px;font-size:11px;">${ansHint}${srcHint}${q.imageDataUrl ? ' · <span style="color:#0369a1;">🖼️ Ảnh</span>' : ''}${q.svg ? ' · <span style="color:#0369a1;">📈 SVG</span>' : ''}</div>
              </td>
              <td>
                <select class="form-control bk-inline-subj" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  ${ExamApp.Presets.renderSubjectOptionsHtml(q.subject)}
                </select>
              </td>
              <td>
                <select class="form-control bk-inline-grade" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}" ${Number(q.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
                </select>
              </td>
              <td>
                <select class="form-control bk-inline-unit" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  ${buildUnitOptionsForPair(q.subject, q.grade, q.unitId, { val: '', text: '-- Chưa gắn bài học --' })}
                </select>
              </td>
              <td>
                <select class="form-control bk-inline-type" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
                  <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
                  <option value="short" ${q.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
                  <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>Tự luận</option>
                </select>
              </td>
              <td>
                <select class="form-control bk-inline-level" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  <option value="biet" ${q.level === 'biet' ? 'selected' : ''}>Biết</option>
                  <option value="hieu" ${q.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                  <option value="vd" ${q.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
                </select>
              </td>
              <td>
                <select class="form-control bk-inline-comp" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  ${comps.map(c => `<option value="${c.code}" ${q.competency === c.code ? 'selected' : ''}>${c.code}</option>`).join('')}
                </select>
              </td>
              <td style="white-space:nowrap;text-align:center;">
                <button type="button" class="q-icon-btn btn-star-q ${isStarred ? 'is-active' : ''}" data-id="${esc(q.id)}">${isStarred ? '★' : '☆'}</button>
                <button type="button" class="q-icon-btn btn-add-exam-q" data-id="${esc(q.id)}">🎯</button>
                <button type="button" class="q-icon-btn btn-view-q" data-id="${esc(q.id)}">👁️</button>
                <button type="button" class="q-icon-btn btn-dup-q" data-id="${esc(q.id)}">📑</button>
                ${canMod ? `<button type="button" class="q-icon-btn btn-edit-q" data-id="${esc(q.id)}">✏️</button>` : ''}
                ${canMod ? `<button type="button" class="q-icon-btn is-danger btn-del-q" data-id="${esc(q.id)}">🗑️</button>` : ''}
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
  }

  let unsubBankChange = null;
  let unsubCloudChange = null;
  let unbindDropdownDoc = null;
  let autoPdfLastSummaryHtml = '';

  function openCloudHistoryModal() {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const batches = (ExamApp.CloudBank && ExamApp.CloudBank.getRecentBatches)
      ? ExamApp.CloudBank.getRecentBatches()
      : [];
    const fmtBatchTime = (b) => {
      try {
        if (b.createdAt && typeof b.createdAt.toDate === 'function') {
          return b.createdAt.toDate().toLocaleString('vi-VN');
        }
      } catch (e) {}
      return 'Vừa xong';
    };
    const body = batches.length === 0
      ? '<div style="padding:20px;text-align:center;color:#64748b;">Chưa có lịch sử cập nhật Ngân hàng câu hỏi dùng chung nào gần đây.</div>'
      : `<div class="cloud-batches-list" style="max-height:420px;overflow-y:auto;">
          ${batches.map(b => {
            const sName = b.subject === 'mixed' ? 'Nhiều môn' : (ExamApp.Presets.getSubjectName(b.subject) || b.subject);
            const grTxt = Number(b.grade) > 0 ? ` ${b.grade}` : '';
            return `<div class="cloud-batch-row">
              <strong>${esc(b.fileName || 'Tệp')}</strong>
              <span class="badge badge-type">${esc(b.fileType || 'pdf')}</span>
              <span>${esc(sName)}${grTxt}</span>
              <span style="color:#15803d;font-weight:600;">+${Number(b.addedCount || 0)} câu</span>
              ${Number(b.skippedCount || 0) > 0 ? `<span style="color:#64748b;">(bỏ qua ${Number(b.skippedCount)} trùng)</span>` : ''}
              <span style="color:#64748b;">bởi ${esc(b.authorName || 'Giáo viên')} · ${esc(fmtBatchTime(b))}</span>
            </div>`;
          }).join('')}
        </div>`;
    ExamApp.App.openModal(`🕒 Lịch sử cập nhật Ngân hàng câu hỏi dùng chung (${batches.length} đợt)`, body,
      '<button type="button" class="btn btn-primary btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>');
  }

  function renderCloudStatusPanelHtml(bank) {
    const hasAiKey = Boolean(ExamApp.GeminiAI && ExamApp.GeminiAI.hasValidSharedKey && ExamApp.GeminiAI.hasValidSharedKey());
    const showDrawerOpts = quickImportOpen || Boolean(autoPdfLastSummaryHtml);
    return `
      <div class="bank-quick-dropbar bank-dropbar-compact auto-pdf-dropzone ${showDrawerOpts ? 'is-expanded' : ''}" id="autoPdfDropZone">
        <div class="bank-dropbar-main">
          <div class="bank-dropbar-left">
            <span class="bank-dropbar-ico">📥</span>
            <span class="bank-dropbar-text">
              <strong>Kéo thả nhanh PDF / Word / TeX</strong>
              <span class="bank-dropbar-sub"> — tự tách câu hỏi &amp; đồng bộ kho dùng chung</span>
            </span>
          </div>
          <div class="bank-dropbar-actions">
            <label class="btn btn-primary btn-xs u-m-0" style="cursor:pointer;white-space:nowrap;">
              📂 Chọn file
              <input type="file" id="inpAutoMultiPdf" accept=".pdf,.docx,.tex,.txt" multiple style="display:none;">
            </label>
            <button type="button" class="btn btn-outline btn-xs" id="btnToggleDropOpts">${showDrawerOpts ? 'Thu gọn ▴' : 'Tùy chọn ▾'}</button>
          </div>
        </div>
        <div class="bank-dropbar-opts" id="bankDropbarOpts" style="${showDrawerOpts ? '' : 'display:none;'}">
          <div class="auto-pdf-options u-mt-8">
            <label class="auto-pdf-opt-item">
              Môn:
              <select class="form-control" id="autoPdfSubject" style="width:auto;padding:3px 6px;font-size:12px;">
                ${ExamApp.Presets.renderSubjectOptionsHtml('auto', { includeAll: true, allLabel: 'Tự nhận diện' })}
              </select>
            </label>
            <label class="auto-pdf-opt-item">
              Lớp:
              <select class="form-control" id="autoPdfGrade" style="width:auto;padding:3px 6px;font-size:12px;">
                <option value="auto" selected>Tự nhận diện</option>
                ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}">Lớp ${g}</option>`).join('')}
              </select>
            </label>
            <label class="auto-pdf-opt-item" style="cursor:pointer;">
              <input type="checkbox" id="chkAutoSaveCloud" checked>
              <span>⚡ Tự cập nhật ngay vào kho dùng chung</span>
            </label>
            <label class="auto-pdf-opt-item" style="cursor:pointer;">
              <input type="checkbox" id="chkAutoAiOcr" ${hasAiKey ? 'checked' : ''}>
              <span>🤖 AI OCR (PDF ảnh / iExam)</span>
            </label>
            ${hasAiKey ? '<span class="badge badge-biet" style="font-size:11px;">✓ AI OCR sẵn sàng</span>' : ''}
          </div>
        </div>
        <div id="autoPdfProgress" class="auto-pdf-progress" style="display:none;">
          <div class="auto-pdf-progress-bar"><div class="auto-pdf-progress-fill" id="autoPdfProgressFill"></div></div>
          <div id="autoPdfProgressText" style="font-size:12px;color:#1e3a8a;margin-top:4px;"></div>
        </div>
        <div id="autoPdfSummary" class="auto-pdf-summary" style="${autoPdfLastSummaryHtml ? '' : 'display:none;'}">${autoPdfLastSummaryHtml}</div>
      </div>
    `;
  }

  function render(container) {
    const rawBank = ExamApp.Store.getState().questionBank || [];
    const isScopeOk = (q) => {
      if (!q) return false;
      const sOk = (!ExamApp.CloudBank || typeof ExamApp.CloudBank.isSubjectAllowed !== 'function') || ExamApp.CloudBank.isSubjectAllowed(q.subject);
      const gOk = (!ExamApp.CloudBank || typeof ExamApp.CloudBank.isGradeAllowed !== 'function') || ExamApp.CloudBank.isGradeAllowed(q.grade);
      return sOk && gOk;
    };
    const bank = rawBank.filter(isScopeOk);
    const esc = ExamApp.MathRenderer.escapeHtml;

    if (unsubBankChange) { try { unsubBankChange(); } catch (e) {} unsubBankChange = null; }
    if (unsubCloudChange) { try { unsubCloudChange(); } catch (e) {} unsubCloudChange = null; }
    if (unbindDropdownDoc) { try { unbindDropdownDoc(); } catch (e) {} unbindDropdownDoc = null; }

    const cloudCnt = bank.filter(q => q && q._source === 'cloud').length;
    const localUnsynced = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getUnsyncedLocalQuestions === 'function')
      ? ExamApp.CloudBank.getUnsyncedLocalQuestions().length
      : bank.filter(q => q && q._source !== 'cloud').length;
    const st = (ExamApp.CloudBank && ExamApp.CloudBank.getStatus)
      ? ExamApp.CloudBank.getStatus()
      : { isHttp: false, signedIn: false, user: null };
    const batches = (ExamApp.CloudBank && ExamApp.CloudBank.getRecentBatches)
      ? ExamApp.CloudBank.getRecentBatches()
      : [];

    const countAdvActive = () => {
      let c = 0;
      if (filters.chapter !== 'all') c++;
      if (filters.unit !== 'all') c++;
      if (filters.source !== 'all') c++;
      if (filters.usage !== 'all') c++;
      return c;
    };
    const advCnt = countAdvActive();

    container.innerHTML = `
      <div class="card bank-workspace-card" id="cloudBankPanel">
        <!-- Header gọn gàng 1 dòng: Tiêu đề + trạng thái Ngân hàng dùng chung + 4 nhóm thao tác tinh gọn -->
        <div class="bank-head-bar">
          <div class="bank-head-left">
            <div class="bank-title-row">
              <h3>Ngân hàng câu hỏi</h3>
              <span class="bank-count-pill" id="bankTotalCount">${bank.length}</span>
              <span class="bank-sync-chip" id="bankCloudMiniStat" title="Mọi câu hỏi thêm/sửa được kiểm tra trùng, phân loại Bài học/Mức độ rồi đồng bộ vào Ngân hàng câu hỏi dùng chung">
                ${st.isHttp && st.signedIn
                  ? `☁️ ${cloudCnt} dùng chung${localUnsynced > 0 ? ` · 💻 ${localUnsynced} cục bộ` : ' · Đã đồng bộ'}`
                  : `💻 ${bank.length} câu cục bộ`}
              </span>
              ${(st.isHttp && st.signedIn && localUnsynced > 0)
                ? `<button type="button" class="btn btn-xs btn-success" id="btnSyncLocalToCloud">🛡️ Kiểm tra &amp; Đồng bộ ${localUnsynced} câu lên Ngân hàng dùng chung</button>`
                : ''}
            </div>
          </div>

          <div class="bank-head-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btnNewQuestion">+ Soạn câu hỏi</button>
            <button type="button" class="btn btn-soft btn-sm" id="btnImportBankFile">📥 Nhập đề</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnOpenDriveBankModal" title="Mở kho Ngân hàng câu hỏi dùng chung trên Google Drive">📁 Kho Drive</button>
            <button type="button" class="btn btn-soft btn-sm" id="btnOpenHygieneHub" style="color:#0f294a;font-weight:700;" title="Mở Trung tâm chuẩn hóa Ngân hàng 4 bước (Trùng 100% → Phân loại từng môn → Rà soát SGK → Đồng bộ)">🧰 Chuẩn hóa 4 bước</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnOpenBankTrash" title="Xem &amp; khôi phục các câu hỏi vừa xóa gần đây">🗑️ Thùng rác${(ExamApp.Store.getDeletedBankTrash && ExamApp.Store.getDeletedBankTrash().length > 0) ? ` (${ExamApp.Store.getDeletedBankTrash().length})` : ''}</button>

            <div class="bank-dropdown" id="ddBankAi">
              <button type="button" class="btn btn-outline btn-sm bank-dd-trigger" id="btnToggleAiMenu" aria-expanded="false">✨ Công cụ AI &amp; Kiểm tra ▾</button>
              <div class="bank-dd-menu" role="menu">
                <button type="button" class="bank-dd-item" id="btnCoverageHeatmap">
                  <span class="dd-ico">🗺️</span>
                  <span><strong>Bản đồ độ phủ Ngân hàng</strong><small>Xem bài thiếu câu hỏi &amp; copy phân công Zalo</small></span>
                </button>
                <button type="button" class="bank-dd-item" id="btnDuplicateReviewBank">
                  <span class="dd-ico">🔍</span>
                  <span><strong>Rà soát câu hỏi trùng nội dung</strong><small>Quét trùng lặp &amp; AI đề xuất câu thay thế</small></span>
                </button>
                <div class="bank-dd-sep"></div>
                <button type="button" class="bank-dd-item" id="btnAiClassifyLevels">
                  <span class="dd-ico">🤖</span>
                  <span><strong>AI phân loại tự động</strong><small>Gán Môn · Lớp · Bài học · Mức độ nhận thức</small></span>
                </button>
                <button type="button" class="bank-dd-item" id="btnBankBatchFixLatex">
                  <span class="dd-ico">🔧</span>
                  <span><strong>Tự sửa lỗi LaTeX hàng loạt (Offline)</strong><small>Quét &amp; sửa nhanh lỗi lệch dấu $ / $$, công thức đỏ chuẩn SGK</small></span>
                </button>
                <button type="button" class="bank-dd-item" id="btnAiReviewBank">
                  <span class="dd-ico">🛡️</span>
                  <span><strong>AI rà soát &amp; chuẩn hóa SGK</strong><small>Kiểm tra đáp án, lời giải &amp; viết lại công thức LaTeX</small></span>
                </button>
              </div>
            </div>

            <div class="bank-dropdown" id="ddBankMore">
              <button type="button" class="btn btn-outline btn-sm bank-dd-trigger" id="btnToggleMoreMenu" aria-expanded="false">⋯ Tiện ích ▾</button>
              <div class="bank-dd-menu is-right" role="menu">
                <button type="button" class="bank-dd-item" id="btnOpenExportBankModal">
                  <span class="dd-ico">📤</span>
                  <span><strong>Xuất Ngân hàng</strong><small>Word (.docx), PDF, LaTeX hoặc JSON</small></span>
                </button>
                <label class="bank-dd-item" style="margin:0;cursor:pointer;">
                  <span class="dd-ico">📂</span>
                  <span><strong>Nhập Ngân hàng (.json)</strong><small>Nạp nhanh kho JSON do đồng nghiệp chia sẻ</small></span>
                  <input type="file" id="inpImportBankJson" accept=".json" style="display:none;">
                </label>
                <button type="button" class="bank-dd-item" id="btnBankImportTemplate">
                  <span class="dd-ico">📄</span>
                  <span><strong>Tải file mẫu nhập chuẩn</strong><small>File Word / PDF mẫu chuẩn 4 dạng thức CV 7991</small></span>
                </button>
                <div class="bank-dd-sep"></div>
                <button type="button" class="bank-dd-item" id="btnShowCloudHistory">
                  <span class="dd-ico">🕒</span>
                  <span><strong>Lịch sử cập nhật Ngân hàng dùng chung (${batches.length})</strong><small>Xem các đợt nhập PDF/Word gần đây của Tổ</small></span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Thanh kéo-thả PDF/Word siêu gọn 1 dòng (mở rộng khi bấm Tùy chọn hoặc kéo file vào) -->
        ${renderCloudStatusPanelHtml(bank)}

        <!-- Thanh lọc nhanh 1 chạm -->
        <div class="bank-quick-pills" id="bankQuickPills" role="tablist"></div>

        <!-- Hàng Tìm kiếm + 4 bộ lọc cốt lõi + Lọc nâng cao + Sắp xếp -->
        <div class="bank-filter-row">
          <div class="bank-search-wrap">
            <span class="bank-search-ico" aria-hidden="true">🔍</span>
            <input type="text" class="form-control bank-search-input" id="fltSearch" value="${esc(filters.search)}" placeholder="Tìm nội dung, phương án, lời giải hoặc tên bài học...">
            <button type="button" class="bank-search-clear" id="btnClearSearch" style="${filters.search ? '' : 'display:none;'}" aria-label="Xóa từ khóa">&times;</button>
          </div>
          <select class="form-control bank-flt-compact" id="fltSubject">
            ${ExamApp.Presets.renderSubjectOptionsHtml(filters.subject, { includeAll: true, allLabel: 'Tất cả môn' })}
          </select>
          <select class="form-control bank-flt-compact" id="fltGrade">
            <option value="all" ${filters.grade === 'all' ? 'selected' : ''}>Tất cả lớp</option>
            ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}" ${Number(filters.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
          </select>
          <select class="form-control bank-flt-compact" id="fltType">
            <option value="all" ${filters.type === 'all' ? 'selected' : ''}>Tất cả dạng</option>
            <option value="mcq" ${filters.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
            <option value="tf" ${filters.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
            <option value="short" ${filters.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
            <option value="essay" ${filters.type === 'essay' ? 'selected' : ''}>Tự luận</option>
          </select>
          <select class="form-control bank-flt-compact" id="fltLevel">
            <option value="all" ${filters.level === 'all' ? 'selected' : ''}>Tất cả mức</option>
            <option value="biet" ${filters.level === 'biet' ? 'selected' : ''}>Biết</option>
            <option value="hieu" ${filters.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
            <option value="vd" ${filters.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
          </select>
          <button type="button" class="btn btn-outline btn-sm bank-adv-btn ${(advFiltersOpen || advCnt > 0) ? 'has-active' : ''}" id="btnToggleAdvFilters">
            🎛️ Lọc thêm${advCnt > 0 ? ` <span class="bank-mini-badge">${advCnt}</span>` : ''}
          </button>
          <select class="form-control bank-flt-compact" id="selBankSort" title="Sắp xếp danh sách câu hỏi">
            <option value="default" ${sortMode === 'default' ? 'selected' : ''}>↕ Mặc định</option>
            <option value="grade_unit" ${sortMode === 'grade_unit' ? 'selected' : ''}>↕ Lớp &amp; Bài học</option>
            <option value="level_asc" ${sortMode === 'level_asc' ? 'selected' : ''}>↕ Biết → Vận dụng</option>
            <option value="level_desc" ${sortMode === 'level_desc' ? 'selected' : ''}>↕ Vận dụng → Biết</option>
            <option value="unused_first" ${sortMode === 'unused_first' ? 'selected' : ''}>↕ Chưa ra đề trước</option>
            <option value="needs_fix" ${sortMode === 'needs_fix' ? 'selected' : ''}>↕ Cần hoàn thiện trước</option>
          </select>
        </div>

        <!-- Bộ lọc nâng cao thu gọn (Chương, Bài học, Nguồn câu hỏi, Lịch sử ra đề) -->
        <div class="bank-adv-filters ${advFiltersOpen ? 'is-open' : ''}" id="bankAdvFilters">
          <select class="form-control" id="fltChapter">
            ${buildChapterOptionsForPair(filters.subject, filters.grade, filters.chapter, { val: 'all', text: 'Tất cả Chương / Chủ đề' })}
          </select>
          <select class="form-control" id="fltUnit">
            ${buildUnitOptionsForPair(filters.subject, filters.grade, filters.unit, { val: 'all', text: 'Tất cả Bài học', valueMode: 'unitOnly' }, filters.chapter)}
          </select>
          <select class="form-control" id="fltSource">
            <option value="all" ${filters.source === 'all' ? 'selected' : ''}>Tất cả Nguồn câu hỏi</option>
            <option value="cloud" ${filters.source === 'cloud' ? 'selected' : ''}>☁️ Ngân hàng dùng chung</option>
            <option value="seed" ${filters.source === 'seed' ? 'selected' : ''}>📦 Có sẵn trên web</option>
            <option value="local" ${filters.source === 'local' ? 'selected' : ''}>💻 Cục bộ trên máy</option>
          </select>
          <select class="form-control" id="fltUsage">
            <option value="all" ${filters.usage === 'all' ? 'selected' : ''}>Tất cả Lịch sử ra đề</option>
            <option value="unused" ${filters.usage === 'unused' ? 'selected' : ''}>🆕 Chưa từng ra đề</option>
            <option value="used" ${filters.usage === 'used' ? 'selected' : ''}>📅 Đã sử dụng trong đề</option>
          </select>
        </div>

        <!-- Thanh thẻ bộ lọc đang áp dụng + nút Xóa nhanh tất cả lọc -->
        <div class="bank-active-chips" id="bankActiveChips" style="display:none;"></div>

        <!-- Thanh công cụ hiển thị danh sách -->
        <div class="bank-toolbar" id="bankToolbar">
          <div class="bank-toolbar-left">
            <label class="bank-selpage-lbl" for="chkSelectAllPageBar">
              <input type="checkbox" id="chkSelectAllPageBar">
              <span>Chọn trang</span>
            </label>
            <div id="bankFilterStats" style="font-size:12.5px;color:#334155;"></div>
          </div>
          <div class="bank-toolbar-right">
            <label class="bank-ans-toggle" for="chkBankShowAnswers">
              <input type="checkbox" id="chkBankShowAnswers" ${showAnswers ? 'checked' : ''}>
              <span>👁️ Hiện đáp án</span>
            </label>
            <select class="form-control" id="selBankPageSize" style="width:auto;font-size:12px;padding:4px 8px;">
              <option value="25" ${pageSize === 25 ? 'selected' : ''}>25 / trang</option>
              <option value="50" ${pageSize === 50 ? 'selected' : ''}>50 / trang</option>
              <option value="9999" ${pageSize >= 9999 ? 'selected' : ''}>Tất cả</option>
            </select>
            <div class="bank-view-switch">
              <button type="button" class="btn btn-xs ${viewMode === 'cards' ? 'btn-primary' : 'btn-outline'}" id="btnViewCards">🃏 Thẻ</button>
              <button type="button" class="btn btn-xs ${viewMode === 'table' ? 'btn-primary' : 'btn-outline'}" id="btnViewTable">📊 Bảng</button>
            </div>
          </div>
        </div>

        <!-- Thanh thao tác hàng loạt ngữ cảnh (chỉ hiện khi có câu được chọn) -->
        <div class="bank-bulk-bar" id="bankBulkBar" style="display:none;"></div>

        <div id="bankListArea"></div>
      </div>
    `;

    // ===== Dropdown menu helpers =====
    const closeAllDropdowns = () => {
      container.querySelectorAll('.bank-dropdown.open').forEach(dd => {
        dd.classList.remove('open');
        const tr = dd.querySelector('.bank-dd-trigger');
        if (tr) tr.setAttribute('aria-expanded', 'false');
      });
    };
    container.querySelectorAll('.bank-dd-trigger').forEach(tr => {
      tr.addEventListener('click', (e) => {
        e.stopPropagation();
        const dd = tr.closest('.bank-dropdown');
        const willOpen = !dd.classList.contains('open');
        closeAllDropdowns();
        if (willOpen) {
          dd.classList.add('open');
          tr.setAttribute('aria-expanded', 'true');
        }
      });
    });
    const onDocClickDd = (e) => {
      if (!e.target || !e.target.closest || !e.target.closest('.bank-dropdown')) {
        closeAllDropdowns();
      }
    };
    const onDocEscDd = (e) => { if (e.key === 'Escape') closeAllDropdowns(); };
    document.addEventListener('click', onDocClickDd);
    document.addEventListener('keydown', onDocEscDd);
    unbindDropdownDoc = () => {
      document.removeEventListener('click', onDocClickDd);
      document.removeEventListener('keydown', onDocEscDd);
    };

    const getFilteredQuestions = () => {
      const curBank = ExamApp.Store.getState().questionBank || [];
      return filterBankQuestions(curBank, filters);
    };

    const resetAllFilters = () => {
      filters = { subject: 'all', grade: 'all', chapter: 'all', unit: 'all', type: 'all', level: 'all', source: 'all', usage: 'all', quick: 'all', search: '' };
      page = 1;
      render(container);
    };

    const renderQuickPills = (curBank) => {
      const box = container.querySelector('#bankQuickPills');
      if (!box) return;
      const starredSet = getStarredSet();
      const baseList = (curBank || []).filter(isScopeOk);
      const cAll = baseList.length;
      const cCloud = baseList.filter(q => q._source === 'cloud').length;
      const cUnused = baseList.filter(q => !((Number(q.usedCount) || 0) > 0 || q.lastUsedLabel)).length;
      const cUnassigned = baseList.filter(q => !q.unitId).length;
      const cIssues = baseList.filter(hasSuspectedQuestionIssue).length;
      const cStarred = baseList.filter(q => starredSet.has(q.id)).length;

      const pills = [
        { id: 'all', label: 'Tất cả', count: cAll },
        { id: 'cloud', label: '☁️ Ngân hàng dùng chung', count: cCloud },
        { id: 'unused', label: '🆕 Chưa ra đề', count: cUnused },
        { id: 'unassigned', label: '⚠️ Chưa gắn bài', count: cUnassigned },
        { id: 'issues', label: '🚨 Nghi lỗi / Sai môn', count: cIssues },
        { id: 'starred', label: '⭐ Đánh dấu', count: cStarred }
      ];

      box.innerHTML = pills.map(p => `
        <button type="button" class="bank-qpill ${filters.quick === p.id ? 'active' : ''} ${(p.id === 'unassigned' || p.id === 'issues') && p.count > 0 ? 'has-warn' : ''}" data-qpill="${p.id}">
          <span>${p.label}</span>
          <span class="bank-qpill-cnt">${p.count}</span>
        </button>
      `).join('');

      box.querySelectorAll('.bank-qpill').forEach(btn => {
        btn.addEventListener('click', () => {
          filters.quick = btn.getAttribute('data-qpill') || 'all';
          page = 1;
          renderBankList();
        });
      });
    };

    const renderActiveFilterChips = () => {
      const chipsEl = container.querySelector('#bankActiveChips');
      if (!chipsEl) return;
      const chips = [];
      if (filters.quick !== 'all') {
        const qNames = { cloud: '☁️ Ngân hàng dùng chung', unused: '🆕 Chưa ra đề', unassigned: '⚠️ Chưa gắn bài', issues: '🚨 Nghi lỗi / Sai môn', starred: '⭐ Đánh dấu' };
        chips.push({ key: 'quick', label: qNames[filters.quick] || filters.quick });
      }
      if (filters.subject !== 'all') chips.push({ key: 'subject', label: `Môn: ${ExamApp.Presets.getSubjectName(filters.subject)}` });
      if (filters.grade !== 'all') chips.push({ key: 'grade', label: `Lớp ${filters.grade}` });
      if (filters.chapter !== 'all') {
        const opt = container.querySelector(`#fltChapter option[value="${CSS.escape ? CSS.escape(filters.chapter) : filters.chapter}"]`);
        chips.push({ key: 'chapter', label: `Chương: ${opt ? opt.textContent : filters.chapter}` });
      }
      if (filters.unit !== 'all') {
        const uInfo = getUnitDisplay(filters.subject === 'all' ? '' : filters.subject, filters.grade === 'all' ? '' : filters.grade, filters.unit);
        chips.push({ key: 'unit', label: `Bài: ${uInfo.short}` });
      }
      if (filters.type !== 'all') {
        const tMap = { mcq: 'Nhiều lựa chọn', tf: 'Đúng – Sai', short: 'Trả lời ngắn', essay: 'Tự luận' };
        chips.push({ key: 'type', label: `Dạng: ${tMap[filters.type] || filters.type}` });
      }
      if (filters.level !== 'all') {
        const lMap = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' };
        chips.push({ key: 'level', label: `Mức: ${lMap[filters.level] || filters.level}` });
      }
      if (filters.source !== 'all') {
        const sMap = { cloud: '☁️ Ngân hàng dùng chung', seed: '📦 Có sẵn trên web', local: '💻 Cục bộ' };
        chips.push({ key: 'source', label: sMap[filters.source] || filters.source });
      }
      if (filters.usage !== 'all') chips.push({ key: 'usage', label: filters.usage === 'unused' ? '🆕 Chưa ra đề' : '📅 Đã ra đề' });
      if (filters.search && filters.search.trim()) chips.push({ key: 'search', label: `Từ khóa: "${filters.search.trim()}"` });

      const advBtn = container.querySelector('#btnToggleAdvFilters');
      if (advBtn) {
        const c = countAdvActive();
        advBtn.classList.toggle('has-active', advFiltersOpen || c > 0);
        advBtn.innerHTML = `🎛️ Lọc thêm${c > 0 ? ` <span class="bank-mini-badge">${c}</span>` : ''}`;
      }

      if (chips.length === 0) {
        chipsEl.style.display = 'none';
        chipsEl.innerHTML = '';
        return;
      }
      chipsEl.style.display = 'flex';
      chipsEl.innerHTML = `
        <span class="bank-chips-lbl">Đang lọc:</span>
        ${chips.map(ch => `<span class="bank-filter-chip">${esc(ch.label)} <button type="button" class="bank-chip-x" data-clear-key="${esc(ch.key)}" aria-label="Bỏ lọc">&times;</button></span>`).join('')}
        <button type="button" class="btn btn-xs btn-outline" id="btnResetBankFilters">↺ Xóa tất cả lọc</button>
      `;
      chipsEl.querySelectorAll('.bank-chip-x').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-clear-key');
          if (k === 'search') {
            filters.search = '';
            const si = container.querySelector('#fltSearch');
            if (si) si.value = '';
            const sc = container.querySelector('#btnClearSearch');
            if (sc) sc.style.display = 'none';
          } else if (k === 'subject' || k === 'grade') {
            filters[k] = 'all';
            filters.chapter = 'all';
            filters.unit = 'all';
            const el = container.querySelector(k === 'subject' ? '#fltSubject' : '#fltGrade');
            if (el) el.value = 'all';
            syncChapterAndUnitFilterOptions(true);
          } else if (k === 'chapter') {
            filters.chapter = 'all';
            filters.unit = 'all';
            syncChapterAndUnitFilterOptions(true);
          } else {
            filters[k] = 'all';
            const idMap = { unit: '#fltUnit', type: '#fltType', level: '#fltLevel', source: '#fltSource', usage: '#fltUsage' };
            if (idMap[k]) {
              const sel = container.querySelector(idMap[k]);
              if (sel) sel.value = 'all';
            }
          }
          page = 1;
          renderBankList();
        });
      });
      const resetBtn = chipsEl.querySelector('#btnResetBankFilters');
      if (resetBtn) resetBtn.addEventListener('click', resetAllFilters);
    };

    const renderBulkBar = (filtered) => {
      const bulkEl = container.querySelector('#bankBulkBar');
      if (!bulkEl) return;
      const curIds = new Set((ExamApp.Store.getState().questionBank || []).map(q => q.id));
      Array.from(selectedIds).forEach(id => { if (!curIds.has(id)) selectedIds.delete(id); });
      if (selectedIds.size === 0) {
        bulkEl.style.display = 'none';
        bulkEl.innerHTML = '';
        return;
      }
      const bulkSubjVal = filters.subject !== 'all' ? filters.subject : 'math';
      const bulkGradeVal = filters.grade !== 'all' ? Number(filters.grade) : 12;
      bulkEl.style.display = 'flex';
      bulkEl.innerHTML = `
        <div class="bank-bulk-row">
          <strong style="color:#1e3a8a;">✓ Đã chọn ${selectedIds.size} câu</strong>
          <button type="button" class="btn btn-xs btn-outline" id="btnSelectAllFiltered">Chọn hết (${filtered.length})</button>
          <button type="button" class="btn btn-xs btn-outline" id="btnClearSelection">Bỏ chọn</button>
          <span class="bank-bulk-sep">|</span>
          <button type="button" class="btn btn-xs btn-primary" id="btnBulkAddToExam">🎯 Đưa vào Đề đang soạn</button>
          <button type="button" class="btn btn-xs btn-soft" id="btnBulkFixLatex">🔧 Sửa LaTeX</button>
          <button type="button" class="btn btn-xs btn-warning" id="btnBulkAiClassify">🤖 AI phân loại</button>
          <button type="button" class="btn btn-xs btn-success" id="btnBulkAiReview">🛡️ AI rà soát</button>
          <button type="button" class="btn btn-xs btn-outline" id="btnBulkExportSelected">📤 Xuất</button>
          <button type="button" class="btn btn-xs btn-danger" id="btnBulkDelete">🗑️ Xóa</button>
        </div>
        <div class="bank-bulk-row bank-bulk-edit-row">
          <span style="font-size:12px;color:#475569;font-weight:600;">Gán nhanh thuộc tính:</span>
          <select class="form-control" id="bulkSubj" style="width:auto;font-size:12px;padding:3px 6px;">
            <option value="">-- Giữ Môn --</option>
            ${ExamApp.Presets.renderSubjectOptionsHtml('')}
          </select>
          <select class="form-control" id="bulkGrade" style="width:auto;font-size:12px;padding:3px 6px;">
            <option value="">-- Giữ Lớp --</option>
            ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}">Lớp ${g}</option>`).join('')}
          </select>
          <select class="form-control" id="bulkUnit" style="max-width:220px;font-size:12px;padding:3px 6px;">
            ${buildUnitOptionsForPair(bulkSubjVal, bulkGradeVal, '', { val: '', text: '-- Giữ Bài học --' })}
          </select>
          <select class="form-control" id="bulkLevel" style="width:auto;font-size:12px;padding:3px 6px;">
            <option value="">-- Giữ Mức độ --</option>
            <option value="biet">Biết</option>
            <option value="hieu">Hiểu</option>
            <option value="vd">Vận dụng</option>
          </select>
          <button type="button" class="btn btn-xs btn-primary" id="btnBulkApply">Áp dụng hàng loạt</button>
        </div>
      `;

      const refreshBulkUnits = () => {
        const s = bulkEl.querySelector('#bulkSubj').value || bulkSubjVal;
        const g = Number(bulkEl.querySelector('#bulkGrade').value) || bulkGradeVal;
        bulkEl.querySelector('#bulkUnit').innerHTML = buildUnitOptionsForPair(s, g, '', { val: '', text: '-- Giữ Bài học --' });
      };
      bulkEl.querySelector('#bulkSubj').addEventListener('change', refreshBulkUnits);
      bulkEl.querySelector('#bulkGrade').addEventListener('change', refreshBulkUnits);

      bulkEl.querySelector('#btnSelectAllFiltered').addEventListener('click', () => {
        filtered.forEach(q => selectedIds.add(q.id));
        renderBankList();
      });
      bulkEl.querySelector('#btnClearSelection').addEventListener('click', () => {
        selectedIds.clear();
        renderBankList();
      });
      bulkEl.querySelector('#btnBulkAddToExam').addEventListener('click', () => {
        const targetQs = (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id));
        assignQuestionsToActiveExam(targetQs);
      });
      const btnBulkFixLatex = bulkEl.querySelector('#btnBulkFixLatex');
      if (btnBulkFixLatex) {
        btnBulkFixLatex.addEventListener('click', () => {
          const targetQs = (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id));
          runBatchFixLatex(targetQs, `${targetQs.length} câu đã chọn`);
        });
      }
      bulkEl.querySelector('#btnBulkApply').addEventListener('click', () => {
        const newSubj = bulkEl.querySelector('#bulkSubj').value;
        const newGrade = bulkEl.querySelector('#bulkGrade').value;
        const newUnitPair = bulkEl.querySelector('#bulkUnit').value;
        const newLevel = bulkEl.querySelector('#bulkLevel').value;
        if (!newSubj && !newGrade && !newUnitPair && !newLevel) {
          ExamApp.App.showToast('Thầy hãy chọn ít nhất 1 thuộc tính (Môn / Lớp / Bài học / Mức độ) để áp dụng.', 'warn');
          return;
        }
        const modifiedList = [];
        const curBank = ExamApp.Store.getState().questionBank || [];
        curBank.forEach(q => {
          if (!selectedIds.has(q.id)) return;
          if (newSubj) q.subject = newSubj;
          if (newGrade) q.grade = Number(newGrade);
          if (newUnitPair && newUnitPair.includes('|')) {
            const [cid, uid] = newUnitPair.split('|');
            q.chapterId = cid;
            q.unitId = uid;
          }
          if (newLevel) q.level = newLevel;
          modifiedList.push(q);
        });
        persistAndAutoSyncQuestions(modifiedList, [], 'cập nhật hàng loạt');
        ExamApp.App.showToast(`Đã cập nhật hàng loạt ${modifiedList.length} câu hỏi và tự động đồng bộ vào kho dùng chung!`, 'success');
        renderBankList();
      });
      bulkEl.querySelector('#btnBulkDelete').addEventListener('click', async () => {
        const cnt = selectedIds.size;
        const ok = await ExamApp.App.confirmDialog(`Thầy có chắc chắn muốn xóa ${cnt} câu hỏi đang chọn khỏi Ngân hàng?`, {
          title: 'Xóa hàng loạt câu hỏi',
          okText: `Xóa ${cnt} câu`,
          danger: true
        });
        if (!ok) return;
        const deletedObjs = [];
        Array.from(selectedIds).forEach(id => {
          const targetQ = ExamApp.Store.getQuestionById(id);
          if (targetQ && targetQ._source === 'cloud' && ExamApp.CloudBank && !ExamApp.CloudBank.canModifyQuestion(targetQ)) {
            return;
          }
          const removed = ExamApp.Store.deleteQuestion(id, { skipSave: true, skipEmit: true });
          if (removed) deletedObjs.push(removed);
        });
        selectedIds.clear();
        persistAndAutoSyncQuestions([], deletedObjs, 'xóa hàng loạt');
        ExamApp.App.refreshHeader();
        ExamApp.App.showToast(`Đã xóa ${deletedObjs.length} câu hỏi khỏi Ngân hàng (tự động đồng bộ cho lần dùng sau).`, 'success');
        renderBankList();
      });
      bulkEl.querySelector('#btnBulkAiClassify').addEventListener('click', () => runAiClassifyTarget(
        (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id)),
        bulkEl.querySelector('#btnBulkAiClassify')
      ));
      bulkEl.querySelector('#btnBulkAiReview').addEventListener('click', () => {
        const targetQs = (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id));
        openAiReviewBankModal(targetQs, renderBankList, { initialChunkIndex: 0, scopeNote: 'các câu đã chọn' });
      });
      bulkEl.querySelector('#btnBulkExportSelected').addEventListener('click', () => {
        openExportBankModal(Object.assign({}, filters, { useSelectedOnly: true }), renderBankList);
      });
    };

    const runAiClassifyTarget = (targetQs, triggerBtn) => {
      if (!targetQs || targetQs.length === 0) {
        ExamApp.App.showToast('Không có câu hỏi nào để AI phân loại.', 'warn');
        return;
      }
      ExamApp.App.ensureAiKeyOrPrompt(async () => {
        const list = targetQs.slice();
        const BATCH_SIZE = 6;
        const totalBatches = Math.ceil(list.length / BATCH_SIZE);
        let stopped = false;
        let processedCount = 0;
        let totalUpdated = 0;
        let failedBatches = 0;

        const oldTxt = triggerBtn ? triggerBtn.textContent : '';
        if (triggerBtn && !triggerBtn.classList.contains('bank-dd-item')) {
          triggerBtn.disabled = true;
          triggerBtn.textContent = `🤖 Đang phân loại 0/${list.length}...`;
        }

        const bodyHtml = `
          <div style="font-size:13px;color:#0f172a;line-height:1.5;">
            <p style="margin:0 0 10px;">Hệ thống đang <strong>kiểm dò kĩ từng đợt ${BATCH_SIZE} câu</strong> — đối chiếu trực tiếp <strong>SGK KNTT &amp; nguồn chính thống trên Internet theo từng môn học</strong> để phân loại chính xác Môn, Lớp, Dạng, Chương/Bài, Mức độ, Mã năng lực và <strong>tự lưu ngay sau mỗi đợt</strong> cho toàn bộ <strong>${list.length} câu</strong>.</p>
            <div style="background:#e2e8f0;border-radius:999px;height:12px;overflow:hidden;margin-bottom:8px;">
              <div id="aiClsProgBar" style="height:100%;width:0%;background:linear-gradient(90deg,#2563eb,#16a34a);transition:width 0.25s;"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:600;color:#1e3a8a;margin-bottom:8px;">
              <span id="aiClsProgLabel">Chuẩn bị đợt 1/${totalBatches}...</span>
              <span id="aiClsProgPct">0%</span>
            </div>
            <div id="aiClsProgStats" style="padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;color:#334155;">
              Đã xử lý: <strong>0 / ${list.length}</strong> câu · Đã cập nhật &amp; lưu: <strong>0</strong> câu
            </div>
          </div>
        `;
        const footerHtml = `
          <button type="button" class="btn btn-outline btn-sm" id="btnAiClsStop">⏹ Dừng lại (giữ nguyên kết quả đã lưu)</button>
          <button type="button" class="btn btn-primary btn-sm" id="btnAiClsDone" style="display:none;">Đóng</button>
        `;

        ExamApp.App.openModal(`🤖 AI kiểm dò & phân loại theo từng môn (${list.length} câu)`, bodyHtml, footerHtml, async (modal) => {
          const barEl = modal.querySelector('#aiClsProgBar');
          const lblEl = modal.querySelector('#aiClsProgLabel');
          const pctEl = modal.querySelector('#aiClsProgPct');
          const statsEl = modal.querySelector('#aiClsProgStats');
          const stopBtn = modal.querySelector('#btnAiClsStop');
          const doneBtn = modal.querySelector('#btnAiClsDone');

          let cloudSyncedCount = 0;
          const updateUi = (statusText) => {
            const pct = Math.min(100, Math.round((processedCount / list.length) * 100));
            if (barEl) barEl.style.width = `${pct}%`;
            if (pctEl) pctEl.textContent = `${pct}%`;
            if (lblEl && statusText) lblEl.textContent = statusText;
            if (statsEl) {
              statsEl.innerHTML = `Đã xử lý: <strong>${processedCount} / ${list.length}</strong> câu · Đã phân loại &amp; lưu: <strong style="color:#15803d;">${totalUpdated}</strong> câu · ☁️ Đã cập nhật kho dùng chung: <strong style="color:#1d4ed8;">${cloudSyncedCount}</strong> câu${failedBatches > 0 ? ` · <span style="color:#b45309;">Bỏ qua ${failedBatches} đợt lỗi mạng</span>` : ''}`;
            }
            if (triggerBtn && !triggerBtn.classList.contains('bank-dd-item')) {
              triggerBtn.textContent = `🤖 Đang phân loại ${processedCount}/${list.length}...`;
            }
          };

          let resolveStop = null;
          const stopPromise = new Promise((res) => { resolveStop = res; });

          if (stopBtn) {
            stopBtn.addEventListener('click', () => {
              stopped = true;
              stopBtn.disabled = true;
              stopBtn.textContent = '⏳ Đang dừng ngay...';
              if (resolveStop) resolveStop('__STOPPED__');
            });
          }
          if (doneBtn) {
            doneBtn.addEventListener('click', () => ExamApp.App.closeModal());
          }

          try {
            // Bước 0 (tức thì < 0.1s): tự động sửa ngay mọi câu đang bị gán nhầm môn rõ rệt (VD: câu Toán Oxy/tam giác đang mang nhãn Địa 12/KTPL 11/CN 9) và cập nhật thẳng vào ngân hàng dùng chung
            const instantFixed = repairMismatchedSubjectsOffline(list);
            if (instantFixed.length > 0) {
              totalUpdated += instantFixed.length;
              updateUi(`✓ Đã sửa tức thì ${instantFixed.length} câu gán nhầm môn — đang cập nhật vào Ngân hàng dùng chung...`);
              const sRes0 = await persistAndAutoSyncQuestions(instantFixed, [], '');
              cloudSyncedCount += (sRes0 && ((sRes0.updated || 0) + (sRes0.uploaded || 0))) || 0;
              renderBankList();
              updateUi(`✓ Đã cập nhật ${instantFixed.length} câu sửa nhầm môn vào Ngân hàng — bắt đầu kiểm dò SGK & Internet đợt 1/${totalBatches}...`);
            }

            for (let bIdx = 0; bIdx < totalBatches; bIdx++) {
              if (stopped) break;
              const start = bIdx * BATCH_SIZE;
              const slice = list.slice(start, start + BATCH_SIZE);
              updateUi(`Đang kiểm dò SGK & Internet đợt ${bIdx + 1}/${totalBatches} (câu ${start + 1}–${start + slice.length})...`);

              let classified = null;
              let lastErr = null;
              for (let attempt = 1; attempt <= 3; attempt++) {
                if (stopped) break;
                let batchTimer = null;
                try {
                  const timeoutPromise = new Promise((_, rej) => {
                    batchTimer = setTimeout(() => rej(new Error('Quá thời gian chờ 60s cho đợt này.')), 60000);
                  });
                  const raceRes = await Promise.race([
                    ExamApp.GeminiAI.classifyQuestionLevels(slice, filters.subject, filters.grade),
                    timeoutPromise,
                    stopPromise
                  ]);
                  if (batchTimer) clearTimeout(batchTimer);
                  if (raceRes === '__STOPPED__' || stopped) break;
                  classified = raceRes;
                  lastErr = null;
                  break;
                } catch (err) {
                  if (batchTimer) clearTimeout(batchTimer);
                  lastErr = err;
                  if (attempt < 3 && !stopped) {
                    const waitMs = attempt * 2500;
                    updateUi(`Đợt ${bIdx + 1}/${totalBatches} chậm phản hồi — tự thử lại lần ${attempt + 1}/3 sau ${Math.round(waitMs / 1000)}s...`);
                    await Promise.race([new Promise(r => setTimeout(r, waitMs)), stopPromise]);
                  }
                }
              }
              if (stopped) break;

              if (classified && Array.isArray(classified) && classified.length > 0) {
                const updated = applyAiClassificationResults(slice, classified);
                totalUpdated += updated;
                if (updated > 0) {
                  updateUi(`Đang cập nhật ${updated} câu vừa phân loại ở đợt ${bIdx + 1}/${totalBatches} vào Ngân hàng...`);
                  const sRes = await persistAndAutoSyncQuestions(slice, [], '');
                  cloudSyncedCount += (sRes && ((sRes.updated || 0) + (sRes.uploaded || 0))) || 0;
                  renderBankList();
                }
              } else if (lastErr) {
                failedBatches++;
              }

              processedCount += slice.length;
              updateUi(bIdx + 1 < totalBatches && !stopped
                ? `Xong đợt ${bIdx + 1}/${totalBatches} (đã cập nhật Ngân hàng) — chuyển tiếp đợt ${bIdx + 2}...`
                : (stopped ? `Đã dừng theo yêu cầu tại câu ${processedCount}/${list.length}.` : `✅ Đã hoàn tất phân loại & cập nhật toàn bộ ${list.length}/${list.length} câu vào Ngân hàng!`));

              if (bIdx + 1 < totalBatches && !stopped) {
                await new Promise(r => setTimeout(r, 300));
              }
            }

            if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
            if (ExamApp.Store && typeof ExamApp.Store.emitBankChange === 'function') ExamApp.Store.emitBankChange('upsert');
            if (ExamApp.App && typeof ExamApp.App.refreshHeader === 'function') ExamApp.App.refreshHeader();
            renderBankList();
            if (stopBtn) stopBtn.style.display = 'none';
            if (doneBtn) doneBtn.style.display = 'inline-flex';
            const doneMsg = stopped
              ? `⏹ Đã dừng tại ${processedCount}/${list.length} câu — đã tự cập nhật ${totalUpdated} câu (${cloudSyncedCount} câu lên Ngân hàng dùng chung)!`
              : `✅ Đã phân loại & tự cập nhật hoàn tất (${processedCount}/${list.length} câu · ${totalUpdated} câu thay đổi · ☁️ ${cloudSyncedCount} câu đã đồng bộ vào Ngân hàng dùng chung)!`;
            ExamApp.App.showToast(doneMsg, failedBatches > 0 ? 'warn' : 'success');
          } catch (err) {
            renderBankList();
            if (stopBtn) stopBtn.style.display = 'none';
            if (doneBtn) doneBtn.style.display = 'inline-flex';
            ExamApp.App.showToast('Lỗi AI phân loại: ' + err.message, 'error');
          } finally {
            if (triggerBtn && !triggerBtn.classList.contains('bank-dd-item')) {
              triggerBtn.disabled = false;
              triggerBtn.textContent = oldTxt;
            }
          }
        });
      });
    };

    const renderBankList = () => {
      const curBank = ExamApp.Store.getState().questionBank || [];
      const totalEl = container.querySelector('#bankTotalCount');
      if (totalEl) totalEl.textContent = String(curBank.filter(isScopeOk).length);

      renderQuickPills(curBank);
      renderActiveFilterChips();

      const filtered = getFilteredQuestions();
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (page > totalPages) page = totalPages;
      if (page < 1) page = 1;
      const startIdx = (page - 1) * pageSize;
      const pageItems = filtered.slice(startIdx, startIdx + pageSize);

      const selPageBar = container.querySelector('#chkSelectAllPageBar');
      if (selPageBar) {
        selPageBar.checked = pageItems.length > 0 && pageItems.every(q => selectedIds.has(q.id));
        selPageBar.indeterminate = pageItems.some(q => selectedIds.has(q.id)) && !selPageBar.checked;
      }

      const statsEl = container.querySelector('#bankFilterStats');
      if (statsEl) {
        const cMcq = filtered.filter(q => q.type === 'mcq').length;
        const cTf = filtered.filter(q => q.type === 'tf').length;
        const cShort = filtered.filter(q => q.type === 'short').length;
        const cEssay = filtered.filter(q => q.type === 'essay').length;
        const cB = filtered.filter(q => q.level === 'biet').length;
        const cH = filtered.filter(q => q.level === 'hieu').length;
        const cV = filtered.filter(q => q.level === 'vd').length;
        statsEl.innerHTML = `<strong>${filtered.length}</strong>/${curBank.length} câu <span class="bank-stat-sep">·</span> <span class="u-muted">NLC ${cMcq} · Đ/S ${cTf} · TLN ${cShort} · TL ${cEssay}</span> <span class="bank-stat-sep">·</span> <span style="color:#0f766e;">B ${cB} · H ${cH} · VD ${cV}</span>`;
      }

      const btnCards = container.querySelector('#btnViewCards');
      const btnTable = container.querySelector('#btnViewTable');
      if (btnCards && btnTable) {
        btnCards.className = `btn btn-xs ${viewMode === 'cards' ? 'btn-primary' : 'btn-outline'}`;
        btnTable.className = `btn btn-xs ${viewMode === 'table' ? 'btn-primary' : 'btn-outline'}`;
      }

      renderBulkBar(filtered);

      const area = container.querySelector('#bankListArea');
      if (!area) return;
      const bodyMarkup = pageItems.length === 0
        ? `<div class="bank-empty-state">
            <div style="font-size:28px;margin-bottom:6px;">🔎</div>
            <strong>Không có câu hỏi nào khớp bộ lọc hiện tại</strong>
            <div style="font-size:12.5px;color:#64748b;margin:4px 0 12px;">Thử đổi từ khóa, chọn lại Môn/Lớp hoặc xóa bộ lọc để xem toàn bộ Ngân hàng.</div>
            <button type="button" class="btn btn-sm btn-soft" id="btnEmptyResetFilters">↺ Xóa tất cả bộ lọc</button>
          </div>`
        : (viewMode === 'table'
          ? renderBankTable(pageItems, filtered.length)
          : `<div>${pageItems.map(q => renderQuestionCard(q, { showSelection: true })).join('')}</div>`);

      const paginationMarkup = filtered.length > pageSize ? `
        <div class="bank-pagination">
          <span>Trang <strong>${page}</strong> / ${totalPages} (câu ${startIdx + 1}–${Math.min(filtered.length, startIdx + pageItems.length)} / ${filtered.length})</span>
          <div class="btn-group">
            <button type="button" class="btn btn-xs btn-outline" id="btnBankPrevPage" ${page <= 1 ? 'disabled' : ''}>← Trang trước</button>
            <button type="button" class="btn btn-xs btn-outline" id="btnBankNextPage" ${page >= totalPages ? 'disabled' : ''}>Trang sau →</button>
          </div>
        </div>` : '';

      area.innerHTML = bodyMarkup + paginationMarkup;

      const emptyReset = area.querySelector('#btnEmptyResetFilters');
      if (emptyReset) emptyReset.addEventListener('click', resetAllFilters);

      const prevBtn = area.querySelector('#btnBankPrevPage');
      const nextBtn = area.querySelector('#btnBankNextPage');
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          page = Math.max(1, page - 1);
          renderBankList();
          if (ExamApp.App && typeof ExamApp.App.scrollPageToTop === 'function') ExamApp.App.scrollPageToTop();
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          page = Math.min(totalPages, page + 1);
          renderBankList();
          if (ExamApp.App && typeof ExamApp.App.scrollPageToTop === 'function') ExamApp.App.scrollPageToTop();
        });
      }

      area.querySelectorAll('.btn-fix-latex-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (!q) return;
          runBatchFixLatex([q], 'câu hỏi này');
        });
      });

      const selAllPg = area.querySelector('#chkSelectAllPage');
      if (selAllPg) {
        selAllPg.addEventListener('change', () => {
          pageItems.forEach(q => {
            if (selAllPg.checked) selectedIds.add(q.id);
            else selectedIds.delete(q.id);
          });
          renderBankList();
        });
      }

      area.querySelectorAll('.chk-q-sel').forEach(chk => {
        chk.addEventListener('change', () => {
          const qid = chk.getAttribute('data-id');
          if (chk.checked) selectedIds.add(qid);
          else selectedIds.delete(qid);
          const card = chk.closest('.q-card');
          if (card) card.classList.toggle('is-selected', chk.checked);
          if (selPageBar) {
            selPageBar.checked = pageItems.length > 0 && pageItems.every(q => selectedIds.has(q.id));
            selPageBar.indeterminate = pageItems.some(q => selectedIds.has(q.id)) && !selPageBar.checked;
          }
          renderBulkBar(filtered);
        });
      });

      area.querySelectorAll('.btn-star-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const qid = btn.getAttribute('data-id');
          const starred = toggleStarQuestion(qid);
          btn.classList.toggle('is-active', starred);
          btn.textContent = starred ? '★' : '☆';
          const card = btn.closest('.q-card');
          if (card) card.classList.toggle('is-starred', starred);
          renderQuickPills(ExamApp.Store.getState().questionBank || []);
          if (filters.quick === 'starred' && !starred) renderBankList();
        });
      });

      area.querySelectorAll('.btn-add-exam-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (q) assignQuestionsToActiveExam([q]);
        });
      });

      area.querySelectorAll('.btn-dup-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (!q) return;
          const copy = ExamApp.Store.clone(q);
          delete copy.id;
          delete copy._source;
          delete copy.cloudId;
          delete copy.authorId;
          delete copy.authorName;
          delete copy.usedCount;
          delete copy.lastUsedAt;
          delete copy.lastUsedLabel;
          delete copy.usageHistory;
          openQuestionEditor(copy, renderBankList);
          ExamApp.App.showToast('Đã nhân bản câu hỏi — chỉnh sửa số liệu/nội dung rồi bấm "Thêm vào Ngân hàng".', 'info');
        });
      });

      area.querySelectorAll('.btn-view-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (q) openQuestionViewerModal(q, renderBankList);
        });
      });

      area.querySelectorAll('.btn-copy-q').forEach(btn => {
        btn.addEventListener('click', async () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (!q) return;
          await copyTextToClipboard(formatQuestionForCopy(q));
          const old = btn.textContent;
          btn.textContent = '✓';
          ExamApp.App.showToast('Đã copy câu hỏi vào bộ nhớ tạm!', 'success');
          setTimeout(() => { btn.textContent = old; }, 1200);
        });
      });

      area.querySelectorAll('.btn-edit-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (q) openQuestionEditor(q, renderBankList);
        });
      });

      area.querySelectorAll('.btn-del-q').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const targetQ = ExamApp.Store.getQuestionById(id);
          if (targetQ && targetQ._source === 'cloud' && ExamApp.CloudBank && !ExamApp.CloudBank.canModifyQuestion(targetQ)) {
            ExamApp.App.showToast('Chỉ người đăng hoặc quản trị viên mới có thể xóa câu hỏi trong Ngân hàng dùng chung này.', 'warn');
            return;
          }
          const ok = await ExamApp.App.confirmDialog('Thầy có chắc chắn muốn xóa câu hỏi này khỏi Ngân hàng (và gỡ khỏi các đề đang dùng)?', {
            title: 'Xóa câu hỏi',
            okText: 'Xóa câu hỏi',
            danger: true
          });
          if (!ok) return;
          selectedIds.delete(id);
          if (targetQ && targetQ._source === 'cloud' && ExamApp.CloudBank && ExamApp.CloudBank.getStatus().signedIn) {
            ExamApp.CloudBank.deleteCloudQuestion(targetQ).catch(err => {
              ExamApp.App.showToast('Lỗi xóa trên Ngân hàng dùng chung: ' + err.message, 'error');
            });
          }
          ExamApp.Store.deleteQuestion(id);
          ExamApp.App.showToast('Đã xóa câu hỏi khỏi ngân hàng.', 'success');
          ExamApp.App.refreshHeader();
          renderBankList();
        });
      });

      // Chỉnh sửa nhanh ngay trên dòng bảng (tự động lưu + đồng bộ Đám mây)
      area.querySelectorAll('.bk-inline-subj').forEach(sel => {
        sel.addEventListener('change', () => {
          const q = ExamApp.Store.getQuestionById(sel.getAttribute('data-id'));
          if (!q) return;
          q.subject = sel.value;
          q.chapterId = '';
          q.unitId = '';
          q.competency = ExamApp.Presets.getDefaultCompCode(q.subject);
          persistAndAutoSyncQuestions([q], []);
          ExamApp.App.showToast('Đã cập nhật Môn học.', 'success');
          renderBankList();
        });
      });
      area.querySelectorAll('.bk-inline-grade').forEach(sel => {
        sel.addEventListener('change', () => {
          const q = ExamApp.Store.getQuestionById(sel.getAttribute('data-id'));
          if (!q) return;
          q.grade = Number(sel.value);
          q.chapterId = '';
          q.unitId = '';
          persistAndAutoSyncQuestions([q], []);
          ExamApp.App.showToast('Đã cập nhật Khối lớp.', 'success');
          renderBankList();
        });
      });
      area.querySelectorAll('.bk-inline-unit').forEach(sel => {
        sel.addEventListener('change', () => {
          const q = ExamApp.Store.getQuestionById(sel.getAttribute('data-id'));
          if (!q) return;
          const val = sel.value;
          if (!val) {
            q.chapterId = '';
            q.unitId = '';
          } else {
            const [cid, uid] = val.split('|');
            q.chapterId = cid;
            q.unitId = uid;
          }
          persistAndAutoSyncQuestions([q], []);
          ExamApp.App.showToast('Đã cập nhật Bài học.', 'success');
          renderQuickPills(ExamApp.Store.getState().questionBank || []);
        });
      });
      area.querySelectorAll('.bk-inline-type').forEach(sel => {
        sel.addEventListener('change', () => {
          const q = ExamApp.Store.getQuestionById(sel.getAttribute('data-id'));
          if (!q) return;
          normalizeQuestionTypeChange(q, sel.value);
          persistAndAutoSyncQuestions([q], []);
          ExamApp.App.showToast('Đã cập nhật Dạng thức câu hỏi.', 'success');
          renderBankList();
        });
      });
      area.querySelectorAll('.bk-inline-level').forEach(sel => {
        sel.addEventListener('change', () => {
          const q = ExamApp.Store.getQuestionById(sel.getAttribute('data-id'));
          if (!q) return;
          q.level = sel.value;
          persistAndAutoSyncQuestions([q], []);
          ExamApp.App.showToast('Đã cập nhật Mức độ.', 'success');
        });
      });
      area.querySelectorAll('.bk-inline-comp').forEach(sel => {
        sel.addEventListener('change', () => {
          const q = ExamApp.Store.getQuestionById(sel.getAttribute('data-id'));
          if (!q) return;
          q.competency = sel.value;
          persistAndAutoSyncQuestions([q], []);
          ExamApp.App.showToast('Đã cập nhật Năng lực.', 'success');
        });
      });
    };

    renderBankList();

    // ===== Toolbar & Action Bindings =====
    container.querySelector('#btnNewQuestion').addEventListener('click', () => openQuestionEditor(null, renderBankList));
    container.querySelector('#btnImportBankFile').addEventListener('click', () => {
      closeAllDropdowns();
      openBankFileImporterModal(renderBankList);
    });
    container.querySelector('#btnBankImportTemplate').addEventListener('click', () => {
      closeAllDropdowns();
      const prof = ExamApp.Store.getActiveProfile();
      const s = filters.subject !== 'all' ? filters.subject : ((prof && prof.meta && prof.meta.subject) || 'math');
      const g = filters.grade !== 'all' ? Number(filters.grade) : ((prof && prof.meta && Number(prof.meta.grade)) || 10);
      openBankImportTemplateModal(s, g, () => openBankFileImporterModal(renderBankList));
    });

    const driveBtn = container.querySelector('#btnOpenDriveBankModal');
    if (driveBtn) {
      driveBtn.addEventListener('click', () => {
        closeAllDropdowns();
        openDriveBankModal(() => render(container));
      });
    }

    const trashBtn = container.querySelector('#btnOpenBankTrash');
    if (trashBtn) {
      const openBankTrashModal = () => {
        const renderTrashBody = () => {
          const items = (ExamApp.Store && typeof ExamApp.Store.getDeletedBankTrash === 'function')
            ? ExamApp.Store.getDeletedBankTrash()
            : [];
          if (items.length === 0) {
            return '<div style="padding:24px;text-align:center;color:#64748b;font-size:13px;">🗑️ Thùng rác hiện đang trống — mọi câu hỏi thầy/cô vừa xóa khỏi Ngân hàng sẽ được lưu tạm tại đây để khôi phục nhanh.</div>';
          }
          const typeLbl = { mcq: 'NLC', tf: 'Đ/S', short: 'TL ngắn', essay: 'TL' };
          return `
            <div style="font-size:12.5px;color:#334155;margin-bottom:10px;padding:8px 10px;background:#fefce8;border:1px solid #fde047;border-radius:6px;">
              Lưu tạm tối đa <strong>150 câu hỏi</strong> vừa xóa gần nhất trên thiết bị này. Bấm <strong>♻️ Khôi phục</strong> để đưa câu hỏi trở lại Ngân hàng dùng chung.
            </div>
            <div style="max-height:400px;overflow-y:auto;padding-right:4px;">
              ${items.map(it => {
                const when = it._deletedAt ? new Date(it._deletedAt).toLocaleString('vi-VN') : '';
                const rendered = (ExamApp.MathRenderer && ExamApp.MathRenderer.renderRichContent)
                  ? ExamApp.MathRenderer.renderRichContent(String(it.content || ''))
                  : esc(it.content || '');
                return `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;margin-bottom:8px;background:#ffffff;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                    <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                      <span class="badge badge-type">${esc(ExamApp.Presets.getSubjectShortName(it.subject))} ${it.grade || ''}</span>
                      <span class="badge badge-type">${typeLbl[it.type] || it.type}</span>
                      ${when ? `<span style="font-size:11px;color:#64748b;">Đã xóa: ${esc(when)}</span>` : ''}
                    </div>
                    <button type="button" class="btn btn-xs btn-success btn-restore-trash-one" data-id="${esc(it.id)}">♻️ Khôi phục</button>
                  </div>
                  <div style="font-size:12.5px;color:#0f172a;line-height:1.5;max-height:90px;overflow-y:auto;">${rendered}</div>
                </div>`;
              }).join('')}
            </div>
          `;
        };
        const renderTrashFooter = () => {
          const cnt = (ExamApp.Store && ExamApp.Store.getDeletedBankTrash) ? ExamApp.Store.getDeletedBankTrash().length : 0;
          return `
            <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
            ${cnt > 0 ? `<button type="button" class="btn btn-danger btn-sm" id="btnEmptyBankTrash">🗑️ Dọn sạch thùng rác</button>` : ''}
            ${cnt > 0 ? `<button type="button" class="btn btn-primary btn-sm" id="btnRestoreAllTrash">♻️ Khôi phục tất cả (${cnt})</button>` : ''}
          `;
        };
        const bindTrash = (modal) => {
          const refreshTrash = () => {
            modal.querySelector('#modalBody').innerHTML = renderTrashBody();
            modal.querySelector('#modalFooter').innerHTML = renderTrashFooter();
            bindTrash(modal);
          };
          modal.querySelectorAll('.btn-restore-trash-one').forEach(btn => {
            btn.addEventListener('click', () => {
              const qid = btn.getAttribute('data-id');
              const restored = ExamApp.Store.restoreFromBankTrash([qid]);
              if (restored.length > 0) {
                persistAndAutoSyncQuestions(restored, [], 'khôi phục từ thùng rác');
                ExamApp.App.showToast('✅ Đã khôi phục 1 câu hỏi về Ngân hàng & tự động đồng bộ!', 'success');
              }
              render(container);
              refreshTrash();
            });
          });
          const btnAll = modal.querySelector('#btnRestoreAllTrash');
          if (btnAll) {
            btnAll.addEventListener('click', () => {
              const restored = ExamApp.Store.restoreFromBankTrash();
              if (restored.length > 0) {
                persistAndAutoSyncQuestions(restored, [], 'khôi phục toàn bộ thùng rác');
                ExamApp.App.showToast(`✅ Đã khôi phục ${restored.length} câu hỏi về Ngân hàng & tự động đồng bộ!`, 'success');
              }
              ExamApp.App.closeModal();
              render(container);
            });
          }
          const btnEmpty = modal.querySelector('#btnEmptyBankTrash');
          if (btnEmpty) {
            btnEmpty.addEventListener('click', async () => {
              const ok = await ExamApp.App.confirmDialog('Xóa vĩnh viễn toàn bộ câu hỏi trong Thùng rác tạm?', { title: 'Dọn sạch thùng rác', okText: 'Xóa vĩnh viễn', danger: true });
              if (!ok) return;
              ExamApp.Store.clearBankTrash();
              ExamApp.App.showToast('🗑️ Đã dọn sạch thùng rác.', 'success');
              ExamApp.App.closeModal();
              render(container);
            });
          }
        };
        ExamApp.App.openModal('🗑️ Thùng rác tạm – Khôi phục câu hỏi vừa xóa', renderTrashBody(), renderTrashFooter(), bindTrash);
      };
      trashBtn.addEventListener('click', () => {
        closeAllDropdowns();
        openBankTrashModal();
      });
    }

    const histBtn = container.querySelector('#btnShowCloudHistory');
    if (histBtn) {
      histBtn.addEventListener('click', () => {
        closeAllDropdowns();
        openCloudHistoryModal();
      });
    }

    const covBtn = container.querySelector('#btnCoverageHeatmap');
    if (covBtn) {
      covBtn.addEventListener('click', () => {
        closeAllDropdowns();
        const prof = ExamApp.Store.getActiveProfile();
        const initSubj = filters.subject !== 'all' ? filters.subject : ((prof && prof.meta && prof.meta.subject) || 'math');
        const initGrade = filters.grade !== 'all' ? Number(filters.grade) : ((prof && prof.meta && Number(prof.meta.grade)) || 12);
        openCoverageHeatmapModal(initSubj, initGrade, (picked) => {
          filters.subject = picked.subject;
          filters.grade = String(picked.grade);
          filters.chapter = picked.chapterId || 'all';
          filters.unit = picked.unitId || 'all';
          page = 1;
          render(container);
        });
      });
    }

    const btnToggleDropOpts = container.querySelector('#btnToggleDropOpts');
    if (btnToggleDropOpts) {
      btnToggleDropOpts.addEventListener('click', () => {
        quickImportOpen = !quickImportOpen;
        const optsBox = container.querySelector('#bankDropbarOpts');
        const dz = container.querySelector('#autoPdfDropZone');
        if (optsBox) optsBox.style.display = quickImportOpen ? '' : 'none';
        if (dz) dz.classList.toggle('is-expanded', quickImportOpen);
        btnToggleDropOpts.textContent = quickImportOpen ? 'Thu gọn ▴' : 'Tùy chọn ▾';
      });
    }

    const btnDropApi = container.querySelector('#btnDropOpenApiTab');
    if (btnDropApi) {
      btnDropApi.addEventListener('click', () => {
        if (ExamApp.App && ExamApp.App.switchTab) ExamApp.App.switchTab('account');
      });
    }

    const btnAdv = container.querySelector('#btnToggleAdvFilters');
    if (btnAdv) {
      btnAdv.addEventListener('click', () => {
        advFiltersOpen = !advFiltersOpen;
        const advBox = container.querySelector('#bankAdvFilters');
        if (advBox) advBox.classList.toggle('is-open', advFiltersOpen);
        renderActiveFilterChips();
      });
    }

    const selSort = container.querySelector('#selBankSort');
    if (selSort) {
      selSort.addEventListener('change', (e) => {
        sortMode = e.target.value || 'default';
        page = 1;
        renderBankList();
      });
    }

    const chkShowAns = container.querySelector('#chkBankShowAnswers');
    if (chkShowAns) {
      chkShowAns.addEventListener('change', () => {
        showAnswers = chkShowAns.checked;
        renderBankList();
      });
    }

    const selPageBar = container.querySelector('#chkSelectAllPageBar');
    if (selPageBar) {
      selPageBar.addEventListener('change', () => {
        const filtered = getFilteredQuestions();
        const startIdx = (page - 1) * pageSize;
        const pageItems = filtered.slice(startIdx, startIdx + pageSize);
        pageItems.forEach(q => {
          if (selPageBar.checked) selectedIds.add(q.id);
          else selectedIds.delete(q.id);
        });
        renderBankList();
      });
    }

    const repairSingleQuestionLatex = (q) => {
      if (!q || !ExamApp.MathRenderer || typeof ExamApp.MathRenderer.normalizeSgkMathText !== 'function') return false;
      const norm = ExamApp.MathRenderer.normalizeSgkMathText;
      let changed = false;
      const fixStr = (val) => {
        const prev = String(val === undefined || val === null ? '' : val);
        if (!prev.trim()) return prev;
        const next = norm(prev);
        if (next !== prev) changed = true;
        return next;
      };
      q.content = fixStr(q.content);
      if (q.solution) q.solution = fixStr(q.solution);
      if (q.type === 'mcq' && Array.isArray(q.options)) {
        q.options = q.options.map(opt => fixStr(opt));
      } else if (q.type === 'tf' && Array.isArray(q.tfItems)) {
        q.tfItems = q.tfItems.map(it => Object.assign({}, it, { text: fixStr(it && it.text) }));
      } else if (q.type === 'short' && q.answer) {
        q.answer = fixStr(q.answer);
      } else if (q.type === 'essay' && Array.isArray(q.rubric)) {
        q.rubric = q.rubric.map(r => Object.assign({}, r, { step: fixStr(r && r.step) }));
      }
      return changed;
    };

    const runBatchFixLatex = (targetQs, scopeLabel) => {
      const list = (targetQs || []).filter(Boolean);
      if (list.length === 0) {
        ExamApp.App.showToast('Không có câu hỏi nào để kiểm tra sửa lỗi LaTeX.', 'warn');
        return;
      }
      const detectErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
        ? ExamApp.MathRenderer.detectQuestionLatexErrors
        : () => [];
      const modified = [];
      let stillErrCount = 0;
      list.forEach(q => {
        if (q._source === 'cloud' && ExamApp.CloudBank && !ExamApp.CloudBank.canModifyQuestion(q)) return;
        const hadErrs = detectErrs(q).length > 0;
        const changed = repairSingleQuestionLatex(q);
        if (changed) modified.push(q);
        if (hadErrs && detectErrs(q).length > 0) stillErrCount++;
      });
      if (modified.length > 0) {
        persistAndAutoSyncQuestions(modified, [], 'tự sửa lỗi LaTeX SGK');
        renderBankList();
        const extraNote = stillErrCount > 0
          ? ` (còn ${stillErrCount} câu lỗi nặng nên mở "✏️ Chỉnh sửa" → "✨ AI viết lại LaTeX chuẩn")`
          : ' — hiển thị sạch 100% chuẩn KaTeX!';
        ExamApp.App.showToast(`✅ Đã tự động sửa & chuẩn hóa LaTeX cho ${modified.length} câu hỏi (${scopeLabel || 'Ngân hàng'})${extraNote}`, 'success');
      } else if (stillErrCount > 0) {
        ExamApp.App.showToast(`Phát hiện ${stillErrCount} câu lỗi LaTeX phức tạp không sửa offline được — bấm "✏️ Chỉnh sửa" rồi chọn "✨ AI viết lại LaTeX chuẩn".`, 'warn');
      } else {
        ExamApp.App.showToast(`Tất cả ${list.length} câu hỏi trong phạm vi đang chọn đều hiển thị chuẩn KaTeX!`, 'success');
      }
    };

    container.querySelector('#btnViewCards').addEventListener('click', () => { viewMode = 'cards'; renderBankList(); });
    container.querySelector('#btnViewTable').addEventListener('click', () => { viewMode = 'table'; renderBankList(); });
    container.querySelector('#selBankPageSize').addEventListener('change', (e) => {
      pageSize = Number(e.target.value) || 25;
      page = 1;
      renderBankList();
      if (ExamApp.App && typeof ExamApp.App.scrollPageToTop === 'function') ExamApp.App.scrollPageToTop();
    });

    const btnBatchFixLatex = container.querySelector('#btnBankBatchFixLatex');
    if (btnBatchFixLatex) {
      btnBatchFixLatex.addEventListener('click', () => {
        closeAllDropdowns();
        const hasSelected = selectedIds.size > 0;
        const targetQs = hasSelected
          ? (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id))
          : getFilteredQuestions();
        runBatchFixLatex(targetQs, hasSelected ? `${targetQs.length} câu đã chọn` : 'bộ lọc hiện tại');
      });
    }

    container.querySelector('#btnAiClassifyLevels').addEventListener('click', () => {
      closeAllDropdowns();
      const targetQs = selectedIds.size > 0
        ? (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id))
        : getFilteredQuestions();
      runAiClassifyTarget(targetQs, container.querySelector('#btnAiClassifyLevels'));
    });

    container.querySelector('#btnAiReviewBank').addEventListener('click', () => {
      closeAllDropdowns();
      const hasSelected = selectedIds.size > 0;
      const targetQs = hasSelected
        ? (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id))
        : getFilteredQuestions();
      const initChunk = (!hasSelected && pageSize < 9999)
        ? Math.floor(((page - 1) * pageSize) / 25)
        : 0;
      openAiReviewBankModal(targetQs, renderBankList, {
        initialChunkIndex: initChunk,
        scopeNote: hasSelected ? 'các câu đã tích chọn' : 'theo bộ lọc & trang hiện tại',
        syncPageCb: hasSelected ? null : (cIdx) => {
          if (pageSize === 25) {
            page = cIdx + 1;
            renderBankList();
            if (ExamApp.App && typeof ExamApp.App.scrollPageToTop === 'function') ExamApp.App.scrollPageToTop();
          }
        }
      });
    });

    const dupBtn = container.querySelector('#btnDuplicateReviewBank');
    if (dupBtn) {
      dupBtn.addEventListener('click', () => {
        closeAllDropdowns();
        openDuplicateReviewBankModal(() => {
          ExamApp.App.refreshHeader();
          renderBankList();
        }, { filteredQuestions: getFilteredQuestions() });
      });
    }

    const openBankHygieneHubModal = () => {
      const allScoped = (ExamApp.Store.getState().questionBank || []).filter(isScopeOk);
      const dupScan = (ExamApp.Store && typeof ExamApp.Store.findDuplicateClustersInBank === 'function')
        ? ExamApp.Store.findDuplicateClustersInBank(allScoped, { minSimilarity: 0.78, sameSubjectTypeOnly: true })
        : { clusters: [], duplicateExcessCount: 0 };
      const exactClusters = (dupScan.clusters || []).filter(c => c.isExact);
      const exactExcess = exactClusters.reduce((s, c) => s + Math.max(0, (c.items || []).length - 1), 0);
      const nearClusters = (dupScan.clusters || []).filter(c => !c.isExact);
      const unassignedList = allScoped.filter(q => !q.unitId || !q.chapterId);
      const issuesList = allScoped.filter(q => hasSuspectedQuestionIssue(q));
      const prioritySet = new Map();
      issuesList.forEach(q => prioritySet.set(q.id, q));
      unassignedList.forEach(q => prioritySet.set(q.id, q));
      const priorityList = Array.from(prioritySet.values());

      const unsyncedList = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getUnsyncedLocalQuestions === 'function')
        ? ExamApp.CloudBank.getUnsyncedLocalQuestions()
        : allScoped.filter(q => q._source !== 'cloud');
      const cloudStatus = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function')
        ? ExamApp.CloudBank.getStatus()
        : { isHttp: false, signedIn: false };

      const subjMap = new Map();
      allScoped.forEach(q => {
        const sid = q.subject || 'math';
        subjMap.set(sid, (subjMap.get(sid) || 0) + 1);
      });
      const subjOpts = [];
      if (priorityList.length > 0) {
        subjOpts.push(`<option value="priority" selected>Ưu tiên câu nghi lỗi &amp; chưa gán bài (${priorityList.length} câu)</option>`);
      }
      subjOpts.push(`<option value="all" ${priorityList.length === 0 ? 'selected' : ''}>Toàn bộ ngân hàng đang quản lý (${allScoped.length} câu)</option>`);
      Array.from(subjMap.entries()).sort((a, b) => b[1] - a[1]).forEach(([sid, cnt]) => {
        const info = (ExamApp.Presets && typeof ExamApp.Presets.getSubjectInfo === 'function')
          ? ExamApp.Presets.getSubjectInfo(sid)
          : { name: sid };
        subjOpts.push(`<option value="subj:${esc(sid)}">Chỉ môn ${esc(info.name || sid)} (${cnt} câu)</option>`);
      });

      const bodyHtml = `
        <div style="font-size:13px;line-height:1.5;">
          <div class="u-sync-banner">
            <div class="u-flex-wrap" style="font-size:12.5px;">
              <span>📚 Tổng: <strong>${allScoped.length}</strong> câu</span>
              <span>♻️ Trùng 100%: <strong style="color:${exactExcess > 0 ? 'var(--danger)' : 'var(--success)'};">${exactExcess}</strong> bản dư</span>
              <span>🚨 Nghi lỗi/sai môn: <strong style="color:${issuesList.length > 0 ? 'var(--danger)' : 'var(--success)'};">${issuesList.length}</strong></span>
              <span>🏷️ Chưa gán bài: <strong style="color:${unassignedList.length > 0 ? 'var(--warn)' : 'var(--success)'};">${unassignedList.length}</strong></span>
              <span>☁️ Chờ đồng bộ: <strong style="color:${unsyncedList.length > 0 ? 'var(--primary)' : 'var(--success)'};">${unsyncedList.length}</strong></span>
            </div>
            ${issuesList.length > 0 ? `<button type="button" class="btn btn-xs btn-outline" id="hubFilterIssuesBtn" style="border-color:var(--danger);color:var(--danger);font-weight:700;">🚨 Lọc ngay ${issuesList.length} câu nghi lỗi</button>` : ''}
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:12px;">
            <div class="u-card-tile">
              <div>
                <div class="u-card-tile-title">Bước 1 · Quét &amp; Xóa trùng 100% (chừa 1 câu)</div>
                <div class="u-text-sm u-muted">
                  Phát hiện <strong>${exactClusters.length}</strong> cụm trùng 100% (${exactExcess} bản dư) và <strong>${nearClusters.length}</strong> cụm gần giống (≥78%). Luôn bảo vệ giữ lại 1 câu chất lượng nhất mỗi cụm và tự cập nhật lại kho.
                </div>
              </div>
              <div class="u-flex-wrap">
                <button type="button" class="btn btn-sm ${exactExcess > 0 ? 'btn-primary' : 'btn-outline'}" id="hubStep1Dup" ${allScoped.length === 0 ? 'disabled' : ''}>🔍 Mở bộ lọc trùng lặp</button>
              </div>
            </div>

            <div class="u-card-tile">
              <div>
                <div class="u-card-tile-title">Bước 2 · Kiểm dò &amp; Phân loại từng môn (SGK)</div>
                <div class="u-text-sm u-muted u-mb-10">
                  Đối chiếu SGK KNTT + nguồn chính thống để gán đúng Môn, Lớp, Chương/Bài, Mức độ và Mã năng lực TT32, tự lưu ngay sau mỗi đợt 6 câu.
                </div>
                <select class="form-control u-text-sm" id="hubClassifySubj" style="padding:5px 8px;">
                  ${subjOpts.join('')}
                </select>
              </div>
              <div class="u-flex-wrap">
                <button type="button" class="btn btn-sm btn-primary" id="hubStep2Classify" ${allScoped.length === 0 ? 'disabled' : ''}>🤖 Chạy AI phân loại từng môn</button>
              </div>
            </div>

            <div class="u-card-tile">
              <div>
                <div class="u-card-tile-title">Bước 3 · Rà soát tính chính xác &amp; LaTeX SGK</div>
                <div class="u-text-sm u-muted">
                  AI kiểm tra tính đúng sai khoa học, đáp án, lời giải và chuẩn hóa công thức LaTeX toàn ngân hàng theo từng đợt 25 câu (có nút tự động chạy tiếp đến hết).
                </div>
              </div>
              <div class="u-flex-wrap">
                <button type="button" class="btn btn-sm btn-soft" id="hubStep3ReviewAll" ${allScoped.length === 0 ? 'disabled' : ''}>🛡️ Rà soát toàn kho (${allScoped.length})</button>
                ${issuesList.length > 0 ? `<button type="button" class="btn btn-sm btn-outline" id="hubStep3ReviewIssues" style="border-color:var(--warn);color:var(--warn);">⚡ Chỉ rà ${issuesList.length} câu nghi lỗi</button>` : ''}
              </div>
            </div>

            <div class="u-card-tile">
              <div>
                <div class="u-card-tile-title">Bước 4 · Đồng bộ Ngân hàng dùng chung &amp; Drive</div>
                <div class="u-text-sm u-muted">
                  Kiểm định 4 bước (lọc trùng, phân loại, đúng sai, xóa câu lỗi) trước khi đẩy <strong>${unsyncedList.length}</strong> câu lên kho dùng chung của trường hoặc sao lưu Google Drive.
                </div>
              </div>
              <div class="u-flex-wrap">
                <button type="button" class="btn btn-sm ${unsyncedList.length > 0 && cloudStatus.signedIn ? 'btn-success' : 'btn-outline'}" id="hubStep4CloudSync">☁️ Đồng bộ kho chung (${unsyncedList.length})</button>
                <button type="button" class="btn btn-sm btn-outline" id="hubStep4Drive">📁 Mở Kho Drive</button>
              </div>
            </div>
          </div>
        </div>
      `;

      ExamApp.App.openModal(
        '🧰 Trung tâm Chuẩn hóa Ngân hàng 4 bước',
        bodyHtml,
        '<button type="button" class="btn btn-outline btn-sm" id="hubCloseBtn">Đóng</button>',
        (modal) => {
          const box = modal.querySelector('.modal-box');
          if (box) {
            box.classList.add('modal-wide');
            box.style.maxWidth = '860px';
          }
          const closeBtn = modal.querySelector('#hubCloseBtn');
          if (closeBtn) closeBtn.addEventListener('click', () => ExamApp.App.closeModal());

          const fltIssBtn = modal.querySelector('#hubFilterIssuesBtn');
          if (fltIssBtn) {
            fltIssBtn.addEventListener('click', () => {
              filters.quick = 'issues';
              page = 1;
              ExamApp.App.closeModal();
              renderBankList();
              ExamApp.App.showToast(`Đang lọc ${issuesList.length} câu hỏi nghi lỗi / sai môn để thầy/cô kiểm tra.`, 'info');
            });
          }

          const step1Btn = modal.querySelector('#hubStep1Dup');
          if (step1Btn) {
            step1Btn.addEventListener('click', () => {
              ExamApp.App.closeModal();
              openDuplicateReviewBankModal(() => {
                ExamApp.App.refreshHeader();
                renderBankList();
              }, { filteredQuestions: allScoped });
            });
          }

          const step2Btn = modal.querySelector('#hubStep2Classify');
          if (step2Btn) {
            step2Btn.addEventListener('click', () => {
              const mode = (modal.querySelector('#hubClassifySubj') || {}).value || 'all';
              let targetList = allScoped;
              if (mode === 'priority') targetList = priorityList;
              else if (mode.startsWith('subj:')) {
                const sid = mode.slice(5);
                targetList = allScoped.filter(q => q.subject === sid);
              }
              ExamApp.App.closeModal();
              runAiClassifyTarget(targetList, null);
            });
          }

          const step3AllBtn = modal.querySelector('#hubStep3ReviewAll');
          if (step3AllBtn) {
            step3AllBtn.addEventListener('click', () => {
              ExamApp.App.closeModal();
              openAiReviewBankModal(allScoped, renderBankList, {
                initialChunkIndex: 0,
                scopeNote: 'toàn bộ ngân hàng trong phạm vi quản lý'
              });
            });
          }

          const step3IssBtn = modal.querySelector('#hubStep3ReviewIssues');
          if (step3IssBtn) {
            step3IssBtn.addEventListener('click', () => {
              ExamApp.App.closeModal();
              openAiReviewBankModal(issuesList, renderBankList, {
                initialChunkIndex: 0,
                scopeNote: 'các câu nghi lỗi / sai môn'
              });
            });
          }

          const step4CloudBtn = modal.querySelector('#hubStep4CloudSync');
          if (step4CloudBtn) {
            step4CloudBtn.addEventListener('click', () => {
              if (!cloudStatus.isHttp || !cloudStatus.signedIn) {
                ExamApp.App.showToast('Thầy/cô cần đăng nhập Gmail ở Tab Tài khoản để đồng bộ lên kho chung.', 'warn');
                return;
              }
              ExamApp.App.closeModal();
              openSharedSyncReviewModal(null, {
                fileName: 'Dong_bo_ngan_hang_dung_chung',
                fileType: 'sync',
                onSynced: () => render(container)
              });
            });
          }

          const step4DriveBtn = modal.querySelector('#hubStep4Drive');
          if (step4DriveBtn) {
            step4DriveBtn.addEventListener('click', () => {
              ExamApp.App.closeModal();
              openDriveBankModal(() => {
                ExamApp.App.refreshHeader();
                render(container);
              });
            });
          }
        }
      );
    };

    const hygieneHubBtn = container.querySelector('#btnOpenHygieneHub');
    if (hygieneHubBtn) {
      hygieneHubBtn.addEventListener('click', () => {
        closeAllDropdowns();
        openBankHygieneHubModal();
      });
    }

    const syncChapterAndUnitFilterOptions = (resetUnit) => {
      const fltChap = container.querySelector('#fltChapter');
      if (fltChap) {
        fltChap.innerHTML = buildChapterOptionsForPair(filters.subject, filters.grade, filters.chapter, { val: 'all', text: 'Tất cả Chương / Chủ đề' });
        if (filters.chapter !== 'all' && !Array.from(fltChap.options).some(o => o.value === filters.chapter)) {
          filters.chapter = 'all';
          fltChap.value = 'all';
        }
      }
      const fltUnit = container.querySelector('#fltUnit');
      if (fltUnit) {
        if (resetUnit) filters.unit = 'all';
        fltUnit.innerHTML = buildUnitOptionsForPair(filters.subject, filters.grade, filters.unit, { val: 'all', text: 'Tất cả Bài học', valueMode: 'unitOnly' }, filters.chapter);
        if (filters.unit !== 'all' && !Array.from(fltUnit.options).some(o => o.value === filters.unit)) {
          filters.unit = 'all';
          fltUnit.value = 'all';
        }
      }
    };

    ['fltSubject', 'fltGrade', 'fltChapter', 'fltUnit', 'fltType', 'fltLevel', 'fltSource', 'fltUsage'].forEach(id => {
      const el = container.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('change', () => {
        filters.subject = container.querySelector('#fltSubject').value;
        filters.grade = container.querySelector('#fltGrade').value;
        filters.chapter = container.querySelector('#fltChapter').value;
        if (id === 'fltSubject' || id === 'fltGrade' || id === 'fltChapter') {
          syncChapterAndUnitFilterOptions(true);
        }
        filters.unit = container.querySelector('#fltUnit').value;
        filters.type = container.querySelector('#fltType').value;
        filters.level = container.querySelector('#fltLevel').value;
        filters.source = container.querySelector('#fltSource') ? container.querySelector('#fltSource').value : 'all';
        filters.usage = container.querySelector('#fltUsage') ? container.querySelector('#fltUsage').value : 'all';
        page = 1;
        renderBankList();
      });
    });

    const fltSearchEl = container.querySelector('#fltSearch');
    const clearSearchBtn = container.querySelector('#btnClearSearch');
    if (fltSearchEl) {
      fltSearchEl.addEventListener('input', (e) => {
        filters.search = e.target.value;
        if (clearSearchBtn) clearSearchBtn.style.display = filters.search ? '' : 'none';
        page = 1;
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
          searchDebounceTimer = null;
          renderBankList();
        }, 150);
      });
    }
    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', () => {
        filters.search = '';
        if (fltSearchEl) { fltSearchEl.value = ''; fltSearchEl.focus(); }
        clearSearchBtn.style.display = 'none';
        page = 1;
        renderBankList();
      });
    }

    container.querySelector('#btnOpenExportBankModal').addEventListener('click', () => {
      closeAllDropdowns();
      openExportBankModal(Object.assign({}, filters, { useSelectedOnly: selectedIds.size > 0 }), renderBankList);
    });

    container.querySelector('#inpImportBankJson').addEventListener('change', (e) => {
      closeAllDropdowns();
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const rawItems = Array.isArray(parsed)
            ? parsed
            : (parsed && Array.isArray(parsed.questions) ? parsed.questions : []);
          const totalInFile = rawItems.length;
          const activeProf = ExamApp.Store.getActiveProfile();
          const ctx = {
            subject: filters.subject !== 'all' ? filters.subject : ((activeProf && activeProf.meta && activeProf.meta.subject) || 'math'),
            grade: filters.grade !== 'all' ? Number(filters.grade) : ((activeProf && activeProf.meta && Number(activeProf.meta.grade)) || 12),
            semester: (activeProf && activeProf.meta && activeProf.meta.semester) || 'all'
          };
          const added = ExamApp.Store.importBankJson(parsed, ctx);
          const dup = Math.max(0, totalInFile - added);
          ExamApp.App.showToast(`Đã nhập thêm ${added} câu hỏi mới vào Ngân hàng${dup > 0 ? ` (bỏ qua ${dup} câu trùng)` : ''}.`, 'success');
          if (rawItems.length > 0 && ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().signedIn) {
            const prepared = rawItems.map(item => Object.assign({ subject: ctx.subject, grade: ctx.grade }, item));
            ExamApp.CloudBank.uploadQuestions(prepared, {
              fileName: file.name || 'Nhap_ngan_hang.json',
              fileType: 'json',
              subject: ctx.subject,
              grade: ctx.grade
            }).then(cRes => {
              if (cRes && cRes.uploaded > 0) {
                ExamApp.App.showToast(`☁️ Đã tự động cập nhật +${cRes.uploaded} câu từ tệp JSON lên Ngân hàng dùng chung cho giáo viên cùng môn!`, 'success');
              }
            }).catch(err => console.warn('Cloud auto-upload from JSON import failed:', err));
          }
          render(container);
        } catch (err) {
          ExamApp.App.showToast('Tệp JSON ngân hàng không hợp lệ: ' + err.message, 'error');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    // ================= SHARED BANK SYNC & AUTO MULTI-PDF DROPZONE =================
    const btnSyncLocal = container.querySelector('#btnSyncLocalToCloud');
    if (btnSyncLocal) {
      btnSyncLocal.addEventListener('click', () => {
        openSharedSyncReviewModal(null, {
          fileName: 'Dong_bo_ngan_hang_dung_chung',
          fileType: 'sync',
          onSynced: () => render(container)
        });
      });
    }

    const processMultiAutoFiles = async (fileList) => {
      const files = Array.from(fileList || []).filter(f => /\.(pdf|docx|tex|txt)$/i.test(f.name || ''));
      if (files.length === 0) {
        ExamApp.App.showToast('Vui lòng chọn tệp .pdf, .docx, .tex hoặc .txt hợp lệ.', 'warn');
        return;
      }

      const subjSel = container.querySelector('#autoPdfSubject');
      const gradeSel = container.querySelector('#autoPdfGrade');
      const chkAutoSave = container.querySelector('#chkAutoSaveCloud');
      const chkAiOcr = container.querySelector('#chkAutoAiOcr');
      const progWrap = container.querySelector('#autoPdfProgress');
      const progFill = container.querySelector('#autoPdfProgressFill');
      const progTxt = container.querySelector('#autoPdfProgressText');
      const sumBox = container.querySelector('#autoPdfSummary');

      const subjOverride = (!subjSel || subjSel.value === 'all' || subjSel.value === 'auto') ? 'auto' : subjSel.value;
      const gradeOverride = (!gradeSel || gradeSel.value === 'auto') ? 'auto' : Number(gradeSel.value);
      const autoSave = !chkAutoSave || chkAutoSave.checked;
      const autoAiOnScan = Boolean(chkAiOcr && chkAiOcr.checked);

      if (progWrap) progWrap.style.display = 'block';
      if (sumBox) sumBox.style.display = 'none';

      let totalParsed = 0;
      let totalLocalAdded = 0;
      let totalLocalSkipped = 0;
      let totalCloudAdded = 0;
      let totalCloudSkipped = 0;
      let cloudNotSignedIn = false;
      const allExtracted = [];
      const logs = [];

      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const pct = Math.round(((i) / files.length) * 100);
        if (progFill) progFill.style.width = `${pct}%`;
        if (progTxt) progTxt.textContent = `(${i + 1}/${files.length}) Đang đọc & phân loại ${f.name}...`;
        try {
          const res = await ExamApp.ExamImporter.autoIngestFile(f, {
            subject: subjOverride,
            grade: gradeOverride,
            autoAiOnScan
          });
          totalParsed += res.questions.length;
          allExtracted.push(...res.questions);

          if (autoSave && res.questions.length > 0) {
            const det = ExamApp.Store.importBankItemsDetailed(res.questions, {
              subject: res.subject,
              grade: res.grade,
              semester: 'all',
              source: 'local',
              sourceFile: res.fileName
            });
            totalLocalAdded += det.added;
            totalLocalSkipped += det.skipped;

            const cloudSt = (ExamApp.CloudBank && ExamApp.CloudBank.getStatus) ? ExamApp.CloudBank.getStatus() : { signedIn: false };
            if (cloudSt.signedIn) {
              try {
                if (progTxt) progTxt.textContent = `(${i + 1}/${files.length}) Đang kiểm tra trùng, phân loại & đẩy ${res.questions.length} câu từ ${f.name} lên Ngân hàng dùng chung...`;
                const cRes = await ExamApp.CloudBank.uploadQuestions(res.questions, {
                  fileName: res.fileName,
                  fileType: res.fileType,
                  subject: res.subject,
                  grade: res.grade
                });
                totalCloudAdded += cRes.uploaded;
                totalCloudSkipped += cRes.skipped;
                const autoClsNote = cRes.autoClassified > 0 ? `, tự phân loại ${cRes.autoClassified}` : '';
                logs.push(`✅ ${esc(res.statusMsg)} Lưu cục bộ +${det.added}, Ngân hàng dùng chung +${cRes.uploaded}${autoClsNote}${cRes.skipped ? ` (bỏ qua ${cRes.skipped} trùng)` : ''}.`);
              } catch (cErr) {
                logs.push(`⚠️ ${esc(res.statusMsg)} Đã lưu cục bộ +${det.added} nhưng lỗi Ngân hàng dùng chung: ${esc(cErr.message)}.`);
              }
            } else {
              cloudNotSignedIn = true;
              logs.push(`✅ ${esc(res.statusMsg)} Đã lưu cục bộ +${det.added}${det.skipped ? ` (bỏ qua ${det.skipped} trùng)` : ''}.`);
            }
          } else {
            logs.push(`📄 ${esc(res.statusMsg)}`);
          }
        } catch (err) {
          logs.push(`❌ ${esc(f.name)}: ${esc(err.message)}`);
        }
      }

      if (progFill) progFill.style.width = '100%';
      if (progTxt) progTxt.textContent = `Hoàn tất xử lý ${files.length} tệp (${totalParsed} câu nhận diện).`;

      if (!autoSave) {
        if (allExtracted.length > 0) {
          openBankFileImporterModal(() => render(container), {
            items: allExtracted,
            subject: subjOverride !== 'auto' ? subjOverride : allExtracted[0].subject,
            grade: gradeOverride !== 'auto' ? gradeOverride : allExtracted[0].grade,
            statusMsg: `Đã đọc trước ${allExtracted.length} câu từ ${files.length} tệp. Thầy cô rà soát rồi bấm Lưu vào Ngân hàng.`
          });
        } else {
          autoPdfLastSummaryHtml = `<div>${logs.join('<br>')}</div>`;
          if (sumBox) { sumBox.innerHTML = autoPdfLastSummaryHtml; sumBox.style.display = 'block'; }
        }
        return;
      }

      const headLine = `<strong>Hoàn tất ${files.length} tệp:</strong> Nhận diện <strong>${totalParsed}</strong> câu · Thêm cục bộ <strong>+${totalLocalAdded}</strong>${totalLocalSkipped ? ` (bỏ qua ${totalLocalSkipped} trùng)` : ''}${!cloudNotSignedIn ? ` · Ngân hàng dùng chung <strong>+${totalCloudAdded}</strong>${totalCloudSkipped ? ` (bỏ qua ${totalCloudSkipped} trùng)` : ''}` : ''}.`;
      autoPdfLastSummaryHtml = `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;"><div>${headLine}<div style="margin-top:4px;font-size:12px;color:#334155;">${logs.join('<br>')}</div></div><button type="button" class="btn btn-xs btn-outline" id="btnCloseAutoSummary" title="Ẩn thông báo">✕</button></div>`;
      ExamApp.App.showToast(`Đã cập nhật +${totalLocalAdded} câu vào Ngân hàng${totalCloudAdded > 0 ? ` (Ngân hàng dùng chung +${totalCloudAdded})` : ''}.`, totalLocalAdded > 0 || totalCloudAdded > 0 ? 'success' : 'info');
      render(container);
    };

    const closeSumBtn = container.querySelector('#btnCloseAutoSummary');
    if (closeSumBtn) {
      closeSumBtn.addEventListener('click', () => {
        autoPdfLastSummaryHtml = '';
        const sumBox = container.querySelector('#autoPdfSummary');
        if (sumBox) { sumBox.innerHTML = ''; sumBox.style.display = 'none'; }
      });
    }

    const inpAutoMulti = container.querySelector('#inpAutoMultiPdf');
    if (inpAutoMulti) {
      inpAutoMulti.addEventListener('change', (e) => {
        const list = e.target.files;
        processMultiAutoFiles(list);
        e.target.value = '';
      });
    }

    const autoDrop = container.querySelector('#autoPdfDropZone');
    if (autoDrop) {
      let dragCnt = 0;
      const stopEv = (e) => { e.preventDefault(); e.stopPropagation(); };
      autoDrop.addEventListener('dragenter', (e) => { stopEv(e); dragCnt++; autoDrop.classList.add('drag-over'); });
      autoDrop.addEventListener('dragover', (e) => { stopEv(e); autoDrop.classList.add('drag-over'); });
      autoDrop.addEventListener('dragleave', (e) => { stopEv(e); dragCnt = Math.max(0, dragCnt - 1); if (dragCnt === 0) autoDrop.classList.remove('drag-over'); });
      autoDrop.addEventListener('drop', (e) => {
        stopEv(e);
        dragCnt = 0;
        autoDrop.classList.remove('drag-over');
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && files.length > 0) processMultiAutoFiles(files);
      });
    }

    // Tự động làm mới danh sách khi Seed Bank / Cloud Bank cập nhật thời gian thực
    const rerenderIfActive = () => {
      if (ExamApp.Store.getState().activeTab !== 'bank') return;
      if (!document.body.contains(container)) return;
      const activeEl = document.activeElement;
      if (activeEl && container.contains(activeEl) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName) && activeEl.id === 'fltSearch') {
        renderBankList();
        return;
      }
      render(container);
    };
    if (ExamApp.Store && typeof ExamApp.Store.onBankChange === 'function') {
      unsubBankChange = ExamApp.Store.onBankChange(rerenderIfActive);
    }
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.onStateChange === 'function') {
      unsubCloudChange = ExamApp.CloudBank.onStateChange(() => {
        if (ExamApp.App && ExamApp.App.refreshHeader) ExamApp.App.refreshHeader();
        if (ExamApp.Store.getState().activeTab === 'bank' && document.body.contains(container)) {
          const isUploading = document.getElementById('autoPdfProgress') && document.getElementById('autoPdfProgress').style.display === 'block';
          const activeEl = document.activeElement;
          const isTyping = activeEl && container.contains(activeEl) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName);
          if (!isUploading && !isTyping) {
            render(container);
          }
        }
      });
    }
  }

  function buildSampleImportText(subject, grade) {
    if (ExamApp.DocxExport && typeof ExamApp.DocxExport.getBankImportTemplateData === 'function') {
      return ExamApp.DocxExport.getBankImportTemplateData(subject, grade || 10).plainText;
    }
    return '';
  }

  function openBankImportTemplateModal(defaultSubj, defaultGrade, onOpenImporter) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    let selSubj = defaultSubj === 'it' ? 'it' : 'math';
    let selGrade = Number(defaultGrade || 10);

    const buildBodyHtml = () => {
      const tpl = ExamApp.DocxExport.getBankImportTemplateData(selSubj, selGrade);
      const partNames = [
        'PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.',
        'PHẦN II. Câu trắc nghiệm đúng sai.',
        'PHẦN III. Câu trắc nghiệm trả lời ngắn.',
        'PHẦN IV. Tự luận.'
      ];
      const letters = ['A', 'B', 'C', 'D'];
      const previewSectionsHtml = tpl.sections.map((sec, sIdx) => {
        const qsHtml = sec.questions.map(q => {
          let body = '';
          if (q.type === 'mcq') {
            const correctLtr = String(q.answer || 'A').toUpperCase();
            body = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin:4px 0 0 10px;">${[0, 1, 2, 3].map(oi => {
              const rawOpt = String(q.options[oi] || '').replace(/^\*?[A-D]\.\s*/, '').trim();
              const isAns = letters[oi] === correctLtr;
              const ltrStyle = isAns
                ? 'color:#dc2626;font-weight:700;text-decoration:underline;'
                : 'color:#1d4ed8;font-weight:700;';
              return `<div style="margin:2px 0;"><span style="${ltrStyle}">${letters[oi]}.</span> ${renderRich(rawOpt)}</div>`;
            }).join('')}</div>
            <div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div>
            <div style="font-size:12.5px;">Chọn ${esc(correctLtr)}</div>`;
          } else if (q.type === 'tf') {
            body = `<div style="margin:4px 0 0 14px;">${q.tfLines.map(it =>
              `<div style="margin:2px 0;"><span style="color:${it.correct ? '#dc2626;text-decoration:underline' : '#1d4ed8'};font-weight:700;">${esc(it.prefix)}</span>${renderRich(it.text)}</div>`
            ).join('')}</div><div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div>`;
          } else if (q.type === 'short') {
            body = `${q.answerLine ? `<div style="margin:4px 0 0 14px;color:#dc2626;font-weight:700;">${esc(q.answerLine)}</div>` : ''}<div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div>`;
          } else if (q.solution) {
            body = `<div style="text-align:center;font-weight:700;margin-top:4px;">Lời giải:</div>`;
          }
          const solHtml = q.solution
            ? `<div style="margin:2px 0 0 0;font-size:12.5px;color:#334155;">${renderRich(q.solution)}</div>`
            : '';
          return `<div style="margin:6px 0 8px;padding-bottom:6px;border-bottom:1px dashed #e2e8f0;">
            <div><strong style="color:#7030a0;">Câu ${q.num}. ${esc(q.levelTag)}</strong> ${renderRich(q.content)}</div>
            ${body}
            ${solHtml}
          </div>`;
        }).join('');
        return `<div class="u-mt-8"><div style="font-weight:700;color:#1d4ed8;font-size:12.5px;">${esc(partNames[sIdx] || sec.header)}</div>${qsHtml}</div>`;
      }).join('');

      return `
        <div class="grid-2" style="margin-bottom:10px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;">
          <div class="form-group">
            <label>Môn học của file mẫu</label>
            <select class="form-control" id="tplSubj">
              ${ExamApp.Presets.renderSubjectOptionsHtml(selSubj)}
            </select>
          </div>
          <div class="form-group">
            <label>Khối lớp</label>
            <select class="form-control" id="tplGrade">
              ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}" ${selGrade === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;margin-bottom:10px;font-size:12.5px;">
          <strong style="color:#1e3a8a;">Quy ước định dạng chuẩn để nhập .docx / .pdf vào Ngân hàng:</strong>
          <ul style="margin:4px 0 0 18px;padding:0;color:#1e293b;line-height:1.45;">
            ${tpl.rules.map(r => `<li>${esc(r)}</li>`).join('')}
          </ul>
        </div>

        <div class="btn-group u-mb-10">
          <button type="button" class="btn btn-primary btn-sm" id="btnTplDownDocx">⬇️ Tải file Word mẫu (.docx)</button>
          <button type="button" class="btn btn-soft btn-sm" id="btnTplDownPdf">⬇️ Tải file PDF mẫu (.pdf)</button>
          <button type="button" class="btn btn-outline btn-sm" id="btnTplCopyText">📋 Copy văn bản mẫu</button>
          <button type="button" class="btn btn-success btn-sm" id="btnTplGoImport">📥 Mở cửa sổ Nhập Word / PDF ngay</button>
        </div>

        <div style="border:1px solid #cbd5e1;border-radius:6px;background:#fff;padding:12px;max-height:360px;overflow-y:auto;font-size:13px;line-height:1.45;">
          <div style="text-align:center;font-weight:700;color:#0f294a;margin-bottom:6px;">XEM TRƯỚC MẪU CHUẨN 4 DẠNG THỨC (${esc(tpl.subjLabel)} LỚP ${tpl.grade})</div>
          ${previewSectionsHtml}
        </div>
      `;
    };

    const footerHtml = `<button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Đóng</button>`;

    const bindEvents = (modal) => {
      modal.querySelector('#tplSubj').addEventListener('change', (e) => {
        selSubj = e.target.value;
        refresh(modal);
      });
      modal.querySelector('#tplGrade').addEventListener('change', (e) => {
        selGrade = Number(e.target.value) || 10;
        refresh(modal);
      });
      modal.querySelector('#btnTplDownDocx').addEventListener('click', () => {
        const fname = ExamApp.DocxExport.exportBankTemplateDocx(selSubj, selGrade);
        ExamApp.App.showToast(`Đã tải file Word mẫu: ${fname}`, 'success');
      });
      modal.querySelector('#btnTplDownPdf').addEventListener('click', async () => {
        const btn = modal.querySelector('#btnTplDownPdf');
        const old = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Đang tạo PDF...';
        try {
          const fname = await ExamApp.BankExport.exportBankTemplatePdf(selSubj, selGrade);
          ExamApp.App.showToast(`Đã tải file PDF mẫu: ${fname}`, 'success');
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = old;
        }
      });
      modal.querySelector('#btnTplCopyText').addEventListener('click', async () => {
        const txt = buildSampleImportText(selSubj, selGrade);
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(txt);
          else await fallbackCopyText(txt);
          ExamApp.App.showToast('Đã copy toàn bộ văn bản mẫu chuẩn vào bộ nhớ tạm!', 'success');
        } catch (err) {
          ExamApp.App.showToast('Không thể copy tự động: ' + err.message, 'error');
        }
      });
      modal.querySelector('#btnTplGoImport').addEventListener('click', () => {
        ExamApp.App.closeModal();
        if (typeof onOpenImporter === 'function') onOpenImporter();
      });
    };

    const refresh = (modal) => {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    };

    ExamApp.App.openModal(
      '📄 Mẫu nhập Ngân hàng câu hỏi chuẩn (.docx, .pdf)',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  function openBankFileImporterModal(onImported, prefill) {
    const profile = ExamApp.Store.getActiveProfile();
    const esc = ExamApp.MathRenderer.escapeHtml;
    const pre = prefill || {};

    let selSubject = pre.subject || (profile ? profile.meta.subject : 'math');
    let selGrade = Number(pre.grade || (profile ? profile.meta.grade : 10));
    let defaultUnitVal = '__auto__';
    let rawText = pre.rawText || '';
    let statusMsg = pre.statusMsg || '';
    let pdfBase64 = '';
    let docxImages = {};
    let classifiedItems = Array.isArray(pre.items) ? pre.items.slice() : [];

    const getChapters = () => {
      return getCurriculumChapters(selSubject, selGrade);
    };

    const makeFakeProfile = () => ({
      meta: {
        subject: selSubject,
        grade: selGrade,
        semester: (profile && profile.meta && profile.meta.semester) || 'all'
      }
    });

    const buildBodyHtml = () => {
      const chapters = getChapters();
      const comps = ExamApp.Presets.getCompetenciesBySubject(selSubject);
      const unitOpts = (selectedId, includeAuto) => {
        const autoOpt = includeAuto
          ? `<option value="__auto__" ${selectedId === '__auto__' ? 'selected' : ''}>Tự nhận diện tự động theo bài học</option>`
          : '';
        return autoOpt + chapters.map(ch =>
          `<optgroup label="${esc(ch.name)}">${ch.units.map(u => `<option value="${esc(ch.id)}|${esc(u.id)}" ${selectedId === u.id || selectedId === `${ch.id}|${u.id}` ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</optgroup>`
        ).join('');
      };

      const cntMcq = classifiedItems.filter(q => q.type === 'mcq').length;
      const cntTf = classifiedItems.filter(q => q.type === 'tf').length;
      const cntShort = classifiedItems.filter(q => q.type === 'short').length;
      const cntEssay = classifiedItems.filter(q => q.type === 'essay').length;

      return `
        <div class="grid-4" style="margin-bottom:10px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;">
          <div class="form-group">
            <label>Môn học</label>
            <select class="form-control" id="biSubject">
              ${ExamApp.Presets.renderSubjectOptionsHtml(selSubject)}
            </select>
          </div>
          <div class="form-group">
            <label>Khối lớp</label>
            <select class="form-control" id="biGrade">
              ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}" ${selGrade === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Bài học mặc định</label>
            <select class="form-control" id="biDefaultUnit">${unitOpts(defaultUnitVal, true)}</select>
          </div>
          <div class="form-group">
            <label>Chọn tệp (.docx, .pdf, .tex)</label>
            <input type="file" class="form-control" id="biFileInput" accept=".docx,.pdf,.tex,.txt">
          </div>
        </div>

        <div style="padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;margin-bottom:10px;font-size:12.5px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;">
            <strong style="color:#1e3a8a;">💡 Gợi ý mẫu nhập liệu chuẩn (Word / PDF):</strong>
            <div class="btn-group">
              <button type="button" class="btn btn-xs btn-soft" id="btnBiInsertSample">📋 Chèn mẫu nhập thử</button>
              <button type="button" class="btn btn-xs btn-outline" id="btnBiDownloadTemplate">⬇️ Tải Word mẫu (.docx)</button>
              <button type="button" class="btn btn-xs btn-outline" id="btnBiDownloadTemplatePdf">⬇️ Tải PDF mẫu (.pdf)</button>
            </div>
          </div>
          <ul style="margin:0 0 0 18px;padding:0;color:#1e293b;line-height:1.45;">
            <li>Hỗ trợ trực tiếp <strong>đề Word (.docx) &amp; PDF chuẩn giáo viên (SmartTest / McMix / MathType)</strong>: bảng phương án 2×2 hoặc 1×4, chân trang <code>1/3 - Mã đề 001</code>, ảnh &amp; hình vẽ không gian.</li>
            <li><strong>Nhiều lựa chọn:</strong> Ghi 4 phương án <code>A.</code> <code>B.</code> <code>C.</code> <code>D.</code>; đánh dấu <code>*</code> (VD: <code>*B.</code>), tô màu đỏ / gạch chân chữ cái đáp án, hoặc ghi <code>Chọn D</code> dưới <code>Lời giải:</code>.</li>
            <li><strong>Đúng – Sai:</strong> Ghi 4 ý <code>a)</code> <code>b)</code> <code>c)</code> <code>d)</code> kèm <code>[Đ]</code>/<code>[S]</code>, tô đỏ/gạch chân hoặc ghi <code>Đáp án: Đ - S - Đ - S</code>.</li>
            <li><strong>Trả lời ngắn / Tự luận:</strong> Ghi <code>Đáp số: ...</code> hoặc <code>Lời giải: ...</code> (nếu có). Với PDF xuất từ Word MathType, nên bấm <strong>Phân tích bằng AI</strong> để chuyển chuẩn 100% công thức LaTeX &amp; hình 3D.</li>
          </ul>
        </div>

        <div class="form-group">
          <label>Nội dung câu hỏi (kéo thả tệp .docx/.pdf/.tex vào ô dưới hoặc dán trực tiếp)</label>
          <div class="file-drop-zone" id="biDropZone">
            <textarea class="form-control" id="biRawText" rows="6" placeholder="Kéo thả tệp .docx / .pdf / .tex vào đây, chọn tệp ở trên, bấm 'Chèn mẫu nhập thử', hoặc dán văn bản câu hỏi...">${esc(rawText)}</textarea>
          </div>
          <div id="biStatusLine" style="font-size:12px;color:#475569;margin-top:4px;">${esc(statusMsg)}</div>
        </div>

        ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('bankImpAiBar') : ''}

        <div class="btn-group u-mt-8">
          <button type="button" class="btn btn-primary btn-sm" id="btnBiAnalyzeOffline">Phân tích tệp / văn bản (Offline)</button>
          <button type="button" class="btn btn-warning btn-sm" id="btnBiAnalyzeAi">Phân tích bằng AI (Hỗ trợ PDF scan)</button>
        </div>

        <div id="biPreviewArea" style="margin-top:12px;${classifiedItems.length > 0 ? '' : 'display:none;'}">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong style="color:#0f294a;">Xem trước (${classifiedItems.length} câu nhận diện):</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-xs btn-warning" id="btnBiAiLevels">🤖 AI nhận dạng mức độ</button>
              <span class="badge badge-type">NLC: ${cntMcq}</span>
              <span class="badge badge-type">Đúng–Sai: ${cntTf}</span>
              <span class="badge badge-type">TL ngắn: ${cntShort}</span>
              <span class="badge badge-type">Tự luận: ${cntEssay}</span>
            </div>
          </div>
          <div class="table-scroll" style="max-height:260px;overflow-y:auto;">
            <table class="cv-table" style="min-width:720px;">
              <thead>
                <tr>
                  <th style="width:40px;">STT</th>
                  <th style="width:115px;">Dạng câu</th>
                  <th>Nội dung &amp; Đáp án</th>
                  <th style="width:205px;">Bài học</th>
                  <th style="width:95px;">Mức độ</th>
                  <th style="width:75px;">Năng lực</th>
                  <th style="width:42px;">Xóa</th>
                </tr>
              </thead>
              <tbody>
                ${classifiedItems.map((q, idx) => {
                  const ansPreview = q.type === 'mcq'
                    ? `<div style="color:#15803d;font-size:11px;">Đáp án: <strong>${esc(q.answer || 'A')}</strong></div>`
                    : (q.type === 'tf'
                      ? `<div style="color:#1e40af;font-size:11px;">4 ý: ${(q.tfItems || []).map((it, ii) => `${String.fromCharCode(97 + ii)})${it.correct ? 'Đ' : 'S'}`).join(' · ')}</div>`
                      : (q.type === 'short' && q.answer
                        ? `<div style="color:#15803d;font-size:11px;">Đáp số: <strong>${ExamApp.MathRenderer.renderRichContent(String(q.answer))}</strong></div>`
                        : ''));
                  return `<tr>
                    <td class="u-center-bold">${idx + 1}</td>
                    <td>
                      <select class="form-control bi-row-type" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
                        <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
                        <option value="short" ${q.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
                        <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>Tự luận</option>
                      </select>
                    </td>
                    <td class="u-text-sm">
                      <div>${ExamApp.MathRenderer.renderRichContent(String(q.content || ''))}</div>
                      ${(q.svg || q.imageDataUrl) ? `<div class="svg-holder" style="margin-top:4px;max-width:240px;">${renderSafeVisualHtml(q, 70)}</div>` : ''}
                      ${ansPreview}
                    </td>
                    <td>
                      <select class="form-control bi-row-unit" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        ${unitOpts(q.unitId, false)}
                      </select>
                    </td>
                    <td>
                      <select class="form-control bi-row-level" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        <option value="biet" ${q.level === 'biet' ? 'selected' : ''}>Biết</option>
                        <option value="hieu" ${q.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                        <option value="vd" ${q.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
                      </select>
                    </td>
                    <td>
                      <select class="form-control bi-row-comp" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        ${comps.map(c => `<option value="${c.code}" ${q.competency === c.code ? 'selected' : ''}>${c.code}</option>`).join('')}
                      </select>
                    </td>
                    <td class="u-center">
                      <button type="button" class="btn btn-xs btn-danger bi-row-del" data-idx="${idx}">×</button>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-success" id="btnBiSaveToBank" disabled>Lưu vào Ngân hàng</button>
    `;

    const applyDefaultUnit = (items) => {
      if (defaultUnitVal === '__auto__') return items;
      const [cid, uid] = defaultUnitVal.split('|');
      let cName = '';
      let uName = '';
      getChapters().forEach(c => c.units.forEach(u => {
        if (u.id === uid) { cName = c.name; uName = u.name; }
      }));
      return items.map(it => Object.assign({}, it, {
        chapterId: cid,
        chapterName: cName || it.chapterName,
        unitId: uid,
        unitName: uName || it.unitName
      }));
    };

    const syncSaveBtn = (modal) => {
      const saveBtn = modal.querySelector('#btnBiSaveToBank');
      if (saveBtn) {
        saveBtn.disabled = classifiedItems.length === 0;
        saveBtn.textContent = classifiedItems.length > 0
          ? `Lưu ${classifiedItems.length} câu vào Ngân hàng`
          : 'Lưu vào Ngân hàng';
      }
    };

    const bindEvents = (modal) => {
      const rawTa = modal.querySelector('#biRawText');
      syncSaveBtn(modal);
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'bankImpAiBar');
      }

      rawTa.addEventListener('input', () => { rawText = rawTa.value; });

      modal.querySelector('#biSubject').addEventListener('change', (e) => {
        selSubject = e.target.value;
        defaultUnitVal = '__auto__';
        refresh(modal);
      });
      modal.querySelector('#biGrade').addEventListener('change', (e) => {
        selGrade = Number(e.target.value);
        defaultUnitVal = '__auto__';
        refresh(modal);
      });
      modal.querySelector('#biDefaultUnit').addEventListener('change', (e) => {
        defaultUnitVal = e.target.value;
      });

      modal.querySelector('#btnBiDownloadTemplate').addEventListener('click', () => {
        const fname = ExamApp.DocxExport.exportBankTemplateDocx(selSubject, selGrade);
        ExamApp.App.showToast(`Đang tải file Word mẫu: ${fname}`, 'success');
      });

      const btnPdfTpl = modal.querySelector('#btnBiDownloadTemplatePdf');
      if (btnPdfTpl) {
        btnPdfTpl.addEventListener('click', async () => {
          const old = btnPdfTpl.textContent;
          btnPdfTpl.disabled = true;
          btnPdfTpl.textContent = 'Đang tạo PDF...';
          try {
            const fname = await ExamApp.BankExport.exportBankTemplatePdf(selSubject, selGrade);
            ExamApp.App.showToast(`Đã tải file PDF mẫu: ${fname}`, 'success');
          } catch (err) {
            ExamApp.App.showToast(err.message, 'error');
          } finally {
            btnPdfTpl.disabled = false;
            btnPdfTpl.textContent = old;
          }
        });
      }

      modal.querySelector('#btnBiInsertSample').addEventListener('click', () => {
        rawText = buildSampleImportText(selSubject, selGrade);
        rawTa.value = rawText;
        statusMsg = 'Đã chèn 05 câu mẫu chuẩn (đủ 4 phần). Thầy bấm "Phân tích tệp / văn bản (Offline)" để xem trước.';
        modal.querySelector('#biStatusLine').textContent = statusMsg;
      });

      const syncHeaderMetaFromText = (txt) => {
        if (!ExamApp.ExamImporter || typeof ExamApp.ExamImporter.extractExamHeaderMeta !== 'function') return false;
        const hm = ExamApp.ExamImporter.extractExamHeaderMeta(txt);
        let changed = false;
        if (hm.subject && hm.subject !== selSubject) { selSubject = hm.subject; changed = true; }
        if (hm.grade && hm.grade !== selGrade) { selGrade = hm.grade; changed = true; }
        if (changed) defaultUnitVal = '__auto__';
        return changed;
      };

      const processImportFile = async (file) => {
        if (!file) return;
        statusMsg = `Đang đọc tệp ${file.name}...`;
        modal.querySelector('#biStatusLine').textContent = statusMsg;
        pdfBase64 = '';
        docxImages = {};
        let metaChanged = false;
        try {
          const name = file.name.toLowerCase();
          if (name.endsWith('.docx')) {
            const buf = await file.arrayBuffer();
            const docRes = await ExamApp.ExamImporter.extractDocxWithImages(buf);
            rawText = docRes.text || '';
            docxImages = docRes.images || {};
            metaChanged = syncHeaderMetaFromText(rawText);
            const st = docRes.stats || {};
            const extraInfo = [
              st.mathTypeTotal ? `giải mã ${st.mathTypeDecoded}/${st.mathTypeTotal} công thức MathType` : '',
              st.imageCount ? `${st.imageCount} hình vẽ` : ''
            ].filter(Boolean).join(', ');
            statusMsg = `Đã trích xuất từ Word (.docx): ${rawText.length} kí tự${extraInfo ? ` (${extraInfo})` : ''}${metaChanged ? ` · Tự nhận diện: ${selSubject === 'it' ? 'Tin học' : 'Toán'} Lớp ${selGrade}` : ''}.`;
          } else if (name.endsWith('.pdf')) {
            const buf = await file.arrayBuffer();
            pdfBase64 = ExamApp.ExamImporter.arrayBufferToBase64(buf);
            const pdfRes = await ExamApp.ExamImporter.extractPdfText(buf);
            rawText = (pdfRes && pdfRes.text) ? pdfRes.text : '';
            metaChanged = syncHeaderMetaFromText(rawText);
            const hasMathHint = ExamApp.ExamImporter.detectPdfMathTypeHint && ExamApp.ExamImporter.detectPdfMathTypeHint(rawText);
            let shouldAutoAiOcr = false;
            if (rawText.trim().length <= 20) {
              const hasAiKey = Boolean(ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey());
              if (hasAiKey && pdfBase64) {
                const pgTxt = pdfRes && pdfRes.numPages ? ` (${pdfRes.numPages} trang)` : '';
                statusMsg = `🤖 Phát hiện PDF dạng ảnh${pgTxt} — đang tự động đọc bằng AI OCR...`;
                shouldAutoAiOcr = true;
              } else {
                statusMsg = (pdfRes && pdfRes.reason) || 'PDF này là bản scan/ảnh. Thầy hãy dùng nút "Phân tích bằng AI" để OCR.';
              }
            } else if (hasMathHint) {
              statusMsg = `Đã đọc PDF (${rawText.length} kí tự${metaChanged ? ` · Nhận diện ${selSubject === 'it' ? 'Tin học' : 'Toán'} Lớp ${selGrade}` : ''}). Phát hiện PDF có công thức MathType/hình vẽ: khuyên dùng "Phân tích bằng AI" để chuyển chuẩn 100% LaTeX & đáp án đỏ.`;
            } else {
              statusMsg = `Đã trích xuất văn bản từ PDF: ${rawText.length} kí tự${metaChanged ? ` · Tự nhận diện: ${selSubject === 'it' ? 'Tin học' : 'Toán'} Lớp ${selGrade}` : ''}.`;
            }
            if (shouldAutoAiOcr) {
              rawTa.value = '';
              modal.querySelector('#biStatusLine').textContent = statusMsg;
              const aiBtnEl = modal.querySelector('#btnBiAnalyzeAi');
              if (aiBtnEl && !aiBtnEl.disabled) {
                setTimeout(() => aiBtnEl.click(), 60);
              }
              return;
            }
          } else {
            rawText = await file.text();
            metaChanged = syncHeaderMetaFromText(rawText);
            statusMsg = `Đã đọc tệp văn bản (${rawText.length} kí tự).`;
          }
          if (metaChanged) {
            refresh(modal);
          } else {
            rawTa.value = rawText;
            modal.querySelector('#biStatusLine').textContent = statusMsg;
          }
        } catch (err) {
          statusMsg = 'Lỗi đọc tệp: ' + err.message;
          modal.querySelector('#biStatusLine').textContent = statusMsg;
          ExamApp.App.showToast(statusMsg, 'error');
        }
      };

      modal.querySelector('#biFileInput').addEventListener('change', (e) => {
        processImportFile(e.target.files[0]);
      });

      const biDrop = modal.querySelector('#biDropZone');
      if (biDrop) {
        let dragCnt = 0;
        const stopEv = (e) => { e.preventDefault(); e.stopPropagation(); };
        biDrop.addEventListener('dragenter', (e) => { stopEv(e); dragCnt++; biDrop.classList.add('drag-over'); });
        biDrop.addEventListener('dragover', (e) => { stopEv(e); biDrop.classList.add('drag-over'); });
        biDrop.addEventListener('dragleave', (e) => { stopEv(e); dragCnt = Math.max(0, dragCnt - 1); if (dragCnt === 0) biDrop.classList.remove('drag-over'); });
        biDrop.addEventListener('drop', (e) => {
          stopEv(e); dragCnt = 0; biDrop.classList.remove('drag-over');
          const files = e.dataTransfer && e.dataTransfer.files;
          if (files && files.length > 0) processImportFile(files[0]);
        });
      }

      const btnBiAiLv = modal.querySelector('#btnBiAiLevels');
      if (btnBiAiLv) {
        btnBiAiLv.addEventListener('click', async () => {
          if (classifiedItems.length === 0) return;
          if (ExamApp.GeminiAI && !ExamApp.GeminiAI.hasValidSharedKey()) {
            ExamApp.App.showToast('Tính năng AI chưa được cấu hình — vui lòng mở tab ⚙️ Tài khoản & Cài đặt để thiết lập.', 'warn');
            return;
          }
          btnBiAiLv.disabled = true;
          btnBiAiLv.textContent = 'AI đang nhận dạng...';
          try {
            const itemsWithTmpId = classifiedItems.map((q, idx) => Object.assign({}, q, { id: q.id || `bi_${idx}` }));
            const res = await ExamApp.GeminiAI.classifyQuestionLevels(itemsWithTmpId, selSubject, selGrade);
            const cnt = applyAiClassificationResults(
              itemsWithTmpId.map((it, idx) => Object.assign(classifiedItems[idx], { id: it.id })),
              res
            );
            ExamApp.App.showToast(`AI đã phân loại (Môn, Lớp, Dạng, Bài học, Mức độ) cho ${cnt} câu hỏi!`, 'success');
            refresh(modal);
          } catch (err) {
            ExamApp.App.showToast(err.message, 'error');
            btnBiAiLv.disabled = false;
            btnBiAiLv.textContent = '🤖 AI phân loại toàn diện';
          }
        });
      }

      modal.querySelector('#btnBiAnalyzeOffline').addEventListener('click', () => {
        rawText = rawTa.value;
        if (!rawText.trim()) {
          ExamApp.App.showToast('Vui lòng chọn file Word/PDF, chèn mẫu thử hoặc dán nội dung câu hỏi.', 'warn');
          return;
        }
        syncHeaderMetaFromText(rawText);
        const parsed = ExamApp.ExamImporter.parseExamContent(rawText, docxImages);
        if (parsed.length === 0) {
          ExamApp.App.showToast('Không nhận diện được câu hỏi. Thầy hãy kiểm tra định dạng "Câu 1.", "Câu 2."...', 'warn');
          return;
        }
        const normTxt = (v) => (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
          ? ExamApp.MathRenderer.normalizeSgkMathText(v)
          : String(v || '');
        const normalizedParsed = parsed.map(pq => {
          const cp = Object.assign({}, pq, {
            content: normTxt(pq.content || ''),
            solution: normTxt(pq.solution || '')
          });
          if (Array.isArray(cp.options)) cp.options = cp.options.map(o => normTxt(o));
          if (Array.isArray(cp.tfItems)) cp.tfItems = cp.tfItems.map(it => Object.assign({}, it, { text: normTxt(it.text || '') }));
          if (cp.type === 'short' && cp.answer) cp.answer = normTxt(cp.answer);
          return cp;
        });
        classifiedItems = applyDefaultUnit(ExamApp.ExamImporter.classifyQuestionsOffline(normalizedParsed, makeFakeProfile()));
        ExamApp.App.showToast(`Đã nhận diện ${classifiedItems.length} câu hỏi.`, 'success');
        refresh(modal);
      });

      modal.querySelector('#btnBiAnalyzeAi').addEventListener('click', async () => {
        rawText = rawTa.value;
        if (!rawText.trim() && !pdfBase64) {
          ExamApp.App.showToast('Vui lòng chọn tệp PDF/Word hoặc dán nội dung câu hỏi trước.', 'warn');
          return;
        }
        if (ExamApp.GeminiAI && !ExamApp.GeminiAI.hasValidSharedKey()) {
          ExamApp.App.showToast('Tính năng AI chưa được cấu hình — vui lòng mở tab ⚙️ Tài khoản & Cài đặt để thiết lập.', 'warn');
          return;
        }
        syncHeaderMetaFromText(rawText);
        const btn = modal.querySelector('#btnBiAnalyzeAi');
        btn.disabled = true;
        btn.textContent = 'AI đang phân tích...';
        try {
          const aiRes = await ExamApp.GeminiAI.analyzeImportedExam(makeFakeProfile(), {
            textContent: rawText.trim(),
            pdfBase64: pdfBase64 || '',
            docxImages
          });
          if (!Array.isArray(aiRes) || aiRes.length === 0) {
            throw new Error('AI không trả về danh sách câu hỏi hợp lệ.');
          }
          const unitLookup = new Map();
          getChapters().forEach(c => c.units.forEach(u => unitLookup.set(u.id, { c, u })));
          classifiedItems = applyDefaultUnit(aiRes.map(item => {
            const info = unitLookup.get(item.unitId);
            return Object.assign({}, item, {
              chapterName: info ? info.c.name : (item.chapterName || ''),
              unitName: info ? info.u.name : (item.unitName || '')
            });
          }));
          ExamApp.App.showToast(`AI đã phân tích xong ${classifiedItems.length} câu hỏi!`, 'success');
          refresh(modal);
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Phân tích bằng AI (Hỗ trợ PDF scan)';
        }
      });

      modal.querySelectorAll('.bi-row-type').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.dataset.idx);
          classifiedItems[idx].type = sel.value;
          if (sel.value === 'tf' && !Array.isArray(classifiedItems[idx].tfItems)) {
            classifiedItems[idx].tfItems = [
              { text: 'Ý a)', correct: true, level: 'biet' },
              { text: 'Ý b)', correct: true, level: 'hieu' },
              { text: 'Ý c)', correct: false, level: 'hieu' },
              { text: 'Ý d)', correct: false, level: 'vd' }
            ];
          }
          if (sel.value === 'mcq' && !Array.isArray(classifiedItems[idx].options)) {
            classifiedItems[idx].options = ['', '', '', ''];
            classifiedItems[idx].answer = 'A';
          }
          refresh(modal);
        });
      });

      modal.querySelectorAll('.bi-row-unit').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.dataset.idx);
          const [cid, uid] = sel.value.split('|');
          classifiedItems[idx].chapterId = cid;
          classifiedItems[idx].unitId = uid;
        });
      });

      modal.querySelectorAll('.bi-row-level').forEach(sel => {
        sel.addEventListener('change', () => {
          classifiedItems[Number(sel.dataset.idx)].level = sel.value;
        });
      });

      modal.querySelectorAll('.bi-row-comp').forEach(sel => {
        sel.addEventListener('change', () => {
          classifiedItems[Number(sel.dataset.idx)].competency = sel.value;
        });
      });

      modal.querySelectorAll('.bi-row-del').forEach(btn => {
        btn.addEventListener('click', () => {
          classifiedItems.splice(Number(btn.dataset.idx), 1);
          refresh(modal);
        });
      });

      modal.querySelector('#btnBiSaveToBank').addEventListener('click', () => {
        const readyItems = classifiedItems.map(q => ({
          subject: q.subject || selSubject,
          grade: Number(q.grade || selGrade),
          chapterId: q.chapterId || '',
          unitId: q.unitId || '',
          type: q.type,
          level: q.level || 'hieu',
          competency: q.competency || ExamApp.Presets.getDefaultCompCode(q.subject || selSubject),
          content: q.content,
          options: q.options,
          answer: q.answer,
          tfItems: q.tfItems,
          rubric: q.rubric,
          solution: q.solution || '',
          svg: q.svg || '',
          imageDataUrl: q.imageDataUrl || '',
          sourceFile: q.sourceFile || ''
        }));
        const added = ExamApp.Store.importBankJson(readyItems);
        const dup = readyItems.length - added;
        ExamApp.App.closeModal();
        if (ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().signedIn && readyItems.length > 0) {
          ExamApp.CloudBank.uploadQuestions(readyItems, {
            fileName: readyItems[0].sourceFile || 'Nhap_de_tu_hop_thoai',
            fileType: 'pdf',
            subject: selSubject,
            grade: selGrade
          }).then(cRes => {
            const autoClsNote = cRes && cRes.autoClassified > 0 ? ` · tự phân loại ${cRes.autoClassified}` : '';
            ExamApp.App.showToast(`Đã kiểm tra & đồng bộ +${cRes.uploaded} câu lên Ngân hàng câu hỏi dùng chung${autoClsNote}${cRes.skipped ? ` (bỏ qua ${cRes.skipped} trùng)` : ''}!`, 'success');
          }).catch(err => {
            console.warn('Cloud upload from importer modal failed:', err);
          });
        }
        ExamApp.App.showToast(`Đã nhập thêm ${added} câu hỏi mới vào Ngân hàng${dup > 0 ? ` (bỏ qua ${dup} câu trùng)` : ''}.`, 'success');
        if (typeof onImported === 'function') onImported();
      });
    };

    const refresh = (modal) => {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    };

    ExamApp.App.openModal(
      'Nhập Ngân hàng câu hỏi từ Word (.docx) / PDF (.pdf)',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  function renderQuestionSnapshotHtml(q) {
    if (!q) return '';
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const visInner = renderSafeVisualHtml(q, 130);
    const vis = visInner
      ? `<div class="svg-holder${(q.svg && q.svg.includes('data-kind="bbt"')) ? ' bbt-holder' : ''}" style="margin:6px 0;">${visInner}</div>`
      : '';
    let ansHtml = '';
    if (q.type === 'mcq') {
      const letters = ['A', 'B', 'C', 'D'];
      ansHtml = `<div class="u-mt-4">${(q.options || []).map((opt, i) => {
        const isC = String(q.answer || '').toUpperCase() === letters[i];
        return `<div style="margin:2px 0;${isC ? 'color:#15803d;font-weight:700;' : ''}">${letters[i]}. ${renderRich(cleanOptText(opt))}${isC ? ' ✓' : ''}</div>`;
      }).join('')}</div>`;
    } else if (q.type === 'tf') {
      ansHtml = `<div class="u-mt-4">${(q.tfItems || []).map((it, i) => {
        const ch = String.fromCharCode(97 + i);
        return `<div style="margin:2px 0;"><strong>${ch})</strong> ${renderRich(cleanTfText(it.text))} <strong style="color:${it.correct ? '#15803d' : '#b91c1c'};">[${it.correct ? 'Đúng' : 'Sai'}]</strong></div>`;
      }).join('')}</div>`;
    } else if (q.type === 'short') {
      ansHtml = `<div class="u-mt-4"><strong>Đáp số:</strong> ${renderRich(String(q.answer || ''))}</div>`;
    } else if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      ansHtml = `<ul style="margin:4px 0 0 16px;padding:0;">${q.rubric.map(r => `<li>${renderRich(r.step || '')} (${esc(String(r.point || 0.25))}đ)</li>`).join('')}</ul>`;
    }
    const solHtml = q.solution ? `<div style="margin-top:4px;font-size:12px;color:#334155;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : '';
    return `<div>${renderRich(q.content || '')}</div>${vis}${ansHtml}${solHtml}`;
  }

  function applyAuditFixToQuestion(origQ, fixed) {
    if (!origQ || !fixed) return false;
    if (fixed.content !== undefined && String(fixed.content).trim()) origQ.content = fixed.content;
    if (fixed.solution !== undefined) origQ.solution = fixed.solution;
    if (origQ.type === 'mcq') {
      if (Array.isArray(fixed.options) && fixed.options.length === 4) origQ.options = fixed.options;
      if (fixed.answer && ['A', 'B', 'C', 'D'].includes(String(fixed.answer).toUpperCase())) {
        origQ.answer = String(fixed.answer).toUpperCase();
      }
    } else if (origQ.type === 'tf') {
      if (Array.isArray(fixed.tfItems) && fixed.tfItems.length === 4) origQ.tfItems = fixed.tfItems;
    } else if (origQ.type === 'short') {
      if (fixed.answer !== undefined) origQ.answer = String(fixed.answer);
    } else if (origQ.type === 'essay') {
      if (Array.isArray(fixed.rubric) && fixed.rubric.length > 0) origQ.rubric = fixed.rubric;
    }
    if (fixed.svg !== undefined) {
      origQ.svg = String(fixed.svg || '');
      if (origQ.svg) origQ.imageDataUrl = '';
    }
    return true;
  }

  function openAiReviewBankModal(initialTargetQs, onApplied, reviewCtx) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const fullBank = (ExamApp.Store.getState().questionBank || []).slice();
    const initialTargets = (Array.isArray(initialTargetQs) && initialTargetQs.length > 0)
      ? initialTargetQs
      : fullBank;

    if (initialTargets.length === 0) {
      ExamApp.App.showToast('Không có câu hỏi nào trong phạm vi hiện tại để rà soát.', 'warn');
      return;
    }

    const ctx = reviewCtx || {};
    const isSingleMode = initialTargets.length === 1;
    const hasFilteredSubset = !isSingleMode && initialTargets.length < fullBank.length;
    const CHUNK_SIZE = 25;
    const MAX_RENDER_CARDS = 40;

    // Mặc định: rà soát TOÀN BỘ NGÂN HÀNG (hoặc toàn bộ danh sách chọn), trừ khi mở cho 1 câu đơn lẻ
    let scopeMode = isSingleMode ? 'chunk' : 'full_bank'; // 'full_bank' | 'filtered' | 'chunk'
    let chunkIndex = Math.max(0, Number(ctx.initialChunkIndex) || 0);
    let startFromNo = 1;
    let autoApplyEachBatch = !isSingleMode;
    let onlyShowNeedsFix = true;
    let isRunning = false;
    let stopRequested = false;
    let stopResolver = null;
    let progressDone = 0;
    let progressTotal = 0;
    let progressText = '';
    let auditMode = '';
    let reviewResults = [];
    let autoAppliedCount = 0;
    let failedBatchesCount = 0;
    let renderLimit = MAX_RENDER_CARDS;
    const checkedFixIds = new Set();

    const getScopeBaseList = () => {
      if (scopeMode === 'full_bank' && fullBank.length > 0) return fullBank;
      return initialTargets;
    };

    const getActiveScope = () => {
      const baseList = getScopeBaseList();
      const totalChunks = Math.max(1, Math.ceil(baseList.length / CHUNK_SIZE));
      if (chunkIndex >= totalChunks) chunkIndex = totalChunks - 1;
      if (scopeMode === 'chunk') {
        const startIdx = chunkIndex * CHUNK_SIZE;
        const items = baseList.slice(startIdx, startIdx + CHUNK_SIZE);
        return {
          baseList,
          items,
          startIdx,
          startNo: startIdx + 1,
          endNo: startIdx + items.length,
          chunkIdx: chunkIndex,
          totalChunks
        };
      }
      const safeStartNo = Math.max(1, Math.min(baseList.length, Number(startFromNo) || 1));
      const startIdx = safeStartNo - 1;
      const items = baseList.slice(startIdx);
      return {
        baseList,
        items,
        startIdx,
        startNo: safeStartNo,
        endNo: baseList.length,
        chunkIdx: chunkIndex,
        totalChunks
      };
    };

    const buildBodyHtml = () => {
      const sc = getActiveScope();
      const scoped = sc.items;
      const byId = new Map(sc.baseList.map((q, idx) => [q.id, { q, dispNo: idx + 1 }]));
      const needsFixList = reviewResults.filter(r => r.status === 'needs_fix' && r.fixed);
      const majorCnt = reviewResults.filter(r => r.severity === 'major').length;
      const minorCnt = reviewResults.filter(r => r.severity === 'minor').length;
      const okCnt = reviewResults.filter(r => r.status === 'ok').length;
      const shownResults = onlyShowNeedsFix ? needsFixList : reviewResults;
      const visibleResults = shownResults.slice(0, renderLimit);
      const pct = progressTotal > 0 ? Math.min(100, Math.round((progressDone / progressTotal) * 100)) : 0;

      const resultsHtml = reviewResults.length === 0
        ? `<div style="padding:18px;text-align:center;color:#475569;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
            ${scopeMode === 'chunk'
              ? `Hệ thống sẽ rà soát lần lượt <strong>${scoped.length} câu đang chọn (Câu ${sc.startNo}–${sc.endNo})</strong>.`
              : `Hệ thống sẽ rà soát tuần tự từng lô cho <strong>toàn bộ ${scoped.length} câu</strong> (Câu ${sc.startNo}–${sc.endNo}), ${autoApplyEachBatch ? '<strong>tự động áp dụng, lưu &amp; đồng bộ ngay sau mỗi lô</strong>' : 'giữ lại bản đề xuất để thầy/cô duyệt trước khi áp dụng'}.`
            }<br>
            Bấm <strong>⚡ Quét &amp; chuẩn hóa Offline</strong> hoặc <strong>🛡️ AI rà soát &amp; chỉnh chuẩn SGK</strong> để bắt đầu.
          </div>`
        : `
          <div class="bank-review-summary">
            <div>
              <strong>Kết quả (${auditMode === 'ai' ? 'AI chuẩn SGK' : 'Quét nhanh Offline'} · ${reviewResults.length}/${scoped.length} câu):</strong>
              <span class="badge badge-biet" style="margin-left:6px;">Đạt chuẩn: ${okCnt}</span>
              ${autoAppliedCount > 0 ? `<span class="badge badge-biet" style="margin-left:4px;background:#dcfce7;color:#166534;">✅ Đã tự sửa &amp; lưu: ${autoAppliedCount}</span>` : ''}
              <span class="badge badge-vd u-ml-4">Lỗi nặng / Đáp án: ${majorCnt}</span>
              <span class="badge badge-hieu u-ml-4">Chuẩn hóa công thức/hình: ${minorCnt}</span>
              ${failedBatchesCount > 0 ? `<span class="badge badge-vd u-ml-4">Bỏ qua ${failedBatchesCount} lô nghẽn mạng</span>` : ''}
            </div>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;">
              <input type="checkbox" id="chkReviewOnlyFix" ${onlyShowNeedsFix ? 'checked' : ''}>
              Chỉ hiện câu cần duyệt (${needsFixList.length})
            </label>
          </div>
          ${shownResults.length === 0
            ? (isRunning
                ? '<div style="padding:14px;text-align:center;color:#1e40af;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;font-size:13px;">Đang rà soát tuần tự các lô tiếp theo... (các câu đã sửa được tự động lưu ngay sau mỗi lô).</div>'
                : `<div style="padding:18px;text-align:center;color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;font-weight:600;">✓ Đã rà soát xong ${reviewResults.length} câu${autoAppliedCount > 0 ? ` — đã tự động chỉnh chuẩn &amp; lưu ${autoAppliedCount} câu vào ngân hàng` : ' — toàn bộ đều đạt chuẩn SGK'}!</div>`)
            : `<div style="max-height:370px;overflow-y:auto;padding-right:4px;">
                ${visibleResults.map((res) => {
                  const entry = byId.get(res.id);
                  if (!entry) return '';
                  const orig = entry.q;
                  const dispNo = entry.dispNo;
                  const needsFix = res.status === 'needs_fix' && res.fixed;
                  const cls = !needsFix ? 'is-ok' : (res.severity === 'major' ? 'is-major' : 'is-minor');
                  const unitInfo = getUnitDisplay(orig.subject, orig.grade, orig.unitId);
                  const previewFixed = needsFix ? Object.assign({}, orig, res.fixed, { svg: res.fixed.svg !== undefined ? res.fixed.svg : orig.svg, imageDataUrl: res.fixed.svg ? '' : orig.imageDataUrl }) : null;
                  return `<div class="bank-review-item ${cls}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <div class="u-flex-wrap">
                        ${needsFix ? `<input type="checkbox" class="chk-rv-apply" data-id="${esc(orig.id)}" ${checkedFixIds.has(orig.id) ? 'checked' : ''}>` : '✅'}
                        <strong>Câu ${dispNo} (${esc(ExamApp.Presets.getSubjectShortName(orig.subject))} ${orig.grade} · ${esc(unitInfo.short)})</strong>
                        <span class="badge ${res.severity === 'major' ? 'badge-vd' : (needsFix ? 'badge-hieu' : 'badge-biet')}">
                          ${res.autoApplied ? 'Đã tự chỉnh chuẩn & lưu' : (res.severity === 'major' ? 'Cần sửa đáp án / chưa khớp nguồn' : (needsFix ? 'Chuẩn hóa SGK' : (res.knowledgeScope === 'advanced_verified' ? 'Đạt chuẩn · Nâng cao' : 'Đạt chuẩn SGK')))}
                        </span>
                        ${res.knowledgeScope === 'advanced_verified' ? '<span class="badge badge-info">🎓 Nâng cao ngoài SGK (Đã kiểm chứng)</span>' : ''}
                        ${(res.sgkAligned === false || res.knowledgeScope === 'unverified') ? '<span class="badge badge-vd">⚠️ Chưa khớp SGK / Nguồn chính thống</span>' : ''}
                        ${res.textbookRef ? `<span style="font-size:11.5px;color:#1e3a8a;background:#eef2ff;padding:2px 6px;border-radius:4px;">📖 ${esc(res.textbookRef)}</span>` : ''}
                      </div>
                      ${needsFix ? `<button type="button" class="btn btn-xs btn-success btn-rv-single" data-id="${esc(orig.id)}" ${isRunning ? 'disabled' : ''}>Áp dụng câu này</button>` : ''}
                    </div>
                    ${Array.isArray(res.officialSources) && res.officialSources.length > 0 ? `<div style="margin-top:4px;font-size:11.5px;color:#334155;">🌐 <strong>Nguồn chính thống:</strong> ${res.officialSources.slice(0, 3).map(s => s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:#1d4ed8;margin-right:8px;">${esc(s.title)}</a>` : `<span style="margin-right:8px;">${esc(s.title)}</span>`).join('')}</div>` : ''}
                    ${res.issues && res.issues.length > 0 ? `<ul style="margin:6px 0 0 18px;padding:0;font-size:12px;color:#991b1b;">${res.issues.map(ms => `<li>${esc(ms)}</li>`).join('')}</ul>` : ''}
                    ${needsFix ? `
                      <div class="bank-review-diff">
                        <div class="bank-diff-col">
                          <div style="font-size:11px;font-weight:700;color:#64748b;margin-bottom:4px;">BẢN HIỆN TẠI</div>
                          ${renderQuestionSnapshotHtml(orig)}
                        </div>
                        <div class="bank-diff-col is-fixed">
                          <div style="font-size:11px;font-weight:700;color:#166534;margin-bottom:4px;">ĐỀ XUẤT ĐIỀU CHỈNH (CHUẨN SGK)</div>
                          ${renderQuestionSnapshotHtml(previewFixed)}
                        </div>
                      </div>
                    ` : ''}
                  </div>`;
                }).join('')}
                ${shownResults.length > visibleResults.length ? `
                  <div style="text-align:center;margin-top:8px;">
                    <button type="button" class="btn btn-xs btn-outline" id="btnRvShowMore">Hiển thị thêm (${shownResults.length - visibleResults.length} câu còn lại)</button>
                  </div>
                ` : ''}
              </div>`
          }
        `;

      return `
        <div style="padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:10px;">
          ${!isSingleMode ? `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;">
                <label style="font-weight:700;color:#0f294a;">Phạm vi rà soát:</label>
                <select class="form-control" id="selRvScopeMode" style="width:auto;min-width:230px;padding:4px 8px;font-size:12.5px;" ${isRunning ? 'disabled' : ''}>
                  <option value="full_bank" ${scopeMode === 'full_bank' ? 'selected' : ''}>Toàn bộ Ngân hàng (${fullBank.length} câu — tự chạy đến hết)</option>
                  ${hasFilteredSubset ? `<option value="filtered" ${scopeMode === 'filtered' ? 'selected' : ''}>Theo bộ lọc / đang chọn (${initialTargets.length} câu)</option>` : ''}
                  <option value="chunk" ${scopeMode === 'chunk' ? 'selected' : ''}>Chỉ 25 câu hiển thị (Câu ${sc.startNo}–${Math.min(sc.baseList.length, sc.chunkIdx * CHUNK_SIZE + CHUNK_SIZE)})</option>
                </select>
                ${scopeMode !== 'chunk' ? `
                  <label style="font-size:12px;color:#475569;display:inline-flex;align-items:center;gap:4px;">
                    Từ câu:
                    <input type="number" id="inpRvStartFrom" class="form-control" min="1" max="${sc.baseList.length}" value="${sc.startNo}" style="width:74px;padding:3px 6px;font-size:12.5px;" ${isRunning ? 'disabled' : ''}>
                  </label>
                ` : `
                  <div class="btn-group">
                    <button type="button" class="btn btn-xs btn-outline" id="btnRvPrevChunk" ${(isRunning || sc.chunkIdx <= 0) ? 'disabled' : ''}>◀ 25 câu trước</button>
                    <button type="button" class="btn btn-xs btn-outline" id="btnRvNextChunk" ${(isRunning || sc.chunkIdx >= sc.totalChunks - 1) ? 'disabled' : ''}>25 câu tiếp ▶</button>
                  </div>
                `}
              </div>
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;font-weight:600;color:#166534;">
                <input type="checkbox" id="chkRvAutoApply" ${autoApplyEachBatch ? 'checked' : ''} ${isRunning ? 'disabled' : ''}>
                Tự áp dụng &amp; lưu ngay sau mỗi lô
              </label>
            </div>
          ` : ''}
          <div style="font-size:12px;color:#1e3a8a;">
            📚 <strong>Đối chiếu 2 tầng:</strong> Bộ SGK thống nhất <strong>KNTT (GDPT 2018)</strong>; với kiến thức nâng cao ngoài SGK tự động tra cứu &amp; kiểm chứng từ <strong>các nguồn chính thống trên Internet</strong>.
          </div>
        </div>

        ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('bankReviewAiBar') : ''}

        <div class="btn-group" style="margin-bottom:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-soft btn-sm" id="btnRvRunOffline" ${isRunning ? 'disabled' : ''}>⚡ Quét lỗi kỹ thuật &amp; chuẩn hóa SGK (${scoped.length} câu – Offline)</button>
          <button type="button" class="btn btn-success btn-sm" id="btnRvRunAi" ${isRunning ? 'disabled' : ''}>🛡️ AI tự giải &amp; đối chiếu SGK KNTT (${scoped.length} câu)</button>
          ${isRunning ? '<button type="button" class="btn btn-danger btn-sm" id="btnRvStop">⏹️ Dừng rà soát</button>' : ''}
        </div>

        <div id="rvProgressBox" style="margin-bottom:8px;padding:8px 10px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:12.5px;color:#92400e;${progressText ? '' : 'display:none;'}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:8px;">
            <span id="rvProgressText">${esc(progressText)}</span>
            <strong id="rvProgressPct">${pct}%</strong>
          </div>
          <div style="height:6px;background:#fde68a;border-radius:4px;overflow:hidden;">
            <div id="rvProgressBar" style="height:100%;width:${pct}%;background:#d97706;transition:width 0.25s ease;"></div>
          </div>
        </div>
        ${resultsHtml}
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-primary btn-sm" id="btnRvApplySelected" disabled>✅ Áp dụng các chỉnh sửa đã chọn</button>
      <button type="button" class="btn btn-success btn-sm" id="btnRvApplyAndNext" style="display:none;" disabled>✅ Áp dụng &amp; Sang 25 câu tiếp ▶</button>
    `;

    const updateProgressDomOnly = (modal) => {
      const box = modal.querySelector('#rvProgressBox');
      if (!box) return;
      if (!progressText) {
        box.style.display = 'none';
        return;
      }
      const pct = progressTotal > 0 ? Math.min(100, Math.round((progressDone / progressTotal) * 100)) : 0;
      box.style.display = '';
      const txtEl = box.querySelector('#rvProgressText');
      const pctEl = box.querySelector('#rvProgressPct');
      const barEl = box.querySelector('#rvProgressBar');
      if (txtEl) txtEl.textContent = progressText;
      if (pctEl) pctEl.textContent = pct + '%';
      if (barEl) barEl.style.width = pct + '%';
    };

    const bindEvents = (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'bankReviewAiBar');
      }

      const sc = getActiveScope();
      const applyBtn = modal.querySelector('#btnRvApplySelected');
      const applyNextBtn = modal.querySelector('#btnRvApplyAndNext');
      const syncApplyBtn = () => {
        const fixableIds = new Set(reviewResults.filter(r => r.status === 'needs_fix' && r.fixed).map(r => r.id));
        const cnt = Array.from(checkedFixIds).filter(id => fixableIds.has(id)).length;
        if (applyBtn) {
          applyBtn.disabled = cnt === 0 || isRunning;
          applyBtn.textContent = cnt > 0 ? `✅ Áp dụng ${cnt} chỉnh sửa đã chọn` : '✅ Áp dụng các chỉnh sửa đã chọn';
        }
        if (applyNextBtn) {
          const hasNext = scopeMode === 'chunk' && sc.chunkIdx < sc.totalChunks - 1;
          applyNextBtn.style.display = hasNext ? '' : 'none';
          applyNextBtn.disabled = cnt === 0 || isRunning;
        }
      };
      syncApplyBtn();

      const resetResults = () => {
        reviewResults = [];
        checkedFixIds.clear();
        autoAppliedCount = 0;
        failedBatchesCount = 0;
        renderLimit = MAX_RENDER_CARDS;
        progressText = '';
        progressDone = 0;
        progressTotal = 0;
      };

      const selScope = modal.querySelector('#selRvScopeMode');
      if (selScope) {
        selScope.addEventListener('change', (e) => {
          if (isRunning) return;
          scopeMode = e.target.value;
          autoApplyEachBatch = (scopeMode !== 'chunk');
          startFromNo = 1;
          resetResults();
          refresh(modal);
        });
      }

      const inpStart = modal.querySelector('#inpRvStartFrom');
      if (inpStart) {
        inpStart.addEventListener('change', (e) => {
          if (isRunning) return;
          startFromNo = Math.max(1, Math.min(sc.baseList.length, parseInt(e.target.value, 10) || 1));
          resetResults();
          refresh(modal);
        });
      }

      const chkAuto = modal.querySelector('#chkRvAutoApply');
      if (chkAuto) {
        chkAuto.addEventListener('change', (e) => {
          autoApplyEachBatch = e.target.checked;
          refresh(modal);
        });
      }

      const switchChunk = (nextIdx) => {
        if (isRunning) return;
        chunkIndex = Math.max(0, Math.min(sc.totalChunks - 1, nextIdx));
        resetResults();
        if (typeof ctx.syncPageCb === 'function') {
          ctx.syncPageCb(chunkIndex);
        }
        refresh(modal);
      };

      const btnPrev = modal.querySelector('#btnRvPrevChunk');
      if (btnPrev) btnPrev.addEventListener('click', () => switchChunk(chunkIndex - 1));
      const btnNext = modal.querySelector('#btnRvNextChunk');
      if (btnNext) btnNext.addEventListener('click', () => switchChunk(chunkIndex + 1));

      const chkOnly = modal.querySelector('#chkReviewOnlyFix');
      if (chkOnly) {
        chkOnly.addEventListener('change', (e) => {
          onlyShowNeedsFix = e.target.checked;
          renderLimit = MAX_RENDER_CARDS;
          refresh(modal);
        });
      }

      const btnMore = modal.querySelector('#btnRvShowMore');
      if (btnMore) {
        btnMore.addEventListener('click', () => {
          renderLimit += MAX_RENDER_CARDS;
          refresh(modal);
        });
      }

      modal.querySelectorAll('.chk-rv-apply').forEach(chk => {
        chk.addEventListener('change', () => {
          const qid = chk.getAttribute('data-id');
          if (chk.checked) checkedFixIds.add(qid);
          else checkedFixIds.delete(qid);
          syncApplyBtn();
        });
      });

      modal.querySelectorAll('.btn-rv-single').forEach(btn => {
        btn.addEventListener('click', () => {
          const qid = btn.getAttribute('data-id');
          const res = reviewResults.find(r => r.id === qid && r.fixed);
          const orig = ExamApp.Store.getQuestionById(qid);
          if (res && orig) {
            applyAuditFixToQuestion(orig, res.fixed);
            persistAndAutoSyncQuestions([orig], [], 'AI rà soát SGK');
            res.status = 'ok';
            res.severity = 'none';
            res.issues = [];
            res.fixed = null;
            checkedFixIds.delete(qid);
            ExamApp.App.showToast('Đã cập nhật câu hỏi theo chuẩn SGK và tự động lưu!', 'success');
            if (typeof onApplied === 'function') onApplied();
            refresh(modal);
          }
        });
      });

      modal.querySelector('#btnRvRunOffline').addEventListener('click', () => {
        const curSc = getActiveScope();
        const scoped = curSc.items;
        auditMode = 'offline';
        resetResults();
        reviewResults = ExamApp.GeminiAI.quickAuditBankQuestionsOffline(scoped);
        if (autoApplyEachBatch) {
          const modifiedList = [];
          reviewResults.forEach(r => {
            if (r.status === 'needs_fix' && r.fixed) {
              const orig = ExamApp.Store.getQuestionById(r.id);
              if (orig && applyAuditFixToQuestion(orig, r.fixed)) {
                modifiedList.push(orig);
                r.status = 'ok';
                r.severity = 'none';
                r.fixed = null;
                r.autoApplied = true;
              }
            }
          });
          autoAppliedCount = modifiedList.length;
          if (modifiedList.length > 0) {
            persistAndAutoSyncQuestions(modifiedList, [], 'Quét chuẩn hóa SGK Offline');
            ExamApp.App.showToast(`⚡ Đã quét toàn bộ ${scoped.length} câu và tự động chuẩn hóa & lưu ${modifiedList.length} câu!`, 'success');
            if (typeof onApplied === 'function') onApplied();
          } else {
            ExamApp.App.showToast(`⚡ Đã quét ${scoped.length} câu — toàn bộ công thức & kỹ thuật đều đạt chuẩn!`, 'success');
          }
        } else {
          reviewResults.forEach(r => { if (r.status === 'needs_fix' && r.fixed) checkedFixIds.add(r.id); });
        }
        refresh(modal);
      });

      const stopBtn = modal.querySelector('#btnRvStop');
      if (stopBtn) {
        stopBtn.addEventListener('click', () => {
          stopRequested = true;
          if (typeof stopResolver === 'function') {
            stopResolver();
            stopResolver = null;
          }
          stopBtn.disabled = true;
          stopBtn.textContent = 'Đang dừng...';
        });
      }

      modal.querySelector('#btnRvRunAi').addEventListener('click', () => {
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          const curSc = getActiveScope();
          const scoped = curSc.items;
          const BATCH_SIZE = scopeMode === 'chunk' ? 5 : 8;
          const BATCH_TIMEOUT_MS = 45000;
          const totalBatches = Math.max(1, Math.ceil(scoped.length / BATCH_SIZE));

          isRunning = true;
          stopRequested = false;
          auditMode = 'ai';
          resetResults();
          progressTotal = scoped.length;
          progressText = `Đang khởi chạy AI rà soát tuần tự ${scoped.length} câu (${totalBatches} lô)...`;
          refresh(modal);

          const stopPromise = new Promise(resolve => { stopResolver = resolve; });

          try {
            for (let b = 0; b < totalBatches; b++) {
              if (stopRequested) break;
              const startIdx = b * BATCH_SIZE;
              const slice = scoped.slice(startIdx, startIdx + BATCH_SIZE);
              const rangeStart = curSc.startNo + startIdx;
              const rangeEnd = curSc.startNo + startIdx + slice.length - 1;
              progressDone = startIdx;
              progressText = `AI đang rà soát lô ${b + 1}/${totalBatches} (Câu ${rangeStart}–${rangeEnd} / ${curSc.endNo}) · Đã tự sửa & lưu: ${autoAppliedCount} câu...`;
              updateProgressDomOnly(modal);

              let batchOut = null;
              let lastErr = null;
              for (let attempt = 0; attempt < 3; attempt++) {
                if (stopRequested) break;
                try {
                  let timeoutId = null;
                  const timeoutPromise = new Promise((_, reject) => {
                    timeoutId = setTimeout(() => reject(new Error('BATCH_TIMEOUT')), BATCH_TIMEOUT_MS);
                  });
                  const aiPromise = ExamApp.GeminiAI.auditAndFixBankQuestions(slice, null, {
                    batchSize: slice.length,
                    shouldStop: () => stopRequested
                  });
                  const res = await Promise.race([
                    aiPromise.finally(() => { if (timeoutId) clearTimeout(timeoutId); }),
                    timeoutPromise,
                    stopPromise.then(() => '__STOPPED__')
                  ]);
                  if (timeoutId) clearTimeout(timeoutId);
                  if (res === '__STOPPED__' || stopRequested) {
                    stopRequested = true;
                    break;
                  }
                  batchOut = Array.isArray(res) ? res : [];
                  lastErr = null;
                  break;
                } catch (err) {
                  lastErr = err;
                  const msg = String((err && err.message) || '');
                  const isFatal = /API key|chưa nhập|401|403|invalid.*key/i.test(msg);
                  if (isFatal) throw err;
                  if (attempt < 2 && !stopRequested) {
                    const waitMs = (attempt + 1) * 1800;
                    progressText = `Lô ${b + 1}/${totalBatches} ${msg === 'BATCH_TIMEOUT' ? 'phản hồi chậm (>45s)' : 'gặp lỗi tạm thời'} — tự thử lại (${attempt + 2}/3)...`;
                    updateProgressDomOnly(modal);
                    await Promise.race([new Promise(r => setTimeout(r, waitMs)), stopPromise]);
                  }
                }
              }

              if (stopRequested) break;

              if (batchOut && batchOut.length > 0) {
                const batchModified = [];
                batchOut.forEach(r => {
                  if (!r) return;
                  if (autoApplyEachBatch && r.status === 'needs_fix' && r.fixed) {
                    const orig = ExamApp.Store.getQuestionById(r.id);
                    if (orig && applyAuditFixToQuestion(orig, r.fixed)) {
                      batchModified.push(orig);
                      r.status = 'ok';
                      r.severity = 'none';
                      r.fixed = null;
                      r.autoApplied = true;
                    }
                  } else if (r.status === 'needs_fix' && r.fixed) {
                    checkedFixIds.add(r.id);
                  }
                  reviewResults.push(r);
                });
                if (batchModified.length > 0) {
                  autoAppliedCount += batchModified.length;
                  persistAndAutoSyncQuestions(batchModified, [], '');
                }
              } else if (lastErr) {
                failedBatchesCount++;
              }

              progressDone = Math.min(scoped.length, startIdx + slice.length);
              progressText = `Đã xong lô ${b + 1}/${totalBatches} (${progressDone}/${scoped.length} câu) · Đã tự sửa & lưu: ${autoAppliedCount} câu${failedBatchesCount > 0 ? ` · Bỏ qua ${failedBatchesCount} lô lỗi` : ''}`;
              updateProgressDomOnly(modal);

              if (!stopRequested && b < totalBatches - 1) {
                await Promise.race([new Promise(r => setTimeout(r, 250)), stopPromise]);
              }
            }

            if (stopRequested) {
              const nextNo = Math.min(curSc.baseList.length, curSc.startNo + progressDone);
              startFromNo = nextNo;
              progressText = `Đã dừng tại ${progressDone}/${scoped.length} câu (đã tự lưu ${autoAppliedCount} câu). Lần sau có thể tiếp tục từ Câu ${nextNo}.`;
            } else {
              progressDone = scoped.length;
              progressText = `✓ Hoàn tất rà soát ${scoped.length} câu! Đã tự chỉnh chuẩn & lưu ${autoAppliedCount} câu${failedBatchesCount > 0 ? ` (${failedBatchesCount} lô bỏ qua do nghẽn mạng)` : ''}.`;
              ExamApp.App.showToast(`🛡️ Hoàn tất AI rà soát ${scoped.length} câu (đã tự chỉnh chuẩn & lưu ${autoAppliedCount} câu)!`, 'success');
            }
            if (autoAppliedCount > 0 && typeof onApplied === 'function') {
              onApplied();
            }
          } catch (err) {
            progressText = '';
            ExamApp.App.showToast(err.message || 'Lỗi khi chạy AI rà soát SGK.', 'error');
          } finally {
            isRunning = false;
            stopRequested = false;
            stopResolver = null;
            refresh(modal);
          }
        });
      });

      const applyCheckedFixes = () => {
        const modifiedList = [];
        reviewResults.forEach(r => {
          if (r.status === 'needs_fix' && r.fixed && checkedFixIds.has(r.id)) {
            const orig = ExamApp.Store.getQuestionById(r.id);
            if (orig && applyAuditFixToQuestion(orig, r.fixed)) modifiedList.push(orig);
          }
        });
        if (modifiedList.length > 0) {
          persistAndAutoSyncQuestions(modifiedList, [], 'AI rà soát SGK');
        }
        return modifiedList.length;
      };

      if (applyBtn) {
        applyBtn.addEventListener('click', () => {
          const applied = applyCheckedFixes();
          if (applied > 0) {
            ExamApp.App.closeModal();
            ExamApp.App.showToast(`Đã cập nhật ${applied} câu hỏi đạt chuẩn SGK!`, 'success');
            if (typeof onApplied === 'function') onApplied();
          }
        });
      }

      if (applyNextBtn) {
        applyNextBtn.addEventListener('click', () => {
          const applied = applyCheckedFixes();
          if (applied > 0) {
            ExamApp.App.showToast(`Đã áp dụng ${applied} chỉnh sửa và chuyển sang 25 câu tiếp theo!`, 'success');
            if (typeof onApplied === 'function') onApplied();
          }
          if (chunkIndex < sc.totalChunks - 1) {
            switchChunk(chunkIndex + 1);
          }
        });
      }
    };

    const refresh = (modal) => {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    };

    ExamApp.App.openModal(
      isSingleMode ? '🛡️ AI Rà soát & Chỉnh chuẩn SGK' : '🛡️ AI Rà soát & Chỉnh chuẩn SGK — Toàn bộ ngân hàng',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  function openExportBankModal(initialScope) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const sc = Object.assign({
      subject: filters.subject || 'all',
      grade: filters.grade || 'all',
      chapter: filters.chapter || 'all',
      unit: filters.unit || 'all',
      type: filters.type || 'all',
      level: filters.level || 'all',
      useSelectedOnly: false
    }, initialScope || {});

    let useSelectedOnly = Boolean(sc.useSelectedOnly && selectedIds.size > 0);
    let includeAnswers = true;
    let includeSolutions = true;
    let includeTags = true;
    const curSettings = (ExamApp.Store.getState() && ExamApp.Store.getState().settings) || {};
    let wordFormulaMode = curSettings.wordFormulaMode || 'tex';

    const getTargetQuestions = () => {
      const bank = ExamApp.Store.getState().questionBank || [];
      if (useSelectedOnly && selectedIds.size > 0) {
        return bank.filter(q => selectedIds.has(q.id));
      }
      return filterBankQuestions(bank, sc);
    };

    const buildBodyHtml = () => {
      const targetQs = getTargetQuestions();
      const cMcq = targetQs.filter(q => q.type === 'mcq').length;
      const cTf = targetQs.filter(q => q.type === 'tf').length;
      const cShort = targetQs.filter(q => q.type === 'short').length;
      const cEssay = targetQs.filter(q => q.type === 'essay').length;

      return `
        ${selectedIds.size > 0 ? `
          <div style="margin-bottom:10px;padding:8px 10px;background:#eff6ff;border:1px solid #93c5fd;border-radius:6px;font-size:13px;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;color:#1e3a8a;">
              <input type="checkbox" id="exUseSelectedOnly" ${useSelectedOnly ? 'checked' : ''}>
              Chỉ xuất ${selectedIds.size} câu đang tích chọn (bỏ tích để lọc theo Môn / Khối / Chương / Bài bên dưới)
            </label>
          </div>
        ` : ''}

        <div class="grid-2" style="margin-bottom:10px;${useSelectedOnly ? 'opacity:0.55;pointer-events:none;' : ''}">
          <div class="form-group">
            <label>Môn học</label>
            <select class="form-control" id="exSubject">
              ${ExamApp.Presets.renderSubjectOptionsHtml(sc.subject, { includeAll: true, allLabel: 'Tất cả các môn GDPT 2018' })}
            </select>
          </div>
          <div class="form-group">
            <label>Khối lớp</label>
            <select class="form-control" id="exGrade">
              <option value="all" ${sc.grade === 'all' ? 'selected' : ''}>Tất cả Khối 6–12</option>
              ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}" ${Number(sc.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Chương / Chủ đề</label>
            <select class="form-control" id="exChapter">
              ${buildChapterOptionsForPair(sc.subject, sc.grade, sc.chapter, { val: 'all', text: 'Tất cả Chương / Chủ đề' })}
            </select>
          </div>
          <div class="form-group">
            <label>Bài học / Đơn vị kiến thức</label>
            <select class="form-control" id="exUnit">
              ${buildUnitOptionsForPair(sc.subject, sc.grade, sc.unit, { val: 'all', text: 'Tất cả Bài học', valueMode: 'unitOnly' }, sc.chapter)}
            </select>
          </div>
          <div class="form-group">
            <label>Dạng thức câu hỏi</label>
            <select class="form-control" id="exType">
              <option value="all" ${sc.type === 'all' ? 'selected' : ''}>Tất cả Dạng thức</option>
              <option value="mcq" ${sc.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
              <option value="tf" ${sc.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
              <option value="short" ${sc.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
              <option value="essay" ${sc.type === 'essay' ? 'selected' : ''}>Tự luận</option>
            </select>
          </div>
          <div class="form-group">
            <label>Mức độ nhận thức</label>
            <select class="form-control" id="exLevel">
              <option value="all" ${sc.level === 'all' ? 'selected' : ''}>Tất cả Mức độ</option>
              <option value="biet" ${sc.level === 'biet' ? 'selected' : ''}>Nhận biết (Biết)</option>
              <option value="hieu" ${sc.level === 'hieu' ? 'selected' : ''}>Thông hiểu (Hiểu)</option>
              <option value="vd" ${sc.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
            </select>
          </div>
        </div>

        <div style="padding:10px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;margin-bottom:10px;font-size:13px;">
          <strong>Phạm vi sẽ xuất: ${targetQs.length} câu hỏi</strong>
          <span style="color:#475569;margin-left:8px;">(NLC: ${cMcq} · Đ/S: ${cTf} · TLN: ${cShort} · Tự luận: ${cEssay})</span>
        </div>

        <div style="padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;">
          <div style="display:flex;flex-wrap:wrap;gap:14px;font-size:13px;margin-bottom:8px;">
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="exIncAns" ${includeAnswers ? 'checked' : ''}> Kèm đáp án đúng
            </label>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="exIncSol" ${includeSolutions ? 'checked' : ''}> Kèm lời giải chi tiết / Hướng dẫn chấm
            </label>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="exIncTags" ${includeTags ? 'checked' : ''}> Ghi nhãn Bài học &amp; Mức độ
            </label>
          </div>
          <div style="display:flex;align-items:center;gap:8px;font-size:12.5px;">
            <label style="font-weight:600;white-space:nowrap;">Công thức khi xuất Word:</label>
            <select class="form-control" id="exWordFormulaMode" style="max-width:340px;font-size:12.5px;padding:4px 8px;">
              <option value="tex" ${wordFormulaMode === 'tex' ? 'selected' : ''}>MathType Toggle TeX ($...$ — chuẩn MathType)</option>
              <option value="omml" ${wordFormulaMode === 'omml' ? 'selected' : ''}>Word Equation chuẩn (OMML hiển thị ngay)</option>
              <option value="unicode" ${wordFormulaMode === 'unicode' ? 'selected' : ''}>Văn bản Unicode gọn nhẹ</option>
            </select>
          </div>
        </div>

        <div class="bank-export-grid">
          <button type="button" class="btn btn-primary" id="btnExDocx" ${targetQs.length === 0 ? 'disabled' : ''}>📄 Xuất Word (.docx)</button>
          <button type="button" class="btn btn-danger" id="btnExPdf" ${targetQs.length === 0 ? 'disabled' : ''}>📕 Xuất PDF (.pdf)</button>
          <button type="button" class="btn btn-soft" id="btnExTex" ${targetQs.length === 0 ? 'disabled' : ''}>📐 Xuất LaTeX (.tex)</button>
          <button type="button" class="btn btn-outline" id="btnExJson" ${targetQs.length === 0 ? 'disabled' : ''}>📦 Xuất JSON (.json)</button>
        </div>
      `;
    };

    const footerHtml = `<button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>`;

    const bindEvents = (modal) => {
      const selChk = modal.querySelector('#exUseSelectedOnly');
      if (selChk) {
        selChk.addEventListener('change', (e) => {
          useSelectedOnly = e.target.checked;
          refresh(modal);
        });
      }

      ['exSubject', 'exGrade', 'exChapter', 'exUnit', 'exType', 'exLevel'].forEach(id => {
        modal.querySelector('#' + id).addEventListener('change', () => {
          sc.subject = modal.querySelector('#exSubject').value;
          sc.grade = modal.querySelector('#exGrade').value;
          if (id === 'exSubject' || id === 'exGrade') {
            sc.chapter = 'all';
            sc.unit = 'all';
          } else if (id === 'exChapter') {
            sc.chapter = modal.querySelector('#exChapter').value;
            sc.unit = 'all';
          } else {
            sc.chapter = modal.querySelector('#exChapter').value;
            sc.unit = modal.querySelector('#exUnit').value;
          }
          sc.type = modal.querySelector('#exType').value;
          sc.level = modal.querySelector('#exLevel').value;
          refresh(modal);
        });
      });

      modal.querySelector('#exIncAns').addEventListener('change', (e) => { includeAnswers = e.target.checked; });
      modal.querySelector('#exIncSol').addEventListener('change', (e) => { includeSolutions = e.target.checked; });
      modal.querySelector('#exIncTags').addEventListener('change', (e) => { includeTags = e.target.checked; });
      modal.querySelector('#exWordFormulaMode').addEventListener('change', (e) => { wordFormulaMode = e.target.value; });

      const makeOpts = () => ({
        scope: {
          subject: sc.subject,
          grade: sc.grade,
          chapterId: sc.chapter,
          unitId: sc.unit,
          type: sc.type,
          level: sc.level,
          onlySelectedCount: useSelectedOnly ? selectedIds.size : 0
        },
        includeAnswers,
        includeSolutions,
        includeTags,
        wordFormulaMode
      });

      modal.querySelector('#btnExDocx').addEventListener('click', async () => {
        const btn = modal.querySelector('#btnExDocx');
        const old = btn.textContent;
        btn.disabled = true; btn.textContent = 'Đang tạo Word...';
        try {
          const fname = await ExamApp.BankExport.exportBankDocx(getTargetQuestions(), makeOpts());
          ExamApp.App.showToast(`Đã xuất file Word: ${fname}`, 'success');
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
        } finally {
          btn.disabled = false; btn.textContent = old;
        }
      });

      modal.querySelector('#btnExPdf').addEventListener('click', async () => {
        const btn = modal.querySelector('#btnExPdf');
        const old = btn.textContent;
        btn.disabled = true; btn.textContent = 'Đang tạo PDF...';
        try {
          const fname = await ExamApp.BankExport.exportBankPdf(getTargetQuestions(), makeOpts());
          ExamApp.App.showToast(`Đã xuất file PDF: ${fname}`, 'success');
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
        } finally {
          btn.disabled = false; btn.textContent = old;
        }
      });

      modal.querySelector('#btnExTex').addEventListener('click', () => {
        try {
          const fname = ExamApp.BankExport.exportBankTex(getTargetQuestions(), makeOpts());
          ExamApp.App.showToast(`Đã xuất file LaTeX: ${fname}`, 'success');
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
        }
      });

      modal.querySelector('#btnExJson').addEventListener('click', () => {
        try {
          const fname = ExamApp.BankExport.exportBankJson(getTargetQuestions(), makeOpts());
          ExamApp.App.showToast(`Đã xuất file JSON: ${fname}`, 'success');
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
        }
      });
    };

    const refresh = (modal) => {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    };

    ExamApp.App.openModal(
      '📤 Xuất Ngân hàng câu hỏi (Word · PDF · LaTeX · JSON)',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  function persistAndAutoSyncQuestions(modifiedList, deletedList, label, onSynced) {
    const mods = Array.isArray(modifiedList) ? modifiedList.filter(Boolean) : [];
    const dels = Array.isArray(deletedList) ? deletedList.filter(Boolean) : [];
    mods.forEach(q => {
      if (ExamApp.Store && typeof ExamApp.Store.markQuestionModified === 'function') {
        ExamApp.Store.markQuestionModified(q);
      }
    });
    ExamApp.Store.save();
    if (ExamApp.Store && typeof ExamApp.Store.emitBankChange === 'function') {
      ExamApp.Store.emitBankChange(dels.length > 0 ? 'delete' : 'upsert');
    }
    let cloudPromise = Promise.resolve({ updated: 0, uploaded: 0, deleted: 0, errors: 0 });
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function' && ExamApp.CloudBank.getStatus().signedIn && typeof ExamApp.CloudBank.syncModifiedQuestions === 'function') {
      cloudPromise = ExamApp.CloudBank.syncModifiedQuestions(mods, dels).then(res => {
        const total = (res && ((res.updated || 0) + (res.uploaded || 0) + (res.deleted || 0))) || 0;
        if (total > 0 && label) {
          ExamApp.App.showToast(`☁️ Đã tự động đồng bộ ${total} cập nhật (${label}) vào Ngân hàng câu hỏi dùng chung!`, 'success');
        }
        if (typeof onSynced === 'function') onSynced(res);
        return res;
      }).catch(() => ({ updated: 0, uploaded: 0, deleted: 0, errors: 1 }));
    }
    if (mods.length > 0 && ExamApp.DriveBank && typeof ExamApp.DriveBank.autoSyncIfAuthorized === 'function') {
      ExamApp.DriveBank.autoSyncIfAuthorized(mods, { interactive: false }).then(dRes => {
        if (dRes && !dRes.skipped && dRes.uploaded > 0 && label) {
          ExamApp.App.showToast(`📁 Đã tự động cập nhật +${dRes.uploaded} câu (${label}) lên Google Drive (${dRes.fileName})!`, 'success');
        }
      }).catch(() => {});
    }
    return cloudPromise;
  }

  function openDuplicateReviewBankModal(onChanged, opts) {
    const o = opts || {};
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const typeNameMap = { mcq: 'Nhiều lựa chọn', tf: 'Đúng – Sai', short: 'Trả lời ngắn', essay: 'Tự luận' };
    const lvNameMap = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' };

    let scopeMode = 'all'; // 'all' (mặc định áp dụng cho cả ngân hàng) | 'filtered'
    let minSimilarity = 0.75; // 1.0 | 0.75 | 0.65
    let filterTab = 'all'; // 'all' | 'exact' | 'near'
    let isAiBusy = false;
    let statusBanner = '';

    const keepChoiceByCluster = new Map(); // clusterId -> questionId
    const checkedActionIds = new Set(); // questionIds được chọn để xóa / AI thay thế
    let scanResult = null;

    const canDeleteQ = (q) => {
      if (!q) return false;
      if (q._source !== 'cloud') return true;
      return !(ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function') || ExamApp.CloudBank.canModifyQuestion(q);
    };

    const runScan = () => {
      const fullBank = ExamApp.Store.getState().questionBank || [];
      const filteredList = Array.isArray(o.filteredQuestions)
        ? o.filteredQuestions.map(q => ExamApp.Store.getQuestionById(q.id)).filter(Boolean)
        : fullBank;
      const targetList = (scopeMode === 'filtered' && filteredList.length > 0 && filteredList.length < fullBank.length)
        ? filteredList
        : fullBank;

      scanResult = ExamApp.Store.findDuplicateClustersInBank(targetList, {
        minSimilarity,
        sameSubjectTypeOnly: true
      });

      keepChoiceByCluster.clear();
      checkedActionIds.clear();
      (scanResult.clusters || []).forEach(cl => {
        keepChoiceByCluster.set(cl.id, cl.recommendedKeepId);
        cl.items.forEach(it => {
          if (it.question.id !== cl.recommendedKeepId && canDeleteQ(it.question)) {
            checkedActionIds.add(it.question.id);
          }
        });
      });
    };

    const renderCompactQ = (q) => {
      let extra = '';
      if (q.type === 'mcq' && Array.isArray(q.options)) {
        const letters = ['A', 'B', 'C', 'D'];
        extra = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:3px 10px;margin-top:4px;font-size:12px;">
          ${q.options.map((opt, i) => {
            const isC = String(q.answer || '').toUpperCase() === letters[i];
            return `<div style="${isC ? 'color:#15803d;font-weight:700;' : 'color:#334155;'}">${letters[i]}. ${renderRich(cleanOptText(opt))}${isC ? ' ✓' : ''}</div>`;
          }).join('')}
        </div>`;
      } else if (q.type === 'tf' && Array.isArray(q.tfItems)) {
        extra = `<div style="margin-top:4px;font-size:12px;">${q.tfItems.map((it, i) => {
          const ch = String.fromCharCode(97 + i);
          return `<div style="margin:2px 0;"><strong>${ch})</strong> ${renderRich(cleanTfText(it.text))} <strong style="color:${it.correct ? '#15803d' : '#b91c1c'};">[${it.correct ? 'Đúng' : 'Sai'}]</strong></div>`;
        }).join('')}</div>`;
      } else if (q.type === 'short') {
        extra = `<div style="margin-top:4px;font-size:12px;"><strong>Đáp số:</strong> ${renderRich(String(q.answer || ''))}</div>`;
      }
      return `<div style="font-size:13px;line-height:1.45;">${renderRich(q.content || '')}</div>${extra}`;
    };

    const getSourceBadgeHtml = (q) => {
      if (q._source === 'cloud') {
        return `<span class="badge badge-cloud">☁️ Dùng chung${q.authorName ? ' · ' + esc(q.authorName) : ''}</span>`;
      }
      if (q._source === 'seed') return `<span class="badge badge-type">📦 Có sẵn trên web</span>`;
      return `<span class="badge badge-type">💻 Cục bộ</span>`;
    };

    const getKeepIdForQuestion = (qid) => {
      if (!scanResult) return '';
      for (const cl of scanResult.clusters) {
        if (cl.items.some(it => it.question.id === qid)) {
          return keepChoiceByCluster.get(cl.id) || cl.recommendedKeepId || '';
        }
      }
      return '';
    };

    const buildBodyHtml = () => {
      if (!scanResult) runScan();
      const fullBank = ExamApp.Store.getState().questionBank || [];
      const filteredLen = Array.isArray(o.filteredQuestions)
        ? o.filteredQuestions.filter(q => ExamApp.Store.getQuestionById(q.id)).length
        : fullBank.length;

      const allClusters = scanResult.clusters || [];
      const exactClusters = allClusters.filter(c => c.isExact);
      const nearClusters = allClusters.filter(c => !c.isExact);
      const shownClusters = filterTab === 'exact'
        ? exactClusters
        : (filterTab === 'near' ? nearClusters : allClusters);

      return `
        <div style="padding:10px 12px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:8px;margin-bottom:10px;font-size:13px;">
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
              <label style="font-weight:600;color:#4c1d95;">Phạm vi:</label>
              <select class="form-control" id="selDupScope" style="width:auto;min-width:210px;padding:4px 8px;font-size:12.5px;" ${isAiBusy ? 'disabled' : ''}>
                <option value="all" ${scopeMode === 'all' ? 'selected' : ''}>Toàn bộ Ngân hàng (${fullBank.length} câu)</option>
                ${filteredLen < fullBank.length ? `<option value="filtered" ${scopeMode === 'filtered' ? 'selected' : ''}>Chỉ bộ lọc đang xem (${filteredLen} câu)</option>` : ''}
              </select>
              <label style="font-weight:600;color:#4c1d95;margin-left:4px;">Độ nhạy:</label>
              <select class="form-control" id="selDupThreshold" style="width:auto;min-width:210px;padding:4px 8px;font-size:12.5px;" ${isAiBusy ? 'disabled' : ''}>
                <option value="0.75" ${minSimilarity === 0.75 ? 'selected' : ''}>Trùng &amp; gần giống (≥ 75% – Khuyên dùng)</option>
                <option value="1" ${minSimilarity === 1 ? 'selected' : ''}>Chỉ trùng chính xác nội dung (100%)</option>
                <option value="0.65" ${minSimilarity === 0.65 ? 'selected' : ''}>Quét mở rộng (≥ 65% – Cùng dạng)</option>
              </select>
            </div>
            <button type="button" class="btn btn-soft btn-xs" id="btnDupRescan" ${isAiBusy ? 'disabled' : ''}>🔄 Quét lại</button>
          </div>
          <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
            <div>
              Đã quét <strong>${scanResult.totalQuestionsScanned} câu</strong>:
              <span class="badge ${allClusters.length > 0 ? 'badge-vd' : 'badge-biet'}" style="margin-left:6px;">${allClusters.length} cụm trùng (${scanResult.duplicateExcessCount} câu dư)</span>
              <span class="badge badge-type u-ml-4">Trùng 100%: ${exactClusters.length}</span>
              <span class="badge badge-hieu u-ml-4">Gần giống: ${nearClusters.length}</span>
            </div>
            ${allClusters.length > 0 ? `
              <div class="btn-group" style="gap:4px;">
                <button type="button" class="btn btn-xs ${filterTab === 'all' ? 'btn-primary' : 'btn-outline'} btn-dup-tab" data-tab="all">Tất cả (${allClusters.length})</button>
                <button type="button" class="btn btn-xs ${filterTab === 'exact' ? 'btn-primary' : 'btn-outline'} btn-dup-tab" data-tab="exact">Trùng 100% (${exactClusters.length})</button>
                <button type="button" class="btn btn-xs ${filterTab === 'near' ? 'btn-primary' : 'btn-outline'} btn-dup-tab" data-tab="near">Gần giống (${nearClusters.length})</button>
              </div>
            ` : ''}
          </div>
          <div style="margin-top:6px;font-size:12px;color:#475569;">
            💡 Khi xóa câu trùng đang dùng trong đề kiểm tra, hệ thống tự động trỏ sang <strong>câu được giữ lại</strong> để không làm hỏng đề. Mọi xóa/thay thế được <strong>tự động lưu &amp; cập nhật vào Ngân hàng câu hỏi dùng chung</strong> cho các lần sử dụng sau.
          </div>
        </div>

        ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('dupBankAiKeyBar') : ''}

        ${statusBanner ? `<div style="margin-bottom:8px;padding:8px 10px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:12.5px;color:#92400e;">${esc(statusBanner)}</div>` : ''}

        ${shownClusters.length === 0
          ? `<div style="padding:22px;text-align:center;color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;font-weight:600;font-size:13.5px;">
              ✓ Không phát hiện câu hỏi trùng nội dung nào trong phạm vi ${scanResult.totalQuestionsScanned} câu đã quét!
            </div>`
          : `<div style="max-height:420px;overflow-y:auto;padding-right:4px;display:flex;flex-direction:column;gap:10px;">
              ${shownClusters.map((cl, cIdx) => {
                const chosenKeep = keepChoiceByCluster.get(cl.id) || cl.recommendedKeepId;
                const pct = Math.round((cl.maxSimilarity || 0) * 100);
                const subjName = ExamApp.Presets.getSubjectName(cl.subject);
                const tName = typeNameMap[cl.type] || cl.type;
                return `<div style="border:1px solid ${cl.isExact ? '#fca5a5' : '#fcd34d'};border-left:4px solid ${cl.isExact ? '#dc2626' : '#d97706'};border-radius:8px;background:#fff;padding:10px 12px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #f1f5f9;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <strong>Cụm #${cIdx + 1} (${cl.items.length} câu)</strong>
                      <span class="badge ${cl.isExact ? 'badge-vd' : 'badge-hieu'}">${cl.isExact ? 'Trùng 100%' : `Giống ~${pct}%`}</span>
                      <span class="badge badge-type">${esc(subjName)} ${cl.grade || ''} · ${esc(tName)}</span>
                    </div>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:8px;">
                    ${cl.items.map((it) => {
                      const q = it.question;
                      const isKept = q.id === chosenKeep;
                      const isRec = q.id === cl.recommendedKeepId;
                      const allowDel = canDeleteQ(q);
                      const isChecked = !isKept && checkedActionIds.has(q.id);
                      const unitInfo = getUnitDisplay(q.subject, q.grade, q.unitId);
                      return `<div style="padding:8px 10px;border-radius:6px;border:1px solid ${isKept ? '#86efac' : (isChecked ? '#fca5a5' : '#e2e8f0')};background:${isKept ? '#f0fdf4' : (isChecked ? '#fef2f2' : '#f8fafc')};">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;">
                            <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;font-weight:700;color:${isKept ? '#15803d' : '#475569'};">
                              <input type="radio" name="dupKeep_${esc(cl.id)}" class="rad-dup-keep" data-cluster="${esc(cl.id)}" data-qid="${esc(q.id)}" ${isKept ? 'checked' : ''} ${isAiBusy ? 'disabled' : ''}>
                              ${isKept ? '✓ Giữ lại câu này' : 'Chọn giữ'}
                            </label>
                            ${!isKept ? `
                              <label style="display:inline-flex;align-items:center;gap:4px;cursor:${allowDel ? 'pointer' : 'not-allowed'};color:${allowDel ? '#b91c1c' : '#94a3b8'};font-weight:600;">
                                <input type="checkbox" class="chk-dup-action" data-qid="${esc(q.id)}" ${isChecked ? 'checked' : ''} ${(!allowDel || isAiBusy) ? 'disabled' : ''}>
                                ${allowDel ? 'Chọn xóa / thay thế' : 'Của GV khác (không xóa được)'}
                              </label>
                            ` : ''}
                            ${isRec ? '<span class="badge badge-biet">★ Khuyên giữ</span>' : ''}
                            ${getSourceBadgeHtml(q)}
                            <span class="badge badge-${q.level === 'biet' ? 'biet' : (q.level === 'hieu' ? 'hieu' : 'vd')}">${esc(lvNameMap[q.level] || q.level)}</span>
                            <span class="badge q-unit-badge" style="max-width:220px;">📚 ${esc(unitInfo.short || unitInfo.full || 'Chưa phân bài')}</span>
                            ${q.solution ? '<span class="badge badge-biet">Có lời giải</span>' : ''}
                          </div>
                          ${!isKept && allowDel ? `
                            <button type="button" class="btn btn-xs btn-warning btn-dup-ai-replace-one" data-qid="${esc(q.id)}" data-cluster="${esc(cl.id)}" ${isAiBusy ? 'disabled' : ''} title="Dùng AI sáng tạo 1 câu hỏi mới hoàn toàn (cùng bài/mức độ) để thay câu trùng này">✨ AI tạo câu mới thay</button>
                          ` : ''}
                        </div>
                        ${it.usedIn && it.usedIn.length > 0 ? `<div style="font-size:11.5px;color:#1d4ed8;margin-bottom:4px;">📌 Đang dùng trong: ${esc(it.usedIn.join(' · '))}</div>` : ''}
                        ${renderCompactQ(q)}
                      </div>`;
                    }).join('')}
                  </div>
                </div>`;
              }).join('')}
            </div>`
        }
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-warning btn-sm" id="btnDupAiReplaceSelected" disabled>🤖 AI tạo câu mới thay các câu đã chọn</button>
      <button type="button" class="btn btn-danger btn-sm" id="btnDupDeleteExact100" style="background:#b91c1c;border-color:#991b1b;" disabled>🧹 Xóa câu trùng 100%</button>
      <button type="button" class="btn btn-danger btn-sm" id="btnDupDeleteSelected" disabled>🗑️ Xóa các câu trùng đã chọn</button>
    `;

    const getExactDuplicateIds = () => {
      if (!scanResult || !Array.isArray(scanResult.clusters)) return [];
      const ids = [];
      scanResult.clusters.forEach(cl => {
        if (!cl.isExact) return;
        const keepId = keepChoiceByCluster.get(cl.id) || cl.recommendedKeepId;
        cl.items.forEach(it => {
          if (it.question.id !== keepId && canDeleteQ(it.question)) {
            ids.push(it.question.id);
          }
        });
      });
      return ids;
    };

    const bindEvents = (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'dupBankAiKeyBar');
      }

      const delBtn = modal.querySelector('#btnDupDeleteSelected');
      const delExactBtn = modal.querySelector('#btnDupDeleteExact100');
      const aiBtn = modal.querySelector('#btnDupAiReplaceSelected');
      const syncFooter = () => {
        const cnt = checkedActionIds.size;
        const exactIds = getExactDuplicateIds();
        if (delExactBtn) {
          delExactBtn.style.display = exactIds.length > 0 ? '' : 'none';
          delExactBtn.disabled = exactIds.length === 0 || isAiBusy;
          delExactBtn.textContent = `🧹 Xóa ${exactIds.length} bản dư 100% (giữ 1 câu/cụm)`;
        }
        if (delBtn) {
          delBtn.disabled = cnt === 0 || isAiBusy;
          delBtn.textContent = cnt > 0 ? `🗑️ Xóa ${cnt} bản dư đã chọn (giữ 1 câu/cụm)` : '🗑️ Xóa bản trùng đã chọn';
        }
        if (aiBtn) {
          aiBtn.disabled = cnt === 0 || isAiBusy;
          aiBtn.textContent = cnt > 0 ? `🤖 AI thay thế ${Math.min(cnt, 10)}/${cnt} câu đã chọn` : '🤖 AI tạo câu mới thay các câu đã chọn';
        }
      };
      syncFooter();

      const selScope = modal.querySelector('#selDupScope');
      if (selScope) {
        selScope.addEventListener('change', () => {
          scopeMode = selScope.value;
          runScan();
          refresh(modal);
        });
      }
      const selThr = modal.querySelector('#selDupThreshold');
      if (selThr) {
        selThr.addEventListener('change', () => {
          minSimilarity = Number(selThr.value) || 0.75;
          runScan();
          refresh(modal);
        });
      }
      const rescanBtn = modal.querySelector('#btnDupRescan');
      if (rescanBtn) {
        rescanBtn.addEventListener('click', () => {
          statusBanner = '';
          runScan();
          refresh(modal);
        });
      }
      modal.querySelectorAll('.btn-dup-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          filterTab = btn.getAttribute('data-tab') || 'all';
          refresh(modal);
        });
      });

      modal.querySelectorAll('.rad-dup-keep').forEach(rad => {
        rad.addEventListener('change', () => {
          const cid = rad.getAttribute('data-cluster');
          const qid = rad.getAttribute('data-qid');
          keepChoiceByCluster.set(cid, qid);
          checkedActionIds.delete(qid);
          const cl = (scanResult.clusters || []).find(c => c.id === cid);
          if (cl) {
            cl.items.forEach(it => {
              if (it.question.id !== qid && canDeleteQ(it.question)) {
                checkedActionIds.add(it.question.id);
              }
            });
          }
          refresh(modal);
        });
      });

      modal.querySelectorAll('.chk-dup-action').forEach(chk => {
        chk.addEventListener('change', () => {
          const qid = chk.getAttribute('data-qid');
          if (chk.checked) checkedActionIds.add(qid);
          else checkedActionIds.delete(qid);
          syncFooter();
        });
      });

      const runAiReplaceIds = (qids) => {
        const listIds = qids.slice(0, 10);
        if (listIds.length === 0) return;
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          isAiBusy = true;
          statusBanner = `AI đang sáng tạo ${listIds.length} câu hỏi mới hoàn toàn không trùng nội dung...`;
          refresh(modal);
          try {
            const fullBank = ExamApp.Store.getState().questionBank || [];
            const groupsBySubjGrade = new Map();
            listIds.forEach(qid => {
              const q = ExamApp.Store.getQuestionById(qid);
              if (!q) return;
              const gk = `${q.subject || 'math'}|${Number(q.grade) || 12}`;
              if (!groupsBySubjGrade.has(gk)) groupsBySubjGrade.set(gk, []);
              groupsBySubjGrade.get(gk).push(q);
            });

            const modifiedQs = [];
            for (const [gk, qs] of groupsBySubjGrade.entries()) {
              const [subj, grStr] = gk.split('|');
              const gr = Number(grStr) || 12;
              const slots = qs.map(q => {
                const uInfo = getUnitDisplay(q.subject, q.grade, q.unitId);
                return {
                  slotKey: q.id,
                  slotLabel: `${typeNameMap[q.type] || q.type} (${uInfo.short || ''})`,
                  subject: subj,
                  grade: gr,
                  type: q.type,
                  chapterId: q.chapterId || '',
                  unitId: q.unitId || '',
                  unitName: uInfo.full || '',
                  level: q.level || 'hieu',
                  competency: q.competency || '',
                  tfLevels: q.type === 'tf' && Array.isArray(q.tfItems) ? q.tfItems.map(x => x.level || 'hieu') : undefined,
                  originalContent: q.content || ''
                };
              });
              const avoidPool = fullBank.filter(x => x.subject === subj && Number(x.grade) === gr).slice(0, 35);
              const generated = await ExamApp.GeminiAI.suggestReplacementQuestionsForDuplicates(
                { subject: subj, grade: gr, essayDefaultPoint: 1 },
                slots,
                avoidPool
              );
              generated.forEach(gq => {
                const orig = ExamApp.Store.getQuestionById(gq.slotKey);
                if (!orig || !gq.content) return;
                orig.content = gq.content;
                orig.solution = gq.solution || orig.solution || '';
                if (gq.chapterId) orig.chapterId = gq.chapterId;
                if (gq.unitId) orig.unitId = gq.unitId;
                if (gq.level) orig.level = gq.level;
                if (gq.competency) orig.competency = gq.competency;
                if (orig.type === 'mcq' && Array.isArray(gq.options) && gq.options.length === 4) {
                  orig.options = gq.options;
                  orig.answer = gq.answer || 'A';
                } else if (orig.type === 'tf' && Array.isArray(gq.tfItems) && gq.tfItems.length === 4) {
                  orig.tfItems = gq.tfItems;
                } else if (orig.type === 'short') {
                  orig.answer = gq.answer !== undefined ? String(gq.answer) : '';
                } else if (orig.type === 'essay' && Array.isArray(gq.rubric) && gq.rubric.length > 0) {
                  orig.rubric = gq.rubric;
                }
                if (gq.svg) {
                  orig.svg = gq.svg;
                  orig.imageDataUrl = '';
                }
                modifiedQs.push(orig);
              });
            }

            if (modifiedQs.length > 0) {
              persistAndAutoSyncQuestions(modifiedQs, [], 'AI thay câu trùng');
              statusBanner = `✓ AI đã tạo và thay thế thành công ${modifiedQs.length} câu mới hoàn toàn (đã tự động lưu cho lần dùng sau).`;
              ExamApp.App.showToast(`AI đã thay thế ${modifiedQs.length} câu trùng bằng câu hỏi mới!`, 'success');
              if (typeof onChanged === 'function') onChanged();
            } else {
              statusBanner = 'AI chưa trả về câu thay thế hợp lệ. Thầy thử bấm lại.';
            }
            runScan();
          } catch (err) {
            statusBanner = '';
            ExamApp.App.showToast(err.message, 'error');
          } finally {
            isAiBusy = false;
            refresh(modal);
          }
        });
      };

      modal.querySelectorAll('.btn-dup-ai-replace-one').forEach(btn => {
        btn.addEventListener('click', () => {
          const qid = btn.getAttribute('data-qid');
          if (qid) runAiReplaceIds([qid]);
        });
      });

      if (aiBtn) {
        aiBtn.addEventListener('click', () => {
          runAiReplaceIds(Array.from(checkedActionIds));
        });
      }

      const executeDeleteIds = async (toDel, title, toastLabel, exactOnly) => {
        if (!toDel || toDel.length === 0) return;
        // Bảo vệ tuyệt đối: luôn chừa lại ít nhất 1 câu gốc chuẩn nhất trong mỗi cụm trùng
        const protectedKeepIds = new Set();
        const clusters = (scanResult && Array.isArray(scanResult.clusters)) ? scanResult.clusters : [];
        clusters.forEach(cl => {
          if (!cl || !Array.isArray(cl.items) || cl.items.length === 0) return;
          const keepId = keepChoiceByCluster.get(cl.id) || cl.recommendedKeepId || cl.items[0].question.id;
          if (keepId) protectedKeepIds.add(keepId);
        });
        const delSet = new Set(toDel.filter(qid => qid && !protectedKeepIds.has(qid)));
        let affectedClusters = 0;
        clusters.forEach(cl => {
          if (!cl || !Array.isArray(cl.items) || cl.items.length === 0) return;
          const itemIds = cl.items.map(it => it.question.id);
          const delInCluster = itemIds.filter(id => delSet.has(id));
          if (delInCluster.length === 0) return;
          if (delInCluster.length >= itemIds.length) {
            // Nếu vì bất kỳ lý do nào toàn bộ cụm bị chọn xóa -> ép giữ lại 1 câu chuẩn nhất
            const forceKeep = keepChoiceByCluster.get(cl.id) || cl.recommendedKeepId || itemIds[0];
            delSet.delete(forceKeep);
            protectedKeepIds.add(forceKeep);
          }
          affectedClusters++;
        });
        const finalToDel = Array.from(delSet);
        if (finalToDel.length === 0) {
          ExamApp.App.showToast('Mỗi cụm đã được bảo vệ giữ lại 1 câu gốc, không còn bản trùng dư nào để xóa.', 'info');
          return;
        }
        const promptMsg = exactOnly
          ? `Xóa ${finalToDel.length} bản trùng lặp 100% và CHỪA LẠI ĐÚNG 1 CÂU chuẩn nhất cho mỗi cụm (${affectedClusters} cụm → giữ lại ${affectedClusters} câu gốc, xóa ${finalToDel.length} bản dư; giữ nguyên các cụm gần giống)?`
          : `Xóa ${finalToDel.length} bản trùng dư đang chọn và CHỪA LẠI ĐÚNG 1 CÂU cho mỗi cụm (${affectedClusters} cụm → giữ lại ${affectedClusters} câu gốc; các đề đang dùng câu bị xóa sẽ tự động trỏ sang câu giữ lại)?`;

        const ok = await ExamApp.App.confirmDialog(promptMsg, {
          title,
          okText: `Xóa ${finalToDel.length} bản dư (giữ ${affectedClusters} câu gốc)`,
          danger: true
        });
        if (!ok) return;
        isAiBusy = true;
        statusBanner = `⏳ Đang xóa ${finalToDel.length} bản ${toastLabel}, chừa lại ${affectedClusters} câu gốc và cập nhật Ngân hàng câu hỏi...`;
        refresh(modal);
        const deletedObjs = [];
        finalToDel.forEach(qid => {
          const targetQ = ExamApp.Store.getQuestionById(qid);
          if (!targetQ || !canDeleteQ(targetQ)) return;
          const keepId = getKeepIdForQuestion(qid);
          const removed = ExamApp.Store.deleteQuestion(qid, {
            replaceWithId: (keepId && keepId !== qid) ? keepId : '',
            skipSave: true,
            skipEmit: true
          });
          if (removed) deletedObjs.push(removed);
          selectedIds.delete(qid);
        });
        try {
          if (typeof onChanged === 'function') onChanged();
          await persistAndAutoSyncQuestions([], deletedObjs, toastLabel);
          if (ExamApp.App && typeof ExamApp.App.refreshHeader === 'function') ExamApp.App.refreshHeader();
          if (typeof onChanged === 'function') onChanged();
          const remainingTotal = (ExamApp.Store.getState().questionBank || []).length;
          statusBanner = `✓ Đã xóa gọn ${deletedObjs.length} bản ${toastLabel}, chừa lại ${affectedClusters} câu gốc chuẩn nhất và cập nhật lại Ngân hàng câu hỏi (hiện còn ${remainingTotal} câu).`;
          ExamApp.App.showToast(`Đã xóa ${deletedObjs.length} bản ${toastLabel}, chừa lại ${affectedClusters} câu gốc và cập nhật Ngân hàng (còn ${remainingTotal} câu)!`, 'success');
        } finally {
          isAiBusy = false;
          runScan();
          refresh(modal);
        }
      };

      if (delExactBtn) {
        delExactBtn.addEventListener('click', () => {
          const exactIds = getExactDuplicateIds();
          executeDeleteIds(exactIds, 'Xóa bản dư trùng 100% (chừa lại 1 câu/cụm)', 'trùng 100%', true);
        });
      }

      if (delBtn) {
        delBtn.addEventListener('click', () => {
          const toDel = Array.from(checkedActionIds);
          executeDeleteIds(toDel, 'Xóa bản trùng đã chọn (chừa lại 1 câu/cụm)', 'trùng nội dung', false);
        });
      }
    };

    const refresh = (modal) => {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    };

    runScan();
    ExamApp.App.openModal(
      '🔍 Rà soát câu hỏi trùng nội dung (Toàn bộ Ngân hàng)',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  function openCoverageHeatmapModal(initSubject, initGrade, onPickUnit) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    let curSubj = initSubject || 'math';
    let curGrade = Number(initGrade) || 12;
    let curSem = 'all';

    const heatCell = (val, targetLow) => {
      const n = Number(val) || 0;
      const bg = n === 0 ? '#fee2e2' : (n < (targetLow || 3) ? '#fef3c7' : '#dcfce7');
      const col = n === 0 ? '#991b1b' : (n < (targetLow || 3) ? '#92400e' : '#166534');
      return `<td style="text-align:center;font-weight:700;background:${bg};color:${col};">${n}</td>`;
    };

    const buildBody = () => {
      const cov = ExamApp.Store.computeBankCoverage(curSubj, curGrade, curSem);
      const subjName = ExamApp.Presets.getSubjectName(curSubj);
      return `
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
          <select class="form-control" id="covSubj" style="width:auto;min-width:160px;">
            ${ExamApp.Presets.renderSubjectOptionsHtml(curSubj)}
          </select>
          <select class="form-control u-w-auto" id="covGrade">
            ${ExamApp.Presets.getAllowedGrades().map(g => `<option value="${g}" ${g === curGrade ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
          </select>
          <select class="form-control u-w-auto" id="covSem">
            <option value="all" ${curSem === 'all' ? 'selected' : ''}>Cả năm (HK1 + HK2)</option>
            <option value="hk1" ${curSem === 'hk1' ? 'selected' : ''}>Học kì I</option>
            <option value="hk2" ${curSem === 'hk2' ? 'selected' : ''}>Học kì II</option>
          </select>
          <button type="button" class="btn btn-soft btn-sm" id="btnCovCopyReport">📋 Copy báo cáo phân công Tổ</button>
        </div>

        <div class="grid-4" style="margin-bottom:12px;">
          <div style="padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
            <div style="font-size:11.5px;color:#475569;">Tổng câu (${esc(subjName)} ${curGrade})</div>
            <strong style="font-size:18px;color:#0f294a;">${cov.totalQuestions} câu</strong>
            ${cov.unassignedCount > 0 ? `<div style="font-size:11px;color:#b45309;">⚠️ ${cov.unassignedCount} câu chưa gắn bài</div>` : ''}
          </div>
          <div style="padding:10px 12px;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;">
            <div style="font-size:11.5px;color:#166534;">Bài đủ câu (≥ 4)</div>
            <strong style="font-size:18px;color:#15803d;">${cov.readyUnits} / ${cov.totalUnits}</strong>
          </div>
          <div style="padding:10px 12px;background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;">
            <div style="font-size:11.5px;color:#92400e;">Bài còn ít (1–3)</div>
            <strong style="font-size:18px;color:#b45309;">${cov.lowUnits} bài</strong>
          </div>
          <div style="padding:10px 12px;background:#fef2f2;border:1px solid #fca5a5;border-radius:8px;">
            <div style="font-size:11.5px;color:#991b1b;">Bài trống (0 câu)</div>
            <strong style="font-size:18px;color:#dc2626;">${cov.emptyUnits} bài</strong>
          </div>
        </div>

        <div style="font-size:12px;color:#475569;margin-bottom:8px;">
          💡 Bấm vào tên bài học bất kỳ để lọc nhanh Ngân hàng theo bài đó. Màu đỏ = đang thiếu (0 câu), vàng = còn ít, xanh = đủ dùng.
        </div>

        <div class="table-scroll" style="max-height:420px;overflow-y:auto;">
          <table class="cv-table" style="min-width:740px;font-size:12px;">
            <thead>
              <tr>
                <th style="width:42px;">HK</th>
                <th>Chương &amp; Đơn vị kiến thức / Bài học</th>
                <th class="lvl-nb" style="width:52px;">Biết</th>
                <th class="lvl-th" style="width:52px;">Hiểu</th>
                <th class="lvl-vdt" style="width:52px;">VD</th>
                <th style="width:48px;">TN</th>
                <th style="width:48px;">Đ/S</th>
                <th style="width:48px;">TLN</th>
                <th style="width:48px;">TL</th>
                <th style="width:62px;">Tổng</th>
              </tr>
            </thead>
            <tbody>
              ${cov.rows.length === 0
                ? '<tr><td colspan="10" style="text-align:center;color:#64748b;padding:18px;">Chưa có dữ liệu chương trình cho môn/lớp này.</td></tr>'
                : cov.rows.map(r => `
                  <tr>
                    <td style="text-align:center;font-weight:600;">${r.semester === 'hk2' ? 'HK2' : 'HK1'}</td>
                    <td>
                      <div style="font-size:11px;color:#64748b;">${esc(r.chapterName)}</div>
                      <button type="button" class="btn-cov-pick-unit" data-chap="${esc(r.chapterId)}" data-unit="${esc(r.unitId)}" style="background:none;border:none;padding:0;margin:0;color:#0f294a;font-weight:700;text-align:left;cursor:pointer;text-decoration:underline;">
                        ${esc(r.unitName)}
                      </button>
                    </td>
                    ${heatCell(r.counts.biet, 2)}
                    ${heatCell(r.counts.hieu, 2)}
                    ${heatCell(r.counts.vd, 1)}
                    <td class="u-center">${r.counts.mcq}</td>
                    <td class="u-center">${r.counts.tf}</td>
                    <td class="u-center">${r.counts.short}</td>
                    <td class="u-center">${r.counts.essay}</td>
                    ${heatCell(r.counts.total, 4)}
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      `;
    };

    const bind = (modal) => {
      const rerender = () => {
        modal.querySelector('#modalBody').innerHTML = buildBody();
        bind(modal);
      };
      modal.querySelector('#covSubj').addEventListener('change', (e) => { curSubj = e.target.value; rerender(); });
      modal.querySelector('#covGrade').addEventListener('change', (e) => { curGrade = Number(e.target.value); rerender(); });
      modal.querySelector('#covSem').addEventListener('change', (e) => { curSem = e.target.value; rerender(); });
      modal.querySelector('#btnCovCopyReport').addEventListener('click', () => {
        const cov = ExamApp.Store.computeBankCoverage(curSubj, curGrade, curSem);
        const subjName = ExamApp.Presets.getSubjectName(curSubj);
        const emptyList = cov.rows.filter(r => r.counts.total === 0);
        const lowList = cov.rows.filter(r => r.counts.total > 0 && r.counts.total < 4);
        const lines = [
          `📊 BÁO CÁO ĐỘ PHỦ NGÂN HÀNG CÂU HỎI – MÔN ${subjName.toUpperCase()} LỚP ${curGrade}`,
          `Tổng câu hiện có: ${cov.totalQuestions} câu | Đủ dùng: ${cov.readyUnits}/${cov.totalUnits} bài | Còn ít: ${cov.lowUnits} bài | Trống: ${cov.emptyUnits} bài`,
          ''
        ];
        if (emptyList.length > 0) {
          lines.push('🔴 CÁC BÀI CHƯA CÓ CÂU HỎI (ƯU TIÊN PHÂN CÔNG BỔ SUNG):');
          emptyList.forEach((r, idx) => lines.push(`  ${idx + 1}. [${r.semester.toUpperCase()}] ${r.unitName} (${r.chapterName})`));
          lines.push('');
        }
        if (lowList.length > 0) {
          lines.push('🟡 CÁC BÀI CÒN ÍT CÂU HỎI (1–3 CÂU):');
          lowList.forEach((r, idx) => lines.push(`  ${idx + 1}. [${r.semester.toUpperCase()}] ${r.unitName} — hiện có ${r.counts.total} câu (Biết:${r.counts.biet}, Hiểu:${r.counts.hieu}, VD:${r.counts.vd})`));
        }
        const txt = lines.join('\n');
        copyTextSafe(txt);
        ExamApp.App.showToast('Đã sao chép Báo cáo độ phủ & phân công Tổ vào bộ nhớ tạm (dán thẳng vào Zalo)!', 'success');
      });
      modal.querySelectorAll('.btn-cov-pick-unit').forEach(btn => {
        btn.addEventListener('click', () => {
          const picked = {
            subject: curSubj,
            grade: curGrade,
            chapterId: btn.getAttribute('data-chap') || 'all',
            unitId: btn.getAttribute('data-unit') || 'all'
          };
          ExamApp.App.closeModal();
          if (typeof onPickUnit === 'function') onPickUnit(picked);
        });
      });
    };

    ExamApp.App.openModal(
      '🗺️ Bản đồ độ phủ Ngân hàng câu hỏi (Dashboard Tổ chuyên môn)',
      buildBody(),
      '<button type="button" class="btn btn-primary btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>',
      bind
    );
  }

  // ================= HỘP THOẠI KIỂM TRA TRÙNG & PHÂN LOẠI TRƯỚC KHI ĐỒNG BỘ KHO DÙNG CHUNG =================
  function openSharedSyncReviewModal(candidateQuestions, opts) {
    const o = opts || {};
    const esc = ExamApp.MathRenderer.escapeHtml;
    const rawList = Array.isArray(candidateQuestions)
      ? candidateQuestions
      : ((ExamApp.CloudBank && typeof ExamApp.CloudBank.getUnsyncedLocalQuestions === 'function')
          ? ExamApp.CloudBank.getUnsyncedLocalQuestions()
          : []);

    if (rawList.length === 0) {
      ExamApp.App.showToast('Tất cả câu hỏi trong phạm vi của thầy/cô đã được đồng bộ lên Ngân hàng câu hỏi dùng chung!', 'info');
      return;
    }

    if (!ExamApp.CloudBank || typeof ExamApp.CloudBank.inspectQuestionsForSharedSync !== 'function') {
      ExamApp.App.showToast('Không tìm thấy bộ kiểm tra đồng bộ Ngân hàng dùng chung.', 'error');
      return;
    }

    let report = ExamApp.CloudBank.inspectQuestionsForSharedSync(rawList, { minSimilarity: 0.80 });
    let tabFilter = 'all'; // 'all' | 'ready' | 'duplicate' | 'warn'

    const recomputeSummary = () => {
      const s = { total: report.items.length, ready: 0, duplicate: 0, blocked: 0, invalid: 0, autoClassified: 0, withWarnings: 0, selected: 0 };
      report.items.forEach(it => {
        if (it.status === 'ready') s.ready++;
        else if (it.status === 'duplicate') s.duplicate++;
        else if (it.status === 'blocked') s.blocked++;
        else s.invalid++;
        if (it.autoClassified) s.autoClassified++;
        if (it.issues && it.issues.length > 0) s.withWarnings++;
        if (it.selected) s.selected++;
      });
      report.summary = s;
      return s;
    };
    recomputeSummary();

    const buildBody = () => {
      const s = recomputeSummary();
      const visibleItems = report.items.filter(it => {
        if (tabFilter === 'ready') return it.status === 'ready';
        if (tabFilter === 'duplicate') return it.status === 'duplicate';
        if (tabFilter === 'warn') return (it.issues && it.issues.length > 0) || it.status === 'blocked' || it.status === 'invalid';
        return true;
      });

      const typeLbl = { mcq: 'NLC', tf: 'Đ/S', short: 'TLN', essay: 'TL' };
      const rowsHtml = visibleItems.length === 0
        ? `<div style="padding:18px;text-align:center;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">Không có câu hỏi nào trong mục lọc này.</div>`
        : visibleItems.map(it => {
            const q = it.prepared || {};
            const isDup = it.status === 'duplicate';
            const isBlocked = it.status === 'blocked' || it.status === 'invalid';
            const rowBg = isDup ? '#fff7ed' : (isBlocked ? '#fef2f2' : (it.issues.length > 0 ? '#fefce8' : '#ffffff'));
            const borderCol = isDup ? '#fdba74' : (isBlocked ? '#fca5a5' : (it.issues.length > 0 ? '#fde047' : '#e2e8f0'));
            const renderSgkMath = (raw) => {
              const txt = String(raw || '').trim();
              if (!txt) return '<em>(Trống)</em>';
              if (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.renderRichContent === 'function') {
                const norm = (typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
                  ? ExamApp.MathRenderer.normalizeSgkMathText(txt)
                  : txt;
                return ExamApp.MathRenderer.renderRichContent(norm);
              }
              return esc(txt);
            };
            const unitSelVal = (q.chapterId && q.unitId) ? `${q.chapterId}|${q.unitId}` : '';

            return `<div class="presync-row" data-idx="${it.index}" style="border:1px solid ${borderCol};background:${rowBg};border-radius:8px;padding:8px 10px;margin-bottom:8px;">
              <div style="display:flex;align-items:flex-start;gap:8px;">
                <input type="checkbox" class="chk-presync-item" data-idx="${it.index}" ${it.selected ? 'checked' : ''} ${isBlocked ? 'disabled' : ''} style="margin-top:3px;">
                <div style="min-width:0;flex:1;">
                  <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:4px;">
                    <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                      <span class="badge badge-type">${esc(ExamApp.Presets.getSubjectShortName(q.subject))} ${q.grade || ''}</span>
                      <span class="badge badge-type">${typeLbl[q.type] || q.type}</span>
                      ${isDup
                        ? `<span class="badge badge-vd">🔁 ${esc(it.duplicateOf ? it.duplicateOf.reason : 'Trùng nội dung')}</span>`
                        : (isBlocked
                            ? '<span class="badge badge-vd">🚫 Không hợp lệ / Ngoài phạm vi</span>'
                            : '<span class="badge badge-biet">✅ Sẵn sàng</span>')}
                      ${it.autoClassified ? '<span class="badge badge-cloud">🧭 Đã tự phân loại</span>' : ''}
                      ${(it.issues || []).map(iss => `<span class="badge badge-hieu">⚠️ ${esc(iss)}</span>`).join('')}
                    </div>
                    ${isDup ? `<button type="button" class="btn btn-xs btn-danger btn-presync-del-one" data-idx="${it.index}" title="Xóa câu cục bộ bị trùng này khỏi máy (giữ nguyên câu đã có trong Ngân hàng dùng chung)">🗑️ Xóa câu trùng</button>` : ''}
                  </div>
                  <div style="font-size:13px;color:#0f172a;line-height:1.55;margin-bottom:6px;max-height:110px;overflow-y:auto;">${renderSgkMath(q.content)}</div>
                  ${isDup && it.duplicateOf ? `
                    <div style="font-size:12px;color:#9a3412;background:#ffedd5;border:1px solid #fed7aa;padding:6px 8px;border-radius:6px;margin-bottom:6px;line-height:1.5;max-height:95px;overflow-y:auto;">
                      <strong>Khớp câu đã có${it.duplicateOf.authorName ? ` (${esc(it.duplicateOf.authorName)})` : ''}:</strong>
                      <div style="margin-top:2px;">${renderSgkMath(it.duplicateOf.content)}</div>
                    </div>
                  ` : ''}
                  ${!isBlocked ? `
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                      <label style="font-size:11.5px;color:#475569;display:inline-flex;align-items:center;gap:4px;">
                        Bài học:
                        <select class="form-control presync-unit-sel" data-idx="${it.index}" style="max-width:260px;font-size:11.5px;padding:2px 6px;">
                          ${buildUnitOptionsForPair(q.subject, q.grade, unitSelVal, { val: '', text: '-- Chưa gắn bài học --' })}
                        </select>
                      </label>
                      <label style="font-size:11.5px;color:#475569;display:inline-flex;align-items:center;gap:4px;">
                        Mức độ:
                        <select class="form-control presync-level-sel" data-idx="${it.index}" style="width:auto;font-size:11.5px;padding:2px 6px;">
                          <option value="biet" ${q.level === 'biet' ? 'selected' : ''}>Biết</option>
                          <option value="hieu" ${q.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                          <option value="vd" ${q.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
                        </select>
                      </label>
                    </div>
                  ` : ''}
                </div>
              </div>
            </div>`;
          }).join('');

      return `
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:9px 12px;font-size:12.5px;color:#1e3a8a;margin-bottom:10px;line-height:1.45;">
          <strong>🛡️ Hệ thống đã kiểm tra trước khi đồng bộ lên Ngân hàng câu hỏi dùng chung:</strong>
          tự động đối chiếu trùng lặp nội dung (≥ 80% với kho dùng chung &amp; trong cùng đợt) và tự động phân loại đúng <strong>Bài học, Chương, Mức độ nhận thức</strong>. Thầy/cô có thể chỉnh nhanh, <strong>xóa bỏ các câu bị trùng</strong> hoặc dùng AI phân loại sâu trước khi bấm Xác nhận.
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px;text-align:center;">
          <div style="padding:7px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">
            <div style="font-size:11px;color:#166534;">Sẵn sàng đồng bộ</div>
            <strong style="font-size:16px;color:#15803d;">${s.ready}</strong>
          </div>
          <div style="padding:7px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
            <div style="font-size:11px;color:#1d4ed8;">Đã tự phân loại</div>
            <strong style="font-size:16px;color:#1e40af;">${s.autoClassified}</strong>
          </div>
          <div style="padding:7px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;">
            <div style="font-size:11px;color:#9a3412;">Trùng (tự bỏ qua)</div>
            <strong style="font-size:16px;color:#c2410c;">${s.duplicate}</strong>
          </div>
          <div style="padding:7px;background:#fefce8;border:1px solid #fde047;border-radius:8px;">
            <div style="font-size:11px;color:#854d0e;">Cần kiểm tra thêm</div>
            <strong style="font-size:16px;color:#a16207;">${s.withWarnings + s.blocked + s.invalid}</strong>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div class="btn-group" style="gap:5px;">
            <button type="button" class="btn btn-xs ${tabFilter === 'all' ? 'btn-primary' : 'btn-outline'} btn-presync-tab" data-tab="all">Tất cả (${s.total})</button>
            <button type="button" class="btn btn-xs ${tabFilter === 'ready' ? 'btn-primary' : 'btn-outline'} btn-presync-tab" data-tab="ready">✅ Sẵn sàng (${s.ready})</button>
            <button type="button" class="btn btn-xs ${tabFilter === 'duplicate' ? 'btn-primary' : 'btn-outline'} btn-presync-tab" data-tab="duplicate">🔁 Bị trùng (${s.duplicate})</button>
            <button type="button" class="btn btn-xs ${tabFilter === 'warn' ? 'btn-primary' : 'btn-outline'} btn-presync-tab" data-tab="warn">⚠️ Lưu ý (${s.withWarnings + s.blocked + s.invalid})</button>
          </div>
          <div class="btn-group" style="gap:5px;">
            ${s.duplicate > 0 ? `<button type="button" class="btn btn-xs btn-danger" id="btnPreSyncDeleteAllDups">🗑️ Xóa tất cả ${s.duplicate} câu trùng</button>` : ''}
            <button type="button" class="btn btn-xs btn-success" id="btnPreSyncAiReviewFix">🛡️ AI rà soát khoa học &amp; tự sửa sai</button>
            <button type="button" class="btn btn-xs btn-warning" id="btnPreSyncAiClassify">🤖 AI phân loại lại Bài học &amp; Mức độ</button>
          </div>
        </div>

        <div style="max-height:380px;overflow-y:auto;padding-right:4px;">${rowsHtml}</div>
      `;
    };

    const buildFooter = () => {
      const selCnt = recomputeSummary().selected;
      return `
        <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
        <button type="button" class="btn btn-outline btn-sm" id="btnOpenSharedDriveFolder" title="Mở thư mục Google Drive lưu Ngân hàng câu hỏi dùng chung của web">
          📁 Mở Kho Drive
        </button>
        <button type="button" class="btn btn-primary btn-sm" id="btnConfirmSharedSync" ${selCnt === 0 ? 'disabled' : ''}>
          ☁️ Cập nhật ${selCnt} câu lên Ngân hàng dùng chung (Google Drive)
        </button>
      `;
    };

    const bind = (modal) => {
      const refreshModal = () => {
        modal.querySelector('#modalBody').innerHTML = buildBody();
        modal.querySelector('#modalFooter').innerHTML = buildFooter();
        bind(modal);
      };

      const deleteLocalDuplicateItems = (targets) => {
        if (!Array.isArray(targets) || targets.length === 0) return 0;
        const removeIdxSet = new Set();
        let removedStore = 0;
        targets.forEach(it => {
          removeIdxSet.add(it.index);
          const origId = (it.original && it.original.id) || (it.prepared && it.prepared.id) || '';
          const keepId = (it.duplicateOf && it.duplicateOf.id) ? it.duplicateOf.id : '';
          if (origId && ExamApp.Store && typeof ExamApp.Store.deleteQuestion === 'function') {
            const existsInBank = ExamApp.Store.getQuestionById && ExamApp.Store.getQuestionById(origId);
            if (existsInBank && existsInBank._source !== 'cloud') {
              ExamApp.Store.deleteQuestion(origId, {
                replaceWithId: (keepId && keepId !== origId) ? keepId : '',
                skipSave: true,
                skipEmit: true
              });
              removedStore++;
            }
          }
        });
        report.items = report.items.filter(it => !removeIdxSet.has(it.index));
        if (removedStore > 0 && ExamApp.Store) {
          if (typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
          if (ExamApp.App && typeof ExamApp.App.refreshHeader === 'function') ExamApp.App.refreshHeader();
          if (typeof o.onSynced === 'function') o.onSynced({ uploaded: 0, deletedDuplicates: removedStore });
        }
        return targets.length;
      };

      modal.querySelectorAll('.btn-presync-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          tabFilter = btn.getAttribute('data-tab') || 'all';
          refreshModal();
        });
      });

      modal.querySelectorAll('.btn-presync-del-one').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-idx'));
          const hit = report.items.find(x => x.index === idx);
          if (!hit) return;
          deleteLocalDuplicateItems([hit]);
          ExamApp.App.showToast('🗑️ Đã xóa 1 câu cục bộ bị trùng (giữ nguyên câu trong Ngân hàng dùng chung).', 'success');
          if (report.items.length === 0) {
            ExamApp.App.closeModal();
            return;
          }
          refreshModal();
        });
      });

      const delAllDupsBtn = modal.querySelector('#btnPreSyncDeleteAllDups');
      if (delAllDupsBtn) {
        delAllDupsBtn.addEventListener('click', async () => {
          const dupTargets = report.items.filter(it => it.status === 'duplicate');
          if (dupTargets.length === 0) return;
          const ok = await ExamApp.App.confirmDialog(
            `Xóa tất cả ${dupTargets.length} câu cục bộ bị trùng khỏi máy?\n(Nếu câu nào đang dùng trong đề kiểm tra, hệ thống sẽ tự chuyển sang câu tương ứng đã có trong Ngân hàng dùng chung để không làm hỏng đề.)`,
            { title: 'Xóa câu cục bộ bị trùng', okText: `Xóa ${dupTargets.length} câu`, danger: true }
          );
          if (!ok) {
            return;
          }
          const cnt = deleteLocalDuplicateItems(dupTargets);
          ExamApp.App.showToast(`🗑️ Đã xóa sạch ${cnt} câu hỏi cục bộ bị trùng!`, 'success');
          if (report.items.length === 0) {
            ExamApp.App.closeModal();
            return;
          }
          if (tabFilter === 'duplicate') tabFilter = 'all';
          refreshModal();
        });
      }

      modal.querySelectorAll('.chk-presync-item').forEach(chk => {
        chk.addEventListener('change', () => {
          const idx = Number(chk.getAttribute('data-idx'));
          const hit = report.items.find(x => x.index === idx);
          if (hit) hit.selected = chk.checked;
          const confirmBtn = modal.querySelector('#btnConfirmSharedSync');
          const selCnt = recomputeSummary().selected;
          if (confirmBtn) {
            confirmBtn.disabled = selCnt === 0;
            confirmBtn.textContent = `☁️ Cập nhật ${selCnt} câu lên Ngân hàng dùng chung (Google Drive)`;
          }
        });
      });

      modal.querySelectorAll('.presync-unit-sel').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.getAttribute('data-idx'));
          const hit = report.items.find(x => x.index === idx);
          if (!hit || !hit.prepared) return;
          const val = sel.value || '';
          if (val.includes('|')) {
            const [cid, uid] = val.split('|');
            hit.prepared.chapterId = cid;
            hit.prepared.unitId = uid;
            hit.issues = (hit.issues || []).filter(msg => !msg.includes('Bài học'));
          } else {
            hit.prepared.chapterId = '';
            hit.prepared.unitId = '';
          }
        });
      });

      modal.querySelectorAll('.presync-level-sel').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.getAttribute('data-idx'));
          const hit = report.items.find(x => x.index === idx);
          if (hit && hit.prepared) hit.prepared.level = sel.value;
        });
      });

      const aiBtn = modal.querySelector('#btnPreSyncAiClassify');
      if (aiBtn) {
        aiBtn.addEventListener('click', () => {
          const targets = report.items.filter(it => it.status === 'ready').map(it => it.prepared);
          if (targets.length === 0) {
            ExamApp.App.showToast('Không có câu hỏi sẵn sàng nào để AI phân loại.', 'warn');
            return;
          }
          ExamApp.App.ensureAiKeyOrPrompt(async () => {
            aiBtn.disabled = true;
            aiBtn.textContent = `🤖 AI đang phân loại ${targets.length} câu...`;
            try {
              const firstSubj = targets[0].subject || 'all';
              const firstGrade = targets[0].grade || 'all';
              const classified = await ExamApp.GeminiAI.classifyQuestionLevels(targets, firstSubj, firstGrade);
              const updated = applyAiClassificationResults(targets, classified);
              report.items.forEach(it => {
                if (it.status === 'ready' && it.prepared && it.prepared.unitId) {
                  it.autoClassified = true;
                  it.issues = (it.issues || []).filter(msg => !msg.includes('Bài học'));
                }
              });
              ExamApp.App.showToast(`🤖 AI đã phân loại lại Bài học & Mức độ cho ${updated} câu hỏi!`, 'success');
              refreshModal();
            } catch (err) {
              ExamApp.App.showToast('Lỗi AI phân loại: ' + err.message, 'error');
              aiBtn.disabled = false;
              aiBtn.textContent = '🤖 AI phân loại lại Bài học & Mức độ';
            }
          });
        });
      }

      const aiReviewFixBtn = modal.querySelector('#btnPreSyncAiReviewFix');
      if (aiReviewFixBtn) {
        aiReviewFixBtn.addEventListener('click', () => {
          const targets = report.items.filter(it => it.status === 'ready' && it.prepared);
          if (targets.length === 0) {
            ExamApp.App.showToast('Không có câu hỏi sẵn sàng nào để rà soát khoa học & công thức.', 'warn');
            return;
          }
          ExamApp.App.ensureAiKeyOrPrompt(async () => {
            aiReviewFixBtn.disabled = true;
            aiReviewFixBtn.textContent = `🛡️ Đang rà soát & tự sửa ${targets.length} câu...`;
            try {
              let offFixed = 0;
              targets.forEach(it => {
                if (ExamApp.CloudBank && typeof ExamApp.CloudBank.sanitizeAndNormalizeQuestionOffline === 'function') {
                  if (ExamApp.CloudBank.sanitizeAndNormalizeQuestionOffline(it.prepared)) offFixed++;
                  if (it.original) ExamApp.CloudBank.sanitizeAndNormalizeQuestionOffline(it.original);
                }
              });
              const aiFixed = (ExamApp.CloudBank && typeof ExamApp.CloudBank.autoReviewAndFixBatchWithAI === 'function')
                ? await ExamApp.CloudBank.autoReviewAndFixBatchWithAI(targets)
                : 0;
              if ((offFixed + aiFixed) > 0 && ExamApp.Store && typeof ExamApp.Store.save === 'function') {
                ExamApp.Store.save();
              }
              ExamApp.App.showToast(
                (offFixed + aiFixed) > 0
                  ? `🛡️ Đã rà soát khoa học & tự động chỉnh sửa/chuẩn hóa ${offFixed + aiFixed} câu hỏi!`
                  : `✅ Đã rà soát ${targets.length} câu — toàn bộ kiến thức, đáp án và công thức đều chính xác!`,
                'success'
              );
              refreshModal();
            } catch (err) {
              ExamApp.App.showToast('Lỗi AI rà soát: ' + err.message, 'error');
              aiReviewFixBtn.disabled = false;
              aiReviewFixBtn.textContent = '🛡️ AI rà soát khoa học & tự sửa sai';
            }
          });
        });
      }

      const openDriveFolderBtn = modal.querySelector('#btnOpenSharedDriveFolder');
      if (openDriveFolderBtn) {
        openDriveFolderBtn.addEventListener('click', () => {
          const driveCfg = (ExamApp.DriveBank && ExamApp.DriveBank.getStatus && ExamApp.DriveBank.getStatus().drive)
            || (ExamApp.CloudBank && ExamApp.CloudBank.DRIVE_BANK);
          const url = (driveCfg && (driveCfg.folderUrl || driveCfg.contributeFolderUrl))
            || 'https://drive.google.com/drive/folders/18S-At7bc00p9usOWWZ8Acz9RZIa3CHAF';
          window.open(url, '_blank', 'noopener');
        });
      }

      const confirmBtn = modal.querySelector('#btnConfirmSharedSync');
      if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
          const chosenItems = report.items.filter(it => it.selected && it.prepared);
          const dupTargets = report.items.filter(it => it.status === 'duplicate' && !it.selected);
          if (chosenItems.length === 0 && dupTargets.length === 0) {
            ExamApp.App.showToast('Vui lòng tích chọn ít nhất 1 câu hỏi để cập nhật lên Ngân hàng dùng chung.', 'warn');
            return;
          }

          // 1. Tự động xóa luôn các câu cục bộ bị trùng với Ngân hàng dùng chung
          let autoDeletedDups = 0;
          if (dupTargets.length > 0) {
            autoDeletedDups = deleteLocalDuplicateItems(dupTargets);
          }

          if (chosenItems.length === 0) {
            ExamApp.App.closeModal();
            ExamApp.App.showToast(`🗑️ Đã tự động xóa sạch ${autoDeletedDups} câu hỏi bị trùng với Ngân hàng dùng chung!`, 'success');
            return;
          }

          // 2. Áp dụng phân loại Bài học / Mức độ + tự chuẩn hóa công thức SGK offline
          let autoFixedCnt = 0;
          chosenItems.forEach(it => {
            if (ExamApp.CloudBank && typeof ExamApp.CloudBank.sanitizeAndNormalizeQuestionOffline === 'function') {
              if (ExamApp.CloudBank.sanitizeAndNormalizeQuestionOffline(it.prepared)) autoFixedCnt++;
            }
            if (it.original && typeof it.original === 'object') {
              it.original.chapterId = it.prepared.chapterId || '';
              it.original.unitId = it.prepared.unitId || '';
              it.original.level = it.prepared.level || 'hieu';
              it.original.competency = it.prepared.competency || it.original.competency || '';
              it.original.approvalStatus = 'approved';
              if (ExamApp.CloudBank && typeof ExamApp.CloudBank.sanitizeAndNormalizeQuestionOffline === 'function') {
                ExamApp.CloudBank.sanitizeAndNormalizeQuestionOffline(it.original);
              }
            }
          });
          if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();

          confirmBtn.disabled = true;

          // 3. Nếu đã cấu hình AI -> tự động phân loại câu chưa rõ bài + kiểm tra tính đúng/sai SGK & công thức toán trước khi đẩy lên Drive + Web
          if (ExamApp.CloudBank && typeof ExamApp.CloudBank.autoReviewAndFixBatchWithAI === 'function'
            && ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey()) {
            confirmBtn.textContent = `🛡️ Đang phân loại & kiểm tra tính đúng/sai ${chosenItems.length} câu...`;
            try {
              const aiFixed = await ExamApp.CloudBank.autoReviewAndFixBatchWithAI(chosenItems);
              if (aiFixed > 0) {
                autoFixedCnt += aiFixed;
                if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
              }
            } catch (e) {}
          }

          // 3b. Kiểm duyệt chặt cuối cùng: câu nào KHÔNG THỎA MÃN tính đúng/sai, thiếu đáp án hoặc lỗi cấu trúc -> XÓA LUÔN
          let autoDeletedInvalid = 0;
          const validChosenItems = [];
          chosenItems.forEach(it => {
            const verdict = (ExamApp.CloudBank && typeof ExamApp.CloudBank.validateQuestionStrictForSharedBank === 'function')
              ? ExamApp.CloudBank.validateQuestionStrictForSharedBank(it.prepared, it._aiInvalidReason)
              : { ok: true };
            if (!verdict.ok) {
              const orig = it.original;
              if (orig && orig._source !== 'cloud' && orig.id && ExamApp.Store && typeof ExamApp.Store.deleteQuestion === 'function') {
                const removed = ExamApp.Store.deleteQuestion(orig.id, { skipSave: true, skipEmit: true });
                if (removed) autoDeletedInvalid++;
              }
            } else {
              validChosenItems.push(it);
            }
          });
          if (autoDeletedInvalid > 0) {
            if (ExamApp.Store && typeof ExamApp.Store.save === 'function') ExamApp.Store.save();
            if (ExamApp.Store && typeof ExamApp.Store.emitBankChange === 'function') ExamApp.Store.emitBankChange('delete');
          }

          if (validChosenItems.length === 0) {
            ExamApp.App.closeModal();
            const parts = [];
            if (autoDeletedDups > 0) parts.push(`${autoDeletedDups} câu trùng`);
            if (autoDeletedInvalid > 0) parts.push(`${autoDeletedInvalid} câu không đạt chuẩn`);
            ExamApp.App.showToast(`🗑️ Đã tự động xóa ${parts.join(' và ')} — đã cập nhật lại Ngân hàng câu hỏi!`, 'warn');
            if (typeof o.onSynced === 'function') o.onSynced({ uploaded: 0, deletedDuplicates: autoDeletedDups, invalidDeleted: autoDeletedInvalid });
            return;
          }

          confirmBtn.textContent = `⏳ Đang cập nhật ${validChosenItems.length} câu đạt chuẩn lên Google Drive dùng chung...`;
          const payloadList = validChosenItems.map(it => it.status === 'duplicate'
            ? Object.assign({}, it.prepared, { _allowDuplicate: true })
            : it.prepared);

          let driveRes = null;
          let driveErr = null;
          let cloudRes = null;
          let cloudErr = null;

          // 4. Ưu tiên cập nhật trực tiếp lên thư mục Google Drive của web (Ngân hàng câu hỏi dùng chung)
          const dst = (ExamApp.DriveBank && ExamApp.DriveBank.getStatus) ? ExamApp.DriveBank.getStatus() : null;
          if (dst && dst.hasClientId && typeof ExamApp.DriveBank.uploadQuestionsToDrive === 'function') {
            try {
              driveRes = await ExamApp.DriveBank.uploadQuestionsToDrive(payloadList, { interactive: true });
            } catch (err) {
              driveErr = err;
            }
          }

          // 5. Đồng bộ song song lên kho đám mây web (Firestore) để giáo viên khác thấy ngay trên trình duyệt
          if (ExamApp.CloudBank && typeof ExamApp.CloudBank.uploadQuestions === 'function') {
            try {
              confirmBtn.textContent = `⏳ Đang đồng bộ ${validChosenItems.length} câu đạt chuẩn lên web...`;
              cloudRes = await ExamApp.CloudBank.uploadQuestions(payloadList, {
                fileName: o.fileName || 'Dong_bo_ngan_hang_dung_chung',
                fileType: o.fileType || 'sync',
                grade: 0,
                skipAiReview: true
              });
              if (cloudRes && cloudRes.duplicatesDeleted) autoDeletedDups += cloudRes.duplicatesDeleted;
              if (cloudRes && cloudRes.invalidDeleted) autoDeletedInvalid += cloudRes.invalidDeleted;
            } catch (err) {
              cloudErr = err;
            }
          }

          const extraNotes = [];
          if (autoFixedCnt > 0) extraNotes.push(`tự sửa/chuẩn hóa ${autoFixedCnt} câu`);
          if (autoDeletedDups > 0) extraNotes.push(`🗑️ đã xóa ${autoDeletedDups} câu trùng`);
          if (autoDeletedInvalid > 0) extraNotes.push(`🧹 đã xóa ${autoDeletedInvalid} câu không đạt chuẩn`);
          const extraTxt = extraNotes.length > 0 ? ` · ${extraNotes.join(' · ')}` : '';

          if (driveRes) {
            const webNote = cloudRes ? ' & đồng bộ trực tiếp lên web' : '';
            ExamApp.App.closeModal();
            ExamApp.App.showToast(
              `✅ Đã cập nhật +${driveRes.uploaded} câu lên Ngân hàng dùng chung trên Google Drive ("${driveRes.fileName}", tổng ${driveRes.totalInFile} câu)${webNote}${extraTxt}!`,
              'success'
            );
            if (typeof o.onSynced === 'function') {
              o.onSynced(Object.assign({}, cloudRes || {}, { uploaded: driveRes.uploaded, viaDrive: true, deletedDuplicates: autoDeletedDups, invalidDeleted: autoDeletedInvalid }));
            }
            return;
          }

          if (cloudRes) {
            const driveNote = driveErr
              ? ` (chưa ghi được lên Drive: ${String(driveErr.message || driveErr).slice(0, 80)})`
              : '';
            ExamApp.App.closeModal();
            ExamApp.App.showToast(
              `☁️ Đã đồng bộ +${cloudRes.uploaded} câu lên Ngân hàng dùng chung trên web${extraTxt}${driveNote}!`,
              driveErr ? 'warn' : 'success'
            );
            if (typeof o.onSynced === 'function') o.onSynced(Object.assign({}, cloudRes, { deletedDuplicates: autoDeletedDups, invalidDeleted: autoDeletedInvalid }));
            return;
          }

          // Dự phòng cuối cùng nếu cả Drive OAuth lẫn Firestore đều chưa kết nối: tải JSON & mở thư mục Drive của web
          const fname = exportQuestionsAsDriveJson(payloadList, 'DongGop_NganHang');
          const driveCfg = (ExamApp.DriveBank && ExamApp.DriveBank.getStatus && ExamApp.DriveBank.getStatus().drive)
            || (ExamApp.CloudBank && ExamApp.CloudBank.DRIVE_BANK);
          if (driveCfg && (driveCfg.contributeFolderUrl || driveCfg.folderUrl)) {
            window.open(driveCfg.contributeFolderUrl || driveCfg.folderUrl, '_blank', 'noopener');
          }
          const reason = driveErr ? String(driveErr.message || driveErr).slice(0, 100)
            : (cloudErr ? String(cloudErr.message || cloudErr).slice(0, 100) : 'Chưa kết nối Google Drive');
          ExamApp.App.showToast(`📁 Chưa đẩy tự động được (${reason}) — đã tải "${fname}" (${chosenItems.length} câu)${extraTxt} và mở thư mục Drive dùng chung!`, 'warn');
          confirmBtn.disabled = false;
          confirmBtn.textContent = `☁️ Cập nhật ${chosenItems.length} câu lên Ngân hàng dùng chung (Google Drive)`;
        });
      }
    };

    ExamApp.App.openModal(
      '🛡️ Kiểm tra trùng lặp & Phân loại trước khi đồng bộ lên Ngân hàng câu hỏi dùng chung',
      buildBody(),
      buildFooter(),
      bind
    );
  }

  function exportQuestionsAsDriveJson(questions, filePrefix) {
    const list = (Array.isArray(questions) ? questions : []).map(q => {
      const c = Object.assign({}, q);
      if (c.svg) c.svg = String(c.svg).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
      c.approvalStatus = 'approved';
      delete c._source;
      delete c._localModified;
      delete c._localUpdatedAt;
      delete c._usageOnlyModified;
      return c;
    });
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const subjs = Array.from(new Set(list.map(q => q.subject || 'math')));
    const subjTag = subjs.length === 1 ? subjs[0] : 'NhieuMon';
    const user = ExamApp.CloudBank && ExamApp.CloudBank.getStatus ? ExamApp.CloudBank.getStatus().user : null;
    const authorSlug = (user && user.displayName)
      ? String(user.displayName).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24)
      : 'GV';
    const fileName = `${filePrefix || 'NganHang'}_${subjTag}_${authorSlug}_${ymd}.json`;
    const pkg = {
      version: '1.0',
      name: `Ngân hàng câu hỏi dùng chung (${list.length} câu)`,
      school: 'Trường PTDTNT tỉnh Tây Ninh',
      authorName: (user && user.displayName) ? user.displayName : 'Giáo viên',
      subject: subjs.length === 1 ? subjs[0] : 'all',
      updatedAt: now.toISOString(),
      totalQuestions: list.length,
      questions: list
    };
    const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { document.body.removeChild(a); } catch (e) {}
    }, 300);
    setTimeout(() => {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 15000);
    return fileName;
  }

  function openDriveBankModal(onImported) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const drive = (ExamApp.CloudBank && ExamApp.CloudBank.DRIVE_BANK) || {
      folderName: 'Ngân hàng câu hỏi dùng chung - PTDTNT Tây Ninh',
      folderUrl: 'https://drive.google.com/drive/folders/18S-At7bc00p9usOWWZ8Acz9RZIa3CHAF',
      bySubjectFolderUrl: 'https://drive.google.com/drive/folders/1gqGjn_OX54fcYxz-5mj9pAoYxliTwW29',
      contributeFolderUrl: 'https://drive.google.com/drive/folders/1ynYlCf8eilAB7J7tT_DeCI_bW4-k6llm',
      mainDownloadUrl: 'https://drive.google.com/uc?export=download&id=1nZ8HylYQiQ-B8Hju1rmc1mQLTBrtSkqG'
    };

    const getScopedLists = () => {
      const allAllowed = (ExamApp.Store.getState().questionBank || []).filter(q => {
        if (!q) return false;
        const sOk = !ExamApp.CloudBank || typeof ExamApp.CloudBank.isSubjectAllowed !== 'function' || ExamApp.CloudBank.isSubjectAllowed(q.subject || 'math');
        const gOk = !ExamApp.CloudBank || typeof ExamApp.CloudBank.isGradeAllowed !== 'function' || ExamApp.CloudBank.isGradeAllowed(q.grade || 12);
        return sOk && gOk;
      });
      const unsyncedLocal = (ExamApp.CloudBank && typeof ExamApp.CloudBank.getUnsyncedLocalQuestions === 'function')
        ? ExamApp.CloudBank.getUnsyncedLocalQuestions()
        : allAllowed.filter(q => q._source !== 'cloud' && !q._driveSyncedAt);
      return { allAllowed, unsyncedLocal };
    };

    const buildBody = () => {
      const { allAllowed, unsyncedLocal } = getScopedLists();
      const dst = (ExamApp.DriveBank && ExamApp.DriveBank.getStatus) ? ExamApp.DriveBank.getStatus() : null;
      const consoleUrl = (dst && dst.consoleClientsUrl) || 'https://console.cloud.google.com/auth/clients?project=inlaid-topic-ncbh2&utm_source=antigravity';

      return `
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:10px 12px;font-size:13px;color:#14532d;margin-bottom:12px;line-height:1.5;">
          <strong>📁 ${esc(drive.folderName)}</strong><br>
          Kho Google Drive dùng chung cho toàn trường: kết nối 1 lần để web <strong>tự động đẩy &amp; gộp câu hỏi mới thẳng vào thư mục <code>Dong_Gop_Tu_Giao_Vien</code></strong>, đồng thời tải nhanh bản tổng hợp (.json) bất cứ lúc nào.
        </div>

        ${dst ? `
          <div style="border:1px solid ${dst.authorized ? '#86efac' : '#93c5fd'};background:${dst.authorized ? '#f0fdf4' : '#eff6ff'};border-radius:8px;padding:11px 12px;margin-bottom:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong style="font-size:13.5px;color:${dst.authorized ? '#166534' : '#1e3a8a'};">
                ${dst.authorized ? '⚡ Tự động cập nhật trực tiếp lên Google Drive (Đã kết nối)' : '⚡ Bật Tự động cập nhật trực tiếp lên Google Drive (không cần tải/thả tay)'}
              </strong>
              ${dst.authorized ? '<span class="badge badge-biet">✓ Đang bật</span>' : (dst.hasClientId ? '<span class="badge badge-hieu">Chờ cấp quyền</span>' : '<span class="badge badge-type">Cần dán Client ID 1 lần</span>')}
            </div>

            ${dst.hasClientId ? `
              <div style="font-size:12px;color:#334155;margin-bottom:8px;line-height:1.45;">
                OAuth Client ID: <code>${esc(dst.clientId.slice(0, 22))}…${esc(dst.clientId.slice(-26))}</code>
                · <button type="button" class="btn btn-xs btn-outline" id="btnDriveChangeClientId" style="padding:1px 6px;font-size:11px;">Đổi Client ID</button>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                ${dst.authorized ? `
                  <button type="button" class="btn btn-primary btn-sm" id="btnDriveDirectUploadLocal" ${unsyncedLocal.length === 0 ? 'disabled' : ''}>
                    ☁️ Tự động đẩy ${unsyncedLocal.length} câu mới lên Google Drive
                  </button>
                  <button type="button" class="btn btn-success btn-sm" id="btnDriveDirectPullMerge" title="Tự động đọc các tệp đóng góp mới trên thư mục Google Drive dùng chung và gộp vào ngân hàng (bỏ qua câu trùng)">
                    📥 Kéo &amp; gộp câu mới từ Google Drive
                  </button>
                  <button type="button" class="btn btn-soft btn-sm" id="btnDriveDirectUploadAll" ${allAllowed.length === 0 ? 'disabled' : ''}>
                    ☁️ Gộp toàn bộ ${allAllowed.length} câu của môn lên Drive
                  </button>
                  <button type="button" class="btn btn-outline btn-xs" id="btnDriveRevokeModal">Ngắt kết nối</button>
                ` : ExamApp.DriveBank.renderGsiDriveButtonHtml('btnDriveModalGsiAuth', 'Kết nối Google Drive (Cấp quyền tự động ghi)')}
              </div>
              <label style="display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:12px;color:#334155;cursor:pointer;">
                <input type="checkbox" id="chkDriveAutoSyncModal" ${dst.autoSyncEnabled ? 'checked' : ''}>
                <span>Tự động cập nhật lên Google Drive mỗi khi thêm/sửa câu hỏi trong phiên làm việc này</span>
              </label>
              ${dst.lastSyncInfo ? `
                <div style="margin-top:7px;font-size:12px;color:#15803d;">
                  ✓ Đợt gần nhất: <a href="${esc(dst.lastSyncInfo.webViewLink)}" target="_blank" rel="noopener"><strong>${esc(dst.lastSyncInfo.fileName)}</strong></a>
                  (tổng ${dst.lastSyncInfo.totalInFile} câu · mới +${dst.lastSyncInfo.added}, cập nhật ${dst.lastSyncInfo.updated})
                </div>
              ` : ''}
            ` : `
              <div style="font-size:12px;color:#334155;margin-bottom:8px;line-height:1.5;">
                Để trình duyệt tự động đẩy tệp thẳng lên Google Drive (quyền tối thiểu <code>drive.file</code>), hãy sao chép <strong>OAuth 2.0 Web Client ID</strong> (đuôi <code>.apps.googleusercontent.com</code>) tại
                <a href="${esc(consoleUrl)}" target="_blank" rel="noopener"><strong>Google Cloud Console → Auth Clients</strong></a> rồi dán vào ô dưới đây (chỉ cần làm 1 lần):
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <input type="text" class="form-control" id="inpDriveOauthClientId" placeholder="943512592847-xxxx.apps.googleusercontent.com" style="flex:1;min-width:220px;font-size:12.5px;">
                <button type="button" class="btn btn-primary btn-sm" id="btnSaveDriveClientId">💾 Lưu &amp; Bật tự động</button>
              </div>
            `}
          </div>
        ` : ''}

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px;">
          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#ffffff;">
            <div style="font-weight:700;font-size:13.5px;color:#0f294a;margin-bottom:6px;">📥 1. Tải từ Google Drive &amp; Nạp vào web</div>
            <p style="font-size:12px;color:#475569;margin:0 0 10px 0;line-height:1.45;">
              Tải tệp ngân hàng tổng hợp hoặc chọn tệp theo môn trên Drive, sau đó nạp trực tiếp vào web (tự động bỏ qua câu trùng).
            </p>
            <div style="display:flex;flex-direction:column;gap:7px;">
              <a class="btn btn-primary btn-sm" href="${esc(drive.mainDownloadUrl)}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center;">
                ⬇️ Tải tệp Ngân hàng tổng hợp (.json)
              </a>
              <a class="btn btn-soft btn-sm" href="${esc(drive.bySubjectFolderUrl)}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center;">
                📚 Mở thư mục theo từng Môn trên Drive
              </a>
              <label class="btn btn-outline btn-sm" style="margin:0;cursor:pointer;text-align:center;">
                📂 Chọn tệp .json vừa tải để nạp vào web
                <input type="file" id="inpDriveModalImportJson" accept=".json" style="display:none;">
              </label>
            </div>
          </div>

          <div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#ffffff;">
            <div style="font-weight:700;font-size:13.5px;color:#0f294a;margin-bottom:6px;">📤 2. Xuất tệp JSON dự phòng &amp; Mở thư mục</div>
            <p style="font-size:12px;color:#475569;margin:0 0 10px 0;line-height:1.45;">
              Xuất tệp <code>.json</code> đã phân loại Bài học &amp; Mức độ để lưu máy hoặc tải thủ công lên <code>Dong_Gop_Tu_Giao_Vien</code>.
            </p>
            <div style="display:flex;flex-direction:column;gap:7px;">
              <button type="button" class="btn btn-success btn-sm" id="btnDriveExportLocal" ${unsyncedLocal.length === 0 ? 'disabled' : ''}>
                📦 Xuất ${unsyncedLocal.length} câu mới &amp; Mở thư mục Đóng góp
              </button>
              <button type="button" class="btn btn-soft btn-sm" id="btnDriveExportAll" ${allAllowed.length === 0 ? 'disabled' : ''}>
                💾 Xuất toàn bộ ${allAllowed.length} câu của môn &amp; Mở Drive
              </button>
              <a class="btn btn-outline btn-sm" href="${esc(drive.folderUrl)}" target="_blank" rel="noopener" style="text-decoration:none;text-align:center;">
                🔗 Mở toàn bộ thư mục Google Drive
              </a>
            </div>
          </div>
        </div>
      `;
    };

    const footer = `<button type="button" class="btn btn-primary btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>`;

    const bind = (modal) => {
      const refresh = () => {
        modal.querySelector('#modalBody').innerHTML = buildBody();
        bind(modal);
      };

      const btnSaveCid = modal.querySelector('#btnSaveDriveClientId');
      if (btnSaveCid && ExamApp.DriveBank) {
        btnSaveCid.addEventListener('click', () => {
          const inp = modal.querySelector('#inpDriveOauthClientId');
          const res = ExamApp.DriveBank.setClientId(inp ? inp.value : '');
          if (!res.ok) {
            ExamApp.App.showToast(res.message, 'error');
            return;
          }
          ExamApp.App.showToast('✅ Đã lưu OAuth Client ID! Hãy bấm "Kết nối Google Drive" để cấp quyền tự động cập nhật.', 'success');
          refresh();
        });
      }

      const btnChangeCid = modal.querySelector('#btnDriveChangeClientId');
      if (btnChangeCid && ExamApp.DriveBank) {
        btnChangeCid.addEventListener('click', () => {
          ExamApp.DriveBank.setClientId('');
          refresh();
        });
      }

      const btnGsiAuth = modal.querySelector('#btnDriveModalGsiAuth');
      if (btnGsiAuth && ExamApp.DriveBank) {
        btnGsiAuth.addEventListener('click', async () => {
          btnGsiAuth.disabled = true;
          try {
            await ExamApp.DriveBank.getAccessToken({ interactive: true });
            ExamApp.App.showToast('✅ Đã kết nối Google Drive thành công! Thầy/cô có thể tự động đẩy câu hỏi lên Drive ngay.', 'success');
            refresh();
            if (typeof onImported === 'function') onImported();
          } catch (err) {
            ExamApp.App.showToast('Lỗi cấp quyền Google Drive: ' + (err && err.message ? err.message : err), 'error');
            btnGsiAuth.disabled = false;
          }
        });
      }

      const btnRevoke = modal.querySelector('#btnDriveRevokeModal');
      if (btnRevoke && ExamApp.DriveBank) {
        btnRevoke.addEventListener('click', () => {
          ExamApp.DriveBank.revokeAccessToken();
          ExamApp.App.showToast('Đã ngắt kết nối Google Drive tự động.', 'info');
          refresh();
          if (typeof onImported === 'function') onImported();
        });
      }

      const chkAuto = modal.querySelector('#chkDriveAutoSyncModal');
      if (chkAuto && ExamApp.DriveBank) {
        chkAuto.addEventListener('change', () => {
          ExamApp.DriveBank.setAutoSyncEnabled(chkAuto.checked);
        });
      }

      const btnPullDrive = modal.querySelector('#btnDriveDirectPullMerge');
      if (btnPullDrive && ExamApp.DriveBank && typeof ExamApp.DriveBank.listMyAppDriveFiles === 'function') {
        btnPullDrive.addEventListener('click', async () => {
          const oldTxt = btnPullDrive.textContent;
          btnPullDrive.disabled = true;
          btnPullDrive.textContent = '⏳ Đang quét tệp mới trên Google Drive...';
          try {
            const files = await ExamApp.DriveBank.listMyAppDriveFiles(true);
            if (!files || files.length === 0) {
              ExamApp.App.showToast('Chưa có tệp đóng góp .json nào trong thư mục Google Drive dùng chung.', 'info');
              btnPullDrive.disabled = false;
              btnPullDrive.textContent = oldTxt;
              return;
            }
            let totalAdded = 0;
            let totalSkipped = 0;
            const newlyImported = [];
            for (let fi = 0; fi < files.length; fi++) {
              const f = files[fi];
              btnPullDrive.textContent = `⏳ Đang đọc tệp ${fi + 1}/${files.length}: ${f.name}...`;
              try {
                const pkg = await ExamApp.DriveBank.readDriveJsonFile(f.id, true);
                const rawList = Array.isArray(pkg) ? pkg : (Array.isArray(pkg && pkg.questions) ? pkg.questions : []);
                if (rawList.length > 0 && ExamApp.Store && typeof ExamApp.Store.importBankItemsDetailed === 'function') {
                  const impRes = ExamApp.Store.importBankItemsDetailed(rawList);
                  totalAdded += (impRes && impRes.added) || 0;
                  totalSkipped += (impRes && impRes.skipped) || 0;
                  if (impRes && Array.isArray(impRes.addedItems)) newlyImported.push(...impRes.addedItems);
                }
              } catch (readErr) {
                console.warn('Skip unreadable Drive JSON file:', f.name, readErr);
              }
            }
            if (totalAdded > 0 && ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().signedIn) {
              ExamApp.CloudBank.uploadQuestions(newlyImported, { fileName: 'Keo_tu_Google_Drive', fileType: 'json', grade: 0 }).catch(() => {});
            }
            ExamApp.App.showToast(
              totalAdded > 0
                ? `📥 Đã kéo & gộp +${totalAdded} câu hỏi mới từ ${files.length} tệp trên Google Drive (bỏ qua ${totalSkipped} câu trùng)!`
                : `✅ Đã kiểm tra ${files.length} tệp trên Google Drive — kho của thầy/cô đã đầy đủ, không có câu mới nào!`,
              'success'
            );
            refresh();
            if (typeof onImported === 'function') onImported();
          } catch (err) {
            ExamApp.App.showToast('Lỗi kéo dữ liệu từ Google Drive: ' + (err && err.message ? err.message : err), 'error');
            btnPullDrive.disabled = false;
            btnPullDrive.textContent = oldTxt;
          }
        });
      }

      const runDirectDriveUpload = async (btnEl, list) => {
        if (!list || list.length === 0 || !ExamApp.DriveBank) return;
        const oldTxt = btnEl.textContent;
        btnEl.disabled = true;
        btnEl.textContent = `⏳ Đang đẩy ${list.length} câu lên Google Drive...`;
        try {
          const dRes = await ExamApp.DriveBank.uploadQuestionsToDrive(list, { interactive: true });
          ExamApp.App.showToast(
            `✅ Đã tự động cập nhật +${dRes.uploaded} câu vào tệp "${dRes.fileName}" trên Google Drive (tổng ${dRes.totalInFile} câu)!`,
            'success'
          );
          refresh();
          if (typeof onImported === 'function') onImported();
        } catch (err) {
          ExamApp.App.showToast('Lỗi đẩy lên Google Drive: ' + (err && err.message ? err.message : err), 'error');
          btnEl.disabled = false;
          btnEl.textContent = oldTxt;
        }
      };

      const { allAllowed, unsyncedLocal } = getScopedLists();
      const btnDirLocal = modal.querySelector('#btnDriveDirectUploadLocal');
      if (btnDirLocal) btnDirLocal.addEventListener('click', () => runDirectDriveUpload(btnDirLocal, unsyncedLocal));
      const btnDirAll = modal.querySelector('#btnDriveDirectUploadAll');
      if (btnDirAll) btnDirAll.addEventListener('click', () => runDirectDriveUpload(btnDirAll, allAllowed));

      const inpJson = modal.querySelector('#inpDriveModalImportJson');
      if (inpJson) {
        inpJson.addEventListener('change', (e) => {
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              const parsed = JSON.parse(String(reader.result || '[]'));
              const prof = ExamApp.Store.getActiveProfile();
              const det = ExamApp.Store.importBankItemsDetailed(parsed, {
                subject: (prof && prof.meta && prof.meta.subject) || 'math',
                grade: (prof && prof.meta && Number(prof.meta.grade)) || 12,
                source: 'local',
                sourceFile: f.name
              });
              ExamApp.App.closeModal();
              ExamApp.App.showToast(
                `✅ Đã nạp +${det.added} câu hỏi mới từ "${f.name}"${det.skipped ? ` (đã lọc bỏ ${det.skipped} câu trùng)` : ''}!`,
                det.added > 0 ? 'success' : 'info'
              );
              if (typeof onImported === 'function') onImported();
            } catch (err) {
              ExamApp.App.showToast('Tệp JSON không hợp lệ: ' + err.message, 'error');
            }
          };
          reader.readAsText(f);
        });
      }

      const handleExport = (list, prefix) => {
        if (!list || list.length === 0) {
          ExamApp.App.showToast('Không có câu hỏi nào để xuất.', 'warn');
          return;
        }
        const inspected = (ExamApp.CloudBank && typeof ExamApp.CloudBank.inspectQuestionsForSharedSync === 'function')
          ? ExamApp.CloudBank.inspectQuestionsForSharedSync(list, { minSimilarity: 0.80 })
          : null;
        const cleanList = inspected
          ? inspected.items.filter(it => it.status === 'ready').map(it => it.prepared)
          : list;
        const finalQs = cleanList.length > 0 ? cleanList : list;
        const fname = exportQuestionsAsDriveJson(finalQs, prefix);
        window.open(drive.contributeFolderUrl, '_blank', 'noopener');
        ExamApp.App.showToast(`📁 Đã tải tệp "${fname}" (${finalQs.length} câu đã phân loại). Hãy tải tệp lên thư mục Drive vừa mở!`, 'success');
      };

      const btnExpLocal = modal.querySelector('#btnDriveExportLocal');
      if (btnExpLocal) btnExpLocal.addEventListener('click', () => handleExport(unsyncedLocal, 'DongGop_CauMoi'));
      const btnExpAll = modal.querySelector('#btnDriveExportAll');
      if (btnExpAll) btnExpAll.addEventListener('click', () => handleExport(allAllowed, 'NganHang_DayDu'));
    };

    ExamApp.App.openModal('📁 Kho Ngân hàng câu hỏi dùng chung (Google Drive)', buildBody(), footer, bind);
  }

  function setSubjectFilter(subj) {
    filters.subject = subj || 'all';
    filters.grade = 'all';
    filters.chapter = 'all';
    filters.unit = 'all';
    page = 1;
  }

  ExamApp.UI.Bank = {
    render,
    setSubjectFilter,
    renderQuestionCard,
    openQuestionEditor,
    openSharedSyncReviewModal,
    openDriveBankModal,
    openBankFileImporterModal,
    openAiReviewBankModal,
    openDuplicateReviewBankModal,
    openCoverageHeatmapModal,
    openExportBankModal
  };
})();
