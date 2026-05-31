from __future__ import annotations

import asyncio

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

_BASE = "https://2.intelx.io"
_MEDIA_LABELS = {
    0: "Unknown", 1: "Paste", 2: "URL", 3: "Forum", 4: "Tweet",
    5: "Chat", 6: "Leak", 7: "Web", 8: "IRC", 9: "News",
    10: "File", 11: "Darknet", 12: "Data Breach", 24: "Code",
}


class IntelXModule(BaseModule):
    name = "Intelligence X"
    category = "breach"
    applicable_to = [QueryType.EMAIL, QueryType.DOMAIN, QueryType.IP, QueryType.USERNAME, QueryType.PHONE]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        api_key = getattr(settings, "intelx_api_key", "")
        if not api_key:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SKIPPED,
                error="INTELX_API_KEY not configured",
            )

        headers = {"x-key": api_key, "Accept": "application/json", "Content-Type": "application/json"}

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            # Submit search
            search_r = await client.post(
                f"{_BASE}/intelligent/search",
                json={
                    "term": query,
                    "buckets": [],
                    "lookuplevel": 0,
                    "maxresults": 10,
                    "timeout": 10,
                    "datefrom": "",
                    "dateto": "",
                    "sort": 4,  # date descending
                    "media": 0,
                    "terminate": [],
                },
                headers=headers,
            )

        if search_r.status_code == 401:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error="Intelligence X: invalid API key",
            )
        if search_r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"Intelligence X returned {search_r.status_code}",
            )

        search_data = search_r.json()
        search_id = search_data.get("id")
        if not search_id:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={"query": query, "found": False, "results": []},
            )

        # Short wait then fetch results
        await asyncio.sleep(2)

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            result_r = await client.get(
                f"{_BASE}/intelligent/search/result",
                params={"id": search_id, "limit": 10, "offset": 0},
                headers=headers,
            )

        if result_r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"Intelligence X results returned {result_r.status_code}",
            )

        result_data = result_r.json()
        records = result_data.get("records", []) or []

        items = []
        for rec in records[:10]:
            media_type = rec.get("media", 0)
            items.append({
                "name": rec.get("name", ""),
                "bucket": rec.get("bucket", ""),
                "media_type": _MEDIA_LABELS.get(media_type, str(media_type)),
                "date": rec.get("date", ""),
                "score": rec.get("score"),
                "system_id": rec.get("systemid"),
                "storage_id": rec.get("storageid"),
            })

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "query": query,
                "found": len(items) > 0,
                "total_results": result_data.get("totalhits", 0),
                "results": items,
                "status": result_data.get("status"),
            },
        )
