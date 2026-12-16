# Trạng Thái Vòng Kiểm Thử — website-test-loop

- **Mục tiêu**: Chạy 2 vòng QA khép kín (Tester → Planner → Code → Retest) cho Web App `Viet Humanizer Studio v4.0` trên trình duyệt.
- **Chế độ**: Full loop
- **Phạm vi**: Hành trình chính, biểu mẫu & trạng thái lỗi, bộ đo 5 trục + E-E-A-T/AI Overviews, modal cài đặt & bàn phím/focus, responsive desktop & mobile viewport, Console/Network, cache & điều hướng.
- **Môi trường & URL / Build**:
  - Môi trường: Production (`https://viet-humanizer-studio.pages.dev/`) + repo cục bộ `viet-humanizer-web`
  - URL đầu vào: `https://viet-humanizer-studio.pages.dev/`
  - URL sau redirect: `https://viet-humanizer-studio.pages.dev/`
  - Build / Thời điểm quan sát: Commit `3aafae7` (`v4.0.0` / `v4.0.1`), quan sát lúc `2026-12-16 20:47 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Chromium Webview Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
- **Vòng hiện tại**: `round-001`
- **Bước đã hoàn tất gần nhất**: `round-001-planner`
- **Bước đang chờ**: `round-001-code`
- **Đầu vào cho bước đang chờ**: `docs/website-test-loop/round-001-planner.md`, `docs/website-test-loop/BUGS.md`
- **Quyền / Phụ thuộc cần thiết**: Đã có đầy đủ mã nguồn web cục bộ và quyền sửa mã.
- **Cập nhật lần cuối**: `2026-12-16 20:50 +07:00`

## Liên kết báo cáo theo vòng

- [BUGS.md](./BUGS.md)
- [round-001-tester.md](./round-001-tester.md)
- [round-001-planner.md](./round-001-planner.md)
