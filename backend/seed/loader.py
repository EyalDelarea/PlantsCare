from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time
import json
import mimetypes
import os
from pathlib import Path
import re
import unicodedata

from app.config import settings
from app.models import Balcony, CareProfile, DailyLog, PhotoEntry, Plant, Planter, User, WateringEvent
from app.security import get_password_hash
from app.services.storage import StorageError, StorageService, get_storage_service

from seed.care_profiles import CARE_PROFILE_LIBRARY, CARE_PROFILE_SOURCE_VERSION, CareProfileTemplate

SOURCE_OF_TRUTH_ENV = "SOURCE_OF_TRUTH_PATH"
PLANTS_FILENAME = "plants.json"
DATE_FOLDER_PATTERN = re.compile(r"^(?P<day>\d{1,2})\.(?P<month>\d{1,2})$")
SEEDED_VIEW_TYPE = "source-of-truth"
DEFAULT_USERNAME = os.getenv("SEED_USERNAME", "admin")
DEFAULT_PASSWORD = os.getenv("SEED_PASSWORD", "balcony123")


class SourceOfTruthError(RuntimeError):
    """Raised when the source-of-truth folder is missing or malformed."""


@dataclass(frozen=True, slots=True)
class BalconySpec:
    name: str
    location: str
    orientation: str


@dataclass(frozen=True, slots=True)
class PhotoSpec:
    capture_date: date
    filename: str
    local_path: Path
    mime_type: str


@dataclass(frozen=True, slots=True)
class PlantSpec:
    folder_name: str
    name_en: str
    name_he: str
    slug: str
    species: str
    position_index: int
    position_label: str
    planted_date: date | None
    watering_events: tuple[date, ...]
    planter_folder_name: str | None


@dataclass(frozen=True, slots=True)
class PlanterSpec:
    folder_name: str
    order_index: int
    location_description: str | None
    plants: tuple[PlantSpec, ...]


@dataclass(frozen=True, slots=True)
class LoadSummary:
    source_root: Path
    planter_count: int
    plant_count: int
    photo_count: int
    daily_log_count: int
    watering_event_count: int


def run(
    session,
    *,
    source_root: str | Path | None = None,
    storage: StorageService | None = None,
    current_year: int | None = None,
) -> LoadSummary:
    root = _resolve_source_root(source_root)
    year = current_year or date.today().year
    balcony_spec, planter_specs, standalone_plant_specs = _load_manifest(root)
    photo_specs = _discover_photos(
        root,
        planters=planter_specs,
        standalone_plants=standalone_plant_specs,
        current_year=year,
    )

    storage_service = storage or get_storage_service()
    uploaded_keys: list[str] = []

    try:
        storage_service.ensure_bucket()
        user = _create_default_user(session)
        balcony = Balcony(
            name=balcony_spec.name,
            location=balcony_spec.location,
            orientation=balcony_spec.orientation,
            user_id=user.id,
        )
        session.add(balcony)
        session.flush()

        all_plants = [
            plant_spec
            for planter_spec in sorted(planter_specs, key=lambda item: item.order_index)
            for plant_spec in planter_spec.plants
        ]
        all_plants.extend(standalone_plant_specs)

        care_profiles = _create_care_profiles(session, species_names={plant.species for plant in all_plants})
        planter_rows = _create_planters(session, balcony_id=balcony.id, planters=planter_specs)
        plant_rows = _create_plants(
            session,
            planters=planter_rows,
            plant_specs=all_plants,
            care_profiles=care_profiles,
        )

        daily_log_dates = {
            photo.capture_date
            for photos in photo_specs.values()
            for photo in photos
        }
        daily_log_dates.update(
            watering_date
            for plant_spec in all_plants
            for watering_date in plant_spec.watering_events
        )
        daily_logs = _create_daily_logs(session, user_id=user.id, dates=daily_log_dates)

        photo_count = 0
        for plant_spec in all_plants:
            plant_row = plant_rows[plant_spec.slug]
            for photo_spec in photo_specs.get(plant_spec.slug, ()):
                storage_key = _build_storage_key(plant_spec, photo_spec)
                image_bytes = photo_spec.local_path.read_bytes()
                storage_service.upload_bytes(
                    storage_key,
                    image_bytes,
                    content_type=photo_spec.mime_type,
                    metadata={
                        "plant_slug": plant_spec.slug,
                        "capture_date": photo_spec.capture_date.isoformat(),
                    },
                )
                uploaded_keys.append(storage_key)

                log = daily_logs[photo_spec.capture_date]
                _attach_plant_to_log(log, plant_row)
                entry = PhotoEntry(
                    daily_log_id=log.id,
                    plant_id=plant_row.id,
                    planter_id=plant_row.planter_id,
                    storage_key=storage_key,
                    mime_type=photo_spec.mime_type,
                    capture_date=photo_spec.capture_date,
                    view_type=SEEDED_VIEW_TYPE,
                    uploaded_at=datetime.combine(photo_spec.capture_date, time(hour=12)),
                )
                session.add(entry)
                session.flush()
                entry.image_url = f"/api/backend/photos/{entry.id}/image"
                photo_count += 1

        watering_event_count = 0
        for plant_spec in all_plants:
            plant_row = plant_rows[plant_spec.slug]
            for watering_date in plant_spec.watering_events:
                log = daily_logs[watering_date]
                _attach_plant_to_log(log, plant_row)
                session.add(
                    WateringEvent(
                        user_id=user.id,
                        date=watering_date,
                        plant_id=plant_row.id,
                        planter_id=plant_row.planter_id,
                        daily_log_id=log.id,
                        watered=True,
                        until_runoff=False,
                        notes=None,
                    )
                )
                watering_event_count += 1

        session.commit()
    except Exception:
        session.rollback()
        for key in reversed(uploaded_keys):
            try:
                storage_service.delete(key)
            except StorageError:
                continue
        raise

    return LoadSummary(
        source_root=root,
        planter_count=len(planter_specs),
        plant_count=len(all_plants),
        photo_count=photo_count,
        daily_log_count=len(daily_logs),
        watering_event_count=watering_event_count,
    )


def _resolve_source_root(source_root: str | Path | None) -> Path:
    raw_value = source_root or settings.source_of_truth_path
    if not raw_value:
        raise SourceOfTruthError(
            f"{SOURCE_OF_TRUTH_ENV} is not set. Point it at the BalconyPhotos root before seeding."
        )

    root = Path(raw_value).expanduser()
    if not root.exists():
        raise SourceOfTruthError(
            f"{SOURCE_OF_TRUTH_ENV} points to '{root}', but that path does not exist."
        )
    if not root.is_dir():
        raise SourceOfTruthError(f"{SOURCE_OF_TRUTH_ENV} must point to a directory, got '{root}'.")

    manifest_path = root / PLANTS_FILENAME
    if not manifest_path.is_file():
        raise SourceOfTruthError(f"Expected '{PLANTS_FILENAME}' under '{root}'.")
    return root


def _load_manifest(root: Path) -> tuple[BalconySpec, list[PlanterSpec], list[PlantSpec]]:
    manifest = json.loads((root / PLANTS_FILENAME).read_text(encoding="utf-8"))
    if not isinstance(manifest, dict):
        raise SourceOfTruthError(f"'{PLANTS_FILENAME}' must contain a top-level JSON object.")

    balcony_payload = _require_dict(manifest, "balcony")
    balcony = BalconySpec(
        name=_require_str(balcony_payload, "name", context="balcony"),
        location=_require_str(balcony_payload, "location", context="balcony"),
        orientation=_require_str(balcony_payload, "orientation", context="balcony"),
    )

    planters_payload = _require_list(manifest, "planters")
    standalone_payload = _require_list(manifest, "standalone_plants")

    planters = [_build_planter_spec(item) for item in planters_payload]
    standalone_plants = [_build_plant_spec(item, planter_folder_name=None) for item in standalone_payload]

    _assert_unique([planter.folder_name for planter in planters], "planter folder_name")
    _assert_unique([plant.folder_name for plant in standalone_plants], "standalone folder_name")
    _assert_unique(
        [plant.slug for planter in planters for plant in planter.plants] + [plant.slug for plant in standalone_plants],
        "plant slug",
    )

    return balcony, planters, standalone_plants


def _build_planter_spec(payload: object) -> PlanterSpec:
    item = _as_dict(payload, context="planter")
    folder_name = _require_str(item, "folder_name", context="planter")
    plants_payload = _require_list(item, "plants", context=f"planter '{folder_name}'")
    plants = tuple(
        _build_plant_spec(plant_payload, planter_folder_name=folder_name)
        for plant_payload in plants_payload
    )
    _assert_unique([plant.folder_name for plant in plants], f"plant folder_name in planter '{folder_name}'")
    return PlanterSpec(
        folder_name=folder_name,
        order_index=_require_int(item, "order_index", context=f"planter '{folder_name}'"),
        location_description=_optional_str(item.get("location_description"), context=f"planter '{folder_name}'"),
        plants=plants,
    )


def _build_plant_spec(payload: object, *, planter_folder_name: str | None) -> PlantSpec:
    item = _as_dict(payload, context="plant")
    folder_name = _require_str(item, "folder_name", context="plant")
    return PlantSpec(
        folder_name=folder_name,
        name_en=_require_str(item, "name_en", context=f"plant '{folder_name}'"),
        name_he=_require_str(item, "name_he", context=f"plant '{folder_name}'"),
        slug=_require_str(item, "slug", context=f"plant '{folder_name}'"),
        species=_require_str(item, "species", context=f"plant '{folder_name}'"),
        position_index=_require_int(item, "position_index", context=f"plant '{folder_name}'"),
        position_label=_require_str(item, "position_label", context=f"plant '{folder_name}'"),
        planted_date=_parse_iso_date(item.get("planted_date"), context=f"plant '{folder_name}'"),
        watering_events=tuple(
            _parse_iso_date(value, context=f"plant '{folder_name}' watering_events")
            for value in _require_list(item, "watering_events", context=f"plant '{folder_name}'")
        ),
        planter_folder_name=planter_folder_name,
    )


def _discover_photos(
    root: Path,
    *,
    planters: list[PlanterSpec],
    standalone_plants: list[PlantSpec],
    current_year: int,
) -> dict[str, tuple[PhotoSpec, ...]]:
    planter_names = {planter.folder_name for planter in planters}
    standalone_names = {plant.folder_name for plant in standalone_plants}
    root_directories = {path.name for path in _visible_children(root) if path.is_dir()}
    unexpected_roots = sorted(root_directories - planter_names - standalone_names)
    if unexpected_roots:
        raise SourceOfTruthError(
            "Unexpected root folders in source of truth: " + ", ".join(unexpected_roots)
        )

    discovered: dict[str, tuple[PhotoSpec, ...]] = {}

    for planter in planters:
        planter_dir = root / planter.folder_name
        if not planter_dir.is_dir():
            raise SourceOfTruthError(f"Missing planter folder '{planter.folder_name}'.")

        expected_plant_dirs = {plant.folder_name for plant in planter.plants}
        actual_plant_dirs = {path.name for path in _visible_children(planter_dir) if path.is_dir()}
        unexpected_plants = sorted(actual_plant_dirs - expected_plant_dirs)
        if unexpected_plants:
            raise SourceOfTruthError(
                f"Unexpected plant folders under '{planter.folder_name}': " + ", ".join(unexpected_plants)
            )

        for plant in planter.plants:
            plant_dir = planter_dir / plant.folder_name
            if not plant_dir.is_dir():
                raise SourceOfTruthError(
                    f"Missing plant folder '{plant.folder_name}' under planter '{planter.folder_name}'."
                )
            discovered[plant.slug] = tuple(_collect_plant_photos(plant_dir, current_year=current_year))

    for plant in standalone_plants:
        plant_dir = root / plant.folder_name
        if not plant_dir.is_dir():
            raise SourceOfTruthError(f"Missing standalone plant folder '{plant.folder_name}'.")
        discovered[plant.slug] = tuple(_collect_plant_photos(plant_dir, current_year=current_year))

    return discovered


def _collect_plant_photos(plant_dir: Path, *, current_year: int) -> list[PhotoSpec]:
    photos: list[PhotoSpec] = []
    for date_dir in _visible_children(plant_dir):
        if not date_dir.is_dir():
            raise SourceOfTruthError(f"Plant folder '{plant_dir.name}' must only contain date folders.")

        capture_date = _parse_date_folder(date_dir.name, current_year=current_year)
        for photo_path in _visible_children(date_dir):
            if photo_path.is_dir():
                raise SourceOfTruthError(f"Date folder '{date_dir}' must only contain files.")

            mime_type, _ = mimetypes.guess_type(photo_path.name)
            if not mime_type or not mime_type.startswith("image/"):
                raise SourceOfTruthError(f"Unsupported non-image file '{photo_path.name}' in '{date_dir}'.")

            photos.append(
                PhotoSpec(
                    capture_date=capture_date,
                    filename=photo_path.name,
                    local_path=photo_path,
                    mime_type=mime_type,
                )
            )
    return photos


def _create_default_user(session) -> User:
    user = User(
        username=DEFAULT_USERNAME,
        hashed_password=get_password_hash(DEFAULT_PASSWORD),
        created_at=datetime.utcnow(),
    )
    session.add(user)
    session.flush()
    return user


def _create_care_profiles(session, *, species_names: set[str]) -> dict[str, CareProfile]:
    care_profiles: dict[str, CareProfile] = {}
    for species in sorted(species_names):
        template = CARE_PROFILE_LIBRARY.get(species) or CareProfileTemplate(
            species=species,
            light=None,
            watering=None,
            heat=None,
            toxicity=None,
            source_version=CARE_PROFILE_SOURCE_VERSION,
        )
        care_profile = CareProfile(
            species=template.species,
            light=template.light,
            watering=template.watering,
            heat=template.heat,
            toxicity=template.toxicity,
            notes=list(template.notes),
            followup_question_templates=template.followup_question_templates or {},
            source_version=template.source_version,
        )
        session.add(care_profile)
        session.flush()
        care_profiles[species] = care_profile
    return care_profiles


def _create_planters(session, *, balcony_id: int, planters: list[PlanterSpec]) -> dict[str, Planter]:
    planter_rows: dict[str, Planter] = {}
    for planter_spec in sorted(planters, key=lambda item: item.order_index):
        planter = Planter(
            balcony_id=balcony_id,
            name=planter_spec.folder_name,
            order_index=planter_spec.order_index,
            location_description=planter_spec.location_description,
            notes=None,
            ai_notes=[],
        )
        session.add(planter)
        session.flush()
        planter_rows[planter_spec.folder_name] = planter
    return planter_rows


def _create_plants(
    session,
    *,
    planters: dict[str, Planter],
    plant_specs: list[PlantSpec],
    care_profiles: dict[str, CareProfile],
) -> dict[str, Plant]:
    plants: dict[str, Plant] = {}
    for plant_spec in plant_specs:
        toxicity_warning = _toxicity_warning(care_profiles[plant_spec.species].toxicity)
        plant = Plant(
            slug=plant_spec.slug,
            planter_id=(
                planters[plant_spec.planter_folder_name].id
                if plant_spec.planter_folder_name is not None
                else None
            ),
            position_index=plant_spec.position_index,
            position_label=plant_spec.position_label,
            name_en=plant_spec.name_en,
            name_he=plant_spec.name_he,
            species=plant_spec.species,
            planted_at=plant_spec.planted_date,
            care_profile_id=care_profiles[plant_spec.species].id,
            toxicity_warning=toxicity_warning,
            care_warning=None,
            active=True,
            ai_monitoring_rules={},
            soil_moisture_pct=None,
            sun_hours=None,
        )
        session.add(plant)
        session.flush()
        plants[plant.slug] = plant
    return plants


def _create_daily_logs(session, *, user_id: int, dates: set[date]) -> dict[date, DailyLog]:
    logs: dict[date, DailyLog] = {}
    for capture_date in sorted(dates):
        log = DailyLog(
            user_id=user_id,
            date=capture_date,
            summary=None,
            user_notes=None,
            event_tags=[],
            temperature_c=None,
            completion_status="done",
        )
        session.add(log)
        session.flush()
        logs[capture_date] = log
    return logs


def _attach_plant_to_log(log: DailyLog, plant: Plant) -> None:
    if not any(existing.id == plant.id for existing in log.plants):
        log.plants.append(plant)


def _build_storage_key(plant_spec: PlantSpec, photo_spec: PhotoSpec) -> str:
    capture_date = photo_spec.capture_date.isoformat()
    if plant_spec.planter_folder_name is None:
        return f"{plant_spec.slug}/{capture_date}/{photo_spec.filename}"

    planter_slug = _storage_segment(plant_spec.planter_folder_name)
    return f"{planter_slug}/{plant_spec.slug}/{capture_date}/{photo_spec.filename}"


def _storage_segment(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value).strip().lower()
    collapsed = re.sub(r"\s+", "-", normalized)
    slug = re.sub(r"[^\w.-]+", "-", collapsed, flags=re.UNICODE)
    slug = re.sub(r"-{2,}", "-", slug).strip("-.")
    return slug or "item"


def _parse_date_folder(raw_value: str, *, current_year: int) -> date:
    match = DATE_FOLDER_PATTERN.fullmatch(raw_value)
    if not match:
        raise SourceOfTruthError(
            f"Date folder '{raw_value}' does not match the expected D.M or DD.MM pattern."
        )

    return date(
        year=current_year,
        month=int(match.group("month")),
        day=int(match.group("day")),
    )


def _parse_iso_date(value: object, *, context: str) -> date | None:
    if value is None:
        return None
    if not isinstance(value, str):
        raise SourceOfTruthError(f"{context} must use ISO date strings.")
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise SourceOfTruthError(f"{context} contains an invalid ISO date: '{value}'.") from exc


def _visible_children(path: Path) -> list[Path]:
    return sorted(
        (child for child in path.iterdir() if not child.name.startswith(".")),
        key=lambda child: child.name,
    )


def _toxicity_warning(value: str | None) -> str | None:
    if not value:
        return None
    if value.startswith("לא "):
        return None
    return value


def _require_dict(payload: dict[str, object], key: str) -> dict[str, object]:
    value = payload.get(key)
    if not isinstance(value, dict):
        raise SourceOfTruthError(f"'{key}' must be a JSON object in '{PLANTS_FILENAME}'.")
    return value


def _require_list(payload: dict[str, object], key: str, *, context: str | None = None) -> list[object]:
    value = payload.get(key)
    if not isinstance(value, list):
        prefix = f"{context}." if context else ""
        raise SourceOfTruthError(f"{prefix}{key} must be a JSON array.")
    return value


def _require_str(payload: dict[str, object], key: str, *, context: str) -> str:
    value = payload.get(key)
    if not isinstance(value, str) or not value.strip():
        raise SourceOfTruthError(f"{context}.{key} must be a non-empty string.")
    return value.strip()


def _optional_str(value: object, *, context: str) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str):
        raise SourceOfTruthError(f"{context} must be a string or null.")
    return value


def _require_int(payload: dict[str, object], key: str, *, context: str) -> int:
    value = payload.get(key)
    if not isinstance(value, int):
        raise SourceOfTruthError(f"{context}.{key} must be an integer.")
    return value


def _as_dict(payload: object, *, context: str) -> dict[str, object]:
    if not isinstance(payload, dict):
        raise SourceOfTruthError(f"Each {context} entry in '{PLANTS_FILENAME}' must be an object.")
    return payload


def _assert_unique(values: list[str], label: str) -> None:
    duplicates = sorted({value for value in values if values.count(value) > 1})
    if duplicates:
        raise SourceOfTruthError(f"Duplicate {label} values are not allowed: {', '.join(duplicates)}")
