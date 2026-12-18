import importlib.util
from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations
import pytest
import sqlalchemy as sa
from sqlalchemy.orm import Session

from kanwoo.chapter.models import Chapter, ChapterOptimizationStatus
from kanwoo.models import BaseModel


def test_status_migration_preserves_rows_defaults_and_can_be_reversed():
    migration_path = next(
        (Path(__file__).parents[2] / "migrations" / "versions").glob("e29a6c417b80_*.py")
    )
    spec = importlib.util.spec_from_file_location("chapter_status_migration", migration_path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    engine = sa.create_engine("sqlite://")

    with engine.begin() as connection:
        connection.exec_driver_sql("PRAGMA foreign_keys=ON")
        chapters = sa.Table(
            "chapter", sa.MetaData(),
            sa.Column("id", sa.Integer, primary_key=True),
            sa.Column("optimization_status_id", sa.Integer, server_default="2", nullable=False),
            sa.CheckConstraint("optimization_status_id IN (1, 2)", name="ck_chapter_optimization_status"),
        )
        chapters.create(connection)
        connection.execute(chapters.insert(), [
            {"id": 1, "optimization_status_id": 1},
            {"id": 2, "optimization_status_id": 2},
        ])

        with Operations.context(MigrationContext.configure(connection)):
            migration.upgrade()
            assert connection.execute(sa.text(
                "SELECT id, name FROM chapter_optimization_status ORDER BY id"
            )).all() == [(1, "WAITING"), (2, "COMPLETED")]
            assert connection.execute(sa.select(chapters).order_by(chapters.c.id)).all() == [(1, 1), (2, 2)]
            connection.execute(chapters.insert().values(id=3))
            assert connection.execute(sa.select(chapters.c.optimization_status_id).where(chapters.c.id == 3)).scalar_one() == 2

            with pytest.raises(sa.exc.IntegrityError):
                connection.execute(sa.text("DELETE FROM chapter_optimization_status WHERE id = 1"))

            migration.downgrade()
            assert not sa.inspect(connection).has_table("chapter_optimization_status")
            assert sa.inspect(connection).get_foreign_keys("chapter") == []
            assert connection.execute(sa.select(chapters).order_by(chapters.c.id)).all() == [(1, 1), (2, 2), (3, 2)]
            assert sa.inspect(connection).get_check_constraints("chapter")[0]["name"] == "ck_chapter_optimization_status"

    engine.dispose()


def test_chapter_optimization_status_relationship():
    engine = sa.create_engine("sqlite://")
    BaseModel.metadata.create_all(engine, tables=[ChapterOptimizationStatus.__table__, Chapter.__table__])
    with Session(engine) as session:
        waiting = ChapterOptimizationStatus(id=1, name="WAITING")
        completed = ChapterOptimizationStatus(id=2, name="COMPLETED")
        session.add_all([waiting, completed])
        chapter = Chapter(chapter=1, creator_id=1, optimization_status=waiting)
        session.add(chapter)
        session.commit()
        assert chapter.optimization_status_id == 1
        assert chapter.optimization_status is waiting

        chapter.optimization_status = completed
        session.commit()
        session.expire_all()
        assert chapter.optimization_status_id == 2
        assert chapter.optimization_status.name == "COMPLETED"

        default_chapter = Chapter(chapter=2, creator_id=1)
        session.add(default_chapter)
        session.commit()
        assert default_chapter.optimization_status is completed

    engine.dispose()
