import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Loader2, X } from "lucide-react";
import type { GeocodedLocation, RosterPick } from "../../shared/types";
import { OFFICE_TYPE_LABEL, publishSharedRoster } from "../lib/api";

interface RosterShareModalProps {
  location: GeocodedLocation;
  picks: RosterPick[];
  onUpdatePickReason: (officeKey: string, reason: string) => void;
  onClose: () => void;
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
    ? `${window.location.origin}/?roster=${publishedSlug}`
    : window.location.origin;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1200;
    const H = 630;
    canvas.width = W;
    canvas.height = H;

    // Archival White frame
    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, W, H);

    // Cotton-white broadsheet sheet
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = "#D5DDE7";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Federal Navy Masthead + Crimson Stripe
    ctx.fillStyle = "#0B1F3A";
    ctx.fillRect(36, 36, W - 72, 74);
    ctx.fillStyle = "#B91C1C";
    ctx.fillRect(36, 110, W - 72, 5);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "500 28px Georgia, 'Times New Roman', serif";
    ctx.fillText("Senseocracy", 76, 82);

    ctx.fillStyle = "#E53E3E";
    ctx.font = "600 14px 'IBM Plex Mono', monospace";
    ctx.fillText("★", 244, 80);

    ctx.fillStyle = "#B8C7DC";
    ctx.font = "500 14px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(`MY BALLOT ROSTER · ${cityLabel.toUpperCase()}`, W - 76, 80);
    ctx.textAlign = "left";

    // Headline
    ctx.fillStyle = "#0B1F3A";
    ctx.font = "400 38px Georgia, 'Times New Roman', serif";
    const owner = authorName.trim() ? `${authorName.trim()}'s Ballot Draft` : "My Ballot Draft";
    ctx.fillText(owner.slice(0, 42), 76, 174);

    ctx.fillStyle = "#465872";
    ctx.font = "400 17px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
    const sub =
      headlineNote.trim() ||
      `Drafting on real stats, proof of work, and swing-vote accountability — ${cityLabel}`;
    ctx.fillText(sub.slice(0, 88), 76, 208);

    // Roster Picks Grid (up to 6 visible rows cleanly)
    const shown = picks.slice(0, 6);
    let y = 242;
    for (const p of shown) {
      ctx.fillStyle = "#F1F4F8";
      ctx.fillRect(76, y, W - 152, 44);
      ctx.fillStyle = p.candidateName === "HOLDING_OUT" ? "#B91C1C" : "#163766";
      ctx.fillRect(76, y, 4, 44);

      ctx.fillStyle = "#465872";
      ctx.font = "600 12px 'IBM Plex Mono', monospace";
      ctx.fillText(OFFICE_TYPE_LABEL[p.officeType].toUpperCase(), 96, y + 27);

      ctx.fillStyle = "#0B1F3A";
      ctx.font = "500 17px Georgia, 'Times New Roman', serif";
      ctx.fillText(p.jurisdictionName.slice(0, 34), 245, y + 27);

      ctx.textAlign = "right";
      ctx.fillStyle = p.candidateName === "HOLDING_OUT" ? "#B91C1C" : "#1D4ED8";
      ctx.font = "600 16px -apple-system, BlinkMacSystemFont, 'Inter', sans-serif";
      const pickLabel =
        p.candidateName === "HOLDING_OUT"
          ? "Holding Out (Proof of Work)"
          : `✓ ${p.candidateName}`;
      ctx.fillText(pickLabel.slice(0, 32), W - 96, y + 27);
      ctx.textAlign = "left";

      y += 51;
    }

    // Footer
    ctx.fillStyle = "#465872";
    ctx.font = "500 13px 'IBM Plex Mono', monospace";
    ctx.fillText(
      `REAL LOCAL TRUST NETWORK · ZERO BOTNETS${publishedSlug ? ` · CODE ${publishedSlug}` : ""}`,
      76,
      564
    );
    ctx.fillStyle = "#0B1F3A";
    ctx.textAlign = "right";
    ctx.fillText(window.location.host, W - 76, 564);
    ctx.textAlign = "left";
  }, [authorName, headlineNote, picks, cityLabel, publishedSlug]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!authorName.trim()) {
      setError("Enter your first name or handle so friends know whose roster this is.");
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
      setError(err instanceof Error ? err.message : "Failed to publish roster.");
    } finally {
      setPublishing(false);
    }
  }

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `senseocracy-roster-${(publishedSlug || location.state).toLowerCase()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share My Ballot Roster"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 p-4 backdrop-blur-[2px]"
    >
      <div className="civic-rule-sheet flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden border border-[#0B1F3A] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EBF2] px-6 py-5">
          <div>
            <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766]">
              ★ Local Trust Network · &ldquo;Who Are You Voting For?&rdquo;
            </div>
            <h3 className="mt-1 font-editorial text-[24px] font-medium text-[#0B1F3A]">
              Share Your Ballot Roster ({picks.length} {picks.length === 1 ? "seat" : "seats"})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roster modal"
            className="p-1 text-[#465872] hover:text-[#0B1F3A] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Live 1200x630 Red-White-Blue Roster Preview */}
          <div className="border border-[#D5DDE7] bg-[#FAF9F6]">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>

          {!publishedSlug ? (
            <form onSubmit={handlePublish} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono-num text-[10px] uppercase tracking-wider text-[#465872]">
                    Your Name (shown to friends)
                  </label>
                  <input
                    required
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Jack"
                    className="mt-1 w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block font-mono-num text-[10px] uppercase tracking-wider text-[#465872]">
                    1-Line Philosophy (optional)
                  </label>
                  <input
                    value={headlineNote}
                    onChange={(e) => setHeadlineNote(e.target.value)}
                    placeholder="Only backing people doing the work now & holding weekly town halls"
                    className="mt-1 w-full border border-[#B8C7DC] bg-white px-3 py-2 text-[13px] text-[#0B1F3A]"
                  />
                </div>
              </div>

              {/* Optional 1-line rationale per drafted seat */}
              <div className="space-y-2">
                <div className="font-mono-num text-[10px] uppercase tracking-wider text-[#465872]">
                  Your Drafted Picks (Add an optional 1-line reason for friends)
                </div>
                {picks.map((p) => (
                  <div
                    key={p.officeKey}
                    className="grid gap-2 sm:grid-cols-12 items-center border border-[#E5EBF2] bg-[#FAF9F6] px-3 py-2 text-[12px]"
                  >
                    <div className="sm:col-span-5">
                      <div className="font-mono-num text-[10px] text-[#6C7D96]">
                        {OFFICE_TYPE_LABEL[p.officeType]} · {p.jurisdictionName}
                      </div>
                      <div
                        className={`font-semibold ${
                          p.candidateName === "HOLDING_OUT" ? "text-[#B91C1C]" : "text-[#1D4ED8]"
                        }`}
                      >
                        {p.candidateName === "HOLDING_OUT"
                          ? "Holding Out for Proof of Work"
                          : `✓ ${p.candidateName}`}
                      </div>
                    </div>
                    <input
                      value={p.reason || ""}
                      onChange={(e) => onUpdatePickReason(p.officeKey, e.target.value)}
                      placeholder="Why this pick? (optional)"
                      className="sm:col-span-7 border border-[#D5DDE7] bg-white px-2.5 py-1.5 text-[12px] text-[#0B1F3A]"
                    />
                  </div>
                ))}
              </div>

              {error && <p className="text-[12px] text-[#B91C1C]">{error}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 border border-[#0B1F3A] bg-white px-4 py-2 text-[12px] font-medium text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PNG Now
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="inline-flex items-center gap-2 bg-[#B91C1C] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[#991B1B] cursor-pointer"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Publishing Link…
                    </>
                  ) : (
                    "Publish Shareable Roster Link"
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="border-y-2 border-[#0B1F3A] bg-[#F1F4F8] p-4">
                <div className="font-mono-num text-[10px] uppercase tracking-[0.14em] text-[#163766] font-semibold">
                  ✓ Live Friend-Circle Roster Link Published
                </div>
                <div className="mt-1.5 font-mono-num text-[13px] text-[#0B1F3A] break-all">
                  {shareUrl}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-2 bg-[#0B1F3A] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#163766] cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Download 1200×630 Roster PNG
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1.5 border border-[#0B1F3A] bg-white px-4 py-2.5 text-[13px] font-medium text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-[#1D4ED8]" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Roster Link Copied" : "Copy Link for Group Chat"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
