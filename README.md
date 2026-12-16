# Viet Humanizer Studio v3.0 — Web App (Cloudflare Pages `.pages.dev`)

Ứng dụng web khép kín 4 trục giúp team content viết lại nội dung AI (ChatGPT, Gemini) sang tiếng Việt chuẩn người thật và Google SEO E-E-A-T, deploy tự động qua **GitHub Actions → Cloudflare Pages (`.pages.dev`)** — chỉ cần push lên `main` là toàn team **F5 có bản mới ngay** (đã cấu hình `Cache-Control: no-cache` cho `index.html`).

---

## 1. Cách đưa lên GitHub & Deploy tự động ra link `.pages.dev` (Làm 1 lần)

### Bước 1: Tạo repo trên GitHub và đẩy code lên
1. Tạo 1 repository mới trên GitHub (ví dụ `viet-humanizer-web`, Public hoặc Private đều được).
2. Mở terminal trong thư mục dự án này và chạy:
   ```bash
   git init
   git add .
   git commit -m "feat: Viet Humanizer Studio v3.0 Web App"
   git branch -M main
   git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
   git push -u origin main
   ```

### Bước 2: Tạo Project Cloudflare Pages & lấy 2 Secret cho GitHub Actions
1. Vào **Cloudflare Dashboard** → **Workers & Pages** → **Create** → **Pages** → **Direct Upload** (tạo project tên **`viet-humanizer-studio`**; lần đầu có thể upload tạm thư mục `dist/` hoặc để GitHub Actions tự tạo).
2. Lấy **`CLOUDFLARE_ACCOUNT_ID`** (ở cột phải trang Overview của Cloudflare Dashboard).
3. Vào **My Profile** → **API Tokens** → **Create Token** → dùng template **Edit Cloudflare Workers** (hoặc Custom Token có quyền `Account > Cloudflare Pages: Edit`) → lưu lại **`CLOUDFLARE_API_TOKEN`**.
4. Vào GitHub Repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, thêm đủ 2 biến:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`

### Bước 3: Cài API Key AI chung cho cả team (Hybrid Mode)
1. Vào Cloudflare Dashboard → **Workers & Pages** → **`viet-humanizer-studio`** → **Settings** → **Environment variables** (chọn mục **Production**).
2. Thêm biến bí mật (chọn loại **Encrypted / Secret**):
   - `DEFAULT_PROVIDER` = `gemini`
   - `GEMINI_API_KEY` = `<Key lấy miễn phí tại https://aistudio.google.com/apikey>`
   - *(Tùy chọn)* `GEMINI_MODEL` = `gemini-3.5-flash-lite`
3. Vào tab **Actions** trên GitHub bấm **Run workflow** (hoặc push 1 commit mới lên `main`). Sau ~40 giây, GitHub Actions báo xanh → mở **`https://viet-humanizer-studio.pages.dev`** là cả team dùng ngay!

> **Cơ chế Hybrid:** Khi server đã cài `GEMINI_API_KEY`, cả team vào web dùng ngay không cần nhập gì. Nếu ai muốn dùng key riêng (OpenAI / OpenRouter / Gemini riêng), chỉ cần bấm **Cài đặt AI** trên góc phải web.

---

## 2. Chạy thử trên máy cá nhân (Local)

```bash
npm install
npm run build
# Chạy thuần giao diện + bộ đo 4 trục:
npm run dev
# Hoặc chạy đầy đủ cả Cloudflare Pages Functions (/api/llm, /api/status):
cp .dev.vars.example .dev.vars   # điền GEMINI_API_KEY vào .dev.vars
npm run pages:dev
```
