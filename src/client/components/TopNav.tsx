import { Activity, Compass, MapPin, Radar, ShieldCheck } from "lucide-react";
import type { HealthStats } from "../../shared/types";
import { formatNum } from "../lib/api";

interface TopNavProps {
  activeView: "power-map" | "radar" | "mechanism";
  onChangeView: (view: "power-map" | "radar" | "mechanism") => void;
  health: HealthStats | null;
  hasAddress: boolean;
  onResetAddress: () => void;
}

export function TopNav({
  activeView,
  onChangeView,
  health,
  hasAddress,
  onResetAddress,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#080B10]/95 backdrop-blur-md">
      {/* Live Bloomberg-style Ticker Bar */}
      <div className="border-b border-slate-800/70 bg-[#0B0F17] px-4 py-1.5 text-[11px] font-mono-num text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE LEDGER · ZERO SYNTHETIC DATA
            </span>
            <span>
              CERTIFIED RACES:{" "}
              <strong className="text-slate-200">{formatNum(health?.totalContests)}</strong>
            </span>
            <span>
              SCHOOL DISTRICTS:{" "}
              <strong className="text-slate-200">{formatNum(health?.totalSchoolDistricts)}</strong>
            </span>
            <span>
              VERIFIED PLEDGES:{" "}
              <strong className="text-emerald-300">{formatNum(health?.totalVerifiedPledges ?? 0)}</strong>
            </span>
            <span>
              CANDIDATES COMMITTED:{" "}
              <strong className="text-sky-300">{formatNum(health?.totalCommitments ?? 0)}</strong>
            </span>
          </div>
          {health?.tightestRace && (
            <div className="hidden lg:flex items-center gap-2 text-amber-300/90">
              <Activity className="h-3 w-3" />
              <span>
                TIGHTEST INDEXED MARGIN: {health.tightestRace.officeLabel} ({health.tightestRace.state}) ·{" "}
                <strong>
                  {formatNum(health.tightestRace.marginVotes)}{" "}
                  {health.tightestRace.marginVotes === 1 ? "VOTE" : "VOTES"}
                </strong>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <button
          type="button"
          onClick={() => {
            onChangeView("power-map");
            if (hasAddress) onResetAddress();
          }}
          className="flex items-center gap-3 text-left group cursor-pointer"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 transition group-hover:border-emerald-400 group-hover:bg-emerald-500/20">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-[0.14em] text-slate-100 leading-none">
              SENSEOCRACY
            </div>
            <div className="mt-0.5 font-mono-num text-[10px] tracking-[0.18em] text-slate-400">
              THE DISTRICT CONTRACT
            </div>
          </div>
        </button>

        <nav className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#0E131B] p-1">
          <button
            type="button"
            onClick={() => onChangeView("power-map")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeView === "power-map"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <MapPin className="h-3.5 w-3.5 text-emerald-400" />
            <span>Power Map</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView("radar")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeView === "radar"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Radar className="h-3.5 w-3.5 text-amber-400" />
            <span>Leverage Radar</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView("mechanism")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              activeView === "mechanism"
                ? "bg-slate-800 text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Compass className="h-3.5 w-3.5 text-sky-400" />
            <span>How It Works</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
