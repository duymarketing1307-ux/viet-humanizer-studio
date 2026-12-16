# Báo Cáo Code — round-001

- **Vai trò**: Code
- **Vòng**: `round-001`
- **Thời điểm**: `2026-12-16 20:54 +07:00`
- **Đầu vào**: `docs/app-test-loop/round-001-planner.md`
- **Trạng thái working tree trước khi sửa**: Sạch.

## 1. Danh sách lỗi đã xử lý

### BUG-001 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `skills/viet-humanizer/scripts/render_scorecard.py` (đồng bộ cả bản cài cục bộ và `antigravity-plugin/viet-humanizer/`).
- **Tóm tắt sửa**: Bổ sung `safe_js_json()` thoát `</`, `<!--`, `\u2028`, `\u2029` cho `js_final` và `js_plain`; cập nhật log stdout thành `Scorecard v4.0 written to:`.

### BUG-002 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `skills/viet-humanizer/scripts/analyze_human_score.py` (đồng bộ cả 2 nơi).
- **Tóm tắt sửa**: Đổi `read_text(encoding="utf-8-sig")` cho `--input` và `--source` để bỏ qua BOM chuẩn đầu tệp Windows mà vẫn bắt mọi ký tự ẩn chèn trong nội dung.

### BUG-003 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `skills/viet-humanizer/scripts/analyze_human_score.py` (đồng bộ cả 2 nơi).
- **Tóm tắt sửa**: Bổ sung phạt rủi ro cho `vague_attribution_hits` (`+10`), `ymyl_hype_hits` (`+12`), `stuffed_keywords` (`+14`) và áp sàn `>= 78%` khi `not seo_hygiene["passed"]`.

### BUG-004 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `antigravity-plugin/CAI_DAT_WINDOWS.bat`, `antigravity-plugin/GO_CAI_DAT_WINDOWS.bat`, `antigravity-plugin/cai_dat_macos_linux.command`, `antigravity-plugin/HUONG_DAN_CAI_DAT_NHANH.md`, gói `viet-humanizer-v4.0.0-team-kit.zip`.
- **Tóm tắt sửa**: Đồng bộ toàn bộ lên `v4.0.0` / `5 trục`; kiểm tra AST cả 3 script bằng `python -B` (0 tạo `__pycache__`, không nuốt lỗi); hỗ trợ `--silent`/`--yes` và cắt khoảng trắng biến `CONFIRM` trong `GO_CAI_DAT_WINDOWS.bat`; đóng gói lại ZIP.

- **Commit / Build bàn giao**: Commit `0a09aa0`, gói `viet-humanizer-v4.0.0-team-kit.zip`.
- **Thay đổi hướng sửa so với Planner**: Không có.

## 2. Kiểm tra kỹ thuật đã chạy

| Lệnh đã chạy | Kết quả thực tế | Ghi chú |
| :--- | :--- | :--- |
| `python -B -c "import ast..."` trên 3 script Python | PASS (3/3 hợp lệ) | Không tạo `__pycache__` |
| Đóng gói `Compress-Archive` -> `viet-humanizer-v4.0.0-team-kit.zip` | PASS | Đã đồng bộ đủ bản sửa v4.0.0 |

## 3. Hướng dẫn chạy bản sửa & Ca cần Tester kiểm tra lại

- **Cách chạy bản sửa**: Chạy kiểm thử trên commit `0a09aa0` trong `USERPROFILE` sandbox cô lập.
- **Ca cần kiểm tra lại**:
  - `BUG-001`: Chạy `render_scorecard.py` với nội dung chứa `</script><img src=x onerror=alert(1)>`, xác nhận không còn `</script>` thô trong JS và stdout in `Scorecard v4.0`.
  - `BUG-002`: Chạy `analyze_human_score.py` trên file UTF-8 BOM sạch (đạt Hygiene `True`) và file có `[char]0x200b` + `[char]0x0430` giữa câu (bắt Hygiene `False`).
  - `BUG-003`: Chạy mẫu spam/YMYL/nhồi từ khóa, xác nhận `false_flag_risk_pct >= 36%` (và `>= 78%` khi kèm ký tự ẩn).
  - `BUG-004`: Kiểm tra 0 chuỗi `3.0.0`/`4 truc`, cài đặt `CAI_DAT_WINDOWS.bat --silent` (`0` `__pycache__`) và gỡ bằng `GO_CAI_DAT_WINDOWS.bat` nhập `Y `.

## 4. Bàn giao bước tiếp theo

- **Chuyển cho**: `Tester (Retest)`
- **Trạng thái lỗi bàn giao**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004` = `READY_FOR_RETEST`.
