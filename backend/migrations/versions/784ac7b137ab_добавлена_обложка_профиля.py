"""Добавлены обложка профиля и порядок ссылок."""
from alembic import op
import sqlalchemy as sa

revision = "784ac7b137ab"
down_revision = "a9fe08bc94c8"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "profile_cover",
        sa.Column("uuid", sa.String(), primary_key=True),
        sa.Column("file_uuid", sa.String(), sa.ForeignKey("file.uuid"), nullable=False),
        sa.Column("is_deleted", sa.Boolean(), nullable=True),
    )
    op.add_column("profile", sa.Column("cover_uuid", sa.String(), nullable=True))
    op.create_foreign_key("fk_profile_cover", "profile", "profile_cover",
                          ["cover_uuid"], ["uuid"], ondelete="SET NULL")
    op.add_column("profile_link", sa.Column("position", sa.Integer(), nullable=True))
    op.execute("""
        WITH ordered_links AS (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY profile_id ORDER BY id) - 1 AS position
            FROM profile_link
        )
        UPDATE profile_link
        SET position = ordered_links.position
        FROM ordered_links
        WHERE profile_link.id = ordered_links.id
    """)
    op.alter_column("profile_link", "position", nullable=False)


def downgrade():
    op.drop_column("profile_link", "position")
    op.drop_constraint("fk_profile_cover", "profile", type_="foreignkey")
    op.drop_column("profile", "cover_uuid")
    op.drop_table("profile_cover")
