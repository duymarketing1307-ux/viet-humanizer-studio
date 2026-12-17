# Trạng Thái Vòng Kiểm Thử — website-test-loop

- **Mục tiêu**: Hoàn tất 2 vòng QA khép kín (`round-005` & `round-006`: Tester → Planner → Code → Retest) cho bản thương mại hóa **Viet Humanizer Studio v6.0 SaaS** trên tên miền chính thức `https://viethumanizer.io.vn/` (kế thừa lịch sử `BUG-001`..`BUG-017`).
- **Chế độ**: Full loop
- **Phạm vi**: Canonical redirect `www` → gốc (`301`), Đăng ký/Đăng nhập/Đăng xuất + Cookie `HttpOnly` + Trial 7 ngày, Hạn mức (Quota Metering), Paywall mở khóa dần theo gói (`Free` / `Trial` / `Pro` / `Premium`), Tạo đơn nâng cấp `VH-XXXXXX` & duyệt kích hoạt trên bảng Quản trị Admin, Upload `.docx`/`.pdf` & Xuất Word/PDF Scorecard `v6.0`, Brand Voice JSON Export/Import & bắt từ cấm công ty, Check Đạo Văn Web, Phân tích Đối thủ Top 5 Google SERP, ARIA/Keyboard, Desktop `1440x900` / Tablet `768x1024` / Mobile `390x844`, Console/Network.
- **Môi trường & URL / Build**:
  - Môi trường: Production (`https://viethumanizer.io.vn/`)
  - URL đầu vào: `https://www.viethumanizer.io.vn/`
  - URL sau redirect: `https://viethumanizer.io.vn/` (`301`)
  - Build / Thời điểm quan sát: v6.0.0 (`1ecd67e` → bản sửa Round 5), cập nhật lúc `2026-12-17 13:43 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
- **Vòng hiện tại**: `round-005`
- **Bước đã hoàn tất gần nhất**: `round-005-code`
- **Bước đang chờ**: `round-005-retest` (và tiếp tục `round-006`)
- **Đầu vào cho bước đang chờ**: Xác minh lại `BUG-018`..`BUG-021` trên `https://viethumanizer.io.vn/` sau khi deploy, sau đó chạy `round-006` kiểm thử chuyên sâu Paywall gói Free, Bảng Admin SaaS (duyệt đơn `VH-...` & đổi gói) và SERP Top 5 Google thật.
- **Quyền / Phụ thuộc cần thiết**: Đã có quyền đầy đủ trên repo và Cloudflare D1 test cleanup.
- **Cập nhật lần cuối**: `2026-12-17 13:43 +07:00`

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
