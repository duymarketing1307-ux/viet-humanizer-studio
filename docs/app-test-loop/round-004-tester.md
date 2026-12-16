# Báo Cáo Tester — app-test-loop (`round-004`)

- **Mục tiêu vòng**: Stress-test biên & kiểm thử đối kháng vòng 2 cho `check_plagiarism.py` và luồng cài đè nâng cấp Windows `v4.2.0`.
- **Môi trường / Build**: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, commit `826aca2` (`viet-humanizer-v4.2.0-team-kit.zip`).
- **Thời điểm quan sát**: `2026-12-16 23:25 +07:00`

## Các ca kiểm thử đã thực hiện

| Ca test | Kết quả | Tóm tắt thực tế |
| :--- | :--- | :--- |
| TC-A11: Lách đạo văn bằng ký tự ẩn `\u200b` & `\u00ad` chèn vào giữa từ | **FAIL** | Tỷ lệ phát hiện tụt từ `100%` xuống còn **`54%`** (`exact=53.8%`) do `norm_tokens` tách từ tại vị trí ký tự ẩn. |
| TC-A12: Đối chiếu đa nguồn (3 nguồn: yếu + mạnh + nguồn rỗng) | **PASS** | Bỏ qua gọn nguồn rỗng (`scanned=2`), chọn nguồn khớp mạnh hơn (`m_s2.txt`: S#1 `EXACT 100%`, S#2 `PARAPHRASE 82%`, S#3 `UNIQUE 0%`, tổng `58%` / `42%`). |
| TC-A13: Truyền tệp nhị phân `.zip` vào `--input` và `--compare` | **FAIL** | Crash unhandled `UnicodeDecodeError` (`rc=1`, in stack traceback thô). |
| TC-A14: Truyền thư mục vào `--input` | **PASS** | Trả `rc=2` sạch, không traceback. |
| TC-A15: `--exclude-urls` chữ hoa + gạch chéo cuối (`HTTPS://WWW.VI.WIKIPEDIA.ORG/`) | **PASS** | Loại trừ chính xác (`scanned=0`, `overall=0%`). |
| TC-A16: Cài đè nâng cấp (`CAI_DAT_WINDOWS.bat --silent` chạy 2 lần liên tiếp có tệp cũ `stale_old_v3.txt`) | **PASS** | `rc1=0`, `rc2=0`, xóa sạch tệp cũ (`stale_removed=True`), `0` lỗi cmd. |
| TC-A17: HTML `div` lồng nhau (`sidebar-box` + `<main>`) | **PASS** | Giữ nguyên `<main>`, loại bỏ sạch sidebar. |

## 1. Lỗi xác nhận (`Confirmed`)

### BUG-011 (P1) — `check_plagiarism.py` bị lách bằng ký tự ẩn Zero-Width (`\u200b`/`\u00ad`), tụt phát hiện từ `100%` xuống `54%`
- **Bước tái hiện**: Chèn 4 ký tự `\u200b`/`\u00ad` vào giữa từ trong câu copy nguyên văn rồi chạy `--compare` với câu gốc sạch.
- **Thực tế**: Báo `54%` trùng lặp thay vì `100%` (nếu chèn dày hơn sẽ bị lách về `0%`).
- **Mong đợi**: Làm sạch mọi ký tự vô hình Zero-Width/Soft-Hyphen trước khi tách từ để bắt chuẩn **`100% EXACT`**.

### BUG-012 (P2) — `check_plagiarism.py` crash stack trace `UnicodeDecodeError` khi lỡ truyền tệp nhị phân vào `--input` hoặc `--compare`
- **Bước tái hiện**: Chạy `--input <file>.zip` hoặc `--compare <file>.zip`.
- **Thực tế**: Thoát `rc=1` kèm stack trace Python chưa bắt.
- **Mong đợi**: Bắt `(UnicodeDecodeError, OSError)` + kiểm tra byte `NUL`, in thông báo lỗi tiếng Việt gọn gàng ra `stderr` và thoát `rc=2`.

## 2. Nghi vấn / Ca chưa chạy / Cải tiến
- **Ca chưa chạy**: Kiểm thử trực tiếp trên macOS/Linux (chỉ kiểm tra tĩnh).
