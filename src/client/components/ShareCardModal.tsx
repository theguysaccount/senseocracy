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

    // Warm archival broadsheet paper background
    ctx.fillStyle = "#F5F2EB";
    ctx.fillRect(0, 0, W, H);

    // Crisp cotton-bond inner sheet
    ctx.fillStyle = "#FDFCF9";
    ctx.fillRect(42, 42, W - 84, H - 84);
    ctx.strokeStyle = "#DCD5C7";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    // Broadsheet double top ink rule inside sheet
    ctx.fillStyle = "#171614";
    ctx.fillRect(42, 42, W - 84, 4);
    ctx.fillRect(42, 50, W - 84, 1.5);

    // Masthead line
    ctx.fillStyle = "#171614";
    ctx.font = "500 22px Georgia, 'Times New Roman', serif";
    ctx.fillText("Senseocracy", 84, 96);

    ctx.fillStyle = "#6B655B";
    ctx.font = "500 14px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `PUBLIC DISTRICT CONTRACT · ${office.state} · ${OFFICE_TYPE_LABEL[office.officeType].toUpperCase()}`,
      W - 84,
      94
    );
    ctx.textAlign = "left";

    // Thin divider
    ctx.fillStyle = "#E7E1D5";
    ctx.fillRect(84, 114, W - 168, 1);

    // Jurisdiction Serif Headline
    ctx.fillStyle = "#171614";
    ctx.font = "400 46px Georgia, 'Times New Roman', serif";
    ctx.fillText(office.jurisdictionName.slice(0, 42), 84, 180);

    // Stark Vermilion Margin Figure
    ctx.fillStyle = "#B42318";
    ctx.font = "500 62px Georgia, 'Times New Roman', serif";
    const headlineFigure =
      remaining !== null
        ? `${formatNum(remaining)} neighbors to lock.`
        : `${formatNum(office.verifiedBlocCount)} verified ${office.verifiedBlocCount === 1 ? "neighbor" : "neighbors"} pledged.`;
    ctx.fillText(headlineFigure, 84, 260);

    // Subline
    ctx.fillStyle = "#57534A";
    ctx.font = "400 20px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
    const sub =
      office.marginVotes !== null
        ? `Last winning margin: ${formatNum(office.marginVotes)} votes (${office.electionYear}) · Verified pledged bloc: ${formatNum(office.verifiedBlocCount)}`
        : `Active on ${location.tractName || location.state} — every signature verified by street address`;
    ctx.fillText(sub, 84, 304);

    // Architectural ink progress bar
    const barX = 84;
    const barY = 336;
    const barW = W - 168;
    const barH = 10;
    ctx.fillStyle = "#E7E1D5";
    ctx.fillRect(barX, barY, barW, barH);
    const pct =
      office.marginVotes && office.marginVotes > 0
        ? Math.min(1, office.verifiedBlocCount / office.marginVotes)
        : 0;
    ctx.fillStyle = "#14532D";
    ctx.fillRect(barX, barY, Math.max(barW * pct, office.verifiedBlocCount > 0 ? 10 : 0), barH);
    if (office.marginVotes) {
      ctx.fillStyle = "#B42318";
      ctx.fillRect(barX + barW * 0.85, barY - 5, 2, barH + 10);
    }

    // Lead Contract Article Quote Block
    ctx.fillStyle = "#F5F2EB";
    ctx.fillRect(84, 382, W - 168, 122);
    ctx.fillStyle = "#14532D";
    ctx.fillRect(84, 382, 4, 122);

    ctx.fillStyle = "#14532D";
    ctx.font = "600 13px 'IBM Plex Mono', monospace";
    ctx.fillText("ARTICLE I OF THE PUBLIC CONTRACT", 108, 414);

    ctx.fillStyle = "#171614";
    ctx.font = "500 25px Georgia, 'Times New Roman', serif";
    const demandTitle = (topDemand?.title || "Three Concrete, Auditable Deliverables").slice(0, 62);
    ctx.fillText(demandTitle, 108, 452);

    ctx.fillStyle = "#57534A";
    ctx.font = "400 16px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
    const metric = (topDemand?.metricTarget || "Verified neighbors + public 90-day candidate action plan").slice(0, 88);
    ctx.fillText(metric, 108, 484);

    // Footer imprint
    ctx.fillStyle = "#6B655B";
    ctx.font = "500 14px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `GEOGRAPHIC LEVERAGE ONLY · CHECK YOUR STREET${referralCode ? ` · REF ${referralCode}` : ""}`,
      84,
      556
    );
    ctx.fillStyle = "#171614";
    ctx.textAlign = "right";
    ctx.fillText(window.location.host, W - 84, 556);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/65 p-4 backdrop-blur-[2px]"
    >
      <div className="double-rule-sheet w-full max-w-3xl overflow-hidden border border-[#171614] bg-[#FDFCF9] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E7E1D5] px-6 py-5">
          <div>
            <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#6B655B]">
              Neighborhood Dispatch · 1200×630 Broadsheet Card
            </div>
            <h3 className="mt-1 font-editorial text-[22px] font-medium text-[#171614]">
              Send to a neighbor on your street
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card modal"
            className="p-1 text-[#6B655B] hover:text-[#171614] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="border border-[#DCD5C7] bg-[#F5F2EB]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>

          <div className="border border-[#E7E1D5] bg-[#F5F2EB] px-4 py-3 text-[12px] leading-relaxed text-[#444038] break-words">
            {shareDispatch}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 bg-[#171614] px-4 py-2.5 text-[13px] font-medium text-[#FDFCF9] hover:bg-[#2C2A26] cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download Notice PNG
            </button>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(shareUrl, "link")}
                className="inline-flex items-center gap-1.5 border border-[#C7BEB0] bg-[#FDFCF9] px-3.5 py-2 text-[12px] font-medium text-[#171614] hover:border-[#171614] cursor-pointer"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-[#14532D]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? "Copied" : "Copy Link"}
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(shareDispatch, "dispatch")}
                className="inline-flex items-center gap-1.5 border border-[#C7BEB0] bg-[#FDFCF9] px-3.5 py-2 text-[12px] font-medium text-[#171614] hover:border-[#171614] cursor-pointer"
              >
                {copiedText ? <Check className="h-3.5 w-3.5 text-[#14532D]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedText ? "Copied" : "Copy Message"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
