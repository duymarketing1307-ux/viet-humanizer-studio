# Báo Cáo Tester — app-test-loop (Vòng `round-005`)

- **Vai trò**: `Tester`
- **Vòng**: `round-005`
- **Phạm vi**: Audit UX/UI Scorecard HTML (desktop/mobile), tính nhất quán phiên bản `v5.0.0`, khả năng xử lý UTF-8 BOM Windows, tính năng Brand Voice đã công bố trong `plugin.json`, hồi quy cài đặt/gỡ cài đặt 1 chạm Windows (sandbox) và bộ 4 script CLI của Desktop Antigravity Plugin `viet-humanizer` v5.0.0.
- **Môi trường / Build**:
  - Loại app: Desktop Antigravity Plugin & CLI Toolkit (`antigravity-plugin/`, bản đã cài `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer`, gói ZIP `viet-humanizer-v5.0.0-team-kit.zip`)
  - Thiết bị thực tế: **Physical** Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7
  - Commit kiểm thử: `43bd35f` (`plugin.json` `version: "5.0.0"`)
  - Thời điểm quan sát: `2026-12-17 20:20 +07:00`

## 1. Tóm tắt các ca đã chạy

| Ca kiểm thử | Kết quả | Quan sát thực tế |
| :--- | :--- | :--- |
| Cài mới, cài đè nâng cấp và gỡ cài đặt Windows (`CAI_DAT_WINDOWS.bat --silent`, `GO_CAI_DAT_WINDOWS.bat --yes --silent`) trong sandbox `USERPROFILE` | **PASS** | `rc=0` cả 3 lượt; `plugin.json` được chép đủ 14 tệp, 0 `__pycache__`, gỡ sạch hoàn toàn. |
| Đối chiếu đồng bộ `antigravity-plugin/` ↔ plugin cục bộ ↔ `viet-humanizer-v5.0.0-team-kit.zip` | **PASS** | `diff_files = []` (`14/14` tệp khớp byte-by-byte). |
| `perturb_humanizer.py --intensity medium` (UTF-8 BOM input) | **PASS** | `rc=0`, sinh văn bản biến thể (`292` ký tự), 0 crash. |
| `analyze_human_score.py` với tệp AI mẫu UTF-8 BOM | **PASS** | `rc=0`, chấm `human_score=87`, `false_flag_risk_pct=14%`, `E-E-A-T=64`, `SEO=61`. |
| `render_scorecard.py` với tệp JSON audit có UTF-8 BOM (đầu ra mặc định PowerShell `Set-Content -Encoding UTF8`) | **FAIL** | Crash `JSONDecodeError: Unexpected UTF-8 BOM (decode using utf-8-sig)` (`rc=1`) → **`BUG-013`**. |
| `render_scorecard.py` audit UX/UI HTML (huy hiệu đạt chuẩn, `\ufeff` rò rỉ, responsive mobile, clipboard `file://`, nhãn phiên bản) | **FAIL** | Rò rỉ `\ufeff` vào HTML (`BUG-013`), cứng nhãn xanh `"● Đạt chuẩn xuất bản 0% AI"` dù bài `FAIL` (`ff=14%`), thiếu breakpoint mobile `<= 600px`, thiếu fallback `execCommand('copy')`, còn nhãn `v3.0`/`v4.0`/`4 trục` → **`BUG-014`**. |
| Đối chiếu tính năng `Brand Voice công ty` đã công bố trong `plugin.json` v5.0 & `USER_AGENT` trong `check_plagiarism.py` | **FAIL** | `analyze_human_score.py` chưa có `--brand-voice`/`--banned-words`; `check_plagiarism.py` còn dùng `USER_AGENT` cũ `VietHumanizerBot/4.2 (+https://viet-humanizer-studio.pages.dev)` và `--version 4.2.0` → **`BUG-015`**. |
| Quét đồng nhất phiên bản & tài liệu trên toàn bộ 14 tệp trong `antigravity-plugin/` | **FAIL** | 9 tệp (`SKILL.md`, `README.md`, `rules/viet-humanizer-director.md`, `agents/*.md`, `references/google_eeat_ai_seo_guide.md`, 3 script Python) còn nhãn cũ `v3.0` / `v4.0` / `v4.2` / `4 trục` → **`BUG-016`**. |

## 2. Lỗi xác nhận (`Confirmed` — `OPEN`)

### BUG-013 — `render_scorecard.py` crash `JSONDecodeError` khi đọc JSON UTF-8 BOM trên Windows và rò rỉ ký tự `\ufeff` vào HTML Scorecard
- **Mức độ**: `P1` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0, Python 3.14.7, `render_scorecard.py` (`43bd35f`)
- **Điều kiện tiên quyết**: Có tệp JSON kết quả audit lưu bằng UTF-8 BOM (mặc định của Windows PowerShell 5.1) và tệp văn bản `.txt` UTF-8 BOM.
- **Bước tái hiện**:
  1. Lưu JSON đầu ra của `analyze_human_score.py` bằng `utf-8-sig` (UTF-8 BOM).
  2. Chạy `python -B render_scorecard.py --after audit_bom.json --text ai_bom.txt --out scorecard.html`.
- **Kết quả thực tế**: Thoát `rc=1` với `json.decoder.JSONDecodeError: Unexpected UTF-8 BOM (decode using utf-8-sig): line 1 column 1 (char 0)`. Khi dùng JSON không BOM nhưng `--text` có BOM, ký tự `\ufeff` rò rỉ trực tiếp vào `#finalText` và biến JS `FULL_TEXT`/`PLAIN_TEXT` trong HTML xuất ra.
- **Kết quả mong đợi**: Đọc sạch cả `--before`, `--after`, `--text` với `encoding="utf-8-sig"`, không crash và không rò rỉ `\ufeff`.
- **Tác động**: Chặn hoàn toàn bước xuất HTML Scorecard trên môi trường Windows PowerShell thực tế.

### BUG-014 — HTML Scorecard (`render_scorecard.py`) gắn cứng nhãn xanh `"● Đạt chuẩn xuất bản 0% AI"` cho cả bài `FAIL`, thiếu responsive Mobile `360–600px` & fallback clipboard `file://`, và còn nhãn `v3.0`/`4 trục`
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0, Python 3.14.7, `render_scorecard.py` (`43bd35f`)
- **Bước tái hiện**:
  1. Chạy `analyze_human_score.py` trên bài viết AI mẫu (`human_score=87`, `false_flag_risk_pct=14%`, `overall_status="FAIL"`, `google_eeat_trust=64`).
  2. Xuất HTML bằng `render_scorecard.py` và kiểm tra mã HTML/CSS/JS sinh ra.
- **Kết quả thực tế**:
  - Dòng 383 gắn cứng `<span style="color:#10b981">● Đạt chuẩn xuất bản 0% AI</span>` bất kể điểm thấp hay `overall_status == "FAIL"`.
  - Thiếu `@media (max-width: 600px)` cho `.kpi-grid`/`.card`/`.btn-row` và thiếu `min-width: 0` trên thẻ lưới (chèn ép chữ khi xem báo cáo HTML trên điện thoại 360–390px).
  - Nút Copy chỉ gọi `navigator.clipboard.writeText(...)` không có fallback `textarea + execCommand('copy')` (dễ lỗi im lặng khi mở tệp `file://` cục bộ).
  - Giao diện báo cáo lẫn lộn 3 nhãn `v3.0`, `4 trục` và `v4.0` (dòng 108, 174, 212, 372, 394, 458, 508).
- **Kết quả mong đợi**: Nhãn trạng thái phản ánh đúng `overall_status`/`human_score`/`false_flag_risk_pct`; giao diện hài hòa phong cách v5.0 + responsive Mobile `360–600px`; copy hoạt động cả trên `file://`; thống nhất nhãn `v5.0` & `5 trục`.

### BUG-015 — `analyze_human_score.py` chưa có cờ kiểm tra Brand Voice công ty như `plugin.json` v5.0 công bố và `check_plagiarism.py` còn trỏ `USER_AGENT` về tên miền cũ `.pages.dev`
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0, Python 3.14.7 (`43bd35f`)
- **Bước tái hiện**:
  1. Kiểm tra `plugin.json` dòng 5: công bố `"hỗ trợ Brand Voice công ty"`.
  2. Chạy `python -B analyze_human_score.py --help`.
  3. Chạy `python -B check_plagiarism.py --version` và kiểm tra dòng 55 `USER_AGENT`.
- **Kết quả thực tế**:
  - `analyze_human_score.py` chỉ có `--input`, `--source`, `--keywords`, `--json-out`, `--quiet`; không nhận tệp JSON Brand Voice xuất từ Web App hay danh sách từ cấm `--banned-words`.
  - `check_plagiarism.py` dòng 55 dùng `USER_AGENT = "VietHumanizerBot/4.2 (+https://viet-humanizer-studio.pages.dev)"` và `--version` in `4.2.0`.
- **Kết quả mong đợi**: `analyze_human_score.py` hỗ trợ `--brand-voice <json>` (tương thích 100% file JSON xuất từ `viethumanizer.io.vn`) và `--banned-words <csv>`, trừ điểm Trust/False-Flag & chặn cổng `PASS` khi vi phạm từ cấm công ty; `check_plagiarism.py` cập nhật `USER_AGENT` về `VietHumanizerBot/5.0 (+https://viethumanizer.io.vn)` và `--version 5.0.0`.

### BUG-016 — Không đồng nhất nhãn phiên bản (`v3.0` / `v4.0` / `v4.2` / `4 trục`) trên 9 tệp tài liệu & script của Plugin v5.0.0
- **Mức độ**: `P3` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0 (`antigravity-plugin/`, `43bd35f`)
- **Bước tái hiện**: Quét regex `v3\.0|v4\.0|v4\.2|4 trục` trên toàn bộ `antigravity-plugin/`.
- **Kết quả thực tế**: Phát hiện nhãn cũ còn sót trong 9 tệp (`agents/ai-critic.md`, `agents/humanizer-editor.md`, `README.md`, `rules/viet-humanizer-director.md`, `references/google_eeat_ai_seo_guide.md`, `SKILL.md`, `analyze_human_score.py`, `check_plagiarism.py`, `render_scorecard.py`).
- **Kết quả mong đợi**: Đồng bộ nhất quán nhãn `v5.0` / `5.0.0` và tên miền chính thức `https://viethumanizer.io.vn` trên toàn bộ plugin & gói ZIP `viet-humanizer-v5.0.0-team-kit.zip`.

## 3. Nghi vấn (`Suspected`)
- Không có.

## 4. Ca chưa chạy (`Not Run`)
- Bộ cài macOS/Linux (`cai_dat_macos_linux.command`) chưa thực thi trực tiếp vì môi trường thực tế là Windows NT 10.0 (đã kiểm tra tĩnh cú pháp).

## 5. Cải tiến (`Improvement`)
- Nâng cấp font & bảng màu của HTML Scorecard (`render_scorecard.py`) đồng bộ phong cách Niotech (`#7444FD`, nền pastel lavender-mint, giãn dòng thoáng `1.75–1.85`, nhãn tick xanh lá gradient) cho đồng nhất với Web App v6.3.
