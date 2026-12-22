# Kế hoạch nâng cấp Viet Humanizer · 7.1.0

## Quyết định sản phẩm

Trong cuộc trò chuyện dự án “Đóng gói skill Content SEO Website”, sau phần đề xuất tám chức năng, chủ dự án chọn định vị “Công cụ viết và biên tập tiếng Việt chuyên sâu, tập trung tối đa vào chất lượng từng bài”. Bản 7.1.0 đặt bản thảo ở trung tâm. Người viết mở một bài để chỉnh câu, đối chiếu nguồn, rà SEO, chuẩn bị ảnh và gửi duyệt. Người quản lý đi từ bảng kế hoạch vào chính bản thảo đó.

Phạm vi được chọn gồm các mục 1, 2, 3, 5, 6, 8 và AI Editor. Kho tri thức dự án và nâng cấp WordPress hàng loạt thuộc hai ý tưởng khác trong buổi tư vấn. Các ví dụ HLVINA chỉ minh họa nhu cầu tách dự án, tránh lẫn URL và kiểm tra thông số. Người dùng tự cấu hình website, sản phẩm, từ khóa và nguồn cho từng dự án.

## Thứ tự triển khai và tiêu chí nghiệm thu

| Đợt | Chức năng và nhu cầu | Phương án trong 7.1.0 | Dấu hiệu nghiệm thu |
|---|---|---|---|
| 1 | Content Plan Studio giúp quản lý nhiều bài và nhiều website | Dự án có website, kho URL và danh sách bài. Bảng hỗ trợ nhập thủ công, dán Sheets, CSV/TSV, đọc trang đầu XLSX, lọc người viết bằng tìm kiếm, lọc trạng thái và tháng, xuất Excel/CSV | Nhập bảng, mở đúng brief, sửa nội dung, tải lại và tìm lại bài. Xuất bộ lọc ra Excel rồi nhập lại đọc đúng từng trường |
| 1 | AI Editor giúp tác giả hiểu và tự quyết định từng sửa đổi | Quy tắc cục bộ cho một số lỗi tiếng Việt, lặp, diễn đạt chung và số liệu. AI đọc bài, brief, từ khóa, đối tượng, giọng thương hiệu và nguồn do tác giả cung cấp. Bôi đen đoạn để rút gọn hoặc yêu cầu riêng | Đề xuất có lý do, trích nguyên văn và vị trí. Có thể chấp nhận, bỏ qua, hoàn tác. Chỉ cho áp dụng khi đoạn gốc còn khớp. Kết quả AI cũ ẩn khi đầu vào thay đổi |
| 2 | SEO Content Auditor giúp quyết định bài còn thiếu gì | Dùng lại bộ phân tích 5 trục. Kiểm tra tiêu đề, mô tả, đề mục, từ khóa, khả năng đọc, CTA, ảnh và liên kết. Dùng kết quả SERP cùng từ khóa và báo cáo đạo văn của đúng toàn văn nếu có | Đổi bài hoặc sửa nội dung làm thay đổi kết quả. Mục thiếu nguồn thể hiện “Chưa kiểm tra”. Người viết xem được căn cứ và vị trí ở tiêu chí có trích dẫn |
| 2 | Internal Link Assistant giúp gắn link phù hợp khi soạn | Nhập sitemap XML hoặc các cặp URL và tiêu đề. Tìm cụm từ trong bài, loại trang hiện tại, liên kết đã chèn và vùng Markdown được bảo vệ. Kiểm tra trang HTML qua HTTPS trước khi cho chọn | Chỉ chọn được URL cùng website đã tải được. Chèn đúng đoạn, có thể hoàn tác. Nếu trang chuyển hướng, nhập URL đích cuối cùng |
| 2 | Keyword Cannibalization Checker giúp tránh viết hai bài cùng mục tiêu | So sánh trong một dự án theo từ đã chuẩn hóa, loại ý định tiếng Việt, URL đích và URL SERP chung nếu đã lưu. Hiển thị cặp bài và căn cứ để người viết xem xét | “Giá balô” và “Báo giá balô” xuất hiện thành một cặp. Dấu hiệu từ câu chữ được ghi riêng với số trang SERP chung. Người dùng quyết định gộp hay phân biệt brief |
| 3 | Image SEO Studio giảm công chuẩn bị ảnh thật | Xử lý ảnh trên trình duyệt, resize, nén WebP, khung, logo, tên tệp, alt, caption, gắn H2, chọn ảnh đại diện, ZIP kèm metadata | Giải nén có WebP thực và tên tệp duy nhất khớp manifest. Đổi bài rồi quay lại còn bộ ảnh. Gợi ý alt dựa vào tên tệp và ngữ cảnh cần người viết đối chiếu ảnh |
| 3 | Content Approval Workflow giúp biết ai duyệt nội dung nào | Bản chụp bất biến, link đặt thời hạn, quyền xem/nhận xét/quyết định, ghi nhận xét theo đoạn, đối chiếu phiên bản, thu hồi. Agency có thể thay thương hiệu | Hai phiên trình duyệt độc lập mở cùng bản. Quyết định ghi đúng phiên bản. Sửa toàn văn hoặc tiêu đề làm bản hiện tại về nháp. Link thay thế hoặc bị thu hồi hết hiệu lực |
| 4 | Tích hợp và phát hành | Chuyển bài/từ khóa sang Viết lại, Đạo văn, SERP và Bộ xuất bản. Đưa dàn ý/bài nháp SERP cùng dữ liệu nghiên cứu về trình biên tập | Đi qua nút trên website và nút Back. Kiểm tra Chrome desktop, mobile mô phỏng, quyền API, bảng D1 và nội dung thực trên tên miền |

## Các quyết định của bản đầu

- Dự án và ảnh lưu bằng IndexedDB theo trình duyệt. Kho khách và kho tài khoản tách nhau. Khi khách dùng nút đăng nhập từ bản thảo, hệ thống mang phần văn bản và brief đang mở sang kho tài khoản. Bộ ảnh và các bài khác ở lại kho khách.
- Chỉ việc người viết tạo link duyệt mới lưu toàn văn thành bản duyệt trên D1. Quyền xem và phản hồi theo người sở hữu link. Tên người duyệt là tên tự khai. Mở mục Duyệt bài hoặc bấm cập nhật để nhận quyết định từ máy chủ.
- Tái sử dụng quyền lấy URL, quyền xuất Word, quyền tạo báo cáo công khai và hạn mức Viết lại. Cả phân tích toàn bài và viết lại đoạn chọn đều là thao tác AI có chủ đích. Giao diện nêu chi phí một lượt trước nút sử dụng. Tài khoản mang khóa riêng theo cơ chế hiện có của ứng dụng.
- SEO Auditor chỉ tính tỷ lệ trên tiêu chí tự kiểm tra được. Mức độ đáp ứng ý định theo quy tắc là dấu hiệu sàng lọc. Đọc ngữ cảnh và đối chiếu nguồn là một bước riêng tại AI Editor. Người duyệt quyết định nội dung đủ tốt để đăng.
- Ghi nhận “Đã đăng” là thao tác thủ công với bản đã duyệt và URL hợp lệ. Việc tạo link duyệt, chèn liên kết và xuất bộ ảnh đều độc lập với thao tác đăng WordPress.

## Sau khi có dữ liệu sử dụng

| Bước tiếp | Câu hỏi cần trả lời | Cách quyết định |
|---|---|---|
| Thử với các brief thật | Tác giả chấp nhận những nhóm góp ý nào? Khi nào nhận định số liệu sai phạm vi? | Lấy mẫu có sự đồng ý của tác giả. Ghi số góp ý đã xem, đã chấp nhận, đã hoàn tác và lý do bác bỏ theo nhóm |
| Đo quy trình duyệt | Việc trả đúng phiên bản có rút thời gian bàn giao? | So số vòng sửa và thời gian từ lúc gửi đến quyết định cuối trên các bài tương đương |
| Đồng bộ nhóm và nhiều thiết bị | Đội viết cần phân công trực tuyến hay chỉ cần trao đổi bản duyệt? | Nếu nhu cầu lặp lại, thiết kế workspace máy chủ, thành viên theo vai trò và xử lý xung đột chỉnh sửa |
| Dữ liệu tìm kiếm | Các cặp bài nghi ngờ có thực sự chia sẻ truy vấn và tranh lượt hiển thị? | Thử tích hợp Search Console theo website được xác minh, so sánh truy vấn–URL theo khoảng thời gian |
| Nâng độ chính xác nguồn và ảnh | Tài liệu dài, ảnh ít ngữ cảnh hoặc bảng số liệu gây khó ở đâu? | Bổ sung định vị trang tài liệu và thử mô tả ảnh có người kiểm tra trên tập bài thực |

Tài liệu vận hành, ví dụ nhập và kiểm thử nằm cùng thư mục bàn giao.
