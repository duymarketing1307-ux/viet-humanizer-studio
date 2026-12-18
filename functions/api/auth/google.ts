import { sendWelcomeTrialEmail, type EmailEnv } from '../../_lib/email';
import {
  buildAuthUserProfile,
  buildSessionCookie,
  createSession,
  hashPassword,
  isConfiguredAdminEmail,
  jsonResponse,
  randomHex,
} from '../../_lib/saas';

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

const TRIAL_DAYS = 7;
const REFERRAL_NEW_USER_BONUS_DAYS = 3;
const REFERRAL_INVITER_REWARD_DAYS = 7;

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

  const now = new Date();
  const nowIso = now.toISOString();
  const googleName = String(info.name || '').trim().slice(0, 80) || email.split('@')[0];

  try {
    const existing = await env.DB.prepare(
      'SELECT id, email, full_name, role, plan, plan_expires_at FROM users WHERE email = ?'
    )
      .bind(email)
      .first<{
        id: string;
        email: string;
        full_name: string;
        role: string;
        plan: string;
        plan_expires_at: string | null;
      }>();

    if (existing) {
      await env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(nowIso, existing.id).run();
      const sessionToken = await createSession(env.DB, existing.id, request);
      const profile = await buildAuthUserProfile(env.DB, existing);
      return jsonResponse(
        {
          authenticated: true,
          isNewUser: false,
          user: profile,
          message: `Đăng nhập Google thành công! Chào mừng quay trở lại, ${profile.fullName}.`,
        },
        200,
        { 'Set-Cookie': buildSessionCookie(request, sessionToken) }
      );
    }

    // Create new account via Google 1-click sign-up with 7 (or 10) days Pro trial
    const userId = `u_${randomHex(12)}`;
    const { hash, salt } = await hashPassword(randomHex(24));
    const isAdmin = isConfiguredAdminEmail(email, env);
    const role = isAdmin ? 'admin' : 'user';
    const plan = isAdmin ? 'premium' : 'trial';

    let referrerUserId: string | null = null;
    if (!isAdmin && incomingRefCode.length >= 5) {
      try {
        const refRow = await env.DB.prepare('SELECT user_id FROM referral_codes WHERE code = ?')
          .bind(incomingRefCode)
          .first<{ user_id: string }>();
        if (refRow?.user_id) referrerUserId = refRow.user_id;
      } catch {
        // ignore
      }
    }

    const totalTrialDays = referrerUserId ? TRIAL_DAYS + REFERRAL_NEW_USER_BONUS_DAYS : TRIAL_DAYS;
    const planExpiresAt = isAdmin
      ? null
      : new Date(now.getTime() + totalTrialDays * 24 * 60 * 60 * 1000).toISOString();

    await env.DB.prepare(
      `INSERT INTO users (id, email, full_name, password_hash, password_salt, role, plan, plan_expires_at, created_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(userId, email, googleName, hash, salt, role, plan, planExpiresAt, nowIso, nowIso)
      .run();

    if (referrerUserId && referrerUserId !== userId) {
      try {
        await env.DB.prepare(
          `INSERT INTO referrals (id, referrer_user_id, referred_user_id, code, reward_days, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(`ref_${randomHex(8)}`, referrerUserId, userId, incomingRefCode, REFERRAL_INVITER_REWARD_DAYS, nowIso)
          .run();

        const inviter = await env.DB.prepare('SELECT plan, role, plan_expires_at FROM users WHERE id = ?')
          .bind(referrerUserId)
          .first<{ plan: string; role: string; plan_expires_at: string | null }>();
        if (inviter && inviter.role !== 'admin') {
          const baseMs =
            inviter.plan_expires_at && Date.parse(inviter.plan_expires_at) > Date.now()
              ? Date.parse(inviter.plan_expires_at)
              : Date.now();
          const newExp = new Date(baseMs + REFERRAL_INVITER_REWARD_DAYS * 24 * 60 * 60 * 1000).toISOString();
          const nextPlan = inviter.plan === 'free' ? 'pro' : inviter.plan;
          await env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE id = ?')
            .bind(nextPlan, newExp, referrerUserId)
            .run();
        }
      } catch {
        // non-blocking
      }
    }

    // Fire welcome email non-blockingly if Resend is configured
    try {
      await sendWelcomeTrialEmail(env, { to: email, fullName: googleName, trialDays: totalTrialDays });
    } catch {
      // non-blocking
    }

    const sessionToken = await createSession(env.DB, userId, request);
    const profile = await buildAuthUserProfile(env.DB, {
      id: userId,
      email,
      full_name: googleName,
      role,
      plan,
      plan_expires_at: planExpiresAt,
    });

    return jsonResponse(
      {
        authenticated: true,
        isNewUser: true,
        user: profile,
        message: isAdmin
          ? 'Đăng nhập Quản trị viên (Admin) bằng Google thành công!'
          : `Đăng ký Google thành công! Bạn được tặng ngay ${totalTrialDays} ngày Dùng thử Pro miễn phí (0đ).`,
      },
      201,
      { 'Set-Cookie': buildSessionCookie(request, sessionToken) }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi đăng nhập Google';
    return jsonResponse({ error: `Không thể đăng nhập Google: ${msg}` }, 500);
  }
};
