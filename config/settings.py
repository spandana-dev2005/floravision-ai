"""FloraVision AI - Global Configuration Settings.

Centralized configuration for window properties, UI colors,
feature specifications, camera settings, and asset paths.
"""

from dataclasses import dataclass
from typing import List, Dict, Any


# Application Branding
APP_NAME = "FloraVision AI"
APP_TAGLINE = "Your Hands. Your Imagination. AI in Motion."
APP_VERSION = "0.1.0"

# Window Geometry
WINDOW_DEFAULT_WIDTH = 1320
WINDOW_DEFAULT_HEIGHT = 840
WINDOW_MIN_WIDTH = 1040
WINDOW_MIN_HEIGHT = 680

# Camera Defaults
DEFAULT_CAMERA_INDEX = 0
CAMERA_FRAME_WIDTH = 1280
CAMERA_FRAME_HEIGHT = 720
TARGET_FPS = 30

# UI Theme Color Palette (Light Tech Modern with Soft Blue & Violet Accents)
THEME_COLORS = {
    "bg_main": "#F8FAFC",         # Slate 50: clean light canvas
    "bg_surface": "#FFFFFF",      # Pure white panel surfaces
    "bg_surface_alt": "#F1F5F9",  # Slate 100: secondary container background
    "bg_hover": "#F3F4F6",        # Subtle hover highlight
    "border_light": "#E2E8F0",    # Slate 200: clean divider lines
    "border_focus": "#8B5CF6",    # Violet 500: active border focus
    
    # Primary & Secondary Accents
    "accent_blue": "#3B82F6",     # Blue 500
    "accent_blue_hover": "#2563EB",# Blue 600
    "accent_blue_subtle": "#EFF6FF", # Light blue tint
    
    "accent_violet": "#8B5CF6",   # Violet 500
    "accent_violet_hover": "#7C3AED", # Violet 600
    "accent_violet_subtle": "#F5F3FF", # Light violet tint
    
    # Text Typography
    "text_primary": "#0F172A",    # Slate 900: high contrast text
    "text_secondary": "#475569",  # Slate 600: readable body text
    "text_muted": "#94A3B8",      # Slate 400: subtle hints / inactive
    "text_on_accent": "#FFFFFF",  # High-contrast white text on buttons
    
    # Status Indicators
    "status_idle": "#94A3B8",     # Slate 400: not started / idle
    "status_warning": "#F59E0B",  # Amber 500: connecting / standby
    "status_active": "#10B981",   # Emerald 500: active / running
    "status_error": "#EF4444",    # Red 500: stopped / error
}


@dataclass
class FeatureItem:
    """Metadata for an interactive FloraVision feature card."""
    id: str
    name: str
    icon: str
    short_instruction: str
    detail_description: str
    coming_soon: bool = True


# Interactive Feature Registry for the Explore Features Panel
FEATURES: List[FeatureItem] = [
    FeatureItem(
        id="hand_tracking",
        name="Hand Tracking",
        icon="🖐️",
        short_instruction="Place one or both hands in front of the camera to view real-time 21-landmark tracking points.",
        detail_description="MediaPipe Hands tracks 21 distinct 3D landmarks across your palm, knuckles, and fingertips with millimeter precision and low latency.",
        coming_soon=False,
    ),
    FeatureItem(
        id="finger_counting",
        name="Finger Counting",
        icon="🔢",
        short_instruction="Raise or lower your fingers in front of the camera to see individual and combined counts.",
        detail_description="Calculates open and folded fingers using scale-invariant geometric relationships, supporting individual and combined counts for both hands from 0 to 10.",
        coming_soon=False,
    ),
    FeatureItem(
        id="flower_fingers",
        name="Flower Fingers",
        icon="🌸",
        short_instruction="Raise one or more fingers to see animated flowers bloom on each raised fingertip.",
        detail_description="FloraVision draws procedural animated flowers pinned to each raised fingertip — six rotating petals per flower with colour-coded palettes per finger, blended transparently over the skeleton.",
        coming_soon=False,
    ),
    FeatureItem(
        id="flower_magic",
        name="Flower Magic Effects",
        icon="✨",
        short_instruction="Move your open palm to release dynamic blooming petal trails across the screen.",
        detail_description="An interactive particle physics engine creates floating floral petals that burst and drift according to your palm's gesture velocity.",
        coming_soon=True,
    ),
    FeatureItem(
        id="face_detection",
        name="Face Detection",
        icon="👑",
        short_instruction="Look at the camera to place an artistic floral crown and blossom filter over your face.",
        detail_description="Facial landmark mesh anchors a floral crown filter and organic decorative blossoms dynamically aligned to head tilt and orientation.",
        coming_soon=True,
    ),
    FeatureItem(
        id="gesture_recognition",
        name="Gesture Recognition",
        icon="✌️",
        short_instruction="Make gestures like ✊ Fist, ✋ Open Palm, ✌️ Peace, 👍 Thumbs Up, 👆 One Finger, or 🤘 Rock Sign.",
        detail_description="Classifies six distinct static hand poses using scale-invariant landmark geometry with temporal majority-vote smoothing (7-frame window) to suppress flickering. Works on both Left and Right hands independently.",
        coming_soon=False,
    ),
    FeatureItem(
        id="virtual_drawing",
        name="Air Canvas",
        icon="🎨",
        short_instruction="Raise your index finger (keep middle finger down) to draw in the air. Use the palette toolbar to change color or erase.",
        detail_description="Tracks the index fingertip landmark and draws smooth continuous lines on a persistent transparent canvas. Drawing activates when index is raised and middle finger is lowered. Five colors, an eraser, and a clear button are available in the toolbar below the camera.",
        coming_soon=False,
    ),
    FeatureItem(
        id="virtual_mouse",
        name="Virtual Mouse",
        icon="🖱️",
        short_instruction="Use your index finger as a virtual mouse cursor and pinch to click without touching hardware.",
        detail_description="Smoothly maps fingertip coordinates across screen space, supporting left-clicks, double-clicks, and drag-and-drop navigation.",
        coming_soon=True,
    ),
]
