import { useEffect, useState } from "react";
import { ArrowUpRight, Filter, Loader2, Radar } from "lucide-react";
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
        if (active) setError(err instanceof Error ? err.message : "Failed to load radar.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tier, state, sort]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-semibold uppercase tracking-widest text-amber-400">
            <Radar className="h-3.5 w-3.5" />
            NATIONAL &amp; STATE LEVERAGE RADAR · CERTIFIED ELECTION MARGINS
          </div>
          <h1 className="mt-1.5 font-display text-3xl font-bold text-white">
            Where the Fewest Verified Voters Flip the Entire Race
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            Every row below is an official certified or state-canvassed election margin paired with
            live D1 verified constituent counts. Zero synthetic numbers — blocs start at 0 until real
            district residents clear the Tradeoff Brief and verify.
          </p>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#0E131B] p-2">
          <Filter className="ml-1 h-4 w-4 text-slate-500" />
          <div className="flex rounded-lg bg-[#080B10] p-0.5">
            {(["all", "local", "state", "national"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`rounded-md px-2.5 py-1 font-mono-num text-[11px] uppercase cursor-pointer ${
                  tier === t ? "bg-slate-800 text-white font-semibold" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <select
            value={state}
            onChange={(e) => setState(e.target.value)}
            aria-label="Filter by state"
            className="rounded-lg border border-slate-700 bg-[#080B10] px-2.5 py-1.5 font-mono-num text-xs text-white"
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
            className="rounded-lg border border-slate-700 bg-[#080B10] px-2.5 py-1.5 font-mono-num text-xs text-white"
          >
            <option value="tightest">Sort: Tightest Margin</option>
            <option value="active">Sort: Most Active Blocs</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#0E131B] py-20 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
          Querying certified margins from D1...
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0E131B]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080B10] font-mono-num text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Tier / Office</th>
                  <th className="px-4 py-3">Jurisdiction</th>
                  <th className="px-4 py-3">Last Result</th>
                  <th className="px-4 py-3 text-right">Margin of Victory</th>
                  <th className="px-4 py-3 min-w-[200px]">Live Verified Bloc</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {rows.map((row) => {
                  const meta = TIER_META[row.tier];
                  const barPct = Math.min(Math.max(row.thresholdPct, 0), 100);
                  return (
                    <tr key={row.officeKey} className="hover:bg-slate-900/50 transition">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 font-mono-num text-[10px] font-semibold uppercase ${meta.badgeClass}`}
                        >
                          {row.state} · {OFFICE_TYPE_LABEL[row.officeType]}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-display font-semibold text-white">
                          {row.jurisdictionName}
                        </div>
                        <div className="font-mono-num text-[10px] text-slate-500">
                          {row.officeKey} · {row.electionYear}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-300">
                        <div>
                          <strong className="text-slate-100">{row.winnerName}</strong>
                          {row.winnerParty ? ` (${row.winnerParty})` : ""}
                        </div>
                        {row.runnerUpName && (
                          <div className="text-[11px] text-slate-500">
                            over {row.runnerUpName} · {formatNum(row.totalVotes)} total
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="font-mono-num text-base font-bold text-amber-300">
                          {formatNum(row.marginVotes)}
                        </div>
                        <div className="font-mono-num text-[10px] text-slate-400">
                          {row.marginPct !== null ? `${row.marginPct}% spread` : "votes"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-between font-mono-num text-[11px]">
                          <span className="text-emerald-300 font-semibold">
                            {formatNum(row.verifiedBlocCount)} / {formatNum(row.marginVotes)}
                          </span>
                          <span className="text-slate-400">{row.thresholdPct}%</span>
                        </div>
                        <div className="relative mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${barPct}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-px bg-amber-400/70"
                            style={{ left: "85%" }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onLookupStateExample(row.state)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#080B10] px-2.5 py-1 font-mono-num text-[11px] text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 cursor-pointer"
                        >
                          Map Street <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
