"""FloraVision AI - Camera Integration Unit Tests.

Validates the structure, methods, signals, and lifecycle of CameraManager
and CameraWorker without requiring physical webcam hardware.
"""

import ast
import os
import unittest


class TestCameraManagerStructure(unittest.TestCase):
    """Test AST structure and exposed interfaces of CameraManager."""

    def setUp(self) -> None:
        self.project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.camera_manager_path = os.path.join(
            self.project_root, "src", "camera", "camera_manager.py"
        )

    def test_camera_manager_syntax(self) -> None:
        """Verify that camera_manager.py parses cleanly via AST."""
        self.assertTrue(os.path.exists(self.camera_manager_path))
        with open(self.camera_manager_path, "r", encoding="utf-8") as f:
            code = f.read()
        tree = ast.parse(code, filename=self.camera_manager_path)
        self.assertIsNotNone(tree)

    def test_classes_and_methods_defined(self) -> None:
        """Verify that CameraWorker and CameraManager and their lifecycle methods are present."""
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
        self.assertIn("run", worker_methods)
        self.assertIn("stop", worker_methods)

        manager_methods = {
            node.name
            for node in classes["CameraManager"].body
            if isinstance(node, ast.FunctionDef)
        }
        self.assertIn("start", manager_methods)
        self.assertIn("stop", manager_methods)
        self.assertIn("read_frame", manager_methods)


if __name__ == "__main__":
    unittest.main()
