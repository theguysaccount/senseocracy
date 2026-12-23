export type Tier = "local" | "state" | "national";

export type OfficeType =
  | "school_board"
  | "city"
  | "county"
  | "state_house"
  | "state_senate"
  | "governor"
  | "us_house"
  | "us_senate"
  | "president";

export type WorkLogCategory =
  | "town_hall"
  | "drafted_bill"
  | "lawmaker_meeting"
  | "budget_audit"
  | "public_tool";

export interface CandidateResult {
  name: string;
  party: string;
  votes: number;
  incumbent?: boolean;
}

export interface SchoolFinanceProfile {
  ncesLeaId: string;
  name: string;
  financeYear: number | null;
  enrollment: number | null;
  totalRevenue: number | null;
  federalRevenue: number | null;
  stateRevenue: number | null;
  localRevenue: number | null;
  totalExpenditure: number | null;
  perPupilSpending: number | null;
  perPupilInstruction: number | null;
  debtOutstanding: number | null;
}

export interface PowerStackOffice {
  officeKey: string;
  tier: Tier;
  officeType: OfficeType;
  state: string;
  districtCode: string;
  jurisdictionName: string;
  officeLabel: string;
  incumbentName: string | null;
  incumbentParty: string | null;
  incumbentEmail: string | null;
  incumbentUrl: string | null;
  electionYear: number | null;
  certificationStatus: string | null;
  winnerName: string | null;
  winnerParty: string | null;
  winnerVotes: number | null;
  runnerUpName: string | null;
  runnerUpParty: string | null;
  runnerUpVotes: number | null;
  totalVotes: number | null;
  marginVotes: number | null;
  marginPct: number | null;
  sourceName: string | null;
  sourceUrl: string | null;
  verifiedBlocCount: number;
  thresholdPct: number | null;
  status: "building" | "tipping_point" | "contract_locked" | "margin_pending";
  candidateCommitmentCount: number;
  candidateCount: number;
  totalCampaignRaised: number | null;
  totalPacAdSpend: number | null;
  schoolFinance?: SchoolFinanceProfile | null;
}

export interface VoterLinks {
  state: string;
  checkRegistrationUrl: string | null;
  registerUrl: string | null;
  pollingPlaceUrl: string | null;
  mailBallotUrl: string | null;
  voterIdUrl: string | null;
}

export interface TreasurySnapshot {
  source: string;
  fetched_at: string;
  fiscal_year: number;
  fy_summary: {
    receipts_usd: number;
    outlays_usd: number;
    deficit_usd: number;
  };
  debt: {
    record_date: string;
    total_public_debt_usd: number;
    debt_held_by_public_usd: number;
  };
  interest_rate: {
    record_date: string;
    avg_interest_rate_pct: number;
  };
}

export interface GeocodedLocation {
  matchedAddress: string;
  lat: number;
  lng: number;
  state: string;
  stateName: string;
  stateFips: string;
  countyName: string | null;
  countyGeoid: string | null;
  placeName: string | null;
  placeGeoid: string | null;
  schoolDistrictName: string | null;
  schoolDistrictGeoid: string | null;
  stateHouseDistrict: string | null;
  stateSenateDistrict: string | null;
  congressionalDistrict: string | null;
  tractGeoid: string | null;
  tractName: string | null;
}

export interface PowerMapResponse {
  location: GeocodedLocation;
  offices: PowerStackOffice[];
  voterLinks: VoterLinks | null;
  treasury: TreasurySnapshot | null;
  fogPoints: FogPoint[];
  cards?: DeckCandidateCard[];
}

export interface FrontPageBootstrap {
  health: HealthStats;
  specimen: ScoutingSpecimen | null;
  tightRaces: RadarRow[];
}

export interface DeckCandidateCard {
  id: string; // officeKey::candidateName or officeKey::SEAT_OPEN
  officeKey: string;
  tier: Tier;
  officeType: OfficeType;
  state: string;
  districtCode: string;
  jurisdictionName: string;
  officeLabel: string;
  marginVotes: number | null;
  marginPct: number | null;
  electionYear: number | null;
  verifiedBlocCount: number;
  schoolFinance?: SchoolFinanceProfile | null;
  candidateIndex: number;
  totalCandidatesInSeat: number;
  isSeatOnlyCard: boolean; // true when no indexed candidate names exist yet (local board)
  candidateName: string;
  party: string;
  role: CandidateLedgerRow["role"] | "open_seat";
  photoUrl: string | null;
  bioguideId: string | null;
  topPolicies: string[];
  policySource: string | null;
  bioSnippet: string | null;
  lastVotes: number | null;
  totalReceipts: number | null;
  individualSharePct: number | null;
  pacSupportSpend: number;
  pacOpposeSpend: number;
  attendancePct: number | null;
  votesCast: number | null;
  totalVotesRecorded: number | null;
  weeklyTownHallPledged: boolean;
  workLogCount: number;
  contractSignedCount: number;
  neighborDraftCount: number;
  topDemandId: string | null;
  topDemandTitle: string | null;
  recentVotes: { billCode: string | null; title: string; vote: string; voteDate: string }[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface PolicyDemand {
  id: string;
  officeKey: string | null;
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
  quizQuestion: string;
  quizOptions: string[];
  quizExplanation: string;
  isCustom: boolean;
  pledgeCount: number;
  clearedBySession: boolean;
  dynamicBaseline?: {
    label: string;
    metrics: { label: string; value: string }[];
    source: string;
  } | null;
}

export interface CandidateWorkLog {
  id: string;
  officeKey: string;
  candidateName: string;
  category: WorkLogCategory;
  title: string;
  summary: string;
  proofUrl: string;
  workDate: string;
}

export interface CandidateLedgerRow {
  name: string;
  party: string;
  role: "incumbent" | "challenger" | "prior_nominee" | "filed_2026" | "signatory";
  lastVotes: number | null;
  status: "publicly_committed" | "no_commitment" | "declined";
  committedDemandIds: string[];
  actionPlanSummary: string | null;
  actionPlanUrl: string | null;
  campaignUrl: string | null;
  signedAt: string | null;
  // Real FEC 2026 Campaign Finance & Super PAC Political Ad Spend
  totalReceipts: number | null;
  totalDisbursements: number | null;
  individualSharePct: number | null;
  pacSupportSpend: number;
  pacOpposeSpend: number;
  coverageEndDate: string | null;
  // Real 119th Congress Floor-Vote Participation
  attendancePct: number | null;
  votesCast: number | null;
  totalVotesRecorded: number | null;
  // Live "Doing The Work Now" + Weekly Town Hall + Policy Slate
  policyWillPass: string | null;
  policyWillVeto: string | null;
  weeklyTownHallPledged: boolean;
  townHallScheduleUrl: string | null;
  workLogs: CandidateWorkLog[];
  neighborDraftCount: number;
}

export interface CongressVoteRecord {
  voteId: string;
  chamber: string;
  voteDate: string;
  billCode: string | null;
  title: string;
  result: string;
  yeas: number;
  nays: number;
  sourceUrl: string | null;
  memberVote: string | null;
  memberName: string | null;
}

export interface AccountabilityReceipt {
  id: string;
  officeKey: string;
  demandId: string;
  demandTitle: string | null;
  officialName: string;
  status: "in_progress" | "delivered" | "broken";
  summary: string;
  proofUrl: string;
  recordedAt: string;
}

export interface FogPoint {
  tractGeoid: string;
  tractName: string;
  officeKey: string;
  jurisdictionName: string;
  state: string;
  lat: number;
  lng: number;
  verifiedCount: number;
}

export interface OfficeDetailResponse {
  officeKey: string;
  verifiedBlocCount: number;
  demands: PolicyDemand[];
  candidates: CandidateLedgerRow[];
  congressVotes: CongressVoteRecord[];
  receipts: AccountabilityReceipt[];
  fogPoints: FogPoint[];
}

export interface RadarRow {
  officeKey: string;
  tier: Tier;
  officeType: OfficeType;
  state: string;
  jurisdictionName: string;
  officeLabel: string;
  electionYear: number;
  winnerName: string;
  winnerParty: string | null;
  runnerUpName: string | null;
  marginVotes: number;
  marginPct: number | null;
  totalVotes: number | null;
  verifiedBlocCount: number;
  thresholdPct: number;
  commitmentCount: number;
  status: "building" | "tipping_point" | "contract_locked";
}

export interface HealthStats {
  ok: boolean;
  totalContests: number;
  totalLegislators: number;
  totalSchoolDistricts: number;
  totalVerifiedPledges: number;
  totalUniqueVoters: number;
  activeDistricts: number;
  totalCommitments: number;
  totalReceipts: number;
  totalRosters: number;
  totalWorkLogs: number;
  tightestRace: {
    officeLabel: string;
    state: string;
    marginVotes: number;
    electionYear: number;
  } | null;
  treasury: TreasurySnapshot | null;
}

export interface ScoutingSpecimen {
  officeKey: string;
  jurisdictionName: string;
  state: string;
  electionYear: number;
  marginVotes: number;
  winnerName: string;
  winnerParty: string | null;
  runnerUpName: string | null;
  photoUrl: string | null;
  bioguideId: string | null;
  topPolicies: string[];
  policySource: string | null;
  bioSnippet: string | null;
  totalReceipts: number;
  individualSharePct: number | null;
  pacTotalSpend: number;
  attendancePct: number | null;
  votesCast: number | null;
  totalVotesRecorded: number | null;
  verifiedBlocCount: number;
  workLogCount: number;
  weeklyTownHallPledged: boolean;
}

export interface RosterPick {
  officeKey: string;
  tier: Tier;
  officeType: OfficeType;
  jurisdictionName: string;
  candidateName: string; // actual candidate name OR "HOLDING_OUT"
  party?: string | null;
  reason?: string;
  marginVotes?: number | null;
}

export interface SharedRoster {
  slug: string;
  authorName: string;
  cityLabel: string;
  state: string;
  tractName: string | null;
  headlineNote: string | null;
  picks: RosterPick[];
  createdAt: string;
}
