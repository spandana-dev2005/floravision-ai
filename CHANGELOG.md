# Changelog

## v5.2.0-rc.2 — Final Licensing & Distribution Compliance (2026-12-28)

### Licensing, Compliance & Packaging Hardening
- **Original Code License:** Added root MIT [`LICENSE`](LICENSE) (`Copyright (c) 2026 Spandana Hiremath`) explicitly separated from third-party dependencies, runtime binaries, fonts, and pretrained models.
- **Full Third-Party License Bundle (`licenses/`):** Collected verbatim license texts directly from installed build dependencies and official FSF texts (`LGPL-3.0.txt`, `GPL-3.0.txt`, `LGPL-2.1.txt`, `NOTICE-mediapipe.txt`, `APACHE-2.0-mediapipe.txt`, `OPENCV-3RD-PARTY-and-FFMPEG-LGPL21.txt`, `OPENCV-wheel-MIT.txt`, `PYTHON-3.15-PSF.txt`, `NUMPY-LICENSE.txt`, `PILLOW-MIT-CMU.txt`, `MATPLOTLIB-LICENSE.txt`, `PYAUTOGUI-and-subpackages.txt`, `CERTIFI-MPL-2.0.txt`, `SOUNDDEVICE-MIT.txt`, `OTHER-BUNDLED-DEPS-LICENSES.txt`, `PYINSTALLER-COPYING-with-exception.txt`) plus [`licenses/LGPL_COMPLIANCE_AND_RELINKING.md`](licenses/LGPL_COMPLIANCE_AND_RELINKING.md).
- **Binary Compliance Filtering (`FloraVision.spec`):** Filtered out unused `Qt6VirtualKeyboard*` / `qtvirtualkeyboardplugin.dll` (`GPL-3.0-only`), unused `Qt6Qml*`/`Qt6Quick*`/`Qt6Pdf*`/`qpdf.dll`, and non-x64 / proprietary Steinberg ASIO PortAudio binaries (`libportaudio32bit*`, `libportaudioarm64*`, `*-asio.dll`).
- **GSAP & Notices Updated (`THIRD_PARTY_NOTICES.md`, `README.md`):** Corrected GSAP version from `3.12` to verified installed `3.15.1` and documented its Standard `"no charge"` license (`https://gsap.com/standard-license`, not OSI open-source), plus disclosed unresolved commercial redistribution items honestly (FFmpeg source/configure flags, Qt/PySide6 upstream source link vs mirrored archive, OpenSSL standalone notice, MSVC runtime, unsigned EXE).
- **Version Metadata Aligned to `v5.2.0-rc.2`:** Updated `config/settings.py`, `version_info.txt` (`5.2.0.2` / `5.2.0-rc.2`, `Copyright (c) 2026 Spandana Hiremath`), `src/tracking/hand_tracker.py` UA, `web/package.json`, `web/package-lock.json`, and release docs.

## v5.2.0-rc — Final Release Preparation (2026-12-27)

### Version Alignment, Licensing & Verification
- **Desktop Version Consistency:** Updated `config/settings.py` (`APP_VERSION = "5.2.0-rc"`), `src/tracking/hand_tracker.py` download `User-Agent`, and added Windows PE VersionInfo (`version_info.txt`: `FileVersion 5.2.0.0`, `ProductVersion 5.2.0-rc`) in `FloraVision.spec`.
- **FPS Indicator Audit:** Confirmed monotonic `0.5 s` rolling FPS calculation, signal wiring, and standby reset (`"—"`) have no defect; left unchanged.
- **Owner Hardware Verification Recorded:** Documented the owner's manual confirmation (2026-12-27) of live physical webcam + all 8 desktop features on the extracted standalone Windows x64 executable, clearly separated from automated agent tests.
- **Redistribution Licensing Audit (`THIRD_PARTY_NOTICES.md`):** Verified installed package SPDX licenses from `dist-info` metadata (PySide6 LGPLv3 dynamic linking, MediaPipe/OpenCV Apache-2.0, Pillow `MIT-CMU`, certifi `MPL-2.0`, NumPy/PyAutoGUI BSD, and flagged transitive `MouseInfo` `GPLv3+`!).

## v5.2.0 — Final Release Candidate (2026-12-26)

### Root Cause Fixes
- **Floating Curtain Flowers Fixed (`ArExperiences.tsx`, `perceptionBus.ts`):** Removed phantom live pointer-preview fallback (which rendered 3 floating flowers, crowns, or companions whenever a live webcam saw zero hands/faces). Added **`320 ms` `LIVE_LANDMARK_TTL_MS` auto-expiration**, **`220 ms` graceful fade-out**, and reset crown smoothing on loss.
- **Background False Detections Reduced (`browserHandEngine.ts`):** Raised `minHandDetectionConfidence` and `minHandPresenceConfidence` to `0.58`, `minTrackingConfidence` to `0.52`, and filtered hands/faces `< 0.55` score.
- **`30 Hz` Beat-Skip Halving Fixed (`browserHandEngine.ts`):** Set `targetFps: 30` with `4 ms` jitter tolerance across all presets (previously `24 Hz` skipped every second `30 Hz` frame, halving throughput to `~15 FPS`), removed `desynchronized: true` GPU readback stall, and reused a latency scratch buffer instead of cloning/sorting every frame.
- **Full-Rate Air Canvas Drawing (`CreativeStudio.tsx`):** Subscribed gesture drawing directly to `perceptionBus` (up from `5 Hz` Zustand throttle) plus `180 ms` TTL stall watchdog that lifts strokes safely.
- **Holographic Hero Performance (`HeroHandScene.tsx`):** Removed multi-pass `transmission={0.3}` FBO bottleneck in favor of smoked-glass clearcoat + wireframe cyan lattice + travelling wrist-to-knuckle energy conduits.
- **Mobile Tab Clipping Fixed (`tokens.css`):** Replaced horizontal scrolling strip on `≤ 720px` with a crisp **`3 × 2` grid** showing all 6 module tabs simultaneously with zero clipping.
- **Windows Playwright Teardown Fixed:** Split into 5 focused tests with `--trace=off`, direct `node` Vite preview managed in `try/finally`, achieving clean **`5/5 passed` exit code `0`**.

### Added & Verified
- **Live Custom Profile Triggers (`StudioShell.tsx`, `IntelligenceLab.tsx`):** Armed automation now matches saved IndexedDB profiles (`k-NN k=3` / `Nearest-Centroid`, `1200 ms` cooldown) and executes allowlisted actions.
- **Animated Landing Pipeline & Balanced Showcase (`LandingPage.tsx`):** Animated SVG data-flow conduit with progressive node highlight in Chapter 6 and balanced `3 × 2` module showcase.
- **Expanded Tests (`v52Release.test.ts`, `floravision.spec.ts`):** `36/36` Vitest, `5/5` Playwright with live `externalUrls === []` network privacy checks, IndexedDB reload persistence, reduced-motion check, and `155/155` Python unittest.
- **Git History & Repo Audit:** Zero secrets/personal paths in worktree & full Git history, zero tracked `.venv`/`dist`/`wasm`/`node_modules`, MIT license recommended (pending owner approval).

## v5.1.0 — Signature Edition (branch `floravision-5-1` `9c7fbbf`)
- `perceptionBus` decoupling, `384/512/768px` presets, `rVFC` real drops, `p50/p95 ms`, 3D thumb consensus, sculpted 3D hand hero, quadratic Bézier canvas, 5-slide deck, guided 8-step trainer.

## v5.0.0 — Engineering Portfolio Transformation (branch `floravision-5` `7a7eba6`)
- Mirrored `L↔R` flip, `contain` mapping, release-gated FSM, One Euro filter (`-83.6%`), temporal swipes, `k-NN (k=3)` vs Nearest-Centroid.

## v4.0.0 — Experience Redesign (branch `floravision-4` `c864b52`)
- Camera-first redesign, 8-state `cameraState.ts`, persistent `<video>` stream, lazy BlazeFace.

## v3.0.0 — Beyond Touch (branch `floravision-3` `01af5fa`)
- Initial `shared/` contracts, `web/` React/R3F/GSAP/MediaPipe app, CI/deploy configs.

## v0.2.0 — Desktop Integration & Optimization (`master` `db967d0`)
- All 8 PySide6 desktop modes, ROI optimizations (`17.9×`), safe `VirtualMouse`, Windows scripts.
