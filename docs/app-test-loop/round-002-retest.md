# Báo Cáo Tester Retest — round-002

- **Vai trò**: Tester (Retest)
- **Vòng**: `round-002`
- **Thời điểm**: `2026-12-16 21:04 +07:00`
- **Bản sửa đã đối chiếu**: Commit `16d04b5` (đồng bộ bản cài cục bộ `viet-humanizer`, `antigravity-plugin/` và gói `viet-humanizer-v4.0.0-team-kit.zip`).
- **Môi trường thực tế**: Physical Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, sandbox cô lập.

## 1. Kết quả kiểm tra lại từng lỗi

### BUG-005 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — File chỉ có Heading với từ khóa `C++, 200m2 (Q.10)` trả `status=FAIL`, `score=0`, `ff=50`, `missing_kw=C++, 200m2 (Q.10)`; file chỉ có dấu câu/emoji `... !!! ??? --- 🔥🏠` trả `status=FAIL`, `score=0`, `ff=50`.

### BUG-006 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Chạy `perturb_humanizer.py --intensity medium --seed 42` trên tệp Windows UTF-8 BOM trả `exit=0` cả 2 lần, tất định (`det=True`), áp dụng `5` dịch chuyển tự nhiên, giữ nguyên 100% tiêu đề H1 (`h1Intact=True`), từ khóa `Vinhomes Kỳ Hòa` (`kwOk=True`), số liệu (`8,2 / 930 / 238 / 2011`), không sinh từ đệm `"khả năng"` (`noKhaNang=True`), và đầu ra vượt `seo_hygiene.passed=True`.

## 2. Đánh giá điều kiện hoàn tất & Khoảng trống còn lại

- **Đã xác minh thực tế**: 6/6 lỗi qua 2 vòng (`BUG-001`..`BUG-006`) đạt `VERIFIED` trên Windows NT 10.0 Physical.
- **Khoảng trống còn lại**: Chưa chạy kiểm thử thực thi trực tiếp `cai_dat_macos_linux.command` trên macOS/Linux (chỉ mới rà soát cú pháp & đồng bộ v4.0.0).
- **Trạng thái 2 vòng QA**: Hoàn tất trong phạm vi Windows Desktop (`DONE`).
