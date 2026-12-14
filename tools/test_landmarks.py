import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import landmarks  # noqa: E402

NAVE = [(0, 0), (30, 0), (30, 12), (0, 12)]


class Tower(unittest.TestCase):
    def test_peak_over_the_roof_is_a_tower(self):
        # a 12 m nave with a 5 x 5 m tower to 40 m at its west end
        ndsm = lambda x, z: 40.0 if 1 < x < 6 and 4 < z < 9 else 12.0
        x, z, side, body, top = landmarks.tower(NAVE, ndsm)
        self.assertAlmostEqual(x, 3.5, delta=0.6); self.assertAlmostEqual(z, 6.5, delta=0.6)
        self.assertAlmostEqual(side, 5, delta=1)
        self.assertEqual(top, 40.0); self.assertEqual(body, 26.0)

    def test_plain_roof_has_none(self):
        self.assertIsNone(landmarks.tower(NAVE, lambda x, z: 12.0 + x * 0.05))

    def test_inside(self):
        self.assertTrue(landmarks.inside(NAVE, 15, 6)); self.assertFalse(landmarks.inside(NAVE, 31, 6))


if __name__ == '__main__':
    unittest.main()
