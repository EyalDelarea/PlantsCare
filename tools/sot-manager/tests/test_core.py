from pathlib import Path
import json, sys, tempfile
sys.path.insert(0, str(Path(__file__).parents[1]))

from app import (
    backup_source_of_truth,
    clear_staging,
    get_staging_root,
    infer_date_from_filename,
    stage_stream,
    append_staged_item,
    build_plant_options,
    slug_exists,
    validate_slug,
)
import io


def _make_source_root(tmp: Path, planters=None, standalone=None) -> Path:
    root = tmp / "BalconyPhotos"
    root.mkdir()
    payload = {
        "balcony": {"name": "Test", "location": "x", "orientation": "south"},
        "planters": planters or [],
        "standalone_plants": standalone or [],
    }
    (root / "plants.json").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    return root


# --- backup ---

def test_backup_creates_zip():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        archive = backup_source_of_truth(root)
        assert archive.suffix == ".zip"
        assert archive.exists()


def test_backup_contains_plants_json():
    import zipfile
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        archive = backup_source_of_truth(root)
        with zipfile.ZipFile(archive) as zf:
            names = zf.namelist()
        assert any("plants.json" in name for name in names)


# --- staging ---

def test_clear_staging_creates_hidden_dir():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        staging = get_staging_root(root)
        assert staging.exists()
        assert staging.name.startswith(".")


def test_stage_stream_writes_file():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        data = b"fake image bytes"
        item = stage_stream(root, io.BytesIO(data), "20260417_120000.jpg")
        staged_path = get_staging_root(root) / item["staged_name"]
        assert staged_path.exists()
        assert staged_path.read_bytes() == data


def test_stage_stream_infers_date():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        item = stage_stream(root, io.BytesIO(b"x"), "20260417_120000.jpg")
        assert item["inferred_date"] == "17.4"


def test_stage_stream_no_date_sets_parse_error():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        item = stage_stream(root, io.BytesIO(b"x"), "no_date_here.jpg")
        assert item["parse_error"] is not None
        assert item["inferred_date"] is None


# --- date inference ---

def test_infer_date_standard_google_photos():
    assert infer_date_from_filename("20260407_103232.jpg") == "7.4"


def test_infer_date_not_found():
    assert infer_date_from_filename("random_file.jpg") is None


def test_infer_date_invalid_calendar():
    assert infer_date_from_filename("20261399_000000.jpg") is None


# --- slug validation ---

def test_validate_slug_valid():
    assert validate_slug("chrysanthemum-p1") is True


def test_validate_slug_uppercase_rejected():
    assert validate_slug("Chrysanthemum") is False


def test_validate_slug_spaces_rejected():
    assert validate_slug("white chrysanthemum") is False


# --- plant options ---

def test_build_plant_options_planter_plant():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(
            Path(tmp),
            planters=[{
                "folder_name": "אדנית 1",
                "order_index": 1,
                "location_description": None,
                "plants": [{
                    "folder_name": "חרצית",
                    "name_en": "Chrysanthemum",
                    "name_he": "חרצית",
                    "slug": "chrysanthemum-p1",
                    "species": "Chrysanthemum morifolium",
                    "position_index": 0,
                    "position_label": "ימין",
                    "planted_date": None,
                    "watering_events": [],
                }],
            }],
        )
        payload = json.loads((root / "plants.json").read_text())
        options = build_plant_options(payload)
        assert len(options) == 1
        assert options[0].slug == "chrysanthemum-p1"
        assert options[0].planter_folder == "אדנית 1"


def test_slug_exists_true():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(
            Path(tmp),
            standalone=[{
                "folder_name": "עץ",
                "name_en": "Tree",
                "name_he": "עץ",
                "slug": "tree",
                "species": "Olea europaea",
                "position_index": 0,
                "position_label": "מרכז",
                "planted_date": None,
                "watering_events": [],
            }],
        )
        payload = json.loads((root / "plants.json").read_text())
        assert slug_exists(payload, "tree") is True
        assert slug_exists(payload, "does-not-exist") is False
