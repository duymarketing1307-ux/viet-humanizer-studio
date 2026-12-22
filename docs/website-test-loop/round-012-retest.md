# Kiểm thử VietHumanizer theo công việc Content và SEO

Ngày 22/12/2026. Một vòng kiểm thử kết hợp **website 012 / app 009**. Bản đầu vào **7.1.1** (`c152cbd`), bản sửa **7.1.2** (`7668b17`). Người thử đóng vai tác giả, người phụ trách SEO và người duyệt. Bài mẫu là văn bản tiếng Việt về đóng kiện và lịch biên tập, có hai bản khác nhau để phát hiện việc lấy nhầm kết quả giữa các bài.

## Kết quả theo công việc

| Công việc | Nơi kiểm tra | Bằng chứng và kết quả |
|---|---|---|
| Nhập và viết lại | Production, tài khoản QA trial | Nhập TXT, thử nội dung quá ngắn, kiểm tra nhanh, lưu lịch sử, viết lại bằng AI và mở tệp Word xuất ra. Bản trả về 1.747 ký tự vẫn chứa JC60, 19 và 600. Đây là kiểm tra trên một bài |
| Brand Voice, lịch sử, tài khoản | Production và local D1 | Tạo, áp dụng một hồ sơ giọng văn trên website. Local xác nhận đăng nhập, mở lại nguyên bài từ lịch sử, chuyển sang Content Studio và đăng xuất |
| Đạo văn | Production và local D1 | So khớp hai văn bản giống nhau, chọn câu bằng bàn phím. Tải bài từ URL hướng dẫn và quét Internet bằng dịch vụ thật. Một lần sửa câu trả trang lỗi HTML, lần thử lại nhận kết quả từ AI. Local mô phỏng câu không đổi, câu sửa trùng với nguồn và lỗi HTTP 503 để kiểm tra tính đúng của báo cáo |
| Phân tích đối thủ và viết bài từ SERP | Production, dịch vụ thật | Tạo dàn ý, tải brief Word có nội dung `document.xml`, tạo bài nháp 8.056 ký tự, chuyển nguyên văn vào Editor. Chế độ làm mới đọc URL hướng dẫn có sẵn và trả phân tích bài cũ |
| Content Plan và trùng từ khóa | Production và local | Nhập TSV, Excel xuất rồi nhập lại, phát hiện hai bài nhắm từ khóa tương tự, kiểm tra dữ liệu thiếu cột và ngày nhuận. Chế độ có tiêu đề thay thứ tự cột và dữ liệu không có tiêu đề được kiểm tra ở tầng logic |
| AI Editor và SEO Auditor | Production và local | Gửi bài mẫu cùng nguồn, nhận báo cáo AI có một mục đối chiếu. Kiểm tra sửa và hoàn tác, phân biệt nhu cầu đánh giá với hỏi giá, bảo toàn metadata khi mở Bộ xuất bản và Schema |
| Internal Link Assistant | Local D1 với sitemap và trang đích công khai thật | Đồng bộ URL, kiểm tra trang đích, chọn anchor và chèn đúng liên kết Markdown. Bộ test logic kiểm tra tránh liên kết lặp và tự liên kết |
| Image SEO Studio | Chrome | Kiểm tra ảnh lỗi, tải nhiều ảnh, resize, logo, khung, alt, ảnh đại diện, khôi phục theo bài và nội dung ZIP trên viewport 360 px. Mở luồng qua Content Studio trên tên miền chính |
| Duyệt bài | Local D1, hai phiên Chrome độc lập | Tác giả gửi phiên bản, người duyệt xác nhận trên viewport mobile, tác giả đọc phản hồi, sửa thành bản nháp và thu hồi link. Các ca logic bao phủ quyền, hết hạn và phản hồi đồng thời |
| Xuất báo cáo và Bộ xuất bản | Local D1 và website | Nhập PDF, xuất Word, mở báo cáo công khai bằng phiên khách, kết xuất Scorecard thành PDF. Local xác nhận gói trial mở thông tin nâng cấp khi yêu cầu đẩy WordPress, không phát sinh lệnh gửi bài |
| Trang công khai, mobile và bàn phím | Production | Trang chủ, hướng dẫn, bảng giá và giới thiệu trả HTTP 200 với title và canonical đúng trang. Robots, sitemap và ZIP tiện ích tải được. Bốn khu vực trong Content Studio vừa khung 360, 390, 768 và 1.440 px. Hộp bảng giá mở bằng Enter, đóng bằng Escape và trả focus. Không có lỗi JavaScript trong kịch bản này |

## Các lỗi đã kiểm tra lại

| ID | Mức | Bằng chứng sau sửa |
|---|---|---|
| BUG-034 | P2 | Tiêu đề SEO và mô tả riêng xuất hiện đúng trong hai ô của Bộ xuất bản và trong Schema Article |
| BUG-035 | P2 | “Đánh giá dây đai composite” được nhận diện là so sánh, “Báo giá dây đai composite” vẫn vào nhóm giá |
| BUG-036 | P2 | Bảng có cột Tiêu đề và Phụ trách nhưng thiếu Từ khóa chính bị chặn trước khi nhập |
| BUG-037 | P2 | 29/02/2027 bị từ chối, 29/02/2028 được nhập và hiển thị đúng trong lịch |
| BUG-038 | P1 | Quét A trùng 100%, chuyển sang B chưa quét. Link báo cáo của A giữ đúng số liệu, B không nhận điểm của A |
| BUG-039 | P2 | AI trả lại nguyên câu vẫn giữ hai câu bị đánh dấu. Đổi một câu thành câu khác cũng có trong nguồn vẫn giữ hai dấu trùng sau khi đối chiếu lại |
| BUG-040 | P3 | Khi dịch vụ trả HTML thay JSON, giao diện báo lỗi tiếng Việt kèm cách thử lại. Hai câu bị đánh dấu và bản gốc vẫn nguyên vẹn |

Các kịch bản tái hiện nằm trong [kiểm thử công việc biên tập](../../tests/editorial-workday.browser.mjs), [kiểm thử báo cáo](../../tests/scorecard.browser.mjs) và [kiểm thử logic](../../tests/link-plan.test.mjs). Toàn bộ **18/18 ca logic** đạt. Build hoàn tất, Vite vẫn cảnh báo kích thước thư viện PDF được tải khi cần.

## Giới hạn của vòng này

Dùng Chrome thật trên Windows với viewport desktop/mobile. Chưa chạy Safari/iOS, Android trên máy vật lý, thanh toán thật, gửi email nhắc hạn, đăng WordPress lên CMS thật hoặc thao tác quản trị. Kiểm tra Google Docs dừng ở luồng chuẩn bị xuất bản, chưa dán và kiểm tra định dạng trong Google Docs. Báo cáo công khai và các bản duyệt kiểm thử được tạo trong D1 local. Chất lượng viết lại và kết quả SERP được quan sát trên bài mẫu, chưa đo độ chính xác trên tập nhiều bài hay hiệu năng khi có nhiều người dùng đồng thời.

Xem thêm [phát hiện và các bước tái hiện](round-012-tester.md), [tiêu chí nghiệm thu](round-012-planner.md) và [thay đổi mã](round-012-code.md).

## Xác nhận phiên bản trên tên miền chính

[Quy trình phát hành](https://github.com/duymarketing1307-ux/viet-humanizer-studio/actions/runs/51097741012) thành công cho commit `7668b17`. Endpoint trạng thái trả **7.1.2**. Tệp JavaScript chính `main-KSJR_uEW.js` trùng với bản build local.

Trên bản đã phát hành, bốn ca metadata, ý định, bảng và ngày đạt. Trong lượt chạy đồng thời ngay lúc đổi phiên bản, một phiên Chrome hết thời gian chờ mở Content Studio. Chạy lại bằng phiên mới sau khi phát hành xong đạt; chưa xác định được nguyên nhân riêng cho lần chờ đó. Luồng Content Studio có kiểm tra tự lưu, hoàn tác, Excel, liên kết và chuyển SERP đạt. Cả bốn chiều rộng vượt qua kiểm tra tràn ngang. Đã xác minh ZIP ảnh WebP chứa đúng alt ở 390 px. PDF của A có mục điểm đạo văn, PDF của B chưa quét không mang điểm A. AI sửa câu qua dịch vụ thật và giao diện hiện câu mới sau khi so lại.

Bảy lỗi BUG-034–040 chuyển VERIFIED. Đã phân biệt kết quả trên tên miền chính, local D1 và lỗi dịch vụ mô phỏng trong bảng trên.
