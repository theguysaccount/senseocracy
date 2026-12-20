import { ArrowRight, Check } from "lucide-react";
import type { SharedRoster } from "../../shared/types";
import { formatNum, OFFICE_TYPE_LABEL, TIER_META } from "../lib/api";

interface SharedRosterViewProps {
  roster: SharedRoster;
  onBuildOwnRoster: () => void;
}

export function SharedRosterView({ roster, onBuildOwnRoster }: SharedRosterViewProps) {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <article className="civic-rule-sheet border border-[#D5DDE7] bg-white px-6 py-8 shadow-[0_6px_28px_rgba(11,31,58,0.06)] sm:px-10 sm:py-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#E5EBF2] pb-5">
          <div>
            <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#163766]">
              <span className="text-[#B91C1C]">★</span> Shared Ballot Roster · {roster.cityLabel}
              {roster.tractName ? ` · ${roster.tractName}` : ""}
            </div>
            <h1 className="mt-2 font-editorial text-[2.2rem] font-normal leading-[1.1] text-[#0B1F3A]">
              {roster.authorName}&apos;s Ballot Draft
            </h1>
            {roster.headlineNote && (
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#35465E]">
                &ldquo;{roster.headlineNote}&rdquo;
              </p>
            )}
          </div>
          <span className="font-mono-num text-[11px] text-[#6C7D96]">
            CODE {roster.slug}
          </span>
        </div>

        <div className="mt-6 divide-y divide-[#D5DDE7]">
          {roster.picks.map((pick) => (
            <div key={pick.officeKey} className="py-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#163766]">
                    {TIER_META[pick.tier].label} · {OFFICE_TYPE_LABEL[pick.officeType]}
                  </div>
                  <h2 className="mt-0.5 font-editorial text-[20px] font-medium text-[#0B1F3A]">
                    {pick.jurisdictionName}
                  </h2>
                  {pick.reason && (
                    <p className="mt-1.5 text-[14px] text-[#465872]">{pick.reason}</p>
                  )}
                </div>

                <div className="text-right shrink-0">
                  {pick.candidateName === "HOLDING_OUT" ? (
                    <div className="font-mono-num text-[12px] font-semibold text-[#B91C1C]">
                      Holding Out for Proof of Work
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 font-medium text-[15px] text-[#1D4ED8]">
                      <Check className="h-4 w-4" />
                      {pick.candidateName}
                    </div>
                  )}
                  {pick.marginVotes ? (
                    <div className="mt-0.5 font-mono-num text-[11px] text-[#6C7D96]">
                      Swing margin: {formatNum(pick.marginVotes)} votes
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 border-t-2 border-[#0B1F3A] pt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[13px] text-[#465872] max-w-md">
            Look up your own street to inspect real FEC funding, PAC ad spend, Congress roll calls,
            and draft your own government roster.
          </p>
          <button
            type="button"
            onClick={onBuildOwnRoster}
            className="inline-flex items-center gap-2 bg-[#0B1F3A] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#B91C1C] transition cursor-pointer"
          >
            Draft My Own Ballot
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </article>
    </div>
  );
}
