window.ExamApp = window.ExamApp || {};

(function () {
  // Ngân hàng câu hỏi khởi đầu (Toán & Tin học ICT - bộ sách KNTT)
  const SAMPLE_QUESTIONS = [
    // ================= TOÁN 10 - HK1 =================
    {
      id: 'q_m10_1', subject: 'math', grade: 10, chapterId: 'm10-c1', unitId: 'm10-b1',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Phủ định của mệnh đề "$\\forall x \\in \\mathbb{R}, x^2 + 1 > 0$" là',
      options: [
        '$\\exists x \\in \\mathbb{R}, x^2 + 1 \\le 0$',
        '$\\exists x \\in \\mathbb{R}, x^2 + 1 < 0$',
        '$\\forall x \\in \\mathbb{R}, x^2 + 1 \\le 0$',
        '$\\exists x \\in \\mathbb{R}, x^2 + 1 \\ne 0$'
      ],
      answer: 'A',
      solution: 'Phủ định của $\\forall$ là $\\exists$ và phủ định của $>$ là $\\le$. Chọn A.'
    },
    {
      id: 'q_m10_2', subject: 'math', grade: 10, chapterId: 'm10-c1', unitId: 'm10-b1',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Trong các phát biểu sau, phát biểu nào là một mệnh đề toán học?',
      options: [
        'Hôm nay trời mát quá!',
        'Số 15 là số nguyên tố.',
        'Bạn đã làm bài tập chưa?',
        '$x + 3 > 5$'
      ],
      answer: 'B',
      solution: '"Số 15 là số nguyên tố" là câu khẳng định có tính đúng/sai xác định (sai). Chọn B.'
    },
    {
      id: 'q_m10_3', subject: 'math', grade: 10, chapterId: 'm10-c1', unitId: 'm10-b2',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Cho hai tập hợp $A = \\{1; 2; 3; 5\\}$ và $B = \\{2; 4; 5; 6\\}$. Tập hợp $A \\cap B$ là',
      options: [
        '$\\{1; 2; 3; 4; 5; 6\\}$',
        '$\\{2; 5\\}$',
        '$\\{1; 3\\}$',
        '$\\{4; 6\\}$'
      ],
      answer: 'B',
      solution: 'Giao của hai tập hợp gồm các phần tử thuộc cả A và B là $\\{2; 5\\}$. Chọn B.'
    },
    {
      id: 'q_m10_4', subject: 'math', grade: 10, chapterId: 'm10-c1', unitId: 'm10-b2',
      type: 'mcq', level: 'hieu', competency: 'GQ',
      content: 'Cho tập hợp $A = (-2; 4]$ và $B = [1; 6)$. Khi đó $A \\cup B$ là',
      options: [
        '$[1; 4]$',
        '$(-2; 6)$',
        '$(-2; 1)$',
        '$(4; 6)$'
      ],
      answer: 'B',
      solution: '$A \\cup B = (-2; 4] \\cup [1; 6) = (-2; 6)$. Chọn B.'
    },
    {
      id: 'q_m10_5', subject: 'math', grade: 10, chapterId: 'm10-c2', unitId: 'm10-b3',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Bất phương trình nào sau đây là bất phương trình bậc nhất hai ẩn?',
      options: [
        '$2x^2 + y \\le 3$',
        '$3x - 2y > 5$',
        '$x + yz \\ge 1$',
        '$\\frac{1}{x} + y < 2$'
      ],
      answer: 'B',
      solution: 'Dạng $ax + by > c$ với $a, b$ không đồng thời bằng $0$ là BPT bậc nhất hai ẩn. Chọn B.'
    },
    {
      id: 'q_m10_6', subject: 'math', grade: 10, chapterId: 'm10-c2', unitId: 'm10-b3',
      type: 'mcq', level: 'biet', competency: 'GQ',
      content: 'Cặp số $(x; y)$ nào sau đây là một nghiệm của bất phương trình $2x - y \\ge 3$?',
      options: [
        '$(1; 0)$',
        '$(0; 1)$',
        '$(2; 1)$',
        '$(1; 2)$'
      ],
      answer: 'C',
      solution: 'Thay $(2; 1)$ vào vế trái: $2(2) - 1 = 3 \\ge 3$ (đúng). Chọn C.'
    },
    {
      id: 'q_m10_7', subject: 'math', grade: 10, chapterId: 'm10-c3', unitId: 'm10-b6',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Cho tam giác $ABC$ có các cạnh $a, b, c$ và $R$ là bán kính đường tròn ngoại tiếp. Hệ thức nào sau đây đúng?',
      options: [
        '$\\frac{a}{\\sin A} = R$',
        '$\\frac{a}{\\sin A} = 2R$',
        '$a^2 = b^2 + c^2 + 2bc\\cos A$',
        '$S = ab\\sin C$'
      ],
      answer: 'B',
      solution: 'Theo định lí sin trong tam giác $ABC$: $\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R$. Chọn B.'
    },
    {
      id: 'q_m10_8', subject: 'math', grade: 10, chapterId: 'm10-c3', unitId: 'm10-b6',
      type: 'mcq', level: 'hieu', competency: 'GQ',
      content: 'Cho tam giác $ABC$ có $AB = 4$, $AC = 6$ và $\\widehat{BAC} = 60^\\circ$. Độ dài cạnh $BC$ bằng',
      options: [
        '$2\\sqrt{7}$',
        '$2\\sqrt{13}$',
        '$\\sqrt{28}$',
        '$5$'
      ],
      answer: 'A',
      solution: 'Áp dụng định lí côsin: $BC^2 = 4^2 + 6^2 - 2\\cdot 4\\cdot 6\\cdot\\cos 60^\\circ = 16 + 36 - 24 = 28 \\Rightarrow BC = 2\\sqrt{7}$. Chọn A.'
    },
    {
      id: 'q_m10_9', subject: 'math', grade: 10, chapterId: 'm10-c4', unitId: 'm10-b7',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Cho hình bình hành $ABCD$. Vectơ nào sau đây bằng $\\overrightarrow{AB}$?',
      options: [
        '$\\overrightarrow{CD}$',
        '$\\overrightarrow{DC}$',
        '$\\overrightarrow{DA}$',
        '$\\overrightarrow{BC}$'
      ],
      answer: 'B',
      solution: 'Trong hình bình hành $ABCD$, hai cạnh $AB$ và $DC$ song song, bằng nhau và cùng hướng từ trái sang phải nên $\\overrightarrow{AB} = \\overrightarrow{DC}$. Chọn B.'
    },
    {
      id: 'q_m10_10', subject: 'math', grade: 10, chapterId: 'm10-c4', unitId: 'm10-b8',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Với ba điểm bất kì $A, B, C$, đẳng thức nào sau đây đúng?',
      options: [
        '$\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}$',
        '$\\overrightarrow{AB} + \\overrightarrow{AC} = \\overrightarrow{BC}$',
        '$\\overrightarrow{AB} - \\overrightarrow{AC} = \\overrightarrow{BC}$',
        '$\\overrightarrow{BA} + \\overrightarrow{BC} = \\overrightarrow{AC}$'
      ],
      answer: 'A',
      solution: 'Theo quy tắc ba điểm: $\\overrightarrow{AB} + \\overrightarrow{BC} = \\overrightarrow{AC}$. Chọn A.'
    },
    {
      id: 'q_m10_11', subject: 'math', grade: 10, chapterId: 'm10-c4', unitId: 'm10-b11',
      type: 'mcq', level: 'hieu', competency: 'GQ',
      content: 'Cho tam giác đều $ABC$ có cạnh bằng $a$. Tích vô hướng $\\overrightarrow{AB} \\cdot \\overrightarrow{AC}$ bằng',
      options: [
        '$a^2$',
        '$\\frac{a^2\\sqrt{3}}{2}$',
        '$\\frac{a^2}{2}$',
        '$-\\frac{a^2}{2}$'
      ],
      answer: 'C',
      solution: '$\\overrightarrow{AB} \\cdot \\overrightarrow{AC} = AB\\cdot AC\\cdot\\cos 60^\\circ = a\\cdot a\\cdot\\frac{1}{2} = \\frac{a^2}{2}$. Chọn C.'
    },
    {
      id: 'q_m10_12', subject: 'math', grade: 10, chapterId: 'm10-c5', unitId: 'm10-b13',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Điểm kiểm tra Toán của một nhóm 6 học sinh là: $7; 8; 8; 9; 7; 9$. Số trung bình cộng của mẫu số liệu trên là',
      options: [
        '$7,5$',
        '$8,0$',
        '$8,5$',
        '$7,8$'
      ],
      answer: 'B',
      solution: '$\\bar{x} = \\frac{7+8+8+9+7+9}{6} = \\frac{48}{6} = 8,0$. Chọn B.'
    },
    {
      id: 'q_m10_tf1', subject: 'math', grade: 10, chapterId: 'm10-c4', unitId: 'm10-b8',
      type: 'tf', level: 'hieu', competency: 'GQ',
      content: 'Cho hình vuông $ABCD$ tâm $O$ có cạnh bằng $a$. Gọi $M$ là trung điểm của cạnh $AB$. Xét tính đúng sai của các mệnh đề sau:',
      tfItems: [
        { text: 'Độ dài vectơ $\\overrightarrow{AB}$ bằng $a$.', correct: true, level: 'biet', competency: 'TD' },
        { text: '$\\overrightarrow{OA} + \\overrightarrow{OC} = \\overrightarrow{0}$.', correct: true, level: 'biet', competency: 'TD' },
        { text: '$\\overrightarrow{AB} + \\overrightarrow{AD} = 2\\overrightarrow{AO}$.', correct: false, level: 'hieu', competency: 'GQ' },
        { text: '$\\left|\\overrightarrow{MA} + \\overrightarrow{MD}\\right| = \\frac{a\\sqrt{5}}{2}$? (Biết $\\overrightarrow{MA}+\\overrightarrow{MD}=2\\overrightarrow{MI}$ với $I$ là trung điểm $AD$).', correct: false, level: 'vd', competency: 'GQ' }
      ],
      solution: 'a) Đúng ($|\\overrightarrow{AB}| = AB = a$). b) Đúng ($O$ là trung điểm $AC$). c) Sai ($\\overrightarrow{AB}+\\overrightarrow{AD}=\\overrightarrow{AC}=2\\overrightarrow{OC} = -2\\overrightarrow{AO}$). d) Sai ($MI = \\frac{1}{2}BD = \\frac{a\\sqrt{2}}{2} \\Rightarrow 2MI = a\\sqrt{2}$).'
    },
    {
      id: 'q_m10_tf2', subject: 'math', grade: 10, chapterId: 'm10-c5', unitId: 'm10-b13',
      type: 'tf', level: 'vd', competency: 'GQ',
      content: 'Số điểm ghi được trong 9 trận đấu của một đội bóng chuyền học sinh Trường PTDTNT Tây Ninh là: $5; 10; 7; 5; 19; 8; 12; 7; 6$. Các khẳng định sau đúng hay sai?',
      tfItems: [
        { text: 'Mốt của mẫu số liệu trên là $5$ và $7$.', correct: true, level: 'biet', competency: 'TD' },
        { text: 'Trung vị của mẫu số liệu trên là $7$.', correct: true, level: 'hieu', competency: 'GQ' },
        { text: 'Khoảng biến thiên của mẫu số liệu trên là $13$.', correct: false, level: 'hieu', competency: 'GQ' },
        { text: 'Tứ phân vị thứ nhất $Q_1$ bằng $5,5$.', correct: true, level: 'vd', competency: 'GQ' }
      ],
      solution: 'Sắp xếp tăng dần: $5; 5; 6; 7; 7; 8; 10; 12; 19$. a) Đúng (5 và 7 đều xuất hiện 2 lần). b) Đúng ($Q_2 = 7$). c) Sai ($R = 19 - 5 = 14$). d) Đúng ($Q_1 = \\frac{5+6}{2} = 5,5$).'
    },
    {
      id: 'q_m10_s1', subject: 'math', grade: 10, chapterId: 'm10-c2', unitId: 'm10-b4',
      type: 'short', level: 'vd', competency: 'MH',
      content: 'Một xưởng sản xuất bàn ghế dự định làm $x$ chiếc bàn và $y$ chiếc ghế thỏa mãn hệ bất phương trình $\\begin{cases} x \\ge 0 \\\\ y \\ge 0 \\\\ x + y \\le 5 \\\\ x + 2y \\le 8 \\end{cases}$. Tìm giá trị lớn nhất của biểu thức lợi nhuận $F = 3x + 4y$ (triệu đồng).',
      answer: '18',
      solution: 'Miền nghiệm có các đỉnh $(0;0), (5;0), (2;3), (0;4)$. Giá trị $F$ tại các đỉnh lần lượt là $0, 15, 18, 16$. Vậy giá trị lớn nhất là $18$.'
    },
    {
      id: 'q_m10_s2', subject: 'math', grade: 10, chapterId: 'm10-c3', unitId: 'm10-b6',
      type: 'short', level: 'biet', competency: 'MH',
      content: 'Để đo khoảng cách giữa hai điểm $A$ và $B$ bị ngăn cách bởi một hồ nước, người ta chọn điểm $C$ sao cho đo được $CA = 50\\text{ m}$, $CB = 80\\text{ m}$ và $\\widehat{ACB} = 60^\\circ$. Khoảng cách $AB$ bằng bao nhiêu mét?',
      answer: '70',
      solution: 'Áp dụng định lí côsin: $AB^2 = 50^2 + 80^2 - 2\\cdot 50\\cdot 80\\cdot\\cos 60^\\circ = 2500 + 6400 - 4000 = 4900 \\Rightarrow AB = 70\\text{ m}$.'
    },
    {
      id: 'q_m10_s3', subject: 'math', grade: 10, chapterId: 'm10-c5', unitId: 'm10-b12',
      type: 'short', level: 'biet', competency: 'TD',
      content: 'Cho số gần đúng $a = 2841275$ với độ chính xác $d = 300$. Viết số quy tròn của số $a$.',
      answer: '2841000',
      solution: 'Vì độ chính xác $d = 300$ (hàng trăm) nên ta quy tròn số $a$ đến hàng nghìn, thu được $2841000$.'
    },
    {
      id: 'q_m10_s4', subject: 'math', grade: 10, chapterId: 'm10-c4', unitId: 'm10-b11',
      type: 'short', level: 'hieu', competency: 'GQ',
      content: 'Cho hai vectơ $\\vec{a}, \\vec{b}$ có $|\\vec{a}| = 3$, $|\\vec{b}| = 4$ và góc giữa hai vectơ bằng $120^\\circ$. Tính giá trị của $|\\vec{a} + \\vec{b}|^2$.',
      answer: '13',
      solution: '$|\\vec{a}+\\vec{b}|^2 = |\\vec{a}|^2 + |\\vec{b}|^2 + 2\\vec{a}\\cdot\\vec{b} = 9 + 16 + 2\\cdot 3\\cdot 4\\cdot(-0,5) = 13$.'
    },
    {
      id: 'q_m10_e1', subject: 'math', grade: 10, chapterId: 'm10-c2', unitId: 'm10-b4',
      type: 'essay', level: 'vd', competency: 'MH',
      content: 'Một trang trại cần thuê xe vận chuyển ít nhất $140$ tấn hàng và ít nhất $9$ tấn thiết bị. Nơi cho thuê xe có hai loại xe $A$ và $B$. Xe loại $A$ có thể chở tối đa $20$ tấn hàng và $0,6$ tấn thiết bị với giá thuê $4$ triệu đồng/chiếc. Xe loại $B$ có thể chở tối đa $10$ tấn hàng và $1,5$ tấn thiết bị với giá thuê $3$ triệu đồng/chiếc. Biết nơi cho thuê chỉ có tối đa $10$ xe loại $A$ và $9$ xe loại $B$. Hỏi cần thuê mỗi loại bao nhiêu xe để chi phí vận chuyển là thấp nhất?',
      rubric: [
        { step: 'Gọi $x, y$ là số xe loại $A, B$ ($x, y \\in \\mathbb{N}$) và lập hệ bất phương trình ràng buộc đúng.', point: 0.25 },
        { step: 'Viết hàm chi phí $F(x;y) = 4x + 3y$ và vẽ/xác định đúng các đỉnh miền nghiệm: $(10;2), (10;9), (5;4), (\\frac{15}{2};3)$...', point: 0.50 },
        { step: 'Tính giá trị $F$ tại các đỉnh, kết luận thuê $5$ xe loại $A$ và $4$ xe loại $B$ với chi phí thấp nhất $32$ triệu đồng.', point: 0.25 }
      ],
      solution: 'Lập hệ: $0\\le x\\le 10$, $0\\le y\\le 9$, $20x+10y\\ge 140 \\Leftrightarrow 2x+y\\ge 14$, $0,6x+1,5y\\ge 9 \\Leftrightarrow 2x+5y\\ge 30$. Đỉnh tối ưu là $(5;4)$ cho $F = 4(5)+3(4)=32$ triệu đồng.'
    },
    {
      id: 'q_m10_e2', subject: 'math', grade: 10, chapterId: 'm10-c4', unitId: 'm10-b8',
      type: 'essay', level: 'hieu', competency: 'GQ',
      content: 'Cho tam giác $ABC$ có trọng tâm $G$, gọi $M$ là trung điểm của cạnh $BC$ và điểm $N$ thỏa mãn $\\overrightarrow{AN} = 2\\overrightarrow{NC}$.\na) Chứng minh rằng $\\overrightarrow{AB} + \\overrightarrow{AC} = 2\\overrightarrow{AM}$.\nb) Biểu diễn vectơ $\\overrightarrow{MN}$ theo hai vectơ $\\overrightarrow{AB}$ và $\\overrightarrow{AC}$.',
      rubric: [
        { step: 'a) Sử dụng quy tắc trung điểm hoặc phân tích $\\overrightarrow{AB}+\\overrightarrow{AC} = (\\overrightarrow{AM}+\\overrightarrow{MB})+(\\overrightarrow{AM}+\\overrightarrow{MC}) = 2\\overrightarrow{AM}$.', point: 0.50 },
        { step: 'b) Tính $\\overrightarrow{MN} = \\overrightarrow{AN} - \\overrightarrow{AM} = \\frac{2}{3}\\overrightarrow{AC} - \\frac{1}{2}(\\overrightarrow{AB}+\\overrightarrow{AC}) = -\\frac{1}{2}\\overrightarrow{AB} + \\frac{1}{6}\\overrightarrow{AC}$.', point: 0.50 }
      ],
      solution: 'a) Vì $M$ là trung điểm $BC$ nên $\\overrightarrow{MB}+\\overrightarrow{MC}=\\overrightarrow{0} \\Rightarrow \\overrightarrow{AB}+\\overrightarrow{AC}=2\\overrightarrow{AM}$.\nb) $\\overrightarrow{MN} = -\\frac{1}{2}\\overrightarrow{AB} + \\frac{1}{6}\\overrightarrow{AC}$.'
    },
    {
      id: 'q_m10_e3', subject: 'math', grade: 10, chapterId: 'm10-c3', unitId: 'm10-b6',
      type: 'essay', level: 'vd', competency: 'MH',
      content: 'Một tàu đánh cá xuất phát từ cảng $A$ đi theo hướng $N30^\\circ E$ với vận tốc $20\\text{ km/h}$. Sau $1,5$ giờ tàu đến vị trí $B$ thì đổi hướng đi về phía Đông với vận tốc $25\\text{ km/h}$ trong $2$ giờ đến đảo $C$. Tính khoảng cách $AC$ (làm tròn đến hàng phần mười của km).',
      rubric: [
        { step: 'Tính đúng $AB = 30\\text{ km}$, $BC = 50\\text{ km}$ và xác định đúng góc $\\widehat{ABC} = 120^\\circ$.', point: 0.50 },
        { step: 'Áp dụng định lí côsin tính $AC = \\sqrt{30^2 + 50^2 - 2\\cdot 30\\cdot 50\\cdot\\cos 120^\\circ} = \\sqrt{4900} = 70,0\\text{ km}$.', point: 0.50 }
      ],
      solution: '$AB = 20 \\times 1,5 = 30\\text{ km}$, $BC = 25 \\times 2 = 50\\text{ km}$. Góc tạo bởi hướng $N30^\\circ E$ và hướng Đông là $60^\\circ \\Rightarrow \\widehat{ABC} = 120^\\circ \\Rightarrow AC = 70,0\\text{ km}$.'
    },

    // ================= TOÁN 12 - HK1 (CÓ ĐỒ THỊ SVG MẪU) =================
    {
      id: 'q_m12_1', subject: 'math', grade: 12, chapterId: 'm12-c1', unitId: 'm12-b4',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Đường cong trong hình vẽ bên dưới là đồ thị của hàm số nào trong các hàm số sau?\n\n[Đồ thị hàm số bậc ba $y = x^3 - 3x + 1$]',
      svg: '', // Sẽ được gắn SVG động khi khởi tạo
      graphConfig: { expr: 'x^3 - 3*x + 1', xmin: -3, xmax: 3, ymin: -3, ymax: 5, label: 'Đồ thị (C)' },
      options: [
        '$y = x^3 - 3x + 1$',
        '$y = -x^3 + 3x + 1$',
        '$y = x^3 - 3x^2 + 1$',
        '$y = x^4 - 2x^2 + 1$'
      ],
      answer: 'A',
      solution: 'Nhánh cuối đi lên nên $a > 0$. Đồ thị đạt cực đại tại $(-1; 3)$ và cực tiểu tại $(1; -1)$, đi qua $(0;1)$. Chọn A.'
    },
    {
      id: 'q_m12_2', subject: 'math', grade: 12, chapterId: 'm12-c1', unitId: 'm12-b3',
      type: 'mcq', level: 'biet', competency: 'TD',
      content: 'Tiệm cận ngang của đồ thị hàm số $y = \\frac{2x - 1}{x + 1}$ là đường thẳng có phương trình',
      options: ['$y = 2$', '$x = -1$', '$y = -1$', '$x = 2$'],
      answer: 'A',
      solution: '$\\lim_{x\\to \\pm\\infty} \\frac{2x-1}{x+1} = 2 \\Rightarrow$ Tiệm cận ngang $y = 2$. Chọn A.'
    },

    // ================= TIN HỌC 12 (ĐỊNH HƯỚNG ICT) - HK1 =================
    {
      id: 'q_it12_1', subject: 'it', grade: 12, chapterId: 'it12-c1', unitId: 'it12-b1',
      type: 'mcq', level: 'biet', competency: 'NLa',
      content: 'Phát biểu nào sau đây đúng về Trí tuệ nhân tạo hẹp (ANI - Artificial Narrow Intelligence)?',
      options: [
        'Có khả năng tự ý thức và tư duy mọi lĩnh vực như con người.',
        'Được thiết kế để thực hiện xuất sắc một nhiệm vụ hoặc lĩnh vực cụ thể.',
        'Có thể thay thế hoàn toàn mọi cảm xúc và đạo đức của con người.',
        'Chỉ hoạt động được khi không có dữ liệu huấn luyện.'
      ],
      answer: 'B',
      solution: 'AI hẹp (ANI) chuyên giải quyết một tác vụ cụ thể như nhận dạng giọng nói, dịch máy, chơi cờ. Chọn B.'
    },
    {
      id: 'q_it12_2', subject: 'it', grade: 12, chapterId: 'it12-c1', unitId: 'it12-b1',
      type: 'mcq', level: 'biet', competency: 'NLa',
      content: 'Đặc trưng nào của AI thể hiện khả năng thu nhận tri thức từ dữ liệu để tự cải thiện hiệu suất thực hiện nhiệm vụ?',
      options: [
        'Khả năng học (Learning).',
        'Khả năng nhận thức môi trường.',
        'Khả năng giải quyết vấn đề phần cứng.',
        'Khả năng lưu trữ đám mây.'
      ],
      answer: 'A',
      solution: 'Khả năng học cho phép hệ thống AI rút trích quy luật từ dữ liệu huấn luyện. Chọn A.'
    },
    {
      id: 'q_it12_3', subject: 'it', grade: 12, chapterId: 'it12-c1', unitId: 'it12-b1',
      type: 'mcq', level: 'hieu', competency: 'NLb',
      content: 'Nguy cơ nào sau đây liên quan trực tiếp đến công nghệ Deepfake dựa trên AI tạo sinh?',
      options: [
        'Làm tăng tốc độ kết nối cáp quang biển.',
        'Giả mạo hình ảnh, giọng nói người khác để lừa đảo hoặc bôi nhọ danh dự.',
        'Tự động sửa lỗi cú pháp trong văn bản HTML.',
        'Giảm dung lượng bộ nhớ RAM của máy tính.'
      ],
      answer: 'B',
      solution: 'Deepfake có thể bị lợi dụng tạo video/âm thanh giả mạo gây mất an toàn thông tin và lừa đảo. Chọn B.'
    },
    {
      id: 'q_it12_4', subject: 'it', grade: 12, chapterId: 'it12-c2', unitId: 'it12-b3',
      type: 'mcq', level: 'biet', competency: 'NLa',
      content: 'Thiết bị mạng nào có chức năng định tuyến, chuyển tiếp gói tin giữa các mạng khác nhau (ví dụ từ mạng LAN ra Internet)?',
      options: [
        'Hub.',
        'Repeater.',
        'Router (Bộ định tuyến).',
        'Cáp xoắn đôi UTP.'
      ],
      answer: 'C',
      solution: 'Router làm nhiệm vụ định tuyến gói tin giữa các mạng dựa trên địa chỉ IP. Chọn C.'
    },
    {
      id: 'q_it12_5', subject: 'it', grade: 12, chapterId: 'it12-c2', unitId: 'it12-b3',
      type: 'mcq', level: 'biet', competency: 'NLa',
      content: 'Hệ thống phân giải tên miền (DNS) có nhiệm vụ chính là gì?',
      options: [
        'Mã hóa mật khẩu người dùng.',
        'Chuyển đổi tên miền dễ nhớ (như moet.gov.vn) thành địa chỉ IP tương ứng.',
        'Cung cấp sóng Wi-Fi cho thiết bị di động.',
        'Diệt virus tự động trên trình duyệt.'
      ],
      answer: 'B',
      solution: 'DNS dịch tên miền sang địa chỉ IP để các thiết bị liên lạc được trên Internet. Chọn B.'
    },
    {
      id: 'q_it12_6', subject: 'it', grade: 12, chapterId: 'it12-c2', unitId: 'it12-b3',
      type: 'mcq', level: 'hieu', competency: 'NLc',
      content: 'Trong mạng nội bộ của phòng tin học trường PTDTNT Tây Ninh gồm 30 máy tính để bàn kết nối dây với nhau, thiết bị trung tâm phù hợp nhất để kết nối 30 máy này vào cùng một mạng LAN là',
      options: [
        'Switch có số cổng phù hợp (ví dụ 32 hoặc 48 cổng).',
        'Access Point chỉ phát sóng Bluetooth.',
        'Chỉ dùng duy nhất dây USB nối tiếp giữa các máy.',
        'Ổ cứng gắn ngoài.'
      ],
      answer: 'A',
      solution: 'Switch dùng để kết nối các máy tính có dây trong cùng mạng LAN hiệu quả, hạn chế xung đột gói tin. Chọn A.'
    },
    {
      id: 'q_it12_7', subject: 'it', grade: 12, chapterId: 'it12-c3', unitId: 'it12-b6',
      type: 'mcq', level: 'biet', competency: 'NLb',
      content: 'Hành vi nào sau đây thể hiện tính nhân văn khi giao tiếp trong không gian mạng?',
      options: [
        'Chia sẻ thông tin chưa kiểm chứng để câu tương tác.',
        'Tôn trọng quyền riêng tư, dùng ngôn từ lịch sự và sẵn sàng hỗ trợ, cảm thông với người khác.',
        'Công kích ngoại hình của bạn học trong nhóm chat.',
        'Đăng tải hình ảnh riêng tư của người khác khi chưa xin phép.'
      ],
      answer: 'B',
      solution: 'Ứng xử nhân văn trên mạng là tôn trọng, lịch sự, đồng cảm và bảo vệ quyền riêng tư. Chọn B.'
    },
    {
      id: 'q_it12_8', subject: 'it', grade: 12, chapterId: 'it12-c4', unitId: 'it12-b7',
      type: 'mcq', level: 'biet', competency: 'NLc',
      content: 'Trong HTML, cặp thẻ nào dùng để tạo tiêu đề lớn nhất (cấp 1) của trang web?',
      options: [
        '&lt;h6&gt;...&lt;/h6&gt;',
        '&lt;h1&gt;...&lt;/h1&gt;',
        '&lt;p&gt;...&lt;/p&gt;',
        '&lt;title&gt;...&lt;/title&gt;'
      ],
      answer: 'B',
      solution: 'Thẻ <h1> tạo đề mục lớn nhất trong phần nội dung <body>. Chọn B.'
    },
    {
      id: 'q_it12_9', subject: 'it', grade: 12, chapterId: 'it12-c4', unitId: 'it12-b7',
      type: 'mcq', level: 'biet', competency: 'NLc',
      content: 'Thuộc tính nào của thẻ `<a>` dùng để chỉ định địa chỉ trang web đích khi tạo siêu liên kết?',
      options: ['src', 'href', 'alt', 'type'],
      answer: 'B',
      solution: 'Thẻ `<a href="url">` dùng thuộc tính `href` chỉ định đường dẫn liên kết. Chọn B.'
    },
    {
      id: 'q_it12_10', subject: 'it', grade: 12, chapterId: 'it12-c4', unitId: 'it12-b7',
      type: 'mcq', level: 'hieu', competency: 'NLc',
      content: 'Cho đoạn mã HTML sau:\n```html\n<table border="1">\n  <tr><th>Môn</th><th>Điểm</th></tr>\n  <tr><td>Toán</td><td>9.0</td></tr>\n</table>\n```\nBảng trên hiển thị có mấy hàng và mấy cột?',
      options: [
        '1 hàng, 2 cột.',
        '2 hàng, 2 cột.',
        '2 hàng, 4 cột.',
        '4 hàng, 2 cột.'
      ],
      answer: 'B',
      solution: 'Có 2 thẻ `<tr>` (2 hàng), mỗi hàng chứa 2 ô `<th>` hoặc `<td>` (2 cột). Chọn B.'
    },
    {
      id: 'q_it12_11', subject: 'it', grade: 12, chapterId: 'it12-c4', unitId: 'it12-b13',
      type: 'mcq', level: 'biet', competency: 'NLc',
      content: 'Trong CSS, kí hiệu nào đứng trước tên bộ chọn định danh (`id`)?',
      options: ['Dấu chấm (.)', 'Dấu thăng (#)', 'Dấu sao (*)', 'Dấu hai chấm (:)'],
      answer: 'B',
      solution: 'Trong CSS, bộ chọn id bắt đầu bằng `#`, bộ chọn class bắt đầu bằng `.`. Chọn B.'
    },
    {
      id: 'q_it12_12', subject: 'it', grade: 12, chapterId: 'it12-c4', unitId: 'it12-b13',
      type: 'mcq', level: 'hieu', competency: 'NLc',
      content: 'Cho quy tắc CSS:\n```css\np { color: blue; }\n.highlight { color: red; }\n```\nNếu có thẻ `<p class="highlight">Tổ Toán - Tin</p>`, chữ sẽ hiển thị màu gì?',
      options: [
        'Màu xanh dương (blue).',
        'Màu đỏ (red).',
        'Màu đen mặc định.',
        'Báo lỗi CSS không hiển thị.'
      ],
      answer: 'B',
      solution: 'Bộ chọn lớp `.highlight` có độ ưu tiên cao hơn bộ chọn tên thẻ `p`, nên chữ có màu đỏ. Chọn B.'
    },
    {
      id: 'q_it12_tf1', subject: 'it', grade: 12, chapterId: 'it12-c4', unitId: 'it12-b7',
      type: 'tf', level: 'hieu', competency: 'NLc',
      content: 'Cho đoạn mã HTML tạo biểu mẫu đăng kí câu lạc bộ Tin học của trường:\n```html\n<form action="dangki.php">\n  Họ tên: <input type="text" name="hoten"><br>\n  Khối: <input type="radio" name="khoi" value="12"> 12\n        <input type="radio" name="khoi" value="11"> 11<br>\n  <input type="submit" value="Gửi đăng kí">\n</form>\n```\nHãy xác định tính đúng/sai của các nhận xét sau:',
      tfItems: [
        { text: 'Thẻ `<form>` dùng để tạo biểu mẫu thu thập dữ liệu người dùng.', correct: true, level: 'biet', competency: 'NLc' },
        { text: 'Ô nhập Họ tên có kiểu `type="text"` cho phép nhập một dòng văn bản.', correct: true, level: 'biet', competency: 'NLc' },
        { text: 'Do hai nút `radio` có cùng thuộc tính `name="khoi"` nên người dùng có thể chọn đồng thời cả Khối 12 và Khối 11.', correct: false, level: 'hieu', competency: 'NLc' },
        { text: 'Nếu muốn cho phép người dùng chọn nhiều sở thích cùng lúc (như Lập trình, Thiết kế web), ta nên thay `type="radio"` bằng `type="checkbox"`.', correct: true, level: 'vd', competency: 'NLc' }
      ],
      solution: 'a) Đúng. b) Đúng. c) Sai (cùng `name` thì `radio` chỉ cho phép chọn tối đa 1 phương án). d) Đúng (`checkbox` cho phép chọn nhiều mục).'
    },
    {
      id: 'q_it12_tf2', subject: 'it', grade: 12, chapterId: 'it12-c6', unitId: 'it12-b22',
      type: 'tf', level: 'vd', competency: 'NLa',
      content: 'Trong buổi sinh hoạt chuyên đề tại Trường PTDTNT tỉnh Tây Ninh, thầy giáo cần kết nối máy tính xách tay với máy chiếu qua cổng HDMI và kết nối máy tính với máy in dùng chung qua mạng LAN của tổ chuyên môn. Xét các nhận định sau:',
      tfItems: [
        { text: 'Cáp HDMI có khả năng truyền đồng thời cả tín hiệu hình ảnh độ nét cao và âm thanh.', correct: true, level: 'biet', competency: 'NLa' },
        { text: 'Để chia sẻ máy in qua mạng LAN, máy tính cắm trực tiếp máy in phải được bật và mở quyền chia sẻ máy in (Share this printer).', correct: true, level: 'hieu', competency: 'NLa' },
        { text: 'Khi máy chiếu đã cắm cáp HDMI nhưng chưa lên hình, nhấn tổ hợp phím Windows + P trên Windows để chọn chế độ Duplicate hoặc Extend là thao tác đúng.', correct: true, level: 'hieu', competency: 'NLa' },
        { text: 'Nếu máy tính khác không cùng mạng LAN và không có kết nối mạng vẫn có thể in trực tiếp qua máy in chia sẻ nội bộ đó.', correct: false, level: 'vd', competency: 'NLc' }
      ],
      solution: 'a) Đúng. b) Đúng. c) Đúng. d) Sai (chia sẻ máy in LAN yêu cầu các máy phải kết nối chung mạng LAN/Wi-Fi nội bộ).'
    },

    // ================= TIN HỌC 10 PYTHON =================
    {
      id: 'q_it10_1', subject: 'it', grade: 10, chapterId: 'it10-c5', unitId: 'it10-b19',
      type: 'mcq', level: 'hieu', competency: 'NLc',
      content: 'Kết quả in ra màn hình của đoạn chương trình Python sau là gì?\n```python\ns = 0\nfor i in range(1, 6):\n    if i % 2 == 0:\n        s = s + i\nprint(s)\n```',
      options: ['6', '9', '15', '2'],
      answer: 'A',
      solution: '`range(1, 6)` gồm 1, 2, 3, 4, 5. Các số chẵn là 2 và 4 nên `s = 2 + 4 = 6`. Chọn A.'
    },

    // ================= TIN HỌC 11 CSDL & ICT =================
    {
      id: 'q_it11_1', subject: 'it', grade: 11, chapterId: 'it11-c4', unitId: 'it11-b14',
      type: 'mcq', level: 'hieu', competency: 'NLc',
      content: 'Cho bảng `HOCSINH(MaHS, HoTen, Lop, DiemTB)`. Câu lệnh SQL nào sau đây lấy ra họ tên và điểm trung bình của các học sinh lớp `11A1` có `DiemTB >= 8.0`?',
      options: [
        '```sql\nSELECT HoTen, DiemTB FROM HOCSINH WHERE Lop = "11A1" AND DiemTB >= 8.0;\n```',
        '```sql\nSELECT * FROM HOCSINH WHERE Lop = "11A1" OR DiemTB >= 8.0;\n```',
        '```sql\nINSERT INTO HOCSINH VALUES ("11A1", 8.0);\n```',
        '```sql\nUPDATE HOCSINH SET DiemTB = 8.0 WHERE Lop = "11A1";\n```'
      ],
      answer: 'A',
      solution: 'Dùng `SELECT HoTen, DiemTB` kết hợp điều kiện `AND` trong mệnh đề `WHERE`. Chọn A.'
    }
  ];

  // Gắn SVG cho câu hỏi Toán 12 có graphConfig
  SAMPLE_QUESTIONS.forEach(q => {
    if (q.graphConfig && window.ExamApp.GraphBuilder) {
      q.svg = window.ExamApp.GraphBuilder.buildFunctionGraphSvg(q.graphConfig);
    }
  });

  // 2 Hồ sơ mẫu khởi tạo (Toán 10 HK1 & Tin 12 ICT HK1)
  function createSampleProfiles() {
    return [
      {
        id: 'prof_toan10_hk1',
        updatedAt: '2025-12-01T08:00:00Z',
        meta: {
          department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH',
          school: 'TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH',
          group: 'TỔ TOÁN – TIN',
          subject: 'math',
          levelSchool: 'THPT',
          grade: 10,
          itTrack: 'ICT',
          semester: 'hk1',
          examType: 'KIỂM TRA CUỐI KÌ I',
          schoolYear: '2026-2027',
          duration: 90,
          referenceDoc: 'Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 và Công văn số 471/SGDĐT-GDPT ngày 22/8/2025 của Sở GD&ĐT Tây Ninh',
          presetId: 'THPT_7_3',
          tfScoringMode: 'tnthpt_2026',
          weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 1.0 },
          targets: { mcqCount: 12, tfCount: 2, shortCount: 4, essayCount: 3 },
          targetLevels: { biet: 40, hieu: 30, vd: 30 }
        },
        matrixRows: [
          {
            id: 'r_m10_1', chapterId: 'm10-c1', chapterName: 'Chương I. Mệnh đề và Tập hợp',
            unitId: 'm10-b1', unitName: 'Bài 1. Mệnh đề',
            counts: { mcq: { biet: 2, hieu: 0, vd: 0 }, tf: { biet: 0, hieu: 0, vd: 0 }, short: { biet: 0, hieu: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết được mệnh đề toán học, mệnh đề chứa biến và phủ định mệnh đề chứa kí hiệu ∀, ∃.', hieu: '', vd: '' },
            compCodes: { 'mcq-biet': 'TD' }
          },
          {
            id: 'r_m10_2', chapterId: 'm10-c1', chapterName: 'Chương I. Mệnh đề và Tập hợp',
            unitId: 'm10-b2', unitName: 'Bài 2. Tập hợp và các phép toán trên tập hợp',
            counts: { mcq: { biet: 1, hieu: 1, vd: 0 }, tf: { biet: 0, hieu: 0, vd: 0 }, short: { biet: 0, hieu: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Biết tìm giao, hợp của hai tập hợp dưới dạng liệt kê.', hieu: '- Thực hiện được các phép toán giao, hợp, hiệu trên tập con của R.', vd: '' },
            compCodes: { 'mcq-biet': 'TD', 'mcq-hieu': 'GQ' }
          },
          {
            id: 'r_m10_3', chapterId: 'm10-c2', chapterName: 'Chương II. Bất phương trình và hệ bất phương trình bậc nhất hai ẩn',
            unitId: 'm10-b3', unitName: 'Bài 3. Bất phương trình bậc nhất hai ẩn',
            counts: { mcq: { biet: 2, hieu: 0, vd: 0 }, tf: { biet: 0, hieu: 0, vd: 0 }, short: { biet: 0, hieu: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết được bất phương trình bậc nhất hai ẩn và một cặp số là nghiệm.', hieu: '', vd: '' },
            compCodes: { 'mcq-biet': 'TD, GQ' }
          },
          {
            id: 'r_m10_4', chapterId: 'm10-c2', chapterName: 'Chương II. Bất phương trình và hệ bất phương trình bậc nhất hai ẩn',
            unitId: 'm10-b4', unitName: 'Bài 4. Hệ bất phương trình bậc nhất hai ẩn',
            counts: { mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, short: { biet: 0, hieu: 0, vdt: 1, vdc: 0, vd: 1 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 1, vd: 1 } },
            essayPoints: 1.0,
            yccd: { biet: '', hieu: '', vd: '- Vận dụng được hệ bất phương trình bậc nhất hai ẩn giải bài toán tối ưu trong thực tiễn.' },
            compCodes: { 'short-vd': 'MH', 'essay-vd': 'MH' }
          },
          {
            id: 'r_m10_5', chapterId: 'm10-c3', chapterName: 'Chương III. Hệ thức lượng trong tam giác',
            unitId: 'm10-b6', unitName: 'Bài 6. Hệ thức lượng trong tam giác',
            counts: { mcq: { biet: 1, hieu: 1, vdt: 0, vdc: 0, vd: 0 }, tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, short: { biet: 1, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 1, vdc: 0, vd: 1 } },
            essayPoints: 1.0,
            yccd: { biet: '- Nhận biết được định lí sin, định lí côsin và công thức diện tích tam giác.', hieu: '- Tính được cạnh, góc tam giác nhờ định lí côsin, sin.', vd: '- Vận dụng hệ thức lượng đo đạc khoảng cách thực tiễn.' },
            compCodes: { 'mcq-biet': 'TD', 'mcq-hieu': 'GQ', 'short-biet': 'MH', 'essay-vd': 'MH' }
          },
          {
            id: 'r_m10_6', chapterId: 'm10-c4', chapterName: 'Chương IV. Vectơ',
            unitId: 'm10-b7', unitName: 'Bài 7. Các khái niệm mở đầu',
            counts: { mcq: { biet: 1, hieu: 0, vd: 0 }, tf: { biet: 0, hieu: 0, vd: 0 }, short: { biet: 0, hieu: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết được hai vectơ bằng nhau, cùng phương, cùng hướng.', hieu: '', vd: '' },
            compCodes: { 'mcq-biet': 'TD' }
          },
          {
            id: 'r_m10_7', chapterId: 'm10-c4', chapterName: 'Chương IV. Vectơ',
            unitId: 'm10-b8', unitName: 'Bài 8. Tổng và hiệu của hai vectơ',
            counts: { mcq: { biet: 1, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, tf: { biet: 2, hieu: 1, vdt: 1, vdc: 0, vd: 1 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 1, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 1.0,
            yccd: { biet: '- Nhận biết được quy tắc ba điểm, quy tắc trung điểm.', hieu: '- Thực hiện được tổng, hiệu và biểu diễn vectơ.', vd: '- Vận dụng tính độ dài tổng vectơ.' },
            compCodes: { 'mcq-biet': 'TD', 'tf-biet': 'TD', 'tf-hieu': 'GQ', 'tf-vd': 'GQ', 'essay-hieu': 'GQ' }
          },
          {
            id: 'r_m10_8', chapterId: 'm10-c4', chapterName: 'Chương IV. Vectơ',
            unitId: 'm10-b11', unitName: 'Bài 11. Tích vô hướng của hai vectơ',
            counts: { mcq: { biet: 0, hieu: 1, vd: 0 }, tf: { biet: 0, hieu: 0, vd: 0 }, short: { biet: 0, hieu: 1, vd: 0 }, essay: { biet: 0, hieu: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '', hieu: '- Tính được tích vô hướng hai vectơ cơ bản.', vd: '- Vận dụng tích vô hướng tính độ dài tổng hợp.' },
            compCodes: { 'mcq-hieu': 'GQ', 'short-hieu': 'GQ' }
          },
          {
            id: 'r_m10_9', chapterId: 'm10-c5', chapterName: 'Chương V. Các số đặc trưng của mẫu số liệu không ghép nhóm',
            unitId: 'm10-b12', unitName: 'Bài 12. Số gần đúng và sai số',
            counts: { mcq: { biet: 0, hieu: 0, vd: 0 }, tf: { biet: 0, hieu: 0, vd: 0 }, short: { biet: 1, hieu: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Xác định được số quy tròn của số gần đúng với độ chính xác cho trước.', hieu: '', vd: '' },
            compCodes: { 'short-biet': 'TD' }
          },
          {
            id: 'r_m10_10', chapterId: 'm10-c5', chapterName: 'Chương V. Các số đặc trưng của mẫu số liệu không ghép nhóm',
            unitId: 'm10-b13', unitName: 'Bài 13. Các số đặc trưng đo xu thế trung tâm',
            counts: { mcq: { biet: 1, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, tf: { biet: 1, hieu: 2, vdt: 1, vdc: 0, vd: 1 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Biết được số trung bình và mốt của mẫu số liệu.', hieu: '- Tính được trung vị, khoảng biến thiên.', vd: '- Vận dụng tính được tứ phân vị và nhận xét phân tán.' },
            compCodes: { 'mcq-biet': 'TD', 'tf-biet': 'TD', 'tf-hieu': 'GQ', 'tf-vd': 'GQ' }
          }
        ],
        // Gán sẵn toàn bộ câu hỏi mẫu vào Đề mẫu Toán 10 để chạy thử ngay
        assignedQuestions: {
          mcq: ['q_m10_1', 'q_m10_2', 'q_m10_3', 'q_m10_4', 'q_m10_5', 'q_m10_6', 'q_m10_7', 'q_m10_8', 'q_m10_9', 'q_m10_10', 'q_m10_11', 'q_m10_12'],
          tf: ['q_m10_tf1', 'q_m10_tf2'],
          short: ['q_m10_s1', 'q_m10_s2', 'q_m10_s4', 'q_m10_s3'],
          essay: ['q_m10_e1', 'q_m10_e3', 'q_m10_e2']
        },
        mixedVariants: []
      },

      {
        id: 'prof_tin12_ict_hk1',
        updatedAt: '2025-12-01T08:30:00Z',
        meta: {
          department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO TÂY NINH',
          school: 'TRƯỜNG PHỔ THÔNG DÂN TỘC NỘI TRÚ TỈNH TÂY NINH',
          group: 'TỔ TOÁN – TIN',
          subject: 'it',
          levelSchool: 'THPT',
          grade: 12,
          itTrack: 'ICT',
          semester: 'hk1',
          examType: 'KIỂM TRA CUỐI KÌ I',
          schoolYear: '2026-2027',
          duration: 45,
          referenceDoc: 'Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 của Bộ GD&ĐT',
          presetId: 'TIN_THPT_100TN',
          tfScoringMode: 'tnthpt_2026',
          weights: { mcq: 0.25, tf: 0.25, short: 0.5, essayDefault: 0 },
          targets: { mcqCount: 24, tfCount: 4, shortCount: 0, essayCount: 0 },
          targetLevels: { biet: 40, hieu: 30, vd: 30 }
        },
        matrixRows: [
          {
            id: 'r_it12_1', chapterId: 'it12-c1', chapterName: 'Chủ đề 1. Máy tính và xã hội tri thức – Trí tuệ nhân tạo (AI)',
            unitId: 'it12-b1', unitName: 'Bài 1. Làm quen với Trí tuệ nhân tạo',
            counts: { mcq: { biet: 3, hieu: 2, vdt: 1, vdc: 0, vd: 1 }, tf: { biet: 1, hieu: 1, vdt: 1, vdc: 1, vd: 2 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết khái niệm AI, ANI, AGI và các đặc trưng của AI.', hieu: '- Phân tích ứng dụng tiêu biểu của AI trong đời sống.', vd: '- Đánh giá rủi ro đạo đức, deepfake khi sử dụng AI.' },
            compCodes: { 'mcq-biet': 'NLa', 'mcq-hieu': 'NLa', 'mcq-vd': 'NLb', 'tf-biet': 'NLa', 'tf-hieu': 'NLa', 'tf-vd': 'NLb' }
          },
          {
            id: 'r_it12_2', chapterId: 'it12-c2', chapterName: 'Chủ đề 2. Mạng máy tính và Internet',
            unitId: 'it12-b3', unitName: 'Bài 3. Một số thiết bị mạng thông dụng',
            counts: { mcq: { biet: 3, hieu: 2, vdt: 1, vdc: 0, vd: 1 }, tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết chức năng Switch, Router, AP và DNS.', hieu: '- Phân biệt vai trò Switch và Router.', vd: '- Chọn thiết bị và thiết kế sơ đồ LAN thực tế.' },
            compCodes: { 'mcq-biet': 'NLa', 'mcq-hieu': 'NLa', 'mcq-vd': 'NLc' }
          },
          {
            id: 'r_it12_3', chapterId: 'it12-c3', chapterName: 'Chủ đề 3. Đạo đức, pháp luật và văn hóa số',
            unitId: 'it12-b6', unitName: 'Bài 6. Giao tiếp và ứng xử trong không gian mạng',
            counts: { mcq: { biet: 2, hieu: 1, vdt: 1, vdc: 0, vd: 1 }, tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết biểu hiện ứng xử nhân văn trên mạng.', hieu: '- Giải thích tác hại của giao tiếp thiếu văn hóa.', vd: '- Đề xuất ứng xử chuẩn mực trong tình huống mạng.' },
            compCodes: { 'mcq-biet': 'NLb', 'mcq-hieu': 'NLb', 'mcq-vd': 'NLb' }
          },
          {
            id: 'r_it12_4', chapterId: 'it12-c4', unitId: 'it12-b7', unitName: 'Bài 7–9. HTML, Cấu trúc trang web, Định dạng văn bản và Tạo danh sách, Bảng',
            counts: { mcq: { biet: 2, hieu: 2, vdt: 0, vdc: 0, vd: 0 }, tf: { biet: 2, hieu: 1, vdt: 1, vdc: 0, vd: 1 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết các thẻ HTML cơ bản (h1, a, table, form, input).', hieu: '- Đọc hiểu kết quả hiển thị bảng và biểu mẫu HTML.', vd: '- Lựa chọn thẻ HTML phù hợp yêu cầu thu thập dữ liệu.' },
            compCodes: { 'mcq-biet': 'NLc', 'mcq-hieu': 'NLc', 'tf-biet': 'NLc', 'tf-hieu': 'NLc', 'tf-vd': 'NLc' }
          },
          {
            id: 'r_it12_5', chapterId: 'it12-c4', unitId: 'it12-b13', unitName: 'Bài 13–15. Khái niệm CSS, Định dạng văn bản và Bộ chọn lớp (Class), Định danh (ID)',
            counts: { mcq: { biet: 1, hieu: 1, vdt: 1, vdc: 1, vd: 2 }, tf: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết bộ chọn id (#) và class (.).', hieu: '- Xác định kết quả hiển thị theo độ ưu tiên CSS.', vd: '- Viết quy tắc CSS định dạng bố cục.' },
            compCodes: { 'mcq-biet': 'NLc', 'mcq-hieu': 'NLc', 'mcq-vd': 'NLc' }
          },
          {
            id: 'r_it12_6', chapterId: 'it12-c6', unitId: 'it12-b22', unitName: 'Bài 22 & 23. Thực hành kết nối các thiết bị số (USB, HDMI, Bluetooth, Mạng) (ICT)',
            counts: { mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, tf: { biet: 1, hieu: 1, vdt: 1, vdc: 1, vd: 2 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết cổng HDMI, USB và giao thức kết nối.', hieu: '- Giải thích quy trình chia sẻ máy in LAN, trình chiếu.', vd: '- Xử lí sự cố kết nối thiết bị số thực tế.' },
            compCodes: { 'tf-biet': 'NLa', 'tf-hieu': 'NLa', 'tf-vd': 'NLc' }
          },
          {
            id: 'r_it12_7', chapterId: 'it12-c7', unitId: 'it12-b24', unitName: 'Bài 24–27. Phần mềm tạo trang web, Xây dựng phần đầu, phần thân, thanh điều hướng và chân trang (ICT)',
            counts: { mcq: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, tf: { biet: 1, hieu: 1, vdt: 1, vdc: 1, vd: 2 }, short: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 }, essay: { biet: 0, hieu: 0, vdt: 0, vdc: 0, vd: 0 } },
            essayPoints: 0,
            yccd: { biet: '- Nhận biết các bước lập kế hoạch xây dựng website.', hieu: '- Phân biệt vai trò Header, Navigation bar và Footer.', vd: '- Thiết kế bố cục website và nhúng biểu mẫu/video thực tế.' },
            compCodes: { 'tf-biet': 'NLd', 'tf-hieu': 'NLd', 'tf-vd': 'NLc' }
          }
        ],
        assignedQuestions: {
          mcq: ['q_it12_1', 'q_it12_2', 'q_it12_3', 'q_it12_4', 'q_it12_5', 'q_it12_6', 'q_it12_7', 'q_it12_8', 'q_it12_9', 'q_it12_10', 'q_it12_11', 'q_it12_12'],
          tf: ['q_it12_tf1', 'q_it12_tf2'],
          short: [],
          essay: []
        },
        mixedVariants: []
      }
    ];
  }

  ExamApp.SampleBank = {
    SAMPLE_QUESTIONS,
    createSampleProfiles
  };
})();
