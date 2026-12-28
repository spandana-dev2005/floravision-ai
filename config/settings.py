"""FloraVision AI - Global Configuration Settings.

Centralized configuration for window properties, UI colors,
feature specifications, camera settings, and asset paths.
"""

from dataclasses import dataclass
from typing import List


# Application Branding
APP_NAME = "FloraVision AI"
APP_TAGLINE = "Your Hands. Your Imagination. AI in Motion."
APP_VERSION = "5.2.0-rc.2"

# Window Geometry
WINDOW_DEFAULT_WIDTH = 1340
WINDOW_DEFAULT_HEIGHT = 860
WINDOW_MIN_WIDTH = 980
WINDOW_MIN_HEIGHT = 640

# Camera Defaults
DEFAULT_CAMERA_INDEX = 0
CAMERA_PROBE_INDICES = (0, 1, 2)
CAMERA_FRAME_WIDTH = 1280
CAMERA_FRAME_HEIGHT = 720
CAMERA_RESOLUTION_OPTIONS = (
    ("HD 1280×720", 1280, 720),
    ("Balanced 960×540", 960, 540),
    ("Fast 640×480", 640, 480),
)
TARGET_FPS = 30

# Asset Relative Paths (resolved via src.core.logging_config.resource_path)
HAND_MODEL_REL_PATH = ("assets", "models", "hand_landmarker.task")
FACE_MODEL_REL_PATH = ("assets", "models", "blaze_face_short_range.tflite")
APP_ICON_REL_PATH = ("assets", "ui", "app_icon.png")
LOGO_SVG_REL_PATH = ("assets", "ui", "floravision_logo.svg")
PLACEHOLDER_SVG_REL_PATH = ("assets", "ui", "camera_placeholder.svg")

# UI Theme Color Palette (Botanical AI: Light Slate, Soft Blue, Violet & Sage)
THEME_COLORS = {
    "bg_main": "#F6F8FC",            # Cool slate-tinted canvas
    "bg_surface": "#FFFFFF",         # Pure white elevated surfaces
    "bg_surface_alt": "#F1F5F9",     # Slate 100 secondary containers
    "bg_hover": "#EEF2FF",           # Soft indigo hover wash
    "border_light": "#E2E8F0",       # Clean hairline divider
    "border_focus": "#7C3AED",       # Deep violet keyboard/selection focus

    # Primary & Secondary Accents
    "accent_blue": "#3B82F6",        # Blue 500
    "accent_blue_hover": "#2563EB",  # Blue 600
    "accent_blue_subtle": "#EFF6FF", # Light blue tint

    "accent_violet": "#7C3AED",      # Violet 600
    "accent_violet_soft": "#8B5CF6", # Violet 500
    "accent_violet_hover": "#6D28D9",# Violet 700
    "accent_violet_subtle": "#F5F3FF",# Soft lavender tint

    "accent_botanical": "#059669",   # Muted botanical emerald/sage
    "accent_botanical_subtle": "#ECFDF5",

    # Text Typography
    "text_primary": "#0F172A",       # Slate 900 high contrast
    "text_secondary": "#475569",     # Slate 600 body copy
    "text_muted": "#64748B",         # Slate 500 legible hints (improved contrast)
    "text_on_accent": "#FFFFFF",     # High-contrast text on accent buttons

    # Status Indicators
    "status_idle": "#94A3B8",        # Slate 400 idle
    "status_warning": "#D97706",     # Amber 600 connecting / arming
    "status_active": "#059669",      # Emerald 600 active / ready
    "status_error": "#DC2626",       # Red 600 error / emergency stop
}


@dataclass
class FeatureItem:
    """Metadata for an interactive FloraVision feature card."""
    id: str
    name: str
    icon: str
    short_instruction: str
    detail_description: str
    coming_soon: bool = False
    badge_text: str = "Ready"
    category: str = "vision"  # "vision", "effects", "interactive"


# Interactive Feature Registry for the Explore Features Panel
FEATURES: List[FeatureItem] = [
    FeatureItem(
        id="hand_tracking",
        name="Hand Tracking",
        icon="🖐️",
        short_instruction="Place one or both hands in front of the camera to view real-time 21-landmark skeletal tracking.",
        detail_description="MediaPipe HandLandmarker (Tasks VIDEO mode) tracks 21 3D landmarks per hand with stable identity association across frames and low-latency skeletal overlays.",
        coming_soon=False,
        badge_text="Ready",
        category="vision",
    ),
    FeatureItem(
        id="finger_counting",
        name="Finger Counting",
        icon="🔢",
        short_instruction="Raise or fold fingers on either hand to see individual and combined counts (0 to 10).",
        detail_description="Scale-invariant geometric analysis computes open and folded fingers independently for left and right hands, accounting for mirrored selfie thumb orientation.",
        coming_soon=False,
        badge_text="Ready",
        category="vision",
    ),
    FeatureItem(
        id="flower_fingers",
        name="Flower Fingers",
        icon="🌸",
        short_instruction="Raise one or more fingers to bloom animated flowers on each raised fingertip.",
        detail_description="Procedural OpenCV blossoms with ROI-clipped radial glows, swaying green stems, leaves, six rotating petals, stamens, and sparkles anchored strictly to raised fingertips.",
        coming_soon=False,
        badge_text="Effect",
        category="effects",
    ),
    FeatureItem(
        id="flower_magic",
        name="Flower Magic Effects",
        icon="✨",
        short_instruction="Open your palm to release drifting petals, wave gently to scatter them, close your hand to stop.",
        detail_description="Delta-time floral particle physics engine with palm velocity bursts, gentle gravity, wind drift, rotation, fade-out, configurable intensity, and a strict particle cap.",
        coming_soon=False,
        badge_text="Effect",
        category="effects",
    ),
    FeatureItem(
        id="face_detection",
        name="Face Detection",
        icon="👑",
        short_instruction="Look toward the camera to reveal your floral crown.",
        detail_description="MediaPipe BlazeFace short-range Tasks detector locates faces and facial keypoints to anchor an EMA-smoothed, tilt-aligned procedural golden floral crown above the forehead.",
        coming_soon=False,
        badge_text="AR Crown",
        category="effects",
    ),
    FeatureItem(
        id="gesture_recognition",
        name="Gesture Recognition",
        icon="✌️",
        short_instruction="Show Fist, Open Palm, Peace Sign, Thumbs Up, One Finger, or Rock Sign.",
        detail_description="Classifies six static hand poses by reusing FingerCounter states with independent per-hand 7-frame majority-vote smoothing keyed by stable track ID.",
        coming_soon=False,
        badge_text="Ready",
        category="vision",
    ),
    FeatureItem(
        id="virtual_drawing",
        name="Air Canvas",
        icon="🎨",
        short_instruction="Raise ONLY your index finger to draw; fold it or raise another finger to lift the pen.",
        detail_description="Thread-safe persistent BGRA canvas with dirty-region compositing, 6 colors, eraser, brush size control, clear, and transparent or composited PNG export. Strokes persist while switching modes.",
        coming_soon=False,
        badge_text="Interactive",
        category="interactive",
    ),
    FeatureItem(
        id="virtual_mouse",
        name="Virtual Mouse",
        icon="🖱️",
        short_instruction="Disabled by default. Try Dry-Run Preview first, or press Enable Mouse. Press Esc anytime to stop.",
        detail_description="Maps index fingertip to screen coordinates with active-region padding, smoothing, dead zone, and scale-invariant pinch hysteresis for click, double-click, and drag. Preserves PyAutoGUI failsafe and auto-disarms on stop or tracking loss.",
        coming_soon=False,
        badge_text="Safe Mode",
        category="interactive",
    ),
]
