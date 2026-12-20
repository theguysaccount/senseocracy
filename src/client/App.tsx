import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  HealthStats,
  OfficeDetailResponse,
  PolicyDemand,
  PowerMapResponse,
  PowerStackOffice,
} from "../shared/types";
import {
  fetchHealth,
  fetchOfficeDetail,
  getSessionToken,
  getStoredRefCode,
  lookupPowerMap,
} from "./lib/api";
import { TopNav } from "./components/TopNav";
import { AddressHero } from "./components/AddressHero";
import { PowerStackPanel } from "./components/PowerStackPanel";
import { ContractWorkspace } from "./components/ContractWorkspace";
import { TradeoffBriefModal } from "./components/TradeoffBriefModal";
import { VerifyLeverageModal } from "./components/VerifyLeverageModal";
import { ShareCardModal } from "./components/ShareCardModal";
import { LeverageRadar } from "./components/LeverageRadar";
import { MechanismView } from "./components/MechanismView";

export function App() {
  const sessionToken = useMemo(() => getSessionToken(), []);

  const [activeView, setActiveView] = useState<"power-map" | "radar" | "mechanism">("power-map");
  const [health, setHealth] = useState<HealthStats | null>(null);

  // Clean 3-Act Flow:
  // Act I   -> !powerMap (Front Page + Address Lookup)
  // Act II  -> powerMap && !selectedOfficeKey (Your Street Ballot Sheet)
  // Act III -> powerMap && selectedOfficeKey (The Public Contract Charter)
  const [powerMap, setPowerMap] = useState<PowerMapResponse | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedOfficeKey, setSelectedOfficeKey] = useState<string | null>(null);

  // Selected Office Detail State
  const [officeDetail, setOfficeDetail] = useState<OfficeDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Active Modals
  const [briefDemand, setBriefDemand] = useState<PolicyDemand | null>(null);
  const [verifyDemand, setVerifyDemand] = useState<PolicyDemand | null>(null);
  const [shareState, setShareState] = useState<{
    topDemand: PolicyDemand | null;
    referralCode?: string | null;
  } | null>(null);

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
  }, [loadHealth]);

  const selectedOffice: PowerStackOffice | null = useMemo(() => {
    if (!powerMap || !selectedOfficeKey) return null;
    return powerMap.offices.find((o) => o.officeKey === selectedOfficeKey) || null;
  }, [powerMap, selectedOfficeKey]);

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
      // Land on Act II (Your Clean Street Ballot Sheet) so the user calmly sees all 10 layers first!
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
        hasAddress={Boolean(powerMap)}
        onResetAddress={() => {
          setPowerMap(null);
          setOfficeDetail(null);
          setSelectedOfficeKey(null);
          setLookupError(null);
        }}
      />

      <main className="flex-1">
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

        {/* ACT II: Your Street Ballot Sheet */}
        {activeView === "power-map" && powerMap && !selectedOffice && (
          <PowerStackPanel
            location={powerMap.location}
            offices={powerMap.offices}
            onSelectOffice={handleSelectOffice}
            voterLinks={powerMap.voterLinks}
            onChangeAddress={() => {
              setPowerMap(null);
              setOfficeDetail(null);
              setSelectedOfficeKey(null);
            }}
          />
        )}

        {/* ACT III: Selected District Public Contract Charter */}
        {activeView === "power-map" && powerMap && selectedOffice && (
          <ContractWorkspace
            office={selectedOffice}
            allOffices={powerMap.offices}
            location={powerMap.location}
            detail={officeDetail}
            loading={detailLoading}
            sessionToken={sessionToken}
            stateFogPoints={powerMap.fogPoints}
            onBackToBallot={() => {
              setSelectedOfficeKey(null);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onSelectOffice={handleSelectOffice}
            onOpenBrief={(demand) => setBriefDemand(demand)}
            onOpenVerify={(demand) => setVerifyDemand(demand)}
            onOpenShare={(topDemand) => setShareState({ topDemand })}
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
            <span>Public election records · U.S. Census Geocoder · Zero synthetic data</span>
          </div>
          <div className="font-mono-num text-[11px] uppercase tracking-[0.12em] text-[#9BB0CE]">
            U.S. Local, State &amp; Federal Public Contracts
          </div>
        </div>
      </footer>

      {/* Reading Sheet & Pledge Modals */}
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
    </div>
  );
}

export default App;
