# Changelog

## v5.0.0 — Engineering Portfolio Transformation (2026-12-25)

### Root Cause Fixes (Web Computer Vision & Gesture Engine)
- **Mirroring & Handedness Fix (`coordinateMapping.ts`):** Swaps `Left ↔ Right` alongside `x' = 1 - x` on un-mirrored MediaPipe `<video>` input so selfie geometry matches Python's `cv2.flip()` pipeline.
- **Aspect-Ratio Alignment (`CameraAlignedStage.tsx`):** Replaced `object-fit: cover` drift with exact `computeContentRect(..., 'contain')` mapping across Vision Studio, Creative Studio, and AR Experiences.
- **Unintended `40/40` Garden Auto-Spawning (`gestureEventEngine.ts`, `StudioShell.tsx`):** Added enter debounce, exit hysteresis, release-gated discrete triggers, default `automationArmed = false`, and module-scoped dispatch for garden actions.
- **Jitter & Unintended Drawing (`oneEuroFilter.ts`, `types.ts`):** Added adaptive One Euro smoothing (`83.6%` stationary jitter suppression, `2×` faster step response vs EMA) and `isDrawingPose()` (Index alone, un-pinched, 2-frame debounce, hard tracking-loss break).
- **Relaxed-Thumb Live Mode:** Optional toggle recovers relaxed-thumb `Peace Sign` / `One Finger` / `Rock Sign` while preserving strict shared fixture contracts.

### Added — Gesture Intelligence Engine & 6-Module Dark Engineering Studio
- **6 Modules:** **Vision Studio**, **Gesture Control** (pointer sandbox, Swipe Left/Right 5-slide deck, desktop-exclusive Virtual Mouse docs), **Creative Studio** (aligned Air Canvas), **AR Experiences** (effects + optional 3D Garden demo), **Automation Lab** (disarmed-by-default rules incl. temporal swipes + JSON schema I/O), and **Intelligence Lab** (**k-NN `k=3`** vs **Nearest-Centroid**, `≥10` samples, competing negatives, opt-in coordinate-only recordings).
- **Temporal Recognition (`temporalRecognizer.ts`):** Palm-size-normalized trajectory detection for `Swipe Left`, `Swipe Right`, `Swipe Up`, `Swipe Down`, and quick `Pinch & Release`.
- **Adaptive Calibration (`calibration.ts`) & Recorder (`landmarkRecorder.ts`):** Optional palm calibration and opt-in zero-image landmark recording/replay.
- **Technical Landing Page:** Lightweight Canvas2D 21-landmark hand constellation hero (`34.53 kB` / `12.06 kB` gzip initial JS; removed GSAP from landing path) + interactive shared-fixture demo.
- **Documentation & Benchmarks:** Added `BENCHMARKS.md` and `PRIVACY.md`; updated `README.md`, `ARCHITECTURE.md`, `DEMO_GUIDE.md`, `TEST_REPORT.md`, `CHANGELOG.md`.
- **Tests:** Expanded Vitest from `15` to **`26/26`**, verified Playwright **`3/3`**, preserved Python desktop **`155/155`**, removed 7 superseded v4 web components, and captured 11 verified v5 screenshots.

## v4.0.0 — Experience Redesign (branch `floravision-4`)
- Camera-first dark/light redesign, 8-state `cameraState.ts`, persistent `<video>` stream element, radial 3D flower fixes, lazy BlazeFace model, onboarding dialog.

## v3.0.0 — Beyond Touch (branch `floravision-3`)
- Initial `shared/` contracts, `web/` React/R3F/GSAP/MediaPipe app, CI/deploy configs.

## v0.2.0 — Desktop Integration & Optimization (`master` `db967d0`)
- All 8 PySide6 desktop modes, `FeatureController`, `HandIdentityTracker`, ROI optimizations (`17.9×`), safe `VirtualMouse`, Windows scripts.
