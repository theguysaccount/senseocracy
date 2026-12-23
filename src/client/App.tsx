import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import type {
  DeckCandidateCard,
  HealthStats,
  OfficeDetailResponse,
  PolicyDemand,
  PowerMapResponse,
  PowerStackOffice,
  RadarRow,
  RosterPick,
  ScoutingSpecimen,
  SharedRoster,
} from "../shared/types";
import {
  fetchFrontPage,
  fetchHealth,
  fetchOfficeDetail,
  fetchSharedRoster,
  fetchSwipeDeck,
  getSessionToken,
  getStoredRefCode,
  loadLocalDraftPicks,
  lookupPowerMap,
  saveDraftPick,
  saveLocalDraftPicks,
} from "./lib/api";
import { publicUrl } from "./lib/native";
import { TopNav } from "./components/TopNav";
import { AddressHero } from "./components/AddressHero";
import { SwipeBallotDeck } from "./components/SwipeBallotDeck";

// Code-split heavy secondary views & modals (keeps Leaflet + modals out of initial bundle!)
const BallotCompleteView = lazy(() =>
  import("./components/BallotCompleteView").then((m) => ({ default: m.BallotCompleteView }))
);
const PoliticianChatDrawer = lazy(() =>
  import("./components/PoliticianChatDrawer").then((m) => ({ default: m.PoliticianChatDrawer }))
);
const PowerStackPanel = lazy(() =>
  import("./components/PowerStackPanel").then((m) => ({ default: m.PowerStackPanel }))
);
const ContractWorkspace = lazy(() =>
  import("./components/ContractWorkspace").then((m) => ({ default: m.ContractWorkspace }))
);
const TradeoffBriefModal = lazy(() =>
  import("./components/TradeoffBriefModal").then((m) => ({ default: m.TradeoffBriefModal }))
);
const VerifyLeverageModal = lazy(() =>
  import("./components/VerifyLeverageModal").then((m) => ({ default: m.VerifyLeverageModal }))
);
const ShareCardModal = lazy(() =>
  import("./components/ShareCardModal").then((m) => ({ default: m.ShareCardModal }))
);
const RosterShareModal = lazy(() =>
  import("./components/RosterShareModal").then((m) => ({ default: m.RosterShareModal }))
);
const SharedRosterView = lazy(() =>
  import("./components/SharedRosterView").then((m) => ({ default: m.SharedRosterView }))
);
const LeverageRadar = lazy(() =>
  import("./components/LeverageRadar").then((m) => ({ default: m.LeverageRadar }))
);
const MechanismView = lazy(() =>
  import("./components/MechanismView").then((m) => ({ default: m.MechanismView }))
);
const AppInfoSheet = lazy(() =>
  import("./components/AppInfoSheet").then((m) => ({ default: m.AppInfoSheet }))
);

type StreetMode = "swipe" | "complete" | "list";

function LazyFallback() {
  return (
    <div className="flex min-h-[300px] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#2563EB]" />
    </div>
  );
}

export function App() {
  // Anonymous on-device session ID (state, so "Clear My Data" can rotate it without a reload)
  const [sessionToken, setSessionToken] = useState(() => getSessionToken());
  const [showInfoSheet, setShowInfoSheet] = useState(false);

  const [activeView, setActiveView] = useState<"power-map" | "radar" | "mechanism" | "roster">(
    "power-map"
  );
  const [streetMode, setStreetMode] = useState<StreetMode>("swipe");
  const [health, setHealth] = useState<HealthStats | null>(null);
  const [specimen, setSpecimen] = useState<ScoutingSpecimen | null>(null);
  const [tightRaces, setTightRaces] = useState<RadarRow[]>([]);

  // Shared Roster View (?roster=WA-XXXXXX)
  const [sharedRoster, setSharedRoster] = useState<SharedRoster | null>(null);

  // Local Ballot Draft Roster Picks + Fun Swipe Streak
  const [draftPicks, setDraftPicks] = useState<Record<string, RosterPick>>(() =>
    loadLocalDraftPicks()
  );
  const [streakCount, setStreakCount] = useState(0);

  // Street Power Map & Swipe Deck
  const [powerMap, setPowerMap] = useState<PowerMapResponse | null>(null);
  const [deckCards, setDeckCards] = useState<DeckCandidateCard[]>([]);
  const [deckLoading, setDeckLoading] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedOfficeKey, setSelectedOfficeKey] = useState<string | null>(null);

  // Selected Office Detail (Dossier)
  const [officeDetail, setOfficeDetail] = useState<OfficeDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Live AI Politician Chat Drawer (used from BallotCompleteView)
  const [chatState, setChatState] = useState<{
    card: DeckCandidateCard;
    onDraft?: () => void;
    onPass?: () => void;
  } | null>(null);

  // Modals
  const [briefDemand, setBriefDemand] = useState<PolicyDemand | null>(null);
  const [verifyDemand, setVerifyDemand] = useState<PolicyDemand | null>(null);
  const [shareState, setShareState] = useState<{
    topDemand: PolicyDemand | null;
    referralCode?: string | null;
  } | null>(null);
  const [showRosterModal, setShowRosterModal] = useState(false);

  const loadHealth = useCallback(async () => {
    try {
      const stats = await fetchHealth();
      setHealth(stats);
    } catch {
      // Non-fatal
    }
  }, []);

  // Single fast edge-cached Front Page bootstrap request
  useEffect(() => {
    getStoredRefCode();
    fetchFrontPage()
      .then((boot) => {
        setHealth(boot.health);
        setSpecimen(boot.specimen);
        setTightRaces(boot.tightRaces);
      })
      .catch(() => {
        void loadHealth();
      });

    const params = new URLSearchParams(window.location.search);
    const slug = params.get("roster");
    if (slug) {
      fetchSharedRoster(slug)
        .then((res) => {
          setSharedRoster(res.roster);
          setActiveView("roster");
        })
        .catch(() => {});
    }
  }, [loadHealth]);

  const selectedOffice: PowerStackOffice | null = useMemo(() => {
    if (!powerMap || !selectedOfficeKey) return null;
    return powerMap.offices.find((o) => o.officeKey === selectedOfficeKey) || null;
  }, [powerMap, selectedOfficeKey]);

  const streetDraftPicks: RosterPick[] = useMemo(() => {
    if (!powerMap) return Object.values(draftPicks);
    return powerMap.offices
      .map((o) => draftPicks[o.officeKey])
      .filter((p): p is RosterPick => Boolean(p));
  }, [powerMap, draftPicks]);

  const loadOfficeDetail = useCallback(
    async (office: PowerStackOffice) => {
      setDetailLoading(true);
      try {
        const res = await fetchOfficeDetail({
          officeKey: office.officeKey,
          officeType: office.officeType,
          state: office.state,
          districtCode: office.districtCode,
          schoolLeaId: office.schoolFinance?.ncesLeaId ?? null,
          sessionToken,
        });
        setOfficeDetail(res);
      } catch {
        setOfficeDetail(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [sessionToken]
  );

  useEffect(() => {
    if (selectedOffice) {
      void loadOfficeDetail(selectedOffice);
    }
  }, [selectedOffice, loadOfficeDetail]);

  async function handleLookup(address: string) {
    setLookupLoading(true);
    setLookupError(null);
    try {
      // Single combined round-trip returns BOTH powerMap AND swipe deck cards!
      const data = await lookupPowerMap(address);
      setPowerMap(data);
      setSelectedOfficeKey(null);
      setOfficeDetail(null);
      setActiveView("power-map");
      setStreetMode("swipe");
      window.scrollTo({ top: 0, behavior: "smooth" });

      if (data.cards && data.cards.length > 0) {
        setDeckCards(data.cards);
        setDeckLoading(false);
      } else {
        setDeckLoading(true);
        setDeckCards([]);
        fetchSwipeDeck(data.offices, data.location.state)
          .then((res) => setDeckCards(res.cards))
          .catch(() => setDeckCards([]))
          .finally(() => setDeckLoading(false));
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Address lookup failed.");
    } finally {
      setLookupLoading(false);
    }
  }

  function handleSelectOffice(office: PowerStackOffice) {
    setSelectedOfficeKey(office.officeKey);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const persistPickForOffice = useCallback(
    async (office: PowerStackOffice, candidateName: string, party?: string | null) => {
      const nextPick: RosterPick = {
        officeKey: office.officeKey,
        tier: office.tier,
        officeType: office.officeType,
        jurisdictionName: office.jurisdictionName,
        candidateName,
        party: party ?? null,
        reason: draftPicks[office.officeKey]?.reason || "",
        marginVotes: office.marginVotes,
      };
      const nextMap = { ...draftPicks, [office.officeKey]: nextPick };
      setDraftPicks(nextMap);
      saveLocalDraftPicks(nextMap);

      await saveDraftPick({
        sessionToken,
        officeKey: office.officeKey,
        candidateName,
        note: nextPick.reason,
        state: office.state,
      }).catch(() => {});
    },
    [draftPicks, sessionToken]
  );

  async function handleDraftPick(candidateName: string, party?: string | null) {
    if (!selectedOffice) return;
    await persistPickForOffice(selectedOffice, candidateName, party);
  }

  function handleDraftFromDeck(card: DeckCandidateCard) {
    if (!powerMap) return;
    const office = powerMap.offices.find((o) => o.officeKey === card.officeKey);
    if (!office) return;
    void persistPickForOffice(office, card.candidateName, card.party);
  }

  function handleHoldOutFromDeck(office: PowerStackOffice) {
    void persistPickForOffice(office, "HOLDING_OUT", null);
  }

  const handleCardEnriched = useCallback(
    (
      cardId: string,
      patch: {
        photoUrl: string | null;
        topPolicies: string[];
        policySource: string | null;
        bioSnippet: string | null;
      }
    ) => {
      setDeckCards((prev) =>
        prev.map((c) =>
          c.id === cardId
            ? {
                ...c,
                photoUrl: c.photoUrl || patch.photoUrl,
                topPolicies: patch.topPolicies.length > 0 ? patch.topPolicies : c.topPolicies,
                policySource: patch.policySource || c.policySource,
                bioSnippet: patch.bioSnippet || c.bioSnippet,
              }
            : c
        )
      );
    },
    []
  );

  function handleUpdatePickReason(officeKey: string, reason: string) {
    setDraftPicks((prev) => {
      const existing = prev[officeKey];
      if (!existing) return prev;
      const next = { ...prev, [officeKey]: { ...existing, reason } };
      saveLocalDraftPicks(next);
      return next;
    });
  }

  async function handleRefreshAfterMutation() {
    if (!powerMap || !selectedOffice) return;
    const [refreshedMap] = await Promise.all([
      lookupPowerMap(powerMap.location.matchedAddress, true).catch(() => null),
      loadHealth(),
    ]);
    if (refreshedMap) {
      setPowerMap(refreshedMap);
      if (refreshedMap.cards) setDeckCards(refreshedMap.cards);
      const nextOffice =
        refreshedMap.offices.find((o) => o.officeKey === selectedOffice.officeKey) || null;
      if (nextOffice) {
        await loadOfficeDetail(nextOffice);
      }
    } else {
      await loadOfficeDetail(selectedOffice);
    }
  }

  function handleResetAddress() {
    setPowerMap(null);
    setDeckCards([]);
    setOfficeDetail(null);
    setSelectedOfficeKey(null);
    setLookupError(null);
    setStreetMode("swipe");
  }

  // Server rows + device storage were just erased (AppInfoSheet): drop every in-memory trace too.
  function handleDataCleared() {
    setDraftPicks({});
    setStreakCount(0);
    setChatState(null);
    setBriefDemand(null);
    setVerifyDemand(null);
    setShareState(null);
    setShowRosterModal(false);
    handleResetAddress();
    setActiveView("power-map");
    setSessionToken(getSessionToken());
  }

  // On mobile, Swipe Mode is a true full-bleed 100dvh native Tinder experience (hides TopNav & Footer on < lg)
  const isMobileFullScreenSwipe =
    activeView === "power-map" && Boolean(powerMap) && !selectedOffice && streetMode === "swipe";

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0B1F3A] flex flex-col">
      <div className={isMobileFullScreenSwipe ? "hidden lg:block" : ""}>
        <TopNav
          activeView={activeView}
          onChangeView={(v) => {
            setActiveView(v);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          health={health}
          draftCount={streetDraftPicks.length}
          streakCount={streakCount}
          hasAddress={Boolean(powerMap)}
          onResetAddress={handleResetAddress}
          onOpenMyRoster={() => {
            if (powerMap && streetDraftPicks.length > 0) {
              setSelectedOfficeKey(null);
              setActiveView("power-map");
              setStreetMode("complete");
              setShowRosterModal(true);
            }
          }}
          onOpenInfo={() => setShowInfoSheet(true)}
        />
      </div>

      <main className="flex-1">
        <Suspense fallback={<LazyFallback />}>
          {activeView === "roster" && sharedRoster && (
            <SharedRosterView
              roster={sharedRoster}
              onBuildOwnRoster={() => {
                window.history.replaceState({}, "", "/");
                setSharedRoster(null);
                setActiveView("power-map");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {/* ACT I: Neo-Modern Gamified Red, White & Blue Front Page */}
          {activeView === "power-map" && !powerMap && (
            <AddressHero
              onLookup={handleLookup}
              loading={lookupLoading}
              error={lookupError}
              health={health}
              specimen={specimen}
              tightRaces={tightRaces}
              onOpenRadar={() => {
                setActiveView("radar");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {/* ACT II-A: TINDER FOR POLITICIANS (Full-Screen Mobile + 2-Col Desktop) */}
          {activeView === "power-map" &&
            powerMap &&
            !selectedOffice &&
            streetMode === "swipe" && (
              <SwipeBallotDeck
                location={powerMap.location}
                offices={powerMap.offices}
                cards={deckCards}
                deckLoading={deckLoading}
                draftPicks={draftPicks}
                streakCount={streakCount}
                onCardEnriched={handleCardEnriched}
                onDraftCard={handleDraftFromDeck}
                onHoldOutSeat={handleHoldOutFromDeck}
                onOpenDossier={handleSelectOffice}
                onSwitchToList={() => {
                  setStreetMode("list");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onFinishBallot={() => {
                  setStreetMode("complete");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onChangeAddress={handleResetAddress}
                onIncrementStreak={() => setStreakCount((n) => n + 1)}
                onOpenInfo={() => setShowInfoSheet(true)}
              />
            )}

          {/* ACT II-B: BALLOT COMPLETE CELEBRATION & SHARE SUMMARY */}
          {activeView === "power-map" &&
            powerMap &&
            !selectedOffice &&
            streetMode === "complete" && (
              <BallotCompleteView
                location={powerMap.location}
                offices={powerMap.offices}
                cards={deckCards}
                draftPicks={draftPicks}
                streakCount={streakCount}
                voterLinks={powerMap.voterLinks}
                onShareRoster={() => setShowRosterModal(true)}
                onResumeSwiping={() => {
                  setStreetMode("swipe");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onViewList={() => {
                  setStreetMode("list");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onOpenDossier={handleSelectOffice}
                onOpenChat={(card) => setChatState({ card })}
                onChangeAddress={handleResetAddress}
              />
            )}

          {/* ACT II-C: FULL STREET BALLOT LIST VIEW */}
          {activeView === "power-map" &&
            powerMap &&
            !selectedOffice &&
            streetMode === "list" && (
              <PowerStackPanel
                location={powerMap.location}
                offices={powerMap.offices}
                draftPicks={draftPicks}
                onSelectOffice={handleSelectOffice}
                voterLinks={powerMap.voterLinks}
                onChangeAddress={handleResetAddress}
                onOpenRosterShare={() => setShowRosterModal(true)}
                onSwitchToSwipe={() => {
                  setStreetMode("swipe");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}

          {/* ACT III: FULL SEAT DOSSIER, 60-SEC BRIEF & SWING-VOTE CONTRACT */}
          {activeView === "power-map" && powerMap && selectedOffice && (
            <ContractWorkspace
              office={selectedOffice}
              allOffices={powerMap.offices}
              location={powerMap.location}
              detail={officeDetail}
              loading={detailLoading}
              sessionToken={sessionToken}
              stateFogPoints={powerMap.fogPoints}
              currentPick={draftPicks[selectedOffice.officeKey] || null}
              onDraftPick={handleDraftPick}
              onBackToBallot={() => {
                setSelectedOfficeKey(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onSelectOffice={handleSelectOffice}
              onOpenBrief={(demand) => setBriefDemand(demand)}
              onOpenVerify={(demand) => setVerifyDemand(demand)}
              onOpenShare={(topDemand) => setShareState({ topDemand })}
              onOpenRosterShare={() => {
                if (streetDraftPicks.length > 0) setShowRosterModal(true);
                else setShareState({ topDemand: officeDetail?.demands[0] ?? null });
              }}
              onRefresh={handleRefreshAfterMutation}
            />
          )}

          {activeView === "radar" && (
            <LeverageRadar
              onLookupStateExample={() => {
                handleResetAddress();
                setActiveView("power-map");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}

          {activeView === "mechanism" && (
            <MechanismView
              health={health}
              onStartPowerMap={() => {
                setActiveView("power-map");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </Suspense>
      </main>

      {/* Footer (hidden on mobile during full-screen Tinder swipe mode) */}
      <footer
        className={`${isMobileFullScreenSwipe ? "hidden lg:block" : ""} mt-10 bg-[#0B1F3A] text-[#B8C7DC]`}
      >
        <div className="h-[4px] w-full patriotic-stripe" />
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-[12px] sm:px-8">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-display text-[17px] font-extrabold text-white">Senseocracy</span>
            <span className="text-[#E11D48] text-[12px]">★</span>
            <span>
              Official FEC filings · U.S. Census Geocoder · 119th Congress roll calls · Live AI
              grounded in public records
            </span>
          </div>
          <div className="font-mono-num text-[11px] font-bold uppercase tracking-[0.12em] text-[#93C5FD]">
            Swipe · Talk · Draft
          </div>
        </div>
      </footer>

      {/* Lazy Modals */}
      <Suspense fallback={null}>
        {chatState && (
          <PoliticianChatDrawer
            card={chatState.card}
            streetSummary={powerMap?.location.matchedAddress}
            canDraft={Boolean(powerMap)}
            onDraftFromChat={
              chatState.onDraft ||
              (powerMap
                ? () => {
                    if (chatState.card.isSeatOnlyCard) {
                      const office = powerMap.offices.find(
                        (o) => o.officeKey === chatState.card.officeKey
                      );
                      if (office) handleHoldOutFromDeck(office);
                    } else {
                      handleDraftFromDeck(chatState.card);
                    }
                    setStreakCount((n) => n + 1);
                  }
                : undefined)
            }
            onPassFromChat={
              chatState.onPass ||
              (powerMap
                ? () => {
                    const office = powerMap.offices.find(
                      (o) => o.officeKey === chatState.card.officeKey
                    );
                    if (office) handleHoldOutFromDeck(office);
                  }
                : undefined)
            }
            onClose={() => setChatState(null)}
          />
        )}

        {briefDemand && selectedOffice && (
          <TradeoffBriefModal
            office={selectedOffice}
            demand={briefDemand}
            sessionToken={sessionToken}
            onClose={() => setBriefDemand(null)}
            onCleared={(cleared) => {
              setOfficeDetail((prev) =>
                prev
                  ? {
                      ...prev,
                      demands: prev.demands.map((d) =>
                        d.id === cleared.id ? { ...d, clearedBySession: true } : d
                      ),
                    }
                  : prev
              );
            }}
            onProceedToLock={(cleared) => {
              setBriefDemand(null);
              setVerifyDemand(cleared);
            }}
          />
        )}

        {verifyDemand && selectedOffice && powerMap && (
          <VerifyLeverageModal
            office={selectedOffice}
            demand={verifyDemand}
            location={powerMap.location}
            voterLinks={powerMap.voterLinks}
            sessionToken={sessionToken}
            onClose={() => setVerifyDemand(null)}
            onVerified={() => {
              void handleRefreshAfterMutation();
            }}
            onOpenShareWithRef={(referralCode) => {
              const target = verifyDemand;
              setVerifyDemand(null);
              setShareState({ topDemand: target, referralCode });
            }}
          />
        )}

        {shareState && selectedOffice && powerMap && (
          <ShareCardModal
            office={selectedOffice}
            location={powerMap.location}
            topDemand={shareState.topDemand}
            referralCode={shareState.referralCode}
            onClose={() => setShareState(null)}
          />
        )}

        {showRosterModal && powerMap && streetDraftPicks.length > 0 && (
          <RosterShareModal
            location={powerMap.location}
            picks={streetDraftPicks}
            onUpdatePickReason={handleUpdatePickReason}
            onClose={() => setShowRosterModal(false)}
          />
        )}

        {showInfoSheet && (
          <AppInfoSheet
            localPickCount={Object.keys(draftPicks).length}
            onClose={() => setShowInfoSheet(false)}
            onDataCleared={handleDataCleared}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
