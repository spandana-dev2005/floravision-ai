"""FloraVision AI - Botanical AI UI Theme & Stylesheets.

Refined light slate, soft blue, deep violet, and muted botanical emerald palette
with high-contrast typography, accessible focus indicators, and rounded cards.
"""

from config.settings import THEME_COLORS


def get_application_stylesheet() -> str:
    """Return the global QSS stylesheet for FloraVision AI."""
    c = THEME_COLORS
    return f"""
    /* Global Application Reset */
    QWidget {{
        font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Inter", Roboto, sans-serif;
        font-size: 13px;
        color: {c['text_primary']};
        background-color: transparent;
    }}

    QMainWindow {{
        background-color: {c['bg_main']};
    }}

    /* Accessible Focus Outlines */
    QPushButton:focus, QComboBox:focus, QSlider:focus, QCheckBox:focus {{
        outline: 2px solid {c['border_focus']};
        outline-offset: 1px;
    }}

    /* Scrollbars */
    QScrollBar:vertical {{
        border: none;
        background: {c['bg_surface_alt']};
        width: 8px;
        border-radius: 4px;
        margin: 0px;
    }}
    QScrollBar::handle:vertical {{
        background: #CBD5E1;
        min-height: 24px;
        border-radius: 4px;
    }}
    QScrollBar::handle:vertical:hover {{
        background: #94A3B8;
    }}
    QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {{
        height: 0px;
    }}

    /* Card Panels */
    QFrame.panelCard {{
        background-color: {c['bg_surface']};
        border: 1px solid {c['border_light']};
        border-radius: 14px;
    }}

    QFrame.previewCard {{
        background-color: {c['bg_surface']};
        border: 1px solid {c['border_light']};
        border-radius: 16px;
    }}

    /* Header Styling */
    QFrame#headerContainer {{
        background-color: {c['bg_surface']};
        border-bottom: 1px solid {c['border_light']};
    }}

    QLabel#appTitle {{
        font-size: 19px;
        font-weight: 700;
        color: {c['text_primary']};
        letter-spacing: -0.3px;
    }}

    QLabel#appTagline {{
        font-size: 12px;
        font-weight: 500;
        color: {c['accent_violet']};
    }}

    /* ComboBoxes (Camera & Resolution selectors) */
    QComboBox {{
        background-color: {c['bg_surface_alt']};
        color: {c['text_primary']};
        border: 1px solid {c['border_light']};
        border-radius: 9px;
        padding: 5px 10px;
        font-size: 12px;
        font-weight: 500;
    }}
    QComboBox:hover {{
        border-color: {c['accent_violet_soft']};
    }}
    QComboBox QAbstractItemView {{
        background-color: {c['bg_surface']};
        color: {c['text_primary']};
        selection-background-color: {c['accent_violet_subtle']};
        selection-color: {c['accent_violet']};
        border: 1px solid {c['border_light']};
    }}

    /* Buttons */
    QPushButton.primaryBtn {{
        background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 {c['accent_blue']}, stop:1 {c['accent_violet']});
        color: {c['text_on_accent']};
        border: none;
        border-radius: 10px;
        padding: 7px 16px;
        font-size: 12.5px;
        font-weight: 600;
    }}
    QPushButton.primaryBtn:hover {{
        background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 {c['accent_blue_hover']}, stop:1 {c['accent_violet_hover']});
    }}
    QPushButton.primaryBtn:disabled {{
        background: #CBD5E1;
        color: #F8FAFC;
    }}

    QPushButton.secondaryBtn {{
        background-color: {c['bg_surface_alt']};
        color: {c['text_secondary']};
        border: 1px solid {c['border_light']};
        border-radius: 10px;
        padding: 7px 14px;
        font-size: 12.5px;
        font-weight: 600;
    }}
    QPushButton.secondaryBtn:hover {{
        background-color: {c['bg_hover']};
        color: {c['text_primary']};
        border-color: #CBD5E1;
    }}
    QPushButton.secondaryBtn:disabled {{
        color: #94A3B8;
        background-color: #F8FAFC;
    }}

    QPushButton.dangerBtn {{
        background-color: #FEE2E2;
        color: #B91C1C;
        border: 1px solid #FCA5A5;
        border-radius: 9px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 700;
    }}
    QPushButton.dangerBtn:hover {{
        background-color: #FECACA;
        border-color: #EF4444;
    }}
    QPushButton.dangerBtn:disabled {{
        background-color: #F8FAFC;
        color: #94A3B8;
        border-color: {c['border_light']};
    }}

    QPushButton.safeEnableBtn {{
        background-color: {c['accent_botanical']};
        color: #FFFFFF;
        border: none;
        border-radius: 9px;
        padding: 5px 12px;
        font-size: 12px;
        font-weight: 600;
    }}
    QPushButton.safeEnableBtn:hover {{
        background-color: #047857;
    }}
    QPushButton.safeEnableBtn:disabled {{
        background-color: #CBD5E1;
        color: #F8FAFC;
    }}

    /* Feature Item Cards */
    QFrame.featureCard {{
        background-color: {c['bg_surface']};
        border: 1px solid {c['border_light']};
        border-radius: 12px;
    }}
    QFrame.featureCard:hover {{
        border-color: #C4B5FD;
        background-color: {c['bg_hover']};
    }}
    QFrame.featureCard:focus {{
        border: 1.5px solid {c['border_focus']};
    }}
    QFrame.featureCardSelected {{
        background-color: {c['accent_violet_subtle']};
        border: 1.5px solid {c['accent_violet']};
        border-radius: 12px;
    }}

    QLabel.featureTitle {{
        font-size: 13.5px;
        font-weight: 600;
        color: {c['text_primary']};
    }}
    QLabel.featureDesc {{
        font-size: 11.5px;
        color: {c['text_secondary']};
    }}
    QLabel.badgeVision {{
        background-color: {c['accent_botanical_subtle']};
        color: {c['accent_botanical']};
        font-size: 10px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 8px;
    }}
    QLabel.badgeEffects {{
        background-color: {c['accent_violet_subtle']};
        color: {c['accent_violet']};
        font-size: 10px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 8px;
    }}
    QLabel.badgeInteractive {{
        background-color: {c['accent_blue_subtle']};
        color: {c['accent_blue_hover']};
        font-size: 10px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 8px;
    }}

    /* Telemetry Metric Cards */
    QFrame.metricCard {{
        background-color: {c['bg_surface_alt']};
        border: 1px solid {c['border_light']};
        border-radius: 10px;
    }}
    QLabel.metricLabel {{
        font-size: 10px;
        font-weight: 700;
        color: {c['text_muted']};
        letter-spacing: 0.5px;
    }}
    QLabel.metricValue {{
        font-size: 12.5px;
        font-weight: 700;
        color: {c['text_primary']};
    }}

    /* Contextual Feature Controls Strip */
    QFrame.controlBar {{
        background-color: {c['bg_surface_alt']};
        border: 1px solid {c['border_light']};
        border-radius: 10px;
    }}

    /* Sliders */
    QSlider::groove:horizontal {{
        height: 5px;
        background: #CBD5E1;
        border-radius: 3px;
    }}
    QSlider::sub-page:horizontal {{
        background: {c['accent_violet']};
        border-radius: 3px;
    }}
    QSlider::handle:horizontal {{
        background: {c['bg_surface']};
        border: 2px solid {c['accent_violet']};
        width: 14px;
        height: 14px;
        margin: -5px 0;
        border-radius: 8px;
    }}

    /* Bottom Status Bar */
    QFrame#bottomStatusBar {{
        background-color: {c['bg_surface']};
        border-top: 1px solid {c['border_light']};
    }}
    QLabel#statusAppInfo {{
        font-size: 12px;
        font-weight: 600;
        color: {c['text_secondary']};
    }}
    QLabel#statusHintInfo {{
        font-size: 12px;
        color: {c['accent_violet']};
        font-weight: 500;
    }}
    """
