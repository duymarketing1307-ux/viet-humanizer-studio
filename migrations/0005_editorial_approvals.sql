-- One immutable article snapshot per review round. A new version supersedes
-- every previous link, even if the latest version is later revoked.
CREATE TABLE IF NOT EXISTS editorial_approvals (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  article_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  article_text TEXT NOT NULL,
  permission TEXT NOT NULL CHECK (permission IN ('read', 'comment', 'review')),
  brand TEXT NOT NULL DEFAULT '',
  logo TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  decision TEXT CHECK (decision IN ('approved', 'changes')),
  decided_at INTEGER,
  comments_json TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (user_id, article_id, version)
);
