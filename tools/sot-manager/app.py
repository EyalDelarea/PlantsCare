from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
from typing import Any
from uuid import uuid4
import zipfile

from dotenv import load_dotenv
from flask import Flask, flash, redirect, render_template, request, send_from_directory, url_for

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_PATH = PROJECT_ROOT / ".env"
load_dotenv(ENV_PATH, override=True)
MANIFEST_FILENAME = ".sot_manager_manifest.json"
DATE_PATTERN = re.compile(r"(?<!\d)(\d{4})(\d{2})(\d{2})(?:[_-]|\b)")
SUPPORTED_UPLOAD_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".heic",
    ".heif",
    ".gif",
    ".bmp",
    ".tif",
    ".tiff",
    ".zip",
}
SUPPORTED_IMAGE_EXTENSIONS = SUPPORTED_UPLOAD_EXTENSIONS - {".zip"}
PREVIEWABLE_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


class SourceOfTruthError(RuntimeError):
    pass


@dataclass(frozen=True)
class PlantOption:
    slug: str
    label: str
    planter_folder: str | None
    plant_folder: str


SESSION_STATE: dict[str, Any] = {
    "initialized": False,
    "config_error": None,
    "last_backup_name": None,
    "last_backup_created_at": None,
}


app = Flask(__name__)
app.secret_key = os.getenv("SECRET_KEY", "sot-manager-dev")
app.config["MAX_CONTENT_LENGTH"] = 512 * 1024 * 1024


def load_environment() -> None:
    load_dotenv(ENV_PATH, override=True)


def get_source_root() -> Path:
    load_environment()
    raw_path = os.getenv("SOURCE_OF_TRUTH_PATH", "").strip()
    if not raw_path:
        raise SourceOfTruthError(
            "SOURCE_OF_TRUTH_PATH is missing. Add it to the repo root .env before using this tool."
        )

    source_root = Path(raw_path).expanduser()
    if not source_root.exists():
        raise SourceOfTruthError(f"SOURCE_OF_TRUTH_PATH does not exist: {source_root}")
    if not source_root.is_dir():
        raise SourceOfTruthError(f"SOURCE_OF_TRUTH_PATH is not a directory: {source_root}")
    if not get_plants_json_path(source_root).is_file():
        raise SourceOfTruthError(f"plants.json was not found under {source_root}")
    return source_root


def get_backup_root(source_root: Path) -> Path:
    return source_root.parent / f"{source_root.name}_backups"


def get_staging_root(source_root: Path) -> Path:
    return source_root / ".staging"


def get_manifest_path(source_root: Path) -> Path:
    return get_staging_root(source_root) / MANIFEST_FILENAME


def get_plants_json_path(source_root: Path) -> Path:
    return source_root / "plants.json"


def next_available_path(path: Path) -> Path:
    if not path.exists():
        return path

    stem = path.stem
    suffix = path.suffix
    counter = 1
    while True:
        candidate = path.with_name(f"{stem}_{counter}{suffix}")
        if not candidate.exists():
            return candidate
        counter += 1


def backup_source_of_truth(source_root: Path) -> Path:
    backup_root = get_backup_root(source_root)
    backup_root.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    archive_path = next_available_path(backup_root / f"backup_{timestamp}.zip")

    with zipfile.ZipFile(archive_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for file_path in sorted(source_root.rglob("*")):
            if not file_path.is_file():
                continue
            archive_name = Path(source_root.name) / file_path.relative_to(source_root)
            archive.write(file_path, arcname=str(archive_name))

    return archive_path


def clear_staging(source_root: Path) -> None:
    staging_root = get_staging_root(source_root)
    if staging_root.exists():
        shutil.rmtree(staging_root)
    staging_root.mkdir(parents=True, exist_ok=True)


def start_new_session() -> Path:
    source_root = get_source_root()
    archive_path = backup_source_of_truth(source_root)
    clear_staging(source_root)
    SESSION_STATE["initialized"] = True
    SESSION_STATE["config_error"] = None
    SESSION_STATE["last_backup_name"] = archive_path.name
    SESSION_STATE["last_backup_created_at"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    return archive_path


def ensure_session_initialized() -> None:
    if SESSION_STATE["initialized"]:
        return

    try:
        start_new_session()
    except SourceOfTruthError as exc:
        SESSION_STATE["config_error"] = str(exc)


def load_plants_payload(source_root: Path) -> dict[str, Any]:
    plants_path = get_plants_json_path(source_root)
    with plants_path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def atomic_write_json(path: Path, payload: dict[str, Any]) -> None:
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
        temp_path = Path(handle.name)
    temp_path.replace(path)


def load_manifest(source_root: Path) -> dict[str, Any]:
    manifest_path = get_manifest_path(source_root)
    if not manifest_path.exists():
        return {"items": []}

    with manifest_path.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)
    if not isinstance(payload, dict) or not isinstance(payload.get("items"), list):
        return {"items": []}
    return payload


def save_manifest(source_root: Path, manifest: dict[str, Any]) -> None:
    manifest_path = get_manifest_path(source_root)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    with manifest_path.open("w", encoding="utf-8") as handle:
        json.dump(manifest, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def prune_manifest(source_root: Path) -> dict[str, Any]:
    manifest = load_manifest(source_root)
    staging_root = get_staging_root(source_root)
    valid_items = []
    for item in manifest.get("items", []):
        staged_name = item.get("staged_name")
        if not staged_name:
            continue
        if (staging_root / staged_name).is_file():
            valid_items.append(item)

    if valid_items != manifest.get("items", []):
        manifest["items"] = valid_items
        save_manifest(source_root, manifest)
    else:
        manifest["items"] = valid_items

    return manifest


def infer_date_from_filename(filename: str) -> str | None:
    match = DATE_PATTERN.search(Path(filename).stem)
    if match is None:
        return None

    year, month, day = match.groups()
    try:
        parsed = date(int(year), int(month), int(day))
    except ValueError:
        return None
    return f"{parsed.day}.{parsed.month}"


def staged_filename_for(original_name: str) -> str:
    suffix = Path(original_name).suffix.lower()
    return f"{datetime.now():%Y%m%d%H%M%S}_{uuid4().hex}{suffix}"


def stage_stream(source_root: Path, stream, original_name: str) -> dict[str, Any]:
    staging_root = get_staging_root(source_root)
    staging_root.mkdir(parents=True, exist_ok=True)
    staged_name = staged_filename_for(original_name)
    target_path = staging_root / staged_name

    with target_path.open("wb") as handle:
        shutil.copyfileobj(stream, handle)

    inferred_date = infer_date_from_filename(original_name)
    return {
        "id": uuid4().hex,
        "original_name": original_name,
        "staged_name": staged_name,
        "inferred_date": inferred_date,
        "parse_error": None if inferred_date else "Could not read a YYYYMMDD date from the filename.",
    }


def append_staged_item(source_root: Path, item: dict[str, Any]) -> None:
    manifest = prune_manifest(source_root)
    manifest["items"].append(item)
    save_manifest(source_root, manifest)


def stage_uploaded_photo(source_root: Path, uploaded_file) -> bool:
    original_name = Path(uploaded_file.filename or "").name
    if not original_name:
        return False

    suffix = Path(original_name).suffix.lower()
    if suffix not in SUPPORTED_IMAGE_EXTENSIONS:
        return False

    item = stage_stream(source_root, uploaded_file.stream, original_name)
    append_staged_item(source_root, item)
    return True


def stage_uploaded_zip(source_root: Path, uploaded_file) -> tuple[int, int]:
    added = 0
    skipped = 0

    try:
        with zipfile.ZipFile(uploaded_file.stream) as archive:
            for member in archive.infolist():
                if member.is_dir():
                    continue
                original_name = Path(member.filename).name
                if not original_name or original_name.startswith("._"):
                    skipped += 1
                    continue

                suffix = Path(original_name).suffix.lower()
                if suffix not in SUPPORTED_IMAGE_EXTENSIONS:
                    skipped += 1
                    continue

                with archive.open(member) as file_handle:
                    item = stage_stream(source_root, file_handle, original_name)
                append_staged_item(source_root, item)
                added += 1
    except zipfile.BadZipFile as exc:
        raise SourceOfTruthError(f"Invalid zip upload: {uploaded_file.filename}") from exc

    return added, skipped


def sort_key_for_date_folder(folder_name: str | None) -> tuple[int, int]:
    if not folder_name:
        return (99, 99)

    try:
        day_str, month_str = folder_name.split(".", maxsplit=1)
        return (int(month_str), int(day_str))
    except (TypeError, ValueError):
        return (99, 99)


def build_plant_options(payload: dict[str, Any]) -> list[PlantOption]:
    options: list[PlantOption] = []
    planters = sorted(payload.get("planters", []), key=lambda planter: planter.get("order_index", 0))
    for planter in planters:
        planter_folder = planter.get("folder_name")
        plants = sorted(planter.get("plants", []), key=lambda plant: plant.get("position_index", 0))
        for plant in plants:
            slug = plant.get("slug", "").strip()
            plant_folder = plant.get("folder_name", "").strip()
            if not slug or not plant_folder:
                continue
            label = f"{planter_folder} / {plant.get('name_he') or plant_folder}"
            options.append(
                PlantOption(
                    slug=slug,
                    label=label,
                    planter_folder=planter_folder,
                    plant_folder=plant_folder,
                )
            )

    standalone_plants = sorted(
        payload.get("standalone_plants", []),
        key=lambda plant: plant.get("position_index", 0),
    )
    for plant in standalone_plants:
        slug = plant.get("slug", "").strip()
        plant_folder = plant.get("folder_name", "").strip()
        if not slug or not plant_folder:
            continue
        label = f"Standalone / {plant.get('name_he') or plant_folder}"
        options.append(
            PlantOption(
                slug=slug,
                label=label,
                planter_folder=None,
                plant_folder=plant_folder,
            )
        )

    return options


def build_planter_choices(payload: dict[str, Any]) -> list[dict[str, Any]]:
    planters = sorted(payload.get("planters", []), key=lambda planter: planter.get("order_index", 0))
    return [
        {
            "folder_name": planter.get("folder_name"),
            "label": planter.get("folder_name"),
        }
        for planter in planters
        if planter.get("folder_name")
    ]


def build_pending_items(source_root: Path) -> list[dict[str, Any]]:
    manifest = prune_manifest(source_root)
    items = []
    for item in manifest.get("items", []):
        staged_name = item["staged_name"]
        extension = Path(staged_name).suffix.lower()
        items.append(
            {
                **item,
                "previewable": extension in PREVIEWABLE_IMAGE_EXTENSIONS,
            }
        )

    return sorted(
        items,
        key=lambda item: (
            sort_key_for_date_folder(item.get("inferred_date")),
            item.get("original_name", "").lower(),
        ),
    )


def require_source_root() -> Path | None:
    ensure_session_initialized()
    try:
        source_root = get_source_root()
    except SourceOfTruthError as exc:
        SESSION_STATE["config_error"] = str(exc)
        flash(str(exc), "error")
        return None
    else:
        SESSION_STATE["config_error"] = None
        return source_root


def find_manifest_item(source_root: Path, item_id: str) -> dict[str, Any] | None:
    manifest = prune_manifest(source_root)
    for item in manifest.get("items", []):
        if item.get("id") == item_id:
            return item
    return None


def remove_manifest_item(source_root: Path, item_id: str) -> bool:
    manifest = prune_manifest(source_root)
    item_to_remove = None
    remaining_items = []
    for item in manifest.get("items", []):
        if item.get("id") == item_id:
            item_to_remove = item
            continue
        remaining_items.append(item)

    if item_to_remove is None:
        return False

    staged_path = get_staging_root(source_root) / item_to_remove["staged_name"]
    if staged_path.exists():
        staged_path.unlink()

    manifest["items"] = remaining_items
    save_manifest(source_root, manifest)
    return True


def slug_exists(payload: dict[str, Any], slug: str) -> bool:
    for option in build_plant_options(payload):
        if option.slug == slug:
            return True
    return False


def validate_slug(slug: str) -> bool:
    return bool(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug))


def add_watering_event_to_payload(payload: dict[str, Any], *, slugs: list[str], iso_date: str) -> None:
    slug_set = set(slugs)
    all_plants = [
        plant
        for planter in payload.get("planters", [])
        for plant in planter.get("plants", [])
    ] + payload.get("standalone_plants", [])

    for plant in all_plants:
        if plant.get("slug") not in slug_set:
            continue
        events: list[str] = plant.setdefault("watering_events", [])
        if iso_date not in events:
            events.append(iso_date)
            events.sort()


@app.get("/")
def index():
    ensure_session_initialized()

    try:
        source_root = get_source_root()
        payload = load_plants_payload(source_root)
    except (SourceOfTruthError, json.JSONDecodeError) as exc:
        SESSION_STATE["config_error"] = str(exc)
        return render_template(
            "index.html",
            config_error=str(exc),
            source_root=None,
            backup_root=None,
            last_backup_name=SESSION_STATE["last_backup_name"],
            last_backup_created_at=SESSION_STATE["last_backup_created_at"],
            pending_items=[],
            plant_options=[],
            planter_choices=[],
        )
    else:
        SESSION_STATE["config_error"] = None

    return render_template(
        "index.html",
        config_error=None,
        source_root=source_root,
        backup_root=get_backup_root(source_root),
        last_backup_name=SESSION_STATE["last_backup_name"],
        last_backup_created_at=SESSION_STATE["last_backup_created_at"],
        pending_items=build_pending_items(source_root),
        plant_options=build_plant_options(payload),
        planter_choices=build_planter_choices(payload),
    )


@app.post("/session/new")
def new_session():
    try:
        archive_path = start_new_session()
    except SourceOfTruthError as exc:
        SESSION_STATE["config_error"] = str(exc)
        flash(str(exc), "error")
        return redirect(url_for("index"))

    flash(f"Created backup {archive_path.name} and cleared staging.", "success")
    return redirect(url_for("index"))


@app.post("/photos/upload")
def upload_photos():
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))

    uploads = [file for file in request.files.getlist("photos") if file and file.filename]
    if not uploads:
        flash("Choose one or more photos or zip files first.", "error")
        return redirect(url_for("index"))

    added = 0
    skipped = 0
    try:
        for uploaded_file in uploads:
            suffix = Path(uploaded_file.filename).suffix.lower()
            if suffix == ".zip":
                zip_added, zip_skipped = stage_uploaded_zip(source_root, uploaded_file)
                added += zip_added
                skipped += zip_skipped
                continue

            if stage_uploaded_photo(source_root, uploaded_file):
                added += 1
            else:
                skipped += 1
    except SourceOfTruthError as exc:
        flash(str(exc), "error")
        return redirect(url_for("index"))

    if added:
        flash(f"Added {added} photo(s) to staging.", "success")
    if skipped:
        flash(f"Skipped {skipped} unsupported file(s).", "warning")
    return redirect(url_for("index"))


@app.post("/photos/remove/<item_id>")
def remove_photo(item_id: str):
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))

    if remove_manifest_item(source_root, item_id):
        flash("Removed the staged file.", "success")
    else:
        flash("Could not find that staged file.", "warning")
    return redirect(url_for("index"))


@app.post("/photos/cancel")
def cancel_photos():
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))

    clear_staging(source_root)
    flash("Cleared staging. No source-of-truth files were changed.", "success")
    return redirect(url_for("index"))


@app.post("/photos/confirm")
def confirm_photos():
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))

    try:
        payload = load_plants_payload(source_root)
    except json.JSONDecodeError as exc:
        flash(f"plants.json is invalid JSON: {exc}", "error")
        return redirect(url_for("index"))

    options_by_slug = {option.slug: option for option in build_plant_options(payload)}
    pending_items = build_pending_items(source_root)
    if not pending_items:
        flash("There are no staged photos to confirm.", "warning")
        return redirect(url_for("index"))

    missing_assignments = []
    blocking_errors = []
    assignments: dict[str, PlantOption] = {}
    for item in pending_items:
        if item.get("parse_error"):
            blocking_errors.append(f"{item['original_name']}: {item['parse_error']}")
            continue

        selected_slug = request.form.get(f"assignment_{item['id']}", "").strip()
        if not selected_slug:
            missing_assignments.append(item["original_name"])
            continue
        if selected_slug not in options_by_slug:
            blocking_errors.append(f"{item['original_name']}: invalid plant selection")
            continue

        assignments[item["id"]] = options_by_slug[selected_slug]

    if missing_assignments:
        flash(
            f"Assign every staged photo before confirming. Missing: {', '.join(missing_assignments[:5])}",
            "error",
        )
        return redirect(url_for("index"))

    if blocking_errors:
        flash(f"Fix staged photo errors before confirming. {blocking_errors[0]}", "error")
        return redirect(url_for("index"))

    copied = 0
    staging_root = get_staging_root(source_root)
    try:
        for item in pending_items:
            option = assignments[item["id"]]
            if option.planter_folder:
                target_root = source_root / option.planter_folder / option.plant_folder
            else:
                target_root = source_root / option.plant_folder
            dated_root = target_root / item["inferred_date"]
            dated_root.mkdir(parents=True, exist_ok=True)

            source_path = staging_root / item["staged_name"]
            target_path = next_available_path(dated_root / item["original_name"])
            shutil.copy2(source_path, target_path)
            copied += 1
    except OSError as exc:
        flash(
            f"Copy failed after {copied} file(s). Staging was left in place so you can inspect and retry. {exc}",
            "error",
        )
        return redirect(url_for("index"))

    clear_staging(source_root)
    flash(f"Copied {copied} photo(s) into the source of truth.", "success")
    return redirect(url_for("index"))


@app.post("/plants")
def add_plant():
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))

    try:
        payload = load_plants_payload(source_root)
    except json.JSONDecodeError as exc:
        flash(f"plants.json is invalid JSON: {exc}", "error")
        return redirect(url_for("index"))

    name_he = request.form.get("name_he", "").strip()
    name_en = request.form.get("name_en", "").strip()
    slug = request.form.get("slug", "").strip()
    species = request.form.get("species", "").strip()
    position_label = request.form.get("position_label", "").strip()
    position_index_raw = request.form.get("position_index", "").strip()
    planter_folder = request.form.get("planter", "").strip()
    planted_date = request.form.get("planted_date", "").strip() or None

    if not all([name_he, name_en, slug, species, position_label, position_index_raw, planter_folder]):
        flash("Fill every required plant field before submitting.", "error")
        return redirect(url_for("index"))

    if not validate_slug(slug):
        flash("Slug must be lowercase and use only letters, numbers, and hyphens.", "error")
        return redirect(url_for("index"))

    if slug_exists(payload, slug):
        flash(f"Slug already exists in plants.json: {slug}", "error")
        return redirect(url_for("index"))

    try:
        position_index = int(position_index_raw)
    except ValueError:
        flash("Position index must be an integer.", "error")
        return redirect(url_for("index"))

    if position_index < 0:
        flash("Position index must be zero or greater.", "error")
        return redirect(url_for("index"))

    if planted_date:
        try:
            date.fromisoformat(planted_date)
        except ValueError:
            flash("Planting date must use YYYY-MM-DD.", "error")
            return redirect(url_for("index"))

    new_plant = {
        "folder_name": name_he,
        "name_en": name_en,
        "name_he": name_he,
        "slug": slug,
        "species": species,
        "position_index": position_index,
        "position_label": position_label,
        "planted_date": planted_date,
        "watering_events": [],
    }

    if planter_folder == "__standalone__":
        standalone_plants = payload.setdefault("standalone_plants", [])
        if any(plant.get("folder_name") == name_he for plant in standalone_plants):
            flash(f"A standalone plant already uses the folder name {name_he}.", "error")
            return redirect(url_for("index"))
        if (source_root / name_he).exists():
            flash(f"A source-of-truth folder already exists at {source_root / name_he}.", "error")
            return redirect(url_for("index"))

        standalone_plants.append(new_plant)
        standalone_plants.sort(key=lambda plant: plant.get("position_index", 0))
        target_folder = source_root / name_he
    else:
        planter = next(
            (candidate for candidate in payload.get("planters", []) if candidate.get("folder_name") == planter_folder),
            None,
        )
        if planter is None:
            flash(f"Planter not found in plants.json: {planter_folder}", "error")
            return redirect(url_for("index"))

        planter_plants = planter.setdefault("plants", [])
        if any(plant.get("folder_name") == name_he for plant in planter_plants):
            flash(f"{planter_folder} already has a plant folder named {name_he}.", "error")
            return redirect(url_for("index"))
        target_folder = source_root / planter_folder / name_he
        if target_folder.exists():
            flash(f"A source-of-truth folder already exists at {target_folder}.", "error")
            return redirect(url_for("index"))

        planter_plants.append(new_plant)
        planter_plants.sort(key=lambda plant: plant.get("position_index", 0))

    try:
        target_folder.mkdir(parents=True, exist_ok=False)
        atomic_write_json(get_plants_json_path(source_root), payload)
    except Exception as exc:
        if target_folder.exists():
            target_folder.rmdir()
        flash(f"Could not create the plant cleanly: {exc}", "error")
        return redirect(url_for("index"))

    flash(f"Created {name_he} and updated plants.json.", "success")
    return redirect(url_for("index"))


@app.post("/watering")
def add_watering():
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))

    try:
        payload = load_plants_payload(source_root)
    except json.JSONDecodeError as exc:
        flash(f"plants.json is invalid JSON: {exc}", "error")
        return redirect(url_for("index"))

    iso_date = request.form.get("watering_date", "").strip()
    selected_slugs = request.form.getlist("watering_slugs")

    if not iso_date:
        flash("Choose a date before logging watering.", "error")
        return redirect(url_for("index"))

    try:
        date.fromisoformat(iso_date)
    except ValueError:
        flash("Watering date must use YYYY-MM-DD format.", "error")
        return redirect(url_for("index"))

    if not selected_slugs:
        flash("Select at least one plant.", "error")
        return redirect(url_for("index"))

    options_by_slug = {option.slug for option in build_plant_options(payload)}
    invalid = [s for s in selected_slugs if s not in options_by_slug]
    if invalid:
        flash(f"Unknown plant slug(s): {', '.join(invalid)}", "error")
        return redirect(url_for("index"))

    add_watering_event_to_payload(payload, slugs=selected_slugs, iso_date=iso_date)
    atomic_write_json(get_plants_json_path(source_root), payload)
    flash(f"Logged watering on {iso_date} for {len(selected_slugs)} plant(s).", "success")
    return redirect(url_for("index"))


@app.get("/staging/<path:filename>")
def staging_file(filename: str):
    source_root = require_source_root()
    if source_root is None:
        return redirect(url_for("index"))
    return send_from_directory(get_staging_root(source_root), filename)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5001, debug=True)
