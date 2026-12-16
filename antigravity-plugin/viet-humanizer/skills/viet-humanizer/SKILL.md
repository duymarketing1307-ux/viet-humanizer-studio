---
name: viet-humanizer
description: >-
  Hệ thống khép kín v4.2 viết lại và tự nhiên hóa nội dung AI (ChatGPT, Gemini) sang tiếng Việt
  chuẩn 0% AI & 100% người viết đạt chuẩn Google E-E-A-T / AI Overviews kèm Check Đạo Văn DeepSearch™
  (Exact + Fuzzy Paraphrase) cho SEO, Blog và BĐS — tự kiểm định nội tại 5 trục (Quetext · GPTZero ·
  Turnitin · Google E-E-A-T · SEO & AI Search), đối chiếu đạo văn đa nguồn và vòng phản biện ai-critic.
---

# Viet Humanizer Studio v4.2 (`viet-humanizer`) — Hệ Thống Khép Kín 5 Trục + Check Đạo Văn DeepSearch™

Skill tự chủ toàn diện để kiểm tra độ tự nhiên, check đạo văn (Exact + Fuzzy Paraphrase chuẩn Quetext DeepSearch™) và viết lại bản nháp ChatGPT/Gemini thành bài tiếng Việt đạt đồng thời **0% mùi AI (`False-Flag Risk <= 12%`)**, **0% đạo văn** và **100% người viết chuẩn Google E-E-A-T, People-First & AI Overviews**.

## Hệ sinh thái nội tại v4.2

Thư mục cài đặt chuẩn của plugin trên mọi máy: `~/.gemini/config/plugins/viet-humanizer/` *(Windows: `%USERPROFILE%\.gemini\config\plugins\viet-humanizer\`)*.

- **Bộ đo 5 trục, E-E-A-T Breakdown & Weak-Spot Engine (Python thuần, chạy offline):**
  [analyze_human_score.py](./scripts/analyze_human_score.py)
- **Động cơ Check Đạo Văn DeepSearch™ 2 lớp (Exact + Fuzzy Paraphrase, hỗ trợ `--compare` file/URL và `--web`):**
  [check_plagiarism.py](./scripts/check_plagiarism.py)
- **Tầng dịch chuyển từ vựng tự nhiên (tùy chọn):**
  [perturb_humanizer.py](./scripts/perturb_humanizer.py)
- **Dashboard Scorecard 5 trục v4.0 (HTML offline):**
  [render_scorecard.py](./scripts/render_scorecard.py)
- **Tham chiếu v4.0:** [ai_cliches_vi.md](./references/ai_cliches_vi.md) · [voice_profiles.md](./references/voice_profiles.md) · [google_eeat_ai_seo_guide.md](./references/google_eeat_ai_seo_guide.md)
- **2 Subagent độc lập:**
  - `humanizer-editor` *(Biên tập viên viết mới cách ly từ Fact-Sheet theo 10 Luật Thép v4.0)*
  - `ai-critic` *(Kiểm duyệt viên phản biện độc lập săn Weak-Spot AI + lỗi E-E-A-T / SEO Google)*

---

## Rào chắn bắt buộc

1. **CẤM thủ thuật bẩn Google phạt:** `0` ký tự ẩn `Zero-Width`, `0` ký tự Cyrillic/Greek (homoglyph), `0` lỗi chính tả cố ý, `0` nhồi nhét từ khóa (`> 3.2%`).
2. **KHÔNG bịa số liệu / KHÔNG sai lệch pháp lý / KHÔNG thổi phồng YMYL:** Khóa `100%` địa chỉ, diện tích, mốc ngày/năm, pháp nhân, nguồn trích dẫn; tách bạch rõ đề xuất vs đã phê duyệt; cấm cam kết phóng đại và cấm dẫn nguồn mơ hồ (`"theo các chuyên gia"`).
3. **TUYỆT ĐỐI cách ly nguồn AI:** Cả `humanizer-editor` lẫn `ai-critic` đều KHÔNG đọc câu chữ gốc trong `source.txt`.
4. **KHÔNG đánh đổi 0% AI lấy SEO hình thức:** Nguy cơ báo oan `False-Flag Risk <= 12%` luôn được khóa cứng độc lập từ 3 trục ngôn ngữ Zero-AI + vùng trượt yếu.

---

## Quy trình Khép Kín 6 Pha (v4.0)

Lưu toàn bộ file phiên chạy tại `<Artifact Directory Path>/scratch/<ten_bai>/` (`source.txt`, `fact_sheet.md`, `draft_final.md`, `audit_before.json`, `audit_after.json`, `scorecard.html`).

### Pha 0: Nhận đầu vào & Audit gốc (Baseline 5 trục + E-E-A-T)
1. Lưu văn bản người dùng gửi vào `source.txt`. Xác định giọng văn (mặc định `bds-thuc-dia` cho BĐS, `bao-chi-seo` cho SEO/Blog) và từ khóa SEO chính.
2. Chạy đo nền 5 trục *(Windows PowerShell dùng `$env:USERPROFILE` với `python` hoặc `py -3`; macOS/Linux dùng `python3 "$HOME/.gemini/config/plugins/viet-humanizer/skills/viet-humanizer/scripts/analyze_human_score.py"`)*:
   ```powershell
   python "$env:USERPROFILE\.gemini\config\plugins\viet-humanizer\skills\viet-humanizer\scripts\analyze_human_score.py" --input "<scratch>/source.txt" --keywords "<kw1,kw2>" --json-out "<scratch>/audit_before.json"
   ```

### Pha 1: Bóc Fact-Sheet Cách Ly & Bản đồ Ý định Tìm kiếm (Query Fan-Out)
Tạo `<scratch>/fact_sheet.md` (KHÔNG copy câu văn AI gốc) gồm:
- `VOICE_PROFILE` & `TARGET_LENGTH`
- `SEO_KEYWORDS` & `SEARCH_INTENT_PLAN` (câu trả lời cốt lõi cho mở bài **Answer-First** + dàn ý `H1 → H2` bám các câu hỏi con Query Fan-Out)
- `PROTECTED_FACTS` (mọi con số, ngày/năm, địa chỉ, pháp nhân, nguồn tin, ranh giới pháp lý — tách rõ *đã phê duyệt* vs *đề xuất/chưa chính thức* và các rủi ro/hạn chế có trong nguồn)
- `RAW_FACTS_BY_ANGLE` (mảnh dữ kiện nguyên tử 3–10 từ/ý đã xóa sạch cấu trúc câu AI gốc)
- `V4_ZERO_AI_EEAT_BLUEPRINT`: 0 cụm AI, 0 nguồn mơ hồ, 0 hype YMYL, mở bài Answer-First 40–70 từ, nhịp đoạn đa tầng 1..5 câu (không tường chữ > 170 từ), 0 câu thắt nơ, 0 lặp ý liền kề, xoay vòng 6 kiểu mở câu, `>= 75%` câu có mỏ neo dữ kiện thật.

### Pha 2: Viết mới Cách ly qua `humanizer-editor`
- Với bài `>= 150` từ: gọi `invoke_subagent` với `TypeName="humanizer-editor"`. **CHỈ cho đọc `fact_sheet.md`** (cấm đọc `source.txt`, chỉ truyền đường dẫn `source.txt` cho `--source` của script đo).
- `humanizer-editor` tự chạy vòng lặp `analyze_human_score.py` v4.0 tối đa 3 lần cho tới khi `overall_status == "PASS"`.

### Pha 3: Kiểm định Độc lập 5 Trục (Python v4.0)
Xác minh `audit_after.json` đạt đủ toàn bộ cổng xanh:
- `overall_status == "PASS"`, `human_score >= 92/100`, **`false_flag_risk_pct <= 12%`**
- 3 trục cốt lõi Zero-AI (`quetext`, `gptzero`, `turnitin`) `>= 90/100`; 2 trục Google (`google_eeat_trust >= 85`, `google_seo_ai_search >= 82`)
- `weak_spot_window_count == 0`, `bowtie_wrapup_count == 0`, `echo_pair_count == 0`, `cliche_count == 0`, `vague_attribution_count == 0`, `ymyl_hype_count == 0`, `keyword_stuffing == false`
- `fact_retention_pct >= 95%` (mục tiêu `100%`), `keyword_retention_pct == 100%`, `seo_hygiene.passed == true`

### Pha 4: Phản biện Độc lập & Phẫu thuật (`ai-critic` v4.0)
*(Bắt buộc với bài `>= 350` từ)*
1. Gọi `invoke_subagent` với `TypeName="ai-critic"`, truyền **chỉ** `<scratch>/draft_final.md` và `<scratch>/audit_after.json`.
2. `ai-critic` soi đủ **7 hạng mục** (5 lỗi báo oan AI + 2 kiểm định Google E-E-A-T / Answer-First & Query Fan-Out). Nếu trả **`VERDICT: NEEDS_SURGERY`**, gửi `SURGICAL_FIX_LIST` lại cho `humanizer-editor` sửa rồi đo lại xác nhận `PASS`.

### Pha 5: Xuất Dashboard Scorecard v4.0 & Bàn giao
```powershell
python "$env:USERPROFILE\.gemini\config\plugins\viet-humanizer\skills\viet-humanizer\scripts\render_scorecard.py" --before "<scratch>/audit_before.json" --after "<scratch>/audit_after.json" --text "<scratch>/draft_final.md" --out "<scratch>/scorecard.html" --critic-verdict "APPROVED_ZERO_AI_EEAT"
```
Bàn giao cho người dùng:
- Bảng đối chiếu **Trước vs. Sau** đủ **5 trục** + **4 trụ E-E-A-T** + `False-Flag Risk %` + checklist xuất bản **Who–How–Why & Provenance**.
- Link mở [scorecard.html] và **toàn văn bài viết hoàn chỉnh** để copy đăng web ngay.

---

## Chế độ Check Đạo Văn DeepSearch™ (`check_plagiarism.py` v4.2)

Khi người dùng yêu cầu **check đạo văn / đối chiếu trùng lặp** với nguồn web hoặc bài đối thủ (file/URL):

- **So sánh 100% xác định với 1 hoặc nhiều nguồn (file cục bộ hoặc URL công khai, tự bỏ header/menu/footer):**
  ```powershell
  python -B "$env:USERPROFILE\.gemini\config\plugins\viet-humanizer\skills\viet-humanizer\scripts\check_plagiarism.py" --input "<scratch>/draft.txt" --compare "<nguon_1_hoac_url>" --sensitivity standard --json-out "<scratch>/plagiarism.json"
  ```
- **Quét Web Trực Tuyến (Wikipedia VI/EN miễn phí + tự động dùng `SERPER_API_KEY` / `GEMINI_API_KEY` nếu có) kèm lọc domain loại trừ:**
  ```powershell
  python -B "$env:USERPROFILE\.gemini\config\plugins\viet-humanizer\skills\viet-humanizer\scripts\check_plagiarism.py" --input "<scratch>/draft.txt" --web --exclude-urls "domaincuaban.com" --json-out "<scratch>/plagiarism.json"
  ```
- **Nguyên tắc trung thực 100%:** KHÔNG bao giờ tự đoán `%` đạo văn bằng cảm tính LLM — luôn báo cáo chính xác từng câu `EXACT` (copy nguyên văn) / `PARAPHRASE` (diễn đạt lại), nguồn URL khớp và tỷ lệ độc bản từ đầu ra `check_plagiarism.py`. Nếu phát hiện câu trùng lặp, đề xuất đưa bài qua **Pha 1 → Pha 5** để viết mới hoàn toàn sạch cả AI lẫn Đạo văn.
