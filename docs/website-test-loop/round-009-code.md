# Báo Cáo Thực Thi Sửa Lỗi (Code) — website-test-loop (Vòng `round-009`)

- **Vai trò**: `Code`
- **Vòng**: `round-009`
- **Đầu vào**: [round-009-planner.md](./round-009-planner.md)
- **Kiểm tra Build cục bộ**: `npm.cmd run build` (`tsc --noEmit && vite build`) → `BUILD_EXIT=0`, `npx.cmd wrangler pages functions build` → `FN_EXIT=0`.
- **Trạng thái bàn giao sang Retest**: Chuyển toàn bộ 6 lỗi `BUG-027`..`BUG-032` sang `READY_FOR_RETEST` (Code không đặt `VERIFIED`).

---

## Tóm tắt các thay đổi đã thực hiện (`v7.0.1`)

1. **BUG-027 (`PLANNED` → `READY_FOR_RETEST`) — Focus Trap & Focus Restore trên `PublishKitModal`**:
   - Tệp sửa: `src/components/PublishKitModal.tsx`
   - Chi tiết: Lưu `document.activeElement` trước khi mở và khôi phục trong cleanup; dùng `document.addEventListener('keydown', ..., true)` khóa chặt vòng phím `Tab`/`Shift+Tab` trên toàn bộ phần tử tương tác trong modal (`a[href], button, input, select, textarea`) và xử lý phím `Escape` ổn định.
2. **BUG-028 (`PLANNED` → `READY_FOR_RETEST`) — Khử tràn ngang `+19.16px` trong `PublishKitModal` trên Mobile `360x800`**:
   - Tệp sửa: `src/components/PublishKitModal.tsx`, `src/styles.css`
   - Chi tiết: Thay `style={{ display: 'grid' }}` nội tuyến bằng `.publish-tab-pane` kèm `min-width: 0; max-width: 100%` cho toàn bộ phần tử con; khóa `width: 100%; max-width: 100%; overflow-wrap: anywhere` trên `.schema-code-box`; chuyển `.publish-copy-bar` thành lưới 1 cột full-width gọn đẹp trên `<= 640px`; bổ sung chuyển link Markdown `[nhãn](https://...)` sang thẻ `<a>` an toàn trong `formatInlineMd`.
3. **BUG-029 (`PLANNED` → `READY_FOR_RETEST`) — Thanh 3 tab gọn trong `PublishKitModal`**:
   - Tệp sửa: `src/components/PublishKitModal.tsx`, `src/styles.css`
   - Chi tiết: Dùng `.tabs.publish-modal-tabs` lưới 3 cột bằng nhau với nhãn ngắn rõ ràng (`Meta & Schema`, `Đẩy WordPress`, `Chrome PenBot`), 1 dòng trên Desktop và xếp icon-trên-chữ gọn gàng trên Mobile.
4. **BUG-030 (`PLANNED` → `READY_FOR_RETEST`) — Nâng vùng chạm Mobile `>= 38px` cho các nút v7.0 mới**:
   - Tệp sửa: `src/styles.css`
   - Chi tiết: Bổ sung `min-height: 38px; padding: 8px 12px` trên `@media (max-width: 640px)` cho `.export-bar .btn`, `.sent-fix-btn` và `.surgical-fix-bar .btn` (cùng `width: 100%` gọn dòng cho nút sửa 1 câu đạo văn).
5. **BUG-031 (`PLANNED` → `READY_FOR_RETEST`) — Xóa `aria-label` `"ColorGrade"` & hiển thị quà mời `?ref=...` trên Hero**:
   - Tệp sửa: `src/components/PlagiarismChecker.tsx`, `src/App.tsx`
   - Chi tiết: Đổi `aria-label="Kết quả bôi màu ColorGrade"` → `"Kết quả bôi màu đoạn trùng lặp"`; khi truy cập kèm `?ref=VHXXXXXX`, `.niotech-badge` và `.saas-user-strip` tự động hiện mã quà mời và ưu đãi `10 ngày Pro (0đ)` ngay trên Hero.
6. **BUG-032 (`PLANNED` → `READY_FOR_RETEST`) — Fix rớt chữ `.status-tick-pill` & đồng bộ chiều cao 4 CTA `PricingModal`**:
   - Tệp sửa: `src/components/SerpOutlineStudio.tsx`, `src/styles.css`
   - Chi tiết: Rút gọn nhãn thành `✓ Phân tích Top Google Việt Nam sẵn sàng`; thêm `border: 1.5px solid transparent;` cho `.btn-primary` khớp đúng viền `1.5px` của `.btn-secondary`.
7. **Phiên bản triển khai**: Nâng `package.json` và `functions/api/status.ts` lên **`7.0.1`**.
