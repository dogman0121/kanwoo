from functools import wraps
from collections.abc import Callable
from typing import ParamSpec, TypeVar
from enum import IntEnum

from kanwoo.exceptions import ApiForbidden


class Role(IntEnum):
    USER = 1
    MODERATOR = 10
    ADMIN = 20
    SUPER_ADMIN = 30


P = ParamSpec("P")
R = TypeVar("R")

def require_permissions(*checks: Callable[..., bool]):
    def decorator(func: Callable[P, R]):
        @wraps(func)
        def wrapper(
            self,
            actor, 
            entity, 
            /, 
            *args: P.args, 
            **kwargs: P.kwargs
        ):

            if not all(check(actor, entity) for check in checks):
                raise ApiForbidden()

            func_result = func(self, actor, entity, *args, **kwargs)
            return func_result
        
        return wrapper

    return decorator
