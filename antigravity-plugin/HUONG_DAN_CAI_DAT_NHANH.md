# Hướng Dẫn Cài Đặt & Sử Dụng Nhanh — Viet Humanizer Studio v5.0.0 (Cho Team Content)

**Viet Humanizer Studio v5.0.0** là plugin chạy trực tiếp trên **Antigravity** (đồng bộ với Web App chính thức tại **`https://viethumanizer.io.vn`**) giúp team content kiểm tra đạo văn (DeepSearch™ Exact + Paraphrase), kiểm tra độ tự nhiên và viết lại bản nháp ChatGPT / Gemini thành bài tiếng Việt **0% AI · 0% Đạo văn · 100% người viết chuẩn Google E-E-A-T & AI Overviews** (nguy cơ báo oan **≤ 12%**).

- **Không tốn phí API rời** (dùng trực tiếp AI của Antigravity trên máy mỗi thành viên — tận dụng trọn gói Gemini Pro nếu có).
- **Hệ thống kiểm định khép kín 5 trục cục bộ** (Quetext · GPTZero · Turnitin · Google E-E-A-T 4 trụ · SEO & AI Overviews) + **Check Đạo Văn DeepSearch™ (`check_plagiarism.py`)** + phản biện độc lập qua 2 subagent `humanizer-editor` và `ai-critic`.
- **Bảo toàn 100% số liệu, mốc pháp lý và từ khóa SEO**, cấm tuyệt đối ký tự ẩn Zero-Width, homoglyph, dẫn nguồn mơ hồ và clickbait YMYL.

---

## Phần 1: Yêu cầu trước khi cài đặt (chỉ làm 1 lần)

1. Đã cài ứng dụng **Antigravity** trên máy tính cá nhân và đăng nhập tài khoản của bạn.
2. Máy có cài **Python 3** (miễn phí, không cần cài thêm bất kỳ thư viện ngoài nào):
   - Tải tại: `https://www.python.org/downloads/`
   - **QUAN TRỌNG (Windows):** Ở màn hình đầu tiên khi cài Python, tích chọn **`Add python.exe to PATH`** rồi bấm `Install Now`.

---

## Phần 2: Cài đặt trong 30 giây

### Cách 1: Cài tự động 1 chạm trên Windows (Khuyên dùng)
1. **Giải nén** toàn bộ file `viet-humanizer-v5.0.0-team-kit.zip` ra một thư mục (nhấp chuột phải -> **Extract All...**). *(Không chạy trực tiếp trong file ZIP chưa giải nén!)*
2. Mở thư mục vừa giải nén, **nhấp đúp** vào file **`CAI_DAT_WINDOWS.bat`**.
3. Khi màn hình hiện **`CAI DAT HOAN TAT - VIET HUMANIZER STUDIO v5.0.0 DA SAN SANG`** -> đóng cửa sổ cài đặt.
4. **Mở (hoặc tắt đi mở lại) ứng dụng Antigravity**. Vào mục **Customizations / Plugins**, kiểm tra **`Viet Humanizer Studio`** đang ở trạng thái **Bật (Enabled)** là xong!

### Cách 2: Cài tự động trên macOS / Linux
1. Giải nén file `viet-humanizer-v5.0.0-team-kit.zip`.
2. Mở Terminal tại thư mục vừa giải nén và chạy:
   ```bash
   chmod +x cai_dat_macos_linux.command
   ./cai_dat_macos_linux.command
   ```
3. Mở lại ứng dụng **Antigravity**.

---

## Phần 3: Câu lệnh mẫu để chạy ngay trong Antigravity

- **Viết lại bài BĐS / SEO chuẩn 0% AI & E-E-A-T:**
  > `Humanize bài này theo giọng bds-thuc-dia v5.0 chuẩn 0% AI & Google E-E-A-T, giữ từ khóa chính: "Vinhomes Kỳ Hòa"`
- **Check Đạo Văn (DeepSearch Web hoặc đối chiếu với URL / bài đối thủ):**
  > `Check đạo văn bài này (DeepSearch Web / so sánh với URL bài nguồn) và chỉ ra câu trùng lặp nguyên văn hoặc paraphrase`
- **Chỉ chấm điểm 5 trục & kiểm tra lỗi E-E-A-T / AI Overviews:**
  > `Kiểm tra 5 trục (độ tự nhiên 0% AI + E-E-A-T + chuẩn SEO AI Overviews) cho bài viết này`
- **Gỡ cài đặt trên Windows:** Nhấp đúp `GO_CAI_DAT_WINDOWS.bat` và nhập `Y`.
