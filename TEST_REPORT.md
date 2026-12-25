# FloraVision AI 5.0 — Test Report

**Date:** 2026-12-25  
**Branch:** `floravision-5` (branched from `floravision-4` `c864b52`; `floravision-3` `01af5fa` and desktop `master` `db967d0` preserved intact)

---

## Automated Verification Summary

### Desktop Edition (`FloraVision Studio`, Python `3.15.0` `.venv`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests -q` | **155/155 passed (0 failed, 0 skipped)** | 6.368s | Includes 154 baseline tests + shared JSON fixture contract test |
| `.\.venv\Scripts\python.exe -m pip check` | **No broken requirements found** | — | Clean dependency graph |

### Web Edition (`FloraVision Web v5.0.0`, Node `v26.13.0` / npm `11.20.0`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0 errors** | — | Strict TypeScript |
| `npm run lint` (`eslint src tests`) | **0 errors, 0 warnings** | — | Clean hooks & TS rules |
| `npm run test` (`vitest run`) | **5 files, 26/26 passed** | 7.81s | Handedness flip, `contain`/`cover` round-trip, BlazeFace mirror, One Euro jitter benchmark, `isDrawingPose`, relaxed-thumb, Swipe L/R & Pinch+Release, release-gated Open Palm (40/40 fix), calibration, `k-NN (k=3)` vs Nearest-Centroid, privacy-safe recorder |
| `npm run build` (`vite build`) | **Succeeded (2222 modules)** | 15.99s | Initial JS `34.53 kB` (`12.06 kB` gzip); Three.js + MediaPipe + Garden lazy-loaded |
| `npm run e2e -- --workers=1` (Playwright Chrome) | **3/3 passed (0 console/page errors)** | 38.6s | Landing + all 6 modules + fixture replay + JSON rejection + k-NN trainer (`28.1s`), mocked `NotAllowedError` (`4.6s`), mobile `390×844` overflow ≤ `2px` (`1.9s`) |

---

## Visual QA Fixes Applied (v5.0)
- **Pass 1 (11 rendered screenshots):** Caught missing first-frame paint on hero 21-landmark constellation (`draw(performance.now())` now called synchronously), mobile `390×844` camera button overlap inside Vision Studio (removed duplicate button, raised mobile stage `min-height: 360px` + `padding-top: 56px`), and pale `#dfe9df` sky clashing inside dark AR Garden (updated to `#0e172a`).
- **Pass 2:** Re-inspected `01-v5-landing-hero.png`, `03-v5-vision-studio.png`, `07-v5-ar-garden-demo.png`, and `11-v5-mobile-vision.png` — crisp, zero overlap, accurate telemetry (`N/A` for inactive camera metrics).

---

## Physical Hardware Verification Status
- **Automated / synthetic / mocked / visual checks:** Passed.
- **Physical webcam & live OS cursor checks:** **NOT executed by agent** (no webcam/live desktop input access). Release verdict: **Ready for manual acceptance testing**.
