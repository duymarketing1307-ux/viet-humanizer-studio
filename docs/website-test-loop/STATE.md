# Trạng Thái Vòng Kiểm Thử — website-test-loop

- **Mục tiêu**: Hoàn tất 2 vòng QA khép kín (`round-005` & `round-006`) cho bản thương mại hóa **Viet Humanizer Studio v6.0 SaaS** trên tên miền chính thức `https://viethumanizer.io.vn/` (kế thừa lịch sử `BUG-001`..`BUG-017`).
- **Chế độ**: Full loop
- **Phạm vi**: Canonical redirect `www` → gốc (`301`), Đăng ký/Đăng nhập/Đăng xuất + Cookie `HttpOnly` + Trial 7 ngày, Hạn mức (Quota Metering), Paywall mở khóa dần theo gói (`Free` / `Trial` / `Pro` / `Premium`), Tạo đơn nâng cấp `VH-XXXXXX` & duyệt kích hoạt trên bảng Quản trị Admin, Upload `.docx`/`.pdf` & Xuất Word/PDF Scorecard `v6.0`, Brand Voice JSON Export/Import & bắt từ cấm công ty, Check Đạo Văn Web, Phân tích Đối thủ Top 5 Google SERP, ARIA/Keyboard, Desktop `1440x900` / Tablet `768x1024` / Mobile `390x844`, Console/Network.
- **Môi trường & URL / Build**:
  - Môi trường: Production (`https://viethumanizer.io.vn/`)
  - URL đầu vào: `https://www.viethumanizer.io.vn/`
  - URL sau redirect: `https://viethumanizer.io.vn/` (`301`)
  - Build / Thời điểm quan sát: v6.0.0 (`1ecd67e` → Round 5 fix `597f65a`), hoàn tất lúc `2026-12-17 13:55 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
- **Vòng hiện tại**: `round-006`
- **Bước đã hoàn tất gần nhất**: `round-006-tester`
- **Bước đang chờ**: `DONE`
- **Đầu vào cho bước đang chờ**: Đã hoàn tất đủ 2 vòng QA cho v6.0 SaaS (`4/4` lỗi mới `BUG-018`..`BUG-021` `VERIFIED`, `0` lỗi mới ở `round-006`; tổng lũy kế `21/21` lỗi `VERIFIED`, `0` lỗi mở, `0` Console errors, `0` Network errors).
- **Quyền / Phụ thuộc cần thiết**: Không còn phụ thuộc chặn; toàn bộ tài khoản test cô lập đã được dọn sạch khỏi D1.
- **Cập nhật lần cuối**: `2026-12-17 13:55 +07:00`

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
