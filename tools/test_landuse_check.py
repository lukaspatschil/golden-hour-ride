import base64, os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import landuse_check as lc  # noqa: E402


class Label(unittest.TestCase):
    def test_vines_over_woods_over_landuse(self):
        bits = lambda on: base64.b64encode(bytes([on])).decode()
        course = lambda v, w: {'terrain': {'x0': 0, 'z0': 0, 'cell': 20, 'nx': 2, 'nz': 2}, 'osm': {'vines': bits(v), 'woods': bits(w)}}
        lu = bytes([2 | 2 << 5, 5, 0, 1])
        self.assertEqual(lc.label(course(1, 1), lu, 0, 0), 'vineyard')
        self.assertEqual(lc.label(course(0, 1), lu, 0, 0), 'wood')
        self.assertEqual(lc.label(course(0, 0), lu, 4, -3), 'farmland (earth)')
        self.assertEqual(lc.label(course(0, 0), lu, 21, 0), 'residential (lawn)')


if __name__ == '__main__':
    unittest.main()
