# 🌸 FloraVision AI

> **Your Hands. Your Imagination. AI in Motion.**

FloraVision AI (`v0.2.0`) is a **local, privacy-first Windows desktop computer vision application** built with PySide6, OpenCV, and the MediaPipe Tasks API. It turns any standard webcam into an interactive canvas for real-time hand tracking, floral augmented reality, gesture recognition, air drawing, and safe touchless cursor control — with **no cloud APIs, no logins, and no data uploads**.

---

## ✨ Implemented Features (All 8 Modes)

| # | Feature Mode | Description | Status |
| :-: | :--- | :--- | :--- |
| 1 | **🖐️ Hand Tracking** | Real-time 21 3D landmark tracking & skeletal overlay for 1–2 hands (MediaPipe Tasks `VIDEO` mode) with stable cross-frame ID association. | Implemented (UI + Tests verified; live webcam check pending) |
| 2 | **🔢 Finger Counting** | Scale-invariant finger state detection for Left, Right, and combined counts (0–10), aware of mirrored selfie orientation. | Implemented (UI + Tests verified; live webcam check pending) |
| 3 | **🌸 Flower Fingers** | Animated 6-petal procedural blossoms with ROI-clipped radial glows, swaying stems, leaves, stamens & sparkles pinned strictly to raised fingertips. | Implemented (UI + Tests verified; live webcam check pending) |
| 4 | **✨ Flower Magic Effects** | Delta-time petal particle physics triggered by open palm & hand sweep velocity, with wind drift, gravity, fade-out, intensity slider, and particle cap. | Implemented (UI + Tests verified; live webcam check pending) |
| 5 | **👑 Face Detection & Floral Crown** | MediaPipe BlazeFace short-range detector + EMA-smoothed, head-tilt-aligned golden floral crown with jewels, spires, leaves & rotating flowers. | Implemented (Model cached + UI + Tests verified; live webcam check pending) |
| 6 | **✌️ Gesture Recognition** | Six static gestures (`Fist`, `Open Palm`, `Peace Sign`, `Thumbs Up`, `One Finger`, `Rock Sign`) reusing `FingerCounter` states with independent per-hand 7-frame majority-vote smoothing. | Implemented (UI + Tests verified; live webcam check pending) |
| 7 | **🎨 Air Canvas** | Thread-safe persistent BGRA canvas with dirty-region compositing, 6 colors, eraser, brush size slider, clear, transparent PNG export, and camera-composited snapshot export. Strictly activated by Index-only pointing (blocks Rock Sign/Peace Sign). | Implemented (UI + Tests verified; live webcam check pending) |
| 8 | **🖱️ Virtual Mouse** | Safe touchless cursor control via replaceable backend (`PyAutoGUI` with enforced `FAILSAFE = True`). Defaults to **Disarmed + Dry-Run Preview**, 2s live arming countdown, pinch hysteresis for click / double-click / drag, `Esc` & `Ctrl+Shift+F12` emergency stops, and auto-disarm on tracking loss/stop/mode switch. | Implemented (Mocked backend + UI verified; live OS test pending) |

---

## 🏗️ Project Architecture

```text
FloraVision AI/
├── assets/
│   ├── flowers/                 # Notes on procedural floral rendering
│   ├── models/
│   │   ├── hand_landmarker.task         # Local MediaPipe HandLandmarker model (7.8 MB)
│   │   └── blaze_face_short_range.tflite # Local MediaPipe BlazeFace model (229 KB)
│   └── ui/
│       ├── floravision_logo.svg         # Original botanical AI SVG logo
│       ├── camera_placeholder.svg       # Original inactive camera illustration
│       ├── app_icon.png                 # 256×256 RGBA window icon
│       └── app_icon.ico                 # Multi-res Windows packaging icon
├── config/
│   └── settings.py              # App metadata, palette, resolutions, feature registry
├── src/
│   ├── core/
│   │   ├── logging_config.py    # Local rotating logger & PyInstaller resource_path()
│   │   └── feature_controller.py # Thread-safe FeatureMode state & capability gating
│   ├── camera/
│   │   └── camera_manager.py    # QThread capture, feature-gated pipeline, frame ack gate
│   ├── tracking/
│   │   ├── hand_tracker.py      # MediaPipe HandLandmarker (Tasks VIDEO + Solutions fallback)
│   │   ├── hand_identity.py     # Stable cross-frame hand track IDs & control-hand picker
│   │   ├── finger_counter.py    # Scale-invariant 0–10 finger counter
│   │   └── face_detector.py     # Hardened BlazeFace detector + keypoints + track IDs
│   ├── gestures/
│   │   ├── gesture_recognizer.py # 6-pose classifier reusing FingerCounter + per-hand smoother
│   │   └── finger_counter.py    # Deprecated compatibility wrapper -> tracking.finger_counter
│   ├── effects/
│   │   └── flower_effects.py    # ROI blossoms, tilt-aligned crown & petal particle engine
│   ├── features/
│   │   ├── air_canvas.py        # Thread-safe dirty-ROI BGRA canvas + PNG export
│   │   ├── virtual_painter.py   # Deprecated compatibility wrapper -> features.air_canvas
│   │   └── virtual_mouse.py     # Safe VirtualMouse state machine & global hotkey watcher
│   └── ui/
│       ├── theme.py             # Botanical AI QSS theme & focus indicators
│       ├── header_widget.py     # Logo, camera/resolution selectors, Start/Stop controls
│       ├── preview_widget.py    # Viewport, telemetry cards, contextual toolbars
│       ├── guide_widget.py      # Keyboard-accessible 8-card mode selector & spotlight
│       └── main_window.py       # Window assembly, shortcuts (Esc, F11), PNG dialogs
├── tests/                       # 154 deterministic unit, integration & offscreen UI tests
├── launch_flora.bat             # One-click Windows launcher using .venv
├── setup_windows.bat            # Reproducible Windows venv setup script
├── FloraVision.spec             # PyInstaller --onedir build specification
├── requirements.txt             # Runtime dependencies
├── requirements-lock.txt        # Verified exact installed versions
└── main.py                      # Application entry point
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for pipeline diagrams and threading guarantees.

---

## 🚀 Quick Start (Windows)

### Prerequisites
- Windows 10 / 11 with a webcam (for live camera modes)
- Python **3.10+** (verified on **Python 3.15.0**)

### Option A — Automated Setup & Launch
```bat
setup_windows.bat
launch_flora.bat
```

### Option B — Manual PowerShell Commands
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
```

---

## 🧠 Model Assets & Offline Operation

Both required MediaPipe model files are already cached locally under `assets/models/`:

| File | Size | SHA-256 |
| :--- | ---: | :--- |
| `hand_landmarker.task` | 7,819,105 bytes | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` |
| `blaze_face_short_range.tflite` | 229,746 bytes | `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f` |

Once present locally, **all 8 features operate 100% offline**. If a model file is deleted, FloraVision attempts a single locked, atomic HTTPS download from Google's official MediaPipe model storage (`storage.googleapis.com/mediapipe-models/...`) with a 15-second timeout and integrity checks (`TFL3` magic bytes + minimum file size for BlazeFace).

---

## ✌️ Gesture Reference

| Gesture | Hand Pose | Used In |
| :--- | :--- | :--- |
| ✊ **Fist** | All 5 fingers folded | Gesture Recognition, stops Flower Magic spawning |
| ✋ **Open Palm** | All 5 fingers raised | Gesture Recognition, bursts Flower Magic petals |
| ✌️ **Peace Sign** | Index + Middle raised | Gesture Recognition (does **not** draw) |
| 👍 **Thumbs Up** | Only Thumb raised | Gesture Recognition |
| 👆 **One Finger** | Only Index raised (Middle, Ring, Pinky down) | Gesture Recognition, **Air Canvas drawing** |
| 🤘 **Rock Sign** | Index + Pinky raised | Gesture Recognition (does **not** draw) |
| 🤏 **Thumb-Index Pinch** | Short pinch / hold & move | **Virtual Mouse** click, double-click, drag |

---

## 🛡️ Virtual Mouse Safety

Virtual Mouse is intentionally locked down for safe desktop demos:
- **Disabled (`Disarmed`) by default** — selecting the card never moves your cursor.
- **Dry-Run Preview checked by default** — displays cursor reticle & pinch state with zero OS events.
- **2-second arming countdown** before live OS control engages.
- **`pyautogui.FAILSAFE = True` enforced** (move cursor to top-left corner to abort).
- **Emergency Stops:** Click **Disable / Stop**, press **`Esc`** (in-app), or press **`Ctrl+Shift+F12`** (Windows global hotkey, works even when unfocused).
- Automatically disarms and releases any held mouse button on tracking loss, mode switch, camera stop/error, backend exception, or window close.

---

## 🔒 Privacy

- All vision inference runs **locally** on your CPU/device.
- No cloud APIs, accounts, telemetry, background uploads, or facial identity recognition.
- Camera frames are **never recorded automatically**; PNG snapshots are saved only when you click a Save button and confirm a file path.
- Local rotating diagnostics log (`logs/floravision.log`, max 1 MB × 3) records operational status only (no images or biometric data).

---

## 🧪 Running Tests

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe -m pytest tests -q
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m compileall -q main.py config src
```

See [TEST_REPORT.md](TEST_REPORT.md) for verified results and [DEMO_GUIDE.md](DEMO_GUIDE.md) for the manual webcam acceptance checklist.

---

## 📦 Windows Standalone Packaging

`FloraVision.spec` provides a PyInstaller `--onedir` configuration compatible with **PyInstaller ≥ 6.21.0** (Python 3.15 support). See the packaging notes in `HANDOVER.md` before building inside OneDrive-synced directories (use `--distpath` / `--workpath` outside OneDrive if sync locks occur).

---

## Third-Party Attribution

- **PySide6 / Qt6** (LGPLv3 / GPLv3 / Commercial)
- **OpenCV** (`opencv-python`, `opencv-contrib-python`, Apache-2.0)
- **MediaPipe Tasks & Pretrained Models** (Apache-2.0, Google)
- **NumPy** (BSD-3-Clause), **Pillow** (HPND), **PyAutoGUI** (BSD-3-Clause)
