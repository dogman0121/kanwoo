import importlib.util
from io import StringIO
from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations


def load_migration():
    path = Path(__file__).parents[3] / "migrations/versions/71e63b9a2201_добавлены_лайки_и_комментарии_постов.py"
    spec = importlib.util.spec_from_file_location("posts_migration", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_postgresql_migration_widens_text_and_enforces_unique_likes():
    output = StringIO()
    context = MigrationContext.configure(dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output})
    with Operations.context(context):
        load_migration().upgrade()
    sql = output.getvalue()
    assert "ALTER COLUMN text TYPE TEXT USING text::text" in sql
    assert "PRIMARY KEY (post_id, profile_id)" in sql
    assert "CREATE TABLE post_vote" in sql
    assert "vote INTEGER DEFAULT '1' NOT NULL" in sql
    assert "CONSTRAINT ck_post_vote_vote CHECK (vote IN (-1, 1))" in sql
    assert "UNIQUE (comment_id)" in sql
    assert "CREATE INDEX" not in sql


def test_downgrade_preserves_published_text():
    output = StringIO()
    context = MigrationContext.configure(dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output})
    with Operations.context(context):
        load_migration().downgrade()
    sql = output.getvalue()
    assert "DROP TABLE post_vote" in sql
    assert "DROP TABLE post_comment" in sql
    assert "ALTER COLUMN" not in sql
    assert "DROP INDEX" not in sql
