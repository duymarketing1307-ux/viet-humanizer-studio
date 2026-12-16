# Bàn Giao Sửa Lỗi (Code) — website-test-loop (`round-003`)

- **Danh sách lỗi đã sửa (chuyển sang `READY_FOR_RETEST`)**: `BUG-008`, `BUG-009`, `BUG-010`, `BUG-011`, `BUG-012`, `BUG-013`.
- **Tệp thay đổi**:
  - `src/App.tsx`: giữ `<PlagiarismChecker>` luôn mount (không mất state khi chuyển tab), đồng bộ tab với URL hash (`#plagiarism` / `#humanizer`) qua `hashchange`, thêm nút 1 chạm `"Check Đạo Văn"` ngay chân ô bản nháp Humanizer, thêm `id`/`aria-label` cho textarea Humanizer.
  - `src/components/PlagiarismChecker.tsx`: hỗ trợ `seedVersion` cập nhật có kiểm soát, chặn client-side `> 50.000` ký tự, hiện ghi chú cắt gọn `34.000` ký tự khi tải bài quá dài, gắn đầy đủ `id`/`aria-label`/`aria-pressed` cho mọi ô nhập và câu ColorGrade™.
  - `src/engine/plagiarism.ts`: áp trọng số `0.75` đồng nhất vào `paraphraseMatchPct` để `exactMatchPct + paraphraseMatchPct ≈ overallPlagiarismPct` và `overall + unique === 100%`; chặn `uniquePct = 100%` cho văn bản 0 từ văn xuôi.
  - `functions/api/fetch-url.ts`: dùng chung `normTokens` tính `wordCount`, giới hạn trả về `34.000` ký tự (`truncated: boolean`), từ chối MIME non-HTML/text (`image/svg+xml`), lọc MediaWiki `ambox`/`infobox`/`navbox`/`toc`, kiểm tra SSRF cho `finalUrl`.
  - `functions/api/plagiarism.ts`: nâng giới hạn payload lên `50.000` ký tự, chuẩn hóa thông báo quota Gemini sang tiếng Việt trọn câu.
  - `src/styles.css`: đổi `.mode-switch-btn` sang `transition: box-shadow 0.15s ease;` (hết nháy trắng-trên-trắng) và bỏ cuộn lồng `.compare-src-list` trên Mobile (`<= 720px`).
- **Kiểm tra kỹ thuật**: `tsc --noEmit && vite build` + `wrangler pages functions build` đều đạt (exit `0`), chuẩn bị đẩy lên GitHub để tự động deploy ra `https://viet-humanizer-studio.pages.dev/`.
- **Phạm vi Retest & hồi quy cần chạy**:
  1. Chuyển tab qua lại (`Check Đạo Văn → Khử AI → Check Đạo Văn`) và F5 trên `#plagiarism`.
  2. Lấy bài Wikipedia TP.HCM → bấm `"Check Đạo Văn (Quét Web)"` ngay (`HTTP 200`, khớp số từ Toast vs Pill).
  3. Kiểm tra cộng dồn `%` ở `Standard`/`Relaxed` (`Exact + Paraphrase ≈ Overall`, `Overall + Unique == 100%`).
  4. Kiểm tra `0` input/textarea thiếu `id`/`aria-label`, nút tab không nháy trắng, `warningNote` trọn câu tiếng Việt, Mobile `390x844` không cuộn lồng và `0` Console errors.
