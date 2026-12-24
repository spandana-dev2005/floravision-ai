"""FloraVision AI - Air Canvas Unit Tests.

Tests cover:
- Drawing activation logic (is_drawing_active) with FingerCounter results and
  geometric fallback path.
- AirCanvas initialization, resize, clear.
- Coordinate clamping so strokes never exceed canvas bounds.
- Line continuity: consecutive drawing frames produce a connected stroke
  (prev_point is maintained); lifting the pen resets it.
- Color selection, eraser mode.
- process_frame with empty hand list returns frame unchanged (no crash).
- AST syntax validation of air_canvas.py and modified files.

All tests are deterministic: no OpenCV window, no webcam, no MediaPipe model.
"""

import ast
import os
import unittest
from dataclasses import dataclass
from typing import List, Optional


# ---------------------------------------------------------------------------
# Minimal landmark / hand stubs
# ---------------------------------------------------------------------------

@dataclass
class MockPoint:
    x: float
    y: float
    z: float = 0.0
    x_px: int = 0
    y_px: int = 0


@dataclass
class MockFingerState:
    handedness: str
    finger_states: dict


@dataclass
class MockFingerResult:
    hands: List[MockFingerState]


@dataclass
class MockHand:
    landmarks: List[MockPoint]
    handedness: str = "Right"


# Landmark indices matching air_canvas.py
WRIST       = 0
INDEX_MCP   = 5
INDEX_PIP   = 6
INDEX_DIP   = 7
INDEX_TIP   = 8
MIDDLE_MCP  = 9
MIDDLE_PIP  = 10
MIDDLE_DIP  = 11
MIDDLE_TIP  = 12


def _make_21_pts() -> List[MockPoint]:
    """Return a list of 21 default landmark points (wrist at 0, rest at mid-frame)."""
    return [MockPoint(0.5, 0.8)] * 21


def make_drawing_hand(index_up: bool, middle_up: bool, handedness: str = "Right") -> MockHand:
    """Build a 21-landmark hand with the specified index / middle finger states."""
    pts = list(_make_21_pts())
    pts[WRIST] = MockPoint(0.5, 0.85, x_px=320, y_px=540)

    # Index
    pts[INDEX_MCP] = MockPoint(0.46, 0.58, x_px=294, y_px=371)
    pts[INDEX_PIP] = MockPoint(0.46, 0.45, x_px=294, y_px=288)
    pts[INDEX_DIP] = MockPoint(0.46, 0.35, x_px=294, y_px=224)
    if index_up:
        pts[INDEX_TIP] = MockPoint(0.46, 0.18, x_px=294, y_px=115)
    else:
        pts[INDEX_TIP] = MockPoint(0.46, 0.65, x_px=294, y_px=416)

    # Middle
    pts[MIDDLE_MCP] = MockPoint(0.50, 0.60, x_px=320, y_px=384)
    pts[MIDDLE_PIP] = MockPoint(0.50, 0.45, x_px=320, y_px=288)
    pts[MIDDLE_DIP] = MockPoint(0.50, 0.35, x_px=320, y_px=224)
    if middle_up:
        pts[MIDDLE_TIP] = MockPoint(0.50, 0.18, x_px=320, y_px=115)
    else:
        pts[MIDDLE_TIP] = MockPoint(0.50, 0.65, x_px=320, y_px=416)

    return MockHand(landmarks=pts, handedness=handedness)


def make_finger_result(index_up: bool, middle_up: bool) -> MockFingerResult:
    """Return a FrameFingerResult-compatible object for the given finger states."""
    states = {
        "Thumb":  False,
        "Index":  index_up,
        "Middle": middle_up,
        "Ring":   False,
        "Pinky":  False,
    }
    return MockFingerResult(hands=[MockFingerState("Right", states)])


# ---------------------------------------------------------------------------
# Tests: is_drawing_active
# ---------------------------------------------------------------------------

class TestIsDrawingActive(unittest.TestCase):
    """Tests for the drawing gesture detector."""

    def setUp(self) -> None:
        from src.features.air_canvas import is_drawing_active
        self._fn = is_drawing_active

    def test_index_up_middle_down_activates(self) -> None:
        """Index raised + middle lowered → drawing ACTIVE."""
        hand = make_drawing_hand(index_up=True, middle_up=False)
        fr   = make_finger_result(index_up=True, middle_up=False)
        self.assertTrue(self._fn(hand.landmarks, fr))

    def test_both_down_inactive(self) -> None:
        """Both fingers down → drawing INACTIVE (fist)."""
        hand = make_drawing_hand(index_up=False, middle_up=False)
        fr   = make_finger_result(index_up=False, middle_up=False)
        self.assertFalse(self._fn(hand.landmarks, fr))

    def test_both_up_inactive(self) -> None:
        """Index + middle both up (peace sign) → drawing INACTIVE."""
        hand = make_drawing_hand(index_up=True, middle_up=True)
        fr   = make_finger_result(index_up=True, middle_up=True)
        self.assertFalse(self._fn(hand.landmarks, fr))

    def test_only_middle_up_inactive(self) -> None:
        """Only middle raised → drawing INACTIVE."""
        hand = make_drawing_hand(index_up=False, middle_up=True)
        fr   = make_finger_result(index_up=False, middle_up=True)
        self.assertFalse(self._fn(hand.landmarks, fr))

    def test_empty_landmarks_inactive(self) -> None:
        """Empty landmark list → INACTIVE (no crash)."""
        self.assertFalse(self._fn([], None))

    def test_too_few_landmarks_inactive(self) -> None:
        """Fewer than 21 landmarks → INACTIVE."""
        self.assertFalse(self._fn([MockPoint(0.5, 0.5)] * 5, None))

    def test_geometric_fallback_index_up(self) -> None:
        """When finger_result is None, fall back to geometry: index up, middle down."""
        hand = make_drawing_hand(index_up=True, middle_up=False)
        result = self._fn(hand.landmarks, None)
        self.assertTrue(result)

    def test_geometric_fallback_both_up(self) -> None:
        """Geometric fallback with both up → INACTIVE."""
        hand = make_drawing_hand(index_up=True, middle_up=True)
        result = self._fn(hand.landmarks, None)
        self.assertFalse(result)


# ---------------------------------------------------------------------------
# Tests: AirCanvas initialization and basic state
# ---------------------------------------------------------------------------

class TestAirCanvasInit(unittest.TestCase):

    def setUp(self) -> None:
        from src.features.air_canvas import AirCanvas
        self.AirCanvas = AirCanvas

    def test_default_construction(self) -> None:
        c = self.AirCanvas(width=640, height=480)
        self.assertEqual(c.width,  640)
        self.assertEqual(c.height, 480)
        self.assertEqual(c.color_index, 0)
        self.assertFalse(c.is_eraser)

    def test_set_color_by_index(self) -> None:
        from src.features.air_canvas import PALETTE, ERASER_INDEX
        c = self.AirCanvas(width=640, height=480)
        c.set_color_by_index(2)
        self.assertEqual(c.color_index, 2)
        self.assertFalse(c.is_eraser)

    def test_set_eraser(self) -> None:
        from src.features.air_canvas import ERASER_INDEX
        c = self.AirCanvas(width=640, height=480)
        c.set_eraser()
        self.assertTrue(c.is_eraser)
        self.assertEqual(c.color_index, ERASER_INDEX)

    def test_set_color_clamps_above(self) -> None:
        from src.features.air_canvas import PALETTE
        c = self.AirCanvas()
        c.set_color_by_index(9999)
        self.assertEqual(c.color_index, len(PALETTE) - 1)

    def test_set_color_clamps_below(self) -> None:
        c = self.AirCanvas()
        c.set_color_by_index(-5)
        self.assertEqual(c.color_index, 0)

    def test_palette_names_not_empty(self) -> None:
        from src.features.air_canvas import AirCanvas
        names = AirCanvas.palette_names()
        self.assertGreater(len(names), 0)
        self.assertIn("Eraser", names)


# ---------------------------------------------------------------------------
# Tests: Canvas clear and resize
# ---------------------------------------------------------------------------

class TestAirCanvasClearResize(unittest.TestCase):

    def setUp(self) -> None:
        from src.features.air_canvas import AirCanvas, HAS_CV2
        self._has_cv2 = HAS_CV2
        self.AirCanvas = AirCanvas

    def test_clear_resets_prev_point(self) -> None:
        c = self.AirCanvas(width=640, height=480)
        c._prev_point  = (100, 100)
        c._was_drawing = True
        c.clear()
        self.assertIsNone(c._prev_point)
        self.assertFalse(c._was_drawing)

    def test_clear_zeros_canvas(self) -> None:
        if not self._has_cv2:
            self.skipTest("cv2 not available")
        import numpy as np
        c = self.AirCanvas(width=64, height=64)
        # Manually write something into canvas
        c._canvas[10, 10] = [255, 0, 0, 255]
        c.clear()
        self.assertTrue(np.all(c._canvas == 0))

    def test_resize_changes_dimensions(self) -> None:
        c = self.AirCanvas(width=640, height=480)
        c.resize(1280, 720)
        self.assertEqual(c.width,  1280)
        self.assertEqual(c.height, 720)
        self.assertIsNone(c._prev_point)   # prev_point reset on resize

    def test_resize_canvas_shape(self) -> None:
        if not self._has_cv2:
            self.skipTest("cv2 not available")
        c = self.AirCanvas(width=640, height=480)
        c.resize(320, 240)
        self.assertEqual(c._canvas.shape[:2], (240, 320))


# ---------------------------------------------------------------------------
# Tests: Coordinate clamping
# ---------------------------------------------------------------------------

class TestAirCanvasClamp(unittest.TestCase):

    def setUp(self) -> None:
        from src.features.air_canvas import AirCanvas
        self.canvas = AirCanvas(width=640, height=480)

    def test_clamp_within_bounds(self) -> None:
        self.assertEqual(self.canvas._clamp(100, 200), (100, 200))

    def test_clamp_negative_x(self) -> None:
        x, y = self.canvas._clamp(-50, 100)
        self.assertEqual(x, 0)
        self.assertEqual(y, 100)

    def test_clamp_negative_y(self) -> None:
        x, y = self.canvas._clamp(100, -10)
        self.assertEqual(x, 100)
        self.assertEqual(y, 0)

    def test_clamp_x_overflow(self) -> None:
        x, _ = self.canvas._clamp(9999, 100)
        self.assertEqual(x, 639)   # width - 1

    def test_clamp_y_overflow(self) -> None:
        _, y = self.canvas._clamp(100, 9999)
        self.assertEqual(y, 479)   # height - 1


# ---------------------------------------------------------------------------
# Tests: Line continuity
# ---------------------------------------------------------------------------

class TestAirCanvasLineContinuity(unittest.TestCase):
    """Verify that _prev_point tracks drawing state correctly."""

    def setUp(self) -> None:
        from src.features.air_canvas import AirCanvas, HAS_CV2
        self._has_cv2 = HAS_CV2
        self.AirCanvas = AirCanvas

    def test_prev_point_set_after_first_draw(self) -> None:
        if not self._has_cv2:
            self.skipTest("cv2 not available")
        import numpy as np
        c = self.AirCanvas(width=640, height=480)
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        hand  = make_drawing_hand(index_up=True, middle_up=False)
        # Give pixel coords on INDEX_TIP
        hand.landmarks[INDEX_TIP] = MockPoint(0.5, 0.3, x_px=320, y_px=144)
        fr = make_finger_result(index_up=True, middle_up=False)
        c.process_frame(frame, [hand], fr)
        self.assertIsNotNone(c._prev_point)

    def test_prev_point_cleared_on_pen_lift(self) -> None:
        if not self._has_cv2:
            self.skipTest("cv2 not available")
        import numpy as np
        c = self.AirCanvas(width=640, height=480)
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        # First frame: drawing active
        hand_on = make_drawing_hand(index_up=True, middle_up=False)
        hand_on.landmarks[INDEX_TIP] = MockPoint(0.5, 0.3, x_px=320, y_px=144)
        fr_on = make_finger_result(index_up=True, middle_up=False)
        c.process_frame(frame, [hand_on], fr_on)
        self.assertIsNotNone(c._prev_point)

        # Second frame: pen lifted
        hand_off = make_drawing_hand(index_up=False, middle_up=False)
        fr_off = make_finger_result(index_up=False, middle_up=False)
        c.process_frame(frame, [hand_off], fr_off)
        self.assertIsNone(c._prev_point)
        self.assertFalse(c._was_drawing)

    def test_no_prev_point_on_empty_hands(self) -> None:
        if not self._has_cv2:
            self.skipTest("cv2 not available")
        import numpy as np
        c = self.AirCanvas(width=640, height=480)
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        result = c.process_frame(frame, [], None)
        self.assertIsNone(c._prev_point)
        self.assertIsNotNone(result)   # frame returned unchanged

    def test_frame_shape_preserved(self) -> None:
        if not self._has_cv2:
            self.skipTest("cv2 not available")
        import numpy as np
        c = self.AirCanvas(width=640, height=480)
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        result = c.process_frame(frame, [], None)
        self.assertEqual(result.shape, (480, 640, 3))


# ---------------------------------------------------------------------------
# Tests: Erasing
# ---------------------------------------------------------------------------

class TestAirCanvasErasing(unittest.TestCase):

    def setUp(self) -> None:
        from src.features.air_canvas import AirCanvas, HAS_CV2, ERASER_INDEX
        self._has_cv2    = HAS_CV2
        self.AirCanvas   = AirCanvas
        self.ERASER_INDEX = ERASER_INDEX

    def test_eraser_mode_set(self) -> None:
        c = self.AirCanvas()
        c.set_eraser()
        self.assertTrue(c.is_eraser)

    def test_eraser_draws_transparent(self) -> None:
        """After erasing over a painted area, alpha should be 0 in that region."""
        if not self._has_cv2:
            self.skipTest("cv2 not available")
        import numpy as np
        import cv2
        c = self.AirCanvas(width=640, height=480)
        # Paint a region blue
        c._canvas[200:260, 300:360] = [255, 0, 0, 255]
        # Switch to eraser and draw over it
        c.set_eraser()
        pt = (330, 230)
        c._draw_stroke(pt, pt)
        # Region center should have reduced alpha
        self.assertLess(int(c._canvas[230, 330, 3]), 255)

    def test_color_switch_after_eraser(self) -> None:
        c = self.AirCanvas()
        c.set_eraser()
        c.set_color_by_index(1)
        self.assertFalse(c.is_eraser)
        self.assertEqual(c.color_index, 1)


# ---------------------------------------------------------------------------
# Tests: process_frame auto-resize
# ---------------------------------------------------------------------------

class TestAirCanvasAutoResize(unittest.TestCase):

    def test_auto_resize_when_frame_differs(self) -> None:
        from src.features.air_canvas import AirCanvas, HAS_CV2
        if not HAS_CV2:
            self.skipTest("cv2 not available")
        import numpy as np
        c = AirCanvas(width=640, height=480)
        bigger_frame = np.zeros((720, 1280, 3), dtype=np.uint8)
        c.process_frame(bigger_frame, [], None)
        # Canvas should have adapted
        self.assertEqual(c.width,  1280)
        self.assertEqual(c.height, 720)


# ---------------------------------------------------------------------------
# Tests: AST / Syntax validation
# ---------------------------------------------------------------------------

class TestAirCanvasSyntax(unittest.TestCase):
    """Validate that all modified Python files parse without syntax errors."""

    def _check_syntax(self, *path_parts: str) -> None:
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        path = os.path.join(root, *path_parts)
        with open(path, "r", encoding="utf-8") as fh:
            source = fh.read()
        tree = ast.parse(source)
        self.assertIsNotNone(tree)

    def test_air_canvas_syntax(self) -> None:
        self._check_syntax("src", "features", "air_canvas.py")

    def test_camera_manager_syntax(self) -> None:
        self._check_syntax("src", "camera", "camera_manager.py")

    def test_preview_widget_syntax(self) -> None:
        self._check_syntax("src", "ui", "preview_widget.py")

    def test_main_window_syntax(self) -> None:
        self._check_syntax("src", "ui", "main_window.py")

    def test_settings_syntax(self) -> None:
        self._check_syntax("config", "settings.py")


if __name__ == "__main__":
    unittest.main()
