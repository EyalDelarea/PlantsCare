from app.models import User, Planter, Plant, AIAnalysis, FollowupAnswer, PlantStatusHistory

def test_models_importable():
    assert User.__tablename__ == "users"
    assert Planter.__tablename__ == "planters"
    assert Plant.__tablename__ == "plants"
    assert AIAnalysis.__tablename__ == "ai_analyses"
    assert FollowupAnswer.__tablename__ == "followup_answers"
    assert PlantStatusHistory.__tablename__ == "plant_status_history"
