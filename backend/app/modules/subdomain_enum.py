from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class SubdomainEnumModule(BaseModule):
    name = "Subdomain Enumeration"
    category = "domain"
    applicable_to = [QueryType.DOMAIN]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        domain = query.split("/")[0]

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            r = await client.get(
                "https://crt.sh/",
                params={"q": f"%.{domain}", "output": "json"},
                headers={"Accept": "application/json"},
            )

        if r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"crt.sh returned {r.status_code}",
            )

        entries = r.json()
        subdomains: set[str] = set()
        for entry in entries:
            name_value = entry.get("name_value", "")
            for sub in name_value.split("\n"):
                sub = sub.strip().lstrip("*.")
                if sub and sub.endswith(domain) and sub != domain:
                    subdomains.add(sub)

        sorted_subs = sorted(subdomains)

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "domain": domain,
                "subdomain_count": len(sorted_subs),
                "subdomains": sorted_subs,
                "source": "crt.sh Certificate Transparency Logs",
            },
        )
