# FloraVision AI — Development Progress

## Release `v5.2.0-rc` (branch `floravision-5-2` / `origin/main`)

| Priority | Item | Status | Verification |
| :--- | :--- | :--- | :--- |
| P0 | Desktop version alignment (`0.2.0` → `5.2.0-rc`) + Windows PE VersionInfo (`5.2.0.0`) | Completed | `config/settings.py`, `version_info.txt`, `FloraVision.spec`, `hand_tracker.py` UA |
| P0 | Desktop FPS indicator audit | Completed | Verified monotonic `0.5 s` window & reset; no defect found |
| P0 | Preserve Desktop Studio & all 6 Git branches | Completed | `compileall` 0, `pip check` clean, `155/155` Python unittest (`9.967s`) |
| P0 | Web v5.2.0 (TTL curtain fix, `30 Hz` presets, holographic 3D hero, `3×2` mobile tabs) | Completed | `tsc` 0, `eslint` 0, Vitest `36/36`, Playwright `5/5` (`exit 0`), GitHub Pages live |
| P0 | Standalone Windows x64 portable distribution (`--onedir`, ZIP, SHA-256) | Rebuilding | Rebuilt with `5.2.0-rc` PE VersionInfo + updated license notices |
| P1 | Redistribution licensing audit (`dist-info` SPDX scan) | Completed | Documented LGPLv3 (PySide6), Apache-2.0 (MediaPipe/OpenCV), MPL-2.0 (certifi), **GPLv3+ flag (`MouseInfo`)** in `THIRD_PARTY_NOTICES.md` |
| Manual | Physical webcam + **all 8 desktop features** on extracted standalone `.exe` | **Owner-Confirmed** | Manually verified by project owner on 2026-12-27 *(distinct from automated agent tests)* |
| Manual | Web edition post-v5.2 live `p50/p95 ms` capture | Optional / Pending | Checklist in `DEMO_GUIDE.md` |
| Release | Project `LICENSE` approval, GitHub release asset upload & final `v5.2.0` tag | Held for owner approval | Do not upload assets or move release tag |
