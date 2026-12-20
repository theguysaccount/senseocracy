import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Loader2,
  Scale,
  ShieldCheck,
  X,
} from "lucide-react";
import type { PolicyDemand, PowerStackOffice } from "../../shared/types";
import { submitBriefAnswer } from "../lib/api";

interface TradeoffBriefModalProps {
  office: PowerStackOffice;
  demand: PolicyDemand;
  sessionToken: string;
  onClose: () => void;
  onCleared: (demand: PolicyDemand) => void;
  onProceedToLock: (demand: PolicyDemand) => void;
}

export function TradeoffBriefModal({
  office,
  demand,
  sessionToken,
  onClose,
  onCleared,
  onProceedToLock,
}: TradeoffBriefModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    explanation: string;
  } | null>(
    demand.clearedBySession
      ? { correct: true, explanation: demand.quizExplanation }
      : null
  );
  const [error, setError] = useState<string | null>(null);

  async function handleQuizSubmit() {
    if (selectedOption === null || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitBriefAnswer({
        sessionToken,
        officeKey: office.officeKey,
        demandId: demand.id,
        selectedIndex: selectedOption,
      });
      setFeedback(res);
      if (res.correct) {
        onCleared({ ...demand, clearedBySession: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to verify answer.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="60-Second Tradeoff Brief"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-700 bg-[#0E131B] shadow-2xl">
        {/* Header */}
        <div className="border-b border-slate-800 bg-[#080B10] px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
                60-SECOND TRADEOFF BRIEF · PROOF OF UNDERSTANDING
              </div>
              <h3 className="mt-1 font-display text-lg font-bold text-white leading-snug">
                {demand.title}
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">{office.officeLabel}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close brief"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 3-Card Progress Stepper */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                { n: 1 as const, label: "01 THE BASELINE" },
                { n: 2 as const, label: "02 THE STEELMAN" },
                { n: 3 as const, label: "03 JURISDICTION CHECK" },
              ] as const
            ).map((card) => (
              <button
                key={card.n}
                type="button"
                onClick={() => setStep(card.n)}
                className={`rounded border px-2.5 py-1.5 text-left font-mono-num text-[10px] font-semibold tracking-wider transition cursor-pointer ${
                  step === card.n
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                    : step > card.n
                      ? "border-slate-700 bg-slate-900 text-slate-300"
                      : "border-slate-800 bg-[#0E131B] text-slate-500"
                }`}
              >
                {card.label}
              </button>
            ))}
          </div>
        </div>

        {/* Card Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 1 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-sky-300">
                <BarChart3 className="h-3.5 w-3.5" />
                CARD 1 OF 3 · VERIFIED EMPIRICAL BASELINE
              </div>

              <h4 className="font-display text-xl font-bold text-white leading-snug">
                {demand.baselineHeadline}
              </h4>

              <p className="text-sm leading-relaxed text-slate-300">{demand.baselineDetail}</p>

              {/* Dynamic real local school budget or FY2026 Treasury data */}
              {demand.dynamicBaseline && (
                <div className="rounded-xl border border-emerald-500/30 bg-[#080B10] p-4">
                  <div className="font-mono-num text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                    {demand.dynamicBaseline.label}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {demand.dynamicBaseline.metrics.map((m) => (
                      <div key={m.label} className="rounded border border-slate-800 bg-[#0E131B] p-2.5">
                        <div className="font-mono-num text-[10px] text-slate-500">{m.label}</div>
                        <div className="mt-1 font-mono-num text-sm font-bold text-white">
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2.5 font-mono-num text-[10px] text-slate-500">
                    Official Data Source: {demand.dynamicBaseline.source}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                  Proposed Contract Deliverable
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">{demand.deliverable}</p>
                <div className="mt-2 font-mono-num text-[11px] text-emerald-300">
                  Target KPI: {demand.metricTarget}
                </div>
              </div>

              <div className="font-mono-num text-[11px] text-slate-500">
                Reference Source: {demand.baselineSource}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                CARD 2 OF 3 · THE STEELMAN TRADEOFF
              </div>

              <h4 className="font-display text-xl font-bold text-white leading-snug">
                The strongest honest case against this demand
              </h4>

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <div className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  Cost, Downside &amp; Failure Mode
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {demand.steelmanTradeoff}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="font-mono-num text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  Built-In Contract Guardrail
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">{demand.guardrail}</p>
              </div>

              <p className="text-xs text-slate-400">
                Every policy has second-order costs. A voter bloc carries unstoppable credibility when
                every member has stared directly at the strongest counterargument before committing.
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono-num text-[11px] font-semibold text-emerald-300">
                <Scale className="h-3.5 w-3.5" />
                CARD 3 OF 3 · JURISDICTION CHECK (UNLOCK KEY)
              </div>

              <h4 className="font-display text-lg font-bold text-white leading-snug">
                {demand.quizQuestion}
              </h4>

              <div className="space-y-2">
                {demand.quizOptions.map((opt, idx) => {
                  const chosen = selectedOption === idx;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={feedback?.correct}
                      onClick={() => {
                        setSelectedOption(idx);
                        if (feedback && !feedback.correct) setFeedback(null);
                      }}
                      className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition cursor-pointer ${
                        chosen
                          ? "border-emerald-500 bg-emerald-500/15 text-white"
                          : "border-slate-800 bg-[#080B10] text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      <span className="mr-2.5 font-mono-num text-xs text-slate-500">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {error && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
                  {error}
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-xl border p-4 ${
                    feedback.correct
                      ? "border-emerald-500/50 bg-emerald-500/10"
                      : "border-amber-500/50 bg-amber-500/10"
                  }`}
                >
                  <div className="flex items-center gap-2 font-mono-num text-xs font-bold uppercase tracking-wider">
                    {feedback.correct ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        <span className="text-emerald-300">
                          PROOF OF UNDERSTANDING CLEARED · LEVERAGE UNLOCKED
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                        <span className="text-amber-300">
                          WRONG JURISDICTION — TRY AGAIN
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                    {feedback.explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 bg-[#080B10] px-6 py-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous Card
            </button>
          ) : (
            <span className="min-w-0 truncate font-mono-num text-[11px] text-slate-500">
              Authority: {demand.statutoryAuthority}
            </span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-4 py-2 font-display text-xs font-bold text-slate-950 transition hover:bg-white cursor-pointer"
            >
              Next: {step === 1 ? "Steelman Tradeoff" : "Jurisdiction Check"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : feedback?.correct ? (
            <button
              type="button"
              onClick={() => onProceedToLock({ ...demand, clearedBySession: true })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2 font-display text-xs font-bold text-slate-950 transition hover:bg-emerald-400 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              Lock My Leverage (+1)
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedOption === null || submitting}
              onClick={handleQuizSubmit}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-5 py-2 font-display text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Confirm Jurisdiction & Unlock"
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
