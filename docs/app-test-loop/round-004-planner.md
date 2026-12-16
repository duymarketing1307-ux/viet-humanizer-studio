# Kế Hoạch Sửa Lỗi (Planner) — app-test-loop (`round-004`)

- **Cơ sở lập kế hoạch**: [round-004-tester.md](./round-004-tester.md), [BUGS.md](./BUGS.md), commit `826aca2`.
- **Trạng thái bàn giao sang Code**: `BUG-011`, `BUG-012` → **`PLANNED`**.

## Chi tiết kế hoạch

### BUG-011 (P1) — Khử sạch ký tự vô hình Zero-Width & Soft-Hyphen trong `check_plagiarism.py`
- **Nguyên nhân gốc đã xác minh**: `strip_markdown_for_scan` và `norm_tokens` trong `check_plagiarism.py` không loại bỏ `[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u180e]` trước khi khớp regex từ.
- **Hướng sửa**: Bổ sung `ZERO_WIDTH_STRIP_RE` và xóa sạch trong cả `strip_markdown_for_scan` lẫn `norm_tokens` (đồng bộ 100% với `src/engine/plagiarism.ts`).
- **Tiêu chí nghiệm thu**: Chạy `obf.txt` (chứa `\u200b`/`\u00ad`) so với `clean.txt` đạt **`overall=100%`, `exact=100.0%`**.

### BUG-012 (P2) — Bắt lỗi tệp nhị phân / sai mã hóa UTF-8 trong `read_text_file_safe`
- **Nguyên nhân gốc đã xác minh**: `open(..., encoding="utf-8-sig").read()` trong `main()` không có `try/except (UnicodeDecodeError, OSError)` và không kiểm tra byte `\x00`.
- **Hướng sửa**: Tạo hàm `read_text_file_safe(path)` đọc 8KB đầu kiểm tra `\x00` và giải mã `utf-8-sig`, trả thông báo lỗi tiếng Việt rõ ràng (`rc=2` cho `--input`, ghi cảnh báo gọn cho `--compare`, `0` traceback).
- **Tiêu chí nghiệm thu**: Truyền tệp `.zip` vào `--input` và `--compare` đều thoát `rc=2`, `has_traceback=False`, có thông báo tiếng Việt rõ ràng.
