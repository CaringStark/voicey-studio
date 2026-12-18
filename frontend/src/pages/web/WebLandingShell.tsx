import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Download, Mic, Pause, Play, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import {
  CREDIT_PACKAGES,
  DEFAULT_VERIFIED_SIGNUP_BONUS,
  SUPPORTED_LANGUAGES,
  formatPackPrice,
} from '../../../../shared';
import { BrandLogo } from '../../components/common/BrandLogo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { HeroFilmStage } from '../../components/web/HeroFilmStage';
import { DESKTOP_DOWNLOAD_URL } from '../../config/runtime';
import { useSingleAudioPreview } from '../../hooks/useSingleAudioPreview';
import { useAuthStore } from '../../stores/useAuthStore';

interface ShowcaseSample {
  id: 'narrator' | 'clone' | 'design';
  label: string;
  quote: string;
  durationSec: number;
  meta: string;
  audioSrc: string;
}

const SHOWCASE_SAMPLES: ShowcaseSample[] = [
  {
    id: 'narrator',
    label: 'Preset · Narrator',
    quote: '“Warm studio narration with calm, unhurried pacing across every sentence.”',
    durationSec: 6,
    meta: '24 kHz Neural · Preset Voice (Serena)',
    audioSrc: '/samples/presets/Serena.wav',
  },
  {
    id: 'clone',
    label: 'Voice Clone',
    quote: '“Cloned from a short studio clip—preserving breath, cadence, and timbre.”',
    durationSec: 5,
    meta: 'Whisper Aligned · Reference Clone',
    audioSrc: '/samples/hero-clone.wav',
  },
  {
    id: 'design',
    label: 'Voice Design',
    quote: '“Designed from prompt: crisp late-night documentary host, understated warmth.”',
    durationSec: 5,
    meta: 'Prompt-to-Voice · Emotion Cues',
    audioSrc: '/samples/hero-design.wav',
  },
];

const WAVE_HEIGHTS = [12, 20, 28, 16, 24, 14, 28, 20, 16, 24, 12, 20, 26, 16, 22, 12, 20, 16, 10, 16];

function formatMmSs(totalSec: number): string {
  const safe = Number.isFinite(totalSec) && totalSec > 0 ? Math.floor(totalSec) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const WebLandingShell: React.FC = () => {
  const { user } = useAuthStore();
  const [selectedSampleIdx, setSelectedSampleIdx] = useState(0);
  const [currency, setCurrency] = useState<'NGN' | 'USD'>('NGN');
  const [sampleMissing, setSampleMissing] = useState(false);

  const { playingId, currentTime, duration, toggle, stop } = useSingleAudioPreview();

  const activeSample = SHOWCASE_SAMPLES[selectedSampleIdx] || SHOWCASE_SAMPLES[0]!;
  const isPlaying = playingId === activeSample.id;
  const effectiveDuration =
    playingId === activeSample.id && duration > 0 ? duration : activeSample.durationSec;
  const elapsedSec = playingId === activeSample.id ? currentTime : 0;

  const selectSample = (index: number) => {
    stop();
    setSampleMissing(false);
    setSelectedSampleIdx(index);
  };

  return (
    <div className="min-h-screen voicey-atmosphere text-(--color-text) antialiased pt-4 sm:pt-5">
      {/* 1. Floating Liquid Glass Navbar */}
      <header className="sticky top-4 z-40 max-w-300 mx-auto px-4 sm:px-6">
        <nav
          aria-label="Primary Navigation"
          className="voicey-glass-nav rounded-full px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3"
        >
          <Link to="/" aria-label="Voicey Home" className="flex items-center shrink-0">
            <BrandLogo variant="wordmark" size="sm" />
          </Link>

          <div className="hidden md:flex items-center gap-6 text-[13px] font-medium text-(--color-text-secondary)">
            <a href="#features" className="hover:text-(--color-text) transition-colors">
              Features
            </a>
            <a href="#pricing" className="hover:text-(--color-text) transition-colors">
              Pricing
            </a>
            <a href="#desktop" className="hover:text-(--color-text) transition-colors">
              Desktop App
            </a>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <ThemeToggle compact />

            {user ? (
              <>
                <span className="hidden sm:inline-flex voicey-glass-pill rounded-full px-3 py-1.5 text-xs font-mono-tabular text-(--color-text)">
                  {user.character_balance.toLocaleString()} credits
                </span>
                <Link
                  to="/app"
                  className="rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-4 py-2 text-[13px] font-medium inline-flex items-center gap-1.5 transition-all active:scale-[0.98]"
                >
                  <span>Open Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex px-3 py-1.5 text-[13px] font-medium text-(--color-text-secondary) hover:text-(--color-text) transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-4 py-2 text-[13px] font-medium inline-flex items-center gap-1.5 transition-all active:scale-[0.98]"
                >
                  <span>Sign Up</span>
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* 2. Scroll-Scrubbed Cinema Hero Stage (auto-activates when /hero-frames/manifest.json exists) */}
      <HeroFilmStage
        renderHeadline={(filmActive) => (
          <div
            className={[
              'flex flex-col gap-5 w-full',
              filmActive ? 'items-start text-left' : 'items-center text-center',
            ].join(' ')}
          >
            <div className={`flex flex-col gap-4 max-w-195 relative z-10 ${filmActive ? 'items-start' : 'items-center'}`}>
              <m.h1
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.48, ease: [0.23, 1, 0.32, 1] }}
                className="text-[36px] sm:text-[56px] leading-[1.08] tracking-[-0.03em] font-semibold text-(--color-text) text-balance"
              >
                Your voice, effortlessly directed.
              </m.h1>
              <m.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.46, delay: 0.06, ease: [0.23, 1, 0.32, 1] }}
                className="text-[16px] sm:text-[17px] leading-[1.55] text-(--color-text-secondary) max-w-155 text-pretty"
              >
                Clone any authorized voice from a short reference clip, steer emotion with natural language, and synthesize studio speech across {SUPPORTED_LANGUAGES.length} languages.
              </m.p>
            </div>

            <m.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.12, ease: [0.23, 1, 0.32, 1] }}
              className={`flex flex-wrap items-center gap-3 relative z-10 ${
                filmActive ? 'justify-start' : 'justify-center'
              }`}
            >
              <Link
                to={user ? '/app' : '/signup'}
                className="rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-6 py-3 text-[13px] font-medium inline-flex items-center gap-2 shadow-sm transition-all active:scale-[0.98]"
              >
                <span>{user ? 'Open Cloud Studio' : 'Try Cloud Studio Free'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <a
                href="#desktop"
                className={[
                  'rounded-full px-6 py-3 text-[13px] font-medium inline-flex items-center gap-2 transition-all active:scale-[0.98]',
                  filmActive
                    ? 'bg-white/10 hover:bg-white/16 border border-white/18 backdrop-blur-md text-white'
                    : 'voicey-glass-pill text-(--color-text) hover:opacity-90',
                ].join(' ')}
              >
                <Download className="w-4 h-4 opacity-75" />
                <span>Desktop App</span>
              </a>
            </m.div>
          </div>
        )}
        midBeatSlot={
          <div className="rounded-2xl bg-[#0E121D]/76 backdrop-blur-2xl border border-white/16 px-4 py-3.5 shadow-[0_20px_60px_rgba(0,0,0,0.45)] flex flex-col gap-1.5 text-left">
            <span className="text-[11px] uppercase tracking-[0.18em] text-[#78B6FF] font-semibold">
              Acoustic Studio Architecture
            </span>
            <p className="text-[14px] leading-snug text-white/90 font-medium">
              3-second voice cloning, Whisper auto-transcription, and natural emotion direction on Cloud or local CUDA.
            </p>
          </div>
        }
        renderShowcase={(filmActive) => (
          <div
            className={[
              'w-full rounded-3xl p-5 sm:p-6 flex flex-col gap-4 text-left',
              filmActive
                ? 'bg-[#0E121D]/80 backdrop-blur-2xl border border-white/16 shadow-[0_24px_80px_rgba(0,0,0,0.58)]'
                : 'voicey-glass-card',
            ].join(' ')}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Synthesis Showcase Modes">
                {SHOWCASE_SAMPLES.map((sample, idx) => {
                  const selected = idx === selectedSampleIdx;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => selectSample(idx)}
                      className={[
                        'rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all cursor-pointer',
                        selected
                          ? 'bg-(--color-primary) text-white shadow-sm'
                          : filmActive
                            ? 'bg-white/10 text-white/75 hover:text-white border border-white/12'
                            : 'voicey-glass-pill text-(--color-text-secondary) hover:text-(--color-text)',
                      ].join(' ')}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-(--color-success)" aria-hidden="true" />
                <span className="font-mono-tabular text-xs text-(--color-text-secondary)">
                  {activeSample.meta}
                </span>
              </div>
            </div>

            <p className="text-[15px] leading-relaxed text-(--color-text)">
              {activeSample.quote}
            </p>

            <div className="pt-3 border-t border-(--color-border)/50 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  setSampleMissing(false);
                  toggle(activeSample.id, activeSample.audioSrc, () => setSampleMissing(true));
                }}
                aria-label={isPlaying ? 'Pause showcase audio' : 'Play showcase audio'}
                className="w-9 h-9 rounded-full bg-(--color-system-blue) text-white flex items-center justify-center hover:brightness-110 active:scale-95 transition-all shrink-0 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>

              <div className="flex-1 flex items-center justify-between gap-1 h-7 px-1" aria-hidden="true">
                {WAVE_HEIGHTS.map((heightPx, idx) => {
                  const threshold = (idx / WAVE_HEIGHTS.length) * effectiveDuration;
                  const played = isPlaying ? elapsedSec >= threshold : idx < 10;
                  return (
                    <span
                      key={idx}
                      className={[
                        'w-1 rounded-full transition-colors duration-200',
                        played ? 'bg-(--color-system-blue)' : 'bg-(--color-border)',
                        isPlaying ? 'wave-bar-anim' : '',
                      ].join(' ')}
                      style={{
                        height: `${heightPx}px`,
                        animationDelay: `${(idx % 6) * 110}ms`,
                      }}
                    />
                  );
                })}
              </div>

              <span className="font-mono-tabular text-xs text-(--color-text-secondary) shrink-0">
                {formatMmSs(elapsedSec)} / {formatMmSs(effectiveDuration)}
              </span>
            </div>
            {sampleMissing && (
              <p className="text-[11px] text-(--color-text-tertiary)">
                Sample audio clip not loaded yet in public/samples/.
              </p>
            )}
          </div>
        )}
      />

      <div className="max-w-300 mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-6 flex flex-col gap-16 sm:gap-20">

        {/* 3. 3-Card Bento Showcase */}
        <section id="features" aria-label="Studio Capabilities" className="flex flex-col gap-6">
          <div className="flex flex-col gap-1.5 text-center max-w-140 mx-auto">
            <h2 className="text-[28px] leading-[1.2] tracking-tight font-semibold text-(--color-text)">
              Built like pro audio software.
            </h2>
            <p className="text-[14px] text-(--color-text-secondary)">
              Every workflow from clean reference capture to studio master export.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            <m.article
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
              className="voicey-glass-card voicey-hover-lift rounded-3xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="flex flex-col gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-center justify-center text-(--color-system-blue)">
                  <Mic className="w-4 h-4" />
                </div>
                <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-(--color-text)">
                  Voice Cloning + Whisper Auto-Transcribe
                </h3>
                <p className="text-[14px] leading-relaxed text-(--color-text-secondary)">
                  Upload a 3–30 second reference clip to private cloud storage and extract an accurate transcript automatically.
                </p>
              </div>
              <div className="rounded-xl bg-(--color-surface-muted)/60 border border-(--color-border)/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="font-mono-tabular text-xs text-(--color-text)">reference_08s.wav</span>
                <span className="text-[11px] font-medium text-(--color-system-blue)">Transcribed</span>
              </div>
            </m.article>

            <m.article
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.42, delay: 0.07, ease: [0.23, 1, 0.32, 1] }}
              className="voicey-glass-card voicey-hover-lift rounded-3xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="flex flex-col gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-center justify-center text-(--color-system-blue)">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-(--color-text)">
                  Custom Presets &amp; Voice Design
                </h3>
                <p className="text-[14px] leading-relaxed text-(--color-text-secondary)">
                  Generate original synthetic speakers from plain-English prompts or shape tone and emotion per take.
                </p>
              </div>
              <div className="rounded-xl bg-(--color-surface-muted)/60 border border-(--color-border)/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-(--color-text)">“Warm, calm pacing”</span>
                <span className="font-mono-tabular text-xs text-(--color-text-secondary)">
                  {SUPPORTED_LANGUAGES.length} langs
                </span>
              </div>
            </m.article>

            <m.article
              id="desktop"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.42, delay: 0.12, ease: [0.23, 1, 0.32, 1] }}
              className="voicey-glass-card voicey-hover-lift rounded-3xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="flex flex-col gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-(--color-primary-soft) border border-(--color-system-blue)/30 flex items-center justify-center text-(--color-system-blue)">
                  <Download className="w-4 h-4" />
                </div>
                <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-(--color-text)">
                  Studio Audio Export &amp; Local Parity
                </h3>
                <p className="text-[14px] leading-relaxed text-(--color-text-secondary)">
                  Export WAV, MP3, or FLAC right in your browser, or run Voicey Desktop completely offline on compatible GPU PCs.
                </p>
              </div>
              <div className="space-y-2.5">
                <div className="rounded-xl bg-(--color-surface-muted)/60 border border-(--color-border)/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs text-(--color-text)">WAV · MP3 · FLAC</span>
                  <span className="text-[11px] font-medium text-(--color-text-secondary)">
                    Cloud + Local GPU
                  </span>
                </div>
                {DESKTOP_DOWNLOAD_URL ? (
                  <a
                    href={DESKTOP_DOWNLOAD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full rounded-full bg-(--color-primary) hover:bg-(--color-primary-hover) text-white px-4 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Windows (.exe / .msi)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <div className="w-full rounded-full voicey-glass-pill px-4 py-2 text-xs font-medium text-(--color-text-secondary) inline-flex items-center justify-center gap-1.5">
                    <Download className="w-3.5 h-3.5 text-(--color-system-blue)" />
                    <span>Windows Installer (.exe / .msi) · Coming Soon</span>
                  </div>
                )}
              </div>
            </m.article>
          </div>
        </section>

        {/* 4. Prepaid Credit Pack Pricing (Real packages from shared/packages.ts) */}
        <section id="pricing" aria-label="Prepaid Credit Pack Pricing" className="flex flex-col gap-6">
          <div className="flex flex-col items-center gap-3 text-center max-w-150 mx-auto">
            <h2 className="text-[28px] leading-[1.2] tracking-tight font-semibold text-(--color-text)">
              Prepaid Credit Packs. No Monthly Trap.
            </h2>
            <p className="text-[14px] text-(--color-text-secondary)">
              Pay once for exact credit capacity (1 credit = 1 character). Credits never expire and failed jobs are refunded automatically.
            </p>

            {/* NGN / USD Switcher */}
            <div
              role="group"
              aria-label="Pricing Currency"
              className="voicey-glass-pill rounded-full p-1 inline-flex items-center gap-1 mt-1"
            >
              {(['NGN', 'USD'] as const).map((cur) => {
                const active = currency === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setCurrency(cur)}
                    className={[
                      'relative rounded-full px-3.5 py-1 text-xs font-medium font-mono-tabular transition-colors cursor-pointer',
                      active
                        ? 'text-(--color-text)'
                        : 'text-(--color-text-secondary) hover:text-(--color-text)',
                    ].join(' ')}
                  >
                    {active && (
                      <m.span
                        layoutId="landing-currency-pill"
                        transition={{ type: 'spring', bounce: 0, duration: 0.22 }}
                        className="absolute inset-0 rounded-full voicey-segment-active"
                      />
                    )}
                    <span className="relative z-10">{cur === 'NGN' ? 'NGN (₦)' : 'USD ($)'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {CREDIT_PACKAGES.map((pkg, idx) => {
              const primaryPrice = formatPackPrice(pkg, currency);
              const altCurrency = currency === 'NGN' ? 'USD' : 'NGN';
              const secondaryPrice = formatPackPrice(pkg, altCurrency);

              return (
                <m.article
                  key={pkg.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.42,
                    delay: pkg.popular ? 0.04 : idx * 0.06,
                    ease: [0.23, 1, 0.32, 1],
                  }}
                  className={[
                    'voicey-hover-lift rounded-3xl p-6 flex flex-col justify-between gap-6',
                    pkg.popular ? 'voicey-glass-featured' : 'voicey-glass-card',
                  ].join(' ')}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-semibold text-(--color-text)">{pkg.name}</span>
                      {pkg.popular ? (
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-(--color-system-blue)/20 border border-(--color-system-blue)/35 text-(--color-system-blue)">
                          Most Popular
                        </span>
                      ) : (
                        <span className="font-mono-tabular text-xs text-(--color-text-secondary)">
                          {pkg.characters.toLocaleString()} credits
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2.5 overflow-hidden">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <m.span
                          key={`${pkg.id}-${currency}`}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                          className="text-[28px] font-semibold tracking-tight font-mono-tabular text-(--color-text)"
                        >
                          {primaryPrice}
                        </m.span>
                      </AnimatePresence>
                      <span className="text-xs font-mono-tabular text-(--color-text-secondary)">
                        / {secondaryPrice} · one-time
                      </span>
                    </div>

                    <p className="text-[13px] text-(--color-text-secondary)">{pkg.tagline}</p>

                    <ul className="flex flex-col gap-2 text-[13px] text-(--color-text-secondary)">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                        <span>{pkg.characters.toLocaleString()} credits (~{pkg.estimatedMinutes} min studio audio)</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-(--color-system-blue) shrink-0" />
                        <span>Voice Clone, Presets &amp; Voice Design</span>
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
                      'w-full py-2.5 rounded-full text-center text-[13px] font-medium transition-all active:scale-[0.98]',
                      pkg.popular
                        ? 'bg-(--color-primary) hover:bg-(--color-primary-hover) text-white shadow-sm'
                        : 'voicey-glass-pill text-(--color-text) hover:opacity-90',
                    ].join(' ')}
                  >
                    {user ? 'Open Studio' : `Start with ${pkg.name}`}
                  </Link>
                </m.article>
              );
            })}
          </div>

          <p className="text-[14px] text-(--color-text-secondary) text-center">
            Verify your email to unlock{' '}
            <span className="font-mono-tabular font-semibold text-(--color-text)">
              {DEFAULT_VERIFIED_SIGNUP_BONUS.toLocaleString()} free starter credits
            </span>
            .
          </p>
        </section>

        {/* 5. Minimal Clean Footer */}
        <footer className="pt-6 border-t border-(--color-border)/50 flex flex-wrap items-center justify-between gap-4 text-[13px] text-(--color-text-secondary)">
          <span className="inline-flex items-center gap-2.5">
            <BrandLogo variant="wordmark" size="xs" />
            <span className="text-(--color-text-tertiary)" aria-hidden="true">·</span>
            <span>Cloud Studio</span>
          </span>

          <div className="flex flex-wrap items-center gap-6">
            <Link to="/terms" className="hover:text-(--color-text) transition-colors">
              Terms
            </Link>
            <Link to="/privacy" className="hover:text-(--color-text) transition-colors">
              Privacy
            </Link>
            <Link to="/refunds" className="hover:text-(--color-text) transition-colors">
              Refund Policy
            </Link>
            <a
              href="mailto:support@caryvn.com"
              className="hover:text-(--color-text) transition-colors"
            >
              Support
            </a>
            {user ? (
              <Link to="/app" className="font-medium text-(--color-system-blue) hover:underline">
                Open Studio
              </Link>
            ) : (
              <Link to="/signup" className="font-medium text-(--color-system-blue) hover:underline">
                Sign In / Sign Up
              </Link>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
