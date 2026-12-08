from functools import partial, update_wrapper

from flask import Flask, request
from flask_talisman import Talisman


FLASK_ADMIN_CSP = {
    "default-src": "'self'",
    "script-src": "'self'",
    "style-src": "'self'",
    # Bootstrap and model widgets use inline style attributes.
    "style-src-attr": "'unsafe-inline'",
    "img-src": ["'self'", "data:"],
    "object-src": "'none'",
    "base-uri": "'self'",
    "form-action": "'self'",
    "frame-ancestors": "'self'",
}


def setup_flask_admin_csp(app: Flask) -> Talisman:
    # Enable CSP per admin view and preserve the application's cookie/HTTPS settings.
    talisman = Talisman(
        app,
        content_security_policy=None,
        content_security_policy_nonce_in=["script-src", "style-src"],
        force_https=False,
        strict_transport_security=False,
        frame_options=None,
        referrer_policy=None,
        permissions_policy={},
        session_cookie_secure=False,
        session_cookie_http_only=False,
        session_cookie_samesite=app.config["SESSION_COOKIE_SAMESITE"],
        x_content_type_options=False,
    )

    @app.after_request
    def set_flask_admin_same_origin_policy(response):
        if request.path == "/flask-admin" or request.path.startswith("/flask-admin/"):
            response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
        return response

    return talisman


def apply_flask_admin_csp(app: Flask, talisman: Talisman) -> None:
    for rule in app.url_map.iter_rules():
        if rule.rule == "/flask-admin" or rule.rule.startswith("/flask-admin/"):
            view = app.view_functions[rule.endpoint]
            view = update_wrapper(partial(view), view)
            app.view_functions[rule.endpoint] = talisman(
                content_security_policy=FLASK_ADMIN_CSP,
                frame_options="SAMEORIGIN",
            )(view)
