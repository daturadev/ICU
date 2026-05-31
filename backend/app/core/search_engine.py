from __future__ import annotations

import asyncio
import json
import time
from typing import AsyncIterator

from app.models.search import (
    ModuleResult,
    ModuleStatus,
    QueryType,
    SearchComplete,
    SearchInit,
    detect_query_type,
)
from app.modules.abuseipdb import AbuseIPDBModule
from app.modules.base import BaseModule
from app.modules.dehashed import DehashedModule
from app.modules.dns_records import DNSRecordsModule
from app.modules.email_validation import EmailValidationModule
from app.modules.gravatar import GravatarModule
from app.modules.hibp import HIBPModule
from app.modules.http_headers import HTTPHeadersModule
from app.modules.hunter_io import HunterIOModule
from app.modules.intelx import IntelXModule
from app.modules.ip_geolocation import IPGeolocationModule
from app.modules.phone_lookup import PhoneLookupModule
from app.modules.reverse_ip import ReverseIPModule
from app.modules.search_dorking import SearchDorkingModule
from app.modules.shodan_ip import ShodanIPModule
from app.modules.ssl_certificate import SSLCertificateModule
from app.modules.subdomain_enum import SubdomainEnumModule
from app.modules.urlscan_io import URLScanModule
from app.modules.username_checker import UsernameCheckerModule
from app.modules.virustotal import VirusTotalModule
from app.modules.wayback_machine import WaybackMachineModule
from app.modules.whois_lookup import WhoisModule

ALL_MODULES: list[BaseModule] = [
    EmailValidationModule(),
    GravatarModule(),
    HIBPModule(),
    DehashedModule(),
    IntelXModule(),
    HunterIOModule(),
    UsernameCheckerModule(),
    WhoisModule(),
    DNSRecordsModule(),
    SSLCertificateModule(),
    HTTPHeadersModule(),
    SubdomainEnumModule(),
    WaybackMachineModule(),
    URLScanModule(),
    VirusTotalModule(),
    IPGeolocationModule(),
    ReverseIPModule(),
    ShodanIPModule(),
    AbuseIPDBModule(),
    PhoneLookupModule(),
    SearchDorkingModule(),
]


def _sse(event: str, payload: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(payload)}\n\n"


async def stream_search(query: str, raw_type: str) -> AsyncIterator[str]:
    query = query.strip()

    if raw_type == "auto" or not raw_type:
        detected = detect_query_type(query)
    else:
        detected = QueryType(raw_type)

    applicable = [m for m in ALL_MODULES if m.applies_to(detected)]

    init = SearchInit(
        query=query,
        detected_type=detected,
        module_count=len(applicable),
    )
    yield _sse("session_start", init.model_dump(mode="json"))

    start = time.perf_counter()
    result_queue: asyncio.Queue[ModuleResult | None] = asyncio.Queue()
    completed = 0
    total = len(applicable)

    async def run_module(module: BaseModule) -> None:
        result = await module.execute(query, detected)
        await result_queue.put(result)

    tasks = [asyncio.create_task(run_module(m)) for m in applicable]

    while completed < total:
        result: ModuleResult = await result_queue.get()
        completed += 1

        if result.status == ModuleStatus.ERROR:
            event_name = "module_error"
        elif result.status == ModuleStatus.SKIPPED:
            event_name = "module_skipped"
        else:
            event_name = "module_result"

        yield _sse(event_name, result.model_dump(mode="json"))
        yield _sse("progress", {"completed": completed, "total": total, "percent": round(completed / total * 100)})

    await asyncio.gather(*tasks, return_exceptions=True)

    succeeded = sum(1 for t in tasks if not t.exception())
    duration = round(time.perf_counter() - start, 3)

    complete = SearchComplete(
        total_modules=total,
        successful=completed,
        failed=0,
        duration=duration,
    )
    yield _sse("done", complete.model_dump(mode="json"))
