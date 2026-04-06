from fastapi import APIRouter

from app.api.balcony import router as balcony_router

router = APIRouter()
router.include_router(balcony_router, prefix="/api", tags=["balcony"])
