# Kế Hoạch Sửa Lỗi (Planner) — website-test-loop (Vòng `round-007`)

- **Vai trò**: `Planner`
- **Vòng**: `round-007`
- **Đầu vào**: [round-007-tester.md](./round-007-tester.md), [BUGS.md](./BUGS.md), [STATE.md](./STATE.md)
- **Trạng thái bàn giao sang Code**: Chuyển `BUG-022`, `BUG-023`, `BUG-024`, `BUG-025` sang `PLANNED` (`0` lỗi `BLOCKED`).

---

## BUG-022 (`P1` → `PLANNED`) — Nhãn `.niotech-badge` bị cắt mép trên trong `.hero` trên Mobile
- **Nguyên nhân gốc (đã xác minh)**: `src/styles.css:394–413` đặt `<button class="niotech-badge">` là `display: inline-flex; flex-wrap: wrap;`. Trong Chromium, nút `inline-flex` khi rớt thành nhiều dòng bên trong khối `text-align: center` sẽ căn theo đường baseline của dòng cuối, đẩy đỉnh nút trồi lên `~25px` vượt biên trên `.hero` và bị `.hero { overflow: hidden; }` cắt cụt.
- **Hướng sửa**: Chuyển `.niotech-badge` sang `display: flex; width: fit-content; max-width: 100%; margin: 0 auto 16px; align-items: center; justify-content: center; flex-wrap: wrap;` (trên mobile `<= 640px` dùng `border-radius: 16px; padding: 6px 12px; gap: 6px;`), triệt tiêu hoàn toàn cơ chế căn baseline inline.
- **Tệp ảnh hưởng**: `src/styles.css`.
- **Tiêu chí nghiệm thu**: Ở cả `390x844` và `360x800`, `badge.y >= hero.y + 12`, toàn bộ thẻ `"Mới!"` và chữ ưu đãi hiển thị trọn vẹn 100% trong ảnh chụp thực tế.

## BUG-023 (`P2` → `PLANNED`) — Header `.topbar` Mobile phình `175–192px` & nhãn `Admin · v6.1`
- **Nguyên nhân gốc (đã xác minh)**: `src/App.tsx:593–669` + `src/styles.css:2712–2740` đặt toàn bộ nút trong 1 nhóm `.topbar-actions` với `justify-content: space-between` nên khi xuống dòng bị tách lệch hai đầu, nút Brand bị cắt `…`, còn `.brand-sub` rớt 2 dòng ở `360px`. Dòng 599 `App.tsx` ghi cứng `Admin · v6.1`.
- **Hướng sửa**:
  1. Trong `src/App.tsx`: tách cấu trúc `.topbar` rõ ràng gồm `.topbar-head-row` (Logo + thương hiệu bên trái, nút CTA chính `Bắt đầu miễn phí` hoặc nút tài khoản bên phải) và `.topbar-nav-row` (3 nút `Bảng giá`, `Lịch sử`, `Brand Voice` + `Cài đặt AI` cho Admin); giữ 1 hàng phẳng gọn đẹp trên Desktop (`display: contents` ở `> 760px`) và tự xếp đúng **2 hàng đối xứng siêu gọn** trên Mobile (`<= 760px`), ẩn `.brand-sub` trên `<= 640px`, rút gọn chữ Brand trên mobile không cắt lửng dấu `…`.
  2. Cập nhật nhãn Admin dòng 599 thành `Admin · v6.3`.
- **Tệp ảnh hưởng**: `src/App.tsx`, `src/styles.css`.
- **Tiêu chí nghiệm thu**: Trên `390x844` & `360x800`, chiều cao `.topbar <= 120px`, 0 khoảng trống lệch giữa các nút, 0 dấu `…` cắt cụt nút Brand.

## BUG-024 (`P2` → `PLANNED`) — Vùng chạm `< 36px` trên Mobile, tab `2+1` lệch & `.saas-user-strip` phình `187px`
- **Nguyên nhân gốc (đã xác minh)**: `src/styles.css:2737–2867` + `src/components/PricingModal.tsx:270–298` dùng nút `.btn-sm` / `.nav-ghost-btn` / `.mode-switch-btn` / `.tab-btn` không có `min-height: 38px` trên mobile, thanh `.main-mode-switcher` để flex-wrap gây lệch `2+1`, `.saas-user-strip` không có lưới 2 nút ngang cố định.
- **Hướng sửa**:
  1. Trên Mobile (`<= 640px`), đổi `.main-mode-switcher` sang lưới **3 cột đối xứng** (`display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; width: 100%;`), mỗi `.mode-switch-btn` xếp icon ở trên + chữ ngắn gọn căn giữa phía dưới (`flex-direction: column; min-height: 54px; padding: 8px 4px; font-size: 11.5px; line-height: 1.28;`).
  2. Gắn class `.saas-strip-actions` cho nhóm 2 nút trong `.saas-user-strip`: trên mobile xếp `display: grid; grid-template-columns: 1fr auto; gap: 8px; width: 100%;`, mỗi nút `min-height: 38px; white-space: nowrap;`.
  3. Nâng chuẩn `min-height: 38px` trên Mobile cho `.nav-ghost-btn`, `.suggest-pill`, `.modal-head .btn-sm`, `.billing-toggle-row .tab-btn`, nút hành động trong `BrandVoiceModal` & `PricingModal`, và giữ `.billing-toggle-row .tabs` gọn 1 dòng không gãy 2 dòng tại `360px` (`font-size: 12.5px; padding: 8px 11px; white-space: nowrap;`).
- **Tệp ảnh hưởng**: `src/App.tsx`, `src/styles.css`, `src/components/PricingModal.tsx`.
- **Tiêu chí nghiệm thu**: Toàn bộ nút chính & phụ trên Mobile `390x844` & `360x800` đạt `height >= 36px`; 3 tab nằm gọn 1 hàng 3 cột đều nhau; 2 nút trong `.saas-user-strip` & toggle Tháng/Năm trong `PricingModal` nằm gọn 1 hàng đẹp mắt ở `360px`.

## BUG-025 (`P3` → `PLANNED`) — `.action-group` bị ép thành 2 hàng trên `360px` & checkbox `#plagiarism` `13px`
- **Nguyên nhân gốc (đã xác minh)**: `src/styles.css:2859–2861` đặt `@media (max-width: 390px) { .action-group { grid-template-columns: 1fr; } }`, và checkbox `.plag-exclude-row input[type="checkbox"]` dùng kích thước mặc định trình duyệt (`13px`).
- **Hướng sửa**: Đổi `.action-group` tại `<= 390px` thành `grid-template-columns: 1fr 1.15fr; gap: 8px;` với `padding: 10px 8px; font-size: 12.5px; min-height: 42px; white-space: nowrap;` (chỉ rớt 1 cột dưới `320px`); đặt `width: 18px; height: 18px; accent-color: var(--accent);` cho checkbox trên `#plagiarism` và nâng chiều cao `<select>` độ nhạy lên `min-height: 38px`.
- **Tệp ảnh hưởng**: `src/styles.css`.
- **Tiêu chí nghiệm thu**: Ở `360x800`, 2 nút `Kiểm tra nhanh` và `Viết lại tự nhiên` cùng nằm trên 1 hàng (`y` bằng nhau, `right <= 360`, `h >= 40px`), checkbox đạt `18x18px`, `<select>` đạt `>= 38px`.
