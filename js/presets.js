window.ExamApp = window.ExamApp || {};

(function () {
  const UNIFIED_TEXTBOOK = 'Kết nối tri thức với cuộc sống (Bộ SGK thống nhất – NXB Giáo dục Việt Nam)';

  // Danh mục 14 môn học Chương trình GDPT 2018 (Lớp 6–12) theo Bộ sách thống nhất Kết nối tri thức với cuộc sống
  const SUBJECTS = [
    {
      id: 'math', name: 'Toán', fullName: 'Toán học', shortName: 'Toán', upperName: 'TOÁN', slug: 'Toan',
      grades: [6, 7, 8, 9, 10, 11, 12], defaultGrade: 12, defaultDuration: 90, defaultGroup: 'TỔ TOÁN – TIN',
      bookName: 'Toán – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'TD', category: 'Tự nhiên & Công nghệ'
    },
    {
      id: 'it', name: 'Tin học', fullName: 'Tin học', shortName: 'Tin', upperName: 'TIN HỌC', slug: 'TinHoc',
      grades: [6, 7, 8, 9, 10, 11, 12], defaultGrade: 12, defaultDuration: 45, defaultGroup: 'TỔ TOÁN – TIN',
      bookName: 'Tin học – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NLa', category: 'Tự nhiên & Công nghệ'
    },
    {
      id: 'lit', name: 'Ngữ văn', fullName: 'Ngữ văn', shortName: 'Văn', upperName: 'NGỮ VĂN', slug: 'NguVan',
      grades: [6, 7, 8, 9, 10, 11, 12], defaultGrade: 11, defaultDuration: 90, defaultGroup: 'TỔ NGỮ VĂN',
      bookName: 'Ngữ văn – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'ĐH', category: 'Khoa học Xã hội & Ngôn ngữ'
    },
    {
      id: 'eng', name: 'Tiếng Anh', fullName: 'Tiếng Anh', shortName: 'Anh', upperName: 'TIẾNG ANH', slug: 'TiengAnh',
      grades: [6, 7, 8, 9, 10, 11, 12], defaultGrade: 11, defaultDuration: 60, defaultGroup: 'TỔ NGOẠI NGỮ',
      bookName: 'Tiếng Anh – Global Success (Kết nối tri thức với cuộc sống)', defaultComp: 'KTNN', category: 'Khoa học Xã hội & Ngôn ngữ'
    },
    {
      id: 'khtn', name: 'Khoa học tự nhiên', fullName: 'Khoa học tự nhiên (THCS)', shortName: 'KHTN', upperName: 'KHOA HỌC TỰ NHIÊN', slug: 'KHTN',
      grades: [6, 7, 8, 9], defaultGrade: 8, defaultDuration: 60, defaultGroup: 'TỔ KHOA HỌC TỰ NHIÊN',
      bookName: 'Khoa học tự nhiên – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTKHTN', category: 'Tự nhiên & Công nghệ'
    },
    {
      id: 'phy', name: 'Vật lí', fullName: 'Vật lí (THPT)', shortName: 'Lí', upperName: 'VẬT LÍ', slug: 'VatLi',
      grades: [10, 11, 12], defaultGrade: 11, defaultDuration: 45, defaultGroup: 'TỔ VẬT LÍ – CÔNG NGHỆ',
      bookName: 'Vật lí – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTVL', category: 'Tự nhiên & Công nghệ'
    },
    {
      id: 'chem', name: 'Hóa học', fullName: 'Hóa học (THPT)', shortName: 'Hóa', upperName: 'HÓA HỌC', slug: 'HoaHoc',
      grades: [10, 11, 12], defaultGrade: 11, defaultDuration: 45, defaultGroup: 'TỔ HÓA – SINH',
      bookName: 'Hóa học – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTHH', category: 'Tự nhiên & Công nghệ'
    },
    {
      id: 'bio', name: 'Sinh học', fullName: 'Sinh học (THPT)', shortName: 'Sinh', upperName: 'SINH HỌC', slug: 'SinhHoc',
      grades: [10, 11, 12], defaultGrade: 11, defaultDuration: 45, defaultGroup: 'TỔ HÓA – SINH',
      bookName: 'Sinh học – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTSH', category: 'Tự nhiên & Công nghệ'
    },
    {
      id: 'lsdl', name: 'Lịch sử và Địa lí', fullName: 'Lịch sử và Địa lí (THCS)', shortName: 'LS&ĐL', upperName: 'LỊCH SỬ VÀ ĐỊA LÍ', slug: 'LichSuDiaLi',
      grades: [6, 7, 8, 9], defaultGrade: 8, defaultDuration: 60, defaultGroup: 'TỔ SỬ – ĐỊA – GDCD',
      bookName: 'Lịch sử và Địa lí – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTLS', category: 'Khoa học Xã hội & Ngôn ngữ'
    },
    {
      id: 'hist', name: 'Lịch sử', fullName: 'Lịch sử (THPT)', shortName: 'Sử', upperName: 'LỊCH SỬ', slug: 'LichSu',
      grades: [10, 11, 12], defaultGrade: 11, defaultDuration: 45, defaultGroup: 'TỔ SỬ – ĐỊA – GDKT&PL',
      bookName: 'Lịch sử – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTLS', category: 'Khoa học Xã hội & Ngôn ngữ'
    },
    {
      id: 'geo', name: 'Địa lí', fullName: 'Địa lí (THPT)', shortName: 'Địa', upperName: 'ĐỊA LÍ', slug: 'DiaLi',
      grades: [10, 11, 12], defaultGrade: 11, defaultDuration: 45, defaultGroup: 'TỔ SỬ – ĐỊA – GDKT&PL',
      bookName: 'Địa lí – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTĐL', category: 'Khoa học Xã hội & Ngôn ngữ'
    },
    {
      id: 'gdcd', name: 'Giáo dục công dân', fullName: 'Giáo dục công dân (THCS)', shortName: 'GDCD', upperName: 'GIÁO DỤC CÔNG DÂN', slug: 'GDCD',
      grades: [6, 7, 8, 9], defaultGrade: 8, defaultDuration: 45, defaultGroup: 'TỔ SỬ – ĐỊA – GDCD',
      bookName: 'Giáo dục công dân – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'ĐCHV', category: 'Khoa học Xã hội & Ngôn ngữ'
    },
    {
      id: 'ktpl', name: 'GD Kinh tế và Pháp luật', fullName: 'Giáo dục Kinh tế và Pháp luật (THPT)', shortName: 'KTPL', upperName: 'GIÁO DỤC KINH TẾ VÀ PHÁP LUẬT', slug: 'GDKTPL',
      grades: [10, 11, 12], defaultGrade: 11, defaultDuration: 45, defaultGroup: 'TỔ SỬ – ĐỊA – GDKT&PL',
      bookName: 'Giáo dục Kinh tế và Pháp luật – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'ĐCHV', category: 'Khoa học Xã hội & Ngôn ngữ'
    },
    {
      id: 'tech', name: 'Công nghệ', fullName: 'Công nghệ', shortName: 'CN', upperName: 'CÔNG NGHỆ', slug: 'CongNghe',
      grades: [6, 7, 8, 9, 10, 11, 12], defaultGrade: 10, defaultDuration: 45, defaultGroup: 'TỔ VẬT LÍ – CÔNG NGHỆ',
      bookName: 'Công nghệ – Kết nối tri thức với cuộc sống (KNTT)', defaultComp: 'NTCN', category: 'Tự nhiên & Công nghệ'
    }
  ];

  const SUBJECT_MAP = {};
  SUBJECTS.forEach(s => { SUBJECT_MAP[s.id] = s; });

  function getSubjectInfo(subjectId) {
    return SUBJECT_MAP[subjectId] || SUBJECT_MAP.math;
  }

  function isValidSubject(subjectId) {
    return Boolean(SUBJECT_MAP[subjectId]);
  }

  function getSubjectName(subjectId) {
    return getSubjectInfo(subjectId).name;
  }

  function getSubjectFullName(subjectId) {
    return getSubjectInfo(subjectId).fullName || getSubjectInfo(subjectId).name;
  }

  function getSubjectShortName(subjectId) {
    return getSubjectInfo(subjectId).shortName;
  }

  function getSubjectUpperName(subjectId) {
    return getSubjectInfo(subjectId).upperName;
  }

  function getSubjectSlug(subjectId) {
    return getSubjectInfo(subjectId).slug;
  }

  function getSubjectBookName(subjectId) {
    return getSubjectInfo(subjectId).bookName;
  }

  function getGradesForSubject(subjectId, opts) {
    const o = opts || {};
    const all = getSubjectInfo(subjectId).grades.slice();
    if (!o.ignorePermissions && window.ExamApp && window.ExamApp.CloudBank && typeof window.ExamApp.CloudBank.isGradeAllowed === 'function') {
      const filtered = all.filter(g => window.ExamApp.CloudBank.isGradeAllowed(g));
      if (filtered.length > 0) return filtered;
    }
    return all;
  }

  function getAllowedGrades(subjectId, opts) {
    const o = opts || {};
    const base = (subjectId && subjectId !== 'all' && subjectId !== 'auto' && SUBJECT_MAP[subjectId])
      ? SUBJECT_MAP[subjectId].grades.slice()
      : [6, 7, 8, 9, 10, 11, 12];
    if (!o.ignorePermissions && window.ExamApp && window.ExamApp.CloudBank && typeof window.ExamApp.CloudBank.isGradeAllowed === 'function') {
      const filtered = base.filter(g => window.ExamApp.CloudBank.isGradeAllowed(g));
      if (filtered.length > 0) return filtered;
    }
    return base;
  }

  function renderSubjectOptionsHtml(selectedId, opts) {
    const o = opts || {};
    const cb = (!o.ignorePermissions && window.ExamApp && window.ExamApp.CloudBank) ? window.ExamApp.CloudBank : null;
    const allowed = (cb && typeof cb.getAllowedSubjects === 'function') ? cb.getAllowedSubjects() : null;
    const allowedList = Array.isArray(allowed) && allowed.length > 0 ? allowed : null;
    const hasGradeFilter = Boolean(cb && typeof cb.isGradeAllowed === 'function');
    let pool = allowedList ? SUBJECTS.filter(s => allowedList.includes(s.id)) : SUBJECTS.slice();
    if (hasGradeFilter) {
      const levelCompatible = pool.filter(s => s.grades.some(g => cb.isGradeAllowed(g)));
      if (levelCompatible.length > 0) pool = levelCompatible;
    }
    const effectivePool = pool.length > 0 ? pool : SUBJECTS;
    const effectiveSelected = (selectedId === 'all' || selectedId === 'auto')
      ? (allowedList && effectivePool.length === 1 ? effectivePool[0].id : selectedId)
      : (effectivePool.some(s => s.id === selectedId) ? selectedId : effectivePool[0].id);

    const parts = [];
    if (o.includeAll && (!allowedList || effectivePool.length > 1)) {
      const lbl = allowedList
        ? (o.allLabel ? `${o.allLabel} (${effectivePool.length} môn)` : `Tất cả môn được giao (${effectivePool.length} môn)`)
        : (o.allLabel || 'Tất cả các môn GDPT 2018');
      parts.push(`<option value="${selectedId === 'auto' ? 'auto' : 'all'}" ${(effectiveSelected === 'all' || effectiveSelected === 'auto') ? 'selected' : ''}>${lbl}</option>`);
    }
    const groups = [
      { label: 'Khoa học Tự nhiên & Công nghệ (KNTT)', items: effectivePool.filter(s => s.category === 'Tự nhiên & Công nghệ') },
      { label: 'Khoa học Xã hội & Ngôn ngữ (KNTT)', items: effectivePool.filter(s => s.category === 'Khoa học Xã hội & Ngôn ngữ') }
    ].filter(g => g.items.length > 0);
    groups.forEach(g => {
      const optsHtml = g.items.map(s => {
        const effGrs = hasGradeFilter ? s.grades.filter(gr => cb.isGradeAllowed(gr)) : s.grades;
        const grList = effGrs.length > 0 ? effGrs : s.grades;
        const gradeSpan = grList.length === 1 ? `${grList[0]}` : `${grList[0]}–${grList[grList.length - 1]}`;
        const lbl = o.withGradeHint ? `${s.name} (Lớp ${gradeSpan})` : s.name;
        return `<option value="${s.id}" ${effectiveSelected === s.id ? 'selected' : ''}>${lbl}</option>`;
      }).join('');
      if (groups.length === 1 && allowedList && effectivePool.length <= 2) {
        parts.push(optsHtml);
      } else {
        parts.push(`<optgroup label="${g.label}">${optsHtml}</optgroup>`);
      }
    });
    return parts.join('');
  }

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
      name: 'Tin học / Sử / KTPL / Công nghệ THPT (100% TN, chuẩn CV 7991)',
      description: '24 câu NLC (6,0đ) + 4 câu Đúng-Sai = 16 ý (4,0đ). Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 0 },
      tfScoringMode: 'tnthpt_2026',
      targets: { mcqCount: 24, tfCount: 4, shortCount: 0, essayCount: 0 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    NGU_VAN_TL: {
      id: 'NGU_VAN_TL',
      name: 'Ngữ văn THCS – THPT (100% Tự luận: Đọc hiểu 4đ + Viết 6đ, chuẩn CV 3175 & 7991)',
      description: 'Phần Đọc hiểu (4 câu, tổng 4,0đ) + Phần Viết (1 bài văn nghị luận, 6,0đ) — dự kiến 5 câu × trung bình 2,0đ = 10,0đ (chỉnh điểm chi tiết từng dòng ở Tab 2 Ma trận). Tỉ lệ 40% Biết – 30% Hiểu – 30% Vận dụng.',
      weights: { mcq: 0, tf: 0, short: 0, essayDefault: 2.0 },
      tfScoringMode: 'per_item',
      targets: { mcqCount: 0, tfCount: 0, shortCount: 0, essayCount: 5 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    TIENG_ANH_CV7991: {
      id: 'TIENG_ANH_CV7991',
      name: 'Tiếng Anh THCS – THPT (7đ TN – 3đ Viết, chuẩn CV 7991)',
      description: '28 câu NLC (7,0đ: Nghe/Đọc/Kiến thức ngôn ngữ) + 3 câu Tự luận Viết (3,0đ). Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
      tfScoringMode: 'per_item',
      targets: { mcqCount: 28, tfCount: 0, shortCount: 0, essayCount: 3 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    KHTN_THPT_CV7991: {
      id: 'KHTN_THPT_CV7991',
      name: 'Vật lí / Hóa học / Sinh học / Địa lí / KHTN (7đ TN – 3đ TL, chuẩn CV 7991)',
      description: '12 câu NLC (3,0đ) + 2 câu Đúng-Sai = 8 ý (2,0đ) + 4 câu Trả lời ngắn (2,0đ) + 3 câu Tự luận (3,0đ).',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
      tfScoringMode: 'tnthpt_2026',
      targets: { mcqCount: 12, tfCount: 2, shortCount: 4, essayCount: 3 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    KHXH_7_3: {
      id: 'KHXH_7_3',
      name: 'Lịch sử / LS&ĐL / GDCD / GDKT&PL / Công nghệ (7đ TN – 3đ TL, chuẩn CV 7991)',
      description: '16 câu NLC (4,0đ) + 3 câu Đúng-Sai = 12 ý (3,0đ) + 3 câu Tự luận (3,0đ). Tỉ lệ 40% Biết - 30% Hiểu - 30% Vận dụng.',
      weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
      tfScoringMode: 'per_item',
      targets: { mcqCount: 16, tfCount: 3, shortCount: 0, essayCount: 3 },
      targetLevels: { biet: 40, hieu: 30, vd: 30 }
    },
    CUSTOM: {
      id: 'CUSTOM',
      name: 'Tùy chỉnh linh hoạt (Tự nhập số câu & điểm từng phần)',
      description: 'Cho phép giáo viên tự chọn số câu và số điểm mỗi câu cho cả 4 phần phù hợp đề xuất của Tổ chuyên môn.',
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
    ],
    lit: [
      { code: 'ĐH', name: 'Năng lực đọc hiểu văn bản', shortNote: 'Nhận biết đặc trưng thể loại, nội dung, nghệ thuật, thông điệp của văn bản văn học, nghị luận, thông tin.', indicators: ['Đọc hiểu hình thức và nội dung văn bản.', 'Liên hệ, so sánh, kết nối văn bản với đời sống.'] },
      { code: 'V', name: 'Năng lực viết văn bản', shortNote: 'Tạo lập đoạn văn, bài văn nghị luận xã hội, nghị luận văn học, thuyết minh, tự sự đảm bảo bố cục và lập luận.', indicators: ['Xác định đúng kiểu bài, vấn đề nghị luận.', 'Lập luận chặt chẽ, dẫn chứng tiêu biểu, diễn đạt trong sáng.'] },
      { code: 'NN', name: 'Năng lực sử dụng ngôn ngữ tiếng Việt', shortNote: 'Vận dụng chính xác từ ngữ, câu, biện pháp tu từ, liên kết câu và đoạn văn trong tiếng Việt.', indicators: ['Nhận diện và phân tích tác dụng biện pháp tu từ, phép liên kết.', 'Sửa lỗi dùng từ, đặt câu, chính tả.'] },
      { code: 'VH', name: 'Năng lực cảm thụ và thẩm mĩ văn học', shortNote: 'Phân tích, đánh giá giá trị thẩm mĩ, nhân văn, hình tượng nghệ thuật của tác phẩm văn học.', indicators: ['Cảm nhận vẻ đẹp ngôn từ, hình tượng nhân vật, tư tưởng tác giả.'] }
    ],
    eng: [
      { code: 'KTNN', name: 'Kiến thức ngôn ngữ (Ngữ âm, Từ vựng, Ngữ pháp)', shortNote: 'Nhận biết và vận dụng phát âm, trọng âm, từ vựng theo chủ điểm, cấu trúc ngữ pháp chuẩn tiếng Anh.', indicators: ['Phát âm, trọng âm, chọn từ đúng ngữ cảnh.', 'Vận dụng thì, cấu trúc câu, mệnh đề chính xác.'] },
      { code: 'ĐH', name: 'Năng lực đọc hiểu (Reading)', shortNote: 'Đọc lấy ý chính, thông tin chi tiết, suy luận nghĩa từ ngữ trong văn bản tiếng Anh theo chủ điểm.', indicators: ['Đọc điền từ (Cloze test) và đọc hiểu trả lời câu hỏi.', 'Suy luận thái độ, mục đích tác giả.'] },
      { code: 'V', name: 'Năng lực viết (Writing)', shortNote: 'Viết lại câu đồng nghĩa, sắp xếp câu, viết đoạn văn/bài luận/thư theo chủ đề.', indicators: ['Chuyển đổi cấu trúc câu giữ nguyên nghĩa.', 'Viết đoạn văn/bài viết mạch lạc đúng chủ điểm.'] },
      { code: 'GT', name: 'Năng lực giao tiếp (Nghe & Chức năng giao tiếp)', shortNote: 'Hiểu hội thoại ngắn, ứng đáp tình huống giao tiếp hằng ngày tự nhiên, đúng văn hóa.', indicators: ['Chọn lời đáp phù hợp tình huống giao tiếp.', 'Nghe hiểu thông tin chính và chi tiết.'] }
    ],
    khtn: [
      { code: 'NTKHTN', name: 'Nhận thức khoa học tự nhiên', shortNote: 'Trình bày, giải thích được kiến thức cốt lõi về chất, năng lượng, vật sống, Trái Đất và bầu trời.', indicators: ['Nhận biết khái niệm, định luật, quá trình tự nhiên.', 'So sánh, phân loại và giải thích hiện tượng tự nhiên.'] },
      { code: 'THKHTN', name: 'Tìm hiểu tự nhiên', shortNote: 'Đề xuất vấn đề, đặt câu hỏi, lập kế hoạch thí nghiệm, xử lí số liệu và rút ra kết luận khoa học.', indicators: ['Phân tích bảng số liệu, đồ thị, sơ đồ thí nghiệm.', 'Thiết kế phương án kiểm chứng giả thuyết đơn giản.'] },
      { code: 'VDKT', name: 'Vận dụng kiến thức, kĩ năng đã học', shortNote: 'Giải thích hiện tượng thực tiễn, giải bài tập tích hợp và ứng xử thân thiện với môi trường, sức khỏe.', indicators: ['Vận dụng kiến thức KHTN giải quyết vấn đề đời sống và bảo vệ môi trường.'] }
    ],
    phy: [
      { code: 'NTVL', name: 'Nhận thức vật lí', shortNote: 'Nhận biết, mô tả, giải thích khái niệm, định luật, nguyên lí, đại lượng và công thức vật lí.', indicators: ['Phát biểu định luật, viết công thức và đơn vị đo.', 'Phân tích mối quan hệ giữa các đại lượng vật lí.'] },
      { code: 'THVL', name: 'Tìm hiểu thế giới tự nhiên dưới góc độ vật lí', shortNote: 'Đọc đồ thị, phân tích phương án thí nghiệm, xử lí sai số phép đo và rút ra quy luật vật lí.', indicators: ['Khai thác đồ thị, bảng số liệu thực nghiệm vật lí.', 'Đề xuất và đánh giá phương án đo đạc thí nghiệm.'] },
      { code: 'VDKT', name: 'Vận dụng kiến thức, kĩ năng đã học', shortNote: 'Giải bài toán vật lí, giải thích hiện tượng tự nhiên và ứng dụng kĩ thuật – công nghệ trong đời sống.', indicators: ['Giải quyết bài toán định lượng và tình huống kĩ thuật thực tiễn.'] }
    ],
    chem: [
      { code: 'NTHH', name: 'Nhận thức hóa học', shortNote: 'Nhận biết cấu tạo chất, tính chất hóa học, phản ứng, định luật bảo toàn và danh pháp IUPAC.', indicators: ['Gọi tên theo danh pháp IUPAC, viết phương trình hóa học.', 'Giải thích cấu tạo, tính chất và chiều hướng phản ứng.'] },
      { code: 'THHH', name: 'Tìm hiểu thế giới tự nhiên dưới góc độ hóa học', shortNote: 'Quan sát hiện tượng thí nghiệm, phân tích quy trình điều chế, nhận biết hóa chất và đảm bảo an toàn.', indicators: ['Giải thích hiện tượng thí nghiệm, đề xuất cách tách và nhận biết chất.'] },
      { code: 'VDKT', name: 'Vận dụng kiến thức, kĩ năng đã học', shortNote: 'Tính toán theo phương trình hóa học, giải thích ứng dụng hóa học trong sản xuất, đời sống và môi trường.', indicators: ['Giải bài toán hóa học thực tiễn, hiệu suất, nồng độ và bảo vệ môi trường.'] }
    ],
    bio: [
      { code: 'NTSH', name: 'Nhận thức sinh học', shortNote: 'Trình bày, phân tích cấu trúc, cơ chế, quá trình sống từ cấp độ phân tử, tế bào, cơ thể đến hệ sinh thái.', indicators: ['Nhận biết và giải thích các cơ chế sinh học, di truyền, tiến hóa, sinh thái.'] },
      { code: 'THSH', name: 'Tìm hiểu thế giới sống', shortNote: 'Phân tích thí nghiệm sinh học, sơ đồ phả hệ, đồ thị sinh trưởng và quy trình nghiên cứu thực nghiệm.', indicators: ['Đọc hiểu sơ đồ, hình ảnh hiển vi, bảng số liệu thí nghiệm sinh học.'] },
      { code: 'VDKT', name: 'Vận dụng kiến thức, kĩ năng đã học', shortNote: 'Vận dụng sinh học vào chăm sóc sức khỏe, nông nghiệp, công nghệ sinh học và bảo tồn đa dạng sinh học.', indicators: ['Giải quyết tình huống thực tiễn về y học, chọn giống, sinh thái môi trường.'] }
    ],
    lsdl: [
      { code: 'NTLS', name: 'Nhận thức và tư duy lịch sử', shortNote: 'Trình bày, giải thích nguyên nhân, diễn biến, kết quả, ý nghĩa các sự kiện, nhân vật và tiến trình lịch sử.', indicators: ['Xác định mốc thời gian, không gian, mối quan hệ nhân – quả lịch sử.'] },
      { code: 'THLS', name: 'Tìm hiểu lịch sử', shortNote: 'Khai thác tư liệu lịch sử (chữ viết, hình ảnh, lược đồ) để nhận diện và rút ra thông tin lịch sử.', indicators: ['Đọc hiểu đoạn tư liệu, lược đồ, bảng niên biểu lịch sử.'] },
      { code: 'NTĐL', name: 'Nhận thức khoa học địa lí', shortNote: 'Giải thích đặc điểm tự nhiên, dân cư, kinh tế – xã hội và mối quan hệ địa lí theo lãnh thổ.', indicators: ['Trình bày quy luật tự nhiên và sự phân hóa lãnh thổ Việt Nam, thế giới.'] },
      { code: 'THĐL', name: 'Tìm hiểu địa lí (Bản đồ, Biểu đồ, Bảng số liệu)', shortNote: 'Khai thác bản đồ, Atlat, bảng số liệu thống kê và vẽ/nhận xét biểu đồ địa lí.', indicators: ['Đọc bản đồ, tính toán chỉ số địa lí và nhận xét bảng số liệu, biểu đồ.'] },
      { code: 'VDKT', name: 'Vận dụng kiến thức, kĩ năng đã học', shortNote: 'Liên hệ lịch sử – địa lí với thực tiễn địa phương Tây Ninh, đất nước và bảo vệ chủ quyền, môi trường.', indicators: ['Vận dụng bài học lịch sử và kiến thức địa lí giải quyết vấn đề thực tiễn.'] }
    ],
    hist: [
      { code: 'THLS', name: 'Tìm hiểu lịch sử', shortNote: 'Nhận diện, khai thác và đánh giá nguồn tư liệu lịch sử (văn bản, hiện vật, lược đồ, số liệu).', indicators: ['Phân tích đoạn tư liệu gốc và rút ra nhận xét lịch sử khách quan.'] },
      { code: 'NTLS', name: 'Nhận thức và tư duy lịch sử', shortNote: 'Phân tích nguyên nhân, diễn biến, tính chất, vai trò, ý nghĩa lịch sử; so sánh và đặt sự kiện trong bối cảnh.', indicators: ['Lập luận mối quan hệ nhân – quả, đánh giá sự kiện và nhân vật lịch sử.'] },
      { code: 'VDKT', name: 'Vận dụng kiến thức, kĩ năng đã học', shortNote: 'Rút ra bài học kinh nghiệm lịch sử, liên hệ bảo vệ di sản, chủ quyền biển đảo và hội nhập hiện nay.', indicators: ['Vận dụng bài học lịch sử giải thích vấn đề thời sự, văn hóa, xã hội.'] }
    ],
    geo: [
      { code: 'NTĐL', name: 'Nhận thức khoa học địa lí', shortNote: 'Giải thích sự hình thành, phân bố và mối liên hệ giữa các yếu tố tự nhiên, dân cư và kinh tế.', indicators: ['Trình bày đặc điểm, nguyên nhân phân hóa tự nhiên và phát triển các ngành, vùng kinh tế.'] },
      { code: 'THĐL', name: 'Tìm hiểu địa lí', shortNote: 'Khai thác bản đồ, bảng số liệu, biểu đồ, tính toán các chỉ tiêu địa lí (mật độ, tỉ trọng, cán cân, tốc độ tăng trưởng).', indicators: ['Tính toán chính xác chỉ tiêu địa lí từ bảng số liệu và nhận xét biểu đồ.'] },
      { code: 'VDKT', name: 'Vận dụng kiến thức, kĩ năng đã học', shortNote: 'Phân tích tình huống phát triển bền vững, ứng phó biến đổi khí hậu và kinh tế địa phương, vùng.', indicators: ['Đề xuất giải pháp sử dụng hợp lí tài nguyên và phát triển kinh tế – xã hội bền vững.'] }
    ],
    gdcd: [
      { code: 'ĐCHV', name: 'Điều chỉnh hành vi', shortNote: 'Nhận biết chuẩn mực đạo đức, pháp luật và lựa chọn cách ứng xử phù hợp trong các tình huống đời sống.', indicators: ['Phân biệt hành vi đúng/sai theo chuẩn mực đạo đức và quy định pháp luật.'] },
      { code: 'PTBT', name: 'Phát triển bản thân', shortNote: 'Tự nhận thức, lập kế hoạch học tập, quản lí cảm xúc, tài chính cá nhân và rèn luyện kĩ năng sống.', indicators: ['Đề xuất biện pháp rèn luyện, phòng tránh rủi ro và xây dựng mục tiêu cá nhân.'] },
      { code: 'THHĐ', name: 'Tìm hiểu và tham gia hoạt động kinh tế – xã hội', shortNote: 'Nhận thức vai trò công dân trong cộng đồng, bảo vệ môi trường, giữ gìn bản sắc văn hóa dân tộc.', indicators: ['Đánh giá và đề xuất cách tham gia các hoạt động cộng đồng tích cực.'] }
    ],
    ktpl: [
      { code: 'ĐCHV', name: 'Điều chỉnh hành vi', shortNote: 'Vận dụng quy định Hiến pháp, pháp luật và chuẩn mực đạo đức để đánh giá, điều chỉnh hành vi công dân.', indicators: ['Nhận diện quyền, nghĩa vụ công dân và xử lí tình huống pháp luật thực tiễn.'] },
      { code: 'PTBT', name: 'Phát triển bản thân', shortNote: 'Lập kế hoạch tài chính cá nhân, định hướng nghề nghiệp, lập kế hoạch kinh doanh và quản lí rủi ro.', indicators: ['Vận dụng kiến thức tài chính, tín dụng, bảo hiểm vào quyết định cá nhân.'] },
      { code: 'THHĐ', name: 'Tìm hiểu và tham gia hoạt động kinh tế – xã hội', shortNote: 'Phân tích các quy luật kinh tế thị trường, ngân sách nhà nước, tăng trưởng, hội nhập kinh tế quốc tế.', indicators: ['Phân tích tình huống kinh tế vĩ mô, sản xuất kinh doanh và chính sách an sinh xã hội.'] }
    ],
    tech: [
      { code: 'NTCN', name: 'Nhận thức công nghệ', shortNote: 'Nhận biết bản chất, vai trò, cấu tạo, nguyên lí làm việc của các hệ thống kĩ thuật, quy trình sản xuất công/nông nghiệp.', indicators: ['Trình bày khái niệm, cấu tạo, nguyên lí và quy trình kĩ thuật cơ bản.'] },
      { code: 'GTCN', name: 'Giao tiếp công nghệ', shortNote: 'Đọc, lập bản vẽ kĩ thuật, sơ đồ mạch điện, sơ đồ khối và sử dụng đúng thuật ngữ công nghệ.', indicators: ['Đọc hiểu hình chiếu, bản vẽ kĩ thuật, sơ đồ nguyên lí mạch điện/điện tử.'] },
      { code: 'SDCN', name: 'Sử dụng công nghệ', shortNote: 'Lựa chọn, vận hành, bảo dưỡng thiết bị và tuân thủ quy tắc an toàn lao động, an toàn điện.', indicators: ['Lựa chọn thiết bị phù hợp và xử lí đúng quy tắc an toàn kĩ thuật.'] },
      { code: 'ĐGCN', name: 'Đánh giá công nghệ', shortNote: 'Đánh giá hiệu quả kinh tế, kĩ thuật, tác động môi trường và lựa chọn giải pháp công nghệ phù hợp.', indicators: ['So sánh ưu nhược điểm các giải pháp công nghệ trong thực tiễn.'] },
      { code: 'TKCN', name: 'Thiết kế kĩ thuật', shortNote: 'Đề xuất ý tưởng, tính toán thông số và thiết kế giải pháp kĩ thuật giải quyết vấn đề thực tiễn.', indicators: ['Vận dụng quy trình thiết kế kĩ thuật đề xuất phương án tối ưu.'] }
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

  // Chế độ áp dụng quy định Ma trận – Đề kiểm tra (không ép buộc CV 7991)
  const REGULATION_MODES = {
    school_custom: {
      id: 'school_custom',
      name: 'Linh hoạt theo quy định của trường (tự điều chỉnh Ma trận)',
      shortLabel: 'Quy định trường (linh hoạt)',
      defaultRefDoc: 'Theo quy định kiểm tra, đánh giá của nhà trường / Tổ chuyên môn'
    },
    cv7991: {
      id: 'cv7991',
      name: 'Theo Công văn 7991/BGDĐT-GDTrH (tham chiếu chuẩn BGD&ĐT)',
      shortLabel: 'Chuẩn CV 7991',
      defaultRefDoc: DEFAULT_ORG.referenceDoc
    }
  };

  function getRegulationMode(meta) {
    const m = meta || {};
    return m.regulationMode === 'cv7991' ? 'cv7991' : 'school_custom';
  }

  function getRegulationModeInfo(meta) {
    return REGULATION_MODES[getRegulationMode(meta)] || REGULATION_MODES.school_custom;
  }

  function getTfStepPoints(meta) {
    const m = meta || {};
    const mode = getTfScoringMode(m.tfScoringMode);
    const wTf = (m.weights && Number(m.weights.tf) > 0) ? Number(m.weights.tf) : 0.25;
    const perQ = Math.round((wTf * 4 + Number.EPSILON) * 1000) / 1000;
    const scale = mode.id === 'per_item' ? [0.25, 0.5, 0.75, 1.0] : [0.1, 0.25, 0.5, 1.0];
    return {
      modeId: mode.id,
      perItem: Math.round((wTf + Number.EPSILON) * 1000) / 1000,
      perQuestion: perQ,
      steps: scale.map(k => Math.round((perQ * k + Number.EPSILON) * 1000) / 1000)
    };
  }

  function getTfScoringText(meta) {
    const m = meta || {};
    const mode = getTfScoringMode(m.tfScoringMode);
    const info = getTfStepPoints(m);
    const fmt = (v) => {
      const r = Math.round((Number(v) + Number.EPSILON) * 1000) / 1000;
      return String(r).replace('.', ',');
    };
    const perQ = fmt(info.perQuestion);
    const perI = fmt(info.perItem);
    const [p1, p2, p3, p4] = info.steps.map(fmt);

    if (mode.id === 'per_item') {
      return {
        id: 'per_item',
        name: `Mỗi ý đúng ${perI} điểm (tính độc lập từng ý)`,
        examNote: `Mỗi ý trả lời đúng thí sinh được ${perI} điểm (tối đa ${perQ} điểm/câu).`,
        keyRule: `Mỗi câu hỏi phần Đúng/Sai gồm 04 ý (a, b, c, d): trả lời đúng mỗi ý được ${perI} điểm; đúng cả 04 ý được ${perQ} điểm.`,
        matrixNote: `Cách tính điểm Phần Đúng – Sai: Mỗi ý trả lời đúng được ${perI} điểm.`,
        bulletLines: [`Mỗi ý trả lời đúng thí sinh được ${perI} điểm.`]
      };
    }

    return {
      id: 'tnthpt_2026',
      name: `Lũy tiến theo tỉ lệ TN THPT 2026 (${p1} – ${p2} – ${p3} – ${p4}đ)`,
      examNote: `Điểm tối đa của 01 câu hỏi là ${perQ} điểm: đúng 01 ý được ${p1} điểm; đúng 02 ý được ${p2} điểm; đúng 03 ý được ${p3} điểm; đúng cả 04 ý được ${p4} điểm.`,
      keyRule: `Tính điểm lũy tiến theo tỉ lệ Đề thi Tốt nghiệp THPT 2026: trong mỗi câu gồm 04 ý (a, b, c, d), trả lời đúng 01 ý được ${p1} điểm; đúng 02 ý được ${p2} điểm; đúng 03 ý được ${p3} điểm; đúng cả 04 ý được ${p4} điểm.`,
      matrixNote: `Cách tính điểm Phần Đúng – Sai: Áp dụng thang lũy tiến (đúng 1 ý: ${p1}đ; 2 ý: ${p2}đ; 3 ý: ${p3}đ; 4 ý: ${p4}đ; quy đổi ${perI}đ/ý để thống kê phân bổ ma trận).`,
      bulletLines: [
        `Thí sinh chỉ lựa chọn chính xác 01 ý trong 01 câu hỏi được ${p1} điểm;`,
        `Thí sinh chỉ lựa chọn chính xác 02 ý trong 01 câu hỏi được ${p2} điểm;`,
        `Thí sinh chỉ lựa chọn chính xác 03 ý trong 01 câu hỏi được ${p3} điểm;`,
        `Thí sinh chỉ lựa chọn chính xác 04 ý trong 01 câu hỏi được ${p4} điểm.`
      ]
    };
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
      id: 'summary',
      name: 'Tổng hợp chuẩn Tổ chuyên môn',
      note: 'Bảng tổng hợp đầy đủ tiêu đề Trường PTDTNT Tây Ninh, đối chiếu tất cả mã đề (a)Đ b)S c)Đ d)S).'
    },
    {
      id: 'all',
      name: 'Tất cả đáp án (4 file Excel các phần mềm + Word Đáp án – .zip)',
      note: 'Xuất trọn gói 4 file Excel (TNMaker, QM 2025, TestPro, Tổng hợp) kèm file Word Đáp án mẫu Trường trong 1 file .zip.'
    }
  ];

  // Thang điểm lũy tiến mặc định cho câu Trắc nghiệm Đúng - Sai (Bộ GD&ĐT)
  const TF_SCORING_RULE = TF_SCORING_MODES.tnthpt_2026.keyRule;

  // Hệ thống văn bản pháp lí chuẩn Chương trình GDPT 2018 phục vụ kiểm định & đối chiếu
  const CT2018_LEGAL_DOCS = [
    {
      code: 'TT 32/2018/TT-BGDĐT',
      date: '26/12/2018',
      title: 'Ban hành Chương trình giáo dục phổ thông (Chương trình tổng thể và Chương trình các môn học Lớp 6–12)',
      scope: 'Khung nội dung kiến thức, YCCĐ theo lớp 6–12 và hệ thống năng lực đặc thù của từng môn học (Toán, Tin học, Ngữ văn, Tiếng Anh, KHTN, Vật lí, Hóa học, Sinh học, LS&ĐL, Lịch sử, Địa lí, GDCD, GDKT&PL, Công nghệ).'
    },
    {
      code: 'TT 13/2022/TT-BGDĐT',
      date: '03/08/2022',
      title: 'Sửa đổi, bổ sung một số nội dung trong Chương trình GDPT ban hành kèm theo Thông tư 32/2018/TT-BGDĐT',
      scope: 'Cập nhật đồng bộ Chương trình GDPT 2018 đối với cấp THCS và cấp THPT theo Bộ sách thống nhất Kết nối tri thức với cuộc sống (KNTT).'
    },
    {
      code: 'TT 22/2021/TT-BGDĐT',
      date: '20/07/2021',
      title: 'Quy định về đánh giá học sinh THCS và học sinh THPT (Điều 7 – Đánh giá định kì)',
      scope: 'Thang điểm 10; thời lượng kiểm tra định kì 60–90 phút cho môn > 70 tiết/năm (Toán, Ngữ văn, Tiếng Anh, KHTN...) và 45 phút cho môn ≤ 70 tiết/năm (Tin học, Công nghệ, GDCD, Lí/Hóa/Sinh/Sử/Địa THPT...).'
    },
    {
      code: 'CV 7991/BGDĐT-GDTrH & CV 3175/BGDĐT-GDTrH',
      date: '17/12/2024',
      title: 'Về việc thực hiện kiểm tra, đánh giá đối với cấp THCS, cấp THPT (và đổi mới kiểm tra đánh giá môn Ngữ văn)',
      scope: 'Khung 3 mức độ nhận thức (40% Biết – 30% Hiểu – 30% Vận dụng), cấu trúc 4 dạng thức (NLC, Đ/S 4 ý phân tầng, TLN, Tự luận), tỉ lệ 70% TN – 30% TL (riêng Ngữ văn 100% Tự luận Đọc hiểu + Viết).'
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

  function getDefaultPresetForSubject(subjectId, grade) {
    const g = Number(grade || 11);
    if (subjectId === 'lit') return PRESETS.NGU_VAN_TL;
    if (subjectId === 'eng') return PRESETS.TIENG_ANH_CV7991;
    if (subjectId === 'it') return g >= 10 ? PRESETS.TIN_THPT_100TN : PRESETS.THCS_7_3;
    if (subjectId === 'math') return g === 12 ? PRESETS.THPT12_100TN : (g <= 9 ? PRESETS.THCS_7_3 : PRESETS.THPT_7_3);
    if (['phy', 'chem', 'bio', 'geo', 'khtn'].includes(subjectId)) return PRESETS.KHTN_THPT_CV7991;
    if (['hist', 'lsdl', 'gdcd', 'ktpl', 'tech'].includes(subjectId)) return PRESETS.KHXH_7_3;
    return PRESETS.THPT_7_3;
  }

  ExamApp.Presets = {
    UNIFIED_TEXTBOOK,
    SUBJECTS,
    SUBJECT_MAP,
    DEFAULT_ORG,
    PRESETS,
    COMPETENCIES,
    THINKING_VERBS,
    REGULATION_MODES,
    TF_SCORING_MODES,
    TF_SCORING_RULE,
    CT2018_LEGAL_DOCS,
    EXCEL_FORMATS,
    getSubjectInfo,
    isValidSubject,
    getSubjectName,
    getSubjectFullName,
    getSubjectShortName,
    getSubjectUpperName,
    getSubjectSlug,
    getSubjectBookName,
    getGradesForSubject,
    getAllowedGrades,
    renderSubjectOptionsHtml,
    getDefaultPresetForSubject,
    getRegulationMode,
    getRegulationModeInfo,
    getTfScoringMode,
    getTfStepPoints,
    getTfScoringText,
    getActivePartRomans,
    getCompetenciesBySubject(subject) {
      return COMPETENCIES[subject] || COMPETENCIES.math;
    },
    getDefaultCompCode(subject) {
      const info = getSubjectInfo(subject);
      if (info && info.defaultComp) return info.defaultComp;
      const list = COMPETENCIES[subject] || COMPETENCIES.math;
      return (list[0] && list[0].code) || 'TD';
    }
  };
})();
