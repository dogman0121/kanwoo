from flask_wtf import FlaskForm
from wtforms import Form, PasswordField, StringField, HiddenField

class LoginForm(FlaskForm):
    login = StringField()
    password = PasswordField()