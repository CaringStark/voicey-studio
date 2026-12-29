import React from 'react';
import { CUSTOM_PRESET_SPEAKERS } from '../../../../shared';

interface WallTileSpec {
  id: string;
  title: string;
  tag: string;
  subtitle: string;
  gradient: string;
  bars: readonly number[];
  featured?: boolean;
}

const TILE_GRADIENTS = [
  'linear-gradient(155deg, #0D2D57 0%, #0A52A8 55%, #071933 100%)',
  'linear-gradient(155deg, #161C2E 0%, #24385E 55%, #0E1320 100%)',
  'linear-gradient(155deg, #08203A 0%, #0A84FF 62%, #0B2A52 100%)',
  'linear-gradient(155deg, #1D2233 0%, #2E3F61 52%, #111521 100%)',
  'linear-gradient(155deg, #0A3059 0%, #1C6ED6 54%, #09182D 100%)',
  'linear-gradient(155deg, #181E2E 0%, #314975 56%, #0D121D 100%)',
] as const;

const BAR_PATTERNS: readonly (readonly number[])[] = [
  [28, 56, 84, 42, 70, 92, 52, 34, 62, 40],
  [44, 78, 38, 90, 62, 46, 80, 54, 30, 58],
  [22, 48, 66, 94, 74, 36, 58, 86, 46, 30],
  [60, 34, 72, 50, 88, 64, 40, 76, 52, 26],
];

const BASE_TILES: readonly WallTileSpec[] = [
  ...CUSTOM_PRESET_SPEAKERS.map((speaker, idx) => ({
    id: speaker.id,
    title: speaker.name,
    tag: speaker.defaultLanguage,
    subtitle: speaker.description,
    gradient: TILE_GRADIENTS[idx % TILE_GRADIENTS.length]!,
    bars: BAR_PATTERNS[idx % BAR_PATTERNS.length]!,
  })),
  {
    id: 'clone-studio',
    title: 'Voice Clone',
    tag: '3s Reference',
    subtitle: 'Whisper-aligned studio cloning',
    gradient: 'linear-gradient(155deg, #003A80 0%, #0A84FF 60%, #061A36 100%)',
    bars: [36, 74, 96, 68, 48, 84, 92, 58, 38, 66],
    featured: true,
  },
  {
    id: 'voice-design',
    title: 'Voice Design',
    tag: 'Prompt',
    subtitle: 'Create speakers from plain text',
    gradient: 'linear-gradient(155deg, #102544 0%, #1F6FE5 55%, #091326 100%)',
    bars: [48, 64, 82, 38, 90, 54, 72, 42, 68, 34],
    featured: true,
  },
  {
    id: 'export-master',
    title: '24 kHz Master',
    tag: 'WAV · FLAC',
    subtitle: 'Instant browser audio export',
    gradient: 'linear-gradient(155deg, #121A2C 0%, #2B4B80 58%, #0A0F1C 100%)',
    bars: [30, 54, 78, 92, 66, 86, 48, 72, 58, 32],
  },
];

const COLUMNS: readonly { tiles: readonly WallTileSpec[]; className: string; wallK: number }[] = [
  {
    tiles: BASE_TILES.filter((_, i) => i % 3 === 0),
    className: 'voicey-wall-drift',
    wallK: 1.15,
  },
  {
    tiles: BASE_TILES.filter((_, i) => i % 3 === 1),
    className: 'voicey-wall-drift-slow',
    wallK: 1.0,
  },
  {
    tiles: BASE_TILES.filter((_, i) => i % 3 === 2),
    className: 'voicey-wall-drift-fast',
    wallK: 1.35,
  },
];

const WallTile: React.FC<{ tile: WallTileSpec }> = ({ tile }) => (
  <figure
    className="relative aspect-[0.8] rounded-[16px] overflow-hidden p-4 flex flex-col justify-between text-white shadow-[0_14px_34px_-16px_rgba(0,0,0,0.55)] border border-white/10"
    style={{ background: tile.gradient }}
  >
    <div
      className="pointer-events-none absolute inset-0 opacity-30"
      style={{
        background:
          'radial-gradient(circle at 80% 12%, rgba(124, 196, 255, 0.55), transparent 55%)',
      }}
    />

    <div className="relative z-10 flex items-center justify-between gap-2">
      <span className="rounded-full bg-white/14 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase text-white/90">
        {tile.tag}
      </span>
      {tile.featured && (
        <span className="w-2 h-2 rounded-full bg-[#7CC4FF] shadow-[0_0_10px_#7CC4FF]" />
      )}
    </div>

    <div className="relative z-10 flex items-end gap-1.5 h-16 my-auto">
      {tile.bars.map((pct, i) => (
        <span
          key={i}
          className="flex-1 rounded-full bg-white/75"
          style={{ height: `${pct}%`, opacity: 0.35 + (pct / 100) * 0.55 }}
        />
      ))}
    </div>

    <figcaption className="relative z-10 space-y-0.5">
      <div className="text-[14px] font-semibold tracking-[-0.015em] leading-tight text-white">
        {tile.title}
      </div>
      <div className="text-[11px] leading-snug text-white/70 line-clamp-2">{tile.subtitle}</div>
    </figcaption>
  </figure>
);

/**
 * Pure-CSS infinite vertical drift wall for the auth split panel. Two repeated tracks per
 * column make the -50% translateY keyframe wrap seamlessly without JS timers.
 */
export const LivingWall: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden select-none pointer-events-none"
      style={{ backgroundColor: 'var(--wall-bg)' }}
    >
      <div
        className="absolute inset-[-12%_-8%] md:inset-[-10%_-4%] grid gap-2.5 scale-[1.08] -rotate-6"
        style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
      >
        {COLUMNS.map((col, colIdx) => (
          <div
            key={colIdx}
            data-repeats="2"
            className={['flex flex-col gap-2.5', col.className].join(' ')}
            style={{ '--wall-k': col.wallK } as React.CSSProperties}
          >
            {[...col.tiles, ...col.tiles].map((tile, idx) => (
              <WallTile key={`${tile.id}-${idx}`} tile={tile} />
            ))}
          </div>
        ))}
      </div>

      {/* Mobile bottom/top fade mask */}
      <div
        className="pointer-events-none absolute inset-[-2px] z-[1] md:hidden"
        style={{
          background:
            'linear-gradient(0deg, var(--color-bg) 16%, var(--wall-overlay-1) 36%, transparent 66%), linear-gradient(180deg, var(--wall-overlay-2), transparent 24%)',
        }}
      />

      {/* Desktop right/bottom/top fade mask */}
      <div
        className="pointer-events-none absolute inset-[-2px] z-[1] hidden md:block"
        style={{
          background:
            'linear-gradient(90deg, transparent 54%, var(--color-bg) 98%), linear-gradient(0deg, var(--wall-overlay-1), transparent 46%), linear-gradient(180deg, var(--wall-overlay-2), transparent 24%)',
        }}
      />
    </div>
  );
};
