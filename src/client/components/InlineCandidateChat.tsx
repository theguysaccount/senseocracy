import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import type { ChatMessage, DeckCandidateCard } from "../../shared/types";
import { chatWithPolitician, formatNum, formatUsdCompact } from "../lib/api";
import { CandidateAvatar } from "./CandidateAvatar";

interface InlineCandidateChatProps {
  card: DeckCandidateCard;
  streetSummary?: string;
  compact?: boolean;
  className?: string;
}

export function getFirstName(name: string): string {
  const clean = name.trim();
  if (!clean) return "Candidate";
  const parts = clean.split(/\s+/);
  return parts[0].length <= 2 && parts[1] ? parts[1] : parts[0];
}

function buildDirectGreeting(card: DeckCandidateCard): string {
  if (card.isSeatOnlyCard) {
    const budgetPart = card.schoolFinance?.totalRevenue
      ? ` This board oversees ${formatUsdCompact(card.schoolFinance.totalRevenue)}/yr${
          card.schoolFinance.enrollment
            ? ` across ${formatNum(card.schoolFinance.enrollment)} students`
            : ""
        }.`
      : "";
    return `Ask me anything about ${card.jurisdictionName}.${budgetPart} I'll tell you what this board controls and what neighbors should demand in the contract.`;
  }

  const first = getFirstName(card.candidateName);
  const bits: string[] = [];
  if (card.topPolicies.length > 0) {
    bits.push(`my focus on ${card.topPolicies[0].toLowerCase()}`);
  }
  if (card.totalReceipts !== null) {
    bits.push(`my ${formatUsdCompact(card.totalReceipts)} in fundraising`);
  }
  if (card.attendancePct !== null) {
    bits.push(`my ${card.attendancePct}% Congress vote record`);
  }

  const askPart =
    bits.length > 0
      ? `Ask me straight up about ${bits.slice(0, 2).join(", ")}, or push me on a weekly open town hall.`
      : `Ask me straight up about what I want to pass, who backs me, or whether I'll commit to a weekly open town hall.`;

  return `Hey — I'm AI ${first}. ${askPart}`;
}

function buildQuickQuestions(card: DeckCandidateCard, compact: boolean): string[] {
  if (card.isSeatOnlyCard) {
    const all = [
      "What does this local board actually control?",
      card.schoolFinance?.totalRevenue
        ? "Break down where this school budget goes"
        : "How many votes swing this local race?",
      "What 3 demands should neighbors lock in?",
    ];
    return compact ? all.slice(0, 2) : all;
  }

  const all: string[] = [
    card.topPolicies[0]
      ? `How will you actually pass "${card.topPolicies[0].slice(0, 42)}"?`
      : "What's the #1 bill you want to pass first?",
    card.totalReceipts !== null || card.pacSupportSpend + card.pacOpposeSpend > 0
      ? "Who actually funds your campaign & PAC ads?"
      : "What real work are you doing right now?",
    "Will you commit to a weekly open town hall?",
  ];
  return compact ? all.slice(0, 2) : all;
}

export function InlineCandidateChat({
  card,
  streetSummary,
  compact = false,
  className = "",
}: InlineCandidateChatProps) {
  const first = getFirstName(card.candidateName);
  const greeting = useMemo(() => buildDirectGreeting(card), [card]);
  const quickQuestions = useMemo(() => buildQuickQuestions(card, compact), [card, compact]);

  // Preserve chat history per card.id while swiping back and forth
  const historyMapRef = useRef<Record<string, ChatMessage[]>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: greeting },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const existing = historyMapRef.current[card.id];
    if (existing && existing.length > 0) {
      setMessages(existing);
    } else {
      setMessages([{ role: "assistant", content: greeting }]);
    }
    setInput("");
    setError(null);
  }, [card.id, greeting]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  async function sendQuestion(rawQuestion: string) {
    const q = rawQuestion.trim();
    if (!q || sending) return;

    const prior = messages;
    const nextWithUser: ChatMessage[] = [...prior, { role: "user", content: q }];
    setMessages(nextWithUser);
    historyMapRef.current[card.id] = nextWithUser;
    setInput("");
    setSending(true);
    setError(null);

    try {
      const res = await chatWithPolitician({
        card,
        messages: prior.slice(1),
        question: q,
        streetSummary,
      });
      const finalMsgs: ChatMessage[] = [
        ...nextWithUser,
        { role: "assistant", content: res.reply },
      ];
      setMessages(finalMsgs);
      historyMapRef.current[card.id] = finalMsgs;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach live chat right now.");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-3xl bg-white border-2 border-[#0B1F3A] shadow-[0_18px_44px_rgba(11,31,58,0.12)] ${className}`}
    >
      {/* Talk-to-AI-Them Header with Real Photo Avatar */}
      <div className="bg-[#0B1F3A] px-4 py-3 text-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <CandidateAvatar
            name={card.candidateName}
            party={card.party}
            photoUrl={card.photoUrl}
            isSeatOnly={card.isSeatOnlyCard}
            showAiBadge
            className={compact ? "h-10 w-10" : "h-11 w-11"}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-display text-[15px] font-extrabold text-white">
                {card.isSeatOnlyCard ? `AI · ${card.jurisdictionName}` : `AI ${card.candidateName}`}
              </span>
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#34D399]" title="Live" />
            </div>
            <div className="truncate font-mono-num text-[10px] font-semibold text-[#93C5FD]">
              AI twin · grounded in real public record &amp; votes
            </div>
          </div>
        </div>

        <span className="hidden sm:inline-flex shrink-0 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#DBEAFE]">
          Talk to AI {card.isSeatOnlyCard ? "Guide" : first}
        </span>
      </div>

      {/* Chat Thread */}
      <div
        ref={scrollRef}
        className={`flex-1 overflow-y-auto bg-[#F4F7FB] ${
          compact ? "p-3 space-y-2.5 max-h-[210px]" : "p-4 space-y-3 min-h-[260px] max-h-[420px]"
        }`}
      >
        {messages.map((m, idx) => {
          const isUser = m.role === "user";
          return (
            <div
              key={idx}
              className={`flex items-end gap-2 ${isUser ? "justify-end" : "justify-start"}`}
            >
              {!isUser && !compact && (
                <CandidateAvatar
                  name={card.candidateName}
                  party={card.party}
                  photoUrl={card.photoUrl}
                  isSeatOnly={card.isSeatOnlyCard}
                  className="h-7 w-7 mb-0.5"
                />
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-2xs ${
                  isUser
                    ? "bg-[#2563EB] text-white font-semibold rounded-br-sm"
                    : "bg-white text-[#0B1F3A] border border-[#DCE4F0] font-medium rounded-bl-sm"
                }`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white border border-[#DCE4F0] px-3.5 py-2 text-[12px] font-semibold text-[#475B78] shadow-2xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
              AI {card.isSeatOnlyCard ? "Guide" : first} is typing…
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3 py-2 text-[12px] font-semibold text-[#BE123C]">
            {error}
          </div>
        )}

        {/* Tap-to-Ask Chips */}
        {messages.length <= 2 && !sending && (
          <div className="pt-1 flex flex-wrap gap-1.5">
            {quickQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendQuestion(q)}
                className="rounded-full bg-white border border-[#BFDBFE] px-3 py-1.5 text-left text-[11px] font-bold text-[#1D4ED8] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer shadow-2xs"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Direct Always-Ready Message Input */}
      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-2 border-t-2 border-[#DCE4F0] bg-white shrink-0 ${
          compact ? "p-2.5" : "p-3.5"
        }`}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder={`Message AI ${card.isSeatOnlyCard ? "Guide" : first}…`}
          aria-label={`Message AI ${card.candidateName}`}
          className="flex-1 rounded-xl bg-[#F4F7FB] border-2 border-[#DCE4F0] px-3.5 py-2 text-[13px] font-semibold text-[#0B1F3A] placeholder-[#8295B0] outline-none focus:border-[#2563EB] focus:bg-white"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label={`Send message to AI ${first}`}
          className="btn-arcade-blue flex h-10 w-10 shrink-0 items-center justify-center rounded-xl cursor-pointer disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
