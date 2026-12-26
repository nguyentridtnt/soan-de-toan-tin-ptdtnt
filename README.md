# Hệ thống Soạn Ma trận – Bảng đặc tả – Đề kiểm tra GDPT 2018 (CV 7991)

**Đơn vị:** Tổ Toán – Tin, Trường Phổ thông Dân tộc Nội trú tỉnh Tây Ninh  
**Địa chỉ sử dụng trực tuyến:** https://nguyentridtnt.github.io/soan-de-toan-tin-ptdtnt/

Ứng dụng web phục vụ giáo viên biên soạn trọn bộ hồ sơ đề kiểm tra định kì theo **Công văn 7991/BGDĐT-GDTrH** (chương trình GDPT 2018), tích hợp **Ngân hàng câu hỏi Đám mây dùng chung**, **Trợ lý AI**, **Quy trình duyệt Tổ chuyên môn**, **Phiếu tô trắc nghiệm 2025**, **Đề Online tự chấm cho học sinh nội trú** và **Phân tích phổ điểm – Phụ đạo**.

---

## 1. Bắt đầu nhanh cho Giáo viên

1. **Đăng nhập bằng tài khoản Gmail:**
   - Truy cập địa chỉ web và bấm **Đăng nhập bằng tài khoản Gmail**.
   - Với tài khoản đăng nhập lần đầu, hệ thống tự động gửi yêu cầu phê duyệt tới Quản trị viên / Tổ trưởng (`Nguyentridtnt01@gmail.com`).
   - Ngay khi Tổ trưởng bấm **✅ Duyệt**, màn hình sẽ tự động mở khóa vào toàn bộ ứng dụng.
2. **Cài đặt 1 API Key AI dùng chung (chỉ nhập 1 lần):**
   - Mở tab đầu tiên **⚙️ Tài khoản & Cài đặt**.
   - Dán 1 khóa API Key (khuyên dùng **Google Gemini miễn phí** tạo tại https://aistudio.google.com/apikey, hoặc hỗ trợ ChatGPT / Claude / Groq / OpenRouter) rồi bấm **💾 Lưu API Key**.
   - Khóa được lưu cục bộ trên trình duyệt của giáo viên và dùng xuyên suốt cho mọi tính năng AI & OCR PDF ở tất cả các tab.
3. **Gợi ý hướng dẫn trực tiếp khi rê chuột & Sổ tay tích hợp:**
   - Khi rê chuột vào bất kỳ nút bấm, bộ lọc hay mục nào trên trang, khung gợi ý nổi sẽ giải thích cụ thể tác dụng của mục đó (có thể bật/tắt trong nút **📘 Hướng dẫn** trên thanh tiêu đề hoặc trong **⚙️ Tài khoản & Cài đặt**).

---

## 2. Cấu trúc 7 Tab chức năng

| Tab | Tên mục | Chức năng chính |
| :---: | :--- | :--- |
| **⚙️** | **Tài khoản & Cài đặt** | Đăng nhập/đăng xuất Gmail, cài 1 API Key AI dùng chung, đồng bộ **Hồ sơ đề Đám mây & Quy trình duyệt Tổ chuyên môn**, sao lưu/khôi phục `.json`, bật/tắt gợi ý rê chuột và khu **Quản trị duyệt/xóa tài khoản** (riêng Tổ trưởng). |
| **1** | **Thiết lập & Thang điểm** | Chọn Môn (Toán, Tin học...), Khối lớp (6–12), Học kì, bộ SGK thống nhất, phạm vi Bài học và áp dụng mẫu chuẩn CV 7991 (tỷ lệ **40% Biết – 30% Hiểu – 30% Vận dụng**, 4 dạng câu hỏi). |
| **2** | **Phụ lục I: Ma trận** | Phân bổ số câu theo từng Bài học × 4 dạng câu hỏi (TN 4 chọn, Đúng/Sai, Trả lời ngắn, Tự luận) × 3 mức độ nhận thức. Hỗ trợ tự phân bổ, AI gợi ý theo trọng tâm SGK và kiểm tra tự động Tổng điểm = `10,0`. |
| **3** | **Phụ lục II: Bảng đặc tả** | Tự động điền Yêu cầu cần đạt (YCCĐ) chuẩn GDPT 2018 theo Ma trận, gắn mã vị trí câu hỏi (`C1`, `ĐS1`, `TLN1`, `TL1`...) và tích hợp Sổ tay tra cứu YCCĐ. |
| **4** | **Đề gốc & Trộn mã đề** | Soạn đồng bộ **Đề chính thức** & **Đề dự phòng**, bốc tự động từ Ngân hàng (lọc `✅ Chuẩn Tổ` & tránh lặp 12 tháng), **AI sinh bổ sung lỗ hổng**, **Rà soát câu trùng + AI thay thế đồng bộ Ma trận/Đặc tả**, **AI chuẩn hóa LaTeX**, trộn nhiều mã đề, xem trước khổ giấy A4, **Chốt đề đã thi (12 tháng)** và **Gửi Tổ trưởng duyệt**. |
| **5** | **Xuất Word / Excel & Ôn tập** | Xuất trọn bộ Word (`.docx` công thức **OMML / MathType**), Biên bản phản biện, Excel chấm thi (`.xlsx`), **Phiếu tô trắc nghiệm chuẩn 2025**, **Đề Online tự chấm (.html)** gửi Zalo cho học sinh PTDTNT, **Azota (.txt)**, **Google Forms / Quizizz (.csv)** và **Phân tích phổ điểm → Sinh Phiếu phụ đạo**. |
| **6** | **Ngân hàng câu hỏi** | Kho câu hỏi Đám mây dùng chung (tự đồng bộ Firestore cho lần sử dụng sau), kéo-thả nhiều file PDF/Word cùng lúc (hỗ trợ định dạng iExam + AI OCR), **Rà soát câu hỏi trùng nội dung**, **🗺️ Bản đồ độ phủ** (sao chép phân công Tổ gửi Zalo) và phân quyền **`✅ Chuẩn Tổ` vs `📝 Bản nháp`**. |

---

## 3. Hướng dẫn riêng cho Tổ trưởng / Quản trị viên (`Nguyentridtnt01@gmail.com`)

- **Duyệt / Thu hồi / Xóa tài khoản Gmail:** Vào **⚙️ Tài khoản & Cài đặt** → mục *Quản trị: Duyệt & Xóa tài khoản người dùng*. Biểu tượng thông báo đỏ trên thanh tiêu đề sẽ tự cập nhật khi có tài khoản mới hoặc hồ sơ đề chờ duyệt.
- **Duyệt Hồ sơ đề Tổ chuyên môn trực tuyến:** Mở mục *☁️ Hồ sơ đề trên Đám mây* → bấm **📂 Mở kiểm tra** để xem đầy đủ Ma trận – Đặc tả – Đề của giáo viên → bấm **✅ Duyệt chốt in** hoặc **✏️ Nhận xét / Yêu cầu sửa**.
- **Kiểm duyệt câu hỏi `✅ Chuẩn Tổ`:** Tại **Tab 6: Ngân hàng câu hỏi**, lọc trạng thái `📝 Bản nháp` để thẩm định và duyệt từng câu hoặc duyệt hàng loạt sang `✅ Chuẩn Tổ`.
- **Phân công bổ sung Ngân hàng:** Mở **🗺️ Bản đồ độ phủ** tại Tab 6 để xem các bài còn thiếu câu hỏi và sao chép danh sách phân công dán thẳng vào nhóm Zalo Tổ Toán – Tin.

---

## 4. Sử dụng Ngoại tuyến (Offline)

Ứng dụng được viết bằng HTML/CSS/JavaScript thuần (không cần cài đặt máy chủ hay công cụ build), có thể chạy trực tiếp không cần Internet:

- **Windows:** Nhấp đúp vào tệp `Mo_Ung_Dung.bat` để mở nhanh trong trình duyệt.
- **macOS / Linux:** Mở trực tiếp tệp `index.html` bằng Chrome / Edge / Firefox.

> **Lưu ý:** Khi mở trực tiếp dưới dạng tệp cục bộ (`file://`), ứng dụng không yêu cầu đăng nhập Gmail và lưu dữ liệu trên trình duyệt cục bộ. Khi truy cập qua địa chỉ web HTTPS, hệ thống bật cổng đăng nhập Gmail và đồng bộ thời gian thực với cơ sở dữ liệu Firestore dùng chung (`soan-de-bank-db`).

---

## 5. Bảo mật & Lưu trữ dữ liệu

- **Xác thực & Phân quyền:** Google Sign-In kết hợp Firebase Firestore Security Rules kiểm soát chặt quyền truy cập theo trạng thái duyệt tài khoản (`approved`), quyền sở hữu câu hỏi/hồ sơ đề và quyền quản trị duy nhất của Tổ trưởng.
- **An toàn API Key AI:** API Key được lưu trong `localStorage` của trình duyệt người dùng, không lưu trên máy chủ trung gian và không bị đưa vào tệp sao lưu `.json`.
- **Tự động lưu liên tục:** Mọi thay đổi hồ sơ đề và ngân hàng được tự động lưu ngay lập tức (kể cả khi chuyển ứng dụng hoặc đóng tab trên điện thoại/Zalo).
