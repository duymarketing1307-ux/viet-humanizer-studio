# Trạng Thái Vòng Kiểm Thử — website-test-loop

## Vòng 014 · 02/01/2027 · Phát hành 7.3.16

- **Mục tiêu**: Kiểm tra chuyên sâu toàn bộ tính năng web và sửa ưu tiên 3 nhóm lỗi người dùng báo cáo (link duyệt bài không hiển thị, thông báo Toast bị che bởi nút Zalo & cần đẩy lên góc trên-phải có màu phân loại trạng thái, xuất Word `.docx` & các nút Copy giữ định dạng H1/H2/H3 để dán sang Word / Google Docs) cùng các lỗi phát hiện thêm trong vòng audit.
- **Chế độ**: Full loop (`Tester → Planner → Code → Tester Retest`)
- **Môi trường & URL / Build**:
  - Môi trường: Local Cloudflare Pages + D1 local (`http://127.0.0.1:5192/`) → Phát hành Production (`https://viethumanizer.io.vn/`)
  - Build: `viet-humanizer-studio-web` `v7.3.16` (nâng từ `v7.3.15` / `8e147e4`), hoàn tất lúc `2027-01-02 11:58 +07:00`
  - Cấu hình đã kiểm tra: Chromium Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng**), Mobile `360x800` (**Mô phỏng**)
  - Cấu hình chưa kiểm tra: Thiết bị vật lý iOS Safari / Android Chrome, Firefox Desktop, dán `Ctrl+V` trực tiếp vào Microsoft Word Desktop / Google Docs trực tuyến.
- **Vòng hiện tại**: `round-014`
- **Bước đã hoàn tất gần nhất**: `round-014-retest`
- **Bước đang chờ**: `DONE`
- **Kết quả**: `6/6` lỗi vòng 014 (`BUG-047`..`BUG-052`) đạt `VERIFIED`; `65/65` unit tests đạt; `round014_retest.mjs`, `scorecard.browser.mjs` và `approval.browser.mjs` đều PASS; `0` Console errors, `0` Network `>=400`, `0` Service Worker registration.
- **Hồ sơ vòng 014**: [round-014-tester.md](./round-014-tester.md) · [round-014-planner.md](./round-014-planner.md) · [round-014-code.md](./round-014-code.md) · [round-014-retest.md](./round-014-retest.md) · [BUGS.md](./BUGS.md)

## Vòng 013 · 23/12/2026

Đã phát hành 7.1.6 và xác minh BUG-041 đến BUG-046. Kiểm tra thời gian mở Studio, phục hồi khi tải lỗi, bản nháp và ảnh tiếng Việt trên Chrome/Android và Safari/iOS Simulator. [Nghiệm thu theo trình duyệt và giới hạn](round-013-retest.md) · [Số đo trước và sau](round-013-timings.csv).

Còn mở ca chạm nút Studio từ trang chủ trên Safari. Lệnh tự động chạm lệch nút và phép thử XCTest độc lập hết thời gian. Mở trực tiếp qua `/#editorial` đạt.

## Vòng 012 · 22/12/2026 · Hoàn tất

Bản 7.1.2, commit `7668b17`, viethumanizer.io.vn và D1 local. Tester xác minh bảy lỗi BUG-034 đến BUG-040. Bước cuối là kiểm tra lại trên website sau phát hành. [Phạm vi, giới hạn và kết quả](round-012-retest.md).


## Content Studio 7.1.0 · 22/12/2026

Kết quả nghiệm thu của vòng 011 nằm trong [báo cáo Content Studio](round-011-retest.md).

## Lịch sử đến vòng 010

- **Mục tiêu**: Hoàn tất 2 vòng QA chuyên sâu & hồi quy khép kín (`round-009` & `round-010`) cho bản nâng cấp thương mại **Viet Humanizer Studio v7.0.0 → v7.0.2** (Sửa 1 câu tại chỗ, Tạo bài nháp từ SERP & Làm mới bài cũ theo URL, Bộ Xuất bản WordPress/Google Docs/Schema/Chrome PenBot, Link báo cáo công khai `#report=...`, Gói 4 tầng `Agency`, và Luồng mời bạn `?ref=...`) trên `https://viethumanizer.io.vn/` (kế thừa lịch sử `BUG-001`..`BUG-026`).
- **Chế độ**: Full loop
- **Phạm vi**: A11y Focus Trap & Focus Restore trên `PublishKitModal` và toàn bộ 5 Modals, khử tràn ngang Mobile `360x800` trong `PublishKitModal`, vùng chạm `>= 38px` trên Mobile, White-labeling (0 lộ tên mã nội bộ & model AI), luồng giới thiệu `?ref=VH777888` đồng nhất Hero ↔ `AuthModal`, luồng nhận chữ từ Chrome Extension `?text=...#plagiarism`, trang báo cáo 404 `#report=...`, điều hướng Back/Forward, kiểm tra đa màn hình (`1440x900`, `768x1024`, `390x844`, `375x812`, `360x800`), Console/Network.
- **Môi trường & URL / Build**:
  - Môi trường: Production (`https://viethumanizer.io.vn/`)
  - URL đầu vào: `https://viethumanizer.io.vn/`
  - URL sau redirect: `https://viethumanizer.io.vn/` (`200 OK`)
  - Build / Thời điểm quan sát: `v7.0.0` (`e8c6292`) → `v7.0.1` (`519e503`) → `v7.0.2` (`22c8e4c`), hoàn tất lúc `2026-12-17 21:56 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile iPhone `390x844` (**Mô phỏng**), iPhone SE `375x812` (**Mô phỏng**), Android `360x800` (**Mô phỏng**)
  - Cấu hình chưa kiểm tra: Thiết bị vật lý iOS Safari / Android Chrome, Firefox Desktop, đăng ký/thanh toán ghi thật trên D1 production (được bỏ qua có chủ đích để bảo vệ dữ liệu thật).
- **Vòng hiện tại**: `round-010`
- **Bước đã hoàn tất gần nhất**: `round-010-retest`
- **Bước đang chờ**: `DONE`
- **Đầu vào cho bước đang chờ**: Đã hoàn tất đủ 2 vòng QA (`7/7` lỗi mới `BUG-027`..`BUG-033` `VERIFIED`; tổng lũy kế `33/33` lỗi `VERIFIED`, `0` lỗi mở, `0` Console errors, `0` Network errors bất thường).
- **Quyền / Phụ thuộc cần thiết**: Không còn phụ thuộc chặn; bảo toàn 100% tài khoản thật và cấu hình SePay/MB Bank trên D1 production.
- **Cập nhật lần cuối**: `2026-12-17 21:56 +07:00`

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
- [round-008-planner.md](./round-008-planner.md)
- [round-008-code.md](./round-008-code.md)
- [round-008-retest.md](./round-008-retest.md)
- [round-009-tester.md](./round-009-tester.md)
- [round-009-planner.md](./round-009-planner.md)
- [round-009-code.md](./round-009-code.md)
- [round-009-retest.md](./round-009-retest.md)
- [round-010-tester.md](./round-010-tester.md)
- [round-010-planner.md](./round-010-planner.md)
- [round-010-code.md](./round-010-code.md)
- [round-010-retest.md](./round-010-retest.md)
