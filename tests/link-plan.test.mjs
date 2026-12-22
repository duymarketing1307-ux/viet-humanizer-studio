import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
async function load(entry) {
  const result = await build({
    entryPoints: [entry],
    platform: 'node',
    bundle: true,
    format: 'esm',
    write: false,
  });
  return import(
    'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64')
  );
}
const { suggestLinks, insertLinks } = await load('src/editorial/linkSuggestions.ts');
const { splitRows, importRows, csv, conflicts, newArticle, revise, siteUrl } =
  await load('src/editorial/model.ts');

test('CSV hỗ trợ BOM, trích dẫn, xuống dòng và xuất ô văn bản an toàn', () => {
  assert.deepEqual(
    splitRows(
      csv([
        ['Từ khóa chính', 'Tiêu đề'],
        ['ba lô', 'Chọn "ba lô",\nđi học'],
      ]),
    ),
    [
      ['Từ khóa chính', 'Tiêu đề'],
      ['ba lô', 'Chọn "ba lô",\nđi học'],
    ],
  );
  assert.ok(csv([['=SUM(1)']]).includes("'=SUM"));
  const rows = importRows([
    ['Từ khóa chính', 'Trạng thái'],
    ['Báo giá balô', 'Đã duyệt'],
    ['Giá balô', 'Đã đăng'],
  ]);
  assert.ok(rows.every((a) => a.stage === 'idea'));
  assert.equal(conflicts(rows).length, 1);
  assert.equal(revise({ ...rows[0], stage: 'approved' }, { text: 'v2' }).stage, 'draft');
});
test('Chèn các anchor đúng vị trí, bỏ qua link đã có, tự liên kết và website khác', () => {
  const a = newArticle({
    text: '## Giá balô\nGiá balô đi học và cách sử dụng được ghi rõ. [Bảo quản](https://example.com/luu).',
  });
  a.url = 'https://example.com/nay';
  const site = 'https://example.com';
  const pages = [
    ['/gia', 'giá balô'],
    ['/cach', 'cách sử dụng'],
    ['/nay', 'đi học'],
    ['/luu', 'bảo quản'],
  ].map(([path, title]) => ({ url: site + path, title }));
  pages.push({ url: 'https://example.org/ghi', title: 'ghi rõ' });
  const links = suggestLinks({ site, articles: [a], pages }, a);
  assert.deepEqual(links.map((l) => l.url).sort(), [site + '/cach', site + '/gia']);
  const output = insertLinks(a.text, links);
  assert.ok(output.startsWith('## Giá balô\n[Giá balô]('));
  assert.ok(output.includes('[cách sử dụng]('));
  assert.throws(() => insertLinks('khác', links));
  assert.equal(siteUrl('https://demo.example.com/page', site), '');
});
