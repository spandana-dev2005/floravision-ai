"""FloraVision AI - Face Detection, Model Validation & Floral Crown Tests."""

import os
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock

import cv2
import numpy as np

from src.effects.flower_effects import FlowerEffects
from src.tracking.face_detector import (
    FaceBox,
    FaceDetector,
    _FaceTrackAssigner,
    is_valid_tflite_file,
)
from src.tracking.hand_tracker import HandTracker


class TestFaceBoxAndTracking(unittest.TestCase):
    def test_crown_anchor_and_width(self) -> None:
        face = FaceBox(
            x_min=0.25, y_min=0.30, x_max=0.55, y_max=0.70,
            x_min_px=320, y_min_px=216, x_max_px=704, y_max_px=504,
        )
        cx, cy = face.crown_anchor_px(1280, 720)
        self.assertEqual(cx, 512)
        self.assertEqual(cy, 216 - int(288 * 0.25))
        self.assertEqual(face.face_width_px(), 384)

    def test_head_tilt_clamped(self) -> None:
        flat = FaceBox(keypoints=[(0.40, 0.40), (0.60, 0.40)])
        self.assertAlmostEqual(flat.head_tilt_degrees, 0.0, places=2)

        tilted = FaceBox(keypoints=[(0.40, 0.40), (0.60, 0.45)])
        self.assertGreater(tilted.head_tilt_degrees, 5.0)

        extreme = FaceBox(keypoints=[(0.40, 0.10), (0.45, 0.90)])
        self.assertEqual(extreme.head_tilt_degrees, 35.0)

    def test_face_track_assigner_swapped_order(self) -> None:
        assigner = _FaceTrackAssigner()
        f1 = FaceBox(x_min=0.1, y_min=0.2, x_max=0.3, y_max=0.5)
        f2 = FaceBox(x_min=0.6, y_min=0.2, x_max=0.8, y_max=0.5)
        assigner.assign([f1, f2])
        id1, id2 = f1.track_id, f2.track_id

        f2_b = FaceBox(x_min=0.61, y_min=0.21, x_max=0.81, y_max=0.51)
        f1_b = FaceBox(x_min=0.11, y_min=0.20, x_max=0.31, y_max=0.50)
        assigner.assign([f2_b, f1_b])
        self.assertEqual(f1_b.track_id, id1)
        self.assertEqual(f2_b.track_id, id2)


class TestFaceDetectorLifecycle(unittest.TestCase):
    def test_invalid_tflite_file_rejected(self) -> None:
        with tempfile.NamedTemporaryFile(delete=False) as tf:
            tf.write(b"not a tflite model")
            bad_path = tf.name
        try:
            self.assertFalse(is_valid_tflite_file(bad_path))
        finally:
            os.remove(bad_path)

    def test_missing_model_offline_graceful(self) -> None:
        det = FaceDetector(allow_download=False, model_path="nonexistent_model_xyz.tflite")
        self.assertFalse(det.is_available)
        self.assertIsNotNone(det.error_message)
        frame = np.zeros((240, 320, 3), dtype=np.uint8)
        self.assertEqual(det.find_faces(frame, 10), [])
        det.close()

    def test_mocked_inference_and_cleanup(self) -> None:
        det = FaceDetector(allow_download=False, model_path="nonexistent_model_xyz.tflite")
        fake_det = SimpleNamespace(
            categories=[SimpleNamespace(score=0.92)],
            bounding_box=SimpleNamespace(origin_x=100, origin_y=80, width=120, height=140),
            keypoints=[SimpleNamespace(x=0.45, y=0.40), SimpleNamespace(x=0.55, y=0.42)],
        )
        mock_backend = MagicMock()
        mock_backend.detect_for_video.return_value = SimpleNamespace(detections=[fake_det])
        det.detector = mock_backend
        det.backend = "tasks"

        rgb = np.zeros((320, 480, 3), dtype=np.uint8)
        faces = det.find_faces(rgb, timestamp_ms=33)
        self.assertEqual(len(faces), 1)
        self.assertEqual(faces[0].x_min_px, 100)
        self.assertEqual(faces[0].y_max_px, 220)
        self.assertEqual(len(faces[0].keypoints), 2)
        self.assertGreater(faces[0].track_id, 0)

        # Invalid frame handled safely
        self.assertEqual(det.find_faces(None), [])

        det.close()
        mock_backend.close.assert_called_once()
        self.assertFalse(det.is_available)

    def test_real_local_models_initialize_and_infer_blank(self) -> None:
        """Smoke-test real local MediaPipe HandTracker & FaceDetector assets."""
        rgb = np.zeros((360, 640, 3), dtype=np.uint8)

        ht = HandTracker()
        self.assertTrue(ht.is_available, f"HandTracker failed: {ht.error_message}")
        self.assertEqual(ht.process_frame(rgb, 33), [])
        ht.close()

        fd = FaceDetector(allow_download=False)
        self.assertTrue(fd.is_available, f"FaceDetector failed: {fd.error_message}")
        self.assertEqual(fd.find_faces(rgb, 33), [])
        fd.close()


class TestFloralCrownRendering(unittest.TestCase):
    def test_crown_renders_single_and_multiple_faces(self) -> None:
        fx = FlowerEffects()
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        f1 = FaceBox(0.15, 0.30, 0.40, 0.65, 0.9, 96, 144, 256, 312, [(0.22, 0.44), (0.33, 0.45)], track_id=1)
        f2 = FaceBox(0.60, 0.28, 0.85, 0.63, 0.9, 384, 134, 544, 302, [(0.68, 0.43), (0.78, 0.41)], track_id=2)

        out = fx.apply_floral_crown(frame, [f1, f2])
        self.assertEqual(out.shape, (480, 640, 3))
        self.assertTrue(np.any(out > 0))
        self.assertIn(1, fx._crown_smooth)
        self.assertIn(2, fx._crown_smooth)

        # Losing faces clears smoothing state
        fx.apply_floral_crown(np.zeros((480, 640, 3), dtype=np.uint8), [])
        self.assertEqual(len(fx._crown_smooth), 0)

    def test_crown_handles_edges_and_tiny_frames(self) -> None:
        fx = FlowerEffects()
        edge_face = FaceBox(0.0, 0.0, 0.15, 0.25, 0.9, 0, 0, 96, 120, track_id=3)
        out = fx.apply_floral_crown(np.zeros((480, 640, 3), dtype=np.uint8), [edge_face])
        self.assertEqual(out.shape, (480, 640, 3))

        tiny = np.zeros((32, 32, 3), dtype=np.uint8)
        tiny_face = FaceBox(0.1, 0.1, 0.9, 0.9, 0.9, 3, 3, 29, 29, track_id=4)
        out_tiny = fx.apply_floral_crown(tiny, [tiny_face])
        self.assertEqual(out_tiny.shape, (32, 32, 3))


if __name__ == "__main__":
    unittest.main()
