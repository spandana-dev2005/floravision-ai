# FloraVision AI — Development Progress

## Release `v5.0.0 — Engineering Portfolio Transformation` (branch `floravision-5`)

| Priority | Item | Status | Verification |
| :--- | :--- | :--- | :--- |
| P0 | Recover & preserve Desktop Studio (`master` `db967d0`) | Completed | 155/155 Python unittest (`6.368s`), `pip check` clean |
| P0 | Fix inverted handedness on mirrored web video (`mirrorHandToSelfie`) | Completed | Unit tested in `intelligenceEngine.test.ts` |
| P0 | Fix `object-fit: cover` drift (`CameraAlignedStage`, `computeContentRect`) | Completed | Lossless `contain`/`cover` round-trip tests across 4 ratios |
| P0 | Fix `40/40` Garden auto-spawning (disarmed default, release-gated FSM, scoped dispatch) | Completed | Unit test: 20 frames Open Palm → **1** trigger |
| P0 | Fix Air Canvas unintended strokes (`isDrawingPose`, 2-frame debounce, tracking-loss break) | Completed | Blocks Rock, Peace, Open Palm, Pinch |
| P1 | One Euro Filter + RMS jitter telemetry + separate Infer vs Display FPS | Completed | Measured `-83.6%` jitter, `2×` faster step response vs EMA |
| P1 | Temporal gesture recognition (`Swipe L/R/U/D`, `Pinch & Release`) | Completed | Unit tested; rejects static poses |
| P1 | Optional adaptive calibration + opt-in coordinate-only Recorder/Replay | Completed | Unit tested (`no camera images stored`) |
| P1 | Dark professional 6-module UI (**Vision, Control, Creative, AR, Automation, Intelligence**) | Completed | Playwright `3/3` + 11 rendered captures visually verified |
| P1 | Technical landing page (`HandConstellationCanvas`, zero GSAP/Three on load) | Completed | Initial JS `34.53 kB` (`12.06 kB` gzip) |
| P1 | `k-NN (k=3)` vs `Nearest-Centroid` with honest negative-free `N/A` withholding | Completed | Unit + Playwright E2E verified |
| P2 | Documentation (`README`, `ARCHITECTURE`, `BENCHMARKS`, `PRIVACY`, `DEMO_GUIDE`, `TEST_REPORT`, `CHANGELOG`) | Completed | Zero secrets / zero personal paths |
| Manual | Physical webcam + live desktop OS Virtual Mouse QA | Pending user | 10-minute guide in `DEMO_GUIDE.md` |
| Release | Remote GitHub push & Vercel deployment | Held for approval | Do not push/deploy until user approves |
