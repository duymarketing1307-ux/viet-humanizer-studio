# Viet Humanizer Studio v4.0 — Web App (`.pages.dev`) + Antigravity Plugin v4.0

Hệ thống khép kín **5 trục kiểm định cục bộ** (**Quetext · GPTZero · Turnitin · Google E-E-A-T · SEO & AI Overviews**) giúp đội ngũ content kiểm tra độ tự nhiên, phát hiện lỗi AI/SEO và viết lại bản nháp ChatGPT/Gemini sang tiếng Việt **0% AI / 100% người viết chuẩn Google Search Central**.

- **Web App live:** https://viet-humanizer-studio.pages.dev
- **Kho mã nguồn:** https://github.com/duymarketing1307-ux/viet-humanizer-studio

---

## Cấu trúc kho mã nguồn

| Thư mục / Tệp | Chức năng |
|---|---|
| `src/` | Giao diện React 19 + TypeScript + bộ đo **5 trục cục bộ** (0% AI + phân rã 4 trụ E-E-A-T + Answer-First & AI Overviews Readiness) |
| `functions/api/` | Cloudflare Pages Functions (`/api/status`, `/api/models`, `/api/llm`) tự quét model Gemini 4 / 3.x và tối ưu `thinkingLevel: MINIMAL` + failover tự động |
| `relay-worker/` | Cloudflare Worker nội bộ (`viet-humanizer-relay`, ghim vùng `gcp:us-central1`) giúp gọi Google Gemini API ổn định từ Việt Nam, chấm dứt lỗi `400 User location is not supported` |
| `antigravity-plugin/` | Trọn bộ **Antigravity Plugin `viet-humanizer` v4.0.0** (5 trục + cẩm nang Google E-E-A-T) kèm bộ cài 1-click Windows/macOS |
| `.github/workflows/` | GitHub Actions tự động build & deploy lên Cloudflare Pages mỗi khi push lên nhánh `main` (F5 là có bản mới) |

---

## 1. Dành cho Team Content — Hai cách sử dụng

### Cách A: Dùng ngay Web App trên trình duyệt (Không cần cài đặt)
1. Mở **https://viet-humanizer-studio.pages.dev** (bấm **Ctrl + F5** mỗi khi có bản cập nhật).
2. Dán bản nháp từ ChatGPT/Gemini → chọn giọng văn (mặc định *Thực địa BĐS*) → nhập từ khóa SEO → bấm **Humanize 0% AI**.
3. Mặc định sử dụng **`gemini-4-hydrogen`** qua **US Relay** bằng Server Key chung của team. Có thể đổi model hoặc dùng key riêng trong mục **Cài đặt AI (⚙️)**.

### Cách B: Cài Antigravity Plugin v3.0 trên máy cá nhân (tận dụng gói Gemini Pro / Antigravity)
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
3. Khi sửa code xong chỉ cần `git push origin main` → GitHub Actions chạy xanh sau ~40 giây → team bấm **F5** nhận bản mới ngay (đã thiết lập `Cache-Control: no-cache` cho `index.html`).

---

## 3. Chạy phát triển trên máy cá nhân (Local)

```bash
npm install
npm run build
# Chạy giao diện + bộ đo 4 trục cục bộ:
npm run dev
# Hoặc chạy kèm Cloudflare Pages Functions:
cp .dev.vars.example .dev.vars   # điền GEMINI_API_KEY vào .dev.vars
npm run pages:dev
```
