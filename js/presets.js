window.ExamApp = window.ExamApp || {};

(function () {
  const DEFAULT_ORG = {
    department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH',
    school: 'TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH',
    group: 'TỔ TOÁN – TIN',
    referenceDoc: 'Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 và Công văn số 471/SGDĐT-GDPT ngày 22/8/2025 của Sở GD&ĐT Tây Ninh',
    schoolYear: '2026-2027'
  };

  // Các cấu trúc thang điểm chuẩn theo CV 7991 & tập huấn Sở GD&ĐT Tây Ninh
  const PRESETS = {
    THPT_7_3: {
      id: 'THPT_7_3',
      name: 'Toán THPT Lớp 10-11 (7đ TN – 3đ TL, chuẩn CV 7991 & CV 471)',
      description: '12 câu NLC (3,0đ) + 2 câu Đúng-Sai = 8 ý (2,0đ) + 4 câu Trả lời ngắn (2,0đ) + Tự luận (3,0đ). Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
      tfScoringMode: 'tnthpt_2026',
      targets: { mcqCount: 12, tfCount: 2, shortCount: 4, essayCount: 3 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    THPT12_100TN: {
      id: 'THPT12_100TN',
      name: 'Toán Lớp 12 THPT (100% Trắc nghiệm, chuẩn CV 471 Tây Ninh)',
      description: '12 câu NLC (3,0đ) + 4 câu Đúng-Sai = 16 ý (4,0đ) + 6 câu Trả lời ngắn (3,0đ) + 0đ Tự luận. Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 0 },
      tfScoringMode: 'tnthpt_2026',
      targets: { mcqCount: 12, tfCount: 4, shortCount: 6, essayCount: 0 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    THPT_8_2: {
      id: 'THPT_8_2',
      name: 'Toán THPT GK2 (8đ TN – 2đ TL, mẫu THPT Tây Ninh)',
      description: '16 câu NLC (4,0đ) + 2 câu Đúng-Sai = 8 ý (2,0đ) + 4 câu Trả lời ngắn (2,0đ) + Tự luận (2,0đ). Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
      tfScoringMode: 'tnthpt_2026',
      targets: { mcqCount: 16, tfCount: 2, shortCount: 4, essayCount: 2 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    THCS_7_3: {
      id: 'THCS_7_3',
      name: 'Toán / Tin THCS Lớp 6-9 (7đ TN – 3đ TL, chuẩn CV 7991)',
      description: '12 câu NLC (3,0đ) + 2 câu Đúng-Sai = 8 ý (2,0đ) + 4 câu Trả lời ngắn (2,0đ) + Tự luận (3,0đ). Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
      tfScoringMode: 'per_item',
      targets: { mcqCount: 12, tfCount: 2, shortCount: 4, essayCount: 3 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    TIN_THPT_100TN: {
      id: 'TIN_THPT_100TN',
      name: 'Tin học THPT định hướng ICT (100% TN, chuẩn CV 7991)',
      description: '24 câu NLC (6,0đ) + 4 câu Đúng-Sai = 16 ý (4,0đ: gồm 2 câu Phần chung + 2 câu Định hướng ICT). Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 0 },
      tfScoringMode: 'tnthpt_2026',
      targets: { mcqCount: 24, tfCount: 4, shortCount: 0, essayCount: 0 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    CUSTOM: {
      id: 'CUSTOM',
      name: 'Tùy chỉnh linh hoạt (Tự nhập số câu & điểm từng phần)',
      description: 'Cho phép giáo viên tự chọn số câu và số điểm mỗi câu cho cả 4 phần phù hợp đề xuất của Tổ Toán - Tin.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
      tfScoringMode: 'tnthpt_2026',
      targets: { mcqCount: 12, tfCount: 2, shortCount: 4, essayCount: 3 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    }
  };

  // Năng lực đặc thù theo Nhan_biet_nang_luc.docx (Toán) & Thông tư 32/2018 (Tin học)
  const COMPETENCIES = {
    math: [
      {
        code: 'TD',
        name: 'Tư duy và lập luận toán học',
        shortNote: 'So sánh, phân tích, tổng hợp, khái quát hóa, chỉ ra chứng cứ/lí lẽ, giải thích cách giải quyết.',
        indicators: [
          'TD1: Thực hiện được các thao tác tư duy (so sánh, phân tích, tổng hợp, đặc biệt hóa, khái quát hóa, quy nạp, diễn dịch).',
          'TD2: Chỉ ra được chứng cứ, lí lẽ và biết lập luận hợp lí trước khi kết luận.',
          'TD3: Giải thích hoặc điều chỉnh được cách thức giải quyết vấn đề về phương diện toán học.'
        ]
      },
      {
        code: 'GQ',
        name: 'Giải quyết vấn đề toán học',
        shortNote: 'Nhận biết vấn đề, lựa chọn giải pháp, vận dụng kiến thức/thuật toán giải quyết và đánh giá.',
        indicators: [
          'GQ1: Nhận biết, phát hiện được vấn đề cần giải quyết bằng toán học.',
          'GQ2: Lựa chọn, đề xuất được cách thức, giải pháp giải quyết vấn đề.',
          'GQ3: Sử dụng được các kiến thức, kĩ năng toán học tương thích để giải quyết vấn đề.',
          'GQ4: Đánh giá được giải pháp đề ra và khái quát hóa cho vấn đề tương tự.'
        ]
      },
      {
        code: 'MH',
        name: 'Mô hình hóa toán học',
        shortNote: 'Chuyển bài toán thực tiễn sang mô hình toán học (PT, hàm số, hình vẽ, bảng) và giải thích kết quả thực tế.',
        indicators: [
          'MH1: Xác định được mô hình toán học (công thức, phương trình, bảng biểu, đồ thị...) cho tình huống thực tiễn.',
          'MH2: Giải quyết được những vấn đề toán học trong mô hình được thiết lập.',
          'MH3: Thể hiện và đánh giá được lời giải trong ngữ cảnh thực tế.'
        ]
      },
      {
        code: 'GT',
        name: 'Giao tiếp toán học',
        shortNote: 'Đọc hiểu, trình bày, sử dụng hiệu quả ngôn ngữ, kí hiệu, đồ thị, bảng biểu toán học.',
        indicators: [
          'GT1: Nghe hiểu, đọc hiểu và ghi chép thông tin toán học.',
          'GT2: Trình bày, diễn đạt nội dung, ý tưởng toán học.',
          'GT3: Sử dụng hiệu quả ngôn ngữ toán học (kí hiệu, biểu đồ, đồ thị) kết hợp ngôn ngữ thông thường.'
        ]
      },
      {
        code: 'CC',
        name: 'Sử dụng công cụ, phương tiện học toán',
        shortNote: 'Sử dụng máy tính cầm tay, thước, compa, phần mềm toán học (GeoGebra...).',
        indicators: [
          'CC1: Nhận biết tên gọi, tác dụng của công cụ, phương tiện học toán.',
          'CC2: Sử dụng máy tính cầm tay và phương tiện công nghệ giải quyết vấn đề toán học.'
        ]
      }
    ],
    it: [
      {
        code: 'NLa',
        name: 'Sử dụng và quản lí các phương tiện công nghệ thông tin và truyền thông',
        shortNote: 'Nhận biết phần cứng, hệ điều hành, phần mềm, thiết bị số và thao tác khai thác đúng chuẩn.',
        indicators: [
          'Nhận diện chức năng thiết bị số, hệ điều hành, phần mềm ứng dụng và phần mềm nguồn mở.',
          'Thực hiện đúng quy trình quản lí tệp, bảo trì, kết nối và sử dụng phần mềm.'
        ]
      },
      {
        code: 'NLb',
        name: 'Ứng xử phù hợp trong môi trường số',
        shortNote: 'Tuân thủ đạo đức, pháp luật, bản quyền, an toàn thông tin và giao tiếp nhân văn trên mạng.',
        indicators: [
          'Nhận biết và phòng tránh rủi ro an toàn thông tin, lừa đảo trên mạng.',
          'Thực hiện ứng xử có văn hóa, tôn trọng bản quyền và pháp luật trong không gian số.'
        ]
      },
      {
        code: 'NLc',
        name: 'Giải quyết vấn đề với sự hỗ trợ của công nghệ thông tin và truyền thông',
        shortNote: 'Phân tích bài toán, xây dựng thuật toán, viết chương trình, thiết kế CSDL, tạo trang web.',
        indicators: [
          'Thiết kế thuật toán, viết/đọc hiểu mã nguồn (Scratch, Python, SQL, HTML/CSS).',
          'Tổ chức dữ liệu, truy vấn CSDL hoặc thiết kế sản phẩm số giải quyết bài toán thực tiễn.'
        ]
      },
      {
        code: 'NLd',
        name: 'Ứng dụng công nghệ thông tin và truyền thông trong học và tự học',
        shortNote: 'Khai thác công cụ số, AI, phần mềm đồ họa/đa phương tiện phục vụ học tập và sản phẩm số.',
        indicators: [
          'Sử dụng công cụ tìm kiếm, phần mềm trình chiếu, bảng tính, đồ họa, tạo trang web phục vụ học tập.'
        ]
      },
      {
        code: 'NLe',
        name: 'Hợp tác trong môi trường số',
        shortNote: 'Chia sẻ tài nguyên, làm việc nhóm qua nền tảng số, điện toán đám mây.',
        indicators: [
          'Sử dụng dịch vụ đám mây, công cụ cộng tác trực tuyến an toàn và hiệu quả.'
        ]
      }
    ]
  };

  // Bảng động từ mô tả mức độ tư duy (từ Nhan_biet_nang_luc.docx)
  const THINKING_VERBS = [
    {
      level: 'Biết',
      meaning: 'Nhận biết và nhớ lại các thông tin đã được tiếp nhận trước đó.',
      verbs: 'Đọc, đếm, viết, nêu, liệt kê, nhận dạng, nhận biết, phát biểu, chỉ ra, xác định được (dạng cơ bản).',
      avoid: 'Không dùng cụm từ mơ hồ như "nắm được", "hiểu rõ".'
    },
    {
      level: 'Hiểu',
      meaning: 'Hiểu được ý nghĩa của thông tin, diễn đạt hoặc giải thích được theo cấu trúc đã học.',
      verbs: 'Mô tả, giải thích, thể hiện, sắp xếp, tính toán đơn giản, thiết lập được (trường hợp chuẩn), so sánh, chuyển đổi.',
      avoid: 'Tránh đẩy bài toán quá nhiều bước phức tạp vào mức Hiểu.'
    },
    {
      level: 'Vận dụng',
      meaning: 'Vận dụng thông tin đã biết vào tình huống, điều kiện mới hoặc giải quyết vấn đề thực tiễn.',
      verbs: 'Tính (tổng hợp), vẽ, thực hiện, sử dụng, vận dụng, lí giải, chứng minh, thiết kế, giải quyết (bài toán thực tiễn/liên môn).',
      avoid: 'Lưu ý: Khung CV 7991 chỉ sử dụng 3 mức Biết – Hiểu – Vận dụng, KHÔNG tách mức Vận dụng cao.'
    }
  ];

  // Chế độ tính điểm Phần II (Đúng - Sai)
  const TF_SCORING_MODES = {
    per_item: {
      id: 'per_item',
      name: 'Mỗi ý đúng 0,25 điểm (tính độc lập từng ý)',
      examNote: 'Mỗi ý trả lời đúng thí sinh được 0,25 điểm (tối đa 1,0 điểm/câu).',
      keyRule: 'Mỗi câu hỏi phần Đúng/Sai gồm 04 ý (a, b, c, d): trả lời đúng mỗi ý được 0,25 điểm; đúng cả 04 ý được 1,00 điểm.',
      matrixNote: 'Cách tính điểm Phần Đúng – Sai: Mỗi ý trả lời đúng được 0,25 điểm.'
    },
    tnthpt_2026: {
      id: 'tnthpt_2026',
      name: 'Theo cấu trúc Đề thi Tốt nghiệp THPT 2026 (0,1 – 0,25 – 0,5 – 1,0đ)',
      examNote: 'Điểm tối đa của 01 câu hỏi là 1,0 điểm: đúng 01 ý được 0,1 điểm; đúng 02 ý được 0,25 điểm; đúng 03 ý được 0,50 điểm; đúng cả 04 ý được 1,00 điểm.',
      keyRule: 'Tính điểm lũy tiến theo cấu trúc Đề thi Tốt nghiệp THPT 2026: trong mỗi câu gồm 04 ý (a, b, c, d), trả lời đúng 01 ý được 0,10 điểm; đúng 02 ý được 0,25 điểm; đúng 03 ý được 0,50 điểm; đúng cả 04 ý được 1,00 điểm.',
      matrixNote: 'Cách tính điểm Phần Đúng – Sai: Áp dụng thang lũy tiến theo cấu trúc Đề thi Tốt nghiệp THPT 2026 (đúng 1 ý: 0,1đ; 2 ý: 0,25đ; 3 ý: 0,5đ; 4 ý: 1,0đ; quy đổi 0,25đ/ý để thống kê phân bổ ma trận).'
    }
  };

  function getTfScoringMode(modeId) {
    return TF_SCORING_MODES[modeId] || TF_SCORING_MODES.tnthpt_2026;
  }

  function getTfScoringText(meta) {
    const m = meta || {};
    const mode = getTfScoringMode(m.tfScoringMode);
    if (mode.id === 'per_item') {
      const wTf = (m.weights && Number(m.weights.tf) > 0) ? Number(m.weights.tf) : 0.25;
      if (Math.abs(wTf - 0.25) > 0.001) {
        const fmt = (v) => String(Math.round((v + Number.EPSILON) * 100) / 100).replace('.', ',');
        const perQ = fmt(wTf * 4);
        const perI = fmt(wTf);
        return {
          id: 'per_item',
          name: mode.name,
          examNote: `Mỗi ý trả lời đúng thí sinh được ${perI} điểm (tối đa ${perQ} điểm/câu).`,
          keyRule: `Mỗi câu hỏi phần Đúng/Sai gồm 04 ý (a, b, c, d): trả lời đúng mỗi ý được ${perI} điểm; đúng cả 04 ý được ${perQ} điểm.`,
          matrixNote: `Cách tính điểm Phần Đúng – Sai: Mỗi ý trả lời đúng được ${perI} điểm.`
        };
      }
    }
    return mode;
  }

  // Các chuẩn xuất bảng đáp án Excel (.xlsx)
  const EXCEL_FORMATS = [
    {
      id: 'tnmaker',
      name: 'TNMaker (Chấm phiếu & tạo mã QR qr-code.tnmaker.net)',
      note: '1 sheet duy nhất: cột A là "Câu \\ Mã đề" (đánh số 1..N liên tục), mỗi mã đề 1 cột; Đúng/Sai viết liền 4 chữ Đ/S (VD: ĐĐSS).'
    },
    {
      id: 'qm',
      name: 'QM Chấm thi 2025 (chamthi.com)',
      note: 'Cấu trúc hàng theo mã đề ("Đề\\Câu"): 40 cột Phần I (A-D), 32 cột Phần II (1a..8d dùng kí tự D/S không dấu), các cột Phần III.'
    },
    {
      id: 'testpro',
      name: 'TestPro (Bảng đối chiếu câu – dạng – mã đề)',
      note: 'Cột Câu, Phần, Dạng câu hỏi, các cột Mã đề (Phần II định dạng Đ,S,Đ,S), và cột Điểm.'
    },
    {
      id: 'azota',
      name: 'Azota Offline (Nhập đáp án theo mã đề)',
      note: 'Liệt kê Mã đề, Phần, Câu, Đáp án (Phần II định dạng Đ,S,Đ,S) và Điểm.'
    },
    {
      id: 'summary',
      name: 'Tổng hợp chuẩn Tổ Toán – Tin',
      note: 'Bảng tổng hợp đầy đủ tiêu đề Trường PTDTNT Tây Ninh, đối chiếu tất cả mã đề (a)Đ b)S c)Đ d)S).'
    },
    {
      id: 'all',
      name: 'Tất cả đáp án (5 file Excel các phần mềm + Word Đáp án – .zip)',
      note: 'Xuất trọn gói 5 file Excel (TNMaker, QM 2025, TestPro, Azota, Tổng hợp) kèm file Word Đáp án mẫu Trường trong 1 file .zip.'
    }
  ];

  // Thang điểm lũy tiến mặc định cho câu Trắc nghiệm Đúng - Sai (Bộ GD&ĐT)
  const TF_SCORING_RULE = TF_SCORING_MODES.tnthpt_2026.keyRule;

  // Hệ thống văn bản pháp lí chuẩn Chương trình GDPT 2018 phục vụ kiểm định & đối chiếu
  const CT2018_LEGAL_DOCS = [
    {
      code: 'TT 32/2018/TT-BGDĐT',
      date: '26/12/2018',
      title: 'Ban hành Chương trình giáo dục phổ thông (Chương trình tổng thể, môn Toán và môn Tin học)',
      scope: 'Khung nội dung kiến thức, YCCĐ theo lớp 6–12 và hệ thống 5 năng lực đặc thù môn Toán (TD, MH, GQ, GT, CC) / Tin học (NLa–NLe).'
    },
    {
      code: 'TT 13/2022/TT-BGDĐT',
      date: '03/08/2022',
      title: 'Sửa đổi, bổ sung một số nội dung trong Chương trình GDPT ban hành kèm theo Thông tư 32/2018/TT-BGDĐT',
      scope: 'Cập nhật đồng bộ Chương trình GDPT 2018 đối với cấp THCS và cấp THPT.'
    },
    {
      code: 'TT 22/2021/TT-BGDĐT',
      date: '20/07/2021',
      title: 'Quy định về đánh giá học sinh THCS và học sinh THPT (Điều 7 – Đánh giá định kì)',
      scope: 'Thang điểm 10; thời lượng kiểm tra định kì 60–90 phút cho môn > 70 tiết/năm (Toán) và 45 phút cho môn ≤ 70 tiết/năm (Tin học).'
    },
    {
      code: 'CV 7991/BGDĐT-GDTrH',
      date: '17/12/2024',
      title: 'Về việc thực hiện kiểm tra, đánh giá đối với cấp THCS, cấp THPT',
      scope: 'Khung 3 mức độ nhận thức (40% Biết – 30% Hiểu – 30% Vận dụng), cấu trúc 4 dạng thức (NLC, Đ/S 4 ý phân tầng, TLN, Tự luận) và định hướng tỉ lệ 70% TN – 30% TL.'
    },
    {
      code: 'CV 1760/SGDĐT-GDTrH & CV 471/SGDĐT-GDPT',
      date: 'Hướng dẫn triển khai',
      title: 'Hướng dẫn xây dựng Ma trận, Bảng đặc tả và Đề kiểm tra định kì theo CT GDPT 2018',
      scope: 'Quy chuẩn Phụ lục I–II, gắn YCCĐ & mã năng lực ở 100% ô câu hỏi, cho phép cấu trúc 100% TN với Toán 12 / Tin học THPT và kiểm định bộ ba Ma trận – Đặc tả – Đề.'
    }
  ];

  function getActivePartRomans(countsOrExam) {
    const src = countsOrExam || {};
    const getCount = (k) => {
      const v = src[k];
      if (Array.isArray(v)) return v.length;
      return Number(v || 0);
    };
    const romans = ['I', 'II', 'III', 'IV'];
    const map = {};
    let idx = 0;
    ['mcq', 'tf', 'short', 'essay'].forEach(k => {
      if (getCount(k) > 0) {
        map[k] = romans[idx++] || String(idx);
      }
    });
    return map;
  }

  ExamApp.Presets = {
    DEFAULT_ORG,
    PRESETS,
    COMPETENCIES,
    THINKING_VERBS,
    TF_SCORING_MODES,
    TF_SCORING_RULE,
    CT2018_LEGAL_DOCS,
    EXCEL_FORMATS,
    getTfScoringMode,
    getTfScoringText,
    getActivePartRomans,
    getCompetenciesBySubject(subject) {
      return subject === 'it' ? COMPETENCIES.it : COMPETENCIES.math;
    },
    getDefaultCompCode(subject) {
      return subject === 'it' ? 'NLa' : 'TD';
    }
  };
})();
