# Vòng 013 · Content Studio, Safari/iOS và Android

Ngày 22–23/12/2026. Đầu vào 7.1.2. Bản phát hành 7.1.6, commit `70e9a01`, tệp chính `main-BEXO2nGR.js`. [Content Studio](https://viethumanizer.io.vn/#editorial) · [Triển khai Cloudflare](https://github.com/duymarketing1307-ux/viet-humanizer-studio/actions/runs/51230168938).

**Kết quả.** Sáu lỗi sản phẩm được sửa và kiểm tra lại. Android qua toàn bộ luồng đã chọn. Trên iOS, mở bằng liên kết trực tiếp, sửa/lưu bài, dùng các công cụ SEO và xuất ảnh đã đạt. Còn mở ca chạm nút Biên tập chuyên sâu từ trang chủ Safari. Trong ca này hệ thống tự động phát sự kiện lệch khỏi nút. Lượt xác minh độc lập bằng XCTest hết thời gian và lần kết nối lại bằng safaridriver không tạo được phiên. Chưa xác định thao tác này có lỗi với người dùng iPhone.

## Nghiệm thu từng lỗi

| ID | Lỗi và phép thử |
|---|---|
| BUG-041 | Giữ phản hồi xác nhận phiên. Tab hiện trạng thái và bắt đầu tải module. Nếu quá hạn, người dùng có thể thử lại hoặc chọn kho khách. Tải lại sau khi sửa giữ nguyên bản nháp tiếng Việt. |
| BUG-042 | Chặn tệp Workspace. Tab hiện nút tải lại, công cụ Viết lại vẫn dùng được. Khôi phục mạng và tải lại mở được trình soạn. |
| BUG-043 | Tiêu đề tự sinh từ đoạn mở đầu dài kéo trang vượt chiều rộng màn hình. Mở qua bốn mục ở cấu hình iPhone và Pixel, đo chiều rộng tài liệu. Kiểm tra riêng trên iOS Simulator bên dưới. |
| BUG-044 | WebKit trên Windows trả UnknownError khi ghi Blob. Kiểm tra ảnh và alt sau khi đổi tab, tải lại, mở ZIP và giải mã ảnh. |
| BUG-045 | Giữ CSS phông Google chưa phản hồi. Trên Chrome 7.1.4, bản thảo chưa xuất hiện. Sau sửa, ô nhập dùng được khi yêu cầu vẫn đang chờ. |
| BUG-046 | Safari 18.5 trả PNG khi yêu cầu WebP. Kiểm tra cả bộ mã hóa sẵn có và đường dự phòng. Tệp ZIP đã thử có đúng RIFF/WEBP, alt tiếng Việt, kích thước 160 × 90 và màu mẫu sau khi giải mã. |

## Thời gian mở

Các số là trung vị trên tên miền chính, đo bằng Chrome và WebKit trên Windows với cấu hình màn hình di động. Phiên mới mở trực tiếp `/#editorial`, tính từ lúc điều hướng đến khi xuất hiện ô nhập bản thảo. Cột mở lại tính từ lúc bấm tab trong cùng trang. Mỗi trình duyệt chạy năm phiên mới trên mạng tự nhiên và ba phiên thêm 1,2 giây vào từng yêu cầu xác nhận phiên và tải module Workspace. Các lần đo diễn ra khác thời điểm. Số đo của Simulator/Emulator gồm chi phí điều khiển từ xa và được tách khỏi bảng. [32 lượt đo trên tên miền chính](round-013-timings.csv).

| Điều kiện | Trình duyệt | Mở mới 7.1.2 → 7.1.6 | Phản hồi trạng thái 7.1.2 → 7.1.6 | Mở lại 7.1.6 |
|---|---|---:|---:|---:|
| Mạng tự nhiên | Chrome | 1.433 → 1.656 ms | 1.106 → 837 ms | 42 ms |
| Mạng tự nhiên | WebKit | 2.114 → 1.470 ms | 1.316 → 642 ms | 72 ms |
| Thêm độ trễ | Chrome | 3.449 → 2.543 ms | 2.122 → 837 ms | 39 ms |
| Thêm độ trễ | WebKit | 3.259 → 2.378 ms | 1.846 → 708 ms | 73 ms |

Trong ca thêm độ trễ, hai yêu cầu chạy song song giúp giảm trung vị 906 ms trên Chrome và 881 ms trên WebKit. Ở mạng tự nhiên, Chrome có trung vị cao hơn 223 ms dù hiển thị trạng thái sớm hơn. Mẫu nhỏ và mạng thay đổi theo thời điểm. Lần chờ khoảng 15 giây được báo ở vòng trước chưa tái hiện trong loạt so sánh này.

## Công việc của người làm nội dung và SEO

- **Android.** Chrome 124 trên Android 15 Emulator (API 35, cấu hình Pixel 6). Vào qua liên kết và qua nút, đổi bốn mục, sửa rồi tải lại bản nháp có dấu, xem SEO Auditor, nhập hai bài bằng TSV, tìm cặp trùng từ khóa, mở cửa đăng nhập duyệt bài, chạy Kiểm tra nhanh và đối chiếu nguồn giống hệt. Thêm PNG, xuất tệp WebP có chữ ký đúng và mở lại ảnh sau khi tải lại. [Kết quả trên Android](https://github.com/duymarketing1307-ux/viet-humanizer-studio/actions/runs/51229979561/job/158240644820).
- **Safari iOS.** Trên bản 7.1.6, cả bốn mục vừa màn hình 402 px của iPhone 16 Pro Simulator chạy Safari 18.5. Safari 26.5 Simulator cũng qua ca bố cục. Bản nháp, ảnh và WebP mở lại đúng sau tải lại. Safari trả PNG cho Canvas gốc và ứng dụng đã xuất RIFF/WEBP qua bộ mã hóa dự phòng. Các ca nhập bảng, trùng từ khóa, mở Duyệt bài, kiểm tra nhanh và đối chiếu nguồn đạt. Khi WebDriver yêu cầu chạm nút từ trang chủ, dữ liệu sự kiện cho thấy nó đã chạm đoạn văn nằm phía trên nút, lệch 142 px trên Safari 18.5 và 124 px trên Safari 26.5. [Kết quả các ca trên Safari 18.5](https://github.com/duymarketing1307-ux/viet-humanizer-studio/actions/runs/51229979561/job/158248934597).
  [Kết quả Safari 26.5](https://github.com/duymarketing1307-ux/viet-humanizer-studio/actions/runs/51232724985/job/158249804079) · [Vị trí nút và điểm chạm ghi nhận](https://github.com/duymarketing1307-ux/viet-humanizer-studio/actions/runs/51235536942/job/158259078341) · [Lượt XCTest hết thời gian](https://github.com/duymarketing1307-ux/viet-humanizer-studio/actions/runs/51240856628/job/158276673641).
- **Bài thật của HLVINA.** Dùng nội dung bài “Dây Đai Composite 19mm Cho Đóng Kiện” và phiếu nguồn của vòng biên tập trước. Trên cấu hình iPhone 13/WebKit và Pixel 7/Chrome ở Windows, phần đối chiếu nhanh hiển thị 27 số liệu. Sau khi chuyển sang SEO Auditor rồi tải lại, tiêu đề và toàn bộ 7.351 ký tự khớp từng ký tự. Đây là ca kiểm tra luồng chỉnh sửa, đối chiếu nhanh và lưu trữ. Đánh giá gợi ý từ mô hình trên bài Word thuộc vòng 7.1.1.
- **Công cụ khác.** Chrome xác nhận sửa và hoàn tác gợi ý, nhập bảng, xuất và nhập lại Excel, gợi ý liên kết, chuyển từ bản nháp sang SERP rồi quay lại đúng bài. Build TypeScript/Vite và 18/18 ca logic đạt. Luồng hai người duyệt bài có kiểm tra trên Cloudflare Pages với D1 local.

Có thể chạy lại bộ kiểm tra với `npm ci`, `npm run build`, `npm run test:editorial`, và đặt `EDITORIAL_TEST_URL=https://viethumanizer.io.vn` cho `node tests/editorial-startup.browser.mjs` và `node tests/editorial-mobile.browser.mjs`. Đặt thêm `TEST_WEBP_FALLBACK=1` để yêu cầu Canvas trả PNG và kiểm lại ZIP. Bộ test dùng Chrome và WebKit của Playwright trên máy chạy.

Các lần thử trên iOS Simulator và Android Emulator chạy trình duyệt của từng hệ điều hành. Chưa kiểm trên điện thoại vật lý, bộ gõ tiếng Việt của hệ điều hành hoặc hộp thoại lưu vào Files/Downloads. Hai tài khoản duyệt bài trên máy chủ thật cũng nằm ngoài vòng mobile này.
