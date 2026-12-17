# Viet Humanizer Studio v5.0 (`viet-humanizer`)

Hệ thống Antigravity **khép kín 100%** chuyên viết lại nội dung ChatGPT / Gemini sang tiếng Việt chuẩn người thật cho **SEO, Blog và Phân tích Bất động sản** với 3 mục tiêu song hành: **0% AI (`False-Flag Risk <= 12%`)**, **0% Đạo văn (DeepSearch™)** và **100% chuẩn Google E-E-A-T & AI Overviews**.

## Kiến trúc 5 Trục Khép kín + Check Đạo Văn v5.0

1. **Agent chính (`viet-humanizer` Director):** Audit bản gốc 5 trục, bóc **Fact-Sheet + Bản đồ Query Fan-Out** cách ly (khóa cứng 100% số liệu, địa chỉ, pháp lý, từ khóa SEO), nghiệm thu cuối và xuất Dashboard HTML.
2. **Subagent 1 — `humanizer-editor`:** Chỉ đọc Fact-Sheet (không nhìn văn bản AI gốc), viết mới theo 10 luật thép v5.0 (Answer-First, nhịp đoạn đa tầng, 0 bow-tie, 0 echo, 0 nguồn mơ hồ, 0 hype YMYL).
3. **Bộ đo cục bộ 5 trục (`analyze_human_score.py`):** Quetext (trực diện & dữ kiện) · GPTZero (nhịp câu/đoạn & Weak-Spot) · Turnitin (chống lặp & Entropy) · Google E-E-A-T (phân rã 4 trụ Experience/Expertise/Authoritativeness/Trust) · SEO & AI Overviews Readiness.
4. **Subagent 2 — `ai-critic`:** Phản biện độc lập 7 hạng mục (5 chống báo oan AI + 2 chuẩn Google E-E-A-T / People-First) trước khi bàn giao.
5. **Check Đạo Văn DeepSearch™ (`check_plagiarism.py` v5.0):** Đối chiếu 2 lớp **Exact Match** (4-gram + chuỗi liên tiếp `>= 6` từ) và **Fuzzy Paraphrase** (containment từ khóa + Dice + trigram) — hỗ trợ cả **So sánh nguồn trực tiếp (`--compare` file/URL, bỏ header/menu/footer)** lẫn **Quét Web (`--web`: Wikipedia VI/EN + Serper/Gemini Grounding)** và lọc `--exclude-urls`.
6. **Dashboard Scorecard (`render_scorecard.py`):** Báo cáo HTML trực quan 5 trục + 4 trụ E-E-A-T + nút copy 1 chạm.

## Cách sử dụng hằng ngày

- `"Humanize bài này theo giọng bds-thuc-dia v5.0 chuẩn 0% AI & E-E-A-T, giữ từ khóa chính: [từ khóa]"`
- `"Check đạo văn bài này (DeepSearch Web / so sánh với URL bài đối thủ)"`
- `"Kiểm tra 5 trục (0% AI + Google E-E-A-T + AI Overviews) cho bài viết này"`
