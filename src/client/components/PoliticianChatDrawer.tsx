import { useEffect } from "react";
import { Star, X } from "lucide-react";
import type { DeckCandidateCard } from "../../shared/types";
import { getFirstName, InlineCandidateChat } from "./InlineCandidateChat";

interface PoliticianChatDrawerProps {
  card: DeckCandidateCard;
  streetSummary?: string;
  canDraft?: boolean;
  onDraftFromChat?: () => void;
  onPassFromChat?: () => void;
  onClose: () => void;
}

export function PoliticianChatDrawer({
  card,
  streetSummary,
  canDraft = true,
  onDraftFromChat,
  onPassFromChat,
  onClose,
}: PoliticianChatDrawerProps) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Talk to AI ${card.candidateName}`}
      className="fixed inset-0 z-50 flex justify-end bg-[#0B1F3A]/55 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex h-full w-full max-w-lg flex-col bg-[#F4F7FB] p-3 sm:p-4 shadow-2xl">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="font-mono-num text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F3A]">
            Talk to AI {card.isSeatOnlyCard ? "Seat Guide" : getFirstName(card.candidateName)}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI chat"
            className="rounded-full bg-white border border-[#DCE4F0] p-1.5 text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <InlineCandidateChat card={card} streetSummary={streetSummary} className="flex-1" />

        {canDraft && (onDraftFromChat || onPassFromChat) && (
          <div className="mt-3 grid grid-cols-2 gap-2.5 shrink-0">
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
  );
}
