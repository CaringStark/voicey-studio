<div align="center">

<a href="https://heyvoicey.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/public/brand/logo-wordmark-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./frontend/public/brand/logo-wordmark-light.png" />
    <img src="./frontend/public/brand/logo-wordmark-light.png" alt="Voicey" width="220" />
  </picture>
</a>

### Hybrid Neural Audio Studio: Web SaaS and Windows Desktop

*Studio-grade text-to-speech, instant voice cloning, and multi-speaker script editing — built with Liquid Glass theming, a 120fps scroll-scrubbed hero, and seamless Cloud ↔ Local GPU switching.*

<br />

<a href="https://heyvoicey.com">
  <img src="https://img.shields.io/badge/Launch_Studio-heyvoicey.com-0A84FF?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Launch Studio" />
</a>
<a href="https://github.com/CaringStark/voicey-studio/releases">
  <img src="https://img.shields.io/badge/Windows_Installer-.exe_%2F_.msi-1D1D1F?style=for-the-badge&logo=windows11&logoColor=white" alt="Download Windows Installer" />
</a>
<a href="https://github.com/CaringStark/voicey-studio/actions/workflows/ci.yml">
  <img src="https://img.shields.io/github/actions/workflow/status/CaringStark/voicey-studio/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI" alt="Frontend CI Status" />
</a>
<a href="https://github.com/CaringStark/voicey-studio/releases/latest">
  <img src="https://img.shields.io/github/v/release/CaringStark/voicey-studio?style=for-the-badge&color=0A84FF&label=Release" alt="Latest Release" />
</a>

<br /><br />

<img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
<img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
<img src="https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
<img src="https://img.shields.io/badge/TipTap-1D1D1F?style=flat-square&logo=tiptap&logoColor=white" alt="TipTap" />
<img src="https://img.shields.io/badge/Tauri_v2-24C8D8?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
<img src="https://img.shields.io/badge/Rust-000000?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
<img src="https://img.shields.io/badge/Cloudflare_Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Workers" />

<br /><br />

<a href="https://heyvoicey.com">
  <img src="./frontend/public/og-card.png" alt="Voicey — Neural Audio Studio" width="760" />
</a>

</div>

<br />

> [!NOTE]
> **Repository Scope:** This public showcase mirrors the complete [`frontend/`](./frontend/) web and desktop application, [`shared/`](./shared/) TypeScript domain contracts, [`HERO_FILM_PLAYBOOK.md`](./docs/HERO_FILM_PLAYBOOK.md), and official **Windows `.exe` / `.msi` GitHub Releases**. To protect live payment webhook validation, rate-limiting internals, database schemas and admin moderation controls, the production Cloudflare Workers API (`workers/api/`) and optional local CUDA inference daemon (`server-ml/`) are maintained in private repositories.

---

## What's Inside

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Multi-Speaker Studio</strong><br />
      Rich TipTap script editor with inline vocal and pause pill chips, one-click Casualise &amp; Auto-Emotion rewrites, AI script import and contextual <em>Tone or Direction</em> controls.
    </td>
    <td width="50%" valign="top">
      <strong>Voice Cloning &amp; Design</strong><br />
      Dedicated Voice Cloning, Voice Design, and Voice Library workspaces organizing voices cleanly into <strong>Standard</strong>, <strong>Expressive</strong> and <strong>Pro</strong> tiers.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Web Audio Waveform &amp; Export</strong><br />
      In-browser audio peak decoding, 1:1 pointer scrubbing, <code>0.5×–1.5×</code> playback and export speed control and client-side WASM <code>WAV</code> / <code>MP3</code> / <code>FLAC</code> transcoding.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Mobile-Native &amp; Hybrid Billing</strong><br />
      Bottom-sheet voice and billing drawers, <code>100dvh</code> keyboard-aware viewport layout, Monthly &amp; 3-Month plans with <code>2×</code> rollover, never-expiring top-ups, and promo codes.
    </td>
    <td width="50%" valign="top">
      <strong>Hybrid Tauri v2 Desktop</strong><br />
      Native Rust shell (<code>db.rs</code>, <code>supervisor.rs</code>) with profile-scoped SQLite storage and seamless <strong>Cloud Studio ↔ Local GPU</strong> switching.
    </td>
  </tr>
</table>

---

## Architecture

```mermaid
flowchart TB
    subgraph UI["Unified React 19 + Motion UI"]
        S1["Multi-Speaker Studio (TipTap)"]
        S2["HeroFilmStage (120fps Canvas)"]
        S3["TransportPlayerDock (Web Audio)"]
        S4["Hybrid Billing (Plans + Top-Ups)"]
    end

    WEB["Web / PWA (Vite + React Router)"]
    DESK["Tauri v2 Windows Desktop (src-tauri)"]

    subgraph CLOUD["Voicey Cloud Platform"]
        C1["Cloudflare Workers Static Assets"]
        C2["JWT + HttpOnly Cookie Auth"]
        C3["Dual-Bucket Credits & 2x Rollover"]
        C4["Presigned Audio Object Storage"]
    end

    subgraph NATIVE["Native Rust Shell"]
        N1["db.rs (Profile-Scoped SQLite)"]
        N2["supervisor.rs (Local Daemon Control)"]
        N3["Token-Body Refresh Auth"]
        N4["Cloud / Local GPU Runtime Toggle"]
    end

    UI --> WEB
    UI --> DESK
    WEB --> CLOUD
    DESK --> NATIVE
    NATIVE -.->|Switch anytime| CLOUD

    classDef primary fill:#0A84FF,stroke:#0066CC,color:#FFFFFF,stroke-width:1.5px
    classDef surface fill:#1C1F26,stroke:#3A4150,color:#F5F7FA,stroke-width:1px
    classDef muted fill:#12151C,stroke:#2D3442,color:#DCE2EC,stroke-width:1px

    class S1,S2,S3,S4 primary
    class WEB,DESK surface
    class C1,C2,C3,C4,N1,N2,N3,N4 muted
```

---

## Code Tour

| Area | Path | What It Owns |
| :--- | :--- | :--- |
| **120fps Scroll Film Stage** | [`HeroFilmStage.tsx`](./frontend/src/components/web/HeroFilmStage.tsx) · [`HERO_FILM_PLAYBOOK.md`](./docs/HERO_FILM_PLAYBOOK.md) | Coarse-to-fine WebP frame streaming, cached geometry outside `rAF`, and offscreen pausing. |
| **Multi-Speaker Studio** | [`components/studio/`](./frontend/src/components/studio/) | `DialogueBlockCard.tsx`, `InlineTagEditor.tsx`, `emotionTagExtension.ts`, `ImportScriptDialog.tsx`, and mobile bottom-sheet `SelectVoiceModal.tsx`. |
| **Creator Workspaces** | [`frontend/src/pages/`](./frontend/src/pages/) | Text-to-Speech, Voice Cloning, Voice Design, Voice Library, History, and Settings. |
| **Waveform & Export Player** | [`TransportPlayerDock.tsx`](./frontend/src/components/audio/TransportPlayerDock.tsx) | Decoded Web Audio peaks, 1:1 drag scrubbing, per-take voice snapshots, `0.5×–1.5×` speed, and WASM export. |
| **Open Hybrid Billing UI** | [`TopUpModal.tsx`](./frontend/src/components/billing/TopUpModal.tsx) | Mobile-safe bottom sheet for Monthly/3-Month plans, Top-Up packs, NGN/USD switching, and promo redemption. |
| **Desktop Rust Shell** | [`src-tauri/src/`](./frontend/src-tauri/src/) | `db.rs` (AppData-safe SQLite) and `supervisor.rs` (safe local daemon lifecycle and exit cleanup). |
| **Runtime & Auth Bridge** | [`config/runtime.ts`](./frontend/src/config/runtime.ts) · [`services/api.ts`](./frontend/src/services/api.ts) | Zero-circular Cloud vs. Local routing and cross-platform auth handling. |

<details>
<summary><strong>Engineering deep-dive</strong></summary>

- **Hero Frame Streaming:** Fetches `/hero-frames/manifest.json`, loads frames progressively (`12 → 6 → 3 → 1`), skips redundant redraws, honors `prefers-reduced-motion`, and pauses `requestAnimationFrame` offscreen via `IntersectionObserver`.
- **Mobile Viewport Discipline:** Uses `100dvh` with `interactive-widget=resizes-content` so software keyboards resize the studio cleanly above the pinned generation dock without scroll jumping.
- **Audio Peak Decoding:** `waveformPeaks.ts` decodes audio buffers client-side via Web Audio API; plain `1.0×` WAV downloads bypass WASM loading entirely.
- **Desktop Process Safety:** `supervisor.rs` writes spawned daemon PIDs, adopts orphaned sessions on restart, leaves unrelated local processes untouched, and terminates child GPU processes cleanly on exit.

</details>

---

## Running Frontend Checks Locally

Because the private Workers API is excluded from this showcase repository, run lint, hero-film tests, and web/desktop builds directly from `frontend/`:

```bash
cd frontend
npm ci
npm run lint
npm run test:hero
npm run build:web
npm run build:desktop
```

## Windows Desktop Installer (`.exe` / `.msi`)

Prebuilt NSIS `.exe` and WiX `.msi` installers are published on the **[Releases](https://github.com/CaringStark/voicey-studio/releases)** page. Install on any Windows PC without Python or an NVIDIA GPU and sign straight into Cloud Studio — or toggle to **Local GPU (`127.0.0.1:8000`)** inside Settings.
