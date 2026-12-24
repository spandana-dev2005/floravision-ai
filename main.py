"""FloraVision AI - Application Entry Point.

Tagline: Your Hands. Your Imagination. AI in Motion.
Launches the PySide6 modern desktop GUI interface.
"""

import os
import sys

# Ensure the project root is in Python's module search path when run from source
PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)


def main() -> int:
    """Initialize and run the FloraVision AI desktop application."""
    from src.core.logging_config import get_logger, resource_path, setup_logging

    setup_logging()
    logger = get_logger("main")
    logger.info("Starting FloraVision AI")

    try:
        from PySide6.QtGui import QIcon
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

    icon_path = resource_path("assets", "ui", "app_icon.png")
    if os.path.exists(icon_path):
        app.setWindowIcon(QIcon(icon_path))

    window = MainWindow()
    window.show()

    exit_code = app.exec()
    logger.info("FloraVision AI exited with code %s", exit_code)
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
