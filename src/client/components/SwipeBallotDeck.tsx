import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Flame,
  Info,
  LayoutList,
  Layers,
  Loader2,
  MessageCircle,
  RotateCcw,
  Settings2,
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
import { haptic } from "../lib/native";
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
  onOpenInfo?: () => void;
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
  onOpenInfo,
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

  // Put real named politicians with portraits FIRST, open local boards after
  const orderedOffices = useMemo(() => {
    if (cards.length === 0) return offices;
    const named: PowerStackOffice[] = [];
    const seatOnly: PowerStackOffice[] = [];
    for (const o of offices) {
      const cList = cardsByOffice.get(o.officeKey) || [];
      if (cList.some((c) => !c.isSeatOnlyCard)) named.push(o);
      else seatOnly.push(o);
    }
    return [...named, ...seatOnly];
  }, [offices, cards.length, cardsByOffice]);

  const [seatIndex, setSeatIndex] = useState(0);
  const [candidateOffset, setCandidateOffset] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [mobileCardTab, setMobileCardTab] = useState<"policies" | "stats">("policies");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string; tone: "blue" | "red" } | null>(
    null
  );
  const [enrichingIds, setEnrichingIds] = useState<Record<string, boolean>>({});
  const enrichedAttemptedRef = useRef<Set<string>>(new Set());

  // 60fps Tinder Drag + Velocity Physics State
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [flyOutDir, setFlyOutDir] = useState<"left" | "right" | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const hapticFiredRef = useRef(false);

  useEffect(() => {
    setSeatIndex(0);
    setCandidateOffset(0);
    setHistory([]);
    setDragX(0);
    setDragY(0);
    setFlyOutDir(null);
    setMobileCardTab("policies");
    setMobileChatOpen(false);
    enrichedAttemptedRef.current.clear();
  }, [location.matchedAddress]);

  const currentOffice = orderedOffices[seatIndex] || null;
  const seatCards = currentOffice ? cardsByOffice.get(currentOffice.officeKey) || [] : [];
  const activeCard = seatCards[candidateOffset] || seatCards[0] || null;

  // Determine the actual NEXT card in the deck so it peeks & scales dynamically underneath!
  const nextCard: DeckCandidateCard | null = useMemo(() => {
    if (!currentOffice) return null;
    if (seatCards[candidateOffset + 1]) return seatCards[candidateOffset + 1];
    const nextOff = orderedOffices[seatIndex + 1];
    if (!nextOff) return null;
    return (cardsByOffice.get(nextOff.officeKey) || [])[0] || null;
  }, [candidateOffset, cardsByOffice, currentOffice, orderedOffices, seatCards, seatIndex]);

  // Reset mobile tab when active card changes
  useEffect(() => {
    setMobileCardTab("policies");
  }, [activeCard?.id]);

  // Preload upcoming portrait images into browser cache so card-to-card swipes have ZERO flash!
  useEffect(() => {
    const preloadUrls: string[] = [];
    if (nextCard?.photoUrl) preloadUrls.push(nextCard.photoUrl);
    const next2Off = orderedOffices[seatIndex + 2];
    const next2Card = next2Off ? (cardsByOffice.get(next2Off.officeKey) || [])[0] : null;
    if (next2Card?.photoUrl) preloadUrls.push(next2Card.photoUrl);

    for (const url of preloadUrls) {
      const img = new Image();
      img.decoding = "async";
      img.src = /^https?:\/\//i.test(url) ? `/api/img?u=${encodeURIComponent(url)}` : url;
    }
  }, [cardsByOffice, nextCard?.photoUrl, orderedOffices, seatIndex]);

  // Auto-enrich active card + next 2 seats for 3 real policies & fallback portrait
  useEffect(() => {
    const targets: DeckCandidateCard[] = [];
    if (activeCard && !activeCard.isSeatOnlyCard) targets.push(activeCard);
    if (nextCard && !nextCard.isSeatOnlyCard) targets.push(nextCard);
    const next2Off = orderedOffices[seatIndex + 2];
    const next2Card = next2Off ? (cardsByOffice.get(next2Off.officeKey) || [])[0] : null;
    if (next2Card && !next2Card.isSeatOnlyCard) targets.push(next2Card);

    for (const target of targets) {
      const needsEnrich = target.topPolicies.length === 0 || !target.photoUrl;
      if (!needsEnrich || enrichedAttemptedRef.current.has(target.id)) continue;
      enrichedAttemptedRef.current.add(target.id);
      setEnrichingIds((prev) => ({ ...prev, [target.id]: true }));
      enrichCandidateCard(target)
        .then((res) => onCardEnriched(target.id, res))
        .catch(() => {})
        .finally(() => {
          setEnrichingIds((prev) => {
            const copy = { ...prev };
            delete copy[target.id];
            return copy;
          });
        });
    }
  }, [activeCard, cardsByOffice, nextCard, onCardEnriched, orderedOffices, seatIndex]);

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
    setMobileChatOpen(false);
    setFlyOutDir("right");
    setHistory((h) => [...h, { seatIndex, candidateOffset }]);
    onIncrementStreak();
    haptic("heavy");

    if (activeCard.isSeatOnlyCard) {
      onHoldOutSeat(currentOffice);
      showToast("Flagged local seat!", "blue");
    } else {
      onDraftCard(activeCard);
      showToast(`★ Drafted ${getFirstName(activeCard.candidateName)}!`, "blue");
    }

    setTimeout(() => {
      setFlyOutDir(null);
      setDragX(0);
      setDragY(0);
      advanceToNextSeat(seatIndex + 1);
    }, 200);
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
    setMobileChatOpen(false);
    setFlyOutDir("left");
    setHistory((h) => [...h, { seatIndex, candidateOffset }]);
    onIncrementStreak();
    haptic("medium");

    const hasMoreInSeat = !activeCard.isSeatOnlyCard && candidateOffset + 1 < seatCards.length;
    if (hasMoreInSeat) {
      showToast("Next contender →", "red");
    } else {
      onHoldOutSeat(currentOffice);
      showToast("Holding out on seat", "red");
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
    }, 200);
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

  // Keyboard shortcuts on desktop (disabled when typing in chat)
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
      } else if (e.key === "Escape" && mobileChatOpen) {
        setMobileChatOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitDraft, commitPass, handleUndo, history.length, mobileChatOpen]);

  // Native 60fps Tinder pointer drag with velocity flick detection
  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a")) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
    hapticFiredRef.current = false;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !pointerStartRef.current) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = (e.clientY - pointerStartRef.current.y) * 0.24;
    setDragX(dx);
    setDragY(dy);
    if (!hapticFiredRef.current && Math.abs(dx) > 85) {
      hapticFiredRef.current = true;
      haptic("light");
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDragging || !pointerStartRef.current) return;
    const dt = Math.max(16, performance.now() - pointerStartRef.current.time);
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    const velocity = dx / dt; // px per ms
    setIsDragging(false);
    pointerStartRef.current = null;

    // Clean Tinder tap-zone switch on upper photo (left = 3 Causes, right = Stats)
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && dt < 280) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      const relY = (e.clientY - rect.top) / Math.max(1, rect.height);
      if (relY < 0.62) {
        setMobileCardTab((prev) => {
          const next = relX >= 0.5 ? "stats" : "policies";
          if (next !== prev) haptic("selection");
          return next;
        });
      }
      setDragX(0);
      setDragY(0);
      return;
    }

    if (dx > 85 || (dx > 45 && velocity > 0.45)) {
      commitDraft();
    } else if (dx < -85 || (dx < -45 && velocity < -0.45)) {
      commitPass();
    } else {
      setDragX(0);
      setDragY(0);
    }
  }

  const dragProgress = flyOutDir ? 1 : Math.min(1, Math.abs(dragX) / 135);
  const nextCardScale = 0.94 + dragProgress * 0.06;
  const nextCardY = 10 - dragProgress * 10;

  const cardTransform =
    flyOutDir === "right"
      ? "translateX(135%) translateY(-20px) rotate(18deg)"
      : flyOutDir === "left"
        ? "translateX(-135%) translateY(-20px) rotate(-18deg)"
        : `translateX(${dragX}px) translateY(${dragY}px) rotate(${dragX * 0.05}deg)`;

  const draftStampOpacity =
    flyOutDir === "right" ? 1 : Math.min(1, Math.max(0, (dragX - 24) / 70));
  const passStampOpacity =
    flyOutDir === "left" ? 1 : Math.min(1, Math.max(0, (-dragX - 24) / 70));

  const cityShort = location.placeName
    ? `${location.placeName.replace(/\s+(city|town|village)$/i, "")}, ${location.state}`
    : `${location.countyName || location.stateName}, ${location.state}`;

  const isEnrichingActive = activeCard ? Boolean(enrichingIds[activeCard.id]) : false;
  const firstName = activeCard ? getFirstName(activeCard.candidateName) : "";

  const aiPreviewTeaser = useMemo(() => {
    if (!activeCard) return "";
    if (activeCard.isSeatOnlyCard) {
      return `Ask AI about ${activeCard.jurisdictionName}…`;
    }
    if (activeCard.topPolicies[0]) {
      return `Hey — I'm AI ${firstName}. Ask me about ${activeCard.topPolicies[0].toLowerCase()}…`;
    }
    return `Hey — I'm AI ${firstName}. Ask me about my votes, donors, or weekly town hall…`;
  }, [activeCard, firstName]);

  return (
    <>
      {/* ===================================================================== */}
      {/* MOBILE TINDER EXPERIENCE (< lg): FULL-SCREEN 100dvh NATIVE SWIPE APP  */}
      {/* ===================================================================== */}
      <div className="lg:hidden flex flex-col h-[100dvh] overflow-hidden bg-[#F4F7FB]">
        {/* Safe-area top fill + Thin Patriotic Top Crown */}
        <div className="bg-white pt-[env(safe-area-inset-top)] shrink-0">
          <div className="h-[3px] w-full patriotic-stripe" />
        </div>

        {/* 1. Native Mobile Top Bar */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 shrink-0 bg-white border-b border-[#DCE4F0]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onChangeAddress}
              aria-label="Back to home"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0B1F3A] text-white cursor-pointer"
            >
              <Star className="h-4 w-4 fill-[#E11D48] text-[#E11D48]" />
            </button>
            <button
              type="button"
              onClick={onChangeAddress}
              className="inline-flex items-center gap-1 rounded-full bg-[#F4F7FB] border border-[#DCE4F0] px-2.5 py-1 text-[12px] font-extrabold text-[#0B1F3A] truncate cursor-pointer"
            >
              <span className="truncate">{cityShort}</span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6C7F99]" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {streakCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2 py-1 font-mono-num text-[11px] font-extrabold text-[#E11D48]">
                <Flame className="h-3 w-3 fill-[#E11D48]" />
                {streakCount}
              </span>
            )}
            <button
              type="button"
              onClick={decidedCount > 0 ? onFinishBallot : onSwitchToList}
              className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-2.5 py-1 font-mono-num text-[11px] font-extrabold text-white cursor-pointer"
            >
              <Star className="h-3 w-3 fill-white" />
              {decidedCount}/{orderedOffices.length}
            </button>
            <button
              type="button"
              onClick={onSwitchToList}
              aria-label="Full seat list"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F7FB] border border-[#DCE4F0] text-[#0B1F3A] cursor-pointer"
            >
              <LayoutList className="h-4 w-4" />
            </button>
            {onOpenInfo && (
              <button
                type="button"
                onClick={() => {
                  haptic("selection");
                  onOpenInfo();
                }}
                aria-label="Settings and privacy"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F7FB] border border-[#DCE4F0] text-[#475B78] cursor-pointer"
              >
                <Settings2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* 2. Tinder / Stories Segmented Progress Bars */}
        <div className="flex items-center gap-1 px-3.5 pt-2 pb-1.5 shrink-0">
          {orderedOffices.map((o, idx) => {
            const pick = draftPicks[o.officeKey];
            const isCurrent = idx === seatIndex;
            const barColor = isCurrent
              ? "bg-[#0B1F3A]"
              : pick
                ? pick.candidateName === "HOLDING_OUT"
                  ? "bg-[#E11D48]"
                  : "bg-[#2563EB]"
                : "bg-[#CBD5E1]";
            return (
              <button
                key={o.officeKey}
                type="button"
                aria-label={`Jump to ${OFFICE_TYPE_LABEL[o.officeType]}`}
                onClick={() => {
                  setSeatIndex(idx);
                  setCandidateOffset(0);
                }}
                className="flex-1 py-1 cursor-pointer"
              >
                <div className={`h-[4px] w-full rounded-full transition-all ${barColor}`} />
              </button>
            );
          })}
        </div>

        {/* 3. FULL-BLEED TINDER PHOTO CARD STACK (fills the main viewport!) */}
        <div className="relative flex-1 min-h-0 px-3 pt-0.5">
          {toast && (
            <div
              key={toast.id}
              className={`animate-toast pointer-events-none absolute top-3 left-1/2 z-40 rounded-full px-4 py-1.5 font-display text-[13px] font-extrabold text-white shadow-lg ${
                toast.tone === "blue" ? "bg-[#2563EB]" : "bg-[#E11D48]"
              }`}
            >
              {toast.text}
            </div>
          )}

          {deckLoading || !activeCard || !currentOffice ? (
            <div className="flex h-full flex-col items-center justify-center rounded-[28px] bg-white border-2 border-[#DCE4F0] p-6 text-center shadow-lg">
              <Loader2 className="h-8 w-8 animate-spin text-[#2563EB]" />
              <p className="mt-3 font-display text-[17px] font-extrabold text-[#0B1F3A]">
                Dealing your ballot…
              </p>
            </div>
          ) : (
            <div className="relative h-full w-full select-none">
              {/* REAL NEXT CARD PEEKING & SCALING UP BEHIND TOP CARD! */}
              {nextCard && (
                <div
                  aria-hidden="true"
                  style={{
                    transform: `scale(${nextCardScale}) translateY(${nextCardY}px)`,
                    transition: isDragging ? "none" : "transform 0.22s ease",
                  }}
                  className="pointer-events-none absolute inset-0 overflow-hidden rounded-[26px] border-2 border-[#0B1F3A]/40 bg-[#0B1F3A] shadow-md"
                >
                  <CandidateAvatar
                    name={nextCard.candidateName}
                    party={nextCard.party}
                    photoUrl={nextCard.photoUrl}
                    isSeatOnly={nextCard.isSeatOnlyCard}
                    variant="hero"
                    className="h-full w-full opacity-90"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0B1F3A] to-transparent" />
                  <div className="absolute bottom-5 left-4 right-4 text-white">
                    <div className="font-mono-num text-[10px] font-bold uppercase text-[#93C5FD]">
                      Up Next · {OFFICE_TYPE_LABEL[nextCard.officeType]}
                    </div>
                    <div className="font-display text-[22px] font-extrabold truncate">
                      {nextCard.candidateName}
                    </div>
                  </div>
                </div>
              )}

              {/* ACTIVE DRAGGABLE FULL-BLEED TINDER PHOTO CARD */}
              <div
                key={activeCard.id}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  transform: cardTransform,
                  transformOrigin: "50% 85%",
                  transition: isDragging
                    ? "none"
                    : "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
                  touchAction: "none",
                }}
                className="animate-card-in relative h-full w-full cursor-grab active:cursor-grabbing overflow-hidden rounded-[26px] border-2 border-[#0B1F3A] bg-[#0B1F3A] shadow-[0_18px_40px_rgba(11,31,58,0.22)]"
              >
                {/* Edge-to-Edge Official Portrait Photo */}
                <CandidateAvatar
                  name={activeCard.candidateName}
                  party={activeCard.party}
                  photoUrl={activeCard.photoUrl}
                  isSeatOnly={activeCard.isSeatOnlyCard}
                  variant="hero"
                  className="h-full w-full"
                />

                {/* Top & Bottom Contrast Scrims */}
                <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-[#0B1F3A]/85 via-[#0B1F3A]/35 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[64%] bg-gradient-to-t from-[#0B1F3A] via-[#0B1F3A]/92 to-transparent" />

                {/* Giant Tinder Swipe Stamps */}
                {draftStampOpacity > 0.05 && (
                  <div
                    style={{ opacity: draftStampOpacity }}
                    className="pointer-events-none absolute top-16 left-4 z-30 -rotate-12 rounded-2xl border-4 border-[#60A5FA] bg-[#0B1F3A]/90 px-4 py-1 font-display text-[26px] font-extrabold tracking-wider text-[#60A5FA] shadow-xl"
                  >
                    ★ DRAFT
                  </div>
                )}
                {passStampOpacity > 0.05 && (
                  <div
                    style={{ opacity: passStampOpacity }}
                    className="pointer-events-none absolute top-16 right-4 z-30 rotate-12 rounded-2xl border-4 border-[#FB7185] bg-[#0B1F3A]/90 px-4 py-1 font-display text-[26px] font-extrabold tracking-wider text-[#FB7185] shadow-xl"
                  >
                    ✕ PASS
                  </div>
                )}

                {/* Top Overlay: Seat Badge + Margin + Policies/Stats Toggle */}
                <div className="absolute inset-x-3.5 top-3 z-20 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold uppercase text-white shadow-sm whitespace-nowrap ${
                        TIER_BADGE[activeCard.tier].bg
                      }`}
                    >
                      {OFFICE_TYPE_LABEL[activeCard.officeType]}
                    </span>
                    {activeCard.marginVotes !== null ? (
                      <span className="rounded-full bg-[#E11D48] px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-white whitespace-nowrap shadow-sm">
                        Swing {formatNum(activeCard.marginVotes)}
                      </span>
                    ) : activeCard.schoolFinance?.totalRevenue ? (
                      <span className="rounded-full bg-[#2563EB] px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-white whitespace-nowrap shadow-sm">
                        {formatUsdCompact(activeCard.schoolFinance.totalRevenue)}
                      </span>
                    ) : null}
                  </div>

                  {/* Quick Tap Switch: Policies vs Money/Votes */}
                  <div className="inline-flex shrink-0 rounded-full bg-black/45 p-0.5 backdrop-blur-md border border-white/20">
                    <button
                      type="button"
                      onClick={() => setMobileCardTab("policies")}
                      className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold transition cursor-pointer ${
                        mobileCardTab === "policies"
                          ? "bg-white text-[#0B1F3A]"
                          : "text-white/85"
                      }`}
                    >
                      3 Causes
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileCardTab("stats")}
                      className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold transition cursor-pointer ${
                        mobileCardTab === "stats"
                          ? "bg-white text-[#0B1F3A]"
                          : "text-white/85"
                      }`}
                    >
                      Stats
                    </button>
                  </div>
                </div>

                {/* Bottom Overlay: Name + Party + 3 Causes (or Real Money/Vote Stats) */}
                <div className="absolute inset-x-3.5 bottom-3.5 z-20 text-white">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold uppercase ${partyBadgeStyle(
                        activeCard.party
                      )}`}
                    >
                      {activeCard.party}
                    </span>
                    <span className="rounded-full bg-white/15 backdrop-blur-xs px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-white/95">
                      {activeCard.role === "incumbent"
                        ? "Current Holder"
                        : activeCard.role === "open_seat"
                          ? "Local Board"
                          : "Contender"}
                    </span>
                    {!activeCard.isSeatOnlyCard && activeCard.totalCandidatesInSeat > 1 && (
                      <span className="font-mono-num text-[10px] font-bold text-[#93C5FD]">
                        · {activeCard.candidateIndex + 1}/{activeCard.totalCandidatesInSeat}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-1 font-display text-[26px] font-extrabold leading-[1.05] tracking-tight text-white">
                    {activeCard.candidateName}
                  </h2>
                  <p className="mt-0.5 text-[12px] font-semibold text-[#CBD5E1] truncate">
                    {activeCard.jurisdictionName}
                    {activeCard.totalReceipts !== null
                      ? ` · ${formatUsdCompact(activeCard.totalReceipts)} raised`
                      : ""}
                    {activeCard.attendancePct !== null ? ` · ${activeCard.attendancePct}% votes` : ""}
                  </p>

                  {/* 3 MAIN POLICIES OR REAL STATS OVER LOWER PHOTO */}
                  {mobileCardTab === "policies" ? (
                    <div className="mt-2.5 space-y-1.5">
                      {activeCard.topPolicies.length > 0 ? (
                        activeCard.topPolicies.slice(0, 3).map((policy, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 rounded-xl bg-white/12 border border-white/18 backdrop-blur-md px-2.5 py-1.5"
                          >
                            <span
                              className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full font-mono-num text-[9px] font-extrabold text-white ${
                                idx === 0
                                  ? "bg-[#2563EB]"
                                  : idx === 1
                                    ? "bg-[#0B1F3A] border border-white/30"
                                    : "bg-[#E11D48]"
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span className="text-[12px] font-bold leading-snug text-white line-clamp-1">
                              {policy}
                            </span>
                          </div>
                        ))
                      ) : isEnrichingActive ? (
                        <div className="space-y-1.5">
                          {[1, 2, 3].map((n) => (
                            <div
                              key={n}
                              className="h-7 w-full animate-pulse rounded-xl bg-white/15"
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-[11px] font-medium text-[#DBEAFE]">
                          No indexed policy slate yet — message AI {firstName} below or tap ℹ for
                          contract.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                      <div className="rounded-xl bg-white/12 border border-white/18 backdrop-blur-md p-2">
                        <div className="font-mono-num text-[9px] font-bold uppercase text-[#93C5FD]">
                          Money Raised
                        </div>
                        <div className="font-mono-num text-[15px] font-extrabold text-white">
                          {activeCard.totalReceipts !== null
                            ? formatUsdCompact(activeCard.totalReceipts)
                            : activeCard.schoolFinance?.totalRevenue
                              ? formatUsdCompact(activeCard.schoolFinance.totalRevenue)
                              : "Local Filing"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#E11D48]/25 border border-[#FB7185]/40 backdrop-blur-md p-2">
                        <div className="font-mono-num text-[9px] font-bold uppercase text-[#FDA4AF]">
                          Outside PAC Ads
                        </div>
                        <div className="font-mono-num text-[15px] font-extrabold text-white">
                          {activeCard.pacSupportSpend + activeCard.pacOpposeSpend > 0
                            ? formatUsdCompact(
                                activeCard.pacSupportSpend + activeCard.pacOpposeSpend
                              )
                            : "$0 Recorded"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/12 border border-white/18 backdrop-blur-md p-2">
                        <div className="font-mono-num text-[9px] font-bold uppercase text-[#93C5FD]">
                          {activeCard.attendancePct !== null ? "Showed Up" : "Swing Bloc"}
                        </div>
                        <div className="font-mono-num text-[15px] font-extrabold text-white">
                          {activeCard.attendancePct !== null
                            ? `${activeCard.attendancePct}%`
                            : `${formatNum(activeCard.verifiedBlocCount)} pledged`}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/12 border border-white/18 backdrop-blur-md p-2">
                        <div className="font-mono-num text-[9px] font-bold uppercase text-[#93C5FD]">
                          Weekly Town Hall
                        </div>
                        <div className="font-mono-num text-[14px] font-extrabold text-white">
                          {activeCard.weeklyTownHallPledged ? "✓ Pledged" : "None yet"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. ALWAYS-THERE LIVE "AI [NAME]" MESSAGE BAR RIGHT BELOW PHOTO CARD */}
        {activeCard && (
          <div className="px-3 pt-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileChatOpen(true)}
              className="w-full flex items-center gap-2.5 rounded-2xl bg-white border-2 border-[#0B1F3A] px-3 py-2 text-left shadow-sm active:scale-[0.99] transition cursor-pointer"
            >
              <CandidateAvatar
                name={activeCard.candidateName}
                party={activeCard.party}
                photoUrl={activeCard.photoUrl}
                isSeatOnly={activeCard.isSeatOnlyCard}
                showAiBadge
                className="h-9 w-9"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[12px] font-extrabold text-[#0B1F3A] truncate">
                    {activeCard.isSeatOnlyCard ? "AI Seat Guide" : `AI ${activeCard.candidateName}`}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-[#10B981] shrink-0" />
                </div>
                <p className="text-[11px] font-semibold text-[#475B78] truncate">
                  {aiPreviewTeaser}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#2563EB] px-2.5 py-1 font-display text-[11px] font-extrabold text-white">
                Reply
              </span>
            </button>
          </div>
        )}

        {/* 5. ICONIC TINDER FLOATING CIRCULAR ACTION DOCK */}
        {activeCard && currentOffice && (
          <div className="flex items-center justify-center gap-4 px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] shrink-0">
            {/* Undo */}
            <button
              type="button"
              disabled={history.length === 0}
              onClick={handleUndo}
              aria-label="Undo last swipe"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white border-2 border-[#DCE4F0] text-[#475B78] shadow-sm active:scale-90 disabled:opacity-35 cursor-pointer"
            >
              <RotateCcw className="h-4.5 w-4.5" />
            </button>

            {/* PASS (Big Crimson Circle) */}
            <button
              type="button"
              onClick={commitPass}
              aria-label="Pass candidate"
              className="btn-arcade-red flex h-15 w-15 items-center justify-center rounded-full shadow-lg cursor-pointer"
            >
              <X className="h-7 w-7 stroke-[3]" />
            </button>

            {/* AI CHAT (Navy Center Circle) */}
            <button
              type="button"
              onClick={() => setMobileChatOpen(true)}
              aria-label={`Talk to AI ${firstName}`}
              className="btn-arcade-navy flex h-12 w-12 items-center justify-center rounded-full shadow-md cursor-pointer"
            >
              <MessageCircle className="h-5 w-5 text-[#60A5FA]" />
            </button>

            {/* DRAFT (Big Electric Cobalt Circle) */}
            <button
              type="button"
              onClick={commitDraft}
              aria-label="Swipe right to draft candidate"
              className="btn-arcade-blue flex h-15 w-15 items-center justify-center rounded-full shadow-lg cursor-pointer"
            >
              <Star className="h-7 w-7 fill-white text-white" />
            </button>

            {/* Dossier */}
            <button
              type="button"
              onClick={() => onOpenDossier(currentOffice)}
              aria-label="Full seat dossier"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white border-2 border-[#DCE4F0] text-[#0B1F3A] shadow-sm active:scale-90 cursor-pointer"
            >
              <Info className="h-4.5 w-4.5" />
            </button>
          </div>
        )}

        {/* MOBILE NATIVE SLIDE-UP "TALK TO AI [THEM]" BOTTOM SHEET */}
        {mobileChatOpen && activeCard && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Talk to AI ${activeCard.candidateName}`}
            className="fixed inset-0 z-50 flex flex-col justify-end bg-[#0B1F3A]/60 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileChatOpen(false);
            }}
          >
            <div className="animate-sheet-up flex h-[82dvh] flex-col rounded-t-3xl bg-[#F4F7FB] p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-2xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="mx-auto h-1.5 w-12 rounded-full bg-[#CBD5E1]" />
                <button
                  type="button"
                  onClick={() => setMobileChatOpen(false)}
                  aria-label="Close AI chat"
                  className="absolute right-4 top-3 rounded-full bg-white border border-[#DCE4F0] p-1.5 text-[#0B1F3A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <InlineCandidateChat
                card={activeCard}
                streetSummary={location.matchedAddress}
                className="flex-1 min-h-0"
              />

              <div className="mt-2.5 grid grid-cols-2 gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={commitPass}
                  className="btn-arcade-red flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-extrabold cursor-pointer"
                >
                  <X className="h-4 w-4 stroke-[3]" />
                  Pass
                </button>
                <button
                  type="button"
                  onClick={commitDraft}
                  className="btn-arcade-blue flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-extrabold cursor-pointer"
                >
                  <Star className="h-4 w-4 fill-white text-white" />
                  Draft {firstName}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP 2-COLUMN SPLIT STAGE (lg+): PHOTO CARD LEFT + AI-THEM RIGHT   */}
      {/* ===================================================================== */}
      <div className="hidden lg:block neo-patriotic-bg min-h-[calc(100vh-70px)] pb-10">
        <div className="mx-auto max-w-6xl px-8 pt-5">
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

          {/* SLIM PROGRESS BAR + SEAT PILLS */}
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

          {deckLoading || !activeCard || !currentOffice ? (
            <div className="mt-5 flex min-h-[460px] flex-col items-center justify-center rounded-3xl bg-white border-2 border-[#DCE4F0] p-10 text-center shadow-lg">
              <Loader2 className="h-9 w-9 animate-spin text-[#2563EB]" />
              <p className="mt-4 font-display text-[18px] font-extrabold text-[#0B1F3A]">
                Loading your street&apos;s candidates &amp; official portraits…
              </p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-12 gap-6 items-stretch">
              {/* LEFT COLUMN: MAGAZINE PHOTO TINDER CARD + PASS/DRAFT DOCK */}
              <div className="relative col-span-6 flex flex-col">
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
                  <div className="relative flex-1 flex flex-col">
                    <div
                      aria-hidden="true"
                      style={{
                        transform: `scale(${nextCardScale}) translateY(${nextCardY}px)`,
                        transition: isDragging ? "none" : "transform 0.22s ease",
                      }}
                      className="pointer-events-none absolute inset-x-4 -bottom-2.5 top-2 rounded-3xl bg-[#DBEAFE] border-2 border-[#BFDBFE]"
                    />

                    {/* ACTIVE DRAGGABLE CARD */}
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
                        touchAction: "none",
                      }}
                      className="animate-card-in relative flex-1 flex flex-col cursor-grab active:cursor-grabbing overflow-hidden rounded-3xl bg-white border-2 border-[#0B1F3A] shadow-[0_18px_44px_rgba(11,31,58,0.13)]"
                    >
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

                      {/* Uncropped Portrait + Identity Header */}
                      <div className="bg-[#0B1F3A] text-white shrink-0">
                        <div className="flex items-stretch">
                          <div className="relative w-[166px] h-[208px] shrink-0">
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

                              <h2 className="mt-2.5 font-display text-[26px] font-extrabold leading-[1.08] tracking-tight text-white">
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

                      {/* 3 MAIN POLICIES + COMPACT STATS */}
                      <div className="flex-1 flex flex-col justify-between p-5">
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
                                <strong className="text-[#0B1F3A]">AI {firstName}</strong> on the
                                right or open the dossier to demand a 3-article contract.
                              </div>
                            )}
                          </div>
                        </div>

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

                  {/* DESKTOP PASS / DRAFT DOCK */}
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
                      {activeCard.isSeatOnlyCard ? "Flag Priority" : `Draft ${firstName}`}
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

              {/* RIGHT COLUMN: ALWAYS-OPEN "TALK TO AI [THEM]" */}
              <div className="col-span-6 flex flex-col">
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
    </>
  );
}
