-- Viet Humanizer v6.2 — SePay VPBank VietQR Auto-Approval Schema (Cloudflare D1)

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  sepay_tx_id TEXT PRIMARY KEY,
  order_code TEXT DEFAULT '',
  gateway TEXT DEFAULT '',
  account_number TEXT DEFAULT '',
  transfer_amount INTEGER NOT NULL DEFAULT 0,
  transfer_type TEXT NOT NULL DEFAULT 'in',
  reference_code TEXT DEFAULT '',
  content TEXT DEFAULT '',
  transaction_date TEXT DEFAULT '',
  match_status TEXT NOT NULL DEFAULT 'unmatched', -- 'matched' | 'underpaid' | 'unmatched' | 'ignored_out'
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pay_tx_order ON payment_transactions(order_code);
CREATE INDEX IF NOT EXISTS idx_pay_tx_created ON payment_transactions(created_at);

ALTER TABLE upgrade_requests ADD COLUMN paid_amount_vnd INTEGER NOT NULL DEFAULT 0;
ALTER TABLE upgrade_requests ADD COLUMN sepay_tx_id TEXT DEFAULT '';
