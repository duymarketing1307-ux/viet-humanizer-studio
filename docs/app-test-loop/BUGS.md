# Danh Sách Lỗi — app-test-loop

| ID | Tiêu đề | Mức độ | Trạng thái | Cấu hình | Cập nhật gần nhất | Bằng chứng |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| BUG-001 | `render_scorecard.py` không thoát `</script>` trong khối JS và in log cũ `v3.0` | P1 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-002 | `analyze_human_score.py` phạt oan tệp Windows UTF-8 BOM thành `Google SEO Hygiene FAIL` (`40/100`) | P1 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-003 | `analyze_human_score.py` báo `false_flag_risk_pct = 3%` trên mẫu spam (nguồn mơ hồ, clickbait YMYL, nhồi từ khóa) | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-004 | Bộ cài 1 chạm & hướng dẫn còn nhãn `v3.0.0`/`4 trục`, nuốt lỗi `py_compile` sớm, sót `__pycache__` và lỗi nhập `Y ` khi gỡ | P2 | VERIFIED | Windows NT 10.0 Physical (`antigravity-plugin/`, `0a09aa0`) | 2026-12-16 (round-001-retest) | [round-001-retest.md](./round-001-retest.md) |
| BUG-005 | `analyze_human_score.py` chấm điểm cao ảo `86–89/100` (`ff=0%`) cho văn bản 0 từ văn xuôi | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`16d04b5`) | 2026-12-16 (round-002-retest) | [round-002-retest.md](./round-002-retest.md) |
| BUG-006 | `perturb_humanizer.py` thiếu `utf-8-sig`, từ chối preset `--intensity` và chứa danh từ đệm `"khả năng"` | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`16d04b5`) | 2026-12-16 (round-002-retest) | [round-002-retest.md](./round-002-retest.md) |
| BUG-007 | `CAI_DAT_WINDOWS.bat` lỗi ký tự `&` chưa thoát khi `echo` và `GO_CAI_DAT_WINDOWS.bat` còn nhãn cũ `v4.0.0` | P2 | VERIFIED | Windows NT 10.0 Physical (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-008 | `check_plagiarism.py` chấm `100% Độc bản` ảo cho 0-prose và lệch công thức cộng `%` giữa `exact/paraphrase` với `overall` | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-009 | `check_plagiarism.py` nuốt lý do lỗi thật (`warnings`) khi toàn bộ nguồn `--compare` bị chặn SSRF hoặc không tìm thấy | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-010 | `check_plagiarism.py` thiếu kiểm tra SSRF trước mỗi bước HTTP redirect và chưa lọc MIME binary/`image/svg+xml` | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`826aca2`) | 2026-12-16 (round-003-retest) | [round-003-retest.md](./round-003-retest.md) |
| BUG-011 | `check_plagiarism.py` bị lách bằng ký tự ẩn Zero-Width (`\u200b`/`\u00ad`), tụt phát hiện từ `100%` xuống `54%` | P1 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`247e195`) | 2026-12-16 (round-004-retest) | [round-004-retest.md](./round-004-retest.md) |
| BUG-012 | `check_plagiarism.py` crash stack trace `UnicodeDecodeError` khi lỡ truyền tệp nhị phân vào `--input` hoặc `--compare` | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (`247e195`) | 2026-12-16 (round-004-retest) | [round-004-retest.md](./round-004-retest.md) |
| BUG-013 | `render_scorecard.py` crash `JSONDecodeError` khi đọc JSON UTF-8 BOM trên Windows và rò rỉ `\ufeff` vào HTML Scorecard | P1 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (v5.0.0) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-014 | HTML Scorecard gắn cứng nhãn xanh `"● Đạt chuẩn xuất bản 0% AI"` cho cả bài `FAIL`, thiếu responsive Mobile & fallback copy `file://` | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (v5.0.0) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-015 | `analyze_human_score.py` thiếu cờ `--brand-voice`/`--banned-words` như `plugin.json` công bố và `check_plagiarism.py` dùng `USER_AGENT` `.pages.dev` cũ | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (v5.0.0) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-016 | Không đồng nhất nhãn phiên bản (`v3.0`/`v4.0`/`v4.2`/`4 trục`) trên 9 tệp tài liệu & script của Plugin v5.0.0 | P3 | VERIFIED | Windows NT 10.0 Physical (v5.0.0) | 2026-12-17 (round-005-retest) | [round-005-retest.md](./round-005-retest.md) |
| BUG-017 | `analyze_human_score.py --brand-voice` không đọc được đúng cấu trúc Brand Voice JSON xuất từ Web App (`profiles` + `bannedPhrases`) | P1 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (v5.0.0) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |
| BUG-018 | Chrome Extension PenBot (`background.js` & `popup.js`) nối thẳng 3.500 ký tự tiếng Việt vào `?text=...` tạo URL > 9.600 byte (nguy cơ `HTTP 414`) | P1 | VERIFIED | Windows NT 10.0 Physical, Node.js (`chrome-extension/` v1.1.0) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |
| BUG-019 | Chrome Extension PenBot thiếu bộ icon PNG `16/48/128px` trong `manifest.json` và thiếu `HUONG_DAN_CAI_DAT.txt` trong gói ZIP | P2 | VERIFIED | Windows NT 10.0 Physical (`chrome-extension/` v1.1.0) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |
| BUG-020 | `perturb_humanizer.py` crash stack trace `UnicodeDecodeError` khi truyền tệp nhị phân (`.docx`/`.pdf`) | P2 | VERIFIED | Windows NT 10.0 Physical, Python 3.14.7 (v5.0.0) | 2026-12-17 (round-007-retest) | [round-007-retest.md](./round-007-retest.md) |

## Lịch sử chuyển trạng thái

- **BUG-001**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-002**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-003**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-004**: `OPEN` (round-001-tester) → `PLANNED` (round-001-planner) → `READY_FOR_RETEST` (round-001-code, `0a09aa0`) → `VERIFIED` (round-001-retest).
- **BUG-005**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-006**: `OPEN` (round-002-tester) → `PLANNED` (round-002-planner) → `READY_FOR_RETEST` (round-002-code, `16d04b5`) → `VERIFIED` (round-002-retest).
- **BUG-007**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-008**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-009**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-010**: `OPEN` (round-003-tester) → `PLANNED` (round-003-planner) → `READY_FOR_RETEST` (round-003-code, `826aca2`) → `VERIFIED` (round-003-retest).
- **BUG-011**: `OPEN` (round-004-tester) → `PLANNED` (round-004-planner) → `READY_FOR_RETEST` (round-004-code, `247e195`) → `VERIFIED` (round-004-retest).
- **BUG-012**: `OPEN` (round-004-tester) → `PLANNED` (round-004-planner) → `READY_FOR_RETEST` (round-004-code, `247e195`) → `VERIFIED` (round-004-retest).
- **BUG-013**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code) → `VERIFIED` (round-005-retest).
- **BUG-014**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code) → `VERIFIED` (round-005-retest).
- **BUG-015**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code) → `VERIFIED` (round-005-retest).
- **BUG-016**: `OPEN` (round-005-tester) → `PLANNED` (round-005-planner) → `READY_FOR_RETEST` (round-005-code) → `VERIFIED` (round-005-retest).
- **BUG-017**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code) → `VERIFIED` (round-007-retest).
- **BUG-018**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code) → `VERIFIED` (round-007-retest).
- **BUG-019**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code) → `VERIFIED` (round-007-retest).
- **BUG-020**: `OPEN` (round-007-tester) → `PLANNED` (round-007-planner) → `READY_FOR_RETEST` (round-007-code) → `VERIFIED` (round-007-retest).

## Vòng 009 · Ứng dụng web · 22/12/2026

Bảy lỗi của vòng kết hợp dùng ID website BUG-034 đến BUG-040. Tất cả đã VERIFIED. Xem [sổ lỗi dùng chung](../website-test-loop/BUGS.md) và [kết quả từng lỗi](../website-test-loop/round-012-retest.md).

## Vòng 010 · Ứng dụng web · 22–23/12/2026

Dùng chung ID BUG-041 đến BUG-046 cho lỗi mở Studio, phục hồi khi gián đoạn, bố cục di động, lưu ảnh và xuất WebP. [Sổ lỗi website](../website-test-loop/BUGS.md) · [Kết quả theo trình duyệt](round-010-retest.md).
