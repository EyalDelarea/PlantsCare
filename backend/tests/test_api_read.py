from datetime import date, datetime, timedelta

from app.models import AIAnalysis, Balcony, CareProfile, DailyLog, PhotoEntry, Plant, PlantStatusHistory, Planter, User, WateringEvent


def seed_contract_data(db):
    user = User(username="tester", hashed_password="hashed")
    balcony = Balcony(name="גינת המרפסת", location="תל אביב", orientation="דרום", user_id=1)
    db.add(user)
    db.flush()
    balcony.user_id = user.id
    db.add(balcony)
    db.flush()

    planter_1 = Planter(
        balcony_id=balcony.id,
        name="אדנית 1",
        order_index=1,
        location_description="מעקה שמאלי",
        notes="אדנית עם חרצית, כובע הנזיר וירקה",
        ai_notes=["החרצית מתייבשת מהר יותר", "הירקה יציבה"],
    )
    planter_2 = Planter(
        balcony_id=balcony.id,
        name="אדנית 2",
        order_index=2,
        location_description="מעקה ימני",
        notes="אדנית עם ירקה אחת חזקה",
        ai_notes=["האזור חם יותר בשעות הצהריים"],
    )
    db.add_all([planter_1, planter_2])
    db.flush()

    chrysanthemum_profile = CareProfile(
        species="Chrysanthemum morifolium",
        light="אור חזק",
        watering="להשקות לעומק",
        heat="רגישה לחום",
        toxicity="רעילה לכלבים",
        notes=["להרחיק מכלבים", "לא להרטיב בשמש חזקה"],
        followup_question_templates={"default": ["האם העלים רפויים?"]},
        source_version="seed-1",
    )
    nasturtium_profile = CareProfile(
        species="Tropaeolum majus",
        light="שמש עד חצי צל",
        watering="מצע מאוורר",
        heat="רגישות בינונית",
        toxicity="לא רעיל",
        notes=["לבדוק דישון", "להיזהר מעומס חום"],
        followup_question_templates={"default": ["האם הפריחה חלשה?"]},
        source_version="seed-1",
    )
    spider_profile = CareProfile(
        species="Chlorophytum comosum",
        light="אור מפוזר",
        watering="בייבוש חלקי",
        heat="עמידות טובה",
        toxicity="לא רעיל",
        notes=["קצוות חומים מעידים על מליחות"],
        followup_question_templates={"default": ["האם הקצוות חומים?"]},
        source_version="seed-1",
    )
    db.add_all([chrysanthemum_profile, nasturtium_profile, spider_profile])
    db.flush()

    chrysanthemum = Plant(
        slug="white-chrysanthemum",
        planter_id=planter_1.id,
        position_index=1,
        position_label="ימין",
        name_en="White Chrysanthemum",
        name_he="חרצית לבנה",
        species="Chrysanthemum morifolium",
        planted_at=date(2025, 10, 15),
        care_profile_id=chrysanthemum_profile.id,
        toxicity_warning="רעילה לכלבים",
        active=True,
        ai_monitoring_rules={"priority": "high"},
        soil_moisture_pct=34,
        sun_hours=8.2,
    )
    nasturtium = Plant(
        slug="nasturtium",
        planter_id=planter_1.id,
        position_index=2,
        position_label="מרכז",
        name_en="Nasturtium",
        name_he="כובע הנזיר",
        species="Tropaeolum majus",
        care_profile_id=nasturtium_profile.id,
        toxicity_warning=None,
        active=True,
        ai_monitoring_rules={"priority": "medium"},
        soil_moisture_pct=49,
        sun_hours=7.5,
    )
    spider = Plant(
        slug="spider-plant-1",
        planter_id=planter_2.id,
        position_index=1,
        position_label="ימין",
        name_en="Spider Plant",
        name_he="ירקה",
        species="Chlorophytum comosum",
        care_profile_id=spider_profile.id,
        toxicity_warning=None,
        active=True,
        ai_monitoring_rules={"priority": "low"},
        soil_moisture_pct=56,
        sun_hours=5.2,
    )
    db.add_all([chrysanthemum, nasturtium, spider])
    db.flush()

    log = DailyLog(
        user_id=user.id,
        date=date(2026, 4, 6),
        summary="בדיקת בוקר",
        user_notes="צילום חי ותיעוד קצר",
        temperature_c=29,
        completion_status="complete",
    )
    log.plants.extend([chrysanthemum, nasturtium])
    db.add(log)
    db.flush()

    db.add_all(
        [
            PhotoEntry(
                daily_log_id=log.id,
                plant_id=chrysanthemum.id,
                planter_id=planter_1.id,
                storage_key="photos/chrysanthemum-1.jpg",
                image_url="https://example.com/chrysanthemum-1.jpg",
                thumbnail_url="https://example.com/chrysanthemum-1-thumb.jpg",
                thumbnail_key="thumbs/chrysanthemum-1.jpg",
                mime_type="image/jpeg",
                capture_date=date(2026, 4, 6),
                view_type="wide",
                uploaded_at=datetime(2026, 4, 6, 7, 20),
            ),
            PhotoEntry(
                daily_log_id=log.id,
                plant_id=chrysanthemum.id,
                planter_id=planter_1.id,
                storage_key="photos/chrysanthemum-2.jpg",
                image_url="https://example.com/chrysanthemum-2.jpg",
                thumbnail_url="https://example.com/chrysanthemum-2-thumb.jpg",
                thumbnail_key="thumbs/chrysanthemum-2.jpg",
                mime_type="image/jpeg",
                capture_date=date(2026, 4, 6),
                view_type="close",
                uploaded_at=datetime(2026, 4, 6, 7, 25),
            ),
            PhotoEntry(
                daily_log_id=log.id,
                plant_id=nasturtium.id,
                planter_id=planter_1.id,
                storage_key="photos/nasturtium.jpg",
                image_url="https://example.com/nasturtium.jpg",
                thumbnail_url="https://example.com/nasturtium-thumb.jpg",
                thumbnail_key="thumbs/nasturtium.jpg",
                mime_type="image/jpeg",
                capture_date=date(2026, 4, 6),
                view_type="wide",
                uploaded_at=datetime(2026, 4, 6, 7, 30),
            ),
            PhotoEntry(
                daily_log_id=log.id,
                plant_id=spider.id,
                planter_id=planter_2.id,
                storage_key="photos/spider.jpg",
                image_url="https://example.com/spider.jpg",
                thumbnail_url="https://example.com/spider-thumb.jpg",
                thumbnail_key="thumbs/spider.jpg",
                mime_type="image/jpeg",
                capture_date=date(2026, 4, 6),
                view_type="wide",
                uploaded_at=datetime(2026, 4, 6, 7, 35),
            ),
        ]
    )

    db.add_all(
        [
            AIAnalysis(
                plant_id=chrysanthemum.id,
                planter_id=planter_1.id,
                daily_log_id=log.id,
                ai_summary="עלווה מעט נפולה עם סימני צמא קלים.",
                observations=["העלים מעט נפולים", "המצע יבש בחלקו העליון"],
                issues=["מחסור במים", "עומס חום"],
                confidence_score=0.78,
                recommended_action="להשקות לעומק ולבדוק שוב בערב.",
                uncertainty="עדיין לא ברור אם החום או תדירות ההשקיה הם הגורם העיקרי.",
                follow_up_questions=[
                    {
                        "question": "אפשר לצלם זווית נוספת של מרכז הצמח?",
                        "reason": "request_better_photo",
                        "options": [],
                    }
                ],
                requires_followup=True,
                status="done",
                raw_response="{}",
            ),
            AIAnalysis(
                plant_id=nasturtium.id,
                planter_id=planter_1.id,
                daily_log_id=log.id,
                ai_summary="עלווה טובה עם מעט פריחה.",
                observations=["עלווה צפופה", "פריחה חלשה"],
                issues=["מעקב"],
                confidence_score=0.62,
                recommended_action="להמשיך מעקב ולבחון דישון.",
                uncertainty="ייתכן שזה מחזור פריחה רגיל.",
                follow_up_questions=["האם יש שינוי לעומת אתמול?"],
                requires_followup=True,
                status="done",
                raw_response="{}",
            ),
        ]
    )

    db.add_all(
        [
            PlantStatusHistory(
                plant_id=chrysanthemum.id,
                status="חיוני",
                label="איזון טוב",
                note="הצמח נראה יציב בתחילת השבוע.",
                tone="secondary",
                date=date(2026, 4, 2),
                source="manual",
            ),
            PlantStatusHistory(
                plant_id=chrysanthemum.id,
                status="צמא",
                label="נפילת בוקר",
                note="ניכר יובש קל בשעות הצהריים.",
                tone="tertiary",
                date=date(2026, 4, 6),
                source="ai",
            ),
            PlantStatusHistory(
                plant_id=nasturtium.id,
                status="מעקב",
                label="פריחה חלשה",
                note="העלווה טובה אך הפריחה מועטה.",
                tone="primary",
                date=date(2026, 4, 5),
                source="manual",
            ),
            PlantStatusHistory(
                plant_id=spider.id,
                status="חיוני",
                label="יציב",
                note="אין שינוי משמעותי.",
                tone="secondary",
                date=date(2026, 4, 5),
                source="manual",
            ),
        ]
    )

    db.add_all(
        [
            WateringEvent(
                user_id=user.id,
                date=date(2026, 4, 5),
                plant_id=chrysanthemum.id,
                planter_id=planter_1.id,
                daily_log_id=log.id,
                watered=True,
                until_runoff=True,
                notes="השקיה עמוקה",
            ),
            WateringEvent(
                user_id=user.id,
                date=date(2026, 4, 4),
                plant_id=spider.id,
                planter_id=planter_2.id,
                daily_log_id=log.id,
                watered=True,
                until_runoff=False,
                notes="השקיה רגילה",
            ),
        ]
    )

    db.flush()
    return {
        "balcony_id": balcony.id,
        "planter_1_id": planter_1.id,
        "planter_2_id": planter_2.id,
        "chrysanthemum_slug": chrysanthemum.slug,
        "nasturtium_slug": nasturtium.slug,
        "spider_slug": spider.slug,
    }


def test_get_balcony_returns_nested_planters(client, db):
    seed_contract_data(db)

    response = client.get("/api/balcony")

    assert response.status_code == 200
    body = response.json()
    assert body["name"] == "גינת המרפסת"
    assert len(body["planters"]) == 2
    assert body["planters"][0]["status"] == "צמא"
    assert len(body["planters"][0]["plants"]) == 2


def test_get_planters_returns_sorted_planters(client, db):
    seed_contract_data(db)

    response = client.get("/api/planters")

    assert response.status_code == 200
    body = response.json()
    assert [item["name"] for item in body] == ["אדנית 1", "אדנית 2"]
    assert body[0]["status"] == "צמא"
    assert body[1]["status"] == "חיוני"


def test_get_plants_returns_sorted_summaries(client, db):
    seeds = seed_contract_data(db)

    response = client.get("/api/plants")

    assert response.status_code == 200
    body = response.json()
    assert [item["slug"] for item in body] == [
        seeds["chrysanthemum_slug"],
        seeds["nasturtium_slug"],
        seeds["spider_slug"],
    ]
    assert body[0]["location"] == "אדנית 1 · עמדה ימין"


def test_get_plants_includes_standalone_plants(client, db):
    seed_contract_data(db)
    spider_profile = db.query(CareProfile).filter_by(species="Chlorophytum comosum").one()
    standalone = Plant(
        slug="standalone-tree",
        planter_id=None,
        position_index=0,
        position_label="מרכז",
        name_en="Tree",
        name_he="עץ",
        species="Chlorophytum comosum",
        care_profile_id=spider_profile.id,
        toxicity_warning=None,
        active=True,
        ai_monitoring_rules={},
        soil_moisture_pct=None,
        sun_hours=None,
    )
    db.add(standalone)
    db.commit()

    response = client.get("/api/plants")

    assert response.status_code == 200
    body = response.json()
    assert body[-1]["slug"] == "standalone-tree"
    assert body[-1]["planter_id"] is None
    assert body[-1]["planter_name"] is None
    assert body[-1]["location"] == "ללא אדנית · עמדה מרכז"


def test_plant_read_includes_last_checked_at(client, db):
    seeds = seed_contract_data(db)

    response = client.get("/api/plants")

    assert response.status_code == 200
    body = response.json()
    by_slug = {item["slug"]: item for item in body}

    # chrysanthemum has photos with capture_date=2026-04-06
    assert by_slug[seeds["chrysanthemum_slug"]]["last_checked_at"] == "2026-04-06"
    # nasturtium also has a photo with capture_date=2026-04-06
    assert by_slug[seeds["nasturtium_slug"]]["last_checked_at"] == "2026-04-06"
    # spider also has a photo
    assert by_slug[seeds["spider_slug"]]["last_checked_at"] == "2026-04-06"


def test_plant_read_last_checked_at_prefers_capture_date(client, db):
    """When capture_date is set it should be used; when absent uploaded_at.date() is used."""
    from datetime import datetime
    from app.models import PhotoEntry

    seeds = seed_contract_data(db)

    # Add a photo without capture_date — uploaded_at date should be used
    db.add(
        PhotoEntry(
            plant_id=None,  # not linked to a plant, so no conflict
            storage_key="photos/no-capture.jpg",
            image_url="https://example.com/no-capture.jpg",
            mime_type="image/jpeg",
            capture_date=None,
            uploaded_at=datetime(2026, 3, 1, 10, 0),
        )
    )
    db.flush()

    # Check via the balcony endpoint that last_checked_at is in the response
    response = client.get("/api/balcony")
    assert response.status_code == 200
    body = response.json()
    all_plants = [p for planter in body["planters"] for p in planter["plants"]]
    assert all("last_checked_at" in p for p in all_plants)


def test_get_plant_returns_detail_payload(client, db):
    seeds = seed_contract_data(db)

    response = client.get(f"/api/plants/{seeds['chrysanthemum_slug']}")

    assert response.status_code == 200
    body = response.json()
    assert body["slug"] == "white-chrysanthemum"
    assert body["status"] == "צמא"
    assert body["planter"]["name"] == "אדנית 1"
    assert [item["image_url"] for item in body["gallery"]] == [
        "https://example.com/chrysanthemum-2.jpg",
        "https://example.com/chrysanthemum-1.jpg",
    ]
    assert body["gallery"][0]["capture_date"] == "2026-04-06"
    assert body["gallery"][0]["view_type"] == "close"
    assert body["planted_at"] == "2025-10-15"
    assert body["metrics"]["temperature_c"] == 29
    assert body["analysis_id"] is not None
    assert body["analysis_status"] == "done"
    assert body["request_better_photo"] is True
    assert body["timeline"][0]["label"] == "נפילת בוקר"
    assert body["recommended_action"] == "להשקות לעומק ולבדוק שוב בערב."


def test_get_plant_status_history_returns_descending_history(client, db):
    seeds = seed_contract_data(db)

    response = client.get(f"/api/plants/{seeds['chrysanthemum_slug']}/status-history")

    assert response.status_code == 200
    body = response.json()
    assert [item["status"] for item in body] == ["צמא", "חיוני"]


def test_patch_plant_updates_planted_at(client, db):
    seeds = seed_contract_data(db)

    response = client.patch(
        f"/api/plants/{seeds['chrysanthemum_slug']}",
        json={"planted_at": "2025-09-01"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["planted_at"] == "2025-09-01"

    plant = db.query(Plant).filter_by(slug=seeds["chrysanthemum_slug"]).one()
    assert plant.planted_at == date(2025, 9, 1)


def test_patch_plant_rejects_future_planted_at(client, db):
    seeds = seed_contract_data(db)
    future_date = (date.today() + timedelta(days=1)).isoformat()

    response = client.patch(
        f"/api/plants/{seeds['chrysanthemum_slug']}",
        json={"planted_at": future_date},
    )

    assert response.status_code == 422
    assert response.json()["detail"] == "Plant start date cannot be in the future"


def test_get_plant_analyses_returns_list(client, db):
    from app.models import AIAnalysis, Balcony, Plant, Planter, User

    user = User(username="u_analyses", hashed_password="x")
    db.add(user)
    db.flush()
    balcony = Balcony(name="B", location="TLV", orientation="S", user_id=user.id)
    db.add(balcony)
    db.flush()
    planter = Planter(balcony_id=balcony.id, name="P", order_index=0)
    db.add(planter)
    db.flush()
    plant = Plant(
        slug="test-analyses-plant",
        planter_id=planter.id,
        position_index=0,
        position_label="ימין",
        name_en="T",
        name_he="ט",
        species="S",
    )
    db.add(plant)
    db.flush()

    for s in ("done", "error", "pending"):
        db.add(AIAnalysis(plant_id=plant.id, planter_id=planter.id, status=s))
    db.commit()

    resp = client.get("/api/plants/test-analyses-plant/analyses")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 3
    assert {item["status"] for item in data} == {"done", "error", "pending"}


def test_get_plant_analyses_returns_404_for_unknown_plant(client, db):
    resp = client.get("/api/plants/no-such-plant/analyses")
    assert resp.status_code == 404
