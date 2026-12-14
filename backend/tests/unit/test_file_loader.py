from unittest.mock import MagicMock, Mock

import pytest
import requests

from kanwoo.file_loader import FileLoader


def response(status=200, content=b"image"):
    result = MagicMock()
    result.status_code = status
    result.headers = {"Content-Type": "image/png; charset=binary"}
    result.content = content
    result.__enter__.return_value = result
    if status >= 400:
        result.raise_for_status.side_effect = requests.HTTPError(response=result)
    return result


def test_load_retries_and_returns_file_without_url_query(monkeypatch):
    success = response()
    get = Mock(side_effect=[requests.Timeout(), response(503), success])
    pause = Mock()
    monkeypatch.setattr("kanwoo.file_loader.requests.get", get)
    monkeypatch.setattr("kanwoo.file_loader.sleep", pause)

    file = FileLoader().load("https://example.test/page%201.png?token=secret", timeout=4)

    assert (file.filename, file.content_type, file.bytes) == ("page 1.png", "image/png", b"image")
    assert get.call_count == 3
    assert get.call_args.kwargs == {"timeout": 4}
    assert [call.args[0] for call in pause.call_args_list] == [1, 2]
    success.__exit__.assert_called_once()


def test_load_honors_retry_limit_and_strategy(monkeypatch):
    get = Mock(side_effect=requests.ConnectionError())
    pause = Mock()
    monkeypatch.setattr("kanwoo.file_loader.requests.get", get)
    monkeypatch.setattr("kanwoo.file_loader.sleep", pause)

    with pytest.raises(requests.ConnectionError):
        FileLoader().load("https://example.test/file", max_retries=2, retry=lambda attempt: attempt * 5)

    assert get.call_count == 3
    assert [call.args[0] for call in pause.call_args_list] == [5, 10]


@pytest.mark.parametrize("status", [400, 403, 404])
def test_load_does_not_retry_permanent_http_errors(monkeypatch, status):
    failure = response(status)
    get = Mock(return_value=failure)
    monkeypatch.setattr("kanwoo.file_loader.requests.get", get)

    with pytest.raises(requests.HTTPError):
        FileLoader().load("https://example.test/file")

    get.assert_called_once()
    failure.__exit__.assert_called_once()


def test_load_retries_interrupted_response_body(monkeypatch):
    failure = response()
    failure.__enter__.side_effect = requests.exceptions.ChunkedEncodingError()
    get = Mock(side_effect=[failure, response(content=b"complete")])
    monkeypatch.setattr("kanwoo.file_loader.requests.get", get)
    monkeypatch.setattr("kanwoo.file_loader.sleep", Mock())

    assert FileLoader().load("https://example.test/file").bytes == b"complete"
    assert get.call_count == 2
