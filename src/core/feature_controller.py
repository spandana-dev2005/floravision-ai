"""FloraVision AI - Centralized Feature Mode Controller.

Maps the eight UI feature cards to concrete, mutually coherent processing
configurations so CameraWorker executes only the models and overlays required
by the active feature.

Interactive exclusivity guarantees:
- ``AIR_CANVAS`` and ``VIRTUAL_MOUSE`` can never run simultaneously.
- Selecting ``VIRTUAL_MOUSE`` never arms real OS mouse control automatically.
- Switching modes resets feature-specific arming flags cleanly while allowing
  Air Canvas strokes to persist until explicitly cleared by the user.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass
from enum import Enum
from typing import Dict, Tuple


class FeatureMode(str, Enum):
    """Canonical feature IDs matching ``config.settings.FEATURES``."""
    HAND_TRACKING = "hand_tracking"
    FINGER_COUNTING = "finger_counting"
    FLOWER_FINGERS = "flower_fingers"
    FLOWER_MAGIC = "flower_magic"
    FACE_DETECTION = "face_detection"
    GESTURE_RECOGNITION = "gesture_recognition"
    AIR_CANVAS = "virtual_drawing"
    VIRTUAL_MOUSE = "virtual_mouse"


@dataclass(frozen=True)
class ModeCapabilities:
    """Exact pipeline flags enabled for a given FeatureMode."""
    mode: FeatureMode
    display_name: str
    short_hint: str
    needs_hands: bool = False
    needs_faces: bool = False
    needs_finger_count: bool = False
    needs_gestures: bool = False
    draw_skeleton: bool = False
    draw_flowers: bool = False
    draw_particles: bool = False
    draw_crown: bool = False
    is_air_canvas: bool = False
    is_virtual_mouse: bool = False
    interactive_exclusive: bool = False


MODE_CAPABILITIES: Dict[FeatureMode, ModeCapabilities] = {
    FeatureMode.HAND_TRACKING: ModeCapabilities(
        mode=FeatureMode.HAND_TRACKING,
        display_name="Hand Tracking",
        short_hint="Show one or both hands to track 21 3D landmarks in real time.",
        needs_hands=True,
        draw_skeleton=True,
    ),
    FeatureMode.FINGER_COUNTING: ModeCapabilities(
        mode=FeatureMode.FINGER_COUNTING,
        display_name="Finger Counting",
        short_hint="Raise or fold fingers on either hand to count from 0 to 10.",
        needs_hands=True,
        needs_finger_count=True,
        draw_skeleton=True,
    ),
    FeatureMode.FLOWER_FINGERS: ModeCapabilities(
        mode=FeatureMode.FLOWER_FINGERS,
        display_name="Flower Fingers",
        short_hint="Raise any fingers to bloom animated flowers on those fingertips.",
        needs_hands=True,
        needs_finger_count=True,
        draw_skeleton=True,
        draw_flowers=True,
    ),
    FeatureMode.FLOWER_MAGIC: ModeCapabilities(
        mode=FeatureMode.FLOWER_MAGIC,
        display_name="Flower Magic Effects",
        short_hint="Open your palm to release petals, wave gently to scatter, close to stop.",
        needs_hands=True,
        needs_finger_count=True,
        needs_gestures=True,
        draw_particles=True,
    ),
    FeatureMode.FACE_DETECTION: ModeCapabilities(
        mode=FeatureMode.FACE_DETECTION,
        display_name="Face Detection",
        short_hint="Look toward the camera to reveal your floral crown.",
        needs_faces=True,
        draw_crown=True,
    ),
    FeatureMode.GESTURE_RECOGNITION: ModeCapabilities(
        mode=FeatureMode.GESTURE_RECOGNITION,
        display_name="Gesture Recognition",
        short_hint="Try Fist, Open Palm, Peace, Thumbs Up, One Finger, or Rock Sign.",
        needs_hands=True,
        needs_finger_count=True,
        needs_gestures=True,
        draw_skeleton=True,
    ),
    FeatureMode.AIR_CANVAS: ModeCapabilities(
        mode=FeatureMode.AIR_CANVAS,
        display_name="Air Canvas",
        short_hint="Raise ONLY your index finger to draw; fold it or raise middle to lift pen.",
        needs_hands=True,
        needs_finger_count=True,
        is_air_canvas=True,
        interactive_exclusive=True,
    ),
    FeatureMode.VIRTUAL_MOUSE: ModeCapabilities(
        mode=FeatureMode.VIRTUAL_MOUSE,
        display_name="Virtual Mouse",
        short_hint="Use Dry-Run Preview first, or press Enable Mouse. Press Esc to stop anytime.",
        needs_hands=True,
        needs_finger_count=True,
        is_virtual_mouse=True,
        interactive_exclusive=True,
    ),
}


@dataclass(frozen=True)
class FeatureSnapshot:
    """Immutable snapshot consumed per frame by CameraWorker."""
    mode: FeatureMode
    capabilities: ModeCapabilities
    magic_intensity: float
    version: int


class FeatureController:
    """Thread-safe feature mode state manager shared between UI and CameraWorker."""

    def __init__(self, initial_mode: FeatureMode = FeatureMode.HAND_TRACKING) -> None:
        self._lock = threading.RLock()
        self._mode: FeatureMode = initial_mode
        self._magic_intensity: float = 1.0
        self._version: int = 1

    @staticmethod
    def resolve_mode(mode_or_id: FeatureMode | str) -> FeatureMode:
        """Convert a FeatureMode or string feature ID into a valid FeatureMode."""
        if isinstance(mode_or_id, FeatureMode):
            return mode_or_id
        for member in FeatureMode:
            if member.value == mode_or_id:
                return member
        raise ValueError(f"Unknown feature mode: {mode_or_id!r}")

    def set_mode(self, mode_or_id: FeatureMode | str) -> Tuple[FeatureMode, bool]:
        """Switch the active feature mode.

        Returns:
            Tuple of ``(new_mode, changed)``.
        """
        new_mode = self.resolve_mode(mode_or_id)
        with self._lock:
            changed = new_mode != self._mode
            self._mode = new_mode
            if changed:
                self._version += 1
            return new_mode, changed

    def get_mode(self) -> FeatureMode:
        with self._lock:
            return self._mode

    def get_capabilities(self, mode: FeatureMode | None = None) -> ModeCapabilities:
        target = mode if mode is not None else self.get_mode()
        return MODE_CAPABILITIES[target]

    def set_magic_intensity(self, intensity: float) -> None:
        """Set Flower Magic particle intensity multiplier (0.4 to 1.8)."""
        clamped = max(0.4, min(1.8, float(intensity)))
        with self._lock:
            self._magic_intensity = clamped

    def get_magic_intensity(self) -> float:
        with self._lock:
            return self._magic_intensity

    def snapshot(self) -> FeatureSnapshot:
        """Capture an atomic read-only view for processing one frame."""
        with self._lock:
            mode = self._mode
            return FeatureSnapshot(
                mode=mode,
                capabilities=MODE_CAPABILITIES[mode],
                magic_intensity=self._magic_intensity,
                version=self._version,
            )
