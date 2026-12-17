# Báo Cáo Retest (Tester) — website-test-loop (Vòng `round-008`)

- **Vai trò**: `Tester (Retest)`
- **Vòng**: `round-008`
- **Môi trường / URL / Build**:
  - URL đầu vào: `https://viethumanizer.io.vn/?cb=632`
  - URL thực tế (host-verified): `https://viethumanizer.io.vn` (`200 OK`)
  - Build: `v6.3.2` (`bf70435`, xác nhận qua `/api/status`)
  - Cấu hình kiểm chứng: Chromium Webview Desktop `1440x900` & Mobile Android `360x800` (**Mô phỏng viewport**)
  - Console / Network: `0` Console errors, `0` HTTP `>= 400` errors
  - Thời điểm quan sát: `2026-12-17 20:43 +07:00`

## Kết quả xác minh lỗi

### BUG-026 — `VERIFIED`
- **Bằng chứng thực tế (Desktop `1440x900`)**:
  - Tái hiện đúng kịch bản gốc: `"Dùng bài mẫu BĐS"` → `"Kiểm tra nhanh"` → chuyển tab `#plagiarism` → `#serp` → `#humanizer` → Back/Forward → cuộn về đầu trang (`y=0`).
  - `.hero`: `y=111.2, h=515.9`; `.niotech-badge`: `y=150.0 = hero.y + 38.8px` (`>= hero.y + 30px`, hoàn toàn nằm trọn bên trong `.hero`); `.niotech-star` góc trên trái: `y=133.3..137.2 = hero.y + 22.1..26.0px` (`>= hero.y + 20px`, không còn cắt mép trên, xác nhận trực quan trên ảnh chụp `final_step_36.png`).
  - Toàn bộ 4 thẻ giọng văn `.voice-btn` nằm cân đối 1 hàng (`y=700, w=297.6, h=65`), hiển thị đủ 100% văn bản.
- **Hồi quy Mobile Android `360x800`**:
  - Sau khi chuyển tab `#serp` → `#humanizer`: `.topbar h=109.6px` (`<= 125px`, `right=334.8 <= 360`), `.hero y=133.6`, `.niotech-badge y=152.4 = hero.y + 18.8px` (`>= hero.y + 14px`, không cắt mép trên).

## Kết luận vòng 7–8
Hoàn tất trọn vẹn **2 vòng QA UX/UI & Mobile** (`/website-test-loop` `round-007` & `round-008`): `5/5` lỗi mới (`BUG-022`..`BUG-026`) đều đã `VERIFIED`, `0` lỗi mở; tổng lũy kế toàn dự án `26/26` lỗi `VERIFIED`, `0` Console errors, `0` Network errors.
