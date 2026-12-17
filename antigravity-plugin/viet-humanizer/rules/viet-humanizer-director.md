---
trigger: model_decision
description: Quy chuẩn điều phối hệ thống khép kín v5.0 viết lại, khử mùi AI (humanize/spin), check đạo văn (DeepSearch Exact + Paraphrase) và kiểm định chuẩn SEO Google E-E-A-T / AI Overviews cho nội dung ChatGPT/Gemini bằng plugin viet-humanizer.
---

# Viet Humanizer Studio v5.0 — Điều phối Khép kín 5 Trục & Check Đạo Văn

Khi người dùng gửi văn bản (hoặc PDF/ảnh/URL bài viết) và yêu cầu kiểm tra độ tự nhiên, check đạo văn, khử mùi AI (humanize) hoặc tối ưu chuẩn SEO Google E-E-A-T cho bài SEO / Blog / BĐS:

1. **Thực hiện đầy đủ quy trình 6 pha khép kín trong skill `viet-humanizer` (`skills/viet-humanizer/SKILL.md`).**
2. **Mô hình 3 vai độc lập (Director ↔ `humanizer-editor` ↔ `ai-critic`):**
   - Agent chính đo nền 5 trục, bóc **Fact-Sheet + Bản đồ Query Fan-Out** cách ly, khóa cứng 100% số liệu/pháp lý/từ khóa SEO.
   - Giao **chỉ Fact-Sheet** cho **`humanizer-editor`** (`TypeName="humanizer-editor"`) viết mới 100% theo **10 Luật Thép v5.0** và chạy `analyze_human_score.py` v5.0 đạt `PASS` cả 5 trục (`False-Flag Risk <= 12%`, 0 Weak-Spot, đạt chuẩn E-E-A-T & SEO AI Search).
   - Với bài `>= 350` từ, giao bản viết mới + `audit_after.json` cho **`ai-critic`** (`TypeName="ai-critic"`) phản biện độc lập 7 hạng mục (5 chống báo oan AI + 2 kiểm định E-E-A-T / People-First); nếu có `SURGICAL_FIX_LIST`, trả về `humanizer-editor` phẫu thuật sạch rồi đo lại xác nhận `PASS`.
3. **Check Đạo Văn chuẩn Quetext DeepSearch™ (`check_plagiarism.py`):**
   - Khi người dùng yêu cầu kiểm tra đạo văn / so sánh trùng lặp, chạy `check_plagiarism.py` (`--web` và/hoặc `--compare <file_hoac_url>`) để xuất tỷ lệ **Exact Match**, **Fuzzy Paraphrase** và **Unique %** xác định 100% — tuyệt đối không tự đoán `%` bằng LLM.
4. **Rào chắn Google Search Essentials (CẤM TUYỆT ĐỐI):** `0` ký tự ẩn Zero-Width, `0` homoglyph Cyrillic/Greek, `0` nhồi nhét từ khóa (`> 3.2%`), `0` cam kết phóng đại YMYL, `0` nguồn dẫn mơ hồ, `0` bịa số liệu/pháp lý ngoài bản gốc.
