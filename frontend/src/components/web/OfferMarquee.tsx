import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

interface OfferMarqueeProps {
  bonusCredits: number;
  ctaHref: string;
  ctaLabel: string;
}

const ROW_TEXT = 'FREE STARTER CREDITS · VERIFY EMAIL · NO SUBSCRIPTION · ';

export const OfferMarquee: React.FC<OfferMarqueeProps> = ({
  bonusCredits,
  ctaHref,
  ctaLabel,
}) => {
  const formattedBonus = bonusCredits.toLocaleString();

  return (
    <section aria-label="Starter Credits Offer">
      {/* Desktop / tablet typographic marquee banner */}
      <div className="hidden sm:block voicey-offer-banner">
        <div className="voicey-offer-rows" aria-hidden="true">
          <div className="voicey-offer-row">
            <span>{ROW_TEXT}</span>
            <span>{ROW_TEXT}</span>
            <span>{ROW_TEXT}</span>
            <span>{ROW_TEXT}</span>
          </div>
          <div className="voicey-offer-row voicey-offer-row-reverse">
            <span>{`${formattedBonus} CREDITS · STUDIO AUDIO · VOICE CLONE · `}</span>
            <span>{`${formattedBonus} CREDITS · STUDIO AUDIO · VOICE CLONE · `}</span>
            <span>{`${formattedBonus} CREDITS · STUDIO AUDIO · VOICE CLONE · `}</span>
            <span>{`${formattedBonus} CREDITS · STUDIO AUDIO · VOICE CLONE · `}</span>
          </div>
        </div>

        <div className="voicey-offer-in">
          <div className="space-y-1.5 max-w-md">
            <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-white/85">
              Verified Signup Bonus
            </div>
            <p className="text-[15px] leading-snug text-white/92 font-medium">
              Verify your email once and start generating cloned, designed, or preset narration immediately.
            </p>
          </div>

          <div className="flex items-end gap-3 shrink-0">
            <span className="voicey-offer-big-num">{formattedBonus}</span>
            <div className="pb-2 space-y-2">
              <div className="text-[13px] font-semibold uppercase tracking-[0.14em] text-white/90 leading-tight">
                Free
                <br />
                Credits
              </div>
              <Link
                to={ctaHref}
                className="voicey-pressable voicey-focus-ring inline-flex items-center gap-1.5 rounded-full bg-white text-[#005AB3] hover:bg-white/92 px-4 py-2 text-[12.5px] font-semibold shadow-[0_8px_22px_-8px_rgba(0,0,0,0.35)] transition-colors whitespace-nowrap"
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Slim mobile strip */}
      <Link
        to={ctaHref}
        className="sm:hidden voicey-pressable voicey-focus-ring flex items-center justify-between gap-3 h-[48px] px-4 rounded-[14px] text-white"
        style={{
          background: 'linear-gradient(90deg, #004A9E 0%, #0A84FF 65%, #2E9DFF 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28), 0 12px 26px -14px rgba(10,132,255,0.55)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[17px] font-extrabold tracking-[-0.03em] font-mono-tabular">
            {formattedBonus}
          </span>
          <span className="text-[12.5px] font-medium text-white/92 truncate">
            free starter credits
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-white shrink-0">
          Claim
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </Link>
    </section>
  );
};
