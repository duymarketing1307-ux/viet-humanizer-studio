# Kế Hoạch Sửa Lỗi — Vòng `round-005` (`website-test-loop`)

Tất cả 4 lỗi `BUG-018`..`BUG-021` đủ điều kiện chuyển sang `PLANNED` và giao bước `Code`.

## BUG-018 (`P2` — `PLANNED`)
- **Nguyên nhân gốc đã xác minh**: Trong `src/components/AuthModal.tsx`, `PricingModal.tsx`, `AccountModal.tsx`, `BrandVoiceModal.tsx`, `useEffect` đăng ký `window.addEventListener('keydown', ...)` phụ thuộc trực tiếp vào prop `onClose` (arrow function mới mỗi lần `App.tsx` re-render khi toast hết hạn/state đổi), làm mất nhịp bắt `Escape` và gọi lại `dialogRef.current?.focus()` ngoài ý muốn; ngoài ra chưa lưu `document.activeElement` trước khi mở để khôi phục focus khi đóng.
- **Hướng sửa**: Dùng `onCloseRef = useRef(onClose)` cập nhật đồng bộ + `useEffect(..., [])` gắn `document.addEventListener('keydown', onKeyDown, true)` (capture phase) + lưu `prevFocused = document.activeElement` để `.focus()` lại khi unmount.
- **Tệp ảnh hưởng**: `src/components/AuthModal.tsx`, `src/components/PricingModal.tsx`, `src/components/AccountModal.tsx`, `src/components/BrandVoiceModal.tsx`.
- **Tiêu chí nghiệm thu**: Mở `AuthModal` từ nút `Humanize 0% AI` (ngay sau khi có toast) rồi bấm `Escape` 1 lần là đóng ngay; bấm `Escape` trên cả 4 modal đều đóng dứt khoát.

## BUG-019 (`P2` — `PLANNED`)
- **Nguyên nhân gốc đã xác minh**: Trong `src/styles.css`, `.brand-item` dùng `display: flex; flex-wrap: wrap` nhưng cột chữ bên trái đặt `flex: 1; min-width: 0` (không có `flex-basis` tối thiểu), nên ở màn hình `390px` flex ưu tiên ép cột chữ co lại thay vì đẩy nhóm nút xuống dòng dưới.
- **Hướng sửa**: Đặt `.brand-item > div:first-child { flex: 1 1 220px; min-width: 0; }` và `@media (max-width: 560px) { .brand-item { flex-direction: column; align-items: stretch; } .brand-item > div:last-child { width: 100%; justify-content: flex-start; } }` trong `src/styles.css`.
- **Tệp ảnh hưởng**: `src/styles.css`.
- **Tiêu chí nghiệm thu**: Trên Mobile `390x844`, mở `BrandVoiceModal` và `AccountModal` thấy tiêu đề/mô tả trải đủ bề ngang thẻ, nhóm nút xếp gọn một hàng bên dưới, `scrollWidth <= innerWidth`.

## BUG-020 (`P2` — `PLANNED`)
- **Nguyên nhân gốc đã xác minh**:
  1. Trong `src/engine/analyzer.ts` dòng 1020–1041, `brandBannedCount` chưa được cộng vào `falseFlagRaw` và chưa kẹp trần `humanScore`, khiến văn bản vi phạm từ cấm công ty vẫn hiện badge xanh `12%` (`91/100`).
  2. Trong `src/engine/docFiles.ts` dòng 391, 438, 444, 495, 533, 700 vẫn ghi `v5.0` và đuôi file `-v5.docx`.
  3. Trong `src/App.tsx` `onImportProfiles` nối mảng trực tiếp `[...imported, ...brandVoices]` không khử trùng lặp theo tên.
- **Hướng sửa**:
  1. Cộng `brandBannedCount * 9` vào `falseFlagRaw` (tối thiểu `>= 22%` khi `brandBannedCount > 0`) và kẹp `humanScore <= Math.max(45, 84 - brandBannedCount * 6)` trong `src/engine/analyzer.ts`.
  2. Cập nhật toàn bộ nhãn xuất Word/PDF Scorecard trong `src/engine/docFiles.ts` lên `v6.0` và tên file `-v6.docx`.
  3. Khử trùng lặp theo `name.trim().toLowerCase()` trong `App.tsx` `onImportProfiles`.
- **Tệp ảnh hưởng**: `src/engine/analyzer.ts`, `src/engine/docFiles.ts`, `src/App.tsx`.
- **Tiêu chí nghiệm thu**: Bài viết dính từ cấm Brand Voice báo màu vàng/đỏ (`falseFlagRiskPct >= 22%`, `humanScore <= 84`); tải Word ra đuôi `-v6.docx`; nhập lại cùng file JSON không tạo bản sao.

## BUG-021 (`P3` — `PLANNED`)
- **Nguyên nhân gốc đã xác minh**: Trong `src/App.tsx`, block `#plagiarism` và `#serp` render trước `#humanizer` nên `input[type="file"]` đầu tiên thuộc tab ẩn; đồng thời 2 cặp nút trong `.saas-user-strip` không có `key` riêng khi chuyển đổi giữa Guest và Logged-in.
- **Hướng sửa**: Đưa panel `#humanizer` lên đầu đúng thứ tự tab (`#humanizer` → `#plagiarism` → `#serp`), gắn `id="humanizer-doc-upload"` và `id="plagiarism-doc-upload"`, và thêm `key` tách biệt cho 2 cặp nút trong `.saas-user-strip`.
- **Tệp ảnh hưởng**: `src/App.tsx`, `src/components/PlagiarismChecker.tsx`.
- **Tiêu chí nghiệm thu**: `input[type="file"][accept*=".docx"]` đầu tiên là `#humanizer-doc-upload`; sau khi đăng xuất không còn nháy trắng nút `Xem bảng giá`.
