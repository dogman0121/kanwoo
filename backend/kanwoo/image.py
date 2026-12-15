import io
from contextlib import closing
from io import BytesIO
from pathlib import Path
from typing import Tuple

import numpy as np
from numpy.typing import ArrayLike, NDArray
from PIL import Image, ImageOps

from kanwoo.entities import File


class Img:
    width: int
    height: int
    file: File

    def __init__(self, filename, content_type, bytes, width, height):
        self.width = width
        self.height = height
        self.file = File(filename, content_type, bytes)

    @property
    def filename(self):
        return self.file.filename

    @property
    def content_type(self):
        return self.file.content_type

    @property
    def bytes(self):
        return self.file.bytes

    def to_pixels_array(self) -> NDArray[np.uint8]:
        """Декодирует изображение в независимый RGB-массив и закрывает ресурсы изображения."""

        with BytesIO(self.bytes) as stream, closing(Image.open(stream)) as image:
            with closing(image.convert("RGB")) as rgb_image:
                return np.array(rgb_image)

    @staticmethod
    def from_file(file: File) -> "Img":
        with io.BytesIO(file.bytes) as stream, closing(Image.open(stream)) as image:
            image.load()
            width, height = image.size

        return Img(file.filename, file.content_type, file.bytes, width, height)

    @staticmethod
    def from_pixels_array(
        arr: ArrayLike,
        filename: str = "image",
        output_format: str = "WEBP",
    ) -> "Img":
        img = Image.fromarray(arr)
        width, height = img.size
        
        output_format = output_format.upper()
        filename = Path(filename).with_suffix(f".{output_format.lower()}").name

        with io.BytesIO() as out:
            save_options = {}
            if output_format == "WEBP":
                save_options["lossless"] = True

            img.save(out, format=output_format, **save_options)

            out_bytes = out.getvalue()

        return Img(
            filename,
            content_type=Image.MIME[output_format],
            bytes=out_bytes,
            width=width,
            height=height
        )

    def __repr__(self):
        return f"<Image: {self.filename}>"
        

class ImageService:
    def __init__(self, image: File, output_format: str = None):
        self.file = image
        self._image = Image.open(io.BytesIO(image.bytes))
        
        self.output_format = output_format or self._image.format or 'JPEG'
        
        if self.output_format == "JPEG":
            self._image = self._image.convert("RGB")

    @property
    def size(self) -> tuple[int, int]:
        return self._image.size

    def encode_regions(self, size, boxes, filename, content_type):
        with self._image.convert("RGBA") as image:
            for left, top, right, bottom in boxes:
                source_box = (
                    left * image.width / size[0],
                    top * image.height / size[1],
                    right * image.width / size[0],
                    bottom * image.height / size[1],
                )
                region_size = (right - left, bottom - top)
                with image.resize(region_size, Image.Resampling.LANCZOS, box=source_box) as region:
                    with io.BytesIO() as output:
                        region.save(output, format=self.output_format)
                        yield Img(filename, content_type, output.getvalue(), region.width, region.height)

    def resize(self, size: Tuple[int, int], fit=False) -> Image:
        original_format = self._image.format or 'JPEG'
        
        img_copy = self._image.copy()

        if fit:
            img_copy = ImageOps.fit(img_copy, size, method=Image.Resampling.LANCZOS)
        else:
            img_copy.thumbnail(size, Image.Resampling.LANCZOS)

        output = io.BytesIO()
        
        if original_format.upper() in ['JPEG', 'JPG'] and img_copy.mode == 'RGBA':
            img_copy = img_copy.convert('RGB')

        img_copy.save(output, format=original_format)

        return Img(
            filename=self.file.filename,
            content_type=self.file.content_type,
            bytes=output.getvalue(),
            width=self._image.width,
            height=self._image.height
        )
    
class ImageServiceFactory:

    def __init__(self):
        pass

    def create(self, image: File, output_format: str = None):
        return ImageService(image, output_format)
