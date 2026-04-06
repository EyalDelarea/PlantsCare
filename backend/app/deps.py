from typing import Iterator

from sqlalchemy.orm import Session

from app.database import get_db as _get_db


def get_db() -> Iterator[Session]:
    yield from _get_db()
