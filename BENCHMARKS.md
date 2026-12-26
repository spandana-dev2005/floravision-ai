# FloraVision AI 5.1 — Measured Benchmarks

All figures below were measured directly from reproducible commands on the local Windows machine (Python `3.15.0` / OpenCV `5.0.0.93`, Node `v26.13.0` / Vite `6.4.6`). Zero invented FPS guarantees.

---

## 1. Smoothing Filter Tradeoff (`One Euro` vs `Fixed EMA`, `20 Hz` synthetic signal)

| Metric | Raw Signal | Fixed EMA (`α = 0.25`) | One Euro (`minCutoff=1.2, β=0.3`) |
| :--- | ---: | ---: | ---: |
| Stationary RMS step jitter (`±0.012` norm sine) | `0.02100` | `0.00309` (`-85.3%`) | **`0.00345` (`-83.6%`)** |
| First-frame step response (`0.2 → 0.8`) | `0.800` | `0.350` | **`0.436`** |
| Frames to reach `90%` (`0.74`) | `0` | `8` (`400 ms`) | **`4` (`200 ms`, `2×` faster)** |

---

## 2. Production Web Bundle Sizes (`web/dist`, `vite build`, `2229` modules, `11.05s`)

| Chunk | Raw Size | Gzipped | Loading |
| :--- | ---: | ---: | :--- |
| `index.html` | 1.37 kB | 0.63 kB | Initial |
| `index.css` | 8.19 kB | 2.42 kB | Initial |
| `webglSupport.js` | 4.00 kB | 1.80 kB | Initial |
| `index.js` (landing + store shell) | 37.94 kB | 12.75 kB | Initial |
| `motion-vendor.js` (GSAP + ScrollTrigger) | 115.42 kB | 45.63 kB | Initial |
| `react-vendor.js` | 252.73 kB | 77.73 kB | Initial |
| `HeroHandScene.js` (3D articulated hand) | 8.94 kB | 3.01 kB | Lazy |
| `StudioShell.js` (6 studio modules) | 101.12 kB | 30.74 kB | Lazy (`Launch Studio`) |
| `mediapipe-vendor.js` | 136.71 kB | 40.87 kB | Lazy (`Enable Camera`) |
| `GestureGarden.js` (optional 3D demo) | 27.28 kB | 7.89 kB | Lazy (`AR → 3D Garden`) |
| `three-vendor.js` | 882.88 kB | 237.88 kB | Lazy (`HeroHandScene` / `GestureGarden`) |

*Tradeoff note vs v5.0:* Re-introducing the cinematic 3D articulated hand hero (`HeroHandScene`) and GSAP ScrollTrigger added lazy `three-vendor.js` + `motion-vendor.js` on the landing page, while keeping `StudioShell` and `mediapipe-vendor` strictly lazy-loaded and disposing all hero loops cleanly on entering Studio.

*Local runtime model/WASM assets:* `hand_landmarker.task` (7.82 MB), `blaze_face_short_range.tflite` (230 KB), `web/public/wasm/*` (copied at build time via `copy-wasm.mjs`, excluded from Git).

---

## 3. Desktop Rendering Benchmarks (`1280×720` BGR, Python `3.15.0` / OpenCV `5.0.0.93`)

| Workload | Before (v0.1.0) | After (v0.2.0+) | Speedup |
| :--- | ---: | ---: | ---: |
| `FlowerEffects.apply_fingertip_blossoms` (10 tips) | 52.86 ms | **2.95 ms** | **~17.9×** |
| `AirCanvas.process_frame` (empty canvas) | 54.95 ms | **0.001 ms** | **Skipped** |
| `AirCanvas.process_frame` (500×300 stroke bbox) | 57.97 ms | **3.43 ms** | **~16.7×** |
| `FlowerEffects.apply_floral_crown` (384 px tilted face) | 29.68 ms | **9.87 ms** | **3.0×** |
| `FlowerEffects.apply_petal_particles` (80 petals) | 4.98 ms | **1.12 ms** | **4.4×** |

---

## 4. Not Yet Measured (Requires Physical Hardware Webcam)

v5.1 adds built-in live readouts for **`p50 / p95 ms`**, **`Infer / Disp Hz`**, **`Infer / Cam`** resolution, **`Delegate`**, and **`Cam Dropped`** (`rVFC` `presentedFrames` delta), plus **Performance / Balanced / High Quality** presets (`384/512/768px`). The following **have NOT been measured yet** by the agent:

- v5.0 baseline (`~6–13` infer FPS, `162.6 ms` capture, `~6–10` display FPS, fake `366` drops) vs v5.1 **live laptop webcam** `p50 / p95 ms` and `Infer / Disp Hz` across all three presets.
- Real-user multi-pose confusion matrix for `k-NN (k=3)` vs `Nearest-Centroid`.
- End-to-end camera-photon-to-screen latency.
