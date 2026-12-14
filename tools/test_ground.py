import io, os, sys, unittest
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import ground as gr


class Masks(unittest.TestCase):
    def test_shadow_and_pavement_are_masked_fields_are_not(self):
        cells = np.array([[[90, 105, 80], [150, 135, 100], [120, 95, 70],        # green field, straw, bare earth: kept
                           [30, 32, 30], [50, 58, 62], [130, 130, 128]]], np.float32)   # deep shade, blue-cast shade, concrete
        self.assertEqual(gr.masks(cells).tolist(), [[False, False, False, True, True, True]])


class Fill(unittest.TestCase):
    def test_masked_cells_take_their_neighbours(self):
        rgb = np.zeros((3, 5, 3), np.float32); rgb[:, :2] = (100, 120, 60); rgb[:, 3:] = (140, 120, 80)
        bad = np.zeros((3, 5), bool); bad[:, 2] = True; rgb[:, 2] = (0, 0, 255)       # a blue shadow column between two fields
        out = gr.fill(rgb, bad)
        self.assertTrue(np.allclose(out[1, 2], (120, 120, 70)))
        self.assertTrue(np.array_equal(out[:, :2], rgb[:, :2]))

    def test_a_cell_with_no_good_neighbour_waits_for_the_ring_inside(self):
        rgb = np.full((1, 4, 3), 200, np.float32); rgb[0, 0] = (10, 20, 30)
        bad = np.array([[False, True, True, True]])
        self.assertTrue(np.allclose(gr.fill(rgb, bad)[0, 3], (10, 20, 30)))      # not from the far edge: the grid doesn't wrap


class Weight(unittest.TestCase):
    def test_full_to_250_m_none_from_300(self):
        self.assertEqual(gr.weight(np.array([0, 250, 275, 300, 900.])).tolist(), [1, 1, 0.5, 0, 0])


class Balance(unittest.TestCase):
    def test_the_median_ground_turns_grey_and_straw_tints_the_meadow_yellow_not_pink(self):
        meadow, straw, shade = [80, 100, 81], [150, 140, 110], [58, 66, 62]      # haze lifts every channel, blue most
        rgb = np.array([[meadow] * 6 + [straw] + [shade] * 2], np.float32)
        out = gr.balance(rgb, np.ones((1, 9), bool))
        m = out[0, 0]; self.assertLess(np.ptp(m) / m.mean(), 1e-5)
        s = out[0, 6] / out[0, 6].mean() * np.array([0.3, 0.45, 0.1])      # as the game tints its meadow by the departure from grey
        self.assertTrue(s[0] > s[1] > s[2], s)      # red over green over blue: yellow-brown, not pink
        self.assertLessEqual(np.percentile(out, 50), 255)


class Encode(unittest.TestCase):
    def test_rgba_png_with_a_small_palette_and_eight_alpha_steps(self):
        rng = np.random.default_rng(1)
        rgb = rng.uniform(0, 255, (40, 60, 3)).astype(np.float32); alpha = np.linspace(0, 1, 60)[None, :].repeat(40, 0)
        img = np.asarray(Image.open(io.BytesIO(gr.encode(rgb, alpha))))
        self.assertEqual(img.shape, (40, 60, 4))
        self.assertLessEqual(len({tuple(p) for p in img[..., :3].reshape(-1, 3)}), gr.COLOURS)
        self.assertEqual(sorted(set(img[..., 3].ravel().tolist())), [int(k / 7 * 255) for k in range(8)])


if __name__ == '__main__':
    unittest.main()
