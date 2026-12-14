import os, sys, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sightlines as sl  # noqa: E402


class Sight(unittest.TestCase):
    def test_a_ridge_between_blocks_the_line(self):
        ridge = lambda x, z: 150.0 if 400 < x < 420 else 100.0
        self.assertTrue(sl.blocked(ridge, (0, 0, 101.5), (1000, 0, 130), 10))
        self.assertFalse(sl.blocked(ridge, (0, 0, 101.5), (1000, 0, 300), 10))     # a top high enough clears it
        self.assertFalse(sl.blocked(lambda x, z: 135.0 if x > 995 else 100.0, (0, 0, 101.5), (1000, 0, 130), 10))      # the landmark's own pixels don't count

    def test_runs_merge_neighbouring_viewpoints(self):
        self.assertEqual(sl.runs([1.0, 1.05, 1.1, 2.0], 50), [[1.0, 1.1], [2.0, 2.0]])

    def test_keeps_castles_and_lookout_towers_not_masts(self):
        self.assertTrue(sl.keep({'historic': 'castle'})); self.assertTrue(sl.keep({'man_made': 'tower', 'tower:type': 'observation'}))
        self.assertFalse(sl.keep({'man_made': 'tower', 'tower:type': 'communication'})); self.assertFalse(sl.keep({'building': 'yes'}))


if __name__ == '__main__':
    unittest.main()
