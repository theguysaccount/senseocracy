-- App Store (Guideline 1.2) & Google Play (AI-Generated Content policy) compliance:
-- user-submitted flags on AI chat replies and other in-app content, reviewed by a human.
-- Genuine 0 initial state. No account data: the reporter is stored only as a one-way
-- SHA-256 hash of the anonymous on-device session token (nulled when the user clears their data).
CREATE TABLE IF NOT EXISTS content_reports (
  id TEXT PRIMARY KEY,
  session_hash TEXT,
  content_type TEXT NOT NULL DEFAULT 'ai_chat_reply',
  office_key TEXT,
  subject_name TEXT,
  reported_text TEXT NOT NULL,
  context_text TEXT,
  reason TEXT NOT NULL DEFAULT 'unspecified',
  details TEXT,
  model TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'actioned', 'dismissed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_content_reports_status ON content_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_reports_session ON content_reports(session_hash);

-- Speeds up DELETE /api/session/:token (in-app "Clear My Local & Session Data").
CREATE INDEX IF NOT EXISTS idx_draft_picks_session ON seat_draft_picks(session_hash);
