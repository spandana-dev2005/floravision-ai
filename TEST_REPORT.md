# FloraVision AI 5.1 — Test Report

**Date:** 2026-12-26  
**Branch:** `floravision-5-1` (branched from `floravision-5` `7a7eba6`; `floravision-4` `c864b52`, `floravision-3` `01af5fa`, and desktop `master` `db967d0` preserved intact)

---

## Automated Verification Summary

### Desktop Edition (`FloraVision Studio`, Python `3.15.0` `.venv`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests -q` | **155/155 passed (0 failed, 0 skipped)** | 4.066s | Includes 154 baseline tests + shared JSON fixture contract test |
| `.\.venv\Scripts\python.exe -m pip check` | **No broken requirements found** | — | Clean dependency graph |

### Web Edition (`FloraVision Web v5.1.0`, Node `v26.13.0` / npm `11.20.0`)
| Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0 errors** | — | Strict TypeScript |
| `npm run lint` (`eslint src tests`) | **0 errors, 0 warnings** | — | Clean hooks & TS rules |
| `npm run test` (`vitest run`) | **6 files, 31/31 passed** | 4.49s | Adds 5 v5.1 tests (`thumbAndPerf.test.ts`: 3D joint angles, foreshortened/dorsal Open Palm, tucked/pinched/ambiguous rejection, `PERFORMANCE_PRESETS`, `perceptionBus`) |
| `npm run build` (`vite build`) | **Succeeded (2229 modules)** | 11.05s | Lazy `HeroHandScene` `8.94 kB` (`3.01 kB` gzip), `StudioShell` `101.12 kB`, `mediapipe-vendor` `136.71 kB`, `GestureGarden` `27.28 kB` |
| `npm run e2e -- --workers=1` (Playwright Chrome) | **3/3 passed (0 local/app errors)** | ~32.1s* | Hero + Ch.3 + 6 modules + preset + deck + canvas + JSON reject + 8-step trainer + round-trip cleanup (`25.8s`), mocked `NotAllowedError` (`4.0s`), mobile `390×844` overflow ≤ `2px` (`2.3s`) |

*\*Note:* After Playwright printed `ok 3`, the Windows sandbox child `vite preview` stdout handle did not close automatically, so the background wrapper was cancelled after all 3 tests succeeded and all 10 PNGs were written. Only external offline `fonts.googleapis.com` / `fonts.gstatic.com` DNS failures occurred in sandbox (scoped strictly by `msg.location().url`); zero app/local errors occurred.

---

## Visual QA Fixes Applied (v5.1 — 2 Inspection Passes)
- **Pass 1 (`10` rendered v5.1 screenshots):**
  1. **`01-v51-landing-hero.png`:** Replaced round palm sphere with sculpted beveled translucent palm + bone lattice lines; pulled camera back (`z=6.25`, `scale=0.92`) so all 5 fingers fit cleanly inside the viewport; fixed fingertip flower petal rotation from edge-on `+Z` to camera-facing radial 6-petal blossoms with golden stamens; refined butterflies with slender bodies; disposed geometries on unmount.
  2. **`02-v51-landing-create.png`:** Kept animated rainbow/floral ribbon sweep at `0.64–1.0` so the stroke always reads richly.
  3. **`03-v51-vision-studio.png` / footer:** Updated stale footer text `FloraVision AI 5.0` → **`FloraVision AI 5.1`**.
  4. **`05-v51-creative-studio.png`:** Added **quadratic Bézier midpoint smoothing** for silky-smooth neon/classic/rainbow strokes.
  5. **`06-v51-ar-experiences.png`:** Tightened fingertip blossom scaling (`0.165 × palmSizePx`) to keep all 5 flowers distinct without crowding + added contextual gesture cue.
  6. **`08-v51-intelligence-lab.png`:** Persisted `lastBatch` metadata so `3. Positives` / `4. Negatives` stay coherently checked right after `Train` clears inputs, while `7. Test Live` waits honestly for a test click; labeled accuracy explicitly as `(synthetic fixtures)`.
  7. **`10-v51-mobile-vision.png`:** Hid sidebar Collapse button on mobile (`<= 720px`) and stacked `.fv-trainer-grid` cleanly.
- **Pass 2:** Re-inspected `01`, `02`, `03`, `05`, `06`, `08`, `10` — sculpted hand & blossoms unclipped, rainbow ribbon vivid, silky Bézier curve, distinct 5 AR blossoms, coherent 8-step bar, `5.1` footer, crisp `390×844` layout.

---

## Physical Hardware Verification Status
- **Automated / synthetic / mocked / visual checks:** Passed.
- **Physical laptop webcam & live OS cursor checks (v5.1):** **NOT executed by agent** (no webcam/live desktop input access). Live `p50 / p95 ms`, `Infer / Disp Hz`, `Cam Dropped`, 3D thumb consensus on real skin/lighting, and desktop `Ctrl+Shift+F12` remain pending manual run via [DEMO_GUIDE.md](DEMO_GUIDE.md).
- **Verdict:** **Ready for manual acceptance testing** (Honest Evidence-Based Quality Score: **`86 / 100`** — see [README.md](README.md)).
