# Báo Cáo Retest (Tester) — website-test-loop (`round-004`)

- **URL & Bản build xác minh**: `https://viet-humanizer-studio.pages.dev/` (HTTP `200`, bypass cache), commit `247e195` (`v4.2.0`).
- **Cấu hình đã xác minh**: Chromium Webview Desktop `1440x900` & Mobile `390x844` (**Mô phỏng viewport**).
- **Thời điểm xác minh**: `2026-12-16 23:39 +07:00`

## Kết quả xác minh từng lỗi

| ID | Trạng thái | Bằng chứng thực tế sau bản sửa (`247e195`) |
| :--- | :--- | :--- |
| **BUG-014** | **VERIFIED** | Văn bản chèn 4 ký tự ẩn `\u200b`/`\u00ad` đếm chính xác **`22 từ`** (không phải `26 từ`), báo **`100%` Tỷ lệ đạo văn** (`Nguyên văn: 100%`, `Độc bản: 0%`). |
| **BUG-015** | **VERIFIED** | Chuyển `#plagiarism` → `#humanizer` → `#plagiarism`: `goBack()` quay về đúng `#humanizer` (`aria-selected="true"`), `goForward()` quay lại `#plagiarism` (`aria-selected="true"`), không văng khỏi trang. |
| **BUG-016** | **VERIFIED** | Trên Mobile `390x844` với chuỗi 62 ký tự liền và URL 113 ký tự: `html`/`body` width `375.2px <= 390px`, **`overflowCount = 0 / 244`** phần tử hiển thị; `.cg-sent` (`right=317.35px`), `.plag-src-card` (`right=336.4px`), `.plag-pct-pill` (`right=322.6px`) và nút `"Copy nguồn"` (`right=312.0px`) đều gọn trong khung nhìn. |
| **BUG-017** | **VERIFIED** | `.plag-src-card` có đầy đủ `role="button"`, `tabindex="0"`, `aria-pressed`; nhấn `Tab` focus được và `Enter`/`Space` bật/tắt `.cg-src-focus`; sau khi Exclude `site-b.vn` ở Direct Compare, cả header (`Đã đối chiếu 1 nguồn`) và `Động cơ quét` (`Đối chiếu trực tiếp 1 nguồn cục bộ`) đều cập nhật khớp nhau. |

## Tổng kết hồi quy
- **Console errors suốt phiên**: **`0`**.
- **Tổng kết `website-test-loop`**: **`17/17` lỗi lũy kế `VERIFIED`, `0` lỗi mở** (riêng 2 vòng QA cho Check Đạo Văn v4.2: **`10/10` lỗi `BUG-008`..`BUG-017` `VERIFIED`**).
