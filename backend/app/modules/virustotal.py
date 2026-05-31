from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class VirusTotalModule(BaseModule):
    name = "VirusTotal"
    category = "threat"
    applicable_to = [QueryType.DOMAIN, QueryType.IP, QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        api_key = getattr(settings, "virustotal_api_key", "")
        if not api_key:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SKIPPED,
                error="VIRUSTOTAL_API_KEY not configured",
            )

        headers = {"x-apikey": api_key, "Accept": "application/json"}
        target = query
        if query_type == QueryType.EMAIL:
            target = query.split("@")[1]

        endpoint = (
            f"https://www.virustotal.com/api/v3/ip_addresses/{target}"
            if query_type == QueryType.IP
            else f"https://www.virustotal.com/api/v3/domains/{target}"
        )

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            r = await client.get(endpoint, headers=headers)

        if r.status_code == 404:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={"target": target, "found": False},
            )
        if r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"VirusTotal API returned {r.status_code}",
            )

        attrs = r.json().get("data", {}).get("attributes", {})
        stats = attrs.get("last_analysis_stats", {})
        malicious = stats.get("malicious", 0)
        suspicious = stats.get("suspicious", 0)

        threat_level = "clean"
        if malicious >= 5:
            threat_level = "malicious"
        elif malicious >= 1 or suspicious >= 3:
            threat_level = "suspicious"

        # Top flagging engines
        last_analysis = attrs.get("last_analysis_results", {})
        flagged_by = [
            {"engine": k, "result": v.get("result"), "category": v.get("category")}
            for k, v in last_analysis.items()
            if v.get("category") in ("malicious", "suspicious")
        ][:10]

        data: dict = {
            "target": target,
            "found": True,
            "threat_level": threat_level,
            "malicious_votes": malicious,
            "suspicious_votes": suspicious,
            "harmless_votes": stats.get("harmless", 0),
            "undetected_votes": stats.get("undetected", 0),
            "reputation": attrs.get("reputation", 0),
            "flagged_by": flagged_by,
            "tags": attrs.get("tags", []),
            "last_analysis_date": attrs.get("last_analysis_date"),
        }

        if query_type == QueryType.IP:
            data.update({
                "country": attrs.get("country"),
                "continent": attrs.get("continent"),
                "asn": attrs.get("asn"),
                "as_owner": attrs.get("as_owner"),
                "network": attrs.get("network"),
                "regional_internet_registry": attrs.get("regional_internet_registry"),
            })
        else:
            categories = attrs.get("categories", {})
            data.update({
                "categories": categories,
                "registrar": attrs.get("registrar"),
                "creation_date": attrs.get("creation_date"),
                "last_update_date": attrs.get("last_update_date"),
                "popularity_ranks": attrs.get("popularity_ranks", {}),
                "last_dns_records": [
                    {"type": rec.get("type"), "value": rec.get("value")}
                    for rec in attrs.get("last_dns_records", [])[:8]
                ],
            })

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data=data,
        )
