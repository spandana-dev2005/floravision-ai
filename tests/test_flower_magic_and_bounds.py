"""FloraVision AI - Flower Boundary Clipping & Petal Particle Engine Tests."""

import random
import unittest
from dataclasses import dataclass
from typing import List

import numpy as np

from src.effects.flower_effects import FlowerEffects


@dataclass
class _Pt:
    x: float
    y: float
    z: float = 0.0
    x_px: int = 0
    y_px: int = 0


@dataclass
class _Hand:
    handedness: str
    landmarks: List[_Pt]
    track_id: int = 1


def _hand_at_pixel(px: int, py: int, w: int, h: int, track_id: int = 1) -> _Hand:
    pts = [_Pt(px / w, py / h, x_px=px, y_px=py) for _ in range(21)]
    return _Hand(handedness="Right", landmarks=pts, track_id=track_id)


class TestFlowerBoundaryClipping(unittest.TestCase):
    def test_all_edges_and_corners_safe(self) -> None:
        fx = FlowerEffects()
        w, h = 640, 480
        coords = [
            (0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1),
            (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2),
        ]
        for px, py in coords:
            frame = np.zeros((h, w, 3), dtype=np.uint8)
            hand = _hand_at_pixel(px, py, w, h)
            out = fx.apply_fingertip_blossoms(frame, [hand], None)
            self.assertEqual(out.shape, (h, w, 3))
            self.assertTrue(np.any(out > 0), f"No flower pixels rendered at edge ({px}, {py})")

    def test_bottom_edge_clamping_keeps_stem_inside(self) -> None:
        fx = FlowerEffects()
        w, h = 320, 240
        frame = np.zeros((h, w, 3), dtype=np.uint8)
        hand = _hand_at_pixel(160, h - 1, w, h)
        out = fx.apply_fingertip_blossoms(frame, [hand], None)
        # Ensure flower renders cleanly with non-zero pixels above bottom margin
        self.assertTrue(np.any(out[h - 60:h - 5, 100:220] > 0))

    def test_tiny_frame_no_crash(self) -> None:
        fx = FlowerEffects()
        for h, w in ((16, 16), (30, 40), (48, 24)):
            frame = np.zeros((h, w, 3), dtype=np.uint8)
            hand = _hand_at_pixel(w // 2, h // 2, w, h)
            out = fx.apply_fingertip_blossoms(frame, [hand], None)
            self.assertEqual(out.shape, (h, w, 3))


class TestFlowerMagicParticles(unittest.TestCase):
    def test_spawn_and_max_cap_enforced(self) -> None:
        fx = FlowerEffects(max_particles=25, rng=random.Random(42))
        spawned = fx.spawn_petal_burst(320, 240, count=100, intensity=1.5)
        self.assertEqual(spawned, 25)
        self.assertEqual(fx.particle_count, 25)

    def test_particles_move_and_expire_with_dt(self) -> None:
        fx = FlowerEffects(max_particles=50, rng=random.Random(7))
        fx.spawn_petal_burst(320, 240, count=10)
        initial_positions = [(p.x, p.y) for p in fx.particles]

        fx.update_particles(0.05, 640, 480)
        moved_positions = [(p.x, p.y) for p in fx.particles]
        self.assertNotEqual(initial_positions, moved_positions)

        # Advance past max lifetime (3.2s) in clamped steps
        for _ in range(50):
            fx.update_particles(0.1, 640, 480)
        self.assertEqual(fx.particle_count, 0)

    def test_open_palm_triggers_and_closed_palm_stops_spawning(self) -> None:
        fx = FlowerEffects(max_particles=60, rng=random.Random(123))
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        hand = _hand_at_pixel(320, 240, 640, 480, track_id=1)

        open_fr = type("FR", (), {"hands": [type("H", (), {
            "handedness": "Right",
            "track_id": 1,
            "finger_states": {n: True for n in ("Thumb", "Index", "Middle", "Ring", "Pinky")},
        })()]})()

        out = fx.apply_petal_particles(frame, detected_hands=[hand], finger_result=open_fr, dt=0.033)
        self.assertGreater(fx.particle_count, 0)
        self.assertTrue(np.any(out > 0))
        count_after_open = fx.particle_count

        closed_fr = type("FR", (), {"hands": [type("H", (), {
            "handedness": "Right",
            "track_id": 1,
            "finger_states": {n: False for n in ("Thumb", "Index", "Middle", "Ring", "Pinky")},
        })()]})()
        fx.apply_petal_particles(frame.copy(), detected_hands=[hand], finger_result=closed_fr, dt=0.033)
        self.assertLessEqual(fx.particle_count, count_after_open)

    def test_direct_palm_position_and_clear(self) -> None:
        fx = FlowerEffects(max_particles=50, rng=random.Random(99))
        frame = np.zeros((480, 640, 3), dtype=np.uint8)
        fx.apply_petal_particles(frame, palm_position=(200, 200), dt=0.033)
        self.assertGreater(fx.particle_count, 0)
        fx.clear_particles()
        self.assertEqual(fx.particle_count, 0)


if __name__ == "__main__":
    unittest.main()
