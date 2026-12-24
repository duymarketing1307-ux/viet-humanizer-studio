import { sendWelcomeTrialEmail, type EmailEnv } from '../../_lib/email';
import {
  buildAuthUserProfile,
  buildSessionCookie,
  createSession,
  hashPassword,
  jsonResponse,
  randomHex,
  rateLimitedResponse,
  syncAdminRole,
  type DbUserRow,
} from '../../_lib/saas';
import {
  canonicalEmail,
  clientIp,
  getAccountSecurity,
  grantTrialOnce,
  withinRateLimit,
} from '../../_lib/security';

interface GoogleAuthEnv extends EmailEnv {
  GOOGLE_CLIENT_ID?: string;
}

interface GoogleAuthBody {
  idToken?: string;
  referralCode?: string;
}

interface GoogleTokenInfo {
  aud?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  sub?: string;
}

export const onRequestPost: PagesFunction<GoogleAuthEnv> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Hệ thống tài khoản (D1 Database) chưa sẵn sàng.' }, 503);
  }

  let body: GoogleAuthBody;
  try {
    body = (await request.json()) as GoogleAuthBody;
  } catch {
    return jsonResponse({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
  }

  const idToken = String(body.idToken || '').trim();
  const incomingRefCode = String(body.referralCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16);

  if (idToken.length < 40) {
    return jsonResponse({ error: 'Thiếu mã xác thực Google (idToken).' }, 400);
  }

  if (!(await withinRateLimit(env.DB, [{ scope: 'google-ip', id: clientIp(request), limit: 60, windowSeconds: 900 }]))) {
    return rateLimitedResponse('Mạng này vừa đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.');
  }

  // Load configured Google Client ID from env or app_settings
  let expectedClientId = (env.GOOGLE_CLIENT_ID || '').trim();
  if (!expectedClientId) {
    try {
      const row = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'growth_google_client_id'")
        .first<{ value: string }>();
      expectedClientId = (row?.value || '').trim();
    } catch {
      expectedClientId = '';
    }
  }
  if (!expectedClientId) {
    return jsonResponse({ error: 'Đăng nhập Google chưa được cấu hình Client ID trong Admin.' }, 503);
  }

  // Verify Google ID token directly with Google's official tokeninfo endpoint
  let info: GoogleTokenInfo;
  try {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!verifyRes.ok) {
      return jsonResponse({ error: 'Phiên xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.' }, 401);
    }
    info = (await verifyRes.json()) as GoogleTokenInfo;
  } catch {
    return jsonResponse({ error: 'Không thể kết nối máy chủ xác thực Google.' }, 502);
  }

  const emailVerified = info.email_verified === true || info.email_verified === 'true';
  const email = String(info.email || '').trim().toLowerCase();
  if (!email || !emailVerified || info.aud !== expectedClientId) {
    return jsonResponse({ error: 'Xác thực Google không khớp ứng dụng hoặc email chưa xác minh.' }, 401);
  }

  const nowIso = new Date().toISOString();
  const googleName = String(info.name || '').trim().slice(0, 80) || email.split('@')[0];

  try {
    const loadAccount = (id: string) =>
      env.DB!.prepare('SELECT id, email, full_name, role, plan, plan_expires_at FROM users WHERE id = ?')
        .bind(id)
        .first<DbUserRow>();

    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
    const userId = existing?.id || `u_${randomHex(12)}`;
    let trialDays = 0;

    if (existing) {
      const proof = await getAccountSecurity(env.DB, userId);
      if (proof && !proof.verified_at) {
        // Someone opened this account without proving the mailbox. Google just did, so the
        // earlier password and every earlier session stop working.
        const { hash, salt } = await hashPassword(randomHex(24));
        await env.DB.batch([
          env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
          env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?').bind(hash, salt, userId),
          env.DB.prepare("UPDATE account_security SET verified_at = ?, code_hash = '' WHERE user_id = ?").bind(nowIso, userId),
        ]);
        trialDays = await grantTrialOnce(env.DB, userId);
      }
      await env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(nowIso, userId).run();
    } else {
      const { hash, salt } = await hashPassword(randomHex(24));
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO users (id, email, full_name, password_hash, password_salt, role, plan, plan_expires_at, created_at, last_login_at)
           VALUES (?, ?, ?, ?, ?, 'user', 'free', NULL, ?, ?)`
        ).bind(userId, email, googleName, hash, salt, nowIso, nowIso),
        env.DB.prepare(
          'INSERT INTO account_security (user_id, canonical_email, verified_at, referral_code) VALUES (?, ?, ?, ?)'
        ).bind(userId, canonicalEmail(email), nowIso, incomingRefCode),
      ]);
    }

    let account = await syncAdminRole(env.DB, (await loadAccount(userId))!, env);
    if (!existing && account.role !== 'admin') {
      trialDays = await grantTrialOnce(env.DB, userId);
      account = (await loadAccount(userId))!;
    }
    if (trialDays) {
      await sendWelcomeTrialEmail(env, { to: email, fullName: googleName, trialDays }).catch(() => {});
    }

    const sessionToken = await createSession(env.DB, userId, request);
    const profile = await buildAuthUserProfile(env.DB, account, env);
    const message =
      profile.role === 'admin'
        ? 'Đăng nhập Quản trị viên (Admin) bằng Google thành công!'
        : trialDays
          ? `Đã xác minh email qua Google. Bạn được tặng ${trialDays} ngày Dùng thử Pro miễn phí (0đ).`
          : existing
            ? `Đăng nhập Google thành công! Chào mừng quay trở lại, ${profile.fullName}.`
            : 'Đã tạo tài khoản Free. Hộp thư này đã nhận gói dùng thử trước đó.';

    return jsonResponse(
      { authenticated: true, isNewUser: !existing, user: profile, message },
      existing ? 200 : 201,
      { 'Set-Cookie': buildSessionCookie(request, sessionToken) }
    );
  } catch (err) {
    console.error('google sign-in failed', err instanceof Error ? err.message : err);
    return jsonResponse({ error: 'Không thể đăng nhập Google lúc này. Vui lòng thử lại sau ít phút.' }, 500);
  }
};
