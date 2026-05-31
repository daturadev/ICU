from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class ShodanIPModule(BaseModule):
    name = "Shodan"
    category = "ip"
    applicable_to = [QueryType.IP, QueryType.DOMAIN]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        target = query.split("/")[0]

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            # Shodan InternetDB is free, no API key required
            r = await client.get(f"https://internetdb.shodan.io/{target}")

        if r.status_code == 404:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={"target": target, "found": False, "message": "No data in Shodan InternetDB"},
            )

        if r.status_code != 200:
            # Fall back to full API if key present
            if settings.shodan_api_key:
                return await self._full_api(target)
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"Shodan returned {r.status_code}",
            )

        body = r.json()
        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "target": target,
                "found": True,
                "ip": body.get("ip"),
                "open_ports": body.get("ports", []),
                "hostnames": body.get("hostnames", []),
                "cpes": body.get("cpes", []),
                "vulns": body.get("vulns", []),
                "tags": body.get("tags", []),
                "source": "Shodan InternetDB (free tier)",
            },
        )

    async def _full_api(self, target: str) -> ModuleResult:
        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            r = await client.get(
                f"https://api.shodan.io/shodan/host/{target}",
                params={"key": settings.shodan_api_key},
            )
        if r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"Shodan API returned {r.status_code}",
            )
        body = r.json()
        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "target": target,
                "found": True,
                "ip": body.get("ip_str"),
                "org": body.get("org"),
                "isp": body.get("isp"),
                "asn": body.get("asn"),
                "country": body.get("country_name"),
                "city": body.get("city"),
                "open_ports": body.get("ports", []),
                "hostnames": body.get("hostnames", []),
                "vulns": list(body.get("vulns", {}).keys()),
                "services": [
                    {
                        "port": s.get("port"),
                        "transport": s.get("transport"),
                        "product": s.get("product"),
                        "version": s.get("version"),
                        "banner": (s.get("data") or "")[:200],
                    }
                    for s in body.get("data", [])
                ],
                "source": "Shodan Full API",
            },
        )
