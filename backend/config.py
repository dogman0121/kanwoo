import os

from dotenv import load_dotenv

load_dotenv()

class Config:
    DEBUG = bool(int(os.getenv("DEBUG", "0")))
    UPLOAD_DIR = "kanwoo/static"
    LOG_DIR = "kanwoo/logs"
    
    SECRET_KEY = os.getenv('SECRET_KEY')

    SQLALCHEMY_DATABASE_URI = os.getenv('DATABASE_URI')
    CACHE_URI = os.getenv("CACHE_URI")
    CELERY_BROKERY_URI = os.getenv("CELERY_BROKERY_URI")

    MAX_CONTENT_LENGTH = 100 * 1024 * 1024

    JWT_SESSION_COOKIE = False
    JWT_CSRF_IN_COOKIES = True
    JWT_TOKEN_LOCATION = "cookies"
    JWT_VERIFY_SUB = False
    JWT_COOKIE_DOMAIN = os.getenv("COOKIE_DOMAIN")
    JWT_COOKIE_SAMESITE = None
    JWT_COOKIE_SECURE = True
    JWT_ACCESS_COOKIE_NAME = os.getenv("ACCESS_COOKIE_NAME")
    JWT_REFRESH_COOKIE_NAME = os.getenv("REFRESH_COOKIE_NAME")
    JWT_ACCESS_CSRF_COOKIE_NAME = os.getenv("ACCESS_CSRF_COOKIE_NAME")
    JWT_REFRESH_CSRF_COOKIE_NAME = os.getenv("REFRESH_CSRF_COOKIE_NAME")

    AUTH_PROFILE_COOKIE_NAME = os.getenv("AUTH_PROFILE_COOKIE_NAME", "auth_profile_id")

    MAIL_USE_TLS = True
    MAIL_SERVER = os.environ.get("MAIL_SERVER")
    MAIL_PORT = int(os.environ.get("MAIL_PORT"))
    MAIL_USERNAME = os.environ.get("MAIL_USERNAME")
    MAIL_PASSWORD = os.environ.get("MAIL_PASSWORD")
    MAIL_DEFAULT_SENDER = os.environ.get("MAIL_DEFAULT_SENDER")

    DOMAIN = os.environ.get("DOMAIN")
    CDN_URL = os.environ.get("CDN_URL")
    S3_BUCKET_NAME = os.environ.get("S3_BUCKET_NAME")
    S3_ENDPOINT_URL = os.environ.get("S3_ENDPOINT_URL")
    S3_ACCESS_KEY_ID = os.environ.get("S3_ACCESS_KEY_ID")
    S3_ACCESS_SECRET_KEY = os.environ.get("S3_ACCESS_SECRET_KEY")
    S3_REGION_NAME = os.environ.get("S3_REGION_NAME")
    FRONTEND_URL = os.environ.get("FRONTEND_URL")

    # Переменные, которые предназначены для работы с yandex oauth
    YANDEX_OAUTH_CLIENT_SECRET = os.environ.get("YANDEX_OAUTH_CLIENT_SECRET")
    YANDEX_OAUTH_LOGIN_URL = os.environ.get("YANDEX_OAUTH_LOGIN_URL")
    YANDEX_AVATARS_URL = os.environ.get("YANDEX_AVATARS_URL")
    YANDEX_AVATARS_SIZE = os.environ.get("YANDEX_AVATARS_SIZE")

    # Данные для входа в flask admin
    FLASK_ADMIN_LOGIN = os.environ.get("FLASK_ADMIN_LOGIN")
    FLASK_ADMIN_PASSWORD = os.environ.get("FLASK_ADMIN_PASSWORD")


config = Config()
