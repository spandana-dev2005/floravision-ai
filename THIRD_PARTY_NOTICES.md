# Third-Party Notices & Redistribution Licensing

**Important License Separation:**
- **Original FloraVision AI project code** (application source under `main.py`, `src/`, `config/`, `tests/`, `web/src/`, `shared/`, original character concepts *Bloom*, *Sprout*, *Lumi*, *Nimbus*, SVG branding, and procedural shaders) is licensed under the **MIT License** — see [`LICENSE`](LICENSE) (`Copyright (c) 2026 Spandana Hiremath`).
- **Third-party dependencies, runtime binaries, fonts, and pretrained AI models are NOT licensed under MIT.** They remain under their own upstream licenses. Full verbatim license texts collected from the build environment and official FSF URLs are bundled in [`licenses/`](licenses/).
- For LGPLv3/LGPLv2.1 dynamic-library replacement, relinking, and source-code availability instructions, see [`licenses/LGPL_COMPLIANCE_AND_RELINKING.md`](licenses/LGPL_COMPLIANCE_AND_RELINKING.md).

> **Compliance Notice:** This repository and pre-release (`v5.2.0-rc.2`) document known licensing requirements transparently. **It does NOT claim complete legal clearance for broad commercial binary redistribution** — see [Unresolved Redistribution Items](#unresolved-redistribution-items) below.

---

## 1. Desktop Python Edition & Windows x64 Bundle (`FloraVisionAI.exe`)

*All versions and licenses verified directly against installed `.venv` package metadata (`dist-info`), bundled DLLs in `_internal/`, and `C:\Python315\LICENSE.txt` (via automated audit).*

| Component | Version | Verified License | Bundled Text / File | Redistribution Notes |
| :--- | :--- | :--- | :--- | :--- |
| **PySide6 / Essentials / Addons / Shiboken6 / Qt 6** | `6.12.0` | `LGPL-3.0-only` *(also offered as GPL-2.0/3.0 or commercial)* | `licenses/LGPL-3.0.txt`, `licenses/GPL-3.0.txt`, `licenses/OTHER-BUNDLED-DEPS-LICENSES.txt` | Wheel ships only `LicenseRef-Qt-Commercial.txt` (`470 B`); open-source use relies on **LGPL-3.0**. Dynamically linked in `--onedir` mode (`_internal\PySide6\`, `_internal\shiboken6\`). See `LGPL_COMPLIANCE_AND_RELINKING.md`. |
| **Qt Virtual Keyboard / QML / Quick / PDF** *(excluded from EXE)* | `6.12.0` | `GPL-3.0-only` (VirtualKeyboard) / `LGPL-3.0` (PDF/QML/Quick) | *Not bundled* | Unused by FloraVision AI; **filtered out of `FloraVisionAI.exe`** in `FloraVision.spec` (`v5.2.0-rc.2`) so no GPL-3.0-only Qt module ships in the portable ZIP. |
| **OpenCV** (`opencv-python`, `opencv-contrib-python`) | `5.0.0.93` | Wheel scripts: `MIT`; OpenCV library: `Apache-2.0` | `licenses/OPENCV-wheel-MIT.txt`, `licenses/OPENCV-3RD-PARTY-and-FFMPEG-LGPL21.txt` | Bundles OpenCV + third-party image/codec libraries (Protobuf, OpenJPEG, libtiff, libavif, aom, KAZE/AKAZE, MLAS, etc.). |
| **FFmpeg** (`_internal\cv2\opencv_videoio_ffmpeg500_64.dll`) | Bundled with OpenCV `5.0.0.93` | `LGPL-2.1+` | `licenses/LGPL-2.1.txt`, `licenses/OPENCV-3RD-PARTY-and-FFMPEG-LGPL21.txt` | Separate replaceable DLL. **See unresolved source/configure-flags item below.** |
| **MediaPipe** (`libmediapipe.dll` + Python SDK) | `1.2.0` | `Apache-2.0` | `licenses/APACHE-2.0-mediapipe.txt`, `licenses/NOTICE-mediapipe.txt` | Includes full verbatim `2.48 MB` `NOTICE` file. |
| **MediaPipe Pretrained Models** (`hand_landmarker.task`, `blaze_face_short_range.tflite`) | float16 v1 | `Apache-2.0` (Google) | `licenses/APACHE-2.0-mediapipe.txt` | Unmodified official MediaPipe Tasks models (`7.82 MB` & `230 KB`). |
| **Python Runtime** (`python315.dll`, `python3.dll`, stdlib `*.pyd`) | `3.15.0` | `PSF-2.0` (+ `libffi` MIT, `Zstd` BSD, `bzip2`, `Apache-2.0`) | `licenses/PYTHON-3.15-PSF.txt` | Standard Python Windows x64 runtime bundled by PyInstaller. |
| **OpenSSL** (`libcrypto-3.dll`, `libssl-3.dll`) | Bundled with Python `3.15.0` | `Apache-2.0` | `licenses/PYTHON-3.15-PSF.txt` *(Apache-2.0 section)* | Unmodified OpenSSL 3.x DLLs from CPython `3.15.0` installer. |
| **NumPy** (+ `libscipy_openblas64_*.dll`) | `2.5.4` | `BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0` | `licenses/NUMPY-LICENSE.txt` | Includes bundled sub-component licenses (OpenBLAS, Highway, libdivide, pocketfft, lapack_lite, random RNGs, etc.). |
| **Pillow** | `13.0.0` | `MIT-CMU` | `licenses/PILLOW-MIT-CMU.txt` | Full license text including bundled imaging library notices. |
| **Matplotlib** *(eagerly imported by MediaPipe)* | `3.11.2` | Matplotlib 1.3+ / PSF-based (+ DejaVu, STIX font licenses) | `licenses/MATPLOTLIB-LICENSE.txt` | Includes `LICENSE`, `LICENSE_DEJAVU`, and `LICENSE_STIX`. |
| **PyAutoGUI** & sub-packages (`PyMsgBox`, `PyRect`, `PyScreeze`, `pytweening`, `pyperclip`, `PyGetWindow`) | `0.9.54` (`2.0.1`, `0.2.0`, `1.0.1`, `1.2.0`, `1.11.0`, `0.0.9`) | `BSD-3-Clause` / `BSD` / `MIT` | `licenses/PYAUTOGUI-and-subpackages.txt` | `PyGetWindow 0.0.9` ships **no license file** in its PyPI wheel (declared `BSD` in metadata). |
| **MouseInfo** *(transitive dev dep via PyAutoGUI — **excluded from EXE**)* | `0.1.3` | `GPL-3.0-or-later` (`GPLv3+`) | *Not bundled* | Excluded via `excludes=["mouseinfo"]` in `FloraVision.spec`; verified absent from `PYZ-00.toc`. FloraVision never calls `mouseInfo()`. |
| **sounddevice** *(required by MediaPipe)* & **PortAudio** (`libportaudio64bit.dll`) | `0.5.6` | `MIT` (both `sounddevice` & PortAudio) | `licenses/SOUNDDEVICE-MIT.txt`, `licenses/OTHER-BUNDLED-DEPS-LICENSES.txt` | `*-asio.dll`, `32bit`, and `arm64` DLLs are **filtered out of `FloraVisionAI.exe`** (`v5.2.0-rc.2`) to avoid redistributing proprietary **Steinberg ASIO SDK** binaries. |
| **certifi** | `2026.10.23` | `MPL-2.0` | `licenses/CERTIFI-MPL-2.0.txt` | Unmodified CA bundle (file-level copyleft). |
| **absl-py / flatbuffers / tzdata** | `2.5.1` / `25.12.19` / `2026.6` | `Apache-2.0` | `licenses/OTHER-BUNDLED-DEPS-LICENSES.txt` | `flatbuffers 25.12.19` ships **no license file** in its PyPI wheel (declared `Apache 2.0` in metadata). |
| **cffi / fontTools / pyparsing / six** | `2.1.1` / `4.68.0` / `3.3.3` / `1.17.0` | `MIT-0` / `MIT` | `licenses/OTHER-BUNDLED-DEPS-LICENSES.txt` | Permissive (`fontTools` includes `LICENSE.external`). |
| **contourpy / cycler / kiwisolver / pycparser** | `1.4.0` / `0.12.1` / `1.5.1` / `3.12` | `BSD-3-Clause` | `licenses/OTHER-BUNDLED-DEPS-LICENSES.txt` | Permissive. |
| **packaging / python-dateutil** | `26.3` / `3.0.0` | `Apache-2.0 OR BSD-2-Clause` / Dual `Apache-2.0`/`BSD-3` | `licenses/OTHER-BUNDLED-DEPS-LICENSES.txt` | Permissive. |
| **Microsoft Visual C++ Runtime** (`VCRUNTIME140.dll`, `VCRUNTIME140_1.dll`, `MSVCP140*.dll`, `numpy.libs\msvcp140-*.dll`) | Bundled | Microsoft Visual C++ Redistributable *(proprietary)* | *Microsoft terms* | Redistributed unmodified as standard x64 C++ runtime DLLs. |
| **PyInstaller Bootloader** *(build tool; bootloader stub inside `FloraVisionAI.exe`)* | `6.22.3` | `GPL-2.0-or-later` **with bootloader special exception** | `licenses/PYINSTALLER-COPYING-with-exception.txt` | Exception permits distributing bundled applications without copylefting original code. |
| **pytest** *(dev/test only — not bundled)* | `9.1.1` | `MIT` | *Not bundled* | Excluded from `FloraVisionAI.exe`. |

---

## 2. Web Edition (`web/`)

*Exact installed versions and licenses verified directly against `web/node_modules/*/package.json`.*

### Runtime Dependencies
| Package | Installed Version | Verified License | Notes |
| :--- | :--- | :--- | :--- |
| **`gsap`** *(including `ScrollTrigger`)* | **`3.15.1`** | **Standard `"no charge"` license** (`https://gsap.com/standard-license`) | **NOT OSI open-source & NOT covered by FloraVision's MIT License.** Free for portfolios, open demos, and standard commercial websites/apps under Webflow/GreenSock's terms. Prohibits using GSAP to build a competing no-code visual animation builder or removing proprietary notices. |
| **`@mediapipe/tasks-vision`** (+ local `.task` / `.tflite` models) | `0.10.35` | `Apache-2.0` | WASM runtime copied into `web/public/wasm` at build time (`scripts/copy-wasm.mjs`). |
| **`react` / `react-dom`** | `19.3.1` | `MIT` | UI runtime. |
| **`three`** | `0.176.0` | `MIT` | WebGL rendering engine. |
| **`@react-three/fiber`** | `9.8.2` | `MIT` | React reconciler for Three.js. |
| **`@react-three/drei`** | `10.7.9` | `MIT` | Three.js helpers. |
| **`zustand`** | `5.1.1` | `MIT` | State store. |
| **`lucide-react`** | `0.511.0` | `ISC` | Iconography. |
| **Google Fonts** (`Inter`, `JetBrains Mono`) | Loaded via CDN link with system fallback | `SIL Open Font License 1.1` | Not bundled into the repo or Windows EXE. |

### Key Dev / Test Dependencies (Not Shipped to End Users)
- `typescript` `5.9.3` (`Apache-2.0`), `@playwright/test` `1.66.1` (`Apache-2.0`)
- `vite` `6.4.6`, `vitest` `3.2.7`, `eslint` `9.39.5`, `typescript-eslint` `8.77.0`, `eslint-plugin-react-hooks` `5.2.0`, `eslint-plugin-react-refresh` `0.4.26`, `jsdom` `26.1.0`, `@testing-library/react` `16.3.3`, `@testing-library/jest-dom` `6.9.1`, `@vitejs/plugin-react` `4.7.0`, `globals` `16.5.0`, `@types/*` (`MIT`)

---

## Unresolved Redistribution Items

Do **not** treat this project as having passed formal commercial legal clearance until the following items are addressed as appropriate for your distribution channel:

1. **FFmpeg (`opencv_videoio_ffmpeg500_64.dll`, LGPL-2.1+) exact source & configure flags:** The PyPI `opencv-python==5.0.0.93` wheel does not include the exact FFmpeg source tarball or compile-time configure flags. Broad commercial redistribution requires either rebuilding OpenCV with an archived, documented LGPL FFmpeg build or omitting the DLL if unused.
2. **Qt 6 / PySide6 / Shiboken6 (`6.12.0`, LGPL-3.0) source hosting & written offer:** Dynamic linking preserves DLL replaceability and full `LGPL-3.0.txt` + `GPL-3.0.txt` texts are bundled, but exact corresponding Qt/PySide6 source tarballs are linked upstream (`download.qt.io` / `code.qt.io`) rather than mirrored alongside the binary ZIP. Confirm whether your target distributor/store requires mirrored archives or a formal legal written offer.
3. **OpenSSL (`libcrypto-3.dll`, `libssl-3.dll`) standalone attribution notice:** Bundled unmodified via CPython `3.15.0`; `PYTHON-3.15-PSF.txt` contains the Apache-2.0 license text, though not a standalone OpenSSL copyright banner file.
4. **Missing upstream wheel license files:** `PyGetWindow 0.0.9` (`BSD`) and `flatbuffers 25.12.19` (`Apache 2.0`) omit license files inside their PyPI wheels; upstream licenses are noted above based on package metadata.
5. **Microsoft Visual C++ Redistributable DLLs (`VCRUNTIME140*.dll`, `MSVCP140*.dll`):** Proprietary Microsoft binaries bundled by PyInstaller; verify Microsoft redistribution terms if repackaging inside a commercial installer or app store.
6. **GSAP `3.15.1` (Web Edition only):** Free under GreenSock/Webflow's Standard `"no charge"` license for FloraVision Web, but **not OSI open-source**. Forks intending to package FloraVision as an open-source-only distribution (or build a competing visual animation builder) must replace `gsap` with an OSI-licensed alternative.
7. **`MouseInfo 0.1.3` (`GPLv3+`, source `.venv` only):** Excluded from `FloraVisionAI.exe`, but remains installed transitively by `PyAutoGUI` in developer Python virtual environments.
8. **Code Signing:** `FloraVisionAI.exe` is unsigned; Windows Defender SmartScreen warnings are expected on other PCs until signed with an OV/EV code-signing certificate.
