from flask import render_template
from flask_jwt_extended import create_access_token, create_refresh_token, get_csrf_token
from werkzeug.security import generate_password_hash, check_password_hash
import secrets
import jwt
import time
import requests
from PIL import Image
import io
import hashlib

from kanwoo.cache import CacheMixin
from kanwoo.email import EmailService
from kanwoo.user.exceptions import UserNotFoundException
from kanwoo.user.models import User
from kanwoo.user.dto import UserCreateDTO
from kanwoo.user.repositories import UserRepository
from kanwoo.user.services import UserService
from kanwoo.database import DBTransaction
from kanwoo.entities import File
from kanwoo.exceptions import ApiBadRequest

from .exceptions import AuthEmailAlreadyTakenException, \
    AuthUserWithLoginNotExistException, AuthPasswordNotMatchException, \
    AuthUserWithEmailNotExistException, AuthJWTTokenInvalidException, AuthJWTTokenExpiredException, \
    VerificationCodeExpiredException, AuthWrongVerificationCodeException, \
    AuthRecoveryTokenExpired
from .dto import AuthRegisterDTO, AuthRecoveryDTO, AuthLoginDTO, AuthYandexOauthDTO, AuthYandexOauthUserDTO
from .entity import OauthTypeEnum
from .repositories import AuthRepository
from .models import Oauth

class YandexOauthService:
    def __init__(
        self, 
        client_secret,
        oauth_login_url,
        avatars_url,
        avatars_size
    ):
        self.oauth_login_url = oauth_login_url
        self.client_secret = client_secret
        self.avatars_url = avatars_url
        self.avatars_size= avatars_size

    def get_user_info(self, data: AuthYandexOauthDTO) -> AuthYandexOauthUserDTO:
        response = requests.get(
            self.oauth_login_url, 
            params={"jwt_secret": self.client_secret}, 
            headers={"Authorization": f"Oauth {data.access_token}"}
        )

        response.raise_for_status()
        json = response.json()
        if not json.get("id"):
            raise ApiBadRequest(error="invalid_oauth")

        return AuthYandexOauthUserDTO(
            login=json.get("login"),
            id=json.get("id"),
            is_avatar_empty=json.get("is_avatar_empty"),
            default_avatar_id=json.get("default_avatar_id"),
            email=json.get("default_email")
        )

    def get_user_avatar(self, avatar_uid):
        response = requests.get(self.avatars_url + "/" + avatar_uid + "/" + self.avatars_size)
        
        io_bytes = io.BytesIO(response.content)

        image = Image.open(io_bytes)

        file = File(
            filename=image.filename,
            content_type=image.get_format_mimetype(),
            bytes=response.content
        )

        return file
    

class JWTService:
    def __init__(self, secret_key, algorithm):
        self.secret_key = secret_key.encode()
        self.algorithm = algorithm

    def encode_jwt(self, payload):
        return jwt.encode(
            payload=payload,
            key=self.secret_key,
            algorithm = self.algorithm
        )
    
    def decode_jwt(self, token):
        try:
            data = jwt.decode(token, self.secret_key, algorithms=[self.algorithm])

            return data
        except jwt.ExpiredSignatureError:
            raise AuthJWTTokenExpiredException("JWT token is expired.")
        except jwt.InvalidTokenError:
            raise AuthJWTTokenInvalidException("JWT token is invalid.")
        except Exception as e:
            raise AuthJWTTokenInvalidException("JWT token is invalid.")
        
    def create_access_token(self, user):
        return create_access_token(user)

    def create_refresh_token(self, user):
        return create_refresh_token(user)

    def get_csrf_token(self, token):
        return get_csrf_token(token)

    def create_auth_tokens(self, user):
        return self.create_access_token(user), self.create_refresh_token(user)


class HashService:

    def generate_password_hash(self, password, method="scrypt", salt_length = 16):
        return generate_password_hash(password, method=method, salt_length=salt_length)
    
    def check_password_hash(self, password_hash, password):
        return check_password_hash(password_hash, password)

    def generate_hash(self, data: bytes):
        return hashlib.sha256(data)


class OTPService:
    CODE_EXPIRES_TIME = 300 # seconds

    def __init__(self, cache: CacheMixin):
        self.cache = cache

    def _get_key(self, recipient, purpose):
        return f"auth:otp:{purpose}:{recipient}"

    def generate_code(self, recipient, purpose):
        code = str(secrets.randbelow(900000) + 100000)
        key = self._get_key(recipient, purpose)
        
        if not self.cache.acquire_lock(key, timeout=10, blocking=True):
            raise ApiBadRequest(error="otp_busy")
        try:
            self.cache.set(key, code, self.CODE_EXPIRES_TIME)
        finally:
            self.cache.release_lock(key)
        return code

    def check_code(self, recipient, code, purpose):
        cached_code = self.cache.get(self._get_key(recipient, purpose))
        if cached_code is None:
            raise VerificationCodeExpiredException(error="code_expired")
        return secrets.compare_digest(str(cached_code), str(code))

    def consume_code(self, recipient, code, purpose):
        key = self._get_key(recipient, purpose)
        # Serialize verification and deletion so a code can succeed only once.
        if not self.cache.acquire_lock(key, timeout=10, blocking=True):
            raise ApiBadRequest(error="otp_busy")
        try:
            if not self.check_code(recipient, code, purpose):
                raise AuthWrongVerificationCodeException(error="invalid_code", detail={"code": ["Invalid code"]})
            self.cache.delete(key)
        finally:
            self.cache.release_lock(key)


class AuthService:
    def __init__(
        self,
        user_service: UserService,
        email_service: EmailService,
        jwt_service: JWTService,
        hash_service: HashService,
        otp_service: OTPService,
        yandex_oauth_service: YandexOauthService,
        user_repo: UserRepository,
        db_transaction: DBTransaction,
        auth_repo: AuthRepository,
    ):
        self.user_service = user_service
        self.email_service = email_service
        self.jwt_service = jwt_service
        self.hash_service = hash_service
        self.otp_service = otp_service
        self.yandex_oauth_service = yandex_oauth_service
        self.user_repo = user_repo
        self.db_transaction = db_transaction
        self.auth_repo = auth_repo

    def register_user(self, register_dto: AuthRegisterDTO) -> tuple[User, bool]:
        email = register_dto.email
        
        self.otp_service.consume_code(email, register_dto.code, purpose="register")
        
        with self.db_transaction:
            user = self.user_repo.get_by_email(email)
            if user is not None and user.password:
                raise AuthEmailAlreadyTakenException(error="email_exists", detail={"email": ["User with email already exists"]})
            
            password_hash = self.hash_service.generate_password_hash(register_dto.password)
            created = user is None
            
            if created:
                user = self.user_service.system_create_user(UserCreateDTO(email=email, password_hash=password_hash))
                self.db_transaction.flush()
            else:
                self.user_repo.update_user(user, {"password": password_hash})
            return user, created

    def get_email_verification_message(self, email) -> None:
        user = self.user_repo.get_by_email(email)
        if user is not None and user.password:
            raise AuthEmailAlreadyTakenException(error="email_exists", detail={"email": ["User with email already exists"]})
        
        code = self.otp_service.generate_code(email, purpose="register")

        self.email_service.send_email(
            "Подтверждение регистрации",
            recipients=[email],
            text=render_template("email/verify_email.txt", code=code),
            html=render_template("email/verify_email.html", code=code)
        )

    def get_recovery_message(self, email: str) -> None:
        user = self.user_repo.get_by_email(email)
        if user is None:
            raise AuthUserWithEmailNotExistException(error="email_not_found")

        code = self.otp_service.generate_code(email, purpose="reset_password")

        self.email_service.send_email(
            "Восстановление пароля",
            recipients=[email],
            text=render_template("email/recovery_password.txt", code=code),
            html=render_template("email/recovery_password.html", code=code)
        )

    def get_reset_password_token(self, email, code):
        user = self.user_repo.get_by_email(email)
        if user is None:
            raise AuthUserWithEmailNotExistException(error="email_not_found")
        
        self.otp_service.consume_code(email, code, purpose="reset_password")
        return self.jwt_service.encode_jwt({
            "user_id": user.id, "purpose": "reset_password", "exp": int(time.time()) + 600,
        })

    def system_recovery_password(self, recovery_dto: AuthRecoveryDTO) -> None:
        try:
            data = self.jwt_service.decode_jwt(recovery_dto.token)
        except AuthJWTTokenExpiredException:
            raise AuthRecoveryTokenExpired(error="token_expired")
        except AuthJWTTokenInvalidException:
            raise ApiBadRequest(error="invalid_token")
        
        
        if data.get("purpose") != "reset_password" or not data.get("user_id") or not data.get("exp"):
            raise ApiBadRequest(error="invalid_token")
        
        try:
            user = self.user_service.get_user_by_id(data["user_id"])
        except UserNotFoundException:
            raise ApiBadRequest(error="invalid_token")
        with self.db_transaction:
            password_hash = self.hash_service.generate_password_hash(recovery_dto.new_password)
            self.user_repo.update_user(user, {"password": password_hash})

    def login_user(self, login_dto: AuthLoginDTO):
        try:
            user = self.user_service.system_get_user_by_email(login_dto.email)
        except UserNotFoundException:
            raise AuthUserWithLoginNotExistException(error="invalid_credentials", detail={"password": ["Invalid credentials"]})
        if not user.password or not self.hash_service.check_password_hash(user.password, login_dto.password):
            raise AuthPasswordNotMatchException(error="invalid_credentials", detail={"password": ["Invalid credentials"]})
        return user

    def process_yandex_oauth(self, data: AuthYandexOauthDTO) -> tuple[User, bool, AuthYandexOauthUserDTO]:
        yandex_user_data = self.yandex_oauth_service.get_user_info(data)
        yandex_user_id = yandex_user_data.id
        user = self.auth_repo.get_user_by_oauth(yandex_user_id, OauthTypeEnum.YANDEX)
        created = False
        if user is None:
            with self.db_transaction:
                email = yandex_user_data.email
                user = self.user_repo.get_by_email(email) if email else None
                if user is None:
                    user = self.user_repo.create_user(User(email=email, password=None))
                    self.db_transaction.flush()
                    created = True
                elif self.auth_repo.get_oauth_for_user(user.id, OauthTypeEnum.YANDEX) is not None:
                    raise ApiBadRequest(error="oauth_already_linked")
                self.auth_repo.add_oauth(Oauth(
                    user_id=user.id,
                    oauth_user_id=yandex_user_id,
                    oauth_type_id=OauthTypeEnum.YANDEX.value,
                ))
        return user, created, yandex_user_data

    def change_password(self, user, old_password, new_password):
        if not user.password or not self.hash_service.check_password_hash(user.password, old_password):
            raise AuthPasswordNotMatchException(error="wrong_password")
        with self.db_transaction:
            self.user_repo.update_user(user, {
                "password": self.hash_service.generate_password_hash(new_password),
            })
