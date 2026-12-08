from flask import Flask, Blueprint
from flask_admin import Admin
from flask_admin.theme import Bootstrap4Theme

from kanwoo import db
from kanwoo.user.models import User

from .csp import setup_flask_admin_csp, apply_flask_admin_csp

flask_admin_templates_bp = Blueprint(
    "flask_admin_templates",
    __name__,
    template_folder="templates"
)

def setup_flask_admin(app: Flask) -> Admin:
    from .views import MyModelView, MyIndexView

    app.register_blueprint(flask_admin_templates_bp)

    talisman = setup_flask_admin_csp(app)
    csp_nonce_generator = app.jinja_env.globals["csp_nonce"]
    
    admin = Admin(
        app, 
        name="Kanwoo Admin", 
        endpoint="flask_admin",
        url="/flask-admin", 
        index_view=MyIndexView(url="/flask-admin", endpoint="flask_admin"),
        theme=Bootstrap4Theme(swatch="slate", fluid=True),
        csp_nonce_generator=csp_nonce_generator,
    )
    admin.add_view(MyModelView(User, db.session))
    apply_flask_admin_csp(app, talisman)
