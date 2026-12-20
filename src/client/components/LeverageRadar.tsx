import { useEffect, useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import type { RadarRow } from "../../shared/types";
import { fetchRadar, formatNum, OFFICE_TYPE_LABEL, TIER_META } from "../lib/api";

interface LeverageRadarProps {
  onLookupStateExample: (state: string) => void;
}

const US_STATES = [
  "", "AK", "AL", "AR", "AZ", "CA", "CO", "CT", "DC", "DE", "FL", "GA", "HI",
  "IA", "ID", "IL", "IN", "KS", "KY", "LA", "MA", "MD", "ME", "MI", "MN", "MO",
  "MS", "MT", "NC", "ND", "NE", "NH", "NJ", "NM", "NV", "NY", "OH", "OK", "OR",
  "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VA", "VT", "WA", "WI", "WV", "WY",
];

export function LeverageRadar({ onLookupStateExample }: LeverageRadarProps) {
  const [tier, setTier] = useState<string>("all");
  const [state, setState] = useState<string>("");
  const [sort, setSort] = useState<"tightest" | "active">("tightest");
  const [rows, setRows] = useState<RadarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchRadar({ tier, state, sort, limit: 60 })
      .then((res) => {
        if (active) setRows(res.rows);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load races.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tier, state, sort]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
      <div className="civic-rule-top pt-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#163766]">
              <span className="text-[#B91C1C]">★</span> United States Certified Margin Ledger
            </div>
            <h1 className="mt-2 font-editorial text-[2.2rem] font-normal leading-[1.1] tracking-[-0.025em] text-[#0B1F3A] sm:text-[2.8rem]">
              Where the fewest neighbors decide the race
            </h1>
            <p className="mt-3 text-[15px] leading-[1.6] text-[#465872]">
              Every row is an official certified or state-canvassed margin of victory paired with
              live verified pledges from our public database.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            <div className="flex border border-[#B8C7DC] bg-white">
              {(["all", "local", "state", "national"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTier(t)}
                  className={`px-3 py-1.5 text-[12px] cursor-pointer transition ${
                    tier === t
                      ? "bg-[#0B1F3A] text-white font-medium"
                      : "text-[#465872] hover:text-[#0B1F3A]"
                  }`}
                >
                  {t === "all" ? "All" : TIER_META[t].label}
                </button>
              ))}
            </div>

            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
              aria-label="Filter by state"
              className="border border-[#B8C7DC] bg-white px-3 py-1.5 font-mono-num text-[12px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
            >
              <option value="">All States</option>
              {US_STATES.filter(Boolean).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "tightest" | "active")}
              aria-label="Sort races"
              className="border border-[#B8C7DC] bg-white px-3 py-1.5 text-[12px] text-[#0B1F3A] outline-none focus:border-[#0B1F3A]"
            >
              <option value="tightest">Smallest Margin First</option>
              <option value="active">Most Pledged First</option>
            </select>
          </div>
        </div>
      </div>

      {error && <p className="mt-6 text-[14px] text-[#B91C1C]">{error}</p>}

      {loading ? (
        <div className="mt-8 flex items-center justify-center gap-2 border-y border-[#D5DDE7] py-20 text-[14px] text-[#465872]">
          <Loader2 className="h-4 w-4 animate-spin text-[#0B1F3A]" />
          Loading certified election margins…
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto border-y-2 border-[#0B1F3A] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#D5DDE7] bg-[#F1F4F8] font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#465872]">
                <th className="py-3.5 pl-4 pr-3 font-medium">Office</th>
                <th className="py-3.5 px-3 font-medium">Jurisdiction</th>
                <th className="py-3.5 px-3 font-medium">Last Election</th>
                <th className="py-3.5 px-3 text-right font-medium">Margin</th>
                <th className="py-3.5 px-3 min-w-[170px] font-medium">Pledged Bloc</th>
                <th className="py-3.5 pl-3 pr-4 text-right font-medium">Street</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EBF2]">
              {rows.map((row) => {
                const barPct = Math.min(Math.max(row.thresholdPct, 0), 100);
                return (
                  <tr key={row.officeKey} className="hover:bg-[#FAF9F6] transition">
                    <td className="py-3.5 pl-4 pr-3 whitespace-nowrap font-mono-num text-[11px] text-[#465872]">
                      <span className="font-semibold text-[#163766]">{row.state}</span> ·{" "}
                      {OFFICE_TYPE_LABEL[row.officeType]}
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-medium text-[#0B1F3A]">{row.jurisdictionName}</div>
                      <div className="font-mono-num text-[10px] text-[#6C7D96]">
                        {row.electionYear}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-[#465872]">
                      <div>
                        <span className="text-[#0B1F3A]">{row.winnerName}</span>
                        {row.winnerParty ? ` (${row.winnerParty})` : ""}
                      </div>
                      {row.runnerUpName && (
                        <div className="text-[11px] text-[#6C7D96]">
                          over {row.runnerUpName} · {formatNum(row.totalVotes)} cast
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="font-mono-num text-[15px] font-semibold text-[#B91C1C]">
                        {formatNum(row.marginVotes)}
                      </div>
                      <div className="font-mono-num text-[10px] text-[#6C7D96]">
                        {row.marginPct !== null ? `${row.marginPct}% spread` : "votes"}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex items-center justify-between font-mono-num text-[11px]">
                        <span className="text-[#163766] font-medium">
                          {formatNum(row.verifiedBlocCount)} / {formatNum(row.marginVotes)}
                        </span>
                        <span className="text-[#6C7D96]">{row.thresholdPct}%</span>
                      </div>
                      <div className="relative mt-1.5 h-[3px] w-full bg-[#E5EBF2]">
                        <div
                          className="h-full bg-[#163766]"
                          style={{ width: `${barPct}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-px bg-[#B91C1C]/70"
                          style={{ left: "85%" }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 pl-3 pr-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onLookupStateExample(row.state)}
                        className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0B1F3A] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#B91C1C] hover:decoration-[#B91C1C] cursor-pointer"
                      >
                        Look up <ArrowRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
