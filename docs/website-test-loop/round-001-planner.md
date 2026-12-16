# Báo Cáo Planner — round-001

- **Vai trò**: Planner
- **Vòng**: `round-001`
- **Thời điểm**: `2026-12-16 20:50 +07:00`
- **Đầu vào đã đối chiếu**: `docs/website-test-loop/round-001-tester.md`, `docs/website-test-loop/BUGS.md`, repo `viet-humanizer-web` tại commit `3aafae7`

## 1. Tổng hợp phân loại & Gộp lỗi trùng

- **Sẵn sàng bàn giao cho Code (`PLANNED`)**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004`
- **Bị chặn (`BLOCKED`)**: Không có.
- **Lỗi trùng đã gộp**: Không có.

## 2. Kế hoạch chi tiết theo từng lỗi

### BUG-001: Modal "Cài đặt AI" thiếu ngữ nghĩa ARIA dialog, không quản lý focus và không đóng được bằng phím `Escape`

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `src/App.tsx:856-864` dựng `.modal-card` bằng `<div>` thuần không có `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, không có `useEffect` lắng nghe sự kiện `keydown` cho phím `Escape`, không chuyển focus vào dialog khi mở / khôi phục focus khi đóng, và nút đóng `<X />` thiếu `aria-label`.
- **Hướng sửa**:
  - Thêm `role="dialog"`, `aria-modal="true"`, `aria-labelledby="settings-modal-title"` và `tabIndex={-1}` với `ref` tự `.focus()` khi mở modal; lưu `document.activeElement` trước khi mở và trả focus về điểm mở khi đóng.
  - Bổ sung `useEffect` lắng nghe `window.addEventListener('keydown', ...)` đóng modal khi nhấn `Escape`.
  - Gắn `aria-label="Đóng cài đặt AI"` cho nút đóng `×`.
- **Thành phần bị ảnh hưởng**: `src/App.tsx`.
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**:
  1. Khi bấm `Cài đặt AI`, DOM xuất hiện `[role="dialog"][aria-modal="true"]`, `:focus` nằm bên trong modal và nút đóng có tên truy cập rõ ràng.
  2. Nhấn phím `Escape` đóng modal ngay lập tức và trả `:focus` về nút `Cài đặt AI`.
- **Phạm vi hồi quy**: Mở/đóng modal bằng nút `×`, nút `Đóng`, click nền tối, lưu cấu hình và giữ trạng thái sau F5.

### BUG-002: Khối chọn giọng văn 2 cột (Voice Profile) tràn ~20px vượt mép phải thẻ chứa trên Mobile `390x844`

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: Trong `src/styles.css:153-226`, phần tử con trực tiếp `.controls-card > div` không đặt `min-width: 0` (mặc định CSS Grid là `min-width: auto`), kết hợp `@media (max-width: 640px) { .voice-pills { grid-template-columns: repeat(2, 1fr); } }` không dùng `minmax(0, 1fr)` và `.voice-btn` không đặt `min-width: 0; width: 100%; overflow: hidden;`, khiến nội dung `.v-tag` kéo giãn grid vượt qua chiều rộng thẻ trắng trên `390px`.
- **Hướng sửa**: Thêm `.controls-card > * { min-width: 0; }`, đổi mobile `.voice-pills` thành `grid-template-columns: repeat(2, minmax(0, 1fr));` và thêm `min-width: 0; width: 100%; overflow: hidden;` cho `.voice-btn`; đồng thời cho `.toast` trên mobile (`<= 640px`) hiển thị gọn ở top/tránh che nút hành động chính.
- **Thành phần bị ảnh hưởng**: `src/styles.css`.
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**: Trên Mobile viewport `390x844`, mọi nút trong `.voice-pills` có `right` nằm hoàn toàn bên trong đường viền phải của `.controls-card` (0 tràn viền, 0 tràn ngang toàn trang).
- **Phạm vi hồi quy**: Kiểm tra lại `.controls-card` trên Desktop `1440x900` và Mobile `390x844`, mở modal trên mobile.

### BUG-003: Văn bản chứa ký tự ẩn Zero-Width, nguồn mơ hồ, clickbait YMYL và nhồi từ khóa vẫn hiện nhãn xanh "Nguy cơ bị báo oan AI: 3%"

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: Trong `src/engine/analyzer.ts:571-583`, công thức `falseFlagRaw` chỉ lấy độ lệch của 3 trục 1–3 (`quetext`, `gptzero`, `turnitin`) mà bỏ qua các vi phạm nghiêm trọng ở Trục 4–5 (`!seoHygiene.passed`, `vagueAttributionCount`, `ymylHypeCount`, `keywordStuffing`), khiến bài ngắn vi phạm Google Hygiene & spam hiển thị nhãn xanh `3%`.
- **Hướng sửa**: Bổ sung trọng số phạt rủi ro vào `falseFlagRaw`: `+10` mỗi `vagueAttributionCount`, `+12` mỗi `ymylHypeCount`, `+14` nếu `keywordStuffing`, và áp sàn tối thiểu `>= 75%` nếu `!seoHygiene.passed` (giữ nguyên tính nhạy tuyệt đối của 3 trục Zero-AI đối với văn bản sạch).
- **Thành phần bị ảnh hưởng**: `src/engine/analyzer.ts`.
- **Phụ thuộc**: Cần giữ đồng bộ công thức tương đương với `analyze_human_score.py` bên `app-test-loop`.
- **Tiêu chí nghiệm thu quan sát được**: Dán mẫu TC-W03 (45 từ chứa `\u200b`, nguồn mơ hồ, clickbait YMYL, nhồi từ khóa) → nhãn `Nguy cơ bị báo oan AI` chuyển sang đỏ (`>= 75%`), không còn hiển thị xanh `3%`.
- **Phạm vi hồi quy**: Bài mẫu `Vinhomes Kỳ Hòa` gốc vẫn báo rủi ro cao (~89%), bài sạch chuẩn người viết vẫn đạt `<= 12%`.

### BUG-004: Thông báo nạp bài mẫu sai số từ (`~390 từ` thay vì `466 từ`) và thanh trạng thái nhấp nháy cảnh báo "Chưa cấu hình API Key" khi F5

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `src/App.tsx:164` ghi cứng chuỗi `'Đã nạp bài mẫu BĐS (~390 từ) để thử nghiệm!'` thay vì tính động bằng `tokenizeWords(SAMPLE_DEMO_TEXT).length`; `src/App.tsx:62, 260-267` khởi tạo `serverStatus = null` nhưng không có cờ `statusLoading`, nên nhánh `else` lập tức hiện chấm vàng `'Chưa cấu hình API Key'` trong lúc `/api/status` đang tải.
- **Hướng sửa**: Thêm state `statusLoading` (mặc định `true`, chuyển `false` trong `.finally()` của `fetch('/api/status')`) hiển thị chip trung tính `"Đang kiểm tra kết nối..."` khi đang tải; sửa toast bài mẫu dùng số từ thực tính động từ `tokenizeWords(SAMPLE_DEMO_TEXT).length`.
- **Thành phần bị ảnh hưởng**: `src/App.tsx`, `src/styles.css` (thêm `.dot-slate` nhẹ nếu cần).
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**: Khi tải lại `F5`, chip trạng thái không nhấp nháy cảnh báo vàng `"Chưa cấu hình API Key"`; bấm `Dùng bài mẫu BĐS` hiển thị đúng `466 từ` khớp hoàn toàn với bộ đếm bên khung nhập.
- **Phạm vi hồi quy**: Chế độ nhập key cá nhân vẫn hiện `Key cá nhân · <model>`; khi server không có key (local pure vite dev) vẫn hiển thị cảnh báo vàng đúng sau khi kiểm tra xong.

## 3. Bàn giao bước tiếp theo

- **Chuyển cho**: `Code`
- **Danh sách lỗi giao sửa**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004` (`PLANNED`)
- **Ràng buộc an toàn**: Giữ nguyên cấu hình US Relay & model discovery; kiểm thử bản sửa trên local preview/build trước khi xác nhận Retest.
