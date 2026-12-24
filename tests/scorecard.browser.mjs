import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { openLocalTrial } from './local-trial.mjs';

// Sharing a scorecard creates a record. Use a disposable account in local D1.
const base = 'http://127.0.0.1:5192';
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage();
  const draftA = 'Đội biên tập lập bảng đối chiếu trước khi viết. Mỗi thông số kỹ thuật trong bản nháp đều có một tài liệu tham khảo.';
  const draftB = 'Lịch nội dung cho tháng mới gồm bài hướng dẫn và bài so sánh. Người phụ trách kiểm tra từng tiêu đề trước khi gửi cho khách hàng.';
  const account = { email: crypto.randomUUID()+'@example.test', password: crypto.randomUUID() };
  assert.equal((await p.request.post(base+'/api/auth/register', {data: account})).status(), 201);
  openLocalTrial(account.email);
  const source = await browser.newPage();
  await source.setContent('<p>'+draftB+'</p>');
  const pdf = await source.pdf();
  await source.close();
  await p.goto(base, {waitUntil:'domcontentloaded'});
  await p.getByRole('tab',{name:'Kiểm tra Đạo văn'}).click();
  await p.getByRole('button',{name:/So sánh với bài mẫu/}).click();
  await p.getByLabel('Văn bản cần kiểm tra đạo văn').fill(draftA);
  await p.getByLabel('Nội dung bài nguồn đối chiếu số 1').fill(draftA);
  await p.getByRole('button',{name:'So sánh Nguồn ngay'}).click();
  await expect(p.locator('.cg-sent-exact').first()).toBeVisible();
  // A provider can legitimately return the exact sentence it was given.
  const before = await p.locator('.cg-sent-exact').count();
  await p.route('**/api/fix-sentence', route => route.fulfill({
    json: { rewritten: route.request().postDataJSON().sentence },
  }));
  await p.getByRole('button', {name:'Sửa riêng câu đạo văn này'}).click();
  await expect(p.getByRole('button', {name:'Sửa riêng câu đạo văn này'})).toBeEnabled();
  const after = await p.locator('.cg-sent-exact').count();
  assert.equal(after, before, 'Câu giữ nguyên vẫn phải bị đánh dấu trùng như trước khi sửa.');
  await p.route('**/api/fix-sentence', route => route.fulfill({
    status: 503, contentType: 'text/html', body: '<html>Service unavailable</html>',
  }));
  await p.getByRole('button', {name:'Sửa riêng câu đạo văn này'}).click();
  await expect(p.locator('.plag-shell .error-box')).toContainText('Hãy thử lại');
  assert.equal(await p.locator('.cg-sent-exact').count(), before);
  const otherSentence = 'Mỗi thông số kỹ thuật trong bản nháp đều có một tài liệu tham khảo.';
  await p.route('**/api/fix-sentence', route => route.fulfill({json:{rewritten:otherSentence}}));
  await p.getByRole('button', {name:'Sửa riêng câu đạo văn này'}).click();
  await expect(p.locator('.cg-sent-exact')).toHaveText([otherSentence, otherSentence]);
  await p.getByRole('button', {name:'Chỉnh sửa văn bản'}).click();
  await p.getByLabel('Văn bản cần kiểm tra đạo văn').fill(draftA);
  await p.getByRole('button',{name:'So sánh Nguồn ngay'}).click();
  await p.getByRole('tab',{name:'Viết lại tự nhiên'}).click();
  const field=p.getByLabel('Nội dung gốc cần tối ưu');
  async function scorecard(){
    await p.getByRole('button',{name:'Kiểm tra nhanh',exact:true}).click();
    const response=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/reports'&&r.request().method()==='POST');
    await p.getByRole('button',{name:'Tạo link duyệt bài',exact:true}).first().click();
    const r=await response;
    assert.ok(r.ok(),'HTTP '+r.status());
    const {shareUrl}=await r.json();
    const reader=await browser.newPage();
    await reader.goto(shareUrl,{waitUntil:'domcontentloaded'});
    await expect(reader.locator('h1')).toContainText(''+r.request().postDataJSON().title);
    await reader.close();
    return r.request().postDataJSON().plagiarismSummary;
  }
  await field.fill(draftA);
  const a=await scorecard();
  assert.ok(a.overallPlagiarismPct>90);
  await p.getByLabel('Tải tệp Word .docx, PDF hoặc văn bản').setInputFiles({name:'lich-bien-tap.pdf',mimeType:'application/pdf',buffer:pdf});
  await expect(field).toHaveValue(/Lịch nội dung/);
  const b=await scorecard();
  const popup=p.waitForEvent('popup');
  await p.getByRole('button',{name:'Xuất PDF Scorecard'}).first().click();
  const sheet=await popup;
  await expect(sheet.locator('body')).toContainText('Lịch nội dung');
  const rendered=await sheet.pdf();
  assert.equal(rendered.subarray(0,4).toString(),'%PDF');
  assert.equal(b,null,'Bài mới chưa quét lại nhưng báo cáo đính kèm '+JSON.stringify(b));
  console.log('PASS: PDF import, two share links read as guest, same-draft attribution, new-draft isolation and print to PDF.');
} finally {
  await browser.close();
}
