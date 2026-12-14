import os
from pathlib import Path
import tempfile
import unittest

import numpy as np
from PIL import Image

from main import get_page_background_mask


class BackgroundMaskTests(unittest.TestCase):
    def make_mask(self, pixels):
        with tempfile.TemporaryDirectory() as directory:
            previous_directory = Path.cwd()
            try:
                os.chdir(directory)
                Path("output/background-mask").mkdir(parents=True)
                Image.fromarray(pixels).save("input.png")
                get_page_background_mask("input.png", "mask.png")
                with Image.open("output/background-mask/mask.png") as mask:
                    return np.array(mask)
            finally:
                os.chdir(previous_directory)

    def test_frequent_color_has_squared_weight(self):
        pixels = np.full((50, 10, 3), 255, dtype=np.uint8)
        pixels[:, 0] = 0
        mask = self.make_mask(pixels)
        np.testing.assert_array_equal(mask, np.full((2, 1, 3), 251))

    def test_similar_colors_share_weight_and_keep_actual_mean(self):
        pixels = np.array([[
            [240, 244, 248], [244, 248, 252], [248, 252, 240],
            [0, 0, 0], [0, 0, 0],
        ]], dtype=np.uint8)
        # The three nearby colors form one group: mean * 3**2 / (3**2 + 2**2).
        mask = self.make_mask(pixels)
        np.testing.assert_array_equal(mask, [[[168, 171, 170]]])

    def test_partial_strips_use_their_own_colors(self):
        pixels = np.empty((43, 5, 3), dtype=np.uint8)
        pixels[:40] = [19, 37, 53]
        pixels[40:] = [201, 219, 237]
        mask = self.make_mask(pixels)
        np.testing.assert_array_equal(mask, [[[19, 37, 53]], [[201, 219, 237]]])


if __name__ == "__main__":
    unittest.main()
