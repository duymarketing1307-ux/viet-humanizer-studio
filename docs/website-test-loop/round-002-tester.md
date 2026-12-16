# Báo Cáo Tester — round-002

- **Vai trò**: Tester
- **Vòng**: `round-002`
- **Thời điểm quan sát**: `2026-12-16 20:59 +07:00`
- **Môi trường**: Local Preview (`http://127.0.0.1:4173/`, commit `0a09aa0`)
- **URL đầu vào**: `http://127.0.0.1:4173/`
- **URL quan sát được sau redirect**: `http://127.0.0.1:4173/` (HTTP `200`, không redirect)
- **Thông tin build**: Commit `0a09aa0` (`dist/assets/index-68onBJcP.css`, `index-CBePapVD.js`)
- **Cấu hình đã kiểm tra**:
  - Chromium Webview Desktop `1440x900` (Viewport)
  - Chromium Webview Tablet `768x1024` (**Mô phỏng viewport**)
  - Chromium Webview Mobile `390x844` (**Mô phỏng viewport**)
- **Cấu hình chưa kiểm tra**: Thiết bị thật iOS Safari, thiết bị thật Android Chrome, Firefox Desktop.

## 1. Phạm vi và các ca đã chạy

| Mã ca | Nhóm kiểm thử | Cấu hình | Mô tả ngắn | Kết quả | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-W07 | Breakpoint & Responsive (Tablet) | Tablet `768x1024` (Mô phỏng) | Tải bài mẫu 466 từ, đo `boundingBox()` toàn bộ panel, 5 trục, E-E-A-T, biểu đồ | PASS | 0 tràn ngang (`<= 768px`), 0 chồng lấn |
| TC-W08 | Đầu vào biên & Bài dài (~1.643 từ) | Desktop `1440x900` | Kiểm tra bài chỉ có Heading, chỉ dấu câu/emoji, từ khóa ký tự regex `C++, 200m2 (Q.10)`, và bài dài 46 câu | FAIL | Mở lỗi `BUG-005` (0 câu văn xuôi vẫn chấm `86–89/100`, `Báo oan 0%`, thiếu từ khóa vẫn hiện xanh) và `BUG-006` (`.chart-bars` 46 câu kéo giãn `.panel` gây tràn ngang `1146px`) |
| TC-W09 | Bàn phím Focus Trap & Label Modal | Desktop `1440x900` | Bấm `Tab` 12 lần trong modal `Cài đặt AI`, kiểm tra `<label for>`, lưu model tùy chỉnh qua F5 | FAIL | Lưu model qua F5 đạt; mở lỗi `BUG-007` (`Tab` lần 9 thoát ra nền sau modal; 3/4 `<label>` thiếu `for`/`id`) |
| TC-W10 | Modal & Từ khóa dài trên Mobile | Mobile `390x844` (Mô phỏng) | Mở modal và nhập chuỗi từ khóa 110 ký tự trên 390px | PASS | Modal `343.2x538.7px` gọn trong `390x844`, 0 tràn ngang |

## 2. Lỗi xác nhận (Confirmed Bugs)

### BUG-005: Văn bản 0 câu văn xuôi (chỉ Heading hoặc chỉ dấu câu/emoji) nhận điểm cao ảo `86–89/100` (`Báo oan 0%`) và thiếu từ khóa SEO vẫn hiện nhãn xanh "Mật độ từ khóa tự nhiên"

- **ID**: `BUG-005`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local preview `http://127.0.0.1:4173/`, commit `0a09aa0`, Chromium Desktop `1440x900`
- **Điều kiện tiên quyết**: Xóa trắng khung nhập.
- **Các bước tái hiện**:
  1. Dán `# Tiêu đề 1\n## Tiêu đề 2` với từ khóa `C++, 200m2 (Q.10)` (hoặc dán `... !!! ??? 🔥🏠`) và bấm `Chấm điểm 5 trục`.
- **Kết quả thực tế**: Hiển thị `Độ tự nhiên: 86–89%`, `Nguy cơ bị báo oan AI: 0%` (nhãn xanh), Trục 1–3 đều `100/100`, và chip xanh `✓ Mật độ từ khóa tự nhiên` dù cả 2 từ khóa đều vắng mặt (`0` lần).
- **Kết quả mong đợi**: Khi bài có `< 10` từ văn xuôi hoặc `0` câu hoàn chỉnh, hệ thống cảnh báo chưa đủ dữ liệu chấm điểm (`0/100`, `FAIL`, không hiện xanh `0%` báo oan); khi thiếu từ khóa bắt buộc phải hiển thị chip cảnh báo đỏ `✗ Thiếu từ khóa: ...`.
- **Tác động**: Tạo kết quả chấm điểm sai lệch hoàn toàn cho đầu vào rác/thiếu nội dung và che khuất lỗi thiếu từ khóa SEO.
- **Bằng chứng đã làm sạch**: TC-W08 Test A (`86/100`, `Báo oan 0%`, `0 câu`), Test B (`89/100`, `Báo oan 0%`, `0 từ`).

### BUG-006: Biểu đồ độ dài câu (`.chart-bars`) của bài viết dài (`>= 46` câu) kéo giãn `.panel` vượt khung trang gây tràn ngang

- **ID**: `BUG-006`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local preview `http://127.0.0.1:4173/`, commit `0a09aa0`, Chromium Desktop `1440x900`
- **Điều kiện tiên quyết**: Mở trang ở viewport `1440x900`.
- **Các bước tái hiện**:
  1. Dán bài viết ~1.643 từ (46 câu) vào khung nhập và bấm `Chấm điểm 5 trục`.
  2. Quan sát chiều rộng `.panel` chứa biểu đồ cột độ dài câu.
- **Kết quả thực tế**: `.chart-bars` giãn thành `1108px`, đẩy `.panel` giãn tới `1146px` vượt bề rộng bố cục và sinh thanh cuộn ngang toàn trang.
- **Kết quả mong đợi**: `.panel` giữ đúng bề rộng lưới chứa (`min-width: 0`) và `.chart-bars` cuộn ngang nội bộ (`overflow-x: auto`) bên trong panel.
- **Tác động**: Vỡ bố cục ngang khi biên tập viên kiểm tra các bài Pillar SEO dài 1.500–3.000 từ.
- **Bằng chứng đã làm sạch**: TC-W08 Test C (`46 câu`, `.chart-bars = 1108px`, `.panel = 1146px > 915px`).

### BUG-007: Modal "Cài đặt AI" thiếu focus trap cho phím `Tab` và có 3 nhãn `<label>` chưa gắn `for`/`id`

- **ID**: `BUG-007`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local preview `http://127.0.0.1:4173/`, commit `0a09aa0`, Chromium Desktop `1440x900`
- **Điều kiện tiên quyết**: Mở modal `Cài đặt AI`.
- **Các bước tái hiện**:
  1. Kiểm tra thuộc tính `for` của các thẻ `<label>` trong `[role="dialog"]`.
  2. Nhấn phím `Tab` liên tiếp 12 lần từ bên trong modal.
- **Kết quả thực tế**: `3/4` nhãn (`Nhà cung cấp AI`, `Model AI`, `API Key cá nhân`) thiếu `for`/`id`; tại lần nhấn `Tab` thứ 9, focus thoát ra khỏi modal sang nút nền `Cài đặt AI` và các nút `.voice-pills` phía sau lớp nền tối.
- **Kết quả mong đợi**: Tất cả `<label>` gắn `htmlFor`/`id` khớp với control; nhấn `Tab` ở phần tử cuối vòng lại phần tử đầu bên trong modal (và `Shift+Tab` ở phần tử đầu vòng về cuối).
- **Tác động**: Chưa hoàn chỉnh chuẩn accessibility WAI-ARIA cho dialog bàn phím.
- **Bằng chứng đã làm sạch**: TC-W09 (`3/4 labels unassociated`, `Tab 9..12 escaped to background`).

## 3. Nghi vấn / Cải tiến & Khoảng trống

- Chưa chạy kiểm tra trên thiết bị di động thật (iOS/Android) và Firefox Desktop.
- Sau khi sửa `BUG-005..007`, sẽ deploy lên live `https://viet-humanizer-studio.pages.dev/` để chạy Retest Round 2 toàn trình (bao gồm `/api/status` thực, nút `Copy` và kiểm thử lại các lỗi Round 2).

## 4. Bàn giao bước tiếp theo

- **Chuyển cho**: `Planner`
- **Danh sách lỗi bàn giao**: `BUG-005`, `BUG-006`, `BUG-007` (`OPEN`)
