import { useEffect, useState } from "react";
import {
  Check,
  ChevronRight,
  FileText,
  LifeBuoy,
  Loader2,
  Mail,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { clearAllUserData, countLocalDataKeys, SUPPORT_EMAIL } from "../lib/api";
import { haptic, publicUrl } from "../lib/native";

interface AppInfoSheetProps {
  /** Seats currently drafted / held out on this device (real local state). */
  localPickCount: number;
  onClose: () => void;
  /** Called after server + device data were erased so the app can reset its in-memory state. */
  onDataCleared: () => void;
}

type ClearPhase = "idle" | "confirm" | "working" | "done" | "error";

const LINKS = [
  {
    path: "/privacy",
    label: "Privacy Policy",
    hint: "No account · no ad tracking",
    Icon: ShieldCheck,
  },
  {
    path: "/terms",
    label: "Terms of Service",
    hint: "AI simulation disclaimer · data sources",
    Icon: FileText,
  },
  {
    path: "/support",
    label: "Support & FAQ",
    hint: "Report a bug or content",
    Icon: LifeBuoy,
  },
] as const;

export function AppInfoSheet({ localPickCount, onClose, onDataCleared }: AppInfoSheetProps) {
  const [phase, setPhase] = useState<ClearPhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ draftPicks: number; briefCompletions: number } | null>(
    null
  );
  const [storedItems] = useState(() => countLocalDataKeys());

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && phase !== "working") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, phase]);

  async function handleClear() {
    setPhase("working");
    setError(null);
    try {
      const deleted = await clearAllUserData();
      setResult(deleted);
      setPhase("done");
      haptic("success");
      onDataCleared();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Could not reach the server."
      );
      setPhase("error");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings and info"
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0B1F3A]/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && phase !== "working") onClose();
      }}
    >
      <div className="animate-sheet-up flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-2 border-b-0 border-[#0B1F3A] bg-[#F4F7FB] shadow-2xl sm:max-w-md sm:rounded-3xl sm:border-b-2">
        <div className="h-[4px] w-full patriotic-stripe shrink-0" />

        <div className="flex items-center justify-between gap-3 bg-white px-5 py-3.5 border-b-2 border-[#DCE4F0] shrink-0">
          <div className="min-w-0">
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#2563EB]">
              <span className="text-[#E11D48]">★</span> Senseocracy
            </div>
            <h2 className="font-display text-[20px] font-extrabold leading-tight text-[#0B1F3A]">
              Settings &amp; Info
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={phase === "working"}
            aria-label="Close settings"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4F7FB] text-[#475B78] hover:bg-[#0B1F3A] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          {/* Honest AI + non-partisan notice */}
          <div className="rounded-2xl bg-white border-2 border-[#DCE4F0] px-4 py-3.5">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Non-partisan
              </span>
              <span className="rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                No account
              </span>
              <span className="rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#BE123C]">
                No ad tracking
              </span>
            </div>
            <p className="mt-2.5 text-[13px] font-medium leading-relaxed text-[#475B78]">
              <strong className="font-bold text-[#0B1F3A]">AI chats are simulations</strong> built
              from public records. They are not the real candidate, are not endorsed by them, and
              can be wrong. Tap <strong className="font-bold text-[#0B1F3A]">Report</strong> under
              any AI reply to flag it for review.
            </p>
          </div>

          {/* Legal & support links */}
          <nav
            aria-label="Legal and support"
            className="overflow-hidden rounded-2xl bg-white border-2 border-[#DCE4F0] divide-y divide-[#E8EEF6]"
          >
            {LINKS.map(({ path, label, hint, Icon }) => (
              <a
                key={path}
                href={publicUrl(path)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F8FAFC] active:bg-[#EEF3FA]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-bold text-[#0B1F3A]">{label}</span>
                  <span className="block truncate text-[11px] font-medium text-[#6C7F99]">
                    {hint}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#8295B0]" />
              </a>
            ))}
            <a
              href={`mailto:${SUPPORT_EMAIL}?subject=Senseocracy%20Support`}
              className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F8FAFC] active:bg-[#EEF3FA]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB]">
                <Mail className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold text-[#0B1F3A]">Email Support</span>
                <span className="block truncate font-mono-num text-[11px] font-medium text-[#6C7F99]">
                  {SUPPORT_EMAIL}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#8295B0]" />
            </a>
          </nav>

          {/* Your data + 1-tap deletion */}
          <section
            aria-label="Your data"
            className="rounded-2xl bg-white border-2 border-[#DCE4F0] px-4 py-4"
          >
            <div className="font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#475B78]">
              Your Data
            </div>
            <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-[#475B78]">
              This device holds an anonymous session ID and your ballot picks. Our server keeps
              those picks and your completed briefs under that session only.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-[#F4F7FB] border border-[#DCE4F0] px-3 py-2">
                <div className="font-mono-num text-[9px] font-bold uppercase text-[#6C7F99]">
                  Seats decided here
                </div>
                <div className="font-mono-num text-[16px] font-extrabold text-[#0B1F3A]">
                  {phase === "done" ? 0 : localPickCount}
                </div>
              </div>
              <div className="rounded-xl bg-[#F4F7FB] border border-[#DCE4F0] px-3 py-2">
                <div className="font-mono-num text-[9px] font-bold uppercase text-[#6C7F99]">
                  Items stored on device
                </div>
                <div className="font-mono-num text-[16px] font-extrabold text-[#0B1F3A]">
                  {phase === "done" ? 0 : storedItems}
                </div>
              </div>
            </div>

            {phase === "done" ? (
              <div
                role="status"
                className="mt-3 flex items-start gap-2.5 rounded-xl bg-[#EFF6FF] border-2 border-[#BFDBFE] px-3.5 py-3"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
                <div className="text-[13px] font-semibold leading-snug text-[#0B1F3A]">
                  All cleared. Removed {result?.draftPicks ?? 0} draft{" "}
                  {result?.draftPicks === 1 ? "pick" : "picks"} and{" "}
                  {result?.briefCompletions ?? 0} brief{" "}
                  {result?.briefCompletions === 1 ? "completion" : "completions"} from our server,
                  and wiped this device. You&apos;re on a fresh anonymous session.
                </div>
              </div>
            ) : phase === "confirm" || phase === "working" ? (
              <div className="mt-3 rounded-xl bg-[#FFF1F2] border-2 border-[#FECDD3] px-3.5 py-3">
                <p className="text-[13px] font-bold leading-snug text-[#881337]">
                  Erase your ballot picks, brief progress, and session from this device and our
                  server? This can&apos;t be undone.
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={phase === "working"}
                    onClick={() => setPhase("idle")}
                    className="btn-arcade-white rounded-xl py-2.5 text-[13px] font-extrabold cursor-pointer disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={phase === "working"}
                    onClick={() => void handleClear()}
                    className="btn-arcade-red inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-extrabold cursor-pointer disabled:opacity-70"
                  >
                    {phase === "working" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Erasing…
                      </>
                    ) : (
                      "Erase Everything"
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {phase === "error" && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3 py-2 text-[12px] font-bold leading-snug text-[#BE123C]"
                  >
                    Nothing was erased: {error} Check your connection and try again, or email{" "}
                    {SUPPORT_EMAIL}.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    haptic("warning");
                    setPhase("confirm");
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#FECDD3] bg-[#FFF1F2] py-3 text-[14px] font-extrabold text-[#BE123C] transition hover:border-[#E11D48] hover:bg-[#FFE4E6] active:scale-[0.99] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear My Local &amp; Session Data
                </button>
              </>
            )}

            <p className="mt-2.5 text-[11px] font-medium leading-relaxed text-[#6C7F99]">
              Verified pledges and published ballot links are not tied to this session. To remove
              one, email{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20data`}
                className="font-bold text-[#1D4ED8] underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </section>

          <p className="px-1 text-center font-mono-num text-[10px] font-medium leading-relaxed text-[#8295B0]">
            Public records: FEC · U.S. Census Bureau · 119th Congress · OpenStates · NGA.
            <br />
            Not affiliated with any candidate, campaign, party, or government agency.
          </p>
        </div>
      </div>
    </div>
  );
}
