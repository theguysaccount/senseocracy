import { useEffect, useRef } from "react";
import L from "leaflet";
import { Crosshair, ShieldCheck } from "lucide-react";
import type { FogPoint, GeocodedLocation, PowerStackOffice } from "../../shared/types";
import { formatNum } from "../lib/api";

interface PrecinctFogMapProps {
  location: GeocodedLocation;
  office: PowerStackOffice;
  officePoints: FogPoint[];
  statePoints: FogPoint[];
  onLockFirst: () => void;
}

export function PrecinctFogMap({
  location,
  office,
  officePoints,
  statePoints,
  onLockFirst,
}: PrecinctFogMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const activePoints = officePoints.length > 0 ? officePoints : statePoints;

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      center: [location.lat, location.lng],
      zoom: office.tier === "local" ? 12 : office.tier === "state" ? 10 : 8,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    // User's Census-geocoded block crosshair
    L.circleMarker([location.lat, location.lng], {
      radius: 7,
      color: "#38BDF8",
      weight: 2,
      fillColor: "#0EA5E9",
      fillOpacity: 0.85,
    })
      .addTo(map)
      .bindPopup(
        `<div style="font-size:12px;">
          <div style="color:#38BDF8;font-weight:700;font-family:monospace;">YOUR GEOCODED STREET</div>
          <div style="margin-top:4px;font-weight:600;">${location.matchedAddress}</div>
          <div style="color:#94A3B8;margin-top:2px;">${location.tractName || "Census Tract"}</div>
        </div>`
      );

    // Real verified Census Tracts from D1
    for (const pt of activePoints) {
      const isTargetOffice = pt.officeKey === office.officeKey;
      const radiusMeters = Math.min(2400, 500 + pt.verifiedCount * 140);
      L.circle([pt.lat, pt.lng], {
        radius: radiusMeters,
        color: isTargetOffice ? "#10B981" : "#F59E0B",
        weight: 2,
        fillColor: isTargetOffice ? "#10B981" : "#F59E0B",
        fillOpacity: 0.28,
      })
        .addTo(map)
        .bindPopup(
          `<div style="font-size:12px;">
            <div style="color:${isTargetOffice ? "#34D399" : "#FBBF24"};font-weight:700;font-family:monospace;">
              VERIFIED PRECINCT TRACT
            </div>
            <div style="margin-top:4px;font-weight:600;">${pt.tractName}</div>
            <div style="color:#94A3B8;">${pt.jurisdictionName}</div>
            <div style="margin-top:4px;font-family:monospace;color:#10B981;font-weight:700;">
              ${pt.verifiedCount} verified constituent${pt.verifiedCount === 1 ? "" : "s"}
            </div>
          </div>`
        );
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [location.lat, location.lng, location.matchedAddress, location.tractName, office.officeKey, office.tier, activePoints]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-800 bg-[#0E131B] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-widest text-emerald-400">
              <Crosshair className="h-3.5 w-3.5" />
              PRECINCT FOG-OF-WAR · LIVE CENSUS TRACT LEDGER
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Every neighborhood starts dark until real verified constituents lock their leverage.
              Blue crosshair = your street ({location.tractName || "geocoded block"}). Emerald glow
              = verified blocks for this seat.
            </p>
          </div>
          <div className="font-mono-num text-right text-xs">
            <div className="text-slate-500">LIT TRACTS IN DISTRICT</div>
            <div className="text-lg font-bold text-emerald-400">
              {formatNum(officePoints.length)}
            </div>
          </div>
        </div>

        <div
          ref={containerRef}
          className="mt-4 h-[380px] w-full overflow-hidden rounded-lg border border-slate-800"
        />

        {officePoints.length === 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-slate-700 bg-[#080B10] px-4 py-3 text-xs">
            <span className="text-slate-300">
              <strong className="text-white">0 blocks lit in {office.jurisdictionName} yet.</strong>{" "}
              Be the first verified constituent to illuminate{" "}
              <span className="font-mono-num text-sky-300">
                {location.tractName || "your Census Tract"}
              </span>
              .
            </span>
            <button
              type="button"
              onClick={onLockFirst}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 font-display text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Light Up My Tract
            </button>
          </div>
        ) : (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {officePoints.slice(0, 6).map((pt) => (
              <div
                key={`${pt.tractGeoid}-${pt.officeKey}`}
                className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs"
              >
                <span className="font-mono-num text-slate-200 truncate">{pt.tractName}</span>
                <span className="font-mono-num font-bold text-emerald-300">
                  +{formatNum(pt.verifiedCount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
