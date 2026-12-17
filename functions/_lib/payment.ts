import type { SaasEnv } from './saas';

export interface PaymentEnv extends SaasEnv {
  SEPAY_WEBHOOK_API_KEY?: string;
  PAYMENT_BANK_CODE?: string;
  PAYMENT_ACCOUNT_NUMBER?: string;
  PAYMENT_ACCOUNT_NAME?: string;
}

export interface BankPaymentConfig {
  bankCode: string;
  bankShortCode: string;
  bankLabel: string;
  accountNumber: string;
  accountName: string;
  webhookKey: string;
  webhookConfigured: boolean;
  configured: boolean;
}

const BANK_MAP: Record<string, { short: string; label: string }> = {
  VPBank: { short: 'VPB', label: 'VPBank (Ngân hàng TMCP Việt Nam Thịnh Vượng)' },
  MBBank: { short: 'MB', label: 'MB Bank (Ngân hàng Quân đội)' },
  Vietcombank: { short: 'VCB', label: 'Vietcombank' },
  ACB: { short: 'ACB', label: 'ACB (Ngân hàng Á Châu)' },
  Techcombank: { short: 'TCB', label: 'Techcombank' },
  BIDV: { short: 'BIDV', label: 'BIDV' },
  VietinBank: { short: 'ICB', label: 'VietinBank' },
  TPBank: { short: 'TPB', label: 'TPBank' },
  OCB: { short: 'OCB', label: 'OCB' },
  MSB: { short: 'MSB', label: 'MSB' },
};

export async function loadBankPaymentConfig(env: PaymentEnv): Promise<BankPaymentConfig> {
  const settingsMap = new Map<string, string>();
  if (env.DB) {
    try {
      const res = await env.DB.prepare(
        "SELECT key, value FROM app_settings WHERE key IN ('payment_bank_code', 'payment_account_number', 'payment_account_name', 'sepay_webhook_key')"
      ).all<{ key: string; value: string }>();
      for (const row of res.results || []) {
        settingsMap.set(row.key, row.value);
      }
    } catch {
      // Ignore if migration hasn't been applied yet
    }
  }

  const bankCode = (settingsMap.get('payment_bank_code') || env.PAYMENT_BANK_CODE || 'VPBank').trim() || 'VPBank';
  const accountNumber = (settingsMap.get('payment_account_number') || env.PAYMENT_ACCOUNT_NUMBER || '').trim();
  const accountName = (settingsMap.get('payment_account_name') || env.PAYMENT_ACCOUNT_NAME || '').trim().toUpperCase();
  const webhookKey = (env.SEPAY_WEBHOOK_API_KEY || settingsMap.get('sepay_webhook_key') || '').trim();
  const bankInfo = BANK_MAP[bankCode] || { short: bankCode.toUpperCase(), label: bankCode };

  return {
    bankCode,
    bankShortCode: bankInfo.short,
    bankLabel: bankInfo.label,
    accountNumber,
    accountName,
    webhookKey,
    webhookConfigured: webhookKey.length >= 8,
    configured: accountNumber.length >= 5,
  };
}

export async function saveBankPaymentConfig(
  db: D1Database,
  payload: {
    bankCode: string;
    accountNumber: string;
    accountName: string;
    webhookKey?: string;
  }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const entries: Array<[string, string]> = [
    ['payment_bank_code', payload.bankCode.trim() || 'VPBank'],
    ['payment_account_number', payload.accountNumber.replace(/\s+/g, '').trim()],
    ['payment_account_name', payload.accountName.trim().toUpperCase()],
  ];
  if (typeof payload.webhookKey === 'string') {
    entries.push(['sepay_webhook_key', payload.webhookKey.trim()]);
  }

  for (const [k, v] of entries) {
    await db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
      .bind(k, v, nowIso)
      .run();
  }
}

export function buildVietQrUrls(params: {
  bankCode: string;
  bankShortCode: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  orderCode: string;
}): { qrUrl: string; fallbackQrUrl: string } {
  const acc = encodeURIComponent(params.accountNumber);
  const bank = encodeURIComponent(params.bankCode);
  const amount = Math.max(0, Math.round(params.amountVnd));
  const des = encodeURIComponent(params.orderCode);
  const accName = encodeURIComponent(params.accountName);

  // Official SePay VietQR dynamic image + official VietQR.io fallback
  const qrUrl = `https://qr.sepay.vn/img?acc=${acc}&bank=${bank}&amount=${amount}&des=${des}&template=compact`;
  const fallbackQrUrl = `https://img.vietqr.io/image/${encodeURIComponent(params.bankShortCode)}-${acc}-compact2.png?amount=${amount}&addInfo=${des}${accName ? `&accountName=${accName}` : ''}`;

  return { qrUrl, fallbackQrUrl };
}

export function extractOrderCodeFromText(raw: string): string | null {
  if (!raw) return null;
  // Matches both dashless VH7A9C2F and legacy VH-7A9C2F anywhere inside bank memo text
  const m = raw.toUpperCase().match(/\bVH-?([A-F0-9]{6})\b/);
  if (m) return `VH${m[1]}`;
  // Fallback when bank glues prefix/suffix without space (e.g. MBVCB123VH7A9C2FCHUYEN)
  const mLoose = raw.toUpperCase().match(/VH-?([A-F0-9]{6})/);
  if (mLoose) return `VH${mLoose[1]}`;
  return null;
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
