"""FloraVision AI - Face Detector (MediaPipe Tasks API).

Detects facial bounding boxes and 6 BlazeFace facial keypoints using the
MediaPipe Tasks API (mediapipe >= 1.0.0). Returns normalized/pixel bounding
boxes, top-of-head anchor coordinates, head-tilt angles, and stable cross-frame
``track_id`` values for smooth floral crown rendering.

Privacy note:
- Performs local detection only; performs no facial identity recognition.
"""

from __future__ import annotations

import math
import os
import tempfile
import threading
import urllib.request
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

from src.core.logging_config import get_logger, resource_path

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

_logger = get_logger("face_detector")
_MODEL_DOWNLOAD_LOCK = threading.Lock()


# ---------------------------------------------------------------------------
# Public data types
# ---------------------------------------------------------------------------

@dataclass
class FaceBox:
    """Normalized/pixel bounding box, keypoints, and crown anchor for one face."""
    x_min: float = 0.0
    y_min: float = 0.0
    x_max: float = 0.0
    y_max: float = 0.0
    score: float = 1.0

    x_min_px: int = 0
    y_min_px: int = 0
    x_max_px: int = 0
    y_max_px: int = 0

    # BlazeFace keypoints (normalized x, y): [right_eye, left_eye, nose, mouth, r_ear, l_ear]
    keypoints: List[Tuple[float, float]] = field(default_factory=list)
    track_id: int = -1

    @property
    def center_x_norm(self) -> float:
        return (self.x_min + self.x_max) / 2.0

    @property
    def center_y_norm(self) -> float:
        return (self.y_min + self.y_max) / 2.0

    @property
    def width_norm(self) -> float:
        return self.x_max - self.x_min

    @property
    def height_norm(self) -> float:
        return self.y_max - self.y_min

    @property
    def head_tilt_degrees(self) -> float:
        """Estimate roll/head-tilt angle from the two eye keypoints (clamped ±35°).

        In a mirrored frame, BlazeFace keypoints[0] and keypoints[1] are the
        two eyes. Ordering them left-to-right ensures angle is centered at 0°.
        """
        if len(self.keypoints) < 2:
            return 0.0
        p0, p1 = self.keypoints[0], self.keypoints[1]
        left_eye, right_eye = (p0, p1) if p0[0] <= p1[0] else (p1, p0)
        dx = right_eye[0] - left_eye[0]
        dy = right_eye[1] - left_eye[1]
        if abs(dx) < 1e-4:
            return 0.0
        angle = math.degrees(math.atan2(dy, dx))
        return max(-35.0, min(35.0, angle))

    def crown_anchor_px(self, img_w: int, img_h: int) -> Tuple[int, int]:
        """Return the crown center ``(cx, cy)`` in pixel space.

        Places the crown ~25% of the detected face height above ``y_min_px``,
        horizontally centered on the face bounding box.
        """
        cx = (self.x_min_px + self.x_max_px) // 2
        head_h = max(self.y_max_px - self.y_min_px, 1)
        cy = max(0, min(img_h - 1, self.y_min_px - int(head_h * 0.25)))
        cx = max(0, min(img_w - 1, cx))
        return cx, cy

    def face_width_px(self) -> int:
        return max(1, self.x_max_px - self.x_min_px)


# ---------------------------------------------------------------------------
# Stable face identity tracker
# ---------------------------------------------------------------------------

class _FaceTrackAssigner:
    """Assigns stable track IDs to face bounding boxes across frames."""

    def __init__(self, max_distance: float = 0.25, max_missed: int = 10) -> None:
        self.max_distance = max_distance
        self.max_missed = max_missed
        self._next_id = 1
        self._tracks: Dict[int, Tuple[float, float, int]] = {}  # id -> (cx, cy, missed)

    def assign(self, faces: List[FaceBox]) -> List[FaceBox]:
        if not faces:
            self._age(set())
            return faces

        pairs: List[Tuple[float, int, int]] = []
        for idx, face in enumerate(faces):
            cx, cy = face.center_x_norm, face.center_y_norm
            for tid, (tx, ty, _) in self._tracks.items():
                dist = math.hypot(cx - tx, cy - ty)
                if dist <= self.max_distance:
                    pairs.append((dist, idx, tid))
        pairs.sort(key=lambda item: item[0])

        used_idx = set()
        used_tid = set()
        for _, idx, tid in pairs:
            if idx in used_idx or tid in used_tid:
                continue
            used_idx.add(idx)
            used_tid.add(tid)
            faces[idx].track_id = tid
            self._tracks[tid] = (faces[idx].center_x_norm, faces[idx].center_y_norm, 0)

        for idx, face in enumerate(faces):
            if idx not in used_idx:
                tid = self._next_id
                self._next_id += 1
                face.track_id = tid
                self._tracks[tid] = (face.center_x_norm, face.center_y_norm, 0)
                used_tid.add(tid)

        self._age(used_tid)
        return faces

    def _age(self, active: set) -> None:
        for tid in list(self._tracks.keys()):
            if tid not in active:
                cx, cy, missed = self._tracks[tid]
                if missed + 1 > self.max_missed:
                    del self._tracks[tid]
                else:
                    self._tracks[tid] = (cx, cy, missed + 1)

    def reset(self) -> None:
        self._tracks.clear()


# ---------------------------------------------------------------------------
# Detector
# ---------------------------------------------------------------------------

def is_valid_tflite_file(path: str, min_bytes: int = 100_000) -> bool:
    """Validate that a local file exists, meets minimum size, and has TFL3 magic."""
    try:
        if not os.path.exists(path) or os.path.getsize(path) < min_bytes:
            return False
        with open(path, "rb") as fh:
            header = fh.read(16)
        return len(header) >= 8 and header[4:8] == b"TFL3"
    except OSError:
        return False


class FaceDetector:
    """Detects facial bounding boxes using the MediaPipe FaceDetector Tasks API."""

    MODEL_URL = (
        "https://storage.googleapis.com/mediapipe-models/"
        "face_detector/blaze_face_short_range/float16/1/"
        "blaze_face_short_range.tflite"
    )
    MODEL_FILENAME = "blaze_face_short_range.tflite"

    def __init__(
        self,
        min_detection_confidence: float = 0.5,
        allow_download: bool = True,
        model_path: Optional[str] = None,
    ) -> None:
        self.min_detection_confidence = min_detection_confidence
        self.allow_download = allow_download
        self._custom_model_path = model_path
        self.detector = None
        self.backend: str = "none"
        self.error_message: Optional[str] = None
        self._frame_timestamp_ms: int = 0
        self._track_assigner = _FaceTrackAssigner()

        if not HAS_MEDIAPIPE:
            self.error_message = (
                "MediaPipe is not installed. Install it using: pip install mediapipe"
            )
            _logger.error("%s", self.error_message)
            return

        self._init_tasks_backend()

    def _init_tasks_backend(self) -> None:
        """Initialize the MediaPipe Tasks FaceDetector in VIDEO mode."""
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
            _logger.info("Initialized MediaPipe FaceDetector (Tasks VIDEO mode, model=%s)", os.path.basename(model_path))
        except Exception as exc:
            self.error_message = f"FaceDetector Tasks init failed: {exc}"
            _logger.error("%s", self.error_message)

    def _ensure_model(self, timeout: float = 15.0) -> Optional[str]:
        """Resolve local BlazeFace model or safely download with atomic replacement."""
        model_path = self._custom_model_path or resource_path("assets", "models", self.MODEL_FILENAME)

        if is_valid_tflite_file(model_path):
            return model_path

        if not self.allow_download:
            self.error_message = (
                f"Face detection model not found or invalid at {model_path}. "
                "Enable internet once to download or place blaze_face_short_range.tflite manually."
            )
            _logger.warning("%s", self.error_message)
            return None

        model_dir = os.path.dirname(model_path)
        with _MODEL_DOWNLOAD_LOCK:
            if is_valid_tflite_file(model_path):
                return model_path

            tmp_path: Optional[str] = None
            try:
                os.makedirs(model_dir, exist_ok=True)
                _logger.info("Downloading BlazeFace model to %s", model_path)
                with tempfile.NamedTemporaryFile(
                    dir=model_dir, prefix="blaze_face_", suffix=".tmp", delete=False
                ) as tmp_file:
                    tmp_path = tmp_file.name
                    req = urllib.request.Request(
                        self.MODEL_URL,
                        headers={"User-Agent": "FloraVisionAI/0.2"},
                    )
                    with urllib.request.urlopen(req, timeout=timeout) as resp:
                        while True:
                            chunk = resp.read(65536)
                            if not chunk:
                                break
                            tmp_file.write(chunk)

                if not is_valid_tflite_file(tmp_path):
                    raise ValueError("Downloaded file failed TFLite header/size integrity check.")

                os.replace(tmp_path, model_path)
                tmp_path = None
                _logger.info("BlazeFace model downloaded and verified successfully.")
                return model_path
            except Exception as exc:
                self.error_message = (
                    f"Failed to download BlazeFace model ({exc}). "
                    "Connect to the internet once or place blaze_face_short_range.tflite in assets/models/."
                )
                _logger.error("%s", self.error_message)
                return None
            finally:
                if tmp_path and os.path.exists(tmp_path):
                    try:
                        os.remove(tmp_path)
                    except OSError:
                        pass

    @property
    def is_available(self) -> bool:
        """True when detector is initialized and ready for inference."""
        return self.detector is not None

    def find_faces(
        self,
        rgb_frame: Any,
        timestamp_ms: Optional[int] = None,
    ) -> List[FaceBox]:
        """Detect faces in an RGB frame and return tracked bounding boxes."""
        if not self.is_available or rgb_frame is None or not HAS_NUMPY:
            return []

        if rgb_frame.ndim != 3 or rgb_frame.shape[2] != 3:
            return []

        h, w = rgb_frame.shape[:2]
        if h <= 0 or w <= 0:
            return []

        if timestamp_ms is not None:
            if timestamp_ms > self._frame_timestamp_ms:
                self._frame_timestamp_ms = timestamp_ms
            else:
                self._frame_timestamp_ms += 1
        else:
            self._frame_timestamp_ms += 33

        try:
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
            results = self.detector.detect_for_video(mp_image, self._frame_timestamp_ms)

            if not results or not results.detections:
                self._track_assigner.assign([])
                return []

            faces: List[FaceBox] = []
            for det in results.detections:
                score = 1.0
                if getattr(det, "categories", None):
                    score = float(det.categories[0].score)
                if score < self.min_detection_confidence:
                    continue

                bbox = det.bounding_box
                x_min_px = max(0, int(bbox.origin_x))
                y_min_px = max(0, int(bbox.origin_y))
                x_max_px = min(w - 1, max(x_min_px, int(bbox.origin_x + bbox.width)))
                y_max_px = min(h - 1, max(y_min_px, int(bbox.origin_y + bbox.height)))

                keypoints: List[Tuple[float, float]] = []
                raw_kps = getattr(det, "keypoints", None) or []
                for kp in raw_kps:
                    kx = float(getattr(kp, "x", 0.0))
                    ky = float(getattr(kp, "y", 0.0))
                    keypoints.append((kx, ky))

                faces.append(
                    FaceBox(
                        x_min=x_min_px / w,
                        y_min=y_min_px / h,
                        x_max=x_max_px / w,
                        y_max=y_max_px / h,
                        score=score,
                        x_min_px=x_min_px,
                        y_min_px=y_min_px,
                        x_max_px=x_max_px,
                        y_max_px=y_max_px,
                        keypoints=keypoints,
                    )
                )

            return self._track_assigner.assign(faces)
        except Exception as exc:
            self.error_message = f"Face detection inference error: {exc}"
            _logger.error("%s", self.error_message)
            return []

    def reset_tracking(self) -> None:
        """Clear face track IDs (call on mode switch or camera stop)."""
        self._track_assigner.reset()

    def close(self) -> None:
        """Release MediaPipe FaceDetector graph resources."""
        if self.detector is not None:
            try:
                self.detector.close()
            except Exception:
                pass
            self.detector = None
        self._track_assigner.reset()
