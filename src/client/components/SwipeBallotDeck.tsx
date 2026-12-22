import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Building2,
  Check,
  ChevronRight,
  Flame,
  LayoutList,
  Layers,
  Loader2,
  MessageCircle,
  RotateCcw,
  ShieldAlert,
  Sparkles,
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
import { formatNum, formatUsdCompact, OFFICE_TYPE_LABEL } from "../lib/api";

interface SwipeBallotDeckProps {
  location: GeocodedLocation;
  offices: PowerStackOffice[];
  cards: DeckCandidateCard[];
  deckLoading: boolean;
  draftPicks: Record<string, RosterPick>;
  streakCount: number;
  chatOpen: boolean;
  onDraftCard: (card: DeckCandidateCard) => void;
  onHoldOutSeat: (office: PowerStackOffice) => void;
  onOpenChat: (
    card: DeckCandidateCard,
    actions: { onDraft: () => void; onPass: () => void }
  ) => void;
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

const TIER_BADGE: Record<Tier, { label: string; bg: string; text: string }> = {
  local: { label: "LOCAL SEAT", bg: "bg-[#E11D48]", text: "text-white" },
  state: { label: "STATE SEAT", bg: "bg-[#2563EB]", text: "text-white" },
  national: { label: "FEDERAL SEAT", bg: "bg-[#0B1F3A]", text: "text-white" },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getFirstName(name: string): string {
  const clean = name.trim();
  if (!clean) return "Candidate";
  const parts = clean.split(/\s+/);
  return parts[0].length <= 2 && parts[1] ? parts[1] : parts[0];
}

function partyPillColor(party: string): string {
  const p = party.toLowerCase();
  if (p.includes("dem")) return "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]";
  if (p.includes("rep")) return "bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]";
  return "bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]";
}

export function SwipeBallotDeck({
  location,
  offices,
  cards,
  deckLoading,
  draftPicks,
  streakCount,
  chatOpen,
  onDraftCard,
  onHoldOutSeat,
  onOpenChat,
  onOpenDossier,
  onSwitchToList,
  onFinishBallot,
  onChangeAddress,
  onIncrementStreak,
}: SwipeBallotDeckProps) {
  // Group deck cards by officeKey preserving Local -> State -> Federal order
  const cardsByOffice = useMemo(() => {
    const map = new Map<string, DeckCandidateCard[]>();
    for (const c of cards) {
      const list = map.get(c.officeKey) || [];
      list.push(c);
      map.set(c.officeKey, list);
    }
    return map;
  }, [cards]);

  const [seatIndex, setSeatIndex] = useState(0);
  const [candidateOffset, setCandidateOffset] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string; tone: "blue" | "red" } | null>(
    null
  );

  // Drag / Swipe Physics State
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flyOutDir, setFlyOutDir] = useState<"left" | "right" | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  // Reset indices if street changes
  useEffect(() => {
    setSeatIndex(0);
    setCandidateOffset(0);
    setHistory([]);
    setDragX(0);
    setDragY(0);
    setFlyOutDir(null);
  }, [location.matchedAddress]);

  const currentOffice = offices[seatIndex] || null;
  const seatCards = currentOffice ? cardsByOffice.get(currentOffice.officeKey) || [] : [];
  const activeCard = seatCards[candidateOffset] || seatCards[0] || null;

  const decidedCount = useMemo(
    () => offices.filter((o) => Boolean(draftPicks[o.officeKey])).length,
    [offices, draftPicks]
  );

  const draftedNamedCount = useMemo(
    () =>
      offices.filter(
        (o) => draftPicks[o.officeKey] && draftPicks[o.officeKey].candidateName !== "HOLDING_OUT"
      ).length,
    [offices, draftPicks]
  );

  const progressPct =
    offices.length > 0 ? Math.min(100, Math.round(((seatIndex + (decidedCount === offices.length ? 1 : 0)) / offices.length) * 100)) : 0;

  const showToast = useCallback((text: string, tone: "blue" | "red") => {
    setToast({ id: Date.now(), text, tone });
  }, []);

  const advanceToNextSeat = useCallback(
    (nextSeatIdx: number) => {
      if (nextSeatIdx >= offices.length) {
        onFinishBallot();
      } else {
        setSeatIndex(nextSeatIdx);
        setCandidateOffset(0);
      }
    },
    [offices.length, onFinishBallot]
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

  // Keyboard controls: Left = Pass, Right = Draft, C = Chat, U = Undo
  useEffect(() => {
    if (chatOpen) return;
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
      } else if ((e.key === "c" || e.key === "C") && activeCard) {
        e.preventDefault();
        onOpenChat(activeCard, { onDraft: commitDraft, onPass: commitPass });
      } else if ((e.key === "u" || e.key === "U") && history.length > 0) {
        e.preventDefault();
        handleUndo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCard, chatOpen, commitDraft, commitPass, handleUndo, history.length, onOpenChat]);

  // Pointer drag handlers for Tinder swipe physics
  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // Do not hijack button/link clicks inside the card
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a")) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !pointerStartRef.current) return;
    setDragX(e.clientX - pointerStartRef.current.x);
    setDragY((e.clientY - pointerStartRef.current.y) * 0.25);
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
      ? "translateX(140%) rotate(16deg)"
      : flyOutDir === "left"
        ? "translateX(-140%) rotate(-16deg)"
        : `translateX(${dragX}px) translateY(${dragY}px) rotate(${dragX * 0.045}deg)`;

  const draftStampOpacity =
    flyOutDir === "right" ? 1 : Math.min(1, Math.max(0, (dragX - 30) / 80));
  const passStampOpacity =
    flyOutDir === "left" ? 1 : Math.min(1, Math.max(0, (-dragX - 30) / 80));

  const cityShort = location.placeName
    ? `${location.placeName.replace(/\s+(city|town|village)$/i, "")}, ${location.state}`
    : `${location.countyName || location.stateName}, ${location.state}`;

  return (
    <div className="neo-patriotic-bg min-h-[calc(100vh-70px)] pb-12">
      <div className="mx-auto max-w-4xl px-4 pt-4 sm:px-8 sm:pt-5">
        {/* TOP COMPACT CONTROL ROW: Address + Mode Toggle + Finish */}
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
            {/* Swipe Deck vs Full List Switch */}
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
                View Ballot ({decidedCount}/{offices.length})
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* DUOLINGO-STYLE JOURNEY PROGRESS BAR & STREAK HEADER */}
        <div className="mt-3.5 rounded-2xl bg-white border-2 border-[#DCE4F0] px-4 py-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-2">
              <span className="font-mono-num font-extrabold uppercase tracking-wider text-[#0B1F3A]">
                Seat {Math.min(seatIndex + 1, offices.length)} of {offices.length}
              </span>
              <span className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#475B78]">
                Local → State → Federal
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

          {/* Animated Progress Track */}
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E8EEF6]">
            <div
              className="h-full rounded-full patriotic-stripe transition-all duration-300"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>

          {/* Clickable Seat Dots so User Can Jump Anywhere */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {offices.map((o, idx) => {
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

        {/* CENTER STAGE: SWIPEABLE POLITICIAN CARD DECK */}
        <div className="relative mx-auto mt-5 max-w-[490px]">
          {/* Floating Toast Feedback */}
          {toast && (
            <div
              key={toast.id}
              className={`animate-toast pointer-events-none absolute -top-4 left-1/2 z-30 rounded-full px-4 py-1.5 font-display text-[13px] font-extrabold text-white shadow-lg ${
                toast.tone === "blue" ? "bg-[#2563EB]" : "bg-[#E11D48]"
              }`}
            >
              {toast.text}
            </div>
          )}

          {deckLoading || !activeCard || !currentOffice ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-3xl bg-white border-2 border-[#DCE4F0] p-10 text-center shadow-lg">
              <Loader2 className="h-9 w-9 animate-spin text-[#2563EB]" />
              <p className="mt-4 font-display text-[18px] font-extrabold text-[#0B1F3A]">
                Dealing your real street ballot…
              </p>
              <p className="mt-1 text-[13px] text-[#6C7F99]">
                Pulling FEC fundraising, PAC ads &amp; 119th Congress votes
              </p>
            </div>
          ) : (
            <div className="select-none">
              {/* Card Stack Wrapper (ONLY around the card, never overlapping the action dock!) */}
              <div className="relative">
                {/* Physical Deck Stack Depth Layers */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-6 -bottom-3.5 h-12 rounded-3xl bg-[#DBEAFE] border-2 border-[#BFDBFE] -rotate-2"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 -bottom-1.5 h-12 rounded-3xl bg-white border-2 border-[#DCE4F0] rotate-1"
                />

                {/* Active Draggable Politician Card */}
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
                  className="animate-card-in relative cursor-grab active:cursor-grabbing overflow-hidden rounded-3xl bg-white border-2 border-[#0B1F3A] shadow-[0_18px_44px_rgba(11,31,58,0.13)]"
                >
                {/* Live Tinder-style Swipe Stamp Overlays */}
                {draftStampOpacity > 0.05 && (
                  <div
                    style={{ opacity: draftStampOpacity }}
                    className="pointer-events-none absolute top-16 left-5 z-20 -rotate-12 rounded-2xl border-4 border-[#2563EB] bg-white/95 px-4 py-1.5 font-display text-[24px] font-extrabold tracking-wider text-[#2563EB] shadow-lg"
                  >
                    ★ DRAFT
                  </div>
                )}
                {passStampOpacity > 0.05 && (
                  <div
                    style={{ opacity: passStampOpacity }}
                    className="pointer-events-none absolute top-16 right-5 z-20 rotate-12 rounded-2xl border-4 border-[#E11D48] bg-white/95 px-4 py-1.5 font-display text-[24px] font-extrabold tracking-wider text-[#E11D48] shadow-lg"
                  >
                    ✕ PASS
                  </div>
                )}

                {/* CARD TOP BANNER: Tier + Jurisdiction + Swing Margin */}
                <div className="bg-[#0B1F3A] px-5 py-3.5 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                          TIER_BADGE[activeCard.tier].bg
                        } ${TIER_BADGE[activeCard.tier].text}`}
                      >
                        {TIER_BADGE[activeCard.tier].label}
                      </span>
                      <span className="truncate font-mono-num text-[11px] font-bold text-[#CBD5E1]">
                        {OFFICE_TYPE_LABEL[activeCard.officeType]}
                      </span>
                    </div>

                    {activeCard.marginVotes !== null ? (
                      <span className="shrink-0 rounded-full bg-[#E11D48] px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold text-white">
                        Swing: {formatNum(activeCard.marginVotes)} votes
                      </span>
                    ) : activeCard.schoolFinance?.totalRevenue ? (
                      <span className="shrink-0 rounded-full bg-[#2563EB] px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold text-white">
                        Budget: {formatUsdCompact(activeCard.schoolFinance.totalRevenue)}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 font-mono-num text-[10px] font-bold text-[#E2E8F0]">
                        Local Authority
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="truncate text-[13px] font-semibold text-white/90">
                      {activeCard.jurisdictionName}
                    </div>
                    {!activeCard.isSeatOnlyCard && activeCard.totalCandidatesInSeat > 1 && (
                      <span className="shrink-0 font-mono-num text-[11px] font-bold text-[#93C5FD]">
                        Contender {activeCard.candidateIndex + 1} of{" "}
                        {activeCard.totalCandidatesInSeat}
                      </span>
                    )}
                  </div>
                </div>

                {/* CARD BODY */}
                <div className="p-4 sm:p-5">
                  {/* Politician Identity */}
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-[20px] font-extrabold text-white shadow-md ${
                        activeCard.isSeatOnlyCard
                          ? "bg-gradient-to-br from-[#0B1F3A] to-[#475B78]"
                          : activeCard.party.toLowerCase().includes("rep")
                            ? "bg-gradient-to-br from-[#BE123C] to-[#E11D48]"
                            : activeCard.party.toLowerCase().includes("dem")
                              ? "bg-gradient-to-br from-[#1E3A8A] to-[#2563EB]"
                              : "bg-gradient-to-br from-[#0B1F3A] to-[#2563EB]"
                      }`}
                    >
                      {activeCard.isSeatOnlyCard ? (
                        <Building2 className="h-6 w-6" />
                      ) : (
                        getInitials(activeCard.candidateName)
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase ${partyPillColor(
                            activeCard.party
                          )}`}
                        >
                          {activeCard.party}
                        </span>
                        <span className="rounded-full bg-[#F4F7FB] border border-[#DCE4F0] px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#475B78]">
                          {activeCard.role === "incumbent"
                            ? activeCard.officeType === "president"
                              ? `${activeCard.electionYear || 2024} State Winner`
                              : "Current Holder"
                            : activeCard.role === "filed_2026"
                              ? "2026 FEC Filed"
                              : activeCard.role === "open_seat"
                                ? "Local Board"
                                : "Contender"}
                        </span>
                      </div>

                      <h2 className="mt-1 font-display text-[22px] font-extrabold leading-tight text-[#0B1F3A] sm:text-[24px]">
                        {activeCard.candidateName}
                      </h2>

                      <p className="mt-0.5 text-[12px] font-semibold text-[#6C7F99]">
                        {activeCard.isSeatOnlyCard
                          ? "Individual local candidates not yet indexed — inspect budget & ask AI"
                          : activeCard.lastVotes !== null
                            ? `Earned ${formatNum(activeCard.lastVotes)} certified votes (${activeCard.electionYear})`
                            : "Active candidate on official filing record"}
                      </p>
                    </div>
                  </div>

                  {/* 4 SCANNABLE REAL-DATA STAT TILES */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    {/* Tile 1: Campaign Money or School Revenue */}
                    <div className="rounded-2xl bg-[#F4F7FB] border border-[#DCE4F0] p-3">
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#6C7F99]">
                        {activeCard.schoolFinance?.totalRevenue && activeCard.totalReceipts === null
                          ? "Annual Budget"
                          : "Money Raised"}
                      </div>
                      <div className="mt-0.5 font-mono-num text-[20px] font-extrabold text-[#0B1F3A]">
                        {activeCard.totalReceipts !== null
                          ? formatUsdCompact(activeCard.totalReceipts)
                          : activeCard.schoolFinance?.totalRevenue
                            ? formatUsdCompact(activeCard.schoolFinance.totalRevenue)
                            : "Local Filing"}
                      </div>
                      <div className="text-[11px] font-semibold text-[#475B78] truncate">
                        {activeCard.individualSharePct !== null
                          ? `${activeCard.individualSharePct}% individual donors`
                          : activeCard.schoolFinance?.enrollment
                            ? `${formatNum(activeCard.schoolFinance.enrollment)} students`
                            : "State / local finance"}
                      </div>
                    </div>

                    {/* Tile 2: Outside Super PAC Ads or Per-Pupil Spend */}
                    <div
                      className={`rounded-2xl border p-3 ${
                        activeCard.pacSupportSpend + activeCard.pacOpposeSpend > 0
                          ? "bg-[#FFF1F2] border-[#FECDD3]"
                          : "bg-[#F4F7FB] border-[#DCE4F0]"
                      }`}
                    >
                      <div
                        className={`font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                          activeCard.pacSupportSpend + activeCard.pacOpposeSpend > 0
                            ? "text-[#BE123C]"
                            : "text-[#6C7F99]"
                        }`}
                      >
                        {activeCard.schoolFinance?.perPupilSpending &&
                        activeCard.pacSupportSpend + activeCard.pacOpposeSpend === 0
                          ? "Per-Pupil Spend"
                          : "Outside PAC Ads"}
                      </div>
                      <div
                        className={`mt-0.5 font-mono-num text-[20px] font-extrabold ${
                          activeCard.pacSupportSpend + activeCard.pacOpposeSpend > 0
                            ? "text-[#E11D48]"
                            : "text-[#0B1F3A]"
                        }`}
                      >
                        {activeCard.pacSupportSpend + activeCard.pacOpposeSpend > 0
                          ? formatUsdCompact(
                              activeCard.pacSupportSpend + activeCard.pacOpposeSpend
                            )
                          : activeCard.schoolFinance?.perPupilSpending
                            ? `$${formatNum(activeCard.schoolFinance.perPupilSpending)}`
                            : "$0 Recorded"}
                      </div>
                      <div className="text-[11px] font-semibold text-[#475B78] truncate">
                        {activeCard.pacSupportSpend + activeCard.pacOpposeSpend > 0
                          ? "Super PAC ad blitz"
                          : activeCard.schoolFinance?.perPupilSpending
                            ? "Census F-33 official"
                            : "No federal PAC ads"}
                      </div>
                    </div>

                    {/* Tile 3: Floor Attendance OR Verified Neighbors Pledged */}
                    <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                        {activeCard.attendancePct !== null ? "Showed Up To Vote" : "Swing Bloc"}
                      </div>
                      <div className="mt-0.5 font-mono-num text-[20px] font-extrabold text-[#1E40AF]">
                        {activeCard.attendancePct !== null
                          ? `${activeCard.attendancePct}%`
                          : `${formatNum(activeCard.verifiedBlocCount)} Pledged`}
                      </div>
                      <div className="text-[11px] font-semibold text-[#1D4ED8] truncate">
                        {activeCard.votesCast !== null
                          ? `${formatNum(activeCard.votesCast)} / ${formatNum(activeCard.totalVotesRecorded)} roll calls`
                          : activeCard.marginVotes
                            ? `of ${formatNum(activeCard.marginVotes)} needed`
                            : "Open to organize"}
                      </div>
                    </div>

                    {/* Tile 4: Doing The Work Now & Weekly Town Hall */}
                    <div className="rounded-2xl bg-[#F4F7FB] border border-[#DCE4F0] p-3">
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#6C7F99]">
                        Work &amp; Town Hall
                      </div>
                      <div className="mt-0.5 font-mono-num text-[18px] font-extrabold text-[#0B1F3A]">
                        {activeCard.weeklyTownHallPledged
                          ? "✓ Weekly Live"
                          : `${activeCard.workLogCount} Logged`}
                      </div>
                      <div
                        className={`text-[11px] font-semibold truncate ${
                          activeCard.weeklyTownHallPledged ? "text-[#2563EB]" : "text-[#E11D48]"
                        }`}
                      >
                        {activeCard.weeklyTownHallPledged
                          ? `${activeCard.workLogCount} proof-of-work items`
                          : "No weekly town hall yet"}
                      </div>
                    </div>
                  </div>

                  {/* 1-LINE REAL RECEIPT STRIP (Latest Real Congress Vote OR Top Local Demand) */}
                  <div className="mt-4 rounded-2xl bg-[#F8FAFC] border border-[#DCE4F0] px-4 py-3">
                    {activeCard.recentVotes.length > 0 ? (
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#475B78]">
                            Latest 119th Congress Vote ({activeCard.recentVotes[0].voteDate})
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono-num text-[10px] font-extrabold ${
                              activeCard.recentVotes[0].vote === "YEA"
                                ? "bg-[#DBEAFE] text-[#1D4ED8]"
                                : "bg-[#FFE4E6] text-[#BE123C]"
                            }`}
                          >
                            VOTED {activeCard.recentVotes[0].vote}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] font-semibold text-[#0B1F3A] line-clamp-2">
                          {activeCard.recentVotes[0].billCode
                            ? `${activeCard.recentVotes[0].billCode}: `
                            : ""}
                          {activeCard.recentVotes[0].title}
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2.5">
                        <ShieldAlert className="h-4 w-4 shrink-0 text-[#2563EB] mt-0.5" />
                        <div>
                          <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#475B78]">
                            #1 Issue This Office Controls
                          </div>
                          <p className="mt-0.5 text-[12px] font-semibold text-[#0B1F3A]">
                            {activeCard.topDemandTitle ||
                              "Set measurable deliverables & hold open weekly town halls"}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Subtle Footer Links inside Card */}
                  <div className="mt-3.5 flex items-center justify-between text-[12px]">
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

              {/* CHUNKY TACTILE 3-BUTTON TINDER ACTION DOCK */}
              <div className="mt-7 grid grid-cols-12 items-stretch gap-3">
                {/* PASS */}
                <button
                  type="button"
                  onClick={commitPass}
                  className="btn-arcade-red col-span-3 flex flex-col items-center justify-center rounded-2xl py-3.5 cursor-pointer shadow-md"
                >
                  <X className="h-6 w-6 stroke-[3]" />
                  <span className="mt-0.5 font-display text-[12px] font-extrabold uppercase tracking-wider">
                    {activeCard.isSeatOnlyCard ? "Skip" : "Pass"}
                  </span>
                </button>

                {/* LIVE AI CHAT WITH THIS POLITICIAN */}
                <button
                  type="button"
                  onClick={() =>
                    onOpenChat(activeCard, { onDraft: commitDraft, onPass: commitPass })
                  }
                  className="btn-arcade-navy col-span-6 flex flex-col items-center justify-center rounded-2xl px-3 py-3 cursor-pointer shadow-md"
                >
                  <span className="inline-flex items-center gap-1.5 font-display text-[14px] font-extrabold text-white">
                    <MessageCircle className="h-4.5 w-4.5 text-[#60A5FA]" />
                    {activeCard.isSeatOnlyCard
                      ? "Ask AI About Seat"
                      : `Chat w/ ${getFirstName(activeCard.candidateName)}`}
                    <Sparkles className="h-3.5 w-3.5 text-[#FB7185]" />
                  </span>
                  <span className="mt-0.5 font-mono-num text-[10px] font-semibold text-[#93C5FD]">
                    Live AI · Official Record
                  </span>
                </button>

                {/* DRAFT */}
                <button
                  type="button"
                  onClick={commitDraft}
                  className="btn-arcade-blue col-span-3 flex flex-col items-center justify-center rounded-2xl py-3.5 cursor-pointer shadow-md"
                >
                  <Star className="h-6 w-6 fill-white text-white" />
                  <span className="mt-0.5 font-display text-[12px] font-extrabold uppercase tracking-wider">
                    {activeCard.isSeatOnlyCard ? "Flag" : "Draft"}
                  </span>
                </button>
              </div>

              {/* Micro Keyboard Hint */}
              <div className="mt-3 text-center font-mono-num text-[11px] font-semibold text-[#6C7F99]">
                Drag card or press{" "}
                <kbd className="rounded bg-white border border-[#CBD5E1] px-1.5 py-0.5 text-[#0B1F3A]">
                  ←
                </kbd>{" "}
                Pass ·{" "}
                <kbd className="rounded bg-white border border-[#CBD5E1] px-1.5 py-0.5 text-[#0B1F3A]">
                  C
                </kbd>{" "}
                AI Chat ·{" "}
                <kbd className="rounded bg-white border border-[#CBD5E1] px-1.5 py-0.5 text-[#0B1F3A]">
                  →
                </kbd>{" "}
                Draft
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
