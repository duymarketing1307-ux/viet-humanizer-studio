# Báo Cáo Retest (Tester) — website-test-loop (`round-003`)

- **URL & Bản build xác minh**: `https://viet-humanizer-studio.pages.dev/` (HTTP `200`, bypass cache), commit `826aca2` (`v4.2.0`).
- **Cấu hình đã xác minh**: Chromium Webview Desktop `1440x900` & Mobile `390x844` (**Mô phỏng viewport**).
- **Thời điểm xác minh**: `2026-12-16 23:22 +07:00`

## Kết quả xác minh từng lỗi

| ID | Trạng thái | Bằng chứng thực tế sau bản sửa (`826aca2`) |
| :--- | :--- | :--- |
| **BUG-008** | **VERIFIED** | Chuyển tab `Check Đạo Văn → Khử AI → Check Đạo Văn` giữ nguyên 100% báo cáo ColorGrade™ (`50%`), `111 từ` và chế độ So sánh Nguồn Trực Tiếp; URL cập nhật `#plagiarism` / `#humanizer` và F5 tại `#plagiarism` mở lại đúng tab Check Đạo Văn. |
| **BUG-009** | **VERIFIED** | Lấy bài Wikipedia TP.HCM trả `HTTP 200` (`34.000` ký tự), bấm `"Check Đạo Văn (Quét Web)"` trả `HTTP 200` (`2%` trùng / `98%` độc bản, `6.698 từ`, không còn `HTTP 413`). Thử `.svg` trả `HTTP 422` (`Không hỗ trợ định dạng nội dung (image/svg+xml)`). |
| **BUG-010** | **VERIFIED** | Ở cả `Standard` và `Relaxed` trên bài mẫu: `overall = 50%`, `unique = 50%`, `exact = 36%`, `paraphrase = 14.2%` (`36% + 14.2% = 50.2% ≈ 50%`; `50% + 50% = 100%`). |
| **BUG-011** | **VERIFIED** | `0` input/textarea mồ côi trên cả tab Check Đạo Văn (Web + Direct Compare 2 nguồn) và Humanizer; `100%` câu ColorGrade™ có `aria-pressed`. |
| **BUG-012** | **VERIFIED** | Toast hiển thị `6698 từ` khớp tuyệt đối pill góc phải editor `6698 từ`. |
| **BUG-013** | **VERIFIED** | `.mode-switch-btn` chỉ dùng `transition: box-shadow .15s ease` (không nháy trắng); `warningNote` trọn câu tiếng Việt; nút `"Check Đạo Văn"` trên bản nháp Humanizer chuyển đủ `466 từ` sang `#plagiarism`; Mobile `390x844` có `.compare-src-list` `overflow-y: visible`, `0` tràn ngang (`0` Console errors). |
