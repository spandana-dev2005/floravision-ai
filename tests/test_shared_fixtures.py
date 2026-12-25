"""Cross-language contract tests verifying Python GestureRecognizer against shared JSON fixtures."""

import json
import os
import unittest
from types import SimpleNamespace

from src.gestures.gesture_recognizer import classify_gesture
from src.tracking.finger_counter import FingerCounter


class TestSharedGestureFixtures(unittest.TestCase):
    def test_shared_landmark_fixtures_match_expected_gestures(self) -> None:
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        fixture_path = os.path.join(root, "shared", "test-fixtures", "landmark-fixtures.json")
        with open(fixture_path, "r", encoding="utf-8") as fh:
            data = json.load(fh)

        fc = FingerCounter()
        self.assertGreaterEqual(len(data["cases"]), 6)

        for case in data["cases"]:
            lms = [SimpleNamespace(x=p["x"], y=p["y"], z=p.get("z", 0.0), x_px=int(p["x"] * 640), y_px=int(p["y"] * 480)) for p in case["landmarks"]]
            hand = SimpleNamespace(handedness=case["handedness"], landmarks=lms, track_id=1)

            standalone = classify_gesture(lms, case["handedness"])
            self.assertEqual(standalone, case["expectedGesture"], f"Standalone mismatch on {case['name']}")

            fr = fc.count_fingers([hand])
            reused = classify_gesture(lms, case["handedness"], finger_states=fr.hands[0].finger_states)
            self.assertEqual(reused, case["expectedGesture"], f"FingerCounter-reused mismatch on {case['name']}")


if __name__ == "__main__":
    unittest.main()
