from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_mail import Mail
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from apispec import APISpec
from apispec.ext.marshmallow import MarshmallowPlugin
from apispec_webframeworks.flask import FlaskPlugin

from kanwoo.auth.context import current_user
from kanwoo.profile import current_profile

from kanwoo.utils import respond
from kanwoo.file_storage import S3Storage
from kanwoo.cache import RedisCache


spec = APISpec(
    title="Kanwoo",
    version="1.0.0",
    openapi_version="3.0.2",
    info=dict(description="A minimal gist API"),
    plugins=[MarshmallowPlugin(), FlaskPlugin()]
)

migrate = Migrate()

db = SQLAlchemy(
    engine_options={
        "pool_pre_ping": True, 
        "pool_recycle": 300
    }
)

mail = Mail()

cors = CORS(
    resources={
        r"^/flask-admin(?:/.*)?$": {"origins": []},
        r"/*": {},
    },
    origins=[
        "https://www.test.kanwoo.ru",
        "https://test.kanwoo.ru",
        "https://www.kanwoo.ru",
        "https://kanwoo.ru",
        "http://localhost:3000",  # для разработки,
        "*"
    ],
    supports_credentials=True,  # ← это включает Allow-Credentials
    allow_headers=["Content-Type", "Authorization", "X-CSRF-TOKEN", "Idempotency-Key"],
    methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"])

file_storage = S3Storage()

cache = RedisCache()

limiter = Limiter(
    get_remote_address,
    default_limits=["100 per minute"],
    headers_enabled=True,
    storage_uri="memory://",
    strategy="fixed-window"
)

jwt_manager = JWTManager()

from kanwoo.containers import AppContainer
from kanwoo.create_app import create_app

__all__ = [
    "migrate",
    "db",
    "cors",
    "file_storage",
    "cache",
    "limiter",
    "jwt_manager",
    "current_user",
    "current_profile",
    "AppContainer",
    "create_app",
    "respond"
]

