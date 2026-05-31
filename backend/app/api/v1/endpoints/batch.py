from __future__ import annotations

import asyncio
import json
import time
from typing import AsyncIterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.core.search_engine import ALL_MODULES, _sse
from app.models.search import ModuleStatus, QueryType, SearchRequest, detect_query_type

router = APIRouter()


class BatchRequest(BaseModel):
    queries: list[SearchRequest] = Field(..., min_length=1, max_length=50)


async def _stream_batch(req: BatchRequest) -> AsyncIterator[str]:
    total_targets = len(req.queries)
    batch_start = time.perf_counter()

    yield _sse("batch_start", {"total": total_targets})

    for idx, item in enumerate(req.queries):
        query = item.query.strip()
        raw_type = item.query_type.value

        detected = detect_query_type(query) if raw_type in ("auto", "") else QueryType(raw_type)
        applicable = [m for m in ALL_MODULES if m.applies_to(detected)]

        yield _sse("target_start", {
            "index": idx,
            "query": query,
            "detected_type": detected.value,
            "module_count": len(applicable),
        })

        target_start = time.perf_counter()
        result_queue: asyncio.Queue = asyncio.Queue()
        completed = 0
        total = len(applicable)

        async def run_module(module, q=query, qt=detected):
            result = await module.execute(q, qt)
            await result_queue.put(result)

        tasks = [asyncio.create_task(run_module(m)) for m in applicable]

        while completed < total:
            result = await result_queue.get()
            completed += 1

            event_name = (
                "module_error" if result.status == ModuleStatus.ERROR
                else "module_skipped" if result.status == ModuleStatus.SKIPPED
                else "module_result"
            )

            payload = result.model_dump(mode="json")
            payload["target_index"] = idx
            payload["target_query"] = query
            yield _sse(event_name, payload)
            yield _sse("target_progress", {
                "index": idx,
                "completed": completed,
                "total": total,
                "percent": round(completed / total * 100),
            })

        await asyncio.gather(*tasks, return_exceptions=True)
        target_duration = round(time.perf_counter() - target_start, 3)

        yield _sse("target_done", {
            "index": idx,
            "query": query,
            "duration": target_duration,
            "module_count": total,
        })

    batch_duration = round(time.perf_counter() - batch_start, 3)
    yield _sse("batch_done", {"total": total_targets, "duration": batch_duration})


@router.post("/batch")
async def batch_search(request: BatchRequest):
    return StreamingResponse(
        _stream_batch(request),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
