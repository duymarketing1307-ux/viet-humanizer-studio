# Báo Cáo Tester Retest — round-001

- **Vai trò**: Tester (Retest)
- **Vòng**: `round-001`
- **Thời điểm**: `2026-12-16 20:55 +07:00`
- **URL & Build đã đối chiếu**: `http://127.0.0.1:4173/` (sau redirect giữ nguyên `/`), commit `0a09aa0` khớp với `round-001-code.md`.
- **Kiểm soát Cache / Service Worker**: Đã chạy trên ngữ cảnh trình duyệt sạch + hard reload; không có Service Worker đăng ký (`0` registration).
- **Cấu hình thực tế**: Chromium Webview Desktop `1440x900`, Chromium Webview Mobile `390x844` (**Mô phỏng viewport**).

## 1. Kết quả kiểm tra lại từng lỗi

### BUG-001 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Bấm `Cài đặt AI` mở `[role="dialog"]` có `aria-modal="true"`, `aria-labelledby="settings-modal-title"`, nút đóng `×` có tên truy cập `"Đóng cài đặt AI"`, `:focus` chuyển vào trong modal; nhấn `Escape` đóng modal ngay lập tức và trả `:focus` về nút `Cài đặt AI`.
- **Kết quả hồi quy**: Đóng bằng nút `Đóng` và `Lưu cấu hình` đều hoạt động sạch, không lỗi Console.

### BUG-002 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Trên Mobile `390x844`, `.controls-card` có `right = 355.2px`; cả 4 nút trong `.voice-pills` xếp 2x2 gọn bên trong (`right = 183.6px` và `336.4px <= 355.2px`), `0` tràn viền. Toast hiện ở `y = 12px` không che nút `Humanize 0% AI`.
- **Kết quả hồi quy**: Desktop `1440x900` hiển thị 4 cột gọn đẹp.

### BUG-003 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Dán mẫu 45 từ chứa `\u200b`, nguồn mơ hồ, clickbait YMYL và nhồi từ khóa `Vinhomes Kỳ Hòa` → nhãn chuyển đỏ `Nguy cơ bị báo oan AI: 78%` (`ff-badge ff-bad`), `Human Score: 40%`, `Google Hygiene: CẢNH BÁO`.
- **Kết quả hồi quy**: Bài mẫu BĐS vẫn chấm đúng nền `48%`, báo oan `89%`, Answer-First `Đang vòng vo câu giờ`.

### BUG-004 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Toast nạp bài mẫu hiển thị chính xác `"Đã nạp bài mẫu BĐS (466 từ) để thử nghiệm!"` khớp bộ đếm `466 từ`; trạng thái tải ban đầu dùng chip trung tính `.dot-slate` (sẽ xác nhận thêm qua `/api/status` live khi deploy ở Round 2).

## 2. Đánh giá điều kiện hoàn tất & Khoảng trống còn lại

- **Đã xác minh thực tế**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004` đều `VERIFIED` trên commit `0a09aa0`, `0` lỗi JS Console.
- **Chuyển sang vòng 2 (`round-002`)**: Theo yêu cầu chạy 2 vòng, mở rộng kiểm thử sâu sang breakpoint Tablet `768x1024`, đầu vào biên phức tạp (từ khóa ký tự đặc biệt, bài chỉ có tiêu đề/dấu câu/emoji, nhiều từ khóa), quản lý `Tab` focus trap & `<label htmlFor>` trong modal, và luồng live `.pages.dev`.
