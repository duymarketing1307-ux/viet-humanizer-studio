# Kế Hoạch Sửa Lỗi (Planner) — website-test-loop (Vòng `round-010`)

- **Vai trò**: `Planner`
- **Vòng**: `round-010`
- **Đầu vào**: [round-010-tester.md](./round-010-tester.md), [BUGS.md](./BUGS.md), [STATE.md](./STATE.md)
- **Trạng thái bàn giao sang Code**: Chuyển `BUG-033` sang `PLANNED` (`0` lỗi `BLOCKED`), phát hành bản hoàn thiện **`v7.0.2`** lên `https://viethumanizer.io.vn/`.

---

## BUG-033 (`P3` → `PLANNED`) — Đồng bộ 100% thông điệp `10 ngày Pro` trong `AuthModal` khi có mã mời & tinh gọn chiều cao tab `PublishKitModal` trên `360x800`
- **Nguyên nhân gốc (đã xác minh)**:
  - `src/components/AuthModal.tsx:121, 148, 170` ghi cứng chuỗi `"7 ngày"` trong khi nút submit ở dòng 250 đã kiểm tra `referralCode.trim()`.
  - `src/styles.css` `@media (max-width: 640px)` đặt `padding: 8px 6px; font-size: 11.8px; gap: 3px` cho `.publish-modal-tabs .tab-btn` làm chiều cao chạm `62.90px` ở bề rộng `360px`.
- **Hướng sửa**:
  - Tính `const hasReferralBonus = referralCode.trim().length >= 5; const trialDays = hasReferralBonus ? 10 : 7;` trong `AuthModal.tsx` để cập nhật động tiêu đề, nhãn tab, hộp quà `.trial-gift-box` và thông báo fallback sau đăng ký (đồng thời bỏ từ kỹ thuật `"Humanize"` thay bằng `"Viết lại tự nhiên"`).
  - Tinh gọn `.publish-modal-tabs .tab-btn` trên `<= 640px` về `font-size: 11px; padding: 6px 4px; gap: 2px; line-height: 1.15; min-height: 40px` và nâng phiên bản `7.0.2`.
- **Tiêu chí nghiệm thu**:
  - Truy cập `/?ref=VH777888` → bấm mở `AuthModal`: `#auth-modal-title`, tab đăng ký và `.trial-gift-box` đều hiển thị `"10 ngày"` đồng nhất với Hero.
  - Ở `360x800`, 3 nút `.publish-modal-tabs .tab-btn` cao `<= 56px` và `0px` tràn ngang.
