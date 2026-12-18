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

interface RegisterBody {
  email?: string;
  password?: string;
  fullName?: string;
  referralCode?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TRIAL_DAYS = 7;
const REFERRAL_NEW_USER_BONUS_DAYS = 3;
const REFERRAL_INVITER_REWARD_DAYS = 7;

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

    const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  const fullName = (body.fullName || '').trim().slice(0, 80);
  const incomingRefCode = (body.referralCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);

  if (!EMAIL_RE.test(email) || email.length > 160) {
    return jsonResponse({ error: 'Địa chỉ email không đúng định dạng.' }, 400);
  }
  if (password.length < 6 || password.length > 128) {
    return jsonResponse({ error: 'Mật khẩu cần từ 6 đến 128 ký tự.' }, 400);
  }

  try {
    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
    if (existing) {
      return jsonResponse(
        { error: 'Email này đã được đăng ký trước đó. Vui lòng chuyển sang tab Đăng nhập.' },
        409
      );
    }

    const userId = `u_${randomHex(12)}`;
    const { hash, salt } = await hashPassword(password);
    const now = new Date();
    const nowIso = now.toISOString();
    const isAdmin = isConfiguredAdminEmail(email, env);
    const role = isAdmin ? 'admin' : 'user';
    const plan = isAdmin ? 'premium' : 'trial';

    // Check valid referrer code (if any) before creating user
    let referrerUserId: string | null = null;
    if (!isAdmin && incomingRefCode.length >= 5) {
      try {
        const refRow = await env.DB.prepare('SELECT user_id FROM referral_codes WHERE code = ?')
          .bind(incomingRefCode)
          .first<{ user_id: string }>();
        if (refRow?.user_id) {
          referrerUserId = refRow.user_id;
        }
      } catch {
        // Ignore if referral tables not yet migrated
      }
    }

    const totalTrialDays = referrerUserId ? TRIAL_DAYS + REFERRAL_NEW_USER_BONUS_DAYS : TRIAL_DAYS;
    const planExpiresAt = isAdmin
      ? null
      : new Date(now.getTime() + totalTrialDays * 24 * 60 * 60 * 1000).toISOString();

    const displayName = fullName || email.split('@')[0];

    await env.DB.prepare(
      `INSERT INTO users (id, email, full_name, password_hash, password_salt, role, plan, plan_expires_at, created_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(userId, email, displayName, hash, salt, role, plan, planExpiresAt, nowIso, nowIso)
      .run();

    // Grant automatic +7 days Pro/plan stack reward to the inviter
    if (referrerUserId && referrerUserId !== userId) {
      try {
        const refId = `ref_${randomHex(8)}`;
        await env.DB.prepare(
          `INSERT INTO referrals (id, referrer_user_id, referred_user_id, code, reward_days, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
          .bind(refId, referrerUserId, userId, incomingRefCode, REFERRAL_INVITER_REWARD_DAYS, nowIso)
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
        // Non-blocking referral credit error
      }
    }

    try {
      await sendWelcomeTrialEmail(env, { to: email, fullName: displayName, trialDays: totalTrialDays });
    } catch {
      // non-blocking email
    }

    const sessionToken = await createSession(env.DB, userId, request);
    const profile = await buildAuthUserProfile(env.DB, {
      id: userId,
      email,
      full_name: displayName,
      role,
      plan,
      plan_expires_at: planExpiresAt,
    });

    return jsonResponse(
      {
        authenticated: true,
        user: profile,
        message: isAdmin
          ? 'Đã tạo tài khoản Quản trị viên (Admin — Không giới hạn).'
          : referrerUserId
            ? `Đăng ký thành công qua mã giới thiệu! Bạn được tặng ${totalTrialDays} ngày Dùng thử Pro miễn phí (7 ngày + 3 ngày quà mời)!`
            : 'Đăng ký thành công! Bạn đã được tặng ngay gói Dùng thử Pro 7 ngày miễn phí (0đ).',
      },
      201,
      { 'Set-Cookie': buildSessionCookie(request, sessionToken) }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi đăng ký tài khoản';
    return jsonResponse({ error: `Không thể đăng ký: ${msg}` }, 500);
  }
};
