// Node 22.13+ • node --test tests/approvals.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const bundle = await build({
  entryPoints: ['functions/api/approvals.ts'],
  platform: 'node',
  bundle: true,
  format: 'esm',
  write: false,
});
const { onRequestPost } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);

function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  for (const migration of ['0001_init_saas', '0003_growth_and_reports', '0005_editorial_approvals']) {
    sql.exec(readFileSync('migrations/' + migration + '.sql', 'utf8'));
  }
  const DB = {
    prepare: (query) => ({
      bind: (...args) => ({
        first: async () => sql.prepare(query).get(...args),
        all: async () => ({ results: sql.prepare(query).all(...args) }),
        run: async () => sql.prepare(query).run(...args),
      }),
    }),
  };
  for (const plan of ['trial', 'free', 'agency']) {
    sql
      .prepare(
        `INSERT INTO users(id,email,password_hash,password_salt,plan,created_at,last_login_at)
                 VALUES(?, ?, '', '', ?, '', '')`,
      )
      .run(plan, plan + '@example.test', plan);
    sql
      .prepare(
        `INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?, ?, '2999-01-01', '')`,
      )
      .run(createHash('sha256').update(plan).digest('hex'), plan);
  }
  async function api(input, user = '', expected = 200, extraHeaders = {}) {
    const request = new Request('https://example.test/api/approvals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'vh_session=' + user, ...extraHeaders },
      body: JSON.stringify(input),
    });
    const response = await onRequestPost({ request, env: { DB } });
    const data = await response.json();
    assert.equal(response.status, expected, data.error);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    return data;
  }
  return { sql, api };
}

const articleId = 'test-id-1';
const create = {
  action: 'create',
  articleId,
  title: 'Bài thử',
  text: 'Văn bản thử nghiệm.\nDòng thứ hai.',
  days: 7,
  permission: 'review',
  baseVersion: 0,
};
const history = { action: 'history', articleId };
const revoke = { action: 'revoke', articleId, version: 1 };
const approve = { action: 'respond', kind: 'approved', name: 'Khách' };

test('Only authorized owners can create, read history and revoke', async (t) => {
  const { api, sql } = fixture(t);
  await api(create, '', 401);
  await api(create, 'trial', 403, { Origin: 'https://somewhere.example' });
  await api(create, 'free', 403);
  await api({ ...create, brand: 'Tên riêng' }, 'trial', 403);
  await api({ ...create, logo: 'https://example.test/logo' }, 'agency', 400);
  await api({ ...create, text: 'x'.repeat(65001) }, 'trial', 400);
  await api({ ...create, days: -1 }, 'trial', 400);
  const { token } = await api(create, 'trial', 201);
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.notEqual(sql.prepare('SELECT token_hash FROM editorial_approvals').get().token_hash, token);
  assert.deepEqual((await api(history, 'agency')).reviews, []);
  await api(revoke, 'agency', 404);
  await api(history, '', 401);
  const { review } = await api({ action: 'open', token });
  assert.equal(review.text, create.text);
  for (const field of ['user_id', 'article_id', 'token', 'token_hash']) assert.ok(!(field in review));
  sql.exec("UPDATE users SET plan='free' WHERE id='trial'");
  assert.equal((await api(history, 'trial')).canCreate, false);
  await api(revoke, 'trial');
  await api({ action: 'open', token }, '', 410);
  await api({ ...approve, token }, '', 410);
});

test('Selections, changes, and subsequent approvals apply to their exact versions', async (t) => {
  const { api } = fixture(t);
  const { token } = await api(create, 'trial', 201);
  const comment = { ...approve, token, kind: 'comment', start: 0, end: 7, note: 'Cần sửa đoạn này.' };
  await api({ ...comment, end: 1000 }, '', 400);
  await api({ ...comment, kind: 'changes', note: '' }, '', 400);
  await api(comment);
  const { review } = await api({ ...comment, kind: 'changes' });
  assert.equal(review.comments.length, 2);
  assert.equal(review.decision, 'changes');
  assert.ok(review.decidedAt >= review.createdAt);
  assert.equal(review.text.slice(review.comments[0].start, review.comments[0].end), 'Văn bản');
  await api({ ...approve, token }, '', 409);
  await api(create, 'trial', 409);
  const updated = await api({ ...create, text: 'Đã sửa', baseVersion: 1 }, 'trial', 201);
  assert.equal(updated.review.version, 2);
  await api({ action: 'open', token }, '', 410);
  await api({ ...approve, token: updated.token });
  const { reviews } = await api(history, 'trial');
  assert.deepEqual(
    reviews.map((r) => r.decision),
    ['approved', 'changes'],
  );
  assert.deepEqual(
    reviews.map((r) => r.text),
    ['Đã sửa', create.text],
  );
  await api({ ...revoke, version: 2 }, 'trial');
  await api({ action: 'open', token }, '', 410);
  await api({ action: 'open', token: updated.token }, '', 410);
});

test('Public access obeys read-only, comment-only, supersession and expiration', async (t) => {
  const { api, sql } = fixture(t);
  const first = await api({ ...create, permission: 'read' }, 'trial', 201);
  await api({ ...approve, token: first.token, kind: 'comment', note: 'OK' }, '', 403);
  const second = await api({ ...create, permission: 'comment', baseVersion: 1 }, 'trial', 201);
  await api({ ...approve, token: first.token }, '', 410);
  await api({ ...approve, token: second.token }, '', 403);
  await api({ ...approve, kind: 'comment', token: second.token, note: 'Đã xem' });
  sql.exec('UPDATE editorial_approvals SET expires_at = 0');
  await api({ action: 'open', token: second.token }, '', 410);
  await api({ ...approve, token: second.token, kind: 'comment', note: 'Đã xem' }, '', 410);
});

test('Racing responses record one terminal decision', async (t) => {
  const { api } = fixture(t);
  const { token } = await api(create, 'agency', 201);
  const submit = () => api({ ...approve, token });
  const results = await Promise.allSettled([submit(), submit()]);
  assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(results.find((x) => x.status === 'rejected').reason.actual, 409);
  const { reviews } = await api(history, 'agency');
  assert.equal(reviews[0].comments.length, 1);
});
