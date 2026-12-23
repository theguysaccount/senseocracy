import type {
  ChatMessage,
  DeckCandidateCard,
  FogPoint,
  FrontPageBootstrap,
  HealthStats,
  OfficeDetailResponse,
  OfficeType,
  PowerMapResponse,
  PowerStackOffice,
  RadarRow,
  RosterPick,
  ScoutingSpecimen,
  SharedRoster,
  Tier,
  WorkLogCategory,
} from "../../shared/types";

const SESSION_KEY = "senseocracy_session_token_v1";
const ROSTER_LOCAL_KEY = "senseocracy_draft_roster_v1";
const REF_KEY = "senseocracy_ref_by";
const LOCAL_KEY_PREFIX = "senseocracy_";

export const SUPPORT_EMAIL = "support@senseocracy.org";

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
      localStorage.setItem(REF_KEY, ref);
      return ref;
    }
    return localStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}

export function loadLocalDraftPicks(): Record<string, RosterPick> {
  try {
    const raw = localStorage.getItem(ROSTER_LOCAL_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, RosterPick>;
  } catch {
    return {};
  }
}

export function saveLocalDraftPicks(picks: Record<string, RosterPick>): void {
  try {
    localStorage.setItem(ROSTER_LOCAL_KEY, JSON.stringify(picks));
  } catch {
    // Ignore storage quota issues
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

export function fetchFrontPage(): Promise<FrontPageBootstrap> {
  return apiFetch<FrontPageBootstrap>("/api/front-page");
}

export function fetchSpecimen(): Promise<{ specimen: ScoutingSpecimen | null }> {
  return apiFetch<{ specimen: ScoutingSpecimen | null }>("/api/specimen");
}

export function lookupPowerMap(address: string, fresh = false): Promise<PowerMapResponse> {
  return apiFetch<PowerMapResponse>("/api/power-map", {
    method: "POST",
    body: JSON.stringify({ address, includeDeck: true, fresh }),
  });
}

export function fetchSwipeDeck(
  offices: PowerStackOffice[],
  state: string
): Promise<{ cards: DeckCandidateCard[] }> {
  return apiFetch<{ cards: DeckCandidateCard[] }>("/api/deck", {
    method: "POST",
    body: JSON.stringify({ offices, state }),
  });
}

export function enrichCandidateCard(card: DeckCandidateCard): Promise<{
  photoUrl: string | null;
  topPolicies: string[];
  policySource: string | null;
  bioSnippet: string | null;
}> {
  return apiFetch("/api/enrich-card", {
    method: "POST",
    body: JSON.stringify({ card }),
  });
}

export function chatWithPolitician(payload: {
  card: DeckCandidateCard;
  messages: ChatMessage[];
  question: string;
  streetSummary?: string;
}): Promise<{ reply: string; model: string }> {
  return apiFetch<{ reply: string; model: string }>("/api/chat", {
    method: "POST",
    body: JSON.stringify(payload),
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

export function submitWorkLog(payload: {
  officeKey: string;
  candidateName: string;
  category: WorkLogCategory;
  title: string;
  summary: string;
  proofUrl: string;
  workDate?: string;
}): Promise<{ ok: boolean }> {
  return apiFetch("/api/work-logs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function saveDraftPick(payload: {
  sessionToken: string;
  officeKey: string;
  candidateName: string;
  note?: string;
  state: string;
}): Promise<{ ok: boolean; neighborDraftCount: number }> {
  return apiFetch("/api/draft", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function publishSharedRoster(payload: {
  authorName: string;
  cityLabel: string;
  state: string;
  tractName?: string | null;
  headlineNote?: string | null;
  picks: RosterPick[];
}): Promise<{ ok: boolean; slug: string }> {
  return apiFetch("/api/rosters", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ---------------------------------------------------------------------------
// Store compliance: content reporting + in-app data deletion
// ---------------------------------------------------------------------------

export type ContentReportReason =
  | "inaccurate"
  | "offensive"
  | "impersonation"
  | "harmful"
  | "other"
  | "unspecified";

/** Flag an AI reply (or other in-app content) for human review. */
export function reportContent(payload: {
  contentType?: "ai_chat_reply" | "shared_roster" | "user_content" | "other";
  officeKey?: string | null;
  subjectName?: string | null;
  reportedText: string;
  contextText?: string | null;
  reason?: ContentReportReason;
  details?: string | null;
  model?: string | null;
}): Promise<{ ok: boolean; id: string; stored: boolean }> {
  let sessionToken: string | undefined;
  try {
    sessionToken = localStorage.getItem(SESSION_KEY) || undefined;
  } catch {
    sessionToken = undefined;
  }
  return apiFetch("/api/report-content", {
    method: "POST",
    body: JSON.stringify({ ...payload, sessionToken }),
  });
}

/** Number of items Senseocracy currently keeps in this device's storage (for the settings sheet). */
export function countLocalDataKeys(): number {
  try {
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      if (localStorage.key(i)?.startsWith(LOCAL_KEY_PREFIX)) n++;
    }
    return n;
  } catch {
    return 0;
  }
}

function clearLocalData(): void {
  for (const store of [() => localStorage, () => sessionStorage]) {
    try {
      const s = store();
      const doomed: string[] = [];
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k && k.startsWith(LOCAL_KEY_PREFIX)) doomed.push(k);
      }
      for (const k of doomed) s.removeItem(k);
    } catch {
      // Storage unavailable (private mode) — nothing to clear.
    }
  }
}

/**
 * "Clear My Local & Session Data": deletes this session's server-side rows, then wipes everything
 * Senseocracy stored on the device. Server first — if it fails we keep the local token so the
 * user can retry instead of orphaning undeletable rows.
 */
export async function clearAllUserData(): Promise<{
  draftPicks: number;
  briefCompletions: number;
}> {
  let token: string | null = null;
  try {
    token = localStorage.getItem(SESSION_KEY);
  } catch {
    token = null;
  }

  let deleted = { draftPicks: 0, briefCompletions: 0 };
  if (token) {
    const res = await apiFetch<{
      ok: boolean;
      deleted: { draftPicks: number; briefCompletions: number };
    }>(`/api/session/${encodeURIComponent(token)}`, { method: "DELETE" });
    deleted = res.deleted;
  }

  clearLocalData();
  return deleted;
}

export function fetchSharedRoster(slug: string): Promise<{ roster: SharedRoster }> {
  return apiFetch<{ roster: SharedRoster }>(`/api/rosters/${encodeURIComponent(slug)}`);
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
  policyWillPass?: string;
  policyWillVeto?: string;
  weeklyTownHallPledged?: boolean;
  townHallScheduleUrl?: string;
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
  if (abs >= 1e3) return `${sign}$${Math.round(abs / 1e3).toLocaleString("en-US")}K`;
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

export const WORK_CATEGORY_LABEL: Record<WorkLogCategory, string> = {
  town_hall: "Open Town Hall",
  drafted_bill: "Drafted Legislation",
  lawmaker_meeting: "Meeting w/ Sitting Official",
  budget_audit: "Public Budget Audit",
  public_tool: "Civic Tool / Deliverable",
};

export const TIER_META: Record<
  Tier,
  { label: string; heading: string; note: string; typicalMargin: string }
> = {
  local: {
    label: "Local",
    heading: "Local · Closest to Home",
    note: "School boards, mayors, city councils & counties — where 4,000–5,000 (or fewer) neighbors decide the seat.",
    typicalMargin: "200 – 5,000 votes",
  },
  state: {
    label: "State",
    heading: "State · Where Most Laws Live",
    note: "State House, State Senate & Governor — controlling housing, healthcare billing, utilities, and schools.",
    typicalMargin: "2,000 – 25,000 votes",
  },
  national: {
    label: "Federal",
    heading: "Federal · Congress & White House",
    note: "U.S. House (~765K residents/seat vs. 33K in 1790), U.S. Senate & Electoral Margin — tracked against FEC money & roll calls.",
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
