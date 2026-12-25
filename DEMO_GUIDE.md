# FloraVision AI 4.0 — Demo & Manual Acceptance Guide

## Part 1 — FloraVision Web Demo (`web/`)

Start locally:
```bash
cd web
npm run dev
```

### Camera-Free Demo Flow (No Webcam Required)
1. **Landing Page:** Verify `"Turn your hands into magic."` renders immediately crisp beside the luminous golden-centered violet lotus, waving **Bloom**, embedded cobblestone path, glowing lantern, butterflies, fireflies, and thin drifting petals. Test **Pause/Play** motion toggle, scroll through all 7 color worlds (inspect the frosted header staying legible over ivory sections and the SVG companion portraits in Section 2), and click **Enter the World**.
2. **Quick Start Onboarding:** Confirm the 5-step modal opens cleanly on first visit; step through or click **Skip**. Reload later to verify persistence.
3. **Magic Mode:** Move your pointer across the dark full-bleed stage to preview **Flowers**, **Butterflies**, **Stars**, **Companions** (try **Bloom / Sprout / Lumi / Nimbus**), **Floral Crown**, **Hand Skeleton**, and **Finger Counter**. Toggle **Clean View / Tracking On**.
4. **Gesture Guide (`?`):** Open from the header button, confirm all 6 gestures are clearly explained, and close with `Escape` or `×`.
5. **Create Mode (Air Canvas):** Draw a sweeping curve with the **Floral** brush (verify smooth even spacing), test **Classic / Neon / Particle / Rainbow**, **Eraser**, **Undo / Redo**, **Clear → Cancel / Confirm Clear**, and **Export PNG**.
6. **Explore Mode (Living Garden):** Verify the full-viewport 3D diorama with layered blossom trees, lily pond, lantern, fireflies, and grass tufts. Switch companions (**Bloom / Sprout / Lumi / Nimbus**), click **Plant** (`1`), click a flower to select/drag, click **Grow** (`2`), **Butterflies** (`3`), **Celebrate** (`4`), **Demo**, **Pause** (`0`), **Quality: High/Balanced**, and **Reset**.
7. **Advanced Tools:**
   - **Gesture Rules:** Add a `WHEN → DO` rule, test **Try it**, expand **Advanced table, cooldowns & JSON import/export**, test invalid JSON rejection, export JSON.
   - **Custom Poses:** Verify the Train button stays disabled until **≥ 10** positive examples are captured. Add 10 synthetic positives + 3 synthetic competing poses, train, and confirm the honest `SYNTHETIC` disclaimer and hold-out split readout.
   - **Inspector:** Confirm inactive live metrics show **`N/A`**, replay shared fixture `right_fist`, confirm the 21-landmark skeleton SVG renders, and test **Clear Local Data**.

### Live Webcam Check (Manual Hardware Required)
- Click **Enable Camera** inside Magic (or the header on Create/Explore).
- Confirm browser requests permission **only on click**, never on initial landing page load.
- Deny once to confirm badge reads **`Camera blocked — Demo Mode`** and button reads **`Retry Camera`**.
- Allow camera and verify live mirrored feed, **Clean View / Tracking On** skeleton toggle, and seamless tab switching **Magic → Create (Show/Hide Cam) → Explore → Magic** without interrupting the stream.
- Select **Floral Crown** in Magic and confirm lazy BlazeFace detection anchors the crown smoothly above your forehead with tilt alignment.
- Click **Stop Camera** or return to the landing page and verify the webcam LED turns off cleanly.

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
