-- Viet Humanizer Studio v7.0 Growth, Public Scorecard Reports & Referral System (100% Additive)

CREATE TABLE IF NOT EXISTS shared_reports (
  slug TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  brand_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  article_text TEXT NOT NULL,
  human_score INTEGER NOT NULL DEFAULT 0,
  false_flag_risk_pct INTEGER NOT NULL DEFAULT 0,
  axes_json TEXT NOT NULL DEFAULT '{}',
  plagiarism_json TEXT DEFAULT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_shared_reports_user ON shared_reports(user_id, created_at);

CREATE TABLE IF NOT EXISTS referral_codes (
  user_id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON referral_codes(code);

CREATE TABLE IF NOT EXISTS referrals (
  id TEXT PRIMARY KEY,
  referrer_user_id TEXT NOT NULL,
  referred_user_id TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL,
  reward_days INTEGER NOT NULL DEFAULT 7,
  created_at TEXT NOT NULL,
  FOREIGN KEY (referrer_user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (referred_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_user_id, created_at);
