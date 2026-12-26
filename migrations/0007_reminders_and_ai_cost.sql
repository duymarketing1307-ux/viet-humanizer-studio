-- Viet Humanizer 7.3.0 automatic reminders and AI cost tracking (additive, safe to re-run).
-- Apply BEFORE deploying the matching code.

-- One row per automatic email, so a person never gets the same reminder twice.
-- The key holds the user id and the plan end date, never an email address.
CREATE TABLE IF NOT EXISTS email_log (
  dedupe_key TEXT PRIMARY KEY,
  sent_at TEXT NOT NULL
);

-- Tokens billed to the server key, added up per day. No customer text or identity.
CREATE TABLE IF NOT EXISTS ai_usage_daily (
  day TEXT NOT NULL,
  feature TEXT NOT NULL,
  model TEXT NOT NULL,
  calls INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, feature, model)
);
