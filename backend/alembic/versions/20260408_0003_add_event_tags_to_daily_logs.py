"""add event tags to daily logs

Revision ID: 20260408_0003
Revises: 20260408_0002
Create Date: 2026-04-08
"""
from alembic import op
import sqlalchemy as sa


revision = "20260408_0003"
down_revision = "20260408_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "daily_logs",
        sa.Column("event_tags", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
    )
    op.alter_column("daily_logs", "event_tags", server_default=None)


def downgrade() -> None:
    op.drop_column("daily_logs", "event_tags")
