"""FloraVision AI - Face Detector (MediaPipe Tasks API).

Detects facial bounding boxes using the MediaPipe BlazeFace short-range model
via the modern Tasks API (mediapipe >= 1.0.0). Returns normalised bounding
boxes and the top-of-head pixel coordinate required to anchor floral crowns.

Design notes:
- VIDEO running mode for temporal tracking across frames.
- Strictly monotonically-increasing timestamp fed from the caller.
- Auto-downloads the model asset on first run if absent.
- Returns an empty list when no faces are detected (crown not drawn).
"""

import os
import sys
import urllib.request
from dataclasses import dataclass, field
from typing import List, Optional, Any

try:
    import numpy as np
    HAS_NUMPY = True
except ImportError:
    HAS_NUMPY = False

try:
    import mediapipe as mp
    HAS_MEDIAPIPE = True
except ImportError:
    HAS_MEDIAPIPE = False


# ---------------------------------------------------------------------------
# Public data types
# ---------------------------------------------------------------------------

@dataclass
class FaceBox:
    """Normalised bounding box and derived crown anchor for one detected face."""
    # Normalised bounding box coordinates [0.0, 1.0]
    x_min: float = 0.0
    y_min: float = 0.0
    x_max: float = 0.0
    y_max: float = 0.0
    score: float = 1.0

    # Pixel-space pixel coordinates derived from image dimensions
    x_min_px: int = 0
    y_min_px: int = 0
    x_max_px: int = 0
    y_max_px: int = 0

    @property
    def center_x_norm(self) -> float:
        return (self.x_min + self.x_max) / 2.0

    @property
    def width_norm(self) -> float:
        return self.x_max - self.x_min

    @property
    def height_norm(self) -> float:
        return self.y_max - self.y_min

    def crown_anchor_px(self, img_w: int, img_h: int) -> tuple:
        """Return the crown centre (cx, cy) in pixel space.

        The crown should sit above the forehead.
        Estimated top of head: y_min - 10% of bounding box height above the box.
        Crown horizontal center: horizontal center of the bounding box.
        """
        cx = (self.x_min_px + self.x_max_px) // 2
        head_h = max(self.y_max_px - self.y_min_px, 1)
        # Place crown ~25% of the face height above the bounding box top
        cy = max(0, self.y_min_px - int(head_h * 0.25))
        return cx, cy

    def face_width_px(self) -> int:
        return max(1, self.x_max_px - self.x_min_px)


# ---------------------------------------------------------------------------
# Detector
# ---------------------------------------------------------------------------

class FaceDetector:
    """Detects facial bounding boxes using the MediaPipe FaceDetector Tasks API.

    Supports VIDEO running mode with strictly monotonically-increasing
    timestamps so MediaPipe can apply temporal smoothing across frames.
    """

    MODEL_URL = (
        "https://storage.googleapis.com/mediapipe-models/"
        "face_detector/blaze_face_short_range/float16/1/"
        "blaze_face_short_range.tflite"
    )
    MODEL_FILENAME = "blaze_face_short_range.tflite"

    def __init__(self, min_detection_confidence: float = 0.5) -> None:
        self.min_detection_confidence = min_detection_confidence
        self.detector = None
        self.backend: str = "none"
        self.error_message: Optional[str] = None
        self._frame_timestamp_ms: int = 0

        if not HAS_MEDIAPIPE:
            self.error_message = (
                "MediaPipe is not installed. "
                "Install it using: pip install mediapipe"
            )
            print(f"[FaceDetector] ERROR: {self.error_message}", file=sys.stderr)
            return

        self._init_tasks_backend()

    # ------------------------------------------------------------------
    # Initialisation
    # ------------------------------------------------------------------

    def _init_tasks_backend(self) -> None:
        """Initialise the MediaPipe Tasks FaceDetector in VIDEO mode."""
        try:
            from mediapipe.tasks.python import BaseOptions
            from mediapipe.tasks.python.vision import (
                FaceDetector as _FaceDetector,
                FaceDetectorOptions,
                RunningMode,
            )

            # Fix: PySide6 (Python 3.15) replaces concurrent.futures.ThreadPoolExecutor
            # with a lazy_import wrapper — restore the real class before Tasks API init.
            try:
                import concurrent.futures
                import concurrent.futures.thread as _cft
                if not isinstance(concurrent.futures.ThreadPoolExecutor, type):
                    concurrent.futures.ThreadPoolExecutor = _cft.ThreadPoolExecutor
            except Exception:
                pass

            model_path = self._ensure_model()
            if model_path is None:
                return

            options = FaceDetectorOptions(
                base_options=BaseOptions(model_asset_path=model_path),
                running_mode=RunningMode.VIDEO,
                min_detection_confidence=self.min_detection_confidence,
            )
            self.detector = _FaceDetector.create_from_options(options)
            self.backend = "tasks"
            print(
                f"[FaceDetector] Initialized MediaPipe FaceDetector (Tasks VIDEO mode, "
                f"model: {os.path.basename(model_path)})"
            )
        except Exception as exc:
            self.error_message = f"FaceDetector Tasks init failed: {exc}"
            print(f"[FaceDetector] ERROR: {self.error_message}", file=sys.stderr)

    def _ensure_model(self) -> Optional[str]:
        """Resolve or download the BlazeFace model asset file.

        Returns the absolute path to the model, or None on failure.
        """
        project_root = os.path.dirname(
            os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        )
        model_dir = os.path.join(project_root, "assets", "models")
        os.makedirs(model_dir, exist_ok=True)
        model_path = os.path.join(model_dir, self.MODEL_FILENAME)

        if os.path.exists(model_path) and os.path.getsize(model_path) > 10_000:
            return model_path

        # Model absent or truncated — download it
        try:
            print(f"[FaceDetector] Downloading BlazeFace model to {model_path} ...")
            urllib.request.urlretrieve(self.MODEL_URL, model_path)
            print("[FaceDetector] Model downloaded successfully.")
            return model_path
        except Exception as exc:
            self.error_message = f"Failed to download face detection model: {exc}"
            print(f"[FaceDetector] ERROR: {self.error_message}", file=sys.stderr)
            return None

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    @property
    def is_available(self) -> bool:
        """True when detector is initialised and ready for inference."""
        return self.detector is not None

    def find_faces(
        self,
        rgb_frame: Any,
        timestamp_ms: Optional[int] = None,
    ) -> List[FaceBox]:
        """Detect faces in an RGB frame and return bounding boxes.

        Args:
            rgb_frame:    NumPy RGB uint8 array (HxWx3).
            timestamp_ms: Monotonically-increasing frame timestamp in milliseconds.
                          Auto-increments if None.

        Returns:
            List of FaceBox objects, one per detected face.
        """
        if not self.is_available or rgb_frame is None:
            return []

        h, w = rgb_frame.shape[:2]

        # Advance monotonically-increasing timestamp
        if timestamp_ms is not None:
            if timestamp_ms > self._frame_timestamp_ms:
                self._frame_timestamp_ms = timestamp_ms
            else:
                self._frame_timestamp_ms += 1
        else:
            self._frame_timestamp_ms += 33  # assume ~30 fps

        try:
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            results = self.detector.detect_for_video(mp_image, self._frame_timestamp_ms)

            if not results or not results.detections:
                return []

            faces: List[FaceBox] = []
            for det in results.detections:
                # Score
                score = 1.0
                if det.categories:
                    score = det.categories[0].score

                if score < self.min_detection_confidence:
                    continue

                # Bounding box (normalised)
                bbox = det.bounding_box
                # MediaPipe gives origin_x, origin_y, width, height in pixels
                x_min_px = max(0, bbox.origin_x)
                y_min_px = max(0, bbox.origin_y)
                x_max_px = min(w - 1, bbox.origin_x + bbox.width)
                y_max_px = min(h - 1, bbox.origin_y + bbox.height)

                x_min_n = x_min_px / w
                y_min_n = y_min_px / h
                x_max_n = x_max_px / w
                y_max_n = y_max_px / h

                faces.append(FaceBox(
                    x_min=x_min_n,
                    y_min=y_min_n,
                    x_max=x_max_n,
                    y_max=y_max_n,
                    score=score,
                    x_min_px=x_min_px,
                    y_min_px=y_min_px,
                    x_max_px=x_max_px,
                    y_max_px=y_max_px,
                ))

            return faces

        except Exception as exc:
            self.error_message = f"Face detection inference error: {exc}"
            print(f"[FaceDetector] {self.error_message}", file=sys.stderr)
            return []

    def close(self) -> None:
        """Release the MediaPipe graph resources."""
        if self.detector is not None:
            try:
                self.detector.close()
            except Exception:
                pass
            self.detector = None
