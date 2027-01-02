window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let activeExamSet = 'official'; // 'official' | 'backup' (bộ đề gốc đang lắp ghép ở Mục 1)
  let mixExamSet = 'official';    // 'official' | 'backup' (bộ đề gốc đang chọn trộn ở Mục 2)
  let previewMode = 'GỐC';        // 'GỐC' | 'GỐC_SOL' | 'ANSWER_KEY' | 'OFFICIAL::<code>' | 'BACKUP_GỐC' | 'BACKUP_GỐC_SOL' | 'BACKUP_ANSWER_KEY' | 'BACKUP::<code>' | 'PROFILE::<id>'
  let showSolutionsInSlots = true;
  let avoidUsed12m = true;
  let approvedBankOnly = false;
  let lastMissingSlots = [];
  let lastMeasuredExamPages = null;
  let lastAuditAiHtml = '';
  let lastAiReviewText = '';
  let lastDualPickStatusHtml = '';

  function cleanOptText(text) {
    if (ExamApp.DocxExport && ExamApp.DocxExport.stripOptionPrefix) {
      return ExamApp.DocxExport.stripOptionPrefix(text);
    }
    return String(text || '').replace(/^\s*(?:\*\s*)?[A-D][\.\)\:]\s+/i, '').trim();
  }

  function cleanTfText(text) {
    if (ExamApp.DocxExport && ExamApp.DocxExport.stripTfPrefix) {
      return ExamApp.DocxExport.stripTfPrefix(text);
    }
    return String(text || '').replace(/^\s*[a-d][\.\)\:]\s+/i, '').trim();
  }

  function formatShortAnswerHtml(rawVal) {
    let rawAns = String(rawVal === undefined || rawVal === null ? '' : rawVal).trim();
    if (!rawAns) return '';
    if (!rawAns.includes('$') && /[\\^_]/.test(rawAns)) {
      rawAns = `$${rawAns}$`;
    }
    return ExamApp.MathRenderer.renderRichContent(rawAns);
  }

  function isSlotMatchingMatrix(q, slotReq, type) {
    if (!q || !slotReq) return true;
    if (type === 'tf') {
      return Boolean(!slotReq.unitIds || slotReq.unitIds.size === 0 || slotReq.unitIds.has(q.unitId));
    }
    return Boolean((!slotReq.unitId || q.unitId === slotReq.unitId) && (!slotReq.level || q.level === slotReq.level));
  }

  function alignQuestionWithSlotSpec(q, slotSpec, profile) {
    if (!q) return q;
    const m = (profile && profile.meta) || {};
    q.subject = m.subject || q.subject || 'math';
    q.grade = Number(m.grade || q.grade || 12);
    if (slotSpec) {
      if (slotSpec.type) q.type = slotSpec.type;
      const targetUnit = slotSpec.unitId || (slotSpec.unitIds && slotSpec.unitIds.size > 0 ? Array.from(slotSpec.unitIds)[0] : '');
      if (targetUnit) q.unitId = targetUnit;
      if (slotSpec.chapterId) q.chapterId = slotSpec.chapterId;
      if (slotSpec.type !== 'tf' && slotSpec.level && ['biet', 'hieu', 'vd'].includes(slotSpec.level)) {
        q.level = slotSpec.level;
      }
      const targetComp = slotSpec.competency || (Array.isArray(slotSpec.tfCompetencies) && slotSpec.tfCompetencies[0]) || '';
      if (targetComp) q.competency = targetComp;
      if (q.type === 'tf' && Array.isArray(q.tfItems) && q.tfItems.length === 4 && Array.isArray(slotSpec.tfLevels) && slotSpec.tfLevels.length === 4) {
        q.tfItems = q.tfItems.map((it, idx) => Object.assign({}, it, {
          text: cleanTfText(it.text || ''),
          level: ['biet', 'hieu', 'vd'].includes(slotSpec.tfLevels[idx]) ? slotSpec.tfLevels[idx] : (it.level || 'hieu')
        }));
      }
    }
    if (Array.isArray(q.options)) q.options = q.options.map(o => cleanOptText(o));
    if (Array.isArray(q.tfItems)) {
      q.tfItems = q.tfItems.map(it => Object.assign({}, it, { text: cleanTfText(it.text || '') }));
    }
    return q;
  }

  function persistExamQuestionsToBank(qs) {
    const list = (Array.isArray(qs) ? qs : [qs]).filter(Boolean);
    const saved = [];
    list.forEach(q => {
      const stored = ExamApp.Store.upsertQuestion(q, { skipSave: true, skipEmit: true });
      if (stored) {
        if (typeof ExamApp.Store.markQuestionModified === 'function') {
          ExamApp.Store.markQuestionModified(stored);
        }
        saved.push(stored);
      }
    });
    ExamApp.Store.save();
    if (saved.length > 0 && ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function' && ExamApp.CloudBank.getStatus().signedIn) {
      if (typeof ExamApp.CloudBank.syncModifiedQuestions === 'function') {
        ExamApp.CloudBank.syncModifiedQuestions(saved, []).catch(() => {});
      } else if (typeof ExamApp.CloudBank.flushPendingLocalChanges === 'function') {
        ExamApp.CloudBank.flushPendingLocalChanges().catch(() => {});
      }
    }
    return saved;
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

  function formatSlotQuestionText(q, type, num, includeSolution) {
    if (!q) return '';
    const lines = [`Câu ${num}. ${String(q.content || '').trim()}`];
    if (type === 'mcq' && Array.isArray(q.options)) {
      const letters = ['A', 'B', 'C', 'D'];
      q.options.forEach((opt, oi) => lines.push(`${letters[oi]}. ${cleanOptText(opt)}`));
      if (includeSolution) {
        if (q.answer) lines.push(`Đáp án đúng: ${q.answer}`);
        if (q.solution) lines.push(`Lời giải: ${q.solution}`);
      }
    } else if (type === 'tf' && Array.isArray(q.tfItems)) {
      q.tfItems.forEach((it, ii) => {
        const prefix = `${String.fromCharCode(97 + ii)})`;
        lines.push(includeSolution ? `${prefix} [${it.correct ? 'Đ' : 'S'}] ${cleanTfText(it.text)}` : `${prefix} ${cleanTfText(it.text)}`);
      });
      if (includeSolution && q.solution) {
        lines.push(`Lời giải: ${q.solution}`);
      }
    } else if (type === 'short') {
      if (includeSolution) {
        if (q.answer) lines.push(`Đáp số: ${q.answer}`);
        if (q.solution) lines.push(`Lời giải: ${q.solution}`);
      }
    } else if (type === 'essay') {
      if (includeSolution) {
        if (Array.isArray(q.rubric) && q.rubric.length > 0) {
          lines.push('Hướng dẫn chấm:');
          q.rubric.forEach(r => lines.push(`- ${r.step} (${r.point}đ)`));
        } else if (q.solution) {
          lines.push(`Lời giải: ${q.solution}`);
        }
      }
    }
    return lines.join('\n');
  }

  function openSimilarExamModal(profile, origData, opts) {
    const o = opts || {};
    const sourceSet = (ExamApp.Mixer && ExamApp.Mixer.normalizeExamSet)
      ? ExamApp.Mixer.normalizeExamSet(o.sourceSet || activeExamSet)
      : 'official';
    const defaultRadio = o.defaultMode || (sourceSet === 'official' ? 'save_backup' : 'replace_current');
    const totalOrig = (origData.mcq || []).length + (origData.tf || []).length + (origData.short || []).length + (origData.essay || []).length;
    if (totalOrig === 0) {
      ExamApp.App.showToast('Đề gốc nguồn chưa có câu hỏi nào. Thầy hãy bấm "Bốc đề tự động từ Ngân hàng" hoặc nhập đề trước.', 'warn');
      return;
    }
    const esc = ExamApp.MathRenderer.escapeHtml;
    const defaultTitle = /dự\s*phòng/i.test(profile.meta.examType || '')
      ? `${profile.meta.examType} (TƯƠNG TỰ)`
      : `${profile.meta.examType} (ĐỀ DỰ PHÒNG)`;

    const html = `
      <div style="font-size:13.5px;line-height:1.5;">
        ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('simExamAiBar') : ''}
        <p style="margin-top:0;">AI sẽ dựa vào toàn bộ <strong>${totalOrig} câu hỏi</strong> hiện tại (<strong>${origData.mcq.length} NLC, ${origData.tf.length} Đ/S, ${origData.short.length} TLN, ${origData.essay.length} Tự luận</strong>) để sinh bộ câu hỏi tương tự mới: <strong>giữ nguyên 100% cùng Ma trận, Bảng đặc tả</strong>, đơn vị kiến thức và mức độ nhận thức (Biết / Hiểu / Vận dụng), khác số liệu/ngữ cảnh, chuẩn công thức Toán SGK, kèm đầy đủ đáp án &amp; lời giải chi tiết.</p>

        <div class="form-group" style="margin-top:10px;padding:8px 10px;background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="radio" name="simMode" value="save_backup" ${defaultRadio === 'save_backup' ? 'checked' : ''}>
            <strong>📙 Lưu thành Đề gốc DỰ PHÒNG trong chính Hồ sơ này (chung 1 Ma trận – Đặc tả, trộn riêng) — Khuyên dùng</strong>
          </label>
        </div>

        <div class="form-group u-mt-8">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;margin-bottom:6px;">
            <input type="radio" name="simMode" value="new_profile" ${defaultRadio === 'new_profile' ? 'checked' : ''}>
            <span>Tạo thành một Hồ sơ mới tách biệt</span>
          </label>
          <input type="text" class="form-control" id="simNewTitle" value="${esc(defaultTitle)}" placeholder="Tên kì kiểm tra mới...">
        </div>

        <div class="form-group u-mt-8">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
            <input type="radio" name="simMode" value="replace_current" ${defaultRadio === 'replace_current' ? 'checked' : ''}>
            <span>Thay thế trực tiếp các câu hỏi trong <strong>${sourceSet === 'backup' ? 'Đề gốc DỰ PHÒNG' : 'Đề gốc CHÍNH THỨC'}</strong> đang mở</span>
          </label>
        </div>

        <div id="simProgressBox" style="display:none;margin-top:12px;padding:10px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;color:#1e3a8a;font-weight:600;"></div>
      </div>
    `;
    const footer = `
      <button type="button" class="btn btn-outline" id="btnSimCancel" onclick="ExamApp.App.closeModal()">Hủy</button>
      <button type="button" class="btn btn-primary" id="btnSimStart">✨ Bắt đầu AI sinh đề tương tự</button>
    `;

    ExamApp.App.openModal('AI sinh Đề tương tự / Đề gốc Dự phòng chuẩn CT 2018', html, footer, (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'simExamAiBar');
      }
      const startBtn = modal.querySelector('#btnSimStart');
      const cancelBtn = modal.querySelector('#btnSimCancel');
      const progBox = modal.querySelector('#simProgressBox');

      startBtn.addEventListener('click', async () => {
        if (ExamApp.GeminiAI && !ExamApp.GeminiAI.hasValidSharedKey()) {
          ExamApp.App.showToast('Tính năng AI chưa được cấu hình — vui lòng mở tab ⚙️ Tài khoản & Cài đặt để thiết lập.', 'warn');
          return;
        }
        const mode = modal.querySelector('input[name="simMode"]:checked').value;
        const newTitle = (modal.querySelector('#simNewTitle').value || '').trim() || defaultTitle;
        startBtn.disabled = true;
        cancelBtn.disabled = true;
        startBtn.textContent = 'AI đang sinh đề tương tự...';
        progBox.style.display = 'block';
        progBox.textContent = 'Đang khởi tạo yêu cầu gửi trợ lý AI...';

        try {
          const gen = await ExamApp.GeminiAI.generateSimilarExam(profile, origData, (step, total, label) => {
            progBox.textContent = `Đang sinh ${label} (${step}/${total})...`;
          });

          const matrixReqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
            ? ExamApp.Mixer.getMatrixRequirements(profile)
            : { mcq: [], tf: [], short: [], essay: [] };
          const newAssigned = { mcq: [], tf: [], short: [], essay: [] };
          const newlyGeneratedQs = [];
          let countSaved = 0;
          ['mcq', 'tf', 'short', 'essay'].forEach(t => {
            (gen[t] || []).forEach((q, idx) => {
              const sourceQ = q || (origData[t] || [])[idx];
              if (!sourceQ) return;
              if (q) {
                const slotReq = (matrixReqs[t] || [])[idx] || null;
                const cleanQ = alignQuestionWithSlotSpec(ExamApp.Store.clone(q), slotReq ? Object.assign({ type: t }, slotReq) : { type: t }, profile);
                const saved = ExamApp.Store.upsertQuestion(cleanQ, { skipSave: true, skipEmit: true });
                newlyGeneratedQs.push(saved);
                newAssigned[t].push(saved.id);
                countSaved++;
              } else {
                newAssigned[t].push(sourceQ.id);
              }
            });
          });

          if (countSaved === 0) {
            throw new Error('AI chưa trả về câu hỏi mới nào. Thầy vui lòng kiểm tra cấu hình trong Tab Tài khoản & Cài đặt hoặc thử lại.');
          }
          persistExamQuestionsToBank(newlyGeneratedQs);

          if (mode === 'save_backup') {
            ExamApp.Mixer.setAssignedObj(profile, 'backup', newAssigned);
            ExamApp.Mixer.setVariantsArr(profile, 'backup', []);
            profile.updatedAt = new Date().toISOString();
            ExamApp.Store.save();
            activeExamSet = 'backup';
            mixExamSet = 'backup';
            previewMode = 'BACKUP_GỐC';
          } else if (mode === 'new_profile') {
            const newProf = ExamApp.Store.clone(profile);
            newProf.id = ExamApp.Store.uid('prof');
            newProf.updatedAt = new Date().toISOString();
            newProf.meta.examType = newTitle;
            newProf.assignedQuestions = newAssigned;
            newProf.mixedVariants = [];
            newProf.backupAssignedQuestions = { mcq: [], tf: [], short: [], essay: [] };
            newProf.backupMixedVariants = [];
            ExamApp.Store.getState().profiles.push(newProf);
            ExamApp.Store.setActiveProfile(newProf.id);
          } else {
            ExamApp.Mixer.setAssignedObj(profile, sourceSet, newAssigned);
            ExamApp.Mixer.setVariantsArr(profile, sourceSet, []);
            profile.updatedAt = new Date().toISOString();
            ExamApp.Store.save();
          }

          ExamApp.App.closeModal();
          ExamApp.App.showToast(
            mode === 'save_backup'
              ? `Đã sinh thành công Đề gốc DỰ PHÒNG (${countSaved} câu mới, dùng chung 100% Ma trận – Đặc tả)!`
              : `Đã sinh thành công ${countSaved} câu hỏi tương tự (đúng mức độ, đủ đáp án & lời giải)!`,
            'success'
          );
          ExamApp.App.renderAll();
        } catch (err) {
          progBox.style.background = '#fef2f2';
          progBox.style.borderColor = '#fecaca';
          progBox.style.color = '#991b1b';
          progBox.textContent = err.message;
          startBtn.disabled = false;
          cancelBtn.disabled = false;
          startBtn.textContent = '✨ Thử lại';
          ExamApp.App.showToast('Lỗi khi AI sinh đề tương tự.', 'error');
        }
      });
    });
  }

  function renderQuestionSolutionHtml(q, type, m, renderRich, esc, fmt) {
    if (!q) return '';
    if (type === 'mcq') {
      const ans = String(q.answer || 'A').trim().toUpperCase();
      const sol = q.solution ? `<div style="margin-top:3px;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : '';
      return `<div class="exam-slot-solution"><strong>Đáp án đúng:</strong> <span style="font-weight:700;color:#15803d;">${esc(ans)}</span>${sol}</div>`;
    }
    if (type === 'tf') {
      const items = q.tfItems || [];
      const codeStr = items.map(it => (it.correct ? 'Đ' : 'S')).join('');
      const detail = items.map((it, ii) => `${String.fromCharCode(97 + ii)}) ${it.correct ? 'Đúng' : 'Sai'}`).join(' · ');
      const sol = q.solution ? `<div style="margin-top:3px;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : '';
      return `<div class="exam-slot-solution"><strong>Đáp án:</strong> <span style="font-weight:700;color:#15803d;">${esc(codeStr)}</span> <span class="u-muted">(${esc(detail)})</span>${sol}</div>`;
    }
    if (type === 'short') {
      const ans = q.answer ? formatShortAnswerHtml(q.answer) : '<em>Chưa có đáp số</em>';
      const sol = q.solution ? `<div style="margin-top:3px;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : '';
      return `<div class="exam-slot-solution"><strong>Đáp số:</strong> <span style="font-weight:700;color:#15803d;">${ans}</span>${sol}</div>`;
    }
    const rubric = Array.isArray(q.rubric) && q.rubric.length > 0
      ? q.rubric
      : (q.solution ? [{ step: q.solution, point: (m && m.weights && m.weights.essayDefault) || 1 }] : []);
    if (rubric.length === 0) {
      return '<div class="exam-slot-solution"><strong>Hướng dẫn chấm:</strong> <em>Chưa nhập hướng dẫn chấm chi tiết.</em></div>';
    }
    const stepsHtml = rubric.map(rb => `<li>${renderRich(rb.step || '')} <strong>(${fmt(rb.point, 2)}đ)</strong></li>`).join('');
    return `<div class="exam-slot-solution"><strong>Hướng dẫn chấm &amp; Thang điểm:</strong><ul style="margin:3px 0 0 18px;padding:0;">${stepsHtml}</ul></div>`;
  }

  function renderExamPaperHtml(profile, examData, opts) {
    const options = opts || {};
    const withSolutions = Boolean(options.withSolutions);
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);
    const ptsFmt = (n) => (ExamApp.DocxExport && ExamApp.DocxExport.formatExamPts)
      ? ExamApp.DocxExport.formatExamPts(n)
      : ExamApp.Store.formatVnNum(n);
    const pageStr = (ExamApp.DocxExport && ExamApp.DocxExport.estimateExamPages)
      ? ExamApp.DocxExport.estimateExamPages(examData)
      : '03';
    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(examData)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    const codeLabel = examData.code || 'GỐC';
    const isBackupExam = (examData && examData.examSet === 'backup') || (options && options.examSet === 'backup') || /dự\s*phòng/i.test(m.examType || '');
    const examStatusLabel = isBackupExam ? 'ĐỀ DỰ PHÒNG' : 'ĐỀ CHÍNH THỨC';

    const safeVisInner = (q, mh) => {
      const style = `max-height:${mh}px;max-width:100%;height:auto;`;
      const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
        ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
        : (q && q.svg || '');
      if (safeSvg && ExamApp.CloudBank && typeof ExamApp.CloudBank.svgToSafeImgHtml === 'function') {
        const h = ExamApp.CloudBank.svgToSafeImgHtml(safeSvg, style);
        if (h) return h;
      }
      if (safeSvg) {
        const s = String(safeSvg).trim();
        if (s.length <= 30000 && /^\s*<svg[\s>][\s\S]*<\/svg>\s*$/i.test(s) && !/<\/svg[\s\S]*</i.test(s) && !/(<script|<foreignobject|<iframe|<object|<embed|<style|<form|<input|<button|<meta|<link|<base|<animate|<set|<use|<image|<feimage|<img|<video|<audio|<source|<track|<discard|<tref|<handler|<listener|<marquee|<details|<dialog|<frame|<frameset|<applet|<cursor|<font-face-uri|<altglyph|<mpath|<color-profile|<a[\s>/]|<[a-z0-9._-]+:|<\/[a-z0-9._-]+:|xmlns:|xlink:|xhtml|\bhref\b|\bsrc\s*=|\baction\s*=|\bformaction\s*=|\bposter\s*=|&#|data:|javascript:|vbscript:|\bon[a-z]+\s*=|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f])/i.test(s) && !/url\s*\(\s*("[^#]|"\s|[^#"\s)])/i.test(s.replace(/'/g, '"'))) {
          const withNs = /\bxmlns\s*=/i.test(s) ? s : s.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
          return `<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}" alt="Hình minh họa" style="${style}" />`;
        }
      }
      if (q && q.imageDataUrl) {
        const u = String(q.imageDataUrl).trim();
        if (u.length >= 40 && u.length <= 150000 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(u)) {
          return `<img src="${u}" alt="Hình minh họa" style="${style}" />`;
        }
      }
      return '';
    };
    const renderVis = (q) => {
      const inner = safeVisInner(q, 200);
      const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
        ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
        : (q && q.svg || '');
      return inner ? `<div class="svg-holder${(safeSvg && safeSvg.includes('data-kind="bbt"')) ? ' bbt-holder' : ''}">${inner}</div>` : '';
    };

    return `<div class="a4-paper" data-footer-left="Mã đề ${esc(codeLabel)}">
      <table class="exam-header-tbl official-header">
        <tr>
          <td style="width:49%;text-align:center;font-weight:700;font-size:11pt;">
            <span style="font-weight:400;">${esc(m.department)}</span><br>
            ${esc(m.school)}<br>
            ${examStatusLabel}<br>
            <span style="font-weight:400;font-style:italic;">(Đề thi có <span class="exam-page-count">${pageStr}</span> trang)</span>
          </td>
          <td style="width:51%;text-align:center;font-weight:700;font-size:11pt;">
            ${esc(m.examType.toUpperCase())}<br>
            NĂM HỌC ${esc(m.schoolYear)}<br>
            Môn kiểm tra: ${subjName}, Lớp: ${m.grade}<br>
            Thời gian làm bài: ${m.duration} phút<br>
            <span style="font-weight:400;font-style:italic;">(không kể thời gian phát đề)</span>
          </td>
        </tr>
      </table>

      <div class="exam-student-row">
        <div class="exam-student-info">
          Họ và tên học sinh: ..................................................................<br>
          Số báo danh: ............................... lớp ...................................
        </div>
        <div class="exam-code-box">Mã đề: ${esc(examData.code || 'GỐC')}</div>
      </div>

      ${examData.mcq.length > 0 ? `
        <div class="exam-section-title">PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${ptsFmt(stats.typePoints.mcq)} điểm). Thí sinh trả lời từ câu 1 đến câu ${examData.mcq.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.</div>
        ${examData.mcq.map((q, i) => {
          const cleanOpts = [0, 1, 2, 3].map(oi => cleanOptText((q.options || [])[oi] || ''));
          const hasCodeOpt = cleanOpts.some(o => String(o).includes('```'));
          return `<div class="exam-q">
            <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
            ${renderVis(q)}
            <div class="exam-opts ${hasCodeOpt ? 'single-col' : ''}">
              ${['A', 'B', 'C', 'D'].map((ltr, oi) => `<div><strong>${ltr}.</strong> ${renderRich(cleanOpts[oi])}</div>`).join('')}
            </div>
            ${withSolutions ? renderQuestionSolutionHtml(q, 'mcq', m, renderRich, esc, fmt) : ''}
          </div>`;
        }).join('')}
      ` : ''}

      ${examData.tf.length > 0 ? `
        <div class="exam-section-title">PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${ptsFmt(stats.typePoints.tf)} điểm). Thí sinh trả lời từ câu 1 đến câu ${examData.tf.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.</div>
        ${examData.tf.map((q, i) => `
          <div class="exam-q">
            <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
            ${renderVis(q)}
            <div style="margin-left:14px;margin-top:4px;">
              ${(q.tfItems || []).map((it, ii) => `<div><strong>${String.fromCharCode(97 + ii)})</strong> ${renderRich(cleanTfText(it.text))}</div>`).join('')}
            </div>
            ${withSolutions ? renderQuestionSolutionHtml(q, 'tf', m, renderRich, esc, fmt) : ''}
          </div>
        `).join('')}
      ` : ''}

      ${examData.short.length > 0 ? `
        <div class="exam-section-title">PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${ptsFmt(stats.typePoints.short)} điểm). Thí sinh trả lời từ câu 1 đến câu ${examData.short.length}.</div>
        ${examData.short.map((q, i) => `
          <div class="exam-q">
            <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
            ${renderVis(q)}
            ${withSolutions ? renderQuestionSolutionHtml(q, 'short', m, renderRich, esc, fmt) : ''}
          </div>
        `).join('')}
      ` : ''}

      ${examData.essay.length > 0 ? `
        <div class="exam-section-title">PHẦN ${partRom.essay || 'IV'}. Tự luận (${ptsFmt(stats.typePoints.essay)} điểm)</div>
        ${examData.essay.map((q, i) => `
          <div class="exam-q">
            <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
            ${renderVis(q)}
            ${withSolutions ? renderQuestionSolutionHtml(q, 'essay', m, renderRich, esc, fmt) : ''}
          </div>
        `).join('')}
      ` : ''}

      <div style="text-align:center;font-weight:700;margin-top:20px;">------ HẾT ------</div>
      <div class="exam-footer-bar">
        <span>Mã đề ${esc(codeLabel)}</span>
        <span>Trang 1/${Number(pageStr) || 1}</span>
      </div>
    </div>`;
  }

  function renderAnswerKeyPaperHtml(profile, examList) {
    const m = profile.meta;
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const ptsFmt = (n) => (ExamApp.DocxExport && ExamApp.DocxExport.formatExamPts)
      ? ExamApp.DocxExport.formatExamPts(n)
      : ExamApp.Store.formatVnNum(n);
    const subjName = ExamApp.Presets.getSubjectUpperName(m.subject);
    const list = (examList && examList.length > 0) ? examList : [ExamApp.Mixer.resolveOriginalExamData(profile, ExamApp.Store.getState().questionBank)];
    const base = list[0];
    const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(base)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    const isReserve = (base && base.examSet === 'backup') || /dự\s*phòng/i.test(m.examType || '');

    const tfTextObj = (ExamApp.Presets && typeof ExamApp.Presets.getTfScoringText === 'function')
      ? ExamApp.Presets.getTfScoringText(m)
      : null;
    const tfBullets = (tfTextObj && Array.isArray(tfTextObj.bulletLines) && tfTextObj.bulletLines.length > 0)
      ? tfTextObj.bulletLines
      : [`Mỗi ý trả lời đúng thí sinh được ${fmt(m.weights.tf)} điểm.`];
    const tfRuleHtml = `<div style="margin:2px 0 6px;font-size:11pt;line-height:1.4;">${tfBullets.map(l => `- ${esc(l)}`).join('<br>')}</div>`;

    return `<div class="a4-paper ans-key-paper" data-footer-left="Đáp án &amp; Hướng dẫn chấm">
      <div class="ans-key-header">
        <span style="font-weight:400;">${esc(m.department)}</span><br>
        ${esc(m.school)}<br>
        ĐÁP ÁN ${esc(m.examType.toUpperCase())} - NĂM HỌC ${esc(m.schoolYear)}<br>
        Môn : ${subjName} ${m.grade}<br>
        ${isReserve ? 'ĐỀ DỰ PHÒNG' : 'ĐỀ CHÍNH THỨC'}
      </div>

      ${base.mcq.length > 0 ? `
        <div class="exam-section-title">PHẦN ${partRom.mcq || 'I'}. Câu trắc nghiệm nhiều phương án lựa chọn (${ptsFmt(stats.typePoints.mcq)} điểm). Thí sinh trả lời từ câu 1 đến câu ${base.mcq.length} (Mỗi câu trả lời đúng thí sinh được ${fmt(m.weights.mcq)} điểm)</div>
        <table class="ans-key-tbl">
          <thead>
            <tr>
              <th style="width:110px;">Câu\\Mã Đề</th>
              ${list.map(v => `<th>${esc(v.code || 'GỐC')}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: base.mcq.length }, (_, i) => `
              <tr>
                <td class="u-center-bold">${i + 1}</td>
                ${list.map(v => `<td class="u-center-bold">${esc(String((v.mcq[i] && v.mcq[i].answer) || 'A').trim().toUpperCase())}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : ''}

      ${base.tf.length > 0 ? `
        <div class="exam-section-title">PHẦN ${partRom.tf || 'II'}. Câu trắc nghiệm đúng sai (${ptsFmt(stats.typePoints.tf)} điểm). Thí sinh trả lời từ câu 1 đến câu ${base.tf.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.</div>
        ${tfRuleHtml}
        <table class="ans-key-tbl">
          <thead>
            <tr>
              <th style="width:110px;">Câu\\Mã Đề</th>
              ${list.map(v => `<th>${esc(v.code || 'GỐC')}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: base.tf.length }, (_, i) => `
              <tr>
                <td class="u-center-bold">${i + 1}</td>
                ${list.map(v => {
                  const q = v.tf[i];
                  const ans = q ? (q.tfItems || []).map(it => (it.correct ? 'Đ' : 'S')).join('') : '';
                  return `<td class="u-center-bold">${esc(ans)}</td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : ''}

      ${base.short.length > 0 ? `
        <div class="exam-section-title">PHẦN ${partRom.short || 'III'}. Câu trắc nghiệm trả lời ngắn (${ptsFmt(stats.typePoints.short)} điểm). Thí sinh trả lời từ câu 1 đến câu ${base.short.length}. Mỗi câu trả lời đúng thí sinh được ${fmt(m.weights.short)} điểm</div>
        <table class="ans-key-tbl">
          <thead>
            <tr>
              <th style="width:110px;">Câu\\Mã Đề</th>
              ${list.map(v => `<th>${esc(v.code || 'GỐC')}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: base.short.length }, (_, i) => `
              <tr>
                <td class="u-center-bold">${i + 1}</td>
                ${list.map(v => `<td class="u-center-bold">${formatShortAnswerHtml(v.short[i] && v.short[i].answer)}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : ''}

      ${base.essay.length > 0 ? (() => {
        const alignedInfo = (ExamApp.Store && typeof ExamApp.Store.getAlignedEssayRubricsForExport === 'function')
          ? ExamApp.Store.getAlignedEssayRubricsForExport(profile, base.essay)
          : null;
        return `
        <div class="exam-section-title">PHẦN ${partRom.essay || 'IV'}. Tự luận (${ptsFmt(stats.typePoints.essay)} điểm)</div>
        ${alignedInfo && alignedInfo.isMismatch ? `
          <div class="no-print" style="margin:6px 0 8px;padding:8px 10px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:12.5px;color:#92400e;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <span>⚠️ Tổng biểu điểm gốc của các câu Tự luận là <strong>${ptsFmt(alignedInfo.rawTotalSum)}đ</strong> (Ma trận là <strong>${ptsFmt(alignedInfo.targetEssayTotal)}đ</strong>) — bản in &amp; Word/PDF đã tự quy đổi khớp Ma trận.</span>
            <button type="button" class="btn btn-xs btn-warning" id="btnSyncEssayRubricToMatrix">⚖️ Lưu biểu điểm quy đổi vào đề</button>
          </div>
        ` : ''}
        <table class="ans-key-tbl">
          <thead>
            <tr>
              <th style="width:55px;">Câu</th>
              <th>HƯỚNG DẪN CHẤM</th>
              <th style="width:95px;">THANG ĐIỂM</th>
            </tr>
          </thead>
          <tbody>
            ${base.essay.map((q, idx) => {
              const alignedEntry = alignedInfo && alignedInfo.items && alignedInfo.items[idx];
              const rubric = alignedEntry
                ? alignedEntry.rubric
                : (Array.isArray(q.rubric) && q.rubric.length > 0
                  ? q.rubric
                  : [{ step: q.solution || 'Học sinh trình bày đúng, đủ bước theo đáp án của giáo viên.', point: m.weights.essayDefault || 1.0 }]);
              const qTotal = alignedEntry
                ? alignedEntry.total
                : (rubric.reduce((s, r) => s + (Number(r.point) || 0), 0) || (m.weights.essayDefault || 1.0));
              return `
                <tr>
                  <td class="u-center-bold">${idx + 1}</td>
                  <td><strong>${renderRich(q.content)}</strong></td>
                  <td class="u-center-bold">${esc(ptsFmt(qTotal))}</td>
                </tr>
                ${rubric.map(rb => `
                  <tr>
                    <td></td>
                    <td>${renderRich(rb.step || '')}</td>
                    <td class="u-center">${esc(ptsFmt(rb.point))}</td>
                  </tr>
                `).join('')}
              `;
            }).join('')}
          </tbody>
        </table>
      `;
      })() : ''}

      <div style="font-style:italic;font-size:11pt;margin-top:8px;">
        Lưu ý: Nếu thí sinh giải bằng phương pháp khác mà kết quả vẫn đúng so với đáp án thì vẫn chấm điểm tối đa.
      </div>
      <div class="exam-footer-bar">
        <span>Đáp án &amp; Hướng dẫn chấm</span>
        <span>Trang 1/1</span>
      </div>
    </div>`;
  }

  function paginateA4Preview(container) {
    if (!container) return;
    if (container.querySelector('.a4-pages-stack')) return;
    const paper = container.querySelector('.a4-paper');
    if (!paper || !paper.parentNode) return;

    const footerLeft = paper.getAttribute('data-footer-left') || 'Mã đề GỐC';
    const isAnsKey = paper.classList.contains('ans-key-paper');
    const oldFooter = paper.querySelector('.exam-footer-bar');
    if (oldFooter) oldFooter.remove();

    const rawChildren = Array.from(paper.children).filter(el => el.tagName !== 'STYLE' && el.tagName !== 'SCRIPT');
    if (rawChildren.length === 0) return;

    const maxBodyH = 915;
    const measureH = (el) => {
      const rect = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      return rect.height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
    };
    const heights = rawChildren.map(measureH);

    const pages = [];
    let curPage = [];
    let curH = 0;

    for (let i = 0; i < rawChildren.length; i++) {
      const el = rawChildren[i];
      const h = heights[i];
      const isSectionHead = el.classList.contains('exam-section-title');
      if (isSectionHead && i + 1 < rawChildren.length) {
        const nextPreviewH = Math.min(heights[i + 1] || 0, 140);
        if (curH > 0 && curH + h + nextPreviewH > maxBodyH) {
          pages.push(curPage);
          curPage = [el];
          curH = h;
          continue;
        }
      }
      if (curH > 0 && curH + h > maxBodyH) {
        pages.push(curPage);
        curPage = [el];
        curH = h;
      } else {
        curPage.push(el);
        curH += h;
      }
    }
    if (curPage.length > 0) pages.push(curPage);
    if (pages.length === 0) return;

    const totalPages = pages.length;
    lastMeasuredExamPages = isAnsKey ? null : totalPages;
    const pageCountSpan = paper.querySelector('.exam-page-count');
    if (pageCountSpan) {
      pageCountSpan.textContent = String(totalPages).padStart(2, '0');
    }

    const stack = document.createElement('div');
    stack.className = 'a4-pages-stack';

    pages.forEach((nodes, idx) => {
      const pageEl = document.createElement('div');
      pageEl.className = `a4-paper a4-page${isAnsKey ? ' ans-key-paper' : ''}`;
      const bodyEl = document.createElement('div');
      bodyEl.className = 'a4-page-body';
      nodes.forEach((n, ni) => {
        if (idx > 0 && ni === 0) n.style.marginTop = '0';
        bodyEl.appendChild(n);
      });
      const ftr = document.createElement('div');
      ftr.className = 'exam-footer-bar';
      const leftSpan = document.createElement('span');
      leftSpan.textContent = footerLeft;
      const rightSpan = document.createElement('span');
      rightSpan.textContent = `Trang ${idx + 1}/${totalPages}`;
      ftr.appendChild(leftSpan);
      ftr.appendChild(rightSpan);

      pageEl.appendChild(bodyEl);
      pageEl.appendChild(ftr);
      stack.appendChild(pageEl);
    });

    paper.parentNode.replaceChild(stack, paper);
  }

  function syncPrintFooterStyle(leftText) {
    if (typeof document === 'undefined' || !document.head) return;
    let styleEl = document.getElementById('examPrintFooterStyle');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'examPrintFooterStyle';
      document.head.appendChild(styleEl);
    }
    const safeLeft = String(leftText || '')
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/[\r\n]+/g, ' ');
    styleEl.textContent = `
@media print {
  @page {
    @bottom-left {
      content: "${safeLeft}";
      font-family: "Times New Roman", Times, serif;
      font-size: 11pt;
      color: #595959;
      border-top: 1px solid #595959;
      padding-top: 4px;
      width: 50%;
      text-align: left;
      vertical-align: top;
    }
    @bottom-right {
      content: "Trang " counter(page) "/" counter(pages);
      font-family: "Times New Roman", Times, serif;
      font-size: 11pt;
      color: #595959;
      border-top: 1px solid #595959;
      padding-top: 4px;
      width: 50%;
      text-align: right;
      vertical-align: top;
    }
  }
}`;
  }

  function openManualPickModal(profile, type, slotIdx, onPicked, examSet) {
    const setKey = (ExamApp.Mixer && ExamApp.Mixer.normalizeExamSet) ? ExamApp.Mixer.normalizeExamSet(examSet || activeExamSet) : 'official';
    const setTitle = setKey === 'backup' ? 'Đề gốc DỰ PHÒNG' : 'Đề gốc CHÍNH THỨC';
    const bank = ExamApp.Store.getState().questionBank;
    const reqs = ExamApp.Mixer.getMatrixRequirements(profile);
    const slotReq = (reqs && reqs[type] && reqs[type][slotIdx]) || null;
    const levelNames = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' };
    const typeNames = { mcq: 'Nhiều lựa chọn', tf: 'Đúng – Sai', short: 'Trả lời ngắn', essay: 'Tự luận' };
    const esc = ExamApp.MathRenderer.escapeHtml;

    const assigned = ExamApp.Mixer.getAssignedObj(profile, setKey);
    const curQid = (assigned[type] || [])[slotIdx] || null;
    const curQ = curQid ? ExamApp.Store.getQuestionById(curQid) : null;
    const usedElsewhere = new Set();
    ['mcq', 'tf', 'short', 'essay'].forEach(t => {
      (assigned[t] || []).forEach((id, i) => {
        if (id && !(t === type && i === slotIdx)) usedElsewhere.add(id);
      });
    });
    // Tránh chọn trùng câu đã sử dụng ở đề gốc còn lại (Chính thức <-> Dự phòng)
    ExamApp.Mixer.getOtherAssignedIdSet(profile, setKey).forEach(id => usedElsewhere.add(id));

    const allowedUnitIds = slotReq
      ? (type === 'tf' ? Array.from(slotReq.unitIds || []) : [slotReq.unitId].filter(Boolean))
      : [];
    const reqUnitName = slotReq
      ? (type === 'tf' ? (Array.from(slotReq.unitNames || []).join(' · ') || 'Theo Ma trận') : (slotReq.unitName || ''))
      : 'Theo Ma trận hiện tại';
    const reqLevel = slotReq
      ? (type === 'tf' ? ((slotReq.items && slotReq.items[0] && slotReq.items[0].level) || 'hieu') : (slotReq.level || 'hieu'))
      : 'hieu';
    const reqComp = slotReq
      ? (type === 'tf' ? ((slotReq.items && slotReq.items[0] && slotReq.items[0].competency) || ExamApp.Presets.getDefaultCompCode(profile.meta.subject)) : (slotReq.competency || ExamApp.Presets.getDefaultCompCode(profile.meta.subject)))
      : ExamApp.Presets.getDefaultCompCode(profile.meta.subject);

    const pool = bank.filter(q => {
      if (q.subject !== profile.meta.subject || Number(q.grade) !== Number(profile.meta.grade) || q.type !== type) return false;
      if (usedElsewhere.has(q.id) || q.id === curQid) return false;
      if (allowedUnitIds.length > 0 && !allowedUnitIds.includes(q.unitId)) return false;
      if (type !== 'tf' && slotReq && slotReq.level && q.level !== slotReq.level) return false;
      return true;
    });

    const reqBannerHtml = `
      <div style="padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;margin-bottom:10px;font-size:12.5px;line-height:1.45;">
        <strong style="color:#1e3a8a;">📌 Yêu cầu Ma trận – Đặc tả tại Vị trí #${slotIdx + 1} (giữ nguyên không thay đổi):</strong>
        <div style="margin-top:4px;color:#1e293b;">
          • <strong>Dạng câu:</strong> ${esc(typeNames[type] || type)} &nbsp;|&nbsp;
          <strong>Mức độ:</strong> ${type === 'tf' && slotReq && slotReq.items ? esc(slotReq.items.map(it => `${it.label}: ${levelNames[it.level] || it.level}`).join(', ')) : esc(levelNames[reqLevel] || reqLevel)} &nbsp;|&nbsp;
          <strong>Năng lực:</strong> ${esc(reqComp)}
        </div>
        <div style="color:#1e293b;">• <strong>Đơn vị kiến thức:</strong> ${esc(reqUnitName)}</div>
      </div>
      ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('swapSlotAiBar') : ''}
    `;

    const poolListHtml = pool.length === 0
      ? `<div style="padding:14px;background:#fffbeb;border:1px solid #fcd34d;border-radius:6px;font-size:13px;color:#92400e;">
          <strong>Chưa có câu hỏi thay thế phù hợp trong Ngân hàng</strong> (khớp đúng đơn vị kiến thức và mức độ theo Ma trận – Đặc tả mà chưa dùng ở vị trí khác).
          <div class="u-mt-6">Thầy hãy bấm nút <strong>✨ AI sinh câu hỏi mới khớp đúng Ma trận – Đặc tả</strong> hoặc <strong>Bỏ trống vị trí này</strong> để dùng chức năng <em>AI sinh câu hỏi còn thiếu</em>.</div>
        </div>`
      : pool.map(q => `
          <div style="border:1px solid #cbd5e1;border-radius:6px;padding:10px;margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
              <span>
                <span class="badge badge-${q.level}">${esc(levelNames[q.level] || q.level)}</span>
                <span class="badge badge-comp">${esc(q.competency)}</span>
              </span>
              <button type="button" class="btn btn-xs btn-primary btn-pick-one" data-qid="${esc(q.id)}">Chọn câu này</button>
            </div>
            <div style="font-size:13px;">${ExamApp.MathRenderer.renderRichContent(q.content)}</div>
          </div>
        `).join('');

    const html = `${reqBannerHtml}<div id="swapSlotListWrap">${poolListHtml}</div>`;
    const footer = `
      ${curQid ? '<button type="button" class="btn btn-outline btn-sm" id="btnClearSingleSlot">Bỏ trống vị trí này</button>' : ''}
      <button type="button" class="btn btn-warning btn-sm" id="btnAiGenSingleSlot">✨ AI sinh câu hỏi mới khớp đúng Ma trận – Đặc tả</button>
      <button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Đóng</button>
    `;

    ExamApp.App.openModal(`Chọn lại câu hỏi đúng Ma trận – Đặc tả (${setTitle} · Vị trí #${slotIdx + 1})`, html, footer, (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'swapSlotAiBar');
      }
      modal.querySelectorAll('.btn-pick-one').forEach(btn => {
        btn.addEventListener('click', () => {
          const pickedId = btn.getAttribute('data-qid');
          const pickedQ = pickedId ? ExamApp.Store.getQuestionById(pickedId) : null;
          const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, setKey);
          targetAssigned[type][slotIdx] = pickedId;
          ExamApp.Mixer.setAssignedObj(profile, setKey, targetAssigned);
          if (setKey === 'official' && typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
            ExamApp.Store.syncSpecWithMatrixAndExam(profile, { prioritizeQuestion: pickedQ });
          }
          ExamApp.Mixer.setVariantsArr(profile, setKey, []);
          ExamApp.Store.save();
          ExamApp.App.closeModal();
          onPicked();
        });
      });

      const clearBtn = modal.querySelector('#btnClearSingleSlot');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, setKey);
          targetAssigned[type][slotIdx] = null;
          ExamApp.Mixer.setAssignedObj(profile, setKey, targetAssigned);
          ExamApp.Mixer.setVariantsArr(profile, setKey, []);
          ExamApp.Store.save();
          ExamApp.App.closeModal();
          ExamApp.App.showToast('Đã bỏ trống vị trí này (thầy có thể bấm "AI sinh câu hỏi còn thiếu").', 'info');
          onPicked();
        });
      }

      const aiBtn = modal.querySelector('#btnAiGenSingleSlot');
      if (aiBtn) {
        aiBtn.addEventListener('click', async () => {
          if (ExamApp.GeminiAI && !ExamApp.GeminiAI.hasValidSharedKey()) {
            ExamApp.App.showToast('Tính năng AI chưa được cấu hình — vui lòng mở tab ⚙️ Tài khoản & Cài đặt để thiết lập.', 'warn');
            return;
          }
          if (!allowedUnitIds[0]) {
            ExamApp.App.showToast('Vị trí này chưa có đơn vị kiến thức trong Ma trận.', 'warn');
            return;
          }
          aiBtn.disabled = true;
          aiBtn.textContent = 'AI đang sinh câu hỏi đúng Ma trận...';
          try {
            const slotSpec = {
              type,
              slotIdx,
              unitId: allowedUnitIds[0],
              chapterId: slotReq ? (type === 'tf' ? Array.from(slotReq.chapterIds || [])[0] : slotReq.chapterId) : '',
              unitName: reqUnitName,
              level: reqLevel,
              competency: reqComp,
              tfLevels: type === 'tf' && slotReq && slotReq.items ? slotReq.items.map(i => i.level) : undefined,
              avoidContent: curQ ? curQ.content : ''
            };
            const generated = await ExamApp.GeminiAI.generateQuestionsForGaps(profile, [slotSpec]);
            if (!Array.isArray(generated) || generated.length === 0) {
              throw new Error('AI chưa trả về câu hỏi hợp lệ. Vui lòng thử lại.');
            }
            const cleanQ = alignQuestionWithSlotSpec(
              Object.assign({ sourceFile: 'AI_khop_ma_tran' }, generated[0]),
              Object.assign({ type }, slotSpec),
              profile
            );
            const [savedQ] = persistExamQuestionsToBank([cleanQ]);
            const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, setKey);
            targetAssigned[type][slotIdx] = savedQ.id;
            ExamApp.Mixer.setAssignedObj(profile, setKey, targetAssigned);
            if (setKey === 'official' && typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
              ExamApp.Store.syncSpecWithMatrixAndExam(profile, { prioritizeQuestion: savedQ });
            }
            ExamApp.Mixer.setVariantsArr(profile, setKey, []);
            ExamApp.Store.save();
            ExamApp.App.closeModal();
            ExamApp.App.showToast('AI đã sinh câu hỏi mới khớp đúng Ma trận – Đặc tả, thay vào đề & cập nhật Ngân hàng!', 'success');
            onPicked();
          } catch (err) {
            ExamApp.App.showToast(err.message, 'error');
            aiBtn.disabled = false;
            aiBtn.textContent = '✨ AI sinh câu hỏi mới khớp đúng Ma trận – Đặc tả';
          }
        });
      }
    });
  }

  function render(container) {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    const bank = ExamApp.Store.getState().questionBank;
    const allProfiles = ExamApp.Store.getState().profiles || [];
    const stats = ExamApp.Store.computeMatrixStats(profile);
    const fmt = ExamApp.Store.formatVnNum;
    const esc = ExamApp.MathRenderer.escapeHtml;

    const assigned = ExamApp.Mixer.getAssignedObj(profile, activeExamSet);
    const needMcq = stats.counters.mcq;
    const needTf = stats.tfQuestionCount;
    const needShort = stats.counters.short;
    const needEssay = stats.counters.essay;
    const totalNeed = needMcq + needTf + needShort + needEssay;

    const officialOrigData = ExamApp.Mixer.resolveOriginalExamData(profile, bank, 'official');
    const backupOrigData = ExamApp.Mixer.resolveOriginalExamData(profile, bank, 'backup');
    const officialVariants = ExamApp.Mixer.getVariantsArr(profile, 'official');
    const backupVariants = ExamApp.Mixer.getVariantsArr(profile, 'backup');
    const officialCount = officialOrigData.mcq.length + officialOrigData.tf.length + officialOrigData.short.length + officialOrigData.essay.length;
    const backupCount = backupOrigData.mcq.length + backupOrigData.tf.length + backupOrigData.short.length + backupOrigData.essay.length;
    const overlapIds = ExamApp.Mixer.getSetOverlapIds(profile);

    const origData = activeExamSet === 'backup' ? backupOrigData : officialOrigData;
    const mixOrigData = mixExamSet === 'backup' ? backupOrigData : officialOrigData;
    const mixVariants = mixExamSet === 'backup' ? backupVariants : officialVariants;
    const variants = officialVariants;
    const otherProfiles = allProfiles.filter(p => p.id !== profile.id);
    const audit = ExamApp.Store.auditProfile(profile, bank);
    const hasAuditIssues = audit.findings.some(f => f.level === 'warn' || f.level === 'error');
    const legalDocs = (ExamApp.Presets && ExamApp.Presets.CT2018_LEGAL_DOCS) || [];

    const SETUP_AUDIT_CATS = new Set(['Thời lượng làm bài', 'Cấu trúc TN – TL', 'Mức độ nhận thức', 'Khớp cấu trúc Tab 1']);
    const MATRIX_AUDIT_CATS = new Set(['Thang điểm', 'Ma trận', 'Phân bổ chủ đề', 'Đúng – Sai', 'Đúng – Sai (Phản biện)']);
    const auditHtml = audit.findings.map(f => {
      const label = f.level === 'ok' ? 'Đạt' : (f.level === 'warn' ? 'Lưu ý' : 'Cần sửa');
      const legalTag = f.legalRef ? ` <span class="audit-legal-badge">${esc(f.legalRef)}</span>` : '';
      let fixBtn = '';
      if (f.level === 'warn' || f.level === 'error') {
        if (SETUP_AUDIT_CATS.has(f.category)) {
          fixBtn = ` <button type="button" class="btn btn-xs btn-outline btn-jump-tab-from-audit" data-target-tab="setup" style="margin-left:8px;" title="AI không tự thay đổi Thiết lập ban đầu; thầy/cô mở Tab 1 nếu muốn chỉnh thủ công">⚙️ Tự chỉnh ở Tab 1</button>`;
        } else if (MATRIX_AUDIT_CATS.has(f.category)) {
          fixBtn = ` <button type="button" class="btn btn-xs btn-outline btn-jump-tab-from-audit" data-target-tab="matrix" style="margin-left:8px;" title="AI không tự thay đổi Ma trận đã cài đặt; thầy/cô mở Tab 2 nếu muốn chỉnh thủ công">📊 Tự chỉnh ở Tab 2</button>`;
        } else {
          fixBtn = ` <button type="button" class="btn btn-xs btn-soft btn-ai-fix-one" style="margin-left:8px;" title="Chỉ điều chỉnh câu hỏi, Đề trộn & YCCĐ cho khớp Ma trận ban đầu">✨ AI điều chỉnh câu hỏi</button>`;
        }
      }
      return `<div class="audit-item ${f.level}">
        <div style="flex:1;">
          <strong>[${label}] ${esc(f.category)}:</strong>${legalTag}
          <span>${esc(f.message)}</span>
        </div>${fixBtn}
      </div>`;
    }).join('');

    const legalDocsHtml = legalDocs.length > 0 ? `
      <details class="legal-ref-panel">
        <summary>📜 Căn cứ pháp lí Chương trình GDPT 2018 &amp; Công văn kiểm tra, đánh giá đã đối chiếu (${legalDocs.length} văn bản)</summary>
        <ul class="legal-ref-list">
          ${legalDocs.map(d => `<li><strong>${esc(d.code)}</strong> <em>(${esc(d.date)})</em> — ${esc(d.title)}: <span class="u-muted">${esc(d.scope)}</span></li>`).join('')}
        </ul>
      </details>
    ` : '';

    const variantCheckHtml = (audit.variantReport && audit.variantReport.length > 0) ? `
      <div style="margin-top:12px;">
        <strong style="display:block;font-size:13px;color:#0f294a;margin-bottom:6px;">Đối chiếu chi tiết Đề gốc – Đề trộn – Đáp án sau trộn (${audit.variantReport.length} mã đề):</strong>
        <div class="table-scroll">
          <table class="cv-table" style="min-width:580px;">
            <thead>
              <tr>
                <th>Mã đề</th>
                <th>Phần I (NLC)</th>
                <th>Phần II (Đ/S)</th>
                <th>Phần III (TLN)</th>
                <th>Phần IV (TL)</th>
                <th>Kết luận</th>
              </tr>
            </thead>
            <tbody>
              ${audit.variantReport.map(vr => `
                <tr>
                  <td class="u-center-bold">${esc(vr.code)}</td>
                  <td style="text-align:center;color:${vr.mcqOk ? '#15803d' : '#b91c1c'};">${vr.mcqOk ? '✓ Khớp' : '✗ Lệch'}</td>
                  <td style="text-align:center;color:${vr.tfOk ? '#15803d' : '#b91c1c'};">${vr.tfOk ? '✓ Khớp' : '✗ Lệch'}</td>
                  <td style="text-align:center;color:${vr.shortOk ? '#15803d' : '#b91c1c'};">${vr.shortOk ? '✓ Khớp' : '✗ Lệch'}</td>
                  <td style="text-align:center;color:${vr.essayOk ? '#15803d' : '#b91c1c'};">${vr.essayOk ? '✓ Khớp' : '✗ Lệch'}</td>
                  <td style="text-align:center;font-weight:700;color:${vr.ok ? '#15803d' : '#b91c1c'};">${vr.ok ? 'Chính xác' : esc(vr.issues[0] || 'Cần trộn lại')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : '';

    let targetProfile = profile;
    let targetData = officialOrigData;
    let targetVariants = officialVariants;
    let targetExamSet = 'official';
    let previewHtml = '';
    let previewHeading = `4. Xem trước bản in A4 – Đang xem: Đề GỐC CHÍNH THỨC`;

    if (previewMode.startsWith('PROFILE::')) {
      const pid = previewMode.slice('PROFILE::'.length);
      const found = otherProfiles.find(p => p.id === pid);
      if (found) {
        targetProfile = found;
        targetData = ExamApp.Mixer.resolveOriginalExamData(found, bank, 'official');
        targetVariants = ExamApp.Mixer.getVariantsArr(found, 'official');
        const subjLbl = ExamApp.Presets.getSubjectName(found.meta.subject);
        previewHeading = `4. Xem trước bản in A4 – Đề GỐC: ${subjLbl} Lớp ${found.meta.grade} (${found.meta.examType})`;
        previewHtml = renderExamPaperHtml(found, targetData, { withSolutions: false });
      } else {
        previewMode = 'GỐC';
        previewHtml = renderExamPaperHtml(profile, officialOrigData, { withSolutions: false });
      }
    } else if (previewMode === 'GỐC_SOL') {
      targetData = officialOrigData;
      targetVariants = officialVariants;
      targetExamSet = 'official';
      previewHeading = '4. Xem trước bản in A4 – Đề GỐC CHÍNH THỨC (kèm đáp án & lời giải chi tiết)';
      previewHtml = renderExamPaperHtml(profile, officialOrigData, { withSolutions: true });
    } else if (previewMode === 'ANSWER_KEY') {
      targetData = officialOrigData;
      targetVariants = officialVariants;
      targetExamSet = 'official';
      const keyList = officialVariants.length > 0 ? officialVariants : [officialOrigData];
      previewHeading = `4. Xem trước bản in A4 – Đáp án ĐỀ CHÍNH THỨC (${officialVariants.length > 0 ? officialVariants.length + ' mã đề' : 'Đề GỐC'})`;
      previewHtml = renderAnswerKeyPaperHtml(profile, keyList);
    } else if (previewMode === 'GỐC') {
      targetData = officialOrigData;
      targetVariants = officialVariants;
      targetExamSet = 'official';
      previewHeading = '4. Xem trước bản in A4 – Đang xem: Đề GỐC CHÍNH THỨC (không đáp án)';
      previewHtml = renderExamPaperHtml(profile, officialOrigData, { withSolutions: false });
    } else if (previewMode === 'BACKUP_GỐC') {
      targetData = backupOrigData;
      targetVariants = backupVariants;
      targetExamSet = 'backup';
      previewHeading = '4. Xem trước bản in A4 – Đang xem: Đề GỐC DỰ PHÒNG (không đáp án)';
      previewHtml = renderExamPaperHtml(profile, backupOrigData, { withSolutions: false, examSet: 'backup' });
    } else if (previewMode === 'BACKUP_GỐC_SOL') {
      targetData = backupOrigData;
      targetVariants = backupVariants;
      targetExamSet = 'backup';
      previewHeading = '4. Xem trước bản in A4 – Đề GỐC DỰ PHÒNG (kèm đáp án & lời giải chi tiết)';
      previewHtml = renderExamPaperHtml(profile, backupOrigData, { withSolutions: true, examSet: 'backup' });
    } else if (previewMode === 'BACKUP_ANSWER_KEY') {
      targetData = backupOrigData;
      targetVariants = backupVariants;
      targetExamSet = 'backup';
      const keyList = backupVariants.length > 0 ? backupVariants : [backupOrigData];
      previewHeading = `4. Xem trước bản in A4 – Đáp án ĐỀ DỰ PHÒNG (${backupVariants.length > 0 ? backupVariants.length + ' mã đề' : 'Đề GỐC Dự phòng'})`;
      previewHtml = renderAnswerKeyPaperHtml(profile, keyList);
    } else if (previewMode.startsWith('BACKUP::')) {
      const bCode = previewMode.slice('BACKUP::'.length);
      const foundVar = backupVariants.find(v => v.code === bCode);
      if (foundVar) {
        targetData = Object.assign({ examSet: 'backup' }, foundVar);
        targetVariants = backupVariants;
        targetExamSet = 'backup';
        previewHeading = `4. Xem trước bản in A4 – ĐỀ DỰ PHÒNG · Mã đề ${foundVar.code} (không đáp án)`;
        previewHtml = renderExamPaperHtml(profile, targetData, { withSolutions: false, examSet: 'backup' });
      } else {
        previewMode = 'BACKUP_GỐC';
        targetData = backupOrigData;
        targetVariants = backupVariants;
        targetExamSet = 'backup';
        previewHtml = renderExamPaperHtml(profile, backupOrigData, { withSolutions: false, examSet: 'backup' });
      }
    } else {
      const cleanCode = previewMode.startsWith('OFFICIAL::') ? previewMode.slice('OFFICIAL::'.length) : previewMode;
      const foundVar = officialVariants.find(v => v.code === cleanCode);
      if (foundVar) {
        targetData = Object.assign({ examSet: 'official' }, foundVar);
        targetVariants = officialVariants;
        targetExamSet = 'official';
        previewHeading = `4. Xem trước bản in A4 – ĐỀ CHÍNH THỨC · Mã đề ${foundVar.code} (không đáp án)`;
        previewHtml = renderExamPaperHtml(profile, targetData, { withSolutions: false, examSet: 'official' });
      } else {
        previewMode = 'GỐC';
        targetData = officialOrigData;
        targetVariants = officialVariants;
        targetExamSet = 'official';
        previewHtml = renderExamPaperHtml(profile, officialOrigData, { withSolutions: false });
      }
    }

    syncPrintFooterStyle(
      (previewMode === 'ANSWER_KEY' || previewMode === 'BACKUP_ANSWER_KEY')
        ? (targetExamSet === 'backup' ? 'Đáp án & Hướng dẫn chấm (Dự phòng)' : 'Đáp án & Hướng dẫn chấm')
        : `Mã đề ${(targetData && targetData.code) || 'GỐC'}`
    );

    const renderSlotVisual = (q) => {
      const style = 'max-height:160px;max-width:100%;height:auto;';
      let inner = '';
      const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
        ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
        : (q && q.svg || '');
      if (safeSvg && ExamApp.CloudBank && typeof ExamApp.CloudBank.svgToSafeImgHtml === 'function') {
        inner = ExamApp.CloudBank.svgToSafeImgHtml(safeSvg, style);
      } else if (q && q.imageDataUrl) {
        const u = String(q.imageDataUrl).trim();
        if (u.length >= 40 && u.length <= 150000 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(u)) {
          inner = `<img src="${u}" alt="Hình minh họa" style="${style}" />`;
        }
      }
      return inner ? `<div class="svg-holder${(safeSvg && safeSvg.includes('data-kind="bbt"')) ? ' bbt-holder' : ''}">${inner}</div>` : '';
    };

    const buildSlotList = (type, needCount) => {
      const renderRich = ExamApp.MathRenderer.renderRichContent;
      const matrixReqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
        ? ExamApp.Mixer.getMatrixRequirements(profile)
        : { mcq: [], tf: [], short: [], essay: [] };
      const lvLabelMap = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' };
      const formatSlotSpecLabel = (slotReq) => {
        if (!slotReq) return '';
        if (type === 'tf') {
          const uNames = Array.from(slotReq.unitNames || []).join(' · ') || 'Đơn vị KT';
          const cMap = { biet: 0, hieu: 0, vd: 0 };
          (slotReq.tfLevels || []).forEach(lv => { if (cMap[lv] !== undefined) cMap[lv]++; });
          const lvParts = [];
          if (cMap.biet) lvParts.push(`${cMap.biet}B`);
          if (cMap.hieu) lvParts.push(`${cMap.hieu}H`);
          if (cMap.vd) lvParts.push(`${cMap.vd}VD`);
          const compStr = (slotReq.tfCompetencies || []).length > 0 ? ` · ${slotReq.tfCompetencies.join('/')}` : '';
          return `${uNames} · ${lvParts.join('–') || '4 ý'}${compStr}`;
        }
        const compStr = slotReq.competency ? ` · ${slotReq.competency}` : '';
        return `${slotReq.unitName || 'Bài học'} · ${lvLabelMap[slotReq.level] || slotReq.level}${compStr}`;
      };

      const detectErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
        ? ExamApp.MathRenderer.detectQuestionLatexErrors
        : () => [];

      const list = [];
      for (let i = 0; i < needCount; i++) {
        const slotReq = (matrixReqs[type] || [])[i] || null;
        const specDesc = formatSlotSpecLabel(slotReq);
        const qid = (assigned[type] || [])[i];
        const q = qid ? ExamApp.Store.getQuestionById(qid) : null;
        if (!q) {
          list.push(`<div class="exam-slot-card missing">
            <div class="exam-slot-head">
              <div>
                <strong>Câu ${i + 1}.</strong> <em style="color:#b91c1c;">Chưa có câu khớp [${esc(specDesc || 'Ma trận')}] trong Ngân hàng</em>
              </div>
              <div class="btn-group" style="flex-shrink:0;">
                <button class="btn btn-xs btn-primary btn-slot-create" data-type="${type}" data-idx="${i}" title="Soạn trực tiếp câu hỏi mới vào vị trí này">+ Soạn câu</button>
                <button class="btn btn-xs btn-outline btn-slot-pick" data-type="${type}" data-idx="${i}">Chọn lại</button>
              </div>
            </div>
          </div>`);
          continue;
        }
        const latexErrs = detectErrs(q);
        const formulaErrBadge = latexErrs.length > 0
          ? `<span style="padding:1px 6px;border-radius:4px;font-weight:700;background:#fef2f2;color:#dc2626;border:1px solid #fca5a5;" title="${esc(latexErrs.map(e => `${e.field}: ${e.message}`).join(' | '))}">⚠️ Lỗi công thức (${latexErrs.length})</span>`
          : '';
        let matchBadgeHtml = '';
        let isMismatchedSlot = false;
        if (slotReq) {
          const isUnitLvOk = isSlotMatchingMatrix(q, slotReq, type);
          isMismatchedSlot = !isUnitLvOk;
          const isCompOk = type === 'tf'
            ? ((slotReq.tfCompetencies || []).length === 0 || slotReq.tfCompetencies.includes(q.competency))
            : (!slotReq.competency || q.competency === slotReq.competency);
          const badgeTxt = isUnitLvOk
            ? (isCompOk ? '✓ Khớp Ma trận – Đặc tả' : `✓ Khớp Bài·Mức (NL câu: ${esc(q.competency || '')})`)
            : '⚠️ Lệch Ma trận – Đặc tả';
          const badgeStyle = isUnitLvOk
            ? 'background:#dcfce7;color:#166534;border:1px solid #86efac;'
            : 'background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;';
          matchBadgeHtml = `<div style="margin:2px 0 4px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11.5px;">
            <span class="u-muted">📚 ${esc(specDesc)}</span>
            <span style="padding:1px 6px;border-radius:4px;font-weight:600;${badgeStyle}">${badgeTxt}</span>
            ${formulaErrBadge}
          </div>`;
        } else if (formulaErrBadge) {
          matchBadgeHtml = `<div style="margin:2px 0 4px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:11.5px;">${formulaErrBadge}</div>`;
        }
        let bodyExtra = '';
        if (type === 'mcq' && Array.isArray(q.options)) {
          bodyExtra = `<div class="exam-slot-opts">
            ${['A', 'B', 'C', 'D'].map((ltr, oi) => `<div><strong>${ltr}.</strong> ${renderRich(cleanOptText(q.options[oi] || ''))}</div>`).join('')}
          </div>`;
        } else if (type === 'tf' && Array.isArray(q.tfItems)) {
          bodyExtra = `<div class="exam-slot-tf">
            ${q.tfItems.map((it, ii) => `<div><strong>${String.fromCharCode(97 + ii)})</strong> ${renderRich(cleanTfText(it.text || ''))}</div>`).join('')}
          </div>`;
        }
        const solExtra = showSolutionsInSlots ? renderQuestionSolutionHtml(q, type, profile.meta, renderRich, esc, fmt) : '';
        list.push(`<div class="exam-slot-card">
          <div class="exam-slot-head">
            <div class="exam-slot-stem">
              ${matchBadgeHtml}
              <div><strong>Câu ${i + 1}.</strong> ${renderRich(q.content)}</div>
            </div>
            <div class="btn-group" style="flex-shrink:0;">
              ${isMismatchedSlot ? `<button class="btn btn-xs btn-warning btn-slot-ai-fix" data-type="${type}" data-idx="${i}">✨ AI sửa khớp Ma trận</button>` : ''}
              <button class="btn btn-xs btn-primary btn-slot-edit" data-type="${type}" data-idx="${i}" title="Chỉnh sửa trực tiếp nội dung, công thức LaTeX, đáp án và lời giải câu hỏi này">✏️ Sửa câu</button>
              <button class="btn btn-xs btn-soft btn-slot-copy" data-type="${type}" data-idx="${i}">📋 Copy</button>
              <button class="btn btn-xs btn-outline btn-slot-pick" data-type="${type}" data-idx="${i}">Chọn lại</button>
            </div>
          </div>
          ${renderSlotVisual(q)}
          ${bodyExtra}
          ${solExtra}
        </div>`);
      }
      return list.join('') || '<div style="font-size:12px;color:#64748b;">Không yêu cầu phần này trong Ma trận.</div>';
    };

    const origPartRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(origData)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    const slotPartRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans({ mcq: needMcq, tf: needTf, short: needShort, essay: needEssay })
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };

    const mixPartRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
      ? ExamApp.Presets.getActivePartRomans(mixOrigData)
      : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
    const mixSetLabel = mixExamSet === 'backup' ? 'ĐỀ DỰ PHÒNG' : 'ĐỀ CHÍNH THỨC';
    const activeSetLabel = activeExamSet === 'backup' ? 'ĐỀ DỰ PHÒNG' : 'ĐỀ CHÍNH THỨC';

    // Bảng đáp án tổng hợp của các mã đề thuộc bộ đang chọn trộn
    const answerMatrixHtml = mixVariants.length > 0 ? `
      <div style="margin-top:14px;">
        <h4 style="margin:0 0 8px;color:#0f294a;">Bảng đáp án tổng hợp – ${mixSetLabel} (${mixVariants.length} mã đề đã trộn)</h4>
        <div class="table-scroll">
          <table class="cv-table" style="min-width:600px;">
            <thead>
              <tr>
                <th>Phần / Câu</th>
                ${mixVariants.map(v => `<th>Mã đề ${esc(v.code)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${Array.from({ length: mixOrigData.mcq.length }, (_, i) => `<tr>
                <td class="u-center-bold">${mixPartRom.mcq || 'I'} – Câu ${i + 1}</td>
                ${mixVariants.map(v => `<td class="u-center-bold">${esc((v.mcq[i] && v.mcq[i].answer) || '')}</td>`).join('')}
              </tr>`).join('')}
              ${Array.from({ length: mixOrigData.tf.length }, (_, i) => `<tr>
                <td class="u-center-bold">${mixPartRom.tf || 'II'} – Câu ${i + 1}</td>
                ${mixVariants.map(v => {
                  const q = v.tf[i];
                  const txt = q ? (q.tfItems || []).map(it => (it.correct ? 'Đ' : 'S')).join('') : '';
                  return `<td class="u-center-bold">${esc(txt)}</td>`;
                }).join('')}
              </tr>`).join('')}
              ${Array.from({ length: mixOrigData.short.length }, (_, i) => `<tr>
                <td class="u-center-bold">${mixPartRom.short || 'III'} – Câu ${i + 1}</td>
                ${mixVariants.map(v => `<td class="u-center-bold">${formatShortAnswerHtml(v.short[i] && v.short[i].answer)}</td>`).join('')}
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : '';

    const wordFormulaMode = (ExamApp.Store.getState().settings && ExamApp.Store.getState().settings.wordFormulaMode) || 'omml';

    const overlapBannerHtml = (officialCount > 0 && backupCount > 0)
      ? (overlapIds.length === 0
        ? `<span style="display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:#15803d;background:#dcfce7;border:1px solid #86efac;border-radius:999px;padding:3px 10px;">✓ 2 Đề gốc dùng chung Ma trận – Đặc tả · 0 câu trùng nhau</span>`
        : `<span style="display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:#b45309;background:#fef3c7;border:1px solid #fcd34d;border-radius:999px;padding:3px 10px;">⚠️ Đang trùng ${overlapIds.length} câu giữa Đề Chính thức &amp; Dự phòng</span>`)
      : `<span style="font-size:12px;color:#475569;">Hai Đề gốc (Chính thức &amp; Dự phòng) dùng chung 100% Ma trận – Đặc tả của hồ sơ này và được phép trộn mã đề riêng biệt.</span>`;

    const cm = profile._cloudMeta || null;
    const cloudRevBannerHtml = cm && cm.reviewStatus ? (() => {
      const st = cm.reviewStatus;
      const bg = st === 'approved' ? '#f0fdf4;border:1px solid #86efac;color:#166534;'
        : (st === 'needs_revision' ? '#fff7ed;border:1px solid #fdba74;color:#9a3412;'
          : (st === 'pending_review' ? '#eff6ff;border:1px solid #93c5fd;color:#1e40af;' : '#f8fafc;border:1px solid #cbd5e1;color:#334155;'));
      const txt = st === 'approved' ? '✅ Tổ trưởng đã duyệt chốt in'
        : (st === 'needs_revision' ? '✏️ Tổ trưởng yêu cầu chỉnh sửa'
          : (st === 'pending_review' ? '⏳ Đã gửi Tổ trưởng chờ duyệt' : '☁️ Bản nháp đã đồng bộ Đám mây'));
      return `<div style="margin-top:8px;padding:7px 10px;border-radius:8px;font-size:12px;${bg}">
        <strong>${txt}</strong>${cm.reviewedBy ? ` (${esc(cm.reviewedBy)})` : ''}${cm.reviewNote ? ` · 💬 ${esc(cm.reviewNote)}` : ''}
      </div>`;
    })() : '';

    const regModeTab4 = (ExamApp.Presets && ExamApp.Presets.getRegulationMode) ? ExamApp.Presets.getRegulationMode(profile.meta) : (profile.meta && profile.meta.regulationMode === 'cv7991' ? 'cv7991' : 'school_custom');
    const isSchoolCustomTab4 = regModeTab4 === 'school_custom';

    container.innerHTML = `
      <div class="card no-print" id="examDualSetBar" style="padding:14px 16px;margin-bottom:14px;background:linear-gradient(135deg,#f8fafc 0%,#eff6ff 100%);border:1px solid #bfdbfe;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div class="u-flex-wrap">
            <button type="button" class="btn btn-outline btn-sm" id="btnBackToSpecTop">← Trở về Bảng đặc tả</button>
            <strong style="font-size:13.5px;color:#0f294a;">Bộ 2 Đề gốc (chung Ma trận – Đặc tả):</strong>
            <button type="button" class="btn btn-sm ${activeExamSet === 'official' ? 'btn-primary' : 'btn-outline'}" id="btnSwitchSetOfficial" style="font-weight:700;">
              📘 Đề gốc CHÍNH THỨC (${officialCount}/${totalNeed} câu${officialVariants.length > 0 ? ` · ${officialVariants.length} mã trộn` : ''})
            </button>
            <button type="button" class="btn btn-sm ${activeExamSet === 'backup' ? 'btn-warning' : 'btn-outline'}" id="btnSwitchSetBackup" style="font-weight:700;">
              📙 Đề gốc DỰ PHÒNG (${backupCount}/${totalNeed} câu${backupVariants.length > 0 ? ` · ${backupVariants.length} mã trộn` : ''})
            </button>
          </div>
          <div class="u-flex-wrap">
            <button type="button" class="btn btn-primary btn-sm" id="btnAutoPickBothSets" title="Bốc tự động đồng thời cả Đề gốc Chính thức và Đề gốc Dự phòng từ Ngân hàng (không trùng câu nào, đúng Ma trận – Đặc tả)">🎲 Sinh cả 2 Đề gốc (Chính thức + Dự phòng)</button>
            <button type="button" class="btn btn-success btn-sm" id="btnAiCreateBackupFromOfficial" title="Nhờ AI dựa trên Đề gốc Chính thức sinh trọn bộ Đề gốc Dự phòng mới 100% khớp cùng Ma trận – Đặc tả">✨ AI sinh Đề gốc DỰ PHÒNG</button>
            <button type="button" class="btn btn-soft btn-sm" id="btnExamSubmitReview" title="Đồng bộ hồ sơ đề hiện tại lên Đám mây và gửi Tổ trưởng phê duyệt">📤 Gửi Tổ trưởng duyệt</button>
          </div>
        </div>
        <div class="u-mt-8">${overlapBannerHtml}</div>
        ${lastDualPickStatusHtml}
        ${cloudRevBannerHtml}
      </div>

      <div class="grid-2 exam-workspace-grid no-print">
        <div class="card" style="${activeExamSet === 'backup' ? 'border-top:3px solid #d97706;' : 'border-top:3px solid #1d4ed8;'}">
          <div class="card-header">
            <div>
              <h3>1. Lắp ghép câu hỏi khớp Ma trận – <span style="color:${activeExamSet === 'backup' ? '#b45309' : '#1d4ed8'};">${activeSetLabel}</span></h3>
              <p class="card-subtitle">Đang soạn <strong>${activeSetLabel}</strong>. Bốc tự động từ Ngân hàng (tự tránh trùng câu của ${activeExamSet === 'backup' ? 'Đề Chính thức' : 'Đề Dự phòng'}) hoặc nhờ AI sinh bổ sung vị trí còn thiếu.</p>
            </div>
          </div>

          ${(() => {
            const uSt = (ExamApp.Store && typeof ExamApp.Store.getUndoState === 'function')
              ? ExamApp.Store.getUndoState(profile.id)
              : { canUndo: false, canRedo: false, undoCount: 0, redoCount: 0 };
            return `
          <div class="btn-group" style="margin-bottom:8px;align-items:center;">
            <button class="btn btn-primary btn-sm" id="btnAutoPick">🎲 Bốc ${activeExamSet === 'backup' ? 'Đề Dự phòng' : 'Đề Chính thức'} từ Ngân hàng</button>
            <button class="btn btn-warning btn-sm" id="btnAiFillGaps" title="Tự động chia lô 6 câu/lượt để AI sinh đầy đủ các ô còn thiếu và kiểm định chuẩn SGK">✨ AI sinh ô thiếu</button>
            <button class="btn btn-soft btn-sm" id="btnExamImport">📥 Nhập Đề</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnExamUndo" ${uSt.canUndo ? '' : 'disabled'} title="${uSt.canUndo ? 'Hoàn tác: ' + esc(uSt.lastLabel || '') : 'Chưa có thao tác để hoàn tác'}">↩ Hoàn tác${uSt.undoCount ? ` (${uSt.undoCount})` : ''}</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnExamRedo" ${uSt.canRedo ? '' : 'disabled'} title="Làm lại thao tác vừa hoàn tác">↪ Làm lại</button>

            <div class="bank-dropdown" id="ddExamTools">
              <button type="button" class="btn btn-outline btn-sm bank-dd-trigger" id="btnToggleExamTools" aria-expanded="false">⋯ Công cụ AI &amp; Tiện ích ▾</button>
              <div class="bank-dd-menu" role="menu">
                <button type="button" class="bank-dd-item" id="btnAiGenerateSimilar">
                  <span class="dd-ico">✨</span>
                  <span><strong>AI sinh đề tương tự</strong><small>Sinh đề mới giữ nguyên 100% Ma trận – Đặc tả</small></span>
                </button>
                <button type="button" class="bank-dd-item" id="btnAiCheckOrigAccuracy" title="AI tự giải lại, kiểm tra độ chính xác từng câu của Đề gốc trước khi trộn &amp; in">
                  <span class="dd-ico">🛡️</span>
                  <span><strong>AI kiểm tra tính chính xác đề gốc</strong><small>Tự giải lại đối chiếu SGK &amp; đáp án trước khi in</small></span>
                </button>
                <button type="button" class="bank-dd-item" id="btnExamDupReplace" title="Rà soát câu bị trùng nội dung trong Đề gốc, nhờ AI đề xuất câu hỏi khác và tự động điều chỉnh Ma trận – Bảng đặc tả">
                  <span class="dd-ico">🔁</span>
                  <span><strong>Câu trùng &amp; AI thay thế</strong><small>Quét trùng lặp &amp; thay câu khớp Ma trận</small></span>
                </button>
                <button type="button" class="bank-dd-item" id="btnAiNormalizeFormulas" title="AI rà soát lỗi công thức LaTeX &amp; đối chiếu đáp án toàn đề">
                  <span class="dd-ico">🔧</span>
                  <span><strong>AI chuẩn hóa công thức SGK</strong><small>Sửa chuẩn ký hiệu LaTeX / Hóa học toàn đề</small></span>
                </button>
                <div class="bank-dd-sep"></div>
                <button type="button" class="bank-dd-item" id="btnStampExamUsage" title="Đánh dấu lịch sử đã ra đề cho tất cả câu hỏi trong đề này để tránh lặp ở các kì/năm học sau">
                  <span class="dd-ico">📌</span>
                  <span><strong>Chốt lịch sử ra đề</strong><small>Đánh dấu đã sử dụng để tự tránh lặp 12 tháng</small></span>
                </button>
                <button type="button" class="bank-dd-item" id="btnCopyAllExam">
                  <span class="dd-ico">📋</span>
                  <span><strong>Copy toàn bộ đề</strong><small>Sao chép nhanh văn bản đề vào clipboard</small></span>
                </button>
              </div>
            </div>
          </div>`;
          })()}
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:10px;padding:7px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:12px;">
            <label style="display:inline-flex;align-items:center;gap:5px;color:#15803d;font-weight:600;cursor:pointer;">
              <input type="checkbox" id="chkShowSlotSol" ${showSolutionsInSlots ? 'checked' : ''}>
              Hiện đáp án &amp; lời giải (chỉ xem trên app)
            </label>
            <label style="display:inline-flex;align-items:center;gap:5px;color:#0f294a;font-weight:600;cursor:pointer;" title="Khi bốc tự động, tự bỏ qua các câu đã được chốt lịch sử ra đề trong 12 tháng gần nhất">
              <input type="checkbox" id="chkAvoidUsed12m" ${avoidUsed12m ? 'checked' : ''}>
              📅 Tránh bốc lại câu đã ra (12 tháng)
            </label>
            <span style="display:inline-flex;align-items:center;gap:5px;color:#0369a1;font-weight:600;">
              ☁️ Dùng trực tiếp Ngân hàng dùng chung của môn &amp; khối
            </span>
          </div>

          <div style="max-height:480px;overflow-y:auto;padding-right:4px;">
            ${needMcq > 0 ? `<strong style="display:block;margin:6px 0 4px;font-size:12.5px;">Phần ${slotPartRom.mcq} – Nhiều lựa chọn (${origData.mcq.length}/${needMcq})</strong>${buildSlotList('mcq', needMcq)}` : ''}

            ${needTf > 0 ? `<strong style="display:block;margin:10px 0 4px;font-size:12.5px;">Phần ${slotPartRom.tf} – Đúng – Sai (${origData.tf.length}/${needTf} câu)</strong>${buildSlotList('tf', needTf)}` : ''}

            ${needShort > 0 ? `<strong style="display:block;margin:10px 0 4px;font-size:12.5px;">Phần ${slotPartRom.short} – Trả lời ngắn (${origData.short.length}/${needShort})</strong>${buildSlotList('short', needShort)}` : ''}

            ${needEssay > 0 ? `<strong style="display:block;margin:10px 0 4px;font-size:12.5px;">Phần ${slotPartRom.essay} – Tự luận (${origData.essay.length}/${needEssay})</strong>${buildSlotList('essay', needEssay)}` : ''}

            ${(needMcq + needTf + needShort + needEssay === 0) ? '<div style="font-size:12px;color:#64748b;">Ma trận chưa thiết lập câu hỏi nào.</div>' : ''}
          </div>
        </div>

        <div class="card" style="${mixExamSet === 'backup' ? 'border-top:3px solid #d97706;' : 'border-top:3px solid #15803d;'}">
          <div class="card-header">
            <div>
              <h3>2. Trộn nhiều mã đề – <span style="color:${mixExamSet === 'backup' ? '#b45309' : '#15803d'};">${mixSetLabel}</span></h3>
              <p class="card-subtitle">Chọn nguồn trộn riêng cho Đề Chính thức hoặc Đề Dự phòng; giữ nguyên cấu trúc các phần và cập nhật bảng đáp án độc lập.</p>
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;align-items:center;">
            <span style="font-size:12px;font-weight:700;color:#0f294a;">Chọn đề gốc để trộn:</span>
            <button type="button" class="btn btn-xs ${mixExamSet === 'official' ? 'btn-primary' : 'btn-outline'}" id="btnMixSetOfficial">
              📘 Trộn Đề CHÍNH THỨC (${officialCount}/${totalNeed} câu${officialVariants.length > 0 ? ` · ${officialVariants.length} mã` : ''})
            </button>
            <button type="button" class="btn btn-xs ${mixExamSet === 'backup' ? 'btn-warning' : 'btn-outline'}" id="btnMixSetBackup">
              📙 Trộn Đề DỰ PHÒNG (${backupCount}/${totalNeed} câu${backupVariants.length > 0 ? ` · ${backupVariants.length} mã` : ''})
            </button>
          </div>

          <div class="form-group">
            <label>Danh sách mã đề 4 chữ số cho <strong>${mixSetLabel}</strong> (cách nhau bằng dấu phẩy)</label>
            <input type="text" class="form-control" id="mixCodes" value="${mixVariants.length > 0 ? esc(mixVariants.map(v => v.code).join(', ')) : esc(ExamApp.Mixer.getDefaultCodes(profile, mixExamSet).join(', '))}">
          </div>

          <div class="grid-2" style="margin-top:10px;font-size:12.5px;">
            <label><input type="checkbox" id="chkMixMcqOrd" checked> Đảo thứ tự câu Phần I (NLC)</label>
            <label><input type="checkbox" id="chkMixMcqOpt" checked> Đảo phương án A, B, C, D</label>
            <label><input type="checkbox" id="chkMixTfOrd" checked> Đảo thứ tự câu Phần II (Đ/S)</label>
            <label><input type="checkbox" id="chkMixTfStmt"> Đảo thứ tự các ý a, b, c, d</label>
            <label><input type="checkbox" id="chkMixShortOrd" checked> Đảo câu Phần III (Trả lời ngắn)</label>
            <label><input type="checkbox" id="chkMixEssayOrd"> Đảo câu Phần IV (Tự luận)</label>
          </div>

          <div class="btn-group" style="margin-top:12px;">
            <button class="btn btn-success btn-sm" id="btnGenerateVariants">Trộn mã đề ${mixExamSet === 'backup' ? 'DỰ PHÒNG' : 'CHÍNH THỨC'} ngay</button>
            <button class="btn btn-outline btn-sm" id="btnGoExport">Sang Bước 5: Xuất Word / Excel &amp; Ôn tập →</button>
          </div>

          <div style="margin-top:12px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;">
            <label style="font-size:12px;font-weight:700;color:#0f294a;display:block;margin-bottom:5px;">Xuất Đáp án Excel (.xlsx) – ${mixSetLabel}:</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <select class="form-control" id="examExcelFormat" style="flex:1;min-width:200px;">
                ${ExamApp.Presets.EXCEL_FORMATS.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}
              </select>
              <button class="btn btn-primary btn-sm" id="btnExamExportExcel">Tải Excel (.xlsx)</button>
            </div>
            <div id="examExcelNote" style="font-size:11.5px;color:#475569;margin-top:5px;">${esc(ExamApp.Presets.EXCEL_FORMATS[0].note)}</div>
          </div>

          ${answerMatrixHtml}
        </div>
      </div>

      <div class="card no-print" id="examAuditReviewCard">
        <div class="card-header">
          <div>
            <h3>3. Phản biện đề &amp; Kiểm định Hồ sơ bộ ba (${isSchoolCustomTab4 ? 'Quy định trường – linh hoạt' : 'CT 2018 – CV 7991'})</h3>
            <p class="card-subtitle">${isSchoolCustomTab4 ? 'Kiểm định độ chính xác đề gốc, đáp án sau trộn và tính thống nhất Ma trận – Đặc tả – Đề theo cấu trúc riêng của trường (không ràng buộc CV 7991).' : 'Đối chiếu tự động theo Thông tư 32/2018, TT 13/2022, TT 22/2021, Công văn 7991/BGDĐT-GDTrH (17/12/2024), CV 1760, CV 471 và đối chiếu chéo từng mã đề trộn với Đề gốc.'}</p>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-primary btn-sm" id="btnReviewAiExam">🤖 AI Phản biện toàn bộ đề</button>
            ${hasAuditIssues ? '<button type="button" class="btn btn-warning btn-sm" id="btnAiFixAuditWarnings" title="Giữ nguyên 100% Thiết lập (Tab 1) & Ma trận (Tab 2); chỉ điều chỉnh câu hỏi, Đề trộn và bổ sung YCCĐ Đặc tả cho khớp">✨ AI điều chỉnh câu hỏi (giữ nguyên Ma trận)</button>' : ''}
            <button type="button" class="btn btn-soft btn-sm" id="btnExamReviewMinutes">📄 Tải Biên bản phản biện (.docx)</button>
            <button type="button" class="btn btn-outline btn-sm" id="btnReAuditExam">🔄 Kiểm tra lại</button>
          </div>
        </div>
        <div class="audit-box">${auditHtml}</div>
        ${legalDocsHtml}
        <div id="auditAiResultBox" style="display:${lastAuditAiHtml ? 'block' : 'none'};margin-top:12px;padding:12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;font-size:13px;line-height:1.5;">${lastAuditAiHtml}</div>
        <div id="examAiReviewOutputBox" style="display:${lastAiReviewText ? 'block' : 'none'};margin-top:12px;padding:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;line-height:1.55;white-space:pre-wrap;">${esc(lastAiReviewText)}</div>
        ${variantCheckHtml}
      </div>

      <div class="card">
        <div class="card-header no-print">
          <div>
            <h3>${esc(previewHeading)}</h3>
          </div>
          <div class="btn-group">
            <select class="form-control u-w-auto" id="selPreviewVariant">
              <optgroup label="📘 Đề CHÍNH THỨC (chung Ma trận – Đặc tả)">
                <option value="GỐC" ${previewMode === 'GỐC' ? 'selected' : ''}>Đề GỐC CHÍNH THỨC (bản in không đáp án)</option>
                <option value="GỐC_SOL" ${previewMode === 'GỐC_SOL' ? 'selected' : ''}>Đề GỐC CHÍNH THỨC (kèm đáp án &amp; lời giải)</option>
                <option value="ANSWER_KEY" ${previewMode === 'ANSWER_KEY' ? 'selected' : ''}>Đáp án &amp; HDC – ĐỀ CHÍNH THỨC</option>
                ${officialVariants.map(v => `<option value="OFFICIAL::${esc(v.code)}" ${(previewMode === v.code || previewMode === 'OFFICIAL::' + v.code) ? 'selected' : ''}>Chính thức · Mã đề ${esc(v.code)} (không đáp án)</option>`).join('')}
              </optgroup>
              <optgroup label="📙 Đề DỰ PHÒNG (chung Ma trận – Đặc tả)">
                <option value="BACKUP_GỐC" ${previewMode === 'BACKUP_GỐC' ? 'selected' : ''}>Đề GỐC DỰ PHÒNG (bản in không đáp án)</option>
                <option value="BACKUP_GỐC_SOL" ${previewMode === 'BACKUP_GỐC_SOL' ? 'selected' : ''}>Đề GỐC DỰ PHÒNG (kèm đáp án &amp; lời giải)</option>
                <option value="BACKUP_ANSWER_KEY" ${previewMode === 'BACKUP_ANSWER_KEY' ? 'selected' : ''}>Đáp án &amp; HDC – ĐỀ DỰ PHÒNG</option>
                ${backupVariants.map(v => `<option value="BACKUP::${esc(v.code)}" ${previewMode === 'BACKUP::' + v.code ? 'selected' : ''}>Dự phòng · Mã đề ${esc(v.code)} (không đáp án)</option>`).join('')}
              </optgroup>
              ${otherProfiles.length > 0 ? `
                <optgroup label="Xem trước Đề gốc các hồ sơ khác">
                  ${otherProfiles.map(p => `<option value="PROFILE::${esc(p.id)}" ${previewMode === 'PROFILE::' + p.id ? 'selected' : ''}>Đề GỐC – ${esc(ExamApp.Presets.getSubjectName(p.meta.subject))} Lớp ${p.meta.grade} (${esc(p.meta.examType)})</option>`).join('')}
                </optgroup>
              ` : ''}
            </select>
            <select class="form-control u-w-auto" id="examWordFormulaMode" title="Định dạng công thức khi xuất Word (.docx)">
              <option value="omml" ${wordFormulaMode === 'omml' ? 'selected' : ''}>Công thức Word: OMML (tương thích MathType)</option>
              <option value="mathtype_tex" ${wordFormulaMode === 'mathtype_tex' ? 'selected' : ''}>Công thức Word: MathType Toggle TeX ($...$)</option>
            </select>
            <button class="btn btn-outline btn-sm" id="btnPrintExamPreview">🖨️ In bản xem trước</button>
            <button class="btn btn-primary btn-sm" id="btnDownloadThisExamDocx">Tải Word Đề này – Không đáp án (.docx)</button>
            <button class="btn btn-outline btn-sm" id="btnDownloadThisKeyDocx">Tải Word Đáp án (.docx)</button>
            <button class="btn btn-success btn-sm" id="btnPreviewGoExport">Sang Bước 5: Xuất Word / Excel &amp; Ôn tập →</button>
          </div>
        </div>
        ${previewHtml}
      </div>

      <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px;">
        <button type="button" class="btn btn-outline" id="btnBackToSpecBottom">← Trở về Bước 3: Bảng đặc tả</button>
        <button type="button" class="btn btn-primary" id="btnExamBottomGoExport">Sang Bước 5: Xuất Word / Excel &amp; Ôn tập →</button>
      </div>
    `;

    const bindBackToSpec = (id) => {
      const b = container.querySelector(id);
      if (b) b.addEventListener('click', () => ExamApp.App.switchTab('spec'));
    };
    bindBackToSpec('#btnBackToSpecTop');
    bindBackToSpec('#btnBackToSpecBottom');
    const btnBotExp = container.querySelector('#btnExamBottomGoExport');
    if (btnBotExp) btnBotExp.addEventListener('click', () => ExamApp.App.switchTab('export'));

    // Nút 1 chạm lưu biểu điểm Tự luận đã quy đổi khớp Ma trận
    const btnSyncEssayRubric = container.querySelector('#btnSyncEssayRubricToMatrix');
    if (btnSyncEssayRubric) {
      btnSyncEssayRubric.addEventListener('click', () => {
        const res = ExamApp.Store.repairOriginalExamOffline(profile);
        ExamApp.Store.save();
        ExamApp.App.showToast(
          (res && res.fixedCount > 0)
            ? `⚖️ Đã lưu đồng bộ biểu điểm Tự luận khớp 100% Ma trận!`
            : 'Biểu điểm Tự luận đã khớp Ma trận.',
          'success'
        );
        render(container);
      });
    }

    // Chuyển bộ Đề gốc Chính thức <-> Dự phòng ở Thanh tổng quan
    container.querySelector('#btnSwitchSetOfficial').addEventListener('click', () => {
      activeExamSet = 'official';
      mixExamSet = 'official';
      if (previewMode.startsWith('BACKUP')) previewMode = 'GỐC';
      render(container);
    });
    container.querySelector('#btnSwitchSetBackup').addEventListener('click', () => {
      activeExamSet = 'backup';
      mixExamSet = 'backup';
      if (!previewMode.startsWith('BACKUP') && !previewMode.startsWith('PROFILE::')) previewMode = 'BACKUP_GỐC';
      render(container);
    });
    container.querySelector('#btnAutoPickBothSets').addEventListener('click', async () => {
      const btnBoth = container.querySelector('#btnAutoPickBothSets');
      const origBtnText = btnBoth ? btnBoth.textContent : '🎲 Sinh cả 2 Đề gốc (Chính thức + Dự phòng)';
      if (ExamApp.Store && typeof ExamApp.Store.pushProfileSnapshot === 'function') {
        ExamApp.Store.pushProfileSnapshot(profile, 'Sinh cả 2 Đề gốc (Chính thức + Dự phòng)');
      }
      if (btnBoth) {
        btnBoth.disabled = true;
        btnBoth.textContent = '⏳ Đang bốc mới 2 Đề gốc...';
      }
      try {
        const liveBank = ExamApp.Store.getState().questionBank || [];
        const pickOpts = { avoidUsedMonths: avoidUsed12m ? 12 : 0, approvedOnly: approvedBankOnly, preferFresh: true };
        const both = ExamApp.Mixer.autoPickBothSets(profile, liveBank, pickOpts);
        ExamApp.Store.save();

        const s1 = both.official.stats || {};
        const s2 = both.backup.stats || {};
        const changedFromBank = (s1.changedCount || 0) + (s2.changedCount || 0);
        const totalSlotsEach = s1.totalSlots || totalNeed || 0;
        let offMissing = (both.official.missing || []).slice();
        let bakMissing = (both.backup.missing || []).slice();
        const initialMissing = offMissing.length + bakMissing.length;
        let aiAddedTotal = 0;
        let aiErrMsg = '';
        const aiReady = Boolean(ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey());

        // Nếu Ngân hàng chưa đủ câu cho cả 2 Đề gốc (VD: Chính thức 28/28, Dự phòng 22/28) và AI đã sẵn sàng -> tự động gọi AI sinh bù đủ 100%!
        if (initialMissing > 0 && aiReady) {
          const allAiSaved = [];
          const fillSetMissingWithAi = async (setKey, missingList, setTitle) => {
            if (!missingList || missingList.length === 0) return;
            const BATCH_SIZE = 6;
            const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, setKey);
            for (let i = 0; i < missingList.length; i += BATCH_SIZE) {
              const batch = missingList.slice(i, i + BATCH_SIZE);
              if (btnBoth) {
                btnBoth.textContent = `🤖 AI đang sinh bù ${setTitle} (${aiAddedTotal}/${initialMissing} câu)...`;
              }
              try {
                const generated = await ExamApp.GeminiAI.generateQuestionsForGaps(profile, batch);
                (generated || []).forEach((gq, gIdx) => {
                  const arrType = (gq && gq.type) || (batch[gIdx] && batch[gIdx].type) || 'mcq';
                  const arr = targetAssigned[arrType] || [];
                  const matchingGap = batch.find(g => g.type === arrType && arr[g.slotIdx] == null) || batch[gIdx];
                  const cleanQ = alignQuestionWithSlotSpec(
                    Object.assign({ sourceFile: 'AI_sinh_bo_2_de_goc' }, gq),
                    matchingGap || { type: arrType },
                    profile
                  );
                  const savedQ = ExamApp.Store.upsertQuestion(cleanQ, { skipSave: true, skipEmit: true });
                  allAiSaved.push(savedQ);
                  aiAddedTotal++;
                  const targetArr = targetAssigned[savedQ.type] || [];
                  if (matchingGap && matchingGap.type === savedQ.type && typeof matchingGap.slotIdx === 'number') {
                    targetArr[matchingGap.slotIdx] = savedQ.id;
                  } else {
                    const emptyIdx = targetArr.indexOf(null);
                    if (emptyIdx >= 0) targetArr[emptyIdx] = savedQ.id;
                    else targetArr.push(savedQ.id);
                  }
                  targetAssigned[savedQ.type] = targetArr;
                });
                ExamApp.Mixer.setAssignedObj(profile, setKey, targetAssigned);
                ExamApp.Mixer.setVariantsArr(profile, setKey, []);
                ExamApp.Store.save();
              } catch (batchErr) {
                aiErrMsg = batchErr && batchErr.message ? batchErr.message : String(batchErr);
                break;
              }
            }
          };

          await fillSetMissingWithAi('official', offMissing, 'Đề Chính thức');
          if (!aiErrMsg) {
            // Cập nhật lại avoidContent cho các ô thiếu của Đề Dự phòng sau khi Đề Chính thức đã đủ câu
            bakMissing = ExamApp.Mixer.findMissingSlots
              ? ExamApp.Mixer.findMissingSlots(profile, ExamApp.Store.getState().questionBank || [], 'backup')
              : bakMissing;
            await fillSetMissingWithAi('backup', bakMissing, 'Đề Dự phòng');
          }
          if (allAiSaved.length > 0) {
            persistExamQuestionsToBank(allAiSaved);
          }
          if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
            ExamApp.Store.syncSpecWithMatrixAndExam(profile);
          }
          offMissing = ExamApp.Mixer.findMissingSlots
            ? ExamApp.Mixer.findMissingSlots(profile, ExamApp.Store.getState().questionBank || [], 'official')
            : [];
          bakMissing = ExamApp.Mixer.findMissingSlots
            ? ExamApp.Mixer.findMissingSlots(profile, ExamApp.Store.getState().questionBank || [], 'backup')
            : [];
        }

        const latestBank = ExamApp.Store.getState().questionBank || [];
        const finalOffData = ExamApp.Mixer.resolveOriginalExamData(profile, latestBank, 'official');
        const finalBakData = ExamApp.Mixer.resolveOriginalExamData(profile, latestBank, 'backup');
        const finalOffCnt = finalOffData.mcq.length + finalOffData.tf.length + finalOffData.short.length + finalOffData.essay.length;
        const finalBakCnt = finalBakData.mcq.length + finalBakData.tf.length + finalBakData.short.length + finalBakData.essay.length;
        const remainTotal = offMissing.length + bakMissing.length;
        const allFull = remainTotal === 0 && totalSlotsEach > 0;

        // Nếu vẫn còn ô thiếu (chưa bật AI hoặc AI dừng giữa chừng), tự chuyển sang bộ đề đang thiếu để giáo viên thấy rõ ô cần bổ sung
        if (!allFull) {
          if (offMissing.length > 0) {
            activeExamSet = 'official';
            mixExamSet = 'official';
            lastMissingSlots = offMissing;
          } else if (bakMissing.length > 0) {
            activeExamSet = 'backup';
            mixExamSet = 'backup';
            if (!previewMode.startsWith('BACKUP')) previewMode = 'BACKUP_GỐC';
            lastMissingSlots = bakMissing;
          }
        } else {
          lastMissingSlots = [];
        }

        const timeLabel = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const skipNote = (s1.skippedRecentCount || 0) > 0 ? ` · đã tránh ${s1.skippedRecentCount} câu vừa ra 12 tháng` : '';
        const detailParts = [];
        if (changedFromBank > 0) detailParts.push(`đổi mới ${changedFromBank} vị trí từ kho`);
        if (aiAddedTotal > 0) detailParts.push(`AI sinh bù +${aiAddedTotal} câu mới`);
        const detailStr = detailParts.length > 0 ? ` (${detailParts.join(', ')})` : '';

        lastDualPickStatusHtml = allFull
          ? `<div style="margin-top:8px;padding:7px 10px;border-radius:8px;font-size:12.5px;background:#ecfdf5;border:1px solid #86efac;color:#166534;">
              ✅ <strong>Đã sinh xong cả 2 Đề gốc lúc ${esc(timeLabel)}</strong>${esc(detailStr)}:
              Chính thức <strong>${finalOffCnt}/${totalSlotsEach}</strong> · Dự phòng <strong>${finalBakCnt}/${totalSlotsEach}</strong> (0 câu trùng nhau${esc(skipNote)}).
            </div>`
          : `<div style="margin-top:8px;padding:7px 10px;border-radius:8px;font-size:12.5px;background:#fffbeb;border:1px solid #fcd34d;color:#92400e;">
              ⚠️ <strong>Đã bốc 2 Đề gốc lúc ${esc(timeLabel)}</strong>${esc(detailStr)}:
              Chính thức <strong>${finalOffCnt}/${totalSlotsEach}</strong> · Dự phòng <strong>${finalBakCnt}/${totalSlotsEach}</strong> (còn thiếu <strong>${remainTotal} câu</strong>${esc(skipNote)}).
              ${aiErrMsg ? `Lỗi AI: ${esc(aiErrMsg)}. ` : ''}${!aiReady ? 'Bật AI ở tab ⚙️ Cài đặt hoặc ' : ''}Bấm <strong>"✨ AI sinh ô thiếu"</strong> bên dưới để điền nốt.
            </div>`;

        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        ExamApp.App.showToast(
          allFull
            ? `✅ Đã sinh đủ cả 2 Đề gốc (0 câu trùng)${detailStr}: Chính thức ${finalOffCnt}/${totalSlotsEach} · Dự phòng ${finalBakCnt}/${totalSlotsEach}!`
            : `Đã bốc 2 Đề gốc (0 câu trùng)${detailStr}: Chính thức ${finalOffCnt}/${totalSlotsEach} · Dự phòng ${finalBakCnt}/${totalSlotsEach} (còn thiếu ${remainTotal} câu).`,
          allFull ? 'success' : 'warn'
        );
        render(container);
      } catch (err) {
        if (btnBoth) {
          btnBoth.disabled = false;
          btnBoth.textContent = origBtnText;
        }
        ExamApp.App.showToast('Lỗi khi sinh 2 Đề gốc: ' + (err && err.message ? err.message : String(err)), 'error');
      }
    });
    container.querySelector('#btnAiCreateBackupFromOfficial').addEventListener('click', () => {
      if (officialCount === 0) {
        ExamApp.App.showToast('Đề gốc CHÍNH THỨC chưa có câu hỏi nào. Thầy hãy bốc Đề Chính thức trước rồi bấm AI sinh Đề Dự phòng.', 'warn');
        return;
      }
      openSimilarExamModal(profile, officialOrigData, { sourceSet: 'official', defaultMode: 'save_backup' });
    });

    const btnSubmitRev = container.querySelector('#btnExamSubmitReview');
    if (btnSubmitRev) {
      btnSubmitRev.addEventListener('click', async () => {
        if (!ExamApp.CloudBank || typeof ExamApp.CloudBank.submitProfileForReview !== 'function') {
          ExamApp.App.showToast('Tính năng gửi Tổ trưởng duyệt cần mở bản web HTTPS và đăng nhập Gmail.', 'warn');
          return;
        }
        btnSubmitRev.disabled = true;
        btnSubmitRev.textContent = 'Đang gửi duyệt...';
        try {
          await ExamApp.CloudBank.submitProfileForReview(profile);
          ExamApp.App.showToast('Đã đồng bộ và gửi hồ sơ đề lên Tổ trưởng duyệt thành công!', 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast(err.message || 'Chưa gửi duyệt được hồ sơ.', 'warn');
          btnSubmitRev.disabled = false;
          btnSubmitRev.textContent = '📤 Gửi Tổ trưởng duyệt';
        }
      });
    }

    // Chọn nguồn trộn riêng biệt tại Mục 2
    container.querySelector('#btnMixSetOfficial').addEventListener('click', () => {
      mixExamSet = 'official';
      render(container);
    });
    container.querySelector('#btnMixSetBackup').addEventListener('click', () => {
      mixExamSet = 'backup';
      render(container);
    });

    container.querySelector('#chkShowSlotSol').addEventListener('change', (e) => {
      showSolutionsInSlots = Boolean(e.target.checked);
      render(container);
    });
    const chkAvoid = container.querySelector('#chkAvoidUsed12m');
    if (chkAvoid) {
      chkAvoid.addEventListener('change', (e) => { avoidUsed12m = Boolean(e.target.checked); });
    }
    const chkAppr = container.querySelector('#chkApprovedBankOnly');
    if (chkAppr) {
      chkAppr.addEventListener('change', (e) => { approvedBankOnly = Boolean(e.target.checked); });
    }

    const btnStamp = container.querySelector('#btnStampExamUsage');
    if (btnStamp) {
      btnStamp.addEventListener('click', () => {
        const res = ExamApp.Store.stampExamUsage(profile, activeExamSet);
        if (!res || res.stamped === 0) {
          ExamApp.App.showToast('Chưa có câu hỏi nào trong đề này để chốt lịch sử ra đề.', 'warn');
          return;
        }
        ExamApp.App.showToast(`Đã chốt lịch sử "${res.label}" cho ${res.stamped} câu hỏi (tự tránh lặp trong 12 tháng tới)!`, 'success');
      });
    }

    // ===== Dropdown menu & Undo/Redo cho Tab 4 =====
    const ddExamTools = container.querySelector('#ddExamTools');
    const btnToggleExamTools = container.querySelector('#btnToggleExamTools');
    if (ddExamTools && btnToggleExamTools) {
      btnToggleExamTools.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = ddExamTools.classList.toggle('open');
        btnToggleExamTools.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      ddExamTools.querySelectorAll('.bank-dd-item').forEach(it => {
        it.addEventListener('click', () => {
          ddExamTools.classList.remove('open');
          btnToggleExamTools.setAttribute('aria-expanded', 'false');
        });
      });
      document.addEventListener('click', (e) => {
        if (!document.body.contains(ddExamTools)) return;
        if (!e.target || !e.target.closest || !e.target.closest('#ddExamTools')) {
          ddExamTools.classList.remove('open');
          btnToggleExamTools.setAttribute('aria-expanded', 'false');
        }
      });
    }

    const btnExamUndo = container.querySelector('#btnExamUndo');
    if (btnExamUndo) {
      btnExamUndo.addEventListener('click', () => {
        const res = ExamApp.Store.undoProfileChange(profile.id);
        if (res && res.ok) {
          ExamApp.App.refreshHeader();
          ExamApp.App.showToast(`↩ Đã hoàn tác: ${res.label || 'thao tác đề gốc'}`, 'info');
          render(container);
        }
      });
    }
    const btnExamRedo = container.querySelector('#btnExamRedo');
    if (btnExamRedo) {
      btnExamRedo.addEventListener('click', () => {
        const res = ExamApp.Store.redoProfileChange(profile.id);
        if (res && res.ok) {
          ExamApp.App.refreshHeader();
          ExamApp.App.showToast(`↪ Đã làm lại: ${res.label || 'thao tác đề gốc'}`, 'info');
          render(container);
        }
      });
    }

    container.querySelector('#btnExamImport').addEventListener('click', () => ExamApp.UI.Importer.openModal());
    container.querySelector('#btnAutoPick').addEventListener('click', () => {
      if (ExamApp.Store.pushProfileSnapshot) ExamApp.Store.pushProfileSnapshot(profile, 'Bốc đề từ Ngân hàng');
      const res = ExamApp.Mixer.autoPickFromBank(profile, bank, {
        examSet: activeExamSet,
        avoidOtherSet: true,
        avoidUsedMonths: avoidUsed12m ? 12 : 0,
        approvedOnly: approvedBankOnly
      });
      lastMissingSlots = res.missing;
      ExamApp.Store.save();
      ExamApp.App.refreshHeader();
      const st = res.stats || {};
      const setLbl = activeExamSet === 'backup' ? 'Đề gốc DỰ PHÒNG' : 'Đề gốc CHÍNH THỨC';
      const skipNote = (st.skippedRecentCount || 0) > 0 ? ` (đã tránh ${st.skippedRecentCount} câu vừa ra)` : '';
      if (res.missing.length === 0) {
        ExamApp.App.showToast(`Đã bốc đủ 100% (${st.pickedCount || 0} câu) cho ${setLbl} chuẩn Ma trận – Đặc tả${skipNote}!`, 'success');
      } else {
        ExamApp.App.showToast(`Đã bốc ${st.pickedCount || 0}/${st.totalSlots || 0} câu cho ${setLbl}${skipNote}; còn thiếu ${res.missing.length} vị trí (bấm "✨ AI sinh ô thiếu").`, 'warn');
      }
      render(container);
    });

    container.querySelector('#btnAiFillGaps').addEventListener('click', () => {
      const allGaps = ExamApp.Mixer.findMissingSlots
        ? ExamApp.Mixer.findMissingSlots(profile, bank, activeExamSet)
        : ExamApp.Mixer.autoPickFromBank(profile, bank, { examSet: activeExamSet, avoidOtherSet: true }).missing;
      if (allGaps.length === 0) {
        ExamApp.App.showToast(`${activeSetLabel} đã đủ câu hỏi, không có ô thiếu!`, 'success');
        return;
      }
      ExamApp.App.ensureAiKeyOrPrompt(async () => {
        if (ExamApp.Store.pushProfileSnapshot) ExamApp.Store.pushProfileSnapshot(profile, 'AI sinh câu hỏi còn thiếu');
        const btn = container.querySelector('#btnAiFillGaps');
        btn.disabled = true;
        const BATCH_SIZE = 6;
        const MAX_PER_CLICK = 30;
        const planGaps = allGaps.slice(0, MAX_PER_CLICK);
        const totalBatches = Math.ceil(planGaps.length / BATCH_SIZE);
        let addedCount = 0;
        const savedList = [];
        const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, activeExamSet);
        let lastErr = null;

        try {
          for (let b = 0; b < totalBatches; b++) {
            const batchGaps = planGaps.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
            btn.textContent = totalBatches > 1
              ? `🤖 Đang sinh lô ${b + 1}/${totalBatches} (${addedCount}/${planGaps.length} câu)...`
              : `🤖 AI đang sinh ${batchGaps.length} câu...`;
            try {
              const generated = await ExamApp.GeminiAI.generateQuestionsForGaps(profile, batchGaps);
              (generated || []).forEach((gq, gIdx) => {
                const arrType = (gq && gq.type) || (batchGaps[gIdx] && batchGaps[gIdx].type) || 'mcq';
                const arr = targetAssigned[arrType] || [];
                const matchingGap = batchGaps.find(g => g.type === arrType && arr[g.slotIdx] == null) || batchGaps[gIdx];
                const cleanQ = alignQuestionWithSlotSpec(
                  Object.assign({ sourceFile: 'AI_dien_lo_hong' }, gq),
                  matchingGap || { type: arrType },
                  profile
                );
                const savedQ = ExamApp.Store.upsertQuestion(cleanQ, { skipSave: true, skipEmit: true });
                savedList.push(savedQ);
                addedCount++;
                const targetArr = targetAssigned[savedQ.type] || [];
                if (matchingGap && matchingGap.type === savedQ.type && typeof matchingGap.slotIdx === 'number') {
                  targetArr[matchingGap.slotIdx] = savedQ.id;
                } else {
                  const emptyIdx = targetArr.indexOf(null);
                  if (emptyIdx >= 0) targetArr[emptyIdx] = savedQ.id;
                  else targetArr.push(savedQ.id);
                }
                targetAssigned[savedQ.type] = targetArr;
              });
              ExamApp.Mixer.setAssignedObj(profile, activeExamSet, targetAssigned);
              ExamApp.Mixer.setVariantsArr(profile, activeExamSet, []);
              ExamApp.Store.save();
            } catch (batchErr) {
              lastErr = batchErr;
              break;
            }
          }

          if (savedList.length > 0) {
            persistExamQuestionsToBank(savedList);
            ExamApp.App.refreshHeader();
            const remainingAfter = Math.max(0, allGaps.length - addedCount);
            if (lastErr) {
              ExamApp.App.showToast(`Đã lưu ${addedCount} câu (dừng giữa chừng do: ${lastErr.message}). Bấm lại để sinh tiếp ${remainingAfter} ô còn lại.`, 'warn');
            } else if (remainingAfter > 0) {
              ExamApp.App.showToast(`✅ Đã sinh & kiểm định ${addedCount} câu (${totalBatches} lô). Còn ${remainingAfter} ô — bấm tiếp để hoàn thiện 100%!`, 'success');
            } else {
              ExamApp.App.showToast(`✅ AI đã sinh đủ ${addedCount} câu hỏi khớp Ma trận – Đặc tả (${totalBatches} lô), nạp vào Đề & đồng bộ Ngân hàng!`, 'success');
            }
            render(container);
          } else if (lastErr) {
            throw lastErr;
          } else {
            ExamApp.App.showToast('AI chưa trả về câu hỏi mới nào. Vui lòng thử lại.', 'warn');
            btn.disabled = false;
            btn.textContent = '✨ AI sinh ô thiếu';
          }
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = '✨ AI sinh ô thiếu';
        }
      });
    });

    const normBtn = container.querySelector('#btnAiNormalizeFormulas');
    const accBtn = container.querySelector('#btnAiCheckOrigAccuracy');
    const dupExamBtn = container.querySelector('#btnExamDupReplace');
    if (accBtn) {
      accBtn.addEventListener('click', () => {
        openOriginalExamAccuracyModal(profile, origData, () => {
          ExamApp.App.refreshHeader();
          render(container);
        }, { examSet: activeExamSet });
      });
    }
    if (dupExamBtn) {
      dupExamBtn.addEventListener('click', () => {
        openOriginalExamAccuracyModal(profile, origData, () => {
          ExamApp.App.refreshHeader();
          render(container);
        }, { examSet: activeExamSet, focusDuplicates: true });
      });
    }
    if (normBtn) {
      normBtn.addEventListener('click', async () => {
        const allQ = [...origData.mcq, ...origData.tf, ...origData.short, ...origData.essay];
        if (allQ.length === 0) {
          ExamApp.App.showToast('Đề gốc chưa có câu hỏi nào để chuẩn hóa.', 'warn');
          return;
        }
        const normSgk = (v) => (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.normalizeSgkMathText === 'function')
          ? ExamApp.MathRenderer.normalizeSgkMathText(v)
          : String(v || '');
        const detectErrs = (ExamApp.MathRenderer && typeof ExamApp.MathRenderer.detectQuestionLatexErrors === 'function')
          ? ExamApp.MathRenderer.detectQuestionLatexErrors
          : () => [];

        const snapshotQ = (q) => JSON.stringify({
          content: q.content || '',
          options: q.options || [],
          tfItems: (q.tfItems || []).map(i => ({ text: i.text || '', correct: Boolean(i.correct) })),
          answer: q.answer || '',
          rubric: q.rubric || [],
          solution: q.solution || ''
        });

        const applyNormalizedToQ = (cur, fx) => {
          const beforeSnap = snapshotQ(cur);
          const src = fx || cur;
          if (src.content !== undefined) cur.content = normSgk(src.content);
          if (cur.type === 'mcq' && Array.isArray(src.options) && src.options.length === 4) {
            cur.options = src.options.map(o => normSgk(cleanOptText(o)));
            if (src.answer && /^[A-D]$/i.test(String(src.answer).trim())) cur.answer = String(src.answer).trim().toUpperCase();
          } else if (cur.type === 'tf' && Array.isArray(src.tfItems) && src.tfItems.length === 4) {
            cur.tfItems = src.tfItems.map((it, ii) => ({
              text: normSgk(cleanTfText(it.text || '')),
              correct: Boolean(it.correct),
              level: (cur.tfItems && cur.tfItems[ii] && cur.tfItems[ii].level) || it.level || 'hieu',
              competency: (cur.tfItems && cur.tfItems[ii] && cur.tfItems[ii].competency) || cur.competency
            }));
          } else if (cur.type === 'short' && src.answer !== undefined) {
            cur.answer = normSgk(String(src.answer));
          } else if (cur.type === 'essay' && Array.isArray(src.rubric) && src.rubric.length > 0) {
            cur.rubric = src.rubric.map(r => ({ step: normSgk(r.step || ''), point: Number(r.point) || 0.25 }));
          }
          if (src.solution !== undefined) cur.solution = normSgk(src.solution);
          return snapshotQ(cur) !== beforeSnap;
        };

        const runFullNormalize = async (useAi) => {
          normBtn.disabled = true;
          normBtn.textContent = useAi ? '🔧 Đang quét & AI chuẩn hóa công thức...' : '🔧 Đang chuẩn hóa công thức SGK...';
          try {
            const errsBefore = allQ.reduce((sum, q) => sum + detectErrs(q).length, 0);
            const aiById = new Map();
            let aiErrorMsg = '';
            if (useAi) {
              try {
                const fixedList = await ExamApp.GeminiAI.fixFormulasAndAnswersWithAI(allQ, profile.meta.subject, profile.meta.grade);
                (fixedList || []).forEach(fx => { if (fx && fx.id) aiById.set(fx.id, fx); });
              } catch (aiErr) {
                aiErrorMsg = (aiErr && aiErr.message) ? aiErr.message : String(aiErr);
                console.warn('AI normalize fallback sang chuẩn hóa SGK cục bộ:', aiErr);
              }
            }

            const updatedObjs = [];
            allQ.forEach(item => {
              const cur = ExamApp.Store.getQuestionById(item.id);
              if (!cur) return;
              const changed = applyNormalizedToQ(cur, aiById.get(cur.id) || null);
              if (changed) updatedObjs.push(cur);
            });

            const errsAfter = allQ.reduce((sum, q) => sum + detectErrs(ExamApp.Store.getQuestionById(q.id) || q).length, 0);
            const fixedErrCnt = Math.max(0, errsBefore - errsAfter);

            if (updatedObjs.length > 0) {
              ExamApp.Mixer.setVariantsArr(profile, activeExamSet, []);
              persistExamQuestionsToBank(updatedObjs);
            }

            if (aiErrorMsg && updatedObjs.length === 0) {
              ExamApp.App.showToast(`Lỗi AI chuẩn hóa: ${aiErrorMsg}`, 'error');
            } else if (updatedObjs.length > 0) {
              const errNote = fixedErrCnt > 0 ? ` (đã sửa ${fixedErrCnt} lỗi hiển thị KaTeX)` : '';
              const modeNote = (!useAi || aiErrorMsg) ? ' [Chuẩn hóa SGK nhanh]' : '';
              ExamApp.App.showToast(`✅ Đã chuẩn hóa công thức cho ${updatedObjs.length}/${allQ.length} câu hỏi${errNote}${modeNote} (${activeSetLabel}) và cập nhật Ngân hàng!`, 'success');
            } else {
              ExamApp.App.showToast(`✅ Đã rà soát ${allQ.length} câu hỏi (${activeSetLabel}) — toàn bộ công thức đã đúng chuẩn SGK${errsAfter > 0 ? ` (còn ${errsAfter} lỗi cần bấm "✏️ Sửa câu" để chỉnh tay)` : ''}!`, errsAfter > 0 ? 'warn' : 'success');
            }
            render(container);
          } finally {
            normBtn.disabled = false;
            normBtn.textContent = '🔧 AI chuẩn hóa công thức';
          }
        };

        const hasKey = Boolean(ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey());
        if (hasKey) {
          await runFullNormalize(true);
        } else {
          // Chưa có API Key -> vẫn chạy chuẩn hóa SGK & sửa lỗi KaTeX (\bvec, \tg, \hoac, tọa độ...) ngay lập tức!
          await runFullNormalize(false);
        }
      });
    }

    container.querySelector('#btnAiGenerateSimilar').addEventListener('click', () => {
      openSimilarExamModal(profile, origData, { sourceSet: activeExamSet });
    });

    container.querySelector('#btnCopyAllExam').addEventListener('click', async () => {
      const blocks = [];
      const addSection = (title, typeKey, arr) => {
        if (!arr || arr.length === 0) return;
        blocks.push(title);
        arr.forEach((q, idx) => blocks.push(formatSlotQuestionText(q, typeKey, idx + 1, showSolutionsInSlots)));
      };
      addSection(`PHẦN ${origPartRom.mcq || 'I'}. TRẮC NGHIỆM NHIỀU PHƯƠNG ÁN LỰA CHỌN`, 'mcq', origData.mcq);
      addSection(`PHẦN ${origPartRom.tf || 'II'}. TRẮC NGHIỆM ĐÚNG – SAI`, 'tf', origData.tf);
      addSection(`PHẦN ${origPartRom.short || 'III'}. TRẢ LỜI NGẮN`, 'short', origData.short);
      addSection(`PHẦN ${origPartRom.essay || 'IV'}. TỰ LUẬN`, 'essay', origData.essay);
      if (blocks.length === 0) {
        ExamApp.App.showToast('Đề chưa có câu hỏi nào để copy.', 'warn');
        return;
      }
      await copyTextToClipboard(blocks.join('\n\n'));
      ExamApp.App.showToast(`Đã copy toàn bộ đề (${showSolutionsInSlots ? 'kèm đáp án & lời giải' : 'không kèm đáp án'}) vào bộ nhớ tạm!`, 'success');
    });

    const buildSlotLock = (t, idx) => {
      const reqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
        ? ExamApp.Mixer.getMatrixRequirements(profile)
        : { mcq: [], tf: [], short: [], essay: [] };
      const slotReq = (reqs[t] || [])[idx] || {};
      const typeNames = { mcq: 'Nhiều lựa chọn', tf: 'Đúng – Sai', short: 'Trả lời ngắn', essay: 'Tự luận' };
      return {
        slotLabel: `${typeNames[t] || t} · Câu ${idx + 1}`,
        subject: profile.meta.subject,
        grade: Number(profile.meta.grade),
        type: t,
        chapterId: slotReq.chapterId || (slotReq.chapterIds ? Array.from(slotReq.chapterIds)[0] : '') || '',
        unitId: slotReq.unitId || (slotReq.unitIds ? Array.from(slotReq.unitIds)[0] : '') || '',
        unitName: slotReq.unitName || (slotReq.unitNames ? Array.from(slotReq.unitNames).join(' · ') : '') || '',
        level: slotReq.level || 'hieu',
        tfLevels: (t === 'tf' && Array.isArray(slotReq.items) && slotReq.items.length === 4)
          ? slotReq.items.map(it => it.level || 'hieu')
          : (Array.isArray(slotReq.tfLevels) ? slotReq.tfLevels : undefined)
      };
    };

    container.querySelectorAll('.btn-slot-edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-type');
        const idx = Number(btn.getAttribute('data-idx'));
        const curAssigned = ExamApp.Mixer.getAssignedObj(profile, activeExamSet);
        const qid = (curAssigned[t] || [])[idx];
        const q = qid ? ExamApp.Store.getQuestionById(qid) : null;
        if (!q || !ExamApp.UI.Bank || typeof ExamApp.UI.Bank.openQuestionEditor !== 'function') return;
        const slotLock = buildSlotLock(t, idx);
        ExamApp.UI.Bank.openQuestionEditor(q, (savedQ) => {
          if (savedQ && savedQ.id && savedQ.id !== q.id) {
            const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, activeExamSet);
            if (!Array.isArray(targetAssigned[t])) targetAssigned[t] = [];
            targetAssigned[t][idx] = savedQ.id;
            ExamApp.Mixer.setAssignedObj(profile, activeExamSet, targetAssigned);
          }
          if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
            ExamApp.Store.syncSpecWithMatrixAndExam(profile, { prioritizeQuestion: savedQ || q });
          }
          ExamApp.Mixer.setVariantsArr(profile, activeExamSet, []);
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
          render(container);
        }, { slotLock });
      });
    });

    container.querySelectorAll('.btn-slot-create').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-type');
        const idx = Number(btn.getAttribute('data-idx'));
        if (!ExamApp.UI.Bank || typeof ExamApp.UI.Bank.openQuestionEditor !== 'function') return;
        const slotLock = buildSlotLock(t, idx);
        const reqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
          ? ExamApp.Mixer.getMatrixRequirements(profile)
          : { mcq: [], tf: [], short: [], essay: [] };
        const slotReq = (reqs[t] || [])[idx] || {};
        const draft = {
          subject: slotLock.subject,
          grade: slotLock.grade,
          chapterId: slotLock.chapterId,
          unitId: slotLock.unitId,
          type: t,
          level: slotLock.level,
          competency: slotReq.competency || ExamApp.Presets.getDefaultCompCode(profile.meta.subject),
          content: '',
          options: t === 'mcq' ? ['', '', '', ''] : undefined,
          answer: t === 'mcq' ? 'A' : '',
          tfItems: t === 'tf' ? [
            { text: '', correct: true, level: (slotLock.tfLevels && slotLock.tfLevels[0]) || 'biet' },
            { text: '', correct: true, level: (slotLock.tfLevels && slotLock.tfLevels[1]) || 'hieu' },
            { text: '', correct: false, level: (slotLock.tfLevels && slotLock.tfLevels[2]) || 'hieu' },
            { text: '', correct: false, level: (slotLock.tfLevels && slotLock.tfLevels[3]) || 'vd' }
          ] : undefined,
          rubric: t === 'essay' ? [{ step: '', point: 0.5 }, { step: '', point: 0.5 }] : undefined
        };
        ExamApp.UI.Bank.openQuestionEditor(draft, (savedQ) => {
          if (savedQ && savedQ.id) {
            const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, activeExamSet);
            if (!Array.isArray(targetAssigned[t])) targetAssigned[t] = [];
            targetAssigned[t][idx] = savedQ.id;
            ExamApp.Mixer.setAssignedObj(profile, activeExamSet, targetAssigned);
            if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
              ExamApp.Store.syncSpecWithMatrixAndExam(profile, { prioritizeQuestion: savedQ });
            }
            ExamApp.Mixer.setVariantsArr(profile, activeExamSet, []);
            ExamApp.Store.save();
          }
          ExamApp.App.refreshHeader();
          render(container);
        }, { slotLock });
      });
    });

    container.querySelectorAll('.btn-slot-copy').forEach(btn => {
      btn.addEventListener('click', async () => {
        const t = btn.getAttribute('data-type');
        const idx = Number(btn.getAttribute('data-idx'));
        const q = (origData[t] || [])[idx];
        if (!q) return;
        await copyTextToClipboard(formatSlotQuestionText(q, t, idx + 1, showSolutionsInSlots));
        const old = btn.textContent;
        btn.textContent = '✓ Đã copy';
        ExamApp.App.showToast(`Đã copy Câu ${idx + 1} vào bộ nhớ tạm!`, 'success');
        setTimeout(() => { btn.textContent = old; }, 1400);
      });
    });

    container.querySelectorAll('.btn-slot-pick').forEach(btn => {
      btn.addEventListener('click', () => {
        openManualPickModal(profile, btn.getAttribute('data-type'), Number(btn.getAttribute('data-idx')), () => {
          ExamApp.App.refreshHeader();
          render(container);
        }, activeExamSet);
      });
    });

    container.querySelectorAll('.btn-slot-ai-fix').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-type');
        const idx = Number(btn.getAttribute('data-idx'));
        const reqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
          ? ExamApp.Mixer.getMatrixRequirements(profile)
          : { mcq: [], tf: [], short: [], essay: [] };
        const slotReq = (reqs[type] || [])[idx];
        if (!slotReq) return;
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          const oldTxt = btn.textContent;
          btn.disabled = true;
          btn.textContent = '⏳ AI đang tạo câu chuẩn...';
          try {
            const curQ = (origData[type] || [])[idx];
            const firstUnitId = slotReq.unitId || (slotReq.unitIds ? Array.from(slotReq.unitIds)[0] : '');
            const firstUnitName = slotReq.unitName || (slotReq.unitNames ? Array.from(slotReq.unitNames).join(' · ') : '');
            const slotSpec = {
              type,
              slotIdx: idx,
              number: idx + 1,
              unitId: firstUnitId,
              chapterId: slotReq.chapterId || '',
              unitName: firstUnitName,
              level: slotReq.level || 'hieu',
              competency: slotReq.competency || (Array.isArray(slotReq.tfCompetencies) ? slotReq.tfCompetencies[0] : '') || ExamApp.Presets.getDefaultCompCode(profile.meta.subject),
              yccd: slotReq.yccd || '',
              tfLevels: slotReq.tfLevels,
              tfCompetencies: slotReq.tfCompetencies,
              avoidContent: curQ ? curQ.content : ''
            };
            const generated = await ExamApp.GeminiAI.generateQuestionsForGaps(profile, [slotSpec]);
            if (!Array.isArray(generated) || generated.length === 0) {
              throw new Error('AI chưa trả về câu hỏi hợp lệ. Vui lòng thử lại.');
            }
            const cleanQ = alignQuestionWithSlotSpec(
              Object.assign({ sourceFile: 'AI_khop_ma_tran' }, generated[0]),
              slotSpec,
              profile
            );
            const [savedQ] = persistExamQuestionsToBank([cleanQ]);
            const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, activeExamSet);
            targetAssigned[type][idx] = savedQ.id;
            ExamApp.Mixer.setAssignedObj(profile, activeExamSet, targetAssigned);
            ExamApp.Mixer.setVariantsArr(profile, activeExamSet, []);
            ExamApp.Store.save();
            ExamApp.App.refreshHeader();
            ExamApp.App.showToast(`✨ AI đã thay Câu ${idx + 1} (${activeSetLabel}) khớp 100% Ma trận – Đặc tả và cập nhật vào Ngân hàng!`, 'success');
            render(container);
          } catch (err) {
            ExamApp.App.showToast(err.message || 'Lỗi AI sửa câu hỏi.', 'error');
            btn.disabled = false;
            btn.textContent = oldTxt;
          }
        });
      });
    });

    container.querySelector('#btnGenerateVariants').addEventListener('click', () => {
      const srcCount = mixOrigData.mcq.length + mixOrigData.tf.length + mixOrigData.short.length + mixOrigData.essay.length;
      if (srcCount === 0) {
        ExamApp.App.showToast(`${mixSetLabel} chưa có câu hỏi nào để trộn. Thầy hãy bốc hoặc sinh câu hỏi cho ${mixSetLabel} trước!`, 'warn');
        return;
      }
      const codes = container.querySelector('#mixCodes').value.split(',').map(s => s.trim()).filter(Boolean);
      if (codes.length === 0) {
        ExamApp.App.showToast('Vui lòng nhập ít nhất 1 mã đề.', 'warn');
        return;
      }
      const vars = ExamApp.Mixer.generateVariants(profile, bank, {
        examSet: mixExamSet,
        codes,
        shuffleMcqOrder: container.querySelector('#chkMixMcqOrd').checked,
        shuffleMcqOptions: container.querySelector('#chkMixMcqOpt').checked,
        shuffleTfOrder: container.querySelector('#chkMixTfOrd').checked,
        shuffleTfStatements: container.querySelector('#chkMixTfStmt').checked,
        shuffleShortOrder: container.querySelector('#chkMixShortOrd').checked,
        shuffleEssayOrder: container.querySelector('#chkMixEssayOrd').checked
      });
      previewMode = `${mixExamSet === 'backup' ? 'BACKUP' : 'OFFICIAL'}::${vars[0].code}`;
      ExamApp.App.showToast(`Đã trộn xong ${vars.length} mã đề riêng cho ${mixSetLabel} chuẩn CV 7991.`, 'success');
      render(container);
    });

    container.querySelector('#selPreviewVariant').addEventListener('change', (e) => {
      previewMode = e.target.value;
      render(container);
    });

    const wfModeSel = container.querySelector('#examWordFormulaMode');
    if (wfModeSel) {
      wfModeSel.addEventListener('change', (e) => {
        ExamApp.Store.getState().settings.wordFormulaMode = e.target.value;
        ExamApp.Store.save();
      });
    }

    const printBtn = container.querySelector('#btnPrintExamPreview');
    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }

    container.querySelector('#btnDownloadThisExamDocx').addEventListener('click', async () => {
      const isAnsKeyView = (previewMode === 'ANSWER_KEY' || previewMode === 'BACKUP_ANSWER_KEY');
      const docxOpts = Object.assign(
        { examSet: targetExamSet },
        (!isAnsKeyView && lastMeasuredExamPages > 0) ? { actualPages: lastMeasuredExamPages } : {}
      );
      await ExamApp.DocxExport.exportExamDocx(targetProfile, targetData, docxOpts);
      ExamApp.App.showToast(`Đang tải file Word ${targetExamSet === 'backup' ? 'Đề DỰ PHÒNG' : 'Đề CHÍNH THỨC'} (không kèm đáp án)...`, 'success');
    });

    container.querySelector('#btnDownloadThisKeyDocx').addEventListener('click', () => {
      const useAllVariants = (
        previewMode === 'ANSWER_KEY' || previewMode === 'GỐC' || previewMode === 'GỐC_SOL' ||
        previewMode === 'BACKUP_ANSWER_KEY' || previewMode === 'BACKUP_GỐC' || previewMode === 'BACKUP_GỐC_SOL' ||
        previewMode.startsWith('PROFILE::')
      ) && targetVariants.length > 0;
      const keyArg = useAllVariants ? targetVariants : [targetData];
      ExamApp.DocxExport.exportAnswerKeyDocx(targetProfile, keyArg);
      ExamApp.App.showToast(useAllVariants ? 'Đang tải file Word Đáp án tổng hợp theo mẫu Trường...' : 'Đang tải file Word Đáp án & Hướng dẫn chấm...', 'success');
    });

    container.querySelector('#btnGoExport').addEventListener('click', () => ExamApp.App.switchTab('export'));
    const previewGoExportBtn = container.querySelector('#btnPreviewGoExport');
    if (previewGoExportBtn) {
      previewGoExportBtn.addEventListener('click', () => ExamApp.App.switchTab('export'));
    }

    container.querySelector('#btnReAuditExam').addEventListener('click', () => {
      lastAuditAiHtml = '';
      render(container);
      ExamApp.App.showToast('Đã kiểm tra lại toàn bộ Ma trận – Đặc tả – Đề gốc & Đề trộn.', 'success');
    });

    container.querySelector('#btnExamReviewMinutes').addEventListener('click', () => {
      ExamApp.DocxExport.exportReviewMinutesDocx(profile);
      ExamApp.App.showToast('Đang tải Biên bản phản biện (.docx)...', 'success');
    });

    container.querySelector('#btnReviewAiExam').addEventListener('click', () => {
      ExamApp.App.ensureAiKeyOrPrompt(async () => {
        const box = container.querySelector('#examAiReviewOutputBox');
        const btn = container.querySelector('#btnReviewAiExam');
        const oldTxt = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'AI đang phản biện đề...';
        box.style.display = 'block';
        box.textContent = 'AI đang đọc Ma trận, Đặc tả và toàn bộ câu hỏi trong Đề kiểm tra để phản biện...';
        try {
          const msg = await ExamApp.GeminiAI.reviewExamWithAI(profile);
          lastAiReviewText = msg;
          box.textContent = msg;
          ExamApp.App.showToast('Đã hoàn tất phản biện đề kiểm tra!', 'success');
        } catch (err) {
          box.textContent = err.message;
          ExamApp.App.showToast('Lỗi gọi AI phản biện.', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = oldTxt;
        }
      });
    });

    const runAiResolveAudit = (triggerBtn) => {
      ExamApp.App.ensureAiKeyOrPrompt(async () => {
        const box = container.querySelector('#auditAiResultBox');
        const allFixBtns = [container.querySelector('#btnAiFixAuditWarnings'), ...container.querySelectorAll('.btn-ai-fix-one')].filter(Boolean);
        const setBusy = (text) => {
          allFixBtns.forEach(b => { b.disabled = true; });
          if (triggerBtn) triggerBtn.textContent = text;
          if (box) {
            box.style.display = 'block';
            box.innerHTML = `<div style="color:#1e3a8a;font-weight:600;">⏳ ${esc(text)}</div>`;
          }
        };

        const curBank = ExamApp.Store.getState().questionBank || [];
        const beforeAudit = ExamApp.Store.auditProfile(profile, curBank);
        const countIssues = (aud) => {
          const fs = (aud && aud.findings) || [];
          return {
            errs: fs.filter(f => f.level === 'error').length,
            warns: fs.filter(f => f.level === 'warn').length
          };
        };
        const beforeCnt = countIssues(beforeAudit);
        const hadVariantsBefore = Array.isArray(profile.mixedVariants) && profile.mixedVariants.length > 0;
        const prevVariantCodes = hadVariantsBefore ? profile.mixedVariants.map(v => v.code).filter(Boolean) : [];
        const logs = { setup: [], matrix: [], spec: [], exam: [] };
        let adviceArr = [];
        let srcArr = [];
        let aiSpecErrMsg = '';
        let aiExamErrMsg = '';

        try {
          if (ExamApp.Store && typeof ExamApp.Store.pushProfileSnapshot === 'function') {
            ExamApp.Store.pushProfileSnapshot(profile, 'AI điều chỉnh câu hỏi (giữ nguyên Ma trận)');
          }

          // BƯỚC 1/4: KHÓA NGUYÊN Thiết lập (Tab 1) & Ma trận (Tab 2) ban đầu; chỉ bổ sung YCCĐ/mã năng lực còn thiếu ở Bảng đặc tả (Tab 3)
          setBusy('Bước 1/4: Giữ nguyên Thiết lập & Ma trận ban đầu, chuẩn hóa Đặc tả...');
          const r1 = ExamApp.Store.autoRepairSetupAndMatrix(profile, { preserveSetupAndMatrix: true });
          if (r1.specActions.length) logs.spec.push(...r1.specActions);

          // BƯỚC 2/4: Tra cứu CT 2018 bằng AI để hoàn thiện Bảng đặc tả (YCCĐ & Năng lực — không sửa Ma trận)
          setBusy('Bước 2/4: AI đối chiếu CT 2018 hoàn thiện Bảng đặc tả...');
          const midAudit = ExamApp.Store.auditProfile(profile, ExamApp.Store.getState().questionBank);
          try {
            const res = await ExamApp.GeminiAI.resolveAuditWarningsWithAI(profile, midAudit);
            let appliedYccd = 0;
            let appliedComp = 0;
            const validCompSet = new Set((ExamApp.Presets.getCompetenciesBySubject(profile.meta.subject) || []).map(c => c.code));
            const patches = Array.isArray(res && res.specPatches) ? res.specPatches : [];
            patches.forEach(p => {
              const row = (profile.matrixRows || []).find(r => r.id === p.rowId);
              if (!row) return;
              row.yccd = row.yccd || { biet: '', hieu: '', vd: '' };
              if (p.yccd) {
                ['biet', 'hieu', 'vd'].forEach(lv => {
                  if (p.yccd[lv] && !String(row.yccd[lv] || '').trim()) {
                    row.yccd[lv] = String(p.yccd[lv]).trim();
                    appliedYccd++;
                  }
                });
              }
              row.compCodes = row.compCodes || {};
              if (p.compCodes && typeof p.compCodes === 'object') {
                Object.entries(p.compCodes).forEach(([k, code]) => {
                  const cleanCode = String(code || '').trim();
                  if (cleanCode && validCompSet.has(cleanCode) && (!row.compCodes[k] || !validCompSet.has(row.compCodes[k]))) {
                    row.compCodes[k] = cleanCode;
                    appliedComp++;
                  }
                });
              }
            });
            if (appliedYccd > 0 || appliedComp > 0) {
              ExamApp.Store.save();
              logs.spec.push(`AI đã bổ sung thêm ${appliedYccd} YCCĐ và ${appliedComp} mã năng lực chuẩn CT 2018.`);
            }
            adviceArr = Array.isArray(res && res.advice) ? res.advice : [];
            srcArr = Array.isArray(res && res.sources) ? res.sources : [];
          } catch (aiErr) {
            aiSpecErrMsg = aiErr.message || 'Không kết nối được AI ở bước tra cứu Đặc tả.';
          }

          // BƯỚC 3/4: Đồng bộ Đề gốc (cả Chính thức & Dự phòng) khớp chặt Ma trận – Đặc tả ban đầu, AI sinh/thay câu lệch & lưu vào Ngân hàng
          setBusy('Bước 3/4: Điều chỉnh câu hỏi Đề gốc khớp chặt Thiết lập & Ma trận ban đầu...');
          const allBankModifiedQs = [];
          const hasBackupAny = ['mcq', 'tf', 'short', 'essay'].some(t =>
            (ExamApp.Mixer.getAssignedObj(profile, 'backup')[t] || []).some(Boolean)
          );
          const setsToFix = ['official'];
          if (activeExamSet === 'backup' || hasBackupAny) setsToFix.push('backup');

          const countMismatchedInSet = (setKey) => {
            const reqsNow = ExamApp.Mixer.getMatrixRequirements(profile);
            const asgNow = ExamApp.Mixer.getAssignedObj(profile, setKey);
            let bad = 0;
            ['mcq', 'tf', 'short', 'essay'].forEach(t => {
              (reqsNow[t] || []).forEach((sReq, idx) => {
                const qid = (asgNow[t] || [])[idx];
                const q = qid ? ExamApp.Store.getQuestionById(qid) : null;
                if (!q || !isSlotMatchingMatrix(q, sReq, t)) bad++;
              });
            });
            return bad;
          };

          const hasAuditExamIssue = beforeAudit.findings.some(f => f.level !== 'ok' && (
            f.category === 'Bộ ba thống nhất'
            || f.category === 'Độ chính xác Đề gốc'
            || String(f.category || '').startsWith('Đề gốc Dự phòng')
            || String(f.category || '').startsWith('Đề trộn & Đáp án sau trộn')
          ));

          for (let sIdx = 0; sIdx < setsToFix.length; sIdx++) {
            const setKey = setsToFix[sIdx];
            const setLbl = setKey === 'backup' ? 'Đề Dự phòng' : 'Đề Chính thức';
            const badCnt = countMismatchedInSet(setKey);
            if (!hasAuditExamIssue && badCnt === 0) continue;

            const syncRes = ExamApp.Mixer.syncAssignedWithMatrix(
              profile,
              ExamApp.Store.getState().questionBank,
              {
                examSet: setKey,
                strictMatchUnitLevel: true,
                avoidOtherSet: true,
                avoidUsedMonths: avoidUsed12m ? 12 : 0,
                approvedOnly: approvedBankOnly
              }
            );
            if (syncRes.removed > 0 || syncRes.picked > 0) {
              ExamApp.Store.save();
              const parts = [];
              if (syncRes.kept > 0) parts.push(`giữ ${syncRes.kept} câu hợp lệ`);
              if (syncRes.picked > 0) parts.push(`đổi/bốc ${syncRes.picked} câu khớp Ma trận từ Ngân hàng`);
              if (syncRes.removed > 0) parts.push(`gỡ ${syncRes.removed} vị trí lệch Ma trận/trùng/thừa`);
              logs.exam.push(`[${setLbl}] Đồng bộ khớp Ma trận – Đặc tả: ${parts.join(', ')}.`);
            }

            if (syncRes.missing.length > 0) {
              let totalGenerated = 0;
              let guard = 0;
              let remainingGaps = syncRes.missing.slice();
              while (remainingGaps.length > 0 && guard < 4) {
                guard++;
                const batch = remainingGaps.slice(0, 8);
                setBusy(`Bước 3/4: AI đang đề xuất ${batch.length} câu chuẩn Ma trận – Đặc tả cho ${setLbl} (lượt ${guard})...`);
                try {
                  const generated = await ExamApp.GeminiAI.generateQuestionsForGaps(profile, batch);
                  let addedThisRound = 0;
                  const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, setKey);
                  (generated || []).forEach((gq, gIdx) => {
                    const arrType = (gq && gq.type) || (batch[gIdx] && batch[gIdx].type) || 'mcq';
                    const arr = targetAssigned[arrType] || [];
                    const matchingGap = remainingGaps.find(g => g.type === arrType && g.unitId === gq.unitId && g.level === gq.level && arr[g.slotIdx] == null)
                      || remainingGaps.find(g => g.type === arrType && arr[g.slotIdx] == null)
                      || batch[gIdx];
                    const cleanQ = alignQuestionWithSlotSpec(
                      Object.assign({ sourceFile: 'AI_dieu_chinh_ma_tran' }, gq),
                      matchingGap || { type: arrType },
                      profile
                    );
                    const savedQ = ExamApp.Store.upsertQuestion(cleanQ, { skipSave: true, skipEmit: true });
                    allBankModifiedQs.push(savedQ);
                    const targetArr = targetAssigned[savedQ.type] || [];
                    if (matchingGap && matchingGap.type === savedQ.type && typeof matchingGap.slotIdx === 'number') {
                      targetArr[matchingGap.slotIdx] = savedQ.id;
                    } else {
                      const emptyIdx = targetArr.indexOf(null);
                      if (emptyIdx >= 0) targetArr[emptyIdx] = savedQ.id;
                      else targetArr.push(savedQ.id);
                    }
                    targetAssigned[savedQ.type] = targetArr;
                    addedThisRound++;
                    totalGenerated++;
                  });
                  ExamApp.Mixer.setAssignedObj(profile, setKey, targetAssigned);
                  ExamApp.Store.save();
                  if (addedThisRound === 0) break;
                  remainingGaps = ExamApp.Mixer.findMissingSlots(profile, ExamApp.Store.getState().questionBank, setKey);
                } catch (gapErr) {
                  aiExamErrMsg = gapErr.message || 'Lỗi AI khi sinh câu hỏi phù hợp Ma trận – Đặc tả.';
                  break;
                }
              }
              if (totalGenerated > 0) {
                logs.exam.push(`[${setLbl}] AI đã đề xuất & thay thế ${totalGenerated} câu mới chuẩn 100% Ma trận – Đặc tả và cập nhật vào Ngân hàng.`);
              }
            }
          }

          // Sửa offline các lỗi Đề gốc (đáp án dạng text "$[160; 165)$" -> "C", LaTeX, thang điểm Tự luận...)
          const repOff = ExamApp.Store.repairOriginalExamOffline(profile);
          if (repOff.actions.length) logs.exam.push(...repOff.actions);

          // Thu thập các câu hỏi lỗi trên cả Đề Chính thức & Dự phòng kèm yêu cầu Ma trận – Đặc tả của từng vị trí
          const reqsForFix = ExamApp.Mixer.getMatrixRequirements(profile);
          const slotReqByQid = new Map();
          setsToFix.forEach(sk => {
            const asg = ExamApp.Mixer.getAssignedObj(profile, sk);
            ['mcq', 'tf', 'short', 'essay'].forEach(t => {
              (asg[t] || []).forEach((qid, idx) => {
                if (qid && !slotReqByQid.has(qid) && reqsForFix[t] && reqsForFix[t][idx]) {
                  slotReqByQid.set(qid, Object.assign({ type: t }, reqsForFix[t][idx]));
                }
              });
            });
          });

          if (repOff.unresolvedIds.length > 0) {
            const bankNow = ExamApp.Store.getState().questionBank || [];
            const flaggedQs = repOff.unresolvedIds
              .map(id => bankNow.find(q => q.id === id))
              .filter(Boolean)
              .map((q, idx) => {
                const sReq = slotReqByQid.get(q.id) || null;
                const mismatch = sReq && !isSlotMatchingMatrix(q, sReq, q.type)
                  ? `Câu hiện lệch Ma trận – Đặc tả (cần khớp bài "${sReq.unitName || ''}", mức "${sReq.level || ''}").`
                  : '';
                return Object.assign({}, q, {
                  slotLabel: `Câu lỗi #${idx + 1}`,
                  _slotReq: sReq,
                  _matrixMismatchReason: mismatch || undefined
                });
              });

            if (flaggedQs.length > 0) {
              setBusy(`Bước 3/4: AI đang tự giải & sửa ${flaggedQs.length} câu hỏi lỗi khớp Ma trận – Đặc tả...`);
              try {
                const aiFixed = await ExamApp.GeminiAI.auditAndFixBankQuestions(
                  flaggedQs,
                  (pg) => setBusy(`Bước 3/4: AI sửa lỗi Đề gốc (${pg.done}/${pg.total} câu)...`),
                  {
                    mode: 'exam_original',
                    subject: profile.meta.subject,
                    grade: profile.meta.grade,
                    examTitle: profile.meta.examType
                  }
                );
                let aiOrigApplied = 0;
                (aiFixed || []).forEach(r => {
                  if (r && r.fixed) {
                    const storeQ = ExamApp.Store.getQuestionById(r.id);
                    const sReq = slotReqByQid.get(r.id) || null;
                    if (storeQ && applyOrigAccuracyFixToQuestion(storeQ, r.fixed, sReq, profile)) {
                      allBankModifiedQs.push(storeQ);
                      aiOrigApplied++;
                    }
                  }
                });
                if (aiOrigApplied > 0) {
                  ExamApp.Store.repairOriginalExamOffline(profile);
                  logs.exam.push(`AI đã tự giải kiểm chứng, điều chỉnh ${aiOrigApplied} câu hỏi chuẩn Ma trận – Đặc tả và cập nhật vào Ngân hàng.`);
                }
              } catch (fixErr) {
                aiExamErrMsg = aiExamErrMsg || fixErr.message || 'Lỗi AI khi sửa câu hỏi Đề gốc.';
              }
            }
          }

          if (allBankModifiedQs.length > 0) {
            persistExamQuestionsToBank(allBankModifiedQs);
          }
          if (typeof ExamApp.Store.syncSpecWithMatrixAndExam === 'function') {
            ExamApp.Store.syncSpecWithMatrixAndExam(profile);
          }

          // BƯỚC 4/4: Đồng bộ Trộn lại các mã đề (Chính thức & Dự phòng nếu có) & Kiểm định lại toàn bộ Hồ sơ bộ ba
          setBusy('Bước 4/4: Đồng bộ Đề trộn & kiểm định lại toàn bộ quy trình...');
          const hadBackupVariantsBefore = Array.isArray(profile.backupMixedVariants) && profile.backupMixedVariants.length > 0;
          const prevBackupCodes = hadBackupVariantsBefore ? profile.backupMixedVariants.map(v => v.code).filter(Boolean) : [];
          const mixOptsBase = {
            shuffleMcqOrder: container.querySelector('#chkMixMcqOrd') ? container.querySelector('#chkMixMcqOrd').checked : true,
            shuffleMcqOptions: container.querySelector('#chkMixMcqOpt') ? container.querySelector('#chkMixMcqOpt').checked : true,
            shuffleTfOrder: container.querySelector('#chkMixTfOrd') ? container.querySelector('#chkMixTfOrd').checked : true,
            shuffleTfStatements: container.querySelector('#chkMixTfStmt') ? container.querySelector('#chkMixTfStmt').checked : false,
            shuffleShortOrder: container.querySelector('#chkMixShortOrd') ? container.querySelector('#chkMixShortOrd').checked : true,
            shuffleEssayOrder: container.querySelector('#chkMixEssayOrd') ? container.querySelector('#chkMixEssayOrd').checked : false
          };

          const hasOrigNow = ['mcq', 'tf', 'short', 'essay'].some(t =>
            (profile.assignedQuestions && profile.assignedQuestions[t] || []).some(Boolean)
          );
          const hasBackupNow = ['mcq', 'tf', 'short', 'essay'].some(t =>
            (ExamApp.Mixer.getAssignedObj(profile, 'backup')[t] || []).some(Boolean)
          );
          const needsRemixOfficial = hasOrigNow && (
            hadVariantsBefore ||
            r1.changed ||
            logs.exam.length > 0 ||
            allBankModifiedQs.length > 0 ||
            profile._variantsStale === true ||
            beforeAudit.findings.some(f => String(f.category || '').startsWith('Đề trộn & Đáp án sau trộn') && f.level !== 'ok')
          );

          if (needsRemixOfficial) {
            const mixInp = container.querySelector('#mixCodes');
            const inputCodes = mixInp ? mixInp.value.split(',').map(s => s.trim()).filter(Boolean) : [];
            const codes = prevVariantCodes.length > 0
              ? prevVariantCodes
              : (inputCodes.length > 0 && mixExamSet === 'official' ? inputCodes : ExamApp.Mixer.getDefaultCodes(profile, 'official'));
            ExamApp.Mixer.generateVariants(profile, ExamApp.Store.getState().questionBank, Object.assign({ examSet: 'official', codes }, mixOptsBase));
            logs.exam.push(`Đã tự động trộn lại ${codes.length} mã đề Chính thức (${codes.join(', ')}) đồng bộ 100% với Đề gốc.`);
          }
          const needsRemixBackup = hasBackupNow && (
            hadBackupVariantsBefore ||
            profile._backupVariantsStale === true
          );
          if (needsRemixBackup) {
            const bCodes = prevBackupCodes.length > 0 ? prevBackupCodes : ExamApp.Mixer.getDefaultCodes(profile, 'backup');
            ExamApp.Mixer.generateVariants(profile, ExamApp.Store.getState().questionBank, Object.assign({ examSet: 'backup', codes: bCodes }, mixOptsBase));
            logs.exam.push(`Đã tự động trộn lại ${bCodes.length} mã đề Dự phòng (${bCodes.join(', ')}) đồng bộ 100% với Đề gốc.`);
          }
          ExamApp.Store.save();

          const afterAudit = ExamApp.Store.auditProfile(profile, ExamApp.Store.getState().questionBank);
          const afterCnt = countIssues(afterAudit);

          const renderGroupLog = (title, items) => items.length > 0
            ? `<div class="u-mt-6"><strong>${title}:</strong><ul style="margin:3px 0 0 18px;padding:0;">${items.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>`
            : '';

          const allOk = afterCnt.errs === 0 && afterCnt.warns === 0;
          const totalChanges = logs.spec.length + logs.exam.length;
          lastAuditAiHtml = `
            <div style="padding:8px 10px;border-radius:6px;margin-bottom:8px;background:${allOk ? '#ecfdf5' : '#fefce8'};border:1px solid ${allOk ? '#6ee7b7' : '#fde047'};color:${allOk ? '#065f46' : '#854d0e'};">
              <strong>✨ Kết quả rà soát &amp; điều chỉnh câu hỏi (giữ nguyên Thiết lập &amp; Ma trận ban đầu):</strong>
              Trước: <strong>${beforeCnt.errs} lỗi, ${beforeCnt.warns} lưu ý</strong> → Sau điều chỉnh: <strong>${afterCnt.errs} lỗi, ${afterCnt.warns} lưu ý</strong>
              ${allOk ? ' (Đạt chuẩn 100%!)' : ''}
            </div>
            <div style="padding:6px 10px;border-radius:6px;margin-bottom:8px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:12.5px;">
              🔒 <strong>Đã giữ nguyên 100% Thiết lập (Tab 1) &amp; Ma trận (Tab 2)</strong> thầy/cô đã cài đặt — chỉ điều chỉnh câu hỏi, Đề trộn và bổ sung YCCĐ Đặc tả cho phù hợp thiết lập ban đầu.
            </div>
            ${totalChanges > 0 ? `
              <div style="background:#fff;border:1px solid #cbd5e1;border-radius:6px;padding:8px 12px;margin-bottom:8px;">
                ${renderGroupLog('Bảng đặc tả (Tab 3)', logs.spec)}
                ${renderGroupLog('Đề gốc &amp; Đề trộn (Tab 4)', logs.exam)}
              </div>
            ` : '<div style="margin-bottom:6px;color:#334155;">Các câu hỏi &amp; Đề trộn đã khớp thiết lập ban đầu; nếu có lưu ý về Thiết lập/Ma trận, thầy/cô có thể tự chỉnh thủ công ở Tab 1 hoặc Tab 2.</div>'}
            ${(aiSpecErrMsg || aiExamErrMsg) ? `<div style="color:#b45309;font-size:12px;margin-bottom:6px;">⚠️ Lưu ý kết nối AI: ${esc([aiSpecErrMsg, aiExamErrMsg].filter(Boolean).join(' | '))}</div>` : ''}
            ${adviceArr.length > 0 ? `<div class="u-mt-6"><strong>Khuyến nghị chuyên môn từ AI:</strong><ul style="margin:3px 0 0 18px;padding:0;">${adviceArr.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
            ${srcArr.length > 0 ? `<div style="font-size:12px;color:#475569;margin-top:6px;"><strong>Nguồn CT 2018 tham chiếu:</strong> ${srcArr.map(s => esc(s)).join(' · ')}</div>` : ''}
          `;

          ExamApp.App.refreshHeader();
          ExamApp.App.showToast(
            allOk
              ? 'Đã rà soát & điều chỉnh câu hỏi khớp 100% Thiết lập & Ma trận ban đầu!'
              : `Đã điều chỉnh câu hỏi (giữ nguyên Ma trận ban đầu; còn ${afterCnt.errs} lỗi, ${afterCnt.warns} lưu ý).`,
            allOk ? 'success' : 'warn'
          );
          render(container);
        } catch (err) {
          if (box) box.innerHTML = `<span style="color:#b91c1c;">${esc(err.message)}</span>`;
          ExamApp.App.showToast('Lỗi trong quá trình rà soát & điều chỉnh.', 'error');
          allFixBtns.forEach(b => { b.disabled = false; });
          if (triggerBtn) triggerBtn.textContent = '✨ AI điều chỉnh câu hỏi (giữ nguyên Ma trận)';
        }
      });
    };

    const btnAiAudit = container.querySelector('#btnAiFixAuditWarnings');
    if (btnAiAudit) {
      btnAiAudit.addEventListener('click', () => runAiResolveAudit(btnAiAudit));
    }
    container.querySelectorAll('.btn-ai-fix-one').forEach(btn => {
      btn.addEventListener('click', () => runAiResolveAudit(btn));
    });
    container.querySelectorAll('.btn-jump-tab-from-audit').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-target-tab');
        if (target) ExamApp.App.switchTab(target);
      });
    });

    const fmtSel = container.querySelector('#examExcelFormat');
    const fmtNote = container.querySelector('#examExcelNote');
    fmtSel.addEventListener('change', () => {
      const f = ExamApp.Presets.EXCEL_FORMATS.find(x => x.id === fmtSel.value);
      if (f && fmtNote) fmtNote.textContent = f.note;
    });
    container.querySelector('#btnExamExportExcel').addEventListener('click', () => {
      const fname = ExamApp.XlsxExport.exportAnswerExcel(profile, fmtSel.value, mixExamSet);
      ExamApp.App.showToast(fmtSel.value === 'all' ? `Đã tải gói tất cả đáp án (${mixSetLabel}): ${fname}` : `Đã tạo file Excel (${mixSetLabel}): ${fname}`, 'success');
    });

    paginateA4Preview(container);
  }

  function buildOrigAccuracySnapshotHtml(q) {
    if (!q) return '';
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const visStyle = 'max-height:130px;max-width:100%;height:auto;';
    const safeSvg = (ExamApp.GraphBuilder && typeof ExamApp.GraphBuilder.getSafeVisualSvg === 'function')
      ? ExamApp.GraphBuilder.getSafeVisualSvg(q)
      : (q && q.svg || '');
    const visInner = (safeSvg && ExamApp.CloudBank && typeof ExamApp.CloudBank.svgToSafeImgHtml === 'function')
      ? ExamApp.CloudBank.svgToSafeImgHtml(safeSvg, visStyle)
      : ((q && q.imageDataUrl && String(q.imageDataUrl).trim().length >= 40 && String(q.imageDataUrl).trim().length <= 150000 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(String(q.imageDataUrl).trim()))
        ? `<img src="${String(q.imageDataUrl).trim()}" alt="Hình minh họa" style="${visStyle}" />`
        : '');
    const vis = visInner
      ? `<div class="svg-holder${(safeSvg && safeSvg.includes('data-kind="bbt"')) ? ' bbt-holder' : ''}" style="margin:6px 0;">${visInner}</div>`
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
      ansHtml = `<div class="u-mt-4"><strong>Đáp số:</strong> ${formatShortAnswerHtml(q.answer)}</div>`;
    } else if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      ansHtml = `<ul style="margin:4px 0 0 16px;padding:0;">${q.rubric.map(r => `<li>${renderRich(r.step || '')} (${esc(String(r.point || 0.25))}đ)</li>`).join('')}</ul>`;
    }
    const solHtml = q.solution ? `<div style="margin-top:4px;font-size:12px;color:#334155;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>` : '';
    return `<div>${renderRich(q.content || '')}</div>${vis}${ansHtml}${solHtml}`;
  }

  function applyOrigAccuracyFixToQuestion(origQ, fixed, slotReq, profile) {
    if (!origQ || !fixed) return false;
    if (fixed.content !== undefined && String(fixed.content).trim()) origQ.content = fixed.content;
    if (fixed.solution !== undefined) origQ.solution = fixed.solution;
    if (origQ.type === 'mcq') {
      if (Array.isArray(fixed.options) && fixed.options.length === 4) origQ.options = fixed.options.map(o => cleanOptText(o));
      if (fixed.answer && ['A', 'B', 'C', 'D'].includes(String(fixed.answer).toUpperCase())) {
        origQ.answer = String(fixed.answer).toUpperCase();
      }
    } else if (origQ.type === 'tf') {
      if (Array.isArray(fixed.tfItems) && fixed.tfItems.length === 4) {
        origQ.tfItems = fixed.tfItems.map(it => Object.assign({}, it, { text: cleanTfText(it.text || '') }));
      }
    } else if (origQ.type === 'short') {
      if (fixed.answer !== undefined) origQ.answer = String(fixed.answer);
    } else if (origQ.type === 'essay') {
      if (Array.isArray(fixed.rubric) && fixed.rubric.length > 0) origQ.rubric = fixed.rubric;
    }
    if (fixed.svg !== undefined) {
      origQ.svg = String(fixed.svg || '');
      if (origQ.svg) origQ.imageDataUrl = '';
    }
    if (slotReq && !isSlotMatchingMatrix(origQ, slotReq, origQ.type)) {
      alignQuestionWithSlotSpec(origQ, Object.assign({ type: origQ.type }, slotReq), profile);
    }
    return true;
  }

  function openOriginalExamAccuracyModal(profile, origData, onApplied, modalOpts) {
    const opts = modalOpts || {};
    const examSet = opts.examSet === 'backup' ? 'backup' : 'official';
    const focusDuplicates = Boolean(opts.focusDuplicates);
    const esc = ExamApp.MathRenderer.escapeHtml;
    const m = profile.meta || {};
    const expectedEssayUnitPt = Number(m.weights && m.weights.essayDefault) || 1;
    const lvNameMap = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' };

    const getCurOrigData = () => (
      ExamApp.Mixer && typeof ExamApp.Mixer.resolveOriginalExamData === 'function'
        ? ExamApp.Mixer.resolveOriginalExamData(profile, ExamApp.Store.getState().questionBank || [], examSet)
        : origData
    );

    const resolveUnitName = (q) => {
      if (!q) return '';
      const chapters = ExamApp.Store.getCurriculumBySubjectGrade(q.subject || m.subject || 'math', q.grade || m.grade || 12) || [];
      for (const ch of chapters) {
        const u = (ch.units || []).find(x => x.id === q.unitId);
        if (u) return u.name;
      }
      const row = (profile.matrixRows || []).find(r => r.unitId === q.unitId);
      return (row && row.unitName) || q.unitId || '';
    };

    let taggedList = [];
    let byKey = new Map();
    let preStructureIssuesById = new Map();
    let duplicateEntries = new Map(); // slotKey -> { item, duplicateOfLabel, similarity, reason, kind }

    const makeKey = (item) => `${item._slotType}|${item._slotIdx}|${item.id}`;

    const recomputeExamStructure = () => {
      const liveOrig = getCurOrigData();
      const rawAssigned = (ExamApp.Mixer && typeof ExamApp.Mixer.getAssignedObj === 'function')
        ? ExamApp.Mixer.getAssignedObj(profile, examSet)
        : { mcq: [], tf: [], short: [], essay: [] };
      const partRom = (ExamApp.Presets && ExamApp.Presets.getActivePartRomans)
        ? ExamApp.Presets.getActivePartRomans(liveOrig)
        : { mcq: 'I', tf: 'II', short: 'III', essay: 'IV' };
      const matrixReqs = (ExamApp.Mixer && typeof ExamApp.Mixer.getMatrixRequirements === 'function')
        ? ExamApp.Mixer.getMatrixRequirements(profile)
        : { mcq: [], tf: [], short: [], essay: [] };

      taggedList = [];
      const pushGroup = (idArr, typeKey, romLbl) => {
        (idArr || []).forEach((qid, idx) => {
          if (!qid) return;
          const q = ExamApp.Store.getQuestionById(qid);
          if (!q) return;
          const slotReq = (matrixReqs[typeKey] || [])[idx] || null;
          let mismatchReason = '';
          if (slotReq && !isSlotMatchingMatrix(q, slotReq, typeKey)) {
            const wantU = slotReq.unitName || (slotReq.unitNames ? Array.from(slotReq.unitNames).join(' · ') : 'bài học theo Ma trận');
            const wantLv = slotReq.level ? (lvNameMap[slotReq.level] || slotReq.level) : '4 ý Đ/S';
            mismatchReason = `Lệch Ma trận – Đặc tả (yêu cầu: ${wantU} · mức ${wantLv}).`;
          }
          taggedList.push(Object.assign({}, ExamApp.Store.clone(q), {
            _origRef: q,
            slotLabel: `Phần ${romLbl} – Câu ${idx + 1}`,
            _slotType: typeKey,
            _slotIdx: idx,
            _slotReq: slotReq,
            _matrixMismatchReason: mismatchReason || undefined
          }));
        });
      };
      pushGroup(rawAssigned.mcq, 'mcq', partRom.mcq || 'I');
      pushGroup(rawAssigned.tf, 'tf', partRom.tf || 'II');
      pushGroup(rawAssigned.short, 'short', partRom.short || 'III');
      pushGroup(rawAssigned.essay, 'essay', partRom.essay || 'IV');

      byKey = new Map(taggedList.map(it => [makeKey(it), it]));
      preStructureIssuesById = new Map();
      duplicateEntries = new Map();

      const otherSetIds = (ExamApp.Mixer && typeof ExamApp.Mixer.getOtherAssignedIdSet === 'function')
        ? ExamApp.Mixer.getOtherAssignedIdSet(profile, examSet)
        : new Set();
      const otherSetLabel = examSet === 'backup' ? 'Đề Chính thức' : 'Đề Dự phòng';

      const seenItems = [];
      taggedList.forEach(item => {
        const key = makeKey(item);
        const msgs = [];
        let dupMatch = null;

        for (let i = 0; i < seenItems.length; i++) {
          const prev = seenItems[i];
          if (prev.id === item.id) {
            dupMatch = { label: prev.slotLabel, sim: 1, msg: `Câu này bị trùng mã với ${prev.slotLabel} trong Đề gốc.` };
            break;
          }
          const sim = (ExamApp.Store && typeof ExamApp.Store.computeQuestionSimilarity === 'function')
            ? ExamApp.Store.computeQuestionSimilarity(prev, item)
            : (String(prev.content || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 140) === String(item.content || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 140) ? 1 : 0);
          if (sim >= 0.78) {
            const pct = Math.round(sim * 100);
            dupMatch = {
              label: prev.slotLabel,
              sim,
              msg: sim >= 0.995
                ? `Nội dung trùng hoàn toàn (100%) với ${prev.slotLabel}.`
                : `Nội dung gần giống (~${pct}%) với ${prev.slotLabel}.`
            };
            break;
          }
        }
        seenItems.push(item);

        if (dupMatch) {
          msgs.push(dupMatch.msg);
          duplicateEntries.set(key, {
            key,
            kind: 'duplicate',
            item,
            duplicateOfLabel: dupMatch.label,
            similarity: dupMatch.sim,
            reason: dupMatch.msg
          });
        } else if (otherSetIds.has(item.id)) {
          const overlapMsg = `Đang trùng câu hỏi với ${otherSetLabel}.`;
          msgs.push(overlapMsg);
          duplicateEntries.set(key, {
            key,
            kind: 'duplicate',
            item,
            duplicateOfLabel: otherSetLabel,
            similarity: 1,
            reason: overlapMsg
          });
        } else if (item._matrixMismatchReason) {
          msgs.push(item._matrixMismatchReason);
          duplicateEntries.set(key, {
            key,
            kind: 'mismatch',
            item,
            duplicateOfLabel: 'Ma trận – Đặc tả',
            similarity: 0,
            reason: item._matrixMismatchReason
          });
        }

        if (item.type === 'essay' && Array.isArray(item.rubric) && item.rubric.length > 0) {
          const sumPts = item.rubric.reduce((s, r) => s + (Number(r.point) || 0), 0);
          if (Math.abs(sumPts - expectedEssayUnitPt) > 0.26) {
            msgs.push(`Tổng điểm hướng dẫn chấm hiện là ${sumPts}đ (khác định mức ${expectedEssayUnitPt}đ/câu trên cấu hình).`);
          }
        }
        if (msgs.length > 0) preStructureIssuesById.set(key, msgs);
      });
    };

    recomputeExamStructure();

    if (taggedList.length === 0) {
      ExamApp.App.showToast('Đề gốc chưa có câu hỏi nào để kiểm tra. Thầy hãy bốc đề từ Ngân hàng hoặc tạo câu hỏi trước.', 'warn');
      return;
    }

    let onlyShowNeedsFix = true;
    let isRunning = false;
    let isDupAiRunning = false;
    let progressText = '';
    let dupStatusText = '';
    let checkMode = '';
    let checkResults = [];
    let autoSyncMatrixSpec = true;
    const checkedFixKeys = new Set();
    const proposedReplacements = new Map(); // slotKey -> { question, source: 'ai'|'bank', matrixNote }
    const checkedReplaceKeys = new Set();

    const enrichWithPreIssues = (results) => {
      return results.map((res, idx) => {
        const item = taggedList[idx] || taggedList.find(it => it.id === res.id);
        const key = item ? makeKey(item) : `${res.id}|${idx}`;
        const extra = item ? (preStructureIssuesById.get(key) || []) : [];
        const issues = [...extra, ...(Array.isArray(res.issues) ? res.issues : [])];
        const severity = extra.length > 0 && res.severity !== 'major' ? 'major' : res.severity;
        const status = issues.length > 0 || res.fixed ? 'needs_fix' : 'ok';
        return Object.assign({}, res, { _key: key, _slotLabel: item ? item.slotLabel : `Câu ${idx + 1}`, status, severity, issues });
      });
    };

    const pickBankReplacementForSlot = (dupEntry, excludeIds) => {
      const bank = ExamApp.Store.getState().questionBank || [];
      const item = dupEntry.item;
      const otherIds = (ExamApp.Mixer && typeof ExamApp.Mixer.getOtherAssignedIdSet === 'function')
        ? ExamApp.Mixer.getOtherAssignedIdSet(profile, examSet)
        : new Set();
      const usedNow = new Set(taggedList.map(x => x.id));
      otherIds.forEach(id => usedNow.add(id));
      (excludeIds || []).forEach(id => usedNow.add(id));

      const candidates = bank.filter(q => {
        if (!q || !q.content || usedNow.has(q.id)) return false;
        if (q.subject !== (m.subject || item.subject)) return false;
        if (Number(q.grade) !== Number(m.grade || item.grade)) return false;
        if (q.type !== item.type) return false;
        // Bảo đảm câu thay thế không trùng nội dung với bất kỳ câu nào đang có trên Đề gốc
        for (let i = 0; i < taggedList.length; i++) {
          const sim = ExamApp.Store.computeQuestionSimilarity(taggedList[i], q);
          if (sim >= 0.72) return false;
        }
        return true;
      });
      if (candidates.length === 0) return null;

      const slotReq = item._slotReq || {};
      const wantUnit = slotReq.unitId || item.unitId || '';
      const wantChap = slotReq.chapterId || item.chapterId || '';
      const wantLv = slotReq.level || item.level || 'hieu';

      candidates.sort((a, b) => {
        const score = (q) => {
          let s = 0;
          if (wantUnit && q.unitId === wantUnit) s += 40;
          else if (wantChap && q.chapterId === wantChap) s += 20;
          if (q.level === wantLv) s += 18;
          if (q.solution && q.solution.trim().length > 10) s += 6;
          return s;
        };
        return score(b) - score(a);
      });
      return candidates[0];
    };

    const buildDuplicateSectionHtml = () => {
      const dupList = Array.from(duplicateEntries.values());
      if (dupList.length === 0 && !focusDuplicates) return '';
      if (dupList.length === 0) {
        return `<div style="padding:12px 14px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;margin-bottom:10px;color:#15803d;font-size:13px;font-weight:600;">
          ✓ Đề gốc hiện tại không có câu hỏi nào bị trùng nội dung (0 câu trùng trong đề và 0 câu trùng với đề còn lại)!
        </div>`;
      }

      const proposedCnt = dupList.filter(d => proposedReplacements.has(d.key)).length;
      const misCnt = dupList.filter(d => d.kind === 'mismatch').length;
      const onlyDupCnt = dupList.length - misCnt;
      const sectionTitle = misCnt > 0 && onlyDupCnt > 0
        ? `🔁 Câu trùng (${onlyDupCnt}) & Lệch Ma trận – Đặc tả (${misCnt}) — AI đề xuất câu thay thế chuẩn Ma trận`
        : (misCnt > 0
          ? `🎯 Các câu lệch Ma trận – Đặc tả (${misCnt} câu) — AI đề xuất câu thay thế phù hợp`
          : `🔁 Mục các câu bị trùng nội dung (${dupList.length} câu) — AI đề xuất câu thay thế chuẩn Ma trận`);
      return `
        <div style="border:1.5px solid #c4b5fd;background:#faf5ff;border-radius:8px;padding:10px 12px;margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <div>
              <strong style="color:#5b21b6;font-size:13.5px;">${sectionTitle}</strong>
              ${proposedCnt > 0 ? `<span class="badge badge-biet" style="margin-left:6px;">Đã có ${proposedCnt}/${dupList.length} câu đề xuất thay thế</span>` : ''}
            </div>
            <div class="btn-group" style="gap:6px;">
              <button type="button" class="btn btn-xs" id="btnDupExamAiAll" style="background:#7c3aed;color:#fff;border-color:#7c3aed;" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>🤖 AI đề xuất câu chuẩn Ma trận (${dupList.length} câu)</button>
              <button type="button" class="btn btn-xs btn-soft" id="btnDupExamBankAll" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>📚 Đổi nhanh từ Ngân hàng</button>
            </div>
          </div>

          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;color:#1e3a8a;font-weight:600;margin-bottom:8px;">
            <input type="checkbox" id="chkDupSyncMatrixSpec" ${autoSyncMatrixSpec ? 'checked' : ''} ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>
            🔄 Đồng bộ Ma trận – Đặc tả &amp; tự động lưu câu thay thế vào Ngân hàng đề
          </label>

          ${dupStatusText ? `<div style="margin-bottom:8px;padding:7px 10px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:12.5px;color:#92400e;">${esc(dupStatusText)}</div>` : ''}

          <div style="max-height:330px;overflow-y:auto;padding-right:4px;display:flex;flex-direction:column;gap:8px;">
            ${dupList.map(dup => {
              const prop = proposedReplacements.get(dup.key);
              const hasProp = Boolean(prop && prop.question);
              const isChecked = hasProp && checkedReplaceKeys.has(dup.key);
              const origUnit = resolveUnitName(dup.item);
              const newUnit = hasProp ? resolveUnitName(prop.question) : '';
              const unitChanged = hasProp && ((prop.question.unitId || '') !== (dup.item.unitId || '') || (prop.question.level || '') !== (dup.item.level || ''));
              const pct = Math.round((dup.similarity || 1) * 100);
              const tagLabel = dup.kind === 'mismatch' ? '⚠️ Lệch Ma trận' : (pct >= 99 ? 'Trùng 100%' : `Giống ~${pct}%`);
              return `<div style="border:1px solid ${hasProp ? '#86efac' : '#fca5a5'};border-left:4px solid ${hasProp ? '#16a34a' : '#dc2626'};border-radius:6px;background:#fff;padding:8px 10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    ${hasProp ? `<input type="checkbox" class="chk-dup-exam-apply" data-key="${esc(dup.key)}" ${isChecked ? 'checked' : ''}>` : '⚠️'}
                    <strong>${esc(dup.item.slotLabel)}</strong>
                    <span class="badge badge-vd">${tagLabel}</span>
                    <span style="font-size:12px;color:#991b1b;">${esc(dup.reason)}</span>
                  </div>
                  <div class="btn-group" style="gap:4px;">
                    <button type="button" class="btn btn-xs btn-warning btn-dup-exam-ai-one" data-key="${esc(dup.key)}" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>✨ AI đề xuất câu khác</button>
                    <button type="button" class="btn btn-xs btn-outline btn-dup-exam-bank-one" data-key="${esc(dup.key)}" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>📚 Đổi từ Ngân hàng</button>
                    ${hasProp ? `<button type="button" class="btn btn-xs btn-success btn-dup-exam-apply-one" data-key="${esc(dup.key)}" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>✓ Thay câu này</button>` : ''}
                  </div>
                </div>
                <div style="font-size:11.5px;color:#475569;margin-top:4px;">
                  Hiện tại: 📚 ${esc(origUnit || 'Chưa gắn bài')} · Mức độ: <strong>${esc(lvNameMap[dup.item.level] || dup.item.level || 'Hiểu')}</strong>
                </div>
                ${hasProp ? `
                  <div class="bank-review-diff u-mt-6">
                    <div class="bank-diff-col">
                      <div style="font-size:11px;font-weight:700;color:#991b1b;margin-bottom:4px;">CÂU BỊ TRÙNG HIỆN TẠI</div>
                      ${buildOrigAccuracySnapshotHtml(dup.item)}
                    </div>
                    <div class="bank-diff-col is-fixed">
                      <div style="font-size:11px;font-weight:700;color:#166534;margin-bottom:4px;">
                        ${prop.source === 'ai' ? '✨ AI ĐỀ XUẤT CÂU THAY THẾ' : '📚 CÂU THAY THẾ TỪ NGÂN HÀNG'}
                        · 📚 ${esc(newUnit || origUnit || 'Cùng bài')} · ${esc(lvNameMap[prop.question.level] || prop.question.level || '')}
                      </div>
                      ${unitChanged ? `<div style="font-size:11.5px;color:#1d4ed8;background:#eff6ff;padding:3px 6px;border-radius:4px;margin-bottom:4px;">🔄 Sau khi thay, Ma trận &amp; Bảng đặc tả sẽ tự động điều chỉnh khớp bài học/mức độ mới.</div>` : ''}
                      ${prop.matrixNote ? `<div style="font-size:11.5px;color:#475569;margin-bottom:4px;"><em>Ghi chú AI: ${esc(prop.matrixNote)}</em></div>` : ''}
                      ${buildOrigAccuracySnapshotHtml(prop.question)}
                    </div>
                  </div>
                ` : ''}
              </div>`;
            }).join('')}
          </div>
        </div>
      `;
    };

    const buildBodyHtml = () => {
      const liveOrig = getCurOrigData();
      const dupCount = duplicateEntries.size;
      const structWarnCount = preStructureIssuesById.size;
      const needsFixList = checkResults.filter(r => r.status === 'needs_fix');
      const majorCnt = checkResults.filter(r => r.severity === 'major').length;
      const minorCnt = checkResults.filter(r => r.severity === 'minor').length;
      const okCnt = checkResults.filter(r => r.status === 'ok').length;
      const shownResults = onlyShowNeedsFix ? needsFixList : checkResults;

      const resultsHtml = checkResults.length === 0
        ? `<div style="padding:14px;text-align:center;color:#475569;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
            Bấm <strong>⚡ Quét lỗi kỹ thuật nhanh (Offline)</strong> để kiểm tra lỗi công thức/đáp án thiếu/trùng lặp, hoặc bấm <strong>🛡️ AI tự giải &amp; kiểm tra độ chính xác toàn bộ Đề gốc</strong> để AI tự giải từng câu và đối chiếu đáp án chuẩn trước khi trộn đề.
          </div>`
        : `
          <div class="bank-review-summary">
            <div>
              <strong>Kết quả (${checkMode === 'ai' ? 'AI tự giải kiểm chứng' : 'Quét kỹ thuật Offline'}):</strong>
              <span class="badge badge-biet" style="margin-left:6px;">Chính xác: ${okCnt}</span>
              <span class="badge badge-vd u-ml-4">Sai đáp án / Lỗi nặng: ${majorCnt}</span>
              <span class="badge badge-hieu u-ml-4">Chuẩn hóa công thức/hình: ${minorCnt}</span>
            </div>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;">
              <input type="checkbox" id="chkOrigAccOnlyFix" ${onlyShowNeedsFix ? 'checked' : ''}>
              Chỉ hiện câu có lỗi / cần sửa (${needsFixList.length})
            </label>
          </div>
          ${shownResults.length === 0
            ? '<div style="padding:16px;text-align:center;color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;font-weight:600;">✓ Toàn bộ Đề gốc đều chính xác về chuyên môn, đáp án và công thức! Có thể trộn mã đề ngay.</div>'
            : `<div style="max-height:360px;overflow-y:auto;padding-right:4px;">
                ${shownResults.map((res) => {
                  const origItem = byKey.get(res._key) || taggedList.find(it => it.id === res.id);
                  if (!origItem) return '';
                  const hasFixObj = Boolean(res.fixed);
                  const isDupKey = duplicateEntries.has(res._key);
                  const needsFix = res.status === 'needs_fix';
                  const cls = !needsFix ? 'is-ok' : (res.severity === 'major' ? 'is-major' : 'is-minor');
                  const previewFixed = hasFixObj
                    ? Object.assign({}, origItem, res.fixed, { svg: res.fixed.svg !== undefined ? res.fixed.svg : origItem.svg, imageDataUrl: res.fixed.svg ? '' : origItem.imageDataUrl })
                    : null;
                  return `<div class="bank-review-item ${cls}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <div class="u-flex-wrap">
                        ${hasFixObj ? `<input type="checkbox" class="chk-orig-acc-apply" data-key="${esc(res._key)}" ${checkedFixKeys.has(res._key) ? 'checked' : ''}>` : (needsFix ? '⚠️' : '✅')}
                        <strong>${esc(res._slotLabel)}</strong>
                        <span class="badge ${res.severity === 'major' ? 'badge-vd' : (needsFix ? 'badge-hieu' : 'badge-biet')}">
                          ${res.severity === 'major' ? 'Lỗi đáp án / chưa khớp nguồn' : (needsFix ? 'Chuẩn hóa công thức/hình' : (res.knowledgeScope === 'advanced_verified' ? 'Chính xác · Nâng cao' : 'Chính xác chuẩn SGK'))}
                        </span>
                        ${res.knowledgeScope === 'advanced_verified' ? '<span class="badge badge-info">🎓 Nâng cao ngoài SGK (Đã kiểm chứng)</span>' : ''}
                        ${(res.sgkAligned === false || res.knowledgeScope === 'unverified') ? '<span class="badge badge-vd">⚠️ Chưa khớp SGK / Nguồn chính thống</span>' : ''}
                        ${res.textbookRef ? `<span style="font-size:11.5px;color:#1e3a8a;background:#eef2ff;padding:2px 6px;border-radius:4px;">📖 ${esc(res.textbookRef)}</span>` : ''}
                      </div>
                      <div class="btn-group" style="gap:4px;">
                        ${isDupKey ? `<button type="button" class="btn btn-xs btn-warning btn-dup-exam-ai-one" data-key="${esc(res._key)}" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>✨ AI đề xuất câu thay thế</button>` : ''}
                        ${hasFixObj ? `<button type="button" class="btn btn-xs btn-success btn-orig-acc-single" data-key="${esc(res._key)}">Áp dụng câu này</button>` : ''}
                      </div>
                    </div>
                    ${Array.isArray(res.officialSources) && res.officialSources.length > 0 ? `<div style="margin-top:4px;font-size:11.5px;color:#334155;">🌐 <strong>Nguồn chính thống:</strong> ${res.officialSources.slice(0, 3).map(s => s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="color:#1d4ed8;margin-right:8px;">${esc(s.title)}</a>` : `<span style="margin-right:8px;">${esc(s.title)}</span>`).join('')}</div>` : ''}
                    ${res.issues && res.issues.length > 0 ? `<ul style="margin:6px 0 0 18px;padding:0;font-size:12px;color:#991b1b;">${res.issues.map(ms => `<li>${esc(ms)}</li>`).join('')}</ul>` : ''}
                    ${hasFixObj ? `
                      <div class="bank-review-diff">
                        <div class="bank-diff-col">
                          <div style="font-size:11px;font-weight:700;color:#64748b;margin-bottom:4px;">TRÊN ĐỀ GỐC HIỆN TẠI</div>
                          ${buildOrigAccuracySnapshotHtml(origItem)}
                        </div>
                        <div class="bank-diff-col is-fixed">
                          <div style="font-size:11px;font-weight:700;color:#166534;margin-bottom:4px;">ĐỀ XUẤT SỬA SAU KIỂM CHỨNG</div>
                          ${buildOrigAccuracySnapshotHtml(previewFixed)}
                        </div>
                      </div>
                    ` : ''}
                  </div>`;
                }).join('')}
              </div>`
          }
        `;

      return `
        <div style="padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:10px;font-size:13px;">
          <div>
            <strong>Đề gốc đang kiểm tra (${examSet === 'backup' ? 'ĐỀ DỰ PHÒNG' : 'ĐỀ CHÍNH THỨC'}):</strong> ${esc(m.examType || 'Đề kiểm tra')} · Môn <strong>${esc(ExamApp.Presets.getSubjectName(m.subject))}</strong> Lớp <strong>${m.grade || 12}</strong> ·
            Tổng <strong>${taggedList.length} câu hỏi</strong> (${liveOrig.mcq.length} NLC · ${liveOrig.tf.length} Đ/S · ${liveOrig.short.length} TLN · ${liveOrig.essay.length} TL)
          </div>
          <div style="margin-top:4px;font-size:12px;color:#1e3a8a;">
            📚 <strong>Đối chiếu 2 tầng:</strong> Bộ SGK thống nhất <strong>${esc(ExamApp.Presets.getSubjectBookName(m.subject))} Lớp ${m.grade || 12}</strong>; với kiến thức nâng cao ngoài SGK tự động tra cứu &amp; xác minh từ <strong>nguồn chính thống trên Internet</strong>.
          </div>
          ${structWarnCount > 0 ? `<div style="margin-top:4px;color:#b91c1c;font-weight:600;">⚠️ Cảnh báo cấu trúc Đề gốc: phát hiện ${dupCount} câu trùng nội dung${structWarnCount > dupCount ? ` và ${structWarnCount - dupCount} lỗi lệch điểm hướng dẫn chấm` : ''}. Hãy bấm "AI đề xuất câu hỏi khác" ở mục màu tím bên dưới để thay thế và tự động cập nhật Ma trận – Đặc tả.</div>` : ''}
        </div>

        ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('origExamAccuracyAiBar') : ''}

        ${buildDuplicateSectionHtml()}

        <div class="btn-group u-mb-10">
          <button type="button" class="btn btn-soft btn-sm" id="btnOrigAccOffline" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>⚡ Quét lỗi kỹ thuật &amp; SGK nhanh (Offline)</button>
          <button type="button" class="btn btn-sm" id="btnOrigAccAi" style="background:#0f766e;color:#fff;border-color:#0f766e;" ${(isRunning || isDupAiRunning) ? 'disabled' : ''}>🛡️ AI tự giải &amp; đối chiếu SGK KNTT toàn bộ Đề gốc</button>
        </div>

        ${progressText ? `<div style="margin-bottom:8px;padding:7px 10px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:12.5px;color:#92400e;">${esc(progressText)}</div>` : ''}
        ${resultsHtml}
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-primary btn-sm" id="btnOrigAccApplyAll" disabled>✅ Áp dụng các chỉnh sửa vào Đề gốc</button>
    `;

    const applyReplacementForKeys = (keys) => {
      const targetAssigned = ExamApp.Mixer.getAssignedObj(profile, examSet);
      const newlySavedQs = [];
      let replacedCount = 0;

      keys.forEach(k => {
        const dup = duplicateEntries.get(k);
        const prop = proposedReplacements.get(k);
        if (!dup || !prop || !prop.question) return;
        let finalQ = prop.question;
        if (prop.source === 'ai') {
          const req = dup.item._slotReq || null;
          const cleanNew = Object.assign({
            id: ExamApp.Store.uid('q_ai_rep'),
            subject: m.subject || dup.item.subject || 'math',
            grade: Number(m.grade || dup.item.grade || 12),
            chapterId: (req && req.chapterId) || prop.question.chapterId || dup.item.chapterId || '',
            unitId: (req && (req.unitId || (req.unitIds ? Array.from(req.unitIds)[0] : ''))) || prop.question.unitId || dup.item.unitId || '',
            type: dup.item._slotType,
            level: (req && req.level) || prop.question.level || dup.item.level || 'hieu',
            competency: (req && (req.competency || (Array.isArray(req.tfCompetencies) ? req.tfCompetencies[0] : ''))) || prop.question.competency || dup.item.competency || ExamApp.Presets.getDefaultCompCode(m.subject || 'math'),
            sourceFile: dup.kind === 'mismatch' ? 'AI_khop_ma_tran' : 'AI_thay_cau_trung'
          }, prop.question);
          delete cleanNew.slotKey;
          delete cleanNew.matrixNote;
          alignQuestionWithSlotSpec(cleanNew, req ? Object.assign({ type: dup.item._slotType }, req) : { type: dup.item._slotType }, profile);
          finalQ = ExamApp.Store.upsertQuestion(cleanNew, { skipSave: true, skipEmit: true });
          newlySavedQs.push(finalQ);
        }
        const arr = Array.isArray(targetAssigned[dup.item._slotType]) ? targetAssigned[dup.item._slotType].slice() : [];
        arr[dup.item._slotIdx] = finalQ.id;
        targetAssigned[dup.item._slotType] = arr;
        proposedReplacements.delete(k);
        checkedReplaceKeys.delete(k);
        replacedCount++;
      });

      if (replacedCount > 0) {
        ExamApp.Mixer.setAssignedObj(profile, examSet, targetAssigned);
      }
      return { replacedCount, newlySavedQs };
    };

    const commitUpdatedData = (fixedCount, replacedCount, modifiedQs) => {
      const hadVariants = (ExamApp.Mixer.getVariantsArr(profile, examSet) || []).length > 0;
      if (hadVariants) {
        ExamApp.Mixer.setVariantsArr(profile, examSet, []);
      }

      let matrixSyncMsg = '';
      if (replacedCount > 0 && autoSyncMatrixSpec && typeof ExamApp.Store.syncMatrixAndSpecToExam === 'function') {
        const mRes = ExamApp.Store.syncMatrixAndSpecToExam(profile, examSet);
        if (mRes && mRes.changed) {
          matrixSyncMsg = ' Đã tự động điều chỉnh Ma trận & Bảng đặc tả phù hợp.';
        } else {
          matrixSyncMsg = ' Ma trận & Bảng đặc tả đã khớp hoàn toàn.';
        }
      }

      const mods = Array.isArray(modifiedQs) ? modifiedQs.filter(Boolean) : [];
      persistExamQuestionsToBank(mods);

      const parts = [];
      if (replacedCount > 0) parts.push(`thay thế ${replacedCount} câu`);
      if (fixedCount > 0) parts.push(`sửa ${fixedCount} câu`);
      ExamApp.App.showToast(
        `Đã ${parts.join(' & ')} trên Đề gốc & cập nhật vào Ngân hàng đề!${matrixSyncMsg}${hadVariants ? ' (Hãy bấm lại "Trộn mã đề" để đồng bộ các mã đề.)' : ''}`,
        'success'
      );
    };

    const bindEvents = (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'origExamAccuracyAiBar');
      }

      const applyBtn = modal.querySelector('#btnOrigAccApplyAll');
      const syncApplyBtn = () => {
        if (!applyBtn) return;
        const fixableKeys = new Set(checkResults.filter(r => r.fixed).map(r => r._key));
        const fixCnt = Array.from(checkedFixKeys).filter(k => fixableKeys.has(k)).length;
        const repCnt = Array.from(checkedReplaceKeys).filter(k => proposedReplacements.has(k) && duplicateEntries.has(k)).length;
        const total = fixCnt + repCnt;
        applyBtn.disabled = total === 0 || isRunning || isDupAiRunning;
        applyBtn.textContent = total > 0
          ? `✅ Áp dụng ${total} chỉnh sửa vào Đề & Ngân hàng`
          : '✅ Áp dụng các chỉnh sửa vào Đề gốc';
      };
      syncApplyBtn();

      const chkSyncM = modal.querySelector('#chkDupSyncMatrixSpec');
      if (chkSyncM) {
        chkSyncM.addEventListener('change', (e) => {
          autoSyncMatrixSpec = e.target.checked;
        });
      }

      const chkOnly = modal.querySelector('#chkOrigAccOnlyFix');
      if (chkOnly) {
        chkOnly.addEventListener('change', (e) => {
          onlyShowNeedsFix = e.target.checked;
          refresh(modal);
        });
      }

      modal.querySelectorAll('.chk-orig-acc-apply').forEach(chk => {
        chk.addEventListener('change', () => {
          const k = chk.getAttribute('data-key');
          if (chk.checked) checkedFixKeys.add(k);
          else checkedFixKeys.delete(k);
          syncApplyBtn();
        });
      });

      modal.querySelectorAll('.chk-dup-exam-apply').forEach(chk => {
        chk.addEventListener('change', () => {
          const k = chk.getAttribute('data-key');
          if (chk.checked) checkedReplaceKeys.add(k);
          else checkedReplaceKeys.delete(k);
          syncApplyBtn();
        });
      });

      const runAiSuggestForDupKeys = (keys) => {
        const entries = keys.map(k => duplicateEntries.get(k)).filter(Boolean);
        if (entries.length === 0) return;
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          isDupAiRunning = true;
          dupStatusText = `AI đang sáng tạo ${entries.length} câu hỏi mới hoàn toàn khớp chặt Ma trận – Đặc tả...`;
          refresh(modal);
          try {
            const slots = entries.map(dup => {
              const req = dup.item._slotReq || {};
              const reqUnitId = req.unitId || (req.unitIds ? Array.from(req.unitIds)[0] : '') || dup.item.unitId || '';
              const reqUnitName = req.unitName || (req.unitNames ? Array.from(req.unitNames).join(' · ') : '') || resolveUnitName(dup.item);
              return {
                slotKey: dup.key,
                slotLabel: dup.item.slotLabel,
                subject: m.subject || dup.item.subject || 'math',
                grade: Number(m.grade || dup.item.grade || 12),
                type: dup.item._slotType,
                chapterId: req.chapterId || dup.item.chapterId || '',
                unitId: reqUnitId,
                unitName: reqUnitName,
                level: req.level || dup.item.level || 'hieu',
                competency: req.competency || (Array.isArray(req.tfCompetencies) ? req.tfCompetencies[0] : '') || dup.item.competency || '',
                yccd: req.yccd || '',
                reason: dup.reason || '',
                tfLevels: Array.isArray(req.tfLevels) && req.tfLevels.length === 4
                  ? req.tfLevels
                  : (dup.item.type === 'tf' && Array.isArray(dup.item.tfItems) ? dup.item.tfItems.map(x => x.level || 'hieu') : undefined),
                duplicateOfLabel: dup.duplicateOfLabel,
                originalContent: dup.item.content || ''
              };
            });
            const generated = await ExamApp.GeminiAI.suggestReplacementQuestionsForDuplicates(
              { subject: m.subject || 'math', grade: Number(m.grade || 12), essayDefaultPoint: expectedEssayUnitPt, strictMatrixSpec: true },
              slots,
              taggedList
            );
            let okN = 0;
            generated.forEach(gq => {
              if (!gq || !gq.content || !duplicateEntries.has(gq.slotKey)) return;
              proposedReplacements.set(gq.slotKey, {
                question: gq,
                source: 'ai',
                matrixNote: gq.matrixNote || 'Khớp chặt Ma trận – Đặc tả'
              });
              checkedReplaceKeys.add(gq.slotKey);
              okN++;
            });
            dupStatusText = okN > 0
              ? `✓ AI đã đề xuất ${okN} câu hỏi thay thế chuẩn 100% Ma trận – Đặc tả! Bấm "Thay câu này" hoặc "Áp dụng" để cập nhật cả Đề gốc & Ngân hàng.`
              : 'AI chưa trả về câu thay thế hợp lệ. Thầy thử bấm lại.';
          } catch (err) {
            dupStatusText = '';
            ExamApp.App.showToast(err.message, 'error');
          } finally {
            isDupAiRunning = false;
            refresh(modal);
          }
        });
      };

      const btnAiAll = modal.querySelector('#btnDupExamAiAll');
      if (btnAiAll) {
        btnAiAll.addEventListener('click', () => {
          runAiSuggestForDupKeys(Array.from(duplicateEntries.keys()));
        });
      }

      const btnBankAll = modal.querySelector('#btnDupExamBankAll');
      if (btnBankAll) {
        btnBankAll.addEventListener('click', () => {
          const pickedIds = [];
          let found = 0;
          duplicateEntries.forEach((dup, k) => {
            const cand = pickBankReplacementForSlot(dup, pickedIds);
            if (cand) {
              pickedIds.push(cand.id);
              proposedReplacements.set(k, { question: cand, source: 'bank', matrixNote: '' });
              checkedReplaceKeys.add(k);
              found++;
            }
          });
          dupStatusText = found > 0
            ? `✓ Đã tìm thấy ${found}/${duplicateEntries.size} câu phù hợp từ Ngân hàng. ${found < duplicateEntries.size ? 'Các câu còn lại hãy bấm "AI đề xuất câu chuẩn Ma trận".' : 'Bấm "Áp dụng" để thay thế & cập nhật.'}`
            : 'Ngân hàng hiện chưa còn câu phù hợp chưa dùng — thầy hãy bấm "AI đề xuất câu chuẩn Ma trận" để AI tạo câu mới ngay!';
          refresh(modal);
        });
      }

      modal.querySelectorAll('.btn-dup-exam-ai-one').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-key');
          if (k) runAiSuggestForDupKeys([k]);
        });
      });

      modal.querySelectorAll('.btn-dup-exam-bank-one').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-key');
          const dup = duplicateEntries.get(k);
          if (!dup) return;
          const alreadyPicked = Array.from(proposedReplacements.values()).map(p => p.question && p.question.id).filter(Boolean);
          const cand = pickBankReplacementForSlot(dup, alreadyPicked);
          if (cand) {
            proposedReplacements.set(k, { question: cand, source: 'bank', matrixNote: '' });
            checkedReplaceKeys.add(k);
            dupStatusText = `✓ Đã chọn câu thay thế từ Ngân hàng cho ${dup.item.slotLabel}. Bấm "Thay câu này" hoặc "Áp dụng" để cập nhật.`;
          } else {
            ExamApp.App.showToast(`Không còn câu dự phòng phù hợp cho ${dup.item.slotLabel} trong Ngân hàng — hãy dùng nút "AI đề xuất câu khác"!`, 'warn');
          }
          refresh(modal);
        });
      });

      modal.querySelectorAll('.btn-dup-exam-apply-one').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-key');
          const res = applyReplacementForKeys([k]);
          if (res.replacedCount > 0) {
            commitUpdatedData(0, res.replacedCount, res.newlySavedQs);
            recomputeExamStructure();
            if (checkResults.length > 0) {
              checkResults = checkResults.filter(r => r._key !== k);
            }
            dupStatusText = '✓ Đã thay thế câu chuẩn Ma trận – Đặc tả & cập nhật vào Đề gốc + Ngân hàng.';
            if (typeof onApplied === 'function') onApplied();
            refresh(modal);
          }
        });
      });

      modal.querySelectorAll('.btn-orig-acc-single').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.getAttribute('data-key');
          const res = checkResults.find(r => r._key === k && r.fixed);
          const item = byKey.get(k);
          const storeQ = item ? ExamApp.Store.getQuestionById(item.id) : null;
          if (res && storeQ && applyOrigAccuracyFixToQuestion(storeQ, res.fixed, item._slotReq, profile)) {
            if (item._origRef) applyOrigAccuracyFixToQuestion(item._origRef, res.fixed, item._slotReq, profile);
            commitUpdatedData(1, 0, [storeQ]);
            res.status = 'ok';
            res.severity = 'none';
            res.issues = [];
            res.fixed = null;
            checkedFixKeys.delete(k);
            if (typeof onApplied === 'function') onApplied();
            refresh(modal);
          }
        });
      });

      modal.querySelector('#btnOrigAccOffline').addEventListener('click', () => {
        checkMode = 'offline';
        const raw = ExamApp.GeminiAI.quickAuditBankQuestionsOffline(taggedList);
        checkResults = enrichWithPreIssues(raw);
        checkedFixKeys.clear();
        checkResults.forEach(r => { if (r.fixed) checkedFixKeys.add(r._key); });
        progressText = '';
        refresh(modal);
      });

      modal.querySelector('#btnOrigAccAi').addEventListener('click', () => {
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          isRunning = true;
          checkMode = 'ai';
          checkResults = [];
          checkedFixKeys.clear();
          progressText = `AI đang tự giải và kiểm tra 0 / ${taggedList.length} câu trên Đề gốc theo Ma trận – Đặc tả...`;
          refresh(modal);
          try {
            const raw = await ExamApp.GeminiAI.auditAndFixBankQuestions(
              taggedList,
              (pg) => {
                progressText = `AI đang tự giải & kiểm định lô ${pg.batchIdx}/${pg.totalBatches} (${pg.done}/${pg.total} câu)...`;
                refresh(modal);
              },
              {
                mode: 'exam_original',
                subject: m.subject,
                grade: m.grade,
                examTitle: m.examType
              }
            );
            checkResults = enrichWithPreIssues(raw);
            checkResults.forEach(r => { if (r.fixed) checkedFixKeys.add(r._key); });
            progressText = '';
          } catch (err) {
            progressText = '';
            ExamApp.App.showToast(err.message, 'error');
          } finally {
            isRunning = false;
            refresh(modal);
          }
        });
      });

      if (applyBtn) {
        applyBtn.addEventListener('click', () => {
          const modifiedQs = [];
          let appliedFix = 0;
          checkResults.forEach(r => {
            if (r.fixed && checkedFixKeys.has(r._key)) {
              const item = byKey.get(r._key);
              const storeQ = item ? ExamApp.Store.getQuestionById(item.id) : null;
              if (storeQ && applyOrigAccuracyFixToQuestion(storeQ, r.fixed, item._slotReq, profile)) {
                modifiedQs.push(storeQ);
                appliedFix++;
              }
            }
          });
          const repKeys = Array.from(checkedReplaceKeys).filter(k => proposedReplacements.has(k) && duplicateEntries.has(k));
          const repRes = applyReplacementForKeys(repKeys);
          repRes.newlySavedQs.forEach(q => modifiedQs.push(q));

          if (appliedFix > 0 || repRes.replacedCount > 0) {
            commitUpdatedData(appliedFix, repRes.replacedCount, modifiedQs);
            ExamApp.App.closeModal();
            if (typeof onApplied === 'function') onApplied();
          }
        });
      }
    };

    const refresh = (modal) => {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    };

    ExamApp.App.openModal(
      focusDuplicates
        ? '🔁 Rà soát câu trùng nội dung & AI đề xuất câu thay thế (Đề gốc)'
        : '🛡️ AI Kiểm tra tính chính xác & Tự giải lại toàn bộ Đề gốc',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  ExamApp.UI.Exam = {
    render,
    renderExamPaperHtml,
    renderAnswerKeyPaperHtml
  };
})();
