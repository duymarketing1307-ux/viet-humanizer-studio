# Viet Humanizer Studio v5.0 — Web App (`viethumanizer.io.vn`) + Antigravity Plugin

Hệ thống content SEO toàn diện **v5.0**: **Khử AI 5 trục E-E-A-T**, **Brand Voice & Từ cấm công ty**, **Lịch sử bài viết (Autosave)**, **Nhập/Xuất `.docx` / `.pdf` & PDF Scorecard**, **Check Đạo Văn DeepSearch™ + ColorGrade™**, và **Phân tích đối thủ Top Google + Dàn ý Query Fan-Out**.

- **Web App chính thức:** https://viethumanizer.io.vn/ ([Giới thiệu](https://viethumanizer.io.vn/gioi-thieu/) · [Hướng dẫn sử dụng](https://viethumanizer.io.vn/huong-dan/) · [Bảng giá](https://viethumanizer.io.vn/bang-gia/))
- **Kho mã nguồn:** https://github.com/duymarketing1307-ux/viet-humanizer-studio

---

## Cấu trúc kho mã nguồn

| Thư mục / Tệp | Chức năng |
|---|---|
| `src/` | Giao diện React 19 + TypeScript (3 tab): **Khử AI 5 trục E-E-A-T** (tải `.docx`/`.pdf`, xuất Word `.docx` & PDF Scorecard, Lịch sử bài viết, Brand Voice + từ cấm công ty), **Check Đạo Văn DeepSearch™ + ColorGrade™**, và **Phân tích Đối thủ Top Google + Query Fan-Out** |
| `functions/api/` | Cloudflare Pages Functions (`/api/status`, `/api/models`, `/api/llm`, `/api/fetch-url`, `/api/plagiarism`, `/api/serp-outline`) tích hợp Gemini US Relay + Serper Google Search Việt Nam (hỗ trợ cả Secret `SERPER_API_KEY` lẫn `Serper`) |
| `relay-worker/` | Cloudflare Worker nội bộ (`viet-humanizer-relay`, ghim vùng `gcp:us-central1`) giúp gọi Google Gemini API ổn định từ Việt Nam, chấm dứt lỗi `400 User location is not supported` |
| `antigravity-plugin/` | Trọn bộ **Antigravity Plugin `viet-humanizer` v4.2.0** (5 trục + `check_plagiarism.py` CLI + cẩm nang Google E-E-A-T) kèm bộ cài 1-click Windows/macOS |
| `.github/workflows/` | GitHub Actions tự động build & deploy lên Cloudflare Pages mỗi khi push lên nhánh `main` (F5 là có bản mới) |

---

## 1. Dành cho Team Content — Hai cách sử dụng

### Cách A: Dùng ngay Web App trên trình duyệt (Không cần cài đặt)
1. Mở **https://viethumanizer.io.vn/** (bấm **Ctrl + F5** mỗi khi có bản cập nhật).
2. **Tab Khử AI & Chuẩn SEO E-E-A-T (5 Trục):** Dán bản nháp từ ChatGPT/Gemini → chọn giọng văn (mặc định *Thực địa BĐS*) → nhập từ khóa SEO → bấm **Humanize 0% AI**. Sau khi xong, bấm 1 chạm **Check Đạo Văn bài này** để rà trùng lặp ngay.
3. **Tab Check Đạo Văn (DeepSearch™):** Hỗ trợ 2 chế độ — **Quét Web Trực Tuyến** (nhập văn bản hoặc lấy trực tiếp từ URL tự bỏ header/menu/footer, hỗ trợ loại trừ URL miễn phí) và **So sánh Nguồn Trực Tiếp** (đối chiếu 100% chính xác với 1 hay nhiều bài gốc/bài đối thủ). Bấm **Đưa sang viết lại 0% Đạo văn & 0% AI** để xử lý ngay các câu bị tô đỏ/vàng.
4. Mặc định sử dụng **`gemini-4-hydrogen`** qua **US Relay** bằng Server Key chung của team. Có thể đổi model, nhập Gemini Key riêng hoặc thêm **Serper.dev Key miễn phí (2.500 lượt Google Search)** trong mục **Cài đặt AI (⚙️)**.

### Cách B: Cài Antigravity Plugin v4.2 trên máy cá nhân (tận dụng gói Gemini Pro / Antigravity)
1. Tải toàn bộ repo (Code → Download ZIP) hoặc `git pull` để cập nhật bản mới nhất.
2. Mở thư mục `antigravity-plugin/`:
   - **Windows:** Nhấp đúp `CAI_DAT_WINDOWS.bat`
   - **macOS / Linux:** Chạy `cai_dat_macos_linux.command`
3. Xem hướng dẫn chi tiết tại [`antigravity-plugin/HUONG_DAN_CAI_DAT_NHANH.md`](antigravity-plugin/HUONG_DAN_CAI_DAT_NHANH.md).

---

## 2. Cấu hình tự động đồng bộ GitHub Actions → Cloudflare Pages

Để mỗi lần push commit mới lên `main` tự động cập nhật bản mới ra `.pages.dev`:

1. Vào GitHub Repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, thêm 2 biến:
   - `CLOUDFLARE_API_TOKEN` *(Token có quyền `Cloudflare Pages: Edit`)*
   - `CLOUDFLARE_ACCOUNT_ID` *(Account ID của Cloudflare)*
2. Trên Cloudflare Dashboard → **Workers & Pages** → **`viet-humanizer-studio`** → **Settings** → **Variables and secrets (Production)**, đảm bảo đã có Secret:
   - `GEMINI_API_KEY` *(lấy miễn phí tại https://aistudio.google.com/apikey)*
   - *(Tùy chọn)* `SERPER_API_KEY` *(miễn phí 2.500 lượt tìm kiếm Google tại https://serper.dev để tăng tốc DeepSearch Web)*
3. Khi sửa code xong chỉ cần `git push origin main` → GitHub Actions chạy xanh sau ~40 giây → team bấm **F5** nhận bản mới ngay (đã thiết lập `Cache-Control: no-cache` cho `index.html`).

---

## 3. Chạy phát triển trên máy cá nhân (Local)

```bash
npm install
npm run build
# Chạy giao diện + bộ đo 5 trục & đối chiếu đạo văn cục bộ:
npm run dev
# Hoặc chạy kèm Cloudflare Pages Functions:
cp .dev.vars.example .dev.vars   # điền GEMINI_API_KEY vào .dev.vars
npm run pages:dev
```
