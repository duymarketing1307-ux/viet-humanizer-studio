# Báo Cáo Code — Vòng `round-005` (`website-test-loop`)

- **Danh sách lỗi đã sửa (`READY_FOR_RETEST`)**: `BUG-018`, `BUG-019`, `BUG-020`, `BUG-021`.
- **Tệp thay đổi**:
  - `src/components/AuthModal.tsx`, `src/components/PricingModal.tsx`, `src/components/AccountModal.tsx`, `src/components/BrandVoiceModal.tsx`: Ổn định listener `Escape` / focus trap bằng `onCloseRef` + `document.addEventListener('keydown', ..., true)` (capture phase) + tự khôi phục focus về phần tử kích hoạt khi đóng (`BUG-018`); bổ sung chống nhân bản khi nhập cùng tên Brand Voice JSON (`BUG-020`).
  - `src/styles.css`: Sửa `.brand-item` thêm `flex: 1 1 220px; min-width: 0; overflow-wrap: anywhere` cho cột chữ và xếp dọc `flex-direction: column` dưới `560px` (`BUG-019`).
  - `src/engine/analyzer.ts`: Cộng phạt `brandBannedCount * 9` vào `falseFlagRaw` (tối thiểu `>= 22%`) và kẹp `humanScore <= Math.max(45, 84 - brandBannedCount * 6)` khi bài viết vi phạm từ cấm công ty của Brand Voice (`BUG-020`).
  - `src/engine/docFiles.ts`: Đồng bộ toàn bộ tiêu đề Word/PDF Scorecard và tên file tải về sang `v6.0` / `-v6.docx` (`BUG-020`).
  - `src/App.tsx`, `src/components/PlagiarismChecker.tsx`: Đưa panel `#humanizer` lên đầu đúng thứ tự tab hiển thị, gắn `id="humanizer-doc-upload"` và `id="plagiarism-doc-upload"`, khử trùng lặp Brand Voice khi nhập JSON theo tên, và thêm `key` tách biệt cho 2 cặp nút trong `.saas-user-strip` (`BUG-020`, `BUG-021`).
- **Kiểm tra kỹ thuật cục bộ**:
  - `npm.cmd run build` (`tsc --noEmit && vite build`): **PASS** (`BUILD_EXIT=0`, `0` lỗi TypeScript).
- **URL truy cập bản sửa**: `https://viethumanizer.io.vn/` (tự động deploy qua GitHub Actions).
- **Ca cần Retest & Hồi quy**:
  1. Mở `AuthModal` từ `Humanize 0% AI` ngay sau toast → bấm `Escape` 1 lần phải đóng ngay (`BUG-018`).
  2. Mobile `390x844` mở `BrandVoiceModal` → cột tiêu đề trải đủ bề ngang thẻ, nút xếp gọn bên dưới (`BUG-019`).
  3. Bài chứa từ cấm Brand Voice báo `falseFlagRiskPct >= 22%` và `humanScore <= 84`; tải Word ra đuôi `-v6.docx`; nhập lại cùng file JSON không tạo bản sao (`BUG-020`).
  4. `input[type="file"][accept*=".docx"]` đầu tiên có `id="humanizer-doc-upload"`; đăng xuất không nháy trắng nút `Xem bảng giá` (`BUG-021`).
