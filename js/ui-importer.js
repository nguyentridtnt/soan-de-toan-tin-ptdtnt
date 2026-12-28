window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  function openModal() {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    const esc = ExamApp.MathRenderer.escapeHtml;

    let currentPdfBase64 = '';
    let currentFileName = '';
    let docxImages = {};
    let classifiedItems = [];

    const buildBodyHtml = () => {
      const m = profile.meta;
      const comps = ExamApp.Presets.getCompetenciesBySubject(m.subject);
      const chapters = ExamApp.Store.getCurriculumForProfile(profile);
      const unitOptionsHtml = (selectedUnitId) => chapters.map(ch =>
        `<optgroup label="${esc(ch.name)}">${ch.units.map(u => `<option value="${esc(ch.id)}|${esc(u.id)}" ${selectedUnitId === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</optgroup>`
      ).join('');

      const cntMcq = classifiedItems.filter(q => q.type === 'mcq').length;
      const cntTf = classifiedItems.filter(q => q.type === 'tf').length;
      const cntShort = classifiedItems.filter(q => q.type === 'short').length;
      const cntEssay = classifiedItems.filter(q => q.type === 'essay').length;

      return `
        <div class="grid-3" style="margin-bottom:10px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;">
          <div class="form-group">
            <label>Môn học</label>
            <select class="form-control" id="impSubject">
              ${ExamApp.Presets.renderSubjectOptionsHtml(m.subject)}
            </select>
          </div>
          <div class="form-group">
            <label>Khối lớp</label>
            <select class="form-control" id="impGrade">
              ${ExamApp.Presets.getAllowedGrades(m.subject).map(g => `<option value="${g}" ${Number(m.grade) === g ? 'selected' : ''}>Lớp ${g}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Chọn tệp đề (.docx, .pdf, .tex, .txt)</label>
            <input type="file" class="form-control" id="impFileInput" accept=".docx,.pdf,.tex,.txt">
          </div>
        </div>

        <div id="impStep1">
          <div class="form-group">
            <label>Nội dung đề thi / Mã LaTeX (kéo thả tệp vào ô bên dưới, chọn tệp hoặc dán trực tiếp)</label>
            <div class="file-drop-zone" id="impDropZone">
              <textarea class="form-control" id="impRawText" rows="7" placeholder="Kéo thả tệp .docx, .pdf, .tex vào đây, chọn tệp ở trên, hoặc dán văn bản đề / mã LaTeX ex_test (\\begin{ex}...\\end{ex})..."></textarea>
            </div>
          </div>
          <div id="impStatusLine" style="font-size:12px;color:#475569;margin-top:6px;"></div>

          ${(ExamApp.GeminiAI && ExamApp.GeminiAI.renderInlineKeyBarHtml) ? ExamApp.GeminiAI.renderInlineKeyBarHtml('examImpAiBar') : ''}

          <div class="btn-group" style="margin-top:10px;">
            <button type="button" class="btn btn-primary btn-sm" id="btnImpAnalyzeOffline">Phân tích nhanh (Offline – Không cần API)</button>
            <button type="button" class="btn btn-warning btn-sm" id="btnImpAnalyzeAi">Phân tích chuyên sâu bằng AI (dùng chung API Key, hỗ trợ PDF scan)</button>
          </div>
        </div>

        <div id="impStep2" style="margin-top:14px;${classifiedItems.length > 0 ? '' : 'display:none;'}">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <strong style="color:#0f294a;">Kết quả nhận diện (${classifiedItems.length} câu):</strong>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span class="badge badge-type">NLC: ${cntMcq}</span>
              <span class="badge badge-type">Đúng–Sai: ${cntTf} (${cntTf * 4} ý)</span>
              <span class="badge badge-type">Trả lời ngắn: ${cntShort}</span>
              <span class="badge badge-type">Tự luận: ${cntEssay}</span>
            </div>
          </div>

          <div class="table-scroll" style="max-height:300px;overflow-y:auto;">
            <table class="cv-table" style="min-width:740px;">
              <thead>
                <tr>
                  <th style="width:45px;">STT</th>
                  <th style="width:120px;">Dạng câu</th>
                  <th>Nội dung câu hỏi (rút gọn)</th>
                  <th style="width:220px;">Đơn vị kiến thức</th>
                  <th style="width:105px;">Mức độ</th>
                  <th style="width:80px;">Năng lực</th>
                  <th style="width:45px;">Xóa</th>
                </tr>
              </thead>
              <tbody id="impPreviewBody">
                ${classifiedItems.map((q, idx) => `
                  <tr>
                    <td style="text-align:center;font-weight:700;">${idx + 1}</td>
                    <td>
                      <select class="form-control imp-row-type" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>Nhiều lựa chọn</option>
                        <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>Đúng – Sai</option>
                        <option value="short" ${q.type === 'short' ? 'selected' : ''}>Trả lời ngắn</option>
                        <option value="essay" ${q.type === 'essay' ? 'selected' : ''}>Tự luận</option>
                      </select>
                    </td>
                    <td style="font-size:12px;">
                      <div>${ExamApp.MathRenderer.renderRichContent(String(q.content || ''))}</div>
                      ${q.svg ? `<div class="svg-holder" style="margin-top:4px;max-width:240px;">${q.svg}</div>` : ''}
                      ${q.imageDataUrl ? `<div style="margin-top:4px;"><img src="${q.imageDataUrl}" style="max-height:70px;border-radius:4px;border:1px solid #cbd5e1;"></div>` : ''}
                      ${q.type === 'mcq' ? `<div style="color:#15803d;font-size:11px;">Đáp án: <strong>${esc(q.answer || 'A')}</strong></div>` : ''}
                      ${q.type === 'tf' ? `<div style="color:#1e40af;font-size:11px;">4 ý: ${(q.tfItems || []).map((it, ii) => `${String.fromCharCode(97 + ii)}) ${it.level}`).join(' · ')}</div>` : ''}
                    </td>
                    <td>
                      <select class="form-control imp-row-unit" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        ${unitOptionsHtml(q.unitId)}
                      </select>
                    </td>
                    <td>
                      <select class="form-control imp-row-level" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        <option value="biet" ${q.level === 'biet' ? 'selected' : ''}>Biết</option>
                        <option value="hieu" ${q.level === 'hieu' ? 'selected' : ''}>Hiểu</option>
                        <option value="vd" ${q.level === 'vd' ? 'selected' : ''}>Vận dụng</option>
                      </select>
                    </td>
                    <td>
                      <select class="form-control imp-row-comp" data-idx="${idx}" style="font-size:11.5px;padding:3px;">
                        ${comps.map(c => `<option value="${c.code}" ${q.competency === c.code ? 'selected' : ''}>${c.code}</option>`).join('')}
                      </select>
                    </td>
                    <td style="text-align:center;">
                      <button type="button" class="btn btn-xs btn-danger imp-row-del" data-idx="${idx}">×</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>

          <div style="margin-top:10px;display:flex;gap:16px;flex-wrap:wrap;font-size:12.5px;">
            <label><input type="checkbox" id="impChkMatrix" checked> Dựng tự động Phụ lục I (Ma trận) &amp; Phụ lục II (Bảng đặc tả)</label>
            <label><input type="checkbox" id="impChkBank" checked> Lưu câu hỏi vào Ngân hàng &amp; Gán làm Đề gốc</label>
          </div>
        </div>
      `;
    };

    const footerHtml = `
      <button type="button" class="btn btn-outline" onclick="ExamApp.App.closeModal()">Đóng</button>
      <button type="button" class="btn btn-success" id="btnImpApply" disabled>Áp dụng tạo Ma trận, Đặc tả &amp; Đề gốc</button>
    `;

    function bindEvents(modal) {
      const statusEl = modal.querySelector('#impStatusLine');
      const rawTa = modal.querySelector('#impRawText');
      const applyBtn = modal.querySelector('#btnImpApply');
      applyBtn.disabled = classifiedItems.length === 0;
      if (ExamApp.GeminiAI && ExamApp.GeminiAI.bindInlineKeyBar) {
        ExamApp.GeminiAI.bindInlineKeyBar(modal, 'examImpAiBar');
      }

      modal.querySelector('#impSubject').addEventListener('change', (e) => {
        profile.meta.subject = e.target.value;
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        if (classifiedItems.length > 0) {
          classifiedItems = ExamApp.ExamImporter.classifyQuestionsOffline(classifiedItems, profile);
          refreshModalBody(modal);
        } else {
          refreshModalBody(modal);
        }
      });

      modal.querySelector('#impGrade').addEventListener('change', (e) => {
        profile.meta.grade = Number(e.target.value);
        profile.meta.levelSchool = profile.meta.grade <= 9 ? 'THCS' : 'THPT';
        ExamApp.Store.save();
        ExamApp.App.refreshHeader();
        if (classifiedItems.length > 0) {
          classifiedItems = ExamApp.ExamImporter.classifyQuestionsOffline(classifiedItems, profile);
        }
        refreshModalBody(modal);
      });

      const applyHeaderMeta = (txt) => {
        if (!ExamApp.ExamImporter || typeof ExamApp.ExamImporter.extractExamHeaderMeta !== 'function') return false;
        const hm = ExamApp.ExamImporter.extractExamHeaderMeta(txt);
        let changed = false;
        if (hm.subject && hm.subject !== profile.meta.subject) { profile.meta.subject = hm.subject; changed = true; }
        if (hm.grade && hm.grade !== Number(profile.meta.grade)) {
          profile.meta.grade = hm.grade;
          profile.meta.levelSchool = hm.grade <= 9 ? 'THCS' : 'THPT';
          changed = true;
        }
        if (changed) {
          ExamApp.Store.save();
          ExamApp.App.refreshHeader();
        }
        return changed;
      };

      const processImpFile = async (file) => {
        if (!file) return;
        currentFileName = file.name;
        currentPdfBase64 = '';
        docxImages = {};
        const ext = file.name.split('.').pop().toLowerCase();
        statusEl.textContent = `Đang đọc tệp ${file.name}...`;

        try {
          if (ext === 'docx') {
            const buf = await file.arrayBuffer();
            const docRes = await ExamApp.ExamImporter.extractDocxWithImages(buf);
            const txtVal = docRes.text || '';
            docxImages = docRes.images || {};
            const metaChanged = applyHeaderMeta(txtVal);
            if (metaChanged) refreshModalBody(modal);
            modal.querySelector('#impRawText').value = txtVal;
            const st = docRes.stats || {};
            const extraInfo = [
              st.mathTypeTotal ? `giải mã ${st.mathTypeDecoded}/${st.mathTypeTotal} công thức MathType` : '',
              st.imageCount ? `${st.imageCount} hình vẽ` : ''
            ].filter(Boolean).join(', ');
            modal.querySelector('#impStatusLine').textContent = `Đã trích xuất văn bản từ Word (${file.name}${extraInfo ? ` – ${extraInfo}` : ''}${metaChanged ? ` · Nhận diện ${profile.meta.subject === 'it' ? 'Tin học' : 'Toán'} Lớp ${profile.meta.grade}` : ''}). Bấm "Phân tích nhanh (Offline)" hoặc "Phân tích bằng AI".`;
          } else if (ext === 'pdf') {
            const buf = await file.arrayBuffer();
            currentPdfBase64 = ExamApp.ExamImporter.arrayBufferToBase64(buf);
            const pdfRes = await ExamApp.ExamImporter.extractPdfText(buf);
            if (pdfRes.ok) {
              const metaChanged = applyHeaderMeta(pdfRes.text);
              if (metaChanged) refreshModalBody(modal);
              modal.querySelector('#impRawText').value = pdfRes.text;
              const hasMathHint = ExamApp.ExamImporter.detectPdfMathTypeHint && ExamApp.ExamImporter.detectPdfMathTypeHint(pdfRes.text);
              modal.querySelector('#impStatusLine').textContent = hasMathHint
                ? `Đã đọc PDF (${file.name}). Phát hiện PDF có công thức MathType/hình vẽ: khuyên dùng "Phân tích chuyên sâu bằng AI" để giữ nguyên công thức & đáp án tô đỏ.`
                : `Đã đọc văn bản từ PDF (${file.name}). Bấm "Phân tích nhanh" hoặc "Phân tích bằng AI".`;
            } else {
              rawTa.value = '';
              const hasAiKey = Boolean(ExamApp.GeminiAI && typeof ExamApp.GeminiAI.hasValidSharedKey === 'function' && ExamApp.GeminiAI.hasValidSharedKey());
              if (hasAiKey && currentPdfBase64) {
                const pgTxt = pdfRes && pdfRes.numPages ? ` (${pdfRes.numPages} trang)` : '';
                statusEl.innerHTML = `<span style="color:#1d4ed8;font-weight:600;">🤖 Phát hiện PDF dạng ảnh${pgTxt} — đã có API Key AI, đang tự động đọc bằng AI OCR...</span>`;
                const aiBtnEl = modal.querySelector('#btnImpAnalyzeAi');
                if (aiBtnEl && !aiBtnEl.disabled) {
                  setTimeout(() => aiBtnEl.click(), 60);
                }
              } else {
                statusEl.innerHTML = `<span style="color:#b45309;">${esc(pdfRes.reason)}</span>`;
              }
            }
          } else {
            const txt = await file.text();
            const metaChanged = applyHeaderMeta(txt);
            if (metaChanged) refreshModalBody(modal);
            modal.querySelector('#impRawText').value = txt;
            modal.querySelector('#impStatusLine').textContent = `Đã nạp nội dung từ ${file.name}. Bấm "Phân tích nhanh (Offline)" để nhận diện câu hỏi.`;
          }
        } catch (err) {
          modal.querySelector('#impStatusLine').innerHTML = `<span style="color:#b91c1c;">Lỗi đọc tệp: ${esc(err.message)}</span>`;
        }
      };

      modal.querySelector('#impFileInput').addEventListener('change', (e) => {
        processImpFile(e.target.files[0]);
      });
      const impDrop = modal.querySelector('#impDropZone');
      if (impDrop) {
        let dragCnt = 0;
        const stopEv = (e) => { e.preventDefault(); e.stopPropagation(); };
        impDrop.addEventListener('dragenter', (e) => { stopEv(e); dragCnt++; impDrop.classList.add('drag-over'); });
        impDrop.addEventListener('dragover', (e) => { stopEv(e); impDrop.classList.add('drag-over'); });
        impDrop.addEventListener('dragleave', (e) => { stopEv(e); dragCnt = Math.max(0, dragCnt - 1); if (dragCnt === 0) impDrop.classList.remove('drag-over'); });
        impDrop.addEventListener('drop', (e) => {
          stopEv(e); dragCnt = 0; impDrop.classList.remove('drag-over');
          const files = e.dataTransfer && e.dataTransfer.files;
          if (files && files.length > 0) processImpFile(files[0]);
        });
      }

      modal.querySelector('#btnImpAnalyzeOffline').addEventListener('click', () => {
        const txt = rawTa.value.trim();
        if (!txt) {
          ExamApp.App.showToast('Chưa có văn bản đề để phân tích offline. Thầy vui lòng chọn file hoặc dán nội dung.', 'warn');
          return;
        }
        applyHeaderMeta(txt);
        const parsed = ExamApp.ExamImporter.parseExamContent(txt, docxImages);
        if (parsed.length === 0) {
          ExamApp.App.showToast('Không tách được câu hỏi nào. Thầy kiểm tra định dạng "Câu 1.", "Câu 2." hoặc dùng Gemini AI.', 'warn');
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
        classifiedItems = ExamApp.ExamImporter.classifyQuestionsOffline(normalizedParsed, profile);
        ExamApp.App.showToast(`Đã nhận diện ${classifiedItems.length} câu hỏi và tự động phân loại theo chương trình!`, 'success');
        const savedRaw = rawTa.value;
        refreshModalBody(modal);
        modal.querySelector('#impRawText').value = savedRaw;
      });

      modal.querySelector('#btnImpAnalyzeAi').addEventListener('click', async () => {
        const txt = rawTa.value.trim();
        if (!txt && !currentPdfBase64) {
          ExamApp.App.showToast('Vui lòng chọn file (.pdf/.docx/.tex) hoặc dán nội dung đề trước.', 'warn');
          return;
        }
        if (ExamApp.GeminiAI && !ExamApp.GeminiAI.hasValidSharedKey()) {
          ExamApp.App.showToast('Vui lòng dán API Key dùng chung vào thanh 🔑 phía trên trước khi phân tích bằng AI.', 'warn');
          const kInp = modal.querySelector('#examImpAiBar .inline-ai-key-inp');
          if (kInp) kInp.focus();
          return;
        }
        const btn = modal.querySelector('#btnImpAnalyzeAi');
        btn.disabled = true;
        btn.textContent = 'AI đang phân tích đề...';
        try {
          const aiRes = await ExamApp.GeminiAI.analyzeImportedExam(profile, {
            textContent: txt || null,
            pdfBase64: currentPdfBase64 || null,
            docxImages
          });
          if (!Array.isArray(aiRes) || aiRes.length === 0) {
            throw new Error('AI không trả về danh sách câu hỏi hợp lệ.');
          }
          const chapters = ExamApp.Store.getCurriculumForProfile(profile);
          const unitLookup = new Map();
          chapters.forEach(c => c.units.forEach(u => unitLookup.set(u.id, { c, u })));
          classifiedItems = aiRes.map(item => {
            const info = unitLookup.get(item.unitId);
            return Object.assign({}, item, {
              chapterName: info ? info.c.name : (item.chapterName || ''),
              unitName: info ? info.u.name : (item.unitName || '')
            });
          });
          ExamApp.App.showToast(`Gemini AI đã phân tích xong ${classifiedItems.length} câu hỏi!`, 'success');
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
          btn.disabled = false;
          btn.textContent = 'Phân tích chuyên sâu bằng AI (dùng chung API Key, hỗ trợ PDF scan)';
        }
      });

      modal.querySelectorAll('.imp-row-type').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.getAttribute('data-idx'));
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
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        });
      });

      modal.querySelectorAll('.imp-row-unit').forEach(sel => {
        sel.addEventListener('change', () => {
          const idx = Number(sel.getAttribute('data-idx'));
          const [cid, uid] = sel.value.split('|');
          classifiedItems[idx].chapterId = cid;
          classifiedItems[idx].unitId = uid;
        });
      });

      modal.querySelectorAll('.imp-row-level').forEach(sel => {
        sel.addEventListener('change', () => {
          classifiedItems[Number(sel.getAttribute('data-idx'))].level = sel.value;
        });
      });

      modal.querySelectorAll('.imp-row-comp').forEach(sel => {
        sel.addEventListener('change', () => {
          classifiedItems[Number(sel.getAttribute('data-idx'))].competency = sel.value;
        });
      });

      modal.querySelectorAll('.imp-row-del').forEach(btn => {
        btn.addEventListener('click', () => {
          classifiedItems.splice(Number(btn.getAttribute('data-idx')), 1);
          const savedRaw = rawTa.value;
          refreshModalBody(modal);
          modal.querySelector('#impRawText').value = savedRaw;
        });
      });

      applyBtn.addEventListener('click', () => {
        const updateMatrix = modal.querySelector('#impChkMatrix').checked;
        const saveToBank = modal.querySelector('#impChkBank').checked;
        ExamApp.ExamImporter.applyImportedToProfile(profile, classifiedItems, { updateMatrix, saveToBank });
        if (saveToBank && classifiedItems.length > 0 && ExamApp.CloudBank && ExamApp.CloudBank.getStatus && ExamApp.CloudBank.getStatus().signedIn) {
          const ext = String(currentFileName || '').split('.').pop().toLowerCase();
          const fType = ['pdf', 'docx', 'tex', 'txt', 'json'].includes(ext) ? ext : 'manual';
          ExamApp.CloudBank.uploadQuestions(classifiedItems, {
            fileName: currentFileName || 'Nhap_de_co_san',
            fileType: fType,
            subject: profile.meta.subject,
            grade: profile.meta.grade
          }).then(cRes => {
            if (cRes && cRes.uploaded > 0) {
              ExamApp.App.showToast(`☁️ Đã tự động cập nhật +${cRes.uploaded} câu vào Ngân hàng dùng chung cho giáo viên cùng môn!`, 'success');
            }
          }).catch(err => console.warn('Auto cloud sync from Importer failed:', err));
        }
        ExamApp.App.closeModal();
        ExamApp.App.showToast(`Đã tạo Ma trận, Bản đặc tả & Đề gốc từ ${classifiedItems.length} câu hỏi${currentFileName ? ' (' + currentFileName + ')' : ''}!`, 'success');
        ExamApp.App.refreshHeader();
        ExamApp.App.switchTab('matrix');
      });
    }

    function refreshModalBody(modal) {
      modal.querySelector('#modalBody').innerHTML = buildBodyHtml();
      bindEvents(modal);
    }

    ExamApp.App.openModal(
      'Nhập Đề có sẵn (.pdf, .docx, LaTeX) → Tự dựng Ma trận & Đặc tả',
      buildBodyHtml(),
      footerHtml,
      bindEvents
    );
  }

  ExamApp.UI.Importer = { openModal };
})();
