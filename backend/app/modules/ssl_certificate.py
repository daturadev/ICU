from __future__ import annotations

import asyncio
import ssl
import socket
from datetime import datetime, timezone

from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


def _get_cert(hostname: str, port: int = 443) -> dict:
    ctx = ssl.create_default_context()
    with ctx.wrap_socket(socket.create_connection((hostname, port), timeout=8), server_hostname=hostname) as s:
        cert = s.getpeercert()
    return cert


class SSLCertificateModule(BaseModule):
    name = "SSL Certificate"
    category = "domain"
    applicable_to = [QueryType.DOMAIN]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        hostname = query.split("/")[0]
        loop = asyncio.get_event_loop()

        cert = await loop.run_in_executor(None, _get_cert, hostname)

        not_after_str = cert.get("notAfter", "")
        not_before_str = cert.get("notBefore", "")

        def parse_ssl_date(s: str) -> str:
            try:
                return datetime.strptime(s, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc).isoformat()
            except Exception:
                return s

        san_list: list[str] = []
        for entry in cert.get("subjectAltName", []):
            if entry[0] == "DNS":
                san_list.append(entry[1])

        subject = {k: v for pair in cert.get("subject", []) for k, v in pair}
        issuer = {k: v for pair in cert.get("issuer", []) for k, v in pair}

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "subject_cn": subject.get("commonName"),
                "issuer_org": issuer.get("organizationName"),
                "issuer_cn": issuer.get("commonName"),
                "valid_from": parse_ssl_date(not_before_str),
                "valid_until": parse_ssl_date(not_after_str),
                "subject_alt_names": san_list,
                "serial_number": cert.get("serialNumber"),
                "version": cert.get("version"),
            },
        )
