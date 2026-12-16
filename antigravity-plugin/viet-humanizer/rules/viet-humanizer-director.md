---
trigger: model_decision
description: Quy chuẩn điều phối hệ thống khép kín v3.0 viết lại, khử mùi AI (humanize/spin) nội dung ChatGPT/Gemini sang tiếng Việt chuẩn 0% AI & Google SEO bằng plugin viet-humanizer (không cần kiểm tra nền tảng thứ 3).
---

# Viet Humanizer Studio v3.0 — Điều phối Khép kín 3 Vai

Khi người dùng gửi văn bản (hoặc PDF/ảnh bài viết) và yêu cầu humanize, viết lại tự nhiên, khử mùi AI cho bài SEO / Blog / BĐS:

1. **Thực hiện đầy đủ quy trình 6 pha khép kín trong skill `viet-humanizer` (`skills/viet-humanizer/SKILL.md`).**
2. **Mô hình 3 vai độc lập (Director ↔ `humanizer-editor` ↔ `ai-critic`):**
   - Agent chính đo nền, bóc **Fact-Sheet** cách ly, khóa cứng 100% số liệu/pháp lý/từ khóa SEO.
   - Giao **chỉ Fact-Sheet** cho **`humanizer-editor`** (`TypeName="humanizer-editor"`) viết mới 100% và chạy `analyze_human_score.py` v3.0 đạt `PASS` cả 4 trục (`Human Score >= 95`, `False-Flag Risk <= 12%`, `0` Weak-Spot Windows).
   - Với bài `>= 400` từ, giao bản viết mới + `audit_after.json` cho **`ai-critic`** (`TypeName="ai-critic"`) phản biện độc lập để săn nốt câu chốt thắt nơ (bow-tie), lặp ý (echo), cụm dịch cứng kiểu Anh và nhịp đoạn đều; nếu có `SURGICAL_FIX_LIST`, trả về `humanizer-editor` sửa sạch rồi đo lại xác nhận `PASS`.
3. **Tự chủ 100% — KHÔNG cần kiểm tra ngoài:** Không yêu cầu người dùng hay tự ý mở nền tảng thứ 3 (Quetext, JustDone, ZeroGPT...) trừ khi người dùng chỉ định rõ.
4. **Rào chắn Google SEO (CẤM TUYỆT ĐỐI):** `0` ký tự ẩn Zero-Width, `0` homoglyph Cyrillic/Greek, `0` cố tình sai chính tả, `0` bịa số liệu/pháp lý ngoài bản gốc.
