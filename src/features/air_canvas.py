"""FloraVision AI - Thread-Safe Air Canvas.

Enables in-air drawing using the index fingertip as a virtual paintbrush.

Drawing rules
-------------
- Draw mode is ACTIVE ONLY when:
  - Index finger is raised, AND
  - Middle, Ring, and Pinky fingers are folded.
  (Prevents accidental drawing from Peace Sign, Rock Sign, or Open Palm.)
- Pen lifts cleanly when the gesture ends or the hand leaves view.
- A persistent BGRA canvas stores strokes and composites ONLY the dirty ROI
  (skipping blending entirely when the canvas is empty).

Thread safety
-------------
GUI actions (`set_color_by_index`, `set_eraser`, `set_brush_thickness`,
`clear`) enqueue commands drained safely on the worker thread at the start of
`process_frame()` AND are also guarded by an internal `RLock` so snapshots/PNG
exports and unit tests calling methods directly from one thread remain safe.
"""

from __future__ import annotations

import math
import queue
import threading
from dataclasses import dataclass, field
from typing import Any, List, Optional, Tuple

from src.tracking.hand_identity import select_control_hand

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:  # pragma: no cover
    HAS_CV2 = False


# ---------------------------------------------------------------------------
# Color palette (6 botanical colors + Eraser)
# ---------------------------------------------------------------------------

PALETTE: List[Tuple[str, Tuple[int, int, int]]] = [
    ("Rose",   (100, 80,  240)),   # BGR: vivid rose
    ("Violet", (215, 75,  160)),   # BGR: botanical violet
    ("Sky",    (235, 175,  55)),   # BGR: sky blue
    ("Mint",   (125, 205,  80)),   # BGR: fresh mint
    ("Gold",   (45,  195, 245)),   # BGR: warm gold
    ("Coral",  (95,  135, 255)),   # BGR: soft coral
    ("Eraser", (0,   0,    0)),    # sentinel — punches alpha=0 holes
]

ERASER_INDEX: int = len(PALETTE) - 1

DEFAULT_BRUSH_THICKNESS: int = 8
MIN_BRUSH_THICKNESS: int = 2
MAX_BRUSH_THICKNESS: int = 32
ERASER_MULTIPLIER: float = 4.0

# Landmark indices (MediaPipe 21-point model)
_WRIST = 0
_INDEX_MCP = 5
_INDEX_TIP = 8
_MIDDLE_PIP = 10
_MIDDLE_TIP = 12
_RING_PIP = 14
_RING_TIP = 16
_PINKY_PIP = 18
_PINKY_TIP = 20


# ---------------------------------------------------------------------------
# Drawing activation helper
# ---------------------------------------------------------------------------

def _match_finger_states(hand: Any, finger_result: Any) -> Optional[dict]:
    """Find FingerCounter finger_states matching ``hand`` by track_id or handedness."""
    if finger_result is None or not hasattr(finger_result, "hands"):
        return None
    fr_hands = getattr(finger_result, "hands", [])
    if not fr_hands:
        return None
    if hand is not None:
        tid = int(getattr(hand, "track_id", -1))
        if tid >= 0:
            for fh in fr_hands:
                if int(getattr(fh, "track_id", -2)) == tid:
                    return getattr(fh, "finger_states", None)
        handedness = str(getattr(hand, "handedness", "")).lower()
        if handedness:
            for fh in fr_hands:
                if str(getattr(fh, "handedness", "")).lower() == handedness:
                    return getattr(fh, "finger_states", None)
    return getattr(fr_hands[0], "finger_states", None)


def is_drawing_active(landmarks: list, finger_result: object, hand: Any = None) -> bool:
    """Return True strictly for the pointing drawing gesture.

    Condition: Index UP, and Middle, Ring, and Pinky DOWN.
    This prevents Rock Sign (index+pinky), Peace Sign (index+middle), and
    Open Palm from accidentally painting on the Air Canvas.
    """
    if not landmarks or len(landmarks) < 21:
        return False

    states = _match_finger_states(hand, finger_result)
    if states:
        index_up = bool(states.get("Index", False))
        middle_up = bool(states.get("Middle", False))
        ring_up = bool(states.get("Ring", False))
        pinky_up = bool(states.get("Pinky", False))
        return index_up and not middle_up and not ring_up and not pinky_up

    # Geometric fallback when FingerCounter result is absent
    def _dist(a: Any, b: Any) -> float:
        return math.hypot(a.x - b.x, a.y - b.y)

    wrist = landmarks[_WRIST]
    index_up = (
        _dist(landmarks[_INDEX_TIP], wrist) > _dist(landmarks[_INDEX_MCP], wrist) * 1.2
        and landmarks[_INDEX_TIP].y < landmarks[_INDEX_MCP].y
    )
    middle_up = (
        _dist(landmarks[_MIDDLE_TIP], wrist) > _dist(landmarks[_MIDDLE_PIP], wrist) * 1.05
        and landmarks[_MIDDLE_TIP].y < landmarks[_MIDDLE_PIP].y
    )
    ring_up = (
        _dist(landmarks[_RING_TIP], wrist) > _dist(landmarks[_RING_PIP], wrist) * 1.05
        and landmarks[_RING_TIP].y < landmarks[_RING_PIP].y
    )
    pinky_up = (
        _dist(landmarks[_PINKY_TIP], wrist) > _dist(landmarks[_PINKY_PIP], wrist) * 1.05
        and landmarks[_PINKY_TIP].y < landmarks[_PINKY_PIP].y
    )
    return bool(index_up and not middle_up and not ring_up and not pinky_up)


# ---------------------------------------------------------------------------
# Main AirCanvas class
# ---------------------------------------------------------------------------

@dataclass
class AirCanvas:
    """Thread-safe persistent BGRA canvas with dirty-ROI alpha blending."""

    width: int = 1280
    height: int = 720
    color_index: int = 0
    brush_thickness: int = DEFAULT_BRUSH_THICKNESS

    _canvas: object = field(default=None, init=False, repr=False)
    _prev_point: Optional[Tuple[int, int]] = field(default=None, init=False, repr=False)
    _was_drawing: bool = field(default=False, init=False, repr=False)
    _control_track_id: Optional[int] = field(default=None, init=False, repr=False)
    _is_empty: bool = field(default=True, init=False, repr=False)
    _dirty_bbox: Optional[Tuple[int, int, int, int]] = field(default=None, init=False, repr=False)
    _lock: threading.RLock = field(default_factory=threading.RLock, init=False, repr=False)
    _cmd_queue: "queue.SimpleQueue[Tuple[str, Any]]" = field(
        default_factory=queue.SimpleQueue, init=False, repr=False
    )

    def __post_init__(self) -> None:
        self._init_canvas()

    def _init_canvas(self) -> None:
        if HAS_CV2:
            self._canvas = np.zeros((self.height, self.width, 4), dtype=np.uint8)
        else:
            self._canvas = None
        self._prev_point = None
        self._was_drawing = False
        self._is_empty = True
        self._dirty_bbox = None

    # ------------------------------------------------------------------
    # Thread-safe public controls (safe from Qt GUI thread)
    # ------------------------------------------------------------------

    def enqueue_color(self, idx: int) -> None:
        """Thread-safely schedule a color/eraser change for the worker thread."""
        self._cmd_queue.put(("color", int(idx)))

    def enqueue_brush_thickness(self, thickness: int) -> None:
        """Thread-safely schedule a brush size change."""
        self._cmd_queue.put(("thickness", int(thickness)))

    def enqueue_clear(self) -> None:
        """Thread-safely schedule clearing all canvas strokes."""
        self._cmd_queue.put(("clear", None))

    def _drain_commands(self) -> None:
        while True:
            try:
                cmd, val = self._cmd_queue.get_nowait()
            except queue.Empty:
                break
            if cmd == "color":
                self.set_color_by_index(val)
            elif cmd == "thickness":
                self.set_brush_thickness(val)
            elif cmd == "clear":
                self.clear()

    def set_color_by_index(self, idx: int) -> None:
        with self._lock:
            self.color_index = max(0, min(len(PALETTE) - 1, int(idx)))

    def set_eraser(self) -> None:
        with self._lock:
            self.color_index = ERASER_INDEX

    def set_brush_thickness(self, thickness: int) -> None:
        with self._lock:
            self.brush_thickness = max(MIN_BRUSH_THICKNESS, min(MAX_BRUSH_THICKNESS, int(thickness)))

    def lift_pen(self) -> None:
        """Reset stroke continuity (call when switching modes or losing camera)."""
        with self._lock:
            self._prev_point = None
            self._was_drawing = False
            self._control_track_id = None

    def resize(self, new_width: int, new_height: int, preserve: bool = True) -> None:
        """Resize the canvas, preserving existing strokes when ``preserve=True``."""
        with self._lock:
            nw = max(1, int(new_width))
            nh = max(1, int(new_height))
            if HAS_CV2 and preserve and self._canvas is not None and not self._is_empty:
                resized = cv2.resize(self._canvas, (nw, nh), interpolation=cv2.INTER_LINEAR)
                sx = nw / max(1, self.width)
                sy = nh / max(1, self.height)
                if self._dirty_bbox is not None:
                    x1, y1, x2, y2 = self._dirty_bbox
                    self._dirty_bbox = (
                        max(0, int(x1 * sx) - 2),
                        max(0, int(y1 * sy) - 2),
                        min(nw, int(math.ceil(x2 * sx)) + 2),
                        min(nh, int(math.ceil(y2 * sy)) + 2),
                    )
                self.width, self.height = nw, nh
                self._canvas = resized
                self._prev_point = None
                self._was_drawing = False
            else:
                self.width, self.height = nw, nh
                self._init_canvas()

    def clear(self) -> None:
        """Erase all strokes and reset dirty tracking."""
        with self._lock:
            if self._canvas is not None:
                self._canvas[:] = 0
            self._prev_point = None
            self._was_drawing = False
            self._is_empty = True
            self._dirty_bbox = None

    # ------------------------------------------------------------------
    # Properties & helpers
    # ------------------------------------------------------------------

    @property
    def is_empty(self) -> bool:
        with self._lock:
            return self._is_empty

    @property
    def active_color_bgr(self) -> Tuple[int, int, int]:
        with self._lock:
            idx = max(0, min(self.color_index, ERASER_INDEX - 1))
            return PALETTE[idx][1]

    @property
    def is_eraser(self) -> bool:
        with self._lock:
            return self.color_index == ERASER_INDEX

    @property
    def eraser_thickness(self) -> int:
        with self._lock:
            return max(24, int(self.brush_thickness * ERASER_MULTIPLIER))

    def _clamp(self, x: int, y: int) -> Tuple[int, int]:
        return (
            max(0, min(self.width - 1, int(x))),
            max(0, min(self.height - 1, int(y))),
        )

    def _expand_dirty(self, pt_a: Tuple[int, int], pt_b: Tuple[int, int], radius: int) -> None:
        pad = radius + 4
        nx1 = max(0, min(pt_a[0], pt_b[0]) - pad)
        ny1 = max(0, min(pt_a[1], pt_b[1]) - pad)
        nx2 = min(self.width, max(pt_a[0], pt_b[0]) + pad)
        ny2 = min(self.height, max(pt_a[1], pt_b[1]) + pad)
        if self._dirty_bbox is None:
            self._dirty_bbox = (nx1, ny1, nx2, ny2)
        else:
            ox1, oy1, ox2, oy2 = self._dirty_bbox
            self._dirty_bbox = (min(ox1, nx1), min(oy1, ny1), max(ox2, nx2), max(oy2, ny2))

    def _draw_stroke(self, pt_a: Tuple[int, int], pt_b: Tuple[int, int]) -> None:
        with self._lock:
            if self._canvas is None:
                return
            if self.is_eraser:
                eth = self.eraser_thickness
                cv2.line(self._canvas, pt_a, pt_b, (0, 0, 0, 0), eth, cv2.LINE_AA)
                if self._dirty_bbox is not None and not np.any(self._canvas[:, :, 3] > 0):
                    self._is_empty = True
                    self._dirty_bbox = None
            else:
                b, g, r = self.active_color_bgr
                cv2.line(self._canvas, pt_a, pt_b, (b, g, r, 255), self.brush_thickness, cv2.LINE_AA)
                self._is_empty = False
                self._expand_dirty(pt_a, pt_b, self.brush_thickness)

    def _draw_dot(self, pt: Tuple[int, int]) -> None:
        with self._lock:
            if self._canvas is None:
                return
            if self.is_eraser:
                eth = self.eraser_thickness
                cv2.circle(self._canvas, pt, max(1, eth // 2), (0, 0, 0, 0), -1, cv2.LINE_AA)
                if self._dirty_bbox is not None and not np.any(self._canvas[:, :, 3] > 0):
                    self._is_empty = True
                    self._dirty_bbox = None
            else:
                b, g, r = self.active_color_bgr
                radius = max(1, self.brush_thickness // 2)
                cv2.circle(self._canvas, pt, radius, (b, g, r, 255), -1, cv2.LINE_AA)
                self._is_empty = False
                self._expand_dirty(pt, pt, radius + 2)

    # ------------------------------------------------------------------
    # Per-frame processing
    # ------------------------------------------------------------------

    def process_frame(
        self,
        frame: "np.ndarray",
        detected_hands: list,
        finger_result: object = None,
        draw_cursor: bool = False,
    ) -> "np.ndarray":
        """Drain pending UI commands, update stroke state, and ROI-blend canvas."""
        self._drain_commands()
        if not HAS_CV2 or frame is None:
            return frame

        with self._lock:
            if self._canvas is None:
                return frame
            h, w = frame.shape[:2]
            if w != self.width or h != self.height:
                self.resize(w, h, preserve=True)

            drawing_now = False
            cursor_px: Optional[Tuple[int, int]] = None

            control_hand = select_control_hand(
                detected_hands,
                current_track_id=self._control_track_id,
                preferred_handedness="right",
            )
            if control_hand is not None:
                tid = int(getattr(control_hand, "track_id", -1))
                self._control_track_id = tid if tid >= 0 else None
                landmarks = getattr(control_hand, "landmarks", [])
                if len(landmarks) >= 21:
                    lm = landmarks[_INDEX_TIP]
                    raw_x = int(getattr(lm, "x_px", lm.x * w))
                    raw_y = int(getattr(lm, "y_px", lm.y * h))
                    cursor_px = self._clamp(raw_x, raw_y)
                    if is_drawing_active(landmarks, finger_result, hand=control_hand):
                        drawing_now = True
            else:
                self._control_track_id = None

            if drawing_now and cursor_px is not None:
                if self._was_drawing and self._prev_point is not None:
                    self._draw_stroke(self._prev_point, cursor_px)
                else:
                    self._draw_dot(cursor_px)
                self._prev_point = cursor_px
                self._was_drawing = True
            else:
                self._prev_point = None
                self._was_drawing = False

            frame = self._blend(frame)

            if draw_cursor and cursor_px is not None:
                self._draw_cursor_indicator(frame, cursor_px, drawing_now)

            return frame

    def _draw_cursor_indicator(
        self,
        frame: "np.ndarray",
        cursor_px: Tuple[int, int],
        drawing_now: bool,
    ) -> None:
        """Render non-baked brush preview ring on the live video frame."""
        if self.is_eraser:
            r = max(8, self.eraser_thickness // 2)
            color = (255, 255, 255)
            cv2.circle(frame, cursor_px, r, (60, 60, 60), 2, cv2.LINE_AA)
            cv2.circle(frame, cursor_px, max(1, r - 1), color, 1, cv2.LINE_AA)
        else:
            r = max(5, self.brush_thickness // 2 + 2)
            bgr = self.active_color_bgr
            if drawing_now:
                cv2.circle(frame, cursor_px, r, bgr, -1, cv2.LINE_AA)
                cv2.circle(frame, cursor_px, r + 2, (255, 255, 255), 2, cv2.LINE_AA)
            else:
                cv2.circle(frame, cursor_px, r + 2, (255, 255, 255), 2, cv2.LINE_AA)
                cv2.circle(frame, cursor_px, r, bgr, 2, cv2.LINE_AA)

    def _blend(self, frame: "np.ndarray") -> "np.ndarray":
        """Blend only the dirty bounding box ROI; skip entirely if canvas is empty."""
        if self._canvas is None or self._is_empty or self._dirty_bbox is None:
            return frame

        fh, fw = frame.shape[:2]
        x1, y1, x2, y2 = self._dirty_bbox
        x1 = max(0, x1)
        y1 = max(0, y1)
        x2 = min(fw, x2)
        y2 = min(fh, y2)
        if x2 <= x1 or y2 <= y1:
            return frame

        c_roi = self._canvas[y1:y2, x1:x2]
        alpha_u8 = c_roi[:, :, 3]
        if not np.any(alpha_u8):
            self._is_empty = True
            self._dirty_bbox = None
            return frame

        f_roi = frame[y1:y2, x1:x2]
        # Fast path: most Air Canvas pixels inside the dirty bbox are either
        # alpha==0 (untouched background) or alpha==255 (solid stroke).
        opaque = alpha_u8 == 255
        if np.any(opaque):
            f_roi[opaque] = c_roi[:, :, :3][opaque]

        partial = (alpha_u8 > 0) & (~opaque)
        if np.any(partial):
            a = alpha_u8[partial].astype(np.uint16)[:, None]
            inv_a = 255 - a
            src = c_roi[:, :, :3][partial].astype(np.uint16)
            dst = f_roi[partial].astype(np.uint16)
            f_roi[partial] = ((dst * inv_a + src * a + 127) // 255).astype(np.uint8)
        return frame

    def blend_overlay_only(self, frame: "np.ndarray") -> "np.ndarray":
        """Composite existing persisted strokes without modifying them."""
        self._drain_commands()
        if not HAS_CV2 or frame is None:
            return frame
        with self._lock:
            if self._canvas is None or self._is_empty:
                return frame
            h, w = frame.shape[:2]
            if w != self.width or h != self.height:
                self.resize(w, h, preserve=True)
            return self._blend(frame)

    # ------------------------------------------------------------------
    # Export / Snapshot helpers (handles Unicode/OneDrive paths via Pillow)
    # ------------------------------------------------------------------

    def get_canvas_copy(self) -> Optional["np.ndarray"]:
        """Return a thread-safe copy of the BGRA canvas array."""
        with self._lock:
            if self._canvas is None:
                return None
            return self._canvas.copy()

    def export_png(self, file_path: str, background_bgr: Optional["np.ndarray"] = None) -> None:
        """Save the Air Canvas drawing as a PNG file.

        Args:
            file_path:      Destination PNG path.
            background_bgr: Optional BGR camera frame to composite behind strokes.
                            When None, exports a transparent RGBA PNG.
        """
        from PIL import Image

        with self._lock:
            if self._canvas is None:
                raise RuntimeError("Canvas buffer is unavailable (OpenCV/NumPy missing).")
            canvas_bgra = self._canvas.copy()

        if background_bgr is not None and HAS_CV2:
            bh, bw = background_bgr.shape[:2]
            ch, cw = canvas_bgra.shape[:2]
            if (bw, bh) != (cw, ch):
                canvas_bgra = cv2.resize(canvas_bgra, (bw, bh), interpolation=cv2.INTER_LINEAR)
            alpha = canvas_bgra[:, :, 3:4].astype(np.float32) / 255.0
            comp_bgr = (
                background_bgr.astype(np.float32) * (1.0 - alpha)
                + canvas_bgra[:, :, :3].astype(np.float32) * alpha
            ).clip(0, 255).astype(np.uint8)
            comp_rgb = cv2.cvtColor(comp_bgr, cv2.COLOR_BGR2RGB)
            img = Image.fromarray(comp_rgb, mode="RGB")
        else:
            rgba = canvas_bgra[:, :, [2, 1, 0, 3]]
            img = Image.fromarray(rgba, mode="RGBA")

        img.save(file_path, format="PNG")

    @staticmethod
    def palette_names() -> List[str]:
        """Return ordered list of color names including 'Eraser'."""
        return [name for name, _ in PALETTE]
