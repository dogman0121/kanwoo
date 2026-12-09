from kanwoo.exceptions import ApiBadRequest

class AuthLoginAlreadyTakenException(Exception):
    pass

class AuthEmailAlreadyTakenException(ApiBadRequest):
    pass

class AuthUserWithLoginNotExistException(ApiBadRequest):
    pass

class AuthPasswordNotMatchException(ApiBadRequest):
    pass

class AuthJWTTokenExpiredException(Exception):
    pass

class AuthJWTTokenInvalidException(Exception):
    pass

class AuthUserWithEmailNotExistException(ApiBadRequest):
    pass

class AuthVerificationCodeExpiredException(ApiBadRequest):
    pass

class AuthWrongVerificationCodeException(ApiBadRequest):
    pass

class AuthRecoveryTokenExpired(ApiBadRequest):
    pass

class VerificationCodeExpiredException(ApiBadRequest):
    pass