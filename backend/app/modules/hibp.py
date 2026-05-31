from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class HIBPModule(BaseModule):
    name = "HaveIBeenPwned"
    category = "breach"
    applicable_to = [QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        if not settings.hibp_api_key:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SKIPPED,
                error="HIBP_API_KEY not configured",
            )

        headers = {
            "hibp-api-key": settings.hibp_api_key,
            "User-Agent": "ICU-OSINT/1.0",
        }
        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            r = await client.get(
                f"https://haveibeenpwned.com/api/v3/breachedaccount/{query}",
                headers=headers,
                params={"truncateResponse": "false"},
            )

        if r.status_code == 404:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={"email": query, "breached": False, "breach_count": 0, "breaches": []},
            )

        if r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"HIBP API returned {r.status_code}",
            )

        breaches = r.json()
        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "email": query,
                "breached": True,
                "breach_count": len(breaches),
                "breaches": [
                    {
                        "name": b["Name"],
                        "domain": b.get("Domain"),
                        "breach_date": b.get("BreachDate"),
                        "pwn_count": b.get("PwnCount"),
                        "data_classes": b.get("DataClasses", []),
                        "is_verified": b.get("IsVerified"),
                        "is_sensitive": b.get("IsSensitive"),
                    }
                    for b in breaches
                ],
            },
        )
