// Run with node tests/images.browser.mjs. Requires local Chrome or Playwright Chromium.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { unzipSync, strFromU8 } from 'fflate';
import { chromium, expect } from '@playwright/test';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import { StrictMode, createElement } from 'react';
    import { createRoot } from 'react-dom/client';
    import './src/styles.css';
    import { Images } from './src/editorial/Images';
    const props = {
      articleId: location.pathname,
      title: 'Bài thử', keyword: 'Thử nghiệm',
      text: '## Cách làm\\n## Bảng giá',
      onMetadata: items => document.querySelector('output').textContent = JSON.stringify(items)
    };
    createRoot(document.querySelector('main')).render(createElement(StrictMode, null, createElement(Images, props)));
  `,
  },
  write: false,
  bundle: true,
  outdir: 'memory',
  jsx: 'automatic',
});
const part = (extension) => bundle.outputFiles.find((x) => x.path.endsWith(extension)).text;
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const issues = [];
  page.on('pageerror', (err) => issues.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') issues.push(msg.text());
  });
  await page.route('http://127.0.0.1/**', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=UTF-8',
      body:
        '<!doctype html><html><head><style>' +
        part('.css') +
        '</style></head><body><main></main><output hidden></output><script>' +
        part('.js') +
        '</script></body></html>',
    }),
  );
  const button = (name) => page.getByRole('button', { name });
  const input = page.getByLabel('Chọn ảnh bài viết');
  await page.goto('http://127.0.0.1/article-1');
  await expect(button('Chọn ảnh')).toBeEnabled();
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    return ['blue', 'red', 'green'].map((color, i) => {
      ctx.clearRect(0, 0, 640, 400);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 640, i === 2 ? 20 : 400);
      return canvas.toDataURL().split(',')[1];
    });
  });
  const file = (i) => ({ name: 'ảnh.png', mimeType: 'image/png', buffer: Buffer.from(data[i], 'base64') });
  await input.setInputFiles([{ ...file(0), buffer: Buffer.from('broken') }]);
  await expect(page.getByRole('alert')).toContainText('Chỉ nhận JPG');
  await input.setInputFiles([file(0), file(0)]);
  await expect(button('Tải WebP')).toBeEnabled();
  await page.getByLabel('Logo PNG', { exact: true }).setInputFiles(file(1));
  await expect(page.getByLabel('Vị trí logo')).toBeEnabled();
  await page.getByLabel('Vị trí logo').selectOption('tl');
  await page.getByLabel('Khung PNG trong suốt', { exact: true }).setInputFiles(file(2));
  await button(/Ảnh 2 ·/).click();
  await button('Đặt làm đại diện').click();
  await page.getByLabel('Văn bản thay thế (alt)').fill('Ảnh thứ hai');
  await page.getByLabel('Rộng (px)').fill('320');
  await expect(page.getByText('WebP · 320 × 200', { exact: false })).toBeVisible();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360));
  await page.goto('http://127.0.0.1/article-2');
  await expect(button('Chọn ảnh')).toBeEnabled();
  await page.goto('http://127.0.0.1/article-1');
  await expect(button('Tải WebP')).toBeEnabled();
  const [download] = await Promise.all([page.waitForEvent('download'), button('Tải ZIP').click()]);
  const zip = unzipSync(readFileSync(await download.path()));
  const { images } = JSON.parse(strFromU8(zip['metadata.json']));
  assert.deepEqual(
    images.map((item) => item.filename),
    ['anh.webp', 'anh-2.webp'],
  );
  assert.deepEqual(
    images.map((item) => item.featured),
    [false, true],
  );
  assert.equal(images[1].alt, 'Ảnh thứ hai');
  assert.equal(JSON.parse(await page.locator('output').textContent())[1].alt, 'Ảnh thứ hai');
  assert.equal(images[0].width, 320);
  assert.equal(images[0].height, 200);
  const pixels = await page.evaluate(
    async (bytes) => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/webp' }));
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.drawImage(image, 0, 0);
      return [
        [110, 4],
        [30, 25],
        [125, 125],
      ].map(([x, y]) => Array.from(ctx.getImageData(x, y, 1, 1).data));
    },
    [...zip['anh.webp']],
  );
  assert.ok(pixels[0][1] > 100 && pixels[1][0] > 200 && pixels[2][2] > 200, JSON.stringify(pixels));
  page.once('dialog', (dialog) => dialog.accept());
  await button('Xóa tất cả').click();
  await page.reload();
  await expect(button('Chọn ảnh')).toBeEnabled();
  assert.deepEqual(issues, []);
  console.log(
    'PASS: 360px, invalid upload, batch, resizing, overlay pixels, ZIP metadata, per-article restore, clear',
  );
} finally {
  await browser.close();
}
