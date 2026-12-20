import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, X } from "lucide-react";
import type {
  GeocodedLocation,
  PolicyDemand,
  PowerStackOffice,
} from "../../shared/types";
import { formatNum, OFFICE_TYPE_LABEL } from "../lib/api";

interface ShareCardModalProps {
  office: PowerStackOffice;
  location: GeocodedLocation;
  topDemand: PolicyDemand | null;
  referralCode?: string | null;
  onClose: () => void;
}

export function ShareCardModal({
  office,
  location,
  topDemand,
  referralCode,
  onClose,
}: ShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);

  const remaining =
    office.marginVotes !== null
      ? Math.max(office.marginVotes - office.verifiedBlocCount, 0)
      : null;

  const shareUrl = (() => {
    const base = window.location.origin;
    const qs = new URLSearchParams();
    qs.set("district", office.officeKey);
    if (referralCode) qs.set("ref", referralCode);
    return `${base}/?${qs.toString()}`;
  })();

  const shareDispatch =
    remaining !== null
      ? `${office.jurisdictionName} (${OFFICE_TYPE_LABEL[office.officeType]}) needs ${formatNum(remaining)} verified neighbors to match the last winning margin (${formatNum(office.marginVotes)} votes). Look up your street and sign the public contract: ${shareUrl}`
      : `Help lock the ${office.jurisdictionName} public contract on Senseocracy. Look up who represents our street and read the 60-second brief: ${shareUrl}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    // Archival White outer frame
    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, W, H);

    // Pure White inner broadsheet card
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = "#D5DDE7";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Deep Federal Navy Masthead Band inside card
    ctx.fillStyle = "#0B1F3A";
    ctx.fillRect(36, 36, W - 72, 74);

    // Republic Crimson Stripe right beneath masthead
    ctx.fillStyle = "#B91C1C";
    ctx.fillRect(36, 110, W - 72, 5);

    // Masthead typography (crisp white + crimson star)
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "500 28px Georgia, 'Times New Roman', serif";
    ctx.fillText("Senseocracy", 76, 82);

    ctx.fillStyle = "#E53E3E";
    ctx.font = "600 15px 'IBM Plex Mono', monospace";
    ctx.fillText("★", 244, 80);

    ctx.fillStyle = "#B8C7DC";
    ctx.font = "500 14px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `PUBLIC DISTRICT CONTRACT · ${office.state} · ${OFFICE_TYPE_LABEL[office.officeType].toUpperCase()}`,
      W - 76,
      80
    );
    ctx.textAlign = "left";

    // Jurisdiction Serif Headline
    ctx.fillStyle = "#0B1F3A";
    ctx.font = "400 44px Georgia, 'Times New Roman', serif";
    ctx.fillText(office.jurisdictionName.slice(0, 44), 76, 184);

    // Stark Republic Crimson Margin Callout
    ctx.fillStyle = "#B91C1C";
    ctx.font = "500 62px Georgia, 'Times New Roman', serif";
    const headlineFigure =
      remaining !== null
        ? `${formatNum(remaining)} neighbors to lock.`
        : `${formatNum(office.verifiedBlocCount)} verified ${office.verifiedBlocCount === 1 ? "neighbor" : "neighbors"} pledged.`;
    ctx.fillText(headlineFigure, 76, 264);

    // Subline
    ctx.fillStyle = "#465872";
    ctx.font = "400 20px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
    const sub =
      office.marginVotes !== null
        ? `Last winning margin: ${formatNum(office.marginVotes)} votes (${office.electionYear}) · Verified pledged bloc: ${formatNum(office.verifiedBlocCount)}`
        : `Active on ${location.tractName || location.state} — every signature verified by street address`;
    ctx.fillText(sub, 76, 308);

    // Federal Navy Progress Bar + Crimson 85% Tipping Point tick
    const barX = 76;
    const barY = 338;
    const barW = W - 152;
    const barH = 10;
    ctx.fillStyle = "#E5EBF2";
    ctx.fillRect(barX, barY, barW, barH);
    const pct =
      office.marginVotes && office.marginVotes > 0
        ? Math.min(1, office.verifiedBlocCount / office.marginVotes)
        : 0;
    ctx.fillStyle = "#163766";
    ctx.fillRect(barX, barY, Math.max(barW * pct, office.verifiedBlocCount > 0 ? 12 : 0), barH);
    if (office.marginVotes) {
      ctx.fillStyle = "#B91C1C";
      ctx.fillRect(barX + barW * 0.85, barY - 5, 2.5, barH + 10);
    }

    // Lead Contract Article Quote Block
    ctx.fillStyle = "#F1F4F8";
    ctx.fillRect(76, 384, W - 152, 122);
    ctx.fillStyle = "#0B1F3A";
    ctx.fillRect(76, 384, 4, 122);

    ctx.fillStyle = "#163766";
    ctx.font = "600 13px 'IBM Plex Mono', monospace";
    ctx.fillText("ARTICLE I OF THE PUBLIC CONTRACT", 102, 416);

    ctx.fillStyle = "#0B1F3A";
    ctx.font = "500 25px Georgia, 'Times New Roman', serif";
    const demandTitle = (topDemand?.title || "Three Concrete, Auditable Deliverables").slice(0, 62);
    ctx.fillText(demandTitle, 102, 454);

    ctx.fillStyle = "#465872";
    ctx.font = "400 16px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
    const metric = (topDemand?.metricTarget || "Verified neighbors + public 90-day candidate action plan").slice(0, 88);
    ctx.fillText(metric, 102, 486);

    // Footer imprint
    ctx.fillStyle = "#465872";
    ctx.font = "500 14px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `GEOGRAPHIC LEVERAGE ONLY · CHECK YOUR STREET${referralCode ? ` · REF ${referralCode}` : ""}`,
      76,
      558
    );
    ctx.fillStyle = "#0B1F3A";
    ctx.textAlign = "right";
    ctx.fillText(window.location.host, W - 76, 558);
    ctx.textAlign = "left";
  }, [office, location, topDemand, referralCode, remaining]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `senseocracy-notice-${office.officeKey.toLowerCase()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function handleCopy(text: string, which: "link" | "dispatch") {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "link") {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedText(true);
        setTimeout(() => setCopiedText(false), 2000);
      }
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Neighborhood Notice Card"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]"
    >
      <div className="civic-rule-sheet w-full max-w-3xl overflow-hidden border border-[#0B1F3A] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EBF2] px-6 py-5">
          <div>
            <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
              ★ Neighborhood Dispatch · 1200×630 Civic Notice Card
            </div>
            <h3 className="mt-1 font-editorial text-[22px] font-medium text-[#0B1F3A]">
              Send to a neighbor on your street
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card modal"
            className="p-1 text-[#465872] hover:text-[#0B1F3A] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="border border-[#D5DDE7] bg-[#FAF9F6]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>

          <div className="border border-[#E5EBF2] bg-[#F1F4F8] px-4 py-3 text-[12px] leading-relaxed text-[#35465E] break-words">
            {shareDispatch}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 bg-[#0B1F3A] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#163766] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download Notice PNG
            </button>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(shareUrl, "link")}
                className="inline-flex items-center gap-1.5 border border-[#B8C7DC] bg-white px-3.5 py-2 text-[12px] font-medium text-[#0B1F3A] hover:border-[#0B1F3A] cursor-pointer"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-[#163766]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? "Copied" : "Copy Link"}
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(shareDispatch, "dispatch")}
                className="inline-flex items-center gap-1.5 border border-[#B8C7DC] bg-white px-3.5 py-2 text-[12px] font-medium text-[#0B1F3A] hover:border-[#0B1F3A] cursor-pointer"
              >
                {copiedText ? <Check className="h-3.5 w-3.5 text-[#163766]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedText ? "Copied" : "Copy Message"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
