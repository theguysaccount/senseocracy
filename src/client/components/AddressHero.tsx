import { useEffect, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import type { HealthStats, RadarRow, ScoutingSpecimen } from "../../shared/types";
import {
  fetchRadar,
  fetchSpecimen,
  formatNum,
  formatUsdCompact,
  OFFICE_TYPE_LABEL,
} from "../lib/api";

interface AddressHeroProps {
  onLookup: (address: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  health: HealthStats | null;
  onOpenRadar: () => void;
}

const SAMPLE_STREETS = [
  { label: "Seattle", address: "410 Terry Ave N, Seattle, WA 98109" },
  { label: "Denver", address: "1437 Bannock St, Denver, CO 80202" },
  { label: "Arlington", address: "2100 Clarendon Blvd, Arlington, VA 22201" },
  { label: "Los Angeles", address: "200 N Spring St, Los Angeles, CA 90012" },
  { label: "Miami", address: "3500 Pan American Dr, Miami, FL 33133" },
  { label: "Raleigh", address: "222 W Hargett St, Raleigh, NC 27601" },
];

export function AddressHero({
  onLookup,
  loading,
  error,
  health,
  onOpenRadar,
}: AddressHeroProps) {
  const [input, setInput] = useState("");
  const [tightRaces, setTightRaces] = useState<RadarRow[]>([]);
  const [specimen, setSpecimen] = useState<ScoutingSpecimen | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchRadar({ sort: "tightest", limit: 5 }).catch(() => ({ rows: [] as RadarRow[] })),
      fetchSpecimen().catch(() => ({ specimen: null as ScoutingSpecimen | null })),
    ]).then(([radarRes, specRes]) => {
      if (!active) return;
      setTightRaces(radarRes.rows);
      setSpecimen(specRes.specimen);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    await onLookup(input.trim());
  }

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      {/* ACT I: Draft Your Government Front Page */}
      <section className="grid gap-12 pt-12 pb-16 lg:grid-cols-12 lg:items-start lg:gap-14 lg:pt-16 lg:pb-20">
        {/* Left Column: Instant Human Thesis + Street Input */}
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#465872]">
            <span className="text-[#B91C1C]">★</span>
            <span>Local · State · Federal Candidate Scouting &amp; Ballot Draft</span>
          </div>

          <h1 className="mt-5 font-editorial text-[2.45rem] font-normal leading-[1.06] tracking-[-0.03em] text-[#0B1F3A] sm:text-[3.1rem] lg:text-[3.45rem]">
            Draft the leaders of your government.
            <br />
            Make <em className="italic text-[#B91C1C]">the work</em> win the race.
          </h1>

          <p className="mt-6 max-w-xl text-[16px] leading-[1.65] text-[#35465E] sm:text-[17px]">
            You are picking the leadership team of the most powerful organization on Earth. Enter
            your street to scout every candidate running over your home with real stats — money
            raised, outside PAC ad spend, voting record, weekly town halls, and proof they&apos;re
            doing the work <em>now</em> — then share your roster when friends ask who you&apos;re
            voting for.
          </p>

          {/* Single Commanding Address Input */}
          <form onSubmit={handleSubmit} className="mt-8 max-w-xl">
            <label
              htmlFor="street-address-input"
              className="block font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#465872]"
            >
              Pull your street&apos;s live draft board
            </label>
            <div className="mt-2 flex flex-col border-[1.5px] border-[#0B1F3A] bg-white shadow-[0_2px_10px_rgba(11,31,58,0.06)] sm:flex-row">
              <input
                id="street-address-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="410 Terry Ave N, Seattle, WA 98109"
                aria-label="U.S. street address"
                autoComplete="street-address"
                className="flex-1 bg-transparent px-4 py-3.5 text-[15px] text-[#0B1F3A] placeholder-[#8293AB] outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 border-t border-[#0B1F3A] bg-[#0B1F3A] px-6 py-3.5 text-[14px] font-medium text-white transition hover:bg-[#163766] disabled:opacity-60 cursor-pointer sm:border-t-0 sm:border-l shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading Board…
                  </>
                ) : (
                  <>
                    Open My Draft Board
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            {error && (
              <p role="alert" className="mt-3 text-[13px] text-[#B91C1C]">
                {error}
              </p>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#465872]">
              <span>Inspect a live street:</span>
              {SAMPLE_STREETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setInput(s.address);
                    void onLookup(s.address);
                  }}
                  className="underline decoration-[#B8C7DC] underline-offset-4 transition hover:text-[#B91C1C] hover:decoration-[#B91C1C] cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-[#6C7D96]">
              No login required to scout candidates, compare real FEC &amp; voting stats, or build
              your ballot roster. Zero synthetic scores — every figure comes from certified records.
            </p>
          </form>
        </div>

        {/* Right Column: REAL LIVE 2026 CANDIDATE SCOUTING CARD SPECIMEN */}
        <div className="lg:col-span-5 lg:pt-2">
          <div className="civic-rule-sheet border border-[#D5DDE7] bg-white p-6 sm:p-7 shadow-[0_6px_24px_rgba(11,31,58,0.06)]">
            <div className="flex items-center justify-between border-b border-[#E5EBF2] pb-3 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#465872]">
              <span>Live Candidate Scouting Card</span>
              <span className="text-[#0B1F3A] font-medium">
                {specimen ? `${specimen.electionYear} Official FEC` : "Official Record"}
              </span>
            </div>

            <div className="mt-4">
              <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#163766]">
                {specimen ? specimen.jurisdictionName : "U.S. House Seat"}
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <h2 className="font-editorial text-[24px] font-medium leading-tight text-[#0B1F3A]">
                  {specimen ? specimen.winnerName : "Scout Every Seat"}
                </h2>
                {specimen?.winnerParty && (
                  <span className="font-mono-num text-[11px] text-[#6C7D96]">
                    {specimen.winnerParty}
                  </span>
                )}
              </div>
              {specimen?.runnerUpName && (
                <p className="mt-1 text-[12px] text-[#6C7D96]">
                  Defeated {specimen.runnerUpName} by{" "}
                  <strong className="font-mono-num text-[#B91C1C]">
                    {formatNum(specimen.marginVotes)} votes
                  </strong>
                </p>
              )}
            </div>

            {/* Real Baseball-Card Stat Grid (FEC Money + PAC Ads + Floor Record) */}
            <div className="mt-5 grid grid-cols-2 gap-px bg-[#E5EBF2] border border-[#E5EBF2]">
              <div className="bg-[#FAF9F6] p-3.5">
                <div className="font-mono-num text-[9px] uppercase tracking-[0.12em] text-[#6C7D96]">
                  Campaign Raised (FEC)
                </div>
                <div className="mt-1 font-mono-num text-[19px] font-semibold text-[#0B1F3A]">
                  {specimen ? formatUsdCompact(specimen.totalReceipts) : "—"}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] text-[#465872]">
                  {specimen?.individualSharePct != null
                    ? `${specimen.individualSharePct}% from individuals`
                    : "FEC filing"}
                </div>
              </div>

              <div className="bg-[#FAF9F6] p-3.5">
                <div className="font-mono-num text-[9px] uppercase tracking-[0.12em] text-[#6C7D96]">
                  Outside PAC Ad Spend
                </div>
                <div className="mt-1 font-mono-num text-[19px] font-semibold text-[#B91C1C]">
                  {specimen ? formatUsdCompact(specimen.pacTotalSpend) : "—"}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] text-[#465872]">
                  Independent expenditures
                </div>
              </div>

              <div className="bg-[#FAF9F6] p-3.5">
                <div className="font-mono-num text-[9px] uppercase tracking-[0.12em] text-[#6C7D96]">
                  119th Congress Votes
                </div>
                <div className="mt-1 font-mono-num text-[19px] font-semibold text-[#0B1F3A]">
                  {specimen?.attendancePct != null ? `${specimen.attendancePct}%` : "Recorded"}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] text-[#465872]">
                  {specimen?.votesCast != null
                    ? `${formatNum(specimen.votesCast)} / ${formatNum(specimen.totalVotesRecorded)} cast`
                    : "Official roll calls"}
                </div>
              </div>

              <div className="bg-[#FAF9F6] p-3.5">
                <div className="font-mono-num text-[9px] uppercase tracking-[0.12em] text-[#6C7D96]">
                  Swing Margin to Decide
                </div>
                <div className="mt-1 font-mono-num text-[19px] font-semibold text-[#B91C1C]">
                  {specimen ? formatNum(specimen.marginVotes) : "—"}
                </div>
                <div className="mt-0.5 font-mono-num text-[10px] text-[#465872]">
                  {specimen ? `${formatNum(specimen.verifiedBlocCount)} pledged` : "votes"}
                </div>
              </div>
            </div>

            {/* Proof of Work & Weekly Town Hall Check */}
            <div className="mt-4 space-y-2 border-t border-[#E5EBF2] pt-4 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-[#465872]">Weekly open town hall pledge</span>
                <span
                  className={`font-mono-num font-medium ${
                    specimen?.weeklyTownHallPledged ? "text-[#1D4ED8]" : "text-[#B91C1C]"
                  }`}
                >
                  {specimen?.weeklyTownHallPledged ? "✓ Committed" : "No commitment"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#465872]">Doing the work now (verified proof)</span>
                <span className="font-mono-num font-medium text-[#0B1F3A]">
                  {specimen ? `${specimen.workLogCount} logged` : "0 logged"}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-[#E5EBF2] pt-4 text-[12px]">
              <span className="text-[#6C7D96]">Scout your own street&apos;s seats</span>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  const sample = SAMPLE_STREETS[0];
                  setInput(sample.address);
                  void onLookup(sample.address);
                }}
                className="font-medium text-[#0B1F3A] underline decoration-[#0B1F3A] underline-offset-4 hover:text-[#B91C1C] hover:decoration-[#B91C1C] cursor-pointer"
              >
                Open Seattle draft board →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Why Trust Broke & How Drafting Fixes It (Real Census Ratio + Work as Marketing + Friend Roster) */}
      <section className="civic-rule-top py-14">
        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          <div>
            <div className="font-mono-num text-[13px] font-semibold tracking-tight text-[#B91C1C]">
              33,000 → 765,000
            </div>
            <h2 className="mt-2.5 font-editorial text-[21px] font-medium text-[#0B1F3A]">
              Rebuild local trust past Dunbar&apos;s limit.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#465872]">
              In 1790 each U.S. Representative served ~33,000 people; today it&apos;s ~765,000 —
              drowned in botnets and paid ads. Senseocracy brings real stats and local neighbor
              trust back to every seat from City Council up.
            </p>
          </div>

          <div>
            <div className="font-mono-num text-[13px] font-semibold tracking-tight text-[#163766]">
              THE WORK IS THE MARKETING
            </div>
            <h2 className="mt-2.5 font-editorial text-[21px] font-medium text-[#0B1F3A]">
              Reward candidates doing the work now.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#465872]">
              Don&apos;t elect slogans. Track what bills a candidate plans to pass or veto, whether
              they host an open weekly town hall, and verifiable work they&apos;re already shipping
              before Election Day.
            </p>
          </div>

          <div>
            <div className="font-mono-num text-[13px] font-semibold tracking-tight text-[#B91C1C]">
              &ldquo;WHO ARE YOU VOTING FOR?&rdquo;
            </div>
            <h2 className="mt-2.5 font-editorial text-[21px] font-medium text-[#0B1F3A]">
              Share one clean ballot roster with friends.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#465872]">
              Draft your full Local, State, and Federal lineup — or hold out until someone earns
              your block&apos;s swing margin — then text one bot-free roster card to your real
              circle.
            </p>
          </div>
        </div>
      </section>

      {/* Closest Real Races Quotation Table */}
      {tightRaces.length > 0 && (
        <section className="border-t border-[#D5DDE7] py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#163766]">
                Why Your Local Swing Bloc Decides the Future
              </div>
              <h2 className="mt-1.5 font-editorial text-[28px] font-medium text-[#0B1F3A]">
                The closest certified margins on record
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenRadar}
              className="text-[13px] font-medium text-[#0B1F3A] underline decoration-[#0B1F3A] underline-offset-4 hover:text-[#B91C1C] hover:decoration-[#B91C1C] cursor-pointer"
            >
              Browse all {formatNum(health?.totalContests)} certified races →
            </button>
          </div>

          <div className="mt-6 overflow-x-auto border-y-2 border-[#0B1F3A] bg-white">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#D5DDE7] bg-[#F1F4F8] font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                  <th className="py-3 pl-4 pr-4 font-medium">Jurisdiction</th>
                  <th className="py-3 px-4 font-medium">Office</th>
                  <th className="py-3 px-4 font-medium">Last Result</th>
                  <th className="py-3 pl-4 pr-4 text-right font-medium">Swing Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EBF2]">
                {tightRaces.map((r) => (
                  <tr key={r.officeKey} className="hover:bg-[#FAF9F6]">
                    <td className="py-3.5 pl-4 pr-4 font-medium text-[#0B1F3A]">
                      {r.jurisdictionName}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-[12px] text-[#465872]">
                      <span className="font-semibold text-[#163766]">{r.state}</span> ·{" "}
                      {OFFICE_TYPE_LABEL[r.officeType]}
                    </td>
                    <td className="py-3.5 px-4 text-[#465872]">
                      {r.winnerName}
                      {r.runnerUpName ? ` over ${r.runnerUpName}` : ""} ({r.electionYear})
                    </td>
                    <td className="py-3.5 pl-4 pr-4 text-right font-mono-num font-semibold text-[#B91C1C] whitespace-nowrap">
                      {formatNum(r.marginVotes)} {r.marginVotes === 1 ? "vote" : "votes"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
