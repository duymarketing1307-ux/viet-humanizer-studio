# Vòng 013 · Kế hoạch nghiệm thu

Trong App của 7.1.2, điều kiện authReady nằm ngoài Suspense nên cả phần phản hồi trạng thái lẫn tải module đều bị trì hoãn. Lỗi của import động có thể thoát ra toàn cây React.

- BUG-041. Bắt đầu tải Workspace và xác nhận phiên song song khi người dùng mở tab. Hiện trạng thái chờ, chỉ mở IndexedDB dự án sau khi biết danh tính. Đặt giới hạn chờ cho yêu cầu phiên. Khi mất mạng, cho phép thử lại hoặc chủ động mở dự án khách. Bỏ qua phản hồi cũ sau khi trạng thái tài khoản đổi.
- BUG-042. Xử lý trực tiếp lỗi tải module trong tab. Cho phép quay lại công cụ cũ để lưu nội dung hoặc tải lại trang để nhận tài nguyên mới. Thử bằng cách ngắt đúng tệp, khôi phục mạng và mở lại trình soạn.
- Đo cùng điều kiện trước/sau, tách số đo thật khỏi trì hoãn nhân tạo. Kiểm tra lưu bản tiếng Việt sau reload, điều hướng và các luồng content/SEO trên hệ điều hành di động có thể chạy. Dùng dữ liệu thử. Không cần migration.

**Bổ sung BUG-043 và BUG-044.** Giới hạn chiều rộng nhãn và ô chọn trong thanh công cụ để giữ tên đầy đủ trong danh sách nhưng không kéo rộng trang. Nếu IndexedDB không ghi được Blob, thử lại giao dịch nguyên tử với byte ảnh và MIME. Giữ khả năng đọc ảnh đã lưu ở định dạng cũ, tránh sao chép ảnh khi chỉ sửa alt. Nghiệm thu bằng tệp nén chứa đúng WebP và alt sau khi tải lại.

**BUG-045 và BUG-046.** Giữ yêu cầu phông chữ ở trạng thái chờ đến khi nhập được bản nháp. Nếu bộ mã hóa của trình duyệt trả định dạng khác WebP, dùng bộ mã hóa trên thiết bị ở luồng nền. Kiểm tra tệp đầu ra thực sự đọc được, đúng kích thước và màu mẫu. Đo lại bề rộng trang trong Safari sau khi mở bản nháp dài và đổi mục.
