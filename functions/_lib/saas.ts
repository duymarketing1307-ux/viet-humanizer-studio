import { withinRateLimit } from './security';
import {
  ADMIN_UNLIMITED_LIMITS,
  PLAN_CATALOG,
  type AuthUserProfile,
  type PlanId,
  type PlanLimits,
  type UsageSnapshot,
  type UserRole,
} from '../../src/engine/plans';

export interface SaasEnv {
  DB?: D1Database;
  ADMIN_EMAILS?: string;
}

export const SESSION_COOKIE_NAME = 'vh_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const PBKDF2_ITERATIONS = 100000;
const DEFAULT_ADMIN_EMAILS = ['duymarketing1307@gmail.com'];

export function jsonResponse(payload: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function getMonthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7); // YYYY-MM
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function randomHex(byteCount = 32): string {
  const buf = new Uint8Array(byteCount);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassword(password: string, existingSaltHex?: string): Promise<{ hash: string; salt: string }> {
  const saltHex = existingSaltHex || randomHex(16);
  const saltBytes = hexToBytes(saltHex);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return { hash: bytesToHex(new Uint8Array(derived)), salt: saltHex };
}

export async function verifyPassword(password: string, expectedHash: string, saltHex: string): Promise<boolean> {
  const { hash } = await hashPassword(password, saltHex);
  return timingSafeEqualHex(hash, expectedHash);
}

export function isConfiguredAdminEmail(email: string, env: SaasEnv): boolean {
  const norm = email.trim().toLowerCase();
  const extra = (env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return DEFAULT_ADMIN_EMAILS.includes(norm) || extra.includes(norm);
}

export function parseCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function buildSessionCookie(request: Request, rawToken: string, clear = false): string {
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)/i.test(request.url);
  const secureFlag = isLocal ? '' : '; Secure';
  if (clear) {
    return `${SESSION_COOKIE_NAME}=; HttpOnly${secureFlag}; SameSite=Lax; Path=/; Max-Age=0`;
  }
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; HttpOnly${secureFlag}; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}`;
}

export async function createSession(
  db: D1Database,
  userId: string,
  request: Request
): Promise<string> {
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();
  const ua = (request.headers.get('User-Agent') || '').slice(0, 180);

  await db
    .prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at, user_agent) VALUES (?, ?, ?, ?, ?)')
    .bind(tokenHash, userId, expiresAt, now.toISOString(), ua)
    .run();

  return rawToken;
}

export async function deleteSessionFromRequest(db: D1Database, request: Request): Promise<void> {
  const rawToken = parseCookie(request, SESSION_COOKIE_NAME);
  if (!rawToken) return;
  const tokenHash = await sha256Hex(rawToken);
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

export interface DbUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  plan: string;
  plan_expires_at: string | null;
}

interface DbUsageRow {
  humanize_runs: number;
  plagiarism_web_runs: number;
  serp_runs: number;
  words_processed: number;
}

/** Admin rights need both the database role and an address on the configured owner list. */
export function effectiveRole(row: { email: string; role: string }, env: SaasEnv): UserRole {
  return row.role === 'admin' && isConfiguredAdminEmail(row.email, env) ? 'admin' : 'user';
}

/**
 * Promotes a configured owner account. An address that registered but never proved
 * ownership of the mailbox stays a normal user.
 */
export async function syncAdminRole<T extends DbUserRow>(db: D1Database, row: T, env: SaasEnv): Promise<T> {
  if (row.role === 'admin' || !isConfiguredAdminEmail(row.email, env)) return row;
  const proof = await db
    .prepare('SELECT verified_at FROM account_security WHERE user_id = ?')
    .bind(row.id)
    .first<{ verified_at: string | null }>();
  if (proof && !proof.verified_at) return row;
  await db
    .prepare("UPDATE users SET role = 'admin', plan = 'premium', plan_expires_at = NULL WHERE id = ?")
    .bind(row.id)
    .run();
  return { ...row, role: 'admin', plan: 'premium', plan_expires_at: null };
}

export async function buildAuthUserProfile(
  db: D1Database,
  row: DbUserRow,
  env: SaasEnv
): Promise<AuthUserProfile> {
  const role = effectiveRole(row, env);
  let plan: PlanId =
    row.plan === 'trial' || row.plan === 'pro' || row.plan === 'premium' || row.plan === 'agency'
      ? row.plan
      : 'free';
  let expiresAt = row.plan_expires_at;
  let trialJustExpired = false;
  let daysLeft: number | null = null;

  if (role !== 'admin' && plan !== 'free' && expiresAt) {
    const expMs = Date.parse(expiresAt);
    const nowMs = Date.now();
    if (Number.isFinite(expMs) && expMs <= nowMs) {
      if (plan === 'trial') trialJustExpired = true;
      plan = 'free';
      expiresAt = null;
      await db
        .prepare("UPDATE users SET plan = 'free', plan_expires_at = NULL WHERE id = ?")
        .bind(row.id)
        .run();
    } else if (Number.isFinite(expMs)) {
      daysLeft = Math.max(1, Math.ceil((expMs - nowMs) / (1000 * 60 * 60 * 24)));
    }
  }

  const monthKey = getMonthKey();
  const usageRow = await db
    .prepare(
      'SELECT humanize_runs, plagiarism_web_runs, serp_runs, words_processed FROM usage_monthly WHERE user_id = ? AND month_key = ?'
    )
    .bind(row.id, monthKey)
    .first<DbUsageRow>();

  const usage: UsageSnapshot = {
    monthKey,
    humanizeRuns: usageRow?.humanize_runs ?? 0,
    plagiarismWebRuns: usageRow?.plagiarism_web_runs ?? 0,
    serpRuns: usageRow?.serp_runs ?? 0,
    wordsProcessed: usageRow?.words_processed ?? 0,
  };

  const limits: PlanLimits = role === 'admin' ? ADMIN_UNLIMITED_LIMITS : PLAN_CATALOG[plan].limits;
  const planLabel = role === 'admin' ? 'Admin (Không giới hạn)' : PLAN_CATALOG[plan].name;

  // Ensure/fetch user's unique referral code & referral reward stats (safe if migration pending)
  let referralCode: string | undefined;
  let referralStats = { invitedCount: 0, bonusDaysEarned: 0 };
  try {
    const existingRef = await db
      .prepare('SELECT code FROM referral_codes WHERE user_id = ?')
      .bind(row.id)
      .first<{ code: string }>();
    if (existingRef?.code) {
      referralCode = existingRef.code;
    } else {
      const genCode = `VH${randomHex(3).toUpperCase()}`;
      await db
        .prepare('INSERT OR IGNORE INTO referral_codes (user_id, code, created_at) VALUES (?, ?, ?)')
        .bind(row.id, genCode, new Date().toISOString())
        .run();
      const afterRef = await db
        .prepare('SELECT code FROM referral_codes WHERE user_id = ?')
        .bind(row.id)
        .first<{ code: string }>();
      referralCode = afterRef?.code || genCode;
    }
    const statRow = await db
      .prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(reward_days), 0) AS days FROM referrals WHERE referrer_user_id = ?')
      .bind(row.id)
      .first<{ cnt: number; days: number }>();
    if (statRow) {
      referralStats = {
        invitedCount: Number(statRow.cnt || 0),
        bonusDaysEarned: Number(statRow.days || 0),
      };
    }
  } catch {
    // Migration 0003 not applied yet — degrade gracefully without breaking auth
  }

  let needsEmailVerification = false;
  try {
    const proof = await db
      .prepare('SELECT verified_at FROM account_security WHERE user_id = ?')
      .bind(row.id)
      .first<{ verified_at: string | null }>();
    needsEmailVerification = Boolean(proof && !proof.verified_at);
  } catch {
    // Migration 0006 not applied yet
  }

  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name || row.email.split('@')[0],
    role,
    plan,
    planLabel,
    planExpiresAt: expiresAt,
    daysLeft,
    trialJustExpired,
    limits,
    usage,
    referralCode,
    referralStats,
    needsEmailVerification,
  };
}

export async function getAuthenticatedUser(request: Request, env: SaasEnv): Promise<AuthUserProfile | null> {
  if (!env.DB) return null;
  const rawToken = parseCookie(request, SESSION_COOKIE_NAME);
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.full_name, u.role, u.plan, u.plan_expires_at
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`
  )
    .bind(tokenHash, nowIso)
    .first<DbUserRow>();

  if (!row) return null;
  return buildAuthUserProfile(env.DB, row, env);
}

export type QuotaKind = 'humanize' | 'plagiarism_web' | 'serp' | 'fetch_url';

export async function enforceServerQuota(params: {
  request: Request;
  env: SaasEnv;
  kind: QuotaKind;
  wordCount?: number;
  consume?: boolean;
  usingByok?: boolean;
}): Promise<{ ok: true; user: AuthUserProfile | null } | { ok: false; response: Response }> {
  const { request, env, kind, wordCount = 0, consume = true, usingByok = false } = params;

  // If D1 is not bound (e.g. local dev without D1), skip enforcement cleanly
  if (!env.DB) {
    return { ok: true, user: null };
  }

  // If user brings their own API key (BYOK), don't block or consume server quota
  if (usingByok) {
    const maybeUser = await getAuthenticatedUser(request, env);
    return { ok: true, user: maybeUser };
  }

  const user = await getAuthenticatedUser(request, env);
  if (!user) {
    return {
      ok: false,
      response: jsonResponse(
        {
          error:
            'Vui lòng đăng nhập hoặc đăng ký miễn phí (15 giây — tặng ngay gói Dùng thử Pro 7 ngày 0đ!) để sử dụng tính năng AI & Google Web trên máy chủ.',
          code: 'AUTH_REQUIRED',
        },
        401
      ),
    };
  }

  if (user.role === 'admin') {
    if (consume && kind !== 'fetch_url') {
      await recordUsage(env.DB, user.id, kind, wordCount);
    }
    return { ok: true, user };
  }

  if (kind === 'fetch_url') {
    if (!user.limits.allowFetchUrl) {
      return {
        ok: false,
        response: jsonResponse(
          {
            error:
              'Tính năng Lấy bài tự động từ URL dành cho gói Dùng thử Pro / Pro / Premium. Nâng cấp gói Pro (chỉ 149.000đ/tháng) để mở khóa ngay!',
            code: 'UPGRADE_REQUIRED',
          },
          403
        ),
      };
    }
    if (!(await withinRateLimit(env.DB, [{ scope: 'fetch-user', id: user.id, limit: 600, windowSeconds: 3600 }]))) {
      return { ok: false, response: rateLimitedResponse('Bạn đã tải quá nhiều trang trong một giờ. Vui lòng thử lại sau.') };
    }
    return { ok: true, user };
  }

  if (kind === 'humanize') {
    if (wordCount > user.limits.maxHumanizeWords) {
      return {
        ok: false,
        response: jsonResponse(
          {
            error: `Gói "${user.planLabel}" hỗ trợ tối đa ${user.limits.maxHumanizeWords.toLocaleString('vi-VN')} từ/lượt Humanize (bài hiện tại ~${wordCount.toLocaleString('vi-VN')} từ). Hãy chia nhỏ bài hoặc nâng cấp gói Pro/Premium.`,
            code: 'UPGRADE_REQUIRED',
          },
          403
        ),
      };
    }
    if (consume && user.usage.humanizeRuns >= user.limits.humanizeRunsPerMonth) {
      return {
        ok: false,
        response: jsonResponse(
          {
            error: `Bạn đã dùng hết ${user.usage.humanizeRuns}/${user.limits.humanizeRunsPerMonth} lượt Humanize trong tháng của gói "${user.planLabel}". Nâng cấp gói Pro (60 lượt/tháng) hoặc Premium (250 lượt/tháng) để tiếp tục ngay!`,
            code: 'QUOTA_EXCEEDED',
          },
          402
        ),
      };
    }
  }

  if (kind === 'plagiarism_web') {
    if (wordCount > user.limits.maxPlagiarismWords) {
      return {
        ok: false,
        response: jsonResponse(
          {
            error: `Gói "${user.planLabel}" hỗ trợ Check Đạo Văn Google Web tối đa ${user.limits.maxPlagiarismWords.toLocaleString('vi-VN')} từ/lượt. Hãy nâng cấp gói Pro (6.000 từ) hoặc Premium (8.000 từ).`,
            code: 'UPGRADE_REQUIRED',
          },
          403
        ),
      };
    }
    if (consume && user.usage.plagiarismWebRuns >= user.limits.plagiarismWebRunsPerMonth) {
      return {
        ok: false,
        response: jsonResponse(
          {
            error: `Bạn đã dùng hết ${user.usage.plagiarismWebRuns}/${user.limits.plagiarismWebRunsPerMonth} lượt Check Đạo Văn Google Web của gói "${user.planLabel}". Nâng cấp gói Pro hoặc Premium để tiếp tục!`,
            code: 'QUOTA_EXCEEDED',
          },
          402
        ),
      };
    }
  }

  if (kind === 'serp') {
    if (consume && user.usage.serpRuns >= user.limits.serpRunsPerMonth) {
      return {
        ok: false,
        response: jsonResponse(
          {
            error: `Bạn đã dùng hết ${user.usage.serpRuns}/${user.limits.serpRunsPerMonth} lượt Phân tích Đối thủ Top Google của gói "${user.planLabel}". Nâng cấp gói Pro (30 lượt/tháng) hoặc Premium (120 lượt/tháng)!`,
            code: 'QUOTA_EXCEEDED',
          },
          402
        ),
      };
    }
  }

  if (consume) {
    const limit =
      kind === 'humanize'
        ? user.limits.humanizeRunsPerMonth
        : kind === 'plagiarism_web'
          ? user.limits.plagiarismWebRunsPerMonth
          : user.limits.serpRunsPerMonth;
    // The check above gives a friendly message; this one holds under parallel requests.
    if (!(await recordUsage(env.DB, user.id, kind, wordCount, limit))) {
      return {
        ok: false,
        response: jsonResponse(
          { error: `Bạn đã dùng hết lượt trong tháng của gói "${user.planLabel}".`, code: 'QUOTA_EXCEEDED' },
          402
        ),
      };
    }
  }
  return { ok: true, user };
}

export function rateLimitedResponse(error: string): Response {
  return jsonResponse({ error, code: 'RATE_LIMITED' }, 429);
}

const USAGE_COLUMN = {
  humanize: 'humanize_runs',
  plagiarism_web: 'plagiarism_web_runs',
  serp: 'serp_runs',
} as const;

/** Gives a credit back when our own AI or search provider failed. */
export async function refundUsage(
  env: SaasEnv,
  user: AuthUserProfile | null,
  kind: keyof typeof USAGE_COLUMN,
  words = 0,
  monthKey = getMonthKey()
): Promise<void> {
  if (!env.DB || !user) return;
  const column = USAGE_COLUMN[kind];
  await env.DB.prepare(
    `UPDATE usage_monthly SET ${column} = MAX(0, ${column} - 1), words_processed = MAX(0, words_processed - ?)
     WHERE user_id = ? AND month_key = ?`
  )
    .bind(Math.max(0, Math.round(words)), user.id, monthKey)
    .run();
}

async function recordUsage(
  db: D1Database,
  userId: string,
  kind: keyof typeof USAGE_COLUMN,
  words: number,
  limit = Number.MAX_SAFE_INTEGER
): Promise<boolean> {
  const column = USAGE_COLUMN[kind];
  const row = await db
    .prepare(
      `INSERT INTO usage_monthly (user_id, month_key, humanize_runs, plagiarism_web_runs, serp_runs, words_processed, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, month_key) DO UPDATE SET
         humanize_runs = humanize_runs + excluded.humanize_runs,
         plagiarism_web_runs = plagiarism_web_runs + excluded.plagiarism_web_runs,
         serp_runs = serp_runs + excluded.serp_runs,
         words_processed = words_processed + excluded.words_processed,
         updated_at = excluded.updated_at
       WHERE ${column} < ?
       RETURNING ${column} AS used`
    )
    .bind(
      userId,
      getMonthKey(),
      kind === 'humanize' ? 1 : 0,
      kind === 'plagiarism_web' ? 1 : 0,
      kind === 'serp' ? 1 : 0,
      Math.max(0, Math.round(words)),
      new Date().toISOString(),
      limit
    )
    .first<{ used: number }>();
  return Boolean(row);
}
