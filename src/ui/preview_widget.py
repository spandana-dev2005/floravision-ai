"""FloraVision AI - Center Camera Workspace Component.

Renders the central camera preview viewport, original SVG placeholder,
context-sensitive mode controls (Air Canvas, Virtual Mouse, Flower Magic),
and live telemetry cards (Hands, Fingers/Faces, Gesture/Mouse, Active Mode, FPS).
"""

from __future__ import annotations

import os
from typing import Any, List, Optional

from PySide6.QtCore import Qt, Signal
from PySide6.QtGui import QImage, QPixmap, QResizeEvent
from PySide6.QtSvgWidgets import QSvgWidget
from PySide6.QtWidgets import (
    QCheckBox,
    QFrame,
    QHBoxLayout,
    QLabel,
    QPushButton,
    QSizePolicy,
    QSlider,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from config.settings import PLACEHOLDER_SVG_REL_PATH, THEME_COLORS
from src.core.feature_controller import FeatureMode
from src.core.logging_config import resource_path
from src.features.air_canvas import (
    DEFAULT_BRUSH_THICKNESS,
    ERASER_INDEX,
    MAX_BRUSH_THICKNESS,
    MIN_BRUSH_THICKNESS,
    PALETTE,
)
from src.features.virtual_mouse import MouseModeState, VirtualMouseStatus


class PreviewWidget(QFrame):
    """Central workspace displaying the camera viewport, telemetry, and mode controls."""

    # Air Canvas signals
    canvas_color_changed = Signal(int)
    canvas_brush_changed = Signal(int)
    canvas_clear_requested = Signal()
    canvas_save_requested = Signal(bool)  # include_camera_frame

    # Flower Magic signals
    magic_intensity_changed = Signal(float)
    magic_clear_requested = Signal()

    # Virtual Mouse signals
    mouse_dry_run_toggled = Signal(bool)
    mouse_arm_requested = Signal()
    mouse_disable_requested = Signal()
    mouse_sensitivity_changed = Signal(float)

    # Fullscreen & frame ack signals
    fullscreen_toggle_requested = Signal()
    frame_rendered = Signal()

    def __init__(self, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.setProperty("class", "previewCard")
        self._current_pixmap: Optional[QPixmap] = None
        self._canvas_btns: List[QPushButton] = []
        self._active_canvas_idx: int = 0
        self._current_mode: FeatureMode = FeatureMode.HAND_TRACKING
        self._init_ui()

    def _init_ui(self) -> None:
        main_layout = QVBoxLayout(self)
        main_layout.setContentsMargins(16, 14, 16, 12)
        main_layout.setSpacing(10)

        # Top mode bar inside workspace: Active mode hint + Fullscreen toggle
        top_bar = QHBoxLayout()
        top_bar.setSpacing(10)
        self.mode_hint_pill = QLabel("🖐️ Hand Tracking — Show one or both hands to track 21 landmarks.", self)
        self.mode_hint_pill.setObjectName("modeHintPill")
        self.mode_hint_pill.setStyleSheet(
            f"background-color: {THEME_COLORS['accent_violet_subtle']};"
            f"color: {THEME_COLORS['accent_violet']};"
            f"border: 1px solid #DDD6FE; border-radius: 10px;"
            f"padding: 5px 12px; font-size: 12px; font-weight: 600;"
        )
        self.mode_hint_pill.setWordWrap(True)
        top_bar.addWidget(self.mode_hint_pill, stretch=1)

        self.fullscreen_btn = QPushButton("⛶ Fullscreen", self)
        self.fullscreen_btn.setObjectName("fullscreenPreviewBtn")
        self.fullscreen_btn.setProperty("class", "secondaryBtn")
        self.fullscreen_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.fullscreen_btn.setToolTip("Toggle fullscreen preview (F11 / Esc)")
        self.fullscreen_btn.clicked.connect(self.fullscreen_toggle_requested.emit)
        top_bar.addWidget(self.fullscreen_btn)
        main_layout.addLayout(top_bar)

        # Central Viewport Frame
        self.viewport_frame = QFrame(self)
        self.viewport_frame.setStyleSheet(
            f"QFrame {{"
            f"  background-color: {THEME_COLORS['bg_surface_alt']};"
            f"  border: 2px dashed {THEME_COLORS['border_light']};"
            f"  border-radius: 14px;"
            f"}}"
        )
        self.viewport_layout = QVBoxLayout(self.viewport_frame)
        self.viewport_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.viewport_layout.setContentsMargins(8, 8, 8, 8)
        self.viewport_layout.setSpacing(10)

        self.video_label = QLabel(self.viewport_frame)
        self.video_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.video_label.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)
        self.video_label.setVisible(False)
        self.viewport_layout.addWidget(self.video_label)

        # Original SVG Camera Placeholder
        placeholder_svg = resource_path(*PLACEHOLDER_SVG_REL_PATH)
        if os.path.exists(placeholder_svg):
            ph_widget: QWidget = QSvgWidget(placeholder_svg, self.viewport_frame)
            ph_widget.setFixedSize(210, 140)
        else:
            fallback = QLabel("📷", self.viewport_frame)
            fallback.setAlignment(Qt.AlignmentFlag.AlignCenter)
            fallback.setStyleSheet("font-size: 42px;")
            fallback.setFixedSize(96, 96)
            ph_widget = fallback
        self.placeholder_icon = ph_widget
        self.viewport_layout.addWidget(self.placeholder_icon, alignment=Qt.AlignmentFlag.AlignCenter)

        self.placeholder_title = QLabel("Camera Feed Ready", self.viewport_frame)
        self.placeholder_title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.placeholder_title.setStyleSheet(
            f"font-size: 17px; font-weight: 700; color: {THEME_COLORS['text_primary']}; border: none;"
        )
        self.viewport_layout.addWidget(self.placeholder_title)

        self.placeholder_desc = QLabel(
            "Click Start Camera to begin local real-time AI vision.\n"
            "All processing runs privately on your computer — nothing is uploaded.",
            self.viewport_frame,
        )
        self.placeholder_desc.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.placeholder_desc.setStyleSheet(
            f"font-size: 12.5px; color: {THEME_COLORS['text_secondary']}; border: none;"
        )
        self.viewport_layout.addWidget(self.placeholder_desc)

        self.notice_banner = QLabel(self.viewport_frame)
        self.notice_banner.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.notice_banner.setWordWrap(True)
        self.notice_banner.setVisible(False)
        self.viewport_layout.addWidget(self.notice_banner)

        main_layout.addWidget(self.viewport_frame, stretch=1)

        # Live Telemetry Strip (5 compact cards)
        telemetry_layout = QHBoxLayout()
        telemetry_layout.setSpacing(8)

        self.hands_card, self.hands_value = self._create_metric_card("HANDS", "0")
        telemetry_layout.addWidget(self.hands_card, stretch=1)

        self.count_card, self.fingers_value = self._create_metric_card("FINGERS", "—")
        self.count_label = self.count_card.findChild(QLabel, "metricTitle")
        telemetry_layout.addWidget(self.count_card, stretch=2)

        self.gesture_card, self.gesture_value = self._create_metric_card("GESTURE", "None")
        self.gesture_label = self.gesture_card.findChild(QLabel, "metricTitle")
        telemetry_layout.addWidget(self.gesture_card, stretch=2)

        self.feature_card, self.feature_value = self._create_metric_card("ACTIVE MODE", "Hand Tracking")
        telemetry_layout.addWidget(self.feature_card, stretch=2)

        self.fps_card, self.fps_value = self._create_metric_card("FPS", "—")
        telemetry_layout.addWidget(self.fps_card, stretch=1)

        main_layout.addLayout(telemetry_layout)

        # Context-sensitive feature toolbar stack
        self.control_stack = QStackedWidget(self)
        self.control_stack.setObjectName("contextualControlStack")
        self._canvas_toolbar = self._build_canvas_toolbar()
        self._mouse_toolbar = self._build_mouse_toolbar()
        self._magic_toolbar = self._build_magic_toolbar()
        self._default_toolbar = self._build_default_toolbar()

        self.control_stack.addWidget(self._default_toolbar)   # idx 0
        self.control_stack.addWidget(self._canvas_toolbar)    # idx 1
        self.control_stack.addWidget(self._mouse_toolbar)     # idx 2
        self.control_stack.addWidget(self._magic_toolbar)     # idx 3
        main_layout.addWidget(self.control_stack)

    def _create_metric_card(self, title: str, default_value: str):
        card = QFrame(self)
        card.setProperty("class", "metricCard")
        layout = QVBoxLayout(card)
        layout.setContentsMargins(10, 7, 10, 7)
        layout.setSpacing(2)

        title_lbl = QLabel(title, card)
        title_lbl.setObjectName("metricTitle")
        title_lbl.setProperty("class", "metricLabel")
        layout.addWidget(title_lbl)

        val_lbl = QLabel(default_value, card)
        val_lbl.setObjectName("metricValue")
        val_lbl.setProperty("class", "metricValue")
        layout.addWidget(val_lbl)
        return card, val_lbl

    # ------------------------------------------------------------------
    # Contextual Toolbars
    # ------------------------------------------------------------------

    def _build_default_toolbar(self) -> QFrame:
        bar = QFrame(self)
        bar.setProperty("class", "controlBar")
        row = QHBoxLayout(bar)
        row.setContentsMargins(12, 7, 12, 7)
        lbl = QLabel(
            "Local offline processing • Use the Feature Modes panel on the right to switch tools or try Air Canvas, Floral Crown, Flower Magic & Virtual Mouse.",
            bar,
        )
        lbl.setStyleSheet(f"font-size: 11.5px; color: {THEME_COLORS['text_secondary']}; border: none;")
        lbl.setWordWrap(True)
        row.addWidget(lbl)
        return bar

    def _build_canvas_toolbar(self) -> QFrame:
        toolbar = QFrame(self)
        toolbar.setObjectName("airCanvasToolbar")
        toolbar.setProperty("class", "controlBar")
        row = QHBoxLayout(toolbar)
        row.setContentsMargins(10, 6, 10, 6)
        row.setSpacing(6)

        lbl = QLabel("🎨 Air Canvas:", toolbar)
        lbl.setStyleSheet(f"color: {THEME_COLORS['text_primary']}; font-size: 12px; font-weight: 700; border: none;")
        row.addWidget(lbl)

        self._canvas_btns.clear()
        for idx, (name, _) in enumerate(PALETTE):
            if idx == ERASER_INDEX:
                btn = QPushButton("⌫", toolbar)
                btn.setToolTip("Eraser")
                btn.setAccessibleName("Eraser tool")
            else:
                btn = QPushButton("", toolbar)
                btn.setToolTip(name)
                btn.setAccessibleName(f"{name} color")
            btn.setObjectName(f"canvasColorBtn_{idx}")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda checked=False, i=idx: self._on_canvas_color_clicked(i))
            row.addWidget(btn)
            self._canvas_btns.append(btn)

        # Brush size slider
        size_lbl = QLabel("Size:", toolbar)
        size_lbl.setStyleSheet(f"font-size: 11.5px; color: {THEME_COLORS['text_secondary']}; margin-left: 6px; border: none;")
        row.addWidget(size_lbl)

        self.brush_slider = QSlider(Qt.Orientation.Horizontal, toolbar)
        self.brush_slider.setObjectName("brushSizeSlider")
        self.brush_slider.setAccessibleName("Brush size")
        self.brush_slider.setRange(MIN_BRUSH_THICKNESS, MAX_BRUSH_THICKNESS)
        self.brush_slider.setValue(DEFAULT_BRUSH_THICKNESS)
        self.brush_slider.setFixedWidth(82)
        self.brush_slider.setToolTip("Adjust brush thickness (px)")
        self.brush_slider.valueChanged.connect(self._on_brush_size_changed)
        row.addWidget(self.brush_slider)

        self.brush_value_lbl = QLabel(f"{DEFAULT_BRUSH_THICKNESS}px", toolbar)
        self.brush_value_lbl.setFixedWidth(30)
        self.brush_value_lbl.setStyleSheet(f"font-size: 11px; color: {THEME_COLORS['text_secondary']}; border: none;")
        row.addWidget(self.brush_value_lbl)

        row.addStretch()

        save_png_btn = QPushButton("💾 Save PNG", toolbar)
        save_png_btn.setObjectName("canvasSaveBtn")
        save_png_btn.setProperty("class", "secondaryBtn")
        save_png_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        save_png_btn.setToolTip("Export transparent Air Canvas drawing as PNG")
        save_png_btn.clicked.connect(lambda: self.canvas_save_requested.emit(False))
        row.addWidget(save_png_btn)

        snap_btn = QPushButton("📷 Save w/ Cam", toolbar)
        snap_btn.setObjectName("canvasSnapshotBtn")
        snap_btn.setProperty("class", "secondaryBtn")
        snap_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        snap_btn.setToolTip("Export drawing composited over current camera frame")
        snap_btn.clicked.connect(lambda: self.canvas_save_requested.emit(True))
        row.addWidget(snap_btn)

        clear_btn = QPushButton("🗑 Clear", toolbar)
        clear_btn.setObjectName("canvasClearBtn")
        clear_btn.setProperty("class", "dangerBtn")
        clear_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        clear_btn.setToolTip("Clear all strokes from Air Canvas")
        clear_btn.clicked.connect(self.canvas_clear_requested.emit)
        row.addWidget(clear_btn)

        self._update_active_swatch(0)
        return toolbar

    def _swatch_stylesheet(self, idx: int, is_active: bool) -> str:
        """Build deterministic, fixed-length QSS for one palette/eraser swatch."""
        accent = THEME_COLORS["accent_violet"]
        if idx == ERASER_INDEX:
            border = f"3px solid {accent}" if is_active else f"2px solid {THEME_COLORS['border_light']}"
            bg = THEME_COLORS["accent_violet_subtle"] if is_active else THEME_COLORS["bg_surface"]
            fg = accent if is_active else THEME_COLORS["text_secondary"]
            return (
                f"QPushButton {{"
                f"  background-color: {bg}; border: {border}; border-radius: 12px;"
                f"  min-width: 28px; max-width: 28px; min-height: 24px; max-height: 24px;"
                f"  font-size: 13px; color: {fg};"
                f"}}"
                f"QPushButton:hover {{ border-color: {accent}; }}"
            )
        _, bgr = PALETTE[idx]
        b, g, r = bgr
        hex_color = f"#{r:02x}{g:02x}{b:02x}"
        border = f"3px solid {THEME_COLORS['text_primary']}" if is_active else "2px solid #FFFFFF"
        return (
            f"QPushButton {{"
            f"  background-color: {hex_color}; border: {border}; border-radius: 12px;"
            f"  min-width: 24px; max-width: 24px; min-height: 24px; max-height: 24px;"
            f"}}"
            f"QPushButton:hover {{ border: 2px solid {accent}; }}"
        )

    def _update_active_swatch(self, active_idx: int) -> None:
        """Rebuild swatch styles cleanly so only active_idx is highlighted."""
        self._active_canvas_idx = active_idx
        for i, btn in enumerate(self._canvas_btns):
            btn.setStyleSheet(self._swatch_stylesheet(i, is_active=(i == active_idx)))
            btn.update()

    def _on_canvas_color_clicked(self, idx: int) -> None:
        self._update_active_swatch(idx)
        self.canvas_color_changed.emit(idx)

    def _on_brush_size_changed(self, value: int) -> None:
        self.brush_value_lbl.setText(f"{value}px")
        self.canvas_brush_changed.emit(int(value))

    def _build_mouse_toolbar(self) -> QFrame:
        bar = QFrame(self)
        bar.setObjectName("virtualMouseToolbar")
        bar.setProperty("class", "controlBar")
        row = QHBoxLayout(bar)
        row.setContentsMargins(10, 6, 10, 6)
        row.setSpacing(8)

        self.mouse_state_pill = QLabel("🛡️ Disarmed (Safe)", bar)
        self.mouse_state_pill.setObjectName("mouseStatePill")
        self.mouse_state_pill.setStyleSheet(
            "background-color: #E2E8F0; color: #334155; border-radius: 8px;"
            "padding: 4px 10px; font-size: 11.5px; font-weight: 700; border: none;"
        )
        row.addWidget(self.mouse_state_pill)

        self.mouse_dry_run_chk = QCheckBox("Dry-Run Preview (no OS input)", bar)
        self.mouse_dry_run_chk.setObjectName("mouseDryRunCheckbox")
        self.mouse_dry_run_chk.setChecked(True)
        self.mouse_dry_run_chk.setToolTip("When checked, shows cursor reticle without moving real OS mouse")
        self.mouse_dry_run_chk.toggled.connect(self.mouse_dry_run_toggled.emit)
        row.addWidget(self.mouse_dry_run_chk)

        sens_lbl = QLabel("Smooth:", bar)
        sens_lbl.setStyleSheet(f"font-size: 11.5px; color: {THEME_COLORS['text_secondary']}; border: none;")
        row.addWidget(sens_lbl)

        self.mouse_sens_slider = QSlider(Qt.Orientation.Horizontal, bar)
        self.mouse_sens_slider.setObjectName("mouseSensitivitySlider")
        self.mouse_sens_slider.setRange(10, 90)
        self.mouse_sens_slider.setValue(35)
        self.mouse_sens_slider.setFixedWidth(74)
        self.mouse_sens_slider.setToolTip("Cursor smoothing responsiveness")
        self.mouse_sens_slider.valueChanged.connect(lambda v: self.mouse_sensitivity_changed.emit(v / 100.0))
        row.addWidget(self.mouse_sens_slider)

        row.addStretch()

        self.mouse_enable_btn = QPushButton("Enable Mouse", bar)
        self.mouse_enable_btn.setObjectName("mouseEnableBtn")
        self.mouse_enable_btn.setProperty("class", "safeEnableBtn")
        self.mouse_enable_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.mouse_enable_btn.setToolTip("Start Preview or arm live OS cursor control after 2s countdown")
        self.mouse_enable_btn.clicked.connect(self.mouse_arm_requested.emit)
        row.addWidget(self.mouse_enable_btn)

        self.mouse_disable_btn = QPushButton("Disable / Stop (Esc)", bar)
        self.mouse_disable_btn.setObjectName("mouseDisableBtn")
        self.mouse_disable_btn.setProperty("class", "dangerBtn")
        self.mouse_disable_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.mouse_disable_btn.setToolTip("Emergency stop: release mouse buttons & disarm (Esc or Ctrl+Shift+F12)")
        self.mouse_disable_btn.clicked.connect(self.mouse_disable_requested.emit)
        row.addWidget(self.mouse_disable_btn)

        return bar

    def _build_magic_toolbar(self) -> QFrame:
        bar = QFrame(self)
        bar.setObjectName("flowerMagicToolbar")
        bar.setProperty("class", "controlBar")
        row = QHBoxLayout(bar)
        row.setContentsMargins(12, 6, 12, 6)
        row.setSpacing(10)

        lbl = QLabel("✨ Petal Intensity:", bar)
        lbl.setStyleSheet(f"font-size: 12px; font-weight: 700; color: {THEME_COLORS['text_primary']}; border: none;")
        row.addWidget(lbl)

        self.magic_slider = QSlider(Qt.Orientation.Horizontal, bar)
        self.magic_slider.setObjectName("magicIntensitySlider")
        self.magic_slider.setRange(40, 180)
        self.magic_slider.setValue(100)
        self.magic_slider.setFixedWidth(130)
        self.magic_slider.setToolTip("Adjust petal burst density (0.4× to 1.8×)")
        self.magic_slider.valueChanged.connect(self._on_magic_intensity_changed)
        row.addWidget(self.magic_slider)

        self.magic_val_lbl = QLabel("1.0×", bar)
        self.magic_val_lbl.setStyleSheet(f"font-size: 11.5px; color: {THEME_COLORS['text_secondary']}; border: none;")
        row.addWidget(self.magic_val_lbl)

        row.addStretch()

        clear_btn = QPushButton("Clear Petals", bar)
        clear_btn.setObjectName("magicClearBtn")
        clear_btn.setProperty("class", "secondaryBtn")
        clear_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        clear_btn.clicked.connect(self.magic_clear_requested.emit)
        row.addWidget(clear_btn)
        return bar

    def _on_magic_intensity_changed(self, value: int) -> None:
        mult = value / 100.0
        self.magic_val_lbl.setText(f"{mult:.1f}×")
        self.magic_intensity_changed.emit(mult)

    # ------------------------------------------------------------------
    # Mode Switching & Telemetry Updates
    # ------------------------------------------------------------------

    def set_feature_mode(self, mode: FeatureMode, display_name: str, hint: str, is_camera_running: bool) -> None:
        """Update contextual toolbar, telemetry labels, and guidance banner."""
        self._current_mode = mode
        self.mode_hint_pill.setText(f"{display_name} — {hint}")
        suffix = "(Active)" if is_camera_running else "(Standby)"
        self.feature_value.setText(f"{display_name} {suffix}")

        if mode == FeatureMode.AIR_CANVAS:
            self.control_stack.setCurrentIndex(1)
        elif mode == FeatureMode.VIRTUAL_MOUSE:
            self.control_stack.setCurrentIndex(2)
        elif mode == FeatureMode.FLOWER_MAGIC:
            self.control_stack.setCurrentIndex(3)
        else:
            self.control_stack.setCurrentIndex(0)

        if mode == FeatureMode.FACE_DETECTION:
            if self.count_label:
                self.count_label.setText("FACES")
            if self.gesture_label:
                self.gesture_label.setText("CROWN")
            self.fingers_value.setText("0 faces")
            self.gesture_value.setText("Searching...")
        elif mode == FeatureMode.VIRTUAL_MOUSE:
            if self.count_label:
                self.count_label.setText("FINGERS")
            if self.gesture_label:
                self.gesture_label.setText("MOUSE STATE")
        else:
            if self.count_label:
                self.count_label.setText("FINGERS")
            if self.gesture_label:
                self.gesture_label.setText("GESTURE")

    def set_frame(self, image: QImage) -> None:
        if image.isNull():
            self.frame_rendered.emit()
            return
        self._current_pixmap = QPixmap.fromImage(image)
        if self.placeholder_icon.isVisible():
            self.placeholder_icon.setVisible(False)
            self.placeholder_title.setVisible(False)
            self.placeholder_desc.setVisible(False)
            self.notice_banner.setVisible(False)
            self.video_label.setVisible(True)
        self._render_current_frame()
        self.frame_rendered.emit()

    def _render_current_frame(self) -> None:
        if not self._current_pixmap or self._current_pixmap.isNull():
            return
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
        self._current_pixmap = None
        self.video_label.clear()
        self.video_label.setVisible(False)
        self.placeholder_icon.setVisible(True)
        self.placeholder_title.setVisible(True)
        self.placeholder_desc.setVisible(True)
        self.notice_banner.setVisible(False)
        self.reset_telemetry()

    def reset_telemetry(self) -> None:
        """Reset all detection telemetry fields to clean standby values."""
        self.hands_value.setText("0")
        self.fingers_value.setText("—" if self._current_mode != FeatureMode.FACE_DETECTION else "0 faces")
        self.gesture_value.setText("None" if self._current_mode != FeatureMode.VIRTUAL_MOUSE else "Disarmed (Safe)")
        self.fps_value.setText("—")

    def update_hand_count(self, count: int) -> None:
        self.hands_value.setText(str(count))

    def update_face_count(self, count: int) -> None:
        if self._current_mode == FeatureMode.FACE_DETECTION:
            self.fingers_value.setText(f"{count} face" if count == 1 else f"{count} faces")
            self.gesture_value.setText("👑 Active" if count > 0 else "No face detected")

    def update_finger_count(self, result: Any) -> None:
        if self._current_mode == FeatureMode.FACE_DETECTION:
            return
        if hasattr(result, "display_text"):
            self.fingers_value.setText(result.display_text)
        elif isinstance(result, str):
            self.fingers_value.setText(result)
        elif isinstance(result, int):
            self.fingers_value.setText(f"Total: {result}")
        else:
            self.fingers_value.setText("—")

    def update_gesture(self, result: Any) -> None:
        if self._current_mode in (FeatureMode.FACE_DETECTION, FeatureMode.VIRTUAL_MOUSE):
            return
        if hasattr(result, "display_text"):
            self.gesture_value.setText(result.display_text)
        elif isinstance(result, str):
            self.gesture_value.setText(result)
        else:
            self.gesture_value.setText("None")

    def update_fps(self, fps: float) -> None:
        self.fps_value.setText(f"{fps:.1f}" if fps > 0 else "—")

    def update_mouse_status(self, status: VirtualMouseStatus) -> None:
        text = status.display_text
        if status.state == MouseModeState.ARMED:
            style = "background-color: #DCFCE7; color: #166534; border-radius: 8px; padding: 4px 10px; font-size: 11.5px; font-weight: 700; border: none;"
            prefix = "🟢 "
        elif status.state == MouseModeState.PREVIEW:
            style = "background-color: #DBEAFE; color: #1E40AF; border-radius: 8px; padding: 4px 10px; font-size: 11.5px; font-weight: 700; border: none;"
            prefix = "👁️ "
        elif status.state == MouseModeState.ARMING:
            style = "background-color: #FEF3C7; color: #92400E; border-radius: 8px; padding: 4px 10px; font-size: 11.5px; font-weight: 700; border: none;"
            prefix = "⏳ "
        else:
            style = "background-color: #E2E8F0; color: #334155; border-radius: 8px; padding: 4px 10px; font-size: 11.5px; font-weight: 700; border: none;"
            prefix = "🛡️ "

        self.mouse_state_pill.setText(prefix + text)
        self.mouse_state_pill.setStyleSheet(style)
        if self._current_mode == FeatureMode.VIRTUAL_MOUSE:
            self.gesture_value.setText(text)

    def show_honest_camera_notice(self, message: str, is_warning: bool = False) -> None:
        bg = "#EFF6FF" if not is_warning else "#FEF3C7"
        fg = THEME_COLORS["accent_blue_hover"] if not is_warning else "#92400E"
        border = "#BFDBFE" if not is_warning else "#FCD34D"
        self.notice_banner.setText(f"{'⚠️' if is_warning else 'ℹ️'} {message}")
        self.notice_banner.setStyleSheet(
            f"background-color: {bg}; color: {fg}; border: 1px solid {border};"
            f"border-radius: 10px; padding: 8px 14px; font-size: 12px; font-weight: 500;"
        )
        self.notice_banner.setVisible(True)

    def show_camera_error(self, message: str) -> None:
        self.clear_frame()
        self.notice_banner.setText(f"⚠️ {message}")
        self.notice_banner.setStyleSheet(
            "background-color: #FEE2E2; color: #991B1B; border: 1px solid #FCA5A5;"
            "border-radius: 10px; padding: 10px 14px; font-size: 12px; font-weight: 500;"
        )
        self.notice_banner.setVisible(True)

    def hide_notice(self) -> None:
        self.notice_banner.setVisible(False)

    def update_active_feature(self, feature_name: str, is_active: bool = False) -> None:
        suffix = "(Active)" if is_active else "(Standby)"
        self.feature_value.setText(f"{feature_name} {suffix}")

    def resizeEvent(self, event: QResizeEvent) -> None:
        super().resizeEvent(event)
        if self._current_pixmap and not self._current_pixmap.isNull():
            self._render_current_frame()
