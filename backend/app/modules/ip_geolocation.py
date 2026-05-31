from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class IPGeolocationModule(BaseModule):
    name = "IP Geolocation"
    category = "ip"
    applicable_to = [QueryType.IP]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            # ip-api.com free tier — no key required
            fields = (
                "status,message,country,countryCode,region,regionName,"
                "city,zip,lat,lon,timezone,isp,org,as,reverse,mobile,proxy,hosting"
            )
            r = await client.get(f"http://ip-api.com/json/{query}?fields={fields}")
            data = r.json()

            if data.get("status") == "fail":
                return ModuleResult(
                    module=self.name,
                    category=self.category,
                    status=ModuleStatus.ERROR,
                    error=data.get("message", "Lookup failed"),
                )

            # Augment with ipinfo.io if token available
            extra: dict = {}
            if settings.ipinfo_token:
                try:
                    r2 = await client.get(
                        f"https://ipinfo.io/{query}/json",
                        headers={"Authorization": f"Bearer {settings.ipinfo_token}"},
                    )
                    extra = r2.json()
                except Exception:
                    pass

            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={**data, **({"ipinfo": extra} if extra else {})},
            )
