# Báo Cáo Retest (Tester) — website-test-loop (Vòng `round-007`)

- **Vai trò**: `Tester (Retest)`
- **Vòng**: `round-007`
- **Môi trường / URL / Build**:
  - URL đầu vào: `https://viethumanizer.io.vn/?cb=631`
  - URL thực tế (host-verified): `https://viethumanizer.io.vn` (`200 OK`)
  - Build: `v6.3.1` (`f4aebf7`, xác nhận qua `/api/status`)
  - Cấu hình kiểm chứng: Chromium Webview Mobile iPhone `390x844` & Android `360x800` (**Mô phỏng viewport**), Desktop `1440x900`
  - Console/Network: `0` Console errors, `0` HTTP `>= 400` errors
  - Thời điểm quan sát: `2026-12-17 20:37 +07:00`

## Kết quả xác minh từng lỗi

### BUG-022 — `VERIFIED`
- **Bằng chứng thực tế**:
  - iPhone `390x844`: `.hero` (`y=137.3`), `.niotech-badge` (`y=155.8 = hero.y + 18.5`), nhãn `"Mới!"` (`y=163.2, h=20`, hiển thị trọn vẹn không bị cắt).
  - Android `360x800`: `.hero` (`y=134.8`), `.niotech-badge` (`y=153.6 = hero.y + 18.8`), nhãn `"Mới!"` (`y=161.1, h=20`, xác nhận trực quan trên ảnh chụp `final_step_24.png`).

### BUG-023 — `VERIFIED`
- **Bằng chứng thực tế**:
  - iPhone `390x844` & Android `360x800`: `.topbar` gọn còn `h=109.6px` (`<= 125px`, giảm từ `192px` xuống `109.6px`), gồm đúng 2 hàng cân đối: hàng 1 Logo + nút `"Bắt đầu miễn phí"` (`h=38px`), hàng 2 gồm 3 nút `"Bảng giá"`, `"Lịch sử (0)"`, `"Brand ✓"` nằm ngang đều nhau (`h=38px`, `w=102.5px` / `95.1px`), `0` dấu cắt lửng `…`, `0` khoảng trống lệch.
  - Desktop `1440x900`: `.topbar` giữ nguyên 1 hàng ngang thanh thoát (`h=67.2px`).

### BUG-024 — `VERIFIED`
- **Bằng chứng thực tế**:
  - Thanh chuyển chế độ `.main-mode-switcher` hiển thị đúng 3 cột cân đối trên 1 hàng (`390x844`: 3 nút cùng `y=398.7, h=64.4px`; `360x800`: 3 nút cùng `y=425.9..426.2, h=61.2px`, `right <= viewport`).
  - `.saas-user-strip`: 2 nút `"Nhận 7 ngày Pro 0đ"` và `"Xem bảng giá"` nằm song song 1 hàng ở cả `390x844` (`y=581.7, h=38px`) và `360x800` (`y=605.6..605.8, h=38px`).
  - Toàn bộ nút chạm Mobile đạt `>= 38px`: nút topbar (`38px`), `#serp .suggest-pill` (`38px`), nút đóng modal (`38x38px`), toggle `"Trả theo Tháng"` / `"Trả theo Năm -20%"` trong `PricingModal` nằm gọn 1 dòng (`y=386.5, h=38px` ở `360x800`).

### BUG-025 — `VERIFIED`
- **Bằng chứng thực tế**:
  - Android `360x800` `#humanizer`: 2 nút `"Kiểm tra nhanh"` (`x=26.8, y=1184.7, w=132.2, h=42`) và `"Viết lại tự nhiên"` (`x=166, y=1184.7, w=152, h=42, right=318 <= 360`) nằm song song 1 hàng đẹp mắt.
  - Android `360x800` `#plagiarism`: checkbox loại trừ URL đạt `18x18px`, `<select>` độ nhạy đạt `h=38px`.
