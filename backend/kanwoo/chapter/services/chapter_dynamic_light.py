from collections.abc import Callable
from contextlib import closing
from io import BytesIO
from pathlib import Path

import numpy as np
from numpy.typing import NDArray
from PIL import Image

from kanwoo.file_storage import FileStorageMixin
from kanwoo.image import ImageServiceFactory, Img
from kanwoo.logs import log_runtime
from kanwoo.logs import runtime_logger as logger


CELL_SIZE = 50
CELL_SHIFT = 10

BACKGROUND_COLUMNS = 7
BACKGROUND_EDGE_WINDOW_CELLS = 2
BACKGROUND_COLOR_BIN_SIZE = 16

type WeightFunc = Callable[[float], float]


def linear(x: float) -> float:
    return x

def const(value: float) -> WeightFunc:
    return lambda _: value

def relative(count: int, total: int) -> float:
    return count / total


class ChapterDynamicLightService:
    """ 
    Данный сервис позволяет сгенерировать карту изображения, 
    а также фон изображения для внешнего свечения.   
    """

    def __init__(
        self, 
        image_factory: ImageServiceFactory,
        storage: FileStorageMixin,
        previous_layer_weight_func: WeightFunc = const(0.6),
        top_layer_weight_func: WeightFunc = const(1.0),
        bottom_layer_weight_func: WeightFunc = const(0.6),
        cell_color_strategy: str = "mean",
        cell_size: int = CELL_SIZE,
        cell_shift: int = CELL_SHIFT,
        background_columns: int = BACKGROUND_COLUMNS,
        background_edge_window_cells: int = BACKGROUND_EDGE_WINDOW_CELLS,
        background_color_frequency_weight_func: WeightFunc = linear,
        background_color_bin_size: int = BACKGROUND_COLOR_BIN_SIZE,
    ):
        self.image_factory = image_factory
        self.storage = storage
        self.previous_layer_weight_func = previous_layer_weight_func
        self.top_layer_weight_func = top_layer_weight_func
        self.bottom_layer_weight_func = bottom_layer_weight_func
        self.cell_color_strategy = cell_color_strategy
        self.cell_size = cell_size
        self.cell_shift = cell_shift
        self.background_columns = background_columns
        self.background_edge_window_cells = background_edge_window_cells
        self.background_color_frequency_weight_func = background_color_frequency_weight_func
        self.background_color_bin_size = background_color_bin_size

    @log_runtime
    def _generate_page_map(self, page: Img) -> Img:
        with BytesIO(page.bytes) as stream, closing(Image.open(stream)) as image:
            with closing(image.convert("RGB")) as rgb_image:
                image_pixels = np.array(rgb_image)

        height, width, _ = image_pixels.shape

        row_starts = range(-self.cell_shift, height, self.cell_size)
        col_starts = range(-self.cell_shift, width, self.cell_size)
        output_pixels = np.zeros((len(row_starts), len(col_starts), 3), dtype=np.uint8)

        for row_index, row_start in enumerate(row_starts):
            for col_index, col_start in enumerate(col_starts):
                cell_pixels = image_pixels[
                    max(0, row_start) : row_start + self.cell_size,
                    max(0, col_start) : col_start + self.cell_size,
                ]
                average_color = np.mean(cell_pixels, axis=(0, 1))
                output_pixels[row_index, col_index] = average_color.astype(np.uint8)

        return Img.from_pixels_array(
            output_pixels,
            filename=f"{Path(page.filename).stem or 'page'}_mask.webp",
            output_format="WEBP",
        )

    @log_runtime
    def _merge_pages(self, pages: list[Img]) -> Image.Image:
        logger.info("_merge_pages: starting, pages=%d", len(pages))
        width = max(page.width for page in pages)
        height = sum(page.height for page in pages)

        logger.info("_merge_pages: creating canvas, size=%dx%d", width, height)
        output_image = Image.new("RGB", (width, height))
        logger.info("_merge_pages: canvas created")

        try:
            y = 0
            for index, page in enumerate(pages, start=1):
                logger.info("_merge_pages: opening page=%d/%d, bytes=%d", index, len(pages), len(page.bytes))
                with BytesIO(page.bytes) as stream, closing(Image.open(stream)) as image:
                    logger.info(
                        "_merge_pages: opened page=%d/%d, size=%dx%d, mode=%s",
                        index, len(pages), image.width, image.height, image.mode,
                    )
                    logger.info("_merge_pages: pasting page=%d/%d, y=%d", index, len(pages), y)
                    output_image.paste(image, (0, y))
                    y += image.height
                    logger.info("_merge_pages: pasted page=%d/%d", index, len(pages))
                logger.info("_merge_pages: closed page=%d/%d and its byte stream", index, len(pages))
        except BaseException:
            output_image.close()
            raise

        logger.info("_merge_pages: completed, source images closed")
        return output_image

    def _get_weighted_background_color(
        self, pixels: NDArray[np.uint8],
    ) -> NDArray[np.float64]:
        pixels = pixels.reshape(-1, 3)

        _, groups, counts = np.unique(
            pixels // self.background_color_bin_size,
            axis=0,
            return_inverse=True,
            return_counts=True,
        )
        groups = groups.reshape(-1)

        group_colors = np.column_stack([
            np.bincount(groups, weights=pixels[:, channel]) / counts
            for channel in range(3)
        ])

        frequencies = counts / counts.sum()
        weights = list(map(self.background_color_frequency_weight_func, frequencies))

        return np.average(group_colors, axis=0, weights=weights)

    @log_runtime
    def _generate_page_background_map(self, pages: list[Img]) -> Img:
        """Создаёт обе стороны карты фона по краям объединённых страниц."""

        with closing(self._merge_pages(pages)) as image:
            logger.info("_generate_page_background_map: converting canvas to NumPy")
            image_pixels = np.array(image)
            logger.info("_generate_page_background_map: NumPy array created, bytes=%d", image_pixels.nbytes)

        height, width, _ = image_pixels.shape

        row_starts = range(-self.cell_shift, height, self.cell_size)
        col_starts = range(-self.cell_shift, width, self.cell_size)

        window_columns = min(self.background_edge_window_cells, len(col_starts))
        left_window_end = col_starts[window_columns - 1] + self.cell_size
        right_window_start = max(0, col_starts[-window_columns])

        side_width = self.background_columns
        output_pixels = np.zeros((len(row_starts), 2 * side_width, 3), dtype=np.float64)

        for row_index, row_start in enumerate(row_starts):
            row_pixels = image_pixels[max(0, row_start) : row_start + self.cell_size]

            output_pixels[row_index, side_width - 1] = self._get_weighted_background_color(
                row_pixels[:, :left_window_end],
            )

            output_pixels[row_index, side_width] = self._get_weighted_background_color(
                row_pixels[:, right_window_start:],
            )

        layer_positions = np.linspace(0, 1, side_width)

        # Ближайшие к странице столбцы уже содержат цвета краёв в позиции ноль.
        for distance, position in enumerate(layer_positions[1:], start=1):
            row_weights = [
                self.top_layer_weight_func(position),
                self.previous_layer_weight_func(position),
                self.bottom_layer_weight_func(position),
            ]

            for output_column, previous_column in (
                (side_width - 1 - distance, side_width - distance),
                (side_width + distance, side_width + distance - 1),
            ):
                previous_colors = np.pad(
                    output_pixels[:, previous_column], ((1, 1), (0, 0)), mode="edge",
                )

                output_pixels[:, output_column] = np.average(
                    [previous_colors[:-2], previous_colors[1:-1], previous_colors[2:]],
                    axis=0,
                    weights=row_weights,
                )

        # Убираем погрешность вычислений перед преобразованием цветов в байты.
        output_pixels = np.round(output_pixels, decimals=10)

        return Img.from_pixels_array(
            np.clip(output_pixels, 0, 255).astype(np.uint8),
            filename="background_mask.webp",
            output_format="WEBP",
        )

    @log_runtime
    def generate_page_maps(self, pages: list[Img]) -> list[Img]:
        """Создаёт карты переданных страниц в исходном порядке."""
        return list(map(self._generate_page_map, pages))

    @log_runtime
    def generate_background_map(self, pages: list[Img]) -> Img:
        """Создаёт общую карту фона для переданных страниц."""
        return self._generate_page_background_map(pages)

    def process(self, pages: list[Img]) -> tuple[list[Img], Img]:
        """Возвращает карты страниц в исходном порядке и общую карту фона."""

        page_maps = self.generate_page_maps(pages)

        background_map = self.generate_background_map(pages)

        return page_maps, background_map

