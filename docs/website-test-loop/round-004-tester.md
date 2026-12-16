# Báo Cáo Tester — website-test-loop (`round-004`)

- **Mục tiêu vòng**: Stress-test biên & kiểm thử đối kháng vòng 2 cho **Check Đạo Văn v4.2** trên trình duyệt thật (chống lách Zero-Width, XSS, đối chiếu 3 nguồn + Exclude Direct Compare, SSRF trên nút Lấy bài nguồn đối chiếu, điều hướng Back/Forward, 0-prose, chuỗi siêu dài không dấu cách trên Mobile `390x844` & Tablet `768x1024`).
- **Môi trường / URL / Build**:
  - URL đầu vào: `https://viet-humanizer-studio.pages.dev/` (HTTP `200`, Production, commit `826aca2`)
  - Trình duyệt / Cấu hình: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
- **Thời điểm quan sát**: `2026-12-16 23:25–23:31 +07:00`

## Tổng hợp kết quả 7 ca Stress-Test

- **PASS sạch**: Ca 2 (Chống XSS: `0` thẻ/thuộc tính thực thi, escape an toàn), Ca 4 (SSRF trên nút `Lấy bài` nguồn đối chiếu trả `HTTP 422`, nút hồi phục), Ca 6 (0-prose/code block bị chặn gọn `"Nội dung quá ngắn"`, không báo `100% Độc bản` ảo), Tablet `768x1024` (`overflowCount = 0`), Console errors: **`0`**.
- **Phát hiện 4 lỗi xác nhận (`BUG-014`..`BUG-017`)**.

## 1. Lỗi xác nhận (`Confirmed`)

### BUG-014 (P1) — Lách đạo văn & đếm sai từ bằng ký tự ẩn Zero-Width (`\u200b`/`\u00ad`) làm tụt tỷ lệ phát hiện từ `100%` xuống `54%`
- **Bước tái hiện**: So sánh `"Thà\u200bnh phố Hồ Ch\u200bí Minh là thà\u00adnh phố lớn nhấ\u200bt Việt Nam về dân số và quy mô kinh tế hiện nay."` với câu gốc sạch.
- **Thực tế**: Đếm thành `26 từ` (sai so với `22 từ`) và chỉ báo `54%` đạo văn (`46%` độc bản) thay vì `100%`.
- **Mong đợi**: Loại bỏ toàn bộ ký tự vô hình trước khi tách từ/so khớp → đếm `22 từ`, bắt **`100% Trùng nguyên văn`**.

### BUG-015 (P2) — Hỏng nút Back/Forward trình duyệt khi chuyển giữa `#humanizer` ↔ `#plagiarism`
- **Bước tái hiện**: Mở `/` → chuyển `#plagiarism` → `#humanizer` → `#plagiarism` → bấm nút Back của trình duyệt.
- **Thực tế**: Trình duyệt bị văng khỏi trang thay vì quay lại `#humanizer` do dùng `history.replaceState`.
- **Mong đợi**: Dùng `history.pushState` + lắng nghe `popstate`/`hashchange` để Back/Forward quay đúng tab trước đó.

### BUG-016 (P2) — Tràn ngang nội bộ trên Mobile `390x844` (`overflowCount = 7`) khi bài viết/URL chứa chuỗi siêu dài không dấu cách
- **Bước tái hiện**: Nhập chuỗi 62 ký tự liền nhau & URL 113 ký tự vào bài viết và nguồn #1, mở ColorGrade™ + Báo cáo trên Mobile `390x844`.
- **Thực tế**: `.cg-sent` tràn `562.4px`, `.plag-src-card` tràn `450px`, đẩy badge `100%` và nút `"Copy nguồn"` ra khỏi khung nhìn Mobile.
- **Mong đợi**: Xuống dòng gọn mọi chuỗi dài trong `.cg-prose`, `.cg-sent` và `.plag-src-card` (`overflowCount == 0` trên Mobile `390x844`).

### BUG-017 (P2) — Thẻ nguồn `.plag-src-card` không chọn được bằng bàn phím (`Tab` + `Enter`/`Space`) và dòng `Động cơ quét` chưa trừ số nguồn bị Exclude ở Direct Compare
- **Bước tái hiện**: Nhấn `Tab` từ ColorGrade™ xuống danh sách nguồn; hoặc nhập `site-b.vn` vào Exclude URLs ở chế độ Direct Compare có 2 nguồn.
- **Thực tế**: `.plag-src-card` không có `tabIndex`/`role`/`onKeyDown` nên `Tab` bỏ qua; dòng `Động cơ quét` vẫn ghi `"2 nguồn cục bộ"` dù header đã ghi `"Đã đối chiếu 1 nguồn"`.
- **Mong đợi**: `.plag-src-card` hỗ trợ `Tab` + `Enter`/`Space` + `aria-pressed`; dòng `Động cơ quét` phản ánh chính xác số nguồn thực tế sau lọc Exclude URLs.

## 2. Nghi vấn (`Suspected`)
- Khi click bằng tọa độ tâm `boundingBox` vào câu `<span>` inline trải dài nhiều dòng có thể rơi vào khoảng trống dòng, trong khi click trực tiếp vào phần chữ hoặc nhấn `Enter` hoạt động ổn định.
