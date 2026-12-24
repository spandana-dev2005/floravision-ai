"""FloraVision AI - Gesture Recognizer Unit Tests.

Tests cover:
- All six static gesture classifications (Fist, Open Palm, Peace Sign,
  Thumbs Up, One Finger, Rock Sign) for Right and Left hands.
- Temporal smoother majority-vote behaviour.
- GestureRecognizer.recognize_all() with empty / single / dual hand input.
- Display text formatting.
- Edge cases: incomplete landmarks, unknown poses.
- AST syntax validation of gesture_recognizer.py.

All landmark data is synthetic and deterministic — no webcam or MediaPipe
inference is required.
"""

import ast
import os
import unittest
from dataclasses import dataclass
from typing import List


# ---------------------------------------------------------------------------
# Synthetic landmark helpers
# ---------------------------------------------------------------------------

@dataclass
class MockPoint:
    """Minimal landmark point stub matching the LandmarkPoint interface."""
    x: float
    y: float
    z: float = 0.0
    x_px: int = 0
    y_px: int = 0


@dataclass
class MockHand:
    """Fake DetectedHand stub used to feed GestureRecognizer."""
    landmarks: List[MockPoint]
    handedness: str
    confidence: float = 0.95


# Landmark index constants (same as in gesture_recognizer.py)
WRIST       = 0
THUMB_CMC   = 1
THUMB_MCP   = 2
THUMB_IP    = 3
THUMB_TIP   = 4
INDEX_MCP   = 5
INDEX_PIP   = 6
INDEX_DIP   = 7
INDEX_TIP   = 8
MIDDLE_MCP  = 9
MIDDLE_PIP  = 10
MIDDLE_DIP  = 11
MIDDLE_TIP  = 12
RING_MCP    = 13
RING_PIP    = 14
RING_DIP    = 15
RING_TIP    = 16
PINKY_MCP   = 17
PINKY_PIP   = 18
PINKY_DIP   = 19
PINKY_TIP   = 20


def _make_lm(x: float, y: float) -> MockPoint:
    return MockPoint(x=x, y=y)


def create_hand(
    handedness: str = "Right",
    thumb: bool = False,
    index: bool = False,
    middle: bool = False,
    ring: bool = False,
    pinky: bool = False,
) -> MockHand:
    """Build a 21-point hand with the specified fingers raised.

    Coordinate system:
      - Wrist at (0.5, 0.85)
      - MCP joints at y ≈ 0.60
      - PIP joints at y ≈ 0.45
      - DIP joints at y ≈ 0.35
      - TIP raised: y ≈ 0.18  (above wrist, counts as extended)
      - TIP folded: y ≈ 0.62  (below PIP, counts as folded)
    """
    is_right = handedness.lower() == "right"
    pts: List[MockPoint] = [_make_lm(0.5, 0.85)] * 21

    # --- Wrist & reference anchors ---
    pts[WRIST]      = _make_lm(0.50, 0.85)
    pinky_mcp_x     = 0.60 if is_right else 0.40
    index_mcp_x     = 0.44 if is_right else 0.56
    pts[PINKY_MCP]  = _make_lm(pinky_mcp_x, 0.60)
    pts[INDEX_MCP]  = _make_lm(index_mcp_x, 0.58)

    # --- Thumb ---
    thumb_cmc_x = 0.44 if is_right else 0.56
    thumb_mcp_x = 0.40 if is_right else 0.60
    thumb_ip_x  = 0.36 if is_right else 0.64
    pts[THUMB_CMC] = _make_lm(thumb_cmc_x, 0.78)
    pts[THUMB_MCP] = _make_lm(thumb_mcp_x, 0.70)
    pts[THUMB_IP]  = _make_lm(thumb_ip_x,  0.63)
    if thumb:
        thumb_tip_x = 0.26 if is_right else 0.74
        pts[THUMB_TIP] = _make_lm(thumb_tip_x, 0.55)
    else:
        thumb_tip_x = 0.48 if is_right else 0.52
        pts[THUMB_TIP] = _make_lm(thumb_tip_x, 0.68)

    # --- Four fingers ---
    finger_defs = [
        # (mcp_i, pip_i, dip_i, tip_i, x_center, is_raised)
        (INDEX_MCP,  INDEX_PIP,  INDEX_DIP,  INDEX_TIP,  index_mcp_x,  index),
        (MIDDLE_MCP, MIDDLE_PIP, MIDDLE_DIP, MIDDLE_TIP, 0.50,         middle),
        (RING_MCP,   RING_PIP,   RING_DIP,   RING_TIP,   0.54 if is_right else 0.46, ring),
        (PINKY_MCP,  PINKY_PIP,  PINKY_DIP,  PINKY_TIP,  pinky_mcp_x,  pinky),
    ]
    for mcp_i, pip_i, dip_i, tip_i, fx, raised in finger_defs:
        pts[mcp_i] = _make_lm(fx, 0.60)
        pts[pip_i] = _make_lm(fx, 0.45)
        pts[dip_i] = _make_lm(fx, 0.35)
        pts[tip_i] = _make_lm(fx, 0.18 if raised else 0.62)

    return MockHand(landmarks=pts, handedness=handedness)


# ---------------------------------------------------------------------------
# Tests: classify_gesture (pure function)
# ---------------------------------------------------------------------------

class TestClassifyGesture(unittest.TestCase):
    """Unit tests exercising the classify_gesture() pure function directly."""

    def _classify(self, hand: MockHand) -> str:
        from src.gestures.gesture_recognizer import classify_gesture
        return classify_gesture(hand.landmarks, hand.handedness)

    # ---- Right hand gestures ------------------------------------------------

    def test_fist_right(self) -> None:
        """Fist: no fingers raised."""
        hand = create_hand("Right")
        self.assertEqual(self._classify(hand), "Fist")

    def test_open_palm_right(self) -> None:
        """Open Palm: all five fingers raised."""
        hand = create_hand("Right", thumb=True, index=True, middle=True, ring=True, pinky=True)
        self.assertEqual(self._classify(hand), "Open Palm")

    def test_peace_sign_right(self) -> None:
        """Peace Sign: index + middle raised, ring + pinky folded, thumb tucked."""
        hand = create_hand("Right", thumb=False, index=True, middle=True, ring=False, pinky=False)
        self.assertEqual(self._classify(hand), "Peace Sign")

    def test_thumbs_up_right(self) -> None:
        """Thumbs Up: only thumb raised."""
        hand = create_hand("Right", thumb=True, index=False, middle=False, ring=False, pinky=False)
        self.assertEqual(self._classify(hand), "Thumbs Up")

    def test_one_finger_right(self) -> None:
        """One Finger: only index raised."""
        hand = create_hand("Right", thumb=False, index=True, middle=False, ring=False, pinky=False)
        self.assertEqual(self._classify(hand), "One Finger")

    def test_rock_sign_right(self) -> None:
        """Rock Sign: index + pinky raised, middle + ring folded, thumb tucked."""
        hand = create_hand("Right", thumb=False, index=True, middle=False, ring=False, pinky=True)
        self.assertEqual(self._classify(hand), "Rock Sign")

    # ---- Left hand gestures -------------------------------------------------

    def test_fist_left(self) -> None:
        hand = create_hand("Left")
        self.assertEqual(self._classify(hand), "Fist")

    def test_open_palm_left(self) -> None:
        hand = create_hand("Left", thumb=True, index=True, middle=True, ring=True, pinky=True)
        self.assertEqual(self._classify(hand), "Open Palm")

    def test_peace_sign_left(self) -> None:
        hand = create_hand("Left", thumb=False, index=True, middle=True, ring=False, pinky=False)
        self.assertEqual(self._classify(hand), "Peace Sign")

    def test_thumbs_up_left(self) -> None:
        hand = create_hand("Left", thumb=True)
        self.assertEqual(self._classify(hand), "Thumbs Up")

    def test_one_finger_left(self) -> None:
        hand = create_hand("Left", index=True)
        self.assertEqual(self._classify(hand), "One Finger")

    def test_rock_sign_left(self) -> None:
        hand = create_hand("Left", index=True, pinky=True)
        self.assertEqual(self._classify(hand), "Rock Sign")

    # ---- Edge cases ---------------------------------------------------------

    def test_incomplete_landmarks_returns_unknown(self) -> None:
        """Fewer than 21 landmarks should return GESTURE_UNKNOWN."""
        from src.gestures.gesture_recognizer import classify_gesture, GESTURE_UNKNOWN
        result = classify_gesture([MockPoint(0.5, 0.5)] * 10, "Right")
        self.assertEqual(result, GESTURE_UNKNOWN)

    def test_empty_landmarks_returns_unknown(self) -> None:
        from src.gestures.gesture_recognizer import classify_gesture, GESTURE_UNKNOWN
        result = classify_gesture([], "Right")
        self.assertEqual(result, GESTURE_UNKNOWN)


# ---------------------------------------------------------------------------
# Tests: GestureSmoother
# ---------------------------------------------------------------------------

class TestGestureSmoother(unittest.TestCase):
    """Tests for the majority-vote temporal smoother."""

    def setUp(self) -> None:
        from src.gestures.gesture_recognizer import GestureSmoother
        self.smoother = GestureSmoother(window=5)

    def test_single_update_returns_that_gesture(self) -> None:
        result = self.smoother.update("Fist")
        self.assertEqual(result, "Fist")

    def test_majority_wins(self) -> None:
        """4× Fist vs 1× Peace: majority should be Fist."""
        for _ in range(4):
            self.smoother.update("Fist")
        result = self.smoother.update("Peace Sign")
        self.assertEqual(result, "Fist")

    def test_tie_broken_by_most_recent(self) -> None:
        """Tie: window of [A, B, A, B, B] — B has 3 occurrences → B wins."""
        for label in ["Open Palm", "Fist", "Open Palm", "Fist", "Fist"]:
            result = self.smoother.update(label)
        self.assertEqual(result, "Fist")

    def test_reset_clears_history(self) -> None:
        """After reset the smoother should start fresh."""
        for _ in range(5):
            self.smoother.update("Peace Sign")
        self.smoother.reset()
        result = self.smoother.update("Thumbs Up")
        self.assertEqual(result, "Thumbs Up")

    def test_window_slides(self) -> None:
        """Older entries should fall out when the window is full."""
        smoother = __import__("src.gestures.gesture_recognizer", fromlist=["GestureSmoother"]).GestureSmoother(window=3)
        smoother.update("Fist")
        smoother.update("Fist")
        smoother.update("Fist")
        # Now push three Open Palm entries — Fist should drop out
        smoother.update("Open Palm")
        smoother.update("Open Palm")
        result = smoother.update("Open Palm")
        self.assertEqual(result, "Open Palm")


# ---------------------------------------------------------------------------
# Tests: GestureRecognizer.recognize_all()
# ---------------------------------------------------------------------------

class TestGestureRecognizerAll(unittest.TestCase):
    """Integration-level tests for the stateful GestureRecognizer class."""

    def setUp(self) -> None:
        from src.gestures.gesture_recognizer import GestureRecognizer
        self.recognizer = GestureRecognizer(smoothing_window=1)  # no smoothing delay in tests

    def test_empty_input_returns_no_gesture(self) -> None:
        result = self.recognizer.recognize_all([])
        self.assertEqual(result.display_text, "No gesture detected")
        self.assertEqual(result.hands, [])

    def test_single_hand_fist(self) -> None:
        hand = create_hand("Right")  # no fingers raised → Fist
        result = self.recognizer.recognize_all([hand])
        self.assertEqual(len(result.hands), 1)
        self.assertEqual(result.hands[0].gesture, "Fist")
        self.assertEqual(result.hands[0].handedness, "Right")
        self.assertIn("Fist", result.display_text)

    def test_single_hand_peace(self) -> None:
        hand = create_hand("Right", index=True, middle=True)
        result = self.recognizer.recognize_all([hand])
        self.assertEqual(result.hands[0].gesture, "Peace Sign")

    def test_single_hand_open_palm(self) -> None:
        hand = create_hand("Right", thumb=True, index=True, middle=True, ring=True, pinky=True)
        result = self.recognizer.recognize_all([hand])
        self.assertEqual(result.hands[0].gesture, "Open Palm")

    def test_single_hand_thumbs_up(self) -> None:
        hand = create_hand("Right", thumb=True)
        result = self.recognizer.recognize_all([hand])
        self.assertEqual(result.hands[0].gesture, "Thumbs Up")

    def test_single_hand_one_finger(self) -> None:
        hand = create_hand("Right", index=True)
        result = self.recognizer.recognize_all([hand])
        self.assertEqual(result.hands[0].gesture, "One Finger")

    def test_single_hand_rock(self) -> None:
        hand = create_hand("Right", index=True, pinky=True)
        result = self.recognizer.recognize_all([hand])
        self.assertEqual(result.hands[0].gesture, "Rock Sign")

    def test_two_hands_display_text(self) -> None:
        """Two hands should appear separated by "|" in the display string."""
        left  = create_hand("Left",  index=True, middle=True)  # Peace
        right = create_hand("Right", thumb=True)               # Thumbs Up
        result = self.recognizer.recognize_all([left, right])
        self.assertEqual(len(result.hands), 2)
        self.assertIn("|", result.display_text)
        # Both gestures should be represented
        gestures = {h.gesture for h in result.hands}
        self.assertIn("Peace Sign",  gestures)
        self.assertIn("Thumbs Up", gestures)

    def test_left_hand_fist(self) -> None:
        hand = create_hand("Left")
        result = self.recognizer.recognize_all([hand])
        self.assertEqual(result.hands[0].gesture, "Fist")
        self.assertEqual(result.hands[0].handedness, "Left")

    def test_emoji_present_in_result(self) -> None:
        """Each gesture result should carry a non-empty emoji."""
        hand = create_hand("Right", index=True, middle=True)
        result = self.recognizer.recognize_all([hand])
        self.assertTrue(len(result.hands[0].emoji) > 0)


# ---------------------------------------------------------------------------
# Tests: GestureRecognizer.recognize() convenience method
# ---------------------------------------------------------------------------

class TestGestureRecognizerConvenience(unittest.TestCase):
    """Tests for the single-hand convenience method."""

    def setUp(self) -> None:
        from src.gestures.gesture_recognizer import GestureRecognizer
        self.recognizer = GestureRecognizer()

    def test_recognize_fist(self) -> None:
        hand = create_hand("Right")
        result = self.recognizer.recognize(hand.landmarks, hand.handedness)
        self.assertEqual(result, "Fist")

    def test_recognize_peace(self) -> None:
        hand = create_hand("Right", index=True, middle=True)
        result = self.recognizer.recognize(hand.landmarks, hand.handedness)
        self.assertEqual(result, "Peace Sign")

    def test_recognize_empty_returns_none(self) -> None:
        result = self.recognizer.recognize([], "Right")
        self.assertIsNone(result)

    def test_recognize_too_few_landmarks_returns_none(self) -> None:
        result = self.recognizer.recognize([MockPoint(0.5, 0.5)] * 5, "Right")
        self.assertIsNone(result)


# ---------------------------------------------------------------------------
# Tests: Module-level constants & data types
# ---------------------------------------------------------------------------

class TestGestureConstants(unittest.TestCase):
    """Verify that all public constants are defined and consistent."""

    def test_all_gesture_labels_have_emojis(self) -> None:
        from src.gestures.gesture_recognizer import (
            GESTURE_EMOJIS,
            GESTURE_FIST, GESTURE_OPEN_PALM, GESTURE_PEACE,
            GESTURE_THUMBS_UP, GESTURE_ONE_FINGER, GESTURE_ROCK, GESTURE_UNKNOWN,
        )
        for label in [
            GESTURE_FIST, GESTURE_OPEN_PALM, GESTURE_PEACE,
            GESTURE_THUMBS_UP, GESTURE_ONE_FINGER, GESTURE_ROCK, GESTURE_UNKNOWN,
        ]:
            self.assertIn(label, GESTURE_EMOJIS, f"Missing emoji for '{label}'")
            self.assertGreater(len(GESTURE_EMOJIS[label]), 0)

    def test_frame_gesture_result_defaults(self) -> None:
        from src.gestures.gesture_recognizer import FrameGestureResult
        r = FrameGestureResult()
        self.assertEqual(r.hands, [])
        self.assertEqual(r.display_text, "No gesture detected")

    def test_gesture_result_fields(self) -> None:
        from src.gestures.gesture_recognizer import GestureResult
        gr = GestureResult(handedness="Right", gesture="Fist", emoji="✊")
        self.assertEqual(gr.handedness, "Right")
        self.assertEqual(gr.gesture, "Fist")
        self.assertEqual(gr.emoji, "✊")


# ---------------------------------------------------------------------------
# Tests: AST / Syntax validation
# ---------------------------------------------------------------------------

class TestGestureRecognizerSyntax(unittest.TestCase):
    """Validate that gesture_recognizer.py parses without syntax errors."""

    def test_ast_parses_cleanly(self) -> None:
        project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        path = os.path.join(project_root, "src", "gestures", "gesture_recognizer.py")
        with open(path, "r", encoding="utf-8") as fh:
            source = fh.read()
        tree = ast.parse(source)   # raises SyntaxError on failure
        self.assertIsNotNone(tree)

    def test_camera_manager_syntax(self) -> None:
        """Ensure the updated camera_manager.py still parses correctly."""
        project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        path = os.path.join(project_root, "src", "camera", "camera_manager.py")
        with open(path, "r", encoding="utf-8") as fh:
            source = fh.read()
        tree = ast.parse(source)
        self.assertIsNotNone(tree)

    def test_preview_widget_syntax(self) -> None:
        project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        path = os.path.join(project_root, "src", "ui", "preview_widget.py")
        with open(path, "r", encoding="utf-8") as fh:
            source = fh.read()
        tree = ast.parse(source)
        self.assertIsNotNone(tree)

    def test_main_window_syntax(self) -> None:
        project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        path = os.path.join(project_root, "src", "ui", "main_window.py")
        with open(path, "r", encoding="utf-8") as fh:
            source = fh.read()
        tree = ast.parse(source)
        self.assertIsNotNone(tree)

    def test_settings_syntax(self) -> None:
        project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        path = os.path.join(project_root, "config", "settings.py")
        with open(path, "r", encoding="utf-8") as fh:
            source = fh.read()
        tree = ast.parse(source)
        self.assertIsNotNone(tree)


if __name__ == "__main__":
    unittest.main()
