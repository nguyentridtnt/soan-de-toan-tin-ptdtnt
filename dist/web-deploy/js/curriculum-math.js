window.ExamApp = window.ExamApp || {};
window.ExamApp.Curriculum = window.ExamApp.Curriculum || {};

(function () {
  function u(id, name, biet, hieu, vd) {
    return { id, name, yccd: { biet: biet || [], hieu: hieu || [], vd: vd || [] } };
  }

  // Mục lục SGK Toán Kết nối tri thức với cuộc sống (NXB Giáo dục Việt Nam) - Lớp 6 đến 12
  const mathCurriculum = {
    6: [
      {
        id: 'm6-c1', name: 'Chương I. Tập hợp các số tự nhiên', semester: 'hk1',
        units: [
          u('m6-b1', 'Bài 1. Tập hợp', ['Nhận biết được tập hợp, phần tử của tập hợp; sử dụng đúng kí hiệu ∈, ∉.'], ['Viết được tập hợp bằng cách liệt kê phần tử hoặc chỉ ra tính chất đặc trưng.'], ['Phân loại đối tượng thực tế thành tập hợp.']),
          u('m6-b2', 'Bài 2. Cách ghi số tự nhiên', ['Đọc và viết được số tự nhiên trong hệ thập phân và chữ số La Mã (1–30).'], ['Biểu diễn được giá trị theo hàng của chữ số trong hệ thập phân.'], ['Vận dụng cấu tạo số giải bài toán tìm chữ số.']),
          u('m6-b3', 'Bài 3. Thứ tự trong tập hợp các số tự nhiên', ['Nhận biết được thứ tự trong tập hợp N, số liền trước/liền sau.'], ['So sánh được hai số tự nhiên và biểu diễn trên tia số.'], ['Sắp xếp số liệu thực tế theo thứ tự.']),
          u('m6-b4', 'Bài 4. Phép cộng và phép trừ số tự nhiên', ['Nhận biết được các tính chất giao hoán, kết hợp của phép cộng.'], ['Thực hiện được phép cộng, phép trừ và tìm x cơ bản.'], ['Vận dụng tính nhẩm, tính nhanh trong bài toán thực tế.']),
          u('m6-b5', 'Bài 5. Phép nhân và phép chia số tự nhiên', ['Nhận biết được phép nhân, phép chia hết và phép chia có dư.'], ['Thực hiện được phép nhân, chia số tự nhiên và áp dụng tính chất phân phối.'], ['Giải bài toán thực tiễn về chia nhóm, mua sắm.']),
          u('m6-b6', 'Bài 6. Lũy thừa với số mũ tự nhiên', ['Nhận biết được định nghĩa lũy thừa và công thức nhân, chia hai lũy thừa cùng cơ số.'], ['Tính được giá trị lũy thừa và viết kết quả dưới dạng lũy thừa.'], ['Vận dụng lũy thừa giải bài toán tăng trưởng gấp bội.']),
          u('m6-b7', 'Bài 7. Thứ tự thực hiện các phép tính', ['Nhận biết được thứ tự thực hiện phép tính có ngoặc và không ngoặc.'], ['Tính được giá trị biểu thức số theo đúng thứ tự.'], ['Vận dụng lập biểu thức tính toán trong tình huống thực tế.'])
        ]
      },
      {
        id: 'm6-c2', name: 'Chương II. Tính chia hết trong tập hợp các số tự nhiên', semester: 'hk1',
        units: [
          u('m6-b8', 'Bài 8. Quan hệ chia hết và tính chất', ['Nhận biết được khái niệm ước, bội và tính chất chia hết của một tổng.'], ['Tìm được các ước và bội của một số tự nhiên; xét tính chia hết của tổng/hiệu.'], ['Vận dụng tính chất chia hết tìm điều kiện của số hạng.']),
          u('m6-b9', 'Bài 9. Dấu hiệu chia hết', ['Nhận biết được dấu hiệu chia hết cho 2, 3, 5, 9.'], ['Xác định được số chia hết cho 2, 3, 5, 9 từ tập hợp cho trước.'], ['Tìm chữ số thích hợp để số thỏa mãn điều kiện chia hết.']),
          u('m6-b10', 'Bài 10. Số nguyên tố', ['Nhận biết được số nguyên tố và hợp số.'], ['Phân tích được một số tự nhiên lớn hơn 1 ra thừa số nguyên tố.'], ['Vận dụng phân tích thừa số nguyên tố tìm ước của số.']),
          u('m6-b11', 'Bài 11. Ước chung. Ước chung lớn nhất', ['Nhận biết được khái niệm ước chung và ước chung lớn nhất (ƯCLN).'], ['Tìm được ƯCLN và ước chung của hai hay nhiều số, rút gọn phân số tối giản.'], ['Giải quyết bài toán thực tiễn về chia đều phần thưởng, cắt vật liệu.']),
          u('m6-b12', 'Bài 12. Bội chung. Bội chung nhỏ nhất', ['Nhận biết được khái niệm bội chung và bội chung nhỏ nhất (BCNN).'], ['Tìm được BCNN và bội chung; quy đồng mẫu số các phân số.'], ['Giải quyết bài toán thực tiễn về lịch trực, chu kì gặp lại nhau.'])
        ]
      },
      {
        id: 'm6-c3', name: 'Chương III. Số nguyên', semester: 'hk1',
        units: [
          u('m6-b13', 'Bài 13. Tập hợp các số nguyên', ['Nhận biết được số nguyên âm, tập hợp Z, số đối và trục số nguyên.'], ['Biểu diễn được số nguyên trên trục số và so sánh hai số nguyên.'], ['Sử dụng số nguyên biểu diễn nhiệt độ, độ cao, công nợ.']),
          u('m6-b14', 'Bài 14. Phép cộng và phép trừ số nguyên', ['Nhận biết được quy tắc cộng, trừ hai số nguyên.'], ['Thực hiện được phép cộng, phép trừ số nguyên và tính chất giao hoán, kết hợp.'], ['Giải bài toán chênh lệch nhiệt độ, độ cao thực tế.']),
          u('m6-b15', 'Bài 15. Quy tắc dấu ngoặc', ['Nhận biết được quy tắc bỏ dấu ngoặc khi đằng trước có dấu + hoặc -.'], ['Áp dụng quy tắc dấu ngoặc để tính hợp lí tổng đại số.'], ['Tính nhanh các biểu thức tổng hợp nhiều số nguyên.']),
          u('m6-b16', 'Bài 16. Phép nhân số nguyên', ['Nhận biết được quy tắc nhân hai số nguyên cùng dấu, khác dấu.'], ['Thực hiện được phép nhân số nguyên và tính chất phân phối.'], ['Vận dụng phép nhân số nguyên giải bài toán tính điểm, doanh thu.']),
          u('m6-b17', 'Bài 17. Phép chia hết. Ước và bội của một số nguyên', ['Nhận biết được phép chia hết, ước và bội trong tập hợp số nguyên Z.'], ['Tìm được thương phép chia hết và liệt kê ước nguyên của một số.'], ['Giải bài toán tìm số nguyên x thỏa mãn điều kiện chia hết.'])
        ]
      },
      {
        id: 'm6-c4', name: 'Chương IV. Một số hình phẳng trong thực tiễn', semester: 'hk1',
        units: [
          u('m6-b18', 'Bài 18. Hình tam giác đều. Hình vuông. Hình lục giác đều', ['Nhận dạng được tam giác đều, hình vuông, lục giác đều.'], ['Mô tả được các yếu tố cạnh, góc, đường chéo cơ bản của ba hình.'], ['Vẽ và nhận diện các hình trong thực tiễn.']),
          u('m6-b19', 'Bài 19. Hình chữ nhật. Hình thoi. Hình bình hành. Hình thang cân', ['Nhận dạng được hình chữ nhật, hình thoi, hình bình hành, hình thang cân.'], ['Mô tả được tính chất cạnh đối, góc đối, hai đường chéo của các hình.'], ['Vận dụng tính chất để gấp cắt, nhận biết hình thực tế.']),
          u('m6-b20', 'Bài 20. Chu vi và diện tích của một số tứ giác đã học', ['Nhận biết được công thức tính chu vi và diện tích hình chữ nhật, vuông, bình hành, thoi, thang.'], ['Tính được chu vi, diện tích các hình phẳng từ số đo cho trước.'], ['Giải quyết bài toán thực tiễn lát gạch, rào vườn, tính diện tích mảnh đất ghép.'])
        ]
      },
      {
        id: 'm6-c5', name: 'Chương V. Tính đối xứng của hình phẳng trong tự nhiên', semester: 'hk1',
        units: [
          u('m6-b21', 'Bài 21. Hình có trục đối xứng', ['Nhận biết được hình có trục đối xứng trong hình học và tự nhiên.'], ['Chỉ ra được trục đối xứng của các hình phẳng quen thuộc.'], ['Ứng dụng trục đối xứng giải thích cấu trúc cân đối thực tiễn.']),
          u('m6-b22', 'Bài 22. Hình có tâm đối xứng', ['Nhận biết được hình có tâm đối xứng.'], ['Xác định được tâm đối xứng của hình bình hành, hình thoi, hình chữ nhật, hình vuông.'], ['Nhận diện tính đối xứng trong hoa văn, kiến trúc.'])
        ]
      },
      {
        id: 'm6-c6', name: 'Chương VI. Phân số', semester: 'hk2',
        units: [
          u('m6-b23', 'Bài 23. Mở rộng phân số. Phân số bằng nhau', ['Nhận biết được phân số với tử và mẫu nguyên, hai phân số bằng nhau.'], ['Tìm được số nguyên chưa biết nhờ định nghĩa hai phân số bằng nhau.'], ['Biểu diễn tỉ lệ thực tế bằng phân số.']),
          u('m6-b24', 'Bài 24. Tính chất cơ bản của phân số', ['Nhận biết được hai tính chất cơ bản của phân số.'], ['Rút gọn được phân số về tối giản và quy đồng mẫu nhiều phân số.'], ['Vận dụng rút gọn biểu thức phân số.']),
          u('m6-b25', 'Bài 25. So sánh phân số. Hỗn số dương', ['Nhận biết được hỗn số dương và quy tắc so sánh hai phân số.'], ['Đổi được hỗn số ra phân số và so sánh hai phân số khác mẫu.'], ['Vận dụng so sánh phân số trong tình huống thực tế.']),
          u('m6-b26', 'Bài 26. Phép cộng và phép trừ phân số', ['Nhận biết được số đối của phân số và quy tắc cộng trừ phân số.'], ['Thực hiện được phép cộng, phép trừ phân số và tính hợp lí.'], ['Giải bài toán có lời văn liên quan cộng trừ phân số.']),
          u('m6-b27', 'Bài 27. Phép nhân và phép chia phân số', ['Nhận biết được phân số nghịch đảo và quy tắc nhân, chia phân số.'], ['Thực hiện được nhân, chia phân số và áp dụng tính chất phân phối.'], ['Giải bài toán tìm x và toán thực tế dùng nhân chia phân số.'])
        ]
      },
      {
        id: 'm6-c7', name: 'Chương VII. Số thập phân', semester: 'hk2',
        units: [
          u('m6-b28', 'Bài 28. Số thập phân', ['Nhận biết được số thập phân âm, số đối và cách so sánh số thập phân.'], ['Viết được phân số thập phân dưới dạng số thập phân và sắp xếp theo thứ tự.'], ['Sử dụng số thập phân đọc thông số đo đạc.']),
          u('m6-b29', 'Bài 29. Tính toán với số thập phân', ['Nhận biết được quy tắc cộng, trừ, nhân, chia số thập phân.'], ['Thực hiện được các phép tính với số thập phân và tính nhanh.'], ['Giải bài toán hóa đơn, khối lượng thực tế.']),
          u('m6-b30', 'Bài 30. Làm tròn số và ước lượng', ['Nhận biết được quy tắc làm tròn số thập phân đến hàng cho trước.'], ['Thực hiện được làm tròn số và ước lượng kết quả phép tính.'], ['Ước lượng nhanh chi phí mua sắm thực tế.']),
          u('m6-b31', 'Bài 31. Một số bài toán về tỉ số và tỉ số phần trăm', ['Nhận biết được khái niệm tỉ số, tỉ số phần trăm và hai bài toán phân số.'], ['Tính được tỉ số phần trăm của hai số và giá trị phần trăm của một số.'], ['Giải quyết bài toán giảm giá, lãi suất, tỉ lệ học sinh.'])
        ]
      },
      {
        id: 'm6-c8', name: 'Chương VIII. Những hình học cơ bản', semester: 'hk2',
        units: [
          u('m6-b32', 'Bài 32. Điểm và đường thẳng', ['Nhận biết được điểm, đường thẳng, điểm thuộc/không thuộc đường thẳng, ba điểm thẳng hàng.'], ['Vẽ được đường thẳng đi qua hai điểm và xác định giao điểm hai đường thẳng.'], ['Liên hệ hình ảnh đường thẳng trong thực tế.']),
          u('m6-b33', 'Bài 33. Điểm nằm giữa hai điểm. Tia', ['Nhận biết được điểm nằm giữa hai điểm, khái niệm tia và hai tia đối nhau.'], ['Chỉ ra được các tia trùng nhau, tia đối nhau trên hình vẽ.'], ['Vẽ tia và mô tả vị trí điểm trên đường thẳng.']),
          u('m6-b34', 'Bài 34. Đoạn thẳng. Độ dài đoạn thẳng', ['Nhận biết được đoạn thẳng và đơn vị đo độ dài.'], ['Tính được độ dài đoạn thẳng khi có điểm nằm giữa.'], ['So sánh độ dài các đoạn thẳng trong thực tiễn.']),
          u('m6-b35', 'Bài 35. Trung điểm của đoạn thẳng', ['Nhận biết được định nghĩa trung điểm của đoạn thẳng.'], ['Tính được độ dài đoạn thẳng dựa vào tính chất trung điểm.'], ['Vận dụng trung điểm giải bài toán chia đoạn thẳng.']),
          u('m6-b36', 'Bài 36. Góc', ['Nhận biết được khái niệm góc, đỉnh, cạnh và điểm nằm trong góc.'], ['Đọc và viết được kí hiệu góc từ hình vẽ.'], ['Nhận diện hình ảnh góc trong đời sống.']),
          u('m6-b37', 'Bài 37. Số đo góc', ['Nhận biết được góc vuông, góc nhọn, góc tù, góc bẹt và số đo độ.'], ['Sử dụng thước đo góc để đo và so sánh số đo các góc.'], ['Ước lượng và giải thích số đo góc trong thực tế.'])
        ]
      },
      {
        id: 'm6-c9', name: 'Chương IX. Dữ liệu và xác suất thực nghiệm', semester: 'hk2',
        units: [
          u('m6-b38', 'Bài 38. Dữ liệu và thu thập dữ liệu', ['Nhận biết được dữ liệu số liệu và dữ liệu không phải là số.'], ['Phân biệt được tính hợp lí của dữ liệu thu thập.'], ['Thu thập dữ liệu từ tình huống lớp học.']),
          u('m6-b39', 'Bài 39. Bảng thống kê và biểu đồ tranh', ['Đọc được dữ liệu từ bảng thống kê và biểu đồ tranh.'], ['Lập được bảng thống kê đơn giản từ dữ liệu cho trước.'], ['Rút ra nhận xét từ biểu đồ tranh.']),
          u('m6-b40', 'Bài 40. Biểu đồ cột', ['Đọc và mô tả được số liệu từ biểu đồ cột và biểu đồ cột kép.'], ['Tính toán được tổng, hiệu, so sánh từ dữ liệu biểu đồ cột.'], ['Phân tích xu hướng số liệu từ biểu đồ cột kép.']),
          u('m6-b41', 'Bài 41. Biểu đồ cột kép', ['Nhận biết được các đối tượng so sánh trên biểu đồ cột kép.'], ['Đọc và so sánh số liệu giữa hai nhóm trên biểu đồ cột kép.'], ['Giải thích ý nghĩa số liệu thống kê thực tiễn.']),
          u('m6-b42', 'Bài 42. Kết quả có thể và sự kiện trong trò chơi, thí nghiệm', ['Nhận biết được kết quả có thể và sự kiện xảy ra/không xảy ra.'], ['Liệt kê được tập hợp các kết quả có thể của trò chơi đơn giản.'], ['Đánh giá khả năng xảy ra sự kiện thực tế.']),
          u('m6-b43', 'Bài 43. Xác suất thực nghiệm', ['Nhận biết được công thức tính xác suất thực nghiệm.'], ['Tính được xác suất thực nghiệm của một sự kiện qua số lần thử.'], ['Dự đoán xu hướng từ kết quả thí nghiệm lặp lại nhiều lần.'])
        ]
      }
    ],

    7: [
      {
        id: 'm7-c1', name: 'Chương I. Số hữu tỉ', semester: 'hk1',
        units: [
          u('m7-b1', 'Bài 1. Tập hợp các số hữu tỉ', ['Nhận biết được số hữu tỉ, tập hợp Q, số đối và thứ tự trên trục số.'], ['Biểu diễn được số hữu tỉ trên trục số và so sánh hai số hữu tỉ.'], ['Sử dụng số hữu tỉ biểu diễn đại lượng thực tế.']),
          u('m7-b2', 'Bài 2. Cộng, trừ, nhân, chia số hữu tỉ', ['Nhận biết được quy tắc cộng, trừ, nhân, chia số hữu tỉ.'], ['Thực hiện được các phép tính cộng, trừ, nhân, chia và áp dụng tính chất.'], ['Giải quyết bài toán thực tiễn sử dụng phép tính số hữu tỉ.']),
          u('m7-b3', 'Bài 3. Lũy thừa với số mũ tự nhiên của một số hữu tỉ', ['Nhận biết được các công thức nhân, chia, lũy thừa của lũy thừa với cơ số hữu tỉ.'], ['Tính được giá trị lũy thừa và rút gọn biểu thức lũy thừa.'], ['Vận dụng lũy thừa tính toán số liệu khoa học, thực tế.']),
          u('m7-b4', 'Bài 4. Thứ tự thực hiện các phép tính. Quy tắc chuyển vế', ['Nhận biết được thứ tự thực hiện phép tính và quy tắc chuyển vế.'], ['Tìm được x bằng quy tắc chuyển vế và tính đúng giá trị biểu thức.'], ['Vận dụng giải bài toán tính toán hợp lí.'])
        ]
      },
      {
        id: 'm7-c2', name: 'Chương II. Số thực', semester: 'hk1',
        units: [
          u('m7-b5', 'Bài 5. Làm quen với số thập phân vô hạn tuần hoàn', ['Nhận biết được số thập phân hữu hạn và vô hạn tuần hoàn.'], ['Viết được phân số dưới dạng số thập phân và làm tròn số.'], ['Ước lượng kết quả đo đạc thực tế.']),
          u('m7-b6', 'Bài 6. Số vô tỉ. Căn bậc hai số học', ['Nhận biết được số vô tỉ và khái niệm căn bậc hai số học.'], ['Tính được căn bậc hai số học của số chính phương.'], ['Vận dụng căn bậc hai tính cạnh hình vuông biết diện tích.']),
          u('m7-b7', 'Bài 7. Tập hợp các số thực', ['Nhận biết được tập hợp số thực R, giá trị tuyệt đối của số thực.'], ['So sánh được hai số thực và tính giá trị tuyệt đối.'], ['Biểu diễn và so sánh số thực trong bài toán thực tiễn.'])
        ]
      },
      {
        id: 'm7-c3', name: 'Chương III. Góc và đường thẳng song song', semester: 'hk1',
        units: [
          u('m7-b8', 'Bài 8. Góc ở vị trí đặc biệt. Tia phân giác của một góc', ['Nhận biết được hai góc kề bù, hai góc đối đỉnh và tia phân giác của góc.'], ['Tính được số đo góc nhờ tính chất kề bù, đối đỉnh, tia phân giác.'], ['Vận dụng tính góc trong hình học phẳng.']),
          u('m7-b9', 'Bài 9. Hai đường thẳng song song và dấu hiệu nhận biết', ['Nhận biết được góc so le trong, đồng vị và dấu hiệu nhận biết hai đường thẳng song song.'], ['Giải thích được hai đường thẳng song song dựa vào cặp góc bằng nhau.'], ['Kiểm tra tính song song trong các mô hình thực tế.']),
          u('m7-b10', 'Bài 10. Tiên đề Euclid. Tính chất của hai đường thẳng song song', ['Phát biểu được tiên đề Euclid và tính chất hai đường thẳng song song.'], ['Tính được số đo các góc khi biết hai đường thẳng song song.'], ['Vận dụng tính chất song song giải bài toán nhiều bước.']),
          u('m7-b11', 'Bài 11. Định lí và chứng minh định lí', ['Nhận biết được giả thiết, kết luận của định lí.'], ['Viết được giả thiết, kết luận bằng kí hiệu toán học.'], ['Trình bày được chứng minh định lí hình học đơn giản.'])
        ]
      },
      {
        id: 'm7-c4', name: 'Chương IV. Tam giác bằng nhau', semester: 'hk1',
        units: [
          u('m7-b12', 'Bài 12. Tổng các góc trong một tam giác', ['Nhận biết được định lí tổng ba góc trong tam giác và góc ngoài tam giác.'], ['Tính được số đo góc còn lại của tam giác, tam giác vuông.'], ['Phân loại tam giác nhọn, vuông, tù theo số đo góc.']),
          u('m7-b13', 'Bài 13. Hai tam giác bằng nhau. Trường hợp bằng nhau thứ nhất (c.c.c)', ['Nhận biết được hai tam giác bằng nhau và trường hợp cạnh-cạnh-cạnh.'], ['Chứng minh được hai tam giác bằng nhau theo trường hợp c.c.c.'], ['Vận dụng chứng minh hai góc bằng nhau, tia phân giác.']),
          u('m7-b14', 'Bài 14. Trường hợp bằng nhau thứ hai và thứ ba (c.g.c, g.c.g)', ['Nhận biết được trường hợp c.g.c và g.c.g.'], ['Chứng minh được hai tam giác bằng nhau theo c.g.c, g.c.g.'], ['Ứng dụng đo gián tiếp khoảng cách bằng tam giác bằng nhau.']),
          u('m7-b15', 'Bài 15. Các trường hợp bằng nhau của tam giác vuông', ['Nhận biết được trường hợp cạnh huyền – góc nhọn và cạnh huyền – cạnh góc vuông.'], ['Chứng minh được hai tam giác vuông bằng nhau.'], ['Vận dụng chứng minh đoạn thẳng bằng nhau trong hình vẽ.']),
          u('m7-b16', 'Bài 16. Tam giác cân. Đường trung trực của đoạn thẳng', ['Nhận biết được định nghĩa, tính chất tam giác cân, tam giác đều và đường trung trực.'], ['Tính được số đo góc ở đáy/đỉnh của tam giác cân; chứng minh tam giác cân.'], ['Vận dụng tính chất đường trung trực giải bài toán thực tế.'])
        ]
      },
      {
        id: 'm7-c5', name: 'Chương V. Thu thập và biểu diễn dữ liệu', semester: 'hk1',
        units: [
          u('m7-b17', 'Bài 17. Thu thập và phân loại dữ liệu', ['Nhận biết được tính đại diện của mẫu và các phương pháp thu thập dữ liệu.'], ['Phân loại dữ liệu hợp lí và kiểm tra độ tin cậy của dữ liệu.'], ['Đánh giá tính đại diện trong khảo sát thực tế.']),
          u('m7-b18', 'Bài 18. Biểu đồ hình quạt tròn', ['Đọc và mô tả được dữ liệu trên biểu đồ hình quạt tròn.'], ['Tính được giá trị tương ứng từ tỉ lệ phần trăm trên hình quạt tròn.'], ['Phân tích, so sánh tỉ trọng các thành phần trên biểu đồ.']),
          u('m7-b19', 'Bài 19. Biểu đồ đoạn thẳng', ['Đọc và nhận biết xu hướng tăng/giảm trên biểu đồ đoạn thẳng.'], ['Tính toán mức tăng trưởng/chênh lệch giữa các mốc thời gian.'], ['Dự báo xu hướng từ chuỗi số liệu thực tiễn.'])
        ]
      },
      {
        id: 'm7-c6', name: 'Chương VI. Tỉ lệ thức và đại lượng tỉ lệ', semester: 'hk2',
        units: [
          u('m7-b20', 'Bài 20. Tỉ lệ thức', ['Nhận biết được tỉ lệ thức a/b = c/d và tính chất tích chéo.'], ['Tìm được số hạng chưa biết trong tỉ lệ thức và lập tỉ lệ thức từ đẳng thức tích.'], ['Vận dụng tỉ lệ thức quy đổi tỉ lệ bản đồ, pha chế.']),
          u('m7-b21', 'Bài 21. Tính chất của dãy tỉ số bằng nhau', ['Nhận biết được tính chất của dãy tỉ số bằng nhau.'], ['Tìm được các đại lượng x, y, z dựa vào dãy tỉ số bằng nhau.'], ['Giải quyết bài toán thực tiễn chia phần theo tỉ lệ cho trước.']),
          u('m7-b22', 'Bài 22. Đại lượng tỉ lệ thuận', ['Nhận biết được hai đại lượng tỉ lệ thuận và hệ số tỉ lệ.'], ['Tìm được hệ số tỉ lệ và công thức liên hệ giữa hai đại lượng tỉ lệ thuận.'], ['Giải bài toán thực tiễn về khối lượng, quãng đường, năng suất tỉ lệ thuận.']),
          u('m7-b23', 'Bài 23. Đại lượng tỉ lệ nghịch', ['Nhận biết được hai đại lượng tỉ lệ nghịch và tính chất tích không đổi.'], ['Xác định được hệ số tỉ lệ và giá trị tương ứng khi tỉ lệ nghịch.'], ['Giải bài toán thực tiễn về số công nhân và thời gian hoàn thành, bánh răng.'])
        ]
      },
      {
        id: 'm7-c7', name: 'Chương VII. Biểu thức đại số và đa thức một biến', semester: 'hk2',
        units: [
          u('m7-b24', 'Bài 24. Biểu thức đại số', ['Nhận biết được biểu thức số và biểu thức đại số.'], ['Tính được giá trị của biểu thức đại số khi biết giá trị biến.'], ['Viết biểu thức đại số biểu thị đại lượng thực tế.']),
          u('m7-b25', 'Bài 25. Đa thức một biến', ['Nhận biết được đơn thức, đa thức một biến, bậc, hệ số cao nhất, hệ số tự do, nghiệm.'], ['Thu gọn và sắp xếp đa thức một biến; kiểm tra nghiệm của đa thức.'], ['Tìm nghiệm của đa thức bậc nhất.']),
          u('m7-b26', 'Bài 26. Phép cộng và phép trừ đa thức một biến', ['Nhận biết được cách cộng, trừ hai đa thức một biến theo hàng ngang hoặc cột dọc.'], ['Thực hiện được phép cộng và phép trừ hai đa thức một biến.'], ['Tìm đa thức chưa biết trong đẳng thức cộng trừ đa thức.']),
          u('m7-b27', 'Bài 27. Phép nhân đa thức một biến', ['Nhận biết được quy tắc nhân đơn thức với đa thức và đa thức với đa thức.'], ['Thực hiện được phép nhân đa thức một biến và rút gọn.'], ['Vận dụng phép nhân đa thức chứng minh giá trị không phụ thuộc biến.']),
          u('m7-b28', 'Bài 28. Phép chia đa thức một biến', ['Nhận biết được phép chia hết và phép chia có dư hai đa thức một biến.'], ['Thực hiện được phép chia đa thức một biến.'], ['Tìm tham số để đa thức chia hết cho đa thức bậc nhất.'])
        ]
      },
      {
        id: 'm7-c8', name: 'Chương VIII. Làm quen với biến cố và xác suất', semester: 'hk2',
        units: [
          u('m7-b29', 'Bài 29. Làm quen với biến cố', ['Nhận biết được biến cố chắc chắn, biến cố không thể, biến cố ngẫu nhiên.'], ['Phân loại được các biến cố trong trò chơi, thí nghiệm thực tế.'], ['Đặt được ví dụ các loại biến cố trong đời sống.']),
          u('m7-b30', 'Bài 30. Làm quen với xác suất của biến cố', ['Nhận biết được ý nghĩa xác suất của biến cố (nằm từ 0 đến 1).'], ['Tính được xác suất của biến cố đồng khả năng khi gieo xúc xắc, rút thẻ.'], ['So sánh khả năng xảy ra của các biến cố.'])
        ]
      },
      {
        id: 'm7-c9', name: 'Chương IX. Quan hệ giữa các yếu tố trong tam giác', semester: 'hk2',
        units: [
          u('m7-b31', 'Bài 31. Quan hệ giữa góc và cạnh đối diện trong một tam giác', ['Nhận biết được định lí quan hệ giữa góc và cạnh đối diện.'], ['So sánh được các cạnh hoặc các góc của tam giác.'], ['Vận dụng sắp xếp cạnh, góc trong bài toán hình học.']),
          u('m7-b32', 'Bài 32. Quan hệ giữa đường vuông góc và đường xiên', ['Nhận biết được đường vuông góc, đường xiên và so sánh độ dài.'], ['So sánh độ dài đường vuông góc và đường xiên từ điểm đến đường thẳng.'], ['Giải thích khoảng cách ngắn nhất trong thực tế.']),
          u('m7-b33', 'Bài 33. Quan hệ giữa ba cạnh của một tam giác', ['Nhận biết được bất đẳng thức tam giác.'], ['Kiểm tra được bộ ba độ dài có lập thành tam giác hay không.'], ['Tìm giới hạn độ dài cạnh thứ ba của tam giác.']),
          u('m7-b34', 'Bài 34. Sự đồng quy của ba đường trung tuyến, ba đường phân giác', ['Nhận biết được trọng tâm và giao điểm ba đường phân giác của tam giác.'], ['Tính được độ dài đoạn thẳng nhờ tỉ số trọng tâm 2/3.'], ['Chứng minh tính chất đồng quy và cách đều ba cạnh.']),
          u('m7-b35', 'Bài 35. Sự đồng quy của ba đường trung trực, ba đường cao', ['Nhận biết được tâm đường tròn ngoại tiếp và trực tâm của tam giác.'], ['Xác định được trực tâm và giao điểm ba đường trung trực trên hình.'], ['Giải bài toán tìm điểm cách đều ba đỉnh tam giác trong thực tế.'])
        ]
      },
      {
        id: 'm7-c10', name: 'Chương X. Một số hình khối trong thực tiễn', semester: 'hk2',
        units: [
          u('m7-b36', 'Bài 36. Hình hộp chữ nhật và hình lập phương', ['Nhận biết được số mặt, đỉnh, cạnh, công thức diện tích xung quanh và thể tích.'], ['Tính được diện tích xung quanh và thể tích hình hộp chữ nhật, lập phương.'], ['Giải bài toán thực tiễn sơn tường, tính thể tích bể nước.']),
          u('m7-b37', 'Bài 37. Hình lăng trụ đứng tam giác và hình lăng trụ đứng tứ giác', ['Nhận biết được đáy, mặt bên, chiều cao của lăng trụ đứng tam giác, tứ giác.'], ['Tính được diện tích xung quanh và thể tích hình lăng trụ đứng.'], ['Giải bài toán thực tiễn tính thể tích lều trại, khối bê tông.'])
        ]
      }
    ],

    8: [
      {
        id: 'm8-c1', name: 'Chương I. Đa thức', semester: 'hk1',
        units: [
          u('m8-b1', 'Bài 1. Đơn thức', ['Nhận biết được đơn thức, đơn thức thu gọn, bậc và đơn thức đồng dạng.'], ['Thu gọn đơn thức và cộng, trừ hai đơn thức đồng dạng.'], ['Tính giá trị biểu thức đơn thức.']),
          u('m8-b2', 'Bài 2. Đa thức', ['Nhận biết được đa thức nhiều biến, hạng tử và bậc của đa thức.'], ['Thu gọn đa thức nhiều biến và tính giá trị đa thức.'], ['Biểu diễn diện tích, chu vi hình phức hợp bằng đa thức.']),
          u('m8-b3', 'Bài 3. Phép cộng và phép trừ đa thức', ['Nhận biết được quy tắc cộng, trừ đa thức nhiều biến.'], ['Thực hiện được phép cộng và phép trừ hai đa thức nhiều biến.'], ['Tìm đa thức thỏa mãn đẳng thức cho trước.']),
          u('m8-b4', 'Bài 4. Phép nhân đa thức', ['Nhận biết được quy tắc nhân hai đơn thức, đơn thức với đa thức, đa thức với đa thức.'], ['Thực hiện được phép nhân đa thức và rút gọn biểu thức.'], ['Vận dụng phép nhân đa thức vào bài toán hình học, thực tế.']),
          u('m8-b5', 'Bài 5. Phép chia đa thức cho đơn thức', ['Nhận biết được điều kiện chia hết và quy tắc chia đa thức cho đơn thức.'], ['Thực hiện được phép chia đơn thức cho đơn thức và đa thức cho đơn thức.'], ['Rút gọn biểu thức đại số tổng hợp.'])
        ]
      },
      {
        id: 'm8-c2', name: 'Chương II. Hằng đẳng thức đáng nhớ và ứng dụng', semester: 'hk1',
        units: [
          u('m8-b6', 'Bài 6. Hiệu hai bình phương. Bình phương của một tổng hay một hiệu', ['Nhận biết được ba hằng đẳng thức: a²-b², (a+b)², (a-b)².'], ['Khai triển và viết gọn biểu thức theo hằng đẳng thức.'], ['Vận dụng hằng đẳng thức tính nhanh và tìm GTNN/GTLN đơn giản.']),
          u('m8-b7', 'Bài 7. Lập phương của một tổng. Lập phương của một hiệu', ['Nhận biết được hằng đẳng thức (a+b)³ và (a-b)³.'], ['Khai triển và thu gọn biểu thức lập phương.'], ['Tính giá trị biểu thức hợp lí nhờ hằng đẳng thức lập phương.']),
          u('m8-b8', 'Bài 8. Tổng và hiệu hai lập phương', ['Nhận biết được hằng đẳng thức a³+b³ và a³-b³.'], ['Áp dụng hằng đẳng thức tổng, hiệu hai lập phương rút gọn biểu thức.'], ['Vận dụng chứng minh chia hết hoặc tính giá trị biểu thức.']),
          u('m8-b9', 'Bài 9. Phân tích đa thức thành nhân tử', ['Nhận biết được các phương pháp đặt nhân tử chung, dùng hằng đẳng thức, nhóm hạng tử.'], ['Phân tích được đa thức thành nhân tử bằng phối hợp các phương pháp.'], ['Vận dụng phân tích nhân tử để tìm x và chứng minh chia hết.'])
        ]
      },
      {
        id: 'm8-c3', name: 'Chương III. Tứ giác', semester: 'hk1',
        units: [
          u('m8-b10', 'Bài 10. Tứ giác', ['Nhận biết được tứ giác lồi và định lí tổng các góc của tứ giác bằng 360°.'], ['Tính được số đo góc còn lại của một tứ giác.'], ['Vận dụng tổng góc tứ giác giải bài toán góc nâng cao.']),
          u('m8-b11', 'Bài 11. Hình thang cân', ['Nhận biết được định nghĩa, tính chất và dấu hiệu nhận biết hình thang cân.'], ['Chứng minh được một tứ giác là hình thang cân hoặc tính góc/cạnh.'], ['Giải bài toán thực tế về mặt cắt hình thang cân.']),
          u('m8-b12', 'Bài 12. Hình bình hành', ['Nhận biết được tính chất và 5 dấu hiệu nhận biết hình bình hành.'], ['Chứng minh được tứ giác là hình bình hành và suy ra song song/bằng nhau.'], ['Vận dụng hình bình hành chứng minh ba điểm thẳng hàng, đồng quy.']),
          u('m8-b13', 'Bài 13. Hình chữ nhật', ['Nhận biết được tính chất và dấu hiệu nhận biết hình chữ nhật.'], ['Áp dụng tính chất đường trung tuyến ứng với cạnh huyền trong tam giác vuông.'], ['Chứng minh hình chữ nhật và giải bài toán vuông góc.']),
          u('m8-b14', 'Bài 14. Hình thoi và hình vuông', ['Nhận biết được tính chất và dấu hiệu nhận biết hình thoi, hình vuông.'], ['Chứng minh được hình thoi, hình vuông và tính diện tích/đường chéo.'], ['Vận dụng chứng minh hình vuông và tìm điều kiện để hình bình hành thành hình vuông.'])
        ]
      },
      {
        id: 'm8-c4', name: 'Chương IV. Định lí Thalès', semester: 'hk1',
        units: [
          u('m8-b15', 'Bài 15. Định lí Thalès trong tam giác', ['Nhận biết được đoạn thẳng tỉ lệ, định lí Thalès thuận và đảo.'], ['Tính được độ dài đoạn thẳng nhờ định lí Thalès.'], ['Chứng minh song song và đo gián tiếp chiều cao bằng bóng nắng.']),
          u('m8-b16', 'Bài 16. Đường trung bình của tam giác', ['Nhận biết được định nghĩa và tính chất đường trung bình của tam giác.'], ['Tính được độ dài cạnh hoặc đường trung bình của tam giác.'], ['Vận dụng đường trung bình chứng minh hình bình hành hoặc thẳng hàng.']),
          u('m8-b17', 'Bài 17. Tính chất đường phân giác của tam giác', ['Nhận biết được định lí tính chất đường phân giác trong tam giác.'], ['Lập được tỉ số và tính độ dài đoạn thẳng nhờ đường phân giác.'], ['Giải quyết bài toán tỉ số diện tích, độ dài có đường phân giác.'])
        ]
      },
      {
        id: 'm8-c5', name: 'Chương V. Dữ liệu và biểu đồ', semester: 'hk1',
        units: [
          u('m8-b18', 'Bài 18. Thu thập và phân loại dữ liệu', ['Phân biệt được dữ liệu định tính và dữ liệu định lượng (rời rạc, liên tục).'], ['Phân loại được tập dữ liệu theo tiêu chí định tính/định lượng.'], ['Đề xuất phương án thu thập dữ liệu phù hợp.']),
          u('m8-b19', 'Bài 19. Biểu diễn dữ liệu bằng bảng, biểu đồ', ['Nhận biết được loại biểu đồ thích hợp (cột, quạt tròn, đoạn thẳng) cho từng loại dữ liệu.'], ['Chuyển đổi được dữ liệu giữa bảng thống kê và biểu đồ.'], ['Phát hiện sai sót trong biểu diễn biểu đồ.']),
          u('m8-b20', 'Bài 20. Phân tích số liệu thống kê dựa vào biểu đồ', ['Đọc và lấy được các giá trị thống kê trên biểu đồ.'], ['Tính toán tỉ lệ, tốc độ thay đổi từ biểu đồ.'], ['Phát hiện vấn đề thực tiễn và đưa ra nhận xét từ biểu đồ.'])
        ]
      },
      {
        id: 'm8-c6', name: 'Chương VI. Phân thức đại số', semester: 'hk2',
        units: [
          u('m8-b21', 'Bài 21. Phân thức đại số', ['Nhận biết được phân thức đại số, tử thức, mẫu thức và điều kiện xác định.'], ['Tìm được điều kiện xác định và tính giá trị phân thức.'], ['Biểu diễn đại lượng tỉ số thực tế bằng phân thức.']),
          u('m8-b22', 'Bài 22. Tính chất cơ bản của phân thức đại số', ['Nhận biết được tính chất cơ bản của phân thức và quy tắc đổi dấu.'], ['Rút gọn được phân thức và quy đồng mẫu nhiều phân thức.'], ['Vận dụng rút gọn biểu thức phân thức.']),
          u('m8-b23', 'Bài 23. Phép cộng và phép trừ phân thức đại số', ['Nhận biết được quy tắc cộng, trừ phân thức cùng mẫu và khác mẫu.'], ['Thực hiện được phép cộng, trừ phân thức đại số.'], ['Rút gọn biểu thức cộng trừ phân thức tổng hợp.']),
          u('m8-b24', 'Bài 24. Phép nhân và phép chia phân thức đại số', ['Nhận biết được phân thức nghịch đảo và quy tắc nhân, chia phân thức.'], ['Thực hiện được nhân, chia phân thức và rút gọn biểu thức chứa nhiều phép toán.'], ['Giải bài toán tìm giá trị nguyên của x để phân thức nhận giá trị nguyên.'])
        ]
      },
      {
        id: 'm8-c7', name: 'Chương VII. Phương trình bậc nhất và hàm số bậc nhất', semester: 'hk2',
        units: [
          u('m8-b25', 'Bài 25. Phương trình bậc nhất một ẩn', ['Nhận biết được định nghĩa phương trình bậc nhất một ẩn ax + b = 0 (a ≠ 0).'], ['Giải được phương trình bậc nhất một ẩn và phương trình đưa về dạng bậc nhất.'], ['Tìm tham số để phương trình có nghiệm cho trước.']),
          u('m8-b26', 'Bài 26. Giải bài toán bằng cách lập phương trình', ['Nhận biết được các bước giải bài toán bằng cách lập phương trình.'], ['Lập được phương trình biểu diễn mối quan hệ chuyển động, năng suất, phần trăm.'], ['Giải hoàn chỉnh bài toán thực tiễn bằng cách lập phương trình.']),
          u('m8-b27', 'Bài 27. Khái niệm hàm số và đồ thị của hàm số', ['Nhận biết được khái niệm hàm số và hệ trục tọa độ Oxy.'], ['Xác định được tọa độ điểm trên Oxy và tính giá trị hàm số y = f(x).'], ['Đọc thông tin thực tế từ đồ thị hàm số cho trước.']),
          u('m8-b28', 'Bài 28. Hàm số bậc nhất và đồ thị của hàm số bậc nhất', ['Nhận biết được hàm số bậc nhất y = ax + b (a ≠ 0) và dạng đồ thị đường thẳng.'], ['Vẽ được đồ thị hàm số bậc nhất và tìm giao điểm với hai trục tọa độ.'], ['Mô tả chi phí, cước phí, quãng đường thực tế bằng hàm số bậc nhất.']),
          u('m8-b29', 'Bài 29. Hệ số góc của đường thẳng', ['Nhận biết được hệ số góc a của đường thẳng y = ax + b và điều kiện song song, cắt nhau.'], ['Xác định được hệ số góc và viết phương trình đường thẳng song song đường thẳng cho trước.'], ['Tìm tọa độ giao điểm hai đường thẳng và giải bài toán đồ thị.'])
        ]
      },
      {
        id: 'm8-c8', name: 'Chương VIII. Mở đầu về tính xác suất của biến cố', semester: 'hk2',
        units: [
          u('m8-b30', 'Bài 30. Kết quả có thể và kết quả thuận lợi', ['Nhận biết được kết quả có thể và kết quả thuận lợi của biến cố.'], ['Liệt kê và đếm được số kết quả thuận lợi cho biến cố.'], ['Phân tích phép thử rút thẻ, chọn ngẫu nhiên thực tế.']),
          u('m8-b31', 'Bài 31. Cách tính xác suất của biến cố bằng tỉ số', ['Nhận biết được công thức P(A) = n(A)/n(Ω) trong mô hình đồng khả năng.'], ['Tính được xác suất lí thuyết của biến cố ngẫu nhiên.'], ['Giải quyết bài toán xác suất kết hợp số học.']),
          u('m8-b32', 'Bài 32. Mối liên hệ giữa xác suất thực nghiệm với xác suất và ứng dụng', ['Nhận biết được khi số lần thử lớn, xác suất thực nghiệm xấp xỉ xác suất lí thuyết.'], ['Ước lượng số phần tử đặc trưng trong tổng thể nhờ xác suất thực nghiệm.'], ['Ứng dụng ước lượng số lượng cá thể trong bài toán thực tế.'])
        ]
      },
      {
        id: 'm8-c9', name: 'Chương IX. Tam giác đồng dạng', semester: 'hk2',
        units: [
          u('m8-b33', 'Bài 33. Hai tam giác đồng dạng', ['Nhận biết được định nghĩa hai tam giác đồng dạng và tỉ số đồng dạng k.'], ['Viết đúng kí hiệu đồng dạng và tính độ dài cạnh tương ứng nhờ tỉ số đồng dạng.'], ['Chứng minh hệ thức cạnh nhờ tam giác đồng dạng.']),
          u('m8-b34', 'Bài 34. Ba trường hợp đồng dạng của hai tam giác', ['Nhận biết được ba trường hợp đồng dạng c.c.c, c.g.c, g.g.'], ['Chứng minh được hai tam giác đồng dạng và tính đoạn thẳng.'], ['Vận dụng chứng minh đẳng thức tích AB·CD = EF·GH.']),
          u('m8-b35', 'Bài 35. Định lí Pythagore và ứng dụng', ['Phát biểu được định lí Pythagore thuận và đảo.'], ['Tính được độ dài cạnh tam giác vuông và nhận biết tam giác vuông theo Pythagore đảo.'], ['Giải bài toán đo khoảng cách, độ cao thang, đường chéo thực tiễn.']),
          u('m8-b36', 'Bài 36. Các trường hợp đồng dạng của hai tam giác vuông', ['Nhận biết được các trường hợp đồng dạng của hai tam giác vuông.'], ['Chứng minh được hai tam giác vuông đồng dạng (kể cả cạnh huyền – cạnh góc vuông).'], ['Ứng dụng đo chiều cao cột cờ, tòa nhà bằng gương phẳng hoặc giác kế.']),
          u('m8-b37', 'Bài 37. Hình đồng dạng', ['Nhận biết được hai hình đồng dạng phối cảnh và hình đồng dạng.'], ['Xác định được tâm phối cảnh và tỉ số đồng dạng đơn giản.'], ['Ứng dụng phóng to/thu nhỏ bản vẽ thực tế.'])
        ]
      },
      {
        id: 'm8-c10', name: 'Chương X. Một số hình khối trong thực tiễn', semester: 'hk2',
        units: [
          u('m8-b38', 'Bài 38. Hình chóp tam giác đều', ['Nhận biết được đáy, mặt bên, trung đoạn, đường cao của hình chóp tam giác đều.'], ['Tính được diện tích xung quanh và thể tích hình chóp tam giác đều.'], ['Giải bài toán thực tế về hộp quà, khối chóp tam giác đều.']),
          u('m8-b39', 'Bài 39. Hình chóp tứ giác đều', ['Nhận biết được hình chóp tứ giác đều và các yếu tố cơ bản.'], ['Tính được diện tích xung quanh và thể tích hình chóp tứ giác đều.'], ['Giải bài toán tính diện tích vải lều trại, thể tích mô hình kim tự tháp.'])
        ]
      }
    ],

    9: [
      {
        id: 'm9-c1', name: 'Chương I. Phương trình và hệ hai phương trình bậc nhất hai ẩn', semester: 'hk1',
        units: [
          u('m9-b1', 'Bài 1. Khái niệm phương trình và hệ hai phương trình bậc nhất hai ẩn', ['Nhận biết được phương trình bậc nhất hai ẩn ax + by = c và nghiệm của hệ phương trình.'], ['Kiểm tra được cặp số là nghiệm và biểu diễn hình học tập nghiệm trên Oxy.'], ['Tìm hệ số của phương trình đi qua hai điểm cho trước.']),
          u('m9-b2', 'Bài 2. Giải hệ hai phương trình bậc nhất hai ẩn', ['Nhận biết được phương pháp thế và phương pháp cộng đại số.'], ['Giải thành thạo hệ hai phương trình bậc nhất hai ẩn.'], ['Giải hệ phương trình bằng đặt ẩn phụ hoặc chứa tham số đơn giản.']),
          u('m9-b3', 'Bài 3. Giải bài toán bằng cách lập hệ phương trình', ['Nhận biết được các bước lập hệ phương trình từ bài toán có lời văn.'], ['Thiết lập được hệ phương trình từ giả thiết chuyển động, năng suất, hình học.'], ['Giải quyết hoàn chỉnh bài toán thực tiễn bằng cách lập hệ phương trình.'])
        ]
      },
      {
        id: 'm9-c2', name: 'Chương II. Phương trình và bất phương trình bậc nhất một ẩn', semester: 'hk1',
        units: [
          u('m9-b4', 'Bài 4. Phương trình quy về phương trình bậc nhất một ẩn', ['Nhận biết được phương trình tích và điều kiện xác định của phương trình chứa ẩn ở mẫu.'], ['Giải được phương trình tích và phương trình chứa ẩn ở mẫu quy về bậc nhất.'], ['Giải bài toán thực tiễn đưa về phương trình chứa ẩn ở mẫu.']),
          u('m9-b5', 'Bài 5. Bất đẳng thức và tính chất', ['Nhận biết được bất đẳng thức và tính chất liên hệ giữa thứ tự và phép cộng, phép nhân.'], ['So sánh được hai biểu thức dựa vào tính chất bất đẳng thức.'], ['Vận dụng chứng minh bất đẳng thức cơ bản.']),
          u('m9-b6', 'Bài 6. Bất phương trình bậc nhất một ẩn', ['Nhận biết được bất phương trình bậc nhất một ẩn ax + b > 0 (a ≠ 0).'], ['Giải được bất phương trình bậc nhất một ẩn.'], ['Vận dụng bất phương trình giải bài toán chi tiêu, định mức tối thiểu/tối đa.'])
        ]
      },
      {
        id: 'm9-c3', name: 'Chương III. Căn bậc hai và căn bậc ba', semester: 'hk1',
        units: [
          u('m9-b7', 'Bài 7. Căn bậc hai và căn thức bậc hai', ['Nhận biết được căn bậc hai của số không âm và điều kiện xác định của √A.'], ['Tìm được điều kiện xác định và tính giá trị biểu thức √(A²) = |A|.'], ['Vận dụng công thức căn bậc hai giải bài toán vật lí, hình học.']),
          u('m9-b8', 'Bài 8. Khai căn bậc hai với phép nhân và phép chia', ['Nhận biết được quy tắc khai phương một tích và một thương.'], ['Thực hiện được phép nhân, chia các căn thức bậc hai.'], ['Rút gọn biểu thức số và giải phương trình chứa căn đơn giản.']),
          u('m9-b9', 'Bài 9. Biến đổi đơn giản và rút gọn biểu thức chứa căn thức bậc hai', ['Nhận biết được phép đưa thừa số ra/vào dấu căn và trục căn thức ở mẫu.'], ['Rút gọn được biểu thức chứa căn thức bậc hai bằng trục căn thức, quy đồng.'], ['Giải bài toán tìm x nguyên hoặc GTLN/GTNN trên biểu thức rút gọn.']),
          u('m9-b10', 'Bài 10. Căn bậc ba và căn thức bậc ba', ['Nhận biết được định nghĩa và tính chất căn bậc ba.'], ['Tính được căn bậc ba của số lập phương và rút gọn biểu thức chứa căn bậc ba.'], ['Vận dụng công thức thể tích hình lập phương, hình cầu tính cạnh/bán kính.'])
        ]
      },
      {
        id: 'm9-c4', name: 'Chương IV. Hệ thức lượng trong tam giác vuông', semester: 'hk1',
        units: [
          u('m9-b11', 'Bài 11. Tỉ số lượng giác của góc nhọn', ['Nhận biết được định nghĩa sin, cos, tan, cot và bảng tỉ số lượng giác góc 30°, 45°, 60°.'], ['Tính được tỉ số lượng giác của góc nhọn trong tam giác vuông và góc phụ nhau.'], ['Rút gọn biểu thức lượng giác cơ bản.']),
          u('m9-b12', 'Bài 12. Một số hệ thức giữa cạnh, góc trong tam giác vuông và ứng dụng', ['Nhận biết được hệ thức liên hệ cạnh góc vuông, cạnh huyền và tỉ số lượng giác.'], ['Giải được tam giác vuông (tính cạnh và góc chưa biết).'], ['Vận dụng tỉ số lượng giác đo chiều cao tháp, góc nâng, khoảng cách sông.'])
        ]
      },
      {
        id: 'm9-c5', name: 'Chương V. Đường tròn', semester: 'hk1',
        units: [
          u('m9-b13', 'Bài 13. Mở đầu về đường tròn', ['Nhận biết được tính đối xứng tâm, đối xứng trục của đường tròn.'], ['Xác định vị trí tương đối của điểm với đường tròn và tính bán kính.'], ['Chứng minh bốn điểm cùng thuộc một đường tròn.']),
          u('m9-b14', 'Bài 14. Cung và dây của một đường tròn', ['Nhận biết được dây cung, đường kính và liên hệ đường kính vuông góc dây.'], ['Tính được độ dài dây cung, khoảng cách từ tâm đến dây.'], ['So sánh độ dài dây và giải bài toán hình tròn.']),
          u('m9-b15', 'Bài 15. Độ dài của cung tròn. Diện tích hình quạt tròn và hình vành khuyên', ['Nhận biết được công thức độ dài cung tròn, diện tích hình quạt tròn và hình vành khuyên.'], ['Tính được độ dài cung, diện tích quạt tròn, hình vành khuyên từ R và số đo cung.'], ['Giải bài toán thực tiễn về cần gạt nước, đường chạy, đĩa tròn.']),
          u('m9-b16', 'Bài 16. Vị trí tương đối của đường thẳng và đường tròn', ['Nhận biết được ba vị trí tương đối, dấu hiệu tiếp tuyến và tính chất hai tiếp tuyến cắt nhau.'], ['Chứng minh đường thẳng là tiếp tuyến và tính độ dài đoạn tiếp tuyến.'], ['Vận dụng tính chất hai tiếp tuyến cắt nhau giải bài toán tổng hợp.']),
          u('m9-b17', 'Bài 17. Vị trí tương đối của hai đường tròn', ['Nhận biết được vị trí cắt nhau, tiếp xúc nhau, không giao nhau của hai đường tròn.'], ['Xác định được vị trí tương đối dựa vào hệ thức giữa OO\' với R+r và |R-r|.'], ['Giải bài toán thực tế về bánh răng, dây curoa hai đường tròn.'])
        ]
      },
      {
        id: 'm9-c6', name: 'Chương VI. Hàm số y = ax² (a ≠ 0). Phương trình bậc hai một ẩn', semester: 'hk2',
        units: [
          u('m9-b18', 'Bài 18. Hàm số y = ax² (a ≠ 0)', ['Nhận biết được tính chất đồng biến/nghịch biến và dạng đồ thị Parabol của y = ax².'], ['Vẽ được đồ thị Parabol và tìm tọa độ giao điểm với đường thẳng.'], ['Ứng dụng Parabol giải bài toán cổng vòm, cầu treo thực tế.']),
          u('m9-b19', 'Bài 19. Phương trình bậc hai một ẩn', ['Nhận biết được công thức nghiệm và công thức nghiệm thu gọn của PT bậc hai.'], ['Giải thành thạo phương trình bậc hai một ẩn.'], ['Tìm tham số m để PT bậc hai có nghiệm, nghiệm kép hoặc vô nghiệm.']),
          u('m9-b20', 'Bài 20. Định lí Viète và ứng dụng', ['Phát biểu được định lí Viète (x₁ + x₂ = -b/a, x₁·x₂ = c/a) và nhẩm nghiệm.'], ['Tính được giá trị biểu thức đối xứng giữa hai nghiệm; tìm hai số biết tổng và tích.'], ['Tìm tham số m thỏa mãn biểu thức nghiệm cho trước.']),
          u('m9-b21', 'Bài 21. Giải bài toán bằng cách lập phương trình', ['Nhận biết được mô hình lập phương trình bậc hai từ tình huống thực tế.'], ['Thiết lập phương trình bậc hai cho bài toán diện tích, chuyển động, lãi suất.'], ['Giải hoàn chỉnh và đối chiếu điều kiện nghiệm thực tế.'])
        ]
      },
      {
        id: 'm9-c7', name: 'Chương VII. Tần số và tần số tương đối', semester: 'hk2',
        units: [
          u('m9-b22', 'Bài 22. Bảng tần số và biểu đồ tần số', ['Nhận biết được tần số của mỗi giá trị và biểu đồ tần số.'], ['Lập được bảng tần số và đọc số liệu từ biểu đồ tần số.'], ['Nhận xét phân bố giá trị từ bảng tần số.']),
          u('m9-b23', 'Bài 23. Bảng tần số tương đối và biểu đồ tần số tương đối', ['Nhận biết được công thức tần số tương đối (%) và biểu đồ hình quạt tròn.'], ['Tính được tần số tương đối và vẽ/đọc biểu đồ tần số tương đối.'], ['So sánh tỉ lệ cơ cấu giữa hai mẫu dữ liệu.']),
          u('m9-b24', 'Bài 24. Bảng tần số, tần số tương đối ghép nhóm và biểu đồ', ['Nhận biết được nhóm số liệu [a; b), tần số ghép nhóm và biểu đồ cột ghép nhóm.'], ['Lập được bảng tần số, tần số tương đối ghép nhóm từ dữ liệu thô.'], ['Phân tích số liệu ghép nhóm gắn với tình huống thực tiễn.'])
        ]
      },
      {
        id: 'm9-c8', name: 'Chương VIII. Xác suất của biến cố trong mô hình đơn giản', semester: 'hk2',
        units: [
          u('m9-b25', 'Bài 25. Phép thử ngẫu nhiên và không gian mẫu', ['Nhận biết được phép thử ngẫu nhiên và không gian mẫu Ω.'], ['Mô tả được không gian mẫu bằng liệt kê hoặc bảng/sơ đồ cây.'], ['Xác định số phần tử không gian mẫu trong phép thử 2 bước.']),
          u('m9-b26', 'Bài 26. Xác suất của biến cố liên quan tới phép thử', ['Nhận biết được công thức tính xác suất biến cố trên không gian mẫu đồng khả năng.'], ['Tính được xác suất của biến cố khi tung 2 đồng xu, 2 xúc xắc, rút 2 thẻ.'], ['Giải quyết bài toán xác suất tổng hợp.'])
        ]
      },
      {
        id: 'm9-c9', name: 'Chương IX. Đường tròn ngoại tiếp, nội tiếp. Đa giác đều', semester: 'hk2',
        units: [
          u('m9-b27', 'Bài 27. Góc nội tiếp', ['Nhận biết được định nghĩa góc nội tiếp và định lí số đo góc nội tiếp.'], ['Tính được số đo góc nội tiếp, góc ở tâm và chứng minh tam giác đồng dạng.'], ['Vận dụng tính chất góc nội tiếp giải bài toán chứng minh hình tròn.']),
          u('m9-b28', 'Bài 28. Đường tròn ngoại tiếp và đường tròn nội tiếp của một tam giác', ['Nhận biết được tâm đường tròn ngoại tiếp, nội tiếp tam giác và công thức bán kính đặc biệt.'], ['Tính được bán kính đường tròn ngoại tiếp/nội tiếp tam giác vuông, tam giác đều.'], ['Giải bài toán liên hệ tiếp xúc trong thực tiễn.']),
          u('m9-b29', 'Bài 29. Tứ giác nội tiếp', ['Nhận biết được khái niệm và dấu hiệu nhận biết tứ giác nội tiếp (tổng hai góc đối = 180°).'], ['Chứng minh được tứ giác nội tiếp đường tròn và tính góc.'], ['Vận dụng tứ giác nội tiếp chứng minh thẳng hàng, đồng quy, vuông góc.']),
          u('m9-b30', 'Bài 30. Đa giác đều', ['Nhận biết được đa giác đều và phép quay giữ nguyên đa giác đều.'], ['Tính được số đo góc của đa giác đều n cạnh.'], ['Nhận diện ứng dụng đa giác đều trong hoa văn, kiến trúc.'])
        ]
      },
      {
        id: 'm9-c10', name: 'Chương X. Một số hình khối trong thực tiễn', semester: 'hk2',
        units: [
          u('m9-b31', 'Bài 31. Hình trụ và hình nón', ['Nhận biết được bán kính đáy, chiều cao, đường sinh và công thức Sxq, V hình trụ, hình nón.'], ['Tính được diện tích xung quanh, diện tích toàn phần và thể tích hình trụ, hình nón.'], ['Giải bài toán thực tiễn tính lượng tôn, thể tích bồn nước, nón lá.']),
          u('m9-b32', 'Bài 32. Hình cầu', ['Nhận biết được tâm, bán kính và công thức diện tích mặt cầu, thể tích hình cầu.'], ['Tính được diện tích mặt cầu và thể tích hình cầu từ bán kính/đường kính.'], ['Giải bài toán thực tiễn về quả bóng, bồn chứa kết hợp trụ và bán cầu.'])
        ]
      }
    ],

    10: [
      {
        id: 'm10-c1', name: 'Chương I. Mệnh đề và Tập hợp', semester: 'hk1',
        units: [
          u('m10-b1', 'Bài 1. Mệnh đề',
            ['Nhận biết được mệnh đề toán học, mệnh đề chứa biến và phủ định mệnh đề chứa kí hiệu ∀, ∃.'],
            ['Xác định được tính đúng sai của mệnh đề kéo theo, mệnh đề đảo, mệnh đề tương đương.'],
            ['Sử dụng thuật ngữ điều kiện cần, điều kiện đủ để diễn đạt định lí toán học.']
          ),
          u('m10-b2', 'Bài 2. Tập hợp và các phép toán trên tập hợp',
            ['Nhận biết được khái niệm tập hợp, tập con, hai tập hợp bằng nhau và các khoảng, đoạn trên R.'],
            ['Thực hiện được các phép toán giao, hợp, hiệu của hai tập hợp và phần bù.'],
            ['Vận dụng phép toán tập hợp và biểu đồ Ven giải quyết bài toán đếm trong thực tiễn.']
          )
        ]
      },
      {
        id: 'm10-c2', name: 'Chương II. Bất phương trình và hệ bất phương trình bậc nhất hai ẩn', semester: 'hk1',
        units: [
          u('m10-b3', 'Bài 3. Bất phương trình bậc nhất hai ẩn',
            ['Nhận biết được bất phương trình bậc nhất hai ẩn và một cặp số là nghiệm của bất phương trình.'],
            ['Biểu diễn được miền nghiệm của bất phương trình bậc nhất hai ẩn trên mặt phẳng tọa độ.'],
            ['Vận dụng bất phương trình bậc nhất hai ẩn mô tả tình huống thực tế.']
          ),
          u('m10-b4', 'Bài 4. Hệ bất phương trình bậc nhất hai ẩn',
            ['Nhận biết được hệ bất phương trình bậc nhất hai ẩn và miền nghiệm là miền đa giác.'],
            ['Xác định được miền nghiệm và các đỉnh miền nghiệm của hệ bất phương trình bậc nhất hai ẩn.'],
            ['Vận dụng hệ bất phương trình bậc nhất hai ẩn giải bài toán tối ưu (tìm GTLN/GTNN lợi nhuận, chi phí) trong thực tiễn.']
          )
        ]
      },
      {
        id: 'm10-c3', name: 'Chương III. Hệ thức lượng trong tam giác', semester: 'hk1',
        units: [
          u('m10-b5', 'Bài 5. Giá trị lượng giác của một góc từ 0° đến 180°',
            ['Nhận biết được định nghĩa giá trị lượng giác của góc 0° đến 180° và góc bù nhau, phụ nhau.'],
            ['Tính được giá trị lượng giác còn lại khi biết một giá trị lượng giác của góc.'],
            ['Rút gọn biểu thức lượng giác đơn giản.']
          ),
          u('m10-b6', 'Bài 6. Hệ thức lượng trong tam giác',
            ['Nhận biết được định lí côsin, định lí sin và các công thức tính diện tích tam giác.'],
            ['Tính được cạnh, góc, diện tích tam giác, bán kính R, r khi giải tam giác cơ bản.'],
            ['Vận dụng hệ thức lượng trong tam giác giải quyết các bài toán đo đạc chiều cao, khoảng cách thực tiễn.']
          )
        ]
      },
      {
        id: 'm10-c4', name: 'Chương IV. Vectơ', semester: 'hk1',
        units: [
          u('m10-b7', 'Bài 7. Các khái niệm mở đầu',
            ['Nhận biết được khái niệm vectơ, độ dài vectơ, hai vectơ cùng phương, cùng hướng, bằng nhau, đối nhau.'],
            ['Chỉ ra được các vectơ bằng nhau, cùng hướng trong các hình học cơ bản.'],
            ['Biểu diễn được đại lượng vật lí (lực, vận tốc) bằng vectơ.']
          ),
          u('m10-b8', 'Bài 8. Tổng và hiệu của hai vectơ',
            ['Nhận biết được quy tắc ba điểm, quy tắc hình bình hành và quy tắc hiệu hai vectơ.'],
            ['Thực hiện được phép cộng, trừ vectơ và tính độ dài tổng/hiệu vectơ.'],
            ['Vận dụng tổng, hiệu vectơ giải bài toán hình học và tổng hợp lực thực tiễn.']
          ),
          u('m10-b9', 'Bài 9. Tích của một vectơ với một số',
            ['Nhận biết được tính chất trung điểm đoạn thẳng, trọng tâm tam giác.'],
            ['Phân tích được một vectơ theo hai vectơ không cùng phương trong trường hợp cơ bản.'],
            ['Chứng minh ba điểm thẳng hàng và giải bài toán chia đoạn theo tỉ lệ.']
          ),
          u('m10-b10', 'Bài 10. Vectơ trong mặt phẳng tọa độ',
            ['Nhận biết được tọa độ điểm, tọa độ vectơ trên mặt phẳng Oxy.'],
            ['Thực hiện được phép cộng, trừ, nhân số với vectơ bằng tọa độ; tìm tọa độ trung điểm, trọng tâm.'],
            ['Vận dụng tọa độ vectơ tìm điểm thỏa mãn điều kiện hình học.']
          ),
          u('m10-b11', 'Bài 11. Tích vô hướng của hai vectơ',
            ['Nhận biết được định nghĩa góc giữa hai vectơ và công thức tích vô hướng (hình học & tọa độ).'],
            ['Tính được tích vô hướng của hai vectơ, góc giữa hai vectơ, độ dài vectơ.'],
            ['Vận dụng tích vô hướng chứng minh vuông góc và tính công cơ học.']
          )
        ]
      },
      {
        id: 'm10-c5', name: 'Chương V. Các số đặc trưng của mẫu số liệu không ghép nhóm', semester: 'hk1',
        units: [
          u('m10-b12', 'Bài 12. Số gần đúng và sai số',
            ['Nhận biết được số gần đúng, sai số tuyệt đối và sai số tương đối.'],
            ['Xác định được số quy tròn của số gần đúng với độ chính xác cho trước.'],
            ['Vận dụng sai số và quy tròn trong đo đạc thực nghiệm.']
          ),
          u('m10-b13', 'Bài 13. Các số đặc trưng đo xu thế trung tâm',
            ['Nhận biết được số trung bình, trung vị, tứ phân vị và mốt của mẫu số liệu.'],
            ['Tính được số trung bình, trung vị, tứ phân vị và mốt của mẫu số liệu không ghép nhóm.'],
            ['Lựa chọn số đặc trưng xu thế trung tâm phù hợp cho tình huống thực tiễn.']
          ),
          u('m10-b14', 'Bài 14. Các số đặc trưng đo độ phân tán',
            ['Nhận biết được khoảng biến thiên, khoảng tứ phân vị, phương sai và độ lệch chuẩn.'],
            ['Tính được khoảng biến thiên, khoảng tứ phân vị, phương sai, độ lệch chuẩn và phát hiện giá trị ngoại lệ.'],
            ['So sánh độ đồng đều, phân tán của hai mẫu số liệu thực tiễn.']
          )
        ]
      },
      {
        id: 'm10-c6', name: 'Chương VI. Hàm số, đồ thị và ứng dụng', semester: 'hk2',
        units: [
          u('m10-b15', 'Bài 15. Hàm số',
            ['Nhận biết được tập xác định, tập giá trị, khoảng đồng biến/nghịch biến từ đồ thị.'],
            ['Tìm được tập xác định của hàm số căn thức, phân thức đơn giản.'],
            ['Đọc và thiết lập mô hình hàm số bậc nhất từng khúc trong thực tế.']
          ),
          u('m10-b16', 'Bài 16. Hàm số bậc hai',
            ['Nhận biết được dạng hàm số bậc hai y = ax² + bx + c (a ≠ 0).'],
            ['Xác định được tọa độ đỉnh, trục đối xứng, bảng biến thiên và vẽ đồ thị Parabol.'],
            ['Vận dụng hàm số bậc hai giải bài toán cực trị thực tế (cổng parabol, tầm ném, doanh thu).']
          ),
          u('m10-b17', 'Bài 17. Dấu của tam thức bậc hai',
            ['Nhận biết được dấu của tam thức bậc hai dựa vào Δ và hệ số a.'],
            ['Giải được bất phương trình bậc hai một ẩn.'],
            ['Vận dụng dấu tam thức bậc hai tìm điều kiện tham số m hoặc bài toán thực tế.']
          ),
          u('m10-b18', 'Bài 18. Phương trình quy về phương trình bậc hai',
            ['Nhận biết được dạng phương trình chứa căn √(ax²+bx+c) = √(dx²+ex+f) và √(ax²+bx+c) = dx+e.'],
            ['Giải được phương trình chứa căn quy về phương trình bậc hai bằng phép bình phương thử lại.'],
            ['Vận dụng giải bài toán khoảng cách, thời gian đưa về phương trình chứa căn.']
          )
        ]
      },
      {
        id: 'm10-c7', name: 'Chương VII. Phương pháp tọa độ trong mặt phẳng', semester: 'hk2',
        units: [
          u('m10-b19', 'Bài 19. Phương trình đường thẳng',
            ['Nhận biết được vectơ pháp tuyến, vectơ chỉ phương, PT tổng quát và PT tham số đường thẳng.'],
            ['Viết được phương trình đường thẳng đi qua điểm, song song hoặc vuông góc đường thẳng khác.'],
            ['Vận dụng phương trình đường thẳng giải bài toán định vị, quỹ đạo chuyển động thẳng.']
          ),
          u('m10-b20', 'Bài 20. Vị trí tương đối giữa hai đường thẳng. Góc và khoảng cách',
            ['Nhận biết được vị trí tương đối giữa hai đường thẳng và công thức góc, khoảng cách từ điểm đến đường thẳng.'],
            ['Tính được góc giữa hai đường thẳng và khoảng cách từ một điểm đến đường thẳng.'],
            ['Giải bài toán thực tiễn về khoảng cách ngắn nhất từ vị trí đến tuyến đường.']
          ),
          u('m10-b21', 'Bài 21. Đường tròn trong mặt phẳng tọa độ',
            ['Nhận biết được phương trình đường tròn, xác định tâm và bán kính.'],
            ['Lập được phương trình đường tròn và phương trình tiếp tuyến đường tròn tại một điểm.'],
            ['Giải bài toán thực tiễn về vùng phủ sóng, bánh xe trong Oxy.']
          ),
          u('m10-b22', 'Bài 22. Ba đường conic',
            ['Nhận biết được phương trình chính tắc của Elip, Hypebol và Parabol.'],
            ['Xác định được tiêu điểm, đỉnh, độ dài trục lớn/trục nhỏ của Elip, Hypebol, Parabol.'],
            ['Vận dụng tính chất đường conic giải bài toán quỹ đạo, gương phản xạ thực tiễn.']
          )
        ]
      },
      {
        id: 'm10-c8', name: 'Chương VIII. Đại số tổ hợp', semester: 'hk2',
        units: [
          u('m10-b23', 'Bài 23. Quy tắc đếm',
            ['Nhận biết được quy tắc cộng, quy tắc nhân và sơ đồ cây.'],
            ['Tính được số cách thực hiện công việc bằng quy tắc cộng và quy tắc nhân.'],
            ['Giải bài toán lập số tự nhiên, chọn phương án phối hợp nhiều bước.']
          ),
          u('m10-b24', 'Bài 24. Hoán vị, chỉnh hợp và tổ hợp',
            ['Nhận biết được công thức tính P_n, A_n^k, C_n^k.'],
            ['Phân biệt và tính được số hoán vị, chỉnh hợp, tổ hợp trong tình huống cơ bản.'],
            ['Giải quyết bài toán đếm tổng hợp chọn ban cán sự, xếp chỗ, chia nhóm.']
          ),
          u('m10-b25', 'Bài 25. Nhị thức Newton',
            ['Nhận biết được công thức khai triển nhị thức Newton (a + b)^n với n = 4, 5.'],
            ['Tìm được hệ số của số hạng chứa x^k trong khai triển bậc 4 hoặc 5.'],
            ['Ứng dụng nhị thức Newton tính tổng tổ hợp hoặc xấp xỉ đơn giản.']
          )
        ]
      },
      {
        id: 'm10-c9', name: 'Chương IX. Tính xác suất theo định nghĩa cổ điển', semester: 'hk2',
        units: [
          u('m10-b26', 'Bài 26. Biến cố và định nghĩa cổ điển của xác suất',
            ['Nhận biết được không gian mẫu, biến cố và biến cố đối.'],
            ['Mô tả được không gian mẫu và tính xác suất bằng định nghĩa cổ điển.'],
            ['Giải quyết bài toán xác suất đơn giản.']
          ),
          u('m10-b27', 'Bài 27. Thực hành tính xác suất theo định nghĩa cổ điển',
            ['Nhận biết được công thức P(Ā) = 1 - P(A).'],
            ['Tính được xác suất bằng cách phối hợp quy tắc đếm, tổ hợp.'],
            ['Sử dụng phương pháp biến cố đối giải bài toán xác suất nhiều điều kiện thực tế.']
          )
        ]
      }
    ],

    11: [
      {
        id: 'm11-c1', name: 'Chương I. Hàm số lượng giác và phương trình lượng giác', semester: 'hk1',
        units: [
          u('m11-b1', 'Bài 1. Giá trị lượng giác của góc lượng giác', ['Nhận biết được đơn vị độ, rađian và giá trị lượng giác góc lượng giác.'], ['Chuyển đổi độ – rađian; tính giá trị lượng giác còn lại khi biết một giá trị.'], ['Biểu diễn góc lượng giác trên đường tròn lượng giác.']),
          u('m11-b2', 'Bài 2. Công thức lượng giác', ['Nhận biết được công thức cộng, công thức nhân đôi, biến đổi tích thành tổng và tổng thành tích.'], ['Áp dụng công thức lượng giác tính giá trị và rút gọn biểu thức.'], ['Vận dụng công thức lượng giác chứng minh đẳng thức.']),
          u('m11-b3', 'Bài 3. Hàm số lượng giác', ['Nhận biết được tính chẵn/lẻ, tuần hoàn, tập xác định, tập giá trị của sin, cos, tan, cot.'], ['Tìm được tập xác định và GTLN/GTNN của hàm số lượng giác cơ bản.'], ['Vận dụng hàm số lượng giác mô tả thủy triều, vòng quay thực tế.']),
          u('m11-b4', 'Bài 4. Phương trình lượng giác cơ bản', ['Nhận biết được công thức nghiệm của phương trình sinx=m, cosx=m, tanx=m, cotx=m.'], ['Giải được phương trình lượng giác cơ bản và đưa về cơ bản.'], ['Tìm nghiệm thuộc khoảng [a; b] hoặc ứng dụng thực tế dao động điều hòa.'])
        ]
      },
      {
        id: 'm11-c2', name: 'Chương II. Dãy số. Cấp số cộng và cấp số nhân', semester: 'hk1',
        units: [
          u('m11-b5', 'Bài 5. Dãy số', ['Nhận biết được dãy số hữu hạn/vô hạn, dãy tăng/giảm, dãy bị chặn.'], ['Tìm được các số hạng đầu của dãy số cho bởi công thức tổng quát hoặc truy hồi.'], ['Xét tính tăng giảm, bị chặn của dãy số.']),
          u('m11-b6', 'Bài 6. Cấp số cộng', ['Nhận biết được cấp số cộng, công sai d và công thức số hạng tổng quát.'], ['Tính được u_n, d và tổng S_n của cấp số cộng.'], ['Vận dụng cấp số cộng giải bài toán xếp bậc thang, tăng đều thực tế.']),
          u('m11-b7', 'Bài 7. Cấp số nhân', ['Nhận biết được cấp số nhân, công bội q và công thức số hạng tổng quát.'], ['Tính được u_n, q và tổng S_n của cấp số nhân.'], ['Vận dụng cấp số nhân giải bài toán lãi kép, tăng trưởng dân số, tế bào.'])
        ]
      },
      {
        id: 'm11-c3', name: 'Chương III. Các số đặc trưng đo xu thế trung tâm mẫu ghép nhóm', semester: 'hk1',
        units: [
          u('m11-b8', 'Bài 8. Mẫu số liệu ghép nhóm', ['Nhận biết được giá trị đại diện và cách ghép nhóm số liệu.'], ['Chuyển đổi được bảng số liệu và tính tần số tích lũy.'], ['Hiệu chỉnh bảng ghép nhóm liên tục.']),
          u('m11-b9', 'Bài 9. Các số đặc trưng đo xu thế trung tâm', ['Nhận biết được nhóm chứa mốt và nhóm chứa trung vị.'], ['Tính được số trung bình, mốt, trung vị và tứ phân vị của mẫu số liệu ghép nhóm.'], ['Phân tích và giải thích ý nghĩa thống kê trong thực tiễn.'])
        ]
      },
      {
        id: 'm11-c4', name: 'Chương IV. Quan hệ song song trong không gian', semester: 'hk1',
        units: [
          u('m11-b10', 'Bài 10. Đường thẳng và mặt phẳng trong không gian', ['Nhận biết được cách xác định mặt phẳng, giao tuyến hai mặt phẳng, hình chóp và tứ diện.'], ['Tìm được giao tuyến của hai mặt phẳng và giao điểm đường thẳng với mặt phẳng.'], ['Chứng minh ba điểm thẳng hàng hoặc xác định thiết diện đơn giản.']),
          u('m11-b11', 'Bài 11. Hai đường thẳng song song', ['Nhận biết được hai đường thẳng song song và hai đường thẳng chéo nhau trong không gian.'], ['Chứng minh được hai đường thẳng song song trong hình chóp.'], ['Xác định giao tuyến bằng định lí ba đường giao tuyến.']),
          u('m11-b12', 'Bài 12. Đường thẳng và mặt phẳng song song', ['Nhận biết được điều kiện đường thẳng song song mặt phẳng.'], ['Chứng minh được đường thẳng song song với mặt phẳng.'], ['Vận dụng tìm giao tuyến song song và thiết diện.']),
          u('m11-b13', 'Bài 13. Hai mặt phẳng song song', ['Nhận biết được điều kiện hai mặt phẳng song song, hình lăng trụ, hình hộp và định lí Thalès.'], ['Chứng minh được hai mặt phẳng song song.'], ['Áp dụng định lí Thalès trong không gian tính tỉ số đoạn thẳng.']),
          u('m11-b14', 'Bài 14. Phép chiếu song song', ['Nhận biết được khái niệm và tính chất bảo toàn của phép chiếu song song.'], ['Xác định được hình biểu diễn của hình phẳng qua phép chiếu song song.'], ['Ứng dụng phép chiếu song song trong bài toán bóng chiếu thực tế.'])
        ]
      },
      {
        id: 'm11-c5', name: 'Chương V. Giới hạn. Hàm số liên tục', semester: 'hk1',
        units: [
          u('m11-b15', 'Bài 15. Giới hạn của dãy số', ['Nhận biết được các giới hạn cơ bản của dãy số và tổng cấp số nhân lùi vô hạn.'], ['Tính được giới hạn dãy số phân thức hữu tỉ, căn thức đơn giản.'], ['Vận dụng tổng cấp số nhân lùi vô hạn giải bài toán hình học vô hạn.']),
          u('m11-b16', 'Bài 16. Giới hạn của hàm số', ['Nhận biết được giới hạn hữu hạn, giới hạn một bên và giới hạn ở vô cực.'], ['Tính được giới hạn hàm số bằng các phép toán và khử dạng vô định 0/0, ∞/∞.'], ['Tìm tham số để hàm số có giới hạn tại một điểm.']),
          u('m11-b17', 'Bài 17. Hàm số liên tục', ['Nhận biết được định nghĩa hàm số liên tục tại một điểm và trên một khoảng.'], ['Xét được tính liên tục của hàm số và tìm tham số để hàm số liên tục.'], ['Chứng minh sự tồn tại nghiệm của phương trình nhờ tính chất hàm liên tục.'])
        ]
      },
      {
        id: 'm11-c6', name: 'Chương VI. Hàm số mũ và hàm số lôgarit', semester: 'hk2',
        units: [
          u('m11-b18', 'Bài 18. Lũy thừa với số mũ thực', ['Nhận biết được tính chất lũy thừa với số mũ hữu tỉ và số mũ thực.'], ['Rút gọn và tính giá trị biểu thức chứa lũy thừa số mũ thực.'], ['Ứng dụng công thức lãi kép, tăng trưởng.']),
          u('m11-b19', 'Bài 19. Lôgarit', ['Nhận biết được định nghĩa và các quy tắc tính lôgarit (tích, thương, lũy thừa, đổi cơ số).'], ['Tính và rút gọn được biểu thức lôgarit, biểu diễn lôgarit theo tham số.'], ['Ứng dụng lôgarit trong thang đo pH, âm thanh (dB), độ richter.']),
          u('m11-b20', 'Bài 20. Hàm số mũ và hàm số lôgarit', ['Nhận biết được tập xác định, chiều biến thiên và đồ thị hàm số mũ, hàm số lôgarit.'], ['Tìm được tập xác định và so sánh hai giá trị hàm mũ/lôgarit.'], ['Đọc đồ thị và giải bài toán ứng dụng phân rã phóng xạ.']),
          u('m11-b21', 'Bài 21. Phương trình, bất phương trình mũ và lôgarit', ['Nhận biết được nghiệm phương trình mũ và lôgarit cơ bản.'], ['Giải được phương trình và bất phương trình mũ, lôgarit đưa về cùng cơ số hoặc đặt ẩn phụ.'], ['Giải quyết bài toán thực tiễn tìm thời gian đạt mức tiền/dân số cho trước.'])
        ]
      },
      {
        id: 'm11-c7', name: 'Chương VII. Quan hệ vuông góc trong không gian', semester: 'hk2',
        units: [
          u('m11-b22', 'Bài 22. Hai đường thẳng vuông góc', ['Nhận biết được góc giữa hai đường thẳng trong không gian và điều kiện vuông góc.'], ['Tính được góc giữa hai đường thẳng trong hình lập phương, tứ diện đều.'], ['Chứng minh hai đường thẳng vuông góc bằng vectơ hoặc quan hệ song song.']),
          u('m11-b23', 'Bài 23. Đường thẳng vuông góc với mặt phẳng', ['Nhận biết được điều kiện đường thẳng vuông góc mặt phẳng và định lí ba đường vuông góc.'], ['Chứng minh được đường thẳng vuông góc mặt phẳng.'], ['Vận dụng định lí ba đường vuông góc chứng minh vuông góc.']),
          u('m11-b24', 'Bài 24. Phép chiếu vuông góc. Góc giữa đường thẳng và mặt phẳng', ['Nhận biết được hình chiếu vuông góc và góc giữa đường thẳng với mặt phẳng.'], ['Xác định và tính được góc giữa đường thẳng và mặt phẳng trong hình chóp.'], ['Giải bài toán góc nâng, mái dốc trong thực tế.']),
          u('m11-b25', 'Bài 25. Hai mặt phẳng vuông góc', ['Nhận biết được góc nhị diện, góc phẳng nhị diện và điều kiện hai mặt phẳng vuông góc.'], ['Chứng minh được hai mặt phẳng vuông góc và tính góc nhị diện.'], ['Xác định góc của hình chóp đều, lăng trụ đứng.']),
          u('m11-b26', 'Bài 26. Khoảng cách', ['Nhận biết được khái niệm khoảng cách từ điểm đến mặt phẳng, đường thẳng chéo nhau.'], ['Tính được khoảng cách từ chân đường cao đến mặt bên, đường chéo nhau trong trường hợp chuẩn.'], ['Vận dụng phương pháp dời điểm tính khoảng cách trong không gian.']),
          u('m11-b27', 'Bài 27. Thể tích', ['Nhận biết được công thức tính thể tích khối chóp, khối lăng trụ, khối chóp cụt đều.'], ['Tính được thể tích khối chóp, khối lăng trụ khi biết diện tích đáy và đường cao.'], ['Giải quyết bài toán tính thể tích công trình, khối chóp cụt thực tiễn.'])
        ]
      },
      {
        id: 'm11-c8', name: 'Chương VIII. Các quy tắc tính xác suất', semester: 'hk2',
        units: [
          u('m11-b28', 'Bài 28. Biến cố hợp, biến cố giao, biến cố độc lập', ['Nhận biết được biến cố hợp, giao, xung khắc, độc lập.'], ['Xác định được quan hệ xung khắc, độc lập của hai biến cố.'], ['Biểu diễn biến cố phức hợp qua hợp, giao, đối.']),
          u('m11-b29', 'Bài 29. Công thức cộng xác suất', ['Nhận biết được công thức cộng xác suất tổng quát và trường hợp xung khắc.'], ['Tính được P(A ∪ B) khi biết P(A), P(B), P(AB).'], ['Giải bài toán xác suất biến cố hợp trong thực tế.']),
          u('m11-b30', 'Bài 30. Công thức nhân xác suất cho hai biến cố độc lập', ['Nhận biết được công thức nhân xác suất P(AB) = P(A)·P(B).'], ['Tính được xác suất hai biến cố độc lập cùng xảy ra.'], ['Giải bài toán xác suất thiết bị hoạt động, bắn trúng mục tiêu, thi đấu.'])
        ]
      },
      {
        id: 'm11-c9', name: 'Chương IX. Đạo hàm', semester: 'hk2',
        units: [
          u('m11-b31', 'Bài 31. Định nghĩa và ý nghĩa của đạo hàm', ['Nhận biết được khái niệm đạo hàm tại một điểm và ý nghĩa hình học, vật lí.'], ['Tính được đạo hàm tại điểm và viết phương trình tiếp tuyến tại tiếp điểm.'], ['Tính vận tốc tức thời trong bài toán chuyển động.']),
          u('m11-b32', 'Bài 32. Các quy tắc tính đạo hàm', ['Nhận biết được bảng đạo hàm hàm sơ cấp và quy tắc đạo hàm tổng, hiệu, tích, thương, hàm hợp.'], ['Tính được đạo hàm của hàm đa thức, phân thức, lượng giác, mũ, lôgarit.'], ['Giải phương trình/bất phương trình liên quan đến đạo hàm.']),
          u('m11-b33', 'Bài 33. Đạo hàm cấp hai', ['Nhận biết được khái niệm đạo hàm cấp hai và ý nghĩa gia tốc tức thời.'], ['Tính được đạo hàm cấp hai của các hàm số cơ bản.'], ['Giải bài toán gia tốc chuyển động và chứng minh đẳng thức vi phân.'])
        ]
      }
    ],

    12: [
      {
        id: 'm12-c1', name: 'Chương I. Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số', semester: 'hk1',
        units: [
          u('m12-b1', 'Bài 1. Tính đơn điệu và cực trị của hàm số',
            ['Nhận biết được khoảng đồng biến, nghịch biến, điểm cực trị qua bảng biến thiên hoặc đồ thị.'],
            ['Tìm được khoảng đơn điệu và cực trị của hàm số bằng đạo hàm.'],
            ['Vận dụng tính đơn điệu, cực trị giải bài toán tìm tham số m.']
          ),
          u('m12-b2', 'Bài 2. Giá trị lớn nhất và giá trị nhỏ nhất của hàm số',
            ['Nhận biết được GTLN, GTNN của hàm số trên một đoạn thông qua đồ thị hoặc bảng biến thiên.'],
            ['Tìm được GTLN, GTNN của hàm số liên tục trên đoạn [a; b] bằng phương pháp đạo hàm.'],
            ['Vận dụng GTLN, GTNN giải quyết bài toán tối ưu lợi nhuận, chi phí trong thực tiễn.']
          ),
          u('m12-b3', 'Bài 3. Đường tiệm cận của đồ thị hàm số',
            ['Nhận biết được tiệm cận đứng, tiệm cận ngang, tiệm cận xiên qua đồ thị, BBT hoặc công thức.'],
            ['Tìm được các đường tiệm cận của đồ thị hàm phân thức hữu tỉ bằng giới hạn.'],
            ['Giải thích ý nghĩa tiệm cận trong mô hình thực tế (nồng độ, chi phí trung bình).']
          ),
          u('m12-b4', 'Bài 4. Khảo sát sự biến thiên và vẽ đồ thị của hàm số',
            ['Nhận dạng được đồ thị của hàm bậc ba, hàm bậc nhất/bậc nhất và bậc hai/bậc nhất.'],
            ['Xác định được tâm đối xứng, trục đối xứng, các đặc trưng hình học của đồ thị hàm số.'],
            ['Vận dụng đồ thị hàm số giải quyết bài toán tương giao và tìm tham số.']
          ),
          u('m12-b5', 'Bài 5. Ứng dụng đạo hàm để giải quyết một số vấn đề liên quan đến thực tiễn',
            ['Nhận biết được đại lượng cần tối ưu trong mô hình bài toán thực tiễn.'],
            ['Thiết lập được hàm số mô tả bài toán hình học, kinh tế, vật lí.'],
            ['Tìm giá trị tối ưu và kết luận chính xác trong ngữ cảnh thực tiễn.']
          )
        ]
      },
      {
        id: 'm12-c2', name: 'Chương II. Vectơ và hệ trục tọa độ trong không gian', semester: 'hk1',
        units: [
          u('m12-b6', 'Bài 6. Vectơ trong không gian',
            ['Nhận biết được quy tắc hình hộp, tổng hiệu hai vectơ, tích vô hướng trong không gian.'],
            ['Thực hiện được các phép toán vectơ trong các hình khối (lập phương, hộp, tứ diện).'],
            ['Vận dụng phép toán vectơ trong không gian giải bài toán tổng hợp lực thực tiễn.']
          ),
          u('m12-b7', 'Bài 7. Hệ trục tọa độ trong không gian',
            ['Nhận biết được tọa độ điểm, tọa độ vectơ, hình chiếu lên trục/mặt phẳng tọa độ Oxyz.'],
            ['Xác định được tọa độ các đỉnh hình hộp, hình chóp gắn vào hệ trục Oxyz.'],
            ['Mô hình hóa vị trí không gian 3D trong bài toán thực tế.']
          ),
          u('m12-b8', 'Bài 8. Biểu thức tọa độ của các phép toán vectơ',
            ['Nhận biết được biểu thức tọa độ tổng/hiệu/tích vô hướng, trung điểm, trọng tâm trong Oxyz.'],
            ['Tính được độ dài vectơ, tích vô hướng, góc giữa hai vectơ trong Oxyz.'],
            ['Vận dụng tọa độ Oxyz giải bài toán định vị 3D (máy bay, radar, cần cẩu, kiến trúc).']
          )
        ]
      },
      {
        id: 'm12-c3', name: 'Chương III. Các số đặc trưng đo mức độ phân tán mẫu ghép nhóm', semester: 'hk1',
        units: [
          u('m12-b9', 'Bài 9. Khoảng biến thiên và khoảng tứ phân vị',
            ['Nhận biết được công thức khoảng biến thiên và khoảng tứ phân vị của mẫu số liệu ghép nhóm.'],
            ['Tính được khoảng biến thiên R và khoảng tứ phân vị Δ_Q từ bảng ghép nhóm.'],
            ['Đánh giá và so sánh độ phân tán vùng giữa của hai mẫu số liệu thực tế.']
          ),
          u('m12-b10', 'Bài 10. Phương sai và độ lệch chuẩn',
            ['Nhận biết được công thức phương sai và độ lệch chuẩn của mẫu số liệu ghép nhóm.'],
            ['Tính được phương sai s² và độ lệch chuẩn s từ bảng ghép nhóm.'],
            ['So sánh mức độ ổn định/rủi ro giữa hai mẫu số liệu thực tiễn.']
          )
        ]
      },
      {
        id: 'm12-c4', name: 'Chương IV. Nguyên hàm và Tích phân', semester: 'hk2',
        units: [
          u('m12-b11', 'Bài 11. Nguyên hàm',
            ['Nhận biết được khái niệm nguyên hàm và bảng nguyên hàm các hàm số sơ cấp.'],
            ['Tìm được nguyên hàm của hàm đa thức, lượng giác, mũ bằng tính chất cơ bản.'],
            ['Tìm nguyên hàm F(x) thỏa mãn điều kiện ban đầu trong bài toán vận tốc – quãng đường.']
          ),
          u('m12-b12', 'Bài 12. Tích phân',
            ['Nhận biết được định nghĩa và các tính chất cơ bản của tích phân.'],
            ['Tính được tích phân trong các trường hợp đơn giản bằng công thức Newton-Leibniz.'],
            ['Vận dụng tích phân giải bài toán biến thiên thực tiễn (quãng đường, lượng nước chảy, chi phí biên).']
          ),
          u('m12-b13', 'Bài 13. Ứng dụng hình học của tích phân',
            ['Nhận biết được công thức tính diện tích hình phẳng và thể tích khối tròn xoay.'],
            ['Tính được diện tích hình phẳng và thể tích khối tròn xoay cơ bản.'],
            ['Vận dụng tích phân tính diện tích cổng vòm, thể tích vật thể kiến trúc/thực tiễn.']
          )
        ]
      },
      {
        id: 'm12-c5', name: 'Chương V. Phương trình mặt phẳng, đường thẳng, mặt cầu', semester: 'hk2',
        units: [
          u('m12-b14', 'Bài 14. Phương trình mặt phẳng',
            ['Nhận biết được vectơ pháp tuyến, phương trình tổng quát mặt phẳng và điều kiện song song/vuông góc.'],
            ['Viết được phương trình mặt phẳng và tính khoảng cách từ điểm đến mặt phẳng.'],
            ['Vận dụng phương trình mặt phẳng giải bài toán thực tế (mặt mái, ánh sáng, khoảng cách).']
          ),
          u('m12-b15', 'Bài 15. Phương trình đường thẳng trong không gian',
            ['Nhận biết được VTCP, phương trình tham số, phương trình chính tắc của đường thẳng.'],
            ['Viết được phương trình đường thẳng và xét vị trí tương đối hai đường thẳng.'],
            ['Vận dụng phương trình đường thẳng giải bài toán quỹ đạo chuyển động thẳng 3D.']
          ),
          u('m12-b16', 'Bài 16. Công thức tính góc trong không gian',
            ['Nhận biết được công thức tính góc giữa hai đường thẳng, đường thẳng với mặt phẳng, hai mặt phẳng.'],
            ['Tính được góc trong không gian thông qua vectơ chỉ phương và vectơ pháp tuyến.'],
            ['Giải quyết bài toán tính góc nghiêng trong mô hình kiến trúc/kĩ thuật.']
          ),
          u('m12-b17', 'Bài 17. Phương trình mặt cầu',
            ['Nhận biết được dạng phương trình mặt cầu và xác định tâm, bán kính mặt cầu.'],
            ['Lập được phương trình mặt cầu khi biết tâm và bán kính hoặc đường kính.'],
            ['Viết phương trình mặt cầu tiếp xúc mặt phẳng hoặc bài toán phủ sóng trạm phát thực tế.']
          )
        ]
      },
      {
        id: 'm12-c6', name: 'Chương VI. Xác suất có điều kiện', semester: 'hk2',
        units: [
          u('m12-b18', 'Bài 18. Xác suất có điều kiện',
            ['Nhận biết được khái niệm xác suất có điều kiện P(A|B) và công thức tính.'],
            ['Tính được xác suất có điều kiện bằng công thức hoặc sơ đồ cây.'],
            ['Giải quyết bài toán xác suất có điều kiện trong tình huống thực tế.']
          ),
          u('m12-b19', 'Bài 19. Công thức xác suất toàn phần và công thức Bayes',
            ['Nhận biết được công thức xác suất toàn phần và công thức Bayes.'],
            ['Áp dụng công thức xác suất toàn phần tính xác suất biến cố qua hai nhánh.'],
            ['Vận dụng công thức Bayes giải bài toán chẩn đoán y khoa, kiểm định chất lượng thực tiễn.']
          )
        ]
      }
    ]
  };

  ExamApp.Curriculum.math = mathCurriculum;
})();
