import { clientIp, withinRateLimit } from '../../_lib/security';
import {
  buildAuthUserProfile,
  buildSessionCookie,
  createSession,
  jsonResponse,
  rateLimitedResponse,
  syncAdminRole,
  verifyPassword,
  type SaasEnv,
} from '../../_lib/saas';

interface LoginBody {
  email?: string;
  password?: string;
}

interface DbAuthRow {
  id: string;
  email: string;
  full_name: string;
  password_hash: string;
  password_salt: string;
  role: string;
  plan: string;
  plan_expires_at: string | null;
}

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ error: 'Hệ thống tài khoản (D1 Database) chưa được gắn kết trên server.' }, 503);
  }

  let body: LoginBody;
  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return jsonResponse({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
  }

  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password || email.length > 160 || password.length > 128) {
    return jsonResponse({ error: 'Vui lòng nhập đầy đủ Email và Mật khẩu.' }, 400);
  }

  const ip = clientIp(request);
  // The per-email limit is counted per network too, so a stranger cannot lock the owner out.
  const allowed = await withinRateLimit(env.DB, [
    { scope: 'login-ip', id: ip, limit: 40, windowSeconds: 900 },
    { scope: 'login-email-ip', id: `${email}|${ip}`, limit: 10, windowSeconds: 900 },
  ]);
  if (!allowed) {
    return rateLimitedResponse('Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi 15 phút hoặc đăng nhập bằng Google.');
  }

  try {
    const row = await env.DB.prepare(
      'SELECT id, email, full_name, password_hash, password_salt, role, plan, plan_expires_at FROM users WHERE email = ?'
    )
      .bind(email)
      .first<DbAuthRow>();

    if (!row) {
      return jsonResponse({ error: 'Email hoặc mật khẩu không chính xác.' }, 401);
    }

    const valid = await verifyPassword(password, row.password_hash, row.password_salt);
    if (!valid) {
      return jsonResponse({ error: 'Email hoặc mật khẩu không chính xác.' }, 401);
    }

    await env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?')
      .bind(new Date().toISOString(), row.id)
      .run();
    const account = await syncAdminRole(env.DB, row, env);

    const sessionToken = await createSession(env.DB, row.id, request);
    const profile = await buildAuthUserProfile(env.DB, account, env);

    return jsonResponse(
      { authenticated: true, user: profile },
      200,
      { 'Set-Cookie': buildSessionCookie(request, sessionToken) }
    );
  } catch (err) {
    console.error('login failed', err instanceof Error ? err.message : err);
    return jsonResponse({ error: 'Không thể đăng nhập lúc này. Vui lòng thử lại sau ít phút.' }, 500);
  }
};
