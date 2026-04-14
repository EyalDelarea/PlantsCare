from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import router as api_router
from app.api.analyses import router as analyses_router
from app.api.logs import router as logs_router
from app.api.photos import router as photos_router
from app.api.settings import router as settings_router
from app.api.watering import router as watering_router

app = FastAPI(title="Balcony Dashboard API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(analyses_router)
app.include_router(logs_router)
app.include_router(photos_router)
app.include_router(settings_router)
app.include_router(watering_router)

@app.get("/health")
def health():
    return {"status": "ok"}
