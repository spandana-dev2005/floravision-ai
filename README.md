# FloraVision AI 5.0 — Intelligent Touchless Interaction Platform

> **Real-time computer vision, intelligent gesture recognition, and creative interaction — processed directly on your device.**

FloraVision AI is a **privacy-first, cross-platform touchless interaction platform** built to demonstrate practical computer vision engineering, human-computer interaction (HCI) rigor, event-driven architecture, and measurable signal-processing performance — with **zero cloud inference, zero logins, and zero raw video uploads**.

It ships as **two connected editions** backed by language-independent JSON schemas and shared normalized landmark test fixtures (`shared/`):

1. **FloraVision Web (`web/`)** — A dark engineering studio built with **React 19, TypeScript, Vite, `@mediapipe/tasks-vision` (WASM), Canvas2D, and lazy Three.js/R3F**, organized into **6 coherent modules**.
2. **FloraVision Studio (`main.py`, Windows)** — The native **Python 3.15 + PySide6 + OpenCV + MediaPipe Tasks + PyAutoGUI** desktop application featuring all **8 vision/interaction modes**, including **Face Detection & Floral Crown** and **Desktop-Exclusive Safe Virtual Mouse**.

> **Live demo URL:** *Not deployed yet — Vercel & GitHub Pages configs are ready pending user approval.*  
> **Project status:** **Ready for manual acceptance testing** (all automated suites & visual QA passed; physical webcam QA requires manual run via [DEMO_GUIDE.md](DEMO_GUIDE.md)).

---

## Actual Rendered Screenshots (v5.0 Chromium Captures)

| Technical Hero — 21-Landmark Hand Constellation | Module A — Vision Studio (Fixture Replay) |
| :---: | :---: |
| ![FloraVision 5.0 Hero](docs/screenshots/01-v5-landing-hero.png) | ![Vision Studio](docs/screenshots/03-v5-vision-studio.png) |

| Module B — Gesture Control (Slides & Pinch Sandbox) | Module C — Creative Studio (Air Canvas) |
| :---: | :---: |
| ![Gesture Control](docs/screenshots/04-v5-gesture-control.png) | ![Creative Studio](docs/screenshots/05-v5-creative-studio.png) |

| Module E — Automation Lab (Disarmed-by-Default Rules) | Module F — Intelligence Lab (k-NN k=3 Trainer) |
| :---: | :---: |
| ![Automation Lab](docs/screenshots/08-v5-automation-lab.png) | ![Intelligence Lab](docs/screenshots/09-v5-intelligence-lab.png) |

| Module D — Optional 3D Garden Demo (AR Experiences) | Mobile (`390×844`) — Zero Overlap |
| :---: | :---: |
| ![Optional 3D Garden](docs/screenshots/07-v5-ar-garden-demo.png) | ![Mobile Vision Studio](docs/screenshots/11-v5-mobile-vision.png) |

---

## Six Coherent Platform Modules

| Module | What It Demonstrates |
| :--- | :--- |
| **A. Vision Studio** | Mirrored 21-point hand tracking, handedness-corrected L/R track IDs, 0–10 fingers, static + relaxed-thumb classification, BlazeFace detection & tilt readout, One Euro smoothing toggle, RMS jitter, separate **Inference FPS vs Display FPS**, optional calibration, fixture replay, and opt-in coordinate-only recording. |
| **B. Gesture Control** | Browser-bounded touchless pointer (One Euro smoothed) with pinch drag-and-drop, 5-slide presentation deck controlled via **Swipe Left / Swipe Right**, and honest documentation of the **desktop-exclusive Windows Virtual Mouse**. |
| **C. Creative Studio** | Air Canvas with `Classic`, `Neon`, `Floral` (arc-length spaced), `Particle`, and `Rainbow` brushes, 6 colors, Eraser, Undo/Redo (30 steps), inline Clear confirmation, transparent PNG export, exact aspect-aligned webcam backdrop, and 2-frame Index-only debounce (`isDrawingPose`). |
| **D. AR Experiences** | Creative applications of the gesture engine: **Flower Fingers**, EMA-smoothed tilt-aligned **Floral Crown**, **Butterflies**, **Stars**, optional companions (**Bloom**, **Sprout**, **Lumi**, **Nimbus**), and the optional **3D Gesture Garden** demo. |
| **E. Automation Lab** | Disarmed-by-default `WHEN → DO` workflow engine supporting static poses, `Pinch`, and temporal **Swipes**, allowlisted actions only, cooldowns, conflict alerts, release-gated discrete triggers, IndexedDB persistence, schema-validated JSON I/O, and execution history. |
| **F. Intelligence Lab** | Personalized **static pose** learning comparing **k-Nearest Neighbors (`k = 3`)** vs **Nearest-Centroid** on wrist/scale/handedness-normalized 63-D vectors, requiring `≥ 10` samples + competing negative poses, temporal 65/35 hold-out split with 1-sample gap, honest `SYNTHETIC` warnings, and opt-in sequence replay/export. |

---

## Root Causes Fixed in v5.0 (Over v3.0 / v4.0)

1. **Inverted Handedness on Un-mirrored Web Video (`coordinateMapping.ts`):** Python flips frames *before* MediaPipe; Web fed raw un-mirrored `<video>` and flipped `x' = 1 - x` *without* swapping `Left ↔ Right`, inverting thumb checks into `"Unknown"`. `mirrorHandToSelfie()` fixes both simultaneously.
2. **Video-to-Canvas `object-fit: cover` Coordinate Drift (`CameraAlignedStage.tsx`):** Non-16:9 stages cropped video while drawing landmarks linearly across `[0, 1]`. Every tracking/AR/drawing overlay now renders through `computeContentRect()` (`contain` mode) for sub-pixel alignment at every aspect ratio.
3. **Unintended `40/40` Garden Auto-Spawning (`gestureEventEngine.ts`, `StudioShell.tsx`):** Global rules previously fired `Open Palm → spawn_flower` even outside the Garden and on brief flicker. v5.0 defaults Automation to **disarmed (`false`)**, enforces **enter debounce + exit hysteresis + release-gated discrete triggers**, and scopes garden actions strictly to when `AR → 3D Garden` is active.
4. **Jitter & Unintended Air Canvas Strokes (`oneEuroFilter.ts`, `types.ts`):** Added adaptive **One Euro filtering** (`83.6%` stationary jitter reduction with `2×` faster step response than fixed EMA) and `isDrawingPose()` (requires Index alone, un-pinched, 2-frame debounce, hard stroke break on tracking loss).

---

## Quick Start

### FloraVision Web (`web/`)
```bash
cd web
npm ci
npm run dev
```

### FloraVision Studio (Windows Desktop, `main.py`)
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
# Or double-click launch_flora.bat
```

## Verification Commands
```powershell
# Desktop Python (155 tests)
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
.\.venv\Scripts\python.exe -m pip check

# Web (TypeScript, ESLint, 26 Vitest unit tests, Vite build, 3 Playwright E2E)
cd web
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e -- --workers=1
```

## Key Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md) — Signal processing pipeline, cross-language contracts, and engineering tradeoffs.
- [BENCHMARKS.md](BENCHMARKS.md) — Measured desktop ROI speedups, One Euro vs EMA jitter/lag, and production bundle sizes.
- [TEST_REPORT.md](TEST_REPORT.md) — Full automated test results and visual QA audit.
- [DEMO_GUIDE.md](DEMO_GUIDE.md) — 10-minute physical webcam acceptance checklist.
- [PRIVACY.md](PRIVACY.md) — On-device guarantee, opt-in recordings, and model asset notes.
- [CHANGELOG.md](CHANGELOG.md) — Version history from v0.1.0 through v5.0.0.
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — Dependency and pretrained model attributions (no open-source license assigned to original code yet without owner approval).
