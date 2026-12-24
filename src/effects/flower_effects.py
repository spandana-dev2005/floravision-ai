"""FloraVision AI - Flower Effects Engine.

Renders procedurally drawn floral overlays directly onto OpenCV BGR frames
using transparent alpha blending. No external image files required — every
flower is drawn with OpenCV primitives (ellipses, circles, lines, arcs).

Design goals:
- Smooth per-frame rotation so flowers feel alive.
- Glow ring behind each flower for visibility against any background.
- Green stem anchoring flower to the fingertip skin.
- Flowers appear ONLY on raised (extended) fingertips.
- Supports both hands simultaneously with distinct colour palettes.
- Floral crown rendered above detected faces with EMA smoothing.
"""

import math
from typing import List, Any, Optional, Dict, Tuple

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:
    HAS_CV2 = False


# ---------------------------------------------------------------------------
# Colour palettes (BGR), one per finger slot (Thumb → Pinky)
# ---------------------------------------------------------------------------
_PETAL_PALETTES = [
    (210, 110, 230),   # Thumb  — soft lilac
    (100, 180, 255),   # Index  — peach-coral (BGR: R=255 G=180 B=100)
    (80,  220, 160),   # Middle — mint green
    (60,  120, 255),   # Ring   — rose-orange
    (220, 180,  90),   # Pinky  — periwinkle-gold
]
_GLOW_PALETTES = [
    (240, 160, 255),   # Thumb glow
    (160, 210, 255),   # Index glow
    (140, 255, 210),   # Middle glow
    (140, 180, 255),   # Ring glow
    (255, 220, 140),   # Pinky glow
]
_CENTRE_COLOR   = (60, 230, 255)   # Bright yellow-white centre (BGR)
_CENTRE_RIM     = (40, 160, 180)
_STEM_COLOR     = (40, 160, 60)    # Rich green stem
_LEAF_COLOR     = (55, 180, 75)


def _draw_glow(canvas: Any, cx: int, cy: int, radius: int, glow_color: tuple) -> None:
    """Draw a soft radial glow ring behind the flower using nested circles."""
    for r_extra, alpha_frac in [(radius + 14, 0.18), (radius + 8, 0.28), (radius + 3, 0.38)]:
        glow_layer = canvas.copy()
        cv2.circle(glow_layer, (cx, cy), r_extra, glow_color, -1, cv2.LINE_AA)
        cv2.addWeighted(glow_layer, alpha_frac, canvas, 1.0 - alpha_frac, 0, canvas)


def _draw_stem(canvas: Any, cx: int, cy: int, stem_len: int, angle_offset: float) -> None:
    """Draw a short green stem + tiny leaf below the flower centre."""
    # Stem: angled slightly for liveliness
    sway = int(stem_len * 0.15 * math.sin(angle_offset * 2.0))
    bx, by = cx + sway, cy + stem_len
    cv2.line(canvas, (cx, cy), (bx, by), _STEM_COLOR, 3, cv2.LINE_AA)

    # Small oval leaf
    leaf_cx = cx + sway // 2 + int(stem_len * 0.18)
    leaf_cy = cy + stem_len // 2
    cv2.ellipse(canvas, (leaf_cx, leaf_cy), (max(stem_len // 5, 4), max(stem_len // 9, 2)),
                30, 0, 360, _LEAF_COLOR, -1, cv2.LINE_AA)


def _draw_flower(
    canvas: Any,
    cx: int,
    cy: int,
    radius: int,
    petal_color: tuple,
    num_petals: int = 6,
    angle_offset: float = 0.0,
) -> None:
    """Draw a single procedural flower: glow → stem → petals → centre disk → stamens."""

    # ---- Outer petal shadow for depth ----
    shadow_color = tuple(max(0, c - 55) for c in petal_color)
    petal_length  = int(radius * 1.55)
    petal_width   = max(int(radius * 0.58), 3)

    for i in range(num_petals):
        angle = angle_offset + (2 * math.pi * i / num_petals)
        # Offset petal centre outward
        px = int(cx + petal_length * 0.52 * math.cos(angle))
        py = int(cy + petal_length * 0.52 * math.sin(angle))
        # Shadow petal (slightly larger, drawn first)
        cv2.ellipse(canvas, (px, py), (petal_length // 2 + 2, petal_width + 1),
                    math.degrees(angle), 0, 360, shadow_color, -1, cv2.LINE_AA)
        # Main filled petal
        cv2.ellipse(canvas, (px, py), (petal_length // 2, petal_width),
                    math.degrees(angle), 0, 360, petal_color, -1, cv2.LINE_AA)
        # Bright white highlight rim
        cv2.ellipse(canvas, (px, py), (petal_length // 2, petal_width),
                    math.degrees(angle), 0, 360, (255, 255, 255), 1, cv2.LINE_AA)

    # ---- Yellow-white centre disk ----
    cr = max(int(radius * 0.44), 4)
    cv2.circle(canvas, (cx, cy), cr + 1, _CENTRE_RIM,  -1, cv2.LINE_AA)
    cv2.circle(canvas, (cx, cy), cr,     _CENTRE_COLOR, -1, cv2.LINE_AA)

    # ---- Stamen dots in a ring inside the centre ----
    stamen_r = max(int(radius * 0.12), 1)
    num_stamen = 6
    for i in range(num_stamen):
        sa = angle_offset + 2 * math.pi * i / num_stamen
        sx = int(cx + cr * 0.55 * math.cos(sa))
        sy = int(cy + cr * 0.55 * math.sin(sa))
        cv2.circle(canvas, (sx, sy), stamen_r, (50, 40, 15), -1, cv2.LINE_AA)

    # ---- Tiny sparkle dots at petal tips ----
    for i in range(num_petals):
        angle = angle_offset + (2 * math.pi * i / num_petals)
        tip_x = int(cx + petal_length * 0.95 * math.cos(angle))
        tip_y = int(cy + petal_length * 0.95 * math.sin(angle))
        cv2.circle(canvas, (tip_x, tip_y), max(int(radius * 0.08), 1), (255, 255, 255), -1, cv2.LINE_AA)


class FlowerEffects:
    """Renders floral overlays pinned to detected raised fingertips.

    Each raised fingertip receives:
      1. A soft radial glow ring (improves visibility on any background).
      2. A short green stem anchored at the fingertip.
      3. A multi-petal flower with shadow depth, white rims, and sparkle tips.
      4. A bright centre disk with stamen dots.

    Flowers gently rotate at ~2 °/frame for a living, animated feel.
    Alpha blending at 0.88 keeps the flower vivid while the hand skeleton shows through.
    """

    # Flower radius as a fraction of the frame's shorter dimension
    FLOWER_RADIUS_FRACTION = 0.042
    # Opacity of the drawn flower layer
    ALPHA = 0.88

    def __init__(self, asset_dir: Optional[str] = None) -> None:
        self.asset_dir = asset_dir
        # Independent rotation angle per slot (up to 10 fingertips across 2 hands)
        self._angle_offsets: List[float] = [0.0] * 10
        self._frame_count: int = 0

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def apply_fingertip_blossoms(
        self,
        frame: Any,
        detected_hands: List[Any],
        finger_result: Any = None,
    ) -> Any:
        """Render a glowing flower at every raised fingertip.

        Args:
            frame:          BGR OpenCV frame to draw on.
            detected_hands: List of DetectedHand objects from HandTracker.
            finger_result:  Optional FrameFingerResult from FingerCounter.
                            When provided, flowers appear only on *raised*
                            fingers; when None, all fingertips get flowers.

        Returns:
            Modified BGR frame with flower overlays blended in.
        """
        if not HAS_CV2 or frame is None or not detected_hands:
            return frame

        h, w = frame.shape[:2]
        flower_radius = max(int(min(h, w) * self.FLOWER_RADIUS_FRACTION), 12)
        stem_len      = max(int(flower_radius * 0.85), 8)

        # Build a fresh overlay canvas equal to the original frame
        overlay = frame.copy()

        # Map "left"/"right" → per-finger raised states, if available
        finger_states_by_hand: Dict[str, Dict[str, bool]] = {}
        if finger_result is not None and hasattr(finger_result, "hands"):
            for hand_res in finger_result.hands:
                key = hand_res.handedness.lower()
                finger_states_by_hand[key] = hand_res.finger_states

        # MediaPipe landmark indices for the 5 fingertips
        TIP_LANDMARK_INDICES = [4, 8, 12, 16, 20]
        FINGER_NAMES         = ["Thumb", "Index", "Middle", "Ring", "Pinky"]

        slot = 0   # global slot selects the angle-offset for each flower
        for hand in detected_hands:
            landmarks = getattr(hand, "landmarks", [])
            if len(landmarks) < 21:
                slot += 5
                continue

            handedness = getattr(hand, "handedness", "").lower()
            states     = finger_states_by_hand.get(handedness, {})

            for fi, (tip_idx, fname) in enumerate(zip(TIP_LANDMARK_INDICES, FINGER_NAMES)):
                # Skip if finger is known to be folded
                is_raised = states.get(fname, True) if states else True
                if not is_raised:
                    slot += 1
                    continue

                lm = landmarks[tip_idx]
                cx = int(getattr(lm, "x_px", lm.x * w))
                cy = int(getattr(lm, "y_px", lm.y * h))

                # Clamp so the flower is never clipped at the image edge
                cx = max(flower_radius + stem_len + 6, min(w - flower_radius - 6, cx))
                cy = max(flower_radius + 6, min(h - flower_radius + stem_len + 6, cy))

                palette_idx = fi % len(_PETAL_PALETTES)
                petal_color = _PETAL_PALETTES[palette_idx]
                glow_color  = _GLOW_PALETTES[palette_idx]
                angle_off   = self._angle_offsets[slot % len(self._angle_offsets)]

                # Layer 1: soft glow halo
                _draw_glow(overlay, cx, cy, flower_radius, glow_color)
                # Layer 2: stem + leaf
                _draw_stem(overlay, cx, cy, stem_len, angle_off)
                # Layer 3: full flower
                _draw_flower(overlay, cx, cy, flower_radius, petal_color,
                             angle_offset=angle_off)
                slot += 1

        # Advance slow rotation for the next frame
        self._frame_count += 1
        if self._frame_count % 2 == 0:   # update every 2 frames ≈ 15 rotation steps/s
            for i in range(len(self._angle_offsets)):
                self._angle_offsets[i] += 0.038   # ~2.2 °/frame at 30 fps

        # Alpha-blend the flower overlay onto the original frame
        cv2.addWeighted(overlay, self.ALPHA, frame, 1.0 - self.ALPHA, 0, frame)
        return frame

    def get_raised_fingertip_positions(
        self,
        detected_hands: List[Any],
        finger_result: Any,
        frame_w: int,
        frame_h: int,
    ) -> List[Dict[str, Any]]:
        """Return pixel positions of raised fingertips across all detected hands.

        Useful for unit tests and any downstream effect that needs tip coordinates
        without drawing a flower.

        Returns:
            List of dicts: {"hand": handedness, "finger": name, "x": px, "y": py}
        """
        TIP_LANDMARK_INDICES = [4, 8, 12, 16, 20]
        FINGER_NAMES         = ["Thumb", "Index", "Middle", "Ring", "Pinky"]

        finger_states_by_hand: Dict[str, Dict[str, bool]] = {}
        if finger_result is not None and hasattr(finger_result, "hands"):
            for hand_res in finger_result.hands:
                finger_states_by_hand[hand_res.handedness.lower()] = hand_res.finger_states

        positions = []
        for hand in detected_hands:
            landmarks  = getattr(hand, "landmarks", [])
            handedness = getattr(hand, "handedness", "Unknown").lower()
            if len(landmarks) < 21:
                continue
            states = finger_states_by_hand.get(handedness, {})
            for tip_idx, fname in zip(TIP_LANDMARK_INDICES, FINGER_NAMES):
                is_raised = states.get(fname, True) if states else True
                if not is_raised:
                    continue
                lm = landmarks[tip_idx]
                px = int(getattr(lm, "x_px", lm.x * frame_w))
                py = int(getattr(lm, "y_px", lm.y * frame_h))
                positions.append({"hand": handedness, "finger": fname, "x": px, "y": py})
        return positions

    # ------------------------------------------------------------------
    # Floral Crown — anchored to detected face bounding boxes
    # ------------------------------------------------------------------

    # EMA smoothing factor for crown position (0 = no smoothing, 1 = frozen)
    _CROWN_ALPHA = 0.30   # weight of new measurement; 1-alpha = carry-over

    def apply_floral_crown(
        self,
        frame: Any,
        face_boxes: List[Any],
    ) -> Any:
        """Render a decorative floral crown above each detected face.

        Args:
            frame:      BGR OpenCV frame to draw on.
            face_boxes: List of FaceBox objects from FaceDetector.

        Returns:
            Modified BGR frame with crown overlay blended in.
        """
        if not HAS_CV2 or frame is None or not face_boxes:
            # Reset smoothed positions when no face present
            self._crown_smooth: Dict[int, Tuple[float, float, float]] = {}
            return frame

        h, w = frame.shape[:2]
        overlay = frame.copy()

        for face_idx, face in enumerate(face_boxes):
            cx, cy = face.crown_anchor_px(w, h)
            face_w = face.face_width_px()

            # EMA position smoothing — keyed by face slot index
            smooth_store = getattr(self, "_crown_smooth", {})
            if face_idx in smooth_store:
                prev_cx, prev_cy, prev_fw = smooth_store[face_idx]
                alpha = self._CROWN_ALPHA
                cx  = int(alpha * cx  + (1 - alpha) * prev_cx)
                cy  = int(alpha * cy  + (1 - alpha) * prev_cy)
                face_w = int(alpha * face_w + (1 - alpha) * prev_fw)
            smooth_store[face_idx] = (float(cx), float(cy), float(face_w))
            self._crown_smooth = smooth_store

            crown_w = int(face_w * 1.10)   # crown slightly wider than face
            crown_w = max(60, min(w - 20, crown_w))

            # Clamp crown centre
            cx = max(crown_w // 2 + 10, min(w - crown_w // 2 - 10, cx))
            cy = max(20, min(h - 20, cy))

            self._draw_crown(overlay, cx, cy, crown_w, face_idx)

        cv2.addWeighted(overlay, 0.90, frame, 0.10, 0, frame)
        return frame

    def _draw_crown(
        self,
        canvas: Any,
        cx: int,
        cy: int,
        crown_w: int,
        face_idx: int,
    ) -> None:
        """Draw a full floral crown centred at (cx, cy) with the given width."""
        half_w = crown_w // 2
        arch_h = max(int(crown_w * 0.22), 18)   # height of the base arch band
        base_y = cy + arch_h // 2               # bottom edge of the band

        # --- 1. Crown base band (layered arcs for a golden metallic look) ---
        _GOLD_DARK    = (15, 110, 180)   # BGR: rich amber shadow
        _GOLD_MID     = (30, 165, 240)   # BGR: warm gold
        _GOLD_LIGHT   = (80, 210, 255)   # BGR: bright highlight
        _JEWEL_RUBY   = (50,  50, 220)   # BGR: deep ruby accent
        _JEWEL_SAPPH  = (200,  80,  40)  # BGR: sapphire accent

        # Thick dark stroke first (shadow)
        cv2.ellipse(
            canvas, (cx, base_y),
            (half_w, arch_h), 0, 180, 360,
            _GOLD_DARK, arch_h, cv2.LINE_AA,
        )
        # Mid gold
        cv2.ellipse(
            canvas, (cx, base_y),
            (half_w, arch_h), 0, 180, 360,
            _GOLD_MID, arch_h - 4, cv2.LINE_AA,
        )
        # Bright highlight stripe
        cv2.ellipse(
            canvas, (cx, base_y),
            (half_w - 4, arch_h - 6), 0, 185, 355,
            _GOLD_LIGHT, 2, cv2.LINE_AA,
        )

        # Jewel accents in band
        for jx_off, jcol in [(-half_w // 3, _JEWEL_RUBY), (0, _JEWEL_SAPPH),
                              (half_w // 3, _JEWEL_RUBY)]:
            jx = cx + jx_off
            jy = base_y - arch_h // 3
            cv2.circle(canvas, (jx, jy), max(5, arch_h // 4), jcol, -1, cv2.LINE_AA)
            cv2.circle(canvas, (jx, jy), max(5, arch_h // 4), _GOLD_LIGHT, 1, cv2.LINE_AA)

        # --- 2. Crown spires (vertical gold tines above the band) ---
        spire_heights = [0.75, 0.55, 1.00, 0.55, 0.75]  # relative heights
        num_spires    = len(spire_heights)
        spire_xs      = [
            int(cx - half_w * 0.80 + (i * half_w * 1.60 / (num_spires - 1)))
            for i in range(num_spires)
        ]
        spire_base_y = base_y - arch_h // 2
        max_spire_h  = int(crown_w * 0.32)

        for i, (sx, sh_frac) in enumerate(zip(spire_xs, spire_heights)):
            sh = int(max_spire_h * sh_frac)
            # Dark outline
            cv2.line(canvas, (sx, spire_base_y), (sx, spire_base_y - sh),
                     _GOLD_DARK, 5, cv2.LINE_AA)
            # Gold fill
            cv2.line(canvas, (sx, spire_base_y), (sx, spire_base_y - sh),
                     _GOLD_MID, 3, cv2.LINE_AA)
            # Diamond tip
            tip_y = spire_base_y - sh
            tip_size = max(5, int(crown_w * 0.028))
            pts = [
                [sx,            tip_y - tip_size * 2],
                [sx + tip_size, tip_y],
                [sx,            tip_y + tip_size],
                [sx - tip_size, tip_y],
            ]
            import numpy as _np
            cv2.fillPoly(canvas, [_np.array(pts, dtype=_np.int32)], _GOLD_MID)
            cv2.polylines(canvas, [_np.array(pts, dtype=_np.int32)],
                          True, _GOLD_LIGHT, 1, cv2.LINE_AA)

        # --- 3. Flowers along the crown band ---
        flower_r = max(10, int(crown_w * 0.082))
        stem_l   = max(6, int(flower_r * 0.6))

        # 5 flowers positioned between the spires
        flower_xs = [
            int(cx - half_w * 0.82 + (i * half_w * 1.64 / 4))
            for i in range(5)
        ]
        flower_y = spire_base_y - max_spire_h // 3

        for fi, (fx, _) in enumerate(zip(flower_xs, range(5))):
            angle_off = self._angle_offsets[(face_idx * 5 + fi) % len(self._angle_offsets)]
            palette_idx = fi % len(_PETAL_PALETTES)
            _draw_glow(canvas, fx, flower_y, flower_r, _GLOW_PALETTES[palette_idx])
            _draw_stem(canvas, fx, flower_y, stem_l, angle_off)
            _draw_flower(canvas, fx, flower_y, flower_r, _PETAL_PALETTES[palette_idx],
                         num_petals=6, angle_offset=angle_off)

    # ------------------------------------------------------------------
    # Stub methods for future extension
    # ------------------------------------------------------------------

    def apply_petal_particles(self, frame: Any, palm_position: Any) -> Any:
        """Simulate drifting petal particle physics around palm coordinates."""
        return frame
