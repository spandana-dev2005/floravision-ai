"""FloraVision AI - Real-Time Finger Counting Module.

Analyzes 21 3D hand landmarks from MediaPipe to determine which fingers
are extended/raised on both hands, calculating individual and combined totals (0 to 10).
"""

from dataclasses import dataclass, field
from typing import List, Dict, Optional, Any
import math


# Landmark indices for non-thumb fingers (MCP, PIP, DIP, TIP)
FINGER_INDICES = {
    "Index": {"mcp": 5, "pip": 6, "dip": 7, "tip": 8},
    "Middle": {"mcp": 9, "pip": 10, "dip": 11, "tip": 12},
    "Ring": {"mcp": 13, "pip": 14, "dip": 15, "tip": 16},
    "Pinky": {"mcp": 17, "pip": 18, "dip": 19, "tip": 20},
}

# Thumb landmark indices
THUMB_INDICES = {"cmc": 1, "mcp": 2, "ip": 3, "tip": 4}
WRIST_INDEX = 0
PINKY_MCP_INDEX = 17
INDEX_MCP_INDEX = 5


@dataclass
class FingerState:
    """State of an individual finger."""
    name: str
    is_raised: bool
    confidence: float = 1.0


@dataclass
class HandFingerResult:
    """Finger counting result for a single detected hand."""
    handedness: str                        # "Left" or "Right"
    raised_count: int                      # Total raised fingers on this hand (0-5)
    finger_states: Dict[str, bool] = field(default_factory=dict)  # {"Thumb": False, "Index": True, ...}
    track_id: int = -1                     # Persistent hand track ID when available

    def is_finger_raised(self, finger_name: str) -> bool:
        """Check if a specific finger is raised."""
        return self.finger_states.get(finger_name, False)


@dataclass
class FrameFingerResult:
    """Combined finger counting result for all hands detected in the frame."""
    hands: List[HandFingerResult] = field(default_factory=list)
    total_count: int = 0
    display_text: str = "No hands detected | Total: 0"


class FingerCounter:
    """Calculates raised finger counts per hand and combined across both hands.
    
    Uses robust, scale-invariant geometric relationships between landmarks
    rather than fixed pixel thresholds.
    """

    def __init__(self) -> None:
        pass

    def count_fingers(self, detected_hands: List[Any]) -> FrameFingerResult:
        """Process list of DetectedHand objects and compute finger states.
        
        Args:
            detected_hands: List of DetectedHand instances from HandTracker.
            
        Returns:
            FrameFingerResult with individual hand results, combined total, and display text.
        """
        if not detected_hands:
            return FrameFingerResult(
                hands=[],
                total_count=0,
                display_text="No hands detected | Total: 0",
            )

        hand_results: List[HandFingerResult] = []

        for hand in detected_hands:
            result = self._analyze_single_hand(hand)
            hand_results.append(result)

        total_count = sum(h.raised_count for h in hand_results)
        display_text = self._format_display_text(hand_results, total_count)

        return FrameFingerResult(
            hands=hand_results,
            total_count=total_count,
            display_text=display_text,
        )

    def _analyze_single_hand(self, hand: Any) -> HandFingerResult:
        """Analyze landmark geometry of a single hand to determine raised fingers."""
        handedness = getattr(hand, "handedness", "Unknown")
        track_id = int(getattr(hand, "track_id", -1))
        landmarks = getattr(hand, "landmarks", [])

        # Validate that we have the full 21 MediaPipe landmarks
        if not landmarks or len(landmarks) < 21:
            return HandFingerResult(
                handedness=handedness,
                raised_count=0,
                finger_states={name: False for name in ["Thumb", "Index", "Middle", "Ring", "Pinky"]},
                track_id=track_id,
            )

        wrist = landmarks[WRIST_INDEX]
        pinky_mcp = landmarks[PINKY_MCP_INDEX]
        index_mcp = landmarks[INDEX_MCP_INDEX]

        finger_states: Dict[str, bool] = {}

        # 1. Analyze 4 non-thumb fingers (Index, Middle, Ring, Pinky)
        for name, idxs in FINGER_INDICES.items():
            mcp = landmarks[idxs["mcp"]]
            pip = landmarks[idxs["pip"]]
            tip = landmarks[idxs["tip"]]

            dist_tip_wrist = self._dist(tip, wrist)
            dist_pip_wrist = self._dist(pip, wrist)
            dist_tip_mcp = self._dist(tip, mcp)
            dist_pip_mcp = self._dist(pip, mcp)

            # Finger is raised if:
            # - Tip is further from wrist than PIP joint
            # - Tip is further from MCP than PIP joint
            # - In natural vertical posture: tip.y is above pip.y OR tip is strongly extended
            is_extended_radial = (dist_tip_wrist > dist_pip_wrist * 1.05) and (dist_tip_mcp > dist_pip_mcp * 1.05)
            is_extended_vertical = tip.y < pip.y or (dist_tip_wrist > dist_pip_wrist * 1.25)

            is_raised = bool(is_extended_radial and is_extended_vertical)
            finger_states[name] = is_raised

        # 2. Analyze Thumb
        thumb_tip = landmarks[THUMB_INDICES["tip"]]
        thumb_ip = landmarks[THUMB_INDICES["ip"]]
        thumb_mcp = landmarks[THUMB_INDICES["mcp"]]

        # Scale-invariant thumb checks:
        # A) Palm abduction: distance from thumb tip to opposite base of palm (Pinky MCP)
        dist_thumb_pinky = self._dist(thumb_tip, pinky_mcp)
        dist_ip_pinky = self._dist(thumb_ip, pinky_mcp)

        # B) Thumb joint extension: distance from tip to thumb MCP vs IP to MCP
        dist_tip_mcp = self._dist(thumb_tip, thumb_mcp)
        dist_ip_mcp = self._dist(thumb_ip, thumb_mcp)

        # C) Distance from Index MCP (not folded tight against index finger)
        dist_tip_index_mcp = self._dist(thumb_tip, index_mcp)
        dist_ip_index_mcp = self._dist(thumb_ip, index_mcp)

        # D) Lateral horizontal extension (accounting for mirrored camera view)
        # In mirrored selfie view:
        # - Physical Right hand appears on right of screen; open thumb points left (tip.x < ip.x)
        # - Physical Left hand appears on left of screen; open thumb points right (tip.x > ip.x)
        is_lateral_extended = False
        if handedness.lower() == "right":
            is_lateral_extended = (thumb_tip.x < thumb_ip.x) or (dist_thumb_pinky > dist_ip_pinky * 1.15)
        elif handedness.lower() == "left":
            is_lateral_extended = (thumb_tip.x > thumb_ip.x) or (dist_thumb_pinky > dist_ip_pinky * 1.15)
        else:
            is_lateral_extended = dist_thumb_pinky > dist_ip_pinky * 1.15

        # Overall thumb raised condition:
        thumb_raised = bool(
            (dist_thumb_pinky > dist_ip_pinky * 1.08)
            and (dist_tip_mcp > dist_ip_mcp * 1.05)
            and (dist_tip_index_mcp > dist_ip_index_mcp * 0.9)
            and is_lateral_extended
        )
        finger_states["Thumb"] = thumb_raised

        # Calculate total raised for this hand
        raised_count = sum(1 for is_up in finger_states.values() if is_up)

        return HandFingerResult(
            handedness=handedness,
            raised_count=raised_count,
            finger_states=finger_states,
            track_id=track_id,
        )

    def _dist(self, p1: Any, p2: Any) -> float:
        """Calculate 2D Euclidean distance between two landmark points."""
        return math.hypot(p1.x - p2.x, p1.y - p2.y)

    def _format_display_text(self, hands: List[HandFingerResult], total: int) -> str:
        """Format telemetry string for UI display according to detected hands."""
        if not hands:
            return "No hands detected | Total: 0"

        left_count: Optional[int] = None
        right_count: Optional[int] = None
        other_counts: List[int] = []

        for h in hands:
            if h.handedness.lower() == "left" and left_count is None:
                left_count = h.raised_count
            elif h.handedness.lower() == "right" and right_count is None:
                right_count = h.raised_count
            else:
                other_counts.append(h.raised_count)

        if left_count is not None and right_count is not None:
            return f"Left: {left_count} | Right: {right_count} | Total: {total}"
        elif left_count is not None and right_count is None:
            return f"Left: {left_count} | Right: — | Total: {total}"
        elif right_count is not None and left_count is None:
            return f"Left: — | Right: {right_count} | Total: {total}"
        else:
            # Fallback if labels were Unknown or duplicate
            parts = [f"{h.handedness}: {h.raised_count}" for h in hands]
            return f"{' | '.join(parts)} | Total: {total}"
