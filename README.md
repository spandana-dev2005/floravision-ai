<div align="center">

# FloraVision AI

### Intelligent Touchless Interaction Platform

**Real-time computer vision, gesture intelligence, creative drawing, and 3D spatial interaction — processed 100% locally on your device.**

[![Live Demo](https://img.shields.io/badge/Live_Website-GitHub_Pages-22d3ee?style=for-the-badge&logo=github)](https://spandana-dev2005.github.io/floravision-ai/)
[![CI](https://github.com/spandana-dev2005/floravision-ai/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/spandana-dev2005/floravision-ai/actions/workflows/ci.yml)
[![Deploy Pages](https://github.com/spandana-dev2005/floravision-ai/actions/workflows/deploy-pages.yml/badge.svg?branch=main)](https://github.com/spandana-dev2005/floravision-ai/actions/workflows/deploy-pages.yml)
[![Version](https://img.shields.io/badge/Release-v5.2.0--rc.2-8b5cf6?style=for-the-badge)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/Original_Code-MIT-blue?style=for-the-badge)](LICENSE)
[![Privacy](https://img.shields.io/badge/Inference-100%25_On--Device-10b981?style=for-the-badge)](PRIVACY.md)

<br />

![Python](https://img.shields.io/badge/Python-3.15-3776AB?style=flat-square&logo=python&logoColor=white)
![PySide6](https://img.shields.io/badge/PySide6-Qt6-41CD52?style=flat-square&logo=qt&logoColor=white)
![OpenCV](https://img.shields.io/badge/OpenCV-5.0-5C3EE8?style=flat-square&logo=opencv&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-Tasks_API-0097A7?style=flat-square)
![NumPy](https://img.shields.io/badge/NumPy-2.5-013243?style=flat-square&logo=numpy&logoColor=white)
![Pillow](https://img.shields.io/badge/Pillow-13.0-blue?style=flat-square)
![PyAutoGUI](https://img.shields.io/badge/PyAutoGUI-0.9.54-4B8BBE?style=flat-square)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?style=flat-square&logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.176-000000?style=flat-square&logo=threedotjs&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-3.15-88CE02?style=flat-square&logo=greensock&logoColor=black)
![Zustand](https://img.shields.io/badge/Zustand-5.0-433E38?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-3.2-6E9F18?style=flat-square&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-1.52-2EAD33?style=flat-square&logo=playwright&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-9-4B32C3?style=flat-square&logo=eslint&logoColor=white)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI%2FCD-2088FF?style=flat-square&logo=githubactions&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Ready-000000?style=flat-square&logo=vercel&logoColor=white)

**[Live Website](https://spandana-dev2005.github.io/floravision-ai/)** · **[Architecture](ARCHITECTURE.md)** · **[Benchmarks](BENCHMARKS.md)** · **[Test Report](TEST_REPORT.md)** · **[Demo Checklist](DEMO_GUIDE.md)** · **[Privacy](PRIVACY.md)**

</div>

---

## Overview

**FloraVision AI** is a privacy-first, cross-platform computer vision platform that transforms ordinary webcam input into real-time digital interactions, creative visual art, and configurable automation — with **zero cloud inference, zero logins, zero analytics, and zero raw video uploads**.

The repository houses **two connected editions** aligned through language-independent JSON schemas and shared normalized 21-point landmark fixtures (`shared/`):

1. **FloraVision Web (`web/`)** — Live at **[https://spandana-dev2005.github.io/floravision-ai/](https://spandana-dev2005.github.io/floravision-ai/)** — A dark engineering studio organized into **6 focused modules**, combining on-device MediaPipe WebAssembly inference, Canvas2D rendering, lazy Three.js / React Three Fiber 3D graphics, GSAP scroll storytelling, and IndexedDB persistence.
2. **FloraVision Studio (`main.py`, Windows Desktop)** — A native **PySide6 / OpenCV / MediaPipe Tasks** desktop application with **8 real-time interaction modes**, including ROI-optimized floral augmented reality, tilt-aligned floral crown, and a **desktop-exclusive safety-hardened OS Virtual Mouse**.

### Real-World Applications
- **Touchless Presentations:** Navigate slides hands-free with normalized `Swipe Left` / `Swipe Right` trajectories and explicit arm/disarm controls.
- **Kiosk & Sterile Interfaces:** Pinch-grab and rearrange spatial pipeline nodes without contacting shared hardware.
- **Creative Drawing & Live Demos:** Air-draw silky neon, rainbow, particle, or floral curves with transparent PNG export.
- **Personalized Accessibility Poses:** Train custom 63-D static poses locally (`k-NN k=3` vs `Nearest-Centroid`) with competing-negative rejection and persistence across reloads.
- **Assistive Windows Pointer Control:** Dry-run-by-default desktop cursor control with `pyautogui.FAILSAFE = True`, `Esc`, and global `Ctrl+Shift+F12` emergency stops.

---

## Screenshots & Demonstration

*All images below are verified v5.2 Chromium captures rendered from the actual application (synthetic fixture replay, interactive mouse drawing, mocked permission denial, and responsive mobile layout — no fabricated mockups or personal webcam photos).*

| Holographic 3D Landmark Hand Hero | Chapter 6 — Animated Data-Flow Pipeline |
| :---: | :---: |
| ![FloraVision 5.2 Hero](docs/screenshots/01-v52-landing-hero.png) | ![Animated Architecture Pipeline](docs/screenshots/02-v52-landing-pipeline.png) |

| Module A — Vision Studio (Fixture Replay & Presets) | Module B — Gesture Control (Deck & Spatial Pipeline) |
| :---: | :---: |
| ![Vision Studio](docs/screenshots/03-v52-vision-studio.png) | ![Gesture Control](docs/screenshots/04-v52-gesture-control.png) |

| Module C — Creative Studio (Quadratic-Smoothed Air Canvas) | Module D — AR Experiences (TTL-Gated Flower Fingers) |
| :---: | :---: |
| ![Creative Studio](docs/screenshots/05-v52-creative-studio.png) | ![AR Experiences](docs/screenshots/06-v52-ar-experiences.png) |

| Module E — Automation Lab (Disarmed Defaults & Schema Check) | Module F — Intelligence Lab (8-Step Trainer + IDB Persist) |
| :---: | :---: |
| ![Automation Lab](docs/screenshots/07-v52-automation-lab.png) | ![Intelligence Lab](docs/screenshots/08-v52-intelligence-lab.png) |

| Camera Permission Denial — Synced Status & Retry | Mobile (`390×844`) — 3×2 Tabs Unclipped |
| :---: | :---: |
| ![Camera Denied](docs/screenshots/09-v52-camera-denied.png) | ![Mobile Vision Studio](docs/screenshots/10-v52-mobile-vision.png) |

---

## Project Features

### FloraVision Web (`web/` — 6 Studio Modules)
- **Vision Studio:** Mirrored 21-point hand tracking with `Left ↔ Right` handedness correction, persistent track IDs, 0–10 finger counting using 3D thumb angle/abduction consensus, **Performance (`384px`) / Balanced (`512px`) / High Quality (`768px`)** offscreen inference presets (`30 Hz` target), `requestVideoFrameCallback` real frame-drop counting, rolling **`p50 / p95 ms`** latency, One Euro smoothing toggle, lazy BlazeFace detection, palm calibration, shared fixture replay, and opt-in coordinate-only recording (capped at 450 frames, zero images).
- **Gesture Control:** Explicit **Enable Touchless Control / Swipe Control ON (Click to Stop)** toggle, 5-slide presentation deck driven by `Swipe Left` / `Swipe Right`, **Spatial Pipeline Arrangement** pinch-drag board (auto-releases on tracking loss), and clear desktop-only documentation for OS cursor control.
- **Creative Studio (Air Canvas):** Direct `perceptionBus` subscription (`15–30 Hz` live cadence + `180 ms` TTL stall watchdog), **quadratic Bézier midpoint stroke smoothing**, 5 brush modes (`Classic`, `Neon`, `Floral` arc-length spaced, `Particle`, `Rainbow`), Eraser, 30-step Undo/Redo, inline Clear confirmation, transparent PNG export, obvious live state banners (`DRAWING ACTIVE`, `HOVERING`, `TRACKING LOST`, `MOUSE MODE`), live brush preview pill, and camera backdrop opacity slider (`10%–90%`).
- **AR Experiences:** **Flower Fingers** (palm-scaled distinct spacing), EMA-smoothed tilt-aligned **Floral Crown**, **Butterflies**, **Stars**, optional companions (**Bloom**, **Sprout**, **Lumi**, **Nimbus**), and optional lazy-loaded **3D Gesture Garden** — protected by **`320 ms` TTL expiration**, zero phantom live fallback, and graceful **`220 ms` fade-out** on tracking loss.
- **Automation Lab:** Disarmed-by-default `WHEN → DO` workflow builder supporting static poses, `Pinch`, temporal **Swipes**, and saved custom profiles; allowlisted action registry (zero `eval`); cooldowns; conflict detection; release-gated discrete triggers; IndexedDB persistence; strict schema-validated JSON import/export; execution history log.
- **Intelligence Lab:** Guided **8-step static pose trainer** (`Name → Preview → Positives → Negatives → Train → Evaluate → Test Live → Saved`) with live 21-point SVG hand preview, progress bars, transparent **`k-NN (k = 3)`** vs **Nearest-Centroid** comparison on wrist/scale/handedness-normalized 63-D vectors, competing-negative evaluation, honest `[LIVE]` vs `[SYNTHETIC]` labels, unknown-pose rejection, IndexedDB reload persistence, and opt-in recording replay/export.

### FloraVision Studio (`main.py` — 8 Native Desktop Modes, Windows)
1. **Hand Tracking** — Mirrored MediaPipe Tasks `VIDEO` mode via `QThread` background worker with DirectShow/fallback backends.
2. **Finger Counting** — Real-time 0–10 finger counter with persistent `HandIdentityTracker`.
3. **Flower Fingers** — ROI-optimized procedural fingertip blossoms (`~17.9×` faster than full-frame blending).
4. **Face Detection & Floral Crown** — Local `blaze_face_short_range.tflite` with smoothed tilt-aligned floral crown.
5. **Gesture Recognition** — Temporal-smoothed static pose classification with feature-scoped UI guidance.
6. **Air Canvas** — Thread-safe worker-owned canvas with empty-frame skip and dirty-bbox alpha blending (`~16.7×` faster).
7. **Flower Magic Effects** — Delta-time particle petals & ambient blossoms (`4.4×` speedup).
8. **Virtual Mouse *(Desktop-Exclusive)*** — Safe Windows OS pointer control: `Disarmed` & `Dry-Run Preview` defaults, 2-second arming countdown, `pyautogui.FAILSAFE = True`, `Esc` and global `Ctrl+Shift+F12` emergency stops, automatic button release on tracking loss/exit.

---

## Desktop vs. Web Comparison

| Capability | FloraVision Web (`web/`) | FloraVision Studio (`main.py`, Windows) |
| :--- | :---: | :---: |
| Live On-Device Hand Tracking (2 Hands, 21 pts) | ✅ WASM + WebGL GPU/CPU fallback | ✅ Native MediaPipe Tasks (`QThread`) |
| 0–10 Finger Counting & Persistent Track IDs | ✅ | ✅ |
| Face Detection & Tilt-Aligned Floral Crown | ✅ Lazy BlazeFace | ✅ BlazeFace |
| Air Canvas (Drawing, Undo/Redo, PNG Export) | ✅ 5 brushes + Bézier smoothing | ✅ Thread-safe dirty-bbox canvas |
| AR Effects (`Flowers`, `Butterflies`, `Stars`) | ✅ + `320 ms` TTL fade-out | ✅ Procedural ROI rendering |
| Optional 3D Garden & Animated Companions | ✅ Three.js / R3F (lazy-loaded) | ❌ 2D OpenCV overlay only |
| Presentation Control (`Swipe Left / Right`) | ✅ 5-slide deck | ❌ |
| Spatial Pipeline Pinch-Drag Workspace | ✅ Browser-bounded | ❌ |
| Configurable `WHEN → DO` Automation Lab | ✅ JSON Schema + IndexedDB | ❌ |
| Custom Static Pose Trainer (`k-NN` / Centroid) | ✅ Guided 8-step + IDB persist | ❌ |
| Opt-In Coordinate-Only Landmark Recorder | ✅ JSON export/replay | ❌ |
| **Native OS Cursor Control (`Virtual Mouse`)** | ❌ *Blocked by browser sandbox* | ✅ **Desktop-Exclusive (Safe Dry-Run)** |
| **Global OS Emergency Stop (`Ctrl+Shift+F12`)** | ❌ | ✅ **Desktop-Exclusive** |
| Runs Without Installation | ✅ Any modern browser | ❌ Requires Windows Python `.venv` |

---

## Complete Technology Stack

*Every library and tool below is verified directly against `requirements.txt`, `requirements-lock.txt`, `web/package.json`, source imports, and `.github/workflows/`.*

### Desktop Edition (`main.py`, `src/`, `config/`)
- **Python `3.15.0`** (CI checked on `3.13`)
- **PySide6 `6.12.0`** (Qt6 desktop GUI, `QThread` background worker, SVG support)
- **Pillow `13.0.0`** (alpha compositing & image utilities)
- **PyAutoGUI `0.9.54`** (Windows OS cursor automation with `FAILSAFE = True`)
- **PyInstaller** specification (`FloraVision.spec`, optional `--onedir` desktop packaging)
- **Windows Batch scripts** (`setup_windows.bat`, `launch_flora.bat`)

### Web Edition (`web/`)
- **React `19`** & **React DOM `19`** (UI component tree)
- **TypeScript `5.8`** (strict mode, `noUnusedLocals`, `resolveJsonModule`)
- **Vite `6.4`** (dev server, manual chunk splitting, `copy-wasm.mjs` prebuild hook)
- **Three.js `0.176`**, **React Three Fiber `9.1`**, & **Drei `10.0`** (lazy holographic 3D hand hero & optional 3D Gesture Garden)
- **GSAP `3.15.1` + ScrollTrigger** *(Standard `"no charge"` license — not OSI open-source; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md))*
- **Zustand `5.0`** (centralized store, `~5 Hz` throttled UI telemetry sync)
- **Lucide React `0.511`** (iconography)
- **Canvas2D API** (zero-render `perceptionBus` overlays, quadratic Bézier Air Canvas)
- **Web Storage — IndexedDB** (with automatic in-memory fallback for tests/private browsing)
- **Google Fonts** (`Inter`, `JetBrains Mono` with system font fallback offline)

### Computer Vision & Signal Processing
- **MediaPipe Tasks API (`1.2.0` Python)** & **`@mediapipe/tasks-vision` (`0.10.22-rc`, WASM)**
- **OpenCV `5.0.0.93`** (`opencv-python` & `opencv-contrib-python` — DirectShow capture, flipping, ROI blending)
- **NumPy `2.5.4`** (vectorized image/landmark operations)
- **Local Pretrained Models:** `hand_landmarker.task` (7.82 MB), `blaze_face_short_range.tflite` (230 KB)
- **Custom Signal-Processing Modules:** `OneEuroFilter` (`-83.6%` jitter, `2×` step speed vs EMA), `HandIdentityTracker`, 3D thumb angle/abduction consensus, palm-normalized temporal swipe recognizer, `k-NN (k=3)` & `Nearest-Centroid` 63-D classifiers, `LIVE_LANDMARK_TTL_MS = 320 ms` freshness guard

### Development Tooling
- **ESLint `9`** + `typescript-eslint` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh`
- **TypeScript Project References** (`tsc -b`, `tsc --noEmit`)
- **Node.js `22.x` / npm** (`package-lock.json` committed; locally verified on Node `v26.13.0` / npm `11.20.0`)
- **Shared Cross-Language Contracts** (`shared/` JSON Schema, gesture specs, 21-point fixtures)

### Testing & Quality Assurance
- **Python `unittest`** (standard library) + **`pytest` `9.1.1`** + **`pip check`** + `compileall` (`QT_QPA_PLATFORM=offscreen` in CI)
- **Vitest `3.2`** + **Testing Library (`@testing-library/react`, `jest-dom`)** + **`jsdom`**
- **Playwright `1.52`** (Chromium E2E, mobile `390×844` layout, reduced motion, reload persistence, network privacy assertions)

### Deployment & CI/CD
- **GitHub Pages** (`.github/workflows/deploy-pages.yml` — live at `https://spandana-dev2005.github.io/floravision-ai/`)
- **GitHub Actions CI** (`.github/workflows/ci.yml` — `windows-latest` Python job + `ubuntu-latest` Web job with `dist/` model/WASM checks)
- **Vercel** (`web/vercel.json` — SPA rewrites excluding `/wasm`, `/models`, `/assets`, `/icons`; `application/wasm` MIME & immutable cache headers; `Permissions-Policy: camera=(self)`)

---

## System Architecture

```mermaid
flowchart TB
    Shared["shared/ JSON Contracts<br/>(gesture-rule.schema.json, specs, fixtures)"]

    subgraph Web["FloraVision Web (React 19 + TypeScript + WASM)"]
        CamW["Un-mirrored Webcam Video<br/>(requestVideoFrameCallback)"]
        Down["Offscreen Canvas Downscale<br/>(384 / 512 / 768px @ 30Hz)"]
        MPW["MediaPipe Tasks Vision<br/>(HandLandmarker + Lazy BlazeFace)"]
        Norm["Mirror + L/R Flip · Track IDs<br/>One Euro Filter · 3D Thumb Consensus"]
        Bus["perceptionBus<br/>(Zero-Render Pub-Sub + 320ms TTL)"]
        FSM["GestureEventEngine<br/>(FSM + Swipes + Release Gate)"]
        UI["6 Studio Modules<br/>(Vision · Control · Creative · AR · Auto · Intel)"]
        IDB["IndexedDB<br/>(Rules, Profiles, Calibration, Coord Logs)"]
    end

    subgraph Desktop["FloraVision Studio (Python 3.15 + PySide6)"]
        CamD["OpenCV CameraManager<br/>(QThread Worker + DirectShow)"]
        MPD["MediaPipe Tasks Python<br/>(Hand + BlazeFace Models)"]
        Core["FeatureController · HandIdentity<br/>ROI FlowerEffects · Thread-Safe AirCanvas"]
        VM["VirtualMouse (Windows-Only)<br/>(Dry-Run Default + FAILSAFE + Hotkey)"]
        Qt["PySide6 Desktop UI<br/>(8 Native Modes)"]
    end

    Shared -. "Contract Tests + Runtime" .-> Norm
    Shared -. "Contract Tests" .-> Core

    CamW --> Down --> MPW --> Norm --> Bus
    Bus --> UI
    Bus --> FSM --> UI
    UI <--> IDB

    CamD --> MPD --> Core --> Qt
    Core --> VM
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for engineering tradeoffs (e.g., why `perceptionBus` decouples display FPS from React renders, why `320 ms` TTL eliminates floating phantom flowers, and why OS cursor control stays desktop-exclusive).

---

## Project Folder Structure

```text
floravision-ai/
├── .github/workflows/
│   ├── ci.yml                         # Windows Python + Ubuntu Web CI pipelines
│   └── deploy-pages.yml               # GitHub Pages build & deploy workflow
├── assets/
│   ├── flowers/                       # Procedural asset docs
│   ├── models/                        # hand_landmarker.task & blaze_face_short_range.tflite
│   └── ui/                            # Desktop icons & SVG branding
├── config/
│   └── settings.py                    # Desktop configuration & feature metadata
├── docs/screenshots/                  # Verified v5.2 Chromium captures (01–10)
├── shared/
│   ├── gesture-specifications/        # gestures.json
│   ├── schemas/                       # gesture-rule.schema.json
│   └── test-fixtures/                 # landmark-fixtures.json (shared Python & TS)
├── src/                               # FloraVision Studio (Desktop Python)
│   ├── camera/camera_manager.py
│   ├── core/{feature_controller,logging_config}.py
│   ├── effects/flower_effects.py
│   ├── features/{air_canvas,virtual_mouse,virtual_painter}.py
│   ├── gestures/{finger_counter,gesture_recognizer}.py
│   ├── tracking/{face_detector,finger_counter,hand_identity,hand_tracker}.py
│   └── ui/{guide_widget,header_widget,main_window,preview_widget,theme}.py
├── tests/                             # 155 Python unittest + contract tests
├── web/                               # FloraVision Web (React + TypeScript + Vite)
│   ├── public/{icons,models}/         # SVG logo & local MediaPipe models (wasm copied on build)
│   ├── scripts/copy-wasm.mjs          # Copies @mediapipe/tasks-vision WASM into public/wasm
│   ├── src/
│   │   ├── app/store.ts               # Zustand state & IndexedDB hydration
│   │   ├── characters/                # Companion meshes & animation state machine
│   │   ├── components/                # CameraAlignedStage, WebGL fallback/error boundary
│   │   ├── gestures/                  # 3D thumb consensus, FSM, swipes, k-NN/Centroid, recorder
│   │   ├── interaction/ruleEngine.ts  # Allowlisted WHEN -> DO schema validator
│   │   ├── landing/                   # HeroHandScene (R3F) & LandingPage (GSAP)
│   │   ├── scenes/                    # Optional lazy 3D Gesture Garden & botanical shapes
│   │   ├── storage/localDb.ts         # IndexedDB + in-memory fallback
│   │   ├── studio/                    # 6 Studio modules + StudioShell
│   │   ├── styles/tokens.css          # Dark navy/violet/cyan design tokens & 3x2 mobile grid
│   │   └── vision/                    # BrowserHandEngine, perceptionBus, One Euro, mapping
│   ├── tests/
│   │   ├── e2e/floravision.spec.ts    # 5 Playwright Chromium E2E & privacy tests
│   │   └── unit/                      # 7 Vitest suites (36 tests)
│   ├── eslint.config.js
│   ├── package.json / package-lock.json
│   ├── playwright.config.ts
│   ├── vercel.json                    # SPA rewrites (excluding /wasm) + security headers
│   └── vite.config.ts
├── LICENSE                            # MIT License (original FloraVision AI code only)
├── licenses/                          # Full third-party license texts & LGPL relinking guide
├── FloraVision.spec                   # Optional PyInstaller --onedir spec
├── launch_flora.bat / setup_windows.bat
├── main.py                            # Desktop entry point
├── requirements.txt / requirements-lock.txt
├── ARCHITECTURE.md · BENCHMARKS.md · CHANGELOG.md · CONTRIBUTING.md
├── DEMO_GUIDE.md · DEVELOPMENT_PROGRESS.md · HANDOVER.md
└── PRIVACY.md · SECURITY.md · TEST_REPORT.md · THIRD_PARTY_NOTICES.md · USER_GUIDE.md
```

---

## Installation & Execution

### Option 1 — Run Online (Zero Setup)
Open **[https://spandana-dev2005.github.io/floravision-ai/](https://spandana-dev2005.github.io/floravision-ai/)** in Chrome or Edge.

### Option 2 — FloraVision Web Locally (`web/`)
**Prerequisites:** Node.js 20+ (CI uses `22.x`; verified locally on Node `v26.13.0` / npm `11.20.0`).

```bash
git clone https://github.com/spandana-dev2005/floravision-ai.git
cd floravision-ai/web
npm ci
npm run dev       # http://localhost:5173 (predev copies MediaPipe WASM automatically)
```

Production build & preview:
```bash
npm run build     # Copies WASM + models + icons into web/dist/
npm run preview   # Serves web/dist/ locally
```

### Option 3 — FloraVision Studio Desktop (Windows, `main.py`)
**Prerequisites:** Windows 10/11, Python 3.11–3.15 (verified locally on Python `3.15.0`).

```powershell
git clone https://github.com/spandana-dev2005/floravision-ai.git
cd floravision-ai
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
```
Or run `setup_windows.bat` once, then double-click `launch_flora.bat`.

---

## Privacy & Camera Processing

- **100% Local On-Device Processing:** Both editions run MediaPipe models locally (`hand_landmarker.task` & `blaze_face_short_range.tflite`). Zero video frames, audio streams, or biometric identifiers leave your device.
- **Explicit Consent Only:** The web landing page never requests webcam access. Camera permission triggers only when clicking **Enable Camera** inside the studio, and tracks stop cleanly on **Stop Camera**, **Home**, or unmount.
- **Verified Zero Uploads:** Playwright network assertions confirm `externalUrls === []` across all 5 E2E tests (only optional `fonts.googleapis.com` / `fonts.gstatic.com` fonts outside the app origin, falling back cleanly when offline).
- **Opt-In Coordinate-Only Recording:** Manual start/stop in **Vision Studio** stores normalized 21-point coordinates and relative timestamps only (no images/video), capped at 450 frames. Wipe all IndexedDB data anytime via **Intelligence Lab → Clear All Local Data**.
- **Safe Automation & Desktop Failsafes:** Web automation starts disarmed and only allows actions in `ACTION_REGISTRY`. Desktop `VirtualMouse` enforces `Disarmed` + `Dry-Run Preview` defaults, 2-second countdown, `pyautogui.FAILSAFE = True`, `Esc`, and global `Ctrl+Shift+F12`.

Full details: [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

---

## Testing, Benchmarks & CI/CD

*Clearly distinguishing automated/synthetic/browser tests from physical webcam testing:*

### Automated Verification Results
| Suite | Command | Result | Scope |
| :--- | :--- | :--- | :--- |
| Desktop Python | `.\.venv\Scripts\python.exe -m unittest discover -s tests -q` | **`155/155` passed** (`6.868s`) | Offline tracking, ROI effects, Air Canvas, Virtual Mouse failsafe, shared JSON contracts |
| Python Integrity | `.\.venv\Scripts\python.exe -m pip check` | **Clean** | Dependency graph |
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | **0 errors** | Strict TS |
| ESLint | `npm run lint` | **0 errors, 0 warnings** | Hooks & TS rules |
| Vitest | `npm run test` | **7 files, `36/36` passed** | Handedness flip, `contain`/`cover`, One Euro, 3D thumb, `320 ms` TTL, `30 Hz` presets, L+R 10f, `k-NN`/Centroid rejection |
| Production Build | `npm run build` | **`2229` modules (`41.38 MB` dist)** | Asset probe verified `application/wasm` & binary model MIME responses |
| Playwright E2E | `npm run e2e -- --workers=1 --trace=off` | **`5/5` passed (exit `0`)** | 3D hero, animated pipeline, 6 modules, IDB reload persistence, `NotAllowedError` sync, `390×844` `3×2` tabs, reduced motion, zero external uploads |
| Physical Webcam (Desktop Standalone EXE) | Owner manual test (2026-12-27) | **Owner-Confirmed** | Live physical webcam + all 8 desktop features verified manually by owner *(distinct from automated agent tests)* |
| Physical Webcam (Web Edition) | Manual ([DEMO_GUIDE.md](DEMO_GUIDE.md)) | **Optional / Pending** | Post-v5.2 browser `p50/p95 ms` capture |

### Selected Verified Benchmarks ([BENCHMARKS.md](BENCHMARKS.md))
- **Desktop ROI Speedups (`1280×720` BGR, Python `3.15` / OpenCV `5.0`):** `apply_fingertip_blossoms` `52.86 → 2.95 ms` (`~17.9×`), empty `AirCanvas` skipped (`0.001 ms`), active bbox `57.97 → 3.43 ms` (`~16.7×`), tilted `apply_floral_crown` `29.68 → 9.87 ms` (`3.0×`).
- **One Euro vs Fixed EMA (`20 Hz` synthetic signal):** RMS jitter `0.02100 → 0.00345` (`-83.6%`), reaching `90%` step response **`2×` faster** (`4` frames / `200 ms` vs `8` frames / `400 ms`).
- **User-Observed Laptop Telemetry (*screenshots, NOT controlled lab runs*):** v5.0 (`1280×720`: `162.6 ms`, `~6–10` disp FPS, misleading `366` drops) → v5.1 Balanced (`512×288`, GPU: **`35 ms` p50**, `100 ms` p95, **`~44` disp FPS**, `~15` infer FPS, `40` drops). Post-v5.2 `30 Hz` fix re-check pending.

### CI/CD Pipelines
- **[ci.yml](.github/workflows/ci.yml):** Runs `desktop-python` (`windows-latest`, Python `3.13`, `pip check`, `compileall`, offscreen `unittest`) and `web-frontend` (`ubuntu-latest`, Node `22`, `npm ci`, `typecheck`, `lint`, `vitest`, `build`, and `dist/` model/WASM verification) on `main`, `master`, and `floravision-5-2`.
- **[deploy-pages.yml](.github/workflows/deploy-pages.yml):** Builds `web/` with `VITE_BASE_PATH='./'` and deploys to GitHub Pages whenever `web/**` or `shared/**` changes on `main`/`master` (or via manual dispatch).
- **[web/vercel.json](web/vercel.json):** Configured for one-click Vercel deployment (`Root Directory: web`, `Include source files outside Root Directory: ON`, `/wasm` rewrite exclusion, `application/wasm` MIME & immutable caching headers).

---

## Known Limitations & Future Enhancements

### Current Limitations
- **Post-v5.2 physical webcam confirmation:** Curtain/no-hand fade-out check, live `30 Hz` `p50/p95 ms` & `Cam Dropped` metrics, and desktop `Ctrl+Shift+F12` test await final manual hardware verification ([DEMO_GUIDE.md](DEMO_GUIDE.md)).
- **Static pose trainer scope:** `k-NN (k=3)` and `Nearest-Centroid` classify static poses only (not deep learning or temporal motion); no multi-user real-webcam confusion matrix yet.
- **Single-camera depth:** Interactions operate in normalized 2D screen space and relative palm scale rather than metric 3D reconstruction.
- **Browser sandbox:** OS cursor control (`VirtualMouse`) remains Windows desktop-exclusive.
- **Media demo:** Static verified Chromium PNGs only (no recorded GIF/MP4 hero reel committed yet).
- **Licensing & redistribution:** Original FloraVision AI code is licensed under the **[MIT License](LICENSE)** (`Copyright (c) 2026 Spandana Hiremath`). Third-party components, AI models, and runtime binaries remain under separate upstream licenses (Apache-2.0 MediaPipe/OpenCV, LGPLv3 PySide6/Qt6, LGPLv2.1+ FFmpeg, and GSAP `3.15.1` Standard `"no charge"` license) — full texts and LGPL relinking notes are in [`licenses/`](licenses/) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Unresolved binary redistribution notes (e.g., FFmpeg source/build flags, unsigned EXE) are disclosed there honestly.

### Planned Future Enhancements
- Collect real-user multi-pose confusion matrices (left/right, varied lighting & skin tones) for `k-NN (k=3)` vs `Nearest-Centroid`.
- Record a short WebM/GIF demonstration reel of the holographic 3D hero and live touchless presentation workflow.
- Add optional temporal sequence classifier (e.g., DTW over normalized trajectories) for custom motion gestures.
- Finalize `v5.2.0` release tag and optional Vercel production mirror once final compliance checks and release approvals are complete.
- Standalone signed Windows installer built from `FloraVision.spec` (after reviewing PySide6 LGPLv3 compliance).

---

## Developer & Author

- **Author:** **Spandana** (`@spandana-dev2005`)
- **GitHub Profile:** https://github.com/spandana-dev2005
- **Repository:** https://github.com/spandana-dev2005/floravision-ai
- **Live Website:** https://spandana-dev2005.github.io/floravision-ai/

Contributions, bug reports, and suggestions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

---

<div align="center">

*Built with Python, PySide6, OpenCV, MediaPipe, React, TypeScript, Three.js, and privacy-first computer vision.*

**Honest Release-Candidate Quality Score: `91 / 100`** *(see [TEST_REPORT.md](TEST_REPORT.md) & [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) for verified evidence and remaining manual checks).*

</div>
