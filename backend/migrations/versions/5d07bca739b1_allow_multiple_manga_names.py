"""Allow multiple alternative names per manga."""

from alembic import op
import sqlalchemy as sa


revision = "5d07bca739b1"
down_revision = "6930aef4f8ec"
branch_labels = None
depends_on = None

TABLE = "manga_name_translation"
PRIMARY_KEY = "manga_name_translation_pkey"


def upgrade():
    op.add_column(TABLE, sa.Column("position", sa.Integer(), server_default="0", nullable=False))
    op.drop_constraint(PRIMARY_KEY, TABLE, type_="primary")
    op.create_primary_key(PRIMARY_KEY, TABLE, ["manga_id", "position"])


def downgrade():
    op.drop_constraint(PRIMARY_KEY, TABLE, type_="primary")
    op.create_primary_key(PRIMARY_KEY, TABLE, ["manga_id"])
    op.drop_column(TABLE, "position")
