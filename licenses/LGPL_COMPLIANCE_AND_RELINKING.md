# LGPL Compliance, Source Availability & Dynamic-Library Replacement Guide

This document applies to the **FloraVision AI v5.2.0-rc.2 Windows x64 portable distribution** (`FloraVisionAI.exe`, PyInstaller `--onedir` layout).

Original FloraVision AI source code is licensed under the **MIT License** (`LICENSE`, `Copyright (c) 2026 Spandana Hiremath`). **Third-party LGPL components are NOT relicensed under MIT**; they remain governed by their respective upstream GNU licenses bundled in this `licenses/` directory:

- `licenses/LGPL-3.0.txt` — GNU Lesser General Public License v3.0 (verbatim official FSF text)
- `licenses/GPL-3.0.txt` — GNU General Public License v3.0 (verbatim official FSF text, incorporated by reference in LGPLv3 §0)
- `licenses/LGPL-2.1.txt` — GNU Lesser General Public License v2.1 (verbatim official FSF text)
- `licenses/OPENCV-3RD-PARTY-and-FFMPEG-LGPL21.txt` — OpenCV wheel bundled third-party licenses (includes FFmpeg LGPLv2.1 notice)

---

## 1. PySide6, Shiboken6, and Qt 6 (`6.12.0` — LGPL-3.0)

FloraVision AI uses unmodified **PySide6**, **Shiboken6**, and **Qt 6** (`6.12.0`) under the **LGPL-3.0-only** option of their dual/triple license (`LGPL-3.0-only OR GPL-2.0-only OR GPL-3.0-only`).

### Bundled Dynamic Libraries (PyInstaller `--onedir`)
Unlike single-file (`--onefile`) bundles, `--onedir` keeps all LGPL shared libraries as separate, replaceable files inside `_internal\`:

- `_internal\PySide6\Qt6Core.dll`
- `_internal\PySide6\Qt6Gui.dll`
- `_internal\PySide6\Qt6Widgets.dll`
- `_internal\PySide6\Qt6Svg.dll`
- `_internal\PySide6\Qt6SvgWidgets.dll`
- `_internal\PySide6\Qt6Network.dll`
- `_internal\PySide6\Qt6OpenGL.dll`
- `_internal\PySide6\pyside6.abi3.dll`
- `_internal\PySide6\plugins\` (platform, imageformats, iconengines, styles, tls, generic)
- `_internal\shiboken6\shiboken6.abi3.dll`

*Note on excluded Qt modules:* `Qt6VirtualKeyboard*` / `qtvirtualkeyboardplugin.dll` (GPL-3.0-only), `Qt6Qml*`, `Qt6Quick*`, and `Qt6Pdf*` / `qpdf.dll` are unused by FloraVision AI and filtered out of the `v5.2.0-rc.2` bundle in `FloraVision.spec`.

### How to Replace / Relink PySide6, Shiboken6, or Qt 6 DLLs
1. Obtain or compile an ABI-compatible Windows x64 (`win_amd64`, Python 3.15 / `abi3`) build of Qt 6.12.x, PySide6 6.12.x, and/or Shiboken6 6.12.x.
2. Close all running `FloraVisionAI.exe` instances.
3. Back up the existing `_internal\PySide6\` and/or `_internal\shiboken6\` directory.
4. Copy the replacement `.dll` and `.pyd` files (plus matching plugin DLLs under `_internal\PySide6\plugins\`) into the exact same paths inside `_internal\`.
5. Relaunch `FloraVisionAI.exe` directly — no recompilation of FloraVision AI is required, and no signature/integrity lock prevents replacing these DLLs.

### Upstream Source Code Availability (Qt / PySide6 / Shiboken6)
- **Qt 6 official releases & sources:** https://download.qt.io/official_releases/qt/ and https://code.qt.io/cgit/qt/
- **Qt for Python (PySide6 & Shiboken6) releases & sources:** https://download.qt.io/official_releases/QtForPython/pyside6/ and https://code.qt.io/cgit/pyside/pyside-setup.git/
- **PyPI wheels used for this build:** `PySide6==6.12.0`, `PySide6_Essentials==6.12.0`, `PySide6_Addons==6.12.0`, `shiboken6==6.12.0`
- **Corresponding source status (disclosure):** The exact corresponding Qt/PySide6 source tarballs are **linked upstream above rather than mirrored inside this ZIP**. For formal enterprise or commercial binary redistribution under LGPLv3 §4(d)(0)/(1), consider hosting matching source archives or providing a verified written offer reviewed by legal counsel.

---

## 2. FFmpeg inside OpenCV (`opencv_videoio_ffmpeg500_64.dll` — LGPL-2.1+)

The `opencv-python` / `opencv-contrib-python` `5.0.0.93` PyPI Windows wheel bundles FFmpeg as a separate dynamic library:

- `_internal\cv2\opencv_videoio_ffmpeg500_64.dll`

### How to Replace the FFmpeg DLL
1. Obtain or compile an ABI-compatible Windows x64 LGPL build of `opencv_videoio_ffmpeg500_64.dll` (matching the OpenCV 5.0 FFmpeg plugin interface).
2. Close `FloraVisionAI.exe`.
3. Replace `_internal\cv2\opencv_videoio_ffmpeg500_64.dll` with your replacement DLL (or remove it if FFmpeg file/stream backends are not needed — DirectShow webcam capture uses native Windows APIs).
4. Relaunch `FloraVisionAI.exe`.

### Upstream Source Code Availability & Known Compliance Gap
- **OpenCV source:** https://github.com/opencv/opencv (`5.0.0` series)
- **opencv-python packaging & build scripts (MIT):** https://github.com/opencv/opencv-python
- **FFmpeg source:** https://ffmpeg.org/releases/
- **Unresolved compliance gap (honest disclosure):** The PyPI `opencv-python==5.0.0.93` wheel does not ship the exact FFmpeg source tarball or exact FFmpeg configure flags used when that DLL was compiled. Before broad commercial redistribution, either (a) rebuild OpenCV against a documented LGPL-only FFmpeg source archive with recorded build flags and publish that exact archive, or (b) disable/omit `opencv_videoio_ffmpeg500_64.dll` after confirming all required Windows video workflows operate without it.

---

## 3. Reverse Engineering & Modification Rights

Nothing in FloraVision AI's MIT License, packaging layout, or runtime startup checks restricts end users from modifying bundled LGPL libraries or reverse-engineering FloraVision AI for the purpose of debugging modifications to those libraries.

## 4. Non-Open-Source Components Note
- **Microsoft Visual C++ Runtime** (`VCRUNTIME140.dll`, `VCRUNTIME140_1.dll`, `MSVCP140*.dll`, `numpy.libs\msvcp140-*.dll`): Proprietary Microsoft redistributables bundled unmodified under Microsoft Visual C++ Redistributable terms.
- **GSAP (`3.15.1`, Web Edition only — NOT in Windows EXE):** Licensed under Webflow/GreenSock's **Standard "No Charge" License** (`https://gsap.com/standard-license`), which is free for portfolios and standard commercial websites but **not OSI open-source**.
