# Voicey — Hybrid Neural Audio Studio (Web SaaS + Windows Desktop)

**Voicey** is a studio-grade neural text-to-speech and voice-cloning platform featuring a **120fps scroll-scrubbed WebP film hero**, **Apple Liquid Glass Frost & Obsidian dual theming**, **Web Audio decoded waveform scrubbing**, and a **Tauri v2 + Rust Windows Desktop application** capable of running against Voicey Cloud Studio **or** seamlessly switching to an offline local PyTorch CUDA daemon.

> **Repository Scope Note:** This public portfolio repository mirrors the complete **`frontend/`** web/desktop application, **`shared/`** TypeScript domain contracts, and official **Windows `.exe` / `.msi` GitHub Releases**. To protect live payment webhook validation, rate-limiting internals, D1 schemas, and admin moderation controls, the production Cloudflare Workers backend (`workers/api/`) and optional local CUDA inference daemon (`server-ml/`) are maintained in private repositories.

---

## Highlights & Engineering Architecture

```
+-------------------------------------------------------------------------+
|                       Unified React 19 + Motion UI                      |
|  - HeroFilmStage: 120fps damped scroll-scrubbed WebP canvas + offscreen |
|    IntersectionObserver pause + reduced-motion fallback                  |
|  - TransportPlayerDock: Web Audio API decoded peaks + 1:1 pointer scrub |
|  - Gesture UI: 1:1 velocity bottom-sheet modals + PresetSwipeDeck fling |
|  - Browser Export: Client-side WAV / MP3 / FLAC & speed transcoding     |
+------------------------------------+------------------------------------+
                                     |
          +--------------------------+--------------------------+
          | Web / PWA (`vitest`, Vite)                          | Tauri v2 Windows Desktop (`src-tauri/`)
          v                                                     v
Cloudflare Workers Static Assets                     Native Rust Shell (`db.rs`, `supervisor.rs`):
- Cross-origin JWT + HttpOnly cookies                - AppData-safe SQLite local library/history
- D1 ledger + R2 presigned audio storage             - Token-body refresh auth (cookie-free CORS)
- Prepaid credit top-up & promo codes                - Hybrid Workspace Toggle: Cloud <-> Local GPU
```

### Key Code Areas to Inspect

- **120fps Scroll Film Stage:** `frontend/src/components/web/HeroFilmStage.tsx`
  - Fetches pre-extracted WebP sequences (`/hero-frames/manifest.json`), prioritizes coarse-to-fine frame loading (`12 -> 6 -> 3 -> 1`), caches geometry outside `requestAnimationFrame`, skips identical redraws, and freezes `rAF` offscreen via `IntersectionObserver`.
- **Web Audio Decoded Waveform & Transport:** `frontend/src/components/audio/TransportPlayerDock.tsx`
  - Decodes real audio buffers in-browser (`waveformPeaks.ts`) for frame-accurate amplitude bars and drag-scrubbing.
- **Hybrid Desktop Rust Shell:** `frontend/src-tauri/src/`
  - `db.rs`: Safely resolves local dev `app-data/` vs per-user Tauri `app_data_dir()` SQLite storage.
  - `supervisor.rs`: Safely detects local Python `server-ml` runtimes (`get_local_engine_status`, `start_local_engine`) without blind spawns on consumer PCs, and cleanly terminates child CUDA processes on app exit.
- **Zero-Circular Runtime & Auth Bridge:** `frontend/src/config/runtime.ts`, `frontend/src/stores/useRuntimeStore.ts`, `frontend/src/services/api.ts`
  - Separates Tauri native shell awareness from live `cloud` vs `local` compute routing, enabling instant workspace switching inside the Windows desktop app.

---

## Running Frontend Checks Locally

Because the private Workers API is excluded from this showcase repository, run frontend lint, web builds, or desktop UI checks directly from `frontend/`:

```bash
cd frontend
npm ci
npm run lint
npm run build:web
npm run build:desktop
```

## Windows Desktop Installer (`.exe` / `.msi`)

Prebuilt signed/unsigned NSIS `.exe` and WiX `.msi` installers are published on the **Releases** page of this repository. Consumers can install on any Windows PC without Python or an NVIDIA GPU and sign straight into Cloud Studio — or toggle to **Local GPU (`127.0.0.1:8000`)** inside Settings.
