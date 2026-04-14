"""add system_settings table

Revision ID: 20260414_0005
Revises: 20260408_0004
Create Date: 2026-04-14
"""
from alembic import op
import sqlalchemy as sa


revision = "20260414_0005"
down_revision = "20260408_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "system_settings",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("heat_wave_active", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    # Insert the single seed row
    op.execute("INSERT INTO system_settings (id, heat_wave_active) VALUES (1, false)")


def downgrade() -> None:
    op.drop_table("system_settings")
