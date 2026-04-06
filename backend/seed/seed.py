from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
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

DEFAULT_PASSWORD = "balcony"

PHOTO_A = "https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=1200&q=80"
PHOTO_B = "https://images.unsplash.com/photo-1463154545680-d59320fd685d?auto=format&fit=crop&w=1200&q=80"
PHOTO_C = "https://images.unsplash.com/photo-1465146344425-f00d5f5c8f07?auto=format&fit=crop&w=1200&q=80"
PHOTO_D = "https://images.unsplash.com/photo-1501004318641-b39e6451bec6?auto=format&fit=crop&w=1200&q=80"
PHOTO_E = "https://images.unsplash.com/photo-1459156212016-c812468e2115?auto=format&fit=crop&w=1200&q=80"
PHOTO_F = "https://images.unsplash.com/photo-1483794344563-d27a8d18014e?auto=format&fit=crop&w=1200&q=80"
PHOTO_G = "https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1200&q=80"
PHOTO_H = "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80"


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
    status: str
    image: str
    gallery: list[str]
    last_watered: datetime
    ai_summary: str
    observations: list[str]
    issues: list[str]
    recommended_action: str
    confidence: float
    uncertainty: str
    location: str
    care_profile_species: str
    toxicity_warning: str | None
    soil_moisture_pct: int
    sun_hours: float


def clear_existing_data(session) -> None:
    session.execute(delete(analysis_photos))
    session.execute(delete(daily_log_plants))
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
        username="itai",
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
        CareProfile(id=1, species="Chrysanthemum morifolium", light="אור חזק אך מסונן", watering="מצע לח באופן עקבי", heat="רגישה לעומס חום", toxicity="רעילה לכלבים", notes=["להימנע מהרטבת עלים בשעות החמות", "להסיר פריחה יבשה לעידוד לבלוב חדש"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=2, species="Tropaeolum majus", light="שמש עד חצי צל", watering="מצע מאוורר עם השקיה סדירה", heat="רגיש לחשיפה דרומית קיצונית", toxicity="לא רעיל", notes=["פריחה נפגעת מדישון יתר", "לבדוק סימני חרקים על הצד התחתון של העלה"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=3, species="Chlorophytum comosum", light="אור חזק לא ישיר", watering="להשקות עד נגר כשהשכבה העליונה מתייבשת", heat="עמידות בינונית", toxicity="לא רעיל", notes=["לבדוק מליחות מים אם הקצוות מחמירים"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=4, species="Myrtus communis", light="שמש מלאה עד חצי צל", watering="מצע לח אך לא בוצי", heat="עמידות טובה", toxicity="לא רעיל", notes=["מעולה לעיצוב צפוף", "להשקות עמוק בימי שרב"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=5, species="Thunbergia alata", light="שמש מלאה", watering="לשמור על לחות יציבה בקיץ", heat="עמידות בינונית", toxicity="לא ידוע כבעייתי", notes=["לנטר הצללה על צמחים סמוכים"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=6, species="Dichondra argentea", light="שמש מלאה", watering="מרווחים בינוניים", heat="עמידות טובה", toxicity="לא רעיל", notes=["להסיר קצוות כבדים אם מתחיל צפיפות יתר"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=7, species="Dichondra repens", light="שמש עד חצי צל", watering="להימנע מהצפה ממושכת", heat="בינונית", toxicity="לא רעיל", notes=["לעקוב אחרי צפיפות יתר"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=8, species="Brachychiton populneus", light="שמש מלאה", watering="השקיה עמוקה אך פחות תכופה", heat="עמיד יחסית לחום", toxicity="לא ידוע כבעייתי", notes=["עדיף צילום רחב שכולל את כל הכתר", "לבדוק גזע ואזורים מוצלים אם יש שינוי צבע"], followup_question_templates={}, source_version="seed-1"),
        CareProfile(id=9, species="Mixed planter", light="שמש מלאה", watering="לח עקבי", heat="רגיש בגלל שילוב פריחה וקיר חם", toxicity="החרצית רעילה לכלבים", notes=["לבדוק האם הכפיפות נמשכת גם בערב"], followup_question_templates={}, source_version="seed-1"),
    ]

    planters = [
        Planter(id=1, balcony_id=1, name="אדנית 1", order_index=1, location_description="מעקה שמאלי", notes="חזית שמש ישירה רוב היום", ai_notes=["החרצית דורשת השקיה עמוקה ומעקב אחרי התאוששות בשעות הערב.", "כובע הנזיר מגיב היטב אך זקוק להפחתת עומס חום בצהריים."]),
        Planter(id=2, balcony_id=1, name="אדנית 2", order_index=2, location_description="שני משמאל", notes="שמש דרומית עם זרימת אוויר פתוחה", ai_notes=["מטפס הסוזן מציג צמיחה מואצת ודורש תמיכה אנכית קלה."]),
        Planter(id=3, balcony_id=1, name="אדנית 3", order_index=3, location_description="שני מימין", notes="חום מוחזר מהקיר בשעות אחה\"צ", ai_notes=["ההדס המעוצב נמצא ביציבות טובה אך יפיק תועלת מגיזום אסתטי קל."]),
        Planter(id=4, balcony_id=1, name="אדנית 4", order_index=4, location_description="מעקה ימני צמוד קיר", notes="שמש חזקה וחום כלוא", ai_notes=["זוהתה ירידה בלחות המצע ביחס לשאר המרפסת, שווה לבדוק טפטוף."]),
        Planter(id=5, balcony_id=1, name="עץ פינתי", order_index=5, location_description="פינת המרפסת", notes="ברכיקיטון צפצפתי", ai_notes=["העץ הפינתי יציב, עם עלווה אחידה וללא סימני עקה משמעותיים."]),
    ]

    plant_rows = [
        PlantSeed(1, "white-chrysanthemum", 1, 1, "ימין", "White Chrysanthemum", "חרצית לבנה", "Chrysanthemum morifolium", "צמא", PHOTO_C, [PHOTO_C, PHOTO_G, PHOTO_B], datetime(2026, 4, 5, 18, 10), "קיימת צניחה קלה בפריחה והמצע מתייבש מהר מהרגיל.", ["פרחים חיצוניים סגורים מעט בשעות הצהריים", "קצוות עלים בהירים יותר מהשבוע שעבר"], ["עומס חום", "מחסור במים"], "השקיה עמוקה הערב ובדיקה חוזרת מחר בבוקר.", 0.78, "לא ברור אם הדעיכה קשורה רק לחום או גם לתדירות השקיה נמוכה.", "אדנית 1 · עמדה ימנית", "Chrysanthemum morifolium", "רעילה לכלבים", 34, 8.2),
        PlantSeed(2, "nasturtium", 1, 2, "מרכז", "Nasturtium", "כובע הנזיר", "Tropaeolum majus", "מעקב", PHOTO_G, [PHOTO_G, PHOTO_A, PHOTO_F], datetime(2026, 4, 5, 18, 10), "צימוח עלים טוב, פריחה חלשה יחסית לחזית השמש.", ["עלווה שופעת", "מעט פרחים פתוחים"], ["נדרש מעקב על איזון דישון"], "להימנע מדישון עודף ולבדוק צל חלקי בשעות אחה\"צ.", 0.64, "ייתכן שהשינוי נובע גם ממחזור פריחה טבעי.", "אדנית 1 · עמדה מרכזית", "Tropaeolum majus", None, 49, 7.5),
        PlantSeed(3, "spider-plant-1", 1, 3, "שמאל", "Spider Plant", "ירקה", "Chlorophytum comosum", "חיוני", PHOTO_B, [PHOTO_B, PHOTO_D, PHOTO_F], datetime(2026, 4, 4, 6, 20), "עלווה צפופה ובריאה עם מעט קצוות חומים ישנים.", ["לבלוב צעיר במרכז", "קצוות חומים מינימליים"], [], "להמשיך תדירות השקיה זהה ולשטוף מצע אחת לשבועיים.", 0.86, "קצוות חומים יכולים לנבוע גם ממליחות מים, לא רק מחום.", "אדנית 1 · עמדה שמאלית", "Chlorophytum comosum", None, 56, 5.2),
        PlantSeed(4, "spider-plant-2", 2, 1, "ימין", "Spider Plant", "ירקה", "Chlorophytum comosum", "חיוני", PHOTO_B, [PHOTO_B, PHOTO_F, PHOTO_A], datetime(2026, 4, 4, 6, 20), "הירקה מתמודדת היטב עם התנאים הדרומיים.", ["קצוות נקיים", "אין הצהבה"], [], "לשמור על סבב השקיה עמוק כל יומיים-שלושה.", 0.84, "אין כרגע סימן ברור לבעיה.", "אדנית 2 · עמדה ימנית", "Chlorophytum comosum", None, 58, 5.4),
        PlantSeed(5, "myrtle", 2, 2, "מרכז", "Myrtle", "הדס", "Myrtus communis", "חיוני", PHOTO_D, [PHOTO_D, PHOTO_E, PHOTO_A], datetime(2026, 4, 4, 18, 0), "מבנה צפוף ובריא, מוכן לגיזום עיצובי קל.", ["צימוח חדש בקצוות", "עלים מבריקים"], [], "גיזום קל של שלוחות חדשות ושמירה על לחות יציבה.", 0.89, "אין חוסר ודאות משמעותי כרגע.", "אדנית 2 · עמדה מרכזית", "Myrtus communis", None, 61, 8.1),
        PlantSeed(6, "black-eyed-susan-1", 2, 3, "שמאל", "Black-Eyed Susan Vine", "סוזי שחורת העין", "Thunbergia alata", "דישון", PHOTO_A, [PHOTO_A, PHOTO_E, PHOTO_G], datetime(2026, 4, 5, 6, 10), "צימוח מהיר מאוד, ניכר מחסור קל בהזנה עקב עומס פריחה.", ["שלוחות חדשות ארוכות", "פריחה מתונה"], ["נדרש דישון עדין", "תמיכה אנכית"], "להוסיף תמיכה וקומפוסט נוזלי מדולל.", 0.72, "לא בטוח אם האטת הפריחה זמנית או קשורה רק להזנה.", "אדנית 2 · עמדה שמאלית", "Thunbergia alata", None, 51, 8.7),
        PlantSeed(7, "silver-dichondra", 3, 1, "ימין", "Silver Dichondra", "דיכונדרה כסופה", "Dichondra argentea", "חיוני", PHOTO_F, [PHOTO_F, PHOTO_D, PHOTO_B], datetime(2026, 4, 4, 6, 10), "נפילה אלגנטית ויציבה, ללא אזורי התייבשות בולטים.", ["זרימה אחידה של שלוחות", "צבע כסוף עקבי"], [], "לשמור על השקיה עמוקה אך לא יומית.", 0.9, "אין כרגע.", "אדנית 3 · עמדה ימנית", "Dichondra argentea", None, 54, 8.5),
        PlantSeed(8, "tree-form-myrtle", 3, 2, "מרכז", "Tree-form Myrtle", "הדס מעוצב", "Myrtus communis", "חיוני", PHOTO_D, [PHOTO_D, PHOTO_E, PHOTO_B], datetime(2026, 4, 4, 18, 0), "העיצוב נשמר, העלווה מלאה ומדויקת.", ["מבנה כדורי יציב", "ליבה מאווררת"], [], "גיזום עיצובי עדין לקראת סוף השבוע.", 0.91, "אין כרגע.", "אדנית 3 · עמדה מרכזית", "Myrtus communis", None, 63, 8.1),
        PlantSeed(9, "green-dichondra", 3, 3, "שמאל", "Green Dichondra", "דיכונדרה ירוקה", "Dichondra repens", "מעקב", PHOTO_F, [PHOTO_F, PHOTO_A, PHOTO_D], datetime(2026, 4, 4, 6, 10), "קיימת צפיפות קלה במרכז ולכן חשוב להמשיך מעקב על אוורור.", ["מרקם עשיר", "צפיפות גבוהה סמוך לשפה"], ["נדרש דילול קל בהמשך"], "לפתוח קלות את המרכז ולהשאיר זרימה חופשית של אוויר.", 0.7, "ייתכן שאין צורך בפעולה מיידית אם החום ירד.", "אדנית 3 · עמדה שמאלית", "Dichondra repens", None, 59, 7.2),
        PlantSeed(10, "silver-dichondra-2", 4, 1, "ימין", "Silver Dichondra", "דיכונדרה כסופה", "Dichondra argentea", "מעקב", PHOTO_F, [PHOTO_F, PHOTO_B, PHOTO_E], datetime(2026, 4, 4, 6, 10), "חזית האדנית הימנית מתייבשת מהר יותר מבשאר המרפסת.", ["כמה קצוות דקים התייבשו", "צבע כסוף עדיין יציב"], ["בדיקת טפטוף", "חום כלוא"], "להגדיל מעט משך השקיה בקו הימני.", 0.74, "ייתכן שחלק מהשינוי נובע מרוח חמה ולא רק ממחסור מים.", "אדנית 4 · עמדה ימנית", "Dichondra argentea", None, 42, 8.8),
        PlantSeed(11, "colorful-chrysanthemum-myrtle", 4, 2, "מרכז", "Myrtle + Chrysanthemum", "הדס + חרצית צבעונית", "Mixed planter", "עומס חום", PHOTO_E, [PHOTO_E, PHOTO_C, PHOTO_A], datetime(2026, 4, 5, 18, 10), "הצבע נשמר אבל ניכרת עייפות קלה בפריחה בשעות החמות.", ["פריחה מעט כפופה אחר הצהריים", "הדס שומר על נפח"], ["עומס חום מקומי"], "השקיה מוקדמת בבוקר וצילום נוסף לקראת ערב להשוואה.", 0.76, "צריך לוודא התאוששות מלאה עד הערב לפני הסקת מסקנה חזקה יותר.", "אדנית 4 · עמדה מרכזית", "Mixed planter", "החרצית רעילה לכלבים", 39, 8.9),
        PlantSeed(12, "black-eyed-susan-2", 4, 3, "שמאל", "Black-Eyed Susan Vine", "סוזי שחורת העין", "Thunbergia alata", "חיוני", PHOTO_A, [PHOTO_A, PHOTO_G, PHOTO_E], datetime(2026, 4, 5, 6, 10), "מטפס חזק עם קצב עלייה טוב וללא סימני עקה משמעותיים.", ["קצוות חדשים בהירים", "אחיזה טובה בתמיכה"], [], "להמשיך הדרכה על התמיכה ולגזום רק שלוחות מפריעות.", 0.83, "אין כרגע.", "אדנית 4 · עמדה שמאלית", "Thunbergia alata", None, 47, 8.6),
        PlantSeed(13, "corner-tree", 5, 1, "פינה", "Brachychiton", "ברכיקיטון", "Brachychiton populneus", "חיוני", PHOTO_H, [PHOTO_H, PHOTO_D, PHOTO_A], datetime(2026, 4, 3, 6, 0), "העץ הפינתי יציב, עם עלווה אחידה וללא סימני עקה משמעותיים.", ["כתר פתוח ומאוורר", "ללא נשירת עלים חריגה"], [], "להמשיך צילום רחב אחת לכמה ימים ולבדוק שינויים בגובה העלווה.", 0.88, "כרגע אין צורך בשאלות המשך אם הצילום כולל את כל הכתר.", "עץ פינתי · פינת המרפסת", "Brachychiton populneus", None, 46, 8.9),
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
            active=True,
            ai_monitoring_rules={},
            soil_moisture_pct=plant.soil_moisture_pct,
            sun_hours=plant.sun_hours,
        )
        for plant in plant_rows
    ]

    logs = [
        DailyLog(id=1, user_id=1, date=date(2026, 4, 6), summary="בדיקת בוקר וצילום חזית דרומית", user_notes="נוספו 4 תמונות, החרצית הלבנה סומנה למעקב והוזן ניתוח AI חדש.", temperature_c=30, completion_status="done", created_at=datetime(2026, 4, 6, 7, 20)),
        DailyLog(id=2, user_id=1, date=date(2026, 4, 5), summary="השקיה עמוקה לכל המרפסת", user_notes="השקיה ידנית עד נגר לכל ארבע האדניות.", temperature_c=29, completion_status="done", created_at=datetime(2026, 4, 5, 18, 10)),
        DailyLog(id=3, user_id=1, date=date(2026, 4, 3), summary="צילום השוואתי לאדנית 3", user_notes="תיעוד צימוח חדש בהדס המעוצב ובדיכונדרה הירוקה.", temperature_c=28, completion_status="done", created_at=datetime(2026, 4, 3, 6, 45)),
    ]

    watering_events = [
        WateringEvent(id=1, user_id=1, date=date(2026, 4, 5), plant_id=1, planter_id=1, daily_log_id=2, watered=True, until_runoff=True, notes="עד נגר, עם דגש על אדנית 4"),
        WateringEvent(id=2, user_id=1, date=date(2026, 4, 4), plant_id=8, planter_id=3, daily_log_id=None, watered=True, until_runoff=False, notes="12 דקות לקו הדרומי"),
        WateringEvent(id=3, user_id=1, date=date(2026, 4, 2), plant_id=1, planter_id=1, daily_log_id=None, watered=True, until_runoff=False, notes="תוספת חצי ליטר לחרצית ולכובע הנזיר"),
    ]

    photo_entries = [
        PhotoEntry(id=1, daily_log_id=1, plant_id=1, planter_id=1, storage_key="seed/photos/white-chrysanthemum-1.jpg", image_url=PHOTO_C, thumbnail_url=PHOTO_C, thumbnail_key="seed/photos/thumbs/white-chrysanthemum-1.jpg", mime_type="image/jpeg", capture_date=date(2026, 4, 6), view_type="close_up", uploaded_at=datetime(2026, 4, 6, 7, 22)),
        PhotoEntry(id=2, daily_log_id=1, plant_id=11, planter_id=4, storage_key="seed/photos/mixed-planter-1.jpg", image_url=PHOTO_E, thumbnail_url=PHOTO_E, thumbnail_key="seed/photos/thumbs/mixed-planter-1.jpg", mime_type="image/jpeg", capture_date=date(2026, 4, 6), view_type="wide", uploaded_at=datetime(2026, 4, 6, 7, 23)),
        PhotoEntry(id=3, daily_log_id=2, plant_id=8, planter_id=3, storage_key="seed/photos/tree-form-myrtle-1.jpg", image_url=PHOTO_D, thumbnail_url=PHOTO_D, thumbnail_key="seed/photos/thumbs/tree-form-myrtle-1.jpg", mime_type="image/jpeg", capture_date=date(2026, 4, 5), view_type="wide", uploaded_at=datetime(2026, 4, 5, 18, 12)),
        PhotoEntry(id=4, daily_log_id=3, plant_id=9, planter_id=3, storage_key="seed/photos/green-dichondra-1.jpg", image_url=PHOTO_F, thumbnail_url=PHOTO_F, thumbnail_key="seed/photos/thumbs/green-dichondra-1.jpg", mime_type="image/jpeg", capture_date=date(2026, 4, 3), view_type="wide", uploaded_at=datetime(2026, 4, 3, 6, 46)),
    ]

    analyses = [
        AIAnalysis(
            id=1,
            daily_log_id=1,
            plant_id=1,
            planter_id=1,
            ai_summary="קיימת צניחה קלה בפריחה והמצע מתייבש מהר מהרגיל.",
            observations=["פרחים חיצוניים סגורים מעט בשעות הצהריים", "קצוות עלים בהירים יותר מהשבוע שעבר"],
            issues=["עומס חום", "מחסור במים"],
            confidence_score=0.78,
            recommended_action="השקיה עמוקה הערב ובדיקה חוזרת מחר בבוקר.",
            uncertainty="לא ברור אם הדעיכה קשורה רק לחום או גם לתדירות השקיה נמוכה.",
            follow_up_questions=["האם הצמח מתאושש בערב או שהנפילה נשארת גם אחרי שהחום יורד?"],
            requires_followup=True,
            status="pending_followup",
            raw_response=None,
            created_at=datetime(2026, 4, 6, 7, 30),
        ),
        AIAnalysis(
            id=2,
            daily_log_id=3,
            plant_id=8,
            planter_id=3,
            ai_summary="העיצוב נשמר, העלווה מלאה ומדויקת.",
            observations=["מבנה כדורי יציב", "ליבה מאווררת"],
            issues=[],
            confidence_score=0.91,
            recommended_action="גיזום עיצובי עדין לקראת סוף השבוע.",
            uncertainty="אין כרגע.",
            follow_up_questions=[],
            requires_followup=False,
            status="done",
            raw_response=None,
            created_at=datetime(2026, 4, 3, 6, 50),
        ),
    ]

    status_history = [
        PlantStatusHistory(id=1, plant_id=1, status="צמא", label="סימני צמא", note="ירידה קלה בגמישות הפריחה בשעות הצהריים.", tone="tertiary", date=date(2026, 4, 5), source="manual"),
        PlantStatusHistory(id=2, plant_id=2, status="מעקב", label="פריחה חלשה", note="העלים חזקים אך מספר הפרחים נמוך.", tone="primary", date=date(2026, 4, 4), source="manual"),
        PlantStatusHistory(id=3, plant_id=3, status="חיוני", label="איזון טוב", note="מבנה עלווה מלא ויציב.", tone="secondary", date=date(2026, 4, 3), source="manual"),
        PlantStatusHistory(id=4, plant_id=4, status="חיוני", label="עלווה נקייה", note="תגובה טובה לשטיפה קודמת של המצע.", tone="secondary", date=date(2026, 4, 1), source="manual"),
        PlantStatusHistory(id=5, plant_id=5, status="חיוני", label="לבלוב יציב", note="תגובה חיובית להשקיה עמוקה.", tone="secondary", date=date(2026, 4, 2), source="manual"),
        PlantStatusHistory(id=6, plant_id=6, status="דישון", label="צימוח מואץ", note="הצמח מתחיל להשתלט על חזית האדנית.", tone="primary", date=date(2026, 4, 5), source="manual"),
        PlantStatusHistory(id=7, plant_id=7, status="חיוני", label="בריאות יציבה", note="נשפך יפה מעל שפת האדנית.", tone="secondary", date=date(2026, 4, 3), source="manual"),
        PlantStatusHistory(id=8, plant_id=8, status="חיוני", label="גיזום עיצוב", note="שמירה על צורה כדורית והסרת ענפים יבשים פנימיים.", tone="tertiary", date=date(2026, 4, 4), source="manual"),
        PlantStatusHistory(id=9, plant_id=9, status="מעקב", label="צפיפות קלה", note="המרכז מתעבה מהר.", tone="primary", date=date(2026, 4, 3), source="manual"),
        PlantStatusHistory(id=10, plant_id=10, status="מעקב", label="ירידת לחות", note="החזית הימנית מתייבשת לפני כל שאר האדניות.", tone="primary", date=date(2026, 4, 5), source="manual"),
        PlantStatusHistory(id=11, plant_id=11, status="עומס חום", label="עייפות צהריים", note="הפריחה נופלת מעט בשעות החמות.", tone="tertiary", date=date(2026, 4, 5), source="manual"),
        PlantStatusHistory(id=12, plant_id=12, status="חיוני", label="המשך טיפוס", note="נראה קליטה טובה לתמיכה החדשה.", tone="secondary", date=date(2026, 4, 4), source="manual"),
        PlantStatusHistory(id=13, plant_id=13, status="חיוני", label="מעקב כללי", note="גובה הכתר נשמר ואזור הגזע נראה נקי.", tone="secondary", date=date(2026, 4, 3), source="manual"),
    ]

    notifications = [
        Notification(id=1, user_id=1, type="followup", message="החרצית הלבנה מחכה לשאלת המשך.", read=False, created_at=datetime(2026, 4, 6, 7, 35)),
        Notification(id=2, user_id=1, type="watering", message="אדנית 4 דורשת בדיקת טפטוף.", read=False, created_at=datetime(2026, 4, 5, 18, 15)),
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

    session.add_all(logs)
    session.add_all(watering_events)
    session.add_all(photo_entries)
    session.add_all(analyses)
    session.add_all(status_history)
    session.add_all(notifications)
    session.flush()

    session.execute(
        daily_log_plants.insert(),
        [
            {"daily_log_id": 1, "plant_id": 1},
            {"daily_log_id": 1, "plant_id": 11},
            {"daily_log_id": 2, "plant_id": 1},
            {"daily_log_id": 2, "plant_id": 8},
            {"daily_log_id": 3, "plant_id": 8},
            {"daily_log_id": 3, "plant_id": 9},
        ],
    )

    session.execute(
        analysis_photos.insert(),
        [
            {"analysis_id": 1, "photo_entry_id": 1},
            {"analysis_id": 1, "photo_entry_id": 2},
            {"analysis_id": 2, "photo_entry_id": 3},
        ],
    )

    sync_postgres_sequences(session)
    session.commit()


def main() -> None:
    session = SessionLocal()
    try:
        clear_existing_data(session)
        seed_data(session)
        print(f"Seeded balcony data with default password '{DEFAULT_PASSWORD}'.")
    finally:
        session.close()


if __name__ == "__main__":
    main()
