"""FloraVision AI - Real-Time Gesture Recognizer.

Classifies static hand poses from 21 MediaPipe landmarks into six named
gestures:

    ✊  Fist            – all fingers folded
    ✋  Open Palm        – all five fingers raised
    ✌️  Peace Sign       – index + middle raised, ring + pinky folded
    👍  Thumbs Up        – only thumb raised, all four fingers folded
    👆  One Finger       – only index finger raised
    🤘  Rock Sign        – index + pinky raised, middle + ring folded

Temporal smoothing (majority-vote over a configurable window) suppresses
flickering between labels without introducing perceptible latency.

Design notes:
- Pure geometry on normalised landmark coordinates; no ML model required.
- Re-uses the same HandFingerResult data produced by FingerCounter so that
  a second finger-analysis pass is unnecessary.
- Works for Left and Right hands independently.
- Falls back to "No gesture detected" when the hand list is empty.
"""

from __future__ import annotations

import math
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Deque, Dict, List, Optional, Sequence


# ---------------------------------------------------------------------------
# Public data types
# ---------------------------------------------------------------------------

@dataclass
class GestureResult:
    """Gesture classification result for one detected hand."""
    handedness: str             # "Left" or "Right"
    gesture: str                # Human-readable gesture label
    emoji: str                  # Representative emoji
    confidence: float = 1.0     # Reserved for future confidence scoring
    track_id: int = -1          # Persistent cross-frame ID when available


@dataclass
class FrameGestureResult:
    """Aggregated gesture results for all hands in one frame."""
    hands: List[GestureResult] = field(default_factory=list)
    display_text: str = "No gesture detected"


# ---------------------------------------------------------------------------
# Gesture labels & emojis
# ---------------------------------------------------------------------------

GESTURE_FIST       = "Fist"
GESTURE_OPEN_PALM  = "Open Palm"
GESTURE_PEACE      = "Peace Sign"
GESTURE_THUMBS_UP  = "Thumbs Up"
GESTURE_ONE_FINGER = "One Finger"
GESTURE_ROCK       = "Rock Sign"
GESTURE_UNKNOWN    = "Unknown"

GESTURE_EMOJIS: Dict[str, str] = {
    GESTURE_FIST:       "✊",
    GESTURE_OPEN_PALM:  "✋",
    GESTURE_PEACE:      "✌️",
    GESTURE_THUMBS_UP:  "👍",
    GESTURE_ONE_FINGER: "👆",
    GESTURE_ROCK:       "🤘",
    GESTURE_UNKNOWN:    "❓",
}


# ---------------------------------------------------------------------------
# Landmark index constants (MediaPipe 21-point layout)
# ---------------------------------------------------------------------------

WRIST           = 0
THUMB_CMC       = 1
THUMB_MCP       = 2
THUMB_IP        = 3
THUMB_TIP       = 4
INDEX_MCP       = 5
INDEX_PIP       = 6
INDEX_DIP       = 7
INDEX_TIP       = 8
MIDDLE_MCP      = 9
MIDDLE_PIP      = 10
MIDDLE_DIP      = 11
MIDDLE_TIP      = 12
RING_MCP        = 13
RING_PIP        = 14
RING_DIP        = 15
RING_TIP        = 16
PINKY_MCP       = 17
PINKY_PIP       = 18
PINKY_DIP       = 19
PINKY_TIP       = 20


# ---------------------------------------------------------------------------
# Geometry helpers
# ---------------------------------------------------------------------------

def _dist(p1: Any, p2: Any) -> float:
    """2D Euclidean distance between two normalised landmark points."""
    return math.hypot(p1.x - p2.x, p1.y - p2.y)


def _is_finger_raised(lm: Sequence[Any], mcp_i: int, pip_i: int, tip_i: int) -> bool:
    """Return True when a non-thumb finger appears extended.

    Uses two scale-invariant criteria:
    - Radial extension: tip is further from the wrist than the PIP joint.
    - Vertical posture: tip is above (smaller y) the PIP joint OR tip is
      strongly extended radially.
    """
    wrist = lm[WRIST]
    tip   = lm[tip_i]
    pip   = lm[pip_i]
    mcp   = lm[mcp_i]

    d_tip_wrist = _dist(tip, wrist)
    d_pip_wrist = _dist(pip, wrist)
    d_tip_mcp   = _dist(tip, mcp)
    d_pip_mcp   = _dist(pip, mcp)

    is_radial   = (d_tip_wrist > d_pip_wrist * 1.05) and (d_tip_mcp > d_pip_mcp * 1.05)
    is_vertical = tip.y < pip.y or (d_tip_wrist > d_pip_wrist * 1.25)

    return bool(is_radial and is_vertical)


def _is_thumb_raised(lm: Sequence[Any], handedness: str) -> bool:
    """Return True when the thumb appears abducted / extended outward.

    Mirrors the logic in finger_counter.py for consistency.
    """
    thumb_tip = lm[THUMB_TIP]
    thumb_ip  = lm[THUMB_IP]
    thumb_mcp = lm[THUMB_MCP]
    pinky_mcp = lm[PINKY_MCP]
    index_mcp = lm[INDEX_MCP]

    d_thumb_pinky = _dist(thumb_tip, pinky_mcp)
    d_ip_pinky    = _dist(thumb_ip,  pinky_mcp)
    d_tip_mcp     = _dist(thumb_tip, thumb_mcp)
    d_ip_mcp      = _dist(thumb_ip,  thumb_mcp)
    d_tip_idx_mcp = _dist(thumb_tip, index_mcp)
    d_ip_idx_mcp  = _dist(thumb_ip,  index_mcp)

    hand = handedness.lower()
    if hand == "right":
        is_lateral = (thumb_tip.x < thumb_ip.x) or (d_thumb_pinky > d_ip_pinky * 1.15)
    elif hand == "left":
        is_lateral = (thumb_tip.x > thumb_ip.x) or (d_thumb_pinky > d_ip_pinky * 1.15)
    else:
        is_lateral = d_thumb_pinky > d_ip_pinky * 1.15

    return bool(
        (d_thumb_pinky > d_ip_pinky * 1.08)
        and (d_tip_mcp > d_ip_mcp * 1.05)
        and (d_tip_idx_mcp > d_ip_idx_mcp * 0.9)
        and is_lateral
    )


def _get_finger_states(lm: Sequence[Any], handedness: str) -> Dict[str, bool]:
    """Return a mapping of finger names to their raised (True) / folded (False) state."""
    return {
        "Thumb":  _is_thumb_raised(lm, handedness),
        "Index":  _is_finger_raised(lm, INDEX_MCP,  INDEX_PIP,  INDEX_TIP),
        "Middle": _is_finger_raised(lm, MIDDLE_MCP, MIDDLE_PIP, MIDDLE_TIP),
        "Ring":   _is_finger_raised(lm, RING_MCP,   RING_PIP,   RING_TIP),
        "Pinky":  _is_finger_raised(lm, PINKY_MCP,  PINKY_PIP,  PINKY_TIP),
    }


# ---------------------------------------------------------------------------
# Core classifier
# ---------------------------------------------------------------------------

def _classify_from_finger_states(fs: Dict[str, bool]) -> str:
    """Map a FingerCounter finger_states dictionary to a named gesture."""
    thumb  = bool(fs.get("Thumb", False))
    index  = bool(fs.get("Index", False))
    middle = bool(fs.get("Middle", False))
    ring   = bool(fs.get("Ring", False))
    pinky  = bool(fs.get("Pinky", False))

    # ✊ Fist — no fingers raised
    if not thumb and not index and not middle and not ring and not pinky:
        return GESTURE_FIST

    # ✋ Open Palm — all five raised
    if thumb and index and middle and ring and pinky:
        return GESTURE_OPEN_PALM

    # 👍 Thumbs Up — only thumb raised, four fingers folded
    if thumb and not index and not middle and not ring and not pinky:
        return GESTURE_THUMBS_UP

    # 👆 One Finger — only index raised
    if not thumb and index and not middle and not ring and not pinky:
        return GESTURE_ONE_FINGER

    # ✌️ Peace Sign — index + middle raised, ring + pinky folded
    if not thumb and index and middle and not ring and not pinky:
        return GESTURE_PEACE

    # 🤘 Rock Sign — index + pinky raised, middle + ring folded
    if not thumb and index and not middle and not ring and pinky:
        return GESTURE_ROCK

    return GESTURE_UNKNOWN


def classify_gesture(
    lm: Sequence[Any],
    handedness: str,
    finger_states: Optional[Dict[str, bool]] = None,
) -> str:
    """Classify the hand pose into one of the six named gesture labels.

    Args:
        lm:            Sequence of 21 landmark objects with `.x` and `.y` attributes.
        handedness:    "Left" or "Right" string (used for thumb lateral check).
        finger_states: Optional precomputed dict from FingerCounter to avoid
                       re-running finger geometry.

    Returns:
        One of the GESTURE_* label strings.
    """
    if finger_states:
        return _classify_from_finger_states(finger_states)

    if len(lm) < 21:
        return GESTURE_UNKNOWN

    fs = _get_finger_states(lm, handedness)
    return _classify_from_finger_states(fs)


# ---------------------------------------------------------------------------
# Temporal smoother
# ---------------------------------------------------------------------------

class GestureSmoother:
    """Majority-vote temporal smoother to suppress inter-frame flickering.

    Keeps a rolling window of the last ``window`` gesture labels and returns
    the most-frequent one.  Ties are broken in favour of the most recent label.

    Args:
        window: Number of recent frames to consider (default 7 ≈ 230 ms at 30 fps).
    """

    def __init__(self, window: int = 7) -> None:
        self._window = max(1, window)
        self._history: Deque[str] = deque(maxlen=self._window)

    def update(self, raw_gesture: str) -> str:
        """Feed the latest raw classification and return the smoothed label."""
        self._history.append(raw_gesture)
        # Majority vote
        counts: Dict[str, int] = {}
        for g in self._history:
            counts[g] = counts.get(g, 0) + 1
        # Return gesture with highest count; most-recent wins ties
        best = raw_gesture
        best_count = 0
        for gesture in self._history:          # iterate in insertion order
            if counts[gesture] > best_count:
                best = gesture
                best_count = counts[gesture]
        return best

    def reset(self) -> None:
        """Clear history (call when hand tracking is lost)."""
        self._history.clear()


# ---------------------------------------------------------------------------
# Public GestureRecognizer (stateful — one instance per hand)
# ---------------------------------------------------------------------------

class GestureRecognizer:
    """Identifies predefined static hand gestures from MediaPipe landmarks.

    Maintains independent per-hand temporal smoothers keyed by stable
    ``track_id`` (falling back to handedness label or list index).
    """

    def __init__(self, smoothing_window: int = 7) -> None:
        self._smoothing_window = smoothing_window
        # Dict[stable_hand_key -> GestureSmoother]
        self._smoothers: Dict[Any, GestureSmoother] = {}

    def _get_smoother(self, hand_key: Any) -> GestureSmoother:
        if hand_key not in self._smoothers:
            self._smoothers[hand_key] = GestureSmoother(self._smoothing_window)
        return self._smoothers[hand_key]

    def reset(self) -> None:
        """Clear all per-hand smoothing histories."""
        for smoother in self._smoothers.values():
            smoother.reset()
        self._smoothers.clear()

    @staticmethod
    def _build_hand_key(hand: Any, index: int) -> Any:
        track_id = int(getattr(hand, "track_id", -1))
        if track_id >= 0:
            return ("track", track_id)
        handedness = str(getattr(hand, "handedness", "Unknown")).lower()
        if handedness in ("left", "right"):
            return ("hand", handedness, index)
        return ("idx", index)

    @staticmethod
    def _find_finger_states(
        hand: Any,
        index: int,
        finger_result: Any,
    ) -> Optional[Dict[str, bool]]:
        if finger_result is None or not hasattr(finger_result, "hands"):
            return None
        fr_hands = getattr(finger_result, "hands", [])
        track_id = int(getattr(hand, "track_id", -1))
        if track_id >= 0:
            for fh in fr_hands:
                if int(getattr(fh, "track_id", -2)) == track_id:
                    return getattr(fh, "finger_states", None)
        handedness = str(getattr(hand, "handedness", "")).lower()
        if handedness:
            for fh in fr_hands:
                if str(getattr(fh, "handedness", "")).lower() == handedness:
                    return getattr(fh, "finger_states", None)
        if index < len(fr_hands):
            return getattr(fr_hands[index], "finger_states", None)
        return None

    def recognize_all(
        self,
        detected_hands: List[Any],
        finger_result: Any = None,
    ) -> FrameGestureResult:
        """Classify gestures for every hand in the current frame.

        Reuses ``finger_result`` from FingerCounter when provided so finger
        geometry is evaluated only once per frame.
        """
        if not detected_hands:
            self.reset()
            return FrameGestureResult(
                hands=[],
                display_text="No gesture detected",
            )

        hand_results: List[GestureResult] = []
        active_keys = set()

        for i, hand in enumerate(detected_hands):
            handedness = getattr(hand, "handedness", "Unknown")
            track_id = int(getattr(hand, "track_id", -1))
            lm = getattr(hand, "landmarks", [])
            hand_key = self._build_hand_key(hand, i)
            active_keys.add(hand_key)

            finger_states = self._find_finger_states(hand, i, finger_result)
            raw = classify_gesture(lm, handedness, finger_states=finger_states)
            smoothed = self._get_smoother(hand_key).update(raw)

            hand_results.append(
                GestureResult(
                    handedness=handedness,
                    gesture=smoothed,
                    emoji=GESTURE_EMOJIS.get(smoothed, "❓"),
                    track_id=track_id,
                )
            )

        # Prune smoothers for hands that are no longer tracked
        for key in list(self._smoothers.keys()):
            if key not in active_keys:
                self._smoothers[key].reset()
                del self._smoothers[key]

        display_text = self._format_display(hand_results)

        return FrameGestureResult(
            hands=hand_results,
            display_text=display_text,
        )

    def recognize(self, landmarks: List[Any], handedness: str = "Right") -> Optional[str]:
        """Convenience method: classify a single hand's landmarks.

        Args:
            landmarks:  List of 21 landmark objects with `.x` / `.y` attributes.
            handedness: "Left" or "Right".

        Returns:
            Gesture label string, or None when classification is impossible.
        """
        if not landmarks or len(landmarks) < 21:
            return None
        return classify_gesture(landmarks, handedness)

    @staticmethod
    def _format_display(hands: List[GestureResult]) -> str:
        """Build the telemetry display string from per-hand results."""
        if not hands:
            return "No gesture detected"
        if len(hands) == 1:
            h = hands[0]
            return f"{h.emoji} {h.gesture} ({h.handedness})"
        parts = [f"{h.emoji} {h.gesture} ({h.handedness})" for h in hands]
        return "  |  ".join(parts)
