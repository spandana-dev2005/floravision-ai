# Changelog

## v4.0.0 — Experience Redesign & Release Refinement (2026-12-25)

### Redesigned — FloraVision Web (`web/`)
- **Simplified Camera-First Architecture:** Replaced the dashboard sidebar with **3 primary experiences** — **Magic** (full-bleed camera + 7 live effects + Clean/Tracking toggle), **Create** (full-size Air Canvas), and **Explore** (full-viewport sculpted 3D Living Garden) — plus discreet **Advanced** tools (**Gesture Rules**, **Custom Poses**, **Inspector**). Removed all `P0`/`P1` internal labels from user UI and deleted unused `CharacterPlayground.tsx`.
- **Authoritative Camera Lifecycle:** Added 8-state `cameraState.ts` (`inactive`, `requesting_permission`, `loading_model`, `starting`, `active`, `stopping`, `permission_denied`, `error`), monotonic `sessionToken` race guard in `BrowserHandEngine`, single-shot inference error cleanup, and persistent off-flow `<video>` stream element mirrored cleanly to `MagicStage` and `WebAirCanvas` across tab switches.
- **Browser Floral Crown:** Staged `blaze_face_short_range.tflite` locally (230 KB) and added lazy optional `FaceDetector` inside `BrowserHandEngine` (activated only when Magic → Floral Crown is selected).
- **Cinematic 7-World Landing Page:** Rebuilt hero in midnight forest with direct crisp serif typography (instant frame-0 readability), translucent frosted header legible on both dark and light sections, illustrated SVG portraits for **Bloom**, **Sprout**, **Lumi**, and **Nimbus**, and curved SVG section dividers.
- **3D Visual & Geometry Upgrades:** Added `botanicalShapes.ts` (`LatheGeometry` bodies, thin `ShapeGeometry` teardrop petals, scalloped butterfly wings, undulating pond-basin terrain), carved warm lantern, swaying instanced grass tufts, glowing fireflies, and fixed `'XYZ'` Euler petal twisting across `AwakeningBloom`, `GardenFlowerMesh`, and Bloom's skirt/crown. Fixed explicit `<Canvas>` height in `GestureGarden`.
- **Create Mode (Air Canvas):** Full-size stage with optional live camera backdrop, Mouse/Gesture toggle, consistent arc-length floral brush spacing, inline Clear confirmation, visible cursor ring, and single-row desktop floating brush dock.
- **Onboarding & Help:** Native `<dialog>` 5-step skippable Quick Start (persisted locally) and always-accessible Gesture Guide (`?`).
- **Rigorous Custom Pose Trainer & Honest Inspector:** Enforced `≥ 10` varied examples, live vs synthetic tracking, competing/negative pose testing, temporal 65/35 split with 1-sample gap, static-only disclaimer, and `N/A` for inactive runtime metrics.
- **Mobile & Responsive Fix:** Unified `MagicStage` top pills into a wrapping flex container so `390×844` has zero overlap or horizontal overflow.
- **Verification & Captures:** Expanded Vitest to `15/15` tests (added `cameraState.test.ts`), expanded Playwright to `3/3` E2E tests (including mocked `NotAllowedError` and mobile `390×844`), archived v3 screenshots in `docs/screenshots/before/`, and captured 16 verified v4 screenshots in `docs/screenshots/`.

### Preserved
- Existing Python desktop edition (`FloraVision Studio v0.2.0`) preserved untouched on `master` (`db967d0`) — **155/155 tests passing**, `pip check` clean.

## v3.0.0 — Beyond Touch (2026-12-25)
- Introduced `shared/` JSON specifications & fixtures, `web/` React/R3F/GSAP/MediaPipe edition, GitHub Actions CI & Pages workflows, Vercel config, governance docs, and initial E2E suite.

## v0.2.0 — Desktop Integration & Optimization (2026-12-25)
- Integrated all 8 PySide6 desktop modes, `FeatureController`, `HandIdentityTracker`, hardened `FaceDetector` + tilt-aligned crown, delta-time Flower Magic particles, safe `VirtualMouse` (`FAILSAFE=True`, Dry-Run, countdown, global stop), thread-safe dirty-ROI `AirCanvas`, ROI glow optimization (17.9× speedup), original SVG/ICO assets, and Windows launch scripts.

## v0.1.0 — Initial Desktop Baseline (Oct 2026)
- PySide6 shell, OpenCV threaded camera capture, MediaPipe HandLandmarker Tasks API, FingerCounter, Flower Fingers, Gesture Recognition, and initial Air Canvas (112 baseline tests).
