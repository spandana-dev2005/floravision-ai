"""FloraVision AI - Camera Manager & Threaded Video Capture.

Manages OpenCV VideoCapture lifecycle, background frame polling,
FPS pacing, MediaPipe hand tracking integration, and conversion to Qt QImage.
"""

import sys
import time
from typing import Optional, Tuple, Any

try:
    import cv2
    HAS_CV2 = True
except ImportError:
    HAS_CV2 = False

try:
    from PySide6.QtCore import QThread, Signal, QObject
    from PySide6.QtGui import QImage
    HAS_PYSIDE = True
except ImportError:
    HAS_PYSIDE = False
    # Fallback dummy class if PySide6 is not in the environment
    class QThread:  # type: ignore
        pass

    class QObject:  # type: ignore
        pass

    def Signal(*args, **kwargs):  # type: ignore
        return None

from config.settings import (
    DEFAULT_CAMERA_INDEX,
    CAMERA_FRAME_WIDTH,
    CAMERA_FRAME_HEIGHT,
    TARGET_FPS,
)
from src.tracking.hand_tracker import HandTracker
from src.tracking.finger_counter import FingerCounter, FrameFingerResult
from src.effects.flower_effects import FlowerEffects
from src.gestures.gesture_recognizer import GestureRecognizer
from src.features.air_canvas import AirCanvas


class CameraWorker(QThread if HAS_PYSIDE else object):  # type: ignore
    """Dedicated background thread for capturing OpenCV webcam frames and running hand perception.
    
    Prevents webcam initialization delays, frame polling, MediaPipe inference,
    and geometric finger counting from blocking the Qt main user interface thread.
    """

    if HAS_PYSIDE:
        frame_ready = Signal(QImage)
        camera_started = Signal()
        camera_stopped = Signal()
        camera_error = Signal(str)
        hands_detected = Signal(int)
        fingers_counted = Signal(object)
        gesture_recognized = Signal(object)

    def __init__(
        self,
        camera_index: int = DEFAULT_CAMERA_INDEX,
        width: int = CAMERA_FRAME_WIDTH,
        height: int = CAMERA_FRAME_HEIGHT,
        fps: int = TARGET_FPS,
        parent: Optional[Any] = None,
    ) -> None:
        if HAS_PYSIDE:
            super().__init__(parent)
        self.camera_index = camera_index
        self.width = width
        self.height = height
        self.fps = fps
        self._running = False
        self._logged_tracker_unavailable = False
        self._stream_start_ns: int = 0  # monotonic_ns() when camera confirmed open
        self.hand_tracker = HandTracker()
        self.finger_counter = FingerCounter()
        self.flower_effects = FlowerEffects()
        self.gesture_recognizer = GestureRecognizer()
        self.air_canvas = AirCanvas(width=self.width, height=self.height)

    def _open_camera_capture(self) -> Tuple[Optional[Any], Optional[Any]]:
        """Attempt to open camera device with DirectShow/default backends and index fallback.
        
        Tries:
        1. Configured camera index with DirectShow (cv2.CAP_DSHOW) on Windows.
        2. Configured camera index with default backend.
        3. Index 1 fallback if index 0 fails (handles Windows Hello IR sensor conflicts).
        Includes warm-up retry loop to allow webcam auto-exposure and frame buffers to spin up.
        
        Returns:
            Tuple of (VideoCapture object or None, initial valid frame or None).
        """
        if not HAS_CV2:
            return None, None

        indices_to_try = [self.camera_index]
        if self.camera_index == 0:
            indices_to_try.append(1)

        for idx in indices_to_try:
            # Attempt A: DirectShow backend on Windows
            cap = None
            try:
                cap = cv2.VideoCapture(idx, cv2.CAP_DSHOW)
                if cap.isOpened():
                    cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
                    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)
                    cap.set(cv2.CAP_PROP_FPS, self.fps)
                    # Warm-up retry loop: many laptop webcams need 100-300ms to produce first frame
                    for _ in range(8):
                        if not self._running:
                            cap.release()
                            return None, None
                        ret, frame = cap.read()
                        if ret and frame is not None:
                            return cap, frame
                        time.sleep(0.05)
                    cap.release()
            except Exception:
                if cap is not None:
                    try:
                        cap.release()
                    except Exception:
                        pass

            # Attempt B: Default backend (MSMF / OS default)
            cap = None
            try:
                cap = cv2.VideoCapture(idx)
                if cap.isOpened():
                    cap.set(cv2.CAP_PROP_FRAME_WIDTH, self.width)
                    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, self.height)
                    cap.set(cv2.CAP_PROP_FPS, self.fps)
                    for _ in range(8):
                        if not self._running:
                            cap.release()
                            return None, None
                        ret, frame = cap.read()
                        if ret and frame is not None:
                            return cap, frame
                        time.sleep(0.05)
                    cap.release()
            except Exception:
                if cap is not None:
                    try:
                        cap.release()
                    except Exception:
                        pass

        return None, None

    def run(self) -> None:
        """Background thread execution loop with MediaPipe perception pipeline."""
        self._running = True

        if not HAS_CV2:
            if HAS_PYSIDE:
                self.camera_error.emit(
                    "OpenCV (cv2) is not installed in the current Python environment.\n"
                    "Please install dependencies with: pip install -r requirements.txt"
                )
                self.camera_stopped.emit()
            self._running = False
            return

        cap = None
        try:
            cap, frame = self._open_camera_capture()

            if not self._running:
                return

            if cap is None or frame is None:
                if HAS_PYSIDE:
                    self.camera_error.emit(
                        f"Could not open camera device (Indices {self.camera_index}/1).\n"
                        "Please verify that your webcam is plugged in, camera permissions are enabled "
                        "in Windows Settings > Privacy & security > Camera, and no other app is using it."
                    )
                return

            # Camera is confirmed open and frames are actively received
            self._stream_start_ns = time.monotonic_ns()
            if HAS_PYSIDE:
                self.camera_started.emit()

            frame_delay = 1.0 / max(1, self.fps)

            # Process initial frame: mirror horizontally for natural user perception
            frame = cv2.flip(frame, 1)
            frame = self._process_hand_tracking(frame)
            self._emit_frame(frame)

            # Continuous streaming loop
            while self._running:
                loop_start = time.time()
                ret, frame = cap.read()
                if not self._running:
                    break

                if not ret or frame is None:
                    if self._running and HAS_PYSIDE:
                        self.camera_error.emit("Camera feed disconnected or frame stream interrupted.")
                    break

                # Mirror horizontally for natural webcam selfie view
                frame = cv2.flip(frame, 1)

                # Run real-time hand perception and landmark rendering
                frame = self._process_hand_tracking(frame)

                self._emit_frame(frame)

                # Maintain target framerate pacing
                elapsed = time.time() - loop_start
                sleep_duration = frame_delay - elapsed
                if sleep_duration > 0:
                    time.sleep(sleep_duration)

        except Exception as exc:
            if HAS_PYSIDE:
                self.camera_error.emit(f"Camera capture error: {str(exc)}")
        finally:
            self._running = False
            # Clean up MediaPipe graph resources safely
            if self.hand_tracker is not None:
                try:
                    self.hand_tracker.close()
                except Exception:
                    pass
            if cap is not None:
                try:
                    cap.release()
                except Exception:
                    pass
            if HAS_PYSIDE:
                self.camera_stopped.emit()

    def _process_hand_tracking(self, frame: Any) -> Any:
        """Run MediaPipe hand tracking, draw landmarks, and calculate finger counts."""
        if self.hand_tracker is not None and self.hand_tracker.is_available:
            try:
                # Compute monotonically-increasing frame timestamp for VIDEO mode
                elapsed_ns = time.monotonic_ns() - self._stream_start_ns
                timestamp_ms = max(1, elapsed_ns // 1_000_000)

                # Convert BGR to RGB for MediaPipe inference
                rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                hands = self.hand_tracker.process_frame(rgb_frame, timestamp_ms)
                count = len(hands)
                if HAS_PYSIDE:
                    self.hands_detected.emit(count)
                if count > 0:
                    frame = self.hand_tracker.draw_landmarks(frame, hands)

                # Re-use detected hands to count fingers without redundant inference
                finger_result = None
                if self.finger_counter is not None:
                    finger_result = self.finger_counter.count_fingers(hands)
                    if HAS_PYSIDE:
                        self.fingers_counted.emit(finger_result)

                # Gesture recognition — runs after finger counting, no extra inference
                if self.gesture_recognizer is not None:
                    gesture_result = self.gesture_recognizer.recognize_all(hands)
                    if HAS_PYSIDE:
                        self.gesture_recognized.emit(gesture_result)

                # Air Canvas overlay — draw from index fingertip on persistent BGRA canvas
                if self.air_canvas is not None:
                    frame = self.air_canvas.process_frame(frame, hands, finger_result)

                # Flower overlay: draw blossoms on raised fingertips
                if count > 0 and self.flower_effects is not None:
                    frame = self.flower_effects.apply_fingertip_blossoms(
                        frame, hands, finger_result
                    )
            except Exception as exc:
                print(f"[CameraWorker] Error during hand tracking pipeline: {exc}", file=sys.stderr)
                if HAS_PYSIDE:
                    self.hands_detected.emit(0)
                    if self.finger_counter is not None:
                        self.fingers_counted.emit(self.finger_counter.count_fingers([]))
        else:
            if not self._logged_tracker_unavailable:
                self._logged_tracker_unavailable = True
                err = self.hand_tracker.error_message if self.hand_tracker else "HandTracker not initialized"
                print(f"[CameraWorker] Hand tracking unavailable: {err}", file=sys.stderr)
            if HAS_PYSIDE:
                self.hands_detected.emit(0)
                if self.finger_counter is not None:
                    self.fingers_counted.emit(self.finger_counter.count_fingers([]))
        return frame

    def _emit_frame(self, frame: Any) -> None:
        """Convert BGR OpenCV frame to RGB QImage and emit."""
        if not HAS_PYSIDE or not HAS_CV2:
            return

        try:
            # Convert BGR (OpenCV default) to RGB
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            h, w, ch = rgb_frame.shape
            bytes_per_line = ch * w
            # Copy data buffer to avoid referencing garbage-collected numpy memory
            q_img = QImage(
                rgb_frame.data,
                w,
                h,
                bytes_per_line,
                QImage.Format.Format_RGB888,
            ).copy()
            self.frame_ready.emit(q_img)
        except Exception:
            pass

    def stop(self) -> None:
        """Signal the capture loop to terminate and await thread completion."""
        self._running = False
        if HAS_PYSIDE and isinstance(self, QThread) and self.isRunning():
            if not self.wait(2000):
                self.quit()
                self.wait(1000)


class CameraManager(QObject if HAS_PYSIDE else object):  # type: ignore
    """High-level camera management interface for the FloraVision desktop UI."""

    if HAS_PYSIDE:
        frame_ready = Signal(QImage)
        camera_started = Signal()
        camera_stopped = Signal()
        camera_error = Signal(str)
        hands_detected = Signal(int)
        fingers_counted = Signal(object)
        gesture_recognized = Signal(object)

    def __init__(
        self,
        camera_index: int = DEFAULT_CAMERA_INDEX,
        parent: Optional[Any] = None,
    ) -> None:
        if HAS_PYSIDE:
            super().__init__(parent)
        self.camera_index = camera_index
        self._worker: Optional[CameraWorker] = None

    @property
    def is_running(self) -> bool:
        """Return True if background camera capture thread is currently running."""
        return self._worker is not None and self._worker.isRunning() if HAS_PYSIDE else False

    def start(self) -> bool:
        """Launch background camera worker thread."""
        if not HAS_PYSIDE:
            return False

        if self.is_running:
            return True

        self._worker = CameraWorker(
            camera_index=self.camera_index,
            width=CAMERA_FRAME_WIDTH,
            height=CAMERA_FRAME_HEIGHT,
            fps=TARGET_FPS,
        )

        # Connect worker signals to manager signals
        self._worker.frame_ready.connect(self._on_frame_ready)
        self._worker.camera_started.connect(self._on_camera_started)
        self._worker.camera_stopped.connect(self._on_camera_stopped)
        self._worker.camera_error.connect(self._on_camera_error)
        self._worker.hands_detected.connect(self._on_hands_detected)
        self._worker.fingers_counted.connect(self._on_fingers_counted)
        self._worker.gesture_recognized.connect(self._on_gesture_recognized)

        self._worker.start()
        return True

    def stop(self) -> None:
        """Safely stop and clean up camera worker thread."""
        worker = self._worker
        if worker is not None:
            self._worker = None
            worker.stop()
        if HAS_PYSIDE:
            self.camera_stopped.emit()

    def _on_frame_ready(self, q_img: QImage) -> None:
        if HAS_PYSIDE:
            self.frame_ready.emit(q_img)

    def _on_camera_started(self) -> None:
        if HAS_PYSIDE:
            self.camera_started.emit()

    def _on_camera_stopped(self) -> None:
        # Emit if worker stopped asynchronously (e.g. device error or disconnection)
        if HAS_PYSIDE and self._worker is not None:
            self._worker = None
            self.camera_stopped.emit()

    def _on_camera_error(self, message: str) -> None:
        if HAS_PYSIDE:
            self.camera_error.emit(message)

    def _on_hands_detected(self, count: int) -> None:
        if HAS_PYSIDE:
            self.hands_detected.emit(count)

    def _on_fingers_counted(self, result: Any) -> None:
        if HAS_PYSIDE:
            self.fingers_counted.emit(result)

    def _on_gesture_recognized(self, result: Any) -> None:
        if HAS_PYSIDE:
            self.gesture_recognized.emit(result)

    # ------------------------------------------------------------------
    # Air Canvas controls (thread-safe: only touches AirCanvas state)
    # ------------------------------------------------------------------

    @property
    def air_canvas(self) -> Optional[Any]:
        """Return the active AirCanvas instance, or None when camera is not running."""
        if self._worker is not None:
            return getattr(self._worker, "air_canvas", None)
        return None

    def canvas_set_color(self, color_index: int) -> None:
        """Change the active drawing color on the air canvas."""
        canvas = self.air_canvas
        if canvas is not None:
            canvas.set_color_by_index(color_index)

    def canvas_clear(self) -> None:
        """Clear all strokes on the air canvas."""
        canvas = self.air_canvas
        if canvas is not None:
            canvas.clear()

    def read_frame(self) -> Tuple[bool, Optional[Any]]:
        """Fetch a single frame directly (synchronous helper for testing/debugging)."""
        if not HAS_CV2:
            return False, None
        cap = cv2.VideoCapture(self.camera_index)
        if not cap.isOpened():
            return False, None
        ret, frame = cap.read()
        cap.release()
        return ret, frame

