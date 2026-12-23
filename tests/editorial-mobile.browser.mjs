import { chromium, devices, expect, webkit } from '@playwright/test';
import { unzipSync, strFromU8 } from 'fflate';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const url = new URL('/#editorial', process.env.EDITORIAL_TEST_URL || 'http://127.0.0.1:5192').href;
for (const [engine, profile] of [[webkit, 'iPhone 13'], [chromium, 'Pixel 7']]) {
  const browser = await engine.launch(engine === chromium ? { channel: 'chrome' } : {});
  try {
    const p = await browser.newPage(devices[profile]);
    if (process.env.TEST_WEBP_FALLBACK === '1') {
      await p.addInitScript(() => {
        const toBlob = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
          return toBlob.call(this, callback, type === 'image/webp' ? 'image/png' : type, quality);
        };
      });
    }
    const studio = p.getByRole('region', {name:'Content Studio'});
    const button = name => studio.getByRole('button', {name, exact:true});
    await p.goto(url, {waitUntil:'domcontentloaded'});
    const text = 'Dây đai dùng để đóng kiện hàng. Biên tập viên kiểm tra nguồn và lưu bản tiếng Việt trước khi gửi duyệt.';
    await studio.getByRole('textbox',{name:'Nội dung bài viết',exact:true}).fill(text);
    for (const tab of ['Kế hoạch','Ảnh SEO','Duyệt bài','Bản thảo']) {
      await button(tab).tap();
      await expect(button(tab)).toHaveAttribute('aria-pressed','true');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), tab+' overflows');
    }
    await button('Ảnh SEO').tap();
    await expect(button('Chọn ảnh')).toBeEnabled();
    const encoded = await p.evaluate(()=>{
      const c=document.createElement('canvas'); c.width=160;c.height=90;
      const g=c.getContext('2d');g.fillStyle='#147865';g.fillRect(0,0,160,90);
      return c.toDataURL().split(',')[1];
    });
    await studio.getByLabel('Chọn ảnh bài viết').setInputFiles({name:'Ảnh kiện.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
    await expect(button('Tải WebP')).toBeEnabled({ timeout: 20000 });
    const alt='Kiện hàng thử có dây đai xanh.';
    await studio.getByLabel('Văn bản thay thế (alt)').fill(alt);
    await expect(studio.getByText('Đã lưu trên trình duyệt này',{exact:true})).toBeVisible();
    // Reopening in the same page drains pending image writes before the hard reload.
    await button('Kế hoạch').tap();
    await button('Ảnh SEO').tap();
    await expect(studio.getByLabel('Văn bản thay thế (alt)')).toHaveValue(alt);
    await p.reload({waitUntil:'domcontentloaded'});
    await expect(studio.getByRole('textbox',{name:'Nội dung bài viết',exact:true})).toHaveValue(text);
    await button('Ảnh SEO').tap();
    await expect(button('Tải WebP')).toBeEnabled({ timeout: 20000 });
    await expect(studio.getByLabel('Văn bản thay thế (alt)')).toHaveValue(alt);
    const download=p.waitForEvent('download');
    await studio.getByRole('button',{name:/Tải ZIP/}).tap();
    const file=await download;
    const archive=unzipSync(readFileSync(await file.path()));
    const [image]=JSON.parse(strFromU8(archive['metadata.json'])).images;
    assert.equal(image.alt,alt);
    const bytes=archive[image.filename];
    assert.equal(strFromU8(bytes.subarray(0,4)),'RIFF');
    assert.equal(strFromU8(bytes.subarray(8,12)),'WEBP');
    const decoded=await p.evaluate(async bytes=>{
      const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:'image/webp'}));
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.drawImage(bitmap,0,0);
      const sample=Array.from(ctx.getImageData(10,10,1,1).data);
      const size=[bitmap.width,bitmap.height];
      bitmap.close();
      return {size,sample};
    },Array.from(bytes));
    assert.deepEqual(decoded.size,[160,90]);
    [20,120,101,255].forEach((value,i)=>assert.ok(Math.abs(decoded.sample[i]-value)<=8));
    console.log('PASS '+engine.name()+' mobile profile: text, long title, persisted image and alt, ZIP with WebP.');
  } finally { await browser.close(); }
}
