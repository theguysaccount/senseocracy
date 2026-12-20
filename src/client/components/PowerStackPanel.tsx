import { useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  MapPin,
  RefreshCw,
} from "lucide-react";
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
  selectedOfficeKey: string;
  onSelectOffice: (office: PowerStackOffice) => void;
  voterLinks: VoterLinks | null;
  onChangeAddress: () => void;
}

const TIER_ORDER: Tier[] = ["local", "state", "national"];

export function PowerStackPanel({
  location,
  offices,
  selectedOfficeKey,
  onSelectOffice,
  voterLinks,
  onChangeAddress,
}: PowerStackPanelProps) {
  const [tierFilter, setTierFilter] = useState<"all" | Tier>("all");

  const visibleTiers = tierFilter === "all" ? TIER_ORDER : [tierFilter];

  return (
    <div className="space-y-4">
      {/* Geocoded Street Banner */}
      <div className="rounded-xl border border-slate-800 bg-[#0E131B] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
              <MapPin className="h-3 w-3" />
              CENSUS-GEOCODED POWER STACK
            </div>
            <h1 className="mt-1 font-display text-lg font-bold text-white leading-snug">
              {location.matchedAddress}
            </h1>
            <div className="mt-2 flex flex-wrap gap-1.5 font-mono-num text-[10px] text-slate-300">
              {location.tractName && (
                <span className="rounded border border-slate-700/80 bg-[#080B10] px-2 py-0.5">
                  {location.tractName}
                </span>
              )}
              {location.congressionalDistrict && (
                <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-200">
                  {location.state}-
                  {location.congressionalDistrict === "00" ? "AL" : location.congressionalDistrict}
                </span>
              )}
              {location.stateSenateDistrict && (
                <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-200">
                  SD-{location.stateSenateDistrict}
                </span>
              )}
              {location.stateHouseDistrict && (
                <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-sky-200">
                  HD-{location.stateHouseDistrict}
                </span>
              )}
              {location.countyName && (
                <span className="rounded border border-slate-700/80 bg-[#080B10] px-2 py-0.5">
                  {location.countyName}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onChangeAddress}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#080B10] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Change Street
          </button>
        </div>

        {/* Official Voter Registration Link */}
        {voterLinks?.checkRegistrationUrl && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-xs">
            <span className="text-slate-400">
              {offices.length} elected layers govern this exact street.
            </span>
            <a
              href={voterLinks.checkRegistrationUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono-num text-[11px] text-sky-300 hover:text-sky-200"
            >
              Official {location.state} Voter Registration Check
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}
      </div>

      {/* Tier Filter Tabs */}
      <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-800 bg-[#0E131B] p-1">
        {(["all", "local", "state", "national"] as const).map((t) => {
          const count =
            t === "all" ? offices.length : offices.filter((o) => o.tier === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTierFilter(t)}
              className={`rounded-md px-2 py-1.5 font-mono-num text-[11px] font-medium uppercase tracking-wider transition cursor-pointer ${
                tierFilter === t
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {t} ({count})
            </button>
          );
        })}
      </div>

      {/* Nested Leverage Stack */}
      <div className="space-y-5">
        {visibleTiers.map((tier) => {
          const group = offices.filter((o) => o.tier === tier);
          if (group.length === 0) return null;
          const meta = TIER_META[tier];

          return (
            <section key={tier} className="space-y-2">
              <div className="flex items-baseline justify-between px-1">
                <span className="font-mono-num text-[11px] font-bold tracking-widest text-slate-300">
                  {meta.label}
                </span>
                <span className="text-[11px] text-slate-500 hidden sm:inline">
                  {meta.subtitle}
                </span>
              </div>

              <div className="space-y-2">
                {group.map((office) => {
                  const selected = office.officeKey === selectedOfficeKey;
                  const pctBar =
                    office.thresholdPct !== null
                      ? Math.min(Math.max(office.thresholdPct, 0), 100)
                      : 0;

                  return (
                    <button
                      key={office.officeKey}
                      type="button"
                      onClick={() => onSelectOffice(office)}
                      className={`w-full rounded-xl border border-l-2 p-4 text-left transition cursor-pointer ${
                        meta.borderClass
                      } ${
                        selected
                          ? "border-emerald-500/70 bg-[#131B27] shadow-lg shadow-emerald-950/30"
                          : "border-slate-800/90 bg-[#0E131B] hover:border-slate-700 hover:bg-[#111824]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex rounded border px-1.5 py-0.5 font-mono-num text-[10px] font-semibold uppercase ${meta.badgeClass}`}
                            >
                              {OFFICE_TYPE_LABEL[office.officeType]}
                            </span>
                            {office.electionYear && (
                              <span className="font-mono-num text-[10px] text-slate-500">
                                {office.electionYear} RESULT
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 font-display text-sm font-semibold text-white truncate">
                            {office.jurisdictionName}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-400 truncate">
                            {office.incumbentName ? (
                              <>
                                {office.officeType === "president"
                                  ? `${office.electionYear || 2024} State Winner: `
                                  : "Current: "}
                                <span className="text-slate-200">{office.incumbentName}</span>
                                {office.incumbentParty ? ` (${office.incumbentParty})` : ""}
                              </>
                            ) : (
                              "Open local roster — inspect contract & candidates"
                            )}
                          </p>
                        </div>

                        {/* Stark Margin of Victory Number */}
                        <div className="shrink-0 text-right">
                          {office.marginVotes !== null ? (
                            <>
                              <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                                Last Margin
                              </div>
                              <div className="font-mono-num text-lg font-bold text-amber-300 leading-tight">
                                {formatNum(office.marginVotes)}
                              </div>
                              <div className="font-mono-num text-[10px] text-slate-400">
                                {office.marginPct !== null
                                  ? `${office.marginPct}% spread`
                                  : "votes"}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                                Swing Margin
                              </div>
                              <div className="font-mono-num text-xs font-medium text-slate-400 mt-0.5">
                                Canvass Pending
                              </div>
                              {office.schoolFinance?.totalRevenue && (
                                <div className="font-mono-num text-[10px] text-emerald-300/90 mt-0.5">
                                  Budget: {formatUsdCompact(office.schoolFinance.totalRevenue)}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Bloomberg-style Live Threshold Bar */}
                      <div className="mt-3 pt-2.5 border-t border-slate-800/80">
                        <div className="flex items-center justify-between font-mono-num text-[11px]">
                          <span className="text-slate-300">
                            <strong className="text-emerald-300">
                              {formatNum(office.verifiedBlocCount)}
                            </strong>{" "}
                            {office.marginVotes !== null
                              ? `/ ${formatNum(office.marginVotes)} verified bloc`
                              : "verified constituents pledged"}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            {office.status === "contract_locked" && (
                              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                <CheckCircle2 className="h-3 w-3" />
                                LOCKED 100%
                              </span>
                            )}
                            {office.status === "tipping_point" && (
                              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                                <AlertTriangle className="h-3 w-3" />
                                TIPPING POINT
                              </span>
                            )}
                            {office.status === "building" && office.thresholdPct !== null && (
                              <span className="text-slate-400">{office.thresholdPct}%</span>
                            )}
                            {office.status === "margin_pending" && (
                              <span className="text-slate-500">BUILDING</span>
                            )}
                            <ChevronRight
                              className={`h-3.5 w-3.5 transition ${
                                selected ? "text-emerald-400 translate-x-0.5" : "text-slate-600"
                              }`}
                            />
                          </span>
                        </div>

                        <div className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              office.status === "contract_locked"
                                ? "bg-emerald-400"
                                : office.status === "tipping_point"
                                  ? "bg-amber-400"
                                  : "bg-emerald-500/80"
                            }`}
                            style={{ width: `${pctBar}%` }}
                          />
                          {/* 85% Tipping Point Marker */}
                          {office.marginVotes !== null && (
                            <div
                              title="85% Tipping Point Threshold"
                              className="absolute top-0 bottom-0 w-px bg-amber-400/70"
                              style={{ left: "85%" }}
                            />
                          )}
                        </div>

                        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            {office.candidateCommitmentCount > 0 ? (
                              <span className="text-emerald-300 font-mono-num">
                                {office.candidateCommitmentCount} candidate
                                {office.candidateCommitmentCount === 1 ? "" : "s"} publicly
                                committed
                              </span>
                            ) : (
                              "0 candidates publicly committed yet"
                            )}
                          </span>
                          {office.incumbentUrl && (
                            <span className="inline-flex items-center gap-0.5 text-slate-400">
                              Contract <ArrowUpRight className="h-3 w-3" />
                            </span>
                          )}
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
