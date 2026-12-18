from importlib import import_module

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import text

from kanwoo import db


def test_cover_migration_preserves_existing_profiles(app, monkeypatch):
    migration = import_module("migrations.versions.784ac7b137ab_добавлена_обложка_профиля")
    with app.app_context(), db.engine.connect() as connection:
        # Keep the migration and its rollback separate from the application's tables.
        connection.execute(text("CREATE SCHEMA cover_migration_test"))
        connection.execute(text("SET LOCAL search_path TO cover_migration_test"))
        connection.execute(text("CREATE TABLE file (uuid varchar PRIMARY KEY)"))
        connection.execute(text("CREATE TABLE profile (id integer PRIMARY KEY, name varchar)"))
        connection.execute(text("CREATE TABLE profile_link (id integer PRIMARY KEY, profile_id integer)"))
        connection.execute(text("INSERT INTO profile VALUES (1, 'Existing')"))
        connection.execute(text("INSERT INTO profile_link VALUES (12, 1), (10, 1), (11, 2)"))
        monkeypatch.setattr(migration, "op", Operations(MigrationContext.configure(connection)))
        migration.upgrade()
        assert connection.execute(text("SELECT * FROM profile")).one() == (1, "Existing", None)
        assert connection.execute(text("SELECT id, position FROM profile_link ORDER BY id")).all() == [
            (10, 0), (11, 0), (12, 1),
        ]
        migration.downgrade()
        assert connection.execute(text("SELECT * FROM profile")).one() == (1, "Existing")
        assert connection.execute(text("SELECT * FROM profile_link ORDER BY id")).all() == [
            (10, 1), (11, 2), (12, 1),
        ]
