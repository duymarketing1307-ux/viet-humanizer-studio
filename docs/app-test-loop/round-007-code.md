# Báo Cáo Thực Thi Sửa Lỗi (Code) — app-test-loop (Vòng `round-007`)

- **Vai trò**: `Code`
- **Vòng**: `round-007`
- **Đầu vào**: [round-007-planner.md](./round-007-planner.md)
- **Trạng thái bàn giao sang Retest**: Chuyển `BUG-017`, `BUG-018`, `BUG-019`, `BUG-020` sang `READY_FOR_RETEST` (Code không đặt `VERIFIED`).

---

## Tóm tắt các thay đổi đã thực hiện

1. **BUG-017 (`PLANNED` → `READY_FOR_RETEST`) — Tương thích 100% Brand Voice JSON Web App**:
   - Tệp sửa: `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/analyze_human_score.py`
   - Chi tiết: Nâng cấp `parse_brand_voice_banned()` giải nén `raw_obj["profiles"]` của schema `viet-humanizer-brand-voices/v1`, đồng thời đọc đủ 4 khóa `bannedPhrases`, `banned_phrases`, `bannedWords`, `banned_words` (hỗ trợ cả list và chuỗi phân tách) và bổ sung kiểm tra byte `\x00` từ chối tệp nhị phân cho `--input`, `--source`, `--brand-voice` với `rc=2`.
2. **BUG-018 (`PLANNED` → `READY_FOR_RETEST`) — Chống tràn độ dài URL (`HTTP 414`) trên Chrome Extension PenBot**:
   - Tệp sửa: `chrome-extension/background.js`, `chrome-extension/popup.js`, `chrome-extension/popup.html`
   - Chi tiết: Thêm thuật toán tìm kiếm nhị phân `trimToSafeEncodedLength(rawText, 3600)` cắt chính xác theo số byte sau `encodeURIComponent` (luôn bảo toàn ranh giới từ và đảm bảo tổng URL `< 3.800` byte ngay cả với văn bản tiếng Việt có dấu 3.500–10.000+ ký tự). Trong `popup.js`, tự đếm số từ theo thời gian thực và tự sao chép toàn văn bản dài vào Clipboard trước khi mở tab Studio.
3. **BUG-019 (`PLANNED` → `READY_FOR_RETEST`) — Bổ sung bộ icon PNG 16/48/128px & Hướng dẫn cài đặt tiếng Việt**:
   - Tệp mới / sửa: `chrome-extension/icons/icon16.png`, `chrome-extension/icons/icon48.png`, `chrome-extension/icons/icon128.png`, `chrome-extension/manifest.json` (`v1.1.0`), `chrome-extension/HUONG_DAN_CAI_DAT.txt`, đóng gói lại `public/downloads/viet-humanizer-chrome-extension.zip` (`13.104` bytes).
4. **BUG-020 (`PLANNED` → `READY_FOR_RETEST`) — Chặn crash `UnicodeDecodeError` tệp nhị phân trong `perturb_humanizer.py`**:
   - Tệp sửa: `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/perturb_humanizer.py`
   - Chi tiết: Kiểm tra 8KB đầu chứa `\x00` và bọc `try/except (OSError, UnicodeDecodeError)` in thông báo tiếng Việt rõ ràng ra `stderr`, trả mã thoát `2` (không `Traceback`).
5. **Đồng bộ phân phối**: Đồng bộ bản sửa sang plugin cài cục bộ `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer` và đóng gói lại `viet-humanizer-v5.0.0-team-kit.zip` (`79.005` bytes).
