import { ArrowRight } from "lucide-react";
import type { HealthStats } from "../../shared/types";
import { formatNum, formatUsdCompact } from "../lib/api";

interface MechanismViewProps {
  health: HealthStats | null;
  onStartPowerMap: () => void;
}

export function MechanismView({ health, onStartPowerMap }: MechanismViewProps) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
      <div className="civic-rule-top pt-6">
        <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#163766]">
          <span className="text-[#B91C1C]">★</span> The Premise · Senseocracy
        </div>
        <h1 className="mt-3 font-editorial text-[2.3rem] font-normal leading-[1.1] tracking-[-0.025em] text-[#0B1F3A] sm:text-[3rem]">
          You are drafting the leadership of the most powerful organization on Earth.
        </h1>
        <p className="mt-5 text-[17px] leading-[1.7] text-[#35465E]">
          In 1790, each U.S. Representative served roughly 33,000 people. Today it is roughly
          765,000 — hundreds of times past Dunbar&apos;s human trust limit. In the gap between real
          neighbors and massive districts, paid astroturf, Super PAC ad buys, and botnets took over.
        </p>
        <p className="mt-4 text-[17px] leading-[1.7] text-[#35465E]">
          Senseocracy flips the game back to merit and local trust: treat every election like a
          serious draft board where <strong>the work is the marketing</strong>, organize the exact
          swing-vote margin that decides each seat, and make sharing your ballot roster with real
          friends effortless.
        </p>
      </div>

      <div className="mt-12 divide-y divide-[#D5DDE7] border-y-2 border-[#0B1F3A]">
        {[
          {
            num: "I.",
            title: "Scout every seat over your street with real stats.",
            body: "Enter your street address once to inspect every office governing your home — School Board, City, County, State House, State Senate, Governor, and Congress — alongside certified winning margins, FEC fundraising, outside PAC ad spend, and 119th Congress attendance.",
          },
          {
            num: "II.",
            title: "Reward candidates doing the work before Election Day.",
            body: "Ask two questions: what bills will they pass or veto, and are they doing the work now? Track primary-source proof of work — drafted bills, meetings with sitting officials, budget audits, and a public commitment to host a weekly open town hall.",
          },
          {
            num: "III.",
            title: "Organize the swing margin — locally first.",
            body: "At city, school board, and state legislative levels, a few hundred to a few thousand verified neighbors decide the entire election. Clear a 60-second brief (facts, strongest objection, jurisdiction check) and add your verified vote to the swing bloc.",
          },
          {
            num: "IV.",
            title: "Hold out or draft your lineup — and share it with friends.",
            body: "When Election Day approaches and friends ask 'who are you voting for?', send one clean, bot-free Ballot Roster link & card built on real stats — restoring Dunbar-scale human trust over algorithmic noise.",
          },
        ].map((step, i) => (
          <div key={step.num} className="grid gap-3 py-6 sm:grid-cols-12">
            <div
              className={`sm:col-span-2 font-editorial text-[26px] italic ${
                i % 2 === 0 ? "text-[#B91C1C]" : "text-[#163766]"
              }`}
            >
              {step.num}
            </div>
            <div className="sm:col-span-10">
              <h2 className="font-editorial text-[21px] font-medium text-[#0B1F3A]">
                {step.title}
              </h2>
              <p className="mt-2 text-[15px] leading-[1.68] text-[#35465E]">{step.body}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Colophon / Public Data Transparency */}
      <div className="mt-12 civic-rule-sheet border border-[#D5DDE7] bg-white p-6 sm:p-8">
        <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
          Colophon &amp; Public Data Sources
        </div>
        <h3 className="mt-1.5 font-editorial text-[22px] font-medium text-[#0B1F3A]">
          Zero synthetic scores — strictly certified public records
        </h3>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 text-[13px] leading-relaxed text-[#465872]">
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              {formatNum(health?.totalContests)} Election Contests
            </div>
            <p className="mt-1">
              FEC certified federal results (2020–2024) + November 2026 official state canvass
              returns across 27 states.
            </p>
          </div>
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              FEC 2026 Fundraising &amp; 43,648 Super PAC Ad Filings
            </div>
            <p className="mt-1">
              Official FEC candidate receipts, individual-donor share, and outside independent
              expenditure support/oppose totals.
            </p>
          </div>
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              {formatNum(health?.totalSchoolDistricts)} School Budgets &amp; 119th Congress Votes
            </div>
            <p className="mt-1">
              Census F-33 / NCES FY2024 school budgets + all 1,682 official 119th Congress roll
              calls and exact member participation rates.
            </p>
          </div>
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              FY{health?.treasury?.fiscal_year ?? 2026} U.S. Treasury Baseline
            </div>
            <p className="mt-1">
              Outlays {formatUsdCompact(health?.treasury?.fy_summary.outlays_usd)}, receipts{" "}
              {formatUsdCompact(health?.treasury?.fy_summary.receipts_usd)}, and total debt{" "}
              {formatUsdCompact(health?.treasury?.debt.total_public_debt_usd)}.
            </p>
          </div>
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={onStartPowerMap}
            className="inline-flex items-center gap-2 bg-[#0B1F3A] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#163766] cursor-pointer"
          >
            Open Your Draft Board
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
