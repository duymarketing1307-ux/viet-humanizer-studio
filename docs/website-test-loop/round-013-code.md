# Vòng 013 · Bàn giao bản sửa

Bản ứng dụng 7.1.3 ngày 22/12/2026. App tải module khi mở tab, báo trạng thái trong lúc đợi và bắt lỗi tải module. Yêu cầu xác nhận phiên có giới hạn 8 giây và nút thử lại. Nếu muốn làm việc ngoại tuyến với dữ liệu khách, người dùng chọn Mở dự án khách. Không dùng thông tin tài khoản cũ làm căn cứ mở kho dữ liệu. Bản cập nhật trạng thái tài khoản từ đăng nhập, đăng xuất hoặc kích hoạt gói hủy yêu cầu cũ đang chờ.

Các tệp liên quan gồm src/App.tsx, src/engine/authClient.ts và tests/editorial-startup.browser.mjs. TypeScript và Vite build đạt. 18/18 ca logic đạt. Chrome trên Pages/D1 local xác nhận tải song song, báo chờ, giới hạn thời gian, thử lại, lưu bài, thoát khi lỗi module và khôi phục sau reload. Luồng Content Studio và luồng hai phiên duyệt bài qua Chrome đạt.

Chuyển hai lỗi sang READY_FOR_RETEST. Đối chiếu tên miền chính và trình duyệt di động ở bước Tester.

**Bản 7.1.4.** Sửa thanh chọn bài trong workspace.css. imageStore.ts thử cách lưu byte khi trình duyệt từ chối Blob và vẫn hỗ trợ dữ liệu cũ. Thêm tests/editorial-mobile.browser.mjs để thử cùng ca tiêu đề dài, ảnh, alt và ZIP trên cả WebKit và Chromium.
