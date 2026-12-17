import { PLAN_CATALOG, type BillingCycle } from '../../../src/engine/plans';
import {
  buildVietQrUrls,
  loadBankPaymentConfig,
  type PaymentEnv,
} from '../../_lib/payment';
import { getAuthenticatedUser, jsonResponse, randomHex } from '../../_lib/saas';

interface UpgradeBody {
  requestedPlan?: 'pro' | 'premium' | 'agency';
  billingCycle?: BillingCycle;
  note?: string;
}

interface OrderRow {
  id: string;
  order_code: string;
  requested_plan: string;
  billing_cycle: string;
  amount_vnd: number;
  paid_amount_vnd: number;
  note: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

export const onRequestGet: PagesFunction<PaymentEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'Database chưa sẵn sàng.' }, 503);
  const user = await getAuthenticatedUser(request, env);
  if (!user) return jsonResponse({ error: 'Vui lòng đăng nhập để xem lịch sử nâng cấp.', code: 'AUTH_REQUIRED' }, 401);

  const rows = await env.DB.prepare(
    `SELECT id, order_code, requested_plan, billing_cycle, amount_vnd, paid_amount_vnd, note, status, created_at, resolved_at
     FROM upgrade_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 15`
  )
    .bind(user.id)
    .all<OrderRow>();

  return jsonResponse({ orders: rows.results || [] }, 200);
};

export const onRequestPost: PagesFunction<PaymentEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'Database chưa sẵn sàng.' }, 503);
  const user = await getAuthenticatedUser(request, env);
  if (!user) {
    return jsonResponse(
      { error: 'Vui lòng đăng nhập hoặc đăng ký tài khoản trước khi nâng cấp gói.', code: 'AUTH_REQUIRED' },
      401
    );
  }

  let body: UpgradeBody;
  try {
    body = (await request.json()) as UpgradeBody;
  } catch {
    return jsonResponse({ error: 'Payload JSON không hợp lệ.' }, 400);
  }

  const requestedPlan =
    body.requestedPlan === 'agency'
      ? 'agency'
      : body.requestedPlan === 'premium'
        ? 'premium'
        : body.requestedPlan === 'pro'
          ? 'pro'
          : null;
  if (!requestedPlan) {
    return jsonResponse({ error: 'Gói nâng cấp phải là Pro, Premium hoặc Agency.' }, 400);
  }
  const billingCycle: BillingCycle = body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const planDef = PLAN_CATALOG[requestedPlan];
  const amountVnd = billingCycle === 'yearly' ? planDef.yearlyTotalVnd : planDef.monthlyPriceVnd;
  const note = (body.note || '').trim().slice(0, 240);

  const id = `ord_${randomHex(10)}`;
  // Dashless 8-char code (e.g. VH7A9C2F) so Vietnamese bank apps never strip hyphens
  const orderCode = `VH${randomHex(3).toUpperCase()}`;
  const nowIso = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO upgrade_requests (id, order_code, user_id, requested_plan, billing_cycle, amount_vnd, paid_amount_vnd, note, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'pending', ?)`
  )
    .bind(id, orderCode, user.id, requestedPlan, billingCycle, amountVnd, note, nowIso)
    .run();

  const bankCfg = await loadBankPaymentConfig(env);
  const qr = bankCfg.configured
    ? buildVietQrUrls({
        bankCode: bankCfg.bankCode,
        bankShortCode: bankCfg.bankShortCode,
        accountNumber: bankCfg.accountNumber,
        accountName: bankCfg.accountName,
        amountVnd,
        orderCode,
      })
    : { qrUrl: '', fallbackQrUrl: '' };

  return jsonResponse(
    {
      order: {
        id,
        orderCode,
        requestedPlan,
        planName: planDef.name,
        billingCycle,
        amountVnd,
        paidAmountVnd: 0,
        status: 'pending',
        createdAt: nowIso,
      },
      payment: {
        configured: bankCfg.configured,
        autoApproveActive: bankCfg.configured && bankCfg.webhookConfigured,
        bankCode: bankCfg.bankCode,
        bankLabel: bankCfg.bankLabel,
        accountNumber: bankCfg.accountNumber,
        accountName: bankCfg.accountName,
        qrUrl: qr.qrUrl,
        fallbackQrUrl: qr.fallbackQrUrl,
      },
      message: bankCfg.configured
        ? `Quét mã VietQR hoặc chuyển khoản với đúng nội dung "${orderCode}" — hệ thống sẽ tự động kích hoạt gói trong 5–15 giây!`
        : `Đã tạo mã đơn ${orderCode}. Vui lòng cấu hình tài khoản ngân hàng nhận tiền trong bảng Quản trị Admin để bật mã QR tự động.`,
    },
    201
  );
};
