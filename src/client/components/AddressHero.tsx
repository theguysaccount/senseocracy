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
      {/* ACT I: American Broadsheet Front Page */}
      <section className="grid gap-12 pt-12 pb-16 lg:grid-cols-12 lg:items-start lg:gap-14 lg:pt-16 lg:pb-20">
        {/* Left Column: Plain Thesis + Single Action */}
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#465872]">
            <span className="text-[#B91C1C]">★</span>
            <span>United States · Local, State &amp; Federal Ballots</span>
          </div>

          <h1 className="mt-5 font-editorial text-[2.5rem] font-normal leading-[1.06] tracking-[-0.03em] text-[#0B1F3A] sm:text-[3.2rem] lg:text-[3.55rem]">
            Politicians ignore outrage.
            <br />
            They obey <em className="italic text-[#B91C1C]">the margin.</em>
          </h1>

          <p className="mt-6 max-w-xl text-[16px] leading-[1.65] text-[#35465E] sm:text-[17px]">
            Every official governing your street kept their seat by a specific number of votes.
            When that many informed neighbors pledge behind three concrete demands, every candidate
            must sign in public — or lose your district.
          </p>

          {/* Single Commanding Address Input */}
          <form onSubmit={handleSubmit} className="mt-9 max-w-xl">
            <label
              htmlFor="street-address-input"
              className="block font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#465872]"
            >
              Start with your street address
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
              <p role="alert" className="mt-3 text-[13px] text-[#B91C1C]">
                {error}
              </p>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#465872]">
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
                  className="underline decoration-[#B8C7DC] underline-offset-4 transition hover:text-[#B91C1C] hover:decoration-[#B91C1C] cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-[#6C7D96]">
              No account required to read your ballot, winning margins, or 60-second briefs.
              Verification only happens if you choose to put your vote on a contract.
            </p>
          </form>
        </div>

        {/* Right Column: Crisp Cotton-White District Contract Specimen */}
        <div className="lg:col-span-5 lg:pt-2">
          <div className="civic-rule-sheet border border-[#D5DDE7] bg-white p-6 sm:p-7 shadow-[0_6px_24px_rgba(11,31,58,0.05)]">
            <div className="flex items-center justify-between border-b border-[#E5EBF2] pb-3 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#465872]">
              <span>Example Contract Sheet</span>
              <span className="text-[#0B1F3A] font-medium">
                {featured ? `${featured.electionYear} Certified` : "Live Record"}
              </span>
            </div>

            <div className="mt-4">
              <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#163766]">
                {featured
                  ? `${featured.state} · ${OFFICE_TYPE_LABEL[featured.officeType]}`
                  : "Local & State Ballot"}
              </div>
              <h2 className="mt-1 font-editorial text-[22px] font-medium leading-snug text-[#0B1F3A] text-balance">
                {featured ? featured.jurisdictionName : "Every Seat Over Your Street"}
              </h2>
            </div>

            {/* Stark Margin Callout */}
            <div className="mt-5 flex items-baseline justify-between border-y border-[#E5EBF2] py-4">
              <div>
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6C7D96]">
                  Last Winning Margin
                </div>
                <div className="mt-1 font-editorial text-[34px] font-medium leading-none text-[#B91C1C]">
                  {featured
                    ? `${formatNum(featured.marginVotes)} ${featured.marginVotes === 1 ? "vote" : "votes"}`
                    : "418 votes"}
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6C7D96]">
                  Pledged Neighbors
                </div>
                <div className="mt-1 font-mono-num text-[22px] font-medium leading-none text-[#0B1F3A]">
                  {featured ? formatNum(featured.verifiedBlocCount) : "0"}
                  <span className="text-[13px] font-normal text-[#6C7D96]">
                    {" "}
                    / {featured ? formatNum(featured.marginVotes) : "418"}
                  </span>
                </div>
              </div>
            </div>

            {/* What a 3-Article Contract looks like */}
            <div className="mt-5 space-y-3">
              <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6C7D96]">
                Three Plain Deliverables — Zero Slogans
              </div>
              <ol className="space-y-2.5 text-[13px] leading-snug text-[#25364F]">
                <li className="flex gap-3">
                  <span className="font-editorial italic font-medium text-[#163766] w-5 shrink-0">
                    I.
                  </span>
                  <span>Publish a machine-readable monthly checkbook &amp; contract ledger.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-editorial italic font-medium text-[#163766] w-5 shrink-0">
                    II.
                  </span>
                  <span>Enforce binding 30-day review clocks for routine permits &amp; licenses.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-editorial italic font-medium text-[#163766] w-5 shrink-0">
                    III.
                  </span>
                  <span>Require 72-hour public reading &amp; line-item diffs before floor votes.</span>
                </li>
              </ol>
            </div>

            {/* Binary Signature Footer */}
            <div className="mt-6 flex items-center justify-between border-t border-[#E5EBF2] pt-4 text-[12px]">
              <span className="text-[#465872]">
                Candidate signature:{" "}
                <strong className="font-medium text-[#B91C1C]">Not yet signed</strong>
              </span>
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
                Open a live street →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Three-Step Civic Strip */}
      <section className="civic-rule-top py-14">
        <div className="grid gap-10 md:grid-cols-3 md:gap-12">
          <div>
            <div className="font-editorial text-[34px] italic leading-none text-[#B91C1C]">I.</div>
            <h2 className="mt-3 font-editorial text-[21px] font-medium text-[#0B1F3A]">
              Find the real number on your street.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#465872]">
              One address maps every office that governs your home — School Board, City, County,
              State House, State Senate, Governor, and Congress — next to the exact vote spread from
              the last election.
            </p>
          </div>

          <div>
            <div className="font-editorial text-[34px] italic leading-none text-[#163766]">II.</div>
            <h2 className="mt-3 font-editorial text-[21px] font-medium text-[#0B1F3A]">
              Read a 60-second brief before you pledge.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#465872]">
              Blind clicks just recreate social-media noise. Before your vote counts toward a
              demand, you review the baseline budget, the strongest honest objection, and confirm
              which office legally holds power.
            </p>
          </div>

          <div>
            <div className="font-editorial text-[34px] italic leading-none text-[#B91C1C]">III.</div>
            <h2 className="mt-3 font-editorial text-[21px] font-medium text-[#0B1F3A]">
              Force a public signature — and audit it.
            </h2>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#465872]">
              When verified neighbors match the last winning margin, candidates face a clean public
              choice: commit to the three articles with a 90-day plan, or stand on the record
              declining your block.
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
                Proof That Small Blocs Decide Elections
              </div>
              <h2 className="mt-1.5 font-editorial text-[28px] font-medium text-[#0B1F3A]">
                The closest certified races on record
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
                  <th className="py-3 pl-4 pr-4 text-right font-medium">Margin</th>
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
