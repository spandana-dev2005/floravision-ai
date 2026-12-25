# FloraVision AI 3.0 — Test & Performance Report

**Date:** 2026-12-25  
**Release:** `v3.0.0 — Beyond Touch` (branch `floravision-3`, desktop `v0.2.0` baseline preserved on `master` `db967d0`)

---

## Automated Verification Results

### Desktop Edition (`FloraVision Studio`, Python `3.15.0` `.venv`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests -q` | **155 ran — 155 passed, 0 failed, 0 errors, 0 skipped** | 1.70s | Includes 154 baseline tests + 1 cross-language shared JSON fixture contract test |
| `.\.venv\Scripts\python.exe -m pip check` | **No broken requirements found** | — | Clean dependency graph |

### Web Edition (`FloraVision Web`, Node `v26.13.0` / npm `11.20.0`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0 errors** | — | Strict TypeScript |
| `npm run lint` (`eslint src tests`) | **0 errors, 0 warnings** | — | Clean React Hooks + TS lint |
| `npm run test` (`vitest run`) | **3 files, 12 passed, 0 failed** | 2.41s | Shared fixture parity, normalization, hand IDs, gesture events, rules, FSM, custom trainer, store bounds |
| `npm run build` (`vite build`) | **Succeeded (2219 modules)** | 6.25s | Code-split lazy chunks + local WASM staging |
| `npm run e2e` (Playwright, Desktop Chrome 1440×900, SwiftShader WebGL) | **1 passed, 0 failed** | 17.0s | Landing, Companions, Gesture Garden, Playground, Gesture Composer validation, Air Canvas, Custom Gesture Trainer, Developer Lab fixture replay; **0 page/console errors** |

---

## Production Web Bundle Sizes (`web/dist`)

| Asset Chunk | Raw Size | Gzipped | Loading |
| :--- | ---: | ---: | :--- |
| `index.html` | 1.36 kB | 0.65 kB | Initial |
| `index.css` | 4.80 kB | 1.73 kB | Initial |
| `index.js` (app shell + landing) | 34.67 kB | 11.75 kB | Initial |
| `LandingScene.js` | 2.82 kB | 1.34 kB | Lazy |
| `webglSupport.js` | 15.11 kB | 3.94 kB | Lazy |
| `StudioShell.js` | 54.53 kB | 16.34 kB | Lazy (only on Enter Studio) |
| `motion-vendor.js` (GSAP) | 115.42 kB | 45.63 kB | Landing motion |
| `mediapipe-vendor.js` | 136.71 kB | 40.87 kB | Lazy (only on Enable Live Camera) |
| `react-vendor.js` | 247.63 kB | 76.85 kB | Initial |
| `three-vendor.js` (Three.js + R3F + Drei) | 882.84 kB | 237.86 kB | Lazy 3D canvas |

*Local runtime assets staged for offline browser inference:* `web/public/models/hand_landmarker.task` (7.82 MB, committed); `web/public/wasm/*` (33 MB total copied from `node_modules/@mediapipe/tasks-vision/wasm` at build time, excluded from Git).

---

## Synthetic Desktop Rendering Benchmarks (`1280×720` BGR, Python `3.15.0` / OpenCV `5.0.0.93`)
| Workload | Before | After | Speedup |
| :--- | ---: | ---: | ---: |
| `FlowerEffects.apply_fingertip_blossoms` (10 tips) | 52.86 ms | **2.95 ms** | **~17.9×** |
| `AirCanvas.process_frame` (empty canvas) | 54.95 ms | **0.001 ms** | **Skipped** |
| `AirCanvas.process_frame` (500×300 stroke bbox) | 57.97 ms | **3.43 ms** | **~16.7×** |
| `FlowerEffects.apply_floral_crown` (384 px tilted face) | 29.68 ms | **9.87 ms** | **3.0×** |
| `FlowerEffects.apply_petal_particles` (80 petals) | 4.98 ms | **1.12 ms** | **4.4×** |

---

## Verification Scope Distinction
- ✅ **Automated desktop tests, cross-language contracts, TypeScript/ESLint/Vitest/Vite/Playwright Chromium E2E, and rendered screenshots:** Passed.
- ⏳ **Physical webcam & live OS cursor checks (both Web & Desktop):** **Not executed by agent** (no webcam/live desktop control). Follow `DEMO_GUIDE.md`.
- ⏳ **Public deployment (Vercel / GitHub Pages) & GitHub remote push:** Configs committed; **not deployed or pushed** until approved by user.
