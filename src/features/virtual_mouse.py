"""FloraVision AI - Safe Touchless Virtual Mouse Controller.

Controls the OS cursor using index-fingertip tracking and thumb-index pinch
gestures through a replaceable backend interface so all automated tests run
without sending real operating system input events.

Mandatory safety model:
1. Disabled (``DISARMED``) by default.
2. Requires explicit arming (with configurable countdown) or Dry-Run Preview.
3. ``PyAutoGUIBackend`` ALWAYS enforces ``pyautogui.FAILSAFE = True``.
4. Supports emergency stop via UI button, Escape key, and Windows global hotkey.
5. Automatically releases held mouse buttons and disarms on tracking loss,
   camera stop, mode switch, failsafe trigger, or backend exception.
"""

from __future__ import annotations

import math
import sys
import threading
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import Enum
from typing import Any, Callable, List, Optional, Tuple

from src.core.logging_config import get_logger
from src.tracking.hand_identity import compute_palm_size, select_control_hand

try:
    import cv2
    HAS_CV2 = True
except ImportError:  # pragma: no cover
    HAS_CV2 = False

_logger = get_logger("virtual_mouse")

_THUMB_TIP = 4
_INDEX_TIP = 8


class MouseModeState(str, Enum):
    DISARMED = "disarmed"
    ARMING = "arming"
    PREVIEW = "preview"
    ARMED = "armed"


@dataclass
class VirtualMouseStatus:
    """Immutable telemetry snapshot emitted to the UI."""
    state: MouseModeState
    action: str                # Idle, Tracking, Pinch, Click, Double-Click, Drag, Tracking Lost, Disarmed
    dry_run: bool
    countdown_remaining: float = 0.0
    cursor_x: int = 0
    cursor_y: int = 0
    is_dragging: bool = False
    message: str = ""

    @property
    def display_text(self) -> str:
        if self.state == MouseModeState.ARMING:
            return f"Arming ({self.countdown_remaining:.1f}s)..."
        if self.state == MouseModeState.PREVIEW:
            return f"Preview • {self.action}"
        if self.state == MouseModeState.ARMED:
            return f"ARMED • {self.action}"
        return self.message or "Disarmed (Safe)"


# ---------------------------------------------------------------------------
# Replaceable Mouse Backends
# ---------------------------------------------------------------------------

class MouseBackend(ABC):
    """Abstract OS cursor backend interface."""

    @abstractmethod
    def screen_size(self) -> Tuple[int, int]:
        """Return ``(width, height)`` of the primary desktop screen."""

    @abstractmethod
    def move_to(self, x: int, y: int) -> None:
        """Move cursor to absolute screen coordinates."""

    @abstractmethod
    def click(self) -> None:
        """Perform a left mouse button click."""

    @abstractmethod
    def double_click(self) -> None:
        """Perform a left mouse button double-click."""

    @abstractmethod
    def mouse_down(self) -> None:
        """Press and hold the left mouse button."""

    @abstractmethod
    def mouse_up(self) -> None:
        """Release the left mouse button."""


class NullMouseBackend(MouseBackend):
    """No-op backend used in Dry-Run Preview mode and fallback environments."""

    def __init__(self, width: int = 1920, height: int = 1080) -> None:
        self._width = max(1, int(width))
        self._height = max(1, int(height))

    def screen_size(self) -> Tuple[int, int]:
        return (self._width, self._height)

    def move_to(self, x: int, y: int) -> None:
        pass

    def click(self) -> None:
        pass

    def double_click(self) -> None:
        pass

    def mouse_down(self) -> None:
        pass

    def mouse_up(self) -> None:
        pass


class PyAutoGUIBackend(MouseBackend):
    """Production OS cursor backend preserving ``pyautogui.FAILSAFE = True``."""

    def __init__(self) -> None:
        self._pg = None

    def _load(self) -> Any:
        if self._pg is None:
            import pyautogui
            pyautogui.FAILSAFE = True
            pyautogui.PAUSE = 0.0
            self._pg = pyautogui
        else:
            # Never permit failsafe to be disabled externally
            self._pg.FAILSAFE = True
        return self._pg

    def screen_size(self) -> Tuple[int, int]:
        pg = self._load()
        size = pg.size()
        return (int(size.width), int(size.height))

    def move_to(self, x: int, y: int) -> None:
        pg = self._load()
        pg.moveTo(int(x), int(y))

    def click(self) -> None:
        pg = self._load()
        pg.click(button="left")

    def double_click(self) -> None:
        pg = self._load()
        pg.doubleClick(button="left")

    def mouse_down(self) -> None:
        pg = self._load()
        pg.mouseDown(button="left")

    def mouse_up(self) -> None:
        pg = self._load()
        pg.mouseUp(button="left")


# ---------------------------------------------------------------------------
# Global Windows Emergency Stop Hotkey Watcher (Ctrl + Shift + F12)
# ---------------------------------------------------------------------------

class GlobalEmergencyHotkeyWatcher:
    """Lightweight Windows hotkey poller for ``Ctrl+Shift+F12`` even when unfocused."""

    _VK_CONTROL = 0x11
    _VK_SHIFT = 0x10
    _VK_F12 = 0x7B

    def __init__(
        self,
        callback: Callable[[], None],
        poll_interval_s: float = 0.05,
    ) -> None:
        self._callback = callback
        self._poll_interval = poll_interval_s
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self._supported = sys.platform == "win32"

    @property
    def is_supported(self) -> bool:
        return self._supported

    def start(self) -> bool:
        if not self._supported or (self._thread and self._thread.is_alive()):
            return False
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run, daemon=True, name="FloraHotkeyWatcher")
        self._thread.start()
        return True

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=0.5)
        self._thread = None

    def _run(self) -> None:
        try:
            import ctypes
            get_async = ctypes.windll.user32.GetAsyncKeyState
        except Exception:
            self._supported = False
            return

        was_pressed = False
        while not self._stop_event.is_set():
            try:
                ctrl = (get_async(self._VK_CONTROL) & 0x8000) != 0
                shift = (get_async(self._VK_SHIFT) & 0x8000) != 0
                f12 = (get_async(self._VK_F12) & 0x8000) != 0
                combo = ctrl and shift and f12
                if combo and not was_pressed:
                    self._callback()
                was_pressed = combo
            except Exception:
                break
            self._stop_event.wait(self._poll_interval)


# ---------------------------------------------------------------------------
# VirtualMouse Controller
# ---------------------------------------------------------------------------

class VirtualMouse:
    """Translates index fingertip tracking and pinches into safe cursor actions."""

    def __init__(
        self,
        backend: Optional[MouseBackend] = None,
        smoothing_factor: float = 0.35,
        active_margin: float = 0.15,
        dead_zone_px: int = 3,
        pinch_down_ratio: float = 0.36,
        pinch_up_ratio: float = 0.48,
        drag_hold_s: float = 0.32,
        drag_move_px: float = 14.0,
        click_cooldown_s: float = 0.25,
        double_click_window_s: float = 0.45,
        tracking_loss_disarm_s: float = 2.0,
        arm_countdown_s: float = 2.0,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._backend: MouseBackend = backend if backend is not None else PyAutoGUIBackend()
        self._dry_run_backend = NullMouseBackend()
        self._clock = clock
        self._lock = threading.RLock()

        # Configurable tuning
        self.smoothing_factor = max(0.05, min(1.0, float(smoothing_factor)))
        self.active_margin = max(0.02, min(0.35, float(active_margin)))
        self.dead_zone_px = max(0, int(dead_zone_px))
        self.pinch_down_ratio = float(pinch_down_ratio)
        self.pinch_up_ratio = float(pinch_up_ratio)
        self.drag_hold_s = float(drag_hold_s)
        self.drag_move_px = float(drag_move_px)
        self.click_cooldown_s = float(click_cooldown_s)
        self.double_click_window_s = float(double_click_window_s)
        self.tracking_loss_disarm_s = float(tracking_loss_disarm_s)
        self.arm_countdown_s = max(0.0, float(arm_countdown_s))

        # Safety state — ALWAYS disarmed initially
        self._state: MouseModeState = MouseModeState.DISARMED
        self._dry_run: bool = True  # Default to dry-run preview safety toggle ON
        self._arm_deadline: float = 0.0
        self._status_message: str = "Disarmed (Safe)"
        self._last_action: str = "Idle"

        # Tracking / cursor state
        self._control_track_id: Optional[int] = None
        self._smooth_x: Optional[float] = None
        self._smooth_y: Optional[float] = None
        self._last_cursor: Tuple[int, int] = (0, 0)
        self._last_seen_ts: Optional[float] = None
        self._cached_screen: Optional[Tuple[int, int]] = None

        # Pinch / click / drag state machine
        self._pinching: bool = False
        self._pinch_start_ts: float = 0.0
        self._pinch_start_pos: Tuple[int, int] = (0, 0)
        self._dragging: bool = False
        self._last_click_ts: float = -999.0
        self._last_single_click_ts: float = -999.0
        self._action_flash_until: float = 0.0

    # ------------------------------------------------------------------
    # State & safety controls
    # ------------------------------------------------------------------

    @property
    def state(self) -> MouseModeState:
        with self._lock:
            return self._state

    @property
    def is_dragging(self) -> bool:
        with self._lock:
            return self._dragging

    @property
    def dry_run(self) -> bool:
        with self._lock:
            return self._dry_run

    def set_dry_run(self, enabled: bool) -> None:
        """Toggle Dry-Run Preview mode (never sends real OS clicks/moves)."""
        with self._lock:
            enabled = bool(enabled)
            if enabled != self._dry_run:
                self._release_button_safely()
                self._dry_run = enabled
                if self._state in (MouseModeState.ARMED, MouseModeState.PREVIEW):
                    self._state = MouseModeState.PREVIEW if enabled else MouseModeState.DISARMED
                    self._status_message = "Preview active (dry-run)" if enabled else "Disarmed (re-arm for live OS control)"

    def set_sensitivity(self, value: float) -> None:
        """Set smoothing responsiveness (0.05 = ultra smooth, 1.0 = instant)."""
        with self._lock:
            self.smoothing_factor = max(0.05, min(1.0, float(value)))

    def request_arm(self, countdown_seconds: Optional[float] = None) -> None:
        """Explicitly request arming Virtual Mouse (preview or live OS control)."""
        with self._lock:
            self._release_button_safely()
            if self._dry_run:
                self._state = MouseModeState.PREVIEW
                self._status_message = "Preview active (no OS input)"
                self._last_action = "Tracking"
                self._last_seen_ts = None
                return

            delay = self.arm_countdown_s if countdown_seconds is None else max(0.0, float(countdown_seconds))
            if delay <= 0.0:
                self._state = MouseModeState.ARMED
                self._status_message = "ARMED — live cursor control active"
                self._last_action = "Tracking"
                self._last_seen_ts = None
            else:
                self._state = MouseModeState.ARMING
                self._arm_deadline = self._clock() + delay
                self._status_message = f"Arming in {delay:.1f}s..."
                self._last_action = "Arming"

    def disarm(self, reason: str = "Disarmed (Safe)") -> None:
        """Immediately stop cursor control and release any held mouse button."""
        with self._lock:
            self._release_button_safely()
            self._state = MouseModeState.DISARMED
            self._pinching = False
            self._control_track_id = None
            self._smooth_x = None
            self._smooth_y = None
            self._last_seen_ts = None
            self._last_action = "Idle"
            self._status_message = reason

    def emergency_stop(self) -> None:
        """Hard emergency stop triggered by button, Escape, or global hotkey."""
        _logger.warning("VirtualMouse emergency stop triggered.")
        self.disarm(reason="Emergency stopped (Safe)")

    def _active_backend(self) -> MouseBackend:
        return self._dry_run_backend if (self._dry_run or self._state != MouseModeState.ARMED) else self._backend

    def _release_button_safely(self) -> None:
        if self._dragging:
            try:
                self._backend.mouse_up()
            except Exception as exc:
                _logger.warning("Failed to release mouse button cleanly: %s", exc)
            self._dragging = False

    def _get_screen_resolution(self) -> Tuple[int, int]:
        if self._cached_screen is not None:
            return self._cached_screen
        try:
            res = self._backend.screen_size()
            if res and res[0] > 0 and res[1] > 0:
                self._cached_screen = (int(res[0]), int(res[1]))
                return self._cached_screen
        except Exception as exc:
            _logger.warning("Could not query screen size: %s", exc)
        return (1920, 1080)

    # ------------------------------------------------------------------
    # Coordinate mapping & direct helper methods
    # ------------------------------------------------------------------

    def map_to_screen(
        self,
        norm_x: float,
        norm_y: float,
        screen_resolution: Tuple[int, int],
    ) -> Tuple[int, int]:
        """Map normalized camera coords inside padded active region to screen space."""
        sw, sh = max(1, int(screen_resolution[0])), max(1, int(screen_resolution[1]))
        m = self.active_margin
        span = max(0.1, 1.0 - 2.0 * m)
        ux = max(0.0, min(1.0, (float(norm_x) - m) / span))
        uy = max(0.0, min(1.0, (float(norm_y) - m) / span))
        sx = int(round(ux * (sw - 1)))
        sy = int(round(uy * (sh - 1)))
        return (max(0, min(sw - 1, sx)), max(0, min(sh - 1, sy)))

    def move_cursor(
        self,
        landmark_coords: Tuple[float, float],
        screen_resolution: Tuple[int, int],
    ) -> Tuple[int, int]:
        """Map, smooth, dead-zone filter, and forward cursor position if armed."""
        with self._lock:
            target_x, target_y = self.map_to_screen(
                landmark_coords[0], landmark_coords[1], screen_resolution
            )
            if self._smooth_x is None or self._smooth_y is None:
                self._smooth_x = float(target_x)
                self._smooth_y = float(target_y)
            else:
                alpha = self.smoothing_factor
                self._smooth_x += alpha * (target_x - self._smooth_x)
                self._smooth_y += alpha * (target_y - self._smooth_y)

            sx = int(round(self._smooth_x))
            sy = int(round(self._smooth_y))
            prev_x, prev_y = self._last_cursor
            if math.hypot(sx - prev_x, sy - prev_y) >= self.dead_zone_px or self._last_seen_ts is None:
                self._last_cursor = (sx, sy)
                if self._state == MouseModeState.ARMED and not self._dry_run:
                    self._backend.move_to(sx, sy)
            return self._last_cursor

    def perform_click(self, is_pinch: bool) -> None:
        """Simple pinch-triggered click helper (backward compatible)."""
        with self._lock:
            if not is_pinch or self._state != MouseModeState.ARMED or self._dry_run:
                return
            now = self._clock()
            if (now - self._last_click_ts) >= self.click_cooldown_s:
                self._backend.click()
                self._last_click_ts = now

    # ------------------------------------------------------------------
    # Per-frame processing + visual feedback overlay
    # ------------------------------------------------------------------

    def get_status(self) -> VirtualMouseStatus:
        with self._lock:
            now = self._clock()
            rem = max(0.0, self._arm_deadline - now) if self._state == MouseModeState.ARMING else 0.0
            return VirtualMouseStatus(
                state=self._state,
                action=self._last_action,
                dry_run=self._dry_run,
                countdown_remaining=rem,
                cursor_x=self._last_cursor[0],
                cursor_y=self._last_cursor[1],
                is_dragging=self._dragging,
                message=self._status_message,
            )

    def process_frame(
        self,
        frame: Any,
        detected_hands: List[Any],
        draw_overlay: bool = True,
    ) -> Tuple[Any, VirtualMouseStatus]:
        """Process tracked hands, execute safe cursor state machine, and draw HUD."""
        with self._lock:
            now = self._clock()

            # Check arming countdown completion
            if self._state == MouseModeState.ARMING:
                if now >= self._arm_deadline:
                    self._state = MouseModeState.ARMED
                    self._last_seen_ts = now
                    self._status_message = "ARMED — live cursor control active"
                    self._last_action = "Tracking"
                else:
                    self._status_message = f"Arming in {max(0.0, self._arm_deadline - now):.1f}s..."

            screen_res = self._get_screen_resolution()
            control_hand = select_control_hand(
                detected_hands,
                current_track_id=self._control_track_id,
                preferred_handedness="right",
            )

            tip_px: Optional[Tuple[int, int]] = None
            thumb_px: Optional[Tuple[int, int]] = None
            pinch_ratio: Optional[float] = None

            if control_hand is None or len(getattr(control_hand, "landmarks", [])) < 21:
                self._handle_tracking_loss(now)
            else:
                tid = int(getattr(control_hand, "track_id", -1))
                self._control_track_id = tid if tid >= 0 else None
                lms = control_hand.landmarks
                index_tip = lms[_INDEX_TIP]
                thumb_tip = lms[_THUMB_TIP]
                palm_size = compute_palm_size(lms)
                pinch_ratio = math.hypot(
                    float(thumb_tip.x) - float(index_tip.x),
                    float(thumb_tip.y) - float(index_tip.y),
                ) / palm_size

                if frame is not None:
                    h, w = frame.shape[:2]
                    tip_px = (int(getattr(index_tip, "x_px", index_tip.x * w)), int(getattr(index_tip, "y_px", index_tip.y * h)))
                    thumb_px = (int(getattr(thumb_tip, "x_px", thumb_tip.x * w)), int(getattr(thumb_tip, "y_px", thumb_tip.y * h)))

                if self._state in (MouseModeState.PREVIEW, MouseModeState.ARMED):
                    try:
                        self.move_cursor((index_tip.x, index_tip.y), screen_res)
                        self._last_seen_ts = now
                        self._step_pinch_state(pinch_ratio, now)
                    except Exception as exc:
                        _logger.error("VirtualMouse backend error, disarming: %s", exc)
                        self.disarm(reason=f"Disarmed (error: {exc.__class__.__name__})")

            status = self.get_status()
            if draw_overlay and HAS_CV2 and frame is not None:
                self._render_overlay(frame, status, tip_px, thumb_px, pinch_ratio)
            return frame, status

    def _handle_tracking_loss(self, now: float) -> None:
        """Release drag immediately on tracking loss and disarm after timeout."""
        if self._dragging or self._pinching:
            self._release_button_safely()
            self._pinching = False
        self._control_track_id = None
        if self._state in (MouseModeState.PREVIEW, MouseModeState.ARMED):
            if self._last_seen_ts is not None and (now - self._last_seen_ts) > self.tracking_loss_disarm_s:
                if self._state == MouseModeState.ARMED:
                    self.disarm(reason="Disarmed (tracking lost)")
                else:
                    self._last_action = "Tracking Lost"
            else:
                self._last_action = "Tracking Lost"

    def _step_pinch_state(self, pinch_ratio: float, now: float) -> None:
        """Unambiguous pinch -> click / double-click / drag state machine."""
        live = self._state == MouseModeState.ARMED and not self._dry_run
        backend = self._active_backend()

        if not self._pinching:
            if pinch_ratio < self.pinch_down_ratio:
                self._pinching = True
                self._pinch_start_ts = now
                self._pinch_start_pos = self._last_cursor
                self._last_action = "Pinch"
            elif now >= self._action_flash_until:
                self._last_action = "Tracking"
            return

        # Currently pinched: decide whether to escalate into drag
        if not self._dragging:
            held_s = now - self._pinch_start_ts
            moved_px = math.hypot(
                self._last_cursor[0] - self._pinch_start_pos[0],
                self._last_cursor[1] - self._pinch_start_pos[1],
            )
            if held_s >= self.drag_hold_s or moved_px >= self.drag_move_px:
                self._dragging = True
                if live:
                    backend.mouse_down()
                self._last_action = "Dragging"

        # Check hysteresis release
        if pinch_ratio > self.pinch_up_ratio:
            if self._dragging:
                if live:
                    backend.mouse_up()
                self._dragging = False
                self._last_action = "Drop"
                self._action_flash_until = now + 0.35
            else:
                # Short pinch -> click or double-click
                if (now - self._last_click_ts) >= self.click_cooldown_s:
                    if (now - self._last_single_click_ts) <= self.double_click_window_s:
                        if live:
                            backend.double_click()
                        self._last_action = "Double-Click"
                        self._last_single_click_ts = -999.0
                    else:
                        if live:
                            backend.click()
                        self._last_action = "Click"
                        self._last_single_click_ts = now
                    self._last_click_ts = now
                    self._action_flash_until = now + 0.45
            self._pinching = False

    def _render_overlay(
        self,
        frame: Any,
        status: VirtualMouseStatus,
        tip_px: Optional[Tuple[int, int]],
        thumb_px: Optional[Tuple[int, int]],
        pinch_ratio: Optional[float],
    ) -> None:
        """Draw active region box, cursor reticle, pinch meter, and state pill."""
        h, w = frame.shape[:2]
        m = self.active_margin
        rx1, ry1 = int(w * m), int(h * m)
        rx2, ry2 = int(w * (1.0 - m)), int(h * (1.0 - m))

        if status.state == MouseModeState.ARMED:
            box_color = (60, 195, 95)
        elif status.state == MouseModeState.PREVIEW:
            box_color = (240, 160, 55)
        elif status.state == MouseModeState.ARMING:
            box_color = (45, 185, 245)
        else:
            box_color = (160, 160, 175)

        cv2.rectangle(frame, (rx1, ry1), (rx2, ry2), box_color, 2, cv2.LINE_AA)

        if tip_px is not None:
            reticle_color = (80, 90, 250) if status.is_dragging else (
                (45, 200, 245) if self._pinching else box_color
            )
            cv2.circle(frame, tip_px, 12, (255, 255, 255), 2, cv2.LINE_AA)
            cv2.circle(frame, tip_px, 8, reticle_color, -1 if self._pinching else 2, cv2.LINE_AA)

        if tip_px is not None and thumb_px is not None and pinch_ratio is not None:
            line_col = (50, 220, 120) if self._pinching else (220, 220, 220)
            cv2.line(frame, thumb_px, tip_px, line_col, 2, cv2.LINE_AA)

        label = f"MOUSE: {status.display_text}  ({status.cursor_x}, {status.cursor_y})"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 1)
        cv2.rectangle(frame, (rx1, max(4, ry1 - th - 14)), (rx1 + tw + 16, max(th + 10, ry1 - 4)), (30, 24, 48), -1)
        cv2.putText(
            frame, label, (rx1 + 8, max(th + 2, ry1 - 10)),
            cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA,
        )
