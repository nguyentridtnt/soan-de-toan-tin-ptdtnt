# Thư mục nhận đề PDF / Word / TeX tự động cập nhật ngân hàng

Thầy cô chỉ cần **tải lên (Upload files)** tệp `.pdf`, `.docx`, `.tex` hoặc `.txt` vào thư mục này trên GitHub (nhánh `main`).

Ngay sau khi tệp được đẩy lên GitHub:
1. **GitHub Actions** (`.github/workflows/auto-ingest-pdf.yml`) sẽ tự động chạy `scripts/ingest_pdf_bank.py`.
2. Hệ thống tự nhận diện **môn học, khối lớp, 4 dạng câu hỏi (NLC, Đúng–Sai, Trả lời ngắn, Tự luận), đáp án, lời giải và mức độ nhận thức**, đồng thời **lọc trùng lặp** bằng mã băm SHA-256.
3. Câu hỏi mới sẽ được gộp vào `data/shared-bank.json` và đẩy tự động về web **https://nguyentridtnt.github.io/soan-de-toan-tin-ptdtnt/**.
4. Mọi giáo viên (kể cả người từng mở web trước đó) khi tải lại trang đều tự động nhận được các câu hỏi mới mà không mất câu hỏi cục bộ tự soạn.

> **Gợi ý đặt tên tệp:** Đặt rõ môn và lớp (ví dụ: `Toan_12_DeGK1.pdf`, `Tin_11_HK2.docx`) để bộ đọc tự nhận diện chính xác 100%.

## Xử lý PDF xuất từ iExam (dạng ảnh nguyên trang)

Các tệp PDF tải từ **iExam** (ví dụ `TongHop_LoiGiai-*.pdf`) được lưu dạng ảnh chụp từng trang (không có lớp văn bản).
- **Cách 1 (tự động trên GitHub Actions):** Vào **Settings → Secrets and variables → Actions → New repository secret**, tạo secret tên `GEMINI_API_KEY` (dán API Key Google Gemini miễn phí). Khi đó, mỗi lần tải PDF iExam vào `incoming-pdfs/`, `scripts/ingest_pdf_bank.py` sẽ tự gọi Gemini Vision OCR để trích xuất toàn bộ câu hỏi, đáp án bảng đầu trang, lời giải và công thức LaTeX vào `data/shared-bank.json`.
- **Cách 2 (trực tiếp trên web):** Kéo thả PDF vào **Tab 6** trên trang web, dán `GEMINI_API_KEY` vào thanh nhập khóa ngay trong khung kéo thả và bật **Tự dùng AI OCR**.

