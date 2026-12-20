import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ExternalLink, Loader2, X } from "lucide-react";
import type {
  FogPoint,
  GeocodedLocation,
  OfficeDetailResponse,
  PolicyDemand,
  PowerStackOffice,
} from "../../shared/types";
import {
  createProposal,
  formatNum,
  formatUsdCompact,
  OFFICE_TYPE_LABEL,
  ROMAN,
  submitAccountabilityReceipt,
  submitCandidateCommitment,
  TIER_META,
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
  onBackToBallot: () => void;
  onSelectOffice: (office: PowerStackOffice) => void;
  onOpenBrief: (demand: PolicyDemand) => void;
  onOpenVerify: (demand: PolicyDemand) => void;
  onOpenShare: (topDemand: PolicyDemand | null) => void;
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
  onBackToBallot,
  onSelectOffice,
  onOpenBrief,
  onOpenVerify,
  onOpenShare,
  onRefresh,
}: ContractWorkspaceProps) {
  const [showPropose, setShowPropose] = useState(false);
  const [showCandidateForm, setShowCandidateForm] = useState(false);
  const [showReceiptForm, setShowReceiptForm] = useState(false);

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

  // Candidate sign-on state
  const [candName, setCandName] = useState("");
  const [candParty, setCandParty] = useState("Independent");
  const [candEmail, setCandEmail] = useState("");
  const [candUrl, setCandUrl] = useState("");
  const [candDemandIds, setCandDemandIds] = useState<string[]>([]);
  const [candPlan, setCandPlan] = useState("");
  const [candPlanUrl, setCandPlanUrl] = useState("");
  const [candSubmitting, setCandSubmitting] = useState(false);
  const [candError, setCandError] = useState<string | null>(null);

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
  const clearedAny = demands.some((d) => d.clearedBySession);
  const remaining =
    office.marginVotes !== null ? Math.max(office.marginVotes - office.verifiedBlocCount, 0) : null;
  const pctBar =
    office.thresholdPct !== null ? Math.min(Math.max(office.thresholdPct, 0), 100) : 0;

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
      });
      setCandName("");
      setCandEmail("");
      setCandUrl("");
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

  return (
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
      {/* Clean Navigation Breadcrumb + Quick Office Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
        <button
          type="button"
          onClick={onBackToBallot}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#163766] hover:text-[#B91C1C] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All {allOffices.length} offices on {location.matchedAddress.split(",")[0]}
        </button>

        <select
          aria-label="Switch office on your street"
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

      {/* THE PUBLIC CONTRACT CHARTER SHEET */}
      <article className="civic-rule-sheet border border-[#D5DDE7] bg-white px-6 py-8 shadow-[0_6px_28px_rgba(11,31,58,0.05)] sm:px-10 sm:py-10">
        {/* Sheet Header */}
        <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E5EBF2] pb-7">
          <div className="max-w-xl">
            <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#163766]">
              <span className="text-[#B91C1C]">★</span> {TIER_META[office.tier].label} Public
              Contract · {OFFICE_TYPE_LABEL[office.officeType]}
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
            {office.winnerName && office.runnerUpName && (
              <p className="mt-2 text-[12px] text-[#6C7D96]">
                Last election ({office.electionYear}): {office.winnerName} (
                {formatNum(office.winnerVotes)}) over {office.runnerUpName} (
                {formatNum(office.runnerUpVotes)})
                {office.sourceName ? ` — ${office.sourceName}` : ""}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onOpenShare(top3Demands[0] ?? null)}
              className="border border-[#0B1F3A] bg-white px-3.5 py-2 text-[12px] font-medium text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
            >
              Print / Share Block Notice
            </button>
            <button
              type="button"
              onClick={() => {
                setCandDemandIds(top3Demands.map((d) => d.id));
                setShowCandidateForm(true);
              }}
              className="border border-[#D5DDE7] bg-[#F1F4F8] px-3.5 py-2 text-[12px] font-medium text-[#0B1F3A] transition hover:border-[#0B1F3A] cursor-pointer"
            >
              Candidate Sign-On
            </button>
          </div>
        </div>

        {/* The Margin Meter */}
        <div className="border-b border-[#E5EBF2] py-6">
          <div className="grid gap-6 sm:grid-cols-3 sm:items-end">
            <div>
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6C7D96]">
                {office.marginVotes !== null ? "Last Winning Margin" : "Local Canvass Margin"}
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
                Verified Neighbors Pledged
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
                  : "Candidate Signatures"}
              </div>
              {office.schoolFinance?.totalRevenue ? (
                <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#0B1F3A]">
                  {formatUsdCompact(office.schoolFinance.totalRevenue)}
                  <span className="block mt-1 font-mono-num text-[11px] font-normal text-[#6C7D96]">
                    {formatNum(office.schoolFinance.enrollment)} students · $
                    {formatNum(office.schoolFinance.perPupilSpending)}/pupil
                  </span>
                </div>
              ) : (
                <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#0B1F3A]">
                  {formatNum(office.candidateCommitmentCount)}
                  <span className="ml-2 font-mono-num text-[12px] font-normal text-[#6C7D96]">
                    signed
                  </span>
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
                    ? "100% margin reached — contract delivered to every candidate on the ballot."
                    : `${formatNum(remaining)} more verified neighbors needed to match the last winning margin.`
                  : "Verified neighbors on this street are recorded directly in the live public ledger."}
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
          <a href="#articles" className="text-[#0B1F3A] font-medium hover:text-[#B91C1C]">
            I. The 3 Articles ({demands.length})
          </a>
          <a href="#candidates" className="hover:text-[#0B1F3A]">
            II. Candidates ({detail?.candidates.length ?? 0})
          </a>
          <a href="#record" className="hover:text-[#0B1F3A]">
            III. Public Record ({(detail?.receipts.length ?? 0) + (detail?.congressVotes.length ?? 0)})
          </a>
          <a href="#neighborhood" className="hover:text-[#0B1F3A]">
            IV. Neighborhood Map ({detail?.fogPoints.length ?? 0})
          </a>
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-2 py-16 text-[14px] text-[#465872]">
            <Loader2 className="h-4 w-4 animate-spin text-[#0B1F3A]" />
            Loading contract sheet…
          </div>
        )}

        {/* CHAPTER I: THE 3-ARTICLE CONTRACT */}
        {!loading && (
          <section id="articles" className="pt-8">
            <div>
              <h2 className="font-editorial text-[24px] font-medium text-[#0B1F3A]">
                I. The Three-Article Contract
              </h2>
              <p className="mt-1 text-[14px] text-[#465872]">
                To keep this serious, you read a 60-second brief (facts, strongest objection, and
                legal jurisdiction) before pledging your vote to any article.
              </p>
            </div>

            <div className="mt-6 divide-y divide-[#D5DDE7] border-t-2 border-[#0B1F3A]">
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
                      placeholder="Measurable deadline & proof (e.g., Live CSV in 90 days)"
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
                    placeholder="Built-in safeguard to limit downside (optional)"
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

        {/* CHAPTER II: CANDIDATE SIGNATURE LEDGER */}
        {!loading && (
          <section id="candidates" className="mt-12 border-t-2 border-[#0B1F3A] pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <h2 className="font-editorial text-[24px] font-medium text-[#0B1F3A]">
                  II. Where the Candidates Stand
                </h2>
                <p className="mt-1 text-[14px] text-[#465872]">
                  No letter grades or partisan labels. Either a candidate has signed this contract
                  with a 90-day plan, or they have not.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCandDemandIds(top3Demands.map((d) => d.id));
                  setShowCandidateForm(true);
                }}
                className="text-[13px] font-medium text-[#0B1F3A] underline decoration-[#0B1F3A] underline-offset-4 hover:text-[#B91C1C] hover:decoration-[#B91C1C] cursor-pointer"
              >
                Running for this seat? Sign publicly →
              </button>
            </div>

            {detail && detail.candidates.length > 0 ? (
              <div className="mt-5 overflow-x-auto border-y border-[#D5DDE7]">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#D5DDE7] bg-[#F1F4F8] font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                      <th className="py-3 pl-3 pr-4 font-medium">Candidate</th>
                      <th className="py-3 px-4 font-medium">Standing</th>
                      <th className="py-3 px-4 font-medium">Signature Status</th>
                      <th className="py-3 pl-4 pr-3 font-medium">90-Day Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EBF2]">
                    {detail.candidates.map((cand) => (
                      <tr key={cand.name}>
                        <td className="py-3.5 pl-3 pr-4">
                          <div className="font-medium text-[#0B1F3A]">{cand.name}</div>
                          <div className="font-mono-num text-[11px] text-[#6C7D96]">
                            {cand.party}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#465872] capitalize">
                          <div>{cand.role.replace("_", " ")}</div>
                          {cand.lastVotes !== null && (
                            <div className="font-mono-num text-[11px] text-[#6C7D96]">
                              {formatNum(cand.lastVotes)} votes
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {cand.status === "publicly_committed" ? (
                            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                              ✓ Signed ({cand.committedDemandIds.length}/3)
                            </span>
                          ) : cand.status === "declined" ? (
                            <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-[#B91C1C]">
                              Declined
                            </span>
                          ) : (
                            <span className="font-mono-num text-[11px] uppercase tracking-wider text-[#6C7D96]">
                              Has Not Signed
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pl-4 pr-3 text-[#465872] max-w-xs">
                          {cand.actionPlanSummary ? (
                            <div>
                              <p className="text-[13px] text-[#0B1F3A] leading-snug">
                                {cand.actionPlanSummary}
                              </p>
                              {cand.actionPlanUrl && (
                                <a
                                  href={cand.actionPlanUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 font-mono-num text-[11px] text-[#163766] underline underline-offset-4"
                                >
                                  Read published plan <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-[12px] text-[#6C7D96]">Awaiting response</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-5 border-y border-[#E5EBF2] py-6 text-[14px] text-[#465872]">
                No candidates from the federal/state filing database are indexed for this local seat
                yet. Any candidate running for {office.officeLabel} can publish a public signature and
                90-day plan above.
              </p>
            )}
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
                  After election day, every promise is tracked solely with primary sources: bill
                  numbers, official roll calls, or published budget files.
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
                  placeholder="Primary-source proof URL (https://clerk.house.gov/... or official bill/budget)"
                  className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                />
                <textarea
                  required
                  rows={2}
                  value={recSummary}
                  onChange={(e) => setRecSummary(e.target.value)}
                  placeholder="Plain 2-sentence factual summary of what happened..."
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
                No post-election contract receipts recorded yet. Once an official signs and enters
                office, every 90-day audit appears here.
              </p>
            )}

            {/* Official 119th Congress Roll-Call Votes */}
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

      {/* Candidate Public Sign-On Modal */}
      {showCandidateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]">
          <div className="civic-rule-sheet w-full max-w-lg border border-[#0B1F3A] bg-white p-6 sm:p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
                  Public Candidate Ledger
                </div>
                <h3 className="mt-1 font-editorial text-[24px] font-medium text-[#0B1F3A]">
                  Sign the Public Contract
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
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                />
                <input
                  value={candParty}
                  onChange={(e) => setCandParty(e.target.value)}
                  placeholder="Party / Affiliation"
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  type="email"
                  value={candEmail}
                  onChange={(e) => setCandEmail(e.target.value)}
                  placeholder="Official campaign email"
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                />
                <input
                  type="url"
                  value={candUrl}
                  onChange={(e) => setCandUrl(e.target.value)}
                  placeholder="Campaign website (optional)"
                  className="border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                  Articles You Publicly Commit To Deliver
                </div>
                {top3Demands.map((d) => {
                  const checked = candDemandIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex items-start gap-2.5 border border-[#E5EBF2] bg-[#F1F4F8] p-2.5 text-[13px] text-[#0B1F3A] cursor-pointer"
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
                placeholder="90-Day Action Plan: Specify exact bill introduction, budget steps, or executive actions..."
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
              />
              <input
                type="url"
                value={candPlanUrl}
                onChange={(e) => setCandPlanUrl(e.target.value)}
                placeholder="Public link to full action plan (optional)"
                className="w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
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
                  {candSubmitting ? "Recording…" : "Publish Public Signature"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
