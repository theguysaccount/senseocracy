import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import type { ChatMessage, DeckCandidateCard } from "../../shared/types";
import { chatWithPolitician, formatNum, formatUsdCompact } from "../lib/api";

interface PoliticianChatDrawerProps {
  card: DeckCandidateCard;
  streetSummary?: string;
  canDraft?: boolean;
  onDraftFromChat?: () => void;
  onPassFromChat?: () => void;
  onClose: () => void;
}

function getFirstName(name: string): string {
  const clean = name.trim();
  if (!clean) return "Candidate";
  const parts = clean.split(/\s+/);
  return parts[0].length <= 2 && parts[1] ? parts[1] : parts[0];
}

function buildOpeningMessage(card: DeckCandidateCard): string {
  if (card.isSeatOnlyCard) {
    const budgetPart = card.schoolFinance?.totalRevenue
      ? ` This district manages ${formatUsdCompact(card.schoolFinance.totalRevenue)}/yr (${
          card.schoolFinance.enrollment
            ? `${formatNum(card.schoolFinance.enrollment)} students`
            : "official Census F-33"
        }).`
      : "";
    return `I'm your live public-record AI guide for ${card.officeLabel}.${budgetPart} Ask what this seat controls, how many votes swing it, or what you should demand from candidates.`;
  }

  const facts: string[] = [];
  if (card.totalReceipts !== null) {
    facts.push(`${formatUsdCompact(card.totalReceipts)} raised (FEC)`);
  }
  const pacTot = Math.round(card.pacSupportSpend + card.pacOpposeSpend);
  if (pacTot > 0) {
    facts.push(`${formatUsdCompact(pacTot)} in outside PAC ads`);
  }
  if (card.attendancePct !== null) {
    facts.push(`${card.attendancePct}% 119th Congress vote attendance`);
  }
  if (card.marginVotes !== null) {
    facts.push(`last margin: ${formatNum(card.marginVotes)} votes`);
  }

  const factString =
    facts.length > 0
      ? `On official record: ${facts.join(" · ")}.`
      : `Representing official public filing records for ${card.jurisdictionName}.`;

  return `Hey — I'm an AI grounded strictly in ${card.candidateName}'s official public record (${card.party}). ${factString} Grill me on donors, votes, town halls, or what work is happening right now.`;
}

function buildStarterPrompts(card: DeckCandidateCard): string[] {
  if (card.isSeatOnlyCard) {
    return [
      "What does this local board actually control?",
      card.schoolFinance?.totalRevenue
        ? "Break down this district's budget & per-pupil spend"
        : "How many votes usually swing a local race like this?",
      "What 3 demands should neighbors put in the District Contract?",
      "How do we hold this board accountable year-round?",
    ];
  }

  const prompts: string[] = [];
  if (card.totalReceipts !== null || card.pacSupportSpend + card.pacOpposeSpend > 0) {
    prompts.push("Who actually funds your campaign & outside PAC ads?");
  } else {
    prompts.push("What is the #1 bill or policy you actually want to pass?");
  }
  prompts.push("Will you commit to an open weekly town hall?");
  prompts.push("What verifiable work are you doing RIGHT NOW before Election Day?");
  if (card.recentVotes.length > 0) {
    prompts.push(`Explain your ${card.recentVotes[0].vote} vote on ${card.recentVotes[0].billCode || "your latest bill"}`);
  } else {
    prompts.push("Why should my street draft you instead of holding out?");
  }
  return prompts;
}

export function PoliticianChatDrawer({
  card,
  streetSummary,
  canDraft = true,
  onDraftFromChat,
  onPassFromChat,
  onClose,
}: PoliticianChatDrawerProps) {
  const opening = useMemo(() => buildOpeningMessage(card), [card]);
  const starterPrompts = useMemo(() => buildStarterPrompts(card), [card]);

  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", content: opening },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages([{ role: "assistant", content: opening }]);
    setInput("");
    setError(null);
  }, [card.id, opening]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function sendQuestion(rawQuestion: string) {
    const q = rawQuestion.trim();
    if (!q || sending) return;

    const prior = messages;
    const nextWithUser: ChatMessage[] = [...prior, { role: "user", content: q }];
    setMessages(nextWithUser);
    setInput("");
    setSending(true);
    setError(null);

    try {
      const res = await chatWithPolitician({
        card,
        messages: prior.slice(1), // exclude local greeting so model follows user/assistant turns cleanly
        question: q,
        streetSummary,
      });
      setMessages([...nextWithUser, { role: "assistant", content: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach live AI chat.");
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
      role="dialog"
      aria-modal="true"
      aria-label={`AI Chat with ${card.candidateName}`}
      className="fixed inset-0 z-50 flex justify-end bg-[#0B1F3A]/55 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l-2 border-[#0B1F3A]">
        {/* Top Patriotic Stripe */}
        <div className="h-[4px] w-full patriotic-stripe shrink-0" />

        {/* Header */}
        <div className="bg-[#0B1F3A] px-5 py-4 text-white shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/30 border border-[#60A5FA]/40 px-2.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#93C5FD]">
                <Bot className="h-3 w-3" />
                AI Simulation · Official Public Record
              </div>
              <h3 className="mt-1.5 truncate font-display text-[20px] font-extrabold text-white">
                {card.candidateName}
              </h3>
              <p className="truncate text-[12px] font-semibold text-[#CBD5E1]">
                {card.party} · {card.jurisdictionName}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI chat"
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* Transparent Grounding Guarantee Strip */}
          <div className="mt-3 flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-medium text-[#DBEAFE]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" />
            <span>
              Strictly grounded in FEC, Census &amp; 119th Congress data. Never fabricates votes or
              pledges.
            </span>
          </div>
        </div>

        {/* Messages Feed */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto bg-[#F4F7FB] p-4 sm:p-5 space-y-3.5">
          {messages.map((m, idx) => {
            const isUser = m.role === "user";
            return (
              <div key={idx} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[86%] rounded-2xl px-4 py-3 text-[14px] leading-relaxed shadow-xs ${
                    isUser
                      ? "bg-[#2563EB] text-white font-semibold rounded-br-sm"
                      : "bg-white text-[#0B1F3A] border border-[#DCE4F0] font-medium rounded-bl-sm"
                  }`}
                >
                  {!isUser && (
                    <div className="mb-1 flex items-center gap-1 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                      <Sparkles className="h-3 w-3" />
                      {card.isSeatOnlyCard ? "Civic Record AI" : `${getFirstName(card.candidateName)} (AI Record)`}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm bg-white border border-[#DCE4F0] px-4 py-3 text-[13px] font-semibold text-[#475B78] shadow-xs">
                <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                Checking official public record…
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-[#FFF1F2] border border-[#FECDD3] px-3.5 py-2.5 text-[12px] font-semibold text-[#BE123C]">
              {error}
            </div>
          )}

          {/* 1-Tap Spicy Grilling Chips (always accessible while <= 3 messages) */}
          {messages.length <= 3 && !sending && (
            <div className="pt-2">
              <div className="mb-2 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#6C7F99]">
                Tap to grill {card.isSeatOnlyCard ? "this seat" : getFirstName(card.candidateName)}:
              </div>
              <div className="flex flex-wrap gap-2">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendQuestion(prompt)}
                    className="rounded-2xl bg-white border-2 border-[#DCE4F0] px-3.5 py-2 text-left text-[12px] font-bold text-[#0B1F3A] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] cursor-pointer shadow-2xs"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Input + Instant Draft / Pass Footer */}
        <div className="border-t-2 border-[#DCE4F0] bg-white p-4 shrink-0 space-y-3">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              placeholder={`Ask ${card.isSeatOnlyCard ? "about this seat" : getFirstName(card.candidateName)} anything…`}
              className="flex-1 rounded-2xl bg-[#F4F7FB] border-2 border-[#DCE4F0] px-4 py-2.5 text-[14px] font-semibold text-[#0B1F3A] placeholder-[#8295B0] outline-none focus:border-[#2563EB] focus:bg-white"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="btn-arcade-blue flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl cursor-pointer disabled:opacity-40"
            >
              <Send className="h-4.5 w-4.5" />
            </button>
          </form>

          {canDraft && (onDraftFromChat || onPassFromChat) && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {onPassFromChat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPassFromChat();
                  }}
                  className="btn-arcade-red flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-extrabold cursor-pointer"
                >
                  <X className="h-4 w-4 stroke-[3]" />
                  Pass
                </button>
              )}
              {onDraftFromChat && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDraftFromChat();
                  }}
                  className="btn-arcade-blue flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[13px] font-extrabold cursor-pointer"
                >
                  <Star className="h-4 w-4 fill-white text-white" />
                  Draft {card.isSeatOnlyCard ? "Seat" : getFirstName(card.candidateName)}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
