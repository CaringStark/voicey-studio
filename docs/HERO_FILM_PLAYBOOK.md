# Voicey Hero Film Playbook

This guide explains how to rebuild the scroll-scrubbed film rendered by `HeroFilmStage.tsx` on the landing page (`/`).

The hero uses one poster image as the first paint, then draws only a small window of nearby WebP frames around the current scroll position. The full 96-frame film is never fetched up front. Desktop and tall-phone crops are prepared as separate sets.

With `prefers-reduced-motion: reduce` (or when the bundled manifest reports fewer than two frames), the hero uses the complete, themed calm stage — headline, still, showcase, and booth copy — and only loads the calm still.

---

## Step 1: Generate the source clip

Use one continuous 5-second, 16:9 shot with dark negative space on the left for the headline. The current sequence was built from a 96-frame, 24 fps clip: the ram-headed performer walks from the corridor into the booth, turns, and ends at the microphone.

---

## Step 2: Extract 16:9 master frames

Install FFmpeg, then from the repo root run:

```powershell
node .\scripts\extract-hero-frames.mjs "C:\path\to\your-hero.mp4"
```

Optional flags: `--width 1280 --max-frames 96 --quality 80`. This clears stale masters and writes:

- `frontend/hero-source/frames/frame_0001.webp` … `frame_0096.webp`

Masters stay outside `public/` so they are not shipped alongside the optimized runtime sets.

---

## Step 3: Prepare responsive runtime assets

With Python and Pillow installed, run from the repo root:

```powershell
python .\scripts\prepare-hero-frames.py
```

This writes:

- `frontend/public/hero-frames/desktop/frame_0001.webp` … `frame_0096.webp` — 1600×900, lightly sharpened
- `frontend/public/hero-frames/mobile/frame_0001.webp` … `frame_0096.webp` — 624×1352, 9:19.5 crop for tall phones
- `frontend/public/hero-frames/poster.webp` and `poster-mobile.webp` — initial paint / LCP frame
- `frontend/public/hero-frames/calm.webp` and `calm-mobile.webp` — reduced-motion still (frame 81 by default)
- `frontend/public/hero-frames/manifest.json` — tooling/reference copy
- `frontend/src/data/hero-film-manifest.json` — the manifest bundled by the app

Useful flags: `--desktop-width 1600 --mobile-width 624 --desktop-quality 82 --mobile-quality 78 --calm-frame 81`.

---

## Runtime loading model

- `frontend/index.html` preloads the matching desktop or mobile poster.
- `HeroFilmStage.tsx` renders that poster as a real `<img>`; the canvas fades in after the first nearby frame is drawn.
- The loader requests the current frame neighbourhood (and refetches a new window when the visitor scrolls or jumps to a chapter), with a small concurrency cap and no eager full-sequence download.
- Resize recalculates scroll progress, beat opacity, and the canvas backing store immediately.
- The timeline lives in `frontend/src/components/web/heroFilm.ts`; run `npm run test:hero` from `frontend/` to verify beat handoffs, quiet gaps, chapter targets, frame URLs, and asset existence.
- `prefers-reduced-motion: reduce` renders the complete still layout with `calm.webp`; the film is never loaded.

The bundled manifest is authoritative at runtime. If frame count, pattern, or dimensions change, rerun `scripts/prepare-hero-frames.py`; both manifest copies update together.
