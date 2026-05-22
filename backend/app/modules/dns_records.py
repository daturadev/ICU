from __future__ import annotations

import asyncio

import dns.resolver

from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

RECORD_TYPES = ["A", "AAAA", "MX", "NS", "TXT", "CNAME", "SOA", "CAA"]


class DNSRecordsModule(BaseModule):
    name = "DNS Records"
    category = "domain"
    applicable_to = [QueryType.DOMAIN, QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        domain = query.split("@")[1] if "@" in query else query.split("/")[0]

        records: dict[str, list[str]] = {}
        loop = asyncio.get_event_loop()

        async def resolve(rtype: str) -> None:
            try:
                answers = await loop.run_in_executor(
                    None, lambda rt=rtype: list(dns.resolver.resolve(domain, rt))
                )
                records[rtype] = [str(r) for r in answers]
            except Exception:
                pass

        await asyncio.gather(*[resolve(rt) for rt in RECORD_TYPES])

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS if records else ModuleStatus.ERROR,
            data={"domain": domain, "records": records},
            error=None if records else "No DNS records resolved",
        )
