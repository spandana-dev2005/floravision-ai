"""FloraVision AI - Main Application Window.

Assembles the top branding header, central camera workspace,
right-side interactive feature exploration guide, and bottom status bar.
Manages CameraManager lifecycle and coordinates UI video streaming.
"""

from typing import Optional, Any
from PySide6.QtCore import Qt
from PySide6.QtGui import QImage, QCloseEvent
from PySide6.QtWidgets import (
    QMainWindow,
    QWidget,
    QVBoxLayout,
    QHBoxLayout,
    QFrame,
    QLabel,
)

from config.settings import (
    APP_NAME,
    APP_TAGLINE,
    APP_VERSION,
    WINDOW_DEFAULT_WIDTH,
    WINDOW_DEFAULT_HEIGHT,
    WINDOW_MIN_WIDTH,
    WINDOW_MIN_HEIGHT,
    FeatureItem,
)
from src.ui.theme import get_application_stylesheet
from src.ui.header_widget import HeaderWidget
from src.ui.preview_widget import PreviewWidget
from src.ui.guide_widget import GuideWidget
from src.camera.camera_manager import CameraManager


class MainWindow(QMainWindow):
    """Main window for the FloraVision AI desktop application."""

    def __init__(self) -> None:
        super().__init__()
        self.camera_manager = CameraManager(parent=self)
        self._init_window()
        self._build_ui()
        self._connect_signals()

    def _init_window(self) -> None:
        self.setWindowTitle(f"{APP_NAME} — {APP_TAGLINE}")
        self.resize(WINDOW_DEFAULT_WIDTH, WINDOW_DEFAULT_HEIGHT)
        self.setMinimumSize(WINDOW_MIN_WIDTH, WINDOW_MIN_HEIGHT)
        self.setStyleSheet(get_application_stylesheet())

    def _build_ui(self) -> None:
        root_widget = QWidget(self)
        self.setCentralWidget(root_widget)

        root_layout = QVBoxLayout(root_widget)
        root_layout.setContentsMargins(0, 0, 0, 0)
        root_layout.setSpacing(0)

        # 1. Top Header
        self.header = HeaderWidget(root_widget)
        root_layout.addWidget(self.header)

        # 2. Main Content Area (Central Preview + Right Guide)
        content_container = QWidget(root_widget)
        content_layout = QHBoxLayout(content_container)
        content_layout.setContentsMargins(20, 20, 20, 16)
        content_layout.setSpacing(18)

        # Center Workspace (Camera preview & telemetry)
        self.preview = PreviewWidget(content_container)
        content_layout.addWidget(self.preview, stretch=7)

        # Right-side Interactive Guide
        self.guide = GuideWidget(content_container)
        self.guide.setMinimumWidth(340)
        self.guide.setMaximumWidth(420)
        content_layout.addWidget(self.guide, stretch=3)

        root_layout.addWidget(content_container, stretch=1)

        # 3. Bottom Status Area
        self.status_bar_frame = QFrame(root_widget)
        self.status_bar_frame.setObjectName("bottomStatusBar")
        status_layout = QHBoxLayout(self.status_bar_frame)
        status_layout.setContentsMargins(24, 10, 24, 10)
        status_layout.setSpacing(20)

        self.status_app_lbl = QLabel(
            f"{APP_NAME} v{APP_VERSION} • Interface Initialized • Standby",
            self.status_bar_frame,
        )
        self.status_app_lbl.setObjectName("statusAppInfo")
        status_layout.addWidget(self.status_app_lbl)

        status_layout.addStretch()

        self.status_hint_lbl = QLabel(
            "💡 Hint: Select any feature card on the right to preview gestures and instructions.",
            self.status_bar_frame,
        )
        self.status_hint_lbl.setObjectName("statusHintInfo")
        status_layout.addWidget(self.status_hint_lbl)

        root_layout.addWidget(self.status_bar_frame)

    def _connect_signals(self) -> None:
        """Connect UI signals and camera events."""
        # Header controls
        self.header.start_camera_requested.connect(self._handle_start_camera)
        self.header.stop_camera_requested.connect(self._handle_stop_camera)

        # Camera manager signals
        self.camera_manager.frame_ready.connect(self._handle_frame_ready)
        self.camera_manager.camera_started.connect(self._handle_camera_started)
        self.camera_manager.camera_stopped.connect(self._handle_camera_stopped)
        self.camera_manager.camera_error.connect(self._handle_camera_error)
        self.camera_manager.hands_detected.connect(self._handle_hands_detected)
        self.camera_manager.fingers_counted.connect(self._handle_fingers_counted)
        self.camera_manager.gesture_recognized.connect(self._handle_gesture_recognized)

        # Feature guide selection
        self.guide.feature_selected.connect(self._handle_feature_selected)

        # Air Canvas palette toolbar
        self.preview.canvas_color_changed.connect(self.camera_manager.canvas_set_color)
        self.preview.canvas_clear_requested.connect(self.camera_manager.canvas_clear)

    def _handle_start_camera(self) -> None:
        """Handle Start Camera request by launching background capture worker."""
        self.header.set_camera_status("● Connecting camera...", state="warning")
        self.header.start_btn.setEnabled(False)
        self.header.stop_btn.setEnabled(True)

        self.preview.show_honest_camera_notice(
            "Connecting to camera device... Checking frame stream.",
            is_warning=False,
        )
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Initializing Camera Feed...")

        # Initiate camera thread
        success = self.camera_manager.start()
        if not success:
            self._handle_camera_error(
                "Unable to start camera. GUI framework or camera module unavailable."
            )

    def _handle_camera_started(self) -> None:
        """Camera hardware successfully opened and producing frames."""
        self.header.set_camera_status("● Camera active (Live)", state="active")
        self.preview.hide_notice()
        self.preview.update_active_feature("Hand Tracking", is_active=True)
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Camera Stream Active (MediaPipe Tracking)")

    def _handle_frame_ready(self, q_img: QImage) -> None:
        """Deliver live camera frame to preview widget for aspect-ratio preserved display."""
        self.preview.set_frame(q_img)
        # Ensure status reflects active once frames are received
        if "Live" not in self.header.status_badge.text():
            self.header.set_camera_status("● Camera active (Live)", state="active")

    def _handle_hands_detected(self, count: int) -> None:
        """Update detection telemetry card with actual hand detection count."""
        self.preview.update_hand_count(count)

    def _handle_fingers_counted(self, result: Any) -> None:
        """Update finger count telemetry card with real-time detection results."""
        self.preview.update_finger_count(result)

    def _handle_gesture_recognized(self, result: Any) -> None:
        """Update gesture telemetry card with real-time recognition results."""
        self.preview.update_gesture(result)

    def _handle_stop_camera(self) -> None:
        """Handle Stop Camera button request."""
        self.header.set_camera_status("● Stopping camera...", state="warning")
        self.header.stop_btn.setEnabled(False)
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Releasing Camera Resources...")
        self.camera_manager.stop()

    def _handle_camera_stopped(self) -> None:
        """Reset UI state after camera worker has stopped and released hardware."""
        self.header.set_camera_status("● Camera not started", state="idle")
        self.header.start_btn.setEnabled(True)
        self.header.stop_btn.setEnabled(False)
        self.preview.clear_frame()
        self.preview.update_active_feature("Hand Tracking", is_active=False)
        self.preview.update_finger_count("— (Inactive)")
        self.preview.update_gesture("No gesture detected")
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Interface Initialized • Standby")

    def _handle_camera_error(self, error_message: str) -> None:
        """Display honest error notification when camera hardware cannot be accessed."""
        self.header.set_camera_status("● Camera unavailable", state="error")
        self.header.start_btn.setEnabled(True)
        self.header.stop_btn.setEnabled(False)
        self.preview.show_camera_error(error_message)
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Camera Error")

    def _handle_feature_selected(self, feature: FeatureItem) -> None:
        """Handle selection of a feature card from the interactive guide."""
        is_active = (not feature.coming_soon) and self.camera_manager.is_running
        self.preview.update_active_feature(feature.name, is_active=is_active)
        self.status_hint_lbl.setText(f"💡 {feature.name}: {feature.short_instruction}")

    def closeEvent(self, event: QCloseEvent) -> None:
        """Ensure camera capture thread is stopped and released when application closes."""
        if self.camera_manager.is_running:
            self.camera_manager.stop()
        event.accept()
