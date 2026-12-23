# Vòng 013 · Mở Content Studio và trình duyệt di động

Bản đầu vào 7.1.2, ứng dụng `7668b17`, ngày 22/12/2026. Chrome và WebKit trên Windows mở trực tiếp /#editorial ở phiên khách mới, so với quay lại từ tab Viết lại trong cùng trang. Phép đo bắt đầu tại navigationStart hoặc sự kiện click, dừng khi textarea bản thảo xuất hiện. Nội dung thử là tiếng Việt và chỉ lưu ở phiên kiểm thử.

| ID | Tác động và cách tái hiện |
|---|---|
| BUG-041 · P2 | Trì hoãn /api/auth/me. Người dùng đã chọn Biên tập chuyên sâu nhưng chưa có trạng thái chờ, mã Workspace chỉ bắt đầu tải sau xác nhận phiên. Giữ cả phản hồi phiên và tệp JavaScript mỗi thứ 1,2 giây cho thấy hai khoảng chờ nối tiếp nhau. Trong 3 lượt, Chrome mất 3,33–3,47 giây, WebKit mất 3,16–3,70 giây |
| BUG-042 · P1 | Ngắt đúng một yêu cầu GET tệp Workspace khi mở tab lần đầu. Trình duyệt ghi lỗi tải module, phần tử gốc của React mất toàn bộ nội dung và các tab khác cũng không dùng được |

Đây là hai điều kiện tái hiện độc lập. Dữ liệu của vòng 012 chưa đủ để quy nguyên nhân cho lần chờ 15 giây đó. Bản thử trước khi sửa không ghi nhận treo ở 10 lần mở tự nhiên. Chuyển Planner để giữ nguyên phân tách dữ liệu khách/tài khoản và kiểm tra đường phục hồi.

**Bổ sung ngày 23/12 trên bản 7.1.3.** BUG-043 (P2) xuất hiện khi dùng một đoạn mở bài 99 ký tự làm tên hiển thị ở màn hình 390 px. WebKit đo chiều rộng tài liệu 479 px, do ô chọn bài trong thanh Bài đang mở. BUG-044 (P2) tái hiện trên WebKit với một PNG 160 × 90. Khi ghi ảnh, IndexedDB trả UnknownError lúc chuẩn bị giá trị Blob và hủy giao dịch. Vẫn xuất WebP trong phiên được, nhưng tải lại làm mất ảnh. Đây là giới hạn của kho lưu trữ trong cấu hình đã thử; chưa thể quy cho mọi iPhone.

**Các ca bổ sung trên 7.1.4.** Khi giữ yêu cầu CSS phông chữ của Google, Chrome đã nhận mã ứng dụng nhưng trình soạn vẫn chưa xuất hiện (BUG-045, P2). Khi thả yêu cầu, trình soạn mở. Safari 18.5 trên iPhone 16 Pro Simulator trả `data:image/png` khi được yêu cầu mã hóa WebP (BUG-046, P2). Ép cùng hành vi trong bài thử có thể lặp lại khiến nút Tải WebP vẫn bị vô hiệu sau 20 giây. Trên Simulator, các mục có thanh chọn bài còn ghi nhận bề rộng tài liệu 525 px ở màn hình 402 px dù hộp phần tử không vượt tương ứng. Dùng ca này để mở rộng nghiệm thu BUG-043.
