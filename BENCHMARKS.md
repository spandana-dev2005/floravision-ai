# FloraVision AI 5.0 — Measured Benchmarks

All figures below were measured directly from reproducible commands on the local Windows machine (Python `3.15.0` / OpenCV `5.0.0.93`, Node `v26.13.0` / Vite `6.4.6`). Zero invented FPS guarantees.

---

## 1. Smoothing Filter Tradeoff (`One Euro` vs `Fixed EMA`, `20 Hz` synthetic signal)

| Metric | Raw Signal | Fixed EMA (`α = 0.25`) | One Euro (`minCutoff=1.2, β=0.3`) |
| :--- | ---: | ---: | ---: |
| Stationary RMS step jitter (`±0.012` norm sine) | `0.02100` | `0.00309` (`-85.3%`) | **`0.00345` (`-83.6%`)** |
| First-frame step response (`0.2 → 0.8`) | `0.800` | `0.350` | **`0.436`** |
| Frames to reach `90%` (`0.74`) | `0` | `8` (`400 ms`) | **`4` (`200 ms`, `2×` faster)** |

---

## 2. Production Web Bundle Sizes (`web/dist`, `vite build`, 2222 modules)

| Chunk | Raw Size | Gzipped | Loading |
| :--- | ---: | ---: | :--- |
| `index.html` | 1.29 kB | 0.62 kB | Initial |
| `index.css` | 7.93 kB | 2.36 kB | Initial |
| `index.js` (landing + store shell) | 34.53 kB | 12.06 kB | Initial |
| `StudioShell.js` (6 studio modules) | 89.06 kB | 27.27 kB | Lazy (`Launch Studio`) |
| `mediapipe-vendor.js` | 136.71 kB | 40.87 kB | Lazy (`Enable Camera`) |
| `GestureGarden.js` (optional 3D demo) | 30.97 kB | 9.27 kB | Lazy (`AR → 3D Garden`) |
| `react-vendor.js` | 252.42 kB | 77.71 kB | Initial |
| `three-vendor.js` | 882.85 kB | 237.87 kB | Lazy (`AR → 3D Garden`) |

*Local runtime model/WASM assets:* `hand_landmarker.task` (7.82 MB), `blaze_face_short_range.tflite` (230 KB), `web/public/wasm/*` (33 MB copied at build time, excluded from Git).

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

## 4. Not Yet Measured (Requires Physical Hardware)
- Live hardware webcam inference FPS (`GPU` vs `CPU` WebGL delegate in Chrome/Edge).
- Real-user multi-pose confusion matrix for `k-NN (k=3)` vs `Nearest-Centroid`.
- End-to-end camera-photon-to-screen latency.
