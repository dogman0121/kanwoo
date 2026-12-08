from flask import request, redirect, flash, url_for
from flask_admin import AdminIndexView, expose
from flask_admin.contrib.sqla import ModelView
from flask_admin.form import SecureForm
from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer

from .forms import LoginForm
from .dto import FlaskAdminAuthDTO
from .services import FlaskAdminAuthService

class MyIndexView(AdminIndexView):

    @inject
    def is_accessible(
        self,
        flask_admin_auth_service: FlaskAdminAuthService = Provide[AppContainer.flask_admin_container.flask_admin_auth_service],
    ) -> bool:
        return flask_admin_auth_service.check(request.cookies.get("flask_admin_session"))

    def inaccessible_callback(self, name, **kwargs):
        return redirect(url_for("flask_admin.login"))

    def _handle_view(self, name, **kwargs):
        if name == "login":
            return None
        return super()._handle_view(name, **kwargs)

    @expose("/login", methods=["GET", "POST"])
    @inject
    def login(
        self,
        flask_admin_auth_service: FlaskAdminAuthService = Provide[AppContainer.flask_admin_container.flask_admin_auth_service]
    ):
        form = LoginForm(request.form)

        if request.method == "POST" and form.validate():
            try:
                session_key = flask_admin_auth_service.auth(
                    form.login.data,
                    form.password.data,
                    FlaskAdminAuthDTO(
                        ip_address=request.remote_addr,
                        user_agent=request.headers.get("User-Agent"),
                    ),
                )

                response = redirect(url_for("flask_admin.index"))
                response.set_cookie(
                    "flask_admin_session",
                    session_key,
                    max_age=flask_admin_auth_service.SESSION_TTL,
                    httponly=True,
                    samesite="Lax",
                )
                return response
            except ValueError:
                flash("Неправильное имя пользователя или пароль")
            
            return redirect(url_for("flask_admin.login"))

        return self.render("login.html", form=form)

class MyModelView(ModelView):
    form_base_class = SecureForm
