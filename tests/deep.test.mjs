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

test('A repeated photo credit is allowed; identical prose still needs review', () => {
  const sentence = 'Thông tin kích thước cần được đối chiếu trên nhãn.';
  const credit = 'Ảnh: Tư liệu doanh nghiệp cung cấp.';
  const issues = checkWriting([sentence, credit, sentence, credit].join('\n\n')).filter(
    (i) => i.category === 'Lặp ý',
  );
  assert.deepEqual(
    issues.map((i) => i.original),
    [sentence],
  );
});

test('Numerical coincidence is distinct from evidence for a specific product and dimension', () => {
  assert.equal(compareQuantities('Cuộn dài 600 m.', 'Chiều cao 600 m.')[0].state, 'partial');
  assert.equal(compareQuantities('Mã XY60 chiều dài 600 m.', 'Mã AB60 chiều dài 600 m.')[0].state, 'missing');
  assert.equal(compareQuantities('Mã AB60 chiều dài 600 m.', 'Mã AB60 chiều dài 600 m.')[0].state, 'match');
  assert.equal(
    compareQuantities('Mã AB60 chiều dài 650 m.', 'Mã AB60 chiều dài 600 m.')[0].state,
    'conflict',
  );
  assert.equal(checkWriting('Mã AB60 chiều dài 600 m. Mã XY60 chiều dài 700 m.').length, 0);
  const source = 'Mã AB60 rộng 19 mm.';
  const text = 'Dây rộng 19 mm và dài 600 m.';
  const report = parseEditorialReport(
    JSON.stringify({ evidence: [{ original: text, quote: source, state: 'match', reason: 'Khớp' }] }),
    text,
    source,
  );
  assert.equal(report.evidence[0].state, 'partial');
  assert.equal(report.evidence[0].quote, source);
});

test('Preserve the scope of the comparison even when both numerical values survive', () => {
  const original =
    'Hai cuộn dây 19 mm dài 600 m có thể khác nhau. Phân biệt lực đứt dây và độ bền hệ thống khi dùng đúng khóa.';
  const unsafe = 'Dây 19 mm dài 600 m có độ bền khác nhau do khóa đi kèm.';
  assert.equal(safeReplacement(original, unsafe), false);
  assert.equal(safeReplacement('Hai cuộn có thể khác nhau.', 'Hai cuộn khác nhau.'), false);
  assert.equal(safeReplacement('Hai cuộn chưa chắc giống nhau.', 'Hai cuộn có thể khác nhau.'), true);
  assert.equal(applySuggestion(original, { start: 0, original, replacement: unsafe }), original);
  assert.equal(
    safeReplacement(
      original,
      'Cùng rộng 19 mm, dài 600 m, hai cuộn có thể khác nhau. Cần phân biệt lực đứt dây với độ bền hệ thống khi dùng đúng khóa.',
    ),
    true,
  );
  assert.equal(safeReplacement('Không tự tăng lực để bù trượt.', 'Tự tăng lực để bù trượt.'), false);
  assert.equal(safeReplacement('Không tự tăng lực để bù trượt.', 'Không tự ý tăng lực để bù trượt.'), true);
  assert.equal(safeReplacement('Bề rộng 19 mm, chiều dài 600 m.', 'Chiều dài 19 mm, bề rộng 600 m.'), false);
  assert.equal(safeReplacement('HLVINA, mã AB60.', 'HLVINA, mã CD60.'), false);
  assert.equal(safeReplacement('HLVINA, mã AB60.', 'CARGO, mã AB60.'), false);
  assert.equal(
    safeReplacement('Gửi thư tới sales@example.test.', 'Gửi thư tới support@example.test.'),
    false,
  );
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
