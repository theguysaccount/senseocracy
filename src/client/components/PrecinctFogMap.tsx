import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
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

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);

    // User's street crosshair in Republic Crimson + Federal Navy border
    L.circleMarker([location.lat, location.lng], {
      radius: 6,
      color: "#0B1F3A",
      weight: 2,
      fillColor: "#B91C1C",
      fillOpacity: 0.95,
    })
      .addTo(map)
      .bindPopup(
        `<div style="font-size:12px;line-height:1.4;">
          <div style="font-family:'IBM Plex Mono',monospace;font-size:10px;text-transform:uppercase;color:#B91C1C;">Your Geocoded Block</div>
          <div style="margin-top:3px;font-weight:600;color:#0B1F3A;">${location.matchedAddress}</div>
          <div style="color:#465872;">${location.tractName || "Census Tract"}</div>
        </div>`
      );

    // Real verified Census Tracts in Federal Civic Blue
    for (const pt of activePoints) {
      const isTargetOffice = pt.officeKey === office.officeKey;
      const radiusMeters = Math.min(2200, 480 + pt.verifiedCount * 140);
      L.circle([pt.lat, pt.lng], {
        radius: radiusMeters,
        color: isTargetOffice ? "#163766" : "#B91C1C",
        weight: 1.5,
        fillColor: isTargetOffice ? "#1D4ED8" : "#B91C1C",
        fillOpacity: 0.22,
      })
        .addTo(map)
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4;">
            <div style="font-family:'IBM Plex Mono',monospace;font-size:10px;text-transform:uppercase;color:#163766;">Verified Census Tract</div>
            <div style="margin-top:3px;font-weight:600;color:#0B1F3A;">${pt.tractName}</div>
            <div style="color:#465872;">${pt.jurisdictionName}</div>
            <div style="margin-top:4px;font-family:'IBM Plex Mono',monospace;font-weight:600;color:#1D4ED8;">
              ${pt.verifiedCount} verified neighbor${pt.verifiedCount === 1 ? "" : "s"}
            </div>
          </div>`
        );
    }

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [
    location.lat,
    location.lng,
    location.matchedAddress,
    location.tractName,
    office.officeKey,
    office.tier,
    activePoints,
  ]);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="font-editorial text-[24px] font-medium text-[#0B1F3A]">
            IV. Your Neighborhood on the Map
          </h2>
          <p className="mt-1 text-[14px] text-[#465872]">
            Leverage only works geographically. Inviting a stranger across the country doesn&apos;t
            move this bar — illuminating your own census tract does.
          </p>
        </div>
        <div className="font-mono-num text-[12px] text-[#465872]">
          Active tracts:{" "}
          <strong className="text-[#163766]">{formatNum(officePoints.length)}</strong>
        </div>
      </div>

      <div
        ref={containerRef}
        className="mt-5 h-[340px] w-full border border-[#D5DDE7]"
      />

      {officePoints.length === 0 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-[#D5DDE7] bg-[#F1F4F8] px-4 py-3 text-[13px]">
          <span className="text-[#35465E]">
            No tracts lit in <strong className="text-[#0B1F3A]">{office.jurisdictionName}</strong>{" "}
            yet. Put the first verified mark on{" "}
            <span className="font-mono-num text-[12px] text-[#0B1F3A]">
              {location.tractName || "your block"}
            </span>
            .
          </span>
          <button
            type="button"
            onClick={onLockFirst}
            className="bg-[#0B1F3A] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#163766] cursor-pointer"
          >
            Start with Article I →
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {officePoints.slice(0, 6).map((pt) => (
            <div
              key={`${pt.tractGeoid}-${pt.officeKey}`}
              className="flex items-center justify-between border border-[#D5DDE7] bg-[#F1F4F8] px-3 py-2 text-[12px]"
            >
              <span className="font-mono-num text-[#0B1F3A] truncate">{pt.tractName}</span>
              <span className="font-mono-num font-semibold text-[#1D4ED8]">
                +{formatNum(pt.verifiedCount)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
