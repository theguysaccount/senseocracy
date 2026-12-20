import { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  MapPin,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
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
      setError("Confirm you are a registered voter at this Census-verified address.");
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
      aria-label="Lock My Leverage Verification"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-700 bg-[#0E131B] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 bg-[#080B10] px-6 py-4">
          <div>
            <div className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
              PROGRESSIVE VERIFICATION · 1 HUMAN = 1 VOTE
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-white">
              Lock My Leverage (+1)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">{office.officeLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {/* Verified Address & Target Demand Summary */}
          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center gap-1.5 font-mono-num text-[11px] text-emerald-300">
              <MapPin className="h-3.5 w-3.5" />
              {location.matchedAddress}
              {location.tractName ? ` · ${location.tractName}` : ""}
            </div>
            <div className="text-slate-300">
              Contract Demand: <strong className="text-white">{demand.title}</strong>
            </div>
          </div>

          {step === "identity" && (
            <form onSubmit={handleStart} className="mt-4 space-y-3.5">
              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  Full Name (as registered to vote)
                </label>
                <input
                  required
                  value={voterName}
                  onChange={(e) => setVoterName(e.target.value)}
                  placeholder="Jordan Taylor"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  Deduplication Channel (SHA-256 Hashed — Never Exposed Publicly)
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(["email", "sms"] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => {
                        setChannel(ch);
                        setContact("");
                      }}
                      className={`rounded-lg border py-2 font-mono-num text-xs font-medium uppercase cursor-pointer ${
                        channel === ch
                          ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                          : "border-slate-800 bg-[#080B10] text-slate-400"
                      }`}
                    >
                      {ch === "email" ? "Email OTP" : "SMS Mobile OTP"}
                    </button>
                  ))}
                </div>
                <input
                  required
                  type={channel === "email" ? "email" : "tel"}
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder={
                    channel === "email" ? "you@domain.com" : "(206) 555-0148"
                  }
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-[#080B10] px-3 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
                />
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-[#080B10] p-3 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attested}
                  onChange={(e) => setAttested(e.target.checked)}
                  className="mt-0.5 accent-emerald-500"
                />
                <span>
                  I am a real resident and active registered voter in{" "}
                  <strong className="text-white">{office.jurisdictionName}</strong>, and I pledge to
                  back candidates who publicly commit to this District Contract.
                </span>
              </label>

              {voterLinks?.checkRegistrationUrl && (
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Need to check or update registration first?</span>
                  <a
                    href={voterLinks.checkRegistrationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono-num text-sky-300 hover:underline"
                  >
                    Official {location.state} Portal <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 py-3 font-display text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Cryptographic Code...
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    Send One-Time Verification Code
                  </>
                )}
              </button>
            </form>
          )}

          {step === "otp" && (
            <form onSubmit={handleConfirm} className="mt-4 space-y-4">
              <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3.5 text-xs text-sky-100 leading-relaxed">
                {deliveryNote}
              </div>

              {sessionOtp && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3.5 flex items-center justify-between">
                  <div>
                    <div className="font-mono-num text-[10px] uppercase tracking-wider text-emerald-300">
                      Cryptographic Session Code (Valid 15m)
                    </div>
                    <div className="mt-0.5 font-mono-num text-2xl font-bold tracking-[0.25em] text-white">
                      {sessionOtp}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpInput(sessionOtp)}
                    className="rounded border border-emerald-500/50 bg-emerald-500/20 px-3 py-1.5 font-mono-num text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                  >
                    Auto-Fill
                  </button>
                </div>
              )}

              <div>
                <label className="block font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  Enter 6-Digit Verification Code
                </label>
                <input
                  required
                  inputMode="numeric"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="000000"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080B10] px-4 py-3 text-center font-mono-num text-xl font-bold tracking-[0.35em] text-white outline-none focus:border-emerald-500"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || otpInput.length < 6}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 py-3 font-display text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Recording Verified Pledge...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Confirm &amp; Move District Counter (+1)
                  </>
                )}
              </button>
            </form>
          )}

          {step === "done" && confirmResult && (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-5 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <h4 className="mt-2 font-display text-xl font-bold text-white">
                  {confirmResult.alreadyPledged
                    ? "Your Leverage Was Already Locked"
                    : "Leverage Locked (+1 Verified Constituent)"}
                </h4>
                <p className="mt-1 text-xs text-slate-300">
                  {location.tractName || "Your census tract"} is now lit on the Precinct Fog-of-War
                  map.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 text-left">
                  <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3">
                    <div className="font-mono-num text-[10px] uppercase text-slate-500">
                      District Bloc Count
                    </div>
                    <div className="mt-1 font-mono-num text-xl font-bold text-emerald-400">
                      {formatNum(confirmResult.verifiedBlocCount)}
                      {office.marginVotes !== null ? (
                        <span className="text-xs font-normal text-slate-400">
                          {" "}
                          / {formatNum(office.marginVotes)}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3">
                    <div className="font-mono-num text-[10px] uppercase text-slate-500">
                      Your Block Referral Code
                    </div>
                    <div className="mt-1 font-mono-num text-lg font-bold text-amber-300">
                      {confirmResult.referralCode}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => onOpenShareWithRef(confirmResult.referralCode)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 font-display text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <Share2 className="h-4 w-4" />
                  Generate &ldquo;Recruit Your Block&rdquo; Card
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Return to Power Stack
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
