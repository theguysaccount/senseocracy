import { useState } from "react";
import {
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  Landmark,
  Loader2,
  Lock,
  Map as MapIcon,
  Plus,
  Scale,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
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
  submitAccountabilityReceipt,
  submitCandidateCommitment,
  TIER_META,
} from "../lib/api";
import { PrecinctFogMap } from "./PrecinctFogMap";

interface ContractWorkspaceProps {
  office: PowerStackOffice;
  location: GeocodedLocation;
  detail: OfficeDetailResponse | null;
  loading: boolean;
  sessionToken: string;
  stateFogPoints: FogPoint[];
  onOpenBrief: (demand: PolicyDemand) => void;
  onOpenVerify: (demand: PolicyDemand) => void;
  onOpenShare: (topDemand: PolicyDemand | null) => void;
  onRefresh: () => Promise<void>;
}

type TabId = "contract" | "candidates" | "receipts" | "fog";

export function ContractWorkspace({
  office,
  location,
  detail,
  loading,
  sessionToken,
  stateFogPoints,
  onOpenBrief,
  onOpenVerify,
  onOpenShare,
  onRefresh,
}: ContractWorkspaceProps) {
  const [tab, setTab] = useState<TabId>("contract");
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

  const meta = TIER_META[office.tier];
  const demands = detail?.demands ?? [];
  const top3Demands = demands.slice(0, 3);
  const clearedAny = demands.some((d) => d.clearedBySession);

  const remainingToMargin =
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
      setTab("candidates");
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
    <div className="space-y-4">
      {/* Selected Office Telemetry Header */}
      <div className="rounded-xl border border-slate-800 bg-[#0E131B] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex rounded border px-2 py-0.5 font-mono-num text-[10px] font-semibold uppercase tracking-wider ${meta.badgeClass}`}
              >
                {meta.label} · {OFFICE_TYPE_LABEL[office.officeType]}
              </span>
              <span className="font-mono-num text-[11px] text-slate-500">
                {office.officeKey}
              </span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white leading-tight">
              {office.officeLabel}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              {office.incumbentName && (
                <span>
                  {office.officeType === "president"
                    ? `${office.electionYear || 2024} State Winner: `
                    : "Current Officeholder: "}
                  <strong className="text-slate-100">{office.incumbentName}</strong>
                  {office.incumbentParty ? ` (${office.incumbentParty})` : ""}
                </span>
              )}
              {office.incumbentEmail && (
                <a
                  href={`mailto:${office.incumbentEmail}`}
                  className="font-mono-num text-sky-300 hover:underline"
                >
                  {office.incumbentEmail}
                </a>
              )}
              {office.sourceName && (
                <span className="text-slate-500">
                  Source:{" "}
                  {office.sourceUrl ? (
                    <a
                      href={office.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-400 underline decoration-slate-700 hover:text-slate-200"
                    >
                      {office.sourceName}
                    </a>
                  ) : (
                    office.sourceName
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenShare(top3Demands[0] ?? null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Recruit Your Block
            </button>
            <button
              type="button"
              onClick={() => {
                setCandDemandIds(top3Demands.map((d) => d.id));
                setShowCandidateForm(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-500 cursor-pointer"
            >
              <UserCheck className="h-3.5 w-3.5 text-sky-400" />
              Candidate Sign-On
            </button>
          </div>
        </div>

        {/* High-Gravity Margin vs. Verified Bloc Scorecard */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
            <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
              Certified Margin of Victory
            </div>
            <div className="mt-1 font-mono-num text-2xl font-bold text-amber-300">
              {office.marginVotes !== null ? formatNum(office.marginVotes) : "Pending"}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              {office.winnerName && office.runnerUpName ? (
                <>
                  {office.winnerName} ({formatNum(office.winnerVotes)}) vs. {office.runnerUpName} (
                  {formatNum(office.runnerUpVotes)})
                </>
              ) : office.marginVotes !== null ? (
                `${office.electionYear} certified margin (${office.marginPct ?? "—"}%)`
              ) : (
                "Official local precinct canvass not yet indexed"
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
            <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
              Verified Constituent Bloc
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono-num text-2xl font-bold text-emerald-400">
                {formatNum(office.verifiedBlocCount)}
              </span>
              {office.thresholdPct !== null && (
                <span className="font-mono-num text-xs text-slate-400">
                  ({office.thresholdPct}% of margin)
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              {remainingToMargin !== null
                ? remainingToMargin === 0
                  ? "100% margin reached — District Contract active!"
                  : `${formatNum(remainingToMargin)} more verified constituents to match margin`
                : "Every verified constituent pledge recorded live in D1"}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
            <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
              {office.schoolFinance ? "District Annual Budget (NCES)" : "Candidate Commitments"}
            </div>
            {office.schoolFinance ? (
              <>
                <div className="mt-1 font-mono-num text-2xl font-bold text-sky-300">
                  {formatUsdCompact(office.schoolFinance.totalRevenue)}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {formatNum(office.schoolFinance.enrollment)} students · $
                  {formatNum(office.schoolFinance.perPupilSpending)}/pupil (FY
                  {office.schoolFinance.financeYear || 2024})
                </div>
              </>
            ) : (
              <>
                <div className="mt-1 font-mono-num text-2xl font-bold text-sky-300">
                  {formatNum(office.candidateCommitmentCount)}
                </div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {office.candidateCommitmentCount > 0
                    ? "Publicly committed with 90-day action plan"
                    : "No candidate has signed this contract yet"}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Full-Width Live Leverage Threshold Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between font-mono-num text-[11px] text-slate-400">
            <span>0%</span>
            <span className="text-amber-300/90">85% TIPPING POINT</span>
            <span className="text-emerald-400">100% CONTRACT TRIGGER</span>
          </div>
          <div className="relative mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                office.status === "contract_locked"
                  ? "bg-emerald-400"
                  : office.status === "tipping_point"
                    ? "bg-amber-400"
                    : "bg-emerald-500"
              }`}
              style={{ width: `${pctBar}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-amber-400/80"
              style={{ left: "85%" }}
            />
          </div>
        </div>
      </div>

      {/* Workspace Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "contract", label: "3-Bullet Contract", icon: ClipboardList, count: demands.length },
              {
                id: "candidates",
                label: "Candidate Ledger",
                icon: Scale,
                count: detail?.candidates.length ?? 0,
              },
              {
                id: "receipts",
                label: "Receipts & Votes",
                icon: Landmark,
                count: (detail?.receipts.length ?? 0) + (detail?.congressVotes.length ?? 0),
              },
              {
                id: "fog",
                label: "Precinct Fog-of-War",
                icon: MapIcon,
                count: detail?.fogPoints.length ?? 0,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition cursor-pointer ${
                  tab === item.id
                    ? "bg-slate-800 text-white border border-slate-700"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-emerald-400" />
                <span>{item.label}</span>
                <span className="rounded bg-slate-950 px-1.5 py-0.5 font-mono-num text-[10px] text-slate-400">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        {tab === "contract" && (
          <button
            type="button"
            onClick={() => setShowPropose((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0E131B] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300 cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Propose Demand
          </button>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#0E131B] py-16 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          Loading verified District Contract data...
        </div>
      )}

      {/* TAB 1: THE 3-BULLET CONTRACT */}
      {!loading && tab === "contract" && (
        <div className="space-y-3">
          {showPropose && (
            <form
              onSubmit={handleProposalSubmit}
              className="rounded-xl border border-emerald-500/40 bg-[#0E151E] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Draft a Measurable District Contract Demand
                  </h3>
                  <p className="text-xs text-slate-400">
                    No slogans. Every proposed demand must include a verifiable deliverable, metric,
                    and honest Steelman Tradeoff.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPropose(false)}
                  className="text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!clearedAny && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  Education Gate: Clear at least one 60-Second Tradeoff Brief below before submitting
                  a custom demand to this district.
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="Demand title (e.g., Publish quarterly utility outage CSV)"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
                <input
                  required
                  value={propMetric}
                  onChange={(e) => setPropMetric(e.target.value)}
                  placeholder="Objective success metric & deadline (e.g., Live within 90 days)"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>
              <textarea
                required
                rows={2}
                value={propDeliverable}
                onChange={(e) => setPropDeliverable(e.target.value)}
                placeholder="Concrete legislative or executive action required..."
                className="w-full rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
              />
              <textarea
                required
                rows={2}
                value={propTradeoff}
                onChange={(e) => setPropTradeoff(e.target.value)}
                placeholder="Honest Steelman Tradeoff: What is the strongest argument against this, who pays, or what could break?"
                className="w-full rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={propBaseline}
                  onChange={(e) => setPropBaseline(e.target.value)}
                  placeholder="Baseline fact (optional)"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
                <input
                  value={propSource}
                  onChange={(e) => setPropSource(e.target.value)}
                  placeholder="Primary public source citation (optional)"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>
              <input
                value={propGuardrail}
                onChange={(e) => setPropGuardrail(e.target.value)}
                placeholder="Built-in guardrail to mitigate the tradeoff (optional)"
                className="w-full rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500"
              />

              {propError && (
                <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {propError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPropose(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={propSubmitting || !clearedAny}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                >
                  {propSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Publish Demand to District
                </button>
              </div>
            </form>
          )}

          <div className="rounded-lg border border-slate-800/80 bg-[#0B0F17] px-4 py-2.5 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="text-slate-200">Education is the Unlock Key:</strong> Clear a
              demand&apos;s 60-Second Tradeoff Brief (Baseline + Steelman + Jurisdiction Check) before
              adding your verified vote to the District Contract.
            </span>
            <span className="font-mono-num text-[11px] text-emerald-300">
              TOP 3 BY VERIFIED BLOC LOCK INTO CONTRACT
            </span>
          </div>

          {demands.map((demand, idx) => {
            const isTop3 = idx < 3;
            return (
              <article
                key={demand.id}
                className={`rounded-xl border p-5 transition ${
                  demand.clearedBySession
                    ? "border-emerald-500/40 bg-[#0E161E]"
                    : "border-slate-800 bg-[#0E131B]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                          isTop3
                            ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                            : "bg-slate-800 text-slate-400 border border-slate-700"
                        }`}
                      >
                        {isTop3 ? `CONTRACT BULLET #${idx + 1}` : `CHALLENGER PROPOSAL #${idx + 1}`}
                      </span>
                      {demand.isCustom && (
                        <span className="rounded border border-purple-500/30 bg-purple-500/10 px-2 py-0.5 font-mono-num text-[10px] text-purple-300">
                          CONSTITUENT DRAFTED
                        </span>
                      )}
                      {demand.clearedBySession ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          PROOF OF UNDERSTANDING CLEARED
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono-num text-[10px] text-slate-400">
                          <Lock className="h-3 w-3" />
                          60-SEC BRIEF REQUIRED
                        </span>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold text-white leading-snug pt-1">
                      {demand.title}
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{demand.deliverable}</p>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                      Verified Pledges
                    </div>
                    <div className="font-mono-num text-2xl font-bold text-emerald-400">
                      {formatNum(demand.pledgeCount)}
                    </div>
                  </div>
                </div>

                {/* Deliverable KPI + Authority Metadata */}
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2 rounded-lg border border-slate-800/80 bg-[#080B10] p-3 text-xs">
                  <div>
                    <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                      Auditable Success Metric
                    </div>
                    <p className="mt-0.5 text-slate-200">{demand.metricTarget}</p>
                  </div>
                  <div>
                    <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                      Legal Jurisdiction
                    </div>
                    <p className="mt-0.5 text-slate-300">{demand.statutoryAuthority}</p>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenBrief(demand)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                  >
                    <BookOpenCheck className="h-4 w-4" />
                    {demand.clearedBySession
                      ? "Review 60-Second Tradeoff Brief"
                      : "Read 60-Second Tradeoff Brief (3 Cards)"}
                  </button>

                  {demand.clearedBySession ? (
                    <button
                      type="button"
                      onClick={() => onOpenVerify(demand)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 font-display text-xs font-bold tracking-wide text-slate-950 transition hover:bg-emerald-400 cursor-pointer"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Lock My Leverage (+1)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenBrief(demand)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 font-display text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Clear Brief to Unlock Leverage
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* TAB 2: NO-FLUFF CANDIDATE LEDGER */}
      {!loading && tab === "candidates" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-800 bg-[#0B0F17] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-slate-300">
              <strong className="text-white">Zero Partisan Grades:</strong> Every candidate running
              for this seat faces a single binary standard —{" "}
              <span className="text-emerald-400 font-semibold">Publicly Committed</span> (with a
              verifiable 90-day action plan) or{" "}
              <span className="text-slate-400 font-semibold">No Commitment</span>.
            </p>
            <button
              type="button"
              onClick={() => {
                setCandDemandIds(top3Demands.map((d) => d.id));
                setShowCandidateForm(true);
              }}
              className="rounded-lg bg-sky-500/15 border border-sky-500/40 px-3 py-1.5 font-mono-num text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
            >
              + File Public Candidate Commitment
            </button>
          </div>

          {detail && detail.candidates.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0E131B]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#080B10] font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3">Candidate / Official</th>
                      <th className="px-4 py-3">Role / Last Tally</th>
                      <th className="px-4 py-3">Contract Status</th>
                      <th className="px-4 py-3">90-Day Action Plan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {detail.candidates.map((cand) => (
                      <tr key={cand.name} className="hover:bg-slate-900/40">
                        <td className="px-4 py-3.5">
                          <div className="font-display font-semibold text-white">{cand.name}</div>
                          <div className="font-mono-num text-[11px] text-slate-400">
                            {cand.party}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono-num text-slate-300">
                          <div className="capitalize">{cand.role.replace("_", " ")}</div>
                          {cand.lastVotes !== null && (
                            <div className="text-[11px] text-slate-500">
                              {formatNum(cand.lastVotes)} votes
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {cand.status === "publicly_committed" ? (
                            <span className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              PUBLICLY COMMITTED ({cand.committedDemandIds.length}/3)
                            </span>
                          ) : cand.status === "declined" ? (
                            <span className="inline-flex items-center gap-1.5 rounded border border-red-500/40 bg-red-500/10 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-red-300">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              DECLINED CONTRACT
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono-num text-[11px] text-slate-400">
                              NO COMMITMENT YET
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-slate-300 max-w-xs">
                          {cand.actionPlanSummary ? (
                            <div className="space-y-1">
                              <p className="text-xs leading-relaxed text-slate-200">
                                {cand.actionPlanSummary}
                              </p>
                              {cand.actionPlanUrl && (
                                <a
                                  href={cand.actionPlanUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-mono-num text-[11px] text-emerald-300 hover:underline"
                                >
                                  View Published Action Plan <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500">
                              Awaiting public response once district bloc approaches threshold.
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#0E131B] p-8 text-center">
              <p className="text-sm text-slate-300">
                No filed candidates are indexed in the federal/state roster for this local seat yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Running for {office.officeLabel}? Any candidate can publish a verifiable commitment
                to this District Contract immediately.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: 90-DAY ACCOUNTABILITY RECEIPTS & LIVE CONGRESS VOTES */}
      {!loading && tab === "receipts" && (
        <div className="space-y-4">
          {/* Accountability Receipt Scoreboard */}
          <div className="rounded-xl border border-slate-800 bg-[#0E131B] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  90-Day Contract Accountability Receipts
                </h3>
                <p className="text-xs text-slate-400">
                  Every post-election update requires a primary-source link (bill text, roll-call
                  vote, or public CSV budget).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRecDemandId(top3Demands[0]?.id || "");
                  setRecOfficial(office.incumbentName || "");
                  setShowReceiptForm((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080B10] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Verified Receipt
              </button>
            </div>

            {showReceiptForm && (
              <form
                onSubmit={handleReceiptSubmit}
                className="mt-4 rounded-lg border border-slate-700 bg-[#080B10] p-4 space-y-3"
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={recDemandId}
                    onChange={(e) => setRecDemandId(e.target.value)}
                    className="rounded border border-slate-700 bg-[#0E131B] px-2.5 py-2 text-xs text-white"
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
                    className="rounded border border-slate-700 bg-[#0E131B] px-2.5 py-2 text-xs text-white"
                  />
                  <select
                    value={recStatus}
                    onChange={(e) =>
                      setRecStatus(e.target.value as "in_progress" | "delivered" | "broken")
                    }
                    className="rounded border border-slate-700 bg-[#0E131B] px-2.5 py-2 text-xs text-white"
                  >
                    <option value="in_progress">IN PROGRESS</option>
                    <option value="delivered">DELIVERED</option>
                    <option value="broken">BROKEN</option>
                  </select>
                </div>
                <input
                  required
                  type="url"
                  value={recProofUrl}
                  onChange={(e) => setRecProofUrl(e.target.value)}
                  placeholder="Primary-source proof URL (https://clerk.house.gov/... or official bill/budget CSV)"
                  className="w-full rounded border border-slate-700 bg-[#0E131B] px-3 py-2 text-xs text-white"
                />
                <textarea
                  required
                  rows={2}
                  value={recSummary}
                  onChange={(e) => setRecSummary(e.target.value)}
                  placeholder="30-second factual summary of the verified action, bill vote, or missed milestone..."
                  className="w-full rounded border border-slate-700 bg-[#0E131B] px-3 py-2 text-xs text-white"
                />
                {recError && <p className="text-xs text-red-300">{recError}</p>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReceiptForm(false)}
                    className="rounded border border-slate-700 px-3 py-1.5 text-xs text-slate-400 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={recSubmitting}
                    className="rounded bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    {recSubmitting ? "Saving..." : "Record Public Receipt"}
                  </button>
                </div>
              </form>
            )}

            {detail && detail.receipts.length > 0 ? (
              <div className="mt-4 space-y-2.5">
                {detail.receipts.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-lg border border-slate-800 bg-[#080B10] p-4 flex flex-wrap items-start justify-between gap-3"
                  >
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase ${
                            rec.status === "delivered"
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              : rec.status === "broken"
                                ? "bg-red-500/15 text-red-300 border border-red-500/30"
                                : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          }`}
                        >
                          {rec.status.replace("_", " ")}
                        </span>
                        <span className="text-xs font-semibold text-white">{rec.officialName}</span>
                        {rec.demandTitle && (
                          <span className="text-xs text-slate-400">· {rec.demandTitle}</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{rec.summary}</p>
                    </div>
                    <a
                      href={rec.proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 font-mono-num text-[11px] text-sky-300 hover:border-sky-500/50"
                    >
                      Primary Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-dashed border-slate-800 bg-[#080B10] p-6 text-center text-xs text-slate-400">
                <strong className="text-slate-200">0 accountability receipts recorded yet.</strong>{" "}
                Once a candidate signs and takes office, every 90-day delivery audit with verifiable
                bill/budget URLs appears here.
              </div>
            )}
          </div>

          {/* Real 119th Congress Roll-Call Votes (when U.S. House or Senate) */}
          {detail && detail.congressVotes.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-[#0E131B] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Live 119th Congress Official Floor Votes
                  </h3>
                  <p className="text-xs text-slate-400">
                    Verified primary-source roll calls from Clerk.House.gov / Senate.gov (through
                    Dec 2026).
                  </p>
                </div>
                {detail.congressVotes[0]?.memberName && (
                  <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-mono-num text-[11px] text-sky-200">
                    Tracking: {detail.congressVotes[0].memberName}
                  </span>
                )}
              </div>

              <div className="mt-4 divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#080B10]">
                {detail.congressVotes.map((v) => (
                  <div
                    key={v.voteId}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0 max-w-xl">
                      <div className="flex items-center gap-2 font-mono-num text-[11px]">
                        <span className="text-slate-400">{v.voteDate}</span>
                        {v.billCode && <span className="text-amber-300">{v.billCode}</span>}
                        <span className="text-slate-500">
                          {v.result} ({v.yeas}–{v.nays})
                        </span>
                      </div>
                      <div className="mt-0.5 text-slate-200 truncate">{v.title}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      {v.memberVote && (
                        <span
                          className={`rounded px-2 py-0.5 font-mono-num text-[11px] font-bold ${
                            v.memberVote === "Y"
                              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                              : v.memberVote === "N"
                                ? "bg-red-500/15 text-red-300 border border-red-500/30"
                                : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          VOTE: {v.memberVote === "Y" ? "YEA" : v.memberVote === "N" ? "NAY" : v.memberVote}
                        </span>
                      )}
                      {v.sourceUrl && (
                        <a
                          href={v.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono-num text-[11px] text-sky-300 hover:underline"
                        >
                          Roll Call <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PRECINCT FOG-OF-WAR MAP */}
      {!loading && tab === "fog" && (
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
      )}

      {/* Candidate Public Sign-On Modal */}
      {showCandidateForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0E131B] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-sky-400">
                  PUBLIC CANDIDATE LEDGER
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-white">
                  Sign the District Contract
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">{office.officeLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCandidateForm(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCandidateCommit} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  value={candName}
                  onChange={(e) => setCandName(e.target.value)}
                  placeholder="Candidate full name"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white"
                />
                <input
                  value={candParty}
                  onChange={(e) => setCandParty(e.target.value)}
                  placeholder="Party / Affiliation"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  type="email"
                  value={candEmail}
                  onChange={(e) => setCandEmail(e.target.value)}
                  placeholder="Official campaign email"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white"
                />
                <input
                  type="url"
                  value={candUrl}
                  onChange={(e) => setCandUrl(e.target.value)}
                  placeholder="Campaign site URL (optional)"
                  className="rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-1.5">
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  Select Contract Demands You Commit To Deliver:
                </div>
                {top3Demands.map((d) => {
                  const checked = candDemandIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#080B10] p-2.5 text-xs text-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setCandDemandIds((prev) =>
                            checked ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                          )
                        }
                        className="mt-0.5 accent-emerald-500"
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
                placeholder="90-Day Action Plan: Specify exact bill/ordinance introduction dates, budget steps, or executive orders..."
                className="w-full rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white"
              />
              <input
                type="url"
                value={candPlanUrl}
                onChange={(e) => setCandPlanUrl(e.target.value)}
                placeholder="Public link to full action plan (optional)"
                className="w-full rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2 text-xs text-white"
              />

              {candError && (
                <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {candError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCandidateForm(false)}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={candSubmitting}
                  className="rounded-lg bg-emerald-500 px-4 py-2 font-display text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  {candSubmitting ? "Publishing..." : "Publish Public Commitment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
