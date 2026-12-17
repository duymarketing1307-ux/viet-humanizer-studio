# Báo Cáo Tester (Kiểm Thử Hồi Quy Sâu) — website-test-loop (Vòng `round-010`)

- **Vai trò**: `Tester`
- **Vòng**: `round-010`
- **Phạm vi**: Kiểm thử hồi quy sâu toàn diện phiên bản `v7.0.1` (`519e503`) trên 5 kích thước màn hình (`1440x900`, `768x1024`, `390x844`, `375x812`, `360x800`), kiểm tra luồng nhận văn bản từ Chrome Extension PenBot (`?text=...#plagiarism`), trang báo cáo công khai 404 (`#report=khong-ton-tai`), điều hướng Back/Forward lịch sử trình duyệt, toàn bộ 5 Modals (`PublishKit`, `Pricing`, `Auth`, `BrandVoice`, `History`), và tính đồng nhất câu chữ ưu đãi giới thiệu `?ref=...`.
- **Môi trường / Build**:
  - URL: `https://viethumanizer.io.vn/` (`v7.0.1`, commit `519e503`)
  - Thời điểm quan sát: `2026-12-17 21:51 +07:00`
  - **Console / Network**: `0` Console errors, `0` lỗi HTTP `>= 400` bất thường (chỉ có `GET /api/reports?slug=khong-ton-tai` trả `404` đúng thiết kế).

## 1. Kết quả kiểm thử hồi quy diện rộng (Vòng 10)

| Hạng mục kiểm thử | Kết quả | Bằng chứng thực tế |
| :--- | :--- | :--- |
| Truyền văn bản từ Chrome Extension (`/?text=Kiem%20thu...#plagiarism`) | **PASS** | Tab `#plagiarism` tự kích hoạt (`aria-selected="true"`), khung nhập tự điền đúng `"Kiem thu chuyen tu Chrome PenBot v1.1"`. |
| Link báo cáo không tồn tại (`/#report=khong-ton-tai`) & quay lại Studio | **PASS** | Hiện thông báo thân thiện `"Không tìm thấy link báo cáo này hoặc báo cáo đã bị xóa."`; bấm `"Quay lại Viet Humanizer Studio"` trở về `#humanizer` mượt mà, `0` lỗi JS. |
| Điều hướng Back / Forward giữa `#humanizer` ↔ `#plagiarism` ↔ `#serp` | **PASS** | URL hash và tab đang chọn đồng bộ chính xác 100% ở cả `Back` lẫn `Forward`. |
| `BrandVoiceModal` & `HistoryModal` (mở & đóng bằng `Escape`) | **PASS** | Mở sạch, đóng sạch (`[role="dialog"] = 0`), không lỗi focus. |
| Khung hình đa thiết bị `375x812`, `390x844`, `768x1024`, `1440x900` | **PASS** | `0` tràn ngang thẻ nội dung & thanh điều hướng (`375`: `maxRight=350`, `390`: `maxRight=361.2`, `768`: `maxRight=730.8`). |
| Đồng bộ thông điệp ưu đãi khi vào từ `?ref=VH777888` mở `AuthModal` & chiều cao tab `PublishKitModal` ở `360x800` | **FAIL (P3)** | Phát hiện 2 điểm tinh chỉnh cuối cùng gom vào **`BUG-033`**. |

## 2. Lỗi xác nhận (`Confirmed` — `OPEN`)

### BUG-033 — Tiêu đề/hộp quà `AuthModal` vẫn hiện `"7 ngày Pro"` khi mở từ link mời `?ref=...` (trong khi Hero hứa `"10 ngày"`) và tab `PublishKitModal` cao `62.90px` ở `360x800`
- **Mức độ**: `P3` | **Trạng thái**: `OPEN`
- **Cấu hình**: Desktop `1440x900` & Android `360x800` (Mô phỏng viewport, `519e503`)
- **Bước tái hiện**:
  1. Truy cập `https://viethumanizer.io.vn/?ref=VH777888`, bấm thẻ quà mời `"Nhận 10 ngày Pro 0đ"`. Quan sát tiêu đề modal, nhãn tab `"Đăng ký"` và hộp quà `.trial-gift-box` trong `AuthModal`.
  2. Ở viewport `360x800`, mở `PublishKitModal` và đo chiều cao 3 nút `.publish-modal-tabs .tab-btn`.
- **Kết quả thực tế**:
  - (a) Ô mã giới thiệu đã điền `VH777888` và nút gửi ghi `"10 ngày Pro 0đ"`, nhưng tiêu đề modal (`#auth-modal-title`), tab đăng ký và hộp quà `.trial-gift-box` vẫn giữ cứng `"7 ngày Pro miễn phí"` — gây lệch kỳ vọng với Hero (`10 ngày`).
  - (b) Trên Android `360x800`, `.publish-modal-tabs .tab-btn` cao `62.90px` (vượt nhẹ ngưỡng gọn `<= 58px` do padding/font chữ 2 dòng).
- **Kết quả mong đợi**: Khi `referralCode.trim().length >= 5`, toàn bộ tiêu đề, tab và hộp quà trong `AuthModal` tự động hiển thị nhất quán **`10 ngày Pro (0đ)`**; chiều cao `.publish-modal-tabs .tab-btn` trên `360x800` gọn `<= 56px`.
