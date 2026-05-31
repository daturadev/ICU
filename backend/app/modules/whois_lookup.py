from __future__ import annotations

import asyncio

import whois

from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


def _serialize(v):
    if isinstance(v, list):
        return [_serialize(i) for i in v]
    try:
        return str(v)
    except Exception:
        return None


class WhoisModule(BaseModule):
    name = "WHOIS Lookup"
    category = "domain"
    applicable_to = [QueryType.DOMAIN]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        domain = query.split("/")[0]
        loop = asyncio.get_event_loop()

        w = await loop.run_in_executor(None, whois.whois, domain)

        data = {
            "domain": domain,
            "registrar": _serialize(w.registrar),
            "creation_date": _serialize(w.creation_date),
            "expiration_date": _serialize(w.expiration_date),
            "updated_date": _serialize(w.updated_date),
            "name_servers": _serialize(w.name_servers),
            "status": _serialize(w.status),
            "emails": _serialize(w.emails),
            "org": _serialize(w.org),
            "country": _serialize(w.country),
            "registrant_name": _serialize(getattr(w, "name", None)),
            "dnssec": _serialize(getattr(w, "dnssec", None)),
        }

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={k: v for k, v in data.items() if v is not None},
        )
