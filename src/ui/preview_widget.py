"""FloraVision AI - Center Camera Workspace Component.

Renders the central camera preview viewport, inactive placeholder card,
and live detection telemetry metrics (hands, finger count, active pipeline).
Supports proportional aspect ratio frame rendering and honest status alerts.
"""

from typing import Optional, Any, List
from PySide6.QtCore import Qt, Signal
from PySide6.QtGui import QImage, QPixmap, QResizeEvent
from PySide6.QtWidgets import (
    QFrame,
    QVBoxLayout,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QWidget,
    QSizePolicy,
)

from config.settings import THEME_COLORS
from src.features.air_canvas import PALETTE, ERASER_INDEX


class PreviewWidget(QFrame):
    """Central workspace displaying the camera viewport and telemetry strip."""

    # Air Canvas toolbar signals — consumed by MainWindow
    canvas_color_changed   = Signal(int)    # emits the PALETTE index selected
    canvas_clear_requested = Signal()       # emits when Clear button is clicked

    def __init__(self, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.setProperty("class", "previewCard")
        self._current_pixmap: Optional[QPixmap] = None
        self._canvas_btns: List[QPushButton] = []   # color swatch buttons
        self._active_canvas_idx: int = 0
        self._init_ui()

    def _init_ui(self) -> None:
        main_layout = QVBoxLayout(self)
        main_layout.setContentsMargins(20, 20, 20, 16)
        main_layout.setSpacing(16)

        # Central Viewport Frame (Holds video or placeholder)
        self.viewport_frame = QFrame(self)
        self.viewport_frame.setStyleSheet(
            f"""
            QFrame {{
                background-color: {THEME_COLORS['bg_surface_alt']};
                border: 2px dashed {THEME_COLORS['border_light']};
                border-radius: 14px;
            }}
            """
        )
        self.viewport_layout = QVBoxLayout(self.viewport_frame)
        self.viewport_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.viewport_layout.setContentsMargins(8, 8, 8, 8)
        self.viewport_layout.setSpacing(12)

        # Video Display Label (Hidden until frames arrive)
        self.video_label = QLabel(self.viewport_frame)
        self.video_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.video_label.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        self.video_label.setVisible(False)
        self.viewport_layout.addWidget(self.video_label)

        # Placeholder Icon
        self.placeholder_icon = QLabel("📷", self.viewport_frame)
        self.placeholder_icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.placeholder_icon.setStyleSheet(
            f"""
            QLabel {{
                background-color: {THEME_COLORS['bg_surface']};
                border: 1px solid {THEME_COLORS['border_light']};
                border-radius: 36px;
                font-size: 38px;
                padding: 16px;
            }}
            """
        )
        self.placeholder_icon.setFixedSize(76, 76)
        self.viewport_layout.addWidget(self.placeholder_icon, alignment=Qt.AlignmentFlag.AlignCenter)

        # Placeholder Title
        self.placeholder_title = QLabel("Camera Feed Inactive", self.viewport_frame)
        self.placeholder_title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.placeholder_title.setStyleSheet(
            f"""
            QLabel {{
                font-size: 18px;
                font-weight: 700;
                color: {THEME_COLORS['text_primary']};
            }}
            """
        )
        self.viewport_layout.addWidget(self.placeholder_title)

        # Placeholder Description
        self.placeholder_desc = QLabel(
            "Live camera stream and real-time vision overlays will render inside this central view.\n"
            "Computer vision pipelines are in standby mode.",
            self.viewport_frame,
        )
        self.placeholder_desc.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.placeholder_desc.setStyleSheet(
            f"""
            QLabel {{
                font-size: 13px;
                color: {THEME_COLORS['text_secondary']};
                line-height: 1.5;
            }}
            """
        )
        self.viewport_layout.addWidget(self.placeholder_desc)

        # Notice Banner (for connection status, errors, or guidance)
        self.notice_banner = QLabel(self.viewport_frame)
        self.notice_banner.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.notice_banner.setWordWrap(True)
        self.notice_banner.setVisible(False)
        self.viewport_layout.addWidget(self.notice_banner)

        main_layout.addWidget(self.viewport_frame, stretch=1)

        # Bottom Detection Telemetry Strip (Metric Cards)
        telemetry_layout = QHBoxLayout()
        telemetry_layout.setSpacing(12)

        # Metric 1: Detected Hands
        self.hands_card = self._create_metric_card("DETECTED HANDS", "0 (Standby)")
        self.hands_value = self.hands_card.findChild(QLabel, "metricValue")
        telemetry_layout.addWidget(self.hands_card)

        # Metric 2: Finger Count
        self.fingers_card = self._create_metric_card("FINGER COUNT", "— (Inactive)")
        self.fingers_value = self.fingers_card.findChild(QLabel, "metricValue")
        telemetry_layout.addWidget(self.fingers_card)

        # Metric 3: Active Feature
        self.feature_card = self._create_metric_card("ACTIVE PIPELINE", "Standby • Guide Mode")
        self.feature_value = self.feature_card.findChild(QLabel, "metricValue")
        telemetry_layout.addWidget(self.feature_card)

        # Metric 4: Gesture Recognition
        self.gesture_card = self._create_metric_card("GESTURE", "No gesture detected")
        self.gesture_value = self.gesture_card.findChild(QLabel, "metricValue")
        telemetry_layout.addWidget(self.gesture_card)

        main_layout.addLayout(telemetry_layout)

        # Air Canvas Toolbar (color palette + eraser + clear)
        self._canvas_toolbar = self._build_canvas_toolbar()
        main_layout.addWidget(self._canvas_toolbar)

    def _create_metric_card(self, title: str, default_value: str) -> QFrame:
        """Helper to create a modern styled telemetry card."""
        card = QFrame(self)
        card.setProperty("class", "metricCard")
        layout = QVBoxLayout(card)
        layout.setContentsMargins(14, 10, 14, 10)
        layout.setSpacing(4)

        title_lbl = QLabel(title, card)
        title_lbl.setProperty("class", "metricLabel")
        layout.addWidget(title_lbl)

        val_lbl = QLabel(default_value, card)
        val_lbl.setObjectName("metricValue")
        val_lbl.setProperty("class", "metricValue")
        layout.addWidget(val_lbl)

        return card

    def _build_canvas_toolbar(self) -> QFrame:
        """Build the compact Air Canvas color palette toolbar."""
        toolbar = QFrame(self)
        toolbar.setStyleSheet(
            f"""
            QFrame {{
                background-color: {THEME_COLORS['bg_surface_alt']};
                border: 1px solid {THEME_COLORS['border_light']};
                border-radius: 10px;
                padding: 2px 6px;
            }}
            """
        )
        row = QHBoxLayout(toolbar)
        row.setContentsMargins(10, 6, 10, 6)
        row.setSpacing(6)

        # Label
        lbl = QLabel("🎨 Air Canvas:", toolbar)
        lbl.setStyleSheet(
            f"color: {THEME_COLORS['text_secondary']}; font-size: 12px; font-weight: 600;"
        )
        row.addWidget(lbl)

        # Color swatches + Eraser button
        CSS_SWATCH = (
            "QPushButton {{ "
            "background-color: {bg}; "
            "border: 2px solid {border}; "
            "border-radius: 12px; "
            "min-width: 24px; max-width: 24px; "
            "min-height: 24px; max-height: 24px; "
            "font-size: 11px; "
            "}}"
            "QPushButton:hover {{ border: 2px solid {THEME_COLORS_accent}; }}"
        )

        accent_v = THEME_COLORS["accent_violet"]

        for idx, (name, bgr) in enumerate(PALETTE):
            if idx == ERASER_INDEX:
                # Eraser button — use rubber icon
                btn = QPushButton("⌫", toolbar)
                btn.setToolTip("Eraser")
                btn.setStyleSheet(
                    f"""
                    QPushButton {{
                        background-color: {THEME_COLORS['bg_surface']};
                        border: 2px solid {THEME_COLORS['border_light']};
                        border-radius: 12px;
                        min-width: 28px; max-width: 28px;
                        min-height: 24px; max-height: 24px;
                        font-size: 13px;
                        color: {THEME_COLORS['text_secondary']};
                    }}
                    QPushButton:hover {{ border-color: {accent_v}; }}
                    """
                )
            else:
                # Convert BGR → CSS hex RGB
                b, g, r = bgr
                hex_color = f"#{r:02x}{g:02x}{b:02x}"
                btn = QPushButton("", toolbar)
                btn.setToolTip(name)
                btn.setStyleSheet(
                    f"""
                    QPushButton {{
                        background-color: {hex_color};
                        border: 2px solid transparent;
                        border-radius: 12px;
                        min-width: 24px; max-width: 24px;
                        min-height: 24px; max-height: 24px;
                    }}
                    QPushButton:hover {{ border-color: {accent_v}; }}
                    """
                )

            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.setObjectName(f"canvasColorBtn_{idx}")
            # Capture idx in closure
            btn.clicked.connect(lambda checked=False, i=idx: self._on_canvas_color_clicked(i))
            row.addWidget(btn)
            self._canvas_btns.append(btn)

        row.addStretch()

        # Clear button
        clear_btn = QPushButton("🗑 Clear", toolbar)
        clear_btn.setObjectName("canvasClearBtn")
        clear_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        clear_btn.setToolTip("Clear air canvas")
        clear_btn.setStyleSheet(
            f"""
            QPushButton {{
                background-color: transparent;
                border: 1px solid {THEME_COLORS['border_light']};
                border-radius: 8px;
                padding: 3px 10px;
                font-size: 12px;
                color: {THEME_COLORS['text_secondary']};
            }}
            QPushButton:hover {{
                background-color: #FEE2E2;
                border-color: #FCA5A5;
                color: #B91C1C;
            }}
            """
        )
        clear_btn.clicked.connect(self._on_canvas_clear_clicked)
        row.addWidget(clear_btn)

        # Mark first color as active
        self._update_active_swatch(0)
        return toolbar

    def _on_canvas_color_clicked(self, idx: int) -> None:
        """Handle color/eraser swatch click."""
        self._active_canvas_idx = idx
        self._update_active_swatch(idx)
        self.canvas_color_changed.emit(idx)

    def _on_canvas_clear_clicked(self) -> None:
        """Handle clear canvas button click."""
        self.canvas_clear_requested.emit()

    def _update_active_swatch(self, active_idx: int) -> None:
        """Highlight the active color swatch with a violet border."""
        accent_v = THEME_COLORS["accent_violet"]
        for i, btn in enumerate(self._canvas_btns):
            if i == active_idx:
                # Add a thick violet ring to indicate active selection
                current_ss = btn.styleSheet()
                if "border: 3px solid" not in current_ss:
                    btn.setStyleSheet(
                        current_ss.replace(
                            "border: 2px solid transparent;",
                            f"border: 3px solid {accent_v};",
                        ).replace(
                            "border: 2px solid {THEME_COLORS['border_light']};",
                            f"border: 3px solid {accent_v};",
                        )
                    )
                # Force rebuild using stored original style
                btn.setStyleSheet(btn.styleSheet().replace("border: 2px", f"border: 3px solid {accent_v}; /*active border: 2px").replace("transparent;", "transparent; */"))
            # Re-render
            btn.update()

    def set_frame(self, image: QImage) -> None:
        """Render incoming QImage video frame with proportional aspect ratio scaling."""
        if image.isNull():
            return

        self._current_pixmap = QPixmap.fromImage(image)

        # Hide inactive placeholders when video stream is active
        if self.placeholder_icon.isVisible():
            self.placeholder_icon.setVisible(False)
            self.placeholder_title.setVisible(False)
            self.placeholder_desc.setVisible(False)
            self.notice_banner.setVisible(False)
            self.video_label.setVisible(True)

        self._render_current_frame()

    def _render_current_frame(self) -> None:
        """Scale and render the current pixmap preserving its aspect ratio."""
        if not self._current_pixmap or self._current_pixmap.isNull():
            return

        # Use viewport interior dimensions
        avail_w = max(1, self.viewport_frame.width() - 16)
        avail_h = max(1, self.viewport_frame.height() - 16)

        scaled = self._current_pixmap.scaled(
            avail_w,
            avail_h,
            Qt.AspectRatioMode.KeepAspectRatio,
            Qt.TransformationMode.SmoothTransformation,
        )
        self.video_label.setPixmap(scaled)

    def clear_frame(self) -> None:
        """Reset the viewport to inactive placeholder state."""
        self._current_pixmap = None
        self.video_label.clear()
        self.video_label.setVisible(False)

        self.placeholder_icon.setVisible(True)
        self.placeholder_title.setVisible(True)
        self.placeholder_desc.setVisible(True)
        self.notice_banner.setVisible(False)

        # Reset telemetry metrics to standby
        if self.hands_value:
            self.hands_value.setText("0 (Standby)")
        if self.fingers_value:
            self.fingers_value.setText("— (Inactive)")

    def update_hand_count(self, count: int) -> None:
        """Update the DETECTED HANDS telemetry card with honest inference results."""
        if self.hands_value:
            if count == 0:
                self.hands_value.setText("0 (No hands)")
            elif count == 1:
                self.hands_value.setText("1 (Single hand)")
            elif count == 2:
                self.hands_value.setText("2 (Both hands)")
            else:
                self.hands_value.setText(f"{count} Detected")

    def update_finger_count(self, result: Any) -> None:
        """Update FINGER COUNT telemetry card with actual inference results."""
        if self.fingers_value:
            if hasattr(result, "display_text"):
                self.fingers_value.setText(result.display_text)
            elif isinstance(result, str):
                self.fingers_value.setText(result)
            elif isinstance(result, int):
                self.fingers_value.setText(f"Total: {result}")
            else:
                self.fingers_value.setText("— (Inactive)")

    def update_gesture(self, result: Any) -> None:
        """Update GESTURE telemetry card with real-time gesture recognition results."""
        if self.gesture_value:
            if hasattr(result, "display_text"):
                self.gesture_value.setText(result.display_text)
            elif isinstance(result, str):
                self.gesture_value.setText(result)
            else:
                self.gesture_value.setText("No gesture detected")

    def show_honest_camera_notice(self, message: str, is_warning: bool = False) -> None:
        """Display an honest status banner regarding camera status or instructions."""
        bg = "#EFF6FF" if not is_warning else "#FEF3C7"
        fg = THEME_COLORS["accent_blue"] if not is_warning else "#B45309"
        border = "#BFDBFE" if not is_warning else "#FCD34D"

        self.notice_banner.setText(f"ℹ️ {message}")
        self.notice_banner.setStyleSheet(
            f"""
            QLabel {{
                background-color: {bg};
                color: {fg};
                border: 1px solid {border};
                border-radius: 10px;
                padding: 10px 16px;
                font-size: 12px;
                font-weight: 500;
            }}
            """
        )
        self.notice_banner.setVisible(True)

    def show_camera_error(self, message: str) -> None:
        """Display a distinct error banner when camera initialization fails."""
        self.clear_frame()
        self.notice_banner.setText(f"⚠️ {message}")
        self.notice_banner.setStyleSheet(
            """
            QLabel {
                background-color: #FEE2E2;
                color: #B91C1C;
                border: 1px solid #FCA5A5;
                border-radius: 10px;
                padding: 10px 16px;
                font-size: 12px;
                font-weight: 500;
            }
            """
        )
        self.notice_banner.setVisible(True)

    def hide_notice(self) -> None:
        """Hide the camera notice banner."""
        self.notice_banner.setVisible(False)

    def update_active_feature(self, feature_name: str, is_active: bool = False) -> None:
        """Update active feature display in the telemetry strip."""
        if self.feature_value:
            suffix = "(Active)" if is_active else "(Coming Soon)"
            self.feature_value.setText(f"{feature_name} {suffix}")

    def resizeEvent(self, event: QResizeEvent) -> None:
        """Ensure video frame is rescaled proportionally on window resize."""
        super().resizeEvent(event)
        if self._current_pixmap and not self._current_pixmap.isNull():
            self._render_current_frame()
