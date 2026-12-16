# Trạng Thái Vòng Kiểm Thử — app-test-loop

- **Mục tiêu**: Hoàn tất 2 vòng QA khép kín (`round-003` & `round-004`: Tester → Planner → Code → Retest) cho chức năng mới **Check Đạo Văn DeepSearch™ v4.2** trên Desktop Antigravity Plugin & CLI Toolkit `viet-humanizer` v4.2.0 (kế thừa `round-001`..`round-002` của v4.0).
- **Chế độ**: Full loop
- **Phạm vi**: Bộ cài đặt/gỡ cài đặt 1 chạm Windows `v4.2.0` (cài mới + cài đè nâng cấp trong sandbox), CLI `check_plagiarism.py` (NFD/NFC, UTF-8 BOM, 0-prose, chống lách Zero-Width `\u200b`/`\u00ad`, chặn SSRF + từng bước HTTP redirect, lọc MIME binary/SVG, tệp nhị phân, đa nguồn, cộng dồn `%`, hiệu năng 4.740 từ) và gói ZIP phân phối `viet-humanizer-v4.2.0-team-kit.zip`.
- **Môi trường & Build**:
  - Loại app: Desktop Plugin & CLI Toolkit (Windows)
  - Nguồn: Plugin cục bộ `viet-humanizer` v4.2.0 & `antigravity-plugin/` (v4.2 bắt đầu `d287685` → Round 3 `826aca2` → Round 4 `247e195`)
  - Thiết bị chạy thực tế: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7
  - Cấu hình chưa kiểm tra: macOS, Linux, thiết bị mobile Android/iOS (không thuộc kiến trúc plugin Desktop)
- **Vòng hiện tại**: `round-004`
- **Bước đã hoàn tất gần nhất**: `round-004-retest`
- **Bước đang chờ**: `DONE`
- **Đầu vào cho bước đang chờ**: Đã hoàn tất đủ 2 vòng QA cho Check Đạo Văn v4.2 (`6/6` lỗi mới `BUG-007`..`BUG-012` `VERIFIED`; tổng lũy kế `12/12` lỗi `VERIFIED`, `0` lỗi mở).
- **Quyền / Phụ thuộc cần thiết**: Không còn phụ thuộc chặn.
- **Lượt sửa lặp tối đa mặc định**: `3` (hiện tại: `2/3` cho phạm vi v4.2)
- **Cập nhật lần cuối**: `2026-12-16 23:35 +07:00`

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
