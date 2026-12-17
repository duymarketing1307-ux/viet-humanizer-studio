import { PLAN_CATALOG, type BillingCycle } from '../../../src/engine/plans';
import { getAuthenticatedUser, jsonResponse, randomHex, type SaasEnv } from '../../_lib/saas';

interface UpgradeBody {
  requestedPlan?: 'pro' | 'premium';
  billingCycle?: BillingCycle;
  note?: string;
}

interface OrderRow {
  id: string;
  order_code: string;
  requested_plan: string;
  billing_cycle: string;
  amount_vnd: number;
  note: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

export const onRequestGet: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'D1 Database chưa sẵn sàng.' }, 503);
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ error: 'Vui lòng đăng nhập để xem lịch sử nâng cấp.', code: 'AUTH_REQUIRED' }, 401);

  const rows = await env.DB.prepare(
    `SELECT id, order_code, requested_plan, billing_cycle, amount_vnd, note, status, created_at, resolved_at
     FROM upgrade_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 15`
  )
    .bind(user.id)
    .all<OrderRow>();

  return jsonResponse({ orders: rows.results || [] }, 200);
};

export const onRequestPost: PagesFunction<SaasEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'D1 Database chưa sẵn sàng.' }, 503);
  const user = await getAuthenticatedUser(request, env);
  if (!user) {
    return jsonResponse(
      { error: 'Vui lòng đăng nhập hoặc đăng ký tài khoản trước khi gửi yêu cầu nâng cấp gói.', code: 'AUTH_REQUIRED' },
      401
    );
  }

  let body: UpgradeBody;
  try {
    body = (await request.json()) as UpgradeBody;
  } catch {
    return jsonResponse({ error: 'Payload JSON không hợp lệ.' }, 400);
  }

  const requestedPlan = body.requestedPlan === 'premium' ? 'premium' : body.requestedPlan === 'pro' ? 'pro' : null;
  if (!requestedPlan) {
    return jsonResponse({ error: 'Gói nâng cấp phải là Pro hoặc Premium.' }, 400);
  }
  const billingCycle: BillingCycle = body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const planDef = PLAN_CATALOG[requestedPlan];
  const amountVnd = billingCycle === 'yearly' ? planDef.yearlyTotalVnd : planDef.monthlyPriceVnd;
  const note = (body.note || '').trim().slice(0, 240);

  const id = `ord_${randomHex(10)}`;
  const orderCode = `VH-${randomHex(3).toUpperCase()}`;
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO upgrade_requests (id, order_code, user_id, requested_plan, billing_cycle, amount_vnd, note, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
  )
    .bind(id, orderCode, user.id, requestedPlan, billingCycle, amountVnd, note, nowIso)
    .run();

  return jsonResponse(
    {
      order: {
        id,
        orderCode,
        requestedPlan,
        planName: planDef.name,
        billingCycle,
        amountVnd,
        status: 'pending',
        createdAt: nowIso,
      },
      message: `Đã tạo mã đơn nâng cấp ${orderCode}. Sau khi chuyển khoản ghi đúng nội dung "${orderCode}", Admin sẽ kích hoạt gói ngay lập tức trên hệ thống!`,
    },
    201
  );
};
