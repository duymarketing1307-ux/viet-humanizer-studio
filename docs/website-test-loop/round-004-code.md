# Bàn Giao Sửa Lỗi (Code) — website-test-loop (`round-004`)

- **Danh sách lỗi đã sửa (chuyển sang `READY_FOR_RETEST`)**: `BUG-014`, `BUG-015`, `BUG-016`, `BUG-017`.
- **Tệp thay đổi**:
  - `src/engine/plagiarism.ts`: thêm `ZERO_WIDTH_STRIP_RE` khử sạch ký tự vô hình `\u200b`/`\u00ad`/`\u2060`/`\ufeff` trong `stripMarkdownForScan` & `normTokens` (đồng bộ Python CLI).
  - `src/App.tsx`: dùng `window.history.pushState` khi chuyển tab và lắng nghe đồng thời `popstate` + `hashchange` để hỗ trợ nút Back/Forward thật.
  - `src/styles.css`: bổ sung `overflow-wrap: anywhere; word-break: break-word; min-width: 0; max-width: 100%;` trên `.colorgrade-box`, `.cg-prose`, `.cg-sent`, `.plag-source-list`, `.plag-src-card`, `.plag-src-excerpt`, `.plag-src-meta` và `:focus-visible` trên `.plag-src-card`.
  - `src/components/PlagiarismChecker.tsx`: thêm `role="button"`, `tabIndex={0}`, `aria-pressed`, `aria-label`, `onKeyDown` (`Enter`/`Space`) cho `.plag-src-card`, và tính `effectiveCount` sau khi trừ `Exclude URLs` cho nhãn `Động cơ quét`.
- **Phạm vi Retest**: Chạy lại 4 ca `BUG-014`..`BUG-017` trên bản production mới nhất (`https://viet-humanizer-studio.pages.dev/`).
