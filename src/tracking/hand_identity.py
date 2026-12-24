"""FloraVision AI - Stable Multi-Hand Identity Association.

Prevents list-order swapping from corrupting per-hand gesture smoothing,
Air Canvas strokes, or Virtual Mouse control ownership.

Associates each detected hand with a persistent integer ``track_id`` using:
- Normalized palm center proximity (mean of wrist and MCP landmarks).
- Soft handedness agreement bonus (tolerates transient MediaPipe flips).
- Bounded track TTL so returning hands don't jump across old tracks.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

_PALM_INDICES = (0, 5, 9, 13, 17)


@dataclass
class _TrackEntry:
    track_id: int
    handedness: str
    center: Tuple[float, float]
    missed_frames: int = 0


def compute_palm_center(landmarks: List[Any]) -> Tuple[float, float]:
    """Compute normalized ``(x, y)`` palm center from 21 hand landmarks."""
    if not landmarks:
        return (0.5, 0.5)
    usable = [landmarks[i] for i in _PALM_INDICES if i < len(landmarks)]
    if not usable:
        usable = landmarks
    cx = sum(float(p.x) for p in usable) / len(usable)
    cy = sum(float(p.y) for p in usable) / len(usable)
    return (cx, cy)


def compute_palm_size(landmarks: List[Any]) -> float:
    """Compute scale-invariant palm size (wrist to middle MCP distance)."""
    if len(landmarks) < 10:
        return 0.1
    wrist = landmarks[0]
    mid_mcp = landmarks[9]
    return max(1e-4, math.hypot(float(mid_mcp.x) - float(wrist.x), float(mid_mcp.y) - float(wrist.y)))


class HandIdentityTracker:
    """Assigns stable ``track_id`` values to DetectedHand objects across frames."""

    def __init__(
        self,
        max_distance: float = 0.28,
        max_missed_frames: int = 12,
        handedness_mismatch_penalty: float = 0.09,
    ) -> None:
        self.max_distance = max_distance
        self.max_missed_frames = max_missed_frames
        self.handedness_mismatch_penalty = handedness_mismatch_penalty
        self._next_id: int = 1
        self._tracks: Dict[int, _TrackEntry] = {}

    def assign(self, detected_hands: List[Any]) -> List[Any]:
        """Assign ``track_id`` to each hand in-place and return the list."""
        if not detected_hands:
            self._age_unmatched(set())
            return detected_hands

        centers = [compute_palm_center(getattr(h, "landmarks", [])) for h in detected_hands]
        handednesses = [getattr(h, "handedness", "Unknown").lower() for h in detected_hands]

        # Build greedy minimum-cost candidate pairs (small N: typically 1-2 hands)
        pairs: List[Tuple[float, int, int]] = []
        for det_idx, (center, hand_label) in enumerate(zip(centers, handednesses)):
            for tid, entry in self._tracks.items():
                dist = math.hypot(center[0] - entry.center[0], center[1] - entry.center[1])
                if dist > self.max_distance:
                    continue
                penalty = 0.0
                if hand_label != "unknown" and entry.handedness != "unknown" and hand_label != entry.handedness:
                    penalty = self.handedness_mismatch_penalty
                pairs.append((dist + penalty, det_idx, tid))

        pairs.sort(key=lambda item: item[0])

        matched_dets = set()
        matched_tracks = set()
        assigned_ids: Dict[int, int] = {}

        for _, det_idx, tid in pairs:
            if det_idx in matched_dets or tid in matched_tracks:
                continue
            matched_dets.add(det_idx)
            matched_tracks.add(tid)
            assigned_ids[det_idx] = tid
            entry = self._tracks[tid]
            entry.center = centers[det_idx]
            entry.missed_frames = 0
            if handednesses[det_idx] != "unknown":
                entry.handedness = handednesses[det_idx]

        # Allocate new track IDs for unmatched detections
        for det_idx, hand in enumerate(detected_hands):
            if det_idx not in assigned_ids:
                tid = self._next_id
                self._next_id += 1
                self._tracks[tid] = _TrackEntry(
                    track_id=tid,
                    handedness=handednesses[det_idx],
                    center=centers[det_idx],
                    missed_frames=0,
                )
                assigned_ids[det_idx] = tid
                matched_tracks.add(tid)

            # Set track_id attribute safely on DetectedHand or mock objects
            try:
                setattr(hand, "track_id", assigned_ids[det_idx])
            except Exception:
                pass

        self._age_unmatched(matched_tracks)
        return detected_hands

    def _age_unmatched(self, matched_tracks: set) -> None:
        for tid in list(self._tracks.keys()):
            if tid not in matched_tracks:
                self._tracks[tid].missed_frames += 1
                if self._tracks[tid].missed_frames > self.max_missed_frames:
                    del self._tracks[tid]

    def reset(self) -> None:
        """Clear all active tracks (call on camera stop or hard reset)."""
        self._tracks.clear()


def select_control_hand(
    detected_hands: List[Any],
    current_track_id: Optional[int] = None,
    preferred_handedness: str = "right",
) -> Optional[Any]:
    """Select a single consistent control hand for Air Canvas or Virtual Mouse.

    Priority:
    1. Keep the existing ``current_track_id`` if still present (prevents jumps).
    2. Prefer ``preferred_handedness`` (case-insensitive).
    3. Otherwise return the highest-confidence detected hand.
    """
    if not detected_hands:
        return None

    if current_track_id is not None and current_track_id >= 0:
        for hand in detected_hands:
            if getattr(hand, "track_id", -1) == current_track_id:
                return hand

    pref = preferred_handedness.lower()
    for hand in detected_hands:
        if getattr(hand, "handedness", "").lower() == pref:
            return hand

    return max(detected_hands, key=lambda h: float(getattr(h, "confidence", 0.0)))
