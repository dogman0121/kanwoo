from abc import ABC, abstractmethod
import redis
import datetime

class CacheMixin(ABC):
    @abstractmethod
    def __init__(self):
        pass
    
    @abstractmethod
    def init_app(self, app):
        pass

    @abstractmethod
    def set(self, key, value, time):
        pass

    @abstractmethod
    def get(self, key) -> any:
        pass

    @abstractmethod
    def delete(self, key):
        pass

    @abstractmethod
    def flush(self):
        pass

    @abstractmethod
    def acquire_lock(self, key: str, timeout: int = 30, blocking: bool = False):
        pass

    @abstractmethod
    def release_lock(self, key):
        pass


class RedisCache(CacheMixin):
    def __init__(self, app=None):
        self.app = app
        self.redis_url = None
        self.locks: dict = {}

        if app is not None:
            self.init_app(app)

    def init_app(self, app):
        self.app = app
        self.redis_url = app.config["CACHE_URI"]

        self.redis = redis.from_url(self.redis_url, decode_responses=True)

    def set(self, key: str, value: str, ttl):
        self.redis.set(key, value, ex=datetime.timedelta(seconds=ttl))

    def get(self, key: str):
        return self.redis.get(key)

    def delete(self, key):
        self.redis.delete(key)

    def acquire_lock(self, key, timeout: int = 30, blocking: bool = False):
        lock = self.redis.lock(f'lock:{key}', timeout=timeout)
        if lock.acquire(blocking=blocking):
            self.locks[key] = lock
            return True
        return False

    def release_lock(self, key):
        lock = self.locks.pop(key, None)
        if lock is not None:
            lock.release()

    def flush(self):
        self.redis.flushdb()
