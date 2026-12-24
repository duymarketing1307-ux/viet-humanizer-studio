-- Viet Humanizer 7.2.0 security hardening (additive and safe to re-run).
-- Apply BEFORE deploying the matching code.

-- Email ownership and one-time trial state. Accounts created before 7.2.0 have
-- no row here and keep the plan they already had.
CREATE TABLE IF NOT EXISTS account_security (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  canonical_email TEXT NOT NULL,
  verified_at TEXT,
  trial_granted_at TEXT,
  referral_code TEXT NOT NULL DEFAULT '',
  code_hash TEXT NOT NULL DEFAULT '',
  code_expires_at INTEGER NOT NULL DEFAULT 0,
  code_attempts INTEGER NOT NULL DEFAULT 0
);

-- One free trial per mailbox, including Gmail dot and +tag aliases.
CREATE UNIQUE INDEX IF NOT EXISTS idx_account_security_trial
  ON account_security(canonical_email) WHERE trial_granted_at IS NOT NULL;

-- Fixed-window counters. Buckets hold hashed identifiers, never raw IPs or emails.
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits(window_start);

-- One row per paid rewrite: bounds how many AI calls a single credit can open.
CREATE TABLE IF NOT EXISTS ai_runs (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month_key TEXT NOT NULL,
  source_words INTEGER NOT NULL,
  source_chars INTEGER NOT NULL,
  draft_calls INTEGER NOT NULL DEFAULT 0,
  repair_calls INTEGER NOT NULL DEFAULT 0,
  critic_calls INTEGER NOT NULL DEFAULT 0,
  surgery_calls INTEGER NOT NULL DEFAULT 0,
  delivered INTEGER NOT NULL DEFAULT 0,
  refunded INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_runs_expires ON ai_runs(expires_at);

-- Who changed plans, orders or payment settings in the admin area. No secrets.
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id TEXT PRIMARY KEY,
  admin_user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_log(created_at);
