import { Flame, Settings, Star } from "lucide-react";
import type { HealthStats } from "../../shared/types";
import { formatNum } from "../lib/api";

interface TopNavProps {
  activeView: "power-map" | "radar" | "mechanism" | "roster";
  onChangeView: (view: "power-map" | "radar" | "mechanism") => void;
  health: HealthStats | null;
  draftCount: number;
  streakCount: number;
  hasAddress: boolean;
  onResetAddress: () => void;
  onOpenMyRoster: () => void;
  onOpenInfo: () => void;
}

function pillClass(active: boolean): string {
  return `whitespace-nowrap rounded-full px-2.5 sm:px-3.5 py-1.5 transition cursor-pointer ${
    active
      ? "bg-[#0B1F3A] text-white shadow-sm"
      : "text-[#475B78] hover:bg-[#EEF3FA] hover:text-[#0B1F3A]"
  }`;
}

export function TopNav({
  activeView,
  onChangeView,
  health,
  draftCount,
  streakCount,
  hasAddress,
  onResetAddress,
  onOpenMyRoster,
  onOpenInfo,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b-2 border-[#DCE4F0] pt-[env(safe-area-inset-top)]">
      {/* Thin Patriotic Red-White-Blue Crown Bar */}
      <div className="h-[4px] w-full patriotic-stripe" />

      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-8 sm:py-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            onChangeView("power-map");
            if (hasAddress) onResetAddress();
          }}
          aria-label="Senseocracy home"
          className="flex min-w-0 items-center gap-2 sm:gap-2.5 text-left cursor-pointer group"
        >
          <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B1F3A] text-white shadow-sm transition group-hover:bg-[#2563EB]">
            <Star className="h-4 w-4 sm:h-4.5 sm:w-4.5 fill-[#E11D48] text-[#E11D48]" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-display text-[17px] sm:text-[20px] font-extrabold tracking-[-0.03em] text-[#0B1F3A] leading-none max-[359px]:hidden">
                Senseocracy
              </span>
              <span className="hidden sm:inline-flex items-center rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Live Ballot
              </span>
            </div>
            <div className="hidden sm:block text-[11px] font-medium text-[#6C7F99] leading-tight mt-0.5">
              Real stats · AI politician chat · Shareable ballot
            </div>
          </div>
        </button>

        {/* Center / Right Navigation Pills */}
        <nav className="flex items-center gap-1 sm:gap-2 text-[12px] sm:text-[13px] font-semibold shrink-0">
          <button
            type="button"
            onClick={() => onChangeView("power-map")}
            aria-current={activeView === "power-map" ? "page" : undefined}
            className={pillClass(activeView === "power-map")}
          >
            <span className="sm:hidden">Ballot</span>
            <span className="hidden sm:inline">Swipe Ballot</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView("radar")}
            aria-current={activeView === "radar" ? "page" : undefined}
            className={pillClass(activeView === "radar")}
          >
            <span className="sm:hidden">Races</span>
            <span className="hidden sm:inline">Closest Races</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeView("mechanism")}
            aria-current={activeView === "mechanism" ? "page" : undefined}
            className={`hidden md:inline-flex ${pillClass(activeView === "mechanism")}`}
          >
            How It Works
          </button>

          {streakCount > 0 && (
            <span
              title="Swipe streak"
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-1 font-mono-num text-[12px] font-bold text-[#E11D48]"
            >
              <Flame className="h-3.5 w-3.5 fill-[#E11D48] text-[#E11D48]" />
              {streakCount}
            </span>
          )}

          {draftCount > 0 ? (
            <button
              type="button"
              onClick={onOpenMyRoster}
              aria-label={`My ballot, ${draftCount} seats`}
              className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-[#2563EB] px-2.5 sm:px-3.5 py-1.5 font-mono-num text-[12px] font-bold text-white shadow-sm transition hover:bg-[#1D4ED8] active:scale-95 cursor-pointer"
            >
              <Star className="h-3.5 w-3.5 fill-white text-white" />
              <span className="sm:hidden">{draftCount}</span>
              <span className="hidden sm:inline">My Ballot ({draftCount})</span>
            </button>
          ) : health ? (
            <span className="hidden lg:inline-flex items-center rounded-full bg-[#F4F7FB] border border-[#DCE4F0] px-3 py-1 font-mono-num text-[11px] font-semibold text-[#475B78]">
              {formatNum(health.totalContests)} real races
            </span>
          ) : null}

          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="Settings, privacy and support"
            title="Settings, privacy & support"
            className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full border border-[#DCE4F0] bg-[#F4F7FB] text-[#475B78] transition hover:border-[#0B1F3A] hover:text-[#0B1F3A] active:scale-90 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </nav>
      </div>
    </header>
  );
}
