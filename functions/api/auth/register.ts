import {
  buildAuthUserProfile,
  buildSessionCookie,
  createSession,
  hashPassword,
  isConfiguredAdminEmail,
  jsonResponse,
  randomHex,
  type SaasEnv,
} from '../../_lib/saas';

interface RegisterBody {
  email?: string;
  password?: string;
  fullName?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TRIAL_DAYS = 7;

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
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
    const planExpiresAt = isAdmin
      ? null
      : new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString();

    const displayName = fullName || email.split('@')[0];

    await env.DB.prepare(
      `INSERT INTO users (id, email, full_name, password_hash, password_salt, role, plan, plan_expires_at, created_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(userId, email, displayName, hash, salt, role, plan, planExpiresAt, nowIso, nowIso)
      .run();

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
