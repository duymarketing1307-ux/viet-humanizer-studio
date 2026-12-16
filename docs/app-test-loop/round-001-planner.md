# Báo Cáo Planner — round-001

- **Vai trò**: Planner
- **Vòng**: `round-001`
- **Thời điểm**: `2026-12-16 20:51 +07:00`
- **Đầu vào đã đối chiếu**: `docs/app-test-loop/round-001-tester.md`, `docs/app-test-loop/BUGS.md`, plugin `viet-humanizer` v4.0.0 & repo `antigravity-plugin/` tại commit `3aafae7`

## 1. Tổng hợp phân loại & Gộp lỗi trùng

- **Sẵn sàng bàn giao cho Code (`PLANNED`)**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004`
- **Bị chặn (`BLOCKED`)**: Không có.
- **Lỗi trùng đã gộp**: Không có.

## 2. Kế hoạch chi tiết theo từng lỗi

### BUG-001: `render_scorecard.py` không thoát chuỗi `</script>` khi nhúng JSON vào thẻ `<script>` và in log cũ `v3.0`

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `skills/viet-humanizer/scripts/render_scorecard.py:135, 148` nhúng thẳng `json.dumps(...)` vào thẻ `<script>` mà không thoát `</` (`</script>`) và `<!--`; dòng `480` vẫn in `Scorecard v3.0 written to:`.
- **Hướng sửa**: Tạo hàm `safe_js_json(val)` dùng `json.dumps(val, ensure_ascii=False).replace("</", "<\\/").replace("<!--", "<\\!--").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")` cho cả `js_final` và `js_plain`; cập nhật log dòng 480 thành `Scorecard v4.0 written to:`.
- **Thành phần bị ảnh hưởng**: `skills/viet-humanizer/scripts/render_scorecard.py` (cả bản cài cục bộ và `antigravity-plugin/viet-humanizer/`).
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**:
  1. Xuất HTML Scorecard từ bài viết chứa `</script><img src=x onerror=alert(1)>` không còn chuỗi `</script>` thô bên trong khai báo `FULL_TEXT`/`PLAIN_TEXT`.
  2. File HTML hiển thị đủ 5 trục + E-E-A-T khi đọc UTF-8, stdout in `Scorecard v4.0 written to:`.
- **Phạm vi hồi quy**: Xuất Scorecard có `--before` và không có `--before`, nội dung có dấu ngoặc kép/xuống dòng tiếng Việt.

### BUG-002: `analyze_human_score.py` phạt oan tệp văn bản Windows UTF-8 BOM thành `Google SEO Hygiene FAIL` (`40/100`)

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `skills/viet-humanizer/scripts/analyze_human_score.py:739-740` gọi `read_text(encoding="utf-8")`, giữ lại byte BOM đầu file `\ufeff` khiến `check_seo_hygiene` bắt lỗi `U+FEFF` tại vị trí `0`.
- **Hướng sửa**: Đổi `read_text(encoding="utf-8-sig")` cho cả `--input` và `--source` để tự tách BOM tiêu chuẩn của file Windows mà vẫn giữ nguyên cơ chế bắt mọi `\ufeff` / `\u200b` bị chèn vào giữa nội dung.
- **Thành phần bị ảnh hưởng**: `skills/viet-humanizer/scripts/analyze_human_score.py` (và đồng bộ vào `antigravity-plugin/`).
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**:
  1. Tệp UTF-8 BOM sạch từ Windows Notepad cho `seo_hygiene.passed == True` và không bị ép điểm `40`.
  2. Tệp chứa `\u200b` hoặc `\ufeff` chèn giữa câu và ký tự Cyrillic `а` (`U+0430`) vẫn bị bắt `seo_hygiene.passed == False`.
- **Phạm vi hồi quy**: File UTF-8 không BOM, file rỗng, file 1 từ, đường dẫn tiếng Việt có dấu.

### BUG-003: `analyze_human_score.py` hiển thị `false_flag_risk_pct = 3%` trên văn bản vi phạm nguồn mơ hồ, clickbait YMYL và nhồi từ khóa

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `skills/viet-humanizer/scripts/analyze_human_score.py:567-576` tính `false_flag_raw` thuần từ Trục 1–3 nên không cộng rủi ro khi gặp lỗi Google Spam / E-E-A-T nghiêm trọng hoặc Hygiene FAIL.
- **Hướng sửa**: Đồng bộ công thức với Web App (`analyzer.ts`): cộng `+10` mỗi nguồn mơ hồ, `+12` mỗi clickbait YMYL, `+14` nếu `keyword_stuffing`, và đặt sàn tối thiểu `>= 75%` nếu `not seo_hygiene["passed"]`.
- **Thành phần bị ảnh hưởng**: `skills/viet-humanizer/scripts/analyze_human_score.py`.
- **Phụ thuộc**: Đồng bộ 1:1 với `BUG-003` bên `website-test-loop`.
- **Tiêu chí nghiệm thu quan sát được**: Mẫu spam chứa `\u200b` + Cyrillic + nguồn mơ hồ + YMYL hype + nhồi từ khóa trả `false_flag_risk_pct >= 75%`; bài viết sạch vẫn giữ `<= 12%`.
- **Phạm vi hồi quy**: Bài mẫu AI gốc vẫn giữ nguy cơ báo oan cao (`~89%`).

### BUG-004: Bộ cài đặt 1 chạm còn nhãn cũ `v3.0.0` / `4 trục`, nuốt lỗi kiểm tra Python sớm và để sót `__pycache__`

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: Khi nâng cấp `plugin.json` lên `4.0.0`, các file ngoài thư mục `viet-humanizer/` (`CAI_DAT_WINDOWS.bat`, `cai_dat_macos_linux.command`, `HUONG_DAN_CAI_DAT_NHANH.md`) chưa được cập nhật; `CAI_DAT_WINDOWS.bat:55-58` chạy `py_compile` không có `-B` và chỉ kiểm tra `!ERRORLEVEL!` sau lệnh thứ 3; `GO_CAI_DAT_WINDOWS.bat:18` so sánh trực tiếp `"%CONFIRM%"=="Y"` không cắt khoảng trắng.
- **Hướng sửa**:
  - Cập nhật toàn bộ nhãn sang **`v4.0.0`** và **`5 trục + Google E-E-A-T`** trên `.bat`, `.command` và `HUONG_DAN_CAI_DAT_NHANH.md`.
  - Trong `CAI_DAT_WINDOWS.bat`: dùng `py -3 -B` / `python -B` (không sinh `__pycache__`), cộng dồn `PY_ERR` cho cả 3 script (không nuốt lỗi sớm), và hỗ trợ tham số `--silent` để chạy không dừng `pause` khi cần tự động hóa.
  - Trong `GO_CAI_DAT_WINDOWS.bat`: chuẩn hóa cắt khoảng trắng (`set "CONFIRM=%CONFIRM: =%"`) và hỗ trợ `--yes` / `--silent` an toàn cho kiểm thử sandbox.
  - Đồng bộ lại thư mục `antigravity-plugin/viet-humanizer` và đóng gói lại `viet-humanizer-v4.0.0-team-kit.zip`.
- **Thành phần bị ảnh hưởng**: `antigravity-plugin/CAI_DAT_WINDOWS.bat`, `GO_CAI_DAT_WINDOWS.bat`, `cai_dat_macos_linux.command`, `HUONG_DAN_CAI_DAT_NHANH.md`, `viet-humanizer-v4.0.0-team-kit.zip`.
- **Phụ thuộc**: Thực hiện sau khi hoàn tất sửa `BUG-001..003` trong plugin để gói ZIP mới chứa toàn bộ bản vá.
- **Tiêu chí nghiệm thu quan sát được**:
  1. 0 chuỗi lỗi thời `3.0.0` / `4 truc` / `4 trục` trong bộ cài và hướng dẫn.
  2. Chạy `CAI_DAT_WINDOWS.bat --silent` trong sandbox thoát `0`, `0` thư mục `__pycache__` sinh ra, phát hiện đủ cả 3 script.
  3. Chạy `GO_CAI_DAT_WINDOWS.bat` với input `Y ` gỡ sạch 100% thư mục plugin trong sandbox.
- **Phạm vi hồi quy**: Nâng cấp đè từ bản cài đã tồn tại trong sandbox, lỗi khi thiếu `viet-humanizer\plugin.json`.

## 3. Bàn giao bước tiếp theo

- **Chuyển cho**: `Code`
- **Danh sách lỗi giao sửa**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004` (`PLANNED`)
- **Ràng buộc an toàn**: Luôn chạy kiểm thử cài/gỡ trong `USERPROFILE` cô lập, không phá cấu hình người dùng.
