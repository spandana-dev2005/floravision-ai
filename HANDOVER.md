# FloraVision AI — Handover Notes

## Branches Preserved
- `master` (`db967d0`): Original Desktop Studio v0.2.0 (154 baseline tests)
- `floravision-3` (`01af5fa`): v3.0 web checkpoint
- `floravision-4` (`c864b52`): v4.0 web redesign checkpoint
- **`floravision-5` (current):** **FloraVision AI 5.0** — root-cause CV/HCI fixes, Gesture Intelligence Engine, dark 6-module engineering studio, measured One Euro benchmarks, `26/26` Vitest + `3/3` Playwright E2E + `155/155` Python unittest, 11 verified v5 screenshots, portfolio docs.

Nothing has been pushed to any remote repository or deployed publicly.

## Verdict
**Ready for manual acceptance testing** (see [DEMO_GUIDE.md](DEMO_GUIDE.md)). Physical webcam QA is required before marking Ready for release.

## Commands
```powershell
# Desktop Studio (Windows)
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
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
