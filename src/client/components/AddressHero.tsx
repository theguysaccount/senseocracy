import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import type {
  DeckCandidateCard,
  HealthStats,
  RadarRow,
  ScoutingSpecimen,
} from "../../shared/types";
import {
  fetchRadar,
  fetchSpecimen,
  formatNum,
  formatUsdCompact,
  OFFICE_TYPE_LABEL,
} from "../lib/api";

interface AddressHeroProps {
  onLookup: (address: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  health: HealthStats | null;
  onOpenRadar: () => void;
  onChatPreviewCard: (card: DeckCandidateCard) => void;
}

const SAMPLE_STREETS = [
  { label: "Seattle, WA", address: "410 Terry Ave N, Seattle, WA 98109" },
  { label: "Denver, CO", address: "1437 Bannock St, Denver, CO 80202" },
  { label: "Arlington, VA", address: "2100 Clarendon Blvd, Arlington, VA 22201" },
  { label: "Los Angeles, CA", address: "200 N Spring St, Los Angeles, CA 90012" },
  { label: "Miami, FL", address: "3500 Pan American Dr, Miami, FL 33133" },
  { label: "Raleigh, NC", address: "222 W Hargett St, Raleigh, NC 27601" },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AddressHero({
  onLookup,
  loading,
  error,
  health,
  onOpenRadar,
  onChatPreviewCard,
}: AddressHeroProps) {
  const [input, setInput] = useState("");
  const [tightRaces, setTightRaces] = useState<RadarRow[]>([]);
  const [specimen, setSpecimen] = useState<ScoutingSpecimen | null>(null);
  const [previewChoice, setPreviewChoice] = useState<"draft" | "pass" | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchRadar({ sort: "tightest", limit: 5 }).catch(() => ({ rows: [] as RadarRow[] })),
      fetchSpecimen().catch(() => ({ specimen: null as ScoutingSpecimen | null })),
    ]).then(([radarRes, specRes]) => {
      if (!active) return;
      setTightRaces(radarRes.rows);
      setSpecimen(specRes.specimen);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;
    await onLookup(input.trim());
  }

  function buildPreviewDeckCard(): DeckCandidateCard | null {
    if (!specimen) return null;
    return {
      id: `${specimen.officeKey}::${specimen.winnerName}`,
      officeKey: specimen.officeKey,
      tier: "national",
      officeType: "us_house",
      state: specimen.state,
      districtCode: specimen.officeKey.split("-").pop() || "01",
      jurisdictionName: specimen.jurisdictionName,
      officeLabel: `${specimen.jurisdictionName} — U.S. House`,
      marginVotes: specimen.marginVotes,
      marginPct: null,
      electionYear: specimen.electionYear,
      verifiedBlocCount: specimen.verifiedBlocCount,
      schoolFinance: null,
      candidateIndex: 0,
      totalCandidatesInSeat: 2,
      isSeatOnlyCard: false,
      candidateName: specimen.winnerName,
      party: specimen.winnerParty || "Representative",
      role: "incumbent",
      lastVotes: null,
      totalReceipts: specimen.totalReceipts,
      individualSharePct: specimen.individualSharePct,
      pacSupportSpend: specimen.pacTotalSpend,
      pacOpposeSpend: 0,
      attendancePct: specimen.attendancePct,
      votesCast: specimen.votesCast,
      totalVotesRecorded: specimen.totalVotesRecorded,
      weeklyTownHallPledged: specimen.weeklyTownHallPledged,
      workLogCount: specimen.workLogCount,
      contractSignedCount: 0,
      neighborDraftCount: 0,
      topDemandId: null,
      topDemandTitle: "Hold an open weekly town hall & publish bill priorities",
      recentVotes: [],
    };
  }

  function handlePreviewAction(action: "draft" | "pass") {
    setPreviewChoice(action);
  }

  return (
    <div className="neo-patriotic-bg">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        {/* HERO: Neo-Modern Gamified Red, White & Blue Front Page */}
        <section className="grid gap-10 pt-10 pb-14 lg:grid-cols-12 lg:items-center lg:gap-12 lg:pt-14 lg:pb-20">
          {/* Left Column: Simple, Fun, Unmistakable Hook + Street Input */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white border-2 border-[#DCE4F0] px-3.5 py-1.5 shadow-sm">
              <span className="flex h-2 w-2 rounded-full bg-[#E11D48]" />
              <span className="font-mono-num text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B1F3A]">
                Local · State · Federal · Official Public Records
              </span>
            </div>

            <h1 className="mt-5 font-display text-[2.5rem] font-extrabold leading-[1.03] tracking-[-0.035em] text-[#0B1F3A] sm:text-[3.35rem] lg:text-[3.75rem]">
              Swipe your ballot.
              <br />
              <span className="text-[#2563EB]">Grill any politician</span> with AI.
              <br />
              <span className="text-[#E11D48]">Draft</span> your real team.
            </h1>

            <p className="mt-5 max-w-xl text-[16px] font-medium leading-[1.6] text-[#475B78] sm:text-[17px]">
              Stop scrolling outrage. Enter your street to swipe through every real seat from{" "}
              <strong className="text-[#0B1F3A]">School Board to Congress</strong> — real FEC
              money, Super PAC ads, voting attendance, and live AI Q&amp;A grounded strictly in
              public records. Two minutes to build a clean ballot card you can text to friends.
            </p>

            {/* Tactile Street Input */}
            <form onSubmit={handleSubmit} className="mt-7 max-w-xl">
              <div className="flex flex-col gap-2.5 rounded-2xl bg-white p-2 border-2 border-[#0B1F3A] shadow-[0_12px_30px_rgba(11,31,58,0.10)] sm:flex-row sm:items-center">
                <input
                  id="street-address-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Enter your U.S. street address…"
                  aria-label="U.S. street address"
                  autoComplete="street-address"
                  className="flex-1 rounded-xl bg-transparent px-4 py-3 text-[15px] font-semibold text-[#0B1F3A] placeholder-[#8295B0] outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="btn-arcade-blue inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-extrabold cursor-pointer disabled:opacity-60 shrink-0"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4.5 w-4.5 animate-spin" />
                      Building Deck…
                    </>
                  ) : (
                    <>
                      Start Swiping
                      <ArrowRight className="h-4.5 w-4.5" />
                    </>
                  )}
                </button>
              </div>

              {error && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3.5 py-2 text-[13px] font-semibold text-[#BE123C]"
                >
                  {error}
                </p>
              )}

              {/* Instant 1-Tap City Pills */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#6C7F99] mr-1">
                  Try a live street:
                </span>
                {SAMPLE_STREETS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setInput(s.address);
                      void onLookup(s.address);
                    }}
                    className="rounded-full bg-white border border-[#CBD5E1] px-3 py-1 text-[12px] font-bold text-[#0B1F3A] shadow-xs transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] cursor-pointer"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </form>

            {/* Quick Trust Chips */}
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-semibold text-[#6C7F99]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#2563EB]" />
                Zero login to swipe &amp; chat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#2563EB]" />
                100% real FEC, Census &amp; Congress records
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#E11D48]" />
                Zero fake scores
              </span>
            </div>
          </div>

          {/* Right Column: LIVE INTERACTIVE TINDER-STYLE PREVIEW CARD */}
          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-[420px]">
              {/* Stacked Deck Depth Cards Behind */}
              <div
                aria-hidden="true"
                className="absolute inset-x-5 -bottom-4 h-12 rounded-3xl bg-[#DBEAFE] border-2 border-[#BFDBFE] -rotate-2"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-3 -bottom-2 h-12 rounded-3xl bg-white border-2 border-[#DCE4F0] rotate-1"
              />

              {/* Main Interactive Card */}
              <div className="relative overflow-hidden rounded-3xl bg-white border-2 border-[#0B1F3A] shadow-[0_22px_50px_rgba(11,31,58,0.14)]">
                {/* Patriotic Card Header Bar */}
                <div className="bg-[#0B1F3A] px-5 py-3.5 text-white flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center rounded-full bg-[#2563EB] px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-white">
                      LIVE CARD
                    </span>
                    <span className="truncate font-mono-num text-[11px] font-semibold text-[#CBD5E1]">
                      {specimen ? specimen.jurisdictionName : "U.S. House Seat"}
                    </span>
                  </div>
                  {specimen && (
                    <span className="shrink-0 rounded-full bg-[#E11D48] px-2.5 py-0.5 font-mono-num text-[10px] font-bold text-white">
                      Margin: {formatNum(specimen.marginVotes)}
                    </span>
                  )}
                </div>

                {/* Preview Choice Stamp Overlay */}
                {previewChoice && (
                  <div className="bg-[#EFF6FF] border-b-2 border-[#BFDBFE] px-5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-extrabold text-[#1D4ED8]">
                      {previewChoice === "draft"
                        ? "★ Drafted in preview! Enter your street to swipe your real ballot."
                        : "✕ Passed! Enter your street to swipe every seat on your block."}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewChoice(null);
                        const sample = SAMPLE_STREETS[0];
                        setInput(sample.address);
                        void onLookup(sample.address);
                      }}
                      className="shrink-0 rounded-full bg-[#0B1F3A] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#2563EB] cursor-pointer"
                    >
                      Try Seattle →
                    </button>
                  </div>
                )}

                <div className="p-5">
                  {/* Politician Identity Header */}
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1F3A] to-[#2563EB] font-display text-[20px] font-extrabold text-white shadow-md">
                      {specimen ? getInitials(specimen.winnerName) : "US"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono-num text-[10px] font-bold uppercase text-[#475B78]">
                          {specimen?.winnerParty || "Official Record"}
                        </span>
                        <span className="font-mono-num text-[10px] font-bold uppercase text-[#2563EB]">
                          {specimen ? `${specimen.electionYear} Winner` : "FEC Verified"}
                        </span>
                      </div>
                      <h2 className="mt-1 truncate font-display text-[22px] font-extrabold leading-tight text-[#0B1F3A]">
                        {specimen ? specimen.winnerName : "Real Candidate Deck"}
                      </h2>
                      {specimen?.runnerUpName && (
                        <p className="text-[12px] font-medium text-[#6C7F99] truncate">
                          Beat {specimen.runnerUpName} by{" "}
                          <strong className="text-[#E11D48]">
                            {formatNum(specimen.marginVotes)} votes
                          </strong>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 4 Crisp Visual Stat Tiles */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-[#F4F7FB] border border-[#DCE4F0] p-3">
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#6C7F99]">
                        Money Raised
                      </div>
                      <div className="mt-0.5 font-mono-num text-[19px] font-extrabold text-[#0B1F3A]">
                        {specimen ? formatUsdCompact(specimen.totalReceipts) : "—"}
                      </div>
                      <div className="text-[11px] font-semibold text-[#475B78]">
                        {specimen?.individualSharePct != null
                          ? `${specimen.individualSharePct}% individual donors`
                          : "2026 FEC filing"}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#FFF1F2] border border-[#FECDD3] p-3">
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#BE123C]">
                        Outside PAC Ads
                      </div>
                      <div className="mt-0.5 font-mono-num text-[19px] font-extrabold text-[#E11D48]">
                        {specimen ? formatUsdCompact(specimen.pacTotalSpend) : "—"}
                      </div>
                      <div className="text-[11px] font-semibold text-[#9F1239]">
                        Super PAC spend
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-3">
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                        Showed Up
                      </div>
                      <div className="mt-0.5 font-mono-num text-[19px] font-extrabold text-[#1E40AF]">
                        {specimen?.attendancePct != null ? `${specimen.attendancePct}%` : "Recorded"}
                      </div>
                      <div className="text-[11px] font-semibold text-[#1D4ED8]">
                        {specimen?.votesCast != null
                          ? `${formatNum(specimen.votesCast)} / ${formatNum(specimen.totalVotesRecorded)} votes`
                          : "119th Congress"}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#F4F7FB] border border-[#DCE4F0] p-3">
                      <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#6C7F99]">
                        Town Hall &amp; Work
                      </div>
                      <div className="mt-0.5 font-mono-num text-[17px] font-extrabold text-[#0B1F3A]">
                        {specimen?.weeklyTownHallPledged ? "✓ Weekly" : "0 Logged"}
                      </div>
                      <div className="text-[11px] font-semibold text-[#475B78]">
                        {specimen?.weeklyTownHallPledged
                          ? "Open town hall pledged"
                          : "No weekly pledge yet"}
                      </div>
                    </div>
                  </div>

                  {/* Interactive Tinder Action Bar */}
                  <div className="mt-5 grid grid-cols-12 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handlePreviewAction("pass")}
                      className="btn-arcade-red col-span-3 flex flex-col items-center justify-center rounded-2xl py-2.5 cursor-pointer"
                      aria-label="Pass preview candidate"
                    >
                      <X className="h-5 w-5 stroke-[3]" />
                      <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                        Pass
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={!specimen}
                      onClick={() => {
                        const previewCard = buildPreviewDeckCard();
                        if (previewCard) onChatPreviewCard(previewCard);
                      }}
                      className="btn-arcade-navy col-span-6 flex items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-[13px] font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      <MessageCircle className="h-4.5 w-4.5 text-[#60A5FA]" />
                      <span>Ask AI Now</span>
                      <Sparkles className="h-3.5 w-3.5 text-[#FB7185]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePreviewAction("draft")}
                      className="btn-arcade-blue col-span-3 flex flex-col items-center justify-center rounded-2xl py-2.5 cursor-pointer"
                      aria-label="Draft preview candidate"
                    >
                      <Star className="h-5 w-5 fill-white text-white" />
                      <span className="mt-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                        Draft
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3-STEP SIMPLE JOURNEY CARDS */}
        <section className="pb-14">
          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-3xl bg-white border-2 border-[#DCE4F0] p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EFF6FF] font-mono-num text-[15px] font-extrabold text-[#2563EB]">
                01
              </div>
              <h2 className="mt-4 font-display text-[20px] font-extrabold text-[#0B1F3A]">
                Swipe every seat in 2 minutes
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#475B78]">
                School board, city, state house, Congress. One crisp card at a time with real money
                totals, outside PAC ad spend, and how few votes decided the last race.
              </p>
            </div>

            <div className="rounded-3xl bg-white border-2 border-[#DCE4F0] p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F2] font-mono-num text-[15px] font-extrabold text-[#E11D48]">
                02
              </div>
              <h2 className="mt-4 font-display text-[20px] font-extrabold text-[#0B1F3A]">
                Chat live with any politician&apos;s record
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#475B78]">
                Tap <strong className="text-[#0B1F3A]">AI Chat</strong> on any card to grill them on
                their real votes, donors, local budget, or why they haven&apos;t pledged a weekly
                open town hall yet. Zero made-up facts.
              </p>
            </div>

            <div className="rounded-3xl bg-white border-2 border-[#DCE4F0] p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B1F3A] font-mono-num text-[15px] font-extrabold text-white">
                03
              </div>
              <h2 className="mt-4 font-display text-[20px] font-extrabold text-[#0B1F3A]">
                Text your ballot when friends ask
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#475B78]">
                Draft candidates who are doing the work <em>now</em> — or hold out on seats until
                someone earns your block&apos;s swing margin — and share one clean card with your
                real group chat.
              </p>
            </div>
          </div>
        </section>

        {/* CLOSEST REAL SWING RACES STRIP */}
        {tightRaces.length > 0 && (
          <section className="pb-16">
            <div className="rounded-3xl bg-white border-2 border-[#DCE4F0] p-6 sm:p-8 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-mono-num text-[11px] font-bold uppercase tracking-[0.14em] text-[#E11D48]">
                    ★ Why Your Group Chat Actually Moves Elections
                  </div>
                  <h2 className="mt-1 font-display text-[24px] font-extrabold text-[#0B1F3A] sm:text-[28px]">
                    Closest certified margins on record
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenRadar}
                  className="btn-arcade-white rounded-full px-4 py-2 text-[13px] font-bold cursor-pointer"
                >
                  Explore all {formatNum(health?.totalContests)} races →
                </button>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {tightRaces.map((r) => (
                  <div
                    key={r.officeKey}
                    className="rounded-2xl bg-[#F4F7FB] border border-[#DCE4F0] p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#0B1F3A] px-2 py-0.5 font-mono-num text-[10px] font-bold text-white">
                          {r.state}
                        </span>
                        <span className="font-mono-num text-[10px] font-bold uppercase text-[#6C7F99]">
                          {OFFICE_TYPE_LABEL[r.officeType]}
                        </span>
                      </div>
                      <div className="mt-2.5 text-[14px] font-extrabold text-[#0B1F3A] leading-snug line-clamp-2">
                        {r.jurisdictionName}
                      </div>
                      <div className="mt-1 text-[12px] text-[#475B78] line-clamp-1">
                        {r.winnerName} ({r.electionYear})
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#DCE4F0] flex items-baseline justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#6C7F99]">
                        Decided by
                      </span>
                      <span className="font-mono-num text-[16px] font-extrabold text-[#E11D48]">
                        {formatNum(r.marginVotes)} {r.marginVotes === 1 ? "vote" : "votes"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
