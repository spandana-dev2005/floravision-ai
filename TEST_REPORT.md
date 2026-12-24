# FloraVision AI — Test & Benchmark Report

**Date:** 2026-12-25  
**Version:** `0.2.0`  
**Environment:** Windows, Python `3.15.0` (`.venv`), `PySide6 6.12.0`, `opencv-python 5.0.0.93`, `mediapipe 1.2.0`, `numpy 2.5.4`, `pillow 13.0.0`, `PyAutoGUI 0.9.54`, `pytest 9.1.1`.

---

## Automated Test Results

Note: `unittest` and `pytest` execute the **same 154 tests** (do not add them together).

| Verification Command | Result | Duration | Notes |
| :--- | :--- | ---: | :--- |
| `.\.venv\Scripts\python.exe -m unittest discover -s tests -q` | **154 ran — 154 passed, 0 failed, 0 errors, 0 skipped** | 0.818s | Full suite incl. real local model smoke tests & offscreen Qt UI tests |
| `.\.venv\Scripts\python.exe -m pytest tests -q` | **154 passed, 0 failed, 0 skipped** | 3.34s | Identical 154 test cases collected via pytest |
| `.\.venv\Scripts\python.exe -m pip check` | **No broken requirements found** | — | Clean dependency graph |
| `.\.venv\Scripts\python.exe -m compileall -q main.py config src` | **Exit code 0** | — | Bytecode compilation clean |
| Offscreen `MainWindow` startup + clean close | **Exit code 0** | ~0.5s | Loads `app_icon.png`, SVG assets, stylesheet, `MainWindow`, hotkey watcher, clean close |

### Coverage Breakdown (154 Tests)
- `test_air_canvas.py` — 36 tests (activation, init, clear/resize, clamping, continuity, eraser, auto-resize, AST)
- `test_camera.py` — 2 tests (structure & AST)
- `test_face_and_crown.py` — 9 tests (`FaceBox` anchor & tilt clamp, face track assigner, `TFL3` validation, offline graceful failure, mocked inference & cleanup, **real local `HandTracker` + `FaceDetector` model load & blank-frame inference**, single/multi-face crown, edge & tiny frames)
- `test_feature_controller.py` — 7 tests (8 modes mapped, zero `coming_soon`, mode version, invalid mode, interactive exclusivity, face mode skips hands, intensity clamp)
- `test_finger_counter.py` — 11 tests (0–5 right hand, left orientation, two-hand combined, empty/incomplete, AST)
- `test_flower_effects.py` — 16 tests (AST, raised fingertip positions, 2 hands, blossom rendering, animation step)
- `test_flower_magic_and_bounds.py` — 7 tests (all 4 edges/corners, bottom stem clamp, tiny frames, max cap, dt movement/expiration, open-palm trigger & closed-palm stop, direct `palm_position` & clear)
- `test_gesture_recognizer.py` — 44 tests (all 6 gestures × both hands, smoother, multi-hand, convenience API, constants, AST)
- `test_hand_identity.py` — 5 tests (swapped order IDs, TTL expiry, sticky control-hand selection, isolated gesture smoothers, `FingerCounter` reuse)
- `test_hand_tracker.py` — 4 tests (AST & integration structure)
- `test_integration_and_ui.py` — 7 tests (Rock Sign exclusion, command queue + resize preserve, Unicode transparent & composited PNG export, mocked `CameraWorker` feature gating & auto-disarm, offscreen `MainWindow` card switching + dry-run/Escape + swatch QSS non-growth regression + keyboard activation + resizing across `1024×768`, `1280×720`, `1366×768`, `1920×1080`)
- `test_ui_syntax.py` — 2 tests (whole-repo AST & `settings.py` metadata)
- `test_virtual_mouse.py` — 7 tests (defaults disarmed/dry-run, zero OS events in preview, arming countdown & edge map, click/double-click, drag + tracking-loss release without spurious clicks, backend error & emergency stop, `PyAutoGUIBackend` enforces `FAILSAFE = True`)

---

## Synthetic Rendering Benchmarks (1280×720 BGR Frames)

Isolated in-process CPU measurements on Python `3.15.0` / OpenCV `5.0.0.93` / NumPy `2.5.4`. Baseline numbers included `frame.copy()` (`0.54 ms`).

| Workload | Before Optimization | After Optimization | Speedup |
| :--- | ---: | ---: | ---: |
| `FlowerEffects.apply_fingertip_blossoms` (10 raised tips) | 52.86 ms | **2.95 ms** | **~17.9×** |
| `AirCanvas.process_frame` (empty canvas) | 54.95 ms | **0.001 ms** | **Skipped** |
| `AirCanvas.process_frame` (diagonal stroke, ~500×300 bbox) | 57.97 ms | **3.43 ms** | **~16.7×** |
| `FlowerEffects.apply_floral_crown` (1 large 384px tilted face) | 29.68 ms *(initial BGRA float32)* | **9.87 ms** | **3.0×** |
| `FlowerEffects.apply_petal_particles` (80 drifting petals) | 4.98 ms *(initial float32)* | **1.12 ms** | **4.4×** |

*Note: These measure rendering/compositing only — real end-to-end webcam FPS also includes OpenCV frame read + MediaPipe inference (~15–30 FPS target depending on laptop CPU and chosen resolution).*

---

## Verification Category Distinction

- ✅ **Syntax & dependency checks:** Passed (`compileall`, `pip check`).
- ✅ **Unit & regression tests:** Passed (154/154).
- ✅ **Mocked pipeline integration tests:** Passed (`CameraWorker` feature gating, auto-disarm, cleanup).
- ✅ **Real local MediaPipe model init & blank-frame inference:** Passed (`hand_landmarker.task` & `blaze_face_short_range.tflite`).
- ✅ **Offscreen Qt UI & startup/shutdown:** Passed (`QT_QPA_PLATFORM=offscreen`).
- ⏳ **Physical webcam & live desktop verification:** **Not executed by agent** (no webcam/desktop GUI access). Use [DEMO_GUIDE.md](DEMO_GUIDE.md) to complete live acceptance checks.
- ⏳ **Standalone `.exe` build:** Spec provided (`FloraVision.spec`, PyInstaller ≥ 6.21.0 compatible with Python 3.15), **not built yet** to keep `.venv` minimal and avoid OneDrive sync bloat.
