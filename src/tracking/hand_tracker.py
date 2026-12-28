"""FloraVision AI - Real-Time MediaPipe Hand Tracking Module.

Provides 21 3D landmark hand perception, normalized spatial coordinates,
handedness classification, and high-visibility skeletal overlay rendering.
"""

import os
import sys
import tempfile
import threading
import urllib.request
from dataclasses import dataclass, field
from typing import List, Tuple, Optional, Any
import numpy as np

from src.core.logging_config import get_logger, resource_path

_logger = get_logger("hand_tracker")
_MODEL_DOWNLOAD_LOCK = threading.Lock()

try:
    import cv2
    HAS_CV2 = True
except ImportError:
    HAS_CV2 = False

try:
    import mediapipe as mp
    HAS_MEDIAPIPE = True
except ImportError:
    HAS_MEDIAPIPE = False


# Canonical 21 MediaPipe hand landmark skeletal connections
HAND_CONNECTIONS: List[Tuple[int, int]] = [
    # Palm / Base
    (0, 1), (0, 5), (5, 9), (9, 13), (13, 17), (0, 17),
    # Thumb
    (1, 2), (2, 3), (3, 4),
    # Index finger
    (5, 6), (6, 7), (7, 8),
    # Middle finger
    (9, 10), (10, 11), (11, 12),
    # Ring finger
    (13, 14), (14, 15), (15, 16),
    # Pinky
    (17, 18), (18, 19), (19, 20),
]

# Indices of the 5 active fingertips (Thumb, Index, Middle, Ring, Pinky)
FINGERTIP_INDICES: List[int] = [4, 8, 12, 16, 20]


@dataclass
class LandmarkPoint:
    """Represents a single 3D hand landmark."""
    x: float          # Normalized horizontal position [0.0, 1.0]
    y: float          # Normalized vertical position [0.0, 1.0]
    z: float          # Relative depth coordinate
    x_px: int = 0     # Calculated image pixel X coordinate
    y_px: int = 0     # Calculated image pixel Y coordinate


@dataclass
class DetectedHand:
    """Represents a detected hand with 21 landmarks and classification."""
    handedness: str                           # "Left" or "Right"
    confidence: float                         # Inference confidence score
    landmarks: List[LandmarkPoint] = field(default_factory=list)  # 21 points
    track_id: int = -1                        # Persistent cross-frame ID assigned by HandIdentityTracker

    @property
    def landmark_count(self) -> int:
        return len(self.landmarks)

    def get_point(self, index: int) -> Optional[LandmarkPoint]:
        """Safely fetch landmark point by MediaPipe index (0-20)."""
        if 0 <= index < len(self.landmarks):
            return self.landmarks[index]
        return None

    def get_fingertips(self) -> List[LandmarkPoint]:
        """Return list of the 5 fingertip landmark points."""
        return [self.landmarks[idx] for idx in FINGERTIP_INDICES if idx < len(self.landmarks)]


class HandTracker:
    """High-performance 21-landmark hand detector supporting both MediaPipe Solutions & Tasks APIs."""

    MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"

    def __init__(
        self,
        max_hands: int = 2,
        min_detection_confidence: float = 0.5,
        min_tracking_confidence: float = 0.5,
    ) -> None:
        self.max_hands = max_hands
        self.min_detection_confidence = min_detection_confidence
        self.min_tracking_confidence = min_tracking_confidence
        self.detector = None
        self.backend: str = "none"
        self.error_message: Optional[str] = None
        self._frame_timestamp_ms: int = 0  # Monotonically increasing for VIDEO mode

        if not HAS_MEDIAPIPE:
            self.error_message = (
                "MediaPipe is not installed in the active Python environment. "
                "Install it using: pip install mediapipe"
            )
            print(f"[HandTracker] ERROR: {self.error_message}", file=sys.stderr)
            return

        # Backend 1: Legacy MediaPipe Solutions API (mediapipe < 1.0.0)
        if hasattr(mp, "solutions") and hasattr(mp.solutions, "hands"):
            try:
                self.mp_hands = mp.solutions.hands
                self.detector = self.mp_hands.Hands(
                    static_image_mode=False,
                    max_num_hands=self.max_hands,
                    min_detection_confidence=self.min_detection_confidence,
                    min_tracking_confidence=self.min_tracking_confidence,
                )
                self.backend = "solutions"
                print(f"[HandTracker] Successfully initialized MediaPipe Hands via Solutions API (confidence: {self.min_detection_confidence})")
                return
            except Exception as exc:
                print(f"[HandTracker] Notice: Solutions backend initialization failed: {exc}", file=sys.stderr)

        # Backend 2: Modern MediaPipe Tasks API (mediapipe >= 1.0.0, e.g. 1.1.0)
        try:
            from mediapipe.tasks.python import BaseOptions
            from mediapipe.tasks.python.vision import (
                HandLandmarker,
                HandLandmarkerOptions,
                RunningMode,
            )

            # FIX: PySide6 (Python 3.15) replaces concurrent.futures.ThreadPoolExecutor
            # with a lazy_import wrapper that cannot be called directly.  MediaPipe's
            # internal task runner accesses it via attribute lookup on the module, so we
            # restore the real class *before* calling create_from_options.
            try:
                import concurrent.futures
                import concurrent.futures.thread as _cft
                if not isinstance(concurrent.futures.ThreadPoolExecutor, type):
                    concurrent.futures.ThreadPoolExecutor = _cft.ThreadPoolExecutor
            except Exception:
                pass

            # Determine local model path (supports PyInstaller frozen bundles)
            model_path = self._ensure_model()
            if model_path is None:
                return

            options = HandLandmarkerOptions(
                base_options=BaseOptions(model_asset_path=model_path),
                running_mode=RunningMode.VIDEO,  # VIDEO mode: temporal tracking across frames
                num_hands=self.max_hands,
                min_hand_detection_confidence=self.min_detection_confidence,
                min_tracking_confidence=self.min_tracking_confidence,
            )
            self.detector = HandLandmarker.create_from_options(options)
            self.backend = "tasks"
            self._frame_timestamp_ms = 0
            _logger.info("Initialized MediaPipe HandLandmarker (Tasks VIDEO mode, model=%s)", os.path.basename(model_path))
            return
        except Exception as exc:
            self.error_message = f"Failed to initialize MediaPipe Tasks HandLandmarker: {exc}"
            _logger.error("%s", self.error_message)
            self.detector = None
            self.backend = "none"

    def _ensure_model(self, allow_download: bool = True, timeout: float = 15.0) -> Optional[str]:
        """Resolve local hand_landmarker.task or safely download if absent."""
        model_path = resource_path("assets", "models", "hand_landmarker.task")
        if os.path.exists(model_path) and os.path.getsize(model_path) > 100_000:
            return model_path

        if not allow_download:
            self.error_message = (
                f"Hand landmarker model not found locally at {model_path}. "
                "Place hand_landmarker.task there for offline use."
            )
            _logger.warning("%s", self.error_message)
            return None

        model_dir = os.path.dirname(model_path)
        with _MODEL_DOWNLOAD_LOCK:
            if os.path.exists(model_path) and os.path.getsize(model_path) > 100_000:
                return model_path
            tmp_path: Optional[str] = None
            try:
                os.makedirs(model_dir, exist_ok=True)
                _logger.info("Downloading hand_landmarker.task to %s", model_path)
                with tempfile.NamedTemporaryFile(
                    dir=model_dir, prefix="hand_landmarker_", suffix=".tmp", delete=False
                ) as tmp_file:
                    tmp_path = tmp_file.name
                    req = urllib.request.Request(self.MODEL_URL, headers={"User-Agent": "FloraVisionAI/5.2.0-rc.2"})
                    with urllib.request.urlopen(req, timeout=timeout) as resp:
                        while True:
                            chunk = resp.read(65536)
                            if not chunk:
                                break
                            tmp_file.write(chunk)
                if os.path.getsize(tmp_path) < 100_000:
                    raise ValueError("Downloaded hand_landmarker.task is unexpectedly small.")
                os.replace(tmp_path, model_path)
                tmp_path = None
                return model_path
            except Exception as exc:
                self.error_message = f"Hand landmarker model missing and download failed: {exc}"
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
        """Return True if MediaPipe detector is initialized and ready for inference."""
        return self.detector is not None

    def process_frame(self, rgb_frame: np.ndarray, timestamp_ms: Optional[int] = None) -> List[DetectedHand]:
        """Detect hands and extract 21 landmarks from an RGB image frame.
        
        Args:
            rgb_frame: NumPy array of the image in RGB color format.
            timestamp_ms: Monotonically increasing frame timestamp in milliseconds.
                         Required for VIDEO mode. If None, auto-increments by 33ms.
            
        Returns:
            List of DetectedHand objects (up to max_hands).
        """
        if not self.is_available or rgb_frame is None:
            return []

        h, w = rgb_frame.shape[:2]
        detected_hands: List[DetectedHand] = []

        # Backend 1: MediaPipe Solutions inference
        if self.backend == "solutions":
            try:
                results = self.detector.process(rgb_frame)
                if not results or not results.multi_hand_landmarks:
                    return []

                handedness_labels = []
                if results.multi_handedness:
                    for classification in results.multi_handedness:
                        label = classification.classification[0].label
                        conf = classification.classification[0].score
                        handedness_labels.append((label, conf))

                for hand_idx, hand_landmarks in enumerate(results.multi_hand_landmarks):
                    label = "Unknown"
                    confidence = 1.0
                    if hand_idx < len(handedness_labels):
                        label, confidence = handedness_labels[hand_idx]

                    points: List[LandmarkPoint] = []
                    for lm in hand_landmarks.landmark:
                        px_x = int(round(lm.x * w))
                        px_y = int(round(lm.y * h))
                        points.append(
                            LandmarkPoint(
                                x=lm.x,
                                y=lm.y,
                                z=getattr(lm, "z", 0.0),
                                x_px=max(0, min(w - 1, px_x)),
                                y_px=max(0, min(h - 1, px_y)),
                            )
                        )

                    detected_hands.append(
                        DetectedHand(
                            handedness=label,
                            confidence=confidence,
                            landmarks=points,
                        )
                    )
            except Exception as exc:
                self.error_message = f"Hand tracking inference error (Solutions): {exc}"
                print(f"[HandTracker] {self.error_message}", file=sys.stderr)
                return []

        # Backend 2: MediaPipe Tasks inference (VIDEO mode)
        elif self.backend == "tasks":
            try:
                # Advance the frame timestamp (must be strictly monotonically increasing)
                if timestamp_ms is not None:
                    # Use caller-provided timestamp if it is strictly greater
                    if timestamp_ms > self._frame_timestamp_ms:
                        self._frame_timestamp_ms = timestamp_ms
                    else:
                        # Caller timestamp went backwards or stalled — nudge forward by 1ms
                        self._frame_timestamp_ms += 1
                else:
                    # Auto-increment: assume ~30 fps (33 ms/frame)
                    self._frame_timestamp_ms += 33

                mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
                results = self.detector.detect_for_video(mp_image, self._frame_timestamp_ms)
                if not results or not results.hand_landmarks:
                    return []

                handedness_labels = []
                if results.handedness:
                    for cat_list in results.handedness:
                        if cat_list:
                            cat = cat_list[0]
                            label = getattr(cat, "category_name", None) or getattr(cat, "display_name", None) or "Unknown"
                            conf = getattr(cat, "score", 1.0)
                            handedness_labels.append((label, conf))

                for hand_idx, landmarks in enumerate(results.hand_landmarks):
                    label = "Unknown"
                    confidence = 1.0
                    if hand_idx < len(handedness_labels):
                        label, confidence = handedness_labels[hand_idx]

                    points: List[LandmarkPoint] = []
                    for lm in landmarks:
                        px_x = int(round(lm.x * w))
                        px_y = int(round(lm.y * h))
                        points.append(
                            LandmarkPoint(
                                x=lm.x,
                                y=lm.y,
                                z=getattr(lm, "z", 0.0),
                                x_px=max(0, min(w - 1, px_x)),
                                y_px=max(0, min(h - 1, px_y)),
                            )
                        )

                    detected_hands.append(
                        DetectedHand(
                            handedness=label,
                            confidence=confidence,
                            landmarks=points,
                        )
                    )
            except Exception as exc:
                self.error_message = f"Hand tracking inference error (Tasks): {exc}"
                print(f"[HandTracker] {self.error_message}", file=sys.stderr)
                return []

        return detected_hands

    def draw_landmarks(
        self,
        frame: np.ndarray,
        detected_hands: List[DetectedHand],
    ) -> np.ndarray:
        """Render high-contrast visual skeletal overlay onto the image.
        
        Uses FloraVision modern theme colors:
        - Violet connecting bones
        - Soft lavender joints
        - Highlighted glowing fingertip markers
        - Subtle handedness badge
        """
        if not HAS_CV2 or frame is None or not detected_hands:
            return frame

        # Color definitions in BGR format
        COLOR_BONE = (246, 92, 139)       # Vibrant Violet
        COLOR_JOINT = (255, 235, 245)     # Soft Lavender
        COLOR_FINGERTIP = (120, 220, 70)  # Emerald Glow
        COLOR_TEXT = (255, 255, 255)      # White
        COLOR_BG_BADGE = (40, 20, 60)     # Dark Slate Violet

        for hand in detected_hands:
            pts = hand.landmarks
            if len(pts) != 21:
                continue

            # 1. Draw skeletal bones (connection lines)
            for idx1, idx2 in HAND_CONNECTIONS:
                p1 = (pts[idx1].x_px, pts[idx1].y_px)
                p2 = (pts[idx2].x_px, pts[idx2].y_px)
                cv2.line(frame, p1, p2, COLOR_BONE, 2, cv2.LINE_AA)

            # 2. Draw knuckle joints
            for i, p in enumerate(pts):
                if i not in FINGERTIP_INDICES:
                    cv2.circle(frame, (p.x_px, p.y_px), 4, COLOR_JOINT, -1, cv2.LINE_AA)
                    cv2.circle(frame, (p.x_px, p.y_px), 4, (120, 60, 160), 1, cv2.LINE_AA)

            # 3. Draw emphasized fingertip points
            for tip_idx in FINGERTIP_INDICES:
                p = pts[tip_idx]
                cv2.circle(frame, (p.x_px, p.y_px), 7, COLOR_FINGERTIP, -1, cv2.LINE_AA)
                cv2.circle(frame, (p.x_px, p.y_px), 8, (255, 255, 255), 2, cv2.LINE_AA)

            # 4. Handedness label above wrist
            wrist = pts[0]
            label = f"{hand.handedness} Hand"
            label_x = max(10, wrist.x_px - 40)
            label_y = min(frame.shape[0] - 10, wrist.y_px + 24)

            # Background pill for text readability
            (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
            cv2.rectangle(
                frame,
                (label_x - 4, label_y - th - 4),
                (label_x + tw + 4, label_y + 4),
                COLOR_BG_BADGE,
                -1,
            )
            cv2.putText(
                frame,
                label,
                (label_x, label_y),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.45,
                COLOR_TEXT,
                1,
                cv2.LINE_AA,
            )

        return frame

    def close(self) -> None:
        """Release underlying MediaPipe graph and computational resources."""
        if self.detector is not None:
            try:
                self.detector.close()
            except Exception:
                pass
            self.detector = None
