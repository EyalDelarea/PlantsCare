from fastapi import APIRouter

from app.api.auth import router as auth_router
from app.api.balcony import router as balcony_router
from app.api.photos import router as photos_router

router = APIRouter()
router.include_router(auth_router, prefix="/api", tags=["auth"])
router.include_router(balcony_router, prefix="/api", tags=["balcony"])
router.include_router(photos_router)
