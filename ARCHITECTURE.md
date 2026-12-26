# FloraVision AI 5.1 — Architecture & Engineering Tradeoffs

## Cross-Edition Design

```text
                       ┌──────────────────────────────────┐
                       │             shared/              │
                       │  • schemas/gesture-rule.schema   │
                       │  • gesture-specifications/*.json │
                       │  • test-fixtures/landmark-*.json │
                       └────────┬────────────────┬────────┘
                                │                │
              Contract tests    ▼                ▼   Contract tests + runtime
   ┌───────────────────────────────┐  ┌────────────────────────────────┐
   │  FloraVision Studio (Python)  │  │   FloraVision Web (TypeScript) │
   │  PySide6 + OpenCV + MediaPipe │  │  React 19 + MediaPipe + R3F    │
   │  8 Native Modes + OS Mouse    │  │  6 Coherent Studio Modules     │
   └───────────────────────────────┘  └────────────────────────────────┘
```

Python and TypeScript share **language-independent JSON schemas, specifications, and normalized 21-point fixtures** rather than claiming shared executable code.

---

## Decoupled Gesture Intelligence Pipeline (`v5.1`)

```text
Un-mirrored <video> (persistent off-flow source element)
  → requestVideoFrameCallback (real presentedFrames drop tracking)
  → Offscreen downscaled <canvas> (desynchronized, alpha: false — 384 / 512 / 768px)
  → MediaPipe HandLandmarker (+ throttled lazy BlazeFace FaceDetector every 2nd–4th frame)
  → mirrorHandToSelfie() [flip X = 1 - x AND swap Left <-> Right]
  → HandIdentityTracker [greedy min-cost + handedness penalty + TTL]
  → HandLandmarkSmoother [One Euro Filter per landmark per trackId]
  → 3D-aware FingerCounter & Gesture Classification [angle + abduction + pinch-guard consensus]
  → perceptionBus (zero-render mutable pub-sub)
       ├── Canvas overlays @ smooth display rAF (Vision, Control, AR)
       ├── GestureEventEngine [enter/hold/exit/trigger FSM + Swipe velocity]
       └── React Zustand telemetry store throttled to ~5 Hz (200 ms)
```

### Key Architectural Decisions & Tradeoffs
- **Why `perceptionBus` + `5 Hz` UI sync?** Decouples 60 Hz visual overlays and high-frequency pointer updates from React tree reconciliation, eliminating main-thread UI thrashing on ordinary laptops.
- **Why Downscaled Offscreen Canvas Inference?** Running MediaPipe directly on full `1280×720` `<video>` frames wastes CPU/GPU upload bandwidth. Presets (`Performance`: `384px`, `Balanced`: `512px`, `High Quality`: `768px`) let users trade fine fingertip precision against frame latency cleanly.
- **Why `requestVideoFrameCallback` Drop Tracking?** v5.0 incremented `droppedFrames` whenever elapsed time exceeded `2.2 × targetIntervalMs`, falsely counting every slow frame as dropped (`366`). `presentedFrames` deltas measure genuine camera frames skipped between inferences.
- **Why 3D Angle + Abduction Thumb Consensus?** Fixed 2D `x` comparisons broke under slight hand rotation, foreshortening, and dorsal palm views. Combining 3D CMC→MCP→IP→TIP angles, palm-normalized abduction, lateral mirrored checks, and pinch rejection recovers extended thumbs while preserving `Unknown` on ambiguous poses.
- **Why One Euro Filter over Fixed EMA?** Measured at `20 Hz`, One Euro (`minCutoff=1.2, beta=0.3`) matches fixed EMA (`α=0.25`) stationary jitter suppression (`83.6%` vs `85.3%`) while reaching `90%` of a step change **`2×` faster** (`4` frames / `200 ms` vs `8` frames / `400 ms`).
- **Why `contain` + `computeContentRect()`?** Prevents `object-fit: cover` drift across ultra-wide, 16:9, 4:3, and mobile portrait screens.
- **Why Disarmed-by-Default Scoped Automation & Direct Slide Control?** Global rules stay disarmed by default (`automationArmed = false`) to eliminate background auto-spawning. Inside **Gesture Control**, users explicitly toggle **Enable Touchless Control** for immediate Swipe Left/Right presentation control.
- **Why `k-NN (k=3)` + `Nearest-Centroid` instead of TensorFlow/PyTorch?** On-device 63-D normalized vectors with 10–30 user examples require zero GPU retraining overhead, zero extra megabytes, and transparent unknown-distance rejection.
- **Why Quadratic Bézier Midpoint Smoothing in Air Canvas?** Smooths fast pointer and gesture segments into continuous curves without polygonal corner artifacts while still breaking cleanly on tracking loss.
- **Why Native Desktop Virtual Mouse Remains Desktop-Exclusive?** Browsers sandbox OS input by design. Windows cursor control stays in `src/features/virtual_mouse.py` with `Dry-Run` default, 2s countdown, `pyautogui.FAILSAFE = True`, `Esc`, and `Ctrl+Shift+F12`.

---

## Development Process Note
FloraVision AI was developed iteratively with AI engineering assistance across architecture review, implementation, automated testing, and documentation, with all design decisions, root-cause fixes, and verification artifacts committed transparently in Git.
