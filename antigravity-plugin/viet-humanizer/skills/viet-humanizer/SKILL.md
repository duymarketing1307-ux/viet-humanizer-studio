---
name: viet-humanizer
description: >-
  Hệ thống khép kín v3.0 viết lại và tự nhiên hóa nội dung AI (ChatGPT, Gemini) sang tiếng Việt
  chuẩn người thật mục tiêu 0% AI & nguy cơ báo oan <= 12% cho bài SEO, Blog và Phân tích BĐS —
  tự kiểm định nội tại 4 trục (Quetext · GPTZero · Turnitin/Originality · Google E-E-A-T) kèm
  máy quét điểm yếu cửa sổ trượt (Weak-Spot) và vòng phản biện độc lập qua subagent ai-critic,
  không cần kiểm tra lại trên bất kỳ nền tảng thứ 3 nào.
---

# Viet Humanizer Studio v3.0 (`viet-humanizer`) — Hệ Thống Khép Kín 4 Trục

Skill tự chủ hoàn toàn để biến bản nháp ChatGPT/Gemini thành bài viết tiếng Việt đạt chuẩn **0% AI nội tại**, nguy cơ bị báo oan **`False-Flag Risk <= 12%`**, **100% an toàn Google SEO (E-E-A-T)** — không cần dựa vào bất kỳ công cụ kiểm tra bên thứ 3 nào.

## Hệ sinh thái nội tại v3.0

Thư mục cài đặt chuẩn của plugin trên mọi máy: `~/.gemini/config/plugins/viet-humanizer/` *(Windows: `%USERPROFILE%\.gemini\config\plugins\viet-humanizer\`)*.

- **Bộ đo 4 trục & Weak-Spot Engine (Python thuần, chạy offline):**
  [analyze_human_score.py](./scripts/analyze_human_score.py)
- **Tầng dịch chuyển từ vựng tự nhiên (tùy chọn):**
  [perturb_humanizer.py](./scripts/perturb_humanizer.py)
- **Dashboard Scorecard 4 trục v3.0 (HTML offline):**
  [render_scorecard.py](./scripts/render_scorecard.py)
- **Tham chiếu v3.0:** [ai_cliches_vi.md](./references/ai_cliches_vi.md) · [voice_profiles.md](./references/voice_profiles.md)
- **2 Subagent độc lập:**
  - `humanizer-editor` *(Biên tập viên viết mới cách ly từ Fact-Sheet)*
  - `ai-critic` *(Kiểm duyệt viên phản biện độc lập săn Weak-Spot, Bow-tie, Echo và cụm dịch cứng)*

---

## Rào chắn bắt buộc

1. **CẤM thủ thuật bẩn Google phạt:** `0` ký tự ẩn `Zero-Width`, `0` ký tự Cyrillic/Greek (homoglyph), `0` lỗi chính tả cố ý.
2. **KHÔNG dùng công cụ kiểm tra bên thứ 3:** Toàn bộ kiểm định & loại bỏ điểm yếu (Weak-Spot) thực hiện khép kín 100% bằng `analyze_human_score.py` v3.0 + subagent `ai-critic`.
3. **KHÔNG bịa số liệu / KHÔNG sai lệch pháp lý:** Khóa 100% địa chỉ, diện tích, mốc ngày/năm, tên cơ quan/pháp nhân, nguồn trích dẫn và từ khóa SEO.
4. **TUYỆT ĐỐI cách ly nguồn AI:** Cả `humanizer-editor` lẫn `ai-critic` đều KHÔNG đọc câu chữ gốc trong `source.txt`.

---

## Quy trình Khép Kín 6 Pha (v3.0)

Lưu toàn bộ file phiên chạy tại `<Artifact Directory Path>/scratch/<ten_bai>/` (`source.txt`, `fact_sheet.md`, `draft_final.md`, `audit_before.json`, `audit_after.json`, `scorecard.html`).

### Pha 0: Nhận đầu vào & Audit gốc (Baseline 4 trục)
1. Lưu văn bản người dùng gửi (text hoặc trích xuất từ PDF/ảnh) vào `source.txt`. Xác định giọng văn (mặc định `bds-thuc-dia` cho BĐS, `bao-chi-seo` cho SEO/Blog) và từ khóa SEO chính.
2. Chạy đo nền 4 trục *(Windows PowerShell dùng `$env:USERPROFILE` với `python` hoặc `py -3`; macOS/Linux dùng `python3 "$HOME/.gemini/config/plugins/viet-humanizer/skills/viet-humanizer/scripts/analyze_human_score.py"`)*:
   ```powershell
   python "$env:USERPROFILE\.gemini\config\plugins\viet-humanizer\skills\viet-humanizer\scripts\analyze_human_score.py" --input "<scratch>/source.txt" --keywords "<kw1,kw2>" --json-out "<scratch>/audit_before.json"
   ```

### Pha 1: Bóc Fact-Sheet Cách Ly (Khóa 100% Sự Kiện)
Tạo `<scratch>/fact_sheet.md` (KHÔNG copy câu văn AI gốc) gồm:
- `VOICE_PROFILE` & `TARGET_LENGTH`
- `SEO_KEYWORDS`
- `PROTECTED_FACTS` (mọi con số, ngày/năm, địa chỉ, pháp nhân, nguồn tin, ranh giới pháp lý)
- `RAW_FACTS_BY_ANGLE` (mảnh thông tin nguyên tử đã đảo khung — bỏ hoàn toàn khung `Thứ nhất..Thứ tư`, bỏ mở bài/kết bài sáo rỗng)
- `V3_ZERO_AI_BLUEPRINT`: Chủ thể cụ thể + động từ trực diện; **nhịp đoạn đa tầng** (bài dài `>= 600` từ bắt buộc có đoạn 1 câu xen đoạn 2–3 câu và đoạn 4–5 câu); `0` câu chốt thắt nơ (bow-tie); `0` cặp câu lặp ý liền kề (echo); xoay vòng 6 kiểu mở câu trong từng cửa sổ 6 câu; `>= 75%` câu có mỏ neo dữ kiện thật; có trích dẫn `"..."` và chú thích `(...)`; `0` giọng răn dạy, `0` câu hỏi tu từ, `0` châm ngôn rỗng, `0` danh từ trừu tượng đệm.

### Pha 2: Viết mới Cách ly qua `humanizer-editor`
- Với bài `>= 150` từ: gọi `invoke_subagent` với `TypeName="humanizer-editor"`. **CHỈ cho đọc `fact_sheet.md`** (cấm đọc `source.txt`, chỉ truyền đường dẫn `source.txt` cho `--source` của script đo).
- `humanizer-editor` tự chạy vòng lặp `analyze_human_score.py` v3.0 tối đa 3 lần cho tới khi `overall_status == "PASS"` (`Human Score >= 95`, `False-Flag Risk <= 12%`, cả 4 trục `>= 90`, `0` Weak-Spot Windows).
- Với đoạn ngắn `< 150` từ: viết trực tiếp từ `fact_sheet.md` theo đúng 8 luật thép v3.0 và chạy `analyze_human_score.py` v3.0 đến khi `PASS`.

### Pha 3: Kiểm định Độc lập 4 Trục (Python v3.0)
Xác minh kết quả `audit_after.json` đạt đủ toàn bộ cổng xanh:
- `overall_status == "PASS"`
- `human_score >= 95/100` và **`false_flag_risk_pct <= 12%`**
- Cả 4 trục (`quetext_fact_directness`, `gptzero_burstiness_rhythm`, `turnitin_anti_echo_entropy`, `google_seo_eeat_hygiene`) đều `>= 90/100`
- `weak_spot_window_count == 0`, `bowtie_wrapup_count == 0`, `echo_pair_count == 0`, `cliche_count == 0`, `rhetorical_question_count == 0`, `empty_slogan_fragments == 0`
- `fact_retention_pct == 100%`, `keyword_retention_pct == 100%`, `trigram_overlap_pct <= 20%`, `seo_hygiene.passed == true`

### Pha 4: Phản biện Độc lập & Phẫu thuật Weak-Spot (`ai-critic`)
*(Bắt buộc với bài `>= 400` từ để đạt độ hoàn hảo tuyệt đối không cần kiểm tra ngoài)*
1. Gọi `invoke_subagent` với `TypeName="ai-critic"`, truyền **chỉ** `<scratch>/draft_final.md` và `<scratch>/audit_after.json` (KHÔNG truyền `source.txt`).
2. Nếu `ai-critic` trả **`VERDICT: NEEDS_SURGERY`** kèm `SURGICAL_FIX_LIST`:
   - Gửi `SURGICAL_FIX_LIST` lại cho `humanizer-editor` (qua `send_message` vào cùng `conversationId`) để phẫu thuật triệt để từng điểm yếu rồi chạy lại `analyze_human_score.py` v3.0 xác nhận vẫn giữ `PASS` xanh 4 trục (`False-Flag <= 12%`).
   - Tối đa 2 vòng phản biện cho đến khi `ai-critic` xác nhận **`VERDICT: APPROVED_ZERO_AI`** (hoặc không còn điểm yếu thực chất).
3. Agent chính rà soát bằng mắt 1 lượt cuối đối chiếu với `fact_sheet.md` để đảm bảo 100% không bịa chi tiết ngoài nguồn.

### Pha 5: Xuất Dashboard Scorecard v3.0 & Bàn giao
```powershell
python "$env:USERPROFILE\.gemini\config\plugins\viet-humanizer\skills\viet-humanizer\scripts\render_scorecard.py" --before "<scratch>/audit_before.json" --after "<scratch>/audit_after.json" --text "<scratch>/draft_final.md" --out "<scratch>/scorecard.html" --critic-verdict "APPROVED_ZERO_AI"
```
*(Trên macOS/Linux thay `$env:USERPROFILE\` bằng `$HOME/` và gọi `python3`.)*
Bàn giao cho người dùng:
- Bảng đối chiếu gọn **Trước vs. Sau** (Điểm tự nhiên tổng thể, `False-Flag Risk %`, điểm 4 trục cục bộ, % bảo toàn số liệu/từ khóa, kết luận `ai-critic`).
- Link mở [scorecard.html] và file bài viết sạch.
- **Toàn văn bài viết hoàn chỉnh** ngay trong khung chat để người dùng copy đăng web ngay.
