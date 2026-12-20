import type {
  FogPoint,
  HealthStats,
  OfficeDetailResponse,
  OfficeType,
  PowerMapResponse,
  RadarRow,
  Tier,
} from "../../shared/types";

const SESSION_KEY = "senseocracy_session_token_v1";

export function getSessionToken(): string {
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing && existing.length >= 16) return existing;
    const next = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return crypto.randomUUID();
  }
}

export function getStoredRefCode(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref) {
      localStorage.setItem("senseocracy_ref_by", ref);
      return ref;
    }
    return localStorage.getItem("senseocracy_ref_by");
  } catch {
    return null;
  }
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchHealth(): Promise<HealthStats> {
  return apiFetch<HealthStats>("/api/health");
}

export function lookupPowerMap(address: string): Promise<PowerMapResponse> {
  return apiFetch<PowerMapResponse>("/api/power-map", {
    method: "POST",
    body: JSON.stringify({ address }),
  });
}

export function fetchOfficeDetail(params: {
  officeKey: string;
  officeType: OfficeType;
  state: string;
  districtCode: string;
  schoolLeaId?: string | null;
  sessionToken: string;
}): Promise<OfficeDetailResponse> {
  const qs = new URLSearchParams({
    officeType: params.officeType,
    state: params.state,
    districtCode: params.districtCode,
    sessionToken: params.sessionToken,
  });
  if (params.schoolLeaId) qs.set("schoolLeaId", params.schoolLeaId);
  return apiFetch<OfficeDetailResponse>(
    `/api/office/${encodeURIComponent(params.officeKey)}?${qs.toString()}`
  );
}

export function submitBriefAnswer(payload: {
  sessionToken: string;
  officeKey: string;
  demandId: string;
  selectedIndex: number;
}): Promise<{ correct: boolean; explanation: string }> {
  return apiFetch("/api/brief/complete", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function createProposal(payload: {
  sessionToken: string;
  officeKey: string;
  officeType: OfficeType;
  tier: Tier;
  title: string;
  deliverable: string;
  metricTarget: string;
  statutoryAuthority: string;
  baselineHeadline: string;
  baselineDetail: string;
  baselineSource: string;
  steelmanTradeoff: string;
  guardrail: string;
}): Promise<{ ok: boolean; id: string }> {
  return apiFetch("/api/proposals", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function startVerification(payload: {
  sessionToken: string;
  voterName: string;
  contact: string;
  contactChannel: "email" | "sms";
  matchedAddress: string;
  state: string;
  countyGeoid?: string | null;
  tractGeoid?: string | null;
  tractName?: string | null;
  lat?: number | null;
  lng?: number | null;
  officeKey: string;
  tier: Tier;
  jurisdictionName: string;
  demandId: string;
  referredByCode?: string | null;
}): Promise<{
  challengeId: string;
  deliveryMode: "resend_email" | "twilio_sms" | "direct_session_otp";
  deliveryNote: string;
  expiresAt: string;
  sessionOtp?: string;
}> {
  return apiFetch("/api/verify/start", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function confirmVerification(payload: {
  challengeId: string;
  otp: string;
}): Promise<{
  ok: boolean;
  alreadyPledged: boolean;
  officeKey: string;
  demandId: string;
  verifiedBlocCount: number;
  demandPledgeCount: number;
  verificationTier: string;
  referralCode: string;
}> {
  return apiFetch("/api/verify/confirm", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function submitCandidateCommitment(payload: {
  officeKey: string;
  candidateName: string;
  party: string;
  campaignEmail: string;
  campaignUrl?: string;
  demandIds: string[];
  actionPlanSummary: string;
  actionPlanUrl?: string;
}): Promise<{ ok: boolean }> {
  return apiFetch("/api/candidates/commit", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function submitAccountabilityReceipt(payload: {
  officeKey: string;
  demandId: string;
  officialName: string;
  status: "in_progress" | "delivered" | "broken";
  summary: string;
  proofUrl: string;
}): Promise<{ ok: boolean }> {
  return apiFetch("/api/receipts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchRadar(params: {
  tier?: string;
  state?: string;
  sort?: "tightest" | "active";
  limit?: number;
}): Promise<{ rows: RadarRow[] }> {
  const qs = new URLSearchParams();
  if (params.tier && params.tier !== "all") qs.set("tier", params.tier);
  if (params.state) qs.set("state", params.state);
  if (params.sort) qs.set("sort", params.sort);
  if (params.limit) qs.set("limit", String(params.limit));
  return apiFetch<{ rows: RadarRow[] }>(`/api/radar?${qs.toString()}`);
}

export function fetchFogPoints(state?: string): Promise<{ points: FogPoint[] }> {
  const qs = state ? `?state=${encodeURIComponent(state)}` : "";
  return apiFetch<{ points: FogPoint[] }>(`/api/fog${qs}`);
}

export function formatNum(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return Math.round(n).toLocaleString("en-US");
}

export function formatUsdCompact(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`;
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

export const TIER_META: Record<
  Tier,
  { label: string; heading: string; note: string; typicalMargin: string }
> = {
  local: {
    label: "Local",
    heading: "Local · Closest to Home",
    note: "School boards, cities, and counties — where one organized neighborhood flips the race.",
    typicalMargin: "200 – 2,500 votes",
  },
  state: {
    label: "State",
    heading: "State · Where Most Laws Live",
    note: "Legislatures and governors controlling healthcare billing, housing zoning, utilities, and licensing.",
    typicalMargin: "2,000 – 25,000 votes",
  },
  national: {
    label: "Federal",
    heading: "Federal · Congress & White House",
    note: "U.S. House, U.S. Senate, and your state's electoral margin — audited against live roll-call votes.",
    typicalMargin: "15,000 – 150,000+ votes",
  },
};

export const OFFICE_TYPE_LABEL: Record<OfficeType, string> = {
  school_board: "School Board",
  city: "City & Mayor",
  county: "County",
  state_house: "State House",
  state_senate: "State Senate",
  governor: "Governor",
  us_house: "U.S. House",
  us_senate: "U.S. Senate",
  president: "U.S. President",
};

export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
