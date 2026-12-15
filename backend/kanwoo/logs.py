import os
from flask import current_app
from functools import wraps
import time
import logging
from logging.handlers import RotatingFileHandler
from dotenv import load_dotenv

from kanwoo.exceptions import ApiException

load_dotenv()

runtime_logger = logging.getLogger('runtime')
runtime_logger.setLevel(logging.INFO)


def setup_logs(app):
    log_file = os.path.join(app.config.get("LOG_DIR"), 'app.log')

    formatter = logging.Formatter(
        fmt=(
            "%(asctime)s | "
            "%(levelname)s | "
            "%(name)s| "
            "%(class_name)s | "
            "%(function_name)s | "
            "%(error_class)s | "
            "%(error_message)s | "
            "%(runtime_ms)s | "
            "%(message)s"
        ),
        datefmt=r"%Y-%m-%d %H:%M:%S",
        defaults={
            "class_name": "-",
            "function_name": "-",
            "status": "-",
            "runtime_ms": "-",
            "error_class": "-",
            "error_message": "-"
        }
    )

    log_folder = app.config.get("LOG_DIR")
    if not os.path.exists(log_folder):
        os.makedirs(log_folder, exist_ok=True)

    handler = RotatingFileHandler(log_file, maxBytes=1000000, backupCount=5)

    handler.setFormatter(formatter)
    runtime_logger.addHandler(handler)

def log_runtime(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        start = time.perf_counter()

        try:
            result = func(*args, **kwargs)
            runtime_logger.info(
                "Completed",
                extra={
                    "function_name": func.__name__,
                    "runtime_ms": round((time.perf_counter() - start) * 1000, 3),
                },
            )
            return result
        except Exception as e:
            runtime_logger.log(
                logging.WARNING if isinstance(e, ApiException) else logging.ERROR,
                "Failed",
                extra={
                    "function_name": func.__name__,
                    "runtime_ms": round((time.perf_counter() - start) * 1000, 3),
                    "error_class": type(e).__name__,
                    "error_message": str(e),
                },
            )
            raise e
    return wrapper
