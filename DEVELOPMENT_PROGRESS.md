# FloraVision AI — Development Progress

## Release `v4.0.0 — Experience Redesign & Release Refinement` (branch `floravision-4`)

| Area | Item | Status | Verification |
| :--- | :--- | :--- | :--- |
| Baseline | Preserve Desktop Studio v0.2.0 (`master` `db967d0`) | Completed | 155/155 Python unittest (`3.161s`) + `pip check` clean |
| Shared | JSON rule schema, gesture spec & fixtures (`shared/`) | Completed | Verified by both Python `unittest` & TS `vitest` |
| UX | Simplified **Magic • Create • Explore** + discreet **Advanced** | Completed | Playwright E2E + 16 rendered screenshots; zero `P0`/`P1` UI labels |
| Camera | 8-state authoritative `cameraState.ts` + persistent `<video>` stream | Completed | `cameraState.test.ts` + mocked `NotAllowedError` E2E |
| Magic | Full-bleed camera stage, 7 effects incl. lazy BlazeFace Crown, Clean/Tracking | Completed | E2E + screenshots (`06–08`, `15`, `16`); live webcam QA pending |
| Create | Full-size Air Canvas, arc-length floral brush, cam backdrop, undo/redo, PNG | Completed | E2E floral stroke + screenshot `10-v4-create-canvas.png` |
| Explore | Sculpted Living Garden diorama, pond, lantern, fireflies, 4 companions | Completed | Fixed `<Canvas>` height & Euler petal twist; screenshot `11-v4-explore-garden.png` |
| Landing | Dark-to-light 7-world journey, frosted header, SVG portraits, curved dividers | Completed | Instant frame-0 hero LCP; screenshots `01–04` |
| Onboarding | 5-step skippable Quick Start + `?` Gesture Guide (`<dialog>`) | Completed | E2E + screenshots `05`, `09` |
| Advanced | `WHEN → DO` Rules, rigorous ≥10-sample Trainer, honest `N/A` Inspector | Completed | E2E JSON error, synthetic+neg training, fixture replay; screenshots `12–14` |
| Mobile | Responsive `390×844` layout with zero overlap / overflow | Completed | E2E overflow ≤ 2px + screenshot `16-v4-mobile-magic.png` |
| Deferred | Live webcam physical QA, remote push, public deploy, Windows `.exe` build | Pending user | Documented in `DEMO_GUIDE.md` & `HANDOVER.md` |

## Pending User Actions
1. Review branch `floravision-4` (including before/after screenshots in `docs/screenshots/`) and approve merging to `master` & pushing to GitHub.
2. Perform manual live webcam QA for **FloraVision Web** and **FloraVision Studio** (`DEMO_GUIDE.md`).
3. Deploy `web/` to Vercel or enable GitHub Pages (`GitHub Actions` source).
