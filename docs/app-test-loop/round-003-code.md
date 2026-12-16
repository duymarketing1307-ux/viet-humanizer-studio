# Bàn Giao Sửa Lỗi (Code) — app-test-loop (`round-003`)

- **Danh sách lỗi đã sửa (chuyển sang `READY_FOR_RETEST`)**: `BUG-007`, `BUG-008`, `BUG-009`, `BUG-010`.
- **Tệp thay đổi**:
  - `antigravity-plugin/CAI_DAT_WINDOWS.bat` (thoát `^&`, loại dấu `!` bị nuốt trong `EnableDelayedExpansion`)
  - `antigravity-plugin/GO_CAI_DAT_WINDOWS.bat` (đồng bộ nhãn `v4.2.0`)
  - `skills/viet-humanizer/scripts/check_plagiarism.py` + bản đồng bộ trong `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/check_plagiarism.py` (chặn 0-prose `< 5` từ, chuẩn hóa cộng dồn `%` đồng nhất Web, in rõ `warnings` khi mọi `--compare` thất bại, thêm `SafeRedirectHandler` chặn SSRF trước từng bước redirect & lọc MIME HTML/text, lọc MediaWiki `ambox`, thêm cờ `--version`)
  - Gói phân phối mới: `viet-humanizer-v4.2.0-team-kit.zip` (`74.995` bytes)
- **Kiểm tra kỹ thuật cục bộ**: `ast.parse` 4 script Python sạch lỗi (`CLI_SYNTAX_OK`).
- **Phạm vi Retest & hồi quy cần chạy**:
  1. Giải nén ZIP v4.2.0, chạy `CAI_DAT_WINDOWS.bat --silent` & `GO_CAI_DAT_WINDOWS.bat --yes --silent` trong sandbox `%TEMP%` (`0` lỗi `is not recognized`, đúng `v4.2.0`).
  2. Chạy `check_plagiarism.py` trên 0-prose (`rc=2`), SSRF URL & file không tồn tại (in đúng nguyên nhân ra `stderr`), URL `.svg` (báo lỗi MIME không hỗ trợ), unit test `SafeRedirectHandler` chặn redirect sang `127.0.0.1`, và kiểm tra cộng dồn `%` trên bài mẫu `strict`/`standard`/`relaxed`.
