from sqlalchemy import inspect

from app.models import User, Planter, Plant, AIAnalysis, FollowupAnswer, PlantStatusHistory

def test_models_importable():
    assert User.__tablename__ == "users"
    assert Planter.__tablename__ == "planters"
    assert Plant.__tablename__ == "plants"
    assert AIAnalysis.__tablename__ == "ai_analyses"
    assert FollowupAnswer.__tablename__ == "followup_answers"
    assert PlantStatusHistory.__tablename__ == "plant_status_history"


def test_schema_matches_current_frontend_contract(db):
    inspector = inspect(db.bind)

    assert "daily_log_plants" in inspector.get_table_names()
    assert "analysis_photos" in inspector.get_table_names()

    plant_columns = {column["name"] for column in inspector.get_columns("plants")}
    assert {"slug", "position_label", "soil_moisture_pct", "sun_hours"} <= plant_columns

    planter_columns = {column["name"] for column in inspector.get_columns("planters")}
    assert {"ai_notes"} <= planter_columns

    care_profile_columns = {
        column["name"] for column in inspector.get_columns("care_profiles")
    }
    assert {"light", "watering", "heat", "toxicity", "notes"} <= care_profile_columns

    analysis_columns = {column["name"] for column in inspector.get_columns("ai_analyses")}
    assert {
        "ai_summary",
        "observations",
        "issues",
        "recommended_action",
        "uncertainty",
        "follow_up_questions",
    } <= analysis_columns

    history_columns = {
        column["name"] for column in inspector.get_columns("plant_status_history")
    }
    assert {"label", "note", "tone"} <= history_columns
