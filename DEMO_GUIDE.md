# FloraVision AI 5.1 — 10-Minute Manual Acceptance Checklist

Use this guide with a **physical webcam** on your Windows laptop. Automated tests cannot verify real-world lighting, hardware camera drivers, live p50/p95 FPS, or OS mouse safety.

---

## Part A — FloraVision Web (`cd web && npm run dev`)

1. [ ] **Landing Hero & Disposal:** Confirm articulated 3D hand + 5 fingertip blossoms + butterflies animate smoothly with zero clipping, then click **Launch Studio** and confirm CPU usage drops / hero loops stop.
2. [ ] **Start & Stop Camera:** Confirm landing page never prompts for webcam. Click **Enable Camera**. Confirm badge switches cleanly (`Allow camera…` → `Loading vision model…` → `Camera Live`) and button switches to **Stop Camera**. Stop camera and verify webcam LED turns off.
3. [ ] **Live v5.1 Performance Telemetry (Record Before/After!):** Test all 3 **Performance Preset** options in **Vision Studio** (`Performance 384px`, `Balanced 512px`, `High Quality 768px`). Record actual **`p50 / p95 ms`**, **`Infer / Disp Hz`**, **`Delegate`**, and **`Cam Dropped`** (confirm `Cam Dropped` stays near `0`, NOT `366`!).
4. [ ] **Each Hand + 3D Thumb Consensus:** Hold **right** hand open facing camera (`Right #1 • 5f Open Palm`), tilt slightly sideways, and show the back of your hand — confirm thumb counts accurately and Open Palm no longer falls back to `Unknown`. Repeat with **left** hand.
5. [ ] **Both Hands Together:** Hold both hands up (3 + 4 fingers) → confirm **`7 Fingers • 2 Hands`** and stable `#trackId` tracking when hands swap positions.
6. [ ] **Gesture Control (`Enable Touchless Control`):** Open **Gesture Control**, toggle **Enable Touchless Control** ON, swipe briskly Right → Left and Left → Right → confirm slides advance/retreat (`1 / 5` ↔ `2 / 5`). Pinch over a Spatial Pipeline card (`MediaPipe Tasks`, `One Euro Filter`, `Gesture FSM`) and drag smoothly.
7. [ ] **Creative Studio (`Air Canvas`):** Switch to **Gesture** mode + adjust **Backdrop opacity** slider. Raise **only Index finger** → confirm banner switches to **`DRAWING ACTIVE`** (Rock/Peace stay **`HOVERING`**). Drop hand out of frame → confirm **`TRACKING LOST — Stroke lifted safely`** with zero stray connecting line. Draw quickly with **Mouse** → verify silky smooth curves, then export **Transparent PNG**.
8. [ ] **AR Experiences:** Check **Flower Fingers** (5 distinct palm-scaled blossoms), **Floral Crown** (tilt head left/right for smooth alignment), and **3D Garden (Demo)** (starts at `6 / 40`, no auto-spawning).
9. [ ] **Automation Lab:** Keep **Enable Live Rules** OFF while waving Open Palm in **Vision Studio** → confirm Garden stays `6 / 40`. Confirm JSON import validation rejects malformed payloads.
10. [ ] **Intelligence Lab (8-Step Trainer):** Follow `1. Name → 2. Preview → 3. Live Positives (≥10) → 4. Live Competing (≥3) → 5. Train → 6. Evaluate → 7. Test Live → 8. Saved`. Verify honest `live` count & `Unknown` rejection on an unrelated pose.
11. [ ] **Module Switching & Exit Cleanup:** Switch `Vision → Control → Creative → AR → Vision` while camera is live (no stream flicker). Click **Home** → webcam LED turns off immediately.

---

## Part B — FloraVision Studio Desktop (`.\launch_flora.bat`)

12. [ ] **Safe Virtual Mouse Check:**
    - Confirm default state is **Disarmed (Safe)** with **Dry-Run Preview** checked.
    - Click **Enable Mouse**, verify preview reticle moves with zero OS cursor movement, press **`Esc`** to disarm.
    - *(Optional live OS check)* Open a blank Notepad window, uncheck Dry-Run Preview, wait 2s countdown, test gentle movement + quick pinch click, then press **`Ctrl+Shift+F12`** from another focused window to confirm global emergency stop.
    - Close app while camera is running → webcam LED turns off cleanly.

---

## Verdict Rule
Mark **Ready for release** only after all 12 items pass on physical hardware and v5.1 live `p50 / p95 ms` numbers are recorded in `BENCHMARKS.md`. Until then, status remains **Ready for manual acceptance testing**.
