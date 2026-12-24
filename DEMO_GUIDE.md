# FloraVision AI — Demo & Manual Acceptance Checklist

Use this guide for live demonstrations (academic reviews, hackathons, exhibitions) and for manual hardware verification of items the automated suite cannot test (physical webcam & real OS desktop cursor).

## Pre-Demo Setup
1. Close any app holding the webcam (Zoom, Teams, Windows Camera).
2. Double-click `launch_flora.bat` (or run `.\.venv\Scripts\python.exe main.py`).
3. Stand/sit in even front lighting ~50–80 cm from the webcam.
4. Click **▶ Start Camera** and confirm the status pill turns **● Camera active (Live)** and **FPS** updates.

---

## 8-Feature Live Demonstration Checklist

- [ ] **1. Hand Tracking:** Show right hand → 21 landmarks & `"Right Hand"` badge appear; add left hand → both tracked smoothly; cross/swap hands and confirm labels remain stable.
- [ ] **2. Finger Counting:** Count 0 → 1 → 2 → 3 → 4 → 5 on one hand, then add second hand to reach 10. Confirm **FINGERS** matches real finger count.
- [ ] **3. Flower Fingers:** Raise 1, 3, and 5 fingers → blossoms appear *only* on raised tips, rotate smoothly, follow hands near all 4 frame edges without clipping, and disappear when folded.
- [ ] **4. Flower Magic Effects:** Open palm → petal burst releases; wave palm gently → petals scatter with velocity; close fist → new petals stop while existing petals drift & fade. Adjust **Petal Intensity** slider and test **Clear Petals**.
- [ ] **5. Face Detection & Floral Crown:** Look straight ahead → golden floral crown sits above forehead. Tilt head left/right → crown tilts smoothly. Move out of frame → crown disappears cleanly. (Optional: test with 2 faces.)
- [ ] **6. Gesture Recognition:** Hold each pose ~1 second: ✊ Fist, ✋ Open Palm, ✌️ Peace Sign, 👍 Thumbs Up, 👆 One Finger, 🤘 Rock Sign. Confirm steady labels without flicker.
- [ ] **7. Air Canvas:**
  - [ ] Raise **only** index finger → strokes follow fingertip smoothly.
  - [ ] Form Rock Sign (index+pinky) and Peace Sign (index+middle) → **no** accidental lines drawn.
  - [ ] Switch through multiple color swatches (only active swatch bordered) and **Eraser**.
  - [ ] Adjust **Size** slider, test **Save PNG** (transparent) and **Save w/ Cam** (composited), and verify saved PNGs open correctly.
  - [ ] Switch to another mode and back → strokes remain intact until **Clear**.
- [ ] **8. Virtual Mouse (Safe Procedure):**
  - [ ] Confirm initial state is **Disarmed (Safe)** and **Dry-Run Preview** is checked.
  - [ ] Click **Enable Mouse** → move index fingertip and pinch inside active box; verify reticle updates and OS cursor does **not** move.
  - [ ] Press **`Esc`** → immediately returns to **Disarmed (Safe)**.
  - [ ] *(Optional live OS test)* Open a blank Notepad/folder window away from important buttons. Uncheck **Dry-Run Preview**, click **Enable Mouse**, wait 2s countdown, move cursor slightly, test one quick pinch click, then press **`Ctrl+Shift+F12`** while another window has focus and confirm immediate disarm!
  - [ ] Confirm stopping the camera or switching modes while armed immediately disarms Virtual Mouse.

---

## Camera & Window Reliability Checks
- [ ] Test **Stop Camera** → webcam LED turns off, telemetry resets to standby (`0`, `—`, `None`, `—`).
- [ ] Restart camera twice in a row → no lock error or crash.
- [ ] Test `F11` fullscreen preview and `Esc` exit.
- [ ] Resize window smaller (`~1024×768`) and maximize (`1920×1080`) → no clipped buttons or overlapping labels.
- [ ] Close app while camera is running → webcam releases cleanly (LED turns off).
