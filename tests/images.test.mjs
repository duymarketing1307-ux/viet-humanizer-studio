import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, getHeadings, layout, metadata, slug, suggest } from '../src/editorial/imageTools.ts';

test('Safe, distinct WebP filenames from editable Vietnamese names', () => {
  const draft = suggest('IMG_001.png', 'Đo kích thước', [], 0);
  assert.equal(draft.filename, 'do-kich-thuoc');
  assert.equal(slug('../CON'), 'anh-con');
  const names = ['Ảnh', 'anh-2.webp', '..\\Ảnh', 'anh', '../../etc/passwd', '✨'].map((filename) => ({
    ...draft,
    filename,
  }));
  assert.deepEqual(
    metadata(names).map((x) => x.filename),
    ['anh.webp', 'anh-2.webp', 'anh-3.webp', 'anh-4.webp', 'etc-passwd.webp', 'anh-5.webp'],
  );
});

test('Draft metadata uses real H2s, never H1/H3, and matches a descriptive name', () => {
  const h2 = getHeadings(
    '# Đầu\n## **Cách làm**\n### Hướng dẫn\nH2: Bảng giá\n<h2 class="test">Kích <b>thước</b></h2>',
  );
  assert.deepEqual(h2, ['Cách làm', 'Bảng giá', 'Kích thước']);
  const row = suggest('kich-thuoc.png', 'Bài thử', h2, 0);
  assert.equal(row.heading, 'Kích thước');
  assert.equal(row.featured, true);
  assert.equal(suggest('IMG_002.JPG', '', h2, 1).heading, 'Bảng giá');
});

test('Inside never upscales, cover crops through center, contain pads evenly', () => {
  assert.deepEqual(layout(800, 600, defaults), {
    width: 800,
    height: 600,
    x: 0,
    y: 0,
    drawWidth: 800,
    drawHeight: 600,
  });
  assert.deepEqual(layout(2000, 2000, defaults), {
    width: 900,
    height: 900,
    x: 0,
    y: 0,
    drawWidth: 900,
    drawHeight: 900,
  });
  assert.deepEqual(layout(800, 600, { ...defaults, fit: 'cover' }), {
    width: 1600,
    height: 900,
    x: 0,
    y: -150,
    drawWidth: 1600,
    drawHeight: 1200,
  });
  assert.deepEqual(layout(800, 600, { ...defaults, fit: 'contain' }), {
    width: 1600,
    height: 900,
    x: 200,
    y: 0,
    drawWidth: 1200,
    drawHeight: 900,
  });
});
