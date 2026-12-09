import pytest
from apispec import APISpec
from apispec.ext.marshmallow import MarshmallowPlugin
from apispec_webframeworks.flask import FlaskPlugin
from flask import Flask

from kanwoo import limiter
from kanwoo.apispec import setup_apispec
from kanwoo.auth.routes import bp
from kanwoo.exceptions import ApiBadRequest, setup_exceptions


@pytest.mark.parametrize("detail", [
    None,
    {"password": ["Invalid credentials"]},
    {"uuid": "chapter-upload-token"},
    {"chapters": {"0": {"title": ["Missing data for required field."]}}},
])
def test_error_schema_preserves_http_error_details(detail):
    app = Flask(__name__)
    setup_exceptions(app)

    @app.get("/failure")
    def failure():
        raise ApiBadRequest(error="invalid_request", detail=detail)

    response = app.test_client().get("/failure")

    assert response.status_code == 400
    assert response.json == {"error": {"code": "invalid_request", "detail": detail}}


def test_login_openapi_documents_registered_route():
    app = Flask(__name__)
    app.config["RATELIMIT_ENABLED"] = False
    limiter.init_app(app)
    app.register_blueprint(bp, url_prefix="/v1/auth")
    spec = APISpec(
        title="Auth test", version="1.0", openapi_version="3.0.2",
        plugins=[MarshmallowPlugin(), FlaskPlugin()],
    )
    setup_apispec(app, spec)

    document = spec.to_dict()
    operation = document["paths"]["/v1/auth/login"]["post"]
    schemas = document["components"]["schemas"]
    request = operation["requestBody"]
    assert request["required"] is True
    assert request["content"]["application/json"]["schema"] == {
        "$ref": "#/components/schemas/AuthLogin",
    }
    assert set(schemas["AuthLogin"]["required"]) == {"email", "password"}
    responses = operation["responses"]
    success = responses["200"]["content"]["application/json"]["schema"]
    assert success["properties"]["data"] == {
        "type": "array", "items": {"$ref": "#/components/schemas/CurrentProfile"},
    }
    for status in ("400", "415", "429", "500"):
        error = responses[status]["content"]["application/json"]["schema"]
        assert error["properties"]["error"] == {"$ref": "#/components/schemas/Error"}
    assert schemas["Error"]["properties"]["detail"]["nullable"] is True
    assert operation["security"] == []
    response = app.test_client().get("/openapi.yaml")
    assert response.status_code == 200
    assert "/v1/auth/login:" in response.get_data(as_text=True)
