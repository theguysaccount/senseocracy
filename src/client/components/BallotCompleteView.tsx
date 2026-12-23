import {
  ArrowRight,
  Check,
  ExternalLink,
  Flame,
  LayoutList,
  MessageCircle,
  RotateCcw,
  Share2,
  Star,
} from "lucide-react";
import type {
  DeckCandidateCard,
  GeocodedLocation,
  PowerStackOffice,
  RosterPick,
  Tier,
  VoterLinks,
} from "../../shared/types";
import { formatNum, OFFICE_TYPE_LABEL, TIER_META } from "../lib/api";
import { CandidateAvatar } from "./CandidateAvatar";
import { getFirstName } from "./InlineCandidateChat";

interface BallotCompleteViewProps {
  location: GeocodedLocation;
  offices: PowerStackOffice[];
  cards: DeckCandidateCard[];
  draftPicks: Record<string, RosterPick>;
  streakCount: number;
  voterLinks: VoterLinks | null;
  onShareRoster: () => void;
  onResumeSwiping: () => void;
  onViewList: () => void;
  onOpenDossier: (office: PowerStackOffice) => void;
  onOpenChat: (card: DeckCandidateCard) => void;
  onChangeAddress: () => void;
}

const TIER_ORDER: Tier[] = ["local", "state", "national"];

export function BallotCompleteView({
  location,
  offices,
  cards,
  draftPicks,
  streakCount,
  voterLinks,
  onShareRoster,
  onResumeSwiping,
  onViewList,
  onOpenDossier,
  onOpenChat,
  onChangeAddress,
}: BallotCompleteViewProps) {
  const streetPicks = offices
    .map((o) => draftPicks[o.officeKey])
    .filter((p): p is RosterPick => Boolean(p));

  const draftedNamed = streetPicks.filter((p) => p.candidateName !== "HOLDING_OUT");
  const holdingOut = streetPicks.filter((p) => p.candidateName === "HOLDING_OUT");
  const tightestSeat = offices
    .filter((o) => o.marginVotes !== null && o.marginVotes > 0)
    .sort((a, b) => (a.marginVotes ?? Infinity) - (b.marginVotes ?? Infinity))[0];

  const findCardForOffice = (officeKey: string, pickedName?: string): DeckCandidateCard | null => {
    if (pickedName && pickedName !== "HOLDING_OUT") {
      const exact = cards.find(
        (c) => c.officeKey === officeKey && c.candidateName === pickedName
      );
      if (exact) return exact;
    }
    return cards.find((c) => c.officeKey === officeKey) || null;
  };

  return (
    <div className="neo-patriotic-bg min-h-[calc(100vh-70px)] pb-16">
      <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-8 sm:pt-10">
        {/* CELEBRATION BANNER */}
        <div className="overflow-hidden rounded-3xl bg-[#0B1F3A] text-white shadow-[0_22px_54px_rgba(11,31,58,0.18)] border-2 border-[#0B1F3A]">
          <div className="h-2 w-full patriotic-stripe" />
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3 py-1 font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#93C5FD]">
                <Star className="h-3.5 w-3.5 fill-[#FB7185] text-[#FB7185]" />
                Your Street Ballot Roster
              </div>
              {streakCount > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E11D48] px-3 py-1 font-mono-num text-[12px] font-extrabold text-white">
                  <Flame className="h-3.5 w-3.5 fill-white" />
                  {streakCount} Swipe Streak
                </span>
              )}
            </div>

            <h1 className="mt-4 font-display text-[2rem] font-extrabold leading-tight sm:text-[2.6rem]">
              Your ballot team is drafted.
            </h1>
            <p className="mt-2 max-w-2xl text-[15px] font-medium text-[#CBD5E1]">
              {location.matchedAddress} ·{" "}
              <strong className="text-white">
                {streetPicks.length} of {offices.length} seats decided
              </strong>
              . When friends ask &ldquo;who are you voting for?&rdquo;, text them your clean
              real-record ballot card.
            </p>

            {/* Key Gamified Summary Pills */}
            <div className="mt-5 grid grid-cols-3 gap-3 max-w-xl">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                <div className="font-mono-num text-[10px] font-bold uppercase text-[#93C5FD]">
                  Drafted
                </div>
                <div className="mt-0.5 font-mono-num text-[24px] font-extrabold text-white">
                  {draftedNamed.length}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                <div className="font-mono-num text-[10px] font-bold uppercase text-[#FDA4AF]">
                  Holding Out
                </div>
                <div className="mt-0.5 font-mono-num text-[24px] font-extrabold text-white">
                  {holdingOut.length}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                <div className="font-mono-num text-[10px] font-bold uppercase text-[#93C5FD]">
                  Tightest Margin
                </div>
                <div className="mt-0.5 font-mono-num text-[20px] font-extrabold text-white">
                  {tightestSeat ? formatNum(tightestSeat.marginVotes) : "—"}
                </div>
              </div>
            </div>

            {/* Primary CTA Row */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={streetPicks.length === 0}
                onClick={onShareRoster}
                className="btn-arcade-red inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-[15px] font-extrabold cursor-pointer disabled:opacity-40"
              >
                <Share2 className="h-4.5 w-4.5" />
                Publish &amp; Share My Ballot Card
                <ArrowRight className="h-4.5 w-4.5" />
              </button>

              <button
                type="button"
                onClick={onResumeSwiping}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/12 border border-white/25 px-4 py-3 text-[13px] font-bold text-white hover:bg-white/20 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Swipe Again
              </button>

              <button
                type="button"
                onClick={onViewList}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/12 border border-white/25 px-4 py-3 text-[13px] font-bold text-white hover:bg-white/20 cursor-pointer"
              >
                <LayoutList className="h-4 w-4" />
                Full Seat List
              </button>
            </div>
          </div>
        </div>

        {/* FULL DRAFTED LINEUP BY TIER */}
        <div className="mt-8 space-y-8">
          {TIER_ORDER.map((tier) => {
            const tierOffices = offices.filter((o) => o.tier === tier);
            if (tierOffices.length === 0) return null;
            return (
              <section key={tier}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-display text-[19px] font-extrabold text-[#0B1F3A]">
                    {TIER_META[tier].heading}
                  </h2>
                  <span className="font-mono-num text-[11px] font-bold uppercase text-[#6C7F99]">
                    {tierOffices.length} {tierOffices.length === 1 ? "seat" : "seats"}
                  </span>
                </div>

                <div className="grid gap-3">
                  {tierOffices.map((office) => {
                    const pick = draftPicks[office.officeKey];
                    const chatCard = findCardForOffice(office.officeKey, pick?.candidateName);
                    const isDrafted = Boolean(pick && pick.candidateName !== "HOLDING_OUT");
                    const isHolding = Boolean(pick && pick.candidateName === "HOLDING_OUT");

                    return (
                      <div
                        key={office.officeKey}
                        className="flex flex-col gap-3 rounded-2xl bg-white border-2 border-[#DCE4F0] p-4 shadow-2xs transition hover:border-[#2563EB]/50 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          {chatCard && (
                            <CandidateAvatar
                              name={chatCard.candidateName}
                              party={chatCard.party}
                              photoUrl={chatCard.photoUrl}
                              isSeatOnly={chatCard.isSeatOnlyCard}
                              className="h-12 w-12"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#475B78]">
                                {OFFICE_TYPE_LABEL[office.officeType]}
                              </span>
                              {office.marginVotes !== null && (
                                <span className="font-mono-num text-[11px] font-bold text-[#E11D48]">
                                  Swing: {formatNum(office.marginVotes)} votes
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-display text-[17px] font-extrabold text-[#0B1F3A] truncate">
                              {office.jurisdictionName}
                            </div>

                            <div className="mt-1.5">
                              {isDrafted && pick ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-0.5 font-mono-num text-[12px] font-extrabold text-[#1D4ED8]">
                                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                                  Drafted: {pick.candidateName}
                                </span>
                              ) : isHolding ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-3 py-0.5 font-mono-num text-[12px] font-extrabold text-[#BE123C]">
                                  ● Holding Out for Proof of Work
                                </span>
                              ) : (
                                <span className="font-mono-num text-[12px] font-semibold text-[#6C7F99]">
                                  Not swiped yet
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {chatCard && (
                            <button
                              type="button"
                              onClick={() => onOpenChat(chatCard)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3A] px-3.5 py-2 text-[12px] font-bold text-white hover:bg-[#2563EB] cursor-pointer"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              {chatCard.isSeatOnlyCard
                                ? "Ask AI Guide"
                                : `AI ${getFirstName(chatCard.candidateName)}`}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenDossier(office)}
                            className="inline-flex items-center gap-1 rounded-xl border-2 border-[#DCE4F0] bg-white px-3.5 py-2 text-[12px] font-bold text-[#0B1F3A] hover:border-[#0B1F3A] cursor-pointer"
                          >
                            Dossier
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Utility Footer */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t-2 border-[#DCE4F0] pt-6 text-[13px] font-bold text-[#475B78]">
          {voterLinks?.checkRegistrationUrl ? (
            <a
              href={voterLinks.checkRegistrationUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#2563EB] hover:underline"
            >
              Check official {location.state} voter registration
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onChangeAddress}
            className="text-[#0B1F3A] hover:text-[#E11D48] underline underline-offset-4 cursor-pointer"
          >
            Try another U.S. street address
          </button>
        </div>
      </div>
    </div>
  );
}
