"""add care_warning to plants

Revision ID: 20260408_0004
Revises: 20260408_0003
Create Date: 2026-04-08
"""
from alembic import op
import sqlalchemy as sa


revision = "20260408_0004"
down_revision = "20260408_0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "plants",
        sa.Column("care_warning", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("plants", "care_warning")
