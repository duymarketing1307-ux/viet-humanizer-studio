# Kế Hoạch Sửa Lỗi (Planner) — app-test-loop (`round-003`)

- **Cơ sở lập kế hoạch**: [round-003-tester.md](./round-003-tester.md), [BUGS.md](./BUGS.md), commit `d287685`.
- **Trạng thái lỗi bàn giao sang Code**: `BUG-007`, `BUG-008`, `BUG-009`, `BUG-010` → **`PLANNED`**.

## Chi tiết từng lỗi

### BUG-007 (P2) — Sửa cú pháp batch `&`/`!` và đồng bộ `GO_CAI_DAT_WINDOWS.bat` lên `v4.2.0`
- **Nguyên nhân gốc đã xác minh**:
  - `antigravity-plugin/CAI_DAT_WINDOWS.bat#L48`: ký tự `&` trong `echo [3/3] ... E-E-A-T & Scorecard` chưa thoát thành `^&`; dòng `CAI DAT HOAN TAT!` chứa `!` trong khi `EnableDelayedExpansion` đang bật.
  - `antigravity-plugin/GO_CAI_DAT_WINDOWS.bat#L15,26`: còn chuỗi `v4.0.0`.
- **Hướng sửa**: Thoát `^&` và thay `!` hoặc tắt/thoát đúng chuẩn batch; cập nhật `GO_CAI_DAT_WINDOWS.bat` lên `v4.2.0` và kiểm thử lại trong sandbox `%TEMP%`.
- **Tệp ảnh hưởng**: `antigravity-plugin/CAI_DAT_WINDOWS.bat`, `antigravity-plugin/GO_CAI_DAT_WINDOWS.bat`, `viet-humanizer-v4.2.0-team-kit.zip`.
- **Tiêu chí nghiệm thu**: Chạy `CAI_DAT_WINDOWS.bat --silent` và `GO_CAI_DAT_WINDOWS.bat --yes --silent` trong sandbox có `0` thông báo `is not recognized`, đúng nhãn `v4.2.0`, thoát `0`.

### BUG-008 (P2) — Chặn báo `100% Độc bản` ảo cho 0-prose & chuẩn hóa công thức cộng `%` đồng nhất với Web
- **Nguyên nhân gốc đã xác minh**:
  - `check_plagiarism.py`: `run_plagiarism_comparison` đặt `unique_pct = max(0, 100 - overall_pct)` bất kể `total_words == 0` hoặc `checked_sentences == 0`; đồng thời `para_pct` không nhân hệ số `0.75` như `overall_pct`, dẫn tới `exact + para != overall` và `unique + exact + para > 100%`.
- **Hướng sửa**:
  - Khi `total_words == 0` hoặc `checked_sentences == 0`: đặt `overallPlagiarismPct = 0`, `uniquePct = 0`, kèm `warningNote` rõ ràng; trong `main()`, trả `exit code 2` nếu đầu vào sau lọc Markdown không còn từ văn xuôi nào (`< 5` từ).
  - Áp hệ số trọng số nhất quán cho `paraphraseMatchPct` (`round((para_words * 0.75 / denom) * 100, 1)`) và tính `overallPlagiarismPct = min(100, round(exact_pct + para_pct))`, `uniquePct = max(0, 100 - overallPlagiarismPct)`.
- **Tệp ảnh hưởng**: `skills/viet-humanizer/scripts/check_plagiarism.py` (đồng bộ sang `antigravity-plugin/` và khớp 100% với `src/engine/plagiarism.ts`).
- **Tiêu chí nghiệm thu**: Văn bản 0 từ văn xuôi không bao giờ báo `100% Độc bản` (trả `rc=2` + cảnh báo); mọi mẫu có Exact/Paraphrase đều thỏa `abs((exactMatchPct + paraphraseMatchPct) - overallPlagiarismPct) <= 1.0` và `overallPlagiarismPct + uniquePct == 100`.

### BUG-009 (P2) — In đầy đủ nguyên nhân thất bại khi mọi nguồn `--compare` bị lỗi
- **Nguyên nhân gốc đã xác minh**: `check_plagiarism.py#L513` chỉ in chuỗi cố định `"Cần truyền ít nhất 1 nguồn qua --compare..."` mà bỏ qua danh sách `warnings` đã thu thập.
- **Hướng sửa**: Nếu người dùng có truyền `--compare` nhưng `candidate_docs` rỗng và có `warnings`, in rõ từng dòng cảnh báo ra `stderr` (kèm `exit code 2`).
- **Tệp ảnh hưởng**: `check_plagiarism.py`.
- **Tiêu chí nghiệm thu**: Chạy `--compare http://127.0.0.1:8080/secret` in rõ lý do SSRF ra `stderr`; chạy `--compare missing.txt` in rõ `"Không tìm thấy nguồn đối chiếu"`.

### BUG-010 (P2) — Chặn SSRF trên từng bước HTTP redirect & từ chối MIME binary/SVG
- **Nguyên nhân gốc đã xác minh**: `fetch_clean_page` trong `check_plagiarism.py` dùng `urllib.request.urlopen` mặc định (tự đi theo redirect trước khi kiểm tra đích) và không lọc `Content-Type` trước khi decode UTF-8.
- **Hướng sửa**: Viết lớp `SafeRedirectHandler(urllib.request.HTTPRedirectHandler)` kiểm tra `is_safe_public_url(newurl)` TRƯỚC mỗi bước chuyển hướng (tối đa 5 bước); chỉ chấp nhận MIME `text/html`, `application/xhtml+xml`, `text/plain` (từ chối rõ `image/svg+xml`, `application/pdf`, `image/*`).
- **Tệp ảnh hưởng**: `check_plagiarism.py`.
- **Tiêu chí nghiệm thu**: Chạy `--compare https://viet-humanizer-studio.pages.dev/favicon.svg` báo rõ lỗi MIME không hỗ trợ; kiểm thử unit với URL redirect sang `127.0.0.1` bị chặn trước khi mở kết nối.
