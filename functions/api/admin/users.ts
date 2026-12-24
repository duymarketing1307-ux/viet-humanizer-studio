import type { PlanId } from '../../../src/engine/plans';
import { loadEmailConfig, sendExpiryReminderEmail, type EmailEnv } from '../../_lib/email';
import { loadBankPaymentConfig, saveBankPaymentConfig, type PaymentEnv } from '../../_lib/payment';
import { effectiveRole, getAuthenticatedUser, getMonthKey, jsonResponse } from '../../_lib/saas';
import { logAdminAction } from '../../_lib/security';

type AdminEnv = PaymentEnv & EmailEnv & { GOOGLE_CLIENT_ID?: string };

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
  paid_amount_vnd: number;
  sepay_tx_id: string;
  note: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
}

interface PaymentTxRow {
  sepay_tx_id: string;
  order_code: string;
  gateway: string;
  account_number: string;
  transfer_amount: number;
  transfer_type: string;
  reference_code: string;
  content: string;
  transaction_date: string;
  match_status: string;
  created_at: string;
}

interface AdminActionBody {
  action?: 'set_plan' | 'resolve_order' | 'save_payment_config' | 'save_growth_config' | 'send_expiry_reminders';
  userId?: string;
  plan?: PlanId;
  durationDays?: number;
  orderId?: string;
  approve?: boolean;
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
  webhookKey?: string;
  zaloUrl?: string;
  ga4Id?: string;
  clarityId?: string;
  googleClientId?: string;
  resendApiKey?: string;
  emailFrom?: string;
}

export const onRequestGet: PagesFunction<AdminEnv> = async ({ request, env }) => {
  if (!env.DB) return jsonResponse({ error: 'D1 Database chưa sẵn sàng.' }, 503);
  const caller = await getAuthenticatedUser(request, env);
  if (!caller) return jsonResponse({ error: 'Chưa đăng nhập.', code: 'AUTH_REQUIRED' }, 401);
  if (caller.role !== 'admin') return jsonResponse({ error: 'Chỉ Quản trị viên (Admin) mới có quyền truy cập.' }, 403);

  const monthKey = getMonthKey();
  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const [usersRes, ordersRes, txRes, bankCfg, growthRowsRes, funnelRowsRes, utmRowsRes, auditRes] = await Promise.all([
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
              r.amount_vnd, r.paid_amount_vnd, r.sepay_tx_id, r.note, r.status, r.created_at, r.resolved_at
       FROM upgrade_requests r
       INNER JOIN users u ON u.id = r.user_id
       ORDER BY CASE WHEN r.status IN ('pending', 'underpaid') THEN 0 ELSE 1 END, r.created_at DESC
       LIMIT 100`
    ).all<AdminOrderRow>(),
    env.DB.prepare(
      `SELECT sepay_tx_id, order_code, gateway, account_number, transfer_amount, transfer_type,
              reference_code, content, transaction_date, match_status, created_at
       FROM payment_transactions
       ORDER BY created_at DESC
       LIMIT 20`
    )
      .all<PaymentTxRow>()
      .catch(() => ({ results: [] as PaymentTxRow[] })),
    loadBankPaymentConfig(env),
    env.DB.prepare(
      "SELECT key, value FROM app_settings WHERE key IN ('growth_zalo_url', 'growth_ga4_id', 'growth_clarity_id', 'growth_google_client_id', 'growth_resend_api_key', 'growth_email_from')"
    )
      .all<{ key: string; value: string }>()
      .catch(() => ({ results: [] as Array<{ key: string; value: string }> })),
    env.DB.prepare(
      `SELECT event_name, COUNT(*) AS cnt
       FROM funnel_events
       WHERE created_at >= ?
       GROUP BY event_name`
    )
      .bind(sevenDaysAgoIso)
      .all<{ event_name: string; cnt: number }>()
      .catch(() => ({ results: [] as Array<{ event_name: string; cnt: number }> })),
    env.DB.prepare(
      `SELECT CASE WHEN TRIM(utm_source) != '' THEN utm_source ELSE 'direct/organic' END AS src, COUNT(*) AS cnt
       FROM funnel_events
       WHERE event_name = 'page_view' AND created_at >= ?
       GROUP BY src
       ORDER BY cnt DESC
       LIMIT 6`
    )
      .bind(sevenDaysAgoIso)
      .all<{ src: string; cnt: number }>()
      .catch(() => ({ results: [] as Array<{ src: string; cnt: number }> })),
    env.DB.prepare(
      'SELECT id, action, target, detail, created_at FROM admin_audit_log ORDER BY created_at DESC LIMIT 20'
    )
      .all<{ id: string; action: string; target: string; detail: string; created_at: string }>()
      .catch(() => ({
        results: [] as Array<{ id: string; action: string; target: string; detail: string; created_at: string }>,
      })),
  ]);

  const users = (usersRes.results || []).map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    role: effectiveRole(u, env),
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
    paidAmountVnd: o.paid_amount_vnd ?? 0,
    sepayTxId: o.sepay_tx_id || '',
    note: o.note,
    status: o.status,
    createdAt: o.created_at,
    resolvedAt: o.resolved_at,
  }));

  const recentTransactions = (txRes.results || []).map((t) => ({
    sepayTxId: t.sepay_tx_id,
    orderCode: t.order_code,
    gateway: t.gateway,
    accountNumber: t.account_number,
    transferAmount: t.transfer_amount,
    transferType: t.transfer_type,
    referenceCode: t.reference_code,
    content: t.content,
    transactionDate: t.transaction_date,
    matchStatus: t.match_status,
    createdAt: t.created_at,
  }));

  const summary = {
    monthKey,
    totalUsers: users.length,
    trialUsers: users.filter((u) => u.plan === 'trial').length,
    paidUsers: users.filter((u) => u.plan === 'pro' || u.plan === 'premium' || u.plan === 'agency').length,
    pendingOrders: orders.filter((o) => o.status === 'pending' || o.status === 'underpaid').length,
    totalHumanizeMonth: users.reduce((s, u) => s + u.usage.humanizeRuns, 0),
    totalPlagiarismWebMonth: users.reduce((s, u) => s + u.usage.plagiarismWebRuns, 0),
    totalSerpMonth: users.reduce((s, u) => s + u.usage.serpRuns, 0),
  };

  const origin = new URL(request.url).origin;
  const growthConfig = {
    zaloUrl: 'https://zalo.me/0919113630',
    ga4Id: '',
    clarityId: '',
    googleClientId: (env.GOOGLE_CLIENT_ID || '').trim(),
    emailFrom: (env.EMAIL_FROM || 'Viet Humanizer <hello@viethumanizer.io.vn>').trim(),
    resendConfigured: Boolean(env.RESEND_API_KEY && env.RESEND_API_KEY.trim().length >= 10),
  };
  for (const row of growthRowsRes.results || []) {
    const val = (row.value || '').trim();
    if (row.key === 'growth_zalo_url' && val) growthConfig.zaloUrl = val;
    if (row.key === 'growth_ga4_id') growthConfig.ga4Id = val;
    if (row.key === 'growth_clarity_id') growthConfig.clarityId = val;
    if (row.key === 'growth_google_client_id' && val && !growthConfig.googleClientId) {
      growthConfig.googleClientId = val;
    }
    if (row.key === 'growth_email_from' && val) growthConfig.emailFrom = val;
    if (row.key === 'growth_resend_api_key' && val.length >= 10) growthConfig.resendConfigured = true;
  }
  const nowMs = Date.now();
  const expiringSoonCount = users.filter((u) => {
    if (u.role === 'admin' || !u.planExpiresAt || u.plan === 'free') return false;
    const expMs = Date.parse(u.planExpiresAt);
    return Number.isFinite(expMs) && expMs > nowMs && expMs - nowMs <= 48 * 60 * 60 * 1000;
  }).length;
  const funnelCounts: Record<string, number> = {};
  for (const row of funnelRowsRes.results || []) {
    funnelCounts[row.event_name] = Number(row.cnt) || 0;
  }
  const funnel7d = {
    pageViews: funnelCounts.page_view || 0,
    audits: funnelCounts.run_audit || 0,
    humanizes: funnelCounts.run_humanize || 0,
    registrations: funnelCounts.register_trial || 0,
    pricingViews: funnelCounts.open_pricing || 0,
    qrOrders: funnelCounts.create_qr_order || 0,
    paymentsApproved: funnelCounts.payment_approved || 0,
    supportClicks: funnelCounts.click_support || 0,
    expiringSoonCount,
    topSources: (utmRowsRes.results || []).map((r) => ({ source: r.src, count: Number(r.cnt) || 0 })),
  };

  return jsonResponse(
    {
      summary,
      users,
      orders,
      recentTransactions,
      auditLog: (auditRes.results || []).map((a) => ({
        id: a.id,
        action: a.action,
        target: a.target,
        detail: a.detail,
        createdAt: a.created_at,
      })),
      growthConfig,
      funnel7d,
      paymentConfig: {
        bankCode: bankCfg.bankCode,
        accountNumber: bankCfg.accountNumber,
        accountName: bankCfg.accountName,
        // The full key never leaves the server. Four characters are enough to compare.
        webhookKeyHint: bankCfg.webhookConfigured ? bankCfg.webhookKey.slice(-4) : '',
        webhookConfigured: bankCfg.webhookConfigured,
        configured: bankCfg.configured,
        webhookUrl: `${origin}/api/billing/webhook`,
        envSecretOverride: Boolean(env.SEPAY_WEBHOOK_API_KEY && env.SEPAY_WEBHOOK_API_KEY.trim().length > 0),
      },
    },
    200
  );
};

export const onRequestPost: PagesFunction<AdminEnv> = async ({ request, env }) => {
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

  if (body.action === 'send_expiry_reminders') {
    const emailCfg = await loadEmailConfig(env);
    if (!emailCfg.configured) {
      return jsonResponse({ error: 'Chưa nhập Resend API Key để gửi email nhắc gia hạn.' }, 400);
    }
    const nowMs = Date.now();
    const res = await env.DB.prepare(
      `SELECT id, email, full_name, plan, plan_expires_at
       FROM users
       WHERE role != 'admin' AND plan IN ('trial', 'pro', 'premium', 'agency') AND plan_expires_at IS NOT NULL`
    ).all<{ id: string; email: string; full_name: string; plan: string; plan_expires_at: string }>();

    let sentCount = 0;
    let failedCount = 0;
    for (const u of res.results || []) {
      const expMs = Date.parse(u.plan_expires_at);
      if (!Number.isFinite(expMs) || expMs <= nowMs || expMs - nowMs > 48 * 60 * 60 * 1000) continue;
      const hoursLeft = Math.max(1, Math.round((expMs - nowMs) / (60 * 60 * 1000)));
      const out = await sendExpiryReminderEmail(env, {
        to: u.email,
        fullName: u.full_name,
        plan: u.plan,
        hoursLeft,
      });
      if (out.sent) sentCount++;
      else failedCount++;
    }
    return jsonResponse(
      {
        ok: true,
        sentCount,
        failedCount,
        message:
          sentCount > 0
            ? `Đã gửi ${sentCount} email nhắc gia hạn / sắp hết dùng thử thành công${failedCount > 0 ? ` (${failedCount} lỗi)` : ''}!`
            : 'Hiện chưa có tài khoản nào còn dưới 48 giờ hết hạn.',
      },
      200
    );
  }

  if (body.action === 'save_growth_config') {
    const rawZalo = String(body.zaloUrl || '').trim();
    const rawGa4 = String(body.ga4Id || '').trim().toUpperCase();
    const rawClarity = String(body.clarityId || '').trim();
    const rawGoogleClientId = String(body.googleClientId || '').trim();
    const rawResendKey = typeof body.resendApiKey === 'string' ? body.resendApiKey.trim() : undefined;
    const rawEmailFrom = String(body.emailFrom || '').trim();

    if (rawZalo && !/^https:\/\/(zalo\.me|chat\.zalo\.me|m\.me|t\.me)\//i.test(rawZalo)) {
      return jsonResponse(
        { error: 'Link hỗ trợ cần bắt đầu bằng https://zalo.me/, https://m.me/ hoặc https://t.me/.' },
        400
      );
    }
    if (rawGa4 && !/^G-[A-Z0-9]{6,16}$/.test(rawGa4)) {
      return jsonResponse({ error: 'Mã Google Analytics 4 cần có dạng G-XXXXXXXXXX.' }, 400);
    }
    if (rawClarity && !/^[a-zA-Z0-9]{6,20}$/.test(rawClarity)) {
      return jsonResponse({ error: 'Microsoft Clarity Project ID chỉ gồm 6–20 ký tự chữ/số.' }, 400);
    }
    if (rawGoogleClientId && !/\.apps\.googleusercontent\.com$/i.test(rawGoogleClientId)) {
      return jsonResponse({ error: 'Google OAuth Client ID cần kết thúc bằng .apps.googleusercontent.com' }, 400);
    }

    const nowIso = new Date().toISOString();
    const pairs: Array<[string, string]> = [
      ['growth_zalo_url', rawZalo || 'https://zalo.me/0919113630'],
      ['growth_ga4_id', rawGa4],
      ['growth_clarity_id', rawClarity],
      ['growth_google_client_id', rawGoogleClientId],
      ['growth_email_from', rawEmailFrom || 'Viet Humanizer <hello@viethumanizer.io.vn>'],
    ];
    if (rawResendKey !== undefined && rawResendKey.length > 0) {
      pairs.push(['growth_resend_api_key', rawResendKey]);
    }
    for (const [k, v] of pairs) {
      await env.DB.prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
        .bind(k, v, nowIso)
        .run();
    }
    await logAdminAction(env, caller.id, 'save_growth_config', '', rawResendKey ? 'Đổi khóa Resend' : '');
    return jsonResponse({ ok: true, message: 'Đã lưu cấu hình Tăng trưởng (Zalo, GA4, Clarity, Google Login & Email)!' }, 200);
  }

  if (body.action === 'save_payment_config') {
    const bankCode = (body.bankCode || 'VPBank').trim();
    const accountNumber = (body.accountNumber || '').replace(/\s+/g, '').trim();
    const accountName = (body.accountName || '').trim().toUpperCase();
    const webhookKey = typeof body.webhookKey === 'string' ? body.webhookKey.trim() : undefined;

    if (accountNumber.length < 5 || accountNumber.length > 32) {
      return jsonResponse({ error: 'Số tài khoản ngân hàng không hợp lệ (5–32 ký tự).' }, 400);
    }
    if (webhookKey !== undefined && webhookKey.length > 0 && webhookKey.length < 8) {
      return jsonResponse({ error: 'SePay Webhook API Key cần tối thiểu 8 ký tự để bảo mật.' }, 400);
    }

    // An empty key means "keep the current one": the page no longer receives it.
    await saveBankPaymentConfig(env.DB, { bankCode, accountNumber, accountName, webhookKey: webhookKey || undefined });
    await logAdminAction(
      env,
      caller.id,
      'save_payment_config',
      bankCode,
      `Tài khoản đuôi ${accountNumber.slice(-4)}${webhookKey ? ', đổi khóa webhook' : ''}`
    );
    return jsonResponse({ ok: true, message: 'Đã lưu cấu hình Thanh toán VietQR & SePay Webhook!' }, 200);
  }

  if (body.action === 'set_plan') {
    const userId = (body.userId || '').trim();
    const plan = body.plan;
    if (!userId || !plan || !['free', 'trial', 'pro', 'premium', 'agency'].includes(plan)) {
      return jsonResponse({ error: 'Thiếu userId hoặc gói plan hợp lệ (free/trial/pro/premium/agency).' }, 400);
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

    await logAdminAction(env, caller.id, 'set_plan', userId, `${plan}, hạn ${expiresAt || 'không'}`);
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
    if (order.status !== 'pending' && order.status !== 'underpaid') {
      return jsonResponse({ error: `Đơn này đã được xử lý trước đó (${order.status}).` }, 409);
    }

    const nowIso = new Date().toISOString();
    const nextStatus = approve ? 'approved' : 'rejected';

    const claimed = await env.DB.prepare(
      `UPDATE upgrade_requests SET status = ?, resolved_at = ?
       WHERE id = ? AND status IN ('pending', 'underpaid') RETURNING id`
    )
      .bind(nextStatus, nowIso, orderId)
      .first();
    if (!claimed) return jsonResponse({ error: 'Đơn này vừa được xử lý ở nơi khác.' }, 409);

    if (approve) {
      const days = order.billing_cycle === 'yearly' ? 365 : 30;
      // Renewing the same plan keeps the days already paid for, as the SePay webhook does.
      const current = await env.DB.prepare('SELECT plan, plan_expires_at FROM users WHERE id = ?')
        .bind(order.user_id)
        .first<{ plan: string; plan_expires_at: string | null }>();
      const currentEnd =
        current?.plan === order.requested_plan && current.plan_expires_at ? Date.parse(current.plan_expires_at) : 0;
      const expiresAt = new Date(
        Math.max(Date.now(), currentEnd || 0) + days * 24 * 60 * 60 * 1000
      ).toISOString();
      await env.DB.prepare('UPDATE users SET plan = ?, plan_expires_at = ? WHERE id = ?')
        .bind(order.requested_plan, expiresAt, order.user_id)
        .run();
    }

    await logAdminAction(env, caller.id, 'resolve_order', orderId, nextStatus);
    return jsonResponse({ ok: true, orderId, status: nextStatus }, 200);
  }

  return jsonResponse({ error: 'Action không hợp lệ.' }, 400);
};
