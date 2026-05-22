from __future__ import annotations

import asyncio
import socket

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class ReverseIPModule(BaseModule):
    name = "Reverse IP / ASN"
    category = "ip"
    applicable_to = [QueryType.IP, QueryType.DOMAIN]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        target = query.split("/")[0]

        # Resolve domain → IP if needed
        ip = target
        if query_type == QueryType.DOMAIN:
            loop = asyncio.get_event_loop()
            try:
                info = await loop.run_in_executor(None, socket.gethostbyname, target)
                ip = info
            except Exception:
                pass

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            # Reverse DNS
            reverse_hostname = None
            try:
                loop = asyncio.get_event_loop()
                rdns = await loop.run_in_executor(None, socket.gethostbyaddr, ip)
                reverse_hostname = rdns[0]
            except Exception:
                pass

            # BGP / ASN via bgpview.io (free, no key)
            asn_data: dict = {}
            try:
                r = await client.get(f"https://api.bgpview.io/ip/{ip}")
                if r.status_code == 200:
                    body = r.json().get("data", {})
                    prefixes = body.get("prefixes", [])
                    if prefixes:
                        p = prefixes[0]
                        asn_data = {
                            "asn": p.get("asn", {}).get("asn"),
                            "asn_name": p.get("asn", {}).get("name"),
                            "asn_description": p.get("asn", {}).get("description"),
                            "prefix": p.get("prefix"),
                            "country_code": p.get("asn", {}).get("country_code"),
                        }
            except Exception:
                pass

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "ip": ip,
                "reverse_hostname": reverse_hostname,
                **asn_data,
            },
        )
