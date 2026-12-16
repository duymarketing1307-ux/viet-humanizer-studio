# Báo Cáo Tester — round-001

- **Vai trò**: Tester
- **Vòng**: `round-001`
- **Thời điểm**: `2026-12-16 20:48 +07:00`
- **Nguồn / Build**: Bộ Antigravity Plugin + CLI Toolkit `viet-humanizer` v4.0.0 (`antigravity-plugin/`, commit `3aafae7`, gói ZIP `viet-humanizer-v4.0.0-team-kit.zip`)
- **Môi trường thực tế**: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, sandbox `USERPROFILE` cô lập (không chạm cấu hình thật của người dùng)
- **Tài khoản / Dữ liệu test**: Dữ liệu mẫu cục bộ không chứa PII/token; kiểm thử cài đặt & gỡ cài đặt trong thư mục tạm cô lập.

## 1. Phạm vi và các ca đã chạy

| Mã ca | Nhóm kiểm thử | Mô tả ngắn | Kết quả | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| TC-A01 | Đóng gói & Phiên bản | Đối chiếu phiên bản giữa `plugin.json` (`4.0.0`) với trình cài đặt & tài liệu | FAIL | Mở lỗi `BUG-004` (5 chỗ v3 ở `.bat`, 2 ở `.command`, 7 ở `HUONG_DAN`) |
| TC-A02 | Cài đặt Windows | Chạy `CAI_DAT_WINDOWS.bat` vào `USERPROFILE` cô lập | FAIL | Cài được (exit `0`) nhưng tạo sót `__pycache__` và bỏ sót lỗi `py_compile` (`BUG-004`) |
| TC-A03 | Gỡ cài đặt Windows | Chạy `GO_CAI_DAT_WINDOWS.bat` với xác nhận `Y` (có khoảng trắng) | FAIL | Không gỡ khi input có khoảng trắng thừa (`BUG-004`) |
| TC-A04 | CLI `analyze_human_score.py` | Kiểm tra biên: file rỗng, 1 từ, UTF-8 BOM (Windows Notepad), đường dẫn có dấu/khoảng trắng, mẫu spam/E-E-A-T, thiếu file | FAIL | Mở lỗi `BUG-002` (UTF-8 BOM bị phạt `score=40`) và `BUG-003` (mẫu spam báo `ff=3%`); file rỗng/1 từ/thiếu file đạt |
| TC-A05 | CLI `perturb_humanizer.py` | Chạy `perturb_humanizer.py --help` | PASS | Hiển thị trợ giúp đúng cú pháp |
| TC-A06 | CLI `render_scorecard.py` | Xuất HTML Scorecard với tiêu đề chứa `</script><img onerror=...>` | FAIL | Mở lỗi `BUG-001` (thoát thẻ `</script>` ngay trong khối JS `FULL_TEXT`, log còn ghi `v3.0`) |
| TC-A07 | Gói phân phối ZIP | Kiểm tra tồn tại & dung lượng `viet-humanizer-v4.0.0-team-kit.zip` | PASS | Tồn tại (`61.293` bytes), cần đóng gói lại sau khi sửa `BUG-001..004` |

## 2. Lỗi xác nhận (Confirmed Bugs)

### BUG-001: `render_scorecard.py` không thoát chuỗi `</script>` khi nhúng JSON vào thẻ `<script>` và in log cũ `v3.0`

- **ID**: `BUG-001`
- **Mức độ**: `P1`
- **Trạng thái**: `OPEN`
- **Môi trường / Build**: Windows NT 10.0.26300.0 Physical, Python 3.14.7, `viet-humanizer` v4.0.0 (commit `3aafae7`)
- **Điều kiện tiên quyết**: Có bài viết đầu vào chứa chuỗi `</script>` (ví dụ bài SEO kỹ thuật hướng dẫn gắn Schema JSON-LD).
- **Các bước tái hiện**:
  1. Tạo file markdown chứa `# Test</script><img src=x onerror=alert(1)>`.
  2. Chạy `analyze_human_score.py` tạo JSON, sau đó chạy `render_scorecard.py --after ... --text ... --out scorecard.html`.
  3. Kiểm tra khối `<script>` của file HTML sinh ra và stdout.
- **Kết quả thực tế**: Biến `const FULL_TEXT = "...</script>..."` chứa nguyên chuỗi `</script>` làm vỡ khối JS Scorecard (và cho phép thực thi thẻ HTML chèn sau đó khi mở trên trình duyệt); stdout vẫn in `Scorecard v3.0 written to: ...`.
- **Kết quả mong đợi**: Chuỗi `</` trong `js_final` và `js_plain` được thoát an toàn thành `<\/` (và `<!--` thành `<\!--`); stdout ghi `Scorecard v4.0 written to: ...`.
- **Tác động**: Làm hỏng hoàn toàn chức năng nút Sao chép trên Scorecard HTML và gây rủi ro XSS cục bộ khi người dùng mở báo cáo của bài viết có chứa mã HTML/Schema.
- **Bằng chứng đã làm sạch**: Kết quả chạy TC-A06: `raw_script_breakout_in_js=True`, stdout `Scorecard v3.0 written to: [REDACTED]\scorecard_xss.html`.

### BUG-002: `analyze_human_score.py` phạt oan tệp văn bản Windows UTF-8 BOM thành `Google SEO Hygiene FAIL` (`40/100`)

- **ID**: `BUG-002`
- **Mức độ**: `P1`
- **Trạng thái**: `OPEN`
- **Môi trường / Build**: Windows NT 10.0.26300.0 Physical, Python 3.14.7, `viet-humanizer` v4.0.0 (commit `3aafae7`)
- **Điều kiện tiên quyết**: Lưu một bài viết hoàn toàn sạch bằng Windows Notepad hoặc Word xuất UTF-8 có BOM (`EF BB BF` ở đầu file).
- **Các bước tái hiện**:
  1. Lưu văn bản sạch `# Tiêu đề Vinhomes Kỳ Hòa\r\n\r\nKhu đất tại số 238 đường 3 Tháng 2 rộng 8,2 ha.` với encoding UTF-8 BOM.
  2. Chạy `analyze_human_score.py --input notepad_bom.txt --keywords "Vinhomes Kỳ Hòa"`.
- **Kết quả thực tế**: `seo_hygiene.passed = False`, `zero_width_count = 1` (`U+FEFF` tại `index: 0`), điểm bị ép tụt xuống `40/100`.
- **Kết quả mong đợi**: Tự động bỏ qua UTF-8 BOM chuẩn ở byte đầu tệp (`utf-8-sig`) nhưng vẫn phát hiện và phạt nếu `\ufeff` hoặc `\u200b` bị chèn lén vào giữa nội dung văn bản.
- **Tác động**: Gây báo lỗi giả diện rộng cho người dùng Windows lưu bài bằng Notepad/Word.
- **Bằng chứng đã làm sạch**: TC-A04c: `4c UTF8-BOM exit=0 | hygiene_passed=False | zw_count=1 | score=40`.

### BUG-003: `analyze_human_score.py` hiển thị `false_flag_risk_pct = 3%` trên văn bản vi phạm nguồn mơ hồ, clickbait YMYL và nhồi từ khóa

- **ID**: `BUG-003`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / Build**: Windows NT 10.0.26300.0 Physical, Python 3.14.7, `viet-humanizer` v4.0.0 (commit `3aafae7`)
- **Điều kiện tiên quyết**: File mẫu 45 từ chứa `"Trong bối cảnh"`, `"Theo các chuyên gia"`, `"chắc chắn sinh lời 100%"`, lặp từ khóa `Vinhomes Kỳ Hòa` 5 lần.
- **Các bước tái hiện**:
  1. Chạy `analyze_human_score.py` với `--keywords "Vinhomes Kỳ Hòa"` trên file mẫu trên.
- **Kết quả thực tế**: `vague=1`, `hype=1`, `stuffing=True`, nhưng `false_flag_risk_pct = 3%`.
- **Kết quả mong đợi**: `false_flag_risk_pct` phản ánh đúng mức rủi ro tăng cao khi dính lỗi nguồn mơ hồ, clickbait YMYL, nhồi từ khóa hoặc vi phạm Hygiene (đồng bộ công thức với Web App).
- **Tác động**: Báo cáo CLI & Scorecard hiển thị rủi ro thấp giả tạo trên bài viết spam.
- **Bằng chứng đã làm sạch**: TC-A04d: `score=88 | ff=3 | vague=1 | hype=1 | stuffing=True`.

### BUG-004: Bộ cài đặt 1 chạm còn nhãn cũ `v3.0.0` / `4 trục`, nuốt lỗi kiểm tra Python sớm và để sót `__pycache__`

- **ID**: `BUG-004`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / Build**: Windows NT 10.0.26300.0 Physical, gói `antigravity-plugin/` (commit `3aafae7`)
- **Điều kiện tiên quyết**: Chạy `CAI_DAT_WINDOWS.bat` và `GO_CAI_DAT_WINDOWS.bat` trong thư mục `USERPROFILE` cô lập.
- **Các bước tái hiện**:
  1. Kiểm tra chuỗi phiên bản trong `CAI_DAT_WINDOWS.bat`, `cai_dat_macos_linux.command`, `HUONG_DAN_CAI_DAT_NHANH.md`.
  2. Chạy `CAI_DAT_WINDOWS.bat` vào `USERPROFILE` cô lập và kiểm tra thư mục `__pycache__` sinh ra.
  3. Chạy `GO_CAI_DAT_WINDOWS.bat` và nhập `Y ` (có dấu cách thừa ở cuối).
- **Kết quả thực tế**: Còn `5` chỗ ghi `3.0.0`/`4 truc` trong `.bat`, `2` chỗ trong `.command`, `7` chỗ trong `HUONG_DAN`; `CAI_DAT_WINDOWS.bat` tạo `1` thư mục `__pycache__` trong plugin mới cài và chỉ xét `ERRORLEVEL` của script thứ 3; `GO_CAI_DAT_WINDOWS.bat` hủy gỡ khi input có khoảng trắng thừa.
- **Kết quả mong đợi**: Toàn bộ bộ cài và hướng dẫn cập nhật đồng bộ `v4.0.0` & `5 trục`; `CAI_DAT_WINDOWS.bat` kiểm tra đủ mã lỗi của cả 3 script (dùng `-B` tránh sinh `__pycache__`); `GO_CAI_DAT_WINDOWS.bat` xử lý an toàn khoảng trắng quanh chữ `Y`.
- **Tác động**: Gây nhầm lẫn phiên bản cho team content, có thể bỏ lọt lỗi cú pháp Python khi cài và làm bẩn thư mục plugin.
- **Bằng chứng đã làm sạch**: TC-A01..TC-A03 (`Stale v3 refs: bat=5 sh=2 doc=7`, `pycache_dirs_created=1`, `dir_still_exists=True`).

## 3. Nghi vấn (Suspected / Needs Triage)

- `TC-A04d` dùng cú pháp `` `u{200b} `` của PowerShell 7 nên PowerShell 5.1 ghi ký tự thường; cần kiểm thử lại với ký tự Unicode thực `[char]0x200b` và `[char]0x0430` ở vòng Retest / Round 2.

## 4. Ca chưa chạy / Khoảng trống (Not Run / Gaps)

- Chưa chạy kiểm thử thực thi trực tiếp `cai_dat_macos_linux.command` trên macOS/Linux (môi trường hiện tại chỉ có Windows NT 10.0 Physical).
- Chưa chạy kiểm thử thực thi end-to-end `perturb_humanizer.py` biến đổi nội dung (mới chạy `--help`; sẽ mở rộng chạy thực tế ở Round 2).
- Không có ứng dụng native mobile Android/iOS trong phạm vi dự án này (đối tượng `app-test-loop` là gói Desktop Plugin & CLI Toolkit).

## 5. Cải tiến đề xuất (Improvements)

- Hỗ trợ tùy chọn cờ `--silent` (không dừng `pause`) trong `CAI_DAT_WINDOWS.bat` và `GO_CAI_DAT_WINDOWS.bat` để hỗ trợ cài đặt/gỡ tự động và kiểm thử CI sạch sẽ.

## 6. Bàn giao bước tiếp theo

- **Chuyển cho**: `Planner`
- **Danh sách lỗi bàn giao**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004` (`OPEN`)
- **Phụ thuộc / Giới hạn cần lưu ý**: Không có phụ thuộc chặn trên Windows Physical.
