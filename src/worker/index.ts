import { Hono } from "hono";
import type {
  AccountabilityReceipt,
  CandidateLedgerRow,
  CandidateResult,
  CongressVoteRecord,
  FogPoint,
  GeocodedLocation,
  HealthStats,
  OfficeDetailResponse,
  OfficeType,
  PolicyDemand,
  PowerMapResponse,
  PowerStackOffice,
  RadarRow,
  SchoolFinanceProfile,
  Tier,
  TreasurySnapshot,
  VoterLinks,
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

function generateReferralCode(state: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `${state.toUpperCase()}-${suffix}`;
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
          (SELECT COUNT(*) FROM accountability_receipts) AS total_receipts`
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

  // Parallel D1 lookups for every official layer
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
  ] = await Promise.all([
    db
      .prepare(
        `SELECT * FROM civic_contests WHERE office_key IN (?, ?, ?, ?, ?, ?, ?)`
      )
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
    db
      .prepare(`SELECT * FROM civic_executives WHERE state = ? LIMIT 1`)
      .bind(st)
      .first<ExecutiveRow>(),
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
    db
      .prepare(`SELECT value_json FROM civic_meta WHERE key = 'treasury_fy2026'`)
      .first<{ value_json: string }>(),
  ]);

  const contestMap = new Map<string, ContestRow>();
  for (const r of coreContestsRes.results || []) {
    contestMap.set(r.office_key, r);
  }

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

  // Build ordered Personal Power Stack (Local -> State -> National)
  const rawOffices: Array<Omit<PowerStackOffice, "verifiedBlocCount" | "thresholdPct" | "status" | "candidateCommitmentCount">> = [];

  // 1. LOCAL: School Board
  if (location.schoolDistrictName) {
    const sc = localSchoolContest;
    const schoolKey = sc?.office_key || `LOCAL-${st}-SCHOOL-${location.schoolDistrictGeoid || slugify(location.schoolDistrictName)}`;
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
      sourceName: sc?.source_name ?? (schoolFinance ? "U.S. Census Bureau F-33 / NCES School System Profile" : "U.S. Census Bureau School District Layer"),
      sourceUrl: sc?.source_url ?? null,
      schoolFinance,
    });
  }

  // 2. LOCAL: City / Municipality
  if (location.placeName) {
    const cc = localCityContest;
    const cityKey = cc?.office_key || `LOCAL-${st}-CITY-${location.placeGeoid || slugify(location.placeName)}`;
    const cleanCityDisplay = location.placeName.replace(/\s+(city|town|village|borough)$/i, (_, kind: string) =>
      ` ${kind.charAt(0).toUpperCase()}${kind.slice(1).toLowerCase()}`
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
    });
  }

  // Query live verified pledge counts & candidate commitment counts for all offices in stack + state fog-of-war points
  const officeKeys = rawOffices.map((o) => o.officeKey);
  const placeholders = officeKeys.map(() => "?").join(",");

  const [pledgeCountsRes, commitCountsRes, fogRes] = await Promise.all([
    officeKeys.length
      ? db
          .prepare(
            `SELECT office_key, COUNT(DISTINCT voter_hash) AS bloc_count
             FROM verified_pledges
             WHERE office_key IN (${placeholders})
             GROUP BY office_key`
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
         ORDER BY verified_count DESC
         LIMIT 200`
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
  for (const r of pledgeCountsRes.results || []) {
    blocMap.set(r.office_key, r.bloc_count);
  }
  const commitMap = new Map<string, number>();
  for (const r of commitCountsRes.results || []) {
    commitMap.set(r.office_key, r.commit_count);
  }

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
    fecCandsRes,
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
    officeType === "us_house" && state
      ? db
          .prepare(
            `SELECT display_name, party, incumbent_status FROM civic_federal_candidates
             WHERE state = ? AND office = 'H' AND district = ?
             ORDER BY incumbent_status DESC LIMIT 12`
          )
          .bind(state, pad2(districtCode))
          .all<{ display_name: string; party: string | null; incumbent_status: string | null }>()
      : officeType === "us_senate" && state
        ? db
            .prepare(
              `SELECT display_name, party, incumbent_status FROM civic_federal_candidates
               WHERE state = ? AND office = 'S'
               ORDER BY incumbent_status DESC LIMIT 12`
            )
            .bind(state)
            .all<{ display_name: string; party: string | null; incumbent_status: string | null }>()
        : Promise.resolve({
            results: [] as { display_name: string; party: string | null; incumbent_status: string | null }[],
          }),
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
  for (const r of demandCountsRes.results || []) {
    demandCountMap.set(r.demand_id, r.n);
  }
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

  // Sort demands: highest verified pledges first, canonical order tiebreak
  demands.sort((a, b) => b.pledgeCount - a.pledgeCount || Number(a.isCustom) - Number(b.isCustom));

  // Build Candidate Ledger merging real contest candidates, 2026 FEC candidates, and live D1 commitments
  const candidateMap = new Map<string, CandidateLedgerRow>();

  if (contestRow?.candidates_json) {
    const parsed = JSON.parse(contestRow.candidates_json) as CandidateResult[];
    parsed.forEach((cand, idx) => {
      const normKey = cand.name.toLowerCase();
      candidateMap.set(normKey, {
        name: cand.name,
        party: cand.party || "Nonpartisan",
        role: idx === 0 ? "incumbent" : "prior_nominee",
        lastVotes: cand.votes,
        status: "no_commitment",
        committedDemandIds: [],
        actionPlanSummary: null,
        actionPlanUrl: null,
        campaignUrl: null,
        signedAt: null,
      });
    });
  }

  for (const fc of fecCandsRes.results || []) {
    const normKey = fc.display_name.toLowerCase();
    if (!candidateMap.has(normKey)) {
      const isInc = (fc.incumbent_status || "").toLowerCase().includes("incumbent");
      candidateMap.set(normKey, {
        name: fc.display_name,
        party: fc.party || "Independent",
        role: isInc ? "incumbent" : "filed_2026",
        lastVotes: null,
        status: "no_commitment",
        committedDemandIds: [],
        actionPlanSummary: null,
        actionPlanUrl: null,
        campaignUrl: null,
        signedAt: null,
      });
    }
  }

  for (const com of commitmentsRes.results || []) {
    const normKey = com.candidate_name.toLowerCase();
    const existing = candidateMap.get(normKey);
    const demandIds = JSON.parse(com.demand_ids_json) as string[];
    if (existing) {
      existing.status = com.status;
      existing.committedDemandIds = demandIds;
      existing.actionPlanSummary = com.action_plan_summary;
      existing.actionPlanUrl = com.action_plan_url;
      existing.campaignUrl = com.campaign_url;
      existing.signedAt = com.signed_at;
    } else {
      candidateMap.set(normKey, {
        name: com.candidate_name,
        party: com.party || "Independent",
        role: "signatory",
        lastVotes: null,
        status: com.status,
        committedDemandIds: demandIds,
        actionPlanSummary: com.action_plan_summary,
        actionPlanUrl: com.action_plan_url,
        campaignUrl: com.campaign_url,
        signedAt: com.signed_at,
      });
    }
  }

  const candidates = Array.from(candidateMap.values()).sort((a, b) => {
    const score = (s: CandidateLedgerRow["status"]) =>
      s === "publicly_committed" ? 2 : s === "no_commitment" ? 1 : 0;
    return score(b.status) - score(a.status) || (b.lastVotes ?? -1) - (a.lastVotes ?? -1);
  });

  // Real 119th Congress Roll-Call Votes for U.S. House & U.S. Senate offices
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

    const winnerLast = (contestRow?.winner_name || "").split(/\s+/).pop()?.toLowerCase() || "";
    const matchedMember =
      (membersRes.results || []).find((m) => winnerLast && m.name.toLowerCase().includes(winnerLast)) ||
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

  if (!demand) {
    return c.json({ error: "Policy demand not found." }, 404);
  }

  if (body.selectedIndex !== demand.quiz_correct_index) {
    return c.json({
      correct: false,
      explanation: demand.quiz_explanation,
    });
  }

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO brief_completions (id, session_token, demand_id, office_key)
     VALUES (?, ?, ?, ?)`
  )
    .bind(crypto.randomUUID(), body.sessionToken, body.demandId, body.officeKey)
    .run();

  return c.json({
    correct: true,
    explanation: demand.quiz_explanation,
  });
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
    quizQuestion?: string;
    quizOptions?: string[];
    quizCorrectIndex?: number;
    quizExplanation?: string;
  } | null;

  if (!body?.sessionToken || !body.officeKey || !body.officeType || !body.tier) {
    return c.json({ error: "Missing required office metadata." }, 400);
  }
  if (!body.title?.trim() || !body.deliverable?.trim() || !body.metricTarget?.trim() || !body.steelmanTradeoff?.trim()) {
    return c.json(
      { error: "Title, concrete deliverable, measurable metric target, and honest steelman tradeoff are all required." },
      400
    );
  }

  // Require at least 1 cleared brief before proposing a new demand (anti-spam / education gate)
  const clearedCount = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM brief_completions WHERE session_token = ?`
  )
    .bind(body.sessionToken)
    .first<{ n: number }>();

  if ((clearedCount?.n ?? 0) < 1) {
    return c.json(
      { error: "Clear at least one 60-Second Tradeoff Brief before proposing a new District Contract demand." },
      403
    );
  }

  const id = `custom-${slugify(body.title)}-${crypto.randomUUID().slice(0, 6)}`;
  const options =
    Array.isArray(body.quizOptions) && body.quizOptions.length >= 2
      ? body.quizOptions.map((o) => o.trim()).filter(Boolean)
      : [
          body.statutoryAuthority?.trim() || "This exact elected office",
          "An unrelated branch of government",
          "Private social media platforms",
        ];
  const correctIdx =
    typeof body.quizCorrectIndex === "number" && body.quizCorrectIndex >= 0 && body.quizCorrectIndex < options.length
      ? body.quizCorrectIndex
      : 0;

  const creatorHash = await sha256Hex(body.sessionToken);

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO policy_demands (
        id, office_key, office_type, tier, title, deliverable, metric_target,
        statutory_authority, baseline_headline, baseline_detail, baseline_source,
        steelman_tradeoff, guardrail, quiz_question, quiz_options_json,
        quiz_correct_index, quiz_explanation, is_custom, created_by_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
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
      (body.baselineSource?.trim() || "Constituent-Submitted Public Record Citation").slice(0, 200),
      body.steelmanTradeoff.trim().slice(0, 500),
      (body.guardrail?.trim() || "Publicly audited 90-day benchmark with clear sunset review.").slice(0, 320),
      (body.quizQuestion?.trim() || `Which office holds direct legal authority to enact "${body.title.trim()}"?`).slice(0, 240),
      JSON.stringify(options),
      correctIdx,
      (body.quizExplanation?.trim() || `Authority rests directly with this office under its statutory jurisdiction.`).slice(0, 320),
      creatorHash
    ),
    c.env.DB.prepare(
      `INSERT OR IGNORE INTO brief_completions (id, session_token, demand_id, office_key) VALUES (?, ?, ?, ?)`
    ).bind(crypto.randomUUID(), body.sessionToken, id, body.officeKey),
  ]);

  return c.json({ ok: true, id }, 201);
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

  // Enforce Proof of Understanding server-side!
  const cleared = await c.env.DB.prepare(
    `SELECT id FROM brief_completions WHERE session_token = ? AND demand_id = ? AND office_key = ? LIMIT 1`
  )
    .bind(body.sessionToken, body.demandId, body.officeKey)
    .first<{ id: string }>();

  if (!cleared) {
    return c.json(
      { error: "Complete the 60-Second Tradeoff Brief for this demand before locking your leverage." },
      403
    );
  }

  const channel: "email" | "sms" = body.contactChannel === "sms" ? "sms" : "email";
  const normalizedContact =
    channel === "sms"
      ? body.contact.replace(/[^0-9+]/g, "")
      : body.contact.trim().toLowerCase();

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

  // Attempt live external delivery ONLY when real provider secrets are configured
  let deliveryMode: "resend_email" | "twilio_sms" | "direct_session_otp" = "direct_session_otp";
  let deliveryNote =
    "Live Twilio SMS & L2/TargetSmart voter-file API keys are not yet attached to this Worker environment. Your pledge is cryptographically deduplicated via SHA-256 + Census street geocoding and labeled 'Geocoded + Direct OTP' until commercial voter-file keys are enabled.";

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
        text: `Enter ${otp} to lock your verified leverage for ${body.jurisdictionName}. Expires in 15 minutes.`,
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

  const ch = await c.env.DB.prepare(
    `SELECT * FROM verification_challenges WHERE id = ? LIMIT 1`
  )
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

  if (!ch) {
    return c.json({ error: "Verification session not found. Please restart verification." }, 404);
  }
  if (ch.verified_at) {
    return c.json({ error: "This verification code has already been used." }, 409);
  }
  if (new Date(ch.expires_at).getTime() < Date.now()) {
    return c.json({ error: "This verification code expired. Request a fresh code." }, 410);
  }

  const suppliedHash = await sha256Hex(`${ch.id}:${body.otp.trim()}`);
  if (!constantTimeEqual(suppliedHash, ch.otp_hash)) {
    return c.json({ error: "Incorrect 6-digit code. Check the code and try again." }, 400);
  }

  const verificationTier = c.env.L2_API_KEY
    ? "twilio_sms_l2_verified"
    : "otp_geocoded_self_attested";
  const referralCode = generateReferralCode(ch.state);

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
  } | null;

  if (
    !body?.officeKey ||
    !body.candidateName?.trim() ||
    !body.campaignEmail?.trim() ||
    !Array.isArray(body.demandIds) ||
    body.demandIds.length === 0 ||
    !body.actionPlanSummary?.trim()
  ) {
    return c.json(
      { error: "Candidate name, campaign email, at least one selected demand, and a 90-day action plan are required." },
      400
    );
  }

  const email = body.campaignEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ error: "Enter a valid campaign email address." }, 400);
  }

  const domain = email.split("@")[1] || "";
  const emailHash = await sha256Hex(email);

  const safeUrl = (raw?: string): string | null => {
    if (!raw?.trim()) return null;
    try {
      const u = new URL(raw.trim());
      if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
      return null;
    } catch {
      return null;
    }
  };

  await c.env.DB.prepare(
    `INSERT INTO candidate_commitments (
      id, office_key, candidate_name, party, campaign_email_hash, campaign_domain,
      campaign_url, demand_ids_json, action_plan_summary, action_plan_url, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'publicly_committed')`
  )
    .bind(
      crypto.randomUUID(),
      body.officeKey,
      body.candidateName.trim().slice(0, 120),
      (body.party?.trim() || "Independent").slice(0, 40),
      emailHash,
      domain.slice(0, 100),
      safeUrl(body.campaignUrl),
      JSON.stringify(body.demandIds.slice(0, 6)),
      body.actionPlanSummary.trim().slice(0, 800),
      safeUrl(body.actionPlanUrl)
    )
    .run();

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
    return c.json({ error: "All accountability receipt fields including primary-source proof URL are required." }, 400);
  }
  if (!["in_progress", "delivered", "broken"].includes(body.status || "")) {
    return c.json({ error: "Status must be in_progress, delivered, or broken." }, 400);
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(body.proofUrl.trim());
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return c.json({ error: "Proof URL must use https:// or http://." }, 400);
    }
  } catch {
    return c.json({ error: "Enter a valid primary-source proof URL (bill, roll call, or CSV budget link)." }, 400);
  }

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
      parsedUrl.toString()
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

export default app;
