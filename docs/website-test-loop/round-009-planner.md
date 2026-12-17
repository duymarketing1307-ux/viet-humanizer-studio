# Kế Hoạch Sửa Lỗi (Planner) — website-test-loop (Vòng `round-009`)

- **Vai trò**: `Planner`
- **Vòng**: `round-009`
- **Đầu vào**: [round-009-tester.md](./round-009-tester.md), [BUGS.md](./BUGS.md), [STATE.md](./STATE.md)
- **Trạng thái bàn giao sang Code**: Chuyển toàn bộ 6 lỗi `BUG-027`..`BUG-032` sang `PLANNED` (`0` lỗi `BLOCKED`), phát hành bản vá **`v7.0.1`** lên `https://viethumanizer.io.vn/`.

---

## BUG-027 (`P1` → `PLANNED`) — Khóa focus `Tab` & khôi phục focus khi đóng `PublishKitModal`
- **Nguyên nhân gốc (đã xác minh)**: `src/components/PublishKitModal.tsx:217-227` chỉ gắn `window.addEventListener('keydown')` cho `Escape`, chưa chặn `Tab`/`Shift+Tab` và không lưu/khôi phục `document.activeElement` trước khi mở.
- **Hướng sửa**: Áp dụng đúng chuẩn focus trap `document.addEventListener('keydown', ..., true)` như `PricingModal.tsx`, bao gồm `a[href], button, input, select, textarea`, và khôi phục `prevFocused?.focus?.()` trong cleanup khi đóng modal.
- **Tiêu chí nghiệm thu**: Nhấn `Tab` 15 lần luôn nằm trong `PublishKitModal`; nhấn `Escape` đóng modal và trả focus về đúng nút mở (`activeElement` nằm ngoài modal, không rơi về `body`).

## BUG-028 (`P1` → `PLANNED`) — Diệt tràn ngang `+19.16px` trong `PublishKitModal` trên Android `360x800`
- **Nguyên nhân gốc (đã xác minh)**: Các phần tử trực tiếp trong grid `display: grid` của `PublishKitModal.tsx` thiếu `min-width: 0; max-width: 100%`, khiến `<pre class="schema-code-box">` và nút `.publish-copy-bar` kéo rộng track lưới `1fr` vượt quá khung modal ở `360px`.
- **Hướng sửa**: Bọc mỗi tab pane trong class `.publish-tab-pane` với `min-width: 0; max-width: 100%;` và `.publish-tab-pane > * { min-width: 0; max-width: 100%; }`; xếp `.publish-copy-bar` 1 cột `width: 100%` cho phép xuống dòng gọn trên `<= 640px`; đồng thời nâng cấp `formatInlineMd` chuyển link Markdown `[nhãn](https://...)` sang thẻ `<a>` an toàn khi xuất HTML WordPress.
- **Tiêu chí nghiệm thu**: Tại `360x800`, `scrollWidth <= clientWidth` trên toàn bộ `.modal-card`, `.publish-copy-bar` và `.schema-code-box` (`0px` overflow).

## BUG-029 (`P2` → `PLANNED`) — Tối ưu thanh 3 tab `PublishKitModal` gọn 1 dòng trên Desktop & cân đối trên Mobile
- **Nguyên nhân gốc (đã xác minh)**: 3 nhãn tab trong `PublishKitModal.tsx:341-351` dài 24–31 ký tự, bị nén trong `.tabs` thành 4–5 dòng ở `360px` và 2 dòng ở Desktop.
- **Hướng sửa**: Dùng `.tabs.publish-modal-tabs` lưới 3 cột đều và rút gọn nhãn trực quan: `Meta & Schema`, `Đẩy WordPress`, `Chrome PenBot`.
- **Tiêu chí nghiệm thu**: Desktop `1440x900`: 3 tab cao đều 1 dòng (`<= 44px`); Mobile `360x800` & `390x844`: 3 tab cao gọn `<= 58px`.

## BUG-030 (`P2` → `PLANNED`) — Nâng vùng chạm Mobile `>= 38px` cho các nút v7.0 mới
- **Nguyên nhân gốc (đã xác minh)**: `.export-bar .btn`, `.sent-fix-btn` và `.surgical-fix-bar .btn` khai báo sau media query `@media (max-width: 640px)` trong `src/styles.css` nên giữ chiều cao Desktop `31–33px`.
- **Hướng sửa**: Đặt quy tắc Mobile `min-height: 38px; padding: 8px 12px;` cho `.export-bar .btn`, `.sent-fix-btn`, `.surgical-fix-bar .btn` (và `width: 100%` cho `.surgical-fix-bar .btn` ở `<= 480px`).
- **Tiêu chí nghiệm thu**: Cả 3 nhóm nút đều đo được chiều cao `>= 38px` trên `390x844` và `360x800`.

## BUG-031 (`P2` → `PLANNED`) — Xóa `aria-label` `"ColorGrade"` và hiện quà mời `?ref=...` ngay trên Hero
- **Nguyên nhân gốc (đã xác minh)**: `PlagiarismChecker.tsx:600` còn `aria-label="Kết quả bôi màu ColorGrade"`; `App.tsx:855-860 & 978-986` chưa đọc `capturedRefCode` để hiển thị ưu đãi `10 ngày` Pro trên Hero.
- **Hướng sửa**: Đổi `aria-label` thành `"Kết quả bôi màu đoạn trùng lặp"`; hiển thị ngay thẻ `Quà mời {capturedRefCode}` + `Tặng ngay 10 ngày Dùng thử Pro (0đ)` trên `.niotech-badge` và `.saas-user-strip` khi khách vào qua link `?ref=...`.
- **Tiêu chí nghiệm thu**: `0` xuất hiện chuỗi `ColorGrade` trong DOM/ARIA; truy cập `/?ref=VH777888` thấy rõ `"VH777888"` và `"10 ngày"` ngay trên Hero.

## BUG-032 (`P3` → `PLANNED`) — Fix rớt chữ `.status-tick-pill` ở `#serp` và đồng bộ chiều cao 4 nút CTA `PricingModal`
- **Nguyên nhân gốc (đã xác minh)**: `SerpOutlineStudio.tsx:335` nhãn dài gây rớt chữ `"sàng"` ở `360–390px`; `styles.css:642` `.btn-primary` thiếu `border: 1.5px solid transparent` như `.btn-secondary`.
- **Hướng sửa**: Rút gọn thành `✓ Phân tích Top Google Việt Nam sẵn sàng`; thêm `border: 1.5px solid transparent;` vào `.btn-primary`.
- **Tiêu chí nghiệm thu**: `.status-tick-pill` nằm gọn 1 dòng (`<= 34px` chiều cao) trên `390x844` & `360x800`; cả 4 CTA trên `PricingModal` Desktop có chênh lệch chiều cao `< 0.5px`.
