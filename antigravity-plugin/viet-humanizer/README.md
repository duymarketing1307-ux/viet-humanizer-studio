# Viet Humanizer Studio v3.0 (`viet-humanizer`)

Hệ thống Antigravity **khép kín 100% (không cần API key rời, không cần check lại trên bất kỳ nền tảng thứ 3 nào)** chuyên viết lại nội dung ChatGPT / Gemini sang tiếng Việt chuẩn người thật cho **SEO, Blog và Phân tích Bất động sản** với mục tiêu **0% AI & Nguy cơ bị báo oan (`False-Flag Risk`) `<= 12%`**.

## Kiến trúc Khép kín 3 Vai & 4 Trục Kiểm định Cục bộ (v3.0)

1. **Agent chính (`viet-humanizer` Director):** Audit bản gốc, bóc **Fact-Sheet** cách ly (khóa cứng 100% số liệu, địa chỉ, pháp lý, từ khóa SEO), nghiệm thu cuối và xuất Dashboard HTML.
2. **Subagent 1 — `humanizer-editor` (Biên tập viên viết mới cách ly):** Chỉ đọc Fact-Sheet (không nhìn văn bản AI gốc), viết mới theo 8 luật thép v3.0: chủ thể hành động + động từ trực diện, **nhịp đoạn đa tầng (`1` đến `4–5` câu/đoạn)**, `0` câu chốt thắt nơ (bow-tie), `0` lặp ý liền kề (echo), xoay vòng 6 kiểu mở câu, `>= 75%` câu có mỏ neo dữ kiện thật.
3. **Bộ đo cục bộ 4 trục (`analyze_human_score.py` v3.0):**
   - **Trục 1 (chuẩn Quetext):** Chủ thể & động từ trực diện, mật độ dữ kiện thật, `0` giọng răn dạy/copywriter, `0` danh từ đệm.
   - **Trục 2 (chuẩn GPTZero):** Burstiness nhịp câu + biến thiên số câu/đoạn + `0` vùng trượt đều nhịp (`Sliding-Window Weak-Spot`).
   - **Trục 3 (chuẩn Turnitin/Originality):** Chống câu chốt thắt nơ (`bow-tie`), chống lặp ý liền kề (`echo`), Shannon Entropy loại mở câu, MATTR và trùng 3-gram `<= 20%`.
   - **Trục 4 (chuẩn Google SEO & E-E-A-T):** `0` ký tự ẩn Zero-Width, `0` homoglyph, `100%` số liệu & từ khóa SEO mật độ an toàn.
4. **Subagent 2 — `ai-critic` (Kiểm duyệt viên Phản biện độc lập):** Đọc mù bài viết mới + báo cáo 4 trục để săn nốt các điểm yếu tinh vi (cụm dịch cứng từ tiếng Anh, echo ngữ nghĩa, câu chốt đuôi) và gửi danh sách phẫu thuật cho `humanizer-editor` xử lý triệt để trước khi bàn giao.
5. **Dashboard Scorecard v3.0 (`render_scorecard.py`):** Báo cáo HTML trực quan hiển thị đồng hồ độ tự nhiên, huy hiệu `False-Flag Risk %`, 4 thanh trục kiểm định, bản đồ nhiệt vùng trượt 6 câu, biểu đồ nhịp đoạn/nhịp câu và nút copy 1 chạm (Markdown / Plain Text).

## Cách sử dụng hằng ngày

Chỉ cần dán bài viết (hoặc tải file PDF/ảnh) vào Antigravity và nhắn:
- `"Humanize bài này theo giọng bds-thuc-dia, giữ từ khóa chính: [từ khóa]"`
- `"Viết lại bài SEO này chuẩn 0% AI (giọng bao-chi-seo)"`
