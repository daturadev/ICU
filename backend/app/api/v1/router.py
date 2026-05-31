from fastapi import APIRouter

from app.api.v1.endpoints.batch import router as batch_router
from app.api.v1.endpoints.health import router as health_router
from app.api.v1.endpoints.report import router as report_router
from app.api.v1.endpoints.search import router as search_router

router = APIRouter()
router.include_router(health_router, tags=["health"])
router.include_router(search_router, tags=["search"])
router.include_router(batch_router, tags=["batch"])
router.include_router(report_router, tags=["report"])
