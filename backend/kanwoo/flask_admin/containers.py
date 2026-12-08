from dependency_injector.containers import DeclarativeContainer
from dependency_injector import providers

from .services import FlaskAdminAuthService

class FlaskAdminContainer(DeclarativeContainer):
    config = providers.Configuration()
    cache = providers.Dependency()

    flask_admin_auth_service = providers.Factory(
        FlaskAdminAuthService,
        config=config,
        cache=cache,
    )