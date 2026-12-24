"""FloraVision AI - Application Entry Point.

Tagline: Your Hands. Your Imagination. AI in Motion.
Launches the PySide6 modern desktop GUI interface.
"""

import sys
import os

# Ensure the project root is in Python's module search path
PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)


def main() -> int:
    """Initialize and run the FloraVision AI desktop application."""
    try:
        from PySide6.QtWidgets import QApplication
        from src.ui.main_window import MainWindow
    except ImportError as exc:
        print("=" * 68)
        print(" [!] FloraVision AI — Dependency Notice")
        print("=" * 68)
        print(f" Missing GUI dependency: {exc.name}")
        print("\n To launch the FloraVision AI desktop user interface, install:")
        print("   pip install -r requirements.txt")
        print("   (or specifically: pip install PySide6)")
        print("=" * 68)
        return 1

    app = QApplication(sys.argv)
    app.setApplicationName("FloraVision AI")
    app.setOrganizationName("FloraVision")

    window = MainWindow()
    window.show()

    return app.exec()


if __name__ == "__main__":
    sys.exit(main())
