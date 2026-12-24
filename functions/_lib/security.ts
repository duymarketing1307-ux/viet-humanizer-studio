import { randomHex, sha256Hex, type SaasEnv } from './saas';

export const TRIAL_DAYS = 7;
export const REFERRAL_NEW_USER_BONUS_DAYS = 3;
export const REFERRAL_INVITER_REWARD_DAYS = 7;
/** An inviter can earn at most this many rewards in a calendar month. */
export const REFERRAL_REWARDS_PER_MONTH = 5;

const CODE_TTL_MS = 15 * 60 * 1000;
const CODE_MAX_ATTEMPTS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface RateRule {
  /** Purpose of the counter, e.g. "login-ip". */
  scope: string;
  /** Raw identifier. It is hashed before it reaches the database. */
  id: string;
  limit: number;
  windowSeconds: number;
}

/** Counts one hit against every rule. Returns false when any rule is exceeded. */
export async function withinRateLimit(db: D1Database, rules: RateRule[]): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  let allowed = true;
  try {
    for (const rule of rules) {
      const bucket = `${rule.scope}:${(await sha256Hex(`${rule.scope}|${rule.id}`)).slice(0, 32)}`;
      const windowStart = now - (now % rule.windowSeconds);
      const row = await db
        .prepare(
          `INSERT INTO rate_limits (bucket, window_start, hits) VALUES (?, ?, 1)
           ON CONFLICT(bucket) DO UPDATE SET
             hits = CASE WHEN window_start = excluded.window_start THEN hits + 1 ELSE 1 END,
             window_start = excluded.window_start
           RETURNING hits`
        )
        .bind(bucket, windowStart)
        .first<{ hits: number }>();
      if ((row?.hits ?? 0) > rule.limit) allowed = false;
    }
    if (Math.random() < 0.01) {
      await db.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - 2 * 86400).run();
      await db.prepare('DELETE FROM ai_runs WHERE expires_at < ?').bind(Date.now() - DAY_MS).run();
    }
  } catch (err) {
    // A counter failure must not lock every customer out of the site.
    console.error('rate limit unavailable', err instanceof Error ? err.message : err);
  }
  return allowed;
}

export function clientIp(request: Request): string {
  return request.headers.get('CF-Connecting-IP') || 'unknown';
}

/** Collapses Gmail dots and +tags so one mailbox cannot claim several trials. */
export function canonicalEmail(email: string): string {
  const [local = '', domain = ''] = email.trim().toLowerCase().split('@');
  const base = local.split('+')[0];
  if (domain === 'gmail.com' || domain === 'googlemail.com') return `${base.replace(/\./g, '')}@gmail.com`;
  return `${base}@${domain}`;
}

export interface AccountSecurityRow {
  user_id: string;
  canonical_email: string;
  verified_at: string | null;
  trial_granted_at: string | null;
  referral_code: string;
  code_hash: string;
  code_expires_at: number;
  code_attempts: number;
}

export async function getAccountSecurity(db: D1Database, userId: string): Promise<AccountSecurityRow | null> {
  return (
    (await db.prepare('SELECT * FROM account_security WHERE user_id = ?').bind(userId).first<AccountSecurityRow>()) ??
    null
  );
}

function hashCode(userId: string, code: string): Promise<string> {
  return sha256Hex(`vh-verify|${userId}|${code}`);
}

/** Issues a fresh 6-digit code. Any earlier code stops working. */
export async function issueVerificationCode(db: D1Database, userId: string): Promise<string> {
  const buf = new Uint32Array(1);
  // Rejection sampling keeps every code equally likely.
  do crypto.getRandomValues(buf);
  while (buf[0] >= 4_294_000_000);
  const code = String(buf[0] % 1_000_000).padStart(6, '0');
  await db
    .prepare('UPDATE account_security SET code_hash = ?, code_expires_at = ?, code_attempts = 0 WHERE user_id = ?')
    .bind(await hashCode(userId, code), Date.now() + CODE_TTL_MS, userId)
    .run();
  return code;
}

/** Spends one attempt and consumes the code when it matches. */
export async function redeemVerificationCode(db: D1Database, userId: string, code: string): Promise<boolean> {
  const row = await db
    .prepare(
      `UPDATE account_security SET code_attempts = code_attempts + 1
       WHERE user_id = ? AND code_hash != '' AND code_expires_at > ? AND code_attempts < ?
       RETURNING code_hash`
    )
    .bind(userId, Date.now(), CODE_MAX_ATTEMPTS)
    .first<{ code_hash: string }>();
  if (!row || row.code_hash !== (await hashCode(userId, code))) return false;
  const used = await db
    .prepare(
      `UPDATE account_security SET code_hash = '', verified_at = ?
       WHERE user_id = ? AND code_hash = ? RETURNING user_id`
    )
    .bind(new Date().toISOString(), userId, row.code_hash)
    .first<{ user_id: string }>();
  return Boolean(used);
}

/**
 * Grants the one-time trial to a verified account and rewards the inviter.
 * Returns the number of trial days, or 0 when this mailbox already had its trial.
 */
export async function grantTrialOnce(db: D1Database, userId: string): Promise<number> {
  const now = new Date();
  const nowIso = now.toISOString();
  const row = await getAccountSecurity(db, userId);
  if (!row?.verified_at || row.trial_granted_at) return 0;

  // Accounts older than 7.2.0 have no security row, so compare their addresses too.
  const domain = row.canonical_email.split('@')[1];
  const older = await db
    .prepare(
      `SELECT u.email FROM users u LEFT JOIN account_security s ON s.user_id = u.id
       WHERE s.user_id IS NULL AND u.id != ? AND (u.email LIKE ? OR u.email LIKE ?)`
    )
    .bind(userId, `%@${domain}`, domain === 'gmail.com' ? '%@googlemail.com' : `%@${domain}`)
    .all<{ email: string }>();
  if ((older.results || []).some((u) => canonicalEmail(u.email) === row.canonical_email)) return 0;

  try {
    const claimed = await db
      .prepare(
        `UPDATE account_security SET trial_granted_at = ?
         WHERE user_id = ? AND trial_granted_at IS NULL RETURNING user_id`
      )
      .bind(nowIso, userId)
      .first<{ user_id: string }>();
    if (!claimed) return 0;
  } catch {
    return 0; // The unique index rejected a second trial for the same mailbox.
  }

  const referrerId = row.referral_code ? await findReferrer(db, row.referral_code, userId) : null;
  const days = TRIAL_DAYS + (referrerId ? REFERRAL_NEW_USER_BONUS_DAYS : 0);
  await db
    .prepare("UPDATE users SET plan = 'trial', plan_expires_at = ? WHERE id = ? AND plan = 'free' AND role != 'admin'")
    .bind(new Date(now.getTime() + days * DAY_MS).toISOString(), userId)
    .run();
  if (referrerId) await rewardInviter(db, referrerId, userId, row.referral_code, now);
  return days;
}

async function findReferrer(db: D1Database, code: string, userId: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT user_id FROM referral_codes WHERE code = ?')
    .bind(code)
    .first<{ user_id: string }>();
  return row && row.user_id !== userId ? row.user_id : null;
}

async function rewardInviter(
  db: D1Database,
  referrerId: string,
  userId: string,
  code: string,
  now: Date
): Promise<void> {
  const nowIso = now.toISOString();
  const month = await db
    .prepare('SELECT COUNT(*) AS n FROM referrals WHERE referrer_user_id = ? AND reward_days > 0 AND created_at >= ?')
    .bind(referrerId, `${nowIso.slice(0, 7)}-01`)
    .first<{ n: number }>();
  const reward = Number(month?.n ?? 0) < REFERRAL_REWARDS_PER_MONTH ? REFERRAL_INVITER_REWARD_DAYS : 0;
  await db
    .prepare(
      `INSERT INTO referrals (id, referrer_user_id, referred_user_id, code, reward_days, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(`ref_${randomHex(8)}`, referrerId, userId, code, reward, nowIso)
    .run();
  if (!reward) return;

  const inviter = await db
    .prepare('SELECT plan, role, plan_expires_at FROM users WHERE id = ?')
    .bind(referrerId)
    .first<{ plan: string; role: string; plan_expires_at: string | null }>();
  if (!inviter || inviter.role === 'admin') return;
  const currentEnd = inviter.plan_expires_at ? Date.parse(inviter.plan_expires_at) : 0;
  const active = currentEnd > now.getTime();
  await db
    .prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE id = ?')
    .bind(
      inviter.plan === 'free' || !active ? 'pro' : inviter.plan,
      new Date((active ? currentEnd : now.getTime()) + reward * DAY_MS).toISOString(),
      referrerId
    )
    .run();
}

/** Records an admin change. Never pass keys or passwords in `detail`. */
export async function logAdminAction(
  env: SaasEnv,
  adminUserId: string,
  action: string,
  target = '',
  detail = ''
): Promise<void> {
  if (!env.DB) return;
  try {
    await env.DB.prepare(
      'INSERT INTO admin_audit_log (id, admin_user_id, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(`aud_${randomHex(10)}`, adminUserId, action, target.slice(0, 80), detail.slice(0, 300), new Date().toISOString())
      .run();
  } catch (err) {
    console.error('admin audit log unavailable', err instanceof Error ? err.message : err);
  }
}
