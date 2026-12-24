"""FloraVision AI - Safe Virtual Mouse Controller Unit Tests.

Uses a pure recording mock backend — NEVER sends real OS cursor/click events.
"""

import unittest
from dataclasses import dataclass
from typing import List, Tuple

import numpy as np

from src.features.virtual_mouse import (
    MouseBackend,
    MouseModeState,
    PyAutoGUIBackend,
    VirtualMouse,
)


class RecordingBackend(MouseBackend):
    def __init__(self, width: int = 1920, height: int = 1080, fail_on: str | None = None) -> None:
        self.width = width
        self.height = height
        self.fail_on = fail_on
        self.events: List[Tuple] = []

    def screen_size(self) -> Tuple[int, int]:
        return (self.width, self.height)

    def move_to(self, x: int, y: int) -> None:
        if self.fail_on == "move_to":
            raise RuntimeError("Simulated failsafe")
        self.events.append(("move_to", x, y))

    def click(self) -> None:
        if self.fail_on == "click":
            raise RuntimeError("Simulated click error")
        self.events.append(("click",))

    def double_click(self) -> None:
        self.events.append(("double_click",))

    def mouse_down(self) -> None:
        self.events.append(("mouse_down",))

    def mouse_up(self) -> None:
        self.events.append(("mouse_up",))


class FakeClock:
    def __init__(self, start: float = 100.0) -> None:
        self.t = start

    def __call__(self) -> float:
        return self.t

    def advance(self, dt: float) -> None:
        self.t += dt


@dataclass
class _Pt:
    x: float
    y: float
    z: float = 0.0
    x_px: int = 0
    y_px: int = 0


@dataclass
class _Hand:
    handedness: str
    landmarks: List[_Pt]
    track_id: int = 1
    confidence: float = 0.95


def _make_mouse_hand(ix: float, iy: float, pinch_dist: float = 0.12) -> _Hand:
    pts = [_Pt(0.5, 0.7, x_px=320, y_px=336) for _ in range(21)]
    pts[0] = _Pt(0.5, 0.80, x_px=320, y_px=384)    # wrist
    pts[9] = _Pt(0.5, 0.60, x_px=320, y_px=288)    # middle MCP -> palm size = 0.20
    pts[8] = _Pt(ix, iy, x_px=int(ix * 640), y_px=int(iy * 480))
    pts[4] = _Pt(ix - pinch_dist, iy, x_px=int((ix - pinch_dist) * 640), y_px=int(iy * 480))
    return _Hand(handedness="Right", landmarks=pts, track_id=1)


class TestVirtualMouse(unittest.TestCase):
    def test_defaults_disarmed_and_dry_run(self) -> None:
        backend = RecordingBackend()
        vm = VirtualMouse(backend=backend)
        self.assertEqual(vm.state, MouseModeState.DISARMED)
        self.assertTrue(vm.dry_run)
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        _, status = vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5)])
        self.assertEqual(status.state, MouseModeState.DISARMED)
        self.assertEqual(backend.events, [])

    def test_dry_run_preview_sends_zero_os_events(self) -> None:
        backend = RecordingBackend()
        clock = FakeClock()
        vm = VirtualMouse(backend=backend, clock=clock)
        vm.set_dry_run(True)
        vm.request_arm()
        self.assertEqual(vm.state, MouseModeState.PREVIEW)

        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        vm.process_frame(frame, [_make_mouse_hand(0.4, 0.4, pinch_dist=0.02)])
        clock.advance(0.1)
        vm.process_frame(frame, [_make_mouse_hand(0.4, 0.4, pinch_dist=0.14)])
        self.assertEqual(backend.events, [])

    def test_arming_countdown_and_coordinate_mapping(self) -> None:
        backend = RecordingBackend(1000, 500)
        clock = FakeClock()
        vm = VirtualMouse(backend=backend, active_margin=0.10, arm_countdown_s=2.0, clock=clock)
        vm.set_dry_run(False)
        vm.request_arm()
        self.assertEqual(vm.state, MouseModeState.ARMING)

        # Clamping & edge mapping
        self.assertEqual(vm.map_to_screen(0.0, 0.0, (1000, 500)), (0, 0))
        self.assertEqual(vm.map_to_screen(1.0, 1.0, (1000, 500)), (999, 499))

        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5)])
        self.assertEqual(vm.state, MouseModeState.ARMING)
        self.assertEqual(backend.events, [])

        clock.advance(2.1)
        vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5)])
        self.assertEqual(vm.state, MouseModeState.ARMED)
        self.assertTrue(any(e[0] == "move_to" for e in backend.events))

    def test_click_and_double_click(self) -> None:
        backend = RecordingBackend()
        clock = FakeClock()
        vm = VirtualMouse(backend=backend, click_cooldown_s=0.1, double_click_window_s=0.5, clock=clock)
        vm.set_dry_run(False)
        vm.request_arm(countdown_seconds=0.0)
        frame = np.zeros((480, 640, 3), dtype=np.uint8)

        # First quick pinch -> click
        vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5, pinch_dist=0.02)])
        clock.advance(0.08)
        vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5, pinch_dist=0.14)])
        # Second quick pinch within window -> double_click
        clock.advance(0.15)
        vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5, pinch_dist=0.02)])
        clock.advance(0.08)
        vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5, pinch_dist=0.14)])

        actions = [e[0] for e in backend.events]
        self.assertEqual(actions.count("click"), 1)
        self.assertEqual(actions.count("double_click"), 1)

    def test_drag_does_not_emit_clicks_and_releases_on_tracking_loss(self) -> None:
        backend = RecordingBackend()
        clock = FakeClock()
        vm = VirtualMouse(backend=backend, drag_hold_s=0.25, tracking_loss_disarm_s=1.0, clock=clock)
        vm.set_dry_run(False)
        vm.request_arm(countdown_seconds=0.0)
        frame = np.zeros((480, 640, 3), dtype=np.uint8)

        # Pinch and hold past drag_hold_s
        vm.process_frame(frame, [_make_mouse_hand(0.5, 0.5, pinch_dist=0.02)])
        clock.advance(0.35)
        vm.process_frame(frame, [_make_mouse_hand(0.55, 0.55, pinch_dist=0.02)])
        self.assertTrue(vm.is_dragging)

        # Sudden tracking loss immediately releases mouse button
        vm.process_frame(frame, [])
        self.assertFalse(vm.is_dragging)
        actions = [e[0] for e in backend.events]
        self.assertIn("mouse_down", actions)
        self.assertIn("mouse_up", actions)
        self.assertNotIn("click", actions)

        # Prolonged loss disarms automatically
        clock.advance(1.5)
        vm.process_frame(frame, [])
        self.assertEqual(vm.state, MouseModeState.DISARMED)

    def test_backend_error_and_emergency_stop_disarm(self) -> None:
        backend = RecordingBackend(fail_on="move_to")
        vm = VirtualMouse(backend=backend)
        vm.set_dry_run(False)
        vm.request_arm(countdown_seconds=0.0)
        vm.process_frame(np.zeros((480, 640, 3), dtype=np.uint8), [_make_mouse_hand(0.5, 0.5)])
        self.assertEqual(vm.state, MouseModeState.DISARMED)

        # Emergency stop releases drag
        ok_backend = RecordingBackend()
        clock = FakeClock()
        vm2 = VirtualMouse(backend=ok_backend, drag_hold_s=0.1, clock=clock)
        vm2.set_dry_run(False)
        vm2.request_arm(countdown_seconds=0.0)
        vm2.process_frame(None, [_make_mouse_hand(0.5, 0.5, pinch_dist=0.02)])
        clock.advance(0.2)
        vm2.process_frame(None, [_make_mouse_hand(0.5, 0.5, pinch_dist=0.02)])
        self.assertTrue(vm2.is_dragging)
        vm2.emergency_stop()
        self.assertFalse(vm2.is_dragging)
        self.assertEqual(vm2.state, MouseModeState.DISARMED)
        self.assertIn(("mouse_up",), ok_backend.events)

    def test_pyautogui_backend_preserves_failsafe(self) -> None:
        import pyautogui
        pyautogui.FAILSAFE = False  # Simulate external attempt to disable
        pg_backend = PyAutoGUIBackend()
        loaded = pg_backend._load()
        self.assertTrue(loaded.FAILSAFE)


if __name__ == "__main__":
    unittest.main()
