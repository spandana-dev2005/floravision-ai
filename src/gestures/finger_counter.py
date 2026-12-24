"""FloraVision AI - Deprecated Finger Counter Compatibility Wrapper.

.. deprecated:: 0.2.0
    Use :mod:`src.tracking.finger_counter` directly. This module re-exports
    the real implementation to preserve compatibility with any external imports.
"""

from src.tracking.finger_counter import (
    FingerCounter,
    FingerState,
    FrameFingerResult,
    HandFingerResult,
)

__all__ = [
    "FingerCounter",
    "FingerState",
    "FrameFingerResult",
    "HandFingerResult",
]
