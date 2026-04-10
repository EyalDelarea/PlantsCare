from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
import os
from pathlib import Path
import sys

from sqlalchemy import delete, text

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from app.database import SessionLocal  # noqa: E402
from app.models import (  # noqa: E402
    AIAnalysis,
    Balcony,
    CareProfile,
    DailyLog,
    FollowupAnswer,
    Notification,
    PhotoEntry,
    Plant,
    PlantStatusHistory,
    Planter,
    User,
    WateringEvent,
    analysis_photos,
    daily_log_plants,
)
from app.security import get_password_hash  # noqa: E402

DEFAULT_USERNAME = os.getenv("SEED_USERNAME", "admin")
DEFAULT_PASSWORD = os.getenv("SEED_PASSWORD", "balcony123")


@dataclass(frozen=True)
class CareProfileSeed:
    species: str
    light: str
    watering: str
    heat: str
    toxicity: str
    notes: list[str]


@dataclass(frozen=True)
class PlantSeed:
    id: int
    slug: str
    planter_id: int
    position_index: int
    position_label: str
    name_en: str
    name_he: str
    species: str
    care_profile_species: str
    toxicity_warning: str | None
    care_warning: str | None
    soil_moisture_pct: int | None
    sun_hours: float | None


def clear_existing_data(session) -> None:
    session.execute(delete(analysis_photos))
    session.execute(delete(daily_log_plants))
    session.execute(delete(FollowupAnswer))
    session.execute(delete(PlantStatusHistory))
    session.execute(delete(AIAnalysis))
    session.execute(delete(PhotoEntry))
    session.execute(delete(WateringEvent))
    session.execute(delete(DailyLog))
    session.execute(delete(Plant))
    session.execute(delete(Planter))
    session.execute(delete(CareProfile))
    session.execute(delete(Balcony))
    session.execute(delete(Notification))
    session.execute(delete(User))
    session.commit()


def sync_postgres_sequences(session) -> None:
    if session.bind is None or session.bind.dialect.name != "postgresql":
        return

    for table_name in [
        "users",
        "balconies",
        "care_profiles",
        "planters",
        "plants",
        "daily_logs",
        "photo_entries",
        "watering_events",
        "ai_analyses",
        "followup_answers",
        "plant_status_history",
        "notifications",
    ]:
        session.execute(
            text(
                f"SELECT setval(pg_get_serial_sequence('{table_name}', 'id'), "
                f"COALESCE((SELECT MAX(id) FROM {table_name}), 1), true)"
            )
        )


def seed_data(session) -> None:
    user = User(
        id=1,
        username=DEFAULT_USERNAME,
        hashed_password=get_password_hash(DEFAULT_PASSWORD),
        created_at=datetime(2026, 4, 6, 6, 30),
    )
    balcony = Balcony(
        id=1,
        name="גינת המרפסת",
        location="תל אביב",
        orientation="דרום",
        user_id=1,
    )

    care_profiles = [
        CareProfile(id=1, species="Chrysanthemum morifolium", light="אור חזק אך מסונן", watering="מצע לח באופן עקבי", heat="רגישה לעומס חום", toxicity="רעילה לכלבים", notes=["להימנע מהרטבת עלים בשעות החמות", "להסיר פריחה יבשה לעידוד לבלוב חדש"], followup_question_templates={
            "wilting": [
                "האם הצמח קיבל השקיה לאחרונה ומצע הגידול לח?",
                "האם הצמח חשוף לשמש ישירה ביותר מ-6 שעות ביום?",
            ],
            "yellowing": [
                "האם הצהבה מתחילה מהעלים הישנים (תחתון) או החדשים (עליון)?",
                "האם ביצעת דישון לאחרונה?",
            ],
            "pests": [
                "האם אתה רואה נקודות, קורים דקים או חרקים קטנים על הצד התחתון של העלה?",
            ],
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=2, species="Tropaeolum majus", light="שמש עד חצי צל", watering="מצע מאוורר עם השקיה סדירה", heat="רגיש לחשיפה דרומית קיצונית", toxicity="לא רעיל", notes=["פריחה נפגעת מדישון יתר", "לבדוק סימני חרקים על הצד התחתון של העלה"], followup_question_templates={
            "wilting": [
                "האם הצמח חשוף לשמש חזקה מעל 8 שעות?",
                "מתי בוצעה ההשקיה האחרונה?",
            ],
            "yellowing": [
                "האם הדישון האחרון היה עשיר בחנקן?",
                "האם הצהבה מלווה ברקבון בבסיס הגבעול?",
            ],
            "pests": [
                "האם אתה מבחין בכינים (aphids) על הצמח — במיוחד בקצות הגבעולים הצעירים?",
            ],
            "general": [
                "האם הפריחה נעצרה לאחרונה?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=3, species="Chlorophytum comosum", light="אור חזק לא ישיר", watering="להשקות עד נגר כשהשכבה העליונה מתייבשת", heat="עמידות בינונית", toxicity="לא רעיל", notes=["לבדוק מליחות מים אם הקצוות מחמירים"], followup_question_templates={
            "tip_burn": [
                "האם קצות העלים חומים רק בקצה הדק ביותר, או לאורך שוליים רחבים יותר?",
                "האם אתה משתמש במי ברז עם כלור גבוה?",
            ],
            "yellowing": [
                "האם ההצהבה מתחילה בעלים ישנים (תחתון) או עלים חדשים?",
                "מתי בוצעה השקיה אחרונה?",
            ],
            "pale_leaves": [
                "האם הצמח קיבל מספיק אור עקיף?",
                "האם הצמח צפוף מאוד ועלים מוסתרים?",
            ],
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=4, species="Myrtus communis", light="שמש מלאה עד חצי צל", watering="מצע לח אך לא בוצי", heat="עמידות טובה", toxicity="לא רעיל", notes=["מעולה לעיצוב צפוף", "להשקות עמוק בימי שרב"], followup_question_templates={
            "wilting": [
                "האם הצמח היה חשוף לחום קיצוני ללא השקיה עמוקה?",
                "האם המצע יבש לחלוטין עד לשכבה של 5 ס\"מ?",
            ],
            "yellowing": [
                "האם ההצהבה אחידה או מנוקדת?",
                "האם הצמח עומד בקרבת קיר חם?",
            ],
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=5, species="Thunbergia alata", light="שמש מלאה", watering="לשמור על לחות יציבה בקיץ", heat="עמידות בינונית", toxicity="לא ידוע כבעייתי", notes=["לנטר הצללה על צמחים סמוכים"], followup_question_templates={
            "wilting": [
                "האם הצמח חשוף לשמש ישירה בשעות 12–15?",
                "האם המצע לח, יבש, או בוצי?",
            ],
            "yellowing": [
                "האם העלים הצהובים בתחתית הצמח (טבעי) או בכל המקום?",
            ],
            "growth_stop": [
                "האם הצמח מטפס על תמיכה, או שהגבעולים תלויים?",
            ],
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=6, species="Dichondra argentea", light="שמש מלאה", watering="מרווחים בינוניים", heat="עמידות טובה", toxicity="לא רעיל", notes=["להסיר קצוות כבדים אם מתחיל צפיפות יתר"], followup_question_templates={
            "wilting": [
                "האם הצמח אינו מקבל מספיק אור שמש ישיר?",
                "מתי בוצעה השקיה אחרונה?",
            ],
            "overcrowding": [
                "האם הקצוות החיצוניים כבדים ותלויים מעל שפת האדנית?",
            ],
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=7, species="Dichondra repens", light="שמש עד חצי צל", watering="להימנע מהצפה ממושכת", heat="בינונית", toxicity="לא רעיל", notes=["לעקוב אחרי צפיפות יתר"], followup_question_templates={
            "yellowing": [
                "האם המצע לח מדי לאחרונה?",
                "האם הצמח חשוף לאור מספיק?",
            ],
            "overcrowding": [
                "האם יש צפיפות יתר שמונעת אוורור?",
            ],
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=8, species="Brachychiton populneus", light="שמש מלאה", watering="השקיה עמוקה אך פחות תכופה", heat="עמיד יחסית לחום", toxicity="לא ידוע כבעייתי", notes=["עדיף צילום רחב שכולל את כל הכתר", "לבדוק גזע ואזורים מוצלים אם יש שינוי צבע"], followup_question_templates={
            "wilting": [
                "האם ביצעת השקיה לאחרונה? אם כן, האם בדקת שהניקוז תקין לפני ההשקיה?",
                "האם יש עצירת מים ניכרת בבסיס הגזע?",
            ],
            "yellowing": [
                "האם ההצהבה מלווה בבסיס גזע רטוב או מכהה?",
                "האם הצמח הושקה לאחרונה בכמות גדולה?",
            ],
            "general": [
                "האם בוצעה השקיה בשבוע האחרון? אם כן — האם הניקוז תקין?",
                "האם יש שינוי ניכר בעלווה מאז הצילום האחרון?",
            ],
        }, source_version="seed-1"),
        CareProfile(id=9, species="Mixed planter", light="שמש מלאה", watering="לח עקבי", heat="רגיש בגלל שילוב פריחה וקיר חם", toxicity="החרצית רעילה לכלבים", notes=["לבדוק האם הכפיפות נמשכת גם בערב"], followup_question_templates={
            "wilting": [
                "האם הצמח שנראה סובל הוא החרצית (עלווה רחבה) או ההדס (עלווה קטנה)?",
                "האם שני הצמחים נראים אחידים, או שאחד גרוע יותר?",
            ],
            "yellowing": [
                "האם ההצהבה בחרצית בלבד, בהדס בלבד, או בשניהם?",
            ],
            "general": [
                "האם יש שינוי ניכר מאז הצילום האחרון?",
                "האם בוצעה השקיה בשבוע האחרון?",
            ],
        }, source_version="seed-1"),
    ]

    planters = [
        Planter(id=1, balcony_id=1, name="אדנית 1", order_index=1, location_description="מעקה שמאלי", notes=None, ai_notes=[]),
        Planter(id=2, balcony_id=1, name="אדנית 2", order_index=2, location_description="שני משמאל", notes=None, ai_notes=[]),
        Planter(id=3, balcony_id=1, name="אדנית 3", order_index=3, location_description="שני מימין", notes=None, ai_notes=[]),
        Planter(id=4, balcony_id=1, name="אדנית 4", order_index=4, location_description="מעקה ימני צמוד קיר", notes=None, ai_notes=[]),
        Planter(id=5, balcony_id=1, name="עץ פינתי", order_index=5, location_description="פינת המרפסת", notes=None, ai_notes=[]),
    ]

    plant_rows = [
        PlantSeed(1, "white-chrysanthemum", 1, 1, "ימין", "White Chrysanthemum", "חרצית לבנה", "Chrysanthemum morifolium", "Chrysanthemum morifolium", "רעילה לכלבים", None, None, None),
        PlantSeed(2, "nasturtium", 1, 2, "מרכז", "Nasturtium", "כובע הנזיר", "Tropaeolum majus", "Tropaeolum majus", None, None, None, None),
        PlantSeed(3, "spider-plant-1", 1, 3, "שמאל", "Spider Plant", "ירקה", "Chlorophytum comosum", "Chlorophytum comosum", None, None, None, None),
        PlantSeed(4, "spider-plant-2", 2, 1, "ימין", "Spider Plant", "ירקה", "Chlorophytum comosum", "Chlorophytum comosum", None, None, None, None),
        PlantSeed(5, "myrtle", 2, 2, "מרכז", "Myrtle", "הדס", "Myrtus communis", "Myrtus communis", None, None, None, None),
        PlantSeed(6, "black-eyed-susan-1", 2, 3, "שמאל", "Black-Eyed Susan Vine", "סוזי שחורת העין", "Thunbergia alata", "Thunbergia alata", None, None, None, None),
        PlantSeed(7, "silver-dichondra", 3, 3, "שמאל", "Silver Dichondra", "דיכונדרה כסופה", "Dichondra argentea", "Dichondra argentea", None, None, None, None),
        PlantSeed(8, "tree-form-myrtle", 3, 2, "מרכז", "Tree-form Myrtle", "הדס מעוצב", "Myrtus communis", "Myrtus communis", None, None, None, None),
        PlantSeed(9, "green-dichondra", 3, 1, "ימין", "Green Dichondra", "דיכונדרה ירוקה", "Dichondra repens", "Dichondra repens", None, None, None, None),
        PlantSeed(10, "silver-dichondra-2", 4, 1, "ימין", "Silver Dichondra", "דיכונדרה כסופה", "Dichondra argentea", "Dichondra argentea", None, None, None, None),
        PlantSeed(11, "myrtle-4", 4, 2, "מרכז א", "Myrtle", "הדס", "Myrtus communis", "Myrtus communis", None, None, None, None),
        PlantSeed(12, "black-eyed-susan-2", 4, 3, "שמאל", "Black-Eyed Susan Vine", "סוזי שחורת העין", "Thunbergia alata", "Thunbergia alata", None, None, None, None),
        PlantSeed(13, "corner-tree", 5, 1, "פינה", "Brachychiton", "ברכיקיטון", "Brachychiton populneus", "Brachychiton populneus", None, "השקיה מופרזת מסכנת — יש לבדוק ניקוז לפני השקיה", None, None),
        PlantSeed(14, "colorful-chrysanthemum", 4, 2, "מרכז ב", "Colorful Chrysanthemum", "חרצית צבעונית", "Chrysanthemum morifolium", "Chrysanthemum morifolium", "רעילה לכלבים", None, None, None),
    ]

    care_profile_ids = {profile.species: profile.id for profile in care_profiles}
    plants = [
        Plant(
            id=plant.id,
            slug=plant.slug,
            planter_id=plant.planter_id,
            position_index=plant.position_index,
            position_label=plant.position_label,
            name_en=plant.name_en,
            name_he=plant.name_he,
            species=plant.species,
            care_profile_id=care_profile_ids[plant.care_profile_species],
            toxicity_warning=plant.toxicity_warning,
            care_warning=plant.care_warning,
            active=True,
            ai_monitoring_rules={},
            soil_moisture_pct=plant.soil_moisture_pct,
            sun_hours=plant.sun_hours,
        )
        for plant in plant_rows
    ]

    session.add(user)
    session.flush()

    session.add(balcony)
    session.add_all(care_profiles)
    session.add_all(planters)
    session.flush()

    for plant_seed, plant in zip(plant_rows, plants, strict=True):
        plant.planter_id = plant_seed.planter_id
        plant.care_profile_id = care_profile_ids[plant_seed.care_profile_species]

    session.add_all(plants)
    session.flush()

    sync_postgres_sequences(session)
    session.commit()


def main() -> None:
    session = SessionLocal()
    try:
        clear_existing_data(session)
        seed_data(session)
        print(
            f"Seeded balcony data with username '{DEFAULT_USERNAME}' "
            f"and password '{DEFAULT_PASSWORD}'."
        )
    finally:
        session.close()


if __name__ == "__main__":
    main()
