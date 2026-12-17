import type { PlanId } from '../../../src/engine/plans';
import { getAuthenticatedUser, getMonthKey, jsonResponse, type SaasEnv } from '../../_lib/saas';

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  plan: string;
  plan_expires_at: string | null;
  created_at: string;
  last_login_at: string;
  humanize_runs: number | null;
  plagiarism_web_runs: number | null;
  serp_runs: number | null;
  words_processed: number | null;
}

interface AdminOrderRow {
  id: string;
  order_code: string;
  user_id: string;
  email: string;
  full_name: string;
  requested_plan: string;
  billing_cycle: string;
  amount_vnd: number;
  note: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

interface AdminActionBody {
  action?: 'set_plan' | 'resolve_order';
  userId?: string;
  plan?: PlanId;
  durationDays?: number;
  orderId?: string;
  approve?: boolean;
}

export const onRequestGet: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'D1 Database chưa sẵn sàng.' }, 503);
  const caller = await getAuthenticatedUser(request, env);
  if (!caller) return jsonResponse({ error: 'Chưa đăng nhập.', code: 'AUTH_REQUIRED' }, 401);
  if (caller.role !== 'admin') return jsonResponse({ error: 'Chỉ Quản trị viên (Admin) mới có quyền truy cập.' }, 403);

  const monthKey = getMonthKey();
  const [usersRes, ordersRes] = await Promise.all([
    env.DB.prepare(
      `SELECT u.id, u.email, u.full_name, u.role, u.plan, u.plan_expires_at, u.created_at, u.last_login_at,
              m.humanize_runs, m.plagiarism_web_runs, m.serp_runs, m.words_processed
       FROM users u
       LEFT JOIN usage_monthly m ON m.user_id = u.id AND m.month_key = ?
       ORDER BY u.created_at DESC
       LIMIT 200`
    )
      .bind(monthKey)
      .all<AdminUserRow>(),
    env.DB.prepare(
      `SELECT r.id, r.order_code, r.user_id, u.email, u.full_name, r.requested_plan, r.billing_cycle,
              r.amount_vnd, r.note, r.status, r.created_at, r.resolved_at
       FROM upgrade_requests r
       INNER JOIN users u ON u.id = r.user_id
       ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.created_at DESC
       LIMIT 100`
    ).all<AdminOrderRow>(),
  ]);

  const users = (usersRes.results || []).map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    role: u.role,
    plan: u.plan,
    planExpiresAt: u.plan_expires_at,
    createdAt: u.created_at,
    lastLoginAt: u.last_login_at,
    usage: {
      humanizeRuns: u.humanize_runs ?? 0,
      plagiarismWebRuns: u.plagiarism_web_runs ?? 0,
      serpRuns: u.serp_runs ?? 0,
      wordsProcessed: u.words_processed ?? 0,
    },
  }));

  const orders = (ordersRes.results || []).map((o) => ({
    id: o.id,
    orderCode: o.order_code,
    userId: o.user_id,
    email: o.email,
    fullName: o.full_name,
    requestedPlan: o.requested_plan,
    billingCycle: o.billing_cycle,
    amountVnd: o.amount_vnd,
    note: o.note,
    status: o.status,
    createdAt: o.created_at,
    resolvedAt: o.resolved_at,
  }));

  const summary = {
    monthKey,
    totalUsers: users.length,
    trialUsers: users.filter((u) => u.plan === 'trial').length,
    paidUsers: users.filter((u) => u.plan === 'pro' || u.plan === 'premium').length,
    pendingOrders: orders.filter((o) => o.status === 'pending').length,
    totalHumanizeMonth: users.reduce((s, u) => s + u.usage.humanizeRuns, 0),
    totalPlagiarismWebMonth: users.reduce((s, u) => s + u.usage.plagiarismWebRuns, 0),
    totalSerpMonth: users.reduce((s, u) => s + u.usage.serpRuns, 0),
  };

  return jsonResponse({ summary, users, orders }, 200);
};

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'D1 Database chưa sẵn sàng.' }, 503);
  const caller = await getAuthenticatedUser(request, env);
  if (!caller) return jsonResponse({ error: 'Chưa đăng nhập.', code: 'AUTH_REQUIRED' }, 401);
  if (caller.role !== 'admin') return jsonResponse({ error: 'Chỉ Quản trị viên (Admin) mới có quyền thao tác.' }, 403);

  let body: AdminActionBody;
  try {
    body = (await request.json()) as AdminActionBody;
  } catch {
    return jsonResponse({ error: 'Payload JSON không hợp lệ.' }, 400);
  }

  if (body.action === 'set_plan') {
    const userId = (body.userId || '').trim();
    const plan = body.plan;
    if (!userId || !plan || !['free', 'trial', 'pro', 'premium'].includes(plan)) {
      return jsonResponse({ error: 'Thiếu userId hoặc gói plan hợp lệ (free/trial/pro/premium).' }, 400);
    }
    const defaultDays = plan === 'trial' ? 7 : plan === 'free' ? 0 : 30;
    const days = typeof body.durationDays === 'number' ? Math.max(0, Math.min(3650, body.durationDays)) : defaultDays;
    const expiresAt =
      plan === 'free' || days === 0
        ? null
        : new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    await env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE id = ?')
      .bind(plan, expiresAt, userId)
      .run();

    return jsonResponse({ ok: true, userId, plan, planExpiresAt: expiresAt }, 200);
  }

  if (body.action === 'resolve_order') {
    const orderId = (body.orderId || '').trim();
    const approve = Boolean(body.approve);
    if (!orderId) return jsonResponse({ error: 'Thiếu orderId.' }, 400);

    const order = await env.DB.prepare(
      'SELECT id, user_id, requested_plan, billing_cycle, status FROM upgrade_requests WHERE id = ?'
    )
      .bind(orderId)
      .first<{ id: string; user_id: string; requested_plan: string; billing_cycle: string; status: string }>();

    if (!order) return jsonResponse({ error: 'Không tìm thấy đơn nâng cấp.' }, 404);
    if (order.status !== 'pending') {
      return jsonResponse({ error: `Đơn này đã được xử lý trước đó (${order.status}).` }, 409);
    }

    const nowIso = new Date().toISOString();
    const nextStatus = approve ? 'approved' : 'rejected';

    await env.DB.prepare('UPDATE upgrade_requests SET status = ?, resolved_at = ? WHERE id = ?')
      .bind(nextStatus, nowIso, orderId)
      .run();

    if (approve) {
      const days = order.billing_cycle === 'yearly' ? 365 : 30;
      const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      await env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE id = ?')
        .bind(order.requested_plan, expiresAt, order.user_id)
        .run();
    }

    return jsonResponse({ ok: true, orderId, status: nextStatus }, 200);
  }

  return jsonResponse({ error: 'Action không hợp lệ.' }, 400);
};
