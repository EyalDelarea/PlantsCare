from __future__ import annotations

from app.models import AIAnalysis, Balcony, Planter, Plant, User
from app.tasks import analysis as analysis_tasks


def _seed(db) -> AIAnalysis:
    user = User(username="test", hashed_password="x")
    db.add(user)
    db.flush()

    balcony = Balcony(name="B", location="TLV", orientation="S", user_id=user.id)
    db.add(balcony)
    db.flush()

    planter = Planter(balcony_id=balcony.id, name="P1", order_index=0)
    db.add(planter)
    db.flush()

    plant = Plant(
        slug="test-plant",
        planter_id=planter.id,
        position_index=0,
        position_label="ימין",
        name_en="Test",
        name_he="בדיקה",
        species="Test",
    )
    db.add(plant)
    db.flush()

    analysis = AIAnalysis(
        plant_id=plant.id,
        planter_id=planter.id,
        status="done",
        ai_summary="Plant is healthy",
        observations=["Green"],
        issues=[],
        confidence_score=0.9,
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)
    return analysis


def test_get_analysis_returns_data(client, db):
    analysis = _seed(db)

    response = client.get(f"/api/analyses/{analysis.id}")

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == analysis.id
    assert data["status"] == "done"
    assert data["ai_summary"] == "Plant is healthy"
    assert data["confidence"] == 0.9


def test_get_analysis_404(client, db):
    response = client.get("/api/analyses/99999")

    assert response.status_code == 404


def test_retry_analysis_resets_to_pending(client, db, monkeypatch):
    analysis = _seed(db)
    analysis.status = "error"
    db.commit()

    dispatched: list[int] = []
    monkeypatch.setattr(analysis_tasks.run_analysis, "delay", lambda analysis_id: dispatched.append(analysis_id))

    response = client.post(f"/api/analyses/{analysis.id}/retry")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "pending"
    assert dispatched == [analysis.id]

    db.refresh(analysis)
    assert analysis.status == "pending"


def test_retry_analysis_404(client, db):
    response = client.post("/api/analyses/99999/retry")

    assert response.status_code == 404
