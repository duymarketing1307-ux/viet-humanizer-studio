# Báo Cáo Tester — website-test-loop (Vòng `round-009`)

- **Vai trò**: `Tester`
- **Vòng**: `round-009`
- **Phạm vi**: Kiểm thử toàn diện bản nâng cấp thương mại **Viet Humanizer Studio v7.0.0** (tốc độ xử lý & bộ đếm tiến trình thật, Sửa 1 câu tại chỗ trên `#humanizer` & `#plagiarism`, Tạo bài nháp từ dàn ý SERP & Làm mới bài cũ theo URL, Bộ Xuất bản `PublishKitModal` WordPress/Google Docs/Schema/Chrome Extension, Link báo cáo công khai `#report=...`, gói 4 tầng `Agency` trên `PricingModal`, và luồng mời bạn `?ref=VHXXXXXX`) trên `https://viethumanizer.io.vn/`.
- **Môi trường / Build**:
  - URL đầu vào: `https://viethumanizer.io.vn/` (`200 OK`, không redirect lỗi)
  - Build kiểm thử: `v7.0.0` (commit `e8c6292`)
  - Cấu hình đã kiểm tra: Chromium Webview Desktop `1440x900`, Mobile iPhone `390x844` (**Mô phỏng viewport**), Mobile Android `360x800` (**Mô phỏng viewport**)
  - Thời điểm quan sát: `2026-12-17 21:35 +07:00`
  - **Console / Network**: `0` Console errors, `0` lỗi HTTP `>= 400` bất thường (`GET /api/reports?slug=khong-ton-tai` trả `404` JSON như thiết kế và hiện màn hình thân thiện).

## 1. Tóm tắt các ca đã chạy

| Ca kiểm thử | Cấu hình | Kết quả | Quan sát thực tế |
| :--- | :--- | :--- | :--- |
| Tải bài mẫu + kiểm tra nhanh `#humanizer`, bấm `.sent-fix-btn` & kiểm tra Export Bar | `1440x900`, `390x844`, `360x800` | **FAIL** | Hoạt động đúng chức năng nhưng trên Mobile, `.export-bar .btn` cao `33.2px` và `.sent-fix-btn` cao `32.0px` (`< 36px`) → **`BUG-030`**. |
| Mở `PublishKitModal`, kiểm tra 3 tab, Copy Google Docs / Schema, phím `Tab` và `Escape` | `1440x900`, `390x844`, `360x800` | **FAIL** | (1) `Tab` thoát ra ngoài modal xuống `.topbar` và `Escape` làm mất focus (`count = 0`) → **`BUG-027`**; (2) Android `360x800` `.publish-copy-bar` & `.schema-code-box` tràn `286.76px / 267.6px` (`+19.16px`) → **`BUG-028`**; (3) 3 nút `.tab-btn` gói 4–5 dòng cao `101.6px` trên `360px` và rớt 2 dòng trên Desktop → **`BUG-029`**. |
| Quét Đạo văn (Compare Mode) + mở nút Sửa 1 câu tại chỗ `.surgical-fix-bar` + kiểm tra White-Label A11y | `1440x900`, `390x844`, `360x800` | **FAIL** | (1) `.surgical-fix-bar button` cao `31.63px` trên Mobile → **`BUG-030`**; (2) `.colorgrade-box` còn `aria-label="Kết quả bôi màu ColorGrade"` lộ tên mã nội bộ → **`BUG-031`**. |
| Truy cập bằng link giới thiệu `https://viethumanizer.io.vn/?ref=VH777888` | `1440x900` | **FAIL** | Mở `AuthModal` có điền sẵn `VH777888`, nhưng ngoài trang chủ Hero vẫn hiển thị `"7 ngày dùng thử Pro"` và chưa thông báo mã quà mời `VH777888` (+3 ngày thành 10 ngày) → **`BUG-031`**. |
| Kiểm tra `#serp` 2 chế độ con (Dàn ý mới & Làm mới bài cũ theo URL) + nhãn tick trạng thái | `1440x900`, `390x844`, `360x800` | **FAIL** | Chuyển 2 tab con mượt, không lỗi; nhưng nhãn `.status-tick-pill` bị rớt mồ côi 1 chữ `"sàng"` sang dòng 2 trên `390px` & `360px` → **`BUG-032`**. |
| Kiểm tra `PricingModal` 4 gói (`Free`, `Pro`, `Premium`, `Agency`) | `1440x900`, `390x844`, `360x800` | **FAIL** | 4 cột cân đối, nhưng nút CTA `.btn-primary` (`38.87px`) lệch cao `1.6px` so với `.btn-secondary` (`40.48px`) trên Desktop do thiếu `border` → **`BUG-032`**. |
| Truy cập `#report=khong-ton-tai` & tải `/downloads/viet-humanizer-chrome-extension.zip` | `1440x900` | **PASS** | `#report=khong-ton-tai` hiện thông báo thân thiện + nút quay lại Studio; tệp Extension ZIP phản hồi `200 OK`. |

## 2. Lỗi xác nhận (`Confirmed` — `OPEN`)

### BUG-027 — `PublishKitModal` thiếu khóa focus (`Tab` focus trap) và mất hoàn toàn focus khi đóng bằng phím `Escape`
- **Mức độ**: `P1` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Desktop `1440x900` (`e8c6292`)
- **Bước tái hiện**: Mở `PublishKitModal` từ nút `"Xuất bản WP / Docs / SEO"`, nhấn phím `Tab` liên tiếp 12–15 lần, sau đó nhấn `Escape`.
- **Kết quả thực tế**: `Tab` thoát ra ngoài lớp nền tối lên các nút `.topbar`; sau khi bấm `Escape`, `focusAfterEsc.count = 0` (không trả focus về nút kích hoạt).
- **Kết quả mong đợi**: Giữ `Tab`/`Shift+Tab` xoay vòng khép kín trong `PublishKitModal` và khôi phục đúng `document.activeElement` trước đó khi đóng bằng `Escape` hoặc nút đóng.

### BUG-028 — `PublishKitModal` tràn ngang `+19.16px` ở Android `360x800` tại `.publish-copy-bar` và `.schema-code-box`
- **Mức độ**: `P1` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Mobile Android `360x800` (Mô phỏng viewport, `e8c6292`)
- **Bước tái hiện**: Mở `PublishKitModal` ở viewport `360x800` và đo chiều rộng `.publish-copy-bar` và `.schema-code-box` so với khung chứa nội dung `267.6px`.
- **Kết quả thực tế**: `.publish-copy-bar` và `.schema-code-box` đo được `286.76px` (`+19.16px` tràn khỏi khung nội dung, tạo thanh cuộn ngang thừa trong modal).
- **Kết quả mong đợi**: Mọi phần tử con trong tab pane của `PublishKitModal` có `min-width: 0; max-width: 100%`, không phát sinh tràn ngang (`0px` overflow) trên `360x800`.

### BUG-029 — Thanh 3 tab trong `PublishKitModal` nhãn quá dài, gói thành 4–5 dòng chật chội (`101.6px` trên `360px`) và rớt 2 dòng cả trên Desktop
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Desktop `1440x900`, iPhone `390x844`, Android `360x800` (`e8c6292`)
- **Kết quả thực tế**: Nhãn dài (`"Meta SEO, Google Docs & Schema"`, `"Đăng nháp WordPress 1 chạm"`, `"Tiện ích Chrome PenBot"`) làm chiều cao tab đội lên `101.6px` ở `360x800`, `84px` ở `390x844` và rớt 2 dòng ở `1440x900`.
- **Kết quả mong đợi**: Rút gọn nhãn trực quan 1 dòng trên Desktop (`Meta & Schema`, `Đẩy WordPress`, `Chrome PenBot`), bố cục 3 cột đều gọn gàng `<= 56px` trên Mobile.

### BUG-030 — Các nút v7.0 mới (`.export-bar .btn`, `.sent-fix-btn`, `.surgical-fix-bar button`) có chiều cao `< 36px` trên Mobile
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: iPhone `390x844` & Android `360x800` (Mô phỏng viewport, `e8c6292`)
- **Kết quả thực tế**: Đo thực tế trên Mobile: `#humanizer .export-bar .btn = 33.2px`, `.sent-fix-btn = 32.0px`, `#plagiarism .surgical-fix-bar button = 31.63px`.
- **Kết quả mong đợi**: Tất cả nút tương tác trên Mobile đạt `min-height >= 38px` dễ bấm bằng ngón tay.

### BUG-031 — Lộ tên mã `"ColorGrade"` trong `aria-label` ở `#plagiarism` và thiếu thông báo quà mời `+3 ngày` trên Hero khi vào từ `?ref=...`
- **Mức độ**: `P2` | **Trạng thái**: `OPEN`
- **Cấu hình**: Chromium Desktop `1440x900` (`e8c6292`)
- **Kết quả thực tế**: (a) `.colorgrade-box` mang `aria-label="Kết quả bôi màu ColorGrade"`; (b) truy cập `/?ref=VH777888` không hiện mã mời `VH777888` hay thông báo tặng `10 ngày` Pro ngay trên Hero trước khi bấm đăng ký.
- **Kết quả mong đợi**: Thay `aria-label` thuần tiếng Việt (`"Kết quả bôi màu đoạn trùng lặp"`); khi có mã `?ref=...` và chưa đăng nhập, hiển thị ngay thẻ quà mời `Quà mời VH777888 — Tặng 10 ngày Dùng thử Pro (0đ)` trên Hero.

### BUG-032 — Nhãn `.status-tick-pill` ở `#serp` rớt chữ mồ côi `"sàng"` trên Mobile và 4 nút CTA trong `PricingModal` lệch cao `1.6px` trên Desktop
- **Mức độ**: `P3` | **Trạng thái**: `OPEN`
- **Cấu hình**: Desktop `1440x900`, iPhone `390x844`, Android `360x800` (`e8c6292`)
- **Kết quả thực tế**: (a) `"✓ Hệ thống phân tích Top Google Việt Nam sẵn sàng"` rớt 1 chữ `"sàng"` sang dòng 2 trên Mobile; (b) `.btn-primary` (`38.87px`) thấp hơn `.btn-secondary` (`40.48px`) `1.6px` do thiếu `border: 1.5px solid transparent`.
- **Kết quả mong đợi**: `.status-tick-pill` gọn 1 dòng sạch (`✓ Phân tích Top Google Việt Nam sẵn sàng`); cả 4 nút CTA trong `PricingModal` bằng nhau tuyệt đối (`0.0px` chênh lệch).
