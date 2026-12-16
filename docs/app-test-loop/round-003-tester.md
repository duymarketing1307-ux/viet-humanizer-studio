# Báo Cáo Tester — app-test-loop (`round-003`)

- **Mục tiêu vòng**: Audit chức năng mới **Check Đạo Văn DeepSearch™ v4.2** trên Desktop Antigravity Plugin (`check_plagiarism.py`, bộ cài/gỡ cài đặt 1 chạm Windows và gói phân phối `viet-humanizer-v4.2.0-team-kit.zip`).
- **Môi trường / Build**:
  - Thiết bị: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7
  - Build / Commit: `d287685` (`viet-humanizer` v4.2.0)
  - Cấu hình chưa kiểm tra: macOS, Linux, mobile Android/iOS (không thuộc kiến trúc plugin Desktop)
- **Thời điểm quan sát**: `2026-12-16 23:05 +07:00`

## Các ca kiểm thử đã thực hiện

| Ca test | Kết quả | Tóm tắt thực tế |
| :--- | :--- | :--- |
| TC-A1: Giải nén ZIP v4.2.0 + chạy `CAI_DAT_WINDOWS.bat --silent` trong sandbox `%TEMP%` & rà soát `GO_CAI_DAT_WINDOWS.bat` | **FAIL** | Cài thành công (`version=4.2.0`, `0` file `.pyc`, đủ `check_plagiarism.py`) nhưng in lỗi `'Scorecard)...' is not recognized` do ký tự `&` chưa thoát; dấu `!` bị nuốt; `GO_CAI_DAT_WINDOWS.bat` vẫn hiện `v4.0.0`. |
| TC-A2: Đối chiếu tiếng Việt NFD vs NFC | **PASS** | `rc=0`, `overall=100%`, `exact=100.0%` (chuẩn hóa NFC hoạt động tốt). |
| TC-A3: Văn bản 0 từ văn xuôi (chỉ code block + dấu câu) ở `--compare` và `--web` | **FAIL** | Trả `rc=0`, `totalWords=0`, `checkedSentences=0` nhưng báo **`uniquePct=100%`** và `[OK] Không phát hiện câu trùng lặp`. |
| TC-A4: Chặn SSRF (`127.0.0.1`, `169.254.169.254`, `localhost`, `[::1]`, `0.0.0.0`, `2130706433`, `127.1`) | **FAIL (UX/Code)** | Chặn kết nối được ở bước đầu nhưng nuốt mất toàn bộ `warnings` lý do SSRF, chỉ in thông báo sai ngữ cảnh `"Cần truyền ít nhất 1 nguồn qua --compare"`. Ngoài ra `urlopen` chưa kiểm tra SSRF trước mỗi bước redirect HTTP 302. |
| TC-A5: Đường dẫn tương đối `--json-out rel_test_out.json` | **PASS** | `rc=0`, tạo tệp JSON thành công. |
| TC-A6: Hiệu năng bài dài 4.740 từ (120 câu) | **PASS** | `rc=0`, chạy hết `0.45s`, `overall=100%`. |
| TC-A7: `--compare` với file không tồn tại & URL ảnh `favicon.svg` | **FAIL** | Nuốt `warnings` thật; `fetch_clean_page` không từ chối MIME binary/`image/svg+xml` trước khi decode UTF-8. |
| TC-A8: Độ nhạy `strict` / `standard` / `relaxed` | **FAIL (Math)** | Đơn điệu đúng (`strict 55% >= standard 43% >= relaxed 43%`), nhưng ở `standard`/`relaxed` hiển thị `exact 0% + para 57.6%` trong khi `overall = 43%`, gây lệch cộng dồn `overall + unique` vs `exact + para`. |
| TC-A9: `--compare` URL Wikipedia thật & `--exclude-urls` | **PASS** | Tải sạch trang Wikipedia (`0.92s`, `57%`) và loại trừ về `0%` khi bật `--exclude-urls vi.wikipedia.org`. |
| TC-A10: Tách HTML bỏ `<header>/<nav>/<footer>` | **PASS** | Giữ nguyên 2 đoạn nội dung chính, bỏ sạch menu và footer. |

## 1. Lỗi xác nhận (`Confirmed`)

### BUG-007 (P2) — `CAI_DAT_WINDOWS.bat` lỗi ký tự `&` chưa thoát khi `echo` và `GO_CAI_DAT_WINDOWS.bat` còn nhãn cũ `v4.0.0`
- **Bước tái hiện**: Chạy `CAI_DAT_WINDOWS.bat --silent` trong cmd Windows; mở đọc `GO_CAI_DAT_WINDOWS.bat`.
- **Thực tế**: Dòng `[3/3]` in lỗi `'Scorecard)...' is not recognized as an internal or external command`; `CAI DAT HOAN TAT!` mất dấu `!`; `GO_CAI_DAT_WINDOWS.bat` ghi `v4.0.0`.
- **Mong đợi**: Không có lỗi cmd, giữ nguyên văn bản hiển thị, đồng bộ `v4.2.0` trên cả bộ cài và bộ gỡ cài đặt.

### BUG-008 (P2) — `check_plagiarism.py` chấm `100% Độc bản` ảo cho văn bản 0 từ văn xuôi và lệch công thức cộng `%` giữa `exact/paraphrase` với `overall`
- **Bước tái hiện**: Chạy `check_plagiarism.py` trên file chỉ chứa code block/ký tự (`0` từ), và chạy mẫu có câu Paraphrase (`standard` cho `overall=43%`, `paraphraseMatchPct=57.6%`).
- **Thực tế**: Văn bản 0 từ vẫn ra `rc=0`, `uniquePct=100%`; bài có Paraphrase ra `unique (57%) + para (57.6%) = 114.6%`.
- **Mong đợi**: Từ chối hoặc đặt `uniquePct=0%` + cảnh báo rõ khi `totalWords == 0` / `checkedSentences == 0`; `exactMatchPct + paraphraseMatchPct` khớp nhất quán với `overallPlagiarismPct` (`overall + unique == 100%`).

### BUG-009 (P2) — `check_plagiarism.py` nuốt lý do lỗi thật (`warnings`) khi toàn bộ nguồn `--compare` bị chặn SSRF hoặc không tìm thấy
- **Bước tái hiện**: Chạy `check_plagiarism.py --input nfc.txt --compare http://127.0.0.1:8080/secret` hoặc `--compare missing.txt`.
- **Thực tế**: In lỗi chung `"LỖI: Cần truyền ít nhất 1 nguồn qua --compare..."` dù người dùng đã truyền `--compare`.
- **Mong đợi**: In ra đầy đủ chi tiết lý do từng nguồn thất bại (SSRF bị chặn, không tìm thấy file, lỗi HTTP/MIME) ra `stderr`.

### BUG-010 (P2) — `check_plagiarism.py` thiếu kiểm tra SSRF trước mỗi bước HTTP redirect và chưa lọc MIME binary/`image/svg+xml`
- **Bước tái hiện**: Kiểm tra mã `fetch_clean_page` trong `check_plagiarism.py` và chạy `--compare https://viet-humanizer-studio.pages.dev/favicon.svg`.
- **Thực tế**: `urllib.request.urlopen` tự theo redirect trước khi kiểm tra `is_safe_public_url(final_url)`; không chặn MIME `image/*`, `application/pdf`, `application/octet-stream` trước khi decode UTF-8.
- **Mong đợi**: Chặn redirect sang IP nội bộ ngay trong `HTTPRedirectHandler` và chỉ cho phép MIME `text/html`, `application/xhtml+xml`, `text/plain`.

## 2. Nghi vấn (`Suspected`)
- Không có.

## 3. Ca chưa chạy (`Not Run`)
- Không chạy kiểm thử trực tiếp trên macOS/Linux (máy hiện tại là Windows 10/11; chỉ kiểm tra tĩnh script `cai_dat_macos_linux.command`).
- Không test `SERPER_API_KEY` trả phí (không có khóa thật trong môi trường test).

## 4. Cải tiến (`Improvement`)
- Bổ sung cờ `--version` cho `check_plagiarism.py` để tiện kiểm tra bản cài đặt tự động.
