# FloraVision AI 3.0 — Architecture

## Two Connected Editions + Shared Specifications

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
   │  PySide6 + OpenCV + MediaPipe │  │  React 19 + R3F + GSAP + WASM  │
   │  8 Native Modes + OS Mouse    │  │  Landing + Garden + Composer   │
   └───────────────────────────────┘  └────────────────────────────────┘
```

*Note:* Python and TypeScript share **language-independent JSON schemas, specifications, and normalized test fixtures** — they do not falsely claim to share executable runtime code.

---

## Web Edition Pipeline (`web/`)

```text
Landing Page (lazy LandingScene 3D Canvas, zero ML model download)
   │
   ▼  "Enter Studio"
StudioShell (lazy Studio chunk; stops camera tracks cleanly on exit)
   ├── Optional Live Camera (explicit click only)
   │     BrowserHandEngine (dynamic import @mediapipe/tasks-vision, GPU→CPU fallback)
   │     → mirrored landmarks → HandIdentityTracker (trackId) → GestureEventEngine
   │     → RuleCooldownTracker → safe ACTION_REGISTRY → Zustand store
   ├── Gesture Garden (R3F floating island, raycast drag, InstancedMesh petals, max 40 flowers)
   ├── Character Playground (Bloom, Sprout, Lumi, Nimbus — delta-time FSM)
   ├── Gesture Composer (schema validator + IndexedDB persistence + JSON import/export)
   ├── Web Air Canvas (5 brushes, bounded 30-step undo/redo, PNG export)
   ├── Gesture Trainer (P1 experimental nearest-centroid, temporal 70/30 eval split)
   └── Developer Lab (genuine measured telemetry, fixture replay, Clear Local Data)
```

### Key Engineering Decisions
- **Lazy ML Loading:** `mediapipe-vendor.js` (136.7 kB raw / 40.9 kB gzip) and `hand_landmarker.task` (7.8 MB) never load on the initial landing page.
- **No Fake Workers:** Browser hand inference explicitly uses a throttled, bounded latest-frame `requestAnimationFrame` loop decoupled from Three.js rendering FPS (default target 20 Hz inference ceiling).
- **WASM Build Copy:** `web/scripts/copy-wasm.mjs` copies `@mediapipe/tasks-vision/wasm/*` into `web/public/wasm/` during `dev`/`build` so Git history avoids 33 MB of duplicated `node_modules` binaries.
- **No Per-Frame React Re-renders:** Companion motion, petals, butterflies, and hero bloom animate inside R3F `useFrame` via mutable refs.

---

## Desktop Edition Pipeline (`src/`, Python)

```text
OpenCV VideoCapture (QThread: CameraWorker) → Mirror → FeatureController.snapshot()
  ├── [needs_faces] FaceDetector (BlazeFace Tasks VIDEO, lazy-init) → Tilt-aligned Crown ROI
  └── [needs_hands] HandTracker → HandIdentityTracker → FingerCounter → GestureRecognizer
        ├── AirCanvas (SimpleQueue + RLock + empty fast path + dirty-bbox uint8/uint16 blend)
        ├── VirtualMouse (Dry-Run default, FAILSAFE=True, 2s countdown, Esc + Ctrl+Shift+F12)
        └── FlowerEffects (ROI-clipped blossoms & delta-time petal particles)
  → QImage.copy() → bounded _frame_ack Event → PySide6 PreviewWidget
```
