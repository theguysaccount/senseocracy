-- Real official portrait URLs (Congress bioguide, NGA governors, OpenStates/Ballotpedia state legislators, FEC candidate portraits)
CREATE TABLE IF NOT EXISTS civic_portraits (
  name_norm TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT '',
  bioguide_id TEXT,
  photo_url TEXT NOT NULL,
  source TEXT NOT NULL,
  PRIMARY KEY (name_norm, state)
);

CREATE INDEX IF NOT EXISTS idx_civic_portraits_name ON civic_portraits(name_norm);
CREATE INDEX IF NOT EXISTS idx_civic_portraits_bioguide ON civic_portraits(bioguide_id);

-- Real 119th Congress sponsored & cosponsored legislation per member
CREATE TABLE IF NOT EXISTS civic_sponsored_bills (
  bioguide_id TEXT NOT NULL,
  bill_id TEXT NOT NULL,
  title TEXT NOT NULL,
  policy_area TEXT,
  role TEXT NOT NULL, -- 'sponsor' | 'cosponsor'
  introduced TEXT,
  PRIMARY KEY (bioguide_id, bill_id)
);

CREATE INDEX IF NOT EXISTS idx_sponsored_bioguide ON civic_sponsored_bills(bioguide_id, role);

-- Permanent D1 cache for real public-record candidate enrichment (Wikipedia thumbnail + 3 real policy priorities extracted from official bio & bills)
CREATE TABLE IF NOT EXISTS candidate_public_enrichment (
  cache_key TEXT PRIMARY KEY,
  candidate_name TEXT NOT NULL,
  photo_url TEXT,
  bio_snippet TEXT,
  policies_json TEXT NOT NULL DEFAULT '[]',
  source_label TEXT NOT NULL DEFAULT 'Official Public Record',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
