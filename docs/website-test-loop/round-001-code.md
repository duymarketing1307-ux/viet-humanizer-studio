# Báo Cáo Code — round-001

- **Vai trò**: Code
- **Vòng**: `round-001`
- **Thời điểm**: `2026-12-16 20:54 +07:00`
- **Đầu vào**: `docs/website-test-loop/round-001-planner.md`
- **Trạng thái working tree trước khi sửa**: Sạch (chỉ chứa hồ sơ `round-001` vừa tạo).

## 1. Danh sách lỗi đã xử lý

### BUG-001 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `src/App.tsx`, `src/styles.css`
- **Tóm tắt sửa**: Bổ sung `role="dialog"`, `aria-modal="true"`, `aria-labelledby="settings-modal-title"`, `aria-label="Đóng cài đặt AI"` trên nút đóng `×`, tự chuyển focus vào modal khi mở, đóng modal khi nhấn `Escape` và trả focus về nút `Cài đặt AI` khi đóng; bổ sung `max-height` + `overflow-y: auto` cho `.modal-card` và `:focus-visible`.

### BUG-002 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `src/styles.css`
- **Tóm tắt sửa**: Thêm `.controls-card > * { min-width: 0; }`, đổi mobile `.voice-pills` sang `repeat(2, minmax(0, 1fr))`, thêm `min-width: 0; width: 100%; overflow: hidden;` cho `.voice-btn`, và chuyển `.toast` lên mép trên (`top: 12px`) trên màn hình `<= 640px` để không che nút hành động chính.

### BUG-003 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `src/engine/analyzer.ts`
- **Tóm tắt sửa**: Bổ sung trọng số phạt vào `falseFlagRaw` cho `vagueAttributionCount` (`+10`), `ymylHypeCount` (`+12`), `keywordStuffing` (`+14`) và áp sàn tối thiểu `>= 78%` nếu `!seoHygiene.passed`.

### BUG-004 -> `READY_FOR_RETEST`
- **Tệp đã sửa**: `src/App.tsx`, `src/styles.css`
- **Tóm tắt sửa**: Thêm trạng thái `statusLoading` (chấm xám `.dot-slate` + `"Đang kiểm tra kết nối..."`) trong lúc `/api/status` đang tải để không nhấp nháy cảnh báo vàng khi F5; tính số từ động từ `tokenizeWords(SAMPLE_DEMO_TEXT).length` cho toast nạp bài mẫu.

- **Commit / URL bản sửa**: Commit `0a09aa0`, chạy local preview tại `http://127.0.0.1:4173/`.
- **Lưu ý Cache / Service Worker**: Build tạo bundle hash mới (`index-68onBJcP.css`, `index-CBePapVD.js`); trang không dùng Service Worker.
- **Thay đổi hướng sửa so với Planner**: Không có.

## 2. Kiểm tra kỹ thuật đã chạy

| Lệnh đã chạy | Kết quả thực tế | Ghi chú |
| :--- | :--- | :--- |
| `npm.cmd run build` (`tsc --noEmit && vite build`) | PASS (`1.77s`, 0 lỗi TS/build) | Bundle mới tạo thành công tại `dist/` |

## 3. Hướng dẫn chạy bản sửa & Ca cần Tester kiểm tra lại

- **Cách chạy / Truy cập**: Mở `http://127.0.0.1:4173/` (bản build commit `0a09aa0`).
- **Ca cần kiểm tra lại**:
  - `BUG-001`: Mở modal `Cài đặt AI`, kiểm tra `[role="dialog"][aria-modal="true"]`, `aria-label` nút `×`, `:focus` trong modal, nhấn `Escape` đóng modal và kiểm tra focus quay về nút `Cài đặt AI`.
  - `BUG-002`: Chuyển viewport sang Mobile `390x844` (mô phỏng), kiểm tra khung `.voice-pills` nằm gọn hoàn toàn trong `.controls-card` và toast không che nút `Humanize 0% AI`.
  - `BUG-003`: Dán mẫu 45 từ chứa `\u200b` + nguồn mơ hồ + clickbait YMYL + nhồi từ khóa `Vinhomes Kỳ Hòa`, kiểm tra `False-Flag Risk >= 78%` (màu đỏ).
  - `BUG-004`: Bấm `Dùng bài mẫu BĐS`, xác nhận toast hiển thị đúng `466 từ`; kiểm tra không nhấp nháy cảnh báo vàng bất thường.

## 4. Bàn giao bước tiếp theo

- **Chuyển cho**: `Tester (Retest)`
- **Trạng thái lỗi bàn giao**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004` = `READY_FOR_RETEST`.
