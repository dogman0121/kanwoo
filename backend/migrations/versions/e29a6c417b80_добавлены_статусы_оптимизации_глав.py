"""Добавлены статусы оптимизации глав и связь с главами."""

from alembic import op
import sqlalchemy as sa


revision = "e29a6c417b80"
down_revision = "d84e2a691b73"
branch_labels = None
depends_on = None


def upgrade():
    statuses = op.create_table(
        "chapter_optimization_status",
        sa.Column("id", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.bulk_insert(statuses, [
        {"id": 1, "name": "WAITING"},
        {"id": 2, "name": "COMPLETED"},
    ])

    with op.batch_alter_table("chapter") as batch_op:
        batch_op.create_foreign_key(
            "fk_chapter_optimization_status", "chapter_optimization_status",
            ["optimization_status_id"], ["id"],
        )


def downgrade():
    with op.batch_alter_table("chapter") as batch_op:
        batch_op.drop_constraint("fk_chapter_optimization_status", type_="foreignkey")

    op.drop_table("chapter_optimization_status")
