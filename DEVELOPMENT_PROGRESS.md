# FloraVision AI — Development Progress

## Release `v5.2.0-rc.2` (branch `floravision-5-2` / `origin/main`)

| Priority | Item | Status | Verification |
| :--- | :--- | :--- | :--- |
| P0 | MIT `LICENSE` (`Copyright (c) 2026 Spandana Hiremath`) + `licenses/` full third-party bundle + LGPL relinking guide | Completed | Root `LICENSE`, 17 files in `licenses/`, `THIRD_PARTY_NOTICES.md` |
| P0 | Version alignment to `v5.2.0-rc.2` + PE VersionInfo (`5.2.0.2`) | Completed | `config/settings.py`, `version_info.txt`, `hand_tracker.py` UA, `web/package.json`, `web/package-lock.json` |
| P0 | Filter `Qt6VirtualKeyboard*` (`GPL-3.0-only`), `Qt6Pdf*`/`Qml*`/`Quick*`, and `*-asio.dll` (Steinberg ASIO) | Completed | `FloraVision.spec` `_keep_entry()` filter |
| P0 | Desktop FPS indicator audit | Completed | Verified monotonic `0.5 s` window & reset; no defect found |
| P0 | Preserve Desktop Studio & all 6 Git branches | Completed | `compileall` 0, `pip check` clean, `155/155` Python unittest |
| P0 | Web v5.2 (GSAP `3.15.1` Standard license audited) | Completed | `tsc` 0, `eslint` 0, Vitest `36/36`, Playwright `5/5` (`exit 0`), GitHub Pages live |
| P0 | Standalone Windows x64 portable distribution (`v5.2.0-rc.2`, ZIP, SHA-256) | Completed | `372.57 MB` unpacked, `152.90 MB` ZIP, `testzip()=None`, `0` forbidden leaks, isolated native Qt launch OK |
| P1 | Honest unresolved redistribution compliance disclosure | Documented | FFmpeg source/flags, Qt/PySide6 upstream links, OpenSSL notice, MSVC, `PyGetWindow`/`flatbuffers` wheel gaps, GSAP `3.15.1`, unsigned EXE |
| Manual | Physical webcam + **all 8 desktop features** on extracted standalone `.exe` | **Owner-Confirmed** | Manually verified by project owner on 2026-12-27 *(v5.2.0-rc EXE; distinct from automated agent tests)* |
| Manual | Web edition post-v5.2 live `p50/p95 ms` capture | Optional / Pending | Checklist in `DEMO_GUIDE.md` |
| Release | Release asset upload, `v5.2.0-rc` tag left untouched, new release/tag | Held for owner approval | Do not move/delete `v5.2.0-rc` or publish/upload binaries yet |
