import { sendVerificationEmail, type EmailEnv } from '../../_lib/email';
import {
  canonicalEmail,
  clientIp,
  issueVerificationCode,
  withinRateLimit,
} from '../../_lib/security';
import {
  buildAuthUserProfile,
  buildSessionCookie,
  createSession,
  hashPassword,
  isConfiguredAdminEmail,
  jsonResponse,
  randomHex,
  rateLimitedResponse,
} from '../../_lib/saas';

interface RegisterBody {
  email?: string;
  password?: string;
  fullName?: string;
  referralCode?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD_LENGTH = 8;

/**
 * Email sign-up opens a Free account. The trial starts once the mailbox is proven,
 * either with the emailed code (/api/auth/verify) or with Google sign-in.
 */
export const onRequestPost: PagesFunction<EmailEnv> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Hệ thống tài khoản (D1 Database) chưa được gắn kết trên server.' }, 503);
  }

  let body: RegisterBody;
  try {
    body = (await request.json()) as RegisterBody;
  } catch {
    return jsonResponse({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
  }

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const fullName = String(body.fullName || '').trim().slice(0, 80);
  const referralCode = String(body.referralCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);

  if (!EMAIL_RE.test(email) || email.length > 160) {
    return jsonResponse({ error: 'Địa chỉ email không đúng định dạng.' }, 400);
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
    return jsonResponse({ error: `Mật khẩu cần từ ${MIN_PASSWORD_LENGTH} đến 128 ký tự.` }, 400);
  }

  const ip = clientIp(request);
  const allowed = await withinRateLimit(env.DB, [
    { scope: 'register-hour', id: ip, limit: 10, windowSeconds: 3600 },
    { scope: 'register-day', id: ip, limit: 25, windowSeconds: 86400 },
  ]);
  if (!allowed) {
    return rateLimitedResponse('Mạng này vừa tạo quá nhiều tài khoản. Vui lòng thử lại sau hoặc đăng nhập bằng Google.');
  }

  try {
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
    if (existing) {
      return jsonResponse(
        { error: 'Email này đã được đăng ký trước đó. Vui lòng chuyển sang tab Đăng nhập.' },
        409
      );
    }
    // A password form cannot prove who owns the address, so it never opens an owner account.
    if (isConfiguredAdminEmail(email, env)) {
      return jsonResponse({ error: 'Email này cần đăng nhập bằng Google để xác minh chủ sở hữu.' }, 403);
    }

    const userId = `u_${randomHex(12)}`;
    const { hash, salt } = await hashPassword(password);
    const nowIso = new Date().toISOString();
    const displayName = fullName || email.split('@')[0];

    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO users (id, email, full_name, password_hash, password_salt, role, plan, plan_expires_at, created_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, 'user', 'free', NULL, ?, ?)`
      ).bind(userId, email, displayName, hash, salt, nowIso, nowIso),
      env.DB.prepare('INSERT INTO account_security (user_id, canonical_email, referral_code) VALUES (?, ?, ?)').bind(
        userId,
        canonicalEmail(email),
        referralCode
      ),
    ]);

    const code = await issueVerificationCode(env.DB, userId);
    const emailSent = await sendVerificationEmail(env, { to: email, fullName: displayName, code });

    const sessionToken = await createSession(env.DB, userId, request);
    const profile = await buildAuthUserProfile(
      env.DB,
      { id: userId, email, full_name: displayName, role: 'user', plan: 'free', plan_expires_at: null },
      env
    );

    return jsonResponse(
      {
        authenticated: true,
        user: profile,
        verificationEmailSent: emailSent,
        message: emailSent
          ? 'Đã tạo tài khoản. Nhập mã 6 số trong email để nhận gói Dùng thử Pro.'
          : 'Đã tạo tài khoản Free. Đăng nhập bằng Google với cùng email để nhận gói Dùng thử Pro.',
      },
      201,
      { 'Set-Cookie': buildSessionCookie(request, sessionToken) }
    );
  } catch (err) {
    console.error('register failed', err instanceof Error ? err.message : err);
    return jsonResponse({ error: 'Không thể đăng ký lúc này. Vui lòng thử lại sau ít phút.' }, 500);
  }
};
