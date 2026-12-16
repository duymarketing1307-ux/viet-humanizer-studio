# Trạng Thái Vòng Kiểm Thử — website-test-loop

- **Mục tiêu**: Hoàn tất 2 vòng QA khép kín (`round-003` & `round-004`: Tester → Planner → Code → Retest) cho chức năng mới **Check Đạo Văn DeepSearch™ & ColorGrade™ v4.2** trên trình duyệt (kế thừa `round-001`..`round-002` của v4.0).
- **Chế độ**: Full loop
- **Phạm vi**: Chuyển tab & bảo toàn state, Back/Forward & F5 deep link (`#plagiarism`/`#humanizer`), `/api/fetch-url` + bỏ header/menu/footer + chặn SSRF/MIME `.svg`, `/api/plagiarism` + khớp ngưỡng 34k/50k ký tự + bộ đếm từ `normTokens`, công thức cộng `%` nhất quán, chống lách Zero-Width `\u200b`/`\u00ad`, chống XSS, đa nguồn + Exclude URLs, ARIA/label/bàn phím (`Tab`+`Enter`/`Space`), responsive Desktop `1440x900` / Tablet `768x1024` / Mobile `390x844` (kể cả chuỗi 62 ký tự & URL 113 ký tự), Console/Network.
- **Môi trường & URL / Build**:
  - Môi trường: Production (`https://viet-humanizer-studio.pages.dev/`)
  - URL đầu vào: `https://viet-humanizer-studio.pages.dev/`
  - URL sau redirect: Giữ nguyên `/` (HTTP `200`, hash `#humanizer` / `#plagiarism`)
  - Build / Thời điểm quan sát: v4.2 bắt đầu `d287685` → Round 3 `826aca2` → Round 4 `247e195`, hoàn tất lúc `2026-12-16 23:39 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
- **Vòng hiện tại**: `round-004`
- **Bước đã hoàn tất gần nhất**: `round-004-retest`
- **Bước đang chờ**: `DONE`
- **Đầu vào cho bước đang chờ**: Đã hoàn tất đủ 2 vòng QA cho Check Đạo Văn v4.2 (`10/10` lỗi mới `BUG-008`..`BUG-017` `VERIFIED`; tổng lũy kế `17/17` lỗi `VERIFIED`, `0` lỗi mở, `0` Console errors).
- **Quyền / Phụ thuộc cần thiết**: Không còn phụ thuộc chặn.
- **Cập nhật lần cuối**: `2026-12-16 23:39 +07:00`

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
