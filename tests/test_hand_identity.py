"""FloraVision AI - Stable Hand Identity & Gesture Smoothing Regression Tests."""

import unittest
from dataclasses import dataclass, field
from typing import List

from src.gestures.gesture_recognizer import GestureRecognizer
from src.tracking.finger_counter import FingerCounter
from src.tracking.hand_identity import HandIdentityTracker, select_control_hand
from tests.test_gesture_recognizer import create_hand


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
    confidence: float
    landmarks: List[_Pt] = field(default_factory=list)
    track_id: int = -1


def _make_hand_at(cx: float, cy: float, handedness: str, confidence: float = 0.9) -> _Hand:
    pts = [_Pt(cx, cy, x_px=int(cx * 640), y_px=int(cy * 480)) for _ in range(21)]
    return _Hand(handedness=handedness, confidence=confidence, landmarks=pts)


class TestHandIdentityTracker(unittest.TestCase):
    def test_preserves_ids_when_hand_order_swaps(self) -> None:
        tracker = HandIdentityTracker()
        left = _make_hand_at(0.25, 0.55, "Left")
        right = _make_hand_at(0.75, 0.55, "Right")
        tracker.assign([left, right])
        left_id, right_id = left.track_id, right.track_id
        self.assertNotEqual(left_id, right_id)

        # Next frame arrives in reversed list order with slight motion
        right_next = _make_hand_at(0.76, 0.54, "Right")
        left_next = _make_hand_at(0.24, 0.56, "Left")
        tracker.assign([right_next, left_next])
        self.assertEqual(left_next.track_id, left_id)
        self.assertEqual(right_next.track_id, right_id)

    def test_temporary_loss_retains_id_then_expires(self) -> None:
        tracker = HandIdentityTracker(max_missed_frames=3)
        h1 = _make_hand_at(0.3, 0.5, "Left")
        tracker.assign([h1])
        first_id = h1.track_id

        # Brief 2-frame loss keeps track alive
        tracker.assign([])
        tracker.assign([])
        h_back = _make_hand_at(0.32, 0.5, "Left")
        tracker.assign([h_back])
        self.assertEqual(h_back.track_id, first_id)

        # Longer loss expires track
        for _ in range(5):
            tracker.assign([])
        h_new = _make_hand_at(0.32, 0.5, "Left")
        tracker.assign([h_new])
        self.assertNotEqual(h_new.track_id, first_id)

    def test_sticky_control_hand_selection(self) -> None:
        h_left = _make_hand_at(0.2, 0.5, "Left", confidence=0.99)
        h_right = _make_hand_at(0.8, 0.5, "Right", confidence=0.80)
        h_left.track_id = 1
        h_right.track_id = 2

        # Default prefers Right
        self.assertIs(select_control_hand([h_left, h_right]), h_right)
        # Sticky ownership keeps Left even if Right is present
        self.assertIs(select_control_hand([h_left, h_right], current_track_id=1), h_left)
        # Empty list returns None
        self.assertIsNone(select_control_hand([]))

    def test_gesture_smoother_isolated_by_track_id(self) -> None:
        rec = GestureRecognizer(smoothing_window=5)
        h_fist = create_hand("Left")
        h_fist.track_id = 10
        h_peace = create_hand("Right", index=True, middle=True)
        h_peace.track_id = 20

        # Build strong history for each hand
        for _ in range(4):
            rec.recognize_all([h_fist, h_peace])

        # Reverse order on next frame — track 10 must stay Fist, track 20 stays Peace Sign
        res = rec.recognize_all([h_peace, h_fist])
        by_tid = {g.track_id: g.gesture for g in res.hands}
        self.assertEqual(by_tid[10], "Fist")
        self.assertEqual(by_tid[20], "Peace Sign")

    def test_gesture_recognizer_reuses_finger_counter_result(self) -> None:
        fc = FingerCounter()
        rec = GestureRecognizer(smoothing_window=1)
        hand = create_hand("Right", thumb=True, index=True, middle=True, ring=True, pinky=True)
        hand.track_id = 7
        fr = fc.count_fingers([hand])
        gr = rec.recognize_all([hand], finger_result=fr)
        self.assertEqual(gr.hands[0].gesture, "Open Palm")
        self.assertEqual(gr.hands[0].track_id, 7)


if __name__ == "__main__":
    unittest.main()
