# FloraVision AI 4.0 — Architecture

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
   │  8 Native Modes + OS Mouse    │  │  Magic • Create • Explore      │
   └───────────────────────────────┘  └────────────────────────────────┘
```

*Note:* Python and TypeScript share **language-independent JSON schemas, specifications, and normalized test fixtures** — they do not claim to share executable runtime code.

---

## Web Edition Pipeline (`web/`)

```text
Landing Page (7 distinct color worlds, lazy LandingScene 3D Canvas, zero ML download)
   │
   ▼  "Enter the World"
StudioShell (lazy chunk; single persistent hidden <video> source element across tabs)
   ├── Authoritative CameraLifecycleState (8 states, monotonic sessionToken race guard)
   │     BrowserHandEngine (dynamic import @mediapipe/tasks-vision, GPU→CPU fallback,
   │     lazy BlazeFace FaceDetector enabled ONLY in Magic → Floral Crown)
   │     → mirrored landmarks → HandIdentityTracker → GestureEventEngine
   │     → RuleCooldownTracker → safe ACTION_REGISTRY → Zustand store
   ├── Magic (MagicStage — full-bleed mirrored video + ResizeObserver-aligned HiDPI canvas,
   │          7 effects, Clean vs Tracking toggle, live stream mirror via MediaStream state)
   ├── Create (WebAirCanvas — full-size stage, optional webcam backdrop, Mouse/Gesture toggle,
   │           arc-length floral brush spacing, 5 brushes, 30-step undo/redo, PNG export)
   ├── Explore (GestureGarden — explicit-height R3F diorama, sculpted terrain + pond + lantern,
   │            instanced grass/fireflies/thin petals, 4 sculpted companions, max 40 flowers)
   ├── Quick Start & Gesture Guide (native <dialog>, persisted onboarding_done_v4)
   └── Advanced (optional toolbox)
         ├── Gesture Rules (WHEN → DO visual builder + expandable table/JSON import-export)
         ├── Custom Poses (nearest-centroid, >=10 samples, live/synthetic split, negative eval)
         └── Inspector (genuine metrics or N/A, 21-landmark SVG, fixture replay, Clear Data)
```

### Key v4.0 Engineering Decisions
- **Persistent Camera Source Element:** `StudioShell` keeps one off-flow `<video>` element (`opacity: 0; position: fixed`) mounted across all modes while `MagicStage` and `WebAirCanvas` mirror its `MediaStream` onto their own display `<video>` elements via `useEffect`. Switching tabs never drops tracks or duplicates inference loops.
- **Authoritative Camera State Machine (`web/src/vision/cameraState.ts`):** One pure mapping (`getCameraUiMeta`) supplies badge text, button label, disabled state, and tone across every UI surface, guarded by a monotonic `sessionToken` in `BrowserHandEngine`. Inference errors cleanly release the stream once instead of spamming error transitions per frame.
- **Explicit 3D Canvas Sizing:** `GestureGarden` enforces a definite CSS viewport height (`clamp(480px, calc(100vh - 185px), 680px)`) with `<Canvas style={{ position: 'absolute', inset: 0 }}>` so Three.js always fills its container rather than collapsing to the default `150px` HTML canvas height.
- **Radial Petal Hierarchy:** All procedural blossoms (`AwakeningBloom`, `GardenFlowerMesh`, and Bloom's collar/crown) nest radial `<group rotation={[0, angle, 0]}>` around outward-tilted `<mesh rotation={[tilt, 0, 0]}>` to avoid `'XYZ'` Euler twisting.
- **Lazy ML Assets:** `mediapipe-vendor.js` (136.7 kB raw / 40.9 kB gzip), `hand_landmarker.task` (7.8 MB), and `blaze_face_short_range.tflite` (230 KB) load only on demand. `web/scripts/copy-wasm.mjs` copies `@mediapipe/tasks-vision/wasm/*` at dev/build time so Git excludes 33 MB of duplicated binaries.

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
