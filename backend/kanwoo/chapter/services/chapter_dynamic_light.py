from collections.abc import Callable, Iterator, Sequence
from pathlib import Path
from typing import overload

import numpy as np
from numpy.typing import ArrayLike, NDArray

from kanwoo.file_storage import FileStorageMixin
from kanwoo.image import ImageServiceFactory, Img
from kanwoo.logs import log_runtime
from kanwoo.translation.entities import ReadingModeEnum


class VirtualVerticalStack:
    def __init__(self, *args: ArrayLike):
        self.lists = [l for l in args]
        self.heights = list(map(lambda x: len(x), self.lists))
        self.total_height = sum(self.heights)


    def _get_row(self, index: int):
        if index < 0:
            index += self.total_height

        if not (0 <= index < self.total_height):
            raise IndexError("Index out of range.")

        row_idx = index
        list_idx = 0

        while row_idx >= self.heights[list_idx]:
            row_idx -= self.heights[list_idx]
            list_idx += 1

        return self.lists[list_idx][row_idx]

    def _get_slice(self, row_slice: slice):
        start, stop, step = row_slice.indices(self.total_height)

        return [self._get_row(i) for i in range(start, stop, step)]

    def iter_blocks(self, start: int, stop: int, left: int, right: int) -> Iterator[NDArray]:
        """Возвращает представления NumPy без склейки пикселей и создания списков строк."""
        offset = 0

        for pixels, height in zip(self.lists, self.heights, strict=True):
            top = max(0, start - offset)
            bottom = min(height, stop - offset)

            if top < bottom:
                yield pixels[top:bottom, left:right]

            offset += height
    @overload
    def __getitem__(self, key: int): ...

    @overload
    def __getitem__(self, key: slice): ...

    @overload
    def __getitem__(self, key: tuple): ...

    def __getitem__(self, key: int | slice | tuple):
        if isinstance(key, int):
            return self._get_row(key)

        if isinstance(key, slice):
            return self._get_slice(key)

        if isinstance(key, tuple):
            if len(key) != 2:
                raise IndexError("Only 2D indexing is supported.")

            row_key, col_key = key

            if isinstance(row_key, int):
                return self._get_row(row_key)[col_key]

            if isinstance(row_key, slice):
                rows = self._get_slice(row_key)
                return [row[col_key] for row in rows]

        raise TypeError("Index must be int, slice or tuple of (int | slice, int | slice).")


CELL_SIZE = 50
CELL_SHIFT = 10

BACKGROUND_WIDTH = 7
BACKGROUND_EDGE_WINDOW_CELLS = 2
BACKGROUND_COLOR_BIN_SIZE = 16

type WeightFunc = Callable[[float], float]


def linear(x: float) -> float:
    return x

def const(value: float) -> WeightFunc:
    return lambda _: value

def relative(count: int, total: int) -> float:
    return count / total


class _BackgroundRows:
    """Хранит краевые полосы одной строки сетки и полученную уменьшенную карту цветов."""

    def __init__(self, service: "ChapterDynamicLightService", image_width: int):
        self.service = service

        columns = range(-service.cell_shift, image_width, service.cell_size)
        window = min(service.background_edge_window_cells, len(columns))
        self.edge_windows = (
            (0, min(image_width, columns[window - 1] + service.cell_size)),
            (max(0, columns[-window]), image_width),
        )

        self.pending_strips = ([], [])
        self.remaining_height = service.cell_size - service.cell_shift
        self.rows = []

    def finish_row(self) -> None:
        side_width = self.service.background_width
        row = np.zeros((2 * side_width, 3), dtype=np.float64)

        for parts, column in zip(self.pending_strips, (side_width - 1, side_width), strict=True):
            row[column] = self.service._get_weighted_background_color(np.concatenate(parts))
            parts.clear()

        self.rows.append(row)
        self.remaining_height = self.service.cell_size

    def add(self, pixels: NDArray[np.uint8]) -> None:
        top = 0

        while top < len(pixels):
            strip_height = min(len(pixels) - top, self.remaining_height)
            bottom = top + strip_height

            for parts, (left, right) in zip(self.pending_strips, self.edge_windows, strict=True):
                # Копируем только краевую полосу, дополняя узкие страницы как на прежнем холсте.
                strip = np.zeros((strip_height, right - left, 3), dtype=np.uint8)
                available_width = max(0, min(right, pixels.shape[1]) - left)
                strip[:, :available_width] = pixels[top:bottom, left:left + available_width]
                parts.append(strip)

            self.remaining_height -= strip_height
            top = bottom

            if self.remaining_height == 0:
                self.finish_row()

    def finish(self) -> NDArray[np.float64]:
        if self.pending_strips[0]:
            self.finish_row()

        return np.array(self.rows)


class ChapterDynamicLightService:
    """Создаёт цветовые карты страниц и фона для внешнего свечения."""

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
        background_width: int = BACKGROUND_WIDTH,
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

        self.background_width = background_width
        self.background_edge_window_cells = background_edge_window_cells
        self.background_color_frequency_weight_func = background_color_frequency_weight_func
        self.background_color_bin_size = background_color_bin_size

    @log_runtime
    def _generate_page_map(
        self, page: Img, pixels: VirtualVerticalStack | None = None, offset: int = 0,
    ) -> Img:
        if pixels is None:
            pixels = VirtualVerticalStack(page.to_pixels_array())

        height, width = page.height, page.width

        row_starts = range(-self.cell_shift, height, self.cell_size)
        col_starts = range(-self.cell_shift, width, self.cell_size)
        output_pixels = np.zeros((len(row_starts), len(col_starts), 3), dtype=np.uint8)

        for row_index, row_start in enumerate(row_starts):
            for col_index, col_start in enumerate(col_starts):
                output_pixels[row_index, col_index] = self._get_cell_color(
                    pixels, offset + row_start, col_start, width,
                )

        return Img.from_pixels_array(
            output_pixels,
            filename=f"{Path(page.filename).stem or 'page'}_mask.webp",
            output_format="WEBP",
        )

    def _get_cell_color(
        self, pixels: VirtualVerticalStack, row_start: int, col_start: int, width: int,
    ) -> NDArray[np.uint8]:
        top = max(0, row_start)
        bottom = min(pixels.total_height, row_start + self.cell_size)
        left = max(0, col_start)
        right = min(width, col_start + self.cell_size)

        color_sum = np.zeros(3, dtype=np.float64)
        for block in pixels.iter_blocks(top, bottom, left, right):
            color_sum += block.sum(axis=(0, 1), dtype=np.float64)

        # Недостающие столбцы узкого соседа имеют цвет холста — чёрный.
        pixel_count = (bottom - top) * (right - left)
        average_color = color_sum / pixel_count

        return average_color.astype(np.uint8)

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

    def _smooth_background_map(self, output_pixels: NDArray[np.float64]) -> None:
        side_width = self.background_width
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
                output_pixels[:, output_column] = self._smooth_background_column(
                    output_pixels[:, previous_column], row_weights,
                )

    @staticmethod
    def _smooth_background_column(colors: NDArray, weights: list[float]) -> NDArray:
        padded_colors = np.pad(colors, ((1, 1), (0, 0)), mode="edge")

        return np.average(
            [padded_colors[:-2], padded_colors[1:-1], padded_colors[2:]],
            axis=0,
            weights=weights,
        )

    @log_runtime
    def _encode_background_map(self, output_pixels: NDArray[np.float64]) -> Img:
        self._smooth_background_map(output_pixels)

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
        return self.process(pages, include_background=False)

    @log_runtime
    def generate_background_map(self, pages: list[Img]) -> Img | None:
        """Создаёт общую карту фона для переданных страниц."""
        return self.process(pages, page_indices=set())[1]

    def _build_page_stack(
        self, previous_pixels: NDArray | None, pixels: NDArray, next_pixels: NDArray | None,
        reading_mode: ReadingModeEnum,
    ) -> tuple[VirtualVerticalStack, int]:
        if reading_mode != ReadingModeEnum.VERTICAL:
            return VirtualVerticalStack(pixels), 0

        arrays = []
        offset = 0

        if previous_pixels is not None and self.cell_shift:
            prefix = previous_pixels[-self.cell_shift:]
            arrays.append(prefix)
            offset = len(prefix)

        arrays.append(pixels)

        if next_pixels is not None:
            arrays.append(next_pixels[:self.cell_size])

        return VirtualVerticalStack(*arrays), offset

    def _create_background_rows(
        self, pages: Sequence[Img], include_background: bool,
    ) -> _BackgroundRows | None:
        if not 0 <= self.cell_shift < self.cell_size:
            raise ValueError("cell_shift must be between zero and cell_size - 1")

        if not include_background:
            return None

        image_width = max((page.width for page in pages), default=0)
        if image_width == 0:
            return None

        return _BackgroundRows(self, image_width)

    def _iter_page_windows(
        self, pages: Sequence[Img], reading_mode: ReadingModeEnum,
    ) -> Iterator[tuple[Img, NDArray | None, NDArray, NDArray | None]]:
        previous_pixels = current_pixels = next_pixels = None

        try:
            for index, page in enumerate(pages):
                current_pixels = next_pixels
                if current_pixels is None:
                    current_pixels = page.to_pixels_array()

                next_pixels = None
                next_index = index + 1
                if next_index < len(pages):
                    next_pixels = pages[next_index].to_pixels_array()

                yield page, previous_pixels, current_pixels, next_pixels

                # Освобождаем самую старую страницу перед декодированием следующей.
                previous_pixels = None
                if reading_mode == ReadingModeEnum.VERTICAL:
                    previous_pixels = current_pixels

                current_pixels = None
        finally:
            previous_pixels = current_pixels = next_pixels = None

    @log_runtime
    def _collect_page_maps(
        self, pages: Sequence[Img], reading_mode: ReadingModeEnum,
        page_indices: set[int] | None, background_rows: _BackgroundRows | None,
    ) -> list[Img]:
        page_maps = []
        page_index = 0
        windows = self._iter_page_windows(pages, reading_mode)

        try:
            for window in windows:
                page, previous_pixels, pixels, next_pixels = window

                if page_indices is None or page_index in page_indices:
                    stack, offset = self._build_page_stack(previous_pixels, pixels, next_pixels, reading_mode)
                    page_maps.append(self._generate_page_map(page, stack, offset))
                    del stack

                if background_rows is not None:
                    background_rows.add(pixels)

                # Освобождаем представления перед сдвигом окна изображений.
                del window, page, previous_pixels, pixels, next_pixels
                page_index += 1
        finally:
            windows.close()

        return page_maps

    @log_runtime
    def process(
        self,
        pages: Sequence[Img],
        reading_mode: ReadingModeEnum = ReadingModeEnum.HORIZONTAL,
        *,
        page_indices: set[int] | None = None,
        include_background: bool = True,
    ) -> list[Img] | tuple[list[Img], Img | None]:
        """Возвращает карты страниц и, при необходимости, общую карту фона."""
        background_rows = self._create_background_rows(pages, include_background)

        page_maps = self._collect_page_maps(pages, reading_mode, page_indices, background_rows)

        if not include_background:
            return page_maps

        background_map = None
        if background_rows is not None:
            background_pixels = background_rows.finish()
            background_map = self._encode_background_map(background_pixels)

        return page_maps, background_map
