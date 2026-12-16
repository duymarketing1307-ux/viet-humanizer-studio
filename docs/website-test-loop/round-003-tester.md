# Báo Cáo Tester — website-test-loop (`round-003`)

- **Mục tiêu vòng**: Kiểm thử QA chuyên sâu chức năng **Check Đạo Văn (DeepSearch™ & ColorGrade™) v4.2** trên trình duyệt thật (biểu mẫu, SSRF, lấy bài từ URL, chuyển tab/reload, ARIA/bàn phím, responsive 3 breakpoint, Console/Network).
- **Môi trường / URL / Build**:
  - URL đầu vào: `https://viet-humanizer-studio.pages.dev/` (Production, HTTP `200`, không redirect)
  - Build / Commit: `d287685` (`v4.2.0`), quan sát lúc `2026-12-16 23:05–23:11 +07:00`
  - Trình duyệt / Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Tablet `768x1024` (**Mô phỏng viewport**), Mobile `390x844` (**Mô phỏng viewport**)
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop

## Tổng hợp kết quả theo 8 nhóm kiểm thử

1. **ARIA, `<label>` & bàn phím (`1440x900`)**: `select#plag-sensitivity`, `input#plag-fetch-url`, `input#plag-exclude-urls` và checkbox bỏ header/footer có label đúng; câu ColorGrade™ `.cg-sent-exact`/`.cg-sent-para` điều hướng được bằng `Tab` + `Enter`/`Space`. Tuy nhiên `<textarea>` chính và các ô nguồn đối chiếu thiếu `id`/`<label>`/`aria-label`.
2. **Validation & SSRF**: Văn bản trống / 5 từ báo lỗi ngay không gọi API; `not-a-url` và `http://127.0.0.1:8080/test` trả `HTTP 422` gọn gàng.
3. **Fetch URL thật (`vi.wikipedia.org`)**: Trả `HTTP 200` (`45.000` ký tự) và tự thêm vào `Exclude URLs`, nhưng bấm `"Check Đạo Văn (Quét Web)"` ngay bị lỗi **HTTP 413** vì `/api/plagiarism` chỉ nhận `<= 36.000` ký tự; số từ trên toast (`9.468`) lệch pill editor (`9.065`).
4. **Exclude URLs & Độ nhạy**: Loại trừ `vi.wikipedia.org` giảm về `0%`; đổi độ nhạy ngay trên ColorGrade™ hoạt động; nhưng tổng `% Độc bản (50%) + Nguyên văn (36%) + Paraphrase (18.9%) = 104.9%`.
5. **Chuyển tab chính & F5**: Chuyển `Check Đạo Văn → Khử AI → Check Đạo Văn` làm **xóa trắng sạch** toàn bộ văn bản, chế độ, nguồn đối chiếu và báo cáo; `F5` không giữ tab active; nút tab mất `.active` nháy trắng-trên-trắng trong lúc transition.
6. **Luồng nối Humanizer → Check Đạo Văn**: Chưa có nút chuyển nhanh từ bản nháp Humanizer sang Check Đạo Văn trước khi chạy AI rewrite.
7. **Responsive (`1440x900`, `768x1024`, `390x844`)**: `0` phần tử tràn ngang trên cả 3 breakpoint; trên Mobile `390px` khi có `>= 2` nguồn đối chiếu xuất hiện cuộn dọc lồng bên trong `.compare-src-list`.
8. **Console & Network**: **0** Console errors suốt 39 bước kiểm thử.

## 1. Lỗi xác nhận (`Confirmed`)

### BUG-008 (P1) — Chuyển tab chính làm mất sạch toàn bộ dữ liệu đang làm ở tab "Check Đạo Văn" (và F5 không giữ tab)
- **Bước tái hiện**: Nhập/quét bài ở tab `"Check Đạo Văn"` → bấm sang tab `"Khử AI & Chuẩn SEO"` → bấm quay lại `"Check Đạo Văn"`.
- **Thực tế**: Toàn bộ văn bản (`0 từ`), nguồn đối chiếu, URL loại trừ và báo cáo ColorGrade™ bị xóa sạch do unmount component; F5 luôn quay về tab Khử AI.
- **Mong đợi**: Bảo toàn đầy đủ state tab Check Đạo Văn khi qua lại giữa 2 tab và giữ tab đang mở qua URL hash khi F5.

### BUG-009 (P1) — Lệch giới hạn ký tự `45.000` (`/api/fetch-url`) vs `36.000` (`/api/plagiarism`) gây lỗi `HTTP 413` khi quét bài vừa lấy từ URL
- **Bước tái hiện**: Lấy bài từ `https://vi.wikipedia.org/wiki/Th%C3%A0nh_ph%E1%BB%91_H%E1%BB%93_Ch%C3%AD_Minh` → bấm `"Check Đạo Văn (Quét Web)"`.
- **Thực tế**: API trả `HTTP 413` báo vượt `36.000` ký tự ngay trên văn bản vừa lấy từ chính nút `"Lấy bài"`.
- **Mong đợi**: Văn bản lấy từ `/api/fetch-url` luôn nằm trong ngưỡng quét của `/api/plagiarism` (không bao giờ lỗi 413), có thông báo rõ nếu trang gốc dài và đã cắt gọn phần đầu.

### BUG-010 (P2) — Tổng `% Độc bản + Nguyên văn + Paraphrase` vượt `100%` (`104.9%`) và `0`-prose có thể báo `100% Độc bản`
- **Bước tái hiện**: Chạy `"So sánh Nguồn Trực Tiếp"` với bài mẫu (độ nhạy `Standard`/`Relaxed`).
- **Thực tế**: Hiển thị `Tỷ lệ đạo văn: 50%` (`Độc bản: 50%`), nhưng bên dưới ghi `Nguyên văn: 36% · Paraphrase gần: 18.9%` (`36 + 18.9 = 54.9%`, tổng `50 + 54.9 = 104.9%`).
- **Mong đợi**: `exactMatchPct + paraphraseMatchPct` khớp nhất quán với `overallPlagiarismPct`, và `overallPlagiarismPct + uniquePct == 100%`; văn bản 0 từ văn xuôi không báo `100% Độc bản`.

### BUG-011 (P2) — Textarea chính và toàn bộ ô nhập nguồn đối chiếu trong tab Check Đạo Văn thiếu `id`/`<label>`/`aria-label`
- **Bước tái hiện**: Kiểm tra DOM tab `"Check Đạo Văn"` ở cả chế độ Web và `"So sánh Nguồn Trực Tiếp"`.
- **Thực tế**: `<textarea class="editor-textarea">` chính, các input URL nguồn `#1/#2` và textarea nguồn `#1/#2` không gắn `id`/`aria-label`.
- **Mong đợi**: Toàn bộ ô nhập liệu có `id` + `aria-label` (hoặc `<label htmlFor>`), các câu ColorGrade™ có `aria-pressed` và `aria-label` rõ ràng.

### BUG-012 (P3) — Bộ đếm từ trên Toast sau khi Lấy bài (`9.468 từ`) không khớp badge editor (`9.065 từ`)
- **Bước tái hiện**: Lấy bài Wikipedia TP.HCM và so sánh số từ trên toast với pill góc phải editor.
- **Thực tế**: Toast báo `9.468 từ` (dùng regex tách số/dấu phẩy ở `fetch-url.ts`), editor báo `9.065 từ` (dùng `normTokens`).
- **Mong đợi**: Dùng chung một hàm đếm từ `normTokens` ở cả backend và frontend để số từ luôn khớp tuyệt đối.

### BUG-013 (P3) — Nút tab vừa bỏ chọn nháy trắng-trên-trắng khi chuyển tab, `warningNote` cắt cụt giữa câu tiếng Anh và Mobile cuộn lồng khung nguồn
- **Bước tái hiện**: Chuyển giữa 2 tab chính ở `1440x900`; chạy Quét Web khi Gemini Grounding hết quota; thêm 2 nguồn so sánh trên Mobile `390x844`.
- **Thực tế**: `.mode-switch-btn` có `transition: all` khiến chữ trắng chưa kịp đổi màu đen khi nền gradient biến mất; `warningNote` cắt cụt `"...head to)."`; `.compare-src-list` khóa `max-height: 470px` trên Mobile gây cuộn lồng; tab Humanizer thiếu nút nhanh sang Check Đạo Văn cho bản nháp.
- **Mong đợi**: Chuyển tab không nháy màu; thông báo cảnh báo tiếng Việt trọn câu; bỏ cuộn lồng `.compare-src-list` trên Mobile; có nút chuyển nhanh từ bản nháp Humanizer sang Check Đạo Văn.

## 2. Nghi vấn (`Suspected`)
- Wikipedia vẫn còn dòng thông báo bảo trì kiểu MediaWiki (`ambox`) đầu bài khi bỏ header/footer (tách khỏi lỗi chức năng chặn, có thể lọc bổ sung lớp `.ambox`/`.mw-editsection`).

## 3. Ca chưa chạy (`Not Run`)
- Chưa test trên thiết bị vật lý iOS Safari / Android Chrome và Firefox Desktop.

## 4. Cải tiến (`Improvement`)
- Có thể bổ sung nút `"Check Đạo Văn"` ngay cạnh nút `"Chấm điểm 5 trục"` ở tab Humanizer cho cả bản nháp chưa viết lại.
