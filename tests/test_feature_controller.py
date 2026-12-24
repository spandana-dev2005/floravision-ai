"""FloraVision AI - Feature Controller Unit Tests."""

import unittest

from config.settings import FEATURES
from src.core.feature_controller import (
    FeatureController,
    FeatureMode,
    MODE_CAPABILITIES,
)


class TestFeatureController(unittest.TestCase):
    def test_all_settings_features_mapped(self) -> None:
        feature_ids = {f.id for f in FEATURES}
        mode_ids = {m.value for m in FeatureMode}
        self.assertEqual(feature_ids, mode_ids)
        self.assertEqual(len(MODE_CAPABILITIES), 8)

    def test_no_coming_soon_for_implemented_features(self) -> None:
        for feature in FEATURES:
            self.assertFalse(feature.coming_soon, f"{feature.id} should not be coming_soon")

    def test_mode_switch_and_version_bump(self) -> None:
        ctrl = FeatureController()
        v1 = ctrl.snapshot().version
        mode, changed = ctrl.set_mode(FeatureMode.HAND_TRACKING)
        self.assertEqual(mode, FeatureMode.HAND_TRACKING)
        self.assertFalse(changed)
        self.assertEqual(ctrl.snapshot().version, v1)

        mode, changed = ctrl.set_mode("virtual_drawing")
        self.assertEqual(mode, FeatureMode.AIR_CANVAS)
        self.assertTrue(changed)
        self.assertGreater(ctrl.snapshot().version, v1)

    def test_invalid_mode_raises(self) -> None:
        ctrl = FeatureController()
        with self.assertRaises(ValueError):
            ctrl.set_mode("does_not_exist")

    def test_exclusive_interactive_modes(self) -> None:
        canvas_caps = MODE_CAPABILITIES[FeatureMode.AIR_CANVAS]
        mouse_caps = MODE_CAPABILITIES[FeatureMode.VIRTUAL_MOUSE]
        self.assertTrue(canvas_caps.is_air_canvas)
        self.assertFalse(canvas_caps.is_virtual_mouse)
        self.assertFalse(canvas_caps.draw_flowers)
        self.assertTrue(mouse_caps.is_virtual_mouse)
        self.assertFalse(mouse_caps.is_air_canvas)

    def test_face_mode_skips_hand_inference(self) -> None:
        caps = MODE_CAPABILITIES[FeatureMode.FACE_DETECTION]
        self.assertTrue(caps.needs_faces)
        self.assertTrue(caps.draw_crown)
        self.assertFalse(caps.needs_hands)

    def test_magic_intensity_clamped(self) -> None:
        ctrl = FeatureController()
        ctrl.set_magic_intensity(99.0)
        self.assertEqual(ctrl.get_magic_intensity(), 1.8)
        ctrl.set_magic_intensity(-2.0)
        self.assertEqual(ctrl.get_magic_intensity(), 0.4)


if __name__ == "__main__":
    unittest.main()
