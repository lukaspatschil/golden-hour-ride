"""Offline checks for landuse.py:  python3 -m unittest discover tools"""
import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import landuse as lu  # noqa: E402

T = {'x0': 0.0, 'z0': 0.0, 'cell': 10.0, 'nx': 10, 'nz': 10}
local = lambda lat, lon: (lon, lat)          # the tests' "lat, lon" are z, x in metres


def way(tags, x0, z0, x1, z1):
    return {'type': 'way', 'tags': tags, 'geometry': [{'lat': z, 'lon': x} for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1), (x0, z0))]}


class Landuse(unittest.TestCase):
    def test_a_meadow_in_a_village_is_the_meadow(self):
        b = lu.build([way({'landuse': 'meadow'}, 25, 25, 55, 55), way({'landuse': 'residential'}, 5, 5, 85, 85)], [], T, local)
        at = lambda x, z: b[z * 10 + x]
        self.assertEqual((at(4, 4) & 7, at(1, 1) & 7, at(9, 9) & 7), (lu.LANDUSE[1][1], 5, 0))

    def test_leaf_type_bits_and_field_tones(self):
        woods = [way({'landuse': 'forest', 'leaf_type': 'needleleaved'}, 5, 5, 35, 35), way({'natural': 'wood', 'leaf_type': 'broadleaved'}, 55, 55, 85, 85),
                 way({'natural': 'wood', 'leaf_type': 'mixed'}, 5, 55, 35, 85)]
        b = lu.build([way({'landuse': 'farmland'}, 45, 5, 85, 35)], woods, T, local, colour=lambda x, z: (120, 118, 90))
        self.assertEqual((b[22] & 24, b[77] & 24, b[27] & 24), (lu.NEEDLE, lu.BROAD, 0))
        self.assertEqual((b[26] & 7, b[26] >> 5), (2, 2))          # a field, its ground bare earth (green - red -2)

    def test_tones(self):
        self.assertEqual([lu.tone(c) for c in ((90, 120, 60), (140, 145, 100), (150, 130, 100))], [0, 1, 2])


if __name__ == '__main__':
    unittest.main()
