import io, os, sys, unittest
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import ground as gr


class Masks(unittest.TestCase):
    def test_shadow_and_pavement_are_masked_fields_are_not(self):
        cells = np.array([[[90, 105, 80], [150, 135, 100], [120, 95, 70],        # green field, straw, bare earth: kept
                           [30, 32, 30], [50, 58, 62], [130, 130, 128], [55, 52, 43]]], np.float32)   # deep shade, blue-cast shade, concrete, warm shade under 55
        self.assertEqual(gr.masks(cells).tolist(), [[False, False, False, True, True, True, True]])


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


class Classes(unittest.TestCase):
    def test_green_straw_and_earth_by_green_minus_red_as_phase_2_reads_a_field(self):
        cells = np.array([[[90, 105, 80], [130, 134, 100], [120, 95, 70]]], np.float32)
        self.assertEqual(gr.classes(cells).tolist(), [[0, 1, 2]])


class Encode(unittest.TestCase):
    def test_red_on_straw_green_on_earth_and_eight_alpha_steps(self):
        cls = np.array([[0, 1, 2] * 20] * 40); alpha = np.linspace(0, 1, 60)[None, :].repeat(40, 0)
        img = np.asarray(Image.open(io.BytesIO(gr.encode(cls, alpha))))
        self.assertEqual(img.shape, (40, 60, 4))
        self.assertEqual(img[0, :3, :3].tolist(), [[0, 0, 0], [255, 0, 0], [0, 255, 0]])
        self.assertEqual(sorted(set(img[..., 3].ravel().tolist())), [int(k / 7 * 255) for k in range(8)])


if __name__ == '__main__':
    unittest.main()
