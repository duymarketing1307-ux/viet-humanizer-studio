# Kế Hoạch Sửa Lỗi (Planner) — app-test-loop (Vòng `round-005`)

- **Vai trò**: `Planner`
- **Vòng**: `round-005`
- **Đầu vào**: [round-005-tester.md](./round-005-tester.md), [BUGS.md](./BUGS.md), [STATE.md](./STATE.md)
- **Trạng thái bàn giao sang Code**: Chuyển `BUG-013`, `BUG-014`, `BUG-015`, `BUG-016` sang `PLANNED` (`0` lỗi `BLOCKED`).

---

## BUG-013 (`P1` → `PLANNED`) — UTF-8 BOM crash & rò rỉ `\ufeff` trong `render_scorecard.py`
- **Nguyên nhân gốc (đã xác minh)**: `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/render_scorecard.py` dòng `500–502` gọi `Path(...).read_text(encoding="utf-8")` thay vì `encoding="utf-8-sig"`.
- **Hướng sửa**: Đổi cả 3 thao tác đọc (`--before`, `--after`, `--text`) sang `encoding="utf-8-sig"`, kèm bắt lỗi `json.JSONDecodeError`/`OSError` in thông báo gọn ra `stderr` và trả mã lỗi khác 0.
- **Tệp ảnh hưởng**: `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/render_scorecard.py` (+ đồng bộ bản cài cục bộ & ZIP).
- **Tiêu chí nghiệm thu**: Chạy `render_scorecard.py` với `--after` và `--text` đều có UTF-8 BOM trả `rc=0`, HTML đầu ra không chứa `\ufeff`.
- **Hồi quy**: Kiểm tra thoát `</script>` & `<!--` (`BUG-001`) vẫn nguyên vẹn.

## BUG-014 (`P2` → `PLANNED`) — Huy hiệu đạt chuẩn sai sự thật, thiếu responsive Mobile & clipboard fallback trong `render_scorecard.py`
- **Nguyên nhân gốc (đã xác minh)**: `render_scorecard.py` dòng `383` gắn cứng chuỗi `"● Đạt chuẩn xuất bản 0% AI"`; CSS dòng `248–367` thiếu `@media (max-width: 600px)` và `min-width: 0`; JS dòng `479–484` chỉ gọi `navigator.clipboard.writeText()`.
- **Hướng sửa**:
  1. Tính trạng thái động từ `overall_status`, `score`, `ff_risk`, `seo_ok`: xanh (`"● Đạt chuẩn xuất bản 0% AI"`) chỉ khi `overall_status == "PASS"` (hoặc `score >= 92 and ff_risk <= 12 and seo_ok`); vàng (`"● Cần tinh chỉnh nhẹ"`) khi `score >= 78 and ff_risk <= 25`; đỏ (`"● Cảnh báo mùi AI — cần viết lại"`) cho trường hợp còn lại.
  2. Bổ sung bảng màu Niotech (`#7444FD`, mint-green gradient `.ff-ok`), `min-width: 0` trên `.card`/`.rhythm-card`, `@media (max-width: 600px)` chuyển `.kpi-grid` thành 1 cột & nút copy `min-height: 40px` trên mobile.
  3. Viết hàm `copyToClipboard(text, msg)` hỗ trợ fallback `textarea` + `document.execCommand('copy')` khi `navigator.clipboard` không khả dụng trên `file://`.
  4. Đồng bộ nhãn `v5.0` & `5 trục` toàn tệp.
- **Tệp ảnh hưởng**: `render_scorecard.py`.
- **Tiêu chí nghiệm thu**: Bài `FAIL` (`score=87, ff=14%`) KHÔNG hiện nhãn xanh `"Đạt chuẩn xuất bản 0% AI"`; bài `PASS` hiện nhãn xanh mint gradient; HTML chứa `@media (max-width: 600px)`, fallback `execCommand`, `0` chuỗi `v3.0`/`4 trục`.

## BUG-015 (`P2` → `PLANNED`) — Thiếu CLI Brand Voice ở `analyze_human_score.py` & `USER_AGENT` cũ ở `check_plagiarism.py`
- **Nguyên nhân gốc (đã xác minh)**: `analyze_human_score.py` dòng `1242–1268` chưa khai báo tham số `--brand-voice`/`--banned-words`; `check_plagiarism.py` dòng `55` & phần `--version` còn dùng `4.2` và `viet-humanizer-studio.pages.dev`.
- **Hướng sửa**:
  1. Trong `analyze_human_score.py`: thêm `--brand-voice` (đọc tệp JSON UTF-8 BOM hỗ trợ cả 1 object `{name, bannedWords}` và mảng `[{name, bannedWords}]` xuất từ Web App) và `--banned-words` (chuỗi phân tách bằng dấu phẩy). Quét từ cấm không phân biệt hoa thường NFC; khi có vi phạm: lưu `brand_voice` object trong JSON output, trừ điểm `t_trust` & cộng `+10 * số từ vi phạm` vào `false_flag_risk_pct` (tối thiểu `>= 18%`), thêm lý do chặn vào `gate_failures` & `seo_recommendations`. Xử lý lỗi tệp JSON hỏng sạch sẽ (`rc=2`, không stack trace).
  2. Trong `check_plagiarism.py`: cập nhật `USER_AGENT = "VietHumanizerBot/5.0 (+https://viethumanizer.io.vn)"`, `--version` → `5.0.0`, docstring & help → `v5.0`.
- **Tệp ảnh hưởng**: `analyze_human_score.py`, `check_plagiarism.py`.
- **Tiêu chí nghiệm thu**: Truyền tệp JSON Brand Voice chứa từ cấm `"cam kết lãi"` vào bài có từ này làm `brand_voice.violation_count >= 1`, `false_flag_risk_pct >= 18`, `overall_status == "FAIL"`; `check_plagiarism.py --version` in `5.0.0` và `USER_AGENT` trỏ `viethumanizer.io.vn`.

## BUG-016 (`P3` → `PLANNED`) — Đồng bộ nhãn phiên bản `v5.0` toàn bộ Plugin & đóng gói lại ZIP
- **Nguyên nhân gốc (đã xác minh)**: Khi nâng `plugin.json` và bộ cài sang `v5.0.0`, 9 tệp tài liệu/script nội bộ chưa cập nhật nhãn từ `v4.0`/`v4.2` sang `v5.0`.
- **Hướng sửa**: Cập nhật nhất quán nhãn `v5.0` / `5.0.0` trên 9 tệp (`SKILL.md`, `README.md`, `rules/viet-humanizer-director.md`, `agents/ai-critic.md`, `agents/humanizer-editor.md`, `references/google_eeat_ai_seo_guide.md`, `analyze_human_score.py`, `check_plagiarism.py`, `render_scorecard.py`), đồng bộ vào `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer` và đóng gói lại `viet-humanizer-v5.0.0-team-kit.zip`.
- **Tiêu chí nghiệm thu**: Quét regex `v3\.0|v4\.0|v4\.2|4 trục|pages\.dev` trên toàn `antigravity-plugin/` trả về `0` kết quả; `diff` giữa repo, plugin cục bộ và tệp ZIP = `0` tệp khác biệt; bộ cài/gỡ Windows sandbox đạt `rc=0`.
