# Báo Cáo Planner — round-014

- **Vai trò**: Planner
- **Vòng**: `round-014`
- **Thời điểm**: `2027-01-02 11:34 +07:00`
- **Đầu vào đã đối chiếu**: `docs/website-test-loop/round-014-tester.md`, `docs/website-test-loop/BUGS.md`, repo `viet-humanizer-web` tại `v7.3.15` (commit `8e147e4`)

## 1. Tổng hợp phân loại & Gộp lỗi trùng

- **Sẵn sàng bàn giao cho Code (`PLANNED`)**: `BUG-047`, `BUG-048`, `BUG-049`, `BUG-050`, `BUG-051`, `BUG-052`
- **Bị chặn (`BLOCKED`)**: Không có.
- **Lỗi trùng đã gộp**: Không có.

## 2. Kế hoạch chi tiết theo từng lỗi

### BUG-047: Bấm "Tạo link duyệt bài" khi chưa chạy Viết lại không hiển thị đường dẫn duyệt bài trên giao diện

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: **Đã xác minh** — `src/App.tsx:1558-1578` chỉ render `{lastShareUrl && <div className="share-link-banner">...</div>}` bên trong nhánh `{result && (...)}`. Khi người dùng bấm `Tạo link duyệt bài` ở thanh `.export-bar` (`src/App.tsx:1582-1614`, lúc `!result`), state `lastShareUrl` có được cập nhật nhưng không có phần tử nào hiển thị nó trên DOM. Đồng thời `lastShareUrl` không được xóa khi nạp bài mẫu, nhập tệp, xóa trắng hoặc đổi nội dung.
- **Hướng sửa**:
  1. Tách khối hiển thị `lastShareUrl` ra ngoài nhánh `{result && ...}` để hiển thị ngay dưới cả `.panel-foot` (sau Viết lại) lẫn `.export-bar` (trước Viết lại).
  2. Nâng cấp `.share-link-banner` thành thẻ rõ ràng có ô `<input readOnly>` chọn toàn bộ link khi focus, nút `Copy link`, nút `Mở xem trước` (`target="_blank"`), nút đóng `×`, tự cuộn vào vùng nhìn thấy (`scrollIntoView`), và thông báo rõ trạng thái sao chép clipboard.
  3. Đặt `setLastShareUrl(null)` khi nạp bài mẫu, nhập file, bấm `Xóa trắng`, khôi phục từ Lịch sử hoặc nhận bài từ tab khác.
- **Thành phần bị ảnh hưởng**: `src/App.tsx`, `src/styles.css`.
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**:
  1. Dán bài → bấm `Kiểm tra nhanh` → bấm `Tạo link duyệt bài` (chưa bấm Viết lại): `.share-link-banner` hiện ngay trên DOM chứa đúng URL `#report=rpt_...`, có nút `Copy link` và `Mở xem trước`.
  2. Bấm `Mở xem trước` mở đúng trang báo cáo công khai.
  3. Bấm `Xóa trắng` hoặc `Dùng bài mẫu BĐS` làm ẩn link cũ.
- **Phạm vi hồi quy**: Tạo link ở cả trạng thái trước và sau Viết lại; Mobile `390x844` & `360x800` không tràn ngang.

### BUG-048: Thông báo Toast ở góc dưới-phải bị nút Zalo nổi che khuất, thiếu màu trạng thái, lỗi chồng timer và thiếu ARIA live

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: **Đã xác minh** — `src/styles.css:1415-1439` đặt `.toast` tại `bottom: 24px; right: 24px; z-index: 60` cùng góc với `.floating-zalo-btn` (`src/styles.css:3926-3930`, `bottom: 18px; right: 18px; z-index: 90`). `src/App.tsx:358,421-424` lưu `toast` dạng chuỗi đơn không phân loại trạng thái, không có `toastTimerRef` hủy timeout cũ, không có `role="status"`/`aria-live` và lặp lại JSX ở cả `PublicReportView` lẫn giao diện chính.
- **Hướng sửa**:
  1. Tạo thành phần `src/components/ToastNotice.tsx` hỗ trợ 4 trạng thái màu nổi bật (`success` xanh lục, `error` đỏ tươi, `warning` vàng cam, `info` xanh dương/chàm) kèm icon Lucide riêng, nút đóng thủ công `×`, và `role="status"` / `role="alert"` + `aria-live`.
  2. Cố định vị trí ở **góc trên bên phải màn hình** (`top: 20px; right: 20px; bottom: auto; z-index: 1100` trên Desktop/Tablet, `top: 12px; left: 12px; right: 12px` trên Mobile `<= 640px`), tách biệt hoàn toàn khỏi nút Zalo (góc dưới-phải) và nổi trên mọi Modal (`z-index: 50`).
  3. Mở rộng `showToast(msg, tone?)` với `toastTimerRef` hủy timeout cũ sạch sẽ và tự nhận diện trạng thái màu thông minh cho mọi lời gọi hiện có từ component con, đồng thời gắn `tone` tường minh tại các điểm chính trong `App.tsx` (kể cả phát toast màu đỏ khi thao tác báo lỗi như tạo link/xuất file thất bại).
- **Thành phần bị ảnh hưởng**: `src/components/ToastNotice.tsx` (mới), `src/App.tsx`, `src/styles.css`.
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**:
  1. Trên Desktop `1440x900` và Tablet `768x1024`, `.toast` nằm ở góc trên-phải (`top <= 32px`, `right` sát mép phải), `toastOverlapsZalo === false`, `z-index > 90` và nổi trên modal đang mở.
  2. Các thông báo thành công / lỗi / cảnh báo / thông tin hiển thị màu nền và icon khác biệt rõ ràng.
  3. Có `role="status"` (hoặc `role="alert"` với lỗi), nút đóng `×` hoạt động, bắn 2 toast liên tiếp không bị tắt sớm.
- **Phạm vi hồi quy**: Trang chủ, trong Modal (`PublishKitModal`), `PublicReportView`, Content Studio, Mobile `390x844` & `360x800`.

### BUG-049: Xuất file Word (`.docx`), PDF Scorecard và các nút Copy giữ định dạng chưa bảo toàn đầy đủ H1–H4, in đậm/nghiêng, danh sách, bảng và liên kết

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: **Đã xác minh** —
  - `src/engine/docFiles.ts:353-455` chỉ nhận `#`/`##`/`###` đơn giản, không khai báo `outlineLevel` rõ cho `Heading 1`–`Heading 4`, gán `Heading1`/`Heading2` cho tiêu đề khung Scorecard (`TOÀN VĂN...`, `CHECKLIST...`), không xử lý `####`, `H1:`/`H2:`/`H3:`, `**bold**` trong heading, `*italic*`, `[link](url)`, danh sách đánh số `1.`, bảng Markdown và blockquote; vẫn ghi nhãn cũ `v6.0`/`-v6.docx`.
  - `src/editorial/Workspace.tsx:263-278` gọi `exportReportToDocx` nhưng không chèn `article.title` làm H1 khi thân bài chưa có `# H1`, và thiếu nút Copy giữ định dạng Word/Docs.
  - `src/App.tsx:716-732,1504-1614` thiếu nút 1 chạm `Copy dán Word / Docs (Giữ H1/H2)` và `Xuất Word bài viết (.docx)` thuần không kèm bảng Scorecard.
  - `src/components/PublishKitModal.tsx:65-128,297-312` bỏ `# H1` gốc rồi thay bằng `metaTitle` bị cắt 75 ký tự, thiếu hỗ trợ `####`, `H1:`/`H2:`, `<ol>`, `<table>`, `<blockquote>`.
  - `src/components/SerpOutlineStudio.tsx:628,880` chỉ copy plain text Markdown.
- **Hướng sửa**:
  1. Xây dựng module lõi dùng chung `src/engine/richFormat.ts` (thuần TypeScript, có unit test `tests/rich-format.test.mjs`):
     - `parseMarkdownBlocks(md, { fallbackH1 })` & `parseInlineTokens(text)` hỗ trợ đầy đủ H1–H6 (cả `#..######` lẫn `H1:`..`H4:` / `[H1]`..`[H4]` và bỏ dấu `**` thừa bao quanh heading), `**bold**`, `*italic*`, `[anchor](https://...)` (chỉ giao thức an toàn), bullet lists, ordered lists (`1.`), Markdown tables và blockquotes.
     - `markdownToRichHtml(md, { mode: 'document' | 'wordpress', fallbackH1 })` xuất HTML sạch chuẩn Semantic `<h1>`–`<h4>` (giữ nguyên H1 đầy đủ cho chế độ `'document'`, bỏ H1 trùng tiêu đề cho `'wordpress'`).
     - `copyArticleRichFormat(md, { fallbackH1 })` ghi song song `text/html` (gói HTML đầy đủ giúp Microsoft Word & Google Docs nhận chuẩn Heading 1/2/3/4 khi `Ctrl+V`) và `text/plain` vào Clipboard API (kèm fallback `writeText`).
     - Component React `src/components/FormattedArticle.tsx` hiển thị bài viết chuẩn H1–H4/bảng/danh sách mà không cần `dangerouslySetInnerHTML`.
  2. Nâng cấp `src/engine/docFiles.ts`:
     - Khai báo rõ `styles` cho `Heading 1`..`Heading 4` kèm `outlineLevel` (`0`..`3`) và `numbering` cho danh sách đánh số + gạch đầu dòng.
     - Chuyển tiêu đề khung Scorecard (`TOÀN VĂN BÀI VIẾT HOÀN CHỈNH`, `CHECKLIST HẬU KIỂM...`) sang paragraph đậm tách biệt (không dùng `Heading1`/`Heading2`) để cây Heading của tệp Word khớp 100% với H1–H4 của bài viết.
     - Hỗ trợ chèn `Heading 1` từ `title` nếu bài chưa có H1 (`includeTitleAsH1IfMissing`), xuất bảng thật (`Table`), hyperlink thật (`ExternalHyperlink`), danh sách đánh số/bullet thật, blockquote thật, và bỏ nhãn cũ `v6.0`/`-v6.docx`.
     - Thêm `exportArticleOnlyToDocx(...)` cho nhu cầu xuất file Word chỉ chứa bài viết sạch giữ trọn H1–H4 (dễ copy/paste hoặc upload lên Google Docs ngay).
     - Nâng cấp `exportScorecardPdf` và `exportSerpBriefToDocx` dùng chung `parseMarkdownBlocks` / `markdownToRichHtml`.
  3. Gắn nút `Copy dán Word / Docs (Giữ H1/H2)` (và tùy chọn `Xuất Word bài viết (.docx)` sạch) đồng bộ trên: tab `Viết lại tự nhiên` (trước & sau Viết lại), `Content Studio` (`Workspace.tsx`), `PublishKitModal`, `PublicReportView`, `SerpOutlineStudio` và trang duyệt `/duyet/#review=...` (giữ nguyên `<article ref={content}>` ở `/duyet/` để không ảnh hưởng chọn đoạn theo vị trí ký tự).
- **Thành phần bị ảnh hưởng**: `src/engine/richFormat.ts` (mới), `src/components/FormattedArticle.tsx` (mới), `src/engine/docFiles.ts`, `src/App.tsx`, `src/components/PublishKitModal.tsx`, `src/components/PublicReportView.tsx`, `src/components/SerpOutlineStudio.tsx`, `src/editorial/Workspace.tsx`, `src/editorial/Approval.tsx`, `tests/rich-format.test.mjs` (mới).
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**:
  1. File `.docx` xuất ra chứa `Heading1`..`Heading4` kèm `<w:outlineLvl>` đúng chỉ cho các tiêu đề bài viết (0 heading giả từ khung Scorecard), 0 ký tự Markdown thô lọt vào văn bản (`####`, `**`, `*`, `| --- |`, `[text](url)`, `H2:`), có bảng thật & hyperlink thật; file `.docx` từ Content Studio giữ đúng `Tiêu đề SEO` làm `Heading1`.
  2. Bấm `Copy dán Word / Docs (Giữ H1/H2)` ghi `text/html` chuẩn `<h1>` (không cắt cụt 75 ký tự), `<h2>`, `<h3>`, `<h4>`, `<ul>`, `<ol>`, `<table>`, `<blockquote>`, `<strong>`, `<em>`, `<a>` vào clipboard.
  3. `Xuất PDF Scorecard` hiển thị đúng `<h1>`–`<h4>`, `<ul>`, `<ol>`, `<table>`, không lọt Markdown thô và không còn nhãn `v6.0`.
- **Phạm vi hồi quy**: Import `.docx`/`.pdf`, xuất Word/PDF, Push WordPress, SERP Brief `.docx`, Content Studio editorial workflow & tests hiện có.

### BUG-050: Trang báo cáo công khai `#report=...` ẩn thanh tiến trình 5 trục, lệch header và hiển thị Markdown thô

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: **Đã xác minh** — `src/components/PublicReportView.tsx:96-111` thiếu `.topbar-primary`; dòng `170-180` dùng sai tên class (`.axis-top`, `.axis-name`, `.axis-score`, `.axis-bar`, `.axis-fill` thay vì `.ax-top`, `.ax-name`, `.ax-val`, `.ax-track`, `.ax-fill`); dòng `208` in raw `{report.articleText}` và dòng `38` ghép `<h1>${report.title}</h1>` không escape HTML.
- **Hướng sửa**: Chuẩn hóa header `.topbar-primary`, sửa đúng class `.ax-*` cho 5 thẻ trục (thẻ thứ 5 dùng `.axis-card-wide`), hiển thị bài viết bằng `<FormattedArticle>` và dùng `copyArticleRichFormat` an toàn.
- **Thành phần bị ảnh hưởng**: `src/components/PublicReportView.tsx`, `src/styles.css`.
- **Phụ thuộc**: `src/components/FormattedArticle.tsx` & `src/engine/richFormat.ts` từ `BUG-049`.
- **Tiêu chí nghiệm thu quan sát được**: Trên `#report=rpt_...`, 5 thanh tiến trình hiển thị đầy đủ chiều rộng & màu, header 1 hàng gọn trên Desktop, thân bài hiển thị đúng H1/H2/H3/H4/bảng/danh sách, không có ký tự `## ` thô và không lỗi XSS.
- **Phạm vi hồi quy**: Desktop `1440x900` và Mobile `390x844` & `360x800`.

### BUG-051: Mở lại bài từ Lịch sử (`HistoryModal`) ẩn mất bản hoàn chỉnh nhưng vẫn âm thầm xuất bản/export bản ẩn đó

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: **Đã xác minh** — `src/App.tsx:2326-2333` đặt `setEditedOutput(item.finalText || '')` nhưng lại đặt `setResult(null)`, làm ẩn khung `#humanizer-output-textarea` trong khi `checkedArticleText = editedOutput.trim() || sourceText.trim()` vẫn ưu tiên `editedOutput`.
- **Hướng sửa**: Khi `item.finalText?.trim()` có nội dung, dựng lại `PipelineResult` hoàn chỉnh (chấm `beforeAudit` / `afterAudit` từ `analyzeText` và giữ `factSheet`) để hiển thị lại đúng khung `Bài viết hoàn chỉnh` song song với bản gốc; nếu không có `finalText` thì đặt `editedOutput('')` và `result(null)`. Luôn reset `lastShareUrl(null)`.
- **Thành phần bị ảnh hưởng**: `src/App.tsx`.
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**: Mở lại mục lịch sử có `finalText` → khung `#humanizer-output-textarea` hiển thị rõ nội dung `finalText`, đồng bộ 100% với nội dung xuất bản/Word/PDF/link duyệt bài.
- **Phạm vi hồi quy**: Mở lại mục lịch sử chỉ có `sourceText` (không có `finalText`), lưu lịch sử thủ công, xóa lịch sử.

### BUG-052: `HistoryModal` không khôi phục focus về nút kích hoạt sau khi đóng bằng phím `Escape`

- **Trạng thái cập nhật**: `PLANNED`
- **Nguyên nhân gốc (`Đã xác minh`)**: **Đã xác minh** — `src/components/HistoryModal.tsx:23-54` chưa lưu `prevFocused = document.activeElement` khi mở và chưa gọi `prevFocused?.focus?.()` trong cleanup khi đóng.
- **Hướng sửa**: Dùng `onCloseRef`, lưu `prevFocused` khi mount và trả focus lại trong hàm dọn dẹp `useEffect`.
- **Thành phần bị ảnh hưởng**: `src/components/HistoryModal.tsx`.
- **Phụ thuộc**: Không có.
- **Tiêu chí nghiệm thu quan sát được**: Focus nút `Lịch sử` → mở `HistoryModal` → bấm `Escape` → `document.activeElement` trở lại đúng nút `Lịch sử`.
- **Phạm vi hồi quy**: Focus trap `Tab`/`Shift+Tab`, tìm kiếm và bấm `Mở lại` trong `HistoryModal`.

## 3. Bàn giao bước tiếp theo

- **Chuyển cho**: `Code`
- **Danh sách lỗi giao sửa**: `BUG-047`, `BUG-048`, `BUG-049`, `BUG-050`, `BUG-051`, `BUG-052`
- **Ràng buộc an toàn**: Giữ nguyên mọi thay đổi chưa liên quan trong workspace (`chrome-store-assets/`, `delivery/`); không sửa logic offset ký tự của `/duyet/#review=...`; không đẩy lên production trước khi người dùng xác nhận.
