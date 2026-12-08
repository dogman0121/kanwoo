import json
from collections.abc import Mapping

from kanwoo.cache import CacheMixin
from kanwoo.uuid import UUIDGenerator

from .dto import FlaskAdminAuthDTO

class FlaskAdminAuthService:

    SESSION_TTL = 15 * 60
    SESSION_KEY_PREFIX = "flask_admin:sessions:"

    def __init__(
        self,
        config: Mapping,
        cache: CacheMixin
    ):
        self.config = config
        self.cache = cache

    def auth(self, login: str, password: str, dto: FlaskAdminAuthDTO) -> str:
        expected_login = self.config.get("FLASK_ADMIN_LOGIN")
        expected_password = self.config.get("FLASK_ADMIN_PASSWORD")
        if (
            not expected_login
            or not expected_password
            or login != expected_login
            or password != expected_password
        ):
            raise ValueError("Invalid Flask Admin credentials")

        session_id = UUIDGenerator.generate_uuid_v4()
        session = {"ip_address": dto.ip_address, "user_agent": dto.user_agent}
        self.cache.set(
            f"{self.SESSION_KEY_PREFIX}{session_id}",
            json.dumps(session),
            self.SESSION_TTL,
        )
        return session_id

    def get(self, session_id: str) -> dict:
        if not session_id:
            raise KeyError(session_id)

        session = self.cache.get(f"{self.SESSION_KEY_PREFIX}{session_id}")
        if session is None:
            raise KeyError(session_id)

        return json.loads(session)

    def check(self, session_id: str) -> bool:
        try:
            self.get(session_id)
        except KeyError:
            return False
        return True