import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { openLocalTrial } from './local-trial.mjs';

// This test creates a local disposable trial account in Wrangler's local D1.
const url = 'http://127.0.0.1:5192';
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
try {
  const writer = await browser.newPage();
  const email = crypto.randomUUID() + '@example.test';
  const registration = await writer.request.post(url + '/api/auth/register', {
    data: {
      email,
      password: crypto.randomUUID(),
      fullName: 'Biên tập viên thử nghiệm',
    },
  });
  assert.equal(registration.status(), 201);
  openLocalTrial(email);
  await writer.goto(url + '/#editorial', { waitUntil: 'domcontentloaded' });
  const studio = writer.getByRole('region', { name: 'Content Studio' });
  await studio.getByLabel('Tiêu đề SEO', { exact: true }).fill('Bản duyệt thử nghiệm');
  await studio
    .getByRole('textbox', { name: 'Nội dung bài viết', exact: true })
    .fill('Sách hướng dẫn có ba phần. Người đọc bắt đầu bằng phần chuẩn bị.');
  await studio.getByRole('button', { name: 'Duyệt bài', exact: true }).click();
  await studio.getByRole('button', { name: 'Tạo liên kết duyệt bài' }).click();
  const link = await studio.getByLabel('Liên kết duyệt bài').inputValue();
  assert.ok(link.startsWith(url + '/duyet/#review='));
  const reviewer = await browser.newPage({ viewport: { width: 360, height: 800 } });
  const originCalls = [];
  reviewer.on('request', (r) => originCalls.push(r.url()));
  await reviewer.goto(link, { waitUntil: 'domcontentloaded' });
  await expect(reviewer.getByRole('heading', { name: 'Bản duyệt thử nghiệm' })).toBeVisible();
  await reviewer.getByLabel('Tên của bạn').fill('Người đọc thử');
  await reviewer.getByLabel('Nhận xét', { exact: true }).fill('Đã đối chiếu tài liệu.');
  reviewer.once('dialog', (d) => d.accept());
  await reviewer.getByRole('button', { name: 'Duyệt bài', exact: true }).click();
  await expect(reviewer.getByText('Đã ghi nhận phản hồi.')).toBeVisible();
  assert.ok(originCalls.every((r) => r.startsWith(url)));
  await studio.getByRole('button', { name: 'Cập nhật phản hồi' }).click();
  await expect(studio.locator('.ed-articlebar')).toContainText('Đã duyệt');
  await studio.getByRole('button', { name: 'Bản thảo', exact: true }).click();
  await studio
    .getByRole('textbox', { name: 'Nội dung bài viết', exact: true })
    .fill('Nội dung đã thay đổi sau khi duyệt.');
  await expect(studio.locator('.ed-articlebar')).toContainText('Bản nháp');
  await studio.getByRole('button', { name: 'Duyệt bài', exact: true }).click();
  await studio.getByText('Bản đang sửa khác bản 1.', { exact: false }).waitFor();
  writer.once('dialog', (d) => d.accept());
  await studio.getByRole('button', { name: 'Thu hồi' }).click();
  await expect(studio.getByText(/Tạo lúc.*Đã thu hồi/)).toBeVisible();
  await reviewer.reload({ waitUntil: 'domcontentloaded' });
  await expect(reviewer.getByRole('alert')).toContainText('hết hạn');
  console.log(
    'PASS local D1 + Chrome: two browser sessions, trial writer, share, approve, refresh, edit, compare, revoke, mobile review, same-origin traffic.',
  );
} finally {
  await browser.close();
}
