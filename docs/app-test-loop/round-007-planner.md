# Kế Hoạch Sửa Lỗi (Planner) — app-test-loop (Vòng `round-007`)

- **Vai trò**: `Planner`
- **Vòng**: `round-007`
- **Đầu vào**: [round-007-tester.md](./round-007-tester.md), [BUGS.md](./BUGS.md), [STATE.md](./STATE.md)
- **Trạng thái bàn giao sang Code**: Chuyển `BUG-017`, `BUG-018`, `BUG-019`, `BUG-020` sang `PLANNED` (`0` lỗi `BLOCKED`).

---

## BUG-017 (`P1` → `PLANNED`) — Tương thích 100% schema Brand Voice JSON Web App (`profiles` + `bannedPhrases`)
- **Nguyên nhân gốc (đã xác minh)**: `antigravity-plugin/.../analyze_human_score.py` hàm `parse_brand_voice_banned` không giải nén key `raw_obj["profiles"]` của schema `viet-humanizer-brand-voices/v1` và không đọc trường `bannedPhrases` (chỉ đọc `bannedWords`/`banned_words`).
- **Hướng sửa**: Mở rộng `parse_brand_voice_banned` nhận cả `raw_obj["profiles"]` (khi `raw_obj` là dict có list `profiles`), mảng trực tiếp hoặc object đơn; đọc đồng thời `bannedPhrases`, `bannedWords`, `banned_words`, `banned_phrases`. Bổ sung thêm kiểm tra byte `\x00` từ chối tệp nhị phân ở `main()`.
- **Tiêu chí nghiệm thu**: Truyền đúng file JSON xuất từ Web App `{ schema: "viet-humanizer-brand-voices/v1", profiles: [{ name, bannedPhrases: ["siêu phẩm độc bản", "cam kết sinh lời"] }] }` cho `checked_banned_words = 2`, `violation_count = 2`, `overall_status = "FAIL"`.

## BUG-018 (`P1` → `PLANNED`) — Chống vượt ngưỡng độ dài URL (`HTTP 414`) trong Chrome Extension PenBot
- **Nguyên nhân gốc (đã xác minh)**: `chrome-extension/background.js:18` và `popup.js:24` dùng `encodeURIComponent(selected.slice(0, 3500))`, tạo chuỗi URL tới `9.633–16.000+` byte với tiếng Việt có dấu.
- **Hướng sửa**: Viết hàm `trimToSafeEncodedLength(text, maxEncoded = 3600)` cắt theo giới hạn **byte sau khi `encodeURIComponent`** (luôn đảm bảo tổng URL `< 4.000` ký tự, an toàn 100% trên Cloudflare/Chrome). Trong `popup.js`, nếu văn bản dài hơn mức URL an toàn thì tự copy toàn văn vào Clipboard + hiện thông báo rõ trên popup rồi mới mở tab.
- **Tiêu chí nghiệm thu**: Kiểm thử với 3.500 ký tự tiếng Việt có dấu tạo URL dài `<= 3.800` ký tự (`0` nguy cơ `HTTP 414`).

## BUG-019 (`P2` → `PLANNED`) — Thêm bộ icon PNG 16/48/128px & hướng dẫn cài đặt tiếng Việt cho Chrome Extension PenBot
- **Nguyên nhân gốc (đã xác minh)**: `chrome-extension/manifest.json` không khai báo `icons`/`action.default_icon` và chưa có tệp hướng dẫn cài đặt trong gói ZIP.
- **Hướng sửa**: Sinh 3 tệp PNG hợp lệ (chuẩn PNG RGBA, biểu tượng Bút Bot tím-xanh mint) `icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`, khai báo trong `manifest.json`, bổ sung `HUONG_DAN_CAI_DAT.txt` và đóng gói lại `public/downloads/viet-humanizer-chrome-extension.zip`.
- **Tiêu chí nghiệm thu**: Cả 3 tệp PNG có đúng kích thước `16x16`, `48x48`, `128x128` (xác minh PNG IHDR), tồn tại trong cả `chrome-extension/` lẫn tệp ZIP kèm `HUONG_DAN_CAI_DAT.txt`.

## BUG-020 (`P2` → `PLANNED`) — Chặn crash `UnicodeDecodeError` tệp nhị phân trong `perturb_humanizer.py`
- **Nguyên nhân gốc (đã xác minh)**: `perturb_humanizer.py` đọc trực tiếp `read_text(encoding="utf-8-sig")` không kiểm tra byte `\x00` và không bắt `UnicodeDecodeError`/`OSError`.
- **Hướng sửa**: Kiểm tra 8KB đầu chứa `\x00` và bọc `try/except (OSError, UnicodeDecodeError)` in thông báo tiếng Việt rõ ràng ra `stderr` và trả `rc=2` (không stack trace). Đồng bộ lại local plugin & `viet-humanizer-v5.0.0-team-kit.zip`.
- **Tiêu chí nghiệm thu**: Truyền `fake.docx` nhị phân vào `perturb_humanizer.py` trả `rc=2`, `stderr` không chứa `Traceback`.
