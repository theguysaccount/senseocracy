import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";

interface CandidateAvatarProps {
  name: string;
  party?: string | null;
  photoUrl?: string | null;
  isSeatOnly?: boolean;
  variant?: "hero" | "avatar";
  showAiBadge?: boolean;
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function gradientForParty(party?: string | null, isSeatOnly?: boolean): string {
  if (isSeatOnly) return "from-[#0B1F3A] via-[#163766] to-[#2563EB]";
  const p = (party || "").toLowerCase();
  if (p.includes("rep") || p === "r") return "from-[#9F1239] via-[#BE123C] to-[#0B1F3A]";
  if (p.includes("dem") || p === "d") return "from-[#1E3A8A] via-[#2563EB] to-[#0B1F3A]";
  return "from-[#0B1F3A] via-[#1D4ED8] to-[#BE123C]";
}

export function CandidateAvatar({
  name,
  party,
  photoUrl,
  isSeatOnly = false,
  variant = "avatar",
  showAiBadge = false,
  className = "",
}: CandidateAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const resolvedSrc =
    photoUrl && /^https?:\/\//i.test(photoUrl)
      ? `/api/img?u=${encodeURIComponent(photoUrl)}`
      : photoUrl || null;

  const showImg = Boolean(resolvedSrc && !imgFailed && !isSeatOnly);

  if (variant === "hero") {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${gradientForParty(
          party,
          isSeatOnly
        )} ${className}`}
      >
        {showImg ? (
          <>
            {/* Blurred ambient background fill so narrow official portraits never leave harsh sidebars */}
            <img
              src={resolvedSrc!}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover object-top opacity-45 blur-xl"
            />
            <img
              src={resolvedSrc!}
              alt={name}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 z-10 h-full w-full object-cover object-[50%_18%]"
            />
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center text-white/90">
            {isSeatOnly ? (
              <Building2 className="h-14 w-14 text-white/80" />
            ) : (
              <span className="font-display text-[56px] font-extrabold tracking-tight text-white/90">
                {getInitials(name)}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative shrink-0 ${className}`}>
      <div
        className={`h-full w-full overflow-hidden rounded-full border-2 border-white/80 bg-gradient-to-br ${gradientForParty(
          party,
          isSeatOnly
        )} flex items-center justify-center shadow-sm`}
      >
        {showImg ? (
          <img
            src={resolvedSrc!}
            alt={name}
            loading="eager"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-[50%_18%]"
          />
        ) : isSeatOnly ? (
          <Building2 className="h-5 w-5 text-white" />
        ) : (
          <span className="font-display text-[14px] font-extrabold text-white">
            {getInitials(name)}
          </span>
        )}
      </div>
      {showAiBadge && (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[#2563EB] border-2 border-[#0B1F3A] px-1.5 py-0 font-mono-num text-[8px] font-extrabold uppercase tracking-wider text-white">
          AI
        </span>
      )}
    </div>
  );
}
