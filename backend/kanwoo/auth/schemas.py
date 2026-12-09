from marshmallow import Schema, fields, ValidationError, validate
from kanwoo.profile.schemas import validate_profile_name

def validate_password(password):
    if not 8 <= len(password) <= 64:
        raise ValidationError("Password must contain 8 to 64 characters")

class AuthRegisterSchema(Schema):
    code = fields.Integer(required=True)
    name = fields.String(required=True, validate=validate_profile_name)
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=8, max=64))

class AuthLoginSchema(Schema):
    email = fields.String(required=True)
    password = fields.String(required=True)

class AuthEmailVerificationCodeSchema(Schema):
    email = fields.Email(required=True)

class AuthForgotSchema(Schema):
    email = fields.Email(required=True)

class AuthRecoverySchema(Schema):
    token = fields.Str(required=True)
    password = fields.Str(required=True, validate=validate_password)


class AuthYandexOauthSchema(Schema):
    access_token = fields.String(required=True)
    expires_in = fields.String(load_default="")
    extra_data = fields.Raw(load_default=None)
    token_type = fields.String(load_default="bearer")

class AuthChangePasswordSchema(Schema):
    old_password = fields.String(required=True)
    new_password = fields.String(required=True, validate=validate_password)

class AuthResetPasswordVerifySchema(Schema):
    email = fields.Email(required=True)
    code = fields.Integer(required=True, validate=validate.Range(min=100000, max=999999))
