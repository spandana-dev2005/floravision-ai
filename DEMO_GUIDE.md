# FloraVision AI 3.0 — Demo & Manual Acceptance Guide

## Part 1 — FloraVision Web Demo (`web/`)

Start locally:
```bash
cd web
npm run dev
```

### Camera-Free Demo Flow (No Webcam Required)
1. **Landing Page:** Verify **The world is at your fingertips.**, moving 3D hero bloom + **Bloom**, **Sprout**, **Lumi**, Pause/Play motion toggle, scroll to **Companions** and test pose buttons (`Wave`, `Jump`, `Dance`, `Celebrate`, `Sleep`), test **Section 4** deterministic gesture preview buttons.
2. **Gesture Garden:** Click **Enter Studio** → press **`1`** (Plant Seed), click a flower to drag it, press **`2`** (Grow), **`3`** (Butterflies), **`4`** (Celebrate), **`+`/`-`** (Scale), **`0`** (Pause), and **Play Sample Gestures**.
3. **Companions Playground:** Switch between **Bloom**, **Sprout**, **Lumi**, **Nimbus**, click the floor ring to guide them, click the companion directly to pick up & drop.
4. **Gesture Composer:** Create a custom rule, test conflict warning when duplicating a gesture, export JSON, test invalid JSON rejection, reload page to confirm IndexedDB persistence.
5. **Web Air Canvas:** Try `Classic`, `Neon`, `Floral`, `Particle`, and `Rainbow` brushes, test **Eraser**, **Undo/Redo**, and **PNG** export.
6. **Gesture Trainer *(P1)*:** Capture 5+ samples (synthetic or live), train nearest-centroid profile, inspect hold-out evaluation count & accuracy, test prediction.
7. **Developer Lab:** Replay shared JSON fixtures (`SYNTHETIC` labeled), confirm **21-Landmark Inspector** renders dots, confirm unavailable live metrics read **N/A**, test **Clear Local Data**.

### Live Webcam Check (Manual Hardware Required)
- Click **Enable Live Camera** inside Studio.
- Verify browser asks permission only on click (never on initial page load).
- Verify mirrored webcam preview appears in the bottom-left sidebar, **Developer Lab** switches to `Live Camera` with real latency/FPS/track IDs.
- Test **Open Palm**, **One Finger**, **Peace Sign**, **Thumbs Up**, **Pinch**, and **Two-hand expansion**.
- Click **Stop Camera** or return **Home** and confirm webcam LED turns off.

---

## Part 2 — FloraVision Studio Desktop Demo (Windows, `main.py`)

Start locally with `launch_flora.bat` (or `.\.venv\Scripts\python.exe main.py`).

- [ ] **1. Hand Tracking:** 1 & 2 hands, swap hands, confirm stable badges.
- [ ] **2. Finger Counting:** Count 0 → 5 → 10.
- [ ] **3. Flower Fingers:** Blossoms strictly on raised tips; safe at all 4 edges.
- [ ] **4. Flower Magic Effects:** Open palm bursts, wave scatters, fist stops spawning.
- [ ] **5. Face Detection & Floral Crown:** Face crown tracks smoothly with head tilt; vanishes when face leaves.
- [ ] **6. Gesture Recognition:** Fist, Open Palm, Peace Sign, Thumbs Up, One Finger, Rock Sign.
- [ ] **7. Air Canvas:** Index-only draws (Rock/Peace ignored), 6 colors, Eraser, Size slider, **Save PNG** / **Save w/ Cam**, Clear.
- [ ] **8. Virtual Mouse (Safe Procedure):**
  1. Confirm default **Disarmed (Safe)** and **Dry-Run Preview** checked.
  2. Click **Enable Mouse**, verify reticle moves with zero OS cursor movement, press **`Esc`** to disarm.
  3. *(Optional live OS test)* Open a blank Notepad window, uncheck Dry-Run Preview, click **Enable Mouse**, wait 2s countdown, move slightly + quick pinch click, then press **`Ctrl+Shift+F12`** while another window is focused to confirm global emergency stop.
- [ ] Close app while camera is running → webcam LED turns off cleanly.
