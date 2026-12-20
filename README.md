# SENSEOCRACY — The District Contract

High-gravity civic leverage web app built on **Cloudflare Workers + Workers Static Assets + Cloudflare D1 + React 19 + Tailwind CSS v4 + Hono + Leaflet**.

## What It Does

1. **3-Second Power Map (Every Layer of Government)**: Enter any U.S. street address to resolve your exact School Board, City, County, State House, State Senate, Governor, U.S. House, U.S. Senate, and Presidential jurisdictions live via the official U.S. Census Bureau Geocoder API — paired with certified official Margins of Victory.
2. **Proof of Understanding (60-Second Tradeoff Brief)**: Zero blind upvoting. Before locking leverage on any policy demand, constituents complete a 3-card brief: Empirical Baseline (including district-specific NCES FY2024 school budgets & FY2026 U.S. Treasury data), Honest Steelman Tradeoff, and a server-validated Jurisdiction Check.
3. **The 3-Bullet District Contract & Progressive Verification**: Constituents lock their verified leverage (+1) with SHA-256 deduplicated OTP verification, moving the district's Margin-of-Victory Threshold Bar (`85% Tipping Point` -> `100% Contract Lock`).
4. **No-Fluff Candidate Ledger & Public Sign-On**: Binary status (`Publicly Committed` with published 90-day action plan vs. `No Commitment`) across real sitting officials and filed 2026 candidates.
5. **90-Day Accountability Receipts & 119th Congress Roll-Call Votes**: Primary-source receipt tracking plus real Clerk.House.gov / Senate.gov floor votes.
6. **Precinct Fog-of-War & "Recruit Your Block" Share Cards**: Dark tactical Leaflet map illuminating real Census Tracts as verified constituents pledge, plus a 1200×630 Canvas PNG briefing card generator.

## Zero-Fake-Data Standard

All 3,298 election contests, 7,439 state legislators, 56 governors/executives, 13,182 school district financial profiles, 4,464 federal 2026 candidates, and 119th Congress votes come strictly from official certified public datasets. Every pledge count, candidate commitment, accountability receipt, and lit Census Tract starts honestly at `0` in Cloudflare D1 and increments only from real user actions.

## Optional Production Secrets (Carrier SMS / Email / Commercial Voter File)

Set via `npx wrangler secret put <NAME>`:
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` — live SMS OTP delivery
- `RESEND_API_KEY` — live email OTP delivery
- `L2_API_KEY` — upgrade verified constituent badge from `otp_geocoded_self_attested` to `twilio_sms_l2_verified`
