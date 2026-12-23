# Vòng 013 · Bàn giao bản sửa

Bản ứng dụng 7.1.3 ngày 22/12/2026. App tải module khi mở tab, báo trạng thái trong lúc đợi và bắt lỗi tải module. Yêu cầu xác nhận phiên có giới hạn 8 giây và nút thử lại. Nếu muốn làm việc ngoại tuyến với dữ liệu khách, người dùng chọn Mở dự án khách. Không dùng thông tin tài khoản cũ làm căn cứ mở kho dữ liệu. Bản cập nhật trạng thái tài khoản từ đăng nhập, đăng xuất hoặc kích hoạt gói hủy yêu cầu cũ đang chờ.

Các tệp liên quan gồm src/App.tsx, src/engine/authClient.ts và tests/editorial-startup.browser.mjs. TypeScript và Vite build đạt. 18/18 ca logic đạt. Chrome trên Pages/D1 local xác nhận tải song song, báo chờ, giới hạn thời gian, thử lại, lưu bài, thoát khi lỗi module và khôi phục sau reload. Luồng Content Studio và luồng hai phiên duyệt bài qua Chrome đạt.

Chuyển hai lỗi sang READY_FOR_RETEST. Đối chiếu tên miền chính và trình duyệt di động ở bước Tester.

**Bản 7.1.4.** Sửa thanh chọn bài trong workspace.css. imageStore.ts thử cách lưu byte khi trình duyệt từ chối Blob và vẫn hỗ trợ dữ liệu cũ. Thêm tests/editorial-mobile.browser.mjs để thử cùng ca tiêu đề dài, ảnh, alt và ZIP trên cả WebKit và Chromium.

**Bản 7.1.5, d926196.** Tải trước CSS phông chữ và áp dụng sau khi JavaScript ứng dụng khởi động. Với ảnh WebP, chỉ tải worker và bộ mã hóa khi trình duyệt trả sai MIME. Ca thử có thể buộc Canvas trả PNG qua biến TEST_WEBP_FALLBACK. Tệp ZIP được mở lại và kiểm tra văn bản alt, định dạng, kích thước và một điểm màu đã biết.

**Bản 7.1.6, 70e9a01.** Giới hạn phần hiển thị của ô chọn bài và phần trang trí đầu trang trên màn hình nhỏ. Giữ nguyên danh sách tùy chọn và vùng chỉ báo focus. Đối chiếu lại trên Simulator với các mục Bản thảo, Kế hoạch, Ảnh SEO và Duyệt bài.
