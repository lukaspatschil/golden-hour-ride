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


class Arches(unittest.TestCase):
    # a valley from 15 to 175 m (deck 100: crown 96, springing 87.5); the rock walls stand from 14 and 176
    ground = staticmethod(lambda t: 70.0 if 15 <= t <= 175 else 100.0)

    def test_seven_arches_between_the_rock_walls(self):
        pier, c = landmarks.arches(self.ground, 190, 100.0, 7, 17.0, 4.0)
        self.assertEqual(len(c), 7); self.assertAlmostEqual(pier, (162 - 7 * 17) / 6)
        self.assertAlmostEqual(c[0] - 8.5, 14); self.assertAlmostEqual(c[-1] + 8.5, 176)

    def test_the_road_runs_through_the_middle_of_an_arch(self):
        _, c = landmarks.arches(self.ground, 190, 100.0, 7, 17.0, 4.0, road=95)
        self.assertAlmostEqual(min(abs(x - 95) for x in c), 0)
        with self.assertRaises(SystemExit): landmarks.arches(self.ground, 190, 100.0, 7, 17.0, 4.0, road=95 + 13)     # nowhere near an arch: refuse


if __name__ == '__main__':
    unittest.main()
