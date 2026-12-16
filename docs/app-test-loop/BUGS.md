# Danh Sách Lỗi — app-test-loop

| ID | Tiêu đề | Mức độ | Trạng thái | Cấu hình | Cập nhật gần nhất | Bằng chứng |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| BUG-001 | `render_scorecard.py` không thoát `</script>` trong khối JS và in log cũ `v3.0` | P1 | PLANNED | Windows NT 10.0 Physical, Python 3.14.7 (`3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-001](./round-001-tester.md#bug-001) |
| BUG-002 | `analyze_human_score.py` phạt oan tệp Windows UTF-8 BOM thành `Google SEO Hygiene FAIL` (`40/100`) | P1 | PLANNED | Windows NT 10.0 Physical, Python 3.14.7 (`3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-002](./round-001-tester.md#bug-002) |
| BUG-003 | `analyze_human_score.py` báo `false_flag_risk_pct = 3%` trên mẫu spam (nguồn mơ hồ, clickbait YMYL, nhồi từ khóa) | P2 | PLANNED | Windows NT 10.0 Physical, Python 3.14.7 (`3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-003](./round-001-tester.md#bug-003) |
| BUG-004 | Bộ cài 1 chạm & hướng dẫn còn nhãn `v3.0.0`/`4 trục`, nuốt lỗi `py_compile` sớm, sót `__pycache__` và lỗi nhập `Y ` khi gỡ | P2 | PLANNED | Windows NT 10.0 Physical (`antigravity-plugin/`, `3aafae7`) | 2026-12-16 (round-001-planner) | [round-001-tester.md#bug-004](./round-001-tester.md#bug-004) |

## Lịch sử chuyển trạng thái

- **BUG-001**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện tại TC-A06 (`raw_script_breakout_in_js=True`).
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh nguyên nhân tại `render_scorecard.py:135, 148, 480`.
- **BUG-002**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện tại TC-A04c (`hygiene_passed=False, score=40`).
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh tại `analyze_human_score.py:739-740`.
- **BUG-003**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện tại TC-A04d (`ff=3%` trên mẫu spam).
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh tại `analyze_human_score.py:567-576`.
- **BUG-004**:
  - `2026-12-16` — `OPEN` (round-001-tester): Tái hiện tại TC-A01..TC-A03.
  - `2026-12-16` — `PLANNED` (round-001-planner): Đã xác minh trên cả 4 tệp trong `antigravity-plugin/`.
