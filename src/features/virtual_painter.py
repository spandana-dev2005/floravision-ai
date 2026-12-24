"""FloraVision AI - Deprecated Virtual Painter Compatibility Wrapper.

.. deprecated:: 0.2.0
    Use :mod:`src.features.air_canvas` directly. This module re-exports
    ``AirCanvas`` as ``VirtualPainter`` to avoid duplicate stub logic.
"""

from src.features.air_canvas import (
    AirCanvas,
    AirCanvas as VirtualPainter,
    PALETTE,
    ERASER_INDEX,
)

__all__ = ["AirCanvas", "VirtualPainter", "PALETTE", "ERASER_INDEX"]
