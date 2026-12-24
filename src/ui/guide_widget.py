"""FloraVision AI - Interactive Feature Guide Panel.

Scrollable right-hand exploration panel containing all 8 live feature cards,
accessible keyboard navigation (Tab + Enter/Space), category badges, and an
instruction spotlight box.
"""

from __future__ import annotations

from PySide6.QtCore import Qt, Signal
from PySide6.QtGui import QKeyEvent
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from config.settings import FEATURES, FeatureItem, THEME_COLORS


class FeatureCard(QFrame):
    """Individual selectable & keyboard-accessible feature mode card."""

    clicked = Signal(object)

    def __init__(self, feature: FeatureItem, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.feature = feature
        self.is_selected = False
        self.setObjectName(f"featureCard_{feature.id}")
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
        self.setAccessibleName(f"{feature.name} mode")
        self.setAccessibleDescription(feature.short_instruction)
        self.setToolTip(f"Switch to {feature.name}")
        self._init_ui()

    def _init_ui(self) -> None:
        self.setProperty("class", "featureCard")
        layout = QVBoxLayout(self)
        layout.setContentsMargins(13, 10, 13, 10)
        layout.setSpacing(5)

        header_row = QHBoxLayout()
        header_row.setSpacing(8)

        icon_lbl = QLabel(self.feature.icon, self)
        icon_lbl.setStyleSheet("font-size: 17px;")
        header_row.addWidget(icon_lbl)

        title_lbl = QLabel(self.feature.name, self)
        title_lbl.setProperty("class", "featureTitle")
        header_row.addWidget(title_lbl)

        header_row.addStretch()

        badge_class = {
            "vision": "badgeVision",
            "effects": "badgeEffects",
            "interactive": "badgeInteractive",
        }.get(self.feature.category, "badgeVision")
        badge_text = "Coming Soon" if self.feature.coming_soon else self.feature.badge_text
        badge = QLabel(badge_text, self)
        badge.setObjectName(f"featureBadge_{self.feature.id}")
        badge.setProperty("class", badge_class)
        header_row.addWidget(badge)

        layout.addLayout(header_row)

        desc_lbl = QLabel(self.feature.short_instruction, self)
        desc_lbl.setProperty("class", "featureDesc")
        desc_lbl.setWordWrap(True)
        layout.addWidget(desc_lbl)

    def set_selected(self, selected: bool) -> None:
        self.is_selected = selected
        self.setProperty("class", "featureCardSelected" if selected else "featureCard")
        self.style().unpolish(self)
        self.style().polish(self)

    def mousePressEvent(self, event) -> None:  # type: ignore
        self.setFocus()
        self.clicked.emit(self.feature)
        super().mousePressEvent(event)

    def keyPressEvent(self, event: QKeyEvent) -> None:
        if event.key() in (Qt.Key.Key_Return, Qt.Key.Key_Enter, Qt.Key.Key_Space):
            self.clicked.emit(self.feature)
            event.accept()
            return
        super().keyPressEvent(event)


class GuideWidget(QFrame):
    """Right-hand container for the 8 interactive feature mode cards."""

    feature_selected = Signal(object)

    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setProperty("class", "panelCard")
        self.cards: list[FeatureCard] = []
        self._init_ui()

    def _init_ui(self) -> None:
        layout = QVBoxLayout(self)
        layout.setContentsMargins(14, 15, 14, 14)
        layout.setSpacing(10)

        header_box = QVBoxLayout()
        header_box.setSpacing(2)

        title = QLabel("Feature Modes", self)
        title.setStyleSheet(
            f"font-size: 15.5px; font-weight: 700; color: {THEME_COLORS['text_primary']};"
        )
        header_box.addWidget(title)

        subtitle = QLabel("Select a card to activate its live pipeline.", self)
        subtitle.setStyleSheet(
            f"font-size: 11.5px; color: {THEME_COLORS['text_secondary']};"
        )
        header_box.addWidget(subtitle)
        layout.addLayout(header_box)

        scroll_area = QScrollArea(self)
        scroll_area.setWidgetResizable(True)
        scroll_area.setFrameShape(QFrame.Shape.NoFrame)
        scroll_area.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)

        scroll_content = QWidget()
        scroll_layout = QVBoxLayout(scroll_content)
        scroll_layout.setContentsMargins(0, 2, 6, 2)
        scroll_layout.setSpacing(8)

        for feature in FEATURES:
            card = FeatureCard(feature, scroll_content)
            card.clicked.connect(self._on_card_clicked)
            self.cards.append(card)
            scroll_layout.addWidget(card)

        scroll_layout.addStretch()
        scroll_area.setWidget(scroll_content)
        layout.addWidget(scroll_area, stretch=1)

        # Spotlight detail box
        self.spotlight_box = QFrame(self)
        self.spotlight_box.setStyleSheet(
            f"QFrame {{"
            f"  background-color: {THEME_COLORS['bg_surface_alt']};"
            f"  border: 1px solid {THEME_COLORS['border_light']};"
            f"  border-radius: 12px;"
            f"}}"
        )
        spotlight_layout = QVBoxLayout(self.spotlight_box)
        spotlight_layout.setContentsMargins(12, 10, 12, 10)
        spotlight_layout.setSpacing(5)

        self.spotlight_title = QLabel("Mode Guide", self.spotlight_box)
        self.spotlight_title.setStyleSheet(
            f"font-size: 12.5px; font-weight: 700; color: {THEME_COLORS['accent_violet']}; border: none;"
        )
        spotlight_layout.addWidget(self.spotlight_title)

        self.spotlight_desc = QLabel("", self.spotlight_box)
        self.spotlight_desc.setWordWrap(True)
        self.spotlight_desc.setStyleSheet(
            f"font-size: 11.5px; color: {THEME_COLORS['text_secondary']}; border: none;"
        )
        spotlight_layout.addWidget(self.spotlight_desc)
        layout.addWidget(self.spotlight_box)

        if self.cards:
            self._select_feature(FEATURES[0])

    def _on_card_clicked(self, feature: FeatureItem) -> None:
        self._select_feature(feature)
        self.feature_selected.emit(feature)

    def select_feature_by_id(self, feature_id: str) -> None:
        for feature in FEATURES:
            if feature.id == feature_id:
                self._select_feature(feature)
                return

    def _select_feature(self, feature: FeatureItem) -> None:
        for card in self.cards:
            card.set_selected(card.feature.id == feature.id)

        self.spotlight_title.setText(f"{feature.icon} {feature.name} • Active Guide")
        self.spotlight_desc.setText(
            f"{feature.short_instruction}\n\n"
            f"{feature.detail_description}"
        )
