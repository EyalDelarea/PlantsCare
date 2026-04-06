from .test_api_read import seed_contract_data


def test_get_watering_events_returns_descending_events(client, db):
    seed_contract_data(db)

    response = client.get("/api/watering-events")

    assert response.status_code == 200
    body = response.json()
    assert [item["date"] for item in body] == ["2026-04-05", "2026-04-04"]
    assert body[0]["plant_name_he"] == "חרצית לבנה"
    assert body[0]["planter_name"] == "אדנית 1"


def test_create_watering_event_uses_plant_planter_relationship(client, db):
    seed_contract_data(db)

    response = client.post(
        "/api/watering-events",
        json={
            "date": "2026-04-07",
            "plant_id": 3,
            "watered": True,
            "until_runoff": True,
            "notes": "השקיה עמוקה עם נגר",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["plant_id"] == 3
    assert body["planter_id"] == 2
    assert body["plant_name_he"] == "ירקה"
    assert body["planter_name"] == "אדנית 2"
    assert body["until_runoff"] is True


def test_create_watering_event_rejects_mismatched_planter(client, db):
    seed_contract_data(db)

    response = client.post(
        "/api/watering-events",
        json={
            "date": "2026-04-07",
            "plant_id": 1,
            "planter_id": 2,
        },
    )

    assert response.status_code == 400
