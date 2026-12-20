import { useState } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  Crosshair,
  FileCheck2,
  Layers,
  Loader2,
  MapPin,
  Scale,
} from "lucide-react";
import type { HealthStats } from "../../shared/types";
import { formatNum } from "../lib/api";

interface AddressHeroProps {
  onLookup: (address: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  health: HealthStats | null;
  onOpenRadar: () => void;
}

const SAMPLE_ADDRESSES = [
  { label: "Seattle, WA", address: "410 Terry Ave N, Seattle, WA 98109" },
  { label: "Denver, CO", address: "1437 Bannock St, Denver, CO 80202" },
  { label: "Arlington, VA", address: "2100 Clarendon Blvd, Arlington, VA 22201" },
  { label: "Los Angeles, CA", address: "200 N Spring St, Los Angeles, CA 90012" },
  { label: "Miami, FL", address: "3500 Pan American Dr, Miami, FL 33133" },
  { label: "Raleigh, NC", address: "222 W Hargett St, Raleigh, NC 27601" },
];

export function AddressHero({
  onLookup,
  loading,
  error,
  health,
  onOpenRadar,
}: AddressHeroProps) {
  const [input, setInput] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    await onLookup(input.trim());
  }

  return (
    <div className="tactical-grid min-h-[calc(100vh-92px)]">
      {/* Main Hero */}
      <section className="mx-auto max-w-5xl px-4 pt-14 pb-12 sm:pt-20 sm:pb-16">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono-num text-[11px] font-medium tracking-wider text-emerald-300">
          <Crosshair className="h-3.5 w-3.5" />
          3-SECOND POWER MAP · LOCAL, STATE &amp; NATIONAL
        </div>

        <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
          See who holds power over your street —{" "}
          <span className="text-emerald-400">and how few votes it takes to replace them.</span>
        </h1>

        <p className="mt-5 max-w-3xl text-base leading-relaxed text-slate-300 sm:text-lg">
          Politicians ignore tweets, petitions, and town halls because none of them threaten their
          seat. They respond to one force: a{" "}
          <strong className="font-semibold text-white">verified bloc of constituents larger than their last Margin of Victory</strong>{" "}
          bound to a 3-bullet public contract.
        </p>

        {/* Zero-Friction Single Input */}
        <form onSubmit={handleSubmit} className="mt-8">
          <div className="rounded-xl border border-slate-700/80 bg-[#0E131B] p-2 shadow-2xl shadow-black/50 focus-within:border-emerald-500/70 transition">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Enter any U.S. street address (e.g., 410 Terry Ave N, Seattle, WA 98109)"
                  aria-label="U.S. street address"
                  autoComplete="street-address"
                  className="w-full rounded-lg bg-[#080B10] py-3.5 pl-11 pr-4 text-sm text-white placeholder-slate-500 outline-none border border-slate-800 focus:border-emerald-500/50 sm:text-base"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-6 py-3.5 font-display text-sm font-semibold tracking-wide text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40 cursor-pointer shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Geocoding Street...
                  </>
                ) : (
                  <>
                    Map My Power Stack
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-sm text-red-200"
            >
              {error}
            </div>
          )}

          {/* Zero-friction real Census address lookups */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono-num uppercase tracking-wider text-slate-500">
              Live Census Lookups:
            </span>
            {SAMPLE_ADDRESSES.map((s) => (
              <button
                key={s.label}
                type="button"
                disabled={loading}
                onClick={() => {
                  setInput(s.address);
                  void onLookup(s.address);
                }}
                className="rounded border border-slate-800 bg-[#0E131B] px-2.5 py-1 font-mono-num text-[11px] text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300 cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Zero login required to inspect your full power stack, margins, and 60-second Tradeoff Briefs.
            Verification only triggers when you choose to lock your leverage. Powered live by the U.S.
            Census Bureau Geocoder &amp; certified public election results.
          </p>
        </form>

        {/* Live Nested Leverage Stack Tiers */}
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-800 border-l-2 border-l-emerald-500 bg-[#0E131B]/95 p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[11px] font-semibold tracking-wider text-emerald-400">
                TIER 1 · LOCAL
              </span>
              <span className="font-mono-num text-xs text-slate-400">200 – 2,500 votes</span>
            </div>
            <h2 className="mt-2 font-display text-lg font-semibold text-white">
              Proof of Concept
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              School Board, City Council, Mayor, and County Commissions. One organized neighborhood can
              cross 100% of the winning margin in a single month — proving the mechanism works in real
              life.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 border-l-2 border-l-sky-500 bg-[#0E131B]/95 p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[11px] font-semibold tracking-wider text-sky-400">
                TIER 2 · STATE
              </span>
              <span className="font-mono-num text-xs text-slate-400">2,000 – 25,000 votes</span>
            </div>
            <h2 className="mt-2 font-display text-lg font-semibold text-white">
              The Policy Engine
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              State House, State Senate, and Governor. Where healthcare billing, housing zoning,
              occupational licensing, electricity rates, and school funding laws actually live.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 border-l-2 border-l-amber-500 bg-[#0E131B]/95 p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[11px] font-semibold tracking-wider text-amber-400">
                TIER 3 · NATIONAL
              </span>
              <span className="font-mono-num text-xs text-slate-400">15,000 – 150,000+ votes</span>
            </div>
            <h2 className="mt-2 font-display text-lg font-semibold text-white">
              The Voting Wall
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              U.S. House, U.S. Senate, and Presidential state margins. Stacks verified local and state
              blocs into an undeniable district-by-district federal mandate audited against live Congress
              roll-call votes.
            </p>
          </div>
        </div>

        {/* 4 Core Mechanics Bar */}
        <div className="mt-8 rounded-xl border border-slate-800/90 bg-[#0E131B]/80 p-5">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex gap-3">
              <Layers className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  1. Margin-of-Victory Math
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  You don&apos;t need 51% of the district — only more verified constituents than the last
                  election&apos;s winning spread.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <BookOpenCheck className="h-5 w-5 shrink-0 text-sky-400 mt-0.5" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  2. Proof of Understanding
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Zero blind outrage clicks. Every constituent clears a 60-second Baseline + Steelman
                  Tradeoff + Jurisdiction Check before pledging.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Scale className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  3. Binary Candidate Trap
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  No partisan grades. Candidates either publicly commit to the 3 deliverables + 90-day
                  action plan, or show &ldquo;No Commitment.&rdquo;
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <FileCheck2 className="h-5 w-5 shrink-0 text-purple-400 mt-0.5" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  4. 90-Day Audit Receipts
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Post-election scoreboard backed by primary-source roll-call votes, bills, and CSV
                  budgets — ready for the next primary.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-400">
            <div className="font-mono-num">
              INDEXED LIVE:{" "}
              <strong className="text-white">{formatNum(health?.totalContests)}</strong> certified
              contests ·{" "}
              <strong className="text-white">{formatNum(health?.totalLegislators)}</strong> state
              legislators ·{" "}
              <strong className="text-white">{formatNum(health?.totalSchoolDistricts)}</strong> school
              district budgets
            </div>
            <button
              type="button"
              onClick={onOpenRadar}
              className="inline-flex items-center gap-1.5 font-mono-num text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              Inspect Tightest U.S. Margins on Leverage Radar
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
