# Báo Cáo Retest (Tester) — app-test-loop (`round-004`)

- **Bản kiểm thử đối chiếu**: Commit `247e195`, gói `viet-humanizer-v4.2.0-team-kit.zip` (`75.407` bytes), Physical Windows NT 10.0.26300.0 (AMD64), Python 3.14.7.
- **Thời điểm xác minh**: `2026-12-16 23:35 +07:00`

## Kết quả xác minh từng lỗi

| ID | Trạng thái | Bằng chứng thực tế sau bản sửa (`247e195`) |
| :--- | :--- | :--- |
| **BUG-011** | **VERIFIED** | Chạy `run_r4.py` ca `ZERO_WIDTH_BYPASS` (câu gốc chèn 4 ký tự ẩn `\u200b`/`\u00ad` vào giữa từ): `rc=0`, **`overall=100%`**, **`exact=100.0%`**, `kind=EXACT` (không còn tụt xuống `54%`). |
| **BUG-012** | **VERIFIED** | Truyền tệp `.zip` vào `--input` và `--compare` đều trả `rc=2`, `has_traceback=False`, in thông báo lỗi tiếng Việt rõ ràng `"Tệp '...' là tệp nhị phân (không phải văn bản UTF-8 thuần .txt/.md)."` |

## Kiểm tra hồi quy vòng 2
- Đối chiếu đa nguồn (3 nguồn có 1 nguồn rỗng): `PASS` (`scanned=2`, `overall=58%`, `exact=37.3%`, `para=20.3%`, `uniq=42%`, `S#1 EXACT 100%`, `S#2 PARAPHRASE 82%`, `S#3 UNIQUE`).
- `--exclude-urls` chữ hoa + gạch chéo cuối: `PASS` (`scanned=0`, `overall=0%`).
- Cài đè nâng cấp Windows 2 lần liên tiếp: `PASS` (`rc1=0`, `rc2=0`, `stale_removed=True`, `err_in_out=False`).
- Tách HTML `div` lồng nhau: `PASS` (`has_main=True`, `has_sidebar=False`).
- Tổng kết `app-test-loop`: **`12/12` lỗi `VERIFIED`, `0` lỗi mở**.
