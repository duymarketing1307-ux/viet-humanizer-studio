# Báo Cáo Tester Retest — round-014

- **Vai trò**: Tester (Retest)
- **Vòng**: `round-014`
- **Thời điểm**: `2027-01-02 11:47 +07:00`
- **URL & Build đã đối chiếu**:
  - URL đầu vào: `http://127.0.0.1:5192` → URL sau redirect: `http://127.0.0.1:5192/` (`HTTP 200`)
  - Bundle thực tế tải trên trình duyệt: `dist/assets/main-BFG2sJGJ.js`, `dist/assets/styles-BlSGppIC.css`, `dist/assets/Workspace-CKCkfrJ6.js`, `dist/assets/Approval-Ch-EtRaz.js` (khớp 100% với bản build cuối của `round-014-code`, gồm bổ sung giữ chuẩn đơn `<h1>` trên `PublicReportView` sau khi bộ hồi quy `tests/scorecard.browser.mjs` phát hiện 2 thẻ `<h1>`)
- **Kiểm soát Cache / Service Worker**: Chạy trong profile Chromium sạch + hard reload (`page.reload`); `navigator.serviceWorker.getRegistrations()` = `0` registration.
- **Cấu hình thực tế**:
  - Chromium Desktop `1440x900` (Viewport)
  - Chromium Tablet `768x1024` (**Mô phỏng viewport**, không phải thiết bị thật)
  - Chromium Mobile `390x844` (**Mô phỏng viewport**, không phải thiết bị thật)
  - Chromium Mobile `360x800` (**Mô phỏng viewport**, không phải thiết bị thật)

## 1. Kết quả kiểm tra lại từng lỗi

### BUG-047 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Ở trạng thái chưa chạy Viết lại (`!result`), sau khi bấm `Tạo link duyệt bài`, API trả `201 Created`, khung `.share-link-banner` hiện rõ ngay dưới thanh hành động chứa đúng `<input readOnly>` với URL `http://127.0.0.1:5192/#report=rpt_...`, nút `Copy link`, nút `Mở xem trước` (`target="_blank"`) và nút đóng `×`.
- **Kết quả hồi quy**: Bấm `Xóa trắng` làm ẩn banner link cũ (`count === 0`). Không tràn ngang trên Mobile `390x844` & `360x800`.
- **Bằng chứng đã làm sạch**: `bannerVisible: true`, `matchesUrl: true`, `hasCopyBtn: true`, `hasPreviewLink: true`, ảnh chụp `02-share-link-banner-and-success-toast.png`.

### BUG-048 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Toàn bộ thông báo `.toast` hiển thị cố định tại **góc trên bên phải** (`y = 20px`, `right = 1420px`, `z-index: 1100`) tách biệt hoàn toàn khỏi nút Zalo góc dưới-phải (`toastOverlapsZalo: false`) trên mọi cấu hình `1440x900`, `768x1024`, `390x844`, `360x800`.
- **Màu sắc & trạng thái**: Xác minh thực tế đủ 4 màu riêng biệt:
  - `success` (xanh lục, `role="status"`): tạo link / sao chép / xuất file thành công.
  - `warning` (vàng cam, `role="status"`): bấm `Kiểm tra nhanh` khi ô trống.
  - `error` (đỏ tươi, `role="alert"`): tải tệp định dạng `.xyz` không hỗ trợ.
  - `info` (xanh dương/chàm, `role="status"`): bấm `Dùng bài mẫu BĐS` (không cần `force: true`, hết rung vị trí).
- **Tương tác**: Nút đóng `×` (`Đóng thông báo`) tắt toast ngay lập tức; `PublicReportView` cũng hiển thị toast góc trên-phải không chạm Zalo.
- **Bằng chứng đã làm sạch**: Ảnh chụp `01-toast-warning-top-right.png`, `02-share-link-banner-and-success-toast.png`, `03-public-report-fixed.png`, `04-mobile-390-fixed.png`.

### BUG-049 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT —
  - File Word thuần (`Xuất Word bài viết (.docx)` → `...docx`) và Word kèm Scorecard (`...scorecard.docx`) giải nén XML xác nhận đúng `<w:pStyle w:val="Heading1"/>` (`1`), `Heading2` (`2`), `Heading3` (`1`), `Heading4` (`1`), có `<w:outlineLvl w:val="0"/>`..`3` trong cả `document.xml` lẫn `styles.xml`, có `<w:tbl>`, `<w:hyperlink>`, `<w:numPr>`, `0` Heading giả từ khung Scorecard, `0` ký tự Markdown thô lọt vào văn bản, `0` nhãn cũ `v6.0`/`-v6.docx`.
  - File Word xuất từ `Content Studio` giữ đúng `Tiêu đề SEO` làm `Heading1` duy nhất (`Heading1 === 1`).
  - Nút `Copy dán Word / Docs (Giữ H1/H2)` ở màn hình chính, `Content Studio`, `PublishKitModal` và `PublicReportView` đều ghi Rich HTML (`text/html`) giữ trọn `<h1>` (không cắt cụt 75 ký tự), `<h2>`, `<h3>`, `<h4>`, `<ul>`, `<ol>`, `<table>`, `<blockquote>`, `<strong>`, `<em>`, `<a>`.
  - `Xuất PDF Scorecard` tạo đúng `h1=1, h2=2, h3=1, h4=1, table=1, ol=1, ul=1`, `hasV6: false`.
- **Unit test tự động**: `npm.cmd run test:editorial` đạt **65/65** (gồm 4 ca mới trong `tests/rich-format.test.mjs`).

### BUG-050 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Trên trang báo cáo `#report=rpt_...`: 5 thanh tiến trình `.ax-fill` hiển thị đủ màu & kích thước (`allBarsVisible: true`), header gọn 1 hàng (`topbarSingleRow: true`), trang giữ đúng 1 thẻ `<h1>` chuẩn SEO (`pageH1Count: 1`), thân bài hiển thị định dạng giàu ngữ nghĩa (`h1InBox: 1, h2InBox: 2, h3InBox: 1, h4InBox: 1, tableInBox: 1, olInBox: 1, ulInBox: 1, blockquoteInBox: 1, hasRawHashes: false`), nút `Copy dán Google Docs / Word` & `Tải Word (.docx)` hoạt động mượt.
- **Bằng chứng đã làm sạch**: Ảnh chụp `03-public-report-fixed.png`.

### BUG-051 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Khi mở lại mục Lịch sử có `finalText`, khung `#humanizer-output-textarea` hiện ngay trên màn hình với đúng nội dung `# Bản hoàn chỉnh đã viết lại`, đồng bộ 100% giữa nội dung đang xem và nội dung xuất bản.

### BUG-052 -> `VERIFIED`
- **Kết quả ca tái hiện gốc**: ĐẠT — Focus nút `Lịch sử` → mở `HistoryModal` → nhấn `Escape` → `document.activeElement` trả về đúng nút `Lịch sử (1)`.

## 2. Kết quả bộ kiểm tra hồi quy toàn hệ thống

| Bộ kiểm tra | Kết quả | Chi tiết |
| :--- | :--- | :--- |
| `npm.cmd run build` (`tsc --noEmit && vite build`) | PASS | `0` lỗi TypeScript/Vite |
| `npm.cmd run test:editorial` (`tests/*.test.mjs`) | PASS | **65/65** ca logic & XML `.docx` đạt |
| `round014_retest.mjs` (Playwright Chrome) | PASS | `6/6` lỗi `VERIFIED`, `0` Console error, `0` Page error, `0` Network `>=400`, `0px` tràn ngang trên 4 viewport |
| `node tests/scorecard.browser.mjs` | PASS | Nhập PDF, 2 link duyệt bài mở ở phiên khách, tách bạch điểm đạo văn giữa 2 bài, in PDF Scorecard |
| `node tests/approval.browser.mjs` | PASS | Quy trình 2 người duyệt bài `/duyet/#review=...` trên mobile `360x800`, nhận xét, duyệt, so sánh, thu hồi |

## 3. Đánh giá điều kiện hoàn tất & Khoảng trống còn lại

- **Đã xác minh thực tế**: `6/6` lỗi (`BUG-047`..`BUG-052`) đạt `VERIFIED` trên Local Cloudflare Pages + D1 local (`http://127.0.0.1:5192/`, bundle `main-BFG2sJGJ.js` / `styles-BlSGppIC.css`) qua Chromium Desktop `1440x900`, Tablet `768x1024` (mô phỏng), Mobile `390x844` & `360x800` (mô phỏng).
- **Chưa xác minh / Khoảng trống**:
  - Thiết bị di động vật lý (iOS Safari / Android Chrome) và trình duyệt Firefox Desktop.
  - Thao tác dán thực tế (`Ctrl+V`) vào ứng dụng Microsoft Word Desktop và Google Docs trực tuyến (đã xác minh đầy đủ cấu trúc OOXML `Heading1`–`Heading4` + `<w:outlineLvl>` bên trong tệp `.docx` và cấu trúc `text/html` trong Clipboard API).
  - Triển khai & kiểm tra trên production `https://viethumanizer.io.vn/` (chưa push/deploy vì chờ xác nhận phát hành của người dùng).
- **Trạng thái vòng**: Hoàn tất trong phạm vi local (`DONE`).
