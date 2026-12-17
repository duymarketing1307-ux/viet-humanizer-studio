# Danh Sách Lỗi — website-test-loop

| ID | Tiêu đề | Mức độ | Trạng thái | Cấu hình | Cập nhật gần nhất | Bằng chứng |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| BUG-001 | Modal "Cài đặt AI" thiếu ARIA dialog, không quản lý focus và không đóng được bằng phím `Escape` | P2 | VERIFIED | Chromium Desktop `1440x900` (commit `0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md#bug-001---verified](./round-001-retest.md) |
| BUG-002 | Khối chọn giọng văn 2 cột (Voice Profile) tràn ~20px khỏi thẻ chứa trên Mobile `390x844` | P2 | VERIFIED | Chromium Mobile `390x844` (Mô phỏng viewport, `0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md#bug-002---verified](./round-001-retest.md) |
| BUG-003 | Văn bản chứa ký tự ẩn Zero-Width, nguồn mơ hồ, clickbait YMYL và nhồi từ khóa vẫn hiện nhãn xanh "Nguy cơ bị báo oan AI: 3%" | P2 | VERIFIED | Chromium Desktop `1440x900` (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md#bug-003---verified](./round-001-retest.md) |
| BUG-004 | Toast nạp bài mẫu sai số từ (`~390 từ` vs `466 từ`) và chip trạng thái nhấp nháy "Chưa cấu hình API Key" khi F5 | P3 | VERIFIED | Chromium Desktop `1440x900` (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md#bug-004---verified](./round-001-retest.md) |
| BUG-005 | Văn bản 0 câu văn xuôi nhận điểm cao ảo `86–89/100` (`Báo oan 0%`) và thiếu từ khóa SEO vẫn hiện nhãn xanh | P2 | VERIFIED | Chromium Desktop `1440x900` (`16d04b5`) | 2026-12-16 (round-002-retest) | [round-002-retest.md#bug-005---verified](./round-002-retest.md) |
| BUG-006 | Biểu đồ độ dài câu (`.chart-bars`) của bài viết dài (`>= 46` câu) kéo giãn `.panel` gây tràn ngang | P2 | VERIFIED | Chromium Desktop `1440x900` (`16d04b5`) | 2026-12-16 (round-002-retest) | [round-002-retest.md#bug-006---verified](./round-002-retest.md) |
| BUG-007 | Modal "Cài đặt AI" thiếu focus trap cho phím `Tab` và có 3 nhãn `<label>` chưa gắn `for`/`id` | P2 | VERIFIED | Chromium Desktop `1440x900` (`16d04b5`) | 2026-12-16 (round-002-retest) | [round-002-retest.md#bug-007---verified](./round-002-retest.md) |
| BUG-008 | Chuyển tab chính làm mất sạch toàn bộ dữ liệu đang làm ở tab "Check Đạo Văn" (và F5 không giữ tab) | P1 | VERIFIED | Chromium Desktop `1440x900` (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-009 | Lệch giới hạn ký tự `45.000` (`/api/fetch-url`) vs `36.000` (`/api/plagiarism`) gây lỗi `HTTP 413` khi quét bài vừa lấy từ URL | P1 | VERIFIED | Chromium Desktop `1440x900` (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-010 | Tổng `% Độc bản + Nguyên văn + Paraphrase` vượt `100%` (`104.9%`) và `0`-prose có thể báo `100% Độc bản` | P2 | VERIFIED | Chromium Desktop `1440x900` (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-011 | Textarea chính và toàn bộ ô nhập nguồn đối chiếu trong tab Check Đạo Văn thiếu `id`/`<label>`/`aria-label` | P2 | VERIFIED | Chromium Desktop `1440x900` (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-012 | Bộ đếm từ trên Toast sau khi Lấy bài (`9.468 từ`) không khớp badge editor (`9.065 từ`) | P3 | VERIFIED | Chromium Desktop `1440x900` (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-013 | Nút tab mất `.active` nháy trắng-trên-trắng, `warningNote` cắt cụt giữa câu tiếng Anh và Mobile cuộn lồng khung nguồn | P3 | VERIFIED | Chromium `1440x900` & Mobile `390x844` (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-014 | Lách đạo văn & đếm sai từ bằng ký tự ẩn Zero-Width (`\u200b`/`\u00ad`) làm tụt tỷ lệ phát hiện từ `100%` xuống `54%` | P1 | VERIFIED | Chromium Desktop `1440x900` (`247e195`) | 2026-12-16 (round-004-retest) | [round-004-retest.md](./round-004-retest.md) |
| BUG-015 | Hỏng nút Back/Forward trình duyệt khi chuyển giữa `#humanizer` ↔ `#plagiarism` do dùng `replaceState` | P2 | VERIFIED | Chromium Desktop `1440x900` (`247e195`) | 2026-12-16 (round-004-retest) | [round-004-retest.md](./round-004-retest.md) |
| BUG-016 | Tràn ngang nội bộ trên Mobile `390x844` (`overflowCount = 7`) khi bài viết/URL chứa chuỗi siêu dài không dấu cách | P2 | VERIFIED | Chromium Mobile `390x844` (`247e195`) | 2026-12-16 (round-004-retest) | [round-004-retest.md](./round-004-retest.md) |
| BUG-017 | Thẻ nguồn `.plag-src-card` không chọn được bằng bàn phím (`Tab`+`Enter`) và dòng `Động cơ quét` chưa trừ nguồn bị Exclude | P2 | VERIFIED | Chromium Desktop `1440x900` (`247e195`) | 2026-12-16 (round-004-retest) | [round-004-retest.md](./round-004-retest.md) |
| BUG-018 | Phím `Escape` đóng `AuthModal` không ổn định khi mở từ paywall `Humanize 0% AI` và chưa khôi phục focus khi đóng | P2 | VERIFIED | Chromium Desktop `1440x900` (`597f65a`) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-019 | Thẻ `.brand-item` trong `BrandVoiceModal` bị bóp cột chữ còn 1–2 chữ/dòng trên Mobile `390x844` | P2 | VERIFIED | Chromium Mobile `390x844` (Mô phỏng viewport, `597f65a`) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-020 | Vi phạm từ cấm Brand Voice vẫn hiện nhãn xanh `Báo oan 12%`, file Word xuất còn ghi `-v5.docx` và nhập trùng JSON tạo bản sao | P2 | VERIFIED | Chromium Desktop `1440x900` (`597f65a`) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-021 | Tab ẩn `#plagiarism` đứng trước `#humanizer` trong DOM (thiếu `id` riêng cho input upload) và nút `.saas-user-strip` nháy trắng sau đăng xuất | P3 | VERIFIED | Chromium Desktop `1440x900` (`597f65a`) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-022 | Nhãn ưu đãi `.niotech-badge` bị cắt mất phần đầu `"Mới!"` ở mép trên `.hero` trên Mobile iPhone `390x844` & Android `360x800` | P1 | VERIFIED | Chromium Mobile `390x844` & `360x800` (Mô phỏng, `f4aebf7`) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |
| BUG-023 | Thanh `.topbar` trên Mobile phình cao `175–192px` thành 3 hàng rời rạc, lệch khoảng trống lớn, cắt dấu `…` nút Brand & còn nhãn `Admin · v6.1` | P2 | VERIFIED | Chromium Mobile `390x844` & `360x800` (Mô phỏng, `f4aebf7`) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |
| BUG-024 | Vùng chạm `< 36px` trên Mobile, thanh 3 tab rớt lệch `2+1`, khung `.saas-user-strip` & toggle `PricingModal` vỡ 2 dòng ở `360px` | P2 | VERIFIED | Chromium Mobile `390x844` & `360x800` (Mô phỏng, `f4aebf7`) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |
| BUG-025 | Nhóm 2 nút hành động chính (`.action-group`) bị ép xuống 2 hàng trên Android `360x800` và ô checkbox lọc URL nhỏ (`13px`) | P3 | VERIFIED | Chromium Mobile `360x800` (Mô phỏng, `f4aebf7`) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |
| BUG-026 | Khối `.hero` dùng `overflow: hidden` bị cuộn ngầm nội bộ (`scrollTop > 0`) trên Desktop `1440x900`, cắt nhẹ viền trên `.niotech-badge` và `.niotech-star` | P2 | VERIFIED | Chromium Desktop `1440x900` & Mobile `360x800` (`bf70435`) | 2026-12-17 (round-008-retest) | [round-008-retest.md](./round-008-retest.md) |

## Lịch sử chuyển trạng thái

- **BUG-001**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-002**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-003**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-004**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-005**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-006**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-007**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-008**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-009**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-010**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-011**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-012**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-013**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-014**: `OPEN` (round-004-tester) → `PLANNED` (round-004-planner) → `READY_FOR_RETEST` (round-004-code, `247e195`) → `VERIFIED` (round-004-retest).
- **BUG-015**: `OPEN` (round-004-tester) → `PLANNED` (round-004-planner) → `READY_FOR_RETEST` (round-004-code, `247e195`) → `VERIFIED` (round-004-retest).
- **BUG-016**: `OPEN` (round-004-tester) → `PLANNED` (round-004-planner) → `READY_FOR_RETEST` (round-004-code, `247e195`) → `VERIFIED` (round-004-retest).
- **BUG-017**: `OPEN` (round-004-tester) → `PLANNED` (round-004-planner) → `READY_FOR_RETEST` (round-004-code, `247e195`) → `VERIFIED` (round-004-retest).
- **BUG-018**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code, `597f65a`) → `VERIFIED` (round-005-retest).
- **BUG-019**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code, `597f65a`) → `VERIFIED` (round-005-retest).
- **BUG-020**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code, `597f65a`) → `VERIFIED` (round-005-retest).
- **BUG-021**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code, `597f65a`) → `VERIFIED` (round-005-retest).
- **BUG-022**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code, `f4aebf7`) → `VERIFIED` (round-007-retest).
- **BUG-023**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code, `f4aebf7`) → `VERIFIED` (round-007-retest).
- **BUG-024**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code, `f4aebf7`) → `VERIFIED` (round-007-retest).
- **BUG-025**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code, `f4aebf7`) → `VERIFIED` (round-007-retest).
- **BUG-026**: `OPEN` (round-008-tester) → `PLANNED` (round-008-planner) → `READY_FOR_RETEST` (round-008-code, `bf70435`) → `VERIFIED` (round-008-retest).
