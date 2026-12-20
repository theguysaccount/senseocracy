import type { HealthStats } from "../../shared/types";
import { formatNum } from "../lib/api";

interface TopNavProps {
  activeView: "power-map" | "radar" | "mechanism" | "roster";
  onChangeView: (view: "power-map" | "radar" | "mechanism") => void;
  health: HealthStats | null;
  draftCount: number;
  hasAddress: boolean;
  onResetAddress: () => void;
  onOpenMyRoster: () => void;
}

export function TopNav({
  activeView,
  onChangeView,
  health,
  draftCount,
  hasAddress,
  onResetAddress,
  onOpenMyRoster,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#0B1F3A] text-white border-b-[3px] border-[#B91C1C]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <button
          type="button"
          onClick={() => {
            onChangeView("power-map");
            if (hasAddress) onResetAddress();
          }}
          className="flex items-baseline gap-3 text-left cursor-pointer group"
        >
          <span className="font-editorial text-[24px] font-medium tracking-[-0.02em] text-white leading-none">
            Senseocracy
          </span>
          <span className="hidden sm:inline font-mono-num text-[10px] text-[#E53E3E]">★</span>
          <span className="hidden sm:inline font-mono-num text-[11px] uppercase tracking-[0.16em] text-[#B8C7DC]">
            Draft Your Government
          </span>
        </button>

        <nav className="flex items-center gap-5 sm:gap-6 text-[13px]">
          <button
            type="button"
            onClick={() => onChangeView("power-map")}
            className={`pb-0.5 transition cursor-pointer ${
              activeView === "power-map"
                ? "font-medium text-white border-b border-white"
                : "text-[#B8C7DC] hover:text-white"
            }`}
          >
            My Ballot
          </button>
          <button
            type="button"
            onClick={() => onChangeView("radar")}
            className={`pb-0.5 transition cursor-pointer ${
              activeView === "radar"
                ? "font-medium text-white border-b border-white"
                : "text-[#B8C7DC] hover:text-white"
            }`}
          >
            Closest Races
          </button>
          <button
            type="button"
            onClick={() => onChangeView("mechanism")}
            className={`pb-0.5 transition cursor-pointer ${
              activeView === "mechanism"
                ? "font-medium text-white border-b border-white"
                : "text-[#B8C7DC] hover:text-white"
            }`}
          >
            How It Works
          </button>
          {draftCount > 0 ? (
            <button
              type="button"
              onClick={onOpenMyRoster}
              className="border border-white/30 bg-[#163766] px-3 py-1 font-mono-num text-[11px] font-medium text-white hover:bg-[#B91C1C] hover:border-[#B91C1C] transition cursor-pointer"
            >
              My Roster ({draftCount})
            </button>
          ) : health ? (
            <span className="hidden md:inline-block border-l border-[#233D63] pl-5 font-mono-num text-[11px] text-[#9BB0CE]">
              {formatNum(health.totalContests)} races indexed
            </span>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
