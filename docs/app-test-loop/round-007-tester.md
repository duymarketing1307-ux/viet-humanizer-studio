# Báo Cáo Tester — app-test-loop (Vòng `round-007`)

- **Vai trò**: `Tester`
- **Vòng**: `round-007`
- **Phạm vi**: Kiểm thử chuyên sâu Desktop Antigravity Plugin `viet-humanizer` v5.0.0 (đồng bộ định dạng JSON Brand Voice thật từ Web App `viethumanizer.io.vn`, chống crash tệp nhị phân trên CLI) và ứng dụng đồng hành trình duyệt mới **Chrome Extension PenBot MV3** (`chrome-extension/` & `public/downloads/viet-humanizer-chrome-extension.zip`).
- **Môi trường / Build**:
  - Thiết bị thực tế: **Physical** Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7
  - Commit kiểm thử: `e8c6292` (v7.0.0 Web + v5.0.0 Plugin + v1.0.0 Chrome Extension MV3)
  - Thời điểm quan sát: `2026-12-17 21:31 +07:00`

## 1. Tóm tắt các ca đã chạy

| Ca kiểm thử | Kết quả | Quan sát thực tế |
| :--- | :--- | :--- |
| Truyền tệp JSON Brand Voice xuất thật từ `viethumanizer.io.vn` (`{ schema, profiles: [{ name, bannedPhrases }] }`) vào `analyze_human_score.py --brand-voice` | **FAIL** | `checked_banned_words = 0`, `violation_count = 0` dù bài chứa 2 từ cấm → **`BUG-017`**. |
| `render_scorecard.py` hiển thị cảnh báo vi phạm Brand Voice trong HTML Scorecard | **PASS** | `rc=0`, hiển thị cảnh báo vi phạm đầy đủ trong danh sách câu. |
| Truyền tệp nhị phân giả `.docx` vào `analyze_human_score.py` | **PASS** | `rc=2`, báo lỗi gọn không Traceback. |
| Truyền tệp nhị phân giả `.docx` vào `perturb_humanizer.py` | **FAIL** | Crash `rc=1` kèm Python `Traceback` (`UnicodeDecodeError`) → **`BUG-020`**. |
| Kiểm tra giới hạn URL khi Chrome Extension PenBot gửi 3.500 ký tự tiếng Việt có dấu qua `?text=...` | **FAIL** | URL sau percent-encoding dài **`9.633` ký tự** (vượt ngưỡng an toàn `~8KB` Cloudflare, nguy cơ `HTTP 414 URI Too Long`) → **`BUG-018`**. |
| Kiểm tra biểu tượng `icons` trong `chrome-extension/manifest.json` và hướng dẫn cài trong tệp ZIP tải xuống | **FAIL** | `manifest.json` không có `icons` (`null`, Chrome hiện chữ xám mặc định) và tệp ZIP thiếu `HUONG_DAN_CAI_DAT.txt` → **`BUG-019`**. |

## 2. Lỗi xác nhận (`Confirmed` — `OPEN`)

### BUG-017 — `analyze_human_score.py --brand-voice` không đọc được đúng cấu trúc tệp Brand Voice JSON xuất từ Web App (`profiles` + `bannedPhrases`)
- **Mức độ**: `P1` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0, Python 3.14.7 (`e8c6292`)
- **Bước tái hiện**:
  1. Tạo tệp Brand Voice JSON theo đúng schema thực tế của `src/engine/studioStorage.ts:103-110`: `{ "schema": "viet-humanizer-brand-voices/v1", "profiles": [{ "name": "Team BĐS Minh Bạch", "bannedPhrases": ["siêu phẩm độc bản", "cam kết sinh lời"] }] }`.
  2. Chạy `python -B analyze_human_score.py --input article.txt --brand-voice web_exported_brand_voice.json --json-out out.json`.
- **Kết quả thực tế**: `brand_voice.checked_banned_words = 0`, `violation_count = 0` (bỏ sót 100% từ cấm công ty).
- **Kết quả mong đợi**: Đọc trọn vẹn cả schema chuẩn Web App (`{ profiles: [{ bannedPhrases }] }`) lẫn dạng mảng/object trực tiếp (`bannedPhrases` / `bannedWords` / `banned_words`), bắt đủ `2/2` từ cấm.

### BUG-018 — Chrome Extension PenBot (`background.js` & `popup.js`) cắt 3.500 ký tự tiếng Việt rồi nối thẳng vào query `?text=...` tạo URL dài > 9.600 byte (nguy cơ `HTTP 414`)
- **Mức độ**: `P1` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0 (`chrome-extension/`, `e8c6292`)
- **Bước tái hiện**: Mã hóa 3.500 ký tự tiếng Việt có dấu bằng `encodeURIComponent(text.slice(0, 3500))` như trong `background.js:18` và `popup.js:24`.
- **Kết quả thực tế**: Chuỗi URL dài `9.633–16.000+` byte (mỗi ký tự dấu tiếng Việt thành 9 byte `%XX%XX%XX`), vượt giới hạn an toàn `8KB` của Cloudflare/Edge.
- **Kết quả mong đợi**: Giới hạn thông minh theo **độ dài đã mã hóa (`<= 3.800` byte)** để URL luôn an toàn dưới 4KB (không bao giờ `HTTP 414`), đồng thời trong `popup.js` tự sao chép toàn văn bản dài vào Clipboard và thông báo người dùng chỉ cần `Ctrl+V`.

### BUG-019 — Chrome Extension PenBot thiếu bộ icon `16/48/128px` trong `manifest.json` và thiếu tệp hướng dẫn cài đặt tiếng Việt trong gói ZIP phân phối
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0 (`chrome-extension/`, `public/downloads/viet-humanizer-chrome-extension.zip`, `e8c6292`)
- **Bước tái hiện**: Kiểm tra `manifest.json` và liệt kê các tệp trong `viet-humanizer-chrome-extension.zip`.
- **Kết quả thực tế**: `manifest.icons = null` (Chrome hiển thị icon xám mặc định thiếu chuyên nghiệp và không đạt chuẩn Chrome Web Store); ZIP chỉ gồm 4 tệp mã nguồn, thiếu hướng dẫn cài đặt offline.
- **Kết quả mong đợi**: Có đủ 3 icon PNG thương hiệu (`icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`) khai báo trong `manifest.json` (`icons` & `action.default_icon`) và kèm `HUONG_DAN_CAI_DAT.txt` trong tệp ZIP.

### BUG-020 — `perturb_humanizer.py` crash stack trace `UnicodeDecodeError` khi lỡ truyền tệp nhị phân (`.docx`/`.pdf`)
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Physical Windows NT 10.0.26300.0, Python 3.14.7 (`perturb_humanizer.py`, `e8c6292`)
- **Bước tái hiện**: Chạy `python -B perturb_humanizer.py --input fake.docx --output p.txt`.
- **Kết quả thực tế**: Thoát `rc=1` kèm nguyên `Traceback (most recent call last) ... UnicodeDecodeError`.
- **Kết quả mong đợi**: Bắt lỗi tệp nhị phân / sai mã hóa UTF-8 sạch sẽ, in thông báo lỗi rõ ràng ra `stderr` và thoát `rc=2` không Traceback.

## 3. Nghi vấn / Ca chưa chạy / Cải tiến
- **Nghi vấn**: Không có.
- **Ca chưa chạy**: Tải tiện ích trực tiếp vào `chrome://extensions` trên trình duyệt người dùng (được kiểm chứng qua manifest schema, PNG header/CRC, JS syntax & URL encoding thực tế).
- **Cải tiến**: Hiển thị trực tiếp số từ đã chọn ngay trong `popup.html` của Chrome Extension PenBot.
