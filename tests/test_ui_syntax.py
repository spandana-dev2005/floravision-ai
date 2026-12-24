"""FloraVision AI - Structural & Syntax Verification Tests.

Validates that all Python files have valid AST syntax and that configuration
constants adhere to the required specifications.
"""

import ast
import os
import unittest


class TestProjectSyntaxAndStructure(unittest.TestCase):
    """Test suite ensuring all project modules parse without syntax errors."""

    def setUp(self) -> None:
        self.project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

    def test_all_python_files_are_syntactically_valid(self) -> None:
        """Walk the repository and ensure ast.parse succeeds on every .py file."""
        python_files = []
        for root, dirs, files in os.walk(self.project_root):
            # Skip hidden directories and virtual environments
            dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("venv", "env", "__pycache__")]
            for file in files:
                if file.endswith(".py"):
                    python_files.append(os.path.join(root, file))

        self.assertGreater(len(python_files), 10, "Expected at least 10 Python files in the project.")

        errors = []
        for file_path in python_files:
            rel_path = os.path.relpath(file_path, self.project_root)
            with open(file_path, "r", encoding="utf-8") as f:
                source = f.read()
            try:
                ast.parse(source, filename=file_path)
            except SyntaxError as e:
                errors.append(f"{rel_path}: {e}")

        self.assertEqual(errors, [], f"Syntax errors found in files: {errors}")

    def test_config_settings_metadata(self) -> None:
        """Verify configuration constants in settings.py."""
        settings_path = os.path.join(self.project_root, "config", "settings.py")
        self.assertTrue(os.path.exists(settings_path))

        with open(settings_path, "r", encoding="utf-8") as f:
            code = f.read()

        # Parse AST to check defined variable names
        tree = ast.parse(code)
        assigned_names = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name):
                        assigned_names.add(target.id)
            # Also collect annotated assignments: FEATURES: List[...] = [...]
            elif isinstance(node, ast.AnnAssign):
                if isinstance(node.target, ast.Name):
                    assigned_names.add(node.target.id)

        self.assertIn("APP_NAME", assigned_names)
        self.assertIn("APP_TAGLINE", assigned_names)
        self.assertIn("THEME_COLORS", assigned_names)
        self.assertIn("FEATURES", assigned_names)


if __name__ == "__main__":
    unittest.main()
