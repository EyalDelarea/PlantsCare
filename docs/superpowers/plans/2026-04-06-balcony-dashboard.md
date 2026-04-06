# Balcony Plant Health Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Hebrew-first, RTL, mobile-friendly balcony plant health dashboard with photo uploads, AI-assisted analysis, watering logs, and persistent plant history — running fully locally via Docker Compose.

**Architecture:** Next.js 14 frontend (App Router, RTL, next-intl) talks to a FastAPI backend via REST. Photos stored in MinIO (S3-compatible). AI analysis runs as Celery tasks on Redis. PostgreSQL persists all structured data. LLM provider is swappable via env var.

**Tech Stack:** Next.js 14, TypeScript, Tailwind CSS, next-intl · FastAPI, SQLAlchemy 2.0, Alembic, Celery, Redis · PostgreSQL 16, MinIO · anthropic / openai / google-generativeai SDKs · Docker Compose · pytest, React Testing Library

---

## File Map

### Root
```
balcony/
├── docker-compose.yml
├── .env.example
└── docs/
```

### Backend
```
backend/
├── Dockerfile
├── requirements.txt
├── pytest.ini
├── alembic.ini
├── alembic/versions/
├── seed/seed.py
├── app/
│   ├── main.py                      # FastAPI app factory, routers
│   ├── config.py                    # Settings (pydantic-settings)
│   ├── database.py                  # SQLAlchemy engine + session
│   ├── deps.py                      # FastAPI dependencies (get_db, get_current_user)
│   ├── models/
│   │   ├── user.py
│   │   ├── balcony.py               # Balcony, Planter, Plant, CareProfile
│   │   ├── log.py                   # DailyLog, WateringEvent
│   │   ├── photo.py                 # PhotoEntry
│   │   ├── analysis.py              # AIAnalysis, AnalysisPhoto, FollowupAnswer
│   │   └── status.py                # PlantStatusHistory, Notification
│   ├── schemas/
│   │   ├── auth.py
│   │   ├── balcony.py
│   │   ├── log.py
│   │   ├── photo.py
│   │   ├── analysis.py
│   │   └── status.py
│   ├── api/
│   │   ├── auth.py
│   │   ├── balcony.py               # GET /balcony, /planters, /plants
│   │   ├── photos.py                # POST /photos, GET /photos/compare
│   │   ├── logs.py                  # CRUD /logs
│   │   ├── watering.py              # POST/GET /watering-events
│   │   └── analyses.py              # GET /analyses/:id, POST followup
│   ├── services/
│   │   ├── storage.py               # MinIO wrapper (upload, presigned URL, thumbnail)
│   │   └── analysis_service.py      # Build analysis request, save results
│   ├── tasks/
│   │   ├── celery_app.py            # Celery instance
│   │   ├── thumbnail.py             # generate_thumbnail task
│   │   └── analysis.py              # run_analysis task, run_final_assessment task
│   └── llm/
│       ├── base.py                  # AnalysisRequest, AnalysisResult, LLMAdapter Protocol
│       ├── factory.py               # get_adapter() from LLM_PROVIDER env
│       ├── claude.py                # ClaudeAdapter
│       ├── openai.py                # OpenAIAdapter
│       └── gemini.py                # GeminiAdapter
└── tests/
    ├── conftest.py                  # pytest fixtures: db, client, test user, seed data
    ├── test_auth.py
    ├── test_balcony.py
    ├── test_photos.py
    ├── test_logs.py
    ├── test_watering.py
    ├── test_analyses.py
    └── llm/test_adapters.py
```

### Frontend
```
frontend/
├── Dockerfile
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── messages/he.json                 # All Hebrew UI strings
├── middleware.ts                    # Auth redirect middleware
└── src/
    ├── app/
    │   ├── layout.tsx               # Root layout: dir="rtl", ToxicityBanner, HeatwaveBanner
    │   ├── page.tsx                 # Redirect → /dashboard
    │   ├── login/page.tsx
    │   ├── dashboard/page.tsx
    │   ├── planters/[id]/page.tsx
    │   ├── plants/[id]/page.tsx
    │   ├── logs/page.tsx
    │   ├── logs/new/page.tsx
    │   ├── logs/[id]/page.tsx
    │   ├── compare/page.tsx
    │   └── settings/page.tsx
    ├── components/
    │   ├── layout/
    │   │   ├── Header.tsx
    │   │   ├── NavTabs.tsx
    │   │   ├── ToxicityBanner.tsx
    │   │   └── HeatwaveBanner.tsx
    │   ├── balcony/
    │   │   ├── BalconyMap.tsx
    │   │   └── PlanterSummary.tsx
    │   ├── plants/
    │   │   ├── PlantCard.tsx
    │   │   ├── StatusPill.tsx
    │   │   ├── CareChips.tsx
    │   │   └── StatusHistoryTimeline.tsx
    │   ├── photos/
    │   │   ├── PhotoUploader.tsx
    │   │   ├── PhotoGrid.tsx
    │   │   └── PhotoCompareSplit.tsx
    │   ├── analysis/
    │   │   ├── AnalysisCard.tsx
    │   │   ├── FollowupQuestions.tsx
    │   │   └── ConfidenceBar.tsx
    │   ├── logs/
    │   │   ├── LogEntryCard.tsx
    │   │   └── WateringSheet.tsx
    │   └── ui/
    │       ├── Button.tsx
    │       ├── Badge.tsx
    │       └── Card.tsx
    ├── lib/
    │   ├── api.ts                   # Typed fetch wrapper
    │   ├── auth.ts                  # JWT storage + helpers
    │   └── utils.ts                 # date formatting, status colours
    ├── hooks/
    │   ├── useAnalysisPolling.ts    # Polls GET /analyses/:id until done
    │   └── useAuth.ts
    └── types/index.ts               # All shared TypeScript types
```

---

## Phase 1 — Infrastructure

### Task 1: Docker Compose + project scaffold

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `backend/Dockerfile`
- Create: `backend/requirements.txt`
- Create: `frontend/Dockerfile`

- [ ] **Step 1: Create `docker-compose.yml`**

```yaml
# docker-compose.yml
version: "3.9"
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: balcony
      POSTGRES_USER: balcony
      POSTGRES_PASSWORD: balcony
    ports: ["5432:5432"]
    volumes: [postgres_data:/var/lib/postgresql/data]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  minio:
    image: minio/minio:latest
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    ports: ["9000:9000", "9001:9001"]
    volumes: [minio_data:/data]

  backend:
    build: ./backend
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
    environment:
      DATABASE_URL: postgresql://balcony:balcony@postgres:5432/balcony
      REDIS_URL: redis://redis:6379/0
      MINIO_ENDPOINT: minio:9000
      MINIO_ACCESS_KEY: minioadmin
      MINIO_SECRET_KEY: minioadmin
      MINIO_BUCKET: balcony-photos
      SECRET_KEY: changeme-in-production
      LLM_PROVIDER: claude
      ANTHROPIC_API_KEY: ""
      OPENAI_API_KEY: ""
      GEMINI_API_KEY: ""
    ports: ["8000:8000"]
    volumes: [./backend:/app]
    depends_on: [postgres, redis, minio]

  worker:
    build: ./backend
    command: celery -A app.tasks.celery_app worker --loglevel=info
    environment:
      DATABASE_URL: postgresql://balcony:balcony@postgres:5432/balcony
      REDIS_URL: redis://redis:6379/0
      MINIO_ENDPOINT: minio:9000
      MINIO_ACCESS_KEY: minioadmin
      MINIO_SECRET_KEY: minioadmin
      MINIO_BUCKET: balcony-photos
      SECRET_KEY: changeme-in-production
      LLM_PROVIDER: claude
      ANTHROPIC_API_KEY: ""
      OPENAI_API_KEY: ""
      GEMINI_API_KEY: ""
    volumes: [./backend:/app]
    depends_on: [postgres, redis, minio]

  frontend:
    build: ./frontend
    command: npm run dev
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:8000
    ports: ["3000:3000"]
    volumes: [./frontend:/app, /app/node_modules, /app/.next]
    depends_on: [backend]

volumes:
  postgres_data:
  minio_data:
```

- [ ] **Step 2: Create `.env.example`**

```bash
# .env.example
DATABASE_URL=postgresql://balcony:balcony@localhost:5432/balcony
REDIS_URL=redis://localhost:6379/0
MINIO_ENDPOINT=localhost:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=balcony-photos
SECRET_KEY=changeme-in-production
LLM_PROVIDER=claude
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GEMINI_API_KEY=
```

- [ ] **Step 3: Create `backend/requirements.txt`**

```
fastapi==0.115.0
uvicorn[standard]==0.30.6
sqlalchemy==2.0.36
alembic==1.13.3
psycopg2-binary==2.9.10
pydantic-settings==2.5.2
pydantic[email]==2.9.2
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
python-multipart==0.0.12
boto3==1.35.36
Pillow==10.4.0
celery[redis]==5.4.0
anthropic==0.34.2
openai==1.51.0
google-generativeai==0.8.2
httpx==0.27.2
pytest==8.3.3
pytest-asyncio==0.24.0
httpx==0.27.2
```

- [ ] **Step 4: Create `backend/Dockerfile`**

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
```

- [ ] **Step 5: Scaffold `frontend/` with Next.js**

```bash
cd /path/to/balcony
npx create-next-app@14 frontend \
  --typescript \
  --tailwind \
  --app \
  --no-src-dir \
  --import-alias "@/*"
# Then move src/ structure manually or accept default
```

- [ ] **Step 6: Create `frontend/Dockerfile`**

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
```

- [ ] **Step 7: Commit**

```bash
git add docker-compose.yml .env.example backend/Dockerfile backend/requirements.txt frontend/Dockerfile
git commit -m "feat: docker compose scaffold + project structure"
```

---

### Task 2: Backend base — config, database, app factory

**Files:**
- Create: `backend/app/config.py`
- Create: `backend/app/database.py`
- Create: `backend/app/main.py`
- Create: `backend/pytest.ini`
- Create: `backend/tests/conftest.py`

- [ ] **Step 1: Write failing test for config loading**

```python
# backend/tests/test_config.py
from app.config import settings

def test_settings_loads():
    assert settings.database_url is not None
    assert settings.secret_key is not None
```

Run: `cd backend && pytest tests/test_config.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'app'`

- [ ] **Step 2: Create `backend/app/config.py`**

```python
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str = "postgresql://balcony:balcony@localhost:5432/balcony"
    redis_url: str = "redis://localhost:6379/0"
    secret_key: str = "changeme"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days
    minio_endpoint: str = "localhost:9000"
    minio_access_key: str = "minioadmin"
    minio_secret_key: str = "minioadmin"
    minio_bucket: str = "balcony-photos"
    minio_secure: bool = False
    llm_provider: str = "claude"
    anthropic_api_key: str = ""
    openai_api_key: str = ""
    gemini_api_key: str = ""

    class Config:
        env_file = ".env"

settings = Settings()
```

- [ ] **Step 3: Create `backend/app/database.py`**

```python
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from app.config import settings

engine = create_engine(settings.database_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

class Base(DeclarativeBase):
    pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 4: Create `backend/app/main.py`**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Balcony Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 5: Create `backend/pytest.ini`**

```ini
[pytest]
asyncio_mode = auto
testpaths = tests
```

- [ ] **Step 6: Create `backend/tests/conftest.py`**

```python
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, get_db

TEST_DATABASE_URL = "sqlite:///./test.db"
engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)

@pytest.fixture
def db():
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()

@pytest.fixture
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
```

- [ ] **Step 7: Run tests**

```bash
cd backend && pytest tests/test_config.py -v
```
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add backend/app/ backend/tests/conftest.py backend/pytest.ini
git commit -m "feat: backend config, database, app factory"
```

---

## Phase 2 — Database Models + Migrations

### Task 3: SQLAlchemy models

**Files:**
- Create: `backend/app/models/user.py`
- Create: `backend/app/models/balcony.py`
- Create: `backend/app/models/log.py`
- Create: `backend/app/models/photo.py`
- Create: `backend/app/models/analysis.py`
- Create: `backend/app/models/status.py`
- Create: `backend/app/models/__init__.py`

- [ ] **Step 1: Create `backend/app/models/user.py`**

```python
from datetime import datetime
from sqlalchemy import String, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(128), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
```

- [ ] **Step 2: Create `backend/app/models/balcony.py`**

```python
from typing import Optional
from sqlalchemy import String, Integer, ForeignKey, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class Balcony(Base):
    __tablename__ = "balconies"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(128))
    location: Mapped[str] = mapped_column(String(128))
    orientation: Mapped[str] = mapped_column(String(64))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    planters: Mapped[list["Planter"]] = relationship(back_populates="balcony", order_by="Planter.order_index")

class Planter(Base):
    __tablename__ = "planters"
    id: Mapped[int] = mapped_column(primary_key=True)
    balcony_id: Mapped[int] = mapped_column(ForeignKey("balconies.id"))
    name: Mapped[str] = mapped_column(String(128))
    order_index: Mapped[int] = mapped_column(Integer)
    location_description: Mapped[Optional[str]] = mapped_column(Text)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    balcony: Mapped["Balcony"] = relationship(back_populates="planters")
    plants: Mapped[list["Plant"]] = relationship(back_populates="planter", order_by="Plant.position_index")

class CareProfile(Base):
    __tablename__ = "care_profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    species: Mapped[str] = mapped_column(String(128), unique=True)
    light_notes: Mapped[Optional[str]] = mapped_column(Text)
    watering_notes: Mapped[Optional[str]] = mapped_column(Text)
    heat_notes: Mapped[Optional[str]] = mapped_column(Text)
    risk_notes: Mapped[Optional[str]] = mapped_column(Text)
    followup_question_templates: Mapped[Optional[dict]] = mapped_column(JSON)
    source_version: Mapped[Optional[str]] = mapped_column(String(32))

class Plant(Base):
    __tablename__ = "plants"
    id: Mapped[int] = mapped_column(primary_key=True)
    planter_id: Mapped[int] = mapped_column(ForeignKey("planters.id"))
    position_index: Mapped[int] = mapped_column(Integer)
    name_en: Mapped[str] = mapped_column(String(128))
    name_he: Mapped[str] = mapped_column(String(128))
    species: Mapped[str] = mapped_column(String(128))
    care_profile_id: Mapped[Optional[int]] = mapped_column(ForeignKey("care_profiles.id"))
    sun_tolerance: Mapped[Optional[str]] = mapped_column(String(64))
    heat_sensitivity: Mapped[Optional[str]] = mapped_column(String(64))
    watering_style: Mapped[Optional[str]] = mapped_column(String(64))
    toxicity_warning: Mapped[Optional[str]] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(default=True)
    ai_monitoring_rules: Mapped[Optional[dict]] = mapped_column(JSON)
    planter: Mapped["Planter"] = relationship(back_populates="plants")
    care_profile: Mapped[Optional["CareProfile"]] = relationship()
    status_history: Mapped[list["PlantStatusHistory"]] = relationship(back_populates="plant", order_by="PlantStatusHistory.date.desc()")
```

- [ ] **Step 3: Create `backend/app/models/log.py`**

```python
from datetime import datetime, date
from typing import Optional
from sqlalchemy import String, Integer, ForeignKey, Text, Date, DateTime, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class DailyLog(Base):
    __tablename__ = "daily_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    summary: Mapped[Optional[str]] = mapped_column(Text)
    user_notes: Mapped[Optional[str]] = mapped_column(Text)
    temperature_c: Mapped[Optional[int]] = mapped_column(Integer)
    completion_status: Mapped[str] = mapped_column(String(32), default="draft")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    photos: Mapped[list["PhotoEntry"]] = relationship(back_populates="daily_log")
    watering_events: Mapped[list["WateringEvent"]] = relationship(back_populates="daily_log")

class WateringEvent(Base):
    __tablename__ = "watering_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    plant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("plants.id"))
    planter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planters.id"))
    daily_log_id: Mapped[Optional[int]] = mapped_column(ForeignKey("daily_logs.id"))
    watered: Mapped[bool] = mapped_column(Boolean, default=True)
    until_runoff: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    daily_log: Mapped[Optional["DailyLog"]] = relationship(back_populates="watering_events")
```

- [ ] **Step 4: Create `backend/app/models/photo.py`**

```python
from datetime import datetime, date
from typing import Optional
from sqlalchemy import String, ForeignKey, Text, DateTime, Date
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class PhotoEntry(Base):
    __tablename__ = "photo_entries"
    id: Mapped[int] = mapped_column(primary_key=True)
    daily_log_id: Mapped[Optional[int]] = mapped_column(ForeignKey("daily_logs.id"))
    plant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("plants.id"))
    planter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planters.id"))
    storage_key: Mapped[str] = mapped_column(String(256))
    image_url: Mapped[Optional[str]] = mapped_column(Text)
    thumbnail_url: Mapped[Optional[str]] = mapped_column(Text)
    thumbnail_key: Mapped[Optional[str]] = mapped_column(String(256))
    mime_type: Mapped[str] = mapped_column(String(64))
    capture_date: Mapped[Optional[date]] = mapped_column(Date)
    view_type: Mapped[Optional[str]] = mapped_column(String(32))  # overview/planter/closeup
    uploaded_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    daily_log: Mapped[Optional["DailyLog"]] = relationship(back_populates="photos")
    analyses: Mapped[list["AIAnalysis"]] = relationship(secondary="analysis_photos", back_populates="photos")
```

- [ ] **Step 5: Create `backend/app/models/analysis.py`**

```python
from datetime import datetime
from typing import Optional
from sqlalchemy import String, ForeignKey, Text, DateTime, Float, Boolean, Table, Column, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

analysis_photos = Table(
    "analysis_photos",
    Base.metadata,
    Column("analysis_id", Integer, ForeignKey("ai_analyses.id"), primary_key=True),
    Column("photo_entry_id", Integer, ForeignKey("photo_entries.id"), primary_key=True),
)

class AIAnalysis(Base):
    __tablename__ = "ai_analyses"
    id: Mapped[int] = mapped_column(primary_key=True)
    daily_log_id: Mapped[Optional[int]] = mapped_column(ForeignKey("daily_logs.id"))
    plant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("plants.id"))
    planter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("planters.id"))
    observed_signs: Mapped[Optional[str]] = mapped_column(Text)
    suspected_issues: Mapped[Optional[str]] = mapped_column(Text)  # JSON array as string
    confidence_score: Mapped[Optional[float]] = mapped_column(Float)
    final_assessment: Mapped[Optional[str]] = mapped_column(Text)
    recommended_actions: Mapped[Optional[str]] = mapped_column(Text)  # JSON array
    uncertainty_note: Mapped[Optional[str]] = mapped_column(Text)
    follow_up_questions: Mapped[Optional[str]] = mapped_column(Text)  # JSON array
    requires_followup: Mapped[bool] = mapped_column(Boolean, default=False)
    status: Mapped[str] = mapped_column(String(32), default="pending")
    # status: pending | processing | pending_followup | done | failed
    raw_response: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    photos: Mapped[list["PhotoEntry"]] = relationship(secondary=analysis_photos, back_populates="analyses")
    followup_answers: Mapped[list["FollowupAnswer"]] = relationship(back_populates="analysis")

class FollowupAnswer(Base):
    __tablename__ = "followup_answers"
    id: Mapped[int] = mapped_column(primary_key=True)
    analysis_id: Mapped[int] = mapped_column(ForeignKey("ai_analyses.id"))
    question_text: Mapped[str] = mapped_column(Text)
    answer_text: Mapped[str] = mapped_column(Text)
    answered_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    analysis: Mapped["AIAnalysis"] = relationship(back_populates="followup_answers")
```

- [ ] **Step 6: Create `backend/app/models/status.py`**

```python
from datetime import datetime, date
from typing import Optional
from sqlalchemy import String, ForeignKey, Text, DateTime, Date
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class PlantStatusHistory(Base):
    __tablename__ = "plant_status_history"
    id: Mapped[int] = mapped_column(primary_key=True)
    plant_id: Mapped[int] = mapped_column(ForeignKey("plants.id"))
    status: Mapped[str] = mapped_column(String(64))
    date: Mapped[date] = mapped_column(Date, nullable=False)
    source: Mapped[str] = mapped_column(String(16), default="manual")  # ai | manual
    notes: Mapped[Optional[str]] = mapped_column(Text)
    plant: Mapped["Plant"] = relationship(back_populates="status_history")

class Notification(Base):
    __tablename__ = "notifications"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    type: Mapped[str] = mapped_column(String(64))
    message: Mapped[str] = mapped_column(Text)
    read: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
```

- [ ] **Step 7: Create `backend/app/models/__init__.py`**

```python
from app.models.user import User
from app.models.balcony import Balcony, Planter, Plant, CareProfile
from app.models.log import DailyLog, WateringEvent
from app.models.photo import PhotoEntry
from app.models.analysis import AIAnalysis, FollowupAnswer, analysis_photos
from app.models.status import PlantStatusHistory, Notification

__all__ = [
    "User", "Balcony", "Planter", "Plant", "CareProfile",
    "DailyLog", "WateringEvent", "PhotoEntry",
    "AIAnalysis", "FollowupAnswer", "analysis_photos",
    "PlantStatusHistory", "Notification",
]
```

- [ ] **Step 8: Write model smoke test**

```python
# backend/tests/test_models.py
from app.models import User, Planter, Plant, AIAnalysis, FollowupAnswer, PlantStatusHistory

def test_models_importable():
    assert User.__tablename__ == "users"
    assert Planter.__tablename__ == "planters"
    assert Plant.__tablename__ == "plants"
    assert AIAnalysis.__tablename__ == "ai_analyses"
    assert FollowupAnswer.__tablename__ == "followup_answers"
    assert PlantStatusHistory.__tablename__ == "plant_status_history"
```

Run: `cd backend && pytest tests/test_models.py -v`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add backend/app/models/ backend/tests/test_models.py
git commit -m "feat: sqlalchemy models (user, balcony, log, photo, analysis, status)"
```

---

### Task 4: Alembic migrations + seed data

**Files:**
- Create: `backend/alembic.ini`
- Create: `backend/alembic/env.py`
- Create: `backend/seed/seed.py`

- [ ] **Step 1: Init Alembic**

```bash
cd backend && alembic init alembic
```

- [ ] **Step 2: Edit `backend/alembic/env.py`** — add target_metadata

```python
# In alembic/env.py, replace the target_metadata line:
from app.database import Base
from app.models import *  # noqa — registers all models
target_metadata = Base.metadata
```

Also update the `sqlalchemy.url` in `alembic.ini`:
```ini
sqlalchemy.url = postgresql://balcony:balcony@localhost:5432/balcony
```

- [ ] **Step 3: Generate initial migration**

```bash
cd backend && alembic revision --autogenerate -m "initial schema"
```

Expected: Creates `alembic/versions/xxxx_initial_schema.py`

- [ ] **Step 4: Apply migration**

```bash
cd backend && alembic upgrade head
```

Expected: All tables created in PostgreSQL

- [ ] **Step 5: Create `backend/seed/seed.py`**

```python
"""
Run with: cd backend && python -m seed.seed
Creates: 1 user, 1 balcony, 4 planters, 13 plants, 8 care profiles
"""
import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from passlib.context import CryptContext
from app.models import User, Balcony, Planter, Plant, CareProfile
from app.database import Base

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://balcony:balcony@localhost:5432/balcony")
engine = create_engine(DATABASE_URL)
Session = sessionmaker(bind=engine)
pwd_context = CryptContext(schemes=["bcrypt"])

CARE_PROFILES = [
    {
        "species": "Chrysanthemum",
        "light_notes": "Full sun; protect from harshest afternoon hours on very hot days.",
        "watering_notes": "Keep soil evenly moist, never waterlogged. Avoid overhead watering.",
        "heat_notes": "Heat-sensitive flowering plant. Midday droop is not always disease.",
        "risk_notes": "Powdery mildew, flower droop, heat stress.",
        "followup_question_templates": {
            "questions": [
                "Do you see white powder on leaves or stems?",
                "Are only flowers drooping, or also leaves?",
                "Did the plant recover by evening?"
            ]
        },
        "source_version": "v1",
    },
    {
        "species": "Nasturtium",
        "light_notes": "Sun to half-shade. Afternoon relief beneficial in Israeli summer.",
        "watering_notes": "Airy, well-drained soil. Do not over-fertilize.",
        "heat_notes": "Treat midday wilt differently from true decline.",
        "risk_notes": "Heat stress, sparse flowering, aphids.",
        "followup_question_templates": {
            "questions": [
                "Is it getting strong afternoon sun?",
                "Do you see many leaves but few flowers?",
                "Are insects or sticky residue visible?"
            ]
        },
        "source_version": "v1",
    },
    {
        "species": "Spider Plant",
        "light_notes": "Indirect or filtered light. More sun-sensitive than balcony neighbors.",
        "watering_notes": "Water when upper soil dries, until runoff. Empty excess water.",
        "heat_notes": "Sun-sensitive compared with other balcony plants.",
        "risk_notes": "Brown tips (sun/salts/watering), sun scorch, root rot.",
        "followup_question_templates": {
            "questions": [
                "Are the leaf tips dry brown, pale scorched, or yellow/soft?",
                "Does this plant receive direct midday or afternoon sun?",
                "Did you water until runoff recently?"
            ]
        },
        "source_version": "v1",
    },
    {
        "species": "Myrtle",
        "light_notes": "Mediterranean plant, suitable for local conditions.",
        "watering_notes": "Good drainage essential. Enough soil volume in container.",
        "heat_notes": "Generally tolerant. Monitor tree-form for root exposure.",
        "risk_notes": "Root exposure, soil level drop, foliage thinning.",
        "followup_question_templates": {
            "questions": [
                "Are roots visible above the soil line?",
                "Has the soil level dropped since planting?",
                "Is the thinning mostly on one side or throughout?"
            ]
        },
        "source_version": "v1",
    },
    {
        "species": "Thunbergia",
        "light_notes": "Suitable for pots, balconies, climbing support.",
        "watering_notes": "Medium watering, good drainage in containers.",
        "heat_notes": "Indicator plant for balcony moisture/heat stress.",
        "risk_notes": "Moisture stress, heat stress, reduced flowering.",
        "followup_question_templates": {
            "questions": [
                "Did it droop after a hot afternoon?",
                "Did it recover by evening or next morning?",
                "Is the soil still moist below the top layer?"
            ]
        },
        "source_version": "v1",
    },
    {
        "species": "Silver Dichondra",
        "light_notes": "Full sun to light shade. Best silver color under stronger light.",
        "watering_notes": "Good drainage critical. Do not flood.",
        "heat_notes": "Heat- and drought-tolerant anchor plant once established.",
        "risk_notes": "Crown thinning, root rot from poor drainage.",
        "followup_question_templates": {
            "questions": [
                "Is the thinning from the center/crown or only the trailing ends?",
                "Does the soil remain wet for too long?",
                "Is it still producing new trailing growth?"
            ]
        },
        "source_version": "v1",
    },
    {
        "species": "Green Dichondra",
        "light_notes": "Balcony/outdoor use and hanging baskets.",
        "watering_notes": "Drainage-sensitive in containers. Separate care from Silver Dichondra.",
        "heat_notes": "Monitor separately from Silver Dichondra.",
        "risk_notes": "Weak coverage, patchy growth, overwatering.",
        "followup_question_templates": {
            "questions": [
                "Is the center healthy while edges thin, or the reverse?",
                "How often is this planter watered?",
                "Has the growth recently slowed?"
            ]
        },
        "source_version": "v1",
    },
    {
        "species": "Brachychiton populneus",
        "light_notes": "Full sun, drought-tolerant.",
        "watering_notes": "Large pot, light airy mix, strong drainage. Bias toward less watering.",
        "heat_notes": "Avoid frequent unnecessary watering. Tree recommendations more conservative.",
        "risk_notes": "Overwatering, damp trunk base, misreading stress as needing more water.",
        "followup_question_templates": {
            "questions": [
                "How long does the soil stay wet after watering?",
                "Is the trunk base staying damp?",
                "Did the stress begin after watering or after a long dry period?"
            ]
        },
        "source_version": "v1",
    },
]

PLANTS_DATA = [
    # (planter_order, position, name_en, name_he, species, toxicity)
    (1, 1, "White Chrysanthemum", "כריזנתמה לבנה", "Chrysanthemum", "רעיל לכלבים"),
    (1, 2, "Nasturtium", "כובע הנזיר", "Nasturtium", None),
    (1, 3, "Spider Plant", "עכביש", "Spider Plant", None),
    (2, 1, "Spider Plant", "עכביש", "Spider Plant", None),
    (2, 2, "Myrtle", "הדס", "Myrtle", None),
    (2, 3, "Black-Eyed Susan Vine", "סוזי שחורת העין", "Thunbergia", None),
    (3, 1, "Silver Dichondra", "דיכונדרה כסופה", "Silver Dichondra", None),
    (3, 2, "Tree-form Myrtle", "הדס עצי", "Myrtle", None),
    (3, 3, "Green Dichondra", "דיכונדרה ירוקה", "Green Dichondra", None),
    (4, 1, "Silver Dichondra", "דיכונדרה כסופה", "Silver Dichondra", None),
    (4, 2, "Myrtle + Chrysanthemum", "הדס + כריזנתמה צבעונית", "Myrtle", "כריזנתמה: רעיל לכלבים"),
    (4, 3, "Black-Eyed Susan Vine", "סוזי שחורת העין", "Thunbergia", None),
]

CORNER_TREE = ("Brachychiton populneus", "ברכיקיטון", "Brachychiton populneus", None)

PLANTER_NAMES = {
    1: ("Planter 1 (far left)", "מיכל 1 — שמאל"),
    2: ("Planter 2", "מיכל 2"),
    3: ("Planter 3", "מיכל 3"),
    4: ("Planter 4 (far right)", "מיכל 4 — ימין"),
}


def run():
    db = Session()
    try:
        # Skip if already seeded
        if db.query(User).count() > 0:
            print("Already seeded. Skipping.")
            return

        # User
        user = User(
            username=os.getenv("SEED_USERNAME", "admin"),
            hashed_password=pwd_context.hash(os.getenv("SEED_PASSWORD", "balcony123")),
        )
        db.add(user)
        db.flush()

        # Care profiles
        profiles = {}
        for cp_data in CARE_PROFILES:
            cp = CareProfile(**cp_data)
            db.add(cp)
            db.flush()
            profiles[cp.species] = cp

        # Balcony
        balcony = Balcony(
            name="Tel Aviv Balcony",
            location="Tel Aviv, Israel",
            orientation="South-facing",
            user_id=user.id,
        )
        db.add(balcony)
        db.flush()

        # Planters + plants
        planters = {}
        for order in range(1, 5):
            name_en, name_he = PLANTER_NAMES[order]
            planter = Planter(
                balcony_id=balcony.id,
                name=name_en,
                order_index=order,
                location_description=name_he,
            )
            db.add(planter)
            db.flush()
            planters[order] = planter

        for planter_order, position, name_en, name_he, species, toxicity in PLANTS_DATA:
            plant = Plant(
                planter_id=planters[planter_order].id,
                position_index=position,
                name_en=name_en,
                name_he=name_he,
                species=species,
                care_profile_id=profiles.get(species, {}).id if species in profiles else None,
                toxicity_warning=toxicity,
                sun_tolerance="full_sun",
                heat_sensitivity="medium",
                watering_style="until_runoff",
            )
            db.add(plant)

        # Corner tree planter (order 5)
        tree_planter = Planter(
            balcony_id=balcony.id,
            name="Corner Tree",
            order_index=5,
            location_description="עץ פינתי",
        )
        db.add(tree_planter)
        db.flush()

        name_en, name_he, species, toxicity = CORNER_TREE
        tree = Plant(
            planter_id=tree_planter.id,
            position_index=1,
            name_en=name_en,
            name_he=name_he,
            species=species,
            care_profile_id=profiles.get(species, {}).id if species in profiles else None,
            toxicity_warning=toxicity,
        )
        db.add(tree)
        db.commit()
        print("Seed complete.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
```

- [ ] **Step 6: Write seed test**

```python
# backend/tests/test_seed.py
from seed.seed import run
from app.models import User, Planter, Plant, CareProfile

def test_seed_creates_correct_structure(db):
    import os
    os.environ["DATABASE_URL"] = "sqlite:///./test.db"
    run()
    assert db.query(User).count() == 1
    assert db.query(Planter).count() == 5   # 4 planters + corner tree
    assert db.query(Plant).count() == 13    # 12 planter plants + 1 tree
    assert db.query(CareProfile).count() == 8

def test_seed_is_idempotent(db):
    from seed.seed import run
    run()
    run()  # second call should be a no-op
    from app.models import User
    assert db.query(User).count() == 1
```

Run: `cd backend && pytest tests/test_seed.py -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add backend/alembic/ backend/alembic.ini backend/seed/
git commit -m "feat: alembic migrations + balcony seed data (13 plants, 8 care profiles)"
```

---

## Phase 3 — Auth

### Task 5: Auth — login, JWT, dependencies

**Files:**
- Create: `backend/app/deps.py`
- Create: `backend/app/schemas/auth.py`
- Create: `backend/app/api/auth.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_auth.py`

- [ ] **Step 1: Write failing auth tests**

```python
# backend/tests/test_auth.py
def test_login_success(client, db):
    from seed.seed import run
    run()
    r = client.post("/api/auth/login", json={"username": "admin", "password": "balcony123"})
    assert r.status_code == 200
    assert "access_token" in r.json()

def test_login_wrong_password(client, db):
    from seed.seed import run
    run()
    r = client.post("/api/auth/login", json={"username": "admin", "password": "wrong"})
    assert r.status_code == 401

def test_me_requires_auth(client):
    r = client.get("/api/me")
    assert r.status_code == 401

def test_me_returns_user(client, db):
    from seed.seed import run
    run()
    login = client.post("/api/auth/login", json={"username": "admin", "password": "balcony123"})
    token = login.json()["access_token"]
    r = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert r.json()["username"] == "admin"
```

Run: `pytest tests/test_auth.py -v`
Expected: FAIL — routes not found

- [ ] **Step 2: Create `backend/app/schemas/auth.py`**

```python
from pydantic import BaseModel

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class UserResponse(BaseModel):
    id: int
    username: str
    model_config = {"from_attributes": True}
```

- [ ] **Step 3: Create `backend/app/deps.py`**

```python
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.models import User

bearer = HTTPBearer()

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    try:
        payload = jwt.decode(credentials.credentials, settings.secret_key, algorithms=["HS256"])
        user_id: int = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user
```

- [ ] **Step 4: Create `backend/app/api/auth.py`**

```python
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from jose import jwt
from passlib.context import CryptContext
from app.config import settings
from app.database import get_db
from app.models import User
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse
from app.deps import get_current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])
pwd_context = CryptContext(schemes=["bcrypt"])

@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == body.username).first()
    if not user or not pwd_context.verify(body.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    expire = datetime.utcnow() + timedelta(minutes=settings.access_token_expire_minutes)
    token = jwt.encode({"sub": str(user.id), "exp": expire}, settings.secret_key, algorithm="HS256")
    return TokenResponse(access_token=token)

@router.post("/logout")
def logout():
    return {"message": "logged out"}

me_router = APIRouter(tags=["auth"])

@me_router.get("/api/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return user
```

- [ ] **Step 5: Register routes in `backend/app/main.py`**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.auth import router as auth_router, me_router

app = FastAPI(title="Balcony Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(me_router)

@app.get("/health")
def health():
    return {"status": "ok"}
```

- [ ] **Step 6: Run auth tests**

```bash
cd backend && pytest tests/test_auth.py -v
```
Expected: PASS (4 tests)

- [ ] **Step 7: Commit**

```bash
git add backend/app/deps.py backend/app/schemas/auth.py backend/app/api/auth.py backend/app/main.py backend/tests/test_auth.py
git commit -m "feat: auth — login, JWT, get_current_user dependency"
```

---

## Phase 4 — Balcony Config Endpoints

### Task 6: Read endpoints for balcony, planters, plants

**Files:**
- Create: `backend/app/schemas/balcony.py`
- Create: `backend/app/api/balcony.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_balcony.py`

- [ ] **Step 1: Write failing tests**

```python
# backend/tests/test_balcony.py
import pytest

@pytest.fixture
def auth_headers(client, db):
    from seed.seed import run
    run()
    r = client.post("/api/auth/login", json={"username": "admin", "password": "balcony123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}

def test_get_balcony(client, db, auth_headers):
    r = client.get("/api/balcony", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["location"] == "Tel Aviv, Israel"

def test_get_planters(client, db, auth_headers):
    r = client.get("/api/planters", headers=auth_headers)
    assert r.status_code == 200
    assert len(r.json()) == 5  # 4 planters + corner tree

def test_planters_ordered(client, db, auth_headers):
    r = client.get("/api/planters", headers=auth_headers)
    orders = [p["order_index"] for p in r.json()]
    assert orders == sorted(orders)

def test_get_plants(client, db, auth_headers):
    r = client.get("/api/plants", headers=auth_headers)
    assert r.status_code == 200
    assert len(r.json()) == 13

def test_get_plant_by_id(client, db, auth_headers):
    plants = client.get("/api/plants", headers=auth_headers).json()
    plant_id = plants[0]["id"]
    r = client.get(f"/api/plants/{plant_id}", headers=auth_headers)
    assert r.status_code == 200
    assert "name_en" in r.json()

def test_get_plant_includes_care_profile(client, db, auth_headers):
    plants = client.get("/api/plants", headers=auth_headers).json()
    plant = next(p for p in plants if p["species"] == "Chrysanthemum")
    r = client.get(f"/api/plants/{plant['id']}", headers=auth_headers)
    assert r.json()["care_profile"] is not None
```

Run: `pytest tests/test_balcony.py -v`
Expected: FAIL

- [ ] **Step 2: Create `backend/app/schemas/balcony.py`**

```python
from typing import Optional
from pydantic import BaseModel

class CareProfileResponse(BaseModel):
    id: int
    species: str
    light_notes: Optional[str]
    watering_notes: Optional[str]
    heat_notes: Optional[str]
    risk_notes: Optional[str]
    followup_question_templates: Optional[dict]
    model_config = {"from_attributes": True}

class PlantResponse(BaseModel):
    id: int
    planter_id: int
    position_index: int
    name_en: str
    name_he: str
    species: str
    sun_tolerance: Optional[str]
    heat_sensitivity: Optional[str]
    watering_style: Optional[str]
    toxicity_warning: Optional[str]
    active: bool
    care_profile: Optional[CareProfileResponse]
    model_config = {"from_attributes": True}

class PlanterResponse(BaseModel):
    id: int
    balcony_id: int
    name: str
    order_index: int
    location_description: Optional[str]
    plants: list[PlantResponse]
    model_config = {"from_attributes": True}

class BalconyResponse(BaseModel):
    id: int
    name: str
    location: str
    orientation: str
    model_config = {"from_attributes": True}
```

- [ ] **Step 3: Create `backend/app/api/balcony.py`**

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.deps import get_current_user
from app.models import Balcony, Planter, Plant, User
from app.schemas.balcony import BalconyResponse, PlanterResponse, PlantResponse

router = APIRouter(prefix="/api", tags=["balcony"])

@router.get("/balcony", response_model=BalconyResponse)
def get_balcony(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    b = db.query(Balcony).filter(Balcony.user_id == user.id).first()
    if not b:
        raise HTTPException(404, "Balcony not found")
    return b

@router.get("/planters", response_model=list[PlanterResponse])
def get_planters(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    balcony = db.query(Balcony).filter(Balcony.user_id == user.id).first()
    return (
        db.query(Planter)
        .filter(Planter.balcony_id == balcony.id)
        .options(joinedload(Planter.plants).joinedload(Plant.care_profile))
        .order_by(Planter.order_index)
        .all()
    )

@router.get("/plants", response_model=list[PlantResponse])
def get_plants(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    balcony = db.query(Balcony).filter(Balcony.user_id == user.id).first()
    planter_ids = [p.id for p in db.query(Planter).filter(Planter.balcony_id == balcony.id).all()]
    return (
        db.query(Plant)
        .filter(Plant.planter_id.in_(planter_ids), Plant.active == True)
        .options(joinedload(Plant.care_profile))
        .all()
    )

@router.get("/plants/{plant_id}", response_model=PlantResponse)
def get_plant(plant_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    plant = db.query(Plant).options(joinedload(Plant.care_profile)).filter(Plant.id == plant_id).first()
    if not plant:
        raise HTTPException(404, "Plant not found")
    return plant
```

- [ ] **Step 4: Register in `main.py`**

```python
# Add to app/main.py imports and includes:
from app.api.balcony import router as balcony_router
app.include_router(balcony_router)
```

- [ ] **Step 5: Run tests**

```bash
cd backend && pytest tests/test_balcony.py -v
```
Expected: PASS (6 tests)

- [ ] **Step 6: Commit**

```bash
git add backend/app/schemas/balcony.py backend/app/api/balcony.py backend/app/main.py backend/tests/test_balcony.py
git commit -m "feat: balcony/planter/plant read endpoints with auth"
```

---

## Phase 5 — Storage + Photo Upload

### Task 7: MinIO storage service

**Files:**
- Create: `backend/app/services/storage.py`
- Create: `backend/tests/test_storage.py`

- [ ] **Step 1: Write failing test**

```python
# backend/tests/test_storage.py
from unittest.mock import MagicMock, patch

def test_storage_service_upload():
    with patch("boto3.client") as mock_boto:
        mock_client = MagicMock()
        mock_boto.return_value = mock_client
        from app.services.storage import StorageService
        svc = StorageService()
        svc.upload_bytes(b"fake-image", "test/key.jpg", "image/jpeg")
        mock_client.put_object.assert_called_once()
```

- [ ] **Step 2: Create `backend/app/services/storage.py`**

```python
import io
import boto3
from PIL import Image
from app.config import settings

class StorageService:
    def __init__(self):
        self.client = boto3.client(
            "s3",
            endpoint_url=f"http{'s' if settings.minio_secure else ''}://{settings.minio_endpoint}",
            aws_access_key_id=settings.minio_access_key,
            aws_secret_access_key=settings.minio_secret_key,
        )
        self.bucket = settings.minio_bucket
        self._ensure_bucket()

    def _ensure_bucket(self):
        try:
            self.client.head_bucket(Bucket=self.bucket)
        except Exception:
            self.client.create_bucket(Bucket=self.bucket)

    def upload_bytes(self, data: bytes, key: str, content_type: str) -> str:
        self.client.put_object(Bucket=self.bucket, Key=key, Body=data, ContentType=content_type)
        return key

    def generate_presigned_url(self, key: str, expiry: int = 3600) -> str:
        return self.client.generate_presigned_url(
            "get_object", Params={"Bucket": self.bucket, "Key": key}, ExpiresIn=expiry
        )

    def generate_thumbnail(self, image_bytes: bytes, size: tuple[int, int] = (300, 300)) -> bytes:
        img = Image.open(io.BytesIO(image_bytes))
        img.thumbnail(size, Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=85)
        return buf.getvalue()

    def delete(self, key: str):
        self.client.delete_object(Bucket=self.bucket, Key=key)


storage = StorageService()
```

- [ ] **Step 3: Run test**

```bash
cd backend && pytest tests/test_storage.py -v
```
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add backend/app/services/storage.py backend/tests/test_storage.py
git commit -m "feat: minio storage service (upload, thumbnail, presigned URLs)"
```

---

### Task 8: Celery setup + thumbnail task

**Files:**
- Create: `backend/app/tasks/celery_app.py`
- Create: `backend/app/tasks/thumbnail.py`
- Create: `backend/tests/test_thumbnail_task.py`

- [ ] **Step 1: Create `backend/app/tasks/celery_app.py`**

```python
from celery import Celery
from app.config import settings

celery_app = Celery("balcony", broker=settings.redis_url, backend=settings.redis_url)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="Asia/Jerusalem",
    task_track_started=True,
)
```

- [ ] **Step 2: Create `backend/app/tasks/thumbnail.py`**

```python
import uuid
from app.tasks.celery_app import celery_app
from app.database import SessionLocal
from app.models import PhotoEntry
from app.services.storage import StorageService

@celery_app.task(bind=True, max_retries=3)
def generate_thumbnail(self, photo_entry_id: int):
    db = SessionLocal()
    try:
        photo = db.query(PhotoEntry).filter(PhotoEntry.id == photo_entry_id).first()
        if not photo:
            return
        svc = StorageService()
        # Fetch original
        obj = svc.client.get_object(Bucket=svc.bucket, Key=photo.storage_key)
        original_bytes = obj["Body"].read()
        # Generate thumbnail
        thumb_bytes = svc.generate_thumbnail(original_bytes)
        thumb_key = f"thumbs/{uuid.uuid4().hex}.jpg"
        svc.upload_bytes(thumb_bytes, thumb_key, "image/jpeg")
        photo.thumbnail_key = thumb_key
        photo.thumbnail_url = svc.generate_presigned_url(thumb_key)
        db.commit()
    except Exception as exc:
        raise self.retry(exc=exc, countdown=10)
    finally:
        db.close()
```

- [ ] **Step 3: Write thumbnail task test**

```python
# backend/tests/test_thumbnail_task.py
from unittest.mock import patch, MagicMock
from PIL import Image
import io

def make_jpeg_bytes():
    img = Image.new("RGB", (800, 600), color=(100, 200, 100))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()

def test_generate_thumbnail_creates_smaller_image():
    from app.services.storage import StorageService
    svc = StorageService.__new__(StorageService)
    original = make_jpeg_bytes()
    thumb = svc.generate_thumbnail(original, size=(150, 150))
    img = Image.open(io.BytesIO(thumb))
    assert img.size[0] <= 150
    assert img.size[1] <= 150
```

Run: `pytest tests/test_thumbnail_task.py -v`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add backend/app/tasks/ backend/tests/test_thumbnail_task.py
git commit -m "feat: celery app + thumbnail generation task"
```

---

### Task 9: Photo upload endpoint

**Files:**
- Create: `backend/app/schemas/photo.py`
- Create: `backend/app/api/photos.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_photos.py`

- [ ] **Step 1: Write failing tests**

```python
# backend/tests/test_photos.py
import io
from PIL import Image

def make_upload_file():
    img = Image.new("RGB", (400, 300), color=(50, 150, 50))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)
    return ("test.jpg", buf, "image/jpeg")

@pytest.fixture
def auth_headers(client, db):
    from seed.seed import run
    run()
    r = client.post("/api/auth/login", json={"username": "admin", "password": "balcony123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}

def test_upload_photo(client, db, auth_headers):
    from unittest.mock import patch
    with patch("app.tasks.thumbnail.generate_thumbnail.delay"), \
         patch("app.services.storage.StorageService.upload_bytes", return_value="photos/test.jpg"), \
         patch("app.services.storage.StorageService._ensure_bucket"):
        name, data, mime = make_upload_file()
        r = client.post(
            "/api/photos",
            files={"files": (name, data, mime)},
            headers=auth_headers,
        )
        assert r.status_code == 201
        assert len(r.json()) == 1
        assert r.json()[0]["storage_key"] == "photos/test.jpg"
```

- [ ] **Step 2: Create `backend/app/schemas/photo.py`**

```python
from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel

class PhotoEntryResponse(BaseModel):
    id: int
    storage_key: str
    image_url: Optional[str]
    thumbnail_url: Optional[str]
    mime_type: str
    capture_date: Optional[date]
    view_type: Optional[str]
    uploaded_at: datetime
    plant_id: Optional[int]
    planter_id: Optional[int]
    daily_log_id: Optional[int]
    model_config = {"from_attributes": True}
```

- [ ] **Step 3: Create `backend/app/api/photos.py`**

```python
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, UploadFile, File, Query, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.models import PhotoEntry, User, Plant
from app.schemas.photo import PhotoEntryResponse
from app.services.storage import StorageService
from app.tasks.thumbnail import generate_thumbnail

router = APIRouter(prefix="/api", tags=["photos"])

@router.post("/photos", response_model=list[PhotoEntryResponse], status_code=201)
async def upload_photos(
    files: list[UploadFile] = File(...),
    plant_id: Optional[int] = Query(None),
    planter_id: Optional[int] = Query(None),
    daily_log_id: Optional[int] = Query(None),
    view_type: Optional[str] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    svc = StorageService()
    results = []
    for file in files:
        data = await file.read()
        key = f"photos/{uuid.uuid4().hex}_{file.filename}"
        svc.upload_bytes(data, key, file.content_type or "image/jpeg")
        url = svc.generate_presigned_url(key)
        entry = PhotoEntry(
            plant_id=plant_id,
            planter_id=planter_id,
            daily_log_id=daily_log_id,
            storage_key=key,
            image_url=url,
            mime_type=file.content_type or "image/jpeg",
            view_type=view_type,
        )
        db.add(entry)
        db.flush()
        generate_thumbnail.delay(entry.id)
        results.append(entry)
    db.commit()
    return results

@router.get("/photos/compare", response_model=list[PhotoEntryResponse])
def compare_photos(
    plant_id: int = Query(...),
    date_a: Optional[str] = Query(None),
    date_b: Optional[str] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(PhotoEntry).filter(PhotoEntry.plant_id == plant_id).order_by(PhotoEntry.uploaded_at.desc())
    photos = q.limit(10).all()
    if len(photos) < 2:
        return photos
    return [photos[0], photos[min(7, len(photos) - 1)]]  # latest vs ~7 days ago
```

- [ ] **Step 4: Register in `main.py`**

```python
from app.api.photos import router as photos_router
app.include_router(photos_router)
```

- [ ] **Step 5: Run tests**

```bash
cd backend && pytest tests/test_photos.py -v
```
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add backend/app/schemas/photo.py backend/app/api/photos.py backend/app/main.py backend/tests/test_photos.py
git commit -m "feat: photo upload endpoint + celery thumbnail dispatch"
```

---

## Phase 6 — LLM Adapter Layer + AI Analysis

### Task 10: LLM adapter base + adapters

**Files:**
- Create: `backend/app/llm/base.py`
- Create: `backend/app/llm/factory.py`
- Create: `backend/app/llm/claude.py`
- Create: `backend/app/llm/openai.py`
- Create: `backend/app/llm/gemini.py`
- Create: `backend/tests/llm/test_adapters.py`

- [ ] **Step 1: Create `backend/app/llm/base.py`**

```python
from dataclasses import dataclass, field
from typing import Optional, Protocol, runtime_checkable

@dataclass
class AnalysisRequest:
    image_bytes: bytes
    plant_name_en: str
    plant_name_he: str
    species: str
    care_notes: str                          # Formatted care profile
    recent_watering_summary: str             # E.g. "Watered 2 days ago until runoff"
    prior_image_bytes: Optional[bytes] = None
    prior_image_date: Optional[str] = None   # ISO date string
    followup_answers: list[dict] = field(default_factory=list)  # [{question, answer}]

@dataclass
class AnalysisResult:
    observed_signs: str
    suspected_issues: list[str]
    confidence_score: float                  # 0.0–1.0
    follow_up_questions: list[str]
    recommended_actions: list[str]
    uncertainty_note: str
    requires_followup: bool = True
    raw_response: str = ""

@runtime_checkable
class LLMAdapter(Protocol):
    async def analyze(self, request: AnalysisRequest) -> AnalysisResult: ...

def build_system_prompt() -> str:
    return """You are a cautious plant health assistant for a specific balcony garden in Tel Aviv, Israel.

Rules you must follow:
1. ALWAYS separate observation from interpretation. State what you see, then what it might mean.
2. NEVER claim disease certainty from a photo alone.
3. Ask follow-up questions when context is missing — do not guess.
4. If photo quality is poor, say so and request a better image.
5. Mark uncertainty explicitly when evidence is insufficient.
6. Respect plant-specific logic — different species have different stress signals.
7. Support Hebrew conversation but respond in the same language as the question.

Output format (JSON):
{
  "observed_signs": "description of what you see",
  "suspected_issues": ["issue1", "issue2"],
  "confidence_score": 0.0-1.0,
  "follow_up_questions": ["question1", "question2"],
  "recommended_actions": ["action1"],
  "uncertainty_note": "what would help you be more certain",
  "requires_followup": true/false
}"""

def build_user_prompt(request: AnalysisRequest) -> str:
    parts = [
        f"Plant: {request.plant_name_en} ({request.plant_name_he}), species: {request.species}",
        f"Care profile: {request.care_notes}",
        f"Recent watering: {request.recent_watering_summary}",
    ]
    if request.prior_image_date:
        parts.append(f"A prior photo from {request.prior_image_date} is also provided for comparison.")
    if request.followup_answers:
        answers_text = "\n".join(f"Q: {a['question']}\nA: {a['answer']}" for a in request.followup_answers)
        parts.append(f"Follow-up answers provided:\n{answers_text}")
        parts.append("Please provide your final assessment based on all available information.")
    parts.append("Please analyze the photo and respond in the JSON format specified.")
    return "\n\n".join(parts)
```

- [ ] **Step 2: Create `backend/app/llm/claude.py`**

```python
import json
import base64
import anthropic
from app.llm.base import AnalysisRequest, AnalysisResult, build_system_prompt, build_user_prompt
from app.config import settings

class ClaudeAdapter:
    def __init__(self):
        self.client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

    async def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        image_b64 = base64.standard_b64encode(request.image_bytes).decode()
        content = [
            {
                "type": "image",
                "source": {"type": "base64", "media_type": "image/jpeg", "data": image_b64},
            }
        ]
        if request.prior_image_bytes:
            prior_b64 = base64.standard_b64encode(request.prior_image_bytes).decode()
            content.insert(0, {
                "type": "image",
                "source": {"type": "base64", "media_type": "image/jpeg", "data": prior_b64},
            })
        content.append({"type": "text", "text": build_user_prompt(request)})

        response = self.client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=1024,
            system=build_system_prompt(),
            messages=[{"role": "user", "content": content}],
        )
        raw = response.content[0].text
        data = json.loads(raw)
        return AnalysisResult(
            observed_signs=data.get("observed_signs", ""),
            suspected_issues=data.get("suspected_issues", []),
            confidence_score=float(data.get("confidence_score", 0.3)),
            follow_up_questions=data.get("follow_up_questions", []),
            recommended_actions=data.get("recommended_actions", []),
            uncertainty_note=data.get("uncertainty_note", ""),
            requires_followup=data.get("requires_followup", True),
            raw_response=raw,
        )
```

- [ ] **Step 3: Create `backend/app/llm/openai.py`**

```python
import json
import base64
from openai import OpenAI
from app.llm.base import AnalysisRequest, AnalysisResult, build_system_prompt, build_user_prompt
from app.config import settings

class OpenAIAdapter:
    def __init__(self):
        self.client = OpenAI(api_key=settings.openai_api_key)

    async def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        image_b64 = base64.standard_b64encode(request.image_bytes).decode()
        content = [
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"}},
        ]
        if request.prior_image_bytes:
            prior_b64 = base64.standard_b64encode(request.prior_image_bytes).decode()
            content.insert(0, {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{prior_b64}"}})
        content.append({"type": "text", "text": build_user_prompt(request)})

        response = self.client.chat.completions.create(
            model="gpt-4o",
            messages=[
                {"role": "system", "content": build_system_prompt()},
                {"role": "user", "content": content},
            ],
            max_tokens=1024,
        )
        raw = response.choices[0].message.content
        data = json.loads(raw)
        return AnalysisResult(
            observed_signs=data.get("observed_signs", ""),
            suspected_issues=data.get("suspected_issues", []),
            confidence_score=float(data.get("confidence_score", 0.3)),
            follow_up_questions=data.get("follow_up_questions", []),
            recommended_actions=data.get("recommended_actions", []),
            uncertainty_note=data.get("uncertainty_note", ""),
            requires_followup=data.get("requires_followup", True),
            raw_response=raw,
        )
```

- [ ] **Step 4: Create `backend/app/llm/gemini.py`**

```python
import json
import io
import google.generativeai as genai
from PIL import Image
from app.llm.base import AnalysisRequest, AnalysisResult, build_system_prompt, build_user_prompt
from app.config import settings

class GeminiAdapter:
    def __init__(self):
        genai.configure(api_key=settings.gemini_api_key)
        self.model = genai.GenerativeModel(
            "gemini-1.5-pro",
            system_instruction=build_system_prompt(),
        )

    async def analyze(self, request: AnalysisRequest) -> AnalysisResult:
        parts = []
        if request.prior_image_bytes:
            parts.append(Image.open(io.BytesIO(request.prior_image_bytes)))
        parts.append(Image.open(io.BytesIO(request.image_bytes)))
        parts.append(build_user_prompt(request))

        response = self.model.generate_content(parts)
        raw = response.text
        data = json.loads(raw)
        return AnalysisResult(
            observed_signs=data.get("observed_signs", ""),
            suspected_issues=data.get("suspected_issues", []),
            confidence_score=float(data.get("confidence_score", 0.3)),
            follow_up_questions=data.get("follow_up_questions", []),
            recommended_actions=data.get("recommended_actions", []),
            uncertainty_note=data.get("uncertainty_note", ""),
            requires_followup=data.get("requires_followup", True),
            raw_response=raw,
        )
```

- [ ] **Step 5: Create `backend/app/llm/factory.py`**

```python
from app.config import settings
from app.llm.base import LLMAdapter

def get_adapter() -> LLMAdapter:
    provider = settings.llm_provider.lower()
    if provider == "claude":
        from app.llm.claude import ClaudeAdapter
        return ClaudeAdapter()
    elif provider == "openai":
        from app.llm.openai import OpenAIAdapter
        return OpenAIAdapter()
    elif provider == "gemini":
        from app.llm.gemini import GeminiAdapter
        return GeminiAdapter()
    raise ValueError(f"Unknown LLM_PROVIDER: {provider}. Use 'claude', 'openai', or 'gemini'.")
```

- [ ] **Step 6: Write adapter tests**

```python
# backend/tests/llm/test_adapters.py
import pytest
from app.llm.base import AnalysisRequest, AnalysisResult, build_system_prompt, build_user_prompt

def test_build_system_prompt_contains_rules():
    prompt = build_system_prompt()
    assert "observation" in prompt.lower()
    assert "follow-up questions" in prompt.lower()
    assert "JSON" in prompt

def test_build_user_prompt_includes_plant_info():
    req = AnalysisRequest(
        image_bytes=b"fake",
        plant_name_en="Spider Plant",
        plant_name_he="עכביש",
        species="Spider Plant",
        care_notes="Water when top soil dries.",
        recent_watering_summary="Watered 3 days ago",
    )
    prompt = build_user_prompt(req)
    assert "Spider Plant" in prompt
    assert "Watered 3 days ago" in prompt

def test_build_user_prompt_includes_followup_answers():
    req = AnalysisRequest(
        image_bytes=b"fake",
        plant_name_en="Chrysanthemum",
        plant_name_he="כריזנתמה",
        species="Chrysanthemum",
        care_notes="Full sun.",
        recent_watering_summary="Yesterday",
        followup_answers=[{"question": "Did it recover by evening?", "answer": "Yes"}],
    )
    prompt = build_user_prompt(req)
    assert "Did it recover by evening?" in prompt
    assert "final assessment" in prompt.lower()

def test_factory_returns_correct_adapter(monkeypatch):
    monkeypatch.setattr("app.config.settings.llm_provider", "claude")
    from app.llm.factory import get_adapter
    from app.llm.claude import ClaudeAdapter
    monkeypatch.setattr("app.config.settings.anthropic_api_key", "fake-key")
    adapter = get_adapter()
    assert isinstance(adapter, ClaudeAdapter)

def test_factory_raises_for_unknown_provider(monkeypatch):
    monkeypatch.setattr("app.config.settings.llm_provider", "unknown")
    from app.llm.factory import get_adapter
    with pytest.raises(ValueError, match="Unknown LLM_PROVIDER"):
        get_adapter()
```

Run: `cd backend && pytest tests/llm/ -v`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add backend/app/llm/ backend/tests/llm/
git commit -m "feat: LLM adapter layer (Claude/OpenAI/Gemini) with provider factory"
```

---

### Task 11: AI analysis Celery task + endpoints

**Files:**
- Create: `backend/app/tasks/analysis.py`
- Create: `backend/app/schemas/analysis.py`
- Create: `backend/app/api/analyses.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_analyses.py`

- [ ] **Step 1: Write failing tests**

```python
# backend/tests/test_analyses.py
import pytest
from unittest.mock import patch, AsyncMock
from app.llm.base import AnalysisResult

MOCK_RESULT = AnalysisResult(
    observed_signs="Leaves appear drooped vs prior photo.",
    suspected_issues=["moisture stress", "heat stress"],
    confidence_score=0.45,
    follow_up_questions=["Did the plant recover by evening?"],
    recommended_actions=["Check soil moisture below surface"],
    uncertainty_note="Need to know if recovery happened overnight.",
    requires_followup=True,
    raw_response="{}",
)

@pytest.fixture
def auth_headers(client, db):
    from seed.seed import run
    run()
    r = client.post("/api/auth/login", json={"username": "admin", "password": "balcony123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}

def test_get_analysis_not_found(client, auth_headers):
    r = client.get("/api/analyses/999", headers=auth_headers)
    assert r.status_code == 404

def test_submit_followup_answers(client, db, auth_headers):
    from app.models import AIAnalysis
    import json
    analysis = AIAnalysis(
        status="pending_followup",
        follow_up_questions=json.dumps(["Did it recover by evening?"]),
        requires_followup=True,
    )
    db.add(analysis)
    db.commit()
    with patch("app.tasks.analysis.run_final_assessment.delay"):
        r = client.post(
            f"/api/analyses/{analysis.id}/followup",
            json={"answers": [{"question": "Did it recover by evening?", "answer": "Yes"}]},
            headers=auth_headers,
        )
    assert r.status_code == 200
    assert r.json()["status"] == "processing"
```

- [ ] **Step 2: Create `backend/app/schemas/analysis.py`**

```python
from datetime import datetime
from typing import Optional
import json
from pydantic import BaseModel, field_validator

class FollowupAnswerIn(BaseModel):
    question: str
    answer: str

class SubmitFollowupRequest(BaseModel):
    answers: list[FollowupAnswerIn]

class AIAnalysisResponse(BaseModel):
    id: int
    status: str
    observed_signs: Optional[str]
    suspected_issues: Optional[list[str]]
    confidence_score: Optional[float]
    follow_up_questions: Optional[list[str]]
    recommended_actions: Optional[list[str]]
    uncertainty_note: Optional[str]
    requires_followup: bool
    final_assessment: Optional[str]
    created_at: datetime
    plant_id: Optional[int]
    planter_id: Optional[int]

    @field_validator("suspected_issues", "follow_up_questions", "recommended_actions", mode="before")
    @classmethod
    def parse_json_list(cls, v):
        if isinstance(v, str):
            try:
                return json.loads(v)
            except Exception:
                return []
        return v

    model_config = {"from_attributes": True}
```

- [ ] **Step 3: Create `backend/app/tasks/analysis.py`**

```python
import json
import asyncio
from datetime import date
from app.tasks.celery_app import celery_app
from app.database import SessionLocal
from app.models import AIAnalysis, PhotoEntry, Plant, WateringEvent, PlantStatusHistory
from app.llm.factory import get_adapter
from app.llm.base import AnalysisRequest
from app.services.storage import StorageService

STATUS_FROM_CONFIDENCE = {
    (0.7, 1.0): "Healthy",
    (0.4, 0.7): "Needs observation",
    (0.0, 0.4): "Mild stress suspected",
}

def confidence_to_status(score: float, issues: list[str]) -> str:
    for (lo, hi), label in STATUS_FROM_CONFIDENCE.items():
        if lo <= score < hi:
            return label
    return "Uncertain / needs better photo"

def format_care_notes(plant: Plant) -> str:
    cp = plant.care_profile
    if not cp:
        return "No care profile available."
    parts = []
    if cp.light_notes:
        parts.append(f"Light: {cp.light_notes}")
    if cp.watering_notes:
        parts.append(f"Watering: {cp.watering_notes}")
    if cp.heat_notes:
        parts.append(f"Heat: {cp.heat_notes}")
    if cp.risk_notes:
        parts.append(f"Risks: {cp.risk_notes}")
    return " | ".join(parts)

def get_watering_summary(db, plant_id: int) -> str:
    events = (
        db.query(WateringEvent)
        .filter(WateringEvent.plant_id == plant_id)
        .order_by(WateringEvent.date.desc())
        .limit(3)
        .all()
    )
    if not events:
        return "No recent watering events recorded."
    latest = events[0]
    runoff = "until runoff" if latest.until_runoff else "partial"
    return f"Last watered {latest.date} ({runoff})."

@celery_app.task(bind=True, max_retries=3)
def run_analysis(self, analysis_id: int):
    db = SessionLocal()
    try:
        analysis = db.query(AIAnalysis).filter(AIAnalysis.id == analysis_id).first()
        if not analysis:
            return
        analysis.status = "processing"
        db.commit()

        svc = StorageService()
        photos = analysis.photos
        if not photos:
            analysis.status = "failed"
            db.commit()
            return

        primary_photo = photos[-1]
        img_obj = svc.client.get_object(Bucket=svc.bucket, Key=primary_photo.storage_key)
        image_bytes = img_obj["Body"].read()

        prior_bytes = None
        prior_date = None
        if len(photos) > 1:
            prior = photos[0]
            prior_obj = svc.client.get_object(Bucket=svc.bucket, Key=prior.storage_key)
            prior_bytes = prior_obj["Body"].read()
            prior_date = str(prior.capture_date or prior.uploaded_at.date())

        plant = db.query(Plant).filter(Plant.id == analysis.plant_id).first() if analysis.plant_id else None

        request = AnalysisRequest(
            image_bytes=image_bytes,
            plant_name_en=plant.name_en if plant else "Unknown",
            plant_name_he=plant.name_he if plant else "",
            species=plant.species if plant else "Unknown",
            care_notes=format_care_notes(plant) if plant else "",
            recent_watering_summary=get_watering_summary(db, analysis.plant_id) if analysis.plant_id else "",
            prior_image_bytes=prior_bytes,
            prior_image_date=prior_date,
        )

        adapter = get_adapter()
        result = asyncio.run(adapter.analyze(request))

        analysis.observed_signs = result.observed_signs
        analysis.suspected_issues = json.dumps(result.suspected_issues)
        analysis.confidence_score = result.confidence_score
        analysis.follow_up_questions = json.dumps(result.follow_up_questions)
        analysis.recommended_actions = json.dumps(result.recommended_actions)
        analysis.uncertainty_note = result.uncertainty_note
        analysis.requires_followup = result.requires_followup
        analysis.raw_response = result.raw_response
        analysis.status = "pending_followup" if result.requires_followup else "done"
        db.commit()

        if not result.requires_followup and plant:
            status_entry = PlantStatusHistory(
                plant_id=plant.id,
                status=confidence_to_status(result.confidence_score, result.suspected_issues),
                date=date.today(),
                source="ai",
                notes=result.observed_signs,
            )
            db.add(status_entry)
            db.commit()

    except Exception as exc:
        if analysis:
            analysis.status = "failed"
            db.commit()
        raise self.retry(exc=exc, countdown=30)
    finally:
        db.close()

@celery_app.task(bind=True, max_retries=3)
def run_final_assessment(self, analysis_id: int):
    db = SessionLocal()
    try:
        analysis = db.query(AIAnalysis).filter(AIAnalysis.id == analysis_id).first()
        if not analysis:
            return
        analysis.status = "processing"
        db.commit()

        answers = [
            {"question": a.question_text, "answer": a.answer_text}
            for a in analysis.followup_answers
        ]
        svc = StorageService()
        photos = analysis.photos
        if not photos:
            analysis.status = "failed"
            db.commit()
            return

        primary = photos[-1]
        img_obj = svc.client.get_object(Bucket=svc.bucket, Key=primary.storage_key)
        image_bytes = img_obj["Body"].read()
        plant = db.query(Plant).filter(Plant.id == analysis.plant_id).first() if analysis.plant_id else None

        request = AnalysisRequest(
            image_bytes=image_bytes,
            plant_name_en=plant.name_en if plant else "Unknown",
            plant_name_he=plant.name_he if plant else "",
            species=plant.species if plant else "Unknown",
            care_notes=format_care_notes(plant) if plant else "",
            recent_watering_summary=get_watering_summary(db, analysis.plant_id) if analysis.plant_id else "",
            followup_answers=answers,
        )

        adapter = get_adapter()
        result = asyncio.run(adapter.analyze(request))

        analysis.final_assessment = result.observed_signs
        analysis.recommended_actions = json.dumps(result.recommended_actions)
        analysis.confidence_score = result.confidence_score
        analysis.uncertainty_note = result.uncertainty_note
        analysis.status = "done"
        db.commit()

        if plant:
            status_entry = PlantStatusHistory(
                plant_id=plant.id,
                status=confidence_to_status(result.confidence_score, result.suspected_issues),
                date=date.today(),
                source="ai",
                notes=result.final_assessment or result.observed_signs,
            )
            db.add(status_entry)
            db.commit()

    except Exception as exc:
        if analysis:
            analysis.status = "failed"
            db.commit()
        raise self.retry(exc=exc, countdown=30)
    finally:
        db.close()
```

- [ ] **Step 4: Create `backend/app/api/analyses.py`**

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.models import AIAnalysis, FollowupAnswer, User
from app.schemas.analysis import AIAnalysisResponse, SubmitFollowupRequest
from app.tasks.analysis import run_final_assessment

router = APIRouter(prefix="/api", tags=["analyses"])

@router.get("/analyses/{analysis_id}", response_model=AIAnalysisResponse)
def get_analysis(analysis_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    analysis = db.query(AIAnalysis).filter(AIAnalysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(404, "Analysis not found")
    return analysis

@router.post("/analyses/{analysis_id}/followup", response_model=AIAnalysisResponse)
def submit_followup(
    analysis_id: int,
    body: SubmitFollowupRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = db.query(AIAnalysis).filter(AIAnalysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(404, "Analysis not found")
    for answer in body.answers:
        db.add(FollowupAnswer(
            analysis_id=analysis_id,
            question_text=answer.question,
            answer_text=answer.answer,
        ))
    analysis.status = "processing"
    db.commit()
    run_final_assessment.delay(analysis_id)
    db.refresh(analysis)
    return analysis
```

- [ ] **Step 5: Register in `main.py`**

```python
from app.api.analyses import router as analyses_router
app.include_router(analyses_router)
```

- [ ] **Step 6: Run tests**

```bash
cd backend && pytest tests/test_analyses.py -v
```
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add backend/app/tasks/analysis.py backend/app/schemas/analysis.py backend/app/api/analyses.py backend/app/main.py backend/tests/test_analyses.py
git commit -m "feat: AI analysis Celery task + followup endpoint + plant status history"
```

---

## Phase 7 — Logs + Watering

### Task 12: Daily logs + watering events endpoints

**Files:**
- Create: `backend/app/schemas/log.py`
- Create: `backend/app/api/logs.py`
- Create: `backend/app/api/watering.py`
- Modify: `backend/app/main.py`
- Create: `backend/tests/test_logs.py`
- Create: `backend/tests/test_watering.py`

- [ ] **Step 1: Write failing tests**

```python
# backend/tests/test_logs.py
import pytest

@pytest.fixture
def auth_headers(client, db):
    from seed.seed import run
    run()
    r = client.post("/api/auth/login", json={"username": "admin", "password": "balcony123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}

def test_create_log(client, db, auth_headers):
    r = client.post("/api/logs", json={"date": "2026-04-06", "user_notes": "Hot day today", "temperature_c": 34}, headers=auth_headers)
    assert r.status_code == 201
    assert r.json()["temperature_c"] == 34

def test_list_logs(client, db, auth_headers):
    client.post("/api/logs", json={"date": "2026-04-06"}, headers=auth_headers)
    r = client.get("/api/logs", headers=auth_headers)
    assert r.status_code == 200
    assert len(r.json()) >= 1

def test_get_log_by_id(client, db, auth_headers):
    created = client.post("/api/logs", json={"date": "2026-04-06"}, headers=auth_headers).json()
    r = client.get(f"/api/logs/{created['id']}", headers=auth_headers)
    assert r.status_code == 200

# backend/tests/test_watering.py
def test_create_watering_event(client, db, auth_headers):
    planters = client.get("/api/planters", headers=auth_headers).json()
    planter_id = planters[0]["id"]
    r = client.post("/api/watering-events", json={
        "date": "2026-04-06",
        "planter_id": planter_id,
        "watered": True,
        "until_runoff": True,
    }, headers=auth_headers)
    assert r.status_code == 201

def test_list_watering_events(client, db, auth_headers):
    r = client.get("/api/watering-events", headers=auth_headers)
    assert r.status_code == 200
```

- [ ] **Step 2: Create `backend/app/schemas/log.py`**

```python
from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel

class DailyLogCreate(BaseModel):
    date: date
    user_notes: Optional[str] = None
    temperature_c: Optional[int] = None
    summary: Optional[str] = None

class DailyLogResponse(BaseModel):
    id: int
    date: date
    summary: Optional[str]
    user_notes: Optional[str]
    temperature_c: Optional[int]
    completion_status: str
    created_at: datetime
    model_config = {"from_attributes": True}

class WateringEventCreate(BaseModel):
    date: date
    plant_id: Optional[int] = None
    planter_id: Optional[int] = None
    daily_log_id: Optional[int] = None
    watered: bool = True
    until_runoff: bool = False
    notes: Optional[str] = None

class WateringEventResponse(BaseModel):
    id: int
    date: date
    plant_id: Optional[int]
    planter_id: Optional[int]
    daily_log_id: Optional[int]
    watered: bool
    until_runoff: bool
    notes: Optional[str]
    model_config = {"from_attributes": True}
```

- [ ] **Step 3: Create `backend/app/api/logs.py`**

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.models import DailyLog, User
from app.schemas.log import DailyLogCreate, DailyLogResponse

router = APIRouter(prefix="/api", tags=["logs"])

@router.get("/logs", response_model=list[DailyLogResponse])
def list_logs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(DailyLog).filter(DailyLog.user_id == user.id).order_by(DailyLog.date.desc()).all()

@router.post("/logs", response_model=DailyLogResponse, status_code=201)
def create_log(body: DailyLogCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log = DailyLog(**body.model_dump(), user_id=user.id)
    db.add(log)
    db.commit()
    db.refresh(log)
    return log

@router.get("/logs/{log_id}", response_model=DailyLogResponse)
def get_log(log_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log = db.query(DailyLog).filter(DailyLog.id == log_id, DailyLog.user_id == user.id).first()
    if not log:
        raise HTTPException(404, "Log not found")
    return log

@router.patch("/logs/{log_id}", response_model=DailyLogResponse)
def update_log(log_id: int, body: DailyLogCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    log = db.query(DailyLog).filter(DailyLog.id == log_id, DailyLog.user_id == user.id).first()
    if not log:
        raise HTTPException(404, "Log not found")
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(log, k, v)
    db.commit()
    db.refresh(log)
    return log
```

- [ ] **Step 4: Create `backend/app/api/watering.py`**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.models import WateringEvent, User
from app.schemas.log import WateringEventCreate, WateringEventResponse

router = APIRouter(prefix="/api", tags=["watering"])

@router.post("/watering-events", response_model=WateringEventResponse, status_code=201)
def create_watering_event(body: WateringEventCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    event = WateringEvent(**body.model_dump(), user_id=user.id)
    db.add(event)
    db.commit()
    db.refresh(event)
    return event

@router.get("/watering-events", response_model=list[WateringEventResponse])
def list_watering_events(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(WateringEvent).filter(WateringEvent.user_id == user.id).order_by(WateringEvent.date.desc()).all()
```

- [ ] **Step 5: Register routes + run tests**

Add to `main.py`:
```python
from app.api.logs import router as logs_router
from app.api.watering import router as watering_router
app.include_router(logs_router)
app.include_router(watering_router)
```

```bash
cd backend && pytest tests/test_logs.py tests/test_watering.py -v
```
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add backend/app/schemas/log.py backend/app/api/logs.py backend/app/api/watering.py backend/app/main.py backend/tests/test_logs.py backend/tests/test_watering.py
git commit -m "feat: daily logs + watering events CRUD endpoints"
```

---

## Phase 8 — Plant Status History Endpoint

### Task 13: Plant status history read endpoint

**Files:**
- Modify: `backend/app/api/balcony.py`
- Modify: `backend/app/schemas/balcony.py`

- [ ] **Step 1: Write failing test**

```python
# Add to backend/tests/test_balcony.py
def test_get_plant_status_history(client, db, auth_headers):
    from app.models import Plant, PlantStatusHistory
    import datetime
    plants = client.get("/api/plants", headers=auth_headers).json()
    plant_id = plants[0]["id"]
    # Add a status history entry directly
    plant = db.query(Plant).filter(Plant.id == plant_id).first()
    db.add(PlantStatusHistory(plant_id=plant_id, status="Healthy", date=datetime.date.today(), source="manual"))
    db.commit()
    r = client.get(f"/api/plants/{plant_id}/status-history", headers=auth_headers)
    assert r.status_code == 200
    assert len(r.json()) >= 1
    assert r.json()[0]["status"] == "Healthy"
```

- [ ] **Step 2: Add schema + endpoint**

Add to `backend/app/schemas/balcony.py`:
```python
from datetime import date as date_type

class StatusHistoryResponse(BaseModel):
    id: int
    plant_id: int
    status: str
    date: date_type
    source: str
    notes: Optional[str]
    model_config = {"from_attributes": True}
```

Add to `backend/app/api/balcony.py`:
```python
from app.models import PlantStatusHistory
from app.schemas.balcony import StatusHistoryResponse

@router.get("/plants/{plant_id}/status-history", response_model=list[StatusHistoryResponse])
def get_status_history(plant_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(PlantStatusHistory)
        .filter(PlantStatusHistory.plant_id == plant_id)
        .order_by(PlantStatusHistory.date.desc())
        .all()
    )
```

- [ ] **Step 3: Run test**

```bash
cd backend && pytest tests/test_balcony.py -v
```
Expected: PASS (all 7 tests)

- [ ] **Step 4: Commit**

```bash
git add backend/app/api/balcony.py backend/app/schemas/balcony.py backend/tests/test_balcony.py
git commit -m "feat: plant status history endpoint"
```

---

## Phase 9 — Frontend Setup

### Task 14: Next.js 14 + Tailwind + RTL + i18n

**Files:**
- Modify: `frontend/next.config.ts`
- Modify: `frontend/tailwind.config.ts`
- Create: `frontend/messages/he.json`
- Create: `frontend/src/app/layout.tsx`
- Create: `frontend/src/types/index.ts`
- Create: `frontend/src/lib/utils.ts`

- [ ] **Step 1: Install dependencies**

```bash
cd frontend
npm install next-intl
npm install -D @tailwindcss/forms
```

- [ ] **Step 2: Update `frontend/next.config.ts`**

```typescript
import createNextIntlPlugin from "next-intl/plugin";
const withNextIntl = createNextIntlPlugin("./src/i18n.ts");

const nextConfig = {
  reactStrictMode: true,
};

export default withNextIntl(nextConfig);
```

- [ ] **Step 3: Create `frontend/src/i18n.ts`**

```typescript
import { getRequestConfig } from "next-intl/server";

export default getRequestConfig(async () => ({
  locale: "he",
  messages: (await import("../messages/he.json")).default,
}));
```

- [ ] **Step 4: Create `frontend/messages/he.json`**

```json
{
  "app": {
    "title": "גינת המרפסת",
    "subtitle": "תל אביב · חזית דרום · 4 מיכלים + עץ פינתי"
  },
  "nav": {
    "overview": "סקירה",
    "planters": "מיכלים",
    "photos": "תמונות",
    "logs": "יומן",
    "tips": "טיפים ובטיחות"
  },
  "actions": {
    "upload": "העלה תמונה",
    "watered": "השקיתי",
    "newLog": "יומן יומי חדש",
    "compare": "השוואה",
    "back": "חזרה"
  },
  "status": {
    "healthy": "בריא",
    "needs_observation": "לבדיקה",
    "mild_stress": "מתח קל",
    "heat_stress": "מתח חום",
    "watering_concern": "בעיית השקיה",
    "pest_disease": "חשד למזיק/מחלה",
    "uncertain": "לא ברור – נדרשת תמונה טובה יותר"
  },
  "banners": {
    "toxicity": "⚠️ כריזנתמה רעילה לכלבים — שמור את הכלב הרחק",
    "heatwave": "🌡️ מצב גל חום פעיל — השקיה מוגברת, בדוק בבוקר מוקדם"
  },
  "analysis": {
    "observations": "תצפיות",
    "possible_issues": "בעיות אפשריות",
    "confidence": "רמת ביטחון",
    "uncertainty": "אי-ודאות",
    "followup_title": "שאלות המשך",
    "followup_progress": "שאלה {{current}} מתוך {{total}}",
    "suggested_action": "פעולה מוצעת",
    "analyzing": "מנתח...",
    "done": "ניתוח הושלם"
  },
  "plant": {
    "last_watered": "השקיה אחרונה",
    "care_profile": "פרופיל טיפול",
    "status_history": "היסטוריית סטטוס",
    "photo_history": "היסטוריית תמונות",
    "ai_notes": "הערות AI"
  },
  "watering": {
    "title": "רישום השקיה",
    "until_runoff": "עד ניקוז",
    "select_planter": "בחר מיכל",
    "save": "שמור"
  },
  "auth": {
    "username": "שם משתמש",
    "password": "סיסמה",
    "login": "כניסה",
    "invalid": "שם משתמש או סיסמה שגויים"
  }
}
```

- [ ] **Step 5: Update `tailwind.config.ts`**

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Segoe UI", "Arial", "sans-serif"],
      },
      colors: {
        green: {
          50: "#f0fdf4",
          100: "#dcfce7",
          600: "#16a34a",
          700: "#15803d",
          800: "#166534",
        },
      },
    },
  },
  plugins: [require("@tailwindcss/forms")],
};

export default config;
```

- [ ] **Step 6: Create `frontend/src/types/index.ts`**

```typescript
export interface Plant {
  id: number;
  planter_id: number;
  position_index: number;
  name_en: string;
  name_he: string;
  species: string;
  sun_tolerance: string | null;
  heat_sensitivity: string | null;
  watering_style: string | null;
  toxicity_warning: string | null;
  active: boolean;
  care_profile: CareProfile | null;
}

export interface CareProfile {
  id: number;
  species: string;
  light_notes: string | null;
  watering_notes: string | null;
  heat_notes: string | null;
  risk_notes: string | null;
  followup_question_templates: { questions: string[] } | null;
}

export interface Planter {
  id: number;
  balcony_id: number;
  name: string;
  order_index: number;
  location_description: string | null;
  plants: Plant[];
}

export interface Balcony {
  id: number;
  name: string;
  location: string;
  orientation: string;
}

export interface DailyLog {
  id: number;
  date: string;
  summary: string | null;
  user_notes: string | null;
  temperature_c: number | null;
  completion_status: string;
  created_at: string;
}

export interface WateringEvent {
  id: number;
  date: string;
  plant_id: number | null;
  planter_id: number | null;
  daily_log_id: number | null;
  watered: boolean;
  until_runoff: boolean;
  notes: string | null;
}

export interface PhotoEntry {
  id: number;
  storage_key: string;
  image_url: string | null;
  thumbnail_url: string | null;
  mime_type: string;
  capture_date: string | null;
  view_type: string | null;
  uploaded_at: string;
  plant_id: number | null;
  planter_id: number | null;
  daily_log_id: number | null;
}

export interface AIAnalysis {
  id: number;
  status: "pending" | "processing" | "pending_followup" | "done" | "failed";
  observed_signs: string | null;
  suspected_issues: string[] | null;
  confidence_score: number | null;
  follow_up_questions: string[] | null;
  recommended_actions: string[] | null;
  uncertainty_note: string | null;
  requires_followup: boolean;
  final_assessment: string | null;
  created_at: string;
  plant_id: number | null;
  planter_id: number | null;
}

export interface StatusHistoryEntry {
  id: number;
  plant_id: number;
  status: string;
  date: string;
  source: "ai" | "manual";
  notes: string | null;
}

export type PlantStatus =
  | "Healthy"
  | "Needs observation"
  | "Mild stress suspected"
  | "Heat stress suspected"
  | "Watering concern"
  | "Possible pest/disease concern"
  | "Uncertain / needs better photo";
```

- [ ] **Step 7: Create `frontend/src/lib/utils.ts`**

```typescript
import type { PlantStatus } from "@/types";

export function statusColor(status: PlantStatus | string): {
  bg: string;
  text: string;
  border: string;
} {
  const map: Record<string, { bg: string; text: string; border: string }> = {
    Healthy: { bg: "bg-green-100", text: "text-green-800", border: "border-green-300" },
    "Needs observation": { bg: "bg-yellow-50", text: "text-yellow-800", border: "border-yellow-300" },
    "Mild stress suspected": { bg: "bg-orange-50", text: "text-orange-800", border: "border-orange-300" },
    "Heat stress suspected": { bg: "bg-red-50", text: "text-red-800", border: "border-red-300" },
    "Watering concern": { bg: "bg-blue-50", text: "text-blue-800", border: "border-blue-300" },
    "Possible pest/disease concern": { bg: "bg-purple-50", text: "text-purple-800", border: "border-purple-300" },
  };
  return map[status] ?? { bg: "bg-gray-50", text: "text-gray-700", border: "border-gray-300" };
}

export function statusDotColor(status: string): string {
  if (status === "Healthy") return "bg-green-500";
  if (status.includes("stress") || status.includes("concern")) return "bg-red-500";
  if (status === "Needs observation") return "bg-yellow-400";
  return "bg-gray-400";
}

export function formatHebrewDate(iso: string): string {
  return new Date(iso).toLocaleDateString("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}
```

- [ ] **Step 8: Create `frontend/src/app/layout.tsx`**

```tsx
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "גינת המרפסת",
  description: "לוח בקרה לגינת מרפסת — תל אביב",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const messages = await getMessages();
  return (
    <html lang="he" dir="rtl">
      <body className="min-h-screen bg-green-50 font-sans">
        <NextIntlClientProvider messages={messages}>
          {/* Persistent toxicity banner */}
          <div className="bg-red-600 text-white text-center py-1.5 text-xs font-bold sticky top-0 z-50">
            ⚠️ כריזנתמה רעילה לכלבים — שמור את הכלב הרחק
          </div>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 9: Commit**

```bash
git add frontend/next.config.ts frontend/tailwind.config.ts frontend/messages/ frontend/src/app/layout.tsx frontend/src/types/ frontend/src/lib/
git commit -m "feat: next.js 14 setup — RTL, Hebrew i18n, types, utils"
```

---

## Phase 10 — Frontend Auth + API Client

### Task 15: Auth pages + JWT + API client

**Files:**
- Create: `frontend/src/lib/api.ts`
- Create: `frontend/src/lib/auth.ts`
- Create: `frontend/src/hooks/useAuth.ts`
- Create: `frontend/middleware.ts`
- Create: `frontend/src/app/login/page.tsx`
- Create: `frontend/src/app/page.tsx`

- [ ] **Step 1: Create `frontend/src/lib/auth.ts`**

```typescript
const TOKEN_KEY = "balcony_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  return !!getToken();
}
```

- [ ] **Step 2: Create `frontend/src/lib/api.ts`**

```typescript
import { getToken, clearToken } from "./auth";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearToken();
    window.location.href = "/login";
    throw new ApiError(401, "Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new ApiError(res.status, err.detail || res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),

  uploadPhotos: async (files: File[], params: Record<string, string | number | undefined> = {}) => {
    const token = getToken();
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    const query = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]))
    ).toString();
    const res = await fetch(`${BASE}/api/photos${query ? `?${query}` : ""}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    if (!res.ok) throw new ApiError(res.status, "Upload failed");
    return res.json();
  },
};
```

- [ ] **Step 3: Create `frontend/src/hooks/useAuth.ts`**

```typescript
"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { getToken, setToken, clearToken } from "@/lib/auth";

export function useAuth() {
  const [user, setUser] = useState<{ id: number; username: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { setLoading(false); return; }
    api.get<{ id: number; username: string }>("/api/me")
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const login = async (username: string, password: string) => {
    const res = await api.post<{ access_token: string }>("/api/auth/login", { username, password });
    setToken(res.access_token);
    const me = await api.get<{ id: number; username: string }>("/api/me");
    setUser(me);
  };

  const logout = () => { clearToken(); setUser(null); };

  return { user, loading, login, logout };
}
```

- [ ] **Step 4: Create `frontend/middleware.ts`**

```typescript
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return NextResponse.next();
  // Token check is client-side; middleware just ensures /login is accessible
  return NextResponse.next();
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"] };
```

- [ ] **Step 5: Create `frontend/src/app/login/page.tsx`**

```tsx
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(form.username, form.password);
      router.push("/dashboard");
    } catch {
      setError("שם משתמש או סיסמה שגויים");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-green-50">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm">
        <div className="text-center mb-6">
          <span className="text-4xl">🌿</span>
          <h1 className="text-xl font-bold text-green-800 mt-2">גינת המרפסת</h1>
          <p className="text-sm text-gray-500">כניסה לחשבון</p>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            className="border border-green-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
            placeholder="שם משתמש"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            autoComplete="username"
          />
          <input
            type="password"
            className="border border-green-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
            placeholder="סיסמה"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            autoComplete="current-password"
          />
          {error && <p className="text-red-600 text-sm text-center">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-xl disabled:opacity-50 transition"
          >
            {loading ? "...כניסה" : "כניסה"}
          </button>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create `frontend/src/app/page.tsx`**

```tsx
import { redirect } from "next/navigation";
export default function RootPage() {
  redirect("/dashboard");
}
```

- [ ] **Step 7: Commit**

```bash
git add frontend/src/lib/ frontend/src/hooks/ frontend/middleware.ts frontend/src/app/login/ frontend/src/app/page.tsx
git commit -m "feat: frontend auth — login page, JWT client, API wrapper"
```

---

## Phase 11 — Dashboard + Balcony Map

### Task 16: Dashboard page + BalconyMap + shared layout components

**Files:**
- Create: `frontend/src/components/layout/Header.tsx`
- Create: `frontend/src/components/layout/NavTabs.tsx`
- Create: `frontend/src/components/layout/HeatwaveBanner.tsx`
- Create: `frontend/src/components/balcony/BalconyMap.tsx`
- Create: `frontend/src/components/plants/StatusPill.tsx`
- Create: `frontend/src/app/dashboard/page.tsx`

- [ ] **Step 1: Create `frontend/src/components/layout/Header.tsx`**

```tsx
"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";

interface HeaderProps {
  heatwave: boolean;
  onToggleHeatwave: () => void;
}

export function Header({ heatwave, onToggleHeatwave }: HeaderProps) {
  const t = useTranslations("app");
  const today = new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" });

  return (
    <header className="bg-gradient-to-l from-green-800 to-green-700 text-white shadow-lg sticky top-8 z-40">
      <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🌿</span>
          <div>
            <h1 className="text-lg font-bold leading-tight">{t("title")}</h1>
            <p className="text-green-200 text-xs">{t("subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <span className="bg-green-900 rounded-lg px-3 py-1 text-xs text-green-100">{today}</span>
          <button
            onClick={onToggleHeatwave}
            className={`text-xs px-3 py-1.5 rounded-lg font-semibold border-2 transition ${
              heatwave
                ? "border-yellow-300 bg-yellow-400 text-yellow-900"
                : "border-green-500 bg-green-800 text-green-200 hover:bg-green-700"
            }`}
          >
            🌡️ גל חום
          </button>
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Create `frontend/src/components/layout/HeatwaveBanner.tsx`**

```tsx
"use client";
import { useTranslations } from "next-intl";

export function HeatwaveBanner({ active }: { active: boolean }) {
  const t = useTranslations("banners");
  if (!active) return null;
  return (
    <div className="bg-gradient-to-r from-yellow-400 to-orange-400 text-yellow-900 text-center py-1.5 text-xs font-bold">
      {t("heatwave")}
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/components/plants/StatusPill.tsx`**

```tsx
import { statusColor } from "@/lib/utils";

export function StatusPill({ status }: { status: string }) {
  const c = statusColor(status);
  return (
    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${c.bg} ${c.text} ${c.border}`}>
      {status}
    </span>
  );
}
```

- [ ] **Step 4: Create `frontend/src/components/balcony/BalconyMap.tsx`**

```tsx
"use client";
import Link from "next/link";
import type { Planter } from "@/types";
import { statusDotColor } from "@/lib/utils";

interface Props {
  planters: Planter[];
  latestStatuses: Record<number, string>; // plant_id → status
}

export function BalconyMap({ planters, latestStatuses }: Props) {
  const railPlanters = planters.filter((p) => p.order_index <= 4).sort((a, b) => a.order_index - b.order_index);
  const cornerTree = planters.find((p) => p.order_index === 5);

  return (
    <div className="bg-white rounded-2xl border border-green-100 p-4 shadow-sm">
      <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">🗺️ מפת המרפסת</h2>
      {/* Railing planters */}
      <div className="grid grid-cols-4 gap-2 mb-3">
        {railPlanters.map((planter) => (
          <Link
            key={planter.id}
            href={`/planters/${planter.id}`}
            className="bg-green-50 border border-green-200 rounded-xl p-2 text-center hover:bg-green-100 hover:shadow transition group"
          >
            <div className="text-xs font-bold text-green-700 mb-1.5 truncate">מיכל {planter.order_index}</div>
            <div className="flex justify-center gap-1.5 flex-wrap">
              {planter.plants.map((plant) => (
                <div
                  key={plant.id}
                  title={plant.name_he}
                  className={`w-2.5 h-2.5 rounded-full ${statusDotColor(latestStatuses[plant.id] ?? "")}`}
                />
              ))}
            </div>
          </Link>
        ))}
      </div>
      {/* Corner tree */}
      {cornerTree && (
        <Link
          href={`/planters/${cornerTree.id}`}
          className="block bg-gradient-to-l from-green-50 to-emerald-50 border-2 border-emerald-300 rounded-xl p-2.5 text-center hover:shadow transition"
        >
          <span className="text-xs font-semibold text-emerald-700">🌳 עץ פינתי — ברכיקיטון</span>
        </Link>
      )}
      {/* Railing indicator */}
      <div className="h-1 bg-gray-300 rounded mt-3 opacity-50" />
    </div>
  );
}
```

- [ ] **Step 5: Create `frontend/src/app/dashboard/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Planter, WateringEvent, DailyLog, StatusHistoryEntry } from "@/types";
import { BalconyMap } from "@/components/balcony/BalconyMap";
import { Header } from "@/components/layout/Header";
import { HeatwaveBanner } from "@/components/layout/HeatwaveBanner";
import { StatusPill } from "@/components/plants/StatusPill";
import { daysSince, formatHebrewDate } from "@/lib/utils";

export default function DashboardPage() {
  const router = useRouter();
  const [planters, setPlanters] = useState<Planter[]>([]);
  const [wateringEvents, setWateringEvents] = useState<WateringEvent[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [latestStatuses, setLatestStatuses] = useState<Record<number, string>>({});
  const [heatwave, setHeatwave] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    Promise.all([
      api.get<Planter[]>("/api/planters"),
      api.get<WateringEvent[]>("/api/watering-events"),
      api.get<DailyLog[]>("/api/logs"),
    ]).then(([p, w, l]) => {
      setPlanters(p);
      setWateringEvents(w);
      setLogs(l);
      // Build latest status map from all plants
      const allPlants = p.flatMap((pl) => pl.plants);
      Promise.all(
        allPlants.map((plant) =>
          api.get<StatusHistoryEntry[]>(`/api/plants/${plant.id}/status-history`).then((h) => ({
            plant_id: plant.id,
            status: h[0]?.status ?? "Healthy",
          }))
        )
      ).then((statuses) => {
        const map: Record<number, string> = {};
        statuses.forEach(({ plant_id, status }) => { map[plant_id] = status; });
        setLatestStatuses(map);
      });
    }).finally(() => setLoading(false));
  }, [router]);

  if (loading) return <div className="flex items-center justify-center min-h-screen text-green-700">טוען...</div>;

  const allPlants = planters.flatMap((p) => p.plants);
  const healthyCnt = Object.values(latestStatuses).filter((s) => s === "Healthy").length;
  const watchCnt = Object.values(latestStatuses).filter((s) => s === "Needs observation").length;
  const alertCnt = allPlants.length - healthyCnt - watchCnt;

  const recentWatering = wateringEvents.slice(0, 3);

  return (
    <>
      <Header heatwave={heatwave} onToggleHeatwave={() => setHeatwave((h) => !h)} />
      <HeatwaveBanner active={heatwave} />

      <main className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "צמחים", value: allPlants.length, color: "text-green-700" },
            { label: "בריאים", value: healthyCnt, color: "text-green-600" },
            { label: "לבדיקה", value: watchCnt, color: "text-yellow-600" },
            { label: "דורש תשומת לב", value: Math.max(0, alertCnt), color: "text-red-600" },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-2xl p-3 shadow-sm border border-green-50 text-center">
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-xs text-gray-500 mt-0.5">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Balcony Map */}
        <BalconyMap planters={planters} latestStatuses={latestStatuses} />

        {/* Quick actions */}
        <div className="flex gap-3">
          <Link
            href="/logs/new"
            className="flex-1 flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white rounded-2xl py-3 text-sm font-bold transition"
          >
            📷 העלה תמונה
          </Link>
          <Link
            href="/logs/new?watering=true"
            className="flex items-center justify-center gap-2 bg-white hover:bg-green-50 text-green-700 border border-green-200 rounded-2xl px-5 py-3 text-sm font-semibold transition"
          >
            💧 השקיתי
          </Link>
        </div>

        {/* Recent activity */}
        <div>
          <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">פעילות אחרונה</h2>
          <div className="space-y-2">
            {logs.slice(0, 3).map((log) => (
              <Link key={log.id} href={`/logs/${log.id}`} className="block bg-white rounded-2xl border border-green-50 px-4 py-3 shadow-sm hover:shadow transition">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">{formatHebrewDate(log.date)}</span>
                  <StatusPill status={log.completion_status === "done" ? "Healthy" : "Needs observation"} />
                </div>
                {log.user_notes && <p className="text-sm text-gray-600 mt-1 truncate">{log.user_notes}</p>}
              </Link>
            ))}
            {recentWatering.slice(0, 2).map((w) => (
              <div key={w.id} className="bg-white rounded-2xl border border-green-50 px-4 py-3 shadow-sm">
                <div className="flex justify-between items-center">
                  <span className="text-xs text-gray-400">{w.date}</span>
                  <span className="text-xs text-blue-600 font-semibold">{w.until_runoff ? "💧 עד ניקוז" : "💧 השקיה"}</span>
                </div>
                <p className="text-sm text-gray-600 mt-0.5">
                  {w.planter_id ? `מיכל ${planters.find((p) => p.id === w.planter_id)?.order_index ?? w.planter_id}` : "כל המרפסת"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/ frontend/src/app/dashboard/
git commit -m "feat: dashboard page — balcony map, stats, quick actions, activity feed"
```

---

## Phase 12 — Plant + Planter Detail Pages

### Task 17: Plant detail page + care profile + status history

**Files:**
- Create: `frontend/src/components/plants/CareChips.tsx`
- Create: `frontend/src/components/plants/StatusHistoryTimeline.tsx`
- Create: `frontend/src/components/analysis/ConfidenceBar.tsx`
- Create: `frontend/src/app/plants/[id]/page.tsx`
- Create: `frontend/src/app/planters/[id]/page.tsx`

- [ ] **Step 1: Create `frontend/src/components/plants/CareChips.tsx`**

```tsx
import type { Plant } from "@/types";

export function CareChips({ plant }: { plant: Plant }) {
  const chips = [];
  if (plant.sun_tolerance === "full_sun") chips.push({ label: "🌞 שמש מלאה", color: "bg-yellow-50 border-yellow-200 text-yellow-800" });
  if (plant.heat_sensitivity === "high") chips.push({ label: "🌡️ רגיש לחום", color: "bg-orange-50 border-orange-200 text-orange-800" });
  if (plant.watering_style === "until_runoff") chips.push({ label: "💧 עד ניקוז", color: "bg-blue-50 border-blue-200 text-blue-800" });
  if (plant.toxicity_warning) chips.push({ label: "⚠️ רעיל", color: "bg-red-50 border-red-200 text-red-700" });
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((c) => (
        <span key={c.label} className={`text-xs px-2 py-0.5 rounded-full border font-medium ${c.color}`}>{c.label}</span>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create `frontend/src/components/plants/StatusHistoryTimeline.tsx`**

```tsx
import type { StatusHistoryEntry } from "@/types";
import { statusDotColor } from "@/lib/utils";

export function StatusHistoryTimeline({ history }: { history: StatusHistoryEntry[] }) {
  if (!history.length) return <p className="text-sm text-gray-400">אין היסטוריה עדיין</p>;
  return (
    <div className="space-y-2">
      {history.map((entry) => (
        <div key={entry.id} className="flex items-start gap-3">
          <div className="relative flex flex-col items-center">
            <div className={`w-3 h-3 rounded-full mt-0.5 ${statusDotColor(entry.status)}`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-700">{entry.status}</span>
              <span className="text-xs text-gray-400">{entry.date}</span>
            </div>
            {entry.notes && <p className="text-xs text-gray-500 mt-0.5 truncate">{entry.notes}</p>}
            <span className="text-xs text-gray-400">{entry.source === "ai" ? "🤖 AI" : "✋ ידני"}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/components/analysis/ConfidenceBar.tsx`**

```tsx
export function ConfidenceBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = score >= 0.7 ? "bg-green-500" : score >= 0.4 ? "bg-yellow-400" : "bg-orange-400";
  const label = score >= 0.7 ? "גבוה" : score >= 0.4 ? "בינוני" : "נמוך";
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500">ביטחון:</span>
      <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-gray-500">{label} ({pct}%)</span>
    </div>
  );
}
```

- [ ] **Step 4: Create `frontend/src/app/plants/[id]/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Plant, StatusHistoryEntry, AIAnalysis, PhotoEntry } from "@/types";
import { StatusPill } from "@/components/plants/StatusPill";
import { CareChips } from "@/components/plants/CareChips";
import { StatusHistoryTimeline } from "@/components/plants/StatusHistoryTimeline";
import { ConfidenceBar } from "@/components/analysis/ConfidenceBar";
import { daysSince } from "@/lib/utils";

export default function PlantPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [plant, setPlant] = useState<Plant | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    Promise.all([
      api.get<Plant>(`/api/plants/${id}`),
      api.get<StatusHistoryEntry[]>(`/api/plants/${id}/status-history`),
    ]).then(([p, h]) => {
      setPlant(p);
      setHistory(h);
    }).finally(() => setLoading(false));
  }, [id, router]);

  if (loading) return <div className="flex items-center justify-center min-h-screen">טוען...</div>;
  if (!plant) return <div className="p-4 text-red-600">צמח לא נמצא</div>;

  const currentStatus = history[0]?.status ?? "Healthy";
  const lastWateredDays = history.length ? daysSince(history[0].date) : null;

  return (
    <div className="max-w-xl mx-auto">
      {/* Back */}
      <div className="sticky top-8 z-30 bg-green-700 text-white px-4 py-3 flex items-center gap-3">
        <Link href="/dashboard" className="bg-white/20 rounded-lg px-3 py-1 text-xs">← חזרה</Link>
        <div>
          <h1 className="font-bold text-base">{plant.name_he}</h1>
          <p className="text-green-200 text-xs">{plant.name_en}</p>
        </div>
      </div>

      {/* Hero */}
      <div className="bg-gradient-to-br from-green-100 to-emerald-50 h-32 flex items-center justify-center relative">
        <span className="text-5xl">🌱</span>
        <div className="absolute bottom-3 end-3">
          <StatusPill status={currentStatus} />
        </div>
      </div>

      <div className="p-4 space-y-5">
        {/* Care chips */}
        <CareChips plant={plant} />

        {/* Toxicity warning */}
        {plant.toxicity_warning && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 font-medium">
            ⚠️ {plant.toxicity_warning}
          </div>
        )}

        {/* Care profile */}
        {plant.care_profile && (
          <div>
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">פרופיל טיפול</h2>
            <div className="bg-white rounded-2xl border border-green-100 divide-y divide-green-50">
              {[
                ["אור", plant.care_profile.light_notes],
                ["השקיה", plant.care_profile.watering_notes],
                ["חום", plant.care_profile.heat_notes],
                ["סיכונים", plant.care_profile.risk_notes],
              ]
                .filter(([, v]) => v)
                .map(([label, value]) => (
                  <div key={label as string} className="flex gap-3 px-4 py-3 text-sm">
                    <span className="font-medium text-gray-600 w-14 shrink-0">{label}</span>
                    <span className="text-gray-700">{value}</span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Status history */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">היסטוריית סטטוס</h2>
          </div>
          <div className="bg-white rounded-2xl border border-green-100 p-4">
            <StatusHistoryTimeline history={history} />
          </div>
        </div>

        {/* Upload photo shortcut */}
        <Link
          href={`/logs/new?plant_id=${plant.id}`}
          className="block w-full text-center bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-2xl transition text-sm"
        >
          📷 העלה תמונה של צמח זה
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create `frontend/src/app/planters/[id]/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Planter, StatusHistoryEntry } from "@/types";
import { StatusPill } from "@/components/plants/StatusPill";
import { CareChips } from "@/components/plants/CareChips";

export default function PlanterPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [planter, setPlanter] = useState<Planter | null>(null);
  const [statuses, setStatuses] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    api.get<Planter[]>("/api/planters").then((planters) => {
      const p = planters.find((pl) => pl.id === Number(id));
      if (!p) return;
      setPlanter(p);
      Promise.all(
        p.plants.map((plant) =>
          api.get<StatusHistoryEntry[]>(`/api/plants/${plant.id}/status-history`).then((h) => ({
            plant_id: plant.id,
            status: h[0]?.status ?? "Healthy",
          }))
        )
      ).then((entries) => {
        const map: Record<number, string> = {};
        entries.forEach(({ plant_id, status }) => { map[plant_id] = status; });
        setStatuses(map);
      });
    }).finally(() => setLoading(false));
  }, [id, router]);

  if (loading) return <div className="flex items-center justify-center min-h-screen">טוען...</div>;
  if (!planter) return <div className="p-4 text-red-600">מיכל לא נמצא</div>;

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-8 z-30 bg-green-700 text-white px-4 py-3 flex items-center gap-3">
        <Link href="/dashboard" className="bg-white/20 rounded-lg px-3 py-1 text-xs">← חזרה</Link>
        <div>
          <h1 className="font-bold text-base">{planter.name}</h1>
          <p className="text-green-200 text-xs">{planter.location_description}</p>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex gap-2">
          <Link href={`/logs/new?planter_id=${planter.id}`} className="flex-1 text-center bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 rounded-xl text-sm transition">
            📷 צלם מיכל
          </Link>
          <Link href={`/logs/new?planter_id=${planter.id}&watering=true`} className="flex items-center gap-1 bg-white border border-green-200 text-green-700 font-semibold py-2.5 px-4 rounded-xl text-sm hover:bg-green-50 transition">
            💧 השקיה
          </Link>
        </div>

        {planter.plants.map((plant) => (
          <Link
            key={plant.id}
            href={`/plants/${plant.id}`}
            className="flex items-center justify-between bg-white rounded-2xl border border-green-100 px-4 py-3 shadow-sm hover:shadow transition"
          >
            <div>
              <div className="font-semibold text-gray-800">{plant.name_he}</div>
              <div className="text-xs text-gray-400">{plant.name_en}</div>
              <div className="mt-1.5">
                <CareChips plant={plant} />
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StatusPill status={statuses[plant.id] ?? "Healthy"} />
              <span className="text-xs text-green-600">← פרטים</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/plants/ frontend/src/components/analysis/ConfidenceBar.tsx frontend/src/app/plants/ frontend/src/app/planters/
git commit -m "feat: plant + planter detail pages with care profile and status history"
```

---

## Phase 13 — Photo Upload + AI Analysis Flow

### Task 18: Photo uploader + AI analysis result + follow-up questions

**Files:**
- Create: `frontend/src/components/photos/PhotoUploader.tsx`
- Create: `frontend/src/components/photos/PhotoGrid.tsx`
- Create: `frontend/src/components/analysis/AnalysisCard.tsx`
- Create: `frontend/src/components/analysis/FollowupQuestions.tsx`
- Create: `frontend/src/hooks/useAnalysisPolling.ts`
- Create: `frontend/src/app/logs/new/page.tsx`

- [ ] **Step 1: Create `frontend/src/hooks/useAnalysisPolling.ts`**

```typescript
"use client";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import type { AIAnalysis } from "@/types";

const TERMINAL_STATUSES = new Set(["done", "failed", "pending_followup"]);

export function useAnalysisPolling(analysisId: number | null) {
  const [analysis, setAnalysis] = useState<AIAnalysis | null>(null);
  const [polling, setPolling] = useState(false);

  useEffect(() => {
    if (!analysisId) return;
    setPolling(true);

    const poll = async () => {
      try {
        const result = await api.get<AIAnalysis>(`/api/analyses/${analysisId}`);
        setAnalysis(result);
        if (TERMINAL_STATUSES.has(result.status)) setPolling(false);
      } catch {
        setPolling(false);
      }
    };

    poll();
    const interval = setInterval(poll, 3000);
    return () => { clearInterval(interval); setPolling(false); };
  }, [analysisId]);

  return { analysis, polling };
}
```

- [ ] **Step 2: Create `frontend/src/components/photos/PhotoUploader.tsx`**

```tsx
"use client";
import { useRef, useState } from "react";

interface Props {
  onUpload: (files: File[]) => Promise<void>;
  uploading: boolean;
}

export function PhotoUploader({ onUpload, uploading }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onUpload(Array.from(files));
  };

  return (
    <div
      className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition cursor-pointer ${
        dragOver ? "border-green-500 bg-green-50" : "border-green-200 bg-white hover:bg-green-50"
      }`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        capture="environment"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {uploading ? (
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 border-3 border-green-200 border-t-green-600 rounded-full animate-spin" />
          <p className="text-sm text-green-600 font-medium">מעלה...</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <span className="text-3xl">📷</span>
          <p className="text-sm font-semibold text-green-700">לחץ לצילום או גרור תמונה</p>
          <p className="text-xs text-gray-400">JPG, PNG · מרובה תמונות</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/components/analysis/AnalysisCard.tsx`**

```tsx
import type { AIAnalysis } from "@/types";
import { ConfidenceBar } from "./ConfidenceBar";

interface Props {
  analysis: AIAnalysis;
}

export function AnalysisCard({ analysis }: Props) {
  const statusLabel: Record<AIAnalysis["status"], string> = {
    pending: "⏳ ממתין...",
    processing: "🔄 מנתח...",
    pending_followup: "❓ נדרשות תשובות",
    done: "✅ ניתוח הושלם",
    failed: "❌ שגיאה בניתוח",
  };

  return (
    <div className="bg-white rounded-2xl border border-green-100 p-4 space-y-3">
      <div className="flex justify-between items-center">
        <h3 className="font-semibold text-green-800 text-sm">🤖 ניתוח AI</h3>
        <span className="text-xs text-gray-500">{statusLabel[analysis.status]}</span>
      </div>

      {(analysis.status === "pending" || analysis.status === "processing") && (
        <div className="flex items-center gap-3 py-4 justify-center">
          <div className="w-6 h-6 border-2 border-green-200 border-t-green-600 rounded-full animate-spin" />
          <span className="text-sm text-green-600">מנתח את התמונה...</span>
        </div>
      )}

      {analysis.observed_signs && (
        <div>
          <div className="text-xs font-bold text-green-700 uppercase tracking-wide mb-1">👁️ תצפיות</div>
          <p className="text-sm text-gray-700 leading-relaxed">{analysis.observed_signs}</p>
        </div>
      )}

      {analysis.suspected_issues && analysis.suspected_issues.length > 0 && (
        <div>
          <div className="text-xs font-bold text-orange-600 uppercase tracking-wide mb-1">🔍 בעיות אפשריות</div>
          <ul className="list-disc list-inside text-sm text-gray-700 space-y-0.5">
            {analysis.suspected_issues.map((issue, i) => <li key={i}>{issue}</li>)}
          </ul>
        </div>
      )}

      {analysis.confidence_score != null && (
        <ConfidenceBar score={analysis.confidence_score} />
      )}

      {analysis.uncertainty_note && (
        <div className="bg-gray-50 border-r-4 border-gray-300 px-3 py-2 text-xs text-gray-500 italic rounded-l-xl">
          ⚠️ {analysis.uncertainty_note}
        </div>
      )}

      {analysis.recommended_actions && analysis.recommended_actions.length > 0 && (
        <div>
          <div className="text-xs font-bold text-blue-600 uppercase tracking-wide mb-1">📋 פעולות מוצעות</div>
          <ul className="list-disc list-inside text-sm text-gray-700 space-y-0.5">
            {analysis.recommended_actions.map((action, i) => <li key={i}>{action}</li>)}
          </ul>
        </div>
      )}

      {analysis.final_assessment && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-3 py-2">
          <div className="text-xs font-bold text-green-700 mb-1">הערכה סופית</div>
          <p className="text-sm text-gray-700">{analysis.final_assessment}</p>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Create `frontend/src/components/analysis/FollowupQuestions.tsx`**

```tsx
"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { AIAnalysis } from "@/types";

interface Props {
  analysis: AIAnalysis;
  onAnswered: () => void;
}

export function FollowupQuestions({ analysis, onAnswered }: Props) {
  const questions = analysis.follow_up_questions ?? [];
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<{ question: string; answer: string }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const currentQuestion = questions[currentIdx];
  const progress = `${currentIdx + 1} / ${questions.length}`;

  const handleAnswer = async (answer: string) => {
    const newAnswers = [...answers, { question: currentQuestion, answer }];
    setAnswers(newAnswers);

    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else {
      // All answered — submit
      setSubmitting(true);
      try {
        await api.post(`/api/analyses/${analysis.id}/followup`, { answers: newAnswers });
        onAnswered();
      } finally {
        setSubmitting(false);
      }
    }
  };

  if (submitting) return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 flex items-center gap-3 justify-center">
      <div className="w-5 h-5 border-2 border-yellow-300 border-t-yellow-600 rounded-full animate-spin" />
      <span className="text-sm text-yellow-700">שולח תשובות...</span>
    </div>
  );

  return (
    <div className="bg-yellow-50 border border-yellow-200 rounded-2xl p-4 space-y-4">
      <div className="flex justify-between items-center">
        <span className="text-xs font-bold text-yellow-800 uppercase tracking-wide">❓ שאלות המשך</span>
        <span className="text-xs text-yellow-600">{progress}</span>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-yellow-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-yellow-500 rounded-full transition-all"
          style={{ width: `${((currentIdx) / questions.length) * 100}%` }}
        />
      </div>

      <p className="text-sm font-medium text-yellow-900">{currentQuestion}</p>

      <div className="space-y-2">
        {["כן", "לא", "לא שמתי לב"].map((option) => (
          <button
            key={option}
            onClick={() => handleAnswer(option)}
            className="w-full text-right bg-white hover:bg-yellow-100 border border-yellow-200 rounded-xl px-4 py-2.5 text-sm text-gray-700 transition"
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create `frontend/src/app/logs/new/page.tsx`**

```tsx
"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { Planter, Plant, AIAnalysis } from "@/types";
import { PhotoUploader } from "@/components/photos/PhotoUploader";
import { AnalysisCard } from "@/components/analysis/AnalysisCard";
import { FollowupQuestions } from "@/components/analysis/FollowupQuestions";
import { useAnalysisPolling } from "@/hooks/useAnalysisPolling";

export default function NewLogPage() {
  const router = useRouter();
  const params = useSearchParams();
  const plantId = params.get("plant_id") ? Number(params.get("plant_id")) : undefined;
  const planterId = params.get("planter_id") ? Number(params.get("planter_id")) : undefined;
  const isWatering = params.get("watering") === "true";

  const [planters, setPlanters] = useState<Planter[]>([]);
  const [selectedPlanterId, setSelectedPlanterId] = useState<number | undefined>(planterId);
  const [selectedPlantId, setSelectedPlantId] = useState<number | undefined>(plantId);
  const [untilRunoff, setUntilRunoff] = useState(true);
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [analysisId, setAnalysisId] = useState<number | null>(null);
  const [uploadedPhotos, setUploadedPhotos] = useState<{ id: number }[]>([]);
  const { analysis, polling } = useAnalysisPolling(analysisId);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    api.get<Planter[]>("/api/planters").then(setPlanters);
  }, [router]);

  const selectedPlanter = planters.find((p) => p.id === selectedPlanterId);
  const availablePlants: Plant[] = selectedPlanter?.plants ?? [];

  const handleUpload = async (files: File[]) => {
    setUploading(true);
    try {
      const uploadParams: Record<string, string | number | undefined> = {};
      if (selectedPlantId) uploadParams.plant_id = selectedPlantId;
      if (selectedPlanterId) uploadParams.planter_id = selectedPlanterId;

      const photos = await api.uploadPhotos(files, uploadParams);
      setUploadedPhotos(photos);

      // Create AI analysis for the uploaded photos
      if (photos.length > 0 && selectedPlantId) {
        const newAnalysis = await api.post<AIAnalysis>("/api/analyses", {
          photo_entry_ids: photos.map((p: { id: number }) => p.id),
          plant_id: selectedPlantId,
          planter_id: selectedPlanterId,
        });
        setAnalysisId(newAnalysis.id);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleWateringSubmit = async () => {
    if (!selectedPlanterId) return;
    await api.post("/api/watering-events", {
      date: new Date().toISOString().split("T")[0],
      planter_id: selectedPlanterId,
      plant_id: selectedPlantId ?? null,
      watered: true,
      until_runoff: untilRunoff,
      notes: notes || null,
    });
    router.push("/dashboard");
  };

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-8 z-30 bg-green-700 text-white px-4 py-3 flex items-center gap-3">
        <Link href="/dashboard" className="bg-white/20 rounded-lg px-3 py-1 text-xs">← חזרה</Link>
        <h1 className="font-bold">{isWatering ? "💧 רישום השקיה" : "📷 יומן יומי חדש"}</h1>
      </div>

      <div className="p-4 space-y-4">
        {/* Planter selector */}
        <div>
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">בחר מיכל</label>
          <div className="grid grid-cols-3 gap-2">
            {planters.filter(p => p.order_index <= 4).map((p) => (
              <button
                key={p.id}
                onClick={() => { setSelectedPlanterId(p.id); setSelectedPlantId(undefined); }}
                className={`rounded-xl py-2 text-sm font-medium border transition ${
                  selectedPlanterId === p.id
                    ? "bg-green-600 text-white border-green-600"
                    : "bg-white text-gray-700 border-gray-200 hover:border-green-300"
                }`}
              >
                מיכל {p.order_index}
              </button>
            ))}
          </div>
        </div>

        {/* Plant selector */}
        {availablePlants.length > 0 && (
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-2">בחר צמח (אופציונלי)</label>
            <div className="flex flex-wrap gap-2">
              {availablePlants.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setSelectedPlantId(selectedPlantId === p.id ? undefined : p.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-medium border transition ${
                    selectedPlantId === p.id
                      ? "bg-green-600 text-white border-green-600"
                      : "bg-white text-gray-700 border-gray-200 hover:border-green-300"
                  }`}
                >
                  {p.name_he}
                </button>
              ))}
            </div>
          </div>
        )}

        {isWatering ? (
          /* Watering form */
          <div className="space-y-3">
            <label className="flex items-center gap-3 bg-white rounded-xl border border-green-100 px-4 py-3 cursor-pointer">
              <input
                type="checkbox"
                checked={untilRunoff}
                onChange={(e) => setUntilRunoff(e.target.checked)}
                className="w-4 h-4 accent-green-600"
              />
              <span className="text-sm font-medium text-gray-700">💧 עד ניקוז</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="הערות (אופציונלי)"
              className="w-full border border-green-200 rounded-xl px-4 py-3 text-sm resize-none h-20 focus:outline-none focus:ring-2 focus:ring-green-400"
            />
            <button
              onClick={handleWateringSubmit}
              disabled={!selectedPlanterId}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-xl disabled:opacity-50 transition"
            >
              שמור השקיה
            </button>
          </div>
        ) : (
          /* Photo upload */
          <div className="space-y-4">
            <PhotoUploader onUpload={handleUpload} uploading={uploading} />

            {analysis && (
              analysis.status === "pending_followup" ? (
                <FollowupQuestions
                  analysis={analysis}
                  onAnswered={() => setAnalysisId(analysisId)}
                />
              ) : (
                <AnalysisCard analysis={analysis} />
              )
            )}

            {uploadedPhotos.length > 0 && !analysis && !uploading && (
              <div className="bg-green-50 rounded-xl px-4 py-3 text-sm text-green-700 text-center">
                ✅ {uploadedPhotos.length} תמונות הועלו בהצלחה
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Add `POST /api/analyses` endpoint to backend**

Add to `backend/app/api/analyses.py` (add these imports at the top of the file and the route at the bottom):
```python
from typing import Optional
from pydantic import BaseModel as PydanticModel
from app.tasks.analysis import run_analysis
from app.models import analysis_photos as analysis_photos_table
from sqlalchemy import insert

class CreateAnalysisRequest(PydanticModel):
    photo_entry_ids: list[int]
    plant_id: Optional[int] = None
    planter_id: Optional[int] = None
    daily_log_id: Optional[int] = None

@router.post("/analyses", response_model=AIAnalysisResponse, status_code=201)
def create_analysis(
    body: CreateAnalysisRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = AIAnalysis(
        plant_id=body.plant_id,
        planter_id=body.planter_id,
        daily_log_id=body.daily_log_id,
        status="pending",
    )
    db.add(analysis)
    db.flush()
    for photo_id in body.photo_entry_ids:
        db.execute(insert(analysis_photos_table).values(analysis_id=analysis.id, photo_entry_id=photo_id))
    db.commit()
    run_analysis.delay(analysis.id)
    db.refresh(analysis)
    return analysis
```

- [ ] **Step 7: Run backend test for create_analysis**

```bash
cd backend && pytest tests/test_analyses.py -v
```
Expected: PASS

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/photos/ frontend/src/components/analysis/ frontend/src/hooks/useAnalysisPolling.ts frontend/src/app/logs/new/ backend/app/api/analyses.py
git commit -m "feat: photo upload + AI analysis flow with polling and follow-up questions"
```

---

## Phase 14 — Logs Timeline + Compare View

### Task 19: Daily logs timeline + photo compare

**Files:**
- Create: `frontend/src/app/logs/page.tsx`
- Create: `frontend/src/app/logs/[id]/page.tsx`
- Create: `frontend/src/components/photos/PhotoCompareSplit.tsx`
- Create: `frontend/src/app/compare/page.tsx`

- [ ] **Step 1: Create `frontend/src/components/photos/PhotoCompareSplit.tsx`**

```tsx
import type { PhotoEntry } from "@/types";

interface Props {
  left: PhotoEntry;
  right: PhotoEntry;
}

export function PhotoCompareSplit({ left, right }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        { photo: left, label: "קודם" },
        { photo: right, label: "עכשיו" },
      ].map(({ photo, label }) => (
        <div key={photo.id} className="space-y-1">
          <div className="text-xs font-semibold text-center text-gray-500">{label}</div>
          <div className="aspect-square bg-green-50 rounded-xl overflow-hidden border border-green-100">
            {photo.thumbnail_url || photo.image_url ? (
              <img
                src={photo.thumbnail_url ?? photo.image_url ?? ""}
                alt={label}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-3xl text-gray-300">🌱</div>
            )}
          </div>
          <div className="text-xs text-center text-gray-400">
            {new Date(photo.uploaded_at).toLocaleDateString("he-IL")}
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create `frontend/src/app/logs/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { DailyLog } from "@/types";
import { formatHebrewDate } from "@/lib/utils";

export default function LogsPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    api.get<DailyLog[]>("/api/logs").then(setLogs).finally(() => setLoading(false));
  }, [router]);

  if (loading) return <div className="flex items-center justify-center min-h-screen">טוען...</div>;

  const grouped: Record<string, DailyLog[]> = {};
  logs.forEach((log) => {
    const month = log.date.slice(0, 7);
    if (!grouped[month]) grouped[month] = [];
    grouped[month].push(log);
  });

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-8 z-30 bg-green-700 text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="bg-white/20 rounded-lg px-3 py-1 text-xs">← חזרה</Link>
          <h1 className="font-bold">📝 יומן</h1>
        </div>
        <Link href="/logs/new" className="bg-white text-green-700 font-bold text-xs px-3 py-1.5 rounded-lg">+ חדש</Link>
      </div>

      <div className="p-4 space-y-6">
        {Object.entries(grouped).sort(([a], [b]) => b.localeCompare(a)).map(([month, monthLogs]) => (
          <div key={month}>
            <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
              {new Date(month + "-01").toLocaleDateString("he-IL", { month: "long", year: "numeric" })}
            </h2>
            <div className="border-r-2 border-green-200 me-2 space-y-3 pe-4">
              {monthLogs.map((log) => (
                <Link
                  key={log.id}
                  href={`/logs/${log.id}`}
                  className="relative block bg-white rounded-2xl border border-green-50 px-4 py-3 shadow-sm hover:shadow transition"
                >
                  <div className="absolute -end-[calc(1rem+1.5px)] top-3 w-3 h-3 bg-green-400 rounded-full border-2 border-white" />
                  <div className="text-xs text-gray-400 mb-1">{formatHebrewDate(log.date)}</div>
                  {log.temperature_c && (
                    <span className="text-xs text-orange-500 font-medium">🌡️ {log.temperature_c}°C</span>
                  )}
                  {log.user_notes && <p className="text-sm text-gray-600 mt-1 line-clamp-2">{log.user_notes}</p>}
                </Link>
              ))}
            </div>
          </div>
        ))}
        {logs.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            <span className="text-4xl block mb-3">📋</span>
            <p>אין רשומות עדיין</p>
            <Link href="/logs/new" className="mt-4 inline-block text-green-600 font-semibold text-sm">+ צור יומן ראשון</Link>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/app/logs/[id]/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { DailyLog, PhotoEntry, WateringEvent } from "@/types";
import { formatHebrewDate } from "@/lib/utils";

export default function LogDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [log, setLog] = useState<DailyLog | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    api.get<DailyLog>(`/api/logs/${id}`).then(setLog).finally(() => setLoading(false));
  }, [id, router]);

  if (loading) return <div className="flex items-center justify-center min-h-screen">טוען...</div>;
  if (!log) return <div className="p-4 text-red-600">יומן לא נמצא</div>;

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-8 z-30 bg-green-700 text-white px-4 py-3 flex items-center gap-3">
        <Link href="/logs" className="bg-white/20 rounded-lg px-3 py-1 text-xs">← יומן</Link>
        <h1 className="font-bold">{formatHebrewDate(log.date)}</h1>
      </div>
      <div className="p-4 space-y-4">
        {log.temperature_c && (
          <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-2 text-sm text-orange-700">
            🌡️ טמפרטורה: {log.temperature_c}°C
          </div>
        )}
        {log.user_notes && (
          <div className="bg-white rounded-2xl border border-green-100 px-4 py-3">
            <h2 className="text-xs font-semibold text-gray-400 mb-1">הערות</h2>
            <p className="text-sm text-gray-700">{log.user_notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create `frontend/src/app/compare/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { PhotoEntry, Plant } from "@/types";
import { PhotoCompareSplit } from "@/components/photos/PhotoCompareSplit";

export default function ComparePage() {
  const router = useRouter();
  const params = useSearchParams();
  const plantId = params.get("plant_id");

  const [photos, setPhotos] = useState<PhotoEntry[]>([]);
  const [plant, setPlant] = useState<Plant | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    if (!plantId) { router.push("/dashboard"); return; }
    Promise.all([
      api.get<PhotoEntry[]>(`/api/photos/compare?plant_id=${plantId}`),
      api.get<Plant>(`/api/plants/${plantId}`),
    ]).then(([p, pl]) => {
      setPhotos(p);
      setPlant(pl);
    }).finally(() => setLoading(false));
  }, [plantId, router]);

  if (loading) return <div className="flex items-center justify-center min-h-screen">טוען...</div>;

  return (
    <div className="max-w-xl mx-auto">
      <div className="sticky top-8 z-30 bg-green-700 text-white px-4 py-3 flex items-center gap-3">
        <Link href={plant ? `/plants/${plant.id}` : "/dashboard"} className="bg-white/20 rounded-lg px-3 py-1 text-xs">← חזרה</Link>
        <h1 className="font-bold">השוואת תמונות — {plant?.name_he}</h1>
      </div>
      <div className="p-4">
        {photos.length >= 2 ? (
          <PhotoCompareSplit left={photos[1]} right={photos[0]} />
        ) : (
          <div className="text-center py-16 text-gray-400">
            <span className="text-4xl block mb-3">📷</span>
            <p>אין מספיק תמונות להשוואה</p>
            <p className="text-sm mt-1">נדרשות לפחות 2 תמונות</p>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/app/logs/ frontend/src/components/photos/PhotoCompareSplit.tsx frontend/src/app/compare/
git commit -m "feat: logs timeline, log detail, photo comparison view"
```

---

## Phase 15 — Final Polish + NavTabs + Settings

### Task 20: NavTabs + Settings page + `.gitignore` + `.superpowers`

**Files:**
- Create: `frontend/src/components/layout/NavTabs.tsx`
- Create: `frontend/src/app/settings/page.tsx`
- Modify: `frontend/src/app/dashboard/page.tsx` (add NavTabs)
- Create: `.gitignore`

- [ ] **Step 1: Create `frontend/src/components/layout/NavTabs.tsx`**

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/dashboard", label: "📊 סקירה" },
  { href: "/planters", label: "🪴 מיכלים" },
  { href: "/logs", label: "📝 יומן" },
  { href: "/compare", label: "📷 השוואה" },
  { href: "/settings", label: "⚙️ הגדרות" },
];

export function NavTabs() {
  const pathname = usePathname();
  return (
    <nav className="bg-white border-b border-green-100 shadow-sm sticky top-[90px] z-30">
      <div className="max-w-3xl mx-auto px-2 flex overflow-x-auto">
        {TABS.map((tab) => {
          const isActive = pathname.startsWith(tab.href) && (tab.href !== "/" || pathname === "/");
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-3 text-xs whitespace-nowrap border-b-2 transition font-medium ${
                isActive
                  ? "border-green-600 text-green-700"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
```

- [ ] **Step 2: Create `frontend/src/app/settings/page.tsx`**

```tsx
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { getToken } from "@/lib/auth";

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!getToken()) router.push("/login");
  }, [router]);

  const handleLogout = () => { logout(); router.push("/login"); };

  const provider = process.env.NEXT_PUBLIC_LLM_PROVIDER ?? "Not configured";

  return (
    <div className="max-w-xl mx-auto p-4 space-y-4">
      <h1 className="text-lg font-bold text-green-800">⚙️ הגדרות</h1>

      <div className="bg-white rounded-2xl border border-green-100 divide-y divide-green-50">
        <div className="px-4 py-3 flex justify-between items-center">
          <span className="text-sm text-gray-600">משתמש</span>
          <span className="text-sm font-semibold text-gray-800">{user?.username ?? "—"}</span>
        </div>
        <div className="px-4 py-3 flex justify-between items-center">
          <span className="text-sm text-gray-600">ספק AI</span>
          <span className="text-sm font-semibold text-gray-800 uppercase">{provider}</span>
        </div>
        <div className="px-4 py-3 flex justify-between items-center">
          <span className="text-sm text-gray-600">שפה</span>
          <span className="text-sm font-semibold text-gray-800">עברית</span>
        </div>
      </div>

      <button
        onClick={handleLogout}
        className="w-full bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-semibold py-3 rounded-2xl text-sm transition"
      >
        יציאה מהחשבון
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Create `.gitignore`**

```gitignore
# Node
node_modules/
.next/
frontend/.next/
frontend/node_modules/

# Python
__pycache__/
*.pyc
.venv/
backend/.venv/
*.egg-info/

# Env
.env
*.env.local

# DB
*.db
test.db

# IDE
.vscode/
.idea/

# Superpowers
.superpowers/

# Uploads
uploads/
```

- [ ] **Step 4: Add `NavTabs` to dashboard layout**

In `frontend/src/app/dashboard/page.tsx`, import and add `<NavTabs />` after `<HeatwaveBanner />`:

```tsx
import { NavTabs } from "@/components/layout/NavTabs";
// Inside return, after HeatwaveBanner:
<NavTabs />
```

- [ ] **Step 5: Add NavTabs to root layout**

In `frontend/src/app/layout.tsx`, import NavTabs and add it after the toxicity banner:

```tsx
// Note: NavTabs uses usePathname (client) so it needs "use client" wrapper or a separate client component
// Create frontend/src/components/layout/ClientNav.tsx:
```

Create `frontend/src/components/layout/ClientNav.tsx`:
```tsx
"use client";
import { NavTabs } from "./NavTabs";
export function ClientNav() { return <NavTabs />; }
```

Then in `layout.tsx`:
```tsx
import { ClientNav } from "@/components/layout/ClientNav";
// After toxicity banner:
<ClientNav />
```

- [ ] **Step 6: Commit**

```bash
git add frontend/src/components/layout/ frontend/src/app/settings/ .gitignore
git commit -m "feat: nav tabs, settings page, gitignore"
```

---

## Phase 16 — End-to-End Smoke Test

### Task 21: Docker Compose full-stack smoke test

- [ ] **Step 1: Build and start all services**

```bash
docker compose up --build -d
```
Expected: All 6 services start without error. Check with `docker compose ps`.

- [ ] **Step 2: Run DB migration inside container**

```bash
docker compose exec backend alembic upgrade head
```
Expected: `INFO  [alembic.runtime.migration] Running upgrade -> xxxx`

- [ ] **Step 3: Seed the database**

```bash
docker compose exec backend python -m seed.seed
```
Expected: `Seed complete.`

- [ ] **Step 4: Run all backend tests**

```bash
docker compose exec backend pytest -v
```
Expected: All tests PASS.

- [ ] **Step 5: Manual smoke test — login**

Open http://localhost:3000 in a browser.
- Should redirect to `/login`
- Enter `admin` / `balcony123`
- Should redirect to `/dashboard`
- Should see balcony map with 4 planters + corner tree

- [ ] **Step 6: Manual smoke test — upload + AI**

- Click "העלה תמונה"
- Select מיכל 1
- Select כריזנתמה לבנה
- Upload a test photo
- Verify: photo upload completes, analysis card appears with "מנתח..."
- Wait 10–30 seconds, verify analysis result appears or follow-up questions appear

- [ ] **Step 7: Manual smoke test — watering**

- Click "💧 השקיתי" from dashboard
- Select מיכל 2, toggle "עד ניקוז"
- Save — verify redirect to dashboard, recent activity shows watering event

- [ ] **Step 8: Manual smoke test — compare view**

- Navigate to a plant that has at least 2 photos
- Open compare view
- Verify side-by-side display

- [ ] **Step 9: Commit final state**

```bash
git add .
git commit -m "feat: full-stack balcony dashboard — complete MVP"
```

---

## PRD Compliance Checklist

After implementation, verify each non-negotiable from the spec:

- [ ] **Balcony layout exact** — 4 planters in correct left-to-right order, 13 plants with correct Hebrew names, corner Brachychiton
- [ ] **AI separates observation from interpretation** — AnalysisCard shows observed_signs and suspected_issues separately
- [ ] **AI asks follow-up questions** — FollowupQuestions component rendered when `requires_followup=true`
- [ ] **AI never claims certainty** — system prompt enforces uncertainty language; ConfidenceBar shown
- [ ] **Hebrew UI throughout** — all user-facing strings in `he.json`, `dir="rtl"` on html element
- [ ] **RTL layout** — Tailwind `rtl:` variants, flex-row-reverse where needed, check on mobile
- [ ] **Photo storage mandatory** — all photos uploaded to MinIO, `storage_key` persisted in DB
- [ ] **Chrysanthemum toxicity banner persistent** — red banner in root layout, always visible
- [ ] **Plant status history** — created after each completed AI analysis and on manual update
- [ ] **Follow-up answers stored** — `FollowupAnswer` records created before final assessment
- [ ] **Provider-agnostic AI** — `LLM_PROVIDER` env var selects adapter; factory tested
