import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const url = process.env.EDITORIAL_TEST_URL || 'http://127.0.0.1:5191/';
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.getByRole('tab', { name: 'Biên tập chuyên sâu' }).click();
  const studio = page.getByRole('region', { name: 'Content Studio' });
  const btn = (name) => studio.getByRole('button', { name, exact: true });
  const field = (name) => studio.getByLabel(name, { exact: true });
  await field('Tiêu đề SEO').fill('Hướng dẫn chọn balô');
  await field('Từ khóa chính').fill('Cách chọn balô');
  const text =
    '## Chọn kích thước\n\nMột chiếc balô chỉnh chu giúp bạn sắp xếp sách vở. Cách chọn balô bắt đầu từ kích thước và nhu cầu.';
  await field('Nội dung bài viết').fill(text);
  await btn('Chấp nhận').first().click();
  await expect(field('Nội dung bài viết')).toHaveValue(text.replace('chỉnh chu', 'chỉn chu'));
  await btn('Hoàn tác đề xuất').click();
  await expect(field('Nội dung bài viết')).toHaveValue(text);
  await btn('SEO Auditor').click();
  await expect(studio.getByRole('heading', { name: 'Kiểm duyệt SEO' })).toBeVisible();
  await btn('Kế hoạch').click();
  await btn('Nhập bảng').click();
  await field('Dán kế hoạch').fill('Từ khóa chính\tTiêu đề\nBáo giá balô\tGiá balô\nGiá balô\tBảng giá balô');
  await btn('Nhập 2 bài').click();
  await studio.getByRole('button', { name: 'Trùng từ khóa (1)' }).click();
  await expect(studio.getByText('Ưu tiên kiểm tra gộp bài')).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await btn('Excel').click();
  const download = await downloadPromise;
  await btn('Nhập bảng').click();
  await field('Chọn tệp kế hoạch').setInputFiles({
    name: 'ke-hoach.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await (await import('node:fs/promises')).readFile(await download.path()),
  });
  await expect(btn('Nhập 3 bài')).toBeEnabled();
  await btn('Bản thảo').click();
  await btn('Dự án').click();
  await field('Website của dự án').fill('https://example.com');
  await btn('Lưu website').click();
  await btn('Liên kết').click();
  await studio
    .getByPlaceholder('https://example.com/chon-goi Cách chọn gói')
    .fill('https://example.com/chon-balo Cách chọn balô');
  await btn('Thêm URL').click();
  await expect(btn('Kiểm tra trang đích')).toBeEnabled();
  await expect(studio.getByText('Chưa xác minh', { exact: true })).toBeVisible();
  await btn('Ảnh SEO').click();
  await expect(studio.getByRole('button', { name: 'Chọn ảnh', exact: true })).toBeEnabled();
  await btn('Duyệt bài').click();
  await expect(studio.getByRole('button', { name: /Đăng nhập/ })).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(field('Nội dung bài viết')).toHaveValue(text);
  await btn('Phân tích SERP').click();
  await expect(page.getByRole('tab', { name: 'Phân tích Đối thủ SEO' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  assert.ok(
    await page
      .locator('input:visible')
      .evaluateAll((nodes) => nodes.some((n) => n.value === 'Cách chọn balô')),
  );
  await page.goBack();
  await expect(field('Nội dung bài viết')).toHaveValue(text);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(btn('Kế hoạch')).toBeVisible();
  for (const tab of ['Bản thảo', 'Kế hoạch', 'Ảnh SEO', 'Duyệt bài']) {
    await btn(tab).click();
    assert.ok(
      await studio.evaluate(
        (el) =>
          el.getBoundingClientRect().right <= window.innerWidth + 1 && el.scrollWidth <= el.clientWidth + 2,
      ),
      'Overflow in ' + tab,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    'PASS Chrome desktop/mobile: four sections, Vietnamese edit/undo, SEO, Sheets import, Excel round trip, keyword comparison, link candidates, image/review entry, project autosave, SERP handoff and Back.',
  );
} finally {
  await browser.close();
}
