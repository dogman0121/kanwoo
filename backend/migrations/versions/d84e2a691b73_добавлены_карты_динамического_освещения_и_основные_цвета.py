"""Добавлены карты динамического освещения и основные цвета."""

from alembic import op
import sqlalchemy as sa


revision = "d84e2a691b73"
down_revision = "f37f57bdf810"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("optimized_page", sa.Column("color_map", sa.LargeBinary(), nullable=True))
    op.add_column("chapter", sa.Column("background_color_map", sa.LargeBinary(), nullable=True))
    op.add_column("chapter", sa.Column("main_color", sa.String(7), nullable=True))
    op.add_column("translation", sa.Column("main_color", sa.String(7), nullable=True))


def downgrade():
    op.drop_column("translation", "main_color")
    op.drop_column("chapter", "main_color")
    op.drop_column("chapter", "background_color_map")
    op.drop_column("optimized_page", "color_map")
