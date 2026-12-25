# FloraVision AI 5.0 — Architecture & Engineering Tradeoffs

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

## Gesture Intelligence Engine Pipeline (`web/src/vision/` + `web/src/gestures/`)

```text
Un-mirrored <video> (persistent off-flow source element)
  → MediaPipe HandLandmarker (+ optional lazy BlazeFace FaceDetector)
  → mirrorHandToSelfie() [flip X = 1 - x AND swap Left <-> Right]
  → HandIdentityTracker [Hungarian-style greedy min-cost + handedness penalty + TTL]
  → HandLandmarkSmoother [One Euro Filter per landmark per trackId]
  → Adaptive Calibration [optional palm-size bounded pinch/swipe thresholds]
  → FingerCounter & Gesture Classification [strict fixture mode + optional relaxed-thumb mode]
  → GestureEventEngine [enter/hold/exit/trigger FSM, debounce, hysteresis, release-gated]
      └── TemporalGestureRecognizer [palm-normalized Swipe L/R/U/D & Pinch & Release]
  → Scoped Safe Dispatch [disarmed by default; allowlisted actions; cooldown tracker]
```

### Key Architectural Decisions & Tradeoffs
- **Why One Euro Filter over Fixed EMA?** Measured at `20 Hz`, One Euro (`minCutoff=1.2, beta=0.3`) matches fixed EMA (`α=0.25`) stationary jitter suppression (`83.6%` vs `85.3%`) while reaching `90%` of a step change **`2×` faster** (`4` frames / `200 ms` vs `8` frames / `400 ms`).
- **Why `contain` + `computeContentRect()`?** Using `object-fit: cover` silently cropped camera pixels while overlays plotted `[0, 1]` across the entire viewport. Mapping through `computeContentRect(..., 'contain')` ensures sub-pixel alignment across ultra-wide, 16:9, 4:3, and mobile portrait screens.
- **Why Disarmed-by-Default Scoped Automation?** Prevents background hand gestures in Vision/Creative/Control modes from silently spawning objects in the optional 3D Garden.
- **Why `k-NN (k=3)` + `Nearest-Centroid` instead of TensorFlow/PyTorch?** On-device 63-D normalized vectors with 10–30 user examples need zero GPU retraining overhead, zero extra megabytes, and transparent distance rejection thresholds.
- **Why No Fake Web Workers?** Inference runs via a throttled, bounded latest-frame `requestAnimationFrame` loop (`targetInferenceFps=20`) decoupled cleanly from rendering frequency, reporting **Inference FPS** and **Display FPS** separately.
- **Why Remove GSAP from Landing?** Replaced heavy landing scroll animations with a crisp Canvas2D 21-landmark constellation (`HandConstellationCanvas`), dropping initial landing JS to `34.53 kB` (`12.06 kB` gzip) and cutting E2E load time roughly in half.
- **Why Native Desktop Virtual Mouse Remains Desktop-Exclusive?** Browsers sandbox OS input by design. Windows cursor control stays in `src/features/virtual_mouse.py` with `Dry-Run` default, 2s countdown, `pyautogui.FAILSAFE = True`, `Esc`, and `Ctrl+Shift+F12`.

---

## Development Process Note
FloraVision AI was developed iteratively with AI engineering assistance across architecture review, implementation, automated testing, and documentation, with all design decisions, root-cause fixes, and verification artifacts committed transparently in Git.
