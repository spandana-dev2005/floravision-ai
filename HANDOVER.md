# FloraVision AI — Handover Notes

## Current State
- **`master` (`db967d0`)**: Preserved **FloraVision Studio v0.2.0** (Python/PySide6 desktop app, 154 baseline tests).
- **`floravision-3` (`01af5fa`)**: Previous v3.0 web edition checkpoint (screenshots archived in `docs/screenshots/before/`).
- **`floravision-4` (active release branch)**: **FloraVision AI 4.0** — complete camera-first UX redesign, 8-state authoritative camera lifecycle, persistent `<video>` stream handling, sculpted companions & Living Garden diorama, radial flower geometry fixes, full-size Air Canvas, onboarding & Gesture Guide, rigorous ≥10-sample Custom Pose Trainer, honest Developer Inspector, mobile `390×844` polish, 16 verified v4 screenshots, and updated docs.
- **Nothing has been pushed to any remote repository or deployed publicly yet.**

## Exact Commands to Launch / Verify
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

## Optional Next Steps
- Manual live webcam QA on both editions (follow `DEMO_GUIDE.md`).
- Merge `floravision-4` → `master` and push to GitHub once approved.
- Deploy `web/` on Vercel (Root Directory `web`) or GitHub Pages.
- Optional Windows `.exe` build via PyInstaller `>= 6.21.0` using `FloraVision.spec` (build with `--workpath`/`--distpath` outside OneDrive).
