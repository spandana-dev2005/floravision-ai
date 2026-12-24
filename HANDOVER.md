# FloraVision AI — Handover Notes

## Current State (`v0.2.0`)
- All **8 features** are implemented, wired into the PySide6 UI via `FeatureController`, and backed by **154 automated tests** (unit, regression, mocked integration, local model smoke tests, and offscreen Qt UI checks).
- Both MediaPipe models (`hand_landmarker.task` and `blaze_face_short_range.tflite`) are cached locally in `assets/models/` and verified offline.
- Local Git repository initialized at project root with baseline commit `2f8e477`. **Nothing has been pushed to any remote.**

## Verification Status vs Remaining Manual Steps
- **Verified automatically:**
  - `.venv` integrity (`Python 3.15.0`, `pip check` clean, all imports ok)
  - 154/154 unit/integration/UI tests (`unittest` & `pytest`)
  - Real local MediaPipe model load & blank-frame inference for both HandLandmarker & BlazeFace
  - `compileall` across `main.py`, `config`, `src`
  - Offscreen `MainWindow` startup/shutdown (`exit code 0`)
  - Synthetic 1280×720 rendering benchmarks
- **Pending manual user verification (requires physical webcam & visible desktop):**
  - Run `DEMO_GUIDE.md` end-to-end with a real webcam and confirm visual quality, real webcam FPS, face detection + head-tilt crown alignment, and safe live Virtual Mouse control including `Ctrl+Shift+F12` global stop while unfocused.
- **Standalone PyInstaller packaging (`FloraVision.spec`):**
  - PyInstaller `>= 6.21.0` supports Python 3.15 officially, including lazy-import hooks.
  - PyInstaller is **not yet installed** in `.venv` to keep the working environment clean and avoid large build artifacts inside OneDrive. To build later (preferably pointing `--workpath` and `--distpath` outside OneDrive):
    ```powershell
    .\.venv\Scripts\python.exe -m pip install "pyinstaller>=6.21.0"
    .\.venv\Scripts\python.exe -m PyInstaller --noconfirm --clean --workpath "$env:TEMP\fv_build" --distpath "$env:TEMP\fv_dist" FloraVision.spec
    ```
    Then test `"$env:TEMP\fv_dist\FloraVisionAI\FloraVisionAI.exe"` independently of `.venv`.

## Quick Resume Commands
```powershell
git status
git log --oneline -n 10
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
.\launch_flora.bat
```
