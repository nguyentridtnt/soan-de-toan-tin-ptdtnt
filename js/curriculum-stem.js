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

  // ==================== 1. KHOA HỌC TỰ NHIÊN (THCS LỚP 6–9 – KNTT) ====================
  const khtnCurriculum = {
    6: [
      {
        id: 'khtn6-c1', name: 'Chương I. Mở đầu về Khoa học tự nhiên', semester: 'hk1',
        units: [
          u('khtn6-b1', 'Bài 1–3. Giới thiệu KHTN & Quy định an toàn trong phòng thực hành', 'Nêu được khái niệm KHTN, các lĩnh vực chủ yếu và quy định an toàn trong phòng thực hành.', 'Phân biệt được vật sống, vật không sống và các kí hiệu cảnh báo an toàn.', 'Vận dụng quy tắc an toàn khi sử dụng kính lúp, kính hiển vi và thiết bị thực hành.'),
          u('khtn6-b2', 'Bài 4–7. Đo chiều dài, khối lượng, thời gian và nhiệt độ', 'Nêu được đơn vị đo cơ bản (m, kg, s, °C) và dụng cụ đo tương ứng.', 'Trình bày được cách ước lượng, chọn dụng cụ và đọc kết quả đo chính xác.', 'Vận dụng thực hành đo và xử lí sai số đơn giản trong đời sống.')
        ]
      },
      {
        id: 'khtn6-c2', name: 'Chương II & III. Các thể của chất, Oxygen, Không khí và Vật liệu', semester: 'hk1',
        units: [
          u('khtn6-b3', 'Bài 8. Sự đa dạng và các thể cơ bản của chất. Tính chất của chất', 'Nêu được ba thể cơ bản (rắn, lỏng, khí) và tính chất vật lí, hóa học của chất.', 'Giải thích được sự chuyển thể (nóng chảy, đông đặc, sôi, bay hơi, ngưng tụ).', 'Vận dụng tính chất của chất để giải thích hiện tượng tự nhiên và đời sống.'),
          u('khtn6-b4', 'Bài 9–10. Oxygen và không khí', 'Nêu được thành phần không khí (78% N2, 21% O2, 1% khí khác) và tính chất của oxygen.', 'Giải thích được vai trò của oxygen đối với sự sống, sự cháy và nguyên nhân ô nhiễm không khí.', 'Đề xuất được biện pháp bảo vệ không khí trong lành và phòng chống cháy nổ.'),
          u('khtn6-b5', 'Bài 11–14. Một số vật liệu, nhiên liệu, nguyên liệu, lương thực – thực phẩm', 'Liệt kê được một số vật liệu, nhiên liệu, nguyên liệu và lương thực thông dụng.', 'Trình bày được tính chất, ứng dụng và cách sử dụng an toàn, tiết kiệm.', 'Vận dụng mô hình 3R sử dụng vật liệu bền vững và bảo đảm an toàn thực phẩm.')
        ]
      },
      {
        id: 'khtn6-c3', name: 'Chương IV & V. Hỗn hợp, Tách chất và Tế bào', semester: 'hk1',
        units: [
          u('khtn6-b6', 'Bài 15–17. Chất tinh khiết, hỗn hợp, dung dịch và tách chất', 'Nhận biết được chất tinh khiết, hỗn hợp đồng nhất, hỗn hợp không đồng nhất, dung dịch.', 'Phân biệt được huyền phù, nhũ tương, dung dịch và nguyên tắc lọc, cô cạn, chiết.', 'Đề xuất và thực hiện được cách tách chất ra khỏi hỗn hợp trong thực tế.'),
          u('khtn6-b7', 'Bài 18–21. Tế bào – Đơn vị cơ bản của sự sống và tổ chức cơ thể đa bào', 'Nêu được khái niệm tế bào, các thành phần chính của tế bào và các cấp tổ chức cơ thể.', 'Phân biệt được tế bào nhân sơ với nhân thực, tế bào thực vật với tế bào động vật.', 'Giải thích được ý nghĩa sự lớn lên và sinh sản của tế bào đối với sự lớn lên của sinh vật.')
        ]
      },
      {
        id: 'khtn6-c4', name: 'Chương VI & VII. Đa dạng thế giới sống', semester: 'hk2',
        units: [
          u('khtn6-b8', 'Bài 22–28. Phân loại thế giới sống, Virus, Vi khuẩn, Nguyên sinh vật và Nấm', 'Nêu được năm giới sinh vật, cấu tạo sơ lược của virus, vi khuẩn, nguyên sinh vật và nấm.', 'Trình bày được vai trò và tác hại của virus, vi khuẩn, nấm; xây dựng khóa lưỡng phân đơn giản.', 'Đề xuất được biện pháp phòng chống bệnh do virus, vi khuẩn, nấm gây ra.'),
          u('khtn6-b9', 'Bài 29–34. Thực vật, Động vật và Đa dạng sinh học', 'Nhận biết được các nhóm thực vật (Rêu, Dương xỉ, Hạt trần, Hạt kín) và động vật (không xương sống, có xương sống).', 'So sánh đặc điểm nhận dạng các nhóm thực vật, động vật và vai trò của đa dạng sinh học.', 'Đề xuất hành động cụ thể bảo vệ đa dạng sinh học tại địa phương.')
        ]
      },
      {
        id: 'khtn6-c5', name: 'Chương VIII, IX & X. Lực, Năng lượng và Trái Đất – Bầu trời', semester: 'hk2',
        units: [
          u('khtn6-b10', 'Bài 35–40. Lực, biểu diễn lực, lực hấp dẫn, trọng lượng và lực ma sát', 'Nêu được khái niệm lực, đơn vị Newton, trọng lượng, lực tiếp xúc, lực không tiếp xúc và lực ma sát.', 'Biểu diễn được lực bằng mũi tên; phân biệt khối lượng và trọng lượng; nêu tác hại và lợi ích của ma sát.', 'Vận dụng tính trọng lượng P = 10m và cách làm tăng/giảm ma sát trong đời sống.'),
          u('khtn6-b11', 'Bài 41–42. Năng lượng và bảo toàn năng lượng', 'Nêu được các dạng năng lượng cơ bản, nhiên liệu hóa thạch và năng lượng tái tạo.', 'Phân tích được sự chuyển hóa năng lượng và định luật bảo toàn năng lượng trong tình huống đơn giản.', 'Đề xuất biện pháp sử dụng năng lượng tiết kiệm và hiệu quả trong gia đình.'),
          u('khtn6-b12', 'Bài 43–46. Chuyển động của Mặt Trời, Mặt Trăng, Hệ Mặt Trời và Ngân Hà', 'Nêu được chuyển động tự quay của Trái Đất, các pha của Mặt Trăng và thành phần Hệ Mặt Trời.', 'Giải thích được hiện tượng mọc – lặn của Mặt Trời và các hình dạng nhìn thấy của Mặt Trăng.', 'Vận dụng kiến thức thiên văn giải thích chu kì ngày đêm và lịch âm dương.')
        ]
      }
    ],
    7: [
      {
        id: 'khtn7-c1', name: 'Chương I & II. Nguyên tử, Bảng tuần hoàn và Phân tử – Liên kết hóa học', semester: 'hk1',
        units: [
          u('khtn7-b1', 'Bài 2–4. Nguyên tử, Nguyên tố hóa học và Sơ lược bảng tuần hoàn', 'Nêu được cấu tạo nguyên tử (p, n, e), khái niệm nguyên tố hóa học, kí hiệu hóa học và cấu tạo bảng tuần hoàn.', 'Xác định được vị trí (ô, chu kì, nhóm) của 20 nguyên tố đầu và phân loại kim loại, phi kim, khí hiếm.', 'Vận dụng bảng tuần hoàn tra cứu khối lượng nguyên tử và tính chất cơ bản của nguyên tố.'),
          u('khtn7-b2', 'Bài 5–7. Phân tử, Đơn chất – Hợp chất, Liên kết hóa học và Hóa trị – Công thức hóa học', 'Nêu được khái niệm phân tử, đơn chất, hợp chất, liên kết ion, liên kết cộng hóa trị và quy tắc hóa trị.', 'Tính được khối lượng phân tử, phần trăm nguyên tố và lập được công thức hóa học theo hóa trị.', 'Vận dụng công thức hóa học tính toán thành phần các chất quen thuộc trong đời sống.')
        ]
      },
      {
        id: 'khtn7-c2', name: 'Chương III, IV & V. Tốc độ, Âm thanh và Ánh sáng', semester: 'hk1',
        units: [
          u('khtn7-b3', 'Bài 8–11. Tốc độ, Đồ thị quãng đường – thời gian và An toàn giao thông', 'Nêu được ý nghĩa, công thức tính tốc độ v = s/t, đơn vị đo và tác dụng của thiết bị bắn tốc độ.', 'Đọc và vẽ được đồ thị quãng đường – thời gian cho chuyển động đều.', 'Vận dụng công thức tốc độ giải bài toán chuyển động và giải thích quy định khoảng cách an toàn giao thông.'),
          u('khtn7-b4', 'Bài 12–14. Sóng âm, Độ cao – Độ to của âm và Phản xạ âm', 'Nêu được nguồn âm, môi trường truyền âm, mối liên hệ tần số – độ cao, biên độ – độ to và hiện tượng phản xạ âm.', 'Phân biệt được vật phản xạ âm tốt/kém và giải thích hiện tượng tiếng vang.', 'Đề xuất biện pháp chống ô nhiễm tiếng ồn trong trường học và khu dân cư.'),
          u('khtn7-b5', 'Bài 15–17. Ánh sáng, tia sáng, sự phản xạ ánh sáng và ảnh qua gương phẳng', 'Phát biểu được định luật phản xạ ánh sáng và đặc điểm ảnh của vật tạo bởi gương phẳng.', 'Vẽ được đường truyền tia sáng phản xạ và dựng ảnh của vật đơn giản qua gương phẳng.', 'Vận dụng tính chất phản xạ ánh sáng giải thích ứng dụng gương trong đời sống.')
        ]
      },
      {
        id: 'khtn7-c3', name: 'Chương VI & VII. Từ trường và Trao đổi chất ở sinh vật', semester: 'hk2',
        units: [
          u('khtn7-b6', 'Bài 18–20. Nam châm, Từ trường, Từ trường Trái Đất và Nam châm điện', 'Nêu được tính chất từ của nam châm, khái niệm từ trường, đường sức từ và cấu tạo nam châm điện.', 'Xác định được cực từ của nam châm, chiều đường sức từ và cách sử dụng la bàn.', 'Giải thích được cách làm tăng lực từ của nam châm điện và ứng dụng thực tiễn.'),
          u('khtn7-b7', 'Bài 21–27. Quang hợp, Hô hấp tế bào và Trao đổi khí – nước ở sinh vật', 'Viết được phương trình chữ của quang hợp, hô hấp tế bào; nêu vai trò của nước và chất dinh dưỡng.', 'Phân tích mối quan hệ giữa quang hợp và hô hấp tế bào; giải thích cấu tạo khí khổng, mạch gỗ – mạch rây.', 'Vận dụng kiến thức giải thích các biện pháp trồng trọt, bảo quản nông sản và bảo vệ cây xanh.')
        ]
      },
      {
        id: 'khtn7-c4', name: 'Chương VIII, IX & X. Cảm ứng, Sinh trưởng, Phát triển và Sinh sản', semester: 'hk2',
        units: [
          u('khtn7-b8', 'Bài 31–34. Cảm ứng, Tập tính và Sinh trưởng – Phát triển ở sinh vật', 'Nêu được khái niệm cảm ứng, tập tính bẩm sinh/học được, sinh trưởng và phát triển ở sinh vật.', 'Phân biệt các hình thức cảm ứng ở thực vật, tập tính ở động vật và các nhân tố ảnh hưởng đến sinh trưởng.', 'Vận dụng kiến thức vào chăm sóc cây trồng, vật nuôi và hình thành thói quen học tập tốt.'),
          u('khtn7-b9', 'Bài 36–39. Sinh sản ở sinh vật và Cơ thể sinh vật là một thể thống nhất', 'Nêu được khái niệm sinh sản vô tính và sinh sản hữu tính ở thực vật, động vật.', 'So sánh ưu, nhược điểm của sinh sản vô tính và hữu tính; trình bày các yếu tố ảnh hưởng đến sinh sản.', 'Vận dụng nhân giống vô tính (giâm, chiết, ghép) trong nông nghiệp địa phương.')
        ]
      }
    ],
    8: [
      {
        id: 'khtn8-c1', name: 'Chương I & II. Phản ứng hóa học và Một số hợp chất thông dụng', semester: 'hk1',
        units: [
          u('khtn8-b1', 'Bài 2–7. Phản ứng hóa học, Định luật bảo toàn khối lượng, Mol, Tỉ khối, Dung dịch và Tốc độ phản ứng', 'Phát biểu được định luật bảo toàn khối lượng, khái niệm mol, khối lượng mol, nồng độ C% và CM.', 'Lập được phương trình hóa học, tính số mol, nồng độ dung dịch và nêu các yếu tố ảnh hưởng tốc độ phản ứng.', 'Vận dụng tính toán lượng chất theo phương trình hóa học (kể cả hiệu suất phản ứng).'),
          u('khtn8-b2', 'Bài 8–12. Acid, Base, Thang pH, Oxide, Muối và Phân bón hóa học', 'Nêu được khái niệm, tính chất hóa học đặc trưng của acid, base, oxide, muối và ý nghĩa thang pH.', 'Viết được phương trình hóa học minh họa tính chất của acid, base, oxide, muối và phân loại phân bón.', 'Vận dụng nhận biết chất, xử lí đất chua/kiềm và sử dụng phân bón hợp lí trong nông nghiệp.')
        ]
      },
      {
        id: 'khtn8-c2', name: 'Chương III & IV. Khối lượng riêng, Áp suất và Tác dụng làm quay của lực', semester: 'hk1',
        units: [
          u('khtn8-b3', 'Bài 13–17. Khối lượng riêng, Áp suất, Áp suất chất lỏng – khí quyển và Lực đẩy Archimedes', 'Nêu được công thức khối lượng riêng D = m/V, áp suất p = F/S và lực đẩy Archimedes FA = d.V.', 'Giải thích được sự tồn tại áp suất chất lỏng, áp suất khí quyển và điều kiện vật nổi – chìm.', 'Vận dụng công thức tính D, p, FA giải bài toán và giải thích hiện tượng thực tế.'),
          u('khtn8-b4', 'Bài 18–19. Tác dụng làm quay của lực (Moment lực) và Đòn bẩy', 'Nêu được khái niệm moment lực và cấu tạo các loại đòn bẩy.', 'Phân tích được tác dụng làm quay của lực và lợi ích về lực/đường đi của đòn bẩy.', 'Vận dụng nguyên tắc đòn bẩy giải thích hoạt động của kìm, kéo, xe rùa, mái chèo.')
        ]
      },
      {
        id: 'khtn8-c3', name: 'Chương V & VI. Điện và Nhiệt', semester: 'hk2',
        units: [
          u('khtn8-b5', 'Bài 20–25. Sự nhiễm điện, Dòng điện, Mạch điện, Tác dụng dòng điện và Đo I, U', 'Nêu được khái niệm dòng điện, nguồn điện, chất dẫn/cách điện, các tác dụng của dòng điện và đơn vị A, V.', 'Vẽ được sơ đồ mạch điện đơn giản, mô tả cách mắc ampe kế, vôn kế và công dụng cầu chì, rơle, chuông điện.', 'Vận dụng quy tắc an toàn điện trong sinh hoạt gia đình.'),
          u('khtn8-b6', 'Bài 26–29. Năng lượng nhiệt, Sự truyền nhiệt và Sự nở vì nhiệt', 'Nêu được khái niệm năng lượng nhiệt, dẫn nhiệt, đối lưu, bức xạ nhiệt và sự nở vì nhiệt của chất rắn, lỏng, khí.', 'So sánh khả năng dẫn nhiệt của các chất và giải thích hiệu ứng nhà kính.', 'Vận dụng kiến thức truyền nhiệt, nở vì nhiệt giải thích thiết kế đường ray, bình giữ nhiệt, nhà cửa.')
        ]
      },
      {
        id: 'khtn8-c4', name: 'Chương VII & VIII. Sinh học cơ thể người và Sinh vật – Môi trường', semester: 'hk2',
        units: [
          u('khtn8-b7', 'Bài 30–38. Các hệ cơ quan ở người (Vận động, Tiêu hóa, Tuần hoàn, Hô hấp, Bài tiết, Thần kinh, Nội tiết, Sinh sản)', 'Nêu được cấu tạo và chức năng chính của các hệ cơ quan trong cơ thể người.', 'Giải thích cơ chế phối hợp hoạt động giữa các hệ cơ quan và nguyên nhân các bệnh thường gặp.', 'Đề xuất biện pháp rèn luyện thể chất, dinh dưỡng hợp lí và phòng chống tệ nạn, bệnh tật.'),
          u('khtn8-b8', 'Bài 41–46. Môi trường, Quần thể, Quần xã, Hệ sinh thái và Cân bằng tự nhiên', 'Nêu được khái niệm môi trường sống, nhân tố sinh thái, quần thể, quần xã, chuỗi – lưới thức ăn và hệ sinh thái.', 'Phân tích được mối quan hệ giữa các sinh vật và lập sơ đồ chuỗi, lưới thức ăn.', 'Đề xuất biện pháp bảo vệ môi trường, ứng phó biến đổi khí hậu tại Tây Ninh.')
        ]
      }
    ],
    9: [
      {
        id: 'khtn9-c1', name: 'Chương I, II & III. Năng lượng cơ học, Ánh sáng và Điện – Điện từ', semester: 'hk1',
        units: [
          u('khtn9-b1', 'Bài 2–3. Động năng, Thế năng, Cơ năng, Công và Công suất', 'Viết được công thức động năng, thế năng trọng trường, công cơ học A = F.s và công suất P = A/t.', 'Phân tích sự chuyển hóa giữa động năng và thế năng trong các chuyển động cơ học.', 'Vận dụng công thức tính cơ năng, công, công suất giải bài toán thực tế.'),
          u('khtn9-b2', 'Bài 4–9. Khúc xạ ánh sáng, Tán sắc, Lăng kính, Thấu kính hội tụ – phân kì và Kính lúp', 'Nêu được định luật khúc xạ ánh sáng, hiện tượng phản xạ toàn phần, tán sắc và đặc điểm ảnh qua thấu kính.', 'Vẽ được sơ đồ tạo ảnh qua thấu kính hội tụ, thấu kính phân kì và giải thích màu sắc vật.', 'Vận dụng kiến thức thấu kính tính khoảng cách ảnh, độ phóng đại và giải thích cách dùng kính lúp.'),
          u('khtn9-b3', 'Bài 10–16. Định luật Ohm, Đoạn mạch nối tiếp – song song, Năng lượng điện, Công suất điện và Cảm ứng điện từ', 'Phát biểu được định luật Ohm I = U/R, công thức điện trở dây dẫn, công suất điện P = U.I và hiện tượng cảm ứng điện từ.', 'Tính được điện trở tương đương, cường độ dòng điện, hiệu điện thế trong mạch nối tiếp/song song; nêu nguyên tắc tạo dòng xoay chiều.', 'Vận dụng tính tiền điện gia đình và giải thích tác dụng của dòng điện xoay chiều.')
        ]
      },
      {
        id: 'khtn9-c2', name: 'Chương IV, V, VI & VII. Kim loại, Phi kim, Hydrocarbon, Lipid, Carbohydrate, Protein & Polymer', semester: 'hk1',
        units: [
          u('khtn9-b4', 'Bài 18–21. Tính chất chung của kim loại, Dãy hoạt động hóa học, Tách kim loại và Hợp kim', 'Nêu được tính chất vật lí, hóa học của kim loại, dãy hoạt động hóa học và khái niệm hợp kim (gang, thép).', 'Viết được phương trình hóa học của kim loại với phi kim, nước, acid, muối; dự đoán chiều phản ứng theo dãy hoạt động.', 'Vận dụng bảo vệ kim loại chống ăn mòn và tính toán theo phương trình hóa học.'),
          u('khtn9-b5', 'Bài 22–26. Hợp chất hữu cơ, Alkane, Alkene, Nguồn nhiên liệu và Ethylic alcohol – Acetic acid', 'Nêu được khái niệm hợp chất hữu cơ, công thức cấu tạo của methane, ethylene, ethylic alcohol và acetic acid.', 'Viết được phương trình phản ứng cháy, cộng bromine, phản ứng ester hóa và nhận biết các chất hữu cơ.', 'Giải thích tác hại rượu bia, an toàn nhiên liệu và giải bài toán hữu cơ cơ bản.'),
          u('khtn9-b6', 'Bài 28–32. Lipid, Glucose, Saccharose, Tinh bột, Cellulose, Protein, Polymer và Khai thác tài nguyên vỏ Trái Đất', 'Nêu được công thức, tính chất đặc trưng và ứng dụng của chất béo, carbohydrate, protein và chất dẻo/tơ/cao su.', 'Phân biệt glucose với saccharose, tinh bột với cellulose; phân tích tác động rác thải nhựa.', 'Đề xuất giải pháp sử dụng vật liệu polymer thân thiện môi trường và dinh dưỡng khoa học.')
        ]
      },
      {
        id: 'khtn9-c3', name: 'Chương VIII, IX & X. Di truyền, Biến dị và Tiến hóa', semester: 'hk2',
        units: [
          u('khtn9-b7', 'Bài 36–41. Khái quát di truyền học, Quy luật Mendel, Nucleic acid (DNA, RNA), Gene và Đột biến', 'Nêu được khái niệm di truyền, biến dị, quy luật phân li – phân li độc lập của Mendel, cấu trúc DNA/RNA và đột biến.', 'Viết được sơ đồ lai một và hai cặp tính trạng; giải thích cơ chế nhân đôi DNA, phiên mã, dịch mã.', 'Vận dụng xác định kiểu gene, tỉ lệ kiểu hình và giải thích nguyên nhân một số bệnh di truyền.'),
          u('khtn9-b8', 'Bài 42–46. Nhiễm sắc thể, Nguyên phân – Giảm phân, Di truyền liên kết, Di truyền học người và Tiến hóa', 'Nêu được cấu trúc NST, ý nghĩa nguyên phân – giảm phân – thụ tinh, cơ chế xác định giới tính và chọn lọc tự nhiên.', 'So sánh nguyên phân với giảm phân; phân tích sơ đồ phả hệ đơn giản và quan điểm Darwin về tiến hóa.', 'Vận dụng kiến thức giải thích luật hôn nhân gia đình, bảo vệ nguồn gene và chọn giống.')
        ]
      }
    ]
  };

  // ==================== 2. VẬT LÍ (THPT LỚP 10–12 – KNTT) ====================
  const phyCurriculum = {
    10: [
      {
        id: 'phy10-c1', name: 'Chương I & II. Mở đầu & Động học', semester: 'hk1',
        units: [
          u('phy10-b1', 'Bài 1–3. Làm quen với Vật lí & Thực hành tính sai số trong phép đo', 'Nêu được đối tượng, phương pháp nghiên cứu Vật lí, quy tắc an toàn và khái niệm sai số hệ thống, sai số ngẫu nhiên.', 'Tính được giá trị trung bình, sai số tuyệt đối, sai số tương đối và viết đúng kết quả phép đo.', 'Vận dụng đánh giá độ chính xác của các phép đo vật lí trong thí nghiệm.'),
          u('phy10-b2', 'Bài 4–7. Độ dịch chuyển – Quãng đường, Tốc độ – Vận tốc và Đồ thị độ dịch chuyển – thời gian', 'Phân biệt được độ dịch chuyển và quãng đường, tốc độ và vận tốc; viết công thức tổng hợp vận tốc.', 'Đọc, vẽ và xác định vận tốc từ độ dốc đồ thị độ dịch chuyển – thời gian (d – t).', 'Vận dụng công thức cộng vận tốc giải bài toán chuyển động tương đối (thuyền qua sông, ô tô).'),
          u('phy10-b3', 'Bài 8–12. Chuyển động biến đổi, Gia tốc, Chuyển động thẳng biến đổi đều, Sự rơi tự do và Chuyển động ném', 'Viết được các phương trình vận tốc, độ dịch chuyển, liên hệ độc lập thời gian của CĐTBĐĐ, rơi tự do và ném ngang.', 'Khai thác đồ thị vận tốc – thời gian (v – t) để tính gia tốc và độ dịch chuyển.', 'Giải quyết bài toán thực tiễn về phanh xe, rơi tự do và tầm xa chuyển động ném.')
        ]
      },
      {
        id: 'phy10-c2', name: 'Chương III. Động lực học', semester: 'hk1',
        units: [
          u('phy10-b4', 'Bài 13–16. Tổng hợp – Phân tích lực và Ba định luật Newton về chuyển động', 'Phát biểu được quy tắc hình bình hành và ba định luật Newton (quán tính, F = ma, lực – phản lực).', 'Vẽ được sơ đồ lực tác dụng lên vật và tính hợp lực của các lực đồng quy.', 'Vận dụng định luật II Newton giải bài toán chuyển động trên mặt ngang, mặt phẳng nghiêng.'),
          u('phy10-b5', 'Bài 17–20. Trọng lực, Lực căng, Lực ma sát, Lực cản và Các bài toán động lực học', 'Nêu được đặc điểm và công thức của trọng lực, lực ma sát trượt, lực cản chất lưu và lực nâng.', 'Giải thích được vai trò của lực ma sát, lực cản trong chuyển động và phương pháp động lực học.', 'Vận dụng giải bài toán có lực ma sát và thiết kế phương án giảm lực cản trong giao thông.'),
          u('phy10-b6', 'Bài 21. Moment lực. Cân bằng của vật rắn', 'Nêu được định nghĩa, công thức moment lực M = F.d, ngẫu lực và điều kiện cân bằng tổng quát của vật rắn.', 'Xác định được cánh tay đòn và áp dụng quy tắc moment lực cho vật có trục quay cố định.', 'Vận dụng giải bài toán cân bằng thanh cứng, cần cẩu, cánh tay đòn trong kĩ thuật.')
        ]
      },
      {
        id: 'phy10-c3', name: 'Chương IV & V. Năng lượng, Công, Công suất và Động lượng', semester: 'hk2',
        units: [
          u('phy10-b7', 'Bài 23–27. Năng lượng, Công cơ học, Công suất, Động năng – Thế năng, Cơ năng và Hiệu suất', 'Viết được công thức công A = F.s.cosα, công suất P = A/t = F.v, động năng, thế năng, định luật bảo toàn cơ năng và hiệu suất.', 'Phân tích sự chuyển hóa năng lượng trong các quá trình cơ học có và không có ma sát.', 'Vận dụng bảo toàn cơ năng và công – năng lượng giải bài toán định lượng thực tế.'),
          u('phy10-b8', 'Bài 28–30. Động lượng, Định luật bảo toàn động lượng và Va chạm', 'Viết được biểu thức động lượng p = m.v, xung lượng của lực và phát biểu định luật bảo toàn động lượng.', 'Phân biệt va chạm đàn hồi và va chạm mềm trong hệ kín.', 'Vận dụng định luật bảo toàn động lượng giải bài toán chuyển động bằng phản lực và va chạm.')
        ]
      },
      {
        id: 'phy10-c4', name: 'Chương VI & VII. Chuyển động tròn và Biến dạng vật rắn', semester: 'hk2',
        units: [
          u('phy10-b9', 'Bài 31–32. Động học chuyển động tròn đều, Lực hướng tâm và Gia tốc hướng tâm', 'Viết được công thức tốc độ góc ω, liên hệ v = ωr, gia tốc hướng tâm aht = v²/r và lực hướng tâm.', 'Xác định được lực đóng vai trò lực hướng tâm trong các chuyển động tròn thực tế.', 'Vận dụng tính tốc độ an toàn khi ô tô đi qua đường vòng nghiêng và vệ tinh địa tĩnh.'),
          u('phy10-b10', 'Bài 33–34. Biến dạng của vật rắn, Định luật Hooke, Khối lượng riêng và Áp suất chất lỏng', 'Phát biểu được định luật Hooke Fđh = k|Δl| và công thức áp suất chất lỏng p = p0 + ρgh.', 'Khai thác đồ thị lực đàn hồi – độ dãn lò xo để xác định độ cứng k.', 'Vận dụng định luật Hooke và áp suất chất lỏng giải bài toán kĩ thuật.')
        ]
      }
    ],
    11: [
      {
        id: 'phy11-c1', name: 'Chương I. Dao động', semester: 'hk1',
        units: [
          u('phy11-b1', 'Bài 1–3. Mô tả dao động, Phương trình dao động điều hòa và Vận tốc – Gia tốc', 'Nêu được các đại lượng đặc trưng (A, T, f, ω, φ) và viết phương trình x, v, a của dao động điều hòa.', 'Đọc được biên độ, chu kì, pha ban đầu từ đồ thị x–t, v–t, a–t và hệ thức độc lập thời gian.', 'Vận dụng viết phương trình dao động và tính quãng đường, thời gian trong dao động điều hòa.'),
          u('phy11-b2', 'Bài 5–6. Động năng – Thế năng, Con lắc lò xo, Con lắc đơn và Dao động tắt dần – Cộng hưởng', 'Viết được công thức cơ năng W = ½mω²A², chu kì con lắc lò xo – con lắc đơn và điều kiện cộng hưởng.', 'Phân tích đồ thị chuyển hóa động năng – thế năng; giải thích hiện tượng cộng hưởng có lợi và có hại.', 'Vận dụng giải bài toán năng lượng dao động và biện pháp phòng tránh cộng hưởng gây hại.')
        ]
      },
      {
        id: 'phy11-c2', name: 'Chương II. Sóng', semester: 'hk1',
        units: [
          u('phy11-b3', 'Bài 8–11. Mô tả sóng, Sóng ngang – Sóng dọc và Sóng điện từ', 'Nêu được bước sóng λ = vT = v/f, phân biệt sóng ngang – sóng dọc và thang sóng điện từ.', 'So sánh đặc điểm, ứng dụng các bức xạ trong thang sóng điện từ (sóng vô tuyến, hồng ngoại, tử ngoại, tia X).', 'Vận dụng tính bước sóng, độ lệch pha và giải thích truyền thông bằng sóng điện từ.'),
          u('phy11-b4', 'Bài 12–13. Giao thoa sóng (Young) và Sóng dừng', 'Nêu được điều kiện giao thoa, công thức khoảng vân i = λD/a và điều kiện có sóng dừng trên dây.', 'Xác định được vị trí vân sáng/vân tối, số nút/số bụng sóng dừng.', 'Vận dụng đo bước sóng ánh sáng bằng thí nghiệm Young và tính tốc độ truyền sóng trên dây đàn.')
        ]
      },
      {
        id: 'phy11-c3', name: 'Chương III. Điện trường', semester: 'hk2',
        units: [
          u('phy11-b5', 'Bài 16–18. Lực tương tác điện (Coulomb), Điện trường và Điện trường đều', 'Phát biểu định luật Coulomb F = k|q1q2|/(εr²), định nghĩa cường độ điện trường E = F/q và đặc điểm điện trường đều.', 'Xác định vectơ cường độ điện trường tổng hợp và chuyển động của điện tích trong điện trường đều.', 'Vận dụng giải bài toán cân bằng điện tích và quỹ đạo electron trong ống tia âm cực.'),
          u('phy11-b6', 'Bài 19–21. Thế năng điện, Điện thế và Tụ điện – Năng lượng tụ điện', 'Viết được công thức công lực điện A = qEd, liên hệ E = U/d, điện dung C = Q/U và năng lượng tụ điện.', 'Tính được điện dung tương đương bộ tụ ghép nối tiếp – song song.', 'Vận dụng kiến thức tụ điện giải thích ứng dụng trong mạch lọc, đèn flash máy ảnh.')
        ]
      },
      {
        id: 'phy11-c4', name: 'Chương IV. Dòng điện. Mạch điện', semester: 'hk2',
        units: [
          u('phy11-b7', 'Bài 22–23. Cường độ dòng điện và Điện trở – Định luật Ohm', 'Viết được I = Snve, định nghĩa điện trở R = U/I và định luật Ohm cho đoạn mạch.', 'Phân tích đường đặc trưng Vôn – Ampe của điện trở kim loại, đèn sợi đốt, nhiệt điện trở.', 'Vận dụng tính cường độ dòng điện, điện trở và chọn dây dẫn an toàn.'),
          u('phy11-b7b', 'Bài 24–25. Nguồn điện, Suất điện động, Năng lượng và Công suất điện', 'Viết được định luật Ohm toàn mạch I = E/(R + r), suất điện động E, năng lượng điện và công suất P = UI.', 'Phân tích hiệu suất nguồn điện và hiện tượng đoản mạch.', 'Vận dụng giải bài toán mạch điện có nguồn và tính công suất tiêu thụ, tiền điện thực tế.')
        ]
      }
    ],
    12: [
      {
        id: 'phy12-c1', name: 'Chương I. Vật lí nhiệt', semester: 'hk1',
        units: [
          u('phy12-b1', 'Bài 1–2. Cấu trúc của chất, Sự chuyển thể và Nội năng – Định luật I nhiệt động lực học', 'Phát biểu được mô hình động học phân tử và định luật I nhiệt động lực học ΔU = A + Q.', 'Giải thích sự thay đổi nội năng bằng thực hiện công và truyền nhiệt trong quá trình chuyển thể.', 'Vận dụng định luật I NĐLH giải bài toán biến đổi nội năng và hiệu suất động cơ nhiệt.'),
          u('phy12-b1b', 'Bài 3. Nhiệt độ. Thang nhiệt độ – Nhiệt kế', 'Nêu được bản chất nhiệt độ, thang nhiệt độ Celsius và thang nhiệt độ tuyệt đối Kelvin (T = t + 273).', 'Chuyển đổi chính xác giá trị và độ biến thiên nhiệt độ giữa thang °C và thang K.', 'Vận dụng chọn loại nhiệt kế phù hợp đo nhiệt độ trong thực hành và đời sống.'),
          u('phy12-b2', 'Bài 4–6. Nhiệt dung riêng, Nhiệt nóng chảy riêng và Nhiệt hóa hơi riêng', 'Viết được công thức Q = m.c.ΔT, Q = λ.m và Q = L.m; nêu ý nghĩa vật lí của c, λ, L.', 'Khai thác đồ thị nhiệt độ – thời gian của quá trình nóng chảy/sôi và phương án đo c, λ, L.', 'Vận dụng phương trình cân bằng nhiệt giải bài toán trao đổi nhiệt thực tế.')
        ]
      },
      {
        id: 'phy12-c2', name: 'Chương II. Khí lí tưởng', semester: 'hk1',
        units: [
          u('phy12-b3', 'Bài 8–10. Mô hình động học phân tử chất khí, Định luật Boyle và Định luật Charles', 'Phát biểu mô hình khí lí tưởng, định luật Boyle (pV = const) và định luật Charles (V/T = const).', 'Đọc, vẽ các đường đẳng nhiệt, đẳng áp trong hệ tọa độ (p,V), (V,T).', 'Vận dụng định luật Boyle và Charles giải bài toán nén khí, giãn nở khí thực tế.'),
          u('phy12-b3b', 'Bài 11. Phương trình trạng thái của khí lí tưởng', 'Viết được phương trình trạng thái pV/T = const và phương trình Clapeyron pV = nRT.', 'Xác định biến đổi trạng thái qua nhiều đẳng quá trình trên đồ thị (p,V), (p,T).', 'Vận dụng phương trình trạng thái giải bài toán bơm khí, khinh khí cầu, bình chứa khí.'),
          u('phy12-b4', 'Bài 12. Áp suất khí theo mô hình động học phân tử và Động năng phân tử khí', 'Viết được công thức áp suất p = (1/3)μm v² và động năng tịnh tiến trung bình Ed = (3/2)kT.', 'Giải thích mối quan hệ giữa nhiệt độ tuyệt đối và động năng trung bình của phân tử khí.', 'Tính được tốc độ căn quân phương và mật độ phân tử khí trong các điều kiện nhiệt độ khác nhau.')
        ]
      },
      {
        id: 'phy12-c3', name: 'Chương III. Từ trường', semester: 'hk2',
        units: [
          u('phy12-b5', 'Bài 14–15. Từ trường và Lực từ tác dụng lên dây dẫn mang dòng điện – Cảm ứng từ B', 'Nêu được định nghĩa cảm ứng từ B, quy tắc bàn tay trái và công thức lực từ F = B.I.L.sinα.', 'Xác định phương, chiều, độ lớn lực từ tác dụng lên đoạn dây dẫn thẳng trong từ trường đều.', 'Vận dụng bài toán cân bằng thanh dẫn mang dòng điện treo trong từ trường.'),
          u('phy12-b6', 'Bài 16–17. Từ thông – Hiện tượng cảm ứng điện từ và Máy phát điện xoay chiều', 'Viết được từ thông Φ = N.B.S.cosα, định luật Faraday e = -ΔΦ/Δt, định luật Lenz và giá trị hiệu dụng I, U.', 'Giải thích nguyên tắc hoạt động của máy phát điện xoay chiều, máy biến áp và quá trình truyền tải điện.', 'Vận dụng tính suất điện động cảm ứng, công suất xoay chiều và giải thích ứng dụng cảm ứng điện từ.'),
          u('phy12-b6b', 'Bài 18. Ứng dụng hiện tượng cảm ứng điện từ & Mô hình sóng điện từ', 'Nêu được bản chất điện từ trường, sự lan truyền sóng điện từ và ứng dụng dòng điện xoay chiều.', 'Phân tích mối liên hệ giữa biến thiên điện trường và từ trường trong sóng điện từ.', 'Giải thích nguyên lí hoạt động của bếp từ, đàn guitar điện và sạc không dây.')
        ]
      },
      {
        id: 'phy12-c4', name: 'Chương IV. Vật lí hạt nhân', semester: 'hk2',
        units: [
          u('phy12-b7', 'Bài 21–22. Cấu trúc hạt nhân, Độ hụt khối, Năng lượng liên kết và Phản ứng hạt nhân', 'Viết được kí hiệu hạt nhân, công thức độ hụt khối Δm, năng lượng liên kết riêng và định luật bảo toàn số khối, điện tích.', 'So sánh độ bền vững của hạt nhân dựa vào năng lượng liên kết riêng; phân biệt phân hạch và nhiệt hạch.', 'Vận dụng tính năng lượng tỏa ra/thu vào của phản ứng hạt nhân và ứng dụng điện hạt nhân.'),
          u('phy12-b8', 'Bài 23–24. Hiện tượng phóng xạ và Công nghiệp hạt nhân', 'Nêu được bản chất tia α, β, γ, định luật phóng xạ N = N0.2^(-t/T) và độ phóng xạ H = λN.', 'Tính được số hạt nhân còn lại, đã phân rã và tỉ số hạt nhân con/mẹ sau thời gian t.', 'Vận dụng phương pháp đồng vị phóng xạ định tuổi cổ vật, y học hạt nhân và quy tắc an toàn bức xạ.')
        ]
      }
    ]
  };

  // ==================== 3. HÓA HỌC (THPT LỚP 10–12 – KNTT) ====================
  const chemCurriculum = {
    10: [
      {
        id: 'chem10-c1', name: 'Chương I & II. Cấu tạo nguyên tử và Bảng tuần hoàn các nguyên tố hóa học', semester: 'hk1',
        units: [
          u('chem10-b1', 'Bài 1–4. Thành phần nguyên tử, Nguyên tố hóa học – Đồng vị và Cấu trúc lớp vỏ electron', 'Nêu được thành phần hạt cơ bản (p, n, e), số hiệu nguyên tử Z, số khối A, đồng vị và nguyên lí viết cấu hình electron.', 'Viết được cấu hình electron nguyên tử (Z ≤ 20), xác định electron hóa trị và tính nguyên tử khối trung bình.', 'Vận dụng tính phần trăm đồng vị và dự đoán tính chất cơ bản từ cấu hình electron.'),
          u('chem10-b2', 'Bài 5–9. Cấu tạo bảng tuần hoàn, Xu hướng biến đổi tính chất và Định luật tuần hoàn', 'Nêu được nguyên tắc sắp xếp bảng tuần hoàn và quy luật biến đổi bán kính, độ âm điện, tính kim loại/phi kim.', 'Từ cấu hình electron xác định vị trí nguyên tố; so sánh tính chất hóa học các nguyên tố lân cận.', 'Xác định nguyên tố từ công thức oxide cao nhất/hợp chất khí với hydrogen.')
        ]
      },
      {
        id: 'chem10-c2', name: 'Chương III & IV. Liên kết hóa học và Phản ứng oxi hóa – khử', semester: 'hk1',
        units: [
          u('chem10-b3', 'Bài 10–13. Quy tắc octet, Liên kết ion và Liên kết cộng hóa trị', 'Trình bày được quy tắc octet, sự hình thành liên kết ion và liên kết cộng hóa trị phân cực/không phân cực.', 'Viết được công thức Lewis và dự đoán loại liên kết theo hiệu độ âm điện.', 'Giải thích cấu tạo phân tử và tính chất vật lí cơ bản từ loại liên kết.'),
          u('chem10-b3b', 'Bài 14. Liên kết hydrogen và Tương tác van der Waals', 'Nêu được bản chất và điều kiện hình thành liên kết hydrogen, tương tác van der Waals.', 'Giải thích nhiệt độ sôi cao bất thường của nước, ammonia và hydrogen fluoride.', 'Vận dụng liên kết liên phân tử giải thích độ tan và tính chất của các chất trong đời sống.'),
          u('chem10-b4', 'Bài 15. Phản ứng oxi hóa – khử', 'Xác định được số oxi hóa của nguyên tử trong đơn chất, hợp chất, ion và nhận diện chất khử, chất oxi hóa.', 'Lập được phương trình hóa học của phản ứng oxi hóa – khử bằng phương pháp thăng bằng electron.', 'Vận dụng bảo toàn electron giải bài toán oxi hóa – khử trong thực tiễn và sản xuất.')
        ]
      },
      {
        id: 'chem10-c3', name: 'Chương V & VI. Năng lượng hóa học và Tốc độ phản ứng hóa học', semester: 'hk2',
        units: [
          u('chem10-b5', 'Bài 17–18. Biến thiên enthalpy trong các phản ứng hóa học', 'Phân biệt phản ứng tỏa nhiệt (ΔrH° < 0) và thu nhiệt (ΔrH° > 0); nêu khái niệm enthalpy tạo thành chuẩn.', 'Tính được ΔrH°298 của phản ứng dựa theo nhiệt tạo thành chuẩn và theo năng lượng liên kết.', 'Đánh giá giá trị nhiệt lượng của các nhiên liệu thông dụng trong đời sống.'),
          u('chem10-b6', 'Bài 19. Tốc độ phản ứng hóa học', 'Viết được biểu thức tốc độ trung bình, định luật tác dụng khối lượng và nêu 5 yếu tố ảnh hưởng tốc độ phản ứng.', 'Tính được tốc độ trung bình và hệ số nhiệt độ Van’t Hoff trong bài tập cụ thể.', 'Giải thích các biện pháp tăng/giảm tốc độ phản ứng trong bảo quản thực phẩm và công nghiệp.')
        ]
      },
      {
        id: 'chem10-c4', name: 'Chương VII. Nguyên tố nhóm VIIA – Halogen', semester: 'hk2',
        units: [
          u('chem10-b7', 'Bài 21. Nhóm Halogen (F2, Cl2, Br2, I2)', 'Nêu được trạng thái tự nhiên, tính chất vật lí và xu hướng tính oxi hóa giảm dần từ F2 đến I2.', 'Viết được phương trình hóa học của halogen với kim loại, hydrogen, nước và dung dịch kiềm.', 'Giải thích ứng dụng nước Javel, chloride vôi và bài toán hỗn hợp halogen.'),
          u('chem10-b7b', 'Bài 22. Hydrogen halide và Muối halide', 'Nêu được xu hướng nhiệt độ sôi, tính acid của HF, HCl, HBr, HI và tính khử của ion halide.', 'Trình bày phương pháp nhận biết ion F-, Cl-, Br-, I- bằng dung dịch AgNO3.', 'Giải bài toán dung dịch acid hydrohalic và ứng dụng muối ăn trong đời sống.')
        ]
      }
    ],
    11: [
      {
        id: 'chem11-c1', name: 'Chương I & II. Cân bằng hóa học và Nitrogen – Sulfur', semester: 'hk1',
        units: [
          u('chem11-b1', 'Bài 1–2. Khái niệm cân bằng hóa học, Cân bằng trong dung dịch nước, pH và Chuẩn độ acid – base', 'Viết được biểu thức hằng số cân bằng KC, thuyết Brønsted – Lowry về acid/base và công thức tính pH.', 'Vận dụng nguyên lí chuyển dịch cân bằng Le Chatelier và tính pH dung dịch acid/base mạnh.', 'Giải bài toán chuẩn độ acid – base và giải thích ý nghĩa thực tiễn của pH trong máu, đất, nước.'),
          u('chem11-b2', 'Bài 4–6. Nitrogen, Ammonia – Muối ammonium và Hợp chất của Nitrogen với Oxygen (HNO3)', 'Nêu được cấu tạo, tính chất của N2, NH3, muối ammonium, HNO3 và hiện tượng phú dưỡng.', 'Viết phương trình hóa học của NH3, HNO3 và giải thích chu trình tổng hợp ammonia (Haber–Bosch).', 'Giải bài toán hiệu suất tổng hợp NH3 và sử dụng phân đạm hợp lí.'),
          u('chem11-b2b', 'Bài 7–8. Sulfur, Sulfur dioxide (SO2) và Sulfuric acid – Muối sulfate', 'Nêu được tính chất của S, SO2, H2SO4 loãng/đặc và nguyên nhân mưa acid.', 'Viết phương trình H2SO4 đặc nóng với kim loại/phi kim, nhận biết ion sulfate và quy trình pha loãng H2SO4.', 'Giải bài toán sản xuất H2SO4 và đề xuất biện pháp giảm thiểu khí thải SO2.')
        ]
      },
      {
        id: 'chem11-c2', name: 'Chương III & IV. Đại cương hóa học hữu cơ và Hydrocarbon', semester: 'hk1',
        units: [
          u('chem11-b3', 'Bài 10–13. Hợp chất hữu cơ, Phương pháp tách biệt – tinh chế, Công thức phân tử và Cấu tạo hóa học', 'Nêu được khái niệm nhóm chức, phổ hồng ngoại IR, phổ khối lượng MS, đồng đẳng và đồng phân.', 'Xác định công thức đơn giản nhất, công thức phân tử từ % khối lượng và phổ MS; viết công thức cấu tạo.', 'Lựa chọn phương pháp chưng cất, chiết, kết tinh, sắc kí để tách tinh dầu/hợp chất hữu cơ.'),
          u('chem11-b4', 'Bài 15–16. Alkane và Hydrocarbon không no (Alkene, Alkyne)', 'Gọi tên theo danh pháp IUPAC và nêu tính chất hóa học đặc trưng của alkane, alkene, alkyne.', 'Viết phương trình phản ứng thế halogen, cộng theo quy tắc Markovnikov, trùng hợp và phân biệt hydrocarbon.', 'Giải bài toán cracking, đốt cháy hydrocarbon và giải thích vấn đề nhiên liệu sạch.'),
          u('chem11-b4b', 'Bài 17. Arene (Hydrocarbon thơm: Benzene, Toluene, Styrene)', 'Nêu được cấu tạo vòng benzene, danh pháp IUPAC và tính chất hóa học đặc trưng của arene.', 'Viết phương trình phản ứng thế vào vòng thơm (halogen hóa, nitro hóa) và phản ứng oxi hóa mạch nhánh.', 'Phân tích ứng dụng công nghiệp của arene và quy tắc an toàn với dung môi thơm.')
        ]
      },
      {
        id: 'chem11-c3', name: 'Chương V & VI. Dẫn xuất halogen – Alcohol – Phenol và Hợp chất carbonyl – Carboxylic acid', semester: 'hk2',
        units: [
          u('chem11-b5', 'Bài 19–21. Dẫn xuất halogen, Alcohol và Phenol', 'Nêu được danh pháp IUPAC, đặc điểm cấu tạo và tính chất hóa học của dẫn xuất halogen, alcohol (ethanol, glycerol) và phenol.', 'Viết phương trình tách HX (quy tắc Zaitsev), tách nước tạo alkene/ether, phản ứng với Na, Cu(OH)2, nước bromine.', 'Giải bài toán độ rượu, lên men tinh bột và phân tích ứng dụng, an toàn của alcohol – phenol.'),
          u('chem11-b6', 'Bài 23–24. Hợp chất carbonyl (Aldehyde – Ketone) và Carboxylic acid', 'Nêu được danh pháp, cấu tạo và tính chất hóa học của aldehyde, ketone và carboxylic acid.', 'Viết phương trình tráng bạc (thuốc thử Tollens), phản ứng với Cu(OH)2/OH-, phản ứng tạo iodoform và ester hóa.', 'Giải bài toán hiệu suất phản ứng ester hóa và nhận biết các hợp chất hữu cơ chứa oxygen.')
        ]
      }
    ],
    12: [
      {
        id: 'chem12-c1', name: 'Chương I & II. Ester – Lipid và Carbohydrate', semester: 'hk1',
        units: [
          u('chem12-b1', 'Bài 1–2. Ester – Lipid và Xà phòng – Chất giặt rửa', 'Nêu được cấu tạo, danh pháp ester, chất béo, phản ứng thủy phân (acid/kiềm) và cơ chế giặt rửa.', 'Viết được phương trình phản ứng xà phòng hóa, cộng H2 vào chất béo lỏng và so sánh xà phòng với chất giặt rửa tổng hợp.', 'Giải bài toán thủy phân ester/chất béo và quy trình sản xuất xà phòng trong đời sống.'),
          u('chem12-b2', 'Bài 4–6. Glucose – Fructose, Saccharose – Maltose và Tinh bột – Cellulose', 'Nêu được cấu tạo mạch hở/mạch vòng và tính chất hóa học đặc trưng của các loại carbohydrate.', 'Viết được phương trình thủy phân, tráng bạc, phản ứng với Cu(OH)2, phản ứng màu với iodine và tạo cellulose trinitrate.', 'Giải bài toán lên men rượu, thủy phân tinh bột/cellulose và ứng dụng dinh dưỡng.')
        ]
      },
      {
        id: 'chem12-c2', name: 'Chương III & IV. Hợp chất chứa Nitrogen và Polymer', semester: 'hk1',
        units: [
          u('chem12-b3', 'Bài 8–10. Amine, Amino acid – Peptide và Protein – Enzyme', 'Nêu được phân loại, danh pháp, tính base của amine, tính lưỡng tính của amino acid và cấu trúc peptide – protein.', 'Viết được phương trình phản ứng của amine với acid/Br2, phản ứng màu biuret, đông tụ và thủy phân peptide.', 'Giải bài toán amino acid/peptide tác dụng với acid – base và giải thích vai trò của enzyme.'),
          u('chem12-b4', 'Bài 12–13. Đại cương polymer và Vật liệu polymer (Chất dẻo, Composite, Tơ, Cao su, Keo dán)', 'Phân biệt phản ứng trùng hợp và trùng ngưng; liệt kê các vật liệu polymer thông dụng.', 'Viết phương trình điều chế PE, PVC, PS, PPF, tơ nylon-6,6, cao su buna và giải thích tính chất vật liệu.', 'Đề xuất biện pháp tái chế, giảm thiểu ô nhiễm rác thải nhựa trong đời sống.')
        ]
      },
      {
        id: 'chem12-c3', name: 'Chương V & VI. Pin điện – Điện phân và Đại cương về kim loại', semester: 'hk2',
        units: [
          u('chem12-b5', 'Bài 15–16. Thế điện cực, Nguồn điện hóa học và Điện phân', 'Nêu được cặp oxi hóa – khử, dãy thế điện cực chuẩn, sức điện động chuẩn E°pin và nguyên tắc điện phân.', 'Dự đoán chiều phản ứng từ E°, tính E°pin và viết quá trình xảy ra ở cathode, anode khi điện phân.', 'Vận dụng giải bài toán điện phân và giải thích ứng dụng mạ điện, tinh luyện kim loại, pin Lithium-ion.'),
          u('chem12-b6', 'Bài 18–21. Cấu tạo – Tính chất kim loại, Tách kim loại, Hợp kim và Sự ăn mòn kim loại', 'Nêu được cấu tạo tinh thể, tính chất chung, 3 phương pháp tách kim loại và bản chất ăn mòn hóa học/điện hóa.', 'Phân biệt ăn mòn hóa học với ăn mòn điện hóa và các phương pháp bảo vệ kim loại.', 'Vận dụng tính toán điều chế kim loại và đề xuất biện pháp chống ăn mòn thiết bị thực tế.')
        ]
      },
      {
        id: 'chem12-c4', name: 'Chương VII & VIII. Nguyên tố nhóm IA, IIA và Sơ lược kim loại chuyển tiếp dãy thứ nhất – Phức chất', semester: 'hk2',
        units: [
          u('chem12-b7', 'Bài 24–25. Nguyên tố nhóm IA (Kim loại kiềm) và Nguyên tố nhóm IIA (Kim loại kiềm thổ)', 'Nêu được tính chất vật lí, hóa học của kim loại nhóm IA, IIA, hợp chất NaOH, NaHCO3, Na2CO3, CaCO3 và nước cứng.', 'Giải thích quy trình Solvay, phân loại và cách làm mềm nước cứng tạm thời, vĩnh cửu, toàn phần.', 'Vận dụng giải thích ứng dụng vôi, thạch cao, baking soda và bài toán hóa học vô cơ.'),
          u('chem12-b8', 'Bài 27–29. Đại cương kim loại chuyển tiếp dãy thứ nhất và Sơ lược về phức chất', 'Nêu được cấu hình electron, trạng thái oxi hóa, màu sắc ion kim loại chuyển tiếp và cấu tạo phức chất (nguyên tử trung tâm, phối tử).', 'Viết được công thức phức chất đơn giản, nhận diện phản ứng thế phối tử và chuẩn độ Fe2+ bằng KMnO4.', 'Giải thích vai trò sinh học của phức chất (Hemoglobin, Chlorophyll) và tính hàm lượng sắt bằng chuẩn độ.')
        ]
      }
    ]
  };

  // ==================== 4. SINH HỌC (THPT LỚP 10–12 – KNTT) ====================
  const bioCurriculum = {
    10: [
      {
        id: 'bio10-c1', name: 'Chương I & II. Giới thiệu Sinh học và Thành phần hóa học của tế bào', semester: 'hk1',
        units: [
          u('bio10-b1', 'Bài 1–3. Giới thiệu Sinh học, Phương pháp nghiên cứu và Các cấp độ tổ chức sống', 'Nêu được các cấp độ tổ chức sống cơ bản, đặc điểm chung của thế giới sống và tiến trình nghiên cứu khoa học.', 'Phân tích nguyên tắc thứ bậc, hệ thống mở và tự điều chỉnh của các cấp độ tổ chức sống.', 'Liên hệ vai trò của Sinh học trong phát triển bền vững, y dược và nông nghiệp.'),
          u('bio10-b2', 'Bài 4–6. Các nguyên tố hóa học, Nước và Các phân tử sinh học (Carbohydrate, Lipid, Protein, Nucleic acid)', 'Nêu được vai trò của nước, nguyên tố đa lượng/vi lượng và cấu tạo, chức năng của 4 nhóm phân tử sinh học.', 'So sánh cấu trúc và chức năng của DNA với RNA; giải thích cấu trúc 4 bậc của protein.', 'Vận dụng kiến thức phân tử sinh học vào dinh dưỡng hợp lí và bảo quản thực phẩm.')
        ]
      },
      {
        id: 'bio10-c2', name: 'Chương III & IV. Cấu trúc tế bào và Trao đổi chất – Chuyển hóa năng lượng ở tế bào', semester: 'hk1',
        units: [
          u('bio10-b3', 'Bài 8–10. Tế bào nhân sơ và Tế bào nhân thực', 'Mô tả được cấu tạo tế bào nhân sơ và cấu trúc, chức năng các bào quan ở tế bào nhân thực.', 'So sánh tế bào nhân sơ với nhân thực; tế bào thực vật với tế bào động vật.', 'Giải thích mối quan hệ phối hợp giữa các bào quan trong tổng hợp và tiết protein.'),
          u('bio10-b4', 'Bài 11–12. Vận chuyển các chất qua màng sinh chất và Truyền tin tế bào', 'Phân biệt vận chuyển thụ động, chủ động, xuất bào – nhập bào và các giai đoạn truyền tin tế bào.', 'Giải thích hiện tượng co nguyên sinh, phản co nguyên sinh và tan bào trong các dung dịch.', 'Vận dụng giải thích cách muối dưa cà, ngâm rau sống và bảo quản thực phẩm.'),
          u('bio10-b4b', 'Bài 13–14. Chuyển hóa vật chất – Enzyme, Hô hấp tế bào và Quang hợp', 'Nêu được cấu trúc – cơ chế tác động của enzyme, các giai đoạn hô hấp tế bào và quang hợp.', 'Phân tích các yếu tố ảnh hưởng đến hoạt tính enzyme và năng suất ATP của hô hấp hiếu khí.', 'Vận dụng kiến thức enzyme và hô hấp tế bào vào bảo quản nông sản, thực phẩm.')
        ]
      },
      {
        id: 'bio10-c3', name: 'Chương V, VI & VII. Chu kì tế bào, Công nghệ tế bào và Sinh học vi sinh vật – Virus', semester: 'hk2',
        units: [
          u('bio10-b5', 'Bài 16–18. Chu kì tế bào, Nguyên phân, Giảm phân và Công nghệ tế bào', 'Trình bày được các pha của chu kì tế bào, diễn biến nguyên phân – giảm phân và nguyên lí công nghệ tế bào.', 'Phân tích ý nghĩa nguyên phân, giảm phân và cơ chế hình thành tế bào ung thư.', 'Vận dụng tính số tế bào con, số NST và giải thích ứng dụng nuôi cấy mô, tế bào gốc.'),
          u('bio10-b6', 'Bài 20–23. Vi sinh vật, Quá trình sinh trưởng và Ứng dụng vi sinh vật', 'Nêu được các kiểu dinh dưỡng của VSV và 4 pha sinh trưởng của quần thể vi khuẩn trong nuôi cấy không liên tục.', 'Giải thích nguyên lí sản xuất kháng sinh, sữa chua, nước mắm và xử lí rác thải bằng vi sinh vật.', 'Vận dụng ứng dụng vi sinh vật bảo vệ môi trường và sản xuất thực phẩm an toàn.'),
          u('bio10-b6b', 'Bài 24–26. Khái quát về Virus, Quá trình nhân lên và Phòng chống bệnh do Virus', 'Nêu được cấu tạo virus và 5 giai đoạn trong chu trình nhân lên của virus trong tế bào chủ.', 'Phân biệt chu trình sinh tan và tiềm tan; giải thích cơ chế gây bệnh của HIV, cúm, sốt xuất huyết.', 'Đề xuất biện pháp tiêm phòng vaccine và phòng chống dịch bệnh do virus trong cộng đồng.')
        ]
      }
    ],
    11: [
      {
        id: 'bio11-c1', name: 'Chương I. Trao đổi chất và chuyển hóa năng lượng ở sinh vật', semester: 'hk1',
        units: [
          u('bio11-b1', 'Bài 1–3. Trao đổi nước – khoáng và Dinh dưỡng nitrogen ở thực vật', 'Trình bày cơ chế hấp thụ nước – ion khoáng ở rễ, dòng mạch gỗ – mạch rây và vai trò thoát hơi nước.', 'Phân tích các nhân tố ảnh hưởng trao đổi nước – khoáng và nguồn cung cấp nitrogen cho thực vật.', 'Vận dụng kiến thức đề xuất biện pháp tưới nước và bón phân hợp lí cho cây trồng.'),
          u('bio11-b1b', 'Bài 4–6. Quang hợp và Hô hấp ở thực vật', 'Nêu được phương trình tổng quát, pha sáng – pha tối (C3, C4, CAM) và các giai đoạn hô hấp ở thực vật.', 'So sánh quang hợp ở thực vật C3, C4, CAM và mối quan hệ giữa quang hợp với hô hấp.', 'Vận dụng điều khiển ánh sáng, CO2 và nhiệt độ để nâng cao năng suất cây trồng, bảo quản nông sản.'),
          u('bio11-b2', 'Bài 8–10. Dinh dưỡng – Tiêu hóa, Hô hấp và Tuần hoàn ở động vật', 'Mô tả các hình thức tiêu hóa, trao đổi khí và hệ tuần hoàn (hở/kín, đơn/kép) ở động vật.', 'Giải thích chu kì hoạt động của tim, biến động huyết áp – vận tốc máu trong hệ mạch.', 'Vận dụng phòng tránh bệnh tim mạch, bệnh đường hô hấp và xây dựng chế độ dinh dưỡng khoa học.'),
          u('bio11-b2b', 'Bài 12–13. Miễn dịch và Bài tiết – Cân bằng nội môi ở động vật', 'Phân biệt miễn dịch không đặc hiệu với miễn dịch đặc hiệu; nêu khái niệm và vai trò cân bằng nội môi.', 'Giải thích cơ chế kháng nguyên – kháng thể, tác dụng của vaccine và điều hòa đường huyết, pH máu.', 'Đề xuất biện pháp nâng cao miễn dịch, phòng chống bệnh tiểu đường và suy thận.')
        ]
      },
      {
        id: 'bio11-c2', name: 'Chương II, III & IV. Cảm ứng, Sinh trưởng – Phát triển và Sinh sản ở sinh vật', semester: 'hk2',
        units: [
          u('bio11-b3', 'Bài 15–18. Cảm ứng ở thực vật, Cảm ứng ở động vật và Tập tính ở động vật', 'Nêu được hướng động, ứng động ở thực vật; cung phản xạ, dẫn truyền xung thần kinh qua synapse và tập tính ở động vật.', 'Phân biệt phản xạ không điều kiện và có điều kiện; giải thích cơ chế tác dụng của chất giảm đau/chất gây nghiện lên synapse.', 'Vận dụng phòng tránh ma túy, bảo vệ hệ thần kinh và ứng dụng cảm ứng trong trồng trọt, chăn nuôi.'),
          u('bio11-b4', 'Bài 19–22. Sinh trưởng – Phát triển ở thực vật và động vật', 'Nêu được vai trò 5 nhóm hormone thực vật (Auxin, GA, Cytokinin, ABA, Ethylene) và các hormone tăng trưởng ở động vật.', 'Phân tích mối tương quan hormone và các giai đoạn phát triển qua biến thái/không biến thái.', 'Vận dụng điều khiển ra hoa, tạo quả không hạt và chăm sóc sức khỏe tuổi dậy thì.'),
          u('bio11-b4b', 'Bài 24–27. Sinh sản ở thực vật và Sinh sản ở động vật', 'Trình bày các hình thức sinh sản vô tính – hữu tính, thụ tinh kép ở thực vật hạt kín và cơ chế điều hòa sinh sản ở động vật.', 'So sánh ưu, nhược điểm của sinh sản vô tính và hữu tính; phân tích cơ chế tác dụng biện pháp tránh thai.', 'Vận dụng nhân giống cây ăn quả địa phương và bảo vệ sức khỏe sinh sản vị thành niên.')
        ]
      }
    ],
    12: [
      {
        id: 'bio12-c1', name: 'Chương I & II. Di truyền phân tử và Di truyền nhiễm sắc thể', semester: 'hk1',
        units: [
          u('bio12-b1', 'Bài 1–3. DNA, Cơ chế tái bản, Phiên mã, Dịch mã và Điều hòa biểu hiện gene (Operon lac)', 'Trình bày cơ chế nhân đôi DNA, phiên mã, dịch mã và cấu trúc – cơ chế điều hòa operon lac.', 'Giải thích nguyên tắc bổ sung, bán bảo toàn và vai trò điều hòa biểu hiện gene ở sinh vật.', 'Vận dụng tính số nucleotide, chiều dài gene, số amino acid chuỗi polypeptide.'),
          u('bio12-b1b', 'Bài 4–5. Đột biến gene và Công nghệ gene', 'Nêu được các dạng đột biến điểm (thay thế, mất, thêm cặp nucleotide) và quy trình tạo DNA tái tổ hợp.', 'Phân tích hậu quả đột biến gene đối với chuỗi polypeptide và ứng dụng công nghệ gene trong y học, nông nghiệp.', 'Giải bài tập biến đổi số liên kết hydrogen sau đột biến điểm và đánh giá đạo đức sinh học.'),
          u('bio12-b2', 'Bài 6–10. Nhiễm sắc thể, Quy luật Mendel, Tương tác gene, Liên kết – Hoán vị gene và Di truyền giới tính', 'Phát biểu nội dung và cơ sở tế bào học của quy luật Mendel, Morgan và di truyền liên kết giới tính.', 'Lập sơ đồ lai, tính tần số hoán vị gene và xác định quy luật di truyền chi phối tính trạng.', 'Vận dụng giải bài toán di truyền tổng hợp và chọn giống vật nuôi, cây trồng.'),
          u('bio12-b2b', 'Bài 11–13. Di truyền ngoài nhân, Tương tác kiểu gene – môi trường, Đột biến NST và Di truyền học người', 'Nêu được đặc điểm di truyền ngoài nhân (ti thể, lục lạp), mức phản ứng và các dạng đột biến cấu trúc/số lượng NST.', 'Phân tích phả hệ xác định quy luật di truyền bệnh ở người và tính xác suất sinh con mang bệnh.', 'Vận dụng tư vấn di truyền y học, sàng lọc trước sinh và ứng dụng đa bội thể.')
        ]
      },
      {
        id: 'bio12-c2', name: 'Chương III, IV & V. Di truyền quần thể, Tiến hóa và Sinh thái học', semester: 'hk2',
        units: [
          u('bio12-b3', 'Bài 15–16. Di truyền học quần thể (Định luật Hardy – Weinberg)', 'Nêu khái niệm vốn gene, tần số allele, tần số kiểu gene và điều kiện nghiệm đúng định luật Hardy – Weinberg.', 'Tính tần số allele và cấu trúc di truyền của quần thể tự phối, quần thể ngẫu phối cân bằng (p² + 2pq + q² = 1).', 'Vận dụng tính tỉ lệ người mang gene bệnh lặn trong cộng đồng và giải thích luật cấm kết hôn cận huyết.'),
          u('bio12-b3b', 'Bài 17–19. Bằng chứng tiến hóa, Học thuyết tiến hóa tổng hợp hiện đại và Hình thành loài', 'Kể tên các bằng chứng tiến hóa, 5 nhân tố tiến hóa và các con đường hình thành loài.', 'Phân tích vai trò của chọn lọc tự nhiên, phiêu bạt di truyền và cách li sinh sản trong tiến hóa.', 'Giải thích hiện tượng vi khuẩn kháng kháng sinh và nguồn gốc đa dạng sinh giới.'),
          u('bio12-b4', 'Bài 20–23. Môi trường, Sinh thái học quần thể và Sinh thái học quần xã', 'Nêu được các đặc trưng cơ bản của quần thể, quần xã và các mối quan hệ sinh thái (hỗ trợ, đối kháng).', 'Phân tích biến động số lượng cá thể, ổ sinh thái và diễn thế sinh thái nguyên sinh – thứ sinh.', 'Vận dụng mật độ nuôi trồng hợp lí và biện pháp đấu tranh sinh học trong nông nghiệp.'),
          u('bio12-b4b', 'Bài 24–27. Hệ sinh thái, Sinh quyển và Sinh thái học phục hồi – bảo tồn', 'Trình bày cấu trúc hệ sinh thái, dòng năng lượng, tháp sinh thái và chu trình sinh địa hóa (C, N, nước).', 'Tính hiệu suất sinh thái qua các bậc dinh dưỡng và phân tích nguyên nhân suy thoái hệ sinh thái.', 'Đề xuất giải pháp bảo tồn đa dạng sinh học, phục hồi rừng và ứng phó biến đổi khí hậu.')
        ]
      }
    ]
  };

  // ==================== 5. CÔNG NGHỆ (LỚP 6–12 – KNTT) ====================
  const techCurriculum = {
    6: [
      { id: 'tech6-c1', name: 'Chương I & II. Nhà ở và Bảo quản, chế biến thực phẩm', semester: 'hk1', units: [
        u('tech6-b1', 'Bài 1–3. Nhà ở đối với con người, Sử dụng năng lượng và Ngôi nhà thông minh', 'Nêu được vai trò, kiến trúc đặc trưng nhà ở Việt Nam và đặc điểm ngôi nhà thông minh.', 'Giải thích cách sử dụng năng lượng điện, chất đốt tiết kiệm và an toàn trong gia đình.', 'Đề xuất biện pháp tiết kiệm năng lượng cho ngôi nhà của em.'),
        u('tech6-b2', 'Bài 4–6. Thực phẩm – Dinh dưỡng, Bảo quản và Chế biến thực phẩm', 'Nêu được các nhóm chất dinh dưỡng và phương pháp bảo quản, chế biến thực phẩm thông dụng.', 'Phân tích nguyên tắc xây dựng bữa ăn dinh dưỡng hợp lí và an toàn vệ sinh thực phẩm.', 'Lập thực đơn cân đối dinh dưỡng cho gia đình phù hợp điều kiện địa phương.')
      ]},
      { id: 'tech6-c2', name: 'Chương III & IV. Trang phục – Thời trang và Đồ dùng điện trong gia đình', semester: 'hk2', units: [
        u('tech6-b3', 'Bài 7–9. Trang phục, Thời trang và Sử dụng, bảo quản trang phục', 'Phân biệt các loại vải sợi thiên nhiên, hóa học, vải pha và công dụng của trang phục.', 'Lựa chọn được trang phục phù hợp lứa tuổi, vóc dáng, hoàn cảnh và đọc kí hiệu giặt là.', 'Đề xuất cách phối hợp và bảo quản trang phục bền đẹp, tiết kiệm.'),
        u('tech6-b4', 'Bài 10–13. Khái quát đồ dùng điện và Đèn điện, Nồi cơm điện, Bếp hồng ngoại', 'Nêu được ý nghĩa các thông số kĩ thuật (V, W), cấu tạo chung và nguyên lí làm việc của đồ dùng điện.', 'Trình bày cách sử dụng an toàn, tiết kiệm đèn LED, nồi cơm điện, bếp hồng ngoại.', 'Tính điện năng tiêu thụ cơ bản và lựa chọn đồ dùng điện phù hợp nhu cầu gia đình.')
      ]}
    ],
    7: [
      { id: 'tech7-c1', name: 'Chương I & II. Trồng trọt và Lâm nghiệp', semester: 'hk1', units: [
        u('tech7-b1', 'Bài 1–6. Vai trò trồng trọt, Quy trình trồng trọt, Nhân giống vô tính và Phòng trừ sâu bệnh', 'Trình bày được vai trò, quy trình trồng trọt cơ bản và các phương pháp giâm, chiết, ghép cành.', 'Phân tích ưu nhược điểm của phương pháp phòng trừ sâu bệnh an toàn sinh học.', 'Đề xuất quy trình trồng và chăm sóc một loại cây trồng phổ biến tại Tây Ninh.'),
        u('tech7-b2', 'Bài 7–8. Vai trò rừng, Trồng – Chăm sóc và Bảo vệ rừng', 'Nêu được vai trò của rừng và quy trình trồng rừng bằng cây con.', 'Giải thích ý nghĩa của chăm sóc, khai thác hợp lí và bảo vệ tài nguyên rừng.', 'Đề xuất hành động thiết thực góp phần bảo vệ rừng và phòng chống cháy rừng.')
      ]},
      { id: 'tech7-c2', name: 'Chương III & IV. Chăn nuôi và Thủy sản', semester: 'hk2', units: [
        u('tech7-b3', 'Bài 9–12. Giới thiệu chăn nuôi, Nuôi dưỡng – Chăm sóc và Phòng trị bệnh vật nuôi', 'Nêu được các phương thức chăn nuôi phổ biến và công việc nuôi dưỡng, chăm sóc vật nuôi.', 'Giải thích vai trò của vệ sinh chuồng trại, tiêm phòng vaccine trong phòng bệnh.', 'Lập kế hoạch chăm sóc một đối tượng vật nuôi gia đình đúng kĩ thuật.'),
        u('tech7-b4', 'Bài 13–16. Giới thiệu thủy sản, Quy trình nuôi và Bảo vệ môi trường – nguồn lợi thủy sản', 'Nêu được vai trò thủy sản, các yếu tố môi trường nước và quy trình nuôi thủy sản cơ bản.', 'Phân tích nguyên nhân suy giảm nguồn lợi thủy sản và biện pháp bảo vệ môi trường nước.', 'Đề xuất biện pháp đo và cải thiện chất lượng nước ao nuôi thực tế.')
      ]}
    ],
    8: [
      { id: 'tech8-c1', name: 'Chương I & II. Vẽ kĩ thuật và Cơ khí', semester: 'hk1', units: [
        u('tech8-b1', 'Bài 1–5. Tiêu chuẩn bản vẽ kĩ thuật, Hình chiếu vuông góc, Bản vẽ chi tiết, Bản vẽ lắp và Bản vẽ nhà', 'Nêu được tiêu chuẩn khổ giấy, tỉ lệ, nét vẽ, vị trí 3 hình chiếu vuông góc và nội dung bản vẽ kĩ thuật.', 'Đọc được hình chiếu vuông góc của các khối hình học cơ bản, bản vẽ chi tiết và bản vẽ nhà đơn giản.', 'Vẽ được hình chiếu vuông góc của vật thể đơn giản đúng tỉ lệ.'),
        u('tech8-b2', 'Bài 6–10. Vật liệu cơ khí, Truyền và biến đổi chuyển động, Gia công cơ khí bằng tay', 'Phân loại được vật liệu kim loại – phi kim loại và các bộ truyền động (đai, xích, bánh răng, tay quay con trượt).', 'Tính được tỉ số truyền i và giải thích nguyên lí truyền – biến đổi chuyển động.', 'Vận dụng tính tốc độ quay và lựa chọn dụng cụ gia công cơ khí an toàn.')
      ]},
      { id: 'tech8-c2', name: 'Chương III & IV. Kĩ thuật điện và Thiết kế kĩ thuật', semester: 'hk2', units: [
        u('tech8-b3', 'Bài 11–14. Tai nạn điện, An toàn điện, Mạch điện điều khiển và Cảm biến', 'Nêu được nguyên nhân tai nạn điện, biện pháp an toàn điện và sơ đồ khối mạch điện điều khiển.', 'Phân tích vai trò của mô đun cảm biến (ánh sáng, nhiệt độ, độ ẩm) trong mạch điện tự động.', 'Đề xuất sơ đồ mạch điện điều khiển đơn giản phục vụ tưới tiêu hoặc chiếu sáng tự động.'),
        u('tech8-b4', 'Bài 15–16. Khái quát và Quy trình thiết kế kĩ thuật', 'Nêu được vai trò và các bước của quy trình thiết kế kĩ thuật.', 'Phân tích các yếu tố ảnh hưởng đến thiết kế sản phẩm kĩ thuật.', 'Vận dụng quy trình thiết kế đề xuất ý tưởng giải quyết một vấn đề thực tiễn.')
      ]}
    ],
    9: [
      { id: 'tech9-c1', name: 'Định hướng nghề nghiệp và Lắp đặt mạng điện trong nhà', semester: 'hk1', units: [
        u('tech9-b1', 'Chủ đề 1. Nghề nghiệp trong lĩnh vực kĩ thuật, công nghệ và Giáo dục hướng nghiệp', 'Nêu được đặc điểm các nhóm nghề kĩ thuật – công nghệ, hệ thống giáo dục và thị trường lao động.', 'Phân tích các yếu tố bản thân (sở thích, năng lực, tính cách) và lí thuyết cây nghề nghiệp.', 'Đánh giá mức độ phù hợp của bản thân với một ngành nghề kĩ thuật – công nghệ.'),
        u('tech9-b2', 'Chủ đề 2. Thiết bị đóng cắt, lấy điện, Dụng cụ đo điện và Thiết kế – Lắp đặt mạng điện trong nhà', 'Nêu được công dụng của aptomat, công tắc, ổ cắm, công tơ điện, đồng hồ vạn năng và vật liệu lắp đặt.', 'Vẽ được sơ đồ nguyên lí và sơ đồ lắp đặt mạch điện bảng điện, đèn cầu thang, đèn ống.', 'Tính toán dự trù vật liệu và kiểm tra an toàn mạch điện gia đình.')
      ]},
      { id: 'tech9-c2', name: 'Thực hành lắp đặt mạch điện & Ứng dụng công nghệ thực tế', semester: 'hk2', units: [
        u('tech9-b3', 'Chủ đề 3. Lắp đặt, kiểm tra và khắc phục sự cố mạch điện chiếu sáng gia đình', 'Nêu được quy trình lắp đặt, đấu nối dây dẫn và kiểm tra thông mạch an toàn.', 'Phát hiện và giải thích nguyên nhân các lỗi thường gặp trong mạch điện gia đình.', 'Vận dụng thiết kế và dự toán lắp đặt mạch điện cho một phòng học/phòng ở.'),
        u('tech9-b3b', 'Chủ đề 4. An toàn điện nâng cao và Tiết kiệm điện năng trong gia đình', 'Nêu được tác dụng của nối đất, cầu dao chống rò (ELCB/RCCB) và nhãn năng lượng.', 'Phân tích nguyên nhân sự cố quá tải, ngắn mạch và biện pháp phòng ngừa.', 'Đề xuất giải pháp nâng cao an toàn và giảm chi phí điện năng cho hộ gia đình.')
      ]}
    ],
    10: [
      { id: 'tech10-c1', name: 'Phần 1. Công nghệ và đời sống – Thiết kế kĩ thuật (KNTT)', semester: 'hk1', units: [
        u('tech10-b1', 'Chương I. Đại cương về công nghệ và Đánh giá công nghệ', 'Trình bày khái niệm khoa học – kĩ thuật – công nghệ, hệ thống kĩ thuật và các cuộc cách mạng công nghiệp.', 'Phân tích các tiêu chí đánh giá sản phẩm công nghệ và xu hướng công nghệ mới (AI, IoT, năng lượng tái tạo).', 'Đánh giá được một sản phẩm công nghệ phổ biến theo các tiêu chí kĩ thuật – kinh tế – môi trường.'),
        u('tech10-b2', 'Chương II & III. Vẽ kĩ thuật cơ sở, Hình chiếu trục đo, Hình cắt – Mặt cắt và Vẽ kĩ thuật ứng dụng', 'Nêu được quy ước hình chiếu vuông góc, hình cắt, mặt cắt, hình chiếu trục đo và hình chiếu phối cảnh.', 'Đọc được bản vẽ chi tiết, bản vẽ lắp và bản vẽ xây dựng cơ bản.', 'Vẽ được hình chiếu vuông góc và hình chiếu trục đo của vật thể đơn giản.')
      ]},
      { id: 'tech10-c2', name: 'Phần 2. Thiết kế kĩ thuật và Công nghệ trồng trọt (KNTT)', semester: 'hk2', units: [
        u('tech10-b3', 'Chương IV. Quy trình thiết kế kĩ thuật và Thiết kế sản phẩm', 'Trình bày các bước quy trình thiết kế kĩ thuật, các nguyên tắc thiết kế và vai trò yếu tố thẩm mĩ, công thái học.', 'Phân tích các yếu tố ảnh hưởng đến quá trình thiết kế kĩ thuật.', 'Vận dụng lập hồ sơ thiết kế sơ bộ một sản phẩm hữu ích cho học tập/đời sống.'),
        u('tech10-b3b', 'Chuyên đề Công nghệ trồng trọt: Đất trồng, Phân bón, Giống cây trồng và Công nghệ cao', 'Trình bày thành phần đất trồng, các nhóm phân bón, nhân giống cây trồng và trồng trọt công nghệ cao (thủy canh, nhà màng).', 'So sánh ưu, nhược điểm của nông nghiệp truyền thống và nông nghiệp công nghệ cao.', 'Đề xuất mô hình trồng rau sạch hoặc cây ăn trái ứng dụng công nghệ cao tại địa phương.')
      ]}
    ],
    11: [
      { id: 'tech11-c1', name: 'Công nghệ Cơ khí: Vật liệu, Gia công cơ khí và Cơ khí động lực (KNTT)', semester: 'hk1', units: [
        u('tech11-b1', 'Chương I & II. Giới thiệu cơ khí chế tạo, Vật liệu cơ khí và Các phương pháp gia công', 'Phân loại vật liệu cơ khí (kim loại đen, màu, phi kim, vật liệu mới) và các phương pháp đúc, hàn, tiện, phay, CNC.', 'Trình bày quy trình chế tạo cơ khí và ưu nhược điểm của từng phương pháp gia công.', 'Lựa chọn vật liệu và phương pháp gia công phù hợp cho chi tiết máy thông dụng.'),
        u('tech11-b2', 'Chương III & IV. Sản xuất cơ khí tự động hóa, Robot công nghiệp và An toàn lao động', 'Nêu được khái niệm dây chuyền sản xuất tự động, robot công nghiệp và sản xuất thông minh.', 'Phân tích tác động của tự động hóa và quy tắc bảo đảm an toàn lao động, bảo vệ môi trường.', 'Đề xuất ứng dụng tự động hóa vào quy trình sản xuất quy mô vừa và nhỏ.')
      ]},
      { id: 'tech11-c2', name: 'Động cơ đốt trong và Ô tô (KNTT)', semester: 'hk2', units: [
        u('tech11-b3', 'Chương V & VI. Cấu tạo, Nguyên lí làm việc của động cơ đốt trong (4 kì, 2 kì) và Các hệ thống trên động cơ', 'Trình bày cấu tạo chung và nguyên lí làm việc của động cơ xăng 4 kì, diesel 4 kì và các hệ thống bôi trơn, làm mát, nhiên liệu.', 'So sánh động cơ xăng và động cơ diesel; phân tích vai trò của hệ thống đánh lửa, khởi động.', 'Giải thích các biện pháp sử dụng, bảo dưỡng động cơ tiết kiệm nhiên liệu và giảm khí thải.'),
        u('tech11-b4', 'Chương VII. Cấu tạo chung của ô tô (Hệ thống truyền lực, phanh, lái, treo)', 'Nêu được nhiệm vụ, cấu tạo chung của hệ thống truyền lực, bánh xe, hệ thống treo, lái và phanh ô tô.', 'Giải thích nguyên tắc hoạt động cơ bản của hộp số và hệ thống phanh an toàn.', 'Vận dụng kiến thức an toàn kĩ thuật khi tham gia giao thông bằng ô tô, xe máy.')
      ]}
    ],
    12: [
      { id: 'tech12-c1', name: 'Phần 1. Kĩ thuật Điện (Mạch xoay chiều 3 pha, Hệ thống điện quốc gia và An toàn điện – KNTT)', semester: 'hk1', units: [
        u('tech12-b1', 'Chương I & II. Khái quát kĩ thuật điện, Mạch điện xoay chiều ba pha và Hệ thống điện quốc gia', 'Nêu được khái niệm mạch điện 3 pha (nối hình sao Y, tam giác Δ), quan hệ Ud – Up, Id – Ip và cấu trúc lưới điện quốc gia.', 'Tính được điện áp dây, điện áp pha, dòng điện trong mạch 3 pha đối xứng và vai trò trạm biến áp.', 'Phân tích ưu điểm các nguồn năng lượng tái tạo (điện mặt trời, điện gió) trong cơ cấu điện năng.'),
        u('tech12-b2', 'Chương III. Hệ thống điện trong gia đình, An toàn điện và Tiết kiệm điện năng', 'Nêu được sơ đồ cấu trúc hệ thống điện gia đình, các thiết bị bảo vệ (aptomat, chống giật RCCB) và biện pháp an toàn điện.', 'Tính toán công suất, chọn dây dẫn và aptomat phù hợp cho tải tiêu thụ gia đình.', 'Thiết kế sơ đồ nguyên lí mạng điện sinh hoạt an toàn, tiết kiệm năng lượng.')
      ]},
      { id: 'tech12-c2', name: 'Phần 2. Kĩ thuật Điện tử (Linh kiện điện tử, Điện tử tương tự, Điện tử số và Vi điều khiển – KNTT)', semester: 'hk2', units: [
        u('tech12-b3', 'Chương IV & V. Linh kiện điện tử (R, L, C, Diode, Transistor, IC) và Điện tử tương tự', 'Nhận biết kí hiệu, thông số kĩ thuật và công dụng của điện trở, tụ điện, cuộn cảm, diode, transistor và khuếch đại thuật toán.', 'Đọc được trị số điện trở theo vòng màu; phân tích nguyên lí mạch chỉnh lưu, khuếch đại tín hiệu.', 'Lựa chọn linh kiện phù hợp cho mạch nguồn một chiều đơn giản.'),
        u('tech12-b4', 'Chương VI & VII. Điện tử số, Cổng logic cơ bản và Vi điều khiển (Arduino)', 'Nêu được tín hiệu số, bảng chân lí các cổng logic (NOT, AND, OR, NAND, NOR) và cấu trúc khối của vi điều khiển.', 'Thiết lập biểu thức logic, bảng chân lí của mạch tổ hợp đơn giản từ các cổng logic.', 'Vận dụng thiết kế sơ đồ ứng dụng vi điều khiển giám sát nhiệt độ, ánh sáng tự động.')
      ]}
    ]
  };

  ExamApp.Curriculum.khtn = khtnCurriculum;
  ExamApp.Curriculum.phy = phyCurriculum;
  ExamApp.Curriculum.chem = chemCurriculum;
  ExamApp.Curriculum.bio = bioCurriculum;
  ExamApp.Curriculum.tech = techCurriculum;
})();
