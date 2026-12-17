# Báo Cáo Tester — website-test-loop (Vòng `round-007`)

- **Vai trò**: `Tester`
- **Vòng**: `round-007`
- **Mục tiêu**: Kiểm thử UX/UI chuyên sâu cho bản nâng cấp **v6.3.0** (Robot Cây Viết ảo `PenBot`, thanh tiến trình `%`, bỏ hộp giải thích 3 bước, nhãn tick xanh lá gradient, nút gợi ý loop, sửa cắt chữ thẻ giọng văn) và tối ưu giao diện Mobile iPhone/Android trên `https://viethumanizer.io.vn`.
- **Môi trường / URL / Build**:
  - URL đầu vào: `https://viethumanizer.io.vn`
  - URL thực tế (host-verified): `https://viethumanizer.io.vn` (`200 OK`)
  - Build: `v6.3.0` (`43bd35f`, xác nhận qua `/api/status`)
  - Thời điểm quan sát: `2026-12-17 20:24 +07:00`
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Mobile iPhone `390x844` (**Mô phỏng viewport**), Mobile Android `360x800` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Tablet `768x1024`, iPhone SE `375x812` (sẽ bao phủ ở vòng `round-008`)

## 1. Tóm tắt các ca đã chạy

| Hành trình / Nhóm kiểm thử | Cấu hình | Kết quả | Quan sát thực tế |
| :--- | :--- | :--- | :--- |
| Console / Network Health (`26` requests) | Desktop `1440x900`, Mobile `390x844` & `360x800` | **PASS** | `0` Console errors, `0` HTTP `>= 400` errors. |
| Ẩn thông số kỹ thuật khách hàng (White-label) | Cả 3 tab (`#humanizer`, `#plagiarism`, `#serp`) | **PASS** | `0` từ lộ kỹ thuật (`Gemini`, `Serper`, `US Relay`, `API Key`, `DeepSearch`, `ColorGrade`). |
| Gỡ bỏ hộp `"Cách hoạt động..."` & `"Cách hệ thống..."` | Desktop `1440x900` | **PASS** | `count = 0` trên cả `#plagiarism` và `#serp`. |
| 4 thẻ giọng văn `.voice-btn` hiển thị đủ chữ (0 cắt dòng) | Desktop `1440x900`, Mobile `390x844` & `360x800` | **PASS** | Cả 4 thẻ hiển thị đủ 100% nội dung (Desktop `297.6x65px`, Mobile `151.8x75.9px` / `140.6x75.9px`). |
| `PenBotGuide`, `.status-tick-pill` mint gradient & `.suggest-pill` loop | Desktop `1440x900` | **PASS** | Hiển thị đủ trên cả 3 tab; kiểm tra nhanh bài mẫu BĐS hoàn tất sạch, `0` tràn ngang (`scrollWidth <= 1440`). |
| Responsive tổng thể + 4 Modals (`Pricing`, `Auth`, `BrandVoice`, `History`) | iPhone `390x844` & Android `360x800` (Mô phỏng) | **FAIL (4 lỗi UX/UI Mobile)** | `0` phần tử vượt `right > 390` / `> 360`, nhưng phát hiện 4 lỗi hiển thị & trải nghiệm cảm ứng rõ rệt (`BUG-022`..`BUG-025`), xác minh trực tiếp qua ảnh chụp `final_step_31.png`. |

## 2. Lỗi xác nhận (`Confirmed` — `OPEN`)

### BUG-022 — Nhãn ưu đãi `.niotech-badge` bị cắt mất phần đầu `"Mới!"` ở mép trên `.hero` trên Mobile iPhone `390x844` & Android `360x800`
- **Mức độ**: `P1` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Mobile `390x844` & `360x800` (Mô phỏng viewport, `43bd35f`)
- **Bước tái hiện**:
  1. Mở `https://viethumanizer.io.vn/` ở chế độ khách chưa đăng nhập trên viewport `390x844` hoặc `360x800`.
  2. Quan sát đỉnh khối `.hero` phía trên tiêu đề H1.
- **Kết quả thực tế**: `.niotech-badge` bắt đầu ở `y=176.50px` trong khi `.hero` bắt đầu ở `y=201.30px` (`390px`) và `y=191.18px` vs `215.98px` (`360px`) — bị đẩy trồi lên `24.8px` và bị `.hero { overflow: hidden }` cắt cụt hoàn toàn chữ `"Mới!"` (xác nhận rõ trên ảnh chụp `final_step_31.png`).
- **Kết quả mong đợi**: Toàn bộ `.niotech-badge` (gồm cả thẻ trắng `"Mới!"`) nằm trọn bên trong vùng padding trên của `.hero`, không bị cắt ở bất kỳ kích thước màn hình nào.
- **Tác động**: Mất thẩm mỹ ngay màn hình đầu tiên trên điện thoại di động.

### BUG-023 — Thanh `.topbar` trên Mobile phình cao `175–192px` (chiếm `24%` màn hình) thành 3 hàng rời rạc, lệch khoảng trống lớn & còn nhãn `Admin · v6.1`
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Mobile `390x844` & `360x800` (Mô phỏng viewport, `43bd35f`)
- **Bước tái hiện**: Mở `https://viethumanizer.io.vn/` trên `390x844` và `360x800`, đo chiều cao `.topbar` và quan sát bố cục các nút.
- **Kết quả thực tế**: `.topbar` cao `175.3px` (`390px`) và `192.0px` (`360px`); phụ đề rớt 2 dòng; `.topbar-actions` rớt thành 3 hàng với khoảng trống lớn giữa `Bảng giá` và `Lịch sử (0)`, nút `Brand: Team BĐS Minh B…` bị cắt lửng dấu `…`, còn nút `Bắt đầu miễn phí` đứng trơ trọi hàng 3. Ngoài ra `App.tsx` dòng 599 còn hiển thị nhãn `Admin · v6.1`.
- **Kết quả mong đợi**: Header Mobile gọn gàng tối đa 2 hàng (`<= 120px`), hàng 1 ghép Logo + nút hành động chính, hàng 2 gom 3 nút tiện ích đều nhau không khoảng trống thừa & không cắt cụt chữ giữa từ; nhãn Admin hiển thị `Admin · v6.3`.

### BUG-024 — Nhiều nút thao tác trên Mobile thấp dưới `36px`, thanh chuyển 3 chế độ lệch `2+1` và khung `.saas-user-strip` phình `187px` ở `360px`
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Mobile `390x844` & `360x800` (Mô phỏng viewport, `43bd35f`)
- **Bước tái hiện**: Đo `boundingBox().height` của các nút trên `#humanizer`, `#serp`, `PricingModal`, `BrandVoiceModal` tại `390x844` và `360x800`.
- **Kết quả thực tế**:
  - Nút `.topbar-actions` chỉ cao `29.2px` (`Bắt đầu miễn phí` `31.6px`), tab `.mode-switch-btn` cao `31.0–33.2px` và rớt hàng bất đối xứng `2 + 1`.
  - Hai nút trong `.saas-user-strip` chỉ cao `31.6–33.2px` và bị rớt thành 2 dòng tại `360px` làm thẻ cao tới `187px`.
  - Nút `.suggest-pill` trên `#serp` (`33.2px`), nút đóng 4 modal (`32.5px`), nút chuyển chu kỳ tháng/năm trong `PricingModal` (`31.2px` ở `390px` và bị vỡ 2 dòng ở `360px`), nút `BrandVoiceModal` (`31.6–33.2px`).
- **Kết quả mong đợi**: Toàn bộ nút tương tác trên Mobile đạt tối thiểu `>= 36–38px` vùng chạm thoải mái; thanh chuyển 3 tab hiển thị cân đối 3 cột gọn đẹp; 2 nút trong `.saas-user-strip` và toggle Tháng/Năm trong `PricingModal` nằm gọn 1 hàng đẹp mắt ở cả `360px` và `390px`.

### BUG-025 — Nhóm 2 nút hành động chính (`.action-group`) bị ép xuống 2 hàng trên Android `360x800` và ô tick checkbox lọc URL quá nhỏ (`13px`)
- **Mức độ**: `P3` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Mobile `360x800` (Mô phỏng viewport, `43bd35f`)
- **Bước tái hiện**: Mở `#humanizer` và `#plagiarism` ở `360x800`.
- **Kết quả thực tế**: Do `@media (max-width: 390px)` ép `.action-group { grid-template-columns: 1fr }`, 2 nút `Kiểm tra nhanh` và `Viết lại tự nhiên` rớt thành 2 hàng dọc (`+50px` chiều cao) dù hoàn toàn đủ chỗ đặt song song 1 hàng; checkbox loại trừ URL trên `#plagiarism` chỉ `13x13px`.
- **Kết quả mong đợi**: Giữ 2 nút `Kiểm tra nhanh` & `Viết lại tự nhiên` nằm song song 1 hàng gọn đẹp ở `360px` và `390px`; nâng kích thước checkbox lên `18x18px` dễ bấm bằng ngón tay.

## 3. Nghi vấn (`Suspected`)
- Không có.

## 4. Ca chưa chạy (`Not Run`)
- Quan sát trực tiếp hiệu ứng `.penbot-progress-card` lúc đang quét Web ở `#plagiarism` bị cổng đăng nhập `AuthModal` chặn ở chế độ khách (đúng thiết kế thương mại); sẽ xác minh hiển thị `PenBotProgress` trên luồng hợp lệ và kiểm tra DOM/CSS đầy đủ ở vòng `round-008`.
- Thiết bị thật iOS Safari / Android Chrome chưa có trong phiên (chỉ kiểm tra bằng mô phỏng viewport Chromium).

## 5. Cải tiến (`Improvement`)
- Thu gọn khoảng cách lề trên/dưới của `.hero` trên Mobile để người dùng iPhone/Android thấy ngay khối thao tác chính mà không phải cuộn nhiều.
