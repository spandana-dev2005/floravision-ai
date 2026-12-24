"""FloraVision AI - Flower Effects & Petal Particle Engine.

Renders procedurally drawn floral overlays directly onto OpenCV BGR frames
using fast, clipped region-of-interest (ROI) alpha blending:
1. Fingertip blossoms — animated 6-petal flowers strictly on raised fingertips.
2. Floral crown — gold band, jewels, spires, botanical leaves, and 5 rotating
   blossoms anchored above detected faces with independent EMA + tilt smoothing.
3. Flower Magic Effects — delta-time petal particle physics triggered by open
   palm gestures and palm movement velocity.
"""

from __future__ import annotations

import math
import random
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:
    HAS_CV2 = False


# ---------------------------------------------------------------------------
# Colour palettes (BGR)
# ---------------------------------------------------------------------------

# Per-finger palettes (Thumb -> Pinky)
_PETAL_PALETTES = [
    (210, 110, 230),   # Thumb  — soft lilac
    (100, 180, 255),   # Index  — peach-coral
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

# Coordinated botanical palette for drifting petal particles (BGR)
MAGIC_PETAL_PALETTE = [
    (235, 175, 215),   # Soft lavender
    (195, 160, 255),   # Soft blossom pink
    (120, 165, 255),   # Warm coral
    (170, 230, 180),   # Fresh mint
    (235, 245, 255),   # Warm cream
    (245, 180, 155),   # Periwinkle
    (110, 215, 250),   # Warm gold
]

_CENTRE_COLOR = (60, 230, 255)   # Bright yellow-white centre (BGR)
_CENTRE_RIM   = (40, 160, 180)
_STEM_COLOR   = (40, 160, 60)    # Rich green stem
_LEAF_COLOR   = (55, 180, 75)
_LEAF_DARK    = (35, 130, 50)

_TIP_LANDMARK_INDICES = (4, 8, 12, 16, 20)
_FINGER_NAMES = ("Thumb", "Index", "Middle", "Ring", "Pinky")
_PALM_INDICES = (0, 5, 9, 13, 17)


# ---------------------------------------------------------------------------
# Clipped ROI Drawing Helpers (no full-frame copies)
# ---------------------------------------------------------------------------

def _safe_clamp(val: int, lo: int, hi: int) -> int:
    """Clamp ``val`` safely even on tiny frames where ``lo > hi``."""
    if lo > hi:
        return (lo + hi) // 2
    return max(lo, min(hi, val))


def _draw_glow(canvas: Any, cx: int, cy: int, radius: int, glow_color: tuple) -> None:
    """Draw a soft radial glow ring using clipped ROI blending."""
    h, w = canvas.shape[:2]
    max_r = radius + 14
    x1 = max(0, cx - max_r - 1)
    y1 = max(0, cy - max_r - 1)
    x2 = min(w, cx + max_r + 2)
    y2 = min(h, cy + max_r + 2)
    if x2 <= x1 or y2 <= y1:
        return

    roi = canvas[y1:y2, x1:x2]
    lx, ly = cx - x1, cy - y1
    for r_extra, alpha_frac in ((radius + 14, 0.16), (radius + 8, 0.24), (radius + 3, 0.34)):
        patch = roi.copy()
        cv2.circle(patch, (lx, ly), r_extra, glow_color, -1, cv2.LINE_AA)
        cv2.addWeighted(patch, alpha_frac, roi, 1.0 - alpha_frac, 0, roi)


def _draw_glow_bgra(canvas_bgra: Any, cx: int, cy: int, radius: int, glow_color: tuple) -> None:
    """Draw a soft radial glow onto a BGRA patch (alpha channel included)."""
    h, w = canvas_bgra.shape[:2]
    max_r = radius + 10
    x1 = max(0, cx - max_r - 1)
    y1 = max(0, cy - max_r - 1)
    x2 = min(w, cx + max_r + 2)
    y2 = min(h, cy + max_r + 2)
    if x2 <= x1 or y2 <= y1:
        return

    roi = canvas_bgra[y1:y2, x1:x2]
    lx, ly = cx - x1, cy - y1
    for r_extra, alpha_u8 in ((radius + 10, 55), (radius + 5, 95)):
        patch = roi.copy()
        cv2.circle(patch, (lx, ly), r_extra, (*glow_color, alpha_u8), -1, cv2.LINE_AA)
        cv2.addWeighted(patch, 0.35, roi, 0.65, 0, roi)


def _draw_stem(canvas: Any, cx: int, cy: int, stem_len: int, angle_offset: float) -> None:
    """Draw a short green stem + tiny leaf below the flower center."""
    sway = int(stem_len * 0.15 * math.sin(angle_offset * 2.0))
    bx, by = cx + sway, cy + stem_len
    color_stem = (*_STEM_COLOR, 255) if canvas.ndim == 3 and canvas.shape[2] == 4 else _STEM_COLOR
    color_leaf = (*_LEAF_COLOR, 255) if canvas.ndim == 3 and canvas.shape[2] == 4 else _LEAF_COLOR
    cv2.line(canvas, (cx, cy), (bx, by), color_stem, 3, cv2.LINE_AA)

    leaf_cx = cx + sway // 2 + int(stem_len * 0.18)
    leaf_cy = cy + stem_len // 2
    cv2.ellipse(
        canvas,
        (leaf_cx, leaf_cy),
        (max(stem_len // 5, 4), max(stem_len // 9, 2)),
        30,
        0,
        360,
        color_leaf,
        -1,
        cv2.LINE_AA,
    )


def _draw_flower(
    canvas: Any,
    cx: int,
    cy: int,
    radius: int,
    petal_color: tuple,
    num_petals: int = 6,
    angle_offset: float = 0.0,
) -> None:
    """Draw a single procedural 6-petal flower on BGR or BGRA canvas."""
    is_bgra = canvas.ndim == 3 and canvas.shape[2] == 4

    def _c(rgb_bgr: tuple) -> tuple:
        return (*rgb_bgr, 255) if is_bgra else rgb_bgr

    shadow_color = _c(tuple(max(0, c - 55) for c in petal_color))
    main_color = _c(petal_color)
    white_color = _c((255, 255, 255))
    rim_color = _c(_CENTRE_RIM)
    centre_color = _c(_CENTRE_COLOR)
    stamen_color = _c((50, 40, 15))

    petal_length = int(radius * 1.55)
    petal_width = max(int(radius * 0.58), 3)

    for i in range(num_petals):
        angle = angle_offset + (2.0 * math.pi * i / num_petals)
        px = int(cx + petal_length * 0.52 * math.cos(angle))
        py = int(cy + petal_length * 0.52 * math.sin(angle))
        deg = math.degrees(angle)
        cv2.ellipse(
            canvas, (px, py), (petal_length // 2 + 2, petal_width + 1),
            deg, 0, 360, shadow_color, -1, cv2.LINE_AA,
        )
        cv2.ellipse(
            canvas, (px, py), (petal_length // 2, petal_width),
            deg, 0, 360, main_color, -1, cv2.LINE_AA,
        )
        cv2.ellipse(
            canvas, (px, py), (petal_length // 2, petal_width),
            deg, 0, 360, white_color, 1, cv2.LINE_AA,
        )

    cr = max(int(radius * 0.44), 4)
    cv2.circle(canvas, (cx, cy), cr + 1, rim_color, -1, cv2.LINE_AA)
    cv2.circle(canvas, (cx, cy), cr, centre_color, -1, cv2.LINE_AA)

    stamen_r = max(int(radius * 0.12), 1)
    for i in range(6):
        sa = angle_offset + 2.0 * math.pi * i / 6.0
        sx = int(cx + cr * 0.55 * math.cos(sa))
        sy = int(cy + cr * 0.55 * math.sin(sa))
        cv2.circle(canvas, (sx, sy), stamen_r, stamen_color, -1, cv2.LINE_AA)

    sparkle_r = max(int(radius * 0.08), 1)
    for i in range(num_petals):
        angle = angle_offset + (2.0 * math.pi * i / num_petals)
        tip_x = int(cx + petal_length * 0.95 * math.cos(angle))
        tip_y = int(cy + petal_length * 0.95 * math.sin(angle))
        cv2.circle(canvas, (tip_x, tip_y), sparkle_r, white_color, -1, cv2.LINE_AA)


def _blend_bgra_roi(frame: Any, patch_bgra: Any, top_x: int, top_y: int, opacity: float = 1.0) -> None:
    """Alpha-blend a BGRA patch onto a BGR frame using clipped ROI math."""
    fh, fw = frame.shape[:2]
    ph, pw = patch_bgra.shape[:2]

    dst_x1 = max(0, top_x)
    dst_y1 = max(0, top_y)
    dst_x2 = min(fw, top_x + pw)
    dst_y2 = min(fh, top_y + ph)
    if dst_x2 <= dst_x1 or dst_y2 <= dst_y1:
        return

    src_x1 = dst_x1 - top_x
    src_y1 = dst_y1 - top_y
    src_x2 = src_x1 + (dst_x2 - dst_x1)
    src_y2 = src_y1 + (dst_y2 - dst_y1)

    src_roi = patch_bgra[src_y1:src_y2, src_x1:src_x2]
    alpha_u8 = src_roi[:, :, 3]
    mask = alpha_u8 > 0
    if not np.any(mask):
        return
    dst_roi = frame[dst_y1:dst_y2, dst_x1:dst_x2]
    if opacity >= 0.999:
        a = alpha_u8[mask].astype(np.uint16)[:, None]
    else:
        a = np.round(alpha_u8[mask].astype(np.float32) * float(opacity)).astype(np.uint16)[:, None]
    inv_a = 255 - a
    src_px = src_roi[:, :, :3][mask].astype(np.uint16)
    dst_px = dst_roi[mask].astype(np.uint16)
    dst_roi[mask] = ((dst_px * inv_a + src_px * a + 127) // 255).astype(np.uint8)


def _resolve_finger_states_by_hand(finger_result: Any) -> Tuple[Dict[int, Dict[str, bool]], Dict[str, Dict[str, bool]]]:
    """Build lookup maps by track_id and lower-case handedness."""
    by_track: Dict[int, Dict[str, bool]] = {}
    by_hand: Dict[str, Dict[str, bool]] = {}
    if finger_result is not None and hasattr(finger_result, "hands"):
        for hand_res in finger_result.hands:
            states = getattr(hand_res, "finger_states", {})
            tid = int(getattr(hand_res, "track_id", -1))
            if tid >= 0:
                by_track[tid] = states
            hkey = str(getattr(hand_res, "handedness", "")).lower()
            if hkey:
                by_hand[hkey] = states
    return by_track, by_hand


# ---------------------------------------------------------------------------
# Petal Particle Physics Model
# ---------------------------------------------------------------------------

@dataclass
class PetalParticle:
    """Single animated floral petal drifting through screen space."""
    x: float
    y: float
    vx: float
    vy: float
    rotation: float       # radians
    angular_vel: float    # radians / sec
    size: float           # petal half-length in pixels
    color: Tuple[int, int, int]
    age: float
    lifetime: float
    opacity: float        # peak alpha [0.0, 1.0]
    drift_phase: float
    drift_amp: float
    gravity: float

    @property
    def is_alive(self) -> bool:
        return self.age < self.lifetime

    @property
    def current_alpha(self) -> float:
        if self.lifetime <= 0:
            return 0.0
        progress = self.age / self.lifetime
        # Quick gentle fade-in (first 12%), smooth fade-out (last 40%)
        if progress < 0.12:
            env = progress / 0.12
        elif progress > 0.60:
            env = max(0.0, (1.0 - progress) / 0.40)
        else:
            env = 1.0
        return max(0.0, min(1.0, self.opacity * env))


class FlowerEffects:
    """Procedural floral overlays and delta-time petal particle engine."""

    FLOWER_RADIUS_FRACTION = 0.042
    ALPHA = 0.88
    _CROWN_ALPHA = 0.30
    MAX_PARTICLES = 180
    BURST_COOLDOWN_S = 0.35
    CONTINUOUS_SPAWN_INTERVAL_S = 0.07

    def __init__(
        self,
        asset_dir: Optional[str] = None,
        max_particles: int = MAX_PARTICLES,
        rng: Optional[random.Random] = None,
    ) -> None:
        self.asset_dir = asset_dir
        self._angle_offsets: List[float] = [0.0] * 10
        self._frame_count: int = 0

        # Independent crown smoothing store keyed by face track_id
        # entry: (cx, cy, face_w, tilt_deg, missed_frames)
        self._crown_smooth: Dict[int, Tuple[float, float, float, float, int]] = {}

        # Petal particle engine state
        self.max_particles = max(1, int(max_particles))
        self._rng = rng or random.Random()
        self._particles: List[PetalParticle] = []
        self._last_particle_ts: Optional[float] = None
        # Palm tracking state keyed by hand track_id / handedness
        # entry: (px, py, ts, was_open, last_burst_ts, last_spawn_ts)
        self._palm_state: Dict[Any, Tuple[float, float, float, bool, float, float]] = {}

    @property
    def particle_count(self) -> int:
        return len(self._particles)

    @property
    def particles(self) -> List[PetalParticle]:
        return list(self._particles)

    def reset_crown_smoothing(self) -> None:
        self._crown_smooth.clear()

    def clear_particles(self) -> None:
        """Remove all active petal particles immediately."""
        self._particles.clear()
        self._palm_state.clear()
        self._last_particle_ts = None

    # ------------------------------------------------------------------
    # Fingertip Blossoms
    # ------------------------------------------------------------------

    def apply_fingertip_blossoms(
        self,
        frame: Any,
        detected_hands: List[Any],
        finger_result: Any = None,
    ) -> Any:
        """Render a glowing rotating flower at every raised fingertip (ROI-clipped)."""
        if not HAS_CV2 or frame is None or not detected_hands:
            return frame

        h, w = frame.shape[:2]
        if h <= 0 or w <= 0:
            return frame

        flower_radius = max(int(min(h, w) * self.FLOWER_RADIUS_FRACTION), 10)
        stem_len = max(int(flower_radius * 0.85), 6)

        by_track, by_hand = _resolve_finger_states_by_hand(finger_result)

        # Compute ROI bounding box across all drawn flowers so blending touches
        # only the hand region instead of copying the entire 1280x720 frame.
        draw_items: List[Tuple[int, int, int, int]] = []
        slot = 0
        for hand in detected_hands:
            landmarks = getattr(hand, "landmarks", [])
            if len(landmarks) < 21:
                slot += 5
                continue

            tid = int(getattr(hand, "track_id", -1))
            handedness = str(getattr(hand, "handedness", "")).lower()
            states = by_track.get(tid) if tid >= 0 and tid in by_track else by_hand.get(handedness, {})

            for fi, (tip_idx, fname) in enumerate(zip(_TIP_LANDMARK_INDICES, _FINGER_NAMES)):
                is_raised = states.get(fname, True) if states else True
                if not is_raised:
                    slot += 1
                    continue

                lm = landmarks[tip_idx]
                raw_x = int(getattr(lm, "x_px", lm.x * w))
                raw_y = int(getattr(lm, "y_px", lm.y * h))

                # Clamp safely inside ALL four frame edges (including stem below flower)
                pad_x = flower_radius + 6
                pad_top = flower_radius + 6
                pad_bottom = flower_radius + stem_len + 6
                cx = _safe_clamp(raw_x, pad_x, w - pad_x - 1)
                cy = _safe_clamp(raw_y, pad_top, h - pad_bottom - 1)

                draw_items.append((cx, cy, fi, slot))
                slot += 1

        if draw_items:
            # Draw onto tight bounding box around the flowers
            margin = flower_radius + stem_len + 20
            rx1 = max(0, min(item[0] for item in draw_items) - margin)
            ry1 = max(0, min(item[1] for item in draw_items) - margin)
            rx2 = min(w, max(item[0] for item in draw_items) + margin)
            ry2 = min(h, max(item[1] for item in draw_items) + margin)

            if rx2 > rx1 and ry2 > ry1:
                roi_src = frame[ry1:ry2, rx1:rx2]
                overlay_roi = roi_src.copy()
                for cx, cy, fi, sl in draw_items:
                    lx, ly = cx - rx1, cy - ry1
                    palette_idx = fi % len(_PETAL_PALETTES)
                    angle_off = self._angle_offsets[sl % len(self._angle_offsets)]
                    _draw_glow(overlay_roi, lx, ly, flower_radius, _GLOW_PALETTES[palette_idx])
                    _draw_stem(overlay_roi, lx, ly, stem_len, angle_off)
                    _draw_flower(
                        overlay_roi, lx, ly, flower_radius,
                        _PETAL_PALETTES[palette_idx], angle_offset=angle_off,
                    )
                cv2.addWeighted(overlay_roi, self.ALPHA, roi_src, 1.0 - self.ALPHA, 0, roi_src)

        self._advance_animation()
        return frame

    def _advance_animation(self) -> None:
        self._frame_count += 1
        if self._frame_count % 2 == 0:
            for i in range(len(self._angle_offsets)):
                self._angle_offsets[i] += 0.038

    def get_raised_fingertip_positions(
        self,
        detected_hands: List[Any],
        finger_result: Any,
        frame_w: int,
        frame_h: int,
    ) -> List[Dict[str, Any]]:
        """Return pixel positions of raised fingertips across all detected hands."""
        by_track, by_hand = _resolve_finger_states_by_hand(finger_result)
        positions = []
        for hand in detected_hands:
            landmarks = getattr(hand, "landmarks", [])
            handedness = str(getattr(hand, "handedness", "Unknown")).lower()
            tid = int(getattr(hand, "track_id", -1))
            if len(landmarks) < 21:
                continue
            states = by_track.get(tid) if tid >= 0 and tid in by_track else by_hand.get(handedness, {})
            for tip_idx, fname in zip(_TIP_LANDMARK_INDICES, _FINGER_NAMES):
                is_raised = states.get(fname, True) if states else True
                if not is_raised:
                    continue
                lm = landmarks[tip_idx]
                px = int(getattr(lm, "x_px", lm.x * frame_w))
                py = int(getattr(lm, "y_px", lm.y * frame_h))
                positions.append({"hand": handedness, "finger": fname, "x": px, "y": py})
        return positions

    # ------------------------------------------------------------------
    # Floral Crown (Tilt-Aligned, Independent Face Smoothing, ROI Patch)
    # ------------------------------------------------------------------

    def apply_floral_crown(
        self,
        frame: Any,
        face_boxes: List[Any],
    ) -> Any:
        """Render a tilt-aligned golden floral crown above each detected face."""
        if not HAS_CV2 or frame is None:
            return frame

        if not face_boxes:
            self._crown_smooth.clear()
            return frame

        h, w = frame.shape[:2]
        if h <= 0 or w <= 0:
            return frame

        active_keys = set()
        for face_idx, face in enumerate(face_boxes):
            cx, cy = face.crown_anchor_px(w, h)
            face_w = face.face_width_px()
            tilt_deg = float(getattr(face, "head_tilt_degrees", 0.0))

            tid = int(getattr(face, "track_id", -1))
            key = tid if tid >= 0 else -(face_idx + 1)
            active_keys.add(key)

            if key in self._crown_smooth:
                prev_cx, prev_cy, prev_fw, prev_tilt, _ = self._crown_smooth[key]
                alpha = self._CROWN_ALPHA
                cx = int(alpha * cx + (1.0 - alpha) * prev_cx)
                cy = int(alpha * cy + (1.0 - alpha) * prev_cy)
                face_w = int(alpha * face_w + (1.0 - alpha) * prev_fw)
                tilt_deg = alpha * tilt_deg + (1.0 - alpha) * prev_tilt
            self._crown_smooth[key] = (float(cx), float(cy), float(face_w), float(tilt_deg), 0)

            crown_w = max(56, min(w - 16, int(face_w * 1.12)))
            cx = _safe_clamp(cx, crown_w // 2 + 8, w - crown_w // 2 - 8)
            cy = _safe_clamp(cy, 16, h - 16)

            patch_bgra = self._render_crown_patch(crown_w, abs(key) % 10)
            if abs(tilt_deg) >= 0.8:
                ph, pw = patch_bgra.shape[:2]
                rot = cv2.getRotationMatrix2D((pw / 2.0, ph / 2.0), -tilt_deg, 1.0)
                patch_bgra = cv2.warpAffine(
                    patch_bgra,
                    rot,
                    (pw, ph),
                    flags=cv2.INTER_LINEAR,
                    borderMode=cv2.BORDER_CONSTANT,
                    borderValue=(0, 0, 0, 0),
                )

            ph, pw = patch_bgra.shape[:2]
            top_x = cx - pw // 2
            top_y = cy - int(ph * 0.58)
            _blend_bgra_roi(frame, patch_bgra, top_x, top_y, opacity=0.92)

        # Prune vanished faces after brief grace period
        for key in list(self._crown_smooth.keys()):
            if key not in active_keys:
                px, py, pfw, ptilt, missed = self._crown_smooth[key]
                if missed + 1 > 6:
                    del self._crown_smooth[key]
                else:
                    self._crown_smooth[key] = (px, py, pfw, ptilt, missed + 1)

        self._advance_animation()
        return frame

    def _render_crown_patch(self, crown_w: int, face_slot: int) -> Any:
        """Render one golden floral crown onto a compact transparent BGRA patch."""
        flower_r = max(9, int(crown_w * 0.082))
        arch_h = max(int(crown_w * 0.22), 16)
        max_spire_h = int(crown_w * 0.32)
        pad = flower_r * 2 + 16
        patch_w = crown_w + pad * 2
        patch_h = arch_h + max_spire_h + pad * 2

        canvas = np.zeros((patch_h, patch_w, 4), dtype=np.uint8)
        cx = patch_w // 2
        base_y = patch_h - pad
        self._draw_crown(canvas, cx, base_y - arch_h // 2, crown_w, face_slot)
        return canvas

    def _draw_crown(
        self,
        canvas: Any,
        cx: int,
        cy: int,
        crown_w: int,
        face_idx: int,
    ) -> None:
        """Draw a full botanical-gold floral crown centered at (cx, cy)."""
        is_bgra = canvas.ndim == 3 and canvas.shape[2] == 4

        def _c(bgr: tuple) -> tuple:
            return (*bgr, 255) if is_bgra else bgr

        half_w = crown_w // 2
        arch_h = max(int(crown_w * 0.22), 16)
        base_y = cy + arch_h // 2

        _GOLD_DARK = _c((15, 110, 180))
        _GOLD_MID = _c((30, 165, 240))
        _GOLD_LIGHT = _c((80, 210, 255))
        _JEWEL_RUBY = _c((50, 50, 220))
        _JEWEL_SAPPH = _c((200, 80, 40))

        # Botanical side leaves behind the golden arch
        leaf_color = _c(_LEAF_COLOR)
        leaf_dark = _c(_LEAF_DARK)
        for side in (-1, 1):
            for frac, angle in ((0.72, -35), (0.86, -15), (0.96, 12)):
                lx = int(cx + side * half_w * frac)
                ly = int(base_y - arch_h * (0.55 if frac < 0.9 else 0.25))
                lw = max(8, int(crown_w * 0.055))
                lh = max(4, int(crown_w * 0.025))
                cv2.ellipse(canvas, (lx, ly), (lw, lh), side * angle, 0, 360, leaf_dark, -1, cv2.LINE_AA)
                cv2.ellipse(canvas, (lx, ly - 1), (lw - 1, max(2, lh - 1)), side * angle, 0, 360, leaf_color, -1, cv2.LINE_AA)

        # Base metallic arch band
        cv2.ellipse(canvas, (cx, base_y), (half_w, arch_h), 0, 180, 360, _GOLD_DARK, arch_h, cv2.LINE_AA)
        cv2.ellipse(canvas, (cx, base_y), (half_w, arch_h), 0, 180, 360, _GOLD_MID, max(1, arch_h - 4), cv2.LINE_AA)
        cv2.ellipse(canvas, (cx, base_y), (max(1, half_w - 4), max(1, arch_h - 6)), 0, 185, 355, _GOLD_LIGHT, 2, cv2.LINE_AA)

        # Jewels embedded in the band
        jewel_r = max(4, arch_h // 4)
        for jx_off, jcol in ((-half_w // 3, _JEWEL_RUBY), (0, _JEWEL_SAPPH), (half_w // 3, _JEWEL_RUBY)):
            jx = cx + jx_off
            jy = base_y - arch_h // 3
            cv2.circle(canvas, (jx, jy), jewel_r, jcol, -1, cv2.LINE_AA)
            cv2.circle(canvas, (jx, jy), jewel_r, _GOLD_LIGHT, 1, cv2.LINE_AA)

        # Gold spires with diamond tips
        spire_heights = (0.75, 0.55, 1.00, 0.55, 0.75)
        spire_xs = [
            int(cx - half_w * 0.80 + (i * half_w * 1.60 / (len(spire_heights) - 1)))
            for i in range(len(spire_heights))
        ]
        spire_base_y = base_y - arch_h // 2
        max_spire_h = int(crown_w * 0.32)

        for sx, sh_frac in zip(spire_xs, spire_heights):
            sh = int(max_spire_h * sh_frac)
            cv2.line(canvas, (sx, spire_base_y), (sx, spire_base_y - sh), _GOLD_DARK, 5, cv2.LINE_AA)
            cv2.line(canvas, (sx, spire_base_y), (sx, spire_base_y - sh), _GOLD_MID, 3, cv2.LINE_AA)
            tip_y = spire_base_y - sh
            tip_size = max(5, int(crown_w * 0.028))
            pts = np.array(
                [
                    [sx, tip_y - tip_size * 2],
                    [sx + tip_size, tip_y],
                    [sx, tip_y + tip_size],
                    [sx - tip_size, tip_y],
                ],
                dtype=np.int32,
            )
            cv2.fillPoly(canvas, [pts], _GOLD_MID)
            cv2.polylines(canvas, [pts], True, _GOLD_LIGHT, 1, cv2.LINE_AA)

        # Five animated blossoms along the band
        flower_r = max(9, int(crown_w * 0.082))
        stem_l = max(5, int(flower_r * 0.6))
        flower_xs = [int(cx - half_w * 0.82 + (i * half_w * 1.64 / 4.0)) for i in range(5)]
        flower_y = spire_base_y - max_spire_h // 3

        for fi, fx in enumerate(flower_xs):
            angle_off = self._angle_offsets[(face_idx * 5 + fi) % len(self._angle_offsets)]
            palette_idx = fi % len(_PETAL_PALETTES)
            if is_bgra:
                _draw_glow_bgra(canvas, fx, flower_y, flower_r, _GLOW_PALETTES[palette_idx])
            else:
                _draw_glow(canvas, fx, flower_y, flower_r, _GLOW_PALETTES[palette_idx])
            _draw_stem(canvas, fx, flower_y, stem_l, angle_off)
            _draw_flower(
                canvas, fx, flower_y, flower_r,
                _PETAL_PALETTES[palette_idx], num_petals=6, angle_offset=angle_off,
            )

    # ------------------------------------------------------------------
    # Flower Magic Effects — Delta-Time Petal Particle Engine
    # ------------------------------------------------------------------

    @staticmethod
    def _compute_palm_center_px(hand: Any, frame_w: int, frame_h: int) -> Tuple[float, float]:
        landmarks = getattr(hand, "landmarks", [])
        usable = [landmarks[i] for i in _PALM_INDICES if i < len(landmarks)]
        if not usable:
            return (frame_w * 0.5, frame_h * 0.5)
        px = sum(float(getattr(lm, "x_px", lm.x * frame_w)) for lm in usable) / len(usable)
        py = sum(float(getattr(lm, "y_px", lm.y * frame_h)) for lm in usable) / len(usable)
        return (px, py)

    def spawn_petal_burst(
        self,
        origin_x: float,
        origin_y: float,
        count: int = 12,
        base_vx: float = 0.0,
        base_vy: float = -45.0,
        intensity: float = 1.0,
    ) -> int:
        """Spawn a burst of floral petals centered at ``(origin_x, origin_y)``."""
        target_count = max(1, int(round(count * max(0.3, min(2.0, intensity)))))
        available = self.max_particles - len(self._particles)
        to_spawn = min(target_count, max(0, available))

        for _ in range(to_spawn):
            angle = self._rng.uniform(0.0, 2.0 * math.pi)
            speed = self._rng.uniform(45.0, 185.0) * (0.75 + 0.25 * intensity)
            vx = base_vx * 0.35 + math.cos(angle) * speed
            vy = base_vy * 0.35 + math.sin(angle) * speed - self._rng.uniform(25.0, 80.0)
            size = self._rng.uniform(9.0, 20.0)
            lifetime = self._rng.uniform(1.6, 3.2)
            color = self._rng.choice(MAGIC_PETAL_PALETTE)
            self._particles.append(
                PetalParticle(
                    x=origin_x + self._rng.uniform(-18.0, 18.0),
                    y=origin_y + self._rng.uniform(-18.0, 18.0),
                    vx=vx,
                    vy=vy,
                    rotation=self._rng.uniform(0.0, 2.0 * math.pi),
                    angular_vel=self._rng.uniform(-3.8, 3.8),
                    size=size,
                    color=color,
                    age=0.0,
                    lifetime=lifetime,
                    opacity=self._rng.uniform(0.75, 0.96),
                    drift_phase=self._rng.uniform(0.0, 2.0 * math.pi),
                    drift_amp=self._rng.uniform(18.0, 48.0),
                    gravity=self._rng.uniform(28.0, 68.0),
                )
            )
        return to_spawn

    def update_particles(self, dt: float, frame_w: int, frame_h: int) -> None:
        """Advance all active petals using frame-independent delta time."""
        clamped_dt = max(0.0, min(0.1, float(dt)))
        if clamped_dt <= 0.0 or not self._particles:
            return

        alive: List[PetalParticle] = []
        margin = 60.0
        for p in self._particles:
            p.age += clamped_dt
            if not p.is_alive:
                continue

            # Gentle air drag, gravity, and sinusoidal wind drift
            drag = math.exp(-0.9 * clamped_dt)
            p.vx *= drag
            p.vy = p.vy * drag + p.gravity * clamped_dt
            wind = math.sin(p.age * 2.6 + p.drift_phase) * p.drift_amp
            p.x += (p.vx + wind) * clamped_dt
            p.y += p.vy * clamped_dt
            p.rotation += p.angular_vel * clamped_dt

            if -margin <= p.x <= frame_w + margin and -margin <= p.y <= frame_h + margin:
                alive.append(p)

        self._particles = alive[: self.max_particles]

    def _is_palm_open_for_hand(self, hand: Any, finger_states: Dict[str, bool], gesture_name: str) -> bool:
        if gesture_name == "Open Palm":
            return True
        if finger_states:
            return sum(1 for v in finger_states.values() if v) >= 4
        return False

    def apply_petal_particles(
        self,
        frame: Any,
        palm_position: Optional[Tuple[float, float]] = None,
        detected_hands: Optional[List[Any]] = None,
        finger_result: Any = None,
        gesture_result: Any = None,
        dt: Optional[float] = None,
        intensity: float = 1.0,
    ) -> Any:
        """Update and render drifting petal particles triggered by open palms.

        Accepts either direct ``palm_position=(x, y)`` or tracked hands +
        optional ``finger_result`` / ``gesture_result``.
        """
        if frame is None:
            return frame
        h, w = frame.shape[:2]
        if h <= 0 or w <= 0:
            return frame

        now = time.monotonic()
        if dt is None:
            dt = (now - self._last_particle_ts) if self._last_particle_ts is not None else (1.0 / 30.0)
        self._last_particle_ts = now
        clamped_dt = max(0.0, min(0.1, float(dt)))

        # Direct palm_position mode (backwards-compatible + convenient for tests)
        if palm_position is not None and not detected_hands:
            px, py = float(palm_position[0]), float(palm_position[1])
            state = self._palm_state.get("direct")
            if state is None:
                self.spawn_petal_burst(px, py, count=10, intensity=intensity)
                self._palm_state["direct"] = (px, py, now, True, now, now)
            else:
                prev_x, prev_y, prev_ts, _, last_burst, last_spawn = state
                step_dt = max(1e-3, clamped_dt if dt is not None else (now - prev_ts))
                vx = max(-500.0, min(500.0, (px - prev_x) / step_dt))
                vy = max(-500.0, min(500.0, (py - prev_y) / step_dt))
                speed = math.hypot(vx, vy)
                if speed > 220.0 and (now - last_burst) >= self.BURST_COOLDOWN_S:
                    self.spawn_petal_burst(px, py, count=8, base_vx=vx, base_vy=vy, intensity=intensity)
                    last_burst = now
                elif (now - last_spawn) >= (self.CONTINUOUS_SPAWN_INTERVAL_S / max(0.4, intensity)):
                    self.spawn_petal_burst(px, py, count=2, base_vx=vx, base_vy=vy, intensity=intensity)
                    last_spawn = now
                self._palm_state["direct"] = (px, py, now, True, last_burst, last_spawn)
        else:
            hands = detected_hands or []
            by_track, by_hand = _resolve_finger_states_by_hand(finger_result)
            gestures_by_track: Dict[int, str] = {}
            gestures_by_hand: Dict[str, str] = {}
            if gesture_result is not None and hasattr(gesture_result, "hands"):
                for gres in gesture_result.hands:
                    gtid = int(getattr(gres, "track_id", -1))
                    if gtid >= 0:
                        gestures_by_track[gtid] = getattr(gres, "gesture", "")
                    gh = str(getattr(gres, "handedness", "")).lower()
                    if gh:
                        gestures_by_hand[gh] = getattr(gres, "gesture", "")

            active_keys = set()
            for hand in hands:
                landmarks = getattr(hand, "landmarks", [])
                if len(landmarks) < 21:
                    continue
                tid = int(getattr(hand, "track_id", -1))
                handedness = str(getattr(hand, "handedness", "unknown")).lower()
                key = ("track", tid) if tid >= 0 else ("hand", handedness)
                active_keys.add(key)

                states = by_track.get(tid) if tid >= 0 and tid in by_track else by_hand.get(handedness, {})
                gname = gestures_by_track.get(tid, gestures_by_hand.get(handedness, ""))
                is_open = self._is_palm_open_for_hand(hand, states, gname)
                px, py = self._compute_palm_center_px(hand, w, h)

                prev = self._palm_state.get(key)
                if prev is None:
                    last_burst = -999.0
                    last_spawn = -999.0
                    vx = vy = 0.0
                    was_open = False
                else:
                    prev_x, prev_y, _, was_open, last_burst, last_spawn = prev
                    step_dt = max(1e-3, clamped_dt)
                    vx = max(-500.0, min(500.0, (px - prev_x) / step_dt))
                    vy = max(-500.0, min(500.0, (py - prev_y) / step_dt))

                if is_open:
                    speed = math.hypot(vx, vy)
                    if (not was_open or speed > 260.0) and (now - last_burst) >= self.BURST_COOLDOWN_S:
                        self.spawn_petal_burst(px, py, count=14, base_vx=vx, base_vy=vy, intensity=intensity)
                        last_burst = now
                        last_spawn = now
                    elif (now - last_spawn) >= (self.CONTINUOUS_SPAWN_INTERVAL_S / max(0.4, intensity)):
                        self.spawn_petal_burst(px, py, count=2, base_vx=vx, base_vy=vy, intensity=intensity)
                        last_spawn = now

                self._palm_state[key] = (px, py, now, is_open, last_burst, last_spawn)

            for key in list(self._palm_state.keys()):
                if key not in active_keys:
                    del self._palm_state[key]

        # Physics advance
        self.update_particles(clamped_dt, w, h)

        # Render petals onto localized ROIs
        if HAS_CV2 and self._particles:
            self._render_particles(frame)

        return frame

    def _render_particles(self, frame: Any) -> None:
        """Render curved teardrop petals using clipped ROI alpha blending."""
        fh, fw = frame.shape[:2]
        for p in self._particles:
            alpha = p.current_alpha
            if alpha <= 0.01:
                continue

            sz = max(4.0, p.size)
            pad = int(sz * 1.6) + 3
            cx = int(round(p.x))
            cy = int(round(p.y))
            x1 = max(0, cx - pad)
            y1 = max(0, cy - pad)
            x2 = min(fw, cx + pad + 1)
            y2 = min(fh, cy + pad + 1)
            if x2 <= x1 or y2 <= y1:
                continue

            lx = cx - x1
            ly = cy - y1
            cos_a = math.cos(p.rotation)
            sin_a = math.sin(p.rotation)

            # Teardrop / botanical petal polygon (8 vertices)
            local_pts = (
                (-sz * 0.90, 0.0),
                (-sz * 0.35, -sz * 0.52),
                (sz * 0.35, -sz * 0.58),
                (sz * 0.98, 0.0),
                (sz * 0.35, sz * 0.58),
                (-sz * 0.35, sz * 0.52),
            )
            poly = np.array(
                [
                    [
                        int(round(lx + vx * cos_a - vy * sin_a)),
                        int(round(ly + vx * sin_a + vy * cos_a)),
                    ]
                    for vx, vy in local_pts
                ],
                dtype=np.int32,
            )

            roi = frame[y1:y2, x1:x2]
            patch = roi.copy()
            highlight = tuple(min(255, c + 40) for c in p.color)
            cv2.fillPoly(patch, [poly], p.color, cv2.LINE_AA)
            cv2.polylines(patch, [poly], True, highlight, 1, cv2.LINE_AA)
            # Subtle inner vein highlight
            vein_end = (
                int(round(lx + sz * 0.55 * cos_a)),
                int(round(ly + sz * 0.55 * sin_a)),
            )
            cv2.line(patch, (lx, ly), vein_end, (255, 255, 255), 1, cv2.LINE_AA)
            cv2.addWeighted(patch, alpha, roi, 1.0 - alpha, 0, roi)
