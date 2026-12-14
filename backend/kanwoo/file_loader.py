from collections.abc import Callable
from pathlib import PurePosixPath
from time import sleep
from urllib.parse import unquote, urlsplit

import requests

from kanwoo.entities import File


type RetryStrategy = Callable[[int], float]


def exponential_retry(attempt: int) -> float:
    return min(2 ** (attempt - 1), 30)


class FileLoader:
    def load(
        self,
        url: str,
        *,
        retry: RetryStrategy = exponential_retry,
        max_retries: int = 3,
        timeout: float = 10.0,
    ) -> File:
        """Загружает файл по URL, повторяя временные ошибки сети и сервера."""
        if max_retries < 0 or timeout <= 0:
            raise ValueError("Количество повторов должно быть неотрицательным, таймаут — положительным.")

        for attempt in range(max_retries + 1):
            try:
                with requests.get(url, timeout=timeout) as response:
                    response.raise_for_status()

                    filename = unquote(PurePosixPath(urlsplit(url).path).name) or "file"
                    content_type = response.headers.get("Content-Type", "application/octet-stream")

                    return File(filename, content_type.split(";")[0].strip(), response.content)

            except (requests.ConnectionError, requests.Timeout, requests.exceptions.ChunkedEncodingError):
                if attempt == max_retries:
                    raise

            except requests.HTTPError as error:
                status = error.response.status_code
                if attempt == max_retries or (status not in (408, 429) and not 500 <= status < 600):
                    raise

            sleep(retry(attempt + 1))

        raise RuntimeError("Не удалось завершить загрузку файла.")
