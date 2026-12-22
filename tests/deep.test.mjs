import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

async function bundle(entry) {
  const b = await build({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  });
  return import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
}
const { checkWriting, compareQuantities, parseEditorialReport, applySuggestion, safeReplacement } =
  await bundle('src/editorial/deep.ts');
const { onRequestPost } = await bundle('functions/api/editor.ts');

test('Vietnamese rules retain character offsets, respect word boundaries and avoid stale edits', () => {
  const body =
    '📌 Chỉnh chu, chỉnh chu! Và và có ưu điểm vượt trội. Chỉnh chung. Diện tích 52 ha. Diện tích là 42,5 ha.';
  const issues = checkWriting(body);
  assert.deepEqual(
    issues.map((x) => x.category),
    ['Chính tả', 'Chính tả', 'Lặp từ', 'Giá trị nội dung', 'Nhất quán số liệu'],
  );
  for (const issue of issues)
    assert.equal(body.slice(issue.start, issue.start + issue.original.length), issue.original);
  assert.equal(applySuggestion(body, issues[0]), body.replace('Chỉnh chu', 'Chỉn chu'));
  assert.equal(applySuggestion('xxx' + body, issues[0]), 'xxx' + body);
  assert.equal(applySuggestion(body, issues[1]), body.replace('chỉnh chu', 'chỉn chu'));
  assert.ok(!safeReplacement('Ảnh rộng 16 cm', 'Ảnh rộng 16 m'));
  assert.ok(!safeReplacement('Giá 26 triệu', 'Giá 27 triệu'));
  assert.ok(!safeReplacement('Mở https://example.test', 'Mở https://other.test'));
  assert.ok(safeReplacement('Diện tích 52 ha.', 'Diện tích là 52 ha.'));
});

test('Local source comparisons distinguish absent information from conflicting values', () => {
  const text = 'Diện tích là 42,5 ha. Chiều cao 20 m. Khối lượng 15 kg.';
  const source = 'Diện tích 52 ha. Chiều cao 20 m.';
  const rows = compareQuantities(text, source);
  assert.deepEqual(
    rows.map((r) => r.state),
    ['conflict', 'match', 'missing'],
  );
  assert.ok(source.includes(rows[0].quote));
  assert.equal(rows[2].quote, '');
  assert.deepEqual(compareQuantities(text, ''), []);
});

test('AI patches require a unique verbatim quote. Unsupported citations and invalid JSON fail closed', () => {
  const text = 'Một. Hai. Hai.';
  const source = 'Bản gốc.';
  const reason = 'Chưa rõ.';
  const report = parseEditorialReport(
    JSON.stringify({
      suggestions: [
        { original: 'Một.', reason },
        { original: 'Hai.', reason },
        { original: 'Ba.', reason },
      ],
      evidence: [
        { original: 'Một.', state: 'match', quote: 'Bản gốc.' },
        { original: 'Một.', state: 'conflict', quote: 'Bịa.' },
      ],
    }),
    text,
    source,
  );
  assert.equal(report.suggestions.length, 1);
  assert.equal(report.evidence.length, 1);
  assert.equal(report.suggestions[0].start, 0);
  assert.throws(() => parseEditorialReport('Bị ngắt', text, source));
  assert.throws(() => parseEditorialReport('{}', text, source));
});

function gateway(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(readFileSync('migrations/0001_init_saas.sql', 'utf8'));
  sql.exec(
    "INSERT INTO users(id,email,password_hash,password_salt,plan,created_at,last_login_at) VALUES('u','u@example.test','','','free','','')",
  );
  sql
    .prepare("INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,'u','2999-01-01','')")
    .run(createHash('sha256').update('example').digest('hex'));
  const DB = {
    prepare: (query) => ({
      bind: (...args) => ({
        first: async () => sql.prepare(query).get(...args),
        run: async () => sql.prepare(query).run(...args),
      }),
    }),
  };
  const calls = [];
  const GEMINI_RELAY = {
    fetch: async (_, req) => {
      const prompt = JSON.parse(JSON.parse(JSON.parse(req.body).body).contents[0].parts[0].text);
      calls.push(prompt);
      const text = JSON.stringify(
        prompt.action
          ? { replacement: 'Đoạn đã rút gọn.', reason: 'Ngắn hơn.' }
          : { summary: 'Đã rà văn bản.' },
      );
      return Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
    },
  };
  async function submit(payload, cookie = 'example', extra = {}) {
    const request = new Request('https://example.test/api/editor', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'vh_session=' + cookie, ...extra },
      body: JSON.stringify(payload),
    });
    return onRequestPost({ request, env: { DB, GEMINI_API_KEY: 'test', GEMINI_RELAY } });
  }
  return {
    calls,
    submit,
    usage: () => sql.prepare('SELECT humanize_runs, words_processed FROM usage_monthly').get(),
  };
}

test('Editor routes one explicit run through existing plan limits and sends only selection on rewrite', async (t) => {
  const { submit, calls, usage } = gateway(t);
  const input = { mode: 'review', text: 'Bài viết.', source: 'Bản gốc.' };
  assert.equal((await submit(input, '')).status, 401);
  assert.equal((await submit({ ...input, text: 'từ '.repeat(1001) })).status, 403);
  assert.equal(
    (await submit({ ...input, mode: 'rewrite', action: 'Rút gọn', text: 'a'.repeat(4001) })).status,
    413,
  );
  assert.equal(calls.length, 0);
  assert.equal(usage(), undefined);
  const res = await submit(input);
  assert.equal((await res.json()).report.summary, 'Đã rà văn bản.');
  assert.equal(usage().humanize_runs, 1);
  assert.equal(usage().words_processed, 4);
  const result = await submit({ ...input, mode: 'rewrite', action: 'Rút gọn' });
  assert.equal((await result.json()).report.suggestions[0].original, input.text);
  assert.equal(calls[1].source, '');
  assert.equal(usage().humanize_runs, 2);
  assert.equal((await submit(input)).status, 200);
  assert.equal((await submit(input)).status, 402);
  assert.equal((await submit(input, '', { 'X-Custom-Api-Key': 'byok' })).status, 200);
  assert.equal(usage().humanize_runs, 3);
});
