"""FloraVision AI - Main Application Window.

Assembles the header, central workspace, interactive feature mode guide, and
bottom status bar. Connects UI controls to CameraManager, FeatureController,
AirCanvas PNG export dialogs, Escape emergency stop, F11 fullscreen preview,
and the Windows global Virtual Mouse stop hotkey (Ctrl+Shift+F12).
"""

from __future__ import annotations

import os
from datetime import datetime
from typing import Any, Optional

from PySide6.QtCore import Qt, Signal
from PySide6.QtGui import QCloseEvent, QIcon, QImage, QKeySequence, QShortcut
from PySide6.QtWidgets import (
    QFileDialog,
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QMessageBox,
    QVBoxLayout,
    QWidget,
)

from config.settings import (
    APP_ICON_REL_PATH,
    APP_NAME,
    APP_TAGLINE,
    APP_VERSION,
    WINDOW_DEFAULT_HEIGHT,
    WINDOW_DEFAULT_WIDTH,
    WINDOW_MIN_HEIGHT,
    WINDOW_MIN_WIDTH,
    FeatureItem,
)
from src.camera.camera_manager import CameraManager
from src.core.feature_controller import FeatureMode, MODE_CAPABILITIES
from src.core.logging_config import get_logger, resource_path
from src.features.virtual_mouse import GlobalEmergencyHotkeyWatcher, MouseBackend, MouseModeState
from src.ui.guide_widget import GuideWidget
from src.ui.header_widget import HeaderWidget
from src.ui.preview_widget import PreviewWidget
from src.ui.theme import get_application_stylesheet

_logger = get_logger("main_window")


class MainWindow(QMainWindow):
    """Main desktop window for FloraVision AI."""

    _global_emergency_stop = Signal()

    def __init__(
        self,
        mouse_backend: Optional[MouseBackend] = None,
        enable_global_hotkey: bool = True,
    ) -> None:
        super().__init__()
        self.camera_manager = CameraManager(mouse_backend=mouse_backend, parent=self)
        self._is_preview_fullscreen = False
        self._hotkey_watcher: Optional[GlobalEmergencyHotkeyWatcher] = None

        self._init_window()
        self._build_ui()
        self._connect_signals()
        self._setup_shortcuts()

        # Apply initial active mode to UI controls
        initial_caps = MODE_CAPABILITIES[self.camera_manager.feature_controller.get_mode()]
        self.preview.set_feature_mode(
            initial_caps.mode, initial_caps.display_name, initial_caps.short_hint, is_camera_running=False
        )

        # Windows global emergency stop hotkey (Ctrl+Shift+F12)
        if enable_global_hotkey:
            self._global_emergency_stop.connect(self._handle_emergency_stop)
            watcher = GlobalEmergencyHotkeyWatcher(
                callback=lambda: self._global_emergency_stop.emit()
            )
            if watcher.start():
                self._hotkey_watcher = watcher

    def _init_window(self) -> None:
        self.setWindowTitle(f"{APP_NAME} — {APP_TAGLINE}")
        self.resize(WINDOW_DEFAULT_WIDTH, WINDOW_DEFAULT_HEIGHT)
        self.setMinimumSize(WINDOW_MIN_WIDTH, WINDOW_MIN_HEIGHT)
        self.setStyleSheet(get_application_stylesheet())

        icon_path = resource_path(*APP_ICON_REL_PATH)
        if os.path.exists(icon_path):
            self.setWindowIcon(QIcon(icon_path))

    def _build_ui(self) -> None:
        root_widget = QWidget(self)
        self.setCentralWidget(root_widget)

        root_layout = QVBoxLayout(root_widget)
        root_layout.setContentsMargins(0, 0, 0, 0)
        root_layout.setSpacing(0)

        self.header = HeaderWidget(root_widget)
        root_layout.addWidget(self.header)

        content_container = QWidget(root_widget)
        content_layout = QHBoxLayout(content_container)
        content_layout.setContentsMargins(16, 14, 16, 12)
        content_layout.setSpacing(14)

        self.preview = PreviewWidget(content_container)
        content_layout.addWidget(self.preview, stretch=7)

        self.guide = GuideWidget(content_container)
        self.guide.setMinimumWidth(300)
        self.guide.setMaximumWidth(390)
        content_layout.addWidget(self.guide, stretch=3)

        root_layout.addWidget(content_container, stretch=1)

        self.status_bar_frame = QFrame(root_widget)
        self.status_bar_frame.setObjectName("bottomStatusBar")
        status_layout = QHBoxLayout(self.status_bar_frame)
        status_layout.setContentsMargins(20, 8, 20, 8)
        status_layout.setSpacing(16)

        self.status_app_lbl = QLabel(
            f"{APP_NAME} v{APP_VERSION} • Ready • Local Offline Mode",
            self.status_bar_frame,
        )
        self.status_app_lbl.setObjectName("statusAppInfo")
        status_layout.addWidget(self.status_app_lbl)

        status_layout.addStretch()

        self.status_hint_lbl = QLabel(
            "Esc: Emergency Stop Virtual Mouse / Exit Fullscreen • Ctrl+Shift+F12: Global Mouse Stop • F11: Fullscreen",
            self.status_bar_frame,
        )
        self.status_hint_lbl.setObjectName("statusHintInfo")
        status_layout.addWidget(self.status_hint_lbl)

        root_layout.addWidget(self.status_bar_frame)

    def _connect_signals(self) -> None:
        # Header controls
        self.header.start_camera_requested.connect(self._handle_start_camera)
        self.header.stop_camera_requested.connect(self._handle_stop_camera)
        self.header.camera_config_changed.connect(self.camera_manager.set_camera_config)

        # Camera manager signals
        self.camera_manager.frame_ready.connect(self._handle_frame_ready)
        self.camera_manager.camera_started.connect(self._handle_camera_started)
        self.camera_manager.camera_stopped.connect(self._handle_camera_stopped)
        self.camera_manager.camera_error.connect(self._handle_camera_error)
        self.camera_manager.hands_detected.connect(self.preview.update_hand_count)
        self.camera_manager.fingers_counted.connect(self.preview.update_finger_count)
        self.camera_manager.gesture_recognized.connect(self.preview.update_gesture)
        self.camera_manager.faces_detected.connect(self.preview.update_face_count)
        self.camera_manager.mouse_status_updated.connect(self.preview.update_mouse_status)
        self.camera_manager.fps_updated.connect(self.preview.update_fps)
        self.camera_manager.feature_notice.connect(self._handle_feature_notice)

        # Frame consumption ack for bounded queue
        self.preview.frame_rendered.connect(self.camera_manager.acknowledge_frame)

        # Feature mode selection
        self.guide.feature_selected.connect(self._handle_feature_selected)

        # Air Canvas controls
        self.preview.canvas_color_changed.connect(self.camera_manager.canvas_set_color)
        self.preview.canvas_brush_changed.connect(self.camera_manager.canvas_set_brush_thickness)
        self.preview.canvas_clear_requested.connect(self.camera_manager.canvas_clear)
        self.preview.canvas_save_requested.connect(self._handle_save_canvas)

        # Flower Magic controls
        self.preview.magic_intensity_changed.connect(self.camera_manager.set_magic_intensity)
        self.preview.magic_clear_requested.connect(self.camera_manager.clear_particles)

        # Virtual Mouse controls
        self.preview.mouse_dry_run_toggled.connect(self.camera_manager.mouse_set_dry_run)
        self.preview.mouse_arm_requested.connect(self.camera_manager.mouse_request_arm)
        self.preview.mouse_disable_requested.connect(self._handle_emergency_stop)
        self.preview.mouse_sensitivity_changed.connect(self.camera_manager.mouse_set_sensitivity)

        # Fullscreen toggle
        self.preview.fullscreen_toggle_requested.connect(self._toggle_preview_fullscreen)

    def _setup_shortcuts(self) -> None:
        self._esc_shortcut = QShortcut(QKeySequence(Qt.Key.Key_Escape), self)
        self._esc_shortcut.activated.connect(self._handle_escape_key)

        self._f11_shortcut = QShortcut(QKeySequence(Qt.Key.Key_F11), self)
        self._f11_shortcut.activated.connect(self._toggle_preview_fullscreen)

    # ------------------------------------------------------------------
    # Handlers
    # ------------------------------------------------------------------

    def _handle_start_camera(self) -> None:
        cam_idx, w, h = self.header.selected_camera_config()
        self.camera_manager.set_camera_config(cam_idx, w, h)
        self.header.set_camera_status("● Connecting camera...", state="warning")
        self.header.start_btn.setEnabled(False)
        self.header.stop_btn.setEnabled(True)
        self.header.set_camera_selectors_enabled(False)

        self.preview.show_honest_camera_notice(
            "Connecting to camera device... Waiting for first frame.", is_warning=False
        )
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Initializing Camera Feed...")

        if not self.camera_manager.start():
            self._handle_camera_error("Unable to start camera worker thread.")

    def _handle_camera_started(self) -> None:
        self.header.set_camera_status("● Camera active (Live)", state="active")
        self.preview.hide_notice()
        caps = self.camera_manager.feature_controller.get_capabilities()
        self.preview.update_active_feature(caps.display_name, is_active=True)
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Live • Mode: {caps.display_name}")

    def _handle_frame_ready(self, q_img: QImage) -> None:
        self.preview.set_frame(q_img)
        if "Live" not in self.header.status_badge.text():
            self.header.set_camera_status("● Camera active (Live)", state="active")

    def _handle_stop_camera(self) -> None:
        self.header.set_camera_status("● Stopping camera...", state="warning")
        self.header.stop_btn.setEnabled(False)
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Releasing Camera Resources...")
        self.camera_manager.stop()

    def _handle_camera_stopped(self) -> None:
        self.header.set_camera_status("● Camera not started", state="idle")
        self.header.start_btn.setEnabled(True)
        self.header.stop_btn.setEnabled(False)
        self.header.set_camera_selectors_enabled(True)
        self.preview.clear_frame()
        caps = self.camera_manager.feature_controller.get_capabilities()
        self.preview.update_active_feature(caps.display_name, is_active=False)
        self.preview.update_mouse_status(self.camera_manager.virtual_mouse.get_status())
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Ready • Local Offline Mode")

    def _handle_camera_error(self, error_message: str) -> None:
        self.header.set_camera_status("● Camera unavailable", state="error")
        self.header.start_btn.setEnabled(True)
        self.header.stop_btn.setEnabled(False)
        self.header.set_camera_selectors_enabled(True)
        self.preview.show_camera_error(error_message)
        caps = self.camera_manager.feature_controller.get_capabilities()
        self.preview.update_active_feature(caps.display_name, is_active=False)
        self.preview.update_mouse_status(self.camera_manager.virtual_mouse.get_status())
        self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Camera Error")

    def _handle_feature_notice(self, message: str, is_warning: bool) -> None:
        self.status_hint_lbl.setText(f"{'⚠️' if is_warning else 'ℹ️'} {message}")
        if is_warning and not self.preview.video_label.isVisible():
            self.preview.show_honest_camera_notice(message, is_warning=True)

    def _handle_feature_selected(self, feature: FeatureItem) -> None:
        try:
            mode = self.camera_manager.set_feature_mode(feature.id)
        except ValueError as exc:
            _logger.warning("Unknown feature card selected: %s", exc)
            return

        caps = MODE_CAPABILITIES[mode]
        self.preview.set_feature_mode(
            mode, caps.display_name, caps.short_hint, is_camera_running=self.camera_manager.is_running
        )
        self.status_hint_lbl.setText(f"{feature.icon} {feature.name}: {feature.short_instruction}")
        if self.camera_manager.is_running:
            self.status_app_lbl.setText(f"{APP_NAME} v{APP_VERSION} • Live • Mode: {caps.display_name}")

    def _handle_save_canvas(self, include_camera: bool) -> None:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        suffix = "snapshot" if include_camera else "drawing"
        default_name = f"floravision_{suffix}_{timestamp}.png"
        file_path, _ = QFileDialog.getSaveFileName(
            self,
            "Save Air Canvas PNG",
            default_name,
            "PNG Images (*.png)",
        )
        if not file_path:
            return
        if not file_path.lower().endswith(".png"):
            file_path += ".png"
        try:
            self.camera_manager.export_canvas_png(file_path, include_camera=include_camera)
            self.status_hint_lbl.setText(f"Saved PNG to {file_path}")
        except Exception as exc:
            _logger.error("PNG export failed: %s", exc)
            QMessageBox.warning(self, "Save Failed", f"Could not save PNG:\n{exc}")

    def _handle_emergency_stop(self) -> None:
        self.camera_manager.mouse_emergency_stop()
        self.status_hint_lbl.setText("🛡️ Virtual Mouse emergency stopped & disarmed.")

    def _handle_escape_key(self) -> None:
        # Priority 1: Emergency stop Virtual Mouse if active/arming/previewing
        if self.camera_manager.virtual_mouse.state != MouseModeState.DISARMED:
            self._handle_emergency_stop()
            return
        # Priority 2: Exit preview fullscreen mode
        if self._is_preview_fullscreen:
            self._toggle_preview_fullscreen()

    def _toggle_preview_fullscreen(self) -> None:
        self._is_preview_fullscreen = not self._is_preview_fullscreen
        self.guide.setVisible(not self._is_preview_fullscreen)
        self.header.setVisible(not self._is_preview_fullscreen)
        self.status_bar_frame.setVisible(not self._is_preview_fullscreen)
        if self._is_preview_fullscreen:
            self.preview.fullscreen_btn.setText("✕ Exit Fullscreen")
            self.showFullScreen()
        else:
            self.preview.fullscreen_btn.setText("⛶ Fullscreen")
            self.showNormal()

    def closeEvent(self, event: QCloseEvent) -> None:
        """Stop global hotkey watcher, disarm mouse, and release webcam cleanly."""
        if self._hotkey_watcher is not None:
            self._hotkey_watcher.stop()
            self._hotkey_watcher = None
        if self.camera_manager.virtual_mouse.state != MouseModeState.DISARMED:
            self.camera_manager.mouse_emergency_stop()
        else:
            self.camera_manager.mouse_disarm("Disarmed (closed)")
        if self.camera_manager.is_running:
            self.camera_manager.stop()
        event.accept()
