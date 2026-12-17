import {
  buildAuthUserProfile,
  buildSessionCookie,
  createSession,
  isConfiguredAdminEmail,
  jsonResponse,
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

  const email = (body.email || '').trim().toLowerCase();
  const password = body.password || '';
  if (!email || !password) {
    return jsonResponse({ error: 'Vui lòng nhập đầy đủ Email và Mật khẩu.' }, 400);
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

    let role = row.role;
    let plan = row.plan;
    let planExpiresAt = row.plan_expires_at;
    const nowIso = new Date().toISOString();

    // Auto-sync admin privilege if configured via ADMIN_EMAILS or default owner email
    if (role !== 'admin' && isConfiguredAdminEmail(row.email, env)) {
      role = 'admin';
      plan = 'premium';
      planExpiresAt = null;
      await env.DB.prepare("UPDATE users SET role = 'admin', plan = 'premium', plan_expires_at = NULL, last_login_at = ? WHERE id = ?")
        .bind(nowIso, row.id)
        .run();
    } else {
      await env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(nowIso, row.id).run();
    }

    const sessionToken = await createSession(env.DB, row.id, request);
    const profile = await buildAuthUserProfile(env.DB, {
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      role,
      plan,
      plan_expires_at: planExpiresAt,
    });

    return jsonResponse(
      { authenticated: true, user: profile },
      200,
      { 'Set-Cookie': buildSessionCookie(request, sessionToken) }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi máy chủ khi đăng nhập';
    return jsonResponse({ error: `Không thể đăng nhập: ${msg}` }, 500);
  }
};
