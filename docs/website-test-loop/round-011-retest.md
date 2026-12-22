# Vòng 011 · Content Studio 7.1.0

Ngày 22/12/2026. Nền ban đầu `f7c9257`. Phạm vi gồm AI Editor và sáu chức năng người dùng chọn. Kiểm thử frontend trên Chrome Windows ở 1440 × 900 và viewport 360 × 800. Kiểm thử máy chủ trên Cloudflare Pages Functions và D1 cục bộ.

| Khu vực | Bằng chứng | Kết quả |
|---|---|---|
| Biên tập và kế hoạch | `tests/editorial.browser.mjs` mở từ trang chủ, sửa chính tả, hoàn tác, audit, dán Sheets, xuất XLSX thật rồi đọc lại, nhận diện cặp từ khóa, lưu và tải lại, chuyển từ khóa sang SERP và quay về qua Back | Đạt |
| Độ vừa màn hình | Cùng kịch bản đo vùng Content Studio của bốn mục trên viewport 360 px | Đạt |
| Ảnh | `tests/images.browser.mjs` thử tệp sai, nhập hàng loạt, kiểm pixel lớp phủ, kích thước WebP, nội dung ZIP, metadata, phục hồi theo bài và xóa | Đạt |
| Quy trình duyệt | `tests/approval.browser.mjs` tạo tài khoản thử cục bộ, người nhận dùng phiên Chrome độc lập, duyệt bản 1, tác giả nhận phản hồi, sửa bài và thu hồi link | Đạt |
| Liên kết | `tests/links.browser.mjs` dùng tài khoản D1 cục bộ để đọc sitemap thật và kiểm tra trang hướng dẫn trên viethumanizer.io.vn, sau đó chọn và chèn anchor vào đúng câu | Đạt |
| Backend và thuật toán | `npm run test:editorial` chạy 13 ca, gồm quyền đọc/ghi, duyệt đồng thời, hết hạn, trích dẫn nguồn, giới hạn gói, quy tắc tiếng Việt, trùng từ khóa, anchor và ảnh | 13/13 đạt |
| Build | TypeScript, Vite build hai điểm vào, Wrangler biên dịch Pages Functions | Đạt |

Giao diện cung cấp nhãn riêng cho textarea bài viết sau kiểm tra bằng công cụ trợ năng. Bản build có cảnh báo kích thước chunk PDF tải theo nhu cầu.

Phạm vi chưa đánh giá gồm thiết bị iOS/Android vật lý, chất lượng biên tập AI trên tập bài thực của khách hàng và giao dịch WordPress, email hoặc thanh toán thực. Bài test AI dùng phản hồi nhà cung cấp mô phỏng. Bản ghi xác minh sau phát hành được đóng cùng gói bàn giao.

## Kiểm tra tên miền sau lần phát hành đầu

Kịch bản production đi hết các bước nhưng Chrome báo lỗi JavaScript ở thẻ Microsoft Clarity trên tải trang và tải lại. Trình nạp cũ thêm script trước khi khởi tạo hàng chờ toàn cục. Bản sửa khởi tạo hàng chờ trước khi tải script, bảo toàn cấu hình analytics hiện có. Trang duyệt riêng không khởi chạy analytics của ứng dụng. Xem kết quả kiểm tra cuối trong biên bản đi kèm gói ZIP.
