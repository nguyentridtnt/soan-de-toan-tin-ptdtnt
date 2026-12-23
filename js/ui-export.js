window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  function openAiKeyGuideModal() {
    const html = `
      <div style="font-size:13.5px;line-height:1.55;color:#1e293b;">
        <p style="margin-top:0;">Ứng dụng hỗ trợ cả 3 nhà cung cấp AI lớn và <strong>tự động nhận diện API Key</strong> ngay khi thầy dán vào ô khóa (<code>AIza...</code> hoặc <code>AQ....</code> cho Gemini, <code>sk-ant-...</code> cho Claude, <code>sk-...</code> cho ChatGPT). Toàn bộ khóa chỉ lưu cục bộ trên trình duyệt của thầy.</p>

        <div style="padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;margin-bottom:10px;">
          <strong style="color:#1e3a8a;">1. Google Gemini (Khuyên dùng – Có gói miễn phí hạn mức cao)</strong>
          <ol style="margin:6px 0 0 18px;padding:0;">
            <li>Truy cập <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">https://aistudio.google.com/apikey</a> và đăng nhập tài khoản Google.</li>
            <li>Bấm nút <strong>Create API key</strong> → chọn dự án (hoặc tạo mới) → sao chép khóa bắt đầu bằng <code>AIza...</code> hoặc <code>AQ....</code>.</li>
            <li>Dán khóa vào ô API Key tại Tab 5 hoặc nút 🔑 trên thanh tiêu đề (hỗ trợ Gemini 3.5 Flash-Lite, Gemini 3.8, Gemini 4 Hydrogen/Neon/Carbon và tìm kiếm CT 2018 trên Internet).</li>
          </ol>
        </div>

        <div style="padding:10px 12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;margin-bottom:10px;">
          <strong style="color:#166534;">2. OpenAI ChatGPT (GPT-5, GPT-4.1, o4-mini)</strong>
          <ol style="margin:6px 0 0 18px;padding:0;">
            <li>Truy cập <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">https://platform.openai.com/api-keys</a> và đăng nhập tài khoản OpenAI.</li>
            <li>Bấm <strong>Create new secret key</strong> → đặt tên khóa → sao chép chuỗi bắt đầu bằng <code>sk-...</code> (hoặc <code>sk-proj-...</code>).</li>
            <li>Kiểm tra mục Billing có số dư tối thiểu theo quy định của OpenAI rồi dán khóa vào ô API Key.</li>
          </ol>
        </div>

        <div style="padding:10px 12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;">
          <strong style="color:#9a3412;">3. Anthropic Claude (Claude Sonnet 4.5 / Opus 4.1 / Haiku 4.5)</strong>
          <ol style="margin:6px 0 0 18px;padding:0;">
            <li>Truy cập <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">https://console.anthropic.com/settings/keys</a> và đăng nhập Anthropic Console.</li>
            <li>Bấm <strong>Create Key</strong> → sao chép khóa bắt đầu bằng <code>sk-ant-...</code>.</li>
            <li>Dán vào ô API Key tại Tab 5; ứng dụng tự chuyển sang Claude và kết nối trực tiếp từ trình duyệt.</li>
          </ol>
        </div>
      </div>
    `;
    ExamApp.App.openModal(
      'Hướng dẫn lấy API Key (Google Gemini, OpenAI ChatGPT & Anthropic Claude)',
      html,
      '<button type="button" class="btn btn-primary" onclick="ExamApp.App.closeModal()">Đã hiểu</button>'
    );
  }

  function render(container) {
    const profile = ExamApp.Store.getActiveProfile();
    if (!profile) return;
    const state = ExamApp.Store.getState();
    const variants = profile.mixedVariants || [];
    const backupVariants = profile.backupMixedVariants || [];
    const backupOrig = (ExamApp.Mixer && ExamApp.Mixer.resolveOriginalExamData)
      ? ExamApp.Mixer.resolveOriginalExamData(profile, state.questionBank, 'backup')
      : { mcq: [], tf: [], short: [], essay: [] };
    const hasBackup = (backupOrig.mcq.length + backupOrig.tf.length + backupOrig.short.length + backupOrig.essay.length) > 0;
    const esc = ExamApp.MathRenderer.escapeHtml;
    const selectedModel = state.settings.geminiModel || 'gemini-3.5-flash-lite';
    const isCustomModel = selectedModel === '__custom__';
    const customModelVal = (state.settings.customAiModel || '').trim();
    const effectiveInitModel = isCustomModel ? (customModelVal || 'gemini-4-hydrogen') : selectedModel;
    const initProvider = /^claude-/i.test(effectiveInitModel)
      ? 'claude'
      : (/^gpt-|^o[134]-/i.test(effectiveInitModel) ? 'openai' : 'gemini');
    const matrixOrient = state.settings.matrixOrientation === 'portrait' ? 'portrait' : 'landscape';
    const specOrient = state.settings.specOrientation === 'portrait' ? 'portrait' : 'landscape';
    const wordFormulaMode = state.settings.wordFormulaMode || 'omml';
    const unifiedInitKey = (ExamApp.GeminiAI && ExamApp.GeminiAI.getSharedApiKey)
      ? ExamApp.GeminiAI.getSharedApiKey()
      : (state.settings.unifiedApiKey || state.settings.geminiApiKey || state.settings.openaiApiKey || state.settings.claudeApiKey || '');
    const initKeyInfo = (ExamApp.GeminiAI && ExamApp.GeminiAI.inspectApiKey)
      ? ExamApp.GeminiAI.inspectApiKey(unifiedInitKey)
      : { cleanKey: unifiedInitKey, provider: null, model: effectiveInitModel, status: unifiedInitKey ? 'ok' : 'empty', message: '' };
    const effectiveDisplayModel = (initKeyInfo.status === 'ok' && !state.settings.manualModelOverride)
      ? initKeyInfo.model
      : effectiveInitModel;
    const providerTitleMap = (ExamApp.GeminiAI && ExamApp.GeminiAI.PROVIDER_LABEL_MAP) || {
      gemini: 'Google Gemini (Google AI Studio)',
      openai: 'OpenAI ChatGPT',
      claude: 'Anthropic Claude',
      deepseek: 'DeepSeek AI',
      openrouter: 'OpenRouter',
      groq: 'Groq Cloud',
      xai: 'xAI Grok'
    };

    const providerMeta = {
      gemini: {
        getKey: () => state.settings.unifiedApiKey || state.settings.geminiApiKey || '',
        setKey: (v) => { state.settings.unifiedApiKey = v; state.settings.geminiApiKey = v; }
      },
      openai: {
        getKey: () => state.settings.unifiedApiKey || state.settings.openaiApiKey || '',
        setKey: (v) => { state.settings.unifiedApiKey = v; state.settings.openaiApiKey = v; }
      },
      claude: {
        getKey: () => state.settings.unifiedApiKey || state.settings.claudeApiKey || '',
        setKey: (v) => { state.settings.unifiedApiKey = v; state.settings.claudeApiKey = v; }
      },
      deepseek: {
        getKey: () => state.settings.unifiedApiKey || '',
        setKey: (v) => { state.settings.unifiedApiKey = v; }
      },
      openrouter: {
        getKey: () => state.settings.unifiedApiKey || '',
        setKey: (v) => { state.settings.unifiedApiKey = v; }
      },
      groq: {
        getKey: () => state.settings.unifiedApiKey || '',
        setKey: (v) => { state.settings.unifiedApiKey = v; }
      },
      xai: {
        getKey: () => state.settings.unifiedApiKey || '',
        setKey: (v) => { state.settings.unifiedApiKey = v; }
      }
    };
    const effectiveDisplayProvider = initKeyInfo.provider || initProvider;
    const initBadgeColor = initKeyInfo.status === 'ok'
      ? '#15803d'
      : (initKeyInfo.status === 'incomplete' ? '#b45309' : (initKeyInfo.status === 'unknown' ? '#b91c1c' : '#64748b'));
    const initBadgeWeight = initKeyInfo.status === 'empty' ? '400' : '600';
    const initBadgeText = initKeyInfo.status === 'ok'
      ? `✓ Đã nhận diện: ${providerTitleMap[effectiveDisplayProvider] || effectiveDisplayProvider} — Tự động dùng mô hình: ${effectiveDisplayModel} (dùng chung toàn hệ thống)`
      : (initKeyInfo.message || 'Dán 1 API Key duy nhất vào ô trên — tự động nhận diện nhà cung cấp & mô hình dùng chung cho mọi tính năng AI.');

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3>1. Xuất trọn bộ hồ sơ Word (.docx), PDF (.pdf) &amp; Excel (.xlsx) chuẩn in ấn</h3>
            <p class="card-subtitle">Tạo file Word OOXML hoàn chỉnh offline 100% (font Times New Roman; tùy chọn A4 Ngang/Dọc cho Ma trận &amp; Đặc tả, A4 dọc cho Đề &amp; Đáp án). Mục kiểm định &amp; phản biện đề đã chuyển sang Tab 4.</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btnGoTab4Review">📋 Mở Phản biện đề (Tab 4)</button>
        </div>

        <div class="grid-3">
          <div class="q-card">
            <strong>Phụ lục I – Ma trận (A4 Ngang / Dọc)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 8px;">Bảng 19 cột gộp ô chuẩn Công văn 7991 &amp; CV 471 Tây Ninh.</p>
            <select class="form-control" id="selMatrixOrient" style="font-size:12px;margin-bottom:8px;">
              <option value="landscape" ${matrixOrient === 'landscape' ? 'selected' : ''}>Khổ A4 Ngang (mặc định)</option>
              <option value="portrait" ${matrixOrient === 'portrait' ? 'selected' : ''}>Khổ A4 Dọc</option>
            </select>
            <button class="btn btn-primary btn-sm" id="exMatrix">Tải Word Ma trận (.docx)</button>
          </div>
          <div class="q-card">
            <strong>Phụ lục II – Bảng đặc tả (A4 Ngang / Dọc)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 8px;">Bảng 16 cột kèm YCCĐ 3 mức và mã năng lực đặc thù.</p>
            <select class="form-control" id="selSpecOrient" style="font-size:12px;margin-bottom:8px;">
              <option value="landscape" ${specOrient === 'landscape' ? 'selected' : ''}>Khổ A4 Ngang (mặc định)</option>
              <option value="portrait" ${specOrient === 'portrait' ? 'selected' : ''}>Khổ A4 Dọc</option>
            </select>
            <button class="btn btn-primary btn-sm" id="exSpec">Tải Word Đặc tả (.docx)</button>
          </div>
          <div class="q-card">
            <strong>Trọn bộ Hồ sơ Word + PDF (.zip)</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 8px;">Xuất đầy đủ <strong>2 định dạng Word (.docx) và PDF (.pdf)</strong> cho Ma trận, Đặc tả, Đề gốc${hasBackup ? ' (Chính thức &amp; Dự phòng)' : ''}, Đáp án, các Đề trộn, Biên bản phản biện và Excel chấm thi.</p>
            <select class="form-control" id="exportWordFormulaMode" style="font-size:12px;margin-bottom:8px;" title="Định dạng công thức toán học trong các tệp Word (.docx)">
              <option value="omml" ${wordFormulaMode === 'omml' ? 'selected' : ''}>Công thức Word: OMML (tương thích MathType)</option>
              <option value="mathtype_tex" ${wordFormulaMode === 'mathtype_tex' ? 'selected' : ''}>Công thức Word: MathType Toggle TeX ($...$)</option>
            </select>
            <button class="btn btn-success btn-sm" id="exAllInOne">Tải Trọn bộ Word + PDF (.zip)</button>
          </div>
          <div class="q-card">
            <strong>Biên bản Phản biện Tổ Toán - Tin</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 10px;">Tự động điền sẵn kết quả kiểm định bộ ba theo mẫu tập huấn.</p>
            <button class="btn btn-warning btn-sm" id="exMinutes">Tải Biên bản (.docx)</button>
          </div>
          <div class="q-card">
            <strong>Bảng đáp án Excel (.xlsx) Chấm thi</strong>
            <p style="font-size:12px;color:#475569;margin:6px 0 6px;">Chọn bộ đề &amp; phần mềm chấm phiếu:</p>
            <select class="form-control" id="exportExcelExamSet" style="font-size:12px;margin-bottom:6px;">
              <option value="official">📘 Đề CHÍNH THỨC (${variants.length > 0 ? variants.length + ' mã đề trộn' : 'Đề gốc'})</option>
              <option value="backup" ${hasBackup ? '' : 'disabled'}>📙 Đề DỰ PHÒNG (${hasBackup ? (backupVariants.length > 0 ? backupVariants.length + ' mã đề trộn' : 'Đề gốc Dự phòng') : 'chưa sinh ở Tab 4'})</option>
            </select>
            <select class="form-control" id="exportExcelFormat" style="font-size:12px;margin-bottom:6px;">
              ${ExamApp.Presets.EXCEL_FORMATS.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}
            </select>
            <div id="exportExcelNote" style="font-size:11px;color:#475569;margin-bottom:8px;">${esc(ExamApp.Presets.EXCEL_FORMATS[0].note)}</div>
            <div class="btn-group">
              <button class="btn btn-primary btn-sm" id="exXlsx">Tải Excel (.xlsx)</button>
            </div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3>2. Cấu hình Trợ lý AI dùng chung (Gemini, ChatGPT &amp; Claude)</h3>
              <p class="card-subtitle">Chỉ cần dán 1 API Key — ứng dụng tự động nhận diện nhà cung cấp &amp; chọn mô hình dùng chung cho gợi ý Ma trận, sinh đề, rà soát Ngân hàng và phản biện đề (Tab 4).</p>
            </div>
          </div>
          <div class="form-group">
            <label id="aiKeyLabel">API Key dùng chung (Gemini / ChatGPT / Claude / DeepSeek / OpenRouter / Groq / xAI)</label>
            <div style="display:flex;gap:6px;align-items:center;">
              <input type="password" class="form-control" id="aiApiKey" value="${esc(initKeyInfo.cleanKey)}" placeholder="Dán API Key bất kỳ: AIza... / AQ.... (Gemini), sk-... (ChatGPT), sk-ant-... (Claude), sk-or-... (OpenRouter), gsk_... (Groq)" style="flex:1;">
              <button type="button" class="btn btn-outline btn-sm" id="btnToggleAiKeyVis" title="Hiện / Ẩn API Key">👁️ Hiện</button>
              <button type="button" class="btn btn-outline btn-sm" id="btnClearAiKey" title="Xóa API Key">✕ Xóa</button>
            </div>
            <div id="aiDetectBadge" style="font-size:12px;margin-top:5px;min-height:18px;color:${initBadgeColor};font-weight:${initBadgeWeight};">${esc(initBadgeText)}</div>
          </div>
          <details id="aiAdvancedWrap" style="margin-top:8px;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;">
            <summary style="cursor:pointer;font-size:12px;color:#475569;font-weight:600;">⚙️ Tùy chọn nâng cao: Đổi mô hình thủ công (không bắt buộc)</summary>
            <div class="form-group" style="margin-top:8px;">
              <label>Mô hình AI (Gemini, ChatGPT, Claude, DeepSeek, OpenRouter, Groq &amp; xAI)</label>
              <select class="form-control" id="aiModel">
                <optgroup label="Google Gemini 4 (Google AI Studio)">
                  <option value="gemini-4-hydrogen" ${selectedModel === 'gemini-4-hydrogen' ? 'selected' : ''}>Gemini 4 Hydrogen</option>
                  <option value="gemini-4-neon" ${selectedModel === 'gemini-4-neon' ? 'selected' : ''}>Gemini 4 Neon</option>
                  <option value="gemini-4-carbon" ${selectedModel === 'gemini-4-carbon' ? 'selected' : ''}>Gemini 4 Carbon</option>
                  <option value="gemini-4-argon" ${selectedModel === 'gemini-4-argon' ? 'selected' : ''}>Gemini 4 Argon</option>
                </optgroup>
                <optgroup label="Google Gemini 3.5 / 3.8 (Khuyên dùng – Mới nhất)">
                  <option value="gemini-3.5-flash-lite" ${selectedModel === 'gemini-3.5-flash-lite' ? 'selected' : ''}>Gemini 3.5 Flash-Lite (Mặc định tự động – Mới nhất, ổn định)</option>
                  <option value="gemini-3.5-flash" ${selectedModel === 'gemini-3.5-flash' ? 'selected' : ''}>Gemini 3.5 Flash</option>
                  <option value="gemini-flash-lite-latest" ${selectedModel === 'gemini-flash-lite-latest' ? 'selected' : ''}>Gemini Flash-Lite Latest</option>
                  <option value="gemini-3.8-flash" ${selectedModel === 'gemini-3.8-flash' ? 'selected' : ''}>Gemini 3.8 Flash</option>
                  <option value="gemini-3.6-flash" ${selectedModel === 'gemini-3.6-flash' ? 'selected' : ''}>Gemini 3.6 Flash</option>
                  <option value="gemini-3.1-pro-preview" ${selectedModel === 'gemini-3.1-pro-preview' ? 'selected' : ''}>Gemini 3.1 Pro Preview</option>
                  <option value="gemini-3-flash-preview" ${selectedModel === 'gemini-3-flash-preview' ? 'selected' : ''}>Gemini 3 Flash Preview</option>
                </optgroup>
                <optgroup label="OpenAI ChatGPT">
                  <option value="gpt-5" ${selectedModel === 'gpt-5' ? 'selected' : ''}>ChatGPT GPT-5</option>
                  <option value="gpt-5-mini" ${selectedModel === 'gpt-5-mini' ? 'selected' : ''}>ChatGPT GPT-5 Mini (Mặc định tự động)</option>
                  <option value="gpt-4.1" ${selectedModel === 'gpt-4.1' ? 'selected' : ''}>ChatGPT GPT-4.1</option>
                  <option value="gpt-4.1-mini" ${selectedModel === 'gpt-4.1-mini' ? 'selected' : ''}>ChatGPT GPT-4.1 Mini</option>
                  <option value="o4-mini" ${selectedModel === 'o4-mini' ? 'selected' : ''}>ChatGPT o4-mini</option>
                  <option value="gpt-4o" ${selectedModel === 'gpt-4o' ? 'selected' : ''}>ChatGPT GPT-4o</option>
                </optgroup>
                <optgroup label="Anthropic Claude">
                  <option value="claude-sonnet-4-5" ${selectedModel === 'claude-sonnet-4-5' ? 'selected' : ''}>Claude Sonnet 4.5 (Mặc định tự động)</option>
                  <option value="claude-opus-4-1" ${selectedModel === 'claude-opus-4-1' ? 'selected' : ''}>Claude Opus 4.1</option>
                  <option value="claude-haiku-4-5" ${selectedModel === 'claude-haiku-4-5' ? 'selected' : ''}>Claude Haiku 4.5</option>
                </optgroup>
                <optgroup label="DeepSeek AI">
                  <option value="deepseek-chat" ${selectedModel === 'deepseek-chat' ? 'selected' : ''}>DeepSeek Chat (V3 – Mặc định tự động)</option>
                  <option value="deepseek-reasoner" ${selectedModel === 'deepseek-reasoner' ? 'selected' : ''}>DeepSeek Reasoner (R1 – Suy luận Toán)</option>
                </optgroup>
                <optgroup label="OpenRouter / Groq / xAI Grok">
                  <option value="google/gemini-2.5-flash" ${selectedModel === 'google/gemini-2.5-flash' ? 'selected' : ''}>OpenRouter Gemini 2.5 Flash (Mặc định tự động)</option>
                  <option value="llama-3.3-70b-versatile" ${selectedModel === 'llama-3.3-70b-versatile' ? 'selected' : ''}>Groq Llama 3.3 70B Versatile (Mặc định tự động)</option>
                  <option value="grok-3-mini" ${selectedModel === 'grok-3-mini' ? 'selected' : ''}>xAI Grok 3 Mini (Mặc định tự động)</option>
                </optgroup>
                <optgroup label="Tùy chỉnh">
                  <option value="__custom__" ${isCustomModel ? 'selected' : ''}>Tự nhập mã model khác...</option>
                </optgroup>
              </select>
            </div>
            <div class="form-group" id="aiCustomModelWrap" style="margin-top:8px;display:${isCustomModel ? 'block' : 'none'};">
              <label>Mã model tùy chỉnh (Model ID)</label>
              <input type="text" class="form-control" id="aiCustomModel" value="${esc(state.settings.customAiModel || '')}" placeholder="Ví dụ: gemini-3.5-flash-lite, gpt-5-mini hoặc claude-sonnet-4-5">
            </div>
          </details>
          <div class="btn-group" style="margin-top:10px;">
            <button class="btn btn-outline btn-sm" id="btnTestAi">Kiểm tra kết nối AI</button>
            <button class="btn btn-soft btn-sm" id="btnAiKeyGuide">🔑 Hướng dẫn lấy API Key</button>
          </div>
          <div id="aiOutputBox" style="margin-top:12px;padding:10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;white-space:pre-wrap;display:none;"></div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3>3. Chia sẻ &amp; Sao lưu dữ liệu Tổ Toán – Tin (.json)</h3>
              <p class="card-subtitle">Xuất gói JSON gửi qua Zalo/Email cho đồng nghiệp trong Tổ mở lên cùng chỉnh sửa.</p>
            </div>
          </div>
          <div class="btn-group">
            <button class="btn btn-primary btn-sm" id="btnBackupAll">Xuất toàn bộ Hồ sơ + Ngân hàng (.json)</button>
            <label class="btn btn-outline btn-sm" style="margin:0;">
              Khôi phục từ tệp (.json)
              <input type="file" id="inpRestoreAll" accept=".json" style="display:none;">
            </label>
            <button class="btn btn-danger btn-sm" id="btnResetSample">Khôi phục dữ liệu mẫu ban đầu</button>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btnGoTab4Review').addEventListener('click', () => {
      ExamApp.App.switchTab('exam');
    });

    const selMatrixOrient = container.querySelector('#selMatrixOrient');
    const selSpecOrient = container.querySelector('#selSpecOrient');
    selMatrixOrient.addEventListener('change', () => {
      state.settings.matrixOrientation = selMatrixOrient.value;
      ExamApp.Store.save();
    });
    selSpecOrient.addEventListener('change', () => {
      state.settings.specOrientation = selSpecOrient.value;
      ExamApp.Store.save();
    });

    container.querySelector('#exMatrix').addEventListener('click', () => {
      const isLand = selMatrixOrient.value !== 'portrait';
      ExamApp.DocxExport.exportMatrixDocx(profile, { landscape: isLand });
      ExamApp.App.showToast(`Đang tải Phụ lục I – Ma trận (${isLand ? 'A4 Ngang' : 'A4 Dọc'})...`, 'success');
    });
    container.querySelector('#exSpec').addEventListener('click', () => {
      const isLand = selSpecOrient.value !== 'portrait';
      ExamApp.DocxExport.exportSpecDocx(profile, { landscape: isLand });
      ExamApp.App.showToast(`Đang tải Phụ lục II – Bảng đặc tả (${isLand ? 'A4 Ngang' : 'A4 Dọc'})...`, 'success');
    });
    container.querySelector('#exAllInOne').addEventListener('click', async () => {
      const btn = container.querySelector('#exAllInOne');
      btn.disabled = true;
      btn.textContent = 'Đang tạo Word + PDF (.zip)...';
      try {
        const res = await ExamApp.DocxExport.exportFullBundleZip(profile, (msg) => {
          btn.textContent = msg;
        });
        const pdfPart = res.pdfCount > 0 ? `, ${res.pdfCount} file PDF` : ' (chưa tạo PDF do đang offline không tải được html2canvas)';
        ExamApp.App.showToast(`Đã tải ${res.zipName} (gồm ${res.docxCount} file Word${pdfPart} và ${res.excelCount} file Excel)!`, 'success');
        if (res.generatedNew) {
          render(container);
          return;
        }
      } catch (err) {
        ExamApp.App.showToast(`Lỗi xuất trọn bộ hồ sơ: ${err.message}`, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Tải Trọn bộ Word + PDF (.zip)';
      }
    });
    const expFormulaSel = container.querySelector('#exportWordFormulaMode');
    if (expFormulaSel) {
      expFormulaSel.addEventListener('change', () => {
        state.settings.wordFormulaMode = expFormulaSel.value;
        ExamApp.Store.save();
      });
    }
    container.querySelector('#exMinutes').addEventListener('click', () => {
      ExamApp.DocxExport.exportReviewMinutesDocx(profile);
      ExamApp.App.showToast('Đang tải Biên bản phản biện (.docx)...', 'success');
    });
    const exFmtSel = container.querySelector('#exportExcelFormat');
    const exFmtNote = container.querySelector('#exportExcelNote');
    exFmtSel.addEventListener('change', () => {
      const f = ExamApp.Presets.EXCEL_FORMATS.find(x => x.id === exFmtSel.value);
      if (f && exFmtNote) exFmtNote.textContent = f.note;
    });
    const exSetSel = container.querySelector('#exportExcelExamSet');
    container.querySelector('#exXlsx').addEventListener('click', () => {
      const targetSet = exSetSel ? exSetSel.value : 'official';
      const fname = ExamApp.XlsxExport.exportAnswerExcel(profile, exFmtSel.value, targetSet);
      ExamApp.App.showToast(`Đang tải file Excel: ${fname}`, 'success');
    });

    const aiModelSel = container.querySelector('#aiModel');
    const aiCustomModelWrap = container.querySelector('#aiCustomModelWrap');
    const aiCustomModelInp = container.querySelector('#aiCustomModel');
    const aiKeyInp = container.querySelector('#aiApiKey');
    const aiKeyLbl = container.querySelector('#aiKeyLabel');
    const aiDetectBadge = container.querySelector('#aiDetectBadge');

    const getProviderByModel = (modelName) => (ExamApp.GeminiAI && ExamApp.GeminiAI.getProviderForModel)
      ? ExamApp.GeminiAI.getProviderForModel(modelName)
      : (/^claude-/i.test(modelName || '') ? 'claude' : (/^gpt-|^o[134]-/i.test(modelName || '') ? 'openai' : 'gemini'));

    const getEffectiveModel = () => {
      if (aiModelSel.value === '__custom__') {
        return (aiCustomModelInp.value || '').trim() || 'gemini-3.5-flash-lite';
      }
      return aiModelSel.value;
    };
    let currentProvider = effectiveDisplayProvider || getProviderByModel(getEffectiveModel());

    const renderKeyStatusBadge = (info) => {
      if (!aiDetectBadge) return;
      if (!info || info.status === 'empty') {
        aiDetectBadge.style.color = '#64748b';
        aiDetectBadge.style.fontWeight = '400';
        aiDetectBadge.textContent = 'Dán 1 API Key duy nhất vào ô trên — tự động nhận diện nhà cung cấp & mô hình dùng chung cho mọi tính năng AI.';
      } else if (info.status === 'ok') {
        aiDetectBadge.style.color = '#15803d';
        aiDetectBadge.style.fontWeight = '600';
        aiDetectBadge.textContent = `✓ Đã nhận diện: ${providerTitleMap[info.provider] || info.providerLabel} — Tự động dùng mô hình: ${getEffectiveModel()} (dùng chung toàn hệ thống)`;
      } else if (info.status === 'incomplete') {
        aiDetectBadge.style.color = '#b45309';
        aiDetectBadge.style.fontWeight = '600';
        aiDetectBadge.textContent = info.message;
      } else {
        aiDetectBadge.style.color = '#b91c1c';
        aiDetectBadge.style.fontWeight = '600';
        aiDetectBadge.textContent = info.message;
      }
    };

    const syncAiStateAndUi = (saveKeyFirst, isManual) => {
      const rawInputVal = aiKeyInp.value;
      if (isManual) state.settings.manualModelOverride = true;
      const isCustom = aiModelSel.value === '__custom__';
      aiCustomModelWrap.style.display = isCustom ? 'block' : 'none';
      const effectiveModel = getEffectiveModel();
      const nextProvider = getProviderByModel(effectiveModel);
      state.settings.geminiModel = aiModelSel.value;
      state.settings.customAiModel = aiCustomModelInp.value.trim();
      state.settings.aiProvider = nextProvider;
      currentProvider = nextProvider;

      let info;
      if (saveKeyFirst && ExamApp.GeminiAI && ExamApp.GeminiAI.setSharedApiKey) {
        info = ExamApp.GeminiAI.setSharedApiKey(rawInputVal, { keepManualModel: Boolean(isManual) });
      } else {
        const cleanKey = (ExamApp.GeminiAI && ExamApp.GeminiAI.sanitizeApiKey)
          ? ExamApp.GeminiAI.sanitizeApiKey(rawInputVal)
          : rawInputVal.trim();
        info = (ExamApp.GeminiAI && ExamApp.GeminiAI.inspectApiKey)
          ? ExamApp.GeminiAI.inspectApiKey(cleanKey)
          : { cleanKey, status: cleanKey ? 'ok' : 'empty', provider: currentProvider };
        ExamApp.Store.save();
        if (ExamApp.App && typeof ExamApp.App.refreshHeader === 'function') ExamApp.App.refreshHeader();
      }
      if (info.cleanKey !== aiKeyInp.value) aiKeyInp.value = info.cleanKey;
      renderKeyStatusBadge(info);
    };

    const handleApiKeyAutoDetect = () => {
      const info = (ExamApp.GeminiAI && ExamApp.GeminiAI.setSharedApiKey)
        ? ExamApp.GeminiAI.setSharedApiKey(aiKeyInp.value)
        : ((ExamApp.GeminiAI && ExamApp.GeminiAI.inspectApiKey)
          ? ExamApp.GeminiAI.inspectApiKey(aiKeyInp.value)
          : { cleanKey: aiKeyInp.value.trim(), status: aiKeyInp.value.trim() ? 'ok' : 'empty', provider: 'gemini', model: 'gemini-3.5-flash-lite' });
      if (info.cleanKey !== aiKeyInp.value) {
        aiKeyInp.value = info.cleanKey;
      }
      if (info.status === 'ok' && info.provider) {
        currentProvider = info.provider;
        aiModelSel.value = info.model;
        aiCustomModelWrap.style.display = 'none';
        renderKeyStatusBadge(info);
      } else {
        renderKeyStatusBadge(info);
      }
    };

    const saveAiCfg = () => {
      if (!state.settings.manualModelOverride) {
        handleApiKeyAutoDetect();
      } else {
        syncAiStateAndUi(true, true);
      }
    };
    aiKeyInp.addEventListener('input', handleApiKeyAutoDetect);
    aiKeyInp.addEventListener('change', handleApiKeyAutoDetect);
    aiModelSel.addEventListener('change', () => syncAiStateAndUi(true, true));
    aiCustomModelInp.addEventListener('input', () => syncAiStateAndUi(true, true));
    aiCustomModelInp.addEventListener('change', () => syncAiStateAndUi(true, true));

    const toggleVisBtn = container.querySelector('#btnToggleAiKeyVis');
    if (toggleVisBtn) {
      toggleVisBtn.addEventListener('click', () => {
        const isPwd = aiKeyInp.type === 'password';
        aiKeyInp.type = isPwd ? 'text' : 'password';
        toggleVisBtn.textContent = isPwd ? '🙈 Ẩn' : '👁️ Hiện';
      });
    }
    const clearKeyBtn = container.querySelector('#btnClearAiKey');
    if (clearKeyBtn) {
      clearKeyBtn.addEventListener('click', () => {
        aiKeyInp.value = '';
        if (ExamApp.GeminiAI && ExamApp.GeminiAI.clearSharedApiKey) {
          ExamApp.GeminiAI.clearSharedApiKey();
        }
        handleApiKeyAutoDetect();
        ExamApp.App.showToast('Đã xóa API Key dùng chung khỏi trình duyệt.', 'success');
      });
    }
    container.querySelector('#btnAiKeyGuide').addEventListener('click', openAiKeyGuideModal);

    container.querySelector('#btnTestAi').addEventListener('click', async () => {
      saveAiCfg();
      const box = container.querySelector('#aiOutputBox');
      box.style.display = 'block';
      box.textContent = `Đang kiểm tra kết nối ${providerTitleMap[currentProvider] || currentProvider} (${getEffectiveModel()})...`;
      try {
        const msg = await ExamApp.GeminiAI.testConnection();
        const activeMdl = ExamApp.GeminiAI.getActiveModel(state.settings);
        const activePv = ExamApp.GeminiAI.getProviderForModel(activeMdl);
        currentProvider = activePv;
        if (Array.from(aiModelSel.options).some(o => o.value === activeMdl)) {
          aiModelSel.value = activeMdl;
        }
        renderKeyStatusBadge((ExamApp.GeminiAI.inspectApiKey && ExamApp.GeminiAI.inspectApiKey(aiKeyInp.value)) || { status: 'ok', provider: activePv });
        if (ExamApp.App && typeof ExamApp.App.refreshHeader === 'function') ExamApp.App.refreshHeader();
        box.textContent = msg;
        ExamApp.App.showToast(`Kết nối ${providerTitleMap[activePv] || activePv} (${activeMdl}) thành công!`, 'success');
      } catch (err) {
        box.textContent = err.message;
        ExamApp.App.showToast('Lỗi kết nối AI.', 'error');
      }
    });

    container.querySelector('#btnBackupAll').addEventListener('click', () => {
      const jsonStr = ExamApp.Store.exportAllBackup();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const yearSlug = (ExamApp.DocxExport && ExamApp.DocxExport.sanitizeSchoolYearSlug && profile && profile.meta)
        ? ExamApp.DocxExport.sanitizeSchoolYearSlug(profile.meta.schoolYear)
        : '';
      a.download = `Backup_ToToanTin_PTDTNT_${yearSlug || 'NH'}_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    container.querySelector('#inpRestoreAll').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          ExamApp.Store.importAllBackup(JSON.parse(reader.result));
          ExamApp.App.showToast('Đã khôi phục dữ liệu thành công!', 'success');
          ExamApp.App.renderAll();
        } catch (err) {
          ExamApp.App.showToast(err.message, 'error');
        }
      };
      reader.readAsText(file);
    });

    container.querySelector('#btnResetSample').addEventListener('click', () => {
      if (confirm('Khôi phục dữ liệu mẫu ban đầu sẽ ghi đè dữ liệu hiện tại trên trình duyệt. Thầy chắc chắn muốn thực hiện?')) {
        ExamApp.Store.resetToSampleData(true);
        ExamApp.App.showToast('Đã khôi phục dữ liệu mẫu ban đầu.', 'success');
        ExamApp.App.renderAll();
      }
    });
  }

  ExamApp.UI.Export = { render };
})();
