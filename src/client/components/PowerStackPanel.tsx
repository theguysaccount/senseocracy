import { useState } from "react";
import { ArrowRight, Check, ExternalLink, Layers } from "lucide-react";
import type {
  GeocodedLocation,
  PowerStackOffice,
  RosterPick,
  Tier,
  VoterLinks,
} from "../../shared/types";
import { formatNum, formatUsdCompact, OFFICE_TYPE_LABEL, TIER_META } from "../lib/api";

interface PowerStackPanelProps {
  location: GeocodedLocation;
  offices: PowerStackOffice[];
  draftPicks: Record<string, RosterPick>;
  onSelectOffice: (office: PowerStackOffice) => void;
  voterLinks: VoterLinks | null;
  onChangeAddress: () => void;
  onOpenRosterShare: () => void;
  onSwitchToSwipe?: () => void;
}

const TIER_ORDER: Tier[] = ["local", "state", "national"];

export function PowerStackPanel({
  location,
  offices,
  draftPicks,
  onSelectOffice,
  voterLinks,
  onChangeAddress,
  onOpenRosterShare,
  onSwitchToSwipe,
}: PowerStackPanelProps) {
  const [tierFilter, setTierFilter] = useState<"all" | Tier>("all");
  const visibleTiers = tierFilter === "all" ? TIER_ORDER : [tierFilter];

  const draftedInStreet = offices.filter((o) => Boolean(draftPicks[o.officeKey])).length;
  const schoolOffice = offices.find((o) => o.schoolFinance?.totalRevenue);
  const tightestOffice = offices
    .filter((o) => o.marginVotes !== null && o.marginVotes > 0)
    .sort((a, b) => (a.marginVotes ?? Infinity) - (b.marginVotes ?? Infinity))[0];

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-12">
      {/* Top Street Draft Header */}
      <div className="civic-rule-top pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-[#465872]">
            <span className="text-[#B91C1C]">★</span> Your Ballot Draft Board ·{" "}
            {location.tractName || "Census Geocoded"}
            {location.congressionalDistrict
              ? ` · ${location.state}-${location.congressionalDistrict === "00" ? "AL" : location.congressionalDistrict}`
              : ""}
            {location.stateSenateDistrict ? ` · SD-${location.stateSenateDistrict}` : ""}
            {location.stateHouseDistrict ? ` · HD-${location.stateHouseDistrict}` : ""}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            {onSwitchToSwipe && (
              <button
                type="button"
                onClick={onSwitchToSwipe}
                className="btn-arcade-blue inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-extrabold cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                Back to Swipe Deck
              </button>
            )}
            {voterLinks?.checkRegistrationUrl && (
              <a
                href={voterLinks.checkRegistrationUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#163766] underline decoration-[#B8C7DC] underline-offset-4 hover:text-[#E11D48] hover:decoration-[#E11D48]"
              >
                Check {location.state} registration
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={onChangeAddress}
              className="font-semibold text-[#0B1F3A] underline decoration-[#0B1F3A] underline-offset-4 hover:text-[#E11D48] hover:decoration-[#E11D48] cursor-pointer"
            >
              Change street
            </button>
          </div>
        </div>

        <h1 className="mt-4 font-editorial text-[2.1rem] font-normal leading-[1.12] tracking-[-0.025em] text-[#0B1F3A] sm:text-[2.7rem]">
          {location.matchedAddress}
        </h1>

        <p className="mt-3 max-w-2xl text-[15px] leading-[1.65] text-[#35465E]">
          <strong className="font-semibold text-[#0B1F3A]">{offices.length} seats</strong> govern
          this street
          {schoolOffice?.schoolFinance?.totalRevenue ? (
            <>
              : your local school board controls{" "}
              <strong className="font-semibold text-[#0B1F3A]">
                {formatUsdCompact(schoolOffice.schoolFinance.totalRevenue)}
              </strong>{" "}
              a year
              {tightestOffice ? (
                <>
                  , and your closest indexed margin is{" "}
                  <strong className="font-semibold text-[#B91C1C]">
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
              <strong className="font-semibold text-[#B91C1C]">
                {formatNum(tightestOffice.marginVotes)} votes
              </strong>{" "}
              ({OFFICE_TYPE_LABEL[tightestOffice.officeType]}).
            </>
          ) : (
            "."
          )}{" "}
          Open any seat below to scout every candidate&apos;s real stats, draft your pick, or hold
          out for proof of work.
        </p>

        {/* Personal Ballot Roster Progress Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-[#D5DDE7] bg-white px-5 py-4 shadow-[0_2px_10px_rgba(11,31,58,0.04)]">
          <div>
            <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
              Your Shareable Ballot Roster (&ldquo;Who Are You Voting For?&rdquo;)
            </div>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="font-editorial text-[22px] font-medium text-[#0B1F3A]">
                {draftedInStreet} of {offices.length} seats drafted
              </span>
              <span className="text-[12px] text-[#6C7D96]">
                {draftedInStreet === 0
                  ? "Click any seat below to scout candidates & draft your pick"
                  : "Ready to publish a clean roster link & PNG card for friends"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenRosterShare}
            disabled={draftedInStreet === 0}
            className="inline-flex items-center gap-2 bg-[#0B1F3A] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#B91C1C] disabled:opacity-35 cursor-pointer shrink-0"
          >
            Share My Ballot Roster
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Quiet Filter Bar */}
        <div className="mt-6 flex flex-wrap items-center gap-6 border-y border-[#D5DDE7] py-3 text-[13px]">
          {(["all", "local", "state", "national"] as const).map((t) => {
            const count =
              t === "all" ? offices.length : offices.filter((o) => o.tier === t).length;
            const label = t === "all" ? "All Seats" : TIER_META[t].label;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTierFilter(t)}
                className={`transition cursor-pointer ${
                  tierFilter === t
                    ? "font-semibold text-[#0B1F3A] underline decoration-[#B91C1C] decoration-2 underline-offset-8"
                    : "text-[#465872] hover:text-[#0B1F3A]"
                }`}
              >
                {label}{" "}
                <span className="font-mono-num text-[11px] text-[#6C7D96]">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Draft Board Ledger */}
      <div className="mt-10 space-y-12">
        {visibleTiers.map((tier) => {
          const group = offices.filter((o) => o.tier === tier);
          if (group.length === 0) return null;
          const meta = TIER_META[tier];

          return (
            <section key={tier}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#0B1F3A] pb-2.5">
                <h2 className="font-editorial text-[22px] font-medium text-[#0B1F3A]">
                  {meta.heading}
                </h2>
                <span className="text-[12px] text-[#465872]">{meta.note}</span>
              </div>

              <div className="divide-y divide-[#D5DDE7]">
                {group.map((office) => {
                  const pick = draftPicks[office.officeKey];
                  const pctBar =
                    office.thresholdPct !== null
                      ? Math.min(Math.max(office.thresholdPct, 0), 100)
                      : 0;

                  return (
                    <button
                      key={office.officeKey}
                      type="button"
                      onClick={() => onSelectOffice(office)}
                      className="group w-full py-5 text-left transition hover:bg-white px-3 -mx-3 cursor-pointer"
                    >
                      <div className="grid gap-4 sm:grid-cols-12 sm:items-center">
                        {/* Left: Seat + Draft Status + Money/Candidate Stats */}
                        <div className="sm:col-span-6">
                          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
                            <span>{OFFICE_TYPE_LABEL[office.officeType]}</span>
                            {office.candidateCount > 0 && (
                              <>
                                <span className="text-[#B8C7DC]">·</span>
                                <span className="text-[#465872]">
                                  {office.candidateCount} on record
                                </span>
                              </>
                            )}
                            {office.totalCampaignRaised ? (
                              <>
                                <span className="text-[#B8C7DC]">·</span>
                                <span className="text-[#0B1F3A] font-semibold">
                                  {formatUsdCompact(office.totalCampaignRaised)} raised
                                </span>
                              </>
                            ) : null}
                          </div>

                          <h3 className="mt-1 font-editorial text-[20px] font-medium leading-snug text-[#0B1F3A] group-hover:text-[#B91C1C] transition">
                            {office.jurisdictionName}
                          </h3>

                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#465872]">
                            {office.incumbentName ? (
                              <span>
                                {office.officeType === "president"
                                  ? `${office.electionYear || 2024} state winner: `
                                  : "Current: "}
                                <span className="text-[#0B1F3A]">{office.incumbentName}</span>
                                {office.incumbentParty ? ` (${office.incumbentParty})` : ""}
                              </span>
                            ) : (
                              <span>Local seat — open to scout &amp; set contract</span>
                            )}
                          </div>

                          {pick && (
                            <div className="mt-2 inline-flex items-center gap-1.5 font-mono-num text-[11px] font-medium">
                              {pick.candidateName === "HOLDING_OUT" ? (
                                <span className="text-[#B91C1C]">
                                  ● Holding out — waiting for proof of work
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#1D4ED8]">
                                  <Check className="h-3.5 w-3.5" />
                                  Drafted: {pick.candidateName}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Middle: Swing Margin OR Real School Budget */}
                        <div className="sm:col-span-4">
                          {office.marginVotes !== null ? (
                            <div>
                              <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6C7D96]">
                                Swing Margin ({office.electionYear})
                              </div>
                              <div className="mt-0.5 font-mono-num text-[18px] font-semibold text-[#B91C1C]">
                                {formatNum(office.marginVotes)}{" "}
                                <span className="text-[12px] font-normal text-[#465872]">
                                  {office.marginVotes === 1 ? "vote" : "votes"}
                                  {office.marginPct !== null ? ` (${office.marginPct}%)` : ""}
                                </span>
                              </div>
                              <div className="mt-2 h-[3px] w-full bg-[#E2E8F0] relative">
                                <div
                                  className="h-full bg-[#163766]"
                                  style={{ width: `${pctBar}%` }}
                                />
                                <div
                                  className="absolute top-0 bottom-0 w-px bg-[#B91C1C]/70"
                                  style={{ left: "85%" }}
                                />
                              </div>
                              <div className="mt-1 font-mono-num text-[11px] text-[#6C7D96]">
                                {formatNum(office.verifiedBlocCount)} pledged of{" "}
                                {formatNum(office.marginVotes)}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#6C7D96]">
                                {office.schoolFinance?.totalRevenue
                                  ? "Annual District Budget"
                                  : "Local Margin Record"}
                              </div>
                              {office.schoolFinance?.totalRevenue ? (
                                <div className="mt-0.5 font-mono-num text-[18px] font-semibold text-[#0B1F3A]">
                                  {formatUsdCompact(office.schoolFinance.totalRevenue)}
                                </div>
                              ) : (
                                <div className="mt-1 text-[14px] italic font-editorial text-[#6C7D96]">
                                  Local canvass not yet indexed
                                </div>
                              )}
                              <div className="mt-1 font-mono-num text-[11px] text-[#6C7D96]">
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
                          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0B1F3A] group-hover:text-[#B91C1C]">
                            {pick ? "Edit pick" : "Scout & draft"}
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
