window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  let filters = { subject: 'all', grade: 'all', chapter: 'all', unit: 'all', type: 'all', level: 'all', approval: 'all', usage: 'all', search: '' };
  let viewMode = 'cards'; // 'cards' | 'table'
  let selectedIds = new Set();
  let page = 1;
  let pageSize = 25;

  function renderSafeVisualHtml(q, maxHeightPx) {
    if (!q) return '';
    const mh = Number(maxHeightPx) || 220;
    const style = `max-height:${mh}px;max-width:100%;height:auto;`;
    if (q.svg) {
      if (ExamApp.CloudBank && typeof ExamApp.CloudBank.svgToSafeImgHtml === 'function') {
        const html = ExamApp.CloudBank.svgToSafeImgHtml(q.svg, style);
        if (html) return html;
      }
      const s = String(q.svg || '').trim();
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

  function filterBankQuestions(bank, f) {
    const flt = f || {};
    const qLower = String(flt.search || '').toLowerCase();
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
    return (bank || []).filter(q => {
      if (flt.subject && flt.subject !== 'all' && q.subject !== flt.subject) return false;
      if (flt.grade && flt.grade !== 'all' && Number(q.grade) !== Number(flt.grade)) return false;
      if (flt.chapter && flt.chapter !== 'all' && resolveChId(q) !== flt.chapter) return false;
      if (flt.unit && flt.unit !== 'all' && q.unitId !== flt.unit) return false;
      if (flt.type && flt.type !== 'all' && q.type !== flt.type) return false;
      if (flt.level && flt.level !== 'all' && q.level !== flt.level) return false;
      if (flt.approval && flt.approval !== 'all') {
        const ap = (q.approvalStatus || 'approved') === 'draft' ? 'draft' : 'approved';
        if (ap !== flt.approval) return false;
      }
      if (flt.usage && flt.usage !== 'all') {
        const isUsed = Boolean((Number(q.usedCount) || 0) > 0 || q.lastUsedLabel);
        if (flt.usage === 'used' && !isUsed) return false;
        if (flt.usage === 'unused' && isUsed) return false;
      }
      if (qLower && !String(q.content || '').toLowerCase().includes(qLower)) return false;
      return true;
    });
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
      if (hit.subject && ['math', 'it'].includes(hit.subject) && q.subject !== hit.subject) {
        q.subject = hit.subject;
        changed = true;
      }
      if (hit.grade && Number(hit.grade) >= 6 && Number(hit.grade) <= 12 && Number(q.grade) !== Number(hit.grade)) {
        q.grade = Number(hit.grade);
        changed = true;
      }
      if (hit.type && ['mcq', 'tf', 'short', 'essay'].includes(hit.type) && q.type !== hit.type) {
        normalizeQuestionTypeChange(q, hit.type);
        changed = true;
      }
      if (hit.chapterId) { q.chapterId = hit.chapterId; changed = true; }
      if (hit.unitId) { q.unitId = hit.unitId; changed = true; }
      if (hit.level && ['biet', 'hieu', 'vd'].includes(hit.level)) { q.level = hit.level; changed = true; }
      if (hit.competency) { q.competency = hit.competency; changed = true; }
      if (changed) updated++;
    });
    return updated;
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
      detailHtml = `<div class="q-options-grid" style="margin-top:10px;">
        ${(q.options || []).map((opt, i) => {
          const isC = String(q.answer || '').toUpperCase() === letters[i];
          return `<div class="q-option ${isC ? 'is-correct' : ''}"><strong>${letters[i]}.</strong> ${renderRich(cleanOptText(opt))}</div>`;
        }).join('')}
      </div>`;
    } else if (q.type === 'tf') {
      detailHtml = `<div class="tf-list" style="margin-top:10px;">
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
      detailHtml = `<div style="margin-top:10px;"><strong>Đáp số:</strong> <span class="badge badge-biet" style="font-size:13px;">${renderRich(q.answer || '')}</span></div>`;
    } else if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      detailHtml = `<div style="margin-top:10px;">
        <strong>Hướng dẫn chấm chi tiết:</strong>
        <ul class="rubric-list">${q.rubric.map(r => `<li>${renderRich(r.step || '')} <strong>(${r.point}đ)</strong></li>`).join('')}</ul>
      </div>`;
    }

    const visInner = renderSafeVisualHtml(q, 240);
    const visual = visInner ? `<div class="svg-holder">${visInner}</div>` : '';
    const solHtml = q.solution
      ? `<div style="margin-top:12px;padding:10px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-left:3px solid #16a34a;border-radius:6px;font-size:13px;">
          <strong style="color:#166534;">Lời giải chi tiết:</strong>
          <div style="margin-top:4px;">${renderRich(q.solution)}</div>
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
          <div class="form-group" style="margin-top:8px;">
            <label>Hàm số phụ g(x) (tùy chọn, VD: x - 1)</label>
            <input type="text" class="form-control" id="gExpr2" value="">
          </div>
          <div class="grid-4" style="margin-top:8px;">
            <div class="form-group"><label>x min</label><input type="number" class="form-control" id="gXmin" value="-3"></div>
            <div class="form-group"><label>x max</label><input type="number" class="form-control" id="gXmax" value="5"></div>
            <div class="form-group"><label>y min</label><input type="number" class="form-control" id="gYmin" value="-5"></div>
            <div class="form-group"><label>y max</label><input type="number" class="form-control" id="gYmax" value="6"></div>
          </div>
          <div class="form-group" style="margin-top:8px;">
            <label>Tiêu đề hình vẽ (tùy chọn)</label>
            <input type="text" class="form-control" id="gLabel" value="Đồ thị hàm số">
          </div>
          <button class="btn btn-soft btn-sm" id="btnPreviewGraph" style="margin-top:10px;">Cập nhật xem trước đồ thị</button>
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
          <div class="form-group" style="margin-top:8px;">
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
          <div class="grid-3" style="margin-top:8px;">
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
          <div class="form-group" style="margin-top:8px;">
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

  function openQuestionEditor(existingQ, onSaved) {
    if (existingQ && existingQ._source === 'cloud' && ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function' && !ExamApp.CloudBank.canModifyQuestion(existingQ)) {
      ExamApp.App.showToast('Chỉ người đăng hoặc quản trị viên mới có thể chỉnh sửa câu hỏi Đám mây này.', 'warn');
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
    const esc = ExamApp.MathRenderer.escapeHtml;

    const html = `
      <div class="grid-4">
        <div class="form-group">
          <label>Môn học</label>
          <select class="form-control" id="qeSubject">
            ${ExamApp.Presets.renderSubjectOptionsHtml(q.subject)}
          </select>
        </div>
        <div class="form-group">
          <label>Khối lớp</label>
          <select class="form-control" id="qeGrade">
            ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${Number(q.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Dạng câu hỏi (CV 7991)</label>
          <select class="form-control" id="qeType">
            <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>I. Nhiều lựa chọn</option>
            <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>II. Đúng – Sai (4 ý)</option>
            <option value="short" ${q.type === 'short' ? 'selected' : ''}>III. Trả lời ngắn</option>
            <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>IV. Tự luận</option>
          </select>
        </div>
        <div class="form-group">
          <label>Mức độ & Năng lực</label>
          <div style="display:flex;gap:4px;">
            <select class="form-control" id="qeLevel">
              <option value="biet" ${q.level === 'biet' ? 'selected' : ''}>Biết</option>
              <option value="hieu" ${q.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
              <option value="vd" ${q.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
            </select>
            <select class="form-control" id="qeComp"></select>
          </div>
        </div>
      </div>

      <div class="form-group" style="margin-top:10px;">
        <label>Đơn vị kiến thức</label>
        <select class="form-control" id="qeUnit"></select>
      </div>

      <div style="margin-top:10px;">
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
          <button type="button" id="btnOpenGraphFromEditor" style="background:#dbeafe;color:#1e40af;border-color:#93c5fd;">+ Vẽ đồ thị SVG</button>
          <button type="button" id="btnOpenSolidFromEditor" style="background:#ede9fe;color:#5b21b6;border-color:#c4b5fd;">+ Vẽ hình không gian 3D</button>
          <label style="padding:3px 8px;font-size:12px;border:1px solid #cbd5e1;background:#fff;border-radius:4px;cursor:pointer;margin:0;">
            + Tải ảnh
            <input type="file" id="qeImgUpload" accept="image/png,image/jpeg" style="display:none;">
          </label>
        </div>
        <textarea class="form-control" id="qeContent" rows="4" style="border-radius:0 0 6px 6px;">${esc(q.content)}</textarea>
      </div>

      <div id="qeVisualPreview" class="svg-holder" style="display:${(q.svg || q.imageDataUrl) ? 'block' : 'none'};">
        ${renderSafeVisualHtml(q, 220)}
        <div><button type="button" class="btn btn-xs btn-danger" id="btnClearVisual" style="margin-top:4px;">Xóa hình vẽ đính kèm</button></div>
      </div>

      <div style="margin-top:8px;padding:8px 10px;background:#f0fdf4;border:1px solid #86efac;border-radius:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="font-size:12.5px;color:#166534;">
          <strong>📐 Chuẩn hóa công thức Toán hiển thị đúng chuẩn Sách giáo khoa</strong>
          <div style="font-size:11.5px;color:#334155;">Chuẩn hóa vectơ (<code>\\overrightarrow{AB}</code>), góc (<code>\\widehat{ABC}</code>), phân số, tọa độ dấu <code>;</code>, bất đẳng thức và kiểm tra hiển thị KaTeX toàn câu.</div>
        </div>
        <div class="btn-group">
          <button type="button" class="btn btn-xs btn-success" id="btnQeNormOffline">⚡ Chuẩn hóa công thức chuẩn SGK</button>
          <button type="button" class="btn btn-xs btn-warning" id="btnQeNormAi">✨ AI chuẩn hóa công thức SGK</button>
        </div>
      </div>

      <div id="qeLivePreview" style="margin-top:8px;padding:10px;background:#f8fafc;border:1px dashed #94a3b8;border-radius:6px;font-size:13px;"></div>

      <div id="qeTypeSpecific" style="margin-top:12px;"></div>

      <div class="form-group" style="margin-top:10px;">
        <label>Lời giải chi tiết / Ghi chú đáp án</label>
        <textarea class="form-control" id="qeSolution" rows="2">${esc(q.solution || '')}</textarea>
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

        let extraHtml = '';
        if (t === 'mcq') {
          const letters = ['A', 'B', 'C', 'D'];
          const ansEl = modal.querySelector('#qeMcqAns');
          const curAns = ansEl ? ansEl.value : (q.answer || 'A');
          const optsArr = Array.from(modal.querySelectorAll('.qe-opt')).map(el => el.value);
          if (optsArr.some(v => String(v || '').trim())) {
            extraHtml += `<div class="q-options-grid" style="margin-top:6px;">${letters.map((ltr, i) => {
              const isC = curAns === ltr;
              return `<div class="q-option ${isC ? 'is-correct' : ''}"><strong>${ltr}.</strong> ${renderRich(cleanOptText(optsArr[i] || ''))}</div>`;
            }).join('')}</div>`;
          }
        } else if (t === 'tf') {
          const tfTexts = Array.from(modal.querySelectorAll('.qe-tf-text')).map(el => el.value);
          const tfAns = Array.from(modal.querySelectorAll('.qe-tf-ans')).map(el => el.value === 'true');
          if (tfTexts.some(v => String(v || '').trim())) {
            extraHtml += `<div style="margin-top:6px;">${tfTexts.map((txt, i) => {
              const ch = String.fromCharCode(97 + i);
              const isC = tfAns[i];
              return `<div style="margin:2px 0;"><strong>${ch})</strong> ${renderRich(cleanTfText(txt))} <strong style="color:${isC ? '#15803d' : '#b91c1c'};">[${isC ? 'Đúng' : 'Sai'}]</strong></div>`;
            }).join('')}</div>`;
          }
        } else if (t === 'short') {
          const shortEl = modal.querySelector('#qeShortAns');
          const sv = shortEl ? shortEl.value.trim() : '';
          if (sv) extraHtml += `<div style="margin-top:6px;"><strong>Đáp số:</strong> ${renderRich(sv)}</div>`;
        } else if (t === 'essay') {
          const steps = Array.from(modal.querySelectorAll('.qe-rb-step')).map(el => el.value.trim());
          const pts = Array.from(modal.querySelectorAll('.qe-rb-pt')).map(el => parseFloat(el.value) || 0.25);
          if (steps.some(Boolean)) {
            extraHtml += `<div style="margin-top:6px;font-size:12px;"><strong>Hướng dẫn chấm:</strong><ul style="margin:3px 0 0 18px;padding:0;">${steps.map((st, i) => st ? `<li>${renderRich(st)} (<em>${pts[i]}đ</em>)</li>` : '').join('')}</ul></div>`;
          }
        }
        const solHtml = sol ? `<div style="margin-top:6px;padding-top:5px;border-top:1px dashed #cbd5e1;font-size:12px;color:#334155;"><strong>Lời giải:</strong> ${renderRich(sol)}</div>` : '';

        previewEl.innerHTML = `<div style="font-size:11px;color:#0f766e;font-weight:700;margin-bottom:4px;">👁️ Xem trước hiển thị chuẩn Sách giáo khoa (KaTeX):</div>
          <div>${renderRich(stem)}</div>${extraHtml}${solHtml}`;
      };

      const renderTypeSpecific = () => {
        const t = modal.querySelector('#qeType').value;
        const box = modal.querySelector('#qeTypeSpecific');
        if (t === 'mcq') {
          const opts = q.options || ['', '', '', ''];
          box.innerHTML = `
            <div class="grid-2">
              ${['A', 'B', 'C', 'D'].map((ltr, i) => `
                <div class="form-group">
                  <label>Phương án ${ltr}</label>
                  <input type="text" class="form-control qe-opt" data-idx="${i}" value="${esc(opts[i] || '')}">
                </div>
              `).join('')}
            </div>
            <div class="form-group" style="margin-top:8px;max-width:200px;">
              <label>Đáp án đúng</label>
              <select class="form-control" id="qeMcqAns">
                ${['A', 'B', 'C', 'D'].map(ltr => `<option value="${ltr}" ${q.answer === ltr ? 'selected' : ''}>${ltr}</option>`).join('')}
              </select>
            </div>
          `;
        } else if (t === 'tf') {
          const items = q.tfItems || [
            { text: '', correct: true, level: 'biet' },
            { text: '', correct: true, level: 'hieu' },
            { text: '', correct: false, level: 'hieu' },
            { text: '', correct: false, level: 'vd' }
          ];
          box.innerHTML = items.map((it, i) => {
            const ch = String.fromCharCode(97 + i);
            return `<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">
              <strong style="width:24px;">${ch})</strong>
              <input type="text" class="form-control qe-tf-text" data-idx="${i}" value="${esc(it.text || '')}" placeholder="Nội dung mệnh đề ${ch})">
              <select class="form-control qe-tf-ans" data-idx="${i}" style="width:105px;">
                <option value="true" ${it.correct ? 'selected' : ''}>Đúng</option>
                <option value="false" ${!it.correct ? 'selected' : ''}>Sai</option>
              </select>
              <select class="form-control qe-tf-lv" data-idx="${i}" style="width:110px;">
                <option value="biet" ${it.level === 'biet' ? 'selected' : ''}>Biết</option>
                <option value="hieu" ${it.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                <option value="vd" ${it.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
              </select>
            </div>`;
          }).join('');
        } else if (t === 'short') {
          box.innerHTML = `
            <div class="form-group" style="max-width:300px;">
              <label>Đáp số đúng (Trả lời ngắn)</label>
              <input type="text" class="form-control" id="qeShortAns" value="${esc(q.answer || '')}" placeholder="Ví dụ: 18 hoặc 2,5">
            </div>
          `;
        } else {
          const rb = q.rubric || [{ step: '', point: 0.5 }, { step: '', point: 0.5 }];
          box.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <label style="font-size:12.5px;font-weight:600;">Hướng dẫn chấm chi tiết (Bội số 0,25 điểm)</label>
              <button type="button" class="btn btn-xs btn-soft" id="btnAddRubricStep">+ Thêm ý chấm</button>
            </div>
            <div id="qeRubricList">
              ${rb.map((r, i) => `
                <div style="display:flex;gap:8px;margin-bottom:6px;">
                  <input type="text" class="form-control qe-rb-step" data-idx="${i}" value="${esc(r.step || '')}" placeholder="Nội dung bước giải...">
                  <input type="number" step="0.25" min="0" class="form-control qe-rb-pt" data-idx="${i}" value="${r.point || 0.25}" style="width:90px;">
                </div>
              `).join('')}
            </div>
          `;
          box.querySelector('#btnAddRubricStep').addEventListener('click', () => {
            const list = box.querySelector('#qeRubricList');
            const idx = list.children.length;
            const div = document.createElement('div');
            div.style.cssText = 'display:flex;gap:8px;margin-bottom:6px;';
            div.innerHTML = `<input type="text" class="form-control qe-rb-step" data-idx="${idx}" placeholder="Nội dung bước giải..."><input type="number" step="0.25" min="0" class="form-control qe-rb-pt" data-idx="${idx}" value="0.25" style="width:90px;">`;
            list.appendChild(div);
          });
        }
      };

      populateUnitsAndComps();
      renderLivePreview();
      renderTypeSpecific();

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
              id: draft.id || 'qe_live_draft',
              slotLabel: 'Câu hỏi đang chỉnh sửa'
            });
            const resArr = await ExamApp.GeminiAI.auditAndFixBankQuestions([payload], null, {
              mode: 'exam_original',
              subject: draft.subject,
              grade: draft.grade,
              examTitle: 'Chuẩn hóa công thức Toán chuẩn Sách giáo khoa'
            });
            const itemRes = Array.isArray(resArr) ? resArr[0] : null;
            let updatedCnt = 0;
            if (itemRes && itemRes.fixed) {
              const fx = itemRes.fixed;
              if (fx.content && String(fx.content).trim()) {
                modal.querySelector('#qeContent').value = normSgkFn(fx.content);
                updatedCnt++;
              }
              if (fx.solution !== undefined) {
                modal.querySelector('#qeSolution').value = normSgkFn(fx.solution || '');
                updatedCnt++;
              }
              if (draft.type === 'mcq' && Array.isArray(fx.options) && fx.options.length === 4) {
                modal.querySelectorAll('.qe-opt').forEach((el, i) => {
                  el.value = normSgkFn(cleanOptText(fx.options[i] || ''));
                });
                if (fx.answer && ['A', 'B', 'C', 'D'].includes(String(fx.answer).toUpperCase())) {
                  modal.querySelector('#qeMcqAns').value = String(fx.answer).toUpperCase();
                }
                updatedCnt++;
              } else if (draft.type === 'tf' && Array.isArray(fx.tfItems) && fx.tfItems.length === 4) {
                const txtEls = modal.querySelectorAll('.qe-tf-text');
                const ansEls = modal.querySelectorAll('.qe-tf-ans');
                fx.tfItems.forEach((it, i) => {
                  if (txtEls[i]) txtEls[i].value = normSgkFn(cleanTfText(it.text || ''));
                  if (ansEls[i] && typeof it.correct === 'boolean') ansEls[i].value = it.correct ? 'true' : 'false';
                });
                updatedCnt++;
              } else if (draft.type === 'short' && fx.answer !== undefined) {
                const sEl = modal.querySelector('#qeShortAns');
                if (sEl) sEl.value = normSgkFn(String(fx.answer));
                updatedCnt++;
              } else if (draft.type === 'essay' && Array.isArray(fx.rubric) && fx.rubric.length > 0) {
                const stEls = modal.querySelectorAll('.qe-rb-step');
                fx.rubric.forEach((r, i) => {
                  if (stEls[i]) stEls[i].value = normSgkFn(r.step || '');
                });
                updatedCnt++;
              }
              renderLivePreview();
            } else {
              updatedCnt = applyNormalizedFields(normSgkFn);
            }
            ExamApp.App.showToast(
              updatedCnt > 0 ? 'AI đã kiểm tra & chuẩn hóa công thức đúng chuẩn SGK!' : 'AI xác nhận toàn bộ công thức & đáp án câu hỏi đã chuẩn SGK!',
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
        const curDraft = Object.assign({}, q, {
          subject: modal.querySelector('#qeSubject').value,
          grade: Number(modal.querySelector('#qeGrade').value),
          chapterId: unitVal[0] || q.chapterId || '',
          unitId: unitVal[1] || q.unitId || '',
          type: curType,
          level: modal.querySelector('#qeLevel').value,
          competency: modal.querySelector('#qeComp').value,
          content: modal.querySelector('#qeContent').value,
          solution: modal.querySelector('#qeSolution').value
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

      modal.querySelector('#btnOpenGraphFromEditor').addEventListener('click', () => {
        const curDraft = collectCurrentEditorDraft();
        openGraphModal((svgStr) => {
          curDraft.svg = svgStr;
          curDraft.imageDataUrl = '';
          openQuestionEditor(curDraft, onSaved);
        });
      });

      modal.querySelector('#btnOpenSolidFromEditor').addEventListener('click', () => {
        const curDraft = collectCurrentEditorDraft();
        openSolidGeometryModal((svgStr) => {
          curDraft.svg = svgStr;
          curDraft.imageDataUrl = '';
          openQuestionEditor(curDraft, onSaved);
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
          box.innerHTML = `${renderSafeVisualHtml(q, 220)}<div><button type="button" class="btn btn-xs btn-danger" id="btnClearVisual" style="margin-top:4px;">Xóa hình vẽ</button></div>`;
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

      modal.querySelector('#btnSaveQuestion').addEventListener('click', () => {
        const content = modal.querySelector('#qeContent').value.trim();
        if (!content) {
          ExamApp.App.showToast('Vui lòng nhập nội dung câu hỏi.', 'warn');
          return;
        }
        const unitVal = (modal.querySelector('#qeUnit').value || '|').split('|');
        q.subject = modal.querySelector('#qeSubject').value;
        q.grade = Number(modal.querySelector('#qeGrade').value);
        q.chapterId = unitVal[0] || '';
        q.unitId = unitVal[1] || '';
        q.type = modal.querySelector('#qeType').value;
        q.level = modal.querySelector('#qeLevel').value;
        q.competency = modal.querySelector('#qeComp').value;
        q.content = content;
        q.solution = modal.querySelector('#qeSolution').value.trim();

        if (q.type === 'mcq') {
          q.options = Array.from(modal.querySelectorAll('.qe-opt')).map(el => el.value);
          q.answer = modal.querySelector('#qeMcqAns').value;
        } else if (q.type === 'tf') {
          q.tfItems = Array.from(modal.querySelectorAll('.qe-tf-text')).map((el, i) => ({
            text: el.value,
            correct: modal.querySelectorAll('.qe-tf-ans')[i].value === 'true',
            level: modal.querySelectorAll('.qe-tf-lv')[i].value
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

        if (isEdit && q._source === 'cloud' && ExamApp.CloudBank && !ExamApp.CloudBank.canModifyQuestion(q)) {
          ExamApp.App.showToast('Chỉ người đăng hoặc quản trị viên mới có thể sửa câu hỏi Đám mây này.', 'warn');
          ExamApp.App.closeModal();
          return;
        }
        ExamApp.Store.upsertQuestion(q);
        ExamApp.App.closeModal();
        if (ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().signedIn) {
          if (ExamApp.CloudBank.canModifyQuestion(q)) {
            ExamApp.CloudBank.upsertCloudQuestion(q)
              .then(ok => {
                if (ok) ExamApp.App.showToast('Đã đồng bộ câu hỏi lên Ngân hàng Đám mây!', 'success');
              })
              .catch(err => console.warn('Cloud sync question failed:', err));
          }
        }
        ExamApp.App.showToast(isEdit ? 'Đã cập nhật câu hỏi.' : 'Đã thêm câu hỏi mới vào Ngân hàng.', 'success');
        onSaved();
      });
    });
  }

  function renderQuestionCard(q, opts) {
    const o = opts || {};
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const lvLabel = { biet: 'Biết', hieu: 'Hiểu', vd: 'Vận dụng' }[q.level] || q.level;
    const lvCls = { biet: 'badge-biet', hieu: 'badge-hieu', vd: 'badge-vd' }[q.level] || 'badge-type';
    const typeLabel = { mcq: 'Nhiều lựa chọn', tf: 'Đúng – Sai', short: 'Trả lời ngắn', essay: 'Tự luận' }[q.type] || q.type;

    let bodyHtml = '';
    if (q.type === 'mcq') {
      const letters = ['A', 'B', 'C', 'D'];
      bodyHtml = `<div class="q-options-grid">
        ${(q.options || []).map((opt, i) => {
          const isC = q.answer === letters[i];
          return `<div class="q-option ${isC ? 'is-correct' : ''}"><strong>${letters[i]}.</strong> ${renderRich(cleanOptText(opt))}</div>`;
        }).join('')}
      </div>`;
      if (q.solution) {
        bodyHtml += `<div style="margin-top:6px;font-size:12.5px;color:#1e293b;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
      }
    } else if (q.type === 'tf') {
      bodyHtml = `<div class="tf-list">
        ${(q.tfItems || []).map((it, i) => {
          const ch = String.fromCharCode(97 + i);
          return `<div class="tf-item">
            <span><strong>${ch})</strong> ${renderRich(cleanTfText(it.text))}</span>
            <span style="white-space:nowrap;">
              ${it.level ? `<span class="badge badge-${it.level === 'biet' ? 'biet' : (it.level === 'hieu' ? 'hieu' : 'vd')}">${esc(it.level)}</span>` : ''}
              <strong style="margin-left:6px;color:${it.correct ? '#15803d' : '#b91c1c'};">${it.correct ? 'Đúng' : 'Sai'}</strong>
            </span>
          </div>`;
        }).join('')}
      </div>`;
      if (q.solution) {
        bodyHtml += `<div style="margin-top:6px;font-size:12.5px;color:#1e293b;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
      }
    } else if (q.type === 'short') {
      bodyHtml = `<div style="margin-top:6px;"><strong>Đáp số:</strong> <span class="badge badge-biet">${renderRich(q.answer)}</span></div>`;
      if (q.solution) {
        bodyHtml += `<div style="margin-top:6px;font-size:12.5px;color:#1e293b;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
      }
    } else if (q.type === 'essay' && Array.isArray(q.rubric) && q.rubric.length > 0) {
      bodyHtml = `<div style="margin-top:6px;font-size:12.5px;color:#334155;">
        <strong>Hướng dẫn chấm:</strong>
        <ul class="rubric-list">
          ${q.rubric.map(r => `<li>${renderRich(r.step || '')} (<em>${r.point}đ</em>)</li>`).join('')}
        </ul>
      </div>`;
    } else if (q.type === 'essay' && q.solution) {
      bodyHtml = `<div style="margin-top:6px;font-size:12.5px;color:#334155;"><strong>Lời giải:</strong> ${renderRich(q.solution)}</div>`;
    }

    const visInner = renderSafeVisualHtml(q, 180);
    const visual = visInner ? `<div class="svg-holder">${visInner}</div>` : '';
    const unitInfo = getUnitDisplay(q.subject, q.grade, q.unitId);
    const isChecked = selectedIds.has(q.id);
    const canMod = !(ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function') || ExamApp.CloudBank.canModifyQuestion(q);
    const isAdm = Boolean(ExamApp.CloudBank && typeof ExamApp.CloudBank.isAdmin === 'function' && ExamApp.CloudBank.isAdmin());
    const apStatus = (q.approvalStatus || 'approved') === 'draft' ? 'draft' : 'approved';
    const apBadge = apStatus === 'draft'
      ? '<span class="badge badge-local" title="Câu hỏi bản nháp cá nhân (chờ Tổ trưởng duyệt vào Ngân hàng chuẩn Tổ)">📝 Bản nháp</span>'
      : '<span class="badge badge-biet" title="Đã kiểm duyệt trong Ngân hàng chuẩn của Tổ">✅ Chuẩn Tổ</span>';
    const usedCnt = Number(q.usedCount) || 0;
    const usageBadge = (q.lastUsedLabel || usedCnt > 0)
      ? `<span class="badge badge-hieu" title="Lịch sử ra đề gần nhất: ${esc(q.lastUsedLabel || 'Đã dùng')}${usedCnt > 1 ? ` (${usedCnt} lần)` : ''}">📅 Đã ra: ${esc(q.lastUsedLabel || (usedCnt + ' lần'))}</span>`
      : '';
    const srcBadge = q._source === 'cloud'
      ? `<span class="badge badge-cloud" title="Đồng bộ từ Ngân hàng Đám mây${q.sourceFile ? ' · ' + esc(q.sourceFile) : ''}">☁️ Đám mây${q.authorName ? ' · ' + esc(q.authorName) : ''}</span>`
      : (q._source === 'seed'
        ? '<span class="badge badge-seed" title="Ngân hàng mặc định có sẵn trên web">📦 Có sẵn trên web</span>'
        : '<span class="badge badge-local" title="Lưu cục bộ trên trình duyệt này">💻 Cục bộ</span>');

    return `<div class="q-card" data-qid="${esc(q.id)}">
      <div class="q-card-head">
        <div class="q-card-tags">
          ${o.showSelection ? `<input type="checkbox" class="chk-q-sel" data-id="${esc(q.id)}" ${isChecked ? 'checked' : ''} title="Chọn câu này để chỉnh sửa hàng loạt">` : ''}
          <span class="badge badge-type">${esc(ExamApp.Presets.getSubjectName(q.subject))} ${q.grade}</span>
          <span class="badge badge-type">${typeLabel}</span>
          <span class="badge ${lvCls}">${lvLabel}</span>
          <span class="badge badge-comp">${esc(q.competency || '')}</span>
          ${apBadge}
          ${usageBadge}
          ${srcBadge}
          ${q.unitId ? `<span class="badge q-unit-badge" title="${esc(unitInfo.full)}">📚 ${esc(unitInfo.short)}</span>` : ''}
        </div>
        <div class="btn-group">
          ${o.showActions !== false ? `
            ${isAdm && apStatus === 'draft' ? `<button class="btn btn-xs btn-success btn-approve-q" data-id="${esc(q.id)}" title="Duyệt câu này vào Ngân hàng chuẩn của Tổ">✅ Duyệt chuẩn Tổ</button>` : ''}
            <button class="btn btn-xs btn-outline btn-view-q" data-id="${esc(q.id)}">👁️ Xem</button>
            <button class="btn btn-xs btn-soft btn-copy-q" data-id="${esc(q.id)}">📋 Copy</button>
            ${canMod ? `<button class="btn btn-xs btn-outline btn-edit-q" data-id="${esc(q.id)}">✏️ Sửa</button>` : ''}
            ${canMod ? `<button class="btn btn-xs btn-danger btn-del-q" data-id="${esc(q.id)}">Xóa</button>` : ''}
          ` : ''}
        </div>
      </div>
      <div>${renderRich(q.content)}</div>
      ${visual}
      ${bodyHtml}
    </div>`;
  }

  function renderBankTable(pageItems, totalFilteredCount) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const renderRich = ExamApp.MathRenderer.renderRichContent;
    const allPageChecked = pageItems.length > 0 && pageItems.every(q => selectedIds.has(q.id));

    return `<div class="table-scroll">
      <table class="cv-table bank-inline-table" style="min-width:960px;">
        <thead>
          <tr>
            <th style="width:34px;text-align:center;"><input type="checkbox" id="chkSelectAllPage" ${allPageChecked ? 'checked' : ''} title="Chọn tất cả trang này (${totalFilteredCount} câu)"></th>
            <th style="width:42px;">STT</th>
            <th>Nội dung &amp; Đáp án</th>
            <th style="width:92px;">Môn</th>
            <th style="width:86px;">Lớp</th>
            <th style="width:210px;">Bài học</th>
            <th style="width:120px;">Dạng thức</th>
            <th style="width:100px;">Mức độ</th>
            <th style="width:78px;">Năng lực</th>
            <th style="width:108px;">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${pageItems.map((q, idx) => {
            const comps = ExamApp.Presets.getCompetenciesBySubject(q.subject);
            const previewRaw = String(q.content || '');
            const previewShort = previewRaw.length > 180 ? previewRaw.slice(0, 178) + '…' : previewRaw;
            const canMod = !(ExamApp.CloudBank && typeof ExamApp.CloudBank.canModifyQuestion === 'function') || ExamApp.CloudBank.canModifyQuestion(q);
            const srcHint = q._source === 'cloud'
              ? ` · <span class="badge badge-cloud" style="font-size:10px;padding:1px 5px;">☁️ ${esc(q.authorName || 'Đám mây')}</span>`
              : (q._source === 'seed'
                ? ' · <span class="badge badge-seed" style="font-size:10px;padding:1px 5px;">📦 Web</span>'
                : ' · <span class="badge badge-local" style="font-size:10px;padding:1px 5px;">💻 Cục bộ</span>');
            const ansHint = q.type === 'mcq'
              ? `<span style="color:#15803d;font-weight:700;">ĐA: ${esc(q.answer || 'A')}</span>`
              : (q.type === 'tf'
                ? `<span style="color:#1e40af;">${(q.tfItems || []).map((it, ii) => `${String.fromCharCode(97 + ii)})${it.correct ? 'Đ' : 'S'}`).join(' ')}</span>`
                : (q.type === 'short' ? `<span style="color:#15803d;">ĐS: ${esc(q.answer || '')}</span>` : '<span style="color:#475569;">Tự luận</span>'));
            return `<tr>
              <td style="text-align:center;"><input type="checkbox" class="chk-q-sel" data-id="${esc(q.id)}" ${selectedIds.has(q.id) ? 'checked' : ''}></td>
              <td style="text-align:center;font-weight:700;">${(page - 1) * pageSize + idx + 1}</td>
              <td style="font-size:12px;max-width:300px;">
                <div>${renderRich(previewShort)}</div>
                <div style="margin-top:3px;font-size:11px;">${ansHint}${srcHint}${q.imageDataUrl ? ' · <span style="color:#0369a1;">🖼️ Có hình ảnh</span>' : ''}${q.svg ? ' · <span style="color:#0369a1;">📈 SVG</span>' : ''}</div>
              </td>
              <td>
                <select class="form-control bk-inline-subj" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  ${ExamApp.Presets.renderSubjectOptionsHtml(q.subject)}
                </select>
              </td>
              <td>
                <select class="form-control bk-inline-grade" data-id="${esc(q.id)}" ${canMod ? '' : 'disabled'}>
                  ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${Number(q.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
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
                <button type="button" class="btn btn-xs btn-outline btn-view-q" data-id="${esc(q.id)}" title="Xem chi tiết">👁️</button>
                ${canMod ? `<button type="button" class="btn btn-xs btn-outline btn-edit-q" data-id="${esc(q.id)}" title="Sửa chi tiết">✏️</button>` : ''}
                ${canMod ? `<button type="button" class="btn btn-xs btn-danger btn-del-q" data-id="${esc(q.id)}" title="Xóa">🗑️</button>` : ''}
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
  }

  let unsubBankChange = null;
  let unsubCloudChange = null;
  let autoPdfLastSummaryHtml = '';

  function renderCloudStatusPanelHtml(bank) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const list = Array.isArray(bank) ? bank : [];
    const cloudCnt = list.filter(q => q && q._source === 'cloud').length;
    const seedCnt = list.filter(q => q && q._source === 'seed').length;
    const localCnt = list.filter(q => q && q._source !== 'cloud' && q._source !== 'seed').length;
    const st = (ExamApp.CloudBank && ExamApp.CloudBank.getStatus)
      ? ExamApp.CloudBank.getStatus()
      : { status: 'offline_file', signedIn: false, user: null, isHttp: false };
    const batches = (ExamApp.CloudBank && ExamApp.CloudBank.getRecentBatches)
      ? ExamApp.CloudBank.getRecentBatches()
      : [];
    const hasAiKey = Boolean(ExamApp.GeminiAI && ExamApp.GeminiAI.hasValidSharedKey && ExamApp.GeminiAI.hasValidSharedKey());

    let authBlock = '';
    if (!st.isHttp) {
      authBlock = '<span class="badge badge-seed">Đang mở tệp offline (chưa kết nối Đám mây)</span>';
    } else if (st.signedIn && st.user) {
      authBlock = `
        <span class="badge badge-cloud">✓ ${esc(st.user.displayName)}${st.user.isAdmin ? ' (Quản trị)' : ''}</span>
        ${(localCnt > 0 || seedCnt > 0) ? `<button type="button" class="btn btn-xs btn-success" id="btnSyncLocalToCloud">☁️ Đẩy ${localCnt + seedCnt} câu lên Đám mây</button>` : ''}
        <button type="button" class="btn btn-xs btn-outline" id="btnCloudSignOut">Đăng xuất</button>
      `;
    } else {
      authBlock = `<button type="button" class="btn btn-xs btn-primary" id="btnCloudSignIn">☁️ Đăng nhập Google để đồng bộ &amp; cập nhật chung</button>`;
    }

    const fmtBatchTime = (b) => {
      try {
        if (b.createdAt && typeof b.createdAt.toDate === 'function') {
          return b.createdAt.toDate().toLocaleString('vi-VN');
        }
      } catch (e) {}
      return 'Vừa xong';
    };

    const batchesHtml = batches.length > 0
      ? `<details class="cloud-batches-details">
          <summary>🕒 Lịch sử cập nhật PDF / Đề gần đây (${batches.length} đợt)</summary>
          <div class="cloud-batches-list">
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
          </div>
        </details>`
      : '';

    return `
      <div class="card cloud-bank-panel" id="cloudBankPanel">
        <div class="cloud-bank-header">
          <div>
            <strong>☁️ Ngân hàng Đám mây dùng chung &amp; Tự động cập nhật từ PDF</strong>
            <div class="cloud-bank-stats">
              <span>Tổng: <strong>${list.length}</strong> câu</span>
              <span>· 📦 Có sẵn trên web: <strong>${seedCnt}</strong></span>
              <span>· ☁️ Đám mây: <strong>${cloudCnt}</strong></span>
              <span>· 💻 Cục bộ: <strong>${localCnt}</strong></span>
              ${st.error ? `<span style="color:#b91c1c;">· ⚠ ${esc(st.error)}</span>` : ''}
            </div>
          </div>
          <div class="btn-group">${authBlock}</div>
        </div>

        <div class="auto-pdf-dropzone" id="autoPdfDropZone">
          <div class="auto-pdf-drop-top">
            <div class="auto-pdf-prompt">
              <div class="auto-pdf-icon">📄</div>
              <div>
                <strong>Kéo thả 1 hoặc nhiều file PDF / Word (.docx) / TeX vào đây</strong>
                <div style="font-size:12px;color:#475569;">Hệ thống tự nhận diện môn/lớp, tách 4 dạng câu hỏi + đáp án, lọc trùng lặp, lưu cục bộ và tự động đồng bộ lên Ngân hàng Đám mây dùng chung.</div>
              </div>
            </div>
            <label class="btn btn-primary btn-sm" style="margin:0;cursor:pointer;white-space:nowrap;">
              📂 Chọn nhiều tệp PDF / Word
              <input type="file" id="inpAutoMultiPdf" accept=".pdf,.docx,.tex,.txt" multiple style="display:none;">
            </label>
          </div>
          <div class="auto-pdf-options">
            <label class="auto-pdf-opt-item">
              Môn:
              <select class="form-control" id="autoPdfSubject" style="width:auto;padding:3px 6px;font-size:12px;">
                ${ExamApp.Presets.renderSubjectOptionsHtml('auto', { includeAll: true, allLabel: 'Tự nhận diện từ PDF' })}
              </select>
            </label>
            <label class="auto-pdf-opt-item">
              Lớp:
              <select class="form-control" id="autoPdfGrade" style="width:auto;padding:3px 6px;font-size:12px;">
                <option value="auto" selected>Tự nhận diện</option>
                ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}">Lớp ${g}</option>`).join('')}
              </select>
            </label>
            <label class="auto-pdf-opt-item" style="cursor:pointer;">
              <input type="checkbox" id="chkAutoSaveCloud" checked>
              <span>⚡ Tự động lưu &amp; đồng bộ Đám mây ngay khi thả file</span>
            </label>
            <label class="auto-pdf-opt-item" style="cursor:pointer;">
              <input type="checkbox" id="chkAutoAiOcr" ${hasAiKey ? 'checked' : ''}>
              <span>🤖 Tự dùng AI OCR khi PDF scan / lỗi MathType</span>
            </label>
          </div>
          <div style="margin-top:8px;">
            ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('autoPdfAiKeyBar') : ''}
            <div style="font-size:11.5px;color:#64748b;margin-top:-6px;">💡 PDF xuất từ <strong>iExam</strong> là dạng ảnh nguyên trang (không có lớp văn bản). Thầy cô dán API Key Gemini miễn phí 1 lần ở ô trên để hệ thống tự đọc OCR chính xác cả công thức LaTeX.</div>
          </div>
          <div id="autoPdfProgress" class="auto-pdf-progress" style="display:none;">
            <div class="auto-pdf-progress-bar"><div class="auto-pdf-progress-fill" id="autoPdfProgressFill"></div></div>
            <div id="autoPdfProgressText" style="font-size:12px;color:#1e3a8a;margin-top:4px;"></div>
          </div>
          <div id="autoPdfSummary" class="auto-pdf-summary" style="${autoPdfLastSummaryHtml ? '' : 'display:none;'}">${autoPdfLastSummaryHtml}</div>
        </div>
        ${batchesHtml}
      </div>
    `;
  }

  function render(container) {
    const bank = ExamApp.Store.getState().questionBank || [];
    const esc = ExamApp.MathRenderer.escapeHtml;

    if (unsubBankChange) { try { unsubBankChange(); } catch (e) {} unsubBankChange = null; }
    if (unsubCloudChange) { try { unsubCloudChange(); } catch (e) {} unsubCloudChange = null; }

    container.innerHTML = `
      ${renderCloudStatusPanelHtml(bank)}
      <div class="card">
        <div class="card-header">
          <div>
            <h3>Ngân hàng câu hỏi nội bộ Tổ Toán – Tin (<span id="bankTotalCount">${bank.length}</span> câu)</h3>
            <p class="card-subtitle">Xem chi tiết, sửa trực tiếp theo bảng, chỉnh sửa hàng loạt, hỗ trợ LaTeX Toán học, vẽ đồ thị SVG, chèn ảnh và chia sẻ JSON chuẩn iMath.</p>
          </div>
          <div class="btn-group">
            <button class="btn btn-primary btn-sm" id="btnNewQuestion">+ Soạn câu hỏi mới</button>
            <button class="btn btn-soft btn-sm" id="btnImportBankFile">📥 Nhập Word / PDF (.docx, .pdf)</button>
            <button class="btn btn-outline btn-sm" id="btnBankImportTemplate" title="Xem &amp; tải file Word / PDF mẫu chuẩn nhập Ngân hàng">📄 Mẫu nhập (.docx/.pdf)</button>
            <button class="btn btn-sm" id="btnCoverageHeatmap" style="background:#0f766e;color:#fff;border-color:#0f766e;" title="Xem Bản đồ độ phủ câu hỏi theo Chương/Bài × Mức độ, phát hiện ngay bài đang thiếu câu hỏi để phân công Tổ">🗺️ Bản đồ độ phủ Ngân hàng</button>
            <button class="btn btn-warning btn-sm" id="btnAiClassifyLevels">🤖 AI phân loại (Môn·Lớp·Bài·Mức độ)</button>
            <button class="btn btn-success btn-sm" id="btnAiReviewBank">🛡️ AI rà soát &amp; chỉnh chuẩn SGK</button>
            <button class="btn btn-sm" id="btnDuplicateReviewBank" style="background:#1e40af;color:#fff;border-color:#1e40af;" title="Quét toàn bộ Ngân hàng câu hỏi để phát hiện câu trùng hoặc gần giống nội dung, xóa gọn hoặc nhờ AI tạo câu mới thay thế">🔍 Rà soát trùng nội dung</button>
            <button class="btn btn-outline btn-sm" id="btnOpenExportBankModal">📤 Xuất Ngân hàng (Word·PDF·TeX·JSON)</button>
            <label class="btn btn-outline btn-sm" style="margin:0;">
              Nhập Ngân hàng (.json)
              <input type="file" id="inpImportBankJson" accept=".json" style="display:none;">
            </label>
          </div>
        </div>

        <div class="grid-4" style="margin-bottom:8px;">
          <select class="form-control" id="fltSubject">
            ${ExamApp.Presets.renderSubjectOptionsHtml(filters.subject, { includeAll: true, allLabel: 'Tất cả các môn GDPT 2018' })}
          </select>
          <select class="form-control" id="fltGrade">
            <option value="all" ${filters.grade === 'all' ? 'selected' : ''}>Tất cả Khối lớp</option>
            ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${Number(filters.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
          </select>
          <select class="form-control" id="fltChapter">
            ${buildChapterOptionsForPair(filters.subject, filters.grade, filters.chapter, { val: 'all', text: 'Tất cả Chương / Chủ đề' })}
          </select>
          <select class="form-control" id="fltUnit">
            ${buildUnitOptionsForPair(filters.subject, filters.grade, filters.unit, { val: 'all', text: 'Tất cả Bài học', valueMode: 'unitOnly' }, filters.chapter)}
          </select>
        </div>
        <div class="grid-4" style="margin-bottom:8px;">
          <select class="form-control" id="fltType">
            <option value="all" ${filters.type === 'all' ? 'selected' : ''}>Tất cả Dạng thức</option>
            <option value="mcq" ${filters.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
            <option value="tf" ${filters.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
            <option value="short" ${filters.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
            <option value="essay" ${filters.type === 'essay' ? 'selected' : ''}>Tự luận</option>
          </select>
          <select class="form-control" id="fltLevel">
            <option value="all" ${filters.level === 'all' ? 'selected' : ''}>Tất cả Mức độ</option>
            <option value="biet" ${filters.level === 'biet' ? 'selected' : ''}>Biết</option>
            <option value="hieu" ${filters.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
            <option value="vd" ${filters.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
          </select>
          <select class="form-control" id="fltApproval">
            <option value="all" ${filters.approval === 'all' ? 'selected' : ''}>Tất cả Trạng thái duyệt</option>
            <option value="approved" ${filters.approval === 'approved' ? 'selected' : ''}>✅ Ngân hàng chuẩn Tổ (Đã duyệt)</option>
            <option value="draft" ${filters.approval === 'draft' ? 'selected' : ''}>📝 Bản nháp cá nhân (Chờ duyệt)</option>
          </select>
          <select class="form-control" id="fltUsage">
            <option value="all" ${filters.usage === 'all' ? 'selected' : ''}>Tất cả Lịch sử ra đề</option>
            <option value="unused" ${filters.usage === 'unused' ? 'selected' : ''}>🆕 Chưa từng ra đề</option>
            <option value="used" ${filters.usage === 'used' ? 'selected' : ''}>📅 Đã sử dụng trong đề</option>
          </select>
        </div>
        <div style="margin-bottom:10px;">
          <input type="text" class="form-control" id="fltSearch" value="${esc(filters.search)}" placeholder="🔍 Tìm nhanh theo nội dung câu hỏi, công thức...">
        </div>

        <div class="bank-toolbar" id="bankToolbar">
          <div id="bankFilterStats" style="font-size:12.5px;color:#334155;"></div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select class="form-control" id="selBankPageSize" style="width:auto;font-size:12px;padding:4px 8px;">
              <option value="25" ${pageSize === 25 ? 'selected' : ''}>25 câu / trang</option>
              <option value="50" ${pageSize === 50 ? 'selected' : ''}>50 câu / trang</option>
              <option value="9999" ${pageSize >= 9999 ? 'selected' : ''}>Hiện tất cả</option>
            </select>
            <div class="bank-view-switch">
              <button type="button" class="btn btn-xs ${viewMode === 'cards' ? 'btn-primary' : 'btn-outline'}" id="btnViewCards">🃏 Xem dạng Thẻ</button>
              <button type="button" class="btn btn-xs ${viewMode === 'table' ? 'btn-primary' : 'btn-outline'}" id="btnViewTable">📊 Bảng xem &amp; sửa nhanh</button>
            </div>
          </div>
        </div>

        <div class="bank-bulk-bar" id="bankBulkBar" style="display:none;"></div>

        <div id="bankListArea"></div>
      </div>
    `;

    const getFilteredQuestions = () => {
      const curBank = ExamApp.Store.getState().questionBank || [];
      return filterBankQuestions(curBank, filters);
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
      const isAdm = Boolean(ExamApp.CloudBank && typeof ExamApp.CloudBank.isAdmin === 'function' && ExamApp.CloudBank.isAdmin());
      bulkEl.style.display = 'flex';
      bulkEl.innerHTML = `
        <strong>Đang chọn ${selectedIds.size} câu</strong>
        <button type="button" class="btn btn-xs btn-outline" id="btnSelectAllFiltered">Chọn tất cả (${filtered.length})</button>
        <button type="button" class="btn btn-xs btn-outline" id="btnClearSelection">Bỏ chọn</button>
        <select class="form-control" id="bulkSubj" style="width:auto;font-size:12px;padding:4px 6px;">
          <option value="">-- Giữ Môn --</option>
          ${ExamApp.Presets.renderSubjectOptionsHtml('')}
        </select>
        <select class="form-control" id="bulkGrade" style="width:auto;font-size:12px;padding:4px 6px;">
          <option value="">-- Giữ Lớp --</option>
          ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}">Lớp ${g}</option>`).join('')}
        </select>
        <select class="form-control" id="bulkUnit" style="max-width:210px;font-size:12px;padding:4px 6px;">
          ${buildUnitOptionsForPair(bulkSubjVal, bulkGradeVal, '', { val: '', text: '-- Giữ Bài học --' })}
        </select>
        <select class="form-control" id="bulkLevel" style="width:auto;font-size:12px;padding:4px 6px;">
          <option value="">-- Giữ Mức độ --</option>
          <option value="biet">Biết</option>
          <option value="hieu">Hiểu</option>
          <option value="vd">Vận dụng</option>
        </select>
        <button type="button" class="btn btn-xs btn-primary" id="btnBulkApply">Áp dụng hàng loạt</button>
        ${isAdm ? '<button type="button" class="btn btn-xs btn-success" id="btnBulkApproveDept">✅ Duyệt chuẩn Tổ</button>' : ''}
        ${isAdm ? '<button type="button" class="btn btn-xs btn-outline" id="btnBulkDraftDept">📝 Chuyển bản nháp</button>' : ''}
        <button type="button" class="btn btn-xs btn-warning" id="btnBulkAiClassify">🤖 AI phân loại đã chọn</button>
        <button type="button" class="btn btn-xs btn-success" id="btnBulkAiReview">🛡️ AI rà soát đã chọn</button>
        <button type="button" class="btn btn-xs btn-outline" id="btnBulkExportSelected">📤 Xuất đã chọn</button>
        <button type="button" class="btn btn-xs btn-danger" id="btnBulkDelete">🗑️ Xóa đã chọn</button>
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
        ExamApp.App.showToast(`Đã cập nhật hàng loạt ${modifiedList.length} câu hỏi và tự động lưu!`, 'success');
        renderBankList();
      });
      const btnBulkApprove = bulkEl.querySelector('#btnBulkApproveDept');
      if (btnBulkApprove) {
        btnBulkApprove.addEventListener('click', async () => {
          const targetQs = (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id));
          btnBulkApprove.disabled = true;
          try {
            await ExamApp.CloudBank.setQuestionsApprovalStatus(targetQs, 'approved');
            ExamApp.App.showToast(`Đã duyệt ${targetQs.length} câu hỏi vào Ngân hàng chuẩn Tổ!`, 'success');
            renderBankList();
          } catch (err) {
            ExamApp.App.showToast('Lỗi duyệt câu hỏi: ' + err.message, 'error');
            btnBulkApprove.disabled = false;
          }
        });
      }
      const btnBulkDraft = bulkEl.querySelector('#btnBulkDraftDept');
      if (btnBulkDraft) {
        btnBulkDraft.addEventListener('click', async () => {
          const targetQs = (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id));
          btnBulkDraft.disabled = true;
          try {
            await ExamApp.CloudBank.setQuestionsApprovalStatus(targetQs, 'draft');
            ExamApp.App.showToast(`Đã chuyển ${targetQs.length} câu hỏi về trạng thái Bản nháp.`, 'info');
            renderBankList();
          } catch (err) {
            ExamApp.App.showToast('Lỗi cập nhật trạng thái: ' + err.message, 'error');
            btnBulkDraft.disabled = false;
          }
        });
      }
      bulkEl.querySelector('#btnBulkDelete').addEventListener('click', () => {
        const cnt = selectedIds.size;
        if (!confirm(`Thầy có chắc chắn muốn xóa ${cnt} câu hỏi đang chọn khỏi Ngân hàng?`)) return;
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
        if (targetQs.length > 25 && !confirm(`Sẽ gửi ${targetQs.length} câu hỏi qua AI theo từng lô 15 câu để phân loại Môn, Lớp, Dạng, Bài học và Mức độ. Thầy tiếp tục?`)) {
          return;
        }
        const oldTxt = triggerBtn ? triggerBtn.textContent : '';
        if (triggerBtn) {
          triggerBtn.disabled = true;
          triggerBtn.textContent = `AI đang phân loại ${targetQs.length} câu...`;
        }
        try {
          const classified = await ExamApp.GeminiAI.classifyQuestionLevels(targetQs, filters.subject, filters.grade);
          const updated = applyAiClassificationResults(targetQs, classified);
          persistAndAutoSyncQuestions(targetQs, [], 'AI phân loại');
          renderBankList();
          ExamApp.App.showToast(`AI đã tự động phân loại (Môn, Lớp, Dạng, Bài học, Mức độ) cho ${updated} câu hỏi và tự động lưu!`, 'success');
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
        } finally {
          if (triggerBtn) {
            triggerBtn.disabled = false;
            triggerBtn.textContent = oldTxt;
          }
        }
      });
    };

    const renderBankList = () => {
      const curBank = ExamApp.Store.getState().questionBank || [];
      const totalEl = container.querySelector('#bankTotalCount');
      if (totalEl) totalEl.textContent = String(curBank.length);

      const filtered = getFilteredQuestions();
      const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
      if (page > totalPages) page = totalPages;
      if (page < 1) page = 1;
      const startIdx = (page - 1) * pageSize;
      const pageItems = filtered.slice(startIdx, startIdx + pageSize);

      const statsEl = container.querySelector('#bankFilterStats');
      if (statsEl) {
        const cMcq = filtered.filter(q => q.type === 'mcq').length;
        const cTf = filtered.filter(q => q.type === 'tf').length;
        const cShort = filtered.filter(q => q.type === 'short').length;
        const cEssay = filtered.filter(q => q.type === 'essay').length;
        const cB = filtered.filter(q => q.level === 'biet').length;
        const cH = filtered.filter(q => q.level === 'hieu').length;
        const cV = filtered.filter(q => q.level === 'vd').length;
        statsEl.innerHTML = `Hiển thị <strong>${filtered.length}</strong> / ${curBank.length} câu &nbsp;|&nbsp; <span style="color:#475569;">NLC: ${cMcq} · Đ/S: ${cTf} · TLN: ${cShort} · Tự luận: ${cEssay} &nbsp;|&nbsp; Biết: ${cB} · Hiểu: ${cH} · VD: ${cV}</span>`;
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
        ? '<div style="text-align:center;padding:30px;color:#64748b;">Không có câu hỏi nào khớp bộ lọc.</div>'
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

      const prevBtn = area.querySelector('#btnBankPrevPage');
      const nextBtn = area.querySelector('#btnBankNextPage');
      if (prevBtn) prevBtn.addEventListener('click', () => { page = Math.max(1, page - 1); renderBankList(); });
      if (nextBtn) nextBtn.addEventListener('click', () => { page = Math.min(totalPages, page + 1); renderBankList(); });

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
          renderBulkBar(filtered);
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
          btn.textContent = '✓ Đã copy';
          ExamApp.App.showToast('Đã copy câu hỏi vào bộ nhớ tạm!', 'success');
          setTimeout(() => { btn.textContent = old; }, 1400);
        });
      });

      area.querySelectorAll('.btn-approve-q').forEach(btn => {
        btn.addEventListener('click', async () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (!q) return;
          btn.disabled = true;
          btn.textContent = 'Đang duyệt...';
          try {
            if (ExamApp.CloudBank && typeof ExamApp.CloudBank.setQuestionsApprovalStatus === 'function') {
              await ExamApp.CloudBank.setQuestionsApprovalStatus([q], 'approved');
            } else {
              ExamApp.Store.setQuestionsApprovalLocal([q.id], 'approved');
            }
            ExamApp.App.showToast('Đã duyệt câu hỏi vào Ngân hàng chuẩn Tổ!', 'success');
            renderBankList();
          } catch (err) {
            ExamApp.App.showToast('Lỗi duyệt câu hỏi: ' + err.message, 'error');
            btn.disabled = false;
            btn.textContent = '✅ Duyệt chuẩn Tổ';
          }
        });
      });

      area.querySelectorAll('.btn-edit-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = ExamApp.Store.getQuestionById(btn.getAttribute('data-id'));
          if (q) openQuestionEditor(q, renderBankList);
        });
      });

      area.querySelectorAll('.btn-del-q').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-id');
          const targetQ = ExamApp.Store.getQuestionById(id);
          if (targetQ && targetQ._source === 'cloud' && ExamApp.CloudBank && !ExamApp.CloudBank.canModifyQuestion(targetQ)) {
            ExamApp.App.showToast('Chỉ người đăng hoặc quản trị viên mới có thể xóa câu hỏi Đám mây này.', 'warn');
            return;
          }
          if (!confirm('Thầy có chắc chắn muốn xóa câu hỏi này khỏi Ngân hàng (và gỡ khỏi các đề đang dùng)?')) return;
          selectedIds.delete(id);
          if (targetQ && targetQ._source === 'cloud' && ExamApp.CloudBank && ExamApp.CloudBank.getStatus().signedIn) {
            ExamApp.CloudBank.deleteCloudQuestion(targetQ).catch(err => {
              ExamApp.App.showToast('Lỗi xóa trên Đám mây: ' + err.message, 'error');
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

    container.querySelector('#btnNewQuestion').addEventListener('click', () => openQuestionEditor(null, renderBankList));
    container.querySelector('#btnImportBankFile').addEventListener('click', () => openBankFileImporterModal(renderBankList));
    container.querySelector('#btnBankImportTemplate').addEventListener('click', () => {
      const prof = ExamApp.Store.getActiveProfile();
      const s = filters.subject !== 'all' ? filters.subject : ((prof && prof.meta && prof.meta.subject) || 'math');
      const g = filters.grade !== 'all' ? Number(filters.grade) : ((prof && prof.meta && Number(prof.meta.grade)) || 10);
      openBankImportTemplateModal(s, g, () => openBankFileImporterModal(renderBankList));
    });

    const covBtn = container.querySelector('#btnCoverageHeatmap');
    if (covBtn) {
      covBtn.addEventListener('click', () => {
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

    container.querySelector('#btnViewCards').addEventListener('click', () => { viewMode = 'cards'; renderBankList(); });
    container.querySelector('#btnViewTable').addEventListener('click', () => { viewMode = 'table'; renderBankList(); });
    container.querySelector('#selBankPageSize').addEventListener('change', (e) => {
      pageSize = Number(e.target.value) || 25;
      page = 1;
      renderBankList();
    });

    container.querySelector('#btnAiClassifyLevels').addEventListener('click', () => {
      const targetQs = selectedIds.size > 0
        ? (ExamApp.Store.getState().questionBank || []).filter(q => selectedIds.has(q.id))
        : getFilteredQuestions();
      runAiClassifyTarget(targetQs, container.querySelector('#btnAiClassifyLevels'));
    });

    container.querySelector('#btnAiReviewBank').addEventListener('click', () => {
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
          }
        }
      });
    });

    const dupBtn = container.querySelector('#btnDuplicateReviewBank');
    if (dupBtn) {
      dupBtn.addEventListener('click', () => {
        openDuplicateReviewBankModal(() => {
          ExamApp.App.refreshHeader();
          renderBankList();
        }, { filteredQuestions: getFilteredQuestions() });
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

    ['fltSubject', 'fltGrade', 'fltChapter', 'fltUnit', 'fltType', 'fltLevel', 'fltApproval', 'fltUsage'].forEach(id => {
      const el = container.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('change', () => {
        filters.subject = container.querySelector('#fltSubject').value;
        filters.grade = container.querySelector('#fltGrade').value;
        filters.chapter = container.querySelector('#fltChapter').value;
        if (id === 'fltSubject' || id === 'fltGrade') {
          syncChapterAndUnitFilterOptions(true);
        } else if (id === 'fltChapter') {
          syncChapterAndUnitFilterOptions(true);
        }
        filters.unit = container.querySelector('#fltUnit').value;
        filters.type = container.querySelector('#fltType').value;
        filters.level = container.querySelector('#fltLevel').value;
        filters.approval = container.querySelector('#fltApproval') ? container.querySelector('#fltApproval').value : 'all';
        filters.usage = container.querySelector('#fltUsage') ? container.querySelector('#fltUsage').value : 'all';
        page = 1;
        renderBankList();
      });
    });

    container.querySelector('#fltSearch').addEventListener('input', (e) => {
      filters.search = e.target.value;
      page = 1;
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        searchDebounceTimer = null;
        renderBankList();
      }, 150);
    });

    container.querySelector('#btnOpenExportBankModal').addEventListener('click', () => {
      openExportBankModal(Object.assign({}, filters, { useSelectedOnly: selectedIds.size > 0 }), renderBankList);
    });

    container.querySelector('#inpImportBankJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const totalInFile = Array.isArray(parsed)
            ? parsed.length
            : (parsed && Array.isArray(parsed.questions) ? parsed.questions.length : 0);
          const activeProf = ExamApp.Store.getActiveProfile();
          const ctx = {
            subject: filters.subject !== 'all' ? filters.subject : ((activeProf && activeProf.meta && activeProf.meta.subject) || 'math'),
            grade: filters.grade !== 'all' ? Number(filters.grade) : ((activeProf && activeProf.meta && Number(activeProf.meta.grade)) || 12),
            semester: (activeProf && activeProf.meta && activeProf.meta.semester) || 'all'
          };
          const added = ExamApp.Store.importBankJson(parsed, ctx);
          const dup = Math.max(0, totalInFile - added);
          ExamApp.App.showToast(`Đã nhập thêm ${added} câu hỏi mới vào Ngân hàng${dup > 0 ? ` (bỏ qua ${dup} câu trùng)` : ''}.`, 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast('Tệp JSON ngân hàng không hợp lệ: ' + err.message, 'error');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    // ================= CLOUD BANK & AUTO MULTI-PDF DROPZONE =================
    const btnCloudSignIn = container.querySelector('#btnCloudSignIn');
    if (btnCloudSignIn) {
      btnCloudSignIn.addEventListener('click', async () => {
        try {
          const user = await ExamApp.CloudBank.signIn();
          if (user) {
            ExamApp.App.showToast(`Đã đăng nhập ${user.displayName || 'Google'}. Đang đồng bộ Ngân hàng Đám mây...`, 'success');
            if (ExamApp.App.refreshHeader) ExamApp.App.refreshHeader();
            render(container);
          }
        } catch (err) {
          ExamApp.App.showToast('Lỗi đăng nhập Google: ' + err.message, 'error');
        }
      });
    }

    const btnCloudSignOut = container.querySelector('#btnCloudSignOut');
    if (btnCloudSignOut) {
      btnCloudSignOut.addEventListener('click', async () => {
        await ExamApp.CloudBank.signOut();
        ExamApp.App.showToast('Đã đăng xuất Ngân hàng Đám mây.', 'info');
        if (ExamApp.App.refreshHeader) ExamApp.App.refreshHeader();
        render(container);
      });
    }

    const btnSyncLocal = container.querySelector('#btnSyncLocalToCloud');
    if (btnSyncLocal) {
      btnSyncLocal.addEventListener('click', async () => {
        const oldTxt = btnSyncLocal.textContent;
        btnSyncLocal.disabled = true;
        btnSyncLocal.textContent = 'Đang đồng bộ...';
        try {
          const res = await ExamApp.CloudBank.syncUnsyncedLocalQuestions();
          ExamApp.App.showToast(`Đã đẩy ${res.uploaded} câu lên Ngân hàng Đám mây${res.skipped > 0 ? ` (bỏ qua ${res.skipped} câu trùng)` : ''}!`, 'success');
          render(container);
        } catch (err) {
          ExamApp.App.showToast(err.message || 'Lỗi đồng bộ Đám mây.', 'error');
          btnSyncLocal.disabled = false;
          btnSyncLocal.textContent = oldTxt;
        }
      });
    }

    if (ExamApp.GeminiAI && typeof ExamApp.GeminiAI.bindInlineKeyBar === 'function') {
      ExamApp.GeminiAI.bindInlineKeyBar(container, 'autoPdfAiKeyBar');
      const keyBarEl = container.querySelector('#autoPdfAiKeyBar');
      if (keyBarEl) {
        keyBarEl.addEventListener('input', () => {
          const chk = container.querySelector('#chkAutoAiOcr');
          if (chk && ExamApp.GeminiAI.hasValidSharedKey && ExamApp.GeminiAI.hasValidSharedKey()) {
            chk.checked = true;
          }
        });
      }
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
                if (progTxt) progTxt.textContent = `(${i + 1}/${files.length}) Đang đẩy ${res.questions.length} câu từ ${f.name} lên Đám mây...`;
                const cRes = await ExamApp.CloudBank.uploadQuestions(res.questions, {
                  fileName: res.fileName,
                  fileType: res.fileType,
                  subject: res.subject,
                  grade: res.grade
                });
                totalCloudAdded += cRes.uploaded;
                totalCloudSkipped += cRes.skipped;
                logs.push(`✅ ${esc(res.statusMsg)} Lưu cục bộ +${det.added}, Đám mây +${cRes.uploaded}${cRes.skipped ? ` (bỏ qua ${cRes.skipped} trùng)` : ''}.`);
              } catch (cErr) {
                logs.push(`⚠️ ${esc(res.statusMsg)} Đã lưu cục bộ +${det.added} nhưng lỗi Đám mây: ${esc(cErr.message)}.`);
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

      const cloudHintBtn = (cloudNotSignedIn && totalParsed > 0)
        ? `<div style="margin-top:8px;"><button type="button" class="btn btn-xs btn-primary" id="btnAutoSumSignInUpload">☁️ Đăng nhập Google để đẩy ${totalParsed} câu lên Ngân hàng Đám mây chung</button></div>`
        : '';
      const headLine = `<strong>Hoàn tất ${files.length} tệp:</strong> Nhận diện <strong>${totalParsed}</strong> câu · Thêm mới cục bộ <strong>+${totalLocalAdded}</strong>${totalLocalSkipped ? ` (bỏ qua ${totalLocalSkipped} trùng)` : ''}${!cloudNotSignedIn ? ` · Đồng bộ Đám mây <strong>+${totalCloudAdded}</strong>${totalCloudSkipped ? ` (bỏ qua ${totalCloudSkipped} trùng)` : ''}` : ''}.`;
      autoPdfLastSummaryHtml = `<div>${headLine}</div><div style="margin-top:4px;font-size:12px;color:#334155;">${logs.join('<br>')}</div>${cloudHintBtn}`;
      ExamApp.App.showToast(`Đã cập nhật +${totalLocalAdded} câu vào Ngân hàng${totalCloudAdded > 0 ? ` (Đám mây +${totalCloudAdded})` : ''}.`, totalLocalAdded > 0 || totalCloudAdded > 0 ? 'success' : 'info');
      render(container);

      const sumSignInBtn = container.querySelector('#btnAutoSumSignInUpload');
      if (sumSignInBtn) {
        sumSignInBtn.addEventListener('click', async () => {
          try {
            const firstLower = files.length === 1 ? files[0].name.toLowerCase() : '';
            const detectedType = firstLower.endsWith('.docx') ? 'docx'
              : (firstLower.endsWith('.tex') ? 'tex'
                : (firstLower.endsWith('.txt') ? 'txt' : 'pdf'));
            const cRes = await ExamApp.CloudBank.uploadQuestions(allExtracted, {
              fileName: files.length === 1 ? files[0].name : `${files.length}_tep_PDF`,
              fileType: detectedType,
              subject: subjOverride !== 'auto' ? subjOverride : (allExtracted[0] && allExtracted[0].subject) || 'mixed',
              grade: gradeOverride !== 'auto' ? gradeOverride : 0
            });
            autoPdfLastSummaryHtml = `<div style="color:#15803d;"><strong>☁️ Đã đẩy thành công +${cRes.uploaded} câu lên Ngân hàng Đám mây chung</strong>${cRes.skipped > 0 ? ` (bỏ qua ${cRes.skipped} câu trùng)` : ''}!</div>`;
            ExamApp.App.showToast(`Đã đồng bộ +${cRes.uploaded} câu lên Đám mây!`, 'success');
            if (ExamApp.App.refreshHeader) ExamApp.App.refreshHeader();
            render(container);
          } catch (err) {
            ExamApp.App.showToast(err.message || 'Không đẩy được lên Đám mây.', 'error');
          }
        });
      }
    };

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
          const panelEl = container.querySelector('#cloudBankPanel');
          if (panelEl) {
            const st = ExamApp.CloudBank.getStatus();
            if (!st.loading && !(document.getElementById('autoPdfProgress') && document.getElementById('autoPdfProgress').style.display === 'block')) {
              const tmp = document.createElement('div');
              tmp.innerHTML = renderCloudStatusPanelHtml(ExamApp.Store.getState().questionBank || []);
              if (tmp.firstElementChild && panelEl.parentNode) {
                panelEl.querySelector('.cloud-bank-header').innerHTML = tmp.firstElementChild.querySelector('.cloud-bank-header').innerHTML;
                const oldHist = panelEl.querySelector('.cloud-batches-details');
                const newHist = tmp.firstElementChild.querySelector('.cloud-batches-details');
                if (newHist && oldHist) oldHist.replaceWith(newHist);
                else if (newHist) panelEl.appendChild(newHist);
                // Rebind header auth buttons only
                const si = panelEl.querySelector('#btnCloudSignIn');
                if (si) si.addEventListener('click', () => ExamApp.CloudBank.signIn().then(u => { if (u) render(container); }).catch(e => ExamApp.App.showToast(e.message, 'error')));
                const so = panelEl.querySelector('#btnCloudSignOut');
                if (so) so.addEventListener('click', () => ExamApp.CloudBank.signOut().then(() => render(container)));
                const sy = panelEl.querySelector('#btnSyncLocalToCloud');
                if (sy) {
                  sy.addEventListener('click', async () => {
                    const oldTxt = sy.textContent;
                    sy.disabled = true;
                    sy.textContent = 'Đang đồng bộ...';
                    try {
                      const res = await ExamApp.CloudBank.syncUnsyncedLocalQuestions();
                      ExamApp.App.showToast(`Đã đẩy ${res.uploaded} câu lên Ngân hàng Đám mây${res.skipped > 0 ? ` (bỏ qua ${res.skipped} câu trùng)` : ''}!`, 'success');
                      render(container);
                    } catch (err) {
                      ExamApp.App.showToast(err.message || 'Lỗi đồng bộ Đám mây.', 'error');
                      sy.disabled = false;
                      sy.textContent = oldTxt;
                    }
                  });
                }
              }
            }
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
        return `<div style="margin-top:8px;"><div style="font-weight:700;color:#1d4ed8;font-size:12.5px;">${esc(partNames[sIdx] || sec.header)}</div>${qsHtml}</div>`;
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
              ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${selGrade === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
            </select>
          </div>
        </div>

        <div style="padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;margin-bottom:10px;font-size:12.5px;">
          <strong style="color:#1e3a8a;">Quy ước định dạng chuẩn để nhập .docx / .pdf vào Ngân hàng:</strong>
          <ul style="margin:4px 0 0 18px;padding:0;color:#1e293b;line-height:1.45;">
            ${tpl.rules.map(r => `<li>${esc(r)}</li>`).join('')}
          </ul>
        </div>

        <div class="btn-group" style="margin-bottom:10px;">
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
              ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${selGrade === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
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

        <div class="btn-group" style="margin-top:8px;">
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
                    <td style="text-align:center;font-weight:700;">${idx + 1}</td>
                    <td>
                      <select class="form-control bi-row-type" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
                        <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
                        <option value="short" ${q.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
                        <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>Tự luận</option>
                      </select>
                    </td>
                    <td style="font-size:12px;">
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
                    <td style="text-align:center;">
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
            if (rawText.trim().length <= 20) {
              statusMsg = (pdfRes && pdfRes.reason) || 'PDF này là bản scan/ảnh. Thầy hãy dùng nút "Phân tích bằng AI" để OCR.';
            } else if (hasMathHint) {
              statusMsg = `Đã đọc PDF (${rawText.length} kí tự${metaChanged ? ` · Nhận diện ${selSubject === 'it' ? 'Tin học' : 'Toán'} Lớp ${selGrade}` : ''}). Phát hiện PDF có công thức MathType/hình vẽ: khuyên dùng "Phân tích bằng AI" để chuyển chuẩn 100% LaTeX & đáp án đỏ.`;
            } else {
              statusMsg = `Đã trích xuất văn bản từ PDF: ${rawText.length} kí tự${metaChanged ? ` · Tự nhận diện: ${selSubject === 'it' ? 'Tin học' : 'Toán'} Lớp ${selGrade}` : ''}.`;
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
            ExamApp.App.showToast('Vui lòng dán API Key dùng chung vào thanh 🔑 phía trên trước khi dùng AI.', 'warn');
            const kInp = modal.querySelector('#bankImpAiBar .inline-ai-key-inp');
            if (kInp) kInp.focus();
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
          ExamApp.App.showToast('Vui lòng dán API Key dùng chung vào thanh 🔑 phía trên trước khi phân tích bằng AI.', 'warn');
          const kInp = modal.querySelector('#bankImpAiBar .inline-ai-key-inp');
          if (kInp) kInp.focus();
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
            ExamApp.App.showToast(`Đã đẩy +${cRes.uploaded} câu lên Ngân hàng Đám mây${cRes.skipped ? ` (bỏ qua ${cRes.skipped} trùng)` : ''}!`, 'success');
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
      ansHtml = `<div style="margin-top:4px;">${(q.options || []).map((opt, i) => {
        const isC = String(q.answer || '').toUpperCase() === letters[i];
        return `<div style="margin:2px 0;${isC ? 'color:#15803d;font-weight:700;' : ''}">${letters[i]}. ${renderRich(cleanOptText(opt))}${isC ? ' ✓' : ''}</div>`;
      }).join('')}</div>`;
    } else if (q.type === 'tf') {
      ansHtml = `<div style="margin-top:4px;">${(q.tfItems || []).map((it, i) => {
        const ch = String.fromCharCode(97 + i);
        return `<div style="margin:2px 0;"><strong>${ch})</strong> ${renderRich(cleanTfText(it.text))} <strong style="color:${it.correct ? '#15803d' : '#b91c1c'};">[${it.correct ? 'Đúng' : 'Sai'}]</strong></div>`;
      }).join('')}</div>`;
    } else if (q.type === 'short') {
      ansHtml = `<div style="margin-top:4px;"><strong>Đáp số:</strong> ${renderRich(String(q.answer || ''))}</div>`;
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
    if (fixed.svg) {
      origQ.svg = fixed.svg;
      origQ.imageDataUrl = '';
    }
    return true;
  }

  function openAiReviewBankModal(initialTargetQs, onApplied, reviewCtx) {
    const esc = ExamApp.MathRenderer.escapeHtml;
    const allTargets = (Array.isArray(initialTargetQs) && initialTargetQs.length > 0)
      ? initialTargetQs
      : (ExamApp.Store.getState().questionBank || []);

    if (allTargets.length === 0) {
      ExamApp.App.showToast('Không có câu hỏi nào trong phạm vi hiện tại để rà soát.', 'warn');
      return;
    }

    const ctx = reviewCtx || {};
    const CHUNK_SIZE = 25;
    const totalChunks = Math.max(1, Math.ceil(allTargets.length / CHUNK_SIZE));
    let chunkIndex = Math.max(0, Math.min(totalChunks - 1, Number(ctx.initialChunkIndex) || 0));
    let onlyShowNeedsFix = true;
    let isRunning = false;
    let stopRequested = false;
    let progressDone = 0;
    let progressTotal = 0;
    let progressText = '';
    let auditMode = '';
    let reviewResults = [];
    const checkedFixIds = new Set();

    const getCurrentChunk = () => {
      const startIdx = chunkIndex * CHUNK_SIZE;
      const items = allTargets.slice(startIdx, startIdx + CHUNK_SIZE);
      return {
        items,
        startIdx,
        startNo: startIdx + 1,
        endNo: startIdx + items.length,
        chunkIdx: chunkIndex,
        totalChunks
      };
    };

    const buildBodyHtml = () => {
      const chunk = getCurrentChunk();
      const scoped = chunk.items;
      const byId = new Map(scoped.map((q, idx) => [q.id, { q, dispNo: chunk.startNo + idx }]));
      const needsFixList = reviewResults.filter(r => r.status === 'needs_fix' && r.fixed);
      const majorCnt = reviewResults.filter(r => r.severity === 'major').length;
      const minorCnt = reviewResults.filter(r => r.severity === 'minor').length;
      const okCnt = reviewResults.filter(r => r.status === 'ok').length;
      const shownResults = onlyShowNeedsFix ? needsFixList : reviewResults;
      const pct = progressTotal > 0 ? Math.min(100, Math.round((progressDone / progressTotal) * 100)) : 0;

      const resultsHtml = reviewResults.length === 0
        ? `<div style="padding:18px;text-align:center;color:#475569;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;font-size:13px;">
            Hệ thống sẽ rà soát lần lượt đúng <strong>${scoped.length} câu đang hiển thị (Câu ${chunk.startNo}–${chunk.endNo})</strong> (mỗi lượt tối đa 25 câu, xử lí tuần tự từng lô 5 câu).<br>
            Bấm <strong>⚡ Quét &amp; chuẩn hóa công thức nhanh</strong> hoặc <strong>🛡️ AI rà soát lần lượt 25 câu này</strong> để bắt đầu.
          </div>`
        : `
          <div class="bank-review-summary">
            <div>
              <strong>Kết quả (${auditMode === 'ai' ? 'AI chuẩn SGK' : 'Quét nhanh Offline'} · Câu ${chunk.startNo}–${chunk.endNo}):</strong>
              <span class="badge badge-biet" style="margin-left:6px;">Đạt chuẩn: ${okCnt}</span>
              <span class="badge badge-vd" style="margin-left:4px;">Lỗi nặng / Đáp án: ${majorCnt}</span>
              <span class="badge badge-hieu" style="margin-left:4px;">Chuẩn hóa công thức/hình: ${minorCnt}</span>
            </div>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12.5px;">
              <input type="checkbox" id="chkReviewOnlyFix" ${onlyShowNeedsFix ? 'checked' : ''}>
              Chỉ hiện câu cần điều chỉnh (${needsFixList.length})
            </label>
          </div>
          ${shownResults.length === 0
            ? (isRunning
                ? '<div style="padding:14px;text-align:center;color:#1e40af;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;font-size:13px;">Các câu vừa quét đều đạt chuẩn — đang tiếp tục kiểm tra các câu kế tiếp...</div>'
                : '<div style="padding:18px;text-align:center;color:#15803d;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;font-weight:600;">✓ Toàn bộ các câu đã kiểm tra trong lượt 25 câu này đều đạt chuẩn công thức, hình vẽ và đáp án!</div>')
            : `<div style="max-height:370px;overflow-y:auto;padding-right:4px;">
                ${shownResults.map((res) => {
                  const entry = byId.get(res.id);
                  if (!entry) return '';
                  const orig = entry.q;
                  const dispNo = entry.dispNo;
                  const needsFix = res.status === 'needs_fix' && res.fixed;
                  const cls = !needsFix ? 'is-ok' : (res.severity === 'major' ? 'is-major' : 'is-minor');
                  const unitInfo = getUnitDisplay(orig.subject, orig.grade, orig.unitId);
                  const previewFixed = needsFix ? Object.assign({}, orig, res.fixed, { svg: res.fixed.svg || orig.svg, imageDataUrl: res.fixed.svg ? '' : orig.imageDataUrl }) : null;
                  return `<div class="bank-review-item ${cls}">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        ${needsFix ? `<input type="checkbox" class="chk-rv-apply" data-id="${esc(orig.id)}" ${checkedFixIds.has(orig.id) ? 'checked' : ''}>` : '✅'}
                        <strong>Câu ${dispNo} (${esc(ExamApp.Presets.getSubjectShortName(orig.subject))} ${orig.grade} · ${esc(unitInfo.short)})</strong>
                        <span class="badge ${res.severity === 'major' ? 'badge-vd' : (needsFix ? 'badge-hieu' : 'badge-biet')}">
                          ${res.severity === 'major' ? 'Cần sửa đáp án/nội dung' : (needsFix ? 'Chuẩn hóa SGK' : 'Đạt chuẩn')}
                        </span>
                      </div>
                      ${needsFix ? `<button type="button" class="btn btn-xs btn-success btn-rv-single" data-id="${esc(orig.id)}" ${isRunning ? 'disabled' : ''}>Áp dụng câu này</button>` : ''}
                    </div>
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
              </div>`
          }
        `;

      return `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:10px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;margin-bottom:10px;">
          <div style="font-size:13px;">
            <strong>Lượt rà soát lần lượt (25 câu/lượt):</strong>
            <span style="color:#0f294a;font-weight:700;">Câu ${chunk.startNo}–${chunk.endNo}</span> / ${allTargets.length} câu
            <span style="color:#64748b;">(${scoped.length} câu hiển thị · Lượt ${chunk.chunkIdx + 1}/${chunk.totalChunks})</span>
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-xs btn-outline" id="btnRvPrevChunk" ${(isRunning || chunk.chunkIdx <= 0) ? 'disabled' : ''}>◀ 25 câu trước</button>
            <button type="button" class="btn btn-xs btn-outline" id="btnRvNextChunk" ${(isRunning || chunk.chunkIdx >= chunk.totalChunks - 1) ? 'disabled' : ''}>25 câu tiếp ▶</button>
          </div>
        </div>

        ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('bankReviewAiBar') : ''}

        <div class="btn-group" style="margin-bottom:10px;">
          <button type="button" class="btn btn-soft btn-sm" id="btnRvRunOffline" ${isRunning ? 'disabled' : ''}>⚡ Quét &amp; chuẩn hóa công thức nhanh (${scoped.length} câu – Offline)</button>
          <button type="button" class="btn btn-success btn-sm" id="btnRvRunAi" ${isRunning ? 'disabled' : ''}>🛡️ AI rà soát lần lượt ${scoped.length} câu này</button>
          ${isRunning ? '<button type="button" class="btn btn-danger btn-sm" id="btnRvStop">⏹️ Dừng rà soát</button>' : ''}
        </div>

        ${progressText ? `
          <div style="margin-bottom:8px;padding:8px 10px;background:#fef3c7;border:1px solid #f59e0b;border-radius:6px;font-size:12.5px;color:#92400e;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <span>${esc(progressText)}</span>
              <strong>${pct}%</strong>
            </div>
            <div style="height:6px;background:#fde68a;border-radius:4px;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:#d97706;transition:width 0.25s ease;"></div>
            </div>
          </div>
        ` : ''}
        ${resultsHtml}
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline btn-sm" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-primary btn-sm" id="btnRvApplySelected" disabled>✅ Áp dụng các chỉnh sửa đã chọn</button>
      <button type="button" class="btn btn-success btn-sm" id="btnRvApplyAndNext" style="display:none;" disabled>✅ Áp dụng &amp; Sang 25 câu tiếp ▶</button>
    `;

    const bindEvents = (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'bankReviewAiBar');
      }

      const chunk = getCurrentChunk();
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
          const hasNext = chunk.chunkIdx < chunk.totalChunks - 1;
          applyNextBtn.style.display = hasNext ? '' : 'none';
          applyNextBtn.disabled = cnt === 0 || isRunning;
        }
      };
      syncApplyBtn();

      const switchChunk = (nextIdx) => {
        if (isRunning) return;
        chunkIndex = Math.max(0, Math.min(totalChunks - 1, nextIdx));
        reviewResults = [];
        checkedFixIds.clear();
        progressText = '';
        progressDone = 0;
        progressTotal = 0;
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
        const scoped = getCurrentChunk().items;
        auditMode = 'offline';
        reviewResults = ExamApp.GeminiAI.quickAuditBankQuestionsOffline(scoped);
        checkedFixIds.clear();
        reviewResults.forEach(r => { if (r.status === 'needs_fix' && r.fixed) checkedFixIds.add(r.id); });
        progressText = '';
        progressDone = 0;
        progressTotal = 0;
        refresh(modal);
      });

      const stopBtn = modal.querySelector('#btnRvStop');
      if (stopBtn) {
        stopBtn.addEventListener('click', () => {
          stopRequested = true;
          stopBtn.disabled = true;
          stopBtn.textContent = 'Đang dừng...';
        });
      }

      modal.querySelector('#btnRvRunAi').addEventListener('click', () => {
        ExamApp.App.ensureAiKeyOrPrompt(async () => {
          const curChunk = getCurrentChunk();
          const scoped = curChunk.items;
          isRunning = true;
          stopRequested = false;
          auditMode = 'ai';
          reviewResults = [];
          checkedFixIds.clear();
          progressDone = 0;
          progressTotal = scoped.length;
          progressText = `Đang rà soát lần lượt Câu ${curChunk.startNo}–${curChunk.endNo} (0/${scoped.length} câu)...`;
          refresh(modal);
          try {
            const res = await ExamApp.GeminiAI.auditAndFixBankQuestions(
              scoped,
              (pg) => {
                progressDone = pg.done;
                progressTotal = pg.total;
                progressText = stopRequested
                  ? `Đã tạm dừng rà soát tại ${pg.done}/${pg.total} câu (giữ nguyên kết quả đã kiểm tra).`
                  : `AI đang rà soát lần lượt lô ${pg.batchIdx}/${pg.totalBatches} (${pg.done}/${pg.total} câu)...`;
                refresh(modal);
              },
              {
                batchSize: 5,
                shouldStop: () => stopRequested,
                onBatchResult: (batchOut) => {
                  (batchOut || []).forEach(r => {
                    reviewResults.push(r);
                    if (r && r.status === 'needs_fix' && r.fixed) checkedFixIds.add(r.id);
                  });
                }
              }
            );
            if (reviewResults.length === 0 && Array.isArray(res) && res.length > 0) {
              reviewResults = res;
              res.forEach(r => { if (r && r.status === 'needs_fix' && r.fixed) checkedFixIds.add(r.id); });
            }
            progressText = stopRequested ? `Đã dừng sau khi rà soát ${reviewResults.length}/${scoped.length} câu.` : '';
          } catch (err) {
            progressText = '';
            ExamApp.App.showToast(err.message, 'error');
          } finally {
            isRunning = false;
            stopRequested = false;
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
          if (chunkIndex < totalChunks - 1) {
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
      '🛡️ AI Rà soát & Chỉnh chuẩn SGK (lần lượt 25 câu hiển thị)',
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
              ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${Number(sc.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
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

  function persistAndAutoSyncQuestions(modifiedList, deletedList, label) {
    const mods = Array.isArray(modifiedList) ? modifiedList.filter(Boolean) : [];
    const dels = Array.isArray(deletedList) ? deletedList.filter(Boolean) : [];
    mods.forEach(q => {
      if (ExamApp.Store && typeof ExamApp.Store.markQuestionModified === 'function') {
        ExamApp.Store.markQuestionModified(q);
      }
    });
    ExamApp.Store.save();
    if (ExamApp.CloudBank && typeof ExamApp.CloudBank.getStatus === 'function' && ExamApp.CloudBank.getStatus().signedIn && typeof ExamApp.CloudBank.syncModifiedQuestions === 'function') {
      ExamApp.CloudBank.syncModifiedQuestions(mods, dels).then(res => {
        const total = (res && ((res.updated || 0) + (res.uploaded || 0) + (res.deleted || 0))) || 0;
        if (total > 0 && label) {
          ExamApp.App.showToast(`☁️ Đã tự động đồng bộ ${total} cập nhật (${label}) lên Đám mây cho lần sử dụng tiếp theo!`, 'success');
        }
      }).catch(() => {});
    }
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
        return `<span class="badge badge-cloud">☁️ Đám mây${q.authorName ? ' · ' + esc(q.authorName) : ''}</span>`;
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
              <span class="badge badge-type" style="margin-left:4px;">Trùng 100%: ${exactClusters.length}</span>
              <span class="badge badge-hieu" style="margin-left:4px;">Gần giống: ${nearClusters.length}</span>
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
            💡 Khi xóa câu trùng đang dùng trong đề kiểm tra, hệ thống tự động trỏ sang <strong>câu được giữ lại</strong> để không làm hỏng đề. Mọi xóa/thay thế được <strong>tự động lưu &amp; đồng bộ Đám mây</strong> cho các lần sử dụng sau.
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
      <button type="button" class="btn btn-danger btn-sm" id="btnDupDeleteSelected" disabled>🗑️ Xóa các câu trùng đã chọn</button>
    `;

    const bindEvents = (modal) => {
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'dupBankAiKeyBar');
      }

      const delBtn = modal.querySelector('#btnDupDeleteSelected');
      const aiBtn = modal.querySelector('#btnDupAiReplaceSelected');
      const syncFooter = () => {
        const cnt = checkedActionIds.size;
        if (delBtn) {
          delBtn.disabled = cnt === 0 || isAiBusy;
          delBtn.textContent = cnt > 0 ? `🗑️ Xóa ${cnt} câu trùng đã chọn` : '🗑️ Xóa các câu trùng đã chọn';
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

      if (delBtn) {
        delBtn.addEventListener('click', () => {
          const toDel = Array.from(checkedActionIds);
          if (toDel.length === 0) return;
          if (!confirm(`Xóa ${toDel.length} câu hỏi trùng đang chọn khỏi Ngân hàng (các đề đang dùng câu bị xóa sẽ tự động chuyển sang câu được giữ lại)?`)) return;
          const deletedObjs = [];
          toDel.forEach(qid => {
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
          persistAndAutoSyncQuestions([], deletedObjs, 'xóa câu trùng');
          statusBanner = `✓ Đã xóa gọn ${deletedObjs.length} câu hỏi trùng nội dung (tự động lưu & đồng bộ cho các lần sử dụng tiếp theo).`;
          ExamApp.App.showToast(`Đã xóa ${deletedObjs.length} câu hỏi trùng nội dung khỏi Ngân hàng!`, 'success');
          if (typeof onChanged === 'function') onChanged();
          runScan();
          refresh(modal);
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
          <select class="form-control" id="covGrade" style="width:auto;">
            ${[6, 7, 8, 9, 10, 11, 12].map(g => `<option value="${g}" ${g === curGrade ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
          </select>
          <select class="form-control" id="covSem" style="width:auto;">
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
                    <td style="text-align:center;">${r.counts.mcq}</td>
                    <td style="text-align:center;">${r.counts.tf}</td>
                    <td style="text-align:center;">${r.counts.short}</td>
                    <td style="text-align:center;">${r.counts.essay}</td>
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

  ExamApp.UI.Bank = {
    render,
    renderQuestionCard,
    openQuestionEditor,
    openBankFileImporterModal,
    openAiReviewBankModal,
    openDuplicateReviewBankModal,
    openCoverageHeatmapModal,
    openExportBankModal
  };
})();
