import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2, X } from "lucide-react";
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
      aria-label="60-Second Policy Brief"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/65 p-4 backdrop-blur-[2px]"
    >
      <div className="double-rule-sheet flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border border-[#171614] bg-[#FDFCF9] shadow-2xl">
        {/* Monograph Header */}
        <div className="border-b border-[#E7E1D5] px-6 py-5 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6B655B]">
                60-Second Brief · {office.officeLabel}
              </div>
              <h3 className="mt-1 font-editorial text-[22px] font-medium leading-snug text-[#171614]">
                {demand.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close brief"
              className="p-1 text-[#6B655B] hover:text-[#171614] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Understated 3-Chapter Progress Bar */}
          <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#E7E1D5] pt-3">
            {(
              [
                { n: 1 as const, label: "1. The Facts" },
                { n: 2 as const, label: "2. The Objection" },
                { n: 3 as const, label: "3. Who Holds Power" },
              ] as const
            ).map((card) => (
              <button
                key={card.n}
                type="button"
                onClick={() => setStep(card.n)}
                className={`border-b-2 pb-1.5 text-left font-mono-num text-[11px] uppercase tracking-[0.08em] transition cursor-pointer ${
                  step === card.n
                    ? "border-[#171614] font-semibold text-[#171614]"
                    : step > card.n
                      ? "border-[#14532D] text-[#14532D]"
                      : "border-transparent text-[#847E72] hover:text-[#171614]"
                }`}
              >
                {card.label}
              </button>
            ))}
          </div>
        </div>

        {/* Reading Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-8">
          {step === 1 && (
            <div className="space-y-5">
              <h4 className="font-editorial text-[24px] font-normal leading-[1.2] text-[#171614]">
                {demand.baselineHeadline}
              </h4>

              <p className="text-[15px] leading-[1.7] text-[#3B3831]">
                {demand.baselineDetail}
              </p>

              {/* Classic Financial-Table District / Treasury Baseline */}
              {demand.dynamicBaseline && (
                <div className="border-y border-[#171614] bg-[#F5F2EB] px-4 py-4">
                  <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#57534A]">
                    {demand.dynamicBaseline.label}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {demand.dynamicBaseline.metrics.map((m) => (
                      <div key={m.label}>
                        <div className="font-mono-num text-[10px] text-[#6B655B]">{m.label}</div>
                        <div className="mt-0.5 font-mono-num text-[15px] font-semibold text-[#171614]">
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 font-mono-num text-[10px] text-[#7A7469]">
                    Source: {demand.dynamicBaseline.source}
                  </div>
                </div>
              )}

              <div className="border-l-2 border-[#14532D] pl-4">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#14532D]">
                  What This Article Demands
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#171614]">
                  {demand.deliverable}
                </p>
                <p className="mt-1.5 text-[12px] text-[#57534A]">
                  <strong>Audit standard:</strong> {demand.metricTarget}
                </p>
              </div>

              <div className="font-mono-num text-[11px] text-[#7A7469]">
                Reference: {demand.baselineSource}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h4 className="font-editorial text-[24px] font-normal leading-[1.2] text-[#171614]">
                  The strongest honest case <em>against</em> this demand
                </h4>
                <p className="mt-1.5 text-[13px] text-[#6B655B]">
                  Every real policy has costs. A voter bloc earns serious weight only when its
                  signers have looked directly at the downside.
                </p>
              </div>

              <div className="border-l-2 border-[#B42318] bg-[#F5F2EB] p-4">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#B42318]">
                  The Steelman Objection
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[#2A2824]">
                  {demand.steelmanTradeoff}
                </p>
              </div>

              <div className="border-l-2 border-[#14532D] bg-[#F5F2EB] p-4">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#14532D]">
                  Built-In Contract Safeguard
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[#2A2824]">
                  {demand.guardrail}
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6B655B]">
                  One-Question Jurisdiction Check
                </div>
                <h4 className="mt-1.5 font-editorial text-[22px] font-normal leading-snug text-[#171614]">
                  {demand.quizQuestion}
                </h4>
              </div>

              <div className="space-y-2.5">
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
                      className={`w-full border px-4 py-3 text-left text-[14px] transition cursor-pointer ${
                        chosen
                          ? "border-[#171614] bg-[#F5F2EB] font-medium text-[#171614]"
                          : "border-[#DCD5C7] bg-[#FDFCF9] text-[#3B3831] hover:border-[#171614]"
                      }`}
                    >
                      <span className="mr-3 font-mono-num text-[11px] text-[#847E72]">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {error && <p className="text-[13px] text-[#B42318]">{error}</p>}

              {feedback && (
                <div
                  className={`border-l-2 p-4 ${
                    feedback.correct
                      ? "border-[#14532D] bg-[#14532D]/5"
                      : "border-[#B42318] bg-[#B42318]/5"
                  }`}
                >
                  <div
                    className={`flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] ${
                      feedback.correct ? "text-[#14532D]" : "text-[#B42318]"
                    }`}
                  >
                    {feedback.correct ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Brief Cleared — Ready to Pledge
                      </>
                    ) : (
                      "Not quite — try again"
                    )}
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#2A2824]">
                    {feedback.explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 border-t border-[#E7E1D5] bg-[#F5F2EB] px-6 py-4 sm:px-8">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#57534A] hover:text-[#171614] cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          ) : (
            <span className="min-w-0 truncate text-[12px] text-[#7A7469]">
              Authority: {demand.statutoryAuthority}
            </span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 bg-[#171614] px-5 py-2.5 text-[13px] font-medium text-[#FDFCF9] transition hover:bg-[#2C2A26] cursor-pointer"
            >
              Next: {step === 1 ? "The Objection" : "Jurisdiction Check"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : feedback?.correct ? (
            <button
              type="button"
              onClick={() => onProceedToLock({ ...demand, clearedBySession: true })}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 bg-[#14532D] px-5 py-2.5 text-[13px] font-medium text-[#FDFCF9] transition hover:bg-[#0F3F22] cursor-pointer"
            >
              Pledge My Vote (+1)
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedOption === null || submitting}
              onClick={handleQuizSubmit}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 bg-[#171614] px-5 py-2.5 text-[13px] font-medium text-[#FDFCF9] transition hover:bg-[#2C2A26] disabled:opacity-40 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Checking…
                </>
              ) : (
                "Confirm Answer"
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
