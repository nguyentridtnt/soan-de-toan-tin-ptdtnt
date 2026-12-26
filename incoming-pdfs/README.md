# Thư mục nhận đề PDF / Word / TeX tự động cập nhật ngân hàng

Thầy cô chỉ cần **tải lên (Upload files)** tệp `.pdf`, `.docx`, `.tex` hoặc `.txt` vào thư mục này trên GitHub (nhánh `main`).

Ngay sau khi tệp được đẩy lên GitHub:
1. **GitHub Actions** (`.github/workflows/auto-ingest-pdf.yml`) sẽ tự động chạy `scripts/ingest_pdf_bank.py`.
2. Hệ thống tự nhận diện **môn học, khối lớp, 4 dạng câu hỏi (NLC, Đúng–Sai, Trả lời ngắn, Tự luận), đáp án, lời giải và mức độ nhận thức**, đồng thời **lọc trùng lặp** bằng mã băm SHA-256.
3. Câu hỏi mới sẽ được gộp vào `data/shared-bank.json` và đẩy tự động về web **https://nguyentridtnt.github.io/soan-de-toan-tin-ptdtnt/**.
4. Mọi giáo viên (kể cả người từng mở web trước đó) khi tải lại trang đều tự động nhận được các câu hỏi mới mà không mất câu hỏi cục bộ tự soạn.

> **Gợi ý đặt tên tệp:** Đặt rõ môn và lớp (ví dụ: `Toan_12_DeGK1.pdf`, `Tin_11_HK2.docx`) để bộ đọc tự nhận diện chính xác 100%.
> Nếu PDF là **bản scan/ảnh hoặc công thức MathType phức tạp**, thầy cô nên kéo thả trực tiếp vào **Tab 6 trên web** và bật tùy chọn **AI OCR** để đạt độ chính xác cao nhất.
