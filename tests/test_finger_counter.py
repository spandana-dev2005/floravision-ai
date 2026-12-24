"""FloraVision AI - Finger Counter Unit Tests.

Validates the geometric finger counting algorithm for:
- Fist (0 fingers)
- 1 finger (index)
- 2 fingers (peace sign)
- 3 fingers
- 4 fingers
- 5 fingers (open palm)
- Combined two-hand totals
- Left and Right handedness / thumb orientation
- Invalid or missing landmarks
"""

import ast
import os
import unittest
from dataclasses import dataclass
from typing import List, Dict


# Simple mock dataclass mirroring LandmarkPoint for standalone deterministic tests
@dataclass
class MockPoint:
    index: int
    x: float
    y: float
    z: float = 0.0
    pixel_x: int = 0
    pixel_y: int = 0


@dataclass
class MockHand:
    landmarks: List[MockPoint]
    handedness: str
    confidence: float = 0.95


def create_synthetic_hand(
    handedness: str = "Right",
    thumb: bool = False,
    index: bool = False,
    middle: bool = False,
    ring: bool = False,
    pinky: bool = False,
) -> MockHand:
    """Construct deterministic 21 landmarks for testing finger counting geometry."""
    is_right = handedness.lower() == "right"

    # Base palm landmarks
    pts = [MockPoint(index=i, x=0.5, y=0.8) for i in range(21)]
    pts[0] = MockPoint(0, x=0.5, y=0.8)  # Wrist

    # Pinky MCP & Index MCP for reference
    pinky_mcp_x = 0.58 if is_right else 0.42
    index_mcp_x = 0.46 if is_right else 0.54
    pts[17] = MockPoint(17, x=pinky_mcp_x, y=0.58)  # Pinky MCP
    pts[5] = MockPoint(5, x=index_mcp_x, y=0.55)    # Index MCP

    # Thumb
    thumb_cmc_x = 0.45 if is_right else 0.55
    thumb_mcp_x = 0.42 if is_right else 0.58
    thumb_ip_x = 0.38 if is_right else 0.62
    pts[1] = MockPoint(1, x=thumb_cmc_x, y=0.75)
    pts[2] = MockPoint(2, x=thumb_mcp_x, y=0.68)
    pts[3] = MockPoint(3, x=thumb_ip_x, y=0.62)

    if thumb:
        thumb_tip_x = 0.28 if is_right else 0.72
        pts[4] = MockPoint(4, x=thumb_tip_x, y=0.55)
    else:
        thumb_folded_x = 0.46 if is_right else 0.54
        pts[4] = MockPoint(4, x=thumb_folded_x, y=0.65)

    # Fingers: (MCP, PIP, DIP, TIP)
    finger_configs = [
        # (name, is_raised, x, [mcp_idx, pip_idx, dip_idx, tip_idx])
        ("Index", index, index_mcp_x, [5, 6, 7, 8]),
        ("Middle", middle, 0.50, [9, 10, 11, 12]),
        ("Ring", ring, 0.54 if is_right else 0.46, [13, 14, 15, 16]),
        ("Pinky", pinky, pinky_mcp_x, [17, 18, 19, 20]),
    ]

    for _, is_raised, fx, (mcp_i, pip_i, dip_i, tip_i) in finger_configs:
        pts[mcp_i] = MockPoint(mcp_i, x=fx, y=0.55)
        pts[pip_i] = MockPoint(pip_i, x=fx, y=0.45)
        pts[dip_i] = MockPoint(dip_i, x=fx, y=0.35)
        if is_raised:
            pts[tip_i] = MockPoint(tip_i, x=fx, y=0.22)  # Raised high
        else:
            pts[tip_i] = MockPoint(tip_i, x=fx, y=0.58)  # Folded down

    return MockHand(landmarks=pts, handedness=handedness)


class TestFingerCounter(unittest.TestCase):
    """Test the FingerCounter geometry logic directly."""

    def setUp(self) -> None:
        from src.tracking.finger_counter import FingerCounter
        self.counter = FingerCounter()

    def test_closed_fist_zero_fingers(self) -> None:
        """Closed fist should register 0 raised fingers."""
        hand = create_synthetic_hand("Right", thumb=False, index=False, middle=False, ring=False, pinky=False)
        result = self.counter.count_fingers([hand])
        self.assertEqual(result.total_count, 0)
        self.assertEqual(result.hands[0].raised_count, 0)

    def test_one_finger_index(self) -> None:
        """Only index finger raised should register count 1."""
        hand = create_synthetic_hand("Right", thumb=False, index=True, middle=False, ring=False, pinky=False)
        result = self.counter.count_fingers([hand])
        self.assertEqual(result.total_count, 1)
        self.assertEqual(result.hands[0].raised_count, 1)
        self.assertTrue(result.hands[0].finger_states["Index"])
        self.assertFalse(result.hands[0].finger_states["Middle"])

    def test_two_fingers_peace_sign(self) -> None:
        """Index and Middle raised should register count 2."""
        hand = create_synthetic_hand("Right", thumb=False, index=True, middle=True, ring=False, pinky=False)
        result = self.counter.count_fingers([hand])
        self.assertEqual(result.total_count, 2)
        self.assertEqual(result.hands[0].raised_count, 2)
        self.assertTrue(result.hands[0].finger_states["Index"])
        self.assertTrue(result.hands[0].finger_states["Middle"])
        self.assertFalse(result.hands[0].finger_states["Ring"])

    def test_three_fingers(self) -> None:
        """Index, Middle, Ring raised should register count 3."""
        hand = create_synthetic_hand("Right", thumb=False, index=True, middle=True, ring=True, pinky=False)
        result = self.counter.count_fingers([hand])
        self.assertEqual(result.total_count, 3)
        self.assertEqual(result.hands[0].raised_count, 3)

    def test_four_fingers(self) -> None:
        """Four fingers raised with thumb tucked should register count 4."""
        hand = create_synthetic_hand("Right", thumb=False, index=True, middle=True, ring=True, pinky=True)
        result = self.counter.count_fingers([hand])
        self.assertEqual(result.total_count, 4)
        self.assertEqual(result.hands[0].raised_count, 4)
        self.assertFalse(result.hands[0].finger_states["Thumb"])

    def test_five_fingers_open_palm(self) -> None:
        """All five fingers raised should register count 5."""
        hand = create_synthetic_hand("Right", thumb=True, index=True, middle=True, ring=True, pinky=True)
        result = self.counter.count_fingers([hand])
        self.assertEqual(result.total_count, 5)
        self.assertEqual(result.hands[0].raised_count, 5)
        self.assertTrue(result.hands[0].finger_states["Thumb"])

    def test_left_hand_orientation(self) -> None:
        """Left hand thumb orientation should count correctly."""
        left_hand = create_synthetic_hand("Left", thumb=True, index=True, middle=False, ring=False, pinky=False)
        result = self.counter.count_fingers([left_hand])
        self.assertEqual(result.total_count, 2)
        self.assertEqual(result.hands[0].raised_count, 2)
        self.assertTrue(result.hands[0].finger_states["Thumb"])
        self.assertTrue(result.hands[0].finger_states["Index"])

    def test_two_hands_combined(self) -> None:
        """Two hands (e.g. Left: 3, Right: 4) should sum correctly to 7."""
        left = create_synthetic_hand("Left", thumb=False, index=True, middle=True, ring=True, pinky=False)
        right = create_synthetic_hand("Right", thumb=False, index=True, middle=True, ring=True, pinky=True)
        result = self.counter.count_fingers([left, right])
        self.assertEqual(result.total_count, 7)
        self.assertEqual(len(result.hands), 2)
        self.assertIn("Left: 3", result.display_text)
        self.assertIn("Right: 4", result.display_text)
        self.assertIn("Total: 7", result.display_text)

    def test_no_hands_empty_input(self) -> None:
        """Empty hand list should return total 0 and clear standby message."""
        result = self.counter.count_fingers([])
        self.assertEqual(result.total_count, 0)
        self.assertEqual(result.display_text, "No hands detected | Total: 0")

    def test_invalid_or_incomplete_landmarks(self) -> None:
        """Hand with missing landmarks should safely return 0 without raising exceptions."""
        broken_hand = MockHand(landmarks=[], handedness="Right")
        result = self.counter.count_fingers([broken_hand])
        self.assertEqual(result.total_count, 0)
        self.assertEqual(result.hands[0].raised_count, 0)


class TestFingerCounterAST(unittest.TestCase):
    """Validate AST parsing of finger_counter.py and modified files."""

    def setUp(self) -> None:
        self.root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    def test_finger_counter_syntax(self) -> None:
        path = os.path.join(self.root, "src", "tracking", "finger_counter.py")
        with open(path, "r", encoding="utf-8") as f:
            tree = ast.parse(f.read())
        self.assertIsNotNone(tree)


if __name__ == "__main__":
    unittest.main()
