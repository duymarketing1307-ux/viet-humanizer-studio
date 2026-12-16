# Báo Cáo Planner — round-002

- **Vai trò**: Planner
- **Vòng**: `round-002`
- **Thời điểm**: `2026-12-16 21:01 +07:00`
- **Đầu vào đã đối chiếu**: `docs/app-test-loop/round-002-tester.md`, `docs/app-test-loop/BUGS.md`, commit `0a09aa0`

## 1. Tổng hợp phân loại & Gộp lỗi trùng

- **Sẵn sàng bàn giao cho Code (`PLANNED`)**: `BUG-005`, `BUG-006`
- **Bị chặn (`BLOCKED`)**: Không có.

## 2. Kế hoạch chi tiết theo từng lỗi

### BUG-005: `analyze_human_score.py` chấm điểm cao ảo `86–89/100` (`ff=0%`) cho văn bản 0 từ văn xuôi

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `skills/viet-humanizer/scripts/analyze_human_score.py:520-585` khởi tạo 3 trục đầu `100.0` và chỉ trừ điểm khi có đủ câu, không có nhánh bảo vệ `total_words < 10 or len(sentences) == 0`; `seo_ai_search` chưa xuất `missing_keywords`.
- **Hướng sửa**: Thêm rào chắn `if total_words < 10 or len(sentences) == 0:` đặt 5 trục = `0`, `human_score = 0`, `false_flag_risk_pct = 50`, thêm gate failure rõ ràng, và xuất `missing_keywords` trong `seo_ai_search` đồng bộ 1:1 với Web App (`analyzer.ts`).
- **Thành phần bị ảnh hưởng**: `skills/viet-humanizer/scripts/analyze_human_score.py` (cả bản cài cục bộ và `antigravity-plugin/`).
- **Tiêu chí nghiệm thu quan sát được**: File chỉ có tiêu đề hoặc chỉ có dấu câu/emoji trả `overall_status == "FAIL"`, `human_score == 0`, `false_flag_risk_pct == 50`, liệt kê đủ `missing_keywords`.

### BUG-006: `perturb_humanizer.py` thiếu `utf-8-sig`, từ chối preset `--intensity` và chứa danh từ đệm `"khả năng"`

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: `skills/viet-humanizer/scripts/perturb_humanizer.py:73, 176, 185`.
- **Hướng sửa**: Viết parser `parse_intensity()` nhận cả preset (`low`=0.6, `medium`=1.0, `high`=1.35) và số thực (kẹp trong `0.2..2.0`); đổi `in_path.read_text(encoding="utf-8-sig")`; thay `"khả năng"` bằng `"biên độ"` ở dòng 73; đồng bộ vào `antigravity-plugin/` và đóng gói lại `viet-humanizer-v4.0.0-team-kit.zip`.
- **Thành phần bị ảnh hưởng**: `skills/viet-humanizer/scripts/perturb_humanizer.py`, `antigravity-plugin/`, `viet-humanizer-v4.0.0-team-kit.zip`.
- **Tiêu chí nghiệm thu quan sát được**: Chạy `perturb_humanizer.py --intensity medium --seed 42` trên file UTF-8 BOM trả `exit=0`, kết quả tất định (`out1 == out2`), bảo toàn 100% H1, từ khóa `Vinhomes Kỳ Hòa` và số liệu `8,2 / 930 / 238`.

## 3. Bàn giao bước tiếp theo

- **Chuyển cho**: `Code`
- **Danh sách lỗi giao sửa**: `BUG-005`, `BUG-006` (`PLANNED`)
