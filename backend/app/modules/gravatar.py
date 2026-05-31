from __future__ import annotations

import hashlib

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class GravatarModule(BaseModule):
    name = "Gravatar"
    category = "email"
    applicable_to = [QueryType.EMAIL]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        email_hash = hashlib.md5(query.strip().lower().encode()).hexdigest()
        profile_url = f"https://www.gravatar.com/{email_hash}.json"
        avatar_url = f"https://www.gravatar.com/avatar/{email_hash}?d=404&s=200"

        async with httpx.AsyncClient(timeout=settings.request_timeout) as client:
            profile_r = await client.get(profile_url)
            avatar_r = await client.head(avatar_url)

        has_avatar = avatar_r.status_code == 200

        if profile_r.status_code == 404 and not has_avatar:
            return ModuleResult(
                module=self.name,
                category=self.category,
                status=ModuleStatus.SUCCESS,
                data={"email": query, "registered": False},
            )

        data: dict = {
            "email": query,
            "registered": True,
            "hash": email_hash,
            "avatar_url": f"https://www.gravatar.com/avatar/{email_hash}?s=200" if has_avatar else None,
        }

        if profile_r.status_code == 200:
            try:
                body = profile_r.json()
                entry = body.get("entry", [{}])[0]
                data.update({
                    "display_name": entry.get("displayName"),
                    "real_name": entry.get("name", {}).get("formatted"),
                    "profile_url": entry.get("profileUrl"),
                    "about_me": entry.get("aboutMe"),
                    "location": entry.get("currentLocation"),
                    "job_title": entry.get("currentJobTitle"),
                    "company": entry.get("currentEmployer"),
                    "accounts": [
                        {"shortname": a.get("shortname"), "url": a.get("url")}
                        for a in entry.get("accounts", [])
                    ],
                    "urls": [u.get("value") for u in entry.get("urls", [])],
                })
            except Exception:
                pass

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={k: v for k, v in data.items() if v is not None},
        )
