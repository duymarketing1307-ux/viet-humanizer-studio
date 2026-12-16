# Danh Sách Lỗi — website-test-loop

| ID | Tiêu đề | Mức độ | Trạng thái | Cấu hình | Cập nhật gần nhất | Bằng chứng |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| BUG-001 | Modal "Cài đặt AI" thiếu ARIA dialog, không quản lý focus và không đóng được bằng phím `Escape` | P2 | PLANNED | Chromium Desktop `1440x900` (`https://viet-humanizer-studio.pages.dev/`, `3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-001](./round-001-tester.md#bug-001) |
| BUG-002 | Khối chọn giọng văn 2 cột (Voice Profile) tràn ~20px khỏi thẻ chứa trên Mobile `390x844` | P2 | PLANNED | Chromium Mobile `390x844` (Mô phỏng viewport, `3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-002](./round-001-tester.md#bug-002) |
| BUG-003 | Văn bản chứa ký tự ẩn Zero-Width, nguồn mơ hồ, clickbait YMYL và nhồi từ khóa vẫn hiện nhãn xanh "Nguy cơ bị báo oan AI: 3%" | P2 | PLANNED | Chromium Desktop `1440x900` (`3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-003](./round-001-tester.md#bug-003) |
| BUG-004 | Toast nạp bài mẫu sai số từ (`~390 từ` vs `466 từ`) và chip trạng thái nhấp nháy "Chưa cấu hình API Key" khi F5 | P3 | PLANNED | Chromium Desktop `1440x900` (`3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-004](./round-001-tester.md#bug-004) |

## Lịch sử chuyển trạng thái

- **BUG-001**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện trên production `3aafae7` (Desktop `1440x900`).
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh nguyên nhân tại `src/App.tsx:856-864`, lập kế hoạch sửa.
- **BUG-002**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện trên Mobile `390x844` (mô phỏng viewport).
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh thiếu `min-width: 0` tại `src/styles.css:153-226`.
- **BUG-003**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện với mẫu 45 từ chứa `\u200b` + YMYL hype + nguồn mơ hồ + nhồi từ khóa.
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh thiếu trọng số spam/hygiene trong `falseFlagRaw` tại `src/engine/analyzer.ts:571-583`.
- **BUG-004**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện khi F5 và bấm `Dùng bài mẫu BĐS`.
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh tại `src/App.tsx:164, 260-267`.
