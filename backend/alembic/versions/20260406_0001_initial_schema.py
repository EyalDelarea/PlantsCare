"""initial schema

Revision ID: 20260406_0001
Revises: None
Create Date: 2026-04-06
"""
from alembic import op
import sqlalchemy as sa


revision = "20260406_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("username", sa.String(length=64), nullable=False),
        sa.Column("hashed_password", sa.String(length=128), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.UniqueConstraint("username", name="uq_users_username"),
    )

    op.create_table(
        "balconies",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("location", sa.String(length=128), nullable=False),
        sa.Column("orientation", sa.String(length=64), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
    )

    op.create_table(
        "care_profiles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("species", sa.String(length=128), nullable=False),
        sa.Column("light", sa.String(length=128)),
        sa.Column("watering", sa.Text()),
        sa.Column("heat", sa.String(length=128)),
        sa.Column("toxicity", sa.String(length=128)),
        sa.Column("notes", sa.JSON()),
        sa.Column("followup_question_templates", sa.JSON()),
        sa.Column("source_version", sa.String(length=32)),
        sa.UniqueConstraint("species", name="uq_care_profiles_species"),
    )

    op.create_table(
        "planters",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("balcony_id", sa.Integer(), sa.ForeignKey("balconies.id"), nullable=False),
        sa.Column("name", sa.String(length=128), nullable=False),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.Column("location_description", sa.Text()),
        sa.Column("notes", sa.Text()),
        sa.Column("ai_notes", sa.JSON()),
    )

    op.create_table(
        "plants",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("slug", sa.String(length=128), nullable=False),
        sa.Column("planter_id", sa.Integer(), sa.ForeignKey("planters.id"), nullable=False),
        sa.Column("position_index", sa.Integer(), nullable=False),
        sa.Column("position_label", sa.String(length=32), nullable=False, server_default="ימין"),
        sa.Column("name_en", sa.String(length=128), nullable=False),
        sa.Column("name_he", sa.String(length=128), nullable=False),
        sa.Column("species", sa.String(length=128), nullable=False),
        sa.Column("care_profile_id", sa.Integer(), sa.ForeignKey("care_profiles.id")),
        sa.Column("toxicity_warning", sa.Text()),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("ai_monitoring_rules", sa.JSON()),
        sa.Column("soil_moisture_pct", sa.Integer()),
        sa.Column("sun_hours", sa.Float()),
        sa.UniqueConstraint("slug", name="uq_plants_slug"),
    )
    op.create_index("ix_plants_slug", "plants", ["slug"], unique=True)

    op.create_table(
        "daily_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("summary", sa.Text()),
        sa.Column("user_notes", sa.Text()),
        sa.Column("temperature_c", sa.Integer()),
        sa.Column("completion_status", sa.String(length=32), nullable=False, server_default="draft"),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )

    op.create_table(
        "daily_log_plants",
        sa.Column("daily_log_id", sa.Integer(), sa.ForeignKey("daily_logs.id"), primary_key=True),
        sa.Column("plant_id", sa.Integer(), sa.ForeignKey("plants.id"), primary_key=True),
    )

    op.create_table(
        "photo_entries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("daily_log_id", sa.Integer(), sa.ForeignKey("daily_logs.id")),
        sa.Column("plant_id", sa.Integer(), sa.ForeignKey("plants.id")),
        sa.Column("planter_id", sa.Integer(), sa.ForeignKey("planters.id")),
        sa.Column("storage_key", sa.String(length=256), nullable=False),
        sa.Column("image_url", sa.Text()),
        sa.Column("thumbnail_url", sa.Text()),
        sa.Column("thumbnail_key", sa.String(length=256)),
        sa.Column("mime_type", sa.String(length=64), nullable=False),
        sa.Column("capture_date", sa.Date()),
        sa.Column("view_type", sa.String(length=32)),
        sa.Column("uploaded_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )

    op.create_table(
        "watering_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("plant_id", sa.Integer(), sa.ForeignKey("plants.id")),
        sa.Column("planter_id", sa.Integer(), sa.ForeignKey("planters.id")),
        sa.Column("daily_log_id", sa.Integer(), sa.ForeignKey("daily_logs.id")),
        sa.Column("watered", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("until_runoff", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("notes", sa.Text()),
    )

    op.create_table(
        "ai_analyses",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("daily_log_id", sa.Integer(), sa.ForeignKey("daily_logs.id")),
        sa.Column("plant_id", sa.Integer(), sa.ForeignKey("plants.id")),
        sa.Column("planter_id", sa.Integer(), sa.ForeignKey("planters.id")),
        sa.Column("ai_summary", sa.Text()),
        sa.Column("observations", sa.JSON()),
        sa.Column("issues", sa.JSON()),
        sa.Column("confidence_score", sa.Float()),
        sa.Column("recommended_action", sa.Text()),
        sa.Column("uncertainty", sa.Text()),
        sa.Column("follow_up_questions", sa.JSON()),
        sa.Column("requires_followup", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("raw_response", sa.Text()),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )

    op.create_table(
        "analysis_photos",
        sa.Column("analysis_id", sa.Integer(), sa.ForeignKey("ai_analyses.id"), primary_key=True),
        sa.Column("photo_entry_id", sa.Integer(), sa.ForeignKey("photo_entries.id"), primary_key=True),
    )

    op.create_table(
        "followup_answers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("analysis_id", sa.Integer(), sa.ForeignKey("ai_analyses.id"), nullable=False),
        sa.Column("question_text", sa.Text(), nullable=False),
        sa.Column("answer_text", sa.Text(), nullable=False),
        sa.Column("answered_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )

    op.create_table(
        "plant_status_history",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("plant_id", sa.Integer(), sa.ForeignKey("plants.id"), nullable=False),
        sa.Column("status", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=128)),
        sa.Column("note", sa.Text()),
        sa.Column("tone", sa.String(length=32)),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("source", sa.String(length=16), nullable=False, server_default="manual"),
    )

    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("type", sa.String(length=64), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("read", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("plant_status_history")
    op.drop_table("followup_answers")
    op.drop_table("analysis_photos")
    op.drop_table("ai_analyses")
    op.drop_table("watering_events")
    op.drop_table("photo_entries")
    op.drop_table("daily_log_plants")
    op.drop_table("daily_logs")
    op.drop_index("ix_plants_slug", table_name="plants")
    op.drop_table("plants")
    op.drop_table("planters")
    op.drop_table("care_profiles")
    op.drop_table("balconies")
    op.drop_table("users")
