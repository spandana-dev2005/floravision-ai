# FloraVision AI 5.0 — 10-Minute Manual Acceptance Checklist

Use this guide with a **physical webcam** on your Windows laptop. Automated tests cannot verify real-world lighting, hardware camera drivers, or OS mouse safety.

---

## Part A — FloraVision Web (`cd web && npm run dev`)

1. [ ] **Start & Stop Camera:** Confirm landing page never prompts for webcam. Click **Launch Studio** → **Enable Camera**. Confirm badge changes cleanly (`Allow camera…` → `Loading vision model…` → `Camera Live`) and button switches to **Stop Camera**. Stop camera and verify webcam LED turns off.
2. [ ] **Each Hand Independently:** Raise **right** hand facing camera (palm open) → verify label reads **`Right #1 • 5f Open Palm`** (NOT `Left`!). Repeat with **left** hand → **`Left #... • 5f Open Palm`**.
3. [ ] **Both Hands Together:** Hold both hands up (3 + 4 fingers) → verify total reads **`7 Fingers • 2 Hands`** and swapping positions preserves `#trackId` badges.
4. [ ] **Finger Counting (0 → 10):** Count 0, 1, 2, 3, 4, 5 on one hand, then 6–10 across two hands. Confirm landmarks sit **directly over your real knuckles and fingertips** even when resizing the browser window (`contain` alignment!).
5. [ ] **Static Gestures:** Test `Fist`, `Open Palm`, `Peace Sign`, `Thumbs Up`, `One Finger`, `Rock Sign`. Toggle **Relaxed-thumb poses** ON/OFF if thumb triggers `"Unknown"`.
6. [ ] **Temporal Swipes:** Move open hand briskly Left → Right and Right → Left across the camera. Verify badge briefly reports **`Swipe Right`** / **`Swipe Left`**. Verify holding a static pose never fires a swipe.
7. [ ] **Air Canvas (`Creative Studio`):** Select **Gesture** mode + **Show Camera Backdrop**. Raise **only Index finger** to draw (try **Rock Sign** and **Peace Sign** — confirm they do NOT draw!). Drop hand out of frame and re-enter elsewhere — confirm NO stray connecting line bridges the gap. Export **Transparent PNG**.
8. [ ] **AR Experiences (`Flower Fingers` / `Floral Crown`):** Test blossoms anchored directly on raised fingertips; switch to **Floral Crown**, tilt head left/right, confirm smooth alignment. Switch to **3D Garden (Demo)** and confirm it starts at `6 / 40 blooms` without auto-spawning.
9. [ ] **Automation Lab:** Keep **Enable Live Rules** OFF first → wave Open Palm in **Vision Studio** → confirm Garden stays `6 / 40`. Now arm **Enable Live Rules**, open **Gesture Control**, swipe Right → confirm slide advances to `2 / 5`.
10. [ ] **Module Switching Continuity:** While camera is live, switch **Vision Studio → Creative Studio → AR Experiences → Gesture Control → Vision Studio**. Confirm the webcam stays live with no blanking or duplicate stream LED flicker.
11. [ ] **Exit Cleanup:** Click **Home** (or close tab) → confirm webcam LED turns off immediately.

---

## Part B — FloraVision Studio Desktop (`.\launch_flora.bat`)

12. [ ] **Safe Virtual Mouse Check:**
    - Confirm default state is **Disarmed (Safe)** with **Dry-Run Preview** checked.
    - Click **Enable Mouse**, verify preview reticle moves with zero OS cursor movement, press **`Esc`** to disarm.
    - *(Optional live OS check)* Open a blank Notepad window, uncheck Dry-Run Preview, wait 2s countdown, test gentle movement + quick pinch click, then press **`Ctrl+Shift+F12`** from another focused window to confirm global emergency stop.
    - Close app while camera is running → webcam LED turns off cleanly.

---

## Verdict Rule
Mark **Ready for release** only after all 12 items pass on physical hardware. Until then, status remains **Ready for manual acceptance testing**.
