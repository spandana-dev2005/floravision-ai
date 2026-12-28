# Third-Party Notices & Redistribution Licensing

FloraVision AI integrates the open-source libraries, runtime components, and pretrained models listed below. Original FloraVision code, character concepts (Bloom, Sprout, Lumi, Nimbus), SVG branding, and procedural shaders belong to the repository owner (**no project license file has been assigned yet pending owner approval**; MIT License is recommended for original code once GPLv3+/LGPLv3 redistribution notes below are acknowledged).

---

## Desktop Python Edition & Windows x64 Bundle (`FloraVisionAI.exe`)

*Exact license expressions verified against installed `.venv` package metadata (`dist-info`):*

| Component | Version | Verified License | Redistribution Notes |
| :--- | :--- | :--- | :--- |
| **PySide6 / Essentials / Addons / shiboken6** | `6.12.0` | `LGPL-3.0-only OR GPL-2.0-only OR GPL-3.0-only` | Distributed dynamically via PyInstaller `--onedir` (separate DLLs) to support LGPLv3 dynamic linking; include Qt license text and preserve ability to replace Qt shared libraries. |
| **OpenCV** (`opencv-python`, `opencv-contrib-python`) | `5.0.0.93` | `Apache-2.0` | Bundled `opencv_videoio_ffmpeg500_64.dll` includes FFmpeg runtime components (check LGPLv2.1+ obligations for broad commercial redistribution). |
| **MediaPipe** | `1.2.0` | `Apache-2.0` | Includes `tasks/c/libmediapipe.dll` and bundled models below. |
| **MediaPipe Pretrained Models** (`hand_landmarker.task`, `blaze_face_short_range.tflite`) | float16 v1 | `Apache-2.0` (Google) | Unmodified official MediaPipe Tasks models. |
| **NumPy** | `2.5.4` | `BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0` | Permissive; retain copyright notices. |
| **Pillow** | `13.0.0` | `MIT-CMU` (formerly HPND) | Permissive; retain copyright notices. |
| **PyAutoGUI** | `0.9.54` | `BSD-3-Clause` | Sub-packages: `PyGetWindow` (BSD), `PyRect` (BSD), `pyperclip` (BSD), `PyScreeze` (MIT), `pytweening` (MIT), `PyMsgBox` (BSD-3). |
| **MouseInfo** *(dev venv transitive via PyAutoGUI — **excluded from EXE**)* | `0.1.3` | `GPL-3.0-or-later` (`GPLv3+`) | Excluded via `excludes=["mouseinfo"]` in `FloraVision.spec`; FloraVision never calls `pyautogui.mouseInfo()` and PyAutoGUI guards its import gracefully. |
| **Matplotlib** *(eagerly imported by MediaPipe)* | `3.11.2` | PSF-based / Matplotlib 1.3+ | Sub-packages: `contourpy` (BSD-3), `cycler` (BSD-3), `kiwisolver` (BSD-3), `fontTools` (MIT), `pyparsing` (MIT), `python-dateutil` (Apache-2.0/BSD-3), `six` (MIT), `tzdata` (Apache-2.0). |
| **absl-py / flatbuffers** | `2.5.1` / `25.12.19` | `Apache-2.0` | Permissive. |
| **certifi** | `2026.10.23` | `MPL-2.0` | File-level copyleft; bundled unmodified. |
| **cffi / sounddevice / packaging / pycparser** | `2.1.1` / `0.5.6` / `26.3` / `3.12` | `MIT-0` / `MIT` / `Apache-2.0 OR BSD-2-Clause` / `BSD-3-Clause` | Permissive. |
| **MSVC Runtime** (`VCRUNTIME140.dll`, `VCRUNTIME140_1.dll`) | Bundled | Microsoft Visual C++ Redistributable | Standard Windows x64 C++ runtime DLLs bundled by PyInstaller. |
| **pytest** *(dev/test only — not bundled)* | `9.1.1` | `MIT` | Excluded from `FloraVisionAI.exe`. |

---

## Web Edition (`web/`)
- **React & React DOM (`19`)** — `MIT`
- **TypeScript (`5.8`)** — `Apache-2.0`
- **Vite (`6.4`)** — `MIT`
- **Three.js (`0.176`), React Three Fiber (`9.1`), Drei (`10.0`)** — `MIT`
- **GSAP & ScrollTrigger (`3.12`)** — Standard GreenSock License *(no-charge use; review license before commercial resale)*
- **Zustand (`5.0`)** — `MIT`
- **Lucide React (`0.511`)** — `ISC`
- **`@mediapipe/tasks-vision`** (WASM runtime copied at build time; local models `hand_landmarker.task` & `blaze_face_short_range.tflite`) — `Apache-2.0` (Google)
- **Vitest (`3.2`) & Playwright (`1.52`)** — `MIT` / `Apache-2.0`
- **Google Fonts (`Inter`, `JetBrains Mono`)** — `SIL Open Font License 1.1`

---

## Unresolved Redistribution Items (Owner Review Required)
1. **Project license selection:** No `LICENSE` file has been added yet pending owner decision.
2. **`MouseInfo 0.1.3` (`GPLv3+`):** Excluded from `FloraVisionAI.exe` via `FloraVision.spec`; source `.venv` still installs it transitively via `PyAutoGUI`, though FloraVision never imports or calls it.
3. **LGPLv3 (`PySide6` / `Qt6`) & FFmpeg (`opencv_videoio_ffmpeg500_64.dll`):** Dynamic linking in `--onedir` mode preserves library replaceability; verify full `COPYING.LESSER` / source-offer text if distributing binaries broadly outside academic/portfolio pre-release evaluation.
4. **Code signing:** `FloraVisionAI.exe` is unsigned (SmartScreen warning expected until signed with an EV/OV certificate).
