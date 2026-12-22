import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Flame,
  LayoutList,
  Layers,
  Loader2,
  RotateCcw,
  Star,
  X,
} from "lucide-react";
import type {
  DeckCandidateCard,
  GeocodedLocation,
  PowerStackOffice,
  RosterPick,
  Tier,
} from "../../shared/types";
import {
  enrichCandidateCard,
  formatNum,
  formatUsdCompact,
  OFFICE_TYPE_LABEL,
} from "../lib/api";
import { CandidateAvatar } from "./CandidateAvatar";
import { getFirstName, InlineCandidateChat } from "./InlineCandidateChat";

interface SwipeBallotDeckProps {
  location: GeocodedLocation;
  offices: PowerStackOffice[];
  cards: DeckCandidateCard[];
  deckLoading: boolean;
  draftPicks: Record<string, RosterPick>;
  streakCount: number;
  onCardEnriched: (
    cardId: string,
    patch: {
      photoUrl: string | null;
      topPolicies: string[];
      policySource: string | null;
      bioSnippet: string | null;
    }
  ) => void;
  onDraftCard: (card: DeckCandidateCard) => void;
  onHoldOutSeat: (office: PowerStackOffice) => void;
  onOpenDossier: (office: PowerStackOffice) => void;
  onSwitchToList: () => void;
  onFinishBallot: () => void;
  onChangeAddress: () => void;
  onIncrementStreak: () => void;
}

interface HistoryEntry {
  seatIndex: number;
  candidateOffset: number;
}

const TIER_BADGE: Record<Tier, { label: string; bg: string }> = {
  local: { label: "LOCAL", bg: "bg-[#E11D48]" },
  state: { label: "STATE", bg: "bg-[#2563EB]" },
  national: { label: "FEDERAL", bg: "bg-[#0B1F3A]" },
};

function partyBadgeStyle(party: string): string {
  const p = party.toLowerCase();
  if (p.includes("dem") || p === "d") return "bg-[#2563EB] text-white";
  if (p.includes("rep") || p === "r") return "bg-[#E11D48] text-white";
  return "bg-white/20 text-white backdrop-blur-xs";
}

export function SwipeBallotDeck({
  location,
  offices,
  cards,
  deckLoading,
  draftPicks,
  streakCount,
  onCardEnriched,
  onDraftCard,
  onHoldOutSeat,
  onOpenDossier,
  onSwitchToList,
  onFinishBallot,
  onChangeAddress,
  onIncrementStreak,
}: SwipeBallotDeckProps) {
  // Group cards by officeKey
  const cardsByOffice = useMemo(() => {
    const map = new Map<string, DeckCandidateCard[]>();
    for (const c of cards) {
      const list = map.get(c.officeKey) || [];
      list.push(c);
      map.set(c.officeKey, list);
    }
    return map;
  }, [cards]);

  // Order seats so real named politicians with faces appear FIRST (Local named -> State -> Federal -> Open Local Boards)
  const orderedOffices = useMemo(() => {
    if (cards.length === 0) return offices;
    const named: PowerStackOffice[] = [];
    const seatOnly: PowerStackOffice[] = [];
    for (const o of offices) {
      const cList = cardsByOffice.get(o.officeKey) || [];
      const hasNamed = cList.some((c) => !c.isSeatOnlyCard);
      if (hasNamed) named.push(o);
      else seatOnly.push(o);
    }
    return [...named, ...seatOnly];
  }, [offices, cards.length, cardsByOffice]);

  const [seatIndex, setSeatIndex] = useState(0);
  const [candidateOffset, setCandidateOffset] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string; tone: "blue" | "red" } | null>(
    null
  );
  const [enrichingIds, setEnrichingIds] = useState<Record<string, boolean>>({});
  const enrichedAttemptedRef = useRef<Set<string>>(new Set());

  // Drag / Swipe Physics State
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flyOutDir, setFlyOutDir] = useState<"left" | "right" | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setSeatIndex(0);
    setCandidateOffset(0);
    setHistory([]);
    setDragX(0);
    setDragY(0);
    setFlyOutDir(null);
    enrichedAttemptedRef.current.clear();
  }, [location.matchedAddress]);

  const currentOffice = orderedOffices[seatIndex] || null;
  const seatCards = currentOffice ? cardsByOffice.get(currentOffice.officeKey) || [] : [];
  const activeCard = seatCards[candidateOffset] || seatCards[0] || null;

  // Automatically enrich active card + prefetch next 2 seats for instant real photos & 3 main policies!
  useEffect(() => {
    const targets: DeckCandidateCard[] = [];
    if (activeCard && !activeCard.isSeatOnlyCard) targets.push(activeCard);

    // Next candidate in current seat
    if (seatCards[candidateOffset + 1] && !seatCards[candidateOffset + 1].isSeatOnlyCard) {
      targets.push(seatCards[candidateOffset + 1]);
    }
    // First candidate of next 2 seats
    for (let look = 1; look <= 2; look++) {
      const nextOff = orderedOffices[seatIndex + look];
      if (!nextOff) continue;
      const nc = (cardsByOffice.get(nextOff.officeKey) || [])[0];
      if (nc && !nc.isSeatOnlyCard) targets.push(nc);
    }

    for (const target of targets) {
      const needsEnrich = target.topPolicies.length === 0 || !target.photoUrl;
      if (!needsEnrich || enrichedAttemptedRef.current.has(target.id)) continue;
      enrichedAttemptedRef.current.add(target.id);
      setEnrichingIds((prev) => ({ ...prev, [target.id]: true }));
      enrichCandidateCard(target)
        .then((res) => {
          onCardEnriched(target.id, res);
        })
        .catch(() => {})
        .finally(() => {
          setEnrichingIds((prev) => {
            const copy = { ...prev };
            delete copy[target.id];
            return copy;
          });
        });
    }
  }, [activeCard, candidateOffset, cardsByOffice, onCardEnriched, orderedOffices, seatCards, seatIndex]);

  const decidedCount = useMemo(
    () => orderedOffices.filter((o) => Boolean(draftPicks[o.officeKey])).length,
    [orderedOffices, draftPicks]
  );

  const draftedNamedCount = useMemo(
    () =>
      orderedOffices.filter(
        (o) => draftPicks[o.officeKey] && draftPicks[o.officeKey].candidateName !== "HOLDING_OUT"
      ).length,
    [orderedOffices, draftPicks]
  );

  const progressPct =
    orderedOffices.length > 0
      ? Math.min(
          100,
          Math.round(
            ((seatIndex + (decidedCount === orderedOffices.length ? 1 : 0)) /
              orderedOffices.length) *
              100
          )
        )
      : 0;

  const showToast = useCallback((text: string, tone: "blue" | "red") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const advanceToNextSeat = useCallback(
    (nextSeatIdx: number) => {
      if (nextSeatIdx >= orderedOffices.length) {
        onFinishBallot();
      } else {
        setSeatIndex(nextSeatIdx);
        setCandidateOffset(0);
      }
    },
    [orderedOffices.length, onFinishBallot]
  );

  const commitDraft = useCallback(() => {
    if (!currentOffice || !activeCard || flyOutDir) return;
    setFlyOutDir("right");
    setHistory((h) => [...h, { seatIndex, candidateOffset }]);
    onIncrementStreak();

    if (activeCard.isSeatOnlyCard) {
      onHoldOutSeat(currentOffice);
      showToast("Flagged local seat for contract!", "blue");
    } else {
      onDraftCard(activeCard);
      showToast(`★ Drafted ${getFirstName(activeCard.candidateName)}!`, "blue");
    }

    setTimeout(() => {
      setFlyOutDir(null);
      setDragX(0);
      setDragY(0);
      advanceToNextSeat(seatIndex + 1);
    }, 220);
  }, [
    activeCard,
    advanceToNextSeat,
    candidateOffset,
    currentOffice,
    flyOutDir,
    onDraftCard,
    onHoldOutSeat,
    onIncrementStreak,
    seatIndex,
    showToast,
  ]);

  const commitPass = useCallback(() => {
    if (!currentOffice || !activeCard || flyOutDir) return;
    setFlyOutDir("left");
    setHistory((h) => [...h, { seatIndex, candidateOffset }]);
    onIncrementStreak();

    const hasMoreInSeat = !activeCard.isSeatOnlyCard && candidateOffset + 1 < seatCards.length;
    if (hasMoreInSeat) {
      showToast("Next contender on this seat →", "red");
    } else {
      onHoldOutSeat(currentOffice);
      showToast("Holding out on this seat", "red");
    }

    setTimeout(() => {
      setFlyOutDir(null);
      setDragX(0);
      setDragY(0);
      if (hasMoreInSeat) {
        setCandidateOffset((idx) => idx + 1);
      } else {
        advanceToNextSeat(seatIndex + 1);
      }
    }, 220);
  }, [
    activeCard,
    advanceToNextSeat,
    candidateOffset,
    currentOffice,
    flyOutDir,
    onHoldOutSeat,
    onIncrementStreak,
    seatCards.length,
    seatIndex,
    showToast,
  ]);

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setSeatIndex(prev.seatIndex);
    setCandidateOffset(prev.candidateOffset);
    setDragX(0);
    setDragY(0);
    setFlyOutDir(null);
  }, [history]);

  // Keyboard shortcuts (ignored while typing inside the live inline chat input!)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        commitPass();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        commitDraft();
      } else if ((e.key === "u" || e.key === "U") && history.length > 0) {
        e.preventDefault();
        handleUndo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitDraft, commitPass, handleUndo, history.length]);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a")) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !pointerStartRef.current) return;
    setDragX(e.clientX - pointerStartRef.current.x);
    setDragY((e.clientY - pointerStartRef.current.y) * 0.22);
  }

  function handlePointerUp() {
    if (!isDragging) return;
    setIsDragging(false);
    pointerStartRef.current = null;
    if (dragX > 95) {
      commitDraft();
    } else if (dragX < -95) {
      commitPass();
    } else {
      setDragX(0);
      setDragY(0);
    }
  }

  const cardTransform =
    flyOutDir === "right"
      ? "translateX(130%) rotate(14deg)"
      : flyOutDir === "left"
        ? "translateX(-130%) rotate(-14deg)"
        : `translateX(${dragX}px) translateY(${dragY}px) rotate(${dragX * 0.04}deg)`;

  const draftStampOpacity =
    flyOutDir === "right" ? 1 : Math.min(1, Math.max(0, (dragX - 30) / 80));
  const passStampOpacity =
    flyOutDir === "left" ? 1 : Math.min(1, Math.max(0, (-dragX - 30) / 80));

  const cityShort = location.placeName
    ? `${location.placeName.replace(/\s+(city|town|village)$/i, "")}, ${location.state}`
    : `${location.countyName || location.stateName}, ${location.state}`;

  const isEnrichingActive = activeCard ? Boolean(enrichingIds[activeCard.id]) : false;

  return (
    <div className="neo-patriotic-bg min-h-[calc(100vh-70px)] pb-10">
      <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-8 sm:pt-5">
        {/* TOP COMPACT BAR */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#DCE4F0] px-3 py-1 text-[12px] font-bold text-[#0B1F3A] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
              {cityShort}
            </span>
            <button
              type="button"
              onClick={onChangeAddress}
              className="text-[12px] font-bold text-[#6C7F99] hover:text-[#E11D48] underline underline-offset-4 cursor-pointer"
            >
              Change street
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-full bg-white border-2 border-[#DCE4F0] p-0.5 shadow-2xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A] px-3 py-1 text-[12px] font-bold text-white">
                <Layers className="h-3.5 w-3.5" />
                Swipe Deck
              </span>
              <button
                type="button"
                onClick={onSwitchToList}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold text-[#475B78] hover:text-[#0B1F3A] cursor-pointer"
              >
                <LayoutList className="h-3.5 w-3.5" />
                Full List
              </button>
            </div>

            {decidedCount > 0 && (
              <button
                type="button"
                onClick={onFinishBallot}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-3.5 py-1.5 text-[12px] font-extrabold text-white shadow-sm hover:bg-[#1D4ED8] cursor-pointer"
              >
                View Ballot ({decidedCount}/{orderedOffices.length})
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* SLIM DUOLINGO PROGRESS BAR + SEAT PILLS */}
        <div className="mt-3 rounded-2xl bg-white border-2 border-[#DCE4F0] px-4 py-2.5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-2">
              <span className="font-mono-num font-extrabold uppercase tracking-wider text-[#0B1F3A]">
                Seat {Math.min(seatIndex + 1, orderedOffices.length)} of {orderedOffices.length}
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#475B78]">
                Swipe left/right &amp; talk directly to AI-them
              </span>
            </div>

            <div className="flex items-center gap-3 font-mono-num font-bold">
              <span className="inline-flex items-center gap-1 text-[#2563EB]">
                <Star className="h-3.5 w-3.5 fill-[#2563EB]" />
                {draftedNamedCount} Drafted
              </span>
              <span className="inline-flex items-center gap-1 text-[#E11D48]">
                <Flame className="h-3.5 w-3.5 fill-[#E11D48]" />
                {streakCount} Streak
              </span>
            </div>
          </div>

          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E8EEF6]">
            <div
              className="h-full rounded-full patriotic-stripe transition-all duration-300"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {orderedOffices.map((o, idx) => {
              const pick = draftPicks[o.officeKey];
              const isCurrent = idx === seatIndex;
              return (
                <button
                  key={o.officeKey}
                  type="button"
                  onClick={() => {
                    setSeatIndex(idx);
                    setCandidateOffset(0);
                  }}
                  title={`${OFFICE_TYPE_LABEL[o.officeType]} — ${o.jurisdictionName}`}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition cursor-pointer ${
                    isCurrent
                      ? "bg-[#0B1F3A] text-white shadow-xs ring-2 ring-[#2563EB]/30"
                      : pick
                        ? pick.candidateName === "HOLDING_OUT"
                          ? "bg-[#FFF1F2] text-[#BE123C] border border-[#FECDD3]"
                          : "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]"
                        : "bg-[#F4F7FB] text-[#6C7F99] hover:bg-[#E2E8F0] hover:text-[#0B1F3A]"
                  }`}
                >
                  {pick && pick.candidateName !== "HOLDING_OUT" && (
                    <Check className="h-3 w-3 stroke-[3]" />
                  )}
                  <span>{OFFICE_TYPE_LABEL[o.officeType]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* MAIN 2-COLUMN SPLIT STAGE: LEFT = PHOTO SWIPE CARD, RIGHT = ALWAYS-OPEN TALK TO AI THEM */}
        {deckLoading || !activeCard || !currentOffice ? (
          <div className="mt-5 flex min-h-[460px] flex-col items-center justify-center rounded-3xl bg-white border-2 border-[#DCE4F0] p-10 text-center shadow-lg">
            <Loader2 className="h-9 w-9 animate-spin text-[#2563EB]" />
            <p className="mt-4 font-display text-[18px] font-extrabold text-[#0B1F3A]">
              Loading your street&apos;s candidates &amp; official portraits…
            </p>
            <p className="mt-1 text-[13px] text-[#6C7F99]">
              Pulling real photos, FEC fundraising, 119th Congress bills &amp; voting records
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* LEFT COLUMN: TINDER PHOTO CARD + 3 MAIN POLICIES + PASS/DRAFT DOCK */}
            <div className="relative lg:col-span-6 flex flex-col">
              {/* Floating Toast Feedback */}
              {toast && (
                <div
                  key={toast.id}
                  className={`animate-toast pointer-events-none absolute -top-3.5 left-1/2 z-30 rounded-full px-4 py-1.5 font-display text-[13px] font-extrabold text-white shadow-lg ${
                    toast.tone === "blue" ? "bg-[#2563EB]" : "bg-[#E11D48]"
                  }`}
                >
                  {toast.text}
                </div>
              )}

              <div className="select-none flex-1 flex flex-col">
                {/* Stacked Card Container (wraps ONLY the swipe card!) */}
                <div className="relative flex-1 flex flex-col">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-6 -bottom-3 h-10 rounded-3xl bg-[#DBEAFE] border-2 border-[#BFDBFE] -rotate-1"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3 -bottom-1.5 h-10 rounded-3xl bg-white border-2 border-[#DCE4F0] rotate-1"
                  />

                  {/* ACTIVE PHOTO SWIPE CARD */}
                  <div
                    key={activeCard.id}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    style={{
                      transform: cardTransform,
                      transition: isDragging
                        ? "none"
                        : "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
                      touchAction: "pan-y",
                    }}
                    className="animate-card-in relative flex-1 flex flex-col cursor-grab active:cursor-grabbing overflow-hidden rounded-3xl bg-white border-2 border-[#0B1F3A] shadow-[0_18px_44px_rgba(11,31,58,0.13)]"
                  >
                    {/* Live Drag Stamps */}
                    {draftStampOpacity > 0.05 && (
                      <div
                        style={{ opacity: draftStampOpacity }}
                        className="pointer-events-none absolute top-14 left-5 z-30 -rotate-12 rounded-2xl border-4 border-[#2563EB] bg-white/95 px-4 py-1.5 font-display text-[24px] font-extrabold tracking-wider text-[#2563EB] shadow-lg"
                      >
                        ★ DRAFT
                      </div>
                    )}
                    {passStampOpacity > 0.05 && (
                      <div
                        style={{ opacity: passStampOpacity }}
                        className="pointer-events-none absolute top-14 right-5 z-30 rotate-12 rounded-2xl border-4 border-[#E11D48] bg-white/95 px-4 py-1.5 font-display text-[24px] font-extrabold tracking-wider text-[#E11D48] shadow-lg"
                      >
                        ✕ PASS
                      </div>
                    )}

                    {/* MAGAZINE-GRADE PORTRAIT + IDENTITY HEADER (Zero Cropped Heads!) */}
                    <div className="bg-[#0B1F3A] text-white shrink-0">
                      <div className="flex items-stretch">
                        {/* Vertical Uncropped Official Portrait Frame */}
                        <div className="relative w-[148px] sm:w-[166px] h-[196px] sm:h-[208px] shrink-0">
                          <CandidateAvatar
                            name={activeCard.candidateName}
                            party={activeCard.party}
                            photoUrl={activeCard.photoUrl}
                            isSeatOnly={activeCard.isSeatOnlyCard}
                            variant="hero"
                            className="h-full w-full"
                          />
                          {!activeCard.isSeatOnlyCard && activeCard.totalCandidatesInSeat > 1 && (
                            <span className="absolute bottom-2.5 left-2.5 z-20 rounded-full bg-[#0B1F3A]/85 backdrop-blur-xs border border-white/20 px-2 py-0.5 font-mono-num text-[10px] font-bold text-white">
                              {activeCard.candidateIndex + 1}/{activeCard.totalCandidatesInSeat}
                            </span>
                          )}
                        </div>

                        {/* Right Header Identity + Margin */}
                        <div className="flex-1 min-w-0 p-4 flex flex-col justify-between">
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-white whitespace-nowrap ${
                                  TIER_BADGE[activeCard.tier].bg
                                }`}
                              >
                                {TIER_BADGE[activeCard.tier].label} ·{" "}
                                {OFFICE_TYPE_LABEL[activeCard.officeType]}
                              </span>

                              {activeCard.marginVotes !== null ? (
                                <span className="rounded-full bg-[#E11D48] px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white whitespace-nowrap">
                                  Swing: {formatNum(activeCard.marginVotes)}
                                </span>
                              ) : activeCard.schoolFinance?.totalRevenue ? (
                                <span className="rounded-full bg-[#2563EB] px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white whitespace-nowrap">
                                  {formatUsdCompact(activeCard.schoolFinance.totalRevenue)}/yr
                                </span>
                              ) : null}
                            </div>

                            <h2 className="mt-2.5 font-display text-[23px] sm:text-[26px] font-extrabold leading-[1.08] tracking-tight text-white">
                              {activeCard.candidateName}
                            </h2>

                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold uppercase whitespace-nowrap ${partyBadgeStyle(
                                  activeCard.party
                                )}`}
                              >
                                {activeCard.party}
                              </span>
                              <span className="rounded-full bg-white/12 px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#DBEAFE] whitespace-nowrap">
                                {activeCard.role === "incumbent"
                                  ? activeCard.officeType === "president"
                                    ? `${activeCard.electionYear || 2024} Winner`
                                    : "Current Holder"
                                  : activeCard.role === "filed_2026"
                                    ? "2026 Challenger"
                                    : activeCard.role === "open_seat"
                                      ? "Local Board"
                                      : "Contender"}
                              </span>
                            </div>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-white/12 text-[12px] font-semibold text-[#CBD5E1] leading-snug">
                            <div className="truncate text-white/95">
                              {activeCard.jurisdictionName}
                            </div>
                            {activeCard.lastVotes !== null && (
                              <div className="mt-0.5 font-mono-num text-[11px] text-[#93C5FD]">
                                {formatNum(activeCard.lastVotes)} votes ({activeCard.electionYear})
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="h-[3px] w-full patriotic-stripe" />
                    </div>

                    {/* CARD BODY: 3 MAIN POLICIES / CAUSES + COMPACT REAL STATS */}
                    <div className="flex-1 flex flex-col justify-between p-4 sm:p-5">
                      {/* 3 MAIN POLICIES THEY WANT TO PASS OR CAUSES THEY CARE ABOUT */}
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#0B1F3A]">
                            ★ 3 Main Policies &amp; Causes
                          </span>
                          <span className="font-mono-num text-[10px] font-semibold text-[#6C7F99] truncate">
                            {activeCard.policySource ||
                              (isEnrichingActive ? "Reading public record…" : "Official Record")}
                          </span>
                        </div>

                        <div className="mt-2.5 space-y-2">
                          {activeCard.topPolicies.length > 0 ? (
                            activeCard.topPolicies.slice(0, 3).map((policy, idx) => (
                              <div
                                key={idx}
                                className="flex items-start gap-2.5 rounded-xl bg-[#F4F7FB] border border-[#DCE4F0] px-3 py-2"
                              >
                                <span
                                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono-num text-[10px] font-extrabold text-white ${
                                    idx === 0
                                      ? "bg-[#2563EB]"
                                      : idx === 1
                                        ? "bg-[#0B1F3A]"
                                        : "bg-[#E11D48]"
                                  }`}
                                >
                                  {idx + 1}
                                </span>
                                <span className="text-[13px] font-bold leading-snug text-[#0B1F3A]">
                                  {policy}
                                </span>
                              </div>
                            ))
                          ) : isEnrichingActive ? (
                            <div className="space-y-2">
                              {[1, 2, 3].map((n) => (
                                <div
                                  key={n}
                                  className="h-9 w-full animate-pulse rounded-xl bg-[#EEF3FA]"
                                />
                              ))}
                            </div>
                          ) : (
                            <div className="rounded-xl bg-[#F8FAFC] border border-[#DCE4F0] px-3.5 py-2.5 text-[12px] font-medium text-[#475B78]">
                              No public policy slate indexed yet for this candidate. Ask{" "}
                              <strong className="text-[#0B1F3A]">
                                AI {getFirstName(activeCard.candidateName)}
                              </strong>{" "}
                              on the right or open the dossier to demand a 3-article contract.
                            </div>
                          )}
                        </div>
                      </div>

                      {/* COMPACT REAL-RECORD NUMBERS STRIP */}
                      <div className="mt-4 grid grid-cols-4 gap-1.5 text-center">
                        <div className="rounded-xl bg-[#F4F7FB] border border-[#DCE4F0] px-2 py-2">
                          <div className="font-mono-num text-[9px] font-bold uppercase text-[#6C7F99]">
                            {activeCard.schoolFinance?.totalRevenue &&
                            activeCard.totalReceipts === null
                              ? "Budget"
                              : "Raised"}
                          </div>
                          <div className="mt-0.5 font-mono-num text-[13px] font-extrabold text-[#0B1F3A] truncate">
                            {activeCard.totalReceipts !== null
                              ? formatUsdCompact(activeCard.totalReceipts)
                              : activeCard.schoolFinance?.totalRevenue
                                ? formatUsdCompact(activeCard.schoolFinance.totalRevenue)
                                : "Local"}
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-2 py-2">
                          <div className="font-mono-num text-[9px] font-bold uppercase text-[#BE123C]">
                            PAC Ads
                          </div>
                          <div className="mt-0.5 font-mono-num text-[13px] font-extrabold text-[#E11D48] truncate">
                            {activeCard.pacSupportSpend + activeCard.pacOpposeSpend > 0
                              ? formatUsdCompact(
                                  activeCard.pacSupportSpend + activeCard.pacOpposeSpend
                                )
                              : "$0"}
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-2">
                          <div className="font-mono-num text-[9px] font-bold uppercase text-[#1D4ED8]">
                            {activeCard.attendancePct !== null ? "Showed Up" : "Bloc"}
                          </div>
                          <div className="mt-0.5 font-mono-num text-[13px] font-extrabold text-[#1E40AF] truncate">
                            {activeCard.attendancePct !== null
                              ? `${activeCard.attendancePct}%`
                              : `${formatNum(activeCard.verifiedBlocCount)}`}
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#F4F7FB] border border-[#DCE4F0] px-2 py-2">
                          <div className="font-mono-num text-[9px] font-bold uppercase text-[#6C7F99]">
                            Town Hall
                          </div>
                          <div
                            className={`mt-0.5 font-mono-num text-[12px] font-extrabold truncate ${
                              activeCard.weeklyTownHallPledged
                                ? "text-[#2563EB]"
                                : "text-[#E11D48]"
                            }`}
                          >
                            {activeCard.weeklyTownHallPledged ? "✓ Weekly" : "None yet"}
                          </div>
                        </div>
                      </div>

                      {/* Footer Utility Links */}
                      <div className="mt-3 flex items-center justify-between text-[12px]">
                        <button
                          type="button"
                          disabled={history.length === 0}
                          onClick={handleUndo}
                          className="inline-flex items-center gap-1 font-bold text-[#6C7F99] hover:text-[#0B1F3A] disabled:opacity-30 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Undo
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenDossier(currentOffice)}
                          className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:text-[#0B1F3A] cursor-pointer"
                        >
                          Full Dossier &amp; 60s Brief
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* BIG TACTILE 2-BUTTON PASS / DRAFT DOCK */}
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={commitPass}
                    className="btn-arcade-red flex items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-[15px] font-extrabold uppercase tracking-wider cursor-pointer shadow-md"
                  >
                    <X className="h-5 w-5 stroke-[3]" />
                    {activeCard.isSeatOnlyCard ? "Skip Seat" : "Pass"}
                  </button>

                  <button
                    type="button"
                    onClick={commitDraft}
                    className="btn-arcade-blue flex items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-[15px] font-extrabold uppercase tracking-wider cursor-pointer shadow-md"
                  >
                    <Star className="h-5 w-5 fill-white text-white" />
                    {activeCard.isSeatOnlyCard
                      ? "Flag Priority"
                      : `Draft ${getFirstName(activeCard.candidateName)}`}
                  </button>
                </div>

                <div className="mt-2 text-center font-mono-num text-[11px] font-semibold text-[#6C7F99]">
                  Drag photo card or press{" "}
                  <kbd className="rounded bg-white border border-[#CBD5E1] px-1.5 py-0.5 text-[#0B1F3A]">
                    ←
                  </kbd>{" "}
                  Pass ·{" "}
                  <kbd className="rounded bg-white border border-[#CBD5E1] px-1.5 py-0.5 text-[#0B1F3A]">
                    →
                  </kbd>{" "}
                  Draft
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: LIVE "TALK TO AI [THEM]" CHAT — ALREADY OPEN & READY! */}
            <div className="lg:col-span-6 flex flex-col">
              <InlineCandidateChat
                card={activeCard}
                streetSummary={location.matchedAddress}
                className="flex-1 min-h-[480px]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
