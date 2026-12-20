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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]"
    >
      <div className="civic-rule-sheet flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border border-[#0B1F3A] bg-white shadow-2xl">
        {/* Monograph Header */}
        <div className="border-b border-[#E5EBF2] px-6 py-5 sm:px-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
                <span className="text-[#B91C1C]">★</span> 60-Second Brief · {office.officeLabel}
              </div>
              <h3 className="mt-1 font-editorial text-[22px] font-medium leading-snug text-[#0B1F3A]">
                {demand.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close brief"
              className="p-1 text-[#465872] hover:text-[#0B1F3A] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 3-Chapter Progress Bar */}
          <div className="mt-5 grid grid-cols-3 gap-4 border-t border-[#E5EBF2] pt-3">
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
                    ? "border-[#B91C1C] font-semibold text-[#0B1F3A]"
                    : step > card.n
                      ? "border-[#163766] text-[#163766]"
                      : "border-transparent text-[#6C7D96] hover:text-[#0B1F3A]"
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
              <h4 className="font-editorial text-[24px] font-normal leading-[1.2] text-[#0B1F3A]">
                {demand.baselineHeadline}
              </h4>

              <p className="text-[15px] leading-[1.7] text-[#35465E]">
                {demand.baselineDetail}
              </p>

              {/* Classic Financial-Table District / Treasury Baseline */}
              {demand.dynamicBaseline && (
                <div className="border-y-2 border-[#0B1F3A] bg-[#F1F4F8] px-4 py-4">
                  <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766] font-semibold">
                    {demand.dynamicBaseline.label}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {demand.dynamicBaseline.metrics.map((m) => (
                      <div key={m.label}>
                        <div className="font-mono-num text-[10px] text-[#465872]">{m.label}</div>
                        <div className="mt-0.5 font-mono-num text-[15px] font-semibold text-[#0B1F3A]">
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 font-mono-num text-[10px] text-[#6C7D96]">
                    Source: {demand.dynamicBaseline.source}
                  </div>
                </div>
              )}

              <div className="border-l-2 border-[#163766] pl-4">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#163766] font-semibold">
                  What This Article Demands
                </div>
                <p className="mt-1 text-[14px] leading-relaxed text-[#0B1F3A]">
                  {demand.deliverable}
                </p>
                <p className="mt-1.5 text-[12px] text-[#465872]">
                  <strong className="text-[#0B1F3A]">Audit standard:</strong> {demand.metricTarget}
                </p>
              </div>

              <div className="font-mono-num text-[11px] text-[#6C7D96]">
                Reference: {demand.baselineSource}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h4 className="font-editorial text-[24px] font-normal leading-[1.2] text-[#0B1F3A]">
                  The strongest honest case <em className="text-[#B91C1C]">against</em> this demand
                </h4>
                <p className="mt-1.5 text-[13px] text-[#465872]">
                  Every real policy has costs. A voter bloc earns serious weight only when its
                  signers have looked directly at the downside.
                </p>
              </div>

              <div className="border-l-[3px] border-[#B91C1C] bg-[#F1F4F8] p-4">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#B91C1C] font-semibold">
                  The Steelman Objection
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[#0B1F3A]">
                  {demand.steelmanTradeoff}
                </p>
              </div>

              <div className="border-l-[3px] border-[#163766] bg-[#F1F4F8] p-4">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766] font-semibold">
                  Built-In Contract Safeguard
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[#0B1F3A]">
                  {demand.guardrail}
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
                  One-Question Jurisdiction Check
                </div>
                <h4 className="mt-1.5 font-editorial text-[22px] font-normal leading-snug text-[#0B1F3A]">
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
                          ? "border-[#0B1F3A] bg-[#F1F4F8] font-medium text-[#0B1F3A]"
                          : "border-[#D5DDE7] bg-white text-[#35465E] hover:border-[#0B1F3A]"
                      }`}
                    >
                      <span className="mr-3 font-mono-num text-[11px] text-[#6C7D96]">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {error && <p className="text-[13px] text-[#B91C1C]">{error}</p>}

              {feedback && (
                <div
                  className={`border-l-[3px] p-4 ${
                    feedback.correct
                      ? "border-[#163766] bg-[#F1F4F8]"
                      : "border-[#B91C1C] bg-[#FEF2F2]"
                  }`}
                >
                  <div
                    className={`flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] ${
                      feedback.correct ? "text-[#163766]" : "text-[#B91C1C]"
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
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#0B1F3A]">
                    {feedback.explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-4 border-t border-[#E5EBF2] bg-[#F1F4F8] px-6 py-4 sm:px-8">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#465872] hover:text-[#0B1F3A] cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          ) : (
            <span className="min-w-0 truncate text-[12px] text-[#6C7D96]">
              Authority: {demand.statutoryAuthority}
            </span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 bg-[#0B1F3A] px-5 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#163766] cursor-pointer"
            >
              Next: {step === 1 ? "The Objection" : "Jurisdiction Check"}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : feedback?.correct ? (
            <button
              type="button"
              onClick={() => onProceedToLock({ ...demand, clearedBySession: true })}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 bg-[#B91C1C] px-5 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#991B1B] cursor-pointer"
            >
              Pledge My Vote (+1)
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={selectedOption === null || submitting}
              onClick={handleQuizSubmit}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 bg-[#0B1F3A] px-5 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#163766] disabled:opacity-40 cursor-pointer"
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
