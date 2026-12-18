-- Viet Humanizer Studio v7.1 First-Party Conversion Funnel Analytics (100% Additive)

CREATE TABLE IF NOT EXISTS funnel_events (
  id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  page_path TEXT NOT NULL DEFAULT '/',
  referrer TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  user_id TEXT DEFAULT NULL,
  meta_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_funnel_events_name_time ON funnel_events(event_name, created_at);
CREATE INDEX IF NOT EXISTS idx_funnel_events_time ON funnel_events(created_at);
