from __future__ import annotations

import asyncio

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class URLScanModule(BaseModule):
    name = "URLScan.io"
    category = "osint"
    applicable_to = [QueryType.DOMAIN, QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        target = query.split("@")[1] if query_type == QueryType.EMAIL else query
        api_key = getattr(settings, "urlscan_api_key", "")

        headers: dict = {"Accept": "application/json", "Content-Type": "application/json"}
        if api_key:
            headers["API-Key"] = api_key

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            # 1. Search for recent scans of this domain
            search_r = await client.get(
                "https://urlscan.io/api/v1/search/",
                params={"q": f"domain:{target}", "size": 5},
                headers=headers,
            )

            if search_r.status_code == 429:
                return ModuleResult(
                    module=self.name,
                    category=self.category,
                    status=ModuleStatus.ERROR,
                    error="URLScan.io rate limit reached",
                )

            recent_scans: list[dict] = []
            screenshot_url: str | None = None

            if search_r.status_code == 200:
                results = search_r.json().get("results", [])
                for hit in results[:5]:
                    page = hit.get("page", {})
                    task = hit.get("task", {})
                    scan_id = hit.get("_id", "")
                    recent_scans.append({
                        "scan_id": scan_id,
                        "url": page.get("url"),
                        "domain": page.get("domain"),
                        "ip": page.get("ip"),
                        "country": page.get("country"),
                        "server": page.get("server"),
                        "mime_type": page.get("mimeType"),
                        "title": page.get("title"),
                        "scan_time": task.get("time"),
                        "screenshot": f"https://urlscan.io/screenshots/{scan_id}.png" if scan_id else None,
                        "report_url": f"https://urlscan.io/result/{scan_id}/" if scan_id else None,
                        "verdict": hit.get("verdicts", {}).get("overall", {}),
                    })

                # Use the most recent scan's screenshot
                if recent_scans and recent_scans[0].get("screenshot"):
                    screenshot_url = recent_scans[0]["screenshot"]

            # 2. Submit a new scan if API key available and no recent results
            submitted_scan: dict | None = None
            if api_key and not recent_scans:
                scan_r = await client.post(
                    "https://urlscan.io/api/v1/scan/",
                    json={"url": f"https://{target}", "visibility": "private"},
                    headers=headers,
                )
                if scan_r.status_code == 200:
                    scan_data = scan_r.json()
                    submitted_scan = {
                        "uuid": scan_data.get("uuid"),
                        "result_url": scan_data.get("result"),
                        "api_result": scan_data.get("api"),
                        "visibility": scan_data.get("visibility"),
                        "message": "Scan submitted — check result_url in ~30 seconds",
                    }

            if not recent_scans and not submitted_scan:
                return ModuleResult(
                    module=self.name,
                    category=self.category,
                    status=ModuleStatus.SUCCESS,
                    data={"target": target, "found": False, "message": "No prior scans found"},
                )

            # Aggregate verdicts from recent scans
            malicious_count = sum(
                1 for s in recent_scans
                if s.get("verdict", {}).get("malicious", False)
            )

            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={
                    "target": target,
                    "found": bool(recent_scans),
                    "total_scans": search_r.json().get("total", 0) if search_r.status_code == 200 else 0,
                    "malicious_scans": malicious_count,
                    "screenshot_url": screenshot_url,
                    "recent_scans": recent_scans,
                    "submitted_scan": submitted_scan,
                },
            )
