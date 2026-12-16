# Báo Cáo Planner — round-002

- **Vai trò**: Planner
- **Vòng**: `round-002`
- **Thời điểm**: `2026-12-16 21:01 +07:00`
- **Đầu vào đã đối chiếu**: `docs/website-test-loop/round-002-tester.md`, `docs/website-test-loop/BUGS.md`, repo `viet-humanizer-web` tại commit `0a09aa0`

## 1. Tổng hợp phân loại & Gộp lỗi trùng

- **Sẵn sàng bàn giao cho Code (`PLANNED`)**: `BUG-005`, `BUG-006`, `BUG-007`
- **Bị chặn (`BLOCKED`)**: Không có.
- **Lỗi trùng đã gộp**: Không có.

## 2. Kế hoạch chi tiết theo từng lỗi

### BUG-005: Văn bản 0 câu văn xuôi nhận điểm cao ảo `86–89/100` (`Báo oan 0%`) và thiếu từ khóa SEO vẫn hiện nhãn xanh

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `src/engine/analyzer.ts:535-610` khởi tạo `ax1=ax2=ax3=100` và bỏ qua kiểm tra khi `totalWords < 10` hoặc `sentences.length === 0`; đồng thời `SeoAiSearchAudit` chỉ xuất `stuffedKeywords` mà chưa xuất `missingKeywords`, khiến `src/App.tsx:730` hiển thị xanh `✓ Mật độ từ khóa tự nhiên` cả khi từ khóa bị thiếu hoàn toàn.
- **Hướng sửa**:
  - Thêm trường `missingKeywords: string[]` vào `SeoAiSearchAudit` trong `src/engine/analyzer.ts`.
  - Khi `sentences.length === 0 || totalWords < 10`: đặt 5 trục = `0`, `humanScore = 0`, `falseFlagRiskPct = 50` (cảnh báo thiếu dữ liệu, không xanh `0%`), `overallStatus = 'FAIL'`, thêm lý do `"Nội dung văn xuôi quá ngắn (< 10 từ hoặc 0 câu hoàn chỉnh)"`.
  - Trong `src/App.tsx`: khi `missingKeywords.length > 0`, hiển thị chip đỏ `✗ Thiếu từ khóa: ...` thay vì xanh `✓ Mật độ từ khóa tự nhiên`.
- **Thành phần bị ảnh hưởng**: `src/engine/analyzer.ts`, `src/App.tsx`.
- **Tiêu chí nghiệm thu quan sát được**: Dán `# Tiêu đề 1\n## Tiêu đề 2` với từ khóa `C++, 200m2 (Q.10)` hoặc dán `... !!! ??? 🔥🏠` → điểm `0%`, trạng thái `FAIL`, không hiện nhãn xanh `0%` báo oan, và chip báo đỏ `✗ Thiếu từ khóa: C++, 200m2 (Q.10)`.

### BUG-006: Biểu đồ độ dài câu (`.chart-bars`) của bài viết dài (`>= 46` câu) kéo giãn `.panel` gây tràn ngang

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `src/styles.css:338-357, 528-533` dùng CSS Grid cho `.workspace-grid` và `.diag-section` nhưng thiếu `min-width: 0` trên các grid item (`.workspace-grid > *`, `.diag-section > *`, `.panel`), nên `.chart-bars` rộng `1108px` kéo phình `.panel` thay vì kích hoạt `overflow-x: auto`.
- **Hướng sửa**: Thêm `min-width: 0; max-width: 100%;` cho `.workspace-grid > *`, `.diag-section > *`, `.panel`, và `width: 100%; max-width: 100%;` cho `.chart-bars`.
- **Thành phần bị ảnh hưởng**: `src/styles.css`.
- **Tiêu chí nghiệm thu quan sát được**: Với bài 46+ câu trên Desktop `1440x900`, `.panel` giữ nguyên chiều rộng container không vượt khung, và `.chart-bars` cuộn ngang gọn trong `.panel`.

### BUG-007: Modal "Cài đặt AI" thiếu focus trap cho phím `Tab` và có 3 nhãn `<label>` chưa gắn `for`/`id`

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `src/App.tsx:850-970` mới bắt phím `Escape` trong `useEffect` mà chưa bắt `Tab`/`Shift+Tab` để giữ focus trong danh sách phần tử focusable của `dialogRef`; 3 thẻ `<label className="field-label">` chưa có `htmlFor` tương ứng với `id` của control.
- **Hướng sửa**: Thêm logic focus trap cho `e.key === 'Tab'` trong `SettingsModal` (quét `button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])` bên trong `dialogRef`, vòng đầu↔cuối) và gắn đầy đủ `htmlFor`/`id` (`ai-provider-select`, `ai-model-control`, `ai-custom-key-input`).
- **Thành phần bị ảnh hưởng**: `src/App.tsx`.
- **Tiêu chí nghiệm thu quan sát được**: Trong `[role="dialog"]`, `0` thẻ `<label>` thiếu liên kết control; nhấn `Tab` 15 lần liên tiếp giữ `:focus` 100% bên trong `[role="dialog"]` không thoát ra nền sau.

## 3. Bàn giao bước tiếp theo

- **Chuyển cho**: `Code`
- **Danh sách lỗi giao sửa**: `BUG-005`, `BUG-006`, `BUG-007` (`PLANNED`)
