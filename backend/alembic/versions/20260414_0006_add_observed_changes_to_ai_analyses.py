"""add observed_changes to ai_analyses

Revision ID: 20260414_0006
Revises: 20260414_0005
Create Date: 2026-04-14
"""
from alembic import op
import sqlalchemy as sa


revision = "20260414_0006"
down_revision = "20260414_0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "ai_analyses",
        sa.Column("observed_changes", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("ai_analyses", "observed_changes")
