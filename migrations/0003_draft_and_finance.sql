-- Upgrade schema for "Draft Your Government":
-- 1. Real FEC 2026 campaign finance & outside Super PAC political ad spend per federal candidate
-- 2. Real 119th Congress roll-call participation counts per sitting member
-- 3. Live zero-fake-data tables for "Doing The Work Now" proof-of-work logs, Weekly Town Hall pledges,
--    per-seat neighbor draft counts, and shareable friend-circle Ballot Rosters

CREATE TABLE IF NOT EXISTS civic_candidate_finance (
  candidate_id TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  office TEXT NOT NULL,
  district TEXT NOT NULL,
  display_name TEXT NOT NULL,
  name_norm TEXT NOT NULL,
  party TEXT,
  incumbent_status TEXT,
  total_receipts REAL,
  total_disbursements REAL,
  cash_on_hand REAL,
  individual_contributions REAL,
  candidate_contributions REAL,
  pac_support_spend REAL NOT NULL DEFAULT 0,
  pac_oppose_spend REAL NOT NULL DEFAULT 0,
  coverage_end_date TEXT
);

CREATE INDEX IF NOT EXISTS idx_cand_fin_lookup ON civic_candidate_finance(state, office, district);
CREATE INDEX IF NOT EXISTS idx_cand_fin_name ON civic_candidate_finance(state, name_norm);

CREATE TABLE IF NOT EXISTS civic_member_attendance (
  bioguide_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  party TEXT,
  state TEXT NOT NULL,
  chamber TEXT NOT NULL,
  votes_cast INTEGER NOT NULL,
  votes_missed INTEGER NOT NULL,
  total_votes INTEGER NOT NULL,
  attendance_pct REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_member_att_state ON civic_member_attendance(state, chamber);

-- Live Candidate "Doing The Work Now" Proof-of-Work Log (genuine 0 initial state)
CREATE TABLE IF NOT EXISTS candidate_work_logs (
  id TEXT PRIMARY KEY,
  office_key TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('town_hall', 'drafted_bill', 'lawmaker_meeting', 'budget_audit', 'public_tool')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  proof_url TEXT NOT NULL,
  work_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_work_logs_office ON candidate_work_logs(office_key, candidate_name);

-- Extend candidate commitments with weekly town hall pledge & policy slate (pass/veto)
CREATE TABLE IF NOT EXISTS candidate_profiles_live (
  id TEXT PRIMARY KEY,
  office_key TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  candidate_name_norm TEXT NOT NULL,
  party TEXT,
  campaign_email_hash TEXT NOT NULL,
  campaign_url TEXT,
  policy_will_pass TEXT,
  policy_will_veto TEXT,
  weekly_town_hall_pledged INTEGER NOT NULL DEFAULT 0,
  town_hall_schedule_url TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(office_key, candidate_name_norm)
);

CREATE INDEX IF NOT EXISTS idx_cand_prof_office ON candidate_profiles_live(office_key);

-- Real Neighbor Draft Picks (1 session/voter draft pick per seat — genuine 0 initial state)
CREATE TABLE IF NOT EXISTS seat_draft_picks (
  id TEXT PRIMARY KEY,
  session_hash TEXT NOT NULL,
  office_key TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  note TEXT,
  state TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(session_hash, office_key)
);

CREATE INDEX IF NOT EXISTS idx_draft_picks_office ON seat_draft_picks(office_key);

-- Shareable Friend-Circle Ballot Rosters ("Who Are You Voting For?") — genuine 0 initial state
CREATE TABLE IF NOT EXISTS shared_rosters (
  slug TEXT PRIMARY KEY,
  author_name TEXT NOT NULL,
  city_label TEXT NOT NULL,
  state TEXT NOT NULL,
  tract_name TEXT,
  headline_note TEXT,
  picks_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
