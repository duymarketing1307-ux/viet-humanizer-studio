import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

const b = await build({ entryPoints: ['functions/api/fetch-url.ts'], bundle: true, platform: 'node', format: 'esm', write: false });
const { extractArticleFromHtml } = await import(
  'data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64')
);

test('Data hidden in attributes does not leak into the article', () => {
  const html = `<html><title>Phở</title><body>
    <table class="infobox" data-mw='{"wt":"Món [[mì gạo]]<ref>nguồn</ref>","type":"a > b"}'><tr><td>Bảng thông tin tóm tắt món ăn.</td></tr></table>
    <p title="x > y" hidden data-a=1>Phở là món ăn truyền thống của Việt Nam, giá 5 < 7 nghìn.</p>
    <p>Nước dùng được ninh từ xương bò trong nhiều giờ<sup>[<a>12</a>]</sup>.<br/><img alt="a>b" src="x.png"/></p></body></html>`;
  const { text } = extractArticleFromHtml(html);
  assert.doesNotMatch(text, /wt|infobox|ref|a > b|x\.png|Bảng thông tin/);
  assert.match(text, /Phở là món ăn truyền thống của Việt Nam/);
  assert.match(text, /Nước dùng được ninh từ xương bò trong nhiều giờ\s*\./);
  assert.doesNotMatch(text, /12/);
});

test('Broken markup is handled quickly', () => {
  const started = Date.now();
  extractArticleFromHtml('<a ' + 'x '.repeat(200_000));
  extractArticleFromHtml('<p data-a="'.repeat(3_000));
  assert.ok(Date.now() - started < 3000, String(Date.now() - started));
});
