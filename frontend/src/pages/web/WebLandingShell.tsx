import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  ChevronDown,
  Download,
  FileText,
  Languages,
  Mic,
  Monitor,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import {
  CUSTOM_PRESET_SPEAKERS,
  DEFAULT_VERIFIED_SIGNUP_BONUS,
  PAYMENT_GATEWAY_CATALOG,
  SUBSCRIPTION_PLANS,
  SUPPORTED_LANGUAGES,
  TOPUP_PACKAGES,
  formatPackPrice,
  type PlanInterval,
} from '../../../../shared';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { HeroFilmStage } from '../../components/web/HeroFilmStage';
import { LiveWaveform } from '../../components/web/LiveWaveform';
import { LandingBackdrop } from '../../components/web/LandingBackdrop';
import { OfferMarquee } from '../../components/web/OfferMarquee';
import { OrbitField } from '../../components/web/OrbitField';
import { ScrollRail } from '../../components/web/ScrollRail';
import { SegmentedPill } from '../../components/web/SegmentedPill';
import { DESKTOP_DOWNLOAD_URL } from '../../config/runtime';
import { useSingleAudioPreview } from '../../hooks/useSingleAudioPreview';
import { useHeroFilmCovering } from '../../hooks/useHeroFilmCovering';
import { useSeo } from '../../hooks/useSeo';
import { LANDING_FAQS, SITE_DEFAULT_DESCRIPTION, SITE_DEFAULT_TITLE } from '../../seo/site';
import { useAppStore } from '../../stores/useAppStore';
import { useAuthStore } from '../../stores/useAuthStore';

interface ShowcaseSample {
  id: 'narrator' | 'clone' | 'design';
  label: string;
  title: string;
  quote: string;
  durationSec: number;
  meta: string;
  audioSrc: string;
  gradient: string;
}

const SHOWCASE_SAMPLES: readonly ShowcaseSample[] = [
  {
    id: 'narrator',
    label: 'Preset · Narrator',
    title: 'Calm Studio Narration',
    quote: '“Warm studio narration with calm, unhurried pacing across every sentence.”',
    durationSec: 6,
    meta: '24 kHz Neural · Serena',
    audioSrc: '/samples/presets/Serena.wav',
    gradient: 'linear-gradient(145deg, #0B2548 0%, #0A6ED1 58%, #07162C 100%)',
  },
  {
    id: 'clone',
    label: 'Voice Clone',
    title: 'Reference Voice Clone',
    quote: '“Cloned from a short studio clip—preserving breath, cadence, and timbre.”',
    durationSec: 5,
    meta: 'Whisper Aligned · 3s Clip',
    audioSrc: '/samples/hero-clone.wav',
    gradient: 'linear-gradient(145deg, #101D36 0%, #1F5CA8 58%, #0A1120 100%)',
  },
  {
    id: 'design',
    label: 'Voice Design',
    title: 'Prompt-to-Voice Design',
    quote: '“Designed from prompt: crisp late-night documentary host, understated warmth.”',
    durationSec: 5,
    meta: 'Natural Prompt · Emotion',
    audioSrc: '/samples/hero-design.wav',
    gradient: 'linear-gradient(145deg, #08203B 0%, #0A84FF 60%, #081A33 100%)',
  },
];

const VOICE_CARD_GRADIENTS = [
  'linear-gradient(155deg, #0B2E5C 0%, #0A6ED1 56%, #07172E 100%)',
  'linear-gradient(155deg, #141D30 0%, #264270 58%, #0C111E 100%)',
  'linear-gradient(155deg, #0A2547 0%, #0A84FF 62%, #081F3D 100%)',
  'linear-gradient(155deg, #192236 0%, #2D4D82 55%, #0D121F 100%)',
  'linear-gradient(155deg, #092B4F 0%, #1D68CC 58%, #081729 100%)',
] as const;

const CARD_BARS = [34, 62, 88, 48, 76, 94, 56, 38, 70, 44, 60, 32] as const;
const WAVE_HEIGHTS = [12, 20, 28, 16, 24, 14, 28, 20, 16, 24, 12, 20, 26, 16, 22, 12, 20, 16, 10, 16];

const NAV_LINKS = [
  { href: '#voices', label: 'Voices' },
  { href: '#features', label: 'Features' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#faq', label: 'FAQ' },
  { href: '#desktop', label: 'Desktop' },
] as const;

const CURRENCY_OPTIONS = [
  { value: 'NGN' as const, label: 'NGN (₦)' },
  { value: 'USD' as const, label: 'USD ($)' },
];

const START_TILES = [
  {
    id: 'clone',
    title: 'Voice Clone',
    description: 'Upload 3–30s of authorized audio and preserve natural cadence.',
    icon: Mic,
    glow: 'rgba(10, 132, 255, 0.24)',
    anchor: '#voices',
  },
  {
    id: 'design',
    title: 'Voice Design',
    description: 'Describe age, tone, and pacing in plain English to mint a voice.',
    icon: Sparkles,
    glow: 'rgba(90, 176, 255, 0.22)',
    anchor: '#reel',
  },
  {
    id: 'presets',
    title: 'Studio Presets',
    description: '9 ready-to-direct speakers tuned for narration and dialogue.',
    icon: AudioLines,
    glow: 'rgba(0, 90, 179, 0.26)',
    anchor: '#voices',
  },
  {
    id: 'languages',
    title: `${SUPPORTED_LANGUAGES.length} Languages`,
    description: 'Synthesize across English, Japanese, Korean, French, and more.',
    icon: Languages,
    glow: 'rgba(46, 157, 255, 0.22)',
    anchor: '#voices',
  },
  {
    id: 'transcribe',
    title: 'Auto-Transcribe',
    description: 'Whisper aligns your reference clip automatically on upload.',
    icon: FileText,
    glow: 'rgba(10, 132, 255, 0.20)',
    anchor: '#steps',
  },
  {
    id: 'desktop',
    title: 'Desktop GPU',
    description: 'Run Voicey offline on Windows with local CUDA acceleration.',
    icon: Monitor,
    glow: 'rgba(92, 164, 255, 0.22)',
    anchor: '#desktop',
  },
] as const;

const STEP_PRESET_IDS = ['Serena', 'Ryan', 'Vivian', 'Ono_anna'] as const;

const REVEAL_EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

const FILM_HEADER_STYLE = {
  '--color-text': '#F5F7FA',
  '--color-text-secondary': 'rgba(245, 247, 250, 0.8)',
  '--color-text-2': 'rgba(245, 247, 250, 0.78)',
  '--color-text-tertiary': 'rgba(245, 247, 250, 0.62)',
  '--color-border': 'rgba(255, 255, 255, 0.16)',
  '--color-hairline': 'rgba(255, 255, 255, 0.08)',
  '--glass-pill-bg': 'rgba(255, 255, 255, 0.08)',
  '--glass-border': 'rgba(255, 255, 255, 0.16)',
  '--glass-highlight': 'rgba(255, 255, 255, 0.16)',
  '--hover-glass-bg': 'rgba(255, 255, 255, 0.10)',
  '--hover-glass-ring': 'rgba(255, 255, 255, 0.14)',
  '--color-bg': '#090A0F',
} as React.CSSProperties;

function formatMmSs(totalSec: number): string {
  const safe = Number.isFinite(totalSec) && totalSec > 0 ? Math.floor(totalSec) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface RailVoiceCard {
  id: string;
  name: string;
  line: string;
  lineShort: string;
  tag: string;
  audioSrc: string;
  gradient: string;
  presetId?: string;
}

const RAIL_VOICE_CARDS: readonly RailVoiceCard[] = [
  {
    id: 'rail-clone',
    name: 'Voice Clone',
    line: '3s clip · Whisper auto-transcript',
    lineShort: '3s reference clone',
    tag: 'Clone',
    audioSrc: '/samples/hero-clone.wav',
    gradient: 'linear-gradient(155deg, #003E8A 0%, #0A84FF 60%, #061A36 100%)',
  },
  {
    id: 'rail-design',
    name: 'Voice Design',
    line: 'Prompt-to-voice · Emotion cues',
    lineShort: 'Prompt-to-voice',
    tag: 'Design',
    audioSrc: '/samples/hero-design.wav',
    gradient: 'linear-gradient(155deg, #0F2547 0%, #2478EA 58%, #091326 100%)',
  },
  ...CUSTOM_PRESET_SPEAKERS.filter((s) => Boolean(s.previewUrl)).map((speaker, idx) => ({
    id: `preset-${speaker.id}`,
    name: speaker.name,
    line: `${speaker.defaultLanguage} · ${speaker.description}`,
    lineShort: speaker.defaultLanguage,
    tag: speaker.defaultLanguage,
    audioSrc: speaker.previewUrl!,
    gradient: VOICE_CARD_GRADIENTS[idx % VOICE_CARD_GRADIENTS.length]!,
    presetId: speaker.id,
  })),
];

function updateGlowPosition(e: React.PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

export const WebLandingShell: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const setSelectedPresetSpeaker = useAppStore((s) => s.setSelectedPresetSpeaker);

  const [selectedSampleIdx, setSelectedSampleIdx] = useState(0);
  const [currency, setCurrency] = useState<'NGN' | 'USD'>('NGN');
  const [pricingTab, setPricingTab] = useState<'plans' | 'topups'>('plans');
  const [planInterval, setPlanInterval] = useState<PlanInterval>('monthly');
  const [sampleMissing, setSampleMissing] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useSeo({
    title: SITE_DEFAULT_TITLE,
    description: SITE_DEFAULT_DESCRIPTION,
    path: '/',
  });

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    // Remove any prerendered FAQ JSON-LD first, then attach a single script for the SPA session.
    document.querySelectorAll('script[data-voicey-faq]').forEach((node) => node.remove());
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.voiceyFaq = 'true';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: LANDING_FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, []);

  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const sampleTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const filmCovered = useHeroFilmCovering();
  const [navGlide, setNavGlide] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  const { playingId, currentTime, duration, toggle, stop, sampleBands } = useSingleAudioPreview({
    enableAnalyser: true,
  });

  const activeSample = SHOWCASE_SAMPLES[selectedSampleIdx] || SHOWCASE_SAMPLES[0]!;
  const isHeroPlaying = playingId === activeSample.id;
  const effectiveDuration =
    isHeroPlaying && duration > 0 ? duration : activeSample.durationSec;
  const elapsedSec = isHeroPlaying ? currentTime : 0;

  const selectSample = (index: number) => {
    stop();
    setSampleMissing(false);
    setSelectedSampleIdx(index);
  };

  const handleSampleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = SHOWCASE_SAMPLES.length - 1;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = index === lastIndex ? 0 : index + 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = index === 0 ? lastIndex : index - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = lastIndex;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    selectSample(nextIndex);
    window.requestAnimationFrame(() => sampleTabRefs.current[nextIndex]?.focus());
  };

  const handleUseVoice = (presetId?: string) => {
    if (user) {
      if (presetId) setSelectedPresetSpeaker(presetId);
      setActiveTab('generate');
      navigate('/app');
      return;
    }
    navigate(presetId ? `/signup?voice=${encodeURIComponent(presetId)}` : '/signup');
  };

  const moveNavGlide = (el: HTMLAnchorElement) => {
    const parent = navContainerRef.current;
    if (!parent) return;
    const pRect = parent.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    setNavGlide({
      left: rect.left - pRect.left,
      width: rect.width,
      opacity: 1,
    });
  };

  const hideNavGlide = () => {
    setNavGlide((prev) => ({ ...prev, opacity: 0 }));
  };

  const stepPresets = STEP_PRESET_IDS.map((id) =>
    CUSTOM_PRESET_SPEAKERS.find((s) => s.id === id)
  ).filter((s): s is (typeof CUSTOM_PRESET_SPEAKERS)[number] => Boolean(s && s.previewUrl));

  return (
    <div className="relative min-h-screen voicey-atmosphere text-(--color-text) antialiased">
      <LandingBackdrop covered={filmCovered} />

      {/* 1. Sticky 3-column header with gliding nav pill */}
      <header
        style={filmCovered ? FILM_HEADER_STYLE : undefined}
        className={`sticky top-0 z-40 h-14 lg:h-[62px] border-b backdrop-blur-2xl transition-colors duration-300 ${
          filmCovered
            ? 'border-white/10 bg-[#090A0F]/80 saturate-125'
            : 'border-(--color-hairline) bg-(--glass-nav-bg) saturate-150'
        }`}
      >
        <div className="max-w-300 h-full mx-auto px-4 sm:px-6 grid grid-cols-[1fr_auto] md:grid-cols-[minmax(160px,1fr)_auto_minmax(160px,1fr)] items-center gap-3">
          <Link to="/" aria-label="Voicey Home" className="flex items-center shrink-0 w-fit">
            <BrandLogo variant="wordmark" size="sm" tone={filmCovered ? 'dark' : 'auto'} />
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex justify-center"
            onMouseLeave={hideNavGlide}
          >
            <div ref={navContainerRef} className="relative flex items-center gap-1">
              <span
                aria-hidden="true"
                className="voicey-nav-glide"
                style={{
                  transform: `translateX(${navGlide.left}px)`,
                  width: `${navGlide.width}px`,
                  opacity: navGlide.opacity,
                }}
              />
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onMouseEnter={(e) => moveNavGlide(e.currentTarget)}
                  onFocus={(e) => moveNavGlide(e.currentTarget)}
                  onBlur={hideNavGlide}
                  className="relative z-10 h-[30px] px-3.5 rounded-full inline-flex items-center text-[12.5px] font-medium text-(--color-text-2) hover:text-(--color-text) transition-colors voicey-focus-ring"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </nav>

          <div className="flex items-center justify-end gap-2">
            <ThemeToggle compact />

            {user ? (
              <>
                <span className="hidden lg:inline-flex voicey-glass-pill rounded-full px-3 py-1 text-[11.5px] font-mono-tabular text-(--color-text)">
                  {user.character_balance.toLocaleString()} cr
                </span>
                <Link
                  to="/app"
                  className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-4 h-[34px] text-[12.5px] font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Open Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="hidden sm:inline-flex h-[34px] px-3 rounded-full items-center text-[12.5px] font-medium text-(--color-text-2) hover:text-(--color-text) transition-colors voicey-focus-ring"
                >
                  Sign up
                </Link>
                <Link
                  to="/login"
                  className="voicey-pressable voicey-focus-ring rounded-full bg-(--color-text) text-(--color-bg) hover:opacity-90 h-[34px] px-4 text-[12.5px] font-semibold inline-flex items-center transition-opacity whitespace-nowrap"
                >
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 2. Scroll-Scrubbed Cinema Hero Stage */}
      <div className="relative z-10">
        <HeroFilmStage
          ambientPlaying={isHeroPlaying}
          renderHeadline={(filmActive) => (
            <div className="flex flex-col gap-5 w-full items-start text-left">
              <div className="flex flex-col gap-4 max-w-175 relative z-10 items-start">
                <m.h1
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, ease: REVEAL_EASE }}
                  className="text-[48px] sm:text-[58px] xl:text-[62px] leading-[1.02] tracking-[-0.04em] font-bold text-(--color-text) text-balance"
                >
                  Your voice, effortlessly directed.
                </m.h1>
                <m.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.46, delay: 0.06, ease: REVEAL_EASE }}
                  className="text-[15.5px] sm:text-[17px] leading-[1.55] text-(--color-text-secondary) max-w-150 text-pretty"
                >
                  Steer emotion with natural language, clone a voice from a short reference clip, and synthesize studio speech across {SUPPORTED_LANGUAGES.length} languages.
                </m.p>
              </div>

              <m.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.12, ease: REVEAL_EASE }}
                className="flex flex-wrap items-center gap-3 relative z-10 justify-start"
              >
                <Link
                  to={user ? '/app' : '/signup'}
                  className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full px-6 min-h-[48px] text-[13px] font-semibold inline-flex items-center justify-center gap-2"
                >
                  <span>{user ? 'Open Cloud Studio' : 'Try Cloud Studio Free'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                {filmActive ? (
                  <button
                    type="button"
                    data-hero-jump="studio"
                    className="voicey-pressable voicey-focus-ring rounded-full px-5 min-h-[48px] text-[13px] font-semibold inline-flex items-center justify-center gap-2 bg-white/12 hover:bg-white/18 border border-white/20 text-white transition-colors cursor-pointer"
                  >
                    <AudioLines className="w-4 h-4 opacity-85" aria-hidden="true" />
                    <span>Hear a sample</span>
                  </button>
                ) : (
                  <a
                    href="#hero-showcase"
                    className="voicey-btn-tonal voicey-pressable voicey-focus-ring rounded-full px-5 min-h-[48px] text-[13px] font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <AudioLines className="w-4 h-4 opacity-80" aria-hidden="true" />
                    <span>Hear a sample</span>
                  </a>
                )}
              </m.div>
            </div>
          )}
          renderBoothCallout={(filmActive) => (
            <div
              className={[
                'rounded-2xl border px-4 py-4 sm:px-5 sm:py-5 flex flex-col gap-2 text-left',
                filmActive
                  ? 'bg-[#0B1019]/95 border-white/12 text-white shadow-[0_20px_60px_rgba(0,0,0,0.45)]'
                  : 'bg-(--color-surface) border-(--color-border) shadow-[var(--glass-shadow)]',
              ].join(' ')}
            >
              <span
                className={
                  filmActive
                    ? 'text-[11px] uppercase tracking-[0.18em] text-[#78B6FF] font-semibold'
                    : 'text-[11px] uppercase tracking-[0.18em] text-(--color-primary) font-semibold'
                }
              >
                From clip to directed voice
              </span>
              <p
                className={
                  filmActive
                    ? 'text-[14px] leading-snug text-white/90'
                    : 'text-[14px] leading-snug text-(--color-text-secondary)'
                }
              >
                Voicey clones the voice from a short reference clip, transcribes it with Whisper, and lets you direct emotion in plain language — on Cloud or local CUDA.
              </p>
            </div>
          )}
          renderShowcase={(filmActive) => (
            <div
              className={[
                'w-full rounded-3xl p-4 sm:p-6 flex flex-col gap-4 text-left border',
                filmActive
                  ? 'bg-[#0B1019]/95 border-white/12 shadow-[0_24px_80px_rgba(0,0,0,0.55)]'
                  : 'bg-(--color-surface) border-(--color-border) shadow-[var(--glass-shadow)]',
              ].join(' ')}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="flex flex-wrap items-center gap-2"
                  role="tablist"
                  aria-label="Synthesis Showcase Modes"
                >
                  {SHOWCASE_SAMPLES.map((sample, idx) => {
                    const selected = idx === selectedSampleIdx;
                    return (
                      <button
                        key={sample.id}
                        ref={(node) => {
                          sampleTabRefs.current[idx] = node;
                        }}
                        id={`hero-tab-${sample.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls="hero-sample-panel"
                        tabIndex={selected ? 0 : -1}
                        onClick={() => selectSample(idx)}
                        onKeyDown={(event) => handleSampleTabKeyDown(event, idx)}
                        className={[
                          'rounded-full px-4 min-h-[44px] text-[13px] font-medium transition-colors cursor-pointer voicey-focus-ring',
                          selected
                            ? 'bg-(--color-system-blue) text-white shadow-sm'
                            : filmActive
                              ? 'bg-white/10 text-white/80 hover:text-white border border-white/12'
                              : 'bg-(--color-surface-muted) border border-(--color-border) text-(--color-text-secondary) hover:text-(--color-text)',
                        ].join(' ')}
                      >
                        {sample.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full bg-(--color-success) ${isHeroPlaying ? 'hero-live-dot' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="font-mono-tabular text-xs text-(--color-text-secondary)">
                    {activeSample.meta}
                  </span>
                </div>
              </div>

              <div
                id="hero-sample-panel"
                role="tabpanel"
                aria-labelledby={`hero-tab-${activeSample.id}`}
                tabIndex={0}
                className="flex flex-col gap-4 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--color-focus)"
              >
                <p className="text-[14.5px] leading-relaxed text-(--color-text)">
                  {activeSample.quote}
                </p>
                {activeSample.id === 'clone' && (
                  <p className="-mt-2 text-xs leading-snug text-(--color-text-tertiary)">
                    Only clone voices you have permission to use.
                  </p>
                )}

                <div className="pt-3 border-t border-(--color-border)/50 flex items-center justify-between gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setSampleMissing(false);
                      toggle(activeSample.id, activeSample.audioSrc, () => setSampleMissing(true));
                    }}
                    aria-label={isHeroPlaying ? 'Pause showcase audio' : 'Play showcase audio'}
                    className="w-[44px] h-[44px] rounded-full bg-(--color-system-blue) text-white flex items-center justify-center hover:brightness-110 active:scale-95 transition-[filter,transform] shrink-0 cursor-pointer voicey-focus-ring"
                  >
                    {isHeroPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>

                  <LiveWaveform
                    playing={isHeroPlaying}
                    elapsed={elapsedSec}
                    duration={effectiveDuration}
                    sampleBands={sampleBands}
                  />

                  <span className="font-mono-tabular text-xs text-(--color-text-secondary) shrink-0">
                    {formatMmSs(elapsedSec)} / {formatMmSs(effectiveDuration)}
                  </span>
                </div>
              </div>
              {sampleMissing && (
                <p role="status" className="text-xs leading-snug text-(--color-text-tertiary)">
                  That sample could not be loaded. Try again in a moment.
                </p>
              )}
            </div>
          )}
        />
      </div>

      <main className="relative z-10 max-w-300 mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-10 flex flex-col gap-16 sm:gap-24">
        {/* 3. Draggable 3:4 Voice Rail */}
        <section id="voices" aria-label="Explore Voices" className="flex flex-col gap-4">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-(--color-text)">
                What you can voice
              </h2>
              <p className="text-[12.5px] text-(--color-text-2)">
                Tap any card to audition live audio, or drag to explore the full roster.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleUseVoice()}
              className="text-[12.5px] font-medium text-(--color-system-blue) hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer voicey-focus-ring"
            >
              <span>View all</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <ScrollRail ariaLabel="Voice samples" stepPx={420}>
            {RAIL_VOICE_CARDS.map((card) => {
              const isCardPlaying = playingId === card.id;
              return (
                <article
                  key={card.id}
                  role="listitem"
                  className="voicey-rail-card group"
                >
                  <div className="voicey-rail-pic">
                    <div
                      className="voicey-rail-pic-media absolute inset-0 flex flex-col justify-between p-3.5 text-white"
                      style={{ background: card.gradient }}
                    >
                      <button
                        type="button"
                        aria-label={
                          isCardPlaying ? `Pause ${card.name} sample` : `Play ${card.name} sample`
                        }
                        aria-pressed={isCardPlaying}
                        onClick={() => toggle(card.id, card.audioSrc)}
                        className="absolute inset-0 z-0 cursor-pointer voicey-focus-ring rounded-[14px]"
                      />

                      <div className="relative z-10 pointer-events-none flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white/15 backdrop-blur-sm px-2.5 py-0.5 text-[10.5px] font-semibold tracking-wide text-white/95">
                          {card.tag}
                        </span>
                        <span className="w-8 h-8 rounded-full bg-white/16 backdrop-blur-md border border-white/20 flex items-center justify-center group-hover:bg-white group-hover:text-[#005AB3] transition-colors">
                          {isCardPlaying ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5 ml-0.5" />
                          )}
                        </span>
                      </div>

                      <div
                        className="relative z-10 pointer-events-none flex items-end gap-1 h-14 my-auto"
                        aria-hidden="true"
                      >
                        {CARD_BARS.map((pct, barIdx) => (
                          <span
                            key={barIdx}
                            className={[
                              'flex-1 rounded-full bg-white/80 transition-opacity',
                              isCardPlaying ? 'wave-bar-anim' : '',
                            ].join(' ')}
                            style={{
                              height: `${pct}%`,
                              opacity: isCardPlaying ? 0.92 : 0.35 + (pct / 100) * 0.45,
                              animationDelay: `${(barIdx % 5) * 95}ms`,
                            }}
                          />
                        ))}
                      </div>

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span className="pointer-events-none text-[28px] font-bold leading-none tracking-[-0.04em] text-white/25 select-none">
                          {card.name.slice(0, 2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUseVoice(card.presetId)}
                          className="rounded-full bg-white/18 hover:bg-white text-white hover:text-[#005AB3] backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer voicey-focus-ring"
                        >
                          Use voice
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="px-0.5 space-y-0.5 min-w-0">
                    <div className="text-[12.5px] font-semibold leading-[1.25] text-(--color-text) truncate">
                      {card.name}
                    </div>
                    <div className="hidden sm:block text-[11.5px] leading-[1.35] text-(--color-text-3) truncate">
                      {card.line}
                    </div>
                    <div className="sm:hidden text-[11.5px] leading-[1.35] text-(--color-text-3) truncate">
                      {card.lineShort}
                    </div>
                  </div>
                </article>
              );
            })}
          </ScrollRail>
        </section>

        {/* 4. Sapphire Offer Marquee Banner */}
        <OfferMarquee
          bonusCredits={DEFAULT_VERIFIED_SIGNUP_BONUS}
          ctaHref={user ? '/app' : '/signup'}
          ctaLabel={user ? 'Open Studio' : 'Claim starter credits'}
        />

        {/* 5. "Start creating" 2-column intro + 3×2 tool tiles */}
        <section
          id="features"
          aria-label="Studio Capabilities"
          className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)] gap-7 lg:gap-10 items-start"
        >
          <m.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65, ease: REVEAL_EASE }}
            className="space-y-4 lg:sticky lg:top-24"
          >
            <h2 className="text-[30px] leading-[1.08] tracking-[-0.03em] font-bold text-(--color-text) text-balance">
              If you can write it,
              <br />
              <span className="voicey-text-accent-grad">Voicey can voice it.</span>
            </h2>
            <p className="text-[13px] leading-[1.5] text-(--color-text-2) max-w-[34ch]">
              Clone reference voices, direct emotion from prompts, and export studio audio in the browser or offline on your own GPU.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                to={user ? '/app' : '/signup'}
                className="voicey-pressable voicey-focus-ring rounded-full bg-(--color-text) text-(--color-bg) hover:opacity-90 px-5 h-10 text-[13px] font-semibold inline-flex items-center gap-1.5 transition-opacity"
              >
                <span>{user ? 'Open Studio' : 'Start free'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <a
                href="#pricing"
                className="voicey-btn-tonal voicey-pressable voicey-focus-ring rounded-full px-4 h-10 text-[13px] font-medium inline-flex items-center"
              >
                See packs
              </a>
            </div>
          </m.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {START_TILES.map((tile, idx) => {
              const Icon = tile.icon;
              return (
                <m.a
                  key={tile.id}
                  href={tile.anchor}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, delay: idx * 0.05, ease: REVEAL_EASE }}
                  onPointerMove={updateGlowPosition}
                  className="voicey-glow voicey-focus-ring rounded-[18px] bg-(--color-card) border border-(--color-hairline) p-4 flex flex-col gap-3 transition-colors hover:border-(--color-hairline-2)"
                  style={{ '--glow-c': tile.glow } as React.CSSProperties}
                >
                  <div className="w-[34px] h-[34px] rounded-[10px] bg-(--color-primary-soft) text-(--color-system-blue) flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-(--color-text)">
                      {tile.title}
                    </h3>
                    <p className="text-[11.5px] leading-[1.45] text-(--color-text-3)">
                      {tile.description}
                    </p>
                  </div>
                </m.a>
              );
            })}
          </div>
        </section>

        {/* 6. 16:9 Showcase Reel with right-side copy panel */}
        <section
          id="reel"
          aria-label="Hear Voicey Showcase"
          className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(240px,0.8fr)] gap-7 items-center"
        >
          <ScrollRail ariaLabel="Audio showcase reel" maskRight snap stepPx={420}>
            {SHOWCASE_SAMPLES.map((sample) => {
              const reelPlaying = playingId === `reel-${sample.id}`;
              return (
                <article
                  key={sample.id}
                  role="listitem"
                  className="voicey-reel-card snap-start"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={reelPlaying ? `Pause ${sample.title}` : `Play ${sample.title}`}
                    aria-pressed={reelPlaying}
                    onClick={() => toggle(`reel-${sample.id}`, sample.audioSrc)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggle(`reel-${sample.id}`, sample.audioSrc);
                      }
                    }}
                    className="voicey-reel-frame relative p-5 flex flex-col justify-between text-white border border-white/10 cursor-pointer voicey-focus-ring"
                    style={{ background: sample.gradient }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full bg-white/15 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold">
                        {sample.label}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-white/75">
                        {sample.meta}
                      </span>
                    </div>

                    <p className="text-[14.5px] leading-snug text-white/95 font-medium max-w-[34ch]">
                      {sample.quote}
                    </p>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-1 h-5 flex-1" aria-hidden="true">
                        {WAVE_HEIGHTS.slice(0, 14).map((h, i) => (
                          <span
                            key={i}
                            className={[
                              'w-1 rounded-full bg-white/80',
                              reelPlaying ? 'wave-bar-anim' : '',
                            ].join(' ')}
                            style={{
                              height: `${Math.max(5, Math.round(h * 0.65))}px`,
                              opacity: reelPlaying ? 0.95 : 0.45,
                              animationDelay: `${(i % 6) * 90}ms`,
                            }}
                          />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#005AB3] px-3 py-1 text-[11.5px] font-semibold shrink-0">
                        {reelPlaying ? (
                          <>
                            <Pause className="w-3 h-3" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            Listen
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </ScrollRail>

          <m.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: REVEAL_EASE }}
            className="space-y-3"
          >
            <h2 className="text-[26px] leading-[1.1] tracking-[-0.03em] font-bold text-(--color-text)">
              Direct every word.
            </h2>
            <p className="text-[13px] leading-[1.5] text-(--color-text-2)">
              Switch between preset narrators, short-clip clones, and prompt-designed voices without leaving the studio timeline.
            </p>
            <button
              type="button"
              onClick={() => handleUseVoice('Serena')}
              className="voicey-btn-tonal voicey-pressable voicey-focus-ring rounded-full px-4 h-9 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Try in Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </m.div>
        </section>

        {/* 7. Three steps + Desktop GPU note */}
        <section id="steps" aria-label="How Voicey Works" className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-[22px] sm:text-[26px] leading-[1.1] tracking-[-0.03em] font-bold text-(--color-text)">
              Three steps. One script to start.
            </h2>
            <p className="text-[13px] text-(--color-text-2)">
              No complicated audio chain or monthly subscription required.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <article className="rounded-[18px] bg-(--color-card) border border-(--color-hairline) p-[18px] flex flex-col gap-3">
              <span className="w-[26px] h-[26px] rounded-full bg-(--seg-track-bg) text-(--color-text) text-[12px] font-semibold inline-flex items-center justify-center font-mono-tabular">
                1
              </span>
              <div className="space-y-1">
                <h3 className="text-[14px] font-semibold text-(--color-text)">
                  Paste your script
                </h3>
                <p className="text-[12.5px] leading-[1.45] text-(--color-text-2)">
                  Write up to 2,500 characters per cloud job and add optional pacing or emotion direction.
                </p>
              </div>
              <div className="mt-auto rounded-[12px] bg-(--color-card-2) px-3 py-2 text-[11.5px] text-(--color-text-2) font-mono-tabular truncate">
                “Calm, unhurried documentary tone…”
              </div>
            </article>

            <article className="rounded-[18px] bg-(--color-card) border border-(--color-hairline) p-[18px] flex flex-col gap-3">
              <span className="w-[26px] h-[26px] rounded-full bg-(--seg-track-bg) text-(--color-text) text-[12px] font-semibold inline-flex items-center justify-center font-mono-tabular">
                2
              </span>
              <div className="space-y-1">
                <h3 className="text-[14px] font-semibold text-(--color-text)">
                  Pick a voice or clone
                </h3>
                <p className="text-[12.5px] leading-[1.45] text-(--color-text-2)">
                  Preview any studio preset below or upload a 3-second authorized clip.
                </p>
              </div>
              <div className="mt-auto flex flex-wrap gap-1.5">
                {stepPresets.map((preset) => {
                  const active = playingId === `step-${preset.id}`;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => toggle(`step-${preset.id}`, preset.previewUrl!)}
                      className={[
                        'h-7 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer voicey-focus-ring',
                        active
                          ? 'bg-(--color-system-blue) text-white'
                          : 'bg-(--seg-track-bg) text-(--color-text-2) hover:text-(--color-text)',
                      ].join(' ')}
                    >
                      {active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </article>

            <article className="rounded-[18px] bg-(--color-card) border border-(--color-hairline) p-[18px] flex flex-col gap-3">
              <span className="w-[26px] h-[26px] rounded-full bg-(--seg-track-bg) text-(--color-text) text-[12px] font-semibold inline-flex items-center justify-center font-mono-tabular">
                3
              </span>
              <div className="space-y-1">
                <h3 className="text-[14px] font-semibold text-(--color-text)">
                  Export WAV, MP3, or FLAC
                </h3>
                <p className="text-[12.5px] leading-[1.45] text-(--color-text-2)">
                  Download clean 24 kHz studio masters directly from your browser or desktop app.
                </p>
              </div>
              <div className="mt-auto rounded-[14px] bg-(--color-card-2) px-3 py-2.5 flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-(--color-primary-soft) text-(--color-system-blue) inline-flex items-center justify-center shrink-0">
                  <Download className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-(--color-text) truncate">
                    Your narration is ready
                  </div>
                  <div className="text-[11px] text-(--color-text-3) truncate">
                    Tap to download WAV · MP3 · FLAC
                  </div>
                </div>
              </div>
            </article>
          </div>

          <div
            id="desktop"
            className="rounded-[18px] bg-(--color-card) border border-(--color-hairline) px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-[10px] bg-(--color-primary-soft) text-(--color-system-blue) inline-flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-(--color-text)">
                  Prefer offline local GPU synthesis?
                </div>
                <div className="text-[12px] text-(--color-text-2)">
                  Voicey Desktop mirrors the cloud studio with local CUDA acceleration on Windows.
                </div>
              </div>
            </div>
            {DESKTOP_DOWNLOAD_URL ? (
              <a
                href={DESKTOP_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="voicey-btn-tonal voicey-pressable voicey-focus-ring rounded-full px-4 h-9 text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Windows</span>
              </a>
            ) : (
              <span className="rounded-full bg-(--seg-track-bg) px-3.5 py-1.5 text-[11.5px] font-medium text-(--color-text-2) shrink-0">
                Windows installer · Coming soon
              </span>
            )}
          </div>
        </section>

        {/* 8. Hybrid Plans & Top-Up Pricing */}
        <section id="pricing" aria-label="Plans and Credit Pricing" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[22px] sm:text-[26px] leading-[1.1] tracking-[-0.03em] font-bold text-(--color-text)">
                Simple plans, or pay as you go.
              </h2>
              <p className="text-[13px] text-(--color-text-2)">
                Plan credits spend first and roll over up to 2× on renewal. Top-Up credits never expire.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SegmentedPill
                options={[
                  { value: 'plans' as const, label: 'Plans' },
                  { value: 'topups' as const, label: 'Top-Up Packs' },
                ]}
                value={pricingTab}
                onChange={setPricingTab}
                ariaLabel="Pricing mode"
                layoutId="landing-pricing-tab-pill"
              />
              <SegmentedPill
                options={CURRENCY_OPTIONS}
                value={currency}
                onChange={setCurrency}
                ariaLabel="Pricing currency"
                layoutId="landing-currency-pill"
              />
            </div>
          </div>

          {pricingTab === 'plans' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-start">
                <SegmentedPill
                  options={[
                    { value: 'monthly' as const, label: '1 Month' },
                    { value: 'quarterly' as const, label: '3 Months · Save 15%' },
                  ]}
                  value={planInterval}
                  onChange={setPlanInterval}
                  ariaLabel="Plan duration"
                  layoutId="landing-interval-pill"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch">
                {/* Free Starter Tier */}
                <m.article
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, ease: REVEAL_EASE }}
                  className="rounded-[18px] p-5 flex flex-col justify-between gap-5 border bg-(--color-card) border-(--color-hairline)"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-(--color-text)">
                        Free Starter
                      </span>
                      <span className="font-mono-tabular text-[11px] text-(--color-text-3)">
                        Try free
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[26px] font-bold tracking-[-0.03em] font-mono-tabular text-(--color-text)">
                          {currency === 'NGN' ? '₦0' : '$0.00'}
                        </span>
                        <span className="text-[11.5px] text-(--color-text-3)">one-time bonus</span>
                      </div>
                      <div className="text-[12.5px] font-semibold text-(--color-system-blue) font-mono-tabular">
                        {DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} credits · never expire
                      </div>
                    </div>

                    <p className="text-[12.5px] leading-[1.45] text-(--color-text-2)">
                      Verify your email and test preset voices, instant cloning, and export quality right away.
                    </p>

                    <ul className="space-y-1.5 text-[12px] text-(--color-text-2)">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                        <span>Preset voices &amp; Instant Voice Clone</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                        <span>Emotion tags &amp; Casualise tools</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                        <span>WAV, MP3 &amp; FLAC browser export</span>
                      </li>
                    </ul>
                  </div>

                  <Link
                    to={user ? '/app' : '/signup'}
                    className="voicey-pressable voicey-focus-ring w-full h-10 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center voicey-btn-tonal"
                  >
                    {user ? 'Open Studio' : 'Start Free'}
                  </Link>
                </m.article>

                {SUBSCRIPTION_PLANS.filter((p) => p.interval === planInterval).map((pkg, idx) => {
                  const primaryPrice = formatPackPrice(pkg, currency);
                  const altCurrency = currency === 'NGN' ? 'USD' : 'NGN';
                  const secondaryPrice = formatPackPrice(pkg, altCurrency);
                  const isCreator = pkg.planTier === 'creator';
                  const tierLabel = isCreator ? 'Creator' : 'Pro Studio';
                  const isQuarterly = pkg.interval === 'quarterly';

                  return (
                    <m.article
                      key={pkg.id}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{
                        duration: 0.55,
                        delay: (idx + 1) * 0.05,
                        ease: REVEAL_EASE,
                      }}
                      className={[
                        'rounded-[18px] p-5 flex flex-col justify-between gap-5 border',
                        isCreator
                          ? 'bg-(--color-card) border-(--color-system-blue)/45 shadow-[0_18px_40px_-20px_rgba(10,132,255,0.4)]'
                          : 'bg-(--color-card) border-(--color-hairline)',
                      ].join(' ')}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-semibold text-(--color-text)">
                            {tierLabel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {pkg.savingsBadge && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-(--color-success-soft) text-(--color-success)">
                                {pkg.savingsBadge}
                              </span>
                            )}
                            {isCreator && (
                              <span className="text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-(--color-system-blue) text-white">
                                Most picked
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-baseline gap-2 overflow-hidden">
                            <AnimatePresence mode="popLayout" initial={false}>
                              <m.span
                                key={`${pkg.id}-${currency}`}
                                initial={{ opacity: 0, y: 5 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -5 }}
                                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                                className="text-[26px] font-bold tracking-[-0.03em] font-mono-tabular text-(--color-text)"
                              >
                                {primaryPrice}
                              </m.span>
                            </AnimatePresence>
                            <span className="text-[11.5px] font-mono-tabular text-(--color-text-3)">
                              {secondaryPrice} · {isQuarterly ? '90 days' : '30 days'}
                            </span>
                          </div>
                          <div className="text-[12.5px] font-semibold text-(--color-system-blue) font-mono-tabular">
                            {(pkg.monthlyAllowance ?? pkg.characters).toLocaleString()} credits / mo
                            {isQuarterly ? ` · ${pkg.characters.toLocaleString()} total` : ''}
                          </div>
                        </div>

                        <p className="text-[12.5px] leading-[1.45] text-(--color-text-2)">
                          {pkg.tagline}
                        </p>

                        <ul className="space-y-1.5 text-[12px] text-(--color-text-2)">
                          <li className="flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                            <span>
                              {isQuarterly
                                ? '3 monthly drops, zero auto-debit surprises'
                                : 'Prepaid 30-day pass, renew anytime'}
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                            <span>Unused credits roll over up to 2× on renewal</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                            <span>All voices, Voice Clone &amp; Voice Design</span>
                          </li>
                        </ul>
                      </div>

                      <Link
                        to={user ? '/app' : `/signup?pack=${pkg.id}`}
                        className={[
                          'voicey-pressable voicey-focus-ring w-full h-10 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center',
                          isCreator ? 'voicey-btn-accent' : 'voicey-btn-tonal',
                        ].join(' ')}
                      >
                        {user ? 'Open Studio' : `Choose ${tierLabel}`}
                      </Link>
                    </m.article>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-3xl items-stretch">
              {TOPUP_PACKAGES.map((pkg, idx) => {
                const primaryPrice = formatPackPrice(pkg, currency);
                const altCurrency = currency === 'NGN' ? 'USD' : 'NGN';
                const secondaryPrice = formatPackPrice(pkg, altCurrency);

                return (
                  <m.article
                    key={pkg.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: idx * 0.05, ease: REVEAL_EASE }}
                    className={[
                      'rounded-[18px] p-5 flex flex-col justify-between gap-5 border',
                      pkg.popular
                        ? 'bg-(--color-card) border-(--color-system-blue)/45 shadow-[0_18px_40px_-20px_rgba(10,132,255,0.35)]'
                        : 'bg-(--color-card) border-(--color-hairline)',
                    ].join(' ')}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-semibold text-(--color-text)">
                          {pkg.name}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-(--color-success-soft) text-(--color-success)">
                          Never expires
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[26px] font-bold tracking-[-0.03em] font-mono-tabular text-(--color-text)">
                            {primaryPrice}
                          </span>
                          <span className="text-[11.5px] font-mono-tabular text-(--color-text-3)">
                            {secondaryPrice} · one-time
                          </span>
                        </div>
                        <div className="text-[12.5px] font-semibold text-(--color-system-blue) font-mono-tabular">
                          {pkg.characters.toLocaleString()} credits · ~{pkg.estimatedMinutes} min audio
                        </div>
                      </div>

                      <p className="text-[12.5px] leading-[1.45] text-(--color-text-2)">
                        {pkg.tagline}
                      </p>

                      <ul className="space-y-1.5 text-[12px] text-(--color-text-2)">
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                          <span>Stacks on any plan · spent only after plan credits reach 0</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                          <span>WAV, MP3 &amp; FLAC client-side export</span>
                        </li>
                      </ul>
                    </div>

                    <Link
                      to={user ? '/app' : `/signup?pack=${pkg.id}`}
                      className={[
                        'voicey-pressable voicey-focus-ring w-full h-10 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center',
                        pkg.popular ? 'voicey-btn-accent' : 'voicey-btn-tonal',
                      ].join(' ')}
                    >
                      {user ? 'Open Studio' : `Buy ${pkg.name}`}
                    </Link>
                  </m.article>
                );
              })}
            </div>
          )}

          <p className="text-[12.5px] text-(--color-text-3) flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Checkout via {PAYMENT_GATEWAY_CATALOG.map((g) => g.name).join(' · ')}.</span>
            <span>
              Verify your email for{' '}
              <strong className="font-mono-tabular text-(--color-text-2)">
                {DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits
              </strong>
              .
            </span>
          </p>
        </section>

        {/* 8b. Frequently Asked Questions (AEO) */}
        <section id="faq" aria-label="Frequently Asked Questions" className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-[22px] sm:text-[26px] leading-[1.1] tracking-[-0.03em] font-bold text-(--color-text)">
              Questions, answered plainly.
            </h2>
            <p className="text-[13px] text-(--color-text-2)">
              Everything about voice cloning, pricing, languages, and offline use.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-start">
            {LANDING_FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              const panelId = `landing-faq-panel-${idx}`;
              return (
                <article
                  key={faq.question}
                  className="rounded-[18px] bg-(--color-card) border border-(--color-hairline) overflow-hidden"
                >
                  <h3 className="m-0">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer voicey-focus-ring"
                    >
                      <span className="text-[13.5px] font-semibold text-(--color-text)">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-(--color-text-3) transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-(--color-system-blue)' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>
                  <div
                    id={panelId}
                    hidden={!isOpen}
                    className="px-4 pb-4 text-[12.5px] leading-[1.55] text-(--color-text-2)"
                  >
                    {faq.answer}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 9. Closing CTA */}
        <section
          aria-label="Get Started"
          className="relative overflow-hidden rounded-[24px] bg-(--color-card) border border-(--color-hairline) px-4 py-12 sm:py-16 text-center flex flex-col items-center gap-3"
        >
          <div className="voicey-cta-orbit">
            <OrbitField variant="cta" idPrefix="voicey-cta" />
          </div>
          <div className="relative z-10 flex flex-col items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-(--color-system-blue)">
              Ready in seconds
            </span>
            <h2 className="text-[28px] sm:text-[32px] leading-[1.08] tracking-[-0.03em] font-bold text-(--color-text)">
              Make your first one.
            </h2>
            <p className="text-[13px] text-(--color-text-2) max-w-[40ch]">
              Start with {DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free verified credits and export your first studio clip right away.
            </p>
            <div className="pt-2">
              <Link
                to={user ? '/app' : '/signup'}
                className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full h-11 px-7 text-[13px] font-semibold inline-flex items-center gap-2"
              >
                <span>{user ? 'Open Cloud Studio' : 'Create free account'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 10. Multi-column Footer */}
        <footer className="pt-10 border-t border-(--color-hairline) grid grid-cols-1 md:grid-cols-[minmax(220px,1fr)_2.4fr] gap-10">
          <div className="space-y-4">
            <BrandLogo variant="wordmark" size="sm" />
            <p className="text-[20px] sm:text-[22px] leading-[1.15] tracking-[-0.025em] font-bold text-(--color-text) max-w-[16ch]">
              Studio speech, directed in seconds.
            </p>
            <Link
              to={user ? '/app' : '/signup'}
              className="voicey-btn-accent voicey-pressable voicey-focus-ring rounded-full h-9 px-4 text-[12px] font-semibold inline-flex items-center gap-1.5"
            >
              <span>{user ? 'Open Studio' : 'Get started'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-7">
            <div className="space-y-2.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-(--color-text-3)">
                Studio
              </h4>
              <ul className="space-y-2 text-[12.5px] text-(--color-text-2)">
                <li>
                  <a href="#features" className="hover:text-(--color-text) transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#reel" className="hover:text-(--color-text) transition-colors">
                    Showcase
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-(--color-text) transition-colors">
                    Credit Pricing
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-(--color-text) transition-colors">
                    FAQ
                  </a>
                </li>
                <li>
                  <a href="#steps" className="hover:text-(--color-text) transition-colors">
                    How it works
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-(--color-text-3)">
                Voices
              </h4>
              <ul className="space-y-2 text-[12.5px] text-(--color-text-2)">
                <li>
                  <a href="#voices" className="hover:text-(--color-text) transition-colors">
                    Preset Roster
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleUseVoice('Serena')}
                    className="hover:text-(--color-text) transition-colors cursor-pointer"
                  >
                    Serena
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleUseVoice('Ryan')}
                    className="hover:text-(--color-text) transition-colors cursor-pointer"
                  >
                    Ryan
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleUseVoice('Ono_anna')}
                    className="hover:text-(--color-text) transition-colors cursor-pointer"
                  >
                    Ono Anna
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-(--color-text-3)">
                Account
              </h4>
              <ul className="space-y-2 text-[12.5px] text-(--color-text-2)">
                <li>
                  <Link to="/login" className="hover:text-(--color-text) transition-colors">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link to="/signup" className="hover:text-(--color-text) transition-colors">
                    Create account
                  </Link>
                </li>
                <li>
                  <a href="#desktop" className="hover:text-(--color-text) transition-colors">
                    Desktop App
                  </a>
                </li>
                <li>
                  <a
                    href="mailto:support@heyvoicey.com"
                    className="hover:text-(--color-text) transition-colors"
                  >
                    Support
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-(--color-text-3)">
                Legal
              </h4>
              <ul className="space-y-2 text-[12.5px] text-(--color-text-2)">
                <li>
                  <Link to="/terms" className="hover:text-(--color-text) transition-colors">
                    Terms
                  </Link>
                </li>
                <li>
                  <Link to="/privacy" className="hover:text-(--color-text) transition-colors">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link to="/refunds" className="hover:text-(--color-text) transition-colors">
                    Refund Policy
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
};
