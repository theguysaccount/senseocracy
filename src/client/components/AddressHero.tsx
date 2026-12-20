import { useEffect, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import type { HealthStats, RadarRow } from "../../shared/types";
import { fetchRadar, formatNum, OFFICE_TYPE_LABEL } from "../lib/api";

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

  useEffect(() => {
    let active = true;
    fetchRadar({ sort: "tightest", limit: 5 })
      .then((res) => {
        if (active) setTightRaces(res.rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    await onLookup(input.trim());
  }

  const featured = tightRaces[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      {/* ACT I: Front-Page Editorial Spread */}
      <section className="grid gap-12 pt-12 pb-16 lg:grid-cols-12 lg:items-start lg:gap-14 lg:pt-16 lg:pb-20">
        {/* Left Column: Plain Thesis + Single Action */}
        <div className="lg:col-span-7">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#6B655B]">
            United States · Local, State &amp; Federal Ballots
          </div>

          <h1 className="mt-5 font-editorial text-[2.65rem] font-normal leading-[1.06] tracking-[-0.03em] text-[#171614] sm:text-[3.5rem] lg:text-[4rem]">
            Politicians ignore outrage.
            <br />
            They obey <em className="italic text-[#B42318]">the margin.</em>
          </h1>

          <p className="mt-6 max-w-xl text-[16px] leading-[1.65] text-[#444038] sm:text-[17px]">
            Every official governing your street kept their seat by a specific number of votes.
            When that many informed neighbors pledge behind three concrete demands, every candidate
            must sign in public — or lose your district.
          </p>

          {/* Single Commanding Address Input */}
          <form onSubmit={handleSubmit} className="mt-9 max-w-xl">
            <label
              htmlFor="street-address-input"
              className="block font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#57534A]"
            >
              Start with your street address
            </label>
            <div className="mt-2 flex flex-col border border-[#171614] bg-[#FDFCF9] sm:flex-row">
              <input
                id="street-address-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="410 Terry Ave N, Seattle, WA 98109"
                aria-label="U.S. street address"
                autoComplete="street-address"
                className="flex-1 bg-transparent px-4 py-3.5 text-[15px] text-[#171614] placeholder-[#948D80] outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center justify-center gap-2 border-t border-[#171614] bg-[#171614] px-6 py-3.5 text-[14px] font-medium text-[#FDFCF9] transition hover:bg-[#2C2A26] disabled:opacity-40 cursor-pointer sm:border-t-0 sm:border-l shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Looking up…
                  </>
                ) : (
                  <>
                    Look Up My Ballot
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            {error && (
              <p role="alert" className="mt-3 text-[13px] text-[#B42318]">
                {error}
              </p>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#6B655B]">
              <span>Try a live street:</span>
              {SAMPLE_STREETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setInput(s.address);
                    void onLookup(s.address);
                  }}
                  className="underline decoration-[#C7BEB0] underline-offset-4 transition hover:text-[#171614] hover:decoration-[#171614] cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-[#7A7469]">
              No account required to read your ballot, winning margins, or 60-second briefs.
              Verification only happens if you choose to put your vote on a contract.
            </p>
          </form>
        </div>

        {/* Right Column: Tangible Printed District Contract Specimen */}
        <div className="lg:col-span-5 lg:pt-2">
          <div className="double-rule-sheet border border-[#DCD5C7] bg-[#FDFCF9] p-6 sm:p-7">
            <div className="flex items-center justify-between border-b border-[#E7E1D5] pb-3 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6B655B]">
              <span>Example Contract Sheet</span>
              <span>{featured ? `${featured.electionYear} Certified Record` : "Live Record"}</span>
            </div>

            <div className="mt-4">
              <div className="font-mono-num text-[11px] uppercase tracking-[0.1em] text-[#57534A]">
                {featured
                  ? `${featured.state} · ${OFFICE_TYPE_LABEL[featured.officeType]}`
                  : "Local & State Ballot"}
              </div>
              <h2 className="mt-1 font-editorial text-[22px] font-medium leading-snug text-[#171614]">
                {featured ? featured.jurisdictionName : "Every Seat Over Your Street"}
              </h2>
            </div>

            {/* Stark Margin Callout */}
            <div className="mt-5 flex items-baseline justify-between border-y border-[#E7E1D5] py-4">
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                  Last Winning Margin
                </div>
                <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#B42318]">
                  {featured
                    ? `${formatNum(featured.marginVotes)} ${featured.marginVotes === 1 ? "vote" : "votes"}`
                    : "418 votes"}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                  Pledged Neighbors
                </div>
                <div className="mt-1 font-mono-num text-[22px] font-medium leading-none text-[#171614]">
                  {featured ? formatNum(featured.verifiedBlocCount) : "0"}
                  <span className="text-[13px] font-normal text-[#847E72]">
                    {" "}
                    / {featured ? formatNum(featured.marginVotes) : "418"}
                  </span>
                </div>
              </div>
            </div>

            {/* What a 3-Article Contract looks like */}
            <div className="mt-5 space-y-3">
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6B655B]">
                Three Plain Deliverables — Zero Slogans
              </div>
              <ol className="space-y-2.5 text-[13px] leading-snug text-[#2E2C28]">
                <li className="flex gap-3">
                  <span className="font-editorial italic text-[#847E72] w-5 shrink-0">I.</span>
                  <span>Publish a machine-readable monthly checkbook &amp; contract ledger.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-editorial italic text-[#847E72] w-5 shrink-0">II.</span>
                  <span>Enforce binding 30-day review clocks for routine permits &amp; licenses.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-editorial italic text-[#847E72] w-5 shrink-0">III.</span>
                  <span>Require 72-hour public reading &amp; line-item diffs before floor votes.</span>
                </li>
              </ol>
            </div>

            {/* Binary Signature Footer */}
            <div className="mt-6 flex items-center justify-between border-t border-[#E7E1D5] pt-4 text-[12px]">
              <span className="text-[#57534A]">
                Candidate signature:{" "}
                <strong className="font-medium text-[#B42318]">Not yet signed</strong>
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  const sample = SAMPLE_STREETS[0];
                  setInput(sample.address);
                  void onLookup(sample.address);
                }}
                className="font-medium text-[#171614] underline decoration-[#171614] underline-offset-4 hover:text-[#14532D] hover:decoration-[#14532D] cursor-pointer"
              >
                Open a live street →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Three-Step Editorial Strip */}
      <section className="double-rule-top py-14">
        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          <div>
            <div className="font-editorial text-[34px] italic leading-none text-[#847E72]">I.</div>
            <h2 className="mt-3 font-editorial text-[21px] font-medium text-[#171614]">
              Find the real number on your street.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#57534A]">
              One address maps every office that governs your home — School Board, City, County,
              State House, State Senate, Governor, and Congress — next to the exact vote spread from
              the last election.
            </p>
          </div>

          <div>
            <div className="font-editorial text-[34px] italic leading-none text-[#847E72]">II.</div>
            <h2 className="mt-3 font-editorial text-[21px] font-medium text-[#171614]">
              Read a 60-second brief before you pledge.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#57534A]">
              Blind clicks just recreate social-media noise. Before your vote counts toward a
              demand, you review the baseline budget, the strongest honest objection, and confirm
              which office legally holds power.
            </p>
          </div>

          <div>
            <div className="font-editorial text-[34px] italic leading-none text-[#847E72]">III.</div>
            <h2 className="mt-3 font-editorial text-[21px] font-medium text-[#171614]">
              Force a public signature — and audit it.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#57534A]">
              When verified neighbors match the last winning margin, candidates face a clean public
              choice: commit to the three articles with a 90-day plan, or stand on the record
              declining your block.
            </p>
          </div>
        </div>
      </section>

      {/* Closest Real Races Quotation Table */}
      {tightRaces.length > 0 && (
        <section className="border-t border-[#DCD5C7] py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#6B655B]">
                Proof That Small Blocs Decide Elections
              </div>
              <h2 className="mt-1.5 font-editorial text-[28px] font-medium text-[#171614]">
                The closest certified races on record
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenRadar}
              className="text-[13px] font-medium text-[#171614] underline decoration-[#171614] underline-offset-4 hover:text-[#14532D] hover:decoration-[#14532D] cursor-pointer"
            >
              Browse all {formatNum(health?.totalContests)} certified races →
            </button>
          </div>

          <div className="mt-6 overflow-x-auto border-y border-[#171614]">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#DCD5C7] font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                  <th className="py-3 pr-4 font-normal">Jurisdiction</th>
                  <th className="py-3 px-4 font-normal">Office</th>
                  <th className="py-3 px-4 font-normal">Last Result</th>
                  <th className="py-3 pl-4 text-right font-normal">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E1D5]">
                {tightRaces.map((r) => (
                  <tr key={r.officeKey}>
                    <td className="py-3.5 pr-4 font-medium text-[#171614]">
                      {r.jurisdictionName}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-[12px] text-[#57534A]">
                      {r.state} · {OFFICE_TYPE_LABEL[r.officeType]}
                    </td>
                    <td className="py-3.5 px-4 text-[#57534A]">
                      {r.winnerName}
                      {r.runnerUpName ? ` over ${r.runnerUpName}` : ""} ({r.electionYear})
                    </td>
                    <td className="py-3.5 pl-4 text-right font-mono-num font-semibold text-[#B42318] whitespace-nowrap">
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
