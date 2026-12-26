# FloraVision AI — Handover Notes

## Branches Preserved
- `master` (`db967d0`): Original Desktop Studio v0.2.0 (154 baseline tests)
- `floravision-3` (`01af5fa`): v3.0 web checkpoint
- `floravision-4` (`c864b52`): v4.0 web redesign checkpoint
- `floravision-5` (`7a7eba6`): v5.0 engineering transformation checkpoint
- **`floravision-5-1` (current):** **FloraVision AI 5.1 — Signature Edition** — `perceptionBus` decoupling, `384/512/768px` offscreen inference presets, `rVFC` real dropped-frame counter, rolling `p50/p95 ms`, 3D thumb consensus, sculpted R3F articulated hand hero with viewer-facing blossoms, quadratic Bézier Air Canvas, 5-slide Swipe deck + Spatial Pipeline board, guided 8-step Intelligence Lab, `31/31` Vitest, `3/3` Playwright E2E, `155/155` Python unittest, 2-pass visual QA across 10 `*-v51-*.png` screenshots.

Nothing has been pushed to any remote repository or deployed publicly.

## Verdict
**Ready for manual acceptance testing** (see [DEMO_GUIDE.md](DEMO_GUIDE.md); honest pre-hardware score: **`86 / 100`**). Physical webcam QA is required before marking Ready for release.

## Commands
```powershell
# Desktop Studio (Windows)
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
.\.venv\Scripts\python.exe -m pip check
.\launch_flora.bat

# Web Edition
cd web
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e -- --workers=1
npm run dev
```
