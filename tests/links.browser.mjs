import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { openLocalTrial } from './local-trial.mjs';
const base = 'http://127.0.0.1:5192';
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
try {
  const page = await browser.newPage();
  const email = crypto.randomUUID() + '@example.test';
  const result = await page.request.post(base + '/api/auth/register', {
    data: { email, password: crypto.randomUUID() },
  });
  assert.equal(result.status(), 201);
  openLocalTrial(email);
  await page.goto(base + '/#editorial', { waitUntil: 'domcontentloaded' });
  const studio = page.getByRole('region', { name: 'Content Studio' });
  const button = (name) => studio.getByRole('button', { name, exact: true });
  const field = (name) => studio.getByRole('textbox', { name, exact: true });
  await field('Nội dung bài viết').fill('Bạn có thể đọc hướng dẫn sử dụng để biết cách nhập bản thảo.');
  await button('Dự án').click();
  await field('Website của dự án').fill('https://viethumanizer.io.vn');
  await button('Lưu website').click();
  await button('Liên kết').click();
  await button('Đồng bộ sitemap').click();
  await expect(studio.getByRole('status').filter({ hasText: /Đã lưu \d+ URL/ })).toBeVisible({
    timeout: 20000,
  });
  await studio.getByText(/Danh sách URL \(/).click();
  await studio
    .getByPlaceholder('https://viethumanizer.io.vn/chon-goi Cách chọn gói')
    .fill('https://viethumanizer.io.vn/huong-dan/ Hướng dẫn sử dụng');
  await button('Thêm URL').click();
  await button('Kiểm tra trang đích').click();
  const choice = studio.getByRole('checkbox', { name: /hướng dẫn sử dụng/i });
  await expect(choice).toBeEnabled({ timeout: 20000 });
  await choice.check();
  await button('Chèn 1 liên kết đã chọn').click();
  await expect(field('Nội dung bài viết')).toHaveValue(
    /^\s*Bạn có thể đọc \[hướng dẫn sử dụng\]\(https:\/\/viethumanizer\.io\.vn\/huong-dan\/\)/,
  );
  console.log(
    'PASS local D1 + live sitemap and article: HTTPS inventory, check destination, select, insert verified Markdown.',
  );
} finally {
  await browser.close();
}
