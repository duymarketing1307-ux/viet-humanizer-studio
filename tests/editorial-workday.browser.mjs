import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';

const base = process.env.EDITORIAL_TEST_URL || 'http://127.0.0.1:5192';
const browser = await chromium.launch({ channel: 'chrome' });
const failures = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(15000);
  await page.goto(new URL('/#editorial', base).href, { waitUntil: 'domcontentloaded' });
  const studio = page.getByRole('region', { name: 'Content Studio' });
  const field = name => studio.getByRole('textbox', { name, exact: true });
  const button = name => studio.getByRole('button', { name, exact: true });
  const title = 'Đai composite 19 mm cho kiện xuất khẩu';
  const description = 'Cách đọc mã cuộn, so sánh quy cách và lập phiếu kiểm tra cho kiện hàng.';
  await field('Tiêu đề SEO').fill(title);
  await field('Từ khóa chính').fill('Đánh giá dây đai composite');
  await field('Nội dung bài viết').fill('# Hướng dẫn của kho\n\nBài viết này trình bày ưu điểm và nhược điểm của hai mẫu dây đai cho kiện xuất khẩu.');
  await studio.getByText('Brief, metadata và lịch viết', { exact: true }).click();
  await field('Meta description').fill(description);
  await button('Bộ xuất bản').click();
  const actual = [await page.locator('#pk-meta-title').inputValue(), await page.locator('#pk-meta-desc').inputValue()];
  const schema = JSON.parse((await page.locator('.schema-code-box').textContent()).replace(/^<script[^>]*>|<\/script>$/g, ''));
  if (actual[0] !== title || actual[1] !== description || schema['@graph'][0].headline !== title || schema['@graph'][0].description !== description) {
    failures.push('Bộ xuất bản / Schema nhận: '+JSON.stringify(actual));
  }
  await page.getByRole('button', {name:'Đóng bộ xuất bản'}).click();
  await button('SEO Auditor').click();
  const intent = await studio.locator('.ed-check').filter({hasText:'Ý định tìm kiếm'}).innerText();
  if (!intent.includes('Đạt') || !intent.includes('So sánh')) failures.push(intent);
  await field('Từ khóa chính').fill('Báo giá dây đai composite');
  await expect(studio.locator('.ed-check').filter({hasText:'Ý định tìm kiếm'})).toContainText('Báo giá');
  await button('Kế hoạch').click();
  await button('Nhập bảng').click();
  const raw = field('Dán kế hoạch');
  for (const [label, grid] of [
    ['Thiếu cột từ khóa', 'Tiêu đề\tPhụ trách\nCẩm nang đóng kiện\tTeam Content'],
    ['Ngày không tồn tại', 'Từ khóa chính\tHạn viết\ndây composite\t2027-02-29'],
  ]) {
    await raw.fill(grid);
    const action = studio.getByRole('button', {name:/^Nhập \d+ bài$/});
    if (await action.isEnabled()) failures.push(label+' vẫn cho '+await action.textContent());
  }
  await raw.fill('Từ khóa chính\tHạn viết\ndây composite\t2028-02-29');
  await button('Nhập 1 bài').click();
  await expect(studio.getByText('2028-02-29', {exact:true})).toBeVisible();
  assert.deepEqual(failures, []);
  console.log('PASS: metadata + Schema, review vs price intent, header, leap dates, import.');
} finally {
  await browser.close();
}
