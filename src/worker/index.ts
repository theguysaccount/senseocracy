import { Hono } from "hono";
import type {
  AccountabilityReceipt,
  CandidateLedgerRow,
  CandidateResult,
  CandidateWorkLog,
  ChatMessage,
  CongressVoteRecord,
  DeckCandidateCard,
  FogPoint,
  GeocodedLocation,
  HealthStats,
  OfficeDetailResponse,
  OfficeType,
  PolicyDemand,
  PowerMapResponse,
  PowerStackOffice,
  RadarRow,
  RosterPick,
  SchoolFinanceProfile,
  ScoutingSpecimen,
  SharedRoster,
  Tier,
  TreasurySnapshot,
  VoterLinks,
  WorkLogCategory,
} from "../shared/types";

interface WorkerEnv extends Env {
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM_NUMBER?: string;
  RESEND_API_KEY?: string;
  L2_API_KEY?: string;
}

const FIPS_TO_STATE: Record<string, { code: string; name: string }> = {
  "01": { code: "AL", name: "Alabama" },
  "02": { code: "AK", name: "Alaska" },
  "04": { code: "AZ", name: "Arizona" },
  "05": { code: "AR", name: "Arkansas" },
  "06": { code: "CA", name: "California" },
  "08": { code: "CO", name: "Colorado" },
  "09": { code: "CT", name: "Connecticut" },
  "10": { code: "DE", name: "Delaware" },
  "11": { code: "DC", name: "District of Columbia" },
  "12": { code: "FL", name: "Florida" },
  "13": { code: "GA", name: "Georgia" },
  "15": { code: "HI", name: "Hawaii" },
  "16": { code: "ID", name: "Idaho" },
  "17": { code: "IL", name: "Illinois" },
  "18": { code: "IN", name: "Indiana" },
  "19": { code: "IA", name: "Iowa" },
  "20": { code: "KS", name: "Kansas" },
  "21": { code: "KY", name: "Kentucky" },
  "22": { code: "LA", name: "Louisiana" },
  "23": { code: "ME", name: "Maine" },
  "24": { code: "MD", name: "Maryland" },
  "25": { code: "MA", name: "Massachusetts" },
  "26": { code: "MI", name: "Michigan" },
  "27": { code: "MN", name: "Minnesota" },
  "28": { code: "MS", name: "Mississippi" },
  "29": { code: "MO", name: "Missouri" },
  "30": { code: "MT", name: "Montana" },
  "31": { code: "NE", name: "Nebraska" },
  "32": { code: "NV", name: "Nevada" },
  "33": { code: "NH", name: "New Hampshire" },
  "34": { code: "NJ", name: "New Jersey" },
  "35": { code: "NM", name: "New Mexico" },
  "36": { code: "NY", name: "New York" },
  "37": { code: "NC", name: "North Carolina" },
  "38": { code: "ND", name: "North Dakota" },
  "39": { code: "OH", name: "Ohio" },
  "40": { code: "OK", name: "Oklahoma" },
  "41": { code: "OR", name: "Oregon" },
  "42": { code: "PA", name: "Pennsylvania" },
  "44": { code: "RI", name: "Rhode Island" },
  "45": { code: "SC", name: "South Carolina" },
  "46": { code: "SD", name: "South Dakota" },
  "47": { code: "TN", name: "Tennessee" },
  "48": { code: "TX", name: "Texas" },
  "49": { code: "UT", name: "Utah" },
  "50": { code: "VT", name: "Vermont" },
  "51": { code: "VA", name: "Virginia" },
  "53": { code: "WA", name: "Washington" },
  "54": { code: "WV", name: "West Virginia" },
  "55": { code: "WI", name: "Wisconsin" },
  "56": { code: "WY", name: "Wyoming" },
};

const AT_LARGE_STATES = new Set(["AK", "DE", "ND", "SD", "VT", "WY", "DC"]);

function normalizeDistrict(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.trim().toUpperCase().replace(/^0+([0-9])/, "$1");
}

function pad2(raw: string | null | undefined): string {
  const digits = (raw ?? "").replace(/[^0-9]/g, "");
  if (!digits) return "00";
  return digits.padStart(2, "0");
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function lastNameToken(s: string): string {
  const cleaned = normName(s)
    .replace(/\b(jr|sr|ii|iii|iv|md|esq)\b/g, "")
    .trim();
  const parts = cleaned.split(" ").filter(Boolean);
  return parts[parts.length - 1] || "";
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateNumericOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

function generateCode(prefix: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${prefix.toUpperCase()}-${suffix}`;
}

function computeStatus(
  verifiedCount: number,
  marginVotes: number | null
): { thresholdPct: number | null; status: PowerStackOffice["status"] } {
  if (!marginVotes || marginVotes <= 0) {
    return { thresholdPct: null, status: "margin_pending" };
  }
  const pct = Number(((verifiedCount / marginVotes) * 100).toFixed(2));
  if (verifiedCount >= marginVotes) {
    return { thresholdPct: Math.min(pct, 999), status: "contract_locked" };
  }
  if (pct >= 85) {
    return { thresholdPct: pct, status: "tipping_point" };
  }
  return { thresholdPct: pct, status: "building" };
}

function formatUsdCompact(n: number | null | undefined): string {
  if (n === null || n === undefined) return "N/A";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw?.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
    return null;
  } catch {
    return null;
  }
}

interface CensusGeoFeature {
  NAME?: string;
  BASENAME?: string;
  GEOID?: string;
  STATE?: string;
  CD120?: string;
  CD119?: string;
  CD118?: string;
  SLDU?: string;
  SLDL?: string;
}

interface CensusMatch {
  matchedAddress: string;
  coordinates: { x: number; y: number };
  geographies: Record<string, CensusGeoFeature[]>;
}

interface CensusApiResponse {
  result?: {
    addressMatches?: CensusMatch[];
  };
}

function pickGeo(
  geos: Record<string, CensusGeoFeature[]>,
  predicate: (key: string) => boolean
): CensusGeoFeature | null {
  for (const [key, list] of Object.entries(geos)) {
    if (predicate(key) && Array.isArray(list) && list.length > 0) {
      return list[0];
    }
  }
  return null;
}

async function geocodeAddress(address: string): Promise<GeocodedLocation | null> {
  const params = new URLSearchParams({
    address: address.trim(),
    benchmark: "Public_AR_Current",
    vintage: "Current_Current",
    layers: "all",
    format: "json",
  });
  const url = `https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "SenseocracyCivicApp/1.0 (https://senseocracy.workers.dev)",
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`U.S. Census Geocoder returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as CensusApiResponse;
  const match = data.result?.addressMatches?.[0];
  if (!match) return null;

  const geos = match.geographies || {};
  const stateGeo = pickGeo(geos, (k) => k === "States");
  const stateFips = (stateGeo?.GEOID || stateGeo?.STATE || "").padStart(2, "0");
  const stateMeta = FIPS_TO_STATE[stateFips] || {
    code: "",
    name: stateGeo?.NAME || "Unknown State",
  };

  const countyGeo = pickGeo(geos, (k) => k === "Counties");
  const placeGeo =
    pickGeo(geos, (k) => k === "Incorporated Places") ||
    pickGeo(geos, (k) => k === "Census Designated Places") ||
    pickGeo(geos, (k) => k === "County Subdivisions");
  const schoolGeo =
    pickGeo(geos, (k) => k === "Unified School Districts") ||
    pickGeo(geos, (k) => k === "Secondary School Districts") ||
    pickGeo(geos, (k) => k === "Elementary School Districts");

  const slduGeo = pickGeo(geos, (k) => /State Legislative Districts - Upper/i.test(k));
  const sldlGeo = pickGeo(geos, (k) => /State Legislative Districts - Lower/i.test(k));
  const cdGeo = pickGeo(geos, (k) => /Congressional Districts/i.test(k));
  const tractGeo = pickGeo(geos, (k) => k === "Census Tracts");

  const rawCd = cdGeo?.CD120 || cdGeo?.CD119 || cdGeo?.CD118 || cdGeo?.GEOID?.slice(2) || "";
  const cdClean = AT_LARGE_STATES.has(stateMeta.code) ? "00" : pad2(rawCd);

  const rawSldu = slduGeo?.SLDU || slduGeo?.GEOID?.slice(2) || "";
  const rawSldl = sldlGeo?.SLDL || sldlGeo?.GEOID?.slice(2) || "";

  return {
    matchedAddress: match.matchedAddress,
    lat: match.coordinates.y,
    lng: match.coordinates.x,
    state: stateMeta.code,
    stateName: stateMeta.name,
    stateFips,
    countyName: countyGeo?.NAME || null,
    countyGeoid: countyGeo?.GEOID || null,
    placeName: placeGeo?.NAME || null,
    placeGeoid: placeGeo?.GEOID || null,
    schoolDistrictName: schoolGeo?.NAME || null,
    schoolDistrictGeoid: schoolGeo?.GEOID || null,
    stateHouseDistrict: rawSldl && rawSldl !== "ZZZ" ? normalizeDistrict(rawSldl) : null,
    stateSenateDistrict: rawSldu && rawSldu !== "ZZZ" ? normalizeDistrict(rawSldu) : null,
    congressionalDistrict: stateMeta.code ? cdClean : null,
    tractGeoid: tractGeo?.GEOID || null,
    tractName: tractGeo?.NAME || null,
  };
}

interface ContestRow {
  office_key: string;
  tier: Tier;
  office_type: OfficeType;
  state: string;
  district_code: string;
  jurisdiction_name: string;
  office_label: string;
  election_year: number;
  certification_status: string;
  winner_name: string;
  winner_party: string | null;
  winner_votes: number | null;
  runner_up_name: string | null;
  runner_up_party: string | null;
  runner_up_votes: number | null;
  total_votes: number | null;
  margin_votes: number;
  margin_pct: number | null;
  source_name: string;
  source_url: string | null;
  candidates_json: string | null;
}

interface LegislatorRow {
  person_id: string;
  state: string;
  chamber: string;
  district_raw: string;
  district_norm: string;
  name: string;
  party: string | null;
  email: string | null;
  official_url: string | null;
}

interface ExecutiveRow {
  id: string;
  state: string;
  state_name: string;
  office: string;
  holder: string;
  party: string | null;
  official_url: string | null;
  source_url: string | null;
}

interface SchoolRow {
  nces_lea_id: string;
  name: string;
  finance_year: number | null;
  enrollment: number | null;
  total_revenue: number | null;
  federal_revenue: number | null;
  state_revenue: number | null;
  local_revenue: number | null;
  total_expenditure: number | null;
  per_pupil_spending: number | null;
  per_pupil_instruction: number | null;
  debt_outstanding: number | null;
}

interface FinanceRow {
  candidate_id: string;
  state: string;
  office: string;
  district: string | null;
  display_name: string;
  name_norm: string;
  party: string | null;
  incumbent_status: string | null;
  total_receipts: number | null;
  total_disbursements: number | null;
  cash_on_hand: number | null;
  individual_contributions: number | null;
  candidate_contributions: number | null;
  pac_support_spend: number;
  pac_oppose_spend: number;
  coverage_end_date: string | null;
}

interface AttendanceRow {
  bioguide_id: string;
  name: string;
  party: string | null;
  state: string;
  chamber: string;
  votes_cast: number;
  votes_missed: number;
  total_votes: number;
  attendance_pct: number;
}

const app = new Hono<{ Bindings: WorkerEnv }>();

app.use("/api/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

app.get("/api/health", async (c) => {
  const db = c.env.DB;
  const [counts, tightest, treasuryRow] = await Promise.all([
    db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM civic_contests) AS total_contests,
          (SELECT COUNT(*) FROM civic_legislators) AS total_legislators,
          (SELECT COUNT(*) FROM civic_school_districts) AS total_school_districts,
          (SELECT COUNT(*) FROM verified_pledges) AS total_verified_pledges,
          (SELECT COUNT(DISTINCT voter_hash) FROM verified_pledges) AS total_unique_voters,
          (SELECT COUNT(DISTINCT office_key) FROM verified_pledges) AS active_districts,
          (SELECT COUNT(*) FROM candidate_commitments WHERE status = 'publicly_committed') AS total_commitments,
          (SELECT COUNT(*) FROM accountability_receipts) AS total_receipts,
          (SELECT COUNT(*) FROM shared_rosters) AS total_rosters,
          (SELECT COUNT(*) FROM candidate_work_logs) AS total_work_logs`
      )
      .first<Record<string, number>>(),
    db
      .prepare(
        `SELECT office_label, state, margin_votes, election_year
         FROM civic_contests
         WHERE margin_votes > 0 AND runner_up_name IS NOT NULL AND total_votes >= 200
         ORDER BY margin_votes ASC
         LIMIT 1`
      )
      .first<{
        office_label: string;
        state: string;
        margin_votes: number;
        election_year: number;
      }>(),
    db
      .prepare(`SELECT value_json FROM civic_meta WHERE key = 'treasury_fy2026'`)
      .first<{ value_json: string }>(),
  ]);

  const payload: HealthStats = {
    ok: true,
    totalContests: counts?.total_contests ?? 0,
    totalLegislators: counts?.total_legislators ?? 0,
    totalSchoolDistricts: counts?.total_school_districts ?? 0,
    totalVerifiedPledges: counts?.total_verified_pledges ?? 0,
    totalUniqueVoters: counts?.total_unique_voters ?? 0,
    activeDistricts: counts?.active_districts ?? 0,
    totalCommitments: counts?.total_commitments ?? 0,
    totalReceipts: counts?.total_receipts ?? 0,
    totalRosters: counts?.total_rosters ?? 0,
    totalWorkLogs: counts?.total_work_logs ?? 0,
    tightestRace: tightest
      ? {
          officeLabel: tightest.office_label,
          state: tightest.state,
          marginVotes: tightest.margin_votes,
          electionYear: tightest.election_year,
        }
      : null,
    treasury: treasuryRow ? (JSON.parse(treasuryRow.value_json) as TreasurySnapshot) : null,
  };

  return c.json(payload);
});

// Real 2026 Competitive Scouting Card Specimen for Screen 1
app.get("/api/specimen", async (c) => {
  const db = c.env.DB;
  // Pick a real tight 2026/2024 U.S. House race that also has real FEC fundraising + PAC ad spend!
  const row = await db
    .prepare(
      `SELECT
         c.office_key, c.jurisdiction_name, c.state, c.district_code, c.election_year,
         c.margin_votes, c.winner_name, c.winner_party, c.runner_up_name,
         f.total_receipts, f.individual_contributions, f.pac_support_spend, f.pac_oppose_spend
       FROM civic_contests c
       JOIN civic_candidate_finance f
         ON f.state = c.state AND f.office = 'H' AND f.district = c.district_code
       WHERE c.office_type = 'us_house'
         AND c.margin_votes BETWEEN 500 AND 12000
         AND f.total_receipts > 1500000
         AND (f.pac_support_spend + f.pac_oppose_spend) > 100000
       ORDER BY c.margin_votes ASC
       LIMIT 1`
    )
    .first<{
      office_key: string;
      jurisdiction_name: string;
      state: string;
      district_code: string;
      election_year: number;
      margin_votes: number;
      winner_name: string;
      winner_party: string | null;
      runner_up_name: string | null;
      total_receipts: number;
      individual_contributions: number | null;
      pac_support_spend: number;
      pac_oppose_spend: number;
    }>();

  if (!row) {
    return c.json({ specimen: null });
  }

  const last = lastNameToken(row.winner_name);
  const [att, bloc, workCnt, thRow] = await Promise.all([
    db
      .prepare(
        `SELECT * FROM civic_member_attendance WHERE state = ? AND chamber = 'house'`
      )
      .bind(row.state)
      .all<AttendanceRow>(),
    db
      .prepare(`SELECT COUNT(DISTINCT voter_hash) AS n FROM verified_pledges WHERE office_key = ?`)
      .bind(row.office_key)
      .first<{ n: number }>(),
    db
      .prepare(`SELECT COUNT(*) AS n FROM candidate_work_logs WHERE office_key = ?`)
      .bind(row.office_key)
      .first<{ n: number }>(),
    db
      .prepare(
        `SELECT weekly_town_hall_pledged FROM candidate_profiles_live
         WHERE office_key = ? AND weekly_town_hall_pledged = 1 LIMIT 1`
      )
      .bind(row.office_key)
      .first<{ weekly_town_hall_pledged: number }>(),
  ]);

  const matchedAtt =
    (att.results || []).find((a) => last && normName(a.name).includes(last)) || null;
  const indPct =
    row.total_receipts > 0 && row.individual_contributions != null
      ? Math.round((row.individual_contributions / row.total_receipts) * 100)
      : null;

  const specimen: ScoutingSpecimen = {
    officeKey: row.office_key,
    jurisdictionName: row.jurisdiction_name,
    state: row.state,
    electionYear: row.election_year,
    marginVotes: row.margin_votes,
    winnerName: row.winner_name,
    winnerParty: row.winner_party,
    runnerUpName: row.runner_up_name,
    totalReceipts: row.total_receipts,
    individualSharePct: indPct,
    pacTotalSpend: Math.round((row.pac_support_spend || 0) + (row.pac_oppose_spend || 0)),
    attendancePct: matchedAtt?.attendance_pct ?? null,
    votesCast: matchedAtt?.votes_cast ?? null,
    totalVotesRecorded: matchedAtt?.total_votes ?? null,
    verifiedBlocCount: bloc?.n ?? 0,
    workLogCount: workCnt?.n ?? 0,
    weeklyTownHallPledged: Boolean(thRow?.weekly_town_hall_pledged),
  };

  return c.json({ specimen });
});

app.post("/api/power-map", async (c) => {
  const body = (await c.req.json().catch(() => null)) as { address?: string } | null;
  const address = body?.address?.trim();
  if (!address || address.length < 5) {
    return c.json(
      { error: "Enter a full U.S. street address (e.g., 410 Terry Ave N, Seattle, WA 98109)." },
      400
    );
  }

  let location: GeocodedLocation | null;
  try {
    location = await geocodeAddress(address);
  } catch (err) {
    console.error(JSON.stringify({ event: "geocode_error", error: String(err) }));
    return c.json(
      {
        error:
          "The U.S. Census Geocoder service timed out or was temporarily unavailable. Please retry in a moment.",
      },
      502
    );
  }

  if (!location || !location.state) {
    return c.json(
      {
        error:
          "No exact U.S. Census street match found. Include street number, street name, city, and state or ZIP (e.g., 200 E 2nd St, Austin, TX 78701).",
      },
      404
    );
  }

  const db = c.env.DB;
  const st = location.state;
  const cd2 = location.congressionalDistrict || "00";
  const sldl = location.stateHouseDistrict || "";
  const sldu = location.stateSenateDistrict || "";

  const houseKey = `US-HOUSE-${st}-${cd2}`;
  const sen1Key = `US-SEN-${st}-1`;
  const sen2Key = `US-SEN-${st}-2`;
  const presKey = `US-PRES-${st}`;
  const govKey = `STATE-GOV-${st}`;
  const stateHouseKey = sldl ? `STATE-HOUSE-${st}-${sldl}` : null;
  const stateSenateKey = sldu ? `STATE-SEN-${st}-${sldu}` : null;

  const countyClean = (location.countyName || "").replace(/\s+(County|Parish|Borough|Census Area)$/i, "").trim();
  const placeClean = (location.placeName || "").replace(/\s+(city|town|village|borough|CCD|CDP)$/i, "").trim();
  const schoolClean = (location.schoolDistrictName || "").trim();

  const [
    coreContestsRes,
    localCountyContest,
    localCityContest,
    localSchoolContest,
    stateHouseLegs,
    stateSenateLegs,
    governorExec,
    schoolProfileRow,
    voterLinksRow,
    treasuryRow,
    houseFinAgg,
    senateFinAgg,
  ] = await Promise.all([
    db
      .prepare(`SELECT * FROM civic_contests WHERE office_key IN (?, ?, ?, ?, ?, ?, ?)`)
      .bind(
        houseKey,
        sen1Key,
        sen2Key,
        presKey,
        govKey,
        stateHouseKey ?? "__none__",
        stateSenateKey ?? "__none__"
      )
      .all<ContestRow>(),
    countyClean
      ? db
          .prepare(
            `SELECT * FROM civic_contests
             WHERE state = ? AND office_type = 'county' AND LOWER(jurisdiction_name) LIKE ?
             ORDER BY margin_votes ASC LIMIT 1`
          )
          .bind(st, `%${countyClean.toLowerCase()}%`)
          .first<ContestRow>()
      : Promise.resolve(null),
    placeClean
      ? db
          .prepare(
            `SELECT * FROM civic_contests
             WHERE state = ? AND office_type = 'city' AND LOWER(jurisdiction_name) LIKE ?
             ORDER BY margin_votes ASC LIMIT 1`
          )
          .bind(st, `%${placeClean.toLowerCase()}%`)
          .first<ContestRow>()
      : Promise.resolve(null),
    schoolClean
      ? db
          .prepare(
            `SELECT * FROM civic_contests
             WHERE state = ? AND office_type = 'school_board' AND LOWER(jurisdiction_name) LIKE ?
             ORDER BY margin_votes ASC LIMIT 1`
          )
          .bind(st, `%${schoolClean.toLowerCase().split(" ")[0]}%`)
          .first<ContestRow>()
      : Promise.resolve(null),
    sldl
      ? db
          .prepare(
            `SELECT * FROM civic_legislators WHERE state = ? AND chamber = 'lower' AND district_norm = ? LIMIT 3`
          )
          .bind(st, sldl)
          .all<LegislatorRow>()
      : Promise.resolve({ results: [] as LegislatorRow[] }),
    sldu
      ? db
          .prepare(
            `SELECT * FROM civic_legislators WHERE state = ? AND chamber = 'upper' AND district_norm = ? LIMIT 3`
          )
          .bind(st, sldu)
          .all<LegislatorRow>()
      : Promise.resolve({ results: [] as LegislatorRow[] }),
    db.prepare(`SELECT * FROM civic_executives WHERE state = ? LIMIT 1`).bind(st).first<ExecutiveRow>(),
    location.schoolDistrictGeoid
      ? db
          .prepare(`SELECT * FROM civic_school_districts WHERE nces_lea_id = ? LIMIT 1`)
          .bind(location.schoolDistrictGeoid)
          .first<SchoolRow>()
      : Promise.resolve(null),
    db
      .prepare(`SELECT * FROM civic_voter_links WHERE state = ? LIMIT 1`)
      .bind(st)
      .first<{
        state: string;
        check_registration_url: string | null;
        register_url: string | null;
        polling_place_url: string | null;
        mail_ballot_url: string | null;
        voter_id_url: string | null;
      }>(),
    db.prepare(`SELECT value_json FROM civic_meta WHERE key = 'treasury_fy2026'`).first<{ value_json: string }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS cnt, COALESCE(SUM(total_receipts), 0) AS raised,
                COALESCE(SUM(pac_support_spend + pac_oppose_spend), 0) AS pac
         FROM civic_candidate_finance WHERE state = ? AND office = 'H' AND district = ?`
      )
      .bind(st, cd2)
      .first<{ cnt: number; raised: number; pac: number }>(),
    db
      .prepare(
        `SELECT COUNT(*) AS cnt, COALESCE(SUM(total_receipts), 0) AS raised,
                COALESCE(SUM(pac_support_spend + pac_oppose_spend), 0) AS pac
         FROM civic_candidate_finance WHERE state = ? AND office = 'S'`
      )
      .bind(st)
      .first<{ cnt: number; raised: number; pac: number }>(),
  ]);

  const contestMap = new Map<string, ContestRow>();
  for (const r of coreContestsRes.results || []) {
    contestMap.set(r.office_key, r);
  }

  const countContestCandidates = (cRow?: ContestRow | null): number => {
    if (!cRow?.candidates_json) return 0;
    try {
      return (JSON.parse(cRow.candidates_json) as CandidateResult[]).length;
    } catch {
      return 0;
    }
  };

  const schoolFinance: SchoolFinanceProfile | null = schoolProfileRow
    ? {
        ncesLeaId: schoolProfileRow.nces_lea_id,
        name: schoolProfileRow.name,
        financeYear: schoolProfileRow.finance_year,
        enrollment: schoolProfileRow.enrollment,
        totalRevenue: schoolProfileRow.total_revenue,
        federalRevenue: schoolProfileRow.federal_revenue,
        stateRevenue: schoolProfileRow.state_revenue,
        localRevenue: schoolProfileRow.local_revenue,
        totalExpenditure: schoolProfileRow.total_expenditure,
        perPupilSpending: schoolProfileRow.per_pupil_spending,
        perPupilInstruction: schoolProfileRow.per_pupil_instruction,
        debtOutstanding: schoolProfileRow.debt_outstanding,
      }
    : null;

  const rawOffices: Array<
    Omit<PowerStackOffice, "verifiedBlocCount" | "thresholdPct" | "status" | "candidateCommitmentCount">
  > = [];

  // 1. LOCAL: School Board
  if (location.schoolDistrictName) {
    const sc = localSchoolContest;
    const schoolKey =
      sc?.office_key || `LOCAL-${st}-SCHOOL-${location.schoolDistrictGeoid || slugify(location.schoolDistrictName)}`;
    rawOffices.push({
      officeKey: schoolKey,
      tier: "local",
      officeType: "school_board",
      state: st,
      districtCode: location.schoolDistrictGeoid || slugify(location.schoolDistrictName),
      jurisdictionName: location.schoolDistrictName,
      officeLabel: sc ? sc.office_label : `${location.schoolDistrictName} — School Board`,
      incumbentName: sc?.winner_name || null,
      incumbentParty: sc?.winner_party || "Nonpartisan",
      incumbentEmail: null,
      incumbentUrl: null,
      electionYear: sc?.election_year ?? null,
      certificationStatus: sc?.certification_status ?? null,
      winnerName: sc?.winner_name ?? null,
      winnerParty: sc?.winner_party ?? null,
      winnerVotes: sc?.winner_votes ?? null,
      runnerUpName: sc?.runner_up_name ?? null,
      runnerUpParty: sc?.runner_up_party ?? null,
      runnerUpVotes: sc?.runner_up_votes ?? null,
      totalVotes: sc?.total_votes ?? null,
      marginVotes: sc?.margin_votes ?? null,
      marginPct: sc?.margin_pct ?? null,
      sourceName:
        sc?.source_name ??
        (schoolFinance
          ? "U.S. Census Bureau F-33 / NCES School System Profile"
          : "U.S. Census Bureau School District Layer"),
      sourceUrl: sc?.source_url ?? null,
      candidateCount: countContestCandidates(sc),
      totalCampaignRaised: null,
      totalPacAdSpend: null,
      schoolFinance,
    });
  }

  // 2. LOCAL: City / Municipality
  if (location.placeName) {
    const cc = localCityContest;
    const cityKey = cc?.office_key || `LOCAL-${st}-CITY-${location.placeGeoid || slugify(location.placeName)}`;
    const cleanCityDisplay = location.placeName.replace(
      /\s+(city|town|village|borough)$/i,
      (_, kind: string) => ` ${kind.charAt(0).toUpperCase()}${kind.slice(1).toLowerCase()}`
    );
    const cityHeadline = /\b(City|Town|Village|Borough)\b/.test(cleanCityDisplay)
      ? cleanCityDisplay.replace(/^(.*)\s+(City|Town|Village|Borough)$/, "$2 of $1")
      : cleanCityDisplay;
    rawOffices.push({
      officeKey: cityKey,
      tier: "local",
      officeType: "city",
      state: st,
      districtCode: location.placeGeoid || slugify(location.placeName),
      jurisdictionName: `${cityHeadline}, ${st}`,
      officeLabel: cc ? cc.office_label : `${cityHeadline} — Mayor & City Council`,
      incumbentName: cc?.winner_name || (st === "DC" && governorExec ? governorExec.holder : null),
      incumbentParty: cc?.winner_party || (st === "DC" && governorExec ? governorExec.party : null),
      incumbentEmail: null,
      incumbentUrl: st === "DC" && governorExec ? governorExec.official_url : null,
      electionYear: cc?.election_year ?? null,
      certificationStatus: cc?.certification_status ?? null,
      winnerName: cc?.winner_name ?? null,
      winnerParty: cc?.winner_party ?? null,
      winnerVotes: cc?.winner_votes ?? null,
      runnerUpName: cc?.runner_up_name ?? null,
      runnerUpParty: cc?.runner_up_party ?? null,
      runnerUpVotes: cc?.runner_up_votes ?? null,
      totalVotes: cc?.total_votes ?? null,
      marginVotes: cc?.margin_votes ?? null,
      marginPct: cc?.margin_pct ?? null,
      sourceName: cc?.source_name ?? "U.S. Census Bureau Incorporated Places Layer",
      sourceUrl: cc?.source_url ?? null,
      candidateCount: countContestCandidates(cc),
      totalCampaignRaised: null,
      totalPacAdSpend: null,
    });
  }

  // 3. LOCAL: County
  if (location.countyName && st !== "DC") {
    const co = localCountyContest;
    const countyKey = co?.office_key || `LOCAL-${st}-COUNTY-${location.countyGeoid || slugify(location.countyName)}`;
    rawOffices.push({
      officeKey: countyKey,
      tier: "local",
      officeType: "county",
      state: st,
      districtCode: location.countyGeoid || slugify(location.countyName),
      jurisdictionName: `${location.countyName}, ${st}`,
      officeLabel: co ? co.office_label : `${location.countyName} — County Board / Commission`,
      incumbentName: co?.winner_name ?? null,
      incumbentParty: co?.winner_party ?? null,
      incumbentEmail: null,
      incumbentUrl: null,
      electionYear: co?.election_year ?? null,
      certificationStatus: co?.certification_status ?? null,
      winnerName: co?.winner_name ?? null,
      winnerParty: co?.winner_party ?? null,
      winnerVotes: co?.winner_votes ?? null,
      runnerUpName: co?.runner_up_name ?? null,
      runnerUpParty: co?.runner_up_party ?? null,
      runnerUpVotes: co?.runner_up_votes ?? null,
      totalVotes: co?.total_votes ?? null,
      marginVotes: co?.margin_votes ?? null,
      marginPct: co?.margin_pct ?? null,
      sourceName: co?.source_name ?? "U.S. Census Bureau Counties Layer",
      sourceUrl: co?.source_url ?? null,
      candidateCount: countContestCandidates(co),
      totalCampaignRaised: null,
      totalPacAdSpend: null,
    });
  }

  // 4. STATE: State House
  if (sldl && stateHouseKey) {
    const cRow = contestMap.get(stateHouseKey);
    const legs = stateHouseLegs.results || [];
    const matchedLeg =
      (cRow?.winner_name
        ? legs.find((l) =>
            l.name.toLowerCase().includes(cRow.winner_name.split(/\s+/).pop()?.toLowerCase() || "__")
          )
        : null) || (cRow ? null : legs[0] || null);
    rawOffices.push({
      officeKey: stateHouseKey,
      tier: "state",
      officeType: "state_house",
      state: st,
      districtCode: sldl,
      jurisdictionName: `${location.stateName} State House District ${sldl}`,
      officeLabel: cRow ? cRow.office_label : `${location.stateName} State House — District ${sldl}`,
      incumbentName: cRow?.winner_name || (legs.length > 0 ? legs.map((l) => l.name).join(" / ") : null),
      incumbentParty: cRow?.winner_party || matchedLeg?.party || legs[0]?.party || null,
      incumbentEmail: matchedLeg?.email || null,
      incumbentUrl: matchedLeg?.official_url || legs[0]?.official_url || null,
      electionYear: cRow?.election_year ?? null,
      certificationStatus: cRow?.certification_status ?? null,
      winnerName: cRow?.winner_name ?? null,
      winnerParty: cRow?.winner_party ?? null,
      winnerVotes: cRow?.winner_votes ?? null,
      runnerUpName: cRow?.runner_up_name ?? null,
      runnerUpParty: cRow?.runner_up_party ?? null,
      runnerUpVotes: cRow?.runner_up_votes ?? null,
      totalVotes: cRow?.total_votes ?? null,
      marginVotes: cRow?.margin_votes ?? null,
      marginPct: cRow?.margin_pct ?? null,
      sourceName: cRow?.source_name ?? "OpenStates / Official State Legislature Roster",
      sourceUrl: cRow?.source_url ?? matchedLeg?.official_url ?? legs[0]?.official_url ?? null,
      candidateCount: Math.max(countContestCandidates(cRow), legs.length),
      totalCampaignRaised: null,
      totalPacAdSpend: null,
    });
  }

  // 5. STATE: State Senate
  if (sldu && stateSenateKey) {
    const cRow = contestMap.get(stateSenateKey);
    const legs = stateSenateLegs.results || [];
    const matchedLeg =
      (cRow?.winner_name
        ? legs.find((l) =>
            l.name.toLowerCase().includes(cRow.winner_name.split(/\s+/).pop()?.toLowerCase() || "__")
          )
        : null) || (cRow ? null : legs[0] || null);
    rawOffices.push({
      officeKey: stateSenateKey,
      tier: "state",
      officeType: "state_senate",
      state: st,
      districtCode: sldu,
      jurisdictionName: `${location.stateName} State Senate District ${sldu}`,
      officeLabel: cRow ? cRow.office_label : `${location.stateName} State Senate — District ${sldu}`,
      incumbentName: cRow?.winner_name || (legs.length > 0 ? legs.map((l) => l.name).join(" / ") : null),
      incumbentParty: cRow?.winner_party || matchedLeg?.party || legs[0]?.party || null,
      incumbentEmail: matchedLeg?.email || null,
      incumbentUrl: matchedLeg?.official_url || legs[0]?.official_url || null,
      electionYear: cRow?.election_year ?? null,
      certificationStatus: cRow?.certification_status ?? null,
      winnerName: cRow?.winner_name ?? null,
      winnerParty: cRow?.winner_party ?? null,
      winnerVotes: cRow?.winner_votes ?? null,
      runnerUpName: cRow?.runner_up_name ?? null,
      runnerUpParty: cRow?.runner_up_party ?? null,
      runnerUpVotes: cRow?.runner_up_votes ?? null,
      totalVotes: cRow?.total_votes ?? null,
      marginVotes: cRow?.margin_votes ?? null,
      marginPct: cRow?.margin_pct ?? null,
      sourceName: cRow?.source_name ?? "OpenStates / Official State Legislature Roster",
      sourceUrl: cRow?.source_url ?? matchedLeg?.official_url ?? legs[0]?.official_url ?? null,
      candidateCount: Math.max(countContestCandidates(cRow), legs.length),
      totalCampaignRaised: null,
      totalPacAdSpend: null,
    });
  }

  // 6. STATE: Governor
  if (st !== "DC") {
    const cRow = contestMap.get(govKey);
    rawOffices.push({
      officeKey: govKey,
      tier: "state",
      officeType: "governor",
      state: st,
      districtCode: st,
      jurisdictionName: `State of ${location.stateName}`,
      officeLabel: `Governor of ${location.stateName}`,
      incumbentName: cRow?.winner_name || governorExec?.holder || null,
      incumbentParty: cRow?.winner_party || governorExec?.party || null,
      incumbentEmail: null,
      incumbentUrl: governorExec?.official_url || null,
      electionYear: cRow?.election_year ?? null,
      certificationStatus: cRow?.certification_status ?? null,
      winnerName: cRow?.winner_name ?? null,
      winnerParty: cRow?.winner_party ?? null,
      winnerVotes: cRow?.winner_votes ?? null,
      runnerUpName: cRow?.runner_up_name ?? null,
      runnerUpParty: cRow?.runner_up_party ?? null,
      runnerUpVotes: cRow?.runner_up_votes ?? null,
      totalVotes: cRow?.total_votes ?? null,
      marginVotes: cRow?.margin_votes ?? null,
      marginPct: cRow?.margin_pct ?? null,
      sourceName: cRow?.source_name ?? "National Governors Association / USAGov",
      sourceUrl: cRow?.source_url ?? governorExec?.source_url ?? null,
      candidateCount: Math.max(countContestCandidates(cRow), governorExec ? 1 : 0),
      totalCampaignRaised: null,
      totalPacAdSpend: null,
    });
  }

  // 7. NATIONAL: U.S. House
  const houseContest = contestMap.get(houseKey);
  if (houseContest) {
    rawOffices.push({
      officeKey: houseContest.office_key,
      tier: "national",
      officeType: "us_house",
      state: st,
      districtCode: cd2,
      jurisdictionName: houseContest.jurisdiction_name,
      officeLabel: houseContest.office_label,
      incumbentName: houseContest.winner_name,
      incumbentParty: houseContest.winner_party,
      incumbentEmail: null,
      incumbentUrl: "https://www.house.gov/representatives",
      electionYear: houseContest.election_year,
      certificationStatus: houseContest.certification_status,
      winnerName: houseContest.winner_name,
      winnerParty: houseContest.winner_party,
      winnerVotes: houseContest.winner_votes,
      runnerUpName: houseContest.runner_up_name,
      runnerUpParty: houseContest.runner_up_party,
      runnerUpVotes: houseContest.runner_up_votes,
      totalVotes: houseContest.total_votes,
      marginVotes: houseContest.margin_votes,
      marginPct: houseContest.margin_pct,
      sourceName: houseContest.source_name,
      sourceUrl: houseContest.source_url,
      candidateCount: Math.max(countContestCandidates(houseContest), houseFinAgg?.cnt ?? 0),
      totalCampaignRaised: houseFinAgg && houseFinAgg.raised > 0 ? Math.round(houseFinAgg.raised) : null,
      totalPacAdSpend: houseFinAgg && houseFinAgg.pac > 0 ? Math.round(houseFinAgg.pac) : null,
    });
  }

  // 8. NATIONAL: U.S. Senate (Both seats)
  for (const sk of [sen1Key, sen2Key]) {
    const sc = contestMap.get(sk);
    if (sc) {
      rawOffices.push({
        officeKey: sc.office_key,
        tier: "national",
        officeType: "us_senate",
        state: st,
        districtCode: sc.district_code,
        jurisdictionName: sc.jurisdiction_name,
        officeLabel: sc.office_label,
        incumbentName: sc.winner_name,
        incumbentParty: sc.winner_party,
        incumbentEmail: null,
        incumbentUrl: "https://www.senate.gov/senators/",
        electionYear: sc.election_year,
        certificationStatus: sc.certification_status,
        winnerName: sc.winner_name,
        winnerParty: sc.winner_party,
        winnerVotes: sc.winner_votes,
        runnerUpName: sc.runner_up_name,
        runnerUpParty: sc.runner_up_party,
        runnerUpVotes: sc.runner_up_votes,
        totalVotes: sc.total_votes,
        marginVotes: sc.margin_votes,
        marginPct: sc.margin_pct,
        sourceName: sc.source_name,
        sourceUrl: sc.source_url,
        candidateCount: Math.max(countContestCandidates(sc), senateFinAgg?.cnt ?? 0),
        totalCampaignRaised:
          sk === sen1Key && senateFinAgg && senateFinAgg.raised > 0
            ? Math.round(senateFinAgg.raised)
            : null,
        totalPacAdSpend:
          sk === sen1Key && senateFinAgg && senateFinAgg.pac > 0
            ? Math.round(senateFinAgg.pac)
            : null,
      });
    }
  }

  // 9. NATIONAL: U.S. President (State Electoral Margin)
  const presContest = contestMap.get(presKey);
  if (presContest) {
    rawOffices.push({
      officeKey: presContest.office_key,
      tier: "national",
      officeType: "president",
      state: st,
      districtCode: st,
      jurisdictionName: presContest.jurisdiction_name,
      officeLabel: presContest.office_label,
      incumbentName: presContest.winner_name,
      incumbentParty: presContest.winner_party,
      incumbentEmail: null,
      incumbentUrl: "https://www.whitehouse.gov/",
      electionYear: presContest.election_year,
      certificationStatus: presContest.certification_status,
      winnerName: presContest.winner_name,
      winnerParty: presContest.winner_party,
      winnerVotes: presContest.winner_votes,
      runnerUpName: presContest.runner_up_name,
      runnerUpParty: presContest.runner_up_party,
      runnerUpVotes: presContest.runner_up_votes,
      totalVotes: presContest.total_votes,
      marginVotes: presContest.margin_votes,
      marginPct: presContest.margin_pct,
      sourceName: presContest.source_name,
      sourceUrl: presContest.source_url,
      candidateCount: countContestCandidates(presContest),
      totalCampaignRaised: null,
      totalPacAdSpend: null,
    });
  }

  const officeKeys = rawOffices.map((o) => o.officeKey);
  const placeholders = officeKeys.map(() => "?").join(",");

  const [pledgeCountsRes, commitCountsRes, fogRes] = await Promise.all([
    officeKeys.length
      ? db
          .prepare(
            `SELECT office_key, COUNT(DISTINCT voter_hash) AS bloc_count
             FROM verified_pledges WHERE office_key IN (${placeholders}) GROUP BY office_key`
          )
          .bind(...officeKeys)
          .all<{ office_key: string; bloc_count: number }>()
      : Promise.resolve({ results: [] as { office_key: string; bloc_count: number }[] }),
    officeKeys.length
      ? db
          .prepare(
            `SELECT office_key, COUNT(*) AS commit_count
             FROM candidate_commitments
             WHERE status = 'publicly_committed' AND office_key IN (${placeholders})
             GROUP BY office_key`
          )
          .bind(...officeKeys)
          .all<{ office_key: string; commit_count: number }>()
      : Promise.resolve({ results: [] as { office_key: string; commit_count: number }[] }),
    db
      .prepare(
        `SELECT tract_geoid, COALESCE(MAX(tract_name), tract_geoid) AS tract_name,
                office_key, MAX(jurisdiction_name) AS jurisdiction_name, state,
                AVG(lat) AS lat, AVG(lng) AS lng, COUNT(DISTINCT voter_hash) AS verified_count
         FROM verified_pledges
         WHERE state = ? AND lat IS NOT NULL AND lng IS NOT NULL
         GROUP BY tract_geoid, office_key, state
         ORDER BY verified_count DESC LIMIT 200`
      )
      .bind(st)
      .all<{
        tract_geoid: string;
        tract_name: string;
        office_key: string;
        jurisdiction_name: string;
        state: string;
        lat: number;
        lng: number;
        verified_count: number;
      }>(),
  ]);

  const blocMap = new Map<string, number>();
  for (const r of pledgeCountsRes.results || []) blocMap.set(r.office_key, r.bloc_count);
  const commitMap = new Map<string, number>();
  for (const r of commitCountsRes.results || []) commitMap.set(r.office_key, r.commit_count);

  const offices: PowerStackOffice[] = rawOffices.map((o) => {
    const verifiedBlocCount = blocMap.get(o.officeKey) ?? 0;
    const { thresholdPct, status } = computeStatus(verifiedBlocCount, o.marginVotes);
    return {
      ...o,
      verifiedBlocCount,
      thresholdPct,
      status,
      candidateCommitmentCount: commitMap.get(o.officeKey) ?? 0,
    };
  });

  const voterLinks: VoterLinks | null = voterLinksRow
    ? {
        state: voterLinksRow.state,
        checkRegistrationUrl: voterLinksRow.check_registration_url,
        registerUrl: voterLinksRow.register_url,
        pollingPlaceUrl: voterLinksRow.polling_place_url,
        mailBallotUrl: voterLinksRow.mail_ballot_url,
        voterIdUrl: voterLinksRow.voter_id_url,
      }
    : null;

  const fogPoints: FogPoint[] = (fogRes.results || []).map((f) => ({
    tractGeoid: f.tract_geoid,
    tractName: f.tract_name,
    officeKey: f.office_key,
    jurisdictionName: f.jurisdiction_name,
    state: f.state,
    lat: f.lat,
    lng: f.lng,
    verifiedCount: f.verified_count,
  }));

  const response: PowerMapResponse = {
    location,
    offices,
    voterLinks,
    treasury: treasuryRow ? (JSON.parse(treasuryRow.value_json) as TreasurySnapshot) : null,
    fogPoints,
  };

  return c.json(response);
});

app.get("/api/office/:officeKey", async (c) => {
  const officeKey = c.req.param("officeKey");
  const officeType = (c.req.query("officeType") || "us_house") as OfficeType;
  const state = (c.req.query("state") || "").toUpperCase();
  const districtCode = c.req.query("districtCode") || "";
  const schoolLeaId = c.req.query("schoolLeaId") || "";
  const sessionToken = c.req.query("sessionToken") || "";

  const db = c.env.DB;

  const [
    contestRow,
    demandsRes,
    demandCountsRes,
    blocRow,
    clearedRes,
    commitmentsRes,
    liveProfilesRes,
    workLogsRes,
    draftCountsRes,
    fecFinanceRes,
    attendanceRes,
    schoolRow,
    treasuryRow,
    receiptsRes,
    fogRes,
  ] = await Promise.all([
    db.prepare(`SELECT * FROM civic_contests WHERE office_key = ? LIMIT 1`).bind(officeKey).first<ContestRow>(),
    db
      .prepare(
        `SELECT * FROM policy_demands
         WHERE office_key = ? OR (office_key IS NULL AND office_type = ?)
         ORDER BY is_custom ASC, created_at ASC`
      )
      .bind(officeKey, officeType)
      .all<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT demand_id, COUNT(DISTINCT voter_hash) AS n
         FROM verified_pledges WHERE office_key = ? GROUP BY demand_id`
      )
      .bind(officeKey)
      .all<{ demand_id: string; n: number }>(),
    db
      .prepare(`SELECT COUNT(DISTINCT voter_hash) AS n FROM verified_pledges WHERE office_key = ?`)
      .bind(officeKey)
      .first<{ n: number }>(),
    sessionToken
      ? db
          .prepare(`SELECT demand_id FROM brief_completions WHERE session_token = ? AND office_key = ?`)
          .bind(sessionToken, officeKey)
          .all<{ demand_id: string }>()
      : Promise.resolve({ results: [] as { demand_id: string }[] }),
    db
      .prepare(`SELECT * FROM candidate_commitments WHERE office_key = ? ORDER BY signed_at DESC`)
      .bind(officeKey)
      .all<{
        id: string;
        candidate_name: string;
        party: string | null;
        campaign_url: string | null;
        demand_ids_json: string;
        action_plan_summary: string;
        action_plan_url: string | null;
        status: "publicly_committed" | "declined";
        signed_at: string;
      }>(),
    db
      .prepare(`SELECT * FROM candidate_profiles_live WHERE office_key = ?`)
      .bind(officeKey)
      .all<{
        candidate_name: string;
        candidate_name_norm: string;
        party: string | null;
        campaign_url: string | null;
        policy_will_pass: string | null;
        policy_will_veto: string | null;
        weekly_town_hall_pledged: number;
        town_hall_schedule_url: string | null;
      }>(),
    db
      .prepare(`SELECT * FROM candidate_work_logs WHERE office_key = ? ORDER BY work_date DESC, created_at DESC LIMIT 60`)
      .bind(officeKey)
      .all<{
        id: string;
        office_key: string;
        candidate_name: string;
        category: WorkLogCategory;
        title: string;
        summary: string;
        proof_url: string;
        work_date: string;
      }>(),
    db
      .prepare(
        `SELECT candidate_name, COUNT(*) AS n FROM seat_draft_picks
         WHERE office_key = ? AND candidate_name != 'HOLDING_OUT'
         GROUP BY candidate_name`
      )
      .bind(officeKey)
      .all<{ candidate_name: string; n: number }>(),
    officeType === "us_house" && state
      ? db
          .prepare(
            `SELECT * FROM civic_candidate_finance
             WHERE state = ? AND office = 'H' AND district = ?
             ORDER BY COALESCE(total_receipts, 0) DESC LIMIT 12`
          )
          .bind(state, pad2(districtCode))
          .all<FinanceRow>()
      : officeType === "us_senate" && state
        ? db
            .prepare(
              `SELECT * FROM civic_candidate_finance
               WHERE state = ? AND office = 'S'
               ORDER BY COALESCE(total_receipts, 0) DESC LIMIT 12`
            )
            .bind(state)
            .all<FinanceRow>()
        : Promise.resolve({ results: [] as FinanceRow[] }),
    (officeType === "us_house" || officeType === "us_senate") && state
      ? db
          .prepare(`SELECT * FROM civic_member_attendance WHERE state = ? AND chamber = ?`)
          .bind(state, officeType === "us_house" ? "house" : "senate")
          .all<AttendanceRow>()
      : Promise.resolve({ results: [] as AttendanceRow[] }),
    schoolLeaId
      ? db.prepare(`SELECT * FROM civic_school_districts WHERE nces_lea_id = ? LIMIT 1`).bind(schoolLeaId).first<SchoolRow>()
      : Promise.resolve(null),
    db.prepare(`SELECT value_json FROM civic_meta WHERE key = 'treasury_fy2026'`).first<{ value_json: string }>(),
    db
      .prepare(
        `SELECT r.*, d.title AS demand_title
         FROM accountability_receipts r
         LEFT JOIN policy_demands d ON d.id = r.demand_id
         WHERE r.office_key = ?
         ORDER BY r.recorded_at DESC`
      )
      .bind(officeKey)
      .all<{
        id: string;
        office_key: string;
        demand_id: string;
        demand_title: string | null;
        official_name: string;
        status: "in_progress" | "delivered" | "broken";
        summary: string;
        proof_url: string;
        recorded_at: string;
      }>(),
    db
      .prepare(
        `SELECT tract_geoid, COALESCE(MAX(tract_name), tract_geoid) AS tract_name,
                office_key, MAX(jurisdiction_name) AS jurisdiction_name, state,
                AVG(lat) AS lat, AVG(lng) AS lng, COUNT(DISTINCT voter_hash) AS verified_count
         FROM verified_pledges
         WHERE office_key = ? AND lat IS NOT NULL AND lng IS NOT NULL
         GROUP BY tract_geoid, office_key, state`
      )
      .bind(officeKey)
      .all<{
        tract_geoid: string;
        tract_name: string;
        office_key: string;
        jurisdiction_name: string;
        state: string;
        lat: number;
        lng: number;
        verified_count: number;
      }>(),
  ]);

  const demandCountMap = new Map<string, number>();
  for (const r of demandCountsRes.results || []) demandCountMap.set(r.demand_id, r.n);
  const clearedSet = new Set((clearedRes.results || []).map((r) => r.demand_id));
  const treasury = treasuryRow ? (JSON.parse(treasuryRow.value_json) as TreasurySnapshot) : null;

  const demands: PolicyDemand[] = (demandsRes.results || []).map((row) => {
    const id = String(row.id);
    let dynamicBaseline: PolicyDemand["dynamicBaseline"] = null;

    if (officeType === "school_board" && schoolRow && schoolRow.total_revenue) {
      const rev = schoolRow.total_revenue;
      const locPct = schoolRow.local_revenue ? Math.round((schoolRow.local_revenue / rev) * 100) : 0;
      const stPct = schoolRow.state_revenue ? Math.round((schoolRow.state_revenue / rev) * 100) : 0;
      const fedPct = schoolRow.federal_revenue ? Math.round((schoolRow.federal_revenue / rev) * 100) : 0;
      dynamicBaseline = {
        label: `YOUR DISTRICT LIVE BASELINE: ${schoolRow.name}`,
        metrics: [
          { label: "Enrollment", value: schoolRow.enrollment ? schoolRow.enrollment.toLocaleString("en-US") : "N/A" },
          { label: "Annual Revenue", value: formatUsdCompact(schoolRow.total_revenue) },
          { label: "Per-Pupil Spend", value: schoolRow.per_pupil_spending ? `$${schoolRow.per_pupil_spending.toLocaleString("en-US")}` : "N/A" },
          { label: "Funding Split (Loc/St/Fed)", value: `${locPct}% / ${stPct}% / ${fedPct}%` },
        ],
        source: `U.S. Census F-33 / NCES FY${schoolRow.finance_year || 2024} (LEA ${schoolRow.nces_lea_id})`,
      };
    } else if ((officeType === "us_house" || officeType === "us_senate" || officeType === "president") && treasury) {
      dynamicBaseline = {
        label: `OFFICIAL FY${treasury.fiscal_year} U.S. TREASURY BASELINE`,
        metrics: [
          { label: "FY2026 Outlays", value: formatUsdCompact(treasury.fy_summary.outlays_usd) },
          { label: "FY2026 Receipts", value: formatUsdCompact(treasury.fy_summary.receipts_usd) },
          { label: "Annual Deficit", value: formatUsdCompact(treasury.fy_summary.deficit_usd) },
          { label: "Total Public Debt", value: formatUsdCompact(treasury.debt.total_public_debt_usd) },
        ],
        source: `${treasury.source} (${treasury.debt.record_date})`,
      };
    }

    return {
      id,
      officeKey: row.office_key ? String(row.office_key) : null,
      officeType: String(row.office_type) as OfficeType,
      tier: String(row.tier) as Tier,
      title: String(row.title),
      deliverable: String(row.deliverable),
      metricTarget: String(row.metric_target),
      statutoryAuthority: String(row.statutory_authority),
      baselineHeadline: String(row.baseline_headline),
      baselineDetail: String(row.baseline_detail),
      baselineSource: String(row.baseline_source),
      steelmanTradeoff: String(row.steelman_tradeoff),
      guardrail: String(row.guardrail),
      quizQuestion: String(row.quiz_question),
      quizOptions: JSON.parse(String(row.quiz_options_json)) as string[],
      quizExplanation: String(row.quiz_explanation),
      isCustom: Number(row.is_custom) === 1,
      pledgeCount: demandCountMap.get(id) ?? 0,
      clearedBySession: clearedSet.has(id),
      dynamicBaseline,
    };
  });

  demands.sort((a, b) => b.pledgeCount - a.pledgeCount || Number(a.isCustom) - Number(b.isCustom));

  // Build Rich Candidate Scouting Board (merging certified results, FEC finance + Super PAC ads,
  // 119th Congress floor attendance, live candidate policy slates + town halls, work logs, and draft counts)
  const financeRows = fecFinanceRes.results || [];
  const attendanceRows = attendanceRes.results || [];

  const matchFinance = (name: string): FinanceRow | null => {
    const n = normName(name);
    const last = lastNameToken(name);
    return (
      financeRows.find((f) => f.name_norm === n) ||
      financeRows.find((f) => last && last.length >= 3 && f.name_norm.includes(last)) ||
      null
    );
  };

  const matchAttendance = (name: string): AttendanceRow | null => {
    const last = lastNameToken(name);
    if (!last || last.length < 3) return null;
    return attendanceRows.find((a) => normName(a.name).includes(last)) || null;
  };

  const makeEmptyRow = (
    name: string,
    party: string,
    role: CandidateLedgerRow["role"],
    lastVotes: number | null
  ): CandidateLedgerRow => {
    const fin = matchFinance(name);
    const att = matchAttendance(name);
    const indPct =
      fin && fin.total_receipts && fin.total_receipts > 0 && fin.individual_contributions != null
        ? Math.min(100, Math.round((fin.individual_contributions / fin.total_receipts) * 100))
        : null;
    return {
      name,
      party: party || fin?.party || "Nonpartisan",
      role,
      lastVotes,
      status: "no_commitment",
      committedDemandIds: [],
      actionPlanSummary: null,
      actionPlanUrl: null,
      campaignUrl: null,
      signedAt: null,
      totalReceipts: fin?.total_receipts ?? null,
      totalDisbursements: fin?.total_disbursements ?? null,
      individualSharePct: indPct,
      pacSupportSpend: fin?.pac_support_spend ?? 0,
      pacOpposeSpend: fin?.pac_oppose_spend ?? 0,
      coverageEndDate: fin?.coverage_end_date ?? null,
      attendancePct: att?.attendance_pct ?? null,
      votesCast: att?.votes_cast ?? null,
      totalVotesRecorded: att?.total_votes ?? null,
      policyWillPass: null,
      policyWillVeto: null,
      weeklyTownHallPledged: false,
      townHallScheduleUrl: null,
      workLogs: [],
      neighborDraftCount: 0,
    };
  };

  const candidateMap = new Map<string, CandidateLedgerRow>();

  const findExistingKey = (name: string): string | null => {
    const exact = normName(name);
    if (candidateMap.has(exact)) return exact;
    const last = lastNameToken(name);
    if (last.length >= 4) {
      for (const [k, v] of candidateMap.entries()) {
        if (lastNameToken(v.name) === last) return k;
      }
    }
    return null;
  };

  if (contestRow?.candidates_json) {
    const parsed = JSON.parse(contestRow.candidates_json) as CandidateResult[];
    parsed.forEach((cand, idx) => {
      const k = normName(cand.name);
      candidateMap.set(
        k,
        makeEmptyRow(cand.name, cand.party || "Nonpartisan", idx === 0 ? "incumbent" : "prior_nominee", cand.votes)
      );
    });
  }

  // Add active 2026 FEC candidates with real fundraising or PAC spend not already in contest results
  for (const fin of financeRows) {
    const existingK = findExistingKey(fin.display_name);
    if (!existingK) {
      const isInc = (fin.incumbent_status || "").toLowerCase().includes("incumbent");
      candidateMap.set(
        fin.name_norm,
        makeEmptyRow(fin.display_name, fin.party || "Independent", isInc ? "incumbent" : "filed_2026", null)
      );
    }
  }

  // Merge live candidate commitments
  for (const com of commitmentsRes.results || []) {
    const existingK = findExistingKey(com.candidate_name);
    const demandIds = JSON.parse(com.demand_ids_json) as string[];
    const row =
      (existingK ? candidateMap.get(existingK) : null) ||
      makeEmptyRow(com.candidate_name, com.party || "Independent", "signatory", null);
    row.status = com.status;
    row.committedDemandIds = demandIds;
    row.actionPlanSummary = com.action_plan_summary;
    row.actionPlanUrl = com.action_plan_url;
    row.campaignUrl = com.campaign_url || row.campaignUrl;
    row.signedAt = com.signed_at;
    candidateMap.set(existingK || normName(com.candidate_name), row);
  }

  // Merge live candidate profiles (Policy Slate Pass/Veto + Weekly Town Hall Pledge)
  for (const prof of liveProfilesRes.results || []) {
    const existingK = findExistingKey(prof.candidate_name);
    const row =
      (existingK ? candidateMap.get(existingK) : null) ||
      makeEmptyRow(prof.candidate_name, prof.party || "Independent", "signatory", null);
    row.policyWillPass = prof.policy_will_pass;
    row.policyWillVeto = prof.policy_will_veto;
    row.weeklyTownHallPledged = prof.weekly_town_hall_pledged === 1;
    row.townHallScheduleUrl = prof.town_hall_schedule_url;
    row.campaignUrl = prof.campaign_url || row.campaignUrl;
    candidateMap.set(existingK || prof.candidate_name_norm, row);
  }

  // Merge "Doing The Work Now" proof-of-work logs
  for (const wl of workLogsRes.results || []) {
    const existingK = findExistingKey(wl.candidate_name);
    const row =
      (existingK ? candidateMap.get(existingK) : null) ||
      makeEmptyRow(wl.candidate_name, "Independent", "challenger", null);
    row.workLogs.push({
      id: wl.id,
      officeKey: wl.office_key,
      candidateName: wl.candidate_name,
      category: wl.category,
      title: wl.title,
      summary: wl.summary,
      proofUrl: wl.proof_url,
      workDate: wl.work_date,
    });
    candidateMap.set(existingK || normName(wl.candidate_name), row);
  }

  // Merge neighbor draft counts
  for (const dp of draftCountsRes.results || []) {
    const existingK = findExistingKey(dp.candidate_name);
    if (existingK) {
      const row = candidateMap.get(existingK);
      if (row) row.neighborDraftCount += dp.n;
    }
  }

  const candidates = Array.from(candidateMap.values()).sort((a, b) => {
    const score = (r: CandidateLedgerRow) =>
      (r.status === "publicly_committed" ? 4 : 0) +
      (r.weeklyTownHallPledged ? 2 : 0) +
      (r.workLogs.length > 0 ? 2 : 0);
    return (
      score(b) - score(a) ||
      b.neighborDraftCount - a.neighborDraftCount ||
      (b.lastVotes ?? -1) - (a.lastVotes ?? -1) ||
      (b.totalReceipts ?? -1) - (a.totalReceipts ?? -1)
    );
  });

  // Real 119th Congress Roll-Call Votes
  let congressVotes: CongressVoteRecord[] = [];
  if ((officeType === "us_house" || officeType === "us_senate") && state) {
    const chamber = officeType === "us_house" ? "house" : "senate";
    const [membersRes, votesRes] = await Promise.all([
      db
        .prepare(`SELECT bioguide_id, name, party FROM civic_congress_members WHERE state = ? AND chamber = ?`)
        .bind(state, chamber)
        .all<{ bioguide_id: string; name: string; party: string | null }>(),
      db
        .prepare(`SELECT * FROM civic_congress_votes WHERE chamber = ? ORDER BY vote_date DESC LIMIT 10`)
        .bind(chamber)
        .all<{
          vote_id: string;
          chamber: string;
          vote_date: string;
          bill_code: string | null;
          title: string;
          result: string;
          yeas: number;
          nays: number;
          source_url: string | null;
          member_votes_json: string;
        }>(),
    ]);

    const winnerLast = lastNameToken(contestRow?.winner_name || "");
    const matchedMember =
      (membersRes.results || []).find((m) => winnerLast && normName(m.name).includes(winnerLast)) ||
      (membersRes.results || [])[0] ||
      null;

    congressVotes = (votesRes.results || []).map((v) => {
      const mv = JSON.parse(v.member_votes_json) as Record<string, string>;
      return {
        voteId: v.vote_id,
        chamber: v.chamber,
        voteDate: v.vote_date,
        billCode: v.bill_code,
        title: v.title,
        result: v.result,
        yeas: v.yeas,
        nays: v.nays,
        sourceUrl: v.source_url,
        memberVote: matchedMember ? mv[matchedMember.bioguide_id] || null : null,
        memberName: matchedMember ? `${matchedMember.name} (${matchedMember.party || "?"})` : null,
      };
    });
  }

  const receipts: AccountabilityReceipt[] = (receiptsRes.results || []).map((r) => ({
    id: r.id,
    officeKey: r.office_key,
    demandId: r.demand_id,
    demandTitle: r.demand_title,
    officialName: r.official_name,
    status: r.status,
    summary: r.summary,
    proofUrl: r.proof_url,
    recordedAt: r.recorded_at,
  }));

  const fogPoints: FogPoint[] = (fogRes.results || []).map((f) => ({
    tractGeoid: f.tract_geoid,
    tractName: f.tract_name,
    officeKey: f.office_key,
    jurisdictionName: f.jurisdiction_name,
    state: f.state,
    lat: f.lat,
    lng: f.lng,
    verifiedCount: f.verified_count,
  }));

  const detail: OfficeDetailResponse = {
    officeKey,
    verifiedBlocCount: blocRow?.n ?? 0,
    demands,
    candidates,
    congressVotes,
    receipts,
    fogPoints,
  };

  return c.json(detail);
});

app.post("/api/brief/complete", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    sessionToken?: string;
    officeKey?: string;
    demandId?: string;
    selectedIndex?: number;
  } | null;

  if (!body?.sessionToken || !body.officeKey || !body.demandId || typeof body.selectedIndex !== "number") {
    return c.json({ error: "Missing sessionToken, officeKey, demandId, or selectedIndex." }, 400);
  }

  const demand = await c.env.DB.prepare(
    `SELECT quiz_correct_index, quiz_explanation FROM policy_demands WHERE id = ? LIMIT 1`
  )
    .bind(body.demandId)
    .first<{ quiz_correct_index: number; quiz_explanation: string }>();

  if (!demand) return c.json({ error: "Policy demand not found." }, 404);

  if (body.selectedIndex !== demand.quiz_correct_index) {
    return c.json({ correct: false, explanation: demand.quiz_explanation });
  }

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO brief_completions (id, session_token, demand_id, office_key) VALUES (?, ?, ?, ?)`
  )
    .bind(crypto.randomUUID(), body.sessionToken, body.demandId, body.officeKey)
    .run();

  return c.json({ correct: true, explanation: demand.quiz_explanation });
});

app.post("/api/proposals", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    sessionToken?: string;
    officeKey?: string;
    officeType?: OfficeType;
    tier?: Tier;
    title?: string;
    deliverable?: string;
    metricTarget?: string;
    statutoryAuthority?: string;
    baselineHeadline?: string;
    baselineDetail?: string;
    baselineSource?: string;
    steelmanTradeoff?: string;
    guardrail?: string;
  } | null;

  if (!body?.sessionToken || !body.officeKey || !body.officeType || !body.tier) {
    return c.json({ error: "Missing required office metadata." }, 400);
  }
  if (!body.title?.trim() || !body.deliverable?.trim() || !body.metricTarget?.trim() || !body.steelmanTradeoff?.trim()) {
    return c.json(
      { error: "Title, concrete deliverable, measurable metric target, and honest steelman tradeoff are required." },
      400
    );
  }

  const clearedCount = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM brief_completions WHERE session_token = ?`
  )
    .bind(body.sessionToken)
    .first<{ n: number }>();

  if ((clearedCount?.n ?? 0) < 1) {
    return c.json(
      { error: "Clear at least one 60-Second Brief before proposing a new article." },
      403
    );
  }

  const id = `custom-${slugify(body.title)}-${crypto.randomUUID().slice(0, 6)}`;
  const options = [
    body.statutoryAuthority?.trim() || "This exact elected office",
    "An unrelated branch of government",
    "Private social media platforms",
  ];
  const creatorHash = await sha256Hex(body.sessionToken);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO policy_demands (
        id, office_key, office_type, tier, title, deliverable, metric_target,
        statutory_authority, baseline_headline, baseline_detail, baseline_source,
        steelman_tradeoff, guardrail, quiz_question, quiz_options_json,
        quiz_correct_index, quiz_explanation, is_custom, created_by_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?)`
    ).bind(
      id,
      body.officeKey,
      body.officeType,
      body.tier,
      body.title.trim().slice(0, 140),
      body.deliverable.trim().slice(0, 500),
      body.metricTarget.trim().slice(0, 280),
      (body.statutoryAuthority?.trim() || `Direct statutory authority of ${body.officeKey}`).slice(0, 240),
      (body.baselineHeadline?.trim() || body.title.trim()).slice(0, 200),
      (body.baselineDetail?.trim() || body.deliverable.trim()).slice(0, 600),
      (body.baselineSource?.trim() || "Neighbor-Submitted Public Record Citation").slice(0, 200),
      body.steelmanTradeoff.trim().slice(0, 500),
      (body.guardrail?.trim() || "Publicly audited 90-day benchmark.").slice(0, 320),
      `Which office holds direct legal authority to enact "${body.title.trim()}"?`.slice(0, 240),
      JSON.stringify(options),
      `Authority rests directly with this office under its statutory jurisdiction.`,
      creatorHash
    ),
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO brief_completions (id, session_token, demand_id, office_key) VALUES (?, ?, ?, ?)`
    ).bind(crypto.randomUUID(), body.sessionToken, id, body.officeKey),
  ]);

  return c.json({ ok: true, id }, 201);
});

// Log "Doing The Work Now" pre-election proof of work
app.post("/api/work-logs", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    officeKey?: string;
    candidateName?: string;
    category?: WorkLogCategory;
    title?: string;
    summary?: string;
    proofUrl?: string;
    workDate?: string;
  } | null;

  const validCats: WorkLogCategory[] = [
    "town_hall",
    "drafted_bill",
    "lawmaker_meeting",
    "budget_audit",
    "public_tool",
  ];
  if (
    !body?.officeKey ||
    !body.candidateName?.trim() ||
    !body.category ||
    !validCats.includes(body.category) ||
    !body.title?.trim() ||
    !body.summary?.trim() ||
    !body.proofUrl?.trim()
  ) {
    return c.json(
      { error: "Candidate name, work category, title, summary, and primary-source URL are required." },
      400
    );
  }
  const url = safeHttpUrl(body.proofUrl);
  if (!url) {
    return c.json({ error: "Enter a valid https:// proof link (bill text, livestream, recording, or audit)." }, 400);
  }

  const workDate =
    body.workDate && /^\d{4}-\d{2}-\d{2}$/.test(body.workDate)
      ? body.workDate
      : new Date().toISOString().slice(0, 10);

  await c.env.DB.prepare(
    `INSERT INTO candidate_work_logs (id, office_key, candidate_name, category, title, summary, proof_url, work_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      crypto.randomUUID(),
      body.officeKey,
      body.candidateName.trim().slice(0, 120),
      body.category,
      body.title.trim().slice(0, 140),
      body.summary.trim().slice(0, 500),
      url,
      workDate
    )
    .run();

  return c.json({ ok: true }, 201);
});

// Draft a candidate onto your local ballot roster (deduplicated per session + seat)
app.post("/api/draft", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    sessionToken?: string;
    officeKey?: string;
    candidateName?: string;
    note?: string;
    state?: string;
  } | null;

  if (!body?.sessionToken || !body.officeKey || !body.candidateName?.trim() || !body.state) {
    return c.json({ error: "Missing draft pick fields." }, 400);
  }

  const sessionHash = await sha256Hex(body.sessionToken);
  await c.env.DB.prepare(
    `INSERT INTO seat_draft_picks (id, session_hash, office_key, candidate_name, note, state, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(session_hash, office_key) DO UPDATE SET
       candidate_name = excluded.candidate_name,
       note = excluded.note,
       updated_at = datetime('now')`
  )
    .bind(
      crypto.randomUUID(),
      sessionHash,
      body.officeKey,
      body.candidateName.trim().slice(0, 120),
      body.note?.trim().slice(0, 240) || null,
      body.state.toUpperCase()
    )
    .run();

  const cnt = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM seat_draft_picks WHERE office_key = ? AND candidate_name = ?`
  )
    .bind(body.officeKey, body.candidateName.trim())
    .first<{ n: number }>();

  return c.json({ ok: true, neighborDraftCount: cnt?.n ?? 0 });
});

// Publish a shareable Personal Ballot Roster ("Who Are You Voting For?")
app.post("/api/rosters", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    authorName?: string;
    cityLabel?: string;
    state?: string;
    tractName?: string | null;
    headlineNote?: string | null;
    picks?: RosterPick[];
  } | null;

  if (!body?.authorName?.trim() || !body.cityLabel?.trim() || !body.state || !Array.isArray(body.picks) || body.picks.length === 0) {
    return c.json({ error: "Draft at least one seat and enter your name to publish your roster." }, 400);
  }

  const slug = generateCode(body.state);
  const cleanPicks = body.picks.slice(0, 15).map((p) => ({
    officeKey: String(p.officeKey),
    tier: p.tier,
    officeType: p.officeType,
    jurisdictionName: String(p.jurisdictionName).slice(0, 140),
    candidateName: String(p.candidateName).slice(0, 120),
    party: p.party ? String(p.party).slice(0, 40) : null,
    reason: p.reason ? String(p.reason).trim().slice(0, 220) : "",
    marginVotes: typeof p.marginVotes === "number" ? p.marginVotes : null,
  }));

  await c.env.DB.prepare(
    `INSERT INTO shared_rosters (slug, author_name, city_label, state, tract_name, headline_note, picks_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      slug,
      body.authorName.trim().slice(0, 80),
      body.cityLabel.trim().slice(0, 120),
      body.state.toUpperCase(),
      body.tractName ? body.tractName.slice(0, 80) : null,
      body.headlineNote ? body.headlineNote.trim().slice(0, 260) : null,
      JSON.stringify(cleanPicks)
    )
    .run();

  return c.json({ ok: true, slug }, 201);
});

app.get("/api/rosters/:slug", async (c) => {
  const slug = c.req.param("slug").toUpperCase().trim();
  const row = await c.env.DB.prepare(`SELECT * FROM shared_rosters WHERE slug = ? LIMIT 1`)
    .bind(slug)
    .first<{
      slug: string;
      author_name: string;
      city_label: string;
      state: string;
      tract_name: string | null;
      headline_note: string | null;
      picks_json: string;
      created_at: string;
    }>();

  if (!row) {
    return c.json({ error: "Ballot roster not found." }, 404);
  }

  const roster: SharedRoster = {
    slug: row.slug,
    authorName: row.author_name,
    cityLabel: row.city_label,
    state: row.state,
    tractName: row.tract_name,
    headlineNote: row.headline_note,
    picks: JSON.parse(row.picks_json) as RosterPick[],
    createdAt: row.created_at,
  };

  return c.json({ roster });
});

app.post("/api/verify/start", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    sessionToken?: string;
    voterName?: string;
    contact?: string;
    contactChannel?: "email" | "sms";
    matchedAddress?: string;
    state?: string;
    countyGeoid?: string | null;
    tractGeoid?: string | null;
    tractName?: string | null;
    lat?: number | null;
    lng?: number | null;
    officeKey?: string;
    tier?: Tier;
    jurisdictionName?: string;
    demandId?: string;
    referredByCode?: string | null;
  } | null;

  if (
    !body?.sessionToken ||
    !body.voterName?.trim() ||
    !body.contact?.trim() ||
    !body.matchedAddress?.trim() ||
    !body.state ||
    !body.officeKey ||
    !body.tier ||
    !body.jurisdictionName ||
    !body.demandId
  ) {
    return c.json({ error: "Complete all verification fields before requesting your code." }, 400);
  }

  const cleared = await c.env.DB.prepare(
    `SELECT id FROM brief_completions WHERE session_token = ? AND demand_id = ? AND office_key = ? LIMIT 1`
  )
    .bind(body.sessionToken, body.demandId, body.officeKey)
    .first<{ id: string }>();

  if (!cleared) {
    return c.json(
      { error: "Complete the 60-Second Brief for this article before pledging your vote." },
      403
    );
  }

  const channel: "email" | "sms" = body.contactChannel === "sms" ? "sms" : "email";
  const normalizedContact =
    channel === "sms" ? body.contact.replace(/[^0-9+]/g, "") : body.contact.trim().toLowerCase();

  if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContact)) {
    return c.json({ error: "Enter a valid email address." }, 400);
  }
  if (channel === "sms" && normalizedContact.replace(/\+/g, "").length < 10) {
    return c.json({ error: "Enter a valid 10-digit U.S. mobile number." }, 400);
  }

  const otp = generateNumericOtp();
  const challengeId = crypto.randomUUID();
  const contactHash = await sha256Hex(`${channel}:${normalizedContact}:${body.state.toUpperCase()}`);
  const otpHash = await sha256Hex(`${challengeId}:${otp}`);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  await c.env.DB.prepare(
    `INSERT INTO verification_challenges (
      id, contact_hash, contact_channel, otp_hash, voter_name, matched_address,
      state, county_geoid, tract_geoid, tract_name, lat, lng,
      office_key, tier, jurisdiction_name, demand_id, referred_by_code, expires_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      challengeId,
      contactHash,
      channel,
      otpHash,
      body.voterName.trim().slice(0, 120),
      body.matchedAddress.trim().slice(0, 200),
      body.state.toUpperCase(),
      body.countyGeoid ?? null,
      body.tractGeoid ?? null,
      body.tractName ?? null,
      body.lat ?? null,
      body.lng ?? null,
      body.officeKey,
      body.tier,
      body.jurisdictionName.slice(0, 180),
      body.demandId,
      body.referredByCode?.trim() || null,
      expiresAt
    )
    .run();

  let deliveryMode: "resend_email" | "twilio_sms" | "direct_session_otp" = "direct_session_otp";
  let deliveryNote =
    "Carrier SMS & L2/TargetSmart voter-file keys are not attached yet. Your pledge is cryptographically deduplicated via SHA-256 + Census street geocoding until commercial voter-file keys are configured.";

  if (channel === "email" && c.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${c.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Senseocracy Verification <verify@senseocracy.org>",
        to: [normalizedContact],
        subject: `Your Senseocracy Verification Code: ${otp}`,
        text: `Enter ${otp} to lock your verified pledge for ${body.jurisdictionName}. Expires in 15 minutes.`,
      }),
    });
    if (r.ok) {
      deliveryMode = "resend_email";
      deliveryNote = "Verification code emailed via Resend. Check your inbox.";
    }
  } else if (
    channel === "sms" &&
    c.env.TWILIO_ACCOUNT_SID &&
    c.env.TWILIO_AUTH_TOKEN &&
    c.env.TWILIO_FROM_NUMBER
  ) {
    const form = new URLSearchParams({
      To: normalizedContact.startsWith("+") ? normalizedContact : `+1${normalizedContact}`,
      From: c.env.TWILIO_FROM_NUMBER,
      Body: `Senseocracy verification code: ${otp} (${body.jurisdictionName})`,
    });
    const r = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${c.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${btoa(`${c.env.TWILIO_ACCOUNT_SID}:${c.env.TWILIO_AUTH_TOKEN}`)}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      }
    );
    if (r.ok) {
      deliveryMode = "twilio_sms";
      deliveryNote = "Verification code sent via Twilio SMS.";
    }
  }

  return c.json({
    challengeId,
    deliveryMode,
    deliveryNote,
    expiresAt,
    sessionOtp: deliveryMode === "direct_session_otp" ? otp : undefined,
  });
});

app.post("/api/verify/confirm", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    challengeId?: string;
    otp?: string;
  } | null;

  if (!body?.challengeId || !body.otp?.trim()) {
    return c.json({ error: "Enter the 6-digit verification code." }, 400);
  }

  const ch = await c.env.DB.prepare(`SELECT * FROM verification_challenges WHERE id = ? LIMIT 1`)
    .bind(body.challengeId)
    .first<{
      id: string;
      contact_hash: string;
      otp_hash: string;
      state: string;
      tract_geoid: string | null;
      tract_name: string | null;
      lat: number | null;
      lng: number | null;
      office_key: string;
      tier: Tier;
      jurisdiction_name: string;
      demand_id: string;
      referred_by_code: string | null;
      expires_at: string;
      verified_at: string | null;
    }>();

  if (!ch) return c.json({ error: "Verification session not found." }, 404);
  if (ch.verified_at) return c.json({ error: "This verification code has already been used." }, 409);
  if (new Date(ch.expires_at).getTime() < Date.now()) {
    return c.json({ error: "This verification code expired. Request a fresh code." }, 410);
  }

  const suppliedHash = await sha256Hex(`${ch.id}:${body.otp.trim()}`);
  if (!constantTimeEqual(suppliedHash, ch.otp_hash)) {
    return c.json({ error: "Incorrect 6-digit code." }, 400);
  }

  const verificationTier = c.env.L2_API_KEY
    ? "twilio_sms_l2_verified"
    : "otp_geocoded_self_attested";
  const referralCode = generateCode(ch.state);

  const existingPledge = await c.env.DB.prepare(
    `SELECT id, referral_code FROM verified_pledges WHERE voter_hash = ? AND office_key = ? AND demand_id = ? LIMIT 1`
  )
    .bind(ch.contact_hash, ch.office_key, ch.demand_id)
    .first<{ id: string; referral_code: string }>();

  const alreadyPledged = Boolean(existingPledge);
  const finalReferralCode = existingPledge?.referral_code || referralCode;

  if (!alreadyPledged) {
    await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE verification_challenges SET verified_at = datetime('now') WHERE id = ?`).bind(ch.id),
      c.env.DB.prepare(
        `INSERT INTO verified_pledges (
          id, voter_hash, office_key, demand_id, tier, state, jurisdiction_name,
          tract_geoid, tract_name, lat, lng, verification_tier, referral_code, referred_by_code
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        crypto.randomUUID(),
        ch.contact_hash,
        ch.office_key,
        ch.demand_id,
        ch.tier,
        ch.state,
        ch.jurisdiction_name,
        ch.tract_geoid,
        ch.tract_name,
        ch.lat,
        ch.lng,
        verificationTier,
        finalReferralCode,
        ch.referred_by_code
      ),
    ]);
  } else {
    await c.env.DB.prepare(`UPDATE verification_challenges SET verified_at = datetime('now') WHERE id = ?`)
      .bind(ch.id)
      .run();
  }

  const [blocRow, demandRow] = await Promise.all([
    c.env.DB.prepare(`SELECT COUNT(DISTINCT voter_hash) AS n FROM verified_pledges WHERE office_key = ?`)
      .bind(ch.office_key)
      .first<{ n: number }>(),
    c.env.DB.prepare(
      `SELECT COUNT(DISTINCT voter_hash) AS n FROM verified_pledges WHERE office_key = ? AND demand_id = ?`
    )
      .bind(ch.office_key, ch.demand_id)
      .first<{ n: number }>(),
  ]);

  return c.json({
    ok: true,
    alreadyPledged,
    officeKey: ch.office_key,
    demandId: ch.demand_id,
    verifiedBlocCount: blocRow?.n ?? 0,
    demandPledgeCount: demandRow?.n ?? 0,
    verificationTier,
    referralCode: finalReferralCode,
  });
});

app.post("/api/candidates/commit", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    officeKey?: string;
    candidateName?: string;
    party?: string;
    campaignEmail?: string;
    campaignUrl?: string;
    demandIds?: string[];
    actionPlanSummary?: string;
    actionPlanUrl?: string;
    policyWillPass?: string;
    policyWillVeto?: string;
    weeklyTownHallPledged?: boolean;
    townHallScheduleUrl?: string;
  } | null;

  if (
    !body?.officeKey ||
    !body.candidateName?.trim() ||
    !body.campaignEmail?.trim() ||
    !body.actionPlanSummary?.trim()
  ) {
    return c.json(
      { error: "Candidate name, campaign email, and a concrete 90-day plan are required." },
      400
    );
  }

  const email = body.campaignEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: "Enter a valid campaign email address." }, 400);
  }

  const domain = email.split("@")[1] || "";
  const emailHash = await sha256Hex(email);
  const demandIds = Array.isArray(body.demandIds) ? body.demandIds.slice(0, 6) : [];
  const nameClean = body.candidateName.trim().slice(0, 120);
  const partyClean = (body.party?.trim() || "Independent").slice(0, 40);
  const campUrl = safeHttpUrl(body.campaignUrl);

  const stmts = [
    c.env.DB.prepare(
      `INSERT INTO candidate_profiles_live (
        id, office_key, candidate_name, candidate_name_norm, party, campaign_email_hash,
        campaign_url, policy_will_pass, policy_will_veto, weekly_town_hall_pledged, town_hall_schedule_url, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(office_key, candidate_name_norm) DO UPDATE SET
        party = excluded.party,
        campaign_url = COALESCE(excluded.campaign_url, candidate_profiles_live.campaign_url),
        policy_will_pass = COALESCE(excluded.policy_will_pass, candidate_profiles_live.policy_will_pass),
        policy_will_veto = COALESCE(excluded.policy_will_veto, candidate_profiles_live.policy_will_veto),
        weekly_town_hall_pledged = excluded.weekly_town_hall_pledged,
        town_hall_schedule_url = COALESCE(excluded.town_hall_schedule_url, candidate_profiles_live.town_hall_schedule_url),
        updated_at = datetime('now')`
    ).bind(
      crypto.randomUUID(),
      body.officeKey,
      nameClean,
      normName(nameClean),
      partyClean,
      emailHash,
      campUrl,
      body.policyWillPass?.trim().slice(0, 500) || null,
      body.policyWillVeto?.trim().slice(0, 500) || null,
      body.weeklyTownHallPledged ? 1 : 0,
      safeHttpUrl(body.townHallScheduleUrl)
    ),
  ];

  if (demandIds.length > 0) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO candidate_commitments (
          id, office_key, candidate_name, party, campaign_email_hash, campaign_domain,
          campaign_url, demand_ids_json, action_plan_summary, action_plan_url, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'publicly_committed')`
      ).bind(
        crypto.randomUUID(),
        body.officeKey,
        nameClean,
        partyClean,
        emailHash,
        domain.slice(0, 100),
        campUrl,
        JSON.stringify(demandIds),
        body.actionPlanSummary.trim().slice(0, 800),
        safeHttpUrl(body.actionPlanUrl)
      )
    );
  }

  await c.env.DB.batch(stmts);
  return c.json({ ok: true }, 201);
});

app.post("/api/receipts", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    officeKey?: string;
    demandId?: string;
    officialName?: string;
    status?: "in_progress" | "delivered" | "broken";
    summary?: string;
    proofUrl?: string;
  } | null;

  if (!body?.officeKey || !body.demandId || !body.officialName?.trim() || !body.summary?.trim() || !body.proofUrl?.trim()) {
    return c.json({ error: "All accountability receipt fields including primary-source URL are required." }, 400);
  }
  if (!["in_progress", "delivered", "broken"].includes(body.status || "")) {
    return c.json({ error: "Status must be in_progress, delivered, or broken." }, 400);
  }
  const url = safeHttpUrl(body.proofUrl);
  if (!url) return c.json({ error: "Enter a valid https:// proof URL." }, 400);

  await c.env.DB.prepare(
    `INSERT INTO accountability_receipts (id, office_key, demand_id, official_name, status, summary, proof_url)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      crypto.randomUUID(),
      body.officeKey,
      body.demandId,
      body.officialName.trim().slice(0, 120),
      body.status,
      body.summary.trim().slice(0, 500),
      url
    )
    .run();

  return c.json({ ok: true }, 201);
});

app.get("/api/radar", async (c) => {
  const tier = c.req.query("tier") || "all";
  const state = (c.req.query("state") || "").toUpperCase();
  const sort = c.req.query("sort") || "tightest";
  const limit = Math.min(Math.max(Number(c.req.query("limit") || 50), 1), 100);

  const conditions = ["c.margin_votes > 0", "c.runner_up_name IS NOT NULL", "c.total_votes >= 200"];
  const binds: unknown[] = [];

  if (tier === "local" || tier === "state" || tier === "national") {
    conditions.push("c.tier = ?");
    binds.push(tier);
  }
  if (state && /^[A-Z]{2}$/.test(state)) {
    conditions.push("c.state = ?");
    binds.push(state);
  }

  const orderBy =
    sort === "active"
      ? "verified_bloc_count DESC, c.margin_votes ASC"
      : "c.margin_votes ASC, c.total_votes DESC";

  const sql = `
    SELECT
      c.office_key, c.tier, c.office_type, c.state, c.jurisdiction_name,
      c.office_label, c.election_year, c.winner_name, c.winner_party,
      c.runner_up_name, c.margin_votes, c.margin_pct, c.total_votes,
      COALESCE(p.bloc_count, 0) AS verified_bloc_count,
      COALESCE(k.commit_count, 0) AS commitment_count
    FROM civic_contests c
    LEFT JOIN (
      SELECT office_key, COUNT(DISTINCT voter_hash) AS bloc_count
      FROM verified_pledges GROUP BY office_key
    ) p ON p.office_key = c.office_key
    LEFT JOIN (
      SELECT office_key, COUNT(*) AS commit_count
      FROM candidate_commitments WHERE status = 'publicly_committed'
      GROUP BY office_key
    ) k ON k.office_key = c.office_key
    WHERE ${conditions.join(" AND ")}
    ORDER BY ${orderBy}
    LIMIT ?
  `;
  binds.push(limit);

  const res = await c.env.DB.prepare(sql).bind(...binds).all<{
    office_key: string;
    tier: Tier;
    office_type: OfficeType;
    state: string;
    jurisdiction_name: string;
    office_label: string;
    election_year: number;
    winner_name: string;
    winner_party: string | null;
    runner_up_name: string | null;
    margin_votes: number;
    margin_pct: number | null;
    total_votes: number | null;
    verified_bloc_count: number;
    commitment_count: number;
  }>();

  const rows: RadarRow[] = (res.results || []).map((r) => {
    const pct = r.margin_votes > 0 ? Number(((r.verified_bloc_count / r.margin_votes) * 100).toFixed(2)) : 0;
    const status: RadarRow["status"] =
      r.verified_bloc_count >= r.margin_votes
        ? "contract_locked"
        : pct >= 85
          ? "tipping_point"
          : "building";
    return {
      officeKey: r.office_key,
      tier: r.tier,
      officeType: r.office_type,
      state: r.state,
      jurisdictionName: r.jurisdiction_name,
      officeLabel: r.office_label,
      electionYear: r.election_year,
      winnerName: r.winner_name,
      winnerParty: r.winner_party,
      runnerUpName: r.runner_up_name,
      marginVotes: r.margin_votes,
      marginPct: r.margin_pct,
      totalVotes: r.total_votes,
      verifiedBlocCount: r.verified_bloc_count,
      thresholdPct: pct,
      commitmentCount: r.commitment_count,
      status,
    };
  });

  return c.json({ rows });
});

app.get("/api/fog", async (c) => {
  const state = (c.req.query("state") || "").toUpperCase();
  const sql = state
    ? `SELECT tract_geoid, COALESCE(MAX(tract_name), tract_geoid) AS tract_name,
              office_key, MAX(jurisdiction_name) AS jurisdiction_name, state,
              AVG(lat) AS lat, AVG(lng) AS lng, COUNT(DISTINCT voter_hash) AS verified_count
       FROM verified_pledges
       WHERE state = ? AND lat IS NOT NULL AND lng IS NOT NULL
       GROUP BY tract_geoid, office_key, state
       ORDER BY verified_count DESC LIMIT 250`
    : `SELECT tract_geoid, COALESCE(MAX(tract_name), tract_geoid) AS tract_name,
              office_key, MAX(jurisdiction_name) AS jurisdiction_name, state,
              AVG(lat) AS lat, AVG(lng) AS lng, COUNT(DISTINCT voter_hash) AS verified_count
       FROM verified_pledges
       WHERE lat IS NOT NULL AND lng IS NOT NULL
       GROUP BY tract_geoid, office_key, state
       ORDER BY verified_count DESC LIMIT 250`;

  const stmt = state ? c.env.DB.prepare(sql).bind(state) : c.env.DB.prepare(sql);
  const res = await stmt.all<{
    tract_geoid: string;
    tract_name: string;
    office_key: string;
    jurisdiction_name: string;
    state: string;
    lat: number;
    lng: number;
    verified_count: number;
  }>();

  const points: FogPoint[] = (res.results || []).map((f) => ({
    tractGeoid: f.tract_geoid,
    tractName: f.tract_name,
    officeKey: f.office_key,
    jurisdictionName: f.jurisdiction_name,
    state: f.state,
    lat: f.lat,
    lng: f.lng,
    verifiedCount: f.verified_count,
  }));

  return c.json({ points });
});

// Build instant zero-latency Tinder-style swipe deck for all offices on a user's street
app.post("/api/deck", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    offices?: PowerStackOffice[];
    state?: string;
  } | null;

  const offices = body?.offices || [];
  const state = (body?.state || offices[0]?.state || "").toUpperCase();
  if (!offices.length || !state) {
    return c.json({ cards: [] as DeckCandidateCard[] });
  }

  const db = c.env.DB;
  const officeKeys = offices.map((o) => o.officeKey);
  const placeholders = officeKeys.map(() => "?").join(",");

  const [
    contestsRes,
    financeRes,
    attendanceRes,
    profilesRes,
    workLogsRes,
    commitsRes,
    draftsRes,
    demandsRes,
    houseVotesRes,
    senateVotesRes,
    congMembersRes,
  ] = await Promise.all([
    db
      .prepare(`SELECT office_key, candidates_json FROM civic_contests WHERE office_key IN (${placeholders})`)
      .bind(...officeKeys)
      .all<{ office_key: string; candidates_json: string | null }>(),
    db
      .prepare(`SELECT * FROM civic_candidate_finance WHERE state = ?`)
      .bind(state)
      .all<FinanceRow>(),
    db
      .prepare(`SELECT * FROM civic_member_attendance WHERE state = ?`)
      .bind(state)
      .all<AttendanceRow>(),
    db
      .prepare(`SELECT * FROM candidate_profiles_live WHERE office_key IN (${placeholders})`)
      .bind(...officeKeys)
      .all<{
        office_key: string;
        candidate_name: string;
        candidate_name_norm: string;
        party: string | null;
        weekly_town_hall_pledged: number;
      }>(),
    db
      .prepare(
        `SELECT office_key, candidate_name, COUNT(*) AS n FROM candidate_work_logs
         WHERE office_key IN (${placeholders}) GROUP BY office_key, candidate_name`
      )
      .bind(...officeKeys)
      .all<{ office_key: string; candidate_name: string; n: number }>(),
    db
      .prepare(
        `SELECT office_key, candidate_name, demand_ids_json FROM candidate_commitments
         WHERE status = 'publicly_committed' AND office_key IN (${placeholders})`
      )
      .bind(...officeKeys)
      .all<{ office_key: string; candidate_name: string; demand_ids_json: string }>(),
    db
      .prepare(
        `SELECT office_key, candidate_name, COUNT(*) AS n FROM seat_draft_picks
         WHERE office_key IN (${placeholders}) AND candidate_name != 'HOLDING_OUT'
         GROUP BY office_key, candidate_name`
      )
      .bind(...officeKeys)
      .all<{ office_key: string; candidate_name: string; n: number }>(),
    db
      .prepare(`SELECT id, office_type, title FROM policy_demands WHERE office_key IS NULL ORDER BY id ASC`)
      .all<{ id: string; office_type: OfficeType; title: string }>(),
    db
      .prepare(`SELECT vote_date, bill_code, title, member_votes_json FROM civic_congress_votes WHERE chamber = 'house' ORDER BY vote_date DESC LIMIT 8`)
      .all<{ vote_date: string; bill_code: string | null; title: string; member_votes_json: string }>(),
    db
      .prepare(`SELECT vote_date, bill_code, title, member_votes_json FROM civic_congress_votes WHERE chamber = 'senate' ORDER BY vote_date DESC LIMIT 8`)
      .all<{ vote_date: string; bill_code: string | null; title: string; member_votes_json: string }>(),
    db
      .prepare(`SELECT bioguide_id, name, chamber FROM civic_congress_members WHERE state = ?`)
      .bind(state)
      .all<{ bioguide_id: string; name: string; chamber: string }>(),
  ]);

  const contestCandMap = new Map<string, CandidateResult[]>();
  for (const r of contestsRes.results || []) {
    if (r.candidates_json) {
      try {
        contestCandMap.set(r.office_key, JSON.parse(r.candidates_json) as CandidateResult[]);
      } catch {
        // ignore
      }
    }
  }

  const topDemandByType = new Map<OfficeType, { id: string; title: string }>();
  for (const d of demandsRes.results || []) {
    if (!topDemandByType.has(d.office_type)) {
      topDemandByType.set(d.office_type, { id: d.id, title: d.title });
    }
  }

  const financeList = financeRes.results || [];
  const attendanceList = attendanceRes.results || [];
  const congMembers = congMembersRes.results || [];

  const getRecentVotes = (
    name: string,
    chamber: "house" | "senate"
  ): { billCode: string | null; title: string; vote: string; voteDate: string }[] => {
    const last = lastNameToken(name);
    if (!last || last.length < 3) return [];
    const member = congMembers.find((m) => m.chamber === chamber && normName(m.name).includes(last));
    if (!member) return [];
    const rows = chamber === "house" ? houseVotesRes.results || [] : senateVotesRes.results || [];
    const out: { billCode: string | null; title: string; vote: string; voteDate: string }[] = [];
    for (const v of rows) {
      try {
        const mv = JSON.parse(v.member_votes_json) as Record<string, string>;
        const vote = mv[member.bioguide_id];
        if (vote === "Y" || vote === "N") {
          out.push({
            billCode: v.bill_code,
            title: v.title,
            vote: vote === "Y" ? "YEA" : "NAY",
            voteDate: v.vote_date,
          });
        }
      } catch {
        // ignore
      }
      if (out.length >= 4) break;
    }
    return out;
  };

  const cards: DeckCandidateCard[] = [];

  for (const office of offices) {
    const topD = topDemandByType.get(office.officeType) ?? null;
    const seatCands: Array<{
      name: string;
      party: string;
      role: CandidateLedgerRow["role"];
      lastVotes: number | null;
    }> = [];
    const seenLasts = new Set<string>();

    const pushUnique = (
      name: string,
      party: string,
      role: CandidateLedgerRow["role"],
      lastVotes: number | null
    ) => {
      const n = normName(name);
      const last = lastNameToken(name);
      if (!n || seenLasts.has(n) || (last.length >= 4 && seenLasts.has(last))) return;
      seenLasts.add(n);
      if (last.length >= 4) seenLasts.add(last);
      seatCands.push({ name, party: party || "Nonpartisan", role, lastVotes });
    };

    const contestCands = contestCandMap.get(office.officeKey) || [];
    contestCands.slice(0, 3).forEach((cc, i) => {
      pushUnique(cc.name, cc.party || "Nonpartisan", i === 0 ? "incumbent" : "prior_nominee", cc.votes);
    });

    if (seatCands.length === 0 && office.incumbentName) {
      pushUnique(office.incumbentName, office.incumbentParty || "Nonpartisan", "incumbent", office.winnerVotes);
    }

    // Add top active 2026 FEC candidates for U.S. House / Senate
    if (office.officeType === "us_house") {
      const d2 = pad2(office.districtCode);
      financeList
        .filter((f) => f.state === office.state && f.office === "H" && f.district === d2)
        .sort((a, b) => (b.total_receipts ?? 0) - (a.total_receipts ?? 0))
        .slice(0, 3)
        .forEach((f) => {
          const isInc = (f.incumbent_status || "").toLowerCase().includes("incumbent");
          pushUnique(f.display_name, f.party || "Independent", isInc ? "incumbent" : "filed_2026", null);
        });
    }

    // Add live signatory profiles
    for (const p of profilesRes.results || []) {
      if (p.office_key === office.officeKey) {
        pushUnique(p.candidate_name, p.party || "Independent", "signatory", null);
      }
    }

    // If a local board has no indexed candidates yet, create one clean Seat Challenge Card
    if (seatCands.length === 0) {
      cards.push({
        id: `${office.officeKey}::OPEN_SEAT`,
        officeKey: office.officeKey,
        tier: office.tier,
        officeType: office.officeType,
        state: office.state,
        districtCode: office.districtCode,
        jurisdictionName: office.jurisdictionName,
        officeLabel: office.officeLabel,
        marginVotes: office.marginVotes,
        marginPct: office.marginPct,
        electionYear: office.electionYear,
        verifiedBlocCount: office.verifiedBlocCount,
        schoolFinance: office.schoolFinance ?? null,
        candidateIndex: 0,
        totalCandidatesInSeat: 1,
        isSeatOnlyCard: true,
        candidateName: office.jurisdictionName,
        party: "Nonpartisan Local Board",
        role: "open_seat",
        lastVotes: null,
        totalReceipts: null,
        individualSharePct: null,
        pacSupportSpend: 0,
        pacOpposeSpend: 0,
        attendancePct: null,
        votesCast: null,
        totalVotesRecorded: null,
        weeklyTownHallPledged: false,
        workLogCount: 0,
        contractSignedCount: 0,
        neighborDraftCount: 0,
        topDemandId: topD?.id ?? null,
        topDemandTitle: topD?.title ?? null,
        recentVotes: [],
      });
      continue;
    }

    // Cap to top 2-3 primary contenders per seat so the swipe journey stays fast & fun (~12–16 cards total!)
    const trimmed = seatCands.slice(0, office.officeType === "president" ? 2 : 3);
    trimmed.forEach((sc, idx) => {
      const n = normName(sc.name);
      const last = lastNameToken(sc.name);

      const fin =
        office.officeType === "us_house" || office.officeType === "us_senate"
          ? financeList.find((f) => f.name_norm === n) ||
            financeList.find((f) => last.length >= 3 && f.name_norm.includes(last)) ||
            null
          : null;

      const att =
        office.officeType === "us_house" || office.officeType === "us_senate"
          ? attendanceList.find(
              (a) =>
                a.chamber === (office.officeType === "us_house" ? "house" : "senate") &&
                last.length >= 3 &&
                normName(a.name).includes(last)
            ) || null
          : null;

      const prof = (profilesRes.results || []).find(
        (p) => p.office_key === office.officeKey && (p.candidate_name_norm === n || lastNameToken(p.candidate_name) === last)
      );
      const wl = (workLogsRes.results || []).find(
        (w) => w.office_key === office.officeKey && normName(w.candidate_name) === n
      );
      const com = (commitsRes.results || []).find(
        (cm) => cm.office_key === office.officeKey && normName(cm.candidate_name) === n
      );
      const dr = (draftsRes.results || []).find(
        (d) => d.office_key === office.officeKey && normName(d.candidate_name) === n
      );

      const indPct =
        fin && fin.total_receipts && fin.total_receipts > 0 && fin.individual_contributions != null
          ? Math.min(100, Math.round((fin.individual_contributions / fin.total_receipts) * 100))
          : null;

      let signedCnt = 0;
      if (com?.demand_ids_json) {
        try {
          signedCnt = (JSON.parse(com.demand_ids_json) as string[]).length;
        } catch {
          signedCnt = 0;
        }
      }

      const recentVotes =
        office.officeType === "us_house"
          ? getRecentVotes(sc.name, "house")
          : office.officeType === "us_senate"
            ? getRecentVotes(sc.name, "senate")
            : [];

      cards.push({
        id: `${office.officeKey}::${sc.name}`,
        officeKey: office.officeKey,
        tier: office.tier,
        officeType: office.officeType,
        state: office.state,
        districtCode: office.districtCode,
        jurisdictionName: office.jurisdictionName,
        officeLabel: office.officeLabel,
        marginVotes: office.marginVotes,
        marginPct: office.marginPct,
        electionYear: office.electionYear,
        verifiedBlocCount: office.verifiedBlocCount,
        schoolFinance: office.schoolFinance ?? null,
        candidateIndex: idx,
        totalCandidatesInSeat: trimmed.length,
        isSeatOnlyCard: false,
        candidateName: sc.name,
        party: sc.party,
        role: sc.role,
        lastVotes: sc.lastVotes,
        totalReceipts: fin?.total_receipts ?? null,
        individualSharePct: indPct,
        pacSupportSpend: fin?.pac_support_spend ?? 0,
        pacOpposeSpend: fin?.pac_oppose_spend ?? 0,
        attendancePct: att?.attendance_pct ?? null,
        votesCast: att?.votes_cast ?? null,
        totalVotesRecorded: att?.total_votes ?? null,
        weeklyTownHallPledged: prof?.weekly_town_hall_pledged === 1,
        workLogCount: wl?.n ?? 0,
        contractSignedCount: signedCnt,
        neighborDraftCount: dr?.n ?? 0,
        topDemandId: topD?.id ?? null,
        topDemandTitle: topD?.title ?? null,
        recentVotes,
      });
    });
  }

  return c.json({ cards });
});

// Live AI Chat with ANY Politician / Seat grounded strictly in official D1 public records (Cloudflare Workers AI)
app.post("/api/chat", async (c) => {
  const body = (await c.req.json().catch(() => null)) as {
    card?: DeckCandidateCard;
    messages?: ChatMessage[];
    question?: string;
    streetSummary?: string;
  } | null;

  if (!body?.card || !body.question?.trim()) {
    return c.json({ error: "Select a candidate and enter a question." }, 400);
  }

  const card = body.card;
  const question = body.question.trim().slice(0, 600);
  const history = (body.messages || []).slice(-6);

  // Pull live work logs & policy slate from D1 for maximum freshness
  const [liveProf, workLogs, treasuryRow] = await Promise.all([
    c.env.DB.prepare(
      `SELECT policy_will_pass, policy_will_veto, weekly_town_hall_pledged, town_hall_schedule_url
       FROM candidate_profiles_live WHERE office_key = ? AND candidate_name_norm = ? LIMIT 1`
    )
      .bind(card.officeKey, normName(card.candidateName))
      .first<{
        policy_will_pass: string | null;
        policy_will_veto: string | null;
        weekly_town_hall_pledged: number;
        town_hall_schedule_url: string | null;
      }>(),
    c.env.DB.prepare(
      `SELECT category, title, summary, work_date FROM candidate_work_logs
       WHERE office_key = ? AND LOWER(candidate_name) = ? ORDER BY work_date DESC LIMIT 5`
    )
      .bind(card.officeKey, card.candidateName.toLowerCase())
      .all<{ category: string; title: string; summary: string; work_date: string }>(),
    c.env.DB.prepare(`SELECT value_json FROM civic_meta WHERE key = 'treasury_fy2026'`)
      .first<{ value_json: string }>(),
  ]);

  const factLines: string[] = [
    `Seat: ${card.officeLabel} (${card.jurisdictionName}, ${card.state} · Tier: ${card.tier})`,
    card.isSeatOnlyCard
      ? `Subject: Open local board briefing for ${card.jurisdictionName} (no individual candidate roster indexed yet)`
      : `Candidate: ${card.candidateName} | Party: ${card.party} | Standing: ${card.role}`,
  ];

  if (body.streetSummary) factLines.push(`Voter Street Context: ${body.streetSummary}`);
  if (card.marginVotes !== null) {
    factLines.push(
      `Last Election (${card.electionYear}): Margin of Victory = ${card.marginVotes.toLocaleString("en-US")} votes${card.marginPct ? ` (${card.marginPct}% spread)` : ""}`
    );
  }
  if (card.lastVotes !== null) {
    factLines.push(`Candidate Last Election Vote Count: ${card.lastVotes.toLocaleString("en-US")} votes`);
  }
  if (card.totalReceipts !== null) {
    factLines.push(
      `FEC 2026 Campaign Receipts: ${formatUsdCompact(card.totalReceipts)}${card.individualSharePct !== null ? ` (${card.individualSharePct}% from individual donors)` : ""}`
    );
  } else {
    factLines.push(`FEC Campaign Receipts: Not a federal FEC 2026 filing (local/state office or unfiled).`);
  }
  const pacTot = Math.round((card.pacSupportSpend || 0) + (card.pacOpposeSpend || 0));
  if (pacTot > 0) {
    factLines.push(
      `FEC 2026 Outside Super PAC Independent Ad Spend: ${formatUsdCompact(pacTot)} total (${formatUsdCompact(card.pacSupportSpend)} supporting, ${formatUsdCompact(card.pacOpposeSpend)} opposing)`
    );
  }
  if (card.attendancePct !== null) {
    factLines.push(
      `119th Congress Official Floor Attendance: ${card.attendancePct}% (${card.votesCast}/${card.totalVotesRecorded} recorded roll-call votes)`
    );
  }
  if (card.recentVotes && card.recentVotes.length > 0) {
    factLines.push(
      `Recent Official 119th Congress Roll-Call Votes:\n` +
        card.recentVotes
          .map((v) => `  - ${v.voteDate} ${v.billCode || ""}: ${v.title} -> VOTED ${v.vote}`)
          .join("\n")
    );
  }
  if (card.schoolFinance?.totalRevenue) {
    const sf = card.schoolFinance;
    factLines.push(
      `Official NCES/Census FY${sf.financeYear || 2024} School District Budget (${sf.name}): Enrollment ${sf.enrollment?.toLocaleString("en-US") ?? "N/A"}, Total Revenue ${formatUsdCompact(sf.totalRevenue)}, Per-Pupil Spending $${sf.perPupilSpending?.toLocaleString("en-US") ?? "N/A"}`
    );
  }
  if (card.tier === "national" && treasuryRow) {
    const tr = JSON.parse(treasuryRow.value_json) as TreasurySnapshot;
    factLines.push(
      `Official FY${tr.fiscal_year} U.S. Treasury Context: Outlays ${formatUsdCompact(tr.fy_summary.outlays_usd)}, Receipts ${formatUsdCompact(tr.fy_summary.receipts_usd)}, Debt ${formatUsdCompact(tr.debt.total_public_debt_usd)}`
    );
  }
  factLines.push(
    `Weekly Open Town Hall Pledge on Senseocracy: ${
      liveProf?.weekly_town_hall_pledged || card.weeklyTownHallPledged ? "COMMITTED" : "NOT YET COMMITTED"
    }`
  );
  factLines.push(
    `Public District Contract Signed on Senseocracy: ${
      card.contractSignedCount > 0 ? `Signed ${card.contractSignedCount}/3 articles` : "NOT YET SIGNED"
    }`
  );
  if (card.topDemandTitle) {
    factLines.push(`Top Constituent Demand on This Seat: "${card.topDemandTitle}"`);
  }
  if (liveProf?.policy_will_pass) factLines.push(`Filed Policy To Pass: ${liveProf.policy_will_pass}`);
  if (liveProf?.policy_will_veto) factLines.push(`Filed Policy To Veto/Oppose: ${liveProf.policy_will_veto}`);
  if ((workLogs.results || []).length > 0) {
    factLines.push(
      `Pre-Election Public Work Items Logged on Senseocracy:\n` +
        (workLogs.results || [])
          .map((w) => `  - [${w.work_date}] ${w.title}: ${w.summary}`)
          .join("\n")
    );
  } else {
    factLines.push(`Pre-Election Public Work Items Logged on Senseocracy: 0 logged yet.`);
  }

  const systemPrompt = card.isSeatOnlyCard
    ? `You are a sharp, plain-English civic briefing AI for Senseocracy helping a resident understand the local seat "${card.officeLabel}".
Use ONLY the verified public facts below. Be concise (2-4 crisp sentences), honest, non-partisan, and practical. Never invent statistics, candidates, or budgets not listed below. If something is not in the public record below, say so plainly.

VERIFIED PUBLIC RECORD:
${factLines.join("\n")}`
    : `You are an AI public-record simulation representing the public record of ${card.candidateName} (${card.party}, ${card.officeLabel}) on Senseocracy.
Rules:
1. Speak directly in first person ("In my public record...") OR candid Q&A style while staying 100% transparent if asked that you are an AI grounded strictly in official public records.
2. Be crisp, human, and direct (2-4 punchy sentences max — never corporate PR fluff, never robotic essays).
3. Cite ONLY the exact verified numbers, votes, FEC totals, PAC ads, and pledge status listed below. NEVER fabricate a bill vote, dollar amount, endorsement, or commitment that is not in the record below.
4. If the user asks about a stance, vote, or commitment not recorded below (e.g., weekly town hall or a specific bill not listed), honestly acknowledge it is not yet on the public record and explain what they can demand via the District Contract.
5. Stay fair, balanced, and non-defamatory across all political parties.

VERIFIED PUBLIC RECORD:
${factLines.join("\n")}`;

  const llmMessages = [
    { role: "system" as const, content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content.slice(0, 600) })),
    { role: "user" as const, content: question },
  ];

  const extractText = (res: unknown): string | null => {
    if (!res || typeof res !== "object") return null;
    const obj = res as Record<string, unknown>;
    if (typeof obj.response === "string" && obj.response.trim()) return obj.response.trim();
    const choices = obj.choices as Array<{ message?: { content?: string } }> | undefined;
    if (choices?.[0]?.message?.content?.trim()) return choices[0].message.content.trim();
    return null;
  };

  let reply: string | null = null;
  let modelUsed = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

  try {
    const out = await c.env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
      messages: llmMessages,
      max_tokens: 240,
      temperature: 0.45,
    });
    reply = extractText(out);
  } catch (err) {
    console.error(JSON.stringify({ event: "ai_primary_error", error: String(err) }));
    try {
      modelUsed = "@cf/meta/llama-3.1-8b-instruct-fast";
      const out2 = await c.env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast", {
        messages: llmMessages,
        max_tokens: 240,
        temperature: 0.45,
      });
      reply = extractText(out2);
    } catch (err2) {
      console.error(JSON.stringify({ event: "ai_fallback_error", error: String(err2) }));
    }
  }

  if (!reply) {
    return c.json(
      { error: "Live AI chat is temporarily unavailable. Please retry in a moment." },
      503
    );
  }

  return c.json({ reply, model: modelUsed });
});

export default app;
