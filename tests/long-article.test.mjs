import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';

async function bundle(entry) {
  const b = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
}
const { splitArticle, creditsFor, MAX_PART_WORDS } = await bundle('src/engine/longArticle.ts');
const { runHumanizerPipeline } = await bundle('src/engine/humanizerClient.ts');
const { buildHumanizerPrompt } = await bundle('src/engine/humanizerPrompts.ts');
const count = (text) => text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;

const section = (n) =>
  `## Mục số ${n}\n\n` + Array.from({ length: 4 }, () => `${`nội dung ${n} `.repeat(33)}hết.`).join('\n\n') + '\n\n';
const article = (sections) => '# Tiêu đề bài\n\n' + Array.from({ length: sections }, (_, i) => section(i + 1)).join('');

test('A long article is split evenly, loses nothing and keeps headings with their text', () => {
  assert.equal(creditsFor(1500), 1);
  assert.equal(creditsFor(1501), 2);
  assert.equal(creditsFor(4500), 3);
  assert.deepEqual(splitArticle('Bài ngắn.'), ['Bài ngắn.']);
  for (const text of [
    article(4),
    article(11),
    `${'từ '.repeat(20)}hết câu. `.repeat(200),
    'từ '.repeat(4400),
    'Dòng ngắn không dấu chấm\n'.repeat(800),
  ]) {
    const parts = splitArticle(text);
    assert.equal(parts.join(''), text);
    assert.equal(parts.length, creditsFor(count(text)));
    for (const part of parts) assert.ok(count(part) <= MAX_PART_WORDS, String(count(part)));
  }
  for (const part of splitArticle(article(11))) assert.doesNotMatch(part.trim(), /## [^\n]*$/);
});

test('Later parts continue the article instead of starting a new one', () => {
  const base = { step: 'draft', voiceId: 'news', keywords: [], words: 1400, factSheet: 'Dữ kiện' };
  const text = (extra) => JSON.stringify(buildHumanizerPrompt({ ...base, ...extra }));
  assert.doesNotMatch(text({}), /PHẦN \d/);
  assert.match(text({ part: 2, parts: 3 }), /PHẦN 2\/3[\s\S]*KHÔNG viết thẻ H1[\s\S]*KHÔNG viết kết bài/);
  assert.doesNotMatch(text({ part: 3, parts: 3 }), /KHÔNG viết kết bài/);
});

function fakeServer(t, failPart) {
  const calls = [];
  const original = globalThis.fetch;
  t.after(() => (globalThis.fetch = original));
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    const fail = body.part === failPart?.part && (failPart.step || 'factsheet') === body.step;
    if (fail) return Response.json({ error: 'Lỗi thử', code: failPart.code }, { status: failPart.status });
    await new Promise((r) => setTimeout(r, 10 * (4 - body.part)));
    return Response.json({ runId: `run-${body.part}`, text: `# Kết quả ${body.part}\n\nĐoạn của phần ${body.part}.` });
  };
  return calls;
}
const run = (sourceText) =>
  runHumanizerPipeline({
    sourceText,
    voiceId: 'news',
    keywords: [],
    config: { provider: 'gemini', model: '' },
    runCriticPass: false,
    onProgress() {},
  });

test('Every part is rewritten with its own credit and joined in order under one H1', async (t) => {
  const calls = fakeServer(t);
  const res = await run(article(11));
  assert.equal(calls.filter((c) => c.step === 'factsheet').length, 3);
  assert.deepEqual(res.finalText.match(/^#+ Kết quả \d/gm), ['# Kết quả 1', '## Kết quả 2', '## Kết quả 3']);
  assert.deepEqual(res.unfinishedParts, []);
  for (const c of calls.filter((c) => c.runId)) assert.equal(c.runId, `run-${c.part}`);
});

test('A part that fails keeps its original text; a server error is tried once more', async (t) => {
  const calls = fakeServer(t, { part: 2, status: 500 });
  const text = article(11);
  const res = await run(text);
  assert.equal(calls.filter((c) => c.part === 2).length, 2);
  assert.deepEqual(res.unfinishedParts, [2]);
  assert.ok(res.finalText.includes(splitArticle(text)[1].trim()));
});

test('A limit is not retried, and an article with no finished part reports the error', async (t) => {
  const calls = fakeServer(t, { part: 1, status: 403, code: 'QUOTA_EXCEEDED' });
  await assert.rejects(run('Một bài ngắn chỉ có một phần.'), /Lỗi thử/);
  assert.equal(calls.length, 1);
});

test('A short rewrite is repaired from the original and the fuller version wins', async (t) => {
  const original = globalThis.fetch;
  t.after(() => (globalThis.fetch = original));
  const calls = [];
  const full = `# Bài đầy đủ\n\n${'Đội biên tập kiểm tra 25 bảng số liệu trong ngày. '.repeat(35)}`;
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    return Response.json({ runId: 'r', text: body.step === 'repair' ? full : '# Bài ngắn\n\nĐội biên tập kiểm tra bảng.' });
  };
  const source = 'Đội biên tập kiểm tra 25 bảng số liệu trong ngày. '.repeat(35);
  const res = await run(source);
  assert.equal(calls.find((c) => c.step === 'draft').sourceText, source);
  assert.match(calls.find((c) => c.step === 'repair').report, /BÀI QUÁ NGẮN/);
  assert.equal(calls.find((c) => c.step === 'repair').sourceText, source);
  assert.equal(res.finalText, full.trim());
});
