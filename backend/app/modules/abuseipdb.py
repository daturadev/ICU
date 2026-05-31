from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

_CATEGORY_MAP = {
    3: "Fraud Orders", 4: "DDoS Attack", 5: "FTP Brute-Force",
    6: "Ping of Death", 7: "Phishing", 8: "Fraud VoIP",
    9: "Open Proxy", 10: "Web Spam", 11: "Email Spam",
    12: "Blog Spam", 13: "VPN IP", 14: "Port Scan",
    15: "Hacking", 16: "SQL Injection", 17: "Spoofing",
    18: "Brute-Force", 19: "Bad Web Bot", 20: "Exploited Host",
    21: "Web App Attack", 22: "SSH", 23: "IoT Targeted",
}


class AbuseIPDBModule(BaseModule):
    name = "AbuseIPDB"
    category = "ip"
    applicable_to = [QueryType.IP]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        api_key = getattr(settings, "abuseipdb_api_key", "")
        if not api_key:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SKIPPED,
                error="ABUSEIPDB_API_KEY not configured",
            )

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            r = await client.get(
                "https://api.abuseipdb.com/api/v2/check",
                params={"ipAddress": query, "maxAgeInDays": 90, "verbose": True},
                headers={"Key": api_key, "Accept": "application/json"},
            )

        if r.status_code != 200:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.ERROR,
                error=f"AbuseIPDB returned {r.status_code}",
            )

        d = r.json().get("data", {})
        recent = d.get("reports", [])[:10]

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "ip": query,
                "abuse_confidence_score": d.get("abuseConfidenceScore"),
                "total_reports": d.get("totalReports"),
                "num_distinct_users": d.get("numDistinctUsers"),
                "last_reported": d.get("lastReportedAt"),
                "is_whitelisted": d.get("isWhitelisted"),
                "isp": d.get("isp"),
                "usage_type": d.get("usageType"),
                "domain": d.get("domain"),
                "country": d.get("countryName"),
                "recent_reports": [
                    {
                        "reported_at": rep.get("reportedAt"),
                        "comment": (rep.get("comment") or "")[:200],
                        "categories": [_CATEGORY_MAP.get(c, str(c)) for c in rep.get("categories", [])],
                    }
                    for rep in recent
                ],
            },
        )
