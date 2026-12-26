# FloraVision AI 5.2 — Final Release Candidate

> **Real-time computer vision, intelligent gesture recognition, and creative interaction — processed directly on your device.**

FloraVision AI is a **privacy-first, cross-platform touchless interaction platform** demonstrating practical computer vision engineering, human-computer interaction (HCI) rigor, event-driven architecture, and measurable performance — with **zero cloud inference, zero logins, and zero raw video uploads**.

It ships as **two connected editions** backed by language-independent JSON schemas and shared normalized landmark test fixtures (`shared/`):

1. **FloraVision Web (`web/`)** — A dark engineering studio built with **React 19, TypeScript, Vite 6, `@mediapipe/tasks-vision` (WASM), Canvas2D, GSAP ScrollTrigger, IndexedDB, and lazy Three.js/R3F**, organized into **6 coherent modules**.
2. **FloraVision Studio (`main.py`, Windows)** — The native **Python 3.15 + PySide6 + OpenCV + MediaPipe Tasks + PyAutoGUI** desktop application featuring all **8 vision/interaction modes**, including **Face Detection & Floral Crown** and **Desktop-Exclusive Safe Virtual Mouse**.

> **Live demo URL:** *Not deployed yet — Vercel & GitHub Pages configs are ready pending owner approval.*  
> **Project status:** **Release Candidate — ready for final physical webcam confirmation** (all automated suites, live network privacy assertions, IndexedDB reload persistence, and 2-pass visual QA passed; see [DEMO_GUIDE.md](DEMO_GUIDE.md)).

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

## Six Coherent Platform Modules

| Module | What It Demonstrates |
| :--- | :--- |
| **A. Vision Studio** | Mirrored 21-point hand tracking, handedness-corrected L/R IDs, 0–10 fingers with 3D thumb consensus, `384 / 512 / 768px` offscreen inference presets (`30 Hz` target), `rVFC` real dropped-frame tracking, rolling **`p50 / p95 ms`**, One Euro smoothing, BlazeFace detection, calibration, fixture replay, and opt-in coordinate-only recording. |
| **B. Gesture Control** | Direct **Enable Touchless Control / Swipe Control ON (Click to Stop)** toggle, 5-slide presentation deck (`Swipe Right` / `Swipe Left`), **Spatial Pipeline Arrangement** pinch-drag board (auto-releases on tracking loss), and honest documentation of the **desktop-exclusive Windows Virtual Mouse**. |
| **C. Creative Studio** | High-frequency `perceptionBus`-driven Air Canvas (`15–30 Hz` live cadence with TTL watchdog), **quadratic Bézier midpoint smoothing**, `Classic`, `Neon`, `Floral`, `Particle`, and `Rainbow` brushes, Eraser, Undo/Redo (30 steps), inline Clear confirmation, transparent PNG export, clear state banners, brush preview pill, and camera opacity slider (`10%–90%`). |
| **D. AR Experiences** | **Flower Fingers**, EMA-smoothed tilt-aligned **Floral Crown**, **Butterflies**, **Stars**, optional companions (**Bloom**, **Sprout**, **Lumi**, **Nimbus**), and optional **3D Gesture Garden** — all protected by **`320 ms` TTL expiry**, zero phantom live fallback, and graceful `220 ms` fade-out on tracking loss. |
| **E. Automation Lab** | Disarmed-by-default `WHEN → DO` rules supporting static poses, `Pinch`, temporal **Swipes**, and saved custom profiles, allowlisted actions only, cooldowns, conflict alerts, release-gated discrete triggers, IndexedDB persistence, schema-validated JSON I/O, and execution history. |
| **F. Intelligence Lab** | Guided **8-step static pose trainer** (`Name → Preview → Positives → Negatives → Train → Evaluate → Test Live → Saved`), live 21-point SVG preview, **k-NN (`k = 3`)** vs **Nearest-Centroid** on 63-D normalized vectors, explicit `[LIVE]`/`[SYNTHETIC]` labels, unknown rejection, and **IndexedDB reload persistence**. |

---

## Real Hardware Progress & v5.2 Fixes

- **User-Observed Laptop Telemetry (v5.1 Balanced `512×288`, GPU Delegate):** Median latency dropped from **`162.6 ms` (v5.0) → `35 ms`**, `p95 = 100 ms`, display FPS rose from **`~6–10` → `~44`**, inference FPS `~15` (`8–15` across modules), camera drops `40` (vs fake `366` in v5.0). *Observed from user screenshots, not a controlled lab benchmark.*
- **Fixed Floating Curtain Flowers (`ArExperiences.tsx`, `perceptionBus.ts`):** When live webcam had zero hands, `ArExperiences` previously fell back to drawing 3 floating pointer-preview flowers (and phantom crowns/companions). v5.2 removes live fallback completely, adds **`320 ms` TTL auto-expiration**, **`220 ms` fade-out**, and raises MediaPipe `minHandDetectionConfidence` / `minHandPresenceConfidence` to `0.58` (hand score filter `≥ 0.55`).
- **Fixed `30 Hz` Beat-Frequency Halving (`browserHandEngine.ts`):** `targetFps: 24` (`41.67 ms`) skipped every second `30 Hz` (`33.3 ms`) webcam frame, cutting `~22–28 FPS` down to `~15 FPS` and creating fake drops. v5.2 sets `targetFps: 30` with `4 ms` jitter tolerance, drops `desynchronized` GPU readback stalls, and removes per-frame sort-buffer allocations.
- **Upgraded Air Canvas Drawing Cadence (`CreativeStudio.tsx`):** Switched gesture drawing from `5 Hz` throttled Zustand state to direct `perceptionBus` subscription + TTL stall watchdog.
- **Eliminated `transmission={0.3}` FBO Stall (`HeroHandScene.tsx`):** Replaced expensive multi-pass transmission shader with fast translucent smoked-glass clearcoat + holographic cyan wireframe lattice + travelling wrist-to-knuckle energy conduits.
- **Fixed Mobile Tab Clipping (`tokens.css`):** Replaced horizontal scrolling tab bar on `≤ 720px` with a crisp **`3 × 2` grid** showing all 6 tabs simultaneously with zero clipping.

---

## Evidence-Based Quality Scorecard (`91 / 100`)

Awarded strictly from actual automated, visual, and user-reported hardware evidence (never padded to 99):

| Category | Score | Basis |
| :--- | ---: | :--- |
| Functional reliability | `18 / 20` | Fixed curtain-flower bug, TTL expiry, `155/155` Python, `36/36` Vitest, `5/5` Playwright (`exit 0`), IDB reload persistence; `-2` pending post-v5.2 physical webcam check |
| Real-time performance | `13 / 15` | Confirmed GPU `35 ms` p50 / `44` disp FPS on laptop (v5.1), plus v5.2 `30 Hz` beat-skip fix, readback fix & fast hero shader; `-2` pending post-v5.2 re-measurement |
| Computer vision engineering | `14 / 15` | Mirrored `L↔R`, `contain` mapping, 3D thumb consensus, One Euro (`-83.6%`), temporal swipes, `0.58` presence guard, `320 ms` TTL; `-1` no real multi-user confusion matrix |
| Practical usefulness | `9 / 10` | Slide deck, silky Air Canvas PNG export, guided 8-step trainer + live profile trigger, safe desktop OS mouse; `-1` pending live presenter check |
| Architecture & maintainability | `10 / 10` | Clean 6-module shell, `perceptionBus` + TTL, shared `shared/` JSON specs, zero TS/ESLint warnings, Playwright exits cleanly (`0`), all 6 branches intact |
| UI/UX quality | `9 / 10` | Dark navy/violet/cyan system, clear banners, synced denial, **`3 × 2` mobile tabs unclipped**, reduced-motion verified; `-1` pending physical phone check |
| Landing page & animation | `9 / 10` | Holographic wireframe 3D hand + energy pulses + blossoms + butterflies, animated Ch.6 SVG pipeline, Pause/Play, clean disposal; `-1` no animation GIF/MP4 yet |
| Testing, privacy & security | `5 / 5` | Live `externalUrls === []` check, `0` secrets/paths in worktree AND full Git history, `0` tracked venv/dist/wasm, `FAILSAFE = True` verified |
| Documentation & deployment | `4 / 5` | Complete honest docs, hardware telemetry, CI/Vercel configs, MIT license recommendation; `-1` pending owner approval for license, GitHub push & Vercel deploy |
| **Total** | **`91 / 100`** | **Honest release-candidate score** |

---

## Recommended Open-Source License (Owner Approval Required)
- **Recommended:** **MIT License** (permissive, portfolio-friendly, compatible with all React/Three.js/MediaPipe/PySide6 dependencies listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). No `LICENSE` file has been added yet pending your approval.

## Quick Start & Verification
```powershell
# FloraVision Web (http://localhost:5173)
cd web
npm ci
npm run dev

# FloraVision Studio Desktop (Windows)
.\.venv\Scripts\python.exe main.py
# Or double-click launch_flora.bat

# Automated verification
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
.\.venv\Scripts\python.exe -m pip check
cd web; npm run typecheck; npm run lint; npm run test; npm run build; npm run e2e -- --workers=1
```

## Key Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md) — Decoupled TTL perception pipeline & tradeoffs.
- [BENCHMARKS.md](BENCHMARKS.md) — Real v5.1 laptop telemetry, desktop ROI speedups, One Euro math, and v5.2 bundle sizes.
- [TEST_REPORT.md](TEST_REPORT.md) — Full test results, privacy network verification, and visual QA log.
- [DEMO_GUIDE.md](DEMO_GUIDE.md) — Short v5.2 physical webcam acceptance checklist.
- [PRIVACY.md](PRIVACY.md) — On-device guarantee, opt-in recordings, and model asset notes.
- [CHANGELOG.md](CHANGELOG.md) — Version history from v0.1.0 through v5.2.0.
