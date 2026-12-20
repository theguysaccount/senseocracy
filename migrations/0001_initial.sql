-- Senseocracy D1 Schema
-- 100% real official public election/civic reference data + zero-fake-data live pledge & contract tables

CREATE TABLE IF NOT EXISTS civic_contests (
  office_key TEXT PRIMARY KEY,
  tier TEXT NOT NULL CHECK (tier IN ('local', 'state', 'national')),
  office_type TEXT NOT NULL,
  state TEXT NOT NULL,
  district_code TEXT NOT NULL DEFAULT '',
  jurisdiction_name TEXT NOT NULL,
  office_label TEXT NOT NULL,
  election_year INTEGER NOT NULL,
  certification_status TEXT NOT NULL,
  winner_name TEXT NOT NULL,
  winner_party TEXT,
  winner_votes INTEGER,
  runner_up_name TEXT,
  runner_up_party TEXT,
  runner_up_votes INTEGER,
  total_votes INTEGER,
  margin_votes INTEGER NOT NULL,
  margin_pct REAL,
  source_name TEXT NOT NULL,
  source_url TEXT,
  candidates_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_contests_state_type ON civic_contests(state, office_type, district_code);
CREATE INDEX IF NOT EXISTS idx_contests_tier_margin ON civic_contests(tier, margin_votes);
CREATE INDEX IF NOT EXISTS idx_contests_margin ON civic_contests(margin_votes);

CREATE TABLE IF NOT EXISTS civic_legislators (
  person_id TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  chamber TEXT NOT NULL CHECK (chamber IN ('upper', 'lower')),
  district_raw TEXT NOT NULL,
  district_norm TEXT NOT NULL,
  name TEXT NOT NULL,
  party TEXT,
  email TEXT,
  official_url TEXT
);

CREATE INDEX IF NOT EXISTS idx_legislators_lookup ON civic_legislators(state, chamber, district_norm);

CREATE TABLE IF NOT EXISTS civic_executives (
  id TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  state_name TEXT NOT NULL,
  office TEXT NOT NULL,
  holder TEXT NOT NULL,
  party TEXT,
  official_url TEXT,
  source_url TEXT
);

CREATE INDEX IF NOT EXISTS idx_executives_state ON civic_executives(state);

CREATE TABLE IF NOT EXISTS civic_school_districts (
  nces_lea_id TEXT PRIMARY KEY,
  census_id TEXT,
  name TEXT NOT NULL,
  state_fips TEXT NOT NULL,
  finance_year INTEGER,
  enrollment INTEGER,
  total_revenue INTEGER,
  federal_revenue INTEGER,
  state_revenue INTEGER,
  local_revenue INTEGER,
  total_expenditure INTEGER,
  per_pupil_spending INTEGER,
  per_pupil_instruction INTEGER,
  debt_outstanding INTEGER
);

CREATE INDEX IF NOT EXISTS idx_school_state ON civic_school_districts(state_fips);

CREATE TABLE IF NOT EXISTS civic_federal_candidates (
  candidate_id TEXT PRIMARY KEY,
  state TEXT NOT NULL,
  office TEXT NOT NULL,
  district TEXT NOT NULL,
  display_name TEXT NOT NULL,
  party TEXT,
  incumbent_status TEXT,
  election_year INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fed_cand_lookup ON civic_federal_candidates(state, office, district);

CREATE TABLE IF NOT EXISTS civic_congress_members (
  bioguide_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  party TEXT,
  state TEXT NOT NULL,
  chamber TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cong_members_state ON civic_congress_members(state, chamber);

CREATE TABLE IF NOT EXISTS civic_congress_votes (
  vote_id TEXT PRIMARY KEY,
  chamber TEXT NOT NULL,
  vote_date TEXT NOT NULL,
  bill_code TEXT,
  title TEXT NOT NULL,
  result TEXT NOT NULL,
  yeas INTEGER NOT NULL,
  nays INTEGER NOT NULL,
  source_url TEXT,
  member_votes_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cong_votes_chamber_date ON civic_congress_votes(chamber, vote_date DESC);

CREATE TABLE IF NOT EXISTS civic_voter_links (
  state TEXT PRIMARY KEY,
  check_registration_url TEXT,
  register_url TEXT,
  polling_place_url TEXT,
  mail_ballot_url TEXT,
  voter_id_url TEXT
);

CREATE TABLE IF NOT EXISTS civic_meta (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Live Senseocracy Contract, Education, Pledge & Accountability Tables (Genuine 0 Initial State)

CREATE TABLE IF NOT EXISTS policy_demands (
  id TEXT PRIMARY KEY,
  office_key TEXT,
  office_type TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('local', 'state', 'national')),
  title TEXT NOT NULL,
  deliverable TEXT NOT NULL,
  metric_target TEXT NOT NULL,
  statutory_authority TEXT NOT NULL,
  baseline_headline TEXT NOT NULL,
  baseline_detail TEXT NOT NULL,
  baseline_source TEXT NOT NULL,
  steelman_tradeoff TEXT NOT NULL,
  guardrail TEXT NOT NULL,
  quiz_question TEXT NOT NULL,
  quiz_options_json TEXT NOT NULL,
  quiz_correct_index INTEGER NOT NULL,
  quiz_explanation TEXT NOT NULL,
  is_custom INTEGER NOT NULL DEFAULT 0,
  created_by_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_demands_scope ON policy_demands(office_type, office_key);

CREATE TABLE IF NOT EXISTS brief_completions (
  id TEXT PRIMARY KEY,
  session_token TEXT NOT NULL,
  demand_id TEXT NOT NULL,
  office_key TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(session_token, demand_id, office_key)
);

CREATE INDEX IF NOT EXISTS idx_briefs_session ON brief_completions(session_token, office_key);

CREATE TABLE IF NOT EXISTS verification_challenges (
  id TEXT PRIMARY KEY,
  contact_hash TEXT NOT NULL,
  contact_channel TEXT NOT NULL CHECK (contact_channel IN ('email', 'sms')),
  otp_hash TEXT NOT NULL,
  voter_name TEXT NOT NULL,
  matched_address TEXT NOT NULL,
  state TEXT NOT NULL,
  county_geoid TEXT,
  tract_geoid TEXT,
  tract_name TEXT,
  lat REAL,
  lng REAL,
  office_key TEXT NOT NULL,
  tier TEXT NOT NULL,
  jurisdiction_name TEXT NOT NULL,
  demand_id TEXT NOT NULL,
  referred_by_code TEXT,
  expires_at TEXT NOT NULL,
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS verified_pledges (
  id TEXT PRIMARY KEY,
  voter_hash TEXT NOT NULL,
  office_key TEXT NOT NULL,
  demand_id TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('local', 'state', 'national')),
  state TEXT NOT NULL,
  jurisdiction_name TEXT NOT NULL,
  tract_geoid TEXT,
  tract_name TEXT,
  lat REAL,
  lng REAL,
  verification_tier TEXT NOT NULL,
  referral_code TEXT NOT NULL,
  referred_by_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(voter_hash, office_key, demand_id)
);

CREATE INDEX IF NOT EXISTS idx_pledges_office ON verified_pledges(office_key);
CREATE INDEX IF NOT EXISTS idx_pledges_state ON verified_pledges(state);
CREATE INDEX IF NOT EXISTS idx_pledges_tract ON verified_pledges(tract_geoid);
CREATE INDEX IF NOT EXISTS idx_pledges_ref ON verified_pledges(referral_code);

CREATE TABLE IF NOT EXISTS candidate_commitments (
  id TEXT PRIMARY KEY,
  office_key TEXT NOT NULL,
  candidate_name TEXT NOT NULL,
  party TEXT,
  campaign_email_hash TEXT NOT NULL,
  campaign_domain TEXT,
  campaign_url TEXT,
  demand_ids_json TEXT NOT NULL,
  action_plan_summary TEXT NOT NULL,
  action_plan_url TEXT,
  status TEXT NOT NULL DEFAULT 'publicly_committed' CHECK (status IN ('publicly_committed', 'declined')),
  signed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_commitments_office ON candidate_commitments(office_key);

CREATE TABLE IF NOT EXISTS accountability_receipts (
  id TEXT PRIMARY KEY,
  office_key TEXT NOT NULL,
  demand_id TEXT NOT NULL,
  official_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'delivered', 'broken')),
  summary TEXT NOT NULL,
  proof_url TEXT NOT NULL,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_receipts_office ON accountability_receipts(office_key);
