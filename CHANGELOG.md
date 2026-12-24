# Changelog

## v0.2.0 — 2026-12-25 (Full 8-Feature Integration & Polish)

### Added
- **Feature Mode Architecture** (`src/core/feature_controller.py`): Real per-mode pipeline gating across all 8 modes, lazy `FaceDetector` initialization, and exclusive interactive modes (Air Canvas vs Virtual Mouse).
- **Local Logging & Resource Helper** (`src/core/logging_config.py`): Rotating local file logger (`logs/floravision.log`, no frames/PII) and PyInstaller-ready `resource_path()`.
- **Stable Hand Identity Tracking** (`src/tracking/hand_identity.py`): Persistent cross-frame `track_id` assignment and sticky control-hand selection.
- **Face Detection & Floral Crown Integration**: Hardened atomic BlazeFace downloader with timeout, lock, and `TFL3` header validation; 6 facial keypoints & head-tilt rotation; independent per-face EMA smoothing; wired into `CameraWorker` and UI (`FACES` / `CROWN` telemetry). Downloaded and cached `assets/models/blaze_face_short_range.tflite`.
- **Flower Magic Effects** (`src/effects/flower_effects.py`): Delta-time petal particle physics engine with open-palm trigger, velocity bursts, wind drift, gravity, fade-out, intensity slider, particle cap, and ROI teardrop petal rendering.
- **Safe Virtual Mouse** (`src/features/virtual_mouse.py`): Replaceable `MouseBackend` (`PyAutoGUIBackend` enforcing `FAILSAFE = True`, `NullMouseBackend` for dry-run/tests), default Disarmed + Dry-Run Preview, 2s arming countdown, scale-invariant pinch hysteresis for click/double-click/drag, `Esc` and Windows global `Ctrl+Shift+F12` emergency stops, auto-disarm on stop/loss/error/mode switch.
- **Air Canvas Upgrades** (`src/features/air_canvas.py`): Thread-safe command queue + `RLock`, 6 botanical colors + Eraser, brush size slider (`2–32 px`), live non-baked cursor reticle, resize stroke preservation, transparent & camera-composited PNG export via Pillow.
- **UI/UX Polish & Original Assets**: SVG logo (`floravision_logo.svg`), camera placeholder (`camera_placeholder.svg`), `app_icon.png` & `app_icon.ico`, camera/resolution header selectors, FPS telemetry, contextual toolbar stack, keyboard-accessible feature cards, fullscreen preview (`F11`), accessible focus outlines.
- **Windows Delivery & Docs**: `launch_flora.bat`, `setup_windows.bat`, `FloraVision.spec`, `requirements-lock.txt`, `ARCHITECTURE.md`, `USER_GUIDE.md`, `DEMO_GUIDE.md`, `TEST_REPORT.md`, `DEVELOPMENT_PROGRESS.md`, `HANDOVER.md`.
- **Expanded Tests**: Added 42 new unit, regression, integration, and offscreen Qt UI tests (112 → 154 total).

### Fixed
- Air Canvas swatch highlighting bug (cleared prior selection, fixed literal uninterpolated string, eliminated growing malformed QSS comments, removed dead `CSS_SWATCH`).
- Flower fingertip bottom-edge clamping typo (`+ stem_len + 6` → `- stem_len - 6`) and tiny-frame safety.
- Air Canvas thread-safety race between GUI thread and `CameraWorker`.
- Rock Sign / accidental pose activation of Air Canvas (now strictly requires Index up and Middle/Ring/Pinky down).
- Gesture smoother cross-contamination when two-hand list order swaps; reused `FingerCounter` results instead of duplicating geometry.
- Stale gesture/face/hand/FPS telemetry after camera stop, error, or mode switch.
- Performance bottlenecks: eliminated full-frame copies in `_draw_glow()`, skipped blending on empty Air Canvas, replaced full-frame float32 blending with dirty-ROI `uint8`/`uint16` compositing, removed inline `import numpy` inside `_draw_crown()`.
- Replaced duplicate stubs (`src/gestures/finger_counter.py`, `src/features/virtual_painter.py`) with thin compatibility wrappers.

### Changed
- Removed all outdated "Coming Soon" labels from implemented features in `config/settings.py` and `README.md`.
- Updated `.gitignore` to exclude test dump logs, venv backups, captures, and local credentials.

## v0.1.0 — Baseline (Oct 2026)
- PySide6 shell, OpenCV threaded camera capture, MediaPipe HandLandmarker Tasks API, FingerCounter, Flower Fingers, Gesture Recognition, and initial Air Canvas (112 baseline tests).
