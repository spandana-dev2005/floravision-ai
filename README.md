# 🌸 FloraVision AI

> **Your Hands. Your Imagination. AI in Motion.**

FloraVision AI is a modern, interactive desktop computer vision application that merges real-time AI hand & face perception with generative visual effects, air drawing, and touchless virtual mouse control.

---

## ✨ Features Roadmap

| Feature | Description | Status |
| :--- | :--- | :--- |
| **🖐️ Hand Tracking** | Real-time 21 3D landmark tracking using MediaPipe Hands | Coming Soon |
| **🔢 Finger Counting** | Responsive multi-finger open/closed detection (0 to 5) | Coming Soon |
| **🌸 Flower Fingers** | Digital blooming cherry blossoms projected over active fingertips | Coming Soon |
| **✨ Flower Magic Effects** | Particle physics engine releasing floating petal trails with palm gestures | Coming Soon |
| **👑 Face Detection** | Facial landmark mesh anchoring dynamic floral crowns & cosmetics | Coming Soon |
| **✌️ Gesture Recognition** | Classification of poses (Peace ✌️, Thumbs Up 👍, Fist ✊, Open Palm 🖐️) | Coming Soon |
| **🎨 Virtual Drawing** | Air Canvas painting with index finger pointer and multi-color palettes | Coming Soon |
| **🖱️ Virtual Mouse** | Screen space coordinate mapping and pinch-to-click OS cursor control | Coming Soon |

---

## 🏗️ Project Architecture

```text
FloraVision AI/
├── assets/
│   ├── flowers/                # Transparent floral PNG overlays & sprites
│   └── ui/                     # UI graphics & branding assets
├── config/
│   ├── __init__.py
│   └── settings.py             # Colors, window dimensions, feature registry
├── src/
│   ├── __init__.py
│   ├── camera/
│   │   ├── __init__.py
│   │   └── camera_manager.py   # OpenCV capture lifecycle & FPS management
│   ├── tracking/
│   │   ├── __init__.py
│   │   ├── hand_tracker.py     # 21-landmark hand tracking
│   │   └── face_detector.py    # Face detection & facial landmarks
│   ├── gestures/
│   │   ├── __init__.py
│   │   ├── finger_counter.py   # Finger up/down counting logic
│   │   └── gesture_recognizer.py # Pose and gesture classification
│   ├── effects/
│   │   ├── __init__.py
│   │   └── flower_effects.py   # Floral particle trails & crown overlays
│   ├── features/
│   │   ├── __init__.py
│   │   ├── virtual_painter.py  # Virtual air drawing canvas
│   │   └── virtual_mouse.py    # Touchless OS mouse cursor control
│   └── ui/
│       ├── __init__.py
│       ├── theme.py            # Modern QSS styles, soft blue & violet accents
│       ├── header_widget.py    # Branding, status badge, camera controls
│       ├── preview_widget.py   # Central camera workspace & telemetry cards
│       ├── guide_widget.py     # Interactive right-side feature cards & guide
│       └── main_window.py      # Main application window assembly
├── tests/
│   ├── __init__.py
│   └── test_ui_syntax.py       # Syntax validation & structural unit tests
├── .gitignore                  # Environment, cache, and OS exclusions
├── requirements.txt            # Python dependencies (PySide6, OpenCV, MediaPipe)
├── README.md                   # Project documentation
└── main.py                     # Application entry point
```

---

## 🚀 Getting Started

### 1. Prerequisites
- Python 3.10+ installed and added to PATH.

### 2. Installation
Create and activate a virtual environment, then install dependencies:
```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
source .venv/bin/activate

pip install -r requirements.txt
```

### 3. Launching the Interface
```bash
python main.py
```
*(In this initial phase, the user interface will launch with a camera feed placeholder and an interactive Explore Features guide. Vision modules will connect in subsequent steps.)*
