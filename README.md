# 🌸 FloraVision AI 4.0 — Beyond Touch

> **Beyond Touch. Beyond Imagination.**  
> *Turn your hands into magic.*

FloraVision AI is a **privacy-first spatial AI experience** that turns ordinary hand gestures into live visual magic, creative air painting, an interactive 3D botanical garden, original animated companions, and safe touchless desktop control — with **zero cloud inference, zero accounts, and zero frame uploads**.

It ships as **two connected editions** sharing language-independent gesture specifications, JSON rule schemas, and cross-language landmark fixtures (`shared/`):

1. **FloraVision Web** (`web/`) — A camera-first **React 19 + TypeScript + Three.js + React Three Fiber + GSAP + `@mediapipe/tasks-vision`** browser experience organized around **three simple experiences** — **Magic**, **Create**, and **Explore** — plus a discreet **Advanced** toolbox (**Gesture Rules**, **Custom Poses**, **Inspector**), a **5-step skippable Quick Start**, and full **camera-free Demo Mode**.
2. **FloraVision Studio** (root Python app) — The native **Windows PySide6 + OpenCV + MediaPipe** desktop application with all **8 live vision modes**, including **Face Detection & Tilt-Aligned Floral Crown** and **Desktop-Exclusive Safe Virtual Mouse**.

> **Live demo URL:** *Not deployed yet — configured for Vercel and GitHub Pages (see [Deployment](#deployment)).*

---

## Before & After (v3.0 → v4.0 Visual & UX Redesign)

All captures below are real rendered Chromium screenshots (`1440×900` desktop, SwiftShader WebGL) — zero mockups.

| View | Before (v3.0) | After (v4.0) |
| :--- | :---: | :---: |
| **Landing Hero** | ![v3 Landing Hero](docs/screenshots/before/01-landing-hero.png) | ![v4 Landing Hero](docs/screenshots/01-v4-landing-hero.png) |
| **Living Garden / Explore** | ![v3 Gesture Garden](docs/screenshots/before/03-studio-gesture-garden.png) | ![v4 Living Garden](docs/screenshots/11-v4-explore-garden.png) |

### More Verified v4.0 Captures

| Camera-First Magic — Flowers | Magic — Bloom Companion | Magic — Floral Crown |
| :---: | :---: | :---: |
| ![Magic Flowers](docs/screenshots/06-v4-magic-flowers.png) | ![Magic Companions](docs/screenshots/07-v4-magic-companions.png) | ![Magic Crown](docs/screenshots/08-v4-magic-crown.png) |

| Full-Size Create — Air Canvas | Advanced — WHEN → DO Rules | Mobile (`390×844`) — Zero Overlap |
| :---: | :---: | :---: |
| ![Create Air Canvas](docs/screenshots/10-v4-create-canvas.png) | ![Advanced Rules](docs/screenshots/12-v4-advanced-rules.png) | ![Mobile Magic](docs/screenshots/16-v4-mobile-magic.png) |

| Quick Start Onboarding | Gesture Guide (`?`) | Advanced — Developer Inspector |
| :---: | :---: | :---: |
| ![Onboarding](docs/screenshots/05-v4-onboarding.png) | ![Gesture Guide](docs/screenshots/09-v4-gesture-help.png) | ![Developer Inspector](docs/screenshots/14-v4-advanced-inspector.png) |

---

## Simplified Information Architecture

Every visitor understands the app within seconds — technical tooling stays tucked inside **Advanced**, and internal labels (`P0`/`P1`) are never shown to ordinary users:

- **Magic *(camera-first stage)*** — Full-bleed mirrored webcam preview (or interactive pointer preview) with 7 live effects: **Flowers**, **Butterflies**, **Stars**, **Companions**, **Floral Crown** (lazy BlazeFace model), **Hand Skeleton**, and **Finger Counter** (0–10), plus a **Clean View / Tracking On** toggle.
- **Create *(Air Canvas)*** — Full-size drawing surface with optional live camera backdrop, **Mouse vs Gesture** input toggle, arc-length spaced **Floral** brush plus **Classic**, **Neon**, **Particle**, and **Rainbow**, 6 colors, Eraser, Undo/Redo (30 steps), inline Clear confirmation, and transparent PNG export.
- **Explore *(Living Garden)*** — Full-viewport 3D botanical diorama with rolling mossy terrain, curved cobblestone path, reflective lily pond, carved warm stone lantern, swaying grass tufts, layered blossom trees, glowing fireflies, curved teardrop petals, butterfly swarm, **High / Balanced** quality toggle, visual SVG companion chips (**Bloom**, **Sprout**, **Lumi**, **Nimbus**), and persistent blooms saved locally (max 40).
- **Advanced *(optional toolbox)***
  - **Gesture Rules:** Friendly `WHEN → DO` builder and toggleable cards; default cooldowns and JSON import/export live inside an expandable `<details>` panel.
  - **Custom Poses *(Experimental)***: Local nearest-centroid **static pose** classifier requiring **≥ 10 varied examples**, tracking **live vs synthetic** sources separately, supporting competing/negative poses, holding out 35% temporally with a 1-sample gap, and showing honest accuracy disclaimers (static poses only — not waving).
  - **Inspector:** Real runtime metrics only (`N/A` when inactive), authoritative 8-state camera lifecycle readout, 21-landmark skeleton SVG inspector, shared JSON fixture replay (`SYNTHETIC` labeled), event history, and **Clear Local Data**.

---

## Authoritative Camera Lifecycle

A single `CameraLifecycleState` drives every badge and button across the Header, Magic stage, Create backdrop, Explore status pill, and Inspector — eliminating contradictory labels:

`inactive` → `requesting_permission` → `loading_model` → `starting` → `active` → `stopping` (plus `permission_denied` and `error` with safe Demo Mode fallback and **Retry Camera**). One persistent hidden `<video>` source element stays mounted across mode switches so changing tabs never drops or duplicates the webcam stream.

---

## FloraVision Studio — Desktop (`main.py`, Windows)

All 8 native PySide6 modes with `FeatureController` gating and **155 passing tests**:
1. Hand Tracking • 2. Finger Counting (0–10) • 3. Flower Fingers (ROI-optimized blossoms) • 4. Flower Magic Effects (delta-time petal physics) • 5. Face Detection & Tilt-Aligned Floral Crown • 6. Gesture Recognition (6 poses, per-track smoother) • 7. Thread-Safe Air Canvas (PNG export) • 8. **Virtual Mouse *(Desktop-Exclusive)*** — Disarmed + Dry-Run default, 2s countdown, `pyautogui.FAILSAFE = True`, `Esc` & `Ctrl+Shift+F12` emergency stops.

---

## Quick Start

### 1. FloraVision Web (Browser)
```bash
cd web
npm ci
npm run dev
```
Open the shown localhost URL. Camera permission is **never** requested on load; explore freely in Demo Mode or click **Enable Camera** inside the studio.

### 2. FloraVision Studio (Windows Desktop)
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
```
Or double-click `launch_flora.bat` after running `setup_windows.bat`.

---

## Verification & Testing

```powershell
# Desktop Python (155 tests incl. cross-language shared fixtures)
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
.\.venv\Scripts\python.exe -m pip check

# Web (TypeScript + ESLint + Vitest + Vite Build + Playwright E2E)
cd web
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e -- --workers=1
```

See [TEST_REPORT.md](TEST_REPORT.md) for actual measured bundle sizes, synthetic rendering benchmarks, and test results.

---

## Deployment

- **Vercel:** Import the repository with **Root Directory** set to `web` — [web/vercel.json](web/vercel.json) configures SPA rewrites and `Permissions-Policy: camera=(self)`.
- **GitHub Pages:** Enable **Settings → Pages → Source: GitHub Actions**; `.github/workflows/deploy-pages.yml` builds and publishes `web/dist` automatically.
- *Note:* Static hosting serves **FloraVision Web** only. The native Python **FloraVision Studio** (including OS Virtual Mouse) runs locally on Windows.

---

## Privacy & Known Limitations

- All webcam inference runs **100% locally** on-device; nothing is uploaded or recorded automatically.
- Browser code **cannot** control the OS cursor; Virtual Mouse remains desktop-exclusive.
- Single-webcam interactions use planar raycasting and relative landmark depth (not metric 3D reconstruction).
- Custom Pose Trainer uses a lightweight nearest-centroid classifier for **static poses only** (not a deep neural network and not temporal motion gestures).
- Physical webcam & live OS cursor checks require manual verification using [DEMO_GUIDE.md](DEMO_GUIDE.md).
- No open-source license has been assigned yet; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for dependency and model attributions.
