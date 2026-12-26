// Node 22.13+ • node --test tests/security.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';

async function bundle(entry) {
  const b = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].contents).toString('base64'));
}
const [register, login, google, verify, llm, fix, admin, webhook] = await Promise.all(
  ['auth/register', 'auth/login', 'auth/google', 'auth/verify', 'llm', 'fix-sentence', 'admin/users', 'billing/webhook'].map(
    (name) => bundle(`functions/api/${name}.ts`),
  ),
);
const OWNER = 'duymarketing1307@gmail.com';

function site(t, { email = true } = {}) {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys = ON');
  for (const file of readdirSync('migrations').sort()) sql.exec(readFileSync('migrations/' + file, 'utf8'));
  const statement = (query, args = []) => ({
    bind: (...next) => statement(query, next),
    first: async () => sql.prepare(query).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(query).all(...args) }),
    run: async () => ({ success: true, meta: sql.prepare(query).run(...args) }),
  });
  const DB = {
    prepare: (query) => statement(query),
    batch: async (list) => {
      sql.exec('BEGIN');
      try {
        const out = [];
        for (const s of list) out.push(await s.run());
        sql.exec('COMMIT');
        return out;
      } catch (err) {
        sql.exec('ROLLBACK');
        throw err;
      }
    },
  };
  const ai = { calls: [], fail: false };
  const mail = [];
  const env = {
    DB,
    GEMINI_API_KEY: 'server-key',
    GOOGLE_CLIENT_ID: 'client',
    SEPAY_WEBHOOK_API_KEY: 'webhook-secret-1234',
    ...(email ? { RESEND_API_KEY: 'resend-test-key' } : {}),
    GEMINI_RELAY: {
      fetch: async (_, req) => {
        const outer = JSON.parse(req.body);
        ai.calls.push({ url: outer.url, body: JSON.parse(outer.body) });
        if (ai.fail) return Response.json({ error: { message: 'bad' } }, { status: 500 });
        return Response.json({ candidates: [{ content: { parts: [{ text: 'Kết quả từ mô hình.' }] } }] });
      },
    },
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes('api.resend.com')) {
      mail.push(JSON.parse(init.body));
      return Response.json({ id: 'x' });
    }
    if (String(url).includes('tokeninfo')) {
      const address = decodeURIComponent(new URL(url).searchParams.get('id_token')).replace(/^x+/, '');
      return Response.json({ aud: 'client', email: address, email_verified: 'true', name: 'Google User' });
    }
    throw new Error('unexpected fetch ' + url);
  };
  t.after(() => {
    globalThis.fetch = realFetch;
    sql.close();
  });

  async function post(module, body, { cookie = '', ip = '1.1.1.1', headers = {} } = {}) {
    const request = new Request('https://example.test/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'CF-Connecting-IP': ip, ...headers },
      body: JSON.stringify(body),
    });
    const res = await module.onRequestPost({ request, env });
    return {
      status: res.status,
      data: await res.json(),
      cookie: (res.headers.get('Set-Cookie') || '').split(';')[0],
    };
  }
  return {
    sql,
    env,
    ai,
    mail,
    post,
    signUp: (address, extra = {}, opts) => post(register, { email: address, password: 'matkhau-dai', ...extra }, opts),
    googleSignIn: (address, extra = {}, opts) => post(google, { idToken: 'x'.repeat(50) + address, ...extra }, opts),
    code: () => mail.filter((m) => /mã xác nhận/.test(m.subject)).at(-1).subject.slice(0, 6),
    user: (address) => ({ ...sql.prepare('SELECT * FROM users WHERE email = ?').get(address) }),
    used: () => sql.prepare('SELECT humanize_runs AS n FROM usage_monthly').get()?.n ?? 0,
  };
}

test('The owner address opens an admin account through Google only', async (t) => {
  const s = site(t);
  assert.equal((await s.signUp(OWNER)).status, 403);
  assert.equal(s.user(OWNER).id, undefined);
  const res = await s.googleSignIn(OWNER);
  assert.equal(res.data.user.role, 'admin');
});

test('An existing owner account keeps password login and admin rights', async (t) => {
  const s = site(t);
  await s.signUp('old@example.test');
  s.sql.exec(`DELETE FROM account_security; UPDATE users SET email = '${OWNER}', role = 'admin'`);
  const res = await s.post(login, { email: OWNER, password: 'matkhau-dai' });
  assert.equal(res.data.user.role, 'admin');
});

test('A database admin flag alone does not open the admin area', async (t) => {
  const s = site(t);
  const { cookie } = await s.signUp('intruder@example.test');
  s.sql.exec("UPDATE users SET role = 'admin'");
  assert.equal((await s.post(admin, { action: 'set_plan' }, { cookie })).status, 403);
});

test('An unverified account that becomes a configured owner is not promoted', async (t) => {
  const s = site(t);
  await s.signUp('later@example.test');
  s.env.ADMIN_EMAILS = 'later@example.test';
  const res = await s.post(login, { email: 'later@example.test', password: 'matkhau-dai' });
  assert.equal(res.data.user.role, 'user');
});

test('Email sign-up stays Free until the emailed code is confirmed', async (t) => {
  const s = site(t);
  const { data, cookie } = await s.signUp('a@example.test');
  assert.equal(data.user.plan, 'free');
  assert.equal(data.user.needsEmailVerification, true);
  const wrong = s.code() === '000000' ? '111111' : '000000';
  assert.equal((await s.post(verify, { code: wrong }, { cookie })).status, 400);
  const ok = await s.post(verify, { code: s.code() }, { cookie });
  assert.equal(ok.data.trialDays, 7);
  assert.equal(ok.data.user.plan, 'trial');
  assert.equal(ok.data.user.needsEmailVerification, false);
});

test('A code stops working after five wrong attempts', async (t) => {
  const s = site(t);
  const { cookie } = await s.signUp('a@example.test');
  const wrong = s.code() === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await s.post(verify, { code: wrong }, { cookie });
  assert.equal((await s.post(verify, { code: s.code() }, { cookie })).status, 400);
  assert.equal((await s.post(verify, { resend: true }, { cookie })).status, 200);
  assert.equal((await s.post(verify, { code: s.code() }, { cookie })).data.trialDays, 7);
});

test('Gmail aliases share one trial, including accounts created before 7.2.0', async (t) => {
  const s = site(t);
  assert.equal((await s.googleSignIn('nguoi.dung@gmail.com')).data.user.plan, 'trial');
  assert.equal((await s.googleSignIn('nguoidung+2@gmail.com')).data.user.plan, 'free');
  s.sql.exec('DELETE FROM account_security');
  assert.equal((await s.googleSignIn('nguoidung+3@gmail.com')).data.user.plan, 'free');
});

test('Google sign-in evicts a stranger who registered the address first', async (t) => {
  const s = site(t, { email: false });
  const stranger = await s.signUp('victim@gmail.com');
  assert.equal(stranger.data.verificationEmailSent, false);
  assert.equal((await s.googleSignIn('victim@gmail.com')).data.user.plan, 'trial');
  assert.equal((await s.post(verify, { resend: true }, { cookie: stranger.cookie })).status, 401);
  assert.equal((await s.post(login, { email: 'victim@gmail.com', password: 'matkhau-dai' })).status, 401);
});

test('Inviters are rewarded for verified people only, five times a month', async (t) => {
  const s = site(t);
  const inviter = (await s.googleSignIn('inviter@gmail.com')).data.user;
  const before = Date.parse(s.user('inviter@gmail.com').plan_expires_at);
  const invited = await s.signUp('x@example.test', { referralCode: inviter.referralCode });
  assert.equal(Date.parse(s.user('inviter@gmail.com').plan_expires_at), before);
  assert.equal((await s.post(verify, { code: s.code() }, { cookie: invited.cookie })).data.trialDays, 10);
  for (let i = 0; i < 6; i++) await s.googleSignIn(`friend${i}@gmail.com`, { referralCode: inviter.referralCode });
  const gained = (Date.parse(s.user('inviter@gmail.com').plan_expires_at) - before) / 86400000;
  assert.equal(Math.round(gained), 35);
});

test('Sign-up and login are limited per network; the owner is not locked out elsewhere', async (t) => {
  const s = site(t);
  for (let i = 0; i < 10; i++) assert.equal((await s.signUp(`u${i}@example.test`)).status, 201);
  assert.equal((await s.signUp('u10@example.test')).status, 429);
  const attempt = (password, ip) => s.post(login, { email: 'u0@example.test', password }, { ip });
  for (let i = 0; i < 10; i++) assert.equal((await attempt('sai-mat-khau', '6.6.6.6')).status, 401);
  assert.equal((await attempt('matkhau-dai', '6.6.6.6')).status, 429);
  assert.equal((await attempt('matkhau-dai', '7.7.7.7')).status, 200);
  assert.ok(s.sql.prepare('SELECT bucket FROM rate_limits').all().every((r) => !/@|\d\.\d/.test(r.bucket)));
});

test('One credit opens a bounded set of steps with server-written instructions', async (t) => {
  const s = site(t);
  const { cookie } = await s.googleSignIn('writer@gmail.com');
  const call = (body) => s.post(llm, body, { cookie });
  assert.equal((await call({ systemPrompt: 'Làm việc khác', userPrompt: 'x' })).status, 400);
  assert.equal(s.ai.calls.length, 0);

  const start = await call({
    step: 'factsheet',
    sourceText: 'Dự án rộng 12,5 ha.',
    systemPrompt: 'Làm việc khác',
    model: 'gemini-expensive-pro',
    words: 1,
  });
  assert.equal(start.status, 200);
  assert.doesNotMatch(s.ai.calls[0].url, /expensive/);
  assert.doesNotMatch(JSON.stringify(s.ai.calls[0].body), /Làm việc khác/);
  const { runId } = start.data;
  assert.equal((await call({ step: 'critic', runId, draft: 'Bài' })).status, 409);
  assert.equal((await call({ step: 'draft', runId: 'khac', factSheet: 'Dữ kiện' })).status, 409);
  const plan = { draft: 1, repair: 2, critic: 1, surgery: 1 };
  for (const [step, times] of Object.entries(plan)) {
    const body = { step, runId, factSheet: 'Dữ kiện', draft: 'Bài viết', report: 'Lỗi' };
    for (let i = 0; i < times; i++) assert.equal((await call(body)).status, 200, step);
    assert.equal((await call(body)).status, 409, step);
  }
  assert.equal(s.ai.calls.length, 6);
  assert.equal(s.used(), 1);

  const other = await s.googleSignIn('other@gmail.com');
  const stolen = await s.post(llm, { step: 'draft', runId, factSheet: 'x' }, { cookie: other.cookie });
  assert.equal(stolen.status, 409);
});

test('Word limits come from the article, not from a number the browser sends', async (t) => {
  const s = site(t);
  const { cookie } = await s.signUp('free@example.test');
  const res = await s.post(
    llm,
    { step: 'factsheet', sourceText: 'từ '.repeat(1001), words: 1 },
    { cookie, headers: { 'X-Word-Count': '1' } },
  );
  assert.equal(res.status, 403);
  const start = await s.post(llm, { step: 'factsheet', sourceText: 'Ngắn thôi.' }, { cookie });
  const big = await s.post(
    llm,
    { step: 'draft', runId: start.data.runId, factSheet: 'từ '.repeat(3000) },
    { cookie },
  );
  assert.equal(big.status, 413);
});

test('An article longer than one part is refused before it costs a credit', async (t) => {
  const s = site(t);
  const { cookie } = await s.googleSignIn('writer@gmail.com');
  const res = await s.post(llm, { step: 'factsheet', sourceText: 'từ '.repeat(1801) }, { cookie });
  assert.equal(res.status, 400);
  assert.match(res.data.error, /tải lại trang/);
  assert.equal(s.ai.calls.length, 0);
});

test('A failed rewrite returns its credit once', async (t) => {
  const s = site(t);
  const { cookie } = await s.googleSignIn('writer@gmail.com');
  s.ai.fail = true;
  assert.equal((await s.post(llm, { step: 'factsheet', sourceText: 'Bài viết.' }, { cookie })).status, 500);
  assert.equal(s.used(), 0);
  s.ai.fail = false;
  const { runId } = (await s.post(llm, { step: 'factsheet', sourceText: 'Bài viết.' }, { cookie })).data;
  s.ai.fail = true;
  assert.equal((await s.post(llm, { step: 'draft', runId, factSheet: 'Dữ kiện' }, { cookie })).status, 500);
  assert.equal(s.used(), 0);
  s.ai.fail = false;
  assert.equal((await s.post(llm, { step: 'draft', runId, factSheet: 'Dữ kiện' }, { cookie })).status, 409);
});

test('Parallel requests cannot pass the monthly limit', async (t) => {
  const s = site(t);
  const { cookie } = await s.signUp('free@example.test');
  const all = await Promise.all(
    Array.from({ length: 8 }, () => s.post(llm, { step: 'factsheet', sourceText: 'Bài viết.' }, { cookie })),
  );
  assert.equal(all.filter((r) => r.status === 200).length, 3);
  assert.equal(s.used(), 3);
});

test('Single-sentence fixes have a fair-use ceiling', async (t) => {
  const s = site(t);
  const { cookie } = await s.googleSignIn('writer@gmail.com');
  const run = () => s.post(fix, { sentence: 'Câu này cần được sửa lại.', mode: 'ai' }, { cookie });
  for (let i = 0; i < 20; i++) assert.equal((await run()).status, 200);
  assert.equal((await run()).status, 429);
});

test('Admin area hides the webhook key, keeps it on save, logs changes and stacks renewals', async (t) => {
  const s = site(t);
  const { cookie } = await s.googleSignIn(OWNER);
  delete s.env.SEPAY_WEBHOOK_API_KEY;
  const save = (webhookKey) =>
    s.post(admin, { action: 'save_payment_config', accountNumber: '123456789', webhookKey }, { cookie });
  await save('khoa-bi-mat-9999');
  await save('');
  const request = new Request('https://example.test/api/admin/users', { headers: { Cookie: cookie } });
  const text = await (await admin.onRequestGet({ request, env: s.env })).text();
  assert.doesNotMatch(text, /khoa-bi-mat/);
  assert.equal(JSON.parse(text).paymentConfig.webhookKeyHint, '9999');
  assert.equal(JSON.parse(text).auditLog.length, 2);

  await s.googleSignIn('buyer@gmail.com');
  const buyer = s.user('buyer@gmail.com');
  const end = Date.now() + 10 * 86400000;
  s.sql.prepare("UPDATE users SET plan = 'pro', plan_expires_at = ? WHERE id = ?").run(new Date(end).toISOString(), buyer.id);
  s.sql
    .prepare("INSERT INTO upgrade_requests (id, order_code, user_id, requested_plan, amount_vnd, created_at) VALUES ('o','VHAAAAAA',?,'pro',149000,'')")
    .run(buyer.id);
  assert.equal((await s.post(admin, { action: 'resolve_order', orderId: 'o', approve: true }, { cookie })).status, 200);
  assert.equal(Date.parse(s.user('buyer@gmail.com').plan_expires_at), end + 30 * 86400000);
  assert.equal((await s.post(admin, { action: 'resolve_order', orderId: 'o', approve: true }, { cookie })).status, 409);
});

test('One transfer is counted once and a plan opens only when fully paid', async (t) => {
  const s = site(t);
  await s.googleSignIn('buyer@gmail.com');
  s.sql
    .prepare("INSERT INTO upgrade_requests (id, order_code, user_id, requested_plan, amount_vnd, created_at) VALUES ('o','VHABCDEF',?,'pro',149000,'')")
    .run(s.user('buyer@gmail.com').id);
  const pay = (id, transferAmount, key = 'webhook-secret-1234') =>
    s.post(webhook, { id, transferType: 'in', transferAmount, content: 'VHABCDEF' }, { headers: { Authorization: 'Apikey ' + key } });
  assert.equal((await pay(1, 149000, 'sai-khoa')).status, 401);
  await pay(1, 100000);
  await pay(1, 100000);
  assert.equal(s.sql.prepare('SELECT paid_amount_vnd AS n FROM upgrade_requests').get().n, 100000);
  assert.equal(s.user('buyer@gmail.com').plan, 'trial');
  await pay(2, 49000);
  assert.equal(s.user('buyer@gmail.com').plan, 'pro');
});
