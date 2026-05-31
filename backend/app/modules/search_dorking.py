from __future__ import annotations

import asyncio
from functools import partial

from duckduckgo_search import DDGS

from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule

DORK_TEMPLATES: dict[QueryType, list[str]] = {
    QueryType.EMAIL: [
        '"{query}"',
        '"{query}" site:linkedin.com OR site:twitter.com OR site:facebook.com',
        '"{query}" filetype:pdf OR filetype:doc OR filetype:xls',
    ],
    QueryType.USERNAME: [
        '"{query}" site:github.com OR site:twitter.com OR site:reddit.com OR site:linkedin.com',
        '"{query}" profile OR about OR bio',
    ],
    QueryType.DOMAIN: [
        'site:{query}',
        'site:{query} filetype:pdf OR filetype:xlsx OR filetype:docx',
        'inurl:{query} login OR admin OR dashboard',
    ],
    QueryType.IP: [
        '"{query}"',
        '"{query}" server OR host OR ip',
    ],
    QueryType.PHONE: [
        '"{query}"',
        '"{query}" contact OR call OR phone',
    ],
    QueryType.NAME: [
        '"{query}"',
        '"{query}" site:linkedin.com OR site:facebook.com OR site:twitter.com',
        '"{query}" address OR email OR phone OR contact',
    ],
}


def _ddg_search(dork: str, max_results: int = 5) -> list[dict]:
    try:
        with DDGS() as ddgs:
            return list(ddgs.text(dork, max_results=max_results))
    except Exception:
        return []


class SearchDorkingModule(BaseModule):
    name = "Search Intelligence"
    category = "osint"
    applicable_to = [
        QueryType.EMAIL, QueryType.USERNAME, QueryType.DOMAIN,
        QueryType.IP, QueryType.PHONE, QueryType.NAME,
    ]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        dorks = [t.format(query=query) for t in DORK_TEMPLATES.get(query_type, ['"{query}"'.format(query=query)])]

        loop = asyncio.get_event_loop()
        all_results: list[dict] = []

        for dork in dorks[:3]:
            results = await loop.run_in_executor(None, partial(_ddg_search, dork, 5))
            for r in results:
                r["dork"] = dork
            all_results.extend(results)

        # Deduplicate by URL
        seen: set[str] = set()
        unique: list[dict] = []
        for r in all_results:
            url = r.get("href", "")
            if url not in seen:
                seen.add(url)
                unique.append(r)

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "query": query,
                "dorks_used": dorks[:3],
                "result_count": len(unique),
                "results": [
                    {
                        "title": r.get("title"),
                        "url": r.get("href"),
                        "snippet": r.get("body"),
                        "dork": r.get("dork"),
                    }
                    for r in unique
                ],
            },
        )
