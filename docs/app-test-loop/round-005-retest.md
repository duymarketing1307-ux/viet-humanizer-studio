# Báo Cáo Retest (Tester) — app-test-loop (Vòng `round-005`)

- **Vai trò**: `Tester (Retest)`
- **Vòng**: `round-005`
- **Môi trường / Build kiểm chứng**: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, `antigravity-plugin/` v5.0.0 + plugin cục bộ `C:\Users\[REDACTED]\.gemini\config\plugins\viet-humanizer` + `viet-humanizer-v5.0.0-team-kit.zip` (`79.557` bytes)
- **Thời điểm quan sát**: `2026-12-17 20:33 +07:00`

## Kết quả xác minh từng lỗi

### BUG-013 — `VERIFIED`
- **Bằng chứng thực tế**: Chạy `render_scorecard.py --before audit_bom.json --after audit_bom.json --text ai_bom.txt --out scorecard_fail.html` (cả 3 tệp đầu vào đều lưu với UTF-8 BOM) → `rc=0`, stdout `"Scorecard v5.0 written to: ..."`, `bom_leaked = false` (`0` ký tự `\ufeff` trong HTML), `raw_script_in_html = false` (hồi quy `BUG-001` thoát `</script>` an toàn).

### BUG-014 — `VERIFIED`
- **Bằng chứng thực tế**:
  - Với bài AI `FAIL`: `fail_no_green_badge = true` (KHÔNG hiển thị nhãn xanh `"Đạt chuẩn xuất bản 0% AI"`).
  - Với bài đạt chuẩn `PASS`: `pass_has_green_badge = true` (hiển thị nhãn xanh mint gradient `"✓ Đạt chuẩn xuất bản 0% AI"`).
  - HTML chứa đầy đủ `@media (max-width: 600px)`, fallback `document.execCommand('copy')`, và `stale_labels_found = false` (`0` chuỗi `v3.0`/`v4.0`/`4 trục`).

### BUG-015 — `VERIFIED`
- **Bằng chứng thực tế**:
  - Chạy `analyze_human_score.py --input ai_bom.txt --brand-voice brand_voice_export.json` (tệp JSON mảng xuất từ Web App với từ cấm mã hóa tổ hợp NFD `"cam kết sinh lời"`): `rc=0`, `brand_voice = {"profile_name": "Team BĐS Minh Bạch", "checked_banned_words": 2, "violation_count": 1, "violations": [{"word": "cam kết sinh lời", "count": 1}]}`, `false_flag_risk_pct = 27%`, `overall_status = "FAIL"`.
  - Chạy `check_plagiarism.py --version` in `"Viet Humanizer Studio check_plagiarism 5.0.0"` và `USER_AGENT` trỏ đúng `VietHumanizerBot/5.0 (+https://viethumanizer.io.vn)`.

### BUG-016 — `VERIFIED`
- **Bằng chứng thực tế**: Quét regex `viet-humanizer-studio\.pages\.dev|\bv3\.0\b|\bv4\.0\b|\bv4\.2\b|4 trục` trên toàn bộ `18` tệp nguồn `antigravity-plugin/` trả về `stale_matches = []` (`0` kết quả); đối chiếu byte-by-byte giữa repo, bản cài cục bộ và gói ZIP cho `diff_installed = []`, `diff_zip = []`.
