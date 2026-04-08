from datetime import date

from app.models import DailyLog

from .test_api_read import seed_contract_data


def test_get_logs_returns_descending_logs(client, db):
    seeds = seed_contract_data(db)
    db.add_all(
        [
            DailyLog(
                user_id=1,
                date=date(2026, 4, 5),
                summary="בדיקת ערב",
                completion_status="complete",
            ),
            DailyLog(
                user_id=1,
                date=date(2026, 4, 3),
                summary="בדיקה קצרה",
                completion_status="draft",
            ),
        ]
    )
    db.commit()

    response = client.get("/api/logs")

    assert response.status_code == 200
    body = response.json()
    assert [item["date"] for item in body] == ["2026-04-06", "2026-04-05", "2026-04-03"]
    assert body[0]["plants"][0]["slug"] == seeds["chrysanthemum_slug"]
    assert body[0]["photo_count"] == 4


def test_get_log_returns_log_detail(client, db):
    seed_contract_data(db)

    response = client.get("/api/logs/1")

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == 1
    assert body["summary"] == "בדיקת בוקר"
    assert len(body["watering_events"]) == 2
    assert body["plants"][0]["name_he"] == "חרצית לבנה"
    assert body["event_tags"] == []
    assert body["photo_urls"][0] == "https://example.com/spider-thumb.jpg"


def test_create_and_update_log(client, db):
    seeds = seed_contract_data(db)

    create_response = client.post(
        "/api/logs",
        json={
            "date": "2026-04-07",
            "summary": "בדיקת ערב",
            "user_notes": "צילום מהיר לפני השקיעה",
            "event_tags": ["fertilized", "pruned"],
            "temperature_c": 27,
            "completion_status": "draft",
            "plant_ids": [1, 3],
        },
    )

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["date"] == "2026-04-07"
    assert created["summary"] == "בדיקת ערב"
    assert created["event_tags"] == ["fertilized", "pruned"]
    assert [plant["slug"] for plant in created["plants"]] == [
        seeds["chrysanthemum_slug"],
        seeds["spider_slug"],
    ]

    update_response = client.patch(
        f"/api/logs/{created['id']}",
        json={
            "summary": "בדיקת ערב מעודכנת",
            "event_tags": ["repotted"],
            "completion_status": "complete",
            "plant_ids": [2],
        },
    )

    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["summary"] == "בדיקת ערב מעודכנת"
    assert updated["event_tags"] == ["repotted"]
    assert updated["completion_status"] == "complete"
    assert [plant["slug"] for plant in updated["plants"]] == [seeds["nasturtium_slug"]]


def test_patch_log_not_found(client, db):
    seed_contract_data(db)

    response = client.patch(
        "/api/logs/999",
        json={"summary": "does not exist"},
    )

    assert response.status_code == 404
