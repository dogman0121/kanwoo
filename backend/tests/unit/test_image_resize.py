from io import BytesIO

import pytest
from PIL import Image

from kanwoo.entities import File
from kanwoo.image import ImageServiceFactory


@pytest.mark.parametrize("output,expected,mime", [
    ("WEBP", "WEBP", "image/webp"),
    ("JPEG", "JPEG", "image/jpeg"),
    (None, "PNG", "image/png"),
])
@pytest.mark.parametrize("fit,size", [(True, (32, 32)), (False, (32, 16))])
def test_resize_uses_requested_format_and_reports_actual_dimensions(output, expected, mime, fit, size):
    source = BytesIO()
    Image.new("RGBA", (80, 40)).save(source, "PNG")
    file = File("test.png", "image/png", source.getvalue())

    resized = ImageServiceFactory().create(file, output).resize((32, 32), fit=fit)

    with Image.open(BytesIO(resized.bytes)) as result:
        assert result.format == expected
        assert result.size == size
    assert (resized.width, resized.height) == size
    assert resized.content_type == mime
