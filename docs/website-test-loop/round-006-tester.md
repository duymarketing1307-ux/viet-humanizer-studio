# Báo Cáo Tester — Vòng `round-006` (`website-test-loop`)

- **Môi trường / URL / Build**:
  - URL đầu vào & sau redirect: `https://viethumanizer.io.vn/` (`200 OK`)
  - Build: Commit `597f65a` (Viet Humanizer Studio v6.0.0 — Cloudflare D1 `viet-humanizer-db` live)
  - Thời điểm quan sát: `2026-12-17 13:53 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900` & Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
- **Console Errors**: `0` | **Network Errors (>= 400 không mong đợi)**: `0` (`50/50` requests sạch)

## Các ca kiểm thử chuyên sâu đã chạy (`100% PASS`)

1. **Paywall mở khóa dần ở gói Free (tài khoản test cô lập)**: **PASS (`4/4` cổng khóa chuẩn)**
   - Đăng nhập tài khoản gói Free hiển thị pill `FREE` và hạn mức `Humanize 0/3 · Đạo văn Web 0/3 · SERP 0/1`.
   - Chọn tải tệp `.docx` (`qa_sample_v6.docx`) → chặn đúng luồng và bật `PricingModal` (không nạp `.docx`).
   - Bấm `Xuất Word (.docx) + Scorecard` → bật `PricingModal`.
   - Mở `Brand Voice` (cap `/1`) và bấm `Xuất JSON` → bật `PricingModal`.
   - Trên `#plagiarism`, bấm `Lấy bài` (Fetch URL) và bấm `Thêm nguồn (1/1)` → đều bật `PricingModal`.
2. **Bảng Quản trị Admin SaaS (Duyệt đơn `VH-...` & Đổi gói tay + Mobile `390x844`)**: **PASS**
   - Đăng nhập tài khoản Admin test hiển thị pill `ADMIN` và thanh `"Chế độ Quản trị viên (Admin): Không giới hạn lượt API"`.
   - Mở tab `Quản trị SaaS (Users & Đơn)` tải đủ 4 KPI tổng quan, danh sách đơn và danh sách người dùng.
   - Bấm **Duyệt & Mở gói** cho đơn `VH-FF301D` (`PRO · 1 năm · 1.428.000đ`) → trạng thái đổi sang `Đã duyệt`, số đơn chờ giảm và số khách trả phí tăng ngay lập tức.
   - Đổi gói thủ công tài khoản Free sang `Pro (30 ngày)` → lưu thành công.
   - Mobile `390x844` bảng Admin `0` tràn ngang (`375.2px <= 390px`), các dòng xếp gọn theo cột.
3. **Kích hoạt gói Pro tự động sau khi Admin duyệt đơn (End-to-End)**: **PASS**
   - Đăng nhập lại tài khoản vừa được duyệt đơn → topbar tự động đổi sang pill **`PRO`**, thanh hạn mức mở khóa lên **`Humanize 0/60 · Đạo văn Web 1/50 · SERP 0/30`** và hiển thị **`còn 365 ngày`**.
4. **Phân tích Đối thủ Top 5 Google & Dàn ý Query Fan-Out (`/api/serp-outline` sống)**: **PASS**
   - Chạy từ khóa `"Vinhomes Kỳ Hòa"` → bóc sống 5 đối thủ Top Google Việt Nam (`vinhomekyhoa.com`, `adongland.vn`, `vinhome.com.vn`, `newgeninvest.vn`, `banvinhomes.vn`, TB `~3.073 từ`), sinh `5 Content Gaps`, `8 Query Fan-Out`, mở bài `Answer-First`, `4` bằng chứng E-E-A-T và dàn ý Markdown đầy đủ với `0` lỗi Console/Network.

## Phân loại phát hiện vòng `round-006`
- **Lỗi xác nhận (`Confirmed`)**: `0` lỗi mới!
- **Nghi vấn (`Suspected`)**: Không có.
- **Ca chưa chạy (`Not Run`)**: Thiết bị thật iOS Safari / Android Chrome và Firefox Desktop (chưa có thiết bị vật lý trong sandbox).
- **Cải tiến (`Improvement`)**: Có thể bổ sung cổng thanh toán VietQR tự động (SePay / Casso webhook) ở giai đoạn tiếp theo nếu lưu lượng đơn nâng cấp vượt 20 đơn/ngày.
- **Hậu kiểm vệ sinh dữ liệu**: Toàn bộ tài khoản test `@viethumanizer-test.local` đã được xóa sạch khỏi Cloudflare D1 sau khi hoàn tất QA.
