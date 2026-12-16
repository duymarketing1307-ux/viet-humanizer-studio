# Báo Cáo Tester Retest — round-002

- **Vai trò**: Tester (Retest)
- **Vòng**: `round-002`
- **Thời điểm**: `2026-12-16 21:05 +07:00`
- **URL & Build đã đối chiếu**: `http://127.0.0.1:4173/` (sau redirect giữ nguyên `/`), commit `16d04b5` khớp với `round-002-code.md`.
- **Kiểm soát Cache / Service Worker**: Chạy trên ngữ cảnh trình duyệt sạch + hard reload; `0` Service Worker đăng ký.
- **Cấu hình thực tế**: Chromium Webview Desktop `1440x900`.

## 1. Kết quả kiểm tra lại từng lỗi

### BUG-005 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Đầu vào `# Tiêu đề 1\n## Tiêu đề 2` với từ khóa `C++, 200m2 (Q.10)` cho `Độ tự nhiên: 0%`, `Nguy cơ bị báo oan AI: 50%` (`ff-badge ff-bad`, đỏ), cả 5 trục `0`, chip từ khóa đỏ `✗ Thiếu từ khóa: C++, 200m2 (Q.10)`. Đầu vào `... !!! ??? 🔥🏠` cho `0%` và `50%` đỏ, `0` lỗi Console.

### BUG-006 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Bài dài 46 câu (`2.208 từ`) giữ toàn bộ 5 `.panel` gọn trong `body` (`1300px <= 1424.8px`, 0 tràn ngang); `.chart-bars` rộng `1262.4px` cuộn gọn trong `.panel`.

### BUG-007 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — `4/4` `<label>` trong `[role="dialog"]` đều gắn kết hợp lệ (`0` thiếu `for`/`id`); nhấn `Tab` `15/15` lần liên tiếp đều giữ `:focus` chặt bên trong modal (vòng từ `Lưu cấu hình` về `Đóng cài đặt AI`); nhấn `Escape` đóng modal và trả focus về `Cài đặt AI`.

## 2. Kiểm tra hồi quy & Điều kiện hoàn tất

- **Hồi quy (`Dùng bài mẫu BĐS`)**: ĐẠT — `466 từ`, `48%` tự nhiên, `89%` báo oan, 5 trục `26 / 14 / 66 / 81 / 75`, Answer-First `! Mở bài Answer-First: Đang vòng vo câu giờ`, `0` lỗi JS Console.
- **Khoảng trống còn lại**: Chưa kiểm thử trên thiết bị di động thật (iOS Safari / Android Chrome) và Firefox Desktop (chỉ mới mô phỏng viewport `390x844` và `768x1024`).
- **Trạng thái 2 vòng QA**: Hoàn tất 7/7 lỗi `VERIFIED` (`DONE`).
