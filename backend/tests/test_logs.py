from datetime import date

from app.models import DailyLog, PhotoEntry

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


def test_create_log_links_orphan_photo_entries(client, db):
    seed_contract_data(db)
    orphan_photo = PhotoEntry(
        daily_log_id=None,
        plant_id=1,
        planter_id=1,
        storage_key="photos/orphan-before-finalize.jpg",
        image_url="https://example.com/orphan-before-finalize.jpg",
        thumbnail_url="https://example.com/orphan-before-finalize-thumb.jpg",
        thumbnail_key="thumbs/orphan-before-finalize.jpg",
        mime_type="image/jpeg",
        capture_date=date(2026, 4, 7),
        view_type="review",
    )
    db.add(orphan_photo)
    db.commit()
    db.refresh(orphan_photo)
    assert orphan_photo.daily_log_id is None

    create_response = client.post(
        "/api/logs",
        json={
            "date": "2026-04-07",
            "summary": "בדיקה עם צילום יתום",
            "completion_status": "done",
            "plant_ids": [1],
            "photo_ids": [orphan_photo.id],
        },
    )

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["photo_count"] == 1
    assert len(created["photo_urls"]) == 1

    db.refresh(orphan_photo)
    assert orphan_photo.daily_log_id == created["id"]


def test_update_log_links_orphan_photo_entries(client, db):
    seed_contract_data(db)
    create_response = client.post(
        "/api/logs",
        json={
            "date": "2026-04-08",
            "summary": "טיוטה ללא תמונות",
            "completion_status": "draft",
            "plant_ids": [1],
        },
    )
    assert create_response.status_code == 201
    log_id = create_response.json()["id"]

    orphan_photo = PhotoEntry(
        daily_log_id=None,
        plant_id=1,
        planter_id=1,
        storage_key="photos/orphan-link-update.jpg",
        image_url="https://example.com/orphan-link-update.jpg",
        thumbnail_url="https://example.com/orphan-link-update-thumb.jpg",
        thumbnail_key="thumbs/orphan-link-update.jpg",
        mime_type="image/jpeg",
        capture_date=date(2026, 4, 8),
        view_type="review",
    )
    db.add(orphan_photo)
    db.commit()
    db.refresh(orphan_photo)

    update_response = client.patch(
        f"/api/logs/{log_id}",
        json={"photo_ids": [orphan_photo.id], "completion_status": "done"},
    )
    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["photo_count"] == 1
    assert len(updated["photo_urls"]) == 1

    db.refresh(orphan_photo)
    assert orphan_photo.daily_log_id == log_id
