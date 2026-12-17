# Báo Cáo Kiểm Tra Lại (Retest) — app-test-loop (Vòng `round-007`)

- **Vai trò**: `Tester (Retest)`
- **Vòng**: `round-007`
- **Đầu vào**: [round-007-code.md](./round-007-code.md), [round-007-planner.md](./round-007-planner.md)
- **Môi trường / Build**:
  - Thiết bị thực tế: **Physical** Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, Node.js runtime
  - Gói kiểm tra lại: `antigravity-plugin/viet-humanizer` v5.0.0, bản cài cục bộ `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer`, `viet-humanizer-v5.0.0-team-kit.zip` (`79.005` bytes), `chrome-extension/` v1.1.0 & `public/downloads/viet-humanizer-chrome-extension.zip` (`13.104` bytes)
  - Thời điểm kiểm tra lại: `2026-12-17 21:41 +07:00`

## Kết quả Retest từng lỗi

| ID | Trạng thái trước | Trạng thái sau | Kết quả đo thực tế trên máy Physical Windows |
| :--- | :--- | :--- | :--- |
| **BUG-017** | `READY_FOR_RETEST` | **`VERIFIED`** | Truyền tệp Brand Voice JSON chuẩn Web App (`{ schema: "viet-humanizer-brand-voices/v1", profiles: [{ name: "Team BĐS Minh Bạch", bannedPhrases: ["siêu phẩm độc bản", "cam kết sinh lời"] }] }`) → `rc=0`, `profile_name = "Team BĐS Minh Bạch"`, `checked_banned_words = 2`, `violation_count = 2`, `overall_status = "FAIL"`. |
| **BUG-018** | `READY_FOR_RETEST` | **`VERIFIED`** | Kiểm thử thực tế hàm `trimToSafeEncodedLength` trong `background.js` & `popup.js` bằng Node.js: văn bản 3.500 ký tự tiếng Việt có dấu tạo URL dài **`3.641` ký tự** (`truncated=true`, `decodeURIComponent` hợp lệ); văn bản 10.000 ký tự tạo URL **`3.639` ký tự** (`<= 3.800` byte, `0` nguy cơ `HTTP 414`); văn bản ngắn `truncated=false`. |
| **BUG-019** | `READY_FOR_RETEST` | **`VERIFIED`** | `manifest.json` đạt `manifest_version = 3`, `version = "1.1.0"`, khai báo đủ `icons` & `action.default_icon` (`16`, `48`, `128`). Đọc trực tiếp PNG header `IHDR` xác nhận kích thước chính xác `(16, 16)`, `(48, 48)`, `(128, 128)` trên cả thư mục nguồn lẫn tệp `viet-humanizer-chrome-extension.zip`, kèm đầy đủ `HUONG_DAN_CAI_DAT.txt` (`8/8` tệp). |
| **BUG-020** | `READY_FOR_RETEST` | **`VERIFIED`** | Truyền `fake.docx` nhị phân (`PK\x03\x04...\x00...`) vào `perturb_humanizer.py` → thoát sạch `rc=2`, in `ERROR: Tệp đầu vào '...' là tệp nhị phân...` ra `stderr`, `0` dòng `Traceback`. |

## Kết luận Vòng 7
- `4/4` lỗi (`BUG-017`..`BUG-020`) đạt **`VERIFIED`**. Không phát sinh hồi quy. Chuyển tiếp sang Vòng 8 (`round-008`) kiểm thử căng thẳng & hồi quy diện rộng.
