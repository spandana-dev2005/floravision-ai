# FloraVision AI 5.2 — Architecture & Engineering Tradeoffs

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

Python and TypeScript share **language-independent JSON schemas, specifications, and normalized 21-point fixtures**.

---

## Decoupled TTL Perception Pipeline (`v5.2`)

```text
Un-mirrored <video> (persistent off-flow source element)
  → requestVideoFrameCallback (real presentedFrames drop tracking; 30 Hz + 4 ms jitter tol)
  → Offscreen downscaled <canvas> (alpha: false, willReadFrequently: false — 384 / 512 / 768px)
  → MediaPipe HandLandmarker (detect/presence 0.58, track 0.52, score ≥ 0.55)
      + throttled lazy BlazeFace FaceDetector (every 2nd–4th frame, score ≥ 0.55)
  → mirrorHandToSelfie() [flip X = 1 - x AND swap Left <-> Right]
  → HandIdentityTracker [greedy min-cost + handedness penalty + TTL]
  → HandLandmarkSmoother [One Euro Filter per landmark per trackId]
  → 3D-aware FingerCounter & Gesture Classification [angle + abduction + pinch-guard]
  → perceptionBus (zero-render pub-sub + 320 ms LIVE_LANDMARK_TTL_MS auto-expiry)
       ├── Vision / AR / Creative canvas overlays @ display rAF (220 ms AR fade-out; zero phantom live fallback)
       ├── GestureEventEngine [enter/hold/exit/trigger FSM + Swipe velocity + tracking-loss release]
       ├── Saved custom profile matching (k-NN k=3 / Nearest-Centroid, 1200 ms cooldown when armed)
       └── React Zustand telemetry store throttled to ~5 Hz (200 ms)
```

### Key Architectural Decisions & Tradeoffs
- **Why `320 ms` TTL Expiry + Zero Live Pointer Fallback?** Eliminates lingering AR flowers, phantom crowns, and bridged strokes if inference stalls or a hand leaves frame. Synthetic fixtures never expire so manual inspection remains stable.
- **Why `targetFps: 30` with `4 ms` Jitter Tolerance?** `targetFps: 24` (`41.67 ms`) beat against `30 Hz` (`33.3 ms`) webcams, skipping every second frame and halving throughput to `~15 FPS`. Removing the artificial throttle lets GPU inference run near native camera cadence.
- **Why Remove `desynchronized: true` & `transmission: 0.3`?** Both triggered expensive hidden stalls (`2D→WebGL` readback and multi-pass full-screen transmission FBOs). Standard GPU-backed canvas + smoked-glass clearcoat run far faster on commodity laptops.
- **Why `perceptionBus` Inside Creative Studio?** Replaces `5 Hz` Zustand throttling with full `15–30 Hz` live drawing cadence and a `180 ms` TTL stall watchdog that lifts strokes cleanly.
- **Why `3 × 2` Mobile Grid?** Displays all 6 modules simultaneously inside `390px` with zero clipping or horizontal scroll.
- **Why Native Desktop Virtual Mouse Remains Desktop-Exclusive?** Browsers sandbox OS input. Windows cursor control stays in `src/features/virtual_mouse.py` with `Dry-Run` default, 2s countdown, `pyautogui.FAILSAFE = True`, `Esc`, and `Ctrl+Shift+F12`.

---

## Development Process Note
FloraVision AI was developed iteratively with AI engineering assistance across architecture review, root-cause debugging, automated testing, and documentation, with all checkpoints preserved transparently in Git.
