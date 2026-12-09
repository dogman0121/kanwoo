from flask import Flask, render_template
from apispec import APISpec

def setup_apispec(app: Flask, spec: APISpec):
    with app.test_request_context():
        for rule in app.url_map.iter_rules():
            # Пропускаем системные маршруты Flask (например, static) и саму документацию
            if rule.endpoint not in ("static", "openapi_json", "swagger_ui", "flask_admin"):
                view_func = app.view_functions[rule.endpoint]
                spec.path(view=view_func)

    @app.route("/openapi.yaml")
    def get_openapi_file_handler():
        return spec.to_yaml()

    @app.route("/docs")
    def get_swagger_docs():
        return render_template("apispec/swagger.html")