from PIL import Image
from pathlib import Path
import numpy as np

N_ROWS = 1000
M_COLUMNS = 200

with Image.open("resources/image1.webp") as img:
    img_pixels = np.array(img.convert("RGB"))
    width, height, _ = img_pixels.shape

    output_img_pixels = np.zeros((N_ROWS, M_COLUMNS, 3), dtype=np.uint8)

    cell_width = width // M_COLUMNS
    cell_height = width // N_ROWS
    for row in range(N_ROWS):
        for column in range(M_COLUMNS):
            cell_pixels = img_pixels[
                row*cell_height:(row+1)*cell_height,
                column*cell_width:(column+1)*cell_width
            ]

            avg_color = np.mean(cell_pixels, axis=(0, 1))
            avg_pixel = avg_color.astype(np.uint8)

            output_img_pixels[row, column] = avg_pixel

    output_img = Image.fromarray(output_img_pixels)
    file_name = Path(img.filename).name
    output_img.save(f"output/{file_name}")


    