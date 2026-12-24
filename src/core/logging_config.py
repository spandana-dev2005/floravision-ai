"""FloraVision AI - Local Logging and Resource Path Utilities.

Provides:
- ``resource_path()``: Resolves local asset paths in both source execution
  and frozen PyInstaller bundles.
- ``get_logger()``: Local rotating file logger (never stores raw frames or PII).
"""

from __future__ import annotations

import logging
import os
import sys
from logging.handlers import RotatingFileHandler
from typing import Optional

_LOGGING_INITIALIZED = False
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def get_base_dir() -> str:
    """Return the runtime base directory for bundled read-only assets."""
    meipass = getattr(sys, "_MEIPASS", None)
    if meipass:
        return str(meipass)
    return _PROJECT_ROOT


def resource_path(*parts: str) -> str:
    """Resolve a path relative to the project root (or PyInstaller bundle root)."""
    return os.path.join(get_base_dir(), *parts)


def get_writable_dir(*parts: str) -> str:
    """Return a writable directory anchored to the executable or project root."""
    if getattr(sys, "frozen", False):
        base = os.path.dirname(sys.executable)
    else:
        base = _PROJECT_ROOT
    target = os.path.join(base, *parts)
    return target


def setup_logging(level: int = logging.INFO, log_dir: Optional[str] = None) -> None:
    """Configure local rotating file logging safely without storing media/PII."""
    global _LOGGING_INITIALIZED
    if _LOGGING_INITIALIZED:
        return

    root_logger = logging.getLogger("floravision")
    root_logger.setLevel(level)
    root_logger.propagate = False

    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)-7s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    # Stream handler for stderr diagnostics
    stream_handler = logging.StreamHandler(sys.stderr)
    stream_handler.setLevel(logging.WARNING)
    stream_handler.setFormatter(formatter)
    root_logger.addHandler(stream_handler)

    # Rotating local file handler (best-effort; never crash app if dir read-only)
    try:
        target_dir = log_dir or get_writable_dir("logs")
        os.makedirs(target_dir, exist_ok=True)
        log_file = os.path.join(target_dir, "floravision.log")
        file_handler = RotatingFileHandler(
            log_file, maxBytes=1_000_000, backupCount=3, encoding="utf-8"
        )
        file_handler.setLevel(level)
        file_handler.setFormatter(formatter)
        root_logger.addHandler(file_handler)
    except OSError:
        pass

    _LOGGING_INITIALIZED = True


def get_logger(name: str) -> logging.Logger:
    """Return a namespaced logger under ``floravision``."""
    setup_logging()
    return logging.getLogger(f"floravision.{name}")
