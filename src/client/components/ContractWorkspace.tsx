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

  // Shared presentational class strings (Neo-Modern Red, White & Blue)
  const eyebrowCls = "font-mono-num text-[10px] font-bold uppercase tracking-wider";
  const pillCls = `inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 whitespace-nowrap ${eyebrowCls}`;
  const pillBlue = `${pillCls} bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]`;
  const pillRed = `${pillCls} bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]`;
  const pillNeutral = `${pillCls} bg-[#F4F7FB] border-[#DCE4F0] text-[#475B78]`;
  const jumpCls = `inline-flex items-center rounded-full border px-3 py-1 whitespace-nowrap transition ${eyebrowCls}`;
  const jumpIdleCls = `${jumpCls} border-[#DCE4F0] bg-white text-[#475B78] hover:border-[#0B1F3A] hover:text-[#0B1F3A]`;
  const fieldCls =
    "w-full min-w-0 rounded-xl border-2 border-[#DCE4F0] bg-[#F8FAFC] px-3.5 py-2 text-[16px] sm:text-[13px] font-semibold text-[#0B1F3A] placeholder-[#8295B0] outline-none focus:border-[#2563EB] focus:bg-white";
  const errorCls =
    "rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3 py-2 text-[12px] font-bold text-[#BE123C]";
  const cancelCls =
    "rounded-xl px-3.5 py-2 text-[13px] font-bold text-[#475B78] hover:text-[#0B1F3A] cursor-pointer";
  const closeCls =
    "shrink-0 rounded-full bg-[#F4F7FB] p-2 text-[#475B78] hover:bg-[#0B1F3A] hover:text-white cursor-pointer";
  const sectionTitleCls =
    "font-display text-[22px] font-extrabold leading-tight tracking-tight text-[#0B1F3A] sm:text-[24px]";
  const sectionSubCls = "mt-1 text-[13px] font-medium leading-relaxed text-[#475B78] sm:text-[14px]";
  const statTileCls = "min-w-0 rounded-xl border border-[#DCE4F0] bg-[#F4F7FB] px-3 py-2.5";
  const statLabelCls = "font-mono-num text-[9px] font-bold uppercase tracking-wider text-[#6C7F99]";
  const statSubCls = "mt-0.5 font-mono-num text-[10px] font-medium text-[#6C7F99] break-words";

  const renderCandidateCard = (cand: CandidateLedgerRow) => {
    const isDrafted = currentPick?.candidateName === cand.name;
    const pacTotal = Math.round((cand.pacSupportSpend || 0) + (cand.pacOpposeSpend || 0));

    return (
      <div
        key={cand.name}
        className={`overflow-hidden rounded-2xl border-2 transition ${
          isDrafted
            ? "border-[#2563EB] bg-[#F8FAFF] shadow-[0_8px_24px_rgba(37,99,235,0.12)]"
            : "border-[#DCE4F0] bg-white shadow-xs"
        }`}
      >
        {/* Top Row: Name, Standing, Neighbor Draft Count & Draft Pick Button */}
        <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={pillBlue}>{cand.role.replace("_", " ")}</span>
              <span className={pillNeutral}>{cand.party}</span>
              {cand.lastVotes !== null && (
                <span className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[#6C7F99]">
                  Last ballot: {formatNum(cand.lastVotes)} votes
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <h3 className="min-w-0 break-words font-display text-[20px] font-extrabold leading-tight tracking-tight text-[#0B1F3A]">
                {cand.name}
              </h3>
              {cand.status === "publicly_committed" && (
                <span className={pillBlue}>
                  ✓ Signed Contract ({cand.committedDemandIds.length}/3)
                </span>
              )}
            </div>
          </div>

          <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
            <div className="sm:text-right">
              <div className="font-mono-num text-[16px] font-extrabold leading-none text-[#0B1F3A]">
                {formatNum(cand.neighborDraftCount)}
              </div>
              <div className="mt-0.5 font-mono-num text-[9px] font-bold uppercase tracking-wider text-[#6C7F99]">
                drafted
              </div>
            </div>

            <button
              type="button"
              disabled={draftSavingName === cand.name}
              onClick={() => void handleSelectDraft(cand.name, cand.party)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12px] font-extrabold cursor-pointer disabled:opacity-60 ${
                isDrafted ? "btn-arcade-blue" : "btn-arcade-white"
              }`}
            >
              {isDrafted ? (
                <>
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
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
        <div className="grid grid-cols-2 gap-2 px-4 pb-4 sm:grid-cols-5 sm:px-5">
          <div className={statTileCls}>
            <div className={statLabelCls}>Campaign Raised</div>
            <div className="mt-1 font-mono-num text-[15px] font-extrabold text-[#0B1F3A]">
              {cand.totalReceipts !== null ? formatUsdCompact(cand.totalReceipts) : "Local / N/A"}
            </div>
            <div className={statSubCls}>
              {cand.individualSharePct !== null
                ? `${cand.individualSharePct}% individuals`
                : cand.coverageEndDate
                  ? `FEC ${cand.coverageEndDate}`
                  : "State/local filing"}
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] px-3 py-2.5">
            <div className="font-mono-num text-[9px] font-bold uppercase tracking-wider text-[#BE123C]">
              Outside PAC Ads
            </div>
            <div
              className={`mt-1 font-mono-num text-[15px] font-extrabold ${
                pacTotal > 0 ? "text-[#E11D48]" : "text-[#475B78]"
              }`}
            >
              {pacTotal > 0 ? formatUsdCompact(pacTotal) : "$0"}
            </div>
            <div className={statSubCls}>
              {pacTotal > 0
                ? `${formatUsdCompact(cand.pacSupportSpend)} for · ${formatUsdCompact(cand.pacOpposeSpend)} vs`
                : "FEC IE spend"}
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2.5">
            <div className="font-mono-num text-[9px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              Floor Record
            </div>
            <div className="mt-1 font-mono-num text-[15px] font-extrabold text-[#0B1F3A]">
              {cand.attendancePct !== null ? `${cand.attendancePct}%` : "No roll calls"}
            </div>
            <div className={statSubCls}>
              {cand.votesCast !== null
                ? `${formatNum(cand.votesCast)} / ${formatNum(cand.totalVotesRecorded)} votes`
                : "119th Congress"}
            </div>
          </div>

          <div className={statTileCls}>
            <div className={statLabelCls}>Weekly Town Hall</div>
            <div
              className={`mt-1 font-mono-num text-[13px] font-extrabold ${
                cand.weeklyTownHallPledged ? "text-[#2563EB]" : "text-[#E11D48]"
              }`}
            >
              {cand.weeklyTownHallPledged ? "✓ Committed" : "Not Committed"}
            </div>
            <div className={statSubCls}>
              {cand.townHallScheduleUrl ? (
                <a
                  href={cand.townHallScheduleUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-[#2563EB] underline underline-offset-2 hover:text-[#E11D48]"
                >
                  Open schedule ↗
                </a>
              ) : (
                "Weekly Q&A standard"
              )}
            </div>
          </div>

          <div className={`${statTileCls} col-span-2 sm:col-span-1`}>
            <div className={statLabelCls}>Doing The Work Now</div>
            <div className="mt-1 font-mono-num text-[15px] font-extrabold text-[#0B1F3A]">
              {cand.workLogs.length} logged
            </div>
            <div className={statSubCls}>Pre-election proof</div>
          </div>
        </div>

        {/* Policy Slate (Will Pass / Will Veto) + Work Logs */}
        {(cand.policyWillPass || cand.policyWillVeto || cand.actionPlanSummary || cand.workLogs.length > 0) && (
          <div className="space-y-2.5 border-t border-[#DCE4F0] px-4 py-3.5 text-[13px] sm:px-5">
            {cand.policyWillPass && (
              <div className="break-words">
                <span className={`${eyebrowCls} text-[#1D4ED8]`}>Will Pass: </span>
                <span className="font-semibold text-[#0B1F3A]">{cand.policyWillPass}</span>
              </div>
            )}
            {cand.policyWillVeto && (
              <div className="break-words">
                <span className={`${eyebrowCls} text-[#BE123C]`}>Will Oppose / Veto: </span>
                <span className="font-semibold text-[#0B1F3A]">{cand.policyWillVeto}</span>
              </div>
            )}
            {cand.actionPlanSummary && (
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2.5">
                <div className={`${eyebrowCls} text-[#1D4ED8]`}>Signed 90-Day Action Plan</div>
                <p className="mt-0.5 break-words font-medium text-[#475B78]">
                  {cand.actionPlanSummary}
                </p>
                {cand.actionPlanUrl && (
                  <a
                    href={cand.actionPlanUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-[#2563EB] underline underline-offset-2 hover:text-[#E11D48]"
                  >
                    Read full plan <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}
            {cand.workLogs.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className={`${eyebrowCls} text-[#1D4ED8]`}>
                  Verified Work Done Before Election Day
                </div>
                {cand.workLogs.map((wl) => (
                  <div
                    key={wl.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-[#DCE4F0] bg-[#F4F7FB] px-3 py-2 text-[12px]"
                  >
                    <div className="min-w-0 break-words">
                      <span className="font-mono-num text-[10px] font-bold uppercase text-[#1D4ED8]">
                        [{WORK_CATEGORY_LABEL[wl.category]}]
                      </span>{" "}
                      <strong className="font-extrabold text-[#0B1F3A]">{wl.title}</strong> —{" "}
                      <span className="font-medium text-[#475B78]">{wl.summary}</span>
                    </div>
                    <a
                      href={wl.proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 font-mono-num text-[11px] font-bold text-[#2563EB] underline underline-offset-2 hover:text-[#E11D48]"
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE4F0] bg-[#F8FAFC] px-4 py-2.5 text-[12px] sm:px-5">
          <button
            type="button"
            onClick={() => setWorkLogTarget(cand.name)}
            className="min-w-0 break-words text-left font-bold text-[#2563EB] hover:text-[#E11D48] cursor-pointer"
          >
            + Log &ldquo;Doing The Work Now&rdquo; proof for {cand.name}
          </button>
          {cand.campaignUrl && (
            <a
              href={cand.campaignUrl}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 font-mono-num text-[11px] font-bold text-[#475B78] hover:text-[#0B1F3A]"
            >
              Campaign site ↗
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-10">
      {/* Breadcrumb + Quick Office Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4">
        <button
          type="button"
          onClick={onBackToBallot}
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#DCE4F0] bg-white px-3.5 py-1.5 text-[12px] font-extrabold text-[#0B1F3A] shadow-2xs transition hover:border-[#0B1F3A] cursor-pointer"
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
          className="w-full min-w-0 truncate rounded-full border-2 border-[#DCE4F0] bg-white px-3.5 py-1.5 text-[16px] font-bold text-[#0B1F3A] outline-none focus:border-[#2563EB] sm:w-auto sm:max-w-[340px] sm:text-[12px]"
        >
          {allOffices.map((o) => (
            <option key={o.officeKey} value={o.officeKey}>
              {TIER_META[o.tier].label} · {OFFICE_TYPE_LABEL[o.officeType]} — {o.jurisdictionName}
            </option>
          ))}
        </select>
      </div>

      {/* THE SCOUTING ROOM & PUBLIC CONTRACT CHARTER */}
      <article className="overflow-hidden rounded-3xl border-2 border-[#0B1F3A] bg-white shadow-[0_18px_44px_rgba(11,31,58,0.10)]">
        {/* Sheet Header */}
        <div className="bg-[#0B1F3A] px-4 py-5 text-white sm:px-7 sm:py-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-xl">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`${pillCls} border-[#E11D48] bg-[#E11D48] text-white`}>
                  ★ {TIER_META[office.tier].label} Scouting Room
                </span>
                <span className={`${pillCls} border-white/15 bg-white/12 text-[#DBEAFE]`}>
                  {OFFICE_TYPE_LABEL[office.officeType]}
                </span>
                {office.electionYear ? (
                  <span className={`${pillCls} border-white/15 bg-white/12 text-[#DBEAFE]`}>
                    {office.electionYear} Record
                  </span>
                ) : null}
              </div>
              <h1 className="mt-2.5 break-words font-display text-[26px] font-extrabold leading-[1.08] tracking-tight text-white text-balance sm:text-[34px]">
                {office.officeLabel}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold text-[#CBD5E1]">
                {office.incumbentName && (
                  <span className="min-w-0 break-words">
                    {office.officeType === "president"
                      ? `${office.electionYear || 2024} state winner: `
                      : "Current officeholder: "}
                    <strong className="font-extrabold text-white">{office.incumbentName}</strong>
                    {office.incumbentParty ? ` (${office.incumbentParty})` : ""}
                  </span>
                )}
                {office.incumbentEmail && (
                  <a
                    href={`mailto:${office.incumbentEmail}`}
                    className="min-w-0 break-all font-mono-num text-[12px] font-semibold text-[#93C5FD] underline decoration-[#93C5FD]/50 underline-offset-4 hover:text-white"
                  >
                    {office.incumbentEmail}
                  </a>
                )}
              </div>
              {office.officeType === "us_house" && (
                <p className="mt-2 font-mono-num text-[11px] font-medium text-[#93C5FD]">
                  Scale context: ~765,000 residents per U.S. House seat today (up from ~33,000 in 1790).
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenRosterShare}
                className="btn-arcade-blue rounded-xl px-3.5 py-2 text-[12px] font-extrabold cursor-pointer"
              >
                Share My Roster
              </button>
              <button
                type="button"
                onClick={() => onOpenShare(top3Demands[0] ?? null)}
                className="btn-arcade-white rounded-xl px-3.5 py-2 text-[12px] font-extrabold cursor-pointer"
              >
                Block Notice PNG
              </button>
            </div>
          </div>
        </div>
        <div className="h-[4px] w-full patriotic-stripe" />

        {/* Swing Margin & Leverage Telemetry Strip */}
        <div className="px-4 py-5 sm:px-7 sm:py-6">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="min-w-0 rounded-2xl border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3.5">
              <div className={`${eyebrowCls} text-[#BE123C]`}>
                {office.marginVotes !== null ? "Swing Margin to Decide Seat" : "Local Canvass Margin"}
              </div>
              <div className="mt-1.5 font-mono-num text-[28px] font-extrabold leading-none text-[#E11D48]">
                {office.marginVotes !== null ? (
                  <>
                    {formatNum(office.marginVotes)}{" "}
                    <span className="text-[13px] font-semibold text-[#475B78]">
                      {office.marginVotes === 1 ? "vote" : "votes"}
                    </span>
                  </>
                ) : (
                  <span className="font-display text-[19px] text-[#6C7F99]">Canvass pending</span>
                )}
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3.5">
              <div className={`${eyebrowCls} text-[#1D4ED8]`}>Verified Swing Bloc Pledged</div>
              <div className="mt-1.5 font-mono-num text-[28px] font-extrabold leading-none text-[#1D4ED8]">
                {formatNum(office.verifiedBlocCount)}
                {office.marginVotes !== null && (
                  <span className="ml-2 font-mono-num text-[12px] font-semibold text-[#6C7F99]">
                    ({office.thresholdPct ?? 0}%)
                  </span>
                )}
              </div>
            </div>

            <div className="min-w-0 rounded-2xl border border-[#DCE4F0] bg-[#F4F7FB] px-4 py-3.5">
              <div className={`${eyebrowCls} text-[#6C7F99]`}>
                {office.schoolFinance?.totalRevenue
                  ? `District Budget (FY${office.schoolFinance.financeYear || 2024})`
                  : office.totalCampaignRaised
                    ? "Total Raised in Race (FEC)"
                    : "Your Draft Status"}
              </div>
              {office.schoolFinance?.totalRevenue ? (
                <div className="mt-1.5 font-mono-num text-[28px] font-extrabold leading-none text-[#0B1F3A]">
                  {formatUsdCompact(office.schoolFinance.totalRevenue)}
                  <span className="mt-1.5 block font-mono-num text-[11px] font-semibold leading-snug text-[#6C7F99]">
                    {formatNum(office.schoolFinance.enrollment)} students · $
                    {formatNum(office.schoolFinance.perPupilSpending)}/pupil
                  </span>
                </div>
              ) : office.totalCampaignRaised ? (
                <div className="mt-1.5 font-mono-num text-[28px] font-extrabold leading-none text-[#0B1F3A]">
                  {formatUsdCompact(office.totalCampaignRaised)}
                  {office.totalPacAdSpend ? (
                    <span className="mt-1.5 block font-mono-num text-[11px] font-semibold leading-snug text-[#E11D48]">
                      + {formatUsdCompact(office.totalPacAdSpend)} outside PAC ads
                    </span>
                  ) : null}
                </div>
              ) : (
                <div className="mt-1.5 break-words font-display text-[20px] font-extrabold leading-tight text-[#0B1F3A]">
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
            <div className="relative h-2.5 w-full rounded-full bg-[#E8EEF6]">
              <div
                className="h-full rounded-full bg-[#2563EB] transition-all duration-500"
                style={{ width: `${pctBar}%` }}
              />
              {office.marginVotes !== null && (
                <div
                  title="85% Tipping Point"
                  className="absolute -top-1 -bottom-1 w-[3px] rounded-full bg-[#E11D48]"
                  style={{ left: "85%" }}
                />
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] font-semibold text-[#475B78]">
              <span className="min-w-0">
                {remaining !== null
                  ? remaining === 0
                    ? "100% swing margin reached — this neighborhood bloc decides the race."
                    : `${formatNum(remaining)} more verified neighbors needed to match the last winning margin.`
                  : "Verified neighbor pledges are tracked live in the public ledger."}
              </span>
              {office.marginVotes !== null && <span className={pillRed}>85% tipping point</span>}
            </div>
          </div>
        </div>

        {/* Jump Links */}
        <div className="flex flex-wrap gap-1.5 border-t border-[#DCE4F0] bg-[#F8FAFC] px-4 py-3 sm:px-7">
          <a
            href="#scouting"
            className={`${jumpCls} border-[#0B1F3A] bg-[#0B1F3A] text-white hover:border-[#2563EB] hover:bg-[#2563EB]`}
          >
            I. Scout &amp; Draft ({candidates.length})
          </a>
          <a
            href="#articles"
            className={jumpIdleCls}
          >
            II. Swing Contract ({demands.length})
          </a>
          <a
            href="#record"
            className={jumpIdleCls}
          >
            III. Public Record ({(detail?.receipts.length ?? 0) + (detail?.congressVotes.length ?? 0)})
          </a>
          <a
            href="#neighborhood"
            className={jumpIdleCls}
          >
            IV. Local Map ({detail?.fogPoints.length ?? 0})
          </a>
        </div>
      </article>

      {loading && (
        <div className="mt-5 flex items-center justify-center gap-2.5 rounded-3xl border-2 border-[#DCE4F0] bg-white px-5 py-16 text-center text-[14px] font-bold text-[#475B78]">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#2563EB]" />
          Loading scouting cards &amp; public records…
        </div>
      )}

      {/* CHAPTER I: CANDIDATE SCOUTING & DRAFT BOARD */}
      {!loading && (
        <section id="scouting" className="scroll-mt-24 pt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className={sectionTitleCls}>I. Scout Candidates &amp; Draft Your Pick</h2>
              <p className={sectionSubCls}>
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
              className="btn-arcade-white rounded-full px-4 py-1.5 text-left text-[12px] font-extrabold cursor-pointer"
            >
              Running for this seat? Claim profile &amp; commit →
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            {candidates.length > 0 ? (
              candidates.map(renderCandidateCard)
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white p-5 text-[14px] font-medium leading-relaxed text-[#475B78]">
                No candidates from the federal/state filing database are indexed for this local
                seat yet. Any candidate running for{" "}
                <strong className="font-extrabold text-[#0B1F3A]">{office.officeLabel}</strong> can
                claim their scouting card, pledge weekly open town halls, and log work done now.
              </div>
            )}

            {/* Hold Out Option ("None Earned My Vote Yet") */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-4 py-4 sm:px-5 ${
                currentPick?.candidateName === "HOLDING_OUT"
                  ? "border-[#E11D48] bg-[#FFF1F2]"
                  : "border-dashed border-[#CBD5E1] bg-white"
              }`}
            >
              <div className="min-w-0 sm:max-w-[60%]">
                <div className="font-display text-[15px] font-extrabold text-[#0B1F3A]">
                  Nobody here has earned your vote yet?
                </div>
                <p className="mt-0.5 text-[12px] font-medium leading-relaxed text-[#475B78]">
                  Mark this seat as &ldquo;Holding Out&rdquo; on your roster until a candidate
                  shows real proof of work, commits to weekly town halls, or signs the 3 articles
                  below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSelectDraft("HOLDING_OUT", null)}
                className={`shrink-0 rounded-xl px-4 py-2 text-[12px] font-extrabold cursor-pointer ${
                  currentPick?.candidateName === "HOLDING_OUT"
                    ? "btn-arcade-red"
                    : "btn-arcade-white text-[#BE123C]!"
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
        <section id="articles" className="mt-10 scroll-mt-24">
          <div>
            <h2 className={sectionTitleCls}>
              II. The Swing-Vote Contract (Lobbying the Future We Want)
            </h2>
            <p className={sectionSubCls}>
              Clear a 60-second brief (real facts, strongest objection, legal jurisdiction) to add
              your verified vote to this seat&apos;s swing margin.
            </p>
          </div>

          <div className="mt-5 space-y-3.5">
            {demands.map((demand, idx) => {
              const roman = ROMAN[idx] || String(idx + 1);
              return (
                <div
                  key={demand.id}
                  className={`rounded-2xl border-2 bg-white p-4 shadow-xs sm:p-5 ${
                    demand.clearedBySession ? "border-[#BFDBFE]" : "border-[#DCE4F0]"
                  }`}
                >
                  <div className="grid gap-4 sm:grid-cols-12 sm:items-start">
                    <div className="min-w-0 sm:col-span-8">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`${pillCls} border-[#0B1F3A] bg-[#0B1F3A] text-white`}>
                          {idx < 3 ? `Article ${roman}` : `Proposed Article ${roman}`}
                        </span>
                        {demand.isCustom && <span className={pillRed}>Neighbor Drafted</span>}
                        {demand.clearedBySession && (
                          <span className={pillBlue}>
                            <Check className="h-3 w-3 stroke-[3]" /> Brief Cleared
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 break-words font-display text-[18px] font-extrabold leading-snug tracking-tight text-[#0B1F3A] sm:text-[20px]">
                        {demand.title}
                      </h3>

                      <p className="mt-1.5 break-words text-[14px] font-medium leading-[1.6] text-[#475B78]">
                        {demand.deliverable}
                      </p>

                      <p className="mt-3 break-words rounded-xl border border-[#DCE4F0] bg-[#F4F7FB] px-3 py-2 text-[12px] font-medium leading-relaxed text-[#6C7F99]">
                        <strong className="font-extrabold text-[#0B1F3A]">How it is audited:</strong>{" "}
                        {demand.metricTarget}
                      </p>
                    </div>

                    <div className="flex flex-row items-center justify-between gap-3 sm:col-span-4 sm:flex-col sm:items-end sm:text-right">
                      <div>
                        <div className="font-mono-num text-[24px] font-extrabold leading-none text-[#0B1F3A]">
                          {formatNum(demand.pledgeCount)}
                        </div>
                        <div className="mt-1 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#6C7F99]">
                          verified pledges
                        </div>
                      </div>

                      {demand.clearedBySession ? (
                        <div className="flex flex-col items-end gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenVerify(demand)}
                            className="btn-arcade-red inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-extrabold cursor-pointer"
                          >
                            Pledge My Vote (+1)
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenBrief(demand)}
                            className="text-[12px] font-bold text-[#475B78] underline decoration-[#CBD5E1] underline-offset-4 hover:text-[#0B1F3A] cursor-pointer"
                          >
                            Re-read brief
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenBrief(demand)}
                          className="btn-arcade-blue inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-extrabold cursor-pointer"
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
          <div className="mt-3.5">
            {!showPropose ? (
              <button
                type="button"
                onClick={() => setShowPropose(true)}
                className="w-full rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white px-4 py-3 text-left text-[13px] font-bold text-[#2563EB] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
              >
                + Propose a different concrete demand for this office
              </button>
            ) : (
              <form
                onSubmit={handleProposalSubmit}
                className="space-y-3 rounded-2xl border-2 border-[#DCE4F0] bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="font-display text-[18px] font-extrabold tracking-tight text-[#0B1F3A]">
                      Draft a new contract article
                    </h4>
                    <p className="mt-0.5 text-[12px] font-medium text-[#475B78]">
                      Must state a measurable deliverable, audit standard, and honest objection.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPropose(false)}
                    aria-label="Close proposal form"
                    className={closeCls}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {!clearedAny && (
                  <p className={errorCls}>
                    Read and clear at least one 60-second brief above before drafting a new article.
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={propTitle}
                    onChange={(e) => setPropTitle(e.target.value)}
                    placeholder="Short article title"
                    className={fieldCls}
                  />
                  <input
                    required
                    value={propMetric}
                    onChange={(e) => setPropMetric(e.target.value)}
                    placeholder="Measurable deadline & proof"
                    className={fieldCls}
                  />
                </div>
                <textarea
                  required
                  rows={2}
                  value={propDeliverable}
                  onChange={(e) => setPropDeliverable(e.target.value)}
                  placeholder="Exact legislative, budget, or executive action required..."
                  className={fieldCls}
                />
                <textarea
                  required
                  rows={2}
                  value={propTradeoff}
                  onChange={(e) => setPropTradeoff(e.target.value)}
                  placeholder="Strongest honest objection (who bears the cost or what could break?)"
                  className={fieldCls}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={propBaseline}
                    onChange={(e) => setPropBaseline(e.target.value)}
                    placeholder="Baseline fact (optional)"
                    className={fieldCls}
                  />
                  <input
                    value={propSource}
                    onChange={(e) => setPropSource(e.target.value)}
                    placeholder="Public record citation (optional)"
                    className={fieldCls}
                  />
                </div>
                <input
                  value={propGuardrail}
                  onChange={(e) => setPropGuardrail(e.target.value)}
                  placeholder="Built-in safeguard (optional)"
                  className={fieldCls}
                />

                {propError && <p className={errorCls}>{propError}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPropose(false)}
                    className={cancelCls}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={propSubmitting || !clearedAny}
                    className="btn-arcade-navy rounded-xl px-4 py-2 text-[13px] font-extrabold disabled:opacity-40 cursor-pointer"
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
        <section id="record" className="mt-10 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className={sectionTitleCls}>III. Public Record &amp; 90-Day Receipts</h2>
              <p className={sectionSubCls}>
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
              className="btn-arcade-white rounded-full px-4 py-1.5 text-[12px] font-extrabold cursor-pointer"
            >
              + Log a verified receipt
            </button>
          </div>

          {showReceiptForm && (
            <form
              onSubmit={handleReceiptSubmit}
              className="mt-4 space-y-3 rounded-2xl border-2 border-[#DCE4F0] bg-white p-4 shadow-xs sm:p-5"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <select
                  value={recDemandId}
                  onChange={(e) => setRecDemandId(e.target.value)}
                  className={`${fieldCls} truncate`}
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
                  className={fieldCls}
                />
                <select
                  value={recStatus}
                  onChange={(e) =>
                    setRecStatus(e.target.value as "in_progress" | "delivered" | "broken")
                  }
                  className={fieldCls}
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
                className={fieldCls}
              />
              <textarea
                required
                rows={2}
                value={recSummary}
                onChange={(e) => setRecSummary(e.target.value)}
                placeholder="Factual 2-sentence summary..."
                className={fieldCls}
              />
              {recError && <p className={errorCls}>{recError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReceiptForm(false)}
                  className={cancelCls}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recSubmitting}
                  className="btn-arcade-navy rounded-xl px-4 py-2 text-[13px] font-extrabold disabled:opacity-60 cursor-pointer"
                >
                  {recSubmitting ? "Saving…" : "Record Receipt"}
                </button>
              </div>
            </form>
          )}

          {detail && detail.receipts.length > 0 ? (
            <div className="mt-4 space-y-2.5">
              {detail.receipts.map((rec) => (
                <div
                  key={rec.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border-2 border-[#DCE4F0] bg-white p-4 shadow-xs"
                >
                  <div className="min-w-0 max-w-xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          rec.status === "delivered"
                            ? pillBlue
                            : rec.status === "broken"
                              ? pillRed
                              : pillNeutral
                        }
                      >
                        {rec.status.replace("_", " ")}
                      </span>
                      <span className="min-w-0 break-words font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A]">
                        {rec.officialName}
                      </span>
                    </div>
                    <p className="mt-1.5 break-words text-[14px] font-medium leading-relaxed text-[#475B78]">
                      {rec.summary}
                    </p>
                  </div>
                  <a
                    href={rec.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[11px] font-bold text-[#2563EB] underline decoration-[#BFDBFE] underline-offset-4 hover:text-[#E11D48]"
                  >
                    Primary source <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white px-4 py-5 text-[14px] font-medium text-[#6C7F99]">
              No post-election contract receipts recorded yet.
            </p>
          )}

          {detail && detail.congressVotes.length > 0 && (
            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[18px] font-extrabold tracking-tight text-[#0B1F3A]">
                  Recent 119th Congress Roll-Call Record
                </h3>
                {detail.congressVotes[0]?.memberName && (
                  <span
                    className={`inline-flex max-w-full items-center rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-[#1D4ED8] break-words ${eyebrowCls}`}
                  >
                    Tracked member: {detail.congressVotes[0].memberName}
                  </span>
                )}
              </div>

              <div className="mt-3 divide-y divide-[#DCE4F0] overflow-hidden rounded-2xl border-2 border-[#DCE4F0] bg-white shadow-xs">
                {detail.congressVotes.map((v) => (
                  <div
                    key={v.voteId}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-[13px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono-num text-[11px] font-medium text-[#6C7F99]">
                        {v.voteDate}
                        {v.billCode ? ` · ${v.billCode}` : ""} · {v.result} ({v.yeas}–{v.nays})
                      </div>
                      <div className="mt-0.5 truncate font-semibold text-[#0B1F3A]">{v.title}</div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                      {v.memberVote && (
                        <span
                          className={
                            v.memberVote === "Y"
                              ? pillBlue
                              : v.memberVote === "N"
                                ? pillRed
                                : pillNeutral
                          }
                        >
                          {v.memberVote === "Y" ? "YEA" : v.memberVote === "N" ? "NAY" : v.memberVote}
                        </span>
                      )}
                      {v.sourceUrl && (
                        <a
                          href={v.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-[#475B78] underline decoration-[#CBD5E1] underline-offset-4 hover:text-[#0B1F3A]"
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
        <section
          id="neighborhood"
          className="mt-10 scroll-mt-24 overflow-hidden rounded-3xl border-2 border-[#DCE4F0] bg-white p-4 shadow-xs sm:p-6"
        >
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

      {/* Modal 1: Log "Doing The Work Now" Proof of Work */}
      {workLogTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Log verified work for ${workLogTarget}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 border-[#0B1F3A] bg-white shadow-2xl">
            <div className="h-[5px] w-full shrink-0 patriotic-stripe" />
            <div className="overflow-y-auto p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className={`${eyebrowCls} text-[#2563EB]`}>
                    <span className="text-[#E11D48]">★</span> The Work Is The Marketing ·
                    Pre-Election Proof
                  </div>
                  <h3 className="mt-1 break-words font-display text-[21px] font-extrabold leading-tight tracking-tight text-[#0B1F3A]">
                    Log Verified Work for {workLogTarget}
                  </h3>
                  <p className="mt-1 text-[12px] font-medium leading-relaxed text-[#475B78]">
                    Requires a primary-source link (town hall livestream, drafted bill, budget audit,
                    or public meeting record).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkLogTarget(null)}
                  aria-label="Close proof of work form"
                  className={closeCls}
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              <form onSubmit={handleWorkLogSubmit} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={wlCategory}
                    onChange={(e) => setWlCategory(e.target.value as WorkLogCategory)}
                    className={fieldCls}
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
                    className={fieldCls}
                  />
                </div>
                <input
                  required
                  value={wlTitle}
                  onChange={(e) => setWlTitle(e.target.value)}
                  placeholder="What concrete work was done? (e.g., Weekly Open Town Hall #4 — Permitting Q&A)"
                  className={fieldCls}
                />
                <textarea
                  required
                  rows={2}
                  value={wlSummary}
                  onChange={(e) => setWlSummary(e.target.value)}
                  placeholder="Brief factual outcome or deliverable achieved..."
                  className={fieldCls}
                />
                <input
                  required
                  type="url"
                  value={wlProofUrl}
                  onChange={(e) => setWlProofUrl(e.target.value)}
                  placeholder="Primary-source proof URL (https://youtube.com/..., GitHub/PDF bill text, etc.)"
                  className={fieldCls}
                />

                {wlError && <p className={errorCls}>{wlError}</p>}

                <div className="flex justify-end gap-2 pt-1.5">
                  <button
                    type="button"
                    onClick={() => setWorkLogTarget(null)}
                    className={cancelCls}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={wlSubmitting}
                    className="btn-arcade-navy rounded-xl px-5 py-2 text-[13px] font-extrabold disabled:opacity-60 cursor-pointer"
                  >
                    {wlSubmitting ? "Recording…" : "Publish Proof of Work"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Candidate Profile Claim, Weekly Town Hall Pledge & Contract Sign-On */}
      {showCandidateForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Claim your scouting card and commit"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border-2 border-[#0B1F3A] bg-white shadow-2xl">
            <div className="h-[5px] w-full shrink-0 patriotic-stripe" />
            <div className="overflow-y-auto p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className={`${eyebrowCls} text-[#2563EB]`}>
                    <span className="text-[#E11D48]">★</span> Candidate Scouting Portal
                  </div>
                  <h3 className="mt-1 font-display text-[22px] font-extrabold leading-tight tracking-tight text-[#0B1F3A]">
                    Claim Your Scouting Card &amp; Commit
                  </h3>
                  <p className="mt-1 break-words text-[13px] font-semibold text-[#475B78]">
                    {office.officeLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCandidateForm(false)}
                  aria-label="Close candidate form"
                  className={closeCls}
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              <form onSubmit={handleCandidateCommit} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={candName}
                    onChange={(e) => setCandName(e.target.value)}
                    placeholder="Candidate full name"
                    className={fieldCls}
                  />
                  <input
                    value={candParty}
                    onChange={(e) => setCandParty(e.target.value)}
                    placeholder="Party / Affiliation"
                    className={fieldCls}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    type="email"
                    value={candEmail}
                    onChange={(e) => setCandEmail(e.target.value)}
                    placeholder="Official campaign email"
                    className={fieldCls}
                  />
                  <input
                    type="url"
                    value={candUrl}
                    onChange={(e) => setCandUrl(e.target.value)}
                    placeholder="Campaign site URL (optional)"
                    className={fieldCls}
                  />
                </div>

                <input
                  value={candWillPass}
                  onChange={(e) => setCandWillPass(e.target.value)}
                  placeholder="Top bill / ordinance you will fight to PASS"
                  className={fieldCls}
                />
                <input
                  value={candWillVeto}
                  onChange={(e) => setCandWillVeto(e.target.value)}
                  placeholder="What you commit to VETO or vote NO on"
                  className={fieldCls}
                />

                <div className="space-y-2 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5">
                  <label className="flex items-start gap-2.5 text-[13px] font-bold text-[#0B1F3A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={candWeeklyTH}
                      onChange={(e) => setCandWeeklyTH(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#2563EB]"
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
                      className={fieldCls}
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className={`${eyebrowCls} text-[#475B78]`}>
                    District Contract Articles You Commit To Deliver
                  </div>
                  {top3Demands.map((d) => {
                    const checked = candDemandIds.includes(d.id);
                    return (
                      <label
                        key={d.id}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-[12px] font-semibold text-[#0B1F3A] cursor-pointer ${
                          checked ? "border-[#BFDBFE] bg-[#EFF6FF]" : "border-[#DCE4F0] bg-[#F4F7FB]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCandDemandIds((prev) =>
                              checked ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                            )
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#2563EB]"
                        />
                        <span className="min-w-0 break-words">{d.title}</span>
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
                  className={fieldCls}
                />
                <input
                  type="url"
                  value={candPlanUrl}
                  onChange={(e) => setCandPlanUrl(e.target.value)}
                  placeholder="Public link to full plan (optional)"
                  className={fieldCls}
                />

                {candError && <p className={errorCls}>{candError}</p>}

                <div className="flex justify-end gap-2 pt-1.5">
                  <button
                    type="button"
                    onClick={() => setShowCandidateForm(false)}
                    className={cancelCls}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={candSubmitting}
                    className="btn-arcade-red rounded-xl px-5 py-2 text-[13px] font-extrabold disabled:opacity-60 cursor-pointer"
                  >
                    {candSubmitting ? "Publishing…" : "Publish Candidate Record"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
