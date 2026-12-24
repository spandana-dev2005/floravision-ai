"""FloraVision AI - Header Component.

Renders the top application header featuring project branding,
tagline, camera status badge, and camera start/stop control buttons.
"""

from PySide6.QtCore import Signal, Qt
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QVBoxLayout,
    QLabel,
    QPushButton,
    QWidget,
)

from config.settings import APP_NAME, APP_TAGLINE, THEME_COLORS


class HeaderWidget(QFrame):
    """Top navigation and branding header for FloraVision AI."""

    start_camera_requested = Signal()
    stop_camera_requested = Signal()

    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setObjectName("headerContainer")
        self._init_ui()

    def _init_ui(self) -> None:
        layout = QHBoxLayout(self)
        layout.setContentsMargins(24, 16, 24, 16)
        layout.setSpacing(20)

        # Left branding block: Flower icon badge + Titles
        brand_layout = QHBoxLayout()
        brand_layout.setSpacing(14)

        # Flower Icon Visual Badge
        self.logo_badge = QLabel("🌸", self)
        self.logo_badge.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.logo_badge.setFixedSize(44, 44)
        self.logo_badge.setStyleSheet(
            f"""
            QLabel {{
                background-color: {THEME_COLORS['accent_violet_subtle']};
                border: 1.5px solid #DDD6FE;
                border-radius: 12px;
                font-size: 22px;
            }}
            """
        )
        brand_layout.addWidget(self.logo_badge)

        # Titles Layout
        title_box = QVBoxLayout()
        title_box.setSpacing(2)

        self.title_label = QLabel(APP_NAME, self)
        self.title_label.setObjectName("appTitle")

        self.tagline_label = QLabel(APP_TAGLINE, self)
        self.tagline_label.setObjectName("appTagline")

        title_box.addWidget(self.title_label)
        title_box.addWidget(self.tagline_label)
        brand_layout.addLayout(title_box)

        layout.addLayout(brand_layout)
        layout.addStretch()

        # Right control block: Status indicator badge + Buttons
        controls_layout = QHBoxLayout()
        controls_layout.setSpacing(12)

        self.status_badge = QLabel("● Camera not started", self)
        self.status_badge.setObjectName("cameraStatusBadge")
        controls_layout.addWidget(self.status_badge)

        self.start_btn = QPushButton("▶ Start Camera", self)
        self.start_btn.setProperty("class", "primaryBtn")
        self.start_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.start_btn.clicked.connect(self._on_start_clicked)
        controls_layout.addWidget(self.start_btn)

        self.stop_btn = QPushButton("⏹ Stop Camera", self)
        self.stop_btn.setProperty("class", "secondaryBtn")
        self.stop_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.stop_btn.setEnabled(False)
        self.stop_btn.clicked.connect(self._on_stop_clicked)
        controls_layout.addWidget(self.stop_btn)

        layout.addLayout(controls_layout)

    def _on_start_clicked(self) -> None:
        """Handle Start Camera button click."""
        self.start_camera_requested.emit()

    def _on_stop_clicked(self) -> None:
        """Handle Stop Camera button click."""
        self.stop_camera_requested.emit()

    def set_camera_status(self, text: str, state: str = "idle") -> None:
        """Update the camera status badge text and visual appearance."""
        c = THEME_COLORS
        color_map = {
            "idle": (c["bg_surface_alt"], c["text_secondary"], c["border_light"]),
            "warning": ("#FEF3C7", "#B45309", "#FCD34D"),
            "active": ("#DCFCE7", "#15803D", "#86EFAC"),
            "notice": (c["accent_blue_subtle"], c["accent_blue"], "#BFDBFE"),
            "error": ("#FEE2E2", "#B91C1C", "#FCA5A5"),
        }
        bg, fg, border = color_map.get(state, color_map["idle"])

        self.status_badge.setText(text)
        self.status_badge.setStyleSheet(
            f"""
            QLabel#cameraStatusBadge {{
                background-color: {bg};
                color: {fg};
                border: 1px solid {border};
                border-radius: 14px;
                padding: 6px 14px;
                font-size: 12px;
                font-weight: 600;
            }}
            """
        )
