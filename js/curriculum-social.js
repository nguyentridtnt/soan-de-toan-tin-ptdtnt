window.ExamApp = window.ExamApp || {};
window.ExamApp.Curriculum = window.ExamApp.Curriculum || {};

(function () {
  function u(id, name, biet, hieu, vd) {
    return {
      id,
      name,
      yccd: {
        biet: Array.isArray(biet) ? biet : [biet],
        hieu: Array.isArray(hieu) ? hieu : [hieu],
        vd: Array.isArray(vd) ? vd : [vd]
      }
    };
  }

  // ==================== 6. NGỮ VĂN (LỚP 6–12 – KNTT) ====================
  const litCurriculum = {
    6: [
      { id: 'lit6-c1', name: 'Học kì I: Truyện đồng thoại, Thơ có yếu tố tự sự – miêu tả, Kí & Truyền thuyết', semester: 'hk1', units: [
        u('lit6-b1', 'Bài 1–2. Tôi và các bạn – Gõ cửa trái tim (Truyện đồng thoại, Thơ)', 'Nhận biết được người kể chuyện ngôi thứ nhất/ba, nhân vật, chi tiết tiêu biểu, vần nhịp thơ và biện pháp tu từ so sánh, nhân hóa.', 'Phân tích được tính cách nhân vật, tình cảm của tác giả và tác dụng của từ láy, biện pháp tu từ.', 'Viết được bài văn kể lại một trải nghiệm đáng nhớ và đoạn văn ghi lại cảm xúc về bài thơ có yếu tố tự sự, miêu tả.'),
        u('lit6-b2', 'Bài 3–4. Yêu thương và chia sẻ – Quê hương yêu dấu (Truyện ngắn, Thơ lục bát)', 'Nhận biết đặc điểm thể thơ lục bát, cốt truyện, chi tiết tiêu biểu và biện pháp tu từ ẩn dụ, hoán dụ.', 'Giải thích được ý nghĩa chi tiết, hình ảnh và thông điệp yêu thương quê hương, gia đình.', 'Viết được bài văn kể lại một trải nghiệm gần gũi hoặc đoạn văn nêu cảm xúc về bài thơ lục bát.'),
        u('lit6-b2b', 'Bài 5. Những nẻo đường xứ sở (Hồi kí, Du kí)', 'Nhận biết đặc điểm của hồi kí, du kí, ngôi kể thứ nhất và cụm danh từ/động từ.', 'Phân tích vẻ đẹp cảnh sắc thiên nhiên và cảm xúc của tác giả trong văn bản kí.', 'Viết được bài văn tả cảnh sinh hoạt gần gũi, giàu cảm xúc.')
      ]},
      { id: 'lit6-c2', name: 'Học kì II: Truyền thuyết – Cổ tích, Nghị luận, Văn bản thông tin', semester: 'hk2', units: [
        u('lit6-b3', 'Bài 6–7. Chuyện kể về những người anh hùng – Thế giới cổ tích', 'Nhận biết đặc trưng cốt truyện, nhân vật, yếu tố kì ảo của truyền thuyết và truyện cổ tích.', 'Phân tích ý nghĩa yếu tố kì ảo, phẩm chất nhân vật và ước mơ công lí của nhân dân.', 'Viết được bài văn đóng vai nhân vật kể lại một truyện truyền thuyết hoặc cổ tích.'),
        u('lit6-b4', 'Bài 8. Khác biệt và gần gũi (Văn bản nghị luận)', 'Nhận biết được ý kiến, lí lẽ và bằng chứng trong văn bản nghị luận.', 'Phân tích mối liên hệ giữa ý kiến – lí lẽ – bằng chứng để làm rõ vấn đề.', 'Viết được bài văn trình bày ý kiến về một hiện tượng đời sống.'),
        u('lit6-b4b', 'Bài 9. Trái Đất – Ngôi nhà chung (Văn bản thông tin)', 'Nhận biết sa-pô, đề mục, hình ảnh, số liệu và cách triển khai văn bản thông tin.', 'Đánh giá mục đích và thông điệp bảo vệ hành tinh xanh của văn bản thông tin.', 'Viết được bài văn thuyết minh thuật lại một sự kiện hoặc lễ hội.')
      ]}
    ],
    7: [
      { id: 'lit7-c1', name: 'Học kì I: Truyện, Thơ bốn chữ – năm chữ, Tùy bút – Tản văn và Nghị luận văn học', semester: 'hk1', units: [
        u('lit7-b1', 'Bài 1–3. Bầu trời tuổi thơ – Khúc nhạc tâm hồn – Cội nguồn yêu thương', 'Nhận biết đặc điểm đề tài, cốt truyện, nhân vật, thể thơ 4–5 chữ, phó từ và biện pháp tu từ nói giảm nói tránh, điệp ngữ.', 'Phân tích được tâm trạng, phẩm chất nhân vật và giá trị biểu cảm của hình ảnh thơ.', 'Viết được bài văn phân tích đặc điểm nhân vật trong tác phẩm văn học và đoạn văn ghi lại cảm xúc về bài thơ.'),
        u('lit7-b2', 'Bài 4–5. Giai điệu đất nước – Màu sắc trăm miền (Thơ, Tùy bút, Tản văn)', 'Nhận biết chất trữ tình, cái tôi tác giả trong tùy bút – tản văn và đặc điểm ngôn ngữ vùng miền.', 'Phân tích vẻ đẹp thiên nhiên, văn hóa quê hương và giá trị của biện pháp tu từ.', 'Viết được bài văn biểu cảm về con người hoặc sự việc gắn bó.'),
        u('lit7-b2b', 'Ôn tập Tiếng Việt & Làm văn HK I (Số từ, Phó từ, Biện pháp tu từ)', 'Nhận diện chính xác số từ, phó từ, biện pháp tu từ nói quá, nói giảm nói tránh và phép liên kết.', 'Giải thích tác dụng diễn đạt của các phương tiện ngôn ngữ trong ngữ cảnh.', 'Vận dụng viết đoạn văn cảm thụ văn học chuẩn ngữ pháp và giàu hình ảnh.')
      ]},
      { id: 'lit7-c2', name: 'Học kì II: Truyện ngụ ngôn – Tục ngữ, Truyện khoa học viễn tưởng, Nghị luận xã hội và Văn bản thông tin', semester: 'hk2', units: [
        u('lit7-b3', 'Bài 6–7. Bài học cuộc sống – Thế giới viễn tưởng', 'Nhận biết đặc trưng truyện ngụ ngôn, tục ngữ, truyện khoa học viễn tưởng và phép liên kết, thành ngữ.', 'Giải thích bài học đạo lí từ ngụ ngôn/tục ngữ và ý nghĩa yếu tố tưởng tượng khoa học.', 'Viết được bài văn nghị luận về một vấn đề trong đời sống (trình bày ý kiến tán thành/phản đối).'),
        u('lit7-b4', 'Bài 8–9. Trải nghiệm để trưởng thành – Hòa điệu với tự nhiên (Nghị luận, Văn bản thông tin)', 'Nhận biết luận điểm, lí lẽ, bằng chứng và cách triển khai văn bản thông tin giới thiệu quy tắc/luật lệ.', 'Đánh giá được sức thuyết phục của lí lẽ, bằng chứng và thông điệp bảo vệ thiên nhiên.', 'Viết được bài văn thuyết minh về một quy tắc hoặc luật lệ trong trò chơi hay hoạt động.')
      ]}
    ],
    8: [
      { id: 'lit8-c1', name: 'Học kì I: Truyện lịch sử, Thơ Đường luật, Nghị luận xã hội, Hài kịch và Truyện cười', semester: 'hk1', units: [
        u('lit8-b1', 'Bài 1–2. Câu chuyện của lịch sử – Vẻ đẹp cổ điển (Truyện lịch sử, Thơ Đường luật)', 'Nhận biết bối cảnh lịch sử, cốt truyện đa tuyến, niêm – luật – đối trong thơ thất ngôn bát cú/tứ tuyệt Đường luật.', 'Phân tích hình tượng nhân vật lịch sử, bút pháp tả cảnh ngụ tình và tác dụng đảo ngữ, câu hỏi tu từ.', 'Viết được bài văn kể lại chuyến đi/hoạt động xã hội và bài văn phân tích một tác phẩm thơ trào phúng/Đường luật.'),
        u('lit8-b2', 'Bài 3. Lời sông núi (Văn bản nghị luận)', 'Nhận biết luận đề, luận điểm, lí lẽ và bằng chứng trong văn nghị luận trung đại và hiện đại.', 'Phân tích nghệ thuật lập luận chặt chẽ, giàu sức thuyết phục của văn bản nghị luận.', 'Viết được bài văn nghị luận về một vấn đề đời sống (con người trong mối quan hệ với cộng đồng, đất nước).'),
        u('lit8-b2b', 'Bài 4–5. Tiếng cười trào phúng trong thơ – Những câu chuyện hài (Thơ trào phúng, Hài kịch, Truyện cười)', 'Nhận biết đối tượng trào phúng, thủ pháp gây cười, xung đột và lời thoại trong hài kịch.', 'Phân tích ý nghĩa phê phán thói hư tật xấu qua tiếng cười châm biếm.', 'Viết được bài văn phân tích một tác phẩm thơ trào phúng hoặc truyện cười.')
      ]},
      { id: 'lit8-c2', name: 'Học kì II: Truyện, Thơ tự do, Nghị luận văn học và Văn bản thông tin', semester: 'hk2', units: [
        u('lit8-b3', 'Bài 6–7. Chân dung cuộc sống – Tin yêu và ước vọng (Truyện ngắn, Thơ tự do)', 'Nhận biết chi tiết nghệ thuật, điểm nhìn kể chuyện, mạch cảm xúc thơ tự do và thành phần biệt lập trong câu.', 'Phân tích diễn biến tâm lí nhân vật và cảm hứng chủ đạo của tác phẩm.', 'Viết được bài văn phân tích một tác phẩm truyện hoặc bài thơ tự do.'),
        u('lit8-b4', 'Bài 8–10. Nhà văn và trang viết – Hôm nay và ngày mai – Sách người bạn đồng hành', 'Nhận biết cách trình bày thông tin theo quan hệ nhân quả, phương tiện phi ngôn ngữ và cấu trúc bài nghị luận văn học.', 'Đánh giá vai trò của thông tin khách quan, biểu đồ/hình ảnh trong văn bản thông tin giải thích hiện tượng tự nhiên.', 'Viết được văn bản thuyết minh giải thích một hiện tượng tự nhiên hoặc giới thiệu một cuốn sách.')
      ]}
    ],
    9: [
      { id: 'lit9-c1', name: 'Học kì I: Truyện truyền kì, Truyện thơ Nôm, Thơ song thất lục bát và Nghị luận', semester: 'hk1', units: [
        u('lit9-b1', 'Bài 1–2. Thế giới kì ảo – Những cung bậc tâm trạng (Truyện truyền kì, Thơ song thất lục bát)', 'Nhận biết đặc trưng truyện truyền kì, thơ song thất lục bát và điển tích, điển cố.', 'Phân tích giá trị nhân đạo, nghệ thuật miêu tả nội tâm và giá trị biểu cảm của vần nhịp.', 'Viết được bài văn nghị luận phân tích một tác phẩm văn học (thơ song thất lục bát hoặc truyện truyền kì).'),
        u('lit9-b1b', 'Bài 3. Hồn nước nằm trong tiếng mẹ cha (Truyện thơ Nôm: Truyện Kiều, Lục Vân Tiên)', 'Nhận biết cốt truyện, nhân vật, bút pháp ước lệ tượng trưng và ngôn ngữ bác học – bình dân trong truyện thơ Nôm.', 'Phân tích nghệ thuật tả cảnh ngụ tình, khắc họa nhân vật và giá trị hiện thực – nhân đạo.', 'Viết được bài văn nghị luận phân tích một đoạn trích truyện thơ Nôm.'),
        u('lit9-b2', 'Bài 4–5. Khám phá vẻ đẹp văn chương – Đối diện với nỗi đau (Nghị luận văn học, Bi kịch)', 'Nhận biết đặc trưng xung đột bi kịch, hành động kịch và hệ thống luận điểm trong văn bản nghị luận văn học.', 'Phân tích chiều sâu bi kịch nhân vật và cách lập luận của người viết nghị luận.', 'Viết được bài văn nghị luận về một vấn đề cần giải quyết trong đời sống học sinh.')
      ]},
      { id: 'lit9-c2', name: 'Học kì II: Truyện trinh thám, Thơ 8 chữ – Thơ hiện đại, Văn bản thông tin và Tổng hợp ôn thi vào 10', semester: 'hk2', units: [
        u('lit9-b3', 'Bài 6–7. Giải mã những bí mật – Hồn thơ muôn điệu (Truyện trinh thám, Thơ hiện đại)', 'Nhận biết đặc trưng cốt truyện trinh thám, không gian – thời gian, vần nhịp thơ 8 chữ và cách dẫn trực tiếp/gián tiếp.', 'Phân tích nghệ thuật xây dựng tình huống bất ngờ, mạch cảm xúc và hình ảnh biểu tượng trong thơ.', 'Viết được bài văn phân tích một tác phẩm thơ hoặc truyện ngắn hiện đại.'),
        u('lit9-b4', 'Bài 8–9. Tiếng nói của lương tri – Đi suốt đường dài (Nghị luận xã hội, Văn bản thông tin)', 'Nhận biết luận đề, lí lẽ, bằng chứng và cách tích hợp thông tin trong văn bản giới thiệu danh lam thắng cảnh/di tích.', 'Đánh giá tính thuyết phục của văn bản nghị luận về vấn đề xã hội đương đại.', 'Viết được bài văn nghị luận xã hội về một vấn đề có ý nghĩa và bài thuyết minh về danh lam thắng cảnh.')
      ]}
    ],
    10: [
      { id: 'lit10-c1', name: 'Học kì I: Thần thoại – Sử thi, Thơ Đường luật – Thơ Haiku, Chèo – Tuồng và Nghị luận', semester: 'hk1', units: [
        u('lit10-b1', 'Bài 1–2. Sức hấp dẫn của truyện kể – Vẻ đẹp của thơ ca (Thần thoại, Sử thi, Thơ)', 'Nhận biết không gian, thời gian sử thi, nhân vật anh hùng, chủ thể trữ tình, vần nhịp và lỗi dùng từ, trật tự từ.', 'Phân tích được sức hấp dẫn của cốt truyện, chi tiết kì ảo, hình ảnh thơ và thông điệp nhân sinh.', 'Viết được bài văn nghị luận phân tích, đánh giá một tác phẩm truyện hoặc một bài thơ.'),
        u('lit10-b2', 'Bài 3–4. Nghệ thuật thuyết phục trong văn nghị luận – Sức sống của sử thi', 'Nhận biết luận đề, luận điểm, thao tác lập luận và đặc trưng sử thi anh hùng.', 'Phân tích nghệ thuật lập luận thuyết phục và vẻ đẹp lí tưởng cộng đồng trong sử thi.', 'Viết được bài luận thuyết phục người khác từ bỏ một thói quen hay quan niệm.'),
        u('lit10-b2b', 'Bài 5. Tích trò sân khấu dân gian (Chèo, Tuồng)', 'Nhận biết đặc trưng tích trò, nhân vật điển hình, lời thoại và tính ước lệ của chèo, tuồng.', 'Phân tích xung đột kịch và giá trị văn hóa của nghệ thuật sân khấu dân gian Việt Nam.', 'Viết được báo cáo nghiên cứu đơn giản về một vấn đề văn hóa – văn học dân gian.')
      ]},
      { id: 'lit10-c2', name: 'Học kì II: Nguyễn Trãi, Quyền năng người kể chuyện, Thế giới đa dạng của thông tin và Hành trang cuộc sống', semester: 'hk2', units: [
        u('lit10-b3', 'Bài 6. Nguyễn Trãi – “Dành còn để trợ dân này”', 'Nhận biết cuộc đời, sự nghiệp văn học Nguyễn Trãi, đặc điểm văn chính luận và thơ Nôm Đường luật.', 'Phân tích tư tưởng nhân nghĩa, yêu nước và vẻ đẹp tâm hồn thanh cao của Nguyễn Trãi.', 'Viết được bài văn nghị luận về một vấn đề xã hội gắn với truyền thống nhân nghĩa.'),
        u('lit10-b3b', 'Bài 7. Quyền năng của người kể chuyện (Truyện ngắn hiện đại)', 'Nhận biết ngôi kể, điểm nhìn trần thuật, lời người kể chuyện và lời nhân vật.', 'Phân tích vai trò của điểm nhìn và nghệ thuật trần thuật trong truyện ngắn hiện đại.', 'Viết được bài văn nghị luận phân tích, đánh giá chủ đề và nhân vật của một tác phẩm truyện.'),
        u('lit10-b4', 'Bài 8–9. Thế giới đa dạng của thông tin – Hành trang cuộc sống', 'Nhận biết bố cục, dữ liệu sơ cấp/thứ cấp, phương tiện phi ngôn ngữ trong văn bản thông tin tổng hợp.', 'Đánh giá độ tin cậy, thái độ của người viết và rút ra bài học phát triển bản thân.', 'Viết được bài luận về bản thân hoặc văn bản nội quy, hướng dẫn nơi công cộng.')
      ]}
    ],
    11: [
      { id: 'lit11-c1', name: 'Học kì I: Truyện ngắn, Thơ có yếu tố tượng trưng, Cấu tứ, Văn bản nghị luận và Truyện thơ', semester: 'hk1', units: [
        u('lit11-b1', 'Bài 1–2. Câu chuyện và điểm nhìn trong truyện kể – Cấu tứ và hình ảnh trong thơ trữ tình', 'Nhận biết sự dịch chuyển điểm nhìn, lời nửa trực tiếp, cấu tứ và yếu tố tượng trưng trong thơ trữ tình.', 'Phân tích tác dụng của điểm nhìn trần thuật, cấu tứ độc đáo và hệ thống hình ảnh biểu tượng.', 'Viết được bài văn nghị luận về một tác phẩm truyện (nghệ thuật kể chuyện) hoặc một tác phẩm thơ.'),
        u('lit11-b2', 'Bài 3–4. Cấu trúc của văn bản nghị luận – Tự sự trong truyện thơ dân gian và thơ trữ tình', 'Nhận biết mối quan hệ luận đề – luận điểm – lí lẽ – bằng chứng và đặc trưng truyện thơ dân gian.', 'Phân tích cách tổ chức lập luận chặt chẽ và yếu tố tự sự trong thơ trữ tình.', 'Viết được bài văn nghị luận về một vấn đề xã hội (hình thành lối sống tích cực trong xã hội hiện đại).'),
        u('lit11-b2b', 'Bài 5. Nhân vật và xung đột trong bi kịch', 'Nhận biết đặc trưng thể loại bi kịch, xung đột cao độ và hiệu ứng thanh lọc (catharsis).', 'Phân tích diễn biến nội tâm, tính cách và tầm vóc nhân vật bi kịch.', 'Viết được báo cáo nghiên cứu hoặc bài văn nghị luận phân tích xung đột bi kịch.')
      ]},
      { id: 'lit11-c2', name: 'Học kì II: Nguyễn Du, Ghi chép và tưởng tượng trong kí, Cấu trúc văn bản thông tin và Lựa chọn – Hành động', semester: 'hk2', units: [
        u('lit11-b3', 'Bài 6–7. Nguyễn Du – “Những điều trông thấy mà đau đớn lòng” & Ghi chép và tưởng tượng trong kí', 'Nhận biết cuộc đời, sự nghiệp Nguyễn Du, nghệ thuật Truyện Kiều và sự kết hợp giữa tự sự – trữ tình, hư cấu – phi hư cấu trong kí.', 'Phân tích giá trị nhân đạo sâu sắc trong sáng tác Nguyễn Du và chất nghệ thuật trong bút kí, tùy bút, tản văn.', 'Viết được bài văn thuyết minh về một tác phẩm văn học hoặc một hiện tượng xã hội có lồng ghép yếu tố miêu tả, biểu cảm.'),
        u('lit11-b4', 'Bài 8–9. Cấu trúc của văn bản thông tin – Lựa chọn và hành động', 'Nhận biết bố cục, dữ liệu và quan điểm người viết trong văn bản thông tin đa phương thức.', 'Đánh giá được giá trị thông tin và liên hệ trách nhiệm lựa chọn, hành động của tuổi trẻ.', 'Viết được bài văn nghị luận về một tác phẩm nghệ thuật (điện ảnh, âm nhạc, hội họa) hoặc một vấn đề đời sống.')
      ]}
    ],
    12: [
      { id: 'lit12-c1', name: 'Học kì I: Tiểu thuyết hiện đại, Thơ trữ tình hiện đại, Hài kịch – Phóng sự và Nghị luận', semester: 'hk1', units: [
        u('lit12-b1', 'Bài 1–2. Khả năng lớn lao của tiểu thuyết – Những thế giới thơ', 'Nhận biết đặc trưng tiểu thuyết hiện đại (nhân vật, điểm nhìn, ngôn ngữ đa thanh) và phong cách lãng mạn, tượng trưng, siêu thực trong thơ.', 'Phân tích nghệ thuật xây dựng nhân vật, trào phúng trong tiểu thuyết và vẻ đẹp siêu thực/tượng trưng trong thơ.', 'Viết được bài văn nghị luận so sánh, đánh giá hai tác phẩm truyện hoặc hai tác phẩm thơ.'),
        u('lit12-b2', 'Bài 3–4. Lập luận trong văn bản nghị luận – Yếu tố kì ảo trong truyện kể', 'Nhận biết thao tác lập luận, nghệ thuật phản biện và chức năng yếu tố kì ảo trong truyện hiện đại.', 'Phân tích tính logic, thuyết phục của văn bản nghị luận và giá trị nhận thức của chi tiết kì ảo.', 'Viết được bài văn nghị luận về một vấn đề liên quan đến tuổi trẻ (chuẩn cấu trúc đề thi TN THPT).'),
        u('lit12-b2b', 'Bài 5. Tiếng cười của hài kịch', 'Nhận biết thủ pháp phóng đại, nghịch lí, tình huống và ngôn ngữ trào phúng trong hài kịch.', 'Phân tích ý nghĩa phê phán xã hội và tính nhân văn đằng sau tiếng cười hài kịch.', 'Viết được bài văn nghị luận phân tích một lớp kịch hoặc nhân vật hài kịch.')
      ]},
      { id: 'lit12-c2', name: 'Học kì II: Hồ Chí Minh, Sự thật trong phóng sự – hồi kí, Dữ liệu thông tin và Văn học – Cuộc đời', semester: 'hk2', units: [
        u('lit12-b3', 'Bài 6–7. Hồ Chí Minh – “Văn hóa phải soi đường cho quốc dân đi” & Sự thật trong tác phẩm kí', 'Nhận biết quan điểm sáng tác, phong cách đa dạng của Hồ Chí Minh và tính xác thực, phi hư cấu của phóng sự – hồi kí.', 'Phân tích nghệ thuật chính luận sắc bén, chất thép – chất tình trong thơ văn Hồ Chí Minh và giá trị hiện thực của kí.', 'Viết được bài phát biểu trong lễ phát động một phong trào hoặc thư trao đổi công việc/vấn đề đáng quan tâm.'),
        u('lit12-b4', 'Bài 8–9. Dữ liệu trong văn bản thông tin – Văn học và cuộc đời', 'Nhận biết và kiểm chứng độ tin cậy của dữ liệu, thông tin mới trong văn bản thông tin hiện đại.', 'Đánh giá tác động của dữ liệu thông tin và vai trò của văn học đối với nhân cách con người.', 'Viết được bài văn nghị luận xã hội và nghị luận văn học tổng hợp đáp ứng chuẩn đề thi TN THPT.')
      ]}
    ]
  };

  // ==================== 7. TIẾNG ANH – GLOBAL SUCCESS (LỚP 6–12 – KNTT) ====================
  const engCurriculum = {
    6: [
      { id: 'eng6-hk1', name: 'Học kì I: Units 1–6 (School, House, Friends, Neighbourhood, Natural Wonders, Tet)', semester: 'hk1', units: [
        u('eng6-u13', 'Units 1–3. My New School – My House – My Friends', 'Nhận biết từ vựng trường học, nhà cửa, bạn bè; phát âm /ɑː/, /ʌ/, /s/, /z/, /b/, /p/; thì hiện tại đơn & hiện tại tiếp diễn.', 'Vận dụng giới từ chỉ nơi chốn, sở hữu cách và phân biệt Present Simple với Present Continuous.', 'Đọc hiểu và viết đoạn văn ngắn (40–60 từ) giới thiệu trường học, ngôi nhà hoặc người bạn thân.'),
        u('eng6-u46', 'Units 4–6. My Neighbourhood – Natural Wonders of Viet Nam – Our Tet Holiday', 'Nhận biết từ vựng chỉ đường, kì quan thiên nhiên, ngày Tết; so sánh hơn của tính từ; danh từ đếm được/không đếm được; should/shouldn’t.', 'Vận dụng cấu trúc so sánh hơn, must/mustn’t, some/any trong ngữ cảnh giao tiếp thực tế.', 'Viết đoạn văn mô tả khu phố, địa danh du lịch hoặc hoạt động dịp Tết cổ truyền.')
      ]},
      { id: 'eng6-hk2', name: 'Học kì II: Units 7–12 (Television, Sports, Cities, Houses in the Future, Greener World, Robots)', semester: 'hk2', units: [
        u('eng6-u79', 'Units 7–9. Television – Sports and Games – Cities of the World', 'Nhận biết từ vựng truyền hình, thể thao, thành phố; câu hỏi Wh-, liên từ (and, but, so), thì quá khứ đơn và đại từ sở hữu.', 'Chia đúng động từ quá khứ đơn, câu mệnh lệnh và tính từ/đại từ sở hữu trong bài tập ngữ pháp.', 'Đọc hiểu và viết bưu thiếp/đoạn văn về môn thể thao yêu thích hoặc thành phố mơ ước.'),
        u('eng6-u1012', 'Units 10–12. Our Houses in the Future – Our Greener World – Robots', 'Nhận biết thì tương lai đơn (will), might, mạo từ a/an/the, câu điều kiện loại 1 và so sánh nhất của tính từ ngắn.', 'Vận dụng First Conditional và so sánh nhất để diễn đạt dự đoán tương lai và bảo vệ môi trường.', 'Viết đoạn văn về ngôi nhà tương lai, cách sống xanh hoặc một robot hữu ích.')
      ]}
    ],
    7: [
      { id: 'eng7-hk1', name: 'Học kì I: Units 1–6 (Hobbies, Healthy Living, Community Service, Music & Arts, Food, School)', semester: 'hk1', units: [
        u('eng7-u13', 'Units 1–3. Hobbies – Healthy Living – Community Service', 'Nhận biết từ vựng sở thích, sức khỏe, hoạt động cộng đồng; động từ chỉ sở thích + V-ing; câu đơn; thì quá khứ đơn.', 'Phân biệt âm /ə/–/ɜː/, /f/–/v/, /t/–/d/–/ɪd/; vận dụng cấu trúc câu đơn và quá khứ đơn chính xác.', 'Viết đoạn văn (60–80 từ) về sở thích, thói quen sống khỏe hoặc hoạt động tình nguyện.'),
        u('eng7-u46', 'Units 4–6. Music and Arts – Food and Drink – A Visit to a School', 'Nhận biết cấu trúc so sánh (like, different from, (not) as...as), lượng từ (some, a lot of, How much/many) và giới từ thời gian/nơi chốn.', 'Vận dụng chính xác lượng từ và cấu trúc so sánh trong bài tập viết lại câu và đọc hiểu.', 'Viết đoạn văn về món ăn truyền thống hoặc ngôi trường của em.')
      ]},
      { id: 'eng7-hk2', name: 'Học kì II: Units 7–12 (Traffic, Films, Festivals, Energy, Future Transport, English-speaking Countries)', semester: 'hk2', units: [
        u('eng7-u79', 'Units 7–9. Traffic – Films – Festivals around the World', 'Nhận biết cấu trúc It indicating distance, should/shouldn’t, liên từ tương phản (although/though/however) và câu hỏi Yes/No.', 'Chuyển đổi câu tương đương với Although/Though – However và đọc hiểu văn bản về phim ảnh, lễ hội.', 'Viết đoạn văn về an toàn giao thông hoặc một lễ hội văn hóa em yêu thích.'),
        u('eng7-u1012', 'Units 10–12. Energy Sources – Travelling in the Future – English-speaking Countries', 'Nhận biết thì hiện tại tiếp diễn, tương lai đơn, đại từ sở hữu và mạo từ a/an/the.', 'Vận dụng từ vựng năng lượng tái tạo, phương tiện tương lai và ngữ pháp vào bài đọc điền từ.', 'Viết đoạn văn đề xuất cách tiết kiệm năng lượng hoặc giới thiệu một quốc gia nói tiếng Anh.')
      ]}
    ],
    8: [
      { id: 'eng8-hk1', name: 'Học kì I: Units 1–6 (Leisure Time, Countryside, Teenagers, Ethnic Groups, Customs, Lifestyles)', semester: 'hk1', units: [
        u('eng8-u13', 'Units 1–3. Leisure Time – Life in the Countryside – Teenagers', 'Nhận biết động từ thích/ghét + V-ing/to-V, so sánh hơn của trạng từ và câu đơn – câu ghép.', 'Vận dụng liên từ đẳng lập, trạng từ liên kết và cấu trúc so sánh trạng từ chính xác.', 'Viết đoạn văn (80–100 từ) về hoạt động giải trí, cuộc sống nông thôn hoặc áp lực tuổi teen.'),
        u('eng8-u46', 'Units 4–6. Ethnic Groups of Viet Nam – Our Customs and Traditions – Lifestyles', 'Nhận biết câu hỏi Yes/No & Wh-, danh từ đếm được/không đếm được, mạo từ (zero article) và câu điều kiện loại 1 (unless).', 'Đọc hiểu văn bản về văn hóa các dân tộc Việt Nam, phong tục tập quán và viết lại câu với If/Unless.', 'Viết đoạn văn giới thiệu nét đẹp văn hóa dân tộc hoặc phong tục địa phương Tây Ninh.')
      ]},
      { id: 'eng8-hk2', name: 'Học kì II: Units 7–12 (Environment, Shopping, Disasters, Communication, Science, Life on Other Planets)', semester: 'hk2', units: [
        u('eng8-u79', 'Units 7–9. Environmental Protection – Shopping – Natural Disasters', 'Nhận biết mệnh đề trạng ngữ chỉ thời gian, trạng từ tần suất, hiện tại đơn mang nghĩa tương lai và thì quá khứ tiếp diễn.', 'Kết hợp thì quá khứ đơn và quá khứ tiếp diễn với when/while trong ngữ cảnh thiên tai.', 'Viết đoạn văn về bảo vệ môi trường hoặc hướng dẫn ứng phó thiên tai.'),
        u('eng8-u1012', 'Units 10–12. Communication in the Future – Science and Technology – Life on Other Planets', 'Nhận biết giới từ chỉ thời gian/nơi chốn, đại từ sở hữu và câu tường thuật (câu trần thuật và câu hỏi).', 'Chuyển đổi chính xác câu trực tiếp sang câu gián tiếp (lùi thì, đổi trạng từ thời gian/nơi chốn).', 'Viết đoạn văn nêu lợi ích hoặc hạn chế của công nghệ thông minh trong học tập.')
      ]}
    ],
    9: [
      { id: 'eng9-hk1', name: 'Học kì I: Units 1–6 (Local Community, City Life, Healthy Living, Remembering the Past, Experiences, Lifestyle)', semester: 'hk1', units: [
        u('eng9-u13', 'Units 1–3. Local Community – City Life – Healthy Living for Teens', 'Nhận biết từ để hỏi + to-V, cụm động từ (phrasal verbs), so sánh kép (the more... the more...) và động từ khuyết thiếu trong điều kiện loại 1.', 'Vận dụng phrasal verbs, double comparatives và modal verbs trong bài đọc hiểu và biến đổi câu.', 'Viết đoạn văn (100–120 từ) về làng nghề địa phương, đời sống đô thị hoặc cân bằng học tập.'),
        u('eng9-u46', 'Units 4–6. Remembering the Past – Our Experiences – Vietnamese Lifestyle: Then and Now', 'Nhận biết thì quá khứ tiếp diễn, câu ước với wish (hiện tại), thì hiện tại hoàn thành và V + to-V / V-ing.', 'Phân biệt thì quá khứ đơn với hiện tại hoàn thành; viết lại câu dùng wish và các động từ theo sau bởi V-ing/to-V.', 'Viết đoạn văn về một trải nghiệm đáng nhớ hoặc sự thay đổi lối sống Việt Nam xưa và nay.')
      ]},
      { id: 'eng9-hk2', name: 'Học kì II: Units 7–12 (Natural Wonders, Tourism, World Englishes, Planet Earth, Electronic Devices, Career Paths)', semester: 'hk2', units: [
        u('eng9-u79', 'Units 7–9. Natural Wonders of the World – Tourism – World Englishes', 'Nhận biết câu tường thuật câu hỏi Yes/No, mệnh đề quan hệ xác định (who, which, whose) và từ vựng du lịch, tiếng Anh toàn cầu.', 'Vận dụng mệnh đề quan hệ và câu tường thuật trong bài tập tổng hợp ôn thi vào lớp 10.', 'Viết đoạn văn giới thiệu một kì quan thiên nhiên hoặc kế hoạch du lịch.'),
        u('eng9-u1012', 'Units 10–12. Planet Earth – Electronic Devices – Career Paths', 'Nhận biết mệnh đề quan hệ không xác định, cấu trúc suggest/advise/recommend + V-ing/that-clause và mệnh đề trạng ngữ nhượng bộ/kết quả/nguyên nhân.', 'Biến đổi câu tương đương với although/though, so...that, such...that, because/since và suggest.', 'Viết đoạn văn về bảo vệ hành tinh, sử dụng thiết bị điện tử thông minh hoặc định hướng nghề nghiệp.')
      ]}
    ],
    10: [
      { id: 'eng10-hk1', name: 'Học kì I: Units 1–5 (Family Life, Environment, Music, Community, Inventions)', semester: 'hk1', units: [
        u('eng10-u13', 'Units 1–3. Family Life – Humans and the Environment – Music', 'Nhận biết thì hiện tại đơn/tiếp diễn, tương lai (will & be going to), câu bị động cơ bản, câu ghép và to-infinitive/bare infinitive.', 'Chuyển đổi câu chủ động sang bị động và phân biệt will với be going to theo ngữ cảnh.', 'Viết đoạn văn (120–150 từ) về chia sẻ việc nhà, lối sống xanh hoặc một chương trình âm nhạc.'),
        u('eng10-u45', 'Units 4–5. For a Better Community – Inventions', 'Nhận biết thì quá khứ đơn/quá khứ tiếp diễn (when/while), hiện tại hoàn thành và danh động từ/động từ nguyên mẫu (gerunds & to-infinitives).', 'Đọc hiểu văn bản về hoạt động tình nguyện, phát minh công nghệ và hoàn thành câu ngữ pháp chuẩn xác.', 'Viết đơn xin tham gia tình nguyện hoặc đoạn văn nêu lợi ích của một phát minh.')
      ]},
      { id: 'eng10-hk2', name: 'Học kì II: Units 6–10 (Gender Equality, International Org, New Ways to Learn, Environment, Ecotourism)', semester: 'hk2', units: [
        u('eng10-u68', 'Units 6–8. Gender Equality – Viet Nam and International Organisations – New Ways to Learn', 'Nhận biết bị động với động từ khuyết thiếu, so sánh hơn/so sánh nhất và mệnh đề quan hệ xác định/không xác định.', 'Vận dụng kết hợp câu dùng mệnh đề quan hệ và đọc hiểu văn bản về bình đẳng giới, học tập trực tuyến.', 'Viết đoạn văn về bình đẳng giới hoặc ưu điểm của phương pháp học tập kết hợp (blended learning).'),
        u('eng10-u910', 'Units 9–10. Protecting the Environment – Ecotourism', 'Nhận biết câu tường thuật và câu điều kiện loại 1, loại 2.', 'Chuyển đổi câu tường thuật nâng cao và viết lại câu điều kiện loại 2 diễn tả tình huống giả định.', 'Viết đoạn văn về giải pháp bảo vệ động vật hoang dã hoặc phát triển du lịch sinh thái.')
      ]}
    ],
    11: [
      { id: 'eng11-hk1', name: 'Học kì I: Units 1–5 (Long Life, Generation Gap, Future Cities, ASEAN, Global Warming)', semester: 'hk1', units: [
        u('eng11-u13', 'Units 1–3. A Long and Healthy Life – The Generation Gap – Cities of the Future', 'Nhận biết phân biệt quá khứ đơn/hiện tại hoàn thành, động từ khuyết thiếu (must, have to, should), động từ trạng thái và động từ nối.', 'Vận dụng ngữ pháp chính xác trong bài đọc điền từ (Cloze) và đọc hiểu về sức khỏe, khoảng cách thế hệ, đô thị thông minh.', 'Viết bài luận ngắn/thư (120–150 từ) về bí quyết sống khỏe hoặc thu hẹp khoảng cách thế hệ.'),
        u('eng11-u45', 'Units 4–5. ASEAN and Viet Nam – Global Warming', 'Nhận biết danh động từ làm chủ ngữ/tân ngữ và mệnh đề phân từ hiện tại/quá khứ (V-ing / V-ed).', 'Rút gọn mệnh đề trạng ngữ/quan hệ bằng Present/Past Participle clauses chính xác.', 'Viết tờ rơi/đề xuất hoặc bài luận ngắn về giải pháp giảm thiểu nóng lên toàn cầu.')
      ]},
      { id: 'eng11-hk2', name: 'Học kì II: Units 6–10 (Heritage, Education, Independence, Social Issues, Ecosystems)', semester: 'hk2', units: [
        u('eng11-u68', 'Units 6–8. Preserving Our Heritage – Education Options for School-leavers – Becoming Independent', 'Nhận biết to-infinitive clauses, phân từ hoàn thành (having + V3/ed), danh động từ hoàn thành và câu chẻ (It is/was ... that ...).', 'Biến đổi câu bằng Cleft sentences và Perfect participles trong đề kiểm tra định kì.', 'Viết bài luận/thư yêu cầu thông tin về bảo tồn di sản hoặc kĩ năng sống tự lập.'),
        u('eng11-u910', 'Units 9–10. Social Issues – The Ecosystem', 'Nhận biết từ nối chỉ nguyên nhân/tương phản/bổ sung (linking words) và danh từ ghép (compound nouns).', 'Đọc hiểu bài khóa học thuật về vấn đề xã hội (bắt nạt học đường, áp lực đồng trang lứa) và bảo vệ hệ sinh thái.', 'Viết bài đề xuất/luận trình bày quan điểm về một vấn đề xã hội hoặc bảo vệ hệ sinh thái địa phương.')
      ]}
    ],
    12: [
      { id: 'eng12-hk1', name: 'Học kì I: Units 1–5 (Life Stories, Multicultural World, Green Living, Urbanisation, World of Work)', semester: 'hk1', units: [
        u('eng12-u13', 'Units 1–3. Life Stories We Admire – A Multicultural World – Green Living', 'Nhận biết quá khứ đơn/tiếp diễn, mạo từ nâng cao, động từ + giới từ và mệnh đề quan hệ thay thế cả mệnh đề (which).', 'Xử lí thành thạo bài đọc điền thông báo/tờ rơi, sắp xếp đoạn văn và đọc hiểu chuẩn cấu trúc đề TN THPT.', 'Viết tiểu sử nhân vật đáng ngưỡng mộ hoặc bài luận giải quyết vấn đề sống xanh (150–180 từ).'),
        u('eng12-u45', 'Units 4–5. Urbanisation – The World of Work', 'Nhận biết hiện tại hoàn thành với so sánh nhất, so sánh kép và câu đơn – câu ghép – câu phức.', 'Đọc hiểu văn bản dài (8–10 câu) về đô thị hóa, thị trường việc làm và phân tích suy luận ý tác giả.', 'Viết bài mô tả biểu đồ đô thị hóa hoặc thư xin việc (job application letter).'),
        u('eng12-u5b', 'Review 1–2 (Cloze Test, Sắp xếp hội thoại/đoạn văn & Đọc hiểu suy luận HK I)', 'Nhận diện cấu trúc thông báo/quảng cáo, trật tự từ và liên kết mạch lạc đoạn văn.', 'Vận dụng kĩ năng đọc lướt (skimming/scanning) và suy luận ngữ cảnh theo định dạng TN THPT 2025.', 'Giải quyết trọn vẹn bài đọc hiểu học thuật 8–10 câu và viết luận trình độ B1–B2.')
      ]},
      { id: 'eng12-hk2', name: 'Học kì II: Units 6–10 (AI, Mass Media, Wildlife, Career Paths, Lifelong Learning)', semester: 'hk2', units: [
        u('eng12-u68', 'Units 6–8. Artificial Intelligence – The World of Mass Media – Wildlife Conservation', 'Nhận biết thể sai khiến chủ động/bị động (have/get sth done), mệnh đề trạng ngữ chỉ cách thức/kết quả/điều kiện/so sánh.', 'Vận dụng cấu trúc nâng cao (as if, so...that, such...that, active/passive causatives) trong đề tổng hợp.', 'Viết bài luận nêu ưu – nhược điểm của AI, truyền thông đại chúng hoặc bảo tồn động vật hoang dã.'),
        u('eng12-u910', 'Units 9–10. Career Paths – Lifelong Learning', 'Nhận biết cụm động từ 3 thành phần (three-word phrasal verbs) và câu tường thuật mệnh lệnh, yêu cầu, lời khuyên.', 'Giải quyết trọn vẹn dạng bài đọc hiểu suy luận, điền mệnh đề chuẩn đề thi TN THPT.', 'Viết bài luận về định hướng nghề nghiệp tương lai và tầm quan trọng của học tập suốt đời.')
      ]}
    ]
  };

  // ==================== 8. LỊCH SỬ VÀ ĐỊA LÍ (THCS LỚP 6–9 – KNTT) ====================
  const lsdlCurriculum = {
    6: [
      { id: 'lsdl6-ls1', name: 'Phân môn Lịch sử (HK1): Vì sao phải học Lịch sử, Xã hội nguyên thủy & Thế giới cổ đại', semester: 'hk1', units: [
        u('lsdl6-b1', 'Lịch sử Chương I–II. Nguồn sử liệu, Cách tính thời gian và Xã hội nguyên thủy', 'Nêu được các loại tư liệu lịch sử, cách tính thời gian (Công lịch) và các giai đoạn tiến hóa xã hội nguyên thủy.', 'Tính được khoảng cách thời gian giữa các mốc TCN – SCN; giải thích vai trò của công cụ kim loại.', 'Khai thác tư liệu tranh ảnh mô tả đời sống người nguyên thủy trên đất nước Việt Nam.'),
        u('lsdl6-b2', 'Lịch sử Chương III. Xã hội cổ đại (Ai Cập, Lưỡng Hà, Ấn Độ, Trung Quốc, Hy Lạp, La Mã)', 'Trình bày điều kiện tự nhiên, tổ chức nhà nước và thành tựu văn hóa tiêu biểu các quốc gia cổ đại.', 'So sánh đặc điểm tự nhiên – kinh tế giữa phương Đông cổ đại và phương Tây (Hy Lạp, La Mã).', 'Liên hệ những thành tựu văn minh cổ đại còn giá trị đến ngày nay.')
      ]},
      { id: 'lsdl6-dl1', name: 'Phân môn Địa lí (HK1): Bản đồ và Trái Đất – Hành tinh của Hệ Mặt Trời', semester: 'hk1', units: [
        u('lsdl6-b3', 'Địa lí Chương I–II. Hệ thống kinh vĩ tuyến, Tỉ lệ bản đồ, Chuyển động tự quay & quanh Mặt Trời của Trái Đất', 'Nêu được kinh tuyến, vĩ tuyến, tọa độ địa lí, các dạng tỉ lệ bản đồ và hệ quả chuyển động của Trái Đất.', 'Tính được khoảng cách thực tế dựa vào tỉ lệ bản đồ, tính giờ khu vực và giải thích hiện tượng các mùa.', 'Vận dụng đọc bản đồ tìm đường đi và giải thích sự chênh lệch ngày đêm theo mùa.')
      ]},
      { id: 'lsdl6-ls2', name: 'Phân môn Lịch sử (HK2): Đông Nam Á cổ đại và Việt Nam từ thế kỉ VII TCN đến đầu thế kỉ X', semester: 'hk2', units: [
        u('lsdl6-b4', 'Lịch sử Chương IV–V. Đông Nam Á cổ đại, Nhà nước Văn Lang – Âu Lạc và Thời kì Bắc thuộc', 'Trình bày sự ra đời Văn Lang – Âu Lạc, chính sách cai trị thời Bắc thuộc và các cuộc khởi nghĩa tiêu biểu (Hai Bà Trưng, Bà Triệu, Lý Bí, Ngô Quyền).', 'Phân tích nguyên nhân thắng lợi và ý nghĩa lịch sử của chiến thắng Bạch Đằng năm 938.', 'Rút ra bài học về tinh thần yêu nước, giữ gìn bản sắc dân tộc Việt Nam.')
      ]},
      { id: 'lsdl6-dl2', name: 'Phân môn Địa lí (HK2): Cấu tạo Trái Đất, Khí hậu, Nước, Đất – Sinh vật và Con người – Thiên nhiên', semester: 'hk2', units: [
        u('lsdl6-b5', 'Địa lí Chương III–VI. Cấu tạo Trái Đất, Khí quyển – Đới khí hậu, Thủy quyển, Đất – Sinh vật và Bảo vệ tự nhiên', 'Nêu được cấu tạo bên trong Trái Đất, các đới khí hậu, vòng tuần hoàn nước và các đới thiên nhiên.', 'Giải thích nguyên nhân động đất, núi lửa và tác động của biến đổi khí hậu.', 'Đề xuất hành động ứng phó thiên tai và bảo vệ thiên nhiên trong đời sống.')
      ]}
    ],
    7: [
      { id: 'lsdl7-hk1', name: 'Học kì I: Tây Âu & Trung Quốc – Ấn Độ – Đông Nam Á phong kiến; Châu Âu & Châu Á', semester: 'hk1', units: [
        u('lsdl7-b1', 'Lịch sử Chương I–III. Tây Âu trung đại, Phát kiến địa lí, Phục hưng, Trung Quốc, Ấn Độ và Đông Nam Á thời phong kiến', 'Nêu được đặc trưng lãnh địa phong kiến, các cuộc phát kiến địa lí, phong trào Phục hưng và các triều đại phong kiến phương Đông.', 'Phân tích tác động của phát kiến địa lí và ảnh hưởng của văn hóa Ấn Độ, Trung Quốc tới Đông Nam Á.', 'Đánh giá thành tựu văn hóa nổi bật thời trung đại (Angkor Wat, Chùa Vàng, Cố Cung...).'),
        u('lsdl7-b2', 'Địa lí Chương I–II. Vị trí địa lí, Tự nhiên, Dân cư và Kinh tế Châu Âu, Châu Á', 'Trình bày vị trí địa lí, đặc điểm địa hình, khí hậu, sông ngòi và phân bố dân cư Châu Âu, Châu Á.', 'Phân tích đặc điểm liên kết khu vực EU và bản đồ kinh tế – xã hội các khu vực Châu Á.', 'Vận dụng đọc biểu đồ khí hậu và bảng số liệu dân số Châu Âu, Châu Á.')
      ]},
      { id: 'lsdl7-hk2', name: 'Học kì II: Việt Nam thời Ngô – Đinh – Tiền Lê – Lý – Trần – Hồ – Lê sơ; Châu Phi, Châu Mĩ, Châu Đại Dương, Châu Nam Cực', semester: 'hk2', units: [
        u('lsdl7-b3', 'Lịch sử Chương IV–VI. Nước Đại Việt thời Lý, Trần, Hồ, Khởi nghĩa Lam Sơn và Thời Lê sơ', 'Trình bày tổ chức nhà nước, kinh tế – văn hóa và các cuộc kháng chiến chống Tống, ba lần chống Mông – Nguyên, khởi nghĩa Lam Sơn.', 'Phân tích nguyên nhân thắng lợi và nghệ thuật quân sự trong kháng chiến chống ngoại xâm thời Lý – Trần – Lê sơ.', 'Liên hệ vai trò của giáo dục, pháp luật (Luật Hồng Đức) và di sản văn hóa Đại Việt.'),
        u('lsdl7-b4', 'Địa lí Chương III–V. Thiên nhiên, Dân cư, Kinh tế Châu Phi, Châu Mĩ, Châu Đại Dương và Châu Nam Cực', 'Trình bày đặc điểm tự nhiên nổi bật, vấn đề dân cư – xã hội và kinh tế của Châu Phi, Châu Mĩ, Châu Đại Dương, Châu Nam Cực.', 'Giải thích nguyên nhân hoang mạc hóa ở Châu Phi và tầm quan trọng của rừng Amazon, bảo vệ Châu Nam Cực.', 'Phân tích số liệu kinh tế – xã hội và đề xuất giải pháp bảo vệ môi trường toàn cầu.')
      ]}
    ],
    8: [
      { id: 'lsdl8-hk1', name: 'Học kì I: Cách mạng tư sản, Chủ nghĩa đế quốc, Đại Việt thế kỉ XVI–XVIII; Địa lí tự nhiên Việt Nam', semester: 'hk1', units: [
        u('lsdl8-b1', 'Lịch sử Chương I–III. Cách mạng tư sản, Cách mạng công nghiệp, Đông Nam Á và Việt Nam thế kỉ XVI–XVIII (Phong trào Tây Sơn)', 'Trình bày nguyên nhân, kết quả các cuộc CMTS Anh/Mĩ/Pháp, Cách mạng công nghiệp và công cuộc mở cõi, phong trào Tây Sơn.', 'Phân tích ý nghĩa lịch sử của chiến thắng Rạch Gầm – Xoài Mút, Ngọc Hồi – Đống Đa và vai trò Nguyễn Huệ.', 'Liên hệ lịch sử khai phá vùng đất Nam Bộ – Tây Ninh trong các thế kỉ XVII–XVIII.'),
        u('lsdl8-b2', 'Địa lí Chương I–II. Vị trí địa lí, Địa hình, Khoáng sản và Khí hậu – Thủy văn Việt Nam', 'Trình bày đặc điểm vị trí địa lí, phạm vi lãnh thổ, địa hình, khoáng sản, khí hậu nhiệt đới ẩm gió mùa và hệ thống sông ngòi Việt Nam.', 'Giải thích ảnh hưởng của địa hình, khí hậu đến sản xuất nông nghiệp và đời sống nhân dân.', 'Phân tích biểu đồ nhiệt độ – lượng mưa và tác động của biến đổi khí hậu ở Việt Nam.')
      ]},
      { id: 'lsdl8-hk2', name: 'Học kì II: Châu Âu – Châu Á thế kỉ XIX–đầu XX, Việt Nam thời Nguyễn & Chống Pháp (1858–1918); Đất – Sinh vật – Biển đảo VN', semester: 'hk2', units: [
        u('lsdl8-b3', 'Lịch sử Chương IV–VI. Chiến tranh thế giới I, Cách mạng tháng Mười Nga và Việt Nam từ 1858 đến 1918', 'Trình bày nguyên nhân, hậu quả CTTG I, cuộc kháng chiến chống Pháp (1858–1884), phong trào Cần vương, Phan Bội Châu, Phan Châu Trinh và Nguyễn Tất Thành ra đi tìm đường cứu nước.', 'So sánh xu hướng cứu nước đầu thế kỉ XX và lí giải sự bế tắc về đường lối trước năm 1918.', 'Đánh giá công lao và tinh thần yêu nước của các sĩ phu, anh hùng dân tộc.'),
        u('lsdl8-b4', 'Địa lí Chương III–IV. Thổ nhưỡng, Sinh vật và Biển đảo Việt Nam', 'Nêu được 3 nhóm đất chính, sự đa dạng sinh học và phạm vi, tài nguyên vùng biển đảo Việt Nam.', 'Giải thích vấn đề suy thoái đất, đa dạng sinh học và tầm quan trọng chiến lược của Hoàng Sa, Trường Sa.', 'Đề xuất hành động bảo vệ môi trường biển đảo và chủ quyền thiêng liêng của Tổ quốc.')
      ]}
    ],
    9: [
      { id: 'lsdl9-hk1', name: 'Học kì I: Thế giới 1918–1945, Việt Nam 1918–1945 (Cách mạng tháng Tám); Dân cư và Các ngành kinh tế Việt Nam', semester: 'hk1', units: [
        u('lsdl9-b1', 'Lịch sử Chương I–III. Thế giới 1918–1945 (CTTG II) và Việt Nam 1918–1945 (Đảng ra đời 1930, Cách mạng tháng Tám 1945)', 'Trình bày hậu quả CTTG II, sự thành lập Đảng Cộng sản Việt Nam (1930), các cao trào cách mạng và Tổng khởi nghĩa tháng Tám 1945.', 'Phân tích ý nghĩa lịch sử của sự kiện thành lập Đảng và Cách mạng tháng Tám năm 1945.', 'Rút ra bài học về thời cơ và sức mạnh đại đoàn kết toàn dân tộc.'),
        u('lsdl9-b2', 'Địa lí Chương I–II. Địa lí dân cư và Địa lí các ngành kinh tế (Nông – Lâm – Thủy sản, Công nghiệp, Dịch vụ) Việt Nam', 'Trình bày đặc điểm dân số, phân bố dân cư, lao động và cơ cấu, phân bố các ngành kinh tế Việt Nam.', 'Phân tích biểu đồ cơ cấu GDP, dân số và các nhân tố ảnh hưởng đến phát triển nông nghiệp, công nghiệp, dịch vụ.', 'Tính toán chỉ tiêu địa lí (mật độ, tỉ trọng, năng suất) và giải thích sự chuyển dịch cơ cấu kinh tế.')
      ]},
      { id: 'lsdl9-hk2', name: 'Học kì II: Thế giới 1945–nay, Việt Nam 1945–nay (Kháng chiến chống Pháp, chống Mĩ, Đổi mới); Các vùng kinh tế VN', semester: 'hk2', units: [
        u('lsdl9-b3', 'Lịch sử Chương IV–VI. Chiến tranh lạnh, ASEAN và Việt Nam từ 1945 đến nay (Điện Biên Phủ, Đại thắng Mùa Xuân 1975, Đổi mới)', 'Trình bày các mốc lịch sử trọng đại của hai cuộc kháng chiến (1945–1954, 1954–1975), bảo vệ biên giới và công cuộc Đổi mới từ 1986.', 'Phân tích nguyên nhân thắng lợi, ý nghĩa lịch sử của chiến thắng Điện Biên Phủ 1954 và 30/4/1975.', 'Liên hệ vai trò của vùng đất căn cứ Tây Ninh (Trung ương Cục miền Nam) trong kháng chiến chống Mĩ.'),
        u('lsdl9-b4', 'Địa lí Chương III. Sự phân hóa lãnh thổ – 6 vùng kinh tế – xã hội Việt Nam (trọng tâm Đông Nam Bộ)', 'Trình bày vị trí, thế mạnh, hạn chế và định hướng phát triển các vùng kinh tế – xã hội Việt Nam.', 'Phân tích thế mạnh nổi trội của vùng Đông Nam Bộ và vai trò của Tây Ninh trong vùng kinh tế trọng điểm phía Nam.', 'Vận dụng bảng số liệu so sánh phát triển kinh tế giữa các vùng và đề xuất giải pháp phát triển bền vững.')
      ]}
    ]
  };

  // ==================== 9. LỊCH SỬ (THPT LỚP 10–12 – KNTT) ====================
  const histCurriculum = {
    10: [
      { id: 'hist10-hk1', name: 'Chủ đề 1–3. Lịch sử – Sử học, Vai trò của Sử học và Một số nền văn minh thế giới cổ – trung đại', semester: 'hk1', units: [
        u('hist10-b1', 'Chủ đề 1–2. Hiện thực lịch sử, Lịch sử được con người nhận thức và Sử học với di sản – du lịch', 'Phân biệt hiện thực lịch sử với lịch sử được nhận thức; nêu chức năng, nhiệm vụ và nguyên tắc cơ bản của Sử học.', 'Giải thích mối quan hệ giữa Sử học với công tác bảo tồn di sản văn hóa và phát triển du lịch.', 'Đề xuất ý tưởng quảng bá di sản lịch sử – văn hóa của tỉnh Tây Ninh.'),
        u('hist10-b2', 'Chủ đề 3. Các nền văn minh thế giới thời kì cổ – trung đại (Ai Cập, Trung Hoa, Ấn Độ, Hy Lạp – La Mã, Phục hưng)', 'Nêu được cơ sở hình thành và những thành tựu tiêu biểu của các nền văn minh phương Đông, phương Tây và Phục hưng.', 'Phân tích ý nghĩa và ảnh hưởng của các nền văn minh cổ – trung đại đối với tiến trình lịch sử nhân loại.', 'So sánh nét tương đồng, khác biệt giữa văn minh phương Đông và phương Tây.')
      ]},
      { id: 'hist10-hk2', name: 'Chủ đề 4–7. Các cuộc CMCN, Văn minh Đông Nam Á, Văn minh Việt Nam và Cộng đồng các dân tộc VN', semester: 'hk2', units: [
        u('hist10-b3', 'Chủ đề 4–5. Các cuộc Cách mạng công nghiệp (1.0 đến 4.0) và Văn minh Đông Nam Á cổ – trung đại', 'Trình bày những thành tựu cơ bản của 4 cuộc Cách mạng công nghiệp và hành trình hình thành văn minh Đông Nam Á.', 'Phân tích tác động tích cực và thách thức của CMCN 4.0 đối với kinh tế, xã hội và văn hóa.', 'Liên hệ việc học sinh chuẩn bị hành trang tri thức thích ứng với thời đại số.'),
        u('hist10-b4', 'Chủ đề 6. Một số nền văn minh trên đất nước Việt Nam (Văn Lang – Âu Lạc, Chăm-pa, Phù Nam, Đại Việt)', 'Trình bày thành tựu cơ bản của văn minh Văn Lang – Âu Lạc, Chăm-pa, Phù Nam và Đại Việt.', 'Phân tích sự kế thừa và phát triển rực rỡ của văn minh Đại Việt trên các lĩnh vực.', 'Liên hệ giá trị di sản văn hóa Việt Nam trong bối cảnh hội nhập hiện nay.'),
        u('hist10-b4b', 'Chủ đề 7. Cộng đồng các dân tộc Việt Nam (54 dân tộc anh em)', 'Trình bày đời sống vật chất, tinh thần và truyền thống đoàn kết của cộng đồng 54 dân tộc Việt Nam.', 'Phân tích bản sắc “thống nhất trong đa dạng” và chính sách dân tộc của Đảng, Nhà nước.', 'Liên hệ bảo tồn và phát huy bản sắc văn hóa các dân tộc tại Trường PTDTNT tỉnh Tây Ninh.')
      ]}
    ],
    11: [
      { id: 'hist11-hk1', name: 'Chủ đề 1–3. Cách mạng tư sản – CNTB, CNXH từ 1917 đến nay và Quá trình giành độc lập ở Đông Nam Á', semester: 'hk1', units: [
        u('hist11-b1', 'Chủ đề 1–2. Cách mạng tư sản, Sự phát triển của CNTB và Sự hình thành, phát triển của CNXH (1917 – nay)', 'Trình bày tiền đề, mục tiêu các cuộc CMTS, đặc trưng CNTB hiện đại, sự ra đời Liên Xô và công cuộc cải cách – mở cửa ở Trung Quốc, Việt Nam.', 'Phân tích những thách thức của CNTB hiện đại và ý nghĩa thành tựu công cuộc Đổi mới của các nước XHCN.', 'Đánh giá bài học kinh nghiệm từ sự sụp đổ mô hình CNXH ở Đông Âu và Liên Xô.'),
        u('hist11-b2', 'Chủ đề 3. Quá trình xâm lược, giành độc lập dân tộc và tái thiết ở Đông Nam Á', 'Trình bày quá trình xâm lược của thực dân phương Tây, công cuộc cải cách ở Xiêm và hành trình giành độc lập của các nước Đông Nam Á.', 'Phân tích tác động của chính sách thực dân và con đường phát triển kinh tế của các nhóm nước Đông Nam Á sau độc lập.', 'So sánh đặc điểm cuộc đấu tranh giành độc lập của Việt Nam với các nước trong khu vực.')
      ]},
      { id: 'hist11-hk2', name: 'Chủ đề 4–6. Chiến tranh bảo vệ Tổ quốc, Một số cuộc cải cách lớn và Bảo vệ chủ quyền Biển Đông', semester: 'hk2', units: [
        u('hist11-b3', 'Chủ đề 4. Chiến tranh bảo vệ Tổ quốc và Chiến tranh giải phóng dân tộc trong lịch sử VN (trước 1945)', 'Trình bày các cuộc kháng chiến thắng lợi (Bạch Đằng, chống Tống, Mông – Nguyên, Lam Sơn, Rạch Gầm – Xoài Mút, Ngọc Hồi – Đống Đa).', 'Phân tích nguyên nhân thắng lợi và bài học nghệ thuật quân sự, xây dựng khối đại đoàn kết.', 'Vận dụng bài học lịch sử về bảo vệ Tổ quốc trong tình hình mới.'),
        u('hist11-b3b', 'Chủ đề 5. Một số cuộc cải cách lớn trong lịch sử Việt Nam (Hồ Quý Ly, Lê Thánh Tông, Minh Mạng)', 'Trình bày bối cảnh, nội dung chính và kết quả các cuộc cải cách của Hồ Quý Ly, Lê Thánh Tông, Minh Mạng.', 'So sánh điểm tiến bộ và hạn chế của từng cuộc cải cách đối với bộ máy hành chính – kinh tế.', 'Rút ra bài học kinh nghiệm cho công cuộc cải cách hành chính hiện nay.'),
        u('hist11-b4', 'Chủ đề 6. Lịch sử bảo vệ chủ quyền, các quyền và lợi ích hợp pháp của Việt Nam ở Biển Đông', 'Trình bày vị trí chiến lược của Biển Đông và chứng cứ lịch sử, pháp lí khẳng định chủ quyền Việt Nam đối với Hoàng Sa, Trường Sa.', 'Phân tích chủ trương giải quyết tranh chấp bằng biện pháp hòa bình trên cơ sở UNCLOS 1982.', 'Nêu trách nhiệm cụ thể của công dân trẻ trong bảo vệ chủ quyền biển đảo Tổ quốc.')
      ]}
    ],
    12: [
      { id: 'hist12-hk1', name: 'Chủ đề 1–3. Thế giới trong và sau Chiến tranh lạnh, ASEAN và Cách mạng tháng Tám – Kháng chiến (1945–1975)', semester: 'hk1', units: [
        u('hist12-b1', 'Chủ đề 1–2. Liên hợp quốc, Trật tự hai cực Ianta, Trật tự đa cực và ASEAN: Những chặng đường lịch sử', 'Trình bày mục tiêu, nguyên tắc Liên hợp quốc, đặc điểm trật tự Ianta – đa cực và quá trình hình thành, phát triển Cộng đồng ASEAN.', 'Phân tích thời cơ và thách thức của Việt Nam khi hội nhập ASEAN và xu thế đa cực hiện nay.', 'Khai thác tư liệu lịch sử nhận xét vai trò của Liên hợp quốc và ASEAN trong duy trì hòa bình.'),
        u('hist12-b2', 'Chủ đề 3 (Phần 1). Cách mạng tháng Tám 1945 và Kháng chiến chống thực dân Pháp (1945–1954)', 'Trình bày bối cảnh, diễn biến chính và ý nghĩa lịch sử của Cách mạng tháng Tám 1945 và chiến thắng Điện Biên Phủ 1954.', 'Phân tích nghệ thuật chớp thời cơ, đường lối kháng chiến toàn dân – toàn diện – trường kì.', 'Đánh giá tầm vóc lịch sử của Cách mạng tháng Tám và chiến thắng Điện Biên Phủ.'),
        u('hist12-b2b', 'Chủ đề 3 (Phần 2). Kháng chiến chống Mĩ (1954–1975) và Đấu tranh bảo vệ Tổ quốc từ sau tháng 4/1975', 'Trình bày các chiến lược chiến tranh của Mĩ, Đại thắng Mùa Xuân 1975 và cuộc chiến đấu bảo vệ biên giới Tây Nam, phía Bắc.', 'Phân tích nghệ thuật kết hợp đấu tranh quân sự – chính trị – ngoại giao (Hiệp định Paris 1973).', 'Liên hệ vai trò lịch sử của căn cứ Trung ương Cục miền Nam tại Tây Ninh.')
      ]},
      { id: 'hist12-hk2', name: 'Chủ đề 4–6. Công cuộc Đổi mới từ 1986, Hoạt động đối ngoại của Việt Nam và Hồ Chí Minh trong lịch sử dân tộc', semester: 'hk2', units: [
        u('hist12-b3', 'Chủ đề 4–5. Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay và Lịch sử đối ngoại Việt Nam', 'Trình bày đường lối, các giai đoạn, thành tựu của công cuộc Đổi mới (1986–nay) và hoạt động đối ngoại tiêu biểu của Việt Nam.', 'Phân tích bài học kinh nghiệm từ công cuộc Đổi mới và đường lối đối ngoại độc lập, tự chủ, đa phương hóa, đa dạng hóa.', 'Liên hệ vai trò, vị thế quốc tế ngày càng nâng cao của Việt Nam hiện nay.'),
        u('hist12-b4', 'Chủ đề 6. Hồ Chí Minh trong lịch sử Việt Nam', 'Trình bày tiểu sử, hành trình tìm đường cứu nước, vai trò của Chủ tịch Hồ Chí Minh đối với thắng lợi của cách mạng Việt Nam.', 'Phân tích tư tưởng, đạo đức, phong cách Hồ Chí Minh và dấu ấn của Người trong lòng nhân dân thế giới.', 'Vận dụng học tập và làm theo tấm gương đạo đức, phong cách Hồ Chí Minh trong thực tiễn học tập.')
      ]}
    ]
  };

  // ==================== 10. ĐỊA LÍ (THPT LỚP 10–12 – KNTT) ====================
  const geoCurriculum = {
    10: [
      { id: 'geo10-hk1', name: 'Phần 1. Địa lí tự nhiên đại cương (Bản đồ, Trái Đất, Thạch quyển, Khí quyển, Thủy quyển, Sinh quyển)', semester: 'hk1', units: [
        u('geo10-b1', 'Chương I–III. Sử dụng bản đồ, Hệ quả chuyển động Trái Đất và Thạch quyển (Nội lực, Ngoại lực)', 'Trình bày các phương pháp biểu hiện đối tượng địa lí trên bản đồ, thuyết kiến tạo mảng, tác động nội lực – ngoại lực.', 'Tính toán giờ địa phương, góc nhập xạ và giải thích sự hình thành các dạng địa hình chính.', 'Vận dụng GPS, bản đồ số trong đời sống và giải thích hiện tượng động đất, núi lửa.'),
        u('geo10-b2', 'Chương IV–VI. Khí quyển, Thủy quyển, Đất – Sinh quyển và Các quy luật của vỏ địa lí', 'Trình bày sự phân bố nhiệt độ, khí áp – gió, mưa, nước lục địa – biển đại dương và quy luật thống nhất, địa đới, phi địa đới.', 'Phân tích biểu đồ khí hậu và giải thích sự phân hóa thảm thực vật theo vĩ độ, độ cao.', 'Vận dụng quy luật vỏ địa lí giải thích nguyên tắc khai thác hợp lí tài nguyên thiên nhiên.')
      ]},
      { id: 'geo10-hk2', name: 'Phần 2. Địa lí kinh tế – xã hội đại cương (Dân cư, Nguồn lực, Nông – Công nghiệp, Dịch vụ, Phát triển bền vững)', semester: 'hk2', units: [
        u('geo10-b3', 'Chương VII–IX. Địa lí dân cư, Nguồn lực phát triển kinh tế và Địa lí Nông – Lâm – Thủy sản', 'Trình bày gia tăng dân số (tự nhiên, cơ học), cơ cấu dân số, phân bố dân cư và đặc điểm, tổ chức lãnh thổ nông nghiệp.', 'Tính tỉ suất sinh/tử, gia tăng tự nhiên, mật độ dân số và phân tích tháp dân số.', 'Giải thích vai trò của nông nghiệp xanh và ứng dụng công nghệ cao trong sản xuất.'),
        u('geo10-b4', 'Chương X–XII. Địa lí Công nghiệp, Dịch vụ, Môi trường và Phát triển bền vững', 'Trình bày các nhân tố ảnh hưởng, hình thức tổ chức lãnh thổ công nghiệp, giao thông, thương mại, du lịch và khái niệm tăng trưởng xanh.', 'Phân tích bảng số liệu, vẽ và nhận xét biểu đồ cơ cấu/tốc độ tăng trưởng kinh tế.', 'Đề xuất giải pháp phát triển kinh tế đi đôi với bảo vệ môi trường bền vững.')
      ]}
    ],
    11: [
      { id: 'geo11-hk1', name: 'Phần 1. Một số vấn đề về kinh tế – xã hội thế giới', semester: 'hk1', units: [
        u('geo11-b1', 'Bài 1–2. Sự khác biệt về trình độ phát triển kinh tế – xã hội của các nhóm nước và Toàn cầu hóa – Khu vực hóa kinh tế', 'Phân biệt nhóm nước phát triển và đang phát triển theo GDP/người, cơ cấu kinh tế, HDI; nêu biểu hiện toàn cầu hóa và khu vực hóa.', 'Phân tích thời cơ, thách thức của toàn cầu hóa và khu vực hóa đối với các nước đang phát triển.', 'Xử lí bảng số liệu GDP/người, HDI, cơ cấu kinh tế và nhận xét biểu đồ.'),
        u('geo11-b1b', 'Bài 3. Một số tổ chức khu vực và quốc tế (LHQ, WTO, IMF, APEC)', 'Trình bày mục tiêu, nguyên tắc hoạt động và vai trò của LHQ, WTO, IMF, APEC.', 'Phân tích lợi ích và cơ hội khi Việt Nam tham gia tích cực các tổ chức kinh tế quốc tế.', 'Liên hệ hoạt động hợp tác đa phương của Việt Nam trong bối cảnh hội nhập sâu rộng.'),
        u('geo11-b1c', 'Bài 4–5. Một số vấn đề an ninh toàn cầu và Thực hành viết báo cáo kinh tế – xã hội thế giới', 'Nêu các thách thức an ninh lương thực, năng lượng, nguồn nước và an ninh mạng toàn cầu.', 'Phân tích nguyên nhân và đề xuất giải pháp ứng phó các vấn đề an ninh phi truyền thống.', 'Tính toán tỉ trọng, cán cân xuất nhập khẩu và viết báo cáo ngắn từ bảng số liệu quốc tế.')
      ]},
      { id: 'geo11-hk2', name: 'Phần 2. Địa lí khu vực và quốc gia (Mĩ Latinh, EU, Đông Nam Á, Tây Nam Á, Hoa Kì, Nga, Nhật Bản, Trung Quốc, Ô-xtrây-li-a)', semester: 'hk2', units: [
        u('geo11-b2', 'Khu vực Mĩ Latinh, Liên minh châu Âu (EU), Đông Nam Á và Tây Nam Á', 'Trình bày vị trí địa lí, điều kiện tự nhiên, dân cư – xã hội và tình hình phát triển kinh tế của các khu vực.', 'Phân tích vai trò của EU trong nền kinh tế toàn cầu và thế mạnh hợp tác kinh tế ASEAN.', 'Vận dụng số liệu so sánh tốc độ tăng trưởng và cơ cấu kinh tế giữa các khu vực.'),
        u('geo11-b3', 'Các quốc gia tiêu biểu: Hoa Kì, Liên bang Nga, Nhật Bản, Trung Quốc và Cộng hòa Nam Phi / Ô-xtrây-li-a', 'Trình bày đặc điểm tự nhiên, dân cư và các ngành kinh tế mũi nhọn của Hoa Kì, Nga, Nhật Bản, Trung Quốc.', 'Giải thích nguyên nhân thành công kinh tế của Nhật Bản, Hoa Kì, Trung Quốc và sự phân hóa lãnh thổ.', 'Phân tích bảng số liệu thương mại và liên hệ quan hệ hợp tác kinh tế với Việt Nam.'),
        u('geo11-b4', 'Thực hành: So sánh cơ cấu kinh tế và thương mại các khu vực, quốc gia trên thế giới', 'Nhận diện các loại biểu đồ thích hợp (tròn, cột, miền, kết hợp) thể hiện số liệu địa lí kinh tế.', 'Tính toán tốc độ tăng trưởng, tỉ trọng ngành và so sánh cán cân thương mại giữa các nền kinh tế lớn.', 'Nhận xét xu hướng phát triển và rút ra bài học hội nhập cho kinh tế Việt Nam.')
      ]}
    ],
    12: [
      { id: 'geo12-hk1', name: 'Địa lí tự nhiên, Địa lí dân cư và Địa lí các ngành kinh tế Việt Nam', semester: 'hk1', units: [
        u('geo12-b1', 'Chương I–II. Vị trí địa lí, Thiên nhiên nhiệt đới ẩm gió mùa, Sự phân hóa đa dạng của thiên nhiên, Sử dụng tài nguyên – Bảo vệ môi trường và Dân cư – Đô thị hóa', 'Trình bày đặc điểm vị trí, thiên nhiên nhiệt đới ẩm gió mùa, phân hóa Bắc–Nam / Đông–Tây / độ cao, dân số, lao động và đô thị hóa VN.', 'Giải thích nguyên nhân phân hóa tự nhiên, thế mạnh – hạn chế của nguồn lao động và tác động của đô thị hóa.', 'Tính toán mật độ dân số, tỉ lệ dân thành thị, biên độ nhiệt và phân tích biểu đồ tự nhiên – dân cư.'),
        u('geo12-b2', 'Chương III. Chuyển dịch cơ cấu kinh tế và Địa lí Nông – Lâm – Thủy sản, Công nghiệp, Dịch vụ Việt Nam', 'Trình bày xu hướng chuyển dịch cơ cấu kinh tế và tình hình phát triển, phân bố các ngành kinh tế trọng điểm.', 'Phân tích các nhân tố phát triển công nghiệp năng lượng, điện tử, nông nghiệp hàng hóa và giao thông, du lịch, ngoại thương.', 'Vận dụng tính tỉ trọng, cán cân xuất nhập khẩu, năng suất và nhận xét biểu đồ chuẩn đề thi TN THPT.'),
        u('geo12-b2b', 'Thực hành: Phân tích số liệu và biểu đồ Địa lí tự nhiên – Dân cư – Kinh tế Việt Nam', 'Đọc và khai thác bảng số liệu khí hậu, dân số và sản lượng các ngành kinh tế Việt Nam.', 'Tính toán biên độ nhiệt, tỉ lệ gia tăng dân số, năng suất lúa và giá trị xuất nhập khẩu.', 'Viết nhận xét ngắn gọn, chính xác từ bảng số liệu và biểu đồ địa lí Việt Nam.')
      ]},
      { id: 'geo12-hk2', name: 'Địa lí các vùng kinh tế và Biển đảo Việt Nam', semester: 'hk2', units: [
        u('geo12-b3', 'Chương IV (Phần 1). Trung du miền núi Bắc Bộ, Đồng bằng sông Hồng, Bắc Trung Bộ, Duyên hải Nam Trung Bộ và Tây Nguyên', 'Trình bày vị trí, thế mạnh, hạn chế và hướng chuyên môn hóa sản xuất của các vùng kinh tế phía Bắc và miền Trung – Tây Nguyên.', 'Phân tích thế mạnh nổi bật từng vùng (thủy điện, kinh tế biển, cây công nghiệp lâu năm, du lịch).', 'So sánh cơ cấu kinh tế các vùng qua bảng số liệu và giải thích giải pháp ứng phó thiên tai.'),
        u('geo12-b4', 'Chương IV (Phần 2). Đông Nam Bộ, Đồng bằng sông Cửu Long và Phát triển kinh tế – quốc phòng ở Biển Đông', 'Trình bày thế mạnh phát triển kinh tế – xã hội của vùng Đông Nam Bộ (có Tây Ninh), ĐBSCL và chiến lược kinh tế biển Việt Nam.', 'Phân tích vai trò đầu tàu của Đông Nam Bộ và vấn đề sử dụng hợp lí tự nhiên thích ứng biến đổi khí hậu ở ĐBSCL.', 'Đề xuất hướng phát triển nông nghiệp công nghệ cao, du lịch và công nghiệp xanh tại Tây Ninh.'),
        u('geo12-b5', 'Địa lí địa phương tỉnh Tây Ninh & Phát triển kinh tế gắn với bảo vệ chủ quyền biên giới, biển đảo', 'Trình bày vị trí địa lí, tài nguyên đất – nước (hồ Dầu Tiếng, núi Bà Đen) và thế mạnh kinh tế Tây Ninh.', 'Phân tích tiềm năng phát triển nông nghiệp công nghệ cao, kinh tế cửa khẩu và du lịch sinh thái – tâm linh.', 'Đề xuất giải pháp phát triển kinh tế xanh, bền vững tại địa phương.')
      ]}
    ]
  };

  // ==================== 11. GIÁO DỤC CÔNG DÂN (THCS LỚP 6–9 – KNTT) ====================
  const gdcdCurriculum = {
    6: [
      { id: 'gdcd6-hk1', name: 'Học kì I: Truyền thống gia đình, Yêu thương, Siêng năng, Trung thực, Tự lập, Tự nhận thức', semester: 'hk1', units: [
        u('gdcd6-b1', 'Bài 1–2. Tự hào truyền thống gia đình – dòng họ và Yêu thương con người', 'Nêu được khái niệm, biểu hiện và ý nghĩa của truyền thống gia đình và lòng yêu thương con người.', 'Phân biệt hành vi biết trân trọng truyền thống với thái độ vô cảm, thờ ơ.', 'Xử lí tình huống thể hiện sự hiếu thảo, sẻ chia và giúp đỡ bạn bè, người khó khăn.'),
        u('gdcd6-b1b', 'Bài 3–4. Siêng năng, kiên trì và Tôn trọng sự thật', 'Trình bày biểu hiện và ý nghĩa của đức tính siêng năng, kiên trì và trung thực, tôn trọng sự thật.', 'Giải thích tác hại của lười biếng, bỏ cuộc và nói dối trong học tập, cuộc sống.', 'Vận dụng xử lí tình huống rèn luyện thói quen học tập đều đặn và dũng cảm nhận lỗi.'),
        u('gdcd6-b1c', 'Bài 5–6. Tự lập và Tự nhận thức bản thân', 'Nêu được biểu hiện của tính tự lập và tầm quan trọng của việc nhận thức đúng ưu – nhược điểm bản thân.', 'Phân tích lợi ích của lối sống tự lập đối với học sinh nội trú.', 'Lập kế hoạch rèn luyện bản thân và xử lí tình huống tự giải quyết công việc cá nhân.')
      ]},
      { id: 'gdcd6-hk2', name: 'Học kì II: Ứng phó tình huống nguy hiểm, Tiết kiệm, Công dân Việt Nam và Quyền trẻ em', semester: 'hk2', units: [
        u('gdcd6-b2', 'Bài 7–8. Ứng phó với tình huống nguy hiểm và Tiết kiệm', 'Nhận diện các tình huống nguy hiểm (thiên tai, cháy nổ, đuối nước, mạng xã hội) và biểu hiện của tiết kiệm.', 'Phân tích cách phòng tránh, thoát hiểm an toàn và phân biệt tiết kiệm với keo kiệt.', 'Xử lí tình huống bảo vệ bản thân và thực hành tiết kiệm điện, nước, thời gian.'),
        u('gdcd6-b2b', 'Bài 9–10. Công dân nước CHXHCN Việt Nam và Quyền, nghĩa vụ cơ bản của công dân', 'Nêu được khái niệm công dân, căn cứ xác định quốc tịch Việt Nam và một số quyền, nghĩa vụ cơ bản.', 'Giải thích mối quan hệ gắn bó giữa Nhà nước CHXHCN Việt Nam và công dân.', 'Vận dụng kiến thức nhận diện các trường hợp mang quốc tịch Việt Nam.'),
        u('gdcd6-b2c', 'Bài 11–12. Quyền cơ bản của trẻ em và Thực hiện quyền, bổn phận trẻ em', 'Kể tên 4 nhóm quyền cơ bản của trẻ em (sống còn, bảo vệ, phát triển, tham gia) và bổn phận của trẻ em.', 'Phân tích hành vi tôn trọng hay xâm phạm quyền trẻ em trong thực tế.', 'Đề xuất cách ứng xử khi chứng kiến hành vi xâm hại quyền trẻ em và thực hiện tốt bổn phận.')
      ]}
    ],
    7: [
      { id: 'gdcd7-hk1', name: 'Học kì I: Truyền thống quê hương, Quan tâm chia sẻ, Tự giác, Giữ chữ tín, Di sản, Ứng phó tâm lí', semester: 'hk1', units: [
        u('gdcd7-b1', 'Bài 1–2. Tự hào truyền thống quê hương và Quan tâm, cảm thông, chia sẻ', 'Nêu được các truyền thống tốt đẹp của quê hương và biểu hiện của sự quan tâm, cảm thông, chia sẻ.', 'Phân tích ý nghĩa của việc giữ gìn truyền thống quê hương và đồng cảm với người xung quanh.', 'Xử lí tình huống thể hiện lòng tự hào quê hương Tây Ninh và sẻ chia với bạn cùng lớp.'),
        u('gdcd7-b1b', 'Bài 3–4. Học tập tự giác, tích cực và Giữ chữ tín', 'Trình bày khái niệm, biểu hiện và ý nghĩa của học tập tự giác và đức tính giữ chữ tín.', 'Phân tích hậu quả của việc học đối phó và thất hứa trong các mối quan hệ.', 'Vận dụng xử lí tình huống rèn luyện tính tự giác và giữ lời hứa.'),
        u('gdcd7-b1c', 'Bài 5–6. Bảo tồn di sản văn hóa và Ứng phó với tâm lí căng thẳng', 'Phân biệt di sản văn hóa vật thể – phi vật thể; nhận diện dấu hiệu căng thẳng tâm lí.', 'Phân tích nguyên nhân căng thẳng ở tuổi học sinh và biện pháp bảo tồn di sản văn hóa.', 'Đề xuất cách vượt qua áp lực thi cử và hành động góp phần bảo vệ di sản địa phương.')
      ]},
      { id: 'gdcd7-hk2', name: 'Học kì II: Phòng chống bạo lực học đường, Quản lí tiền và Phòng chống tệ nạn xã hội', semester: 'hk2', units: [
        u('gdcd7-b2', 'Bài 7. Phòng, chống bạo lực học đường', 'Nhận diện các hình thức bạo lực học đường (thể chất, tinh thần, trên mạng) và hậu quả của nó.', 'Phân tích nguyên nhân và các kĩ năng ứng phó an toàn khi gặp hoặc chứng kiến bạo lực học đường.', 'Xử lí tình huống xây dựng môi trường học đường thân thiện, không bạo lực.'),
        u('gdcd7-b2b', 'Bài 8. Quản lí tiền', 'Nêu được ý nghĩa của quản lí tiền hiệu quả và các nguyên tắc chi tiêu hợp lí.', 'Phân biệt nhu cầu thiết yếu với mong muốn cá nhân; lập bảng theo dõi thu – chi.', 'Xây dựng kế hoạch tiết kiệm tiền phục vụ mục tiêu học tập cụ thể.'),
        u('gdcd7-b2c', 'Bài 9–10. Phòng, chống tệ nạn xã hội và Quyền, nghĩa vụ trong phòng chống tệ nạn', 'Kể tên các tệ nạn xã hội phổ biến (ma túy, cờ bạc, thuốc lá điện tử...) và tác hại.', 'Phân tích quy định pháp luật về phòng chống tệ nạn xã hội ở lứa tuổi vị thành niên.', 'Xử lí tình huống kiên quyết từ chối khi bị rủ rê, lôi kéo vào tệ nạn xã hội.')
      ]}
    ],
    8: [
      { id: 'gdcd8-hk1', name: 'Học kì I: Truyền thống dân tộc, Đa dạng văn hóa, Lao động cần cù, Bảo vệ lẽ phải, Môi trường', semester: 'hk1', units: [
        u('gdcd8-b1', 'Bài 1–2. Tự hào truyền thống dân tộc Việt Nam và Tôn trọng sự đa dạng của các dân tộc', 'Trình bày truyền thống yêu nước, nhân nghĩa của dân tộc và ý nghĩa tôn trọng đa dạng văn hóa.', 'Phân tích biểu hiện thái độ tôn trọng hay kì thị văn hóa các dân tộc.', 'Xử lí tình huống tôn trọng phong tục, ngôn ngữ các dân tộc anh em tại trường PTDTNT.'),
        u('gdcd8-b1b', 'Bài 3–4. Lao động cần cù, sáng tạo và Bảo vệ lẽ phải', 'Nêu được biểu hiện và ý nghĩa của lao động cần cù sáng tạo và dũng cảm bảo vệ lẽ phải.', 'Phân tích sự khác nhau giữa bảo vệ lẽ phải với bảo thủ, cố chấp.', 'Vận dụng xử lí tình huống học tập sáng tạo và đấu tranh chống hành vi sai trái.'),
        u('gdcd8-b1c', 'Bài 5. Bảo vệ môi trường và tài nguyên thiên nhiên', 'Trình bày quy định cơ bản của pháp luật về bảo vệ môi trường, tài nguyên thiên nhiên.', 'Phân tích nguyên nhân, hậu quả của ô nhiễm môi trường và khai thác tài nguyên bừa bãi.', 'Đề xuất hành động cụ thể bảo vệ môi trường xanh – sạch – đẹp trong nhà trường.')
      ]},
      { id: 'gdcd8-hk2', name: 'Học kì II: Mục tiêu cá nhân, Phòng chống bạo lực gia đình, Chi tiêu, Phòng ngừa tai nạn, Lao động', semester: 'hk2', units: [
        u('gdcd8-b2', 'Bài 6–7. Xác định mục tiêu cá nhân và Phòng, chống bạo lực gia đình', 'Nêu được cách xác định mục tiêu cá nhân và các quy định pháp luật về phòng chống bạo lực gia đình.', 'Phân tích tiêu chí mục tiêu cụ thể, khả thi và cách ứng phó khi gặp bạo lực gia đình.', 'Lập kế hoạch mục tiêu học kì và xử lí tình huống bảo vệ bản thân, người thân.'),
        u('gdcd8-b2b', 'Bài 8. Lập kế hoạch chi tiêu', 'Trình bày các bước lập kế hoạch chi tiêu cá nhân hợp lí và lợi ích của tiết kiệm dự phòng.', 'Phân tích thói quen chi tiêu hợp lí và bất hợp lí trong đời sống học sinh.', 'Lập bảng kế hoạch chi tiêu hằng tháng phù hợp với điều kiện học sinh nội trú.'),
        u('gdcd8-b2c', 'Bài 9–10. Phòng ngừa tai nạn vũ khí, cháy nổ, chất độc hại và Quyền, nghĩa vụ lao động của công dân', 'Nêu được quy định pháp luật về phòng ngừa cháy nổ, chất độc hại và quy định sử dụng lao động chưa thành niên.', 'Phân tích trách nhiệm công dân trong phòng cháy chữa cháy và bảo vệ quyền lợi người lao động.', 'Xử lí tình huống nhận diện hành vi vi phạm luật lao động và xử lí sự cố cháy nổ.')
      ]}
    ],
    9: [
      { id: 'gdcd9-hk1', name: 'Học kì I: Lí tưởng sống, Khoan dung, Hoạt động cộng đồng, Khách quan – Công bằng, Hòa bình', semester: 'hk1', units: [
        u('gdcd9-b1', 'Bài 1–2. Sống có lí tưởng và Khoan dung', 'Trình bày khái niệm, ý nghĩa của sống có lí tưởng và lòng khoan dung.', 'Phân biệt khoan dung với bao che, dung túng cho cái xấu, sai phạm.', 'Xử lí tình huống xác định ước mơ nghề nghiệp và ứng xử bao dung với bạn bè.'),
        u('gdcd9-b1b', 'Bài 3–4. Tích cực tham gia hoạt động cộng đồng và Khách quan, công bằng', 'Nêu được biểu hiện và ý nghĩa của hoạt động cộng đồng và thái độ khách quan, công bằng.', 'Phân tích tác hại của định kiến, thiên vị trong đánh giá và giải quyết công việc.', 'Đề xuất hoạt động thiện nguyện cộng đồng và xử lí tình huống đòi hỏi sự công tâm.'),
        u('gdcd9-b1c', 'Bài 5. Bảo vệ hòa bình', 'Trình bày giá trị của hòa bình và biểu hiện của tinh thần yêu chuộng hòa bình.', 'Phân tích hậu quả chiến tranh, xung đột và truyền thống yêu hòa bình của dân tộc Việt Nam.', 'Vận dụng giải quyết mâu thuẫn bằng đối thoại hòa bình trong học đường và đời sống.')
      ]},
      { id: 'gdcd9-hk2', name: 'Học kì II: Quản lí thời gian, Thích ứng, Tiêu dùng thông minh, Vi phạm pháp luật và Kinh doanh – Thuế', semester: 'hk2', units: [
        u('gdcd9-b2', 'Bài 6–7. Quản lí thời gian hiệu quả và Thích ứng với thay đổi', 'Trình bày các nguyên tắc quản lí thời gian (ưu tiên việc quan trọng – khẩn cấp) và kĩ năng thích ứng.', 'Phân tích nguyên nhân lãng phí thời gian và cách vượt qua khó khăn khi chuyển cấp học.', 'Xây dựng thời gian biểu ôn thi vào lớp 10 khoa học và hiệu quả.'),
        u('gdcd9-b2b', 'Bài 8. Tiêu dùng thông minh', 'Nêu được đặc điểm, nguyên tắc và lợi ích của tiêu dùng thông minh.', 'Phân biệt hành vi mua sắm theo phong trào với tiêu dùng có kế hoạch, an toàn.', 'Xử lí tình huống mua sắm trực tuyến an toàn và bảo vệ quyền lợi người tiêu dùng.'),
        u('gdcd9-b2c', 'Bài 9–10. Vi phạm pháp luật – Trách nhiệm pháp lí và Quyền tự do kinh doanh, nghĩa vụ đóng thuế', 'Phân biệt 4 loại vi phạm pháp luật (hình sự, hành chính, dân sự, kỉ luật) và nêu nghĩa vụ nộp thuế.', 'Phân tích dấu hiệu vi phạm pháp luật và ý nghĩa của thuế đối với ngân sách nhà nước.', 'Vận dụng pháp luật xác định đúng loại trách nhiệm pháp lí trong các tình huống thực tiễn.')
      ]}
    ]
  };

  // ==================== 12. GIÁO DỤC KINH TẾ VÀ PHÁP LUẬT (THPT LỚP 10–12 – KNTT) ====================
  const ktplCurriculum = {
    10: [
      { id: 'ktpl10-hk1', name: 'Phần 1. Giáo dục Kinh tế (Nền kinh tế, Thị trường, Ngân sách, Thuế, Sản xuất KD, Tín dụng, Tài chính cá nhân)', semester: 'hk1', units: [
        u('ktpl10-b1', 'Chủ đề 1–3. Các hoạt động kinh tế, Các chủ thể kinh tế, Thị trường – Cơ chế thị trường và Ngân sách nhà nước – Thuế', 'Nêu được 4 hoạt động kinh tế cơ bản, vai trò các chủ thể, chức năng thị trường, ngân sách nhà nước và các loại thuế phổ biến.', 'Phân tích ưu – nhược điểm cơ chế thị trường và giải thích vì sao công dân phải thực hiện nghĩa vụ nộp thuế.', 'Vận dụng kiến thức kinh tế nhận xét hoạt động thị trường và nghĩa vụ thuế trong thực tế.'),
        u('ktpl10-b2', 'Chủ đề 4–6. Sản xuất kinh doanh – Mô hình doanh nghiệp, Tín dụng – Dịch vụ tín dụng và Lập kế hoạch tài chính cá nhân', 'Phân biệt các mô hình hộ kinh doanh, hợp tác xã, doanh nghiệp; nêu đặc điểm tín dụng ngân hàng, tín dụng thương mại.', 'Phân tích rủi ro vay nặng lãi (“tín dụng đen”) và các bước lập kế hoạch tài chính cá nhân.', 'Lập kế hoạch tài chính cá nhân ngắn hạn/dài hạn và xử lí tình huống sử dụng dịch vụ tín dụng an toàn.'),
        u('ktpl10-b2b', 'Thực hành Kinh tế: Phân tích tình huống Thuế, Tín dụng và Kế hoạch tài chính cá nhân', 'Nhận diện các loại thuế trực thu, gián thu và các sản phẩm tín dụng hợp pháp.', 'Tính toán lãi suất đơn giản và phân tích cân đối thu – chi cá nhân.', 'Đề xuất quyết định tài chính an toàn, tránh rủi ro lừa đảo tín dụng.')
      ]},
      { id: 'ktpl10-hk2', name: 'Phần 2. Giáo dục Pháp luật (Hệ thống chính trị, Pháp luật, Hiến pháp 2013)', semester: 'hk2', units: [
        u('ktpl10-b3', 'Chủ đề 7. Hệ thống chính trị nước Cộng hòa xã hội chủ nghĩa Việt Nam', 'Trình bày cấu trúc, đặc điểm và nguyên tắc hoạt động của Hệ thống chính trị và Bộ máy nhà nước CHXHCN Việt Nam.', 'Phân biệt chức năng của Quốc hội, Chính phủ, Tòa án nhân dân và Viện kiểm sát nhân dân.', 'Liên hệ vai trò của tổ chức Đoàn Thanh niên và trách nhiệm công dân trẻ.'),
        u('ktpl10-b3b', 'Chủ đề 8. Pháp luật và Thực hiện pháp luật', 'Nêu đặc điểm, vai trò của pháp luật và 4 hình thức thực hiện pháp luật (sử dụng, thi hành, tuân thủ, áp dụng).', 'Phân biệt chính xác 4 hình thức thực hiện pháp luật qua các tình huống đời sống.', 'Vận dụng pháp luật đánh giá hành vi chấp hành hay vi phạm pháp luật của công dân.'),
        u('ktpl10-b3c', 'Chủ đề 9. Hiến pháp nước Cộng hòa xã hội chủ nghĩa Việt Nam năm 2013', 'Trình bày vị trí, đặc điểm và nội dung cơ bản của Hiến pháp 2013 về chế độ chính trị, kinh tế và quyền con người.', 'Phân tích ý nghĩa đạo luật gốc của Hiến pháp đối với hệ thống pháp luật Việt Nam.', 'Vận dụng quy định Hiến pháp giải quyết tình huống về quyền và nghĩa vụ cơ bản của công dân.')
      ]}
    ],
    11: [
      { id: 'ktpl11-hk1', name: 'Phần 1. Giáo dục Kinh tế (Cạnh tranh, Cung – Cầu, Lạm phát, Thất nghiệp, Kinh doanh, Đạo đức KD, Văn hóa tiêu dùng)', semester: 'hk1', units: [
        u('ktpl11-b1', 'Chủ đề 1–3. Cạnh tranh trong kinh tế thị trường, Cung – Cầu, Lạm phát và Thất nghiệp', 'Trình bày khái niệm, nguyên nhân, loại hình và hậu quả của cạnh tranh, quan hệ cung – cầu, lạm phát và thất nghiệp.', 'Phân tích tác động của giá cả đến cung – cầu và vai trò điều tiết của Nhà nước trong kiểm soát lạm phát, giải quyết việc làm.', 'Vận dụng quan hệ cung – cầu giải thích biến động giá nông sản và hành vi tiêu dùng hợp lí.'),
        u('ktpl11-b2', 'Chủ đề 4–6. Ý tưởng – Cơ hội kinh doanh, Đạo đức kinh doanh và Văn hóa tiêu dùng', 'Nêu được năng lực cần thiết của người kinh doanh, biểu hiện đạo đức kinh doanh và đặc điểm văn hóa tiêu dùng Việt Nam.', 'Phân tích tác hại của hành vi cạnh tranh không lành mạnh, vi phạm đạo đức kinh doanh.', 'Đánh giá tình huống kinh doanh và xây dựng thói quen tiêu dùng thông minh, ủng hộ hàng Việt.'),
        u('ktpl11-b2b', 'Thực hành Kinh tế: Phân tích biểu đồ Cung – Cầu, Lạm phát và Ý tưởng khởi nghiệp học sinh', 'Đọc hiểu số liệu chỉ số giá tiêu dùng (CPI) và tỉ lệ thất nghiệp.', 'Phân tích cơ hội, rủi ro khi hình thành ý tưởng kinh doanh sản phẩm địa phương.', 'Đề xuất giải pháp tiêu dùng tiết kiệm, xanh và bền vững.')
      ]},
      { id: 'ktpl11-hk2', name: 'Phần 2. Giáo dục Pháp luật (Quyền bình đẳng của công dân và Các quyền dân chủ cơ bản)', semester: 'hk2', units: [
        u('ktpl11-b3', 'Chủ đề 7. Quyền bình đẳng của công dân trước pháp luật (giới, dân tộc, tôn giáo)', 'Trình bày nội dung quyền bình đẳng trước pháp luật, bình đẳng giới và bình đẳng giữa các dân tộc, tôn giáo.', 'Phân tích chính sách ưu tiên phát triển giáo dục, kinh tế vùng dân tộc thiểu số và miền núi.', 'Vận dụng pháp luật bảo vệ quyền bình đẳng và chống phân biệt đối xử trong đời sống.'),
        u('ktpl11-b3b', 'Chủ đề 8. Quyền dân chủ của công dân (bầu cử, ứng cử, tham gia quản lí nhà nước, khiếu nại, tố cáo)', 'Nêu được nội dung, nguyên tắc bầu cử – ứng cử và khái niệm quyền khiếu nại, tố cáo.', 'Phân biệt chính xác mục đích, chủ thể và trình tự của khiếu nại với tố cáo.', 'Xử lí tình huống thực hiện quyền khiếu nại, tố cáo đúng pháp luật.'),
        u('ktpl11-b3c', 'Chủ đề 9. Các quyền tự do cơ bản của công dân (thân thể, chỗ ở, thư tín, ngôn luận, báo chí)', 'Trình bày nội dung quyền bất khả xâm phạm về thân thể, chỗ ở, an toàn bí mật thư tín và tự do ngôn luận.', 'Xác định đúng hành vi vi phạm quyền tự do cơ bản trong các tình huống thực tế và trên mạng xã hội.', 'Vận dụng quy định pháp luật bảo vệ quyền riêng tư và phát ngôn chuẩn mực, có trách nhiệm.')
      ]}
    ],
    12: [
      { id: 'ktpl12-hk1', name: 'Phần 1. Giáo dục Kinh tế (Tăng trưởng – Phát triển, Hội nhập KTQT, Bảo hiểm – An sinh, Lập kế hoạch KD, Trách nhiệm XH doanh nghiệp, Quản lí thu chi)', semester: 'hk1', units: [
        u('ktpl12-b1', 'Chủ đề 1–3. Tăng trưởng – Phát triển kinh tế, Hội nhập kinh tế quốc tế và Bảo hiểm – An sinh xã hội', 'Nêu được các chỉ tiêu GDP, GNI, chỉ số phát triển con người HDI, các cấp độ hội nhập kinh tế quốc tế và các loại hình bảo hiểm (BHXH, BHYT, BHTN, BH thương mại).', 'Phân tích mối quan hệ giữa tăng trưởng kinh tế và phát triển bền vững; vai trò của hệ thống an sinh xã hội.', 'Phân tích tình huống tham gia BHYT/BHXH và đánh giá tác động của các hiệp định FTA (CPTPP, EVFTA) tới xuất khẩu Việt Nam.'),
        u('ktpl12-b2', 'Chủ đề 4–6. Lập kế hoạch kinh doanh, Trách nhiệm xã hội của doanh nghiệp và Quản lí thu chi trong gia đình', 'Trình bày cấu trúc bản kế hoạch kinh doanh, 4 hình thức trách nhiệm xã hội của doanh nghiệp (kinh tế, pháp lí, đạo đức, nhân văn) và nguyên tắc quản lí thu chi gia đình.', 'Phân tích vai trò của trách nhiệm xã hội doanh nghiệp và lập cân đối thu – chi hộ gia đình.', 'Vận dụng phân tích bảng kế hoạch kinh doanh và xử lí tình huống tài chính gia đình.'),
        u('ktpl12-b2b', 'Thực hành Kinh tế 12: Xử lí tình huống Hội nhập, Bảo hiểm và Quản lí tài chính gia đình', 'Nhận diện đúng quyền lợi các gói BHXH, BHYT, BHTN và cấu trúc kế hoạch kinh doanh.', 'Phân tích tác động của trách nhiệm xã hội doanh nghiệp tới thương hiệu và cộng đồng.', 'Vận dụng lập kế hoạch cân đối thu – chi và dự phòng rủi ro cho hộ gia đình.')
      ]},
      { id: 'ktpl12-hk2', name: 'Phần 2. Giáo dục Pháp luật (Quyền – Nghĩa vụ công dân về kinh tế, hôn nhân, học tập, môi trường, văn hóa và Pháp luật quốc tế)', semester: 'hk2', units: [
        u('ktpl12-b3', 'Chủ đề 7–8. Quyền và nghĩa vụ công dân về kinh doanh – nộp thuế, sở hữu tài sản, hôn nhân – gia đình, học tập, bảo vệ sức khỏe, môi trường và di sản', 'Trình bày quyền và nghĩa vụ pháp lí cơ bản của công dân trong các lĩnh vực kinh doanh, tài sản, hôn nhân, giáo dục, y tế, môi trường.', 'Xác định hành vi vi phạm và hậu quả pháp lí trong các tình huống thực tế (hợp đồng, thừa kế, hôn nhân, môi trường).', 'Vận dụng pháp luật bảo vệ quyền và lợi ích hợp pháp của bản thân, gia đình chuẩn đề thi TN THPT.'),
        u('ktpl12-b4', 'Chủ đề 9. Một số vấn đề cơ bản của Pháp luật quốc tế (Công pháp quốc tế, Luật Biển UNCLOS 1982, Tổ chức WTO)', 'Trình bày nguyên tắc cơ bản của pháp luật quốc tế, các vùng biển theo UNCLOS 1982 và nguyên tắc thương mại quốc tế WTO.', 'Phân biệt nội thủy, lãnh hải, vùng tiếp giáp lãnh hải, vùng đặc quyền kinh tế (200 hải lí) và thềm lục địa.', 'Vận dụng UNCLOS 1982 và pháp luật quốc tế giải thích quyền chủ quyền biển đảo và hội nhập của Việt Nam.'),
        u('ktpl12-b4b', 'Tổng ôn tình huống Pháp luật chuẩn cấu trúc thi Tốt nghiệp THPT', 'Hệ thống hóa các quyền, nghĩa vụ pháp lí trọng tâm và nguyên tắc công pháp quốc tế.', 'Phân tích các tình huống pháp lí đa chiều dạng câu hỏi Đúng – Sai 4 ý.', 'Vận dụng chính xác quy định pháp luật Việt Nam và UNCLOS 1982 để giải quyết vấn đề thực tiễn.')
      ]}
    ]
  };

  ExamApp.Curriculum.lit = litCurriculum;
  ExamApp.Curriculum.eng = engCurriculum;
  ExamApp.Curriculum.lsdl = lsdlCurriculum;
  ExamApp.Curriculum.hist = histCurriculum;
  ExamApp.Curriculum.geo = geoCurriculum;
  ExamApp.Curriculum.gdcd = gdcdCurriculum;
  ExamApp.Curriculum.ktpl = ktplCurriculum;
})();
