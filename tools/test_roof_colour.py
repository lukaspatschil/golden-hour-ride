"""Offline checks for roof_colour.py:  python3 -m unittest discover tools"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import roof_colour as rc  # noqa: E402


class Classes(unittest.TestCase):
    def test_classes_from_orthophoto_medians(self):
        # medians seen on Wienerwald roofs: terracotta, weathered tile, dark tile, bluish anthracite, light eternit, white membrane, a tree
        got = [rc.colour_class(c) for c in ((203, 163, 143), (126, 100, 93), (137, 121, 112), (107, 118, 124), (157, 160, 160), (250, 252, 251), (91, 127, 115))]
        self.assertEqual(got, [rc.RED, rc.BROWN, rc.BROWN, rc.ANTHRACITE, rc.GREY, rc.GREY, 0])

    def test_sunlit_half(self):
        self.assertEqual(rc.sunlit_median([(10, 10, 10), (20, 20, 20), (200, 100, 90), (210, 110, 100)]), [210, 110, 100])

    def test_tiles_beside_a_pale_annex(self):
        pale, tile, dark = (200, 202, 204), (126, 100, 93), (40, 40, 42)
        self.assertEqual(rc.roof_class([pale] * 5 + [tile] * 4 + [dark] * 3), rc.BROWN)      # the median reads the annex
        self.assertEqual(rc.roof_class([pale] * 9 + [tile] * 2 + [dark] * 3), rc.GREY)       # a few tile pixels don't
        self.assertEqual(rc.roof_class([(203, 163, 143)] * 4), rc.RED)


if __name__ == '__main__':
    unittest.main()
