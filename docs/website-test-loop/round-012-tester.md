# Vòng 012 · Hành trình Content và SEO

Ngày 22/12/2026. Bản gốc 7.1.1, commit `c152cbd`. Chrome 1440 × 900, phiên khách mới trên viethumanizer.io.vn. Bốn lỗi dưới đây tái hiện được qua giao diện trong một lượt chạy `tests/editorial-workday.browser.mjs`.

| ID | Mức | Thao tác và thực tế | Mong đợi |
|---|---|---|---|
| BUG-034 | P2 | Tạo bài có H1 “Hướng dẫn của kho”, nhập tiêu đề SEO riêng và meta description. Mở Bộ xuất bản. Hai ô và Schema lấy H1 với đoạn đầu | Mang nguyên metadata đã biên tập sang màn hình chuẩn bị xuất bản |
| BUG-035 | P2 | Nhập “Đánh giá dây đai composite” và đoạn có ưu/nhược điểm. SEO Auditor gợi ý “Cần xem lại · Báo giá” | Phân nhóm đánh giá/so sánh và kiểm tra dấu hiệu phù hợp |
| BUG-036 | P2 | Dán bảng hai cột “Tiêu đề”, “Phụ trách” và một dòng dữ liệu. Hiện “Nhập 2 bài”, coi cả tiêu đề cột là dữ liệu | Chỉ vị trí thiếu cột từ khóa và chặn nhập nhầm |
| BUG-037 | P2 | Nhập bảng có hạn 2027-02-29. Giao diện cho nhập bài với hạn viết không tồn tại | Từ chối ngày sai và chấp nhận ngày nhuận hợp lệ |

Bộ 16 test logic và luồng giao diện Content Studio sẵn có đạt trên đầu vào cũ. Hai phiên Chrome ở local D1 xác minh tạo, duyệt, đổi phiên bản và thu hồi bản duyệt. Sitemap và trang đích thật hoạt động qua backend local. Bằng chứng mở rộng và danh sách môi trường được tổng hợp trong báo cáo kiểm tra lại.

Bàn giao bốn lỗi cho Planner.

### Kiểm tra bổ sung khi bàn giao giữa hai công cụ

- **BUG-038 · P1.** Trên local D1, quét bài A với nguồn giống hệt, tạo link báo cáo, nhập PDF bài B rồi tạo link thứ hai. Bài B nhận `overallPlagiarismPct: 100` và 1 nguồn từ bài A. Bài B chưa được quét. Bằng chứng trong `tests/scorecard.browser.mjs` chạy bằng tài khoản và tài liệu thử.
- **BUG-039 · P2.** Cùng bộ thử, mô phỏng AI trả lại nguyên văn một câu trùng. Trên bản cũ số câu đánh dấu trùng giảm từ hai xuống một dù văn bản không đổi. Cần đối chiếu bản sửa với nguồn hoặc yêu cầu quét lại.
- **BUG-040 · P3.** Trong một lần gửi sửa câu bằng tài khoản trial trên website, dịch vụ trả HTML thay cho JSON. Giao diện hiện lỗi kỹ thuật “Unexpected token” và một phần thẻ HTML. Điều kiện này cũng được mô phỏng trong ca trình duyệt để thử khả năng khôi phục.
