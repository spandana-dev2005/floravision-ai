"""FloraVision AI - Header Component.

Renders original botanical SVG logo, branding title/tagline, camera device and
resolution selectors, live status badge, and Start/Stop camera controls.
"""

from __future__ import annotations

import os
from typing import Tuple

from PySide6.QtCore import Qt, Signal
from PySide6.QtGui import QPixmap
from PySide6.QtSvgWidgets import QSvgWidget
from PySide6.QtWidgets import (
    QComboBox,
    QFrame,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QVBoxLayout,
    QWidget,
)

from config.settings import (
    APP_NAME,
    APP_TAGLINE,
    CAMERA_RESOLUTION_OPTIONS,
    LOGO_SVG_REL_PATH,
    THEME_COLORS,
)
from src.core.logging_config import resource_path


class HeaderWidget(QFrame):
    """Top navigation, branding, camera selector, and lifecycle controls."""

    start_camera_requested = Signal()
    stop_camera_requested = Signal()
    camera_config_changed = Signal(int, int, int)  # (camera_index, width, height)

    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setObjectName("headerContainer")
        self._init_ui()

    def _init_ui(self) -> None:
        layout = QHBoxLayout(self)
        layout.setContentsMargins(20, 12, 20, 12)
        layout.setSpacing(14)

        # Left branding block
        brand_layout = QHBoxLayout()
        brand_layout.setSpacing(12)

        logo_path = resource_path(*LOGO_SVG_REL_PATH)
        if os.path.exists(logo_path):
            logo_widget: QWidget = QSvgWidget(logo_path, self)
            logo_widget.setFixedSize(42, 42)
        else:
            fallback = QLabel("FV", self)
            fallback.setAlignment(Qt.AlignmentFlag.AlignCenter)
            fallback.setFixedSize(42, 42)
            fallback.setStyleSheet(
                f"background-color: {THEME_COLORS['accent_violet_subtle']};"
                f"color: {THEME_COLORS['accent_violet']}; font-weight: 800;"
                "border: 1.5px solid #DDD6FE; border-radius: 12px;"
            )
            logo_widget = fallback
        self.logo_badge = logo_widget
        brand_layout.addWidget(self.logo_badge)

        title_box = QVBoxLayout()
        title_box.setSpacing(1)
        self.title_label = QLabel(APP_NAME, self)
        self.title_label.setObjectName("appTitle")
        self.tagline_label = QLabel(APP_TAGLINE, self)
        self.tagline_label.setObjectName("appTagline")
        title_box.addWidget(self.title_label)
        title_box.addWidget(self.tagline_label)
        brand_layout.addLayout(title_box)

        layout.addLayout(brand_layout)
        layout.addStretch(1)

        # Camera device & resolution selectors
        self.camera_combo = QComboBox(self)
        self.camera_combo.setObjectName("cameraSelector")
        self.camera_combo.setAccessibleName("Camera device selector")
        self.camera_combo.setToolTip("Select webcam device (Auto probes index 0, 1, 2)")
        self.camera_combo.addItem("Auto Camera (0→2)", -1)
        self.camera_combo.addItem("Camera 0", 0)
        self.camera_combo.addItem("Camera 1", 1)
        self.camera_combo.addItem("Camera 2", 2)
        self.camera_combo.currentIndexChanged.connect(self._emit_camera_config)
        layout.addWidget(self.camera_combo)

        self.resolution_combo = QComboBox(self)
        self.resolution_combo.setObjectName("resolutionSelector")
        self.resolution_combo.setAccessibleName("Camera resolution selector")
        self.resolution_combo.setToolTip("Capture resolution (takes effect on next Start Camera)")
        for label, w, h in CAMERA_RESOLUTION_OPTIONS:
            self.resolution_combo.addItem(label, (w, h))
        self.resolution_combo.currentIndexChanged.connect(self._emit_camera_config)
        layout.addWidget(self.resolution_combo)

        # Live camera status pill
        self.status_badge = QLabel("● Camera not started", self)
        self.status_badge.setObjectName("cameraStatusBadge")
        self.set_camera_status("● Camera not started", state="idle")
        layout.addWidget(self.status_badge)

        # Primary controls
        self.start_btn = QPushButton("▶ Start Camera", self)
        self.start_btn.setObjectName("startCameraBtn")
        self.start_btn.setProperty("class", "primaryBtn")
        self.start_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.start_btn.setToolTip("Start webcam capture and active vision pipeline")
        self.start_btn.clicked.connect(self.start_camera_requested.emit)
        layout.addWidget(self.start_btn)

        self.stop_btn = QPushButton("⏹ Stop Camera", self)
        self.stop_btn.setObjectName("stopCameraBtn")
        self.stop_btn.setProperty("class", "secondaryBtn")
        self.stop_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.stop_btn.setToolTip("Stop webcam capture, release camera, and disarm Virtual Mouse")
        self.stop_btn.setEnabled(False)
        self.stop_btn.clicked.connect(self.stop_camera_requested.emit)
        layout.addWidget(self.stop_btn)

    def selected_camera_config(self) -> Tuple[int, int, int]:
        cam_idx = int(self.camera_combo.currentData())
        w, h = self.resolution_combo.currentData()
        return cam_idx, int(w), int(h)

    def _emit_camera_config(self) -> None:
        cam_idx, w, h = self.selected_camera_config()
        self.camera_config_changed.emit(cam_idx, w, h)

    def set_camera_selectors_enabled(self, enabled: bool) -> None:
        self.camera_combo.setEnabled(enabled)
        self.resolution_combo.setEnabled(enabled)

    def set_camera_status(self, text: str, state: str = "idle") -> None:
        """Update the camera status badge text and visual appearance."""
        c = THEME_COLORS
        color_map = {
            "idle": (c["bg_surface_alt"], c["text_secondary"], c["border_light"]),
            "warning": ("#FEF3C7", "#B45309", "#FCD34D"),
            "active": ("#DCFCE7", "#15803D", "#86EFAC"),
            "notice": (c["accent_blue_subtle"], c["accent_blue_hover"], "#BFDBFE"),
            "error": ("#FEE2E2", "#B91C1C", "#FCA5A5"),
        }
        bg, fg, border = color_map.get(state, color_map["idle"])
        self.status_badge.setText(text)
        self.status_badge.setStyleSheet(
            f"QLabel#cameraStatusBadge {{"
            f"  background-color: {bg}; color: {fg};"
            f"  border: 1px solid {border}; border-radius: 13px;"
            f"  padding: 5px 12px; font-size: 11.5px; font-weight: 600;"
            f"}}"
        )
