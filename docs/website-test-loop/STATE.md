# Trạng Thái Vòng Kiểm Thử — website-test-loop

- **Mục tiêu**: Chạy 2 vòng QA khép kín (Tester → Planner → Code → Retest) cho Web App `Viet Humanizer Studio v4.0` trên trình duyệt.
- **Chế độ**: Full loop
- **Phạm vi**: Hành trình chính, biểu mẫu & trạng thái lỗi, bộ đo 5 trục + E-E-A-T/AI Overviews, đầu vào biên/bài dài 46 câu, modal cài đặt (ARIA, `Escape`, `Tab` focus trap, `<label>`), responsive Desktop `1440x900` / Tablet `768x1024` / Mobile `390x844`, Console/Network, cache & điều hướng.
- **Môi trường & URL / Build**:
  - Môi trường: Production (`https://viet-humanizer-studio.pages.dev/`) + Local Preview (`http://127.0.0.1:4173/`)
  - URL đầu vào: `https://viet-humanizer-studio.pages.dev/` (Round 1 Audit) · `http://127.0.0.1:4173/` (Round 1–2 Retest)
  - URL sau redirect: Giữ nguyên `/` (HTTP `200`, không redirect)
  - Build / Thời điểm quan sát: Bắt đầu `3aafae7` → Round 1 fix `0a09aa0` → Round 2 fix `16d04b5`, hoàn tất lúc `2026-12-16 21:05 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
- **Vòng hiện tại**: `round-002`
- **Bước đã hoàn tất gần nhất**: `round-002-retest`
- **Bước đang chờ**: `DONE`
- **Đầu vào cho bước đang chờ**: Đã hoàn tất đủ 2 vòng QA (`7/7` lỗi `VERIFIED`, `0` lỗi mở).
- **Quyền / Phụ thuộc cần thiết**: Không còn phụ thuộc chặn.
- **Cập nhật lần cuối**: `2026-12-16 21:06 +07:00`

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
