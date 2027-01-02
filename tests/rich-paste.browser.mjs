import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const url = process.env.RICH_PASTE_TEST_URL || 'http://127.0.0.1:5193/';

async function pasteRich(locator, html, plain) {
  await locator.focus();
  return locator.evaluate(
    (el, payload) => {
      const dt = new DataTransfer();
      if (payload.html) dt.setData('text/html', payload.html);
      dt.setData('text/plain', payload.plain);
      const evt = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(evt);
      return evt.defaultPrevented;
    },
    { html, plain }
  );
}

// 1. Real Google Docs clipboard HTML (with outer <b style="font-weight:normal" id="docs-internal-guid-...">)
const GOOGLE_DOCS_SEMANTIC_HTML = `<meta charset='utf-8'><b style="font-weight:normal;" id="docs-internal-guid-987654">
<h1 dir="ltr" style="line-height:1.38;margin-top:20pt;margin-bottom:6pt;"><span style="font-size:20pt;font-family:Arial,sans-serif;color:#000000;font-weight:700;">Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10</span></h1>
<p dir="ltr" style="line-height:1.38;"><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:400;">Khu đất </span><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:700;">6,64 ha</span><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:400;"> tại số 238 đường 3 Tháng 2, phường 12 (trước là phường Hòa Hưng), TP.HCM hiện chưa được UBND TP.HCM phê duyệt chủ đầu tư hay tên thương mại Vinhomes quận 10. Sở Xây dựng chưa cấp phép mở bán nhà hình thành trong tương lai, mọi thông tin giao dịch hiện tại trên thị trường đều thiếu cơ sở pháp lý chính thống.</span></p>
<br />
<h2 dir="ltr" style="line-height:1.38;margin-top:18pt;margin-bottom:6pt;"><span style="font-size:16pt;font-family:Arial,sans-serif;font-weight:700;">Vị trí thực tế và hạ tầng giao thông quanh khu đất 238 đường 3 Tháng 2</span></h2>
<p dir="ltr" style="line-height:1.38;"><span style="font-size:11pt;font-family:Arial,sans-serif;font-weight:400;">Khu đất rộng 6,64 ha tại số 238 đường 3 Tháng 2, phường 12, Quận 10 sở hữu bốn mặt tiền tiếp giáp các trục giao thông lớn gồm Cao Thắng, Lê Hồng Phong và Cách Mạng Tháng Tám. Trong bán kính 1 km có Vạn Hạnh Mall, Nhà hát Hòa Bình và Bệnh viện Nhân dân 115. Lưu lượng giao thông tăng mạnh vào 7h30 và 17h30 quanh vòng xoay Dân Chủ.</span></p>
<h3 dir="ltr"><span style="font-size:13pt;font-weight:700;">Kết nối Metro và tiện ích nội đô</span></h3>
<ul style="margin-top:0;margin-bottom:0;">
  <li dir="ltr" aria-level="1"><p dir="ltr"><span style="font-size:11pt;font-weight:400;">Cách tuyến Metro số 2 khoảng 900 m.</span></p></li>
  <ul style="margin-top:0;margin-bottom:0;">
    <li dir="ltr" aria-level="2"><p dir="ltr"><span style="font-size:11pt;font-weight:400;">Kết nối nhanh về ga Dân Chủ theo <a href="https://www.google.com/url?q=https://example.com/metro-2&sa=D">báo cáo quy hoạch</a>.</span></p></li>
  </ul>
</ul>
</b>`;

const GOOGLE_DOCS_PLAIN = `Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10
Khu đất 6,64 ha tại số 238 đường 3 Tháng 2, phường 12 (trước là phường Hòa Hưng), TP.HCM hiện chưa được UBND TP.HCM phê duyệt chủ đầu tư hay tên thương mại Vinhomes quận 10. Sở Xây dựng chưa cấp phép mở bán nhà hình thành trong tương lai, mọi thông tin giao dịch hiện tại trên thị trường đều thiếu cơ sở pháp lý chính thống.

Vị trí thực tế và hạ tầng giao thông quanh khu đất 238 đường 3 Tháng 2
Khu đất rộng 6,64 ha tại số 238 đường 3 Tháng 2, phường 12, Quận 10 sở hữu bốn mặt tiền tiếp giáp các trục giao thông lớn gồm Cao Thắng, Lê Hồng Phong và Cách Mạng Tháng Tám. Trong bán kính 1 km có Vạn Hạnh Mall, Nhà hát Hòa Bình và Bệnh viện Nhân dân 115. Lưu lượng giao thông tăng mạnh vào 7h30 và 17h30 quanh vòng xoay Dân Chủ.

Kết nối Metro và tiện ích nội đô
Cách tuyến Metro số 2 khoảng 900 m.
Kết nối nhanh về ga Dân Chủ theo báo cáo quy hoạch.`;

// 2. Google Docs / Word where author manually enlarged + bolded <p> without Heading dropdown
const VISUAL_SIZED_HEADINGS_HTML = `<b style="font-weight:normal;" id="docs-internal-guid-vis">
<p dir="ltr"><span style="font-size:20pt;font-family:Arial;font-weight:700;">Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10</span></p>
<p dir="ltr"><span style="font-size:11pt;font-family:Arial;font-weight:400;">Khu đất 6,64 ha tại số 238 đường 3 Tháng 2, phường 12 hiện chưa được UBND TP.HCM phê duyệt chủ đầu tư hay tên thương mại. Sở Xây dựng chưa cấp phép mở bán nhà hình thành trong tương lai, nên các giao dịch giữ chỗ đều chưa có cơ sở pháp lý.</span></p>
<p dir="ltr"><span style="font-size:11pt;font-family:Arial;font-weight:700;">Lưu ý quan trọng: người mua cần đối chiếu quyết định 1/500 chính thức.</span></p>
<p dir="ltr"><span style="font-size:16pt;font-family:Arial;font-weight:700;">Vị trí thực tế và hạ tầng giao thông quanh khu đất 238 đường 3 Tháng 2</span></p>
<p dir="ltr"><span style="font-size:11pt;font-family:Arial;font-weight:400;">Từ khu đất chỉ mất 5 phút tới Vạn Hạnh Mall và Bệnh viện Nhân dân 115. Áp lực giao thông tập trung vào 7h30 sáng và 17h30 chiều quanh vòng xoay Dân Chủ.</span></p>
</b>`;

// 3. Real Microsoft Word Desktop clipboard HTML
const MS_WORD_HTML = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><style>p.MsoNormal { font-size:11.0pt; }</style></head>
<body>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Normal</w:View></w:WordDocument></xml><![endif]-->
<!--StartFragment-->
<p class=MsoTitle><span lang=VI>Báo cáo pháp lý khu đất Quận 10<o:p></o:p></span></p>
<p class=MsoNormal><span lang=VI>Diện tích thực đo là <b>6,64&nbsp;ha</b> theo hồ sơ năm 2024.&nbsp;</span></p>
<p class=MsoHeading2 style='mso-outline-level:2'><span lang=VI>Các mốc quy hoạch đã duyệt</span></p>
<p class=MsoListParagraphCxSpFirst style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'>·&nbsp;&nbsp;&nbsp;</span><![endif]><span>Năm 2008: cấp phép <i>930 triệu USD</i>.</span></p>
<p class=MsoListParagraphCxSpLast style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'>·&nbsp;&nbsp;&nbsp;</span><![endif]><span>Năm 2011: phê duyệt đồ án 1/500.</span></p>
<p class=MsoNormal style='mso-outline-level:3'><span lang=VI>Bảng tóm tắt thông số</span></p>
<table><tr><th>Hạng mục</th><th>Giá trị</th></tr><tr><td>Diện tích</td><td>6,64 ha</td></tr></table>
<!--EndFragment-->
</body></html>`;

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto(url, { waitUntil: 'domcontentloaded' });

  // --- TEST 1: Main Viet Humanizer editor — Google Docs semantic H1/H2/H3 paste ---
  const mainField = page.getByLabel('Nội dung gốc cần tối ưu');
  await expect(mainField).toBeVisible();
  await pasteRich(mainField, GOOGLE_DOCS_SEMANTIC_HTML, GOOGLE_DOCS_PLAIN);

  const val1 = await mainField.inputValue();
  assert.ok(val1.includes('# Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10'), 'Must preserve H1 from Google Docs');
  assert.ok(
    val1.includes('## Vị trí thực tế và hạ tầng giao thông quanh khu đất 238 đường 3 Tháng 2'),
    'Must preserve H2 from Google Docs'
  );
  assert.ok(val1.includes('### Kết nối Metro và tiện ích nội đô'), 'Must preserve H3 from Google Docs');
  assert.ok(val1.includes('**6,64 ha**'), 'Must preserve inline bold without wrapping entire doc');
  assert.ok(!val1.startsWith('**#'), 'Must NOT wrap document due to Google Docs <b style="font-weight:normal">');
  assert.ok(val1.includes('[báo cáo quy hoạch](https://example.com/metro-2)'), 'Must unwrap Google redirect link');
  assert.ok(val1.includes('  - Kết nối nhanh'), 'Must preserve nested Google Docs list indent');

  // Verify heading badges appear and Axis 5 Google SEO immediately detects H1=1, H2=1!
  await expect(page.locator('.rich-h1').first()).toContainText('H1: 1');
  await expect(page.locator('.rich-h2').first()).toContainText('H2: 1');
  await expect(page.locator('.rich-h3').first()).toContainText('H3: 1');
  await expect(page.locator('.axis-card-wide')).toContainText('H1=1, H2=1');
  await expect(page.locator('.toast')).toContainText('1 H1 · 1 H2 · 1 H3');

  // Toggle "Xem định dạng" and verify real formatted headings render visually
  await page.getByRole('button', { name: 'Xem định dạng' }).first().click();
  await expect(page.locator('.rich-editor-preview .formatted-article-h1')).toContainText(
    'Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10'
  );
  await expect(page.locator('.rich-editor-preview h2')).toContainText(
    'Vị trí thực tế và hạ tầng giao thông quanh khu đất 238 đường 3 Tháng 2'
  );
  await expect(page.locator('.rich-editor-preview h3')).toContainText('Kết nối Metro và tiện ích nội đô');

  // Toggle back to "Soạn thảo" and verify H2 toolbar button works
  await page.getByRole('button', { name: 'Soạn thảo' }).first().click();
  await expect(mainField).toBeVisible();

  // --- TEST 2: Visual font-size styled headings (20pt + 16pt bold <p> with 11pt body) ---
  await mainField.fill('');
  await pasteRich(mainField, VISUAL_SIZED_HEADINGS_HTML, GOOGLE_DOCS_PLAIN);
  const val2 = await mainField.inputValue();
  assert.ok(val2.includes('# Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10'), '20pt bold <p> -> H1');
  assert.ok(
    val2.includes('## Vị trí thực tế và hạ tầng giao thông quanh khu đất 238 đường 3 Tháng 2'),
    '16pt bold <p> -> H2'
  );
  assert.ok(
    val2.includes('**Lưu ý quan trọng: người mua cần đối chiếu quyết định 1/500 chính thức.**'),
    '11pt bold <p> stays bold paragraph, NOT falsely promoted to heading'
  );
  await expect(page.locator('.axis-card-wide')).toContainText('H1=1, H2=1');

  // --- TEST 3: Microsoft Word Desktop HTML (MsoTitle, MsoHeading2, mso-outline-level:3, MsoListParagraph, table, NBSP cleanup) ---
  await mainField.fill('');
  await pasteRich(mainField, MS_WORD_HTML, 'Báo cáo pháp lý khu đất Quận 10');
  const val3 = await mainField.inputValue();
  assert.ok(val3.includes('# Báo cáo pháp lý khu đất Quận 10'), 'Word MsoTitle -> H1');
  assert.ok(val3.includes('## Các mốc quy hoạch đã duyệt'), 'Word MsoHeading2 -> H2');
  assert.ok(val3.includes('### Bảng tóm tắt thông số'), 'Word mso-outline-level:3 -> H3');
  assert.ok(val3.includes('- Năm 2008: cấp phép *930 triệu USD*.'), 'Word MsoListParagraph -> bullet list + italic');
  assert.ok(val3.includes('- Năm 2011: phê duyệt đồ án 1/500.'), 'Second Word bullet preserved');
  assert.ok(val3.includes('| Hạng mục | Giá trị |'), 'Word table -> Markdown table');
  assert.ok(!val3.includes('\u00a0'), 'Word NBSP must be normalized to regular space');

  // --- TEST 4: Raw Markdown copied from code editor (syntax spans, no semantic heading tags) must NOT be intercepted/corrupted ---
  await mainField.fill('');
  const rawMd = '# Tiêu đề viết sẵn\n\n## Mục con\n\nĐoạn văn có **in đậm** chuẩn.';
  const rawPrevented = await pasteRich(
    mainField,
    `<div style="font-family:monospace"><span># Tiêu đề viết sẵn</span><br><span>## Mục con</span></div>`,
    rawMd
  );
  assert.equal(rawPrevented, false, 'Raw Markdown paste must delegate to untouched native plain-text paste');

  // --- TEST 4b: Pasting rich Word/Docs HTML directly while in "Xem định dạng" preview mode ---
  await page.getByRole('button', { name: 'Xem định dạng' }).first().click();
  const previewBox = page.locator('.rich-editor-preview').first();
  await expect(previewBox).toBeVisible();
  const previewPrevented = await pasteRich(previewBox, GOOGLE_DOCS_SEMANTIC_HTML, GOOGLE_DOCS_PLAIN);
  assert.equal(previewPrevented, true, 'Preview mode must intercept rich paste');
  await expect(previewBox.locator('.formatted-article-h1')).toContainText(
    'Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10'
  );
  await page.getByRole('button', { name: 'Soạn thảo' }).first().click();

  // --- TEST 5: Quick H1/H2/H3 toolbar button on a plain line ---
  await mainField.fill('Dòng tiêu đề mới\n\nNội dung phía dưới.');
  await mainField.evaluate((el) => el.setSelectionRange(0, 5));
  await page.locator('.rich-editor-bar').first().getByRole('button', { name: 'H2', exact: true }).click();
  await expect(mainField).toHaveValue(/^## Dòng tiêu đề mới\n\nNội dung phía dưới\.$/);

  // --- TEST 6: Plagiarism Checker tab — main editor + compare source rich paste ---
  await page.getByRole('tab', { name: 'Kiểm tra Đạo văn' }).click();
  const plagMain = page.getByLabel('Văn bản cần kiểm tra đạo văn');
  await pasteRich(plagMain, GOOGLE_DOCS_SEMANTIC_HTML, GOOGLE_DOCS_PLAIN);
  const plagVal = await plagMain.inputValue();
  assert.ok(plagVal.includes('# Thực trạng quy hoạch pháp lý khu đất Vinhomes quận 10'), 'Plagiarism main preserves H1');
  assert.ok(plagVal.includes('## Vị trí thực tế'), 'Plagiarism main preserves H2');

  await page.getByRole('button', { name: /So sánh với bài mẫu/ }).click();
  const plagSrc = page.getByLabel('Nội dung bài nguồn đối chiếu số 1');
  await pasteRich(plagSrc, MS_WORD_HTML, 'Báo cáo pháp lý khu đất Quận 10');
  assert.ok(
    (await plagSrc.inputValue()).includes('# Báo cáo pháp lý khu đất Quận 10'),
    'Plagiarism compare source preserves H1 from Word'
  );

  // --- TEST 7: Content Studio (Biên tập chuyên sâu) — .ed-paper, AIEditor source, brief, preview + locate auto-switch ---
  await page.getByRole('tab', { name: 'Biên tập chuyên sâu' }).click();
  const studio = page.getByRole('region', { name: 'Content Studio' });
  const paper = studio.getByLabel('Nội dung bài viết', { exact: true });
  await expect(paper).toBeVisible();
  await pasteRich(
    paper,
    `<b style="font-weight:normal;"><h1>Tiêu đề bản thảo chuẩn</h1><p>Một đoạn văn chỉnh chu tại số 238 đường 3 Tháng 2 rộng 6,64 ha.</p><h2>Phần phân tích chi tiết</h2><p>Ghi nhận thực địa sáng thứ Hai.</p></b>`,
    'Tiêu đề bản thảo chuẩn\nMột đoạn văn chỉnh chu...'
  );
  const paperVal = await paper.inputValue();
  assert.ok(paperVal.includes('# Tiêu đề bản thảo chuẩn'), 'Content Studio preserves H1');
  assert.ok(paperVal.includes('## Phần phân tích chi tiết'), 'Content Studio preserves H2');

  // Switch Content Studio editor to Preview mode, then click "Xem vị trí" in AIEditor -> must auto-switch back to Edit!
  await studio.getByRole('button', { name: 'Xem định dạng' }).click();
  await expect(studio.locator('.rich-editor-preview h2')).toContainText('Phần phân tích chi tiết');
  await studio.getByRole('button', { name: 'Xem vị trí' }).first().click();
  await expect(paper).toBeVisible();

  // Check SEO Auditor sees the pasted H1 and H2
  await studio.getByRole('button', { name: 'SEO Auditor', exact: true }).click();
  await expect(studio).toContainText('1 H1 · 1 H2');

  // --- TEST 8: Mobile 360x800 zero horizontal overflow ---
  await page.setViewportSize({ width: 360, height: 800 });
  const overflowStudio = await studio.evaluate(
    (el) => el.scrollWidth <= el.clientWidth + 2 && el.getBoundingClientRect().right <= window.innerWidth + 1
  );
  assert.ok(overflowStudio, 'No horizontal overflow in Content Studio on 360px mobile');

  await page.getByRole('tab', { name: 'Viết lại tự nhiên' }).click();
  const overflowMain = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 2
  );
  assert.ok(overflowMain, 'No horizontal overflow in main Humanizer tab on 360px mobile');

  assert.deepEqual(errors, [], 'Zero uncaught page errors');
  console.log(
    'PASS Chrome rich-paste E2E: Google Docs semantic H1-H3, visual 20pt/16pt headings, Word MsoTitle/MsoHeading/MsoListParagraph/table, raw Markdown preservation, H2 toolbar, Plagiarism Checker, Content Studio + SEO Auditor + locate auto-switch, and 360px mobile.'
  );
} finally {
  await browser.close();
}
