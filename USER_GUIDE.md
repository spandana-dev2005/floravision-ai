# FloraVision AI — User Guide

## Getting Started

1. Launch the app via `launch_flora.bat` (or `.\.venv\Scripts\python.exe main.py`).
2. *(Optional)* In the top header, pick a camera device (`Auto Camera (0→2)` works on most Windows laptops and avoids IR sensor conflicts) and resolution (`HD 1280×720`, `Balanced 960×540`, or `Fast 640×480`).
3. Click **▶ Start Camera**. The live mirrored video stream appears in the center workspace.
4. Click (or Tab + press `Enter`/`Space` on) any card in the **Feature Modes** panel on the right to switch modes immediately without restarting the webcam.

---

## Mode-by-Mode Controls

### 1. Hand Tracking
- Show one or both hands. Displays 21 tracked landmarks, violet skeleton bones, emerald fingertips, and handedness pills.

### 2. Finger Counting
- Raise or fold fingers on either hand. The **FINGERS** card shows Left, Right, and Total (0–10).

### 3. Flower Fingers
- Raise any fingers to bloom animated color-coded 6-petal flowers on raised fingertips only. Fold a finger to hide its flower.

### 4. Flower Magic Effects
- Open your palm to release a burst of drifting petals.
- Move your open palm gently to scatter petals along your hand's velocity.
- Close your hand into a fist to stop spawning new petals (existing petals fade naturally).
- Use the bottom **Petal Intensity** slider (`0.4×–1.8×`) or **Clear Petals** button.

### 5. Face Detection & Floral Crown
- Look toward the camera. A golden floral crown with leaves, jewels, spires, and rotating blossoms floats above your forehead and follows head tilt smoothly.
- Supports multiple faces simultaneously; disappears automatically when no face is detected.
- *Tip:* Hand tracking is paused during this mode to save CPU.

### 6. Gesture Recognition
- Displays one of six poses with emoji and handedness in the **GESTURE** card:
  - ✊ Fist, ✋ Open Palm, ✌️ Peace Sign, 👍 Thumbs Up, 👆 One Finger, 🤘 Rock Sign.

### 7. Air Canvas
- **Draw:** Raise **only** your index finger (keep middle, ring, and pinky folded).
- **Lift pen:** Fold your index finger or raise a second finger (Peace Sign and Rock Sign will **not** accidentally draw).
- **Bottom toolbar:**
  - Pick from **6 colors** (Rose, Violet, Sky, Mint, Gold, Coral) or **Eraser (`⌫`)**.
  - Adjust **Size** slider (`2–32 px`).
  - **Save PNG** exports your drawing with a transparent background.
  - **Save w/ Cam** composites your drawing over the latest mirrored camera frame.
  - **Clear** wipes all strokes.
- Your drawing is preserved if you switch to another mode and come back, until you click **Clear** or close the app.

### 8. Virtual Mouse (Safe Mode)
1. **Dry-Run Preview** is **checked by default**. Click **Enable Mouse** to test cursor tracking and pinch indicators safely inside the video window with zero OS cursor movement.
2. Adjust **Smooth** slider if the reticle feels too jittery or too sluggish.
3. For real OS cursor control, uncheck **Dry-Run Preview**, click **Enable Mouse**, and wait for the **2-second countdown** inside the framed active box.
   - Move **index fingertip** inside the box to move the cursor.
   - Quick **thumb-index pinch** → Left Click (two quick pinches → Double-Click).
   - **Hold/move while pinched** → Click & Drag (release pinch to drop).
4. **Emergency Stop anytime:**
   - Press **`Esc`** (when FloraVision AI is focused)
   - Press **`Ctrl+Shift+F12`** (works globally on Windows even when unfocused)
   - Click **Disable / Stop (Esc)**
   - Or slam the mouse cursor to the top-left corner of the screen (`PyAutoGUI` failsafe).

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `F11` | Toggle Fullscreen Preview |
| `Esc` | Emergency Stop Virtual Mouse (priority 1), or exit Fullscreen Preview (priority 2) |
| `Ctrl+Shift+F12` | Global Windows Emergency Stop for Virtual Mouse |
| `Tab` + `Enter` / `Space` | Focus & activate feature mode cards |

---

## Troubleshooting

- **Camera unavailable / black screen:** Try switching the header dropdown from `Auto` to `Camera 1` or `Camera 2`, close Teams/Zoom/Camera apps, and check **Windows Settings → Privacy & security → Camera**.
- **Low FPS on older laptops:** Switch resolution in the header to `Balanced 960×540` or `Fast 640×480` before clicking **Start Camera**.
- **BlazeFace model error:** Confirm `assets/models/blaze_face_short_range.tflite` exists (~229 KB); if missing offline, connect once so FloraVision downloads and verifies it automatically.
- **Diagnostics log:** Check `logs/floravision.log` (stores operational messages only, never camera images).
