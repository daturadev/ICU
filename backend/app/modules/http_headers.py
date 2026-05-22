from __future__ import annotations

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

SECURITY_HEADERS = [
    "Strict-Transport-Security",
    "Content-Security-Policy",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "X-XSS-Protection",
    "Referrer-Policy",
    "Permissions-Policy",
    "Cross-Origin-Opener-Policy",
    "Cross-Origin-Resource-Policy",
]


class HTTPHeadersModule(BaseModule):
    name = "HTTP Headers"
    category = "domain"
    applicable_to = [QueryType.DOMAIN]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        url = query if query.startswith("http") else f"https://{query}"
        async with httpx.AsyncClient(
            timeout=settings.request_timeout,
            follow_redirects=True,
            headers={"User-Agent": "Mozilla/5.0 (compatible; ICU-OSINT/1.0)"},
        ) as client:
            r = await client.head(url)

        headers_lower = {k.lower(): v for k, v in r.headers.items()}
        raw_headers = dict(r.headers)

        security_audit: dict[str, str | None] = {}
        for h in SECURITY_HEADERS:
            security_audit[h] = headers_lower.get(h.lower())

        present = [h for h, v in security_audit.items() if v]
        missing = [h for h, v in security_audit.items() if not v]

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "url": str(r.url),
                "status_code": r.status_code,
                "server": headers_lower.get("server"),
                "x_powered_by": headers_lower.get("x-powered-by"),
                "technology_hints": [
                    v for k, v in headers_lower.items()
                    if k in ("x-powered-by", "x-generator", "x-drupal-cache", "x-wp-super-cache")
                ],
                "security_headers_present": present,
                "security_headers_missing": missing,
                "security_score": f"{len(present)}/{len(SECURITY_HEADERS)}",
                "raw_headers": raw_headers,
            },
        )
