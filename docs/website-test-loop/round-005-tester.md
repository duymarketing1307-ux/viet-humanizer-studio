# Báo Cáo Tester — Vòng `round-005` (`website-test-loop`)

- **Môi trường / URL / Build**:
  - URL đầu vào: `https://www.viethumanizer.io.vn/`
  - URL thực tế sau redirect: `https://viethumanizer.io.vn/` (`301` canonical redirect xác nhận hoạt động)
  - Build: Viet Humanizer Studio **v6.0.0** (`1ecd67e`, `saasAuthEnabled: true`, Cloudflare D1 `viet-humanizer-db`, US Relay + Serper live)
  - Thời điểm quan sát: `2026-12-17 13:39 +07:00`
  - Trình duyệt / Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop; luồng Free-tier Paywall sau hạ gói và bảng Admin SaaS (sẽ chạy chuyên sâu ở `round-006`)
- **Console Errors**: `0` | **Network Errors (>= 400 không mong đợi)**: `0`

## Các ca đã chạy & kết quả thực tế

1. **Canonical `www` → gốc + Chế độ Khách (Desktop `1440x900`)**: **PASS** (1 lỗi `P2`)
   - `https://www.viethumanizer.io.vn/` tự chuyển `301` → `https://viethumanizer.io.vn/`.
   - Khách chạy được **Chấm điểm 5 trục** cục bộ không cần đăng nhập (`466 từ`, `48/100`, `Báo oan 89%`).
   - Khách bấm **Humanize 0% AI** mở `AuthModal` chuẩn paywall; tuy nhiên bấm `Escape` không đóng được trong lần mở từ `Humanize 0% AI` (`BUG-018`).
   - `PricingModal` đổi qua lại Tháng (`149.000đ` / `349.000đ`) ↔ Năm `-20%` (`119.000đ` / `279.000đ`) mượt, mở bảng so sánh 9 tính năng và đóng bằng `Escape` OK.
2. **Đăng ký tài khoản, Tặng Trial 7 ngày & Giữ phiên sau F5**: **PASS**
   - Đăng ký `qa.round5@viethumanizer-test.local` → `201 Created`, tự cấp gói `TRIAL 7N`, thanh hạn mức hiển thị `0/15 · 0/10 · 0/5`, `F5` giữ nguyên phiên cookie `HttpOnly`.
3. **Upload `.docx` & `.pdf` thật + Xuất Word `.docx`**: **PASS** (2 phát hiện `BUG-020`, `BUG-021`)
   - Chọn tệp qua nút `Tải .docx / .pdf` nạp đúng `qa_sample_v6.docx` (`64 từ`) và `qa_sample_v6.pdf` (`Vinhomes Ky Hoa 238 Duong 3 Thang 2...`).
   - Xuất Word tải về file hợp lệ (`11.195 bytes`, `0` lỗi Console), nhưng tên file và tiêu đề bên trong còn ghi `-v5.docx` / `v5.0` (`BUG-020`).
   - Tab ẩn `#plagiarism` đứng trước `#humanizer` trong DOM nên `input[type="file"]` đầu tiên bị nhầm sang tab ẩn (`BUG-021`).
4. **Brand Voice JSON Import / Export & Bắt từ cấm công ty**: **PASS** (2 phát hiện `BUG-019`, `BUG-020`)
   - Nhập `qa_brand_voice_import.json` hiển thị `1/2`, áp dụng 3 từ cấm; Xuất JSON tải `viet-humanizer-brand-voices-2026-12-17.json` (`853 bytes`).
   - Kiểm tra câu chứa 3 từ cấm công ty bắt đủ 3 lỗi ở câu nhưng badge tổng vẫn báo xanh `Nguy cơ bị báo oan AI: 12%` (`91/100`) (`BUG-020`).
5. **Tạo đơn nâng cấp `VH-XXXXXX` & Account Modal**: **PASS**
   - Tạo đơn Pro gói Năm → `201 Created`, sinh mã `VH-FF301D` (`1.428.000đ`), hiển thị ngay trong `AccountModal` trạng thái `Chờ duyệt` cùng 3 thanh hạn mức và đếm ngược `Còn 7 ngày`.
6. **Check Đạo Văn Google Web thật & Trừ hạn mức tự động**: **PASS**
   - Quét Web trả về `200 OK` (`15 nguồn`, `31%` trùng lặp / `69%` độc bản, bôi màu ColorGrade™) và thanh hạn mức tự tăng từ `0/10` → `1/10`.
7. **Responsive (`768x1024`, `390x844`) & ARIA/Labels**: **PASS** (1 lỗi `P2`)
   - `0` tràn ngang cấp trang (`scrollWidth <= innerWidth`) trên Desktop, Tablet và Mobile ở mọi tab/modal.
   - Tất cả 4 modal mới đều đạt `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, mọi control đều có label hợp lệ.
   - Trên Mobile `390x844`, `.brand-item` trong `BrandVoiceModal` bị bóp cột chữ còn 1–2 chữ/dòng do nút thao tác không chịu xuống hàng (`BUG-019`).
8. **Đăng xuất**: **PASS** (1 lỗi nhẹ `P3`)
   - Phiên đăng nhập xóa sạch, topbar quay về `Đăng nhập / Dùng thử 7 ngày`; nút `Xem bảng giá` trong `.saas-user-strip` nháy trắng ngắn ngay khoảnh khắc đổi trạng thái (`BUG-021`).

## Phân loại phát hiện

### Lỗi xác nhận (`Confirmed` — `OPEN`)
- **BUG-018 (`P2`)**: Phím `Escape` đóng `AuthModal` (và các modal v6.0) không ổn định khi mở từ paywall `Humanize 0% AI` (do listener bị gỡ/gắn lại theo `onClose` inline khi re-render và không bắt ở capture phase) và chưa khôi phục focus về phần tử mở modal.
- **BUG-019 (`P2`)**: Trên Mobile `390x844`, thẻ `.brand-item` trong `BrandVoiceModal` (và các danh sách quản trị/lịch sử) bị bóp nghẹt cột văn bản xuống 1–2 từ/dòng vì hàng nút bên phải không tự xuống dòng.
- **BUG-020 (`P2`)**: Vi phạm từ cấm công ty (Brand Voice) vẫn cho phép hiển thị nhãn xanh `Báo oan ≤ 12%` (`91/100`), xuất `.docx`/PDF Scorecard còn đóng dấu cũ `v5.0` (`-v5.docx`), và nhập trùng tệp Brand Voice JSON không chống nhân bản theo tên.
- **BUG-021 (`P3`)**: Tab ẩn `#plagiarism` đặt trước `#humanizer` trong DOM (lệch thứ tự tab hiển thị, thiếu `id` riêng cho input upload) và 2 nút trong `.saas-user-strip` thiếu `key` gây nháy trắng chữ ngắn sau khi đăng xuất.

### Nghi vấn (`Suspected`)
- Từ cấm Brand Voice hiện so khớp có dấu chính xác (`cam kết sinh lời`), chưa cảnh báo trường hợp nhập không dấu (`cam ket sinh loi`) — là hành vi hợp lý với tiếng Việt chuẩn dấu, không gây báo nhầm từ đồng âm khác dấu.

### Ca chưa chạy (`Not Run`)
- Kiểm thử toàn bộ Paywall của gói **Free** (hạ từ Trial về Free), **Admin SaaS Panel** (duyệt đơn `VH-...` kích hoạt Pro tự động + đổi gói tay), và **Phân tích Đối thủ Top 5 Google SERP** có trừ quota — sẽ thực hiện ở `round-006`.

### Cải tiến (`Improvement`)
- Gắn nút xóa nhanh Brand Voice hoặc thông báo rõ Brand Voice là cấu hình cục bộ theo trình duyệt máy làm việc.
