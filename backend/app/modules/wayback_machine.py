from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

_CDX_URL = "https://web.archive.org/cdx/search/cdx"
_AVAILABILITY_URL = "https://archive.org/wayback/available"


class WaybackMachineModule(BaseModule):
    name = "Wayback Machine"
    category = "osint"
    applicable_to = [QueryType.DOMAIN, QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        target = query.split("@")[1] if query_type == QueryType.EMAIL else query

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            # Latest snapshot availability
            avail_r = await client.get(
                _AVAILABILITY_URL,
                params={"url": target},
            )

            # CDX API: last 20 snapshots across all years
            cdx_r = await client.get(
                _CDX_URL,
                params={
                    "url": f"*.{target}",
                    "output": "json",
                    "fl": "timestamp,original,statuscode,mimetype",
                    "limit": 20,
                    "collapse": "timestamp:6",  # 1 per month
                    "filter": "statuscode:200",
                    "from": "20100101",
                },
            )

            # CDX API: earliest known snapshot
            earliest_r = await client.get(
                _CDX_URL,
                params={
                    "url": target,
                    "output": "json",
                    "fl": "timestamp,original,statuscode",
                    "limit": 1,
                    "filter": "statuscode:200",
                },
            )

        latest_snapshot: dict | None = None
        if avail_r.status_code == 200:
            snap = avail_r.json().get("archived_snapshots", {}).get("closest", {})
            if snap.get("available"):
                latest_snapshot = {
                    "url": snap.get("url"),
                    "timestamp": snap.get("timestamp"),
                    "status": snap.get("status"),
                }

        snapshots: list[dict] = []
        if cdx_r.status_code == 200:
            try:
                rows = cdx_r.json()
                if rows and rows[0] == ["timestamp", "original", "statuscode", "mimetype"]:
                    rows = rows[1:]
                for row in rows:
                    if len(row) >= 3:
                        ts = row[0]
                        formatted = f"{ts[:4]}-{ts[4:6]}-{ts[6:8]} {ts[8:10]}:{ts[10:12]}" if len(ts) >= 12 else ts
                        snapshots.append({
                            "timestamp": formatted,
                            "raw_timestamp": ts,
                            "url": row[1],
                            "status": row[2],
                            "mime_type": row[3] if len(row) > 3 else None,
                            "wayback_url": f"https://web.archive.org/web/{ts}/{row[1]}",
                        })
            except Exception:
                pass

        earliest_snapshot: dict | None = None
        if earliest_r.status_code == 200:
            try:
                rows = earliest_r.json()
                if rows and len(rows) > 1 and len(rows[1]) >= 2:
                    ts = rows[1][0]
                    earliest_snapshot = {
                        "timestamp": f"{ts[:4]}-{ts[4:6]}-{ts[6:8]}" if len(ts) >= 8 else ts,
                        "url": rows[1][1],
                        "wayback_url": f"https://web.archive.org/web/{ts}/{rows[1][1]}",
                    }
            except Exception:
                pass

        if not latest_snapshot and not snapshots:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={"target": target, "archived": False},
            )

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "target": target,
                "archived": True,
                "latest_snapshot": latest_snapshot,
                "earliest_snapshot": earliest_snapshot,
                "recent_snapshots": snapshots,
                "snapshot_count": len(snapshots),
            },
        )
