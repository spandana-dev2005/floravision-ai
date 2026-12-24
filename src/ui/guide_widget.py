"""FloraVision AI - Interactive Feature Guide Panel.

Provides a scrollable right-hand exploration panel with 8 interactive feature
cards, beginner-friendly gesture instructions, and 'Coming Soon' indicators.
"""

from PySide6.QtCore import Signal, Qt
from PySide6.QtWidgets import (
    QFrame,
    QVBoxLayout,
    QHBoxLayout,
    QLabel,
    QScrollArea,
    QWidget,
)

from config.settings import FEATURES, FeatureItem, THEME_COLORS


class FeatureCard(QFrame):
    """Individual selectable card representing a vision feature."""

    clicked = Signal(object)

    def __init__(self, feature: FeatureItem, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.feature = feature
        self.is_selected = False
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self._init_ui()

    def _init_ui(self) -> None:
        self.setProperty("class", "featureCard")
        layout = QVBoxLayout(self)
        layout.setContentsMargins(14, 12, 14, 12)
        layout.setSpacing(6)

        # Header Row: Icon + Title + "Coming Soon" Pill
        header_row = QHBoxLayout()
        header_row.setSpacing(8)

        icon_lbl = QLabel(self.feature.icon, self)
        icon_lbl.setStyleSheet("font-size: 18px;")
        header_row.addWidget(icon_lbl)

        title_lbl = QLabel(self.feature.name, self)
        title_lbl.setProperty("class", "featureTitle")
        header_row.addWidget(title_lbl)

        header_row.addStretch()

        if self.feature.coming_soon:
            badge = QLabel("Coming Soon", self)
            badge.setProperty("class", "comingSoonPill")
            header_row.addWidget(badge)

        layout.addLayout(header_row)

        # Instruction Text
        desc_lbl = QLabel(self.feature.short_instruction, self)
        desc_lbl.setProperty("class", "featureDesc")
        desc_lbl.setWordWrap(True)
        layout.addWidget(desc_lbl)

    def set_selected(self, selected: bool) -> None:
        """Update selected state and visual accent border."""
        self.is_selected = selected
        if selected:
            self.setProperty("class", "featureCardSelected")
        else:
            self.setProperty("class", "featureCard")
        self.style().unpolish(self)
        self.style().polish(self)

    def mousePressEvent(self, event) -> None:  # type: ignore
        """Handle mouse click to select this feature card."""
        self.clicked.emit(self.feature)
        super().mousePressEvent(event)


class GuideWidget(QFrame):
    """Right-hand side container for feature cards and active feature spotlight."""

    feature_selected = Signal(object)

    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setProperty("class", "panelCard")
        self.cards: list[FeatureCard] = []
        self._init_ui()

    def _init_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.setContentsMargins(16, 18, 16, 16)
        layout.setSpacing(12)

        # Section Header
        header_box = QVBoxLayout()
        header_box.setSpacing(4)

        title = QLabel("Explore Features", self)
        title.setStyleSheet(
            f"""
            QLabel {{
                font-size: 16px;
                font-weight: 700;
                color: {THEME_COLORS['text_primary']};
            }}
            """
        )
        header_box.addWidget(title)

        subtitle = QLabel("Select a feature to view gesture instructions.", self)
        subtitle.setStyleSheet(
            f"""
            QLabel {{
                font-size: 12px;
                color: {THEME_COLORS['text_secondary']};
            }}
            """
        )
        header_box.addWidget(subtitle)

        layout.addLayout(header_box)

        # Scrollable Cards Area
        scroll_area = QScrollArea(self)
        scroll_area.setWidgetResizable(True)
        scroll_area.setFrameShape(QFrame.Shape.NoFrame)
        scroll_area.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)

        scroll_content = QWidget()
        scroll_layout = QVBoxLayout(scroll_content)
        scroll_layout.setContentsMargins(0, 4, 8, 4)
        scroll_layout.setSpacing(10)

        for feature in FEATURES:
            card = FeatureCard(feature, scroll_content)
            card.clicked.connect(self._on_card_clicked)
            self.cards.append(card)
            scroll_layout.addWidget(card)

        scroll_layout.addStretch()
        scroll_area.setWidget(scroll_content)
        layout.addWidget(scroll_area, stretch=1)

        # Detail Spotlight Box for Currently Selected Feature
        self.spotlight_box = QFrame(self)
        self.spotlight_box.setStyleSheet(
            f"""
            QFrame {{
                background-color: {THEME_COLORS['bg_surface_alt']};
                border: 1px solid {THEME_COLORS['border_light']};
                border-radius: 12px;
            }}
            """
        )
        spotlight_layout = QVBoxLayout(self.spotlight_box)
        spotlight_layout.setContentsMargins(14, 12, 14, 12)
        spotlight_layout.setSpacing(6)

        self.spotlight_title = QLabel("Gesture Instruction", self.spotlight_box)
        self.spotlight_title.setStyleSheet(
            f"""
            QLabel {{
                font-size: 13px;
                font-weight: 700;
                color: {THEME_COLORS['accent_violet']};
            }}
            """
        )
        spotlight_layout.addWidget(self.spotlight_title)

        self.spotlight_desc = QLabel("", self.spotlight_box)
        self.spotlight_desc.setWordWrap(True)
        self.spotlight_desc.setStyleSheet(
            f"""
            QLabel {{
                font-size: 12px;
                color: {THEME_COLORS['text_secondary']};
                line-height: 1.4;
            }}
            """
        )
        spotlight_layout.addWidget(self.spotlight_desc)

        layout.addWidget(self.spotlight_box)

        # Select first feature by default
        if self.cards:
            self._select_feature(FEATURES[0])

    def _on_card_clicked(self, feature: FeatureItem) -> None:
        """Handle user selection of a feature card."""
        self._select_feature(feature)
        self.feature_selected.emit(feature)

    def _select_feature(self, feature: FeatureItem) -> None:
        """Update visual highlight and populate detail spotlight."""
        for card in self.cards:
            card.set_selected(card.feature.id == feature.id)

        self.spotlight_title.setText(f"{feature.icon} {feature.name} • Guide")
        self.spotlight_desc.setText(
            f"{feature.short_instruction}\n\n"
            f"💡 Technical Detail: {feature.detail_description}"
        )
