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

  // Power Map State
  const [powerMap, setPowerMap] = useState<PowerMapResponse | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedOfficeKey, setSelectedOfficeKey] = useState<string>("");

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
    if (!powerMap) return null;
    return (
      powerMap.offices.find((o) => o.officeKey === selectedOfficeKey) ||
      powerMap.offices[0] ||
      null
    );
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
      // Prefer first office with a certified margin, else first local office
      const firstWithMargin =
        data.offices.find((o) => o.tier === "local" && o.marginVotes !== null) ||
        data.offices.find((o) => o.tier === "state" && o.marginVotes !== null) ||
        data.offices.find((o) => o.marginVotes !== null) ||
        data.offices[0];
      setSelectedOfficeKey(firstWithMargin?.officeKey || "");
      setActiveView("power-map");
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Address lookup failed.");
    } finally {
      setLookupLoading(false);
    }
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
        refreshedMap.offices.find((o) => o.officeKey === selectedOffice.officeKey) ||
        refreshedMap.offices[0];
      if (nextOffice) {
        await loadOfficeDetail(nextOffice);
      }
    } else {
      await loadOfficeDetail(selectedOffice);
    }
  }

  return (
    <div className="min-h-screen bg-[#080B10] text-[#F4F6F9]">
      <TopNav
        activeView={activeView}
        onChangeView={setActiveView}
        health={health}
        hasAddress={Boolean(powerMap)}
        onResetAddress={() => {
          setPowerMap(null);
          setOfficeDetail(null);
          setSelectedOfficeKey("");
          setLookupError(null);
        }}
      />

      <main>
        {activeView === "power-map" && !powerMap && (
          <AddressHero
            onLookup={handleLookup}
            loading={lookupLoading}
            error={lookupError}
            health={health}
            onOpenRadar={() => setActiveView("radar")}
          />
        )}

        {activeView === "power-map" && powerMap && selectedOffice && (
          <div className="mx-auto max-w-7xl px-4 py-6">
            <div className="grid gap-6 lg:grid-cols-12 items-start">
              {/* Left Column: Nested Personal Power Stack */}
              <div className="lg:col-span-5">
                <PowerStackPanel
                  location={powerMap.location}
                  offices={powerMap.offices}
                  selectedOfficeKey={selectedOffice.officeKey}
                  onSelectOffice={(off) => setSelectedOfficeKey(off.officeKey)}
                  voterLinks={powerMap.voterLinks}
                  onChangeAddress={() => {
                    setPowerMap(null);
                    setOfficeDetail(null);
                    setSelectedOfficeKey("");
                  }}
                />
              </div>

              {/* Right Column: Selected District Contract Command Workspace */}
              <div className="lg:col-span-7">
                <ContractWorkspace
                  office={selectedOffice}
                  location={powerMap.location}
                  detail={officeDetail}
                  loading={detailLoading}
                  sessionToken={sessionToken}
                  stateFogPoints={powerMap.fogPoints}
                  onOpenBrief={(demand) => setBriefDemand(demand)}
                  onOpenVerify={(demand) => setVerifyDemand(demand)}
                  onOpenShare={(topDemand) => setShareState({ topDemand })}
                  onRefresh={handleRefreshAfterMutation}
                />
              </div>
            </div>
          </div>
        )}

        {activeView === "radar" && (
          <LeverageRadar
            onLookupStateExample={() => {
              setPowerMap(null);
              setActiveView("power-map");
            }}
          />
        )}

        {activeView === "mechanism" && (
          <MechanismView
            health={health}
            onStartPowerMap={() => setActiveView("power-map")}
          />
        )}
      </main>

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
    </div>
  );
}

export default App;
