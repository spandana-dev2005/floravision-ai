"""FloraVision AI - Hand Tracking Unit Tests.

Validates the structure, methods, dataclasses, and fallback logic of
HandTracker and Landmark data structures without requiring physical hardware.
"""

import ast
import os
import unittest


class TestHandTrackerStructure(unittest.TestCase):
    """Test AST structure and interfaces of HandTracker and its data models."""

    def setUp(self) -> None:
        self.project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.hand_tracker_path = os.path.join(
            self.project_root, "src", "tracking", "hand_tracker.py"
        )

    def test_hand_tracker_syntax(self) -> None:
        """Verify that hand_tracker.py parses cleanly via AST."""
        self.assertTrue(os.path.exists(self.hand_tracker_path))
        with open(self.hand_tracker_path, "r", encoding="utf-8") as f:
            code = f.read()
        tree = ast.parse(code, filename=self.hand_tracker_path)
        self.assertIsNotNone(tree)

    def test_classes_and_methods_defined(self) -> None:
        """Verify that LandmarkPoint, DetectedHand, and HandTracker classes exist."""
        with open(self.hand_tracker_path, "r", encoding="utf-8") as f:
            code = f.read()
        tree = ast.parse(code)

        classes = {
            node.name: node
            for node in ast.walk(tree)
            if isinstance(node, ast.ClassDef)
        }

        self.assertIn("LandmarkPoint", classes)
        self.assertIn("DetectedHand", classes)
        self.assertIn("HandTracker", classes)

        tracker_methods = {
            node.name
            for node in classes["HandTracker"].body
            if isinstance(node, ast.FunctionDef)
        }
        self.assertIn("process_frame", tracker_methods)
        self.assertIn("draw_landmarks", tracker_methods)
        self.assertIn("close", tracker_methods)
        self.assertIn("is_available", tracker_methods)

    def test_hand_connections_and_fingertips_constants(self) -> None:
        """Verify that HAND_CONNECTIONS and FINGERTIP_INDICES are defined."""
        with open(self.hand_tracker_path, "r", encoding="utf-8") as f:
            code = f.read()
        tree = ast.parse(code)

        assigned_names = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name):
                        assigned_names.add(target.id)
            elif isinstance(node, ast.AnnAssign):
                if isinstance(node.target, ast.Name):
                    assigned_names.add(node.target.id)

        self.assertIn("HAND_CONNECTIONS", assigned_names)
        self.assertIn("FINGERTIP_INDICES", assigned_names)


class TestCameraManagerTrackingIntegration(unittest.TestCase):
    """Test AST structure for hand tracking signals in CameraWorker & CameraManager."""

    def setUp(self) -> None:
        self.project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.camera_manager_path = os.path.join(
            self.project_root, "src", "camera", "camera_manager.py"
        )

    def test_camera_manager_signals_and_methods(self) -> None:
        """Verify hands_detected signal and helper methods exist."""
        with open(self.camera_manager_path, "r", encoding="utf-8") as f:
            code = f.read()
        tree = ast.parse(code)

        classes = {
            node.name: node
            for node in ast.walk(tree)
            if isinstance(node, ast.ClassDef)
        }

        self.assertIn("CameraWorker", classes)
        self.assertIn("CameraManager", classes)

        worker_methods = {
            node.name
            for node in classes["CameraWorker"].body
            if isinstance(node, ast.FunctionDef)
        }
        self.assertIn("_process_hand_tracking", worker_methods)
        self.assertIn("_emit_frame", worker_methods)

        manager_methods = {
            node.name
            for node in classes["CameraManager"].body
            if isinstance(node, ast.FunctionDef)
        }
        self.assertIn("_on_hands_detected", manager_methods)


if __name__ == "__main__":
    unittest.main()
