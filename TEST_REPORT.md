# FloraVision AI 5.2 — Test Report

**Date:** 2026-12-26  
**Branch:** `floravision-5-2` (branched from `floravision-5-1` `9c7fbbf`; `floravision-5` `7a7eba6`, `floravision-4` `c864b52`, `floravision-3` `01af5fa`, and desktop `master` `db967d0` preserved intact)

---

## Automated Verification Summary

### Desktop Edition (`FloraVision Studio`, Python `3.15.0` `.venv`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests -q` | **155/155 passed (0 failed, 0 skipped)** | 6.868s | Includes 154 baseline tests + shared JSON fixture contract test |
| `.\.venv\Scripts\python.exe -m pip check` | **No broken requirements found** | — | Clean dependency graph |

### Web Edition (`FloraVision Web v5.2.0`, Node `v26.13.0` / npm `11.20.0`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0 errors** | — | Strict TypeScript |
| `npm run lint` (`eslint src tests`) | **0 errors, 0 warnings** | — | Clean hooks & TS rules |
| `npm run test` (`vitest run`) | **7 files, 36/36 passed** | 30.31s* | Adds `v52Release.test.ts` (5 new tests: `320 ms` TTL expiry, non-expiring synthetic fixtures, `30 Hz` preset cadence, L+R Open Palm 10-finger + tracking-loss recovery, full fixture sweep + `k-NN`/`Centroid` unknown rejection) |
| `npm run build` (`vite build`) | **Succeeded (2229 modules)** | 38.80s* | Lazy `HeroHandScene` `10.59 kB` (`3.33 kB` gz), `StudioShell` `105.16 kB`, `mediapipe-vendor` `136.71 kB`, `GestureGarden` `27.28 kB` |
| Playwright E2E (`5` focused tests, `--workers=1 --trace=off`, managed Vite preview) | **5/5 passed — clean exit code `0`** | 3.0m* | Hero+Ch.6 (`27.4s`), Vision/Control/Creative/AR (`1.1m`), Automation+IDB reload persistence+2× round-trip (`1.1m`), Camera denial (`5.8s`), Mobile `390×844` `3×2` tabs unclipped+reduced motion (`3.9s`) |

*\*Note:* Tests ran under headless SwiftShader CPU WebGL (`--trace=off` eliminated per-mouse-move trace snapshot thrashing, and launching `vite preview` directly via `node` + `try/finally Stop-Process` resolved the Windows orphan stdout pipe hang — **exited cleanly with code `0`**).

---

## Privacy, Security & Hygiene Verification
- **Live E2E Network Capture:** `externalUrls === []` asserted across **all 5** Playwright tests — zero outbound uploads, API calls, or analytics (only `fonts.googleapis.com` / `fonts.gstatic.com` excluded in offline sandbox).
- **Worktree & Full Git History Scan:** `WORKTREE: CLEAN (0 matches)`; `HISTORY ghp_: 0, sk-: 0, Spandana: 0`.
- **Tracked Build/Env Artifacts:** `BAD_TRACKED: 0` (zero `.venv/`, `web/node_modules/`, `web/dist/`, `web/public/wasm/`).
- **Desktop Safety:** `FAILSAFE = True` verified (`4` matches) in `src/features/virtual_mouse.py`.

---

## Visual QA Summary (`10` Verified v5.2 Chromium Captures)
- **`01-v52-landing-hero.png`:** Holographic wireframe smoked-glass palm, glowing skeletal cores, travelling wrist-to-knuckle pulses, pearlescent 6-petal blossoms, slender butterflies; caught & removed `transmission={0.3}` FBO bottleneck (massive GPU speedup with crisp visual clarity).
- **`02-v52-landing-pipeline.png`:** Animated dashed SVG conduit synced with active node highlight (`3. Mirror + L/R`).
- **`03-v52-vision-studio.png` – `08-v52-intelligence-lab.png`:** All 6 dark modules verified, `5.2` footer consistent, silky quadratic Bézier neon wave, `Swipe Control ON (Click to Stop)` toggle, 5 distinct AR blossoms, disarmed Automation Lab JSON rejection, coherent 8-step Intelligence Lab with IDB reload persistence.
- **`09-v52-camera-denied.png`:** Synced `Camera blocked — Demo Mode` badge + `Retry Camera`.
- **`10-v52-mobile-vision.png`:** **`3 × 2` grid displays all 6 module tabs cleanly with zero clipping and zero horizontal overflow at `390×844`**.

---

## Physical Hardware Verification Status
- **Automated / synthetic / mocked / visual / privacy checks:** **Passed (`exit 0`)**.
- **User's prior v5.1 laptop telemetry:** GPU `512×288`, `p50=35 ms`, `p95=100 ms`, `~15` infer FPS, `~44` display FPS, `40` drops; also exposed the floating curtain-flower bug (now fixed in v5.2).
- **Post-v5.2 physical webcam confirmation:** **Pending user run** via [DEMO_GUIDE.md](DEMO_GUIDE.md). Honest Release-Candidate Score: **`91 / 100`** (see [README.md](README.md)).
