import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  HealthStats,
  OfficeDetailResponse,
  PolicyDemand,
  PowerMapResponse,
  PowerStackOffice,
  RosterPick,
  SharedRoster,
} from "../shared/types";
import {
  fetchHealth,
  fetchOfficeDetail,
  fetchSharedRoster,
  getSessionToken,
  getStoredRefCode,
  loadLocalDraftPicks,
  lookupPowerMap,
  saveDraftPick,
  saveLocalDraftPicks,
} from "./lib/api";
import { TopNav } from "./components/TopNav";
import { AddressHero } from "./components/AddressHero";
import { PowerStackPanel } from "./components/PowerStackPanel";
import { ContractWorkspace } from "./components/ContractWorkspace";
import { TradeoffBriefModal } from "./components/TradeoffBriefModal";
import { VerifyLeverageModal } from "./components/VerifyLeverageModal";
import { ShareCardModal } from "./components/ShareCardModal";
import { RosterShareModal } from "./components/RosterShareModal";
import { SharedRosterView } from "./components/SharedRosterView";
import { LeverageRadar } from "./components/LeverageRadar";
import { MechanismView } from "./components/MechanismView";

export function App() {
  const sessionToken = useMemo(() => getSessionToken(), []);

  const [activeView, setActiveView] = useState<"power-map" | "radar" | "mechanism" | "roster">(
    "power-map"
  );
  const [health, setHealth] = useState<HealthStats | null>(null);

  // Shared Roster View (?roster=WA-XXXXXX)
  const [sharedRoster, setSharedRoster] = useState<SharedRoster | null>(null);

  // Local Ballot Draft Roster Picks
  const [draftPicks, setDraftPicks] = useState<Record<string, RosterPick>>(() =>
    loadLocalDraftPicks()
  );

  // 3-Act Flow
  const [powerMap, setPowerMap] = useState<PowerMapResponse | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedOfficeKey, setSelectedOfficeKey] = useState<string | null>(null);

  // Selected Office Detail
  const [officeDetail, setOfficeDetail] = useState<OfficeDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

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

  useEffect(() => {
    getStoredRefCode();
    void loadHealth();

    // Check for ?roster=<slug> shared friend link
    const params = new URLSearchParams(window.location.search);
    const slug = params.get("roster");
    if (slug) {
      fetchSharedRoster(slug)
        .then((res) => {
          setSharedRoster(res.roster);
          setActiveView("roster");
        })
        .catch(() => {
          // Invalid slug falls back cleanly to Front Page
        });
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
      const data = await lookupPowerMap(address);
      setPowerMap(data);
      setSelectedOfficeKey(null);
      setOfficeDetail(null);
      setActiveView("power-map");
      window.scrollTo({ top: 0, behavior: "smooth" });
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

  async function handleDraftPick(candidateName: string, party?: string | null) {
    if (!selectedOffice) return;
    const nextPick: RosterPick = {
      officeKey: selectedOffice.officeKey,
      tier: selectedOffice.tier,
      officeType: selectedOffice.officeType,
      jurisdictionName: selectedOffice.jurisdictionName,
      candidateName,
      party: party ?? null,
      reason: draftPicks[selectedOffice.officeKey]?.reason || "",
      marginVotes: selectedOffice.marginVotes,
    };
    const nextMap = { ...draftPicks, [selectedOffice.officeKey]: nextPick };
    setDraftPicks(nextMap);
    saveLocalDraftPicks(nextMap);

    await saveDraftPick({
      sessionToken,
      officeKey: selectedOffice.officeKey,
      candidateName,
      note: nextPick.reason,
      state: selectedOffice.state,
    }).catch(() => {});
  }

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
      lookupPowerMap(powerMap.location.matchedAddress).catch(() => null),
      loadHealth(),
    ]);
    if (refreshedMap) {
      setPowerMap(refreshedMap);
      const nextOffice =
        refreshedMap.offices.find((o) => o.officeKey === selectedOffice.officeKey) || null;
      if (nextOffice) {
        await loadOfficeDetail(nextOffice);
      }
    } else {
      await loadOfficeDetail(selectedOffice);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0B1F3A] flex flex-col">
      <TopNav
        activeView={activeView}
        onChangeView={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        health={health}
        draftCount={streetDraftPicks.length}
        hasAddress={Boolean(powerMap)}
        onResetAddress={() => {
          setPowerMap(null);
          setOfficeDetail(null);
          setSelectedOfficeKey(null);
          setLookupError(null);
        }}
        onOpenMyRoster={() => {
          if (powerMap && streetDraftPicks.length > 0) {
            setShowRosterModal(true);
          }
        }}
      />

      <main className="flex-1">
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

        {/* ACT I: Front Page */}
        {activeView === "power-map" && !powerMap && (
          <AddressHero
            onLookup={handleLookup}
            loading={lookupLoading}
            error={lookupError}
            health={health}
            onOpenRadar={() => {
              setActiveView("radar");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {/* ACT II: Your Street Ballot Draft Board */}
        {activeView === "power-map" && powerMap && !selectedOffice && (
          <PowerStackPanel
            location={powerMap.location}
            offices={powerMap.offices}
            draftPicks={draftPicks}
            onSelectOffice={handleSelectOffice}
            voterLinks={powerMap.voterLinks}
            onChangeAddress={() => {
              setPowerMap(null);
              setOfficeDetail(null);
              setSelectedOfficeKey(null);
            }}
            onOpenRosterShare={() => setShowRosterModal(true)}
          />
        )}

        {/* ACT III: Seat Scouting Room & Swing-Vote Contract */}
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
              setPowerMap(null);
              setSelectedOfficeKey(null);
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
      </main>

      {/* Quiet Federal Navy Colophon Footer */}
      <footer className="mt-16 border-t-[3px] border-[#B91C1C] bg-[#0B1F3A] text-[#B8C7DC]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-[12px] sm:px-8">
          <div className="flex items-baseline gap-3">
            <span className="font-editorial text-[17px] text-white">Senseocracy</span>
            <span className="text-[#E53E3E] text-[10px]">★</span>
            <span>FEC filings · U.S. Census Geocoder · 119th Congress roll calls · Zero fake scores</span>
          </div>
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#9BB0CE]">
            Draft Your Government
          </div>
        </div>
      </footer>

      {/* Modals */}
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
    </div>
  );
}

export default App;
