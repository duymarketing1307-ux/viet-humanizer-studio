# Báo Cáo Code — round-014

- **Vai trò**: Code
- **Vòng**: `round-014`
- **Thời điểm**: `2027-01-02 11:41 +07:00`
- **Đầu vào**: `docs/website-test-loop/round-014-planner.md`
- **Trạng thái working tree trước khi sửa**: Không có file tracked bị sửa sẵn; giữ nguyên hoàn toàn 2 thư mục untracked có sẵn (`chrome-store-assets/`, `delivery/`).

## 1. Danh sách lỗi đã xử lý

### BUG-047 -> `READY_FOR_RETEST`
- **Tệp đã sửa**:
  - `src/App.tsx`: Tách khối `.share-link-banner` ra ngoài nhánh `{result && ...}` để hiển thị ngay dưới cả `.panel-foot` (sau Viết lại) lẫn `.export-bar` (trước Viết lại). Bổ sung ô `<input readOnly>` chọn nhanh toàn bộ link, nút `Copy link`, nút `Mở xem trước`, nút đóng `×`, tự `scrollIntoView`, thông báo chính xác trạng thái clipboard và tự xóa `lastShareUrl` khi nạp mẫu, nhập tệp, xóa trắng, mở lịch sử hoặc chuyển bài từ tab khác.
  - `src/styles.css`: Thiết kế lại `.share-link-banner`, `.share-link-head`, `.share-link-controls`, `.share-link-input` gọn đẹp và chống tràn ngang trên mobile.
- **Thay đổi hướng sửa so với Planner**: Không có.

### BUG-048 -> `READY_FOR_RETEST`
- **Tệp đã sửa**:
  - `src/components/ToastNotice.tsx` *(mới)*: Thành phần thông báo đa trạng thái (`success`, `error`, `warning`, `info`) kèm hàm `inferToastTone`, biểu tượng Lucide phân biệt, nút đóng thủ công `×`, và thuộc tính trợ năng `role="status"` / `role="alert"` + `aria-live`.
  - `src/App.tsx`: Nâng cấp `toast` sang `ToastItem | null` kèm `toastTimerRef` hủy timeout cũ tránh tắt sớm, gắn `<ToastNotice>` cho cả trang chính lẫn `PublicReportView`, đồng thời phát toast màu đỏ/vàng/xanh rõ ràng cho các thao tác lỗi, cảnh báo, chuyển tab và thành công.
  - `src/styles.css`: Di chuyển `.toast` lên **góc trên bên phải** (`top: 20px; right: 20px; bottom: auto; z-index: 1100`, nổi trên cả modal và tách hoàn toàn khỏi `.floating-zalo-btn` ở góc dưới-phải), thêm bảng màu gradient nổi bật `.toast-success`, `.toast-error`, `.toast-warning`, `.toast-info` và animation trượt từ trên-phải.
- **Thay đổi hướng sửa so với Planner**: Không có.

### BUG-049 -> `READY_FOR_RETEST`
- **Tệp đã sửa**:
  - `src/engine/richFormat.ts` *(mới)*: Bộ phân tích khối/inline Markdown thống nhất (`parseMarkdownBlocks`, `parseInlineTokens`, `markdownToRichHtml`, `markdownToClipboardHtmlDocument`, `copyArticleRichFormat`) hỗ trợ H1–H6, nhãn `H1:`..`H6:` / `[H1]`..`[H6]`, loại bỏ `**` thừa quanh heading, in đậm/nghiêng/đậm-nghiêng/code, liên kết an toàn (`http/https/mailto`, chặn `javascript:`), danh sách gạch đầu dòng & đánh số, bảng Markdown và blockquote.
  - `src/engine/docFiles.ts`: Nâng cấp `exportReportToDocx`, `exportScorecardPdf`, `exportSerpBriefToDocx` và bổ sung `exportArticleOnlyToDocx` (`buildArticleOnlyDocxBlob`, `buildReportDocxBlob`). Cấu hình rõ `Heading1`..`Heading6` kèm `<w:outlineLvl w:val="0..5"/>` và `numbering` cho danh sách đánh số, xuất bảng thật (`Table`) và `ExternalHyperlink`, không gắn `Heading1`/`Heading2` cho tiêu đề khung Scorecard, chèn `title` làm `Heading1` khi thiếu (`includeTitleAsH1IfMissing`), và bỏ nhãn cũ `v6.0` / `-v6.docx`.
  - `src/App.tsx`, `src/editorial/Workspace.tsx`, `src/components/PublishKitModal.tsx`, `src/components/PublicReportView.tsx`, `src/components/SerpOutlineStudio.tsx`, `src/editorial/Approval.tsx`: Gắn thao tác 1 chạm `Copy dán Word / Docs (Giữ H1/H2)` (ghi Rich HTML + Plain Text), thêm `Xuất Word bài viết (.docx)` thuần không kèm bảng Scorecard, truyền `includeTitleAsH1IfMissing` từ Content Studio, giữ nguyên H1 đầy đủ không cắt cụt 75 ký tự trong `PublishKitModal`, và giữ nguyên cơ chế chọn đoạn theo offset ký tự của `/duyet/#review=...`.
  - `tests/rich-format.test.mjs` *(mới)*: Bổ sung 4 ca unit test kiểm định AST Markdown, HTML Word/Docs/WordPress, kiểm tra trực tiếp XML bên trong file `.docx` thật (`Heading1`–`Heading4`, `outlineLvl`, `tbl`, `hyperlink`, `numPr`, 0 Markdown thô) và `inferToastTone`.
- **Thay đổi hướng sửa so với Planner**: Không có.

### BUG-050 -> `READY_FOR_RETEST`
- **Tệp đã sửa**:
  - `src/components/FormattedArticle.tsx` *(mới)*: Bộ hiển thị bài viết chuẩn H1–H6, bảng, danh sách, blockquote, liên kết bằng React thuần (0 `dangerouslySetInnerHTML`).
  - `src/components/PublicReportView.tsx` & `src/styles.css`: Sửa `.topbar-primary`, sửa đúng class `.ax-top`/`.ax-name`/`.ax-val`/`.ax-track`/`.ax-fill`/`.axis-card-wide` cho 5 thẻ tiến trình, hiển thị bài viết bằng `<FormattedArticle>`, thêm nút `Tải Word (.docx)` và sửa `Copy dán Google Docs / Word` dùng `copyArticleRichFormat` an toàn XSS.
- **Thay đổi hướng sửa so với Planner**: Không có.

### BUG-051 -> `READY_FOR_RETEST`
- **Tệp đã sửa**:
  - `src/App.tsx`: Khi `HistoryModal` gọi `onRestore` với mục có `finalText`, tự động dựng lại đối tượng `PipelineResult` đầy đủ (`beforeAudit`, `afterAudit`, `factSheet`, `finalText`) để hiển thị khung `#humanizer-output-textarea` đồng bộ WYSIWYG với toàn bộ thao tác xuất/đăng bài.
- **Thay đổi hướng sửa so với Planner**: Không có.

### BUG-052 -> `READY_FOR_RETEST`
- **Tệp đã sửa**:
  - `src/components/HistoryModal.tsx`: Lưu `prevFocused` khi mở dialog, dùng `onCloseRef` và khôi phục `prevFocused?.focus?.()` khi đóng bằng `Escape` hoặc nút đóng.
  - `src/styles.css`: Bỏ `transform: translateY(-1.5px)` trong `@keyframes suggestGlow` để nút `Dùng bài mẫu BĐS` không rung vị trí khi bấm.
- **Thay đổi hướng sửa so với Planner**: Không có.

## 2. Kiểm tra kỹ thuật đã chạy

| Lệnh đã chạy | Kết quả thực tế | Ghi chú |
| :--- | :--- | :--- |
| `npm.cmd run build` (`tsc --noEmit && vite build`) | PASS (`0` lỗi TS, bundle `dist/assets/main-DITSYL4-.js`, `dist/assets/styles-BvcqXgsR.css`) | Built trong 23.14s |
| `npm.cmd run test:editorial` (`node --test tests/*.test.mjs`) | PASS (**65/65** ca đạt) | Gồm 4 ca mới trong `tests/rich-format.test.mjs` |

## 3. Hướng dẫn chạy bản sửa & Ca cần Tester kiểm tra lại

- **Cách chạy / Truy cập**: Local Cloudflare Pages tại `http://127.0.0.1:5192/` (đã khởi động lại `wrangler pages dev dist` phục vụ bundle mới `main-DITSYL4-.js` & `styles-BvcqXgsR.css`).
- **Lưu ý Cache / Service Worker**: Bundle dùng hash tên tệp mới (`main-DITSYL4-.js`, `styles-BvcqXgsR.css`); chạy retest bằng profile trình duyệt sạch + hard reload, xác minh `0` Service Worker registration.
- **Ca cần kiểm tra lại**:
  1. Tái hiện gốc `BUG-047` (Tạo link duyệt bài trước & sau Viết lại, bấm Copy/Mở xem trước, Xóa trắng).
  2. Tái hiện gốc `BUG-048` (Toast góc trên-phải không chạm Zalo trên Desktop `1440x900`, Tablet `768x1024`, Mobile `390x844` & `360x800`, 4 màu trạng thái, z-index trên modal, nút đóng `×`, timer không cắt sớm).
  3. Tái hiện gốc `BUG-049` (Xuất `.docx` thuần + Scorecard + Content Studio, kiểm XML `Heading1`–`Heading4` + `outlineLvl` + bảng + link + 0 raw Markdown, Copy Rich HTML ở màn hình chính / Content Studio / PublishKit / PublicReportView / `/duyet/`, PDF Scorecard).
  4. Tái hiện gốc `BUG-050`, `BUG-051`, `BUG-052`.
  5. Hồi quy các bộ test trình duyệt sẵn có (`tests/scorecard.browser.mjs`, `tests/approval.browser.mjs`) và kiểm tra tràn ngang/Console/Network.

## 4. Bàn giao bước tiếp theo

- **Chuyển cho**: `Tester (Retest)`
- **Trạng thái lỗi bàn giao**: `BUG-047`, `BUG-048`, `BUG-049`, `BUG-050`, `BUG-051`, `BUG-052` = `READY_FOR_RETEST`.
