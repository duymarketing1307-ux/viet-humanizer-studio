// Node 22.13+ • node --test tests/reminders.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';

async function bundle(entry) {
  const b = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
}
const [reminders, cost, ai, track, plagiarism] = await Promise.all(
  ['_lib/reminders', '_lib/aiCost', '_lib/ai', 'api/track', 'api/plagiarism'].map((name) => bundle(`functions/${name}.ts`)),
);
const HOUR = 3600000;

function site(t) {
  const sql = new DatabaseSync(':memory:');
  for (const file of readdirSync('migrations').sort()) sql.exec(readFileSync('migrations/' + file, 'utf8'));
  const statement = (query, args = []) => ({
    bind: (...next) => statement(query, next),
    first: async () => sql.prepare(query).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(query).all(...args) }),
    run: async () => ({ success: true, meta: sql.prepare(query).run(...args) }),
  });
  const s = { sql, mail: [], mailDown: false };
  s.env = {
    DB: { prepare: (query) => statement(query) },
    RESEND_API_KEY: 'resend-test-key',
    GEMINI_API_KEY: 'server-key',
    GEMINI_RELAY: {
      fetch: async () =>
        Response.json({
          candidates: [{ content: { parts: [{ text: 'Xong.' }] } }],
          usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 300, thoughtsTokenCount: 100 },
        }),
    },
  };
  s.user = (id, plan, hours, role = 'user') =>
    sql
      .prepare(
        `INSERT INTO users (id, email, password_hash, password_salt, role, plan, plan_expires_at, created_at, last_login_at)
         VALUES (?, ?, '', '', ?, ?, ?, '', '')`,
      )
      .run(id, id + '@example.test', role, plan, hours === null ? null : new Date(Date.now() + hours * HOUR).toISOString());
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /api\.resend\.com/);
    if (s.mailDown) return new Response('down', { status: 500 });
    s.mail.push(JSON.parse(init.body).to[0]);
    return Response.json({ id: 'x' });
  };
  t.after(() => {
    globalThis.fetch = realFetch;
    sql.close();
  });
  return s;
}

const at = (utcHour) => new Date(Date.UTC(2026, 11, 26, utcHour, 5));

test('Only plans ending within 48 hours are reminded, and only once', async (t) => {
  const s = site(t);
  s.user('trial', 'trial', 20);
  s.user('pro', 'pro', 47);
  s.user('later', 'pro', 60);
  s.user('ended', 'trial', -1);
  s.user('free', 'free', null);
  s.user('owner', 'premium', 10, 'admin');
  assert.deepEqual(await reminders.sendDueExpiryReminders(s.env), { sentCount: 2, failedCount: 0 });
  assert.deepEqual(s.mail, ['trial@example.test', 'pro@example.test']);
  assert.equal((await reminders.sendDueExpiryReminders(s.env)).sentCount, 0);
});

test('A renewed plan is reminded again at its new end date', async (t) => {
  const s = site(t);
  s.user('pro', 'pro', 20);
  await reminders.sendDueExpiryReminders(s.env);
  s.sql.prepare('UPDATE users SET plan_expires_at = ?').run(new Date(Date.now() + 40 * HOUR).toISOString());
  assert.equal((await reminders.sendDueExpiryReminders(s.env)).sentCount, 1);
});

test('A failed email is tried again on the next run', async (t) => {
  const s = site(t);
  s.user('trial', 'trial', 20);
  s.mailDown = true;
  assert.deepEqual(await reminders.sendDueExpiryReminders(s.env), { sentCount: 0, failedCount: 1 });
  s.mailDown = false;
  assert.equal((await reminders.sendDueExpiryReminders(s.env)).sentCount, 1);
});

test('Scheduled runs stay in daytime and happen once an hour', async (t) => {
  const s = site(t);
  s.user('first', 'trial', 20);
  await reminders.runScheduledReminders(s.env, at(18)); // 01:05 in Vietnam
  assert.equal(s.mail.length, 0);
  await reminders.runScheduledReminders(s.env, at(3)); // 10:05
  assert.equal(s.mail.length, 1);
  s.user('second', 'trial', 20);
  await reminders.runScheduledReminders(s.env, at(3));
  assert.equal(s.mail.length, 1);
  await reminders.runScheduledReminders(s.env, at(4));
  assert.equal(s.mail.length, 2);
});

test('A page visit starts the check without delaying or breaking the visit', async (t) => {
  const s = site(t);
  s.sql.exec('DROP TABLE email_log');
  const background = [];
  const request = new Request('https://example.test/api/track', {
    method: 'POST',
    body: JSON.stringify({ event: 'page_view' }),
  });
  const res = await track.onRequestPost({ request, env: s.env, waitUntil: (p) => background.push(p) });
  assert.equal(res.status, 200);
  assert.equal(background.length, 1);
  await Promise.all(background);
});

test('Tokens on the server key are priced, a customer key is not counted', async (t) => {
  const s = site(t);
  const call = (extra) =>
    ai.generateText(s.env, { feature: 'humanize', job: 'write', systemPrompt: '', userPrompt: 'x', model: 'gemini-4-hydrogen', ...extra });
  await call();
  await call();
  await call({ customKey: 'customer-key' });
  await call({ model: 'gemini-unknown' });
  const out = await cost.loadAiCostSummary(s.env.DB);
  assert.equal(out.calls, 3);
  assert.equal(out.unpricedCalls, 1);
  // 2 × (1000 × 1.5 + 400 × 7.5) / 1,000,000
  assert.ok(Math.abs(out.costUsd - 0.009) < 1e-9);
});

test('An article cut off by the model is an error, not a finished article', async (t) => {
  const s = site(t);
  s.env.GEMINI_RELAY.fetch = async () =>
    Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'Bài viết dở' }] } }] });
  const out = await ai.generateText(s.env, { feature: 'humanize', job: 'write', systemPrompt: '', userPrompt: 'x' });
  assert.equal(out.ok, false);
  assert.equal(out.status, 422);
});

test('Web searches on the server key are counted, on a customer key they are not', async (t) => {
  const s = site(t);
  const db = s.env.DB;
  globalThis.fetch = async () => Response.json({});
  const scan = (headers) => {
    // Without a database the quota check passes, so the counter is attached after it.
    const env = { GEMINI_API_KEY: 'server-key', GEMINI_RELAY: { fetch: async (...a) => ((env.DB = db), relay(...a)) } };
    const relay = s.env.GEMINI_RELAY.fetch;
    const body = JSON.stringify({ text: 'Căn hộ này cách trường học gần nhất khoảng năm trăm mét theo đường bộ.' });
    return plagiarism.onRequestPost({ request: new Request('https://example.test/', { method: 'POST', headers, body }), env });
  };
  assert.equal((await scan({})).status, 200);
  assert.equal((await scan({ 'X-Custom-Api-Key': 'customer-key' })).status, 200);
  const { byFeature } = await cost.loadAiCostSummary(db);
  assert.deepEqual(byFeature.map((f) => [f.feature, f.calls]), [['plagiarism', 1]]);
});
