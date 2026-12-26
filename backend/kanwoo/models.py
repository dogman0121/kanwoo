from sqlalchemy import ForeignKey, func, select, or_, and_, asc, desc, DateTime
from sqlalchemy.orm import Mapped, mapped_column, declared_attr, relationship, Query, Session
from typing import Optional

from kanwoo import db, file_storage

from datetime import datetime, timezone

class BaseModel(db.Model):
    __abstract__ = True

    def add(self, commit=False):
        db.session.add(self)

        if commit:
            db.session.commit()

    def update(self, data, commit=False):
        for key, value in data.items():
            setattr(self, key, value)

        if commit:
            db.session.commit()

    def delete(self, commit=False):
        db.session.delete(self)

        if commit:
            db.session.commit()

    def save(self):
        db.session.commit()

class EntityModel(BaseModel):
    __abstract__ = True

    id: Mapped[int] = mapped_column(autoincrement=True, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=True
    )


    @classmethod
    def get(cls, entity_id):
        return db.session.get(cls, entity_id)


class FileModel(BaseModel):
    __tablename__ = "file"

    uuid: Mapped[str] = mapped_column(nullable=False, primary_key=True)
    path: Mapped[str] = mapped_column(nullable=False)
    filename: Mapped[Optional[str]] = mapped_column(nullable=True)
    mimetype: Mapped[str] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(nullable=False, default=lambda: datetime.now(timezone.utc))
    is_deleted: Mapped[bool] = mapped_column(default=False)
    hash: Mapped[Optional[str]] = mapped_column(nullable=True)
    file_size: Mapped[Optional[int]] = mapped_column(nullable=True)
    uploaded_by_profile_id: Mapped[Optional[int]] = mapped_column(nullable=True)

    @classmethod
    def get(cls, entity_id):
        return db.session.get(cls, entity_id)

class StoredMediaMixin:
    uuid: Mapped[str] = mapped_column(primary_key=True)
    file_uuid: Mapped[str] = mapped_column(ForeignKey("file.uuid"))
    is_deleted: Mapped[bool] = mapped_column(nullable=True, default=False)

    @declared_attr
    def file(cls) -> Mapped[FileModel]:
        return relationship(lazy="joined")

    @property
    def path(self):
        return self.file.path or None

    @property
    def orig_filename(self):
        return self.file.filename

    def delete(self):
        self.is_deleted = True
        self.file.is_deleted = True

    def __str__(self):
        return file_storage.get_url(self.path) if self.path else ""


class Privacy(BaseModel):
    __tablename__ = "privacy"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column()


class Language(BaseModel):
    __tablename__ = "language"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column()


def page_paginate(session: Session, query: Query, page: int, per_page: int):
    total_count = session.execute(select(func.count("*")).select_from(query)).scalar()
    results = session.execute(query.offset((page-1)*per_page).limit(per_page)).unique().scalars().all()

    return results, total_count

def cursor_paginate(
    cls, 
    session: Session, 
    query: Query, 
    sort_field: Optional[str] = None,
    cursor: Optional[dict] = None, 
    limit: Optional[int] = 10, 
    direction: str = "asc"
):
    res_q = query

    if sort_field:
        sort_attr = getattr(cls, sort_field)
    else:
        sort_attr = None

    if cursor:
        last_id = cursor.get("id")
        last_sort_field_val = cursor.get(sort_field)

        if last_sort_field_val:
            if direction == "asc":
                res_q = res_q.filter(
                    or_(
                        sort_attr > last_sort_field_val,
                        and_(cls.id > last_id, sort_attr == last_sort_field_val)
                    )
                )
            elif direction == "desc":
                res_q = res_q.filter(
                    or_(
                        sort_attr < last_sort_field_val,
                        and_(cls.id < last_id, sort_attr == last_sort_field_val)
                    )
                )
        else:
            if direction == "asc":
                res_q = res_q.filter(cls.id > last_id)
            elif direction == "desc":
                res_q = res_q.filter(cls.id < last_id)
    

    if direction == "asc":
        if sort_attr:
            res_q = res_q.order_by(asc(sort_attr))

        res_q = res_q.order_by(asc(cls.id))
    else:
        if sort_attr:
            res_q = res_q.order_by(desc(sort_attr))

        res_q = res_q.order_by(desc(cls.id))


    results = session.execute(res_q.limit(limit+1)).unique().scalars().all()
    has_more = len(results) > limit

    if has_more:
        results = results[:limit]

    if len(results):
        new_cursor = {
            "id": results[-1].id
        }

        if sort_field:
            getattr(results[-1], sort_field)
    else:
        new_cursor = cursor

    return results[: limit], new_cursor, has_more
