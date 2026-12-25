# FloraVision AI — Handover Notes

## Current State
- **`master` (`db967d0`)**: Clean, preserved **FloraVision Studio v0.2.0** (Python/PySide6 desktop app, 154 baseline tests).
- **`floravision-3`**: Upgraded **FloraVision AI 3.0 — Beyond Touch** containing:
  - Preserved desktop app + new cross-language fixture test (**155/155 Python tests**)
  - `shared/` JSON schema, gesture specification & normalized 21-point fixtures
  - Complete `web/` edition (Landing Page, Gesture Garden, 4 companions, Gesture Composer, Web Air Canvas, experimental Gesture Trainer, Developer Lab, lazy MediaPipe Tasks Vision engine)
  - GitHub Actions CI (`.github/workflows/ci.yml`), GitHub Pages deploy workflow (`.github/workflows/deploy-pages.yml`), `web/vercel.json`, governance docs (`CONTRIBUTING.md`, `SECURITY.md`, `THIRD_PARTY_NOTICES.md`), and 6 real Chromium screenshots in `docs/screenshots/`.
- **Nothing has been pushed to any remote repository or deployed publicly yet.**

## Exact Commands to Resume / Verify
```powershell
# Desktop Studio
.\.venv\Scripts\python.exe -m unittest discover -s tests -q
.\launch_flora.bat

# Web Edition
cd web
npm run typecheck
npm run lint
npm run test
npm run build
npm run e2e
npm run dev
```

## Optional Next Steps (P2 / Future)
- Live physical webcam QA on both editions (`DEMO_GUIDE.md`).
- Merge `floravision-3` into `master` and push to GitHub once approved.
- Deploy `web/` on Vercel or GitHub Pages.
- Optional Windows `.exe` build via PyInstaller `>= 6.21.0` using `FloraVision.spec` (build with `--workpath` / `--distpath` outside OneDrive).
- Optional future P2 items: temporal gesture recognition, rigged glTF character animation blending, experimental 3D ribbon drawing, PWA offline service worker.
