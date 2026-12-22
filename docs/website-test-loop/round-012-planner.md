# Vòng 012 · Kế hoạch sửa

Ngày 22/12/2026, đầu vào là báo cáo Tester ở commit `c152cbd`.

| ID | Nguyên nhân đối chiếu với mã | Tiêu chí nghiệm thu |
|---|---|---|
| BUG-034 | App chỉ truyền nội dung và từ khóa cho PublishKitModal. Modal tự tính metadata từ bài | Ưu tiên từng trường do người viết cung cấp. Khi bỏ trống mới dùng giá trị suy ra. Tiêu đề, mô tả ở UI và Schema đồng nhất |
| BUG-035 | Hàm xác định ý định tìm kiếm bắt từ “giá” trước cụm “đánh giá”; Auditor và so sánh từ khóa dùng chung hàm | Hai chức năng phân biệt được truy vấn đánh giá và báo giá. Giữ hành vi truy vấn hướng dẫn |
| BUG-036 | Bộ nhập chỉ nhận ra dòng tiêu đề nếu tìm thấy cột từ khóa | Với dòng tên cột rõ ràng nhưng thiếu từ khóa, hướng dẫn sửa bảng. Bảng không có tiêu đề và bảng có thứ tự cột linh hoạt vẫn nhập được |
| BUG-037 | Hạn viết chỉ kiểm tra mẫu ký tự | Xác minh ngày lịch thật, chấp nhận năm nhuận. Dùng chung cho dán bảng, CSV và Excel |

Bàn giao cho Code. Các thay đổi áp dụng lúc nhập hoặc xuất dữ liệu. Lượt này không cần migration. Kiểm tra lại trên cùng dữ liệu bằng Chrome, bộ logic và luồng công việc đang dùng.

| ID bổ sung | Nguyên nhân và cách sửa | Nghiệm thu |
|---|---|---|
| BUG-038 | Điểm gần nhất được dùng chung cho cả phiên. Gắn kết quả với bản văn được quét và so khớp trước khi lưu lịch sử, xuất tệp hay chia sẻ | Hai bản báo cáo độc lập. A giữ 100% và số nguồn thực, B chưa có kết quả đạo văn |
| BUG-039 | Thành công của AI từng tự gán câu là độc bản. Giữ nguyên kết quả cho câu không đổi, so lại nguồn ở chế độ trực tiếp, yêu cầu quét lại ở chế độ web. Chỉ sửa khi xác định được đúng một vị trí và văn bản vẫn là bản đã chọn | Câu không đổi hoặc vẫn khớp nguồn tiếp tục được đánh dấu trùng |
| BUG-040 | Trình đọc phản hồi giả định mọi phản hồi là JSON. Hiển thị thông báo tiếng Việt khi dịch vụ trả trang lỗi | Mô phỏng HTTP 503 HTML, báo cách thử lại, giữ nguyên bài và kết quả |
