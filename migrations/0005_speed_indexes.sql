-- Performance indexes to eliminate full-table scans on Front Page & Swipe Deck endpoints
CREATE INDEX IF NOT EXISTS idx_civic_portraits_state ON civic_portraits(state);
CREATE INDEX IF NOT EXISTS idx_congress_votes_chamber_date ON civic_congress_votes(chamber, vote_date DESC);
CREATE INDEX IF NOT EXISTS idx_contests_type_margin ON civic_contests(office_type, margin_votes);
CREATE INDEX IF NOT EXISTS idx_contests_state_type ON civic_contests(state, office_type);
CREATE INDEX IF NOT EXISTS idx_cong_members_state ON civic_congress_members(state);
