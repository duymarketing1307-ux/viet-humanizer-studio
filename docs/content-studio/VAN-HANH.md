# Bàn giao Content Studio

## Thử một quy trình hoàn chỉnh

1. Mở [Biên tập chuyên sâu](https://viethumanizer.io.vn/#editorial). Trong **Dự án**, đặt tên và nhập đúng website HTTPS.
2. Chọn **Kế hoạch → Nhập bảng**, tải tệp `mau-ke-hoach.csv` trong bộ bàn giao, kiểm tra phần xem trước và nhập ba bài. Mở **Trùng từ khóa** để xem vì sao hai bài giá balô được gợi ý xem xét cùng nhau. Xem lại nhu cầu mua lẻ và mua theo lớp trước khi quyết định gộp.
3. Mở bài hướng dẫn. Nhập đoạn “Một chiếc balô chỉnh chu giúp bạn sắp xếp sách vở”. Chấp nhận đề xuất sửa thành “chỉn chu”, sau đó thử hoàn tác. Mở brief để đặt độc giả và yêu cầu cụ thể. Để đối chiếu thông số, dán trích đoạn có nguồn vào **Đối chiếu tài liệu gốc**. Chỉ dùng nội dung được phép gửi cho nhà cung cấp AI khi bấm **Phân tích AI**.
4. Mở **SEO Auditor**, đọc các tiêu chí cần xem lại. Có thể sang SERP từ chính bài này, chạy phân tích, rồi dùng **Biên tập dàn ý** hoặc **Biên tập bài nháp** để chuyển kết quả cùng dữ liệu đối thủ về bài.
5. Trong **Liên kết**, đồng bộ sitemap hoặc thêm mỗi dòng một URL và tiêu đề. Dùng chính cụm tiêu đề hoặc cụm từ trong slug ở vị trí tự nhiên trong bài. Bấm **Kiểm tra trang đích**, chọn URL truy cập được và chèn. URL cần cùng giao thức HTTPS và cùng host của dự án. Dùng địa chỉ đích cuối nếu website chuyển hướng.
6. Trong **Ảnh SEO**, nhập JPG, PNG hoặc WebP. Chọn kích thước, chế độ vừa khung, chất lượng và logo/khung PNG nếu cần. Xem lại kích thước và dung lượng thực. Sửa alt, chú thích và vị trí H2 theo ảnh gốc. Tải ZIP, kiểm tra ảnh đại diện và metadata trước khi chuyển CMS.
7. Trong **Duyệt bài**, tạo liên kết loại “Nhận xét và quyết định”. Chọn thời hạn và sao chép liên kết trước khi rời màn hình. Người nhận mở link, nhập tên, có thể chọn một đoạn để bình luận rồi duyệt hoặc yêu cầu sửa. Người viết bấm **Cập nhật phản hồi**. Tạo bản mới sau khi sửa và gửi link mới cho người duyệt.
8. Khi sẵn sàng, dùng **Tải Markdown**, **Xuất Word** hoặc **Bộ xuất bản**. Nếu bài đã thực sự đăng tại URL đích, ghi nhận trạng thái từ phần metadata của bản đã duyệt.

## Lưu trữ và quyền

| Dữ liệu / thao tác | Nơi xử lý và giới hạn |
|---|---|
| Dự án và kế hoạch | IndexedDB của trình duyệt, phân theo tài khoản hoặc khách. Tối đa 500 bài/dự án, 500 URL trong danh mục. Excel/CSV dùng để chuyển bảng kế hoạch. Khi nhập lại, trạng thái duyệt cần xác nhận theo phiên bản mới |
| Bản thảo | Tự lưu trên thiết bị. Thông báo cạnh tên dự án cho biết đã lưu hay lỗi. Nếu hai tab cùng sửa, giữ bản Markdown trước khi tải lại tab có xung đột |
| Ảnh | IndexedDB riêng theo mã bài. Tối đa 20 ảnh, 15 MB/tệp và 100 MB/bộ. Tải bản sao trước khi xóa dữ liệu trình duyệt |
| Phân tích AI | `POST /api/editor` gọi bộ xử lý LLM hiện hữu, kế thừa model, nhà cung cấp, xác thực và hạn mức. Mỗi yêu cầu gửi đến dịch vụ AI dùng một lượt Viết lại với khóa máy chủ. Kiểm tra cục bộ, chấp nhận và hoàn tác dùng được ngoại tuyến sau khi giao diện đã tải |
| Đồng bộ/kiểm tra URL | `POST /api/editorial-links`, quyền lấy URL hiện có. Mỗi lượt xác minh tối đa 12 đề xuất. Ưu tiên link có cụm anchor dài, khớp ngay trong văn bản |
| Chia sẻ | `POST /api/approvals`. Tạo link theo quyền `allowPublicReport` của gói dùng thử Pro, Pro, Premium, Agency hoặc quản trị. Logo và tên Agency theo quyền riêng. Mỗi bản tối đa 65.000 ký tự và 50 nhận xét trước quyết định cuối |
| Người duyệt | Trang riêng `/duyet/#review=…`. Người có link dùng được trong thời hạn 1, 3, 7, 14 hoặc 30 ngày và theo quyền đã cấp. Máy chủ lưu mã băm của token. Thu hồi/hết hạn đóng truy cập qua link. Người viết vẫn xem được lịch sử |
| Đổi máy | Tải bảng kế hoạch, từng bài viết và bộ ảnh để bàn giao. Lịch sử duyệt gắn với tài khoản và mã bài trên máy khởi tạo. 7.1.0 dành phần cộng tác trực tuyến cho các phiên bản gửi duyệt |

## Bản đồ mã nguồn

- `src/App.tsx` nối tab `#editorial`, đăng nhập, quyền gói và luồng chuyển bài với ba công cụ có sẵn.
- `src/editorial/Workspace.tsx` quản lý dự án, bài đang mở, IndexedDB, lựa chọn văn bản, handoff và hoàn tác. `model.ts` giữ kiểu dữ liệu, nhập bảng, trạng thái và so sánh từ khóa.
- `Plan.tsx`, `Audit.tsx`, `Links.tsx` và `linkSuggestions.ts` xử lý kế hoạch, bằng chứng SEO và vị trí chèn liên kết.
- `AIEditor.tsx` và `deep.ts` xử lý nhận xét, quote, đối chiếu dữ kiện và bản đề xuất. `Images.tsx`, `imageCanvas.ts`, `imageTools.ts`, `imageStore.ts` xử lý pixel, xuất file và phục hồi ảnh.
- `Approval.tsx` cung cấp cả giao diện người viết và người nhận. `publicReview.tsx` và `duyet/index.html` là điểm vào độc lập của người duyệt.
- `functions/api/approvals.ts` kiểm tra chủ sở hữu, quyền, hết hạn, phiên bản và quyết định ngay trong thao tác ghi. `migrations/0005_editorial_approvals.sql` thêm bảng `editorial_approvals`.
- `functions/api/editor.ts` và `functions/api/editorial-links.ts` chạy trên Cloudflare Pages Functions. `public/_headers` đặt chính sách cache, referrer và tài nguyên cho trang duyệt.

## Chạy và nghiệm thu lại

Dùng Node 22.13 trở lên có SQLite tích hợp, Chrome hoặc Chromium. Bản bàn giao đã chạy với Node 24 và Chrome trên Windows. Trong repo ở đúng phiên bản, chạy lần lượt:

```powershell
npm ci
npm run test:editorial
npm run build
npx wrangler pages functions build --outdir .wrangler/editorial-bundle
npx wrangler d1 migrations apply viet-humanizer-db --local
npx wrangler pages dev dist --ip 127.0.0.1 --port 5192
```

Trong một terminal khác, dùng bộ kiểm tra trình duyệt. Các ca tạo tài khoản dùng `tests/local-trial.mjs` để mở gói dùng thử trong D1 cục bộ, vì tài khoản mới chỉ có gói Free đến khi xác nhận email. Ca liên kết đọc sitemap và một trang công khai trên website thật.

```powershell
$env:EDITORIAL_TEST_URL = 'http://127.0.0.1:5192/'
node tests/editorial.browser.mjs
node tests/images.browser.mjs
node tests/approval.browser.mjs
node tests/links.browser.mjs
```

Kiểm thử AI có phản hồi nhà cung cấp được mô phỏng để kiểm tra cấu trúc dữ liệu, tính lượt, nguồn, phạm vi đoạn chọn và phản ứng khi có lỗi. Đánh giá chất lượng văn phong thực tế cần tập bài có brief và nguồn đã duyệt.

## Bảo mật và giới hạn từ 7.2.0

- Quyền quản trị cần đủ hai điều kiện: vai trò `admin` trong bảng `users` và email nằm trong danh sách quản trị. Danh sách lấy từ `DEFAULT_ADMIN_EMAILS` trong `functions/_lib/saas.ts` và biến `ADMIN_EMAILS` trên Cloudflare. Thao tác quản trị ghi vào `admin_audit_log`.
- Gói dùng thử mở sau khi nhập mã gửi qua email hoặc đăng nhập Google. Gửi mã cần khóa Resend, đặt ở biến `RESEND_API_KEY` hoặc trong trang quản trị. Nếu chưa có khóa này, người đăng ký bằng email phải đăng nhập Google để nhận dùng thử.
- Đăng ký, đăng nhập, lấy URL và sửa câu có giới hạn tần suất. Các mức nằm cạnh lệnh gọi `withinRateLimit` trong từng API. Mã lõi ở `functions/_lib/security.ts`.
- `/api/llm` chỉ nhận các bước viết lại đã định sẵn. Prompt được dựng trên máy chủ từ `src/engine/humanizerPrompts.ts`. Một lượt viết lại mở tối đa 1 bản nháp, 2 lần sửa, 1 lần phản biện và 1 lần chỉnh cục bộ trong 20 phút.

## Phát hành và phục hồi

- Nền ban đầu là commit `f7c9257`. Dự án Pages là `viet-humanizer-studio`, D1 là `viet-humanizer-db`, service binding AI là `GEMINI_RELAY`. Cấu hình khóa API và phiên đăng nhập tiếp tục dùng cơ chế hiện có.
- Đối với cơ sở dữ liệu production đã có bảng tài khoản nhưng thiếu lịch sử migration ban đầu, chỉ chạy `npx wrangler d1 execute viet-humanizer-db --remote --file migrations/0005_editorial_approvals.sql --yes`. SQL sử dụng `CREATE TABLE IF NOT EXISTS`.
- **Trước khi phát hành 7.2.0**, chạy `npx wrangler d1 execute viet-humanizer-db --remote --file migrations/0006_security_hardening.sql --yes`. Thiếu các bảng này thì đăng ký mới và viết lại bằng AI sẽ lỗi. SQL chỉ thêm bảng và chạy lại được.
- Push bản đã kiểm tra lên `main` để workflow GitHub Actions chạy kiểm thử, build và deploy. Khi triển khai thủ công qua kết nối Cloudflare đã được cấp, chạy `npm run build` rồi `npx wrangler pages deploy dist --project-name=viet-humanizer-studio --branch=main`. Đối chiếu commit và mở lại tên miền thật.
- Trong trường hợp cần quay lui giao diện, chọn deployment trước đó trong Cloudflare Pages. Bản production ngay trước 7.1.0 là `2d0de495-a429-4a54-9305-5fa639296fc0`. Giữ lại bảng duyệt và dữ liệu người dùng khi rollback. Hoàn tác mã tương ứng trong Git trước lần phát hành kế tiếp.
