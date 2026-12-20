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
    <header className="sticky top-0 z-40 border-b border-[#DCD5C7] bg-[#F5F2EB]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={() => {
            onChangeView("power-map");
            if (hasAddress) onResetAddress();
          }}
          className="flex items-baseline gap-3 text-left cursor-pointer group"
        >
          <span className="font-editorial text-[24px] font-medium tracking-[-0.025em] text-[#171614] leading-none">
            Senseocracy
          </span>
          <span className="hidden sm:inline-block h-3.5 w-px bg-[#C7BEB0] self-center" />
          <span className="hidden sm:inline font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#6B655B]">
            The Public Contract
          </span>
        </button>

        <nav className="flex items-center gap-6 text-[13px]">
          <button
            type="button"
            onClick={() => onChangeView("power-map")}
            className={`pb-0.5 transition cursor-pointer ${
              activeView === "power-map"
                ? "font-medium text-[#171614] border-b border-[#171614]"
                : "text-[#57534A] hover:text-[#171614]"
            }`}
          >
            Your Street
          </button>
          <button
            type="button"
            onClick={() => onChangeView("radar")}
            className={`pb-0.5 transition cursor-pointer ${
              activeView === "radar"
                ? "font-medium text-[#171614] border-b border-[#171614]"
                : "text-[#57534A] hover:text-[#171614]"
            }`}
          >
            Closest Races
          </button>
          <button
            type="button"
            onClick={() => onChangeView("mechanism")}
            className={`pb-0.5 transition cursor-pointer ${
              activeView === "mechanism"
                ? "font-medium text-[#171614] border-b border-[#171614]"
                : "text-[#57534A] hover:text-[#171614]"
            }`}
          >
            How It Works
          </button>
          {health && (
            <span className="hidden md:inline-block border-l border-[#DCD5C7] pl-5 font-mono-num text-[11px] text-[#6B655B]">
              {formatNum(health.totalVerifiedPledges)} pledged
            </span>
          )}
        </nav>
      </div>
    </header>
  );
}
