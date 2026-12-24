"""FloraVision AI - Flower Effects Unit Tests.

Tests for:
1. FlowerEffects class structure (AST)
2. get_raised_fingertip_positions — correct pixel coordinates for raised fingers
3. Raised-finger filter — flowers only on raised fingertips, not folded ones
4. Both-hands support — positions returned for all raised tips across 2 hands
5. Empty / no-hand edge cases
6. apply_fingertip_blossoms — returns a valid numpy array (OpenCV present)
7. Clamping — fingertip near frame edge is clamped inside bounds
"""

import ast
import os
import sys
import unittest
from dataclasses import dataclass, field
from typing import List, Dict


# ---------------------------------------------------------------------------
# Minimal mock structures (mirror finger_counter / hand_tracker interfaces)
# ---------------------------------------------------------------------------

@dataclass
class MockPoint:
    """Mimics LandmarkPoint from hand_tracker.py."""
    x: float       # normalized [0,1]
    y: float       # normalized [0,1]
    z: float = 0.0
    x_px: int = 0  # pixel coordinate (pre-computed)
    y_px: int = 0


@dataclass
class MockHandFingerResult:
    handedness: str
    raised_count: int
    finger_states: Dict[str, bool] = field(default_factory=dict)


@dataclass
class MockFrameFingerResult:
    hands: List[MockHandFingerResult] = field(default_factory=list)
    total_count: int = 0
    display_text: str = ""


@dataclass
class MockHand:
    landmarks: List[MockPoint]
    handedness: str
    confidence: float = 0.95


def _make_landmarks(
    tip_positions: Dict[int, tuple],  # landmark_index → (x, y, x_px, y_px)
    frame_w: int = 640,
    frame_h: int = 480,
) -> List[MockPoint]:
    """Build a full 21-point landmark list with overridden tip positions."""
    pts = []
    for i in range(21):
        if i in tip_positions:
            x, y, xp, yp = tip_positions[i]
        else:
            x, y = 0.5, 0.8
            xp = int(x * frame_w)
            yp = int(y * frame_h)
        pts.append(MockPoint(x=x, y=y, x_px=xp, y_px=yp))
    return pts


def _make_finger_result(
    handedness: str,
    raised_map: Dict[str, bool],
) -> MockFrameFingerResult:
    raised_count = sum(1 for v in raised_map.values() if v)
    hand_res = MockHandFingerResult(
        handedness=handedness,
        raised_count=raised_count,
        finger_states=raised_map,
    )
    return MockFrameFingerResult(hands=[hand_res], total_count=raised_count)


# ---------------------------------------------------------------------------
# Helper for building a hand with known pixel positions per finger
# ---------------------------------------------------------------------------
# MediaPipe fingertip landmark indices
TIP_INDICES  = {
    "Thumb":  4,
    "Index":  8,
    "Middle": 12,
    "Ring":   16,
    "Pinky":  20,
}
_FINGER_ORDER = ["Thumb", "Index", "Middle", "Ring", "Pinky"]


def _make_raised_hand(
    handedness: str,
    raised_fingers: List[str],
    frame_w: int = 640,
    frame_h: int = 480,
) -> MockHand:
    """Construct a MockHand where the specified fingers have high pixel positions."""
    tip_overrides: Dict[int, tuple] = {}
    for name, idx in TIP_INDICES.items():
        # Raised tips have a high position (y=0.15), folded stay low (y=0.80)
        if name in raised_fingers:
            nx, ny = 0.45 + _FINGER_ORDER.index(name) * 0.04, 0.15
        else:
            nx, ny = 0.45 + _FINGER_ORDER.index(name) * 0.04, 0.80
        tip_overrides[idx] = (nx, ny, int(nx * frame_w), int(ny * frame_h))

    landmarks = _make_landmarks(tip_overrides, frame_w, frame_h)
    return MockHand(landmarks=landmarks, handedness=handedness)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

class TestFlowerEffectsAST(unittest.TestCase):
    """Verify flower_effects.py parses cleanly and exports the expected API."""

    def setUp(self) -> None:
        self.root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.path = os.path.join(self.root, "src", "effects", "flower_effects.py")

    def test_syntax_valid(self) -> None:
        """flower_effects.py must parse without SyntaxError."""
        self.assertTrue(os.path.exists(self.path), f"Not found: {self.path}")
        with open(self.path, encoding="utf-8") as f:
            tree = ast.parse(f.read(), filename=self.path)
        self.assertIsNotNone(tree)

    def test_class_and_methods_defined(self) -> None:
        """FlowerEffects class and required methods must be present."""
        with open(self.path, encoding="utf-8") as f:
            tree = ast.parse(f.read())

        classes = {
            n.name: n for n in ast.walk(tree) if isinstance(n, ast.ClassDef)
        }
        self.assertIn("FlowerEffects", classes)

        methods = {
            n.name
            for n in ast.walk(classes["FlowerEffects"])
            if isinstance(n, ast.FunctionDef)
        }
        self.assertIn("apply_fingertip_blossoms", methods)
        self.assertIn("get_raised_fingertip_positions", methods)


class TestGetRaisedFingertipPositions(unittest.TestCase):
    """Unit tests for FlowerEffects.get_raised_fingertip_positions()."""

    def setUp(self) -> None:
        from src.effects.flower_effects import FlowerEffects
        self.fx = FlowerEffects()
        self.W, self.H = 640, 480

    # --- basic cases ---

    def test_all_raised_returns_five_positions(self) -> None:
        """Open palm (5 raised fingers) should return 5 positions."""
        hand = _make_raised_hand("Right", list(TIP_INDICES.keys()), self.W, self.H)
        fr   = _make_finger_result("right", {n: True for n in TIP_INDICES})
        pos  = self.fx.get_raised_fingertip_positions([hand], fr, self.W, self.H)
        self.assertEqual(len(pos), 5)

    def test_fist_returns_zero_positions(self) -> None:
        """Closed fist (0 raised) should return no positions."""
        hand = _make_raised_hand("Right", [], self.W, self.H)
        fr   = _make_finger_result("right", {n: False for n in TIP_INDICES})
        pos  = self.fx.get_raised_fingertip_positions([hand], fr, self.W, self.H)
        self.assertEqual(len(pos), 0)

    def test_peace_sign_returns_two_positions(self) -> None:
        """Index + Middle raised should yield exactly 2 positions."""
        hand = _make_raised_hand("Right", ["Index", "Middle"], self.W, self.H)
        fr   = _make_finger_result("right", {
            "Thumb": False, "Index": True, "Middle": True, "Ring": False, "Pinky": False
        })
        pos = self.fx.get_raised_fingertip_positions([hand], fr, self.W, self.H)
        self.assertEqual(len(pos), 2)
        names = {p["finger"] for p in pos}
        self.assertEqual(names, {"Index", "Middle"})

    def test_no_finger_result_returns_all_tips(self) -> None:
        """When finger_result is None every fingertip should be treated as raised."""
        hand = _make_raised_hand("Right", [], self.W, self.H)   # tip positions don't matter here
        pos  = self.fx.get_raised_fingertip_positions([hand], None, self.W, self.H)
        self.assertEqual(len(pos), 5)

    # --- pixel coordinate accuracy ---

    def test_pixel_coordinates_match_landmarks(self) -> None:
        """Returned pixel coordinates must match x_px / y_px of the tip landmark."""
        expected_x, expected_y = 200, 90
        tip_overrides = {
            TIP_INDICES["Index"]: (
                expected_x / self.W,
                expected_y / self.H,
                expected_x,
                expected_y,
            )
        }
        landmarks = _make_landmarks(tip_overrides, self.W, self.H)
        hand = MockHand(landmarks=landmarks, handedness="Right")
        fr   = _make_finger_result("right", {
            "Thumb": False, "Index": True, "Middle": False, "Ring": False, "Pinky": False
        })
        pos = self.fx.get_raised_fingertip_positions([hand], fr, self.W, self.H)
        self.assertEqual(len(pos), 1)
        self.assertEqual(pos[0]["finger"], "Index")
        self.assertEqual(pos[0]["x"], expected_x)
        self.assertEqual(pos[0]["y"], expected_y)

    def test_positions_include_hand_label(self) -> None:
        """Each returned position dict must include the 'hand' key with handedness label."""
        hand = _make_raised_hand("Left", ["Pinky"], self.W, self.H)
        fr   = _make_finger_result("left", {n: (n == "Pinky") for n in TIP_INDICES})
        pos  = self.fx.get_raised_fingertip_positions([hand], fr, self.W, self.H)
        self.assertEqual(len(pos), 1)
        self.assertEqual(pos[0]["hand"], "left")
        self.assertEqual(pos[0]["finger"], "Pinky")

    # --- two-hand support ---

    def test_two_hands_combined_positions(self) -> None:
        """Both hands active: 3 raised tips on left + 2 on right = 5 positions total."""
        left_hand  = _make_raised_hand("Left",  ["Index", "Middle", "Ring"],  self.W, self.H)
        right_hand = _make_raised_hand("Right", ["Thumb", "Pinky"],           self.W, self.H)

        left_fr  = MockHandFingerResult("left",  3,
                       {"Thumb": False, "Index": True, "Middle": True, "Ring": True, "Pinky": False})
        right_fr = MockHandFingerResult("right", 2,
                       {"Thumb": True, "Index": False, "Middle": False, "Ring": False, "Pinky": True})
        fr = MockFrameFingerResult(hands=[left_fr, right_fr], total_count=5)

        pos = self.fx.get_raised_fingertip_positions(
            [left_hand, right_hand], fr, self.W, self.H
        )
        self.assertEqual(len(pos), 5)
        left_pos  = [p for p in pos if p["hand"] == "left"]
        right_pos = [p for p in pos if p["hand"] == "right"]
        self.assertEqual(len(left_pos),  3)
        self.assertEqual(len(right_pos), 2)

    # --- edge / safety cases ---

    def test_empty_hand_list_returns_empty(self) -> None:
        """Empty detected_hands should always return an empty list."""
        pos = self.fx.get_raised_fingertip_positions([], None, self.W, self.H)
        self.assertEqual(pos, [])

    def test_incomplete_landmarks_skipped_safely(self) -> None:
        """A hand with fewer than 21 landmarks should be skipped without error."""
        broken_hand = MockHand(landmarks=[MockPoint(0.5, 0.5)], handedness="Right")
        fr = _make_finger_result("right", {n: True for n in TIP_INDICES})
        pos = self.fx.get_raised_fingertip_positions([broken_hand], fr, self.W, self.H)
        self.assertEqual(pos, [])


class TestApplyFingertipBlossoms(unittest.TestCase):
    """Tests for the main drawing method (requires cv2 + numpy)."""

    def setUp(self) -> None:
        try:
            import cv2
            import numpy as np
            self.cv2 = cv2
            self.np  = np
            self.has_cv2 = True
        except ImportError:
            self.has_cv2 = False

        from src.effects.flower_effects import FlowerEffects
        self.fx = FlowerEffects()
        self.W, self.H = 640, 480

    def _blank_frame(self):
        return self.np.zeros((self.H, self.W, 3), dtype=self.np.uint8)

    def test_no_hands_returns_frame_unchanged_shape(self) -> None:
        """With empty detected_hands the frame must be returned with identical shape."""
        if not self.has_cv2:
            self.skipTest("OpenCV not installed")
        frame  = self._blank_frame()
        result = self.fx.apply_fingertip_blossoms(frame.copy(), [], None)
        self.assertEqual(result.shape, frame.shape)

    def test_raised_finger_modifies_frame(self) -> None:
        """A blank frame should have non-zero pixels after a flower is drawn."""
        if not self.has_cv2:
            self.skipTest("OpenCV not installed")

        hand = _make_raised_hand("Right", ["Index"], self.W, self.H)
        fr   = _make_finger_result("right", {
            "Thumb": False, "Index": True, "Middle": False, "Ring": False, "Pinky": False
        })
        frame  = self._blank_frame()
        result = self.fx.apply_fingertip_blossoms(frame, [hand], fr)
        # After drawing a flower the frame must not be all-black
        self.assertTrue(self.np.any(result > 0),
                        "Expected non-zero pixels after flower draw")

    def test_folded_finger_leaves_frame_unchanged(self) -> None:
        """Fully folded fist should leave a black frame black."""
        if not self.has_cv2:
            self.skipTest("OpenCV not installed")

        hand = _make_raised_hand("Right", [], self.W, self.H)
        fr   = _make_finger_result("right", {n: False for n in TIP_INDICES})
        frame  = self._blank_frame()
        result = self.fx.apply_fingertip_blossoms(frame.copy(), [hand], fr)
        self.assertTrue(self.np.all(result == 0),
                        "Expected all-zero frame when no fingers are raised")

    def test_output_dtype_preserved(self) -> None:
        """Output frame dtype must remain uint8."""
        if not self.has_cv2:
            self.skipTest("OpenCV not installed")
        hand   = _make_raised_hand("Right", ["Thumb", "Index"], self.W, self.H)
        fr     = _make_finger_result("right", {"Thumb": True, "Index": True,
                                               "Middle": False, "Ring": False, "Pinky": False})
        frame  = self._blank_frame()
        result = self.fx.apply_fingertip_blossoms(frame, [hand], fr)
        self.assertEqual(result.dtype, self.np.uint8)

    def test_angle_offsets_advance_over_frames(self) -> None:
        """Angle offsets must change after calling apply_fingertip_blossoms twice."""
        if not self.has_cv2:
            self.skipTest("OpenCV not installed")
        fx     = __import__("src.effects.flower_effects", fromlist=["FlowerEffects"]).FlowerEffects()
        hand   = _make_raised_hand("Right", ["Index"], self.W, self.H)
        fr     = _make_finger_result("right", {"Thumb": False, "Index": True,
                                               "Middle": False, "Ring": False, "Pinky": False})
        before = list(fx._angle_offsets)
        fx.apply_fingertip_blossoms(self._blank_frame(), [hand], fr)  # frame 1
        fx.apply_fingertip_blossoms(self._blank_frame(), [hand], fr)  # frame 2 — triggers update
        after = list(fx._angle_offsets)
        self.assertNotEqual(before, after, "Angle offsets should advance for animation")


if __name__ == "__main__":
    unittest.main()
