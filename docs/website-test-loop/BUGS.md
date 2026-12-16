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
| BUG-008 | Chuyển tab chính làm mất sạch toàn bộ dữ liệu đang làm ở tab "Check Đạo Văn" (và F5 không giữ tab) | P1 | READY_FOR_RETEST | Chromium Desktop `1440x900` (`round-003-code`) | 2026-12-16 (round-003-code) | [round-003-code.md](./round-003-code.md) |
| BUG-009 | Lệch giới hạn ký tự `45.000` (`/api/fetch-url`) vs `36.000` (`/api/plagiarism`) gây lỗi `HTTP 413` khi quét bài vừa lấy từ URL | P1 | READY_FOR_RETEST | Chromium Desktop `1440x900` (`round-003-code`) | 2026-12-16 (round-003-code) | [round-003-code.md](./round-003-code.md) |
| BUG-010 | Tổng `% Độc bản + Nguyên văn + Paraphrase` vượt `100%` (`104.9%`) và `0`-prose có thể báo `100% Độc bản` | P2 | READY_FOR_RETEST | Chromium Desktop `1440x900` (`round-003-code`) | 2026-12-16 (round-003-code) | [round-003-code.md](./round-003-code.md) |
| BUG-011 | Textarea chính và toàn bộ ô nhập nguồn đối chiếu trong tab Check Đạo Văn thiếu `id`/`<label>`/`aria-label` | P2 | READY_FOR_RETEST | Chromium Desktop `1440x900` (`round-003-code`) | 2026-12-16 (round-003-code) | [round-003-code.md](./round-003-code.md) |
| BUG-012 | Bộ đếm từ trên Toast sau khi Lấy bài (`9.468 từ`) không khớp badge editor (`9.065 từ`) | P3 | READY_FOR_RETEST | Chromium Desktop `1440x900` (`round-003-code`) | 2026-12-16 (round-003-code) | [round-003-code.md](./round-003-code.md) |
| BUG-013 | Nút tab mất `.active` nháy trắng-trên-trắng, `warningNote` cắt cụt giữa câu tiếng Anh và Mobile cuộn lồng khung nguồn | P3 | READY_FOR_RETEST | Chromium `1440x900` & Mobile `390x844` (`round-003-code`) | 2026-12-16 (round-003-code) | [round-003-code.md](./round-003-code.md) |

## Lịch sử chuyển trạng thái

- **BUG-001**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-002**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-003**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-004**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-005**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-006**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-007**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-008**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner).
- **BUG-009**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner).
- **BUG-010**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner).
- **BUG-011**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner).
- **BUG-012**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner).
- **BUG-013**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner).
