# FloraVision AI 5.2 — Final Manual Acceptance Checklist

Run this quick check on your Windows laptop with a **physical webcam** to confirm all v5.2 fixes before tagging `v5.2.0` / pushing to GitHub.

---

## Part A — FloraVision Web (`cd web && npm run dev`)

1. [ ] **Landing Page & Clean Disposal:** Confirm holographic wireframe 3D hand + energy conduits + translucent blossoms + butterflies animate smoothly, scroll to **Chapter 6** to verify animated SVG pipeline illumination, then click **Launch Studio**.
2. [ ] **Curtain / No-Hand AR Test (Critical v5.2 Fix!):** Enable camera, open **AR Experiences → Flower Fingers**, and step your hands out of frame (facing the curtain/background). Confirm **zero floating flowers appear** after the brief `220 ms` fade-out and the amber badge reads **`Tracking lost — raise a hand`**. Test **Floral Crown** with no face visible → zero phantom crown.
3. [ ] **Post-v5.2 Live Latency & `Cam Dropped`:** In **Vision Studio**, test **Balanced (`512px`)** and **Performance (`384px`)** presets. Note **`p50 / p95 ms`**, **`Infer / Disp Hz`** (expect improved FPS vs v5.1's `~15` beat-skipped rate!), and **`Cam Dropped`**.
4. [ ] **Gesture Accuracy Matrix:** Verify **Right & Left Open Palm** (`5f`, thumb counted), **Both Hands** (`10` fingers), **Fist**, **Peace Sign**, **Thumbs Up**, **One Finger**, **Pinch & Release**, **Swipe Left / Right**, tracking-loss recovery, and **Unknown** on awkward partial poses.
5. [ ] **Touchless Presentation Control:** In **Gesture Control**, toggle **Enable Touchless Control** ON, swipe Right → Left / Left → Right (`1/5 ↔ 2/5` without double-skipping), pinch-drag a pipeline card, then toggle OFF to disarm.
6. [ ] **Creative Studio (`Air Canvas`):** Switch to **Gesture** mode → verify **`HOVERING`** on non-Index poses, **`DRAWING ACTIVE`** on Index alone, **`TRACKING LOST — Stroke lifted safely`** when dropping hand out of frame (no stray line!), **Undo / Redo**, and **Export Transparent PNG**.
7. [ ] **Intelligence Lab & Persistence:** Record `≥ 10` live positives + `≥ 3` competing negatives, train **`k-NN (k=3)`**, test live match + unknown rejection, **reload the page** and confirm the saved profile persists, then optionally arm **Automation Lab** to confirm it fires its bound action.
8. [ ] **Privacy & Exit Cleanup:** Click **Home** (or close tab) and verify webcam LED turns off immediately. Confirm **zero** personal screenshots are placed inside `docs/screenshots/`.

---

## Part B — FloraVision Studio Desktop (`FloraVisionAI.exe` / `.\launch_flora.bat`)

9. [x] **Owner-confirmed (2026-12-27, manual physical webcam test on extracted standalone Windows x64 executable):** All 8 desktop features (Hand Tracking, Finger Counting, Flower Fingers, Flower Magic Effects, Face Detection & Floral Crown, Gesture Recognition, Air Canvas, and Virtual Mouse) verified working by the project owner. *(Recorded distinctly from agent-run automated tests.)*

---

## Verdict Rule
Mark **Ready for public release** (and approve license choice + GitHub push + Vercel deploy) once all 9 items pass on your physical hardware.
