"""Tests for the _compute_trend helper in the balcony API."""
from datetime import datetime, timedelta

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.balcony import _compute_trend
from app.database import Base
from app.models import AIAnalysis, Balcony, Plant, Planter, User


TEST_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def db(setup_db):
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def plant(db):
    user = User(username="tester", hashed_password="hashed")
    db.add(user)
    db.flush()
    balcony = Balcony(name="Test", location="TLV", orientation="south", user_id=user.id)
    db.add(balcony)
    db.flush()
    planter = Planter(balcony_id=balcony.id, name="Planter1", order_index=1)
    db.add(planter)
    db.flush()
    p = Plant(
        slug="test-plant",
        planter_id=planter.id,
        position_index=1,
        position_label="1",
        name_en="Test Plant",
        name_he="צמח בדיקה",
        species="Testus plantus",
        active=True,
    )
    db.add(p)
    db.flush()
    return p


def _add_analyses(db, plant_id, statuses):
    """Add analyses in chronological order (oldest first)."""
    base_time = datetime(2024, 1, 1, 12, 0, 0)
    for i, status in enumerate(statuses):
        analysis = AIAnalysis(
            plant_id=plant_id,
            status=status,
            created_at=base_time + timedelta(days=i),
        )
        db.add(analysis)
    db.flush()


def test_fewer_than_2_analyses_returns_none(db, plant):
    """No trend when there are fewer than 2 analyses."""
    _add_analyses(db, plant.id, ["healthy"])
    assert _compute_trend(db, plant.id) is None


def test_zero_analyses_returns_none(db, plant):
    """No trend when there are no analyses."""
    assert _compute_trend(db, plant.id) is None


def test_improving_trend(db, plant):
    """Scores decreasing over time (healthy < caution) → 'משתפר'."""
    # older: critical, stress (high scores) → newer: healthy, caution (low scores)
    _add_analyses(db, plant.id, ["critical", "stress", "caution", "healthy"])
    result = _compute_trend(db, plant.id)
    assert result == "משתפר"


def test_declining_trend(db, plant):
    """Scores increasing over time → 'מדרדר'."""
    # older: healthy, caution → newer: stress, critical
    _add_analyses(db, plant.id, ["healthy", "caution", "stress", "critical"])
    result = _compute_trend(db, plant.id)
    assert result == "מדרדר"


def test_stable_trend(db, plant):
    """Consistent status → 'יציב'."""
    _add_analyses(db, plant.id, ["caution", "caution", "caution", "caution"])
    result = _compute_trend(db, plant.id)
    assert result == "יציב"


def test_exactly_2_analyses_improving(db, plant):
    """Edge case: exactly 2 analyses, improving."""
    _add_analyses(db, plant.id, ["critical", "healthy"])
    result = _compute_trend(db, plant.id)
    assert result == "משתפר"


def test_exactly_2_analyses_declining(db, plant):
    """Edge case: exactly 2 analyses, declining."""
    _add_analyses(db, plant.id, ["healthy", "critical"])
    result = _compute_trend(db, plant.id)
    assert result == "מדרדר"


def test_non_scored_statuses_excluded(db, plant):
    """Analyses with statuses not in STATUS_SCORE (e.g. 'pending') are ignored."""
    # Only 'pending' analyses exist — should return None
    _add_analyses(db, plant.id, ["pending", "pending", "pending"])
    result = _compute_trend(db, plant.id)
    assert result is None


def test_respects_n_limit(db, plant):
    """Only the last n analyses are considered."""
    # Add 6 analyses: first two are big declines (old), last 5 are all healthy → improving
    _add_analyses(db, plant.id, ["healthy", "critical", "healthy", "healthy", "healthy", "healthy"])
    # With n=5, the oldest entry ("healthy") and oldest decline ("critical") are cut off
    # Last 5: critical, healthy, healthy, healthy, healthy
    # first_half=[critical], second_half=[healthy, healthy, healthy, healthy]
    # avg_first=3, avg_second=0 → diff = -3 → improving
    result = _compute_trend(db, plant.id, n=5)
    assert result == "משתפר"
