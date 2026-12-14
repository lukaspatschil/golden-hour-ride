"""Offline checks for sample_sets.py:  python3 -m unittest discover tools"""
import math, os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sample_sets as ss  # noqa: E402

N = 3001                                          # 3 km due +x, a point a metre
ROUTE = dict(s=list(range(N)), x=[float(i) for i in range(N)], z=[0.0] * N)

class SampleSets(unittest.TestCase):
    def test_landuse_off_the_road_and_apart(self):
        pts = ss.draw(ROUTE, [])['landuse']
        self.assertEqual(len(pts), 40)
        for p in pts: self.assertGreater(abs(p['z']), 15)
        for a in pts:
            for b in pts:
                if a is not b: self.assertGreaterEqual(math.hypot(a['x'] - b['x'], a['z'] - b['z']), 50)

    def test_buildings_only_in_a_shots_view(self):
        b = [(1, 550, 0), (2, 560, -30), (6, 520, -40), (3, 700, 0), (4, 505, 0), (5, 450, 0)]     # 6: 40 m aside at 20 m ahead, outside 35 deg
        self.assertEqual({x['osm'] for x in ss.draw(ROUTE, b)['buildings']}, {1, 2})

    def test_one_set_redrawn_leaves_the_others(self):
        a, b = ss.draw(ROUTE, []), ss.draw(ROUTE, [(1, 550, 0)])
        self.assertEqual((a['landuse'], a['tree_windows']), (b['landuse'], b['tree_windows']))

if __name__ == '__main__':
    unittest.main()
