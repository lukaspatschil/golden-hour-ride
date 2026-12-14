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


if __name__ == '__main__':
    unittest.main()
