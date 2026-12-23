window.ExamApp = window.ExamApp || {};
window.ExamApp.Curriculum = window.ExamApp.Curriculum || {};

(function () {
  function u(id, name, track, biet, hieu, vd) {
    return {
      id,
      name,
      track: track || 'common', // 'common' | 'ICT'
      yccd: { biet: biet || [], hieu: hieu || [], vd: vd || [] }
    };
  }

  // Mục lục SGK Tin học Kết nối tri thức với cuộc sống (NXBGDVN) - Lớp 6 đến 12 (THPT định hướng ICT)
  const itCurriculum = {
    6: [
      {
        id: 'it6-c1', name: 'Chủ đề 1. Máy tính và cộng đồng', semester: 'hk1',
        units: [
          u('it6-b1', 'Bài 1. Thông tin và dữ liệu', 'common', ['Nhận biết được thông tin, dữ liệu và vật mang tin.'], ['Phân biệt được thông tin với dữ liệu trong tình huống thực tế.'], ['Chỉ ra được tầm quan trọng của thông tin trong ra quyết định.']),
          u('it6-b2', 'Bài 2. Xử lí thông tin', 'common', ['Nhận biết được 4 bước cơ bản trong quá trình xử lí thông tin.'], ['Mô tả được các hoạt động thu nhận, lưu trữ, xử lí và truyền thông tin của máy tính.'], ['Liên hệ quá trình xử lí thông tin trong học tập.']),
          u('it6-b3', 'Bài 3. Thông tin trong máy tính', 'common', ['Nhận biết được bit, byte và các đơn vị đo dung lượng KB, MB, GB, TB.'], ['Giải thích được máy tính biểu diễn mọi dữ liệu bằng dãy bit (0 và 1).'], ['Quy đổi đơn giản các đơn vị đo dung lượng lưu trữ.'])
        ]
      },
      {
        id: 'it6-c2', name: 'Chủ đề 2. Mạng máy tính và Internet', semester: 'hk1',
        units: [
          u('it6-b4', 'Bài 4. Mạng máy tính', 'common', ['Nhận biết được mạng máy tính, thiết bị đầu cuối, thiết bị kết nối và mạng có dây/không dây.'], ['Nêu được lợi ích của mạng máy tính trong chia sẻ tài nguyên.'], ['Đề xuất kết nối mạng phù hợp cho nhu cầu sử dụng.']),
          u('it6-b5', 'Bài 5. Internet', 'common', ['Nhận biết được khái niệm Internet và một số dịch vụ cơ bản trên Internet.'], ['Giải thích được đặc điểm và lợi ích của Internet trong học tập, đời sống.'], ['Khai thác dịch vụ Internet phục vụ học tập an toàn.'])
        ]
      },
      {
        id: 'it6-c3', name: 'Chủ đề 3. Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin', semester: 'hk1',
        units: [
          u('it6-b6', 'Bài 6. Mạng thông tin toàn cầu', 'common', ['Nhận biết được website, trang web, siêu liên kết và trình duyệt web.'], ['Sử dụng được các nút điều hướng cơ bản trên trình duyệt.'], ['Truy cập và khai thác thông tin trên trang web chính thống.']),
          u('it6-b7', 'Bài 7. Tìm kiếm thông tin trên Internet', 'common', ['Nhận biết được công dụng của máy tìm kiếm và khái niệm từ khóa.'], ['Lựa chọn được từ khóa phù hợp để tìm kiếm thông tin chính xác.'], ['Thực hành tìm kiếm thông tin phục vụ học tập.']),
          u('it6-b8', 'Bài 8. Thư điện tử', 'common', ['Nhận biết được cấu trúc địa chỉ thư điện tử (Email) và ưu điểm của Email.'], ['Phân biệt được các thành phần của thư (To, Subject, tệp đính kèm).'], ['Thực hiện gửi, nhận, trả lời email an toàn.'])
        ]
      },
      {
        id: 'it6-c4', name: 'Chủ đề 4. Đạo đức, pháp luật và văn hóa trong môi trường số', semester: 'hk2',
        units: [
          u('it6-b9', 'Bài 9. An toàn thông tin trên Internet', 'common', ['Nhận biết được một số nguy cơ khi tham gia Internet (lộ thông tin, phần mềm độc hại).'], ['Giải thích được các biện pháp phòng tránh rủi ro và bảo vệ mật khẩu.'], ['Xử lí đúng mực khi gặp tình huống lừa đảo, bắt nạt qua mạng.'])
        ]
      },
      {
        id: 'it6-c5', name: 'Chủ đề 5. Ứng dụng tin học', semester: 'hk2',
        units: [
          u('it6-b10', 'Bài 10. Sơ đồ tư duy', 'common', ['Nhận biết được cấu trúc và tác dụng của sơ đồ tư duy.'], ['Trình bày được các bước tạo sơ đồ tư duy khoa học.'], ['Vẽ được sơ đồ tư duy tóm tắt bài học.']),
          u('it6-b11', 'Bài 11. Định dạng văn bản', 'common', ['Nhận biết được các lệnh định dạng kí tự, đoạn văn bản và trang in.'], ['Giải thích được tác dụng của định dạng trang, căn lề, giãn dòng.'], ['Biên tập văn bản rõ ràng, chuẩn thể thức.']),
          u('it6-b12', 'Bài 12. Trình bày thông tin ở dạng bảng', 'common', ['Nhận biết được cấu trúc bảng (hàng, cột, ô) trong soạn thảo văn bản.'], ['Thao tác được tạo bảng, thêm/xóa hàng cột, gộp ô.'], ['Trình bày thời khóa biểu, bảng điểm hợp lí.']),
          u('it6-b13', 'Bài 13. Thực hành: Tìm kiếm và thay thế', 'common', ['Nhận biết được chức năng Tìm kiếm và Thay thế (Find & Replace).'], ['Áp dụng tìm kiếm và thay thế sửa lỗi đồng loạt trong văn bản.'], ['Hoàn thiện văn bản nhanh chóng, chính xác.']),
          u('it6-b14', 'Bài 14. Thực hành tổng hợp: Hoàn thiện sổ lưu niệm', 'common', ['Nhận biết được các bước kết hợp văn bản, bảng, hình ảnh.'], ['Chỉnh sửa bố cục tổng thể văn bản nhiều phần.'], ['Tạo được sản phẩm sổ lưu niệm hoàn chỉnh.'])
        ]
      },
      {
        id: 'it6-c6', name: 'Chủ đề 6. Giải quyết vấn đề với sự trợ giúp của máy tính', semester: 'hk2',
        units: [
          u('it6-b15', 'Bài 15. Thuật toán', 'common', ['Nhận biết được khái niệm thuật toán, đầu vào (Input), đầu ra (Output).'], ['Mô tả được thuật toán đơn giản bằng liệt kê bước hoặc sơ đồ khối.'], ['Xác định kết quả thực hiện của thuật toán sơ đồ khối.']),
          u('it6-b16', 'Bài 16. Các cấu trúc điều khiển', 'common', ['Nhận biết được ba cấu trúc điều khiển: tuần tự, rẽ nhánh và lặp.'], ['Phân biệt được cấu trúc rẽ nhánh và lặp trong mô tả thuật toán.'], ['Sửa lỗi đơn giản trong sơ đồ khối thuật toán.']),
          u('it6-b17', 'Bài 17. Chương trình máy tính', 'common', ['Nhận biết được khái niệm chương trình máy tính và vai trò của ngôn ngữ lập trình.'], ['Mô tả được mối liên hệ giữa thuật toán và chương trình.'], ['Đọc hiểu được kịch bản chương trình trực quan đơn giản.'])
        ]
      }
    ],

    7: [
      {
        id: 'it7-c1', name: 'Chủ đề 1. Máy tính và cộng đồng', semester: 'hk1',
        units: [
          u('it7-b1', 'Bài 1. Thiết bị vào và thiết bị ra', 'common', ['Nhận biết được các thiết bị vào (bàn phím, chuột, micro) và thiết bị ra (màn hình, loa, máy in).'], ['Phân biệt thiết bị vào, thiết bị ra và màn hình cảm ứng.'], ['Xử lí lỗi kết nối thiết bị ngoại vi an toàn.']),
          u('it7-b2', 'Bài 2. Phần mềm máy tính', 'common', ['Nhận biết được hệ điều hành và phần mềm ứng dụng; phần mở rộng tệp.'], ['Phân biệt được chức năng của hệ điều hành với phần mềm ứng dụng.'], ['Lựa chọn phần mềm ứng dụng phù hợp cho công việc.']),
          u('it7-b3', 'Bài 3. Quản lí dữ liệu trong máy tính', 'common', ['Nhận biết được cấu trúc cây thư mục và các thao tác sao chép, di chuyển, xóa tệp.'], ['Giải thích được quy tắc đặt tên tệp/thư mục hợp lí.'], ['Tổ chức cây thư mục học tập khoa học.']),
          u('it7-b4', 'Bài 4. Mạng xã hội và một số kênh trao đổi thông tin trên Internet', 'common', ['Nhận biết được các chức năng cơ bản của mạng xã hội và phần mềm bảo vệ dữ liệu.'], ['Nêu được lợi ích và nguy cơ khi dùng mạng xã hội, sao lưu dữ liệu.'], ['Thực hiện sao lưu và bảo vệ dữ liệu cá nhân.'])
        ]
      },
      {
        id: 'it7-c2', name: 'Chủ đề 2 & 3. Mạng xã hội và Văn hóa ứng xử số', semester: 'hk1',
        units: [
          u('it7-b5', 'Bài 5. Ứng xử trên mạng', 'common', ['Nhận biết được các biểu hiện của hành vi giao tiếp văn minh và thiếu văn hóa trên mạng.'], ['Giải thích được tác hại của tin giả, ngôn từ xúc phạm và nghiện Internet.'], ['Đề xuất cách ứng xử chuẩn mực trước tình huống bắt nạt hoặc lừa đảo qua mạng.'])
        ]
      },
      {
        id: 'it7-c4', name: 'Chủ đề 4. Ứng dụng tin học (Bảng tính & Trình chiếu)', semester: 'hk1',
        units: [
          u('it7-b6', 'Bài 6. Làm quen với phần mềm bảng tính', 'common', ['Nhận biết được trang tính, hàng, cột, ô tính và địa chỉ ô.'], ['Nhập và chỉnh sửa dữ liệu đúng kiểu trong bảng tính.'], ['Tổ chức bảng dữ liệu gọn gàng.']),
          u('it7-b7', 'Bài 7. Tính toán tự động trên bảng tính', 'common', ['Nhận biết được cú pháp công thức bắt đầu bằng dấu = và địa chỉ ô trong công thức.'], ['Viết được công thức tính toán tự động và hiểu tác dụng sao chép công thức.'], ['Tính toán bảng thu chi, bảng điểm tự động.']),
          u('it7-b8', 'Bài 8. Công cụ hỗ trợ tính toán (Hàm SUM, AVERAGE, MAX, MIN, COUNT)', 'common', ['Nhận biết được ý nghĩa và cú pháp hàm SUM, AVERAGE, MAX, MIN, COUNT.'], ['Sử dụng đúng hàm thống kê cho vùng dữ liệu trên bảng tính.'], ['Vận dụng các hàm thống kê tổng hợp bảng điểm lớp.']),
          u('it7-b9', 'Bài 9. Trình bày bảng tính', 'common', ['Nhận biết được các công cụ định dạng số, kẻ viền, chèn/xóa hàng cột.'], ['Thao tác điều chỉnh độ rộng cột, định dạng ngày/tiền tệ hợp lí.'], ['Hoàn thiện bảng tính thẩm mĩ, sẵn sàng in.']),
          u('it7-b10', 'Bài 10. Hoàn thiện bảng tính', 'common', ['Nhận biết được quy trình xem trước khi in và thiết lập trang in.'], ['Kiểm tra lại công thức và căn chỉnh trang in bảng tính.'], ['Xuất bản bảng tính tổng hợp thực tiễn.']),
          u('it7-b11', 'Bài 11. Tạo bài trình chiếu', 'common', ['Nhận biết được cấu trúc trang chiếu, bố cục và trang tiêu đề.'], ['Xây dựng nội dung phân cấp (dạng liệt kê) trên trang chiếu.'], ['Thiết kế dàn ý bài trình chiếu khoa học.']),
          u('it7-b12', 'Bài 12. Sử dụng ảnh minh họa, hiệu ứng động trong bài trình chiếu', 'common', ['Nhận biết được hiệu ứng chuyển trang và hiệu ứng động cho đối tượng.'], ['Chèn ảnh minh họa và chọn hiệu ứng chuyển động vừa phải, hợp lí.'], ['Hoàn thiện bài trình chiếu trực quan, thu hút.'])
        ]
      },
      {
        id: 'it7-c5', name: 'Chủ đề 5. Giải quyết vấn đề với sự trợ giúp của máy tính', semester: 'hk2',
        units: [
          u('it7-b13', 'Bài 13 & 14. Thuật toán tìm kiếm tuần tự và tìm kiếm nhị phân', 'common', ['Nhận biết được ý tưởng và điều kiện áp dụng tìm kiếm tuần tự, tìm kiếm nhị phân.'], ['Mô phỏng từng bước tìm kiếm phần tử trên dãy số nhỏ.'], ['So sánh số bước thực hiện giữa tìm kiếm tuần tự và nhị phân.']),
          u('it7-b15', 'Bài 15. Thuật toán sắp xếp', 'common', ['Nhận biết được ý tưởng thuật toán sắp xếp chọn và sắp xếp nổi bọt.'], ['Thực hiện mô phỏng từng vòng lặp sắp xếp dãy số nhỏ theo thứ tự tăng/giảm.'], ['Áp dụng sắp xếp dữ liệu để phục vụ tìm kiếm nhị phân.'])
        ]
      }
    ],

    8: [
      {
        id: 'it8-c1', name: 'Chủ đề 1. Máy tính và cộng đồng', semester: 'hk1',
        units: [
          u('it8-b1', 'Bài 1. Lược sử công cụ tính toán', 'common', ['Nhận biết được các thế hệ máy tính từ cơ học đến điện tử hiện đại.'], ['Phân tích được sự thay đổi của xã hội và nghề nghiệp nhờ máy tính.'], ['Liên hệ ứng dụng máy tính trong đời sống học tập.'])
        ]
      },
      {
        id: 'it8-c2', name: 'Chủ đề 2. Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin', semester: 'hk1',
        units: [
          u('it8-b2', 'Bài 2. Thông tin trong môi trường số', 'common', ['Nhận biết được đặc điểm thông tin số (dễ nhân bản, lan truyền nhanh, khó xóa bỏ triệt để).'], ['Đánh giá được độ tin cậy của thông tin thu thập trên Internet.'], ['Lựa chọn nguồn tin chính thống trong học tập.']),
          u('it8-b3', 'Bài 3. Thực hành: Khai thác thông tin số', 'common', ['Nhận biết được các bước tìm kiếm và kiểm chứng thông tin số.'], ['Sử dụng bộ lọc tìm kiếm trích xuất thông tin chính xác.'], ['Tổng hợp tài liệu số phục vụ giải quyết vấn đề.'])
        ]
      },
      {
        id: 'it8-c3', name: 'Chủ đề 3. Đạo đức, pháp luật và văn hóa trong môi trường số', semester: 'hk1',
        units: [
          u('it8-b4', 'Bài 4. Đạo đức và văn hóa trong sử dụng công nghệ kĩ thuật số', 'common', ['Nhận biết được khái niệm bản quyền tác giả và biểu hiện vi phạm bản quyền số.'], ['Phân biệt được hành vi chia sẻ hợp pháp và vi phạm pháp luật/đạo đức số.'], ['Trích dẫn nguồn tài liệu đúng quy định khi tạo sản phẩm số.'])
        ]
      },
      {
        id: 'it8-c4', name: 'Chủ đề 4. Ứng dụng tin học', semester: 'hk1',
        units: [
          u('it8-b5', 'Bài 5. Sử dụng bảng tính giải quyết bài toán thực tế', 'common', ['Nhận biết được địa chỉ tương đối và địa chỉ tuyệt đối ($A$1) trong Excel.'], ['Sử dụng đúng địa chỉ tuyệt đối khi sao chép công thức tính tỉ lệ, đơn giá.'], ['Giải quyết bài toán tính bảng lương, hóa đơn thực tế.']),
          u('it8-b6', 'Bài 6. Sắp xếp và lọc dữ liệu', 'common', ['Nhận biết được chức năng Sắp xếp (Sort) và Lọc dữ liệu (Filter) trong bảng tính.'], ['Thao tác sắp xếp nhiều tiêu chí và lọc dữ liệu theo điều kiện.'], ['Trích xuất nhanh danh sách theo yêu cầu thực tế.']),
          u('it8-b7', 'Bài 7. Trình bày dữ liệu bằng biểu đồ', 'common', ['Nhận biết được các dạng biểu đồ cột, đường gấp khúc, hình quạt tròn trong Excel.'], ['Tạo và định dạng biểu đồ từ bảng dữ liệu cho trước.'], ['Lựa chọn loại biểu đồ phù hợp để trực quan hóa số liệu.']),
          u('it8-b8a', 'Bài 8a–11a. Soạn thảo văn bản & Trình chiếu nâng cao (Danh sách, Đầu/Chân trang, Bản mẫu)', 'common', ['Nhận biết được công cụ đánh số đầu dòng, đầu trang/chân trang và bản mẫu trình chiếu (Slide Master).'], ['Thao tác chèn ảnh, chỉnh vị trí ảnh với văn bản và đánh số trang tự động.'], ['Thiết kế ấn phẩm hoặc bài trình chiếu đồng bộ, chuyên nghiệp.'])
        ]
      },
      {
        id: 'it8-c5', name: 'Chủ đề 5. Giải quyết vấn đề với sự trợ giúp của máy tính (Scratch)', semester: 'hk2',
        units: [
          u('it8-b12', 'Bài 12. Từ thuật toán đến chương trình', 'common', ['Nhận biết được các bước chuyển từ thuật toán sang chương trình trực quan Scratch.'], ['Đọc hiểu được các khối lệnh tuần tự trong Scratch.'], ['Hoàn thiện đoạn kịch bản tính toán đơn giản.']),
          u('it8-b13', 'Bài 13. Biểu diễn dữ liệu', 'common', ['Nhận biết được biến, hằng, kiểu dữ liệu số, xâu kí tự và phép toán trong Scratch.'], ['Xác định được giá trị của biến sau một chuỗi lệnh gán.'], ['Sử dụng biến lưu trữ dữ liệu đầu vào/đầu ra cho bài toán.']),
          u('it8-b14', 'Bài 14. Cấu trúc điều khiển', 'common', ['Nhận biết được khối lệnh rẽ nhánh (nếu... thì... nếu không) và lặp trong Scratch.'], ['Xác định được kết quả thực thi kịch bản Scratch có vòng lặp và rẽ nhánh.'], ['Thiết kế chương trình mô phỏng hoặc tính toán có điều kiện.']),
          u('it8-b15', 'Bài 15. Gỡ lỗi', 'common', ['Nhận biết được lỗi cú pháp và lỗi logic trong chương trình.'], ['Phát hiện và sửa được lỗi sai kết quả trong kịch bản Scratch.'], ['Kiểm thử chương trình với bộ dữ liệu thử nghiệm.'])
        ]
      },
      {
        id: 'it8-c6', name: 'Chủ đề 6. Hướng nghiệp với Tin học', semester: 'hk2',
        units: [
          u('it8-b16', 'Bài 16. Tin học với nghề nghiệp', 'common', ['Nhận biết được một số ngành nghề phổ biến thuộc lĩnh vực Tin học.'], ['Phân tích được sự bình đẳng giới trong các nghề nghiệp công nghệ thông tin.'], ['Liên hệ sở thích cá nhân với ngành nghề tin học.'])
        ]
      }
    ],

    9: [
      {
        id: 'it9-c1', name: 'Chủ đề 1. Máy tính và cộng đồng', semester: 'hk1',
        units: [
          u('it9-b1', 'Bài 1. Thế giới kĩ thuật số', 'common', ['Nhận biết được vai trò của máy tính gắn bộ xử lí trong các thiết bị gia dụng, y tế, giao thông thông minh.'], ['Giải thích được sự có mặt rộng khắp của công nghệ thông tin trong đời sống.'], ['Phân tích tác động tích cực và tiêu cực của công nghệ số đến sức khỏe, môi trường.'])
        ]
      },
      {
        id: 'it9-c2', name: 'Chủ đề 2. Tổ chức lưu trữ, tìm kiếm và trao đổi thông tin', semester: 'hk1',
        units: [
          u('it9-b2', 'Bài 2 & 3. Thông tin trong giải quyết vấn đề & Đánh giá chất lượng thông tin', 'common', ['Nhận biết được 4 tiêu chí đánh giá chất lượng thông tin: tính mới, chính xác, đầy đủ, sử dụng được.'], ['Đánh giá được chất lượng thông tin từ một bài viết/trang web cho trước.'], ['Khai thác thông tin đáng tin cậy để ra quyết định thực tiễn.'])
        ]
      },
      {
        id: 'it9-c3', name: 'Chủ đề 3. Đạo đức, pháp luật và văn hóa trong môi trường số', semester: 'hk1',
        units: [
          u('it9-b4', 'Bài 4. Một số vấn đề pháp lí về sử dụng dịch vụ Internet', 'common', ['Nhận biết được các hành vi vi phạm pháp luật (đưa tin giả, xâm phạm dữ liệu, lừa đảo) khi dùng Internet.'], ['Phân tích được hậu quả pháp lí của hành vi vi phạm trên không gian mạng.'], ['Đề xuất biện pháp sử dụng Internet an toàn, đúng pháp luật.'])
        ]
      },
      {
        id: 'it9-c4', name: 'Chủ đề 4. Ứng dụng tin học', semester: 'hk2',
        units: [
          u('it9-b5', 'Bài 5 & 6. Phần mềm mô phỏng (PhET, GeoGebra...)', 'common', ['Nhận biết được công dụng của phần mềm mô phỏng trong học tập các môn khoa học.'], ['Mô tả được cách sử dụng phần mềm mô phỏng khám phá kiến thức Toán/Lí/Hóa.'], ['Đề xuất mô phỏng trực quan hóa hiện tượng học tập.']),
          u('it9-b7', 'Bài 7 & 8. Trình bày thông tin trong trao đổi và hợp tác', 'common', ['Nhận biết được cách nhúng đa phương tiện (hình ảnh, video, liên kết) vào sơ đồ tư duy/bài trình chiếu.'], ['Tổ chức thông tin logic phục vụ làm việc nhóm và thuyết trình.'], ['Thiết kế sản phẩm trình bày đa phương tiện hoàn chỉnh.']),
          u('it9-b9a', 'Bài 9a–13a. Bảng tính điện tử nâng cao (Xác thực dữ liệu, COUNTIF, SUMIF, IF)', 'common', ['Nhận biết được cú pháp và ý nghĩa của các hàm IF, COUNTIF, SUMIF và công cụ xác thực dữ liệu.'], ['Viết được công thức sử dụng hàm IF, COUNTIF, SUMIF đúng điều kiện cho bảng dữ liệu.'], ['Thiết kế bảng tính quản lí tài chính, xếp loại học lực tự động.'])
        ]
      },
      {
        id: 'it9-c5', name: 'Chủ đề 5. Giải quyết vấn đề với sự trợ giúp của máy tính', semester: 'hk2',
        units: [
          u('it9-b14', 'Bài 14 & 15 & 16. Quy trình giải quyết vấn đề & Bài toán tin học', 'common', ['Nhận biết được các bước giải quyết bài toán bằng máy tính (xác định input/output, thiết kế thuật toán, viết và kiểm thử).'], ['Xác định được bộ dữ liệu kiểm thử (test case) và đọc hiểu luồng thực thi thuật toán.'], ['Hoàn thiện giải pháp thuật toán cho bài toán quản lí/tính toán đơn giản.'])
        ]
      },
      {
        id: 'it9-c6', name: 'Chủ đề 6. Hướng nghiệp với Tin học', semester: 'hk2',
        units: [
          u('it9-b17', 'Bài 17. Tin học và thế giới nghề nghiệp', 'common', ['Nhận biết được các ngành nghề thuộc hướng Tin học ứng dụng và Khoa học máy tính ở bậc THPT.'], ['Phân tích được tầm quan trọng của Tin học trong mọi ngành nghề hiện đại.'], ['Định hướng lựa chọn môn học phù hợp ở cấp THPT.'])
        ]
      }
    ],

    10: [
      {
        id: 'it10-c1', name: 'Chủ đề 1. Máy tính và xã hội tri thức', semester: 'hk1',
        units: [
          u('it10-b1', 'Bài 1. Thông tin và xử lí thông tin', 'common', ['Nhận biết được sự khác nhau giữa thông tin và dữ liệu, các đơn vị đo dữ liệu (Bit, Byte, KB, MB, GB, TB).'], ['Phân tích được quá trình thu nhận, lưu trữ, xử lí và truyền thông tin.'], ['Tính toán quy đổi dung lượng lưu trữ trong tình huống thực tế.']),
          u('it10-b2', 'Bài 2. Vai trò của thiết bị thông minh và tin học đối với xã hội', 'common', ['Nhận biết được thiết bị thông minh và đặc trưng của cách mạng công nghiệp 4.0.'], ['Giải thích được vai trò của tin học và IoT trong phát triển kinh tế – xã hội.'], ['Lựa chọn thiết bị thông minh phù hợp nhu cầu học tập.']),
          u('it10-b3', 'Bài 3 & 4. Hệ nhị phân, dữ liệu văn bản, âm thanh và hình ảnh', 'common', ['Nhận biết được bảng mã ASCII, Unicode và khái niệm số hóa văn bản, âm thanh, hình ảnh.'], ['Chuyển đổi được số tự nhiên giữa hệ thập phân và hệ nhị phân (8 bit); cộng nhị phân cơ bản.'], ['Ước lượng dung lượng tệp ảnh/văn bản theo độ phân giải và độ sâu màu.'])
        ]
      },
      {
        id: 'it10-c2', name: 'Chủ đề 2. Mạng máy tính và Internet', semester: 'hk1',
        units: [
          u('it10-b8', 'Bài 8. Mạng máy tính trong cuộc sống hiện đại', 'common', ['Nhận biết được mạng LAN, mạng WAN, Internet và các dịch vụ điện toán đám mây (SaaS, PaaS, IaaS).'], ['Phân biệt được mạng LAN và Internet; nêu ưu điểm của điện toán đám mây và IoT.'], ['Lựa chọn giải pháp lưu trữ đám mây an toàn cho làm việc nhóm.']),
          u('it10-b9', 'Bài 9 & 10. An toàn trên không gian mạng & Thực hành phòng chống phần mềm độc hại', 'common', ['Nhận biết được các loại phần mềm độc hại (Virus, Worm, Trojan) và nguy cơ tấn công mạng.'], ['Giải thích được cơ chế lây lan và biện pháp phòng chống phần mềm độc hại, lừa đảo trực tuyến.'], ['Đề xuất phương án bảo vệ tài khoản và thiết bị cá nhân.'])
        ]
      },
      {
        id: 'it10-c3', name: 'Chủ đề 3. Đạo đức, pháp luật và văn hóa trong môi trường số', semester: 'hk1',
        units: [
          u('it10-b11', 'Bài 11. Ứng xử trên môi trường số. Nghĩa vụ tôn trọng bản quyền', 'common', ['Nhận biết được quy định bản quyền, giấy phép phần mềm và Luật An ninh mạng.'], ['Phân tích được hành vi vi phạm bản quyền và hành vi thiếu văn hóa trong không gian số.'], ['Xử lí tình huống thực tế về trích dẫn, sử dụng tài nguyên hợp pháp.'])
        ]
      },
      {
        id: 'it10-c4', name: 'Chủ đề 4. Ứng dụng tin học – Thiết kế đồ họa (Inkscape)', semester: 'hk1',
        units: [
          u('it10-b12', 'Bài 12 & 13. Phần mềm thiết kế đồ họa & Bổ sung đối tượng đồ họa', 'ICT', ['Nhận biết được sự khác nhau giữa ảnh bitmap (raster) và ảnh vectơ; giao diện Inkscape.'], ['Mô tả được cách tạo hình khối cơ bản và tô màu, viền cho đối tượng vectơ.'], ['Lựa chọn định dạng ảnh vectơ hoặc bitmap phù hợp mục đích thiết kế.']),
          u('it10-b14', 'Bài 14 & 15. Làm việc với đối tượng đường (Path) & Hoàn thiện sản phẩm đồ họa', 'ICT', ['Nhận biết được đối tượng đường (Path), điểm neo (Node) và các phép ghép hình (Union, Difference, Intersection).'], ['Giải thích được kết quả các phép biến đổi và ghép nối đối tượng đường.'], ['Thiết kế logo, biểu tượng hoặc áp phích tuyên truyền hoàn chỉnh.'])
        ]
      },
      {
        id: 'it10-c5', name: 'Chủ đề 5. Giải quyết vấn đề với sự trợ giúp của máy tính (Python)', semester: 'hk2',
        units: [
          u('it10-b16', 'Bài 16–18. Ngôn ngữ lập trình Python, Biến, Lệnh gán và Vào/ra dữ liệu', 'common', ['Nhận biết được quy tắc đặt tên biến, từ khóa, câu lệnh gán, hàm input(), print() và các kiểu dữ liệu int, float, str, bool.'], ['Chuyển đổi được biểu thức toán học sang Python và ép kiểu dữ liệu int(), float(), str().'], ['Viết đoạn chương trình Python nhập xuất và tính toán bài toán thực tế.']),
          u('it10-b19', 'Bài 19–21. Câu lệnh rẽ nhánh (if) và Câu lệnh lặp (for, while)', 'common', ['Nhận biết được cú pháp if, if-else, if-elif-else, vòng lặp for với range() và vòng lặp while.'], ['Xác định được kết quả đầu ra khi chạy tay một đoạn mã Python chứa rẽ nhánh hoặc vòng lặp.'], ['Viết đoạn mã Python giải bài toán kiểm tra điều kiện, tính tổng, tìm ước/số nguyên tố.']),
          u('it10-b22', 'Bài 22–26. Kiểu dữ liệu danh sách (list) và Xâu kí tự (string)', 'common', ['Nhận biết được chỉ số phần tử trong list/xâu và các hàm len(), append(), split(), join().'], ['Đọc hiểu được kết quả xử lí mảng (list) và xâu kí tự trong đoạn mã Python.'], ['Viết chương trình xử lí danh sách điểm hoặc chuẩn hóa xâu kí tự thực tế.']),
          u('it10-b27', 'Bài 27–32. Hàm (def), Phạm vi biến và Gỡ lỗi chương trình', 'common', ['Nhận biết được cách khai báo hàm def, tham số, giá trị trả về return và các loại lỗi (cú pháp, ngoại lệ, logic).'], ['Phân biệt được biến cục bộ, biến toàn cục và tìm lỗi sai trong chương trình Python.'], ['Xây dựng hàm tái sử dụng và kiểm thử chương trình với bộ dữ liệu test.'])
        ]
      },
      {
        id: 'it10-c6', name: 'Chủ đề 6. Hướng nghiệp với Tin học', semester: 'hk2',
        units: [
          u('it10-b33', 'Bài 33 & 34. Nghề thiết kế đồ họa máy tính & Nghề phát triển phần mềm', 'common', ['Nhận biết được đặc trưng công việc, phẩm chất và kĩ năng cần thiết của nghề thiết kế đồ họa và phát triển phần mềm.'], ['Phân tích được nhu cầu nhân lực và vai trò của hai nhóm nghề trong chuyển đổi số.'], ['Định hướng lựa chọn nghề nghiệp phù hợp năng lực cá nhân.'])
        ]
      }
    ],

    11: [
      {
        id: 'it11-c1', name: 'Chủ đề 1. Máy tính và xã hội tri thức', semester: 'hk1',
        units: [
          u('it11-b1', 'Bài 1 & 2. Hệ điều hành & Thực hành sử dụng hệ điều hành', 'common', ['Nhận biết được lịch sử, chức năng hệ điều hành máy tính cá nhân và thiết bị di động.'], ['Phân tích được mối quan hệ giữa phần cứng, hệ điều hành và phần mềm ứng dụng.'], ['Thực hiện các thao tác quản lí tệp, cấu hình hệ thống trên máy tính/điện thoại.']),
          u('it11-b3', 'Bài 3. Phần mềm nguồn mở và phần mềm chạy trên Internet', 'common', ['Nhận biết được phần mềm thương mại, phần mềm nguồn mở (giấy phép GNU GPL) và phần mềm trực tuyến.'], ['So sánh được ưu nhược điểm của phần mềm nguồn mở với phần mềm thương mại.'], ['Lựa chọn bộ phần mềm phù hợp với nhu cầu học tập, công việc.']),
          u('it11-b4', 'Bài 4 & 5. Bên trong máy tính & Kết nối máy tính với các thiết bị số', 'common', ['Nhận biết được chức năng CPU, RAM, ROM, bộ nhớ ngoài, cổng logic AND/OR/NOT và các cổng kết nối.'], ['Giải thích được thông số kĩ thuật phần cứng (GHz, RAM, SSD) và hoạt động mạch logic cơ bản.'], ['Tư vấn cấu hình máy tính hoặc xử lí kết nối thiết bị số ngoại vi.'])
        ]
      },
      {
        id: 'it11-c2', name: 'Chủ đề 2 & 3. Lưu trữ trực tuyến, Tìm kiếm và An toàn số', semester: 'hk1',
        units: [
          u('it11-b6', 'Bài 6–8. Lưu trữ chia sẻ tệp trực tuyến, Tìm kiếm thông tin & Email/Mạng xã hội', 'common', ['Nhận biết được dịch vụ lưu trữ đám mây (Google Drive, OneDrive), quyền chia sẻ và toán tử tìm kiếm.'], ['Sử dụng được toán tử tìm kiếm chính xác (ngoặc kép, filetype:, site:) và thiết lập phân quyền tệp.'], ['Tổ chức kho tài nguyên chia sẻ nhóm học tập an toàn.']),
          u('it11-b9', 'Bài 9. Giao tiếp an toàn trên Internet', 'common', ['Nhận biết được các hình thức lừa đảo trực tuyến, đánh cắp danh tính và bảo mật 2 lớp (2FA).'], ['Giải thích được biện pháp phòng tránh rủi ro khi giao tiếp qua email và mạng xã hội.'], ['Xử lí tình huống thực tế gặp tin nhắn/email giả mạo.'])
        ]
      },
      {
        id: 'it11-c4', name: 'Chủ đề 4. Giới thiệu các hệ cơ sở dữ liệu', semester: 'hk1',
        units: [
          u('it11-b10', 'Bài 10–12. Lưu trữ dữ liệu, Cơ sở dữ liệu (CSDL) và Hệ quản trị CSDL', 'common', ['Nhận biết được bài toán quản lí dữ liệu, khái niệm CSDL và Hệ quản trị CSDL (DBMS).'], ['Phân biệt được vai trò của CSDL và Hệ quản trị CSDL; tính toàn vẹn, tránh dư thừa dữ liệu.'], ['Xác định được thành phần hệ CSDL cho bài toán quản lí trường học.']),
          u('it11-b13', 'Bài 13. Cơ sở dữ liệu quan hệ', 'common', ['Nhận biết được khái niệm Bảng, Bản ghi, Trường, Khóa chính (PK) và Khóa ngoài (FK).'], ['Xác định được khóa chính, khóa ngoài và mối liên kết giữa các bảng.'], ['Thiết kế sơ bộ các bảng dữ liệu cho bài toán quản lí thư viện, học sinh.']),
          u('it11-b14', 'Bài 14. SQL – Ngôn ngữ truy vấn có cấu trúc', 'common', ['Nhận biết được câu lệnh SQL định nghĩa dữ liệu (CREATE TABLE) và truy vấn (SELECT ... FROM ... WHERE ...).'], ['Đọc hiểu được kết quả thực thi của câu lệnh SQL có WHERE, ORDER BY, INNER JOIN.'], ['Viết được câu lệnh truy vấn SQL lấy thông tin thống kê từ 1–2 bảng.']),
          u('it11-b15', 'Bài 15. Bảo mật và an toàn hệ cơ sở dữ liệu', 'common', ['Nhận biết được các biện pháp bảo mật hệ CSDL (phân quyền, mã hóa, nhật kí, sao lưu).'], ['Giải thích được ý nghĩa của phân quyền người dùng và sao lưu định kì.'], ['Đề xuất phương án bảo mật và sao lưu cho hệ quản lí nhỏ.'])
        ]
      },
      {
        id: 'it11-c5', name: 'Chủ đề 5. Hướng nghiệp với Tin học', semester: 'hk2',
        units: [
          u('it11-b16', 'Bài 16. Công việc quản trị cơ sở dữ liệu', 'common', ['Nhận biết được nhiệm vụ và kĩ năng cần thiết của nghề Quản trị cơ sở dữ liệu (DBA).'], ['Phân tích được vai trò của DBA trong cơ quan, doanh nghiệp chuyển đổi số.'], ['Liên hệ năng lực bản thân với định hướng nghề nghiệp lĩnh vực dữ liệu.'])
        ]
      },
      {
        id: 'it11-c6', name: 'Chủ đề 6. Thực hành tạo và khai thác cơ sở dữ liệu (Định hướng ICT)', semester: 'hk2',
        units: [
          u('it11-b17', 'Bài 17–20. Quản trị CSDL trên máy tính, tạo lập CSDL, bảng, khóa chính và khóa ngoài (HeidiSQL)', 'ICT', ['Nhận biết được các kiểu dữ liệu trong MySQL/HeidiSQL (INT, VARCHAR, DATE, FLOAT) và ràng buộc khóa.'], ['Mô tả được quy trình tạo CSDL, tạo bảng và thiết lập khóa ngoài (Foreign Key) trong HeidiSQL.'], ['Thiết kế và khởi tạo CSDL quan hệ chuẩn xác không lỗi khóa ngoài.']),
          u('it11-b21', 'Bài 21–24. Cập nhật, truy vấn liên kết đa bảng và sao lưu dữ liệu CSDL', 'ICT', ['Nhận biết được thao tác thêm/sửa/xóa bản ghi và xuất tệp sao lưu (.sql) trong HeidiSQL.'], ['Thực hiện được truy vấn liên kết đa bảng (JOIN) và cập nhật bảng có tham chiếu.'], ['Xử lí ràng buộc toàn vẹn và khôi phục (Restore) dữ liệu khi xảy ra sự cố.'])
        ]
      },
      {
        id: 'it11-c7', name: 'Chủ đề 7. Phần mềm chỉnh sửa ảnh và làm video (Định hướng ICT)', semester: 'hk2',
        units: [
          u('it11-b25', 'Bài 25–28. Chỉnh sửa ảnh số & Tạo ảnh động (GIMP)', 'ICT', ['Nhận biết được lớp ảnh (Layer), vùng chọn, công cụ chỉnh màu và khung hình ảnh động.'], ['Giải thích được tác dụng làm việc với Layer và bộ lọc màu sắc trên ảnh.'], ['Biên tập ảnh ghép hoặc ảnh động phục vụ truyền thông.']),
          u('it11-b29', 'Bài 29–31. Khám phá phần mềm làm phim & Biên tập phim/video (Shotcut)', 'ICT', ['Nhận biết được các thành phần giao diện phần mềm dựng phim (Timeline, Track âm thanh/hình ảnh).'], ['Mô tả được thao tác cắt ghép đoạn phim, chèn chuyển cảnh, chữ và âm thanh.'], ['Thiết kế kịch bản và dựng hoàn chỉnh video giới thiệu chủ đề.'])
        ]
      }
    ],

    12: [
      {
        id: 'it12-c1', name: 'Chủ đề 1. Máy tính và xã hội tri thức', semester: 'hk1',
        units: [
          u('it12-b1', 'Bài 1. Làm quen với Trí tuệ nhân tạo', 'common',
            ['Nhận biết được khái niệm Trí tuệ nhân tạo (AI) và các đặc trưng cơ bản (khả năng học, suy luận, nhận thức, hiểu ngôn ngữ, giải quyết vấn đề).'],
            ['Phân biệt được AI hẹp (ANI) và AI tổng quát (AGI); phân tích ứng dụng AI trong dịch máy, trợ lí ảo, nhận dạng khuôn mặt.'],
            ['Đánh giá tính phù hợp của ứng dụng AI trong các tình huống thực tiễn.']
          ),
          u('it12-b2', 'Bài 2. Trí tuệ nhân tạo trong khoa học và đời sống', 'common',
            ['Nhận biết được các lĩnh vực ứng dụng tiêu biểu của AI (y tế, giáo dục, giao thông, sản xuất).'],
            ['Phân tích được lợi ích của AI trong việc nâng cao chất lượng cuộc sống và khoa học.'],
            ['Cảnh báo được những rủi ro tiềm ẩn về đạo đức, quyền riêng tư, deepfake và định kiến dữ liệu khi ứng dụng AI.']
          )
        ]
      },
      {
        id: 'it12-c2', name: 'Chủ đề 2. Mạng máy tính và Internet', semester: 'hk1',
        units: [
          u('it12-b3', 'Bài 3. Một số thiết bị mạng thông dụng', 'common',
            ['Nhận biết được chức năng của Hub, Switch, Access Point (AP), Router và Modem.'],
            ['Phân biệt được vai trò của Switch (kết nối có dây trong mạng LAN) và Router (định tuyến giữa các mạng).'],
            ['Lựa chọn thiết bị mạng phù hợp để thiết kế mạng cho phòng học hoặc gia đình.']
          ),
          u('it12-b4', 'Bài 4. Giao thức mạng', 'common',
            ['Nhận biết được khái niệm giao thức mạng, địa chỉ IP (IPv4/IPv6), giao thức TCP/IP và hệ thống tên miền DNS.'],
            ['Giải thích được cơ chế hoạt động của hệ thống tên miền DNS (chuyển tên miền sang địa chỉ IP).'],
            ['Phân tích lỗi kết nối mạng liên quan đến cấu hình IP hoặc DNS.']
          ),
          u('it12-b5', 'Bài 5. Thực hành chia sẻ tài nguyên trên mạng', 'common',
            ['Nhận biết được quy trình chia sẻ thư mục và chia sẻ máy in trong mạng cục bộ (LAN).'],
            ['Phân biệt được quyền truy cập Read (Chỉ đọc) và Read/Write (Đọc và Ghi) khi chia sẻ thư mục.'],
            ['Thiết lập chia sẻ tài nguyên an toàn trong mạng nội bộ Tổ chuyên môn.']
          )
        ]
      },
      {
        id: 'it12-c3', name: 'Chủ đề 3. Đạo đức, pháp luật và văn hóa trong môi trường số', semester: 'hk1',
        units: [
          u('it12-b6', 'Bài 6. Giao tiếp và ứng xử trong không gian mạng', 'common',
            ['Nhận biết được ưu điểm, hạn chế của giao tiếp qua mạng và biểu hiện của tính nhân văn trong thế giới ảo.'],
            ['Giải thích được tác hại của ngôn từ thù ghét, bắt nạt qua mạng và tầm quan trọng của sự thấu cảm trực tuyến.'],
            ['Đề xuất cách ứng xử chuẩn mực, nhân văn trước xung đột hoặc tin giả trên mạng xã hội.']
          )
        ]
      },
      {
        id: 'it12-c4', name: 'Chủ đề 4. Giải quyết vấn đề với sự trợ giúp của máy tính (HTML & CSS)', semester: 'hk1',
        units: [
          u('it12-b7', 'Bài 7–9. HTML, Cấu trúc trang web, Định dạng văn bản và Tạo danh sách, Bảng', 'common',
            ['Nhận biết được cấu trúc tài liệu HTML (<html>, <head>, <body>) và các thẻ <h1>–<h6>, <p>, <ul>, <ol>, <table>, <tr>, <th>, <td>.'],
            ['Đọc hiểu được kết quả hiển thị trên trình duyệt của đoạn mã HTML tạo đề mục, danh sách hoặc bảng biểu.'],
            ['Viết hoặc chỉnh sửa được đoạn mã HTML trình bày nội dung văn bản và bảng dữ liệu theo yêu cầu.']
          ),
          u('it12-b10', 'Bài 10–12. Tạo liên kết, Chèn tệp tin đa phương tiện và Tạo biểu mẫu (Form)', 'common',
            ['Nhận biết được thẻ tạo siêu liên kết (<a href="...">), thẻ chèn ảnh/audio/video (<img>, <audio>, <video>) và thẻ biểu mẫu (<form>, <input>, <label>).'],
            ['Phân biệt được thuộc tính name, value, type (text, radio, checkbox, submit) trong biểu mẫu HTML.'],
            ['Thiết kế đoạn mã HTML tạo biểu mẫu đăng kí hoặc trang web nhúng đa phương tiện hoàn chỉnh.']
          ),
          u('it12-b13', 'Bài 13–15. Khái niệm CSS, Định dạng văn bản và Bộ chọn lớp (Class), Định danh (ID)', 'common',
            ['Nhận biết được 3 cách chèn CSS (inline, internal, external), cú pháp bộ chọn thẻ, .class và #id.'],
            ['Xác định được phần tử HTML chịu tác động và màu sắc/phông chữ hiển thị theo độ ưu tiên CSS.'],
            ['Viết quy tắc CSS định dạng tiêu đề, đoạn văn bản và nhóm phần tử dùng chung class.']
          ),
          u('it12-b16', 'Bài 16–18. Mô hình hộp (Box Model), Bố cục trang web với CSS', 'common',
            ['Nhận biết được các thành phần của Box Model (Content, Padding, Border, Margin) và thuộc tính display, position.'],
            ['Tính toán được kích thước hiển thị hoặc khoảng cách lề của phần tử từ quy tắc CSS.'],
            ['Thiết kế bố cục trang web (Header, Navigation, Content, Footer) bằng HTML kết hợp CSS.']
          )
        ]
      },
      {
        id: 'it12-c5', name: 'Chủ đề 5. Hướng nghiệp với Tin học', semester: 'hk2',
        units: [
          u('it12-b19', 'Bài 19–21. Dịch vụ sửa chữa bảo trì máy tính, Quản trị mạng & Ứng dụng Tin học trong các ngành', 'common',
            ['Nhận biết được nhiệm vụ của nhóm nghề Dịch vụ (kĩ thuật viên CNTT, bảo trì) và Quản trị (quản trị mạng, bảo mật hệ thống).'],
            ['Phân tích được nhu cầu nhân lực CNTT và sự kết hợp giữa Tin học với các ngành kinh tế, y tế, giáo dục.'],
            ['Định hướng lộ trình học tập và lựa chọn ngành nghề phù hợp năng lực bản thân.']
          )
        ]
      },
      {
        id: 'it12-c6', name: 'Chủ đề 6. Máy tính và xã hội tri thức – Kết nối thiết bị số (Định hướng ICT)', semester: 'hk2',
        units: [
          u('it12-b22', 'Bài 22 & 23. Thực hành kết nối các thiết bị số (USB, HDMI, Bluetooth, Mạng) (ICT)', 'ICT',
            ['Nhận biết được các cổng kết nối thông dụng (USB, HDMI, Type-C, Bluetooth, Wi-Fi) và thiết bị số ngoại vi (máy in, máy chiếu, tivi thông minh, camera).'],
            ['Giải thích được quy trình cài đặt driver, chia sẻ máy in qua mạng LAN và trình chiếu qua HDMI/không dây (Windows + P).'],
            ['Xử lí được sự cố kết nối giữa máy tính với các thiết bị số trong phòng học.']
          )
        ]
      },
      {
        id: 'it12-c7', name: 'Chủ đề 7. Ứng dụng Tin học – Sử dụng công cụ tạo trang web (Định hướng ICT)', semester: 'hk2',
        units: [
          u('it12-b24', 'Bài 24–27. Phần mềm tạo trang web, Xây dựng phần đầu, phần thân, thanh điều hướng và chân trang (ICT)', 'ICT',
            ['Nhận biết được quy trình lập kế hoạch xây dựng website và cấu trúc Header, Navigation bar, Content, Footer.'],
            ['Phân biệt được vai trò của trang chủ, trang chuyên mục và thanh điều hướng trong phần mềm tạo web kéo-thả.'],
            ['Thiết kế cấu trúc website hợp lí cho tổ chuyên môn hoặc câu lạc bộ nhà trường.']
          ),
          u('it12-b28', 'Bài 28–30. Tạo liên kết, nhúng đa phương tiện, biểu mẫu và xuất bản website (ICT)', 'ICT',
            ['Nhận biết được thao tác gắn siêu liên kết nội bộ/ngoài, nhúng bản đồ, video, Google Form và nút Xuất bản (Publish).'],
            ['Giải thích được các thiết lập quyền xem khi xuất bản website hoàn chỉnh.'],
            ['Hoàn thiện và xuất bản website hoàn chỉnh phục vụ thực tiễn.']
          )
        ]
      }
    ]
  };

  ExamApp.Curriculum.it = itCurriculum;
})();
