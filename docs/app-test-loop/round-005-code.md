# Báo Cáo Code — app-test-loop (Vòng `round-005`)

- **Vai trò**: `Code`
- **Vòng**: `round-005`
- **Các lỗi đã xử lý (`PLANNED` → `READY_FOR_RETEST`)**: `BUG-013`, `BUG-014`, `BUG-015`, `BUG-016`
- **Tệp thay đổi**:
  - `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/render_scorecard.py`: đổi sang `encoding="utf-8-sig"` cho `--before`/`--after`/`--text` kèm xử lý lỗi JSON sạch (`rc=2`), thay nhãn cứng thành huy hiệu động theo `overall_status`/`human_score`/`false_flag_risk_pct`, bổ sung responsive Mobile (`@media (max-width: 600px)`, `min-width: 0`) & bảng màu Niotech v5.0, bổ sung fallback `document.execCommand('copy')` cho chế độ mở tệp `file://`, thống nhất nhãn `v5.0` & `5 trục`.
  - `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/analyze_human_score.py`: bổ sung tham số `--brand-voice <json>` (hỗ trợ cả 1 object lẫn mảng xuất từ `https://viethumanizer.io.vn`, chuẩn hóa NFC, xử lý JSON lỗi sạch `rc=2`) và `--banned-words <csv>`, gắn `brand_voice` vào kết quả JSON, trừ điểm Trust/False-Flag & chặn `PASS` khi vi phạm từ cấm công ty, đồng bộ toàn bộ nhãn `v5.0`.
  - `antigravity-plugin/viet-humanizer/skills/viet-humanizer/scripts/check_plagiarism.py`: cập nhật `USER_AGENT` sang `VietHumanizerBot/5.0 (+https://viethumanizer.io.vn)` và `--version` sang `5.0.0`.
  - Đồng bộ nhãn `v5.0` & tên miền `https://viethumanizer.io.vn` trên 6 tệp tài liệu (`README.md`, `SKILL.md`, `rules/viet-humanizer-director.md`, `agents/ai-critic.md`, `agents/humanizer-editor.md`, `references/google_eeat_ai_seo_guide.md`).
  - Đồng bộ bản cài cục bộ `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer` và đóng gói lại `viet-humanizer-v5.0.0-team-kit.zip` (`79.557` bytes, `18` tệp).
- **Kiểm tra kỹ thuật**: `ast.parse` cả 4 script Python đạt `100%`; `sync_plugin_v5.py` xác nhận đồng bộ 3 nơi không sai lệch.
- **Phạm vi Retest & Hồi quy**: Kiểm chứng lại `BUG-013`..`BUG-016` trên Windows NT 10.0 Physical (`Python 3.14.7`), hồi quy XSS `</script>`, Zero-Width + NFD đạo văn, JSON hỏng và cài đặt/nâng cấp/gỡ cài đặt sandbox.
