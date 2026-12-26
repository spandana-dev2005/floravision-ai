# Security & Privacy Policy

## Privacy-First Design
FloraVision AI performs **100% local, on-device computer vision** in both editions:
- **Zero cloud uploads:** Webcam frames never leave your computer or browser memory.
- **No accounts or tracking:** No login, telemetry, analytics beacons, or remote databases.
- **Explicit permissions:** Neither edition captures video automatically on load.
- **No facial identity recognition:** Face detection anchors a decorative floral crown only.

## Desktop Virtual Mouse Safety
- Disabled (`Disarmed`) by default; `Dry-Run Preview` checked by default.
- 2-second arming countdown before live OS cursor control begins.
- `pyautogui.FAILSAFE = True` is enforced at runtime and verified by unit tests.
- Emergency stop via `Esc`, **Disable / Stop**, or Windows global hotkey `Ctrl+Shift+F12`.
- Held mouse buttons release automatically on tracking loss, mode switch, stop, error, or shutdown.

## Web Rule Engine Safety
- Automation Lab rules validate strictly against `shared/schemas/gesture-rule.schema.json`.
- Actions execute exclusively from the allow-listed `ACTION_REGISTRY`; arbitrary JavaScript/Python evaluation is prohibited.
- Local storage (IndexedDB) can be wiped anytime from **Intelligence Lab → Clear All Local Data**.

## Reporting a Vulnerability
Please report security issues privately through GitHub Security Advisories (once the repository is published) rather than posting exploits in public issues.
