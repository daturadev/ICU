from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class DehashedModule(BaseModule):
    name = "Dehashed"
    category = "breach"
    applicable_to = [QueryType.EMAIL, QueryType.USERNAME, QueryType.PHONE, QueryType.NAME]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        if not settings.dehashed_email or not settings.dehashed_api_key:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SKIPPED,
                error="DEHASHED_EMAIL and DEHASHED_API_KEY not configured",
            )

        field_map = {
            QueryType.EMAIL: "email",
            QueryType.USERNAME: "username",
            QueryType.PHONE: "phone",
            QueryType.NAME: "name",
        }
        field = field_map.get(query_type, "email")

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            r = await client.get(
                "https://api.dehashed.com/search",
                params={"query": f"{field}:{query}", "size": 20},
                auth=(settings.dehashed_email, settings.dehashed_api_key),
                headers={"Accept": "application/json"},
            )

        if r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"Dehashed API returned {r.status_code}",
            )

        body = r.json()
        entries = body.get("entries") or []

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "query": query,
                "total_hits": body.get("total", 0),
                "returned": len(entries),
                "entries": [
                    {
                        "id": e.get("id"),
                        "email": e.get("email"),
                        "username": e.get("username"),
                        "password": e.get("password"),
                        "hashed_password": e.get("hashed_password"),
                        "name": e.get("name"),
                        "vin": e.get("vin"),
                        "address": e.get("address"),
                        "ip_address": e.get("ip_address"),
                        "phone": e.get("phone"),
                        "database_name": e.get("database_name"),
                    }
                    for e in entries
                ],
            },
        )
