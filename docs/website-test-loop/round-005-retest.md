# Báo Cáo Retest — Vòng `round-005` (`website-test-loop`)

- **Môi trường / URL / Build**:
  - URL xác minh: `https://viethumanizer.io.vn/` (hard reload / bypass cache)
  - Build: Commit `597f65a` (Viet Humanizer Studio v6.0.0)
  - Thời điểm xác minh: `2026-12-17 13:53 +07:00`
  - Cấu hình: Chromium Webview Desktop `1440x900` & Mobile `390x844` (**Mô phỏng viewport**)
  - **Console Errors**: `0` | **Network Errors (>= 400 không mong đợi)**: `0`

## Kết quả xác minh từng lỗi (`4/4 VERIFIED`)

- **BUG-018 — `VERIFIED`**: Mở `AuthModal` ngay sau toast (`Dùng bài mẫu BĐS` → `Chấm điểm 5 trục` → `Humanize 0% AI`) rồi nhấn `Escape` 1 lần duy nhất → modal đóng ngay lập tức (`dialogCountAfterEsc = 0`); các modal `PricingModal`, `AccountModal`, `BrandVoiceModal` đều đóng dứt khoát bằng `Escape`.
- **BUG-019 — `VERIFIED`**: Trên Mobile `390x844`, thẻ `.brand-item` (`299.2px`) trong `BrandVoiceModal` (và 6 dòng trong `AccountModal` Admin tab) xếp dọc chuẩn xác: cột văn bản trải đủ `269.6px` không bị bóp 1–2 từ/dòng, nhóm nút xếp gọn phía dưới, `scrollWidth = 375.2px <= 390px` (`0` tràn ngang).
- **BUG-020 — `VERIFIED`**:
  - Văn bản chứa 3 từ cấm Brand Voice bị phạt rõ rệt: `humanScore = 66` (`<= 84`) và `falseFlagRiskPct = 39%` (`>= 22%`, không còn nhãn xanh `12%`).
  - Xuất Word `.docx` tải về đúng đuôi `-v6.docx` (`du-an-nay-cam-ket-sinh-loi-20-moi-nam-va-dang-la-v6.docx`, `11.341 bytes`).
  - Nhập trùng `qa_brand_voice_import.json` 2 lần liên tiếp giữ nguyên số lượng `1/50` (khử trùng lặp theo tên thành công).
- **BUG-021 — `VERIFIED`**: `input[type="file"][accept*=".docx"]` đầu tiên trong DOM mang đúng `id="humanizer-doc-upload"` (khớp thứ tự tab `#humanizer` → `#plagiarism` → `#serp`); sau khi đăng xuất nút `Xem bảng giá` trong `.saas-user-strip` hiển thị chữ tối sắc nét trên nền trắng, không nháy trắng.
