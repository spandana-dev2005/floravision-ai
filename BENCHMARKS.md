# FloraVision AI 5.2 — Measured Benchmarks & Hardware Observations

Zero invented numbers. All figures come directly from reproducible local commands or user-provided laptop screenshots (clearly labeled).

---

## 1. User-Observed Physical Laptop Telemetry (Screenshot Observations, NOT Controlled Lab Runs)

| Version & Mode | Delegate | Infer Res | Median (`p50`) | `p95` | Infer FPS | Display FPS | Cam Dropped |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| **v5.0** (prior report) | WebGL/CPU | Full `1280×720` | `162.6 ms` | — | `~6–13` | `~6–10` | `366` *(misleading elapsed-time count)* |
| **v5.1** Balanced | **GPU** | `512×288` | **`35 ms`** | `100 ms` | `~15` (`8–15` across modules) | **`~44`** (`38–44`) | **`40`** *(real `rVFC` delta, incl. `24 Hz` beat skips)* |
| **v5.2** Balanced | GPU | `512×288` (`30 Hz` fix) | *Pending re-check* | *Pending* | *Pending* | *Pending* | *Pending* |

*Note:* v5.2 fixes the `targetFps: 24` (`41.67 ms`) vs `30 Hz` (`33.3 ms`) beat-frequency skip and removes `desynchronized` GPU readback stalls + per-frame sort allocations. Measure post-v5.2 live numbers in **Vision Studio** via [DEMO_GUIDE.md](DEMO_GUIDE.md).

---

## 2. Smoothing Filter Tradeoff (`One Euro` vs `Fixed EMA`, `20 Hz` synthetic signal)

| Metric | Raw Signal | Fixed EMA (`α = 0.25`) | One Euro (`minCutoff=1.2, β=0.3`) |
| :--- | ---: | ---: | ---: |
| Stationary RMS step jitter (`±0.012` norm sine) | `0.02100` | `0.00309` (`-85.3%`) | **`0.00345` (`-83.6%`)** |
| First-frame step response (`0.2 → 0.8`) | `0.800` | `0.350` | **`0.436`** |
| Frames to reach `90%` (`0.74`) | `0` | `8` (`400 ms`) | **`4` (`200 ms`, `2×` faster)** |

---

## 3. Production Web Bundle Sizes (`web/dist`, `vite build`, `2229` modules, `38.80s`)

| Chunk | Raw Size | Gzipped | Loading |
| :--- | ---: | ---: | :--- |
| `index.html` | 1.37 kB | 0.63 kB | Initial |
| `index.css` | 8.83 kB | 2.54 kB | Initial |
| `webglSupport.js` | 4.00 kB | 1.80 kB | Initial |
| `index.js` (landing + store shell) | 38.73 kB | 13.08 kB | Initial |
| `motion-vendor.js` (GSAP + ScrollTrigger) | 115.42 kB | 45.63 kB | Initial |
| `react-vendor.js` | 252.73 kB | 77.73 kB | Initial |
| `HeroHandScene.js` (holographic 3D hand) | 10.59 kB | 3.33 kB | Lazy |
| `StudioShell.js` (6 studio modules) | 105.16 kB | 31.89 kB | Lazy (`Launch Studio`) |
| `mediapipe-vendor.js` | 136.71 kB | 40.87 kB | Lazy (`Enable Camera`) |
| `GestureGarden.js` (optional 3D demo) | 27.28 kB | 7.89 kB | Lazy (`AR → 3D Garden`) |
| `three-vendor.js` | 882.88 kB | 237.88 kB | Lazy (`HeroHandScene` / `GestureGarden`) |

*Local runtime model/WASM assets:* `hand_landmarker.task` (7.82 MB), `blaze_face_short_range.tflite` (230 KB), `web/public/wasm/*` (copied via `copy-wasm.mjs`, excluded from Git).

---

## 4. Desktop Rendering Benchmarks (`1280×720` BGR, Python `3.15.0` / OpenCV `5.0.0.93`)

| Workload | Before (v0.1.0) | After (v0.2.0+) | Speedup |
| :--- | ---: | ---: | ---: |
| `FlowerEffects.apply_fingertip_blossoms` (10 tips) | 52.86 ms | **2.95 ms** | **~17.9×** |
| `AirCanvas.process_frame` (empty canvas) | 54.95 ms | **0.001 ms** | **Skipped** |
| `AirCanvas.process_frame` (500×300 stroke bbox) | 57.97 ms | **3.43 ms** | **~16.7×** |
| `FlowerEffects.apply_floral_crown` (384 px tilted face) | 29.68 ms | **9.87 ms** | **3.0×** |
| `FlowerEffects.apply_petal_particles` (80 petals) | 4.98 ms | **1.12 ms** | **4.4×** |

---

## 5. Still Pending Controlled Physical Hardware Measurement
- Post-v5.2 live laptop `p50 / p95 ms`, `Infer / Disp Hz`, and `Cam Dropped` across `384 / 512 / 768px`.
- Multi-user real-webcam confusion matrix for `k-NN (k=3)` vs `Nearest-Centroid`.
- End-to-end camera-photon-to-screen latency.
