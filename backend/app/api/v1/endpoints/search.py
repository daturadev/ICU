from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.core.search_engine import stream_search
from app.models.search import SearchRequest

router = APIRouter()


@router.post("/search")
async def search(request: SearchRequest):
    return StreamingResponse(
        stream_search(request.query, request.query_type.value),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
