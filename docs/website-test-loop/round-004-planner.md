# Kế Hoạch Sửa Lỗi (Planner) — website-test-loop (`round-004`)

- **Cơ sở lập kế hoạch**: [round-004-tester.md](./round-004-tester.md), [BUGS.md](./BUGS.md), commit `826aca2`.
- **Trạng thái bàn giao sang Code**: `BUG-014`, `BUG-015`, `BUG-016`, `BUG-017` → **`PLANNED`**.

## Chi tiết kế hoạch sửa

### BUG-014 (P1) — Khử sạch ký tự ẩn Zero-Width & Soft-Hyphen trong `src/engine/plagiarism.ts`
- **Nguyên nhân gốc đã xác minh**: `stripMarkdownForScan` và `normTokens` trong `src/engine/plagiarism.ts` chưa xóa `[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u180e]`.
- **Hướng sửa**: Xóa sạch ký tự vô hình ngay trong `stripMarkdownForScan` và `normTokens` (đồng bộ 100% với `check_plagiarism.py`).
- **Tệp ảnh hưởng**: `src/engine/plagiarism.ts`.
- **Tiêu chí nghiệm thu**: Câu chèn 4 ký tự `\u200b`/`\u00ad` đếm đúng `22 từ` và báo **`100% Trùng nguyên văn`**.

### BUG-015 (P2) — Hỗ trợ điều hướng Back/Forward thật bằng `history.pushState` + `popstate`
- **Nguyên nhân gốc đã xác minh**: `src/App.tsx#L71` gọi `window.history.replaceState` làm ghi đè lịch sử trình duyệt thay vì thêm điểm lịch sử.
- **Hướng sửa**: Đổi sang `window.history.pushState(null, '', targetHash)` và lắng nghe đồng thời `popstate` + `hashchange`.
- **Tệp ảnh hưởng**: `src/App.tsx`.
- **Tiêu chí nghiệm thu**: Chuyển `/` → `#plagiarism` → `#humanizer` → `#plagiarism` rồi bấm Back quay lại đúng `#humanizer`, bấm Forward quay lại `#plagiarism`.

### BUG-016 (P2) — Khóa ngắt dòng mọi chuỗi không dấu cách trên Mobile `390x844`
- **Nguyên nhân gốc đã xác minh**: `.cg-prose`, `.cg-sent`, `.plag-src-card`, `.plag-src-excerpt` trong `src/styles.css` thiếu `overflow-wrap: anywhere; word-break: break-word;` và `.plag-source-list`/`.plag-src-card` thiếu `min-width: 0; max-width: 100%;`.
- **Hướng sửa**: Thêm `overflow-wrap: anywhere; word-break: break-word; min-width: 0; max-width: 100%;` cho toàn bộ khung ColorGrade™ và danh sách thẻ nguồn.
- **Tệp ảnh hưởng**: `src/styles.css`.
- **Tiêu chí nghiệm thu**: Với chuỗi 62 ký tự liền nhau & URL 113 ký tự trên Mobile `390x844`, `overflowCount == 0`, badge `100%` và nút `"Copy nguồn"` hiển thị trọn trong khung nhìn.

### BUG-017 (P2) — Hỗ trợ bàn phím cho `.plag-src-card` và cập nhật số nguồn sau lọc Exclude ở Direct Compare
- **Nguyên nhân gốc đã xác minh**: `src/components/PlagiarismChecker.tsx#L680` chưa gắn `role="button"`, `tabIndex={0}`, `aria-pressed`, `onKeyDown` cho `.plag-src-card`; dòng `#L211` dùng `validDocs.length` trước khi trừ `excludeList`.
- **Hướng sửa**: Gắn đầy đủ thuộc tính bàn phím + focus outline cho `.plag-src-card` (bỏ qua sự kiện từ nút/link con trong `.plag-src-actions`); tính `effectiveCount` sau `isUrlExcluded` cho nhãn `webSearchProvider`.
- **Tệp ảnh hưởng**: `src/components/PlagiarismChecker.tsx`, `src/styles.css`.
- **Tiêu chí nghiệm thu**: `Tab` focus được vào `.plag-src-card` và `Enter`/`Space` bật/tắt `.cg-src-focus`; Exclude 1 trong 2 nguồn ở Direct Compare hiển thị đúng `"Đối chiếu trực tiếp 1 nguồn cục bộ (100% chính xác)"`.
