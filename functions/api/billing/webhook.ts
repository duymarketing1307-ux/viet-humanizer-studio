import { sendPlanActivatedEmail, type EmailEnv } from '../../_lib/email';
import {
  extractOrderCodeFromText,
  loadBankPaymentConfig,
  timingSafeEqualStr,
  type PaymentEnv,
} from '../../_lib/payment';
import { jsonResponse } from '../../_lib/saas';

type WebhookEnv = PaymentEnv & EmailEnv;

interface SePayWebhookBody {
  id?: number | string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  subAccount?: string | null;
  code?: string | null;
  content?: string;
  transferType?: string;
  description?: string;
  transferAmount?: number | string;
  accumulated?: number;
  referenceCode?: string;
}

interface PendingOrderRow {
  id: string;
  order_code: string;
  user_id: string;
  requested_plan: string;
  billing_cycle: string;
  amount_vnd: number;
  paid_amount_vnd: number;
  status: string;
}

interface UserPlanRow {
  id: string;
  plan: string;
  plan_expires_at: string | null;
}

function extractPresentedApiKey(request: Request): string {
  const auth = (request.headers.get('Authorization') || '').trim();
  // Official SePay format: "Authorization: Apikey YOUR_API_KEY"
  const m = auth.match(/^(?:Apikey|Bearer)\s+(.+)$/i);
  if (m) return m[1].trim();
  const alt = (request.headers.get('X-SePay-Api-Key') || request.headers.get('X-Api-Key') || '').trim();
  return alt;
}

export const onRequestPost: PagesFunction<WebhookEnv> = async ({ request, env }) => {
  if (!env.DB) {
    return jsonResponse({ success: false, error: 'Database unavailable' }, 503);
  }

  const cfg = await loadBankPaymentConfig(env);
  if (!cfg.webhookConfigured) {
    return jsonResponse(
      { success: false, error: 'SePay Webhook API Key chưa được cấu hình trong Admin.' },
      503
    );
  }

  const presentedKey = extractPresentedApiKey(request);
  if (!timingSafeEqualStr(presentedKey, cfg.webhookKey)) {
    return jsonResponse({ success: false, error: 'Invalid SePay Webhook Authorization Key' }, 401);
  }

  let body: SePayWebhookBody;
  try {
    body = (await request.json()) as SePayWebhookBody;
  } catch {
    return jsonResponse({ success: false, error: 'Invalid JSON payload' }, 400);
  }

  const txId = String(body.id ?? '').trim() || `ref_${(body.referenceCode || Date.now()).toString()}`;
  const gateway = String(body.gateway || '').slice(0, 80);
  const accountNumber = String(body.accountNumber || '').slice(0, 60);
  const transferType = String(body.transferType || '').toLowerCase();
  const transferAmount = Math.max(0, Math.round(Number(body.transferAmount) || 0));
  const referenceCode = String(body.referenceCode || '').slice(0, 120);
  const transactionDate = String(body.transactionDate || '').slice(0, 60);
  const rawMemo = [body.code, body.content, body.description].filter(Boolean).join(' ').trim();
  const nowIso = new Date().toISOString();

  // 1. Idempotency check: never double-process retried SePay webhook deliveries
  const existingTx = await env.DB.prepare('SELECT sepay_tx_id, match_status FROM payment_transactions WHERE sepay_tx_id = ?')
    .bind(txId)
    .first<{ sepay_tx_id: string; match_status: string }>();
  if (existingTx) {
    return jsonResponse({ success: true, duplicate: true, status: existingTx.match_status }, 200);
  }

  // 2. Ignore outgoing transfers (SePay sends both 'in' and 'out' unless filtered on SePay dashboard)
  if (transferType !== 'in' || transferAmount <= 0) {
    await env.DB.prepare(
      `INSERT INTO payment_transactions
         (sepay_tx_id, order_code, gateway, account_number, transfer_amount, transfer_type, reference_code, content, transaction_date, match_status, created_at)
       VALUES (?, '', ?, ?, ?, ?, ?, ?, ?, 'ignored_out', ?)`
    )
      .bind(txId, gateway, accountNumber, transferAmount, transferType || 'out', referenceCode, rawMemo.slice(0, 400), transactionDate, nowIso)
      .run();
    return jsonResponse({ success: true, ignored: 'outgoing_or_zero' }, 200);
  }

  // 3. Extract order code VHXXXXXX (tolerates dashless or dashed, case-insensitive)
  const extractedCode =
    extractOrderCodeFromText(String(body.code || '')) ||
    extractOrderCodeFromText(String(body.content || '')) ||
    extractOrderCodeFromText(String(body.description || ''));

  if (!extractedCode) {
    await env.DB.prepare(
      `INSERT INTO payment_transactions
         (sepay_tx_id, order_code, gateway, account_number, transfer_amount, transfer_type, reference_code, content, transaction_date, match_status, created_at)
       VALUES (?, '', ?, ?, ?, 'in', ?, ?, ?, 'unmatched', ?)`
    )
      .bind(txId, gateway, accountNumber, transferAmount, referenceCode, rawMemo.slice(0, 400), transactionDate, nowIso)
      .run();
    return jsonResponse({ success: true, matched: false, reason: 'no_order_code' }, 200);
  }

  // 4. Find pending or underpaid order matching normalized code
  const order = await env.DB.prepare(
    `SELECT id, order_code, user_id, requested_plan, billing_cycle, amount_vnd, paid_amount_vnd, status
     FROM upgrade_requests
     WHERE REPLACE(UPPER(order_code), '-', '') = ? AND status IN ('pending', 'underpaid')
     ORDER BY created_at DESC LIMIT 1`
  )
    .bind(extractedCode)
    .first<PendingOrderRow>();

  if (!order) {
    await env.DB.prepare(
      `INSERT INTO payment_transactions
         (sepay_tx_id, order_code, gateway, account_number, transfer_amount, transfer_type, reference_code, content, transaction_date, match_status, created_at)
       VALUES (?, ?, ?, ?, ?, 'in', ?, ?, ?, 'unmatched', ?)`
    )
      .bind(txId, extractedCode, gateway, accountNumber, transferAmount, referenceCode, rawMemo.slice(0, 400), transactionDate, nowIso)
      .run();
    return jsonResponse({ success: true, matched: false, reason: 'order_not_pending', orderCode: extractedCode }, 200);
  }

  const cumulativePaid = (Number(order.paid_amount_vnd) || 0) + transferAmount;

  // 5. Anti-underpayment guard: require full amount before activating plan!
  if (cumulativePaid < order.amount_vnd) {
    // The transaction row goes first: a repeated delivery fails its primary key and
    // rolls the batch back, so one transfer is never counted twice.
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO payment_transactions
           (sepay_tx_id, order_code, gateway, account_number, transfer_amount, transfer_type, reference_code, content, transaction_date, match_status, created_at)
         VALUES (?, ?, ?, ?, ?, 'in', ?, ?, ?, 'underpaid', ?)`
      ).bind(txId, order.order_code, gateway, accountNumber, transferAmount, referenceCode, rawMemo.slice(0, 400), transactionDate, nowIso),
      env.DB.prepare(
        `UPDATE upgrade_requests SET status = 'underpaid', paid_amount_vnd = paid_amount_vnd + ?, sepay_tx_id = ? WHERE id = ?`
      ).bind(transferAmount, txId, order.id),
    ]);

    return jsonResponse(
      {
        success: true,
        matched: false,
        reason: 'underpaid',
        orderCode: order.order_code,
        paidAmountVnd: cumulativePaid,
        requiredAmountVnd: order.amount_vnd,
      },
      200
    );
  }

  // 6. FULL PAYMENT VERIFIED -> Auto-approve order & activate/extend user's paid plan immediately!
  const durationDays = order.billing_cycle === 'yearly' ? 365 : 30;
  const userRow = await env.DB.prepare('SELECT id, plan, plan_expires_at FROM users WHERE id = ?')
    .bind(order.user_id)
    .first<UserPlanRow>();

  let baseMs = Date.now();
  if (userRow && userRow.plan === order.requested_plan && userRow.plan_expires_at) {
    const curExp = Date.parse(userRow.plan_expires_at);
    if (Number.isFinite(curExp) && curExp > baseMs) {
      baseMs = curExp; // Stack remaining paid days seamlessly on renewal
    }
  }
  const nextExpiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO payment_transactions
         (sepay_tx_id, order_code, gateway, account_number, transfer_amount, transfer_type, reference_code, content, transaction_date, match_status, created_at)
       VALUES (?, ?, ?, ?, ?, 'in', ?, ?, ?, 'matched', ?)`
    ).bind(txId, order.order_code, gateway, accountNumber, transferAmount, referenceCode, rawMemo.slice(0, 400), transactionDate, nowIso),
    env.DB.prepare(
      `UPDATE upgrade_requests
       SET status = 'approved', paid_amount_vnd = ?, sepay_tx_id = ?, resolved_at = ?
       WHERE id = ?`
    ).bind(cumulativePaid, txId, nowIso, order.id),
    env.DB.prepare(`UPDATE users SET plan = ?, plan_expires_at = ? WHERE id = ?`).bind(
      order.requested_plan,
      nextExpiresAt,
      order.user_id
    ),
  ]);

  // Log conversion event into funnel_events & send receipt email (non-blocking)
  try {
    await env.DB.prepare(
      `INSERT INTO funnel_events (id, event_name, page_path, referrer, utm_source, utm_medium, utm_campaign, user_id, meta_json, created_at)
       VALUES (?, 'payment_approved', '/', '', 'sepay_webhook', ?, ?, ?, ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        order.billing_cycle,
        order.requested_plan,
        order.user_id,
        JSON.stringify({ orderCode: order.order_code, amountVnd: cumulativePaid }),
        nowIso
      )
      .run();
  } catch {
    // non-blocking
  }

  try {
    const buyer = await env.DB.prepare('SELECT email, full_name FROM users WHERE id = ?')
      .bind(order.user_id)
      .first<{ email: string; full_name: string }>();
    if (buyer?.email) {
      await sendPlanActivatedEmail(env, {
        to: buyer.email,
        fullName: buyer.full_name,
        planLabel: order.requested_plan.toUpperCase(),
        orderCode: order.order_code,
        expiresAt: nextExpiresAt,
      });
    }
  } catch {
    // non-blocking
  }

  return jsonResponse(
    {
      success: true,
      matched: true,
      orderCode: order.order_code,
      activatedPlan: order.requested_plan,
      expiresAt: nextExpiresAt,
    },
    200
  );
};
