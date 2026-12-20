import {
  ArrowRight,
  BookOpenCheck,
  Database,
  FileCheck2,
  Scale,
  ShieldCheck,
} from "lucide-react";
import type { HealthStats } from "../../shared/types";
import { formatNum, formatUsdCompact } from "../lib/api";

interface MechanismViewProps {
  health: HealthStats | null;
  onStartPowerMap: () => void;
}

export function MechanismView({ health, onStartPowerMap }: MechanismViewProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-8">
      <div>
        <div className="font-mono-num text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
          THE SENSEOCRACY ARCHITECTURE
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
          Change the Game Politicians Have to Play to Win
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-300">
          Right now, a candidate must raise $500,000 from entrenched donors to buy TV ads and mailers
          just to reach 2,000 swing voters. The District Contract flips that equation: it hands
          candidates those exact verified swing voters for $0 — and the only currency accepted is a
          public, auditable commitment to 3 concrete deliverables.
        </p>
      </div>

      {/* 5-Step End-to-End Loop */}
      <div className="space-y-3">
        {[
          {
            n: "01",
            title: "3-Second Power Map (Every Layer of Government)",
            body: "Enter your street once. Live U.S. Census geocoding instantly resolves every office governing your block — School Board, City, County, State House, State Senate, Governor, U.S. House, U.S. Senate, and President — anchored to the last official Margin of Victory.",
            icon: ShieldCheck,
          },
          {
            n: "02",
            title: "Education as the Unlock Key (60-Second Tradeoff Brief)",
            body: "Blind one-click outrage just recreates Twitter. Before locking your leverage onto any demand, you clear three crisp cards: Empirical Baseline (real school budget / Treasury data), Honest Steelman Tradeoff, and a 1-question Jurisdiction Check.",
            icon: BookOpenCheck,
          },
          {
            n: "03",
            title: "The Margin-of-Victory Threshold Bar",
            body: "You never need 51% of the population to change policy — you need a verified constituent bloc larger than the last winning spread. At 85%, a district hits Tipping Point status; at 100%, every candidate receives the formal District Contract.",
            icon: Scale,
          },
          {
            n: "04",
            title: "The Binary Candidate Ledger",
            body: "No partisan grades or vague scores. Every candidate faces a public binary ledger next to the 3 consensus demands: Publicly Committed (with a published 90-day action plan) vs. No Commitment.",
            icon: FileCheck2,
          },
          {
            n: "05",
            title: "90-Day Primary-Source Accountability Receipts",
            body: "After election day, the contract becomes a 3-line scoreboard (In Progress / Delivered / Broken) tied to actual Clerk.House.gov roll-call votes, bills, and public CSV checkbooks. Break the contract, and the verified bloc is already organized for the next primary.",
            icon: Database,
          },
        ].map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.n}
              className="flex gap-4 rounded-xl border border-slate-800 bg-[#0E131B] p-5"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-[#080B10] font-mono-num text-xs font-bold text-emerald-400">
                {step.n}
              </div>
              <div>
                <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
                  <Icon className="h-4 w-4 text-emerald-400" />
                  {step.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{step.body}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Public Data Transparency Ledger */}
      <div className="rounded-xl border border-slate-800 bg-[#0E131B] p-6">
        <div className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-sky-400">
          DATA INTEGRITY &amp; ZERO-FAKE-DATA STANDARD
        </div>
        <h3 className="mt-1 font-display text-lg font-bold text-white">
          Verified Official Sources Loaded in Production D1
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs text-slate-300">
          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
            <div className="font-mono-num text-emerald-300 font-semibold">
              {formatNum(health?.totalContests)} Official Election Contests
            </div>
            <p className="mt-1 text-slate-400">
              FEC Certified Federal Election Results (2020–2024) + Official State Canvass Results
              (Nov 2026 across 27 states including State Legislature &amp; Local races).
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
            <div className="font-mono-num text-sky-300 font-semibold">
              {formatNum(health?.totalSchoolDistricts)} School District Budgets
            </div>
            <p className="mt-1 text-slate-400">
              U.S. Census Bureau Annual Survey of School System Finances (F-33 / NCES FY2024)
              joined directly by Census Geocoder LEA ID.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
            <div className="font-mono-num text-amber-300 font-semibold">
              {formatNum(health?.totalLegislators)} State Legislators &amp; 119th Congress Votes
            </div>
            <p className="mt-1 text-slate-400">
              All 50 states&apos; sitting legislators, 56 governors/executives, 4,464 FEC 2026
              candidates, and live Clerk.House.gov / Senate.gov roll-call records.
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3.5">
            <div className="font-mono-num text-purple-300 font-semibold">
              FY{health?.treasury?.fiscal_year ?? 2026} U.S. Treasury Fiscal Baseline
            </div>
            <p className="mt-1 text-slate-400">
              Outlays {formatUsdCompact(health?.treasury?.fy_summary.outlays_usd)} · Receipts{" "}
              {formatUsdCompact(health?.treasury?.fy_summary.receipts_usd)} · Public Debt{" "}
              {formatUsdCompact(health?.treasury?.debt.total_public_debt_usd)}.
            </p>
          </div>
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Every pledge count, candidate commitment, accountability receipt, and lit Census Tract starts
          strictly at 0 and changes only via persisted real user actions. Contact details are SHA-256
          hashed for deduplication and never exposed publicly.
        </p>

        <div className="mt-5">
          <button
            type="button"
            onClick={onStartPowerMap}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 font-display text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Map Your Street Now
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
