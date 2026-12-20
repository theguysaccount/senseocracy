import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";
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
      ? `${office.jurisdictionName} (${OFFICE_TYPE_LABEL[office.officeType]}) is ${formatNum(remaining)} verified voters away from matching the last Margin of Victory (${formatNum(office.marginVotes)} votes). Check your street and lock the District Contract: ${shareUrl}`
      : `Help lock the ${office.jurisdictionName} District Contract on Senseocracy. Check who represents your exact street and how few votes decide the race: ${shareUrl}`;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    // Background obsidian
    ctx.fillStyle = "#080B10";
    ctx.fillRect(0, 0, W, H);

    // Subtle tactical grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Top emerald bar
    ctx.fillStyle = "#10B981";
    ctx.fillRect(0, 0, W, 8);

    // Outer frame
    ctx.strokeStyle = "#1F2937";
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Header tag
    ctx.fillStyle = "#34D399";
    ctx.font = "700 18px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `SENSEOCRACY · ${office.tier.toUpperCase()} DISTRICT CONTRACT · ${office.officeKey}`,
      72,
      94
    );

    // Main Headline
    ctx.fillStyle = "#F4F6F9";
    ctx.font = "700 44px 'Space Grotesk', sans-serif";
    const title = office.jurisdictionName.slice(0, 44);
    ctx.fillText(title, 72, 164);

    // Big Margin vs Needed Callout
    ctx.fillStyle = "#FBBF24";
    ctx.font = "700 66px 'IBM Plex Mono', monospace";
    const headlineNum =
      remaining !== null
        ? `${formatNum(remaining)} VOTES TO LOCK`
        : `${formatNum(office.verifiedBlocCount)} VERIFIED BLOC`;
    ctx.fillText(headlineNum, 72, 256);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 22px 'Inter', sans-serif";
    const subline =
      office.marginVotes !== null
        ? `Last election Margin of Victory: ${formatNum(office.marginVotes)} votes (${office.electionYear}) · Verified Bloc: ${formatNum(office.verifiedBlocCount)}`
        : `Building verified constituent leverage across ${location.tractName || location.state}`;
    ctx.fillText(subline, 72, 302);

    // Progress bar background
    const barX = 72;
    const barY = 336;
    const barW = W - 144;
    const barH = 22;
    ctx.fillStyle = "#151C28";
    ctx.fillRect(barX, barY, barW, barH);
    const pct =
      office.marginVotes && office.marginVotes > 0
        ? Math.min(1, office.verifiedBlocCount / office.marginVotes)
        : 0;
    ctx.fillStyle = pct >= 0.85 ? "#F59E0B" : "#10B981";
    ctx.fillRect(barX, barY, Math.max(barW * pct, office.verifiedBlocCount > 0 ? 12 : 0), barH);
    // 85% Tipping Point tick
    ctx.fillStyle = "#F59E0B";
    ctx.fillRect(barX + barW * 0.85, barY - 6, 3, barH + 12);

    // Top Contract Bullet Box
    ctx.fillStyle = "#0E131B";
    ctx.fillRect(72, 396, W - 144, 118);
    ctx.strokeStyle = "#263142";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(72, 396, W - 144, 118);

    ctx.fillStyle = "#38BDF8";
    ctx.font = "700 15px 'IBM Plex Mono', monospace";
    ctx.fillText("LEAD DISTRICT CONTRACT DEMAND", 96, 430);

    ctx.fillStyle = "#F4F6F9";
    ctx.font = "600 24px 'Space Grotesk', sans-serif";
    const demandTitle = (topDemand?.title || "Public, Measurable 3-Bullet Contract").slice(0, 68);
    ctx.fillText(demandTitle, 96, 468);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "400 16px 'Inter', sans-serif";
    const metric = (topDemand?.metricTarget || "Verified constituent leverage + 90-day public action plan").slice(0, 96);
    ctx.fillText(metric, 96, 496);

    // Footer
    ctx.fillStyle = "#64748B";
    ctx.font = "600 16px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `GEOGRAPHIC LEVERAGE ONLY · CHECK YOUR STREET${referralCode ? ` · REF ${referralCode}` : ""}`,
      72,
      562
    );
    ctx.fillStyle = "#34D399";
    ctx.textAlign = "right";
    ctx.fillText(window.location.host.toUpperCase(), W - 72, 562);
    ctx.textAlign = "left";
  }, [office, location, topDemand, referralCode, remaining]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `senseocracy-${office.officeKey.toLowerCase()}.png`;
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
      // Clipboard blocked in headless environments
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recruit Your Block Share Card"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-3xl overflow-hidden rounded-xl border border-slate-700 bg-[#0E131B] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 bg-[#080B10] px-6 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-semibold uppercase tracking-widest text-emerald-400">
              <Share2 className="h-3.5 w-3.5" />
              RECRUIT YOUR BLOCK · GEOGRAPHIC LEVERAGE BRIEFING CARD
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-white">
              Sharing nationally doesn&apos;t move your bar — inviting a neighbor does.
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share card modal"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#080B10]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080B10] p-3 text-xs text-slate-300 font-mono-num break-words">
            {shareDispatch}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 font-display text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download 1200×630 PNG Card
            </button>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopy(shareUrl, "link")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080B10] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? "Link Copied" : "Copy District Link"}
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(shareDispatch, "dispatch")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080B10] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 cursor-pointer"
              >
                {copiedText ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedText ? "Dispatch Copied" : "Copy Neighbor Message"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
