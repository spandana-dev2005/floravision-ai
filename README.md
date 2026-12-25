# 🌸 FloraVision AI 3.0 — Beyond Touch

> **Beyond Touch. Beyond Imagination.**  
> *The world is at your fingertips.*

FloraVision AI is a **privacy-first spatial AI experience** that turns ordinary webcam hand gestures into creative 3D interactions, animated companions, procedural botanical effects, air drawing, and safe touchless desktop control — with **no cloud inference, no logins, and no frame uploads**.

It ships as **two connected editions** sharing consistent branding, gesture specifications, and cross-language landmark test fixtures (`shared/`):

1. **FloraVision Web** (`web/`) — An immersive **React + TypeScript + Three.js + React Three Fiber + GSAP + MediaPipe Tasks Vision** browser experience with an editorial 3D scroll landing page, interactive **Gesture Garden**, **4 original animated companions**, **Gesture Composer** rule engine, **Web Air Canvas**, experimental **Custom Gesture Trainer**, **Developer Lab**, and full **camera-free Demo Mode**.
2. **FloraVision Studio** (root Python app) — The native **Windows PySide6 + OpenCV + MediaPipe** desktop application with all **8 live vision modes** including **Face Detection & Floral Crown** and **Desktop-Exclusive Safe Virtual Mouse**.

> **Live demo URL:** *Not deployed yet — ready for Vercel or GitHub Pages deployment (see [Deployment](#deployment)).*

---

## Screenshots (Actual Rendered Chromium Captures)

| Landing Page — The Awakening | Gesture Garden (Demo Mode) |
| :---: | :---: |
| ![FloraVision Landing Hero](docs/screenshots/01-landing-hero.png) | ![FloraVision Gesture Garden](docs/screenshots/03-studio-gesture-garden.png) |

| Original Companions Playground | Gesture Composer Rule Engine |
| :---: | :---: |
| ![Character Playground](docs/screenshots/04-studio-companions.png) | ![Gesture Composer](docs/screenshots/05-studio-gesture-composer.png) |

| Developer Lab (Genuine Telemetry & Fixture Replay) |
| :---: |
| ![Developer Lab](docs/screenshots/06-studio-developer-lab.png) |

---

## Feature Overview

### FloraVision Web (`web/`)
- **Cinematic 8-Section Landing Page:** Hero seed-to-flower awakening with pointer parallax, GSAP ScrollTrigger camera choreography, Pause/Play motion toggle (WCAG 2.2.2), reduced-motion opt-out, WebGL fallback SVG, and **Skip Intro**.
- **Original Procedural 3D Companions:** **Bloom** (white botanical spirit), **Sprout** (seedling sprite), **Lumi** (layered-wing luminous butterfly), and **Nimbus** (dew cloud spirit) powered by a delta-time animation state machine (`idle`, `look_around`, `walk`, `run`, `jump`, `wave`, `dance`, `celebrate`, `follow`, `picked_up`, `released`, `sleep`).
- **Flagship Gesture Garden:** Floating botanical island with moss rim, reflective lily pond, warm lantern, **InstancedMesh** drifting petals, butterfly swarm, raycast drag-and-drop, persistent flower storage (bounded at 40), and full mouse/keyboard/touch Demo Mode.
- **Gesture Composer:** Schema-validated `WHEN <gesture> DO <safe action>` JSON rule engine with conflict warnings, per-rule cooldowns, IndexedDB persistence, JSON export/import validation, and zero arbitrary code evaluation.
- **Web Air Canvas:** 5 brushes (`Classic`, `Neon`, `Floral`, `Particle`, `Rainbow`), 6 colors, eraser, undo/redo (bounded at 30), PNG export, and live Index-only gesture drawing.
- **Personalized Gesture Trainer *(Experimental P1)*:** Transparent nearest-centroid statistical classifier using wrist-centered, scale-normalized, handedness-mirrored 63-feature vectors with temporal train/eval split and unknown rejection threshold.
- **Developer Lab:** Real runtime metrics only (`N/A` when unavailable), 21-landmark SVG inspector, shared JSON fixture replay (`SYNTHETIC` labeled), rolling event history, and **Clear Local Data** button.
- **Real Browser Vision Engine:** Lazy-loaded `@mediapipe/tasks-vision` (`GPU` → `CPU` delegate fallback), local `hand_landmarker.task` + build-time copied WASM runtime, persistent `HandIdentityTracker`, and typed `GestureEventEngine`.

### FloraVision Studio — Desktop (`main.py`, Windows)
All 8 native modes with `FeatureController` gating and **155 passing tests**:
1. Hand Tracking • 2. Finger Counting (0–10) • 3. Flower Fingers (ROI-optimized blossoms) • 4. Flower Magic Effects (delta-time petal physics) • 5. Face Detection & Tilt-Aligned Floral Crown • 6. Gesture Recognition (6 poses, per-track smoother) • 7. Thread-Safe Air Canvas (PNG export) • 8. **Virtual Mouse *(Desktop-Exclusive)*** — Disarmed + Dry-Run default, 2s countdown, `pyautogui.FAILSAFE = True`, `Esc` & `Ctrl+Shift+F12` stops.

---

## Architecture

```text
FloraVision AI/
├── main.py                      # Desktop Python entry point (PySide6)
├── config/ & src/               # Desktop vision, effects, features, UI
├── assets/models/               # hand_landmarker.task & blaze_face_short_range.tflite
├── tests/                       # 155 Python tests (incl. shared fixture contract test)
├── shared/
│   ├── schemas/                 # gesture-rule.schema.json (JSON Schema 2020-12)
│   ├── gesture-specifications/  # gestures.json (cross-edition semantics)
│   └── test-fixtures/           # landmark-fixtures.json (shared Python/TS fixtures)
├── web/
│   ├── src/                     # React, TypeScript, R3F, Drei, GSAP, Zustand, MediaPipe
│   ├── public/models/           # Local hand_landmarker.task (WASM copied at build time)
│   ├── tests/                   # Vitest unit tests + Playwright Chromium E2E
│   └── vercel.json              # Static SPA deployment config
├── .github/workflows/           # CI (Python + Web) & GitHub Pages deployment
└── docs/screenshots/            # Verified rendered Chromium captures
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for concurrency, optimization, and cross-language contract details.

---

## Quick Start

### 1. FloraVision Web (Browser)
```bash
cd web
npm ci
npm run dev
```
Open the shown localhost URL. Camera permission is **never** requested on load; explore immediately in Demo Mode or click **Enable Live Camera** inside Studio.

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
# Desktop Python (155 tests incl. cross-language fixtures)
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
.\.venv\Scripts\python.exe -m pip check

# Web (TypeScript + ESLint + Vitest + Vite Build + Playwright E2E)
cd web
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e
```

See [TEST_REPORT.md](TEST_REPORT.md) for actual measured bundle sizes, synthetic rendering benchmarks, and test results.

---

## Deployment

- **Vercel:** Import the repository with **Root Directory** set to `web` — [web/vercel.json](web/vercel.json) configures SPA rewrites and `Permissions-Policy: camera=(self)`.
- **GitHub Pages:** Enable **Settings → Pages → Source: GitHub Actions**; `.github/workflows/deploy-pages.yml` builds and publishes `web/dist` automatically.
- *Note:* Static hosting serves **FloraVision Web** only. The native Python **FloraVision Studio** (including OS Virtual Mouse) runs locally on Windows.

---

## Privacy & Limitations

- All webcam inference runs **100% locally** on-device; nothing is uploaded or recorded automatically.
- Browser code **cannot** control the OS cursor; Virtual Mouse remains desktop-exclusive.
- Single-webcam interactions use planar raycasting and relative landmark depth (not metric 3D reconstruction).
- Custom Gesture Trainer uses a lightweight nearest-centroid classifier (not a deep neural network).
- Physical webcam & live OS cursor tests require manual execution via [DEMO_GUIDE.md](DEMO_GUIDE.md).
- No open-source license has been assigned yet; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for dependency attributions.
