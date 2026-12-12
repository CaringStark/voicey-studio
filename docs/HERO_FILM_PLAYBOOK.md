# Voicey Hero Cinema Film Playbook (Path A)

This guide explains how to generate and wire the **120fps scroll-scrubbed hero film** rendered by `HeroFilmStage.tsx` (`/`).

Wait note: If `frontend/public/hero-frames/manifest.json` is not present yet, Voicey automatically displays the clean single-screen architectural studio stage with zero broken assets. The full `280svh` pinned scroll-scrubbed experience activates automatically the moment you extract frames into `frontend/public/hero-frames/`.

---

## Step 1: Choose How to Generate Your 5-Second Clip

### Option V1 — Image-to-Video (Highest Character Consistency)
Best if you want the sculpted brushed-titanium Ram artist to look sharp in frame 1 AND end perfectly framed beside the microphone by frame 120:
1. Upload a **Start Frame** (`hero-keyframe-start-corridor.png`) and **End Frame** (`hero-keyframe-end-booth.png`) into **Kling 1.6 / 2.0**, **Higgsfield**, or **Runway Gen-4**.
2. Set duration to **5 seconds**, **16:9 landscape**, single continuous take (no cuts).
3. Use this motion prompt:

> Smooth continuous Steadicam dolly shot tracking the sculpted brushed-titanium Ram studio artist walking swiftly forward through the dark obsidian glass corridor directly into the illuminated acoustic vocal booth, stepping smoothly up to the suspended studio condenser microphone. Subtle #0A84FF sapphire indicator reflections move across the smoked glass panels. Apple hardware keynote product film cinematography, steady 24fps, zero camera shake, zero morphing artifacts, no cuts, no text.

---

### Option V2 — Text-to-Video (Direct Generation in Higgsfield / Veo / Runway / Kling)
Use a single uninterrupted **5s 16:9** shot with negative space on the left for headlines:

> Cinematic Apple product-launch film, 16:9 widescreen, 24fps. Continuous smooth Steadicam tracking shot following a sleek minimalist sculpted brushed-titanium and pearl-white humanoid ram audio engineer (smooth curved sculpted silver horns, matte charcoal minimalist tech coat) speed-walking purposefully down a deep obsidian (#090A0F) architectural smoked-glass corridor, carrying a brushed titanium studio condenser microphone with a subtle glowing electric sapphire (#0A84FF) indicator ring. In one fluid unbroken motion the character opens into a dimly lit dark acoustic vocal booth, sets the mic smoothly onto a suspended studio shockmount, and faces slightly off-center right toward camera as the sapphire ring pulses softly. Wide clean dark negative space on the left third for typography, subtle architectural rim lighting, micro-contrast on metallic aluminum and smoked glass, zero neon clutter, zero text, no scene cuts.

**Recommended camera settings:**
- Aspect Ratio: **16:9**
- Duration: **5s** (at 24fps = 120 crisp frames)
- Motion Intensity / Camera Control: **Medium-Smooth Dolly Forward + Subtle Pan Right**
- Keep perimeter dark (`#090A0F` obsidian tones) so the hero dissolves seamlessly into Voicey's Frost & Obsidian canvas.

---

## Step 2: Extract 120fps WebP Frames

Install FFmpeg once if needed (`winget install Gyan.FFmpeg`), then run from repo root:

```powershell
node .\scripts\extract-hero-frames.mjs "C:\path\to\your-downloaded-hero.mp4"
```

Optional size/quality flags (recommended budget: **3 MB – 6 MB total** for instant edge preloading):

```powershell
node .\scripts\extract-hero-frames.mjs "C:\path\to\your-downloaded-hero.mp4" --width 1280 --max-frames 120 --quality 80
```

This clears stale frames and writes:
- `frontend/public/hero-frames/frame_0001.webp` … `frame_0120.webp`
- `frontend/public/hero-frames/manifest.json`

---

## Step 3: Delivery Options

- **Option S1 — Cloudflare Workers Static Assets (Default, Zero Extra Infra):**
  Keep total `frontend/public/hero-frames/` size under **~6 MB** (each frame is typically `25–45 KB`, well beneath Cloudflare's `25 MiB` per-file ceiling).
- **Option S2 — Dedicated R2 Public Bucket (If upgrading to 4K / 180+ frames):**
  Upload `hero-frames/` to an R2 public custom path and update `buildFrameUrl()` + `fetch('/hero-frames/manifest.json')` in `frontend/src/components/web/HeroFilmStage.tsx` to point to that CDN origin.
