# Báo Cáo Retest (Tester) — app-test-loop (`round-003`)

- **Bản kiểm thử đối chiếu**: Commit `826aca2`, gói `viet-humanizer-v4.2.0-team-kit.zip` (`74.995` bytes), Physical Windows NT 10.0.26300.0 (AMD64), Python 3.14.7.
- **Thời điểm xác minh**: `2026-12-16 23:18 +07:00`

## Kết quả xác minh từng lỗi

| ID | Trạng thái | Bằng chứng thực tế sau bản sửa (`826aca2`) |
| :--- | :--- | :--- |
| **BUG-007** | **VERIFIED** | Chạy `CAI_DAT_WINDOWS.bat --silent` trong sandbox `%TEMP%`: `INST_EXIT=0`, `HAS_NOT_RECOGNIZED=False`, `HAS_V42=True`, `Kiem tra 4 script Python: HOP LE 100%`. Chạy `GO_CAI_DAT_WINDOWS.bat --yes --silent`: `UNINST_EXIT=0`, `HAS_V42=True`, thư mục plugin được gỡ sạch (`REMOVED=True`). |
| **BUG-008** | **VERIFIED** | Văn bản 0 từ văn xuôi trả `rc=2` kèm thông báo `"Văn bản đầu vào không đủ từ văn xuôi để đối chiếu đạo văn (chỉ có 0 từ, cần tối thiểu 5 từ)"` (không báo `100% Độc bản` ảo). Bài mẫu ở cả 3 mức `strict`/`standard`/`relaxed` đều cho `overall=50%`, `exact=36.0%`, `para=14.2%`, `unique=50%` (`diff=0.2`, `overall + unique = 100`). |
| **BUG-009** | **VERIFIED** | `--compare http://127.0.0.1:8080/secret` trả `rc=2` và in rõ `"URL bị chặn bởi chính sách an toàn SSRF"`; `--compare missing.txt` trả `rc=2` và in rõ `"Không tìm thấy nguồn đối chiếu"`. |
| **BUG-010** | **VERIFIED** | `--compare https://viet-humanizer-studio.pages.dev/favicon.svg` trả `rc=2` với thông báo `"Không hỗ trợ định dạng nội dung (image/svg+xml)"`; kiểm thử unit `SafeRedirectHandler().redirect_request(..., 'http://127.0.0.1/internal')` ném lỗi chặn SSRF trước khi gửi request (`BUG010_REDIRECT_BLOCKED: True`). |

## Kiểm tra hồi quy
- `check_plagiarism.py --version` trả `0` với chuỗi `Viet Humanizer Studio check_plagiarism 4.2.0`.
- Không còn lỗi nào ở trạng thái `OPEN` hoặc `REOPENED` sau `round-003`.
