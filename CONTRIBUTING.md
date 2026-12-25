# Contributing to FloraVision AI

Thank you for your interest in contributing to **FloraVision AI** (both **FloraVision Studio** desktop Python and **FloraVision Web** TypeScript/Three.js).

## Local Development

### Desktop Edition (`FloraVision Studio`)
```bash
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m unittest discover -s tests -v
.venv\Scripts\python.exe main.py
```

### Web Edition (`FloraVision Web`)
```bash
cd web
npm ci
npm run dev
npm run typecheck && npm run lint && npm run test && npm run build
```

## Shared Gesture Contracts
When changing gesture pose logic in either Python or TypeScript:
1. Update `shared/gesture-specifications/gestures.json`.
2. Add or update normalized 21-point fixtures in `shared/test-fixtures/landmark-fixtures.json`.
3. Verify both `tests/test_shared_fixtures.py` (Python) and `web/tests/unit/gestures.test.ts` (Vitest) pass.

## Guidelines
- Preserve Virtual Mouse safety (`pyautogui.FAILSAFE = True`, default Disarmed + Dry-Run Preview, emergency stop tests).
- Never send real OS cursor events or require a physical webcam in automated tests.
- Keep all camera processing strictly local — no remote frame uploads or telemetry.
- Never commit `.venv/`, `node_modules/`, `web/dist/`, `web/public/wasm/`, secrets, or personal logs.
- Use portable relative paths in documentation and tests.
