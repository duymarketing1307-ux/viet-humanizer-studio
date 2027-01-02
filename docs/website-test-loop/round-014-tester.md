# Báo Cáo Tester — round-014

- **Vai trò**: Tester
- **Vòng**: `round-014`
- **Thời điểm quan sát**: `2027-01-02 11:28 +07:00`
- **Môi trường**: Local Cloudflare Pages + D1 local (`npx wrangler pages dev dist --port 5192`)
- **URL đầu vào**: `http://127.0.0.1:5192`
- **URL quan sát được sau redirect**: `http://127.0.0.1:5192/` (`HTTP 200`)
- **Thông tin build**: `viet-humanizer-studio-web` `v7.3.15`, commit `8e147e4`
- **Cấu hình đã kiểm tra**:
  - Chromium Desktop `1440x900` (Viewport)
  - Chromium Tablet `768x1024` (**Mô phỏng viewport**, không phải thiết bị thật)
  - Chromium Mobile `390x844` (**Mô phỏng viewport**, không phải thiết bị thật)
  - Chromium Mobile `360x800` (**Mô phỏng viewport**, không phải thiết bị thật)
- **Cấu hình chưa kiểm tra**: Thiết bị thật iOS Safari, thiết bị thật Android Chrome, Firefox Desktop, đăng ký/thanh toán/ghi dữ liệu trực tiếp lên production `https://viethumanizer.io.vn/` (chủ động tách khỏi production để bảo toàn dữ liệu thật).
- **Tài khoản / Vai trò test**: Tài khoản thử nghiệm dùng một lần (`qa-*@example.test`) kích hoạt gói `trial` trên D1 local + phiên khách (`guest`) khi mở link báo cáo/duyệt công khai.

## 1. Phạm vi và các ca đã chạy

| Mã ca | Nhóm kiểm thử | Cấu hình | Mô tả ngắn | Kết quả | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | Hành trình chính (Ưu tiên #1) | Desktop `1440x900` | Dán bài → Kiểm tra nhanh → bấm `Tạo link duyệt bài` (trạng thái chưa chạy Viết lại) và kiểm tra hiển thị link trên UI | FAIL | Mở `BUG-047` (`P1`) |
| TC-02 | Giao diện thông báo & Responsive (Ưu tiên #2) | Desktop `1440x900`, Tablet `768x1024`, Mobile `390x844` & `360x800` (Mô phỏng) | Kiểm tra vị trí, z-index, va chạm với nút Zalo nổi và phân biệt màu trạng thái của `.toast` | FAIL | Mở `BUG-048` (`P1`) |
| TC-03 | Xuất Word `.docx`, PDF Scorecard & Copy giữ định dạng (Ưu tiên #3) | Desktop `1440x900` | Xuất `.docx` từ tab Viết lại & Content Studio, mở XML kiểm tra `Heading1`–`Heading4`/lists/tables/bold/italic/links, kiểm tra PDF Scorecard và các nút Copy sang Word / Google Docs | FAIL | Mở `BUG-049` (`P1`) |
| TC-04 | Trang báo cáo công khai `#report=...` | Desktop `1440x900` | Mở link `#report=rpt_...` ở phiên khách, kiểm tra thanh tiến trình 5 trục, header, định dạng bài viết và nút Copy Google Docs | FAIL | Mở `BUG-050` (`P2`) |
| TC-05 | Lịch sử bài viết (`HistoryModal`) | Desktop `1440x900` | Lưu & bấm `Mở lại` bài có `finalText` từ Lịch sử, kiểm tra đồng bộ giữa khung soạn thảo và nội dung xuất | FAIL | Mở `BUG-051` (`P2`) |
| TC-06 | Bàn phím & Focus (`Modals A11y`) | Desktop `1440x900` | Kiểm tra `role="dialog"`, `aria-modal`, đóng bằng `Escape` và khôi phục focus cho `BrandVoiceModal`, `HistoryModal`, `PricingModal`, `AccountModal`, `PublishKitModal` | FAIL | `HistoryModal` rơi focus về `BODY` → mở `BUG-052` (`P2`) |
| TC-07 | Content Studio Duyệt bài (`/duyet/#review=...`) | Desktop `1440x900` | Tạo link `/duyet/#review=...`, mở trang duyệt công khai và xác minh hoạt động | PASS | Hoạt động đúng luồng chọn đoạn theo character offset |
| TC-08 | Điều hướng, Back/Forward & báo cáo 404 | Desktop `1440x900` | Chuyển tab `#plagiarism` ↔ `#serp`, bấm Back, mở `#report=rpt_khongtontai123` | PASS | Khôi phục tab `#plagiarism`, hiển thị `.error-box` đúng |
| TC-09 | Kiểm tra Đạo văn trực tiếp & Console/Network/SEO | Desktop `1440x900`, Mobile `390x844` & `360x800` | Đối chiếu nguồn trực tiếp, kiểm tra tràn ngang (`0px`), Console (`0` lỗi), Network (`0` lỗi `>=400`), Service Worker (`0` registration), thẻ SEO cơ bản | PASS | Không có lỗi Console/Network hoặc tràn ngang |

## 2. Lỗi xác nhận (Confirmed Bugs)

### BUG-047: Bấm "Tạo link duyệt bài" khi chưa chạy Viết lại không hiển thị đường dẫn duyệt bài trên giao diện

- **ID**: `BUG-047`
- **Mức độ**: `P1`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local Pages `http://127.0.0.1:5192/`, `v7.3.15` (`8e147e4`), Chromium Desktop `1440x900`, lúc `2027-01-02 11:28 +07:00`
- **Điều kiện tiên quyết**: Đã đăng nhập tài khoản gói dùng thử Pro (`trial`) hoặc cao hơn; có nội dung bài viết trong khung bên trái và đã chấm điểm 5 trục (chưa bấm `Viết lại tự nhiên`, tức `result === null`).
- **Các bước tái hiện**:
  1. Dán bài viết mẫu vào ô `Nội dung gốc cần xử lý` rồi bấm `Kiểm tra nhanh`.
  2. Bấm nút `Tạo link duyệt bài` ở thanh hành động dưới biểu đồ 5 trục.
- **Kết quả thực tế**: API `POST /api/reports` trả `201 Created` kèm `shareUrl`, toast bị nút Zalo che mất phần đuôi, và **trên toàn bộ giao diện không xuất hiện khung/link báo cáo duyệt bài nào** (`bannerExistsInDom: false`, `bodyContainsShareUrl: false`). Người dùng không nhìn thấy đường dẫn vừa tạo, không có nút mở xem trước hay nút sao chép lại.
- **Kết quả mong đợi**: Ngay sau khi tạo link thành công (ở cả trạng thái trước và sau khi Viết lại), giao diện phải hiển thị rõ hộp/banner chứa đường dẫn duyệt bài đầy đủ, nút `Copy link`, nút `Mở xem trước` và thời hạn hiệu lực; đồng thời tự xóa link cũ khi người dùng nạp bài mới hoặc bấm `Xóa trắng`.
- **Tác động**: Khiến người dùng lầm tưởng tính năng `Tạo link duyệt bài` bị hỏng hoàn toàn; nếu trình duyệt chặn quyền clipboard thì mất luôn link vừa tạo.
- **Bằng chứng đã làm sạch**:
  - Network: `POST /api/reports -> 201 Created` (cookie đã che `[REDACTED]`).
  - DOM: `bannerExistsInDom: false`, `bodyContainsShareUrl: false`.
  - Ảnh chụp: `02-create-report-no-banner-desktop.png` trong thư mục scratch phiên làm việc.

### BUG-048: Thông báo Toast ở góc dưới-phải bị nút Zalo nổi che khuất, thiếu màu theo trạng thái, lỗi chồng timer và thiếu ARIA live

- **ID**: `BUG-048`
- **Mức độ**: `P1`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local Pages `http://127.0.0.1:5192/`, `v7.3.15` (`8e147e4`), Chromium Desktop `1440x900` & Tablet `768x1024` (Mô phỏng), lúc `2027-01-02 11:28 +07:00`
- **Điều kiện tiên quyết**: Mở trang chủ hoặc trang báo cáo công khai `#report=...` trên màn hình `> 640px`.
- **Các bước tái hiện**:
  1. Thực hiện bất kỳ thao tác nào phát thông báo (ví dụ: bấm `Dùng bài mẫu BĐS`, `Kiểm tra nhanh`, `Tạo link duyệt bài`, hoặc `Copy dán Google Docs`).
  2. Quan sát góc dưới bên phải màn hình.
- **Kết quả thực tế**:
  - Trên Desktop `1440x900`: `.toast` nằm tại `x=982..1416, y=828..876` (`z-index: 60`) bị `.floating-zalo-btn` tại `x=1224..1422, y=839..882` (`z-index: 90`) đè trực tiếp lên nửa bên phải.
  - Trên Tablet `768x1024`: `.toast` (`x=420..744, y=952..1000`) vẫn bị `.floating-zalo-btn` (`x=689..750, y=961..1006`) che.
  - Mọi thông báo chỉ dùng một màu nền tối duy nhất `rgb(40, 44, 50)`, không phân biệt màu trạng thái (thành công / lỗi / cảnh báo / thông tin), không có `role="status"` / `aria-live`, không có nút đóng nhanh, và khi bắn 2 thông báo liên tiếp trong 2,4 giây thì timer cũ làm tắt sớm thông báo mới.
- **Kết quả mong đợi**: Thông báo được đặt ở **góc trên bên phải màn hình** (`top-right`), tách hoàn toàn khỏi nút Zalo (góc dưới-phải), nổi bật trên cả modal (`z-index` cao hơn backdrop), có **màu sắc + icon riêng theo từng trạng thái** (`success`, `error`, `warning`, `info`), có `role="status"`/`aria-live="polite"`, nút đóng thủ công và quản lý timer sạch sẽ.
- **Tác động**: Che mất phản hồi thao tác quan trọng của người dùng trên mọi màn hình desktop/tablet.
- **Bằng chứng đã làm sạch**:
  - Geometry đo từ trình duyệt: `toastOverlapsZalo: true` trên `1440x900` và `768x1024`; `toastRole: null`, `toastBg: "rgb(40, 44, 50)"`, `toastZIndex: "60" < zaloZIndex: "90"`.
  - Ảnh chụp: `01-toast-zalo-overlap-desktop.png`, `02-create-report-no-banner-desktop.png`, `03-public-report-raw-markdown.png`.

### BUG-049: Xuất file Word (`.docx`), PDF Scorecard và các thao tác Copy chưa giữ trọn định dạng bài viết (H1–H4, in đậm/nghiêng, danh sách, bảng, liên kết) để copy/paste sang Word & Google Docs

- **ID**: `BUG-049`
- **Mức độ**: `P1`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local Pages `http://127.0.0.1:5192/`, `v7.3.15` (`8e147e4`), Chromium Desktop `1440x900`, lúc `2027-01-02 11:28 +07:00`
- **Điều kiện tiên quyết**: Bài viết mẫu có cấu trúc chuẩn SEO gồm `# H1`, `## H2`, `### **H3**`, `#### H4`, `H2: ...`, danh sách gạch đầu dòng có `**in đậm**`, `*in nghiêng*`, `[liên kết](https://...)`, danh sách đánh số `1. ...`, bảng Markdown và trích dẫn `> ...`.
- **Các bước tái hiện**:
  1. Bấm `Xuất Word (.docx) + Scorecard` ở tab `Viết lại tự nhiên` và mở `word/document.xml` & `word/styles.xml`.
  2. Sang tab `Biên tập chuyên sâu` (Content Studio), nhập `Tiêu đề SEO` + nội dung có `## H2`, bấm `Xuất Word`.
  3. Bấm `Xuất PDF Scorecard`, mở `Xuất bản WordPress & SEO Kit` → bấm `Copy dán vào Google Docs (Giữ H1/H2)` và kiểm tra các nút Copy ở màn hình chính / Content Studio / SERP Studio.
- **Kết quả thực tế**:
  - **Trong file `.docx` xuất ra**:
    - `word/styles.xml` thiếu `<w:outlineLvl>` trên `Heading1`–`Heading4`, dễ làm mất cấp mục lục khi mở/import vào Google Docs hoặc Word Navigation Pane.
    - Nhãn phụ `TOÀN VĂN BÀI VIẾT HOÀN CHỈNH` bị gán `Heading1` và `CHECKLIST HẬU KIỂM` bị gán `Heading2` làm ô nhiễm cấu trúc H1/H2 của bài viết (xuất hiện 2 `Heading1`).
    - Lọt nguyên ký tự Markdown thô vào văn bản Word: `#### ` thành đoạn `Normal`, `### **...**` còn nguyên `**`, dòng kiểu `H2: ...` thành `Normal`, `*930 triệu USD*` còn nguyên `*`, `[thông tin công bố](https://...)` không thành hyperlink, danh sách `1. ...` không thành danh sách đánh số, bảng Markdown thành các dòng chữ chứa `| --- |`, blockquote giữ nguyên `>`.
    - Trong `Content Studio`, `Tiêu đề SEO` (H1 riêng của bài) bị bỏ sót hoàn toàn khỏi thân bài `.docx` (`containsStudioH1TitleInBody: false`).
    - Tệp Word & PDF vẫn ghi nhãn cũ `v6.0` và đuôi tên tệp `-v6.docx`.
  - **Trong các nút Copy / Xuất bản & PDF Scorecard**:
    - Màn hình chính (cả trước và sau Viết lại), `Content Studio` và `SERP Studio` thiếu nút một chạm `Copy dán Word / Google Docs (Giữ H1/H2)` bằng Rich HTML Clipboard; nút Copy hiện tại chỉ sao chép Markdown thô (`#`, `##`) hoặc xóa sạch toàn bộ định dạng (`Plain Text`).
    - `PublishKitModal` cắt cụt tiêu đề H1 ở 75 ký tự (`metaTitleTruncatedFullH1: true`) khi copy sang Google Docs và không chuyển đổi `####`, `H1:`/`H2:`, `<ol>`, `<table>`, `<blockquote>`.
    - `Xuất PDF Scorecard` cũng để lọt `#### `, bảng ống `| ... |`, liên kết Markdown thô và chưa tạo `<ul>`/`<ol>`/`<table>` thực.
- **Kết quả mong đợi**:
  - File `.docx` (bao gồm cả xuất kèm Scorecard, xuất sạch chỉ bài viết hoặc xuất từ Content Studio / SERP Brief) dùng đúng style `Heading 1`..`Heading 4` có `outlineLevel` chuẩn OOXML chỉ cho tiêu đề thật của bài viết (không gắn `Heading1`/`Heading2` cho tiêu đề khung Scorecard), giữ nguyên `H1` từ `Tiêu đề SEO` của Content Studio, xử lý sạch `####`, `H1:`/`H2:`/`H3:`, in đậm/nghiêng, hyperlink bấm được, danh sách gạch đầu dòng/đánh số, bảng thật và blockquote.
  - Mọi điểm Copy/Xuất bản chính (màn hình Viết lại, Content Studio, PublishKit, PublicReportView, SERP Studio) đều có thao tác sao chép Rich HTML + Plain Text giữ chuẩn `H1`–`H4`, in đậm/nghiêng, danh sách, bảng để `Ctrl+V` thẳng sang Microsoft Word hoặc Google Docs không bị vỡ định dạng.
- **Tác động**: Gây bất tiện trực tiếp cho quy trình bàn giao, copy/paste bài viết SEO sang Word, Google Docs và CMS.
- **Bằng chứng đã làm sạch**:
  - Kiểm định XML `.docx`: `leakedRawH4Hashes: true`, `leakedRawBoldStarsInHeading: true`, `leakedRawItalicStars: true`, `leakedRawMdLink: true`, `leakedRawPipeTable: true`, `leakedRawH2ColonPrefix: true`, `pollutedWrapperH1Count: 2`, `containsStudioH1TitleInBody: false`.
  - Kiểm định PDF Scorecard: `h4Count: 0`, `ulCount: 0`, `olCount: 0`, `tableCount: 0`, `hasLeakedH4: true`, `hasLeakedPipeTable: true`.

### BUG-050: Trang báo cáo công khai `#report=...` ẩn mất thanh tiến trình 5 trục, lệch bố cục header và hiển thị bài viết dạng Markdown thô

- **ID**: `BUG-050`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local Pages `http://127.0.0.1:5192/#report=rpt_...`, `v7.3.15` (`8e147e4`), Chromium Desktop `1440x900`, lúc `2027-01-02 11:29 +07:00`
- **Các bước tái hiện**:
  1. Tạo link duyệt bài công khai rồi mở URL `#report=rpt_...` trong tab mới.
  2. Quan sát thanh topbar, 5 thẻ điểm trục và khung `Toàn văn bài viết bàn giao duyệt đăng`.
- **Kết quả thực tế**:
  - 5 thẻ điểm trục không có thanh màu tiến trình và điểm số rớt xuống dòng dưới vì JSX dùng class không tồn tại (`.axis-top`, `.axis-name`, `.axis-score`, `.axis-bar`, `.axis-fill`).
  - Nút `Mở công cụ Viet Humanizer` rớt xuống dòng dưới bên trái trên Desktop.
  - Khung nội dung bài viết hiển thị nguyên văn `#`, `##`, `**...**` (`showsRawMarkdownHashes: true`, `hasFormattedH2InBox: false`), còn nút `Copy dán Google Docs / Word` ghép trực tiếp `<h1>${report.title}</h1>` không escape HTML và cắt cụt H1 dài.
- **Kết quả mong đợi**: Header căn gọn 1 hàng trên Desktop, 5 thẻ trục hiện đủ thanh tiến trình màu chuẩn, khung bài viết hiển thị định dạng đọc chuẩn H1–H4/bảng/danh sách rõ ràng và sao chép sang Word/Google Docs an toàn (đã escape HTML, giữ trọn H1–H4).
- **Tác động**: Giảm tính chuyên nghiệp khi gửi link báo cáo cho sếp/khách hàng duyệt bài.
- **Bằng chứng đã làm sạch**: Ảnh chụp `03-public-report-raw-markdown.png`, JSON `hasFormattedH2InBox: false`, `showsRawMarkdownHashes: true`.

### BUG-051: Mở lại bài từ Lịch sử (`HistoryModal`) ẩn mất bản hoàn chỉnh nhưng vẫn âm thầm xuất bản/export bản ẩn đó

- **ID**: `BUG-051`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local Pages `http://127.0.0.1:5192/`, `v7.3.15` (`8e147e4`), Chromium Desktop `1440x900`, lúc `2027-01-02 11:30 +07:00`
- **Các bước tái hiện**:
  1. Có 1 mục trong `Lịch sử` gồm cả `sourceText` (`# Bản gốc cũ...`) và `finalText` (`# Bản hoàn chỉnh đã viết lại...`).
  2. Mở `Lịch sử` → bấm `Mở lại`.
  3. Quan sát khung soạn thảo hiển thị rồi bấm `Xuất bản WordPress & SEO Kit` (hoặc `Xuất Word` / `Tạo link duyệt bài`).
- **Kết quả thực tế**: Giao diện chỉ hiển thị `# Bản gốc cũ` ở khung trái (`#humanizer-output-textarea` không xuất hiện vì `result` bị đặt `null`), nhưng `editedOutput` vẫn âm thầm giữ `# Bản hoàn chỉnh đã viết lại`, khiến toàn bộ thao tác xuất bản/Word/PDF/link duyệt bài lấy nội dung bị ẩn này (`pkTitle: "Bản hoàn chỉnh đã viết lại"`).
- **Kết quả mong đợi**: Khi mở lại mục lịch sử có `finalText`, hệ thống phải khôi phục đầy đủ trạng thái hiển thị kết quả (`result` + `editedOutput`) hoặc nạp bản hoàn chỉnh trực tiếp vào khung nhìn thấy được để WYSIWYG nhất quán 100% giữa nội dung đang xem và nội dung xuất ra.
- **Tác động**: Gây nhầm lẫn nghiêm trọng: người dùng sửa ở khung trái nhưng file xuất ra vẫn là văn bản ẩn cũ.
- **Bằng chứng đã làm sạch**: Output trình duyệt `{"leftVal":"# Bản gốc cũ...","outExists":0,"pkTitle":"Bản hoàn chỉnh đã viết lại"}`.

### BUG-052: `HistoryModal` không khôi phục focus về nút kích hoạt sau khi đóng bằng phím `Escape`

- **ID**: `BUG-052`
- **Mức độ**: `P2`
- **Trạng thái**: `OPEN`
- **Môi trường / URL / Build**: Local Pages `http://127.0.0.1:5192/`, `v7.3.15` (`8e147e4`), Chromium Desktop `1440x900`, lúc `2027-01-02 11:30 +07:00`
- **Các bước tái hiện**:
  1. Focus vào nút `Lịch sử` trên thanh topbar và bấm mở `HistoryModal`.
  2. Nhấn phím `Escape` để đóng hộp thoại.
- **Kết quả thực tế**: Hộp thoại đóng nhưng `document.activeElement` rơi về `BODY`.
- **Kết quả mong đợi**: Focus được trả về đúng phần tử đã mở modal trước đó (nhất quán với `BrandVoiceModal`, `PricingModal`, `AccountModal`, `PublishKitModal`).
- **Tác động**: Gián đoạn điều hướng bàn phím cho người dùng thao tác không dùng chuột.
- **Bằng chứng đã làm sạch**: `modalsA11y.History.activeTagAfterClose: "BODY:..."`.

## 3. Nghi vấn (Suspected / Needs Triage)

- Nút `.suggest-pill` (`Dùng bài mẫu BĐS`) gắn animation vô hạn (`suggestGlow` + `suggestSheen`) khiến kiểm tra độ ổn định vị trí của Playwright báo `element is not stable` nếu không tắt animation hoặc không dùng `box-shadow`/opacity thuần; cần rà CSS keyframes để đảm bảo không dịch chuyển layout/transform trên nút tương tác.

## 4. Ca chưa chạy / Khoảng trống (Not Run / Gaps)

- Chưa chạy gọi LLM thật (Viết lại tự nhiên full pipeline / SERP live) do môi trường local không gắn `GEMINI_API_KEY` / `SERPER_API_KEY` (không phát sinh chi phí hay ghi dữ liệu thật).
- Chưa kiểm thử trên thiết bị vật lý iOS Safari, Android Chrome và trình duyệt Firefox Desktop.
- Chưa chạy ghi/deploy lên production `https://viethumanizer.io.vn/` (tuân thủ nguyên tắc an toàn: chỉ chạy trên local + D1 local cho tới khi người dùng xác nhận deploy).

## 5. Cải tiến đề xuất (Improvements)

- Cung cấp tùy chọn **Xuất Word chỉ bài viết sạch (.docx)** bên cạnh **Xuất Word (.docx) + Scorecard** để người dùng có thể gửi file Word sạch (chỉ nội dung H1/H2/H3) cho bộ phận đăng bài hoặc dán sang Google Docs mà không cần xóa bảng điểm Scorecard phía trên.
- Bổ sung nút `Copy dán Word / Docs (Giữ H1/H2)` ngay tại trang duyệt bài công khai `/duyet/#review=...` (giữ nguyên `<article ref={content}>` để không ảnh hưởng chọn đoạn theo vị trí ký tự).

## 6. Bàn giao bước tiếp theo

- **Chuyển cho**: `Planner` (chế độ `Full loop` trên repo web cục bộ)
- **Danh sách lỗi bàn giao**: `BUG-047`, `BUG-048`, `BUG-049`, `BUG-050`, `BUG-051`, `BUG-052` (`OPEN`)
- **Điều kiện tiếp tục**: Đối chiếu mã nguồn, lập kế hoạch sửa chi tiết (`round-014-planner.md`) và bàn giao sang `Code`.
