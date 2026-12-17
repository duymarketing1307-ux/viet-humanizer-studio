# Báo Cáo Kiểm Tra Lại (Retest) — website-test-loop (Vòng `round-009`)

- **Vai trò**: `Tester (Retest)`
- **Vòng**: `round-009`
- **Đầu vào**: [round-009-code.md](./round-009-code.md), [round-009-planner.md](./round-009-planner.md)
- **Môi trường / Build**:
  - URL kiểm tra lại: `https://viethumanizer.io.vn/` (`GET /api/status` trả `200 OK`, `"version":"7.0.1"`, commit `519e503`)
  - Cấu hình kiểm tra lại: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), iPhone `390x844` (**Mô phỏng**), iPhone SE `375x812` (**Mô phỏng**), Android `360x800` (**Mô phỏng**)
  - Thời điểm kiểm tra lại: `2026-12-17 21:51 +07:00`
  - **Console / Network**: `0` Console errors, `0` lỗi HTTP `>= 400` bất thường.

## Kết quả Retest từng lỗi

| ID | Trạng thái trước | Trạng thái sau | Kết quả đo thực tế trên `v7.0.1` (`519e503`) |
| :--- | :--- | :--- | :--- |
| **BUG-027** | `READY_FOR_RETEST` | **`VERIFIED`** | Nhấn `Tab` 15 lần liên tiếp trong `PublishKitModal` tại `1440x900`: ở các mốc `5`, `10`, `15` đều giữ `[role="dialog"] :focus = 1`, `.topbar :focus = 0`. Nhấn `Escape` đóng modal (`count = 0`) và khôi phục chính xác focus về nút `"Xuất bản WordPress & SEO Kit"` (`button:focus = 1`). |
| **BUG-028** | `READY_FOR_RETEST` | **`VERIFIED`** | Tại Android `360x800`, `.modal-card` kết thúc ở `x = 328.80px`; `.publish-copy-bar` và toàn bộ 3 nút copy cùng `.schema-code-box` đều đo `x = 31.00px, w = 267.60px, right = 298.60px <= 320.80px` (**`0.0px` tràn ngang**, triệt tiêu hoàn toàn `+19.16px`). |
| **BUG-029** | `READY_FOR_RETEST` | **`VERIFIED`** | Nhãn 3 tab rút gọn thành `"Meta & Schema"`, `"Đẩy WordPress"`, `"Chrome PenBot"`. Trên Desktop `1440x900`, cả 3 tab nằm gọn 1 dòng đều tăm tắp (`39.91–39.98px`, chiều rộng đều `194.5–194.8px`). Trên Android `360x800` giảm từ `101.6px` (4–5 dòng) xuống `62.90px` (ghi nhận tinh chỉnh nhỏ thêm ở Vòng 10). |
| **BUG-030** | `READY_FOR_RETEST` | **`VERIFIED`** | Đo thực tế trên Android `360x800`: `#humanizer .export-bar .btn = 38.00px`, `.sent-fix-btn = 38.00px`, `#plagiarism .surgical-fix-bar .btn = 38.00px` (`100% >= 38px`, `right <= 305.20px <= 360px`). |
| **BUG-031** | `READY_FOR_RETEST` | **`VERIFIED`** | `[aria-label*="ColorGrade"] = 0`, `.colorgrade-box` mang `aria-label="Kết quả bôi màu đoạn trùng lặp"`, `0` tên mã nội bộ trong toàn bộ DOM hiển thị. Truy cập `/?ref=VH777888` hiện ngay `"Quà mời VH777888"` và `"10 ngày"` trên cả `.niotech-badge` lẫn dải thông báo Hero trước khi bấm đăng ký. |
| **BUG-032** | `READY_FOR_RETEST` | **`VERIFIED`** | `#serp .status-tick-pill` (`"✓ Phân tích Top Google Việt Nam sẵn sàng"`) nằm gọn 1 dòng `28.40px` trên cả `360x800`, `375x812`, `390x844` và `768x1024` (0 rớt chữ mồ côi). Toàn bộ 4 nút CTA của `PricingModal` trên `1440x900` khớp tuyệt đối `y = 977.2125px`, `height = 40.4750px` (`heightDelta = 0.00px`, `yDelta = 0.00px`). |

## Kết luận Vòng 9
- `6/6` lỗi (`BUG-027`..`BUG-032`) đạt **`VERIFIED`**, không phát sinh hồi quy. Chuyển tiếp sang Vòng 10 (`round-010`) kiểm thử hồi quy sâu.
