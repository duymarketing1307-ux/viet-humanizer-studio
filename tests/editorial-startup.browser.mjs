import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';

const url = new URL('/#editorial', process.env.EDITORIAL_TEST_URL || 'http://127.0.0.1:5192').href;
const browser = await chromium.launch({ channel: 'chrome' });
const moduleUrl = /\/assets\/Workspace-[^/]+\.js(?:\?.*)?$/;
const guest = { authenticated: false, saasAuthEnabled: true, user: null };

try {
  const fonts = await browser.newPage();
  let releaseFonts;
  const heldFonts = new Promise(resolve => { releaseFonts = resolve; });
  let requestedFonts = false;
  await fonts.route('https://fonts.googleapis.com/**', async route => {
    requestedFonts = true;
    await heldFonts;
    await route.fulfill({ contentType: 'text/css', body: '' }).catch(() => {});
  });
  try {
    await fonts.goto(url, { waitUntil: 'commit' });
    await expect.poll(() => requestedFonts).toBe(true);
    await expect(fonts.locator('.ed-paper')).toBeEditable({ timeout: 12000 });
  } finally {
    releaseFonts();
    await fonts.close();
  }
  const page = await browser.newPage();
  let releaseSession;
  const pending = new Promise(resolve => { releaseSession = resolve; });
  let attempt = 0;
  await page.route('**/api/auth/me', async route => {
    if (++attempt === 1) {
      await pending;
      await route.fulfill({ status: 503, json: { error: 'Session temporarily unavailable' } });
    } else {
      await route.fulfill({ json: guest });
    }
  });
  let moduleRequested = false;
  page.on('request', r => { if (moduleUrl.test(r.url())) moduleRequested = true; });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('status').filter({hasText:'Đang kiểm tra phiên đăng nhập'})).toBeVisible();
  await expect.poll(() => moduleRequested).toBe(true);
  await expect(page.locator('.ed-paper')).toHaveCount(0);
  releaseSession();
  await expect(page.getByRole('button',{name:'Thử lại kết nối'})).toBeVisible();
  await page.getByRole('button',{name:'Thử lại kết nối'}).click();
  await expect(page.locator('.ed-paper')).toBeEditable();
  const draft = 'Bài kiểm thử mở lại Studio có dấu tiếng Việt.';
  await page.locator('.ed-paper').fill(draft);
  await expect(page.getByText('Đã lưu trên trình duyệt này', {exact:true})).toBeVisible();
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('.ed-paper')).toHaveValue(draft);
  await page.close();

  const outage = await browser.newPage();
  const errors = [];
  outage.on('pageerror', error => errors.push(error.message));
  await outage.route(moduleUrl, r => r.abort());
  await outage.goto(url, {waitUntil:'domcontentloaded'});
  await expect(outage.getByRole('alert').filter({hasText:'Chưa tải được Content Studio'})).toBeVisible();
  const previous = outage.getByRole('tab', {name:'Viết lại tự nhiên'});
  await previous.click();
  await expect(outage.getByLabel('Nội dung gốc cần tối ưu')).toBeVisible();
  await outage.getByRole('tab', {name:'Biên tập chuyên sâu'}).click();
  await expect(outage.getByRole('button', {name:'Tải lại trang'})).toBeVisible();
  await outage.unroute(moduleUrl);
  await outage.getByRole('button', {name:'Tải lại trang'}).click();
  await expect(outage.locator('.ed-paper')).toBeEditable();
  assert.deepEqual(errors, []);
  await outage.close();

  const slow = await browser.newPage();
  let finish;
  const hold = new Promise(resolve => { finish = resolve; });
  await slow.route('**/api/auth/me', async r => {
    await hold;
    await r.fulfill({json:guest}).catch(()=>{});
  });
  await slow.goto(url, {waitUntil:'domcontentloaded'});
  await expect(slow.getByRole('button',{name:'Mở dự án khách'})).toBeVisible({timeout:13000});
  await expect(slow.locator('.ed-paper')).toHaveCount(0);
  await slow.getByRole('button',{name:'Mở dự án khách'}).click();
  await expect(slow.locator('.ed-paper')).toBeEditable();
  finish();
  console.log('PASS: parallel loading, visible status, retry, autosave, isolated module failure, reload and guest choice after timeout.');
} finally {
  await browser.close();
}
