"""FloraVision AI - Finger Counter.

Calculates open/folded state of individual fingers and aggregates
total finger count (0 to 5) from hand landmarks.
"""

from typing import List, Dict, Any


class FingerCounter:
    """Computes extended finger counts from landmark coordinates."""

    FINGER_TIPS = [4, 8, 12, 16, 20]  # Thumb, Index, Middle, Ring, Pinky

    def count_fingers(self, landmarks: List[Dict[str, Any]]) -> int:
        """Calculate count of extended fingers."""
        return 0
