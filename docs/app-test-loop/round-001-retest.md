# Báo Cáo Tester Retest — round-001

- **Vai trò**: Tester (Retest)
- **Vòng**: `round-001`
- **Thời điểm**: `2026-12-16 20:55 +07:00`
- **Bản sửa đã đối chiếu**: Commit `0a09aa0` (khớp với `round-001-code.md`, gói `viet-humanizer-v4.0.0-team-kit.zip`).
- **Môi trường thực tế**: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, sandbox `USERPROFILE` cô lập.

## 1. Kết quả kiểm tra lại từng lỗi

### BUG-001 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Chạy `render_scorecard.py` với tiêu đề chứa `</script><img src=x onerror=alert(1)>`: `rawBreakout=False`, `hasEscaped=True` (`<\/script>`), `hasAxis5=True` (UTF-8), stdout in `Scorecard v4.0 written to: [REDACTED]\scorecard_v4.html`.

### BUG-002 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — File Windows UTF-8 BOM sạch cho `hygiene=True`, `zw=0`, `score=94`; file có `[char]0x200b` và Cyrillic `[char]0x0430` giữa câu vẫn bị chặn nghiêm (`hygiene=False`, `zw=1`, `homo=1`).

### BUG-003 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Mẫu spam chứa `\u200b` + Cyrillic + nguồn mơ hồ + clickbait YMYL + nhồi từ khóa cho `score=40`, `ff=78%` (`vague=1`, `hype=1`, `stuffing=True`), khớp 1:1 với Web App.

### BUG-004 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — `Stale v3 refs: bat=0, sh=0, doc=0`; cài mới (`exit=0`) và nâng cấp đè (`exit=0`) vào sandbox đều cho `ver=4.0.0`, `pycache=0`; gỡ cài đặt bằng `GO_CAI_DAT_WINDOWS.bat` với input `Y ` thoát `0`, xóa sạch thư mục (`stillExists=False`).

## 2. Đánh giá điều kiện hoàn tất & Khoảng trống còn lại

- **Đã xác minh thực tế**: 4/4 lỗi Round 1 (`BUG-001`..`BUG-004`) đạt `VERIFIED` trên Windows Physical tại commit `0a09aa0`.
- **Chuyển sang vòng 2 (`round-002`)**: Mở rộng kiểm thử sâu thực thi `perturb_humanizer.py`, kiểm tra độ lệch điểm số giữa Python (`analyze_human_score.py`) và TypeScript (`analyzer.ts`), kiểm thử biên nội dung bất thường (chỉ tiêu đề, chỉ dấu câu, bài dài 3.000 từ) và nhánh lỗi thiếu tệp của `CAI_DAT_WINDOWS.bat`.
