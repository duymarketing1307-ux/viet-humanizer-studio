# Báo Cáo Tester (Kiểm Thử Căng Thẳng & Hồi Quy) — app-test-loop (Vòng `round-008`)

- **Vai trò**: `Tester`
- **Vòng**: `round-008`
- **Mục tiêu**: Kiểm thử căng thẳng & hồi quy toàn diện trên toàn bộ hệ sinh thái Desktop Antigravity Plugin `viet-humanizer` v5.0.0 và Chrome Extension PenBot MV3 v1.1.0 sau các bản vá Vòng 7.
- **Môi trường / Build**:
  - Thiết bị thực tế: **Physical** Microsoft Windows NT 10.0.26300.0 (AMD64), Python 3.14.7, Node.js runtime
  - Thời điểm quan sát: `2026-12-17 21:41 +07:00`

## Bảng kết quả kiểm thử căng thẳng & hồi quy (Vòng 8)

| Mã ca | Kịch bản kiểm thử | Kết quả | Bằng chứng đo thực tế |
| :--- | :--- | :--- | :--- |
| `R8-01` | Kiểm tra cú pháp `ast.parse` toàn bộ 4 script Python (`analyze_human_score.py`, `check_plagiarism.py`, `perturb_humanizer.py`, `render_scorecard.py`) | **PASS** | `4/4` tệp hợp lệ cú pháp Python 3.14, `0` lỗi. |
| `R8-02` | Kiểm tra cú pháp JS (`node --check`) trên `chrome-extension/background.js` & `popup.js` | **PASS** | `rc=0` cả 2 tệp, `0` lỗi cú pháp. |
| `R8-03` | Cạnh biên Brand Voice: văn bản tiếng Việt dạng tổ hợp `NFD` đối chiếu JSON `NFC` + JSON rỗng `{ schema, profiles: [] }` | **PASS** | Bắt đúng `nfd_viol = 1`, JSON rỗng thoát sạch `rc=0` (`empty_checked = 0`, không crash). |
| `R8-04` | Chặn tệp nhị phân (`\x00`) ở cả `--input` lẫn `--brand-voice` trong `analyze_human_score.py` | **PASS** | Cả hai trả `rc=2`, `0` dòng `Traceback`. |
| `R8-05` | Đối chiếu từng byte 3 chiều: Repo `antigravity-plugin/viet-humanizer` ↔ Bản cài cục bộ `.gemini\config\plugins\viet-humanizer` ↔ `viet-humanizer-v5.0.0-team-kit.zip` | **PASS** | Khớp `14/14` tệp (`parity = True`), `0` rác `__pycache__`/`.pyc`. |
| `R8-06` | Đối chiếu từng byte 2 chiều: `chrome-extension/` ↔ `public/downloads/viet-humanizer-chrome-extension.zip` | **PASS** | Khớp `8/8` tệp (`parity = True`), dung lượng ZIP `13.104` bytes. |
| `R8-07` | Cài mới → Cài đè nâng cấp → Gỡ sạch hoàn toàn trong sandbox Windows (`USERPROFILE` cô lập) bằng `CAI_DAT_WINDOWS.bat` & `GO_CAI_DAT_WINDOWS.bat` từ tệp ZIP | **PASS** | `inst1=0`, `inst2=0`, `plugin.json` tồn tại sau cài, `uninst=0`, thư mục được xóa sạch (`removed = True`). |

## Phân loại phát hiện Vòng 8
- **Lỗi xác nhận mới (`Confirmed`)**: **`0` lỗi**.
- **Nghi vấn**: Không có.
- **Ca chưa chạy**: Chạy trực tiếp trình cài đặt `cai_dat_macos_linux.command` trên macOS/Linux thực tế và nạp unpacked lên trình duyệt Chrome người dùng (đã kiểm chứng manifest MV3, kích thước PNG IHDR, cú pháp JS & giới hạn URL encode thực tế).
- **Cải tiến**: Đã hoàn thành hiển thị bộ đếm từ theo thời gian thực và tự sao chép toàn văn vào Clipboard khi văn bản vượt 3.600 byte trong `popup.js`.

## Kết luận
- Hoàn tất đủ 2 vòng QA `/app-test-loop` (`round-007` & `round-008`): `4/4` lỗi mới (`BUG-017`..`BUG-020`) `VERIFIED`, `0` lỗi mới ở Vòng 8. Tổng lũy kế toàn dự án: **`20/20` lỗi `VERIFIED`**, `0` lỗi mở.
