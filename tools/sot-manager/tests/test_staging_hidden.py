from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).parents[1]))

from app import get_staging_root, clear_staging
import tempfile, json


def _make_source_root(tmp: Path) -> Path:
    root = tmp / "BalconyPhotos"
    root.mkdir()
    (root / "plants.json").write_text(
        json.dumps({
            "balcony": {"name": "Test", "location": "x", "orientation": "south"},
            "planters": [],
            "standalone_plants": [],
        }),
        encoding="utf-8",
    )
    return root


def test_staging_is_hidden_from_loader():
    with tempfile.TemporaryDirectory() as tmp:
        root = _make_source_root(Path(tmp))
        clear_staging(root)
        staging = get_staging_root(root)
        assert staging.name.startswith("."), (
            f"staging dir '{staging.name}' must start with '.' so the loader ignores it"
        )
