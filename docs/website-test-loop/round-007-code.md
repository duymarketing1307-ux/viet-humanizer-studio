# Báo Cáo Code — website-test-loop (Vòng `round-007`)

- **Vai trò**: `Code`
- **Vòng**: `round-007`
- **Các lỗi đã xử lý (`PLANNED` → `READY_FOR_RETEST`)**: `BUG-022`, `BUG-023`, `BUG-024`, `BUG-025`
- **Tệp thay đổi**:
  - `src/App.tsx`: tách cấu trúc header thành `.topbar-main-row` (Logo + CTA/Tài khoản) và `.topbar-nav-links` (3 nút tiện ích đều nhau, rút gọn nhãn Brand trên mobile tránh dấu `…`), thêm class `.saas-strip-actions` cho 2 nút trong `.saas-user-strip`, cập nhật nhãn `Admin · v6.3`.
  - `src/styles.css`: chuyển `.niotech-badge` sang `display: flex; width: fit-content; margin: 0 auto;` triệt tiêu lỗi dịch baseline cắt mép trên; bổ sung layout Mobile 2 hàng siêu gọn cho `.topbar` (`<= 760px`), thanh chuyển 3 tab đối xứng 3 cột (`min-height: 54px`) trên `<= 640px`, giữ 2 nút `.saas-strip-actions` & `.action-group` song song 1 hàng ở cả `360px` và `390px`, nâng toàn bộ vùng chạm nút & modal close/toggle/select lên `>= 38px` và checkbox `18x18px`.
  - `package.json`, `functions/api/status.ts`: nâng phiên bản build lên `6.3.1`.
- **Kiểm tra kỹ thuật**:
  - `npm.cmd run build` (`tsc --noEmit && vite build`): `EXIT=0` (`dist/assets/index-BPgpkFZn.css 41.00 kB`, 0 lỗi TypeScript).
  - `npx.cmd wrangler pages functions build --outdir .wrangler/tmp-worker-check`: `EXIT=0` (`Compiled Worker successfully`).
- **URL triển khai**: `https://viethumanizer.io.vn` (version `6.3.1`, cần bypass cache / hard reload khi Tester kiểm chứng lại).
- **Phạm vi Retest & Hồi quy đề xuất**:
  1. Mobile iPhone `390x844` & Android `360x800`: xác nhận `.niotech-badge` hiển thị đủ chữ `"Mới!"` bên trong `.hero` (`badge.y >= hero.y + 12`), `.topbar` cao `<= 125px` gọn 2 hàng không cắt dấu `…`, 3 tab nằm 1 hàng 3 cột đều nhau, tất cả nút chạm `>= 36px`, `.saas-strip-actions` và `.action-group` nằm gọn 1 hàng song song ở `360px`, toggle Tháng/Năm trong `PricingModal` gọn 1 dòng, checkbox `18x18px`, `0` tràn ngang (`right <= viewport`).
  2. Hồi quy Desktop `1440x900` & Tablet `768x1024`: header 1 hàng đẹp mắt, 4 thẻ giọng văn hiển thị đủ chữ, `PenBotGuide`, `.status-tick-pill`, `.suggest-pill`, `0` lỗi Console/Network, `0` từ lộ kỹ thuật.
