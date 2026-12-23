# Trạng Thái Vòng Kiểm Thử — app-test-loop

## Vòng 010 · 23/12/2026

Ứng dụng web 7.1.6. Vòng app phối hợp với vòng website 013, dùng chung sáu mã lỗi. [Báo cáo Content và SEO trên di động](round-010-retest.md).

## Vòng 009 · 22/12/2026 · Hoàn tất

Kiểm thử ứng dụng web theo vai trò Content và SEO, phối hợp với vòng website 012. Bản 7.1.2 `7668b17`. Dùng chung ID của sổ lỗi website cho bảy vấn đề trong cùng sản phẩm. [Báo cáo nghiệm thu](round-009-retest.md). Các vòng trước dành cho plugin và tiện ích có lịch sử riêng bên dưới.


- **Mục tiêu**: Hoàn tất 2 vòng QA chuyên sâu & hồi quy (`round-007` & `round-008`) cho Desktop Antigravity Plugin `viet-humanizer` v5.0.0 và ứng dụng đồng hành trình duyệt mới **Chrome Extension PenBot MV3** v1.1.0 (kế thừa lịch sử `BUG-001`..`BUG-016`).
- **Chế độ**: Full loop
- **Phạm vi**: Tương thích 100% Brand Voice JSON chuẩn Web App (`viet-humanizer-brand-voices/v1`, `profiles` + `bannedPhrases`, NFD/NFC, `profiles: []`), chống crash tệp nhị phân (`\x00`) trên cả `analyze_human_score.py` & `perturb_humanizer.py`, kiểm tra độ dài URL an toàn `<= 3.800` byte chống `HTTP 414` trên Chrome Extension PenBot, bộ icon PNG `16/48/128px` + `HUONG_DAN_CAI_DAT.txt` trong tệp ZIP, đối chiếu byte 3 chiều Plugin & 2 chiều Extension, và cài mới/cài đè/gỡ sạch trong sandbox Windows.
- **Môi trường & Build**:
  - Loại app: Desktop Antigravity Plugin & CLI Toolkit (Windows) + Chrome Extension PenBot MV3
  - Nguồn: `antigravity-plugin/`, plugin cục bộ `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer`, `viet-humanizer-v5.0.0-team-kit.zip` (`79.005` bytes), `chrome-extension/` & `public/downloads/viet-humanizer-chrome-extension.zip` (`13.104` bytes)
  - Thiết bị chạy thực tế: **Physical** Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, Node.js
  - Cấu hình chưa kiểm tra: macOS, Linux (`cai_dat_macos_linux.command` chỉ kiểm tra tĩnh), nạp trực tiếp unpacked vào `chrome://extensions`
- **Vòng hiện tại**: `round-008`
- **Bước đã hoàn tất gần nhất**: `round-008-tester`
- **Bước đang chờ**: `DONE`
- **Đầu vào cho bước đang chờ**: Đã hoàn tất đủ 2 vòng QA (`4/4` lỗi mới `BUG-017`..`BUG-020` `VERIFIED`, `0` lỗi mới ở `round-008`; tổng lũy kế `20/20` lỗi `VERIFIED`, `0` lỗi mở).
- **Quyền / Phụ thuộc cần thiết**: Không còn phụ thuộc chặn.
- **Lượt sửa lặp tối đa mặc định**: `3` (hiện tại: `2/3` cho phạm vi v5.0 + Chrome Extension v1.1)
- **Cập nhật lần cuối**: `2026-12-17 21:42 +07:00`

## Liên kết báo cáo theo vòng

- [BUGS.md](./BUGS.md)
- [round-001-tester.md](./round-001-tester.md)
- [round-001-planner.md](./round-001-planner.md)
- [round-001-code.md](./round-001-code.md)
- [round-001-retest.md](./round-001-retest.md)
- [round-002-tester.md](./round-002-tester.md)
- [round-002-planner.md](./round-002-planner.md)
- [round-002-code.md](./round-002-code.md)
- [round-002-retest.md](./round-002-retest.md)
- [round-003-tester.md](./round-003-tester.md)
- [round-003-planner.md](./round-003-planner.md)
- [round-003-code.md](./round-003-code.md)
- [round-003-retest.md](./round-003-retest.md)
- [round-004-tester.md](./round-004-tester.md)
- [round-004-planner.md](./round-004-planner.md)
- [round-004-code.md](./round-004-code.md)
- [round-004-retest.md](./round-004-retest.md)
- [round-005-tester.md](./round-005-tester.md)
- [round-005-planner.md](./round-005-planner.md)
- [round-005-code.md](./round-005-code.md)
- [round-005-retest.md](./round-005-retest.md)
- [round-006-tester.md](./round-006-tester.md)
- [round-007-tester.md](./round-007-tester.md)
- [round-007-planner.md](./round-007-planner.md)
- [round-007-code.md](./round-007-code.md)
- [round-007-retest.md](./round-007-retest.md)
- [round-008-tester.md](./round-008-tester.md)
