# Báo Cáo Tester — app-test-loop (Vòng `round-006`)

- **Vai trò**: `Tester`
- **Vòng**: `round-006` (Vòng kiểm thử căng thẳng biên & hồi quy toàn diện)
- **Môi trường / Build**: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, `antigravity-plugin/` v5.0.0 + bản cài cục bộ + `viet-humanizer-v5.0.0-team-kit.zip` (`79.557` bytes)
- **Thời điểm quan sát**: `2026-12-17 20:33 +07:00`

## 1. Các ca kiểm thử biên & hồi quy đã chạy

| Ca kiểm thử | Kết quả | Bằng chứng thực tế |
| :--- | :--- | :--- |
| Truyền tệp Brand Voice JSON bị hỏng cú pháp (`{invalid json`) vào `analyze_human_score.py` | **PASS** | `rc=2`, báo lỗi gọn ra `stderr` (`ERROR: Invalid Brand Voice JSON file...`), `0` Python Traceback. |
| Truyền tệp Audit JSON hỏng cú pháp vào `render_scorecard.py` | **PASS** | `rc=2`, báo lỗi gọn ra `stderr` (`ERROR: Không thể đọc đầu vào cho Scorecard v5.0...`), `0` Python Traceback. |
| Hồi quy `check_plagiarism.py` chống lách Zero-Width (`\u200b`) + tổ hợp NFD + UTF-8 BOM | **PASS** | `rc=0`, phát hiện `overallPlagiarismPct = 100%`, `exactMatchPct = 100.0%`. |
| Vòng đời cài mới → cài đè nâng cấp → gỡ sạch Windows trong sandbox `USERPROFILE` cô lập | **PASS** | `install_rc=0`, `upgrade_rc=0`, `uninstall_rc=0`, `existed=true`, `removed=true`. |
| Kiểm tra cú pháp AST cả 4 script Python (`analyze_human_score.py`, `check_plagiarism.py`, `perturb_humanizer.py`, `render_scorecard.py`) | **PASS** | `4/4` script hợp lệ `100%`. |

## 2. Phân loại phát hiện vòng `round-006`
- **Lỗi xác nhận (`Confirmed`)**: `0` lỗi mới.
- **Nghi vấn (`Suspected`)**: `0`.
- **Ca chưa chạy (`Not Run`)**: Chạy thực tế bộ cài trên macOS/Linux (`cai_dat_macos_linux.command`) do máy kiểm thử chạy Windows NT 10.0.
- **Cải tiến (`Improvement`)**: Không có mục chặn.

## 3. Kết luận vòng 5–6
Hoàn tất trọn vẹn **2 vòng QA** (`/app-test-loop` `round-005` & `round-006`): `4/4` lỗi phát hiện mới (`BUG-013`..`BUG-016`) đều đã `VERIFIED`, `0` lỗi mở; tổng lũy kế toàn dự án `16/16` lỗi `VERIFIED`.
