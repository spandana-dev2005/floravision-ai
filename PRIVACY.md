# FloraVision AI 5.0 — Privacy & Security

## Local-First Guarantee
- **Zero cloud inference:** Both **FloraVision Web** (`@mediapipe/tasks-vision` WASM) and **FloraVision Studio** (Python MediaPipe Tasks) process video exclusively on the user's device.
- **Zero camera uploads or recordings:** No frames, audio, or biometric identifiers are transmitted to any server or stored automatically.
- **Explicit permission only:** Camera permission is requested **only** when the user clicks **Enable Camera** inside the studio — never on initial page load.
- **No accounts, analytics, or tracking scripts.**

## Opt-In Landmark Recording
- Recording in **Vision Studio** is strictly opt-in, manual start/stop, capped at **450 frames**, and saves **normalized 21-point hand coordinates and relative timestamps only** — zero image or video data.
- Users can export or delete individual recordings or wipe all IndexedDB entries via **Intelligence Lab → Clear All Local Data**.

## Model & Runtime Asset Requests
- **Web Edition:** Loads `hand_landmarker.task` (7.82 MB), `blaze_face_short_range.tflite` (230 KB, lazy on Face Detection / Floral Crown), and locally copied MediaPipe WASM binaries from the same origin (`./models/`, `./wasm/`).
- **Fonts:** Optional Google Fonts stylesheets (`Inter`, `JetBrains Mono`) gracefully fall back to system fonts when offline.

## Automation & Desktop Safety
- **Web Automation Lab:** Rules are **disarmed by default**, strictly allowlisted (zero `eval` / arbitrary script execution), validated against `shared/schemas/gesture-rule.schema.json`, and scoped so background gestures cannot mutate the optional 3D Garden.
- **Desktop Virtual Mouse (`src/features/virtual_mouse.py`):** Disabled (`DISARMED`) and **Dry-Run Preview** by default, enforces `pyautogui.FAILSAFE = True`, uses a 2-second arming countdown, auto-releases held buttons on tracking loss/mode switch/exit, and provides `Esc` + Windows global `Ctrl+Shift+F12` emergency stops.

## Repository Hygiene
- `.venv/`, `node_modules/`, `web/public/wasm/`, build outputs, and user webcam captures are excluded from Git.
- No personal paths, credentials, API tokens, or webcam photos are committed.
