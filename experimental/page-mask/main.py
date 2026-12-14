from pathlib import Path

import numpy as np
from PIL import Image

CELL_SIZE = 50
CELL_SHIFT = 10
COLOR_BIN_SIZE = 16


def get_page_mask(input_filename, output_filename):
    with Image.open(input_filename) as img:
        img_pixels = np.array(img.convert("RGB"))
    height, width, _ = img_pixels.shape

    row_starts = range(-CELL_SHIFT, height, CELL_SIZE)
    col_starts = range(-CELL_SHIFT, width, CELL_SIZE)

    output_img_pixels = np.zeros((len(row_starts), len(col_starts), 3), dtype=np.uint8)

    for row_ind, row_start in enumerate(row_starts):
        for col_ind, column_start in enumerate(col_starts):
            cell_pixels = img_pixels[
                max(0, row_start) : row_start + CELL_SIZE,
                max(0, column_start) : column_start + CELL_SIZE,
            ]

            avg_color = np.mean(cell_pixels, axis=(0, 1))
            output_img_pixels[row_ind, col_ind] = avg_color.astype(np.uint8)

    output_img = Image.fromarray(output_img_pixels)
    output_dir = Path("output/page-masks")
    output_img.save(output_dir / Path(output_filename).name)


def _get_weighted_color(cell_pixels):
    pixels = cell_pixels.reshape(-1, 3)
    _, groups, counts = np.unique(
        pixels // COLOR_BIN_SIZE,
        axis=0,
        return_inverse=True,
        return_counts=True,
    )
    # Keep each group's actual mean instead of its quantized color.
    group_colors = np.column_stack([
        np.bincount(groups, weights=pixels[:, channel]) / counts
        for channel in range(3)
    ])
    counts_float = counts.astype(np.float64)
    weights = counts_float / counts_float.sum()
    return np.average(group_colors, axis=0, weights=weights)


def get_page_background_mask(input_filename, output_filename):
    with Image.open(input_filename) as img:
        img_pixels = np.array(img.convert("RGB"))
        
        height, width, _ = img_pixels.shape

        row_starts = range(-CELL_SHIFT, height, CELL_SIZE)
        col_starts = range(-CELL_SHIFT, width, CELL_SIZE)
        side_width = 15

        # Keep fractional colors until all smoothing passes are complete.
        output_img_pixels = np.zeros((len(row_starts), 2 * side_width, 3), dtype=np.float64)

        for row_ind, row_start in enumerate(row_starts):
            row_pixels = img_pixels[max(0, row_start) : row_start + CELL_SIZE, :]
            for output_column, column_start in (
                (side_width - 1, col_starts[0]),
                (side_width, col_starts[-1]),
            ):
                cell_pixels = row_pixels[
                    :, max(0, column_start) : column_start + CELL_SIZE
                ]
                output_img_pixels[row_ind, output_column] = _get_weighted_color(cell_pixels)

        # Smooth outward from the two columns nearest the page.
        for distance in range(1, side_width):
            for output_column, previous_column in (
                (side_width - 1 - distance, side_width - distance),
                (side_width + distance, side_width + distance - 1),
            ):
                previous = np.pad(
                    output_img_pixels[:, previous_column],
                    ((1, 1), (0, 0)),
                    mode="edge",
                )
                output_img_pixels[:, output_column] = (
                    0.3 * previous[:-2]
                    + 1 * previous[1:-1]
                    + 0.3 * previous[2:]
                ) / 1.6

        output_img = Image.fromarray(np.clip(output_img_pixels, 0, 255).astype(np.uint8))
        output_dir = Path("output/background-masks")
        output_img.save(output_dir / Path(output_filename).name)


if __name__ == "__main__":
    get_page_mask("resources/image2.jpg", "image2.webp")
    get_page_background_mask("resources/image2.jpg", "image2.webp")
