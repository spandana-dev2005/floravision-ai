"""FloraVision AI - Air Canvas.

Enables in-air drawing using the index fingertip as a virtual paintbrush.

Drawing rules
-------------
- Draw mode is ACTIVE when index finger is raised AND middle finger is down.
- Drawing is INACTIVE (pen lifted) when that condition is not met.
- A gap between the previous and current active point is detected when drawing
  resumes after a break — the connector line is suppressed so no stray trails
  appear.

Canvas model
------------
- A persistent BGRA canvas (same size as the camera frame) accumulates strokes.
- Each frame the alpha channel of the canvas is blended onto the video frame.
- Eraser: draws opaque black (alpha 0) to punch holes in the canvas.
- Clear: resets the BGRA canvas to fully transparent.

Color palette
-------------
Five named colors plus an eraser are stored as BGR tuples.  The active color
index can be changed at any time and takes effect on the next drawn point.

Thread safety
-------------
All state mutations happen on the camera worker thread.  The canvas numpy array
is modified in-place; no locking is needed because only one thread ever writes
to it.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:  # pragma: no cover
    HAS_CV2 = False


# ---------------------------------------------------------------------------
# Color palette
# ---------------------------------------------------------------------------

# Palette entries: (name, BGR tuple)  — eraser is handled separately
PALETTE: List[Tuple[str, Tuple[int, int, int]]] = [
    ("Rose",     (100, 80,  240)),   # BGR: vivid rose-red
    ("Violet",   (210, 80,  180)),   # BGR: soft violet
    ("Sky",      (230, 180,  60)),   # BGR: sky blue
    ("Mint",     (130, 210,  80)),   # BGR: fresh mint green
    ("Gold",     (40,  195, 240)),   # BGR: warm golden yellow
    ("Eraser",   (0,   0,    0)),    # sentinel — treated specially
]

ERASER_INDEX: int = len(PALETTE) - 1   # index of the Eraser entry

# Thickness constants
DEFAULT_BRUSH_THICKNESS: int = 8
ERASER_THICKNESS: int = 40

# Landmark slot indices (MediaPipe 21-point model)
_INDEX_MCP  = 5
_INDEX_TIP  = 8
_MIDDLE_TIP = 12
_MIDDLE_PIP = 10


# ---------------------------------------------------------------------------
# Drawing activation helper
# ---------------------------------------------------------------------------

def is_drawing_active(landmarks: list, finger_result: object) -> bool:
    """Return True when the drawing gesture is active.

    Drawing gesture: index finger RAISED, middle finger DOWN.
    Decision uses FingerCounter finger_states when available; falls back to
    raw landmark geometry so the module works independently of FingerCounter.

    Args:
        landmarks:     List of 21 landmark objects with `.x` / `.y` attributes.
        finger_result: FrameFingerResult (or None) from FingerCounter.  The
                       first hand's states are used.

    Returns:
        True if index is up and middle is down; False otherwise.
    """
    if not landmarks or len(landmarks) < 21:
        return False

    # --- Try FingerCounter result first (more robust) ---
    if finger_result is not None and hasattr(finger_result, "hands"):
        hands = getattr(finger_result, "hands", [])
        if hands:
            states = getattr(hands[0], "finger_states", {})
            if states:
                index_up  = bool(states.get("Index",  False))
                middle_up = bool(states.get("Middle", False))
                return index_up and not middle_up

    # --- Geometric fallback ---
    import math

    def dist(a, b):
        return math.hypot(a.x - b.x, a.y - b.y)

    wrist      = landmarks[0]
    index_tip  = landmarks[_INDEX_TIP]
    index_mcp  = landmarks[_INDEX_MCP]
    middle_tip = landmarks[_MIDDLE_TIP]
    middle_pip = landmarks[_MIDDLE_PIP]

    index_up = (
        dist(index_tip, wrist) > dist(index_mcp, wrist) * 1.2
        and index_tip.y < index_mcp.y
    )
    middle_up = (
        dist(middle_tip, wrist) > dist(middle_pip, wrist) * 1.05
        and middle_tip.y < middle_pip.y
    )
    return bool(index_up and not middle_up)


# ---------------------------------------------------------------------------
# Main AirCanvas class
# ---------------------------------------------------------------------------

@dataclass
class AirCanvas:
    """Persistent transparent drawing canvas blended over the webcam frame.

    Usage (per-frame, on camera thread):
    ::

        canvas = AirCanvas(width=1280, height=720)
        ...
        frame = canvas.process_frame(frame, hands, finger_result)

    The canvas can be resized between frames (e.g. when the camera resolution
    changes); call ``resize(new_w, new_h)`` explicitly or rely on the
    auto-resize inside ``process_frame``.
    """

    width:  int = 1280
    height: int = 720

    # Public settable properties
    color_index: int = 0                # index into PALETTE
    brush_thickness: int = DEFAULT_BRUSH_THICKNESS

    # Internal state (not part of the public interface)
    _canvas:       object = field(default=None, init=False, repr=False)  # np.ndarray BGRA
    _prev_point:   Optional[Tuple[int, int]] = field(default=None, init=False, repr=False)
    _was_drawing:  bool = field(default=False, init=False, repr=False)

    def __post_init__(self) -> None:
        self._init_canvas()

    # ------------------------------------------------------------------
    # Canvas management
    # ------------------------------------------------------------------

    def _init_canvas(self) -> None:
        """Allocate a fully transparent BGRA canvas."""
        if HAS_CV2:
            self._canvas = np.zeros((self.height, self.width, 4), dtype=np.uint8)
        else:
            self._canvas = None
        self._prev_point = None
        self._was_drawing = False

    def resize(self, new_width: int, new_height: int) -> None:
        """Resize the canvas, discarding previous strokes."""
        self.width  = max(1, new_width)
        self.height = max(1, new_height)
        self._init_canvas()

    def clear(self) -> None:
        """Erase all strokes — reset to fully transparent."""
        if self._canvas is not None:
            self._canvas[:] = 0
        self._prev_point  = None
        self._was_drawing = False

    # ------------------------------------------------------------------
    # Drawing helpers
    # ------------------------------------------------------------------

    @property
    def active_color_bgr(self) -> Tuple[int, int, int]:
        """Current brush BGR colour."""
        idx = max(0, min(self.color_index, ERASER_INDEX - 1))
        return PALETTE[idx][1]

    @property
    def is_eraser(self) -> bool:
        return self.color_index == ERASER_INDEX

    def _clamp(self, x: int, y: int) -> Tuple[int, int]:
        """Clamp pixel coords to canvas bounds."""
        return (
            max(0, min(self.width  - 1, x)),
            max(0, min(self.height - 1, y)),
        )

    def _draw_stroke(self, pt_a: Tuple[int, int], pt_b: Tuple[int, int]) -> None:
        """Draw a single stroke segment on the BGRA canvas."""
        if self._canvas is None:
            return
        if self.is_eraser:
            # Eraser: set alpha to 0 along the stroke path
            cv2.line(self._canvas, pt_a, pt_b, (0, 0, 0, 0), ERASER_THICKNESS, cv2.LINE_AA)
        else:
            b, g, r = self.active_color_bgr
            cv2.line(self._canvas, pt_a, pt_b, (b, g, r, 255), self.brush_thickness, cv2.LINE_AA)

    # ------------------------------------------------------------------
    # Per-frame processing
    # ------------------------------------------------------------------

    def process_frame(
        self,
        frame: "np.ndarray",
        detected_hands: list,
        finger_result: object = None,
    ) -> "np.ndarray":
        """Draw on canvas from hand landmarks then blend onto frame.

        Args:
            frame:          BGR OpenCV frame (modified in-place).
            detected_hands: List of DetectedHand from HandTracker.
            finger_result:  FrameFingerResult from FingerCounter (or None).

        Returns:
            BGR frame with the canvas overlay blended in.
        """
        if not HAS_CV2 or frame is None or self._canvas is None:
            return frame

        h, w = frame.shape[:2]

        # Auto-resize canvas if frame dimensions changed
        if w != self.width or h != self.height:
            self.resize(w, h)

        # Determine drawing state from the first detected hand
        drawing_now = False
        cursor_px: Optional[Tuple[int, int]] = None

        if detected_hands:
            hand       = detected_hands[0]
            landmarks  = getattr(hand, "landmarks", [])

            # Resolve finger_result for the first hand only
            hand_finger_result = finger_result  # FrameFingerResult

            if is_drawing_active(landmarks, hand_finger_result):
                drawing_now = True
                lm = landmarks[_INDEX_TIP]
                raw_x = int(getattr(lm, "x_px", lm.x * w))
                raw_y = int(getattr(lm, "y_px", lm.y * h))
                cursor_px = self._clamp(raw_x, raw_y)

        if drawing_now and cursor_px is not None:
            if self._was_drawing and self._prev_point is not None:
                # Continue existing stroke
                self._draw_stroke(self._prev_point, cursor_px)
            else:
                # Pen just touched down — draw a single dot to avoid gaps
                if self.is_eraser:
                    cv2.circle(self._canvas, cursor_px, ERASER_THICKNESS // 2,
                               (0, 0, 0, 0), -1, cv2.LINE_AA)
                else:
                    b, g, r = self.active_color_bgr
                    cv2.circle(self._canvas, cursor_px, self.brush_thickness // 2,
                               (b, g, r, 255), -1, cv2.LINE_AA)
            self._prev_point  = cursor_px
            self._was_drawing = True
        else:
            # Pen lifted — reset continuity tracker
            self._prev_point  = None
            self._was_drawing = False

        # Blend canvas onto the BGR frame using the alpha channel
        frame = self._blend(frame)
        return frame

    def _blend(self, frame: "np.ndarray") -> "np.ndarray":
        """Alpha-blend the BGRA canvas onto a BGR frame."""
        if self._canvas is None:
            return frame

        # Split canvas channels
        canvas_bgr   = self._canvas[:, :, :3]
        alpha_mask   = self._canvas[:, :, 3:4].astype(np.float32) / 255.0

        frame_f = frame.astype(np.float32)
        canvas_f = canvas_bgr.astype(np.float32)

        blended = frame_f * (1.0 - alpha_mask) + canvas_f * alpha_mask
        return blended.clip(0, 255).astype(np.uint8)

    # ------------------------------------------------------------------
    # Color palette helpers
    # ------------------------------------------------------------------

    def set_color_by_index(self, idx: int) -> None:
        """Select a color (or eraser) by index into PALETTE."""
        self.color_index = max(0, min(len(PALETTE) - 1, idx))

    def set_eraser(self) -> None:
        """Switch to eraser mode."""
        self.color_index = ERASER_INDEX

    @staticmethod
    def palette_names() -> List[str]:
        """Return ordered list of color names including 'Eraser'."""
        return [name for name, _ in PALETTE]
