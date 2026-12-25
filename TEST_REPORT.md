# FloraVision AI 4.0 — Test & Performance Report

**Date:** 2026-12-25  
**Release:** `v4.0.0 — Beyond Touch` (branch `floravision-4`, branched from `floravision-3` `01af5fa`; desktop `v0.2.0` baseline preserved on `master` `db967d0`)

---

## Automated Verification Results

### Desktop Edition (`FloraVision Studio`, Python `3.15.0` `.venv`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests -q` | **155 ran — 155 passed, 0 failed, 0 errors, 0 skipped** | 3.161s | Includes 154 baseline tests + 1 cross-language shared JSON fixture contract test |
| `.\.venv\Scripts\python.exe -m pip check` | **No broken requirements found** | — | Clean dependency graph |

### Web Edition (`FloraVision Web v4.0.0`, Node `v26.13.0` / npm `11.20.0`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0 errors** | — | Strict TypeScript |
| `npm run lint` (`eslint src tests`) | **0 errors, 0 warnings** | — | Clean React Hooks + TS lint |
| `npm run test` (`vitest run`) | **4 files, 15 passed, 0 failed** | 7.28s | Added `cameraState.test.ts` (all 8 lifecycle states), upgraded `characterAndStore.test.ts` (≥10 samples, negative eval, 6 starter flowers) |
| `npm run build` (`vite build`) | **Succeeded (2222 modules)** | 8.54s | Code-split lazy chunks + local WASM staging |
| `npm run e2e -- --workers=1` (Playwright, Chrome 1440×900 & 390×844, SwiftShader WebGL) | **3 passed, 0 failed** | 50.0s | Test 1: Landing journey, Onboarding, Magic (Flowers/Companions/Crown/Tracking), Help, Create arc-length stroke, Explore 3D diorama + Lumi + Plant + Celebrate, Advanced Rules invalid JSON rejection, Custom Poses (10 pos + 3 neg honest eval), Inspector fixture replay (`39.6s`); Test 2: Mocked `NotAllowedError` permission denial badge/button sync (`2.7s`); Test 3: Mobile `390×844` zero horizontal overflow (`2.2s`). **0 console/page errors.** |

---

## Production Web Bundle Sizes (`web/dist`)

| Asset Chunk | Raw Size | Gzipped | Loading |
| :--- | ---: | ---: | :--- |
| `index.html` | 1.36 kB | 0.65 kB | Initial |
| `index.css` | 5.98 kB | 2.00 kB | Initial |
| `index.js` (app shell + landing) | 35.16 kB | 12.07 kB | Initial |
| `LandingScene.js` | 2.36 kB | 1.18 kB | Lazy |
| `webglSupport.js` | 22.33 kB | 6.05 kB | Lazy |
| `StudioShell.js` | 79.40 kB | 23.78 kB | Lazy (only on Enter the World) |
| `motion-vendor.js` (GSAP) | 115.42 kB | 45.63 kB | Landing motion |
| `mediapipe-vendor.js` | 136.71 kB | 40.87 kB | Lazy (only on Enable Camera) |
| `react-vendor.js` | 248.05 kB | 76.86 kB | Initial |
| `three-vendor.js` (Three.js + R3F + Drei) | 882.87 kB | 237.88 kB | Lazy 3D canvas |

*Local runtime assets staged for offline browser inference:* `web/public/models/hand_landmarker.task` (7.82 MB), `web/public/models/blaze_face_short_range.tflite` (230 KB), and `web/public/wasm/*` (33 MB copied at build time, excluded from Git).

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

## Visual Inspection Passes Executed (v4.0)
- **Pass 1 (16 rendered captures):** Caught and fixed 3D `'XYZ'` Euler petal-twist bug (`AwakeningBloom`, `GardenFlowerMesh`, Bloom skirt/crown), mobile `390×844` top-pill overlap in `MagicStage`, faint frosted header legibility over ivory sections, hard dark↔light section seam, chunky extruded floating petals, floating cobblestones, and flower stem overlapping Bloom's face.
- **Pass 2:** Caught and fixed `Explore / Living Garden` `<Canvas>` collapsing to `150px` height (fixed with explicit `height: clamp(480px, calc(100vh - 185px), 680px)` + `position: absolute; inset: 0`), removed initial `opacity: 0` hero fade delay for crisp instant LCP, and tightened `WebAirCanvas` floating pill width (`width: max-content`).
- **Pass 3:** Verified `01-v4-landing-hero.png`, `10-v4-create-canvas.png`, and `11-v4-explore-garden.png` cleanly side-by-side against `docs/screenshots/before/`.

---

## Verification Scope Distinction
- ✅ **Automated desktop tests, cross-language fixtures, TypeScript/ESLint/Vitest/Vite/Playwright Chromium E2E, mocked permission denial, mobile overflow check, and visual inspection of 16 real screenshots:** Passed.
- ⏳ **Physical webcam & live OS cursor checks (Web & Desktop):** **Not executed by agent** (no webcam/live desktop input access). Measured live Web FPS & latency require physical hardware via `DEMO_GUIDE.md`.
- ⏳ **Public deployment (Vercel / GitHub Pages) & GitHub remote push:** Configs committed; **not deployed or pushed** until approved by user.
