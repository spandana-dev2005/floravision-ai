# FloraVision AI 5.2 — Intelligent Touchless Interaction Platform

> **Real-time computer vision, intelligent gesture recognition, and creative interaction — processed 100% locally on your device.**

FloraVision AI is a **privacy-first, cross-platform touchless interaction platform** demonstrating real-time computer vision, human-computer interaction (HCI) engineering, event-driven architecture, and measurable signal-processing performance — with **zero cloud inference, zero logins, zero analytics, and zero raw video uploads**.

It ships as **two connected editions** sharing language-independent JSON schemas and normalized 21-point landmark fixtures (`shared/`):

1. **FloraVision Web (`web/`)** — Browser-based dark engineering studio with **6 coherent modules** (React 19, TypeScript, Vite 6, `@mediapipe/tasks-vision` WASM, Canvas2D, GSAP ScrollTrigger, IndexedDB, lazy Three.js/R3F).
2. **FloraVision Studio (`main.py`, Windows)** — Native desktop application with **8 vision/interaction modes**, including **Face Detection & Floral Crown** and **Desktop-Exclusive Safe Virtual Mouse** (Python 3.15, PySide6, OpenCV, MediaPipe Tasks, PyAutoGUI).

> **Live demo URL:** *Not deployed yet — `web/vercel.json` and `.github/workflows/` are release-ready pending owner approval.*  
> **Release status:** **Release Candidate (`v5.2.0`)** — all automated suites, production asset/routing checks, live network privacy checks, and Chromium visual QA passed. Controlled post-v5.2 physical webcam verification remains pending manual run via [DEMO_GUIDE.md](DEMO_GUIDE.md).

---

## Real-World Applications

- **Touchless Presentations & Classrooms:** Advance/reverse slide decks hands-free with normalized `Swipe Left / Right` gestures and explicit arm/disarm safety.
- **Sterile & Kiosk Spatial Interfaces:** Pinch-grab and reposition workflow nodes without touching shared surfaces.
- **Creative Digital Art & Live Demos:** Air-draw neon, rainbow, particle, or arc-length floral curves with transparent PNG export.
- **Personalized Accessibility Gestures:** Train custom 63-D static poses locally (`k-NN k=3` vs `Nearest-Centroid`) with competing-negative rejection and IndexedDB persistence.
- **Assistive Desktop Cursor Control (Windows Edition):** Dry-run-by-default safe OS virtual mouse with global `Ctrl+Shift+F12` emergency stop.

---

## Actual Rendered Screenshots (v5.2 Chromium Captures)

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

## Features

### FloraVision Web (`web/` — 6 Studio Modules)
| Module | Capabilities |
| :--- | :--- |
| **A. Vision Studio** | Mirrored 21-point hand tracking, handedness-corrected L/R IDs, 0–10 fingers with 3D thumb angle/abduction consensus, `384 / 512 / 768px` offscreen inference presets (`30 Hz` target), `rVFC` real dropped-frame tracking, rolling **`p50 / p95 ms`**, One Euro smoothing, lazy BlazeFace detection, calibration, fixture replay, and opt-in coordinate-only recording. |
| **B. Gesture Control** | Direct **Enable Touchless Control / Swipe Control ON (Click to Stop)** toggle, 5-slide presentation deck (`Swipe Right` / `Swipe Left`), **Spatial Pipeline Arrangement** pinch-drag board (auto-releases on tracking loss), and honest boundary docs for desktop-exclusive OS cursor control. |
| **C. Creative Studio** | High-frequency `perceptionBus`-driven Air Canvas (`15–30 Hz` live cadence + `180 ms` TTL watchdog), **quadratic Bézier midpoint smoothing**, `Classic`, `Neon`, `Floral`, `Particle`, and `Rainbow` brushes, Eraser, Undo/Redo (30 steps), inline Clear confirmation, transparent PNG export, clear state banners, brush preview pill, and camera backdrop opacity slider (`10%–90%`). |
| **D. AR Experiences** | **Flower Fingers**, EMA-smoothed tilt-aligned **Floral Crown**, **Butterflies**, **Stars**, optional companions (**Bloom**, **Sprout**, **Lumi**, **Nimbus**), and optional **3D Gesture Garden** — protected by **`320 ms` TTL expiry**, zero phantom live fallback, and graceful `220 ms` fade-out on tracking loss. |
| **E. Automation Lab** | Disarmed-by-default `WHEN → DO` workflow builder supporting static poses, `Pinch`, temporal **Swipes**, and saved custom profiles; allowlisted actions only; cooldowns; conflict alerts; release-gated discrete triggers; IndexedDB persistence; schema-validated JSON I/O; execution history. |
| **F. Intelligence Lab** | Guided **8-step static pose trainer** (`Name → Preview → Positives → Negatives → Train → Evaluate → Test Live → Saved`), live 21-point SVG preview, **k-NN (`k = 3`)** vs **Nearest-Centroid** on 63-D normalized vectors, explicit `[LIVE]`/`[SYNTHETIC]` labels, unknown rejection, and **IndexedDB reload persistence**. |

### FloraVision Studio (`main.py` — 8 Native Desktop Modes, Windows)
1. **Hand Tracking** (mirrored MediaPipe Tasks VIDEO mode)
2. **Finger Counting** (0–10 fingers across persistent hand IDs)
3. **Flower Fingers** (ROI-optimized procedural blossoms)
4. **Face Detection & Floral Crown** (BlazeFace tilt-aligned crown)
5. **Gesture Recognition** (smoothed static classification)
6. **Air Canvas** (thread-safe worker-owned canvas + dirty-bbox alpha blending)
7. **Flower Magic Effects** (delta-time petals & blossoms)
8. **Virtual Mouse (Desktop-Exclusive)** (`Disarmed` & `Dry-Run Preview` defaults, 2s countdown, `pyautogui.FAILSAFE = True`, `Esc` + global `Ctrl+Shift+F12` emergency stops)

---

## Technology Stack

| Layer | FloraVision Web (`web/`) | FloraVision Studio (Root Python) |
| :--- | :--- | :--- |
| **Language / Runtime** | TypeScript 5.8, React 19, Vite 6.4 | Python 3.15 (CI tested on 3.13) |
| **Computer Vision** | `@mediapipe/tasks-vision` (WASM + WebGL GPU/CPU fallback) | MediaPipe Tasks API, OpenCV 5.0, NumPy 2.5 |
| **Models (Local)** | `hand_landmarker.task` (7.82 MB), `blaze_face_short_range.tflite` (230 KB) | Same local models in `assets/models/` |
| **Rendering / Motion** | Canvas2D, Three.js / React Three Fiber / Drei, GSAP + ScrollTrigger | PySide6 (Qt6), Pillow, procedural ROI compositing |
| **State & Storage** | Zustand 5, IndexedDB (with in-memory fallback) | `QThread` worker, thread-safe command queues |
| **Desktop Automation** | *Browser-sandboxed (not available in Web)* | PyAutoGUI (`FAILSAFE = True`) |
| **Testing & CI** | Vitest 3, Testing Library, Playwright (Chrome), ESLint 9 | `unittest`, `pytest`, `pip check`, GitHub Actions |

---

## System Architecture

```text
                       ┌──────────────────────────────────┐
                       │             shared/              │
                       │  • schemas/gesture-rule.schema   │
                       │  • gesture-specifications/*.json │
                       │  • test-fixtures/landmark-*.json │
                       └────────┬────────────────┬────────┘
                                │                │
              Contract tests    ▼                ▼   Contract tests + runtime
   ┌───────────────────────────────┐  ┌────────────────────────────────┐
   │  FloraVision Studio (Python)  │  │   FloraVision Web (TypeScript) │
   │  QThread + OpenCV + MediaPipe │  │  rVFC → Offscreen 384–768px    │
   │  8 Native Modes + OS Mouse    │  │  perceptionBus (320ms TTL)     │
   └───────────────────────────────┘  │  6 Studio Modules + IDB        │
                                      └────────────────────────────────┘
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for full signal-pipeline details, mirroring/handedness fixes (`x' = 1 - x` + `Left ↔ Right`), One Euro tuning, and engineering tradeoffs.

---

## Installation & Launch Instructions

### 1. Clone & Prerequisites
- **Web:** Node.js 20+ (verified on Node `v26.13.0` / npm `11.20.0`)
- **Desktop (Windows):** Python 3.11–3.15 (verified on Python `3.15.0`)

### 2. FloraVision Web (`web/`)
```bash
cd web
npm ci
npm run dev      # Starts http://localhost:5173 (copies MediaPipe WASM automatically)
```
Production build & local preview:
```bash
npm run build    # Copies WASM + models + icons into web/dist/
npm run preview  # Serves web/dist/ locally
```

### 3. FloraVision Studio Desktop (Windows, `main.py`)
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
# Or double-click launch_flora.bat (after running setup_windows.bat once)
```

---

## Verified Performance Benchmarks

*Zero fabricated metrics. Clearly separating reproducible synthetic/desktop measurements from user-observed laptop telemetry.*

### Desktop ROI Rendering (`1280×720` BGR, Python `3.15.0` / OpenCV `5.0.0.93`)
| Workload | Before (v0.1.0) | After (v0.2.0+) | Speedup |
| :--- | ---: | ---: | ---: |
| `FlowerEffects.apply_fingertip_blossoms` (10 tips) | 52.86 ms | **2.95 ms** | **~17.9×** |
| `AirCanvas.process_frame` (empty canvas) | 54.95 ms | **0.001 ms** | **Skipped** |
| `AirCanvas.process_frame` (500×300 stroke bbox) | 57.97 ms | **3.43 ms** | **~16.7×** |
| `FlowerEffects.apply_floral_crown` (384 px tilted face) | 29.68 ms | **9.87 ms** | **3.0×** |
| `FlowerEffects.apply_petal_particles` (80 petals) | 4.98 ms | **1.12 ms** | **4.4×** |

### Signal Smoothing (`One Euro` vs `Fixed EMA`, `20 Hz` synthetic signal)
- **RMS jitter reduction:** `0.02100 → 0.00345` (**`-83.6%`**), reaching `90%` step response in **`4` frames (`200 ms`, `2×` faster)** than fixed EMA (`8` frames / `400 ms`).

### User-Observed Laptop Webcam Telemetry (*screenshot observations, NOT controlled lab runs*)
- **v5.0 (`1280×720`):** `162.6 ms` latency, `~6–13` infer FPS, `~6–10` display FPS, `366` drops *(misleading elapsed-time counter)*.
- **v5.1 Balanced (`512×288`, GPU):** **`35 ms` p50**, `100 ms` p95, `~15` infer FPS (`8–15` across modules), **`~44` display FPS** (`38–44`), `40` drops *(included `24 Hz` beat-skip halving, fixed to `30 Hz` in v5.2)*.
- **v5.2 post-fix laptop telemetry:** *Pending user re-check via [DEMO_GUIDE.md](DEMO_GUIDE.md).*

### Production Web Bundle (`web/dist`, `2229` modules)
- Initial JS: `index.js` `38.73 kB` (`13.08 kB` gzip), `index.css` `8.83 kB` (`2.54 kB` gzip), `webglSupport.js` `4.00 kB`, `motion-vendor.js` `115.42 kB` (`45.63 kB` gz), `react-vendor.js` `252.73 kB` (`77.73 kB` gz).
- Lazy JS: `HeroHandScene.js` `10.59 kB` (`3.33 kB` gz), `StudioShell.js` `105.16 kB` (`31.89 kB` gz), `mediapipe-vendor.js` `136.71 kB` (`40.87 kB` gz), `GestureGarden.js` `27.28 kB` (`7.89 kB` gz), `three-vendor.js` `882.88 kB` (`237.88 kB` gz).

Full breakdown in [BENCHMARKS.md](BENCHMARKS.md).

---

## Test Results

*Distinguishing automated/synthetic/browser tests from physical webcam testing:*

- **Automated Desktop Python (`unittest`):** **`155/155` passed**, `pip check` clean (offline model + contract + safety failsafe tests).
- **Automated Web Checks:** `tsc --noEmit` (**0 errors**), `eslint src tests` (**0 errors, 0 warnings**), Vitest (**7 files, `36/36` passed**), Vite build (**`2229` modules**).
- **Browser E2E & Visual QA (Playwright Chrome, `--workers=1 --trace=off`):** **`5/5` passed (exit `0`)** — holographic 3D hero + animated pipeline, Vision/Control/Creative/AR workflows, Automation JSON rejection + Intelligence Lab IndexedDB reload persistence + round-trip cleanup, mocked `NotAllowedError` permission denial, and mobile `390×844` `3×2` unclipped tabs + reduced motion.
- **Physical Webcam Testing (v5.2):** **NOT executed by automated suite.** Manual 9-item verification checklist in [DEMO_GUIDE.md](DEMO_GUIDE.md).

---

## Privacy & Security

- **100% On-Device Inference:** Verified by Playwright network monitoring (`externalUrls === []` across all 5 E2E tests; only optional `fonts.googleapis.com` / `fonts.gstatic.com` fonts outside `127.0.0.1`).
- **Explicit Camera Permission:** Never requested on landing load; released cleanly on **Stop Camera**, **Home**, or unmount.
- **Opt-In Coordinate-Only Recordings:** Zero raw image/video storage; wipe anytime via **Intelligence Lab → Clear All Local Data**.
- **Safe Automation:** Web rules disarmed by default and strictly allowlisted; desktop Virtual Mouse enforces `Dry-Run`, 2s countdown, `pyautogui.FAILSAFE = True`, `Esc`, and `Ctrl+Shift+F12`.
- **Clean Repository:** Worktree and full Git history scanned (`0` secrets, `0` personal Windows paths, `0` tracked `.venv`/`dist`/`wasm`/`node_modules`). See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

---

## Known Limitations

- Post-v5.2 physical laptop webcam verification (`30 Hz` FPS/drops, curtain no-hand test, live swipes) awaits final user run.
- No multi-user real-webcam confusion matrix yet for `k-NN (k=3)` vs `Nearest-Centroid` (static poses only; not deep learning).
- Single-webcam interactions are 2D screen-space/relative depth, not metric 3D reconstruction.
- OS cursor control is desktop-exclusive (Windows Python edition) due to browser sandboxing.
- No screen-recorded GIF/MP4 demo reel committed yet (static verified Chromium PNGs only).
- **License:** No `LICENSE` file assigned yet pending owner approval (**MIT License** recommended for original code; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for LGPLv3 PySide6 / GreenSock GSAP / Apache-2.0 MediaPipe notes).
