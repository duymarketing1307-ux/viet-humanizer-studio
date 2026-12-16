# Báo Cáo Tester — round-002

- **Vai trò**: Tester
- **Vòng**: `round-002`
- **Thời điểm**: `2026-12-16 21:00 +07:00`
- **Nguồn / Build**: Plugin `viet-humanizer` v4.0.0 & `antigravity-plugin/` tại commit `0a09aa0`
- **Môi trường thực tế**: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, sandbox cô lập.

## 1. Phạm vi và các ca đã chạy

| Mã ca | Nhóm kiểm thử | Mô tả ngắn | Kết quả | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| TC-A08 | CLI `perturb_humanizer.py` | Chạy thực tế `--intensity medium`, kiểm tra UTF-8 BOM, bảo toàn H1/từ khóa/số liệu và từ điển | FAIL | Mở lỗi `BUG-006` (`--intensity medium` thoát lỗi `2`, đọc file bằng `utf-8` lỗi BOM ở H1, có từ đệm `"khả năng"` trong từ điển thay thế) |
| TC-A09 | CLI `analyze_human_score.py` stress | Bài chỉ có Heading, bài chỉ có dấu câu/emoji, từ khóa regex `C++, 200m2 (Q.10)`, bài dài ~2.132 từ | FAIL | Bài 2.132 từ chạy nhanh (`655ms`); mở lỗi `BUG-005` (bài `0` từ văn xuôi lại chấm `86–89/100`, `ff=0%`) |
| TC-A10 | CLI `render_scorecard.py` XSS critic | Truyền `--critic-verdict 'PASS <script>x</script>'` không có `--before` | PASS | Thoát HTML an toàn (`&lt;script&gt;`), exit `0` |
| TC-A11 | Installer error handling | Chạy `CAI_DAT_WINDOWS.bat --silent` khi thiếu `viet-humanizer\plugin.json` | PASS | Báo lỗi rõ và thoát đúng mã lỗi `1` |

## 2. Lỗi xác nhận (Confirmed Bugs)

### BUG-005: `analyze_human_score.py` chấm điểm cao ảo `86–89/100` (`false_flag_risk_pct = 0%`) cho văn bản 0 từ văn xuôi (chỉ tiêu đề hoặc chỉ dấu câu/emoji)

- **ID**: `BUG-005`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / Build**: Windows NT 10.0 Physical, Python 3.14.7, commit `0a09aa0`
- **Các bước tái hiện**:
  1. Tạo file chứa `# Tiêu đề 1\n## Tiêu đề 2` hoặc `... !!! ??? --- 🔥🏠`.
  2. Chạy `analyze_human_score.py --input ... --keywords "C++, 200m2 (Q.10)"`.
- **Kết quả thực tế**: `words=0, sents=0`, nhưng `human_score = 86..89`, `false_flag_risk_pct = 0%`.
- **Kết quả mong đợi**: Khi `total_words < 10` hoặc `sentence_count == 0`, đánh `overall_status = FAIL`, `human_score = 0`, `false_flag_risk_pct = 50` (chưa đủ dữ liệu văn xuôi) và xuất danh sách `missing_keywords` trong `seo_ai_search`.
- **Bằng chứng đã làm sạch**: TC-A09 (`Headings-only: score=86, ff=0, words=0`; `Punct-only: score=89, ff=0, words=0`).

### BUG-006: `perturb_humanizer.py` đọc tệp thiếu hỗ trợ Windows UTF-8 BOM (`utf-8-sig`), từ chối preset `--intensity` dạng chữ và còn chứa danh từ đệm `"khả năng"`

- **ID**: `BUG-006`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / Build**: Windows NT 10.0 Physical, Python 3.14.7, commit `0a09aa0`
- **Các bước tái hiện**:
  1. Chạy `perturb_humanizer.py --input sample.md --output out.md --intensity medium --seed 42`.
  2. Kiểm tra mã nguồn dòng 73 (`"khả năng"`) và dòng 185 (`encoding="utf-8"`).
- **Kết quả thực tế**: Thoát lỗi `exit=2` với `--intensity medium`; đọc bằng `encoding="utf-8"` làm gãy regex bảo vệ `# H1` khi file có UTF-8 BOM của Windows Notepad; từ điển thay thế còn có `"khả năng"` (danh từ đệm bị phạt ở `analyze_human_score.py`).
- **Kết quả mong đợi**: Hỗ trợ cả số thực (`0.5..1.5`) lẫn preset (`low`/`medium`/`high`), đọc tệp bằng `utf-8-sig`, loại bỏ `"khả năng"` khỏi `LEXICAL_SHIFTS`, và giữ 100% H1/từ khóa/số liệu.
- **Bằng chứng đã làm sạch**: TC-A08 (`Perturb exit1=2`) và đọc mã `perturb_humanizer.py:73, 176, 185`.

## 3. Bàn giao bước tiếp theo

- **Chuyển cho**: `Planner`
- **Danh sách lỗi bàn giao**: `BUG-005`, `BUG-006` (`OPEN`)
