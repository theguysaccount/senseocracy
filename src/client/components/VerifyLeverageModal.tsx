import { useState } from "react";
import { ArrowRight, Check, ExternalLink, Loader2, X } from "lucide-react";
import type {
  GeocodedLocation,
  PolicyDemand,
  PowerStackOffice,
  VoterLinks,
} from "../../shared/types";
import {
  confirmVerification,
  formatNum,
  getStoredRefCode,
  startVerification,
} from "../lib/api";

interface VerifyLeverageModalProps {
  office: PowerStackOffice;
  demand: PolicyDemand;
  location: GeocodedLocation;
  voterLinks: VoterLinks | null;
  sessionToken: string;
  onClose: () => void;
  onVerified: (result: {
    verifiedBlocCount: number;
    demandPledgeCount: number;
    referralCode: string;
  }) => void;
  onOpenShareWithRef: (referralCode: string) => void;
}

export function VerifyLeverageModal({
  office,
  demand,
  location,
  voterLinks,
  sessionToken,
  onClose,
  onVerified,
  onOpenShareWithRef,
}: VerifyLeverageModalProps) {
  const [step, setStep] = useState<"identity" | "otp" | "done">("identity");
  const [voterName, setVoterName] = useState("");
  const [channel, setChannel] = useState<"email" | "sms">("email");
  const [contact, setContact] = useState("");
  const [attested, setAttested] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [deliveryNote, setDeliveryNote] = useState<string>("");
  const [sessionOtp, setSessionOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");

  const [confirmResult, setConfirmResult] = useState<{
    alreadyPledged: boolean;
    verifiedBlocCount: number;
    demandPledgeCount: number;
    verificationTier: string;
    referralCode: string;
  } | null>(null);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    if (!attested) {
      setError("Please confirm you are a registered voter at this address.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await startVerification({
        sessionToken,
        voterName,
        contact,
        contactChannel: channel,
        matchedAddress: location.matchedAddress,
        state: location.state,
        countyGeoid: location.countyGeoid,
        tractGeoid: location.tractGeoid,
        tractName: location.tractName,
        lat: location.lat,
        lng: location.lng,
        officeKey: office.officeKey,
        tier: office.tier,
        jurisdictionName: office.jurisdictionName,
        demandId: demand.id,
        referredByCode: getStoredRefCode(),
      });
      setChallengeId(res.challengeId);
      setDeliveryNote(res.deliveryNote);
      setSessionOtp(res.sessionOtp ?? null);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start verification.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeId || !otpInput.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await confirmVerification({
        challengeId,
        otp: otpInput.trim(),
      });
      setConfirmResult(res);
      setStep("done");
      onVerified({
        verifiedBlocCount: res.verifiedBlocCount,
        demandPledgeCount: res.demandPledgeCount,
        referralCode: res.referralCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification code check failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pledge My Vote Verification"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/65 p-4 backdrop-blur-[2px]"
    >
      <div className="double-rule-sheet w-full max-w-lg overflow-hidden border border-[#171614] bg-[#FDFCF9] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E7E1D5] px-6 py-5">
          <div>
            <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#14532D]">
              One Resident · One Vote
            </div>
            <h3 className="mt-1 font-editorial text-[24px] font-medium leading-tight text-[#171614]">
              Pledge Your Vote
            </h3>
            <p className="mt-0.5 text-[13px] text-[#57534A]">{office.officeLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="p-1 text-[#6B655B] hover:text-[#171614] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Address & Article Summary */}
          <div className="border-y border-[#E7E1D5] bg-[#F5F2EB] px-4 py-3 text-[12px] space-y-1">
            <div className="font-mono-num text-[#171614]">
              {location.matchedAddress}
              {location.tractName ? ` · ${location.tractName}` : ""}
            </div>
            <div className="text-[#57534A]">
              Article: <strong className="font-medium text-[#171614]">{demand.title}</strong>
            </div>
          </div>

          {step === "identity" && (
            <form onSubmit={handleStart} className="mt-5 space-y-4">
              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                  Your Full Name
                </label>
                <input
                  required
                  value={voterName}
                  onChange={(e) => setVoterName(e.target.value)}
                  placeholder="Jordan Taylor"
                  className="mt-1.5 w-full border border-[#C7BEB0] bg-[#FDFCF9] px-3.5 py-2.5 text-[14px] text-[#171614] outline-none focus:border-[#171614]"
                />
              </div>

              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                  Deduplication Contact (SHA-256 hashed · never shown publicly)
                </label>
                <div className="mt-1.5 grid grid-cols-2 border border-[#DCD5C7]">
                  {(["email", "sms"] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        setChannel(ch);
                        setContact("");
                      }}
                      className={`py-2 font-mono-num text-[11px] uppercase tracking-wider cursor-pointer ${
                        channel === ch
                          ? "bg-[#171614] text-[#FDFCF9] font-medium"
                          : "bg-[#F5F2EB] text-[#57534A]"
                      }`}
                    >
                      {ch === "email" ? "Email Code" : "Mobile SMS"}
                    </button>
                  ))}
                </div>
                <input
                  required
                  type={channel === "email" ? "email" : "tel"}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={channel === "email" ? "you@domain.com" : "(206) 555-0148"}
                  className="mt-2 w-full border border-[#C7BEB0] bg-[#FDFCF9] px-3.5 py-2.5 text-[14px] text-[#171614] outline-none focus:border-[#171614]"
                />
              </div>

              <label className="flex items-start gap-2.5 border border-[#E7E1D5] bg-[#F5F2EB] p-3 text-[12px] leading-relaxed text-[#444038] cursor-pointer">
                <input
                  type="checkbox"
                  checked={attested}
                  onChange={(e) => setAttested(e.target.checked)}
                  className="mt-0.5 accent-[#14532D]"
                />
                <span>
                  I am a registered voter residing in{" "}
                  <strong className="text-[#171614]">{office.jurisdictionName}</strong>, and I
                  pledge to back candidates who publicly sign this contract.
                </span>
              </label>

              {voterLinks?.checkRegistrationUrl && (
                <div className="flex items-center justify-between text-[12px] text-[#6B655B]">
                  <span>Not sure if your registration is active?</span>
                  <a
                    href={voterLinks.checkRegistrationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#171614] underline decoration-[#C7BEB0] underline-offset-4 hover:decoration-[#171614]"
                  >
                    Official {location.state} Lookup <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {error && <p className="text-[13px] text-[#B42318]">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#171614] py-3 text-[14px] font-medium text-[#FDFCF9] transition hover:bg-[#2C2A26] disabled:opacity-40 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Issuing one-time code…
                  </>
                ) : (
                  <>
                    Continue to One-Time Code
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={handleConfirm} className="mt-5 space-y-4">
              <p className="border-l-2 border-[#6B655B] bg-[#F5F2EB] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#444038]">
                {deliveryNote}
              </p>

              {sessionOtp && (
                <div className="flex items-center justify-between border border-[#14532D] bg-[#14532D]/5 px-4 py-3">
                  <div>
                    <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#14532D]">
                      One-Time Verification Code
                    </div>
                    <div className="mt-0.5 font-mono-num text-[24px] font-semibold tracking-[0.25em] text-[#171614]">
                      {sessionOtp}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpInput(sessionOtp)}
                    className="border border-[#14532D] px-3 py-1.5 font-mono-num text-[11px] font-medium text-[#14532D] hover:bg-[#14532D] hover:text-[#FDFCF9] cursor-pointer"
                  >
                    Fill Code
                  </button>
                </div>
              )}

              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                  Enter 6-Digit Code
                </label>
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="000000"
                  className="mt-1.5 w-full border border-[#171614] bg-[#FDFCF9] px-4 py-3 text-center font-mono-num text-[22px] font-semibold tracking-[0.35em] text-[#171614] outline-none"
                />
              </div>

              {error && <p className="text-[13px] text-[#B42318]">{error}</p>}

              <button
                type="submit"
                disabled={loading || otpInput.length < 6}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#14532D] py-3 text-[14px] font-medium text-[#FDFCF9] transition hover:bg-[#0F3F22] disabled:opacity-40 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Recording Pledge…
                  </>
                ) : (
                  "Record My Verified Pledge (+1)"
                )}
              </button>
            </form>
          )}

          {step === "done" && confirmResult && (
            <div className="mt-5 space-y-5">
              <div className="border-y border-[#14532D] bg-[#14532D]/5 px-5 py-6 text-center">
                <div className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#14532D]">
                  <Check className="h-4 w-4" />
                  {confirmResult.alreadyPledged ? "Already Recorded" : "Pledge Recorded"}
                </div>
                <h4 className="mt-2 font-editorial text-[24px] font-medium text-[#171614]">
                  Your vote is now on the ledger.
                </h4>
                <p className="mt-1 text-[13px] text-[#57534A]">
                  {location.tractName || "Your census tract"} is now marked active on the
                  neighborhood map.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#14532D]/20 pt-4 text-left">
                  <div>
                    <div className="font-mono-num text-[10px] uppercase text-[#6B655B]">
                      District Bloc
                    </div>
                    <div className="mt-0.5 font-mono-num text-[20px] font-semibold text-[#14532D]">
                      {formatNum(confirmResult.verifiedBlocCount)}
                      {office.marginVotes !== null && (
                        <span className="text-[12px] font-normal text-[#6B655B]">
                          {" "}
                          / {formatNum(office.marginVotes)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-[10px] uppercase text-[#6B655B]">
                      Block Dispatch Code
                    </div>
                    <div className="mt-0.5 font-mono-num text-[18px] font-semibold text-[#171614]">
                      {confirmResult.referralCode}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onOpenShareWithRef(confirmResult.referralCode)}
                  className="flex-1 bg-[#171614] py-2.5 text-[13px] font-medium text-[#FDFCF9] hover:bg-[#2C2A26] cursor-pointer"
                >
                  Print / Share Neighbor Notice →
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="border border-[#DCD5C7] px-4 py-2.5 text-[13px] text-[#57534A] hover:border-[#171614] hover:text-[#171614] cursor-pointer"
                >
                  Back to Contract
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
