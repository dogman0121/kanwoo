"""Добавлены лайки, дизлайки и комментарии постов, текст поста переведён в TEXT.

Revision ID: 71e63b9a2201
Revises: 037f99bebce0
"""
from alembic import op
import sqlalchemy as sa

revision = '71e63b9a2201'
down_revision = '037f99bebce0'
branch_labels = None
depends_on = None


def upgrade():
    op.alter_column('post', 'text', existing_type=sa.Integer(), type_=sa.Text(),
                    existing_nullable=False, postgresql_using='text::text')
    op.create_table(
        'post_vote',
        sa.Column('post_id', sa.Integer(), sa.ForeignKey('post.id'), primary_key=True),
        sa.Column('profile_id', sa.Integer(), sa.ForeignKey('profile.id'), primary_key=True),
        sa.Column('vote', sa.Integer(), nullable=False, server_default='1'),
        sa.CheckConstraint('vote IN (-1, 1)', name='ck_post_vote_vote'),
    )
    op.create_table(
        'post_comment',
        sa.Column('post_id', sa.Integer(), sa.ForeignKey('post.id'), primary_key=True),
        sa.Column('comment_id', sa.Integer(), sa.ForeignKey('comment.id', ondelete='CASCADE'), primary_key=True),
        sa.UniqueConstraint('comment_id', name='uq_post_comment_comment_id'),
    )


def downgrade():
    op.drop_table('post_comment')
    op.drop_table('post_vote')
    # Сохраняем TEXT: произвольный текст публикаций нельзя преобразовать
    # обратно в INTEGER без потери данных. Предыдущий код может читать TEXT.
