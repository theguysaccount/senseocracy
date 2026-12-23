import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, Share2, Star, X } from "lucide-react";
import type { GeocodedLocation, RosterPick } from "../../shared/types";
import { OFFICE_TYPE_LABEL, publishSharedRoster } from "../lib/api";
import {
  canvasToPngFile,
  haptic,
  hasShareSheet,
  publicHost,
  publicOrigin,
  shareContent,
} from "../lib/native";

interface RosterShareModalProps {
  location: GeocodedLocation;
  picks: RosterPick[];
  onUpdatePickReason: (officeKey: string, reason: string) => void;
  onClose: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function RosterShareModal({
  location,
  picks,
  onUpdatePickReason,
  onClose,
}: RosterShareModalProps) {
  const [authorName, setAuthorName] = useState("");
  const [headlineNote, setHeadlineNote] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const cityLabel = location.placeName
    ? `${location.placeName.replace(/\s+(city|town|village)$/i, "")}, ${location.state}`
    : `${location.countyName || location.stateName}, ${location.state}`;

  const shareUrl = publishedSlug
    ? `${publicOrigin()}/?roster=${publishedSlug}`
    : publicOrigin();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    // Bright Neo-Modern Porcelain Backdrop
    ctx.fillStyle = "#F4F7FB";
    ctx.fillRect(0, 0, W, H);

    // Subtle Patriotic Corner Glows
    const blueGlow = ctx.createRadialGradient(120, 80, 10, 120, 80, 380);
    blueGlow.addColorStop(0, "rgba(37, 99, 235, 0.14)");
    blueGlow.addColorStop(1, "rgba(37, 99, 235, 0)");
    ctx.fillStyle = blueGlow;
    ctx.fillRect(0, 0, W, H);

    const redGlow = ctx.createRadialGradient(W - 120, H - 80, 10, W - 120, H - 80, 380);
    redGlow.addColorStop(0, "rgba(225, 29, 72, 0.12)");
    redGlow.addColorStop(1, "rgba(225, 29, 72, 0)");
    ctx.fillStyle = redGlow;
    ctx.fillRect(0, 0, W, H);

    // Main Crisp White Rounded Card
    drawRoundedRect(ctx, 36, 32, W - 72, H - 64, 24);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0B1F3A";
    ctx.stroke();

    // Clip inner header band
    ctx.save();
    drawRoundedRect(ctx, 36, 32, W - 72, H - 64, 24);
    ctx.clip();

    // Federal Navy Header
    ctx.fillStyle = "#0B1F3A";
    ctx.fillRect(36, 32, W - 72, 82);

    // Patriotic Cobalt -> Crimson Gradient Ribbon
    const grad = ctx.createLinearGradient(36, 0, W - 36, 0);
    grad.addColorStop(0, "#2563EB");
    grad.addColorStop(1, "#E11D48");
    ctx.fillStyle = grad;
    ctx.fillRect(36, 114, W - 72, 6);
    ctx.restore();

    // Brand Mark in Header
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 28px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("★ Senseocracy", 74, 83);

    ctx.fillStyle = "#93C5FD";
    ctx.font = "700 14px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(`MY SWIPED BALLOT · ${cityLabel.toUpperCase()}`, W - 74, 80);
    ctx.textAlign = "left";

    // Headline
    ctx.fillStyle = "#0B1F3A";
    ctx.font = "800 36px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    const owner = authorName.trim() ? `${authorName.trim()}'s Ballot Lineup` : "My Ballot Lineup";
    ctx.fillText(owner.slice(0, 42), 74, 174);

    ctx.fillStyle = "#475B78";
    ctx.font = "600 16px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
    const sub =
      headlineNote.trim() ||
      `Drafted on real FEC stats, voting attendance & AI public-record Q&A — ${cityLabel}`;
    ctx.fillText(sub.slice(0, 88), 74, 204);

    // Roster Pick Pills (up to 6 rows cleanly)
    const shown = picks.slice(0, 6);
    let y = 232;
    for (const p of shown) {
      const isHold = p.candidateName === "HOLDING_OUT";
      drawRoundedRect(ctx, 74, y, W - 148, 46, 12);
      ctx.fillStyle = isHold ? "#FFF1F2" : "#F4F7FB";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = isHold ? "#FECDD3" : "#DCE4F0";
      ctx.stroke();

      // Left accent bar
      drawRoundedRect(ctx, 74, y, 8, 46, 4);
      ctx.fillStyle = isHold ? "#E11D48" : "#2563EB";
      ctx.fill();

      ctx.fillStyle = "#475B78";
      ctx.font = "700 12px 'JetBrains Mono', monospace";
      ctx.fillText(OFFICE_TYPE_LABEL[p.officeType].toUpperCase(), 98, y + 28);

      ctx.fillStyle = "#0B1F3A";
      ctx.font = "700 17px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillText(p.jurisdictionName.slice(0, 34), 252, y + 29);

      ctx.textAlign = "right";
      ctx.fillStyle = isHold ? "#BE123C" : "#1D4ED8";
      ctx.font = "800 16px 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
      const pickLabel = isHold ? "● Holding Out" : `★ ${p.candidateName}`;
      ctx.fillText(pickLabel.slice(0, 32), W - 96, y + 29);
      ctx.textAlign = "left";

      y += 53;
    }

    // Footer
    ctx.fillStyle = "#6C7F99";
    ctx.font = "700 13px 'JetBrains Mono', monospace";
    ctx.fillText(
      `REAL PUBLIC RECORDS · ZERO BOTNETS${publishedSlug ? ` · CODE ${publishedSlug}` : ""}`,
      74,
      572
    );
    ctx.fillStyle = "#0B1F3A";
    ctx.textAlign = "right";
    ctx.fillText(publicHost(), W - 74, 572);
    ctx.textAlign = "left";
  }, [authorName, headlineNote, picks, cityLabel, publishedSlug]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!authorName.trim()) {
      setError("Enter your first name or handle so friends know whose ballot this is.");
      return;
    }
    setPublishing(true);
    setError(null);
    try {
      const res = await publishSharedRoster({
        authorName: authorName.trim(),
        cityLabel,
        state: location.state,
        tractName: location.tractName,
        headlineNote: headlineNote.trim() || null,
        picks,
      });
      setPublishedSlug(res.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish ballot.");
    } finally {
      setPublishing(false);
    }
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `senseocracy-ballot-${(publishedSlug || location.state).toLowerCase()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function handleCopyLink() {
    const file = canvasRef.current
      ? await canvasToPngFile(
          canvasRef.current,
          `senseocracy-ballot-${(publishedSlug || location.state).toLowerCase()}.png`
        )
      : null;
    const outcome = await shareContent({
      title: `${authorName.trim() ? `${authorName.trim()}'s` : "My"} Ballot Roster · Senseocracy`,
      text: `Here is who I drafted for ${cityLabel} on real public records:`,
      url: shareUrl,
      dialogTitle: "Share Ballot Roster",
      ...(file ? { files: [file] } : {}),
    });
    if (outcome === "shared" || outcome === "copied") {
      haptic("success");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share My Ballot Roster"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-[#0B1F3A] bg-white shadow-2xl">
        <div className="h-[5px] w-full patriotic-stripe shrink-0" />
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#DCE4F0] px-6 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono-num text-[10px] font-bold uppercase tracking-[0.14em] text-[#2563EB]">
              <Star className="h-3 w-3 fill-[#E11D48] text-[#E11D48]" />
              Shareable Ballot Card · &ldquo;Who Are You Voting For?&rdquo;
            </div>
            <h3 className="mt-1 font-display text-[22px] font-extrabold text-[#0B1F3A]">
              Share Your Ballot ({picks.length} {picks.length === 1 ? "seat" : "seats"})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roster modal"
            className="rounded-full bg-[#F4F7FB] p-2 text-[#475B78] hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#F4F7FB]">
          {/* Live 1200x630 Neo-Modern Red-White-Blue Ballot Card Preview */}
          <div className="overflow-hidden rounded-2xl border-2 border-[#DCE4F0] bg-white shadow-sm">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>

          {!publishedSlug ? (
            <form
              onSubmit={handlePublish}
              className="rounded-2xl bg-white border-2 border-[#DCE4F0] p-5 space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#475B78]">
                    Your Name (shown to friends)
                  </label>
                  <input
                    required
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Jack"
                    className="mt-1 w-full rounded-xl border-2 border-[#DCE4F0] bg-[#F8FAFC] px-3.5 py-2 text-[14px] font-semibold text-[#0B1F3A] outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#475B78]">
                    1-Line Philosophy (optional)
                  </label>
                  <input
                    value={headlineNote}
                    onChange={(e) => setHeadlineNote(e.target.value)}
                    placeholder="Only backing people doing the work now & holding weekly town halls"
                    className="mt-1 w-full rounded-xl border-2 border-[#DCE4F0] bg-[#F8FAFC] px-3.5 py-2 text-[14px] font-semibold text-[#0B1F3A] outline-none focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </div>

              {/* Optional 1-line rationale per drafted seat */}
              <div className="space-y-2">
                <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#475B78]">
                  Your Swiped Picks (Optional 1-line note for friends)
                </div>
                {picks.map((p) => (
                  <div
                    key={p.officeKey}
                    className="grid gap-2 sm:grid-cols-12 items-center rounded-xl border border-[#DCE4F0] bg-[#F4F7FB] px-3 py-2 text-[12px]"
                  >
                    <div className="sm:col-span-5">
                      <div className="font-mono-num text-[10px] font-bold text-[#6C7F99]">
                        {OFFICE_TYPE_LABEL[p.officeType]} · {p.jurisdictionName}
                      </div>
                      <div
                        className={`font-extrabold ${
                          p.candidateName === "HOLDING_OUT" ? "text-[#BE123C]" : "text-[#1D4ED8]"
                        }`}
                      >
                        {p.candidateName === "HOLDING_OUT"
                          ? "● Holding Out for Proof of Work"
                          : `★ ${p.candidateName}`}
                      </div>
                    </div>
                    <input
                      value={p.reason || ""}
                      onChange={(e) => onUpdatePickReason(p.officeKey, e.target.value)}
                      placeholder="Why this pick? (optional)"
                      className="sm:col-span-7 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#0B1F3A] outline-none focus:border-[#2563EB]"
                    />
                  </div>
                ))}
              </div>

              {error && (
                <p className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3 py-2 text-[12px] font-bold text-[#BE123C]">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="btn-arcade-white inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-extrabold cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Download PNG
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="btn-arcade-red inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[14px] font-extrabold cursor-pointer"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Publishing Link…
                    </>
                  ) : (
                    "Publish Shareable Ballot Link"
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="rounded-2xl bg-white border-2 border-[#DCE4F0] p-5 space-y-4">
              <div className="rounded-xl bg-[#EFF6FF] border-2 border-[#BFDBFE] p-4">
                <div className="font-mono-num text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#1D4ED8]">
                  ✓ Live Friend-Circle Ballot Link Published
                </div>
                <div className="mt-1.5 font-mono-num text-[13px] font-bold text-[#0B1F3A] break-all">
                  {shareUrl}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="btn-arcade-navy inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-[13px] font-extrabold cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Download 1200×630 PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="btn-arcade-blue inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-[13px] font-extrabold cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-4 w-4" />
                  ) : hasShareSheet() ? (
                    <Share2 className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copied
                    ? hasShareSheet()
                      ? "Shared!"
                      : "Link Copied!"
                    : hasShareSheet()
                      ? "Share to Group Chat"
                      : "Copy Link for Group Chat"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
