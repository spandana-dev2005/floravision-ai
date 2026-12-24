# FloraVision AI — Architecture

## High-Level Data Flow

```text
OpenCV VideoCapture (QThread: CameraWorker)
        │  cv2.flip(frame, 1)  [mirrored selfie view]
        ▼
FeatureController.snapshot()  [atomic RLock read]
        │
        ├──[needs_faces]──▶ FaceDetector (BlazeFace Tasks VIDEO, lazy-init)
        │                        │  FaceBox + 6 keypoints + track_id
        │                        ▼
        │                   FlowerEffects.apply_floral_crown() (tilt-aligned BGRA ROI patch)
        │
        └──[needs_hands]──▶ HandTracker (HandLandmarker Tasks VIDEO)
                                 │  21 landmarks
                                 ▼
                            HandIdentityTracker (palm-distance + handedness track_id)
                                 │
                                 ├──▶ FingerCounter (scale-invariant 0–10, attaches track_id)
                                 ├──▶ GestureRecognizer (reuses FingerCounter, per-track smoother)
                                 │
                                 ├──[is_air_canvas]─────▶ AirCanvas (cmd queue + dirty-ROI blend)
                                 ├──[is_virtual_mouse]──▶ VirtualMouse (Dry-Run / PyAutoGUI safe FSM)
                                 └──[visual effects]────▶ FlowerEffects (ROI blossoms / Petal particles)
        │
        ▼
QImage (RGB888 .copy())  ──[bounded _frame_ack gate]──▶ MainWindow / PreviewWidget
```

## Concurrency & Thread-Safety Model

1. **Camera Thread Isolation:** All OpenCV capture, MediaPipe inference, rendering, and `QImage` creation execute on `CameraWorker` (`QThread`), never on the Qt GUI thread.
2. **Bounded Frame Queue:** `_frame_ack` (`threading.Event`) is cleared on emit and set by `MainWindow` once `PreviewWidget.set_frame()` finishes rendering, preventing Qt event-queue backlog on slow laptops. It is always re-set in `_cleanup()` and `stop()` to prevent deadlocks.
3. **Feature Gating:** `FeatureController` stores the active `FeatureMode`, `magic_intensity`, and a monotonic `version` counter under an `RLock`. `CameraWorker` snapshots it once per frame, executing only required detectors (Face mode skips HandTracker; Hand modes skip FaceDetector).
4. **Air Canvas Command Queue:** GUI actions (`enqueue_color`, `enqueue_brush_thickness`, `enqueue_clear`) push commands into a `SimpleQueue` drained by the worker thread at the start of `process_frame()`, reinforced by an `RLock` around `_canvas` so synchronous PNG export and unit tests are also safe. `CameraManager` owns `AirCanvas` so artwork survives mode changes and camera stop/restart.
5. **Virtual Mouse Safety:** Protected by an `RLock` and explicit state machine (`DISARMED` → `ARMING` → `ARMED`, or `PREVIEW`). Switching modes, stopping/failing the camera, pressing `Esc`, pressing `Ctrl+Shift+F12`, or triggering any backend error immediately releases held mouse buttons and disarms.
6. **Lazy Model Loading & Cleanup:** `FaceDetector` initializes only when `FACE_DETECTION` mode is first selected. Both detectors close deterministically inside `CameraWorker._cleanup()`.

## Key Optimization Choices

- **ROI-Clipped Glows & Blossoms:** Replaces 3× full-frame copies per flower with a single tight hand bounding box ROI + clipped glow patches (`52.86 ms → 2.95 ms` for 10 tips at 1280×720).
- **Empty-Canvas Fast Path & Dirty-BBox Integer Blending:** Skips compositing entirely when empty (`54.95 ms → 0.001 ms`), and blends painted regions using an `opaque` (`alpha==255`) copy + `uint16` fixed-point AA path (`57.97 ms → 3.43 ms`).
- **BGRA Crown Patch with Integer Masked Blending:** Renders the crown once onto a compact local patch, rotates for eye-estimated head tilt, and composites only nonzero alpha pixels (`29.68 ms → 9.87 ms`).
- **Localized Petal Particle Rendering:** Draws curved teardrop petals onto tight individual ROIs (`4.98 ms → 1.12 ms` for 80 petals).

## Resource Paths & Packaging

`src/core/logging_config.resource_path()` checks `sys._MEIPASS` first (PyInstaller bundles) and falls back to the project root for source runs. Writable logs go under `get_writable_dir("logs")`.
