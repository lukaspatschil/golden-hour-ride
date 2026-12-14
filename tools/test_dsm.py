"""Offline checks for dsm.py's roof reading:  python3 -m unittest discover tools"""
import json, math, os, random, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dsm  # noqa: E402

W, D, G = 12.0, 10.0, 100.0                      # a 12 x 10 m house on ground at 100 m
ground = lambda u, v: G


def house(top):
    """The surface: top(u, v) over the outline, the ground round it."""
    return lambda u, v: top(u, v) if abs(u) <= W / 2 and abs(v) <= D / 2 else G


def read(top, w=W, d=D):
    return dsm.roof(w, d, house(top), ground, random.Random(0), shift=0)


class Roofs(unittest.TestCase):
    def test_gable_gives_eaves_and_ridge(self):
        k, e, r, f, _ = read(lambda u, v: 106 + (D / 2 - abs(v)) * math.tan(math.radians(35)))
        self.assertEqual(k, dsm.PITCHED)
        self.assertAlmostEqual(e, 106, delta=0.3)
        self.assertAlmostEqual(r, 106 + 5 * math.tan(math.radians(35)), delta=0.3)
        self.assertEqual(f, G)

    def test_steep_roof_eaves_held_to_55_degrees(self):
        k, e, r, _, _ = read(lambda u, v: 104 + (D / 2 - abs(v)) * math.tan(math.radians(58)))
        self.assertEqual(k, dsm.PITCHED)
        self.assertGreaterEqual(e, r - D / 2 * math.tan(dsm.PITCH_MAX) - 1e-6)

    def test_level_roof_is_flat(self):
        k, e, r, _, _ = read(lambda u, v: 109.0)
        self.assertEqual((k, e, r), (dsm.FLAT, 109.0, 109.0))

    def test_uneven_roof_without_an_eaves_edge_keeps_the_guess(self):
        k, *_ , why = read(lambda u, v: 107 + (3 if (math.floor(u) + math.floor(v)) % 2 else 0))
        self.assertEqual((k, why), (dsm.NONE, 'unclear'))

    def test_bare_ground_is_built_after_the_flight(self):
        self.assertEqual(read(lambda u, v: G)[::4], (dsm.NONE, 'low'))

    def test_shed_is_too_small(self):
        self.assertEqual(read(lambda u, v: 103.0, 3, 4)[::4], (dsm.NONE, 'small'))


class Overhang(unittest.TestCase):
    def test_eaves_overhang_outside_the_walls_reads_the_same(self):
        # the roof runs on 0.6 m past the walls: the DSM's outline is wider than OSM's, the eaves still at 106
        surf = lambda u, v: (106 + (D / 2 + 0.6 - abs(v)) * math.tan(math.radians(35))) if abs(u) <= W / 2 + 0.6 and abs(v) <= D / 2 + 0.6 else G
        k, e, _, _, _ = dsm.roof(W, D, surf, ground, random.Random(0), shift=0)
        self.assertEqual(k, dsm.PITCHED)
        self.assertAlmostEqual(e, 106 + 0.6 * math.tan(math.radians(35)), delta=0.3)      # the line through the walls


try:
    import numpy as np
except ImportError:
    np = None


@unittest.skipUnless(np, 'needs numpy (python3.11)')
class Trees(unittest.TestCase):
    def cone(self, H, y, x, h, r):
        yy, xx = np.mgrid[:512, :512]
        H[:] = np.maximum(H, np.where(np.hypot(yy - y, xx - x) <= r, h - np.hypot(yy - y, xx - x) * h / (2 * r), 0))

    def test_a_crown_is_one_top_with_its_radius(self):
        H = np.zeros((512, 512), np.float32); self.cone(H, 100, 200, 15, 5)
        (h, E, N, r), = dsm.block_tops(H, 1000.0, 5000.0, lambda E, N: False)
        self.assertEqual((h, E, N), (15, 1200, 4900))
        self.assertAlmostEqual(r, 4.5, delta=1)

    def test_posts_and_masked_tops_are_dropped(self):
        H = np.zeros((512, 512), np.float32); H[50, 50] = 12; H[50:52, 300:302] = 9      # a lamp post, a pylon's top
        self.cone(H, 400, 400, 12, 4)
        self.assertEqual(len(dsm.block_tops(H, 0.0, 0.0, lambda E, N: False)), 1)
        self.assertEqual(dsm.block_tops(H, 0.0, 0.0, lambda E, N: True), [])


class Thinning(unittest.TestCase):
    def test_spacing_keeps_the_taller_and_caps_height(self):
        out = dsm.spaced([(12, 0.0, 0.0, 3), (31, 3.0, 0.0, 4), (9, 10.0, 0.0, 2)])
        self.assertEqual(out, [(3.0, 0.0, 28.0, 4), (10.0, 0.0, 9, 2)])

    def test_the_cap_counts_second_crowns(self):
        self.assertEqual(dsm.crowns([10, 18, 18.2, 25]), 6)
        self.assertEqual(dsm.CAP, 22051)


class Save(unittest.TestCase):
    def test_nothing_is_written_over_the_limit(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            open(os.path.join(d, 'heights.bin'), 'wb').write(b'x' * 100)
            path, course = os.path.join(d, 'course.json'), {'credit': 'Route.', 'dsm': {'trees': 'trees.bin'}}
            dsm.save(path, course, {'trees.bin': b'y' * 10})
            self.assertTrue(json.load(open(path))['credit'].endswith(dsm.CREDIT))
            with self.assertRaises(SystemExit): dsm.save(path, course, {'trees.bin': b'z' * dsm.bc.LIMIT})
            self.assertEqual(open(os.path.join(d, 'trees.bin'), 'rb').read(), b'y' * 10)


class Hash(unittest.TestCase):
    def test_spot_hash_matches_the_game(self):
        # spotRandom in src/course/placement.ts, run in node
        self.assertAlmostEqual(dsm.spot_hash(3, 4), 0.03433192502734528, places=7)
        self.assertAlmostEqual(dsm.spot_hash(-17.5, 902.25), 0.022131064491986763, places=7)


if __name__ == '__main__':
    unittest.main()
