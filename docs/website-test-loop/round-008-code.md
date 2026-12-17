# Báo Cáo Code — website-test-loop (Vòng `round-008`)

- **Vai trò**: `Code`
- **Vòng**: `round-008`
- **Lỗi đã xử lý (`PLANNED` → `READY_FOR_RETEST`)**: `BUG-026`
- **Tệp thay đổi**:
  - `src/styles.css:345`: đổi `.hero` từ `overflow: hidden;` sang `overflow: clip;` để cắt gọn `.niotech-orb` mà không tạo scroll container nội bộ.
  - `package.json`, `functions/api/status.ts`: nâng phiên bản lên `6.3.2`.
- **Kiểm tra kỹ thuật**:
  - `npm.cmd run build` (`tsc --noEmit && vite build`): `EXIT=0` (`dist/assets/index-BbFtBRr9.css 41.00 kB`).
  - `npx.cmd wrangler pages functions build --outdir .wrangler/tmp-worker-check`: `EXIT=0` (`Compiled Worker successfully`).
- **URL triển khai**: `https://viethumanizer.io.vn` (`v6.3.2`, bypass cache khi Retest).
- **Ca kiểm tra lại**: Trên Desktop `1440x900` và Mobile `360x800`, tương tác chuyển giữa `#humanizer` ↔ `#plagiarism` ↔ `#serp` + `Dùng bài mẫu BĐS` + `Kiểm tra nhanh`, cuộn về đỉnh trang và đo `.hero.y`, `.niotech-badge.y`, `.niotech-star.y` (phải nằm trọn trong `.hero` với khoảng cách top `>= 30px` trên Desktop & `>= 14px` trên Mobile).
