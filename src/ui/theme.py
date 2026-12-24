"""FloraVision AI - UI Theme & Stylesheets.

Provides modern, technology-inspired styling with a clean light background,
white card panels, soft blue & violet accents, rounded corners, and crisp typography.
"""

from config.settings import THEME_COLORS


def get_application_stylesheet() -> str:
    """Return the global QSS stylesheet for the FloraVision AI desktop application."""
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
        font-size: 20px;
        font-weight: 700;
        color: {c['text_primary']};
        letter-spacing: -0.3px;
    }}

    QLabel#appTagline {{
        font-size: 12px;
        font-weight: 500;
        color: {c['accent_violet']};
    }}

    /* Status Badges */
    QLabel.statusBadge {{
        padding: 5px 12px;
        border-radius: 12px;
        font-size: 11px;
        font-weight: 600;
    }}

    QLabel#cameraStatusBadge {{
        background-color: {c['bg_surface_alt']};
        color: {c['text_secondary']};
        border: 1px solid {c['border_light']};
        border-radius: 14px;
        padding: 6px 14px;
        font-size: 12px;
        font-weight: 600;
    }}

    /* Buttons */
    QPushButton.primaryBtn {{
        background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 {c['accent_blue']}, stop:1 {c['accent_violet']});
        color: {c['text_on_accent']};
        border: none;
        border-radius: 10px;
        padding: 8px 18px;
        font-size: 13px;
        font-weight: 600;
    }}
    QPushButton.primaryBtn:hover {{
        background: qlineargradient(x1:0, y1:0, x2:1, y2:0, stop:0 {c['accent_blue_hover']}, stop:1 {c['accent_violet_hover']});
    }}
    QPushButton.primaryBtn:pressed {{
        background: {c['accent_violet_hover']};
    }}

    QPushButton.secondaryBtn {{
        background-color: {c['bg_surface_alt']};
        color: {c['text_secondary']};
        border: 1px solid {c['border_light']};
        border-radius: 10px;
        padding: 8px 16px;
        font-size: 13px;
        font-weight: 600;
    }}
    QPushButton.secondaryBtn:hover {{
        background-color: {c['bg_hover']};
        color: {c['text_primary']};
        border-color: #CBD5E1;
    }}
    QPushButton.secondaryBtn:pressed {{
        background-color: #E2E8F0;
    }}

    /* Feature Item Cards */
    QFrame.featureCard {{
        background-color: {c['bg_surface']};
        border: 1px solid {c['border_light']};
        border-radius: 12px;
    }}
    QFrame.featureCard:hover {{
        border-color: #CBD5E1;
        background-color: {c['bg_hover']};
    }}
    QFrame.featureCardSelected {{
        background-color: {c['accent_violet_subtle']};
        border: 1.5px solid {c['accent_violet']};
        border-radius: 12px;
    }}

    QLabel.featureTitle {{
        font-size: 14px;
        font-weight: 600;
        color: {c['text_primary']};
    }}
    QLabel.featureDesc {{
        font-size: 12px;
        color: {c['text_secondary']};
        line-height: 1.4;
    }}
    QLabel.comingSoonPill {{
        background-color: #FEF3C7;
        color: #B45309;
        font-size: 10px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 8px;
    }}

    /* Detection Status Pill Indicators */
    QFrame.metricCard {{
        background-color: {c['bg_surface_alt']};
        border: 1px solid {c['border_light']};
        border-radius: 10px;
        padding: 8px 12px;
    }}
    QLabel.metricLabel {{
        font-size: 11px;
        font-weight: 600;
        color: {c['text_muted']};
        text-transform: uppercase;
        letter-spacing: 0.5px;
    }}
    QLabel.metricValue {{
        font-size: 13px;
        font-weight: 700;
        color: {c['text_primary']};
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
