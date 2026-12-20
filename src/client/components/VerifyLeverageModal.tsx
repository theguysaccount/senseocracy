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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]"
    >
      <div className="civic-rule-sheet w-full max-w-lg overflow-hidden border border-[#0B1F3A] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EBF2] px-6 py-5">
          <div>
            <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#B91C1C]">
              ★ One Resident · One Vote
            </div>
            <h3 className="mt-1 font-editorial text-[24px] font-medium leading-tight text-[#0B1F3A]">
              Pledge Your Vote
            </h3>
            <p className="mt-0.5 text-[13px] text-[#465872]">{office.officeLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="p-1 text-[#465872] hover:text-[#0B1F3A] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="border-y border-[#E5EBF2] bg-[#F1F4F8] px-4 py-3 text-[12px] space-y-1">
            <div className="font-mono-num text-[#0B1F3A]">
              {location.matchedAddress}
              {location.tractName ? ` · ${location.tractName}` : ""}
            </div>
            <div className="text-[#465872]">
              Article: <strong className="font-medium text-[#0B1F3A]">{demand.title}</strong>
            </div>
          </div>

          {step === "identity" && (
            <form onSubmit={handleStart} className="mt-5 space-y-4">
              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                  Your Full Name
                </label>
                <input
                  required
                  value={voterName}
                  onChange={(e) => setVoterName(e.target.value)}
                  placeholder="Jordan Taylor"
                  className="mt-1.5 w-full border border-[#B8C7DC] bg-white px-3.5 py-2.5 text-[14px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                  Deduplication Contact (SHA-256 hashed · never shown publicly)
                </label>
                <div className="mt-1.5 grid grid-cols-2 border border-[#D5DDE7]">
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
                          ? "bg-[#0B1F3A] text-white font-medium"
                          : "bg-[#F1F4F8] text-[#465872]"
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
                  className="mt-2 w-full border border-[#B8C7DC] bg-white px-3.5 py-2.5 text-[14px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <label className="flex items-start gap-2.5 border border-[#E5EBF2] bg-[#F1F4F8] p-3 text-[12px] leading-relaxed text-[#35465E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={attested}
                  onChange={(e) => setAttested(e.target.checked)}
                  className="mt-0.5 accent-[#0B1F3A]"
                />
                <span>
                  I am a registered voter residing in{" "}
                  <strong className="text-[#0B1F3A]">{office.jurisdictionName}</strong>, and I
                  pledge to back candidates who publicly sign this contract.
                </span>
              </label>

              {voterLinks?.checkRegistrationUrl && (
                <div className="flex items-center justify-between text-[12px] text-[#465872]">
                  <span>Not sure if your registration is active?</span>
                  <a
                    href={voterLinks.checkRegistrationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#163766] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#B91C1C]"
                  >
                    Official {location.state} Lookup <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {error && <p className="text-[13px] text-[#B91C1C]">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#0B1F3A] py-3 text-[14px] font-medium text-white transition hover:bg-[#163766] disabled:opacity-40 cursor-pointer"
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
              <p className="border-l-2 border-[#163766] bg-[#F1F4F8] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#35465E]">
                {deliveryNote}
              </p>

              {sessionOtp && (
                <div className="flex items-center justify-between border border-[#163766] bg-[#F1F4F8] px-4 py-3">
                  <div>
                    <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#163766]">
                      One-Time Verification Code
                    </div>
                    <div className="mt-0.5 font-mono-num text-[24px] font-semibold tracking-[0.25em] text-[#0B1F3A]">
                      {sessionOtp}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpInput(sessionOtp)}
                    className="border border-[#0B1F3A] bg-white px-3 py-1.5 font-mono-num text-[11px] font-medium text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
                  >
                    Fill Code
                  </button>
                </div>
              )}

              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                  Enter 6-Digit Code
                </label>
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="000000"
                  className="mt-1.5 w-full border border-[#0B1F3A] bg-white px-4 py-3 text-center font-mono-num text-[22px] font-semibold tracking-[0.35em] text-[#0B1F3A] outline-none"
                />
              </div>

              {error && <p className="text-[13px] text-[#B91C1C]">{error}</p>}

              <button
                type="submit"
                disabled={loading || otpInput.length < 6}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#B91C1C] py-3 text-[14px] font-medium text-white transition hover:bg-[#991B1B] disabled:opacity-40 cursor-pointer"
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
              <div className="border-y-2 border-[#0B1F3A] bg-[#F1F4F8] px-5 py-6 text-center">
                <div className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#163766]">
                  <Check className="h-4 w-4 text-[#B91C1C]" />
                  {confirmResult.alreadyPledged ? "Already Recorded" : "Pledge Recorded"}
                </div>
                <h4 className="mt-2 font-editorial text-[24px] font-medium text-[#0B1F3A]">
                  Your vote is now on the ledger.
                </h4>
                <p className="mt-1 text-[13px] text-[#465872]">
                  {location.tractName || "Your census tract"} is now marked active on the
                  neighborhood map.
                </p>

                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#D5DDE7] pt-4 text-left">
                  <div>
                    <div className="font-mono-num text-[10px] uppercase text-[#6C7D96]">
                      District Bloc
                    </div>
                    <div className="mt-0.5 font-mono-num text-[20px] font-semibold text-[#163766]">
                      {formatNum(confirmResult.verifiedBlocCount)}
                      {office.marginVotes !== null && (
                        <span className="text-[12px] font-normal text-[#6C7D96]">
                          {" "}
                          / {formatNum(office.marginVotes)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono-num text-[10px] uppercase text-[#6C7D96]">
                      Block Dispatch Code
                    </div>
                    <div className="mt-0.5 font-mono-num text-[18px] font-semibold text-[#0B1F3A]">
                      {confirmResult.referralCode}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onOpenShareWithRef(confirmResult.referralCode)}
                  className="flex-1 bg-[#0B1F3A] py-2.5 text-[13px] font-medium text-white hover:bg-[#163766] cursor-pointer"
                >
                  Print / Share Neighbor Notice →
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="border border-[#D5DDE7] px-4 py-2.5 text-[13px] text-[#465872] hover:border-[#0B1F3A] hover:text-[#0B1F3A] cursor-pointer"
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
