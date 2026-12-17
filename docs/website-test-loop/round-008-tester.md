# Báo Cáo Tester — website-test-loop (Vòng `round-008`)

- **Vai trò**: `Tester`
- **Vòng**: `round-008` (Kiểm thử sâu đa breakpoint: iPhone SE `375x812`, Tablet `768x1024`, Desktop `1440x900`, điều hướng lịch sử, bàn phím `Escape`)
- **Môi trường / URL / Build**:
  - URL đầu vào: `https://viethumanizer.io.vn/?cb=631`
  - URL thực tế (host-verified): `https://viethumanizer.io.vn` (`200 OK`, `v6.3.1` `f4aebf7`)
  - Cấu hình đã kiểm tra: Chromium Webview iPhone SE `375x812` (**Mô phỏng**), Tablet `768x1024` (**Mô phỏng**), Desktop `1440x900`
  - Cấu hình chưa kiểm tra: Thiết bị thật iOS Safari / Android Chrome, Firefox Desktop
  - Console / Network: `0` Console errors, `0` HTTP `>= 400` errors
  - Thời điểm quan sát: `2026-12-17 20:37 +07:00`

## 1. Tóm tắt các ca đã chạy

| Ca kiểm thử | Cấu hình | Kết quả | Quan sát thực tế |
| :--- | :--- | :--- | :--- |
| Full UX/UI 3 tab + `PricingModal` | iPhone SE `375x812` (Mô phỏng) | **PASS** | `0` tràn ngang (`maxR=350 <= 375`), `.topbar h=109.6px`, `.niotech-badge` không cắt, 3 tab đều hàng, 4 `.voice-btn` đủ chữ. |
| Full UX/UI `#humanizer` & `#serp` | Tablet `768x1024` (Mô phỏng) | **PASS** | `0` tràn ngang (`maxR=730.8 <= 768`), 4 `.voice-btn` 2x2 đủ chữ, `.status-tick-pill` & `.penbot-guide-card` sắc nét. |
| Luồng tương tác: bài mẫu BĐS → Kiểm tra nhanh → Back/Forward hash → `AuthModal` + `Escape` | Desktop `1440x900` | **PASS** | Chấm 5 trục mượt (`48%`, 13 câu), Back khôi phục đúng `#plagiarism` → `#humanizer`, `Escape` đóng modal gọn (`count=0`), `0` rò rỉ kỹ thuật. |
| Quan sát đỉnh khối `.hero` sau tương tác chuyển tab/scroll | Desktop `1440x900` | **FAIL** | `.niotech-badge` (`y=104.4`) và đỉnh `.niotech-star` bị kéo trượt lên `6.8px` vượt mép trên `.hero` (`y=111.2`) → **`BUG-026`**. |

## 2. Lỗi xác nhận (`Confirmed` — `OPEN`)

### BUG-026 — Khối `.hero` dùng `overflow: hidden` bị trình duyệt cuộn ngầm nội bộ (`scrollTop > 0`) sau khi thao tác chuyển tab trên Desktop `1440x900`, cắt nhẹ viền trên `.niotech-badge` và `.niotech-star`
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Desktop `1440x900` (`f4aebf7`, xác nhận trên ảnh chụp `step_20_media_0.png`)
- **Bước tái hiện**:
  1. Mở `https://viethumanizer.io.vn/` trên Desktop `1440x900`.
  2. Chuyển qua lại giữa các tab `#humanizer` → `#plagiarism` → `#serp` → quay về `#humanizer` rồi cuộn về đầu trang (`y=0`).
  3. Quan sát mép trên của khối `.hero`, ngôi sao `.niotech-star` và nhãn `.niotech-badge`.
- **Kết quả thực tế**: `.hero` bị cuộn ngầm nội bộ `~45px` khiến `.niotech-badge` (`y=104.4`) nhô lên `6.8px` trên biên trên `.hero` (`y=111.2`) và viền trên pill + phần thân `.niotech-star` bị cắt cụt, đồng thời tạo khoảng trống thừa dưới đáy `.hero`.
- **Kết quả mong đợi**: `.hero` cắt họa tiết nền bằng `overflow: clip` (không tạo vùng cuộn nội bộ), đảm bảo `.hero.scrollTop` luôn bằng `0` và `.niotech-badge` + `.niotech-star` luôn giữ nguyên padding `38px` bên trong `.hero` sau mọi thao tác.

## 3. Nghi vấn / Ca chưa chạy / Cải tiến
- **Nghi vấn**: Không có.
- **Ca chưa chạy**: Thiết bị vật lý iOS Safari / Android Chrome.
- **Cải tiến**: Không có mục mới ngoài `BUG-026`.
