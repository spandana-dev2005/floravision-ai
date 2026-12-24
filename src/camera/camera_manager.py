"""FloraVision AI - Camera Manager & Threaded Vision Pipeline.

Orchestrates OpenCV capture on a dedicated QThread with feature-gated
execution driven by ``FeatureController``:
- Lazy-initializes FaceDetector only when Face Detection mode is active.
- Skips hand inference in Face-only mode and skips face inference in Hand modes.
- Propagates stable cross-frame hand ``track_id`` values via ``HandIdentityTracker``.
- Owns persistent ``AirCanvas`` on CameraManager so drawings survive mode switches
  and can be exported to PNG even after stopping the camera.
- Enforces safe ``VirtualMouse`` disarming on mode switch, stop, error, or shutdown.
- Emits throttled FPS telemetry and uses a bounded pending-frame gate to avoid
  unbounded Qt event queue growth on slower machines.
"""

from __future__ import annotations

import threading
import time
from typing import Any, Callable, List, Optional, Tuple

from src.core.feature_controller import FeatureController, FeatureMode
from src.core.logging_config import get_logger
from src.effects.flower_effects import FlowerEffects
from src.features.air_canvas import AirCanvas
from src.features.virtual_mouse import MouseBackend, VirtualMouse
from src.gestures.gesture_recognizer import GestureRecognizer
from src.tracking.face_detector import FaceDetector
from src.tracking.finger_counter import FingerCounter
from src.tracking.hand_identity import HandIdentityTracker
from src.tracking.hand_tracker import HandTracker

try:
    import cv2
    HAS_CV2 = True
except ImportError:  # pragma: no cover
    HAS_CV2 = False

try:
    from PySide6.QtCore import QObject, QThread, Signal
    from PySide6.QtGui import QImage
    HAS_PYSIDE = True
except ImportError:  # pragma: no cover
    HAS_PYSIDE = False

    class QThread:  # type: ignore
        pass

    class QObject:  # type: ignore
        pass

    def Signal(*args, **kwargs):  # type: ignore
        return None

from config.settings import (
    CAMERA_FRAME_HEIGHT,
    CAMERA_FRAME_WIDTH,
    CAMERA_PROBE_INDICES,
    DEFAULT_CAMERA_INDEX,
    TARGET_FPS,
)

_logger = get_logger("camera_manager")


class CameraWorker(QThread if HAS_PYSIDE else object):  # type: ignore
    """Background capture and feature-gated computer vision worker thread."""

    if HAS_PYSIDE:
        frame_ready = Signal(QImage)
        camera_started = Signal()
        camera_stopped = Signal()
        camera_error = Signal(str)
        hands_detected = Signal(int)
        fingers_counted = Signal(object)
        gesture_recognized = Signal(object)
        faces_detected = Signal(int)
        mouse_status_updated = Signal(object)
        fps_updated = Signal(float)
        feature_notice = Signal(str, bool)  # (message, is_warning)

    def __init__(
        self,
        camera_index: int = DEFAULT_CAMERA_INDEX,
        width: int = CAMERA_FRAME_WIDTH,
        height: int = CAMERA_FRAME_HEIGHT,
        fps: int = TARGET_FPS,
        feature_controller: Optional[FeatureController] = None,
        air_canvas: Optional[AirCanvas] = None,
        virtual_mouse: Optional[VirtualMouse] = None,
        hand_tracker: Optional[Any] = None,
        face_detector_factory: Optional[Callable[[], Any]] = None,
        capture_opener: Optional[Callable[[], Tuple[Optional[Any], Optional[Any]]]] = None,
        frame_ack: Optional[threading.Event] = None,
        parent: Optional[Any] = None,
    ) -> None:
        if HAS_PYSIDE:
            super().__init__(parent)
        self.camera_index = camera_index
        self.width = width
        self.height = height
        self.fps = max(1, int(fps))
        self._running = False
        self._stream_start_ns: int = 0
        self._logged_tracker_unavailable = False
        self._face_init_attempted = False
        self._last_mode_version = -1
        self._last_mode: Optional[FeatureMode] = None
        self._last_raw_frame_lock = threading.Lock()
        self._last_raw_frame: Optional[Any] = None

        # Bounded frame delivery gate: set when UI finishes consuming last frame
        self._frame_ack = frame_ack if frame_ack is not None else threading.Event()
        self._frame_ack.set()

        # Shared / injectable components
        self.feature_controller = feature_controller or FeatureController()
        self.hand_tracker = hand_tracker if hand_tracker is not None else HandTracker()
        self.hand_identity = HandIdentityTracker()
        self.finger_counter = FingerCounter()
        self.flower_effects = FlowerEffects()
        self.gesture_recognizer = GestureRecognizer()
        self.air_canvas = air_canvas if air_canvas is not None else AirCanvas(width=self.width, height=self.height)
        self.virtual_mouse = virtual_mouse if virtual_mouse is not None else VirtualMouse()
        self._face_detector_factory = face_detector_factory or FaceDetector
        self._capture_opener = capture_opener
        self.face_detector: Optional[Any] = None

        # FPS rolling measurement
        self._fps_window_start: float = 0.0
        self._fps_frame_count: int = 0

    def _emit_safe(self, sig_name: str, *args: Any) -> None:
        if not HAS_PYSIDE:
            return
        sig = getattr(self, sig_name, None)
        if sig is not None:
            sig.emit(*args)

    def _ensure_face_detector(self) -> Optional[Any]:
        """Lazy-initialize FaceDetector the first time Face Detection mode is used."""
        if self.face_detector is not None:
            return self.face_detector if getattr(self.face_detector, "is_available", False) else None
        if self._face_init_attempted:
            return None
        self._face_init_attempted = True
        try:
            detector = self._face_detector_factory()
            self.face_detector = detector
            if getattr(detector, "is_available", False):
                self._emit_safe("feature_notice", "Face detector ready — look toward the camera for your floral crown.", False)
                return detector
            err = getattr(detector, "error_message", None) or "Face detector unavailable."
            self._emit_safe("feature_notice", err, True)
            _logger.warning("FaceDetector unavailable: %s", err)
            return None
        except Exception as exc:
            err = f"Face detector initialization failed: {exc}"
            self._emit_safe("feature_notice", err, True)
            _logger.error("%s", err)
            return None

    def _open_camera_capture(self) -> Tuple[Optional[Any], Optional[Any]]:
        """Open camera device with DirectShow/default fallback and index probing."""
        if self._capture_opener is not None:
            return self._capture_opener()
        if not HAS_CV2:
            return None, None

        if self.camera_index < 0:
            indices_to_try = list(CAMERA_PROBE_INDICES)
        else:
            indices_to_try = [self.camera_index]
            if self.camera_index == 0:
                for fallback_idx in (1, 2):
                    if fallback_idx not in indices_to_try:
                        indices_to_try.append(fallback_idx)

        for idx in indices_to_try:
            for backend in (cv2.CAP_DSHOW, None):
                cap = None
                try:
                    cap = cv2.VideoCapture(idx) if backend is None else cv2.VideoCapture(idx, backend)
                    if not cap.isOpened():
                        cap.release()
                        continue
                    cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
                    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)
                    cap.set(cv2.CAP_PROP_FPS, self.fps)
                    for _ in range(8):
                        if not self._running:
                            cap.release()
                            return None, None
                        ret, frame = cap.read()
                        if ret and frame is not None:
                            _logger.info("Opened camera index=%s backend=%s shape=%s", idx, backend or "default", frame.shape)
                            return cap, frame
                        time.sleep(0.05)
                    cap.release()
                except Exception as exc:
                    _logger.debug("Camera open attempt failed (idx=%s, backend=%s): %s", idx, backend, exc)
                    if cap is not None:
                        try:
                            cap.release()
                        except Exception:
                            pass
        return None, None

    def get_latest_raw_frame(self) -> Optional[Any]:
        """Return a copy of the latest mirrored raw BGR frame (without overlays)."""
        with self._last_raw_frame_lock:
            return None if self._last_raw_frame is None else self._last_raw_frame.copy()

    def _on_mode_transition(self, new_mode: FeatureMode) -> None:
        """Reset mode-specific tracking/safety state on feature mode change."""
        prev_mode = self._last_mode
        self._last_mode = new_mode

        # Lift Air Canvas pen cleanly when leaving Air Canvas (keep strokes!)
        if prev_mode == FeatureMode.AIR_CANVAS and new_mode != FeatureMode.AIR_CANVAS:
            self.air_canvas.lift_pen()

        # Always disarm Virtual Mouse on any transition out of Virtual Mouse
        if prev_mode == FeatureMode.VIRTUAL_MOUSE and new_mode != FeatureMode.VIRTUAL_MOUSE:
            self.virtual_mouse.disarm("Disarmed (mode switched)")
            self._emit_safe("mouse_status_updated", self.virtual_mouse.get_status())

        # Clear stale telemetry from previous mode
        if new_mode == FeatureMode.FACE_DETECTION:
            self.gesture_recognizer.reset()
            self.hand_identity.reset()
            self.flower_effects.clear_particles()
            self._emit_safe("hands_detected", 0)
            self._emit_safe("fingers_counted", self.finger_counter.count_fingers([]))
            self._emit_safe("gesture_recognized", self.gesture_recognizer.recognize_all([]))
        else:
            self.flower_effects.reset_crown_smoothing()
            if self.face_detector is not None and hasattr(self.face_detector, "reset_tracking"):
                self.face_detector.reset_tracking()
            self._emit_safe("faces_detected", 0)

        if new_mode != FeatureMode.FLOWER_MAGIC:
            self.flower_effects.clear_particles()

        if new_mode == FeatureMode.VIRTUAL_MOUSE:
            self._emit_safe("mouse_status_updated", self.virtual_mouse.get_status())

    def _process_frame(self, frame: Any) -> Any:
        """Execute only the models and overlays required by the active FeatureMode."""
        snap = self.feature_controller.snapshot()
        caps = snap.capabilities

        if snap.version != self._last_mode_version:
            self._last_mode_version = snap.version
            self._on_mode_transition(snap.mode)

        # Save raw mirrored frame for explicit user PNG snapshot export
        with self._last_raw_frame_lock:
            self._last_raw_frame = frame.copy() if (caps.is_air_canvas and HAS_CV2 and frame is not None) else None

        elapsed_ns = time.monotonic_ns() - self._stream_start_ns
        timestamp_ms = max(1, elapsed_ns // 1_000_000)

        rgb_frame = None
        if (caps.needs_hands or caps.needs_faces) and HAS_CV2:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

        # ---------------- Face Detection Branch ----------------
        if caps.needs_faces:
            detector = self._ensure_face_detector()
            if detector is not None and rgb_frame is not None:
                try:
                    faces = detector.find_faces(rgb_frame, timestamp_ms)
                    self._emit_safe("faces_detected", len(faces))
                    if caps.draw_crown:
                        frame = self.flower_effects.apply_floral_crown(frame, faces)
                except Exception as exc:
                    _logger.error("Face pipeline error: %s", exc)
                    self._emit_safe("faces_detected", 0)
                    self.flower_effects.reset_crown_smoothing()
            else:
                self._emit_safe("faces_detected", 0)
                self.flower_effects.reset_crown_smoothing()

        # ---------------- Hand Perception Branch ----------------
        hands: List[Any] = []
        finger_result = None
        gesture_result = None

        if caps.needs_hands:
            if self.hand_tracker is not None and getattr(self.hand_tracker, "is_available", False) and rgb_frame is not None:
                try:
                    hands = self.hand_tracker.process_frame(rgb_frame, timestamp_ms)
                    hands = self.hand_identity.assign(hands)
                    self._emit_safe("hands_detected", len(hands))

                    if caps.needs_finger_count:
                        finger_result = self.finger_counter.count_fingers(hands)
                        self._emit_safe("fingers_counted", finger_result)

                    if caps.needs_gestures:
                        gesture_result = self.gesture_recognizer.recognize_all(hands, finger_result=finger_result)
                        self._emit_safe("gesture_recognized", gesture_result)
                except Exception as exc:
                    _logger.error("Hand pipeline error: %s", exc)
                    self._emit_safe("hands_detected", 0)
                    if caps.needs_finger_count:
                        self._emit_safe("fingers_counted", self.finger_counter.count_fingers([]))
                    if caps.needs_gestures:
                        self.gesture_recognizer.reset()
                        self._emit_safe("gesture_recognized", self.gesture_recognizer.recognize_all([]))
            else:
                if not self._logged_tracker_unavailable:
                    self._logged_tracker_unavailable = True
                    err = getattr(self.hand_tracker, "error_message", None) or "HandTracker not initialized"
                    _logger.warning("Hand tracking unavailable: %s", err)
                    self._emit_safe("feature_notice", f"Hand tracking unavailable: {err}", True)
                self._emit_safe("hands_detected", 0)
                if caps.needs_finger_count:
                    self._emit_safe("fingers_counted", self.finger_counter.count_fingers([]))
                if caps.needs_gestures:
                    self.gesture_recognizer.reset()
                    self._emit_safe("gesture_recognized", self.gesture_recognizer.recognize_all([]))

        # ---------------- Feature Overlays (Mutually Coherent) ----------------
        if caps.draw_skeleton and hands and self.hand_tracker is not None:
            frame = self.hand_tracker.draw_landmarks(frame, hands)

        if caps.is_air_canvas:
            # Exclusive interactive drawing mode (no mouse, no fingertip flowers covering nib)
            frame = self.air_canvas.process_frame(
                frame, hands, finger_result, draw_cursor=True
            )
        elif caps.is_virtual_mouse:
            # Exclusive interactive mouse mode (never draws on Air Canvas)
            frame, mouse_status = self.virtual_mouse.process_frame(
                frame, hands, draw_overlay=True
            )
            self._emit_safe("mouse_status_updated", mouse_status)
        else:
            if caps.draw_flowers and hands:
                frame = self.flower_effects.apply_fingertip_blossoms(frame, hands, finger_result)
            if caps.draw_particles:
                frame = self.flower_effects.apply_petal_particles(
                    frame,
                    detected_hands=hands,
                    finger_result=finger_result,
                    gesture_result=gesture_result,
                    intensity=snap.magic_intensity,
                )

        return frame

    # Backwards-compatible alias referenced by older tests
    def _process_hand_tracking(self, frame: Any) -> Any:
        return self._process_frame(frame)

    def _update_fps(self) -> None:
        now = time.monotonic()
        if self._fps_window_start == 0.0:
            self._fps_window_start = now
            self._fps_frame_count = 0
        self._fps_frame_count += 1
        elapsed = now - self._fps_window_start
        if elapsed >= 0.5:
            fps = self._fps_frame_count / elapsed
            self._emit_safe("fps_updated", fps)
            self._fps_window_start = now
            self._fps_frame_count = 0

    def _emit_frame(self, frame: Any) -> None:
        """Convert BGR OpenCV frame to RGB QImage copy and emit if UI isn't backed up."""
        if not HAS_PYSIDE or not HAS_CV2 or frame is None:
            return
        # Drop frame if the previous frame has not yet been consumed by the GUI
        if not self._frame_ack.is_set():
            return
        try:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            h, w, ch = rgb_frame.shape
            bytes_per_line = ch * w
            q_img = QImage(
                rgb_frame.data,
                w,
                h,
                bytes_per_line,
                QImage.Format.Format_RGB888,
            ).copy()
            self._frame_ack.clear()
            self.frame_ready.emit(q_img)
        except Exception as exc:
            self._frame_ack.set()
            _logger.debug("Frame emission error: %s", exc)

    def run(self) -> None:
        """Main capture loop executed on the background thread."""
        self._running = True
        self._fps_window_start = 0.0
        self._fps_frame_count = 0

        if not HAS_CV2 and self._capture_opener is None:
            self._emit_safe(
                "camera_error",
                "OpenCV (cv2) is not installed in the active environment.\n"
                "Install dependencies with: pip install -r requirements.txt",
            )
            self._emit_safe("camera_stopped")
            self._running = False
            return

        cap = None
        try:
            cap, frame = self._open_camera_capture()
            if not self._running:
                return

            if cap is None or frame is None:
                self._emit_safe(
                    "camera_error",
                    f"Could not open camera device (selection: {self.camera_index}).\n"
                    "Verify the webcam is connected, Windows camera permissions are enabled "
                    "(Settings > Privacy & security > Camera), and no other app is using it.",
                )
                return

            self._stream_start_ns = time.monotonic_ns()
            self._emit_safe("camera_started")

            frame_delay = 1.0 / max(1, self.fps)

            if HAS_CV2:
                frame = cv2.flip(frame, 1)
            frame = self._process_frame(frame)
            self._update_fps()
            self._emit_frame(frame)

            while self._running:
                loop_start = time.monotonic()
                ret, frame = cap.read()
                if not self._running:
                    break
                if not ret or frame is None:
                    if self._running:
                        self._emit_safe(
                            "camera_error",
                            "Camera feed disconnected or frame stream interrupted.",
                        )
                    break

                if HAS_CV2:
                    frame = cv2.flip(frame, 1)
                frame = self._process_frame(frame)
                self._update_fps()
                self._emit_frame(frame)

                elapsed = time.monotonic() - loop_start
                sleep_duration = frame_delay - elapsed
                if sleep_duration > 0:
                    time.sleep(sleep_duration)

        except Exception as exc:
            _logger.exception("Unhandled camera worker exception")
            self._emit_safe("camera_error", f"Camera capture error: {exc}")
        finally:
            self._running = False
            self._cleanup(cap)
            self._emit_safe("camera_stopped")

    def _cleanup(self, cap: Optional[Any]) -> None:
        """Guarantee safe hardware release and tracking/input reset."""
        self.virtual_mouse.disarm("Disarmed (camera stopped)")
        self.air_canvas.lift_pen()
        self.hand_identity.reset()
        self.gesture_recognizer.reset()
        self.flower_effects.reset_crown_smoothing()
        self.flower_effects.clear_particles()
        self._frame_ack.set()

        if self.hand_tracker is not None:
            try:
                self.hand_tracker.close()
            except Exception:
                pass
        if self.face_detector is not None:
            try:
                self.face_detector.close()
            except Exception:
                pass
        if cap is not None:
            try:
                cap.release()
            except Exception:
                pass

    def stop(self) -> None:
        """Signal loop termination, disarm mouse immediately, and wait for exit."""
        self._running = False
        self.virtual_mouse.disarm("Disarmed (camera stopping)")
        self._frame_ack.set()
        if HAS_PYSIDE and isinstance(self, QThread) and self.isRunning():
            if not self.wait(2500):
                self.quit()
                self.wait(1000)


class CameraManager(QObject if HAS_PYSIDE else object):  # type: ignore
    """High-level camera lifecycle and feature pipeline controller for the Qt UI."""

    if HAS_PYSIDE:
        frame_ready = Signal(QImage)
        camera_started = Signal()
        camera_stopped = Signal()
        camera_error = Signal(str)
        hands_detected = Signal(int)
        fingers_counted = Signal(object)
        gesture_recognized = Signal(object)
        faces_detected = Signal(int)
        mouse_status_updated = Signal(object)
        fps_updated = Signal(float)
        feature_notice = Signal(str, bool)

    def __init__(
        self,
        camera_index: int = -1,  # Auto-probe (0 -> 1 -> 2)
        width: int = CAMERA_FRAME_WIDTH,
        height: int = CAMERA_FRAME_HEIGHT,
        fps: int = TARGET_FPS,
        mouse_backend: Optional[MouseBackend] = None,
        parent: Optional[Any] = None,
    ) -> None:
        if HAS_PYSIDE:
            super().__init__(parent)
        self.camera_index = camera_index
        self.width = width
        self.height = height
        self.fps = fps
        self.feature_controller = FeatureController(FeatureMode.HAND_TRACKING)
        # Persistent AirCanvas survives mode changes and camera stop/restart
        self.air_canvas = AirCanvas(width=width, height=height)
        self.virtual_mouse = VirtualMouse(backend=mouse_backend)
        self._frame_ack = threading.Event()
        self._frame_ack.set()
        self._worker: Optional[CameraWorker] = None

    @property
    def is_running(self) -> bool:
        return self._worker is not None and self._worker.isRunning() if HAS_PYSIDE else False

    def acknowledge_frame(self) -> None:
        """Called by the GUI after rendering a frame to unlock the next emit."""
        self._frame_ack.set()

    def set_camera_config(self, camera_index: int, width: int, height: int) -> None:
        """Update target camera device index and capture resolution."""
        self.camera_index = int(camera_index)
        self.width = int(width)
        self.height = int(height)

    def start(self) -> bool:
        if not HAS_PYSIDE:
            return False
        if self.is_running:
            return True

        self._frame_ack.set()
        self._worker = CameraWorker(
            camera_index=self.camera_index,
            width=self.width,
            height=self.height,
            fps=self.fps,
            feature_controller=self.feature_controller,
            air_canvas=self.air_canvas,
            virtual_mouse=self.virtual_mouse,
            frame_ack=self._frame_ack,
        )

        self._worker.frame_ready.connect(self._on_frame_ready)
        self._worker.camera_started.connect(self._on_camera_started)
        self._worker.camera_stopped.connect(self._on_camera_stopped)
        self._worker.camera_error.connect(self._on_camera_error)
        self._worker.hands_detected.connect(self._on_hands_detected)
        self._worker.fingers_counted.connect(self._on_fingers_counted)
        self._worker.gesture_recognized.connect(self._on_gesture_recognized)
        self._worker.faces_detected.connect(self._on_faces_detected)
        self._worker.mouse_status_updated.connect(self._on_mouse_status_updated)
        self._worker.fps_updated.connect(self._on_fps_updated)
        self._worker.feature_notice.connect(self._on_feature_notice)

        self._worker.start()
        return True

    def stop(self) -> None:
        self.virtual_mouse.disarm("Disarmed (camera stopped)")
        worker = self._worker
        if worker is not None:
            self._worker = None
            worker.stop()
        if HAS_PYSIDE:
            self.camera_stopped.emit()
            self.mouse_status_updated.emit(self.virtual_mouse.get_status())

    # Signal forwarders
    def _on_frame_ready(self, q_img: QImage) -> None:
        if HAS_PYSIDE:
            self.frame_ready.emit(q_img)

    def _on_camera_started(self) -> None:
        if HAS_PYSIDE:
            self.camera_started.emit()

    def _on_camera_stopped(self) -> None:
        if HAS_PYSIDE and self._worker is not None:
            self._worker = None
            self.camera_stopped.emit()

    def _on_camera_error(self, message: str) -> None:
        self.virtual_mouse.disarm("Disarmed (camera error)")
        if HAS_PYSIDE:
            self.camera_error.emit(message)
            self.mouse_status_updated.emit(self.virtual_mouse.get_status())

    def _on_hands_detected(self, count: int) -> None:
        if HAS_PYSIDE:
            self.hands_detected.emit(count)

    def _on_fingers_counted(self, result: Any) -> None:
        if HAS_PYSIDE:
            self.fingers_counted.emit(result)

    def _on_gesture_recognized(self, result: Any) -> None:
        if HAS_PYSIDE:
            self.gesture_recognized.emit(result)

    def _on_faces_detected(self, count: int) -> None:
        if HAS_PYSIDE:
            self.faces_detected.emit(count)

    def _on_mouse_status_updated(self, status: Any) -> None:
        if HAS_PYSIDE:
            self.mouse_status_updated.emit(status)

    def _on_fps_updated(self, fps: float) -> None:
        if HAS_PYSIDE:
            self.fps_updated.emit(fps)

    def _on_feature_notice(self, message: str, is_warning: bool) -> None:
        if HAS_PYSIDE:
            self.feature_notice.emit(message, is_warning)

    # ------------------------------------------------------------------
    # Feature Mode & Effect Controls (Thread-Safe)
    # ------------------------------------------------------------------

    def set_feature_mode(self, mode_or_id: FeatureMode | str) -> FeatureMode:
        new_mode, changed = self.feature_controller.set_mode(mode_or_id)
        if changed:
            self.virtual_mouse.disarm("Disarmed (mode switched)")
            self.air_canvas.lift_pen()
            if HAS_PYSIDE:
                self.mouse_status_updated.emit(self.virtual_mouse.get_status())
        return new_mode

    def set_magic_intensity(self, intensity: float) -> None:
        self.feature_controller.set_magic_intensity(intensity)

    def clear_particles(self) -> None:
        worker = self._worker
        if worker is not None and worker.flower_effects is not None:
            worker.flower_effects.clear_particles()

    # Air Canvas controls (thread-safe command queue)
    def canvas_set_color(self, color_index: int) -> None:
        self.air_canvas.enqueue_color(color_index)

    def canvas_set_brush_thickness(self, thickness: int) -> None:
        self.air_canvas.enqueue_brush_thickness(thickness)

    def canvas_clear(self) -> None:
        self.air_canvas.enqueue_clear()

    def export_canvas_png(self, file_path: str, include_camera: bool = False) -> None:
        bg = None
        if include_camera and self._worker is not None:
            bg = self._worker.get_latest_raw_frame()
        self.air_canvas.export_png(file_path, background_bgr=bg)

    # Virtual Mouse controls
    def mouse_set_dry_run(self, enabled: bool) -> None:
        self.virtual_mouse.set_dry_run(enabled)
        if HAS_PYSIDE:
            self.mouse_status_updated.emit(self.virtual_mouse.get_status())

    def mouse_set_sensitivity(self, value: float) -> None:
        self.virtual_mouse.set_sensitivity(value)

    def mouse_request_arm(self) -> None:
        self.virtual_mouse.request_arm()
        if HAS_PYSIDE:
            self.mouse_status_updated.emit(self.virtual_mouse.get_status())

    def mouse_disarm(self, reason: str = "Disarmed by user") -> None:
        self.virtual_mouse.disarm(reason)
        if HAS_PYSIDE:
            self.mouse_status_updated.emit(self.virtual_mouse.get_status())

    def mouse_emergency_stop(self) -> None:
        self.virtual_mouse.emergency_stop()
        if HAS_PYSIDE:
            self.mouse_status_updated.emit(self.virtual_mouse.get_status())

    def read_frame(self) -> Tuple[bool, Optional[Any]]:
        """Fetch a single frame directly (synchronous helper for debugging)."""
        if not HAS_CV2:
            return False, None
        idx = 0 if self.camera_index < 0 else self.camera_index
        cap = cv2.VideoCapture(idx)
        if not cap.isOpened():
            return False, None
        ret, frame = cap.read()
        cap.release()
        return ret, frame
