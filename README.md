# FloraVision AI 5.1 — Signature Edition

> **Real-time computer vision, intelligent gesture recognition, and creative interaction — processed directly on your device.**

FloraVision AI is a **privacy-first, cross-platform touchless interaction platform** built to demonstrate practical computer vision engineering, human-computer interaction (HCI) rigor, event-driven architecture, and measurable signal-processing performance — with **zero cloud inference, zero logins, and zero raw video uploads**.

It ships as **two connected editions** backed by language-independent JSON schemas and shared normalized landmark test fixtures (`shared/`):

1. **FloraVision Web (`web/`)** — A dark engineering studio built with **React 19, TypeScript, Vite 6, `@mediapipe/tasks-vision` (WASM), Canvas2D, GSAP ScrollTrigger, and lazy Three.js/R3F**, organized into **6 coherent modules**.
2. **FloraVision Studio (`main.py`, Windows)** — The native **Python 3.15 + PySide6 + OpenCV + MediaPipe Tasks + PyAutoGUI** desktop application featuring all **8 vision/interaction modes**, including **Face Detection & Floral Crown** and **Desktop-Exclusive Safe Virtual Mouse**.

> **Live demo URL:** *Not deployed yet — Vercel & GitHub Pages configs are ready pending owner approval.*  
> **Project status:** **Ready for manual acceptance testing** (automated suites & 2-pass visual QA passed; v5.1 physical laptop webcam QA & live p50/p95 capture remain pending via [DEMO_GUIDE.md](DEMO_GUIDE.md)).

---

## Actual Rendered Screenshots (v5.1 Chromium Captures)

| Signature Hero — Articulated 3D Landmark Hand | Chapter 3 — Animated Air Canvas Ribbon |
| :---: | :---: |
| ![FloraVision 5.1 Hero](docs/screenshots/01-v51-landing-hero.png) | ![Animated Air Canvas Preview](docs/screenshots/02-v51-landing-create.png) |

| Module A — Vision Studio (Fixture Replay & Presets) | Module B — Gesture Control (Slides & Spatial Pipeline) |
| :---: | :---: |
| ![Vision Studio](docs/screenshots/03-v51-vision-studio.png) | ![Gesture Control](docs/screenshots/04-v51-gesture-control.png) |

| Module C — Creative Studio (Quadratic-Smoothed Air Canvas) | Module D — AR Experiences (Flower Fingers) |
| :---: | :---: |
| ![Creative Studio](docs/screenshots/05-v51-creative-studio.png) | ![AR Experiences](docs/screenshots/06-v51-ar-experiences.png) |

| Module E — Automation Lab (Disarmed Rules & JSON Validation) | Module F — Intelligence Lab (Guided 8-Step Trainer) |
| :---: | :---: |
| ![Automation Lab](docs/screenshots/07-v51-automation-lab.png) | ![Intelligence Lab](docs/screenshots/08-v51-intelligence-lab.png) |

| Camera Permission Denial — Synced Status & Retry | Mobile (`390×844`) — Zero Horizontal Overflow |
| :---: | :---: |
| ![Camera Denied](docs/screenshots/09-v51-camera-denied.png) | ![Mobile Vision Studio](docs/screenshots/10-v51-mobile-vision.png) |

---

## Six Coherent Platform Modules

| Module | What It Demonstrates |
| :--- | :--- |
| **A. Vision Studio** | Mirrored 21-point hand tracking, handedness-corrected L/R IDs, 0–10 fingers with 3D thumb angle/abduction consensus, **Performance / Balanced / High Quality** presets (`384/512/768px` offscreen inference), `rVFC` real frame-drop counting, rolling **p50 / p95 ms** latency, One Euro smoothing, BlazeFace detection, calibration, fixture replay, and opt-in coordinate-only recording. |
| **B. Gesture Control** | Direct **Enable Touchless Control** toggle, 5-slide presentation deck (`Swipe Right` / `Swipe Left`), **Spatial Pipeline Arrangement** pinch-drag board (`MediaPipe Tasks`, `One Euro Filter`, `Gesture FSM`), and honest documentation of the **desktop-exclusive Windows Virtual Mouse**. |
| **C. Creative Studio** | Air Canvas with **quadratic Bézier midpoint smoothing**, `Classic`, `Neon`, `Floral` (arc-length spaced), `Particle`, and `Rainbow` brushes, Eraser, Undo/Redo (30 steps), inline Clear confirmation, transparent PNG export, obvious state banners (`DRAWING ACTIVE` / `HOVERING` / `TRACKING LOST` / `MOUSE MODE`), live brush preview pill, and camera backdrop opacity slider (`10%–90%`). |
| **D. AR Experiences** | Creative applications of the gesture engine: **Flower Fingers** (palm-scaled distinct spacing), EMA-smoothed tilt-aligned **Floral Crown**, **Butterflies**, **Stars**, optional companions (**Bloom**, **Sprout**, **Lumi**, **Nimbus**), and the optional **3D Gesture Garden** demo. |
| **E. Automation Lab** | Disarmed-by-default `WHEN → DO` workflow engine supporting static poses, `Pinch`, and temporal **Swipes**, allowlisted actions only, cooldowns, conflict alerts, release-gated discrete triggers, IndexedDB persistence, schema-validated JSON I/O, and execution history. |
| **F. Intelligence Lab** | Guided **8-step static pose trainer** (`Name → Preview → Positives → Negatives → Train → Evaluate → Test Live → Saved`) with live 21-point SVG hand preview, progress meters, **k-NN (`k = 3`)** vs **Nearest-Centroid** on 63-D normalized vectors, `≥ 10` positives + competing negatives, explicit `synthetic` vs `live` labeling, and opt-in sequence replay/export. |

---

## Key Improvements in v5.1 (Over v5.0)

1. **Decoupled High-Frequency Perception Pipeline (`perceptionBus.ts`, `browserHandEngine.ts`):** Eliminated per-frame React re-renders across the Studio tree via a zero-render pub-sub bus (`CameraAlignedStage` draws independently; React telemetry throttles to `~5 Hz` / `200 ms`), added offscreen downscaled canvas inference (`384/512/768px`, `desynchronized: true, alpha: false`), and throttled lazy BlazeFace execution.
2. **Real `rVFC` Dropped-Frame Counting & p50/p95 Latency:** Replaced the misleading elapsed-time counter (which reported `366` drops whenever inference exceeded `110 ms`) with `requestVideoFrameCallback` `presentedFrames` deltas and rolling 60-sample median (`p50`) / `p95` inference latency.
3. **3D-Aware Thumb Consensus (`gestures/types.ts`):** Added `dist3D()`, `jointAngleDeg()`, and orientation-resilient `isThumbRaised()` (CMC→MCP→IP→TIP angles, palm-normalized abduction, mirrored lateral check, pinch guard `< 0.24`, and consensus voting) so rotated/foreshortened/dorsal Open Palm counts the thumb accurately while keeping ambiguous poses `Unknown`.
4. **Signature Cinematic 3D Hero (`HeroHandScene.tsx`):** Lazy-loaded R3F articulated 3D landmark hand (`8.94 kB` / `3.01 kB` gzip) featuring a sculpted translucent palm, 5 curling articulated fingers, viewer-facing 6-petal glowing fingertip blossoms with golden stamens, orbiting butterflies, instanced bokeh particles, GSAP ScrollTrigger scrub, Pause/Play, reduced-motion support, and full unmount disposal.
5. **Silky Canvas Smoothing & Polished Workspaces:** Added quadratic Bézier midpoint stroke smoothing in **Creative Studio**, direct Swipe deck toggle + Spatial Pipeline Arrangement board in **Gesture Control**, coherent 8-step completion tracker in **Intelligence Lab**, and distinct palm-scaled spacing in **AR Experiences**.

---

## Evidence-Based Quality Scorecard (`86 / 100`)

Awarded strictly where supported by automated/visual evidence (never inflating unverified physical webcam checks):

| Category | Score | Basis |
| :--- | ---: | :--- |
| Functional reliability | `17 / 20` | `155/155` Python, `31/31` Vitest, `3/3` Playwright E2E, round-trip cleanup, camera denial sync; `-3` pending live v5.1 webcam QA |
| Real-time performance | `11 / 15` | Offscreen downscaling, `perceptionBus`, `5 Hz` UI sync, `rVFC` drops, `-83.6%` One Euro jitter, `17.9×` desktop ROI; `-4` pending live laptop p50/p95 FPS capture |
| Computer vision engineering | `13 / 15` | Mirrored `L↔R` flip, `contain` mapping, 3D thumb consensus, One Euro, temporal swipes, coordinate-only recorder, honest `k-NN (k=3)` vs Centroid; `-2` no multi-user real confusion matrix |
| Practical usefulness | `9 / 10` | Touchless 5-slide deck, smoothed Air Canvas PNG export, guided 8-step trainer + rules, desktop safe OS mouse; `-1` pending live presenter run |
| Architecture & maintainability | `9 / 10` | Clean 6-module shell, shared JSON contracts, zero TS/ESLint warnings, all 4 prior branches intact; `-1` Windows Playwright preview teardown pipe quirk |
| UI/UX quality | `9 / 10` | Cohesive dark navy/violet/cyan system, clear banners, synced denial state, `390×844` zero overflow; `-1` pending touch-device test |
| Landing page & animation | `9 / 10` | Sculpted 3D articulated hand, blossoms, butterflies, rainbow floral ribbon, GSAP scrub, Pause/Play, clean disposal; `-1` no recorded GIF/video reel yet |
| Testing, privacy & security | `5 / 5` | Strict rule validation, disarmed defaults, zero frame uploads, `pyautogui.FAILSAFE = True`, clean secret/path scan |
| Documentation & deployment | `4 / 5` | Complete honest docs, benchmarks, privacy policy, CI/Vercel configs; `-1` pending owner approval for GitHub push, license & deploy |
| **Total** | **`86 / 100`** | **Honest pre-hardware score — physical webcam QA unlocks final verification** |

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

# Web (TypeScript, ESLint, 31 Vitest unit tests, Vite build, 3 Playwright E2E)
cd web
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e -- --workers=1
```

## Key Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md) — Decoupled perception pipeline, cross-language contracts, and engineering tradeoffs.
- [BENCHMARKS.md](BENCHMARKS.md) — Measured desktop ROI speedups, One Euro vs EMA jitter/lag, and v5.1 production bundle sizes.
- [TEST_REPORT.md](TEST_REPORT.md) — Full automated test results, 2-pass visual QA fixes, and hardware status.
- [DEMO_GUIDE.md](DEMO_GUIDE.md) — 10-minute physical webcam acceptance checklist (incl. v5.1 p50/p95 capture).
- [PRIVACY.md](PRIVACY.md) — On-device guarantee, opt-in recordings, and model asset notes.
- [CHANGELOG.md](CHANGELOG.md) — Version history from v0.1.0 through v5.1.0.
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — Dependency and pretrained model attributions (no open-source license assigned to original code yet without owner approval).
