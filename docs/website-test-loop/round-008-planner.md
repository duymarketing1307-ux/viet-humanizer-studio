# Kế Hoạch Sửa Lỗi (Planner) — website-test-loop (Vòng `round-008`)

- **Vai trò**: `Planner`
- **Vòng**: `round-008`
- **Đầu vào**: [round-008-tester.md](./round-008-tester.md), [BUGS.md](./BUGS.md), [STATE.md](./STATE.md)
- **Trạng thái bàn giao sang Code**: Chuyển `BUG-026` sang `PLANNED`.

---

## BUG-026 (`P2` → `PLANNED`) — `.hero` bị cuộn ngầm nội bộ (`scrollTop > 0`) làm cắt mép trên `.niotech-badge` & `.niotech-star`
- **Nguyên nhân gốc (đã xác minh)**: `src/styles.css:345` đặt `overflow: hidden;` trên `.hero` trong khi bên trong chứa họa tiết âm `.niotech-orb-1 { top: -70px }` / `.niotech-orb-2 { bottom: -60px }` và các nút tương tác (`.mode-switch-btn`, `.niotech-badge`). Theo chuẩn CSS, `overflow: hidden` vẫn tạo một **scroll container**, nên khi trình duyệt thực thi focus/auto-scroll tới nút bên trong, `.hero.scrollTop` có thể tự nhảy `> 0`, đẩy phần trên `.hero-inner` và `.niotech-star` vượt lên khỏi viền trên và bị cắt.
- **Hướng sửa**: Thay `overflow: hidden;` thành `overflow: clip;` tại `.hero` trong `src/styles.css:345`. `overflow: clip` giữ nguyên việc cắt gọn 2 vòng sáng `.niotech-orb` theo bo góc `border-radius` mà **tuyệt đối không tạo scroll container**, khóa vĩnh viễn `scrollTop = 0`.
- **Tệp ảnh hưởng**: `src/styles.css`, `package.json`, `functions/api/status.ts` (`6.3.2`).
- **Tiêu chí nghiệm thu**: Sau khi chuyển tab qua lại `#humanizer` → `#plagiarism` → `#serp` → Back trên Desktop `1440x900` và Mobile `360x800`, `.niotech-badge.y >= .hero.y + 30` (Desktop) / `>= .hero.y + 14` (Mobile) và `.niotech-star` hiển thị trọn vẹn 100% không bị cắt.
- **Phạm vi hồi quy**: Desktop `1440x900` và Mobile `360x800`, 0 tràn ngang, 0 Console/Network errors.
