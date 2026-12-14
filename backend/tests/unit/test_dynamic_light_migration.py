import importlib.util
from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations
import sqlalchemy as sa


def test_dynamic_light_migration_preserves_existing_rows_and_can_be_reversed():
    migration_path = next((Path(__file__).parents[2] / "migrations" / "versions").glob("d84e2a691b73_*.py"))
    spec = importlib.util.spec_from_file_location("dynamic_light_migration", migration_path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    engine = sa.create_engine("sqlite://")

    with engine.begin() as connection:
        metadata = sa.MetaData()
        for name in ("chapter", "translation", "optimized_page"):
            table = sa.Table(name, metadata, sa.Column("id", sa.Integer, primary_key=True))
            table.create(connection)
            connection.execute(table.insert().values(id=1))

        with Operations.context(MigrationContext.configure(connection)):
            migration.upgrade()
            assert connection.execute(sa.text("SELECT main_color, background_color_map FROM chapter")).one() == (None, None)
            assert connection.execute(sa.text("SELECT main_color FROM translation")).scalar() is None
            assert connection.execute(sa.text("SELECT color_map FROM optimized_page")).scalar() is None

            migration.downgrade()

        for name in ("chapter", "translation", "optimized_page"):
            assert [column["name"] for column in sa.inspect(connection).get_columns(name)] == ["id"]
            assert connection.execute(sa.text(f"SELECT id FROM {name}")).scalar() == 1

    engine.dispose()
