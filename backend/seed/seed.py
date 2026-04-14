from __future__ import annotations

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
from seed.loader import DEFAULT_PASSWORD, DEFAULT_USERNAME, run as run_loader  # noqa: E402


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


def main() -> None:
    session = SessionLocal()
    try:
        clear_existing_data(session)
        summary = run_loader(session)
        sync_postgres_sequences(session)
        session.commit()
        print(
            "Seeded balcony data from "
            f"'{summary.source_root}' with username '{DEFAULT_USERNAME}' and password '{DEFAULT_PASSWORD}'. "
            f"Loaded {summary.planter_count} planters, {summary.plant_count} plants, "
            f"{summary.photo_count} photos, and {summary.watering_event_count} watering events."
        )
    finally:
        session.close()


if __name__ == "__main__":
    main()
