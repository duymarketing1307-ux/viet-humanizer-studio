# Kế Hoạch Sửa Lỗi (Planner) — website-test-loop (`round-003`)

- **Cơ sở lập kế hoạch**: [round-003-tester.md](./round-003-tester.md), [BUGS.md](./BUGS.md), commit `d287685`.
- **Trạng thái bàn giao sang Code**: `BUG-008`, `BUG-009`, `BUG-010`, `BUG-011`, `BUG-012`, `BUG-013` → **`PLANNED`**.

## Chi tiết kế hoạch sửa

### BUG-008 (P1) — Giữ nguyên state `PlagiarismChecker` khi chuyển tab & lưu tab active qua URL hash
- **Nguyên nhân gốc đã xác minh**: `src/App.tsx#L340-L356` dùng toán tử điều kiện unmount hoàn toàn `<PlagiarismChecker>` khi `activeAppTab !== 'plagiarism'` và không đồng bộ `window.location.hash`.
- **Hướng sửa**:
  - Giữ `<PlagiarismChecker>` luôn được mount trong container ẩn (`hidden` / `display: none`) khi ở tab Humanizer, bỏ `key={plagiarismSeedKey}` và thay bằng `seedVersion` + `useEffect` chỉ nạp văn bản mới khi người dùng bấm nút chuyển từ Humanizer.
  - Khởi tạo `activeAppTab` từ `window.location.hash === '#plagiarism'` và cập nhật hash khi đổi tab + lắng nghe `hashchange` để hỗ trợ F5 và Back/Forward trình duyệt.
- **Tệp ảnh hưởng**: `src/App.tsx`, `src/components/PlagiarismChecker.tsx`.
- **Tiêu chí nghiệm thu**: Chuyển `Check Đạo Văn → Khử AI → Check Đạo Văn` giữ nguyên 100% văn bản, nguồn so sánh và báo cáo; F5 trên `#plagiarism` mở lại đúng tab Check Đạo Văn.

### BUG-009 (P1) — Đồng bộ ngưỡng ký tự giữa `/api/fetch-url` và `/api/plagiarism` + lọc `image/svg+xml`
- **Nguyên nhân gốc đã xác minh**: `functions/api/fetch-url.ts#L115,158` trả tới `45.000` ký tự trong khi `functions/api/plagiarism.ts#L338` chặn `> 36.000` ký tự (`HTTP 413`). Đồng thời `fetch-url.ts#L146` kiểm tra `contentType.includes('xml')` nên vô tình chấp nhận `image/svg+xml`.
- **Hướng sửa**:
  - Cắt gọn văn bản trả về ở `/api/fetch-url` tối đa `34.000` ký tự (kèm trường `truncated: boolean`) VÀ nâng ngưỡng chấp nhận ở `/api/plagiarism` lên `50.000` ký tự; từ chối rõ `image/svg+xml` ở `fetch-url.ts`; lọc thêm khối thông báo MediaWiki (`ambox`/`mw-editsection`).
  - Ở `PlagiarismChecker.tsx`, nếu người dùng tự dán bài `> 50.000` ký tự thì hiển thị cảnh báo ngay phía client trước khi gọi API.
- **Tệp ảnh hưởng**: `functions/api/fetch-url.ts`, `functions/api/plagiarism.ts`, `src/components/PlagiarismChecker.tsx`.
- **Tiêu chí nghiệm thu**: Lấy bài Wikipedia TP.HCM rồi bấm `"Check Đạo Văn (Quét Web)"` trả `HTTP 200` (0 lỗi `413`); gọi `/api/fetch-url` với `.svg` trả `HTTP 422`.

### BUG-010 (P2) — Chuẩn hóa công thức cộng `%` nhất quán & chặn `100% Độc bản` cho 0-prose
- **Nguyên nhân gốc đã xác minh**: `src/engine/plagiarism.ts#L536-L542` tính `paraphraseMatchPct` không nhân trọng số `0.75` như `overallPlagiarismPct` làm tổng `Unique + Exact + Paraphrase > 100%`, và không rào `totalWords === 0`.
- **Hướng sửa**: Áp trọng số `0.75` đồng nhất vào `paraphraseMatchPct`, tính `overallPlagiarismPct = min(100, Math.round(exactMatchPct + paraphraseMatchPct))`, `uniquePct = checkedSentences === 0 ? 0 : Math.max(0, 100 - overallPlagiarismPct)` (đồng bộ 100% với `check_plagiarism.py`).
- **Tệp ảnh hưởng**: `src/engine/plagiarism.ts`.
- **Tiêu chí nghiệm thu**: Trên bài mẫu So sánh nguồn (`Standard`/`Relaxed`), `exactMatchPct + paraphraseMatchPct` khớp `overallPlagiarismPct` (sai số làm tròn `<= 1%`) và `overallPlagiarismPct + uniquePct === 100%`.

### BUG-011 (P2) — Bổ sung đầy đủ `id`/`aria-label`/`aria-pressed` cho toàn bộ input, textarea và câu ColorGrade™
- **Nguyên nhân gốc đã xác minh**: `src/components/PlagiarismChecker.tsx#L380,412,522,552` thiếu `id`/`aria-label` cho textarea chính, input URL nguồn, textarea nguồn và `aria-pressed` cho câu ColorGrade™.
- **Hướng sửa**: Gắn `id` + `aria-label` đầy đủ cho từng trường nhập liệu và `aria-pressed={isSelected}` + `aria-label` chi tiết cho câu bôi màu ColorGrade™.
- **Tệp ảnh hưởng**: `src/components/PlagiarismChecker.tsx`.
- **Tiêu chí nghiệm thu**: Kiểm tra DOM xác nhận `0` input/textarea mồ côi label trong toàn bộ tab Check Đạo Văn.

### BUG-012 (P3) — Đồng nhất bộ đếm từ `normTokens` giữa `/api/fetch-url` và UI
- **Nguyên nhân gốc đã xác minh**: `functions/api/fetch-url.ts#L205` dùng regex tách chữ khác `normTokens` trong `src/engine/plagiarism.ts`.
- **Hướng sửa**: Import trực tiếp `normTokens` từ `../../src/engine/plagiarism` vào `functions/api/fetch-url.ts` để tính `wordCount`.
- **Tệp ảnh hưởng**: `functions/api/fetch-url.ts`.
- **Tiêu chí nghiệm thu**: Số từ trên toast sau khi bấm `"Lấy bài"` khớp 100% với badge góc phải editor.

### BUG-013 (P3) — Khử nháy trắng-trên-trắng nút tab, viết gọn `warningNote` tiếng Việt, bỏ cuộn lồng Mobile & thêm nút nhanh Check Đạo Văn cho bản nháp
- **Nguyên nhân gốc đã xác minh**: `src/styles.css#L980` dùng `transition: all` khi chuyển nền `linear-gradient` sang `transparent`; `functions/api/plagiarism.ts#L384` cắt chuỗi lỗi tiếng Anh giữa câu; `.compare-src-list` khóa `max-height: 470px` trên Mobile; `src/App.tsx` chưa hiện nút Check Đạo Văn cho bản nháp gốc.
- **Hướng sửa**:
  - Đổi `.mode-switch-btn` thành `transition: box-shadow 0.15s ease;` (không delay đổi màu chữ).
  - Chuẩn hóa thông báo quota Gemini trong `functions/api/plagiarism.ts` sang câu tiếng Việt hoàn chỉnh, không cắt cụt.
  - Thêm `@media (max-width: 720px) { .compare-src-list { max-height: none; overflow-y: visible; } }` bỏ cuộn lồng trên Mobile.
  - Thêm nút `"Check Đạo Văn"` gọn ở chân khung bản nháp gốc trên tab Humanizer (khi có `>= 8` từ).
- **Tệp ảnh hưởng**: `src/styles.css`, `functions/api/plagiarism.ts`, `src/App.tsx`.
- **Tiêu chí nghiệm thu**: Chuyển tab không còn nháy trắng-trên-trắng; `warningNote` kết thúc trọn câu tiếng Việt; Mobile `390px` có 2 nguồn không cuộn lồng; tab Humanizer có thể gửi thẳng bản nháp sang Check Đạo Văn bằng 1 chạm.
