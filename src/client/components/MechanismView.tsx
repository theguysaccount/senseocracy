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
          Politicians play whatever game actually wins their seat.
        </h1>
        <p className="mt-5 text-[17px] leading-[1.7] text-[#35465E]">
          Right now, running for office means raising half a million dollars from entrenched
          interests just to buy television ads and mailers targeting two thousand swing voters.
          Slogans win because voters have never organized a simpler, cheaper way for an honest
          candidate to earn those exact votes.
        </p>
        <p className="mt-4 text-[17px] leading-[1.7] text-[#35465E]">
          Senseocracy changes the currency of winning. It gathers a verified bloc of neighbors
          larger than the last election&apos;s winning margin — and hands those votes to any
          candidate willing to publicly sign three concrete, auditable deliverables.
        </p>
      </div>

      {/* Five Editorial Chapters */}
      <div className="mt-12 divide-y divide-[#D5DDE7] border-y-2 border-[#0B1F3A]">
        {[
          {
            num: "I.",
            title: "Start with your street, not a party.",
            body: "Enter your address once. Official U.S. Census layers resolve every elected office over your home — School Board, City, County, State House, State Senate, Governor, Congress, and President — alongside the exact margin of victory from the last election.",
          },
          {
            num: "II.",
            title: "Make understanding the price of entry.",
            body: "One-click outrage petitions carry zero weight with lawmakers. Before adding your vote to any article, you complete a 60-second brief: the real budget baseline, the strongest honest objection, and a one-question check confirming which office actually holds legal authority.",
          },
          {
            num: "III.",
            title: "Target the margin, not 51%.",
            body: "You don't need half the city to move policy. You need more verified neighbors than the margin that decided the last election — often a few hundred votes locally or a few thousand in state legislative races.",
          },
          {
            num: "IV.",
            title: "Force a clean public Yes or No.",
            body: "Once a district reaches its margin threshold, every candidate on the ballot is invited to sign the three-article contract with a public 90-day action plan. No arbitrary partisan grades — only Signed or Has Not Signed.",
          },
          {
            num: "V.",
            title: "Keep the receipts for 90 days — and the next primary.",
            body: "After election day, the contract becomes a three-line public scoreboard (In Progress, Delivered, or Broken) anchored to actual bills, roll-call votes, and budget files. Break the contract, and the verified neighborhood bloc is already built for the next race.",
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
          Built strictly on certified public records
        </h3>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 text-[13px] leading-relaxed text-[#465872]">
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              {formatNum(health?.totalContests)} Election Contests
            </div>
            <p className="mt-1">
              FEC certified federal results (2020–2024) combined with November 2026 official state
              canvass returns across 27 states.
            </p>
          </div>
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              {formatNum(health?.totalSchoolDistricts)} School System Budgets
            </div>
            <p className="mt-1">
              U.S. Census Bureau F-33 / NCES FY2024 district revenue, enrollment, and per-pupil
              expenditure joined live by Census LEA ID.
            </p>
          </div>
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              {formatNum(health?.totalLegislators)} State Legislators &amp; 119th Congress Votes
            </div>
            <p className="mt-1">
              Sitting state lawmakers across all 50 states, 56 governors/executives, filed 2026 FEC
              candidates, and Clerk.House.gov / Senate.gov roll calls.
            </p>
          </div>
          <div>
            <div className="font-mono-num text-[12px] font-semibold text-[#0B1F3A]">
              FY{health?.treasury?.fiscal_year ?? 2026} U.S. Treasury Snapshot
            </div>
            <p className="mt-1">
              Federal outlays {formatUsdCompact(health?.treasury?.fy_summary.outlays_usd)}, receipts{" "}
              {formatUsdCompact(health?.treasury?.fy_summary.receipts_usd)}, and total public debt{" "}
              {formatUsdCompact(health?.treasury?.debt.total_public_debt_usd)}.
            </p>
          </div>
        </div>
        <p className="mt-5 border-t border-[#E5EBF2] pt-4 text-[12px] text-[#6C7D96]">
          Every pledge count, candidate signature, receipt, and lit census tract begins at zero and
          updates strictly from real verified actions. Contact details are SHA-256 hashed for
          deduplication and never published.
        </p>

        <div className="mt-6">
          <button
            type="button"
            onClick={onStartPowerMap}
            className="inline-flex items-center gap-2 bg-[#0B1F3A] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#163766] cursor-pointer"
          >
            Look Up Your Street
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
