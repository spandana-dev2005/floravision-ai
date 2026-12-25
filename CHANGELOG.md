# Changelog

## v3.0.0 — Beyond Touch (2026-12-25)

### Added — FloraVision Web (`web/`) & Shared Contracts (`shared/`)
- **Shared JSON Specifications:** Added `shared/schemas/gesture-rule.schema.json`, `shared/gesture-specifications/gestures.json`, and `shared/test-fixtures/landmark-fixtures.json` with cross-language contract tests in both Python (`tests/test_shared_fixtures.py`) and TypeScript (`web/tests/unit/gestures.test.ts`).
- **Immersive 8-Section Landing Page:** React 19 + Three.js + R3F + GSAP ScrollTrigger botanical journey with hero seed-to-flower awakening, pointer parallax, Pause/Play motion toggle (WCAG 2.2.2), reduced-motion support, WebGL SVG fallback, and Skip Intro.
- **Original Procedural 3D Companions:** Built **Bloom**, **Sprout**, **Lumi** (layered rounded wings), and **Nimbus** driven by a delta-time animation state machine across 12 states.
- **Flagship Gesture Garden:** Floating botanical island with moss rim, stone-rimmed lily pond, warm lantern, InstancedMesh drifting petals, butterflies, raycast drag-and-drop, persistent IndexedDB storage (max 40 flowers), and full keyboard/mouse/touch Demo Mode.
- **Real Browser Computer Vision Engine:** Lazy-loaded `@mediapipe/tasks-vision` (GPU→CPU fallback), local `hand_landmarker.task` + build-time WASM staging, `HandIdentityTracker`, and typed `GestureEventEngine` (debounce, pinch hysteresis, two-hand scale, tracking-loss resets).
- **Gesture Composer:** Validated JSON rule engine (`WHEN` gesture `DO` safe registered action), conflict warnings, cooldowns, IndexedDB persistence, and JSON import/export validation.
- **Web Air Canvas (P1):** 5 brush engines (`Classic`, `Neon`, `Floral`, `Particle`, `Rainbow`), 6 colors, eraser, bounded 30-step undo/redo, PNG export, and live Index-only gesture drawing.
- **Custom Gesture Trainer (Experimental P1):** Transparent nearest-centroid classifier with wrist/scale/handedness normalization, temporal train/eval split, unknown rejection threshold, and local persistence.
- **Developer Lab:** Real measured runtime metrics (`N/A` when unavailable), 21-landmark SVG inspector, shared fixture replay (`SYNTHETIC` labeled), event log, and Clear Local Data.
- **CI, Deployment & Governance:** `.github/workflows/ci.yml`, `.github/workflows/deploy-pages.yml`, `web/vercel.json`, `CONTRIBUTING.md`, `SECURITY.md`, `THIRD_PARTY_NOTICES.md`, Playwright E2E suite, and 6 real rendered Chromium screenshots in `docs/screenshots/`.

### Preserved
- Existing Python desktop edition (`FloraVision Studio v0.2.0`) preserved untouched on `master` (`db967d0`) with all 154 baseline tests plus 1 new shared-fixture contract test (**155 passing**).

## v0.2.0 — Desktop Integration & Optimization (2026-12-25)
- Integrated all 8 PySide6 desktop modes, `FeatureController`, `HandIdentityTracker`, hardened `FaceDetector` + tilt-aligned crown, delta-time Flower Magic particles, safe `VirtualMouse` (`FAILSAFE=True`, Dry-Run, countdown, global stop), thread-safe dirty-ROI `AirCanvas`, ROI glow optimization (17.9× speedup), original SVG/ICO assets, and Windows launch scripts.

## v0.1.0 — Initial Desktop Baseline (Oct 2026)
- PySide6 shell, OpenCV threaded camera capture, MediaPipe HandLandmarker Tasks API, FingerCounter, Flower Fingers, Gesture Recognition, and initial Air Canvas (112 baseline tests).
