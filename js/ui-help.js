window.ExamApp = window.ExamApp || {};
window.ExamApp.UI = window.ExamApp.UI || {};

(function () {
  // ===== TỪ ĐIỂN GỢI Ý CHI TIẾT THEO TỪNG MỤC KHI RÊ CHUỘT =====
  const HELP_BY_TAB = {
    account: {
      title: '⚙️ Tài khoản & Cài đặt',
      desc: 'Đăng nhập/đăng xuất Gmail, cấu hình hệ thống & trợ lý AI, đồng bộ Hồ sơ đề lên Đám mây & duyệt Tổ chuyên môn, sao lưu dữ liệu.',
      tip: 'Admin Nguyentridtnt01@gmail.com theo dõi, đổi khối dạy THCS/THPT, đổi môn dạy, khóa hoặc xóa tài khoản tại tab này.'
    },
    setup: {
      title: '1. Thiết lập & Thang điểm',
      desc: 'Chọn Môn học, Khối lớp, Kì kiểm tra, bộ SGK thống nhất, phạm vi Chủ đề/Bài học và tỷ lệ điểm 4 dạng câu hỏi theo CV 7991.',
      tip: 'Nên chốt xong bước này trước khi qua Phụ lục I: Ma trận.'
    },
    matrix: {
      title: '2. Phụ lục I: Ma trận đề',
      desc: 'Phân bổ số câu theo từng Bài học, 4 dạng câu hỏi (TN 4 chọn, Đúng/Sai, Trả lời ngắn, Tự luận) và 3 mức độ Biết – Hiểu – Vận dụng.',
      tip: 'Hệ thống tự tính tổng điểm = 10 và tỷ lệ Biết / Hiểu / VD theo chuẩn 40–30–30.'
    },
    spec: {
      title: '3. Phụ lục II: Bảng đặc tả',
      desc: 'Tự động điền Yêu cầu cần đạt (YCCĐ) chuẩn GDPT 2018 tương ứng với từng ô đã chọn trong Ma trận và hiển thị mã vị trí câu hỏi.',
      tip: 'Có thể tra cứu nhanh Sổ tay YCCĐ hoặc tự chỉnh sửa câu chữ YCCĐ ngay trong bảng.'
    },
    exam: {
      title: '4. Đề gốc & Trộn mã đề',
      desc: 'Bốc câu hỏi khớp Ma trận vào từng vị trí cho cả Đề chính thức & Đề dự phòng, nhờ AI điền lỗ hổng/rà soát trùng, rồi trộn nhiều mã đề thi.',
      tip: 'Hỗ trợ xem trước khổ giấy A4, in trực tiếp, chốt lịch sử 12 tháng và gửi Tổ trưởng duyệt.'
    },
    export: {
      title: '5. Xuất Word / Excel & Ôn tập',
      desc: 'Xuất trọn bộ Word (.docx) công thức chuẩn OMML/MathType, Excel chấm thi, Phiếu tô 2025, Đề cương ôn tập cho học sinh (Word / HTML tự luyện / In A4) và Phân tích phổ điểm – Phụ đạo.',
      tip: 'Tất cả file tải trực tiếp về máy, sẵn sàng in ấn hoặc gửi cho học sinh.'
    },
    bank: {
      title: '6. Ngân hàng câu hỏi Đám mây',
      desc: 'Kho câu hỏi dùng chung cho tất cả 14 môn học (tự đồng bộ Firestore theo môn), hỗ trợ kéo-thả nhiều file PDF/Word cùng lúc, AI phân loại mức độ, rà soát trùng và bản đồ độ phủ.',
      tip: 'Mọi cập nhật câu hỏi tự động lưu cho lần đăng nhập tiếp theo.'
    }
  };

  const HELP_BY_ID = {
    // Sidebar & Profile Switcher
    profileSelect: {
      title: 'Chuyển đổi Hồ sơ đề đang soạn',
      desc: 'Chọn nhanh giữa các hồ sơ đề kiểm tra đã tạo (ví dụ: Toán 10 Giữa kì I, Tin 11 Cuối kì I...). Mọi thay đổi được lưu riêng cho từng hồ sơ.'
    },
    btnNewProfile: {
      title: 'Tạo hồ sơ đề mới',
      desc: 'Khởi tạo một bộ hồ sơ đề kiểm tra mới tinh (chọn Môn, Khối lớp, Học kì) mà không ảnh hưởng đến các hồ sơ đang có.'
    },
    btnDupProfile: {
      title: 'Nhân bản hồ sơ hiện tại',
      desc: 'Sao chép toàn bộ Thiết lập, Ma trận, Đặc tả và Đề gốc đang mở sang một bản sao mới để chỉnh sửa thành đề lớp/kì khác.'
    },
    btnDelProfile: {
      title: 'Xóa hồ sơ đề hiện tại',
      desc: 'Xóa bỏ hồ sơ đề đang chọn trên trình duyệt (hệ thống luôn giữ lại tối thiểu 1 hồ sơ; không xóa dữ liệu trên Đám mây).'
    },

    // Topbar
    btnMobileMenu: {
      title: 'Mở / Đóng thanh điều hướng',
      desc: 'Hiển thị danh sách 7 mục chức năng và bộ chọn Hồ sơ đề trên màn hình điện thoại hoặc máy tính bảng.'
    },
    btnTopbarAccount: {
      title: 'Tài khoản & Cài đặt',
      desc: 'Xem nhanh tài khoản Gmail đang đăng nhập và số yêu cầu chờ duyệt (nếu là Tổ trưởng). Bấm để mở Tab Tài khoản & Cài đặt.'
    },
    btnToggleTheme: {
      title: 'Chế độ Nền tối / Sáng (Dark Mode)',
      desc: 'Chuyển nhanh giữa giao diện Sáng và Nền tối dịu mắt khi soạn đề vào buổi tối. Phần xem trước đề in và xuất Word vẫn giữ nền trắng chuẩn in ấn.'
    },
    autosaveStatusPill: {
      title: 'Tự động lưu an toàn',
      desc: 'Mọi thay đổi của thầy/cô đều được hệ thống tự động lưu tức thì vào bộ nhớ trình duyệt (IndexedDB + LocalStorage) để không bao giờ mất dữ liệu khi đóng nhầm.'
    },
    btnOpenImporter: {
      title: 'Nhập đề thi sẵn có (.pdf / .docx / .tex)',
      desc: 'Đọc đề kiểm tra đã soạn sẵn từ file PDF, Word hoặc LaTeX để bóc tách câu hỏi, tự dựng Ma trận hoặc nạp nhanh vào Ngân hàng câu hỏi.'
    },
    btnOpenUserGuide: {
      title: 'Hướng dẫn sử dụng toàn hệ thống',
      desc: 'Mở sổ tay hướng dẫn chi tiết theo từng bước (Đăng nhập, Quy trình 6 bước CV 7991, Ngân hàng Đám mây, Xuất bản & Phụ đạo, Quyền Tổ trưởng) và bật/tắt gợi ý rê chuột.'
    },
    topbarStats: {
      title: 'Chỉ số kiểm tra nhanh Ma trận',
      desc: 'Hiển thị Tổng điểm hiện tại (chuẩn = 10,0 điểm) và tỷ lệ 3 mức độ nhận thức Biết – Hiểu – Vận dụng của hồ sơ đang mở.'
    },

    // Tab 0: Tài khoản & Cài đặt
    btnAccSignIn: {
      title: 'Đăng nhập bằng tài khoản Gmail',
      desc: 'Xác thực Google để mở khóa toàn bộ ứng dụng và tự động kết nối Ngân hàng câu hỏi dùng chung theo môn & khối lớp thầy/cô giảng dạy.'
    },
    btnAccSignOut: {
      title: 'Đăng xuất an toàn',
      desc: 'Tự động lưu trạng thái cục bộ rồi thoát tài khoản Gmail hiện tại và khóa màn hình ứng dụng cho tới khi đăng nhập lại.'
    },
    btnAccSwitchAccount: {
      title: 'Đổi sang tài khoản Gmail khác',
      desc: 'Mở cửa sổ chọn tài khoản Google khác mà không cần tải lại trang.'
    },
    btnAccSyncCloud: {
      title: 'Kiểm tra & Đồng bộ lên Ngân hàng câu hỏi dùng chung',
      desc: 'Mở bảng kiểm tra trước khi đồng bộ: tự động phát hiện câu trùng nội dung (≥ 80%), tự phân loại đúng Bài học & Mức độ nhận thức (Biết / Hiểu / Vận dụng) trước khi đẩy vào Ngân hàng câu hỏi dùng chung.'
    },
    btnAccOpenDriveBank: {
      title: 'Mở Kho Ngân hàng câu hỏi trên Google Drive',
      desc: 'Tải về tệp Ngân hàng câu hỏi dùng chung (.json) theo môn hoặc xuất câu hỏi của thầy/cô để tải lên thư mục Google Drive chia sẻ cho mọi người.'
    },
    accAiApiKey: {
      title: 'Ô nhập API Key AI dùng chung',
      desc: 'Dán 1 khóa duy nhất (Google Gemini AIza..., ChatGPT sk-..., Claude sk-ant-..., Groq hoặc OpenRouter). Hệ thống tự nhận diện nhà cung cấp & lưu cục bộ trên trình duyệt.'
    },
    btnAccToggleKeyVis: {
      title: 'Hiện / Ẩn chuỗi API Key',
      desc: 'Bật hiển thị ký tự để kiểm tra nhanh API Key vừa dán hoặc ẩn đi khi chia sẻ màn hình.'
    },
    btnAccClearKey: {
      title: 'Xóa API Key đang lưu',
      desc: 'Xóa bỏ khóa AI khỏi trình duyệt hiện tại khi thầy/cô muốn đổi khóa mới hoặc dùng máy công cộng.'
    },
    btnAccSaveKey: {
      title: 'Lưu API Key dùng chung toàn web',
      desc: 'Lưu khóa AI để sử dụng xuyên suốt cho tất cả tính năng OCR PDF, rà soát đề, tạo câu tương tự và thay thế câu trùng ở mọi tab.'
    },
    btnAccTestKey: {
      title: 'Kiểm tra kết nối API Key AI',
      desc: 'Gửi một yêu cầu thử ngắn tới máy chủ AI để xác nhận API Key hoạt động tốt và còn hạn mức trước khi làm việc.'
    },
    btnCloudSaveProfile: {
      title: 'Lưu hồ sơ đang mở lên Đám mây',
      desc: 'Đồng bộ trọn bộ Ma trận, Đặc tả và Đề gốc đang soạn lên Firestore để thầy/cô mở lại soạn tiếp trên máy ở nhà hoặc máy ở trường.'
    },
    btnCloudSubmitProfile: {
      title: 'Gửi hồ sơ đề lên Tổ trưởng duyệt',
      desc: 'Chuyển trạng thái hồ sơ sang "⏳ Chờ Tổ trưởng duyệt" để Tổ trưởng kiểm tra trực tuyến, ghi nhận xét hoặc bấm duyệt chốt in.'
    },
    inpAccAdminSearch: {
      title: 'Tìm kiếm tài khoản người dùng',
      desc: 'Lọc nhanh danh sách giáo viên theo Họ tên hoặc địa chỉ Gmail.'
    },
    btnAccExportBackup: {
      title: 'Tải file sao lưu toàn bộ (.json)',
      desc: 'Xuất tất cả hồ sơ đề và ngân hàng câu hỏi hiện có thành 1 file JSON lưu dự phòng trên máy tính hoặc USB (không chứa API Key).'
    },
    inpAccImportBackup: {
      title: 'Khôi phục dữ liệu từ file (.json)',
      desc: 'Nạp lại toàn bộ hồ sơ đề và ngân hàng câu hỏi từ bản sao lưu JSON trước đó (giữ nguyên API Key AI hiện tại).'
    },
    btnAccResetSample: {
      title: 'Khôi phục dữ liệu mẫu ban đầu',
      desc: 'Đưa dữ liệu cục bộ trên trình duyệt về bộ đề mẫu chuẩn ban đầu (không xóa dữ liệu đã lưu trên Ngân hàng Đám mây).'
    },
    chkAccHoverHints: {
      title: 'Bật / Tắt gợi ý khi rê chuột',
      desc: 'Bật để hiện khung giải thích cụ thể từng nút, bộ lọc và chức năng mỗi khi rê chuột tới; tắt nếu thầy/cô đã quen thao tác.'
    },
    btnAccOpenGuide: {
      title: 'Mở Sổ tay hướng dẫn sử dụng',
      desc: 'Xem hướng dẫn chi tiết theo từng giai đoạn soạn đề, quản trị ngân hàng và xuất bản tài liệu.'
    },

    // Tab 1: Thiết lập & Thang điểm
    btnApplySubjectPreset: {
      title: 'Áp dụng mẫu chuẩn CV 7991 theo môn',
      desc: 'Tự động điền cấu trúc số câu, thang điểm 4 dạng câu hỏi và tỷ lệ 40% Biết – 30% Hiểu – 30% Vận dụng đúng chuẩn môn học đang chọn.'
    },
    btnSelectVisibleTopics: {
      title: 'Chọn tất cả bài học đang hiển thị',
      desc: 'Đánh dấu chọn nhanh toàn bộ các bài học trong chương/học kì đang lọc để đưa vào phạm vi kiểm tra.'
    },
    btnClearAllTopics: {
      title: 'Bỏ chọn toàn bộ bài học',
      desc: 'Xóa sạch danh sách bài học đã chọn để tự tích lại phạm vi ôn tập/kiểm tra từ đầu.'
    },
    btnNextToMatrixBottom: {
      title: 'Chuyển sang Bước 2: Ma trận đề',
      desc: 'Lưu thiết lập hiện tại và mở ngay Phụ lục I: Ma trận đề để phân bổ số câu cho từng bài học.'
    },

    // Tab 2: Ma trận
    btnMatrixImport: {
      title: 'Nhập đề sẵn để tự tạo Ma trận',
      desc: 'Tải file đề (.pdf/.docx/.tex) để hệ thống tự bóc câu hỏi và lập bảng Ma trận tương ứng.'
    },
    btnPickUnits: {
      title: 'Thêm / Bớt bài học trong Ma trận',
      desc: 'Mở hộp thoại chọn bổ sung hoặc bỏ bớt các bài học (đơn vị kiến thức) xuất hiện trong bảng Ma trận.'
    },
    btnExportMatrixQuick: {
      title: 'Xuất nhanh Phụ lục I (Ma trận .docx)',
      desc: 'Tải ngay file Word bảng Ma trận chuẩn mẫu CV 7991 (có đủ Quốc hiệu, tiêu đề và khung ký duyệt).'
    },
    btnAutoDistribute: {
      title: 'Tự động phân bổ số câu chuẩn 40–30–30',
      desc: 'Tự động rải số lượng câu hỏi đều và hợp lý vào các bài học đã chọn sao cho tổng điểm đúng 10,0 và cân đối mức độ nhận thức.'
    },
    btnNextToSpec: {
      title: 'Chuyển sang Bước 3: Bảng đặc tả',
      desc: 'Khóa cấu trúc Ma trận hiện tại và mở Phụ lục II: Bảng đặc tả để kiểm tra Yêu cầu cần đạt.'
    },
    btnMatrixAiWebSuggest: {
      title: 'Nhờ AI gợi ý phân bổ Ma trận thông minh',
      desc: 'Dùng AI đề xuất phân bổ số câu theo trọng tâm kiến thức SGK và số tiết thực dạy của từng bài học.'
    },
    btnMatrixOfflineEven: {
      title: 'Chia đều số câu nhanh (không cần AI)',
      desc: 'Thuật toán cục bộ tự rải đều câu hỏi qua các đơn vị kiến thức ngay lập tức, chạy được cả khi ngoại tuyến.'
    },
    btnApplyMatrixPreview: {
      title: 'Áp dụng bảng phân bổ gợi ý',
      desc: 'Ghi nhận phương án phân bổ số câu vừa xem trước vào Ma trận chính thức của hồ sơ.'
    },

    // Tab 3: Bảng đặc tả
    btnOpenHandbook: {
      title: 'Tra cứu Sổ tay YCCĐ GDPT 2018',
      desc: 'Mở thư viện Yêu cầu cần đạt chuẩn chương trình GDPT 2018 theo từng môn, khối lớp và bài học để tham khảo nhanh.'
    },
    btnFillAllYccd: {
      title: 'Tự động điền toàn bộ YCCĐ chuẩn',
      desc: 'Điền tự động nội dung Yêu cầu cần đạt tương ứng với các mức độ Biết – Hiểu – Vận dụng vào mọi dòng của Bảng đặc tả.'
    },
    btnExportSpecQuick: {
      title: 'Xuất nhanh Phụ lục II (Bảng đặc tả .docx)',
      desc: 'Tải ngay file Word Bảng đặc tả đề kiểm tra chuẩn CV 7991.'
    },
    btnNextToExam: {
      title: 'Chuyển sang Bước 4: Đề gốc & Trộn đề',
      desc: 'Sang giao diện lắp ghép câu hỏi vào từng vị trí của đề kiểm tra và trộn nhiều mã đề.'
    },

    // Tab 4: Đề gốc & Trộn mã đề
    btnSwitchSetOfficial: {
      title: 'Chuyển sang Đề chính thức',
      desc: 'Xem và biên soạn bộ câu hỏi cho Đề kiểm tra chính thức (dùng cho kì thi chính).'
    },
    btnSwitchSetBackup: {
      title: 'Chuyển sang Đề dự phòng',
      desc: 'Xem và biên soạn bộ câu hỏi cho Đề dự phòng (cùng Ma trận – Đặc tả, không trùng câu với Đề chính thức).'
    },
    btnAutoPickBothSets: {
      title: 'Bốc tự động cả Đề chính thức & Dự phòng',
      desc: 'Tự động rút câu hỏi từ Ngân hàng khớp đúng Ma trận cho cả 2 bộ đề mà không để trùng lặp câu hỏi giữa hai bộ.'
    },
    btnAiCreateBackupFromOfficial: {
      title: 'AI tạo Đề dự phòng tương đương từ Đề chính thức',
      desc: 'Dùng AI sinh bộ câu hỏi tương đương về dạng bài, mức độ và YCCĐ từ Đề chính thức (thay đổi số liệu/ngữ cảnh) cho Đề dự phòng.'
    },
    btnExamSubmitReview: {
      title: 'Gửi bộ đề lên Tổ trưởng duyệt',
      desc: 'Lưu hồ sơ đề hiện tại lên Đám mây và gửi thẳng cho Tổ trưởng chuyên môn kiểm tra, góp ý hoặc duyệt chốt in.'
    },
    btnExamImport: {
      title: 'Nhập câu hỏi từ file đề vào Đề gốc',
      desc: 'Đọc đề từ file .pdf/.docx/.tex để nạp nhanh vào các vị trí câu hỏi của đề hiện tại.'
    },
    btnAutoPick: {
      title: 'Bốc tự động từ Ngân hàng khớp Ma trận',
      desc: 'Tự động chọn câu hỏi phù hợp Bài học, Dạng câu và Mức độ từ Ngân hàng cho các vị trí còn trống (tôn trọng bộ lọc Chuẩn Tổ & tránh lặp 12 tháng).'
    },
    btnAiFillGaps: {
      title: 'AI sinh bổ sung các vị trí còn thiếu',
      desc: 'Tự động gọi AI tạo câu hỏi mới chuẩn GDPT 2018 (kèm đáp án & lời giải) cho đúng những vị trí mà Ngân hàng chưa đủ câu.'
    },
    btnAiGenerateSimilar: {
      title: 'AI tạo đề tương đương (đổi số liệu)',
      desc: 'Sinh một phiên bản đề mới giữ nguyên Ma trận & YCCĐ nhưng đổi số liệu, biểu thức hoặc tình huống để luyện tập/ra đề khác.'
    },
    btnAiCheckOrigAccuracy: {
      title: 'AI thẩm định độ chính xác đề gốc',
      desc: 'Nhờ AI kiểm tra lời giải, đáp án, tính nhất quán toán học/tin học và phát hiện lỗi đánh máy trên toàn bộ Đề gốc.'
    },
    btnExamDupReplace: {
      title: 'Rà soát câu trùng & AI đề xuất thay thế',
      desc: 'Quét các câu hỏi bị trùng hoặc quá giống nhau trong đề (và so với ngân hàng), cho phép AI tạo câu thay thế và tự động cập nhật Ma trận – Đặc tả khớp theo.'
    },
    btnAiNormalizeFormulas: {
      title: 'AI chuẩn hóa công thức LaTeX & ký hiệu',
      desc: 'Tự động sửa các công thức toán học/vật lý/tin học bị lỗi cú pháp LaTeX, chuẩn hóa phân số, căn thức và ký hiệu trước khi xuất Word.'
    },
    btnStampExamUsage: {
      title: 'Chốt đề đã thi (chống lặp 12 tháng)',
      desc: 'Ghi nhận ngày/kì thi vào lịch sử sử dụng của tất cả câu hỏi trong đề này để hệ thống tự cảnh báo và tránh bốc lại trong 12 tháng tới.'
    },
    btnCopyAllExam: {
      title: 'Sao chép nhanh toàn bộ đề gốc',
      desc: 'Chép văn bản toàn bộ câu hỏi và đáp án của đề đang mở vào clipboard để dán sang Zalo hoặc tài liệu khác.'
    },
    chkShowSlotSol: {
      title: 'Hiện / Ẩn lời giải chi tiết từng vị trí',
      desc: 'Bật để đọc đáp án và hướng dẫn giải ngay dưới mỗi câu hỏi trong danh sách Đề gốc; tắt để giao diện gọn hơn.'
    },
    chkAvoidUsed12m: {
      title: 'Tránh bốc lại câu đã thi trong 12 tháng',
      desc: 'Khi bốc tự động từ Ngân hàng, ưu tiên bỏ qua các câu đã được chốt thi trong vòng 1 năm gần đây để đề luôn mới.'
    },
    chkApprovedBankOnly: {
      title: 'Chỉ bốc câu hỏi đã duyệt ✅ Chuẩn Tổ',
      desc: 'Khóa nguồn bốc tự động chỉ lấy các câu hỏi đã được Tổ trưởng thẩm định đạt chuẩn, không lấy câu còn ở trạng thái Bản nháp.'
    },
    btnMixSetOfficial: {
      title: 'Trộn mã đề cho Đề chính thức',
      desc: 'Chọn nguồn trộn là bộ Đề chính thức.'
    },
    btnMixSetBackup: {
      title: 'Trộn mã đề cho Đề dự phòng',
      desc: 'Chọn nguồn trộn là bộ Đề dự phòng.'
    },
    btnGenerateVariants: {
      title: 'Trộn sinh các mã đề mới',
      desc: 'Tự động hoán vị thứ tự câu hỏi trong từng phần và đảo vị trí 4 phương án A/B/C/D (giữ nguyên cấu trúc phần & câu trả lời ngắn/tự luận) để tạo nhiều mã đề.'
    },
    selPreviewVariant: {
      title: 'Chọn mã đề cần xem trước khổ A4',
      desc: 'Chuyển nhanh xem trước từng mã đề (ví dụ 101, 102, 103, 104) kèm bảng đáp án tương ứng.'
    },
    btnDownloadThisExamDocx: {
      title: 'Tải Word (.docx) mã đề đang xem',
      desc: 'Xuất riêng file Word của mã đề đang chọn, trình bày chuẩn khổ A4 sẵn sàng in.'
    },
    btnDownloadThisKeyDocx: {
      title: 'Tải Word (.docx) Đáp án & Lời giải',
      desc: 'Xuất riêng file Word Hướng dẫn chấm – Đáp án – Lời giải chi tiết của mã đề đang chọn.'
    },
    btnPrintExamPreview: {
      title: 'In trực tiếp / Lưu PDF từ trình duyệt',
      desc: 'Mở hộp thoại in chuẩn khổ giấy A4 (tự ẩn menu, thanh công cụ và giữ nguyên công thức KaTeX sắc nét).'
    },
    btnExamReviewMinutes: {
      title: 'Xuất Biên bản thẩm định đề (.docx)',
      desc: 'Tự động tạo Biên bản họp/thẩm định đề kiểm tra của Tổ chuyên môn theo thông tin hồ sơ đề.'
    },
    btnExamExportExcel: {
      title: 'Xuất file Excel bảng đáp án chấm thi',
      desc: 'Tạo bảng tính .xlsx tổng hợp đáp án của tất cả các mã đề (tương thích phần mềm chấm trắc nghiệm TNMaker / QM / TestPro).'
    },
    btnReAuditExam: {
      title: 'Kiểm tra lại các lỗi kỹ thuật của đề',
      desc: 'Rà soát tự động tổng điểm, thiếu câu hỏi, trùng phương án, thiếu đáp án và sự khớp nhau giữa Đề với Ma trận.'
    },
    btnReviewAiExam: {
      title: 'AI phản biện chất lượng toàn bộ đề',
      desc: 'Nhờ AI đóng vai giáo viên phản biện đánh giá độ phân hóa, tính thực tiễn và chỉ ra các điểm cần hoàn thiện.'
    },
    btnAiFixAuditWarnings: {
      title: 'AI tự động sửa các cảnh báo của đề',
      desc: 'Cho phép AI xử lý nhanh các cảnh báo kỹ thuật vừa phát hiện (thiếu đáp án, sai ký hiệu, câu chưa chuẩn).'
    },
    btnGoExport: {
      title: 'Sang Bước 5: Xuất Word / Excel & Ôn tập',
      desc: 'Mở trung tâm xuất trọn gói hồ sơ, phiếu tô 2025, đề ôn tập Online và phân tích phổ điểm.'
    },
    btnPreviewGoExport: {
      title: 'Sang Bước 5 để xuất trọn bộ nhiều mã đề',
      desc: 'Chuyển nhanh sang Tab Xuất bản để tải gộp Ma trận + Đặc tả + tất cả mã đề + Đáp án.'
    },
    examWordFormulaMode: {
      title: 'Chế độ công thức khi xuất Word',
      desc: 'Chọn OMML chuẩn Word (chỉnh sửa trực tiếp bằng Equation trên Word) hoặc MathType/Văn bản thuần phù hợp máy in của trường.'
    },
    examExcelFormat: {
      title: 'Định dạng file Excel đáp án',
      desc: 'Chọn mẫu bảng đáp án chuẩn Tổ chuyên môn hoặc mẫu nhập nhanh vào phần mềm chấm trắc nghiệm.'
    },

    // Tab 5: Xuất bản & Ôn tập
    btnGoTab4Review: {
      title: 'Quay lại Tab 4 xem trước đề',
      desc: 'Trở về Tab Đề gốc & Trộn mã đề để rà soát hoặc trộn lại mã đề trước khi tải file.'
    },
    selMatrixOrient: {
      title: 'Chọn hướng giấy Phụ lục I (Ma trận)',
      desc: 'Nên chọn Khổ ngang (Landscape) nếu Ma trận có nhiều cột để bảng hiển thị thoáng, không bị xuống dòng.'
    },
    exMatrix: {
      title: 'Tải file Word Phụ lục I (Ma trận)',
      desc: 'Xuất file .docx bảng Ma trận đề kiểm tra theo đúng mẫu Công văn 7991.'
    },
    selSpecOrient: {
      title: 'Chọn hướng giấy Phụ lục II (Bảng đặc tả)',
      desc: 'Chọn Khổ ngang hoặc Khổ dọc tùy lượng chữ Yêu cầu cần đạt trong bảng đặc tả.'
    },
    exSpec: {
      title: 'Tải file Word Phụ lục II (Bảng đặc tả)',
      desc: 'Xuất file .docx Bảng đặc tả chi tiết kèm mã vị trí câu hỏi và khung ký duyệt.'
    },
    exportWordFormulaMode: {
      title: 'Định dạng công thức Toán/Tin trong Word',
      desc: 'Mặc định dùng OMML (Equation chuẩn Microsoft Word) để công thức đẹp, không vỡ font và sửa trực tiếp được.'
    },
    exAllInOne: {
      title: 'Tải Trọn bộ Hồ sơ đề thi (1 file Word)',
      desc: 'Gộp đủ Ma trận + Bảng đặc tả + Đề gốc + tất cả Mã đề đã trộn + Đáp án & Hướng dẫn chấm vào một bộ hồ sơ hoàn chỉnh.'
    },
    exMinutes: {
      title: 'Tải Biên bản phản biện / duyệt đề (.docx)',
      desc: 'Xuất mẫu Biên bản thẩm định đề kiểm tra của Tổ chuyên môn với đầy đủ thông tin kì thi và chữ ký.'
    },
    exportExcelExamSet: {
      title: 'Chọn bộ đề xuất Excel đáp án',
      desc: 'Chọn xuất bảng đáp án cho Đề chính thức hay Đề dự phòng.'
    },
    exportExcelFormat: {
      title: 'Chọn mẫu file Excel chấm thi',
      desc: 'Lựa chọn bố cục sheet Excel phù hợp với phần mềm chấm phiếu trắc nghiệm đang dùng tại trường.'
    },
    exXlsx: {
      title: 'Tải file Excel đáp án chấm thi (.xlsx)',
      desc: 'Xuất bảng đáp án toàn bộ các mã đề phục vụ chấm trắc nghiệm tự động hoặc lưu hồ sơ tổ.'
    },
    exportOmrExamSet: {
      title: 'Chọn bộ đề tạo Phiếu tô 2025',
      desc: 'Chọn in Phiếu tô trắc nghiệm theo cấu trúc số câu của Đề chính thức hay Đề dự phòng.'
    },
    exOmrPrint: {
      title: 'In ngay Phiếu tô Trắc nghiệm chuẩn 2025',
      desc: 'Mở bản in khổ A4 chuẩn 3 phần (Phần I: ABCD, Phần II: Đúng/Sai a–d, Phần III: Tô số Trả lời ngắn) + SBD & Mã đề, tự khớp số câu thực tế.'
    },
    exOmrHtml: {
      title: 'Tải file Phiếu tô 2025 (.html)',
      desc: 'Lưu file HTML độc lập để mở in trên bất kỳ máy tính nào tại phòng photocopy mà không cần cài phần mềm.'
    },
    exportStudyGuideMode: {
      title: 'Chọn nguồn câu hỏi Đề cương ôn tập',
      desc: 'Mặc định tự bốc câu hỏi tương tự từ Ngân hàng khớp đúng Ma trận – Đặc tả nhưng tránh trùng Đề Chính thức (không lộ đề kiểm tra).'
    },
    exStudyGuideDocxStudent: {
      title: 'Xuất Đề cương ôn tập Word (.docx) phát học sinh',
      desc: 'Xuất file Word hoàn chỉnh chuẩn Thông tư 30 gồm phần Tóm tắt trọng tâm kiến thức (YCCĐ) và Hệ thống câu hỏi ôn tập có số lượng, cấu trúc tương tự đề kiểm tra (không kèm đáp án).'
    },
    exStudyGuideDocxKey: {
      title: 'Xuất Đề cương ôn tập Word (.docx) kèm Đáp án & Lời giải',
      desc: 'Xuất trọn bộ Đề cương ôn tập kèm bảng đáp án và lời giải chi tiết công thức chuẩn OMML/MathType để giáo viên hướng dẫn ôn tập.'
    },
    exStudyGuideHtml: {
      title: 'Xuất Đề cương tự luyện Online (.html) gửi học sinh',
      desc: 'Tạo 1 file HTML tự chạy trên điện thoại/máy tính (không cần tài khoản), gồm Tóm tắt trọng tâm + Bộ câu hỏi tương tự đề kiểm tra, đồng hồ đếm ngược, tự chấm điểm theo CV 7991 và hiện lời giải chi tiết.'
    },
    exStudyGuidePrint: {
      title: 'Xem trước & In / Lưu PDF A4 Đề cương ôn tập',
      desc: 'Mở trang xem trước Đề cương ôn tập chuẩn khổ A4 để in trực tiếp hoặc lưu thành tệp PDF gửi học sinh.'
    },
    btnAiFillStudyGuide: {
      title: 'AI sinh bổ sung câu hỏi Đề cương ôn tập',
      desc: 'Khi Ngân hàng còn thiếu câu hỏi tương tự (không trùng Đề Chính thức), bấm nút này để AI tạo thêm câu ôn tập đúng Chương/Bài & Mức độ theo Ma trận.'
    },
    exGoogleCsv: {
      title: 'Xuất bảng Google Forms / Quizizz (.csv)',
      desc: 'Xuất file CSV chuẩn UTF-8 (có BOM không lỗi tiếng Việt) để nhập nhanh vào Quizizz hoặc Google Sheets/Forms.'
    },
    inpScoreCsv: {
      title: 'Nhập bảng điểm lớp từ file CSV/Excel',
      desc: 'Chọn file CSV xuất từ Excel, QM hoặc sổ điểm để hệ thống tự động thống kê phổ điểm và phát hiện câu hỏi học sinh hay sai.'
    },
    taClassScores: {
      title: 'Dán nhanh cột điểm hoặc bảng chấm',
      desc: 'Có thể dán trực tiếp danh sách điểm số (mỗi em 1 dòng hoặc từ Excel) để phân tích ngay mà không cần tạo file.'
    },
    inpClassSize: {
      title: 'Sĩ số lớp (tùy chọn)',
      desc: 'Nhập sĩ số lớp để tính chính xác tỷ lệ % học sinh đạt Giỏi, Khá, Đạt và Chưa đạt.'
    },
    btnAnalyzeScores: {
      title: 'Phân tích phổ điểm & Câu sai nhiều',
      desc: 'Tự động vẽ biểu đồ phổ điểm, tính điểm trung bình, tỷ lệ đạt yêu cầu và liệt kê các bài học/câu hỏi học sinh yếu nhất cần phụ đạo.'
    },
    btnGenRemedialHtml: {
      title: 'Sinh Phiếu phụ đạo Online tự chấm (.html)',
      desc: 'Tự động bốc câu hỏi củng cố (ưu tiên mức Biết – Hiểu) đúng những bài học lớp làm sai nhiều nhất để gửi học sinh luyện lại.'
    },
    btnGenRemedialDocx: {
      title: 'Xuất Phiếu bài tập phụ đạo Word (.docx)',
      desc: 'Xuất bộ câu hỏi phụ đạo theo lỗ hổng kiến thức của lớp sang file Word chuẩn Thông tư 30 (kèm đáp án & lời giải) để in phát ngay.'
    },
    btnGoAccountFromExport: {
      title: 'Mở Tab Tài khoản & Cài đặt',
      desc: 'Chuyển về Tab đầu tiên để thay đổi API Key AI, sao lưu dữ liệu hoặc quản lý đồng bộ Đám mây.'
    },

    // Tab 6: Ngân hàng câu hỏi
    btnNewQuestion: {
      title: 'Soạn thủ công 1 câu hỏi mới',
      desc: 'Mở biểu mẫu thêm câu hỏi mới (hỗ trợ LaTeX, ảnh/hình vẽ SVG, 4 dạng câu hỏi CV 7991); tự kiểm tra trùng, phân loại Bài học/Mức độ và lưu vào Ngân hàng câu hỏi dùng chung.'
    },
    btnImportBankFile: {
      title: 'Nhập câu hỏi từ file PDF / Word / TeX',
      desc: 'Mở trình đọc đề thông minh để bóc tách hàng loạt câu hỏi từ tài liệu có sẵn và nạp trực tiếp vào Ngân hàng.'
    },
    btnBankImportTemplate: {
      title: 'Tải file mẫu nhập Ngân hàng',
      desc: 'Tải mẫu định dạng chuẩn giúp soạn thảo hoặc chuyển đổi câu hỏi hàng loạt chính xác 100%.'
    },
    btnCoverageHeatmap: {
      title: 'Bản đồ độ phủ Ngân hàng câu hỏi',
      desc: 'Xem ma trận nhiệt (Bài học × Dạng câu × Mức độ) phát hiện ngay chương/bài nào đang thiếu câu hỏi và sao chép danh sách phân công Tổ chuyên môn lên Zalo.'
    },
    btnAiClassifyLevels: {
      title: 'AI kiểm dò & phân loại theo từng môn (SGK + Internet)',
      desc: 'Đọc thuần nội dung câu hỏi, đối chiếu SGK KNTT và nguồn chính thống trên Internet theo từng môn học để xếp chính xác Môn, Lớp, Chương/Bài, Mức độ và tự cập nhật vào Ngân hàng dùng chung.'
    },
    btnAiReviewBank: {
      title: 'AI rà soát & chỉnh chuẩn SGK toàn Ngân hàng',
      desc: 'Rà soát tuần tự toàn bộ ngân hàng (hoặc phạm vi lọc), đối chiếu 2 tầng SGK KNTT + Internet, tự sửa lỗi công thức/đáp án/hình vẽ và tự lưu ngay sau mỗi lô.'
    },
    btnDuplicateReviewBank: {
      title: 'Rà soát câu hỏi trùng nội dung toàn Ngân hàng',
      desc: 'Quét mọi cụm trùng 100% hoặc gần giống (≥ 75%). Có nút 1 chạm "Xóa bản dư 100% (giữ 1 câu/cụm)" luôn chừa lại 1 câu chuẩn nhất và tự cập nhật kho dùng chung.'
    },
    btnOpenBankTrash: {
      title: 'Thùng rác câu hỏi (Khôi phục an toàn)',
      desc: 'Lưu giữ tối đa 150 câu hỏi vừa xóa cục bộ để thầy/cô dễ dàng khôi phục lại bất cứ lúc nào nếu lỡ tay xóa nhầm.'
    },
    btnOpenHygieneHub: {
      title: 'Trung tâm chuẩn hóa Ngân hàng 4 bước',
      desc: 'Mở bảng điều khiển quy trình chuẩn 4 bước: (1) Xóa bản trùng 100% (chừa 1 câu) → (2) Kiểm dò & phân loại từng môn → (3) Rà soát & chỉnh chuẩn SGK → (4) Đồng bộ kho dùng chung (Web + Drive).'
    },
    btnQeSolveAi: {
      title: 'AI tự giải chi tiết & dựng hình chuẩn SGK',
      desc: 'Nhờ AI tự giải từng bước chuẩn SGK KNTT, tự điền đáp án/biểu điểm và tự vẽ Bảng biến thiên hoặc Đồ thị hàm số SVG.'
    },
    btnOpenExportBankModal: {
      title: 'Xuất Ngân hàng câu hỏi ra Word / PDF / LaTeX / JSON',
      desc: 'Tải về bộ câu hỏi đang lọc thành file Word, PDF, LaTeX (kèm đáp án/lời giải) hoặc file JSON chia sẻ cho đồng nghiệp.'
    },
    inpImportBankJson: {
      title: 'Nhập Ngân hàng từ file JSON',
      desc: 'Nạp nhanh file ngân hàng .json do đồng nghiệp chia sẻ (tự động lọc bỏ các câu trùng).'
    },
    fltSubject: {
      title: 'Lọc theo Môn học (14 môn GDPT 2018)',
      desc: 'Hiển thị riêng câu hỏi của từng môn trong 14 môn học THCS & THPT theo phân quyền tài khoản của thầy/cô.'
    },
    fltGrade: {
      title: 'Lọc theo Khối lớp',
      desc: 'Chọn khối lớp (6 đến 12) để thu hẹp danh sách câu hỏi.'
    },
    fltChapter: {
      title: 'Lọc theo Chương / Chủ đề',
      desc: 'Lọc nhanh theo từng Chương trong chương trình GDPT 2018.'
    },
    fltUnit: {
      title: 'Lọc theo Bài học cụ thể',
      desc: 'Xem chính xác các câu hỏi thuộc 1 bài học (đơn vị kiến thức).'
    },
    fltType: {
      title: 'Lọc theo Dạng câu hỏi CV 7991',
      desc: 'Lọc riêng TN 4 chọn (NLC), Đúng/Sai (Đ/S), Trả lời ngắn (TLN) hoặc Tự luận (TL).'
    },
    fltLevel: {
      title: 'Lọc theo Mức độ nhận thức',
      desc: 'Lọc riêng câu mức Biết, Hiểu hoặc Vận dụng.'
    },
    fltSource: {
      title: 'Lọc theo nguồn Ngân hàng câu hỏi',
      desc: 'Phân tách nhanh câu "☁️ Ngân hàng dùng chung" (tự động chia sẻ & phân trang tới 50.000 câu), câu "📦 Có sẵn trên web" và câu "💻 Cục bộ trên máy".'
    },
    fltUsage: {
      title: 'Lọc theo lịch sử đã thi 12 tháng',
      desc: 'Tìm nhanh các câu "Chưa dùng" hoặc "Đã thi trong 12 tháng" để kiểm soát độ mới của đề.'
    },
    fltSearch: {
      title: 'Tìm kiếm theo từ khóa trong nội dung câu hỏi',
      desc: 'Gõ bất kỳ cụm từ, công thức hoặc tên bài nào để lọc tức thì (tự giảm độ trễ giúp gõ mượt trên kho lớn).'
    },
    selBankPageSize: {
      title: 'Số câu hỏi hiển thị trên mỗi trang',
      desc: 'Điều chỉnh số lượng câu/trang để duyệt nhanh và giữ giao diện luôn mượt mà.'
    },
    btnViewCards: {
      title: 'Chế độ xem dạng Thẻ chi tiết',
      desc: 'Hiển thị đầy đủ nội dung câu hỏi, phương án, hình vẽ và đáp án trực quan.'
    },
    btnViewTable: {
      title: 'Chế độ xem dạng Bảng gọn',
      desc: 'Hiển thị dạng bảng rút gọn để duyệt nhanh số lượng lớn câu hỏi và chọn hàng loạt.'
    },
    btnSyncLocalToCloud: {
      title: 'Kiểm tra & Đồng bộ lên Ngân hàng câu hỏi dùng chung',
      desc: 'Kiểm duyệt chặt 4 bước trước khi đồng bộ: lọc trùng (tự xóa bản dư), phân loại Bài học/Mức độ, kiểm tra tính đúng/sai SGK (tự sửa hoặc xóa câu không đạt chuẩn) rồi cập nhật lên Web & Google Drive.'
    },
    btnOpenDriveBankModal: {
      title: 'Kho Ngân hàng câu hỏi dùng chung trên Google Drive',
      desc: 'Hỗ trợ 1 chạm "Kéo & Gộp" dữ liệu mới nhất từ Google Drive về web hoặc tự động cập nhật câu hỏi mới lên thư mục dùng chung của trường.'
    },
    chkAutoAiOcr: {
      title: 'Tự động dùng AI OCR & rà soát khi thả PDF',
      desc: 'Khi bật, file PDF scan/ảnh hoặc đề phức tạp sẽ tự động được AI đọc công thức toán, chuẩn hóa LaTeX và phân loại mức độ.'
    },
    chkAutoSaveCloud: {
      title: 'Tự động kiểm tra & cập nhật ngay vào Ngân hàng dùng chung',
      desc: 'Khi bật, các câu hỏi mới nạp từ file PDF/Word sẽ tự động được lọc trùng (≥ 80%), chuẩn hóa Bài học/Mức độ rồi chia sẻ ngay lên Ngân hàng câu hỏi dùng chung cho giáo viên cùng môn & khối lớp.'
    },
    btnBulkApply: {
      title: 'Áp dụng thay đổi hàng loạt',
      desc: 'Cập nhật cùng lúc Môn, Lớp, Bài học hoặc Mức độ cho tất cả các câu hỏi đang được tích chọn và tự động đồng bộ lên Ngân hàng câu hỏi dùng chung.'
    },
    btnBulkAiClassify: {
      title: 'AI phân loại hàng loạt câu đã chọn',
      desc: 'Nhờ AI đọc và tự gán đúng Bài học & Mức độ nhận thức cho các câu đang tích chọn.'
    },
    btnBulkAiReview: {
      title: 'AI rà soát lỗi hàng loạt câu đã chọn',
      desc: 'Kiểm tra đáp án, lời giải và công thức cho toàn bộ các câu đang tích chọn.'
    },
    btnBulkExportSelected: {
      title: 'Xuất riêng các câu đang tích chọn',
      desc: 'Tải về Word hoặc JSON chỉ gồm những câu hỏi thầy/cô vừa đánh dấu.'
    },
    btnBulkDelete: {
      title: 'Xóa hàng loạt câu đã chọn',
      desc: 'Xóa vĩnh viễn các câu hỏi đang tích chọn (trong Ngân hàng dùng chung chỉ xóa được câu do mình tạo hoặc bằng quyền Quản trị viên).'
    },
    btnBulkAddToExam: {
      title: 'Đưa hàng loạt câu đã chọn vào Đề đang soạn',
      desc: 'Tự động điền các câu hỏi vừa tích chọn vào các vị trí còn trống khớp dạng/bài/mức độ của Đề chính thức đang mở.'
    },
    btnToggleAiMenu: {
      title: 'Mở nhóm Công cụ AI & Kiểm tra Ngân hàng',
      desc: 'Gom gọn 4 công cụ mạnh: Bản đồ độ phủ, Rà soát câu trùng, AI phân loại bài/mức độ và AI rà soát chuẩn SGK.'
    },
    btnToggleMoreMenu: {
      title: 'Mở Tiện ích Xuất / Nhập & Lịch sử',
      desc: 'Chứa các tiện ích Xuất Word/PDF/JSON, Nhập JSON (tự kiểm tra trùng & đẩy lên Ngân hàng dùng chung), tải File mẫu chuẩn CV 7991 và xem Lịch sử cập nhật.'
    },
    btnToggleDropOpts: {
      title: 'Mở / Thu gọn tùy chọn nhập nhanh PDF/Word',
      desc: 'Chỉnh chọn sẵn Môn, Lớp, bật/tắt tự lưu lên Ngân hàng dùng chung và bật/tắt AI OCR cho PDF ảnh (như file xuất từ iExam).'
    },
    btnShowCloudHistory: {
      title: 'Lịch sử cập nhật Ngân hàng câu hỏi dùng chung',
      desc: 'Xem danh sách các đợt đồng bộ / tải file PDF/Word gần đây của giáo viên cùng môn (tên file, số câu thêm mới, số câu trùng bỏ qua, người đăng).'
    },
    btnToggleAdvFilters: {
      title: 'Mở / Ẩn Bộ lọc nâng cao',
      desc: 'Lọc sâu hơn theo Chương, Bài học cụ thể, Nguồn câu hỏi (Ngân hàng dùng chung / Cục bộ) và Lịch sử đã ra đề.'
    },
    selBankSort: {
      title: 'Sắp xếp danh sách câu hỏi',
      desc: 'Sắp xếp nhanh theo Lớp & Bài học, Mức độ tăng/giảm, ưu tiên câu Chưa ra đề trước hoặc câu Cần hoàn thiện trước.'
    },
    chkBankShowAnswers: {
      title: 'Ẩn / Hiện đáp án & lời giải trên thẻ câu hỏi',
      desc: 'Tắt để xem danh sách câu hỏi gọn gàng hoặc trình chiếu lên bảng cho học sinh luyện tập mà không lộ đáp án.'
    },
    chkSelectAllPageBar: {
      title: 'Chọn tất cả câu hỏi trên trang hiện tại',
      desc: 'Tích nhanh toàn bộ câu đang hiển thị để gán thuộc tính, đưa vào đề, rà soát AI hoặc xuất hàng loạt.'
    },
    btnResetBankFilters: {
      title: 'Xóa tất cả bộ lọc đang bật',
      desc: 'Đưa toàn bộ bộ lọc và ô tìm kiếm về mặc định để xem lại đầy đủ tất cả câu hỏi trong Ngân hàng.'
    }
  };

  // Bộ khớp theo CSS class cho các phần tử sinh động trong bảng/danh sách
  const HELP_BY_CLASS = [
    {
      selector: '.auto-pdf-dropzone',
      help: {
        title: 'Khu vực Kéo – Thả nhiều file PDF / Word đề thi',
        desc: 'Kéo thả 1 hoặc nhiều file .pdf (kể cả định dạng iExam, đề tổng hợp lời giải) hoặc bấm Chọn file. Hệ thống tự tách câu hỏi và cập nhật ngay vào Ngân hàng dùng chung của môn tương ứng.'
      }
    },
    {
      selector: '.bank-qpill',
      help: {
        title: 'Lọc nhanh 1 chạm theo nhóm câu hỏi',
        desc: 'Chuyển nhanh giữa Tất cả, Ngân hàng dùng chung, Chưa ra đề, Chưa gắn bài học hoặc các câu đã Đánh dấu sao.'
      }
    },
    {
      selector: '.btn-star-q',
      help: {
        title: 'Đánh dấu sao (⭐) câu hỏi hay / cần chú ý',
        desc: 'Gắn hoặc bỏ dấu sao để lưu nhanh các câu hỏi tiêu biểu vào mục "⭐ Đánh dấu" dùng cho việc ôn tập hoặc ra đề sau.'
      }
    },
    {
      selector: '.btn-add-exam-q',
      help: {
        title: 'Đưa nhanh câu này vào Đề đang soạn',
        desc: 'Tự động lắp câu hỏi này vào vị trí còn trống khớp Bài học / Mức độ / Dạng thức nhất trong Đề chính thức của hồ sơ đang mở.'
      }
    },
    {
      selector: '.btn-dup-q',
      help: {
        title: 'Nhân bản nhanh thành câu hỏi tương tự',
        desc: 'Sao chép câu này và mở ngay trình soạn thảo để thầy/cô sửa nhanh số liệu hoặc ngữ cảnh tạo thành câu mới giữ nguyên định dạng LaTeX/hình.'
      }
    },
    {
      selector: '.btn-slot-pick',
      help: {
        title: 'Đổi / Chọn câu hỏi khác cho vị trí này',
        desc: 'Mở danh sách các câu hỏi cùng Bài học – Dạng câu – Mức độ trong Ngân hàng để thầy/cô tự chọn câu ưng ý nhất thay vào vị trí này.'
      }
    },
    {
      selector: '.btn-slot-ai-fix',
      help: {
        title: 'AI tạo & thay câu khớp 100% Ma trận – Đặc tả',
        desc: 'Nhờ AI đề xuất ngay 1 câu mới khớp đúng Bài học, Mức độ nhận thức và YCCĐ của ô này, thay vào Đề và tự động cập nhật vào Ngân hàng câu hỏi.'
      }
    },
    {
      selector: '.btn-approve-q',
      help: {
        title: 'Duyệt Chuẩn Tổ / Chuyển về Bản nháp',
        desc: 'Quyền Tổ trưởng: bấm để phê duyệt câu hỏi đạt ✅ Chuẩn Tổ (dùng ra đề chính thức) hoặc chuyển lại 📝 Bản nháp.'
      }
    },
    {
      selector: '.btn-view-q',
      help: {
        title: 'Xem chi tiết & Lời giải câu hỏi',
        desc: 'Mở cửa sổ xem đầy đủ đề bài, hình vẽ, đáp án, lời giải chi tiết và lịch sử các kì thi đã dùng câu này.'
      }
    },
    {
      selector: '.btn-copy-q',
      help: {
        title: 'Sao chép nội dung câu hỏi',
        desc: 'Chép nhanh đề bài và các phương án vào bộ nhớ tạm để dán sang tài liệu khác.'
      }
    },
    {
      selector: '.btn-edit-q',
      help: {
        title: 'Chỉnh sửa câu hỏi',
        desc: 'Sửa đề bài, công thức LaTeX, phương án, đáp án, lời giải hoặc gán lại Bài học/Mức độ rồi tự động kiểm tra trùng và cập nhật vào Ngân hàng câu hỏi dùng chung.'
      }
    },
    {
      selector: '.btn-del-q',
      help: {
        title: 'Xóa câu hỏi khỏi Ngân hàng',
        desc: 'Xóa bỏ câu hỏi này khỏi kho cục bộ và Ngân hàng câu hỏi dùng chung (chỉ chủ sở hữu câu hỏi hoặc Quản trị viên mới có quyền xóa câu dùng chung).'
      }
    },
    {
      selector: '.btn-cp-load',
      help: {
        title: 'Mở hồ sơ Đám mây để kiểm tra / soạn tiếp',
        desc: 'Tải hồ sơ đề này vào không gian làm việc hiện tại để xem Ma trận, Đặc tả, Đề gốc hoặc tiếp tục chỉnh sửa.'
      }
    },
    {
      selector: '.btn-cp-approve',
      help: {
        title: 'Duyệt chốt in hồ sơ đề',
        desc: 'Quyền Tổ trưởng: xác nhận hồ sơ đề đạt chuẩn CV 7991, cho phép in ấn và lưu lịch sử duyệt trên Đám mây.'
      }
    },
    {
      selector: '.btn-cp-revise',
      help: {
        title: 'Ghi nhận xét / Yêu cầu giáo viên chỉnh sửa',
        desc: 'Quyền Tổ trưởng: gửi ghi chú góp ý cụ thể để giáo viên biết vị trí cần điều chỉnh trước khi duyệt lại.'
      }
    },
    {
      selector: '.btn-cp-delete',
      help: {
        title: 'Xóa hồ sơ trên Đám mây',
        desc: 'Gỡ bỏ bản lưu hồ sơ đề này khỏi Đám mây (bản lưu cục bộ trên máy cá nhân vẫn được giữ nguyên).'
      }
    },
    {
      selector: '.btn-cp-tab',
      help: {
        title: 'Lọc danh sách hồ sơ đề trên Đám mây',
        desc: 'Xem nhanh theo trạng thái: Tất cả, Chờ Tổ trưởng duyệt, Đã duyệt chốt in hoặc Cần chỉnh sửa.'
      }
    },
    {
      selector: '.btn-acc-adm-approve',
      help: {
        title: 'Mở khóa / Kích hoạt tài khoản & Lưu môn, khối',
        desc: 'Tích chọn khối dạy (THCS/THPT) và môn giảng dạy ở khung bên dưới rồi bấm để mở khóa hoặc kích hoạt lại tài khoản ngay lập tức.'
      }
    },
    {
      selector: '.btn-acc-adm-save-subj',
      help: {
        title: 'Lưu đổi môn dạy & khối THCS/THPT',
        desc: 'Lưu thay đổi khối dạy (THCS/THPT) và danh sách môn của giáo viên — hệ thống trên máy giáo viên sẽ tự đồng bộ phạm vi mới ngay lập tức.'
      }
    },
    {
      selector: '.admin-subj-picker',
      help: {
        title: 'Chọn khối dạy (THCS / THPT) & môn được soạn đề',
        desc: 'Admin có thể đổi khối dạy (THCS Lớp 6–9, THPT Lớp 10–12, hoặc cả 2) và đổi môn giảng dạy (1 môn, nhiều môn hoặc Tất cả 14 môn) cho từng giáo viên.'
      }
    },
    {
      selector: '.btn-acc-adm-reject',
      help: {
        title: 'Tạm khóa quyền truy cập tài khoản',
        desc: 'Khóa truy cập của tài khoản Gmail này kèm ghi chú lý do (người dùng sẽ không vào được web cho đến khi Admin mở khóa lại).'
      }
    },
    {
      selector: '.btn-acc-adm-delete',
      help: {
        title: 'Xóa tài khoản khỏi danh sách người dùng',
        desc: 'Xóa hồ sơ tài khoản Gmail này khỏi hệ thống (người dùng đang mở web sẽ bị đăng xuất/yêu cầu đăng ký lại).'
      }
    },
    {
      selector: '.btn-acc-adm-tab',
      help: {
        title: 'Lọc danh sách giáo viên theo trạng thái',
        desc: 'Chuyển nhanh giữa các nhóm: Tất cả, Đang hoạt động, Đã khóa hoặc Chưa đủ môn/khối.'
      }
    },
    {
      selector: '.topic-pill',
      help: {
        title: 'Lọc nhanh theo Chương / Chủ đề',
        desc: 'Bấm để hiển thị các bài học thuộc chương này trong danh sách chọn phạm vi kiểm tra.'
      }
    },
    {
      selector: '.lesson-chip',
      help: {
        title: 'Chọn / Bỏ chọn bài học vào phạm vi đề',
        desc: 'Bấm vào bài học để đưa vào hoặc bỏ khỏi Ma trận đề kiểm tra. Có thể chỉnh số tiết/trọng số ngay bên cạnh.'
      }
    },
    {
      selector: '.chip-qty-box',
      help: {
        title: 'Số tiết thực dạy của bài học',
        desc: 'Nhập số tiết thực dạy để hệ thống tính tỷ lệ phần trăm phân bổ điểm hợp lý theo phân phối chương trình.'
      }
    },
    {
      selector: '.cell-input',
      help: {
        title: 'Nhập số câu hỏi cho ô Ma trận',
        desc: 'Nhập số câu hỏi (0, 1, 2...) cho đúng Bài học, Dạng câu và Mức độ tại ô này. Tổng điểm và tỷ lệ % tự cập nhật ngay.'
      }
    },
    {
      selector: '.spec-code-tag',
      help: {
        title: 'Mã vị trí câu hỏi trong Đề gốc',
        desc: 'Ký hiệu đối chiếu giữa Bảng đặc tả và Đề gốc (ví dụ: C1, C2 = TN nhiều lựa chọn; ĐS1 = Đúng/Sai; TLN1 = Trả lời ngắn; TL1 = Tự luận).'
      }
    },
    {
      selector: '.stat-pill',
      help: {
        title: 'Chỉ số chuẩn hóa đề thi CV 7991',
        desc: 'Màu xanh là Tổng điểm đạt chuẩn 10,0 điểm; màu đỏ báo tổng điểm đang thừa hoặc thiếu so với 10,0 điểm (cần chỉnh lại ở Tab 2: Ma trận).'
      }
    }
  ];

  // ===== TRẠNG THÁI BẬT/TẮT GỢI Ý RÊ CHUỘT =====
  function isHoverHintsEnabled() {
    try {
      const st = ExamApp.Store && typeof ExamApp.Store.getState === 'function' ? ExamApp.Store.getState() : null;
      if (!st || !st.settings) return true;
      return st.settings.showHoverHints !== false;
    } catch (e) {
      return true;
    }
  }

  function setHoverHintsEnabled(enabled) {
    try {
      const st = ExamApp.Store && typeof ExamApp.Store.getState === 'function' ? ExamApp.Store.getState() : null;
      if (st) {
        st.settings = st.settings || {};
        st.settings.showHoverHints = Boolean(enabled);
        ExamApp.Store.save();
      }
    } catch (e) {}
    if (!enabled) hideTooltip();
  }

  // ===== ENGINE TOOLTIP NỔI KHI RÊ CHUỘT =====
  let tooltipEl = null;
  let showTimer = null;
  let activeTarget = null;
  let initialized = false;
  let lastPointerWasTouch = false;

  function ensureTooltipEl() {
    if (tooltipEl && document.body.contains(tooltipEl)) return tooltipEl;
    tooltipEl = document.getElementById('appHoverTooltip');
    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.id = 'appHoverTooltip';
      tooltipEl.className = 'app-hover-tooltip no-print';
      tooltipEl.setAttribute('role', 'tooltip');
      tooltipEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function stashNativeTitle(el) {
    if (!el || !el.getAttribute) return '';
    const existing = el.getAttribute('title');
    if (existing && existing.trim()) {
      el.dataset.origTitle = existing.trim();
      el.removeAttribute('title');
    }
    return el.dataset ? (el.dataset.origTitle || '') : '';
  }

  function resolveHelpForElement(startEl) {
    let el = startEl;
    let depth = 0;
    while (el && el !== document.body && el !== document.documentElement && depth < 6) {
      if (el.nodeType === 1) {
        if (el.id === 'appHoverTooltip') return null;

        // 1. Custom data-help attribute
        if (el.dataset && el.dataset.help) {
          stashNativeTitle(el);
          return {
            target: el,
            title: el.dataset.helpTitle || (el.textContent || '').trim().slice(0, 60) || 'Hướng dẫn',
            desc: el.dataset.help,
            tip: el.dataset.helpTip || ''
          };
        }

        // 2. Nav tab buttons
        const tabKey = el.getAttribute && el.getAttribute('data-tab');
        if (tabKey && el.classList && el.classList.contains('nav-btn') && HELP_BY_TAB[tabKey]) {
          stashNativeTitle(el);
          return Object.assign({ target: el }, HELP_BY_TAB[tabKey]);
        }

        // 3. Exact ID lookup
        if (el.id && HELP_BY_ID[el.id]) {
          stashNativeTitle(el);
          return Object.assign({ target: el }, HELP_BY_ID[el.id]);
        }

        // 4. Class matcher
        for (let i = 0; i < HELP_BY_CLASS.length; i++) {
          const item = HELP_BY_CLASS[i];
          if (el.matches && el.matches(item.selector)) {
            stashNativeTitle(el);
            return Object.assign({ target: el }, item.help);
          }
        }

        // 5. Fallback to native title on interactive elements
        const origTitle = stashNativeTitle(el);
        if (origTitle) {
          const labelTxt = (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim();
          const titleHead = labelTxt && labelTxt.length <= 48 && labelTxt !== origTitle ? labelTxt : 'Gợi ý sử dụng';
          return {
            target: el,
            title: titleHead,
            desc: origTitle,
            tip: ''
          };
        }
      }
      el = el.parentElement;
      depth++;
    }
    return null;
  }

  function positionTooltip(targetEl) {
    const tip = ensureTooltipEl();
    if (!targetEl || !tip) return;

    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const pad = 12;
    const gap = 10;

    const rect = targetEl.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const tw = tipRect.width || 280;
    const th = tipRect.height || 76;

    const targetCenterX = rect.left + rect.width / 2;
    let left = targetCenterX - tw / 2;
    if (left < pad) left = pad;
    if (left + tw > vw - pad) left = Math.max(pad, vw - pad - tw);

    let top = rect.bottom + gap;
    let placeAbove = false;
    if (top + th > vh - pad && rect.top - gap - th >= pad) {
      top = rect.top - gap - th;
      placeAbove = true;
    } else if (top + th > vh - pad) {
      top = Math.max(pad, vh - pad - th);
    }

    const arrowX = Math.max(16, Math.min(tw - 16, targetCenterX - left));
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    tip.style.setProperty('--arrow-x', `${Math.round(arrowX)}px`);
    tip.classList.toggle('is-above', placeAbove);
    tip.classList.toggle('is-below', !placeAbove);
  }

  function showTooltip(info) {
    if (!info || !info.target || !isHoverHintsEnabled()) return;
    if (!document.body.contains(info.target)) return;

    const tip = ensureTooltipEl();
    const esc = (ExamApp.MathRenderer && ExamApp.MathRenderer.escapeHtml)
      ? ExamApp.MathRenderer.escapeHtml
      : (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    tip.innerHTML = `
      <div class="tt-title">${esc(info.title || 'Gợi ý sử dụng')}</div>
      <div class="tt-desc">${esc(info.desc || '')}</div>
      ${info.tip ? `<div class="tt-tip">💡 ${esc(info.tip)}</div>` : ''}
    `;

    activeTarget = info.target;
    tip.setAttribute('aria-hidden', 'false');
    tip.classList.add('visible');
    positionTooltip(info.target);
  }

  function hideTooltip() {
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    activeTarget = null;
    if (tooltipEl) {
      tooltipEl.classList.remove('visible');
      tooltipEl.setAttribute('aria-hidden', 'true');
    }
  }

  function scheduleShow(target, immediate) {
    if (!isHoverHintsEnabled() || lastPointerWasTouch) return;
    const info = resolveHelpForElement(target);
    if (!info) {
      if (activeTarget) hideTooltip();
      return;
    }
    if (activeTarget === info.target && tooltipEl && tooltipEl.classList.contains('visible')) {
      return;
    }
    if (showTimer) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    if (immediate) {
      showTooltip(info);
    } else {
      showTimer = setTimeout(() => {
        showTimer = null;
        showTooltip(info);
      }, 140);
    }
  }

  function initHoverTooltips() {
    if (initialized) return;
    initialized = true;
    ensureTooltipEl();

    document.addEventListener('pointerdown', (e) => {
      lastPointerWasTouch = (e.pointerType === 'touch');
      hideTooltip();
    }, true);

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        lastPointerWasTouch = false;
      }
    }, { passive: true });

    document.addEventListener('mouseover', (e) => {
      if (lastPointerWasTouch) return;
      scheduleShow(e.target, false);
    }, true);

    document.addEventListener('mouseout', (e) => {
      if (!activeTarget && !showTimer) return;
      const related = e.relatedTarget;
      if (activeTarget && related && activeTarget.contains(related)) return;
      if (showTimer) {
        clearTimeout(showTimer);
        showTimer = null;
      }
      if (activeTarget && (!related || !activeTarget.contains(related))) {
        hideTooltip();
      }
    }, true);

    document.addEventListener('focusin', (e) => {
      if (lastPointerWasTouch) return;
      // Chỉ hiện khi dùng bàn phím tab hoặc người dùng focus vào nút/select
      if (e.target && (e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT')) {
        scheduleShow(e.target, false);
      }
    }, true);

    document.addEventListener('focusout', () => {
      hideTooltip();
    }, true);

    document.addEventListener('mousedown', hideTooltip, true);
    document.addEventListener('click', hideTooltip, true);
    document.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('resize', hideTooltip, { passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideTooltip();
    });
  }

  // ===== SỔ TAY HƯỚNG DẪN SỬ DỤNG TÍCH HỢP =====
  const GUIDE_SECTIONS = [
    {
      id: 'quickstart',
      label: '🚀 Bắt đầu nhanh',
      html: `
        <div class="guide-banner">
          <strong>Chào mừng thầy/cô đến với Hệ thống Soạn đề Kiểm tra Đa môn GDPT 2018 (CV 7991)</strong> — Trường PTDTNT tỉnh Tây Ninh (hỗ trợ đầy đủ 14 môn học THCS &amp; THPT).
          Mọi thao tác trên web đều có <strong>gợi ý nổi trực tiếp khi rê chuột tới từng nút/mục</strong>.
        </div>

        <div class="guide-step-grid">
          <div class="guide-step-card">
            <div class="guide-step-num">Bước 1</div>
            <h4>Đăng nhập Gmail &amp; Chọn môn, khối THCS/THPT</h4>
            <p>Khi mở web tại địa chỉ <code>nguyentridtnt.github.io/soan-de-toan-tin-ptdtnt</code>, bấm <strong>Đăng nhập bằng tài khoản Gmail</strong>, tích chọn <strong>Khối dạy (THCS 6–9 / THPT 10–12)</strong> và <strong>Môn giảng dạy</strong> rồi bấm xác nhận để <strong>vào sử dụng ngay lập tức</strong> (không cần chờ duyệt). Quản trị viên (<code>Nguyentridtnt01@gmail.com</code>) vẫn nắm danh sách và có thể hỗ trợ đổi khối dạy, đổi môn dạy, khóa hoặc xóa tài khoản khi cần.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Bước 2</div>
            <h4>Nhập 1 API Key AI dùng chung</h4>
            <p>Vào tab đầu tiên <strong>⚙️ Tài khoản &amp; Cài đặt</strong> → dán 1 khóa AI (khuyên dùng <strong>Google Gemini miễn phí</strong> tại <code>aistudio.google.com/apikey</code>) → bấm <strong>Lưu API Key</strong>. Chỉ nhập 1 lần, dùng cho toàn bộ tính năng AI &amp; đọc OCR PDF ở tất cả các tab.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Bước 3</div>
            <h4>Chọn hoặc Tạo Hồ sơ đề kiểm tra</h4>
            <p>Ở thanh menu bên trái, mục <strong>Hồ sơ đề đang soạn</strong> cho phép chọn đề có sẵn hoặc bấm <strong>+ Tạo mới</strong> đúng môn học và khối THCS/THPT đã chọn. Mọi thay đổi được tự động lưu ngay trên trình duyệt.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Mẹo hay</div>
            <h4>Hỗ trợ chạy Ngoại tuyến &amp; Điện thoại</h4>
            <p>Có thể mở file <code>Mo_Ung_Dung.bat</code> trên máy tính để soạn đề không cần mạng. Trên điện thoại/máy tính bảng, bấm nút <strong>☰</strong> ở góc trên trái để mở thanh điều hướng mượt mà.</p>
          </div>
        </div>

        <div class="guide-quick-actions">
          <button type="button" class="btn btn-primary btn-sm" data-guide-jump="account">⚙️ Mở Tab Tài khoản &amp; Cài đặt</button>
          <button type="button" class="btn btn-outline btn-sm" data-guide-jump="setup">1. Bắt đầu soạn đề từ Bước 1</button>
        </div>
      `
    },
    {
      id: 'workflow',
      label: '📝 Quy trình 6 bước CV 7991',
      html: `
        <p class="guide-intro">Hệ thống thiết kế theo đúng trình tự Công văn 7991/BGDĐT-GDTrH giúp đồng bộ 100% giữa <strong>Ma trận ↔ Bảng đặc tả ↔ Đề gốc ↔ Các mã đề ↔ Đáp án</strong>:</p>
        <ol class="guide-flow-list">
          <li>
            <strong>Tab 1 – Thiết lập &amp; Thang điểm:</strong>
            Chọn Môn, Khối lớp, Kì kiểm tra, bộ SGK thống nhất, tích chọn các <em>Bài học</em> thuộc phạm vi kiểm tra và bấm <strong>Áp dụng mẫu chuẩn CV 7991</strong> (tự cân tỷ lệ 40% Biết – 30% Hiểu – 30% Vận dụng và 4 dạng câu: TN 4 chọn, Đúng/Sai, Trả lời ngắn, Tự luận).
          </li>
          <li>
            <strong>Tab 2 – Phụ lục I: Ma trận:</strong>
            Bấm <strong>Tự động phân bổ</strong> (hoặc dùng <strong>AI gợi ý</strong>) rồi tinh chỉnh số câu trực tiếp trên từng ô. Thanh trên cùng luôn báo màu xanh khi <strong>Tổng điểm = 10,0</strong>.
          </li>
          <li>
            <strong>Tab 3 – Phụ lục II: Bảng đặc tả:</strong>
            Bấm <strong>Tự động điền toàn bộ YCCĐ chuẩn</strong> để điền Yêu cầu cần đạt đúng chương trình GDPT 2018. Có thể mở <em>Sổ tay YCCĐ</em> để tra cứu hoặc sửa trực tiếp nội dung YCCĐ.
          </li>
          <li>
            <strong>Tab 4 – Đề gốc &amp; Trộn mã đề:</strong>
            <ul>
              <li>Bấm <strong>Bốc tự động từ Ngân hàng</strong> (nên bật tích <em>Chỉ bốc câu ✅ Chuẩn Tổ</em> và <em>Tránh lặp 12 tháng</em>) hoặc <strong>Bốc tự động cả Đề chính thức &amp; Dự phòng</strong>.</li>
              <li>Vị trí nào Ngân hàng chưa đủ câu, bấm <strong>AI sinh bổ sung lỗ hổng</strong> hoặc dùng <strong>AI tạo Đề dự phòng tương đương</strong>.</li>
              <li>Chạy <strong>Rà soát câu trùng &amp; AI đề xuất thay thế</strong> (khi thay câu mới, Ma trận &amp; Đặc tả tự đồng bộ theo) và <strong>AI chuẩn hóa công thức LaTeX</strong>.</li>
              <li>Nhập số mã đề (ví dụ 4 mã: 101–104) → bấm <strong>Trộn sinh các mã đề</strong> → xem trước chuẩn khổ giấy A4.</li>
              <li>Bấm <strong>📤 Gửi Tổ trưởng duyệt</strong> khi hoàn tất, và bấm <strong>🔒 Chốt đề đã thi</strong> sau kì thi để chống lặp trong 12 tháng tới.</li>
            </ul>
          </li>
          <li>
            <strong>Tab 5 – Xuất Word / Excel &amp; Ôn tập:</strong>
            Tải Trọn bộ Hồ sơ Word (.docx), Excel chấm thi, Phiếu tô 2025, Đề Online tự chấm hoặc phân tích phổ điểm sau khi chấm bài.
          </li>
          <li>
            <strong>Tab 6 – Ngân hàng câu hỏi:</strong>
            Nơi quản lý, bổ sung đề PDF/Word, kiểm tra độ phủ và rà soát kho câu hỏi dùng chung của cả Tổ.
          </li>
        </ol>
        <div class="guide-quick-actions">
          <button type="button" class="btn btn-primary btn-sm" data-guide-jump="matrix">2. Mở Phụ lục I: Ma trận</button>
          <button type="button" class="btn btn-soft btn-sm" data-guide-jump="exam">4. Mở Đề gốc &amp; Trộn mã đề</button>
        </div>
      `
    },
    {
      id: 'bank',
      label: '📚 Ngân hàng & AI',
      html: `
        <div class="guide-step-grid">
          <div class="guide-step-card">
            <div class="guide-step-num">Kéo – Thả &amp; Kho 50.000 câu</div>
            <h4>Nạp đề PDF / Word &amp; Kéo từ Google Drive</h4>
            <p>Tại <strong>Tab 6: Ngân hàng câu hỏi</strong>, kéo-thả 1 hoặc nhiều file PDF/Word/TeX để tự tách câu hỏi, chuẩn hóa công thức SGK, hoặc bấm <strong>Kho Drive → Kéo &amp; Gộp 1 chạm</strong>. Kho dùng chung tự động phân trang đọc mượt tới <strong>50.000 câu hỏi</strong> (Delta Sync bằng IndexedDB).</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Chuẩn hóa 4 bước</div>
            <h4>Trung tâm chuẩn hóa Ngân hàng (Trùng · Phân loại · SGK)</h4>
            <p>Mở <strong>🧰 Chuẩn hóa 4 bước</strong> trên Tab 6 để lần lượt: (1) <strong>Xóa bản dư trùng 100%</strong> (luôn chừa lại 1 câu gốc chuẩn nhất/cụm), (2) <strong>AI kiểm dò &amp; phân loại theo từng môn</strong> (SGK KNTT + Internet), (3) <strong>AI rà soát &amp; chỉnh chuẩn SGK toàn ngân hàng</strong> tự lưu từng lô, (4) <strong>Đồng bộ Web + Drive</strong>.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Soạn &amp; Tự giải</div>
            <h4>AI tự giải bài &amp; Thùng rác khôi phục</h4>
            <p>Khi soạn hoặc sửa câu hỏi, bấm <strong>🧠 AI tự giải bài</strong> để AI tự viết lời giải chi tiết chuẩn SGK, điền đáp án/biểu điểm và vẽ Bảng biến thiên/Đồ thị SVG. Câu hỏi lỡ xóa cục bộ được giữ trong <strong>🗑️ Thùng rác</strong> (150 câu) để khôi phục 1 chạm.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Kiểm duyệt &amp; Độ phủ</div>
            <h4>Cổng kiểm duyệt chặt &amp; Bản đồ độ phủ</h4>
            <p>Mọi câu hỏi trước khi đẩy lên <strong>Ngân hàng dùng chung</strong> (không cần chờ duyệt) đều tự qua cổng lọc trùng, phân loại và kiểm tra đúng/sai (câu sai cấu trúc hoặc trùng sẽ tự xóa). Bấm <strong>🗺️ Bản đồ độ phủ</strong> để phát hiện bài thiếu câu hỏi và gửi phân công lên Zalo.</p>
          </div>
        </div>
        <div class="guide-quick-actions">
          <button type="button" class="btn btn-primary btn-sm" data-guide-jump="bank">6. Mở Ngân hàng câu hỏi</button>
        </div>
      `
    },
    {
      id: 'export',
      label: '🖨️ Xuất bản & Phụ đạo',
      html: `
        <div class="guide-step-grid">
          <div class="guide-step-card">
            <div class="guide-step-num">Hồ sơ in ấn</div>
            <h4>Word OMML &amp; Excel chấm thi</h4>
            <p>Xuất file <code>.docx</code> chuẩn công thức <strong>OMML (Equation Word)</strong> chỉnh sửa trực tiếp không lỗi font. Chọn <strong>Tải trọn bộ Hồ sơ</strong> để gộp đủ Ma trận + Đặc tả + Đề + Đáp án, và xuất <strong>Excel (.xlsx)</strong> nhập phần mềm chấm phiếu.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Mẫu Bộ GD&amp;ĐT</div>
            <h4>Phiếu tô Trắc nghiệm chuẩn 2025</h4>
            <p>Tự động vẽ Phiếu tô khổ A4 đủ 3 phần: Phần I (A–D), Phần II (Đúng/Sai 4 ý a–d), Phần III (tô số âm/thập phân Trả lời ngắn), kèm ô SBD &amp; Mã đề khớp đúng số câu của đề đang soạn.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Ôn tập chuẩn Ma trận</div>
            <h4>Xuất Đề cương ôn tập cho học sinh</h4>
            <p>Tự động dựng <strong>Đề cương ôn tập</strong> có <strong>số lượng &amp; cấu trúc câu hỏi tương tự đề kiểm tra</strong> (mặc định chọn câu tương tự từ Ngân hàng, tránh trùng Đề Chính thức để không lộ đề), gồm Tóm tắt kiến thức trọng tâm (YCCĐ) + Bộ câu hỏi ôn tập + Đáp án/Lời giải. Hỗ trợ xuất <strong>Word (.docx)</strong>, <strong>Bản học sinh tự luyện (.html)</strong> và <strong>In / PDF A4</strong>.</p>
          </div>
          <div class="guide-step-card">
            <div class="guide-step-num">Sau kiểm tra</div>
            <h4>Phân tích phổ điểm → Phiếu phụ đạo</h4>
            <p>Dán danh sách điểm lớp hoặc tải file CSV kết quả ở cuối Tab 5 → bấm <strong>Phân tích phổ điểm</strong> để xem thống kê và tự động sinh <strong>Phiếu phụ đạo</strong> (Word <code>.docx</code> hoặc HTML tự chấm) tập trung vào đúng bài học lớp yếu nhất.</p>
          </div>
        </div>
        <div class="guide-quick-actions">
          <button type="button" class="btn btn-primary btn-sm" data-guide-jump="export">5. Mở Tab Xuất Word / Excel &amp; Ôn tập</button>
        </div>
      `
    },
    {
      id: 'admin',
      label: '👑 Dành cho Tổ trưởng',
      html: `
        <div class="guide-banner" style="background:#eff6ff;border-color:#93c5fd;color:#1e3a8a;">
          Tài khoản Quản trị viên duy nhất: <code>Nguyentridtnt01@gmail.com</code> — đăng nhập thẳng tất cả 14 môn (THCS &amp; THPT), theo dõi danh sách người dùng, đổi khối/môn dạy, khóa/xóa tài khoản và duyệt hồ sơ đề thi.
        </div>
        <ol class="guide-flow-list">
          <li>
            <strong>Quản lí, Đổi khối dạy / Môn dạy &amp; Xóa tài khoản Gmail:</strong>
            Mở <strong>⚙️ Tab Tài khoản &amp; Cài đặt</strong> → mục <em>Quản trị người dùng</em>. Giáo viên tự chọn khối THCS/THPT &amp; môn để sử dụng ngay; Admin thấy toàn bộ danh sách và có quyền tích đổi khối/môn rồi bấm <strong>💾 Lưu môn &amp; khối</strong>, <strong>🚫 Khóa tài khoản</strong> hoặc <strong>🗑️ Xóa</strong>.
          </li>
          <li>
            <strong>Duyệt Hồ sơ đề Tổ chuyên môn trực tuyến:</strong>
            Trong mục <em>☁️ Hồ sơ đề trên Đám mây &amp; Duyệt Tổ chuyên môn</em>, bấm <strong>📂 Mở kiểm tra</strong> để xem trực tiếp Ma trận – Đặc tả – Đề gốc giáo viên gửi lên, sau đó bấm <strong>✅ Duyệt chốt in</strong> hoặc <strong>✏️ Nhận xét / Yêu cầu sửa</strong> gửi phản hồi ngay về máy giáo viên.
          </li>
          <li>
            <strong>Quản trị Ngân hàng câu hỏi dùng chung:</strong>
            Câu hỏi giáo viên cập nhật ở <strong>Tab 6</strong> sẽ tự động vào kho dùng chung của môn tương ứng (không cần chờ duyệt). Admin vẫn có quyền chỉnh sửa, rà soát trùng lặp hoặc xóa các câu chưa đạt chuẩn ở bất kì môn nào.
          </li>
          <li>
            <strong>Phân công bổ sung ngân hàng:</strong>
            Mở <strong>🗺️ Bản đồ độ phủ</strong> tại Tab 6 để xem các bài còn đỏ/vàng theo từng khối lớp và bấm <strong>Sao chép báo cáo Zalo</strong> gửi trực tiếp vào nhóm Tổ chuyên môn.
          </li>
        </ol>
        <div class="guide-quick-actions">
          <button type="button" class="btn btn-primary btn-sm" data-guide-jump="account">⚙️ Mở khu Quản trị Tổ trưởng</button>
        </div>
      `
    }
  ];

  function openUserGuideModal(initialSection) {
    hideTooltip();
    const activeSec = GUIDE_SECTIONS.some(s => s.id === initialSection) ? initialSection : 'quickstart';
    const hintsOn = isHoverHintsEnabled();

    const tabsHtml = GUIDE_SECTIONS.map(s => `
      <button type="button" class="guide-tab-btn ${s.id === activeSec ? 'active' : ''}" data-guide-sec="${s.id}">
        ${s.label}
      </button>
    `).join('');

    const panelsHtml = GUIDE_SECTIONS.map(s => `
      <div class="guide-section ${s.id === activeSec ? 'active' : ''}" data-guide-panel="${s.id}">
        ${s.html}
      </div>
    `).join('');

    const bodyHtml = `
      <div class="guide-modal-wrap">
        <div class="guide-tabs" role="tablist">${tabsHtml}</div>
        <div class="guide-panels">${panelsHtml}</div>
      </div>
    `;

    const footerHtml = `
      <label class="guide-hint-toggle" for="chkGuideHoverHints">
        <input type="checkbox" id="chkGuideHoverHints" ${hintsOn ? 'checked' : ''}>
        <span>💡 Bật gợi ý hướng dẫn khi rê chuột qua từng mục</span>
      </label>
      <button type="button" class="btn btn-primary btn-sm" id="btnCloseUserGuide">Đã hiểu · Đóng</button>
    `;

    ExamApp.App.openModal('📘 Hướng dẫn sử dụng Hệ thống Soạn đề CV 7991', bodyHtml, footerHtml, (modal) => {
      const box = modal.querySelector('.modal-box');
      if (box) box.classList.add('modal-wide');

      modal.querySelectorAll('.guide-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetId = btn.getAttribute('data-guide-sec');
          modal.querySelectorAll('.guide-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
          modal.querySelectorAll('.guide-section').forEach(p => {
            p.classList.toggle('active', p.getAttribute('data-guide-panel') === targetId);
          });
          const modalBody = modal.querySelector('.modal-body');
          if (modalBody) modalBody.scrollTop = 0;
        });
      });

      modal.querySelectorAll('[data-guide-jump]').forEach(btn => {
        btn.addEventListener('click', () => {
          const tab = btn.getAttribute('data-guide-jump');
          if (box) box.classList.remove('modal-wide');
          ExamApp.App.closeModal();
          if (tab && ExamApp.App && typeof ExamApp.App.switchTab === 'function') {
            ExamApp.App.switchTab(tab);
          }
        });
      });

      const chkHints = modal.querySelector('#chkGuideHoverHints');
      if (chkHints) {
        chkHints.addEventListener('change', () => {
          setHoverHintsEnabled(chkHints.checked);
          const accChk = document.getElementById('chkAccHoverHints');
          if (accChk) accChk.checked = chkHints.checked;
          ExamApp.App.showToast(
            chkHints.checked
              ? 'Đã bật gợi ý hướng dẫn khi rê chuột qua từng mục.'
              : 'Đã tạm tắt gợi ý khi rê chuột (có thể bật lại trong Hướng dẫn hoặc Tài khoản).',
            'info'
          );
        });
      }

      const closeBtn = modal.querySelector('#btnCloseUserGuide');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          if (box) box.classList.remove('modal-wide');
          ExamApp.App.closeModal();
        });
      }
    });
  }

  ExamApp.UI.Help = {
    initHoverTooltips,
    openUserGuideModal,
    isHoverHintsEnabled,
    setHoverHintsEnabled,
    hideTooltip,
    resolveHelpForElement,
    HELP_BY_TAB,
    HELP_BY_ID
  };
})();
