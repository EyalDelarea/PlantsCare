"""make plants planter_id nullable

Revision ID: 20260414_0007
Revises: 20260414_0006
Create Date: 2026-04-14 20:30:00.000000
"""

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "20260414_0007"
down_revision = "20260414_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column(
        "plants",
        "planter_id",
        existing_type=sa.Integer(),
        nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "plants",
        "planter_id",
        existing_type=sa.Integer(),
        nullable=False,
    )
