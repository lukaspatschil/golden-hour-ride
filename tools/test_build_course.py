"""Offline checks for build_course.py:  python3 -m unittest discover tools"""
import json, math, os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_course as bc  # noqa: E402

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')

def circle(n, r=100.0, wobble=0.0):
    return [(r * math.cos(2 * math.pi * k / n) + wobble * (-1) ** k, r * math.sin(2 * math.pi * k / n)) for k in range(n)]

class Route(unittest.TestCase):
    def test_resample_spaces_points_evenly_round_the_loop(self):
        pts, L = bc.resample(circle(37), 2.0)
        gaps = [math.dist(a, b) for a, b in zip(pts, pts[1:] + pts[:1])]
        self.assertAlmostEqual(L / len(pts), 2.0, delta=0.05)
        self.assertLess(max(gaps) - min(gaps), 0.05)

    def test_smoothing_irons_out_wobble_but_keeps_the_shape(self):
        pts = circle(400, wobble=1.0)
        xs, zs = bc.smooth_loop([p[0] for p in pts], 4), bc.smooth_loop([p[1] for p in pts], 4)
        radii = [math.hypot(x, z) for x, z in zip(xs, zs)]
        self.assertLess(max(radii) - min(radii), 0.3)
        self.assertAlmostEqual(sum(radii) / len(radii), 100, delta=0.5)

    def test_close_loop_joins_near_ends_and_refuses_far_ones(self):
        pts = circle(100) + [(100.2, 0.1)]                 # ends 0.2 m apart: the overlap goes
        self.assertEqual(len(bc.close_loop(pts)), 100)
        self.assertEqual(len(bc.close_loop(circle(100)[:-5])), 95)       # a 31 m gap: kept, closed by a straight
        with self.assertRaises(ValueError): bc.close_loop(circle(100)[:60])

    def test_close_loop_trims_a_tail_that_runs_past_the_start(self):
        pts = circle(100) + circle(100)[:10]                 # a tenth of a lap too far
        out = bc.close_loop(pts)
        self.assertEqual(len(out), 100)
        self.assertEqual(out, circle(100))

    def test_bridge_heights_run_straight_between_the_banks(self):
        ys = [10, 10, 10, 2, 0, 2, 20, 20]                  # the ground model has the valley under the bridge
        on = [False, False, False, True, True, True, False, False]
        self.assertEqual([round(v, 6) for v in bc.bridge_fill(ys, on)], [10, 10, 10, 12.5, 15, 17.5, 20, 20])

    def test_a_bridge_over_the_start_wraps_round(self):
        ys, on = [0, 9, 9, 9, 8, 0, 0], [True, False, False, False, False, True, True]
        out = bc.bridge_fill(ys, on)
        self.assertEqual([round(v, 6) for v in out], [8.75, 9, 9, 9, 8, 8.25, 8.5])

    def test_projection_round_trips(self):
        x, n = bc.tm(48.08, 16.25, 48.05, 16.22)
        self.assertAlmostEqual(math.hypot(x, n), 4013, delta=30)
        lat, lon = bc.tm_inverse(x, n, 48.05, 16.22)
        self.assertAlmostEqual(lat, 48.08, places=7); self.assertAlmostEqual(lon, 16.25, places=7)

class Files(unittest.TestCase):
    def test_gpx_has_no_time_stamps(self):
        text = open(os.path.join(ROOT, 'tools/sources/wienerwald.gpx')).read()
        self.assertNotIn('<time', text)
        self.assertGreater(len(bc.read_gpx(text)), 3000)

    def test_built_course_is_format_2_and_under_4_mb(self):
        d = os.path.join(ROOT, 'public/courses/wienerwald')
        c = json.load(open(os.path.join(d, 'course.json')))
        size = os.path.getsize(os.path.join(d, 'heights.bin'))
        bc.check_course(c, size)
        self.assertLessEqual(size + os.path.getsize(os.path.join(d, 'course.json')), bc.LIMIT)
        cfg = json.load(open(os.path.join(ROOT, 'tools/courses/wienerwald.json')))
        self.assertEqual((c['id'], c['version']), ('wienerwald', cfg['version']))

    def test_check_course_catches_a_wrong_heights_file(self):
        c = {'format': 2, 'length': 10, 'features': {}, 'terrain': {'nx': 2, 'nz': 3},
             'route': {'s': [0, 1, 2], 'x': [0, 1, 2], 'y': [0, 0, 0], 'z': [0, 0, 1], 'lat': None, 'lon': None}}
        bc.check_course(c, 12)
        with self.assertRaises(ValueError): bc.check_course(c, 10)

class Footprints(unittest.TestCase):
    def test_wings(self):
        import build_leckhampton_osm as osm
        rect = [(0, 0), (20, 0), (20, 10), (0, 10), (0, 0)]
        self.assertEqual(len(osm.wings(rect)), 1)
        ell = [(0, 0), (60, 0), (60, 12), (12, 12), (12, 48), (0, 48), (0, 0)]     # an L: a 60 m wing and a 36 m wing
        boxes = osm.wings(ell)
        self.assertEqual(len(boxes), 2)       # one box per wing, not a row of little houses
        covered = sum(w * d for _, _, w, d, _ in boxes)
        self.assertAlmostEqual(covered, osm.area(ell), delta=osm.area(ell) * 0.2)    # the courtyard of the L stays open
        for x, z, w, d, _ in boxes: self.assertTrue(-1 <= x <= 61 and -1 <= z <= 49)

if __name__ == '__main__':
    unittest.main()
