# Danh Sách Lỗi — app-test-loop

| ID | Tiêu đề | Mức độ | Trạng thái | Cấu hình | Cập nhật gần nhất | Bằng chứng |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| BUG-001 | `render_scorecard.py` không thoát `</script>` trong khối JS và in log cũ `v3.0` | P1 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-002 | `analyze_human_score.py` phạt oan tệp Windows UTF-8 BOM thành `Google SEO Hygiene FAIL` (`40/100`) | P1 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-003 | `analyze_human_score.py` báo `false_flag_risk_pct = 3%` trên mẫu spam (nguồn mơ hồ, clickbait YMYL, nhồi từ khóa) | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-004 | Bộ cài 1 chạm & hướng dẫn còn nhãn `v3.0.0`/`4 trục`, nuốt lỗi `py_compile` sớm, sót `__pycache__` và lỗi nhập `Y ` khi gỡ | P2 | VERIFIED | Windows NT 10.0 Physical (`antigravity-plugin/`, `0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-005 | `analyze_human_score.py` chấm điểm cao ảo `86–89/100` (`ff=0%`) cho văn bản 0 từ văn xuôi | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`16d04b5`) | 2026-12-16 (round-002-retest) | [round-002-retest.md](./round-002-retest.md) |
| BUG-006 | `perturb_humanizer.py` thiếu `utf-8-sig`, từ chối preset `--intensity` và chứa danh từ đệm `"khả năng"` | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`16d04b5`) | 2026-12-16 (round-002-retest) | [round-002-retest.md](./round-002-retest.md) |

## Lịch sử chuyển trạng thái

- **BUG-001**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-002**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-003**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-004**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-005**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-006**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
