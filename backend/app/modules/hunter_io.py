from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

_BASE = "https://api.hunter.io/v2"


class HunterIOModule(BaseModule):
    name = "Hunter.io"
    category = "email"
    applicable_to = [QueryType.DOMAIN, QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        api_key = getattr(settings, "hunter_api_key", "")
        if not api_key:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SKIPPED,
                error="HUNTER_API_KEY not configured",
            )

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            if query_type == QueryType.DOMAIN:
                r = await client.get(
                    f"{_BASE}/domain-search",
                    params={"domain": query, "api_key": api_key, "limit": 10},
                )
                if r.status_code != 200:
                    return ModuleResult(
                        module=self.name,
                        category=self.category,
                        status=ModuleStatus.ERROR,
                        error=f"Hunter.io returned {r.status_code}",
                    )
                d = r.json().get("data", {})
                emails = d.get("emails", [])
                return ModuleResult(
                    module=self.name,
                    category=self.category,
                    status=ModuleStatus.SUCCESS,
                    data={
                        "domain": query,
                        "organization": d.get("organization"),
                        "description": d.get("description"),
                        "industry": d.get("industry"),
                        "employee_count": d.get("company", {}).get("size"),
                        "total_emails": d.get("meta", {}).get("total", 0),
                        "emails_returned": len(emails),
                        "emails": [
                            {
                                "value": e.get("value"),
                                "type": e.get("type"),
                                "confidence": e.get("confidence"),
                                "first_name": e.get("first_name"),
                                "last_name": e.get("last_name"),
                                "position": e.get("position"),
                                "department": e.get("department"),
                                "linkedin": e.get("linkedin"),
                                "twitter": e.get("twitter"),
                                "sources_count": len(e.get("sources", [])),
                            }
                            for e in emails
                        ],
                        "pattern": d.get("pattern"),
                        "webmail": d.get("webmail"),
                        "disposable": d.get("disposable"),
                    },
                )

            # EMAIL query — verify the address
            r = await client.get(
                f"{_BASE}/email-verifier",
                params={"email": query, "api_key": api_key},
            )
            if r.status_code != 200:
                return ModuleResult(
                    module=self.name,
                    category=self.category,
                    status=ModuleStatus.ERROR,
                    error=f"Hunter.io returned {r.status_code}",
                )
            d = r.json().get("data", {})
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={
                    "email": query,
                    "status": d.get("status"),
                    "result": d.get("result"),
                    "score": d.get("score"),
                    "regexp": d.get("regexp"),
                    "gibberish": d.get("gibberish"),
                    "disposable": d.get("disposable"),
                    "webmail": d.get("webmail"),
                    "mx_records": d.get("mx_records"),
                    "smtp_server": d.get("smtp_server"),
                    "smtp_check": d.get("smtp_check"),
                    "accept_all": d.get("accept_all"),
                    "sources": d.get("sources", [])[:5],
                },
            )
