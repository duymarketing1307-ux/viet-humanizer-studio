# Vòng 012 · Bàn giao bản sửa 7.1.2

Ngày 22/12/2026. Bản đầu vào `c152cbd`, bản bàn giao 7.1.2. Sửa các lỗi BUG-034 đến BUG-040.

- App và PublishKitModal truyền tiêu đề, mô tả người viết đã lưu. Các ô trống tiếp tục dùng dữ liệu suy ra từ bài.
- Model của kế hoạch kiểm tra tiêu đề bảng, ngày theo lịch và phân biệt cụm “đánh giá” với nhu cầu hỏi giá.
- Lịch sử, xuất Word/PDF và báo cáo chia sẻ lấy kết quả đạo văn của đúng văn bản. Sau khi sửa câu, chế độ đối chiếu trực tiếp so lại các nguồn, còn chế độ Internet cần người dùng chạy lại lượt quét. Câu có nhiều vị trí khớp cần sửa thủ công.
- Trình gọi sửa câu hiển thị lỗi tiếng Việt nếu dịch vụ trả về HTML, giữ được bản gốc và nút thử lại.
- Ca tái hiện trong `tests/editorial-workday.browser.mjs`, `tests/scorecard.browser.mjs` và `tests/link-plan.test.mjs`. Bộ 18 ca logic đạt. TypeScript và Vite build thành công. Hai kịch bản Chrome chuyên biệt đã đạt trên bản local. Không có thay đổi cấu trúc D1.

Trạng thái bàn giao READY_FOR_RETEST. Tester kiểm tra bản phát hành trên tên miền chính và xác nhận lại các kịch bản local có thao tác tạo dữ liệu.
