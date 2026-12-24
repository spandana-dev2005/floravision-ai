"""FloraVision AI - Integration, Air Canvas Regression & Offscreen Qt UI Tests."""

import os
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock

import numpy as np

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from PySide6.QtCore import Qt
from PySide6.QtGui import QKeyEvent
from PySide6.QtWidgets import QApplication

from config.settings import FEATURES
from src.camera.camera_manager import CameraWorker
from src.core.feature_controller import FeatureController, FeatureMode
from src.features.air_canvas import AirCanvas, ERASER_INDEX, is_drawing_active
from src.features.virtual_mouse import MouseModeState, NullMouseBackend, VirtualMouse
from src.ui.main_window import MainWindow
from tests.test_air_canvas import make_drawing_hand, make_finger_result


def _get_app() -> QApplication:
    app = QApplication.instance()
    if app is None:
        app = QApplication([])
    return app


class TestAirCanvasRegressions(unittest.TestCase):
    def test_rock_sign_does_not_draw(self) -> None:
        hand = make_drawing_hand(index_up=True, middle_up=False)
        fr = make_finger_result(index_up=True, middle_up=False)
        fr.hands[0].finger_states["Pinky"] = True
        self.assertFalse(is_drawing_active(hand.landmarks, fr, hand=hand))

    def test_thread_safe_command_queue_and_resize_preserve(self) -> None:
        ac = AirCanvas(width=320, height=240)
        ac.enqueue_color(2)
        ac.enqueue_brush_thickness(14)
        ac.process_frame(np.zeros((240, 320, 3), dtype=np.uint8), [], None)
        self.assertEqual(ac.color_index, 2)
        self.assertEqual(ac.brush_thickness, 14)

        ac._draw_stroke((20, 20), (100, 100))
        self.assertFalse(ac.is_empty)
        ac.resize(640, 480, preserve=True)
        self.assertEqual((ac.width, ac.height), (640, 480))
        self.assertFalse(ac.is_empty)
        self.assertTrue(np.any(ac._canvas[:, :, 3] > 0))

        ac.enqueue_clear()
        ac.process_frame(np.zeros((480, 640, 3), dtype=np.uint8), [], None)
        self.assertTrue(ac.is_empty)

    def test_export_png_transparent_and_composited(self) -> None:
        ac = AirCanvas(width=160, height=120)
        ac._draw_stroke((10, 10), (120, 80))
        bg = np.full((120, 160, 3), 100, dtype=np.uint8)
        with tempfile.TemporaryDirectory() as tmp:
            p_trans = os.path.join(tmp, "drawing_ñ.png")
            p_comp = os.path.join(tmp, "snapshot_ñ.png")
            ac.export_png(p_trans, background_bgr=None)
            ac.export_png(p_comp, background_bgr=bg)
            self.assertTrue(os.path.exists(p_trans) and os.path.getsize(p_trans) > 100)
            self.assertTrue(os.path.exists(p_comp) and os.path.getsize(p_comp) > 100)


class TestCameraWorkerPipelineIntegration(unittest.TestCase):
    def test_feature_gating_and_mode_switch_safety(self) -> None:
        ctrl = FeatureController(FeatureMode.FACE_DETECTION)
        mock_hands = MagicMock()
        mock_hands.is_available = True
        mock_hands.process_frame.return_value = []
        mock_hands.draw_landmarks.side_effect = lambda f, h: f

        mock_faces = MagicMock()
        mock_faces.is_available = True
        mock_faces.find_faces.return_value = []

        vm = VirtualMouse(backend=NullMouseBackend())
        vm.set_dry_run(False)
        vm.request_arm(countdown_seconds=0.0)

        worker = CameraWorker(
            feature_controller=ctrl,
            hand_tracker=mock_hands,
            face_detector_factory=lambda: mock_faces,
            virtual_mouse=vm,
        )
        worker._stream_start_ns = 1
        frame = np.zeros((240, 320, 3), dtype=np.uint8)

        # Face mode: calls face detector, skips hand tracker
        worker._process_frame(frame)
        mock_faces.find_faces.assert_called_once()
        mock_hands.process_frame.assert_not_called()

        # Switch to Hand Tracking: calls hand tracker, skips face detector
        ctrl.set_mode(FeatureMode.HAND_TRACKING)
        worker._process_frame(frame)
        mock_hands.process_frame.assert_called_once()
        mock_faces.find_faces.assert_called_once()

        # Switch to Virtual Mouse, arm, then switch out -> auto-disarm
        ctrl.set_mode(FeatureMode.VIRTUAL_MOUSE)
        worker._process_frame(frame)
        vm.request_arm(countdown_seconds=0.0)
        self.assertEqual(vm.state, MouseModeState.ARMED)
        ctrl.set_mode(FeatureMode.AIR_CANVAS)
        worker._process_frame(frame)
        self.assertEqual(vm.state, MouseModeState.DISARMED)

        worker._cleanup(None)
        mock_hands.close.assert_called_once()
        mock_faces.close.assert_called_once()


class TestOffscreenMainWindowUI(unittest.TestCase):
    def setUp(self) -> None:
        self.app = _get_app()
        self.win = MainWindow(mouse_backend=NullMouseBackend(), enable_global_hotkey=False)

    def tearDown(self) -> None:
        self.win.close()

    def test_all_feature_cards_switch_mode_and_toolbar(self) -> None:
        self.assertEqual(len(self.win.guide.cards), len(FEATURES))
        for card in self.win.guide.cards:
            self.assertFalse(card.feature.coming_soon)

        # Switch to Air Canvas -> toolbar index 1
        self.win._handle_feature_selected(next(f for f in FEATURES if f.id == "virtual_drawing"))
        self.assertEqual(self.win.preview.control_stack.currentIndex(), 1)

        # Switch to Virtual Mouse -> toolbar index 2, stays DISARMED
        self.win._handle_feature_selected(next(f for f in FEATURES if f.id == "virtual_mouse"))
        self.assertEqual(self.win.preview.control_stack.currentIndex(), 2)
        self.assertEqual(self.win.camera_manager.virtual_mouse.state, MouseModeState.DISARMED)

        # Dry-run arm + Escape emergency stop
        self.win.preview.mouse_enable_btn.click()
        self.assertEqual(self.win.camera_manager.virtual_mouse.state, MouseModeState.PREVIEW)
        self.win._handle_escape_key()
        self.assertEqual(self.win.camera_manager.virtual_mouse.state, MouseModeState.DISARMED)

        # Switch to Flower Magic -> toolbar index 3
        self.win._handle_feature_selected(next(f for f in FEATURES if f.id == "flower_magic"))
        self.assertEqual(self.win.preview.control_stack.currentIndex(), 3)

        # Switch to Face Detection -> telemetry switches to FACES/CROWN
        self.win._handle_feature_selected(next(f for f in FEATURES if f.id == "face_detection"))
        self.assertEqual(self.win.preview.count_label.text(), "FACES")
        self.assertEqual(self.win.preview.gesture_label.text(), "CROWN")

    def test_swatch_stylesheet_does_not_grow_and_clears_previous(self) -> None:
        btns = self.win.preview._canvas_btns
        self.assertGreaterEqual(len(btns), 7)

        for i in range(20):
            self.win.preview._on_canvas_color_clicked(i % len(btns))

        # Only last clicked index (19 % 7 = 5) should have active border
        active_idx = 19 % len(btns)
        self.assertIn("3px solid", btns[active_idx].styleSheet())
        for i, btn in enumerate(btns):
            if i != active_idx:
                self.assertNotIn("3px solid", btn.styleSheet())
            self.assertLess(len(btn.styleSheet()), 400)
            self.assertNotIn("/*active", btn.styleSheet())

        # Eraser highlight distinct
        self.win.preview._on_canvas_color_clicked(ERASER_INDEX)
        self.assertIn("3px solid", btns[ERASER_INDEX].styleSheet())

    def test_keyboard_card_activation_and_resizing(self) -> None:
        card = self.win.guide.cards[2]  # Flower Fingers
        evt = QKeyEvent(QKeyEvent.Type.KeyPress, Qt.Key.Key_Return, Qt.KeyboardModifier.NoModifier)
        card.keyPressEvent(evt)
        self.assertEqual(
            self.win.camera_manager.feature_controller.get_mode(),
            FeatureMode.FLOWER_FINGERS,
        )

        # Verify usable layout across required laptop resolutions
        self.win.show()
        self.app.processEvents()
        for w, h in ((1024, 768), (1280, 720), (1366, 768), (1920, 1080)):
            self.win.resize(w, h)
            self.app.processEvents()
            self.assertGreaterEqual(self.win.preview.width(), 500)
            self.assertGreaterEqual(self.win.guide.width(), 280)


if __name__ == "__main__":
    unittest.main()
