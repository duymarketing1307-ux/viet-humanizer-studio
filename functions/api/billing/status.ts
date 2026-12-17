import { getAuthenticatedUser, jsonResponse, type SaasEnv } from '../../_lib/saas';

interface OrderStatusRow {
  id: string;
  order_code: string;
  requested_plan: string;
  billing_cycle: string;
  amount_vnd: number;
  paid_amount_vnd: number;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

export const onRequestGet: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'Database unavailable' }, 503);
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ error: 'Chưa đăng nhập.', code: 'AUTH_REQUIRED' }, 401);

  const url = new URL(request.url);
  const orderCode = (url.searchParams.get('orderCode') || '').trim().toUpperCase().replace(/-/g, '');
  if (!orderCode) {
    return jsonResponse({ error: 'Thiếu mã đơn hàng (orderCode).' }, 400);
  }

  const row = await env.DB.prepare(
    `SELECT id, order_code, requested_plan, billing_cycle, amount_vnd, paid_amount_vnd, status, created_at, resolved_at
     FROM upgrade_requests
     WHERE user_id = ? AND REPLACE(UPPER(order_code), '-', '') = ?
     ORDER BY created_at DESC LIMIT 1`
  )
    .bind(user.id, orderCode)
    .first<OrderStatusRow>();

  if (!row) {
    return jsonResponse({ error: 'Không tìm thấy đơn nâng cấp.' }, 404);
  }

  const paid = Number(row.paid_amount_vnd) || 0;
  const remainingVnd = Math.max(0, row.amount_vnd - paid);

  return jsonResponse(
    {
      order: {
        id: row.id,
        orderCode: row.order_code,
        requestedPlan: row.requested_plan,
        billingCycle: row.billing_cycle,
        amountVnd: row.amount_vnd,
        paidAmountVnd: paid,
        remainingVnd,
        status: row.status,
        createdAt: row.created_at,
        resolvedAt: row.resolved_at,
      },
      // Include fresh profile when approved so frontend immediately unlocks Pro/Premium without reload
      user: row.status === 'approved' ? user : undefined,
    },
    200
  );
};
