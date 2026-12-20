import { useState } from "react";
import { ArrowRight, ExternalLink } from "lucide-react";
import type {
  GeocodedLocation,
  PowerStackOffice,
  Tier,
  VoterLinks,
} from "../../shared/types";
import { formatNum, formatUsdCompact, OFFICE_TYPE_LABEL, TIER_META } from "../lib/api";

interface PowerStackPanelProps {
  location: GeocodedLocation;
  offices: PowerStackOffice[];
  onSelectOffice: (office: PowerStackOffice) => void;
  voterLinks: VoterLinks | null;
  onChangeAddress: () => void;
}

const TIER_ORDER: Tier[] = ["local", "state", "national"];

export function PowerStackPanel({
  location,
  offices,
  onSelectOffice,
  voterLinks,
  onChangeAddress,
}: PowerStackPanelProps) {
  const [tierFilter, setTierFilter] = useState<"all" | Tier>("all");

  const visibleTiers = tierFilter === "all" ? TIER_ORDER : [tierFilter];

  // Synthesize one concrete, factual takeaway sentence from their real street data
  const schoolOffice = offices.find((o) => o.schoolFinance?.totalRevenue);
  const tightestOffice = offices
    .filter((o) => o.marginVotes !== null && o.marginVotes > 0)
    .sort((a, b) => (a.marginVotes ?? Infinity) - (b.marginVotes ?? Infinity))[0];

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-12">
      {/* Top Street Dossier Header */}
      <div className="double-rule-top pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#6B655B]">
            Your Street Ballot · {location.tractName || "Census Geocoded"}
            {location.congressionalDistrict
              ? ` · ${location.state}-${location.congressionalDistrict === "00" ? "AL" : location.congressionalDistrict}`
              : ""}
            {location.stateSenateDistrict ? ` · SD-${location.stateSenateDistrict}` : ""}
            {location.stateHouseDistrict ? ` · HD-${location.stateHouseDistrict}` : ""}
          </div>
          <div className="flex items-center gap-5 text-[13px]">
            {voterLinks?.checkRegistrationUrl && (
              <a
                href={voterLinks.checkRegistrationUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#57534A] underline decoration-[#C7BEB0] underline-offset-4 hover:text-[#171614]"
              >
                Check {location.state} registration
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={onChangeAddress}
              className="text-[#171614] underline decoration-[#171614] underline-offset-4 hover:text-[#14532D] cursor-pointer"
            >
              Change street
            </button>
          </div>
        </div>

        <h1 className="mt-4 font-editorial text-[2.1rem] font-normal leading-[1.12] tracking-[-0.025em] text-[#171614] sm:text-[2.7rem]">
          {location.matchedAddress}
        </h1>

        <p className="mt-3 max-w-2xl text-[15px] leading-[1.65] text-[#444038]">
          <strong className="font-semibold text-[#171614]">{offices.length} elected offices</strong>{" "}
          govern this address
          {schoolOffice?.schoolFinance?.totalRevenue ? (
            <>
              : your local school board oversees{" "}
              <strong className="font-semibold text-[#171614]">
                {formatUsdCompact(schoolOffice.schoolFinance.totalRevenue)}
              </strong>{" "}
              a year
              {tightestOffice ? (
                <>
                  , and your closest indexed margin is{" "}
                  <strong className="font-semibold text-[#B42318]">
                    {formatNum(tightestOffice.marginVotes)} votes
                  </strong>{" "}
                  ({OFFICE_TYPE_LABEL[tightestOffice.officeType]}).
                </>
              ) : (
                "."
              )}
            </>
          ) : tightestOffice ? (
            <>
              . Your closest indexed margin is{" "}
              <strong className="font-semibold text-[#B42318]">
                {formatNum(tightestOffice.marginVotes)} votes
              </strong>{" "}
              ({OFFICE_TYPE_LABEL[tightestOffice.officeType]}).
            </>
          ) : (
            "."
          )}{" "}
          Choose any office below to inspect its 3-article public contract.
        </p>

        {/* Quiet Filter Bar */}
        <div className="mt-7 flex flex-wrap items-center gap-6 border-y border-[#DCD5C7] py-3 text-[13px]">
          {(["all", "local", "state", "national"] as const).map((t) => {
            const count =
              t === "all" ? offices.length : offices.filter((o) => o.tier === t).length;
            const label =
              t === "all" ? "All Offices" : TIER_META[t].label;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTierFilter(t)}
                className={`transition cursor-pointer ${
                  tierFilter === t
                    ? "font-semibold text-[#171614] underline decoration-[#171614] decoration-2 underline-offset-8"
                    : "text-[#6B655B] hover:text-[#171614]"
                }`}
              >
                {label}{" "}
                <span className="font-mono-num text-[11px] text-[#847E72]">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Layered Ledger */}
      <div className="mt-10 space-y-12">
        {visibleTiers.map((tier) => {
          const group = offices.filter((o) => o.tier === tier);
          if (group.length === 0) return null;
          const meta = TIER_META[tier];

          return (
            <section key={tier}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#171614] pb-2.5">
                <h2 className="font-editorial text-[22px] font-medium text-[#171614]">
                  {meta.heading}
                </h2>
                <span className="text-[12px] text-[#6B655B]">{meta.note}</span>
              </div>

              <div className="divide-y divide-[#DCD5C7]">
                {group.map((office) => {
                  const pctBar =
                    office.thresholdPct !== null
                      ? Math.min(Math.max(office.thresholdPct, 0), 100)
                      : 0;

                  return (
                    <button
                      key={office.officeKey}
                      type="button"
                      onClick={() => onSelectOffice(office)}
                      className="group w-full py-5 text-left transition hover:bg-[#FDFCF9] px-3 -mx-3 cursor-pointer"
                    >
                      <div className="grid gap-4 sm:grid-cols-12 sm:items-center">
                        {/* Left: Office & Incumbent */}
                        <div className="sm:col-span-6">
                          <div className="flex items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6B655B]">
                            <span>{OFFICE_TYPE_LABEL[office.officeType]}</span>
                            {office.electionYear && (
                              <>
                                <span>·</span>
                                <span>{office.electionYear}</span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-1 font-editorial text-[20px] font-medium leading-snug text-[#171614] group-hover:text-[#14532D] transition">
                            {office.jurisdictionName}
                          </h3>
                          <p className="mt-0.5 text-[13px] text-[#57534A]">
                            {office.incumbentName ? (
                              <>
                                {office.officeType === "president"
                                  ? `${office.electionYear || 2024} state winner: `
                                  : ""}
                                <span className="text-[#171614]">{office.incumbentName}</span>
                                {office.incumbentParty ? ` (${office.incumbentParty})` : ""}
                              </>
                            ) : (
                              "Local board — open to inspect demands & candidates"
                            )}
                          </p>
                        </div>

                        {/* Middle: Stark Margin OR Real School Budget */}
                        <div className="sm:col-span-4">
                          {office.marginVotes !== null ? (
                            <div>
                              <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                                Last Winning Margin
                              </div>
                              <div className="mt-0.5 font-mono-num text-[18px] font-semibold text-[#B42318]">
                                {formatNum(office.marginVotes)}{" "}
                                <span className="text-[12px] font-normal text-[#57534A]">
                                  {office.marginVotes === 1 ? "vote" : "votes"}
                                  {office.marginPct !== null ? ` (${office.marginPct}%)` : ""}
                                </span>
                              </div>
                              <div className="mt-2 h-[3px] w-full bg-[#E5DFD2] relative">
                                <div
                                  className="h-full bg-[#14532D]"
                                  style={{ width: `${pctBar}%` }}
                                />
                                <div
                                  className="absolute top-0 bottom-0 w-px bg-[#B42318]/60"
                                  style={{ left: "85%" }}
                                />
                              </div>
                              <div className="mt-1 font-mono-num text-[11px] text-[#6B655B]">
                                {formatNum(office.verifiedBlocCount)} pledged of{" "}
                                {formatNum(office.marginVotes)}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6B655B]">
                                {office.schoolFinance?.totalRevenue
                                  ? "Annual District Budget"
                                  : "Local Margin Record"}
                              </div>
                              {office.schoolFinance?.totalRevenue ? (
                                <div className="mt-0.5 font-mono-num text-[18px] font-semibold text-[#171614]">
                                  {formatUsdCompact(office.schoolFinance.totalRevenue)}
                                </div>
                              ) : (
                                <div className="mt-1 text-[14px] italic font-editorial text-[#6B655B]">
                                  Local canvass not yet indexed
                                </div>
                              )}
                              <div className="mt-1 font-mono-num text-[11px] text-[#6B655B]">
                                {formatNum(office.verifiedBlocCount)} neighbor
                                {office.verifiedBlocCount === 1 ? "" : "s"} pledged
                                {office.schoolFinance?.enrollment
                                  ? ` · ${formatNum(office.schoolFinance.enrollment)} students`
                                  : ""}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Right: Single Clear Action */}
                        <div className="sm:col-span-2 sm:text-right">
                          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#171614] group-hover:text-[#14532D]">
                            Open contract
                            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
