# Changelog

## v5.1.0 — Signature Edition (2026-12-26)

### Root Cause Fixes (Performance, Telemetry & Thumb Accuracy)
- **Zero-Render Perception Bus (`perceptionBus.ts`, `StudioShell.tsx`):** Decoupled live frame publishing from React reconciliation (`CameraAlignedStage` draws smoothly independently; Zustand store telemetry throttles to `~5 Hz` / `200 ms`).
- **Downscaled Offscreen Inference & Presets (`browserHandEngine.ts`):** Added `PERFORMANCE_PRESETS` (`Performance`: `384px`, `Balanced`: `512px`, `High Quality`: `768px`), offscreen `desynchronized` canvas feeding `detectForVideo()`, and throttled lazy BlazeFace detection.
- **Real `rVFC` Dropped-Frame Counting & Latency Percentiles:** Fixed the misleading `droppedFrames = 366` counter using `requestVideoFrameCallback` `presentedFrames` deltas and added rolling 60-sample `medianLatencyMs` (`p50`) and `p95LatencyMs`.
- **3D-Aware Thumb Consensus (`gestures/types.ts`):** Added `dist3D()`, `jointAngleDeg()`, and orientation-resilient `isThumbRaised()` (joint angles + palm-normalized abduction + lateral mirrored check + pinch guard `< 0.24` + consensus voting) to count extended thumbs reliably across rotated/foreshortened/dorsal Open Palm while keeping ambiguous poses `Unknown`.

### Added & Refined
- **Signature Cinematic 3D Hero (`HeroHandScene.tsx`, `LandingPage.tsx`):** Lazy-loaded R3F articulated 3D landmark hand (`8.94 kB` / `3.01 kB` gzip) with sculpted translucent beveled palm, glowing bone lattice, 5 curling fingers, camera-facing 6-petal fingertip blossoms with golden stamens, slender-bodied orbiting butterflies, instanced bokeh, GSAP ScrollTrigger scrub, Pause/Play, reduced-motion support, and full geometry disposal on unmount. Animated neon/rainbow floral ribbon in Chapter 3.
- **Gesture Control:** Replaced `Node A/B/C` with 5-slide Touchless Presentation Deck, direct **Enable Touchless Control** toggle, and **Spatial Pipeline Arrangement** pinch-drag board (`MediaPipe Tasks`, `One Euro Filter`, `Gesture FSM`).
- **Creative Studio:** Added **quadratic Bézier midpoint stroke smoothing**, live `DRAWING ACTIVE` / `HOVERING` / `TRACKING LOST` / `MOUSE MODE` banners, live brush preview pill, and camera backdrop opacity slider (`10%–90%`).
- **AR Experiences:** Palm-scaled spacing (`0.165 × palmSizePx`) keeps all 5 fingertip blossoms distinct + contextual gesture hint.
- **Intelligence Lab:** Guided **8-step static pose trainer** (`Name → Preview → Positives → Negatives → Train → Evaluate → Test Live → Saved`) with coherent post-train step tracking, live 21-point SVG hand preview, progress meters, and explicit `(synthetic fixtures)` accuracy labeling.
- **Tests & Docs:** Added `thumbAndPerf.test.ts` (`31/31` Vitest), refreshed `3/3` Playwright E2E with 2-pass visual QA across 10 `*-v51-*.png` captures, preserved Python desktop `155/155`, removed stale `*-v5-*.png` root captures, and updated all docs with honest `86 / 100` scorecard.

## v5.0.0 — Engineering Portfolio Transformation (branch `floravision-5` `7a7eba6`)
- Mirrored `L↔R` handedness fix, `contain` stage mapping, disarmed release-gated FSM (40/40 fix), One Euro smoothing (`-83.6%` jitter, `2×` faster step response), temporal swipes, `k-NN (k=3)` vs Nearest-Centroid, 6-module dark shell.

## v4.0.0 — Experience Redesign (branch `floravision-4` `c864b52`)
- Camera-first redesign, 8-state `cameraState.ts`, persistent `<video>` stream, lazy BlazeFace.

## v3.0.0 — Beyond Touch (branch `floravision-3` `01af5fa`)
- Initial `shared/` contracts, `web/` React/R3F/GSAP/MediaPipe app, CI/deploy configs.

## v0.2.0 — Desktop Integration & Optimization (`master` `db967d0`)
- All 8 PySide6 desktop modes, `FeatureController`, `HandIdentityTracker`, ROI optimizations (`17.9×`), safe `VirtualMouse`, Windows scripts.
