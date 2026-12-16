# Bàn Giao Sửa Lỗi (Code) — app-test-loop (`round-004`)

- **Danh sách lỗi đã sửa (chuyển sang `READY_FOR_RETEST`)**: `BUG-011`, `BUG-012`.
- **Tệp thay đổi**:
  - `skills/viet-humanizer/scripts/check_plagiarism.py` (đồng bộ sang `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/check_plagiarism.py`): thêm `ZERO_WIDTH_STRIP_RE` xóa sạch ký tự vô hình `\u200b`..`\u200f`, `\u00ad`, `\u2060`, `\ufeff`, `\u180e` trong `strip_markdown_for_scan` & `norm_tokens`; thêm `read_text_file_safe(path)` chặn tệp nhị phân/sai UTF-8 gọn gàng (`rc=2`, `0` traceback).
  - Gói phân phối mới: `viet-humanizer-v4.2.0-team-kit.zip`.
- **Phạm vi Retest**: Chạy lại `run_r4.py` xác minh `ZERO_WIDTH_BYPASS` đạt `100% EXACT` và `BINARY_INPUT` / `BINARY_COMPARE` trả `rc=2` với `has_traceback=False`.
