from __future__ import annotations

import asyncio
import re

import dns.resolver

from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

DISPOSABLE_DOMAINS = {
    "mailinator.com", "guerrillamail.com", "tempmail.com", "throwaway.email",
    "yopmail.com", "trashmail.com", "dispostable.com", "10minutemail.com",
    "fakeinbox.com", "maildrop.cc", "sharklasers.com", "spam4.me",
    "getairmail.com", "mailnull.com", "spamgourmet.com",
}


class EmailValidationModule(BaseModule):
    name = "Email Validation"
    category = "email"
    applicable_to = [QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        local, domain = query.rsplit("@", 1)
        domain = domain.lower()

        findings: dict = {
            "email": query,
            "local_part": local,
            "domain": domain,
            "format_valid": True,
            "disposable": domain in DISPOSABLE_DOMAINS,
            "mx_records": [],
            "mx_reachable": False,
        }

        loop = asyncio.get_event_loop()
        try:
            answers = await loop.run_in_executor(
                None, lambda: list(dns.resolver.resolve(domain, "MX"))
            )
            findings["mx_records"] = sorted(
                [str(r.exchange).rstrip(".") for r in answers]
            )
            findings["mx_reachable"] = True
        except Exception as e:
            findings["mx_error"] = str(e)

        # Basic role-account detection
        role_prefixes = {"admin", "info", "support", "noreply", "no-reply", "postmaster",
                         "webmaster", "hostmaster", "contact", "sales", "help", "abuse"}
        findings["role_account"] = local.lower() in role_prefixes

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data=findings,
        )
