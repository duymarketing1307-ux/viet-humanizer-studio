# Báo Cáo Tester — round-001

- **Vai trò**: Tester
- **Vòng**: `round-001`
- **Thời điểm quan sát**: `2026-12-16 20:47 +07:00`
- **Môi trường**: Production (chế độ chỉ đọc/kiểm thử chức năng cục bộ không ghi dữ liệu thật)
- **URL đầu vào**: `https://viet-humanizer-studio.pages.dev/`
- **URL quan sát được sau redirect**: `https://viet-humanizer-studio.pages.dev/` (HTTP `200`, không redirect)
- **Thông tin build**: Commit `3aafae7` (`v4.0.0` / `v4.0.1`), `/api/status` trả `version: "4.0.0"`, `usRelayActive: true`
- **Cấu hình đã kiểm tra**:
  - Chromium Webview Desktop `1440x900` (Viewport)
  - Chromium Webview Mobile `390x844` (**Mô phỏng viewport**, không phải thiết bị thật)
- **Cấu hình chưa kiểm tra**: Thiết bị thật iOS Safari, thiết bị thật Android Chrome, Firefox Desktop, breakpoint tablet `768x1024`.
- **Tài khoản / Vai trò test**: Khách vãng lai (`guest`) dùng Server Key mặc định, không tạo giao dịch thật.

## 1. Phạm vi và các ca đã chạy

| Mã ca | Nhóm kiểm thử | Cấu hình | Mô tả ngắn | Kết quả | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-W01 | Hành trình chính & SEO cơ bản | Desktop `1440x900` | Tải trang gốc, kiểm tra redirect, meta SEO, status chip, Console/Network | PASS | 0 lỗi Console, 19/19 request `200`; phát hiện nháy trạng thái sớm (`BUG-004`) |
| TC-W02 | Biểu mẫu & Trạng thái lỗi | Desktop `1440x900` | Kiểm tra rỗng, bài ngắn `<15` từ và nạp bài mẫu BĐS | PASS | Chặn đúng biên; phát hiện sai số đếm từ toast (`BUG-004`) |
| TC-W03 | Kiểm định 5 trục & E-E-A-T biên | Desktop `1440x900` | Dán mẫu 45 từ chứa `\u200b`, nguồn mơ hồ, clickbait YMYL, nhồi từ khóa | FAIL | Mở lỗi `BUG-003` (báo `False-Flag Risk: 3%` xanh dù `Human Score: 40%` FAIL Hygiene) |
| TC-W04 | Bàn phím, Focus & Modal Cài đặt | Desktop `1440x900` | Mở modal, kiểm tra ARIA, phím `Esc`, chuyển provider, lưu cấu hình qua F5 | FAIL | Mở lỗi `BUG-001` (thiếu ARIA/focus/`Esc` không đóng modal); lưu F5 đạt |
| TC-W05 | Breakpoint & Responsive | Mobile `390x844` (Mô phỏng) | Kiểm tra tràn ngang, thẻ Voice Profile và modal trên màn hình nhỏ | FAIL | Mở lỗi `BUG-002` (grid 2 cột Voice Profile tràn ~20px khỏi thẻ trắng) |
| TC-W06 | Điều hướng & Route lạ | Desktop `1440x900` | Truy cập `/non-existent-route-qa`, kiểm tra `Xóa trắng`, nút Copy | PASS | SPA fallback `200`, 0 lỗi Console; nút Copy chỉ hiện sau khi có bài viết đầu ra |

## 2. Lỗi xác nhận (Confirmed Bugs)

### BUG-001: Modal "Cài đặt AI" thiếu ngữ nghĩa ARIA dialog, không quản lý focus và không đóng được bằng phím `Escape`

- **ID**: `BUG-001`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Production `https://viet-humanizer-studio.pages.dev/`, commit `3aafae7`, `2026-12-16 20:47 +07:00`, Chromium Desktop `1440x900`
- **Điều kiện tiên quyết**: Mở trang chủ ở trạng thái sạch.
- **Các bước tái hiện**:
  1. Bấm nút `Cài đặt AI` ở góc trên bên phải.
  2. Kiểm tra thuộc tính DOM `[role="dialog"]`, nút đóng `×` và phần tử đang giữ `:focus`.
  3. Nhấn phím `Escape` trên bàn phím.
- **Kết quả thực tế**: `[role="dialog"]` không tồn tại (`count = 0`), `:focus` vẫn kẹt ở nút nền `Cài đặt AI`, nút `×` không có tên truy cập (`aria-label`), và nhấn `Escape` không đóng modal.
- **Kết quả mong đợi**: Modal có `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, nút `×` có `aria-label="Đóng"`, tự chuyển focus vào modal khi mở, đóng modal khi nhấn `Escape` và trả focus về nút mở.
- **Tác động**: Người dùng bàn phím và trình đọc màn hình gặp khó khăn khi thao tác cấu hình AI.
- **Bằng chứng đã làm sạch**: Kiểm tra accessibility tree trực tiếp trên trình duyệt; `0` dữ liệu nhạy cảm.

### BUG-002: Khối chọn giọng văn 2 cột (Voice Profile) tràn ~20px vượt mép phải thẻ chứa trên Mobile `390x844`

- **ID**: `BUG-002`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Production `https://viet-humanizer-studio.pages.dev/`, commit `3aafae7`, Chromium Mobile `390x844` (**Mô phỏng viewport**)
- **Điều kiện tiên quyết**: Mở trang chủ ở viewport `390x844`.
- **Các bước tái hiện**:
  1. Thiết lập kích thước viewport `390x844`.
  2. Quan sát thẻ `1. Chọn giọng văn người thật (Voice Profile)`.
- **Kết quả thực tế**: Hai nút cột phải (`Báo chí SEO`, `Phân tích Đầu tư`) có `right: 371.19px`, tràn khoảng `20px` vượt ra ngoài đường viền phải của thẻ trắng chứa chúng.
- **Kết quả mong đợi**: Cả 2 cột nút giọng văn nằm gọn bên trong padding của `.controls-card` ở `390px` mà không tràn viền.
- **Tác động**: Vỡ bố cục trực quan ngay tại vùng thao tác đầu tiên trên màn hình điện thoại.
- **Bằng chứng đã làm sạch**: Đo `boundingBox()` trực tiếp (`voiceCardBox.width = 332.39px`, nút cột phải vượt biên phải ~20px) + ảnh chụp màn hình `390x844`.

### BUG-003: Văn bản chứa ký tự ẩn Zero-Width, nguồn mơ hồ, clickbait YMYL và nhồi từ khóa vẫn hiện nhãn xanh "Nguy cơ bị báo oan AI: 3%"

- **ID**: `BUG-003`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Production `https://viet-humanizer-studio.pages.dev/`, commit `3aafae7`, Chromium Desktop `1440x900`
- **Điều kiện tiên quyết**: Chọn từ khóa `Vinhomes Kỳ Hòa`.
- **Các bước tái hiện**:
  1. Dán đoạn 45 từ chứa `"Trong bối cảnh hiện nay"`, `"Theo các chuyên gia"`, `"chắc chắn sinh lời 100%"`, ký tự ẩn `\u200b` và lặp từ khóa `Vinhomes Kỳ Hòa` 5 lần.
  2. Bấm `Chấm điểm 5 trục`.
- **Kết quả thực tế**: Tổng điểm đỏ `40/100`, Google Hygiene báo `CẢNH BÁO`, nhưng nhãn `Nguy cơ bị báo oan AI` lại hiện màu xanh **`3% (mục tiêu ≤ 12%)`**.
- **Kết quả mong đợi**: Khi phát hiện ký tự ẩn Zero-Width / homoglyph, nguồn mơ hồ, clickbait YMYL hoặc nhồi từ khóa spam, chỉ số rủi ro báo oan/spam phải phản ánh mức cảnh báo tương ứng (không hiển thị xanh `3%`).
- **Tác động**: Gây hiểu nhầm nghiêm trọng cho biên tập viên khi nhìn nhãn xanh `3%` trên một bài viết vi phạm Google Hygiene & spam.
- **Bằng chứng đã làm sạch**: Kết quả quan sát trực tiếp tại TC-W03 (`Human Score 40/100`, `Axes 93/100/97/40/69`, `False-Flag 3%`, `Google Hygiene: CẢNH BÁO`).

### BUG-004: Thông báo nạp bài mẫu sai số từ (`~390 từ` thay vì `466 từ`) và thanh trạng thái nhấp nháy cảnh báo "Chưa cấu hình API Key" khi F5

- **ID**: `BUG-004`
- **Mức độ**: `P3`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Production `https://viet-humanizer-studio.pages.dev/`, commit `3aafae7`, Chromium Desktop `1440x900`
- **Điều kiện tiên quyết**: Tải lại trang (`F5`) và bấm `Dùng bài mẫu BĐS`.
- **Các bước tái hiện**:
  1. Nhấn `F5` tải lại trang, quan sát chip trạng thái góc trên phải trong 500ms đầu.
  2. Bấm nút `Dùng bài mẫu BĐS` và đối chiếu số từ trên toast với bộ đếm góc phải khung nhập.
- **Kết quả thực tế**: Chip trạng thái nhấp nháy chấm vàng `"Chưa cấu hình API Key"` trước khi `/api/status` hoàn tất rồi mới chuyển xanh `US Relay · gemini-4-hydrogen`; toast báo `~390 từ` trong khi bộ đếm thật là `466 từ`.
- **Kết quả mong đợi**: Khi đang tải `/api/status`, chip hiển thị trạng thái trung tính `"Đang kiểm tra kết nối..."`; toast lấy đúng số từ thực tế của bài mẫu (`466 từ`).
- **Tác động**: Tạo cảm giác lỗi ảo khi F5 và sai lệch số liệu hiển thị.
- **Bằng chứng đã làm sạch**: Quan sát trực tiếp tại TC-W01 và TC-W02.

## 3. Nghi vấn (Suspected / Needs Triage)

- Trên mobile `390x844`, toast nổi ở góc dưới phải tạm che nút `Humanize 0% AI` trong 2.4 giây; nên cân nhắc đẩy toast lên hoặc gọn lại ở màn hình nhỏ.
- Truy cập route không tồn tại (`/non-existent-route-qa`) trả HTTP `200` SPA fallback (hành vi mặc định của Cloudflare Pages SPA).

## 4. Ca chưa chạy / Khoảng trống (Not Run / Gaps)

- Chưa gọi trực tiếp `navigator.serviceWorker.getRegistrations()` và `scrollWidth` qua JS evaluation do giới hạn sandbox trình duyệt (đã xác minh gián tiếp qua danh sách 19 network request và `boundingBox()`).
- Chưa chạy ca bấm nút `Copy` trên bản viết AI mới ở Round 1 (sẽ kiểm thử ở Round 2 cùng luồng Humanize 5 pha).
- Chưa kiểm tra trên thiết bị di động thật (iOS Safari / Android Chrome) và Firefox Desktop.

## 5. Cải tiến đề xuất (Improvements)

- Rút gọn mô tả phụ `.v-tag` hoặc cho phép xuống 2 dòng gọn trên desktop để không bị cắt dấu `...`.
- Bổ sung nút xóa nhanh (`×`) trong ô từ khóa SEO nếu giữ thiết kế `Xóa trắng` chỉ xóa khung bài viết.

## 6. Bàn giao bước tiếp theo

- **Chuyển cho**: `Planner`
- **Danh sách lỗi bàn giao**: `BUG-001`, `BUG-002`, `BUG-003`, `BUG-004` (`OPEN`)
- **Điều kiện tiếp tục**: Đã có đầy đủ repo web cục bộ để Planner phân tích nguyên nhân gốc và bàn giao Code.
