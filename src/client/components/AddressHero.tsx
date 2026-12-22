import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2, Star, X } from "lucide-react";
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
import { CandidateAvatar } from "./CandidateAvatar";
import { getFirstName, InlineCandidateChat } from "./InlineCandidateChat";

interface AddressHeroProps {
  onLookup: (address: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  health: HealthStats | null;
  onOpenRadar: () => void;
}

const SAMPLE_STREETS = [
  { label: "Seattle, WA", address: "410 Terry Ave N, Seattle, WA 98109" },
  { label: "Denver, CO", address: "1437 Bannock St, Denver, CO 80202" },
  { label: "Arlington, VA", address: "2100 Clarendon Blvd, Arlington, VA 22201" },
  { label: "Los Angeles, CA", address: "200 N Spring St, Los Angeles, CA 90012" },
  { label: "Miami, FL", address: "3500 Pan American Dr, Miami, FL 33133" },
  { label: "Raleigh, NC", address: "222 W Hargett St, Raleigh, NC 27601" },
];

export function AddressHero({
  onLookup,
  loading,
  error,
  health,
  onOpenRadar,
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

  const previewCard: DeckCandidateCard | null = useMemo(() => {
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
      photoUrl: specimen.photoUrl,
      bioguideId: specimen.bioguideId,
      topPolicies: specimen.topPolicies || [],
      policySource: specimen.policySource,
      bioSnippet: specimen.bioSnippet,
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
  }, [specimen]);

  return (
    <div className="neo-patriotic-bg">
      <div className="mx-auto max-w-6xl px-4 sm:px-8">
        {/* HERO: Neo-Modern Gamified Red, White & Blue Front Page */}
        <section className="grid gap-10 pt-8 pb-14 lg:grid-cols-12 lg:items-start lg:gap-10 lg:pt-12 lg:pb-18">
          {/* Left Column: Simple Hook + Street Input */}
          <div className="lg:col-span-6 lg:pt-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white border-2 border-[#DCE4F0] px-3.5 py-1.5 shadow-sm">
              <span className="flex h-2 w-2 rounded-full bg-[#E11D48]" />
              <span className="font-mono-num text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B1F3A]">
                Local · State · Federal · Official Public Records
              </span>
            </div>

            <h1 className="mt-5 font-display text-[2.45rem] font-extrabold leading-[1.03] tracking-[-0.035em] text-[#0B1F3A] sm:text-[3.2rem] lg:text-[3.55rem]">
              Swipe your ballot.
              <br />
              <span className="text-[#2563EB]">Talk to AI candidates.</span>
              <br />
              <span className="text-[#E11D48]">Draft</span> your real team.
            </h1>

            <p className="mt-5 max-w-xl text-[16px] font-medium leading-[1.6] text-[#475B78] sm:text-[17px]">
              Enter your street to swipe through every real seat from{" "}
              <strong className="text-[#0B1F3A]">School Board to Congress</strong> — see each
              candidate&apos;s face, the <strong className="text-[#0B1F3A]">3 main policies</strong>{" "}
              they&apos;re pushing, real FEC &amp; Super PAC money, and talk directly to{" "}
              <strong className="text-[#0B1F3A]">AI-them</strong> right on the screen.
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
                Real official portraits &amp; bills
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#2563EB]" />
                Live AI twin on every card
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#E11D48]" />
                Zero fake scores
              </span>
            </div>
          </div>

          {/* Right Column: LIVE PHOTO CARD + 3 POLICIES + ALREADY-OPEN "TALK TO AI THEM" */}
          <div className="lg:col-span-6 space-y-3.5">
            {/* Live Photo Specimen Card */}
            <div className="overflow-hidden rounded-3xl bg-white border-2 border-[#0B1F3A] shadow-[0_20px_48px_rgba(11,31,58,0.14)]">
              {/* Top Portrait Banner + Identity */}
              <div className="grid sm:grid-cols-12">
                <div className="relative h-[200px] sm:h-auto sm:col-span-5">
                  <CandidateAvatar
                    name={specimen?.winnerName || "Candidate"}
                    party={specimen?.winnerParty}
                    photoUrl={specimen?.photoUrl}
                    variant="hero"
                    className="h-full w-full min-h-[205px]"
                  />
                  {specimen && (
                    <span className="absolute top-3 left-3 z-20 rounded-full bg-[#E11D48] px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold text-white shadow-sm">
                      Margin: {formatNum(specimen.marginVotes)}
                    </span>
                  )}
                </div>

                <div className="sm:col-span-7 p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold uppercase text-[#BE123C]">
                        {specimen?.winnerParty || "Official"} · {specimen?.state || "US"}
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-[#6C7F99] truncate">
                        {specimen ? specimen.jurisdictionName : "U.S. House"}
                      </span>
                    </div>

                    <h2 className="mt-1.5 font-display text-[21px] font-extrabold leading-tight text-[#0B1F3A]">
                      {specimen ? specimen.winnerName : "Loading live record…"}
                    </h2>

                    {/* 3 MAIN POLICIES & CAUSES */}
                    <div className="mt-2.5">
                      <div className="font-mono-num text-[9px] font-extrabold uppercase tracking-wider text-[#6C7F99]">
                        ★ 3 Main Policies &amp; Causes
                      </div>
                      <ul className="mt-1.5 space-y-1">
                        {specimen?.topPolicies && specimen.topPolicies.length > 0 ? (
                          specimen.topPolicies.slice(0, 3).map((p, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-1.5 text-[12px] font-bold text-[#0B1F3A] leading-snug"
                            >
                              <span
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full font-mono-num text-[9px] font-extrabold text-white ${
                                  idx === 0
                                    ? "bg-[#2563EB]"
                                    : idx === 1
                                      ? "bg-[#0B1F3A]"
                                      : "bg-[#E11D48]"
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <span>{p}</span>
                            </li>
                          ))
                        ) : (
                          <li className="text-[12px] text-[#6C7F99]">Loading official priorities…</li>
                        )}
                      </ul>
                    </div>
                  </div>

                  {/* Compact Real Money & Attendance Strip */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[#E8EEF6] pt-2.5 text-center">
                    <div className="rounded-lg bg-[#F4F7FB] py-1 px-1.5">
                      <div className="font-mono-num text-[8px] font-bold uppercase text-[#6C7F99]">
                        Raised
                      </div>
                      <div className="font-mono-num text-[12px] font-extrabold text-[#0B1F3A]">
                        {specimen ? formatUsdCompact(specimen.totalReceipts) : "—"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#FFF1F2] py-1 px-1.5">
                      <div className="font-mono-num text-[8px] font-bold uppercase text-[#BE123C]">
                        PAC Ads
                      </div>
                      <div className="font-mono-num text-[12px] font-extrabold text-[#E11D48]">
                        {specimen ? formatUsdCompact(specimen.pacTotalSpend) : "—"}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#EFF6FF] py-1 px-1.5">
                      <div className="font-mono-num text-[8px] font-bold uppercase text-[#1D4ED8]">
                        Showed Up
                      </div>
                      <div className="font-mono-num text-[12px] font-extrabold text-[#1E40AF]">
                        {specimen?.attendancePct != null ? `${specimen.attendancePct}%` : "—"}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Preview Action Footer */}
              <div className="border-t-2 border-[#DCE4F0] bg-[#F8FAFC] px-4 py-2.5 flex items-center justify-between gap-2">
                {previewChoice ? (
                  <div className="flex w-full items-center justify-between gap-2 text-[12px] font-extrabold text-[#1D4ED8]">
                    <span>
                      {previewChoice === "draft"
                        ? `★ Drafted ${specimen ? getFirstName(specimen.winnerName) : ""} in preview!`
                        : "✕ Passed! Swipe your own street's real seats →"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewChoice(null);
                        const sample = SAMPLE_STREETS[0];
                        setInput(sample.address);
                        void onLookup(sample.address);
                      }}
                      className="rounded-full bg-[#0B1F3A] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#2563EB] cursor-pointer shrink-0"
                    >
                      Try Seattle →
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewChoice("pass")}
                      className="btn-arcade-red flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-[12px] font-extrabold uppercase tracking-wider cursor-pointer"
                    >
                      <X className="h-4 w-4 stroke-[3]" />
                      Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewChoice("draft")}
                      className="btn-arcade-blue flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-[12px] font-extrabold uppercase tracking-wider cursor-pointer"
                    >
                      <Star className="h-4 w-4 fill-white text-white" />
                      Draft {specimen ? getFirstName(specimen.winnerName) : ""}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* LIVE "TALK TO AI [THEM]" ALREADY OPEN RIGHT ON THE FRONT PAGE! */}
            {previewCard && <InlineCandidateChat card={previewCard} compact />}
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
                See their face &amp; 3 real priorities
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#475B78]">
                Every card cuts straight to what matters: their official photo, the 3 main policies
                or causes they actually push, FEC fundraising, outside PAC ads, and swing margin.
              </p>
            </div>

            <div className="rounded-3xl bg-white border-2 border-[#DCE4F0] p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F2] font-mono-num text-[15px] font-extrabold text-[#E11D48]">
                02
              </div>
              <h2 className="mt-4 font-display text-[20px] font-extrabold text-[#0B1F3A]">
                Talk directly to AI-them
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#475B78]">
                The chat is already open right beside every candidate. Grill AI-them on their
                donors, recent votes, or why they haven&apos;t committed to a weekly open town hall.
              </p>
            </div>

            <div className="rounded-3xl bg-white border-2 border-[#DCE4F0] p-6 shadow-xs">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B1F3A] font-mono-num text-[15px] font-extrabold text-white">
                03
              </div>
              <h2 className="mt-4 font-display text-[20px] font-extrabold text-[#0B1F3A]">
                Swipe your ballot &amp; text friends
              </h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#475B78]">
                Draft candidates doing real work <em>now</em> — or hold out until someone earns your
                block&apos;s swing votes — then share one clean ballot lineup in your group chat.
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
