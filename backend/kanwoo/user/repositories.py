from typing import Optional, Dict
from sqlalchemy import select, insert, update

from kanwoo.repositories import BaseRepository

from .models import User 

class UserRepository(BaseRepository):
    model = User

    def update(self, id: int, data: Dict) -> User | None:
        return self.db_session.scalars(
            update(User).where(User.id == id).values(**data).returning(User),
            execution_options={"populate_existing": True},
        ).one_or_none()
    
    def create_user(self, user: User):
        user.add()

        return user

    def update_user(self, user: User, data: Dict) -> User:
        return self.update(user.id, data)

    def get_by_id(self, user_id) -> Optional[User]:
        user = self.db_session.execute(select(User).filter_by(id=user_id)).scalar()

        return user

    def get_by_login(self, login: str) -> Optional[User]:
        user = self.db_session.execute(select(User).filter_by(login=login)).sclar()

        return user

    def get_by_email(self, email: str) -> Optional[User]:
        user = self.db_session.execute(select(User).filter_by(email=email)).scalar()

        return user
