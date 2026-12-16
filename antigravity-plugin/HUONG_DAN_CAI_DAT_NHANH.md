# Hướng Dẫn Cài Đặt & Sử Dụng Nhanh — Viet Humanizer Studio v3.0.0 (Cho Team Content)

**Viet Humanizer Studio v3.0.0** là plugin chạy trực tiếp trên **Antigravity** giúp team content biến bản nháp ChatGPT / Gemini thành bài viết tiếng Việt chuẩn người thật (mục tiêu **0% AI · Nguy cơ báo oan ≤ 12% · 100% An toàn Google SEO**).

- **Không tốn phí API rời** (dùng trực tiếp AI của Antigravity trên máy mỗi thành viên).
- **Không cần kiểm tra lại trên công cụ thứ 3** (tự kiểm định khép kín 4 trục cục bộ + phản biện độc lập qua 2 subagent `humanizer-editor` và `ai-critic`).
- **Bảo toàn 100% số liệu, mốc pháp lý và từ khóa SEO**, tuyệt đối không chèn ký tự ẩn gây phạt Google.

---

## Phần 1: Yêu cầu trước khi cài đặt (chỉ làm 1 lần)

1. Đã cài ứng dụng **Antigravity** trên máy tính cá nhân và đăng nhập tài khoản của bạn.
2. Máy có cài **Python 3** (miễn phí, không cần cài thêm bất kỳ thư viện nào):
   - Nếu chưa có, tải tại: `https://www.python.org/downloads/`
   - **QUAN TRỌNG (Windows):** Ở màn hình đầu tiên khi cài Python, nhớ tích chọn ô **`Add python.exe to PATH`** rồi bấm `Install Now`.

---

## Phần 2: Cài đặt trong 30 giây

### Cách 1: Cài tự động 1 chạm trên Windows (Khuyên dùng)
1. **Giải nén** toàn bộ file `viet-humanizer-v3.0.0-team-kit.zip` ra một thư mục (nhấp chuột phải -> **Extract All...**). *(Không chạy trực tiếp khi chưa giải nén!)*
2. Mở thư mục vừa giải nén, **nhấp đúp** vào file **`CAI_DAT_WINDOWS.bat`**.
3. Khi màn hình hiện **`CAI DAT HOAN TAT!`** -> đóng cửa sổ cài đặt.
4. **Mở (hoặc tắt đi mở lại) ứng dụng Antigravity**. Vào mục **Customizations / Plugins**, kiểm tra thấy **`Viet Humanizer Studio`** đang ở trạng thái **Bật (Enabled)** là xong!

### Cách 2: Cài tự động trên macOS / Linux
1. Giải nén file `viet-humanizer-v3.0.0-team-kit.zip`.
2. Mở Terminal tại thư mục vừa giải nén và chạy:
   ```bash
   chmod +x cai_dat_macos_linux.command
   ./cai_dat_macos_linux.command
   ```
3. Mở lại ứng dụng **Antigravity**.

### Cách 3: Cài thủ công (nếu máy công ty chặn chạy file `.bat`)
Copy nguyên thư mục **`viet-humanizer`** (bên trong có file `plugin.json`) vào đúng đường dẫn sau:
- **Windows:** Mở thanh địa chỉ File Explorer, dán `%USERPROFILE%\.gemini\config\plugins\` rồi Enter (tạo thư mục `plugins` nếu chưa có) -> dán thư mục `viet-humanizer` vào trong.
- **macOS / Linux:** Dán thư mục `viet-humanizer` vào `~/.gemini/config/plugins/`.

---

## Phần 3: Mẫu câu lệnh (Prompt) dùng hằng ngày cho Team Content

Mở một cuộc hội thoại mới trong **Antigravity**, dán bài nháp từ ChatGPT/Gemini (hoặc tải thẳng file PDF / ảnh chụp bài viết) và gõ một trong các câu lệnh sau:

### 1. Viết lại bài dự án BĐS chuẩn SEO *(Dùng nhiều nhất)*
> `"Humanize bài này theo giọng bds-thuc-dia, giữ từ khóa chính: [Tên dự án / Từ khóa SEO]"`

### 2. Viết lại bài tin tức / Blog SEO chuẩn báo chí (VnExpress / CafeF)
> `"Humanize bài này theo giọng bao-chi-seo, giữ các từ khóa: [Từ khóa 1], [Từ khóa 2]"`

### 3. Viết lại bài chia sẻ trải nghiệm / Review thực tế
> `"Khử mùi AI bài này theo giọng review-trai-nghiem, giữ nguyên toàn bộ số liệu và giá bán"`

### 4. Viết lại bài phân tích chuyên sâu cho nhà đầu tư
> `"Humanize bài này theo giọng chuyen-gia-phan-tich, giữ nguyên ranh giới pháp lý và số liệu gốc"`

### 5. Chỉ kiểm tra & soi điểm yếu bài viết sẵn có (không viết lại toàn bài)
> `"Chạy bộ đo 4 trục v3.0 và soi điểm yếu Weak-Spot / lỗi mùi AI của bài viết này giúp tôi"`

---

## Phần 4: Kết quả bạn nhận được sau mỗi lần chạy

Mỗi lần chạy, Antigravity sẽ tự động thực hiện đủ 6 pha khép kín:
1. Đo nền bản AI gốc và khóa 100% số liệu, địa chỉ, mốc thời gian, từ khóa SEO vào **Fact-Sheet**.
2. Giao subagent **`humanizer-editor`** viết mới cách ly hoàn toàn (không nhìn câu chữ ChatGPT gốc).
3. Tự chạy bộ đo **4 trục cục bộ** (`Quetext · GPTZero · Turnitin/Originality · Google SEO`) cho đến khi `Human Score >= 95/100` và `False-Flag Risk <= 12%`.
4. Giao subagent **`ai-critic`** đọc mù để soi nốt câu chốt thắt nơ, lặp ý, cụm dịch cứng -> trả lại sửa sạch hoàn toàn.
5. Trả về **toàn văn bài viết hoàn chỉnh** ngay trong khung chat + file báo cáo **`scorecard.html`** (có 4 thanh điểm trục, bản đồ cửa sổ trượt xanh và nút Copy 1 chạm cho WordPress / Plain Text).

---

## Câu hỏi thường gặp (Troubleshooting)

- **Cài xong nhưng vào Antigravity chưa thấy plugin?**
  Tắt hẳn Antigravity (kể cả biểu tượng dưới khay hệ thống) rồi mở lại để tải lại danh sách plugin mới.
- **Báo lỗi không chạy được script Python (`python is not recognized`)?**
  Cài Python 3 tại `https://www.python.org/downloads/`, nhớ tích chọn **`Add python.exe to PATH`**, rồi khởi động lại máy hoặc Antigravity.
- **Muốn cập nhật phiên bản mới sau này?**
  Chỉ cần tải gói `.zip` mới, giải nén và chạy lại `CAI_DAT_WINDOWS.bat` (script tự động ghi đè sạch lên bản cũ).
- **Muốn gỡ bỏ plugin?**
  Chạy file `GO_CAI_DAT_WINDOWS.bat` (hoặc tắt trực tiếp trong mục Plugins của Antigravity).
