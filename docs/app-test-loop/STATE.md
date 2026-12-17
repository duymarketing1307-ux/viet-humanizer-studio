# Trạng Thái Vòng Kiểm Thử — app-test-loop

- **Mục tiêu**: Hoàn tất 2 vòng QA UX/UI & ổn định (`round-005` & `round-006`) cho Desktop Antigravity Plugin `viet-humanizer` v5.0.0, HTML Scorecard (`render_scorecard.py`), CLI Brand Voice & gói phân phối `viet-humanizer-v5.0.0-team-kit.zip` (kế thừa lịch sử `BUG-001`..`BUG-012`).
- **Chế độ**: Full loop
- **Phạm vi**: Đọc tệp UTF-8 BOM Windows, huy hiệu động & responsive Mobile trên HTML Scorecard, fallback sao chép `file://`, CLI `--brand-voice`/`--banned-words` (chuẩn hóa NFC/NFD, chống crash JSON hỏng), `USER_AGENT` `viethumanizer.io.vn`, đồng bộ nhãn `v5.0` trên toàn bộ 18 tệp plugin, đối chiếu bản cài cục bộ ↔ ZIP, và cài mới/cài đè/gỡ sạch trong sandbox Windows.
- **Môi trường & Build**:
  - Loại app: Desktop Antigravity Plugin & CLI Toolkit (Windows)
  - Nguồn: `antigravity-plugin/`, plugin cục bộ `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer`, gói `viet-humanizer-v5.0.0-team-kit.zip` (`79.557` bytes)
  - Thiết bị chạy thực tế: **Physical** Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7
  - Cấu hình chưa kiểm tra: macOS, Linux (`cai_dat_macos_linux.command` chỉ kiểm tra tĩnh)
- **Vòng hiện tại**: `round-006`
- **Bước đã hoàn tất gần nhất**: `round-006-tester`
- **Bước đang chờ**: `DONE`
- **Đầu vào cho bước đang chờ**: Đã hoàn tất đủ 2 vòng QA (`4/4` lỗi mới `BUG-013`..`BUG-016` `VERIFIED`, `0` lỗi mới ở `round-006`; tổng lũy kế `16/16` lỗi `VERIFIED`, `0` lỗi mở).
- **Quyền / Phụ thuộc cần thiết**: Không còn phụ thuộc chặn.
- **Lượt sửa lặp tối đa mặc định**: `3` (hiện tại: `2/3` cho phạm vi v5.0 UX/UI)
- **Cập nhật lần cuối**: `2026-12-17 20:35 +07:00`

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
