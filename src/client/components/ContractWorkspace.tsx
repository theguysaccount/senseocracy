import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ExternalLink, Loader2, X } from "lucide-react";
import type {
  CandidateLedgerRow,
  FogPoint,
  GeocodedLocation,
  OfficeDetailResponse,
  PolicyDemand,
  PowerStackOffice,
  RosterPick,
  WorkLogCategory,
} from "../../shared/types";
import {
  createProposal,
  formatNum,
  formatUsdCompact,
  OFFICE_TYPE_LABEL,
  ROMAN,
  submitAccountabilityReceipt,
  submitCandidateCommitment,
  submitWorkLog,
  TIER_META,
  WORK_CATEGORY_LABEL,
} from "../lib/api";
import { PrecinctFogMap } from "./PrecinctFogMap";

interface ContractWorkspaceProps {
  office: PowerStackOffice;
  allOffices: PowerStackOffice[];
  location: GeocodedLocation;
  detail: OfficeDetailResponse | null;
  loading: boolean;
  sessionToken: string;
  stateFogPoints: FogPoint[];
  currentPick: RosterPick | null;
  onDraftPick: (candidateName: string, party?: string | null) => Promise<void>;
  onBackToBallot: () => void;
  onSelectOffice: (office: PowerStackOffice) => void;
  onOpenBrief: (demand: PolicyDemand) => void;
  onOpenVerify: (demand: PolicyDemand) => void;
  onOpenShare: (topDemand: PolicyDemand | null) => void;
  onOpenRosterShare: () => void;
  onRefresh: () => Promise<void>;
}

export function ContractWorkspace({
  office,
  allOffices,
  location,
  detail,
  loading,
  sessionToken,
  stateFogPoints,
  currentPick,
  onDraftPick,
  onBackToBallot,
  onSelectOffice,
  onOpenBrief,
  onOpenVerify,
  onOpenShare,
  onOpenRosterShare,
  onRefresh,
}: ContractWorkspaceProps) {
  const [showPropose, setShowPropose] = useState(false);
  const [showCandidateForm, setShowCandidateForm] = useState(false);
  const [showReceiptForm, setShowReceiptForm] = useState(false);
  const [workLogTarget, setWorkLogTarget] = useState<string | null>(null);
  const [draftSavingName, setDraftSavingName] = useState<string | null>(null);

  // Proposal form state
  const [propTitle, setPropTitle] = useState("");
  const [propDeliverable, setPropDeliverable] = useState("");
  const [propMetric, setPropMetric] = useState("");
  const [propBaseline, setPropBaseline] = useState("");
  const [propSource, setPropSource] = useState("");
  const [propTradeoff, setPropTradeoff] = useState("");
  const [propGuardrail, setPropGuardrail] = useState("");
  const [propSubmitting, setPropSubmitting] = useState(false);
  const [propError, setPropError] = useState<string | null>(null);

  // Candidate profile + contract sign-on state
  const [candName, setCandName] = useState("");
  const [candParty, setCandParty] = useState("Independent");
  const [candEmail, setCandEmail] = useState("");
  const [candUrl, setCandUrl] = useState("");
  const [candDemandIds, setCandDemandIds] = useState<string[]>([]);
  const [candWillPass, setCandWillPass] = useState("");
  const [candWillVeto, setCandWillVeto] = useState("");
  const [candWeeklyTH, setCandWeeklyTH] = useState(true);
  const [candTHUrl, setCandTHUrl] = useState("");
  const [candPlan, setCandPlan] = useState("");
  const [candPlanUrl, setCandPlanUrl] = useState("");
  const [candSubmitting, setCandSubmitting] = useState(false);
  const [candError, setCandError] = useState<string | null>(null);

  // "Doing The Work Now" proof-of-work log form state
  const [wlCategory, setWlCategory] = useState<WorkLogCategory>("town_hall");
  const [wlTitle, setWlTitle] = useState("");
  const [wlSummary, setWlSummary] = useState("");
  const [wlProofUrl, setWlProofUrl] = useState("");
  const [wlDate, setWlDate] = useState(new Date().toISOString().slice(0, 10));
  const [wlSubmitting, setWlSubmitting] = useState(false);
  const [wlError, setWlError] = useState<string | null>(null);

  // Receipt form state
  const [recDemandId, setRecDemandId] = useState("");
  const [recOfficial, setRecOfficial] = useState(office.incumbentName || "");
  const [recStatus, setRecStatus] = useState<"in_progress" | "delivered" | "broken">("in_progress");
  const [recSummary, setRecSummary] = useState("");
  const [recProofUrl, setRecProofUrl] = useState("");
  const [recSubmitting, setRecSubmitting] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);

  const demands = detail?.demands ?? [];
  const top3Demands = demands.slice(0, 3);
  const candidates = detail?.candidates ?? [];
  const clearedAny = demands.some((d) => d.clearedBySession);
  const remaining =
    office.marginVotes !== null ? Math.max(office.marginVotes - office.verifiedBlocCount, 0) : null;
  const pctBar =
    office.thresholdPct !== null ? Math.min(Math.max(office.thresholdPct, 0), 100) : 0;

  async function handleSelectDraft(name: string, party?: string | null) {
    setDraftSavingName(name);
    try {
      await onDraftPick(name, party);
      await onRefresh();
    } finally {
      setDraftSavingName(null);
    }
  }

  async function handleWorkLogSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!workLogTarget) return;
    setWlError(null);
    setWlSubmitting(true);
    try {
      await submitWorkLog({
        officeKey: office.officeKey,
        candidateName: workLogTarget,
        category: wlCategory,
        title: wlTitle,
        summary: wlSummary,
        proofUrl: wlProofUrl,
        workDate: wlDate,
      });
      setWlTitle("");
      setWlSummary("");
      setWlProofUrl("");
      setWorkLogTarget(null);
      await onRefresh();
    } catch (err) {
      setWlError(err instanceof Error ? err.message : "Failed to log proof of work.");
    } finally {
      setWlSubmitting(false);
    }
  }

  async function handleProposalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPropError(null);
    setPropSubmitting(true);
    try {
      await createProposal({
        sessionToken,
        officeKey: office.officeKey,
        officeType: office.officeType,
        tier: office.tier,
        title: propTitle,
        deliverable: propDeliverable,
        metricTarget: propMetric,
        statutoryAuthority: `Direct jurisdiction of ${office.officeLabel}`,
        baselineHeadline: propTitle,
        baselineDetail: propBaseline || propDeliverable,
        baselineSource: propSource || "Public municipal/state record",
        steelmanTradeoff: propTradeoff,
        guardrail: propGuardrail || "Public 90-day benchmark review",
      });
      setPropTitle("");
      setPropDeliverable("");
      setPropMetric("");
      setPropBaseline("");
      setPropSource("");
      setPropTradeoff("");
      setPropGuardrail("");
      setShowPropose(false);
      await onRefresh();
    } catch (err) {
      setPropError(err instanceof Error ? err.message : "Failed to submit demand.");
    } finally {
      setPropSubmitting(false);
    }
  }

  async function handleCandidateCommit(e: React.FormEvent) {
    e.preventDefault();
    setCandError(null);
    const chosen = candDemandIds.length > 0 ? candDemandIds : top3Demands.map((d) => d.id);
    setCandSubmitting(true);
    try {
      await submitCandidateCommitment({
        officeKey: office.officeKey,
        candidateName: candName,
        party: candParty,
        campaignEmail: candEmail,
        campaignUrl: candUrl || undefined,
        demandIds: chosen,
        actionPlanSummary: candPlan,
        actionPlanUrl: candPlanUrl || undefined,
        policyWillPass: candWillPass || undefined,
        policyWillVeto: candWillVeto || undefined,
        weeklyTownHallPledged: candWeeklyTH,
        townHallScheduleUrl: candTHUrl || undefined,
      });
      setCandName("");
      setCandEmail("");
      setCandUrl("");
      setCandWillPass("");
      setCandWillVeto("");
      setCandTHUrl("");
      setCandPlan("");
      setCandPlanUrl("");
      setCandDemandIds([]);
      setShowCandidateForm(false);
      await onRefresh();
    } catch (err) {
      setCandError(err instanceof Error ? err.message : "Failed to record commitment.");
    } finally {
      setCandSubmitting(false);
    }
  }

  async function handleReceiptSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRecError(null);
    setRecSubmitting(true);
    try {
      await submitAccountabilityReceipt({
        officeKey: office.officeKey,
        demandId: recDemandId || top3Demands[0]?.id || "general",
        officialName: recOfficial || office.incumbentName || "Officeholder",
        status: recStatus,
        summary: recSummary,
        proofUrl: recProofUrl,
      });
      setRecSummary("");
      setRecProofUrl("");
      setShowReceiptForm(false);
      await onRefresh();
    } catch (err) {
      setRecError(err instanceof Error ? err.message : "Failed to log receipt.");
    } finally {
      setRecSubmitting(false);
    }
  }

  const renderCandidateCard = (cand: CandidateLedgerRow) => {
    const isDrafted = currentPick?.candidateName === cand.name;
    const pacTotal = Math.round((cand.pacSupportSpend || 0) + (cand.pacOpposeSpend || 0));

    return (
      <div
        key={cand.name}
        className={`border transition ${
          isDrafted
            ? "border-[#1D4ED8] bg-[#F8FAFF] shadow-[0_4px_16px_rgba(29,78,216,0.08)]"
            : "border-[#D5DDE7] bg-white"
        }`}
      >
        {/* Top Row: Name, Standing, Neighbor Draft Count & Draft Pick Button */}
        <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.12em]">
              <span className="font-semibold text-[#163766]">
                {cand.role.replace("_", " ")}
              </span>
              <span className="text-[#B8C7DC]">·</span>
              <span className="text-[#465872]">{cand.party}</span>
              {cand.lastVotes !== null && (
                <>
                  <span className="text-[#B8C7DC]">·</span>
                  <span className="text-[#6C7D96]">
                    Last ballot: {formatNum(cand.lastVotes)} votes
                  </span>
                </>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <h3 className="font-editorial text-[22px] font-medium leading-tight text-[#0B1F3A]">
                {cand.name}
              </h3>
              {cand.status === "publicly_committed" && (
                <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                  ✓ Signed Contract ({cand.committedDemandIds.length}/3)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="font-mono-num text-[15px] font-semibold text-[#0B1F3A] leading-none">
                {formatNum(cand.neighborDraftCount)}
              </div>
              <div className="mt-0.5 font-mono-num text-[9px] uppercase tracking-wider text-[#6C7D96]">
                drafted
              </div>
            </div>

            <button
              type="button"
              disabled={draftSavingName === cand.name}
              onClick={() => void handleSelectDraft(cand.name, cand.party)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-[12px] font-medium transition cursor-pointer ${
                isDrafted
                  ? "bg-[#1D4ED8] text-white"
                  : "border border-[#0B1F3A] bg-white text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white"
              }`}
            >
              {isDrafted ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  On My Roster
                </>
              ) : draftSavingName === cand.name ? (
                "Saving…"
              ) : (
                "Draft for My Roster"
              )}
            </button>
          </div>
        </div>

        {/* 5-Column Baseball-Card Official Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-px border-y border-[#E5EBF2] bg-[#E5EBF2]">
          <div className="bg-[#FAF9F6] px-3.5 py-3">
            <div className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#6C7D96]">
              Campaign Raised
            </div>
            <div className="mt-1 font-mono-num text-[15px] font-semibold text-[#0B1F3A]">
              {cand.totalReceipts !== null ? formatUsdCompact(cand.totalReceipts) : "Local / N/A"}
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] text-[#465872]">
              {cand.individualSharePct !== null
                ? `${cand.individualSharePct}% individuals`
                : cand.coverageEndDate
                  ? `FEC ${cand.coverageEndDate}`
                  : "State/local filing"}
            </div>
          </div>

          <div className="bg-[#FAF9F6] px-3.5 py-3">
            <div className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#6C7D96]">
              Outside PAC Ads
            </div>
            <div
              className={`mt-1 font-mono-num text-[15px] font-semibold ${
                pacTotal > 0 ? "text-[#B91C1C]" : "text-[#465872]"
              }`}
            >
              {pacTotal > 0 ? formatUsdCompact(pacTotal) : "$0"}
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] text-[#6C7D96]">
              {pacTotal > 0
                ? `${formatUsdCompact(cand.pacSupportSpend)} for · ${formatUsdCompact(cand.pacOpposeSpend)} vs`
                : "FEC IE spend"}
            </div>
          </div>

          <div className="bg-[#FAF9F6] px-3.5 py-3">
            <div className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#6C7D96]">
              Floor Record
            </div>
            <div className="mt-1 font-mono-num text-[15px] font-semibold text-[#0B1F3A]">
              {cand.attendancePct !== null ? `${cand.attendancePct}%` : "No roll calls"}
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] text-[#6C7D96]">
              {cand.votesCast !== null
                ? `${formatNum(cand.votesCast)} / ${formatNum(cand.totalVotesRecorded)} votes`
                : "119th Congress"}
            </div>
          </div>

          <div className="bg-[#FAF9F6] px-3.5 py-3">
            <div className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#6C7D96]">
              Weekly Town Hall
            </div>
            <div
              className={`mt-1 font-mono-num text-[13px] font-semibold ${
                cand.weeklyTownHallPledged ? "text-[#1D4ED8]" : "text-[#B91C1C]"
              }`}
            >
              {cand.weeklyTownHallPledged ? "✓ Committed" : "Not Committed"}
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] text-[#6C7D96]">
              {cand.townHallScheduleUrl ? (
                <a
                  href={cand.townHallScheduleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#163766] underline"
                >
                  Open schedule ↗
                </a>
              ) : (
                "Weekly Q&A standard"
              )}
            </div>
          </div>

          <div className="bg-[#FAF9F6] px-3.5 py-3 col-span-2 sm:col-span-1">
            <div className="font-mono-num text-[9px] uppercase tracking-[0.1em] text-[#6C7D96]">
              Doing The Work Now
            </div>
            <div className="mt-1 font-mono-num text-[15px] font-semibold text-[#0B1F3A]">
              {cand.workLogs.length} logged
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] text-[#6C7D96]">
              Pre-election proof
            </div>
          </div>
        </div>

        {/* Policy Slate (Will Pass / Will Veto) + Work Logs */}
        {(cand.policyWillPass || cand.policyWillVeto || cand.actionPlanSummary || cand.workLogs.length > 0) && (
          <div className="px-5 py-3.5 space-y-2.5 text-[13px] bg-white">
            {cand.policyWillPass && (
              <div>
                <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#163766] font-semibold">
                  Will Pass:{" "}
                </span>
                <span className="text-[#0B1F3A]">{cand.policyWillPass}</span>
              </div>
            )}
            {cand.policyWillVeto && (
              <div>
                <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#B91C1C] font-semibold">
                  Will Oppose / Veto:{" "}
                </span>
                <span className="text-[#0B1F3A]">{cand.policyWillVeto}</span>
              </div>
            )}
            {cand.actionPlanSummary && (
              <div className="border-l-2 border-[#1D4ED8] pl-3">
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#1D4ED8] font-semibold">
                  Signed 90-Day Action Plan
                </div>
                <p className="mt-0.5 text-[#35465E]">{cand.actionPlanSummary}</p>
                {cand.actionPlanUrl && (
                  <a
                    href={cand.actionPlanUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-mono-num text-[11px] text-[#163766] underline"
                  >
                    Read full plan <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
            {cand.workLogs.length > 0 && (
              <div className="pt-1 space-y-1.5">
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#163766] font-semibold">
                  Verified Work Done Before Election Day
                </div>
                {cand.workLogs.map((wl) => (
                  <div
                    key={wl.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 border border-[#E5EBF2] bg-[#FAF9F6] px-3 py-2 text-[12px]"
                  >
                    <div>
                      <span className="font-mono-num text-[10px] uppercase text-[#163766] font-semibold">
                        [{WORK_CATEGORY_LABEL[wl.category]}]
                      </span>{" "}
                      <strong className="text-[#0B1F3A]">{wl.title}</strong> —{" "}
                      <span className="text-[#465872]">{wl.summary}</span>
                    </div>
                    <a
                      href={wl.proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono-num text-[11px] text-[#163766] underline shrink-0"
                    >
                      Proof ({wl.workDate}) ↗
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quiet Footer: Log Proof of Work */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EBF2] bg-[#FAF9F6] px-5 py-2.5 text-[12px]">
          <button
            type="button"
            onClick={() => setWorkLogTarget(cand.name)}
            className="text-[#163766] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#B91C1C] cursor-pointer"
          >
            + Log &ldquo;Doing The Work Now&rdquo; proof for {cand.name}
          </button>
          {cand.campaignUrl && (
            <a
              href={cand.campaignUrl}
              target="_blank"
              rel="noreferrer"
              className="font-mono-num text-[11px] text-[#465872] hover:text-[#0B1F3A]"
            >
              Campaign site ↗
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
      {/* Breadcrumb + Quick Office Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
        <button
          type="button"
          onClick={onBackToBallot}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#163766] hover:text-[#B91C1C] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Draft Board ({allOffices.length} seats)
        </button>

        <select
          aria-label="Switch seat on your street"
          value={office.officeKey}
          onChange={(e) => {
            const next = allOffices.find((o) => o.officeKey === e.target.value);
            if (next) onSelectOffice(next);
          }}
          className="border border-[#D5DDE7] bg-white px-3 py-1.5 text-[12px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
        >
          {allOffices.map((o) => (
            <option key={o.officeKey} value={o.officeKey}>
              {TIER_META[o.tier].label} · {OFFICE_TYPE_LABEL[o.officeType]} — {o.jurisdictionName}
            </option>
          ))}
        </select>
      </div>

      {/* THE SCOUTING ROOM & PUBLIC CONTRACT CHARTER */}
      <article className="civic-rule-sheet border border-[#D5DDE7] bg-white px-6 py-8 shadow-[0_6px_28px_rgba(11,31,58,0.05)] sm:px-10 sm:py-10">
        {/* Sheet Header */}
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E5EBF2] pb-7">
          <div className="max-w-xl">
            <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#163766]">
              <span className="text-[#B91C1C]">★</span> {TIER_META[office.tier].label} Scouting
              Room · {OFFICE_TYPE_LABEL[office.officeType]}
              {office.electionYear ? ` · ${office.electionYear} Record` : ""}
            </div>
            <h1 className="mt-2 font-editorial text-[2rem] font-normal leading-[1.12] tracking-[-0.02em] text-[#0B1F3A] sm:text-[2.4rem] text-balance">
              {office.officeLabel}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#465872]">
              {office.incumbentName && (
                <span>
                  {office.officeType === "president"
                    ? `${office.electionYear || 2024} state winner: `
                    : "Current officeholder: "}
                  <strong className="font-medium text-[#0B1F3A]">{office.incumbentName}</strong>
                  {office.incumbentParty ? ` (${office.incumbentParty})` : ""}
                </span>
              )}
              {office.incumbentEmail && (
                <a
                  href={`mailto:${office.incumbentEmail}`}
                  className="font-mono-num text-[12px] text-[#163766] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#B91C1C]"
                >
                  {office.incumbentEmail}
                </a>
              )}
            </div>
            {office.officeType === "us_house" && (
              <p className="mt-2 font-mono-num text-[11px] text-[#6C7D96]">
                Scale context: ~765,000 residents per U.S. House seat today (up from ~33,000 in 1790).
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onOpenRosterShare}
              className="bg-[#0B1F3A] px-3.5 py-2 text-[12px] font-medium text-white transition hover:bg-[#163766] cursor-pointer"
            >
              Share My Roster
            </button>
            <button
              type="button"
              onClick={() => onOpenShare(top3Demands[0] ?? null)}
              className="border border-[#0B1F3A] bg-white px-3.5 py-2 text-[12px] font-medium text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
            >
              Block Notice PNG
            </button>
          </div>
        </div>

        {/* Swing Margin & Leverage Telemetry Strip */}
        <div className="border-b border-[#E5EBF2] py-6">
          <div className="grid gap-6 sm:grid-cols-3 sm:items-end">
            <div>
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6C7D96]">
                {office.marginVotes !== null ? "Swing Margin to Decide Seat" : "Local Canvass Margin"}
              </div>
              <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#B91C1C]">
                {office.marginVotes !== null ? (
                  <>
                    {formatNum(office.marginVotes)}{" "}
                    <span className="text-[16px] font-normal text-[#465872]">
                      {office.marginVotes === 1 ? "vote" : "votes"}
                    </span>
                  </>
                ) : (
                  <span className="text-[22px] italic text-[#6C7D96]">Canvass pending</span>
                )}
              </div>
            </div>

            <div>
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6C7D96]">
                Verified Swing Bloc Pledged
              </div>
              <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#163766]">
                {formatNum(office.verifiedBlocCount)}
                {office.marginVotes !== null && (
                  <span className="ml-2 font-mono-num text-[12px] font-normal text-[#6C7D96]">
                    ({office.thresholdPct ?? 0}%)
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6C7D96]">
                {office.schoolFinance?.totalRevenue
                  ? `District Budget (FY${office.schoolFinance.financeYear || 2024})`
                  : office.totalCampaignRaised
                    ? "Total Raised in Race (FEC)"
                    : "Your Draft Status"}
              </div>
              {office.schoolFinance?.totalRevenue ? (
                <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#0B1F3A]">
                  {formatUsdCompact(office.schoolFinance.totalRevenue)}
                  <span className="block mt-1 font-mono-num text-[11px] font-normal text-[#6C7D96]">
                    {formatNum(office.schoolFinance.enrollment)} students · $
                    {formatNum(office.schoolFinance.perPupilSpending)}/pupil
                  </span>
                </div>
              ) : office.totalCampaignRaised ? (
                <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#0B1F3A]">
                  {formatUsdCompact(office.totalCampaignRaised)}
                  {office.totalPacAdSpend ? (
                    <span className="block mt-1 font-mono-num text-[11px] font-normal text-[#B91C1C]">
                      + {formatUsdCompact(office.totalPacAdSpend)} outside PAC ads
                    </span>
                  ) : null}
                </div>
              ) : (
                <div className="mt-1 font-editorial text-[22px] font-medium leading-tight text-[#0B1F3A]">
                  {currentPick
                    ? currentPick.candidateName === "HOLDING_OUT"
                      ? "Holding Out"
                      : currentPick.candidateName
                    : "Open Slot"}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5">
            <div className="relative h-[4px] w-full bg-[#E5EBF2]">
              <div
                className="h-full bg-[#163766] transition-all duration-500"
                style={{ width: `${pctBar}%` }}
              />
              {office.marginVotes !== null && (
                <div
                  title="85% Tipping Point"
                  className="absolute -top-1 -bottom-1 w-[2px] bg-[#B91C1C]"
                  style={{ left: "85%" }}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#465872]">
              <span>
                {remaining !== null
                  ? remaining === 0
                    ? "100% swing margin reached — this neighborhood bloc decides the race."
                    : `${formatNum(remaining)} more verified neighbors needed to match the last winning margin.`
                  : "Verified neighbor pledges are tracked live in the public ledger."}
              </span>
              {office.marginVotes !== null && (
                <span className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#B91C1C]">
                  85% tipping point
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Jump Links */}
        <div className="flex flex-wrap gap-6 border-b border-[#E5EBF2] py-3 font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#465872]">
          <a href="#scouting" className="text-[#0B1F3A] font-medium hover:text-[#B91C1C]">
            I. Scout &amp; Draft ({candidates.length})
          </a>
          <a href="#articles" className="hover:text-[#0B1F3A]">
            II. Swing Contract ({demands.length})
          </a>
          <a href="#record" className="hover:text-[#0B1F3A]">
            III. Public Record ({(detail?.receipts.length ?? 0) + (detail?.congressVotes.length ?? 0)})
          </a>
          <a href="#neighborhood" className="hover:text-[#0B1F3A]">
            IV. Local Map ({detail?.fogPoints.length ?? 0})
          </a>
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-16 text-[14px] text-[#465872]">
            <Loader2 className="h-4 w-4 animate-spin text-[#0B1F3A]" />
            Loading scouting cards &amp; public records…
          </div>
        )}

        {/* CHAPTER I: CANDIDATE SCOUTING & DRAFT BOARD */}
        {!loading && (
          <section id="scouting" className="pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-editorial text-[24px] font-medium text-[#0B1F3A]">
                  I. Scout Candidates &amp; Draft Your Pick
                </h2>
                <p className="mt-1 text-[14px] text-[#465872]">
                  Compare real money raised, outside PAC ad spend, floor attendance, weekly open
                  town halls, and work shipped before Election Day.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCandDemandIds(top3Demands.map((d) => d.id));
                  setShowCandidateForm(true);
                }}
                className="text-[13px] font-medium text-[#0B1F3A] underline decoration-[#0B1F3A] underline-offset-4 hover:text-[#B91C1C] cursor-pointer"
              >
                Running for this seat? Claim profile &amp; commit →
              </button>
            </div>

            <div className="mt-6 space-y-4">
              {candidates.length > 0 ? (
                candidates.map(renderCandidateCard)
              ) : (
                <div className="border border-[#D5DDE7] bg-[#FAF9F6] p-6 text-[14px] text-[#465872]">
                  No candidates from the federal/state filing database are indexed for this local
                  seat yet. Any candidate running for{" "}
                  <strong className="text-[#0B1F3A]">{office.officeLabel}</strong> can claim their
                  scouting card, pledge weekly open town halls, and log work done now.
                </div>
              )}

              {/* Hold Out Option ("None Earned My Vote Yet") */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 border px-5 py-4 ${
                  currentPick?.candidateName === "HOLDING_OUT"
                    ? "border-[#B91C1C] bg-[#FEF2F2]"
                    : "border-dashed border-[#B8C7DC] bg-[#FAF9F6]"
                }`}
              >
                <div>
                  <div className="font-medium text-[14px] text-[#0B1F3A]">
                    Nobody here has earned your vote yet?
                  </div>
                  <p className="text-[12px] text-[#465872]">
                    Mark this seat as &ldquo;Holding Out&rdquo; on your roster until a candidate
                    shows real proof of work, commits to weekly town halls, or signs the 3 articles
                    below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSelectDraft("HOLDING_OUT", null)}
                  className={`px-4 py-2 text-[12px] font-medium transition cursor-pointer shrink-0 ${
                    currentPick?.candidateName === "HOLDING_OUT"
                      ? "bg-[#B91C1C] text-white"
                      : "border border-[#B91C1C] bg-white text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white"
                  }`}
                >
                  {currentPick?.candidateName === "HOLDING_OUT"
                    ? "✓ Holding Out on Roster"
                    : "Hold Out for Proof of Work"}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* CHAPTER II: THE SWING-VOTE CONTRACT (3 ARTICLES) */}
        {!loading && (
          <section id="articles" className="mt-12 border-t-2 border-[#0B1F3A] pt-8">
            <div>
              <h2 className="font-editorial text-[24px] font-medium text-[#0B1F3A]">
                II. The Swing-Vote Contract (Lobbying the Future We Want)
              </h2>
              <p className="mt-1 text-[14px] text-[#465872]">
                Clear a 60-second brief (real facts, strongest objection, legal jurisdiction) to add
                your verified vote to this seat&apos;s swing margin.
              </p>
            </div>

            <div className="mt-6 divide-y divide-[#D5DDE7] border-t border-[#D5DDE7]">
              {demands.map((demand, idx) => {
                const roman = ROMAN[idx] || String(idx + 1);
                return (
                  <div key={demand.id} className="py-6">
                    <div className="grid gap-5 sm:grid-cols-12 sm:items-start">
                      <div className="sm:col-span-8">
                        <div className="flex flex-wrap items-center gap-2.5 font-mono-num text-[10px] uppercase tracking-[0.14em]">
                          <span className="font-semibold text-[#163766]">
                            {idx < 3 ? `Article ${roman}` : `Proposed Article ${roman}`}
                          </span>
                          {demand.isCustom && (
                            <span className="text-[#B91C1C]">· Neighbor Drafted</span>
                          )}
                          {demand.clearedBySession && (
                            <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-semibold">
                              · <Check className="h-3 w-3" /> Brief Cleared
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-editorial text-[21px] font-medium leading-snug text-[#0B1F3A]">
                          {demand.title}
                        </h3>

                        <p className="mt-2 text-[14px] leading-[1.65] text-[#35465E]">
                          {demand.deliverable}
                        </p>

                        <p className="mt-2.5 text-[12px] leading-relaxed text-[#6C7D96]">
                          <strong className="font-medium text-[#0B1F3A]">How it is audited:</strong>{" "}
                          {demand.metricTarget}
                        </p>
                      </div>

                      <div className="sm:col-span-4 sm:text-right flex flex-col sm:items-end justify-between gap-3">
                        <div>
                          <div className="font-mono-num text-[24px] font-medium leading-none text-[#0B1F3A]">
                            {formatNum(demand.pledgeCount)}
                          </div>
                          <div className="mt-1 font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6C7D96]">
                            verified pledges
                          </div>
                        </div>

                        {demand.clearedBySession ? (
                          <div className="flex flex-col sm:items-end gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenVerify(demand)}
                              className="inline-flex items-center justify-center gap-1.5 bg-[#B91C1C] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#991B1B] cursor-pointer"
                            >
                              Pledge My Vote (+1)
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenBrief(demand)}
                              className="text-[12px] text-[#465872] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#0B1F3A] cursor-pointer"
                            >
                              Re-read brief
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenBrief(demand)}
                            className="inline-flex items-center justify-center gap-1.5 border border-[#0B1F3A] bg-white px-4 py-2.5 text-[13px] font-medium text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
                          >
                            Read 60-Second Brief
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quiet Propose Demand Drawer */}
            <div className="mt-2 border-t border-[#E5EBF2] pt-4">
              {!showPropose ? (
                <button
                  type="button"
                  onClick={() => setShowPropose(true)}
                  className="text-[13px] text-[#163766] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#B91C1C] cursor-pointer"
                >
                  + Propose a different concrete demand for this office
                </button>
              ) : (
                <form
                  onSubmit={handleProposalSubmit}
                  className="mt-2 border border-[#D5DDE7] bg-[#F1F4F8] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="font-editorial text-[18px] font-medium text-[#0B1F3A]">
                        Draft a new contract article
                      </h4>
                      <p className="text-[12px] text-[#465872]">
                        Must state a measurable deliverable, audit standard, and honest objection.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPropose(false)}
                      className="text-[#465872] hover:text-[#0B1F3A] cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {!clearedAny && (
                    <p className="border-l-2 border-[#B91C1C] pl-3 text-[12px] text-[#B91C1C]">
                      Read and clear at least one 60-second brief above before drafting a new article.
                    </p>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      required
                      value={propTitle}
                      onChange={(e) => setPropTitle(e.target.value)}
                      placeholder="Short article title"
                      className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                    />
                    <input
                      required
                      value={propMetric}
                      onChange={(e) => setPropMetric(e.target.value)}
                      placeholder="Measurable deadline & proof"
                      className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                    />
                  </div>
                  <textarea
                    required
                    rows={2}
                    value={propDeliverable}
                    onChange={(e) => setPropDeliverable(e.target.value)}
                    placeholder="Exact legislative, budget, or executive action required..."
                    className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                  />
                  <textarea
                    required
                    rows={2}
                    value={propTradeoff}
                    onChange={(e) => setPropTradeoff(e.target.value)}
                    placeholder="Strongest honest objection (who bears the cost or what could break?)"
                    className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      value={propBaseline}
                      onChange={(e) => setPropBaseline(e.target.value)}
                      placeholder="Baseline fact (optional)"
                      className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                    />
                    <input
                      value={propSource}
                      onChange={(e) => setPropSource(e.target.value)}
                      placeholder="Public record citation (optional)"
                      className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                    />
                  </div>
                  <input
                    value={propGuardrail}
                    onChange={(e) => setPropGuardrail(e.target.value)}
                    placeholder="Built-in safeguard (optional)"
                    className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                  />

                  {propError && <p className="text-[12px] text-[#B91C1C]">{propError}</p>}

                  <div className="flex justify-end gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowPropose(false)}
                      className="px-3 py-1.5 text-[12px] text-[#465872] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={propSubmitting || !clearedAny}
                      className="bg-[#0B1F3A] px-4 py-2 text-[12px] font-medium text-white disabled:opacity-40 cursor-pointer"
                    >
                      {propSubmitting ? "Publishing…" : "Publish Article"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        )}

        {/* CHAPTER III: PUBLIC RECORD & 90-DAY ACCOUNTABILITY RECEIPTS */}
        {!loading && (
          <section id="record" className="mt-12 border-t-2 border-[#0B1F3A] pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-editorial text-[24px] font-medium text-[#0B1F3A]">
                  III. Public Record &amp; 90-Day Receipts
                </h2>
                <p className="mt-1 text-[14px] text-[#465872]">
                  Primary-source post-election audits alongside official Congressional roll-call votes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRecDemandId(top3Demands[0]?.id || "");
                  setRecOfficial(office.incumbentName || "");
                  setShowReceiptForm((v) => !v);
                }}
                className="text-[13px] font-medium text-[#0B1F3A] underline decoration-[#0B1F3A] underline-offset-4 hover:text-[#B91C1C] cursor-pointer"
              >
                + Log a verified receipt
              </button>
            </div>

            {showReceiptForm && (
              <form
                onSubmit={handleReceiptSubmit}
                className="mt-5 border border-[#D5DDE7] bg-[#F1F4F8] p-5 space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={recDemandId}
                    onChange={(e) => setRecDemandId(e.target.value)}
                    className="border border-[#B8C7DC] bg-white px-2.5 py-2 text-[12px] text-[#0B1F3A]"
                  >
                    {demands.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    value={recOfficial}
                    onChange={(e) => setRecOfficial(e.target.value)}
                    placeholder="Official name"
                    className="border border-[#B8C7DC] bg-white px-2.5 py-2 text-[12px] text-[#0B1F3A]"
                  />
                  <select
                    value={recStatus}
                    onChange={(e) =>
                      setRecStatus(e.target.value as "in_progress" | "delivered" | "broken")
                    }
                    className="border border-[#B8C7DC] bg-white px-2.5 py-2 text-[12px] text-[#0B1F3A]"
                  >
                    <option value="in_progress">In Progress</option>
                    <option value="delivered">Delivered</option>
                    <option value="broken">Broken</option>
                  </select>
                </div>
                <input
                  required
                  type="url"
                  value={recProofUrl}
                  onChange={(e) => setRecProofUrl(e.target.value)}
                  placeholder="Primary-source proof URL (https://...)"
                  className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
                <textarea
                  required
                  rows={2}
                  value={recSummary}
                  onChange={(e) => setRecSummary(e.target.value)}
                  placeholder="Factual 2-sentence summary..."
                  className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
                {recError && <p className="text-[12px] text-[#B91C1C]">{recError}</p>}
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowReceiptForm(false)}
                    className="px-3 py-1.5 text-[12px] text-[#465872] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={recSubmitting}
                    className="bg-[#0B1F3A] px-4 py-2 text-[12px] font-medium text-white cursor-pointer"
                  >
                    {recSubmitting ? "Saving…" : "Record Receipt"}
                  </button>
                </div>
              </form>
            )}

            {detail && detail.receipts.length > 0 ? (
              <div className="mt-5 divide-y divide-[#E5EBF2] border-y border-[#D5DDE7]">
                {detail.receipts.map((rec) => (
                  <div
                    key={rec.id}
                    className="py-4 flex flex-wrap items-start justify-between gap-4"
                  >
                    <div className="max-w-xl">
                      <div className="flex items-center gap-2.5 font-mono-num text-[11px] uppercase tracking-wider">
                        <span
                          className={
                            rec.status === "delivered"
                              ? "font-semibold text-[#1D4ED8]"
                              : rec.status === "broken"
                                ? "font-semibold text-[#B91C1C]"
                                : "font-semibold text-[#163766]"
                          }
                        >
                          {rec.status.replace("_", " ")}
                        </span>
                        <span className="text-[#B8C7DC]">·</span>
                        <span className="text-[#0B1F3A]">{rec.officialName}</span>
                      </div>
                      <p className="mt-1 text-[14px] text-[#35465E]">{rec.summary}</p>
                    </div>
                    <a
                      href={rec.proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[#163766] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#B91C1C]"
                    >
                      Primary source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 border-y border-[#E5EBF2] py-5 text-[14px] text-[#6C7D96]">
                No post-election contract receipts recorded yet.
              </p>
            )}

            {detail && detail.congressVotes.length > 0 && (
              <div className="mt-7">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-editorial text-[19px] font-medium text-[#0B1F3A]">
                    Recent 119th Congress Roll-Call Record
                  </h3>
                  {detail.congressVotes[0]?.memberName && (
                    <span className="font-mono-num text-[11px] text-[#163766]">
                      Tracked member: {detail.congressVotes[0].memberName}
                    </span>
                  )}
                </div>

                <div className="mt-3 divide-y divide-[#E5EBF2] border-y border-[#D5DDE7]">
                  {detail.congressVotes.map((v) => (
                    <div
                      key={v.voteId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13px]"
                    >
                      <div className="min-w-0 max-w-xl">
                        <div className="font-mono-num text-[11px] text-[#6C7D96]">
                          {v.voteDate}
                          {v.billCode ? ` · ${v.billCode}` : ""} · {v.result} ({v.yeas}–{v.nays})
                        </div>
                        <div className="mt-0.5 text-[#0B1F3A] truncate">{v.title}</div>
                      </div>
                      <div className="flex items-center gap-4">
                        {v.memberVote && (
                          <span
                            className={`font-mono-num text-[11px] font-semibold uppercase ${
                              v.memberVote === "Y"
                                ? "text-[#163766]"
                                : v.memberVote === "N"
                                  ? "text-[#B91C1C]"
                                  : "text-[#6C7D96]"
                            }`}
                          >
                            {v.memberVote === "Y" ? "YEA" : v.memberVote === "N" ? "NAY" : v.memberVote}
                          </span>
                        )}
                        {v.sourceUrl && (
                          <a
                            href={v.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[#465872] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#0B1F3A]"
                          >
                            Record <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* CHAPTER IV: YOUR NEIGHBORHOOD ON THE MAP */}
        {!loading && (
          <section id="neighborhood" className="mt-12 border-t-2 border-[#0B1F3A] pt-8">
            <PrecinctFogMap
              location={location}
              office={office}
              officePoints={detail?.fogPoints ?? []}
              statePoints={stateFogPoints}
              onLockFirst={() => {
                const target = demands.find((d) => d.clearedBySession) || demands[0];
                if (!target) return;
                if (target.clearedBySession) onOpenVerify(target);
                else onOpenBrief(target);
              }}
            />
          </section>
        )}
      </article>

      {/* Modal 1: Log "Doing The Work Now" Proof of Work */}
      {workLogTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]">
          <div className="civic-rule-sheet w-full max-w-lg border border-[#0B1F3A] bg-white p-6 sm:p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
                  ★ The Work Is The Marketing · Pre-Election Proof
                </div>
                <h3 className="mt-1 font-editorial text-[23px] font-medium text-[#0B1F3A]">
                  Log Verified Work for {workLogTarget}
                </h3>
                <p className="mt-0.5 text-[12px] text-[#465872]">
                  Requires a primary-source link (town hall livestream, drafted bill, budget audit,
                  or public meeting record).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkLogTarget(null)}
                className="text-[#465872] hover:text-[#0B1F3A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleWorkLogSubmit} className="mt-5 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={wlCategory}
                  onChange={(e) => setWlCategory(e.target.value as WorkLogCategory)}
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                >
                  <option value="town_hall">Open Town Hall</option>
                  <option value="drafted_bill">Drafted Legislation / Ordinance</option>
                  <option value="lawmaker_meeting">Meeting w/ Sitting Official</option>
                  <option value="budget_audit">Public Budget Audit</option>
                  <option value="public_tool">Civic Tool / Deliverable</option>
                </select>
                <input
                  type="date"
                  value={wlDate}
                  onChange={(e) => setWlDate(e.target.value)}
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
              </div>
              <input
                required
                value={wlTitle}
                onChange={(e) => setWlTitle(e.target.value)}
                placeholder="What concrete work was done? (e.g., Weekly Open Town Hall #4 — Permitting Q&A)"
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
              />
              <textarea
                required
                rows={2}
                value={wlSummary}
                onChange={(e) => setWlSummary(e.target.value)}
                placeholder="Brief factual outcome or deliverable achieved..."
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
              />
              <input
                required
                type="url"
                value={wlProofUrl}
                onChange={(e) => setWlProofUrl(e.target.value)}
                placeholder="Primary-source proof URL (https://youtube.com/..., GitHub/PDF bill text, etc.)"
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
              />

              {wlError && <p className="text-[12px] text-[#B91C1C]">{wlError}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setWorkLogTarget(null)}
                  className="px-3.5 py-2 text-[13px] text-[#465872] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={wlSubmitting}
                  className="bg-[#0B1F3A] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#163766] cursor-pointer"
                >
                  {wlSubmitting ? "Recording…" : "Publish Proof of Work"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Candidate Profile Claim, Weekly Town Hall Pledge & Contract Sign-On */}
      {showCandidateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]">
          <div className="civic-rule-sheet max-h-[90vh] overflow-y-auto w-full max-w-lg border border-[#0B1F3A] bg-white p-6 sm:p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
                  ★ Candidate Scouting Portal
                </div>
                <h3 className="mt-1 font-editorial text-[24px] font-medium text-[#0B1F3A]">
                  Claim Your Scouting Card &amp; Commit
                </h3>
                <p className="mt-0.5 text-[13px] text-[#465872]">{office.officeLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCandidateForm(false)}
                className="text-[#465872] hover:text-[#0B1F3A] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCandidateCommit} className="mt-5 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={candName}
                  onChange={(e) => setCandName(e.target.value)}
                  placeholder="Candidate full name"
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
                <input
                  value={candParty}
                  onChange={(e) => setCandParty(e.target.value)}
                  placeholder="Party / Affiliation"
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  type="email"
                  value={candEmail}
                  onChange={(e) => setCandEmail(e.target.value)}
                  placeholder="Official campaign email"
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
                <input
                  type="url"
                  value={candUrl}
                  onChange={(e) => setCandUrl(e.target.value)}
                  placeholder="Campaign site URL (optional)"
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
              </div>

              <input
                value={candWillPass}
                onChange={(e) => setCandWillPass(e.target.value)}
                placeholder="Top bill / ordinance you will fight to PASS"
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
              />
              <input
                value={candWillVeto}
                onChange={(e) => setCandWillVeto(e.target.value)}
                placeholder="What you commit to VETO or vote NO on"
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
              />

              <div className="border border-[#D5DDE7] bg-[#F1F4F8] p-3.5 space-y-2">
                <label className="flex items-start gap-2.5 text-[13px] font-medium text-[#0B1F3A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={candWeeklyTH}
                    onChange={(e) => setCandWeeklyTH(e.target.checked)}
                    className="mt-0.5 accent-[#1D4ED8]"
                  />
                  <span>
                    I pledge to host a public open Town Hall once a week (in-person or livestreamed
                    Q&amp;A).
                  </span>
                </label>
                {candWeeklyTH && (
                  <input
                    type="url"
                    value={candTHUrl}
                    onChange={(e) => setCandTHUrl(e.target.value)}
                    placeholder="Public Town Hall schedule / livestream URL (optional)"
                    className="w-full border border-[#B8C7DC] bg-white px-3 py-1.5 text-[12px] text-[#0B1F3A]"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                  District Contract Articles You Commit To Deliver
                </div>
                {top3Demands.map((d) => {
                  const checked = candDemandIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex items-start gap-2.5 border border-[#E5EBF2] bg-[#FAF9F6] p-2.5 text-[12px] text-[#0B1F3A] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCandDemandIds((prev) =>
                            checked ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                          )
                        }
                        className="mt-0.5 accent-[#0B1F3A]"
                      />
                      <span>{d.title}</span>
                    </label>
                  );
                })}
              </div>

              <textarea
                required
                rows={3}
                value={candPlan}
                onChange={(e) => setCandPlan(e.target.value)}
                placeholder="90-Day Action Plan (and what you are already doing BEFORE election day)..."
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
              />
              <input
                type="url"
                value={candPlanUrl}
                onChange={(e) => setCandPlanUrl(e.target.value)}
                placeholder="Public link to full plan (optional)"
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
              />

              {candError && <p className="text-[12px] text-[#B91C1C]">{candError}</p>}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCandidateForm(false)}
                  className="px-3.5 py-2 text-[13px] text-[#465872] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={candSubmitting}
                  className="bg-[#B91C1C] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#991B1B] cursor-pointer"
                >
                  {candSubmitting ? "Publishing…" : "Publish Candidate Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
